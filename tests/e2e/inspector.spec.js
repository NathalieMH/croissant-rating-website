// Full inspector flows against the local Worker, a mocked GitHub and stubbed OpenStreetMap search.
import { test, expect } from '@playwright/test';
import { VIEWPORTS, MOCK, invites, mockState, resetMock, useConfig, stubSite, stubOsm, photonFeature, addAuthenticator, screenshot, watchErrors, asNewClient } from './helpers.js';

const GPS = { latitude: 35.6696, longitude: 139.7072 }; // standing in Kōji Bakery
const PHOTO = 'tests/fixtures/croissant-with-gps.jpg';
const W = 'http://localhost:8787';

function osm(url) {
  if (url.pathname.startsWith('/reverse')) return [photonFeature('Boulangerie Nearby', 35.6697, 139.7075), photonFeature('Kōji Bakery', 35.6694, 139.707)];
  const q = (url.searchParams.get('q') || '').toLowerCase();
  if (q.startsWith('kōji') || q.startsWith('koji')) return [photonFeature('Kōji Bakery', 35.6694, 139.707), photonFeature('Kōji Bakery Ginza', 35.6717, 139.765)];
  return [];
}

async function fileBytes(path) {
  const res = await fetch(`${MOCK}/__file/${path}`);
  return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
}

function jpegSize(buf) {
  for (let i = 2; i < buf.length;) {
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc2) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  return null;
}

