# Build: Bureau International des Croissants

You are building a complete, production-ready personal website from scratch.

**Files that come with this brief:**

| Path | What it is | How to use it |
|---|---|---|
| `assets/icons/*.svg` | The final croissant icon set, which I designed | Ship these exact files as-is. Don't redraw, "improve" or swap them for library icons. They're also embedded in Appendix A, in case a file is missing. |
| `docs/lookbook/lookbook.html` | The approved visual design: brand, icons, map, inspection page, rankings, logging form | Open it in a browser before you start, and match it closely. It works offline. |
| `docs/lookbook/*-en.png`, `*-de.png` | Screenshots of the same lookbook, in English and German (open `lookbook.html?lang=de` for the German version) | Quick reference while you work, and a check against your own screenshots. |

The bakery names, notes and numbers in the lookbook are invented sample data. Don't ship them, except as the clearly marked demo entries.

Read this whole brief before you start. Plan first, then build in stages, test as you go, and finish everything without stopping to ask me questions unless you are truly blocked. The one exception is the decision marked ⚠️ in section 5.5, which needs my explicit confirmation. When something is unspecified, make the sensible choice, write it down in `DECISIONS.md`, and keep going.

---

## 1. What this is

A public website where my dad, **Alexander Hager**, logs and rates the croissants he eats around the world. It is a personal, much simpler take on Beli: no social features, no comparison-based auto-ranking. He eats a croissant, opens the site on his phone, picks the bakery, gives it a German school grade from 1+ to 6, optionally writes a note and adds a photo, and it shows up on a world map and in a ranked list.

**The concept and tone are the whole point.** The site presents itself, completely deadpan, as the *Bureau International des Croissants*: the only self-appointed official, perfectly objective croissant authority operating worldwide. Alexander Hager is its **Chief Croissant Inspector**. That title stays in English in both language versions. Every rating is an "official verdict", every entry is a numbered inspection with a date stamp. The joke works because the design is serious and elegant, like a classic restaurant guidebook, and never winks. Not cute, not cartoonish.

- Name: **Bureau International des Croissants** (always in French, in both languages). The short form "BIC" may appear in small print, e.g. in inspection numbers.
- English tagline: *The only self-appointed official croissant authority operating worldwide.*
- German tagline: *Die einzige weltweit tätige offizielle Croissant-Prüfstelle.*
- Do **not** use the word "Stiftung" anywhere (it is a legal term in Germany). Avoid other words that imply a real legal entity or registered organization, such as e.V., GmbH or "registered".

Interface copy. Use these exact strings, and write any others in the same voice. Address visitors and the inspector formally ("Sie") in German, the way an official bureau would.

| Purpose | English | German |
|---|---|---|
| Tagline | The only self-appointed official croissant authority operating worldwide. | Die einzige weltweit tätige offizielle Croissant-Prüfstelle. |
| Map tab | Inspection map | Inspektionskarte |
| Rankings tab and page | Rankings | Rangliste |
| Stats line | 37 croissants inspected in 14 countries | 37 Croissants in 14 Ländern geprüft |
| Add button | Log an inspection | Inspektion erfassen |
| Bakery search label | Which bakery? | Welche Bäckerei? |
| Suggestion badge | Nearby | In der Nähe |
| Distance | You are 80 m away | Sie sind 80 m entfernt |
| Wrong match | Not this one? Search again | Nicht die richtige? Neu suchen |
| Name confirm button | Use this name | Diesen Namen übernehmen |
| Entry heading | Inspection No. 0042 | Inspektion Nr. 0042 |
| Verdict label | Official verdict | Offizielles Urteil |
| Grade word example | excellent plus | erstklassig |
| Stamp | BIC · INSPECTED | BIC · GEPRÜFT |
| Note label | Inspector's remarks | Anmerkungen des Inspektors |
| Photo button | Add photo (optional) | Foto hinzufügen (optional) |
| Date line | Today, 14 Dec 2026 · change | Heute, 14. Dez. 2026 · ändern |
| Submit button | File verdict | Urteil fällen |
| Save confirmation | Verdict filed. | Urteil gefällt. |
| History heading | Inspection history | Frühere Urteile |
| Re-inspection title | Kōji Bakery has already been inspected. | Kōji Bakery wurde bereits geprüft. |
| Re-inspection text | Current verdict: 1− (2 Mar 2025). File an updated verdict? Your previous verdict will be kept in the inspection history. | Aktuelles Urteil: 1− (2. März 2025). Neues Urteil fällen? Das bisherige Urteil bleibt unter „Frühere Urteile“ erhalten. |
| Re-inspection buttons | File updated verdict / Cancel | Neues Urteil fällen / Abbrechen |
| Remove from history | Remove from history | Aus den früheren Urteilen entfernen |
| Map card buttons | Full verdict / Open in Google Maps | Zum Urteil / In Google Maps öffnen |
| Filters | Filter / All continents / All countries / All cities / Grade / Inspected in / All months / With photo only / Inspected more than once / Clear all / Show 12 places | Filter / Alle Kontinente / Alle Länder / Alle Städte / Note / Geprüft im Zeitraum / Alle Monate / Nur mit Foto / Mehrfach geprüft / Zurücksetzen / 12 Orte anzeigen |
| Sort label and options | Sort: Best grade first (default) / Worst grade first / Newest inspection first / Oldest inspection first / Name A–Z / Name Z–A | Sortierung: Beste Note zuerst (Standard) / Schlechteste Note zuerst / Neueste Inspektion zuerst / Älteste Inspektion zuerst / Name A–Z / Name Z–A |
| Byline | Inspected by Alexander Hager, Chief Croissant Inspector | Geprüft von Alexander Hager, Chief Croissant Inspector |
| Empty state | No croissants have been inspected here yet. | Hier wurde noch kein Croissant geprüft. |

Notes on wording:
- "File verdict" stays: to "file" is to submit something officially, which fits the Bureau. The German "Urteil fällen" ("to reach a verdict") is the idiomatic equivalent.
- In German, always say **"offiziell"**, never "amtlich" (my explicit choice; the reviewer must not change it back).
- Use German typographic quotes („…“) and German date and number formats (14. Dez. 2026, 4,1 km) in German. `Intl` handles dates and numbers.
- **The German must read as if a native German speaker wrote it.** When you write or change German text, launch a **separate sub-agent** (with the Task/Agent tool) whose only job is to review every German string in the app, including error messages, empty states, the About page, the README's German section and `aria-label`s, as a native German copy editor. It should flag anything that sounds translated, stiff or unidiomatic, check grammar, the consistent formal "Sie", punctuation and quote marks, and propose fixes. Apply the fixes, run the review once more on the changed strings, and include the reviewer's final report in `DECISIONS.md`. The strings in the table above are a strong starting point, but the reviewer may improve them. List every change it makes to the table in that report.

