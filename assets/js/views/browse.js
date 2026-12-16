// The landing views: inspection map and rankings. Side by side on tablet and desktop.
import { h, append, clear, prefersReducedMotion, toast } from '../dom.js';
import { t, formatDate, collator } from '../i18n.js';
import { bicIcon, uiIcon, pinMetrics, pinSvg } from '../icons.js';
import { gradeGroup } from '../shared/grades.js';
import { applyFilters, sortPlaces, ranks, rankingCompare, stats, anyFilterActive } from '../filters.js';
import { getFilters, getSort, subscribe, queryString } from '../store.js';
import { app, visiblePlaces, mappablePlaces, thumbUrl, googleMapsUrl } from '../data.js';
import { regionFrame } from '../framing.js';
import { groupPlaces, zoomStep, bunchSlots, bunchSize } from '../clusters.js';
import { maplibregl, createMap, dotMarker, gradeMarker, STREET_ZOOM } from '../basemap.js';
import { filterButton, gradeChips, activeFilterChips, sortSelect, gradeNumeral, gradeMarkWithLabel, quoted, placeLine } from '../components.js';
import { pendingDraftsBanner } from './log.js';

let map = null;
let mapEl = null;
let cardEl = null;
let emptyEl = null;
let lastFrameKey = null;
let pendingFrame = null;
let unsubscribe = null;

export function leaveBrowse() {
  unsubscribe?.();
  unsubscribe = null;
}

export function renderBrowse(root, view) {
  leaveBrowse();
  const d = t();
  const places = visiblePlaces();
  const wrap = h('section', { class: `browse view-${view}` });
  root.append(wrap);

  const tab = (v, label) => h('a', { href: `#/${v}${queryString()}`, class: view === v ? 'on' : '', 'aria-current': view === v ? 'page' : null, 'data-view': v, text: label });
  const seg = h('nav', { class: 'seg', 'aria-label': d.viewSwitch }, tab('map', d.mapTab), tab('rankings', d.rankingsTab));
  const statsEl = h('p', { class: 'stats muted small', 'data-testid': 'stats' });
  const drafts = pendingDraftsBanner();
  const mapControls = h('div', { class: 'map-controls' });
  const listControls = h('div', { class: 'list-controls' });
  const rankNote = h('p', { class: 'rank-note muted small', hidden: true, text: d.rankWorldwide, 'data-testid': 'rank-note' });
  const list = h('ol', { class: 'ranking', 'data-testid': 'ranking' });
  mapEl = mapEl || h('div', { class: 'map', role: 'region', 'aria-label': d.mapLabel, 'data-testid': 'map' });
  mapEl.setAttribute('aria-label', d.mapLabel);
  cardEl = h('div', { class: 'place-card', hidden: true, 'data-testid': 'place-card' });
  emptyEl = h('div', { class: 'map-empty', hidden: true, role: 'status', text: d.noMatches });
  const locate = h('button', { type: 'button', class: 'icon-btn map-locate', 'aria-label': d.locateMe, title: d.locateMe, onclick: locateMe }, uiIcon('navigation', 18));
  const logBtn = app.inspector
    ? h('a', { class: 'btn btn-primary btn-pill log-btn', href: '#/log', 'data-testid': 'log-button' }, uiIcon('plus', 15), h('span', { text: d.logInspection }))
    : null;

  append(wrap,
    seg,
    drafts,
    h('div', { class: 'browse-grid' },
      h('div', { class: 'pane pane-list' }, statsEl, listControls, rankNote, list),
      h('div', { class: 'pane pane-map' }, mapControls, h('div', { class: 'map-wrap' }, mapEl, emptyEl, locate, cardEl, logBtn))),
  );

  const update = () => {
    const f = getFilters();
    for (const a of seg.querySelectorAll('a')) a.href = `#/${a.dataset.view}${queryString()}`;
    const shown = applyFilters(places, f);
    const s = stats(places);
    const countLine = anyFilterActive(f) ? d.statsFiltered(shown.length, places.length) : null;
    statsEl.textContent = countLine || d.statsAll(s.count, s.countries, s.continents);

    clear(mapControls).append(
      h('div', { class: 'controls-row' }, filterButton(view, places, { compact: true }), gradeChips(view, { compact: true })),
      activeFilterChips(view, { countLine: countLine || d.statsAll(s.count, s.countries, s.continents) }),
    );
    clear(listControls).append(
      h('div', { class: 'controls-row' }, filterButton(view, places), sortSelect(view)),
      activeFilterChips(view),
      gradeChips(view, { label: true }),
    );
    renderList(list, shown, places);
    // Filtered, the ranks have gaps: say what they count.
    rankNote.hidden = !anyFilterActive(f) || !shown.length;
    sizeMap();
    updateMap(shown, places);
  };

  setupMap();
  update();
  unsubscribe = subscribe(update);
  // The map needs its final size after the view is laid out.
  requestAnimationFrame(() => map?.resize());
}

