import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Keep the current demo usable until a shared Supabase project is configured.
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      })
    : null;

export function requireSupabase() {
  if (!supabase)
    throw new Error(
      'Supabase is not configured. Set the public URL and publishable key.'
    );
  return supabase;
}

// Pin each data request to the account that started it. A session switch while
// a request is pending must never write one user's draft into another account.
export function createUserDataClient(accessToken: string) {
  if (!url || !key) throw new Error('Supabase is not configured.');
  return createClient(url, key, { accessToken: async () => accessToken });
}

// Called by the future auth provider; cleanup avoids duplicate listeners.
export function watchAuthRefresh() {
  if (!supabase || Platform.OS === 'web') return () => {};
  const client = supabase;
  if (AppState.currentState === 'active') client.auth.startAutoRefresh();
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') client.auth.startAutoRefresh();
    else client.auth.stopAutoRefresh();
  });
  return () => {
    subscription.remove();
    client.auth.stopAutoRefresh();
  };
}
