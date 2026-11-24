import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import {
  normalizeRecipes,
  normalizeIngredient,
} from './normalize-ingredients.mjs';

const recipes = JSON.parse(
  await readFile(
    new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
    'utf8'
  )
);
const recipe = (title) =>
  structuredClone(recipes.find((r) => r.title === title));
async function api() {
  try {
    return await import('./recipe-demo.mjs');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Demo projection is not implemented');
    throw error;
  }
}

test('all remaining 24 rows receive source-guarded interpretations, not fuzzy global aliases', () => {
  const rows = normalizeRecipes(recipes);
  assert.equal(rows.filter((i) => i.interpretation).length, 24);
  assert.equal(
    rows.filter((i) => i.interpretation?.type === 'identity').length,
    5
  );
  assert.equal(
    rows.filter((i) => i.interpretation?.type === 'choice').length,
    17
  );
  assert.equal(
    rows.filter((i) => i.interpretation?.type === 'compound').length,
    1
  );
  assert.equal(
    rows.filter((i) => i.interpretation?.type === 'derived').length,
    1
  );
  assert.equal(
    rows.filter(
      (i) =>
        i.kind === 'ingredient' &&
        !i.canonical_id &&
        !i.interpretation &&
        !i.project_selection
    ).length,
    0
  );
  const expect = [
    ['f9ed60a2-b56f-5b84-aac4-8952e371961b:5', 'zucchini'],
    ['f9ed60a2-b56f-5b84-aac4-8952e371961b:6', 'low-sodium-chickpea'],
    ['e99b76a4-880b-5e14-af7a-ad65bfbedc88:9', 'carrot'],
    ['40e0a4bb-cf4f-59b1-abc8-68994d099847:2', 'apple'],
    ['15721932-8705-5b44-aed1-fbb197147b22:6', 'low-sodium-chickpea'],
  ];
  for (const [id, value] of expect)
    assert.equal(rows.find((i) => i.id === id).canonical_id, value);
  assert.equal(
    normalizeIngredient('1 tbsp olive or canola oil').canonical_id,
    null
  );
});

test('17 option groups preserve both alternatives but select only their first for the demo', async () => {
  const { buildDemoRecipe } = await api();
  const rows = normalizeRecipes(recipes).filter(
    (i) => i.interpretation?.type === 'choice'
  );
  for (const row of rows) {
    assert.equal(row.interpretation.options.length, 2);
    assert.equal(row.interpretation.demo_selected_option, 0);
    const demo = buildDemoRecipe(recipes.find((r) => r.id === row.recipe_id));
    const input = demo.ingredient_inputs.filter((i) => i.parent_id === row.id);
    assert.equal(input.length, 1);
    assert.equal(
      input[0].canonical_id,
      row.interpretation.options[0].canonical_id
    );
    assert.equal(input[0].text, row.interpretation.options[0].demo_text);
  }
  const dryMushroom = rows.find(
    (i) => i.id === 'be8f7c30-1c44-5fc2-a918-40477d0a8b76:2'
  ).interpretation.options[1];
  assert.equal(dryMushroom.quantity, null);
  assert.equal(dryMushroom.unit, null);
});

test('both garnish ingredients retain unknown amounts and the broth is not purchased twice', async () => {
  const { buildDemoRecipe } = await api();
  const fish = buildDemoRecipe(recipe('Baked Tilapia With Tomatoes'));
  const garnish = fish.external_requirements.filter((i) =>
    i.parent_id.endsWith(':11')
  );
  assert.deepEqual(
    garnish.map((i) => [i.canonical_id, i.quantity, i.unit]),
    [
      ['parsley', null, null],
      ['lemon', null, null],
    ]
  );
  const lumpia = buildDemoRecipe(recipe('Fresh Lumpia (Lumpiang Sariwa)'));
  assert(
    !lumpia.external_requirements.some((i) => i.parent_id.endsWith(':13'))
  );
  assert.equal(
    lumpia.external_requirements.filter(
      (i) => i.canonical_id === 'low-sodium-chicken-broth'
    ).length,
    1
  );
  assert.deepEqual(
    lumpia.derived_components.map((i) => [
      i.quantity,
      i.unit,
      i.produced_by_step,
      i.used_by_step,
    ]),
    [[1, 'cup', 4, 5]]
  );
});

test('synonyms retain separate can amounts and do not invent drained weight', async () => {
  const { buildDemoRecipe } = await api();
  for (const [title, amount] of [
    ['Cold Fusilli Pasta with Summer Vegetables', 1],
    ['Grilled Tuna With Chickpea and Spinach Salad', 0.5],
  ]) {
    const i = buildDemoRecipe(recipe(title)).external_requirements.find(
      (r) => r.canonical_id === 'low-sodium-chickpea'
    );
    assert.equal(i.quantity, amount);
    assert.equal(i.unit, 'can');
    assert.equal(i.package_size.quantity, 15.5);
    assert.equal(i.package_size.unit, 'oz');
    assert.equal(i.drained_weight, null);
  }
});