/** A one-finger swipe at least this much steeper than it is wide scrolls the page; any other moves the map. */
const STEEP = 1.7;
/** Movement (px) before a swipe's direction is judged. */
const SLOP = 6;

/**
 * On phones the map fills most of the screen, so the page must scroll past it. The CSS (touch-action) lets
 * the browser scroll vertically; this keeps steep swipes from MapLibre, which would claim them.
 */
function shareSwipes() {
  const onPhone = window.matchMedia('(max-width: 767px) and (pointer: coarse)');
  let start = null;
  let goesTo = null;
  mapEl.addEventListener('touchstart', (e) => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    goesTo = onPhone.matches && start ? null : 'map';
  }, { capture: true, passive: true });
  mapEl.addEventListener('touchmove', (e) => {
    if (!goesTo) {
      const dx = Math.abs(e.touches[0].clientX - start.x);
      const dy = Math.abs(e.touches[0].clientY - start.y);
      if (Math.hypot(dx, dy) >= SLOP) {
        goesTo = dy > STEEP * dx ? 'page' : 'map';
        // Otherwise MapLibre, which never sees the swipe, would take two of them for a double tap.
        if (goesTo === 'page') {
          map.doubleClickZoom.disable();
          map.doubleClickZoom.enable();
        }
      }
    }
    if (goesTo !== 'map') e.stopPropagation();
  }, { capture: true, passive: true });
}

/**
 * On phones the map fills the screen below the controls. In svh, the screen with the browser's toolbars
 * showing, so the map and the footer hold still when the toolbars hide or show during a scroll.
 */
function sizeMap() {
  const wrap = mapEl.parentElement;
  if (window.matchMedia('(min-width: 768px)').matches) {
    wrap.style.height = '';
  } else {
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    wrap.style.height = `max(360px, calc(100svh - ${top}px))`;
  }
  map?.resize();
}
window.addEventListener('resize', () => {
  if (!mapEl?.isConnected) return;
  sizeMap();
});

function renderList(list, shown, all) {
  const d = t();
  const rankOf = ranks(all);
  clear(list);
  if (!shown.length) {
    list.append(h('li', { class: 'empty' }, bicIcon('croissant-engraved', 48), h('p', { text: all.length ? d.noMatches : d.empty })));
    return;
  }
  for (const p of sortPlaces(shown, getSort(), collator())) {
    const g = p.inspections[0].grade;
    const failing = gradeGroup(g) >= 5;
    list.append(
      h('li', {},
        h('a', { class: 'row', href: `#/place/${encodeURIComponent(p.id)}`, 'data-testid': 'ranking-row' },
          h('span', { class: 'rank', 'aria-label': d.rank(rankOf.get(p.id)), text: String(rankOf.get(p.id)) }),
          gradeMarkWithLabel(g, 36),
          h('span', { class: 'row-main' },
            h('span', { class: `name serif${failing ? ' tone-gray' : ''}`, text: p.name }),
            h('span', { class: 'muted small', text: placeLine(p) || (p.draft ? d.draftTag : '') }),
            h('span', { class: 'muted small', text: d.lastInspected(formatDate(p.inspections[0].date)) })),
          gradeNumeral(g, 'row-grade'))),
    );
  }
}

// ---------- Map ----------

/** From here on every place has its own pin, even two in the same building. */
const APART_ZOOM = STREET_ZOOM + 2;

let points = [];
let groupedAt = null;
const markers = new Map();

function setupMap() {
  if (map) return;
  map = createMap(mapEl);
  shareSwipes();
  // Without the country outlines (offline), countries can't be framed; everything else still is.
  fetch('data/country-bounds.json').then((r) => r.json()).catch(() => ({})).then((b) => {
    countryBounds = b;
    tryFrame();
  });
  map.on('zoom', syncMarkers);
  map.on('click', hideCard);
}

function pinElement(place) {
  const marker = gradeMarker(place.inspections[0].grade);
  const el = marker.getElement();
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', place.name);
  el.title = place.name;
  const open = (e) => {
    e.stopPropagation();
    showCard(place);
  };
  el.addEventListener('click', open);
  el.addEventListener('keydown', (e) => e.key === 'Enter' && open(e));
  return marker;
}

