// Builds src/assets/body.json: the body outlines the Gym page's muscle map is drawn from.
//
// The drawing is MuscleMap by Melih Colpan (MIT — github.com/melihcolpan/MuscleMap), whose
// path data ships as Swift source rather than as .svg files. This reads the four views
// (male and female, front and back) at a pinned commit and keeps, for each, its viewBox and
// one list of paths per body part — the left and right sides together, since the app
// counts a muscle, not a side. MuscleMap's sub-regions (upper chest, outer quad, front
// deltoid …) are left out: the exercises say which muscle they train, not which part of
// it, and shading a part would claim a precision the data does not have.
//
// The MIT notice travels inside the JSON, so it ships with the drawing.
// Run with `pnpm body`.
import { writeFileSync } from 'node:fs';

const COMMIT = '7dc03071e03052e8bd4f6351e9176994cd28aa7d';
const BASE = `https://raw.githubusercontent.com/melihcolpan/MuscleMap/${COMMIT}`;
const OUT = 'src/assets/body.json';

/** The parts kept, by MuscleMap's slug — muscles, and the silhouette around them. */
const KEEP = {
  chest: 'chest',
  abs: 'abs',
  obliques: 'obliques',
  serratus: 'serratus',
  biceps: 'biceps',
  triceps: 'triceps',
  forearm: 'forearm',
  deltoids: 'deltoids',
  trapezius: 'trapezius',
  upperBack: 'upper-back',
  lowerBack: 'lower-back',
  gluteal: 'gluteal',
  quadriceps: 'quadriceps',
  hamstring: 'hamstring',
  adductors: 'adductors',
  hipFlexors: 'hip-flexors',
  calves: 'calves',
  tibialis: 'tibialis',
  head: 'head',
  hair: 'hair',
  neck: 'neck',
  hands: 'hands',
  feet: 'feet',
  knees: 'knees',
  ankles: 'ankles',
};

const VIEWS = {
  male: {
    front: ['MaleFrontPaths.swift', '0 95 727 1280'],
    back: ['MaleBackPaths.swift', '718 95 727 1280'],
  },
  female: {
    front: ['FemaleFrontPaths.swift', '0 0 650 1450'],
    back: ['FemaleBackPaths.swift', '823 0 650 1450'],
  },
};

async function text(path) {
  const res = await fetch(`${BASE}/${path}`);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.text();
}

/** Every `BodyPartPathData(slug: .x, common/left/right: [...])` block, as slug → paths. */
function parse(swift) {
  const parts = {};
  for (const block of swift.split('BodyPartPathData(').slice(1)) {
    const slug = /slug:\s*\.(\w+)/.exec(block)?.[1];
    if (!slug || !(slug in KEEP)) continue;
    const paths = [...block.matchAll(/"([Mm][^"]+)"/g)].map((m) => m[1]);
    (parts[KEEP[slug]] ??= []).push(...paths);
  }
  return parts;
}

const license = await text('LICENSE');
const out = {
  source: `MuscleMap by Melih Colpan, github.com/melihcolpan/MuscleMap at ${COMMIT}`,
  license,
};
for (const [body, sides] of Object.entries(VIEWS)) {
  out[body] = {};
  for (const [side, [file, vb]] of Object.entries(sides)) {
    out[body][side] = { vb, parts: parse(await text(`Sources/MuscleMap/Data/${file}`)) };
  }
}
writeFileSync(OUT, JSON.stringify(out));
console.log(
  `wrote ${OUT}:`,
  Object.entries(out)
    .filter(([k]) => k === 'male' || k === 'female')
    .map(
      ([k, v]) =>
        `${k} front ${Object.keys(v.front.parts).length}, back ${Object.keys(v.back.parts).length} parts`,
    )
    .join('; '),
);
