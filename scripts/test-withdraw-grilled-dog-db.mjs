import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const targetId = '323d4978-df06-5e5e-8dfa-513a09571604';
const otherId = 'b225b829-544d-46d7-abbd-1a0965c90d73';
const migration = new URL(
  '../supabase/migrations/20261202190000_withdraw_grilled_dog_recipe.sql',
  import.meta.url
);
const childTables = [
  'recipe_ingredients',
  'recipe_ingredient_name_reviews',
  'recipe_ingredient_name_mappings',
  'recipe_ingredient_requirement_options',
  'recipe_data.recipe_demo_variants',
];

async function seedDatabase(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    create schema recipe_data;
    create table recipes (id uuid primary key, title text);
    create table recipe_data.recipe_demo_variants (
      recipe_id uuid references recipes(id) on delete restrict
    );
    create table recipe_ingredients (
      recipe_id uuid references recipes(id) on delete cascade,
      ingredient_name text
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

    insert into recipes values ('${targetId}', 'Grilled Dog'), ('${otherId}', 'Grilled Dog');
    insert into recipe_ingredients
      select '${targetId}', 'Ingredient ' || line from generate_series(1, 7) as line;
    insert into recipe_ingredients values ('${otherId}', 'Carrots');
    insert into recipe_ingredient_name_reviews select id from recipes;
    insert into recipe_ingredient_name_mappings select id, 1 from recipes;
    insert into recipe_ingredient_requirement_options select id, 1 from recipes;
  `);
  return db;
}

async function snapshot(db) {
  const state = {};
  for (const table of ['recipes', ...childTables]) {
    state[table] = (await db.query(`select * from ${table} as row order by to_jsonb(row)`)).rows;
  }
  return state;
}

test('withdraws only the matching recipe and its cascades and is idempotent', async (t) => {
  const db = await seedDatabase(t);
  const expected = await snapshot(db);
  expected.recipes = expected.recipes.filter(({ id }) => id === otherId);
  for (const table of childTables) {
    expected[table] = expected[table].filter(({ recipe_id }) => recipe_id === otherId);
  }
  const sql = await readFile(migration, 'utf8');

  await db.exec(sql);
  assert.deepEqual(await snapshot(db), expected);

  await db.exec(sql);
  assert.deepEqual(await snapshot(db), expected);
});

for (const [description, change] of [
  ['a changed title', "update recipes set title = 'Grilled dog' where id = $1"],
  ['a demo variant', 'insert into recipe_data.recipe_demo_variants values ($1)'],
]) {
  test(`preserves the target recipe and its dependents with ${description}`, async (t) => {
    const db = await seedDatabase(t);
    await db.query(change, [targetId]);
    const before = await snapshot(db);

    await db.exec(await readFile(migration, 'utf8'));

    assert.deepEqual(await snapshot(db), before);
  });
}
