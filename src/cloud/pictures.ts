import { cloud } from './supabase';

/**
 * The Study pictures of the owner's own, in the account: the private `pictures` bucket,
 * under the owner's id (`supabase/migrations/…_pictures.sql`), so the phone and the computer
 * show the same ones and neither keeps them. Each is two JPEGs: `<id>.jpg` (at most 1920px)
 * and `<id>-thumb.jpg` (360 × 270, for the picker). Read with the session, never through a
 * public URL; shown from `blob:` URLs made on the device.
 */

const BUCKET = 'pictures';
const THUMB = '-thumb.jpg';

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
  const { data, error } = await bucket().download(`${dir}/${id}${thumb ? THUMB : '.jpg'}`);
  if (error) throw error;
  return data;
}

export async function uploadPicture(id: string, full: Blob, thumb: Blob): Promise<void> {
  const dir = await folder();
  const opts = { contentType: 'image/jpeg', upsert: false };
  const a = await bucket().upload(`${dir}/${id}.jpg`, full, opts);
  if (a.error) throw a.error;
  const b = await bucket().upload(`${dir}/${id}${THUMB}`, thumb, opts);
  if (b.error) throw b.error;
}

export async function removePicture(id: string): Promise<void> {
  const dir = await folder();
  const { error } = await bucket().remove([`${dir}/${id}.jpg`, `${dir}/${id}${THUMB}`]);
  if (error) throw error;
}
