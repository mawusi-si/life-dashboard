import { animal } from '../art/animals.js';
import { VIBES } from '../art/vibes.js';
import { api } from '../data/api.js';
import { h } from '../ui/dom.js';
import { btn, form, input, seg, submit } from '../ui/parts.js';
import { toast } from '../ui/moments.js';

const password = (label, name, auto) => input(label, name, { type: 'password', autocomplete: auto, required: true, maxlength: 200 });
const username = () => input('Username', 'username', { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', required: true, maxlength: 24 });

// Signing in, joining, and getting back in with the recovery code.
export function gatePage(app) {
  const { ui } = app, mode = ui.gate ?? 'in';
  const go = (next) => { ui.gate = next; ui.gateError = ''; ui.needCode = false; app.redraw(); };
  const send = (url, prepare = (v) => v) => async (values) => {
    if (ui.busy) return false;
    ui.busy = true; ui.gateError = ''; app.redraw();
    try {
      const answer = await api.post(url, prepare(values));
      ui.needCode = false;
      await app.enter(answer.username, answer.recovery);
      return true;
    } catch (e) {
      ui.needCode ||= e.code === 'need-code';
      ui.gateError = e.code === 'need-code' && !values.code ? '' : e.message;
      return false;
    } finally { ui.busy = false; app.redraw(); }
  };
  const same = (values) => { if (values.password !== values.again) throw new Error('The two passwords are not the same.'); return { username: values.username, password: values.password, recovery: values.recovery }; };
  const error = ui.gateError && h('p.error', { role: 'alert' }, ui.gateError), go2 = (label) => submit(ui.busy ? 'One moment…' : label, { disabled: ui.busy });
  const forms = {
    in: () => form(send('/api/login'), username(), password('Password', 'password', 'current-password'),
      ui.needCode && input('6-digit code from your authenticator app', 'code', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7, required: true }), error, go2('Sign in')),
    up: () => form(send('/api/signup', same), username(), password('Password, 12 characters or more', 'password', 'new-password'), password('Password again', 'again', 'new-password'),
      h('p.soft', 'Three or four random words make a strong password that is easy to remember.'), error, go2('Create my account'),
      h('small', 'Your entries are encrypted before they are stored. The person who runs this server holds the key, so they could technically read them. Only join if you trust them.')),
    lost: () => form(send('/api/recover', same), username(), input('Recovery code', 'recovery', { required: true, maxlength: 80, autocapitalize: 'characters', spellcheck: 'false' }), password('New password', 'password', 'new-password'), password('New password again', 'again', 'new-password'),
      h('p.soft', 'You got the code when you joined. It works once, and you’ll get a new one.'), error, go2('Set new password')),
  };
  return h('div.gate', h('div', h('div.pet', animal('giraffe', 'joyful', 3)), h('div.middle', h('h1', 'Life dashboard'), ui.sessionEnded && h('p', 'You were signed out. Sign in again to carry on.')),
    seg([['in', 'Sign in'], ['up', 'Join'], ['lost', 'Can’t get in']], mode, go), h('section.card', { key: mode }, forms[mode]())));
}

export function recoveryPage(app) {
  const { ui } = app;
  const copy = async () => { try { await navigator.clipboard.writeText(ui.recovery); toast('Copied. Keep it somewhere safe.'); } catch { toast('Copying isn’t allowed here. Write it down instead.'); } };
  return h('div.gate', h('div', h('section.card', h('h1', 'Keep this code safe'),
    h('p', 'If you forget your password, this code is the only way back in. There is no email reset. It is shown once, so write it down or put it in your password manager now.'), h('p.code', ui.recovery), btn('Copy the code', copy, { quiet: true }),
    form(() => { ui.recovery = null; app.redraw(); }, h('label.check', h('input', { type: 'checkbox', required: true }), 'I’ve saved my code'), submit('Carry on')))));
}

// The first visit: a name and a look. Nothing about the body is asked here.
export function helloPage(app) {
  const { ui } = app, vibe = ui.pickVibe ?? 'giraffe';
  return h('div.gate.wide', h('div', h('div.pet', animal(VIBES[vibe].animal, 'joyful', 3)), h('section.card', h('h1', 'Lovely to meet you'),
    form(({ name }) => { app.act.settings({ name, vibe, ready: true }); return true; }, input('What should I call you?', 'name', { required: true, maxlength: 40, autocomplete: 'given-name' }), h('h2', 'Pick your vibe'), vibePicker(vibe, (v) => { ui.pickVibe = v; app.redraw(); }), submit('Open my dashboard')))));
}

export const vibePicker = (value, pick) => h('div.vibes', Object.entries(VIBES).map(([id, v]) => h('button', { type: 'button', 'aria-pressed': id === value, onclick: () => pick(id) }, h('span.thumb', { 'data-vibe': id }, animal(v.animal, 'joyful', 1)), h('b', v.name), h('small', v.about))));
