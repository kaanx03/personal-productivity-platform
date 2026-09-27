import { describe, expect, it } from 'vitest';
import { DEFAULT_DAILY, clampDaily, resolveLocation } from './dailyPref';

describe('clampDaily', () => {
  });

  });

  });

  it('clamps the calorie target', () => {
    expect(clampDaily({ kcalTarget: 50 }).kcalTarget).toBe(800);
    expect(clampDaily({ kcalTarget: NaN }).kcalTarget).toBe(2200);
  });
});
