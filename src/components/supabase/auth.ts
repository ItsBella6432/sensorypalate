import { requireSupabase } from '@/lib/supabase';

export async function tempUser() {
  const { error } = await requireSupabase().auth.signInAnonymously()
  if (error) throw error;
}

export async function signIn(email: string, password: string) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signUp(email: string, password: string) {
  const { data, error } = await requireSupabase().auth.signUp({
    email: email.trim(),
    password,
  });
  if (error) throw error;
  // A null session means confirmation is required, not that signup failed.
  return data;
}

export async function signOut() {
  const { error } = await requireSupabase().auth.signOut();
  if (error) throw error;
}
