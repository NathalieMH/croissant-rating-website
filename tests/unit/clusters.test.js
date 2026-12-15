import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupPlaces, PIN_GAP } from '../../assets/js/clusters.js';

// On the equator, a world 512 * 2^zoom px wide: places a given number of pixels apart at zoom 10.
const at = (id, px) => ({ id, lat: 0, lng: (px * 360) / (512 * 2 ** 10) });
const ids = (groups) => groups.map((g) => g.map((p) => p.id).join('')).sort();

test('pins stay separate until they are too close to tell apart', () => {
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', PIN_GAP + 1)], 10)), ['a', 'b']);
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', PIN_GAP - 1)], 10)), ['ab']);
});

test('between whole zoom levels, the distance on the screen counts', () => {
  const pair = [at('a', 0), at('b', PIN_GAP - 2)];
  assert.equal(groupPlaces(pair, 10).length, 1);
  assert.equal(groupPlaces(pair, 10.5).length, 2);
});

test('only the crowded places share a circle', () => {
  assert.deepEqual(ids(groupPlaces([at('a', 0), at('b', 8), at('c', 60), at('d', 100)], 10)), ['ab', 'c', 'd']);
});
