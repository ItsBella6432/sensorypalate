import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseIngredientAmount,
  formatQuantity,
} from '../src/lib/ingredient-format.ts';
import { rankRecipes, preferenceBurden } from '../src/lib/recipe-ranking.ts';

test('quantity parsing preserves precision, ranges, packages and alternatives', () => {
  for (const [text, qty, max, unit, display] of [
    [
      '1½ C chopped garlic (or garlic powder)',
      1.5,
      null,
      'cup',
      '1 1/2 cups chopped garlic (or garlic powder)',
    ],
    ['2/3 cups water', 2 / 3, null, 'cup', '2/3 cup water'],
    ['1–2 Tbsp oil', 1, 2, 'tbsp', '1–2 tbsp oil'],
    [
      '2 cans (15.5 oz each) chickpeas',
      2,
      null,
      'can',
      '2 cans (15.5 oz each) chickpeas',
    ],
    ['4 large potatoes', 4, null, null, '4 large potatoes'],
  ]) {
    const row = parseIngredientAmount(text);
    assert.equal(row.quantity, qty);
    assert.equal(row.maximum, max);
    assert.equal(row.unit, unit);
    assert.equal(row.displayText, display);
    assert.equal(row.originalText, text);
  }
  for (const text of [
    'to taste salt',
    '~3 cups milk',
    '1/0 cup milk',
    '2–1 cups flour',
    '6-inch skewers',
    '80/20 ground beef',
  ]) {
    assert.equal(parseIngredientAmount(text).quantity, null);
    assert.equal(parseIngredientAmount(text).displayText, text);
  }
  assert.equal(formatQuantity(0.333), '.333'.replace(/^\./, '0.'));
  assert.equal(
    parseIngredientAmount('1 ½ C flour').displayText,
    '1 1/2 cups flour'
  );
  for (const [text, display] of [
    ['4 cloves garlic, minced', '4 cloves garlic, minced'],
    ['1 clove garlic', '1 clove garlic'],
    ['2–3 C broth', '2–3 cups broth'],
    ['2 boxes (16 oz each) squash', '2 boxes (16 oz each) squash'],
    ['2 lbs potatoes', '2 lb potatoes'],
    ['3 Tbsp oil', '3 tbsp oil'],
  ])
    assert.equal(parseIngredientAmount(text).displayText, display);
  assert.equal(
    parseIngredientAmount('For salad: ½ can (15½ oz) beans').displayText,
    'For salad: 1/2 can (15½ oz) beans'
  );
});
const prefs = {
  energyLevel: 5,
  dexterity: 5,
  precisionTolerance: 5,
  allergies: [],
};
const recipe = (id, e, d, p, allergy_free = true) => ({
  id,
  title: id,
  energy: e,
  dexterity: d,
  precision: p,
  allergy_free,
});
test('unknowns and exceeded capacity cannot be rescued by a favorable average', () => {
  assert.equal(
    preferenceBurden(
      { ...recipe('empty', 1, 1, 1), ingredients: [], steps: [] },
      prefs
    ),
    null
  );
  assert.equal(preferenceBurden(recipe('high', 1, 6, 1), prefs), null);
  assert.equal(preferenceBurden(recipe('unknown', null, 1, 1), prefs), null);
  assert.equal(preferenceBurden(recipe('invalid', 0, 1, 1), prefs), null);
  assert.throws(() =>
    preferenceBurden(recipe('x', 1, 1, 1), { ...prefs, energyLevel: 0 })
  );
});
test('ranking changes with the constrained dimension and does not mutate input', () => {
  const rows = [recipe('a', 5, 1, 1), recipe('b', 1, 5, 1)],
    before = structuredClone(rows);
  assert.deepEqual(
    rankRecipes(rows, { ...prefs, energyLevel: 10 }).map((x) => x.id),
    ['a', 'b']
  );
  assert.deepEqual(
    rankRecipes(rows, { ...prefs, dexterity: 10 }).map((x) => x.id),
    ['b', 'a']
  );
  assert.deepEqual(rows, before);
});
test('allergen coverage is required when allergies selected, after server exclusion', () => {
  const rows = [
    recipe('unknown', 1, 1, 1, false),
    recipe('covered', 3, 3, 3, true),
  ];
  assert.deepEqual(
    rankRecipes(rows, { ...prefs, allergies: ['Dairy'] }).map((x) => x.id),
    ['covered']
  );
});
