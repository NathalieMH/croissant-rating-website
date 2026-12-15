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
  f.year = /^\d{4}$/.test(params.get('year') || '') ? params.get('year') : '';
  const m = Number(params.get('month'));
  f.month = f.year && m >= 1 && m <= 12 ? String(m) : '';
  f.photo = params.get('photo') === '1';
  f.multi = params.get('multi') === '1';
  f.inspector = params.get('inspector') || '';
  return f;
}

export function queryString(f = filters, s = sort) {
  const p = new URLSearchParams();
  if (f.grades.length) p.set('g', f.grades.join(','));
  if (f.continents.length) p.set('continent', f.continents.join(','));
  if (f.countries.length) p.set('country', f.countries.join(','));
  for (const c of f.cities) p.append('city', c);
  for (const k of ['year', 'month', 'inspector']) if (f[k]) p.set(k, f[k]);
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
