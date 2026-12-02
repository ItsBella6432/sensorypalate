import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const here = pathToFileURL(
  resolve(process.argv[2] ?? '../recipe-expansion') + '/'
);
const { recipes } = JSON.parse(
  await readFile(new URL('wikibooks-cleaned.json', here), 'utf8')
);
const out = new URL('time-source-checks.json', here);
let checks = [];
try {
  checks = JSON.parse(await readFile(out, 'utf8')).checks;
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
}
const done = new Set(
  checks
    .filter((c) => c.status === 'fetched' || c.status === 'missing')
    .map((c) => c.source_id)
);
const pending = recipes.filter((r) => !done.has(r.id));
const titleOf = (r) =>
  decodeURIComponent(
    new URL(r.source_url).pathname.slice('/wiki/'.length)
  ).replaceAll('_', ' ');
for (let i = 0; i < pending.length; i += 40) {
  const batch = pending.slice(i, i + 40);
  const api = new URL('https://en.wikibooks.org/w/api.php');
  api.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    formatversion: '2',
    redirects: '1',
    maxlag: '5',
    prop: 'revisions',
    rvprop: 'ids|timestamp|content',
    rvslots: 'main',
    titles: batch.map(titleOf).join('|'),
  });
  let response;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(api, {
        signal: AbortSignal.timeout(25000),
        headers: {
          'User-Agent':
            'SensoryPalateRecipeTimeCheck/1.0 (course project; source attribution retained)',
        },
      });
      if (res.status === 429) {
        const seconds = Math.min(
          60,
          Math.max(15, Number(res.headers.get('retry-after')) || 60)
        );
        console.log(`Rate limited; pausing ${seconds}s before retrying batch.`);
        await pause(seconds * 1000);
        if (attempt === 2)
          throw new Error(
            'Rate limit persisted; resume later using the existing cache.'
          );
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      response = await res.json();
      if (response.error) throw new Error(JSON.stringify(response.error));
      break;
    } catch (error) {
      if (/Rate limit persisted/.test(String(error))) throw error;
      if (attempt === 2) response = { failure: String(error) };
      else await pause(1200);
    }
  }
  const normalizations = new Map(
    [
      ...(response.query?.normalized ?? []),
      ...(response.query?.redirects ?? []),
    ].map((n) => [n.from, n.to])
  );
  for (const recipe of batch) {
    let title = titleOf(recipe);
    const seen = new Set();
    while (normalizations.has(title) && !seen.has(title)) {
      seen.add(title);
      title = normalizations.get(title);
    }
    const page = response.query?.pages?.find((p) => p.title === title);
    const revision = page?.revisions?.[0];
    const text = revision?.slots?.main?.content ?? null;
    const time =
      text
        ?.match(
          /\|\s*time\s*=\s*([\s\S]*?)(?=\|\s*[a-z_]+\s*=|\n\s*\}\})/i
        )?.[1]
        ?.trim() ?? null;
    checks = checks.filter((c) => c.source_id !== recipe.id);
    checks.push({
      source_id: recipe.id,
      source_url: recipe.source_url,
      fetched_at: new Date().toISOString(),
      status: text !== null ? 'fetched' : page?.missing ? 'missing' : 'failed',
      revision_id: revision?.revid ?? null,
      revision_timestamp: revision?.timestamp ?? null,
      live_time_text: time,
      wikitext: text,
      error: response.failure ?? null,
    });
  }
  await writeFile(out, JSON.stringify({ checks }, null, 2) + '\n');
  if (i % 400 === 0 || i + 40 >= pending.length)
    console.log(
      `Source checks: ${Math.min(i + 40, pending.length)}/${pending.length}`
    );
  await pause(2500);
}
console.log(
  JSON.stringify(
    Object.fromEntries(
      ['fetched', 'missing', 'failed'].map((s) => [
        s,
        checks.filter((c) => c.status === s).length,
      ])
    )
  )
);
