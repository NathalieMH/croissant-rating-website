// Building blocks shared by several views.
import { h, clear } from './dom.js';
import { t, formatMonth, countryName, continentName, monthName, gradeAria, collator } from './i18n.js';
import { bicIcon, uiIcon, gradeMarkIcon } from './icons.js';
import { displayGrade, gradeTone } from './shared/grades.js';
import { facets, panelFilterCount, applyFilters, cascade, emptyFilters } from './filters.js';
import { getFilters, getSort, setFilters, setSort, subscribe } from './store.js';
import { app, inspectorOf } from './data.js';

export function ornament(size = 16) {
  return h('div', { class: 'ornament', 'aria-hidden': 'true' }, h('i'), bicIcon('croissant-line', size), h('i'));
}

/** Grade numeral, coloured by tone, with an accessible label. */
export function gradeNumeral(grade, cls = '') {
  return h('span', { class: `grade-num tone-${gradeTone(grade)} ${cls}`.trim(), 'aria-label': gradeAria(grade), text: displayGrade(grade) });
}

export function gradeMarkWithLabel(grade, size) {
  const el = gradeMarkIcon(grade, size);
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', gradeAria(grade));
  el.querySelector('svg')?.removeAttribute('aria-hidden');
  return el;
}

export function quoted(text) {
  return t().locale.startsWith('de') ? `„${text}“` : `“${text}”`;
}

export function placeLine(place, ...extra) {
  return [place.city, countryName(place.country), ...extra].filter(Boolean).join(' · ');
}

// ---------- Filter controls ----------

const SORT_ICONS = { best: 'arrow-up-narrow-wide', worst: 'arrow-down-wide-narrow', az: 'arrow-down-a-z', za: 'arrow-up-z-a' };

export function filterButton(view, places, { compact = false } = {}) {
  const n = panelFilterCount(getFilters());
  const btn = h(
    'button',
    { type: 'button', class: `btn btn-filter${compact ? ' btn-compact' : ''}`, 'aria-haspopup': 'dialog', 'data-testid': 'filter-button' },
    uiIcon('funnel', compact ? 14 : 15),
    h('span', { text: t().filter }),
    n ? h('span', { class: 'badge', 'aria-label': t().filterCount(n), text: String(n) }) : null,
  );
  btn.addEventListener('click', () => openFilterPanel(view, places, btn));
  return btn;
}

export function gradeChips(view, { compact = false, label = false } = {}) {
  const f = getFilters();
  const d = t();
  return h(
    'div',
    { class: `grade-chips${compact ? ' compact' : ''}`, role: 'group', 'aria-label': d.grade },
    label ? h('span', { class: 'chip-label muted', text: d.grade }) : null,
    [1, 2, 3, 4, 5, 6].map((n) => {
      const on = f.grades.includes(n);
      return h('button', {
        type: 'button',
        class: `chip${on ? ' on' : ''}`,
        'aria-pressed': on ? 'true' : 'false',
        'aria-label': n === 6 ? d.gradeChip6 : d.gradeChip(n),
        text: String(n),
        onclick: () => {
          const grades = on ? f.grades.filter((g) => g !== n) : [...f.grades, n].sort();
          setFilters({ grades }, view);
        },
      });
    }),
  );
}

/** Removable chips for every active panel filter, plus "Clear all". */
export function activeFilterChips(view, { countLine } = {}) {
  const f = getFilters();
  const d = t();
  const chips = [];
  const add = (label, reset) => chips.push(
    h('button', { type: 'button', class: 'tag tag-filter', 'aria-label': d.removeFilter(label), onclick: () => setFilters(reset, view) },
      h('span', { text: label }), uiIcon('x', 12)),
  );
  const without = (key, v) => cascade(app.doc.places, { ...f, [key]: f[key].filter((x) => x !== v) });
  for (const c of f.continents) add(continentName(c), without('continents', c));
  for (const c of f.countries) add(countryName(c), without('countries', c));
  for (const c of f.cities) add(c.slice(3), without('cities', c));
  if (f.year && f.month) add(d.chipMonth(formatMonth(Number(f.year), Number(f.month), true)), { year: '', month: '' });
  else if (f.year) add(d.chipYear(f.year), { year: '', month: '' });
  if (f.photo) add(d.chipPhoto, { photo: false });
  if (f.multi) add(d.chipMulti, { multi: false });
  if (f.inspector) add(d.chipInspector(inspectorOf(f.inspector).name), { inspector: '' });
  if (!chips.length && !countLine) return null;
  return h(
    'div',
    { class: 'active-chips', role: chips.length ? 'group' : null, 'aria-label': chips.length ? d.activeFilters : null },
    chips,
    chips.length && !countLine
      ? h('button', { type: 'button', class: 'link small', text: d.clearAll, onclick: () => setFilters({ ...emptyFilters(), grades: f.grades }, view) })
      : null,
    countLine ? h('span', { class: 'muted small', text: countLine }) : null,
  );
}

