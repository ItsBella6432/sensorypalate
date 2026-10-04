export const ENERGY_LEVELS = ['Low', 'Medium', 'High'] as const;
export const DEXTERITY_LEVELS = ['Limited', 'Moderate', 'Full'] as const;
export const PRECISION_LEVELS = ['Low', 'Medium', 'High'] as const;
export const ALLERGY_OPTIONS = [
  'Dairy',
  'Gluten',
  'Nuts',
  'Shellfish',
  'Eggs',
  'Soy',
] as const;

export type EnergyLevel = (typeof ENERGY_LEVELS)[number];
export type DexterityLevel = (typeof DEXTERITY_LEVELS)[number];
export type PrecisionTolerance = (typeof PRECISION_LEVELS)[number];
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
  energyLevel: 'Medium',
  dexterity: 'Moderate',
  precisionTolerance: 'Medium',
  allergies: [],
};
