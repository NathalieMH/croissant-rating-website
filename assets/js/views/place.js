// The inspection page: current verdict, remarks, history and inspector actions.
import { h, append, confirmDialog, toast, clear } from '../dom.js';
import { maplibregl, createMap, dotMarker, gradeMarker } from '../basemap.js';
import { t, formatDate, countryName, continentName, gradeWord, number4 } from '../i18n.js';
import { uiIcon, bicIcon } from '../icons.js';
import { app, findPlace, inspectorOf, photoUrl, googleMapsUrl, adoptDoc, visiblePlaces } from '../data.js';
import { ornament, gradeNumeral, gradeMarkWithLabel, quoted } from '../components.js';
import { call } from '../api.js';
import { gradeGroup, displayGrade } from '../shared/grades.js';
import { reverseGeocode } from '../osm.js';
import { errorMessage } from './errors.js';

let miniMap = null;

export function renderPlace(root, id, { backHref }) {
  const d = t();
  const place = findPlace(id);
  if (!place || (place.draft && !app.inspector)) return renderNotFound(root);
  const v = place.inspections[0];
  const history = place.inspections.slice(1);
  const inspector = inspectorOf(v.inspectorId);
  const photo = photoUrl(place);

  const page = h('article', { class: 'inspection' });
  append(page,
    h('a', { class: 'back-link', href: backHref }, uiIcon('arrow-left', 16), h('span', { text: backHref.includes('rankings') ? d.rankingsTab : d.mapTab })),
    photo
      ? h('button', { type: 'button', class: 'photo-btn', 'aria-label': d.enlargePhoto, onclick: () => enlarge(photo, place) },
        h('img', { class: 'photo', src: photo, alt: d.photoAlt(place.name), loading: 'lazy' }))
      : null,
    h('div', { class: 'inspection-body' },
      h('p', { class: 'kicker doc-line', 'data-testid': 'inspection-number', text: `${d.inspectionNo(number4(v.number))} · ${formatDate(v.date)}` }),
      h('h1', { class: 'place-name serif', text: place.name }),
      h('p', { class: 'muted small', text: [place.address, place.city, countryName(place.country), place.continent ? continentName(place.continent) : ''].filter(Boolean).join(' · ') }),
      place.demo ? h('p', { class: 'tag tag-quiet', text: d.demoTag }) : null,
      place.draft ? h('p', { class: 'tag tag-quiet', text: d.draftTag }) : null,
      h('section', { class: 'verdict', 'aria-label': d.officialVerdict },
        gradeMarkWithLabel(v.grade, 76),
        h('div', {},
          h('p', { class: 'kicker', text: d.officialVerdict }),
          gradeNumeral(v.grade, 'verdict-grade'),
          h('p', { class: 'grade-word', text: `${d.grade}: ${gradeWord(v.grade)}` })),
        h('div', { class: 'stamp', role: 'img', 'aria-label': d.stampLabel }, h('span', { text: d.stampTop }), h('span', { text: d.stampBottom }))),
      h('p', { class: 'kicker', text: d.remarks }),
      v.note
        ? h('blockquote', { class: 'remarks serif', text: quoted(v.note) })
        : h('p', { class: 'remarks remarks-none serif muted', 'data-testid': 'no-remarks', text: d.noRemarks }),
      place.draft ? null : locationMap(place),
      place.draft ? null : h('a', { class: 'btn btn-primary btn-block', href: googleMapsUrl(place), target: '_blank', rel: 'noopener', 'data-testid': 'gmaps' },
        uiIcon('map-pin', 15), h('span', { text: d.openInGoogleMaps })),
      history.length ? h('section', { class: 'history', 'aria-labelledby': 'hist-title' },
        h('h2', { id: 'hist-title', class: 'kicker', text: d.history }),
        h('ol', { class: 'history-list' }, history.map((i) => historyRow(place, i)))) : null,
      ornament(16),
      h('p', { class: 'byline muted small' }, h('span', { text: `${d.byline} ${inspector.name}` }), h('br'), h('span', { text: inspector.title })),
      app.inspector ? inspectorActions(place) : null),
  );
  root.append(page);
}

