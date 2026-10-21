import { loadEnvFile } from 'node:process';
loadEnvFile('.env.local');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const headers = { apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
for (const path of ['/rest/v1/recipes?select=*&limit=1', '/rest/v1/']) {
  const response = await fetch(url + path, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  console.log(
    JSON.stringify(
      path.endsWith('/')
        ? { status: response.status, recipeSchema: data.definitions?.recipes }
        : {
            status: response.status,
            columns:
              Array.isArray(data) && data.length
                ? Object.keys(data[0])
                : undefined,
            types:
              Array.isArray(data) && data.length
                ? Object.fromEntries(
                    Object.entries(data[0]).map(([k, v]) => [
                      k,
                      Array.isArray(v)
                        ? 'array'
                        : v === null
                          ? 'null'
                          : typeof v,
                    ])
                  )
                : undefined,
            code: data.code,
            message: data.message,
          },
      null,
      2
    )
  );
}
