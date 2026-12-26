# Decisions

## No Google: bakeries come from OpenStreetMap (decided by the owner, 2026-12-15)

**Decision: the site uses no Google service at all, apart from the plain "Open in Google Maps" link.** On 2026-12-14 the owner first decided that the inspector always types a Google-only bakery's name himself (no one-tap confirmation). On 2026-12-15 the owner removed Google entirely. This replaces the brief's Google Places search, map preview, daily cap and quota secrets (sections 5.4–5.5 and the related acceptance items).

- **Why:** Google's terms forbid storing Google's business names and addresses. The EEA terms (which apply with a German billing address) also forbid using them "With any Map", Google's own included. Google's suggestions therefore couldn't fill in a stored name. What was left for Google was help in finding the place, and that didn't justify a Google Cloud account, quotas, keys and a terms risk. The research is in `docs/research/2026-12-14-maps-and-place-names.md`.
- **How logging works now:** he searches OpenStreetMap (Photon), biased to his GPS position. If the bakery isn't listed, he taps "Not listed? Enter it yourself" and types the name as it appears on the shop sign. Such a place is filed as a draft, and he places the pin on the map afterwards. Names and positions from OpenStreetMap are ODbL data, credited on the map and on the privacy page.
- **"Open in Google Maps"** is a plain link (`https://www.google.com/maps/search/?api=1&query=…`) with the place's name and address. It needs no key, sends nothing to Google until someone taps it, and stores nothing from Google. Without a Google place ID, it opens a Google Maps search, not always the exact place.
- **Trade-off:** OpenStreetMap knows fewer small independent bakeries than Google, especially in Japan. The "enter it yourself" path covers these.

---

## Other decisions

