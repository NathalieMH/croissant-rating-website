import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../scripts/launch-checks.mjs';

const good = () => ({
  toml: { SITE_ORIGIN: 'https://hager.github.io', RP_ID: 'hager.github.io', SITE_URL: 'https://hager.github.io/bic/', GITHUB_REPO: 'hager/bic', kvId: '0123456789abcdef0123456789abcdef', ratelimits: ['AUTH_LIMITER', 'WRITE_LIMITER', 'GOOGLE_LIMITER'] },
  secrets: ['GITHUB_TOKEN', 'SESSION_KEY', 'GOOGLE_PLACES_KEY', 'GOOGLE_DAILY_CAP', 'GOOGLE_QUOTA_CONFIRMED'],
  health: { ok: true, google: { enabled: true }, configured: { githubToken: true, sessionKey: true, kv: true } },
  site: { workerUrl: 'https://bic-gatekeeper.hager.workers.dev', embedKey: 'AIzaPublicEmbedKey', csp: "connect-src 'self' https://*.workers.dev" },
  leaks: [],
});

const failing = (r) => r.filter((x) => !x.ok).map((x) => x.name);

test('everything configured: all checks pass', () => {
  assert.deepEqual(failing(evaluate(good())), []);
});

test('fails while the Google quota is not confirmed', () => {
  const f = good();
  f.secrets = f.secrets.filter((s) => s !== 'GOOGLE_QUOTA_CONFIRMED' && s !== 'GOOGLE_DAILY_CAP');
  f.health.google = { enabled: false, reason: 'daily_cap_missing' };
  const names = failing(evaluate(f));
  assert.ok(names.includes('Secret GOOGLE_QUOTA_CONFIRMED is set'));
  assert.ok(names.includes('Secret GOOGLE_DAILY_CAP is set'));
  assert.ok(names.some((n) => n.startsWith('Google is enabled')));
});

test('placeholders in wrangler.toml fail', () => {
  const f = good();
  f.toml.SITE_ORIGIN = 'https://OWNER.github.io';
  f.toml.kvId = 'REPLACE_WITH_KV_NAMESPACE_ID';
  assert.equal(failing(evaluate(f)).length >= 3, true);
});

test('a committed token fails', () => {
  const f = good();
  f.leaks = ['worker/.dev.vars'];
  assert.deepEqual(failing(evaluate(f)), ['No secrets committed in the repository']);
});
