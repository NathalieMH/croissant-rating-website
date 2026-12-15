import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyFilters, cascade, emptyFilters, facets } from '../../assets/js/filters.js';

const place = (city, country, continent) => ({ city, country, continent, inspections: [{ grade: '2', date: '2026-01-01', inspectorId: 'a' }] });
const places = [place('Paris', 'FR', 'europe'), place('Lyon', 'FR', 'europe'), place('Berlin', 'DE', 'europe'), place('Tokyo', 'JP', 'asia'), place('Paris', 'US', 'north-america')];
const shown = (f) => applyFilters(places, { ...emptyFilters(), ...f }).map((p) => `${p.city} ${p.country}`);

test('several choices on one level add up', () => {
  assert.deepEqual(shown({ continents: ['asia', 'north-america'] }), ['Tokyo JP', 'Paris US']);
  assert.deepEqual(shown({ countries: ['FR', 'JP'] }), ['Paris FR', 'Lyon FR', 'Tokyo JP']);
  assert.deepEqual(shown({ cities: ['FR:Lyon', 'JP:Tokyo'] }), ['Lyon FR', 'Tokyo JP']);
});

test('a choice narrows only the region it lies in', () => {
  assert.deepEqual(shown({ continents: ['europe', 'asia'], countries: ['FR'] }), ['Paris FR', 'Lyon FR', 'Tokyo JP']);
  assert.deepEqual(shown({ countries: ['FR', 'DE'], cities: ['FR:Lyon'] }), ['Lyon FR', 'Berlin DE']);
  assert.deepEqual(shown({ continents: ['europe'], cities: ['FR:Lyon'] }), ['Lyon FR']);
});

test('cities with the same name in two countries stay apart', () => {
  assert.deepEqual(shown({ cities: ['US:Paris'] }), ['Paris US']);
});

test('each level offers what the levels above allow, and drops what no longer fits', () => {
  const f = { ...emptyFilters(), continents: ['europe'], countries: ['FR'], cities: ['FR:Lyon'] };
  assert.deepEqual(facets(places, f).countries, ['FR', 'DE']);
  assert.deepEqual(facets(places, f).cities, ['FR:Paris', 'FR:Lyon']);
  const moved = cascade(places, { ...f, continents: ['asia'] });
  assert.deepEqual([moved.countries, moved.cities], [[], []]);
});
