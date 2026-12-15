// Full inspector flows against the local Worker, a mocked GitHub and a mocked Google.
import { test, expect } from '@playwright/test';
import { VIEWPORTS, MOCK, invites, mockState, resetMock, useConfig, stubTiles, stubOsm, photonFeature, addAuthenticator, screenshot, watchErrors } from './helpers.js';

const GPS = { latitude: 35.6696, longitude: 139.7072 }; // standing in Kōji Bakery
const PHOTO = 'tests/fixtures/croissant-with-gps.jpg';
const W = 'http://localhost:8787';

function osm(url) {
  const q = url.searchParams.get('q') || '';
  if (q === 'Kōji Bakery') return [photonFeature('Kōji Bakery', 35.6694, 139.707)];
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

test.describe.serial('inspector (Google enabled)', () => {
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
    await stubTiles(page);
    await stubOsm(page, { photon: osm });
    // The Google preview never answers: saving must not wait for it.
    await page.route('https://www.google.com/maps/embed/**', () => {});
    auth = await addAuthenticator(page);
  });
  test.afterAll(async () => page.context().close());

  test('enrolls with the invite link, shows the recovery code once, and signs in', async () => {
    await page.goto(`/#/enroll/${invites().on}`);
    await page.getByTestId('enroll').click();
    recoveryCode = await page.getByTestId('recovery-code').textContent();
    expect(recoveryCode).toMatch(/^([0-9A-Z]{4}-){7}[0-9A-Z]{4}$/);
    await screenshot(page, 'iphone-recovery-code-en');
    await page.getByTestId('recovery-done').click();
    await expect(page.getByTestId('log-button')).toBeVisible();
    await expect(page.getByTestId('inspector-access')).toHaveText('Signed in as Alexander Hager');
  });

  test('an invite link works only once', async () => {
    const res = await page.evaluate(async ([w, token]) => (await fetch(`${w}/auth/enroll/options`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: token }) })).json(), [W, invites().on]);
    expect(res.error).toBe('invalid_invite');
  });

  test('logs a new bakery: Google suggestions, OSM name, GPS position, photo without EXIF', async () => {
    const errs = watchErrors(page);
    await page.getByTestId('log-button').click();
    await expect(page.locator('.log-head h1')).toHaveText('Log an inspection');
    await page.getByTestId('bakery-search').fill('Kōji');
    const sugs = page.getByTestId('suggestion');
    await expect(sugs).toHaveCount(2);
    await expect(sugs.first()).toContainText('Kōji Bakery');
    await expect(sugs.first()).toContainText('80 m');
    await expect(sugs.first()).toContainText('Nearby');
    await expect(sugs.nth(1)).toContainText('4.1 km');
    await expect(page.locator('.attribution.google')).toHaveText('Google Maps');
    await screenshot(page, 'iphone-log-search-en');
    await sugs.first().click();
    const card = page.getByTestId('confirm-card');
    await expect(card.getByTestId('place-name')).toHaveValue('Kōji Bakery');
    await expect(card).toContainText('Name (from OpenStreetMap · editable)');
    await expect(card.getByTestId('distance')).toHaveText(/^You are \d+ m away$/);
    await expect(card.getByTestId('embed')).toBeAttached();
    await expect(card.locator('.attribution.google')).toBeVisible();
    // No OpenStreetMap map on the logging screen.
    await expect(page.locator('.leaflet-container')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Grade 1+, excellent plus' }).click();
    await page.getByTestId('note').fill('Shatters like a dropped chandelier.');
    await page.getByTestId('photo-input').setInputFiles(PHOTO);
    await expect(page.getByTestId('photo-preview')).toBeVisible();
    await expect(page.getByTestId('change-date')).toBeVisible();
    await expect(page.locator('.log-date')).toContainText('Today,');
    await screenshot(page, 'iphone-log-verdict-en');
    await page.getByTestId('file-verdict').click();
    await expect(page.getByTestId('filed')).toHaveText('Verdict filed.');
    await expect(page).toHaveURL(/#\/place\//);
    await expect(page.locator('h1')).toHaveText('Kōji Bakery');
    placeId = decodeURIComponent(page.url().split('#/place/')[1]);

    const state = await mockState();
    const place = state.entries.places.find((p) => p.id === placeId);
    expect(place.googlePlaceId).toBe('ChIJkojiBakeryTokyo0001');
    expect(place.nameSource).toBe('osm');
    expect(place.lat).toBeCloseTo(GPS.latitude, 4);
    expect(place.lng).toBeCloseTo(GPS.longitude, 4);
    expect(place.address).toBe('Jingumae 2-14-5');
    expect(place.country).toBe('JP');
    expect(place.continent).toBe('asia');
    // Nothing from Google but the place ID is stored.
    expect(JSON.stringify(place)).not.toContain('Shibuya City');
    expect(Object.keys(place).sort()).toEqual(['address', 'city', 'continent', 'country', 'googlePlaceId', 'id', 'inspections', 'lat', 'lng', 'name', 'nameSource', 'photo', 'photoVersion']);
    expect(place.inspections[0]).toMatchObject({ number: 5, grade: '1+', inspectorId: 'alexander', timeZone: expect.any(String) });
    const commit = state.log.at(-1);
    expect(commit.message).toBe('Inspection No. 0005: Kōji Bakery (1+) by alexander');
    expect(commit.added.sort()).toEqual([`photos/${placeId}-thumb.jpg`, `photos/${placeId}.jpg`]);
    expect(commit.changed).toEqual(['data/entries.json']);
    expect(state.google.details).toBe(1);
    expect(state.google.lastHeaders.fieldMask).toBe('id,displayName,formattedAddress,location');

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
    // Viewers' Google Maps link targets the exact place.
    const href = await page.getByTestId('gmaps').getAttribute('href');
    expect(href).toContain('query_place_id=ChIJkojiBakeryTokyo0001');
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
    await expect(dlg).toContainText('Remove this inspection from the history? This can’t be undone.');
    await expect(dlg.locator('.btn-destructive')).toHaveCSS('background-color', 'rgb(179, 38, 30)');
    await screenshot(page, 'iphone-remove-history-en');
    await dlg.locator('.btn-destructive').click();
    await expect(page.getByTestId('history-row')).toHaveCount(0);
    expect((await mockState()).log.at(-1).message).toBe('Remove inspection No. 0005 from history: Kōji Bakery by alexander');
  });

  test('no OpenStreetMap match, typing mode: the inspector types the name; without a position it becomes a draft', async () => {
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Pan Ya');
    await page.getByTestId('suggestion').filter({ hasText: 'Pan Ya Hidden' }).click();
    const confirm = page.getByTestId('name-confirm');
    await expect(confirm).toContainText('Google Maps lists it as “Pan Ya Hidden”.');
    await expect(confirm.getByTestId('place-name')).toHaveValue('');
    await expect(page.getByTestId('use-this-name')).toHaveCount(0);
    await expect(page.getByTestId('confirm-card')).toContainText('No position available');
    await page.getByRole('radio', { name: 'Grade 3, satisfactory' }).click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('.form-status')).toHaveText('Please enter the name.');
    await confirm.getByTestId('place-name').fill('Pan Ya Hidden');
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('h1')).toHaveText('Pan Ya Hidden');
    await expect(page.locator('.tag-quiet')).toHaveText('Draft: pin not yet placed');
    const id = decodeURIComponent(page.url().split('#/place/')[1]);
    let place = (await mockState()).entries.places.find((p) => p.id === id);
    expect(place).toMatchObject({ nameSource: 'inspector', draft: true, googlePlaceId: 'ChIJnoOsmMatchTokyo0003' });
    expect(place.lat).toBeUndefined();
    // Place the pin on the OpenStreetMap map (no Google content on this screen).
    await expect(page.getByTestId('pin-map')).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
    const box = await page.getByTestId('pin-map').boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByRole('button', { name: 'Save position' }).click();
    await expect(page.locator('.tag-quiet')).toHaveCount(0);
    place = (await mockState()).entries.places.find((p) => p.id === id);
    expect(place.draft).toBeUndefined();
    expect(typeof place.lat).toBe('number');
    expect(place.country).toBe('JP');
  });

  test('one-tap mode: "Use this name" confirms Google\'s spelling explicitly', async () => {
    await page.unroute('**/assets/js/config.js');
    await useConfig(page, { mode: 'one-tap' });
    await page.goto('/#/log');
    await page.reload();
    await page.getByTestId('bakery-search').fill('Ginza');
    await page.getByTestId('suggestion').filter({ hasText: 'Kōji Bakery Ginza' }).click();
    await expect(page.getByTestId('use-this-name')).toHaveText('Use this name');
    await page.getByRole('radio', { name: 'Grade 2, good' }).click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('.form-status')).toHaveText('Please enter the name.');
    await page.getByTestId('use-this-name').click();
    await page.getByTestId('file-verdict').click();
    await expect(page.locator('h1')).toHaveText('Kōji Bakery Ginza');
    const place = (await mockState()).entries.places.find((p) => p.name === 'Kōji Bakery Ginza');
    expect(place.nameSource).toBe('inspector');
    await page.unroute('**/assets/js/config.js');
    await useConfig(page);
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
    await expect(dlg).toContainText('Delete Kōji Bakery with all its verdicts and its photo?');
    await dlg.locator('.btn-destructive').click();
    await expect(page).toHaveURL(/#\/map/);
    const state = await mockState();
    expect(state.entries.places.find((p) => p.id === placeId)).toBeUndefined();
    expect(state.log.at(-1).removed.sort()).toEqual([`photos/${placeId}-thumb.jpg`, `photos/${placeId}.jpg`]);
    expect(state.files.filter((f) => f.startsWith('photos/'))).toEqual([]);
  });

  test('offline: the bakery is typed freely and kept as a draft until the connection is back', async () => {
    await page.route(`${W}/api/google/**`, (r) => r.abort());
    await page.route('https://photon.komoot.io/**', (r) => r.abort());
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Bäckerei Ohne Netz');
    await expect(page.locator('.offline-box')).toBeVisible();
    await page.getByRole('radio', { name: 'Grade 2\u2212, good minus' }).click();
    await page.getByTestId('keep-draft').click();
    await expect(page.getByTestId('pending-banner')).toContainText('1 inspection is waiting to be filed.');
    await page.unroute(`${W}/api/google/**`);
    await page.unroute('https://photon.komoot.io/**');
    await stubOsm(page, { photon: osm });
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

  test('the Worker stops calling Google at its own daily cap; the form falls back to OpenStreetMap', async () => {
    const token = await page.evaluate(() => JSON.parse(localStorage.getItem('bic.session')).token);
    const results = await page.evaluate(async ([w, t]) => {
      const out = [];
      for (let i = 0; i < 45; i++) {
        const r = await fetch(`${w}/api/google/autocomplete`, { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ input: 'koji', sessionToken: 'cap-test' }) });
        out.push(r.status === 200 ? 'ok' : (await r.json()).error);
        if (r.status !== 200) break;
      }
      return out;
    }, [W, token]);
    expect(results.at(-1)).toBe('google_daily_cap');
    const calls = (await mockState()).google.autocomplete;
    expect(calls).toBeLessThanOrEqual(40);
    await page.goto('/#/log');
    await page.getByTestId('bakery-search').fill('Kōji Bakery');
    await expect(page.getByTestId('suggestion')).toHaveCount(1);
    await expect(page.locator('.attribution')).toContainText('OpenStreetMap');
    expect((await mockState()).google.autocomplete).toBe(calls);
  });

  test('sign out, then sign in again with the passkey', async () => {
    await page.goto('/#/login');
    await page.getByTestId('logout').click();
    await expect(page.getByTestId('log-button')).toHaveCount(0);
    await page.goto('/#/login');
    await page.getByTestId('login').click();
    await expect(page.getByTestId('log-button')).toBeVisible();
  });

  test('recovery code sets up a new passkey on a new device, once', async () => {
    await page.goto('/#/login');
    await page.getByTestId('logout').click();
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
    await auth.cdp.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId: auth.authenticatorId });
    auth = await addAuthenticator(page);
    await page.goto(`/#/enroll/${invites().on2}`);
    await page.getByTestId('enroll').click();
    // Existing inspectors keep their recovery code: none is shown for an extra device.
    await expect(page.getByTestId('log-button')).toBeVisible();
  });
});

