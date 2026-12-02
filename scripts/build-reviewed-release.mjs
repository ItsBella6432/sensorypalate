import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const input = new URL(
  '../data/recipes/reviewed-expansion/candidates.jsonl',
  import.meta.url
);
const heldSourceIds = new Set([
  'wikibooks-9e76add5112789c4e5c5f42a', // OpenCola needs further ingredient and dosing review.
  'wikibooks-05ae0e7cfb76b12bff9e3882', // Grilled Dog is inappropriate for the app.
]);
export function buildRelease() {
  const candidates = readFileSync(input, 'utf8')
    .trim()
    .split(/\r?\n/)
    .map(JSON.parse);
  if (candidates.length !== 97)
    throw new Error('Readiness manifest changed; reassess release scope.');
  return candidates
    .filter((r) => !heldSourceIds.has(r.source_id))
    .map((r) => {
      if (
        r.structural_blockers.length ||
        r.effort.review_status !== 'content_review_complete' ||
        !r.effort.overall_difficulty_and_chopping_review.score_scope_aligned
      )
        throw new Error(`Unreviewed scope: ${r.source_id}`);
      const ingredients = r.display_recipe.ingredients;
      const seen = new Set();
      // Original lines are occurrence identifiers, deliberately not canonical ingredient names.
      // Do not silently adopt the older provisional parser's incorrect quantities.
      const occurrences = ingredients.map((line, i) => {
        const role =
          r.allergens.ingredient_occurrences[i]?.ingredient_role_resolution;
        let name = line;
        if (seen.has(name)) {
          if (!role?.import_name)
            throw new Error(`Unresolved duplicate: ${r.title}: ${line}`);
          name = `${line} [${role.import_name}]`;
        }
        if (seen.has(name)) throw new Error('Duplicate occurrence key');
        seen.add(name);
        return {
          ingredient_name: name,
          ingredient_quantity: null,
          ingredient_unit: null,
          allergen_review_status: 'unknown',
        };
      });
      return {
        id: r.proposed_database_id,
        title: r.title,
        overview: `Wikibooks Cookbook recipe. Project estimates apply to the preparation described below.`,
        ingredients,
        steps: r.display_recipe.steps,
        ...r.scalar_projection,
        rating_review: {
          status: 'adopted_project_estimate',
          release: 'reviewed-expansion-v1',
          source_id: r.source_id,
          source_title: r.source_title,
          source_url: r.source_url,
          source_fingerprints: r.source_fingerprints,
          review_status: r.effort.review_status,
          scores: r.effort.scores,
          rationale: r.effort.rationale,
          difficulty_and_chopping:
            r.effort.overall_difficulty_and_chopping_review,
          independent_user_validation: false,
          selected_scenario:
            r.reviewed_record_resolution?.selected_scenario ?? null,
          ingredient_storage:
            'Original source lines; quantities are not parsed or canonicalized.',
          ingredient_occurrences: r.allergens.ingredient_occurrences.map(
            (x) => ({
              source_line_index: x.source_line_index,
              original_text: x.original_text,
              role: x.ingredient_role_resolution,
            })
          ),
        },
        time_source: {
          ...r.timing,
          release: 'reviewed-expansion-v1',
          source_id: r.source_id,
          source_url: r.source_url,
          source_title: r.source_title,
          attribution: r.attribution,
          selected_scenario:
            r.reviewed_record_resolution?.selected_scenario ?? null,
        },
        occurrences,
      };
    });
}
export function releaseSql(rows) {
  const json = JSON.stringify(rows);
  if (json.includes('$release$')) throw new Error('Unsafe SQL delimiter');
  return `BEGIN;
DO $import$
DECLARE payload jsonb; existing public.recipes%ROWTYPE; item jsonb;
BEGIN
 FOR payload IN SELECT value FROM jsonb_array_elements($release$${json}$release$::jsonb) LOOP
  SELECT * INTO existing FROM public.recipes r WHERE r.id=(payload->>'id')::uuid OR r.title=payload->>'title' LIMIT 1;
  IF FOUND THEN
   IF (to_jsonb(existing)-'created_at'-'hours'-'minutes') IS DISTINCT FROM (payload-'occurrences'-'hours'-'minutes') THEN
    RAISE EXCEPTION 'Recipe collision or non-identical prior import: %',payload->>'title';
   END IF;
  ELSE
INSERT INTO public.recipes(id,title,overview,ingredients,steps,prep_hours,prep_minutes,cook_hours,cook_minutes,difficulty,energy,dexterity,precision,chopping,rating_review,time_source,allergen_review_status)
SELECT x.id,x.title,x.overview,x.ingredients,x.steps,x.prep_hours,x.prep_minutes,x.cook_hours,x.cook_minutes,x.difficulty,x.energy,x.dexterity,x.precision,x.chopping,x.rating_review,x.time_source,x.allergen_review_status
FROM jsonb_populate_record(NULL::public.recipes,payload-'occurrences') x;
  END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(payload->'occurrences') LOOP
   IF EXISTS(SELECT 1 FROM public.recipe_ingredients ri WHERE ri.recipe_id=(payload->>'id')::uuid AND ri.ingredient_name=item->>'ingredient_name') THEN
    IF NOT EXISTS(SELECT 1 FROM public.recipe_ingredients ri WHERE ri.recipe_id=(payload->>'id')::uuid AND ri.ingredient_name=item->>'ingredient_name' AND ri.ingredient_quantity IS NULL AND ri.ingredient_unit IS NULL AND ri.allergen_review_status='unknown') THEN RAISE EXCEPTION 'Ingredient occurrence changed'; END IF;
   ELSE
    INSERT INTO public.recipe_ingredients(recipe_id,ingredient_name,ingredient_quantity,ingredient_unit,allergen_review_status)
    VALUES((payload->>'id')::uuid,item->>'ingredient_name',NULL,NULL,'unknown');
   END IF;
  END LOOP;
  IF (SELECT count(*) FROM public.recipe_ingredients WHERE recipe_id=(payload->>'id')::uuid)<>jsonb_array_length(payload->'occurrences') THEN RAISE EXCEPTION 'Unexpected ingredient occurrences'; END IF;
 END LOOP;
END $import$;
SELECT count(*) AS release_recipes FROM public.recipes WHERE time_source->>'release'='reviewed-expansion-v1';
COMMIT;`;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const dir = new URL('../data/recipes/reviewed-expansion/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  const rows = buildRelease();
  writeFileSync(
    new URL('release.json', dir),
    JSON.stringify(rows, null, 2) + '\n'
  );
  writeFileSync(new URL('import.sql', dir), releaseSql(rows));
  console.log(`Built ${rows.length} recipes at ${fileURLToPath(dir)}`);
}
