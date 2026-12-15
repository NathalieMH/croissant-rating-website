// "New inspection": one phone-first screen for new places, updated verdicts and edits.
// Bakeries come from OpenStreetMap search; a bakery OpenStreetMap doesn't know is entered by the inspector.
import { h, append, clear, toast, confirmDialog, prefersReducedMotion } from '../dom.js';
import { t, formatDate, formatDistance, gradeAria } from '../i18n.js';
import { uiIcon, gradeMarkIcon } from '../icons.js';
import { GRADES, displayGrade, gradeTone } from '../shared/grades.js';
import { distanceMeters } from '../shared/geo.js';
import { todayIn } from '../shared/mutations.js';
import { app, findPlace, adoptDoc, photoUrl } from '../data.js';
import { call } from '../api.js';
import { storage } from '../storage.js';
import { photonSearch, photonNearby, reverseGeocode } from '../osm.js';
import { preparePhoto, blobToBase64, base64ToBlob } from '../photo.js';
import { errorMessage } from './errors.js';
import { gradeNumeral } from '../components.js';

const FORM_KEY = 'bic.form';
const PENDING_KEY = 'bic.pending';
const NEAR_M = 300;
/** A coarser position than this (in metres) only guides the search: no distances, no pin. */
const COARSE_M = 2000;
/** His GPS replaces OpenStreetMap's position for the pin only when it is at least this accurate. */
const PRECISE_M = 100;
const SEARCH_TIMEOUT_MS = 4000;
const DEBOUNCE_MS = 300;
/** Waits before searching again: the free search service is sometimes busy for a moment. */
const SEARCH_RETRY_MS = [600, 1500];

let form = null;
let mem = null; // in-memory only: GPS position and search state
let els = null;

// ---------- Persistence of the unsaved form and of offline drafts ----------

function saveForm() {
  if (!form) return;
  form.savedOn = todayIn(phoneTimeZone());
  if (!storage.setJSON(FORM_KEY, form)) storage.setJSON(FORM_KEY, { ...form, photo: null });
}

function clearForm() {
  storage.remove(FORM_KEY);
}

export function pendingDrafts() {
  return storage.getJSON(PENDING_KEY) || [];
}

function setPending(list) {
  if (!storage.setJSON(PENDING_KEY, list)) storage.setJSON(PENDING_KEY, list.map((d) => ({ ...d, photo: null })));
}

