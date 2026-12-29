import { zipWriter } from './zip.js';

const FILE_ID = /^[0-9a-f]{32}$/;
// Every photo and book file mentioned anywhere in the saved records.
export function filesIn(value, found = new Set()) {
  if (typeof value === 'string') { if (FILE_ID.test(value)) found.add(value); } else if (value && typeof value === 'object') for (const v of Object.values(value)) filesIn(v, found);
  return found;
}

// One zip with every record, photo and book. Files that can't be fetched are named, never left out silently.
export async function everything({ data, getFile, onProgress = () => {} }) {
  const zip = zipWriter(), ids = [...filesIn(data)], missing = [];
  let done = 0;
  for (const id of ids) {
    try { const blob = await getFile(id), photo = blob.type === 'image/jpeg'; zip.add(photo ? `photos/${id}.jpg` : `books/${id}.json`, new Uint8Array(await blob.arrayBuffer())); } catch { missing.push(id); }
    onProgress(++done, ids.length);
  }
  zip.add('entries.json', new TextEncoder().encode(JSON.stringify({ madeAt: new Date().toISOString(), missing, data }, null, 1)));
  return { parts: zip.finish(), missing };
}
