import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { loadEnvFile } from 'node:process';

const path = new URL('../data/recipes/nhlbi-recipes.json', import.meta.url);
export const records = JSON.parse(await readFile(path, 'utf8'));
assert.equal(records.length, 25);
assert.equal(new Set(records.map((r) => r.id)).size, 25);
assert.equal(new Set(records.map((r) => r.title)).size, 25);
const columns = [
  'id',
  'title',
  'overview',
  'ingredients',
  'steps',
  'prep_hours',
  'prep_minutes',
  'cook_hours',
  'cook_minutes',
  'difficulty',
  'energy',
  'dexterity',
  'precision',
  'chopping',
];
export const payload = records.map((record) => {
  assert.match(
    record.id,
    /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
  );
  assert.equal(new URL(record.source_url).hostname, 'www.nhlbi.nih.gov');
  assert(record.ingredients.length && record.steps.length);
  assert(record.ingredients.every((v) => typeof v === 'string' && v.trim()));
  assert(record.steps.every((v) => typeof v === 'string' && v.trim()));
  assert.equal(record.annotation_status, 'unreviewed');
  for (const field of [
    'difficulty',
    'energy',
    'dexterity',
    'precision',
    'chopping',
    'allergens',
  ])
    assert.equal(record[field], null);
  const row = Object.fromEntries(
    columns.map((column) => [column, record[column]])
  );
  row.overview = `${record.overview}\n\nSource: ${record.source_org}\n${record.source_url}\nAccessibility and allergen annotations have not been reviewed. ${record.timing_note}`;
  return row;
});
const sqlJSON = JSON.stringify(payload).replaceAll("'", "''");
export const seedSQL = `-- NHLBI recipe seed: 25 records. Additive; no existing rows are updated or deleted.
-- Original source URLs and attribution are appended to each overview.
-- Null accessibility scores are unknown, not low-effort or allergy-safe.
-- Uses the existing recipes composite type (supports either text[] or jsonb list columns).
begin;
insert into public.recipes (${columns.join(', ')})
select ${columns.map((c) => `r.${c}`).join(', ')}
from jsonb_populate_recordset(null::public.recipes, '${sqlJSON}'::jsonb) r
on conflict (id) do nothing;
commit;
select count(*) as imported_nhlbi_recipes from public.recipes
where id in (${payload.map((r) => `'${r.id}'`).join(',')});
`;

async function main() {
  await mkdir('supabase/seeds', { recursive: true });
  await writeFile('supabase/seeds/nhlbi-recipes.sql', seedSQL);
  console.log(
    'Validated 25 recipes; created supabase/seeds/nhlbi-recipes.sql.'
  );
  if (!process.argv.includes('--apply')) return;
  loadEnvFile('.env.local');
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert(url && key, 'Missing Supabase configuration.');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  const filter = new URLSearchParams({
    select: 'id,title,overview,ingredients,steps',
    id: `in.(${payload.map((r) => r.id).join(',')})`,
  });
  async function readImported() {
    const response = await fetch(`${url}/rest/v1/recipes?${filter}`, {
      headers,
      signal: AbortSignal.timeout(20000),
    });
    assert(
      response.ok,
      `Cannot read imported recipes (HTTP ${response.status}).`
    );
    return response.json();
  }
  const before = await readImported();
  const ids = new Set(before.map((r) => r.id));
  const missing = payload.filter((r) => !ids.has(r.id));
  for (const existing of before) {
    const expected = payload.find((r) => r.id === existing.id);
    assert.equal(
      existing.title,
      expected.title,
      'Existing ID belongs to different data; import stopped.'
    );
    assert(
      existing.overview.includes(
        records.find((r) => r.id === existing.id).source_url
      ),
      'Existing record has no expected source; import stopped.'
    );
  }
  if (missing.length) {
    const response = await fetch(`${url}/rest/v1/recipes?on_conflict=id`, {
      method: 'POST',
      headers: {
        ...headers,
        Prefer: 'resolution=ignore-duplicates,return=representation',
      },
      body: JSON.stringify(missing),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) {
      const error = await response.json();
      console.log(
        JSON.stringify({
          import_status: 'blocked',
          status: response.status,
          code: error.code,
          message: error.message,
          next_step:
            'Run supabase/seeds/nhlbi-recipes.sql once in the project SQL Editor. Do not loosen RLS or send private keys.',
        })
      );
      process.exitCode = 2;
      return;
    }
    console.log(`Inserted ${missing.length} previously missing recipes.`);
  }
  const after = await readImported();
  assert.equal(after.length, 25, 'Cloud row count does not match the dataset.');
  for (const row of after) {
    const expected = payload.find((r) => r.id === row.id);
    assert.equal(row.title, expected.title);
    assert.deepEqual(row.ingredients, expected.ingredients);
    assert.deepEqual(row.steps, expected.steps);
    assert.equal(row.overview, expected.overview);
  }
  console.log(
    'PASS: all 25 cloud recipes match the dataset; existing records were not overwritten.'
  );
}
if (
  process.argv[1] &&
  new URL(`file:///${process.argv[1].replaceAll('\\', '/')}`).href ===
    import.meta.url
)
  await main();
