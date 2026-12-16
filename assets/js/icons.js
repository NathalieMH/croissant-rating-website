// Croissant icons are loaded from the final SVG files in assets/icons/ and used unchanged.
// UI icons are inlined from Lucide (ISC license, see LICENSES.md).
import { gradeMark, gradeTone, gradeGroup } from './shared/grades.js';

const BIC = ['croissant-line', 'croissant-solid', 'croissant-engraved', 'seal', 'grade-1plus', 'grade-1', 'grade-1minus', 'grade-2', 'grade-3', 'grade-4'];
const svgText = {};

export async function loadIcons() {
  await Promise.all(
    BIC.map(async (name) => {
      const res = await fetch(`assets/icons/${name}.svg`);
      if (!res.ok) throw new Error(`icon ${name}: HTTP ${res.status}`);
      svgText[name] = (await res.text()).trim();
    }),
  );
}

const LUCIDE = {
  'map-pin': '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
  navigation: '<path d="M10.03 15.76a3 3 0 0 0-1.8-1.8l-5.71-2.08a1 1 0 0 1 .1-1.8l17-7a1 1 0 0 1 1.3 1.3l-7 17a1 1 0 0 1-1.86-.04z"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  'arrow-up-narrow-wide': '<path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="M11 12h4"/><path d="M11 16h7"/><path d="M11 20h10"/>',
  'arrow-down-wide-narrow': '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/>',
  'calendar-arrow-down': '<path d="m15 18 3 3v-6"/><path d="m18 21 3-3"/><path d="M21 12.343V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7.37"/><path d="M16 2v3"/><path d="M3 9h18"/><path d="M8 2v3"/>',
  'calendar-arrow-up': '<path d="m15 18 3-3 3 3"/><path d="M18 21v-6"/><path d="M21 12.343V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7"/><path d="M16 2v3"/><path d="M3 9h18"/><path d="M8 2v3"/>',
  'arrow-down-a-z': '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M20 8h-5"/><path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10"/><path d="M15 14h5l-5 6h5"/>',
  'arrow-up-z-a': '<path d="m3 8 4-4 4 4"/><path d="M7 4v16"/><path d="M15 4h5l-5 6h5"/><path d="M15 20v-3.5a2.5 2.5 0 0 1 5 0V20"/><path d="M20 18h-5"/>',
  funnel: '<path d="M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"/>',
  pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  'trash-2': '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  'share-2': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  'log-out': '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
};

function sized(svg, size) {
  return svg.replace(/width="\d+"/, `width="${size}"`).replace(/height="\d+"/, `height="${size}"`).replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
}

/** A croissant-system icon element. */
export function bicIcon(name, size = 24, cls = '') {
  const span = document.createElement('span');
  span.className = `ico ${cls}`.trim();
  span.innerHTML = sized(svgText[name], size);
  return span;
}

/** The inspector's account: a Pac-Man about to eat the Bureau's croissant. */
export function accountIcon(size = 26) {
  const span = document.createElement('span');
  span.className = 'ico';
  const croissant = svgText['croissant-solid'].replace('width="24" height="24"', 'x="16" y="4" width="14" height="14"');
  span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((size * 32) / 22)}" height="${size}" viewBox="0 0 32 22" aria-hidden="true" focusable="false">`
    + '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M18.37 5.84A9 9 0 1 0 18.37 16.16L11 11Z"/>'
    + `<circle cx="11.5" cy="6" r="1.3" fill="currentColor"/><g transform="rotate(-90 23 11)">${croissant}</g></svg>`;
  return span;
}

