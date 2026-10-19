import { allUpserts } from '../db/client';
import { isEmpty, metaValue, rowsToState, stateToRows, type Tables } from '../db/rows';
import { withDevicePrefs } from '../domain/prefs';
import { clearLeftBehind } from '../lib/deviceStore';
import { forgetDevicePrefs, takeDevicePrefs } from '../lib/devicePrefs';
import { useAppStore } from '../store/useAppStore';
import { fetchTables, sendOps } from './record';
import { cloud } from './supabase';
import { startSync } from './sync';

/**
 * The signed-in account and everything it holds, read once signed in (and past the
 * authenticator, for an account that has one).
 *
 * An empty account opens empty. It used to offer the desktop's own file instead, when there
 * was one (`MoveRecord`, for the owner's first sign-in); with anyone able to make an account,
 * that would have offered one person's record to whoever signed in next on that computer.
 */
export async function readAccount(): Promise<{ tables: Tables; uid: string }> {
  // Asked of the server, not read from the stored session: a revoked session fails here.
  const { data, error } = await cloud().auth.getUser();
  if (error || !data.user) throw error ?? new Error('No user.');
  return { tables: await fetchTables(), uid: data.user.id };
}

export const accountEmpty = (tables: Tables): boolean => isEmpty(tables);

/**
 * The app starts on what the account holds, and keeps it in step from here on. Choices this
 * device kept for itself before they moved into the record fill what the record lacks, are
 * written like any change, and are removed from the device; so is anything else an earlier
 * version left in its storage (`clearLeftBehind`).
 */
export function begin(tables: Tables, uid: string): void {
  const state = rowsToState(tables);
  useAppStore.setState({ data: state });
  startSync(state, tables, uid);
  const device = takeDevicePrefs();
  if (Object.keys(device).length) {
    const prefs = withDevicePrefs(metaValue(tables, 'prefs'), device);
    useAppStore.setState({ data: { ...state, prefs } });
  }
  forgetDevicePrefs();
  clearLeftBehind();
}

/** An empty account starts as an empty record, written whole so the next start knows it. */
export async function beginEmpty(uid: string): Promise<void> {
  const empty = useAppStore.getState().data;
  const state = { ...empty, prefs: withDevicePrefs(undefined, takeDevicePrefs()) };
  await sendOps(allUpserts(state), uid);
  useAppStore.setState({ data: state });
  startSync(state, stateToRows(state), uid);
  forgetDevicePrefs();
  clearLeftBehind();
}
