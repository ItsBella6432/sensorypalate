import type { SupabaseClient } from '@supabase/supabase-js';
import { parseIngredientAmount } from './ingredient-format.ts';

type RecipeClient = Pick<SupabaseClient, 'from' | 'rpc'>;

export type RecipeRow = {
  id: string;
  title: string | null;
  overview: string | null;
  ingredients: string[] | null;
  steps: string[] | null;
  prep_hours: number | null;
  prep_minutes: number | null;
  cook_hours: number | null;
  cook_minutes: number | null;
  difficulty: number | null;
  energy: number | null;
  dexterity: number | null;
  precision: number | null;
  chopping: boolean | null;
  allergy_free: boolean | null;
};

// Database-facing display model, not the future reviewed recommendation model.
export type StoredRecipe = {
  id: string;
  title: string;
  overview: string;
  ingredients: string[];
  steps: string[];
  prepMinutes: number | null;
  cookMinutes: number | null;
  difficulty: number | null;
  energy: number | null;
  dexterity: number | null;
  precision: number | null;
  chopping: boolean | null;
  allergy_free: boolean | null;
};

const func_columns =
  'id,title,overview,ingredients,steps,prep_hours,prep_minutes,cook_hours,cook_minutes,difficulty,energy,dexterity,precision,chopping,allergy_free';
const columns =
  'id,title,overview,ingredients,steps,prep_hours,prep_minutes,cook_hours,cook_minutes,difficulty,energy,dexterity,precision,chopping';
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function toRecipe(row: RecipeRow): StoredRecipe {
  return {
    id: row.id,
    title: row.title?.trim() || 'Untitled recipe',
    overview: row.overview ?? '',
    ingredients: (row.ingredients ?? []).map(
      (line) => parseIngredientAmount(line).displayText
    ),
    steps: row.steps ?? [],
    prepMinutes:
      row.prep_hours === null || row.prep_minutes === null
        ? null
        : row.prep_hours * 60 + row.prep_minutes,
    cookMinutes:
      row.cook_hours === null || row.cook_minutes === null
        ? null
        : row.cook_hours * 60 + row.cook_minutes,
    difficulty: row.difficulty,
    energy: row.energy,
    dexterity: row.dexterity,
    precision: row.precision,
    chopping: row.chopping,
    allergy_free: row.allergy_free ?? null,
  };
}

export async function fetchRecipes(
  client: RecipeClient,
  signal?: AbortSignal,
  mode: 'filtered' | 'all' = 'filtered'
): Promise<StoredRecipe[]> {
  const recipes: StoredRecipe[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const source =
      mode === 'all'
        ? client.from('recipes')
        : client.rpc('get_recipes', {}, { get: true });
    const cols = mode === 'all' ? columns : func_columns;
    const query = source
      .select(cols)
      .order('title')
      .order('id')
      .range(offset, offset + pageSize - 1);
    const { data, error } = await (
      signal ? query.abortSignal(signal) : query
    ).overrideTypes<RecipeRow[], { merge: false }>();
    if (error)
      throw new Error(
        'Unable to load recipes. Check your connection and try again.'
      );
    const rows = (data ?? []) as RecipeRow[];
    recipes.push(...rows.map(toRecipe));
    if (rows.length < pageSize) return recipes;
  }
}

export async function fetchRecipe(
  client: RecipeClient,
  id: string,
  signal?: AbortSignal
): Promise<StoredRecipe | null> {
  if (!uuid.test(id)) return null;
  const query = client.from('recipes').select(columns).eq('id', id);
  const { data, error } = await (
    signal ? query.abortSignal(signal) : query
  ).maybeSingle();
  if (error)
    throw new Error(
      'Unable to load this recipe. Check your connection and try again.'
    );
  return data ? toRecipe(data as RecipeRow) : null;
}
