// Pure filtering, ranking and sorting. One filter state drives both the map and the rankings.
import { gradeValue, gradeGroup } from './shared/grades.js';
import { sortInspections } from './shared/model.js';

export const SORTS = ['best', 'worst', 'newest', 'oldest', 'az', 'za'];

export function emptyFilters() {
  return { grades: [], continents: [], countries: [], cities: [], years: [], months: [], photo: false, multi: false, inspectors: [] };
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
  if (sort === 'newest' || sort === 'oldest') {
    const newestFirst = sortInspections(list.map((p) => ({ ...current(p), place: p }))).map((i) => i.place);
    return sort === 'newest' ? newestFirst : newestFirst.reverse();
  }
  if (sort === 'az') return list.sort((a, b) => collator.compare(a.name, b.name));
  if (sort === 'za') return list.sort((a, b) => collator.compare(b.name, a.name));
  return list.sort(rankingCompare);
}

/** Cities are told apart by country: "FR:Paris". */
export const cityKey = (p) => `${p.country}:${p.city}`;

/**
 * The regions that count, given every chosen continent, country and city: a choice gives way to the
 * choices inside it. Europe + Asia + France means France and all of Asia.
 */
export function activeRegions(places, f) {
  const continentOf = new Map(places.map((p) => [p.country, p.continent]));
  const cityCountries = f.cities.map((c) => c.slice(0, 2));
  const narrowed = new Set([...f.countries, ...cityCountries].map((c) => continentOf.get(c)));
  return {
    continents: f.continents.filter((c) => !narrowed.has(c)),
    countries: f.countries.filter((c) => !cityCountries.includes(c)),
    cities: f.cities,
  };
}

function inRegions(p, r) {
  if (!r.continents.length && !r.countries.length && !r.cities.length) return true;
  return r.continents.includes(p.continent) || r.countries.includes(p.country) || r.cities.includes(cityKey(p));
}

/** The month of the current verdict, "1" to "12". */
const monthOf = (p) => String(Number(current(p).date.slice(5, 7)));

function matchDate(p, f) {
  const date = current(p).date;
  if (f.years.length && !f.years.includes(date.slice(0, 4))) return false;
  if (f.months.length && !f.months.includes(monthOf(p))) return false;
  return true;
}

function matchesOther(p, f) {
  if (f.grades.length && !f.grades.includes(gradeGroup(current(p).grade))) return false;
  if (!matchDate(p, f)) return false;
  if (f.photo && !p.photo) return false;
  if (f.multi && p.inspections.length < 2) return false;
  if (f.inspectors.length && !f.inspectors.includes(current(p).inspectorId)) return false;
  return true;
}

export function applyFilters(places, f) {
  const regions = activeRegions(places, f);
  return places.filter((p) => inRegions(p, regions) && matchesOther(p, f));
}

/** Filters set in the panel (grade chips are separate and always visible). */
export function panelFilterCount(f) {
  let n = f.continents.length + f.countries.length + f.cities.length + f.years.length + f.months.length + f.inspectors.length;
  if (f.photo) n++;
  if (f.multi) n++;
  return n;
}

export function anyFilterActive(f) {
  return panelFilterCount(f) > 0 || f.grades.length > 0;
}

const uniq = (arr) => [...new Set(arr)];

/** Values that exist in the data, each level narrowed by the levels above it. */
export function facets(places, f) {
  const continents = uniq(places.map((p) => p.continent));
  const inContinent = places.filter((p) => !f.continents.length || f.continents.includes(p.continent));
  const countries = uniq(inContinent.map((p) => p.country));
  const regions = activeRegions(places, { ...f, cities: [] });
  const cities = uniq(places.filter((p) => p.city && inRegions(p, regions)).map(cityKey));
  const years = uniq(places.map((p) => current(p).date.slice(0, 4))).sort().reverse();
  const months = uniq(places.filter((p) => f.years.includes(current(p).date.slice(0, 4))).map(monthOf)).sort((a, b) => a - b);
  const inspectors = uniq(places.flatMap((p) => p.inspections.map((i) => i.inspectorId)));
  return { continents, countries, cities, years, months, inspectors };
}

/** Clears filter levels that no longer fit after a parent changed. */
export function cascade(places, f) {
  const next = { ...f };
  next.countries = next.countries.filter((c) => facets(places, next).countries.includes(c));
  next.cities = next.cities.filter((c) => facets(places, next).cities.includes(c));
  next.months = next.months.filter((m) => facets(places, next).months.includes(m));
  return next;
}

export function stats(places) {
  return {
    count: places.length,
    countries: uniq(places.map((p) => p.country)).length,
    continents: uniq(places.map((p) => p.continent)).length,
  };
}