Also write an **About the BIC** page (both languages) explaining the grading scale and the Bureau's "rigorous methodology", in the same deadpan voice. Keep it short and dry.

---

## 2. Hard requirements

1. **Hosting:** the public website is a static site on **GitHub Pages**. Add `.nojekyll`. A tiny, free **Cloudflare Worker** (the "Bureau gatekeeper", section 5) handles login and saving. Nothing else runs on a server.
2. **No build step for the website unless it clearly pays off.** I prefer plain HTML, CSS and modern ES modules that GitHub Pages serves as-is, so I can edit them later without tooling. The Worker is its own small project in `worker/`, deployed with `wrangler`. If you decide the website needs a build step (e.g. Vite), set up a GitHub Actions workflow that builds and deploys to Pages, and explain why in `DECISIONS.md`.
3. **Phone first.** He will mostly use it on an iPhone, standing in a bakery. It must also look great on iPad and desktop.
4. **Bilingual: German and English.** Pick the default language from `navigator.languages`: if the first preferred language starts with `de`, use German; otherwise, or if it can't be determined, use English. Add a visible DE / EN switch in the header. Remember the choice in `localStorage` (wrap all storage access in try/catch) and support `?lang=de` / `?lang=en` in the URL. Set `<html lang>` accordingly. Keep all strings in one dictionary per language, with no hard-coded UI text in the markup. Format dates with `Intl`, and get country names from `Intl.DisplayNames` in the active language.
5. **Data lives in the repo.** All entries are in a JSON file in the repository, and photos are image files in the repository. Nothing is confidential, so everything is public.
6. **Two roles: inspector and viewer.**
   - Everyone is a **viewer**: they can see the map, rankings and inspections, and can't change anything.
   - Only a logged-in **inspector** can add, update or delete. Today that's only Alexander Hager, but build it so more inspectors can be added later just by adding a user to the Worker's configuration, without code changes. Record on every inspection who filed it (`inspectorId`), and show that inspector's name and title in the byline.
7. **Security is a top priority.** No secret of any kind ever goes in the repository, the website's code or the browser: not the GitHub token, not the Google Places API key, not password hashes. The repository is public, so assume everyone can read every file in it. Section 5 explains how. The one deliberate exception is the **Maps Embed API key** (section 5.5). Google designs it to be public in web pages, and it's restricted to the Embed API and the site's domain.
9. **Maps: OpenStreetMap for everything public, Google only inside the inspector's logging flow.** Every map anyone sees while browsing (the world map, the inspector's own map overview, any map on an inspection page) is the Leaflet/OpenStreetMap map. Google is used only while the inspector logs an inspection: for bakery search and for the small confirmation preview, which is a Google map. Section 5.5 explains how this stays compliant with Google's terms.
8. **Logging must be effortless.** The only required inputs are the bakery and the grade. A note and one photo are optional. Nothing else is asked for.

---

## 3. Features

