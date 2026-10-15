import { useCallback, useEffect, useState } from 'react';

// Abort on navigation/retry and ignore stale responses after the route changes.
export function useRecipeQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    load: typeof load;
    attempt: number;
    data: T | null;
    error: string | null;
  } | null>(null);
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    // Defer invocation so synchronous configuration errors are caught too.
    Promise.resolve()
      .then(() => load(controller.signal))
      .then(
        (data) => {
          if (active) setState({ load, attempt, data, error: null });
        },
        (error) => {
          if (active)
            setState({
              load,
              attempt,
              data: null,
              error:
                error instanceof Error
                  ? error.message
                  : 'Unable to load recipes.',
            });
        }
      )
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [load, attempt]);

  // A changed route/retry is immediately pending, without displaying an old row
  // or synchronously scheduling another render inside the effect.
  const current =
    state?.load === load && state?.attempt === attempt ? state : null;
  return {
    data: current?.data ?? null,
    loading: !current,
    error: current?.error ?? null,
    retry,
  };
}
