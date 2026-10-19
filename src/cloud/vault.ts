import {
  type Bytes,
  newDataKey,
  newRecoveryKey,
  readRecoveryKey,
  recordKeys,
  recoveryWrapKey,
  unwrapDataKey,
  wrapDataKey,
} from './crypto';
import { removeAllPictures } from './pictures';
import { removeAllRecords, setRecordKeys } from './record';
import { cloud } from './supabase';

/**
 * The data key: made once per account, kept on the server only wrapped (`vault`: once with
 * the password's key, once with the recovery key), and kept on each device once opened
 * there, so the password is typed once per device, not at every start.
 *
 * On the device it is in IndexedDB (`aura-keys`), never in the record's storage, and it goes
 * when the person signs out there or everywhere. Without IndexedDB (a private window) it is
 * kept in memory only, and the password is asked at each start.
 */

interface Vault {
  by_password: string;
  by_recovery: string;
}

let dataKey: Bytes | null = null;
let owner = '';

async function readVault(): Promise<Vault | null> {
  const { data, error } = await cloud()
    .from('vault')
    .select('by_password,by_recovery')
    .maybeSingle();
  if (error) throw error;
  return data ?? null;
}

async function writeVault(v: Partial<Vault>): Promise<void> {
  const { error } =
    v.by_password && v.by_recovery
      ? await cloud()
          .from('vault')
          .upsert({ ...v, user_id: owner, updated_at: new Date().toISOString() })
      : await cloud()
          .from('vault')
          .update({ ...v, updated_at: new Date().toISOString() })
          .eq('user_id', owner);
  if (error) throw error;
}

/** From here on the record is sealed and opened with this key, and this device keeps it. */
async function adopt(raw: Bytes, uid: string): Promise<void> {
  dataKey = raw;
  owner = uid;
  setRecordKeys(await recordKeys(raw));
  await keep(uid, raw);
}

/** Whether the account has its vault yet (one made before its first opening has none). */
export async function vaultExists(): Promise<boolean> {
  return (await readVault()) !== null;
}

export type Opened = 'opened' | 'none' | 'wrong';

/** Opens the record with the key drawn from the password: or there is no vault yet, or it is another password's. */
export async function openWithPassword(wrapKey: CryptoKey, uid: string): Promise<Opened> {
  const vault = await readVault();
  if (!vault) return 'none';
  try {
    await adopt(await unwrapDataKey(vault.by_password, wrapKey), uid);
    return 'opened';
  } catch {
    return 'wrong';
  }
}

/** Whether the password is the one the vault is wrapped with (Settings asks it first). */
export async function passwordOpensVault(wrapKey: CryptoKey): Promise<boolean> {
  const vault = await readVault();
  if (!vault) return false;
  return unwrapDataKey(vault.by_password, wrapKey).then(
    () => true,
    () => false,
  );
}

/** A new account's vault: a data key, and the recovery key to show once. */
export async function createVault(wrapKey: CryptoKey, uid: string): Promise<string> {
  const raw = newDataKey();
  const recovery = newRecoveryKey();
  owner = uid;
  await writeVault({
    by_password: await wrapDataKey(raw, wrapKey),
    by_recovery: await wrapDataKey(raw, await recoveryWrapKey(readRecoveryKey(recovery)!)),
  });
  await adopt(raw, uid);
  return recovery;
}

/** Opens the record with the recovery key as typed; false when it is not this record's. */
export async function openWithRecovery(typed: string, uid: string): Promise<boolean> {
  const bytes = readRecoveryKey(typed);
  if (!bytes) return false;
  const vault = await readVault();
  if (!vault) return false;
  try {
    await adopt(await unwrapDataKey(vault.by_recovery, await recoveryWrapKey(bytes)), uid);
    return true;
  } catch {
    return false;
  }
}

/** Wraps the open data key for a new password. */
export async function rewrapForPassword(wrapKey: CryptoKey): Promise<void> {
  if (!dataKey) throw new Error('The record is locked.');
  await writeVault({ by_password: await wrapDataKey(dataKey, wrapKey) });
}

/** A new recovery key; the old one stops opening anything. */
export async function replaceRecoveryKey(): Promise<string> {
  if (!dataKey) throw new Error('The record is locked.');
  const recovery = newRecoveryKey();
  await writeVault({
    by_recovery: await wrapDataKey(dataKey, await recoveryWrapKey(readRecoveryKey(recovery)!)),
  });
  return recovery;
}

/**
 * Starting again without the recovery key: the rows and pictures sealed with the old key can
 * never be opened, so they are removed, and a new data key and recovery key are made.
 */
export async function startFresh(wrapKey: CryptoKey, uid: string): Promise<string> {
  owner = uid;
  await removeAllRecords(uid);
  await removeAllPictures();
  return createVault(wrapKey, uid);
}

/** Opens the record with the key this device kept, if it has one for this account. */
export async function openFromDevice(uid: string): Promise<boolean> {
  const raw = await kept(uid);
  if (!raw) return false;
  await adopt(raw, uid);
  return true;
}

/** Locks the record again and forgets this device's key (signing out, a key gone stale). */
export async function lock(): Promise<void> {
  dataKey = null;
  setRecordKeys(null);
  await forget();
}

// ── This device's copy ──────────────────────────────────────────────────────

const DB = 'aura-keys';
const STORE = 'keys';
let memory: { uid: string; raw: Bytes } | null = null;

function database(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function request<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  go: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T | null> {
  return new Promise((resolve) => {
    try {
      const req = go(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function keep(uid: string, raw: Bytes): Promise<void> {
  memory = { uid, raw };
  const db = await database();
  if (!db) return;
  await request(db, 'readwrite', (s) => s.put(raw, uid));
  db.close();
}

async function kept(uid: string): Promise<Bytes | null> {
  if (memory?.uid === uid) return memory.raw;
  const db = await database();
  if (!db) return null;
  const raw = await request<unknown>(db, 'readonly', (s) => s.get(uid));
  db.close();
  return raw instanceof Uint8Array && raw.length === 32 ? new Uint8Array(raw) : null;
}

async function forget(): Promise<void> {
  memory = null;
  const db = await database();
  if (!db) return;
  await request(db, 'readwrite', (s) => s.clear());
  db.close();
}
