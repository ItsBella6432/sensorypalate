import { parseIngredientAmount } from './ingredient-format.ts';

/**
 * Fridge names are free text and recipe lines include amounts and prep.
 * Salt, pepper, water, oil, and cooking spray are ignored by the missing-ingredient allowance.
 */

export type FridgeName = { name: string };

export type IngredientMatch = {
  line: string;
  label: string;
  staple: boolean;
};

export type IngredientCoverage = {
  matched: IngredientMatch[];
  missing: IngredientMatch[];
};

const FILLER = new Set([
  'fresh',
  'dried',
  'dry',
  'chopped',
  'diced',
  'minced',
  'sliced',
  'ground',
  'large',
  'small',
  'medium',
  'optional',
  'boneless',
  'skinless',
  'whole',
  'peeled',
  'canned',
  'frozen',
  'cooked',
  'raw',
  'unsalted',
  'salted',
  'extra',
  'virgin',
  'thin',
  'thick',
  'finely',
  'roughly',
  'packed',
  'taste',
  'into',
  'strip',
  'piece',
  'cut',
  'for',
  'with',
  'without',
  'of',
  'jar',
  'bottle',
  'package',
  'and',
  'or',
  'the',
  'plus',
  'more',
  'about',
  'low',
  'sodium',
  'reduced',
  'nonfat',
  'look',
  'lowest',
  'version',
]);

const STAPLES = new Set([
  'salt',
  'kosher salt',
  'sea salt',
  'table salt',
  'pepper',
  'black pepper',
  'white pepper',
  'ground black pepper',
  'ground white pepper',
  'water',
  'ice water',
  'cold water',
  'oil',
  'olive oil',
  'extra virgin olive oil',
  'vegetable oil',
  'canola oil',
  'cooking spray',
  'nonstick cooking spray',
  'nonstick spray',
]);

const WORD_ALIASES: Record<string, string> = {
  scallion: 'scallion',
  coriander: 'cilantro',
  garbanzo: 'chickpea',
  aubergine: 'eggplant',
  chile: 'chili',
  chilli: 'chili',
};

function singularize(word: string): string {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('oes')) return word.slice(0, -2);
  if (word.length > 4 && /(?:sh|ch|x|z|s)es$/.test(word))
    return word.slice(0, -2);
  if (
    word.length > 3 &&
    word.endsWith('s') &&
    !word.endsWith('ss') &&
    !word.endsWith('us') &&
    !word.endsWith('is')
  )
    return word.slice(0, -1);
  return word;
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/green onions?/g, 'scallion')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => WORD_ALIASES[singularize(word)] ?? singularize(word));
}

function foodWords(text: string): string[] {
  return tokens(text).filter((word) => word.length > 1 && !FILLER.has(word));
}

function covers(haystack: readonly string[], needle: readonly string[]): boolean {
  if (!needle.length) return false;
  const bag = new Map<string, number>();
  for (const word of haystack) bag.set(word, (bag.get(word) ?? 0) + 1);
  return needle.every((word) => {
    const count = bag.get(word) ?? 0;
    if (!count) return false;
    bag.set(word, count - 1);
    return true;
  });
}

function wordsMatch(left: readonly string[], right: readonly string[]): boolean {
  return covers(left, right) || covers(right, left);
}

function labelFrom(line: string, words: readonly string[]): string {
  const parsed = parseIngredientAmount(line);
  const clause = (parsed.remainder || line).split(/[,(]/)[0] ?? '';
  const clauseWords = foodWords(clause);
  const chosen = clauseWords.length ? clauseWords : words;
  return chosen.join(' ');
}

function lineMatch(line: string): IngredientMatch | null {
  const parsed = parseIngredientAmount(line);
  const words = foodWords(parsed.remainder || '');
  if (!words.length) return null;
  return {
    line,
    label: labelFrom(line, words),
    staple: STAPLES.has(words.join(' ')),
  };
}

export function matchRecipeToFridge(
  ingredients: readonly string[],
  fridge: readonly FridgeName[]
): IngredientCoverage {
  const fridgeWords = fridge
    .map((item) => foodWords(item.name))
    .filter((words) => words.length > 0);
  const lines = ingredients
    .map(lineMatch)
    .filter((item): item is IngredientMatch => item !== null);
  const matched: IngredientMatch[] = [];
  const missing: IngredientMatch[] = [];
  for (const line of lines) {
    const words = foodWords(parseIngredientAmount(line.line).remainder || '');
    const hit = fridgeWords.some((have) => wordsMatch(words, have));
    (hit ? matched : missing).push(line);
  }
  return { matched, missing };
}

/** Ingredients the allowance counts. Staples such as salt and water are left out. */
export function requiredIngredients(coverage: IngredientCoverage): {
  matched: IngredientMatch[];
  missing: IngredientMatch[];
} {
  return {
    matched: coverage.matched.filter((item) => !item.staple),
    missing: coverage.missing.filter((item) => !item.staple),
  };
}

/**
 * How many counted ingredients may be missing at this percent.
 * The share is rounded up, so one gap still fits a short recipe above 0%.
 */
export function missingAllowance(ingredientCount: number, percent: number): number {
  if (ingredientCount <= 0) return 0;
  const share = Math.min(100, Math.max(0, percent)) / 100;
  return Math.ceil(ingredientCount * share);
}

export function withinMissingThreshold(
  coverage: IngredientCoverage,
  percent: number
): boolean {
  const required = requiredIngredients(coverage);
  const total = required.matched.length + required.missing.length;
  return required.missing.length <= missingAllowance(total, percent);
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

export function missingIngredientLabel(coverage: IngredientCoverage): string {
  const names = requiredIngredients(coverage).missing.map((item) => item.label);
  if (!names.length) return '';
  const shown = names.slice(0, 3);
  const extra = names.length - shown.length;
  const list =
    extra > 0 ? `${shown.join(', ')}, and ${extra} more` : joinNames(shown);
  return names.length === 1
    ? `Missing 1 ingredient: ${list}`
    : `Missing ${names.length} ingredients: ${list}`;
}
