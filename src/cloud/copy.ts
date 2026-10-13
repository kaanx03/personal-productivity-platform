import { TABLES, isEmpty, rowsToState, stateToRows, type Row, type Tables } from '../db/rows';
import { isBlankRecord } from '../domain/record';
import type { AppState } from '../domain/types';

/**
 * A copy of the record as a file, for the connected app: the same rows as the database,
 * as JSON. Saved when the person asks (Settings), never by the app on its own; opened
 * from a file they pick. Pure, and tested.
 */

const APP = 'aura';
const VERSION = 1;

export function copyText(state: AppState, now: Date): string {
  return JSON.stringify({
    app: APP,
    version: VERSION,
    savedAt: now.toISOString(),
    tables: stateToRows(state),
  });
}

export type CopyParsed = { status: 'read'; state: AppState } | { status: 'notACopy' | 'empty' };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** A row with only what a column can hold: text, a finite number or nothing. */
function cleanRow(r: Record<string, unknown>): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(r)) {
    out[k] = typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)) ? v : null;
  }
  return out;
}

/**
 * Reads a copy's text. Anything that is not an Aura copy is refused whole rather than
 * half-read; a copy with nothing a person put there is refused too, as the desktop app
 * refuses one (`isBlankRecord`). The rows go through `rowsToState`, which checks every field.
 */
export function parseCopy(text: string): CopyParsed {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { status: 'notACopy' };
  }
  if (!isObject(raw) || raw.app !== APP || !isObject(raw.tables)) return { status: 'notACopy' };
  const tables: Partial<Tables> = {};
  for (const t of TABLES) {
    const rows = raw.tables[t];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) return { status: 'notACopy' };
    tables[t] = rows.filter(isObject).map(cleanRow);
  }
  if (isEmpty(tables)) return { status: 'notACopy' };
  const state = rowsToState(tables);
  return isBlankRecord(state) ? { status: 'empty' } : { status: 'read', state };
}
