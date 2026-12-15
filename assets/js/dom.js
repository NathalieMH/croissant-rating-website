// Tiny DOM helper. All text goes through textContent; nothing user-supplied is ever parsed as HTML.
import { t } from './i18n.js';

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  appendList(el, children);
  return el;
}

/** Appends children, skipping null/false (unlike Element.append, which would print "null"). */
export function append(el, ...children) {
  return appendList(el, children);
}

function appendList(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === undefined || c === null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return { append: (...c) => appendList(el, c) };
}

/** A modal confirmation. Resolves true when confirmed. */
export function confirmDialog({ title, text, note, confirmLabel, cancelLabel, destructive = false }) {
  return new Promise((resolve) => {
    const d = t();
    const dlg = h('dialog', { class: 'dialog', 'aria-labelledby': 'dlg-title' });
    const done = (v) => {
      dlg.close();
      dlg.remove();
      resolve(v);
    };
    append(dlg,
      h('h2', { id: 'dlg-title', class: 'dialog-title', text: title || text }),
      title ? h('p', { text }) : null,
      note ? h('p', { class: 'muted small', text: note }) : null,
      h(
        'div',
        { class: 'btn-row' },
        h('button', { type: 'button', class: 'btn', onclick: () => done(false), text: cancelLabel || d.cancel }),
        h('button', { type: 'button', class: destructive ? 'btn btn-destructive' : 'btn btn-primary', onclick: () => done(true), text: confirmLabel }),
      ),
    );
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      done(false);
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

/** A short status message for screen readers and sighted users. */
export function toast(message, { timeout = 4000 } = {}) {
  const region = document.getElementById('toast');
  region.textContent = message;
  region.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => region.classList.remove('show'), timeout);
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
