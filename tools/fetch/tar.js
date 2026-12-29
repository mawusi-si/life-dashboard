import zlib from 'node:zlib';
import { FetchProblem } from './download.js';

const text = (block, from, length) => { const part = block.subarray(from, from + length), end = part.indexOf(0); return part.subarray(0, end < 0 ? length : end).toString('utf8'); };

// Takes named files out of an npm package. Nothing is written to disk, so names in the archive cannot do harm.
export function filesFromPackage(tgz, names) {
  const tar = zlib.gunzipSync(tgz, { maxOutputLength: 200e6 }), found = new Map();
  for (let at = 0; at + 512 <= tar.length;) {
    const head = tar.subarray(at, at + 512), size = parseInt(text(head, 124, 12), 8) || 0, prefix = text(head, 345, 155);
    const name = `${prefix ? `${prefix}/` : ''}${text(head, 0, 100)}`.replace(/^[^/]+\//, ''), kind = head[156];
    if (names.includes(name) && (kind === 0x30 || kind === 0)) found.set(name, Buffer.from(tar.subarray(at + 512, at + 512 + size)));
    at += 512 + Math.ceil(size / 512) * 512;
  }
  const missing = names.filter((n) => !found.has(n));
  if (missing.length) throw new FetchProblem(`The package has no ${missing.join(', ')}.`);
  return found;
}
