import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const recipeTwoId = '22c5f420-d50d-45b4-980e-be94599169d3';
const recipeThreeId = '54783d35-baeb-482b-b52c-af51a0db173d';
const recipeFourId = 'ada54d0d-c5f0-4756-b919-5b7c2ef7e496';
const unrelatedId = 'b225b829-544d-46d7-abbd-1a0965c90d73';
const migration = new URL(
  '../supabase/migrations/20261202120000_remove_placeholder_recipes.sql',
  import.meta.url
);

async function seedRecipes(db) {
  await db.exec(`
    create table recipes (
      id uuid primary key, title text, overview text, ingredients text[], steps text[]
    );
    create table recipe_ingredients (
      recipe_id uuid references recipes(id) on delete cascade, ingredient_name text
    );
    create table recipe_ingredient_name_reviews (
      recipe_id uuid references recipes(id) on delete cascade
    );

    insert into recipes values
      ('${recipeTwoId}', 'Recipe Two', 'Existing recipe', array['rice'], array['Cook the rice']),
      ('${recipeThreeId}', 'Recipe Three', '', null, array['Placeholder step']),
      ('${recipeFourId}', 'Recipe Four', 'This is the fourth recipe', null, null),
      ('${unrelatedId}', 'Recipe Four', 'A different recipe', null, null);
    insert into recipe_ingredients values ('${recipeTwoId}', 'rice');
  `);
}

async function snapshotRecipes(db) {
  return (await db.query('select id, to_jsonb(r)::text as payload from recipes r order by id')).rows;
}

async function snapshotIngredients(db) {
  return (await db.query(
    'select to_jsonb(i)::text as payload from recipe_ingredients i order by recipe_id, ingredient_name'
  )).rows;
}

test('removes only the two empty placeholders and leaves a second run unchanged', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await seedRecipes(db);
  const before = await snapshotRecipes(db);
  const ingredientsBefore = await snapshotIngredients(db);
  const sql = await readFile(migration, 'utf8');

  await db.exec(sql);
  const after = await snapshotRecipes(db);
  assert.deepEqual(after, before.filter(({ id }) => id === recipeTwoId || id === unrelatedId));
  assert.deepEqual(await snapshotIngredients(db), ingredientsBefore);

  await db.exec(sql);
  assert.deepEqual(await snapshotRecipes(db), after);
  assert.deepEqual(await snapshotIngredients(db), ingredientsBefore);
});

for (const [description, change] of [
  ['a non-empty ingredients array', "update recipes set ingredients = array['rice'] where id = $1"],
  ['a linked ingredient', "insert into recipe_ingredients values ($1, 'rice')"],
  ['a title with different capitalization', "update recipes set title = 'Recipe four' where id = $1"],
]) {
  test(`preserves Recipe Four with ${description}`, async (t) => {
    const db = new PGlite();
    t.after(() => db.close());
    await seedRecipes(db);
    await db.query("update recipes set ingredients = '{}' where id = $1", [recipeThreeId]);
    await db.query(change, [recipeFourId]);
    const before = await snapshotRecipes(db);
    const ingredientsBefore = await snapshotIngredients(db);

    await db.exec(await readFile(migration, 'utf8'));
    assert.deepEqual(await snapshotRecipes(db), before.filter(({ id }) => id !== recipeThreeId));
    assert.deepEqual(await snapshotIngredients(db), ingredientsBefore);
  });
}
