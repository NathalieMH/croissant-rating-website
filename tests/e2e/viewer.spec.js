import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { VIEWPORTS, watchErrors, stubSite, screenshot } from './helpers.js';

test.describe('viewer on iPhone', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US', deviceScaleFactor: 2 });

  test('opens on the map with styled pins and demo data, CSP active, no errors', async ({ page }) => {
    const errs = watchErrors(page);
    await stubSite(page);
    await page.goto('/');
    await expect(page.locator('.seg a.on')).toHaveText('Inspection map');
    await expect(page.locator('.pin')).toHaveCount(3);
    // 1+ pin has the 16-ray sunburst; the 4-range pin is the smaller gray one.
    await expect(page.locator('.pin svg polygon')).toHaveCount(16);
    const sizes = await page.locator('.pin svg').evaluateAll((els) => els.map((e) => Number(e.getAttribute('width'))).sort((a, b) => a - b));
    expect(sizes).toEqual([33, 44, 48]);
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('stats').first()).toBeAttached();
    await screenshot(page, 'iphone-map-en');
    await page.locator('.pin').nth(0).click();
    await expect(page.getByTestId('place-card')).toBeVisible();
    await screenshot(page, 'iphone-map-card-en');
    errs.check();
  });

  test('viewers see no write actions', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/place/boulangerie-exemple-demo-paris-d001');
    await expect(page.locator('h1')).toHaveText('Boulangerie Exemple (Demo)');
    await expect(page.getByTestId('history-row')).toHaveCount(1);
    for (const id of ['remove-history', 'edit-verdict', 'update-verdict', 'delete-place']) await expect(page.getByTestId(id)).toHaveCount(0);
    await page.goto('/#/map');
    await expect(page.getByTestId('log-button')).toHaveCount(0);
    await page.goto('/#/log');
    await expect(page).toHaveURL(/#\/login$/);
    await expect(page.getByTestId('inspector-access')).toHaveText('Inspector sign-in');
  });

  test('inspection page reads like an official document', async ({ page }) => {
    const errs = watchErrors(page);
    await stubSite(page);
    await page.goto('/#/place/boulangerie-exemple-demo-paris-d001');
    await expect(page.getByTestId('inspection-number')).toHaveText('Inspection No. 0003 · 3 Nov 2026');
    await expect(page.locator('.verdict-grade')).toHaveText('1+');
    await expect(page.locator('.verdict-grade')).toHaveAttribute('aria-label', 'Grade 1+, excellent plus');
    await expect(page.locator('.grade-word')).toHaveText('Grade: excellent plus');
    await expect(page.locator('.stamp')).toHaveAttribute('aria-label', 'BIC · INSPECTED');
    await expect(page.locator('.history-grade')).toHaveText('1−');
    await expect(page.locator('.byline')).toContainText('Inspected by Alexander Hager');
    await expect(page.getByTestId('mini-map').locator('.pin-main')).toHaveCount(1);
    const href = await page.getByTestId('gmaps').getAttribute('href');
    expect(href).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Boulangerie\+Exemple/);
    expect(href).not.toContain('query_place_id');
    await screenshot(page, 'iphone-inspection-en');
    errs.check();
  });

  test('unknown places and routes show the not-found page', async ({ page }) => {
    await page.goto('/#/place/nope');
    await expect(page.locator('h1')).toHaveText('Not in the register.');
    await page.goto('/#/whatever');
    await expect(page.locator('h1')).toHaveText('Not in the register.');
  });

  test('about and legal pages exist in both languages', async ({ page }) => {
    const errs = watchErrors(page);
    await page.goto('/#/about');
    await expect(page.locator('h1')).toHaveText('About the BIC');
    await expect(page.locator('.scale li')).toHaveCount(16);
    await screenshot(page, 'iphone-about-en');
    await page.goto('/?lang=de#/legal');
    await expect(page.locator('h1')).toHaveText('Datenschutz und Kontakt');
    await expect(page.locator('main')).toContainText('OpenFreeMap');
    await screenshot(page, 'iphone-legal-de');
    errs.check();
  });
});

