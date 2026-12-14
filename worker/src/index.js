// The Bureau gatekeeper: sign-in, saving to the repository, and the Google Places proxy.
// Everyone except a signed-in inspector can only reach /health and the sign-in endpoints.
import { HttpError, json, readJson, limit, clientIp, b64url, randomBytes } from './util.js';
import { requireInspector, publicUser, revokeAll, enrollOptions, enrollVerify, loginOptions, loginVerify } from './auth.js';
import { readLatest, commitChange } from './github.js';
import { googleStatus, autocomplete, details } from './google.js';
import {
  fileInspection, editInspection, editPlace, removeHistoryEntry, deletePlace, removeDemoEntries, MutationError,
} from '../../assets/js/shared/mutations.js';
import continents from '../../data/continents.json';

const SMALL_BODY = 64 * 1024;
const PHOTO_BODY = 2_600_000;

function cors(env, request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== env.SITE_ORIGIN) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

function context(user) {
  return {
    inspectorId: user.id,
    inspector: { name: user.name, title: user.title },
    now: new Date(),
    rand: () => b64url(randomBytes(3)).toLowerCase().replace(/[^a-z0-9]/g, '0'),
    continentOf: (c) => continents[c],
  };
}

async function write(env, user, change) {
  await limit(env.WRITE_LIMITER, user.id);
  const result = await commitChange(env, (doc) => change(doc, context(user)));
  return { doc: result.doc, placeId: result.placeId, number: result.number };
}

const placeRoute = /^\/api\/places\/([a-z0-9-]{1,90})$/;
const inspectionRoute = /^\/api\/places\/([a-z0-9-]{1,90})\/inspections\/(\d{1,7})$/;

async function route(request, env) {
  const url = new URL(request.url);
  const { pathname: path } = url;
  const method = request.method;

  if (path === '/health' && method === 'GET') {
    const g = googleStatus(env);
    return {
      ok: true,
      google: { enabled: g.enabled, reason: g.reason || null },
      configured: { githubToken: Boolean(env.GITHUB_TOKEN), sessionKey: Boolean(env.SESSION_KEY && env.SESSION_KEY.length >= 32), kv: Boolean(env.BIC_KV) },
    };
  }

  // Sign-in
  if (path.startsWith('/auth/') && method === 'POST') {
    if (path === '/auth/revoke-all') {
      const user = await requireInspector(env, request);
      await revokeAll(env, user);
      return { ok: true };
    }
    await limit(env.AUTH_LIMITER, clientIp(request));
    const body = await readJson(request, SMALL_BODY);
    if (path === '/auth/login/options') return loginOptions(env);
    if (path === '/auth/login/verify') return loginVerify(env, body);
    if (path === '/auth/enroll/options') return enrollOptions(env, body);
    if (path === '/auth/enroll/verify') return enrollVerify(env, body);
    throw new HttpError(404, 'not_found');
  }

  if (!path.startsWith('/api/')) throw new HttpError(404, 'not_found');
  const user = await requireInspector(env, request);

  if (path === '/api/me' && method === 'GET') return { user: publicUser(user), google: googleStatus(env).enabled };
  if (path === '/api/entries' && method === 'GET') return { doc: await readLatest(env) };

  if (path === '/api/google/autocomplete' && method === 'POST') {
    await limit(env.GOOGLE_LIMITER, user.id);
    return autocomplete(env, await readJson(request, SMALL_BODY));
  }
  if (path === '/api/google/details' && method === 'POST') {
    await limit(env.GOOGLE_LIMITER, user.id);
    return details(env, await readJson(request, SMALL_BODY));
  }

  if (path === '/api/inspections' && method === 'POST') {
    const body = await readJson(request, PHOTO_BODY);
    // One random suffix per request, so a retried commit creates the same place ID.
    const suffix = b64url(randomBytes(3)).toLowerCase().replace(/[^a-z0-9]/g, '0');
    return write(env, user, (doc, ctx) => fileInspection(doc, body, { ...ctx, rand: () => suffix }));
  }
  if (path === '/api/demo/remove' && method === 'POST') return write(env, user, (doc, ctx) => removeDemoEntries(doc, ctx));

  let m = inspectionRoute.exec(path);
  if (m) {
    const [, placeId, n] = m;
    if (method === 'PATCH') {
      const body = await readJson(request, PHOTO_BODY);
      return write(env, user, (doc, ctx) => editInspection(doc, placeId, Number(n), body, ctx));
    }
    if (method === 'DELETE') return write(env, user, (doc, ctx) => removeHistoryEntry(doc, placeId, Number(n), ctx));
  }
  m = placeRoute.exec(path);
  if (m) {
    const [, placeId] = m;
    if (method === 'PATCH') {
      const body = await readJson(request, SMALL_BODY);
      return write(env, user, (doc, ctx) => editPlace(doc, placeId, body, ctx));
    }
    if (method === 'DELETE') return write(env, user, (doc, ctx) => deletePlace(doc, placeId, ctx));
  }
  throw new HttpError(404, 'not_found');
}

export default {
  async fetch(request, env) {
    const headers = cors(env, request);
    const origin = request.headers.get('origin');
    if (request.method === 'OPTIONS') return new Response(null, { status: origin === env.SITE_ORIGIN ? 204 : 403, headers });
    // Browsers on other sites may not use the gatekeeper at all.
    if (origin && origin !== env.SITE_ORIGIN) return json({ error: 'forbidden_origin' }, 403);
    try {
      return json(await route(request, env), 200, headers);
    } catch (e) {
      if (e instanceof HttpError || e instanceof MutationError) return json({ error: e.code, ...e.extra }, e.status, headers);
      console.error('Unhandled error:', e && e.message);
      return json({ error: 'internal_error' }, 500, headers);
    }
  },
};