/** Zooms in on these places: one tap on the minus button further out than the closest view that shows them all. */
function zoomToAll(places) {
  const bounds = new maplibregl.LngLatBounds();
  for (const p of places) bounds.extend([p.lng, p.lat]);
  const closest = map.cameraForBounds(bounds, { padding: { top: 60, left: 40, right: 70, bottom: 60 } });
  const zoom = Math.min(closest.zoom - 1, APART_ZOOM);
  map.easeTo({ zoom, around: fixedPoint(closest.center, zoom), duration: prefersReducedMotion() ? 0 : Math.min(1400, 500 + 100 * Math.abs(zoom - map.getZoom())) });
}

/**
 * The one point that has the same place on the screen now and in the view of `center` at `zoom`. Zooming around
 * it goes straight there. Easing the centre and the zoom separately swings the target off the screen on the way.
 */
function fixedPoint(center, zoom) {
  const from = maplibregl.MercatorCoordinate.fromLngLat(map.getCenter());
  const to = maplibregl.MercatorCoordinate.fromLngLat(center);
  const r = 2 ** (zoom - map.getZoom());
  const at = (k) => (to[k] * r - from[k]) / (r - 1);
  return new maplibregl.MercatorCoordinate(at('x'), at('y')).toLngLat();
}

/**
 * Places too close for pins of their own: a bunch of their pins, best grades in front. If only some fit, they are
 * picked evenly from best to worst, so the colours stay true to the mix, and "+N" counts the others.
 */
function bunchMarker({ places, shown }) {
  const ranked = [...places].sort(rankingCompare);
  const picked = Array.from({ length: shown }, (_, i) => ranked[Math.round((i * (ranked.length - 1)) / (shown - 1))]);
  const slots = bunchSlots(shown);
  const { w, h: height } = bunchSize(shown);
  const el = h('div', { class: 'bunch', role: 'button', tabindex: '0', 'aria-label': t().clusterLabel(places.length) });
  Object.assign(el.style, { width: `${w}px`, height: `${height}px`, zIndex: '3' });
  const add = (grade, slot, drawnAs = grade) => {
    const { box, anchor } = pinMetrics(grade);
    const pin = h('span', { class: 'bunch-pin' });
    Object.assign(pin.style, { left: `${w / 2 + slot.x - anchor[0]}px`, top: `${height + slot.y - anchor[1]}px` });
    pin.innerHTML = pinSvg(drawnAs, { size: box }); // our own static SVG; no user text
    el.append(pin);
  };
  const pins = [];
  // Rows from the back to the front; within a row from west to east, as on the map.
  for (let row = slots.at(-1).row; row >= 0; row--) {
    const inRow = slots.flatMap((slot, i) => (slot.row === row ? [{ slot, place: picked[i] }] : []));
    const westToEast = inRow.map(({ place }) => place).sort((a, b) => a.lng - b.lng);
    inRow.forEach(({ slot }, i) => {
      const { grade } = westToEast[i].inspections[0];
      // The small grey pins stand higher in the back rows, or the pins in front would hide them.
      pins.push({ grade, slot: row > 0 && gradeGroup(grade) >= 4 ? { ...slot, y: slot.y - 8 } : slot });
    });
  }
  // The rays of grade 1 go behind every pin, so they cover no croissant: the same pin without rays goes on top.
  const top = (grade) => gradeGroup(grade) === 1;
  for (const { slot, grade } of pins) if (top(grade)) add(grade, slot);
  for (const { slot, grade } of pins) add(grade, slot, top(grade) ? '2' : grade);
  if (places.length > shown) el.append(h('span', { class: 'bunch-more serif', text: `+${places.length - shown}` }));
  const open = (e) => {
    e.stopPropagation();
    hideCard();
    zoomToAll(places);
  };
  el.addEventListener('click', open);
  el.addEventListener('keydown', (e) => e.key === 'Enter' && open(e));
  return new maplibregl.Marker({ element: el, anchor: 'bottom' });
}

