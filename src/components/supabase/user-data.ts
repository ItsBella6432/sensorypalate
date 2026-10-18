import {
  parsePreferenceScale,
  type UserPreferences,
} from '@/preferences/types';
import type { FridgeItem } from '@/types/models';
import { createUserDataClient, requireSupabase } from '@/lib/supabase';

async function authenticatedData(expectedUserId: string) {
  const {
    data: { session },
    error: sessionError,
  } = await requireSupabase().auth.getSession();
  if (sessionError) throw sessionError;
  if (!session || session.user.id !== expectedUserId)
    throw new Error('Your account changed. Please retry.');
  const { data, error } = await requireSupabase().auth.getUser(
    session.access_token
  );
  if (error) throw error;
  if (!data.user) throw new Error('Please sign in first.');
  if (data.user.id !== expectedUserId)
    throw new Error('Your account changed. Please retry.');
  return {
    userId: data.user.id,
    client: createUserDataClient(session.access_token),
  };
}

export async function loadPreferences(
  expectedUserId: string
): Promise<UserPreferences | null> {
  const { userId, client } = await authenticatedData(expectedUserId);
  const { data: row, error } = await client
    .from('user_preferences')
    .select('energy_level,dexterity,precision_tolerance')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const { data: allergies, error: allergyError } = await client
    .from('user_allergies')
    .select('allergen_name')
    .eq('user_id', userId);
  if (allergyError) throw allergyError;
  const energyLevel = parsePreferenceScale(row.energy_level);
  const dexterity = parsePreferenceScale(row.dexterity);
  const precisionTolerance = parsePreferenceScale(row.precision_tolerance);
  if (energyLevel == null || dexterity == null || precisionTolerance == null) {
    throw new Error('Saved preferences used an unsupported scale.');
  }
  // Allergies are constrained by the allergen FK in the migration.
  return {
    energyLevel,
    dexterity,
    precisionTolerance,
    allergies: (allergies ?? []).map((item) => item.allergen_name),
  };
}

export async function savePreferences(
  preferences: UserPreferences,
  expectedUserId: string
): Promise<void> {
  const { client } = await authenticatedData(expectedUserId);
  const { error } = await client.rpc('save_user_preferences', {
    p_energy_level: preferences.energyLevel,
    p_dexterity: preferences.dexterity,
    p_precision_tolerance: preferences.precisionTolerance,
    p_allergies: preferences.allergies,
  });
  if (error) throw error;
}

type FridgeRow = {
  id: string;
  name: string;
  quantity: number;
  unit: string | null;
  preparation_state: FridgeItem['preparationState'];
};
function toFridgeItem(row: FridgeRow): FridgeItem {
  return {
    id: row.id,
    name: row.name,
    quantity: Number(row.quantity),
    preparationState: row.preparation_state,
    ...(row.unit ? { unit: row.unit } : {}),
  };
}

const fridgeColumns = 'id,name,quantity,unit,preparation_state';

export async function loadFridgeItems(
  expectedUserId: string
): Promise<FridgeItem[]> {
  const { userId, client } = await authenticatedData(expectedUserId);
  const { data, error } = await client
    .from('fridge_items')
    .select(fridgeColumns)
    .eq('user_id', userId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []).map(toFridgeItem);
}

export async function addFridgeItem(
  item: Omit<FridgeItem, 'id'>,
  expectedUserId: string
): Promise<FridgeItem> {
  if (
    !item.name.trim() ||
    !Number.isFinite(item.quantity) ||
    item.quantity <= 0
  )
    throw new Error(
      'Enter an ingredient name and a positive, finite quantity.'
    );
  const { userId, client } = await authenticatedData(expectedUserId);
  const { data, error } = await client
    .from('fridge_items')
    .insert({
      user_id: userId,
      name: item.name.trim(),
      quantity: item.quantity,
      preparation_state: item.preparationState,
      unit: item.unit?.trim() || null,
    })
    .select(fridgeColumns)
    .single();
  if (error) throw error;
  return toFridgeItem(data);
}

export async function removeFridgeItem(
  id: string,
  expectedUserId: string
): Promise<void> {
  const { userId, client } = await authenticatedData(expectedUserId);
  const { error } = await client
    .from('fridge_items')
    .delete()
    .eq('user_id', userId)
    .eq('id', id);
  if (error) throw error;
}

export async function clearFridgeItems(expectedUserId: string): Promise<void> {
  const { userId, client } = await authenticatedData(expectedUserId);
  const { error } = await client
    .from('fridge_items')
    .delete()
    .eq('user_id', userId);
  if (error) throw error;
}
