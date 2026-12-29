import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

export class FetchProblem extends Error {}
const digest = (bytes, kind) => crypto.createHash(kind).update(bytes).digest('base64');

// Files are kept in a folder, so a second run fetches only what is missing. The lock file remembers
// what each address gave the first time. If that ever changes, the new file is refused.
export function createDownloader({ folder, lockFile, hosts, fetcher = fetch, pause = 2000 }) {
  const lock = new Map(Object.entries(fs.existsSync(lockFile) ? JSON.parse(fs.readFileSync(lockFile, 'utf8')) : {}));
  let asked = false;

  function check(url, bytes, integrity) {
    if (integrity && `sha512-${digest(bytes, 'sha512')}` !== integrity) throw new FetchProblem(`${url} is not the file that was expected (wrong checksum).`);
    const sum = digest(bytes, 'sha256');
    if (lock.has(url) && lock.get(url) !== sum) throw new FetchProblem(`${url} has changed since it was first fetched. Look at it, then remove its line from ${path.basename(lockFile)} to accept it.`);
    if (lock.has(url)) return;
    lock.set(url, sum);
    fs.writeFileSync(lockFile, `${JSON.stringify(Object.fromEntries([...lock].sort()), null, 2)}\n`);
  }

  async function one(url, { max, integrity }) {
    const { protocol, hostname } = new URL(url);
    if (protocol !== 'https:' || !hosts.includes(hostname)) throw new FetchProblem(`${url} is not on the list of allowed hosts.`);
    const kept = path.join(folder, crypto.createHash('sha256').update(url).digest('hex').slice(0, 32));
    if (fs.existsSync(kept)) { const bytes = fs.readFileSync(kept); check(url, bytes, integrity); return bytes; }

    if (asked) await wait(pause);
    asked = true;
    let answer;
    try { answer = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(180_000) }); } catch (e) { throw new FetchProblem(`${url} could not be reached (${e.cause?.code ?? e.message}).`); }
    if (answer.status === 404) return null;
    if (!answer.ok) throw new FetchProblem(`${url} answered ${answer.status}.`);
    const parts = [];
    let size = 0;
    for await (const part of answer.body) {
      if ((size += part.length) > max) throw new FetchProblem(`${url} is bigger than it should be.`);
      parts.push(part);
    }
    const bytes = Buffer.concat(parts);
    check(url, bytes, integrity);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(kept, bytes);
    return bytes;
  }

  // urls are tried in order: some files have an older name.
  return async ({ url, urls = [url], ...rest }) => {
    for (const u of urls) { const bytes = await one(u, rest); if (bytes) return bytes; }
    throw new FetchProblem(`${urls[0]} was not found.`);
  };
}
