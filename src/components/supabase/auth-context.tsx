import type { Session } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { supabase, watchAuthRefresh } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
  isLoading: boolean;
  error: string | null;
  configured: boolean;
};
const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    isLoading: !!supabase,
    error: null,
    configured: !!supabase,
  });
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let authChanged = false;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      if (active)
        setState({ session, isLoading: false, error: null, configured: true });
    });
    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (active && !authChanged)
          setState({
            session: data.session,
            isLoading: false,
            error: error?.message ?? null,
            configured: true,
          });
      })
      .catch((error) => {
        if (active && !authChanged)
          setState({
            session: null,
            isLoading: false,
            error: String(error),
            configured: true,
          });
      });
    const stopRefresh = watchAuthRefresh();
    return () => {
      active = false;
      subscription.unsubscribe();
      stopRefresh();
    };
  }, []);
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be inside AuthProvider.');
  return value;
}
