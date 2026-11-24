import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

async function api() {
  try {
    return await import('./score-recipes.mjs');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Offline recipe scoring is not implemented yet.');
    throw error;
  }
}
const recipe = (steps, ingredients = ['1 cup water']) => ({
  id: 'fixture',
  title: 'Fixture',
  source_url: 'https://example.org/recipe',
  ingredients,
  steps,
  energy: null,
  dexterity: null,
  precision: null,
});

test('no usable instructions yield unknown scores, never low default scores', async () => {
  const { scoreRecipe } = await api();
  for (const source of [
    recipe([]),
    recipe(['Enjoy your delicious meal.']),
    recipe(['Bake.'], []),
  ]) {
    const result = scoreRecipe(source);
    for (const dimension of ['energy', 'dexterity', 'precision'])
      assert.equal(result.candidate_scores[dimension].score, null);
    assert.equal(result.review_status, 'unreviewed');
    assert.equal(result.eligible_for_app, false);
  }
});

test('passive waiting duration does not increase the energy candidate', async () => {
  const { scoreRecipe } = await api();
  const short = scoreRecipe(
    recipe(['Mix water in a bowl. Refrigerate for 1 hour.'])
  );
  const long = scoreRecipe(
    recipe(['Mix water in a bowl. Refrigerate for 12 hours.'])
  );
  assert.equal(short.candidate_scores.energy.score, 1);
  assert.equal(
    short.candidate_scores.energy.score,
    long.candidate_scores.energy.score
  );
  assert.equal(short.candidate_scores.precision.score, null);
});

test('fine cutting, assembly and sustained work raise their own dimensions with evidence', async () => {
  const { scoreRecipe } = await api();
  const simple = scoreRecipe(recipe(['Mix in a bowl and serve.']));
  const hard = scoreRecipe(
    recipe([
      'Finely mince garlic. Knead dough, stirring constantly. Fold and wrap the dumplings.',
    ])
  );
  assert.equal(simple.candidate_scores.dexterity.score, 1);
  assert(
    hard.candidate_scores.dexterity.score >
      simple.candidate_scores.dexterity.score
  );
  assert(
    hard.candidate_scores.energy.score > simple.candidate_scores.energy.score
  );
  assert(hard.candidate_scores.precision.score > 1);
  assert.equal(hard.candidate_chopping, true);
  assert(
    hard.evidence.some(
      (e) => e.rule_id === 'fine_cut' && e.source_kind === 'step'
    )
  );
  assert.equal(hard.candidate_scores.difficulty.score, null);
});

test('negated instructions do not trigger positive cutting or effort rules', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(['Do not chop or knead. Mix in a bowl and serve.'])
  );
  assert.equal(result.candidate_chopping, null);
  assert(
    !result.evidence.some((e) =>
      ['cut', 'fine_cut', 'labor'].includes(e.rule_id)
    )
  );
});

test('explicit equipment and simultaneous work are recorded, not guessed from cooking time', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(['Cook in a saucepan. Meanwhile, whisk in a bowl.'])
  );
  assert.deepEqual(result.features.observed_tools, ['bowl', 'saucepan']);
  assert.equal(result.features.parallel_signal_count, 1);
  assert(
    result.evidence.some(
      (e) => e.rule_id === 'parallel' && e.quote.includes('Meanwhile')
    )
  );
});

test('temperature controls and short windows affect precision, not the original data', async () => {
  const { scoreRecipe } = await api();
  const source = recipe([
    'Preheat oven to 350 °F. Bake for 3–4 minutes until golden brown.',
  ]);
  const snapshot = JSON.stringify(source);
  const result = scoreRecipe(source);
  assert.equal(result.candidate_scores.precision.score, 6);
  assert.equal(JSON.stringify(source), snapshot);
  assert.equal(result.source_url, source.source_url);
  assert.equal(result.rubric_version, '1.0.0');
  for (const e of result.evidence) {
    const text =
      source[e.source_kind === 'step' ? 'steps' : 'ingredients'][
        e.source_index
      ];
    assert.equal(text, e.quote);
    assert.equal(text.slice(e.start, e.end), e.matched_text);
  }
});

test('scores saturate at ten rather than overflowing the preference scale', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(Array(80).fill('Mix, knead and whisk continuously.'))
  );
  assert.equal(result.candidate_scores.energy.score, 10);
});

test('ingredient preprocessing and unresolved options are visible in the review draft', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(
      ['Mix and serve.'],
      ['2 cloves garlic, finely minced (or 1 tsp garlic powder)']
    )
  );
  assert(
    result.evidence.some(
      (e) => e.source_kind === 'ingredient' && e.rule_id === 'fine_cut'
    )
  );
  assert(
    result.warnings.includes('ingredient_preparation_assumes_unprepared_stock')
  );
  assert(result.warnings.includes('alternative_paths_require_review'));
});

