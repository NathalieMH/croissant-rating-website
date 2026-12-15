import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateDoc } from '../../assets/js/shared/model.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const entries = read('../fixtures/entries.json');

test('shipped entries.json is valid', () => {
  const shipped = read('../../data/entries.json');
  const { doc, warnings } = validateDoc(shipped);
  assert.deepEqual(warnings, []);
  assert.equal(doc.places.length, shipped.places.length);
});

test('a malformed place is skipped with a warning, the rest survive', () => {
  const raw = structuredClone(entries);
  raw.places[1].inspections[0].grade = '0';
  raw.places.push({ id: 'Bad ID' });
  const { doc, warnings } = validateDoc(raw);
  assert.equal(doc.places.length, 2);
  assert.equal(warnings.length, 2);
});

test('garbage input yields an empty document', () => {
  assert.deepEqual(validateDoc(null).doc.places, []);
  assert.deepEqual(validateDoc({ places: 'x' }).doc.places, []);
});

test('inspections are sorted newest first', () => {
  const raw = structuredClone(entries);
  raw.places[0].inspections.reverse();
  const { doc } = validateDoc(raw);
  assert.equal(doc.places[0].inspections[0].date, '2026-11-03');
});
