// The register: public data from GitHub Pages, or the latest data through the Worker for inspectors.
import { validateDoc } from './shared/model.js';
import { call, getSession } from './api.js';

export const app = {
  doc: { version: 1, inspectors: {}, places: [] },
  inspector: null, // { id, name, title } when signed in
  localPhotos: new Map(), // place id → object URL of a just-filed photo (Pages may not have it yet)
};

function adopt(raw) {
  const { doc, warnings } = validateDoc(raw);
  for (const w of warnings) console.warn(`entries.json: ${w}`);
  app.doc = doc;
}

export async function loadPublic() {
  const res = await fetch(`data/entries.json?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`entries.json: HTTP ${res.status}`);
  adopt(await res.json());
}

export async function loadLatest() {
  adopt((await call('/api/entries')).doc);
}

/** Loads the inspector's identity if a session exists; returns false if it is no longer valid. */
export async function loadInspector() {
  if (!getSession()) {
    app.inspector = null;
    return false;
  }
  try {
    app.inspector = (await call('/api/me')).user;
    return true;
  } catch (e) {
    if (e.status === 401) {
      app.inspector = null;
      return false;
    }
    throw e;
  }
}

export function adoptDoc(doc) {
  adopt(doc);
}

/** Places a visitor can see. Drafts without a pin are visible to inspectors only. */
export function visiblePlaces() {
  return app.inspector ? app.doc.places : app.doc.places.filter((p) => !p.draft);
}

export function mappablePlaces(places) {
  return places.filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number');
}

export function findPlace(id) {
  return app.doc.places.find((p) => p.id === id);
}

export function inspectorOf(id) {
  return app.doc.inspectors[id] || { name: id, title: '' };
}

export function thumbUrl(place) {
  if (app.localPhotos.has(place.id)) return app.localPhotos.get(place.id);
  return place.photo ? `photos/${place.id}-thumb.jpg?v=${encodeURIComponent(place.photoVersion || '')}` : null;
}

export function photoUrl(place) {
  if (app.localPhotos.has(place.id)) return app.localPhotos.get(place.id);
  return place.photo ? `${place.photo}?v=${encodeURIComponent(place.photoVersion || '')}` : null;
}

/** Key-less Google Maps URL that opens the exact place (app on phones, website on desktop). */
export function googleMapsUrl(place) {
  const query = [place.name, place.address, place.city].filter(Boolean).join(', ');
  const u = new URL('https://www.google.com/maps/search/');
  u.searchParams.set('api', '1');
  u.searchParams.set('query', query);
  if (place.googlePlaceId) u.searchParams.set('query_place_id', place.googlePlaceId);
  return u.toString();
}
