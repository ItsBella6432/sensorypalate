export type Capacity = {
  energyLevel: number;
  dexterity: number;
  precisionTolerance: number;
  allergies: readonly string[];
};
export type Rankable = {
  id: string;
  title: string;
  energy: number | null;
  dexterity: number | null;
  precision: number | null;
  allergy_free?: boolean | null;
  ingredients?: readonly string[];
  steps?: readonly string[];
};
const valid = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 10;
/** Called only on server-filtered results: allergy_free means annotation coverage, not universal safety. */
export function preferenceBurden(
  recipe: Rankable,
  prefs: Capacity
): number | null {
  const scores = [recipe.energy, recipe.dexterity, recipe.precision];
  const limits = [prefs.energyLevel, prefs.dexterity, prefs.precisionTolerance];
  if (!limits.every(valid))
    throw new Error('Preferences must be integers from 1 to 10.');
  if (recipe.ingredients?.length === 0 || recipe.steps?.length === 0)
    return null;
  if (!scores.every(valid) || scores.some((score, i) => score! > limits[i]))
    return null;
  if (prefs.allergies.length && recipe.allergy_free !== true) return null;
  return (
    scores.reduce<number>((sum, score, i) => sum + score! / limits[i], 0) / 3
  );
}
export function rankRecipes<T extends Rankable>(
  recipes: readonly T[],
  prefs: Capacity
): T[] {
  return recipes
    .map((recipe) => ({ recipe, burden: preferenceBurden(recipe, prefs) }))
    .filter(
      (item): item is { recipe: T; burden: number } => item.burden !== null
    )
    .sort(
      (a, b) =>
        a.burden - b.burden ||
        a.recipe.title.localeCompare(b.recipe.title) ||
        a.recipe.id.localeCompare(b.recipe.id)
    )
    .map((item) => item.recipe);
}
