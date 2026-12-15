// Starts the static site, the mock GitHub server and a local Worker on :8787.
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const art = `${root}tests/.artifacts`;
export const STATE = `${art}/state.json`;

const COMMON = {
  SITE_ORIGIN: 'http://localhost:8080',
  RP_ID: 'localhost',
  GITHUB_API: 'http://localhost:8790/github',
  GITHUB_TOKEN: 'test-token',
  SESSION_KEY: 'test-session-key-0123456789abcdefghijkl',
  GITHUB_REPO: 'test/bic',
  SITE_URL: 'http://localhost:8080/',
};

async function waitFor(url, ms = 60000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const r = await fetch(url);
      if (r.status < 500) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`timeout waiting for ${url}`);
}

function invite(persist, user, name, title) {
  const r = spawnSync('node', ['scripts/invite.mjs', user, '--name', name, '--title', title, '--local', '--persist-to', persist, '--site-url', 'http://localhost:8080/'], { cwd: `${root}worker`, encoding: 'utf8' });
  const m = /#\/enroll\/([A-Za-z0-9_-]+)/.exec(r.stdout);
  if (!m) throw new Error(`invite failed: ${r.stdout}\n${r.stderr}`);
  return m[1];
}

function worker(port, persist, vars) {
  const args = ['--no-install', 'wrangler', 'dev', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', persist, '--inspector-port', String(port + 1000)];
  for (const [k, v] of Object.entries(vars)) args.push('--var', `${k}:${v}`);
  return spawn('npx', args, { cwd: `${root}worker`, stdio: 'ignore', detached: true });
}

export default async function setup() {
  rmSync(`${art}/kv-on`, { recursive: true, force: true });
  mkdirSync(`${art}/screens`, { recursive: true });
  const invites = {
    on: invite(`${art}/kv-on`, 'alexander', 'Alexander Hager', 'Chief Croissant Inspector'),
    on2: invite(`${art}/kv-on`, 'alexander', 'Alexander Hager', 'Chief Croissant Inspector'),
  };
  const procs = [
    spawn('python3', ['-m', 'http.server', '8080', '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore', detached: true }),
    spawn('node', ['tests/mock/server.mjs'], { cwd: root, stdio: 'ignore', detached: true }),
    worker(8787, `${art}/kv-on`, COMMON),
  ];
  writeFileSync(STATE, JSON.stringify({ pids: procs.map((p) => p.pid), invites }));
  await Promise.all([waitFor('http://localhost:8080/index.html'), waitFor('http://localhost:8790/__state'), waitFor('http://127.0.0.1:8787/health')]);
}
