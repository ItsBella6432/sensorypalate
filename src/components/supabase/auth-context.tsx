import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { supabase, watchAuthRefresh } from '@/lib/supabase';
import { ensureAnonymousSession } from '@/lib/anonymous-session';
type AuthState = {
  session: Session | null;
  isLoading: boolean;
  error: string | null;
  configured: boolean;
};
const AuthContext = createContext<(AuthState & { retry: () => void }) | null>(
  null
);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<AuthState>({
    session: null,
    isLoading: !!supabase,
    error: null,
    configured: !!supabase,
  });
  const retry = useCallback(() => {
    if (!supabase) return;
    setState((value) => ({ ...value, isLoading: true, error: null }));
    setAttempt((value) => value + 1);
  }, []);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let authChanged = false;
    const client = supabase;
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      authChanged = true;
      if (active)
        setState({ session, isLoading: false, error: null, configured: true });
    });
    ensureAnonymousSession(client).then(
      (session) => {
        if (active && !authChanged)
          setState({
            session,
            isLoading: false,
            error: null,
            configured: true,
          });
      },
      (error) => {
        if (active && !authChanged)
          setState({
            session: null,
            isLoading: false,
            error:
              error instanceof Error
                ? error.message
                : 'Unable to connect your session.',
            configured: true,
          });
      }
    );
    const stop = watchAuthRefresh();
    return () => {
      active = false;
      subscription.unsubscribe();
      stop();
    };
  }, [attempt]);
  return (
    <AuthContext.Provider value={{ ...state, retry }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be inside AuthProvider.');
  return value;
}
