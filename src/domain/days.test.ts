import { describe, expect, it } from 'vitest';
import {
  JOURNAL_MIN_WORDS,
  RATING_LABEL,
  canClose,
  isEvening,
  isRating,
  journalEntries,
  pendingDay,
  ratingColor,
  ratingSeries,
  ratingStats,
  wordCount,
} from './days';
import { SCALE } from './scale';
import type { DayMap } from './types';

const wed = new Date(2025, 8, 24);
const entry = (rating: 1 | 2 | 3 | 4 | 5) => ({ rating, text: 'x', closedAt: 0 });

describe('wordCount', () => {
  it('counts words, not punctuation or dashes', () => {
    expect(wordCount('')).toBe(0);
    expect(wordCount('   ')).toBe(0);
    expect(wordCount('One two  three.')).toBe(3);
    expect(wordCount('Well — it was fine , mostly !')).toBe(5);
  });

  it('counts Turkish and Polish words like any others', () => {
    expect(wordCount('Bugün çok güzel bir gündü, Łódź değil')).toBe(7);
  });

  it('counts numbers as words', () => {
    expect(wordCount('Ran 5 km in 30 minutes')).toBe(6);
  });
});

describe('canClose', () => {
  const long = Array.from({ length: JOURNAL_MIN_WORDS }, () => 'word').join(' ');
  it('needs a rating and enough words', () => {
    expect(canClose(4, long)).toBe(true);
    expect(canClose(null, long)).toBe(false);
    expect(canClose(4, long.split(' ').slice(1).join(' '))).toBe(false);
  });
});

describe('ratings', () => {
  it('wears the ramp: 1 is red, 5 is deep green', () => {
    expect(ratingColor(1)).toBe(SCALE[1].color);
    expect(ratingColor(5)).toBe(SCALE[5].color);
    expect(RATING_LABEL[3]).toBe('Okay');
  });

  it('recognises only whole numbers from 1 to 5', () => {
    expect(isRating(3)).toBe(true);
    expect(isRating(0)).toBe(false);
    expect(isRating(2.5)).toBe(false);
    expect(isRating('4')).toBe(false);
  });
});

describe('isEvening', () => {
  it('starts at eight', () => {
    expect(isEvening(new Date(2025, 8, 24, 19, 59))).toBe(false);
    expect(isEvening(new Date(2025, 8, 24, 20, 0))).toBe(true);
  });
});

describe('pendingDay', () => {
  it('asks for yesterday when it was left open', () => {
    expect(pendingDay({}, wed, '2025-09-01')).toBe('2025-09-23');
  });

  it('asks for nothing once yesterday is closed', () => {
    expect(pendingDay({ '2025-09-23': entry(3) }, wed, '2025-09-01')).toBeNull();
  });

  it('never asks for a day before the app was first used', () => {
    expect(pendingDay({}, wed, '2025-09-24')).toBeNull();
    expect(pendingDay({}, wed, '2025-09-23')).toBe('2025-09-23');
  });
});

describe('ratingSeries and ratingStats', () => {
  const days: DayMap = { '2025-09-22': entry(4), '2025-09-24': entry(2), '2025-09-23': entry(4) };

  it('lays out the last days oldest first, rated or not', () => {
    const s = ratingSeries(days, wed, 4);
    expect(s.map((d) => d.key)).toEqual(['2025-09-21', '2025-09-22', '2025-09-23', '2025-09-24']);
    expect(s.map((d) => d.rating)).toEqual([undefined, 4, 4, 2]);
    expect(s[3].current).toBe(true);
  });

  it('averages only the rated days and counts each rating', () => {
    const stats = ratingStats(ratingSeries(days, wed, 4));
    expect(stats.rated).toBe(3);
    expect(stats.average).toBe(3.3);
    expect(stats.counts).toEqual([0, 1, 0, 2, 0]);
  });

  it('has no average when nothing is rated', () => {
    expect(ratingStats(ratingSeries({}, wed, 7)).average).toBeUndefined();
  });
});

describe('journalEntries', () => {
  it('lists closed days newest first and skips anything malformed', () => {
    const days = {
      '2025-09-20': entry(3),
      '2025-09-22': entry(5),
      '2025-09-21': { rating: 9, text: '', closedAt: 0 },
    } as unknown as DayMap;
    expect(journalEntries(days).map((e) => e.key)).toEqual(['2025-09-22', '2025-09-20']);
  });
});
