// Pure data changes applied by the Worker before it commits.
// Each returns { doc, files, message, placeId?, number? } where files is a list of
// { path, base64 } (write) or { path, base64: null } (delete), all committed together.
import { normalizeGrade, displayGrade } from './grades.js';
import { LIMITS, isValidDate, isValidTimeZone, placeProblems, maxInspectionNumber, sortInspections } from './model.js';
import { distanceMeters, normalizeName } from './geo.js';

export const PHOTO_LIMITS = { full: 1_500_000, thumb: 200_000 };
export const DUPLICATE_RADIUS_M = 50;

export class MutationError extends Error {
  constructor(status, code, extra = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const bad = (code, extra) => new MutationError(400, code, extra);

export function photoPath(placeId) {
  return `photos/${placeId}.jpg`;
}
export function thumbPath(placeId) {
  return `photos/${placeId}-thumb.jpg`;
}

function clone(doc) {
  return structuredClone(doc);
}

function cleanText(v, max, code, { required = false } = {}) {
  if (v === undefined || v === null || v === '') {
    if (required) throw bad(code);
    return undefined;
  }
  if (typeof v !== 'string') throw bad(code);
  // Strip control characters except newlines and tabs.
  const s = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (s.length > max) throw bad(code);
  if (required && !s) throw bad(code);
  return s || undefined;
}

/** Latest date allowed anywhere on Earth right now (UTC+14). */
function latestAllowedDate(now) {
  return new Date(now.getTime() + 14 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Today's date in the given IANA zone. */
export function todayIn(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function checkDate(date, timeZone, now) {
  if (!isValidDate(date)) throw bad('invalid_date');
  if (timeZone !== undefined && !isValidTimeZone(timeZone)) throw bad('invalid_time_zone');
  const limit = timeZone ? todayIn(timeZone, now) : latestAllowedDate(now);
  if (date > limit) throw bad('future_date');
  if (date < '1900-01-01') throw bad('invalid_date');
}

function decodeBase64(b64) {
  if (typeof b64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw bad('invalid_photo');
  return atob(b64);
}

/** Checks a { full, thumb } pair of base64 JPEGs. */
export function checkPhoto(photo) {
  if (!photo || typeof photo !== 'object') throw bad('invalid_photo');
  for (const [key, max] of Object.entries(PHOTO_LIMITS)) {
    const bin = decodeBase64(photo[key]);
    if (bin.length > max) throw new MutationError(413, 'photo_too_large');
    if (!(bin.charCodeAt(0) === 0xff && bin.charCodeAt(1) === 0xd8 && bin.charCodeAt(2) === 0xff)) throw bad('photo_not_jpeg');
  }
}

function findPlace(doc, placeId) {
  const place = doc.places.find((p) => p.id === placeId);
  if (!place) throw new MutationError(404, 'place_not_found');
  return place;
}

function slug(s) {
  return normalizeName(s).replace(/ /g, '-').slice(0, 40).replace(/-+$/, '') || 'place';
}

/** Finds an existing place that is the same bakery: same Google place ID, or same name within 50 m. */
export function findDuplicate(doc, candidate) {
  return doc.places.find((p) => {
    if (candidate.googlePlaceId && p.googlePlaceId === candidate.googlePlaceId) return true;
    if (typeof candidate.lat !== 'number' || typeof p.lat !== 'number') return false;
    return (
      normalizeName(p.name) === normalizeName(candidate.name) &&
      distanceMeters(p, candidate) <= DUPLICATE_RADIUS_M
    );
  });
}

function photoFiles(placeId, photo) {
  return [
    { path: photoPath(placeId), base64: photo.full },
    { path: thumbPath(placeId), base64: photo.thumb },
  ];
}

function deletePhotoFiles(place) {
  if (!place.photo) return [];
  return [
    { path: photoPath(place.id), base64: null },
    { path: thumbPath(place.id), base64: null },
  ];
}

/** Applies photo / removePhoto to the place and returns the file changes. */
function applyPhoto(place, { photo, removePhoto }, nowIso) {
  if (photo) {
    checkPhoto(photo);
    place.photo = photoPath(place.id);
    place.photoVersion = nowIso;
    return photoFiles(place.id, photo);
  }
  if (removePhoto) {
    const files = deletePhotoFiles(place);
    delete place.photo;
    delete place.photoVersion;
    return files;
  }
  return [];
}

function readPlaceFields(input, ctx, { partial }) {
  const out = {};
  const name = cleanText(input.name, LIMITS.name, 'invalid_name', { required: !partial });
  if (name !== undefined) out.name = name;
  if (input.nameSource !== undefined || !partial) {
    if (!['osm', 'inspector'].includes(input.nameSource)) throw bad('invalid_name_source');
    out.nameSource = input.nameSource;
  }
  if (input.googlePlaceId !== undefined) {
    if (typeof input.googlePlaceId !== 'string' || !/^[A-Za-z0-9_-]{10,300}$/.test(input.googlePlaceId)) throw bad('invalid_google_place_id');
    out.googlePlaceId = input.googlePlaceId;
  }
  for (const [k, max] of [['address', LIMITS.address], ['city', LIMITS.city]]) {
    if (input[k] !== undefined) out[k] = cleanText(input[k], max, `invalid_${k}`) ?? '';
  }
  const hasLat = input.lat !== undefined && input.lat !== null;
  const hasLng = input.lng !== undefined && input.lng !== null;
  if (hasLat !== hasLng) throw bad('invalid_coordinates');
  if (hasLat) {
    if (typeof input.lat !== 'number' || typeof input.lng !== 'number' || Math.abs(input.lat) > 90 || Math.abs(input.lng) > 180) {
      throw bad('invalid_coordinates');
    }
    out.lat = Math.round(input.lat * 1e6) / 1e6;
    out.lng = Math.round(input.lng * 1e6) / 1e6;
  }
  if (input.country !== undefined && input.country !== null && input.country !== '') {
    const c = String(input.country).toUpperCase();
    const continent = ctx.continentOf(c);
    if (!/^[A-Z]{2}$/.test(c) || !continent) throw bad('invalid_country');
    out.country = c;
    out.continent = continent;
  }
  return out;
}

function finishPlace(place) {
  place.draft = !(typeof place.lat === 'number' && place.country);
  if (!place.draft) delete place.draft;
  const problems = placeProblems(place);
  if (problems.length) throw bad('invalid_place', { problems });
}

function readInspection(input, ctx) {
  const grade = normalizeGrade(input.grade);
  if (!grade) throw bad('invalid_grade');
  const date = input.date;
  const timeZone = input.timeZone || undefined;
  checkDate(date, timeZone, ctx.now);
  const note = cleanText(input.note, LIMITS.note, 'invalid_note');
  const i = { number: 0, date, grade, inspectorId: ctx.inspectorId, createdAt: ctx.now.toISOString() };
  if (timeZone) i.timeZone = timeZone;
  if (note) i.note = note;
  return i;
}

function ensureInspector(doc, ctx) {
  doc.inspectors ||= {};
  if (ctx.inspector) doc.inspectors[ctx.inspectorId] = { name: ctx.inspector.name, title: ctx.inspector.title };
}

const number4 = (n) => String(n).padStart(4, '0');

/**
 * Files a verdict, for a new place (input.place.new) or an existing one (input.place.id).
 * Context: { inspectorId, inspector: {name,title}, now: Date, rand: () => string, continentOf }.
 */
export function fileInspection(doc0, input, ctx) {
  const doc = clone(doc0);
  ensureInspector(doc, ctx);
  const inspection = readInspection(input, ctx);
  inspection.number = maxInspectionNumber(doc) + 1;
  let place;
  let files = [];
  if (input.place && typeof input.place.id === 'string') {
    place = findPlace(doc, input.place.id);
    place.inspections = sortInspections([inspection, ...place.inspections]);
  } else if (input.place && input.place.new) {
    const fields = readPlaceFields(input.place.new, ctx, { partial: false });
    const dup = findDuplicate(doc, fields);
    if (dup) throw new MutationError(409, 'already_inspected', { placeId: dup.id });
    place = {
      id: `${slug(fields.name)}-${slug(fields.city || '')}-${ctx.rand()}`.replace(/--+/g, '-'),
      ...fields,
      inspections: [inspection],
    };
    if (place.address === undefined) place.address = '';
    if (place.city === undefined) place.city = '';
    doc.places.push(place);
  } else {
    throw bad('missing_place');
  }
  files = applyPhoto(place, input, ctx.now.toISOString());
  finishPlace(place);
  return {
    doc,
    files,
    placeId: place.id,
    number: inspection.number,
    message: `Inspection No. ${number4(inspection.number)}: ${place.name} (${displayGrade(inspection.grade)}) by ${ctx.inspectorId}`,
  };
}

/** Changes grade, note, date of one inspection; photo changes only on the current verdict. */
export function editInspection(doc0, placeId, number, input, ctx) {
  const doc = clone(doc0);
  ensureInspector(doc, ctx);
  const place = findPlace(doc, placeId);
  const idx = place.inspections.findIndex((i) => i.number === number);
  if (idx === -1) throw new MutationError(404, 'inspection_not_found');
  const old = place.inspections[idx];
  const fresh = readInspection({ grade: input.grade ?? old.grade, note: input.note === undefined ? old.note : input.note, date: input.date ?? old.date, timeZone: input.timeZone ?? old.timeZone }, ctx);
  const updated = { ...old, grade: fresh.grade, date: fresh.date, updatedAt: ctx.now.toISOString() };
  if (fresh.timeZone) updated.timeZone = fresh.timeZone;
  if (fresh.note) updated.note = fresh.note;
  else delete updated.note;
  place.inspections[idx] = updated;
  place.inspections = sortInspections(place.inspections);
  let files = [];
  if (input.photo || input.removePhoto) {
    if (idx !== 0) throw bad('photo_only_on_current_verdict');
    files = applyPhoto(place, input, ctx.now.toISOString());
  }
  if (input.place) Object.assign(place, readPlaceFields(input.place, ctx, { partial: true }));
  finishPlace(place);
  return {
    doc,
    files,
    placeId,
    number,
    message: `Edit inspection No. ${number4(number)}: ${place.name} (${displayGrade(updated.grade)}) by ${ctx.inspectorId}`,
  };
}

/** Changes place details: name, pin position, address. */
export function editPlace(doc0, placeId, input, ctx) {
  const doc = clone(doc0);
  ensureInspector(doc, ctx);
  const place = findPlace(doc, placeId);
  Object.assign(place, readPlaceFields(input, ctx, { partial: true }));
  finishPlace(place);
  return { doc, files: [], placeId, message: `Edit place: ${place.name} by ${ctx.inspectorId}` };
}

/** Removes one entry from the inspection history (never the current verdict). */
export function removeHistoryEntry(doc0, placeId, number, ctx) {
  const doc = clone(doc0);
  const place = findPlace(doc, placeId);
  const idx = place.inspections.findIndex((i) => i.number === number);
  if (idx === -1) throw new MutationError(404, 'inspection_not_found');
  if (idx === 0) throw bad('cannot_remove_current_verdict');
  place.inspections.splice(idx, 1);
  return { doc, files: [], placeId, message: `Remove inspection No. ${number4(number)} from history: ${place.name} by ${ctx.inspectorId}` };
}

/** Deletes a place with all its history and its photo. */
export function deletePlace(doc0, placeId, ctx) {
  const doc = clone(doc0);
  const place = findPlace(doc, placeId);
  doc.places = doc.places.filter((p) => p.id !== placeId);
  return { doc, files: deletePhotoFiles(place), message: `Delete place: ${place.name} by ${ctx.inspectorId}` };
}

/** Removes every place marked "demo": true. */
export function removeDemoEntries(doc0, ctx) {
  const doc = clone(doc0);
  const demo = doc.places.filter((p) => p.demo);
  doc.places = doc.places.filter((p) => !p.demo);
  return { doc, files: demo.flatMap(deletePhotoFiles), message: `Remove ${demo.length} demo entries by ${ctx.inspectorId}` };
}
