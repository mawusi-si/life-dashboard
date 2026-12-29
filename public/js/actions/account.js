import { everything } from '../export/everything.js';
import { toast } from '../ui/moments.js';

// Password, sign-in and data actions. Anything secret a call returns is shown once and
// forgotten as soon as the person leaves the page.
export function accountActions(app, api) {
  const state = () => (app.ui.account ??= { busy: null, me: null, activity: null });
  const redraw = (change) => { Object.assign(state(), change); app.redraw(); };

  // form names the card, so the answer shows next to the button that asked for it.
  async function ask(form, work, done) {
    if (state().busy) return false;
    redraw({ busy: form, form, error: null });
    try { const answer = await work(); app.ui.account.busy = null; await done?.(answer); app.redraw(); return true; } catch (e) { if (app.ui.account) redraw({ busy: null, error: e.message }); return false; }
  }
  const account = {
    state,
    load() {
      const s = state();
      if (s.loading || s.me) return;
      s.loading = true;
      Promise.all([api.get('/api/me'), api.get('/api/security')]).then(([me, activity]) => redraw({ me, activity, loading: false, failed: false }), () => { s.failed = true; setTimeout(() => { s.loading = false; }, 5000); app.redraw(); });
    },
    refresh() { Object.assign(state(), { me: null, loading: false }); account.load(); },
    password: ({ password, next, again }) => ask('password', () => { if (next !== again) throw new Error('The two new passwords are not the same.'); return api.post('/api/password', { password, next }); }, () => { toast('Password changed. Other devices were signed out.'); account.refresh(); }),
    recovery: ({ password }) => ask('recovery', () => api.post('/api/recovery-code', { password }), ({ recovery }) => { app.ui.secret = { form: 'recovery', text: recovery }; account.refresh(); }),
    startTwoStep: ({ password }) => ask('two-step', () => api.post('/api/2step/start', { password }), ({ secret }) => { app.ui.secret = { form: 'two-step', text: secret }; }),
    confirmTwoStep: ({ code }) => ask('two-step', () => api.post('/api/2step/confirm', { code }), () => { app.ui.secret = null; toast('2-step sign-in is on.'); account.refresh(); }),
    stopTwoStep: ({ password }) => ask('two-step', () => api.post('/api/2step/off', { password }), () => { toast('2-step sign-in is off.'); account.refresh(); }),
    phoneKey: ({ password }) => ask('phone', () => api.post('/api/phone-key', { password }), ({ key }) => { app.ui.secret = { form: 'phone', text: key }; account.refresh(); }),
    dropPhoneKey: () => ask('phone', () => api.post('/api/phone-key/off'), () => { app.ui.secret = null; toast('The iPhone key no longer works.'); account.refresh(); }),
    others: () => ask('devices', () => api.post('/api/logout-others'), () => { toast('Other devices were signed out.'); account.refresh(); }),
    remove: ({ password, sure }) => ask('remove', () => { if (sure !== 'on') throw new Error('Tick the box first.'); return api.post('/api/account/delete', { password }); }, () => { app.leave(); app.tellTabs(); toast('Your account and everything in it was deleted.'); }),
    async download() {
      await ask('download', async () => {
        await app.store.saveNow();
        if (app.store.unsaved) throw new Error('Some changes aren’t saved yet. Check your connection and try again.');
        return everything({ data: app.store.data, getFile: api.blob, onProgress: (n, of) => redraw({ progress: `${n} of ${of} files` }) });
      }, ({ parts, missing }) => {
        const url = URL.createObjectURL(new Blob(parts, { type: 'application/zip' })), link = document.createElement('a');
        Object.assign(link, { href: url, download: `my-dashboard-${app.world().today}.zip` });
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        toast(missing.length ? `Downloaded, but ${missing.length} photos or books couldn’t be fetched. Try again later.` : 'Your data was downloaded.');
      });
      state().progress = null;
    },
  };
  return account;
}
