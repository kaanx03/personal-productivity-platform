// The icon font, cut down to the icons the app uses (`pnpm icons`).
//
// Material Symbols Outlined holds about 3,800 icons in 3.8 MB, and the app uses about a
// hundred: the whole font was most of what the app carried in fonts, and it is
// `font-display: block`, so no icon showed until all of it was read. This finds every
// string in `src` that is an icon's name (checked against the package's own list), asks
// Google Fonts for the font with only those (its own subsetting, `icon_names`), at the axes
// the app sets (FILL 0 to 1, weight 350 to 400, grade 0, optical size 24), and writes it to
// `src/assets/fonts` with the list of names beside it.
//
// `src/styles/icons.test.ts` fails when the code names an icon the file does not hold: run
// this again then. An icon missing from the file is drawn as its name, in letters.
//
// Use an icon's current name, as the package lists it. The whole font still drew a few old
// names too (`restore`, `vibration`, now `history` and `mobile_vibrate`); they are not in the
// list, so they were not cut into this one, and they showed as words until they were renamed.

import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const OUT = join(SRC, 'assets', 'fonts');

/** Every icon name the package knows. */
const known = new Set(
  readFileSync(join(ROOT, 'node_modules', 'material-symbols', 'index.d.ts'), 'utf8')
    .match(/"[a-z0-9_]+"/g)
    .map((s) => s.slice(1, -1)),
);

/** The app's code, without its tests and its words (`en.ts` holds text, not icons). */
function sources(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    const rel = relative(SRC, path).replaceAll('\\', '/');
    if (!/\.(ts|tsx)$/.test(name) || /\.test\.ts$/.test(name) || rel === 'i18n/en.ts') return [];
    return [readFileSync(path, 'utf8')];
  });
}

const names = [
  ...new Set(
    sources(SRC)
      .flatMap((text) => text.match(/['"][a-z][a-z0-9_]*['"]/g) ?? [])
      .map((s) => s.slice(1, -1))
      .filter((s) => known.has(s)),
  ),
].sort();

const css = await fetch(
  'https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,350..400,0..1,0' +
    `&icon_names=${names.join(',')}&display=block`,
  // A current browser's name, or the answer is a font format older than woff2.
  {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
    },
  },
).then((r) => {
  if (!r.ok) throw new Error(`Google Fonts answered ${r.status}`);
  return r.text();
});
// The address carries no extension (`…/l/font?kit=…`): it is the format beside it that says.
const url = css.match(/url\((https:[^)]+)\)\s*format\(['"]woff2['"]\)/)?.[1];
if (!url) throw new Error(`No woff2 in the answer:\n${css}`);
const font = Buffer.from(await (await fetch(url)).arrayBuffer());

writeFileSync(join(OUT, 'material-symbols-outlined.woff2'), font);
writeFileSync(
  join(OUT, 'material-symbols-outlined.json'),
  `${JSON.stringify(
    {
      source:
        'Material Symbols Outlined (Apache License 2.0), subset by Google Fonts to these icons (scripts/icons.mjs)',
      names,
    },
    null,
    2,
  )}\n`,
);
console.log(`${names.length} icons, ${(font.length / 1024).toFixed(1)} KB`);
