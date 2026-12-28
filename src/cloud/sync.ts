import { REALTIME_SUBSCRIBE_STATES } from '@supabase/supabase-js';
import { create } from 'zustand';
import { diffRows, rowsToState, type Tables } from '../db/rows';
import type { AppState } from '../domain/types';
import { t } from '../i18n';
import { toast } from '../lib/toast';
import { useAppStore } from '../store/useAppStore';
import {
  SentLately,
  alreadyIn,
  applyToMirror,
  cloneMirror,
  mirrorOf,
  mirrorTables,
  replaceEqualDeep,
  type Change,
  type Mirror,
} from './mirror';
import { fetchTables, opFromRecordChange, removeLeftovers, sendOps } from './record';
import { cloud } from './supabase';

/**
 * Keeps the store and the Supabase record in step, both ways.
 *
 * - **Out**: every change to the store is written a quarter-second after it settles, as the
 *   rows it touched (`diffRows`), one write at a time. A failed write is tried again, and
 *   while it fails a notice says so and stays: nothing claims to be saved that is not.
 *   Nothing is kept for later on this device; a change not yet written lives in memory
 *   only, and closing the page then asks first.
 * - **In**: another device's writes arrive over Realtime and are laid on the mirror (what
 *   the server holds); the store is rebuilt from it, with this device's unsent changes on
 *   top. After the connection drops, or the page has been hidden a while, the whole record
 *   is read again, since Realtime does not replay what was missed.
 */

export type SaveStatus = 'saved' | 'saving' | 'failed' | 'offline';

/** For anything on screen that says whether the record is saved. */
export const useSaveStatus = create<{ status: SaveStatus }>(() => ({ status: 'saved' }));
const setStatus = (status: SaveStatus) => {
  if (useSaveStatus.getState().status !== status) useSaveStatus.setState({ status });
};

let owner = '';
let mirror: Mirror = mirrorOf({});
/** The state the server holds, as of the last write or arrival. */
let written: AppState | null = null;
let chain: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | undefined;
const sent = new SentLately();

/** One thing at a time: a write, a rebuild and a reload never interleave. */
function queue(task: () => Promise<void> | void, onError: (e: unknown) => void): Promise<void> {
  chain = chain.then(task).catch(onError);
  return chain;
}

/** Whether the store holds something the server does not have yet. */
export const unsaved = (): boolean => written !== null && useAppStore.getState().data !== written;

// ── Out ─────────────────────────────────────────────────────────────────

const RETRY_DELAYS = [2_000, 4_000, 8_000, 16_000, 32_000];
let failures = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let failNotice: number | null = null;
let offlineNotice: number | null = null;

function saved() {
  failures = 0;
  clearTimeout(retryTimer);
  if (failNotice !== null) toast.dismiss(failNotice);
  failNotice = null;
  setStatus(navigator.onLine ? 'saved' : 'offline');
}

function failed(e: unknown) {
  console.error('Aura: could not save', e);
  setStatus(navigator.onLine ? 'failed' : 'offline');
  if (navigator.onLine && (failNotice === null || !toast.showing(failNotice))) {
    failNotice = toast.stuck(t('app.saveFailed'));
  }
  const delay = RETRY_DELAYS[failures];
  failures++;
  clearTimeout(retryTimer);
  if (delay !== undefined) retryTimer = setTimeout(() => void flush(), delay);
}

/** Writes what changed since the last write. On a failure the next flush sends it again. */
export function flush(): Promise<void> {
  clearTimeout(timer);
  return queue(async () => {
    const next = useAppStore.getState().data;
    if (!written || next === written) return;
    const ops = diffRows(written, next);
    if (ops.length) {
      setStatus('saving');
      sent.note(ops, Date.now());
      await sendOps(ops, owner);
      applyToMirror(mirror, ops);
    }
    written = next;
    if (!unsaved()) saved();
  }, failed);
}

/** Writes now and says whether everything is saved: for a restore, before it says done. */
export async function saveNow(): Promise<boolean> {
  await flush();
  return !unsaved();
}

/** Removes what is left of pages the app no longer has; throws when it cannot. */
export const forgetLeftovers = (): Promise<void> => removeLeftovers(owner);

// ── In ──────────────────────────────────────────────────────────────────

