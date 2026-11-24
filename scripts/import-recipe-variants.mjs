import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { scoreDemoRecipe } from './recipe-demo.mjs';

export function buildVariantRows(artifact, recipes) {
  assert.equal(
    artifact.eligible_for_app,
    false,
    'Demo is not eligible for production filtering'
  );
  assert.equal(artifact.independent_human_review, false);
  assert.equal(
    artifact.source_sha256,
    createHash('sha256').update(JSON.stringify(recipes)).digest('hex'),
    'Source mismatch'
  );
  assert.equal(recipes.length, 25);
  assert.deepEqual(
    artifact.items,
    recipes.map(scoreDemoRecipe),
    'Stale or mismatched demo artifact; regenerate and review'
  );
  return artifact.items.map(({ demo, score }) => {
    const original = recipes.find((r) => r.id === demo.recipe_id);
    return {
      recipe_id: demo.recipe_id,
      variant_version: demo.demo_version,
      source_fingerprint: demo.source_fingerprint,
      input_fingerprint: score.input_fingerprint,
      source_url: demo.source_url,
      source_ingredients: original.ingredients,
      source_steps: original.steps,
      payload: structuredClone(demo),
      candidate_energy: score.candidate_scores.energy.score,
      candidate_dexterity: score.candidate_scores.dexterity.score,
      candidate_precision: score.candidate_scores.precision.score,
      approved_scores: null,
      review_status: 'ai_reviewed',
      review_metadata: {
        independent_human_review: false,
        reviewer_type: 'AI-assisted self-review',
        reviewed_on: '2026-10-21',
        rubric_version: score.rubric_version,
        normalization_version: score.normalization_version,
        source_review: score.source_semantic_review,
        limitations: demo.limitations,
      },
      eligible_for_app: false,
      is_demo_published: true,
    };
  });
}

export function buildImportSql(rows) {
  assert(Array.isArray(rows) && rows.length > 0 && rows.length <= 25);
  assert.equal(
    new Set(rows.map((r) => `${r.recipe_id}:${r.variant_version}`)).size,
    rows.length
  );
  const payload = JSON.stringify(rows).replaceAll("'", "''");
  return `-- Reproducible versioned demo import. Does not UPDATE public.recipes.
-- A single DO statement is atomic; conflicts roll back all rows.
do $import$
declare
  item record;
  saved record;
begin
  perform pg_advisory_xact_lock(hashtext('sensorypalate:recipe_demo_import'));
  for item in select * from jsonb_to_recordset('${payload}'::jsonb) as i(
    recipe_id uuid, variant_version text, source_fingerprint text, input_fingerprint text,
    source_url text, source_ingredients text[], source_steps text[], payload jsonb,
    candidate_energy smallint, candidate_dexterity smallint, candidate_precision smallint,
    approved_scores jsonb, review_status text, review_metadata jsonb,
    eligible_for_app boolean, is_demo_published boolean
  ) loop
    if not exists (select 1 from public.recipes r where r.id=item.recipe_id
      and r.ingredients=item.source_ingredients and r.steps=item.source_steps
      and item.source_url = any(string_to_array(replace(coalesce(r.overview,''),chr(13),''),chr(10)))) then
      raise exception 'Source mismatch for recipe %',item.recipe_id using errcode='22023';
    end if;
    insert into recipe_data.recipe_demo_variants (
      recipe_id,variant_version,source_fingerprint,input_fingerprint,source_url,
      source_ingredients,source_steps,payload,candidate_energy,candidate_dexterity,
      candidate_precision,approved_scores,review_status,review_metadata,eligible_for_app,is_demo_published
    ) values (
      item.recipe_id,item.variant_version,item.source_fingerprint,item.input_fingerprint,item.source_url,
      item.source_ingredients,item.source_steps,item.payload,item.candidate_energy,item.candidate_dexterity,
      item.candidate_precision,item.approved_scores,item.review_status,item.review_metadata,item.eligible_for_app,item.is_demo_published
    ) on conflict (recipe_id,variant_version) do nothing;
    select * into saved from recipe_data.recipe_demo_variants v
      where v.recipe_id=item.recipe_id and v.variant_version=item.variant_version;
    if (to_jsonb(saved)-'created_at'-'is_demo_published') is distinct from
       (to_jsonb(item)-'is_demo_published') then
      raise exception 'Demo version conflict for recipe % version %',item.recipe_id,item.variant_version using errcode='23000';
    end if;
    -- Never republish an existing version that an administrator has disabled.
  end loop;
end;
$import$;
`;
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const readJson = async (name) =>
    JSON.parse(
      await readFile(
        new URL(`../data/recipes/${name}`, import.meta.url),
        'utf8'
      )
    );
  const rows = buildVariantRows(
    await readJson('nhlbi-demo-review.json'),
    await readJson('nhlbi-recipes.json')
  );
  await writeFile(
    new URL(
      '../supabase/seeds/nhlbi-recipe-demo-variants.sql',
      import.meta.url
    ),
    buildImportSql(rows)
  );
  console.log(
    JSON.stringify({
      variants: rows.length,
      version: rows[0].variant_version,
      eligibleForApp: 0,
    })
  );
}
