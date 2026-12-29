import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};

// The folder is read once at start. Requests only look names up, so no path can reach the disk.
export function loadStaticFiles(folder) {
  const files = new Map();
  for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const type = TYPES[path.extname(entry.name)];
    if (!entry.isFile() || !type) continue;
    const full = path.join(entry.parentPath, entry.name), body = fs.readFileSync(full);
    files.set(`/${path.relative(folder, full).split(path.sep).join('/')}`, { body, type, etag: `"${crypto.createHash('sha256').update(body).digest('hex').slice(0, 24)}"` });
  }
  if (files.has('/index.html')) files.set('/', files.get('/index.html'));
  return files;
}

// Returns false when there is no such file.
export function sendStaticFile(files, url, req, res) {
  const file = ['GET', 'HEAD'].includes(req.method) && files.get(url);
  if (!file) return false;
  const headers = { ETag: file.etag, 'Cache-Control': 'no-cache' };
  if (req.headers['if-none-match'] === file.etag) {
    res.writeHead(304, headers).end();
  } else {
    res.writeHead(200, { ...headers, 'Content-Type': file.type, 'Content-Length': file.body.length });
    res.end(req.method === 'HEAD' ? undefined : file.body);
  }
  return true;
}
