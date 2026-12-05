import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEMO_TOKEN_TTL_SECONDS = 12 * 60 * 60;

const DEMO_ISSUER = 'farmgate-demo';
const DEMO_ROLES = new Set(['farmer', 'buyer', 'hub']);

export function createDemoToken(uid, role, secret, now = Date.now()) {
  const issuedAt = Math.floor(now / 1000);
  const claims = {
    iss: DEMO_ISSUER,
    sub: uid,
    role,
    iat: issuedAt,
    exp: issuedAt + DEMO_TOKEN_TTL_SECONDS,
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const signature = createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyDemoToken(token, secret, now = Date.now()) {
  if (
    typeof token !== 'string' ||
    typeof secret !== 'string' ||
    Buffer.byteLength(secret) < 32
  ) {
    return null;
  }

  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  const expected = createHmac('sha256', secret).update(payload).digest();
  const received = Buffer.from(signature, 'base64url');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return null;
  }

  let claims;
  try {
    claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  const nowSeconds = Math.floor(now / 1000);
  if (
    claims?.iss !== DEMO_ISSUER ||
    typeof claims.sub !== 'string' ||
    claims.sub.length === 0 ||
    !DEMO_ROLES.has(claims.role) ||
    !Number.isInteger(claims.iat) ||
    !Number.isInteger(claims.exp) ||
    claims.iat > nowSeconds ||
    claims.exp <= nowSeconds ||
    claims.exp - claims.iat !== DEMO_TOKEN_TTL_SECONDS
  ) {
    return null;
  }

  return { uid: claims.sub, role: claims.role };
}
