import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';

async function api() {
  try {
    return await import('./normalize-ingredients.mjs');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Ingredient normalizer is not implemented yet.');
    throw error;
  }
}
test('garlic quantity/unit/preparation separated without losing the original', async () => {
  const { normalizeIngredient } = await api();
  const item = normalizeIngredient('2 cloves garlic, minced');
  assert.equal(item.canonical_id, 'garlic');
  assert.equal(item.quantity, 2);
  assert.equal(item.unit, 'clove');
  assert(item.preparation.includes('minced'));
  assert.equal(item.original_text, '2 cloves garlic, minced');
});
test('powder stays distinct from fresh garlic and fractions stay in original units', async () => {
  const { normalizeIngredient } = await api();
  const powder = normalizeIngredient('½ tsp garlic powder');
  assert.equal(powder.canonical_id, 'garlic-powder');
  assert.equal(powder.quantity, 0.5);
  assert.equal(powder.unit, 'tsp');
  const fresh = normalizeIngredient('1½ Tbsp garlic, mashed (about 3 cloves)');
  assert.equal(fresh.canonical_id, 'garlic');
  assert.equal(fresh.quantity, 1.5);
  assert.equal(fresh.unit, 'tbsp');
  assert(fresh.notes.includes('about 3 cloves'));
  assert.equal(normalizeIngredient('1/16 tsp salt').quantity, 0.0625);
});
test('unknown amounts, compound alternatives, and equipment are not silently guessed', async () => {
  const { normalizeIngredient } = await api();
  assert.equal(
    normalizeIngredient('Ground black pepper, to taste').quantity,
    null
  );
  const item = normalizeIngredient('½ C ground chicken breast or lean pork');
  assert.equal(item.canonical_id, null);
  assert(item.warnings.includes('alternative_or_compound'));
  const equipment = normalizeIngredient('6-inch wooden skewers');
  assert.equal(equipment.kind, 'equipment');
  assert.equal(equipment.quantity, null);
});
test('commas in boneless/skinless descriptors do not truncate the ingredient identity', async () => {
  const { normalizeIngredient } = await api();
  const item = normalizeIngredient(
    '12 oz boneless, skinless chicken breast, cut into thin strips'
  );
  assert(item.name_as_written.includes('chicken breast'));
  assert.equal(item.canonical_id, 'boneless-skinless-chicken-breast');
});
test('parenthetical alternatives stay unresolved and preserve both options', async () => {
  const { normalizeIngredient } = await api();
  const original = '1 Tbsp fresh ginger (or 2 tsp ground)';
  const item = normalizeIngredient(original);
  assert.equal(item.canonical_id, null);
  assert(item.warnings.includes('alternative_or_compound'));
  assert.equal(item.original_text, original);
  assert(item.notes.includes('or 2 tsp ground'));
});

test('package sizes and serving portions do not become ingredient alternatives', async () => {
  const { normalizeIngredient } = await api();
  const bag = normalizeIngredient('2 bags (10 oz each) leaf spinach, rinsed');
  assert.equal(bag.canonical_id, 'leaf-spinach');
  assert.equal(bag.quantity, 2);
  assert.equal(bag.unit, 'bag');
  assert.deepEqual(bag.package_size, {
    quantity: 10,
    unit: 'oz',
    per_package: true,
  });
  const fish = normalizeIngredient(
    '12 oz salmon fillet, cut into 4 portions (3 oz each)'
  );
  assert.equal(fish.canonical_id, 'salmon-fillet');
  assert.equal(fish.package_size, null);
  assert(fish.preparation.includes('cut'));
});

test('quantity ranges remain bounds, not an invented exact quantity', async () => {
  const { normalizeIngredient } = await api();
  const item = normalizeIngredient('1–2 Tbsp olive oil');
  assert.equal(item.quantity, null);
  assert.deepEqual(item.quantity_range, { min: 1, max: 2 });
  assert.equal(item.unit, 'tbsp');
  assert.equal(item.canonical_id, 'olive-oil');
  assert(item.warnings.includes('quantity_range'));
  assert(!item.warnings.includes('quantity_unspecified'));
  assert(
    normalizeIngredient('1–2 handfuls spinach').warnings.includes(
      'unit_unspecified'
    )
  );
  assert.equal(normalizeIngredient('1/0 tsp salt').quantity, null);
  assert(
    normalizeIngredient('1/0 tsp salt').warnings.includes('invalid_quantity')
  );
});

test('units are case-insensitive and frozen or cooked forms remain explicit', async () => {
  const { normalizeIngredient } = await api();
  assert.equal(normalizeIngredient('2 TBSP olive oil').unit, 'tbsp');
  const frozen = normalizeIngredient(
    '2 boxes (16 oz each) frozen pureed winter (butternut) squash'
  );
  assert.equal(frozen.canonical_id, 'frozen-winter-squash-puree');
  assert(frozen.ingredient_forms.includes('frozen'));
  const cooked = normalizeIngredient('1 cup cooked chicken');
  assert(cooked.ingredient_forms.includes('cooked'));
  assert.equal(cooked.canonical_id, null);
});

test('surface drying fresh herbs is preparation, not a dried-ingredient form', async () => {
  const { normalizeIngredient } = await api();
  const fresh = normalizeIngredient(
    '1 Tbsp fresh parsley, rinsed, dried, and chopped'
  );
  assert(fresh.ingredient_forms.includes('fresh'));
  assert(!fresh.ingredient_forms.includes('dried'));
  assert(fresh.preparation.includes('dried'));
  assert(
    normalizeIngredient('1 tsp dried parsley').ingredient_forms.includes(
      'dried'
    )
  );
});

