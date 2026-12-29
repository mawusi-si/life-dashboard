import crypto from 'node:crypto';

export const newToken = () => crypto.randomBytes(32).toString('base64url');

// Tokens are long and random, so a fast hash is enough to make a leaked database useless for sign-in.
export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(buffer) {
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  return bits.match(/.{1,5}/g).map((five) => ALPHABET[parseInt(five.padEnd(5, '0'), 2)]).join('');
}

export const newRecoveryCode = () => base32(crypto.randomBytes(20)).match(/.{4}/g).join('-');
export const hashRecoveryCode = (code) => hashToken(code.toUpperCase().replace(/[^A-Z2-7]/g, ''));
