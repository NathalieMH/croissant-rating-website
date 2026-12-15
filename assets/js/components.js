// Building blocks shared by several views.
import { h, clear } from './dom.js';
import { t, formatMonth, countryName, continentName, monthName, gradeAria, collator } from './i18n.js';
import { bicIcon, uiIcon, gradeMarkIcon } from './icons.js';
import { displayGrade, gradeTone } from './shared/grades.js';
import { facets, panelFilterCount, applyFilters, cascade, emptyFilters } from './filters.js';
import { getFilters, getSort, setFilters, setSort, subscribe } from './store.js';
import { inspectorOf } from './data.js';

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
  if (f.continent) add(continentName(f.continent), { continent: '', countries: [], city: '' });
  for (const c of f.countries) add(countryName(c), { countries: f.countries.filter((x) => x !== c), city: '' });
  if (f.city) add(f.city, { city: '' });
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
        labelledSelect(d.continentLabel, f.continent, [['', d.allContinents], ...fa.continents.map((c) => [c, continentName(c)]).sort((a, b) => col.compare(a[1], b[1]))],
          (v) => set({ continent: v }), { testid: 'f-continent' }),
        labelledSelect(d.countryLabel, '', [['', f.countries.length ? d.addCountry : d.allCountries],
          ...fa.countries.filter((c) => !f.countries.includes(c)).map((c) => [c, countryName(c)]).sort((a, b) => col.compare(a[1], b[1]))],
          (v) => set({ countries: [...f.countries, v], city: '' }), { testid: 'f-country', disabled: fa.countries.every((c) => f.countries.includes(c)) }),
        f.countries.length
          ? h('div', { class: 'chosen', 'data-testid': 'f-countries' }, f.countries.map((c) => h('button', {
            type: 'button', class: 'tag tag-filter', 'aria-label': d.removeFilter(countryName(c)),
            onclick: () => set({ countries: f.countries.filter((x) => x !== c), city: '' }),
          }, h('span', { text: countryName(c) }), uiIcon('x', 12))))
          : null,
        labelledSelect(d.cityLabel, f.city, [['', d.allCities], ...fa.cities.sort(col.compare).map((c) => [c, c])],
          (v) => set({ city: v }), { testid: 'f-city' })),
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

  const unsubscribe = subscribe(() => {
    const focused = document.activeElement?.dataset?.testid;
    render();
    if (focused) body.querySelector(`[data-testid="${focused}"]`)?.focus();
  });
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
  body.querySelector('select')?.focus();
}