### 3.1 Map view (default landing view)
- A world map with one pin per **place** (bakery or café), clustered when zoomed out.
- Pins use the croissant system in section 6.4, so the best places stand out immediately.
- Tapping a pin opens a compact card: photo thumbnail (if there is one), place name, city and country, date, the first line of the note, the grade mark and grade, a **Full verdict** link, and an **Open in Google Maps** button.
- **The same Filter button and grade chips as on the rankings page** sit just above the map, in a compact row, with the active filter chips below them and a "12 of 37 croissants shown" line. Pins that don't match the filters are hidden, and clusters count only the matching places. There's no sort control on the map, since order doesn't apply there.
- **Auto-zoom to the filtered places.** Whenever the filters change (on either view), the map smoothly fits itself to the places that match, with comfortable padding so no pin sits at the edge:
  - A continent or country fits to all matching places in it (e.g. "Japan" zooms to the Japanese pins, not to all of Japan's borders).
  - A single city zooms in to that city. Cap the zoom (around street level, `maxZoom` ~15), so a city with one bakery doesn't zoom absurdly close.
  - Several cities (e.g. a country filter that covers Paris and Lyon, or any other combination) zoom out just far enough that all of them are visible.
  - The same rule applies to any filter combination: grade chips, date, "with photo" and so on. The map always frames whatever is currently shown.
  - **Always leave a generous buffer around the pins, so the map never frames them edge to edge.**
    - Grow the bounds of the matching places by about 20% on every side (Leaflet `bounds.pad(0.2)`).
    - Also use pixel padding of at least 48 px, more on the side where UI overlaps the map (the filter row on top, the place card at the bottom), via `paddingTopLeft` / `paddingBottomRight`.
    - Give a single place, or several places very close together, a minimum framing of roughly a few city blocks around them, rather than the tightest possible zoom.
    - The result should feel slightly zoomed out, with some surrounding context, and with every pin (including its rays) comfortably inside the view.
  - With no results, keep the current view and show a quiet "No croissants match these filters" message. Clearing all filters returns to the full view of all pins.
  - Use `flyToBounds`, or `fitBounds` when `prefers-reduced-motion` is set.
  - Handle places on both sides of the date line (e.g. Japan and the US) by choosing the narrower framing across the Pacific, not one that spans the whole world.
  - Only re-zoom when the filters change, never while he's panning or zooming. If he moves the map by hand, leave it alone until the next filter change.
- A "locate me" button centers the map on the viewer's position. Ask for location permission only on tap.
- A **Log an inspection** button, only when an inspector is logged in.
- Use **Leaflet** with a light, muted, desaturated basemap that suits the navy, red and white palette, such as CARTO Positron. Check the provider's current terms of use and attribution requirements, and pick a compliant free option. Use `Leaflet.markercluster` for clustering, styled to match: a navy circle with white serif numerals, plus a thin red ring when the cluster contains a place graded in the 1 range.

### 3.2 Rankings view ("Rankings" / "Rangliste")
- The ranked list of places. The **default order is the ranking**: best current grade first (see 3.4), then most recent inspection date. Each place's rank number always reflects this ranking, even when the list is sorted differently.
- Under each place's location, on its own line: the date of its latest inspection ("Last inspected: …" / "Zuletzt geprüft: …").
- **Controls, top to bottom** (see lookbook screen 4):
  1. A row with a **Filter** button (Lucide `funnel` icon, plus a small navy badge with the number of active filters) and the **Sort** dropdown next to it.
  2. **Active filter chips** (e.g. "Inspected in 2026 ×"), each removable with one tap, plus a "Clear all" link. Hidden when no filter is active.
  3. **Grade chips, always visible:** a row of toggle chips "1 2 3 4 5 6". Selecting chips shows only places in those whole-grade groups (chip "1" includes 1+, 1 and 1−). More than one can be selected. No chip selected means all grades.
- **Filter panel** (a bottom sheet on phone, a popover on tablet and desktop). Everything defaults to "All":
  - **Location:** continent → country → city, as cascading selects where each level narrows the next and shows only values that exist in the data.
  - **Inspected in:** year, then optionally month ("All months" by default; the month select is disabled until a year is picked). It filters on the date of each place's **current verdict**. Offer only years and months that exist in the data.
  - **More:** "With photo only" and "Inspected more than once" (places with an inspection history).
  - Later, if there's more than one inspector, add an **Inspector** filter automatically. Hide it while there's only one.
  - Footer buttons: "Clear all" and a primary "Show 12 places" button that shows the live result count.
- **One shared filter state for both views.** The map and the rankings use exactly the same filters: grade chips, location, date, photo and "inspected more than once". Whatever is set on one view carries over when switching to the other, in both directions, and on tablet/desktop, where both are visible side by side, both update together. Keep the state in one place (e.g. a small store synced to the URL), so switching tabs, reloading or sharing the link keeps it. The sort order belongs to the list only, but it's also kept in the URL. When any filter is active, the stats line becomes "12 of 37 croissants shown" / "12 von 37 Croissants angezeigt".
- **Sort**, next to the Filter button: one dropdown labelled "Sort" / "Sortierung", with explicit options instead of bare ascending/descending arrows (for grades "ascending" is ambiguous, because 1 is the best). Each option has a small Lucide icon in front:
  - "Best grade first (default)" / "Beste Note zuerst (Standard)", selected by default; this *is* the ranking order (`arrow-up-narrow-wide`)
  - "Worst grade first" / "Schlechteste Note zuerst" (`arrow-down-wide-narrow`)
  - "Newest inspection first" / "Neueste Inspektion zuerst" (`calendar-arrow-down`)
  - "Oldest inspection first" / "Älteste Inspektion zuerst" (`calendar-arrow-up`)
  - "Name A–Z" (`arrow-down-a-z`)
  - "Name Z–A" (`arrow-up-z-a`)

  The closed dropdown always shows the active option, so the current order is visible at a glance. Ties within a grade fall back to the most recent inspection; name sorting uses `Intl.Collator` in the active language. Use a native `<select>` styled to match, or an accessible custom listbox.
- Sync all filters and the sort order to the URL, so a filtered, sorted view can be shared.
- Each row shows: rank number, grade mark, place name (serif), city and country, and the grade. Make the whole row tappable.
- On tablet and desktop, show the map and the list side by side, with the filters applying to both. On phone, switch between them with a segmented control: "Inspection map | Rankings" / "Inspektionskarte | Rangliste".
- A stats line at the top, e.g. "37 croissants inspected in 14 countries across 5 continents".

### 3.3 Inspection page
Show the current verdict of a place, in this order:
1. The photo, if there is one (tap to enlarge).
2. Inspection number and date, set like an official document: "Inspection No. 0042 · 3 Nov 2026".
3. Place name (large serif), then address, city, country and continent.
4. **Verdict block** between two navy hairlines: the grade mark (large), the label "Official verdict", the grade in large red serif ("1+") and the grade word. Add a small red rubber stamp in the corner, rotated slightly, reading "BIC · INSPECTED" / "BIC · GEPRÜFT".
5. **Inspector's remarks**, in serif.
6. One button: **Open in Google Maps**. No directions button, no price and no croissant type: none of those exist anywhere in the product.
7. **Inspection history:** the earlier verdicts for this place, newest first. Each row shows the inspection number, date, grade and note (no photos; see 3.6). When the inspector is logged in, each history row has a remove action (see 5.4).
8. A croissant ornament divider, then the byline: "Inspected by Alexander Hager, Chief Croissant Inspector".

Inspector-only actions (edit, update verdict, delete) sit at the very bottom, visually quiet. Each place has a shareable URL.

### 3.4 Grading system (German school grades)
Valid grades: **1+, 1, 1−, 2+, 2, 2−, 3+, 3, 3−, 4+, 4, 4−, 5+, 5, 5−, 6**. Lower is better.

Store the grade as a string and derive a numeric value for sorting: a plus subtracts 0.3 and a minus adds 0.3. So 1+ = 0.7, 1 = 1.0, 1− = 1.3, …, 5− = 5.3, 6 = 6.0.

Grade words (the base number decides the word; a plus or minus adds "plus" or "minus"):

| | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| DE | sehr gut | gut | befriedigend | ausreichend | mangelhaft | ungenügend |
| EN | excellent | good | satisfactory | sufficient | poor | failing |

Display a grade with a true minus sign (−, U+2212), not a hyphen.

### 3.5 Legal and privacy page
Add a short, plain **Imprint & privacy** page ("Impressum & Datenschutz" in German), linked in the footer, in both languages. It should:
- Say that this is a private, non-commercial hobby site.
- List what third parties are involved: OpenStreetMap or the chosen tile provider for maps; Cloudflare for the login Worker; GitHub Pages for hosting; and, for the inspector only, Google Maps Platform for search.
- Explain that the site sets no tracking cookies and has no analytics.
- Include the statements Google requires from apps that use Places: a Terms of Use section stating that users of the Google-powered features are bound by Google's Terms of Service, and a Privacy section referencing Google's Privacy Policy.

Mark the contact and imprint details as placeholders for me to fill in, and add a note in the README that I should check whether German imprint rules apply to us. Don't give legal advice in the page itself.

### 3.6 Places, verdicts and inspection history
- A **place** is one bakery or café, identified by its Google place ID when there is one, and otherwise by the same name within about 50 m.
- Each **inspection** is one dated verdict: grade, optional note, date and inspector. A place has exactly one **current verdict** (the newest inspection), which drives the map pin, the rankings and the inspection page. All earlier inspections form its **inspection history**.
- **Photos:** a place has **at most one photo**, belonging to the current verdict. History rows never have photos. When a photo is replaced or removed, delete the old image file in the same commit. Never keep orphaned images.
- When the inspector starts logging a bakery that already exists, don't create a duplicate place. Show this message instead (in the active language):
  > **Kōji Bakery has already been inspected.** Current verdict: 1+ (3 Nov 2026). File an updated verdict? Your previous verdict will be kept in the inspection history.
  >
  > (German: **Kōji Bakery wurde bereits geprüft.** Aktuelles Urteil: 1+ (3. Nov. 2026). Neues Urteil fällen? Das bisherige Urteil bleibt unter „Frühere Urteile“ erhalten.)
  >
  > [File updated verdict] [Cancel]
  
  In the update form, the existing photo stays unless he takes a new one (which replaces it) or taps "Remove photo".

---

## 4. Data model

`data/entries.json`, a single file:

```json
{
  "version": 1,
  "inspectors": {
    "alexander": { "name": "Alexander Hager", "title": "Chief Croissant Inspector" }
  },
  "places": [
    {
      "id": "koji-bakery-tokyo-a1b2",
      "googlePlaceId": "ChIJ…",
      "name": "Kōji Bakery",
      "nameSource": "osm",
      "address": "2-14-5 Jingumae",
      "city": "Tokyo",
      "country": "JP",
      "continent": "asia",
      "lat": 35.669,
      "lng": 139.707,
      "photo": "photos/koji-bakery-tokyo-a1b2.jpg",
      "inspections": [
        { "number": 42, "date": "2026-11-03", "timeZone": "Asia/Tokyo", "grade": "1+", "note": "…", "inspectorId": "alexander", "createdAt": "…" },
        { "number": 17, "date": "2025-03-02", "grade": "1-", "note": "…", "inspectorId": "alexander", "createdAt": "…" }
      ]
    }
  ]
}
```

- `inspections` are newest first. The first one is the current verdict. `number` is a global running number across all places.
- `country` is an ISO 3166-1 alpha-2 code, localized at render time with `Intl.DisplayNames`.
- `continent` comes from a static country-to-continent lookup table that you ship in the repo (`data/continents.json`), with keys `europe`, `asia`, `africa`, `north-america`, `south-america`, `oceania` and `antarctica`, localized in the UI.
- The public `inspectors` block contains only display names and titles. Login data lives only in the Worker (section 5).
- Ship **3 clearly fake demo places** in different countries, marked `"demo": true`, so the site isn't empty on first deploy. Add a one-click "Remove demo entries" action for the inspector, and document it.
- Validate the file on load. One malformed entry must not break the site: skip it and log a console warning.

---

## 5. Login, saving and the Bureau gatekeeper

### 5.1 Why a gatekeeper
A static site can't keep secrets. Anything in the repo or in the browser can be read by anyone. So all secrets live in a small **Cloudflare Worker** on the free plan, in `worker/`:
- The Worker holds the GitHub token, the Google API key and a session-signing key as **Worker secrets**. None of them ever reach the browser.
- The website never talks to GitHub's write API or to Google directly. It calls the Worker, the Worker checks who is calling, and only then does it act.
- Check the Workers free plan limits (requests per day, CPU time per request) and design within them. The traffic here is tiny, but CPU time per request is limited, which matters for crypto (see 5.2).

### 5.2 Inspector login: passkeys, plus a recovery code
- **Primary login: a passkey.** On his iPhone that means Face ID, with no password to type, reuse, phish or leak. The passkey syncs through iCloud Keychain to his iPad and Mac. Use a maintained WebAuthn library that runs on Workers (e.g. `@simplewebauthn/server` in the Worker and `@simplewebauthn/browser` on the site). Never hand-roll the WebAuthn verification.
  - The relying-party ID is the site's domain. Passkeys are tied to that domain for life, so note in the README that moving the site to a custom domain means registering new passkeys.
- **Users and roles** live in the Worker's own storage (Workers KV): user ID, display name, role (`inspector`), and their registered passkey public keys. Adding a second inspector later means adding a user, not changing code.
- **First-time setup:** a one-time **enrollment link**, created with a small CLI command or script that I run (`npm run invite -- alexander`). It expires after 24 hours and lets the user register a passkey on their device. The same flow adds more devices later.
- **Recovery code:** at enrollment, generate one long random recovery code (at least 128 bits, shown once, meant to be printed and kept safe). It lets him register a new passkey if he loses all his devices. Because it's random and long, a fast hash (SHA-256) is enough to store it, so it stays within the Workers CPU limit. Don't add a regular password login. If you think one is truly needed, explain why in `DECISIONS.md` first.
- **Sessions:** after login, the Worker issues a signed, expiring session token (e.g. 30 days) that the site keeps in `localStorage` and sends as a bearer token. Add a logout action and a way to revoke all sessions. Rate-limit login attempts. Lock CORS on the Worker to the site's own origin.
- **Viewer experience:** viewers never see any login UI except a quiet "Inspector access" link in the footer.

### 5.3 Saving changes
- The Worker exposes a small API for logged-in inspectors only: create or update a place's verdict, edit an inspection, remove a history entry, delete a place, and replace or remove a photo.
- The Worker validates every request (grade values, note length, image type and size), checks the session and role, then writes to the repo with its own token. That token is a **fine-grained personal access token** scoped to this one repository, with **Contents: read and write** permission only.
- **Atomic commits:** a change and its photo (and any deleted old photo) are **one commit**, made with the Git Data API (create blobs → create tree → create commit → update ref). Commit messages like `Inspection No. 0042: Kōji Bakery (1+) by alexander`.
- **Conflicts:** if the branch moved since the data was read, re-read, re-apply the change and retry. Never overwrite data silently.
- **Freshness:** GitHub Pages takes about a minute to redeploy. Public visitors read the deployed `data/entries.json` (with a cache-busting query). A logged-in inspector reads the latest data through a Worker endpoint, so a new entry shows up immediately. After saving, show it at once, with a small note that the public site updates within a few minutes.

### 5.4 Removing things
- **Remove a history entry:** a confirmation dialog: "Remove this inspection from the history? This can't be undone." / "Diesen Eintrag aus den früheren Urteilen entfernen? Das kann nicht rückgängig gemacht werden." Red is acceptable for this one destructive button.
- **Delete a place entirely,** with all its history and its photo: the same kind of warning, with the place name in it.
- Be honest in the README: removed content disappears from the website for good, but git keeps old versions in the repository's commit history. Document how to purge something from history if it's ever needed, but don't automate that.

### 5.5 The "Log an inspection" form (phone-first, one screen)
1. **Bakery.** A single search field: "Which bakery?" / "Welche Bäckerei?". Type-ahead suggestions from **Google Places Autocomplete (New)**, called through the Worker, biased toward his current location (asked on first use) and limited to food and drink places where possible. Picking a suggestion fills the place.
   - Use autocomplete **session tokens**, so a search ends in a single Place Details call. Request only the fields you need (field masks).
   - **Making sure it's the right bakery (all free, all light):**
     - **His location:** on first use, ask once for the phone's location with the browser's own Geolocation API (on the device, no Google call, no cost). Use it as the autocomplete `locationBias` and `origin`. If he says no, everything still works, just without distances.
     - **Suggestion rows:** each suggestion shows the bakery name in serif, the street and city underneath, and the distance on the right ("120 m", "2.4 km", "1,200 km" in his locale). Autocomplete returns the name, address line and `distanceMeters` in the same response, so this costs no extra calls. Sort and highlight so the nearest match is obvious. A small "Nearby" label on anything within 300 m is nice.
     - **Confirmation card:** after he taps a suggestion, show a card before the grade step, with the name, full address, distance ("You are 80 m away" / "Sie sind 80 m entfernt") and a "Not this one? Search again" link. The text appears instantly. Below it, a small map preview loads in the background using the **Google Maps Embed API** (an iframe in place mode with the place ID). It's free with unlimited use and keeps Google results on a Google map as Google's terms require. The preview must never block the form: he can pick a grade and save while it's still loading. If the connection is slow or the embed fails, hide the preview quietly. Load the embed with a separate, restricted key (Embed API only, limited to the site's domain). That key is meant to be public, so it may live in the site's config. The Places key never leaves the Worker.
     - **Data in the card:** use only Place Details Essentials fields (`id`, `displayName`, `formattedAddress`, `location`) in one call that ends the autocomplete session. No photos, ratings or other paid-tier fields.
   - **Google content and our own map (compliance is mandatory, not best-effort):** Google's policies say Places results shown on a map must be on a Google Map, that Places content may not be used with a non-Google map, and that Places content can't be stored beyond the allowed exceptions (the place ID is exempt and may be stored indefinitely). Our public maps are Leaflet/OpenStreetMap, so they must never show Google content. Read the current Google Maps Platform Terms of Service, Service Specific Terms and Places API policies yourself, then implement this, documenting the reasoning in `DECISIONS.md`:
     - **Store from Google only the place ID.** It's used for de-duplication and for the "Open in Google Maps" link. Nothing else from a Google response is ever written to `entries.json`.
     - **Name: make this nearly effortless.** After he picks a Google suggestion, look for the same bakery in OpenStreetMap (Photon/Nominatim search near his GPS position, or near the place if he isn't there).
       - **OpenStreetMap match found:** the name field is filled with the OpenStreetMap name automatically. Nothing for him to tap or type; he can still edit it.
       - **No match:** show the name the way Google spells it, with one large **"Use this name" / "Diesen Namen übernehmen"** button and an "Edit" option. Tapping the button is his explicit confirmation, and the name is stored as his own entry, marked `"nameSource": "inspector"`. Never fill or save the name without that tap.
       - The stored name is therefore always either OpenStreetMap's (`"nameSource": "osm"`) or his own confirmed entry, never copied silently from Google.
       - **⚠️ This decision needs my explicit confirmation. It's the one exception to "don't stop and ask".**
         - Read Google's current terms and decide whether the one-tap "Use this name" confirmation is compliant, or whether he must type the name himself (with Google's spelling shown as a hint).
         - Build **both** variants behind one setting (`NAME_CONFIRMATION_MODE`: `"one-tap"` or `"type"`), default it to `"type"` (the stricter one) until I confirm, and keep working on everything else.
         - Then, whichever way your conclusion goes, **stop and highlight it to me clearly**: a short section at the top of `DECISIONS.md` titled `⚠️ NEEDS YOUR CONFIRMATION: bakery name and Google's terms`, and the same summary in your chat message. Include your conclusion, the exact terms you relied on (with links), the risk of each variant, and your recommendation.
         - **Wait for my answer.** Don't switch the setting, and don't declare the project done, until I confirm.
     - **Coordinates:** from the phone's own GPS when he's within ~300 m of the place (he's standing in the bakery, so it's his data). Otherwise from the matching OpenStreetMap object. If neither exists, file it as a draft and let him place the pin later on the OSM map from the inspection page (with no Google content on that screen).
     - **Address, city and country:** from Nominatim reverse geocoding of the stored coordinates, following Nominatim's usage policy (max 1 request per second, identifying `User-Agent`/`Referer`, no autocomplete). Credit OpenStreetMap (© OpenStreetMap contributors, ODbL) on the map and the About page.
     - **Keep the screens apart:** the logging screen (Google suggestions plus the Google Embed preview) contains **no Leaflet/OSM map**. The OSM maps contain **no Google content**. Google's coordinates are used only to centre the Embed preview, in memory, and are discarded when the form closes.
     - Show Google's attribution (logo or "Google" text, per Google's current branding guidelines) in the suggestion list and the confirmation card.
     - If, after reading the terms, any part of this still looks non-compliant, **stop and explain the options in `DECISIONS.md`** rather than shipping it.
   - **Bad connections:** autocomplete responses are tiny. Cancel stale in-flight requests when he keeps typing, and show a subtle "searching…" state. If he's offline or the search times out (~4 s), let him type the bakery name freely and save the inspection as a **draft** with his GPS position. When the connection is back, the site asks him to confirm the matching bakery and then files it.
   - **This must always stay free.** Google calls are only for logged-in inspectors (the Worker refuses them for everyone else), so strangers can't use up the allowance. Debounce typing (~300 ms, minimum 3 characters). In the README, walk me through setting **hard daily quota limits** in Google Cloud for each Places API method we use, low enough that a month can never exceed the free monthly usage caps (check the current caps on Google's pricing page). Also walk me through a budget alert at $1. Quota limits stop requests; budget alerts only send an email, so set both. The Worker should also keep its own daily counter and stop calling Google before the cap.
   - **Google is off until the hard limit exists. This is a launch blocker, not a suggestion:**
     - The Worker must refuse every Google call unless two secrets are set. `GOOGLE_DAILY_CAP` is the daily request cap, the same number I entered as the hard quota in Google Cloud. `GOOGLE_QUOTA_CONFIRMED` is the date I confirmed the hard quota limits. If either is missing, Google stays disabled and the form uses OpenStreetMap search.
     - The Worker's own counter enforces `GOOGLE_DAILY_CAP`, even if the Google-side limit were somehow missing.
     - In the README setup order, setting the hard quota limits comes **before** creating and adding the API key. That section must say clearly that the key must not be added until the quota is set.
     - Add `npm run check-launch` in `worker/`: a script that checks every launch condition, including the two Google secrets. It prints a clear pass or fail list and exits non-zero if anything is missing.
   - **Fallback:** if Google is unavailable, over quota, or the key isn't configured, use free OpenStreetMap search (Photon) automatically, without breaking the form.
   - If the picked place already exists, show the "updated verdict" message from 3.6.
