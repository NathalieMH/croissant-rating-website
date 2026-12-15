# Decisions

## ⚠️ NEEDS YOUR CONFIRMATION: bakery name and Google's terms

**Question.** When the inspector picks a Google suggestion and OpenStreetMap has no matching bakery, may he confirm Google's spelling of the name with one tap ("Use this name"), or must he type the name himself?

**Conclusion: the one-tap variant is, in my reading, not compliant. The typing variant is defensible. I recommend keeping `NAME_CONFIRMATION_MODE: 'type'`** (the current default in `assets/js/config.js`). I'm not a lawyer, and this is my reading of the terms, not legal advice.

**The terms I relied on** (read on 14 Dec 2026):

1. Google Maps Platform Terms of Service, §3.2.3(b) *No Caching*: "Customer will not cache Google Maps Content except as expressly permitted under the Maps Service Specific Terms." <https://cloud.google.com/maps-platform/terms/>
2. Same, §3.2.3(c) *No Creating Content From Google Maps Content*: "Customer will not create content based on Google Maps Content."
3. **EEA** Terms of Service, §3.3.2(a). These apply if the Google Cloud billing address is in the EEA (for example, Germany). Among the prohibited practices it lists: "(iii) copy and save business names, addresses, or user reviews." <https://cloud.google.com/terms/maps-platform/eea>
4. Maps Service Specific Terms, §A.3 *Google ID Caching*: the place ID may be cached. §B.15.3: Places latitude and longitude may be cached for at most 30 days. Nothing else from Places is exempt. <https://cloud.google.com/maps-platform/terms/maps-service-terms>
5. Places API policies, *Exceptions from caching restrictions*: "You can therefore store place ID values indefinitely." Also *Autocomplete for end user addresses*: an address the user "would have been completely and accurately provided … without Autocomplete" is not subject to the Google Maps Content restrictions. The exception "does not apply to the list of suggested addresses". <https://developers.google.com/maps/documentation/places/web-service/policies>

**Why one tap is not enough.** With one tap, the stored string is Google's `displayName`, saved verbatim. The tap proves that he agrees with it, but the content still comes from Google. The EEA terms name this exact case: copying and saving business names. The only carve-out for user-confirmed data covers *addresses* a user would have typed anyway, and it explicitly excludes the suggestion list. Stretching it to business names would be arguing by analogy. The typing variant makes that analogy literally true.

**Why typing is defensible.** He is standing in the bakery, and its name is on the shop sign. What gets stored is his own input (`"nameSource": "inspector"`), so no Google content is copied into the repository. One grey area remains: the form shows Google's spelling as a hint, as the brief asks. If he retypes it letter for letter, a strict reader could still call that copying. The most cautious variant hides the hint entirely. That is a one-line change; tell me if you want it.

**Risk of each variant**

| Variant | Compliance risk | Practical risk | Friction for him |
|---|---|---|---|
| `type` (default) | Low. His own entry; only the hint is a grey area | Very low | He types a name, but only for bakeries that OpenStreetMap doesn't know. Most of the time the OSM match fills the name with no tap at all |
| `one-tap` | Medium to high under the EEA terms (§3.3.2(a)(iii)); medium under the global terms (§3.2.3(b), (c)) | Low for a one-user hobby site. If Google objected, the realistic consequence is a suspended Places key; the form would fall back to OpenStreetMap search | One tap |

**Recommendation:** keep `type`. Both variants are built and tested (`tests/e2e/inspector.spec.js`, "typing mode" and "one-tap mode"). **I will not switch the setting, and the project isn't done, until you confirm.**

