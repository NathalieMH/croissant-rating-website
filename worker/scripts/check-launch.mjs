// npm run check-launch: checks every launch condition and exits non-zero if any fails.
// The site is not live until every item passes.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { tomlVar, toml, wrangler, workerDir } from './lib.mjs';
import { evaluate } from './launch-checks.mjs';

const repo = join(workerDir, '..');

function siteFacts() {
  const config = readFileSync(join(repo, 'assets/js/config.js'), 'utf8');
  const html = readFileSync(join(repo, 'index.html'), 'utf8');
  const get = (k) => (new RegExp(`${k}:\\s*'([^']*)'`).exec(config) || [])[1] || '';
  return {
    workerUrl: process.env.BIC_WORKER_URL || get('WORKER_URL'),
    embedKey: get('EMBED_KEY'),
    csp: (/Content-Security-Policy" content="([^"]+)"/.exec(html) || [])[1] || '',
  };
}

function tomlFacts() {
  const text = toml();
  return {
    SITE_ORIGIN: tomlVar('SITE_ORIGIN'),
    RP_ID: tomlVar('RP_ID'),
    SITE_URL: tomlVar('SITE_URL'),
    GITHUB_REPO: tomlVar('GITHUB_REPO'),
    kvId: (/^id\s*=\s*"([^"]*)"/m.exec(text) || [])[1] || '',
    ratelimits: [...text.matchAll(/^name\s*=\s*"(\w+_LIMITER)"/gm)].map((m) => m[1]),
  };
}

function secretNames() {
  if (process.env.BIC_SKIP_WRANGLER) return null;
  const r = wrangler(['secret', 'list', '--format', 'json']);
  if (r.status !== 0) return null;
  try {
    return JSON.parse(r.stdout).map((s) => s.name);
  } catch {
    return null;
  }
}

async function health(url) {
  if (!url) return null;
  try {
    const res = await fetch(`${url.replace(/\/$/, '')}/health`, { signal: AbortSignal.timeout(8000) });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

/** Looks for tokens and keys that must never be in the repository. */
function leaks() {
  const found = [];
  const patterns = [/github_pat_[A-Za-z0-9_]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (['node_modules', '.git', '.wrangler', 'test-results', 'playwright-report'].includes(name)) continue;
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else if (st.size < 2_000_000 && /\.(js|mjs|json|toml|html|md|txt|vars|env|yml|yaml)$|^\.dev\.vars$|^\.env/.test(name)) {
        const text = readFileSync(p, 'utf8');
        const rel = relative(repo, p);
        if (patterns.some((re) => re.test(text))) found.push(rel);
        // Google keys may appear only as the public Embed key in config.js.
        if (rel !== 'assets/js/config.js' && /AIza[0-9A-Za-z_-]{35}/.test(text)) found.push(rel);
      }
    }
  };
  walk(repo);
  return found;
}

const site = siteFacts();
const results = evaluate({ toml: tomlFacts(), secrets: secretNames(), health: await health(site.workerUrl), site, leaks: leaks() });
console.log('\nLaunch checklist, Bureau International des Croissants\n');
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail && !r.ok ? `\n        ${r.detail}` : ''}`);
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} check(s) failed. The site is NOT ready to launch.\n` : '\nAll checks passed. The site may launch.\n');
process.exit(failed ? 1 : 0);
