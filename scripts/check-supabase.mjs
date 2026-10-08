import { loadEnvFile } from 'node:process';

loadEnvFile('.env.local');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) throw new Error('Missing local Supabase configuration.');

const settings = await fetch(`${url}/auth/v1/settings`, {
  headers: { apikey: key },
  signal: AbortSignal.timeout(15000),
});
const auth = await settings.json();
console.log(
  JSON.stringify({
    check: 'Auth connection',
    status: settings.status,
    emailSignup: auth.external?.email,
    emailAutoconfirm: auth.mailer_autoconfirm,
  })
);
if (!settings.ok) process.exitCode = 1;

for (const table of [
  'user_preferences',
  'user_allergies',
  'fridge_items',
  'allergens',
]) {
  const response = await fetch(`${url}/rest/v1/${table}?select=*&limit=0`, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  console.log(
    JSON.stringify({
      check: table,
      status: response.status,
      code: body.code,
      message: body.message,
      note: response.ok
        ? 'Anonymous read succeeded; review grants/RLS.'
        : undefined,
    })
  );
}
