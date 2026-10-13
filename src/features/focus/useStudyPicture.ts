import { useEffect } from 'react';
import { studyBackground } from '../../assets/backgrounds';
import { OWN_PREFIX, useOwnBackgrounds } from '../../lib/ownBackgrounds';
import { useStudyBackground } from '../../lib/studyBgPref';

/**
 * The chosen Study background, or undefined when there is none (or it has gone, or is
 * still on its way): one that ships with the app, or one of the person's own, whose full
 * picture is fetched the first time it is asked for (`StudyBackdrop` asks as the app
 * opens, so the page rarely waits on it).
 */
export function useStudyPicture(): string | undefined {
  const name = useStudyBackground((s) => s.name);
  const own = useOwnBackgrounds((s) => s.items);
  const loaded = useOwnBackgrounds((s) => s.loaded);
  const load = useOwnBackgrounds((s) => s.load);
  const full = useOwnBackgrounds((s) => s.full);
  const isOwn = name?.startsWith(OWN_PREFIX) ?? false;
  useEffect(() => {
    if (isOwn) void load();
  }, [isOwn, load]);
  useEffect(() => {
    if (isOwn && loaded && name) void full(name);
  }, [isOwn, loaded, name, full]);
  return isOwn ? own.find((o) => o.name === name)?.url : studyBackground(name);
}
