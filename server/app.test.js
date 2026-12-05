import test from 'node:test';
import assert from 'node:assert/strict';
import { app } from './app.js';
import { createDemoToken, DEMO_TOKEN_TTL_SECONDS, verifyDemoToken } from './demo-auth.js';

async function withServer(callback) {
  const server = app.listen(0);
  try {
    const { port } = server.address();
    return await callback(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}

async function request(body) {
  return withServer(async baseUrl => {
    const response = await fetch(`${baseUrl}/api/parse-listing`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { status: response.status, json: await response.json() };
  });
}

test('complete Hindi listing draft keeps publication manual', async () => {
  const { status, json } = await request({ transcript: 'मेरे पास पाँच सौ किलो प्याज है, बीस रुपये किलो में दे सकता हूँ, चार-पाँच दिन बाद ले सकते हैं।', today: '2026-12-05' });
  assert.equal(status, 200);
  assert.deepEqual(json.data.missing_fields, []);
  assert.equal(json.data.crop, 'प्याज');
  assert.equal(json.data.quantity_kg, 500);
  assert.equal(json.data.price_per_kg, 20);
  assert.equal(json.data.available_from, '2026-12-09');
});

test('incomplete transcript leaves missing fields empty', async () => {
  const { json } = await request({ transcript: 'आज 150 किलो टमाटर तैयार है', today: '2026-12-05' });
  assert.equal(json.data.price_per_kg, null);
  assert.ok(json.data.missing_fields.includes('price_per_kg'));
});

test('malformed transcript request is rejected', async () => {
  const { status, json } = await request({ transcript: '', today: '2026-12-05' });
  assert.equal(status, 422);
  assert.equal(json.error.code, 'VALIDATION_ERROR');
});

test('demo tokens reject tampering and expire after their fixed lifetime', () => {
  const secret = 'test-demo-secret-that-is-at-least-32-bytes';
  const now = Date.UTC(2026, 11, 5);
  const token = createDemoToken('user-rajesh', 'farmer', secret, now);

  assert.deepEqual(verifyDemoToken(token, secret, now), {
    uid: 'user-rajesh',
    role: 'farmer',
  });
  assert.equal(verifyDemoToken(token, 'a-different-secret-that-is-at-least-32-bytes', now), null);
  assert.equal(verifyDemoToken(token, secret, now + DEMO_TOKEN_TTL_SECONDS * 1000), null);
  assert.equal(verifyDemoToken(`${token.slice(0, -1)}x`, secret, now), null);
});

test('demo login is opt-in and authenticates only a seeded demo profile', async () => {
  const previousEnabled = process.env.ENABLE_DEMO_AUTH;
  const previousSecret = process.env.DEMO_AUTH_SECRET;
  const previousDatabaseRoot = process.env.FIREBASE_DATABASE_ROOT;
  const previousDatabaseProvider = app.locals.databaseProvider;
  const profile = {
    id: 'user-rajesh',
    name: 'Rajesh Kumar',
    role: 'farmer',
    active: true,
    preferredLanguage: 'hi',
    locality: 'Phulwari Sharif, Patna',
  };
  app.locals.databaseProvider = () => ({
    ref(path) {
      return {
        get: async () => ({ val: () => path === 'demo/farmgate-v1/users/user-rajesh' ? profile : null }),
      };
    },
  });

  try {
    await withServer(async baseUrl => {
      process.env.FIREBASE_DATABASE_ROOT = '/demo/farmgate-v1';
      process.env.ENABLE_DEMO_AUTH = 'false';
      const disabled = await fetch(`${baseUrl}/api/v1/demo-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'farmer' }),
      });
      assert.equal(disabled.status, 403);

      process.env.ENABLE_DEMO_AUTH = 'true';
      process.env.DEMO_AUTH_SECRET = 'test-demo-secret-that-is-at-least-32-bytes';
      const login = await fetch(`${baseUrl}/api/v1/demo-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'farmer' }),
      });
      const loginJson = await login.json();
      assert.equal(login.status, 200);
      assert.equal(loginJson.data.user.id, 'user-rajesh');
      assert.equal(loginJson.data.user.role, 'farmer');
      assert.deepEqual(
        verifyDemoToken(loginJson.data.token, process.env.DEMO_AUTH_SECRET),
        { uid: 'user-rajesh', role: 'farmer' }
      );

      const me = await fetch(`${baseUrl}/api/v1/me`, {
        headers: { authorization: `Bearer ${loginJson.data.token}` },
      });
      const meJson = await me.json();
      assert.equal(me.status, 200);
      assert.equal(meJson.data.id, 'user-rajesh');
      assert.equal(meJson.data.role, 'farmer');

      const invalidRole = await fetch(`${baseUrl}/api/v1/demo-login`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ role: 'admin' }),
      });
      assert.equal(invalidRole.status, 422);
    });
  } finally {
    if (previousEnabled === undefined) delete process.env.ENABLE_DEMO_AUTH;
    else process.env.ENABLE_DEMO_AUTH = previousEnabled;
    if (previousSecret === undefined) delete process.env.DEMO_AUTH_SECRET;
    else process.env.DEMO_AUTH_SECRET = previousSecret;
    if (previousDatabaseRoot === undefined) delete process.env.FIREBASE_DATABASE_ROOT;
    else process.env.FIREBASE_DATABASE_ROOT = previousDatabaseRoot;
    if (previousDatabaseProvider === undefined) delete app.locals.databaseProvider;
    else app.locals.databaseProvider = previousDatabaseProvider;
  }
});

