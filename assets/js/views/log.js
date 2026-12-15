// "Log an inspection": one phone-first screen for new places, updated verdicts and edits.
// Google content (suggestions, the Embed preview, Google's name and address) lives only in memory
// while this screen is open. Only the Google place ID is ever stored.
import { h, append, clear, toast, confirmDialog, prefersReducedMotion } from '../dom.js';
import { t, formatDate, formatDistance, gradeAria } from '../i18n.js';
import { uiIcon, gradeMarkIcon } from '../icons.js';
import { GRADES, displayGrade, gradeTone } from '../shared/grades.js';
import { distanceMeters } from '../shared/geo.js';
import { todayIn } from '../shared/mutations.js';
import { app, findPlace, adoptDoc, photoUrl } from '../data.js';
import { call } from '../api.js';
import { storage } from '../storage.js';
import { CONFIG } from '../config.js';
import { photonSearch, findOsmMatch, reverseGeocode } from '../osm.js';
import { preparePhoto, blobToBase64, base64ToBlob } from '../photo.js';
import { errorMessage } from './errors.js';
import { gradeNumeral } from '../components.js';

const FORM_KEY = 'bic.form';
const PENDING_KEY = 'bic.pending';
const NEAR_M = 300;
const SEARCH_TIMEOUT_MS = 4000;
const DEBOUNCE_MS = 300;

let form = null;
let mem = null; // in-memory only: { gps, google: {name, address, location} }
let els = null;
let googleEnabled = false;

// ---------- Persistence of the unsaved form and of offline drafts ----------

function persistable() {
  const f = { ...form };
  if (f.bakery && f.bakery.source === 'google') {
    // Keep only the place ID from Google; drop the suggestion text.
    f.bakery = f.nameConfirmed ? { source: 'google', googlePlaceId: f.bakery.googlePlaceId, osm: f.bakery.osm } : null;
    if (!f.nameConfirmed) f.coords = null;
  }
  return f;
}

function saveForm() {
  if (!form) return;
  const f = persistable();
  if (!storage.setJSON(FORM_KEY, f)) storage.setJSON(FORM_KEY, { ...f, photo: null });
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
  if (draftId) {
    const pending = pendingDrafts().find((x) => x.id === draftId);
    const { gps, id, ...rest } = pending || {};
    form = { ...blankForm('new'), ...rest, mode: 'new', pendingId: draftId, bakery: null, nameConfirmed: false };
  } else if (saved && saved.mode === mode && saved.placeId === placeId && saved.number === number) {
    form = { ...blankForm(mode, placeId, number), ...saved };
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
  mem = { gps: draftGps || null, google: null, sessionToken: null, abort: null, timer: null, offline: false };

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
        h('a', { class: 'icon-btn', href: placeId ? `#/place/${encodeURIComponent(placeId)}` : '#/map', 'aria-label': d.close, onclick: () => clearForm() }, uiIcon('x', 20))),
      formEl),
  );

  renderBakery();
  renderPhoto();
  renderDate();
  autoGrow(els.note);

  if (mode === 'new') {
    try {
      googleEnabled = Boolean((await call('/api/me')).google);
    } catch {
      googleEnabled = false;
    }
    if (!mem.gps) askLocation();
  }
}

function autoGrow(ta) {
  ta.style.height = 'auto';
  ta.style.height = `${Math.max(64, ta.scrollHeight + 2)}px`;
}

function askLocation() {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      mem.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy };
      // Only the confirmation card shows a distance; never rebuild the search box while he types.
      if (form?.bakery) renderBakery();
    },
    () => {},
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 },
  );
}

// ---------- Bakery: search, confirmation card, name ----------

