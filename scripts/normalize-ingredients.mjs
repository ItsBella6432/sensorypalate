import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const fractions = {
  '¼': 1 / 4,
  '½': 1 / 2,
  '¾': 3 / 4,
  '⅛': 1 / 8,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅜': 3 / 8,
  '⅝': 5 / 8,
  '⅞': 7 / 8,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
};
const quantityPattern =
  /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?[¼½¾⅛⅓⅔⅜⅝⅞⅙⅚]?|[¼½¾⅛⅓⅔⅜⅝⅞⅙⅚])(?=\s|$)/;
const units = {
  C: 'cup',
  cup: 'cup',
  cups: 'cup',
  Tbsp: 'tbsp',
  tbsp: 'tbsp',
  tsp: 'tsp',
  oz: 'oz',
  lb: 'lb',
  lbs: 'lb',
  clove: 'clove',
  cloves: 'clove',
  can: 'can',
  cans: 'can',
  bag: 'bag',
  bags: 'bag',
  box: 'box',
  boxes: 'box',
  carton: 'carton',
  fillet: 'fillet',
  fillets: 'fillet',
  stalk: 'stalk',
  stalks: 'stalk',
  drop: 'drop',
  drops: 'drop',
  piece: 'piece',
  pieces: 'piece',
};
// Conservative, explicit aliases only. Different ingredient forms stay distinct.
const aliases = new Map(
  [
    ['garlic', ['garlic', 'fresh garlic']],
    ['garlic-powder', ['garlic powder']],
    [
      'green-onion',
      [
        'green onion',
        'green onions',
        'scallions',
        'chopped green onion',
        'sliced green onion',
      ],
    ],
    ['salt', ['salt']],
    ['black-pepper', ['black pepper', 'ground black pepper']],
    ['white-pepper', ['white pepper', 'ground white pepper']],
    ['onion-powder', ['onion powder']],
    ['lemon-juice', ['lemon juice']],
    ['lime-juice', ['lime juice']],
    ['water', ['water', 'cold water', 'ice water']],
    ['olive-oil', ['olive oil']],
    ['extra-virgin-olive-oil', ['extra virgin olive oil']],
    ['vegetable-oil', ['vegetable oil']],
    ['butter', ['butter']],
    ['cornstarch', ['cornstarch']],
    ['brown-sugar', ['brown sugar']],
    ['sugar', ['sugar']],
    ['cooking-spray', ['cooking spray', 'nonstick cooking spray']],
    ['parsley', ['parsley', 'fresh parsley', 'chopped parsley']],
    ['dried-parsley', ['dried parsley']],
    ['basil', ['fresh basil']],
    ['dried-basil', ['dried basil']],
    ['oregano', ['oregano']],
    ['dried-oregano', ['dried oregano']],
    ['celery', ['celery', 'chopped celery']],
    ['walnut', ['walnuts']],
    ['pecan', ['pecans']],
    ['pine-nut', ['pine nuts']],
    ['raisin', ['raisins']],
    ['golden-raisin', ['golden seedless raisins']],
    ['dark-raisin', ['dark raisins']],
    ['low-sodium-chicken-broth', ['low-sodium chicken broth']],
    [
      'red-pepper-flakes',
      ['red pepper flakes', 'hot pepper flakes', 'crushed red pepper'],
    ],
    ['cinnamon', ['ground cinnamon']],
    ['pumpkin-pie-spice', ['pumpkin pie spice']],
    ['dill-weed', ['dill weed', 'dried dill']],
    ['celery-seed', ['celery seed']],
    ['dry-mustard', ['dry mustard']],
    ['cider-vinegar', ['cider vinegar']],
    ['balsamic-vinegar', ['balsamic vinegar']],
    ['lite-soy-sauce', ['lite soy sauce']],
    ['reduced-fat-mayonnaise', ['reduced-fat mayonnaise']],
    ['fat-free-sour-cream', ['fat-free sour cream']],
    ['boneless-skinless-chicken-breast', ['boneless, skinless chicken breast']],
    ['boneless-skinless-chicken', ['boneless, skinless chicken']],
    ['canned-whole-peeled-tomato', ['canned whole peeled tomatoes']],
    ['chili-sauce', ['chili sauce']],
    ['green-bell-pepper', ['green bell pepper']],
    ['red-bell-pepper', ['red bell pepper']],
    ['onion', ['onion', 'chopped onions']],
    ['red-onion', ['red onion']],
    ['white-onion', ['white onion']],
    ['yellow-onion', ['yellow onion']],
    ['salmon', ['salmon']],
    ['salmon-fillet', ['salmon fillet']],
    ['nonfat-plain-yogurt', ['nonfat plain yogurt']],
    ['tart-apple', ['tart apples']],
    ['apple', ['apples']],
    ['granny-smith-apple', ['Granny Smith apple']],
    ['vanilla', ['vanilla']],
    ['egg', ['egg']],
    ['all-purpose-flour', ['sifted all-purpose flour']],
    ['baking-soda', ['baking soda']],
    ['shiitake-mushroom-cap', ['shiitake mushroom caps']],
    ['fresh-ginger', ['fresh ginger']],
    ['sesame-oil', ['sesame oil']],
    ['asparagus', ['asparagus spears']],
    ['lemon', ['fresh lemon']],
    ['mixed-lettuce-greens', ['mixed lettuce greens']],
    ['dried-cranberry', ['dried cranberries']],
    ['unsalted-sunflower-seed', ['unsalted sunflower seeds']],
    [
      'low-fat-raspberry-vinaigrette',
      ['low-fat raspberry vinaigrette dressing'],
    ],
    ['leaf-spinach', ['leaf spinach']],
    ['nutmeg', ['ground nutmeg']],
    ['fish-fillet', ['fish fillets']],
    ['hot-sauce', ['hot sauce']],
    ['potato', ['potatoes']],
    ['new-potato', ['new potatoes']],
    ['allspice', ['allspice']],
    ['dijon-mustard', ['Dijon mustard']],
    ['tilapia-fillet', ['tilapia fillets']],
    ['tomato', ['tomato', 'tomatoes']],
    ['cherry-tomato', ['cherry tomatoes']],
    ['thyme', ['thyme']],
    ['pitted-black-olive', ['pitted black olives']],
    ['leek', ['leeks']],
    ['carrot', ['carrots']],
    ['cod-fillet', ['cod fillets']],
    ['dried-pink-bean', ['dried pink beans']],
    ['plantain', ['plantains']],
    ['white-button-mushroom', ['white button mushrooms']],
    ['pearl-onion', ['pearl onions']],
    ['green-chili', ['green chilies']],
    ['no-salt-added-tomato-sauce', ['no-salt-added tomato sauce']],
    ['cumin', ['ground cumin']],
    ['bay-leaf', ['bay leaves']],
    ['cilantro', ['fresh cilantro']],
    ['caper', ['capers']],
    ['green-olive', ['green olives']],
    ['whole-wheat-fusilli', ['whole-wheat fusilli pasta']],
    ['zucchini', ['zucchini']],
    ['low-sodium-chickpea', ['low-sodium chickpeas']],
    ['parmesan-cheese', ['shredded parmesan cheese']],
    ['couscous', ['couscous']],
    ['frozen-winter-squash-puree', ['frozen pureed winter squash']],
    ['fat-free-evaporated-milk', ['fat-free evaporated milk']],
    ['green-bean', ['fresh green beans', 'green beans']],
    ['shrimp', ['shrimp']],
    ['cabbage', ['cabbage']],
    ['jicama', ['jicama']],
    ['red-leaf-lettuce', ['red leaf lettuce']],
    ['dry-roasted-peanut', ['dry roasted peanuts']],
    ['low-fat-cottage-cheese', ['low-fat cottage cheese']],
    ['low-fat-milk', ['low-fat milk']],
    ['green-seedless-grape', ['green seedless grapes']],
    ['red-seedless-grape', ['red seedless grapes']],
    ['tuna-steak', ['tuna steak']],
  ].flatMap(([id, names]) => names.map((name) => [name.toLowerCase(), id]))
);

