import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { createClient } from '@supabase/supabase-js';

const id = '91381131-8329-5fcd-a079-122aa64440a4';
const row = {
  id,
  title: '20-Minute Chicken Creole',
  overview: 'Official source description',
  ingredients: ['12 oz chicken', '1 C tomatoes'],
  steps: ['Cook chicken.', 'Simmer.'],
  prep_hours: 1,
  prep_minutes: 15,
  cook_hours: 0,
  cook_minutes: 20,
  difficulty: null,
  energy: null,
  dexterity: null,
  precision: null,
  chopping: null,
};

async function api() {
  try {
    return await import('../src/lib/recipes.ts');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Recipe data layer is not implemented yet.');
    throw error;
  }
}

// Real Supabase client and HTTP transport; only the external database is replaced.
async function withServer(handler, run) {
  let handlerError;
  const server = createServer((req, res) => {
    try {
      handler(req, res);
    } catch (error) {
      handlerError = error;
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({ message: 'Fixture rejected unexpected request' })
      );
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const client = createClient(
    `http://127.0.0.1:${server.address().port}`,
    'test-public-key',
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    }
  );
  try {
    await run(client);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    assert.ifError(handlerError);
  }
}

test('maps source lists and total prep minutes without inventing unknown ratings', async () => {
  const { toRecipe } = await api();
  const recipe = toRecipe(row);
  assert.equal(recipe.id, id);
  assert.equal(recipe.prepMinutes, 75);
  assert.equal(recipe.cookMinutes, 20);
  assert.equal(recipe.energy, null);
  assert.equal(recipe.chopping, null);
  assert.deepEqual(recipe.ingredients, ['12 oz chicken', '1 cup tomatoes']);
  assert.deepEqual(recipe.steps, ['Cook chicken.', 'Simmer.']);
});

test('nullable database text, lists and time remain safe to display', async () => {
  const { toRecipe } = await api();
  const recipe = toRecipe({
    ...row,
    title: null,
    overview: null,
    ingredients: null,
    steps: null,
    prep_hours: null,
  });
  assert.equal(recipe.title, 'Untitled recipe');
  assert.equal(recipe.overview, '');
  assert.deepEqual(recipe.ingredients, []);
  assert.deepEqual(recipe.steps, []);
  assert.equal(recipe.prepMinutes, null);
});

test('list queries recipes in stable title order and returns UUID records', async () => {
  const { fetchRecipes } = await api();
  await withServer(
    (req, res) => {
      const url = new URL(req.url, 'http://local');
      assert.equal(req.method, 'GET');
      assert.equal(url.pathname, '/rest/v1/rpc/get_recipes');
      assert.equal(url.searchParams.get('order'), 'title.asc,id.asc');
      assert(url.searchParams.get('select').includes('chopping'));
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify([row]));
    },
    async (client) => {
      const recipes = await fetchRecipes(client);
      assert.equal(recipes.length, 1);
      assert.equal(recipes[0].id, id);
      assert.equal(recipes[0].title, '20-Minute Chicken Creole');
    }
  );
});

test('explicit unverified browse uses the catalog instead of preference filtering', async () => {
  const { fetchRecipes } = await api();
  await withServer(
    (req, res) => {
      const url = new URL(req.url, 'http://local');
      assert.equal(url.pathname, '/rest/v1/recipes');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify([row]));
    },
    async (client) => {
      const recipes = await fetchRecipes(client, undefined, 'all');
      assert.equal(recipes[0].energy, null);
      assert.equal(recipes[0].id, id);
    }
  );
});

test('empty recipe table returns an empty list rather than demo records', async () => {
  const { fetchRecipes } = await api();
  await withServer(
    (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end('[]');
    },
    async (client) => assert.deepEqual(await fetchRecipes(client), [])
  );
});

test('detail filters by the exact UUID and returns its real steps', async () => {
  const { fetchRecipe } = await api();
  await withServer(
    (req, res) => {
      const url = new URL(req.url, 'http://local');
      assert.equal(url.searchParams.get('id'), `eq.${id}`);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify([row]));
    },
    async (client) =>
      assert.deepEqual((await fetchRecipe(client, id)).steps, [
        'Cook chicken.',
        'Simmer.',
      ])
  );
});

test('valid but absent UUID returns null for a not-found screen', async () => {
  const { fetchRecipe } = await api();
  await withServer(
    (_req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.end('[]');
    },
    async (client) => assert.equal(await fetchRecipe(client, id), null)
  );
});

test('invalid route ID never issues an unfiltered database request', async () => {
  const { fetchRecipe } = await api();
  await withServer(
    (_req, res) => {
      assert.fail('Invalid IDs must not reach the database.');
      res.end('[]');
    },
    async (client) =>
      assert.equal(await fetchRecipe(client, 'not-a-uuid'), null)
  );
});

test('database errors are reported instead of silently showing empty or fake recipes', async () => {
  const { fetchRecipes } = await api();
  await withServer(
    (_req, res) => {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ code: '42501', message: 'permission denied' }));
    },
    async (client) => assert.rejects(fetchRecipes(client), /load recipes/i)
  );
});

test('cancelled navigation does not return a successful recipe list', async () => {
  const { fetchRecipes } = await api();
  await withServer(
    (_req, res) => res.end('[]'),
    async (client) => {
      const abort = new AbortController();
      abort.abort();
      await assert.rejects(fetchRecipes(client, abort.signal));
    }
  );
});