/** A Lucide UI icon element. */
export function uiIcon(name, size = 16) {
  const span = document.createElement('span');
  span.className = 'ico';
  span.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${LUCIDE[name]}</svg>`;
  return span;
}

/** Grade mark for a grade, or an empty placeholder of the same size for 5 and 6. */
export function gradeMarkIcon(grade, size = 36) {
  const mark = gradeMark(grade);
  if (!mark) {
    const s = document.createElement('span');
    s.className = 'ico mark-none';
    s.style.width = `${size}px`;
    s.style.height = `${size}px`;
    return s;
  }
  return bicIcon(mark, size, `tone-${gradeTone(grade)}`);
}

// ---------- Map pins (lookbook design: teardrop pin, solid croissant in white, rays for 1+, 1, 1−) ----------

const COLORS = { red: '#B3261E', navy: '#1E2A44', gray: '#8A8F99' };
/** The same three tones as greys, for the neighbours on a verdict's mini map. */
const MUTED = { red: '#5A5F69', navy: '#7C818B', gray: '#A9ADB5' };
const PIN_PATH = 'M12 0C5.4 0 0 5.4 0 12C0 21 12 32 12 32S24 21 24 12C24 5.4 18.6 0 12 0Z';

function rays(color, n, r1, r2, w, off, taper, alt) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = ((off + (i * 360) / n) * Math.PI) / 180;
    const c = Math.cos(a);
    const si = Math.sin(a);
    const f = (v) => v.toFixed(2);
    if (taper) {
      const rr = i % 2 ? alt : r2;
      const ww = i % 2 ? w * 0.7 : w;
      s += `<polygon fill="${color}" points="${f(12 + r1 * c - si * ww)},${f(12 + r1 * si + c * ww)} ${f(12 + rr * c)},${f(12 + rr * si)} ${f(12 + r1 * c + si * ww)},${f(12 + r1 * si - c * ww)}"/>`;
    } else {
      s += `<line stroke="${color}" stroke-width="${w}" stroke-linecap="round" x1="${f(12 + r1 * c)}" y1="${f(12 + r1 * si)}" x2="${f(12 + r2 * c)}" y2="${f(12 + r2 * si)}"/>`;
    }
  }
  return s;
}

/** The solid croissant drawn white, with its cuts in the pin colour so the segments stay visible. */
function solidOn(color) {
  return svgText['croissant-solid']
    .replace(/<svg[^>]*>/, '')
    .replace('</svg>', '')
    .replace(/currentColor/g, '#fff')
    .replace('stroke="#fff" stroke-width="1.25"', `stroke="${color}" stroke-width="1.25"`);
}

export function pinSvgInner(grade, muted = false) {
  const group = gradeGroup(grade);
  const color = (muted ? MUTED : COLORS)[gradeTone(grade)];
  if (group >= 4) {
    const head = group === 4 ? `<g transform="translate(4.6 4.4) scale(.62)">${solidOn(color)}</g>` : '<circle cx="12" cy="12" r="3.6" fill="#fff"/>';
    return `<path fill="${color}" d="${PIN_PATH}"/>${head}`;
  }
  let r = '';
  if (grade === '1+') r = rays(color, 16, 13.5, 19.5, 1.6, -90, true, 16.8);
  else if (grade === '1') r = rays(color, 8, 14, 18, 1.6, -90);
  else if (grade === '1-') r = rays(color, 8, 14, 16.5, 1.3, -67.5);
  return `${r}<path fill="${color}" d="${PIN_PATH}"/><g transform="translate(4.6 4.4) scale(.62)">${solidOn(color)}</g>`;
}

/** Size and layering of a pin: top tier larger and on top, gray smaller and below. */
export function pinMetrics(grade, size) {
  const group = gradeGroup(grade);
  const top = group === 1;
  const scale = top ? 1.1 : group >= 4 ? 0.75 : 1;
  const box = size || Math.round(44 * scale);
  // The pin's tip is at (12, 32) inside a -10..34 viewBox: 22/44 across, 42/44 down.
  return { box, anchor: [box / 2, Math.round((42 / 44) * box)], zIndexOffset: top ? 1000 : group >= 4 ? -1000 : 0 };
}

export function pinSvg(grade, { muted = false, size } = {}) {
  const { box } = pinMetrics(grade, size);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="-10 -10 44 44" aria-hidden="true">${pinSvgInner(grade, muted)}</svg>`;
}
