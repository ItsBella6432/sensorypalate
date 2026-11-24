import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { parseIngredientAmount } from '../src/lib/ingredient-format.ts';
const snapshot = JSON.parse(
  await readFile(
    new URL('../data/recipes/catalog-audit-snapshot.json', import.meta.url),
    'utf8'
  )
);
test('numeric ingredient migration preserves source fields, parses live rows and updates on write', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated;
      create table public.recipes(id uuid primary key,title text,ingredients text[]);
      create table public.recipe_ingredients(recipe_id uuid references recipes(id),ingredient_quantity varchar(5),ingredient_unit text,ingredient_name text, primary key(recipe_id,ingredient_name));`);
    for (const r of snapshot.rows) {
      await db.query('insert into recipes values($1,$2,$3)', [
        r.id,
        r.title,
        r.ingredients,
      ]);
      for (const i of r.structured ?? [])
        await db.query('insert into recipe_ingredients values($1,$2,$3,$4)', [
          r.id,
          i.quantity,
          i.unit,
          i.name,
        ]);
    }
    const before = (
      await db.query(
        'select * from recipe_ingredients order by recipe_id,ingredient_name'
      )
    ).rows;
    await db.exec(
      await readFile(
        new URL(
          '../supabase/migrations/20261112191828_ingredient_amounts_v1.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    const after = (
      await db.query(
        'select recipe_id,ingredient_quantity,ingredient_unit,ingredient_name from recipe_ingredients order by recipe_id,ingredient_name'
      )
    ).rows;
    const expected = structuredClone(before);
    for (const row of expected)
      if (
        row.ingredient_name === 'leaf spinach, rinsed and dried' &&
        row.ingredient_unit === 'oz (½ bag)'
      ) {
        row.ingredient_quantity = '½';
        row.ingredient_unit = 'bag (10 oz)';
      }
    assert.deepEqual(
      after,
      expected,
      'Only the source-proven half-bag correction may change original fields'
    );
    for (const raw of [
      '½',
      '1½',
      '1 ½',
      '1 1/2',
      '2/3',
      '1/16',
      '0.333',
      '2-4',
      '1–2',
      '0',
      '-1',
      '2–1',
      '80/20',
      '1/0',
      'to taste',
      null,
    ]) {
      const { rows } = await db.query(
        'select ingredient_amount_v1($1) as amount',
        [raw]
      );
      const js = parseIngredientAmount(raw === null ? '' : `${raw} cup flour`);
      const sql = rows[0].amount;
      if (js.quantity === null) assert.equal(sql, null, raw);
      else {
        assert(Math.abs(Number(sql[0]) - js.quantity) < 1e-12, raw);
        assert.equal(
          sql[1] === undefined ? null : Number(sql[1]),
          js.maximum,
          raw
        );
      }
    }
    const counts = (
      await db.query(
        'select count(*)::int as total,count(quantity_value)::int as numeric from recipe_ingredients'
      )
    ).rows[0];
    assert.equal(counts.total, 256);
    assert(counts.numeric > 200);
    await db.query(
      "update recipe_ingredients set ingredient_quantity='1 1/2',ingredient_unit='Cups' where recipe_id=$1 and ingredient_name=$2",
      [after[0].recipe_id, after[0].ingredient_name]
    );
    const changed = (
      await db.query(
        'select quantity_value,quantity_max,unit_canonical from recipe_ingredients where recipe_id=$1 and ingredient_name=$2',
        [after[0].recipe_id, after[0].ingredient_name]
      )
    ).rows[0];
    assert.equal(Number(changed.quantity_value), 1.5);
    assert.equal(changed.quantity_max, null);
    assert.equal(changed.unit_canonical, 'cup');
    await db.exec('set role anon');
    await assert.rejects(
      db.query("select ingredient_amount_v1('1')"),
      /permission denied/
    );
  } finally {
    await db.close();
  }
});