test('source changes invalidate interpretations, selections and step routes instead of falling back silently', async () => {
  const { buildDemoRecipe } = await api();
  const changed = recipe('Cold Fusilli Pasta with Summer Vegetables');
  changed.ingredients[5] = changed.ingredients[5].replace('1 can', '2 cans');
  assert.throws(() => buildDemoRecipe(changed), /source.*mismatch/i);
  const wrongUrl = recipe('Cold Fusilli Pasta with Summer Vegetables');
  wrongUrl.source_url = 'https://example.com';
  assert.throws(() => buildDemoRecipe(wrongUrl), /source.*mismatch/i);
  const steps = recipe('Creamy Squash Soup With Shredded Apples');
  steps.steps[1] += ' New instruction.';
  assert.throws(() => buildDemoRecipe(steps), /source.*mismatch/i);
});

test('demo scoring follows shredded zucchini and manual apple grater, not unused alternatives', async () => {
  const { scoreDemoRecipe } = await api();
  const pasta = scoreDemoRecipe(
    recipe('Cold Fusilli Pasta with Summer Vegetables')
  );
  const prep = pasta.demo.ingredient_inputs.find((i) =>
    i.parent_id.endsWith(':5')
  );
  assert(prep.text.includes('shredded finely'));
  assert(!prep.text.includes('sliced'));
  const soup = scoreDemoRecipe(
    recipe('Creamy Squash Soup With Shredded Apples')
  );
  assert(soup.demo.steps[1].includes('grater'));
  assert(!soup.demo.steps[1].includes('finely chop'));
  assert(!soup.demo.steps[1].includes('food processor'));
  assert(
    !soup.score.evidence.some(
      (i) =>
        i.source_kind === 'step' &&
        i.source_index === 1 &&
        i.rule_id === 'fine_cut'
    )
  );
  for (const result of [pasta, soup]) {
    assert.equal(result.score.eligible_for_app, false);
    assert.equal(result.score.candidate_scores.difficulty.score, null);
    for (const e of result.score.evidence) {
      const quote =
        e.source_kind === 'step'
          ? result.demo.steps[e.source_index]
          : result.demo.ingredients[e.source_index];
      assert.equal(e.quote, quote);
      assert.equal(quote.slice(e.start, e.end), e.matched_text);
    }
  }
});

test('demo projection is deterministic, independent of caller mutation and preserves original recipes', async () => {
  const { buildDemoRecipe } = await api();
  const original = recipe('Chicken and Mushroom Fricassee');
  const snapshot = structuredClone(original);
  const first = buildDemoRecipe(original);
  assert.deepEqual(buildDemoRecipe(original), first);
  assert.deepEqual(original, snapshot);
  assert.deepEqual(
    first.external_requirements
      .filter((i) => i.parent_id.endsWith(':9'))
      .map((i) => [i.canonical_id, i.quantity]),
    [
      ['parsley', 2],
      ['chives', 2],
    ]
  );
  first.ingredient_inputs[0].text = 'mutated';
  assert.notEqual(
    buildDemoRecipe(original).ingredient_inputs[0].text,
    'mutated'
  );
});

test('equipment remains available separately and optional ingredients are not mandatory requirements', async () => {
  const { buildDemoRecipe } = await api();
  const grapes = buildDemoRecipe(recipe('Grapesicles'));
  assert(
    Array.isArray(grapes.equipment_inputs),
    'Demo projection lost the equipment list'
  );
  assert.equal(grapes.equipment_inputs.length, 1);
  assert(grapes.equipment_inputs[0].original_text.includes('wooden skewers'));
  assert(
    !grapes.external_requirements.some((i) =>
      i.original_text.includes('wooden skewers')
    )
  );
  const salmon = buildDemoRecipe(recipe('Asian-Style Steamed Salmon'));
  assert.equal(
    salmon.external_requirements.find((i) => i.canonical_id === 'sesame-oil')
      .optional,
    true
  );
  assert.equal(
    salmon.external_requirements.find((i) => i.canonical_id === 'fresh-ginger')
      .optional,
    false
  );
});

test('first-tool demo policy does not combine spoon and spatula or alternate oven pans', async () => {
  const { scoreDemoRecipe } = await api();
  const stew = scoreDemoRecipe(recipe('Chicken Chile Stew'));
  assert(stew.demo.steps[2].includes('spoon'));
  assert(!stew.demo.steps[2].includes('spatula'));
  assert(!stew.score.features.observed_tools.includes('spatula'));
  const fricassee = scoreDemoRecipe(recipe('Chicken and Mushroom Fricassee'));
  assert(fricassee.demo.steps[1].includes('roasting pan'));
  assert(!fricassee.demo.steps[1].includes('braising'));
});