/** Where a label's connecting line meets a pin, from the pin's tip: just above its head or rays, or at its side. */
function labelOffset(grade) {
  const group = gradeGroup(grade);
  const up = [0, group === 1 ? -43 : group >= 4 ? -25 : -33];
  const below = [0, 2];
  return { bottom: up, 'bottom-left': up, 'bottom-right': up, top: below, 'top-left': below, 'top-right': below, left: [14, -20], right: [-14, -20] };
}

/** A small map with the place's pin, and any neighbours in grey. One finger scrolls the page past it; two fingers move and zoom it. */
function locationMap(place) {
  const el = h('div', { class: 'mini-map', role: 'group', 'aria-label': place.name, 'data-testid': 'mini-map' });
  requestAnimationFrame(() => {
    if (!el.isConnected) return;
    miniMap = createMap(el, { center: [place.lng, place.lat], zoom: 15 });
    miniMap.cooperativeGestures.enable();
    miniMap.doubleClickZoom.disable();
    // MapLibre would still zoom on a tap followed by a one-finger swipe.
    el.addEventListener('touchmove', (e) => e.touches.length === 1 && e.stopPropagation(), { capture: true, passive: true });
    const pin = (p, options) => gradeMarker(p.inspections[0].grade, options).setLngLat([p.lng, p.lat]).addTo(miniMap).getElement();
    const label = new maplibregl.Popup({ closeButton: false, className: 'pin-label', maxWidth: '200px', padding: { top: 4, bottom: 22, left: 4, right: 4 } });
    for (const p of visiblePlaces()) {
      if (p.id === place.id || p.lat == null) continue;
      const { grade } = p.inspections[0];
      const el = pin(p, { muted: true });
      el.tabIndex = 0;
      el.setAttribute('role', 'button');
      el.setAttribute('aria-label', p.name);
      const show = (e) => {
        e.stopPropagation();
        label.setOffset(labelOffset(grade));
        label.setLngLat([p.lng, p.lat]).setDOMContent(h('p', { class: 'serif', 'data-testid': 'pin-label' }, `${p.name}, ${t().gradeInline}: `, gradeNumeral(grade))).addTo(miniMap);
      };
      el.addEventListener('click', show);
      el.addEventListener('keydown', (e) => e.key === 'Enter' && show(e));
    }
    // One size for every grade, so it stands out from its neighbours even when it is grey itself.
    pin(place, { size: 62 }).classList.add('pin-main');
  });
  return el;
}

export function leavePlace() {
  miniMap?.remove();
  miniMap = null;
}

function historyRow(place, i) {
  const d = t();
  return h('li', { class: 'history-row', 'data-testid': 'history-row' },
    h('div', { class: 'history-head' },
      h('span', { text: `${d.noShort(number4(i.number))} · ${formatDate(i.date)}` }),
      h('span', { class: 'history-grade-line' },
        h('span', { class: 'history-label', text: d.grade }),
        gradeNumeral(i.grade, 'history-grade'),
        app.inspector
          ? h('button', { type: 'button', class: 'icon-btn history-remove', 'data-testid': 'remove-history', 'aria-label': d.removeFromHistory, title: d.removeFromHistory, onclick: () => removeHistory(place, i) }, uiIcon('trash-2', 18))
          : null)),
    i.note
      ? h('p', { class: 'history-note' }, h('span', { class: 'history-label', text: `${d.remarksShort}: ` }), h('span', { class: 'italic', text: quoted(i.note) }))
      : h('p', { class: 'history-note muted', 'data-testid': 'no-remarks', text: d.noRemarks }));
}

async function removeHistory(place, i) {
  const d = t();
  const ok = await confirmDialog({
    title: d.removeHistoryConfirm(number4(i.number), formatDate(i.date), displayGrade(i.grade)),
    text: i.note ? `${d.remarksShort}: ${quoted(i.note)}` : d.noRemarks,
    note: d.gitNote,
    confirmLabel: d.deleteButton,
    destructive: true,
  });
  if (!ok) return;
  await mutate(() => call(`/api/places/${encodeURIComponent(place.id)}/inspections/${i.number}`, { method: 'DELETE' }), `#/place/${place.id}`);
}

async function removePlace(place) {
  const d = t();
  const ok = await confirmDialog({ text: d.deletePlaceConfirm(place.name), note: d.gitNote, confirmLabel: d.deleteButton, destructive: true });
  if (!ok) return;
  await mutate(() => call(`/api/places/${encodeURIComponent(place.id)}`, { method: 'DELETE' }), '#/map');
}