2. **Grade.** A 4×4 grid of the 16 grades as big buttons, each showing its grade mark. The selected button uses the solid/highlighted state. Required.
3. **Note (optional).** "Inspector's remarks". A textarea that grows as he types.
4. **Photo (optional, maximum one).** "Add photo" opens the camera or photo library. Resize in the browser to at most 1600 px on the long side and re-encode as JPEG at quality ~0.8. Re-encoding through canvas strips all EXIF, including GPS, and that must stay so. Handle iPhone HEIC: if the browser can't decode it, convert it with `heic2any`. Also generate a ~400 px thumbnail for list and map use, saved in the same commit.
5. **Date.** Pre-filled with today's date in the **phone's own time zone** (from `Intl.DateTimeFormat().resolvedOptions().timeZone`, not UTC, so a croissant eaten at 11 pm in Tokyo gets the Tokyo date). It shows as one quiet line, "Today, 14 Dec 2026 · change", formatted in the active language. Tapping "change" opens a native date picker, so he can log something from earlier. Future dates aren't allowed. Store the date as `YYYY-MM-DD`, plus the IANA time zone it was recorded in (`"timeZone": "Asia/Tokyo"`).
6. **File verdict.** Submit → the short red "Verdict filed" stamp animation → the inspection page.

- Keep an unsaved draft of the form in `localStorage`, so it survives a bad connection or the phone locking. If saving fails, keep the draft and offer to retry.
- Editing reuses the same form, pre-filled.

