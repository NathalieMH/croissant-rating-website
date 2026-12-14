// OpenStreetMap lookups: Photon for search, Nominatim for reverse geocoding (max 1 request per second).
import { getLanguage } from './i18n.js';
import { distanceMeters, nameSimilarity } from './shared/geo.js';

const PHOTON = 'https://photon.komoot.io/api/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
const FOOD_TAGS = ['shop:bakery', 'shop:pastry', 'shop:confectionery', 'amenity:cafe', 'amenity:restaurant', 'amenity:fast_food'];

export const OSM_MATCH_RADIUS_M = 150;

function photonUrl(q, near, limit) {
  const u = new URL(PHOTON);
  u.searchParams.set('q', q);
  u.searchParams.set('limit', String(limit));
  if (near) {
    u.searchParams.set('lat', near.lat.toFixed(5));
    u.searchParams.set('lon', near.lng.toFixed(5));
  }
  for (const tag of FOOD_TAGS) u.searchParams.append('osm_tag', tag);
  return u;
}

function fromFeature(f) {
  const p = f.properties || {};
  const [lng, lat] = f.geometry.coordinates;
  return {
    source: 'osm',
    name: p.name,
    street: [p.street, p.housenumber].filter(Boolean).join(' '),
    city: p.city || p.town || p.village || p.district || '',
    country: (p.countrycode || '').toUpperCase(),
    lat,
    lng,
    osmId: `${p.osm_type}${p.osm_id}`,
  };
}

/** Type-ahead search for bakeries and cafés, nearest first when a position is known. */
export async function photonSearch(q, near, { signal } = {}) {
  const res = await fetch(photonUrl(q, near, 8), { signal });
  if (!res.ok) throw new Error(`photon: HTTP ${res.status}`);
  const data = await res.json();
  const items = (data.features || []).filter((f) => f.properties && f.properties.name).map(fromFeature);
  if (near) for (const i of items) i.distanceMeters = distanceMeters(near, i);
  if (near) items.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return items;
}

/** The OpenStreetMap object for the same bakery: similar name, within 150 m. */
export async function findOsmMatch(name, around, { signal } = {}) {
  const res = await fetch(photonUrl(name, around, 10), { signal });
  if (!res.ok) throw new Error(`photon: HTTP ${res.status}`);
  const data = await res.json();
  const candidates = (data.features || [])
    .filter((f) => f.properties && f.properties.name)
    .map(fromFeature)
    .map((c) => ({ ...c, d: distanceMeters(around, c), sim: nameSimilarity(name, c.name) }))
    .filter((c) => c.d <= OSM_MATCH_RADIUS_M && c.sim >= 0.6)
    .sort((a, b) => b.sim - a.sim || a.d - b.d);
  return candidates[0] || null;
}

let lastNominatim = 0;

/** Address, city and country for a position, following Nominatim's usage policy. */
export async function reverseGeocode(lat, lng) {
  const wait = lastNominatim + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastNominatim = Date.now();
  const u = new URL(NOMINATIM);
  u.searchParams.set('format', 'jsonv2');
  u.searchParams.set('lat', lat.toFixed(6));
  u.searchParams.set('lon', lng.toFixed(6));
  u.searchParams.set('zoom', '18');
  u.searchParams.set('addressdetails', '1');
  u.searchParams.set('accept-language', `${getLanguage()},en`);
  // Browsers send the site as Referer, which identifies the application as the policy requires.
  const res = await fetch(u, { referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!res.ok) throw new Error(`nominatim: HTTP ${res.status}`);
  const data = await res.json();
  const a = data.address || {};
  return {
    address: [a.road || a.pedestrian || a.footway || a.square, a.house_number].filter(Boolean).join(' '),
    city: a.city || a.town || a.village || a.municipality || a.suburb || a.county || '',
    country: (a.country_code || '').toUpperCase(),
  };
}
