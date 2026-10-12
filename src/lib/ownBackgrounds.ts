import { create } from 'zustand';
import { coverCrop, fitWithin } from '../domain/picture';

/**
 * Study backgrounds of the person's own (the owner's request, October 2026), beside the
 * ones that ship in `assets/backgrounds/study`.
 *
 * Kept on this machine, like the choice of background itself (`studyBgPref`): in the
 * WebView's IndexedDB, as two JPEG blobs each, not in the record and not in its copies. A
 * picture is how the desk looks, not something done, and a few of them would make every
 * saved copy megabytes larger. `localStorage` would not hold them (a few MB in all, strings
 * only); IndexedDB keeps blobs and has room.
 *
 * Each is drawn small on the way in, so a 12 MB phone photo never sits in the page: at most
 * 1920px on its longer side, turned the way its EXIF says, and a 360 × 270 thumb cut from its
 * middle for the picker. Shown through `blob:` URLs (the CSP allows `blob:` images and
 * nothing more from outside the bundle).
 */

export const OWN_PREFIX = 'own-';
/** How many of one's own are kept; the Add tile goes once there are this many. */
export const OWN_MAX = 12;
const FULL = 1920;
const THUMB = { w: 360, h: 270 };

type Stored = { id: string; added: number; full: Blob; thumb: Blob };
export type OwnBackground = { name: string; url: string; thumb: string };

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

const shown = (s: Stored): OwnBackground => ({
  name: `${OWN_PREFIX}${s.id}`,
  url: URL.createObjectURL(s.full),
  thumb: URL.createObjectURL(s.thumb),
});

type Store = {
  items: OwnBackground[];
  loaded: boolean;
  /** Reads the kept pictures once; later calls wait on the first. */
  load: () => Promise<void>;
  /** Keeps a picked file as a background; its name, or null when it could not be read. */
  add: (file: Blob) => Promise<string | null>;
  remove: (name: string) => Promise<void>;
};

let loading: Promise<void> | null = null;

export const useOwnBackgrounds = create<Store>((set, get) => ({
  items: [],
  loaded: false,
  load: () => {
    loading ??= (async () => {
      try {
        const all = await run('readonly', (s) => s.getAll() as IDBRequest<Stored[]>);
        set({ items: all.sort((a, b) => a.added - b.added).map(shown), loaded: true });
      } catch {
        // No IndexedDB (a private window, or storage refused): only the built-in ones.
        set({ loaded: true });
      }
    })();
    return loading;
  },
  add: async (file) => {
    await get().load();
    if (get().items.length >= OWN_MAX) return null;
    try {
      const { full, thumb } = await prepare(file);
      const stored: Stored = { id: String(Date.now()), added: Date.now(), full, thumb };
      await run('readwrite', (s) => s.put(stored));
      const item = shown(stored);
      set({ items: [...get().items, item] });
      return item.name;
    } catch {
      return null;
    }
  },
  remove: async (name) => {
    const item = get().items.find((i) => i.name === name);
    if (!item) return;
    await run('readwrite', (s) => s.delete(name.slice(OWN_PREFIX.length)));
    URL.revokeObjectURL(item.url);
    URL.revokeObjectURL(item.thumb);
    set({ items: get().items.filter((i) => i.name !== name) });
  },
}));
