# Plan

## File structure

```
index.html                 App shell, CSP, OG/Twitter meta, manifest link
.nojekyll
manifest.webmanifest, sw.js
favicon.svg, favicon-32.png, apple-touch-icon.png, assets/app-icons/*, assets/og-image.png
assets/css/app.css         Design tokens and all styles
assets/fonts/              DM Serif Display, Inter 400/500 (self-hosted woff2)
assets/icons/              The 9 final croissant SVGs (unchanged) + seal-large.svg
assets/vendor/             Leaflet 1.9.4, Leaflet.markercluster, @simplewebauthn/browser, heic2any (pinned, vendored)
assets/js/
  config.js                WORKER_URL, EMBED_KEY, NAME_CONFIRMATION_MODE, tile settings (no secrets)
  main.js                  Boot: language, data, router, render
  i18n/en.js, i18n/de.js   One dictionary per language
  i18n.js                  t(), language detection, Intl formatters
  shared/grades.js         Grade list, numeric value, groups, marks (shared with the Worker)
  shared/model.js          entries.json validation (shared with the Worker)
  shared/mutations.js      Pure data changes → {doc, files, message} (used by the Worker)
  store.js                 Filter/sort state, synced to the URL hash
  filters.js               Pure filtering, ranking, sorting, facet values
  geo.js                   Distance, bounds with dateline handling, min framing
  icons.js                 Loads the croissant SVGs from assets/icons, inline Lucide icons
  pins.js                  Map pin + cluster divIcons
  dom.js                   h() helper (textContent only), dialogs
  api.js                   Worker client (session token in localStorage)
  auth.js                  Passkey login/enroll/recovery UI logic
  osm.js                   Photon search, Nominatim reverse (1 req/s), OSM match
  photo.js                 Resize/re-encode to JPEG (+ thumbnail), HEIC fallback
  views/                   map, rankings, place, log, about, legal, inspector
data/entries.json          3 demo places
data/continents.json       ISO country → continent
photos/                    <place-id>.jpg + <place-id>-thumb.jpg
worker/
  wrangler.toml, package.json
  src/index.js             Router, CORS, rate limits
  src/auth.js              WebAuthn (SimpleWebAuthn), invites, recovery, sessions
  src/github.js            Git Data API atomic commits with retry
  src/google.js            Places Autocomplete (New) + Details proxy, daily cap
  scripts/invite.mjs       npm run invite -- <userId> [--name ..]
  scripts/check-launch.mjs npm run check-launch
tests/                     node:test unit tests + Playwright e2e (mock GitHub/Google server)
```

## Worker API

Public: `GET /health`, `POST /auth/login/options|verify`, `POST /auth/enroll/options|verify` (invite or recovery code).
Inspector session (Bearer) only: `POST /auth/revoke-all`, `GET /api/me`, `GET /api/entries`,
`POST /api/inspections`, `PATCH /api/places/:id`, `PATCH|DELETE /api/places/:id/inspections/:n`,
`DELETE /api/places/:id`, `POST /api/demo/remove`, `POST /api/google/autocomplete`, `POST /api/google/details`.

## Build order

1. Skeleton, tokens, fonts, icons → 2. i18n → 3. Map + demo data → 4. Rankings + filters →
5. Inspection page → 6. Worker auth → 7. Worker write API + Google proxy → 8. Log/edit form + photo →
9. Removal flows → 10. PWA, meta, polish → tests, screenshots, German review, docs.