### 5.6 Google Maps link
**Open in Google Maps** uses the free, key-less Maps URL `https://www.google.com/maps/search/?api=1&query=<name, address>&query_place_id=<googlePlaceId>`. Omit `query_place_id` when there is no place ID. It opens the Google Maps app on phones and the website on desktop.

### 5.7 Repository layout and size
- One photo per place, `photos/<place-id>.jpg` plus `photos/<place-id>-thumb.jpg`, at roughly 200–400 KB per photo.
- Mention the GitHub Pages size limits in the README (not a concern at one photo per place), and that deleted photos still take up space in git history.

---

## 6. Design system

The look is a classic, serious European restaurant guidebook (think Michelin Guide), with croissant motifs used sparingly and precisely. White space, hairline rules, serif headlines, and red reserved for verdicts.

### 6.1 Color
| Token | Hex | Use |
|---|---|---|
| `--navy` | `#1E2A44` | Headings, body text, icons, structure, default pins |
| `--red` | `#B3261E` | **Only** grades and grade marks, top-tier pins and the ring on clusters that contain them, the 4 px top rule, the "inspected" and "filed" stamps, and the single destructive confirm button |
| `--paper` | `#FFFFFF` | Background |
| `--ink-muted` | `#6B7280` | Secondary text (addresses, dates) |
| `--rule` | `#E5E5E5` | Hairlines and dividers |
| `--gray-grade` | `#8A8F99` | Grades 4–6 (grade-4 croissant mark, gray pins, numerals) |

