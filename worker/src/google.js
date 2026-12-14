// Google Places (New) proxy for signed-in inspectors. Off unless the hard quota has been confirmed:
// GOOGLE_PLACES_KEY, GOOGLE_DAILY_CAP and GOOGLE_QUOTA_CONFIRMED must all be set. The Worker keeps its
// own daily counter (Pacific time, like Google's quotas) and stops before the cap.
import { todayIn } from '../../assets/js/shared/mutations.js';
import { isValidDate } from '../../assets/js/shared/model.js';
import { HttpError } from './util.js';

const TYPES = ['bakery', 'cafe', 'coffee_shop', 'confectionery', 'restaurant'];
const LANGS = ['de', 'en'];

/** Returns { enabled, reason } without revealing any secret value. */
export function googleStatus(env, now = new Date()) {
  if (!env.GOOGLE_PLACES_KEY) return { enabled: false, reason: 'key_missing' };
  const cap = Number(env.GOOGLE_DAILY_CAP);
  if (!env.GOOGLE_DAILY_CAP || !Number.isInteger(cap) || cap < 1) return { enabled: false, reason: 'daily_cap_missing' };
  const confirmed = String(env.GOOGLE_QUOTA_CONFIRMED || '');
  if (!isValidDate(confirmed) || confirmed > now.toISOString().slice(0, 10)) return { enabled: false, reason: 'quota_not_confirmed' };
  return { enabled: true, cap };
}

/** Counts one Google request against today's cap, or refuses. */
async function spend(env) {
  const status = googleStatus(env);
  if (!status.enabled) throw new HttpError(503, 'google_disabled', { reason: status.reason });
  const key = `gcount:${todayIn('America/Los_Angeles')}`;
  const used = Number(await env.BIC_KV.get(key)) || 0;
  if (used >= status.cap) throw new HttpError(429, 'google_daily_cap');
  await env.BIC_KV.put(key, String(used + 1), { expirationTtl: 3 * 86400 });
}

function base(env) {
  return env.GOOGLE_API || 'https://places.googleapis.com';
}

function str(v, max) {
  return typeof v === 'string' && v.length > 0 && v.length <= max ? v : null;
}

function coord(v, limit) {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit ? v : null;
}

export async function autocomplete(env, body) {
  const input = str(body.input, 100);
  const sessionToken = str(body.sessionToken, 64);
  if (!input || input.trim().length < 3 || !sessionToken) throw new HttpError(400, 'invalid_request');
  const lat = coord(body.lat, 90);
  const lng = coord(body.lng, 180);
  const req = { input, sessionToken, includedPrimaryTypes: TYPES, languageCode: LANGS.includes(body.lang) ? body.lang : 'en' };
  if (lat !== null && lng !== null) {
    req.locationBias = { circle: { center: { latitude: lat, longitude: lng }, radius: 50000 } };
    req.origin = { latitude: lat, longitude: lng };
  }
  await spend(env);
  const res = await fetch(`${base(env)}/v1/places:autocomplete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY,
      'X-Goog-FieldMask': 'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.distanceMeters',
    },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    console.error(`Places autocomplete: HTTP ${res.status}`);
    throw new HttpError(502, 'google_error');
  }
  const data = await res.json();
  const suggestions = (data.suggestions || [])
    .map((s) => s.placePrediction)
    .filter(Boolean)
    .map((p) => ({
      placeId: p.placeId,
      name: p.structuredFormat?.mainText?.text || '',
      secondary: p.structuredFormat?.secondaryText?.text || '',
      ...(typeof p.distanceMeters === 'number' ? { distanceMeters: p.distanceMeters } : {}),
    }));
  return { suggestions };
}

/** Place Details with Essentials fields only; ends the autocomplete session. */
export async function details(env, body) {
  const placeId = str(body.placeId, 300);
  const sessionToken = str(body.sessionToken, 64);
  if (!placeId || !/^[A-Za-z0-9_-]+$/.test(placeId)) throw new HttpError(400, 'invalid_request');
  await spend(env);
  const u = new URL(`${base(env)}/v1/places/${placeId}`);
  if (sessionToken) u.searchParams.set('sessionToken', sessionToken);
  u.searchParams.set('languageCode', LANGS.includes(body.lang) ? body.lang : 'en');
  const res = await fetch(u, { headers: { 'X-Goog-Api-Key': env.GOOGLE_PLACES_KEY, 'X-Goog-FieldMask': 'id,displayName,formattedAddress,location' } });
  if (!res.ok) {
    console.error(`Place details: HTTP ${res.status}`);
    throw new HttpError(502, 'google_error');
  }
  const p = await res.json();
  return {
    place: {
      id: p.id,
      name: p.displayName?.text || '',
      address: p.formattedAddress || '',
      location: p.location ? { lat: p.location.latitude, lng: p.location.longitude } : null,
    },
  };
}
