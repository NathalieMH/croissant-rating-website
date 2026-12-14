// Creates a one-time enrollment link (valid 24 hours) for an inspector, creating the user if needed.
//   npm run invite -- alexander --name "Alexander Hager" --title "Chief Croissant Inspector"
// Add --local (and optionally --persist-to <dir>) to write to the local development KV instead.
import { randomBytes, createHash } from 'node:crypto';
import { tomlVar, wrangler } from './lib.mjs';

const args = process.argv.slice(2);
const userId = args.find((a) => !a.startsWith('--') && !isOptionValue(a));
function isOptionValue(a) {
  const i = args.indexOf(a);
  return i > 0 && ['--name', '--title', '--persist-to', '--site-url'].includes(args[i - 1]);
}
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

if (!userId || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(userId)) {
  console.error('Usage: npm run invite -- <user-id> [--name "Full Name"] [--title "Title"] [--local]');
  console.error('The user ID uses lowercase letters, digits and dashes, e.g. "alexander".');
  process.exit(1);
}

const where = args.includes('--local') ? ['--local', ...(opt('--persist-to') ? ['--persist-to', opt('--persist-to')] : [])] : ['--remote'];
const kv = (...a) => wrangler(['kv', 'key', ...a, '--binding', 'BIC_KV', ...where]);

const existing = kv('get', `user:${userId}`);
const exists = existing.status === 0 && existing.stdout.trim().startsWith('{');
if (!exists) {
  const user = {
    id: userId,
    name: opt('--name') || userId,
    title: opt('--title') || 'Croissant Inspector',
    role: 'inspector',
    gen: 0,
    credentials: [],
  };
  const r = kv('put', `user:${userId}`, JSON.stringify(user));
  if (r.status !== 0) {
    console.error(r.stderr);
    process.exit(1);
  }
  console.log(`Created inspector "${userId}" (${user.name}, ${user.title}).`);
} else {
  console.log(`Inspector "${userId}" exists; this link adds a device.`);
}

const token = randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(token).digest('hex');
const r = kv('put', `invite:${hash}`, JSON.stringify({ userId, createdAt: new Date().toISOString() }), '--ttl', '86400');
if (r.status !== 0) {
  console.error(r.stderr);
  process.exit(1);
}
const site = (opt('--site-url') || tomlVar('SITE_URL')).replace(/\/?$/, '/');
console.log('\nEnrollment link (valid for 24 hours, works once):\n');
console.log(`${site}#/enroll/${token}\n`);
