import assert from 'node:assert/strict';
import { test } from 'node:test';

async function api() {
  try {
    return await import('../src/lib/recipe-demo-variants.ts');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Versioned demo client is not implemented');
    throw error;
  }
}
test('collection GET omits a nullable UUID parameter instead of serializing null as text', async () => {
  const { fetchRecipeDemoVariants } = await api();
  let params;
  const client = {
    rpc(_name, args) {
      params = args;
      return Promise.resolve({ data: [], error: null });
    },
  };
  assert.deepEqual(await fetchRecipeDemoVariants(client), []);
  assert.deepEqual(params, { p_variant_version: '1.0.0' });
});
const id = '91381131-8329-5fcd-a079-122aa64440a4';
const row = () => ({
  recipe_id: id,
  variant_version: '1.0.0',
  source_url: 'https://www.nhlbi.nih.gov/example',
  source_fingerprint: 'a'.repeat(64),
  input_fingerprint: 'b'.repeat(64),
  payload: {
    recipe_id: id,
    demo_version: '1.0.0',
    title: 'Demo',
    ingredients: ['1 tsp salt'],
    steps: ['Mix.'],
    eligible_for_app: false,
    choices: [],
    limitations: ['unvalidated'],
    derived_components: [],
  },
  candidate_scores: {
    energy: 2,
    dexterity: 3,
    precision: null,
    difficulty: null,
  },
  approved_scores: null,
  review_status: 'ai_reviewed',
  eligible_for_app: false,
  label: 'Project demo variant; candidate scores are not validated',
});
test('client reads the explicit version and retains unknown scores as candidate-only data', async () => {
  const { fetchRecipeDemoVariants } = await api();
  let called;
  const client = {
    rpc(name, args, options) {
      called = { name, args, options };
      return Promise.resolve({ data: [row()], error: null });
    },
  };
  const result = await fetchRecipeDemoVariants(client, {
    recipeId: id,
    version: '1.0.0',
  });
  assert.deepEqual(called, {
    name: 'get_recipe_demo_variants',
    args: { p_recipe_id: id, p_variant_version: '1.0.0' },
    options: { get: true },
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].candidateScores.precision, null);
  assert.equal(result[0].candidateScores.difficulty, null);
  assert.equal(result[0].validated, false);
  assert.equal(result[0].eligibleForFiltering, false);
  assert(result[0].label.includes('not validated'));
});
test('invalid IDs/versions are rejected without reading an unfiltered collection', async () => {
  const { fetchRecipeDemoVariants } = await api();
  const client = {
    rpc() {
      assert.fail('Invalid query reached the database');
    },
  };
  await assert.rejects(
    fetchRecipeDemoVariants(client, { recipeId: 'bad' }),
    /invalid/i
  );
  await assert.rejects(
    fetchRecipeDemoVariants(client, { version: 'latest' }),
    /invalid/i
  );
});
test('malformed or accidentally approved responses cannot enter the demo view', async () => {
  const { toRecipeDemoVariant } = await api();
  for (const mutate of [
    (r) => {
      r.eligible_for_app = true;
    },
    (r) => {
      r.approved_scores = { energy: 1 };
    },
    (r) => {
      r.candidate_scores.energy = 0;
    },
    (r) => {
      r.payload.ingredients = [null];
    },
    (r) => {
      r.payload.recipe_id = 'different';
    },
    (r) => {
      r.candidate_scores.difficulty = 3;
    },
  ]) {
    const value = row();
    mutate(value);
    assert.throws(() => toRecipeDemoVariant(value), /invalid|unvalidated/i);
  }
  const value = row();
  const mapped = toRecipeDemoVariant(value);
  mapped.ingredients.push('extra');
  assert.equal(value.payload.ingredients.length, 1);
});
test('connection failures propagate and empty versions remain empty', async () => {
  const { fetchRecipeDemoVariants } = await api();
  assert.deepEqual(
    await fetchRecipeDemoVariants({
      rpc: async () => ({ data: [], error: null }),
    }),
    []
  );
  await assert.rejects(
    fetchRecipeDemoVariants({
      rpc: async () => ({ data: null, error: { message: 'secret details' } }),
    }),
    /Unable to load demo recipes/
  );
});
