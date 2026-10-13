import { create } from 'zustand';
import { isCloud } from '../cloud/config';
import { downloadPicture, listPictures, removePicture, uploadPicture } from '../cloud/pictures';
import { coverCrop, fitWithin } from '../domain/picture';

/**
 * Study backgrounds of the person's own (the owner's request, October 2026), beside the
 * ones that ship in `assets/backgrounds/study`.
 *
 * Where they are kept depends on where the record is. With an account, in its private
 * `pictures` bucket (`cloud/pictures.ts`): every device shows the same ones and none keeps
 * them; the picker downloads only the small thumbs, and a full picture only when it is the
 * one chosen. Without one (the desktop app on its own file), in this machine's IndexedDB as
 * before. Either way not in the record's rows or its copies: a few would make every saved
 * copy megabytes larger.
 *
 * Each is drawn small on the way in, so a 12 MB phone photo never travels or sits in the
 * page: at most 1920px on its longer side, turned the way its EXIF says, and a 360 × 270
 * thumb cut from its middle for the picker. Shown through `blob:` URLs made on the device
 * (the CSP allows `blob:` images and nothing more from outside the bundle).
 */

export const OWN_PREFIX = 'own-';
/** How many of one's own are kept; the Add tile goes once there are this many. */
export const OWN_MAX = 12;
const FULL = 1920;
const THUMB = { w: 360, h: 270 };

/** One picture as shown: its thumb, and the full picture once it has been asked for. */
export type OwnBackground = { name: string; thumb: string; url?: string };

/** Where the pictures are kept: the account's bucket, or this machine's IndexedDB. */
type Keeper = {
  /** The pictures kept, oldest first. */
  ids: () => Promise<string[]>;
  thumb: (id: string) => Promise<Blob>;
  full: (id: string) => Promise<Blob>;
  put: (id: string, full: Blob, thumb: Blob) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

// ── This machine (IndexedDB) ────────────────────────────────────────────

type Stored = { id: string; added: number; full: Blob; thumb: Blob };

const DB_NAME = 'aura-pictures';
const STORE = 'study-backgrounds';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB would not open'));
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
    });
  } finally {
    db.close();
  }
}

const allStored = () => run('readonly', (s) => s.getAll() as IDBRequest<Stored[]>);

async function one(id: string): Promise<Stored> {
  const s = await run('readonly', (st) => st.get(id) as IDBRequest<Stored | undefined>);
  if (!s) throw new Error('No such picture');
  return s;
}

const onThisMachine: Keeper = {
  ids: async () => (await allStored()).sort((a, b) => a.added - b.added).map((s) => s.id),
  thumb: async (id) => (await one(id)).thumb,
  full: async (id) => (await one(id)).full,
  put: (id, full, thumb) =>
    run('readwrite', (s) => s.put({ id, added: Date.now(), full, thumb } satisfies Stored)).then(
      () => undefined,
    ),
  remove: (id) => run('readwrite', (s) => s.delete(id)).then(() => undefined),
};

// ── The account ─────────────────────────────────────────────────────────

const inTheAccount: Keeper = {
  ids: listPictures,
  thumb: (id) => downloadPicture(id, true),
  full: (id) => downloadPicture(id, false),
  put: uploadPicture,
  remove: removePicture,
};

/**
 * Pictures this machine kept in IndexedDB before the record moved to the account: sent to
 * the account once, then the IndexedDB store removed, so none stays on the device.
 */
async function bringOver(already: Set<string>): Promise<string[]> {
  if (typeof indexedDB === 'undefined') return [];
  let stored: Stored[];
  try {
    stored = await allStored();
  } catch {
    return [];
  }
  const sent: string[] = [];
  for (const s of stored.sort((a, b) => a.added - b.added)) {
    if (!already.has(s.id)) await inTheAccount.put(s.id, s.full, s.thumb);
    sent.push(s.id);
  }
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = req.onerror = req.onblocked = () => resolve();
  });
  return sent;
}

const keeper = (): Keeper => (isCloud() ? inTheAccount : onThisMachine);

// ── Drawing one small ───────────────────────────────────────────────────

const toBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Could not encode the picture'))),
      'image/jpeg',
      quality,
    ),
  );

