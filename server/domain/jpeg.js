import { Invalid } from './schema.js';

const damaged = () => new Invalid('photo: is damaged or not a JPEG picture');
const SCAN = 0xda, END = 0xd9;
const MAX_PARTS = 1000; // real photos have dozens. Millions of tiny ones would eat the memory
const isMetadata = (type) => (type >= 0xe1 && type <= 0xef) || type === 0xfe; // APP1 to APP15, comments
const isRestart = (type) => type >= 0xd0 && type <= 0xd7;

// Where compressed picture data that starts at i stops: the next real marker.
function scanEnd(buf, i) {
  for (; i + 1 < buf.length; i++) {
    if (buf[i] === 0xff && buf[i + 1] !== 0x00 && buf[i + 1] !== 0xff && !isRestart(buf[i + 1])) return i;
  }
  throw damaged();
}

// Camera files carry location and device details in metadata segments, and phones may add a second
// picture after the end. The file is walked marker by marker and only the picture itself is kept.
export function cleanJpeg(buf) {
  if (buf.length < 4 || buf.readUInt16BE(0) !== 0xffd8) throw damaged();
  const keep = [buf.subarray(0, 2)];
  let i = 2, scans = 0, parts = 0;
  while (i + 1 < buf.length) {
    if (buf[i] !== 0xff) throw damaged();
    const type = buf[i + 1];
    if (type === 0xff) { i++; continue; } // padding
    if (type === END) {
      if (!scans) throw damaged();
      keep.push(buf.subarray(i, i + 2));
      return Buffer.concat(keep);
    }
    if (i + 4 > buf.length) throw damaged();
    if (++parts > MAX_PARTS) throw damaged();
    const length = buf.readUInt16BE(i + 2);
    let end = i + 2 + length;
    if (length < 2 || end > buf.length) throw damaged();
    if (type === SCAN) { scans++; end = scanEnd(buf, end); }
    if (!isMetadata(type)) keep.push(buf.subarray(i, end));
    i = end;
  }
  throw damaged();
}