test.describe('language', () => {
  test.use({ viewport: VIEWPORTS.iphone });

  test('German browser gets German', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'de-DE', viewport: VIEWPORTS.iphone, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await stubSite(page);
    await page.goto('/#/rankings');
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('.seg a.on')).toHaveText('Rangliste');
    await expect(page.getByTestId('stats')).toHaveText('3 Croissants in 3 Ländern auf 3 Kontinenten geprüft');
    await expect(page.locator('.row').nth(2)).toContainText('Vereinigte Staaten');
    await screenshot(page, 'iphone-rankings-de');
    await page.goto('/#/place/boulangerie-exemple-demo-paris-d001');
    await expect(page.getByTestId('inspection-number')).toHaveText('Inspektion Nr. 0003 · 3. Nov. 2026');
    await expect(page.locator('.grade-word')).toHaveText('Note: erstklassig');
    await expect(page.locator('.stamp')).toHaveAttribute('aria-label', 'BIC · GEPRÜFT');
    await expect(page.locator('.remarks')).toHaveText(/^„.*“$/);
    await screenshot(page, 'iphone-inspection-de');
    await ctx.close();
  });

  test('English browser gets English; the toggle works and is remembered; ?lang wins', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'en-US', viewport: VIEWPORTS.iphone });
    const page = await ctx.newPage();
    await stubSite(page);
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByTestId('lang-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await expect(page.locator('.seg a.on')).toHaveText('Inspektionskarte');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    await page.goto('/?lang=en#/map');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await ctx.close();
  });

  test('unknown or missing language preference falls back to English', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'fr-FR' });
    const page = await ctx.newPage();
    await page.goto('/#/about');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await ctx.close();
  });
});

test.describe('bunches on the map', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US' });

  test('tapping a bunch zooms in close, with all its places in view', async ({ page }) => {
    const doc = JSON.parse(readFileSync('tests/fixtures/entries.json', 'utf8'));
    const first = doc.places.find((p) => p.id === 'boulangerie-exemple-demo-paris-d001');
    const spots = [[0, 0], [0.004, 0.003], [0.03, 0.05], [-0.02, 0.04]];
    doc.places = spots.map(([lat, lng], i) => ({ ...first, id: `p${i}`, lat: first.lat + lat, lng: first.lng + lng, inspections: [{ ...first.inspections[0], number: i + 1 }] }));
    doc.places.push({ ...first, id: 'far', lat: 40.7, lng: -74, inspections: [{ ...first.inspections[0], number: 9 }] });
    await stubSite(page);
    await page.route('**/data/entries.json*', (r) => r.fulfill({ json: doc }));
    await page.goto('/#/map');
    await page.locator('.bunch').click({ trial: true });
    await page.waitForTimeout(800);
    // All the way in, some of its places stay on the map.
    const leastInView = await page.evaluate(async () => {
      const m = document.querySelector('.map').getBoundingClientRect();
      document.querySelector('.bunch').click();
      let least = Infinity;
      for (const end = performance.now() + 2500; performance.now() < end;) {
        await new Promise(requestAnimationFrame);
        const rects = [...document.querySelectorAll('.pin, .bunch')].map((e) => e.getBoundingClientRect());
        least = Math.min(least, rects.filter((r) => r.right > m.left && r.left < m.right && r.bottom > m.top && r.top < m.bottom).length);
      }
      return least;
    });
    expect(leastInView).toBeGreaterThan(0);
    const { map, marks, total } = await page.evaluate(() => {
      const m = document.querySelector('.map').getBoundingClientRect();
      const inside = [...document.querySelectorAll('.pin, .bunch')].map((e) => ({ r: e.getBoundingClientRect(), n: parseInt(e.getAttribute('aria-label'), 10) || 1 }))
        .filter(({ r }) => r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom);
      return { map: m.width, marks: inside.map(({ r }) => r.left + r.width / 2), total: inside.reduce((sum, { n }) => sum + n, 0) };
    });
    expect(total).toBe(4);
    expect(Math.max(...marks) - Math.min(...marks)).toBeGreaterThan(map / 4);
  });

  for (const [places, pins, more] of [[2, 2, null], [9, 9, null], [40, 9, '+31']]) {
    test(`${places} places in one spot show ${pins} pins${more ? ` and ${more}` : ''}`, async ({ page }) => {
      const doc = JSON.parse(readFileSync('tests/fixtures/entries.json', 'utf8'));
      const [first] = doc.places;
      doc.places = Array.from({ length: places }, (_, i) => ({ ...first, id: `p${i}`, inspections: [{ ...first.inspections[0], number: i + 1, grade: '2' }] }));
      await stubSite(page);
      await page.route('**/data/entries.json*', (r) => r.fulfill({ json: doc }));
      await page.goto('/#/map');
      const bunch = page.getByRole('button', { name: `${places} places; zoom in` });
      await expect(bunch.locator('.bunch-pin')).toHaveCount(pins);
      if (more) await expect(bunch).toHaveText(more);
      // The keyboard opens it too: fully zoomed in, every place has its own pin.
      await bunch.press('Enter');
      await expect(page.locator('.pin')).toHaveCount(places);
    });
  }
});