function createInMemoryDb(initial = {}) {
  const root = structuredClone({
    users: {
      'user-rajesh': { id: 'user-rajesh', name: 'Rajesh Kumar', nameHi: 'राजेश कुमार', role: 'farmer', active: true, preferredLanguage: 'hi', locality: 'Phulwari Sharif, Patna' },
      'user-green-valley': { id: 'user-green-valley', name: 'Green Valley Society', role: 'buyer', active: true, preferredLanguage: 'en', locality: 'Boring Road, Patna' },
      'user-buyer-2': { id: 'user-buyer-2', name: 'Sunrise Mart', role: 'buyer', active: true, preferredLanguage: 'en', locality: 'Kankarbagh, Patna' },
      'user-hub-op': { id: 'user-hub-op', name: 'Amit Verma', role: 'hub', hubId: 'hub-phulwari', active: true, preferredLanguage: 'hi' },
      'user-hub-other': { id: 'user-hub-other', name: 'Other Hub Op', role: 'hub', hubId: 'hub-danapur', active: true, preferredLanguage: 'hi' },
      'user-hub-nohub': { id: 'user-hub-nohub', name: 'No Hub Op', role: 'hub', active: true, preferredLanguage: 'hi' },
    },
    market: { listings: {}, requirements: {}, deals: {}, quotes: {}, orders: {}, dispatches: {}, idempotency: {} },
    ...initial,
  });

  function getAt(path) {
    const parts = String(path || '').split('/').filter(Boolean);
    let cur = root;
    for (const p of parts) {
      if (cur == null || typeof cur !== 'object') return null;
      cur = cur[p];
    }
    return cur === undefined ? null : structuredClone(cur);
  }

  function setAt(path, val) {
    const parts = String(path || '').split('/').filter(Boolean);
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      cur[parts[i]] ||= {};
      cur = cur[parts[i]];
    }
    cur[parts.at(-1)] = structuredClone(val);
  }

  return {
    root,
    ref(path) {
      return {
        async get() {
          return { val: () => getAt(path) };
        },
        async set(val) {
          setAt(path, val);
        },
        async update(patch) {
          const cur = getAt(path) || {};
          setAt(path, { ...cur, ...patch });
        },
        async transaction(updater) {
          const cur = getAt(path);
          const next = updater(cur);
          if (next === undefined) return { committed: false };
          setAt(path, next);
          return { committed: true, snapshot: { val: () => getAt(path) } };
        },
      };
    },
  };
}

