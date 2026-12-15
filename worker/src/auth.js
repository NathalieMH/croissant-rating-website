// Passkeys (SimpleWebAuthn), one-time enrollment links, recovery codes and signed sessions.
// Users live in Workers KV, so adding an inspector means adding a user, not changing code.
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';
import { HttpError, b64url, fromB64url, randomBytes, sha256Hex, constantTimeEqual } from './util.js';

const SESSION_DAYS = 30;
const CHALLENGE_TTL = 300;
const enc = new TextEncoder();

// ---------- Users ----------

export async function getUser(env, id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(id)) return null;
  return env.BIC_KV.get(`user:${id}`, 'json');
}

async function putUser(env, user) {
  await env.BIC_KV.put(`user:${user.id}`, JSON.stringify(user));
}

export function publicUser(user) {
  return { id: user.id, name: user.name, title: user.title };
}

// ---------- Sessions: HMAC-signed tokens, revocable per user via a generation counter ----------

async function hmacKey(env) {
  if (!env.SESSION_KEY || env.SESSION_KEY.length < 32) throw new HttpError(500, 'session_key_missing');
  return crypto.subtle.importKey('raw', enc.encode(env.SESSION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function issueSession(env, user) {
  const exp = Date.now() + SESSION_DAYS * 86400 * 1000;
  const payload = b64url(enc.encode(JSON.stringify({ sub: user.id, gen: user.gen || 0, exp })));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(payload)));
  return { token: `${payload}.${b64url(sig)}`, expires: exp };
}

/** Returns the inspector for a valid bearer token, or throws 401. */
export async function requireInspector(env, request) {
  const header = request.headers.get('authorization') || '';
  const m = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/.exec(header);
  if (!m) throw new HttpError(401, 'unauthorized');
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(env), fromB64url(m[2]), enc.encode(m[1]));
  if (!ok) throw new HttpError(401, 'unauthorized');
  let claims;
  try {
    claims = JSON.parse(new TextDecoder().decode(fromB64url(m[1])));
  } catch {
    throw new HttpError(401, 'unauthorized');
  }
  if (!claims.exp || claims.exp < Date.now()) throw new HttpError(401, 'session_expired');
  const user = await getUser(env, claims.sub);
  if (!user || user.role !== 'inspector' || (user.gen || 0) !== claims.gen) throw new HttpError(401, 'unauthorized');
  return user;
}

export async function revokeAll(env, user) {
  user.gen = (user.gen || 0) + 1;
  await putUser(env, user);
}

// ---------- Recovery codes: 160 random bits, shown once, stored as SHA-256 ----------

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32

export function newRecoveryCode() {
  const bytes = randomBytes(20);
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  return out.match(/.{4}/g).join('-');
}

export function normalizeRecoveryCode(code) {
  return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}

const recoveryHash = (code) => sha256Hex(`bic-recovery:${normalizeRecoveryCode(code)}`);

// ---------- WebAuthn ----------

function rp(env) {
  return { rpID: env.RP_ID, origin: env.SITE_ORIGIN, rpName: env.RP_NAME || 'Bureau International des Croissants' };
}

async function saveChallenge(env, data) {
  const id = b64url(randomBytes(16));
  await env.BIC_KV.put(`chal:${id}`, JSON.stringify(data), { expirationTtl: CHALLENGE_TTL });
  return id;
}

async function takeChallenge(env, id, type) {
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(id)) throw new HttpError(400, 'invalid_challenge');
  const data = await env.BIC_KV.get(`chal:${id}`, 'json');
  if (!data || data.type !== type) throw new HttpError(400, 'invalid_challenge');
  await env.BIC_KV.delete(`chal:${id}`);
  return data;
}

/** The KV key and user of a valid invite token. */
async function readInvite(env, token) {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{20,100}$/.test(token)) throw new HttpError(400, 'invalid_invite');
  const inviteKey = `invite:${await sha256Hex(token)}`;
  const invite = await env.BIC_KV.get(inviteKey, 'json');
  const user = invite && (await getUser(env, invite.userId));
  if (!user || user.role !== 'inspector') throw new HttpError(400, 'invalid_invite');
  return { inviteKey, user };
}

