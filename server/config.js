import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function parseKey(name, value) {
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32) throw new Error(`${name} must be 32 bytes in base64. Create one with: npm run keygen`);
  return key;
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  const port = Number(env.PORT || 3000);
  const dataDir = path.resolve(env.DATA_DIR || 'data');
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

  const origin = env.APP_ORIGIN || (production ? '' : `http://localhost:${port}`);
  if (!URL.canParse(origin) || new URL(origin).origin !== origin) throw new Error('APP_ORIGIN must be the exact public origin, such as https://dashboard.example.com');
  if (production && !origin.startsWith('https://')) throw new Error('APP_ORIGIN must use https in production');

  // A key in a file does not show up in the container's settings.
  let dataKey;
  if (env.DATA_KEY && env.DATA_KEY_FILE) throw new Error('Set DATA_KEY or DATA_KEY_FILE, not both');
  if (env.DATA_KEY || env.DATA_KEY_FILE) {
    dataKey = env.DATA_KEY ? parseKey('DATA_KEY', env.DATA_KEY) : parseKey('DATA_KEY_FILE', fs.readFileSync(env.DATA_KEY_FILE, 'utf8'));
  } else if (production) {
    throw new Error('DATA_KEY or DATA_KEY_FILE is required in production');
  } else {
    // Development only: production never writes the key next to the data.
    const file = path.join(dataDir, 'dev.key');
    if (!fs.existsSync(file)) fs.writeFileSync(file, crypto.randomBytes(32).toString('base64'), { mode: 0o600 });
    dataKey = parseKey(file, fs.readFileSync(file, 'utf8'));
  }

  const maxGb = Number(env.MAX_DATA_GB || 20);
  if (!(maxGb > 0)) throw new Error('MAX_DATA_GB must be a number above 0');

  const keep = Number(env.BACKUP_KEEP || 14);
  if (!(Number.isInteger(keep) && keep >= 1)) throw new Error('BACKUP_KEEP must be a whole number, 1 or more');

  return {
    backup: { folder: env.BACKUP_DIR ? path.resolve(env.BACKUP_DIR) : null, keep },
    production, port, origin,
    host: env.HOST || '127.0.0.1',
    trustProxy: env.TRUST_PROXY === '1',
    signupsOpen: env.SIGNUPS_OPEN !== '0',
    store: {
      file: path.join(dataDir, 'dashboard.db'),
      mainKey: dataKey,
      limits: { totalBytes: maxGb * 1024 ** 3 },
      oldMainKey: env.DATA_KEY_OLD ? parseKey('DATA_KEY_OLD', env.DATA_KEY_OLD) : null,
    },
  };
}
