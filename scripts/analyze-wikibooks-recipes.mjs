import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { normalizeIngredient } from './normalize-ingredients.mjs';
import { RUBRIC_VERSION, scoreRecipe } from './score-recipes.mjs';

const [sourcePath, outputPath] = process.argv.slice(2);
assert(
  sourcePath && outputPath,
  'Usage: node scripts/analyze-wikibooks-recipes.mjs INPUT_JSON OUTPUT_DIR'
);
const output = resolve(outputPath);
const data = new URL('../data/recipes/', import.meta.url);
const source = {
  name: 'Wikibooks Cookbook',
  snapshot: '2024-07-31',
  publisher_url:
    'https://huggingface.co/datasets/gossminn/wikibooks-cookbook/tree/49fb73e',
  license: 'CC BY-SA 4.0',
  license_url: 'https://creativecommons.org/licenses/by-sa/4.0/',
  modifications:
    'Section extraction, whitespace normalization, deduplication, and derived draft fields.',
};
const sha = (value) => createHash('sha256').update(value).digest('hex');
const clean = (value) =>
  typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
const key = (value) => clean(value).normalize('NFKC').toLowerCase();
const titleKey = (value) =>
  key(value)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const digest = ({ ingredients, steps }) =>
  sha(JSON.stringify([ingredients.map(key).sort(), steps.map(key)]));
const save = (name, payload) =>
  writeFile(join(output, name), `${JSON.stringify(payload, null, 2)}\n`);
const read = async (name) =>
  JSON.parse(await readFile(new URL(name, data), 'utf8'));

const raw = await readFile(sourcePath);
const input = JSON.parse(raw);
const adopted = (await read('nhlbi-project-ratings.json')).reviews;
assert(Array.isArray(input) && input.length >= 1000);
assert.equal(adopted.length, 25);

const rejected = [];
const recipes = [];
const seenUrls = new Set();
const seenContents = new Set();
const oldTitles = new Set(adopted.map((r) => titleKey(r.title)));
const oldContents = new Set(adopted.map((r) => digest(r.source_snapshot)));

for (const row of input) {
  const item = row.recipe_data;
  const title = clean(item?.title);
  const url = clean(item?.url);
  const ingredients = [];
  const steps = [];
  let ingredientParagraphs = 0;
  let stepParagraphs = 0;
  for (const line of item?.text_lines ?? []) {
    const value = clean(line.text);
    if (!value) continue;
    const section = key(line.section)
      .replace(/(?:\s*\[\d+\])+$/u, '')
      .replace(/:$/u, '')
      .trim();
    if (/^ingredients?(?:\s+for\b.*)?$/u.test(section)) {
      if (line.line_type === 'p') ingredientParagraphs++;
      if (['ul', 'ol', 'p'].includes(line.line_type)) ingredients.push(value);
    } else if (
      /^(?:procedures?|preparation|instructions?|directions?|method|process)(?:\s*\(detailed\))?$/u.test(
        section
      )
    ) {
      if (line.line_type === 'p') stepParagraphs++;
      if (['ol', 'ul', 'p'].includes(line.line_type)) steps.push(value);
    }
  }
  const ingredientDetails = ingredients.map(normalizeIngredient);
  const recipe = { title, ingredients, steps };
  const fingerprint = digest(recipe);
  const reason =
    !title || !/^https:\/\/en\.wikibooks\.org\/wiki\/Cookbook:/u.test(url)
      ? 'missing_title_or_source'
      : !ingredientDetails.some((line) => line.kind === 'ingredient')
        ? 'no_extracted_ingredients'
        : !steps.length
          ? 'no_extracted_steps'
          : seenUrls.has(url)
            ? 'duplicate_url'
            : seenContents.has(fingerprint)
              ? 'duplicate_content'
              : null;
  if (reason) {
    rejected.push({ title, source_url: url, reason });
    continue;
  }
  seenUrls.add(url);
  seenContents.add(fingerprint);
  recipes.push({
    id: `wikibooks-${sha(url).slice(0, 24)}`,
    ...recipe,
    source_url: url,
    category: item.infobox?.category ?? null,
    source_difficulty: item.infobox?.difficulty ?? null,
    source_time: item.infobox?.time ?? null,
    extraction_review: ingredientParagraphs > 0 || stepParagraphs > 0,
    possible_nhlbi_overlap:
      oldTitles.has(titleKey(title)) || oldContents.has(fingerprint),
    allergens_status: 'unknown',
    normalized_ingredients: ingredientDetails.map(
      ({
        original_text,
        kind,
        name_as_written,
        canonical_id,
        quantity,
        quantity_range,
        unit,
        package_size,
        warnings,
      }) => ({
        original_text,
        kind,
        name_as_written,
        canonical_id,
        quantity,
        quantity_range,
        unit,
        package_size,
        warnings,
      })
    ),
  });
}

