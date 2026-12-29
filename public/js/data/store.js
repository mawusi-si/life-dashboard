import { merge } from './merge.js';

const GATHER_MS = 300, FIRST_RETRY_MS = 2000, LAST_RETRY_MS = 60_000;

// Holds everything saved. A change shows at once and is sent a moment later. Changes are kept
// as functions, so when another device got there first they are done again on the newest copy.
// Nothing is written to this device: health and money data stay in memory only.
export function createStore({ api, onChange = () => {}, onProblem = () => {}, onSignedOut = () => {}, timer = setTimeout }) {
  const records = new Map(); // "kind/key" -> { kind, key, version, saved, edits, sending, wait }
  let view = {}, revision = 0, closed = false, syncing = null, held = null;

  const find = (kind, key) => {
    const at = `${kind}/${key}`;
    if (!records.has(at)) records.set(at, { kind, key, version: 0, saved: null, edits: [], sending: false, planned: false, wait: 0 });
    return records.get(at);
  };
  const shown = (r) => r.edits.reduce((data, edit) => edit(data), r.saved);

  function show(r) {
    const data = shown(r), { [r.key]: _, ...others } = view[r.kind] ?? {};
    view = { ...view, [r.kind]: data === null ? others : { ...others, [r.key]: data } };
  }

  function plan(r, ms) {
    if (r.planned || closed) return;
    r.planned = true;
    timer(() => { r.planned = false; send(r); }, ms);
  }

  async function send(r, keepalive = false) {
    if (r.sending || !r.edits.length || closed || held === 'signed-out') return;
    const count = r.edits.length, data = shown(r);
    r.sending = true;
    try {
      const { version } = await api.save({ kind: r.kind, key: r.key, version: r.version, data }, keepalive);
      Object.assign(r, { version, saved: data, wait: 0 });
      r.edits.splice(0, count);
      held = null;
    } catch (e) {
      await failed(r, e, count);
    } finally { r.sending = false; }
    if (r.edits.length) plan(r, r.wait || GATHER_MS);
    show(r);
    onChange();
  }

  async function failed(r, e, count) {
    if (e.status === 401) { held = 'signed-out'; onSignedOut(); return; }
    if (e.status === 409) { r.sending = false; await sync().catch(() => {}); r.wait = GATHER_MS; return; }
    if (e.status === 400 || e.code === 'too-big') { // it will never be accepted, so do not keep trying
      r.edits.splice(0, count);
      onProblem(e.message);
      return;
    }
    held = e.code === 'full' ? 'full' : 'offline';
    r.wait = Math.min(LAST_RETRY_MS, Math.max((e.wait ?? 0) * 1000, r.wait >= FIRST_RETRY_MS ? r.wait * 2 : FIRST_RETRY_MS));
  }

  function sync() {
    syncing ??= api.records(revision).then((answer) => {
      let changed = false;
      for (const { kind, key, version, data } of answer.records) {
        const r = find(kind, key);
        if (version <= r.version) continue; // our own save coming back
        Object.assign(r, { version, saved: data });
        show(r);
        changed = true;
      }
      revision = answer.revision;
      if (changed) onChange();
    }).catch((e) => {
      if (e.status === 401) { held = 'signed-out'; onSignedOut(); }
      throw e;
    }).finally(() => { syncing = null; });
    return syncing;
  }

  function edit(kind, key, change) {
    const r = find(kind, key);
    r.edits.push(change);
    show(r);
    plan(r, GATHER_MS);
    onChange();
  }

  const waiting = () => [...records.values()].filter((r) => r.edits.length);
  return {
    get data() { return view; },
    get unsaved() { return waiting().length; },
    get held() { return waiting().length ? held : null; }, // why saving is stuck: offline, full, signed-out
    sync, edit,
    change: (kind, key, patch) => edit(kind, key, (data) => merge(data, patch)),
    saveNow: (keepalive) => Promise.all(waiting().map((r) => send(r, keepalive))),
    resume() { held = null; waiting().forEach((r) => { r.wait = 0; plan(r, 0); }); return sync(); },
    close() { closed = true; records.clear(); view = {}; },
  };
}
