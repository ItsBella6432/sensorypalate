import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRelease } from './build-reviewed-release.mjs';

test('release preserves raw ingredients, provenance, reviewed scopes and unknown allergy status', () => {
  const rows = buildRelease();
  assert.equal(rows.length, 95);
  assert.equal(new Set(rows.map((r) => r.id)).size, 95);
  assert(!rows.some((r) => r.title === 'OpenCola'));
  assert(!rows.some((r) => r.title === 'Grilled Dog'));
  for (const row of rows) {
    assert.equal(row.allergen_review_status, 'unknown');
    assert(row.ingredients.length && row.steps.length);
    assert.equal(row.rating_review.independent_user_validation, false);
    assert.equal(row.time_source.release, 'reviewed-expansion-v1');
    assert.equal(row.time_source.elapsed_total_minutes, null);
    assert(row.time_source.source_url.startsWith('https://en.wikibooks.org/'));
    assert(row.title.length <= 50);
    for (const key of ['energy', 'dexterity', 'precision', 'difficulty'])
      assert(Number.isInteger(row[key]) && row[key] >= 1 && row[key] <= 10);
    assert.equal(row.ingredients.length, row.occurrences.length);
    assert.equal(
      new Set(row.occurrences.map((r) => r.ingredient_name)).size,
      row.occurrences.length
    );
    for (const occurrence of row.occurrences) {
      assert.equal(occurrence.ingredient_quantity, null);
      assert.equal(occurrence.ingredient_unit, null);
      assert.equal(occurrence.allergen_review_status, 'unknown');
    }
  }
});
