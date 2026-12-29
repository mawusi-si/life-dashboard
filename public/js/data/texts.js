// Long texts: the Bible and classics that come with the app, and books a person uploaded.
// index.json lists what is installed, so nothing is asked for that is not there.
export function createTexts({ api, onReady, read = (path) => fetch(path).then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing')))) }) {
  const held = new Map();
  let index = { bible: [], books: {}, paintings: [] };
  const indexed = read('/texts/index.json').then((i) => { index = i; onReady(); }).catch(() => {});

  async function load(kind, id) {
    if (kind === 'blob') return JSON.parse(await (await api.blob(id)).text());
    await indexed;
    if (kind === 'bible' ? !index.bible.includes(id) : !Object.hasOwn(index.books, id)) return null;
    return read(`/texts/${kind}/${id}.json`);
  }
  return {
    paintings: () => index.paintings ?? [],
    pages: (book) => index.books[book],
    // state is loading, ready, none (not installed) or failed (worth another try).
    get(kind, id) {
      const key = `${kind}/${id}`;
      if (!held.has(key)) {
        held.set(key, { state: 'loading' });
        load(kind, id).then((data) => held.set(key, data ? { state: 'ready', data } : { state: 'none' }), () => held.set(key, { state: 'failed' })).then(onReady);
      }
      return held.get(key);
    },
    retry(kind, id) { held.delete(`${kind}/${id}`); onReady(); },
  };
}
