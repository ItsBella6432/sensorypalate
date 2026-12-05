import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const targetId = '22c5f420-d50d-45b4-980e-be94599169d3';
const otherId = 'b225b829-544d-46d7-abbd-1a0965c90d73';
const junkNames = [
  'Another Ingredient',
  'another',
  'and this',
  'and this one too',
  'and some very long complex and precise ingredient name too',
];
const migration = new URL(
  '../supabase/migrations/20261202170000_remove_placeholder_recipe_two.sql',
  import.meta.url
);
const recipeTables = [
  'recipes',
  'recipe_ingredients',
  'recipe_ingredient_name_reviews',
  'recipe_ingredient_name_mappings',
  'recipe_ingredient_requirement_options',
];

async function seedDatabase(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create schema recipe_data;
    create table recipes (id uuid primary key, title text, overview text);
    create table recipe_data.recipe_demo_variants (
      recipe_id uuid references recipes(id) on delete restrict
    );
    create table ingredients (name text primary key);
    create table ingredient_allergens (
      ingredient text references ingredients(name) on delete cascade,
      allergen text
    );
    create table recipe_ingredients (
      recipe_id uuid references recipes(id) on delete cascade,
      ingredient_name text references ingredients(name) on delete cascade
    );
    create table recipe_ingredient_name_reviews (
      recipe_id uuid primary key references recipes(id) on delete cascade
    );
    create table recipe_ingredient_name_mappings (
      recipe_id uuid references recipe_ingredient_name_reviews(recipe_id) on delete cascade,
      line_index integer,
      primary key (recipe_id, line_index)
    );
    create table recipe_ingredient_requirement_options (
      recipe_id uuid, line_index integer,
      foreign key (recipe_id, line_index)
        references recipe_ingredient_name_mappings(recipe_id, line_index) on delete cascade
    );

    insert into recipes values
      ('${targetId}', 'Recipe Two', 'This is a second recipe stored'),
      ('${otherId}', 'Recipe Two', 'This is a second recipe stored');
    insert into ingredients values ('Carrots'), ('Unrelated name');
    insert into ingredients select unnest(array[${junkNames.map((name) => `'${name}'`).join(', ')}]);
    insert into ingredient_allergens select name, 'example' from ingredients;
    insert into recipe_ingredients
      select '${targetId}', name from ingredients where name <> 'Unrelated name';
    insert into recipe_ingredients values ('${otherId}', 'Carrots');
    insert into recipe_ingredient_name_reviews select id from recipes;
    insert into recipe_ingredient_name_mappings select id, 1 from recipes;
    insert into recipe_ingredient_requirement_options select id, 1 from recipes;
  `);
  return db;
}

async function snapshot(db) {
  const state = {};
  for (const table of [
    ...recipeTables,
    'ingredients',
    'ingredient_allergens',
    'recipe_data.recipe_demo_variants',
  ]) {
    state[table] = (await db.query(`select * from ${table} order by to_jsonb(${table.split('.').at(-1)})`)).rows;
  }
  return state;
}

test('removes Recipe Two and its cascades, cleans up the five junk names, and is idempotent', async (t) => {
  const db = await seedDatabase(t);
  const expected = await snapshot(db);
  expected.recipes = expected.recipes.filter(({ id }) => id === otherId);
  for (const table of recipeTables.slice(1)) {
    expected[table] = expected[table].filter(({ recipe_id }) => recipe_id === otherId);
  }
  expected.ingredients = expected.ingredients.filter(({ name }) => !junkNames.includes(name));
  expected.ingredient_allergens = expected.ingredient_allergens.filter(
    ({ ingredient }) => !junkNames.includes(ingredient)
  );
  const sql = await readFile(migration, 'utf8');

  await db.exec(sql);
  assert.deepEqual(await snapshot(db), expected);

  await db.exec(sql);
  assert.deepEqual(await snapshot(db), expected);
});

test('preserves a junk name still used by another recipe', async (t) => {
  const db = await seedDatabase(t);
  const shared = junkNames[0];
  await db.query('insert into recipe_ingredients values ($1, $2)', [otherId, shared]);

  await db.exec(await readFile(migration, 'utf8'));

  const after = await snapshot(db);
  assert.deepEqual(after.ingredients.map(({ name }) => name).sort(), [shared, 'Carrots', 'Unrelated name']);
  assert.deepEqual(after.recipe_ingredients.map(({ ingredient_name }) => ingredient_name).sort(), [shared, 'Carrots']);
  assert.equal(after.ingredient_allergens.some(({ ingredient }) => ingredient === shared), true);
});

for (const [description, change] of [
  ['a changed overview', "update recipes set overview = 'Changed overview' where id = $1"],
  ['a changed title', "update recipes set title = 'Recipe two' where id = $1"],
  ['a demo variant', 'insert into recipe_data.recipe_demo_variants values ($1)'],
]) {
  test(`preserves the target recipe and its ingredients with ${description}`, async (t) => {
    const db = await seedDatabase(t);
    await db.query(change, [targetId]);
    const before = await snapshot(db);

    await db.exec(await readFile(migration, 'utf8'));

    assert.deepEqual(await snapshot(db), before);
  });
}