/** The picture kept and its thumb, drawn from whatever file was picked. */
async function prepare(file: Blob): Promise<{ full: Blob; thumb: Blob }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const size = fitWithin(bitmap.width, bitmap.height, FULL);
    if (!size.w) throw new Error('The picture has no size');
    const full = document.createElement('canvas');
    full.width = size.w;
    full.height = size.h;
    const g = full.getContext('2d');
    if (!g) throw new Error('No canvas to draw on');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bitmap, 0, 0, size.w, size.h);

    const crop = coverCrop(bitmap.width, bitmap.height, THUMB.w / THUMB.h);
    const thumb = document.createElement('canvas');
    thumb.width = THUMB.w;
    thumb.height = THUMB.h;
    const t = thumb.getContext('2d');
    if (!t) throw new Error('No canvas to draw on');
    t.imageSmoothingQuality = 'high';
    t.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, 0, 0, THUMB.w, THUMB.h);

    return { full: await toBlob(full, 0.86), thumb: await toBlob(thumb, 0.8) };
  } finally {
    bitmap.close();
  }
}

// ── The store ───────────────────────────────────────────────────────────

const idOf = (name: string) => name.slice(OWN_PREFIX.length);

type Store = {
  items: OwnBackground[];
  loaded: boolean;
  /** Reads the kept pictures' thumbs once; later calls wait on the first. */
  load: () => Promise<void>;
  /** The full picture's URL, fetched the first time it is asked for. */
  full: (name: string) => Promise<string | undefined>;
  /** Keeps a picked file as a background; its name, or null when it could not be kept. */
  add: (file: Blob) => Promise<string | null>;
  remove: (name: string) => Promise<void>;
};

let loading: Promise<void> | null = null;
const fetching = new Map<string, Promise<string | undefined>>();

export const useOwnBackgrounds = create<Store>((set, get) => ({
  items: [],
  loaded: false,

  load: () => {
    loading ??= (async () => {
      try {
        let ids = await keeper().ids();
        if (isCloud()) {
          const brought = await bringOver(new Set(ids)).catch(() => []);
          if (brought.length) ids = [...new Set([...ids, ...brought])];
        }
        const thumbs = await Promise.all(
          ids.map((id) =>
            keeper()
              .thumb(id)
              .catch(() => null),
          ),
        );
        set({
          items: ids.flatMap((id, i) =>
            thumbs[i]
              ? [{ name: `${OWN_PREFIX}${id}`, thumb: URL.createObjectURL(thumbs[i]) }]
              : [],
          ),
          loaded: true,
        });
      } catch {
        // No IndexedDB (a private window), or the account out of reach: only the built-in
        // ones for now. Asked again on the next start.
        set({ loaded: true });
      }
    })();
    return loading;
  },

  full: (name) => {
    const item = get().items.find((i) => i.name === name);
    if (!item) return Promise.resolve(undefined);
    if (item.url) return Promise.resolve(item.url);
    let p = fetching.get(name);
    if (!p) {
      p = keeper()
        .full(idOf(name))
        .then((blob) => {
          const url = URL.createObjectURL(blob);
          set({ items: get().items.map((i) => (i.name === name ? { ...i, url } : i)) });
          return url;
        })
        .catch(() => undefined)
        .finally(() => fetching.delete(name));
      fetching.set(name, p);
    }
    return p;
  },

  add: async (file) => {
    await get().load();
    if (get().items.length >= OWN_MAX) return null;
    try {
      const { full, thumb } = await prepare(file);
      const id = String(Date.now());
      await keeper().put(id, full, thumb);
      const item: OwnBackground = {
        name: `${OWN_PREFIX}${id}`,
        thumb: URL.createObjectURL(thumb),
        url: URL.createObjectURL(full),
      };
      set({ items: [...get().items, item] });
      return item.name;
    } catch {
      return null;
    }
  },

  remove: async (name) => {
    const item = get().items.find((i) => i.name === name);
    if (!item) return;
    await keeper().remove(idOf(name));
    if (item.url) URL.revokeObjectURL(item.url);
    URL.revokeObjectURL(item.thumb);
    set({ items: get().items.filter((i) => i.name !== name) });
  },
}));
