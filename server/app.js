import express from 'express';
import { createHash, randomUUID } from 'node:crypto';
import { firebaseAuth, realtimeDatabase } from './firebase.js';
import { createDemoToken, DEMO_TOKEN_TTL_SECONDS, verifyDemoToken } from './demo-auth.js';
import { validDate } from './parse.js';
import {
  checkAiRateLimit,
  extractListingDraft,
  transcribeHindiAudio,
  validateAudioPayload,
} from './ai.js';

export const app = express();
app.disable('x-powered-by');
const database = () => (app.locals.databaseProvider ? app.locals.databaseProvider() : realtimeDatabase());
const dbRoot = () => String(process.env.FIREBASE_DATABASE_ROOT || '').replace(/^\/+|\/+$/g, '');
const dbRef = (path = '') => {
  const cleanPath = String(path).replace(/^\/+|\/+$/g, '');
  const root = dbRoot();
  const full = root ? (cleanPath ? `${root}/${cleanPath}` : root) : cleanPath;
  return database().ref(full);
};

app.use(express.json({ limit: '15mb' }));
app.use((req, res, next) => {
  res.locals.requestId = randomUUID();
  const startedAt = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(
        JSON.stringify({
          requestId: res.locals.requestId,
          method: req.method,
          path: req.path,
          status: res.statusCode,
          durationMs: Date.now() - startedAt,
        })
      );
    }
  });
  next();
});

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && origin === process.env.ALLOWED_ORIGIN) {
    res
      .set('Access-Control-Allow-Origin', origin)
      .set('Vary', 'Origin')
      .set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key')
      .set('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

const fail = (code, message, status = 422) => Object.assign(new Error(message), { code, status });
const send = (res, data) => res.json({ data, requestId: res.locals.requestId });
const names = {
  onion: ['Onion', 'प्याज'],
  potato: ['Potato', 'आलू'],
  tomato: ['Tomato', 'टमाटर'],
  cauliflower: ['Cauliflower', 'गोभी'],
  other: ['Other', 'अन्य'],
};
const DEFAULT_VEHICLES = [
  { id: 'veh-electric', name: 'Electric Loader (300 kg)', nameHi: 'इलेक्ट्रिक लोडर (300 किलो)', capacityG: 300000 },
  { id: 'veh-three-wheeler', name: 'Three-Wheeler Auto (500 kg)', nameHi: 'तीन-पहिया ऑटो (500 किलो)', capacityG: 500000 },
  { id: 'veh-small-goods', name: 'Small Goods Carrier (750 kg)', nameHi: 'छोटा माल वाहन (750 किलो)', capacityG: 750000 },
];
const VEHICLE_CAPACITIES = Object.fromEntries(DEFAULT_VEHICLES.map((v) => [v.id, v.capacityG]));

const now = () => new Date().toISOString();
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const weight = (v) =>
  Number.isFinite(Number(v)) &&
  Number(v) >= 1 &&
  Number(v) <= 100000 &&
  Math.round(Number(v) * 1000) === Number(v) * 1000
    ? Math.round(Number(v) * 1000)
    : null;
const rate = (v) =>
  Number.isFinite(Number(v)) &&
  Number(v) >= 1 &&
  Number(v) <= 1000 &&
  Math.round(Number(v) * 100) === Number(v) * 100
    ? Math.round(Number(v) * 100)
    : null;
const totals = (grams, paise, delivery = 120000) => {
  const produceValuePaise = Math.floor((grams * paise + 500) / 1000);
  const serviceFeePaise = Math.floor((produceValuePaise * 500 + 5000) / 10000);
  return {
    produceValuePaise,
    serviceFeePaise,
    deliveryFeePaise: delivery,
    buyerTotalPaise: produceValuePaise + serviceFeePaise + delivery,
  };
};

function checkDate(d) {
  if (!validDate(d) || d < today()) {
    throw fail('VALIDATION_ERROR', 'तारीख आज या उसके बाद की होनी चाहिए।');
  }
  return d;
}
function crop(c) {
  if (!Object.hasOwn(names, c)) throw fail('VALIDATION_ERROR', 'सही फसल चुनें।');
  return c;
}
function assert(condition, code, message, status = 422) {
  if (!condition) throw fail(code, message, status);
}
function actor(req, role) {
  assert(req.user.role === role, 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
}
function permitted(item, user) {
  return (
    item.farmerId === user.id ||
    item.buyerId === user.id ||
    (user.role === 'hub' && Boolean(user.hubId) && item.hubId === user.hubId)
  );
}

function stableHash(value) {
  return createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex');
}

function idempotencyScope(req) {
  const rawKey = req.headers['idempotency-key'];
  if (typeof rawKey !== 'string' || !rawKey.trim()) return null;
  const trimmed = rawKey.trim();
  assert(trimmed.length <= 128, 'VALIDATION_ERROR', 'अमान्य Idempotency-Key।');
  return createHash('sha256')
    .update(`${req.user.id}:${req.method}:${req.baseUrl}${req.path}:${trimmed}`)
    .digest('hex');
}

async function mutate(callback) {
  let output;
  const result = await dbRef('market').transaction(
    (m) => {
      m ||= { listings: {}, requirements: {}, deals: {}, quotes: {}, orders: {}, dispatches: {}, idempotency: {} };
      for (const key of ['listings', 'requirements', 'deals', 'quotes', 'orders', 'dispatches', 'idempotency']) {
        m[key] ||= {};
      }
      output = callback(m);
      return m;
    },
    undefined,
    false
  );
  if (!result.committed) throw fail('CONFLICT', 'जानकारी बदल गई है। दोबारा कोशिश करें।', 409);
  return output;
}

async function mutateIdempotent(req, statusOnCreate, callback) {
  const scopeKey = idempotencyScope(req);
  const payloadHash = scopeKey ? stableHash(req.body || {}) : null;
  return mutate((m) => {
    if (scopeKey && m.idempotency[scopeKey]) {
      const saved = m.idempotency[scopeKey];
      assert(
        saved.payloadHash === payloadHash,
        'CONFLICT',
        'एक ही Idempotency-Key के साथ अलग डेटा भेजा गया है।',
        409
      );
      return { status: saved.status, data: saved.data, replayed: true };
    }
    const data = callback(m);
    if (scopeKey) {
      m.idempotency[scopeKey] = {
        payloadHash,
        status: statusOnCreate,
        data,
        createdAt: now(),
      };
    }
    return { status: statusOnCreate, data, replayed: false };
  });
}

const read = async (name) => (await dbRef(`market/${name}`).get()).val() || {};
function route(method, path, ...handlers) {
  app[method](
    path,
    ...handlers.map((fn) => async (req, res, next) => {
      try {
        await fn(req, res, next);
      } catch (e) {
        next(e);
      }
    })
  );
}

async function auth(req, _res, next) {
  try {
    const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1];
    assert(token, 'UNAUTHORIZED', 'कृपया साइन इन करें।', 401);
    const demoClaims =
      process.env.ENABLE_DEMO_AUTH === 'true'
        ? verifyDemoToken(token, process.env.DEMO_AUTH_SECRET)
        : null;
    let uid = demoClaims?.uid;
    if (!uid) {
      try {
        uid = (await firebaseAuth().verifyIdToken(token, true)).uid;
      } catch {
        throw fail('UNAUTHORIZED', 'कृपया फिर से साइन इन करें।', 401);
      }
    }
    req.uid = uid;
    if (req.path === '/onboard') return next();
    const snap = await dbRef(`users/${uid}`).get();
    const user = snap.val();
    assert(
      user?.active !== false && ['farmer', 'buyer', 'hub'].includes(user?.role),
      'FORBIDDEN',
      'आपका खाता सक्रिय नहीं है।',
      403
    );
    assert(!demoClaims || user.role === demoClaims.role, 'UNAUTHORIZED', 'कृपया फिर से साइन इन करें।', 401);
    req.user = { ...user, id: uid };
    next();
  } catch (e) {
    next(e);
  }
}

route('get', '/api/health', async (_req, res) =>
  send(res, { status: 'ok', databaseURL: 'configured' })
);

route('post', '/api/parse-listing', async (req, res) => {
  const { transcript, today: date } = req.body || {};
  const draft = await extractListingDraft(transcript, date);
  send(res, draft);
});

const demoUserIds = { farmer: 'user-rajesh', buyer: 'user-green-valley', hub: 'user-hub-op' };
route('post', '/api/v1/demo-login', async (req, res) => {
  assert(process.env.ENABLE_DEMO_AUTH === 'true', 'FORBIDDEN', 'डेमो लॉगिन बंद है।', 403);
  const secret = process.env.DEMO_AUTH_SECRET;
  assert(
    typeof secret === 'string' && Buffer.byteLength(secret) >= 32,
    'DEMO_AUTH_MISCONFIGURED',
    'डेमो लॉगिन उपलब्ध नहीं है।',
    503
  );
  const role = req.body?.role;
  assert(
    typeof role === 'string' && Object.hasOwn(demoUserIds, role),
    'VALIDATION_ERROR',
    'डेमो भूमिका सही चुनें।'
  );
  const uid = demoUserIds[role];
  const profile = (await dbRef(`users/${uid}`).get()).val();
  assert(
    profile && profile.role === role && profile.active !== false,
    'DEMO_ACCOUNT_UNAVAILABLE',
    'डेमो खाता उपलब्ध नहीं है।',
    503
  );
  const user = {
    id: uid,
    name: profile.name || '',
    nameHi: profile.nameHi || profile.name || '',
    role,
    preferredLanguage: profile.preferredLanguage || 'hi',
    locality: profile.locality || '',
    localityHi: profile.localityHi || '',
    initials: profile.initials || '',
    ...(role === 'hub' && profile.hubId ? { hubId: profile.hubId } : {}),
  };
  send(res, {
    token: createDemoToken(uid, role, secret),
    tokenType: 'Bearer',
    expiresIn: DEMO_TOKEN_TTL_SECONDS,
    user,
  });
});

app.use('/api/v1', auth);

route('get', '/api/v1/me', async (req, res) => send(res, req.user));

route('patch', '/api/v1/me', async (req, res) => {
  const patch = {};
  if (req.body?.name !== undefined) {
    assert(
      typeof req.body.name === 'string' && req.body.name.trim().length >= 2 && req.body.name.length <= 100,
      'VALIDATION_ERROR',
      'कृपया सही नाम भरें।'
    );
    patch.name = req.body.name.trim();
  }
  if (req.body?.preferredLanguage !== undefined) {
    assert(['hi', 'en'].includes(req.body.preferredLanguage), 'VALIDATION_ERROR', 'भाषा hi या en चुनें।');
    patch.preferredLanguage = req.body.preferredLanguage;
  }
  if (req.body?.locality !== undefined) {
    assert(typeof req.body.locality === 'string' && req.body.locality.length <= 150, 'VALIDATION_ERROR', 'स्थान सही भरें।');
    patch.locality = req.body.locality.trim();
  }
  patch.updatedAt = now();
  await dbRef(`users/${req.user.id}`).update(patch);
  const updated = (await dbRef(`users/${req.user.id}`).get()).val();
  send(res, { ...updated, id: req.user.id });
});

route('post', '/api/v1/onboard', async (req, res) => {
  // A provisioned hub role is never available through onboarding.
  assert(['farmer', 'buyer'].includes(req.body?.role), 'VALIDATION_ERROR', 'किसान या खरीदार की भूमिका चुनें।');
  const uid = req.uid;
  assert(
    typeof req.body.name === 'string' && req.body.name.trim().length >= 2 && req.body.name.length <= 100,
    'VALIDATION_ERROR',
    'कृपया अपना नाम भरें।'
  );
  const profile = dbRef(`users/${uid}`);
  const result = await profile.transaction(
    (current) =>
      current === null
        ? {
            id: uid,
            name: req.body.name.trim(),
            role: req.body.role,
            active: true,
            preferredLanguage: 'hi',
            createdAt: now(),
            updatedAt: now(),
            version: 1,
          }
        : undefined,
    undefined,
    false
  );
  assert(result.committed, 'CONFLICT', 'यह खाता पहले से बना हुआ है।', 409);
  send(res, { id: uid, role: req.body.role });
});

route('post', '/api/v1/ai/listing-draft', async (req, res) => {
  actor(req, 'farmer');
  const limit = checkAiRateLimit(req.user.id);
  assert(limit.allowed, 'RATE_LIMITED', 'अभी बहुत अधिक अनुरोध हैं। थोड़ी देर बाद कोशिश करें।', 429);
  const { transcript, today: date } = req.body || {};
  const draft = await extractListingDraft(transcript, date || today());
  send(res, { ...draft, transcript });
});

route('post', '/api/v1/ai/transcribe', async (req, res) => {
  actor(req, 'farmer');
  const limit = checkAiRateLimit(req.user.id);
  assert(limit.allowed, 'RATE_LIMITED', 'अभी बहुत अधिक अनुरोध हैं। थोड़ी देर बाद कोशिश करें।', 429);
  const { audioBase64, mimeType, today: date } = req.body || {};
  assert(typeof audioBase64 === 'string' && audioBase64.length > 0, 'VALIDATION_ERROR', 'ऑडियो डेटा भेजें।');
  const buffer = Buffer.from(audioBase64, 'base64');
  const valid = validateAudioPayload(buffer, mimeType || 'audio/webm');
  assert(valid.ok, valid.code, valid.message, valid.status);
  const transcript = await transcribeHindiAudio(buffer, valid.mimeType);
  const draft = await extractListingDraft(transcript, validDate(date) ? date : today());
  send(res, { ...draft, transcript });
});

route('get', '/api/v1/listings', async (req, res) => {
  const all = Object.values(await read('listings')).filter(
    (x) => (x.status === 'active' && x.remainingWeightG > 0) || x.farmerId === req.user.id
  );
  send(
    res,
    all
      .filter((x) => !req.query.cropCode || req.query.cropCode === 'all' || x.cropCode === req.query.cropCode)
      .map((x) => (x.farmerId === req.user.id ? x : (({ photoUrl, ...publicFields }) => publicFields)(x)))
  );
});

route('get', '/api/v1/listings/:id', async (req, res) => {
  const x = (await read('listings'))[req.params.id];
  assert(x && ((x.status === 'active' && x.remainingWeightG > 0) || x.farmerId === req.user.id), 'NOT_FOUND', 'लिस्टिंग नहीं मिली।', 404);
  send(res, x.farmerId === req.user.id ? x : (({ photoUrl, ...publicFields }) => publicFields)(x));
});

route('post', '/api/v1/listings', async (req, res) => {
  actor(req, 'farmer');
  const b = req.body || {};
  const g = weight(b.weightKg);
  const p = rate(b.rateRupeesPerKg);
  const c = crop(b.cropCode);
  assert(
    g && p,
    'VALIDATION_ERROR',
    'मात्रा 1 से 100000 किलो और कीमत 1 से 1000 रुपये प्रति किलो होनी चाहिए।'
  );
  checkDate(b.availableDate);
  const cropName = c === 'other' ? String(b.cropName || '').slice(0, 80) : names[c][0];
  assert(c !== 'other' || cropName.trim(), 'VALIDATION_ERROR', 'फसल का नाम लिखें।');

  const result = await mutateIdempotent(req, 201, (m) => {
    const id = randomUUID();
    const time = now();
    const item = {
      id,
      farmerId: req.user.id,
      farmerName: req.user.name || '',
      farmerNameHi: req.user.nameHi || req.user.name || '',
      locality: req.user.locality || '',
      localityHi: req.user.localityHi || '',
      cropCode: c,
      cropName,
      cropNameHi: c === 'other' ? String(b.cropNameHi || b.cropName || '').slice(0, 80) : names[c][1],
      offeredWeightG: g,
      remainingWeightG: g,
      reservedWeightG: 0,
      ratePaisePerKg: p,
      availableDate: b.availableDate,
      status: 'active',
      version: 1,
      createdAt: time,
      updatedAt: time,
    };
    m.listings[id] = item;
    return item;
  });
  send(res.status(result.status), result.data);
});

route('patch', '/api/v1/listings/:id', async (req, res) => {
  actor(req, 'farmer');
  const item = await mutate((m) => {
    const x = m.listings[req.params.id];
    assert(x?.farmerId === req.user.id, 'NOT_FOUND', 'लिस्टिंग नहीं मिली।', 404);
    assert(x.version === req.body.expectedVersion, 'CONFLICT', 'लिस्टिंग बदल गई है।', 409);
    const g = req.body.weightKg === undefined ? x.offeredWeightG : weight(req.body.weightKg);
    assert(g && g >= x.reservedWeightG, 'VALIDATION_ERROR', 'आरक्षित मात्रा से कम नहीं कर सकते।');
    if (req.body.rateRupeesPerKg !== undefined) {
      const p = rate(req.body.rateRupeesPerKg);
      assert(p, 'VALIDATION_ERROR', 'कीमत 1 से 1000 रुपये प्रति किलो होनी चाहिए।');
      x.ratePaisePerKg = p;
    }
    if (req.body.availableDate) x.availableDate = checkDate(req.body.availableDate);
    if (req.body.status) {
      assert(['active', 'paused', 'unavailable'].includes(req.body.status), 'VALIDATION_ERROR', 'गलत स्थिति।');
      x.status = req.body.status;
    }
    x.offeredWeightG = g;
    x.remainingWeightG = g - x.reservedWeightG;
    x.version++;
    x.updatedAt = now();
    return x;
  });
  send(res, item);
});

route('get', '/api/v1/requirements', async (req, res) =>
  send(
    res,
    Object.values(await read('requirements'))
      .filter((x) => x.status !== 'closed' || x.buyerId === req.user.id)
      .filter((x) => !req.query.cropCode || req.query.cropCode === 'all' || x.cropCode === req.query.cropCode)
      .map((x) => (x.buyerId === req.user.id ? x : (({ deliveryAddress, ...publicFields }) => publicFields)(x)))
  )
);

route('get', '/api/v1/requirements/:id', async (req, res) => {
  const x = (await read('requirements'))[req.params.id];
  assert(x && (x.status !== 'closed' || x.buyerId === req.user.id), 'NOT_FOUND', 'मांग नहीं मिली।', 404);
  send(res, x.buyerId === req.user.id ? x : (({ deliveryAddress, ...publicFields }) => publicFields)(x));
});

route('post', '/api/v1/requirements', async (req, res) => {
  actor(req, 'buyer');
  const b = req.body || {};
  const g = weight(b.weightKg);
  const p = rate(b.targetRateRupeesPerKg);
  const c = crop(b.cropCode);
  assert(
    g && p && typeof b.deliveryAddress === 'string' && b.deliveryAddress.trim(),
    'VALIDATION_ERROR',
    'मात्रा, भाव और डिलीवरी पता भरें।'
  );
  checkDate(b.deliveryDate);
  const result = await mutateIdempotent(req, 201, (m) => {
    const id = randomUUID();
    const time = now();
    const item = {
      id,
      buyerId: req.user.id,
      buyerName: req.user.name || '',
      locality: req.user.locality || '',
      localityHi: req.user.localityHi || '',
      deliveryAddress: b.deliveryAddress.trim().slice(0, 250),
      cropCode: c,
      cropName: names[c][0],
      cropNameHi: names[c][1],
      requiredWeightG: g,
      remainingWeightG: g,
      targetRatePaisePerKg: p,
      deliveryDate: b.deliveryDate,
      qualityNotes: String(b.qualityNotes || '').slice(0, 500),
      status: 'open',
      version: 1,
      createdAt: time,
      updatedAt: time,
    };
    m.requirements[id] = item;
    return item;
  });
  send(res.status(result.status), result.data);
});

route('patch', '/api/v1/requirements/:id', async (req, res) => {
  actor(req, 'buyer');
  const item = await mutate((m) => {
    const x = m.requirements[req.params.id];
    assert(x?.buyerId === req.user.id, 'NOT_FOUND', 'मांग नहीं मिली।', 404);
    assert(x.version === req.body.expectedVersion, 'CONFLICT', 'मांग बदल गई है।', 409);
    const committedG = x.requiredWeightG - x.remainingWeightG;
    const g = req.body.weightKg === undefined ? x.requiredWeightG : weight(req.body.weightKg);
    assert(g && g >= committedG, 'VALIDATION_ERROR', 'स्वीकृत मात्रा से कम नहीं कर सकते।');
    if (req.body.targetRateRupeesPerKg !== undefined) {
      const p = rate(req.body.targetRateRupeesPerKg);
      assert(p, 'VALIDATION_ERROR', 'भाव सही भरें।');
      x.targetRatePaisePerKg = p;
    }
    if (req.body.deliveryDate) x.deliveryDate = checkDate(req.body.deliveryDate);
    if (req.body.qualityNotes !== undefined) x.qualityNotes = String(req.body.qualityNotes).slice(0, 500);
    if (req.body.status) {
      assert(['open', 'paused', 'closed'].includes(req.body.status), 'VALIDATION_ERROR', 'गलत स्थिति।');
      x.status = req.body.status;
    }
    x.requiredWeightG = g;
    x.remainingWeightG = g - committedG;
    x.version++;
    x.updatedAt = now();
    return x;
  });
  send(res, item);
});

route('get', '/api/v1/deals', async (req, res) => {
  const all = Object.values(await read('deals')).filter((d) => permitted(d, req.user));
  send(res, all);
});

route('post', '/api/v1/deals', async (req, res) => {
  assert(req.user.role === 'buyer' || req.user.role === 'farmer', 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 201, (m) => {
    const l = m.listings[req.body?.listingId];
    const r = m.requirements[req.body?.requirementId];
    assert(
      l && r && l.cropCode === r.cropCode && l.status === 'active' && r.status === 'open',
      'VALIDATION_ERROR',
      'मेल खाती सक्रिय फसल और मांग चुनें।'
    );
    assert(req.user.id === l.farmerId || req.user.id === r.buyerId, 'FORBIDDEN', 'इस सौदे की अनुमति नहीं है।', 403);
    const existing = Object.values(m.deals).find(
      (d) => d.listingId === l.id && d.requirementId === r.id && d.status !== 'withdrawn'
    );
    if (existing) return existing;
    const id = randomUUID();
    const d = {
      id,
      listingId: l.id,
      requirementId: r.id,
      farmerId: l.farmerId,
      farmerName: l.farmerName,
      farmerNameHi: l.farmerNameHi,
      buyerId: r.buyerId,
      buyerName: r.buyerName,
      buyerLocality: r.locality,
      buyerLocalityHi: r.localityHi,
      cropCode: l.cropCode,
      cropName: l.cropName,
      cropNameHi: l.cropNameHi,
      qualityExpectations: r.qualityNotes,
      offers: [],
      currentOfferVersion: 0,
      status: 'negotiating',
      updatedAt: now(),
    };
    m.deals[id] = d;
    return d;
  });
  send(res.status(result.status), result.data);
});

route('get', '/api/v1/deals/:id', async (req, res) => {
  const d = (await read('deals'))[req.params.id];
  assert(d && permitted(d, req.user), 'NOT_FOUND', 'सौदा नहीं मिला।', 404);
  send(res, d);
});

route('post', '/api/v1/deals/:id/offers', async (req, res) => {
  assert(req.user.role === 'buyer' || req.user.role === 'farmer', 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 200, (m) => {
    const d = m.deals[req.params.id];
    assert(d && permitted(d, req.user) && d.status === 'negotiating', 'NOT_FOUND', 'सौदा नहीं मिला।', 404);
    assert(d.currentOfferVersion === req.body.expectedVersion, 'CONFLICT', 'प्रस्ताव बदल गया है।', 409);
    const p = rate(req.body.rateRupeesPerKg);
    const g = weight(req.body.weightKg);
    assert(
      p && g && g <= m.listings[d.listingId].remainingWeightG && g <= m.requirements[d.requirementId].remainingWeightG,
      'VALIDATION_ERROR',
      'भाव या उपलब्ध मात्रा सही नहीं है।'
    );
    assert(
      d.offers.length === 0 || d.offers.at(-1).authorId !== req.user.id,
      'CONFLICT',
      'दूसरी पार्टी के जवाब की प्रतीक्षा करें।',
      409
    );
    d.offers.push({
      id: randomUUID(),
      dealId: d.id,
      sequence: ++d.currentOfferVersion,
      authorId: req.user.id,
      authorRole: req.user.role,
      authorName: req.user.name || '',
      ratePaisePerKg: p,
      weightG: g,
      hubArrivalWindow: String(req.body.hubArrivalWindow || ''),
      deliveryWindow: String(req.body.deliveryWindow || ''),
      note: String(req.body.note || '').slice(0, 500),
      createdAt: now(),
    });
    d.updatedAt = now();
    return d;
  });
  send(res.status(result.status), result.data);
});

route('post', '/api/v1/deals/:id/accept', async (req, res) => {
  assert(req.user.role === 'buyer' || req.user.role === 'farmer', 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 200, (m) => {
    const d = m.deals[req.params.id];
    assert(d && permitted(d, req.user) && d.status === 'negotiating', 'NOT_FOUND', 'सौदा नहीं मिला।', 404);
    const o = d.offers.at(-1);
    assert(o && o.authorId !== req.user.id && d.currentOfferVersion === req.body.expectedVersion, 'CONFLICT', 'नया प्रस्ताव देखें।', 409);
    const id = randomUUID();
    const time = now();
    const t = totals(o.weightG, o.ratePaisePerKg);
    const q = {
      id,
      dealId: d.id,
      version: d.currentOfferVersion,
      cropCode: d.cropCode,
      cropName: d.cropName,
      cropNameHi: d.cropNameHi,
      farmerId: d.farmerId,
      farmerName: d.farmerName,
      buyerId: d.buyerId,
      buyerName: d.buyerName,
      hubId: process.env.FIREBASE_HUB_ID || 'hub-phulwari',
      agreedWeightG: o.weightG,
      ratePaisePerKg: o.ratePaisePerKg,
      serviceFeeBasisPoints: 500,
      ...t,
      hubArrivalSchedule: o.hubArrivalWindow,
      buyerDeliveryWindow: o.deliveryWindow,
      expiresAt: new Date(Date.now() + 1800000).toISOString(),
      status: 'pending',
    };
    m.quotes[id] = q;
    d.status = 'accepted';
    d.activeQuoteId = id;
    d.updatedAt = time;
    return { deal: d, quote: q };
  });
  send(res.status(result.status), result.data);
});

route('post', '/api/v1/deals/:id/withdraw', async (req, res) => {
  assert(req.user.role === 'buyer' || req.user.role === 'farmer', 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 200, (m) => {
    const d = m.deals[req.params.id];
    assert(d && permitted(d, req.user) && d.status === 'negotiating', 'NOT_FOUND', 'सौदा नहीं मिला।', 404);
    d.status = 'withdrawn';
    d.updatedAt = now();
    return d;
  });
  send(res.status(result.status), result.data);
});

route('get', '/api/v1/quotes/:id', async (req, res) => {
  const q = (await read('quotes'))[req.params.id];
  assert(q && permitted(q, req.user), 'NOT_FOUND', 'मूल्य प्रस्ताव नहीं मिला।', 404);
  send(res, q);
});

route('post', '/api/v1/quotes/:id/confirm', async (req, res) => {
  assert(req.user.role === 'buyer' || req.user.role === 'farmer', 'FORBIDDEN', 'इस काम की अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 200, (m) => {
    const q = m.quotes[req.params.id];
    assert(q && permitted(q, req.user), 'NOT_FOUND', 'मूल्य प्रस्ताव नहीं मिला।', 404);
    if (q.orderId) return { quote: q, order: m.orders[q.orderId] };
    assert(
      q.status === 'pending' && q.expiresAt > now() && req.body.version === q.version,
      'CONFLICT',
      'मूल्य प्रस्ताव समाप्त या बदल गया है।',
      409
    );
    q[req.user.role === 'farmer' ? 'farmerConfirmedAt' : 'buyerConfirmedAt'] = now();
    if (!q.farmerConfirmedAt || !q.buyerConfirmedAt) return { quote: q };
    const d = m.deals[q.dealId];
    const l = m.listings[d.listingId];
    const r = m.requirements[d.requirementId];
    assert(
      l?.status === 'active' && l.remainingWeightG >= q.agreedWeightG && r?.remainingWeightG >= q.agreedWeightG,
      'CONFLICT',
      'उपलब्ध मात्रा बदल गई है।',
      409
    );
    l.remainingWeightG -= q.agreedWeightG;
    l.reservedWeightG += q.agreedWeightG;
    r.remainingWeightG -= q.agreedWeightG;
    if (r.remainingWeightG === 0) r.status = 'closed';
    l.version++;
    r.version++;
    const id = randomUUID();
    const time = now();
    const event = (stage, previousStage, actorId) => ({
      id: randomUUID(),
      orderId: id,
      actorId,
      actorRole: actorId === 'system' ? 'system' : req.user.role,
      actorName: actorId === 'system' ? 'FarmGate' : req.user.name || '',
      command: stage,
      previousStage,
      nextStage: stage,
      reason: 'दोनों पक्षों ने समान शर्तें स्वीकार कीं।',
      timestamp: time,
    });
    const order = {
      ...q,
      id,
      quoteId: q.id,
      listingId: l.id,
      requirementId: r.id,
      farmerNameHi: l.farmerNameHi,
      buyerLocality: r.locality,
      buyerLocalityHi: r.localityHi,
      deliveryAddress: r.deliveryAddress,
      billableWeightG: q.agreedWeightG,
      farmerTransportExpensePaise: 0,
      stage: 'AWAITING_HUB',
      exceptionStatus: 'NONE',
      events: [event('CONFIRMED', null, req.user.id), event('AWAITING_HUB', 'CONFIRMED', 'system')],
      version: 1,
      createdAt: time,
      updatedAt: time,
    };
    delete order.status;
    delete order.expiresAt;
    m.orders[id] = order;
    q.orderId = id;
    q.status = 'confirmed';
    d.status = 'converted';
    return { quote: q, order };
  });
  send(res.status(result.status), result.data);
});

route('get', '/api/v1/orders', async (req, res) =>
  send(
    res,
    Object.values(await read('orders'))
      .filter((o) => permitted(o, req.user))
      .map((o) => (req.user.role === 'farmer' ? (({ deliveryAddress, ...rest }) => rest)(o) : o))
  )
);

route('get', '/api/v1/orders/:id', async (req, res) => {
  const o = (await read('orders'))[req.params.id];
  assert(o && permitted(o, req.user), 'NOT_FOUND', 'ऑर्डर नहीं मिला।', 404);
  send(res, req.user.role === 'farmer' ? (({ deliveryAddress, ...rest }) => rest)(o) : o);
});

route('patch', '/api/v1/orders/:id/transport-expense', async (req, res) => {
  actor(req, 'farmer');
  const expenseRupees = Number(req.body?.expenseRupees);
  assert(Number.isFinite(expenseRupees) && expenseRupees >= 0 && expenseRupees <= 1000000, 'VALIDATION_ERROR', 'सही खर्च दर्ज करें।');
  const expensePaise = Math.round(expenseRupees * 100);
  const item = await mutate((m) => {
    const o = m.orders[req.params.id];
    assert(o && o.farmerId === req.user.id, 'NOT_FOUND', 'ऑर्डर नहीं मिला।', 404);
    o.farmerTransportExpensePaise = expensePaise;
    o.version++;
    o.updatedAt = now();
    return (({ deliveryAddress, ...rest }) => rest)(o);
  });
  send(res, item);
});

route('post', '/api/v1/orders/:id/exception', async (req, res) => {
  const status = req.body?.status;
  assert(['DISPUTED', 'ON_HOLD'].includes(status), 'VALIDATION_ERROR', 'गलत अपवाद स्थिति।');
  const reason = String(req.body?.reason || '').trim();
  assert(reason.length >= 2 && reason.length <= 500, 'VALIDATION_ERROR', 'कारण लिखें।');
  const result = await mutateIdempotent(req, 200, (m) => {
    const o = m.orders[req.params.id];
    assert(o && permitted(o, req.user), 'NOT_FOUND', 'ऑर्डर नहीं मिला।', 404);
    o.exceptionStatus = status;
    o.events.push({
      id: randomUUID(),
      orderId: o.id,
      actorId: req.user.id,
      actorRole: req.user.role,
      actorName: req.user.name || '',
      command: 'exception',
      previousStage: o.stage,
      nextStage: o.stage,
      reason,
      timestamp: now(),
    });
    o.version++;
    o.updatedAt = now();
    return req.user.role === 'farmer' ? (({ deliveryAddress, ...rest }) => rest)(o) : o;
  });
  send(res.status(result.status), result.data);
});

function orderCommand(path, role, stage, apply) {
  route('post', `/api/v1/orders/:id/${path}`, async (req, res) => {
    actor(req, role);
    const result = await mutateIdempotent(req, 200, (m) => {
      const o = m.orders[req.params.id];
      assert(o && permitted(o, req.user), 'NOT_FOUND', 'ऑर्डर नहीं मिला।', 404);
      assert(o.stage === stage && o.exceptionStatus === 'NONE', 'CONFLICT', 'इस समय यह कार्रवाई संभव नहीं है।', 409);
      const previous = o.stage;
      apply(o, req, m);
      o.events.push({
        id: randomUUID(),
        orderId: o.id,
        actorId: req.user.id,
        actorRole: req.user.role,
        actorName: req.user.name || '',
        command: path,
        previousStage: previous,
        nextStage: o.stage,
        reason: String(req.body?.reason || path).slice(0, 250),
        timestamp: now(),
      });
      o.version++;
      o.updatedAt = now();
      return o;
    });
    send(res.status(result.status), result.data);
  });
}

orderCommand('receive', 'hub', 'AWAITING_HUB', (o, req) => {
  const g = weight(req.body?.receivedWeightKg);
  assert(g, 'VALIDATION_ERROR', 'प्राप्त वजन सही भरें।');
  o.receivedWeightG = g;
  o.stage = 'RECEIVED_AT_HUB';
});

orderCommand('inspections', 'hub', 'RECEIVED_AT_HUB', (o, req) => {
  const rejected = Number(req.body?.rejectedWeightKg);
  const g = Math.round(rejected * 1000);
  assert(
    Number.isFinite(rejected) && rejected >= 0 && g <= o.receivedWeightG && g === rejected * 1000,
    'VALIDATION_ERROR',
    'अस्वीकृत वजन प्राप्त वजन से अधिक नहीं हो सकता।'
  );
  const accepted = o.receivedWeightG - g;
  assert(accepted > 0, 'VALIDATION_ERROR', 'पूरी फसल अस्वीकृत है; हब समाधान आवश्यक है।');
  o.inspection = {
    id: randomUUID(),
    revision: 1,
    receivedWeightG: o.receivedWeightG,
    rejectedWeightG: g,
    acceptedWeightG: accepted,
    freshness: req.body?.freshness || 'Fresh',
    damage: req.body?.damage || 'None',
    grade: req.body?.grade || 'Grade A',
    observations: String(req.body?.observations || '').slice(0, 1000),
    photoUrls: [],
    aiDraftUsed: Boolean(req.body?.aiDraftUsed),
    inspectorName: req.body?.inspectorName || req.user.name || '',
    approvedAt: now(),
  };
  if (accepted < o.agreedWeightG) {
    o.amendment = {
      id: randomUUID(),
      orderId: o.id,
      type: 'SHORTFALL',
      originalWeightG: o.agreedWeightG,
      revisedWeightG: accepted,
      excessWeightG: 0,
      ratePaisePerKg: o.ratePaisePerKg,
      ...totals(accepted, o.ratePaisePerKg, o.deliveryFeePaise),
      status: 'pending',
    };
  } else if (accepted > o.agreedWeightG) {
    const excessG = accepted - o.agreedWeightG;
    o.billableWeightG = o.agreedWeightG;
    o.amendment = {
      id: randomUUID(),
      orderId: o.id,
      type: 'EXCESS',
      originalWeightG: o.agreedWeightG,
      revisedWeightG: o.agreedWeightG,
      excessWeightG: excessG,
      ratePaisePerKg: o.ratePaisePerKg,
      ...totals(o.agreedWeightG, o.ratePaisePerKg, o.deliveryFeePaise),
      dispositionNote: `${excessG / 1000} kg unallocated excess recorded for return to farmer.`,
      status: 'approved',
    };
  } else {
    o.billableWeightG = o.agreedWeightG;
  }
  o.stage = 'QUALITY_CHECKED';
});

route('post', '/api/v1/orders/:id/amendment-confirm', async (req, res) => {
  assert(['farmer', 'buyer'].includes(req.user.role), 'FORBIDDEN', 'अनुमति नहीं है।', 403);
  const result = await mutateIdempotent(req, 200, (m) => {
    const o = m.orders[req.params.id];
    assert(o && permitted(o, req.user) && o.amendment?.status === 'pending', 'NOT_FOUND', 'संशोधन नहीं मिला।', 404);
    o.amendment[req.user.role === 'farmer' ? 'farmerConfirmedAt' : 'buyerConfirmedAt'] = now();
    if (o.amendment.farmerConfirmedAt && o.amendment.buyerConfirmedAt) {
      o.amendment.status = 'approved';
      o.billableWeightG = o.amendment.revisedWeightG;
      Object.assign(o, totals(o.billableWeightG, o.ratePaisePerKg, o.deliveryFeePaise));
    }
    o.version++;
    o.updatedAt = now();
    return req.user.role === 'farmer' ? (({ deliveryAddress, ...rest }) => rest)(o) : o;
  });
  send(res.status(result.status), result.data);
});

orderCommand('ready', 'hub', 'QUALITY_CHECKED', (o) => {
  assert(!o.amendment || o.amendment.status === 'approved', 'CONFLICT', 'वजन संशोधन पर दोनों की सहमति चाहिए।', 409);
  o.stage = 'READY_FOR_DISPATCH';
});

route('get', '/api/v1/hub', async (req, res) => {
  actor(req, 'hub');
  const hubId = req.user.hubId;
  const hub = (await dbRef(`hubs/${hubId}`).get()).val() || {
    id: hubId,
    name: 'Phulwari Collection Hub',
    nameHi: 'फुलवारी संग्रहण केंद्र',
    locality: 'Phulwari Sharif, Patna',
    localityHi: 'फुलवारी शरीफ, पटना',
  };
  send(res, hub);
});

route('get', '/api/v1/vehicles', async (req, res) => {
  actor(req, 'hub');
  const stored = (await dbRef('vehicles').get()).val();
  send(res, stored ? Object.values(stored) : DEFAULT_VEHICLES);
});

route('get', '/api/v1/dispatches', async (req, res) => {
  actor(req, 'hub');
  const all = Object.values(await read('dispatches')).filter((d) => d.hubId === req.user.hubId);
  send(res, all);
});

route('post', '/api/v1/dispatches', async (req, res) => {
  actor(req, 'hub');
  const ids = req.body?.orderIds;
  assert(
    Array.isArray(ids) && ids.length >= 1 && ids.length <= 20 && new Set(ids).size === ids.length,
    'VALIDATION_ERROR',
    '1 से 20 अलग ऑर्डर चुनें।'
  );
  const result = await mutateIdempotent(req, 201, (m) => {
    const orders = ids.map((id) => m.orders[id]);
    assert(
      orders.every((o) => o && permitted(o, req.user) && o.stage === 'READY_FOR_DISPATCH' && o.exceptionStatus === 'NONE' && !o.dispatchId),
      'CONFLICT',
      'कोई ऑर्डर डिस्पैच के लिए तैयार नहीं है।',
      409
    );
    const capacity = VEHICLE_CAPACITIES[req.body.vehicleId];
    const total = orders.reduce((v, o) => v + o.billableWeightG, 0);
    assert(capacity && total <= capacity, 'VALIDATION_ERROR', 'वाहन की क्षमता पर्याप्त नहीं है।');
    const id = randomUUID();
    const time = now();
    const d = {
      id,
      hubId: req.user.hubId,
      vehicleId: req.body.vehicleId,
      vehicleName: req.body.vehicleId,
      capacityG: capacity,
      totalAllocatedG: total,
      orderIds: ids,
      allocations: orders.map((o) => ({ orderId: o.id, weightG: o.billableWeightG, freightPaise: 0 })),
      driverNote: String(req.body.driverNote || '').slice(0, 200),
      dispatchedAt: time,
      status: 'dispatched',
    };
    m.dispatches[id] = d;
    for (const o of orders) {
      o.stage = 'OUT_FOR_DELIVERY';
      o.dispatchId = id;
      o.version++;
      o.updatedAt = time;
      o.events.push({
        id: randomUUID(),
        orderId: o.id,
        actorId: req.user.id,
        actorRole: 'hub',
        actorName: req.user.name || '',
        command: 'dispatch',
        previousStage: 'READY_FOR_DISPATCH',
        nextStage: 'OUT_FOR_DELIVERY',
        reason: 'वाहन रवाना हुआ।',
        timestamp: time,
      });
    }
    return d;
  });
  send(res.status(result.status), result.data);
});

orderCommand('delivered', 'hub', 'OUT_FOR_DELIVERY', (o, req) => {
  assert(typeof req.body?.recipientAck === 'string' && req.body.recipientAck.trim(), 'VALIDATION_ERROR', 'प्राप्तकर्ता की पुष्टि दर्ज करें।');
  o.recipientAck = req.body.recipientAck.trim().slice(0, 100);
  o.deliveryReference = String(req.body?.deliveryReference || '').slice(0, 100);
  o.deliveredAt = now();
  o.stage = 'DELIVERED';
});

orderCommand('demo-settlement', 'hub', 'DELIVERED', (o, req) => {
  assert(process.env.ENABLE_DEMO_SETTLEMENT === 'true', 'FORBIDDEN', 'डेमो सेटलमेंट बंद है।', 403);
  o.settlement = { amountPaise: o.produceValuePaise, mode: 'demo', actorName: req.user.name || '', settledAt: now() };
  o.stage = 'PAYMENT_SETTLED';
});

app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.too.large' ? 413 : 500);
  res.status(status).json({
    error: {
      code: err.code || (status === 500 ? 'INTERNAL_ERROR' : 'VALIDATION_ERROR'),
      messageKey: `error.${(err.code || 'internal').toLowerCase()}`,
      message: status === 500 ? 'सेवा में समस्या है। थोड़ी देर बाद कोशिश करें।' : err.message,
      retryable: status >= 500,
    },
    requestId: res.locals.requestId,
  });
});
