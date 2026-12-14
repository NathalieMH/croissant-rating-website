// The landing views: inspection map and rankings. Side by side on tablet and desktop.
import { h, append, clear, prefersReducedMotion, toast } from '../dom.js';
import { t, formatDate, collator } from '../i18n.js';
import { bicIcon, uiIcon, pinSvg, pinMetrics } from '../icons.js';
import { gradeGroup } from '../shared/grades.js';
import { applyFilters, sortPlaces, ranks, stats, anyFilterActive } from '../filters.js';
import { getFilters, getSort, subscribe } from '../store.js';
import { app, visiblePlaces, mappablePlaces, thumbUrl, googleMapsUrl } from '../data.js';
import { datelineShift, displayLng, frameBounds } from '../framing.js';
import { filterButton, gradeChips, activeFilterChips, sortSelect, gradeNumeral, gradeMarkWithLabel, quoted, placeLine } from '../components.js';
import { CONFIG } from '../config.js';
import { pendingDraftsBanner } from './log.js';

let map = null;
let cluster = null;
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

  const seg = h('nav', { class: 'seg', 'aria-label': d.viewSwitch },
    h('a', { href: `#/map${location.hash.includes('?') ? `?${location.hash.split('?')[1]}` : ''}`, class: view === 'map' ? 'on' : '', 'aria-current': view === 'map' ? 'page' : null, text: d.mapTab }),
    h('a', { href: `#/rankings${location.hash.includes('?') ? `?${location.hash.split('?')[1]}` : ''}`, class: view === 'rankings' ? 'on' : '', 'aria-current': view === 'rankings' ? 'page' : null, text: d.rankingsTab }));
  const statsEl = h('p', { class: 'stats muted small', 'data-testid': 'stats' });
  const drafts = pendingDraftsBanner();
  const mapControls = h('div', { class: 'map-controls' });
  const listControls = h('div', { class: 'list-controls' });
  const list = h('ol', { class: 'ranking', 'data-testid': 'ranking' });
  mapEl = mapEl || h('div', { class: 'map', role: 'region', 'aria-label': d.mapLabel, 'data-testid': 'map' });
  mapEl.setAttribute('aria-label', d.mapLabel);
  cardEl = h('div', { class: 'place-card', hidden: true, 'data-testid': 'place-card' });
  emptyEl = h('div', { class: 'map-empty', hidden: true, role: 'status', text: d.noMatches });
  const locate = h('button', { type: 'button', class: 'icon-btn map-locate', 'aria-label': d.locateMe, title: d.locateMe, onclick: locateMe }, uiIcon('locate', 18));
  const logBtn = app.inspector
    ? h('a', { class: 'btn btn-primary btn-pill log-btn', href: '#/log', 'data-testid': 'log-button' }, uiIcon('plus', 15), h('span', { text: d.logInspection }))
    : null;

  append(wrap,
    seg,
    drafts,
    h('div', { class: 'browse-grid' },
      h('div', { class: 'pane pane-list' }, statsEl, listControls, list),
      h('div', { class: 'pane pane-map' }, mapControls, h('div', { class: 'map-wrap' }, mapEl, emptyEl, locate, cardEl, logBtn))),
  );

  const update = ({ filtersChanged }) => {
    const f = getFilters();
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
    sizeMap();
    updateMap(shown, filtersChanged);
  };

  setupMap();
  update({ filtersChanged: true });
  unsubscribe = subscribe(update);
  // Leaflet needs the final size after the view is laid out.
  requestAnimationFrame(() => map?.invalidateSize());
}

/** On phones the map fills the screen below the controls. */
function sizeMap() {
  const wrap = mapEl.parentElement;
  if (window.matchMedia('(min-width: 768px)').matches) {
    wrap.style.height = '';
  } else {
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    wrap.style.height = `${Math.max(360, window.innerHeight - top)}px`;
  }
  map?.invalidateSize();
}
window.addEventListener('resize', () => mapEl?.isConnected && sizeMap());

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
            h('span', { class: 'muted small', text: placeLine(p) || (p.draft ? d.draftTag : '') })),
          gradeNumeral(g, 'row-grade'))),
    );
  }
}

// ---------- Map ----------

