// The single filter/sort state shared by the map and the rankings, mirrored in the URL hash.
import { emptyFilters, SORTS } from './filters.js';

let filters = emptyFilters();
let sort = 'best';
const listeners = new Set();

export function getFilters() {
  return filters;
}
export function getSort() {
  return sort;
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Parses "#/route/a/b?x=1" into { route: ['route','a','b'], params }. */
export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const route = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { route: route.length ? route : ['map'], params: new URLSearchParams(query) };
}

export function filtersFromParams(params) {
  const f = emptyFilters();
  const grades = (params.get('g') || '').split(',').map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 6);
  f.grades = [...new Set(grades)].sort();
  f.continents = [...new Set((params.get('continent') || '').split(',').filter(Boolean))];
  f.countries = [...new Set((params.get('country') || '').toUpperCase().split(',').filter((c) => /^[A-Z]{2}$/.test(c)))];
  f.cities = [...new Set(params.getAll('city').filter((c) => /^[A-Z]{2}:./.test(c)))];
  f.years = [...new Set((params.get('year') || '').split(',').filter((y) => /^\d{4}$/.test(y)))];
  f.months = f.years.length ? [...new Set((params.get('month') || '').split(',').filter((m) => /^([1-9]|1[0-2])$/.test(m)))] : [];
  f.photo = params.get('photo') === '1';
  f.multi = params.get('multi') === '1';
  f.inspectors = [...new Set((params.get('inspector') || '').split(',').filter(Boolean))];
  return f;
}

export function queryString(f = filters, s = sort) {
  const p = new URLSearchParams();
  if (f.grades.length) p.set('g', f.grades.join(','));
  if (f.continents.length) p.set('continent', f.continents.join(','));
  if (f.countries.length) p.set('country', f.countries.join(','));
  for (const c of f.cities) p.append('city', c);
  if (f.years.length) p.set('year', f.years.join(','));
  if (f.months.length) p.set('month', f.months.join(','));
  if (f.inspectors.length) p.set('inspector', f.inspectors.join(','));
  if (f.photo) p.set('photo', '1');
  if (f.multi) p.set('multi', '1');
  if (s !== 'best') p.set('sort', s);
  const q = p.toString();
  return q ? `?${q}` : '';
}

/** Adopts the state from the URL (on load and on every list/map navigation). */
export function readFromUrl(params) {
  filters = filtersFromParams(params);
  sort = SORTS.includes(params.get('sort')) ? params.get('sort') : 'best';
}

function write(view) {
  const target = `#/${view}${queryString()}`;
  if (location.hash !== target) history.replaceState(null, '', target + '');
}

/** Sets new filters, updates the URL of the current list view and notifies listeners. */
export function setFilters(next, view) {
  filters = { ...filters, ...next };
  write(view);
  listeners.forEach((fn) => fn({ filtersChanged: true }));
}

export function setSort(next, view) {
  sort = next;
  write(view);
  listeners.forEach((fn) => fn({ filtersChanged: false }));
}
