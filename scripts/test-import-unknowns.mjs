import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
try {
  await db.exec(`
    create schema auth;
    create function auth.uid() returns uuid language sql as $$
      select nullif(current_setting('test.uid', true), '')::uuid;
    $$;
    create table public.recipes (
      id uuid primary key, title text, overview text, ingredients text[], steps text[],
      prep_hours smallint not null default 0, prep_minutes smallint not null default 0,
      cook_hours smallint not null default 0, cook_minutes smallint not null default 0,
      hours smallint, minutes smallint, difficulty smallint, energy smallint,
      dexterity smallint, precision smallint, chopping boolean
    );
    create table public.user_preferences (user_id uuid, energy_level smallint, dexterity smallint, precision_tolerance smallint);
    create table public.user_allergies (user_id uuid, allergen_name text);
    create table public.recipe_ingredients (recipe_id uuid, ingredient_quantity text, ingredient_unit text, ingredient_name text);
    create table public.ingredient_allergens (ingredient text, allergen text);
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20261130210015_recipe_import_unknown_times_and_allergens.sql', import.meta.url), 'utf8'));
  const id = '10000000-0000-4000-8000-000000000001';
  const user = '20000000-0000-4000-8000-000000000001';
  await db.query(`insert into public.recipes (id,title,ingredients,steps,difficulty,energy,dexterity,precision,chopping,allergen_review_status)
    values ($1,'Test',array['milk'],array['Mix'],2,2,2,2,false,'unknown')`, [id]);
  await db.query(`insert into recipe_ingredients values ($1,'1','cup','milk','unknown')`, [id]);
  await db.exec(`insert into ingredient_allergens values ('milk','Dairy');`);
  const rows = async (args = '') => (await db.query(`select * from public.get_recipes(${args})`)).rows;
  assert.equal((await rows()).length, 1);
  assert.equal((await rows())[0].prep_minutes, null);
  assert.equal((await rows())[0].cook_minutes, null);
  assert.equal((await rows())[0].allergy_free, false);
  assert.equal((await rows('max_prep_h => 1::smallint')).length, 0);
  assert.equal((await rows('max_hours => 1::smallint')).length, 0);
  await db.query(`select set_config('test.uid',$1,false)`, [user]);
  await db.query(`insert into user_allergies values ($1,'Peanuts')`, [user]);
  assert.equal((await rows()).length, 0);
  await db.exec(`update recipes set allergen_review_status='reviewed';`);
  assert.equal((await rows()).length, 0, 'Unknown occurrence remains excluded even with a matching catalog annotation.');
  await db.exec(`update recipe_ingredients set allergen_review_status='reviewed';`);
  assert.equal((await rows()).length, 1);
  await db.exec(`update user_allergies set allergen_name='Dairy';`);
  assert.equal((await rows()).length, 0, 'Known conflicts remain excluded.');
  await db.exec(`delete from user_allergies; update recipes set prep_hours=0,prep_minutes=20,hours=0,minutes=30;`);
  assert.equal((await rows('max_prep_h => 1::smallint,max_hours => 1::smallint')).length, 1);
  await db.exec(`update recipes set allergen_review_status=null; update recipe_ingredients set allergen_review_status=null;`);
  assert.equal((await rows())[0].allergy_free, true, 'Legacy catalog annotation behavior remains supported.');
  console.log('PASS unknown time storage, unrestricted browsing, explicit time limits, per-occurrence allergy gate, known conflicts and legacy records.');
} finally {
  await db.close();
}
