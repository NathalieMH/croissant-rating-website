// Client for the Bureau gatekeeper. The session token lives in localStorage and is sent as a bearer token.
import { CONFIG } from './config.js';
import { storage } from './storage.js';

const TOKEN_KEY = 'bic.session';

export class ApiError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function workerConfigured() {
  return Boolean(CONFIG.WORKER_URL);
}

export function getSession() {
  const s = storage.getJSON(TOKEN_KEY);
  if (!s || !s.token || !s.expires || s.expires < Date.now()) return null;
  return s;
}

export function setSession(s) {
  storage.setJSON(TOKEN_KEY, s);
}

export function clearSession() {
  storage.remove(TOKEN_KEY);
}

export async function call(path, { method = 'GET', body, signal, auth = true, timeout = 20000 } = {}) {
  if (!workerConfigured()) throw new ApiError(0, 'worker_not_configured');
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const session = getSession();
  if (auth && session) headers.Authorization = `Bearer ${session.token}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), timeout);
  signal?.addEventListener('abort', () => ctrl.abort(signal.reason));
  let res;
  try {
    res = await fetch(CONFIG.WORKER_URL.replace(/\/$/, '') + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth) clearSession();
    throw new ApiError(res.status, data.error || 'http_error', data);
  }
  return data;
}