function renderBakery() {
  if (!els) return;
  const d = t();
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
  const input = h('input', { id: 'bakery-search', type: 'search', class: 'field-input', autocomplete: 'off', placeholder: d.searchPlaceholder, 'aria-describedby': 'search-state', 'data-testid': 'bakery-search', enterkeyhint: 'search' });
  const list = h('ul', { class: 'suggestions', role: 'listbox', 'aria-label': d.whichBakery, 'data-testid': 'suggestions' });
  const state = h('p', { id: 'search-state', class: 'muted small search-state', 'aria-live': 'polite' });
  const attribution = h('p', { class: 'attribution', hidden: true });
  input.value = form.name && !form.bakery ? form.name : '';
  input.addEventListener('input', () => {
    clearTimeout(mem.timer);
    mem.abort?.abort();
    const q = input.value.trim();
    if (mem.offline) {
      form.name = q;
      saveForm();
      return;
    }
    if (q.length < 3) {
      clear(list);
      state.textContent = '';
      attribution.hidden = true;
      return;
    }
    mem.timer = setTimeout(() => runSearch(q, list, state, attribution, input), DEBOUNCE_MS);
  });
  const wrap = h('div', { class: 'search' },
    h('label', { class: 'kicker', for: 'bakery-search', text: d.whichBakery }),
    h('div', { class: 'field' }, uiIcon('search', 17), input),
    state, list, attribution);
  if (mem.offline) wrap.append(offlineBox(input));
  if (input.value.length >= 3 && !mem.offline) setTimeout(() => runSearch(input.value.trim(), list, state, attribution, input), 0);
  setTimeout(() => input.focus(), 0);
  return wrap;
}

async function runSearch(q, list, state, attribution, input) {
  const d = t();
  const ctrl = new AbortController();
  mem.abort = ctrl;
  state.textContent = d.searching;
  state.classList.add('busy');
  const timeout = setTimeout(() => ctrl.abort(new DOMException('timeout', 'TimeoutError')), SEARCH_TIMEOUT_MS);
  let results;
  let source = googleEnabled ? 'google' : 'osm';
  try {
    if (source === 'google') {
      try {
        mem.sessionToken ||= crypto.randomUUID();
        const res = await call('/api/google/autocomplete', { method: 'POST', body: { input: q, sessionToken: mem.sessionToken, lang: t().locale.slice(0, 2), ...(mem.gps ? { lat: mem.gps.lat, lng: mem.gps.lng } : {}) }, signal: ctrl.signal, timeout: SEARCH_TIMEOUT_MS });
        results = res.suggestions.map((s) => ({ ...s, source: 'google' }));
      } catch (e) {
        if (ctrl.signal.aborted && mem.abort !== ctrl) return; // superseded by newer typing
        if (e.status === 401) throw e;
        // Google unavailable, over the daily cap or not configured: OpenStreetMap from now on.
        googleEnabled = false;
        source = 'osm';
      }
    }
    if (source === 'osm') results = await photonSearch(q, mem.gps, { signal: ctrl.signal });
  } catch (e) {
    if (mem.abort !== ctrl) return;
    clearTimeout(timeout);
    state.classList.remove('busy');
    if (e.status === 401) {
      state.textContent = errorMessage(e);
      return;
    }
    goOffline(input);
    return;
  }
  clearTimeout(timeout);
  if (mem.abort !== ctrl) return;
  state.classList.remove('busy');
  results.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
  state.textContent = results.length ? '' : d.noResults;
  clear(list);
  results.forEach((r, idx) => {
    const near = r.distanceMeters !== undefined && r.distanceMeters <= NEAR_M;
    list.append(h('li', { role: 'none' },
      h('button', { type: 'button', role: 'option', class: `sug${idx === 0 && near ? ' nearest' : ''}`, 'data-testid': 'suggestion', onclick: () => pick(r) },
        h('span', { class: 'sug-main' },
          h('span', { class: 'name serif', text: r.name }),
          h('span', { class: 'muted small', text: r.secondary || [r.street, r.city].filter(Boolean).join(', ') })),
        h('span', { class: 'sug-side' },
          r.distanceMeters !== undefined ? h('span', { class: 'small', text: formatDistance(r.distanceMeters) }) : null,
          near ? h('span', { class: 'tag', text: t().nearby }) : null))));
  });
  attribution.hidden = !results.length;
  attribution.textContent = source === 'google' ? 'Google Maps' : `© OpenStreetMap · ${t().osmSearchNote}`;
  attribution.className = source === 'google' ? 'attribution google' : 'attribution';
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
  form.bakery = { source: r.source, googlePlaceId: r.source === 'google' ? r.placeId : undefined, label: r.name, secondary: r.secondary || [r.street, r.city].filter(Boolean).join(', '), distanceMeters: r.distanceMeters };
  form.name = '';
  form.nameSource = null;
  form.nameConfirmed = false;
  form.coords = null;
  mem.google = null;
  mem.osmLookup = 'pending';

  if (r.source === 'osm') {
    form.bakery.osm = { name: r.name, lat: r.lat, lng: r.lng };
    form.name = r.name;
    form.nameSource = 'osm';
    form.nameConfirmed = true;
    form.coords = chooseCoords({ lat: r.lat, lng: r.lng }, form.bakery.osm);
    mem.osmLookup = 'done';
  }
  if (await offerExisting()) return;
  renderBakery();
  saveForm();
  if (r.source !== 'google') return;

  // Ends the autocomplete session with one Place Details (Essentials) call.
  try {
    const res = await call('/api/google/details', { method: 'POST', body: { placeId: r.placeId, sessionToken: mem.sessionToken, lang: t().locale.slice(0, 2) } });
    mem.google = res.place;
  } catch {
    mem.google = null;
  }
  mem.sessionToken = null;
  if (form.bakery?.googlePlaceId !== r.placeId) return;
  const around = mem.google?.location || mem.gps;
  let match = null;
  if (around) {
    const center = mem.gps && mem.google?.location && distanceMeters(mem.gps, mem.google.location) < 1000 ? mem.gps : around;
    try {
      match = await findOsmMatch(r.name, center);
    } catch {
      match = null;
    }
  }
  if (form.bakery?.googlePlaceId !== r.placeId) return;
  mem.osmLookup = 'done';
  if (match) {
    form.bakery.osm = { name: match.name, lat: match.lat, lng: match.lng };
    form.name = match.name;
    form.nameSource = 'osm';
    form.nameConfirmed = true;
  }
  form.coords = chooseCoords(mem.google?.location, form.bakery.osm);
  renderBakery();
  saveForm();
}