/** Keeps one HTML marker per pin or bunch in step with the zoom. */
function syncMarkers() {
  const zoom = map.getZoom();
  const step = Math.min(zoomStep(zoom), APART_ZOOM);
  if (step === groupedAt) return;
  groupedAt = step;
  const groups = zoom >= APART_ZOOM ? points.map((p) => ({ places: [p], lng: p.lng, lat: p.lat })) : groupPlaces(points, zoom);
  const wanted = new Map(groups.map((g) => [`${g.shown} ${g.places.map((p) => p.id).sort().join(' ')}`, g]));
  for (const [key, marker] of markers) {
    if (!wanted.has(key)) {
      marker.remove();
      markers.delete(key);
    }
  }
  for (const [key, g] of wanted) {
    if (!markers.has(key)) markers.set(key, (g.places.length > 1 ? bunchMarker(g) : pinElement(g.places[0])).setLngLat(g).addTo(map));
  }
}

let allPlaces = [];
let countryBounds = null;

/** The map re-frames when a place filter changes, never for grade, date or photo filters. */
function geoKey(f) {
  return JSON.stringify([f.continents, f.countries, f.cities]);
}

function updateMap(shown, all) {
  points = mappablePlaces(shown);
  allPlaces = mappablePlaces(all);
  for (const marker of markers.values()) marker.remove();
  markers.clear();
  groupedAt = null;
  syncMarkers();
  emptyEl.hidden = points.length > 0 || !anyFilterActive(getFilters());
  if (cardEl && !cardEl.hidden && !shown.some((p) => p.id === cardEl.dataset.placeId)) hideCard();
  const key = geoKey(getFilters());
  if (key !== lastFrameKey) pendingFrame = key;
  tryFrame();
}

function tryFrame() {
  if (pendingFrame === null || !countryBounds) return;
  // A hidden map (rankings tab on a phone) has no size; frame it once it is shown.
  if (!mapEl.clientWidth || !mapEl.clientHeight) return;
  const bounds = regionFrame(getFilters(), allPlaces, countryBounds);
  if (bounds) frame(bounds);
  lastFrameKey = pendingFrame;
  pendingFrame = null;
}

function frame([[s, w], [n, e]]) {
  const cardSpace = cardEl && !cardEl.hidden ? cardEl.offsetHeight + 16 : 0;
  map.resize();
  const animate = !prefersReducedMotion() && lastFrameKey !== null;
  map.fitBounds([[w, s], [e, n]], {
    padding: { top: 56, left: 48, right: 48, bottom: 48 + cardSpace },
    maxZoom: STREET_ZOOM,
    linear: false,
    duration: animate ? 800 : 0,
  });
}

function hideCard() {
  if (cardEl) cardEl.hidden = true;
}

function showCard(place) {
  const d = t();
  const v = place.inspections[0];
  const thumb = thumbUrl(place);
  const note = v.note ? v.note.split('\n')[0] : '';
  clear(cardEl);
  cardEl.dataset.placeId = place.id;
  cardEl.append(
    h('button', { type: 'button', class: 'icon-btn card-close', 'aria-label': d.closeCard, onclick: hideCard }, uiIcon('x', 16)),
    h('div', { class: 'card-top' },
      thumb
        ? h('img', { class: 'card-thumb', src: thumb, alt: d.photoAlt(place.name), loading: 'lazy', width: 62, height: 62 })
        : h('div', { class: 'card-thumb placeholder', 'aria-hidden': 'true' }, bicIcon('croissant-engraved', 40)),
      h('div', { class: 'card-main' },
        h('h2', { class: 'name serif', text: place.name }),
        h('p', { class: 'muted small', text: placeLine(place, formatDate(v.date)) }),
        note ? h('p', { class: 'card-note', text: quoted(note) }) : null),
      h('div', { class: 'card-grade' }, gradeMarkWithLabel(v.grade, 42), gradeNumeral(v.grade))),
    h('div', { class: 'btn-row' },
      h('a', { class: 'btn grow', href: `#/place/${encodeURIComponent(place.id)}`, text: d.fullVerdict }),
      h('a', { class: 'btn btn-primary grow', href: googleMapsUrl(place), target: '_blank', rel: 'noopener' }, uiIcon('map-pin', 15), h('span', { text: d.openInGoogleMaps }))),
  );
  cardEl.hidden = false;
}

let youMarker = null;
function locateMe() {
  if (!navigator.geolocation) {
    toast(t().locateFailed);
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const ll = [pos.coords.longitude, pos.coords.latitude];
      if (youMarker) youMarker.setLngLat(ll);
      else youMarker = dotMarker(ll, map);
      map.flyTo({ center: ll, zoom: STREET_ZOOM, duration: prefersReducedMotion() ? 0 : 800 });
    },
    () => toast(t().locateFailed),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  );
}
