import en from './i18n/en.js';
import de from './i18n/de.js';
import { gradeGroup, displayGrade } from './shared/grades.js';
import { storage } from './storage.js';

const DICTS = { en, de };
const KEY = 'bic.lang';
let lang = 'en';

/** URL ?lang= wins, then the stored choice, then the browser's first preferred language. */
export function detectLanguage(search = location.search, languages = navigator.languages) {
  const fromUrl = new URLSearchParams(search).get('lang');
  if (fromUrl === 'de' || fromUrl === 'en') return fromUrl;
  const stored = storage.get(KEY);
  if (stored === 'de' || stored === 'en') return stored;
  const first = (languages && languages[0]) || navigator.language || '';
  return first.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export function setLanguage(l, { remember = false } = {}) {
  lang = l === 'de' ? 'de' : 'en';
  document.documentElement.lang = lang;
  if (remember) storage.set(KEY, lang);
}

export function getLanguage() {
  return lang;
}

/** The active dictionary. */
export function t() {
  return DICTS[lang];
}

const cache = new Map();
function cached(key, make) {
  const k = `${lang}|${key}`;
  if (!cache.has(k)) cache.set(k, make());
  return cache.get(k);
}

/** "3 Nov 2026" / "3. Nov. 2026" for a YYYY-MM-DD string. */
export function formatDate(ymd) {
  const f = cached('date', () => new Intl.DateTimeFormat(t().locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }));
  return f.format(new Date(`${ymd}T00:00:00Z`));
}

/** "Nov 2026" / "Nov. 2026", or a full month name when long is set. */
export function formatMonth(year, month, long = false) {
  const f = cached(`month${long}`, () => new Intl.DateTimeFormat(t().locale, { month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' }));
  return f.format(new Date(Date.UTC(year, month - 1, 1)));
}

export function monthName(month) {
  const f = cached('monthName', () => new Intl.DateTimeFormat(t().locale, { month: 'long', timeZone: 'UTC' }));
  return f.format(new Date(Date.UTC(2026, month - 1, 1)));
}

/** "120 m", "2.4 km", "1,200 km" in the active language. */
export function formatDistance(m) {
  if (m < 1000) {
    const rounded = m < 100 ? Math.round(m / 5) * 5 : Math.round(m / 10) * 10;
    return `${new Intl.NumberFormat(t().locale).format(Math.max(rounded, 5))} m`;
  }
  const km = m / 1000;
  const f = new Intl.NumberFormat(t().locale, { maximumFractionDigits: km < 10 ? 1 : 0 });
  return `${f.format(km)} km`;
}

export function countryName(code) {
  if (!code) return '';
  const dn = cached('country', () => new Intl.DisplayNames([t().locale], { type: 'region' }));
  try {
    return dn.of(code) || code;
  } catch {
    return code;
  }
}

export function continentName(key) {
  return t().continents[key] || key;
}

/** "excellent plus", "sehr gut", "gut minus". */
export function gradeWord(g) {
  const d = t();
  const word = d.gradeWords[gradeGroup(g)];
  if (g.endsWith('+')) return `${word} ${d.plus}`;
  if (g.endsWith('-')) return `${word} ${d.minus}`;
  return word;
}

export function gradeAria(g) {
  return t().gradeAria(displayGrade(g), gradeWord(g));
}

export function collator() {
  return cached('collator', () => new Intl.Collator(t().locale, { sensitivity: 'base', numeric: true }));
}

export function number4(n) {
  return String(n).padStart(4, '0');
}
