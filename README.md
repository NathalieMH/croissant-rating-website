# Bureau International des Croissants

*The world's only official croissant authority.*

A public website where Alexander Hager, Chief Croissant Inspector, files his verdicts on croissants around the world. Visitors see a world map, a ranking and one page per place. Only a signed-in inspector can add, update or remove anything.

- **Website:** plain HTML, CSS and ES modules, served as-is by GitHub Pages. No build step.
- **Gatekeeper:** a small Cloudflare Worker in `worker/` that handles passkey sign-in, writes to this repository and proxies Google Places for the inspector. All secrets live there, never here.
- **Data:** `data/entries.json` and `photos/` in this repository. Everything in it is public.

Für Alexander gibt es [weiter unten eine Anleitung auf Deutsch](#anleitung-für-den-chief-croissant-inspector).

---

## Layout

| Path | What it is |
|---|---|
| `index.html`, `assets/` | The website. Text is in `assets/js/i18n/en.js` and `de.js`. Settings in `assets/js/config.js`. |
| `assets/icons/` | The final croissant icons. Don't edit them. |
| `data/entries.json` | All places and verdicts. `data/continents.json` maps countries to continents. |
| `photos/` | One photo per place, plus its thumbnail. |
| `worker/` | The Bureau gatekeeper (Cloudflare Worker). |
| `tests/` | Unit tests (`node --test`) and Playwright end-to-end tests with mocked GitHub and Google. |

## Run it locally

```sh
npm install                 # test tools and the vendored libraries' sources
npm run serve               # the site on http://localhost:8080
cd worker && npm install    # the Worker
npm test                    # Worker unit tests (in worker/)
cd .. && npm test           # site unit tests
npx playwright test         # end-to-end: starts the site, a mock GitHub/Google and two local Workers
```

The end-to-end tests never call GitHub or Google: `tests/mock/server.mjs` stands in for both.

`worker/package.json` pins `wrangler` 4.60.0 because newer versions need Node 22.19+ or 24 with zstd support. If your Node is newer, you can update it.

---

## Setup, step by step (for the site owner)

Do the steps in this order. **Do step 5 (Google quotas) before you create any Google key.**

### 1. GitHub repository and Pages

1. Create a **public** repository on GitHub, e.g. `bic`.
2. Push this folder:
   ```sh
   git remote add origin git@github.com:OWNER/bic.git
   git push -u origin main
   ```
3. In the repository: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch `main`, folder `/ (root)`. Save.
4. After a minute the site is at `https://OWNER.github.io/bic/`. The `.nojekyll` file makes Pages serve every file unchanged.

### 2. GitHub token for the Worker

The Worker commits with a fine-grained personal access token that can only touch this one repository.

1. GitHub → your avatar → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name: `bic-gatekeeper`. Expiration: **1 year** (set a calendar reminder 2 weeks before).
3. Repository access: **Only select repositories** → this repository.
4. Permissions → Repository permissions → **Contents: Read and write**. Nothing else. (Metadata: read-only is added automatically.)
5. Generate, copy the token. You will paste it in step 4. Don't save it anywhere else.

**Renewing:** generate a new token the same way, run `npx wrangler secret put GITHUB_TOKEN` in `worker/`, paste it, then delete the old token on GitHub. See `SECURITY.md`.

### 3. Cloudflare account and the Worker's storage

1. Create a free account at <https://dash.cloudflare.com/sign-up>.
2. In a terminal:
   ```sh
   cd worker
   npm install
   npx wrangler login
   npx wrangler kv namespace create BIC_KV
   ```
3. Copy the `id` it prints into `worker/wrangler.toml` (`[[kv_namespaces]]`, replacing `REPLACE_WITH_KV_NAMESPACE_ID`).
4. In `worker/wrangler.toml`, under `[vars]`, replace `OWNER` and `REPO`:
   - `SITE_ORIGIN = "https://OWNER.github.io"` (no path, no trailing slash)
   - `RP_ID = "OWNER.github.io"`
   - `SITE_URL = "https://OWNER.github.io/bic/"`
   - `GITHUB_REPO = "OWNER/bic"`

### 4. Deploy the Worker with its secrets

```sh
cd worker
npx wrangler deploy
npx wrangler secret put GITHUB_TOKEN        # paste the token from step 2
openssl rand -base64 48 | npx wrangler secret put SESSION_KEY
```

`wrangler deploy` prints the Worker's URL, e.g. `https://bic-gatekeeper.OWNER.workers.dev`. Put it in `assets/js/config.js` as `WORKER_URL`. The Content-Security-Policy in `index.html` already allows `https://*.workers.dev`; if you use a custom domain for the Worker, add it to `connect-src`.

Commit and push `config.js` and `wrangler.toml` (they contain no secrets).

Google stays **off** at this point. That's intended: the logging form searches OpenStreetMap instead.

### 5. Google Cloud: quotas first, keys last

Google is used only while the inspector logs an inspection, and must stay inside the free monthly usage. **Set the hard limits before any key exists.** A budget alert only sends an e-mail; quota limits actually stop requests, so set both.

1. Create a project at <https://console.cloud.google.com/>, e.g. `bic`. Google requires a billing account even for free usage.
2. **APIs & Services → Library**: enable **Places API (New)** and **Maps Embed API**.
3. **Hard daily quotas** (APIs & Services → Places API (New) → **Quotas & system limits**). Find the per-day limits for the two methods we use and edit each one:
   - Autocomplete (shown as something like *“SearchAutocomplete requests per day”*): **300**
   - Place Details (shown as something like *“GetPlace requests per day”*): **300**

   Why 300: the free monthly cap is 10,000 events per Essentials SKU (Autocomplete Requests; Place Details Essentials). 300 × 31 = 9,300, so no month can exceed it. Google's per-day quotas reset at midnight Pacific time; the Worker counts on the same clock. The exact labels in the console change from time to time; check Google's pricing page (<https://developers.google.com/maps/billing-and-pricing/pricing>) for the current caps before you choose the number.
4. **Budget alert** (Billing → Budgets & alerts → Create budget): scope this project, amount **$1**, alert thresholds 50 %, 90 % and 100 %, e-mail to you.
5. **Only now** create the Places key: APIs & Services → Credentials → **Create credentials → API key**. Edit it:
   - API restrictions: **Restrict key → Places API (New)** only.
   - Application restrictions: none (the Worker calls Google from Cloudflare's servers, whose addresses change). The key never leaves the Worker.
6. Add it to the Worker together with the two quota secrets. `GOOGLE_DAILY_CAP` is the same number as the quota (300); `GOOGLE_QUOTA_CONFIRMED` is today's date, confirming the quotas are set:
   ```sh
   cd worker
   npx wrangler secret put GOOGLE_PLACES_KEY
   echo 300 | npx wrangler secret put GOOGLE_DAILY_CAP
   date +%F | npx wrangler secret put GOOGLE_QUOTA_CONFIRMED
   ```
   The Worker refuses every Google call unless all three are set, and its own counter stops at `GOOGLE_DAILY_CAP` per day even if Google's limit were missing.
7. Create a **second key for the map preview**: Create credentials → API key, then:
   - API restrictions: **Maps Embed API** only.
   - Application restrictions: **Websites** → `https://OWNER.github.io/*`.

   Put it in `assets/js/config.js` as `EMBED_KEY`. This key is public by design (it appears in the page); the restrictions are what protect it. The Maps Embed API is free with unlimited use.

### 6. Optional: CARTO basemap

The public map uses standard OpenStreetMap tiles, desaturated. For CARTO's lighter Positron basemap, get a free non-commercial key at <https://carto.com/basemaps/apikey/>, put it in `config.js` as `CARTO_KEY`, and check the attribution requirements in CARTO's basemap terms.

### 7. Launch check

```sh
cd worker
npm run check-launch
```

It lists every launch condition with PASS or FAIL and exits non-zero if anything is missing (including the two Google secrets). **The site is not live until every item passes.**

### 8. Send Alexander his enrollment link

```sh
cd worker
npm run invite -- alexander --name "Alexander Hager" --title "Chief Croissant Inspector"
```

It prints a link that works once and expires after 24 hours. Send it to him; he follows the German guide below. The same command later creates links for extra devices.

**More inspectors:** run `npm run invite -- <id> --name "…" --title "…"` for the new person. No code change is needed; their name and title are added to `data/entries.json` with their first verdict, and an Inspector filter appears automatically once there is more than one.

---

## Running the site

**Demo entries.** The site ships with three fake places marked `"demo": true`, so it isn't empty on the first day. Signed in, open **Inspector access** in the footer and tap **Remove demo entries**. One commit removes them.

**Freshness.** Visitors read the deployed `data/entries.json`; GitHub Pages redeploys about a minute after each commit. A signed-in inspector reads the latest data through the Worker, so his own changes show at once.

**Removing things.** Removed verdicts, places and photos disappear from the website for good, but git keeps every old version in the repository's history, which is public. To purge something from history (rarely needed):

```sh
pip install git-filter-repo
git clone --mirror git@github.com:OWNER/bic.git && cd bic.git
git filter-repo --invert-paths --path photos/the-place-id.jpg --path photos/the-place-id-thumb.jpg
git push --force
```

For text inside `entries.json`, use `git filter-repo --replace-text`. Then ask GitHub Support to clear cached views. This rewrites history for everyone; it is deliberately not automated.

**Size.** One photo per place, 200–400 KB each. GitHub Pages sites may be up to 1 GB and the recommended repository size is under 1 GB, so this is not a concern. Deleted and replaced photos still take up space in git history.

**Custom domain.** Passkeys are tied to the domain (`RP_ID`) for life. Moving the site to a custom domain means: update `SITE_ORIGIN`, `RP_ID` and `SITE_URL`, redeploy the Worker, restrict the Embed key to the new domain, and send new enrollment links so the inspector registers new passkeys.

**Imprint.** The *Imprint & privacy* page contains placeholders. Fill them in, and check whether German imprint rules (§ 5 DDG) apply to a private, non-commercial site like this one; this README is not legal advice.

**Security.** Which secrets exist, where they live and how to rotate them: `SECURITY.md`. Design decisions: `DECISIONS.md`.

---

## Anleitung für den Chief Croissant Inspector

### 1. Face ID einrichten (einmalig)

1. Öffnen Sie auf dem iPhone den Link, den Sie bekommen haben. Er funktioniert nur einmal und nur 24 Stunden lang.
2. Tippen Sie auf **„Passkey erstellen“** und bestätigen Sie mit Face ID.
3. Fertig. Ein Passwort gibt es nicht. Über den iCloud-Schlüsselbund steht der Passkey auch auf Ihrem iPad und Mac zur Verfügung.

### 2. Den Wiederherstellungscode aufbewahren

Direkt danach zeigt die Seite einen langen **Wiederherstellungscode**. Er erscheint nur dieses eine Mal.

- Tippen Sie auf **„Drucken“**, drucken Sie ihn aus und legen Sie ihn zu Ihren wichtigen Unterlagen.
- Damit können Sie einen neuen Passkey einrichten, falls Sie einmal alle Ihre Geräte verlieren.
- Zeigen Sie ihn niemandem und speichern Sie ihn nicht als Foto.

### 3. Die Website auf den Home-Bildschirm legen

1. Öffnen Sie die Website in **Safari**.
2. Tippen Sie auf das **Teilen-Symbol** (Quadrat mit Pfeil nach oben). Sehen Sie es nicht, tippen Sie zuerst unten rechts auf **„•••“**.
3. Wählen Sie **„Zum Home-Bildschirm“** (eventuell erst nach **„Mehr anzeigen“**) und tippen Sie auf **„Hinzufügen“**.

Ab jetzt öffnen Sie die Website mit einem Tipp auf das Siegel auf dem Home-Bildschirm. Die Website erscheint dann im Vollbild.

### 4. Eine Inspektion erfassen

1. Tippen Sie auf **„Inspektion erfassen“**. Ist die Schaltfläche nicht zu sehen, tippen Sie unten auf **„Zugang für Inspektoren“** und dann auf **„Mit Passkey anmelden“**.
2. Beim ersten Mal fragt das iPhone, ob die Website Ihren Standort verwenden darf. Erlauben Sie es: Dann stehen die Bäckereien in Ihrer Nähe oben.
3. Geben Sie unter **„Welche Bäckerei?“** die ersten Buchstaben ein und tippen Sie auf die richtige Bäckerei.
4. Prüfen Sie den Namen. Steht dort ein leeres Feld, geben Sie den Namen so ein, wie er am Laden steht.
5. Wählen Sie die **Note**. Anmerkungen und ein Foto sind freiwillig.
6. Tippen Sie auf **„Urteil fällen“**. Fertig.

Ohne Netz können Sie den Namen der Bäckerei einfach eintippen und die Inspektion **„Als Entwurf aufbewahren“**. Sobald die Verbindung wieder steht, erinnert Sie die Website daran, die Bäckerei zu bestätigen.

### 5. Ein neues Urteil fällen

Waren Sie schon einmal in derselben Bäckerei, meldet die Website: **„… wurde bereits geprüft.“** Tippen Sie auf **„Neues Urteil fällen“**. Das bisherige Urteil bleibt unter **„Frühere Urteile“** erhalten.

### 6. Einen früheren Eintrag entfernen

Öffnen Sie die Seite der Bäckerei, tippen Sie beim früheren Urteil auf **„Aus den früheren Urteilen entfernen“** und bestätigen Sie mit **„Entfernen“**. Das lässt sich nicht rückgängig machen.

### 7. Neues iPhone

- Melden Sie sich auf dem neuen iPhone mit demselben Apple Account an wie auf dem alten. Dann ist der Passkey über den iCloud-Schlüsselbund automatisch da.
- Haben Sie kein Gerät mehr: Tippen Sie unter **„Zugang für Inspektoren“** auf **„Alle Geräte verloren? Wiederherstellungscode verwenden“**, geben Sie Ihre Inspektor-Kennung (`alexander`) und den ausgedruckten Code ein und richten Sie einen neuen Passkey ein. Danach zeigt die Website einen **neuen** Code: Drucken Sie ihn wieder aus, der alte gilt nicht mehr.
- Oder bitten Sie um einen neuen Einladungslink.
