import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  fileInspection, editInspection, editPlace, removeHistoryEntry, deletePlace, removeDemoEntries, MutationError, todayIn,
} from '../../assets/js/shared/mutations.js';
import { validateDoc } from '../../assets/js/shared/model.js';

const continents = JSON.parse(readFileSync(new URL('../../data/continents.json', import.meta.url)));
const base = validateDoc(JSON.parse(readFileSync(new URL('../../data/entries.json', import.meta.url)))).doc;
const ctx = {
  inspectorId: 'alexander',
  inspector: { name: 'Alexander Hager', title: 'Chief Croissant Inspector' },
  now: new Date('2026-12-14T10:00:00Z'),
  rand: () => 'ab12',
  continentOf: (c) => continents[c],
};
const jpeg = (n) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(n)]).toString('base64');
const photo = { full: jpeg(1000), thumb: jpeg(100) };
const newPlace = { name: 'Kōji Bakery', nameSource: 'osm', googlePlaceId: 'ChIJabcdefghijk', address: '2-14-5 Jingumae', city: 'Tokyo', country: 'jp', lat: 35.669, lng: 139.707 };

test('filing a new place assigns the next global number and derives the continent', () => {
  const r = fileInspection(base, { place: { new: newPlace }, grade: '1+', date: '2026-12-14', timeZone: 'Asia/Tokyo' }, ctx);
  const p = r.doc.places.find((x) => x.id === r.placeId);
  assert.equal(r.number, 5);
  assert.equal(p.continent, 'asia');
  assert.equal(p.country, 'JP');
  assert.equal(r.message, 'Inspection No. 0005: Kōji Bakery (1+) by alexander');
  assert.deepEqual(r.files, []);
  assert.equal(validateDoc(r.doc).warnings.length, 0);
});

test('the same Google place ID is refused as a duplicate', () => {
  const r = fileInspection(base, { place: { new: newPlace }, grade: '1', date: '2026-12-14' }, ctx);
  assert.throws(() => fileInspection(r.doc, { place: { new: newPlace }, grade: '2', date: '2026-12-14' }, ctx),
    (e) => e instanceof MutationError && e.status === 409 && e.extra.placeId === r.placeId);
});

test('the same name within 50 m without a place ID is a duplicate', () => {
  const p = base.places[0];
  const near = { name: 'boulangerie exemple (demo)', nameSource: 'inspector', city: 'Paris', country: 'FR', lat: p.lat + 0.0002, lng: p.lng };
  assert.throws(() => fileInspection(base, { place: { new: near }, grade: '2', date: '2026-12-14' }, ctx), (e) => e.code === 'already_inspected');
});

test('an updated verdict becomes current and the old one moves to history', () => {
  const id = base.places[1].id;
  const r = fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', note: 'Better.' }, ctx);
  const p = r.doc.places.find((x) => x.id === id);
  assert.equal(p.inspections[0].grade, '1');
  assert.equal(p.inspections[1].grade, '2-');
});