Follow a **60-30-10** balance: white dominates, navy structures, red is the rare accent. If red starts appearing in buttons, links or decoration, remove it, because red means "verdict". Links and focus states are navy (underline and outline). Primary buttons are solid navy with white text.

Add a dark mode only if you can make it just as elegant (deep navy background, warm off-white text, same red). Otherwise ship light mode only and note it in `DECISIONS.md`.

### 6.2 Typography
- Headlines, place names, grade numerals: **DM Serif Display**.
- UI and body: **Inter** (400 and 500).
- **Self-host both fonts** (woff2 in `assets/fonts/`) instead of loading them from Google Fonts. The audience is partly German, and self-hosting avoids sending visitor IP addresses to Google.
- Large, confident place names, small, quiet metadata. Grade numerals are big and red.

### 6.3 Layout motifs
- A 4 px red rule across the very top of every page (the guidebook spine).
- Header: seal icon + "Bureau International des Croissants" in navy serif, the tagline in small Inter below it, and the DE / EN switch on the right.
- Section dividers: a navy hairline – small line croissant – navy hairline, like a book ornament.
- Inspection numbers and date stamps set like an official document (small caps or tracked Inter).
- Cards: white, hairline border, no shadows, no rounded corners above 4 px.

### 6.4 Croissant icon system
I designed a custom icon set (appendix A). **Use these exact SVGs** and put them in `assets/icons/`. They are derived from the Lucide `croissant` icon (ISC license), rotated 45° clockwise into the classic arch shape. Add the Lucide ISC license notice to `LICENSES.md`. All icons use `currentColor`, so CSS controls the color.

**Base icons**

| File | Style | Use |
|---|---|---|
| `croissant-line.svg` | 2 px outline | **Default** everywhere: list rows, dividers, empty states, nav |
| `croissant-solid.svg` | Filled, with white cuts between segments | **Only** for map pins and selected/active states (e.g. the chosen grade button) |
| `croissant-engraved.svg` | Fine outline with inner contour lines | Large decorative use only: hero, About page, 404, empty states. Never below 32 px |
| `seal.svg` | Line croissant in a double ring | Logo, favicon, app icon. Also create a large variant with "BUREAU INTERNATIONAL DES CROISSANTS" set along the ring in tracked capitals, for the About page and the social sharing image |

The rule: **outline is the default; solid means "pin" or "selected".** Never mix styles within one component.

**Grade marks** (red for 1+ to 2, navy for 3, gray for 4; icon + serif numeral)

| Grade | Mark | File |
|---|---|---|
| 1+ | Engraved croissant inside a full sunburst of 16 alternating long and short tapered rays: the once-in-a-lifetime croissant | `grade-1plus.svg` |
| 1 | Line croissant with 8 rays | `grade-1.svg` |
| 1− | Line croissant with 8 short, thin rays: a faint glow | `grade-1minus.svg` |
| 2+, 2, 2− | Red line croissant, no rays (the whole 2 range is one mark; the ± shows only in the numeral) | `grade-2.svg` |
| 3+, 3, 3− | **Navy** line croissant | `grade-3.svg` |
| 4+, 4, 4− | **Gray** line croissant (`--gray-grade`): 4 is the lowest passing grade in German schools. It passed, but nothing to celebrate | `grade-4.svg` |
| 5+, 5, 5−, 6 | No croissant: these are failing grades. The numeral is shown in `--gray-grade` | — |

The rule behind it: **a croissant means "passed the inspection".** Grades 1–4 pass and get a croissant; 5 and 6 fail and get none.

For grades 1+ to 2, set the mark's color to `--red` via CSS. For grade 3, use `--navy`. For grade 4, use `--gray-grade`.

