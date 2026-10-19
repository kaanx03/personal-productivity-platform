import { openBytes, sealBytes } from './crypto';
import { recordKeysNow } from './record';
import { cloud } from './supabase';

/**
 * The Study pictures of one's own, in the account: the private `pictures` bucket, under the
 * person's id (`supabase/migrations/…_pictures.sql`), so the phone and the computer show the
 * same ones and neither keeps them. Each is two JPEGs: `<id>.jpg` (at most 1920px) and
 * `<id>-thumb.jpg` (360 × 270, for the picker). Sealed like the record before they go up
 * (end-to-end, October 2026; the bucket takes sealed bytes alone) and opened on the device
 * after; read with the session, never through a public URL; shown from `blob:` URLs.
 */

const BUCKET = 'pictures';
const THUMB = '-thumb.jpg';
const SEALED = 'application/octet-stream';

function sealKey(): CryptoKey {
  const keys = recordKeysNow();
  if (!keys) throw new Error('The record is locked.');
  return keys.seal;
}

/** Sealed to its own path, so one picture cannot be passed off as another. */
async function seal(path: string, blob: Blob): Promise<Blob> {
  const sealed = await sealBytes(sealKey(), new Uint8Array(await blob.arrayBuffer()), path);
  return new Blob([sealed], { type: SEALED });
}

async function open(path: string, blob: Blob): Promise<Blob> {
  const plain = await openBytes(sealKey(), new Uint8Array(await blob.arrayBuffer()), path);
  return new Blob([plain], { type: 'image/jpeg' });
}

async function folder(): Promise<string> {
  const { data } = await cloud().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error('Not signed in.');
  return uid;
}

const bucket = () => cloud().storage.from(BUCKET);

/** The pictures kept, oldest first, by id. */
export async function listPictures(): Promise<string[]> {
  const dir = await folder();
  const { data, error } = await bucket().list(dir, {
    limit: 100,
    sortBy: { column: 'name', order: 'asc' },
  });
  if (error) throw error;
  return data
    .map((f) => f.name)
    .filter((n) => n.endsWith(THUMB))
    .map((n) => n.slice(0, -THUMB.length))
    .sort((a, b) => Number(a) - Number(b));
}

export async function downloadPicture(id: string, thumb: boolean): Promise<Blob> {
  const dir = await folder();
  const path = `${dir}/${id}${thumb ? THUMB : '.jpg'}`;
  const { data, error } = await bucket().download(path);
  if (error) throw error;
  return open(path, data);
}

export async function uploadPicture(id: string, full: Blob, thumb: Blob): Promise<void> {
  const dir = await folder();
  // Replacing allowed (the bucket's update rule permits it): a picture sent before its thumb
  // failed is sent again whole. Refused, the first half blocked every retry, and a device's
  // old pictures were never all brought over.
  const opts = { contentType: SEALED, upsert: true };
  const fullPath = `${dir}/${id}.jpg`;
  const thumbPath = `${dir}/${id}${THUMB}`;
  const a = await bucket().upload(fullPath, await seal(fullPath, full), opts);
  if (a.error) throw a.error;
  const b = await bucket().upload(thumbPath, await seal(thumbPath, thumb), opts);
  if (b.error) throw b.error;
}

/** Every picture in the person's folder: for starting again, when none can be opened. */
export async function removeAllPictures(): Promise<void> {
  const dir = await folder();
  for (;;) {
    const { data, error } = await bucket().list(dir, { limit: 100 });
    if (error) throw error;
    const files = data.filter((f) => f.id !== null).map((f) => `${dir}/${f.name}`);
    if (!files.length) return;
    const gone = await bucket().remove(files);
    if (gone.error) throw gone.error;
  }
}

export async function removePicture(id: string): Promise<void> {
  const dir = await folder();
  const { error } = await bucket().remove([`${dir}/${id}.jpg`, `${dir}/${id}${THUMB}`]);
  if (error) throw error;
}
