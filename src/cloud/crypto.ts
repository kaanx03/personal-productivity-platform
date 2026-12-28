import { TABLES, isKnownRow, keyOf, type Row, type Table } from '../db/rows';

/**
 * End-to-end encryption of the record (October 2026). Everything is locked on the device
 * before it is sent, so the server holds only what it cannot read. WebCrypto alone, no
 * library.
 *
 * - The **data key**: 32 random bytes, made once per account. Every row is sealed with a key
 *   drawn from it (AES-256-GCM, a fresh IV each time), and named by another (HMAC-SHA-256 of
 *   the row's table and key), so the server sees neither a table's name nor a date.
 * - The **password** never leaves the device. PBKDF2 (600,000 rounds, salted by the email)
 *   makes a master secret, and HKDF two things from it: the password Supabase Auth is given
 *   (`authPassword`), and the key that wraps the data key (`wrapKey`). The server learns the
 *   first and can work out nothing of the second.
 * - The **recovery key**: 20 random bytes, shown once as 32 letters and digits. It wraps the
 *   data key too, so a forgotten password does not lose the record.
 *
 * The two wraps live in `vault`; the rows in `records` (`supabase/migrations`). A wrong key
 * fails loudly (GCM checks every byte), never as a record that reads as nonsense.
 */

/** Bytes on an ArrayBuffer of their own: what WebCrypto and a Blob take. */
export type Bytes = Uint8Array<ArrayBuffer>;

const enc = new TextEncoder();
const dec = new TextDecoder();
const subtle = () => globalThis.crypto.subtle;
const random = (n: number): Bytes => globalThis.crypto.getRandomValues(new Uint8Array(n));

/** What every sealed text starts with, so a later scheme can be told apart. */
const V = 'v1.';
/** OWASP's figure for PBKDF2-HMAC-SHA256 (2023). A phone takes a second or two, once. */
export const KDF_ROUNDS = 600_000;

