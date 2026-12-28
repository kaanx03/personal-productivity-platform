import { describe, expect, it } from 'vitest';
import { authPassword } from '../../scripts/auth-password.mjs';
import {
  fromBase64,
  fromPassword,
  newDataKey,
  newRecoveryKey,
  openRow,
  UnknownRowError,
  openText,
  readRecoveryKey,
  recordKeys,
  recoveryWrapKey,
  rowId,
  sealRow,
  sealText,
  toBase64,
  unwrapDataKey,
  wrapDataKey,
} from './crypto';

// Few rounds, so the tests are quick; the scheme is the same at any count.
const ROUNDS = 1000;

describe('base64', () => {
  it('goes there and back, at any length', () => {
    for (const n of [0, 1, 2, 3, 31, 32, 33, 70_000]) {
      const bytes = new Uint8Array(n).map((_, i) => (i * 37) % 256);
      expect(fromBase64(toBase64(bytes))).toEqual(bytes);
    }
  });
});

describe('fromPassword', () => {
  it('gives Supabase Auth a password within its rule, never the one typed', async () => {
    const { authPassword } = await fromPassword('ana@example.com', 'Correct-Horse-42', ROUNDS);
    expect(authPassword).not.toContain('Correct-Horse-42');
    expect(authPassword.length).toBeGreaterThanOrEqual(12);
    expect(authPassword.length).toBeLessThanOrEqual(72);
    expect(authPassword).toMatch(/[a-z]/);
    expect(authPassword).toMatch(/[A-Z]/);
    expect(authPassword).toMatch(/\d/);
  });

  it('is the same for the same email and password, and the email is read without case', async () => {
    const a = await fromPassword('Ana@Example.com ', 'Correct-Horse-42', ROUNDS);
    const b = await fromPassword('ana@example.com', 'Correct-Horse-42', ROUNDS);
    expect(a.authPassword).toBe(b.authPassword);
  });

  it('differs for another account with the same password', async () => {
    const a = await fromPassword('ana@example.com', 'Correct-Horse-42', ROUNDS);
    const b = await fromPassword('ben@example.com', 'Correct-Horse-42', ROUNDS);
    expect(a.authPassword).not.toBe(b.authPassword);
  });

  it('matches what scripts/owner.mjs works out with Node', async () => {
    for (const [email, password] of [
      ['ana@example.com', 'Correct-Horse-42'],
      [' Ben@Example.com', 'Şifre-Çok-Güçlü-7'],
    ]) {
      expect((await fromPassword(email, password, ROUNDS)).authPassword).toBe(
        authPassword(email, password, ROUNDS),
      );
    }
  });

  it('wraps a data key only the same password opens', async () => {
    const data = newDataKey();
    const right = await fromPassword('ana@example.com', 'Correct-Horse-42', ROUNDS);
    const wrong = await fromPassword('ana@example.com', 'Correct-Horse-43', ROUNDS);
    const wrapped = await wrapDataKey(data, right.wrapKey);
    expect(await unwrapDataKey(wrapped, right.wrapKey)).toEqual(data);
    await expect(unwrapDataKey(wrapped, wrong.wrapKey)).rejects.toThrow();
  });
});

