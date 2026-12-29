import zlib from 'node:zlib';

// Builds a zip in memory. claim lets a test lie about the unpacked size.
export function makeZip(files, { claim, flags = 0 } = {}) {
  const parts = [], list = [];
  let at = 0;
  for (const [name, content, method = 8] of files) {
    const raw = Buffer.from(content), body = method === 8 ? zlib.deflateRawSync(raw) : raw, n = Buffer.from(name), size = claim ?? raw.length;
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(method, 8); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(size, 22); head.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(flags, 8); c.writeUInt16LE(method, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(size, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(head, n, body); list.push(c, n);
    at += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(list), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return new Blob([...parts, dir, end]);
}
