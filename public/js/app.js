import { createActions } from './actions/index.js';
import { lifeActions } from './actions/life.js';
import { bookActions } from './actions/books.js';
import { accountActions } from './actions/account.js';
import { fileActions } from './actions/files.js';
import { api } from './data/api.js';
import { createPhotos } from './data/photos.js';
import { createTexts } from './data/texts.js';
import { createStore } from './data/store.js';
import { shelfFor } from './content/shelf.js';
import { animal } from './art/animals.js';
import { VIBES } from './art/vibes.js';
import { drawNav, pageName } from './frame/nav.js';
import { gatePage, helloPage, recoveryPage } from './pages/gate.js';
import { pageFor } from './pages/index.js';
import { localDay } from './rules/dates.js';
import { makeWorld } from './rules/world.js';
import { drawSheet } from './frame/sheets.js';
import { h, patch, tickLive } from './ui/dom.js';
import { btn } from './ui/parts.js';
import { packCards } from './ui/pack.js';
import { focusTitle, keepFocus } from './ui/focus.js';
import { toast, undoLast } from './ui/moments.js';

const SYNC_MS = 60_000;

// Ties everything together: who is signed in, what is saved, which page is open.
export function createApp() {
  const main = document.getElementById('main'), nav = document.getElementById('nav'), sheet = document.getElementById('sheet');
  let world = null, planned = false, shown = '', loaded = false, failed = false;

  // Tells the other open tabs, so none of them keeps showing private entries after a sign-out.
  const tabs = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dashboard') : null;

  const app = {
    ui: { view: 'home', sheet: null, tab: {} }, user: null, store: null, photos: null, texts: null,
    // The shelf learns its page counts once the list of installed books is read.
    world: () => (world ??= makeWorld({ data: app.store.data, shelf: shelfFor(new Date().getFullYear()).map((b) => ({ ...b, pages: app.texts.pages(b.text) })) })),
    addText: (book) => api.addBlob(JSON.stringify(book), 'application/json'),
    redraw() { if (!planned) { planned = true; requestAnimationFrame(() => { planned = false; keepFocus(draw); }); } },
    changed() { world = null; app.redraw(); },
    openSheet(name, more = {}) { app.ui.back = app.ui.sheet === 'add' && name !== null; app.ui.sheet = name; app.ui.sheetWith = more; app.redraw(); },
    closeSheet: () => app.openSheet(null),
    open(view) { location.hash = view; },
    // The day and month being looked at. Opening a page from the menu always starts at today.
    day: () => app.ui.day ?? app.world().today,
    month: () => app.ui.month ?? app.day().slice(0, 7),
    showDay(day) { Object.assign(app.ui, { day: day === app.world().today ? null : day, month: null }); app.redraw(); },
    openDay(day, view = 'today') { if (app.ui.view === view) { app.showDay(day); scrollTo(0, 0); } else { app.ui.nextDay = day; app.open(view); } },
    showMonth(month) { app.ui.month = month; app.redraw(); },

    // The same person coming back after a sign-out carries on with their unsaved changes.
    // A recovery code is shown once, so it is set after the fresh start and before anything loads.
    async enter(username, recovery = null) {
      app.ui.sessionEnded = false;
      if (app.user === username && app.store) { app.signedIn = true; app.ui.recovery = recovery; await app.store.resume().catch(() => {}); app.changed(); return; }
      app.leave();
      app.user = username; app.signedIn = true; app.ui.recovery = recovery; loaded = failed = false;
      app.photos = createPhotos({ api, onReady: app.redraw });
      app.texts = createTexts({ api, onReady: () => { if (app.store) app.changed(); } });
      app.store = createStore({ api, onChange: app.changed, onProblem: (m) => toast(`That couldn’t be saved. ${m}`), onSignedOut: () => { app.signedIn = false; app.ui.sessionEnded = true; app.ui.sheet = null; app.redraw(); } });
      await app.load();
    },
    async load() {
      failed = false; app.redraw();
      try { await app.store.sync(); loaded = true; } catch { failed = true; }
      app.changed();
    },
    leave() { app.store?.close(); app.photos?.close(); app.store = app.photos = app.texts = app.user = null; app.signedIn = false; app.ui = { view: app.ui.view, sheet: null, tab: {} }; world = null; },
    async signOut() {
      await app.store.saveNow().catch(() => {});
      if (app.store.unsaved && !confirm('Some changes aren’t saved yet and will be lost. Sign out anyway?')) return;
      try { await api.post('/api/logout'); } catch (e) { if (e.status !== 401) { toast('Couldn’t sign out. Check your connection and try again.'); return; } }
      app.leave(); app.redraw(); app.tellTabs();
    },
    tellTabs() { tabs?.postMessage('signed-out'); },
  };
  app.act = createActions(app);
  app.books = bookActions(app, app.act);
  app.files = fileActions(app, app.act);
  app.life = lifeActions(app, app.act);
  app.account = accountActions(app, api);

  const notice = () => {
    const words = { offline: 'No connection. Your latest changes aren’t saved yet. Keep this page open and I’ll keep trying.', full: 'Your storage is full, so the latest changes aren’t saved. Remove some old photos or books.' }[app.store.held];
    return words && h('p.notice', { role: 'status', key: 'notice' }, words);
  };

  // Which screen to show, and whether the menu belongs on it.
  function screen() {
    if (!app.signedIn) return { name: 'gate', page: gatePage(app) };
    if (app.ui.recovery) return { name: 'recovery', page: recoveryPage(app) };
    if (!loaded) return { name: 'loading', page: h('div.loading', animal('giraffe', 'calm', 2), failed ? [h('p', 'Your dashboard couldn’t be opened. Check your connection.'), btn('Try again', app.load)] : h('p', 'Opening your dashboard…')) };
    if (!app.world().settings.ready) return { name: 'hello', page: helloPage(app) };
    return { name: app.ui.view, inside: true, page: [notice(), pageFor(app)(app)] };
  }

  function draw() {
    const { name, page, inside } = screen(), { vibe, theme } = loaded && app.signedIn ? app.world().settings : { vibe: app.ui.pickVibe ?? 'giraffe' };
    const root = document.documentElement;
    root.dataset.vibe = VIBES[!inside && app.ui.pickVibe ? app.ui.pickVibe : vibe] ? (!inside && app.ui.pickVibe) || vibe : 'giraffe';
    if (theme) root.dataset.look = theme; else delete root.dataset.look;
    document.body.classList.toggle('inside', !!inside);
    patch(nav, inside ? drawNav(app) : []);
    if (shown !== name) patch(main, []); // a new page starts clean
    patch(main, [page]);
    if (shown !== name) {
      const moved = inside && shown && !app.ui.sheet;
      shown = name;
      main.classList.remove('enter'); void main.offsetWidth; main.classList.add('enter');
      scrollTo(0, 0);
      if (moved) focusTitle(main);
    }
    packCards(main);
    drawSheet(app, sheet, inside);
    document.title = inside ? `${pageName(app)}, my dashboard` : 'Life dashboard';
  }

  function route() {
    const view = location.hash.slice(1) || 'home';
    Object.assign(app.ui, { view, sheet: null, month: null, day: app.ui.nextDay ?? null, nextDay: null, edit: null, all: false, book: app.ui.nextBook ?? null, nextBook: null, page: null, slide: 0, secret: null, file: null, fileProblem: null });
    if (app.ui.account && !app.ui.account.busy) app.ui.account = null;
    app.redraw();
  }

  function start() {
    if (tabs) tabs.onmessage = () => { if (app.user) { app.leave(); app.ui.sessionEnded = true; app.redraw(); } };
    addEventListener('hashchange', route);
    document.getElementById('skip').addEventListener('click', () => focusTitle(main));
    addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key === 'z' && !e.target.closest?.('input, textarea') && undoLast()) e.preventDefault(); });
    addEventListener('resize', () => packCards(main));
    new ResizeObserver(() => packCards(main)).observe(main);
    sheet.addEventListener('close', () => { if (app.ui.sheet) app.closeSheet(); });
    sheet.addEventListener('click', (e) => { const b = sheet.getBoundingClientRect(); if (e.target === sheet && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) sheet.close(); });
    addEventListener('beforeunload', (e) => { if (app.store?.unsaved) e.preventDefault(); });
    document.addEventListener('visibilitychange', () => {
      if (!app.signedIn || !loaded) return;
      if (document.hidden) app.store.saveNow(true); else app.store.sync().catch(() => {});
    });
    setInterval(() => { if (app.signedIn && loaded && !document.hidden) app.store.sync().catch(() => {}); }, SYNC_MS);
    let minute = '';
    setInterval(() => {
      if (app.signedIn && loaded) app.act.checkFocus(Date.now());
      if (document.hidden) return;
      const now = Date.now(), m = `${localDay(now)} ${new Date(now).getMinutes()}`;
      if (app.signedIn && loaded && m !== minute) { minute = m; app.changed(); }
      tickLive(document, now);
    }, 1000);
    route();
    api.get('/api/me').then(({ username }) => app.enter(username)).catch((e) => {
      if (e.status !== 401) toast(e.message);
      app.signedIn = false; app.redraw();
    });
  }
  return { ...app, start };
}
