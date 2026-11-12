import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { rankRecipes } from '../src/lib/recipe-ranking.ts';

const db = new PGlite();
const alice = '00000000-0000-0000-0000-000000000001';
const bob = '00000000-0000-0000-0000-000000000002';
const low = '00000000-0000-0000-0000-000000000011';
const high = '00000000-0000-0000-0000-000000000012';
const unknown = '00000000-0000-0000-0000-000000000013';
const slow = '00000000-0000-0000-0000-000000000014';
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid;
    $$;
    grant usage on schema public,auth to anon,authenticated;
    grant execute on function auth.uid() to anon,authenticated;
    insert into auth.users values ('${alice}'),('${bob}');`);
  for (const name of [
    '202610070001_user_data.sql',
    '202610150001_preference_scale.sql',
  ])
    await db.exec(
      await readFile(
        new URL(`../supabase/migrations/${name}`, import.meta.url),
        'utf8'
      )
    );
  await db.exec(`create table public.recipes(
    id uuid primary key, title text, overview text, ingredients text[], steps text[],
    prep_hours smallint, prep_minutes smallint, cook_hours smallint, cook_minutes smallint,
    hours smallint generated always as (prep_hours+cook_hours+(prep_minutes+cook_minutes)/60) stored,
    minutes smallint generated always as ((prep_minutes+cook_minutes)%60) stored,
    difficulty smallint,energy smallint,dexterity smallint,"precision" smallint,chopping boolean);
    alter table public.recipes enable row level security;
    create policy read_recipes on public.recipes for select to anon,authenticated using(true);
    grant select on public.recipes to anon,authenticated;
    insert into public.recipes values
      ('${low}','Low',null,'{}','{}',0,15,0,20,default,default,2,2,2,2,false),
      ('${high}','High',null,'{}','{}',0,15,0,20,default,default,9,9,9,9,true),
      ('${unknown}','Unknown',null,'{}','{}',0,15,0,20,default,default,null,null,null,null,null),
      ('${slow}','Slow',null,'{}','{}',2,0,0,20,default,default,4,4,4,4,false);`);
  // In production these functions existed before their referenced columns were
  // converted to smallint. Recreate that stale state without eager validation.
  await db.exec('set check_function_bodies = false');
  await db.exec(
    await readFile(
      new URL('./fixtures/legacy-recipe-rpcs.sql', import.meta.url),
      'utf8'
    )
  );
  await db.exec('set check_function_bodies = true');
  await db.exec(
    await readFile(
      new URL(
        '../supabase/migrations/20261020233201_fix_recipe_preference_rpcs.sql',
        import.meta.url
      ),
      'utf8'
    )
  );
  async function ids(name, args = '') {
    return (
      await db.query(`select id from public.${name}(${args}) order by id`)
    ).rows.map((r) => r.id);
  }
  async function asUser(id, run) {
    await db.exec(id ? 'set role authenticated' : 'set role anon');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      id ?? '',
    ]);
    try {
      await run();
    } finally {
      await db.exec('reset role');
    }
  }
  await asUser(null, async () => {
    assert.deepEqual(await ids('get_recipe_ids'), [low, high, unknown, slow]);
    assert.deepEqual(await ids('get_recipes'), [low, high, unknown, slow]);
    assert.deepEqual(await ids('get_recipes', 'max_prep_h => 1::smallint'), [
      low,
      high,
      unknown,
    ]);
    assert.deepEqual(await ids('get_recipes', 'chopping_allowed => false'), [
      low,
      slow,
    ]);
    await assert.rejects(
      db.query('select * from public.user_preferences'),
      /permission denied/i
    );
  });
  await asUser(alice, async () => {
    await db.query(
      "select public.save_user_preferences(5::smallint,5::smallint,5::smallint,'{}'::text[])"
    );
    assert.deepEqual(await ids('get_recipes'), [low, slow]);
    assert.deepEqual(await ids('get_recipe_ids'), [low, slow]);
    assert.deepEqual(await ids('get_recipes', 'max_prep_h => 1::smallint'), [
      low,
    ]);
    await db.query(
      "select public.save_user_preferences(1::smallint,1::smallint,1::smallint,'{}'::text[])"
    );
    assert.deepEqual(await ids('get_recipes'), []);
  });
  await asUser(bob, async () => {
    assert.deepEqual(await ids('get_recipes'), [low, high, unknown, slow]);
    await db.query(
      "select public.save_user_preferences(10::smallint,10::smallint,10::smallint,'{}'::text[])"
    );
    assert.deepEqual(await ids('get_recipes'), [low, high, slow]);
    assert.deepEqual(await ids('get_recipe_ids'), [low, high, slow]);
    assert.equal(
      (await db.query('select count(*)::int as n from public.user_preferences'))
        .rows[0].n,
      1
    );
  });
  const flags = (
    await db.query(
      "select prosecdef,proconfig from pg_proc where proname in ('get_recipe_ids','get_recipes')"
    )
  ).rows;
  assert(
    flags.every(
      (f) =>
        !f.prosecdef && f.proconfig.some((v) => v.startsWith('search_path='))
    )
  );
  // Exercise the teammate's latest ingredient/allergen RPC together with ranking.
  await db.exec("update public.recipes set steps=array['Cook.']");
  await db.query(
    "update public.recipes set ingredients=array['1 cup milk'] where id=$1",
    [low]
  );
  await db.query(
    "update public.recipes set ingredients=array['1 cup water'] where id<>$1",
    [low]
  );
  for (const migration of [
    '202610260001_ingredients.sql',
    '20261112191828_ingredient_amounts_v1.sql',
  ]) {
    await db.exec(
      await readFile(
        new URL(`../supabase/migrations/${migration}`, import.meta.url),
        'utf8'
      )
    );
  }
  await db.exec(
    "insert into ingredient_allergens values('milk','Dairy'),('water','NONE')"
  );
  const capacity = {
    energyLevel: 5,
    dexterity: 5,
    precisionTolerance: 5,
    allergies: ['Dairy'],
  };
  await asUser(alice, async () => {
    await db.query(
      "select public.save_user_preferences(5::smallint,5::smallint,5::smallint,array['Dairy'])"
    );
    const rows = (await db.query('select * from public.get_recipes()')).rows;
    assert.deepEqual(
      rows.map((r) => r.id),
      [slow],
      'A known allergen must be excluded before ranking'
    );
    assert.deepEqual(
      rankRecipes(rows, capacity).map((r) => r.id),
      [slow]
    );
  });
  await db.query(
    "update recipe_ingredients set ingredient_name='Unknown ingredient' where recipe_id=$1",
    [slow]
  );
  await asUser(alice, async () => {
    const rows = (await db.query('select * from public.get_recipes()')).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].allergy_free, false);
    assert.deepEqual(
      rankRecipes(rows, capacity),
      [],
      'Incomplete allergen coverage cannot be ranked for an allergic user'
    );
  });
  console.log(
    'PASS: latest ingredient RPC plus numeric migration, known-allergen exclusion, and unknown-allergen ranking gate.'
  );
  console.log(
    'PASS: numeric 1–10 filters, both RPCs equivalent, NULL ratings excluded for saved preferences, no-preference browsing, limits, chopping, RLS, and safe function context.'
  );
} catch (error) {
  console.error(JSON.stringify({ message: error.message, code: error.code }));
  process.exitCode = 1;
} finally {
  await db.close();
}
