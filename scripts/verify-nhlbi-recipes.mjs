import assert from 'node:assert/strict';
import { loadEnvFile } from 'node:process';
import { payload } from './import-nhlbi-recipes.mjs';
loadEnvFile('.env.local');
const query = new URLSearchParams({ select: 'id,title,overview,ingredients,steps', id: `in.(${payload.map(r => r.id).join(',')})` });
const response = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/rest/v1/recipes?${query}`, { headers: { apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY }, signal: AbortSignal.timeout(15000) });
assert(response.ok, `HTTP ${response.status}`);
const rows = await response.json();
for (const row of rows) {
  const expected = payload.find(r => r.id === row.id);
  assert.equal(row.title, expected.title);
  assert.equal(row.overview, expected.overview);
  assert.deepEqual(row.ingredients, expected.ingredients);
  assert.deepEqual(row.steps, expected.steps);
}
console.log(JSON.stringify({ expected: 25, imported: rows.length, status: rows.length === 25 ? 'verified' : 'pending import' }));
if (rows.length !== 25) process.exitCode = 2;
