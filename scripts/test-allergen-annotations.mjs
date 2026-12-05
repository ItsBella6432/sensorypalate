import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

const literalAllergenTerms = /\b(?:milk|butter|buttermilk|ghee|cream|creamer|cheese|yogh?urt|whey|casein|half\s*(?:&|and)\s*half|eggs?|mayonnaise|meringue|wheat|flour|bread(?:\s*crumbs?)?|pasta|spaghetti|fusilli|couscous|barley|rye|bulgur|semolina|oats?|beer|seitan|nuts?|peanuts?|almonds?|cashews?|hazelnuts?|pecans?|pistachios?|walnuts?|macadamias?|coconuts?|shrimps?|prawns?|crabs?|lobsters?|crayfish|clams?|mussels?|oysters?|scallops?|squids?|octopus(?:es)?|soy(?:a|beans?)?|tofu|edamame|miso|tempeh|gluten)\b/i;

function hasAllergenTerms(name) {
  const food = name
    .replace(/^(.*white granulated sugar) \[white granulated sugar \(meringue\)\]$/i, '$1')
    .replace(/^(.+ cream of tartar) \(optional but used for stabilizing the egg whites.*\)$/i, '$1')
    .replace(/^(ice cubes) \(optional—you can omit if you're using hot milk.*\)$/i, '$1')
    .replace(/^(water) \(enough to moisten the flour\)$/i, '$1')
    .replace(/\b(?:rice|corn|maize|tapioca|gram|teff|buckwheat)\s+flour\b/gi, '')
    .replace(/\b(?:cream of tartar|milk tins?|gluten[- ]free)\b/gi, '');
  return literalAllergenTerms.test(food);
}

test('every snapshot name has one valid annotation in snapshot order', async () => {
  const snapshot = JSON.parse(await read('../data/allergens/source-ingredient-names.json'));
  const draft = JSON.parse(await read('../data/allergens/ingredient-allergen-annotations.json'));
  const { annotations } = draft;
  const names = annotations.map(({ ingredient_name }) => ingredient_name);
  assert.equal(draft.rules_version, 1);
  assert.equal(names.length, 813);
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(names, snapshot.names.map(({ ingredient_name }) => ingredient_name));

  for (const { ingredient_name: name, decision, allergens, reason, review_flag } of annotations) {
    assert.ok(typeof reason === 'string' && reason.trim(), name);
    assert.equal(typeof review_flag, 'boolean', name);
    if (decision === 'unresolved') {
      assert.equal(allergens, undefined, name);
      assert.equal(review_flag, true, name);
      continue;
    }
    assert.equal(decision, 'annotated', name);
    assert.ok(Array.isArray(allergens) && allergens.length > 0, name);
    assert.equal(new Set(allergens).size, allergens.length, name);
    if (allergens.includes('NONE')) {
      assert.deepEqual(allergens, ['NONE'], name);
    } else {
      assert.ok(allergens.every((allergen) => snapshot.tracked_allergens.includes(allergen)), name);
    }
  }
});

test('allergen keyword safety net uses food terms and word boundaries', async () => {
  for (const name of ['Eggplant', 'butternut squash', 'ground nutmeg', 'buckwheat flour',
    'gluten-free rice flour', '2 milk tins brown rice', 'cream of tartar']) {
    assert.equal(hasAllergenTerms(name), false, name);
  }
  for (const name of ['coconut milk', 'PEANUT oil', 'gluten-free bread with milk', 'peanut butter',
    'duck eggs', 'half & half', 'cream cheese', 'wheat flour', 'prawns', 'light soy sauce',
    'rolled oats', 'coconuts', 'plain rice [with butter]']) {
    assert.equal(hasAllergenTerms(name), true, name);
  }

  const { annotations } = JSON.parse(await read('../data/allergens/ingredient-allergen-annotations.json'));
  const suspicious = annotations
    .filter(({ ingredient_name, allergens }) => allergens?.includes('NONE') && hasAllergenTerms(ingredient_name))
    .map(({ ingredient_name }) => ingredient_name);
  assert.deepEqual(suspicious, []);
});

const migrationPath = '../supabase/migrations/20261202180000_annotate_ingredient_allergens.sql';

test('the migration is generated deterministically and refuses mixed NONE rows', async () => {
  const { buildAllergenAnnotationsSql } = await import('./build-allergen-annotations.mjs');
  const draft = JSON.parse(await read('../data/allergens/ingredient-allergen-annotations.json'));
  // Git can check the same SQL out with CRLF on Windows.
  const migration = (await read(migrationPath)).replaceAll('\r\n', '\n');
  assert.equal(buildAllergenAnnotationsSql(draft), migration);
  assert.equal(buildAllergenAnnotationsSql(structuredClone(draft)), migration);
  // supabase db push (CLI 3.x) adds no transaction, so the file must be atomic itself:
  // exactly one BEGIN before any statement and one COMMIT at the end.
  assert.equal(migration.match(/^\s*begin\s*;/gim)?.length, 1);
  assert.equal(migration.match(/^\s*commit\s*;/gim)?.length, 1);
  assert.match(migration, /^(?:--[^\n]*\n)*begin;\n/);
  assert.match(migration, /\ncommit;\n$/);
  const sugar = draft.annotations.find(({ ingredient_name }) => ingredient_name === '(Any) Sugar');
  assert.throws(
    () => buildAllergenAnnotationsSql({ ...draft, annotations: [{ ...sugar, allergens: ['NONE', 'Dairy'] }] }),
    /invalid allergens/i
  );
});

test('migration promotes reviewed data, enforces the Dairy gate and reruns identically', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create schema auth;
      create function auth.uid() returns uuid language sql as
        $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
      create table recipes (
        id uuid primary key default gen_random_uuid(),
        title text unique, overview text, steps text[],
        prep_hours smallint not null default 0, prep_minutes smallint not null default 0,
        cook_hours smallint not null default 0, cook_minutes smallint not null default 0,
        hours smallint generated always as
          (prep_hours + cook_hours + (prep_minutes + cook_minutes) / 60) stored,
        minutes smallint generated always as ((prep_minutes + cook_minutes) % 60) stored,
        difficulty smallint, energy smallint, dexterity smallint,
        precision smallint, chopping boolean
      );
      create table ingredients (
        id uuid primary key default gen_random_uuid(), name text not null unique,
        checked_at timestamptz
      );
      create table allergens (name text primary key);
      create table ingredient_allergens (
        ingredient text references ingredients(name),
        allergen text references allergens(name),
        primary key (ingredient, allergen)
      );
      create table recipe_ingredients (
        recipe_id uuid references recipes(id), ingredient_quantity text, ingredient_unit text,
        ingredient_name text references ingredients(name),
        primary key (recipe_id, ingredient_name)
      );
      create table user_preferences (
        user_id uuid, energy_level smallint, dexterity smallint, precision_tolerance smallint
      );
      create table user_allergies (user_id uuid, allergen_name text references allergens(name));
    `);
    await db.exec(await read('../supabase/migrations/20261130210015_recipe_import_unknown_times_and_allergens.sql'));
    await db.exec(await read('../supabase/migrations/20261201162905_reviewed_elapsed_time_guard.sql'));
    await db.exec(`
      insert into allergens values ('NONE'), ('Dairy'), ('Eggs'), ('Gluten'), ('Nuts'), ('Shellfish'), ('Soy');
      insert into ingredients (name) values
        ('(White) Rice'), ('1 knob of butter'), ('1 tablespoon butter or margarine'),
        ('Water'), ('(Any) Sugar'), ('Outside snapshot');
      insert into ingredient_allergens values
        ('(White) Rice', 'Gluten'), ('1 knob of butter', 'NONE'), ('Water', 'NONE'),
        ('(Any) Sugar', 'Soy'), ('Outside snapshot', 'NONE');
      insert into recipes (title, allergen_review_status) values
        ('Plain rice', 'unknown'), ('Buttered rice', 'unknown'), ('Unresolved rice', 'unknown'),
        ('Unreviewed new name', 'unknown'), ('Empty', 'unknown'), ('Legacy water', null);
      insert into recipe_ingredients (recipe_id, ingredient_name, allergen_review_status)
        select r.id, v.name, v.status
        from (values
          ('Plain rice', '(White) Rice', 'unknown'), ('Plain rice', 'Water', 'unknown'),
          ('Buttered rice', '1 knob of butter', 'unknown'),
          ('Unresolved rice', '(White) Rice', 'unknown'),
          ('Unresolved rice', '1 tablespoon butter or margarine', 'unknown'),
          ('Unreviewed new name', 'Outside snapshot', null),
          ('Legacy water', 'Water', null)
        ) as v(title, name, status)
        join recipes r using (title);
      select set_config('test.uid', '20000000-0000-4000-8000-000000000001', false);
      insert into user_allergies values (auth.uid(), 'Dairy');
    `);

    const visible = async () => (await db.query('select title, allergy_free from get_recipes() order by title')).rows;
    assert.deepEqual(await visible(), [{ title: 'Legacy water', allergy_free: true }]);

    const migration = await read(migrationPath);
    await db.exec(migration);
    assert.deepEqual(await visible(), [
      { title: 'Legacy water', allergy_free: true },
      { title: 'Plain rice', allergy_free: true },
    ]);

    const rows = async (sql) => (await db.query(sql)).rows;
    assert.deepEqual(await rows('select title, allergen_review_status as status from recipes order by title'), [
      { title: 'Buttered rice', status: 'reviewed' },
      { title: 'Empty', status: 'unknown' },
      { title: 'Legacy water', status: null },
      { title: 'Plain rice', status: 'reviewed' },
      { title: 'Unresolved rice', status: 'unknown' },
      { title: 'Unreviewed new name', status: 'unknown' },
    ]);
    assert.deepEqual(await rows(`
      select r.title, ri.ingredient_name as name, ri.allergen_review_status as status
      from recipe_ingredients ri join recipes r on r.id = ri.recipe_id
      order by r.title, ri.ingredient_name
    `), [
      { title: 'Buttered rice', name: '1 knob of butter', status: 'reviewed' },
      { title: 'Legacy water', name: 'Water', status: null },
      { title: 'Plain rice', name: '(White) Rice', status: 'reviewed' },
      { title: 'Plain rice', name: 'Water', status: 'reviewed' },
      { title: 'Unresolved rice', name: '(White) Rice', status: 'reviewed' },
      { title: 'Unresolved rice', name: '1 tablespoon butter or margarine', status: 'unknown' },
      { title: 'Unreviewed new name', name: 'Outside snapshot', status: null },
    ]);

    const { annotations } = JSON.parse(await read('../data/allergens/ingredient-allergen-annotations.json'));
    const annotated = annotations.filter(({ decision }) => decision === 'annotated');
    const expectedPairs = annotated.flatMap(({ ingredient_name: name, allergens }) =>
      (name === '(Any) Sugar' ? ['Soy'] : allergens).map((allergen) => JSON.stringify([name, allergen]))
    );
    expectedPairs.push(JSON.stringify(['Outside snapshot', 'NONE']));
    const pairs = await rows('select ingredient, allergen from ingredient_allergens');
    assert.deepEqual(
      pairs.map(({ ingredient, allergen }) => JSON.stringify([ingredient, allergen])).sort(),
      expectedPairs.sort()
    );
    const catalog = await rows('select name from ingredients');
    assert.deepEqual(
      catalog.map(({ name }) => name).sort(),
      [...annotated.map(({ ingredient_name }) => ingredient_name),
        '1 tablespoon butter or margarine', 'Outside snapshot'].sort()
    );

    const state = () => Promise.all([
      rows('select * from ingredients order by name'),
      rows('select * from ingredient_allergens order by ingredient, allergen'),
      rows('select * from recipe_ingredients order by recipe_id, ingredient_name'),
      rows('select * from recipes order by id'),
    ]);
    const before = await state();
    await db.exec(migration);
    assert.deepEqual(await state(), before);
  } finally {
    await db.close();
  }
});