### Architecture
- **No build step.** The site is plain HTML, CSS and ES modules. Pure logic (grades, validation, data mutations) lives in `assets/js/shared/` and is imported by both the site and the Worker. Wrangler bundles it for the Worker, so validation can never drift between the two.
- **Libraries are vendored** into `assets/vendor/` at pinned versions (`npm run vendor`). MapLibre GL JS ships as ES modules (`maplibre-gl.mjs` with its worker file next to it), so it is imported directly, without a build step.
- **`wrangler` is pinned to 4.60.0.** Newer versions crash on this machine's Node 23.3, which lacks zstd support. Update it when running Node 24.
- **Enrollment links can have a longer expiry** (`npm run invite -- <id> --until <date>`). The brief says 24 hours, which stays the default; the owner asked for a link valid through 2026-12-28, to print as a QR code on a card. The link still works only once.
- **The enrollment page greets the inspector by name** (owner, 2026-12-15). `POST /auth/enroll/invite` returns the name behind a valid invite without using it up. `alexander` is welcomed as the Bureau's only inspector; anyone else gets a general welcome. `--lang de` makes the link open in German, and the language is remembered after enrollment.
- **A failed bakery search is retried twice** before the form says so, because the free Photon service sometimes answers 503 for a moment. Only a device that reports being offline gets the offline message; otherwise he can try again, enter the bakery himself or keep a draft.
- **Bakery search.** Before he types, it lists bakeries and cafés within about 1 km (Photon `/reverse`). Typed searches look within about 11 km first, then further away when fewer than three names match; names containing the typed words come first. Answers are cached for the visit, because Photon is a free service meant for light use. Editing the name of a chosen bakery offers suggestions again without dropping the choice. A position coarser than 2 km only guides the search, and no distances are shown.
- **A bakery picked from the search keeps its own OpenStreetMap position and address** (2026-12-15), instead of the inspector's GPS within 300 m as in BRIEF 5.5. That rule was there because Google positions may not be stored; it saved where the inspector was standing instead of where the bakery is.
- **The inspector's location is never saved** (owner, 2026-12-15): not in the register, not in a draft on the phone. It only ranks suggestions, shows distances and centres maps. Photon receives it rounded to three decimals (about 100 m) to search nearby. On the same day, positions saved by the earlier version were erased from the repository's history, which changed the commit hashes from then on.
- **A filed pin can be moved** ("Move the pin" on the place page), because a pin placed by hand or taken from OpenStreetMap may be wrong.
- **The button and form are called "Neue Inspektion" in German** (owner, 2026-12-15), not "Inspektion erfassen" as in the brief's table. English stays "Log an inspection".
- **English says "Issue verdict"** (owner, 2026-12-15), not "File verdict" as in the brief: one files a report but issues a verdict. The stamp reads "Verdict issued." German stays "Urteil fällen".
- **The footer's account link** (owner, 2026-12-15) reads "Inspector sign-in", or the inspector's name and "Account" once signed in, with an icon of a Pac-Man eating a croissant. The Pac-Man is drawn for this; the croissant is the final `croissant-solid.svg`, unaltered. The red rule at the top now scrolls away with the page instead of sticking over the content.
- **No imprint** (owner, 2026-12-15): the site is non-commercial and run from the United States. The page is now only "Privacy and contact" / "Datenschutz und Kontakt", and is deliberately not called an Impressum: § 5 DDG and § 18 MStV ask for a name and address, which a GitHub link does not give. Whether § 18 MStV reaches such a site is UNKNOWN; the owner does not want a name, address or e-mail on it. Questions and corrections go through the repository's GitHub issues.
- **Commits carry no personal name or e-mail** (owner, 2026-12-15). The Worker signs as `NathalieMH` with GitHub's anonymous address, and earlier commits were rewritten the same way, which changed all commit hashes. Local clones need `git config user.email` set to that address.
- **Rate limiting** uses the Workers Rate Limiting API: 10 sign-in requests per minute per IP, and 20 writes per minute per inspector. KV-based counters would spend the free plan's 1,000 KV writes a day.
- **Workers free plan:** 100,000 requests a day and 10 ms CPU per request. Passkey verification uses WebCrypto. The recovery code is hashed with SHA-256; it is random, so no slow hash is needed. A write costs at most about 24 GitHub subrequests (3 attempts × 8), well under the limit of 50.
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
- **Basemap: MapLibre GL JS 6.22 drawing OpenFreeMap vector tiles in our own style** (`assets/map/style.json`). The owner chose this on 2026-12-14; the options are compared in `docs/research/2026-12-14-maps-and-place-names.md`.
  - **Style:** derived from OpenFreeMap's Positron and recoloured to the lookbook: land `#E6E9EE`, water `#F6F7F9`, white roads and country borders, muted gray labels. Labels are thinned: none at world scale, countries from zoom 2.5, and street names only from zoom 14. Sprite-based layers (road shields, airports) are dropped, so no sprite is loaded.
  - **World scale:** continents come from Natural Earth's 110 m land outline (public domain, Antarctica removed, `assets/map/land-110m.geojson`) on the water colour. From zoom 3, the vector tiles' land and water take over. This lets the world sit on a white-ish ground, as in the lookbook.
  - **Label font:** labels use OpenFreeMap's Noto Sans glyphs, not Inter. Map labels need SDF glyph files. Generating and hosting our own for Inter would drop Japanese and other scripts that Inter doesn't cover, so it wasn't worth doing.
  - **Risk:** OpenFreeMap is donation-funded, with no uptime guarantee. If it disappears, switch the `url` of the `openmaptiles` source and the `glyphs` URL in `style.json` to MapTiler's free plan, which uses the same schema (domain-restricted key, logo required).
  - **Cost of the change:** MapLibre is about 300 kB gzipped (Leaflet was about 42 kB), and it needs WebGL. The CSP gained `connect-src https://tiles.openfreemap.org`. Its worker loads from a `blob:` URL, which `worker-src 'self' blob:` already allows.