async function api(baseUrl, path, { method = 'GET', token, body, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}

test('two independent sessions complete full order lifecycle and demo settlement is gated', async () => {
  const secret = 'test-demo-secret-that-is-at-least-32-bytes';
  const prevSecret = process.env.DEMO_AUTH_SECRET;
  const prevDemoAuth = process.env.ENABLE_DEMO_AUTH;
  const prevDemoSettlement = process.env.ENABLE_DEMO_SETTLEMENT;
  const prevDbRoot = process.env.FIREBASE_DATABASE_ROOT;
  const prevProvider = app.locals.databaseProvider;

  const db = createInMemoryDb();
  app.locals.databaseProvider = () => db;
  process.env.ENABLE_DEMO_AUTH = 'true';
  process.env.DEMO_AUTH_SECRET = secret;
  process.env.ENABLE_DEMO_SETTLEMENT = 'false';
  delete process.env.FIREBASE_DATABASE_ROOT;

  const farmerToken = createDemoToken('user-rajesh', 'farmer', secret);
  const buyerToken = createDemoToken('user-green-valley', 'buyer', secret);
  const hubToken = createDemoToken('user-hub-op', 'hub', secret);

  try {
    await withServer(async (baseUrl) => {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

      // Farmer creates listing
      const l = await api(baseUrl, '/api/v1/listings', {
        method: 'POST', token: farmerToken,
        body: { cropCode: 'onion', weightKg: 500, rateRupeesPerKg: 23, availableDate: today },
      });
      assert.equal(l.status, 201);

      // Buyer creates requirement
      const r = await api(baseUrl, '/api/v1/requirements', {
        method: 'POST', token: buyerToken,
        body: { cropCode: 'onion', weightKg: 500, targetRateRupeesPerKg: 22, deliveryDate: today, deliveryAddress: 'Green Valley, Patna' },
      });
      assert.equal(r.status, 201);

      // Buyer starts deal, Farmer offers ₹23/kg, Buyer accepts
      const deal = await api(baseUrl, '/api/v1/deals', {
        method: 'POST', token: buyerToken,
        body: { listingId: l.json.data.id, requirementId: r.json.data.id },
      });
      assert.equal(deal.status, 201);

      const offer = await api(baseUrl, `/api/v1/deals/${deal.json.data.id}/offers`, {
        method: 'POST', token: farmerToken,
        body: { rateRupeesPerKg: 23, weightKg: 500, expectedVersion: 0 },
      });
      assert.equal(offer.status, 200);

      const accepted = await api(baseUrl, `/api/v1/deals/${deal.json.data.id}/accept`, {
        method: 'POST', token: buyerToken,
        body: { expectedVersion: 1 },
      });
      assert.equal(accepted.status, 200);
      const quote = accepted.json.data.quote;

      // Both confirm same quote
      const c1 = await api(baseUrl, `/api/v1/quotes/${quote.id}/confirm`, {
        method: 'POST', token: farmerToken, body: { version: quote.version },
      });
      assert.equal(c1.status, 200);
      assert.equal(c1.json.data.order, undefined);

      const c2 = await api(baseUrl, `/api/v1/quotes/${quote.id}/confirm`, {
        method: 'POST', token: buyerToken, body: { version: quote.version },
      });
      assert.equal(c2.status, 200);
      const orderId = c2.json.data.order.id;
      assert.equal(c2.json.data.order.buyerTotalPaise, 1327500);

      // Hub receives 510 kg, rejects 10 kg, accepts 500 kg, marks ready, dispatches, delivers
      assert.equal((await api(baseUrl, `/api/v1/orders/${orderId}/receive`, { method: 'POST', token: hubToken, body: { receivedWeightKg: 510 } })).status, 200);
      assert.equal((await api(baseUrl, `/api/v1/orders/${orderId}/inspections`, { method: 'POST', token: hubToken, body: { rejectedWeightKg: 10 } })).status, 200);
      assert.equal((await api(baseUrl, `/api/v1/orders/${orderId}/ready`, { method: 'POST', token: hubToken })).status, 200);

      const dispKey = 'dispatch-idem-1';
      const disp1 = await api(baseUrl, '/api/v1/dispatches', {
        method: 'POST', token: hubToken,
        headers: { 'Idempotency-Key': dispKey },
        body: { orderIds: [orderId], vehicleId: 'veh-three-wheeler' },
      });
      assert.equal(disp1.status, 201);

      // Duplicate dispatch with same key replays original; different payload returns 409; no key returns 409
      const dispReplay = await api(baseUrl, '/api/v1/dispatches', {
        method: 'POST', token: hubToken,
        headers: { 'Idempotency-Key': dispKey },
        body: { orderIds: [orderId], vehicleId: 'veh-three-wheeler' },
      });
      assert.equal(dispReplay.status, 201);
      assert.equal(dispReplay.json.data.id, disp1.json.data.id);

      const dispMismatch = await api(baseUrl, '/api/v1/dispatches', {
        method: 'POST', token: hubToken,
        headers: { 'Idempotency-Key': dispKey },
        body: { orderIds: [orderId], vehicleId: 'veh-small-goods' },
      });
      assert.equal(dispMismatch.status, 409);

      const dispDup = await api(baseUrl, '/api/v1/dispatches', {
        method: 'POST', token: hubToken,
        body: { orderIds: [orderId], vehicleId: 'veh-three-wheeler' },
      });
      assert.equal(dispDup.status, 409);

      const deliv = await api(baseUrl, `/api/v1/orders/${orderId}/delivered`, {
        method: 'POST', token: hubToken,
        body: { recipientAck: 'Green Valley Manager' },
      });
      assert.equal(deliv.status, 200);
      assert.equal(deliv.json.data.stage, 'DELIVERED');

      // Demo settlement disabled in commercial mode
      const blockedSettle = await api(baseUrl, `/api/v1/orders/${orderId}/demo-settlement`, {
        method: 'POST', token: hubToken,
      });
      assert.equal(blockedSettle.status, 403);

      // Demo settlement works when explicitly enabled
      process.env.ENABLE_DEMO_SETTLEMENT = 'true';
      const okSettle = await api(baseUrl, `/api/v1/orders/${orderId}/demo-settlement`, {
        method: 'POST', token: hubToken,
      });
      assert.equal(okSettle.status, 200);
      assert.equal(okSettle.json.data.settlement.mode, 'demo');
    });
  } finally {
    process.env.DEMO_AUTH_SECRET = prevSecret;
    process.env.ENABLE_DEMO_AUTH = prevDemoAuth;
    process.env.ENABLE_DEMO_SETTLEMENT = prevDemoSettlement;
    if (prevDbRoot === undefined) delete process.env.FIREBASE_DATABASE_ROOT;
    else process.env.FIREBASE_DATABASE_ROOT = prevDbRoot;
    app.locals.databaseProvider = prevProvider;
  }
});

test('concurrent buyers cannot over-reserve; authz, hub isolation, expired quotes, and shortfall amendments block correctly', async () => {
  const secret = 'test-demo-secret-that-is-at-least-32-bytes';
  const prevSecret = process.env.DEMO_AUTH_SECRET;
  const prevDemoAuth = process.env.ENABLE_DEMO_AUTH;
  const prevDbRoot = process.env.FIREBASE_DATABASE_ROOT;
  const prevProvider = app.locals.databaseProvider;

  const db = createInMemoryDb();
  app.locals.databaseProvider = () => db;
  process.env.ENABLE_DEMO_AUTH = 'true';
  process.env.DEMO_AUTH_SECRET = secret;
  delete process.env.FIREBASE_DATABASE_ROOT;

  const farmerToken = createDemoToken('user-rajesh', 'farmer', secret);
  const buyer1Token = createDemoToken('user-green-valley', 'buyer', secret);
  const buyer2Token = createDemoToken('user-buyer-2', 'buyer', secret);
  const hubToken = createDemoToken('user-hub-op', 'hub', secret);
  const otherHubToken = createDemoToken('user-hub-other', 'hub', secret);
  const noHubToken = createDemoToken('user-hub-nohub', 'hub', secret);

  try {
    await withServer(async (baseUrl) => {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

      // Unauthenticated and wrong-role checks
      assert.equal((await api(baseUrl, '/api/v1/listings')).status, 401);
      assert.equal((await api(baseUrl, '/api/v1/listings', { method: 'POST', token: buyer1Token, body: {} })).status, 403);

      const l = await api(baseUrl, '/api/v1/listings', {
        method: 'POST', token: farmerToken,
        body: { cropCode: 'potato', weightKg: 500, rateRupeesPerKg: 20, availableDate: today },
      });
      const r1 = await api(baseUrl, '/api/v1/requirements', {
        method: 'POST', token: buyer1Token,
        body: { cropCode: 'potato', weightKg: 500, targetRateRupeesPerKg: 20, deliveryDate: today, deliveryAddress: 'Addr 1' },
      });
      const r2 = await api(baseUrl, '/api/v1/requirements', {
        method: 'POST', token: buyer2Token,
        body: { cropCode: 'potato', weightKg: 500, targetRateRupeesPerKg: 20, deliveryDate: today, deliveryAddress: 'Addr 2' },
      });

      // Two deals against same 500 kg listing
      const d1 = (await api(baseUrl, '/api/v1/deals', { method: 'POST', token: buyer1Token, body: { listingId: l.json.data.id, requirementId: r1.json.data.id } })).json.data;
      const d2 = (await api(baseUrl, '/api/v1/deals', { method: 'POST', token: buyer2Token, body: { listingId: l.json.data.id, requirementId: r2.json.data.id } })).json.data;

      // Hub without hubId cannot read farmer/buyer deal
      assert.equal((await api(baseUrl, `/api/v1/deals/${d1.id}`, { token: noHubToken })).status, 404);

      await api(baseUrl, `/api/v1/deals/${d1.id}/offers`, { method: 'POST', token: farmerToken, body: { rateRupeesPerKg: 20, weightKg: 500, expectedVersion: 0 } });
      await api(baseUrl, `/api/v1/deals/${d2.id}/offers`, { method: 'POST', token: farmerToken, body: { rateRupeesPerKg: 20, weightKg: 500, expectedVersion: 0 } });

      const q1 = (await api(baseUrl, `/api/v1/deals/${d1.id}/accept`, { method: 'POST', token: buyer1Token, body: { expectedVersion: 1 } })).json.data.quote;
      const q2 = (await api(baseUrl, `/api/v1/deals/${d2.id}/accept`, { method: 'POST', token: buyer2Token, body: { expectedVersion: 1 } })).json.data.quote;

      // Farmer confirms both quotes, then both buyers race to confirm
      await api(baseUrl, `/api/v1/quotes/${q1.id}/confirm`, { method: 'POST', token: farmerToken, body: { version: 1 } });
      await api(baseUrl, `/api/v1/quotes/${q2.id}/confirm`, { method: 'POST', token: farmerToken, body: { version: 1 } });

      const [res1, res2] = await Promise.all([
        api(baseUrl, `/api/v1/quotes/${q1.id}/confirm`, { method: 'POST', token: buyer1Token, body: { version: 1 } }),
        api(baseUrl, `/api/v1/quotes/${q2.id}/confirm`, { method: 'POST', token: buyer2Token, body: { version: 1 } }),
      ]);
      const statuses = [res1.status, res2.status].sort();
      assert.deepEqual(statuses, [200, 409]);

      const winnerOrder = (res1.status === 200 ? res1 : res2).json.data.order;

      // Other hub operator and unrelated buyer cannot read or mutate the order
      assert.equal((await api(baseUrl, `/api/v1/orders/${winnerOrder.id}`, { token: otherHubToken })).status, 404);
      assert.equal((await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/receive`, { method: 'POST', token: otherHubToken, body: { receivedWeightKg: 500 } })).status, 404);

      // Shortfall inspection blocks ready/dispatch until both confirm amendment
      await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/receive`, { method: 'POST', token: hubToken, body: { receivedWeightKg: 450 } });
      const insp = await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/inspections`, { method: 'POST', token: hubToken, body: { rejectedWeightKg: 0 } });
      assert.equal(insp.json.data.amendment.status, 'pending');
      assert.equal((await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/ready`, { method: 'POST', token: hubToken })).status, 409);

      await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/amendment-confirm`, { method: 'POST', token: farmerToken });
      // Still blocked after only one party confirms
      assert.equal((await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/ready`, { method: 'POST', token: hubToken })).status, 409);

      const winnerBuyerToken = res1.status === 200 ? buyer1Token : buyer2Token;
      await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/amendment-confirm`, { method: 'POST', token: winnerBuyerToken });
      assert.equal((await api(baseUrl, `/api/v1/orders/${winnerOrder.id}/ready`, { method: 'POST', token: hubToken })).status, 200);

      // Expired quote blocks confirmation
      db.root.market.quotes['expired-q'] = { ...q1, id: 'expired-q', orderId: undefined, expiresAt: '2020-01-01T00:00:00.000Z', status: 'pending' };
      assert.equal((await api(baseUrl, '/api/v1/quotes/expired-q/confirm', { method: 'POST', token: buyer1Token, body: { version: 1 } })).status, 409);
    });
  } finally {
    process.env.DEMO_AUTH_SECRET = prevSecret;
    process.env.ENABLE_DEMO_AUTH = prevDemoAuth;
    if (prevDbRoot === undefined) delete process.env.FIREBASE_DATABASE_ROOT;
    else process.env.FIREBASE_DATABASE_ROOT = prevDbRoot;
    app.locals.databaseProvider = prevProvider;
  }
});

test('AI voice endpoints validate input and enforce 429 rate limits', async () => {
  const secret = 'test-demo-secret-that-is-at-least-32-bytes';
  const prevSecret = process.env.DEMO_AUTH_SECRET;
  const prevDemoAuth = process.env.ENABLE_DEMO_AUTH;
  const prevProvider = app.locals.databaseProvider;
  const db = createInMemoryDb();
  app.locals.databaseProvider = () => db;
  process.env.ENABLE_DEMO_AUTH = 'true';
  process.env.DEMO_AUTH_SECRET = secret;
  const farmerToken = createDemoToken('user-rajesh', 'farmer', secret);

  try {
    await withServer(async (baseUrl) => {
      // Invalid MIME rejected with 422
      const badAudio = await api(baseUrl, '/api/v1/ai/transcribe', {
        method: 'POST', token: farmerToken,
        body: { audioBase64: Buffer.from('hello').toString('base64'), mimeType: 'text/plain', today: '2026-12-05' },
      });
      assert.equal(badAudio.status, 422);

      // Valid draft requests succeed up to per-minute quota (10), then 429
      let lastStatus = 200;
      for (let i = 0; i < 12; i++) {
        const res = await api(baseUrl, '/api/v1/ai/listing-draft', {
          method: 'POST', token: farmerToken,
          body: { transcript: '500 किलो प्याज 20 रुपये किलो कल', today: '2026-12-05' },
        });
        lastStatus = res.status;
      }
      assert.equal(lastStatus, 429);
    });
  } finally {
    process.env.DEMO_AUTH_SECRET = prevSecret;
    process.env.ENABLE_DEMO_AUTH = prevDemoAuth;
    app.locals.databaseProvider = prevProvider;
  }
});
