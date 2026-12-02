import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import {
  buildIngredientMappings,
  mappingSeedSql,
} from './build-ingredient-mappings.mjs';
const migration = new URL(
  '../supabase/migrations/20261201173556_ingredient_name_matching.sql',
  import.meta.url
);
test('ingredient availability respects identity, source scope, ownership, permissions and existing recipe gates', async () => {
  const db = new PGlite();
  const data = buildIngredientMappings();
  const alice = '20000000-0000-4000-8000-000000000001',
    bob = '20000000-0000-4000-8000-000000000002';
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
 grant usage on schema auth,public to anon,authenticated; grant execute on function auth.uid() to anon,authenticated;
 create table recipes(id uuid primary key,title text,overview text,ingredients text[],steps text[],prep_hours smallint not null default 0,prep_minutes smallint not null default 0,cook_hours smallint not null default 0,cook_minutes smallint not null default 0,hours smallint,minutes smallint,difficulty smallint,energy smallint,dexterity smallint,precision smallint,chopping boolean);
 create table user_preferences(user_id uuid,energy_level smallint,dexterity smallint,precision_tolerance smallint);
 create table user_allergies(user_id uuid,allergen_name text);
 create table recipe_ingredients(recipe_id uuid,ingredient_quantity text,ingredient_unit text,ingredient_name text);
 create table ingredient_allergens(ingredient text,allergen text);
 create table fridge_items(id bigint generated always as identity,user_id uuid,name text,quantity numeric,preparation_state text);
 alter table fridge_items enable row level security;
 create policy own_fridge on fridge_items for select to authenticated using(user_id=auth.uid());
 grant select on recipes,user_preferences,user_allergies,recipe_ingredients,ingredient_allergens,fridge_items to authenticated;`);
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261130210015_recipe_import_unknown_times_and_allergens.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    for (const r of data.reviews) {
      await db.query(
        `insert into recipes(id,title,ingredients,steps,difficulty,energy,dexterity,precision,chopping,time_source,allergen_review_status) values($1,$2,$3,$4,1,1,1,1,false,$5,'unknown')`,
        [
          r.id,
          r.title,
          r.ingredients,
          r.steps,
          { selected_scenario: r.selected_scenario },
        ]
      );
      for (const line of r.ingredients)
        await db.query(
          "insert into recipe_ingredients values($1,null,null,$2,'unknown')",
          [r.id, line]
        );
    }
    await db.exec(await readFile(migration, 'utf8'));
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201183922_ingredient_choice_groups.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261202002026_recipe_fridge_coverage.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    const historical = JSON.parse(
      await readFile(
        new URL(
          './fixtures/ingredient-mapping-v1-reviewed.json',
          import.meta.url
        ),
        'utf8'
      )
    );
    const historicalByLine = new Map(
      historical.map(({ recipe_id, ...o }) => [
        `${recipe_id}:${o.line_index}`,
        o,
      ])
    );
    const baseline = structuredClone(data);
    for (const r of baseline.reviews)
      r.occurrences = r.occurrences.map(
        (o) =>
          historicalByLine.get(`${r.id}:${o.line_index}`) ?? {
            line_index: o.line_index,
            source_text: o.source_text,
            canonical_key: null,
            disposition: 'required',
            status: 'unknown',
            reason: 'Name or form requires review; no match is assumed.',
          }
      );
    await db.exec(mappingSeedSql(baseline));
    assert.equal(
      (
        await db.query(
          "select count(*)::integer as n from recipe_ingredient_name_mappings where status='reviewed'"
        )
      ).rows[0].n,
      75
    );
    await db.exec(mappingSeedSql(data));
    await db.exec(mappingSeedSql(data));
    const optionCollision = structuredClone(data);
    optionCollision.reviews
      .find((r) => r.title === 'Homemade Paneer')
      .occurrences[1].requirement_groups[0].push('rice-vinegar');
    await assert.rejects(
      db.exec(mappingSeedSql(optionCollision)),
      /Requirement options collision/
    );
    await db.exec('rollback');
    const collision = structuredClone(data);
    collision.catalog.push({ key: 'rollback-only', label: 'Rollback only' });
    collision.aliases[0].canonical_key = 'salt';
    await assert.rejects(db.exec(mappingSeedSql(collision)), /Alias collision/);
    await db.exec('rollback');
    assert.equal(
      (
        await db.query(
          "select count(*)::integer as n from ingredient_catalog where key='rollback-only'"
        )
      ).rows[0].n,
      0,
      'Collision rolls back earlier inserts'
    );
    await db.query('insert into user_preferences values($1,10,10,10)', [alice]);
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'  WATER  ',1,'whole'),($1,'salt',1,'whole'),($2,'quinoa',10,'whole')",
      [alice, bob]
    );
    await db.query("select set_config('test.uid',$1,false)", [alice]);
    await db.exec('set role authenticated');
    const available = async (max = 2, unknown = false) =>
      (
        await db.query(
          'select * from public.get_recipe_ingredient_availability($1,$2)',
          [max, unknown]
        )
      ).rows;
    const find = async (title, max = 2, unknown = false) =>
      (await available(max, unknown)).find((r) => r.title === title);
    const coverage = async (pantry = true, browse = false) =>
      (
        await db.query(
          'select * from public.get_recipe_fridge_coverage($1,$2)',
          [pantry, browse]
        )
      ).rows;
    const pantryQuinoa = (await coverage()).find(
      (r) => r.title === 'Quinoa (Cooked)'
    );
    assert.equal(pantryQuinoa.required_count, 1);
    assert.deepEqual(pantryQuinoa.assumed_ingredients, ['Salt', 'Water']);
    assert.equal(
      pantryQuinoa.missing_count,
      1,
      'Pantry assumption cannot pretend quinoa is present'
    );
    assert.equal(
      (await coverage(false)).find((r) => r.title === 'Quinoa (Cooked)')
        .required_count,
      3
    );
    assert(
      (await coverage()).find((r) => r.title === 'Barbecue Sauce (Sweet)')
        .unresolved_count > 0,
      'Unspecified red pepper is not a pantry assumption'
    );
    let q = await find('Quinoa (Cooked)');
    assert.deepEqual(q.missing_ingredients, ['Quinoa']);
    assert.equal(q.matched_count, 2);
    assert.equal(q.required_count, 3);
    assert.equal(q.unresolved_count, 0);
    assert.equal(q.quantity_checked, false);
    assert.equal(q.preparation_scope_checked, false);
    assert.equal(q.name_review_complete, true);
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'salmon fillet',1,'whole'),($1,'green onions',1,'whole'),($1,'celery',1,'whole'),($1,'nonfat plain yogurt',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal((await find('Alaska Salmon Salad', 2)).missing_count, 2);
    assert.equal(await find('Alaska Salmon Salad', 1), undefined);
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'lemon juice',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal((await find('Alaska Salmon Salad', 1)).missing_count, 1);
    assert.equal(await find('Alaska Salmon Salad', 0), undefined);
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'black pepper',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal((await find('Alaska Salmon Salad', 0)).missing_count, 0);
    await db.exec('reset role');
    await db.query(
      "update fridge_items set preparation_state='cooked' where user_id=$1 and name='salmon fillet'",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(
      await find('Alaska Salmon Salad', 0),
      undefined,
      'Cooked salmon does not satisfy the source raw-fillet requirement'
    );
    await db.exec('reset role');
    await db.query(
      "update fridge_items set preparation_state='whole' where user_id=$1 and name='salmon fillet'",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(await find('Quinoa (Cooked)', 0), undefined);
    await db.exec('reset role');
    await db.query(
      "delete from fridge_items where user_id=$1 and name='lemon juice'",
      [alice]
    );
    await db.exec('set role authenticated');
    const paneer = await find('Homemade Paneer', 100);
    assert.equal(
      paneer.required_count,
      2,
      'Milk plus one acid requirement, not three ingredients'
    );
    assert.equal(paneer.unresolved_count, 0);
    assert.match(
      paneer.missing_ingredients.join(','),
      /Lemon juice or Vinegar/
    );
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'milk',1,'whole'),($1,'vinegar',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(
      (await find('Homemade Paneer', 0)).missing_count,
      0,
      'Second source-permitted option suffices'
    );
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'lemon juice',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(
      (await find('Homemade Paneer', 0)).required_count,
      2,
      'Having both alternatives does not double count'
    );
    await assert.rejects(
      db.exec("insert into ingredient_catalog values('bad','Bad')"),
      /permission|policy/i
    );
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'quinoa',1,'cooked'),($1,'butter',1,'whole'),($1,'soft baguette',1,'whole'),($1,'garlic powder',1,'whole')",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(
      (await find('Quinoa (Cooked)')).missing_count,
      1,
      'Cooked stock cannot stand in for raw quinoa'
    );
    assert.deepEqual(
      (await find('Garlic Bread')).missing_ingredients,
      ['Garlic'],
      'Garlic powder does not match fresh garlic'
    );
    await assert.rejects(available(-1), /threshold/i);
    await assert.rejects(available(101), /threshold/i);
    await db.exec('reset role');
    await db.query(
      "insert into fridge_items(user_id,name,quantity,preparation_state) values($1,'CATSUP',1,'whole'),($1,'mystery sauce',1,'whole'),($2,'private mystery item',1,'whole')",
      [alice, bob]
    );
    await db.exec('set role authenticated');
    const sauce = await find('Barbecue Sauce (Sweet)', 100, true);
    assert.equal(
      sauce.matched_count,
      3,
      'Catsup alias resolves to ketchup; salt and black pepper are also present'
    );
    assert.deepEqual(sauce.unrecognized_fridge_items, [
      'mystery sauce',
      'quinoa',
    ]);
    assert.equal(
      sauce.name_review_complete,
      false,
      'Unspecified red pepper remains unresolved'
    );
    const tilapia = await find('Baked Tilapia With Tomatoes', 100, true);
    assert(tilapia.missing_ingredients.includes('Fresh parsley'));
    assert(
      tilapia.missing_ingredients.includes('Lemon'),
      'Parsley AND lemon are separate required groups'
    );
    await assert.rejects(
      db.exec(
        "insert into recipe_ingredient_requirement_options values('10000000-0000-4000-8000-000000000099',1,1,'salt')"
      ),
      /permission|policy/i
    );
    await db.exec('reset role');
    await db.query(
      "update fridge_items set preparation_state='whole' where user_id=$1 and name='quinoa'",
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal((await find('Quinoa (Cooked)', 0)).missing_count, 0);
    await db.exec('reset role');
    await db.query("insert into user_allergies values($1,'Peanuts')", [alice]);
    await db.exec('set role authenticated');
    assert.equal(
      (await available(100, true)).length,
      0,
      'Existing allergen gate is preserved'
    );
    assert.equal((await coverage(true, false)).length, 0);
    const unfiltered = await coverage(true, true);
    assert(
      unfiltered.length > 0 &&
        unfiltered.every((r) => r.suitability_filtered === false),
      'Browse mode is explicitly descriptive, never a saved-preference recommendation'
    );
    await db.exec('reset role');
    await db.exec('delete from user_allergies');
    await db.query("update recipes set energy=2 where title='Quinoa (Cooked)'");
    await db.query(
      'update user_preferences set energy_level=1 where user_id=$1',
      [alice]
    );
    await db.exec('set role authenticated');
    assert.equal(
      await find('Quinoa (Cooked)', 100, true),
      undefined,
      'Effort limit remains a hard gate'
    );
    await db.exec('reset role');
    await db.exec('update user_preferences set energy_level=10');
    await db.exec(
      "update recipes set steps=array_append(steps,'Changed source instructions') where title='Quinoa (Cooked)'"
    );
    await db.exec('set role authenticated');
    assert.equal(await find('Quinoa (Cooked)', 100), undefined);
    assert.equal(
      (await find('Quinoa (Cooked)', 100, true)).unresolved_count,
      3,
      'Changed source invalidates mappings'
    );
    await db.exec('reset role');
    await db.query("select set_config('test.uid','',false)");
    await db.exec('set role authenticated');
    await assert.rejects(available(), /session|signed|authenticated/i);
    await assert.rejects(coverage(), /session|signed|authenticated/i);
    await db.exec('reset role');
    await db.exec('set role anon');
    await assert.rejects(available(), /permission/i);
    await assert.rejects(coverage(), /permission/i);
  } finally {
    await db.close();
  }
});

test('main-meal review adds fourteen complete recipes while keeping unresolved source forms unknown', () => {
  const data = buildIngredientMappings();
  const names = [
    '20-Minute Chicken Creole',
    'Alaska Salmon Salad',
    'Asian-Style Steamed Salmon',
    'Baked Fish',
    'Baked Salmon Dijon',
    'Chicken Chile Stew',
    'Chicken Picadillo',
    'Grilled Tuna With Chickpea and Spinach Salad',
    'Oven-Fried Chicken Breasts',
    'Pepper-Crusted Chicken',
    'Pasta with Vegetables',
    'Steak Melts',
    'Chicken Madras',
    'Gyudon (Japanese Beef and Rice Bowl)',
  ];
  for (const name of names) {
    const r = data.reviews.find((r) => r.title === name);
    assert(
      r.occurrences.every((o) => o.status === 'reviewed'),
      name
    );
  }
  for (const [name, index] of [
    ['Barbecue Sauce (Sweet)', 8],
    ['Italian Dressing II', 7],
    ['Oven Pancakes', 7],
    ['Baked Tilapia With Tomatoes', 4],
  ])
    assert.equal(
      data.reviews.find((r) => r.title === name).occurrences[index].status,
      'unknown'
    );
  const madras = data.reviews.find((r) => r.title === 'Chicken Madras');
  assert.deepEqual(madras.occurrences[3].requirement_groups, [
    ['tomato-puree'],
    ['water'],
  ]);
});
