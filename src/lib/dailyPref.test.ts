import { describe, expect, it } from 'vitest';
import { DEFAULT_DAILY, clampDaily, resolveLocation } from './dailyPref';

describe('clampDaily', () => {
  });

  });

  });

  it('clamps the calorie targets', () => {
    expect(clampDaily({ eatTarget: 50 }).eatTarget).toBe(800);
    expect(clampDaily({ eatTarget: NaN }).eatTarget).toBe(2200);
    expect(clampDaily({ burnTarget: 0 }).burnTarget).toBe(50);
    expect(clampDaily({ burnTarget: 99999 }).burnTarget).toBe(3000);
    expect(clampDaily({}).burnTarget).toBe(500);
  });

  it('reads the old single target as the eating target', () => {
    expect(clampDaily({ kcalTarget: 2600 }).eatTarget).toBe(2600);
    expect(clampDaily({ kcalTarget: 2600, eatTarget: 1900 }).eatTarget).toBe(1900);
    expect(clampDaily({ kcalTarget: 2600 })).not.toHaveProperty('kcalTarget');
  });
});
