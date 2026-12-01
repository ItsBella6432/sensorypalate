import assert from 'node:assert/strict';
import test from 'node:test';

import {
  matchRecipeToFridge,
  missingAllowance,
  missingIngredientLabel,
  withinMissingThreshold,
} from '../src/lib/fridge-match.ts';

const creole = [
  '12 oz boneless, skinless chicken breast, cut into thin strips',
  '1 C canned whole peeled tomatoes, chopped',
  '1 C chili sauce (look for lowest sodium version)',
  '1 tsp salt',
  '1 Tbsp olive oil',
];

test('a partial overlap lists the foods that still count as missing', () => {
  const coverage = matchRecipeToFridge(creole, [
    { name: 'Chicken breast' },
    { name: 'salt' },
  ]);
  assert.deepEqual(
    coverage.matched.map((item) => item.label),
    ['chicken breast', 'salt']
  );
  assert.deepEqual(
    coverage.missing.map((item) => item.label),
    ['tomato', 'chili sauce', 'olive oil']
  );
  assert.equal(
    missingIngredientLabel(coverage),
    'Missing 2 ingredients: tomato and chili sauce'
  );
  assert.equal(withinMissingThreshold(coverage, 0), false);
  assert.equal(withinMissingThreshold(coverage, 10), false);
  assert.equal(withinMissingThreshold(coverage, 67), true);
});

test('0% allows missing staples and nothing else', () => {
  const ready = matchRecipeToFridge(
    ['1 onion', '1 tsp salt', '2 Tbsp olive oil', 'water'],
    [{ name: 'onion' }]
  );
  assert.equal(withinMissingThreshold(ready, 0), true);
  assert.equal(missingIngredientLabel(ready), '');

  const needsChicken = matchRecipeToFridge(creole, [
    { name: 'salt' },
    { name: 'olive oil' },
  ]);
  assert.equal(withinMissingThreshold(needsChicken, 0), false);
});

test('the allowance rounds up so one gap still fits a short recipe', () => {
  assert.equal(missingAllowance(3, 10), 1);
  assert.equal(missingAllowance(12, 10), 2);
  assert.equal(missingAllowance(8, 0), 0);

  const shortRecipe = matchRecipeToFridge(
    ['1 onion', '2 eggs', '1 carrot'],
    [{ name: 'eggs' }, { name: 'carrot' }]
  );
  assert.equal(withinMissingThreshold(shortRecipe, 10), true);
  assert.equal(withinMissingThreshold(shortRecipe, 0), false);

  const single = matchRecipeToFridge(['1 banana'], []);
  assert.equal(withinMissingThreshold(single, 10), true);
  assert.equal(withinMissingThreshold(single, 0), false);
});

test('plurals and close names count as the same ingredient', () => {
  const coverage = matchRecipeToFridge(
    ['2 green onions, sliced', '1 cup canned tomatoes'],
    [{ name: 'scallion' }, { name: 'tomato' }]
  );
  assert.equal(withinMissingThreshold(coverage, 0), true);
  assert.equal(coverage.missing.length, 0);
});

test('no shared ingredient fails a strict allowance', () => {
  const coverage = matchRecipeToFridge(creole, [{ name: 'salmon' }]);
  assert.equal(coverage.matched.length, 0);
  assert.equal(withinMissingThreshold(coverage, 0), false);
  assert.equal(withinMissingThreshold(coverage, 10), false);
  assert.equal(withinMissingThreshold(coverage, 100), true);
});

test('plurals keep words like asparagus and radish intact', () => {
  const coverage = matchRecipeToFridge(
    ['1 lb asparagus', '4 radishes, sliced'],
    [{ name: 'asparagus' }, { name: 'radish' }]
  );
  assert.equal(withinMissingThreshold(coverage, 0), true);
  assert.equal(coverage.missing.length, 0);
});

test('container wording is left out of the missing-ingredient name', () => {
  const coverage = matchRecipeToFridge(
    ['4 cloves of garlic, minced', '1 jar of tomato puree, mixed with water'],
    [{ name: 'garlic' }]
  );
  assert.equal(withinMissingThreshold(coverage, 10), true);
  assert.equal(withinMissingThreshold(coverage, 0), false);
  assert.deepEqual(
    coverage.missing.map((item) => item.label),
    ['tomato puree']
  );
});

test('one missing ingredient uses the singular notice', () => {
  const coverage = matchRecipeToFridge(
    ['1 onion', '2 eggs'],
    [{ name: 'eggs' }]
  );
  assert.equal(withinMissingThreshold(coverage, 50), true);
  assert.equal(missingIngredientLabel(coverage), 'Missing 1 ingredient: onion');
});