function tileLayer() {
  if (CONFIG.CARTO_KEY) {
    return L.tileLayer(`https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(CONFIG.CARTO_KEY)}`, {
      subdomains: 'abcd',
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>',
    });
  }
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
}

function setupMap() {
  if (map) return;
  map = L.map(mapEl, { zoomControl: false, minZoom: 1, attributionControl: true, maxBounds: [[-85, -540], [85, 540]], maxBoundsViscosity: 1 });
  map.setMinZoom(window.matchMedia('(min-width: 768px)').matches ? 2 : 1.6);
  if (!CONFIG.CARTO_KEY) mapEl.classList.add('muted-tiles');
  L.control.zoom({ position: 'topright' }).addTo(map);
  map.attributionControl.setPrefix(false);
  tileLayer().addTo(map);
  map.setView([30, 10], 2);
  cluster = L.markerClusterGroup({
    showCoverageOnHover: false,
    maxClusterRadius: 48,
    spiderfyOnMaxZoom: true,
    iconCreateFunction(c) {
      const children = c.getAllChildMarkers();
      const top = children.some((m) => gradeGroup(m.options.grade) === 1);
      const n = children.length;
      return L.divIcon({
        html: `<span class="cluster${top ? ' cluster-top' : ''}"><span>${n}</span></span>`,
        className: 'cluster-icon',
        iconSize: [34, 34],
      });
    },
  });
  cluster.on('clusterclick', () => hideCard());
  map.addLayer(cluster);
  map.on('click', hideCard);
}

function markerFor(place, shift) {
  const g = place.inspections[0].grade;
  const m = pinMetrics(g);
  const marker = L.marker([place.lat, displayLng(place.lng, shift)], {
    icon: L.divIcon({ html: pinSvg(g), className: 'pin', iconSize: [m.box, m.box], iconAnchor: m.anchor }),
    zIndexOffset: m.zIndexOffset,
    grade: g,
    title: place.name,
    alt: place.name,
    keyboard: true,
    riseOnHover: true,
  });
  marker.on('click', (e) => {
    L.DomEvent.stopPropagation(e);
    showCard(place);
  });
  marker.on('keypress', (e) => {
    if (e.originalEvent.key === 'Enter') showCard(place);
  });
  return marker;
}

function frameKey(points) {
  return JSON.stringify(getFilters()) + points.length;
}

function updateMap(shown, filtersChanged) {
  const points = mappablePlaces(shown);
  const shift = datelineShift(points);
  cluster.clearLayers();
  cluster.addLayers(points.map((p) => markerFor(p, shift)));
  emptyEl.hidden = points.length > 0 || !anyFilterActive(getFilters());
  if (cardEl && !cardEl.hidden && !shown.some((p) => p.id === cardEl.dataset.placeId)) hideCard();
  // Re-frame only when the filters change; never in response to the user's own panning.
  const key = frameKey(points);
  if (filtersChanged && key !== lastFrameKey) pendingFrame = key;
  if (pendingFrame === null) return;
  if (!points.length) {
    lastFrameKey = pendingFrame;
    pendingFrame = null;
    return;
  }
  // A hidden map (rankings tab on a phone) has no size; frame it once it is shown.
  if (!mapEl.clientWidth || !mapEl.clientHeight) return;
  frame(points, shift);
  lastFrameKey = pendingFrame;
  pendingFrame = null;
}

function frame(points, shift) {
  const bounds = L.latLngBounds(frameBounds(points, shift));
  const cardSpace = cardEl && !cardEl.hidden ? cardEl.offsetHeight + 16 : 0;
  const opts = { paddingTopLeft: [48, 56], paddingBottomRight: [48, 48 + cardSpace], maxZoom: 15 };
  map.invalidateSize();
  if (prefersReducedMotion() || lastFrameKey === null) map.fitBounds(bounds, opts);
  else map.flyToBounds(bounds, { ...opts, duration: 0.8 });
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
      const ll = [pos.coords.latitude, pos.coords.longitude];
      if (youMarker) youMarker.setLatLng(ll);
      else youMarker = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 2, fillColor: '#1E2A44', fillOpacity: 1 }).addTo(map);
      if (prefersReducedMotion()) map.setView(ll, 14);
      else map.flyTo(ll, 14, { duration: 0.8 });
    },
    () => toast(t().locateFailed),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
  );
}
