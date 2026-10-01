/**
 * Shared domain models for the Preferences, Virtual Fridge, and Recipe screens.
 *
 * These models describe the data exchanged between the UI and the future
 * Supabase data layer. Database row types can be generated separately once the
 * PostgreSQL schema is implemented.
 */

export const ENERGY_LEVELS = ['Low', 'Medium', 'High'] as const;
export const DEXTERITY_LEVELS = ['Limited', 'Moderate', 'Full'] as const;
export const PRECISION_LEVELS = ['Low', 'Medium', 'High'] as const;

export const ALLERGENS = [
  'Dairy',
  'Gluten',
  'Nuts',
  'Shellfish',
  'Eggs',
  'Soy',
] as const;

export type EnergyLevel = (typeof ENERGY_LEVELS)[number];
export type DexterityLevel = (typeof DEXTERITY_LEVELS)[number];
export type PrecisionLevel = (typeof PRECISION_LEVELS)[number];
export type Allergen = (typeof ALLERGENS)[number];

export interface UserPreferences {
  userId: string;
  energyLevel: EnergyLevel;
  dexterityLevel: DexterityLevel;
  precisionTolerance: PrecisionLevel;
  allergies: Allergen[];
}

export interface FridgeItem {
  id: string;
  userId: string;
  ingredientName: string;
  quantity?: number;
  unit?: string;
}

export interface RecipeAccessibility {
  energyRequired: EnergyLevel;
  dexterityRequired: DexterityLevel;
  precisionRequired: PrecisionLevel;
  stepCount: number;
  actionCount: number;
  toolCount: number;
  multitaskingCount: number;
}

export interface Recipe {
  id: string;
  title: string;
  overview: string;
  ingredients: string[];
  steps: string[];
  allergens: Allergen[];
  prepMinutes: number;
  cookMinutes: number;
  accessibility: RecipeAccessibility;
}
