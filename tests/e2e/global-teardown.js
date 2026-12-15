import { readFileSync } from 'node:fs';
import { STATE } from './global-setup.js';

export default async function teardown() {
  const { pids } = JSON.parse(readFileSync(STATE, 'utf8'));
  for (const pid of pids) {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch { /* already gone */ }
  }
}
