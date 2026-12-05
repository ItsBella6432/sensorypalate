import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { buildRelease, releaseSql } from './build-reviewed-release.mjs';

test('full release imports atomically, reruns identically and enforces user/allergy/time gates', async () => {
  const db = new PGlite();
  const release = buildRelease();
  try {
    await db.exec(`create schema auth;
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
      create table recipes(id uuid primary key,created_at timestamptz default now(),title text unique check(length(title)<=50),overview text,ingredients text[],steps text[],prep_hours smallint not null default 0,prep_minutes smallint not null default 0,cook_hours smallint not null default 0,cook_minutes smallint not null default 0,hours smallint generated always as ((prep_hours+cook_hours)+((prep_minutes+cook_minutes)/60)) stored,minutes smallint generated always as ((prep_minutes+cook_minutes)%60) stored,difficulty smallint,energy smallint,dexterity smallint,precision smallint,chopping boolean,rating_review jsonb);
      create table recipe_ingredients(recipe_id uuid references recipes(id),ingredient_quantity text,ingredient_unit text,ingredient_name text,primary key(recipe_id,ingredient_name));
      create table user_preferences(user_id uuid,energy_level smallint,dexterity smallint,precision_tolerance smallint);
      create table user_allergies(user_id uuid,allergen_name text);
      create table ingredient_allergens(ingredient text,allergen text);`);
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261130210015_recipe_import_unknown_times_and_allergens.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261201162905_reviewed_elapsed_time_guard.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    await db.exec(releaseSql(release));
    const count = async () =>
      Number((await db.query('select count(*) as n from recipes')).rows[0].n);
    assert.equal(await count(), 95);
    const before = (
      await db.query(
        'select jsonb_agg(to_jsonb(r) order by id) as payload from recipes r'
      )
    ).rows[0].payload;
    await db.exec(releaseSql(release));
    assert.deepEqual(
      (
        await db.query(
          'select jsonb_agg(to_jsonb(r) order by id) as payload from recipes r'
        )
      ).rows[0].payload,
      before
    );
    assert.equal(
      (await db.query('select * from get_recipes()')).rows.length,
      95
    );
    const uid = '20000000-0000-4000-8000-000000000001';
    await db.query("select set_config('test.uid',$1,false)", [uid]);
    await db.query('insert into user_preferences values($1,3,3,3)', [uid]);
    const limited = (await db.query('select * from get_recipes()')).rows;
    assert(
      limited.every(
        (r) => r.energy <= 3 && r.dexterity <= 3 && r.precision <= 3
      )
    );
    assert.equal(
      limited.length,
      release.filter(
        (r) => r.energy <= 3 && r.dexterity <= 3 && r.precision <= 3
      ).length
    );
    await db.query("insert into user_allergies values($1,'Peanuts')", [uid]);
    assert.equal(
      (await db.query('select * from get_recipes()')).rows.length,
      0
    );
    await db.exec('delete from user_allergies; delete from user_preferences');
    assert.equal(
      (await db.query('select * from get_recipes(max_hours=>1::smallint)')).rows
        .length,
      0
    );
    const prepLimited = (
      await db.query('select * from get_recipes(max_prep_h=>1::smallint)')
    ).rows;
    assert(
      prepLimited.every((r) => r.prep_hours !== null && r.prep_minutes !== null)
    );
    const changed = structuredClone(release);
    changed.at(-1).energy = 10;
    await assert.rejects(db.exec(releaseSql(changed)), /collision/);
    await db.exec('ROLLBACK');
    assert.equal(await count(), 95);
    assert.deepEqual(
      (
        await db.query(
          'select jsonb_agg(to_jsonb(r) order by id) as payload from recipes r'
        )
      ).rows[0].payload,
      before
    );
    console.log(
      `Verified ${release.length} recipes, identical rerun, collision rollback, ${limited.length} within 3/3/3, zero with allergy restriction.`
    );
  } finally {
    await db.close();
  }
});
