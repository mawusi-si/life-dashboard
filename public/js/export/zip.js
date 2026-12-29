const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Builds a zip file without squeezing anything: photos are already small.
export function zipWriter() {
  const parts = [], list = [];
  let at = 0;
  const push = (...pieces) => { for (const p of pieces) { parts.push(p); at += p.length; } };
  const numbers = (...pairs) => { const bytes = new Uint8Array(pairs.reduce((n, [size]) => n + size, 0)), view = new DataView(bytes.buffer); let i = 0; for (const [size, value] of pairs) { if (size === 2) view.setUint16(i, value, true); else view.setUint32(i, value, true); i += size; } return bytes; };
  const UTF8 = 0x800, DATE = 0x21; // 1 January 1980, so the same data always makes the same file
  return {
    add(name, bytes) {
      const title = new TextEncoder().encode(name), about = [[2, 20], [2, UTF8], [2, 0], [2, 0], [2, DATE], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, title.length], [2, 0]];
      list.push({ title, about, at });
      push(numbers([4, 0x04034b50], ...about), title, bytes);
    },
    finish() {
      const start = at;
      for (const f of list) push(numbers([4, 0x02014b50], [2, 20], ...f.about, [2, 0], [2, 0], [2, 0], [4, 0], [4, f.at]), f.title);
      push(numbers([4, 0x06054b50], [2, 0], [2, 0], [2, list.length], [2, list.length], [4, at - start], [4, start], [2, 0]));
      return parts;
    },
  };
}
