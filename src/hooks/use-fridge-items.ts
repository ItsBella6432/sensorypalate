import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';

import { useAuth } from '@/components/supabase/auth-context';
import { loadFridgeItems } from '@/components/supabase/user-data';
import type { FridgeItem } from '@/types/models';

export function useFridgeItems() {
  const auth = useAuth();
  const userId = auth.session?.user.id ?? null;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    userId: string | null;
    attempt: number;
    items: FridgeItem[];
    error: string | null;
  } | null>(null);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useFocusEffect(
    useCallback(() => {
      if (auth.isLoading) return;
      let active = true;
      if (!userId) {
        setState({
          userId: null,
          attempt,
          items: [],
          error: auth.error,
        });
        return;
      }
      loadFridgeItems(userId).then(
        (items) => {
          if (active) setState({ userId, attempt, items, error: null });
        },
        (error) => {
          if (active)
            setState({
              userId,
              attempt,
              items: [],
              error:
                error instanceof Error
                  ? error.message
                  : 'Unable to load your fridge.',
            });
        }
      );
      return () => {
        active = false;
      };
    }, [attempt, auth.error, auth.isLoading, userId])
  );

  const current =
    !auth.isLoading && state?.userId === userId && state.attempt === attempt
      ? state
      : null;
  return {
    items: current?.items ?? [],
    loading: !current,
    error: current?.error ?? null,
    reload,
  };
}
