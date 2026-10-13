import { useAppStore } from '../store/useAppStore';

/**
 * The picture behind the Study page, or none (the default). Kept with the record
 * (`prefs.studyPicture`), so every device shows the same desk; only a name, and one whose
 * picture has since gone reads as none where it is drawn (`studyBackground`).
 */
type View = { name: string | null; set: (name: string | null) => void };

const set = (studyPicture: string | null) => useAppStore.getState().setPrefs({ studyPicture });

export function useStudyBackground<T>(select: (v: View) => T): T {
  return useAppStore((s) => select({ name: s.data.prefs.studyPicture, set }));
}

useStudyBackground.getState = (): View => ({
  name: useAppStore.getState().data.prefs.studyPicture,
  set,
});