test.describe('narrow phone', () => {
  test.use({ viewport: { width: 320, height: 640 }, locale: 'de-DE', hasTouch: true, isMobile: true });

  for (const route of ['map', 'rankings', 'about', 'place/boulangerie-exemple-demo-paris-d001']) {
    test(`no sideways scrolling on ${route}`, async ({ page }) => {
      await stubSite(page);
      await page.goto(`/#/${route}`);
      await page.waitForTimeout(800);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    });
  }
});

test.describe('mini map on a verdict', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US' });

  test('tapping a neighbour shows its name and grade, even half behind the main pin', async ({ page }) => {
    const doc = JSON.parse(readFileSync('tests/fixtures/entries.json', 'utf8'));
    const main = doc.places.find((p) => p.id === 'boulangerie-exemple-demo-paris-d001');
    doc.places.push({ ...main, id: 'next-door', name: 'Next Door', lng: main.lng + 0.0004, lat: main.lat + 0.0002, inspections: [{ ...main.inspections[0], number: 99, grade: '2-' }] });
    await stubSite(page);
    await page.route('**/data/entries.json*', (r) => r.fulfill({ json: doc }));
    await page.goto(`/#/place/${main.id}`);
    const map = page.getByTestId('mini-map');
    await map.getByRole('button', { name: 'Next Door' }).click();
    await expect(page.getByTestId('pin-label')).toHaveText('Next Door, grade: 2\u2212');
  });
});

test.describe('map on a touch screen', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US', hasTouch: true, isMobile: true });

  test('a vertical swipe scrolls the page, a sideways or diagonal one moves the map', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/map?country=FR');
    await expect(page.locator('.pin').first()).toBeVisible();
    await page.waitForTimeout(1000);
    const cdp = await page.context().newCDPSession(page);
    const box = await page.getByTestId('map').boundingBox();
    const swipe = async (dx, dy) => {
      const at = (f) => [{ x: 200 + dx * f, y: box.y + 280 + dy * f }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (let f = 0.1; f <= 1.01; f += 0.1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(f) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(900);
    };
    const pin = () => page.locator('.pin').first().evaluate((e) => {
      const p = e.getBoundingClientRect();
      const m = e.closest('.map').getBoundingClientRect();
      return { x: p.left - m.left, y: p.top - m.top, scrolled: window.scrollY };
    });
    const before = await pin();
    await swipe(10, -160);
    const scrolled = await pin();
    expect(scrolled.scrolled).toBeGreaterThan(40);
    expect(Math.abs(scrolled.y - before.y)).toBeLessThan(2);
    await page.evaluate(() => window.scrollTo(0, 0));
    await swipe(-90, 0);
    const sideways = await pin();
    expect(sideways.x).toBeLessThan(before.x - 40);
    await swipe(80, -80);
    const diagonal = await pin();
    expect(diagonal.x).toBeGreaterThan(sideways.x + 40);
    expect(diagonal.y).toBeLessThan(before.y - 40);
    expect(diagonal.scrolled).toBe(0);
  });

  test('on the mini map one finger scrolls the page and two fingers move the map', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/place/boulangerie-exemple-demo-paris-d001');
    const pin = page.locator('.pin-main');
    await expect(pin).toBeVisible();
    await page.waitForTimeout(800);
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (xs, dx, dy) => {
      const box = await page.getByTestId('mini-map').boundingBox();
      const at = (f) => xs.map((x, id) => ({ x: x + dx * f, y: box.y + 150 + dy * f, id }));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
      for (let f = 0.1; f <= 1.01; f += 0.1) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(f) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(900);
    };
    const inMap = () => pin.evaluate((e) => {
      const p = e.getBoundingClientRect();
      const m = e.closest('.mini-map').getBoundingClientRect();
      return { x: p.left - m.left, y: p.top - m.top };
    });
    await page.getByTestId('mini-map').evaluate((e) => e.scrollIntoView({ block: 'end' }));
    const before = await inMap();
    const top = await page.evaluate(() => window.scrollY);
    await swipe([100], 0, -100);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(top + 40);
    await swipe([100], 80, 0);
    expect(await inMap()).toEqual(before);
    await swipe([100, 180], 60, -50);
    const moved = await inMap();
    expect(moved.x).toBeGreaterThan(before.x + 25);
    expect(moved.y).toBeLessThan(before.y - 20);
  });
});

