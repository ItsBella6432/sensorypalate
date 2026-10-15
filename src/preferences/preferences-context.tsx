import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireSupabase } from '@/lib/supabase';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { toRecipeFilter } from './recipe-filter';
import {
  ALLERGY_OPTIONS,
  DEFAULT_USER_PREFERENCES,
  DEXTERITY_LEVELS,
  ENERGY_LEVELS,
  PRECISION_LEVELS,
  type Allergy,
  type RecipeFilter,
  type UserPreferences,
} from './types';

const STORAGE_KEY = 'sensorypalate.userPreferences';

type PreferencesContextValue = {
  preferences: UserPreferences | null;
  recipeFilter: RecipeFilter | null;
  isReady: boolean;
  savePreferences: (next: UserPreferences) => Promise<void>;
};

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function isEnergyLevel(value: unknown): value is UserPreferences['energyLevel'] {
  return (
    typeof value === 'string' &&
    (ENERGY_LEVELS as readonly string[]).includes(value)
  );
}

function isDexterityLevel(
  value: unknown
): value is UserPreferences['dexterity'] {
  return (
    typeof value === 'string' &&
    (DEXTERITY_LEVELS as readonly string[]).includes(value)
  );
}

function isPrecisionLevel(
  value: unknown
): value is UserPreferences['precisionTolerance'] {
  return (
    typeof value === 'string' &&
    (PRECISION_LEVELS as readonly string[]).includes(value)
  );
}

function parseAllergies(value: unknown): Allergy[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is Allergy =>
    (ALLERGY_OPTIONS as readonly string[]).includes(item)
  );
}

function parseUserPreferences(raw: string | null): UserPreferences | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;

    if (
      !isEnergyLevel(parsed.energyLevel) ||
      !isDexterityLevel(parsed.dexterity) ||
      !isPrecisionLevel(parsed.precisionTolerance)
    ) {
      return null;
    }

    return {
      energyLevel: parsed.energyLevel,
      dexterity: parsed.dexterity,
      precisionTolerance: parsed.precisionTolerance,
      allergies: parseAllergies(parsed.allergies),
    };
  } catch {
    return null;
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!cancelled) {
          setPreferences(parseUserPreferences(raw));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreferences(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const savePreferences = useCallback(async (next: UserPreferences) => {
    const normalized: UserPreferences = {
      ...next,
      allergies: [...next.allergies],
    };

    setPreferences(normalized);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    await requireSupabase().from('user_preferences').upsert({ energy_level:next.energyLevel, dexterity:next.dexterity, precision_tolerance:next.precisionTolerance});
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      preferences,
      recipeFilter: preferences ? toRecipeFilter(preferences) : null,
      isReady,
      savePreferences,
    }),
    [isReady, preferences, savePreferences]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error(
      'useUserPreferences must be used within a PreferencesProvider'
    );
  }

  return context;
}

export { DEFAULT_USER_PREFERENCES };
