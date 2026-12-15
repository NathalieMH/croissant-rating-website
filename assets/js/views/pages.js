// About the Bureau, and Imprint & privacy.
import { h } from '../dom.js';
import { t } from '../i18n.js';
import { bicIcon, gradeMarkIcon } from '../icons.js';
import { GRADES } from '../shared/grades.js';
import { gradeNumeral, ornament } from '../components.js';
import { gradeWord } from '../i18n.js';

const ISSUES_URL = 'https://github.com/NathalieMH/croissant-rating-website/issues';

export function renderAbout(root) {
  const a = t().about;
  const scale = h('ul', { class: 'scale' },
    GRADES.map((g) => h('li', {}, gradeMarkIcon(g, 32), gradeNumeral(g), h('span', { class: 'small', text: gradeWord(g) }))));
  root.append(h('article', { class: 'prose narrow' },
    h('img', { class: 'seal-large', src: 'assets/icons/seal-large.svg', alt: '', width: 160, height: 160 }),
    h('h1', { class: 'serif', text: a.title }),
    a.intro.map((p) => h('p', { text: p })),
    ornament(16),
    h('h2', { class: 'serif', text: a.scaleTitle }),
    h('p', { text: a.scaleText }),
    scale,
    h('h2', { class: 'serif', text: a.methodTitle }),
    h('ol', { class: 'method' }, a.method.map((m) => h('li', { text: m }))),
    ornament(16),
    h('h2', { class: 'serif', text: a.creditsTitle }),
    h('p', { class: 'small muted', text: a.credits }),
    h('div', { class: 'about-mark', 'aria-hidden': 'true' }, bicIcon('croissant-engraved', 72))));
}

export function renderLegal(root) {
  const l = t().legal;
  root.append(h('article', { class: 'prose narrow' },
    h('h1', { class: 'serif', text: l.title }),
    h('p', { text: l.siteText }),
    l.privacyText.map((p) => h('p', { text: p })),
    h('h3', { class: 'kicker', text: l.thirdTitle }),
    h('ul', {}, l.third.map((p) => h('li', { text: p }))),
    h('h3', { class: 'kicker', text: l.correctionsTitle }),
    h('p', { text: l.correctionsText }),
    h('p', {}, h('a', { class: 'link', href: ISSUES_URL, target: '_blank', rel: 'noopener', text: l.correctionsLink }))));
}
