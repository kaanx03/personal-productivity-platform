// Builds src/assets/foods.json: the foods the Calories page finds without the internet, from
// the USDA's FoodData Central (public domain): SR Legacy, about 7,800 foods as bought (an
// egg, raw rice, chicken breast), and the FNDDS survey foods, about 5,400 as eaten (fried
// rice, a cheeseburger), each with the household measures people use (1 large, 1 cup).
//
// Run with `pnpm foods [cacheDir]`. The zips are downloaded once into cacheDir (default
// .foods-cache) and opened there with `tar`, which Windows 10 and later carry.
//
// Per food the output keeps its FoodData Central id, its name, and per 100 g its kcal and
// grams of protein, fat and carbohydrate; then up to four measures as [label, grams].
//
// The vitamins and minerals go to a file of their own, src/assets/food-micros.json, read
// only when a food is opened: the search list stays as small as it was. Per food, per
// 100 g, in the order of MICROS (null where the USDA has no figure).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = 'https://fdc.nal.usda.gov/fdc-datasets/';
const SETS = [
  'FoodData_Central_survey_food_csv_2024-10-31',
  'FoodData_Central_sr_legacy_food_csv_2018-04',
];
const CACHE = process.argv[2] ?? '.foods-cache';
const OUT = 'src/assets/foods.json';

// SR Legacy keys nutrients by their FoodData Central id; the survey set by the older
// nutrient number. Both are listed, so either set reads the same.
const KCAL = new Set(['1008', '208']);
const KCAL_FALLBACK = new Set(['2048', '2047']);
const PROTEIN = new Set(['1003', '203']);
const FAT = new Set(['1004', '204']);
const CARBS = new Set(['1005', '205']);
const MAX_PORTIONS = 4;
const MICROS_OUT = 'src/assets/food-micros.json';

// The vitamins and minerals kept, in the order `domain/micros.ts` reads them: the key, then
// its ids in SR Legacy and numbers in the survey set (first found wins). Units are the
// USDA's: g, mg or µg per 100 g.
const MICROS = [
  ['fiber', ['1079', '291']],
  ['sugar', ['2000', '269', '1063', '269.3']],
  ['saturated', ['1258', '606']],
  ['sodium', ['1093', '307']],
  ['potassium', ['1092', '306']],
  ['calcium', ['1087', '301']],
  ['iron', ['1089', '303']],
  ['magnesium', ['1090', '304']],
  ['zinc', ['1095', '309']],
  ['vitaminA', ['1106', '320']],
  ['vitaminC', ['1162', '401']],
  ['vitaminD', ['1114', '328']],
  ['vitaminE', ['1109', '323']],
  ['vitaminK', ['1185', '430']],
  ['b6', ['1175', '415']],
  ['folate', ['1190', '435']],
  ['b12', ['1178', '418']],
];
/** nutrient id → [micro index, rank among its ids]. */
const MICRO_OF = new Map(MICROS.flatMap(([, ids], i) => ids.map((id, rank) => [id, [i, rank]])));
const micros = {};

mkdirSync(CACHE, { recursive: true });

async function fetchSet(name) {
  const zip = join(CACHE, `${name}.zip`);
  if (!existsSync(zip)) {
    console.log(`downloading ${name}`);
    const res = await fetch(`${BASE}${name}.zip`);
    if (!res.ok) throw new Error(`${name}: ${res.status}`);
    writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  }
  const dir = join(CACHE, name);
  if (!existsSync(dir)) execFileSync('tar', ['-xf', zip, '-C', CACHE]);
  return dir;
}

/** Every row of a CSV file as an object, quotes and commas inside quotes handled. */
function readCsv(file) {
  const text = readFileSync(file, 'utf8');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) rows.push([...row, field]);
  const [head, ...body] = rows;
  return body
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(head.map((h, j) => [h, r[j] ?? ''])));
}

const round1 = (v) => Math.round(v * 10) / 10;

/** A measure's words: "1 cup", "1 large", "1 cup, chopped". */
function portionLabel(p, units) {
  const desc = p.portion_description.trim();
  if (desc) return desc;
  const amount = p.amount.trim().replace(/\.0+$/, '');
  const unit = p.measure_unit_id !== '9999' ? (units.get(p.measure_unit_id) ?? '') : '';
  return [amount, unit, p.modifier.trim()].filter(Boolean).join(' ');
}

