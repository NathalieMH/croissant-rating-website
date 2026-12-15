# Security

The repository and the website are public. Assume everyone can read every file here and everything the browser receives. **No secret ever goes in the repository, the site's code or the browser.**

## Secrets and where they live

| Secret | Where it lives | What it does | How to rotate |
|---|---|---|---|
| `GITHUB_TOKEN` | Cloudflare Worker secret | Fine-grained token, this repository only, **Contents: read and write**. The Worker commits verdicts and photos with it. | GitHub → Settings → Developer settings → Fine-grained tokens → generate a new one with the same settings → `cd worker && npx wrangler secret put GITHUB_TOKEN` → delete the old token on GitHub. Renew before the 1-year expiry. |
| `SESSION_KEY` | Cloudflare Worker secret | HMAC key that signs session tokens. | `openssl rand -base64 48 \| npx wrangler secret put SESSION_KEY`. Every existing session ends at once; the inspector signs in again with his passkey. |
| `GOOGLE_PLACES_KEY` | Cloudflare Worker secret | Places API (New) key, restricted to that API. Used only for signed-in inspectors. | Google Cloud → Credentials → create a new key with the same API restriction → `npx wrangler secret put GOOGLE_PLACES_KEY` → delete the old key. |
| `GOOGLE_DAILY_CAP` | Cloudflare Worker secret | The daily request cap; equal to the hard quota set in Google Cloud. | Change the Google quota first, then `npx wrangler secret put GOOGLE_DAILY_CAP`. |
| `GOOGLE_QUOTA_CONFIRMED` | Cloudflare Worker secret | Date on which the hard quotas were confirmed. Without it Google stays off. | `date +%F \| npx wrangler secret put GOOGLE_QUOTA_CONFIRMED` after re-checking the quotas. To switch Google off: `npx wrangler secret delete GOOGLE_QUOTA_CONFIRMED`. |
| Passkey public keys, recovery-code hashes, invite hashes | Workers KV (`BIC_KV`) | Inspector accounts. Public keys are not secret, but they stay out of the repository. | Revoke a lost device: sign in and use "Sign out on all devices"; to remove a passkey entirely, delete it from the user record (`npx wrangler kv key get --remote --binding BIC_KV user:alexander`, edit, `put`). |
| Recovery code | Printed, with the inspector | Lets him register a new passkey if all devices are lost. Stored only as a SHA-256 hash. | Using it replaces it with a new one automatically and ends all other sessions. |
| Session token | The inspector's browser (`localStorage`) | Signed, expires after 30 days. Not a long-term secret. | "Sign out on all devices" or rotate `SESSION_KEY`. |

## Deliberately public values (not secrets)

- **`EMBED_KEY`** in `assets/js/config.js`: a Google **Maps Embed API** key. Google designs this key to appear in web pages. It is restricted to the Maps Embed API and to the site's domain (HTTP referrer), and the Embed API is free. Rotate it like the Places key if it is ever abused.
- **`CARTO_KEY`** (optional), the same kind of public, domain-bound basemap key.
- **`worker/wrangler.toml`**: the site origin, the passkey relying-party ID, the repository name and the KV namespace ID. None of these grant access.

## How the pieces protect each other

- The Worker refuses every write and every Google call without a valid, signed, unexpired session of a user with role `inspector`. Sessions can be revoked per user (generation counter).
- Sign-in is a passkey (WebAuthn, verified with `@simplewebauthn/server`, user verification required). There is no password. Enrollment needs a one-time link that expires after 24 hours (only its hash is stored) or the recovery code.
- CORS allows only the site's origin; requests from other origins are refused. Sign-in, writes and Google calls are rate-limited (Workers Rate Limiting API).
- Every request is validated (grades, dates, note length, image type and size, body size) by the same code that validates `entries.json` on the site. Bodies are capped at 64 KB (2.6 MB with a photo).
- Google stays disabled unless `GOOGLE_PLACES_KEY`, `GOOGLE_DAILY_CAP` and `GOOGLE_QUOTA_CONFIRMED` are set; the Worker's own counter stops at the cap even if Google's quota were missing.
- The Worker never logs tokens, keys or request bodies.
- The site renders all user content with `textContent`, sets a strict Content-Security-Policy, self-hosts fonts and vendors its libraries at pinned versions in `assets/vendor/` (`npm run vendor` refreshes them from `package.json`).
- Photos are re-encoded in the browser, which strips all EXIF data including GPS.

`cd worker && npm run check-launch` also scans the repository for committed GitHub tokens, private keys and Google keys (other than the public Embed key).

## Reporting a problem

[PLACEHOLDER: contact e-mail]
