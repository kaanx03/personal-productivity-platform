import { describe, expect, it, vi } from 'vitest';
import { loadOnce } from './loadOnce';

describe('loadOnce', () => {
  it('loads once and hands every caller the same answer', async () => {
    const load = vi.fn(() => Promise.resolve(42));
    const get = loadOnce(load);
    expect(await Promise.all([get(), get(), get()])).toEqual([42, 42, 42]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('forgets a load that failed, so the next ask tries again', async () => {
    const load = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue('foods');
    const get = loadOnce(load);
    await expect(get()).rejects.toThrow('offline');
    expect(await get()).toBe('foods');
    expect(await get()).toBe('foods');
    expect(load).toHaveBeenCalledTimes(2);
  });
});