export function sortSelect(view) {
  const d = t();
  const s = getSort();
  const labels = { best: d.sortBest, worst: d.sortWorst, az: d.sortAZ, za: d.sortZA };
  const select = h(
    'select',
    { class: 'select-native', 'aria-label': d.sort, 'data-testid': 'sort' },
    Object.entries(labels).map(([v, label]) => h('option', { value: v, selected: v === s, text: label })),
  );
  select.addEventListener('change', () => setSort(select.value, view));
  // The visible face of the select: icon + active option, with the native picker on top of it.
  return h(
    'label',
    { class: 'select sort-select' },
    h('span', { class: 'visually-hidden', text: d.sort }),
    h('span', { class: 'select-face', 'aria-hidden': 'true' }, uiIcon(SORT_ICONS[s], 14), h('span', { text: s === 'best' ? d.sortBestShort : labels[s] })),
    uiIcon('chevron-down', 14),
    select,
  );
}

function labelledSelect(label, value, options, onChange, { disabled = false, testid } = {}) {
  const select = h(
    'select',
    { class: 'select-native', disabled, 'data-testid': testid },
    options.map(([v, text]) => h('option', { value: v, selected: v === value, text })),
  );
  select.addEventListener('change', () => onChange(select.value));
  const current = options.find(([v]) => v === value) || options[0];
  return h(
    'label',
    { class: `select${disabled ? ' disabled' : ''}` },
    h('span', { class: 'visually-hidden', text: label }),
    h('span', { class: 'select-face', 'aria-hidden': 'true' }, h('span', { text: current[1] })),
    uiIcon('chevron-down', 14),
    select,
  );
}

function checkbox(label, checked, onChange, testid) {
  const input = h('input', { type: 'checkbox', checked, 'data-testid': testid });
  input.addEventListener('change', () => onChange(input.checked));
  return h('label', { class: 'check' }, input, h('span', { text: label }));
}

/** Longer lists get a search field. */
const FACET_SEARCH_FROM = 12;
const plain = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** City options by name; the country is added where two cities share a name. */
function cityOptions(keys) {
  const name = (k) => k.slice(3);
  return keys.map((k) => [k, keys.filter((x) => name(x) === name(k)).length > 1 ? `${name(k)} (${countryName(k.slice(0, 2))})` : name(k)]);
}

