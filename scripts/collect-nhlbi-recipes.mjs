import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const base =
  'https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes';
const attribution =
  'National Heart, Lung, and Blood Institute; National Institutes of Health; U.S. Department of Health and Human Services.';
const policy =
  'https://www.nhlbi.nih.gov/about/contact/trademark-branding-and-logo';
const decode = (value) =>
  value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#x([\da-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16))
    )
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(
      /&(amp|lt|gt|quot|apos|nbsp|frac14|frac12|frac34|ndash|mdash|rsquo|lsquo|deg);/g,
      (_, n) =>
        ({
          amp: '&',
          lt: '<',
          gt: '>',
          quot: '"',
          apos: "'",
          nbsp: ' ',
          frac14: '¼',
          frac12: '½',
          frac34: '¾',
          ndash: '–',
          mdash: '—',
          rsquo: '’',
          lsquo: '‘',
          deg: '°',
        })[n]
    )
    .replace(/\s+/g, ' ')
    .trim();

async function html(url) {
  assert.equal(new URL(url).hostname, 'www.nhlbi.nih.gov');
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  assert(response.ok, `HTTP ${response.status}: ${url}`);
  return response.text();
}
function idFor(url) {
  const hex = createHash('sha256')
    .update('sensorypalate:nhlbi:' + url)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
function list(block) {
  return [...block.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)]
    .map((m) => decode(m[1]))
    .filter(Boolean);
}
function minutes(text) {
  if (!text) return null;
  if (/^(none|0|0 minutes)$/i.test(text)) return 0;
  if (
    !/^\d+\s*(minutes?|mins?|hours?|hrs?)(\s+\d+\s*(minutes?|mins?))?$/i.test(
      text
    )
  )
    return null;
  const hours = Number(text.match(/(\d+)\s*(?:hours?|hrs?)/i)?.[1] ?? 0);
  const mins = Number(text.match(/(\d+)\s*(?:minutes?|mins?)/i)?.[1] ?? 0);
  return hours * 60 + mins;
}
function extract(page, url) {
  const title = decode(
    [...page.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].at(-1)?.[1] ?? ''
  );
  const ingredientsBlock = page.match(
    /<h2[^>]*>\s*Ingredients\s*<\/h2>([\s\S]*?)<h2[^>]*>\s*Directions\s*<\/h2>/i
  )?.[1];
  const directions = page.match(
    /<h2[^>]*>\s*Directions\s*<\/h2>[\s\S]*?<ol\b[^>]*>([\s\S]*?)<\/ol>/i
  )?.[1];
  assert(
    title && ingredientsBlock && directions,
    `Incomplete recipe markup: ${url}`
  );
  const ingredients = list(ingredientsBlock);
  const steps = list(directions);
  assert(ingredients.length && steps.length, `Empty recipe: ${url}`);
  const facts = Object.fromEntries(
    [
      ...page.matchAll(
        /<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi
      ),
    ].map((m) => [decode(m[1]), decode(m[2])])
  );
  const prep = minutes(facts['Prep Time']);
  const cook = minutes(facts['Cook Time']);
  const prefix = page.slice(
    Math.max(0, page.indexOf('Recipe Source:') - 1500),
    page.indexOf('Recipe Source:')
  );
  const overview =
    [...prefix.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => decode(m[1]))
      .filter(Boolean)
      .at(-1) ?? `Recipe published by NHLBI: ${title}.`;
  const sourceBook = decode(
    page.match(/Recipe Source:\s*([\s\S]*?)<\/p>/i)?.[1] ?? ''
  );
  const rawSource = {
    title,
    overview,
    ingredients,
    steps,
    prep_time: facts['Prep Time'] ?? null,
    cook_time: facts['Cook Time'] ?? null,
    yields: facts.Yields ?? null,
    serving_size: facts['Serving Size'] ?? null,
    nutrition: Object.fromEntries(
      Object.entries(facts).filter(
        ([key]) =>
          !['Prep Time', 'Cook Time', 'Yields', 'Serving Size'].includes(key)
      )
    ),
  };
  // No unsupported disability scores or allergen-free claims are generated.
  // Nullable scores are reserved for a reviewed team annotation rubric.
  const total = prep !== null && cook !== null ? prep + cook : null;
  return {
    id: idFor(url),
    title,
    overview,
    ingredients,
    steps,
    prep_hours: prep === null ? null : Math.floor(prep / 60),
    prep_minutes: prep === null ? null : prep % 60,
    cook_hours: cook === null ? null : Math.floor(cook / 60),
    cook_minutes: cook === null ? null : cook % 60,
    hours: total === null ? null : Math.floor(total / 60),
    minutes: total === null ? null : total % 60,
    difficulty: null,
    energy: null,
    dexterity: null,
    precision: null,
    chopping: null,
    source_url: url,
    source_org: attribution,
    source_book: sourceBook,
    retrieved_at: new Date().toISOString(),
    source_raw: rawSource,
    annotation_status: 'unreviewed',
    allergens: null,
    timing_note:
      'Source prep/cook values preserved; total is their sum and may omit chilling, marinating, or other waiting time. Read all steps.',
    reuse_policy_url: policy,
  };
}

const urls = new Set();
for (let page = 0; page < 3; page++) {
  const content = await html(`${base}?page=${page}`);
  for (const match of content.matchAll(
    /href="([^"?#]*\/healthy-eating-recipes\/[^"?#]+)"/gi
  )) {
    const url = new URL(decode(match[1]), base).href;
    if (new URL(url).hostname === 'www.nhlbi.nih.gov') urls.add(url);
  }
}
assert(
  urls.size >= 25,
  `Expected 25+ official recipe links; found ${urls.size}`
);
const records = [];
for (const url of [...urls].slice(0, 25)) {
  const recipe = extract(await html(url), url);
  records.push(recipe);
  console.log(`Collected ${records.length}/25: ${recipe.title}`);
  await new Promise((resolve) => setTimeout(resolve, 150));
}
assert.equal(records.length, 25);
assert.equal(new Set(records.map((r) => r.id)).size, 25);
assert.equal(
  new Set(records.map((r) => r.title)).size,
  25,
  'Recipe titles must be unique.'
);
await mkdir('data/recipes', { recursive: true });
await writeFile(
  'data/recipes/nhlbi-recipes.json',
  JSON.stringify(records, null, 2) + '\n'
);
console.log(
  'Created data/recipes/nhlbi-recipes.json (25 verified source pages; raw source wording retained).'
);
