/** Lossless display projection: no mass/volume conversions or ingredient substitutions. */
const fractions: Record<string, number> = {
  '¼': 0.25,
  '½': 0.5,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
  '⅙': 1 / 6,
  '⅚': 5 / 6,
};
const units: Record<string, string> = {
  c: 'cup',
  cups: 'cup',
  cup: 'cup',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tbsp: 'tbsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  tsp: 'tsp',
  ounces: 'oz',
  ounce: 'oz',
  oz: 'oz',
  pounds: 'lb',
  pound: 'lb',
  lbs: 'lb',
  lb: 'lb',
  grams: 'g',
  gram: 'g',
  g: 'g',
  kilograms: 'kg',
  kg: 'kg',
  milliliters: 'ml',
  ml: 'ml',
  liters: 'l',
  l: 'l',
  cloves: 'clove',
  clove: 'clove',
  cans: 'can',
  can: 'can',
  bags: 'bag',
  bag: 'bag',
  boxes: 'box',
  box: 'box',
  cartons: 'carton',
  carton: 'carton',
  stalks: 'stalk',
  stalk: 'stalk',
  fillets: 'fillet',
  fillet: 'fillet',
  drops: 'drop',
  drop: 'drop',
};
// Display-only plurals. Abbreviations (tbsp, tsp, oz, lb, g, kg, ml, l) do not change.
const plurals: Record<string, string> = {
  cup: 'cups',
  clove: 'cloves',
  can: 'cans',
  bag: 'bags',
  box: 'boxes',
  carton: 'cartons',
  stalk: 'stalks',
  fillet: 'fillets',
  drop: 'drops',
};
const atom =
  '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+\\s*[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚]|\\d+(?:\\.\\d+)?|[¼½¾⅓⅔⅛⅜⅝⅞⅙⅚])';
const prefix = new RegExp(`^(${atom})(?:\\s*[–—-]\\s*(${atom}))?(?=\\s|$)`);
export type IngredientAmount = {
  originalText: string;
  quantity: number | null;
  maximum: number | null;
  unit: string | null;
  remainder: string;
  displayText: string;
};
function number(text: string): number | null {
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  // Improper slash fractions can be ingredient ratios, e.g. 80/20 ground beef.
  if (fraction && Number(fraction[2]) >= Number(fraction[3])) return null;
  const glyph = text.slice(-1);
  const result = fraction
    ? Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3])
    : glyph in fractions
      ? Number(text.slice(0, -1) || 0) + fractions[glyph]
      : Number(text);
  return Number.isFinite(result) && result > 0 ? result : null;
}
export function formatQuantity(value: number): string {
  for (const denominator of [1, 2, 3, 4, 6, 8, 12, 16]) {
    const numerator = Math.round(value * denominator);
    if (Math.abs(numerator / denominator - value) < 1e-9) {
      const whole = Math.floor(numerator / denominator),
        rest = numerator % denominator;
      return rest
        ? `${whole ? `${whole} ` : ''}${rest}/${denominator}`
        : String(whole);
    }
  }
  return String(value);
}
export function parseIngredientAmount(originalText: string): IngredientAmount {
  const fallback = {
    originalText,
    quantity: null,
    maximum: null,
    unit: null,
    remainder: originalText,
    displayText: originalText,
  };
  const text = originalText.trim(),
    match = text.match(prefix);
  const section = text.match(/^(For [^:]+:\s*)(.+)$/i);
  if (section) {
    const parsed = parseIngredientAmount(section[2]);
    return {
      ...parsed,
      originalText,
      displayText: section[1] + parsed.displayText,
    };
  }
  if (!match) return fallback;
  const quantity = number(match[1]),
    maximum = match[2] ? number(match[2]) : null;
  if (
    quantity === null ||
    (match[2] && (maximum === null || maximum < quantity))
  )
    return fallback;
  let remainder = text.slice(match[0].length).trim();
  const token = remainder.match(/^(\S+)(?:\s+|$)/);
  const unit = token ? (units[token[1].toLowerCase()] ?? null) : null;
  if (unit && token) remainder = remainder.slice(token[0].length);
  // Preserve size adjectives, packages, preparation and complete alternative clauses.
  const displayUnit =
    unit && (maximum ?? quantity) > 1 ? (plurals[unit] ?? unit) : unit;
  const displayText = [
    formatQuantity(quantity) +
      (maximum === null ? '' : `–${formatQuantity(maximum)}`),
    displayUnit,
    remainder,
  ]
    .filter(Boolean)
    .join(' ');
  return { originalText, quantity, maximum, unit, remainder, displayText };
}
