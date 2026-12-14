// The launch conditions, as a pure function of collected facts (so they can be tested).

const SECRETS = ['GITHUB_TOKEN', 'SESSION_KEY', 'GOOGLE_PLACES_KEY', 'GOOGLE_DAILY_CAP', 'GOOGLE_QUOTA_CONFIRMED'];

/**
 * facts: { toml: {SITE_ORIGIN, RP_ID, SITE_URL, GITHUB_REPO, kvId, ratelimits},
 *          secrets: string[] | null, health: object | null, site: {workerUrl, embedKey, csp}, leaks: string[] }
 * Returns [{ name, ok, detail }].
 */
export function evaluate(f) {
  const out = [];
  const check = (name, ok, detail = '') => out.push({ name, ok: Boolean(ok), detail });
  const t = f.toml;
  const placeholder = (v) => !v || /OWNER|REPO|REPLACE/.test(v);

  check('wrangler.toml: SITE_ORIGIN is set (https, no path)', !placeholder(t.SITE_ORIGIN) && /^https:\/\/[^/]+$/.test(t.SITE_ORIGIN), t.SITE_ORIGIN);
  let host = '';
  try {
    host = new URL(t.SITE_ORIGIN).host;
  } catch { /* reported by the check above */ }
  check('wrangler.toml: RP_ID is the site\'s host', !placeholder(t.RP_ID) && t.RP_ID === host, t.RP_ID);
  check('wrangler.toml: SITE_URL is on SITE_ORIGIN', !placeholder(t.SITE_URL) && t.SITE_URL.startsWith(`${t.SITE_ORIGIN}/`), t.SITE_URL);
  check('wrangler.toml: GITHUB_REPO is set', !placeholder(t.GITHUB_REPO) && /^[\w.-]+\/[\w.-]+$/.test(t.GITHUB_REPO), t.GITHUB_REPO);
  check('wrangler.toml: KV namespace ID is set', !placeholder(t.kvId) && /^[0-9a-f]{32}$/.test(t.kvId), t.kvId);
  check('wrangler.toml: rate limiters configured', ['AUTH_LIMITER', 'WRITE_LIMITER', 'GOOGLE_LIMITER'].every((n) => t.ratelimits.includes(n)));

  if (f.secrets === null) {
    check('Worker secrets can be listed (wrangler login)', false, 'run `npx wrangler login`, then deploy the Worker');
  }
  for (const s of SECRETS) {
    const detail = s === 'GOOGLE_DAILY_CAP' || s === 'GOOGLE_QUOTA_CONFIRMED'
      ? 'set it only after the hard daily quota is in place in Google Cloud (README, step 5)'
      : '';
    check(`Secret ${s} is set`, f.secrets && f.secrets.includes(s), f.secrets && f.secrets.includes(s) ? '' : detail);
  }

  const h = f.health;
  check('Deployed Worker answers /health', h && h.ok, h ? '' : `no answer from ${f.site.workerUrl || '(WORKER_URL not set)'}`);
  check('Worker has its GitHub token, session key and KV', h && h.configured && h.configured.githubToken && h.configured.sessionKey && h.configured.kv);
  check('Google is enabled (key + GOOGLE_DAILY_CAP + GOOGLE_QUOTA_CONFIRMED)', h && h.google && h.google.enabled, h && h.google && !h.google.enabled ? `disabled: ${h.google.reason}` : '');

  const wu = f.site.workerUrl;
  check('config.js: WORKER_URL is set (https)', /^https:\/\//.test(wu || ''), wu);
  let workerOrigin = '';
  try {
    workerOrigin = new URL(wu).origin;
  } catch { /* reported above */ }
  const cspOk = workerOrigin && (f.site.csp.includes(workerOrigin) || (workerOrigin.endsWith('.workers.dev') && f.site.csp.includes('https://*.workers.dev')));
  check('index.html: CSP connect-src allows the Worker', cspOk);
  check('config.js: EMBED_KEY (Maps Embed API key) is set', Boolean(f.site.embedKey), 'the map preview stays hidden without it');
  check('No secrets committed in the repository', f.leaks.length === 0, f.leaks.join(', '));
  return out;
}
