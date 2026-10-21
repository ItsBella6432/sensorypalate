import type { Session, SupabaseClient } from '@supabase/supabase-js';
type SessionClient = Pick<SupabaseClient, 'auth'>;
const pending = new WeakMap<SessionClient, Promise<Session>>();
async function initialize(client: SessionClient): Promise<Session> {
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session) return data.session;
  const result = await client.auth.signInAnonymously();
  if (result.error) throw result.error;
  if (!result.data.session)
    throw new Error('Guest session could not be created.');
  return result.data.session;
}
// App and fridge initialization share this promise, including in Strict Mode.
export function ensureAnonymousSession(
  client: SessionClient
): Promise<Session> {
  const existing = pending.get(client);
  if (existing) return existing;
  const task = initialize(client).finally(() => pending.delete(client));
  pending.set(client, task);
  return task;
}