/** GPS when the inspector stands within ~300 m of the place, otherwise the OSM object, otherwise none. */
function chooseCoords(placeLocation, osm) {
  if (mem.gps && placeLocation && distanceMeters(mem.gps, placeLocation) <= NEAR_M) return { lat: mem.gps.lat, lng: mem.gps.lng };
  if (osm) return { lat: osm.lat, lng: osm.lng };
  return null;
}

/** If the picked bakery is already in the register, offer an updated verdict instead. */
async function offerExisting(existingId) {
  const place = existingId
    ? findPlace(existingId)
    : app.doc.places.find((p) => (form.bakery.googlePlaceId && p.googlePlaceId === form.bakery.googlePlaceId)
      || (form.bakery.osm && typeof p.lat === 'number' && distanceMeters(p, form.bakery.osm) <= 50 && p.name.toLowerCase() === form.bakery.osm.name.toLowerCase()));
  if (!place) return false;
  const d = t();
  const v = place.inspections[0];
  const box = h('div', { class: 'reinspect', role: 'alertdialog', 'aria-labelledby': 'reinspect-title', 'data-testid': 'reinspect' },
    h('h2', { id: 'reinspect-title', class: 'serif', text: d.alreadyInspected(place.name) }),
    h('p', { class: 'small' }, ...interpolateGrade(d.alreadyInspectedText('\u0000', formatDate(v.date)), v.grade)),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn grow', text: d.cancel, onclick: () => {
        form.bakery = null;
        mem.google = null;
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
  const g = mem.google;
  // Distance from the inspector to the bakery itself (not to the stored pin, which may be his own GPS).
  const placeLoc = g?.location || b.osm || null;
  const dist = mem.gps && placeLoc ? distanceMeters(mem.gps, placeLoc) : b.distanceMeters;
  const card = h('div', { class: 'confirm-card', 'data-testid': 'confirm-card' });
  if (b.osm) {
    card.append(nameEditor(d.nameFromOsm));
  } else if (b.source === 'google' && mem.osmLookup !== 'done') {
    card.append(h('p', { class: 'serif card-name', text: b.label }), h('p', { class: 'muted small', text: t().searching }));
  } else {
    card.append(googleNameConfirm());
  }
  card.append(h('p', { class: 'muted small', text: g?.address || b.secondary || '' }));
  if (dist !== undefined && dist !== null) card.append(h('p', { class: 'distance', 'data-testid': 'distance', text: d.distanceAway(formatDistance(dist)) }));
  if (b.source === 'google' && !form.coords && mem.osmLookup === 'done') card.append(h('p', { class: 'muted small', text: d.noCoordinates }));
  if (b.source === 'google' && CONFIG.EMBED_KEY) card.append(embedPreview(b.googlePlaceId));
  if (b.source === 'google') card.append(h('p', { class: 'attribution google', text: 'Google Maps' }));
  card.append(h('button', { type: 'button', class: 'link small', 'data-testid': 'search-again', text: d.notThisOne, onclick: () => {
    form.bakery = null;
    form.name = '';
    form.coords = null;
    mem.google = null;
    renderBakery();
    saveForm();
  } }));
  return card;
}

function nameEditor(label) {
  const input = h('input', { id: 'place-name', class: 'field-input serif name-input', value: form.name, maxlength: 120, autocomplete: 'off', 'data-testid': 'place-name' });
  input.addEventListener('input', () => {
    form.name = input.value;
    // Once edited, the name is the inspector's own entry.
    form.nameSource = 'inspector';
    form.nameConfirmed = input.value.trim().length > 0;
    saveForm();
  });
  return h('div', { class: 'name-field' }, h('label', { class: 'muted small', for: 'place-name', text: label }), h('div', { class: 'field' }, input));
}

/** No OpenStreetMap match: the inspector confirms the name, by one tap or by typing (NAME_CONFIRMATION_MODE). */
function googleNameConfirm() {
  const d = t();
  const googleName = form.bakery.label;
  const wrap = h('div', { class: 'name-confirm', 'data-testid': 'name-confirm' });
  const typed = (prefill) => {
    const input = h('input', { id: 'place-name', class: 'field-input serif name-input', maxlength: 120, autocomplete: 'off', value: prefill, 'data-testid': 'place-name' });
    input.addEventListener('input', () => {
      form.name = input.value;
      form.nameSource = 'inspector';
      form.nameConfirmed = input.value.trim().length > 0;
      saveForm();
    });
    return input;
  };
  if (CONFIG.NAME_CONFIRMATION_MODE === 'one-tap' && !form.editingName) {
    if (form.nameConfirmed) {
      wrap.append(h('p', { class: 'serif card-name', text: form.name }), h('p', { class: 'muted small', text: d.nameConfirmed }));
      return wrap;
    }
    append(wrap,
      h('p', { class: 'muted small', text: d.nameGoogle }),
      h('p', { class: 'serif card-name', text: googleName }),
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn btn-primary btn-large grow', 'data-testid': 'use-this-name', text: d.useThisName, onclick: () => {
          form.name = googleName;
          form.nameSource = 'inspector';
          form.nameConfirmed = true;
          renderBakery();
          saveForm();
        } }),
        h('button', { type: 'button', class: 'btn', text: d.editName, onclick: () => {
          form.editingName = true;
          renderBakery();
          document.getElementById('place-name')?.focus();
        } })));
    return wrap;
  }
  // Typing mode: the name is the inspector's own entry; Google's spelling is only a hint.
  const input = typed(form.nameSource === 'inspector' ? form.name : '');
  wrap.append(
    h('label', { class: 'muted small', for: 'place-name', text: d.typeName }),
    h('div', { class: 'field' }, input),
    h('p', { class: 'muted small hint', text: d.typeNameHint(googleName) }));
  return wrap;
}