describe('the recovery key', () => {
  it('is shown as eight groups of four, and read back as typed', () => {
    const key = newRecoveryKey();
    expect(key).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    const bytes = readRecoveryKey(key)!;
    expect(bytes).toHaveLength(20);
    expect(readRecoveryKey(key.toLowerCase().replace(/-/g, ' '))).toEqual(bytes);
  });

  it('takes I, L and O for the digits they look like', () => {
    expect(readRecoveryKey('0000-0000-0000-0000-0000-0000-0000-0001')).toEqual(
      readRecoveryKey('oooo-oooo-oooo-oooo-oooo-oooo-oooo-oooi'),
    );
    expect(readRecoveryKey('1111111111111111111111111111111L')).toEqual(
      readRecoveryKey('11111111111111111111111111111111'),
    );
  });

  it('refuses what cannot be one', () => {
    expect(readRecoveryKey('')).toBeNull();
    expect(readRecoveryKey('ABCD-EFGH')).toBeNull();
    expect(readRecoveryKey('UUUU-UUUU-UUUU-UUUU-UUUU-UUUU-UUUU-UUUU')).toBeNull();
  });

  it('opens the data key it wrapped, and another does not', async () => {
    const data = newDataKey();
    const key = newRecoveryKey();
    const wrapped = await wrapDataKey(data, await recoveryWrapKey(readRecoveryKey(key)!));
    expect(await unwrapDataKey(wrapped, await recoveryWrapKey(readRecoveryKey(key)!))).toEqual(
      data,
    );
    const other = await recoveryWrapKey(readRecoveryKey(newRecoveryKey())!);
    await expect(unwrapDataKey(wrapped, other)).rejects.toThrow();
  });
});

describe('rows', () => {
  const row = { date: '2026-10-19', habit_id: 'h1', value: 3 };

  it('seal and open again, with their table', async () => {
    const keys = await recordKeys(newDataKey());
    const { id, data } = await sealRow(keys, 'habit_logs', row);
    expect(await openRow(keys, id, data)).toEqual({ table: 'habit_logs', row });
  });

  it('show the server nothing: no table, no date, no value', async () => {
    const keys = await recordKeys(newDataKey());
    const { id, data } = await sealRow(keys, 'habit_logs', row);
    for (const s of [id, data]) {
      expect(s).not.toMatch(/habit|2026|h1/);
    }
  });

  it('keep one name for one key, whatever the values, and seal afresh each time', async () => {
    const keys = await recordKeys(newDataKey());
    const a = await sealRow(keys, 'habit_logs', row);
    const b = await sealRow(keys, 'habit_logs', { ...row, value: 4 });
    expect(a.id).toBe(b.id);
    expect(a.id).toBe(await rowId(keys, 'habit_logs', { date: row.date, habit_id: 'h1' }));
    const again = await sealRow(keys, 'habit_logs', row);
    expect(again.data).not.toBe(a.data);
    // The same key in another table is another name.
    expect(await rowId(keys, 'focus_log', { date: row.date })).not.toBe(
      await rowId(keys, 'steps', { date: row.date }),
    );
  });

  it("cannot be opened under another row's name, nor with another account's key", async () => {
    const keys = await recordKeys(newDataKey());
    const a = await sealRow(keys, 'habit_logs', row);
    const b = await sealRow(keys, 'habit_logs', { ...row, habit_id: 'h2' });
    await expect(openRow(keys, b.id, a.data)).rejects.toThrow();
    await expect(openRow(await recordKeys(newDataKey()), a.id, a.data)).rejects.toThrow();
  });

  it('of a page since removed are told apart from ones that do not open', async () => {
    const keys = await recordKeys(newDataKey());
    // As an earlier version sealed it; this one has no such table to name a row of.
    const gone = JSON.stringify({ t: 'gone_log', r: { date: row.date, count: 1 } });
    const old = await sealText(keys.seal, gone, 'its-name');
    await expect(openRow(keys, 'its-name', old)).rejects.toBeInstanceOf(UnknownRowError);
    const value = await sealRow(keys, 'meta', { key: 'gone', value: '1' });
    await expect(openRow(keys, value.id, value.data)).rejects.toBeInstanceOf(UnknownRowError);
    const other = await sealRow(await recordKeys(newDataKey()), 'steps', {
      date: row.date,
      count: 1,
    });
    await expect(openRow(keys, other.id, other.data)).rejects.not.toBeInstanceOf(UnknownRowError);
  });

  it('refuse a sealed text that was changed', async () => {
    const keys = await recordKeys(newDataKey());
    const sealed = await sealText(keys.seal, 'hello');
    const bytes = fromBase64(sealed.slice(3));
    bytes[bytes.length - 1] ^= 1;
    await expect(openText(keys.seal, `v1.${toBase64(bytes)}`)).rejects.toThrow();
  });
});
