import { readFile, writeFile } from 'node:fs/promises';
import { rankRecipes } from '../src/lib/recipe-ranking.ts';
const artifact = JSON.parse(
  await readFile(
    new URL('../data/recipes/nhlbi-demo-review.json', import.meta.url),
    'utf8'
  )
);
const rows = artifact.items.map((item) => ({
  id: item.demo.recipe_id,
  title: item.demo.title,
  energy: item.score.candidate_scores.energy.score,
  dexterity: item.score.candidate_scores.dexterity.score,
  precision: item.score.candidate_scores.precision.score,
}));
const profiles = [
  ['Low capacity', 3, 3, 3],
  ['Medium capacity', 5, 5, 5],
  ['High capacity', 10, 10, 10],
  ['Limited dexterity', 10, 3, 10],
  ['Limited energy', 3, 10, 10],
];
const results = profiles.map(
  ([name, energyLevel, dexterity, precisionTolerance]) => {
    const ranked = rankRecipes(rows, {
      energyLevel,
      dexterity,
      precisionTolerance,
      allergies: [],
    });
    return {
      name,
      eligible: ranked.length,
      top: ranked.slice(0, 3).map((r) => r.title),
    };
  }
);
let monotonicityViolations = 0,
  evaluatedProfiles = 0;
const sets = new Set();
for (let e = 1; e <= 10; e++)
  for (let d = 1; d <= 10; d++)
    for (let p = 1; p <= 10; p++) {
      const pref = {
        energyLevel: e,
        dexterity: d,
        precisionTolerance: p,
        allergies: [],
      };
      const current = rankRecipes(rows, pref);
      evaluatedProfiles++;
      sets.add(current.map((r) => r.id).join(','));
      for (const dimension of [
        'energyLevel',
        'dexterity',
        'precisionTolerance',
      ]) {
        if (pref[dimension] === 10) continue;
        const relaxed = new Set(
          rankRecipes(rows, { ...pref, [dimension]: pref[dimension] + 1 }).map(
            (r) => r.id
          )
        );
        monotonicityViolations += current.filter(
          (r) => !relaxed.has(r.id)
        ).length;
      }
    }
const report = {
  dataset: '25 NHLBI first-path demo variants',
  rubricVersion: artifact.rubric_version,
  evaluation:
    'Offline candidate-score sensitivity study, not human validation or live recommendations',
  total: rows.length,
  completeScores: rows.filter((r) =>
    [r.energy, r.dexterity, r.precision].every(
      (x) => Number.isInteger(x) && x >= 1 && x <= 10
    )
  ).length,
  evaluatedProfiles,
  distinctOrderedResults: sets.size,
  monotonicityViolations,
  profiles: results,
};
if (monotonicityViolations)
  throw new Error('Increasing capacity removed eligible recipes');
await writeFile(
  new URL('../docs/recipe-ranking-evaluation.json', import.meta.url),
  JSON.stringify(report, null, 2) + '\n'
);
console.log(JSON.stringify(report, null, 2));