Related choices that I consider compliant, listed here so you can check them:
- Only the Google place ID is ever written to `entries.json` or kept on the device (offline drafts drop Google's name, address and position). This is asserted in the tests.
- The logging screen shows Google suggestions and the Google Embed preview, and contains no Leaflet/OpenStreetMap map. The OSM maps show only our own data: names from OSM or from the inspector, and coordinates from his GPS or from OSM.
- To find the OSM match, the form sends Google's name to Photon as a search query, centred on his GPS, or on Google's position if he isn't there. Google's name and position are used in memory only, and the stored result is OSM's data. The brief asks for this. Under §3.2.3(c) it is the step I'd look at again if you want zero grey areas: the alternative is to search OSM with his GPS position only.
- Attribution: the text "Google Maps" appears in the suggestion list and the confirmation card. The policies prefer the logo and allow the text where space is limited. You can swap in the official logo file from Google's brand page later.

---

## Other decisions

### Architecture
- **No build step.** The site is plain HTML, CSS and ES modules. Pure logic (grades, validation, data mutations) lives in `assets/js/shared/` and is imported by both the site and the Worker. Wrangler bundles it for the Worker, so validation can never drift between the two.
- **Libraries are vendored** into `assets/vendor/` at pinned versions (`npm run vendor`). Leaflet 1.9.4 is paired with Leaflet.markercluster 1.5.3, the latest stable pair. markercluster 2.0 targets Leaflet 2.
- **`wrangler` is pinned to 4.60.0.** Newer versions crash on this machine's Node 23.3, which lacks zstd support. Update it when running Node 24.
- **Rate limiting** uses the Workers Rate Limiting API: 10 sign-in requests per minute per IP, and 20 writes and 60 Google calls per minute per inspector. KV-based counters would spend the free plan's 1,000 KV writes a day.
- **Workers free plan:** 100,000 requests a day and 10 ms CPU per request. Passkey verification uses WebCrypto. The recovery code is hashed with SHA-256; it is random, so no slow hash is needed. A write costs at most about 24 GitHub subrequests (3 attempts × 8), well under the limit of 50.
- **The Google daily counter** is kept in KV and counted on the Pacific-time date, like Google's own quotas. It counts autocomplete and details calls together, which is stricter than Google's per-method quotas. KV is eventually consistent, so the counter is approximate under concurrent use. Google's hard quota is the real stop; the counter is the second line of defence.
- **Session tokens** are HMAC-signed, last 30 days, and are kept in `localStorage` as the brief specifies. "Sign out on all devices" bumps a per-user generation counter.
- **Recovery code:** 160 random bits, shown as 8 groups of 4 Crockford base32 characters. Using it replaces it with a new code and ends all other sessions. Adding a device with an invite link keeps the existing code.
- **No password login.** None is needed: passkey, invite link and recovery code cover every case.

### Data
- **"Croissants" in the stats line count places**, each with its current verdict. "12 of 37 croissants shown" and "Show 12 places" then use the same number.
- **Inspections are sorted by date**, newest first. A back-dated "updated verdict" therefore lands in the history instead of becoming current.
- **Photo files keep the brief's names** (`photos/<place-id>.jpg` and `-thumb.jpg`). Replacing a photo overwrites the same paths in the same commit, so nothing is orphaned. Removing a photo or deleting a place deletes both files in that commit. A `photoVersion` timestamp in the place busts browser caches.
- **Drafts.** A place without coordinates is stored with `"draft": true`. Visitors don't see it; the inspector does, together with an OSM map to place the pin. Separately, an inspection filed while offline is kept only on the phone (`localStorage`) until he confirms the bakery.
- **Address, city and country** always come from Nominatim reverse geocoding of the stored coordinates, called from the browser at most once a second. The browser's Referer identifies the site, as the usage policy requires. Photon is also called from the browser.
- **Demo entries:** three clearly fake places ("(Demo)" in the name, `"demo": true`) in France, Japan and the US. Together they exercise the 1+ sunburst, the 2 range and the small gray 4 pin, plus Pacific framing.

### Maps
- **Basemap.** CARTO's raster basemaps now require an API key (free for non-commercial use, 5 million tiles a month). So the default is standard OpenStreetMap tiles, desaturated with a CSS filter on the tile pane, under the OSM tile policy (fine at this traffic) with visible attribution. Setting `CARTO_KEY` switches to CARTO Positron.
- **Framing** (`assets/js/framing.js`, unit-tested):
  - Bounds grow by 20% on every side, with a minimum frame of about ±450 m around a single place.
  - The pixel padding is 48 px, plus room for the place card when it is open. City zoom is capped at 15.
  - When it is narrower, western longitudes are shifted by +360°, so places in Japan and the US are framed across the Pacific.
  - The map re-frames only when the filters change. Under reduced motion it uses `fitBounds` instead of `flyToBounds`.
- **Integer zoom levels only.** markercluster doesn't render reliably at fractional zooms.
- **Clusters** are navy circles with serif numerals and a thin red ring when they contain a place graded 1+, 1 or 1−.

### Design
- **Light mode only.** A dark mode wasn't required, and I couldn't make it as elegant as the light design while keeping the 60-30-10 balance.
- **The selected grade button** uses the lookbook's highlighted state: a 2 px navy border and a light tint. A "solid" grade mark doesn't exist in the final icon set, and the icons must not be redrawn.
- **Header.** The tagline is in every header. On the phone's map and rankings screens the header is compact, and the tagline is cut to one line.
- **The inspection page and the logging form** have their own top bar instead of the site header, as in the lookbook.
- **Inter 500 latin-ext isn't included** (it wasn't in the lookbook's font set). Characters like "ō" in medium-weight text fall back to the 400 weight's glyphs.
- **`seal-large.svg`** adds the ring text ("BUREAU INTERNATIONAL DES CROISSANTS · BIC ·") around the unchanged seal drawing. Favicons, app icons and the 1200×630 share image are rendered from the seal.
- **Open Graph image URLs are relative** (`assets/og-image.png`), because the final domain isn't known yet. Some scrapers need absolute URLs: once the domain is final, make them absolute in `index.html`.

### Testing
- **Playwright with Chromium** at 390×844, 820×1180 and 1440×900, in `en-US`, `de-DE` and `fr-FR`. Inspector tests run with `bypassCSP`, because the test Worker runs on `localhost:8787`, which the production CSP doesn't allow. The viewer tests run with the real CSP and assert zero console errors.
- **Passkeys** use Chrome DevTools Protocol virtual authenticators.
- **HEIC conversion via `heic2any`** loads only when the browser can't decode the image. iPhone Safari decodes HEIC natively, so this path is a fallback. It isn't covered by an automated test, because Chromium can't produce HEIC test input.

---

## German copy review

A separate native-German copy-editor sub-agent reviewed `assets/js/i18n/de.js` (all UI strings, aria labels, errors, About, Imprint & privacy), the German section of `README.md` and the German meta description. The fixes below were applied, then re-reviewed. The second pass found two more changes (marked ²). After those, nothing in the German was left to fix. Item 20 in the table below still waits on your bakery-name decision.

**Changes to the brief's string table: none.** The reviewer confirmed every table string, with real values, as grammatical and idiomatic. "Geprüft im Zeitraum" was flagged as borderline-acceptable; "Prüfzeitraum" would be tighter. It is kept as given.

**Changes to other strings**

| Key | Before | After | Reason |
|---|---|---|---|
| `typeNameHint` | Bei Google Maps heißt sie „…“. | Laut Google Maps: „…“ | "sie" is wrong for das Café, der Laden and for many names |
| `chipYear` | Geprüft 2026 | Geprüft im Jahr 2026 | Reads as a sentence; matches the month chip |
| `locateFailed` | Ihr Standort ist nicht verfügbar. | Ihr Standort konnte nicht ermittelt werden. | Idiomatic |
| `noMatches` | Keine Croissants entsprechen diesen Filtern. | Kein Croissant entspricht diesen Filtern. | German negates in the singular |
| `noResults` | … Versuchen Sie eine andere Schreibweise. | … Versuchen Sie es mit einer anderen Schreibweise. | Not a literal "try" |
| `placePinHelp` | Tippen Sie auf die Karte, wo … | Tippen Sie auf die Stelle der Karte, an der … | Proper relative clause |
| `noCoordinates` | … wird als Entwurf eingetragen, den Pin … | … wird ohne Pin eingetragen; den Pin … | "Entwurf" now only means a draft kept on the device |
| `draftTag` (DE and EN²) | Entwurf: Pin noch nicht gesetzt / Draft: pin not yet placed | Pin noch nicht gesetzt / Pin not yet placed | Same |
| `deletePlaceConfirm` (DE and EN) | … und dem Foto … / and its photo | … und Fotos … / and photos | Many places have no photo |
| `genericError` | Etwas ist schiefgelaufen. | Ein Fehler ist aufgetreten. | Too casual for the official tone |
| `about.intro` | … unangekündigt und auf Kosten des Bureaus, durch den Chief Croissant Inspector. | … persönlich durch den Chief Croissant Inspector, unangekündigt und auf Kosten des Bureaus. | Word order read as translated |
| `about.scaleText` | Je niedriger, desto besser. … es gibt ein Croissant. Mit 5 und 6 nicht. | Je niedriger die Note, desto besser. … es wird ein Croissant verliehen. Die Noten 5 und 6 bedeuten: nicht bestanden. | No fragments; "es gibt" sounded like a free croissant |
| `legal.privacy` | die Karte auszurichten | die Karte auf Ihren Standort zu zentrieren | "ausrichten" suggests rotating |
| `legal.third` | von dem Kartenanbieter; den kleinen Dienst für die Anmeldung und das Speichern durch den Inspektor | vom Kartenanbieter; den kleinen Dienst, über den sich der Inspektor anmeldet und seine Urteile speichert | Contraction; noun stack |
| README 1.3 | … wird … verfügbar | … steht … zur Verfügung | Idiomatic |
| README 3 | … mit einem Tipp auf das Siegel, im Vollbild. | … auf dem Home-Bildschirm. Die Website erscheint dann im Vollbild.² | Comma; "Sie" ambiguity; says where the seal is |
| README 3.2 | Teilen-Symbol only | Adds „•••“ / „Mehr anzeigen“ fallbacks for iOS 26's compact Safari layout | **Unverified on a real device** |
| README 7 | Ist Ihr altes iPhone mit derselben Apple-ID verbunden … | Melden Sie sich auf dem neuen iPhone mit demselben Apple Account an … | The logic was backwards; Apple's current term |

Open: README step 4.4 describes only typing the name. If you choose one-tap, it must mention „Diesen Namen übernehmen“.
