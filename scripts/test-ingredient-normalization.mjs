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