/**
 * Rebuilds the store from the mirror, keeping this device's unsent changes. Every part
 * that did not change stays the same object (`replaceEqualDeep`), so only what another
 * device touched re-renders, and the next write compares only that.
 */
function rebase() {
  if (!written) return;
  const current = useAppStore.getState().data;
  const pending = current === written ? [] : diffRows(written, current);
  const base = replaceEqualDeep(written, rowsToState(mirrorTables(mirror)));
  let next = base;
  if (pending.length) {
    const mine = cloneMirror(mirror);
    applyToMirror(mine, pending);
    next = replaceEqualDeep(current, rowsToState(mirrorTables(mine)));
  }
  written = base;
  if (next !== current) useAppStore.setState({ data: next });
}

let inbox: Change[] = [];
let inboxTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * A burst of changes (another device's write is a row each) becomes one rebuild. Each is
 * opened first (`opFromRecordChange`): what arrives is sealed.
 */
function receive(change: Change) {
  inbox.push(change);
  clearTimeout(inboxTimer);
  inboxTimer = setTimeout(
    () =>
      void queue(
        async () => {
          const changes = inbox;
          inbox = [];
          const ops = await Promise.all(changes.map(opFromRecordChange));
          const now = Date.now();
          let news = false;
          for (const op of ops) {
            if (!op || alreadyIn(mirror, op) || sent.isEcho(op, now)) continue;
            applyToMirror(mirror, [op]);
            news = true;
          }
          if (news) rebase();
        },
        (e) => console.error('Aura: could not take in a change', e),
      ),
    120,
  );
}

/** Reads the whole record again and rebuilds from it. */
export function refresh(): Promise<void> {
  return queue(
    async () => {
      mirror = mirrorOf(await fetchTables());
      rebase();
    },
    (e) => console.error('Aura: could not read the record again', e),
  );
}

// ── Start ───────────────────────────────────────────────────────────────

let started = false;

/** A page hidden for longer than this may have missed changes: it reads the record again. */
const STALE_AFTER_MS = 30_000;

/**
 * From here on the store is the record: `state` is what was read (`tables`), and every
 * change is written. Called once, after sign-in and the first read.
 */
export function startSync(state: AppState, tables: Tables, uid: string): void {
  owner = uid;
  mirror = mirrorOf(tables);
  written = state;
  if (started) return;
  started = true;

  useAppStore.subscribe((s, prev) => {
    if (s.data === prev.data || s.data === written) return;
    clearTimeout(timer);
    // A change starts the retries over: it is a new chance for the write to go through.
    failures = 0;
    timer = setTimeout(() => void flush(), 250);
  });

  // A change not yet written would be lost with the page: the browser asks first.
  window.addEventListener('beforeunload', (e) => {
    if (!unsaved()) return;
    void flush();
    e.preventDefault();
    e.returnValue = '';
  });

  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      // A phone may put the page away for good once it is hidden: write now.
      hiddenAt = Date.now();
      void flush();
    } else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) {
      void refresh();
    }
  });

  window.addEventListener('offline', () => {
    setStatus('offline');
    if (offlineNotice === null || !toast.showing(offlineNotice)) {
      offlineNotice = toast.stuck(t('cloud.offline'));
    }
  });
  window.addEventListener('online', () => {
    if (offlineNotice !== null) toast.dismiss(offlineNotice);
    offlineNotice = null;
    setStatus(unsaved() ? 'saving' : 'saved');
    void flush();
    void refresh();
  });
  if (!navigator.onLine) window.dispatchEvent(new Event('offline'));

  void listen();
}

/**
 * Subscribes to the record's changes (the one table, `records`). Realtime checks each change
 * against the same rule as a read, with the subscriber's token, so it must hold the aal2
 * one: supabase-js hands Realtime a new token on sign-in and on refresh, but not when the
 * second factor is verified, and with the first-factor token it would be told nothing at all.
 */
async function listen() {
  const { data } = await cloud().auth.getSession();
  if (data.session) await cloud().realtime.setAuth(data.session.access_token);
  let joined = false;
  cloud()
    .channel('aura-record')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, (p) =>
      receive(p as unknown as Change),
    )
    .subscribe((status) => {
      if (status !== REALTIME_SUBSCRIBE_STATES.SUBSCRIBED) return;
      // Joined again after a drop: whatever happened in between was not sent.
      if (joined) void refresh();
      joined = true;
    });
}
