// Inspector access: passkey sign-in, enrollment by invite link, recovery code.
import { h, clear, confirmDialog, toast } from '../dom.js';
import { t, getLanguage, setLanguage } from '../i18n.js';
import { bicIcon } from '../icons.js';
import { call, setSession, clearSession, workerConfigured } from '../api.js';
import { app, loadInspector, loadLatest, loadPublic, adoptDoc } from '../data.js';
import { errorMessage } from './errors.js';

/** The Chief Croissant Inspector, welcomed as the Bureau's only one. */
const SOLE_INSPECTOR = 'alexander';

let webauthnLoader = null;
function webauthn() {
  webauthnLoader ||= new Promise((resolve, reject) => {
    if (window.SimpleWebAuthnBrowser) return resolve(window.SimpleWebAuthnBrowser);
    const s = document.createElement('script');
    s.src = 'assets/vendor/simplewebauthn/browser.umd.min.js';
    s.onload = () => resolve(window.SimpleWebAuthnBrowser);
    s.onerror = () => reject(new Error('webauthn library could not be loaded'));
    document.head.append(s);
  });
  return webauthnLoader;
}

function passkeyError(e) {
  const d = t();
  if (e && (e.name === 'NotAllowedError' || e.name === 'AbortError')) return d.passkeyCancelled;
  return e && e.status ? errorMessage(e) : d.loginFailed;
}

async function afterSignIn(res) {
  setSession({ token: res.token, expires: res.expires });
  await loadInspector();
  await loadLatest();
}

function shell(root, title, ...content) {
  root.append(h('section', { class: 'auth narrow' }, bicIcon('seal', 64, 'auth-seal'), h('h1', { class: 'serif', text: title }), content));
}

export function renderLogin(root) {
  const d = t();
  if (!workerConfigured()) return shell(root, d.loginTitle, h('p', { class: 'muted', text: d.workerMissing }));
  if (app.inspector) return renderSignedIn(root);
  const status = h('p', { class: 'form-status small', role: 'status' });
  const btn = h('button', { type: 'button', class: 'btn btn-primary btn-block btn-large', 'data-testid': 'login', text: d.loginButton });
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.textContent = '';
    try {
      const { startAuthentication } = await webauthn();
      const opts = await call('/auth/login/options', { method: 'POST', body: {}, auth: false });
      const response = await startAuthentication({ optionsJSON: opts.options });
      const res = await call('/auth/login/verify', { method: 'POST', body: { challengeId: opts.challengeId, response }, auth: false });
      await afterSignIn(res);
      location.hash = '#/map';
    } catch (e) {
      status.textContent = passkeyError(e);
      btn.disabled = false;
    }
  });
  shell(root, d.loginTitle, h('p', { class: 'muted', text: d.loginText }), btn, status,
    h('p', {}, h('a', { class: 'link small', href: '#/recover', text: d.useRecovery })));
}

function renderSignedIn(root) {
  const d = t();
  const hasDemo = app.doc.places.some((p) => p.demo);
  shell(root, d.accountTitle,
    h('p', { 'data-testid': 'signed-in', text: d.signedInAs(app.inspector.name) }),
    h('div', { class: 'stack' },
      h('a', { class: 'btn btn-primary', href: '#/log', text: d.logInspection }),
      hasDemo ? h('button', { type: 'button', class: 'btn', 'data-testid': 'remove-demo', text: d.removeDemo, onclick: removeDemo }) : null,
      h('button', { type: 'button', class: 'btn', 'data-testid': 'logout', text: d.logout, onclick: logout }),
      h('button', { type: 'button', class: 'btn', text: d.revokeAll, onclick: revokeAll })));
}

async function removeDemo() {
  const d = t();
  if (!(await confirmDialog({ text: d.removeDemoConfirm, note: d.gitNote, confirmLabel: d.removeButton, destructive: true }))) return;
  try {
    adoptDoc((await call('/api/demo/remove', { method: 'POST', body: {} })).doc);
    toast(d.publicUpdateNote);
    location.hash = '#/map';
  } catch (e) {
    toast(errorMessage(e));
  }
}

export async function logout() {
  clearSession();
  app.inspector = null;
  await loadPublic();
  location.hash = '#/map';
}

async function revokeAll() {
  const d = t();
  if (!(await confirmDialog({ text: d.revokeAllConfirm, confirmLabel: d.revokeAll }))) return;
  try {
    await call('/auth/revoke-all', { method: 'POST', body: {} });
  } finally {
    await logout();
  }
}

