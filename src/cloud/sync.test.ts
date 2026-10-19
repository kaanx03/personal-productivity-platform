import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Op, Tables } from '../db/rows';

/**
 * The writer and the listener, with the network faked: `record.ts` (what is sent, what is
 * read) and the Supabase client (Realtime). Everything else is the real thing: the store,
 * `diffRows`, the mirror, the rebuild. Each test starts the module afresh, as a page does.
 * The sealing is left out here (`crypto.test.ts` holds it): a change arrives already open,
 * in the shape a table's row has.
 */
const net = vi.hoisted(() => ({
  sendOps: vi.fn<(ops: Op[], owner: string) => Promise<void>>(),
  fetchTables: vi.fn<() => Promise<Tables>>(),
  change: null as ((payload: unknown) => void) | null,
  status: null as ((status: string) => void) | null,
}));

vi.mock('./record', async () => {
  const { opFromChange } = await import('./mirror');
  return {
    sendOps: (ops: Op[], owner: string) => net.sendOps(ops, owner),
    fetchTables: () => net.fetchTables(),
    opFromRecordChange: (c: Parameters<typeof opFromChange>[0]) => Promise.resolve(opFromChange(c)),
  };
});

vi.mock('./supabase', () => {
  const channel = {
    on: (_event: string, _filter: unknown, cb: (payload: unknown) => void) => {
      net.change = cb;
      return channel;
    },
    subscribe: (cb: (status: string) => void) => {
      net.status = cb;
      return channel;
    },
  };
  return {
    cloud: () => ({
      auth: { getSession: () => Promise.resolve({ data: { session: { access_token: 't' } } }) },
      realtime: { setAuth: () => Promise.resolve() },
      channel: () => channel,
    }),
  };
});

const D = '2026-10-16';
const OWNER = 'owner-1';

/** A row of another device's, as Realtime reports it. */
const remote = (habit_id: string, value: number, eventType = 'INSERT') => ({
  table: 'habit_logs',
  eventType,
  new: { user_id: OWNER, date: D, habit_id, value },
  old: {},
});

const upsert = (habit_id: string, value: number): Op => ({
  table: 'habit_logs',
  kind: 'upsert',
  row: { date: D, habit_id, value },
});

async function start() {
  vi.resetModules();
  const win = new EventTarget();
  const doc = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('navigator', { onLine: true });
  const { useAppStore } = await import('../store/useAppStore');
  const { emptyState } = await import('../store/seed');
  const { stateToRows } = await import('../db/rows');
  const { useToast } = await import('../lib/toast');
  const sync = await import('./sync');
  const state = { ...emptyState(), since: '2026-10-01' };
  useAppStore.setState({ data: state });
  sync.startSync(state, stateToRows(state), OWNER);
  await vi.advanceTimersByTimeAsync(0); // Realtime subscribed
  const set = (habit: string, value: number) => useAppStore.getState().setValue(habit, D, value);
  const day = () => useAppStore.getState().data.logs[D];
  const status = () => sync.useSaveStatus.getState().status;
  const stuck = () => useToast.getState().items.some((t) => t.sticky);
  return { sync, set, day, status, stuck, win, doc, state, stateToRows };
}

// The modules are read once before the tests, outside their time limit: beside the rest of
// the suite, the first read took longer than a test is given. Each test starts them afresh
// (`start`), which is quick once they have been read.
beforeAll(async () => {
  vi.stubGlobal('window', new EventTarget());
  await Promise.all([import('./sync'), import('../store/seed'), import('../db/rows')]);
  vi.unstubAllGlobals();
}, 60_000);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 9, 16, 9, 0));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  net.sendOps.mockReset().mockResolvedValue(undefined);
  net.fetchTables.mockReset();
  net.change = null;
  net.status = null;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('writing', () => {
  it('sends a burst of changes once, a quarter-second after it settles, and says saved', async () => {
    const { set, status, sync } = await start();
    set('h1', 1);
    set('h1', 2);
    await vi.advanceTimersByTimeAsync(200);
    expect(net.sendOps).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(50);
    expect(net.sendOps).toHaveBeenCalledTimes(1);
    expect(net.sendOps).toHaveBeenCalledWith([upsert('h1', 2)], OWNER);
    expect(status()).toBe('saved');
    expect(sync.unsaved()).toBe(false);
  });

  it('sends a failed write again two seconds later, with a notice until it goes through', async () => {
    const { set, status, stuck, sync } = await start();
    net.sendOps.mockRejectedValueOnce(new Error('no connection'));
    set('h1', 3);
    await vi.advanceTimersByTimeAsync(250);
    expect(status()).toBe('failed');
    expect(stuck()).toBe(true);
    expect(sync.unsaved()).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(net.sendOps).toHaveBeenCalledTimes(2);
    expect(net.sendOps.mock.calls[1][0]).toEqual([upsert('h1', 3)]);
    expect(status()).toBe('saved');
    expect(stuck()).toBe(false);
  });

  it('writes at once when the page is hidden, without waiting', async () => {
    const { set, doc } = await start();
    set('h1', 4);
    doc.hidden = true;
    doc.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(net.sendOps).toHaveBeenCalledWith([upsert('h1', 4)], OWNER);
  });

  it('asks before the page closes while something is unsent', async () => {
    const { set, win } = await start();
    set('h1', 5);
    const leaving = new Event('beforeunload', { cancelable: true });
    win.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
  });
});

describe('another device', () => {
  it("lays its change on the record without undoing this device's unsent one", async () => {
    const { set, day } = await start();
    set('h1', 3);
    net.change!(remote('h2', 5));
    await vi.advanceTimersByTimeAsync(120);
    expect(day()).toEqual({ h1: 3, h2: 5 });
    await vi.advanceTimersByTimeAsync(250);
    // Only this device's own change goes out; the other's is already on the server.
    expect(net.sendOps).toHaveBeenLastCalledWith([upsert('h1', 3)], OWNER);
  });

  it('takes a late echo of an earlier write of its own for what it is', async () => {
    const { set, day } = await start();
    set('h1', 1);
    await vi.advanceTimersByTimeAsync(250);
    set('h1', 2);
    await vi.advanceTimersByTimeAsync(250);
    // The first write's echo arrives after the second was sent: it must not set 2 back to 1.
    net.change!(remote('h1', 1, 'UPDATE'));
    await vi.advanceTimersByTimeAsync(120);
    expect(day()).toEqual({ h1: 2 });
  });

  it('reads the whole record again after the connection comes back', async () => {
    const { day, state, stateToRows } = await start();
    net.fetchTables.mockResolvedValue(stateToRows({ ...state, logs: { [D]: { h9: 4 } } }));
    net.status!('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    expect(net.fetchTables).not.toHaveBeenCalled();
    net.status!('SUBSCRIBED');
    await vi.advanceTimersByTimeAsync(0);
    expect(net.fetchTables).toHaveBeenCalledTimes(1);
    expect(day()).toEqual({ h9: 4 });
  });
});