test.describe('rankings and filters', () => {
  test.use({ viewport: VIEWPORTS.iphone, locale: 'en-US' });

  test('default ranking, sort options, grade chips', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/rankings');
    const names = () => page.locator('.row .name').allTextContents();
    expect(await names()).toEqual(['Boulangerie Exemple (Demo)', 'Kissaten Mihon (Demo)', 'Sample Street Bakery (Demo)']);
    await expect(page.locator('.row .row-grade')).toHaveText(['1+', '2−', '4']);
    // Two inspections, in March 2025 and November 2026: the latest counts.
    await expect(page.locator('.row').first()).toContainText('Last inspected: 3 Nov 2026');
    await expect(page.locator('.sort-select .select-face')).toHaveText('Best grade first');
    const options = await page.getByTestId('sort').locator('option').allTextContents();
    expect(options).toEqual(['Best grade first (default)', 'Worst grade first', 'Newest inspection first', 'Oldest inspection first', 'Name A–Z', 'Name Z–A']);
    await page.getByTestId('sort').selectOption('worst');
    expect(await names()).toEqual(['Sample Street Bakery (Demo)', 'Kissaten Mihon (Demo)', 'Boulangerie Exemple (Demo)']);
    // Rank numbers keep reflecting the ranking.
    await expect(page.locator('.row .rank')).toHaveText(['3', '2', '1']);
    await expect(page).toHaveURL(/sort=worst/);
    await page.getByTestId('sort').selectOption('newest');
    expect(await names()).toEqual(['Sample Street Bakery (Demo)', 'Boulangerie Exemple (Demo)', 'Kissaten Mihon (Demo)']);
    await page.getByTestId('sort').selectOption('oldest');
    expect(await names()).toEqual(['Kissaten Mihon (Demo)', 'Boulangerie Exemple (Demo)', 'Sample Street Bakery (Demo)']);
    await page.getByTestId('sort').selectOption('za');
    expect(await names()).toEqual(['Sample Street Bakery (Demo)', 'Kissaten Mihon (Demo)', 'Boulangerie Exemple (Demo)']);
    await page.getByTestId('sort').selectOption('az');
    expect(await names()).toEqual(['Boulangerie Exemple (Demo)', 'Kissaten Mihon (Demo)', 'Sample Street Bakery (Demo)']);
    await expect(page.locator('.list-controls .chip')).toHaveCount(6);
    await page.locator('.list-controls .chip', { hasText: '2' }).click();
    expect(await names()).toEqual(['Kissaten Mihon (Demo)']);
    // A filtered list keeps the worldwide ranks, and says so.
    await expect(page.locator('.row .rank')).toHaveText(['2']);
    await expect(page.getByTestId('rank-note')).toBeVisible();
    await expect(page.getByTestId('stats')).toHaveText('1 of 3 croissants shown');
    await expect(page).toHaveURL(/g=2/);
  });

  test('filter panel cascades and active chips can be removed', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/rankings');
    await page.getByTestId('filter-button').first().click();
    const panel = page.getByTestId('filter-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId('f-month')).toBeDisabled();
    // Each level opens a list that stays open while several are ticked.
    await panel.getByTestId('f-continent').click();
    await panel.getByTestId('f-continent-asia').check();
    await panel.getByTestId('f-continent-europe').check();
    await expect(panel.getByTestId('f-continent-asia')).toBeChecked();
    await expect(panel.getByTestId('f-continent')).toContainText('Asia, Europe');
    await expect(panel.getByTestId('show-places')).toHaveText('Show 2 places');
    await panel.getByTestId('f-continent-europe').uncheck();
    await panel.getByTestId('f-country').click();
    await expect(panel.locator('#f-country-list label')).toHaveText(['Japan']);
    await panel.getByTestId('f-country-JP').check();
    await panel.getByTestId('f-city').click();
    await expect(panel.locator('#f-city-list label')).toHaveText(['Tokyo']);
    await expect(panel.getByTestId('show-places')).toHaveText('Show 1 place');
    await screenshot(page, 'iphone-filter-panel-en');
    await panel.getByTestId('show-places').click();
    await expect(page.locator('.row')).toHaveCount(1);
    await expect(page.locator('.list-controls .badge')).toHaveText('2');
    // Removing the continent keeps the country chosen inside it.
    await page.locator('.list-controls .tag-filter', { hasText: 'Asia' }).click();
    await expect(page.locator('.row')).toHaveCount(1);
    await page.locator('.list-controls .tag-filter', { hasText: 'Japan' }).click();
    await expect(page.locator('.row')).toHaveCount(3);
    await page.getByTestId('filter-button').first().click();
    await panel.getByTestId('f-country').click();
    for (const c of ['FR', 'JP', 'US']) await panel.getByTestId(`f-country-${c}`).check();
    await expect(panel.getByTestId('f-country')).toContainText('3 selected');
    await panel.getByTestId('f-country-US').uncheck();
    await expect(panel.getByTestId('show-places')).toHaveText('Show 2 places');
    await panel.getByRole('button', { name: 'Clear all' }).click();
    await panel.getByTestId('show-places').click();
    // Year and month, "with photo", "inspected more than once"
    await page.getByTestId('filter-button').first().click();
    await panel.getByTestId('f-year').click();
    await panel.getByTestId('f-year-2026').check();
    await panel.getByTestId('f-month').click();
    await expect(panel.locator('#f-month-list label')).toHaveText(['April', 'November', 'December']);
    await panel.getByTestId('f-month-4').check();
    await panel.getByTestId('f-month-11').check();
    await expect(panel.getByTestId('show-places')).toHaveText('Show 2 places');
    await expect(page).toHaveURL(/year=2026&month=4%2C11/);
    await panel.getByTestId('f-multi').check();
    await expect(panel.getByTestId('show-places')).toHaveText('Show 1 place');
    await panel.getByTestId('f-photo').check();
    await expect(panel.getByTestId('show-places')).toHaveText('Show 0 places');
    await panel.getByRole('button', { name: 'Clear all' }).click();
    await expect(panel.getByTestId('show-places')).toHaveText('Show 3 places');
    await expect(panel.locator('.facet-toggle[aria-expanded="true"]')).toHaveCount(0);
  });

  test('filters carry over between map and rankings, and survive a reload', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/map');
    await page.locator('.map-controls .chip', { hasText: '1' }).click();
    await expect(page.locator('.pin')).toHaveCount(1);
    await expect(page.locator('.map-controls')).toContainText('1 of 3 croissants shown');
    await page.locator('.seg a', { hasText: 'Rankings' }).click();
    await expect(page.locator('.row')).toHaveCount(1);
    await expect(page.locator('.list-controls .chip.on')).toHaveText('1');
    await page.locator('.list-controls .chip', { hasText: '4' }).click();
    await page.reload();
    await expect(page.locator('.row')).toHaveCount(2);
    await page.locator('.seg a', { hasText: 'Inspection map' }).click();
    await expect(page.locator('.pin')).toHaveCount(2);
  });

  test('deep link with filters and sort', async ({ page }) => {
    await stubSite(page);
    await page.goto('/#/rankings?continent=europe&sort=za');
    await expect(page.locator('.row')).toHaveCount(1);
    await expect(page.locator('.list-controls .tag-filter')).toHaveText('Europe');
  });
});

