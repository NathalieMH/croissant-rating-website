import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { datelineShift, frameBounds, displayLng, regionFrame } from '../../assets/js/framing.js';
import { emptyFilters } from '../../assets/js/filters.js';

const tokyo = { lat: 35.66, lng: 139.7 };
const sf = { lat: 37.77, lng: -122.42 };
const paris = { lat: 48.86, lng: 2.34 };
const lyon = { lat: 45.76, lng: 4.84 };

test('Japan and the US are framed across the Pacific', () => {
  assert.equal(datelineShift([tokyo, sf]), 360);
  const [[, w], [, e]] = frameBounds([tokyo, sf]);
  assert.ok(e - w < 180, `span ${e - w} should be narrower than half the world`);
  assert.ok(w < 139.7 && e > 237.58);
  assert.ok(Math.abs(displayLng(sf.lng, 360) - 237.58) < 1e-9);
});

test('Paris and Lyon are not shifted and both fit with a buffer', () => {
  assert.equal(datelineShift([paris, lyon]), 0);
  const [[s, w], [n, e]] = frameBounds([paris, lyon]);
  assert.ok(s < lyon.lat && n > paris.lat && w < paris.lng && e > lyon.lng);
  const latPad = (paris.lat - lyon.lat) * 0.2;
  assert.ok(Math.abs(lyon.lat - s - latPad) < 1e-9, 'bounds grow by 20% on each side');
});

test('a single place gets a minimum framing of a few city blocks', () => {
  const [[s, w], [n, e]] = frameBounds([paris]);
  assert.ok(n - s > 0.008, 'at least ~900 m tall');
  assert.ok(e - w > 0.008);
  assert.ok(n - s < 0.02, 'but still a city-block view');
});

test('no points: no frame', () => {
  assert.equal(frameBounds([]), null);
});

const bounds = { FR: [-4.76, 41.38, 9.56, 51.1], PL: [14.13, 49.02, 24.11, 54.84] };
const places = [{ lat: 48.86, lng: 2.34, city: 'Paris', country: 'FR' }, { lat: 35.66, lng: 139.7, city: 'Tokyo', country: 'JP' }];

test('a country filter frames the whole country, not just its places', () => {
  const [[s, w], [n, e]] = regionFrame({ continents: [], countries: ['FR'], cities: [] }, places, bounds);
  assert.ok(w < -4.76 && e > 9.56 && s < 41.38 && n > 51.1);
  assert.ok(e - w < 20, 'but not much more than France');
});

test('a continent filter frames the continent even with no places in it', () => {
  const [[s, w], [n, e]] = regionFrame({ continents: ['africa'], countries: [], cities: [] }, places, bounds);
  assert.ok(w < -17 && e > 51 && s < -34 && n > 37);
});

test('a city filter frames the whole city around its places', () => {
  const [[s], [n]] = regionFrame({ continents: [], countries: ['FR'], cities: ['FR:Paris'] }, places, bounds);
  assert.ok(n - s > 0.08, 'several kilometres, not one street');
});

test('without a place filter, every place is framed', () => {
  const [[, w], [, e]] = regionFrame({ continents: [], countries: [], cities: [] }, places, bounds);
  assert.ok(w < 2.34 && e > 139.7);
});

test('two countries frame both and everything between them', () => {
  const [[s, w], [n, e]] = regionFrame({ continents: [], countries: ['FR', 'PL'], cities: [] }, places, bounds);
  assert.ok(w < -4.76 && e > 24.11 && s < 41.38 && n > 54.84);
});

test('regions on both sides of the date line are framed across the Pacific', () => {
  const [[, w], [, e]] = regionFrame({ continents: ['oceania'], countries: ['US'], cities: [] }, places, { US: [-168, 24.5, -67, 71.4] });
  assert.ok(w > 100 && e < 310);
});

test('filtering by Australia frames the mainland and Tasmania', () => {
  const countryBounds = JSON.parse(readFileSync('data/country-bounds.json', 'utf8'));
  const place = { country: 'AU', continent: 'oceania', city: 'Melbourne', lat: -37.81, lng: 144.96 };
  const [[s, w], [n, e]] = regionFrame({ ...emptyFilters(), countries: ['AU'] }, [place], countryBounds);
  for (const [lat, lng] of [[-31.95, 115.86], [-42.88, 147.33], [-12.46, 130.84], [-27.47, 153.03]]) {
    assert.ok(s < lat && lat < n && w < lng && lng < e);
  }
});
