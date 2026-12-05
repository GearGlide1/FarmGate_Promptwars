import { normalizeExtracted, regexExtract, validDate } from './parse.js';

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_PER_MIN = Number(process.env.AI_RATE_LIMIT_PER_MIN || 10);
const DAILY_LIMIT_MAX = Number(process.env.AI_RATE_LIMIT_PER_DAY || 100);
const PROVIDER_TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 12_000);
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/wav',
  'audio/x-wav',
  'audio/mp3',
  'audio/aac',
]);

// In-memory sliding window for single-instance / test use; production can swap for shared store.
const userWindows = new Map();

export function resetAiRateLimits() {
  userWindows.clear();
}

export function checkAiRateLimit(userId, now = Date.now()) {
  const dayKey = new Date(now).toISOString().slice(0, 10);
  let entry = userWindows.get(userId);
  if (!entry || entry.dayKey !== dayKey) {
    entry = { dayKey, dayCount: 0, timestamps: [] };
    userWindows.set(userId, entry);
  }
  entry.timestamps = entry.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (entry.timestamps.length >= RATE_LIMIT_MAX_PER_MIN || entry.dayCount >= DAILY_LIMIT_MAX) {
    return { allowed: false, retryAfterSec: 60 };
  }
  entry.timestamps.push(now);
  entry.dayCount += 1;
  return { allowed: true };
}

export function validateAudioPayload(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { ok: false, status: 422, code: 'VALIDATION_ERROR', message: 'ऑडियो डेटा खाली है।' };
  }
  if (buffer.length > MAX_AUDIO_BYTES) {
    return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'ऑडियो फाइल 10 MB से बड़ी नहीं हो सकती।' };
  }
  const baseMime = String(mimeType || '').split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(baseMime)) {
    return { ok: false, status: 422, code: 'VALIDATION_ERROR', message: 'अमान्य ऑडियो फ़ॉर्मेट।' };
  }
  return { ok: true, mimeType: baseMime };
}

async function fetchWithTimeout(url, options, timeoutMs = PROVIDER_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('AI_TIMEOUT')), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function transcribeHindiAudio(buffer, mimeType, filename = 'recording.webm') {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    const err = new Error('वॉइस ट्रांसक्रिप्शन सेवा उपलब्ध नहीं है। कृपया मैन्युअल रूप से भरें।');
    err.code = 'AI_UNAVAILABLE';
    err.status = 503;
    throw err;
  }

  const model = process.env.GROQ_WHISPER_MODEL || 'whisper-large-v3-turbo';
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), filename);
  form.append('model', model);
  form.append('language', 'hi');
  form.append('response_format', 'json');

  let response;
  try {
    response = await fetchWithTimeout('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
  } catch (err) {
    if (err?.name === 'AbortError' || err?.message === 'AI_TIMEOUT') {
      const timeoutErr = new Error('आवाज़ समझने में समय सीमा समाप्त हो गई। कृपया मैन्युअल रूप से भरें।');
      timeoutErr.code = 'AI_TIMEOUT';
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    const netErr = new Error('वॉइस सेवा से संपर्क नहीं हो सका।');
    netErr.code = 'AI_UNAVAILABLE';
    netErr.status = 503;
    throw netErr;
  }

  if (response.status === 429) {
    const rateErr = new Error('अभी बहुत अधिक अनुरोध हैं। थोड़ी देर बाद कोशिश करें या मैन्युअल रूप से भरें।');
    rateErr.code = 'RATE_LIMITED';
    rateErr.status = 429;
    throw rateErr;
  }
  if (!response.ok) {
    const upErr = new Error('वॉइस ट्रांसक्रिप्शन विफल रहा। कृपया मैन्युअल रूप से भरें।');
    upErr.code = 'AI_UPSTREAM_ERROR';
    upErr.status = 503;
    throw upErr;
  }

  let data;
  try {
    data = await response.json();
  } catch {
    const parseErr = new Error('अमान्य ट्रांसक्रिप्शन प्रतिक्रिया।');
    parseErr.code = 'AI_INVALID_OUTPUT';
    parseErr.status = 422;
    throw parseErr;
  }

  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  if (!text) {
    const emptyErr = new Error('आवाज़ स्पष्ट नहीं थी। कृपया दोबारा बोलें या मैन्युअल रूप से भरें।');
    emptyErr.code = 'AI_INVALID_OUTPUT';
    emptyErr.status = 422;
    throw emptyErr;
  }
  return text;
}

export async function extractListingDraft(transcript, today) {
  if (!validDate(today) || typeof transcript !== 'string' || transcript.trim().length < 2 || transcript.length > 2000) {
    const err = new Error('बोली गई बात और सही तारीख भेजें।');
    err.code = 'VALIDATION_ERROR';
    err.status = 422;
    throw err;
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return regexExtract(transcript, today);
  }

  const model = process.env.GROQ_TEXT_MODEL || 'llama-3.1-8b-instant';
  try {
    const response = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              `Extract produce listing fields from untrusted Hindi/Hinglish farmer speech. Today is ${today} (Asia/Kolkata). ` +
              'Return ONLY JSON with keys: crop (string|null: प्याज, आलू, टमाटर, गोभी, अन्य, or null), ' +
              'quantity_kg (number|null), price_per_kg (number|null), available_from (YYYY-MM-DD|null). Never invent missing values.',
          },
          { role: 'user', content: transcript },
        ],
      }),
    });

    if (response.status === 429) {
      const rateErr = new Error('अभी बहुत अधिक अनुरोध हैं। थोड़ी देर बाद कोशिश करें या मैन्युअल रूप से भरें।');
      rateErr.code = 'RATE_LIMITED';
      rateErr.status = 429;
      throw rateErr;
    }
    if (!response.ok) {
      return regexExtract(transcript, today);
    }

    const payload = await response.json();
    const rawContent = payload?.choices?.[0]?.message?.content;
    const parsed = JSON.parse(rawContent);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return regexExtract(transcript, today);
    }
    return normalizeExtracted(parsed, today, transcript);
  } catch (err) {
    if (err?.status === 429) throw err;
    if (err?.name === 'AbortError' || err?.message === 'AI_TIMEOUT') {
      const timeoutErr = new Error('ड्राफ्ट बनाने में समय सीमा समाप्त हो गई। कृपया मैन्युअल रूप से भरें।');
      timeoutErr.code = 'AI_TIMEOUT';
      timeoutErr.status = 504;
      throw timeoutErr;
    }
    return regexExtract(transcript, today);
  }
}
