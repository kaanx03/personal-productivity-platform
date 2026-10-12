import { create } from 'zustand';

const KEY = 'aura.study.bg';

/**
 * The picture behind the Study page, or none (the default).
 *
 * A device preference, like the phase lengths and the theme: it is how the desk looks here,
 * not something done. Only a name is kept; one whose picture has since gone reads as none
 * where it is drawn (`studyBackground`).
 */
const read = (): string | null => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw && /^[\w-]{1,40}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
};

type Store = {
  name: string | null;
  set: (name: string | null) => void;
};

export const useStudyBackground = create<Store>((set) => ({
  name: read(),
  set: (name) => {
    try {
      if (name === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, name);
    } catch {
      // Storage refused: the choice still holds until the window closes.
    }
    set({ name });
  },
}));
