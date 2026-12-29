import crypto from 'node:crypto';

const IV = 12, TAG = 16;
export const newKey = () => crypto.randomBytes(32);

// AES-256-GCM. The context (owner, kind, date) is authenticated but not stored, so a
// ciphertext moved to another user or record cannot be opened.
export function seal(key, plaintext, context) {
  const iv = crypto.randomBytes(IV);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function unseal(key, sealed, context) {
  const buffer = Buffer.from(sealed);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, buffer.subarray(0, IV), { authTagLength: TAG });
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(buffer.subarray(IV, IV + TAG));
  return Buffer.concat([decipher.update(buffer.subarray(IV + TAG)), decipher.final()]);
}
