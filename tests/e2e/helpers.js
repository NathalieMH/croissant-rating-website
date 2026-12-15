import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';
import { STATE } from './global-setup.js';

export const VIEWPORTS = { iphone: { width: 390, height: 844 }, ipad: { width: 820, height: 1180 }, desktop: { width: 1440, height: 900 } };
export const MOCK = 'http://localhost:8790';
export const invites = () => JSON.parse(readFileSync(STATE, 'utf8')).invites;

export async function mockState() {
  return (await fetch(`${MOCK}/__state`)).json();
}
export async function resetMock() {
  await fetch(`${MOCK}/__reset`);
}

/** Collects console errors and page errors; call .check() at the end of a test. */
export function watchErrors(page) {
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return { errors, check: () => expect(errors).toEqual([]) };
}

/** Serves a test config.js (the real one has no Worker URL). */
export async function useConfig(page, { workerUrl = 'http://localhost:8787' } = {}) {
  await page.route('**/assets/js/config.js', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `export const CONFIG = { WORKER_URL: '${workerUrl}' };`,
  }));
}

/** Fixture entries, and empty map tiles and glyphs, so tests never depend on the live data or the real tile server. */
export async function stubSite(page) {
  await page.route('**/data/entries.json*', (r) => r.fulfill({ path: 'tests/fixtures/entries.json' }));
  await page.route('https://tiles.openfreemap.org/**', (r) => {
    const url = r.request().url();
    if (url.endsWith('/planet')) {
      return r.fulfill({ json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/stub/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } });
    }
    return r.fulfill({ contentType: 'application/x-protobuf', body: Buffer.alloc(0) });
  });
}

/** Photon and Nominatim stand-ins. photon: (url) => features[] */
export async function stubOsm(page, { photon = () => [], nominatim } = {}) {
  await page.route('https://photon.komoot.io/**', (r) => r.fulfill({ json: { features: photon(new URL(r.request().url())) } }));
  await page.route('https://nominatim.openstreetmap.org/**', (r) => r.fulfill({ json: nominatim || { address: { road: 'Jingumae', house_number: '2-14-5', city: 'Tokyo', country_code: 'jp' } } }));
}

export function photonFeature(name, lat, lng, extra = {}) {
  return { type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { name, osm_type: 'N', osm_id: Math.round((lat + lng) * 1e5), osm_key: 'shop', osm_value: 'bakery', city: 'Tokyo', countrycode: 'JP', street: 'Omotesando', housenumber: '1', ...extra } };
}

export async function addAuthenticator(page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  return { cdp, authenticatorId };
}

export async function screenshot(page, name) {
  await page.screenshot({ path: `tests/.artifacts/screens/${name}.png`, fullPage: false });
}

let clientCounter = 0;
/** Sign-in is rate-limited per client IP. Cloudflare sets cf-connecting-ip in production; locally each test acts as its own client. */
export async function asNewClient(page) {
  clientCounter += 1;
  const ip = `198.51.100.${clientCounter}`;
  await page.unroute(/localhost:8787\/auth\//);
  await page.route(/localhost:8787\/auth\//, (route) => route.continue({ headers: { ...route.request().headers(), 'cf-connecting-ip': ip } }));
}