/** Banner on the map/rankings when offline drafts are waiting to be filed. */
export function pendingDraftsBanner() {
  const list = pendingDrafts();
  if (!app.inspector || !list.length) return null;
  const d = t();
  return h('div', { class: 'banner', role: 'status', 'data-testid': 'pending-banner' },
    h('p', { class: 'small', text: d.draftsPending(list.length) }),
    list.map((p) => h('div', { class: 'banner-row' },
      h('span', { class: 'serif', text: p.name }),
      h('a', { class: 'link small', href: `#/log?draft=${encodeURIComponent(p.id)}`, text: d.resumeDraft }),
      h('button', { type: 'button', class: 'link small', text: d.discardDraft, onclick: async () => {
        if (await confirmDialog({ text: d.discardDraftConfirm, confirmLabel: d.discardDraft })) {
          setPending(pendingDrafts().filter((x) => x.id !== p.id));
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      } }))));
}

// ---------- Entry ----------

function phoneTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

function blankForm(mode, placeId, number) {
  const timeZone = phoneTimeZone();
  return { mode, placeId, number, bakery: null, name: '', nameSource: null, nameConfirmed: false, coords: null, grade: null, note: '', date: todayIn(timeZone), timeZone, photo: null, removePhoto: false, pendingId: null };
}

/** route: ['log'] | ['log', placeId] | ['edit', placeId, number] */
export async function renderLog(root, route, params) {
  const d = t();
  const mode = route[0] === 'edit' ? 'edit' : route[1] ? 'update' : 'new';
  const placeId = route[1];
  const number = route[2] ? Number(route[2]) : undefined;
  const place = placeId ? findPlace(placeId) : null;
  if (placeId && !place) {
    location.hash = '#/map';
    return;
  }
  const saved = storage.getJSON(FORM_KEY);
  const draftId = params.get('draft');
  if (draftId && saved?.pendingId !== draftId) {
    const pending = pendingDrafts().find((x) => x.id === draftId);
    const { gps, id, ...rest } = pending || {};
    form = { ...blankForm('new'), ...rest, mode: 'new', pendingId: draftId, bakery: null, nameConfirmed: false };
  } else if (saved && saved.mode === mode && saved.placeId === placeId && saved.number === number) {
    form = { ...blankForm(mode, placeId, number), ...saved };
    // A form left open on an earlier day: "today" then is not today any more.
    const today = todayIn(phoneTimeZone());
    if (mode !== 'edit' && !draftId && form.date === saved.savedOn && saved.savedOn !== today) form.date = today;
  } else {
    form = blankForm(mode, placeId, number);
    if (mode === 'edit') {
      const i = place.inspections.find((x) => x.number === number);
      if (!i) {
        location.hash = `#/place/${placeId}`;
        return;
      }
      Object.assign(form, { grade: i.grade, note: i.note || '', date: i.date, timeZone: i.timeZone || phoneTimeZone(), name: place.name, nameSource: place.nameSource, nameConfirmed: true });
    }
  }
  // A resumed offline draft keeps the position where the croissant was eaten.
  const draftGps = draftId ? pendingDrafts().find((x) => x.id === draftId)?.gps : null;
  mem = { gps: draftGps || null, abort: null, timer: null, offline: false, location: 'none', search: null, cardInfo: null };

  const title = mode === 'new' ? d.logTitle : mode === 'edit' ? d.editTitle : place.name;
  els = {};
  els.bakery = h('section', { class: 'log-bakery' });
  els.grades = gradeGrid();
  els.note = h('textarea', { id: 'note', class: 'note serif', rows: 3, maxlength: 2000, 'data-testid': 'note' });
  els.note.value = form.note;
  els.note.addEventListener('input', () => {
    form.note = els.note.value;
    autoGrow(els.note);
    saveForm();
  });
  els.photo = h('div', { class: 'log-photo' });
  els.date = h('div', { class: 'log-date' });
  els.status = h('p', { class: 'form-status small', role: 'status', 'aria-live': 'polite' });
  els.submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block btn-large', 'data-testid': 'file-verdict', text: mode === 'edit' ? d.saveChanges : d.fileVerdict });

  const formEl = h('form', { class: 'log-form', novalidate: true },
    els.bakery,
    h('h2', { class: 'kicker', id: 'grade-label', text: d.officialVerdict }),
    els.grades,
    h('label', { class: 'kicker', for: 'note', text: d.remarksOptional }),
    els.note,
    els.photo,
    els.date,
    els.submit,
    els.status);
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });

  root.append(
    h('section', { class: 'log' },
      h('div', { class: 'log-head' },
        h('h1', { class: 'serif', text: title }),
        h('a', { class: 'icon-btn', href: placeId ? `#/place/${encodeURIComponent(placeId)}` : '#/map', 'aria-label': d.close, 'data-testid': 'close-form', onclick: closeForm }, uiIcon('x', 20))),
      formEl),
  );

  renderBakery();
  renderPhoto();
  renderDate();
  autoGrow(els.note);

  if (mode === 'new' && !mem.gps) askLocation();
}

/** The close button: asks first when there are entries to lose (the form is saved on every change). */
async function closeForm(e) {
  const entered = form.mode === 'edit' ? storage.getJSON(FORM_KEY) : form.bakery || form.grade || form.note || form.photo || form.removePhoto;
  if (!entered) return clearForm();
  e.preventDefault();
  const { href } = e.currentTarget;
  const d = t();
  if (!(await confirmDialog({ text: d.discardFormConfirm, confirmLabel: d.discardDraft, cancelLabel: d.keepEditing }))) return;
  clearForm();
  location.href = href;
}

function autoGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${Math.max(64, ta.scrollHeight + 2)}px`;
}

function askLocation() {
  if (!navigator.geolocation) return setLocation('off');
  setLocation('asking');
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      mem.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
      if (form?.bakery?.source === 'manual' && !form.coords && exactGps()) {
        form.coords = { lat: mem.gps.lat, lng: mem.gps.lng };
        saveForm();
      }
      setLocation('on');
      mem.cardInfo?.();
      mem.search?.();
    },
    () => setLocation('off'),
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 },
  );
}

/** His position, unless it is too coarse to measure from. */
function exactGps() {
  return mem.gps && !(mem.gps.accuracy > COARSE_M) ? mem.gps : null;
}

function setLocation(state) {
  mem.location = state;
  const line = els?.location;
  if (!line) return;
  const d = t();
  const text = { none: '', asking: d.locating, on: d.searchingNear, off: d.locationOff }[state];
  clear(line).append(text ? uiIcon('map-pin', 13) : '', h('span', { text }),
    state === 'off' ? h('button', { type: 'button', class: 'link small', 'data-testid': 'retry-location', text: d.retry, onclick: askLocation }) : '');
}

// ---------- Bakery: search, confirmation card, name ----------

function renderBakery() {
  if (!els) return;
  const d = t();
  mem.abort?.abort();
  clearTimeout(mem.timer);
  mem.search = null;
  mem.cardInfo = null;
  els.location = null;
  clear(els.bakery);
  if (form.mode !== 'new') {
    if (form.mode === 'edit') els.bakery.append(nameEditor(d.nameEdit));
    return;
  }
  if (!form.bakery) {
    els.bakery.append(searchBox());
    return;
  }
  els.bakery.append(confirmationCard());
}

function searchBox() {
  const d = t();
  const input = h('input', { id: 'bakery-search', type: 'search', class: 'field-input', placeholder: d.searchPlaceholder, 'data-testid': 'bakery-search', enterkeyhint: 'search' });
  input.value = form.name;
  const clearBtn = h('button', { type: 'button', class: 'clear-search', 'aria-label': d.clearSearch, 'data-testid': 'clear-search', hidden: !input.value, onclick: () => {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  } }, uiIcon('x', 16));
  const suggestions = attachSuggestions(input);
  input.addEventListener('input', () => {
    form.name = input.value.trim();
    clearBtn.hidden = !input.value;
    saveForm();
  });
  els.location = h('p', { class: 'muted small location-line', role: 'status', 'data-testid': 'location-state' });
  setLocation(mem.location);
  const wrap = h('div', { class: 'search' },
    h('label', { class: 'kicker', for: 'bakery-search', text: d.whichBakery }),
    h('div', { class: 'field' }, uiIcon('search', 17), input, clearBtn),
    els.location, suggestions.nodes);
  if (mem.offline) wrap.append(offlineBox());
  else {
    mem.search = suggestions.search;
    setTimeout(suggestions.search, 0);
  }
  setTimeout(() => input.focus(), 0);
  return wrap;
}

/**
 * Suggestions under a text field, as a combobox: bakeries nearby while it is empty (once his position is
 * known), search results while he types. In the confirmation card (inCard), where the field corrects the
 * name of a bakery already chosen, they only offer another choice and stay quiet when the search fails.
 */
function attachSuggestions(input, { inCard = false } = {}) {
  const d = t();
  const list = h('ul', { id: 'bakery-list', class: 'suggestions', role: 'listbox', 'aria-label': d.whichBakery, 'data-testid': 'suggestions' });
  const state = h('p', { id: 'search-state', class: 'muted small search-state', 'aria-live': 'polite' });
  const foot = h('div', { class: 'search-foot' });
  const attribution = h('p', { class: 'attribution', hidden: true, text: `© OpenStreetMap · ${d.osmSearchNote}` });
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-controls': 'bakery-list', 'aria-expanded': 'false', 'aria-describedby': 'search-state', autocomplete: 'off', autocapitalize: 'words', autocorrect: 'off', spellcheck: 'false' })) input.setAttribute(k, v);
  let results = [];
  let active = -1;

  const highlight = (i) => {
    active = i;
    list.querySelectorAll('[role=option]').forEach((o, n) => o.setAttribute('aria-selected', String(n === i)));
    const option = document.getElementById(`bakery-${i}`);
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const show = (items, message) => {
    results = items;
    state.classList.remove('busy');
    state.textContent = message;
    clear(foot);
    clear(list).append(...items.map((r, i) => suggestion(r, i)));
    input.setAttribute('aria-expanded', String(items.length > 0));
    attribution.hidden = !items.length;
    highlight(-1);
  };
  const close = () => {
    mem.abort?.abort();
    clearTimeout(mem.timer);
    show([], '');
  };
  const notListed = (text) => h('button', { type: 'button', class: text === d.notListed ? 'link small not-listed' : 'btn', 'data-testid': 'not-listed', text, onclick: () => pickManual(input.value.trim()) });

  const search = async () => {
    mem.abort?.abort();
    clearTimeout(mem.timer);
    const q = input.value.trim();
    const near = mem.gps;
    const nearby = q.length < (near ? 2 : 3);
    if (nearby && !near) return close();
    const ctrl = new AbortController();
    mem.abort = ctrl;
    if (!nearby) {
      state.textContent = d.searching;
      state.classList.add('busy');
    }
    const found = await withRetry((signal) => (nearby ? photonNearby(near, { signal }) : photonSearch(q, near, { signal })), ctrl.signal);
    if (ctrl.signal.aborted) return;
    if (!found && (nearby || inCard)) return close();
    if (!found && !navigator.onLine) return goOffline(input);
    if (!found) {
      show([], d.searchBusy);
      foot.append(h('div', { class: 'search-busy' },
        h('button', { type: 'button', class: 'btn', 'data-testid': 'search-retry', text: d.retry, onclick: search }),
        notListed(d.enterYourself),
        h('button', { type: 'button', class: 'btn', 'data-testid': 'keep-draft', text: d.keepDraft, onclick: keepAsPendingDraft })));
      return;
    }
    const message = nearby ? (found.length ? d.nearYou : '') : found.length || inCard ? '' : d.noResults;
    show(found, message);
    if (!inCard) foot.append(notListed(d.notListed));
  };

  input.addEventListener('input', () => {
    clearTimeout(mem.timer);
    mem.abort?.abort();
    if (mem.offline && !navigator.onLine) return;
    if (mem.offline) {
      mem.offline = false;
      els.bakery.querySelector('.offline-box')?.remove();
      mem.search = search;
    }
    mem.timer = setTimeout(search, DEBOUNCE_MS);
  });
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      highlight(active < 0 ? (step > 0 ? 0 : results.length - 1) : (active + step + results.length) % results.length);
    } else if (e.key === 'Enter') {
      // Enter chooses or searches; it never files the verdict from here.
      e.preventDefault();
      if (active >= 0) return pick(results[active]);
      if (inCard) close();
      else if (!mem.offline) search();
      // On a phone, put the keyboard away so the results show.
      if (window.matchMedia('(pointer: coarse)').matches) input.blur();
    } else if (e.key === 'Escape' && results.length) {
      e.preventDefault();
      close();
    }
  });
  return { search, nodes: [state, list, foot, attribution] };
}

function suggestion(r, i) {
  const d = t();
  const distance = exactGps() ? r.distanceMeters : undefined;
  const near = distance !== undefined && distance <= NEAR_M;
  return h('li', { role: 'none' },
    h('button', { type: 'button', id: `bakery-${i}`, role: 'option', tabindex: '-1', 'aria-selected': 'false', class: `sug${i === 0 && near ? ' nearest' : ''}`, 'data-testid': 'suggestion', onclick: () => pick(r) },
      h('span', { class: 'sug-main' },
        h('span', { class: 'name serif', text: r.name }),
        h('span', { class: 'muted small', text: r.secondary })),
      h('span', { class: 'sug-side' },
        distance !== undefined ? h('span', { class: 'small', text: formatDistance(distance) }) : null,
        near ? h('span', { class: 'tag', text: d.nearby }) : null)));
}

/** The lookup's results, or null when the service doesn't answer after several tries (or it was aborted). */
async function withRetry(lookup, signal) {
  for (let attempt = 0; ; attempt++) {
    const ctrl = new AbortController();
    const abort = () => ctrl.abort();
    const timeout = setTimeout(abort, SEARCH_TIMEOUT_MS);
    signal.addEventListener('abort', abort);
    try {
      return await lookup(ctrl.signal);
    } catch (e) {
      if (!signal.aborted) console.warn('bakery search failed', e);
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', abort);
    }
    if (signal.aborted || !navigator.onLine || attempt >= SEARCH_RETRY_MS.length) return null;
    await new Promise((r) => setTimeout(r, SEARCH_RETRY_MS[attempt]));
    if (signal.aborted) return null;
  }
}

function goOffline(input) {
  mem.offline = true;
  form.name = input.value.trim();
  form.bakery = null;
  saveForm();
  renderBakery();
}

function offlineBox() {
  const d = t();
  return h('div', { class: 'offline-box' },
    h('p', { class: 'small', text: d.searchUnavailable }),
    h('button', { type: 'button', class: 'btn', 'data-testid': 'keep-draft', text: d.keepDraft, onclick: keepAsPendingDraft }));
}

function keepAsPendingDraft() {
  const d = t();
  const input = document.getElementById('bakery-search');
  form.name = (input?.value || form.name || '').trim();
  if (!form.name) return setStatus(d.nameRequired);
  if (!form.grade) return setStatus(d.gradeRequired);
  const id = form.pendingId || `d${Date.now().toString(36)}`;
  const entry = { id, name: form.name, gps: mem.gps ? { lat: mem.gps.lat, lng: mem.gps.lng } : null, grade: form.grade, note: form.note, date: form.date, timeZone: form.timeZone, photo: form.photo };
  setPending([...pendingDrafts().filter((x) => x.id !== id), entry]);
  clearForm();
  toast(d.draftKept, { timeout: 6000 });
  location.hash = '#/map';
}

async function pick(r) {
  mem.abort?.abort();
  form.bakery = { source: 'osm', label: r.name, secondary: r.secondary, distanceMeters: r.distanceMeters, osm: { name: r.name, lat: r.lat, lng: r.lng } };
  form.name = r.name;
  form.nameSource = 'osm';
  form.nameConfirmed = true;
  // His GPS when he stands within ~300 m of the bakery (more precise for the shop's door), else the OSM position.
  form.coords = mem.gps && !(mem.gps.accuracy > PRECISE_M) && distanceMeters(mem.gps, r) <= NEAR_M ? { lat: mem.gps.lat, lng: mem.gps.lng } : { lat: r.lat, lng: r.lng };
  if (await offerExisting()) return;
  renderBakery();
  saveForm();
}

/** A bakery OpenStreetMap doesn't know: he types the name; the pin is where he stands, or placed later. */
function pickManual(q) {
  mem.abort?.abort();
  form.bakery = { source: 'manual' };
  form.name = q;
  form.nameSource = 'inspector';
  form.nameConfirmed = q.trim().length > 0;
  const gps = exactGps();
  form.coords = gps ? { lat: gps.lat, lng: gps.lng } : null;
  renderBakery();
  saveForm();
  setTimeout(() => document.getElementById('place-name')?.focus(), 0);
}

/** If the picked bakery is already in the register, offer an updated verdict instead. */
async function offerExisting(existingId) {
  const place = existingId
    ? findPlace(existingId)
    : app.doc.places.find((p) => form.bakery.osm && typeof p.lat === 'number' && distanceMeters(p, form.bakery.osm) <= 50 && p.name.toLowerCase() === form.bakery.osm.name.toLowerCase());
  if (!place) return false;
  const d = t();
  const v = place.inspections[0];
  const box = h('div', { class: 'reinspect', role: 'alertdialog', 'aria-labelledby': 'reinspect-title', 'data-testid': 'reinspect' },
    h('h2', { id: 'reinspect-title', class: 'serif', text: d.alreadyInspected(place.name) }),
    h('p', { class: 'small' }, ...interpolateGrade(d.alreadyInspectedText('\u0000', formatDate(v.date)), v.grade)),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn grow', text: d.cancel, onclick: () => {
        form.bakery = null;
        renderBakery();
      } }),
      h('button', { type: 'button', class: 'btn btn-primary grow', 'data-testid': 'file-updated', text: d.fileUpdated, onclick: () => {
        const keep = { grade: form.grade, note: form.note, date: form.date, timeZone: form.timeZone, photo: form.photo };
        form = { ...blankForm('update', place.id), ...keep };
        saveForm();
        location.hash = `#/log/${encodeURIComponent(place.id)}`;
      } })));
  clear(els.bakery).append(box);
  box.querySelector('.btn-primary').focus();
  return true;
}

