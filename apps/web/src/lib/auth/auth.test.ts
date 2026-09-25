import { describe, expect, it } from 'vitest';
import { base32Decode, base32Encode, hotp, totp, verifyTotp } from './totp';
import { hashPassword, verifyPassword } from './password';
import { decrypt, encrypt } from './crypto';

const RFC_SECRET = Buffer.from('12345678901234567890', 'ascii');

describe('HOTP, RFC 4226 Appendix D', () => {
  const expected = ['755224', '287082', '359152', '969429', '338314', '254676', '287922', '162583', '399871', '520489'];
  it.each(expected.map((c, i) => [i, c]))('counter %i -> %s', (counter, code) => {
    expect(hotp(RFC_SECRET, counter as number)).toBe(code);
  });
});

describe('TOTP SHA1, RFC 6238 Appendix B (8 digits)', () => {
  const vectors: Array<[number, string]> = [
    [59, '94287082'], [1111111109, '07081804'], [1111111111, '14050471'],
    [1234567890, '89005924'], [2000000000, '69279037'], [20000000000, '65353130'],
  ];
  it.each(vectors)('T=%i -> %s', (t, code) => expect(totp(RFC_SECRET, t, 8)).toBe(code));
});

describe('TOTP verification window', () => {
  const secret = base32Encode(RFC_SECRET);
  it('round-trips base32', () => expect(base32Decode(secret).equals(RFC_SECRET)).toBe(true));
  it('accepts current and adjacent steps, rejects older ones', () => {
    const now = 1_790_000_000;
    expect(verifyTotp(secret, totp(RFC_SECRET, now), now)).toBe(true);
    expect(verifyTotp(secret, totp(RFC_SECRET, now - 30), now)).toBe(true);
    expect(verifyTotp(secret, totp(RFC_SECRET, now - 90), now)).toBe(false);
    expect(verifyTotp(secret, 'abcdef', now)).toBe(false);
  });
});

describe('password hashing (scrypt N=2^17)', () => {
  it('verifies the right password and rejects others', async () => {
    const h = await hashPassword('kata-sandi-panjang-sekali');
    expect(h).toMatch(/^scrypt\$17\$8\$1\$/);
    expect(await verifyPassword('kata-sandi-panjang-sekali', h)).toBe(true);
    expect(await verifyPassword('kata-sandi-salah-sekali', h)).toBe(false);
    expect(await verifyPassword('apa saja', null)).toBe(false);
    expect(await verifyPassword('apa saja', 'bcrypt$garbage')).toBe(false);
  });
  it('rejects short passwords', async () => {
    await expect(hashPassword('pendek')).rejects.toThrow();
  });
});

describe('AES-256-GCM at rest', () => {
  it('round-trips and detects tampering', () => {
    const blob = encrypt('JBSWY3DPEHPK3PXP');
    expect(decrypt(blob)).toBe('JBSWY3DPEHPK3PXP');
    const b = Buffer.from(blob, 'base64');
    b[b.length - 1] ^= 1;
    expect(() => decrypt(b.toString('base64'))).toThrow();
  });
  it('rejects a truncated authentication tag (valid 8-byte prefix)', () => {
    // Empty plaintext: blob = iv(12) | tag(16). Keeping only 8 tag bytes leaves a *valid prefix*;
    // without authTagLength Node would accept it and decrypt successfully.
    const b = Buffer.from(encrypt(''), 'base64');
    expect(b.length).toBe(28);
    expect(() => decrypt(b.subarray(0, 20).toString('base64'))).toThrow();
  });
});