function embedPreview(placeId) {
  const d = t();
  const box = h('div', { class: 'embed', 'aria-label': d.mapPreview });
  const src = new URL('https://www.google.com/maps/embed/v1/place');
  src.searchParams.set('key', CONFIG.EMBED_KEY);
  src.searchParams.set('q', `place_id:${placeId}`);
  src.searchParams.set('language', t().locale.slice(0, 2));
  const iframe = h('iframe', { title: d.mapPreview, loading: 'lazy', referrerpolicy: 'strict-origin-when-cross-origin', 'data-testid': 'embed' });
  let loaded = false;
  iframe.addEventListener('load', () => {
    loaded = true;
    box.classList.add('loaded');
  });
  iframe.addEventListener('error', () => box.remove());
  // On a slow connection the preview quietly disappears. It never blocks the form.
  setTimeout(() => {
    if (!loaded) box.remove();
  }, 8000);
  iframe.src = src.toString();
  box.append(iframe);
  return box;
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
      } }) : null),
    input);
}

function renderDate() {
  const d = t();
  const today = todayIn(phoneTimeZone());
  const picker = h('input', { type: 'date', class: 'date-input', max: today, value: form.date, 'aria-label': d.dateLabel, 'data-testid': 'date-input', hidden: true });
  picker.addEventListener('change', () => {
    if (!picker.value || picker.value > today) {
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
      if (form.bakery.googlePlaceId) neu.googlePlaceId = form.bakery.googlePlaceId;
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

/** The red "Verdict filed." rubber stamp. */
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
  els = null;
}