function numberFrom(text) {
  const last = text.at(-1);
  if (last in fractions)
    return Number(text.slice(0, -1) || 0) + fractions[last];
  if (text.includes('/')) {
    const parts = text.split(/\s+/);
    const fraction = parts.pop().split('/').map(Number);
    return Number(parts[0] ?? 0) + fraction[0] / fraction[1];
  }
  return Number(text);
}

export function normalizeIngredient(original_text) {
  assert.equal(typeof original_text, 'string');
  let text = original_text.trim();
  const sectionMatch = text.match(/^For ([^:]+):\s*/i);
  const section = sectionMatch?.[1].toLowerCase() ?? null;
  if (sectionMatch) text = text.slice(sectionMatch[0].length);
  const kind = /\b(skewers?|toothpicks?)\b/i.test(text)
    ? 'equipment'
    : 'ingredient';
  const amount = kind === 'ingredient' ? text.match(quantityPattern) : null;
  const quantity = amount ? numberFrom(amount[1]) : null;
  if (amount) text = text.slice(amount[0].length).trim();
  const token = text.match(/^(\S+)\s+/)?.[1];
  const unit = amount && token in units ? units[token] : null;
  if (unit) text = text.slice(token.length).trim();
  const outsideNotes = text
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const nameParts = [];
  for (const [index, part] of outsideNotes.split(',').entries()) {
    if (
      index > 0 &&
      /^(cut|chopped|rinsed|peeled|cored|seeded|dried|drained|finely|thinly|coarsely|sliced|minced|mashed|crushed|shredded|julienned|diced|halved|quartered|beaten|boiled|roasted|trimmed|cubed|crumbled|split|to taste)\b/i.test(
        part.trim()
      )
    )
      break;
    nameParts.push(part.trim());
  }
  const name_as_written = nameParts
    .join(', ')
    .replace(/\s+to taste$/i, '')
    .trim();
  const alternative =
    /\bor\b|\beach\b|\bsuch as\b/i.test(text) ||
    /\band\b/i.test(name_as_written);
  const lookup = name_as_written
    .replace(/^(medium|large|small)\s+/i, '')
    .toLowerCase();
  const canonical_id =
    kind === 'ingredient' && !alternative
      ? (aliases.get(lookup) ?? null)
      : null;
  const preparation = [
    ...new Set(
      (
        outsideNotes.match(
          /\b(minced|chopped|mashed|crushed|peeled|sliced|rinsed|dried|shredded|julienned|diced|drained|halved|quartered|beaten|boiled|frozen|roasted|ground|trimmed|seeded|cubed)\b/gi
        ) ?? []
      ).map((s) => s.toLowerCase())
    ),
  ];
  const warnings = [];
  if (alternative) warnings.push('alternative_or_compound');
  if (kind === 'ingredient' && !canonical_id)
    warnings.push('canonical_name_needs_review');
  if (quantity === null && kind === 'ingredient')
    warnings.push('quantity_unspecified');
  if (quantity !== null && unit === null) warnings.push('unit_unspecified');
  return {
    original_text,
    kind,
    section,
    canonical_id,
    name_as_written,
    quantity,
    quantity_text: amount?.[1] ?? null,
    unit,
    preparation,
    notes: text,
    warnings,
    review_status: 'unreviewed',
  };
}

export function normalizeRecipes(recipes) {
  return recipes.flatMap((recipe) =>
    recipe.ingredients.map((text, index) => ({
      id: `${recipe.id}:${index + 1}`,
      recipe_id: recipe.id,
      line_index: index,
      source_url: recipe.source_url,
      ...normalizeIngredient(text),
    }))
  );
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const recipes = JSON.parse(
    await readFile(
      new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
      'utf8'
    )
  );
  const items = normalizeRecipes(recipes);
  const output = {
    schema_version: 1,
    review_status: 'unreviewed',
    purpose:
      'Local review draft only. No substitutions, quantity conversions, allergy claims, or cloud import.',
    items,
  };
  await writeFile(
    new URL(
      '../data/recipes/nhlbi-ingredients.normalized.json',
      import.meta.url
    ),
    JSON.stringify(output, null, 2) + '\n'
  );
  console.log(
    JSON.stringify({
      recipes: recipes.length,
      lines: items.length,
      ruleMapped: items.filter((i) => i.canonical_id).length,
      unresolved: items.filter(
        (i) => i.kind === 'ingredient' && !i.canonical_id
      ).length,
      equipment: items.filter((i) => i.kind === 'equipment').length,
    })
  );
}
