// Explicit live, read-only smoke check. Not part of automatic test-*.mjs runs.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { fetchRecipeDemoVariants } from '../src/lib/recipe-demo-variants.ts';

const config = {};
for (const file of ['.env', '.env.local']) {
  let text;
  try {
    text = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') continue;
    throw error;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(
      /^(EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY)\s*=\s*(.*)$/
    );
    if (match) config[match[1]] = match[2].trim().replace(/^['"]|['"]$/g, '');
  }
}
const url =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? config.EXPO_PUBLIC_SUPABASE_URL;
const key =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  config.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url && key, 'Public Supabase configuration is missing.');
assert.equal(
  new URL(url).hostname,
  'nlfajqptyfwuimbpqhim.supabase.co',
  'Unexpected project'
);
const client = createClient(url, key, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
const variants = await fetchRecipeDemoVariants(client);
assert.equal(variants.length, 25);
assert(
  variants.every(
    (v) =>
      !v.validated &&
      !v.eligibleForFiltering &&
      v.candidateScores.difficulty === null
  )
);
const one = await fetchRecipeDemoVariants(client, {
  recipeId: variants[0].recipeId,
});
assert.equal(one.length, 1);
assert.deepEqual(one[0], variants[0]);
assert.equal(
  (await fetchRecipeDemoVariants(client, { version: '9.9.9' })).length,
  0
);
const hidden = await client
  .schema('recipe_data')
  .from('recipe_demo_variants')
  .select('recipe_id');
assert.equal(
  hidden.error?.code,
  'PGRST106',
  'Internal schema must not be exposed through the Data API'
);
const originals = await client.from('recipes').select('id');
assert.equal(originals.error, null);
assert.equal(originals.data.length, 29);
console.log(
  JSON.stringify({
    project: new URL(url).hostname,
    publicKeyRead: true,
    variants: variants.length,
    explicitVersion: '1.0.0',
    singleRecipeRead: true,
    unknownVersionEmpty: true,
    internalSchemaExposed: false,
    originalRecipes: originals.data.length,
    eligibleForFiltering: 0,
  })
);
