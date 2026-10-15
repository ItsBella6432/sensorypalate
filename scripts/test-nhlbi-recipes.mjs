import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { payload, records, seedSQL } from './import-nhlbi-recipes.mjs';

// Exercise both plausible Supabase list-column types using the existing schema shape.
for (const listType of ['text[]', 'jsonb']) {
  const db = new PGlite();
  try {
    await db.exec(`create table public.recipes (
      id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
      title text, overview text, ingredients ${listType}, steps ${listType},
      prep_hours int, prep_minutes int, cook_hours int, cook_minutes int,
      hours int generated always as ((prep_hours * 60 + prep_minutes + cook_hours * 60 + cook_minutes) / 60) stored,
      minutes int generated always as ((prep_hours * 60 + prep_minutes + cook_hours * 60 + cook_minutes) % 60) stored,
      difficulty numeric, energy numeric, dexterity numeric, precision numeric, chopping boolean
    );
    insert into public.recipes (id,title,overview) values ('00000000-0000-0000-0000-000000000099','Existing teammate recipe','Do not overwrite');`);
    await db.exec(seedSQL);
    await db.exec(seedSQL);
    assert.equal(
      Number(
        (await db.query('select count(*) as count from public.recipes')).rows[0]
          .count
      ),
      26
    );
    const existing = (
      await db.query(
        "select overview from public.recipes where id='00000000-0000-0000-0000-000000000099'"
      )
    ).rows[0];
    assert.equal(existing.overview, 'Do not overwrite');
    for (const row of payload) {
      const stored = (
        await db.query('select * from public.recipes where id=$1', [row.id])
      ).rows[0];
      assert.equal(stored.title, row.title);
      assert.deepEqual(stored.ingredients, row.ingredients);
      assert.deepEqual(stored.steps, row.steps);
      for (const field of [
        'difficulty',
        'energy',
        'dexterity',
        'precision',
        'chopping',
      ])
        assert.equal(stored[field], null);
    }
    console.log(
      `PASS: ${listType} columns, 25 imports, repeat import is idempotent, teammate data preserved.`
    );
  } finally {
    await db.close();
  }
}
const chicken = records.find((r) => r.title === '20-Minute Chicken Creole');
assert.equal(chicken.ingredients.length, 12);
assert.equal(chicken.steps.length, 4);
assert.equal(chicken.prep_minutes, 15);
assert.equal(chicken.cook_minutes, 20);
const fries = records.find((r) => r.title === 'Baked French Fries');
assert.equal(fries.steps.length, 6);
assert(fries.steps.some((step) => /chill for 1 hour/i.test(step)));
assert.equal(fries.source_raw.prep_time, '10 minutes');
assert.equal(fries.source_raw.cook_time, '35 minutes');
console.log(
  'PASS: source spot checks preserve source timing and additional chilling instructions.'
);