const dims = ['energy', 'dexterity', 'precision'];
const score = (recipe) => {
  const result = scoreRecipe(recipe);
  return {
    id: recipe.id,
    title: recipe.title,
    source_url: recipe.source_url,
    scores: Object.fromEntries(
      dims.map((dim) => [dim, result.candidate_scores[dim].score])
    ),
    score_reasons: Object.fromEntries(
      dims.map((dim) => [dim, result.candidate_scores[dim].reason])
    ),
    features: result.features,
    warnings: result.warnings,
    possible_nhlbi_overlap: recipe.possible_nhlbi_overlap ?? false,
    extraction_review: recipe.extraction_review ?? false,
    eligible_for_app: false,
    review_status: 'unreviewed',
  };
};
const scores = recipes.map(score);
const original = await read('nhlbi-recipes.json');
const sourceUrls = new Map(original.map((r) => [r.id, r.source_url]));
const sameRubric = adopted.map((r) =>
  score({
    id: r.recipe_id,
    title: r.title,
    source_url: sourceUrls.get(r.recipe_id),
    ...r.source_snapshot,
  })
);
const complete = ({ scores: s }) =>
  dims.every((dim) => Number.isInteger(s[dim]) && s[dim] >= 1 && s[dim] <= 10);
const qualifies = (row, limit) =>
  complete(row) && dims.every((dim) => row.scores[dim] <= limit);
const countBy = (rows, get) =>
  rows.reduce((acc, row) => {
    const label = get(row);
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
const coverage = (rows) => {
  const scored = rows.filter(complete).length;
  return {
    total: rows.length,
    complete: scored,
    profiles: [3, 5, 10].map((limit) => {
      const matches = rows.filter((row) => qualifies(row, limit)).length;
      const percent = (n) =>
        n ? Number(((100 * matches) / n).toFixed(2)) : null;
      return {
        limit,
        matches,
        percent_of_all: percent(rows.length),
        percent_of_complete: percent(scored),
      };
    }),
  };
};
const expanded = scores.filter((r) => !r.possible_nhlbi_overlap);
const reviewBuckets = {
  '3_or_lower': [],
  '4_to_5': [],
  '6_to_10': [],
  incomplete: [],
};
for (const row of expanded) {
  const bucket = !complete(row)
    ? 'incomplete'
    : qualifies(row, 3)
      ? '3_or_lower'
      : qualifies(row, 5)
        ? '4_to_5'
        : '6_to_10';
  reviewBuckets[bucket].push(row);
}
const reviewSample = Object.entries(reviewBuckets).flatMap(([bucket, rows]) =>
  rows
    .map((row) => ({ row, order: sha(`sensorypalate-review-v1:${row.id}`) }))
    .sort((a, b) => a.order.localeCompare(b.order))
    .slice(0, 25)
    .map(({ row }) => ({
      bucket,
      ...row,
      reviewer_scores: null,
      reviewer_notes: null,
    }))
);

const quantities = recipes
  .flatMap((r) => r.normalized_ingredients)
  .filter((i) => i.kind === 'ingredient');
const summary = {
  source,
  source_sha256: sha(raw),
  candidate_rubric_version: RUBRIC_VERSION,
  matching_scope:
    'Offline effort coverage before allergy filtering. Complete scores required. Unreviewed candidates are excluded from the app.',
  input_rows: input.length,
  kept_rows: recipes.length,
  excluded_rows: rejected.length,
  exclusions: countBy(rejected, (r) => r.reason),
  possible_nhlbi_overlap_excluded_from_combined:
    scores.length - expanded.length,
  ingredient_rows: quantities.length,
  ingredient_rows_with_numeric_amount: quantities.filter(
    (i) => i.quantity !== null || i.quantity_range !== null
  ).length,
  ingredient_rows_with_standard_unit: quantities.filter((i) => i.unit !== null)
    .length,
  ingredient_rows_with_canonical_id: quantities.filter(
    (i) => i.canonical_id !== null
  ).length,
  rows_with_prose_extraction: recipes.filter((r) => r.extraction_review).length,
  nhlbi_adopted_reference: coverage(adopted),
  nhlbi_same_heuristic: coverage(sameRubric),
  wikibooks_all_heuristic: coverage(scores),
  combined_same_heuristic: coverage([...sameRubric, ...expanded]),
  audit_sample_prepared: reviewSample.length,
  human_reviews_completed: 0,
  missing_scores_by_dimension: Object.fromEntries(
    dims.map((dim) => [
      dim,
      scores.filter((r) => r.scores[dim] === null).length,
    ])
  ),
};
assert.equal(input.length, recipes.length + rejected.length);
assert.equal(recipes.length, scores.length);
assert.equal(new Set(recipes.map((r) => r.id)).size, recipes.length);
assert.equal(summary.combined_same_heuristic.total, 25 + expanded.length);
assert(
  scores.every(
    (s) =>
      s.eligible_for_app === false &&
      dims.every(
        (dim) =>
          s.scores[dim] === null ||
          (Number.isInteger(s.scores[dim]) &&
            s.scores[dim] >= 1 &&
            s.scores[dim] <= 10)
      )
  )
);

await mkdir(output, { recursive: true });
await Promise.all([
  save('wikibooks-cleaned.json', { source, recipes }),
  save('wikibooks-candidate-scores.json', {
    source,
    rubric_version: RUBRIC_VERSION,
    scores,
  }),
  save('wikibooks-rejected.json', { source, rejected }),
  save('human-review-sample.json', { source, reviewSample }),
  save('coverage-summary.json', summary),
]);
console.log(JSON.stringify(summary, null, 2));
