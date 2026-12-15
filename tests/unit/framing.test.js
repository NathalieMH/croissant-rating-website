import { test } from 'node:test';
import assert from 'node:assert/strict';
import { datelineShift, frameBounds, displayLng } from '../../assets/js/framing.js';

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
