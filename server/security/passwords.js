import crypto from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(crypto.scrypt);
const COST = { N: 2 ** 16, r: 8, p: 2, maxmem: 128 * 1024 * 1024 };

// One run needs 64 MB. The queue keeps a flood of sign-ins from exhausting memory.
const MAX_RUNNING = 3, MAX_WAITING = 60;
let running = 0;
const waiting = [];
export class Busy extends Error {}

async function derive(password, salt) {
  if (running >= MAX_RUNNING) {
    if (waiting.length >= MAX_WAITING) throw new Busy('Too many password checks waiting');
    await new Promise((resume) => waiting.push(resume)); // the finished run hands its place over
  } else {
    running++;
  }
  try {
    return await scrypt(password.normalize('NFKC'), salt, 32, COST);
  } finally {
    const next = waiting.shift();
    if (next) next(); else running--;
  }
}

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`;
}

const DUMMY = `${crypto.randomBytes(16).toString('base64')}:${crypto.randomBytes(32).toString('base64')}`;

// Pass undefined for an unknown user: the same work is done, so timing does not reveal it.
export async function verifyPassword(password, stored) {
  const [salt, hash] = (stored ?? DUMMY).split(':').map((part) => Buffer.from(part, 'base64'));
  const same = crypto.timingSafeEqual(await derive(password, salt), hash);
  return same && stored !== undefined;
}

const COMMON = ['password', 'qwertyuiop', 'qwerty', 'letmein', 'iloveyou', 'welcome', 'admin', 'abc123', 'dashboard', 'sunshine', 'princess', 'giraffe'];
const RUNS = ['01234567890123456789', '98765432109876543210', 'abcdefghijklmnopqrstuvwxyz'];

// Returns what is wrong with a new password, or null.
export function passwordProblem(password, username) {
  if (typeof password !== 'string' || password.length < 12) return 'Use at least 12 characters for the password.';
  if (password.length > 200) return 'Use at most 200 characters for the password.';
  const lower = password.toLowerCase();
  // What is left after removing guessable words has to carry some weight of its own.
  let rest = lower;
  for (const word of [username, ...COMMON]) if (word) rest = rest.replaceAll(word, '');
  const guessable = new Set(lower).size < 5 || rest.length < 6 || RUNS.some((run) => run.includes(lower));
  return guessable ? 'That password is easy to guess. Try a few unrelated words.' : null;
}
