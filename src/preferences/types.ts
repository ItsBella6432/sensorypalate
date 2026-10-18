export const PREFERENCE_SCALE = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
] as const;

export type PreferenceScale = (typeof PREFERENCE_SCALE)[number];

/** Stored and shown as 1-10. */
export type EnergyLevel = PreferenceScale;
export type DexterityLevel = PreferenceScale;
export type PrecisionTolerance = PreferenceScale;

export const ENERGY_LEVELS = PREFERENCE_SCALE;
export const DEXTERITY_LEVELS = PREFERENCE_SCALE;
export const PRECISION_LEVELS = PREFERENCE_SCALE;

export const ALLERGY_OPTIONS = [
  'Dairy',
  'Gluten',
  'Nuts',
  'Shellfish',
  'Eggs',
  'Soy',
] as const;

export type Allergy = (typeof ALLERGY_OPTIONS)[number];

export type UserPreferences = {
  energyLevel: EnergyLevel;
  dexterity: DexterityLevel;
  precisionTolerance: PrecisionTolerance;
  allergies: Allergy[];
};

/**
 * Query-shaped data derived from saved preferences.
 * Recipe lists / APIs can consume this without knowing UI labels.
 */
export type RecipeFilter = {
  maxEnergyRequired: EnergyLevel;
  maxDexterityRequired: DexterityLevel;
  maxPrecisionRequired: PrecisionTolerance;
  excludeAllergens: Allergy[];
};

/**
 * Optional tags a recipe can carry so it can be matched against a filter.
 * Untagged fields are treated as unconstrained.
 */
export type RecipePreferenceTags = {
  energyRequired?: EnergyLevel;
  dexterityRequired?: DexterityLevel;
  precisionRequired?: PrecisionTolerance;
  allergens?: Allergy[];
};

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  energyLevel: 5,
  dexterity: 5,
  precisionTolerance: 5,
  allergies: [],
};

const LEGACY_SCALE: Record<string, PreferenceScale> = {
  Low: 1,
  Limited: 1,
  Medium: 5,
  Moderate: 5,
  High: 10,
  Full: 10,
};

export function isPreferenceScale(value: unknown): value is PreferenceScale {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 10
  );
}

export function parsePreferenceScale(value: unknown): PreferenceScale | null {
  if (isPreferenceScale(value)) {
    return value;
  }

  if (typeof value === 'string' && value in LEGACY_SCALE) {
    return LEGACY_SCALE[value];
  }

  if (typeof value === 'string' && value.trim() !== '') {
    const numeric = Number(value);
    if (isPreferenceScale(numeric)) {
      return numeric;
    }
  }

  return null;
}