test.describe.serial('inspector', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US', geolocation: GPS, permissions: ['geolocation'], bypassCSP: true, deviceScaleFactor: 2 });
  let page;
  let auth;
  let recoveryCode;
  let placeId;

  test.beforeAll(async ({ browser }) => {
    await resetMock();
    const ctx = await browser.newContext({ viewport: VIEWPORTS.iphone, locale: 'en-US', geolocation: GPS, permissions: ['geolocation'], bypassCSP: true, deviceScaleFactor: 2 });
    page = await ctx.newPage();
    await useConfig(page);
    await stubSite(page);
    await stubOsm(page, { photon: osm });
    auth = await addAuthenticator(page);
  });
  test.beforeEach(async () => asNewClient(page));
  test.afterAll(async () => page.context().close());

  test('enrolls with the invite link, shows the recovery code once, and signs in', async () => {
    await page.goto(`/?lang=de#/enroll/${invites().on}`);
    await expect(page.locator('h1')).toHaveText('Willkommen, Inspektor Alexander Hager!');
    await expect(page.getByTestId('welcome')).toContainText('nur Ihnen zu');
    await screenshot(page, 'iphone-enroll-de');
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('h1')).toHaveText('Welcome, Inspector Alexander Hager!');
    await screenshot(page, 'iphone-enroll-en');
    await page.getByTestId('enroll').click();
    recoveryCode = await page.getByTestId('recovery-code').textContent();
    expect(recoveryCode).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
    await screenshot(page, 'iphone-recovery-code-en');
    await page.getByTestId('recovery-done').click();
    await expect(page.getByTestId('log-button')).toBeVisible();
    await expect(page.getByTestId('inspector-access')).toHaveText('Alexander Hager · Account');
  });

  test('an invite link works only once', async () => {
    const res = await page.evaluate(async ([w, token]) => (await fetch(`${w}/auth/enroll/options`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: token }) })).json(), [W, invites().on]);
    expect(res.error).toBe('invalid_invite');
    await page.goto(`/#/enroll/${invites().on}`);
    await expect(page.getByTestId('invite-invalid')).toBeVisible();
    await page.goto('/#/map');
  });

  test('logs a new bakery: OpenStreetMap search, GPS position, photo without EXIF', async () => {
    const errs = watchErrors(page);
    await page.getByTestId('log-button').click();
    await expect(page.locator('.log-head h1')).toHaveText('Log an inspection');
    const sugs = page.getByTestId('suggestion');
    // Before he types: what is around him.
    await expect(page.locator('.search-state')).toHaveText('Bakeries near you');
    await expect(page.getByTestId('location-state')).toHaveText('Searching near you');
    await expect(sugs.first()).toContainText('Kōji Bakery');
    await expect(sugs.nth(1)).toContainText('Boulangerie Nearby');
    await screenshot(page, 'iphone-log-nearby-en');
    await page.getByTestId('bakery-search').fill('Kōji');
    await expect(sugs.nth(1)).toContainText('Ginza');
    await expect(sugs.first()).toContainText('Kōji Bakery');
    await expect(sugs.first()).toContainText(/\d+ m/);
    await expect(sugs.first()).toContainText('Nearby');
    await expect(sugs.nth(1)).toContainText('km');
    await expect(page.locator('.attribution')).toContainText('OpenStreetMap');
    await screenshot(page, 'iphone-log-search-en');
    await sugs.first().click();
    const card = page.getByTestId('confirm-card');
    await expect(card.getByTestId('place-name')).toHaveValue('Kōji Bakery');
    await expect(card).toContainText('Name (from OpenStreetMap · editable)');
    await expect(card.getByTestId('distance')).toHaveText(/^You are \d+ m away$/);
    // No OpenStreetMap map on the logging screen.
    await expect(page.locator('.maplibregl-map')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Grade 1+, excellent plus' }).click();
    await page.getByTestId('note').fill('Shatters like a dropped chandelier.');
    await page.getByTestId('photo-input').setInputFiles(PHOTO);
    await expect(page.getByTestId('photo-preview')).toBeVisible();
    await expect(page.getByTestId('change-date')).toBeVisible();
    await expect(page.locator('.log-date')).toContainText('Today,');
    await screenshot(page, 'iphone-log-verdict-en');
    await page.getByTestId('file-verdict').click();
    await expect(page.getByTestId('filed')).toHaveText('Verdict issued.');
    await expect(page).toHaveURL(/#\/place\//);
    await expect(page.locator('h1')).toHaveText('Kōji Bakery');
    placeId = decodeURIComponent(page.url().split('#/place/')[1]);

    const state = await mockState();
    const place = state.entries.places.find((p) => p.id === placeId);
    expect(place.nameSource).toBe('osm');
    // The bakery's own position and address, not those of the inspector standing nearby.
    expect([place.lat, place.lng]).toEqual([35.6694, 139.707]);
    expect(place.address).toBe('Omotesando 1');
    expect(place.country).toBe('JP');
    expect(place.continent).toBe('asia');
    expect(Object.keys(place).sort()).toEqual(['address', 'city', 'continent', 'country', 'id', 'inspections', 'lat', 'lng', 'name', 'nameSource', 'photo', 'photoVersion']);
    expect(place.inspections[0]).toMatchObject({ number: 5, grade: '1+', inspectorId: 'alexander', timeZone: expect.any(String) });
    const commit = state.log.at(-1);
    expect(commit.message).toBe('Inspection No. 0005: Kōji Bakery (1+) by alexander');
    expect(commit.added.sort()).toEqual([`photos/${placeId}-thumb.jpg`, `photos/${placeId}.jpg`]);
    expect(commit.changed).toEqual(['data/entries.json']);

    const full = await fileBytes(`photos/${placeId}.jpg`);
    const thumb = await fileBytes(`photos/${placeId}-thumb.jpg`);
    expect(full.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(full.includes(Buffer.from('Exif'))).toBe(false);
    expect(full.includes(Buffer.from('TestCam'))).toBe(false);
    expect(thumb.includes(Buffer.from('Exif'))).toBe(false);
    expect(jpegSize(full)).toEqual({ w: 1600, h: 1067 });
    expect(Math.max(...Object.values(jpegSize(thumb)))).toBe(400);
    await screenshot(page, 'iphone-inspection-new-en');
    errs.check();
  });

  test('re-logging the same bakery offers an updated verdict and keeps the old one in history', async () => {
    await page.goto('/#/map');
    await page.getByTestId('log-button').click();
    await page.getByTestId('bakery-search').fill('Kōji');
    await page.getByTestId('suggestion').first().click();
    const box = page.getByTestId('reinspect');
    await expect(box.locator('h2')).toHaveText('Kōji Bakery has already been inspected.');
    await expect(box).toContainText('Current verdict: 1+ (');
    await expect(box).toContainText('Your previous verdict will be kept in the inspection history.');
    await screenshot(page, 'iphone-reinspect-en');
    // Nothing else can be used until he answers.
    const grade = page.locator('.grade-btn').first();
    await expect(page.getByTestId('log-verdict')).toHaveAttribute('inert', '');
    await grade.click({ force: true });
    await expect(page.locator('.grade-btn.on')).toHaveCount(0);
    await box.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('log-verdict')).not.toHaveAttribute('inert', '');
    await page.getByTestId('suggestion').first().click();
    await page.getByTestId('file-updated').click();
    await expect(page.locator('.log-head h1')).toHaveText('Kōji Bakery');
    await page.getByRole('radio', { name: 'Grade 1, excellent' }).click();
    await page.getByTestId('file-verdict').click();
    await expect(page).toHaveURL(new RegExp(`#/place/${placeId}`));
    await expect(page.locator('.verdict-grade')).toHaveText('1');
    await expect(page.getByTestId('history-row')).toHaveCount(1);
    await expect(page.locator('.history-grade')).toHaveText('1+');
    const place = (await mockState()).entries.places.find((p) => p.id === placeId);
    expect(place.inspections.map((i) => i.grade)).toEqual(['1', '1+']);
    expect(place.photo).toBe(`photos/${placeId}.jpg`);
    // Viewers' Google Maps link searches for the place by name and address.
    const href = new URL(await page.getByTestId('gmaps').getAttribute('href'));
    expect(href.searchParams.get('query')).toContain('Kōji Bakery');
  });

  test('a filed pin can be moved', async () => {
    await page.goto(`/#/place/${placeId}`);
    const before = (await mockState()).entries.places.find((p) => p.id === placeId);
    await page.getByTestId('move-pin').click();
    await expect(page.getByTestId('pin-map').locator('.map-dot')).toBeVisible();
    const box = await page.getByTestId('pin-map').boundingBox();
    await page.mouse.click(box.x + box.width / 2 + 60, box.y + box.height / 2);
    await page.getByRole('button', { name: 'Save position' }).click();
    await expect(page.getByTestId('pin-map')).toHaveCount(0);
    const after = (await mockState()).entries.places.find((p) => p.id === placeId);
    expect(after.lng).toBeGreaterThan(before.lng);
    expect(after.inspections).toEqual(before.inspections);
  });

  test('editing replaces the photo in place: one commit, same files, nothing orphaned', async () => {
    await page.getByTestId('edit-verdict').click();
    await expect(page.locator('.log-head h1')).toHaveText('Edit verdict');
    await expect(page.getByRole('radio', { name: 'Grade 1, excellent' })).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('radio', { name: 'Grade 2+, good plus' }).click();
    await page.getByTestId('photo-input').setInputFiles(PHOTO);
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('.verdict-grade')).toHaveText('2+');
    const state = await mockState();
    const commit = state.log.at(-1);
    expect(commit.message).toMatch(/^Edit inspection No\. 0006: Kōji Bakery \(2\+\) by alexander$/);
    expect(commit.added).toEqual([]);
    expect(commit.removed).toEqual([]);
    expect(state.files.filter((f) => f.startsWith('photos/'))).toEqual([`photos/${placeId}.jpg`, `photos/${placeId}-thumb.jpg`]);
  });

  test('removing a history entry warns that it cannot be undone', async () => {
    await page.getByTestId('remove-history').click();
    const dlg = page.locator('dialog.dialog');
    await expect(dlg).toContainText(/Are you sure you want to delete verdict No\. 0005 from .+ with grade .+\? This can’t be undone\./);
    await expect(dlg).toContainText('Remarks: “Shatters like a dropped chandelier.”');
    await expect(dlg.locator('.btn-destructive')).toHaveCSS('background-color', 'rgb(179, 38, 30)');
    await screenshot(page, 'iphone-remove-history-en');
    await dlg.locator('.btn-destructive').click();
    await expect(page.getByTestId('history-row')).toHaveCount(0);
    expect((await mockState()).log.at(-1).message).toBe('Remove inspection No. 0005 from history: Kōji Bakery by alexander');
  });

  test('not in OpenStreetMap: he enters the name himself, and his own position is never saved', async () => {
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Pan Ya Hidden');
    await expect(page.locator('.search-state')).toHaveText('No bakery found. Try another spelling.');
    await page.getByTestId('not-listed').click();
    const card = page.getByTestId('confirm-card');
    await expect(card.getByTestId('place-name')).toHaveValue('Pan Ya Hidden');
    await expect(card).toContainText('You place the pin on the map afterwards.');
    await screenshot(page, 'iphone-log-not-listed-en');
    await page.getByRole('radio', { name: 'Grade 3, satisfactory' }).click();
    await card.getByTestId('place-name').fill('');
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('.form-status')).toHaveText('Please enter the name.');
    await card.getByTestId('place-name').fill('Pan Ya Hidden');
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('h1')).toHaveText('Pan Ya Hidden');
    const id = decodeURIComponent(page.url().split('#/place/')[1]);
    const place = (await mockState()).entries.places.find((p) => p.id === id);
    expect(place).toMatchObject({ nameSource: 'inspector', draft: true });
    expect([place.lat, place.lng, place.address]).toEqual([undefined, undefined, '']);
  });

  test('without a position it is filed as a draft, and the pin is placed later on the map', async () => {
    // The phone has no position (location off, or no fix indoors).
    await page.addInitScript(() => {
      if (localStorage.getItem('test.noGps')) navigator.geolocation.getCurrentPosition = (ok, fail) => fail({ code: 2, message: 'unavailable' });
    });
    await page.evaluate(() => localStorage.setItem('test.noGps', '1'));
    await page.goto('/#/map');
    await page.reload();
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Bäckerei Ohne Ort');
    await page.getByTestId('not-listed').click();
    await expect(page.getByTestId('confirm-card')).toContainText('You place the pin on the map afterwards.');
    await page.getByRole('radio', { name: 'Grade 3, satisfactory' }).click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('h1')).toHaveText('Bäckerei Ohne Ort');
    await expect(page.locator('.tag-quiet')).toHaveText('Pin not yet placed');
    const id = decodeURIComponent(page.url().split('#/place/')[1]);
    let place = (await mockState()).entries.places.find((p) => p.id === id);
    expect(place).toMatchObject({ nameSource: 'inspector', draft: true });
    expect(place.lat).toBeUndefined();
    await expect(page.getByTestId('pin-map')).toBeVisible();
    const box = await page.getByTestId('pin-map').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByRole('button', { name: 'Save position' }).click();
    await expect(page.locator('.tag-quiet')).toHaveCount(0);
    place = (await mockState()).entries.places.find((p) => p.id === id);
    expect(place.draft).toBeUndefined();
    expect(typeof place.lat).toBe('number');
    await page.evaluate(() => localStorage.removeItem('test.noGps'));
  });

  test('a commit that loses a race is re-read and retried, never overwriting', async () => {
    await fetch(`${MOCK}/__race`);
    await page.goto(`/#/log/${placeId}`);
    await page.getByRole('radio', { name: 'Grade 1\u2212, excellent minus' }).click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('.verdict-grade')).toHaveText('1−');
    const log = (await mockState()).log;
    expect(log.at(-2).message).toBe('concurrent change');
    expect(log.at(-1).message).toMatch(/Kōji Bakery \(1−\) by alexander$/);
  });

  test('the Worker validates input and caps sizes', async () => {
    const token = await page.evaluate(() => JSON.parse(localStorage.getItem('bic.session')).token);
    const post = (body, path = '/api/inspections') => page.evaluate(async ([w, t, b, p]) => {
      const r = await fetch(`${w}${p}`, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: typeof b === 'string' ? b : JSON.stringify(b) });
      return { status: r.status, ...(await r.json()) };
    }, [W, token, body, path]);
    expect(await post({ place: { id: placeId }, grade: '0', date: '2026-01-01' })).toMatchObject({ status: 400, error: 'invalid_grade' });
    expect(await post({ place: { id: placeId }, grade: '2', date: '2999-01-01' })).toMatchObject({ status: 400, error: 'future_date' });
    expect(await post({ place: { id: placeId }, grade: '2', date: '2026-01-01', note: 'x'.repeat(2001) })).toMatchObject({ status: 400, error: 'invalid_note' });
    expect(await post({ place: { id: placeId }, grade: '2', date: '2026-01-01', photo: { full: btoa('GIF89a'), thumb: btoa('GIF89a') } })).toMatchObject({ status: 400, error: 'photo_not_jpeg' });
    expect(await post('x'.repeat(2_700_000))).toMatchObject({ status: 413, error: 'body_too_large' });
    expect(await post({ place: { id: 'no-such-place' }, grade: '2', date: '2026-01-01' })).toMatchObject({ status: 404 });
  });

  test('deleting a place removes it with its history and photo files', async () => {
    await page.goto(`/#/place/${placeId}`);
    await page.getByTestId('delete-place').click();
    const dlg = page.locator('dialog.dialog');
    await expect(dlg).toContainText('Delete Kōji Bakery with all its verdicts and photos?');
    await dlg.locator('.btn-destructive').click();
    await expect(page).toHaveURL(/#\/map/);
    const state = await mockState();
    expect(state.entries.places.find((p) => p.id === placeId)).toBeUndefined();
    expect(state.log.at(-1).removed.sort()).toEqual([`photos/${placeId}-thumb.jpg`, `photos/${placeId}.jpg`]);
    expect(state.files.filter((f) => f.startsWith('photos/'))).toEqual([]);
  });

  test('after choosing a bakery he can change his mind: retype, search again, clear', async () => {
    await page.reload();
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Kōji');
    const sugs = page.getByTestId('suggestion');
    await expect(sugs.nth(1)).toContainText('Ginza');
    await sugs.nth(1).click();
    const name = page.getByTestId('place-name');
    await expect(name).toHaveValue('Kōji Bakery Ginza');
    await expect(sugs).toHaveCount(0);
    // Editing the name offers suggestions again, without losing what he types.
    await name.fill('Kōji Baker');
    await expect(sugs).toHaveCount(2);
    await expect(name).toHaveValue('Kōji Baker');
    await screenshot(page, 'iphone-log-rename-en');
    await name.press('Escape');
    await expect(sugs).toHaveCount(0);
    // Enter in the name field never files the verdict.
    await page.getByRole('radio', { name: 'Grade 2, good', exact: true }).click();
    await name.press('Enter');
    await expect(page.locator('.log-head h1')).toHaveText('Log an inspection');
    // Back to the search, starting from the name he had.
    await page.getByTestId('search-again').click();
    const search = page.getByTestId('bakery-search');
    await expect(search).toHaveValue('Kōji Baker');
    await page.getByTestId('clear-search').click();
    await expect(search).toHaveValue('');
    await expect(sugs.nth(1)).toContainText('Boulangerie Nearby');
    // Keyboard: arrows choose, Enter picks.
    await search.press('ArrowDown');
    await search.press('ArrowDown');
    await expect(sugs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await search.press('Enter');
    await expect(name).toHaveValue('Boulangerie Nearby');
    // The close button asks before throwing entries away.
    await page.getByTestId('close-form').click();
    await page.locator('dialog.dialog').getByRole('button', { name: 'Keep editing' }).click();
    await expect(name).toHaveValue('Boulangerie Nearby');
    await page.getByTestId('close-form').click();
    await page.locator('dialog.dialog').getByRole('button', { name: 'Discard' }).click();
    await expect(page).toHaveURL(/#\/map/);
    await page.goto('/#/log');
    await expect(page.getByTestId('bakery-search')).toHaveValue('');
    await page.getByTestId('close-form').click();
    await expect(page).toHaveURL(/#\/map/);
  });

  test('a position that arrives late improves the search already on screen; a refused one is explained', async () => {
    await page.evaluate(() => {
      navigator.geolocation.getCurrentPosition = (ok, fail) => Object.assign(window, { gpsOk: ok, gpsFail: fail });
    });
    await page.goto('/#/log');
    await expect(page.getByTestId('location-state')).toHaveText('Determining your position…');
    await page.getByTestId('bakery-search').fill('Kōji Ba');
    const first = page.getByTestId('suggestion').first();
    await expect(first).toContainText('Kōji Bakery');
    await expect(first).not.toContainText('Nearby');
    await page.evaluate(([latitude, longitude]) => window.gpsOk({ coords: { latitude, longitude, accuracy: 10 } }), [GPS.latitude, GPS.longitude]);
    await expect(first).toContainText('Nearby');
    await expect(page.getByTestId('bakery-search')).toHaveValue('Kōji Ba');
    await page.getByTestId('clear-search').click();
    await page.goto('/#/map');
    await page.goto('/#/log');
    await page.evaluate(() => window.gpsFail({ code: 1 }));
    await expect(page.getByTestId('location-state')).toContainText('Your location is not available');
    await page.getByTestId('retry-location').click();
    await expect(page.getByTestId('location-state')).toHaveText('Determining your position…');
    await page.goto('/#/map');
    await page.reload();
  });

  test('a busy search is retried; if it stays busy, he can retry, enter the bakery himself or keep a draft', async () => {
    let failures = 1;
    const busy = (r) => (new URL(r.request().url()).pathname.startsWith('/api') && failures-- > 0 ? r.fulfill({ status: 503, body: 'busy' }) : r.fallback());
    await page.route('https://photon.komoot.io/**', busy);
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Kōji B');
    await expect(page.getByTestId('suggestion')).toHaveCount(2);
    failures = 3;
    await page.getByTestId('bakery-search').fill('Kōji Bak');
    await expect(page.locator('.search-state')).toHaveText('The bakery search is not answering right now.');
    await expect(page.getByTestId('keep-draft')).toBeVisible();
    await expect(page.getByTestId('not-listed')).toBeVisible();
    await screenshot(page, 'iphone-search-busy-en');
    await page.getByTestId('search-retry').click();
    await expect(page.getByTestId('suggestion')).toHaveCount(2);
    await page.unroute('https://photon.komoot.io/**', busy);
    await page.goto('/#/map');
  });

  test('offline: the bakery is typed freely and kept as a draft until the connection is back', async () => {
    await page.goto('/#/log');
    const down = (r) => r.abort();
    await page.route('https://photon.komoot.io/**', down);
    await page.context().setOffline(true);
    await page.getByTestId('bakery-search').fill('Bäckerei Ohne Netz');
    await expect(page.locator('.offline-box')).toBeVisible();
    await page.getByRole('radio', { name: 'Grade 2\u2212, good minus' }).click();
    await page.getByTestId('keep-draft').click();
    await expect(page.getByTestId('pending-banner')).toContainText('1 inspection is waiting to be filed.');
    await page.context().setOffline(false);
    await page.unroute('https://photon.komoot.io/**', down);
    await page.getByTestId('pending-banner').getByRole('link').click();
    await expect(page.getByTestId('bakery-search')).toHaveValue('Bäckerei Ohne Netz');
    await expect(page.getByRole('radio', { name: 'Grade 2\u2212, good minus' })).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('bakery-search').fill('Kōji');
    await page.getByTestId('suggestion').first().click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('h1')).toHaveText('Kōji Bakery');
    await page.goto('/#/map');
    await expect(page.getByTestId('pending-banner')).toHaveCount(0);
  });

  test('removes the demo entries in one click', async () => {
    await page.goto('/#/login');
    await page.getByTestId('remove-demo').click();
    await page.locator('dialog.dialog .btn-destructive').click();
    await expect(page).toHaveURL(/#\/map/);
    expect((await mockState()).entries.places.some((p) => p.demo)).toBe(false);
  });

  test('sign out, then sign in again with the passkey', async () => {
    await page.goto('/#/login');
    await page.getByTestId('logout').click();
    await expect(page).toHaveURL(/#\/map/);
    await expect(page.getByTestId('log-button')).toHaveCount(0);
    await page.goto('/#/login');
    await page.getByTestId('login').click();
    await expect(page.getByTestId('log-button')).toBeVisible();
  });

  test('recovery code sets up a new passkey on a new device, once', async () => {
    await page.goto('/#/login');
    await page.getByTestId('logout').click();
    await expect(page).toHaveURL(/#\/map/);
    await auth.cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: auth.authenticatorId });
    auth = await addAuthenticator(page);
    await page.goto('/#/recover');
    await page.getByTestId('recover-user').fill('alexander');
    await page.getByTestId('recover-code').fill(recoveryCode.toLowerCase());
    await page.getByTestId('recover').click();
    const fresh = await page.getByTestId('recovery-code').textContent();
    expect(fresh).not.toBe(recoveryCode);
    await page.getByTestId('recovery-done').click();
    await expect(page.getByTestId('log-button')).toBeVisible();
    const reuse = await page.evaluate(async ([w, code]) => (await fetch(`${w}/auth/enroll/options`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: 'alexander', recoveryCode: code }) })).json(), [W, recoveryCode]);
    expect(reuse.error).toBe('invalid_recovery');
  });

  test('a second device can be added with a new invite link', async () => {
    await page.goto('/#/login');
    await page.getByTestId('logout').click();
    await expect(page).toHaveURL(/#\/map/);
    await auth.cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: auth.authenticatorId });
    auth = await addAuthenticator(page);
    await page.goto(`/#/enroll/${invites().on2}`);
    await page.getByTestId('enroll').click();
    // Existing inspectors keep their recovery code: none is shown for an extra device.
    await expect(page.getByTestId('log-button')).toBeVisible();
  });
});

