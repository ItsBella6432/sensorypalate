import type { SupabaseClient } from '@supabase/supabase-js';

type DemoClient = Pick<SupabaseClient, 'rpc'>;
export type RecipeDemoVariant = {
  recipeId: string;
  variantVersion: string;
  sourceUrl: string;
  sourceFingerprint: string;
  inputFingerprint: string;
  title: string;
  ingredients: string[];
  steps: string[];
  candidateScores: {
    energy: number | null;
    dexterity: number | null;
    precision: number | null;
    difficulty: null;
  };
  choices: unknown[];
  derivedComponents: unknown[];
  limitations: string[];
  label: string;
  validated: false;
  eligibleForFiltering: false;
};

const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
const versionPattern = /^\d+\.\d+\.\d+$/;
const invalid = () => new Error('Invalid unvalidated demo recipe response.');
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw invalid();
  return value as Record<string, unknown>;
}
function strings(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((i) => typeof i === 'string'))
    throw invalid();
  return [...value];
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw invalid();
  return structuredClone(value);
}
function score(value: unknown): number | null {
  if (value === null) return null;
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > 10
  )
    throw invalid();
  return value;
}

// Separate DTO: never maps candidate ratings into the existing StoredRecipe.
export function toRecipeDemoVariant(value: unknown): RecipeDemoVariant {
  const row = object(value);
  const payload = object(row.payload);
  const candidates = object(row.candidate_scores);
  if (
    row.eligible_for_app !== false ||
    payload.eligible_for_app !== false ||
    row.approved_scores !== null ||
    row.review_status !== 'ai_reviewed' ||
    candidates.difficulty !== null ||
    typeof row.recipe_id !== 'string' ||
    !uuid.test(row.recipe_id) ||
    payload.recipe_id !== row.recipe_id ||
    payload.demo_version !== row.variant_version ||
    typeof row.variant_version !== 'string' ||
    !versionPattern.test(row.variant_version) ||
    typeof row.source_url !== 'string' ||
    !row.source_url.startsWith('https://www.nhlbi.nih.gov/') ||
    typeof row.source_fingerprint !== 'string' ||
    !/^[a-f0-9]{64}$/.test(row.source_fingerprint) ||
    typeof row.input_fingerprint !== 'string' ||
    !/^[a-f0-9]{64}$/.test(row.input_fingerprint) ||
    typeof payload.title !== 'string'
  )
    throw invalid();
  return {
    recipeId: row.recipe_id,
    variantVersion: row.variant_version,
    sourceUrl: row.source_url,
    sourceFingerprint: row.source_fingerprint,
    inputFingerprint: row.input_fingerprint,
    title: payload.title,
    ingredients: strings(payload.ingredients),
    steps: strings(payload.steps),
    candidateScores: {
      energy: score(candidates.energy),
      dexterity: score(candidates.dexterity),
      precision: score(candidates.precision),
      difficulty: null,
    },
    choices: list(payload.choices),
    derivedComponents: list(payload.derived_components),
    limitations: strings(payload.limitations),
    label: 'Project demo variant; candidate scores are not validated',
    validated: false,
    eligibleForFiltering: false,
  };
}

export async function fetchRecipeDemoVariants(
  client: DemoClient,
  options: { recipeId?: string; version?: string; signal?: AbortSignal } = {}
): Promise<RecipeDemoVariant[]> {
  const version = options.version ?? '1.0.0';
  if (
    !versionPattern.test(version) ||
    (options.recipeId !== undefined && !uuid.test(options.recipeId))
  ) {
    throw new Error('Invalid demo recipe ID or version.');
  }
  const query = client.rpc(
    'get_recipe_demo_variants',
    {
      ...(options.recipeId === undefined
        ? {}
        : { p_recipe_id: options.recipeId }),
      p_variant_version: version,
    },
    { get: true }
  );
  const { data, error } = await (options.signal
    ? query.abortSignal(options.signal)
    : query);
  if (error)
    throw new Error(
      'Unable to load demo recipes. Check your connection and try again.'
    );
  if (!Array.isArray(data)) throw invalid();
  const variants = data.map(toRecipeDemoVariant);
  if (
    variants.some(
      (v) =>
        v.variantVersion !== version ||
        (options.recipeId && v.recipeId !== options.recipeId)
    )
  )
    throw invalid();
  return variants;
}