/** All visible pins lie inside the map with at least `margin` px to every edge. */
async function pinsInside(page, margin) {
  return page.evaluate((m) => {
    const map = document.querySelector('.map').getBoundingClientRect();
    return [...document.querySelectorAll('.pin')].every((p) => {
      const r = p.getBoundingClientRect();
      return r.left - map.left >= m && map.right - r.right >= m && r.top - map.top >= m && map.bottom - r.bottom >= m;
    });
  }, margin);
}

async function zoom(page) {
  return Number(await page.getByTestId('map').getAttribute('data-zoom'));
}

test.describe('map framing', () => {
  test.use({ viewport: VIEWPORTS.desktop, locale: 'en-US' });

  test('frames regions for place filters, and stays put for grade filters and manual panning', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await stubSite(page);
    await page.goto('/#/map');
    await expect(page.locator('.pin')).toHaveCount(3);
    expect(await pinsInside(page, 30)).toBe(true);
    await screenshot(page, 'desktop-map-en');
    const world = await zoom(page);

    // A grade filter changes the pins, not the view.
    const tokyoBefore = await page.locator('.pin[aria-label="Kissaten Mihon (Demo)"]').boundingBox();
    await page.locator('.list-controls .chip', { hasText: '2' }).click();
    await expect(page.locator('.pin')).toHaveCount(1);
    await page.waitForTimeout(300);
    expect(await zoom(page)).toBe(world);
    expect(await page.locator('.pin[aria-label="Kissaten Mihon (Demo)"]').boundingBox()).toEqual(tokyoBefore);

    // A continent: all of it, even where nothing has been inspected.
    await page.goto('/#/map?continent=africa');
    await page.waitForTimeout(500);
    await expect(page.locator('.pin')).toHaveCount(0);
    expect(await zoom(page)).toBeGreaterThan(world);
    await expect(page.locator('.map-empty')).toHaveText('No croissants match these filters.');
    await page.goto('/#/map?continent=europe');
    await page.waitForTimeout(500);
    const europe = await zoom(page);
    expect(europe).toBeGreaterThan(2.5);
    expect(europe).toBeLessThan(4.5);

    // A country: the whole country, closer than its continent.
    await page.goto('/#/map?continent=europe&country=FR');
    await page.waitForTimeout(500);
    expect(await zoom(page)).toBeGreaterThan(europe);
    expect(await pinsInside(page, 30)).toBe(true);

    // Two countries: both, and what lies between them.
    await page.goto('/#/map?country=FR,PL');
    await page.waitForTimeout(500);
    const two = await zoom(page);
    expect(two).toBeGreaterThan(europe);
    expect(await pinsInside(page, 30)).toBe(true);

    // A city: the whole city, not a single street.
    await page.goto('/#/map?city=FR:Paris&country=FR&continent=europe');
    await page.waitForTimeout(500);
    const city = await zoom(page);
    expect(city).toBeGreaterThanOrEqual(10);
    expect(city).toBeLessThanOrEqual(13);
    expect(await pinsInside(page, 40)).toBe(true);

    // Manual panning is not undone by anything but a place filter.
    const mapBox = await page.locator('.map').boundingBox();
    await page.mouse.move(mapBox.x + 400, mapBox.y + 300);
    await page.mouse.down();
    await page.mouse.move(mapBox.x + 250, mapBox.y + 250, { steps: 5 });
    await page.mouse.up();
    // A drag glides on for a moment after release; wait until the map is still.
    let panned = null;
    await expect.poll(async () => {
      const prev = panned;
      panned = await page.locator('.pin').first().boundingBox();
      return JSON.stringify(prev) === JSON.stringify(panned);
    }, { intervals: [250] }).toBe(true);
    await page.locator('.list-controls .chip', { hasText: '1' }).click();
    await page.getByTestId('sort').selectOption('az');
    await page.waitForTimeout(400);
    expect(await page.locator('.pin').first().boundingBox()).toEqual(panned);
  });
});

test.describe('screens on all viewports', () => {
  for (const [name, vp] of Object.entries(VIEWPORTS)) {
    test(`main screens on ${name}`, async ({ browser }) => {
      for (const lang of ['en', 'de']) {
        const ctx = await browser.newContext({ viewport: vp, locale: lang === 'de' ? 'de-DE' : 'en-US', deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const errs = watchErrors(page);
        await stubSite(page);
        for (const [screen, hash] of [['map', '#/map'], ['rankings', '#/rankings'], ['inspection', '#/place/boulangerie-exemple-demo-paris-d001'], ['about', '#/about']]) {
          await page.goto(`/${hash}`);
          await page.waitForTimeout(400);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          expect(overflow, `${screen} on ${name} overflows horizontally`).toBe(false);
          await screenshot(page, `${name}-${screen}-${lang}`);
        }
        errs.check();
        await ctx.close();
      }
    });
  }
});
