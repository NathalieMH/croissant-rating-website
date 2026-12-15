import { h, clear } from './dom.js';
import { t, detectLanguage, setLanguage, getLanguage } from './i18n.js';
import { loadIcons, bicIcon, accountIcon } from './icons.js';
import { parseHash, readFromUrl, queryString } from './store.js';
import { app, loadPublic, loadLatest, loadInspector } from './data.js';
import { renderBrowse, leaveBrowse } from './views/browse.js';
import { renderPlace, renderNotFound, leavePlace } from './views/place.js';
import { renderLog, leaveLog } from './views/log.js';
import { renderLogin, renderEnroll, renderRecover } from './views/auth.js';
import { renderAbout, renderLegal } from './views/pages.js';

const root = document.getElementById('app');
let lastListView = 'map';

function header(compact) {
  const d = t();
  const other = getLanguage() === 'de' ? 'en' : 'de';
  const toggle = h('button', { type: 'button', class: 'lang', 'data-testid': 'lang-toggle', 'aria-label': `${d.language}: ${d.switchTo}`, lang: other },
    h('b', { text: getLanguage().toUpperCase() }), h('span', { class: 'sep', text: '|' }), h('span', { text: other.toUpperCase() }));
  toggle.addEventListener('click', () => switchLanguage(other));
  return h('header', { class: `site-header${compact ? ' compact' : ''}` },
    h('a', { class: 'brand', href: '#/map' },
      bicIcon('seal', compact ? 30 : 40, 'brand-seal'),
      h('span', { class: 'brand-text' },
        h('span', { class: 'brand-name serif', text: d.siteName }),
        h('span', { class: 'tagline muted', text: d.tagline }))),
    toggle);
}

function footer() {
  const d = t();
  return h('footer', { class: 'site-footer' },
    h('nav', { class: 'footer-links' },
      h('a', { href: '#/about', text: d.footerAbout }),
      h('a', { href: '#/legal', text: d.footerLegal }),
      h('a', { class: 'account', href: '#/login', 'data-testid': 'inspector-access' }, accountIcon(), h('span', { text: app.inspector ? d.accountOf(app.inspector.name) : d.inspectorAccess }))));
}

function switchLanguage(lang) {
  setLanguage(lang, { remember: true });
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
  }
  render();
}

function render() {
  leaveBrowse();
  leaveLog();
  leavePlace();
  const { route, params } = parseHash();
  const [name, ...rest] = route;
  const d = t();
  document.title = d.siteName;
  clear(root);
  const main = h('main', { id: 'main', tabindex: '-1' });
  const showHeader = !['place', 'log', 'edit'].includes(name);
  root.append(h('a', { class: 'skip-link', href: '#main', text: d.skipToContent, onclick: (e) => { e.preventDefault(); main.focus(); } }));
  if (showHeader) root.append(header(name === 'map' || name === 'rankings'));
  root.append(main);

  if (name === 'map' || name === 'rankings') {
    readFromUrl(params);
    lastListView = name;
    renderBrowse(main, name);
  } else if (name === 'place' && rest[0]) {
    renderPlace(main, rest[0], { backHref: `#/${lastListView}${queryString()}` });
  } else if (name === 'log' || name === 'edit') {
    if (!app.inspector) {
      location.replace('#/login');
      return;
    }
    renderLog(main, route, params);
  } else if (name === 'login') {
    renderLogin(main);
  } else if (name === 'enroll' && rest[0]) {
    renderEnroll(main, rest[0]);
  } else if (name === 'recover') {
    renderRecover(main);
  } else if (name === 'about') {
    renderAbout(main);
  } else if (name === 'legal') {
    renderLegal(main);
  } else {
    renderNotFound(main);
  }
  root.append(footer());
  if (!['map', 'rankings'].includes(name)) window.scrollTo(0, 0);
}

async function boot() {
  setLanguage(detectLanguage());
  root.append(h('p', { class: 'loading muted', role: 'status', text: t().loading }));
  await loadIcons();
  try {
    if (await loadInspector()) await loadLatest();
    else await loadPublic();
  } catch (e) {
    console.warn('Falling back to the public register:', e);
    try {
      await loadPublic();
    } catch (err) {
      clear(root).append(h('p', { class: 'loading', role: 'alert', text: t().loadError }));
      throw err;
    }
  }
  window.addEventListener('hashchange', render);
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
}

boot();