function interpolateGrade(text, grade) {
  const [before, after] = text.split('\u0000');
  return [before, gradeNumeral(grade, 'inline-grade'), after];
}

function confirmationCard() {
  const d = t();
  const b = form.bakery;
  const info = h('div', {});
  // Filled in again when his position arrives, without rebuilding the field he may be typing in.
  mem.cardInfo = () => {
    clear(info);
    if (b.osm) {
      // Distance from the inspector to the bakery itself (not to the stored pin, which may be his own GPS).
      const gps = exactGps();
      const dist = gps ? distanceMeters(gps, b.osm) : undefined;
      info.append(h('p', { class: 'muted small', text: b.secondary || '' }));
      if (dist !== undefined) info.append(h('p', { class: 'distance', 'data-testid': 'distance', text: d.distanceAway(formatDistance(dist)) }));
    } else info.append(h('p', { class: 'muted small', text: form.coords ? d.pinHere : d.noCoordinates }));
  };
  mem.cardInfo();
  return h('div', { class: 'confirm-card', 'data-testid': 'confirm-card' },
    nameEditor(b.osm ? d.nameFromOsm : d.typeName, { suggest: true }),
    info,
    h('button', { type: 'button', class: 'btn', 'data-testid': 'search-again', text: d.notThisOne, onclick: () => {
      form.bakery = null;
      form.coords = null;
      renderBakery();
      saveForm();
    } }));
}

