import { create } from 'zustand';

const KEY = 'aura.profile';

/**
 * Who uses the app — just a name, for the greeting on Today. It is used as typed: the
 * field asks what to call you, so "Kaan" and "Mustafa Kaan" are both right answers.
 *
 * in `AppState`, and never leaves this machine. `welcomed` records that the first-run
 * sheet has been seen, answered or skipped, so it asks once.
 */
export type Profile = { name: string; welcomed: boolean };

export const DEFAULT_PROFILE: Profile = { name: '', welcomed: false };

export const NAME_MAX = 40;

/** Checked on read — storage is editable. Whitespace is folded, the length capped. */
export function clampProfile(p: Partial<Profile> | null | undefined): Profile {
  const name =
    typeof p?.name === 'string' ? p.name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';
  return { name, welcomed: p?.welcomed === true };
}

const read = (): Profile => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw ? clampProfile(JSON.parse(raw) as Partial<Profile>) : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
};

type Store = {
  profile: Profile;
  set: (next: Partial<Profile>) => void;
};

export const useProfile = create<Store>((set, get) => ({
  profile: read(),
  set: (next) => {
    const profile = clampProfile({ ...get().profile, ...next });
    try {
      localStorage.setItem(KEY, JSON.stringify(profile));
    } catch {
      // Storage full or blocked: the name still applies for this session.
    }
    set({ profile });
  },
}));
