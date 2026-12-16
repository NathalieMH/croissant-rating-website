import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupPlaces, bunchSize, MAX_SHOWN, PIN_GAP } from '../../assets/js/clusters.js';

// On the equator, a world 512 * 2^zoom px wide: places a given number of pixels apart at zoom 10.
const deg = (px) => (px * 360) / (512 * 2 ** 10);
const at = (id, px, py = 0) => ({ id, lat: deg(py), lng: deg(px) });
const ids = (groups) => groups.map((g) => g.places.map((p) => p.id).join('')).sort();

test('pins stay separate until they are too close to tell apart', () => {
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', PIN_GAP + 1)], 10)), ['a', 'b']);
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', PIN_GAP - 1)], 10)), ['ab']);
});

test('between whole zoom levels, the distance on the screen counts', () => {
  const pair = [at('a', 0), at('b', PIN_GAP - 2)];
  assert.equal(groupPlaces(pair, 10).length, 1);
  assert.equal(groupPlaces(pair, 10.5).length, 2);
});

test('only the crowded places share a bunch', () => {
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', 8), at('c', 60), at('d', 100)], 10)), ['ab', 'c', 'd']);
});

test('a bunch of three or more stands at one of its places', () => {
  const places = [at('a', 0), at('b', 6), at('c', 13, 4)];
  const [g] = groupPlaces(places, 10);
  assert.ok(places.some((p) => p.lng === g.lng && p.lat === g.lat));
});

test('a bunch shows as many pins as fit, and neighbours do not cover each other', () => {
  const spot = (name, x) => Array.from({ length: 30 }, (_, i) => at(`${name}${i}`, x));
  assert.deepEqual(groupPlaces(spot('a', 0), 10).map((g) => g.shown), [MAX_SHOWN]);
  const near = groupPlaces([...spot('a', 0), ...spot('b', 60)], 10);
  assert.equal(near.length, 2);
  const [a, b] = near.map((g) => bunchSize(g.shown).w);
  assert.ok((a + b) / 2 <= 60 + 4);
  assert.ok(near.every((g) => g.shown >= 3 && g.shown < MAX_SHOWN));
});