/** Runs a write, adopts the returned register, shows the result and navigates. */
export async function mutate(fn, target) {
  try {
    const res = await fn();
    adoptDoc(res.doc);
    toast(t().publicUpdateNote);
    if (location.hash === target) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash = target;
    return res;
  } catch (e) {
    toast(errorMessage(e));
    throw e;
  }
}

function inspectorActions(place) {
  const d = t();
  const v = place.inspections[0];
  const pinMover = h('div', {});
  const movePin = h('button', { type: 'button', class: 'link small', 'data-testid': 'move-pin', 'aria-expanded': 'false', onclick: () => {
    const open = !pinMover.firstChild;
    clear(pinMover);
    if (open) {
      pinMover.append(pinPlacer(place));
      pinMover.scrollIntoView({ block: 'center' });
    }
    movePin.setAttribute('aria-expanded', String(open));
  } }, uiIcon('map-pin', 14), h('span', { text: d.movePin }));
  return h('section', { class: 'inspector-actions', 'aria-label': d.inspectorActions },
    place.draft ? pinPlacer(place) : pinMover,
    h('div', { class: 'quiet-actions' },
      h('a', { class: 'link small', href: `#/log/${encodeURIComponent(place.id)}`, 'data-testid': 'update-verdict' }, uiIcon('plus', 14), h('span', { text: d.updateVerdict })),
      h('a', { class: 'link small', href: `#/edit/${encodeURIComponent(place.id)}/${v.number}`, 'data-testid': 'edit-verdict' }, uiIcon('pencil', 14), h('span', { text: d.editVerdict })),
      place.draft ? null : movePin,
      h('button', { type: 'button', class: 'link small', 'data-testid': 'delete-place', onclick: () => removePlace(place) }, uiIcon('trash-2', 14), h('span', { text: d.deletePlace }))));
}

/** A map for placing a draft's pin, or for moving the pin of a place that has one. */
function pinPlacer(place) {
  const d = t();
  const el = h('div', { class: 'pin-map', 'data-testid': 'pin-map' });
  const save = h('button', { type: 'button', class: 'btn btn-primary', disabled: true, text: d.savePin });
  const box = h('div', { class: 'pin-placer' }, h('p', { class: 'kicker', text: place.draft ? d.placePin : d.movePin }), h('p', { class: 'small', text: d.placePinHelp }), el, save);
  let chosen = null;
  requestAnimationFrame(() => {
    const m = createMap(el, place.lat != null ? { center: [place.lng, place.lat], zoom: 15 } : { center: [2.35, 48.85], zoom: 2 });
    let marker = place.lat != null ? dotMarker([place.lng, place.lat], m) : null;
    if (!marker) navigator.geolocation?.getCurrentPosition((p) => !chosen && m.jumpTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 15 }), () => {}, { timeout: 8000 });
    m.on('click', (e) => {
      chosen = e.lngLat.wrap();
      if (marker) marker.setLngLat(e.lngLat);
      else marker = dotMarker(e.lngLat, m);
      save.disabled = false;
    });
  });
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const addr = await reverseGeocode(chosen.lat, chosen.lng);
      await mutate(() => call(`/api/places/${encodeURIComponent(place.id)}`, { method: 'PATCH', body: { lat: chosen.lat, lng: chosen.lng, ...addr } }), `#/place/${place.id}`);
    } catch (e) {
      save.disabled = false;
      toast(errorMessage(e));
    }
  });
  return box;
}

function enlarge(src, place) {
  const d = t();
  const dlg = h('dialog', { class: 'lightbox', 'aria-label': d.photoAlt(place.name) },
    h('button', { type: 'button', class: 'icon-btn lightbox-close', 'aria-label': d.close, onclick: () => { dlg.close(); dlg.remove(); } }, uiIcon('x', 20)),
    h('img', { src, alt: d.photoAlt(place.name) }));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) {
      dlg.close();
      dlg.remove();
    }
  });
  document.body.append(dlg);
  dlg.showModal();
}

export function renderNotFound(root) {
  const d = t();
  clear(root).append(
    h('section', { class: 'not-found' },
      bicIcon('croissant-engraved', 96),
      h('h1', { class: 'serif', text: d.notFoundTitle }),
      h('p', { class: 'muted', text: d.notFoundText }),
      h('a', { class: 'btn btn-primary', href: '#/map', text: d.toTheMap })),
  );
}
