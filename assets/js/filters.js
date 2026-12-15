// Pure filtering, ranking and sorting. One filter state drives both the map and the rankings.
import { gradeValue, gradeGroup } from './shared/grades.js';

export const SORTS = ['best', 'worst', 'az', 'za'];

export function emptyFilters() {
  return { grades: [], continent: '', countries: [], city: '', year: '', month: '', photo: false, multi: false, inspector: '' };
}

const current = (p) => p.inspections[0];

/** The ranking: best current grade first, then most recent inspection. */
export function rankingCompare(a, b) {
  const d = gradeValue(current(a).grade) - gradeValue(current(b).grade);
  if (d !== 0) return d;
  if (current(a).date !== current(b).date) return current(a).date < current(b).date ? 1 : -1;
  return current(b).number - current(a).number;
}

/** Map of place id → rank number (1-based) across all given places. */
export function ranks(places) {
  const out = new Map();
  [...places].sort(rankingCompare).forEach((p, i) => out.set(p.id, i + 1));
  return out;
}

export function sortPlaces(places, sort, collator) {
  const list = [...places];
  if (sort === 'worst') {
    return list.sort((a, b) => {
      const d = gradeValue(current(b).grade) - gradeValue(current(a).grade);
      if (d !== 0) return d;
      return current(a).date < current(b).date ? 1 : current(a).date > current(b).date ? -1 : 0;
    });
  }
  if (sort === 'az') return list.sort((a, b) => collator.compare(a.name, b.name));
  if (sort === 'za') return list.sort((a, b) => collator.compare(b.name, a.name));
  return list.sort(rankingCompare);
}

function matchLocation(p, f) {
  if (f.continent && p.continent !== f.continent) return false;
  if (f.countries.length && !f.countries.includes(p.country)) return false;
  if (f.city && p.city !== f.city) return false;
  return true;
}

function matchDate(p, f) {
  const date = current(p).date;
  if (f.year && date.slice(0, 4) !== String(f.year)) return false;
  if (f.year && f.month && Number(date.slice(5, 7)) !== Number(f.month)) return false;
  return true;
}

export function matches(p, f) {
  if (f.grades.length && !f.grades.includes(gradeGroup(current(p).grade))) return false;
  if (!matchLocation(p, f)) return false;
  if (!matchDate(p, f)) return false;
  if (f.photo && !p.photo) return false;
  if (f.multi && p.inspections.length < 2) return false;
  if (f.inspector && current(p).inspectorId !== f.inspector) return false;
  return true;
}

export function applyFilters(places, f) {
  return places.filter((p) => matches(p, f));
}

/** Filters set in the panel (grade chips are separate and always visible). */
export function panelFilterCount(f) {
  let n = 0;
  if (f.continent) n++;
  n += f.countries.length;
  if (f.city) n++;
  if (f.year) n++;
  if (f.month) n++;
  if (f.photo) n++;
  if (f.multi) n++;
  if (f.inspector) n++;
  return n;
}

export function anyFilterActive(f) {
  return panelFilterCount(f) > 0 || f.grades.length > 0;
}

const uniq = (arr) => [...new Set(arr)];

/** Values that exist in the data, each level narrowed by the levels above it. */
export function facets(places, f) {
  const continents = uniq(places.map((p) => p.continent));
  const inContinent = places.filter((p) => !f.continent || p.continent === f.continent);
  const countries = uniq(inContinent.map((p) => p.country));
  const inCountry = inContinent.filter((p) => !f.countries.length || f.countries.includes(p.country));
  const cities = uniq(inCountry.map((p) => p.city).filter(Boolean));
  const years = uniq(places.map((p) => current(p).date.slice(0, 4))).sort().reverse();
  const months = f.year
    ? uniq(places.filter((p) => current(p).date.startsWith(`${f.year}-`)).map((p) => Number(current(p).date.slice(5, 7)))).sort((a, b) => a - b)
    : [];
  const inspectors = uniq(places.flatMap((p) => p.inspections.map((i) => i.inspectorId)));
  return { continents, countries, cities, years, months, inspectors };
}

/** Clears filter levels that no longer fit after a parent changed. */
export function cascade(places, f) {
  const next = { ...f };
  const fa = facets(places, next);
  next.countries = next.countries.filter((c) => fa.countries.includes(c));
  const fb = facets(places, next);
  if (next.city && !fb.cities.includes(next.city)) next.city = '';
  if (!next.year) next.month = '';
  return next;
}

export function stats(places) {
  return {
    count: places.length,
    countries: uniq(places.map((p) => p.country)).length,
    continents: uniq(places.map((p) => p.continent)).length,
  };
}
