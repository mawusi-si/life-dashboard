import test from 'node:test';
import assert from 'node:assert/strict';
import { seal, unseal, newKey } from '../../server/security/cipher.js';
import { hashPassword, verifyPassword, passwordProblem } from '../../server/security/passwords.js';
import { totpAt, matchTotp } from '../../server/security/totp.js';
import { base32, newRecoveryCode, hashRecoveryCode, newToken } from '../../server/security/tokens.js';
import { Limiter } from '../../server/security/limiter.js';

test('cipher: round trip, and refuses a wrong key, context or changed byte', () => {
  const key = newKey(), sealed = seal(key, 'secret', 'record:a');
  assert.equal(unseal(key, sealed, 'record:a').toString(), 'secret');
  assert.throws(() => unseal(newKey(), sealed, 'record:a'));
  assert.throws(() => unseal(key, sealed, 'record:b'));
  for (const i of [0, 12, sealed.length - 1]) {
    const bad = Buffer.from(sealed); bad[i] ^= 1;
    assert.throws(() => unseal(key, bad, 'record:a'));
  }
  assert.notDeepEqual(seal(key, 'secret', 'x'), seal(key, 'secret', 'x'));
});

test('passwords: hash and verify, unknown user never passes', async () => {
  const stored = await hashPassword('plum kettle orbit');
  assert.equal(await verifyPassword('plum kettle orbit', stored), true);
  assert.equal(await verifyPassword('plum kettle orbiT', stored), false);
  assert.equal(await verifyPassword('', undefined), false);
  assert.ok(!stored.includes('plum'));
});

test('passwords: queue finishes every waiting check', async () => {
  const stored = await hashPassword('plum kettle orbit');
  const all = await Promise.all(Array.from({ length: 8 }, () => verifyPassword('plum kettle orbit', stored)));
  assert.deepEqual(all, Array(8).fill(true));
});

test('passwords: weak ones are refused, passphrases pass', () => {
  for (const weak of ['short', 'aaaaaaaaaaaaaa', '123456789012', 'password1234', 'passwordpassword', 'adwoa_mensah12', 'x'.repeat(201), null]) {
    assert.ok(passwordProblem(weak, 'adwoa_mensah'), String(weak));
  }
  for (const good of ['plum kettle orbit', 'T7#kd92!mQpz', 'mango river seven lamps']) assert.equal(passwordProblem(good, 'adwoa'), null, good);
});

test('totp: matches the RFC 6238 test values', () => {
  const secret = Buffer.from('12345678901234567890');
  assert.equal(totpAt(secret, Math.floor(59 / 30)), '287082');
  assert.equal(totpAt(secret, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpAt(secret, Math.floor(20000000000 / 30)), '353130');
});

test('totp: allows one step of clock drift and each code once', () => {
  const secret = newKey(), now = 1_800_000_000_000, step = now / 30000;
  assert.equal(matchTotp(secret, totpAt(secret, step - 1), 0, now), step - 1);
  assert.equal(matchTotp(secret, totpAt(secret, step), step, now), null);
  assert.equal(matchTotp(secret, totpAt(secret, step - 5), 0, now), null);
  assert.equal(matchTotp(secret, 'abcdef', 0, now), null);
});

test('tokens: base32 matches RFC 4648, recovery codes ignore spacing and case', () => {
  assert.equal(base32(Buffer.from('foobar')), 'MZXW6YTBOI');
  const code = newRecoveryCode();
  assert.match(code, /^([A-Z2-7]{4}-){7}[A-Z2-7]{4}$/);
  assert.equal(hashRecoveryCode(code), hashRecoveryCode(` ${code.toLowerCase().replaceAll('-', ' ')} `));
  assert.equal(newToken().length, 43);
});

test('limiter: blocks after the limit, resets with time, stays bounded', () => {
  const l = new Limiter({ maxKeys: 3 });
  assert.deepEqual([l.take('a', 2, 1000, 0), l.take('a', 2, 1000, 0), l.take('a', 2, 1000, 0)], [0, 0, 1]);
  assert.equal(l.take('a', 2, 1000, 1000), 0);
  for (const k of ['b', 'c', 'd', 'e']) l.take(k, 1, 1000, 1000);
  assert.equal(l.take('e', 1, 1000, 1001), 1);
  l.clear('e');
  assert.equal(l.take('e', 1, 1000, 1001), 0);
  l.close();
});
