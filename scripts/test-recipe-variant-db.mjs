import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
const { PGlite } = createRequire(import.meta.url)('@electric-sql/pglite');
const readJson = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/recipes/${name}`, import.meta.url), 'utf8')
  );

test('versioned recipe storage, atomic import, immutability and invoker RLS', async (t) => {
  const db = new PGlite();
  try {
    const recipes = await readJson('nhlbi-recipes.json');
    const artifact = await readJson('nhlbi-demo-review.json');
    await db.exec(`create role anon; create role authenticated; create role unrelated;
      create table public.recipes(id uuid primary key,title text,overview text,ingredients text[],steps text[]);
      grant usage on schema public to anon,authenticated,unrelated;
      grant select on public.recipes to anon,authenticated;
      alter table public.recipes enable row level security;
      create policy read_recipes on public.recipes for select to anon,authenticated using(true);`);
    for (const r of recipes)
      await db.query('insert into public.recipes values($1,$2,$3,$4,$5)', [
        r.id,
        r.title,
        r.source_url,
        r.ingredients,
        r.steps,
      ]);
    for (let i = 1; i <= 4; i++)
      await db.query('insert into public.recipes values($1,$2,$3,$4,$5)', [
        `00000000-0000-0000-0000-00000000000${i}`,
        'Teammate recipe',
        'Untouched',
        [],
        [],
      ]);
    const original = (
      await db.query('select * from public.recipes order by id')
    ).rows;
    const migrations = (
      await readdir(new URL('../supabase/migrations/', import.meta.url))
    ).filter((s) => s.endsWith('_versioned_recipe_demos.sql'));
    assert.equal(migrations.length, 1);
    await db.exec(
      await readFile(
        new URL(`../supabase/migrations/${migrations[0]}`, import.meta.url),
        'utf8'
      )
    );
    assert.equal(
      (
        await db.query(
          "select to_regclass('recipe_data.recipe_demo_variants')::text as name"
        )
      ).rows[0].name,
      'recipe_data.recipe_demo_variants',
      'Versioned recipe table is missing'
    );
    const { buildVariantRows, buildImportSql } =
      await import('./import-recipe-variants.mjs');
    const rows = buildVariantRows(artifact, recipes);
    const sql = buildImportSql(rows);
    const asRole = async (role, run) => {
      await db.exec(`set role ${role}`);
      try {
        return await run();
      } finally {
        await db.exec('reset role');
      }
    };
    await t.test(
      'published 25 demos are readable by both app roles and originals are untouched',
      async () => {
        await db.exec(sql);
        for (const role of ['anon', 'authenticated'])
          await asRole(role, async () => {
            const result = (
              await db.query('select * from public.get_recipe_demo_variants()')
            ).rows;
            assert.equal(result.length, 25);
            assert(
              result.every(
                (r) =>
                  r.eligible_for_app === false &&
                  r.approved_scores === null &&
                  r.review_status === 'ai_reviewed'
              )
            );
            assert(result.every((r) => r.candidate_scores.difficulty === null));
            assert.equal(
              (
                await db.query(
                  'select * from public.get_recipe_demo_variants($1,$2)',
                  [recipes[0].id, '1.0.0']
                )
              ).rows.length,
              1
            );
            assert.equal(
              (
                await db.query(
                  'select * from public.get_recipe_demo_variants(null,$1)',
                  ['9.9.9']
                )
              ).rows.length,
              0
            );
          });
        assert.deepEqual(
          (await db.query('select * from public.recipes order by id')).rows,
          original
        );
      }
    );
    await t.test(
      'identical reimport leaves contents and creation times unchanged',
      async () => {
        const before = (
          await db.query(
            'select * from recipe_data.recipe_demo_variants order by recipe_id'
          )
        ).rows;
        await db.exec(sql);
        assert.deepEqual(
          (
            await db.query(
              'select * from recipe_data.recipe_demo_variants order by recipe_id'
            )
          ).rows,
          before
        );
      }
    );
    await t.test(
      'same-version conflict rejects the entire batch, including earlier new-version rows',
      async () => {
        const bad = structuredClone(rows);
        bad[0].variant_version = '2.0.0';
        bad[0].payload.demo_version = '2.0.0';
        bad[24].candidate_energy = bad[24].candidate_energy === 10 ? 9 : 10;
        await assert.rejects(
          db.exec(buildImportSql(bad)),
          /version.*conflict/i
        );
        assert.equal(
          (
            await db.query(
              'select count(*)::int as n from recipe_data.recipe_demo_variants'
            )
          ).rows[0].n,
          25
        );
      }
    );
    await t.test(
      'drafts are hidden and clients cannot insert, update or delete',
      async () => {
        await db.query(
          'update recipe_data.recipe_demo_variants set is_demo_published=false where recipe_id=$1',
          [recipes[0].id]
        );
        for (const role of ['anon', 'authenticated'])
          await asRole(role, async () => {
            assert.equal(
              (
                await db.query(
                  'select * from public.get_recipe_demo_variants()'
                )
              ).rows.length,
              24
            );
            assert.equal(
              (
                await db.query(
                  'select * from recipe_data.recipe_demo_variants where recipe_id=$1',
                  [recipes[0].id]
                )
              ).rows.length,
              0
            );
            await assert.rejects(
              db.exec('delete from recipe_data.recipe_demo_variants'),
              /permission denied/i
            );
            await assert.rejects(
              db.exec(
                'update recipe_data.recipe_demo_variants set is_demo_published=true'
              ),
              /permission denied/i
            );
            await assert.rejects(
              db.exec(
                'insert into recipe_data.recipe_demo_variants default values'
              ),
              /permission denied/i
            );
          });
        await db.query(
          'update recipe_data.recipe_demo_variants set is_demo_published=true where recipe_id=$1',
          [recipes[0].id]
        );
        await asRole(
          'unrelated',
          async () =>
            await assert.rejects(
              db.query('select * from public.get_recipe_demo_variants()'),
              /permission denied/i
            )
        );
      }
    );
    await t.test(
      'published versions cannot be rewritten even by the importer',
      async () => {
        await assert.rejects(
          db.exec(
            'update recipe_data.recipe_demo_variants set candidate_energy=case when candidate_energy=10 then 9 else 10 end'
          ),
          /immutable.*version/i
        );
      }
    );
    await t.test(
      'source drift hides old demos and blocks even an otherwise identical reimport',
      async () => {
        await db.query(
          "update public.recipes set steps=array_append(steps,'New source step') where id=$1",
          [recipes[0].id]
        );
        await asRole('anon', async () =>
          assert.equal(
            (await db.query('select * from public.get_recipe_demo_variants()'))
              .rows.length,
            24
          )
        );
        await assert.rejects(db.exec(sql), /source.*mismatch/i);
        await db.query('update public.recipes set steps=$1 where id=$2', [
          recipes[0].steps,
          recipes[0].id,
        ]);
        assert.deepEqual(
          (await db.query('select * from public.recipes order by id')).rows,
          original
        );
      }
    );
    await t.test(
      'builder rejects altered artifacts and functions do not bypass RLS',
      async () => {
        const changed = structuredClone(artifact);
        changed.items[0].demo.ingredients[0] = 'Unreviewed substitution';
        assert.throws(
          () => buildVariantRows(changed, recipes),
          /stale|mismatch/i
        );
        const flags = (
          await db.query(
            "select prosecdef,proconfig from pg_proc where proname='get_recipe_demo_variants'"
          )
        ).rows;
        assert(
          flags.length === 1 &&
            !flags[0].prosecdef &&
            flags[0].proconfig.includes('search_path=""')
        );
      }
    );
    await t.test(
      'database constraints reject absent safety metadata and invalid candidate scores',
      async () => {
        for (const change of [
          (row) => {
            row.review_metadata = {};
          },
          (row) => {
            delete row.payload.eligible_for_app;
          },
          (row) => {
            row.approved_scores = { energy: 1 };
          },
          (row) => {
            row.candidate_energy = 11;
          },
        ]) {
          const row = structuredClone(rows[0]);
          row.variant_version = '3.0.0';
          row.payload.demo_version = '3.0.0';
          change(row);
          await assert.rejects(
            db.exec(buildImportSql([row])),
            /check constraint/i
          );
        }
      }
    );
    await t.test(
      'source URL suffix or query drift hides variants and rejects reimport',
      async () => {
        for (const suffix of ['-updated', '?revision=2']) {
          await db.query('update public.recipes set overview=$1 where id=$2', [
            recipes[0].source_url + suffix,
            recipes[0].id,
          ]);
          await asRole('anon', async () =>
            assert.equal(
              (
                await db.query(
                  'select * from public.get_recipe_demo_variants($1)',
                  [recipes[0].id]
                )
              ).rows.length,
              0
            )
          );
          await assert.rejects(db.exec(sql), /source.*mismatch/i);
        }
        await db.query('update public.recipes set overview=$1 where id=$2', [
          recipes[0].source_url,
          recipes[0].id,
        ]);
        assert.deepEqual(
          (await db.query('select * from public.recipes order by id')).rows,
          original
        );
      }
    );
  } finally {
    await db.close();
  }
});
