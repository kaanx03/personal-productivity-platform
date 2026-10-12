import { useEffect } from 'react';
import { studyBackground } from '../../assets/backgrounds';
import { OWN_PREFIX, useOwnBackgrounds } from '../../lib/ownBackgrounds';
import { useStudyBackground } from '../../lib/studyBgPref';

/**
 * The chosen Study background, or undefined when there is none (or it has gone): one that
 * ships with the app, or one of the person's own, read from this machine the first time it
 * is asked for (`StudyBackdrop` asks as the app opens, so the page rarely waits on it).
 */
export function useStudyPicture(): string | undefined {
  const name = useStudyBackground((s) => s.name);
  const own = useOwnBackgrounds((s) => s.items);
  const load = useOwnBackgrounds((s) => s.load);
  const isOwn = name?.startsWith(OWN_PREFIX) ?? false;
  useEffect(() => {
    if (isOwn) void load();
  }, [isOwn, load]);
  return isOwn ? own.find((o) => o.name === name)?.url : studyBackground(name);
}