function nameEditor(label, { suggest = false } = {}) {
  const input = h('input', { id: 'place-name', class: 'field-input serif name-input', value: form.name, maxlength: 120, autocomplete: 'off', enterkeyhint: 'done', 'data-testid': 'place-name' });
  input.addEventListener('input', () => {
    form.name = input.value;
    // Once edited, the name is the inspector's own entry.
    form.nameSource = 'inspector';
    form.nameConfirmed = input.value.trim().length > 0;
    saveForm();
  });
  const suggestions = suggest ? attachSuggestions(input, { inCard: true }).nodes : null;
  if (!suggest) {
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.isComposing) return;
      e.preventDefault();
      input.blur();
    });
  }
  return h('div', { class: 'name-field' }, h('label', { class: 'muted small', for: 'place-name', text: label }), h('div', { class: 'field' }, input), suggestions);
}

// ---------- Grade, photo, date ----------

function gradeGrid() {
  const grid = h('div', { class: 'grade-grid', role: 'radiogroup', 'aria-labelledby': 'grade-label', 'data-testid': 'grade-grid' });
  for (const g of GRADES) {
    const btn = h('button', { type: 'button', role: 'radio', class: `grade-btn${form.grade === g ? ' on' : ''}`, 'aria-checked': form.grade === g ? 'true' : 'false', 'aria-label': gradeAria(g), 'data-grade': g },
      gradeMarkIcon(g, 28),
      h('span', { class: `grade-num tone-${gradeTone(g)}`, text: displayGrade(g) }));
    btn.addEventListener('click', () => {
      form.grade = g;
      for (const b of grid.children) {
        const on = b.dataset.grade === g;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      }
      setStatus('');
      saveForm();
    });
    grid.append(btn);
  }
  return grid;
}

