import {
  type Allergy,
  type DexterityLevel,
  type EnergyLevel,
  type PrecisionTolerance,
  type RecipeFilter,
  type RecipePreferenceTags,
  type UserPreferences,
} from './types';

const ENERGY_RANK: Record<EnergyLevel, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
};

const DEXTERITY_RANK: Record<DexterityLevel, number> = {
  Limited: 1,
  Moderate: 2,
  Full: 3,
};

const PRECISION_RANK: Record<PrecisionTolerance, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
};

export function toRecipeFilter(
  preferences: UserPreferences
): RecipeFilter {
  return {
    maxEnergyRequired: preferences.energyLevel,
    maxDexterityRequired: preferences.dexterity,
    maxPrecisionRequired: preferences.precisionTolerance,
    excludeAllergens: [...preferences.allergies],
  };
}

function isAtOrBelow<T extends string>(
  required: T | undefined,
  maxAllowed: T,
  rank: Record<T, number>
): boolean {
  if (!required) {
    return true;
  }

  return rank[required] <= rank[maxAllowed];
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
    isAtOrBelow(recipe.energyRequired, filter.maxEnergyRequired, ENERGY_RANK) &&
    isAtOrBelow(
      recipe.dexterityRequired,
      filter.maxDexterityRequired,
      DEXTERITY_RANK
    ) &&
    isAtOrBelow(
      recipe.precisionRequired,
      filter.maxPrecisionRequired,
      PRECISION_RANK
    ) &&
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

  return `Energy ${preferences.energyLevel} · Dexterity ${preferences.dexterity} · Precision ${preferences.precisionTolerance} · Allergies ${allergies}`;
}