**Map pins**
- Shape: a classic teardrop pin with the croissant **solid** icon in white inside the head.
- 1+, 1, 1−: red pin, with that grade's ray treatment drawn around the pin head (a full sunburst for 1+). These pins are slightly larger and sit on top (higher z-index).
- 2 range: red pin, no rays.
- 3 range: navy pin.
- 4 range: **smaller gray pin** (about 75% of the normal pin size, `--gray-grade` #8A8F99) with the white solid croissant inside.
- 5 and 6: the same smaller gray pin, but with **no croissant**: an empty head with a small white dot in the centre.
- Gray pins sit below all other pins (lowest z-index), so they stay findable without competing with the good places.
- Build pins as Leaflet `divIcon`s with inline SVG, and make sure they're crisp on retina screens.

**Other UI icons** (search, filter, locate, camera, close, edit, trash, share, chevrons): use **Lucide**, which follows the same drawing rules as the croissant (24 px grid, 2 px stroke, round caps and joins), so everything matches. Inline the few you need as SVG, without loading the whole library from a CDN.

**Favicon and app icon:** generate `favicon.svg`, a 32 px PNG fallback, `apple-touch-icon.png` (180 px) and the manifest icons from the seal: navy on white.

### 6.5 Motion
Subtle only: 150–200 ms fades and slides. The one exception is the "Verdict filed" stamp: a red rubber-stamp impression that lands with a small rotation and settles. Respect `prefers-reduced-motion`.

---

## 7. Technical details

- **Routing:** hash-based (`#/map`, `#/rankings`, `#/place/<id>`, `#/about`), because GitHub Pages has no fallback for client-side routes. Links must work when opened directly.
- **Installable (PWA):** add a web app manifest, so he can put it on his home screen and have it open full screen. Name it "BIC", with theme color navy. A small service worker that caches the app shell is welcome. Never cache `entries.json` aggressively.
- **Social sharing:** Open Graph and Twitter meta tags, with a static share image using the large seal on white.
- **Security:**
  - Render all user content (notes, place names) with `textContent` or proper escaping, never raw `innerHTML`.
  - Add a strict Content Security Policy `<meta>` that allows only the hosts you actually use: map tiles, the Worker, OpenStreetMap search, and `https://www.google.com` as a frame source for the Embed preview.
  - Pin exact versions for third-party libraries, and vendor them into `assets/vendor/` rather than loading from CDNs where practical.
  - In the Worker:
    - Validate all input and cap request and image sizes.
    - Allow CORS only from the site's origin.
    - Rate-limit login and write endpoints.
    - Never log secrets or tokens.
  - Add a `SECURITY.md` listing which secrets exist, where each lives, and how to rotate each one.
- **Accessibility:**
  - Semantic HTML, labelled form controls, visible focus states, AA contrast.
  - Grade marks need `aria-label`s such as "Note 1+, erstklassig", so the mark is never the only carrier of meaning.
  - Tap targets at least 44 px.
- **Performance:** fast on a phone over hotel Wi-Fi. Lazy-load photos, use thumbnails in lists and map cards, and avoid heavy frameworks.

---

## 8. How to work

1. **Plan:** write a short plan in `PLAN.md` (file structure, modules, Worker API, build order), then start right away without waiting for my approval.
2. **Build in stages** and make a local git commit after each one:
   - Skeleton, design tokens, fonts and icons
   - i18n
   - Map view with demo data
   - Rankings and filters
   - Inspection page and history
   - Worker: auth (passkeys, invites, recovery, sessions)
   - Worker: write API and Google proxy
   - Log, update and edit form with photo
   - Removal flows
   - PWA, meta tags and polish
3. **Run it locally** (e.g. `python3 -m http.server` for the site and `wrangler dev` for the Worker) and **test with Playwright**:
   - Viewports: iPhone (390×844), iPad (820×1180) and desktop (1440×900).
   - Both languages, including auto-detection, by setting the browser locale to `de-DE` and `en-US`.
   - The viewer can't reach any write action, and the Worker rejects writes without a valid inspector session.
   - Filters (location and grade chips), routing and deep links.
   - The full flows: log a new place, log the same place again (the "updated verdict" prompt appears and the old verdict lands in history), edit, remove a history entry (warning shown), and delete a place.
   - At most one photo per place. A replaced photo's old file is deleted in the same commit.
   - Run these flows against a **mocked GitHub API and mocked Google API**. Never write to a real repo or call Google in tests.
   - Passkey flows using Chrome DevTools Protocol virtual authenticators.
   - Photo processing, with a sample JPEG that contains EXIF GPS: assert that the output has no EXIF.
   - Take screenshots of every main screen on each viewport, look at them yourself, and fix anything that looks off: alignment, overflow, icon crispness, red used outside grades.
4. **Don't create the GitHub repo, deploy the Worker, or create any Google or Cloudflare resources.** I'll do that, following your README. Leave everything ready to push and deploy.
5. **Finish with:**
   - `README.md` in English, plus a German section for my dad, covering:
     - **Setup (for me), step by step:**
       - Create the repo, push, and enable GitHub Pages.
       - Create the fine-grained GitHub token (this repo only; Contents read and write; 1-year expiry; how to renew).
       - Create the free Cloudflare account and deploy the Worker with its secrets.
       - Create the Google Cloud project. **First** set the hard daily quota limits and the $1 budget alert. **Only then** create the Places API key, restrict it to the Places API, and add it together with `GOOGLE_DAILY_CAP` and `GOOGLE_QUOTA_CONFIRMED`. Create a second key for the Maps Embed API only, restricted to the site's domain.
       - Run `npm run check-launch`. The site is not live until every item passes.
       - Send my dad his enrollment link.
     - **For the Chief Croissant Inspector (German, very simple):**
       - Open the link and set up Face ID login.
       - Print and file away the recovery code.
       - Add the site to the iPhone home screen.
       - Log an inspection, file an updated verdict, remove a history entry.
       - What to do with a new phone.
   - `DECISIONS.md`, `SECURITY.md`, and a final summary of what was built, what was tested, and any known limitations.

**Acceptance checklist:** go through every item before you say you're done.
- [ ] Opens on an iPhone-size screen with the map first, the pins styled per 6.4, and demo data visible
- [ ] German shown when the browser prefers German, English otherwise; the toggle works and is remembered
- [ ] Rankings sorted correctly by default (1+ above 1 above 1− … 6 last); grade chips always visible; Filter panel with continent → country → city, year/month, "with photo" and "inspected more than once", all defaulting to "All", with removable active-filter chips; the sort dropdown offers best grade first (default), worst grade first and name A–Z/Z–A, and shows the active option
- [ ] German copy reviewed by a separate native-German reviewer sub-agent; its report is in DECISIONS.md
- [ ] Logging needs only a bakery and a grade; note and one photo are optional; no price, no type, no directions button
- [ ] Re-logging a known bakery offers an updated verdict and moves the old one into the inspection history; history entries can be removed with a "can't be undone" warning
- [ ] At most one photo per place; history has no photos; old photos are deleted from the repo when replaced
- [ ] Only a passkey-authenticated inspector can write; no secret anywhere in the repo or browser; multi-inspector ready
- [ ] Google search works through the Worker for inspectors only, stays within the free tier, and falls back to OpenStreetMap search
- [ ] Google is disabled by default and only turns on when `GOOGLE_DAILY_CAP` and `GOOGLE_QUOTA_CONFIRMED` are set; tested both ways
- [ ] `npm run check-launch` exists and fails while the Google quota isn't confirmed
- [ ] "Open in Google Maps" opens the exact place
- [ ] Suggestions show name, address and distance; a confirmation card with an embedded Google map preview appears before grading, and it never blocks saving on a slow connection
- [ ] No Google content stored or shown on the OSM map beyond what the terms allow (documented in DECISIONS.md)
- [ ] Red appears only on grades, grade marks, top-tier pins, the top rule, the stamp and the one destructive confirm button
- [ ] Icons are exactly the appendix SVGs; outline by default; solid only for pins and selected states
- [ ] Filters set on the map carry over to the rankings and vice versa (shared state, in the URL, kept across tab switches and reloads)
- [ ] Changing filters zooms the map to fit exactly the matching places: a country or continent, a single city with a zoom cap, several cities all visible; always with a visible buffer around the pins (never edge to edge); no zoom jumps while panning by hand
- [ ] No console errors; all user text escaped; CSP present; fonts self-hosted
- [ ] README, DECISIONS and SECURITY written
- [ ] The bakery-name decision (one-tap vs. typing) is highlighted at the top of DECISIONS.md and in chat, and **I have explicitly confirmed it.** Until I have, the project is not done.

---

## Appendix A: icon files (use exactly)

Each file below goes into `assets/icons/` with the given name. They use `currentColor`. In `croissant-solid.svg` the cuts between segments are white (`#fff`). When a solid croissant sits on a colored pin, either swap those cuts to the pin color or render the solid croissant in white with the cuts in the pin color, so the segments stay visible.

### `assets/icons/croissant-engraved.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="0.6" stroke-linecap="round"><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676" transform="translate(8.3 8.3) scale(0.6) translate(-8.3 -8.3)"/><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487" transform="translate(6.2 14.6) scale(0.62) translate(-6.2 -14.6)"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132" transform="translate(14.6 6.2) scale(0.62) translate(-14.6 -6.2)"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42" transform="translate(18.6 8.2) scale(0.55) translate(-18.6 -8.2)"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14" transform="translate(8.2 18.6) scale(0.55) translate(-8.2 -18.6)"/></g></g></svg>
```

### `assets/icons/croissant-line.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></svg>
```

### `assets/icons/croissant-solid.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42 L15 9 L18 10.2Z"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14 L9 15 L10.2 18Z"/><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487 L8 11 L13 15Z"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132 L11 8 L15 13Z"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g><g stroke="#fff" stroke-width="1.25"><line x1="1.85" y1="11.34" x2="13.85" y2="17.98"/><line x1="11.34" y1="1.85" x2="17.98" y2="13.85"/><line x1="3" y1="18.55" x2="11.6" y2="18.55"/><line x1="18.55" y1="3" x2="18.55" y2="11.6"/></g></g></svg>
```

### `assets/icons/grade-1.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="18.00" y1="4.80" x2="18.00" y2="1.80"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="27.33" y1="8.67" x2="29.46" y2="6.54"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="31.20" y1="18.00" x2="34.20" y2="18.00"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="27.33" y1="27.33" x2="29.46" y2="29.46"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="18.00" y1="31.20" x2="18.00" y2="34.20"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="8.67" y1="27.33" x2="6.54" y2="29.46"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="4.80" y1="18.00" x2="1.80" y2="18.00"/><line stroke="currentColor" stroke-width="1.5" stroke-linecap="round" x1="8.67" y1="8.67" x2="6.54" y2="6.54"/><g transform="translate(9.12 9.12) scale(0.74)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

### `assets/icons/grade-1minus.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="23.13" y1="5.62" x2="23.74" y2="4.14"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="30.38" y1="12.87" x2="31.86" y2="12.26"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="30.38" y1="23.13" x2="31.86" y2="23.74"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="23.13" y1="30.38" x2="23.74" y2="31.86"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="12.87" y1="30.38" x2="12.26" y2="31.86"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="5.62" y1="23.13" x2="4.14" y2="23.74"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="5.62" y1="12.87" x2="4.14" y2="12.26"/><line stroke="currentColor" stroke-width="1.2" stroke-linecap="round" x1="12.87" y1="5.62" x2="12.26" y2="4.14"/><g transform="translate(9.12 9.12) scale(0.74)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

### `assets/icons/grade-1plus.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><polygon fill="currentColor" points="19.25,5.40 18.00,0.20 16.75,5.40"/><polygon fill="currentColor" points="23.63,6.69 23.82,3.96 22.01,6.02"/><polygon fill="currentColor" points="27.79,9.97 30.59,5.41 26.03,8.21"/><polygon fill="currentColor" points="29.98,13.99 32.04,12.18 29.31,12.37"/><polygon fill="currentColor" points="30.60,19.25 35.80,18.00 30.60,16.75"/><polygon fill="currentColor" points="29.31,23.63 32.04,23.82 29.98,22.01"/><polygon fill="currentColor" points="26.03,27.79 30.59,30.59 27.79,26.03"/><polygon fill="currentColor" points="22.01,29.98 23.82,32.04 23.63,29.31"/><polygon fill="currentColor" points="16.75,30.60 18.00,35.80 19.25,30.60"/><polygon fill="currentColor" points="12.37,29.31 12.18,32.04 13.99,29.98"/><polygon fill="currentColor" points="8.21,26.03 5.41,30.59 9.97,27.79"/><polygon fill="currentColor" points="6.02,22.01 3.96,23.82 6.69,23.63"/><polygon fill="currentColor" points="5.40,16.75 0.20,18.00 5.40,19.25"/><polygon fill="currentColor" points="6.69,12.37 3.96,12.18 6.02,13.99"/><polygon fill="currentColor" points="9.97,8.21 5.41,5.41 8.21,9.97"/><polygon fill="currentColor" points="13.99,6.02 12.18,3.96 12.37,6.69"/><g transform="translate(8.88 8.88) scale(0.76)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round"><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676" transform="translate(8.3 8.3) scale(0.6) translate(-8.3 -8.3)"/><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487" transform="translate(6.2 14.6) scale(0.62) translate(-6.2 -14.6)"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132" transform="translate(14.6 6.2) scale(0.62) translate(-14.6 -6.2)"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42" transform="translate(18.6 8.2) scale(0.55) translate(-18.6 -8.2)"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14" transform="translate(8.2 18.6) scale(0.55) translate(-8.2 -18.6)"/></g></g></g></svg>
```

### `assets/icons/grade-2.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><g transform="translate(9.12 9.12) scale(0.74)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

### `assets/icons/grade-4.svg` (same drawing as grade 3; colored gray via CSS)
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><g transform="translate(9.12 9.12) scale(0.74)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

### `assets/icons/grade-3.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><g transform="translate(9.12 9.12) scale(0.74)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

### `assets/icons/seal.svg`
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><circle cx="18" cy="18" r="16.6" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="18" cy="18" r="14.4" fill="none" stroke="currentColor" stroke-width="0.6"/><g transform="translate(8.64 8.64) scale(0.78)"><g transform="translate(12 13.6) scale(0.9) rotate(45) translate(-12 -12)"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/></g></g></g></svg>
```