function renderPhoto() {
  const d = t();
  const place = form.placeId ? findPlace(form.placeId) : null;
  const existing = place && place.photo && !form.removePhoto && !form.photo ? photoUrl(place) : null;
  const preview = form.photo ? URL.createObjectURL(base64ToBlob(form.photo.thumb)) : existing;
  const input = h('input', { type: 'file', accept: 'image/*,.heic,.heif', class: 'visually-hidden', id: 'photo-input', 'data-testid': 'photo-input' });
  input.addEventListener('change', async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    setStatus(d.photoProcessing);
    try {
      const { full, thumb } = await preparePhoto(file);
      form.photo = { full: await blobToBase64(full), thumb: await blobToBase64(thumb) };
      form.removePhoto = false;
      setStatus('');
      saveForm();
      renderPhoto();
    } catch (e) {
      console.warn('photo', e);
      setStatus(d.photoError);
    }
  });
  clear(els.photo).append(
    preview ? h('img', { class: 'photo-preview', src: preview, alt: '', 'data-testid': 'photo-preview' }) : null,
    h('div', { class: 'btn-row' },
      h('label', { class: 'btn grow', for: 'photo-input' }, uiIcon('camera', 16), h('span', { text: preview ? d.replacePhoto : d.addPhoto })),
      preview ? h('button', { type: 'button', class: 'btn', 'data-testid': 'remove-photo', text: d.removePhoto, onclick: () => {
        form.photo = null;
        form.removePhoto = Boolean(place && place.photo);
        saveForm();
        renderPhoto();
      } }) : null,
      form.removePhoto && !form.photo ? h('button', { type: 'button', class: 'btn', 'data-testid': 'keep-photo', text: d.keepPhoto, onclick: () => {
        form.removePhoto = false;
        saveForm();
        renderPhoto();
      } }) : null),
    input);
}

