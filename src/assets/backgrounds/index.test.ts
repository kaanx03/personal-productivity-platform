import { describe, expect, it } from 'vitest';
import { QUIT_KINDS } from '../../domain/types';
import {
  STUDY_BACKGROUNDS,
  hasQuitPhoto,
  quitPhoto,
  studyBackground,
  studyBackgroundThumb,
} from '.';

describe('quit photographs', () => {
  it('every kind on the sheet has its own', () => {
    for (const k of QUIT_KINDS) expect(hasQuitPhoto(k), k).toBe(true);
  });

  it('are all different pictures', () => {
    expect(new Set(QUIT_KINDS.map(quitPhoto)).size).toBe(QUIT_KINDS.length);
  });
});

describe('Study backgrounds', () => {
  it('are listed in their number order, each with its picker thumb', () => {
    expect(STUDY_BACKGROUNDS.length).toBeGreaterThan(0);
    expect(STUDY_BACKGROUNDS).toEqual(
      [...STUDY_BACKGROUNDS].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })),
    );
    for (const n of STUDY_BACKGROUNDS) {
      expect(studyBackground(n), n).toBeTruthy();
      expect(studyBackgroundThumb(n), n).toBeTruthy();
    }
  });

  it('reads none, or a picture that is gone, as no background', () => {
    expect(studyBackground(null)).toBeUndefined();
    expect(studyBackground('gone')).toBeUndefined();
  });
});
