import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const workerDir = fileURLToPath(new URL('..', import.meta.url));

/** Reads a [vars] value from wrangler.toml. */
export function tomlVar(name) {
  const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
  const m = new RegExp(`^${name}\\s*=\\s*"([^"]*)"`, 'm').exec(toml);
  return m ? m[1] : '';
}

export function toml() {
  return readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
}

/** Runs wrangler with the given arguments; returns { status, stdout, stderr }. */
export function wrangler(args, { input } = {}) {
  const r = spawnSync('npx', ['--no-install', 'wrangler', ...args], { cwd: workerDir, encoding: 'utf8', input });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}