function renderDate() {
  const d = t();
  const today = todayIn(phoneTimeZone());
  const picker = h('input', { type: 'date', class: 'date-input', max: today, value: form.date, 'aria-label': d.dateLabel, 'data-testid': 'date-input', hidden: true });
  picker.addEventListener('change', () => {
    if (!picker.value) {
      picker.value = form.date;
      return;
    }
    if (picker.value > today) {
      picker.value = form.date;
      setStatus(d.futureDate);
      return;
    }
    form.date = picker.value;
    form.timeZone = phoneTimeZone();
    saveForm();
    renderDate();
  });
  const label = form.date === today ? d.dateToday(formatDate(form.date)) : formatDate(form.date);
  const change = h('button', { type: 'button', class: 'link', 'data-testid': 'change-date', text: d.change, onclick: () => {
    picker.hidden = false;
    if (picker.showPicker) {
      try {
        picker.showPicker();
      } catch {
        picker.focus();
      }
    } else picker.focus();
  } });
  clear(els.date).append(uiIcon('calendar', 15), h('span', { text: `${label} · ` }), change, picker);
}

function setStatus(msg) {
  if (els) els.status.textContent = msg;
}

// ---------- Submit ----------

async function submit() {
  const d = t();
  if (form.mode === 'new' && !form.bakery) {
    if (mem.offline) return keepAsPendingDraft();
    return setStatus(d.bakeryRequired);
  }
  if (!form.grade) return setStatus(d.gradeRequired);
  if ((form.mode === 'new' || form.mode === 'edit') && !form.name.trim()) return setStatus(d.nameRequired);
  if (form.mode === 'new' && !form.nameConfirmed) return setStatus(d.nameRequired);

  els.submit.disabled = true;
  els.submit.textContent = d.filing;
  setStatus('');
  try {
    const base = { grade: form.grade, note: form.note, date: form.date, timeZone: form.timeZone };
    if (form.photo) base.photo = form.photo;
    else if (form.removePhoto) base.removePhoto = true;
    let res;
    if (form.mode === 'edit') {
      const place = findPlace(form.placeId);
      const body = { ...base };
      if (form.name.trim() !== place.name) body.place = { name: form.name.trim(), nameSource: 'inspector' };
      if (body.note === '') body.note = null;
      res = await call(`/api/places/${encodeURIComponent(form.placeId)}/inspections/${form.number}`, { method: 'PATCH', body });
    } else if (form.mode === 'update') {
      res = await call('/api/inspections', { method: 'POST', body: { ...base, place: { id: form.placeId } } });
    } else {
      const coords = form.coords;
      const neu = { name: form.name.trim(), nameSource: form.nameSource || 'inspector' };
      if (coords) Object.assign(neu, coords, await reverseGeocode(coords.lat, coords.lng));
      res = await call('/api/inspections', { method: 'POST', body: { ...base, place: { new: neu } } });
    }
    adoptDoc(res.doc);
    if (form.photo) app.localPhotos.set(res.placeId, URL.createObjectURL(base64ToBlob(form.photo.full)));
    if (form.pendingId) setPending(pendingDrafts().filter((x) => x.id !== form.pendingId));
    clearForm();
    const target = `#/place/${encodeURIComponent(res.placeId)}`;
    form = null;
    await stamp();
    location.hash = target;
    toast(d.publicUpdateNote, { timeout: 6000 });
  } catch (e) {
    els.submit.disabled = false;
    els.submit.textContent = form.mode === 'edit' ? d.saveChanges : d.fileVerdict;
    if (e.status === 409 && e.code === 'already_inspected') {
      await offerExisting(e.extra.placeId);
      return;
    }
    console.warn('save failed', e);
    saveForm();
    setStatus(`${d.saveFailed} ${errorMessage(e)}`);
    els.status.append(' ', h('button', { type: 'button', class: 'link', text: d.retry, onclick: submit }));
  }
}

/** The red "Verdict issued." rubber stamp. */
function stamp() {
  const d = t();
  const el = h('div', { class: 'filed-overlay', role: 'status', 'data-testid': 'filed' }, h('div', { class: 'filed-stamp', text: d.verdictFiled }));
  document.body.append(el);
  return new Promise((resolve) => setTimeout(() => {
    el.remove();
    resolve();
  }, prefersReducedMotion() ? 700 : 1300));
}

export function leaveLog() {
  mem?.abort?.abort();
  clearTimeout(mem?.timer);
  els = null;
}