- **Zooming out.** MapLibre normally stops zooming out once the world is as tall as the map. On a tall phone, that hides pins on other continents. A custom camera constraint (`assets/js/basemap.js`) lets the world shrink further, down to zoom −1.5, and keeps it inside the map.
- **Pins and bunches** are HTML markers grouped by `assets/js/clusters.js`. This keeps the lookbook's SVG pins, keyboard focus and the existing styles. Performance is fine for hundreds of places.
- **Framing** (`assets/js/framing.js`, unit-tested):
  - Bounds grow by 20% on every side, with a minimum frame of about ±450 m around a single place.
  - The pixel padding is 48 px, plus room for the place card when it is open. City zoom is capped at MapLibre zoom 14 (street level, the same scale as Leaflet's 15).
  - When it is narrower, western longitudes are shifted by +360°, so places in Japan and the US are framed across the Pacific.
  - The map re-frames only when a place filter (continent, country, city) changes, as the owner asked on 2026-12-15. Grade, date, photo and inspector filters change the pins, not the view. Under reduced motion it jumps instead of flying.
  - A place filter frames the whole region, even where nothing has been inspected. Continents use hand-set boxes (`CONTINENT_BOUNDS`) that cover the mainland and nearby islands, not far territories. Countries use `data/country-bounds.json`, generated once from Natural Earth 1:50m admin-0 (public domain): the main landmass plus land within 1,200 km, so France is mainland France with Corsica, not French Guiana. Where several areas share a country code (Australia and its ocean territories), the country itself counts. A city is framed around its places, at least about ±5 km. Without a place filter, all places are framed.
  - Several continents, countries and cities can be chosen at once (owner, 2026-12-15), as sections with checkboxes that stay open while ticking. This is the pattern GOV.UK and NN/g recommend over multi-select dropdowns. A choice narrows only the region it lies in: Europe + Asia + France shows France and all of Asia. The URL keeps them as `continent=europe,asia&country=FR,PL&city=FR:Paris`; the country code tells cities of the same name apart. The map frames all chosen regions and whatever lies between them.
  - Year, month and inspector work the same way (owner, 2026-12-15): `year=2025,2026&month=12&inspector=a,b`. Months open once a year is chosen, and apply to every chosen year.
- **Places too close for pins of their own stand in a bunch: the best one's pin at full size, with mini pins of the others tucked around it** (owner, 2026-12-15: numbered circles made many ratings look like few, and a fan of full-size pins spread too far; big and mini pins are what Airbnb's map uses). Pins are preferred: two join only when they are less than 16 px apart on the screen, at the zoom actually shown, and a place leaves a bunch the moment its drawing no longer covers the place's own spot (owner, 2026-12-15), even if the two then overlap a little. A bunch shows every pin that has room, at least 5 and up to 9; a quiet "+N" counts the rest. If only some fit, they are picked evenly from best to worst, so the colours stay true to the mix. The full pin stands at its real position, so it holds still while zooming. Only it shows grade 1 rays. Tapping it zooms to one step further out than the closest view of all its places, straight there around one fixed point.
- **Each verdict page has a mini map** with the place's pin, above the Google Maps button (owner, 2026-12-15). One finger scrolls the page past it; two fingers move and zoom it. Other inspected places nearby appear in three greys, darkest for grades 1 and 2, and keep their rays. Tapping one shows only its name and grade, in grey without a box, joined to the pin by a thin line. While a filter is on, the rankings say that the rank numbers are worldwide.
- **Outside the maps, sideways swipes and double-tap zoom are off** (owner, 2026-12-15: quick taps on + and − zoomed the whole page). Pinch zoom stays, for people who need larger text.
- **On phones, a steep one-finger swipe over the map scrolls the page; a sideways or diagonal one moves the map** (owner, 2026-12-15: the map trapped the scroll, and two fingers for every move was too much). Two fingers move and zoom as usual. Larger screens keep normal dragging.
- **The map exposes its zoom** as `data-zoom` on the map element, for the framing tests.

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

A separate native-German copy-editor sub-agent reviewed `assets/js/i18n/de.js` (all UI strings, aria labels, errors, About, Imprint & privacy), the German section of `README.md` and the German meta description. The fixes below were applied, then re-reviewed. The second pass found two more changes (marked ²). After those, nothing in the German was left to fix. The decision to type the name means README step 4.4 is correct as written.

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
- **In German, 1+ is "erstklassig", not "sehr gut plus"** (owner, 2026-12-15). All other grade words are unchanged.
- **Page heights use `svh`, never `innerHeight` or `dvh`.** Those change when Safari's toolbar hides during a scroll, which resized the map and made the footer jump (owner, 2026-12-15).
- **Tagline** (owner, 2026-12-15): "The only self-appointed official croissant authority operating worldwide." In German the subtitle leaves out "selbsternannte"; the About page keeps it. The lookbook still shows the old one.
- **Address: croissants.schokoladenfabrikanten.com** (owner, 2026-12-15). One `CNAME` record at Namecheap (`croissants` → `nathaliemh.github.io`), the repository's `CNAME` file, and `SITE_ORIGIN`, `RP_ID` and `SITE_URL` in `worker/wrangler.toml`. The old github.io address redirects. Passkeys belong to this address: changing it again means new enrollment links for everyone.
- **History rows** (owner, 2026-12-26): each row labels its grade ("Note" / "Grade") and its remarks ("Anmerkungen" / "Remarks"), and says "Keine Anmerkungen" / "No remarks" when there are none. The inspector's remove action is a Lucide `trash-2` icon in navy, not a text link. Its confirmation names the verdict: "Urteil Nr. 0008 vom 3. Nov. 2025 mit Note 1+ wirklich löschen? Das kann nicht rückgängig gemacht werden." Below that question the dialog quotes the remarks, or says "Keine Anmerkungen". The current verdict also shows "Keine Anmerkungen" under its remarks heading when there are none. This replaces the brief's generic wording in 5.4, the lookbook's text link, and the brief's hidden remarks section.