/** Who an invite is for, to greet them by name. Does not use the invite up. */
export async function inviteInfo(env, body) {
  return { user: publicUser((await readInvite(env, body.invite)).user) };
}

/** Enrollment starts with a one-time invite token or with the user's recovery code. */
export async function enrollOptions(env, body) {
  let user;
  let via;
  let inviteKey;
  if (typeof body.invite === 'string') {
    ({ inviteKey, user } = await readInvite(env, body.invite));
    via = 'invite';
  } else {
    user = await getUser(env, body.userId);
    const ok = user && user.recoveryHash && constantTimeEqual(await recoveryHash(body.recoveryCode), user.recoveryHash);
    if (!ok) throw new HttpError(400, 'invalid_recovery');
    via = 'recovery';
  }
  if (user.role !== 'inspector') throw new HttpError(400, 'invalid_recovery');
  const { rpID, rpName } = rp(env);
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: user.id,
    userDisplayName: user.name,
    userID: enc.encode(user.id),
    attestationType: 'none',
    excludeCredentials: (user.credentials || []).map((c) => ({ id: c.id, transports: c.transports })),
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
  });
  const challengeId = await saveChallenge(env, { type: 'reg', challenge: options.challenge, userId: user.id, via, inviteKey });
  return { options, challengeId };
}

export async function enrollVerify(env, body) {
  const ch = await takeChallenge(env, body.challengeId, 'reg');
  const user = await getUser(env, ch.userId);
  if (!user) throw new HttpError(400, 'invalid_challenge');
  if (ch.via === 'invite' && !(await env.BIC_KV.get(ch.inviteKey))) throw new HttpError(400, 'invalid_invite');
  const { rpID, origin } = rp(env);
  let result;
  try {
    result = await verifyRegistrationResponse({ response: body.response, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
  } catch {
    throw new HttpError(400, 'passkey_rejected');
  }
  if (!result.verified || !result.registrationInfo) throw new HttpError(400, 'passkey_rejected');
  const { credential } = result.registrationInfo;
  user.credentials = [...(user.credentials || []), {
    id: credential.id,
    publicKey: b64url(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports || [],
    createdAt: new Date().toISOString(),
  }];
  let recoveryCode;
  if (!user.recoveryHash || ch.via === 'recovery') {
    // A used recovery code is replaced, and all other sessions end (the old devices may be lost).
    recoveryCode = newRecoveryCode();
    user.recoveryHash = await recoveryHash(recoveryCode);
    if (ch.via === 'recovery') user.gen = (user.gen || 0) + 1;
  }
  await putUser(env, user);
  await env.BIC_KV.put(`cred:${credential.id}`, user.id);
  if (ch.via === 'invite') await env.BIC_KV.delete(ch.inviteKey);
  return { ...(await issueSession(env, user)), user: publicUser(user), recoveryCode };
}

export async function loginOptions(env) {
  const { rpID } = rp(env);
  const options = await generateAuthenticationOptions({ rpID, userVerification: 'required', allowCredentials: [] });
  const challengeId = await saveChallenge(env, { type: 'auth', challenge: options.challenge });
  return { options, challengeId };
}

export async function loginVerify(env, body) {
  const ch = await takeChallenge(env, body.challengeId, 'auth');
  const credId = body.response && body.response.id;
  if (typeof credId !== 'string' || credId.length > 1400) throw new HttpError(400, 'passkey_rejected');
  const userId = await env.BIC_KV.get(`cred:${credId}`);
  const user = userId && (await getUser(env, userId));
  const stored = user && (user.credentials || []).find((c) => c.id === credId);
  if (!stored || user.role !== 'inspector') throw new HttpError(400, 'passkey_rejected');
  const { rpID, origin } = rp(env);
  let result;
  try {
    result = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: ch.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: { id: stored.id, publicKey: fromB64url(stored.publicKey), counter: stored.counter, transports: stored.transports },
    });
  } catch {
    throw new HttpError(400, 'passkey_rejected');
  }
  if (!result.verified) throw new HttpError(400, 'passkey_rejected');
  if (result.authenticationInfo.newCounter !== stored.counter) {
    stored.counter = result.authenticationInfo.newCounter;
    await putUser(env, user);
  }
  return { ...(await issueSession(env, user)), user: publicUser(user) };
}
