import { describe, expect, it } from 'vitest';
// Every icon name there is: the package's own list (its types), read as text.
import list from 'material-symbols/index.d.ts?raw';
import kept from '../assets/fonts/material-symbols-outlined.json';

/**
 * The icon font is cut down to the icons the app names (`scripts/icons.mjs`). One named in
 * the code but not in the file would be drawn as its name, in letters: this fails first, and
 * `pnpm icons` puts it in. The names are found as the script finds them: every string in the
 * code (not the tests, not `en.ts`) that is an icon's name.
 */
const known = new Set((list.match(/"[a-z0-9_]+"/g) ?? []).map((s) => s.slice(1, -1)));
const code = import.meta.glob<string>(['../**/*.{ts,tsx}', '!../**/*.test.ts', '!../i18n/en.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('the icon font', () => {
  it('finds the code and the names to check', () => {
    expect(Object.keys(code).length).toBeGreaterThan(100);
    expect(known.size).toBeGreaterThan(3000);
  });

  it('holds every icon the code names', () => {
    const used = new Set(
      Object.values(code)
        .flatMap((src) => src.match(/['"][a-z][a-z0-9_]*['"]/g) ?? [])
        .map((s) => s.slice(1, -1))
        .filter((s) => known.has(s)),
    );
    expect([...used].filter((name) => !kept.names.includes(name))).toEqual([]);
  });
});
