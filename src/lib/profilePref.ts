import { create } from 'zustand';

const KEY = 'aura.profile';

/**
 * The name as earlier versions kept it, a device preference in `localStorage`. The person
 * is in the record now (`AppState.profile`); this is read once, on the first start of a
 * version that has the record, to bring the name over (`store/legacyPrefs`). The
 * "welcomed" flag it also held went with the Welcome sheet — the setup's own
 * `profile.setupDone` is what the app asks.
 */
export type Profile = { name: string };

export const DEFAULT_PROFILE: Profile = { name: '' };

export const NAME_MAX = 40;

/** Checked on read — storage is editable. Whitespace is folded, the length capped. */
export function clampProfile(p: Partial<Profile> | null | undefined): Profile {
  const name =
    typeof p?.name === 'string' ? p.name.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX) : '';
  return { name };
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
