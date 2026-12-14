// About the Bureau, and Imprint & privacy.
import { h } from '../dom.js';
import { t } from '../i18n.js';
import { bicIcon, gradeMarkIcon } from '../icons.js';
import { GRADES } from '../shared/grades.js';
import { gradeNumeral, ornament } from '../components.js';
import { gradeWord } from '../i18n.js';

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
    h('h2', { class: 'serif', text: l.imprintTitle }),
    h('p', { text: l.imprintText }),
    h('p', { class: 'placeholder', text: l.imprintPlaceholder }),
    h('h2', { class: 'serif', text: l.contactTitle }),
    h('p', { class: 'placeholder', text: l.contactPlaceholder }),
    h('h2', { class: 'serif', text: l.privacyTitle }),
    l.privacyText.map((p) => h('p', { text: p })),
    h('h3', { class: 'kicker', text: l.thirdTitle }),
    h('ul', {}, l.third.map((p) => h('li', { text: p }))),
    h('h2', { class: 'serif', text: l.googleTitle }),
    h('p', { text: l.googleTerms }),
    h('ul', {},
      h('li', {}, h('a', { href: 'https://maps.google.com/help/terms_maps/', rel: 'noopener', target: '_blank', text: l.googleTermsLink })),
      h('li', {}, h('a', { href: 'https://policies.google.com/privacy', rel: 'noopener', target: '_blank', text: l.googlePrivacyLink })))));
}
