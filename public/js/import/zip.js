import { ImportProblem } from './problem.js';
import { chunksOf } from './stream.js';

const MAX_ENTRIES = 20_000, MAX_TEXT = 60 * 1024 * 1024;
const damaged = () => new ImportProblem('This file is damaged or not the right kind.');
const viewOf = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());

// Reads the list of files inside a zip. Nothing is unpacked yet, and names are only used
// for looking things up, so a name like ../../x has nowhere to go.
export async function openZip(blob) {
  const tailStart = Math.max(0, blob.size - 65_557), tail = await viewOf(blob, tailStart, blob.size);
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw damaged();
  let count = tail.getUint16(end + 10, true), size = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true);

  if (count === 0xffff || size === 0xffffffff || start === 0xffffffff) { // zip64, used above 4 GB
    if (end < 20 || tail.getUint32(end - 20, true) !== 0x07064b50) throw damaged();
    const at = Number(tail.getBigUint64(end - 12, true)), big = await viewOf(blob, at, at + 56);
    if (big.byteLength < 56 || big.getUint32(0, true) !== 0x06064b50) throw damaged();
    count = Number(big.getBigUint64(32, true)); size = Number(big.getBigUint64(40, true)); start = Number(big.getBigUint64(48, true));
  }
  if (count > MAX_ENTRIES || start + size > blob.size) throw damaged();

  const list = await viewOf(blob, start, start + size), entries = new Map(), text = new TextDecoder();
  for (let i = 0, n = 0; n < count; n++) {
    if (i + 46 > list.byteLength || list.getUint32(i, true) !== 0x02014b50) throw damaged();
    const nameLength = list.getUint16(i + 28, true), extraLength = list.getUint16(i + 30, true), nameAt = i + 46, next = nameAt + nameLength + extraLength + list.getUint16(i + 32, true);
    if (next > list.byteLength) throw damaged();
    const entry = { method: list.getUint16(i + 10, true), packed: list.getUint32(i + 20, true), size: list.getUint32(i + 24, true), at: list.getUint32(i + 42, true), locked: (list.getUint16(i + 8, true) & 1) === 1 };
    readBigSizes(list, nameAt + nameLength, extraLength, entry);
    entries.set(text.decode(new Uint8Array(list.buffer, nameAt, nameLength)), entry);
    i = next;
  }

  async function stream(name) {
    const e = entries.get(name);
    if (!e) return null;
    if (e.locked) throw new ImportProblem('This file is locked with a password.');
    const head = await viewOf(blob, e.at, e.at + 30);
    if (head.byteLength < 30 || head.getUint32(0, true) !== 0x04034b50) throw damaged();
    const from = e.at + 30 + head.getUint16(26, true) + head.getUint16(28, true), body = blob.slice(from, from + e.packed);
    if (e.method === 0) return body.stream();
    if (e.method === 8) return body.stream().pipeThrough(new DecompressionStream('deflate-raw'));
    throw damaged();
  }

  let unpacked = 0; // across the whole zip, so many small bombs are caught as well as one big one
  async function readText(name) {
    const source = await stream(name);
    if (!source) return null;
    const decoder = new TextDecoder(), parts = [];
    try {
      for await (const chunk of chunksOf(source)) {
        // Counted while unpacking: the size written in the zip can be a lie.
        if ((unpacked += chunk.length) > MAX_TEXT) throw new ImportProblem('This file is too big to open.');
        parts.push(decoder.decode(chunk, { stream: true }));
      }
    } catch (e) { throw e instanceof ImportProblem ? e : damaged(); }
    return parts.join('') + decoder.decode();
  }
  return { names: [...entries.keys()], stream, readText };
}

function readBigSizes(list, at, length, entry) {
  for (let i = at; i + 4 <= at + length;) {
    const id = list.getUint16(i, true), size = list.getUint16(i + 2, true), stop = i + 4 + size;
    if (stop > at + length) return;
    if (id === 1) {
      let p = i + 4;
      for (const field of ['size', 'packed', 'at']) {
        if (entry[field] !== 0xffffffff) continue;
        if (p + 8 > stop) throw damaged();
        entry[field] = Number(list.getBigUint64(p, true));
        p += 8;
      }
    }
    i = stop;
  }
}