const foods = [];
for (const name of SETS) {
  const dir = await fetchSet(name);
  const units = new Map(readCsv(join(dir, 'measure_unit.csv')).map((u) => [u.id, u.name]));
  const values = new Map();
  const microValues = new Map();
  for (const n of readCsv(join(dir, 'food_nutrient.csv'))) {
    const id = n.nutrient_id;
    const micro = MICRO_OF.get(id);
    if (micro) {
      const v = Number(n.amount);
      if (Number.isFinite(v) && v >= 0) {
        const row = microValues.get(n.fdc_id) ?? [];
        const [i, rank] = micro;
        if (!row[i] || rank < row[i][1]) row[i] = [v, rank];
        microValues.set(n.fdc_id, row);
      }
      continue;
    }
    const key = KCAL.has(id)
      ? 'kcal'
      : KCAL_FALLBACK.has(id)
        ? 'kcalAlt'
        : PROTEIN.has(id)
          ? 'p'
          : FAT.has(id)
            ? 'f'
            : CARBS.has(id)
              ? 'c'
              : null;
    if (!key) continue;
    const v = Number(n.amount);
    if (!Number.isFinite(v)) continue;
    const entry = values.get(n.fdc_id) ?? {};
    entry[key] = v;
    values.set(n.fdc_id, entry);
  }
  const portions = new Map();
  for (const p of readCsv(join(dir, 'food_portion.csv')).sort(
    (a, b) => Number(a.seq_num) - Number(b.seq_num),
  )) {
    const grams = Number(p.gram_weight);
    const label = portionLabel(p, units);
    // "Quantity not specified" and the survey's guideline amounts are not measures anyone
    // would pick.
    if (!(grams > 0) || !label || /^(quantity not specified|guideline)/i.test(label)) continue;
    const list = portions.get(p.fdc_id) ?? [];
    if (list.length < MAX_PORTIONS && !list.some(([l]) => l === label)) {
      list.push([label, round1(grams)]);
    }
    portions.set(p.fdc_id, list);
  }
  let kept = 0;
  for (const f of readCsv(join(dir, 'food.csv'))) {
    const v = values.get(f.fdc_id);
    const kcal = v?.kcal ?? v?.kcalAlt;
    if (!v || kcal === undefined) continue;
    const entry = [
      Number(f.fdc_id),
      f.description.trim(),
      Math.round(kcal),
      round1(v.p ?? 0),
      round1(v.f ?? 0),
      round1(v.c ?? 0),
    ];
    const measures = portions.get(f.fdc_id);
    if (measures?.length) entry.push(measures);
    foods.push(entry);
    kept++;
    const m = microValues.get(f.fdc_id);
    if (m?.some(Boolean)) {
      // Two decimals below one (B12 in µg, B6 in mg), one below a hundred, whole above.
      const r = (v) => (v >= 100 ? Math.round(v) : v >= 1 ? round1(v) : Math.round(v * 100) / 100);
      micros[f.fdc_id] = MICROS.map((_, i) => (m[i] ? r(m[i][0]) : null));
    }
  }
  console.log(`${name}: ${kept} foods`);
}

writeFileSync(
  OUT,
  JSON.stringify({
    source:
      'USDA, Agricultural Research Service. FoodData Central: SR Legacy (2018) and FNDDS survey foods (2024). Public domain.',
    // [fdc id, name, kcal, protein g, fat g, carbs g] per 100 g, then [measure, grams][].
    foods,
  }),
);
console.log(`${foods.length} foods written to ${OUT}`);

writeFileSync(
  MICROS_OUT,
  JSON.stringify({
    source:
      'USDA, Agricultural Research Service. FoodData Central: SR Legacy (2018) and FNDDS survey foods (2024). Public domain.',
    keys: MICROS.map(([key]) => key),
    foods: micros,
  }),
);
console.log(`${Object.keys(micros).length} foods' vitamins and minerals written to ${MICROS_OUT}`);