test.describe.serial('inspector (Google disabled)', () => {
  let page;
  test.beforeAll(async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: VIEWPORTS.iphone, locale: 'de-DE', geolocation: GPS, permissions: ['geolocation'], bypassCSP: true, deviceScaleFactor: 2 });
    page = await ctx.newPage();
    await useConfig(page, { workerUrl: 'http://localhost:8788' });
    await stubTiles(page);
    await stubOsm(page, { photon: (u) => (u.searchParams.get('q').startsWith('Croiss') ? [photonFeature('Croissanterie Exempel', 35.6697, 139.7073)] : osm(u)) });
    await addAuthenticator(page);
  });
  test.afterAll(async () => page.context().close());

  test('Google stays off without the cap and quota confirmation; search uses OpenStreetMap', async () => {
    await resetMock();
    const health = await (await fetch('http://localhost:8788/health')).json();
    expect(health.google).toEqual({ enabled: false, reason: 'key_missing' });
    await page.goto(`/#/enroll/${invites().off}`);
    await page.getByTestId('enroll').click();
    await page.getByTestId('recovery-done').click();
    const token = await page.evaluate(() => JSON.parse(localStorage.getItem('bic.session')).token);
    const refused = await page.evaluate(async (t) => {
      const r = await fetch('http://localhost:8788/api/google/autocomplete', { method: 'POST', headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ input: 'koji', sessionToken: 'x' }) });
      return { status: r.status, ...(await r.json()) };
    }, token);
    expect(refused).toMatchObject({ status: 503, error: 'google_disabled' });
    await page.getByTestId('log-button').click();
    await expect(page.locator('.log-head h1')).toHaveText('Inspektion erfassen');
    await page.getByTestId('bakery-search').fill('Croissanterie');
    await expect(page.getByTestId('suggestion')).toHaveCount(1);
    await expect(page.getByTestId('suggestion')).toContainText('In der Nähe');
    await expect(page.locator('.attribution')).toContainText('OpenStreetMap');
    await screenshot(page, 'iphone-log-search-osm-de');
    await page.getByTestId('suggestion').click();
    await expect(page.getByTestId('place-name')).toHaveValue('Croissanterie Exempel');
    await expect(page.getByTestId('embed')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Note 2, gut' }).click();
    await screenshot(page, 'iphone-log-verdict-de');
    await page.getByTestId('file-verdict').click();
    await expect(page.getByTestId('filed')).toHaveText('Urteil gefällt.');
    await expect(page.locator('h1')).toHaveText('Croissanterie Exempel');
    const place = (await mockState()).entries.places.find((p) => p.name === 'Croissanterie Exempel');
    expect(place.nameSource).toBe('osm');
    expect(place.googlePlaceId).toBeUndefined();
    expect((await mockState()).google.autocomplete).toBe(0);
  });
});

test.describe('the Worker rejects everyone else', () => {
  const origin = { Origin: 'http://localhost:8080', 'Content-Type': 'application/json' };
  for (const [method, path] of [['POST', '/api/inspections'], ['PATCH', '/api/places/x'], ['DELETE', '/api/places/x'], ['DELETE', '/api/places/x/inspections/1'], ['POST', '/api/demo/remove'], ['GET', '/api/entries'], ['POST', '/api/google/autocomplete'], ['POST', '/api/google/details'], ['POST', '/auth/revoke-all']]) {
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