/** Shows the recovery code once, with a print button. */
function showRecoveryCode(root, code, next) {
  const d = t();
  clear(root);
  shell(root, d.recoveryTitle,
    h('p', { text: d.recoveryText }),
    h('p', { class: 'recovery-code', 'data-testid': 'recovery-code', text: code }),
    h('div', { class: 'btn-row' },
      h('button', { type: 'button', class: 'btn grow', text: d.recoveryPrint, onclick: () => window.print() }),
      h('button', { type: 'button', class: 'btn btn-primary grow', 'data-testid': 'recovery-done', text: d.recoveryDone, onclick: next })));
}

async function register(body, status, root) {
  const { startRegistration } = await webauthn();
  const opts = await call('/auth/enroll/options', { method: 'POST', body, auth: false });
  const response = await startRegistration({ optionsJSON: opts.options });
  const res = await call('/auth/enroll/verify', { method: 'POST', body: { challengeId: opts.challengeId, response }, auth: false });
  await afterSignIn(res);
  status.textContent = t().enrollDone;
  if (res.recoveryCode) showRecoveryCode(root, res.recoveryCode, () => (location.hash = '#/map'));
  else location.hash = '#/map';
}

export async function renderEnroll(root, token) {
  const d = t();
  if (!workerConfigured()) return shell(root, d.enrollTitle, h('p', { class: 'muted', text: d.workerMissing }));
  const status = h('p', { class: 'form-status small', role: 'status' });
  const btn = h('button', { type: 'button', class: 'btn btn-primary btn-block btn-large', 'data-testid': 'enroll', text: d.enrollButton });
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    status.textContent = '';
    try {
      await register({ invite: token }, status, root);
      setLanguage(getLanguage(), { remember: true });
    } catch (e) {
      status.textContent = e && e.code === 'invalid_invite' ? d.inviteInvalid : passkeyError(e);
      btn.disabled = false;
    }
  });
  const setUp = () => [h('p', { class: 'muted', text: d.enrollText }), btn, status];
  let user;
  try {
    ({ user } = await call('/auth/enroll/invite', { method: 'POST', body: { invite: token }, auth: false }));
  } catch (e) {
    if (e.code === 'invalid_invite') return shell(root, d.enrollTitle, h('p', { 'data-testid': 'invite-invalid', text: d.inviteInvalid }));
    return shell(root, d.enrollTitle, setUp());
  }
  const sole = user.id === SOLE_INSPECTOR;
  shell(root, d.welcomeInspector(user.name),
    h('p', { class: 'kicker', text: d.onboardingKicker }),
    h('p', { 'data-testid': 'welcome', text: sole ? d.welcomeSole : d.welcomeGeneral }),
    h('div', { class: 'agenda' },
      sole ? null : h('h2', { class: 'kicker', text: d.agendaTitle }),
      h('ol', {}, d.agenda.map((step) => h('li', { text: step })))),
    setUp());
}

export function renderRecover(root) {
  const d = t();
  if (!workerConfigured()) return shell(root, d.recoveryTitle, h('p', { class: 'muted', text: d.workerMissing }));
  const status = h('p', { class: 'form-status small', role: 'status' });
  const user = h('input', { id: 'rec-user', class: 'field-input', autocomplete: 'username', autocapitalize: 'none', 'data-testid': 'recover-user' });
  const code = h('input', { id: 'rec-code', class: 'field-input mono', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', 'data-testid': 'recover-code' });
  const btn = h('button', { type: 'submit', class: 'btn btn-primary btn-block', 'data-testid': 'recover', text: d.recoverButton });
  const form = h('form', { class: 'stack' },
    h('label', { class: 'kicker', for: 'rec-user', text: d.recoveryInspectorId }), h('div', { class: 'field' }, user),
    h('label', { class: 'kicker', for: 'rec-code', text: d.recoveryCodeLabel }), h('div', { class: 'field' }, code),
    btn, status);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true;
    status.textContent = '';
    try {
      await register({ userId: user.value.trim().toLowerCase(), recoveryCode: code.value }, status, root);
    } catch (err) {
      status.textContent = err && err.code === 'invalid_recovery' ? d.recoveryInvalid : passkeyError(err);
      btn.disabled = false;
    }
  });
  shell(root, d.recoveryTitle, h('p', { class: 'muted', text: d.useRecovery }), form);
}