test('already prepared ingredients do not invent manual peeling or equipment assembly', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(
      ['Mix and serve.'],
      ['1 cup canned peeled tomatoes, chopped', '6-inch wooden skewers']
    )
  );
  assert.equal(result.features.ingredient_prep_line_count, 0);
  assert(
    !result.evidence.some(
      (e) => e.source_kind === 'ingredient' && e.rule_id === 'assembly'
    )
  );
  assert.equal(result.candidate_scores.dexterity.score, 1);
});

test('fractional inch sizes trigger precision cues', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(recipe(['Cut potatoes into ½-inch strips.']));
  assert.equal(result.candidate_scores.precision.score, 3);
  assert(
    result.evidence.some(
      (e) => e.rule_id === 'fine_size' && e.matched_text === '½-inch'
    )
  );
});

test('roll nouns do not become manual wrapping tasks', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(['Place a bread roll in a bowl. Serve the spring rolls.'])
  );
  assert(!result.evidence.some((e) => e.rule_id === 'assembly'));
  assert.equal(result.candidate_scores.dexterity.score, 1);
});

test('wrapped and wrapping are recognized assembly cues', async () => {
  const { scoreRecipe } = await api();
  const result = scoreRecipe(
    recipe(['Continue wrapping the dumplings. Serve them wrapped in lettuce.'])
  );
  assert.equal(
    result.evidence.filter((e) => e.rule_id === 'assembly').length,
    2
  );
  assert.equal(result.candidate_scores.dexterity.score, 4);
});

test('all 25 recipe drafts are deterministic, traceable, and not approved for app use', async () => {
  const { scoreRecipes } = await api();
  const recipes = JSON.parse(
    await readFile(
      new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
      'utf8'
    )
  );
  const before = JSON.stringify(recipes);
  const results = scoreRecipes(recipes);
  assert.equal(results.length, 25);
  assert.equal(new Set(results.map((r) => r.recipe_id)).size, 25);
  assert.equal(JSON.stringify(scoreRecipes(recipes)), JSON.stringify(results));
  assert.equal(JSON.stringify(recipes), before);
  for (const result of results) {
    assert.equal(result.review_status, 'unreviewed');
    assert.equal(result.eligible_for_app, false);
    for (const candidate of Object.values(result.candidate_scores)) {
      assert(
        candidate.score === null ||
          (Number.isInteger(candidate.score) &&
            candidate.score >= 1 &&
            candidate.score <= 10)
      );
      if (candidate.score !== null) assert(candidate.evidence_ids.length > 0);
      for (const id of candidate.evidence_ids)
        assert(result.evidence.some((e) => e.id === id));
    }
  }
});

test('generated files preserve every source occurrence and tie all score evidence to it', async () => {
  const read = async (name) =>
    JSON.parse(
      await readFile(
        new URL(`../data/recipes/${name}`, import.meta.url),
        'utf8'
      )
    );
  const source = await read('nhlbi-recipes.json');
  const normalized = await read('nhlbi-ingredients.normalized.json');
  const scored = await read('nhlbi-accessibility.draft.json');
  const digest = createHash('sha256')
    .update(JSON.stringify(source))
    .digest('hex');
  assert.equal(normalized.source_sha256, digest);
  assert.equal(scored.source_sha256, digest);
  assert.equal(normalized.items.length, 235);
  assert.equal(scored.items.length, 25);
  for (const recipe of source) {
    assert.deepEqual(
      normalized.items
        .filter((i) => i.recipe_id === recipe.id)
        .map((i) => i.original_text),
      recipe.ingredients
    );
    for (const field of [
      'energy',
      'dexterity',
      'precision',
      'difficulty',
      'chopping',
    ])
      assert.equal(recipe[field], null);
  }
  for (const result of scored.items) {
    assert.equal(result.review_status, 'unreviewed');
    assert.equal(result.eligible_for_app, false);
    const recipe = source.find((r) => r.id === result.recipe_id);
    assert(recipe);
    assert.equal(result.source_url, recipe.source_url);
    const ids = new Set(result.evidence.map((e) => e.id));
    assert.equal(ids.size, result.evidence.length);
    for (const e of result.evidence) {
      const quote =
        recipe[e.source_kind === 'step' ? 'steps' : 'ingredients'][
          e.source_index
        ];
      assert.equal(e.quote, quote);
      assert.equal(quote.slice(e.start, e.end), e.matched_text);
    }
    for (const candidate of Object.values(result.candidate_scores)) {
      for (const id of candidate.evidence_ids) assert(ids.has(id));
    }
  }
});
