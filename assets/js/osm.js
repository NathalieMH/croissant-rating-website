// OpenStreetMap lookups: Photon for search, Nominatim for reverse geocoding (max 1 request per second).
import { getLanguage } from './i18n.js';
import { distanceMeters } from './shared/geo.js';

const PHOTON = 'https://photon.komoot.io/';
const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
const FOOD_TAGS = ['shop:bakery', 'shop:pastry', 'shop:confectionery', 'amenity:cafe', 'amenity:restaurant', 'amenity:fast_food'];
const NEARBY_TAGS = ['shop:bakery', 'shop:pastry', 'amenity:cafe'];
const LIMIT = 8;
/** Half-size of the "around here" box searched first, in degrees of latitude (about 11 km). */
const LOCAL_HALF_SPAN = 0.1;

function fromFeature(f) {
  const p = f.properties;
  const [lng, lat] = f.geometry.coordinates;
  const street = [p.street, p.housenumber].filter(Boolean).join(' ');
  const city = p.city || p.town || p.village || p.district || '';
  return {
    name: p.name,
    street,
    secondary: [street || p.district, [p.postcode, city].filter(Boolean).join(' ')].filter(Boolean).join(', '),
    lat,
    lng,
  };
}

/** Answers already received on this visit, by URL: Photon is a free service meant for light use. */
const answers = new Map();

async function photon(path, params, tags, signal) {
  const u = new URL(path, PHOTON);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  for (const tag of tags) u.searchParams.append('osm_tag', tag);
  if (!answers.has(u.href)) {
    const res = await fetch(u, { signal });
    if (!res.ok) throw new Error(`photon: HTTP ${res.status}`);
    const data = await res.json();
    answers.set(u.href, (data.features || []).filter((f) => f.properties?.name).map(fromFeature));
  }
  return answers.get(u.href);
}

const withDistance = (items, near) => items.map((i) => (near ? { ...i, distanceMeters: distanceMeters(near, i) } : i));
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** OpenStreetMap often has a shop twice, as a point and as a building: keeps the first of each. */
const unique = (items) => items.filter((i, n) => !items.slice(0, n).some((o) => plain(o.name) === plain(i.name) && distanceMeters(o, i) <= 50));

/**
 * Type-ahead search for bakeries and cafés. With a position it looks around there first, and further
 * away when few names there match. Names that contain the typed words come first, nearest first.
 */
export async function photonSearch(q, near, { signal } = {}) {
  const words = plain(q).split(/\s+/);
  const matches = (i) => words.every((w) => plain(i.name).includes(w));
  let items = [];
  const params = { q, limit: LIMIT };
  if (near) {
    Object.assign(params, { lat: near.lat.toFixed(3), lon: near.lng.toFixed(3) });
    const dLng = LOCAL_HALF_SPAN / Math.max(0.2, Math.cos((near.lat * Math.PI) / 180));
    const bbox = [Math.max(-180, near.lng - dLng), Math.max(-90, near.lat - LOCAL_HALF_SPAN), Math.min(180, near.lng + dLng), Math.min(90, near.lat + LOCAL_HALF_SPAN)];
    items = await photon('api/', { ...params, bbox: bbox.map((v) => v.toFixed(3)).join(',') }, FOOD_TAGS, signal);
  }
  if (items.filter(matches).length < 3) items = [...items, ...(await photon('api/', params, FOOD_TAGS, signal))];
  const found = withDistance(unique(items), near);
  const named = found.filter(matches);
  if (near) named.sort((a, b) => a.distanceMeters - b.distanceMeters);
  return [...named, ...found.filter((i) => !matches(i))].slice(0, LIMIT);
}

/** Bakeries and cafés within about 1 km, nearest first. */
export async function photonNearby(near, { signal } = {}) {
  const items = await photon('reverse', { lat: near.lat.toFixed(3), lon: near.lng.toFixed(3), radius: 1, limit: LIMIT }, NEARBY_TAGS, signal);
  return withDistance(unique(items), near).sort((a, b) => a.distanceMeters - b.distanceMeters);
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
