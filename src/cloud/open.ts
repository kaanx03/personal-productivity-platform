import { allUpserts, loadTables } from '../db/client';
import {
  TABLES,
  isEmpty,
  metaValue,
  rowsToState,
  stateToRows,
  type Table,
  type Tables,
} from '../db/rows';
import { withDevicePrefs } from '../domain/prefs';
import { clearLeftBehind } from '../lib/deviceStore';
import { forgetDevicePrefs, takeDevicePrefs } from '../lib/devicePrefs';
import { isBlankRecord } from '../domain/record';
import type { AppState } from '../domain/types';
import { isTauri } from '../lib/platform';
import { useAppStore } from '../store/useAppStore';
import { fetchTables, sendOps } from './record';
import { cloud } from './supabase';
import { startSync } from './sync';

/** The signed-in account and everything it holds, read once after the second factor. */
export async function readAccount(): Promise<{ tables: Tables; uid: string }> {
  // Asked of the server, not read from the stored session: a revoked session fails here.
  const { data, error } = await cloud().auth.getUser();
  if (error || !data.user) throw error ?? new Error('No user.');
  return { tables: await fetchTables(), uid: data.user.id };
}

export const accountEmpty = (tables: Tables): boolean => isEmpty(tables);

/**
 * The record the desktop app kept on this computer before the account, if it holds
 * anything a person put there. Read only: the file is never changed or removed.
 */
export async function localRecord(): Promise<AppState | null> {
  if (!isTauri()) return null;
  try {
    const tables = await loadTables();
    if (isEmpty(tables)) return null;
    const state = rowsToState(tables);
    return isBlankRecord(state) ? null : state;
  } catch {
    return null;
  }
}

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

export type Moved = { ok: true; rows: number } | { ok: false; table?: Table };

/**
 * Brings this computer's record into the empty account, then reads it back and checks
 * every table holds as many rows as were sent. `meta` goes last (`TABLES` order), so a move
 * cut short leaves the account still reading as empty and the move is offered again; every
 * write is an upsert, so sending it twice does no harm.
 */
export async function moveLocal(local: AppState, uid: string): Promise<Moved> {
  const ops = allUpserts(local);
  try {
    await sendOps(ops, uid);
    const tables = await fetchTables();
    const expected = stateToRows(local);
    const short = TABLES.find((t) => tables[t].length !== expected[t].length);
    if (short) return { ok: false, table: short };
    begin(tables, uid);
    return { ok: true, rows: ops.length };
  } catch (e) {
    console.error('Aura: could not bring the record over', e);
    return { ok: false };
  }
}
