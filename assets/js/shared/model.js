// entries.json schema checks, shared by the site (on load) and the Worker (before every commit).
import { isGrade, gradeValue } from './grades.js';

export const LIMITS = {
  name: 120,
  address: 200,
  city: 100,
  note: 2000,
  inspectorId: 40,
};

export const CONTINENTS = ['europe', 'asia', 'africa', 'north-america', 'south-america', 'oceania', 'antarctica'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,80}$/;

export function isValidDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function isStr(v, max, { required = false } = {}) {
  if (v === undefined || v === null) return !required;
  return typeof v === 'string' && v.length <= max && (!required || v.trim().length > 0);
}

function isCoord(v, limit) {
  return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= limit;
}

/** Returns a list of problems with one inspection; empty when valid. */
export function inspectionProblems(i) {
  const p = [];
  if (!i || typeof i !== 'object') return ['not an object'];
  if (!Number.isInteger(i.number) || i.number < 1) p.push('number');
  if (!isValidDate(i.date)) p.push('date');
  if (i.timeZone !== undefined && !isValidTimeZone(i.timeZone)) p.push('timeZone');
  if (!isGrade(i.grade)) p.push('grade');
  if (!isStr(i.note, LIMITS.note)) p.push('note');
  if (!isStr(i.inspectorId, LIMITS.inspectorId, { required: true })) p.push('inspectorId');
  return p;
}

/** Returns a list of problems with one place; empty when valid. */
export function placeProblems(pl) {
  const p = [];
  if (!pl || typeof pl !== 'object') return ['not an object'];
  if (typeof pl.id !== 'string' || !ID_RE.test(pl.id)) p.push('id');
  if (!isStr(pl.name, LIMITS.name, { required: true })) p.push('name');
  if (!['osm', 'inspector'].includes(pl.nameSource)) p.push('nameSource');
  if (pl.googlePlaceId !== undefined && !(typeof pl.googlePlaceId === 'string' && /^[A-Za-z0-9_-]{10,300}$/.test(pl.googlePlaceId))) p.push('googlePlaceId');
  if (!isStr(pl.address, LIMITS.address)) p.push('address');
  if (!isStr(pl.city, LIMITS.city)) p.push('city');
  if (pl.draft) {
    if (pl.lat !== undefined && !isCoord(pl.lat, 90)) p.push('lat');
    if (pl.lng !== undefined && !isCoord(pl.lng, 180)) p.push('lng');
  } else {
    if (!isCoord(pl.lat, 90)) p.push('lat');
    if (!isCoord(pl.lng, 180)) p.push('lng');
    if (typeof pl.country !== 'string' || !/^[A-Z]{2}$/.test(pl.country)) p.push('country');
    if (!CONTINENTS.includes(pl.continent)) p.push('continent');
  }
  if (pl.photo !== undefined && pl.photo !== `photos/${pl.id}.jpg`) p.push('photo');
  if (!Array.isArray(pl.inspections) || pl.inspections.length === 0) {
    p.push('inspections');
  } else {
    pl.inspections.forEach((i, idx) => {
      const ip = inspectionProblems(i);
      if (ip.length) p.push(`inspections[${idx}]: ${ip.join(', ')}`);
    });
  }
  return p;
}

/**
 * Validates a whole document. Malformed places are dropped (with a warning) so one
 * bad entry never breaks the site. Inspections are sorted newest first.
 */
export function validateDoc(raw) {
  const warnings = [];
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.places)) {
    return { doc: { version: 1, inspectors: {}, places: [] }, warnings: ['entries.json has no places array'] };
  }
  const inspectors = {};
  for (const [id, v] of Object.entries(raw.inspectors || {})) {
    if (v && typeof v.name === 'string' && typeof v.title === 'string') inspectors[id] = { name: v.name, title: v.title };
    else warnings.push(`inspector ${id} skipped`);
  }
  const places = [];
  const seen = new Set();
  for (const pl of raw.places) {
    const problems = placeProblems(pl);
    if (!problems.length && seen.has(pl.id)) problems.push('duplicate id');
    if (problems.length) {
      warnings.push(`place ${pl && pl.id} skipped: ${problems.join('; ')}`);
      continue;
    }
    seen.add(pl.id);
    places.push({ ...pl, inspections: sortInspections(pl.inspections) });
  }
  return { doc: { version: 1, inspectors, places }, warnings };
}

/** Newest first: by date, then by running number. */
export function sortInspections(list) {
  return [...list].sort((a, b) => (a.date === b.date ? b.number - a.number : a.date < b.date ? 1 : -1));
}

export function currentVerdict(place) {
  return place.inspections[0];
}

export function currentValue(place) {
  return gradeValue(place.inspections[0].grade);
}

export function maxInspectionNumber(doc) {
  let max = 0;
  for (const pl of doc.places) for (const i of pl.inspections) max = Math.max(max, i.number);
  return max;
}