/** The filter panel: a bottom sheet on phones, a popover on larger screens. Changes apply live. */
export function openFilterPanel(view, places, anchor) {
  const d = t();
  const wide = window.matchMedia('(min-width: 768px)').matches;
  const dlg = h('dialog', { class: `filter-panel${wide ? ' popover' : ' sheet'}`, 'aria-labelledby': 'filter-title', 'data-testid': 'filter-panel' });
  const body = h('div', { class: 'filter-body' });
  const close = () => {
    dlg.close();
    dlg.remove();
    unsubscribe();
    anchor?.focus();
  };

  // Which sections are open and what is typed in their search fields: kept while the panel updates.
  const open = new Set(['continents', 'countries', 'cities'].filter((k) => getFilters()[k].length));
  const typed = {};

  /** One level of the location filter: a row that opens a list of checkboxes and stays open while he ticks. */
  const section = (key, testid, label, allLabel, options) => {
    const chosen = getFilters()[key];
    const sorted = options.sort((a, b) => collator().compare(a[1], b[1]));
    const names = sorted.filter(([v]) => chosen.includes(v)).map(([, name]) => name);
    const summary = !names.length ? allLabel : names.length < 3 ? names.join(', ') : d.nSelected(names.length);
    const isOpen = open.has(key);
    const toggle = h('button', { type: 'button', class: 'facet-toggle', 'aria-expanded': String(isOpen), 'aria-controls': `${testid}-list`, 'data-testid': testid, onclick: () => {
      if (isOpen) open.delete(key);
      else open.add(key);
      refresh();
    } }, h('span', { class: 'facet-label', text: label }), h('span', { class: `facet-summary${names.length ? ' on' : ''}`, text: summary }), uiIcon('chevron-down', 14));
    if (!isOpen) return h('div', { class: 'facet' }, toggle);
    const boxes = sorted.map(([v, name]) => checkbox(name, chosen.includes(v), (on) => {
      const now = getFilters();
      setFilters(cascade(places, { ...now, [key]: on ? [...now[key], v] : now[key].filter((x) => x !== v) }), view);
    }, `${testid}-${v}`));
    const narrow = () => {
      const q = plain(typed[key] || '');
      boxes.forEach((b, i) => (b.hidden = !plain(sorted[i][1]).includes(q)));
    };
    const search = sorted.length > FACET_SEARCH_FROM
      ? h('div', { class: 'field' }, uiIcon('search', 15), h('input', { type: 'search', class: 'field-input', value: typed[key] || '', 'aria-label': d.searchIn(label), placeholder: d.searchIn(label), autocomplete: 'off', 'data-testid': `${testid}-search`, oninput: (e) => {
        typed[key] = e.target.value;
        narrow();
      } }))
      : null;
    narrow();
    return h('div', { class: 'facet open' }, toggle,
      h('fieldset', { id: `${testid}-list` }, h('legend', { class: 'visually-hidden', text: label }), search,
        h('div', { class: 'facet-options', 'data-scroll': key }, boxes)));
  };

  const render = () => {
    const f = getFilters();
    const fa = facets(places, f);
    const set = (next) => setFilters(cascade(places, { ...getFilters(), ...next }), view);
    const col = collator();
    const shown = applyFilters(places, f).length;
    clear(body).append(
      h('div', { class: 'filter-head' },
        h('h2', { id: 'filter-title', class: 'serif', text: d.filter }),
        h('button', { type: 'button', class: 'icon-btn', 'aria-label': d.close, onclick: close }, uiIcon('x', 18))),
      h('p', { class: 'kicker', text: d.location }),
      h('div', { class: 'stack' },
        section('continents', 'f-continent', d.continentLabel, d.allContinents, fa.continents.map((c) => [c, continentName(c)])),
        section('countries', 'f-country', d.countryLabel, d.allCountries, fa.countries.map((c) => [c, countryName(c)])),
        section('cities', 'f-city', d.cityLabel, d.allCities, cityOptions(fa.cities))),
      h('p', { class: 'kicker', text: d.inspectedIn }),
      h('div', { class: 'row-2' },
        labelledSelect(d.yearLabel, f.year, [['', d.allYears], ...fa.years.map((y) => [y, y])], (v) => set({ year: v, month: '' }), { testid: 'f-year' }),
        labelledSelect(d.monthLabel, f.month, [['', d.allMonths], ...fa.months.map((m) => [String(m), monthName(m)])], (v) => set({ month: v }),
          { disabled: !f.year, testid: 'f-month' })),
      h('p', { class: 'kicker', text: d.more }),
      h('div', { class: 'stack' },
        checkbox(d.withPhoto, f.photo, (v) => set({ photo: v }), 'f-photo'),
        checkbox(d.multiple, f.multi, (v) => set({ multi: v }), 'f-multi')),
      fa.inspectors.length > 1
        ? [h('p', { class: 'kicker', text: d.inspector }),
          labelledSelect(d.inspector, f.inspector, [['', d.allInspectors], ...fa.inspectors.map((i) => [i, inspectorOf(i).name])], (v) => set({ inspector: v }))]
        : null,
      h('div', { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn', text: d.clearAll, onclick: () => setFilters({ ...emptyFilters(), grades: f.grades }, view) }),
        h('button', { type: 'button', class: 'btn btn-primary grow', 'data-testid': 'show-places', text: d.showPlaces(shown), onclick: close })),
    );
  };

  /** Updates the panel without moving anything under his finger. */
  const refresh = () => {
    const focused = document.activeElement?.dataset?.testid;
    const scrolled = [...body.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, el.scrollTop]);
    const top = [dlg.scrollTop, body.scrollTop];
    render();
    for (const [key, y] of scrolled) {
      const el = body.querySelector(`[data-scroll="${key}"]`);
      if (el) el.scrollTop = y;
    }
    if (focused) body.querySelector(`[data-testid="${focused}"]`)?.focus({ preventScroll: true });
    [dlg.scrollTop, body.scrollTop] = top;
  };
  const unsubscribe = subscribe(refresh);
  render();
  dlg.append(body);
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });
  document.body.append(dlg);
  if (wide && anchor) {
    const r = anchor.getBoundingClientRect();
    dlg.style.top = `${r.bottom + window.scrollY + 6}px`;
    dlg.style.left = `${Math.max(8, r.left + window.scrollX)}px`;
  }
  dlg.showModal();
  body.querySelector('.facet-toggle').focus();
}