test('rejects bad grades, future dates and oversized notes', () => {
  const id = base.places[0].id;
  assert.throws(() => fileInspection(base, { place: { id }, grade: '0', date: '2026-12-14' }, ctx), /invalid_grade/);
  assert.throws(() => fileInspection(base, { place: { id }, grade: '1', date: '2026-12-16' }, ctx), /future_date/);
  assert.throws(() => fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', note: 'x'.repeat(2001) }, ctx), /invalid_note/);
});

test('date limit follows the phone time zone', () => {
  const late = { ...ctx, now: new Date('2026-12-14T15:30:00Z') };
  assert.equal(todayIn('Asia/Tokyo', late.now), '2026-12-15');
  assert.doesNotThrow(() => fileInspection(base, { place: { id: base.places[0].id }, grade: '1', date: '2026-12-15', timeZone: 'Asia/Tokyo' }, late));
  assert.throws(() => fileInspection(base, { place: { id: base.places[0].id }, grade: '1', date: '2026-12-15', timeZone: 'Europe/Berlin' }, late), /future_date/);
});

test('a photo writes the image and its thumbnail; replacing overwrites the same paths', () => {
  const id = base.places[0].id;
  const r1 = fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', photo }, ctx);
  assert.deepEqual(r1.files.map((f) => f.path), [`photos/${id}.jpg`, `photos/${id}-thumb.jpg`]);
  const r2 = fileInspection(r1.doc, { place: { id }, grade: '1+', date: '2026-12-14', photo }, ctx);
  assert.deepEqual(r2.files.map((f) => f.path), [`photos/${id}.jpg`, `photos/${id}-thumb.jpg`]);
  const r3 = editInspection(r2.doc, id, r2.number, { removePhoto: true }, ctx);
  assert.deepEqual(r3.files, [{ path: `photos/${id}.jpg`, base64: null }, { path: `photos/${id}-thumb.jpg`, base64: null }]);
  assert.equal(r3.doc.places.find((p) => p.id === id).photo, undefined);
});

test('non-JPEG and oversized photos are refused', () => {
  const id = base.places[0].id;
  const png = { full: Buffer.from('\x89PNG....').toString('base64'), thumb: photo.thumb };
  assert.throws(() => fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', photo: png }, ctx), /photo_not_jpeg/);
  assert.throws(() => fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', photo: { full: jpeg(1_600_000), thumb: photo.thumb } }, ctx), /photo_too_large/);
});

test('history entries can be removed, the current verdict cannot', () => {
  const p = base.places[0];
  const r = removeHistoryEntry(base, p.id, 1, ctx);
  assert.equal(r.doc.places[0].inspections.length, 1);
  assert.throws(() => removeHistoryEntry(base, p.id, 3, ctx), /cannot_remove_current_verdict/);
});

test('deleting a place with a photo deletes both image files', () => {
  const id = base.places[0].id;
  const withPhoto = fileInspection(base, { place: { id }, grade: '1', date: '2026-12-14', photo }, ctx).doc;
  const r = deletePlace(withPhoto, id, ctx);
  assert.equal(r.doc.places.length, 2);
  assert.deepEqual(r.files.map((f) => f.base64), [null, null]);
});

test('a place without coordinates is a draft until the pin is placed', () => {
  const r = fileInspection(base, { place: { new: { name: 'Offline Bakery', nameSource: 'inspector' } }, grade: '3', date: '2026-12-14' }, ctx);
  const p = r.doc.places.find((x) => x.id === r.placeId);
  assert.equal(p.draft, true);
  const r2 = editPlace(r.doc, p.id, { lat: 52.5, lng: 13.4, country: 'DE', city: 'Berlin', address: 'Unter den Linden 1' }, ctx);
  const p2 = r2.doc.places.find((x) => x.id === p.id);
  assert.equal(p2.draft, undefined);
  assert.equal(p2.continent, 'europe');
});

test('removing demo entries removes exactly the demo places', () => {
  const r = fileInspection(base, { place: { new: newPlace }, grade: '1+', date: '2026-12-14' }, ctx);
  const r2 = removeDemoEntries(r.doc, ctx);
  assert.deepEqual(r2.doc.places.map((p) => p.name), ['Kōji Bakery']);
});

test('new inspectors are added to the public inspectors block', () => {
  const c2 = { ...ctx, inspectorId: 'marie', inspector: { name: 'Marie Hager', title: 'Deputy Croissant Inspector' } };
  const r = fileInspection(base, { place: { id: base.places[0].id }, grade: '2', date: '2026-12-14' }, c2);
  assert.deepEqual(r.doc.inspectors.marie, { name: 'Marie Hager', title: 'Deputy Croissant Inspector' });
  assert.equal(r.doc.places[0].inspections[0].inspectorId, 'marie');
});
