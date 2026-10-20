import {
  type Allergy,
  type RecipeFilter,
  type RecipePreferenceTags,
  type UserPreferences,
} from './types';

export function toRecipeFilter(preferences: UserPreferences): RecipeFilter {
  return {
    maxEnergyRequired: preferences.energyLevel,
    maxDexterityRequired: preferences.dexterity,
    maxPrecisionRequired: preferences.precisionTolerance,
    excludeAllergens: [...preferences.allergies],
  };
}

function isAtOrBelow(
  required: number | undefined,
  maxAllowed: number
): boolean {
  if (required == null) {
    return true;
  }

  return required <= maxAllowed;
}

function hasBlockedAllergen(
  recipeAllergens: Allergy[] | undefined,
  excluded: Allergy[]
): boolean {
  if (!recipeAllergens?.length || !excluded.length) {
    return false;
  }

  return recipeAllergens.some((allergen) => excluded.includes(allergen));
}

export function recipeMatchesPreferences(
  recipe: RecipePreferenceTags,
  preferences: UserPreferences | null
): boolean {
  if (!preferences) {
    return true;
  }

  const filter = toRecipeFilter(preferences);

  return (
    isAtOrBelow(recipe.energyRequired, filter.maxEnergyRequired) &&
    isAtOrBelow(recipe.dexterityRequired, filter.maxDexterityRequired) &&
    isAtOrBelow(recipe.precisionRequired, filter.maxPrecisionRequired) &&
    !hasBlockedAllergen(recipe.allergens, filter.excludeAllergens)
  );
}

export function formatPreferencesSummary(
  preferences: UserPreferences
): string {
  const allergies =
    preferences.allergies.length > 0
      ? preferences.allergies.join(', ')
      : 'None';

  return `Energy ${preferences.energyLevel}/10 · Dexterity ${preferences.dexterity}/10 · Precision ${preferences.precisionTolerance}/10 · Allergies ${allergies}`;
}
