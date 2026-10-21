import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { test } from 'node:test';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createClient } from '@supabase/supabase-js';

async function api() {
  try {
    return await import('../src/lib/anonymous-session.ts');
  } catch (error) {
    if (error.code === 'ERR_MODULE_NOT_FOUND')
      assert.fail('Shared anonymous-session initializer is missing.');
    throw error;
  }
}
async function server(run, denied = false) {
  let calls = 0;
  const user = {
    id: '00000000-0000-0000-0000-000000000001',
    aud: 'authenticated',
    role: 'authenticated',
    is_anonymous: true,
    app_metadata: { provider: 'anonymous', providers: [] },
    user_metadata: {},
    created_at: '2026-10-20T00:00:00Z',
  };
  const jwt = [
    'e30',
    Buffer.from(
      JSON.stringify({
        sub: user.id,
        exp: Math.floor(Date.now() / 1000) + 3600,
        role: 'authenticated',
      })
    ).toString('base64url'),
    'sig',
  ].join('.');
  const http = createServer((req, res) => {
    calls++;
    assert.equal(req.url, '/auth/v1/signup');
    assert.equal(req.method, 'POST');
    res.setHeader('Content-Type', 'application/json');
    if (denied) {
      res.statusCode = 422;
      res.end(
        JSON.stringify({
          code: 'anonymous_provider_disabled',
          msg: 'Anonymous sign-ins are disabled',
        })
      );
    } else
      res.end(
        JSON.stringify({
          access_token: jwt,
          refresh_token: 'fixture-refresh',
          token_type: 'bearer',
          expires_in: 3600,
          user,
        })
      );
  });
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const client = createClient(
    `http://127.0.0.1:${http.address().port}`,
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
    await run(client, () => calls);
  } finally {
    await new Promise((resolve) => http.close(resolve));
  }
}
test('concurrent app and fridge initialization create only one shared guest session', async () => {
  const { ensureAnonymousSession } = await api();
  await server(async (client, calls) => {
    const [a, b] = await Promise.all([
      ensureAnonymousSession(client),
      ensureAnonymousSession(client),
    ]);
    assert.equal(a.user.id, '00000000-0000-0000-0000-000000000001');
    assert.equal(a.user.id, b.user.id);
    assert.equal(calls(), 1);
    const restored = await ensureAnonymousSession(client);
    assert.equal(restored.user.id, a.user.id);
    assert.equal(calls(), 1);
  });
});
test('disabled anonymous authentication is an error, not a fabricated session', async () => {
  const { ensureAnonymousSession } = await api();
  await server(
    async (client) =>
      assert.rejects(ensureAnonymousSession(client), /disabled/i),
    true
  );
});