// ── Bytes and text ──────────────────────────────────────────────────────────

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64(text: string): Bytes {
  const s = text.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(s.padEnd(s.length + ((4 - (s.length % 4)) % 4), '='));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const concat = (a: Uint8Array, b: Uint8Array): Bytes => {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
};

// ── Keys ────────────────────────────────────────────────────────────────────

const hkdf = (info: string) => ({
  name: 'HKDF',
  hash: 'SHA-256',
  salt: new Uint8Array(0),
  info: enc.encode(info),
});

async function aesFrom(secret: Bytes, info: string): Promise<CryptoKey> {
  const base = await subtle().importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return subtle().deriveKey(hkdf(info), base, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

/** What a password becomes: the password Supabase Auth is given, and the vault's key. */
export interface PasswordKeys {
  authPassword: string;
  wrapKey: CryptoKey;
}

/** The salt is the email, so the same password gives every account different keys. */
const saltFor = (email: string) =>
  subtle().digest('SHA-256', enc.encode(`aura/v1/${email.trim().toLowerCase()}`));

export async function fromPassword(
  email: string,
  password: string,
  rounds = KDF_ROUNDS,
): Promise<PasswordKeys> {
  const base = await subtle().importKey(
    'raw',
    enc.encode(password.normalize('NFC')),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const master = new Uint8Array(
    await subtle().deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt: await saltFor(email), iterations: rounds },
      base,
      256,
    ),
  );
  const hk = await subtle().importKey('raw', master, 'HKDF', false, ['deriveBits', 'deriveKey']);
  const auth = new Uint8Array(await subtle().deriveBits(hkdf('aura/v1/auth'), hk, 256));
  const wrapKey = await subtle().deriveKey(
    hkdf('aura/v1/wrap'),
    hk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
  // Always within Supabase Auth's rule (both cases, a digit, 12 to 72 characters).
  return { authPassword: `Aa1.${toBase64(auth)}`, wrapKey };
}

/** A new account's data key. */
export const newDataKey = (): Bytes => random(32);

/** The keys the record is sealed and named with, drawn from the data key. */
export interface RecordKeys {
  seal: CryptoKey;
  name: CryptoKey;
}

export async function recordKeys(dataKey: Bytes): Promise<RecordKeys> {
  const base = await subtle().importKey('raw', dataKey, 'HKDF', false, ['deriveKey']);
  const [seal, name] = await Promise.all([
    subtle().deriveKey(hkdf('aura/v1/seal'), base, { name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]),
    subtle().deriveKey(
      hkdf('aura/v1/name'),
      base,
      { name: 'HMAC', hash: 'SHA-256', length: 256 },
      false,
      ['sign'],
    ),
  ]);
  return { seal, name };
}

// ── Sealing ─────────────────────────────────────────────────────────────────

/** AES-GCM with a fresh IV; `context`, if given, must be the same to open it again. */
export async function sealBytes(key: CryptoKey, plain: Bytes, context = ''): Promise<Bytes> {
  const iv = random(12);
  const ct = new Uint8Array(
    await subtle().encrypt(
      { name: 'AES-GCM', iv, additionalData: enc.encode(context) },
      key,
      plain,
    ),
  );
  return concat(iv, ct);
}

export async function openBytes(key: CryptoKey, sealed: Bytes, context = ''): Promise<Bytes> {
  const plain = await subtle().decrypt(
    { name: 'AES-GCM', iv: sealed.subarray(0, 12), additionalData: enc.encode(context) },
    key,
    sealed.subarray(12),
  );
  return new Uint8Array(plain);
}

export async function sealText(key: CryptoKey, text: string, context = ''): Promise<string> {
  return V + toBase64(await sealBytes(key, enc.encode(text), context));
}

export async function openText(key: CryptoKey, sealed: string, context = ''): Promise<string> {
  if (!sealed.startsWith(V)) throw new Error('Not a sealed text Aura knows.');
  return dec.decode(await openBytes(key, fromBase64(sealed.slice(V.length)), context));
}

/** The data key, wrapped for the vault. */
export const wrapDataKey = (dataKey: Uint8Array, key: CryptoKey): Promise<string> =>
  sealText(key, toBase64(dataKey), 'aura/v1/data-key');

/** Throws when the key is not the one it was wrapped with. */
export async function unwrapDataKey(wrapped: string, key: CryptoKey): Promise<Bytes> {
  const raw = fromBase64(await openText(key, wrapped, 'aura/v1/data-key'));
  if (raw.length !== 32) throw new Error('Not a data key.');
  return raw;
}

// ── Rows ────────────────────────────────────────────────────────────────────

const isTable = (t: unknown): t is Table =>
  typeof t === 'string' && (TABLES as readonly string[]).includes(t);

/** A row's name on the server: the same every time, and telling nothing of what it is. */
export async function rowId(keys: RecordKeys, table: Table, key: Row): Promise<string> {
  const mac = await subtle().sign(
    'HMAC',
    keys.name,
    enc.encode(`${table}\u0001${keyOf(table, key)}`),
  );
  return toBase64(new Uint8Array(mac));
}

/** A row as the server keeps it: its name, and its table and values sealed together. */
export async function sealRow(
  keys: RecordKeys,
  table: Table,
  row: Row,
): Promise<{ id: string; data: string }> {
  const id = await rowId(keys, table, row);
  // Sealed to its own name: the server cannot move one row's contents under another's.
  return { id, data: await sealText(keys.seal, JSON.stringify({ t: table, r: row }), id) };
}

/** A row that opened, of a table this version does not have: a page since removed. */
export class UnknownRowError extends Error {}

export async function openRow(
  keys: RecordKeys,
  id: string,
  data: string,
): Promise<{ table: Table; row: Row }> {
  const parsed = JSON.parse(await openText(keys.seal, data, id)) as { t?: unknown; r?: unknown };
  if (typeof parsed.r !== 'object' || parsed.r === null) throw new Error('Not a row.');
  if (!isTable(parsed.t) || !isKnownRow(parsed.t, parsed.r as Row)) {
    throw new UnknownRowError('Not a row Aura knows.');
  }
  return { table: parsed.t, row: parsed.r as Row };
}

// ── The recovery key ────────────────────────────────────────────────────────

/** Crockford's base 32: no I, L, O or U, so nothing reads as something else. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const RECOVERY_BYTES = 20;

/** A new recovery key, as it is shown: eight groups of four. */
export function newRecoveryKey(): string {
  const bytes = random(RECOVERY_BYTES);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5), 2)];
  return out.match(/.{4}/g)!.join('-');
}

/**
 * The bytes of a recovery key as typed: case, spaces and dashes do not matter, and the
 * letters that look like digits are read as them. Null when it cannot be one.
 */
export function readRecoveryKey(typed: string): Bytes | null {
  const s = typed.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (s.length !== 32 || [...s].some((c) => !ALPHABET.includes(c))) return null;
  let bits = '';
  for (const c of s) bits += ALPHABET.indexOf(c).toString(2).padStart(5, '0');
  const out = new Uint8Array(RECOVERY_BYTES);
  for (let i = 0; i < RECOVERY_BYTES; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  return out;
}

/** The key a recovery key wraps the data key with. Its 160 random bits need no stretching. */
export const recoveryWrapKey = (bytes: Bytes): Promise<CryptoKey> =>
  aesFrom(bytes, 'aura/v1/recovery');
