/**
 * Shared domain models for the Preferences, Virtual Fridge, and Recipe screens.
 *
 * These models describe the data exchanged between the UI and the future
 * Supabase data layer. Database row types can be generated separately once the
 * PostgreSQL schema is implemented.
 */

import type {
  Allergy,
  DexterityLevel,
  EnergyLevel,
  PrecisionTolerance,
} from '@/preferences/types';

export {
  ALLERGY_OPTIONS as ALLERGENS,
  DEXTERITY_LEVELS,
  ENERGY_LEVELS,
  PRECISION_LEVELS,
} from '@/preferences/types';
export type {
  DexterityLevel,
  EnergyLevel,
  UserPreferences,
} from '@/preferences/types';
export type PrecisionLevel = PrecisionTolerance;
export type Allergen = Allergy;

export const PREPARATION_STATES = [
  'whole',
  'pre-cut',
  'cooked',
  'frozen',
] as const;
export type PreparationState = (typeof PREPARATION_STATES)[number];

export interface FridgeItem {
  id: string;
  name: string;
  quantity: number;
  preparationState: PreparationState;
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
  allergy_free: boolean;
}
