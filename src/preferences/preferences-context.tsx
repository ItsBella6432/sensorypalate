import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/components/supabase/auth-context';
import {
  loadPreferences,
  savePreferences as saveCloudPreferences,
} from '@/components/supabase/user-data';
import { toRecipeFilter } from './recipe-filter';
import {
  DEFAULT_USER_PREFERENCES,
  type RecipeFilter,
  type UserPreferences,
} from './types';
type PreferencesContextValue = {
  preferences: UserPreferences | null;
  recipeFilter: RecipeFilter | null;
  isReady: boolean;
  error: string | null;
  reload: () => void;
  savePreferences: (next: UserPreferences) => Promise<void>;
};
const PreferencesContext = createContext<PreferencesContextValue | null>(null);
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const userId = auth.session?.user.id ?? null;
  const activeUser = useRef<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    userId: string;
    attempt: number;
    preferences: UserPreferences | null;
    error: string | null;
  } | null>(null);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    activeUser.current = userId;
    let active = true;
    if (userId)
      loadPreferences(userId).then(
        (preferences) => {
          if (active) setState({ userId, attempt, preferences, error: null });
        },
        (error) => {
          if (active)
            setState({
              userId,
              attempt,
              preferences: null,
              error:
                error instanceof Error
                  ? error.message
                  : 'Unable to load saved preferences.',
            });
        }
      );
    return () => {
      active = false;
      activeUser.current = null;
    };
  }, [userId, attempt]);
  const current =
    state?.userId === userId && state?.attempt === attempt ? state : null;
  const preferences = current?.preferences ?? null;
  const isReady = !auth.isLoading && (!userId || !!current);
  const error = auth.error ?? current?.error ?? null;
  const savePreferences = useCallback(
    async (next: UserPreferences) => {
      if (!userId || activeUser.current !== userId)
        throw new Error('Connect your session before saving preferences.');
      if (!isReady || error)
        throw new Error('Load your saved preferences before making changes.');
      const normalized = { ...next, allergies: [...next.allergies] };
      await saveCloudPreferences(normalized, userId);
      if (activeUser.current !== userId)
        throw new Error('Your account changed. Please retry.');
      setState({ userId, attempt, preferences: normalized, error: null });
    },
    [userId, isReady, error, attempt]
  );
  const value = useMemo(
    () => ({
      preferences,
      recipeFilter: preferences ? toRecipeFilter(preferences) : null,
      isReady,
      error,
      reload,
      savePreferences,
    }),
    [preferences, isReady, error, reload, savePreferences]
  );
  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}
export function useUserPreferences() {
  const value = useContext(PreferencesContext);
  if (!value)
    throw new Error(
      'useUserPreferences must be used within a PreferencesProvider'
    );
  return value;
}
export { DEFAULT_USER_PREFERENCES };