test('alternatives are recorded for review without selecting a default option', async () => {
  const { normalizeIngredient } = await api();
  const item = normalizeIngredient(
    '2 Tbsp fresh ginger, minced (or 2 tsp ground)'
  );
  assert.equal(item.canonical_id, null);
  assert(
    item.alternative_texts.some((text) => text.includes('or 2 tsp ground'))
  );
  assert.equal(item.normalization_version, '2.2.0');
});

test('capitalization does not prevent an explicit ingredient alias match', async () => {
  const { normalizeIngredient } = await api();
  assert.equal(
    normalizeIngredient('2 Tbsp Dijon mustard').canonical_id,
    'dijon-mustard'
  );
});
test('all source lines and duplicate garlic entries survive with stable occurrence IDs', async () => {
  const { normalizeRecipes } = await api();
  const recipes = JSON.parse(
    await readFile(
      new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
      'utf8'
    )
  );
  const result = normalizeRecipes(recipes);
  assert.equal(result.length, recipes.flatMap((r) => r.ingredients).length);
  assert.equal(new Set(result.map((r) => r.id)).size, result.length);
  for (const recipe of recipes) {
    assert.deepEqual(
      result
        .filter((r) => r.recipe_id === recipe.id)
        .map((r) => r.original_text),
      recipe.ingredients
    );
  }
  const lumpia = recipes.find(
    (r) => r.title === 'Fresh Lumpia (Lumpiang Sariwa)'
  );
  const garlic = result.filter(
    (r) => r.recipe_id === lumpia.id && r.canonical_id === 'garlic'
  );
  assert.deepEqual(
    garlic.map((r) => r.quantity),
    [2, 3]
  );
  assert(result.every((r) => r.review_status === 'unreviewed'));
});

async function sourceRecipes() {
  return JSON.parse(
    await readFile(
      new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
      'utf8'
    )
  );
}

test('confirmed herb selection requires parsley and chives separately at 2 tbsp each', async () => {
  const { normalizeRecipes } = await api();
  const rows = normalizeRecipes(await sourceRecipes());
  const row = rows.find(
    (i) => i.id === 'c7abb57c-8aa9-599a-a728-825aa88e67e2:9'
  );
  assert(row.project_selection, 'Missing confirmed project selection');
  assert.equal(row.canonical_id, null); // Parent is not one ingredient.
  assert.equal(row.project_selection.status, 'user_confirmed');
  assert.equal(row.project_selection.eligible_for_app, false);
  assert.deepEqual(
    row.project_selection.components.map((i) => [
      i.canonical_id,
      i.quantity,
      i.unit,
      i.ingredient_forms,
      i.preparation,
    ]),
    [
      ['parsley', 2, 'tbsp', ['fresh'], ['rinsed', 'dried', 'minced']],
      ['chives', 2, 'tbsp', ['fresh'], ['rinsed', 'dried', 'minced']],
    ]
  );
  assert(row.alternative_texts[0].includes('or 2 tsp dried'));
  assert.deepEqual(row.project_selection.disabled_alternatives, [
    '2 tsp dried',
  ]);
  assert.equal(row.review_status, 'unreviewed');
});

test('confirmed picadillo selection uses only fresh cilantro and preserves ambiguous alternative', async () => {
  const { normalizeRecipes } = await api();
  const row = normalizeRecipes(await sourceRecipes()).find(
    (i) => i.id === '49e0c168-eab3-51b5-a841-1269ed6faf16:14'
  );
  assert(row.project_selection, 'Missing confirmed project selection');
  assert.deepEqual(
    row.project_selection.components.map((i) => [
      i.canonical_id,
      i.quantity,
      i.unit,
      i.ingredient_forms,
      i.preparation,
    ]),
    [['cilantro', 1, 'tbsp', ['fresh'], ['rinsed', 'dried', 'chopped']]]
  );
  assert.equal(row.project_selection.components[0].purpose, 'garnish');
  assert.deepEqual(row.project_selection.disabled_alternatives, [
    '1 tsp dried coriander',
  ]);
  assert(row.original_text.includes('dried coriander'));
  assert.equal(row.project_selection.eligible_for_app, false);
});

test('selections never leak to other occurrences or silently survive source changes', async () => {
  const { normalizeRecipes, normalizeIngredient } = await api();
  const recipes = await sourceRecipes();
  const original = recipes.find(
    (i) => i.id === 'c7abb57c-8aa9-599a-a728-825aa88e67e2'
  );
  const changed = structuredClone(original);
  changed.ingredients[8] = changed.ingredients[8].replace('2 Tbsp', '3 Tbsp');
  const shifted = structuredClone(original);
  shifted.ingredients.unshift('1 cup water');
  const wrongSource = {
    ...original,
    source_url: 'https://example.com/not-nhlbi',
  };
  for (const fixture of [changed, shifted, wrongSource]) {
    const rows = normalizeRecipes([fixture]);
    assert(rows.every((i) => !i.project_selection));
    assert(
      rows.some((i) => i.warnings.includes('project_selection_source_mismatch'))
    );
  }
  const other = { ...original, id: 'different-recipe' };
  assert(normalizeRecipes([other]).every((i) => !i.project_selection));
  assert.equal(normalizeIngredient(original.ingredients[8]).canonical_id, null);
  const rows = normalizeRecipes(recipes);
  assert.equal(rows.filter((i) => i.project_selection).length, 2);
  rows.find(
    (i) => i.project_selection
  ).project_selection.components[0].quantity = 99;
  assert.equal(
    normalizeRecipes(recipes).find((i) => i.project_selection).project_selection
      .components[0].quantity,
    2
  );
});
