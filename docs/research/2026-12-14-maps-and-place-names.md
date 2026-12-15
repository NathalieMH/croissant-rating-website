# Maps and bakery names: options (2026-12-14)

Three questions: (1) is there a better source than OpenStreetMap for the names of small bakeries, (2) could the site go "fully Google", (3) how can the map look like our design. Research by sub-agents on 2026-12-14. Markers: `[cited]` primary page read, `[secondary]` via a third-party page, `[memory]` not verified this session, `[inferred]`. Not legal advice.

## 1. Sources for business names that may be stored and republished

| Source | Storage + public republish | Typeahead | Cost | Notes |
|---|---|---|---|---|
| OSM via Photon | Yes, ODbL with attribution | Yes | Free, fair use | The public instance is described as demo/testing, with no SLA [cited: https://lists.openstreetmap.org/pipermail/photon/2023-June/000209.html] |
| Nominatim | Yes, ODbL | **No.** Client-side autocomplete is forbidden [cited: https://operations.osmfoundation.org/policies/nominatim/] | Free, 1 req/s | Used only for reverse geocoding |
| Geoapify Places | Yes: "you are allowed to cache, store, and redistribute the results" [cited: https://www.geoapify.com/places-api/] | Yes [memory] | 3,000 credits/day free; attribution required [cited: https://www.geoapify.com/terms-and-conditions/] | Data is mostly OSM, so it is the same coverage as Photon, with a key and an operator |
| Overture Maps Places | Yes (CDLA-Permissive-2.0 / Apache 2.0 / CC0 by source) [cited: https://docs.overturemaps.org/attribution/] | No hosted API | Free | Japan: about 3.0M places, about 74 % from Meta; location errors and duplicates noted [cited: https://speakerdeck.com/moritoru/overture-maps-current-state-foss4g-hokkaido-2026-en]. Needs an index we would build and host |
| Foursquare OS Places | Apache 2.0 [cited: huggingface.co/datasets/foursquare/fsq-os-places] | No API | Free, download now gated | About 106M places [secondary, vendor claim] |
| Foursquare Places API | **No**: "no caching permitted" except fsq_place_id [cited: https://docs.foursquare.com/fsq-developers-places/reference/usage-guidelines] | Yes | Paid | Rejected |
| Mapbox Search Box | **No**: "only available for temporary use" [cited: https://docs.mapbox.com/api/search/search-box/] | Yes | — | Rejected |
| HERE, TomTom, Radar, LocationIQ | Restricted (30 days / 48 h / unclear) [secondary] | Yes | Free tiers | Not verified from primary pages |
| Apple Maps Server API / MapKit JS | UNKNOWN | Yes | 25,000 calls/day [secondary] | Terms not verified |

No Japan-specific coverage comparison for small bakeries was found.

**Conclusion:**
- No hosted, free, typeahead source with storage rights beats OSM, because every commercial API forbids storing names.
- Overture is the only plausibly richer dataset with a clean license. Using it means building and hosting our own search index, which is a separate project.
- Practical setup:
  - Search OSM (Photon, or Geoapify as a keyed fallback).
  - If the shop isn't in OSM, he types the name, and the pin comes from his GPS.
  - Google suggestions are optional, for finding the place only.
- ODbL: the name and coordinate fields taken from OSM form a derived database. Keep the OSM attribution and state that those fields are ODbL [memory/inferred].

## 2. "Fully Google" (Google map + Google names)

- Storing names stays forbidden on any map: "copy and save business names, addresses, or user reviews" (global ToS 3.2.3(a)(iii)), and the no-caching rule in 3.2.3(b) [cited: https://cloud.google.com/maps-platform/terms/]. Only place_id may be stored indefinitely; lat/lng may be kept for at most 30 days [cited: https://cloud.google.com/maps-platform/terms/maps-service-terms].
- EEA terms (they apply with a German billing address): "Other than latitude, longitude, and place_id, Customer must not use Google Maps Content from the Places API With any Map", where "any Map" includes a Google map [cited: https://cloud.google.com/archive/terms/maps-platform/eea/maps-service-terms-20260602]. The "EEA Permitted Uses" page might carve out an exception. It could not be read: UNKNOWN.
- The only design that might comply is to store the place_id and our rating, and to fetch the name live for every visitor. That is a paid SKU per visitor: Place Details Essentials is free for 10,000/month, then $5 per 1,000. Dynamic Maps is free for 10,000/month, then $7 per 1,000 [cited: https://developers.google.com/maps/billing-and-pricing/pricing]. Under the EEA terms it is doubtful anyway.
- Styling covers colours and visibility only. Labels use Google's fonts, and the logo and attribution must not be changed [cited: https://developers.google.com/maps/documentation/javascript/policies; https://developers.google.com/maps/documentation/javascript/styling].
- **Conclusion:** not allowed in the EEA, and only workable worldwide with per-visitor costs, while losing our typography. Rejected.

## 3. A map in our own design

| Option | Cost | Key | Style control | Risk |
|---|---|---|---|---|
| **MapLibre GL JS + OpenFreeMap** | Free, no stated limit [cited: https://openfreemap.org/tos/] | None [cited: https://openfreemap.org/quick_start/] | Full: our own style JSON; glyphs from our fonts via maplibre font-maker [cited: https://github.com/maplibre/font-maker] | Donation-funded, may stop at any time [cited: tos] |
| MapTiler Cloud free | 100k requests/month, non-commercial, logo [cited: https://www.maptiler.com/cloud/pricing/] | Yes | Full (same OpenMapTiles schema [memory]) | Quota |
| Protomaps PMTiles, self-hosted | Free | None | Full (different schema) | World file is about 120 GB, so it doesn't fit GitHub Pages' 1 GB [cited: https://docs.protomaps.com/basemaps/downloads] |
| CARTO Positron | Non-commercial key, 5M tiles/month [cited: https://github.com/CartoDB/basemap-styles] | Yes | Limited | Little gain over OpenFreeMap |
| Mapbox GL JS | 50k loads/month [cited: https://www.mapbox.com/pricing] | Token | Full | Proprietary license; rejected |

**Recommendation:** MapLibre with OpenFreeMap tiles, our own style JSON and our own glyphs, served from GitHub Pages. The fallback is MapTiler with the same style (swap one URL). What it costs us:
- **Bundle:** about 300 kB gzipped vs about 42 kB for Leaflet [cited: bundlephobia; recheck].
- **Content-Security-Policy:** needs `worker-src blob:` and `connect-src https://tiles.openfreemap.org`.
- **Pins:** become symbol layers on a clustered GeoJSON source.
- **Testing:** must be tested on a real iPhone.