test.describe('the Worker rejects everyone else', () => {
  const origin = { Origin: 'http://localhost:8080', 'Content-Type': 'application/json' };
  for (const [method, path] of [['POST', '/api/inspections'], ['PATCH', '/api/places/x'], ['DELETE', '/api/places/x'], ['DELETE', '/api/places/x/inspections/1'], ['POST', '/api/demo/remove'], ['GET', '/api/entries'], ['POST', '/auth/revoke-all']]) {
    test(`${method} ${path} without a session is 401`, async ({ request }) => {
      const r = await request.fetch(`${W}${path}`, { method, headers: origin, data: '{}' });
      expect(r.status()).toBe(401);
      const forged = await request.fetch(`${W}${path}`, { method, headers: { ...origin, Authorization: 'Bearer eyJzdWIiOiJhbGV4YW5kZXIiLCJnZW4iOjAsImV4cCI6OTk5OTk5OTk5OTk5OX0.c2lnbmF0dXJl' }, data: '{}' });
      expect(forged.status()).toBe(401);
    });
  }
  test('other origins are refused and get no CORS headers', async ({ request }) => {
    const r = await request.fetch(`${W}/auth/login/options`, { method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' }, data: '{}' });
    expect(r.status()).toBe(403);
    expect(r.headers()['access-control-allow-origin']).toBeUndefined();
    const ok = await request.fetch(`${W}/auth/login/options`, { method: 'OPTIONS', headers: { Origin: 'http://localhost:8080' } });
    expect(ok.headers()['access-control-allow-origin']).toBe('http://localhost:8080');
  });
  test('sign-in attempts are rate limited', async ({ request }) => {
    const statuses = [];
    for (let i = 0; i < 14; i++) statuses.push((await request.fetch(`${W}/auth/login/options`, { method: 'POST', headers: { ...origin, 'cf-connecting-ip': '203.0.113.9' }, data: '{}' })).status());
    expect(statuses).toContain(429);
  });
});
