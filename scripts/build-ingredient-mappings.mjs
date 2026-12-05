import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import {
  stateOverrides,
  mainMealDecisions,
} from '../data/ingredients/main-meal-names.mjs';
import {
  catalog,
  recipeDecisions,
  excluded,
  selected,
  rawOnly,
} from '../data/ingredients/curated-names.mjs';

const excludedRecipeIds = new Set([
  '22c5f420-d50d-45b4-980e-be94599169d3', // Recipe Two placeholder
  '323d4978-df06-5e5e-8dfa-513a09571604', // Withdrawn Grilled Dog recipe
]);

export const keyOf = (text) =>
  text.replaceAll('\u00a0', ' ').trim().toLowerCase().replace(/\s+/g, ' ');
export function requirementGroups(choice) {
  if (!choice) return [];
  const groups =
    typeof choice === 'string' || Array.isArray(choice) ? [choice] : choice.all;
  if (!Array.isArray(groups) || !groups.length)
    throw Error('Empty requirement group');
  return groups.map((group) => {
    const options = typeof group === 'string' ? [group] : group;
    if (
      !Array.isArray(options) ||
      !options.length ||
      options.some((key) => typeof key !== 'string' || !catalog[key]) ||
      new Set(options).size !== options.length
    )
      throw Error('Unknown canonical name or invalid alternatives');
    return options;
  });
}
export function buildIngredientMappings() {
  const source = JSON.parse(
    readFileSync(
      new URL('../data/ingredients/source-recipes.json', import.meta.url),
      'utf8'
    )
  );
  const fingerprints = JSON.parse(
    readFileSync(
      new URL('../data/ingredients/review-fingerprints.json', import.meta.url),
      'utf8'
    )
  );
  const catalogRows = Object.entries(catalog).map(([key, names]) => ({
    key,
    label: names[0],
  }));
  const aliases = Object.entries(catalog).flatMap(([key, names]) =>
    names.map((name) => ({
      alias_key: keyOf(name),
      canonical_key: key,
      allowed_states:
        stateOverrides[key] ??
        (key === 'ice'
          ? ['frozen', 'whole']
          : rawOnly.has(key)
            ? ['whole', 'pre-cut']
            : ['whole', 'pre-cut', 'cooked']),
    }))
  );
  if (new Set(aliases.map((a) => a.alias_key)).size !== aliases.length)
    throw Error('Ambiguous alias');
  const reviews = source
    .filter(
      (r) =>
        !excludedRecipeIds.has(r.id) &&
        Array.isArray(r.ingredients) &&
        Array.isArray(r.steps) &&
        r.ingredients.length > 0
    )
    .map((r) => {
      const choices = recipeDecisions[r.title];
      if (
        choices &&
        fingerprints[r.title] !==
          createHash('sha256')
            .update(
              JSON.stringify([r.ingredients, r.steps, r.selected_scenario])
            )
            .digest('hex')
      )
        throw Error('Reviewed source fingerprint changed: ' + r.title);
      if (choices && choices.length !== r.ingredients.length)
        throw Error('Source changed: ' + r.title);
      return {
        ...r,
        occurrences: r.ingredients.map((text, index) => {
          const omitted = excluded[r.title]?.[index];
          const groups = omitted ? [] : requirementGroups(choices?.[index]);
          const canonical = groups[0]?.[0] ?? null;
          return {
            line_index: index + 1,
            source_text: text,
            canonical_key: canonical,
            disposition: omitted ? 'excluded' : 'required',
            status: canonical || omitted ? 'reviewed' : 'unknown',
            requirement_groups: groups,
            reason:
              omitted ||
              (canonical ? selected[r.title]?.[index] : undefined) ||
              (groups.some((g) => g.length > 1) || groups.length > 1
                ? 'Source-explicit requirement groups: every group is required; any listed option within a group suffices. No quantity or allergen equivalence is inferred.'
                : canonical
                  ? 'Exact source-line name assessment; quantity and allergy suitability are not assessed.'
                  : 'Name or form requires review; no match is assumed.'),
          };
        }),
      };
    });
  return { catalog: catalogRows, aliases, reviews };
}
export function mappingSeedSql(data) {
  const json = JSON.stringify(data);
  if (json.includes('$mapping$') || json.includes('$seed$'))
    throw Error('Unsafe delimiter');
  return `BEGIN;
DO $seed$ DECLARE d jsonb := $mapping$${json}$mapping$::jsonb; x jsonb; r jsonb; o jsonb; g record; k text;
BEGIN
FOR x IN SELECT value FROM jsonb_array_elements(d->'catalog') LOOP
 IF EXISTS(SELECT 1 FROM public.ingredient_catalog c WHERE c.key=x->>'key' AND c.label<>x->>'label') THEN RAISE EXCEPTION 'Canonical name changed'; END IF;
 INSERT INTO public.ingredient_catalog(key,label) VALUES(x->>'key',x->>'label') ON CONFLICT DO NOTHING;
END LOOP;
FOR x IN SELECT value FROM jsonb_array_elements(d->'aliases') LOOP
 IF EXISTS(SELECT 1 FROM public.ingredient_name_aliases a WHERE a.alias_key=x->>'alias_key' AND (a.canonical_key<>x->>'canonical_key' OR to_jsonb(a.allowed_states)<>x->'allowed_states')) THEN RAISE EXCEPTION 'Alias collision'; END IF;
 INSERT INTO public.ingredient_name_aliases(alias_key,canonical_key,allowed_states) VALUES(x->>'alias_key',x->>'canonical_key',ARRAY(SELECT jsonb_array_elements_text(x->'allowed_states'))) ON CONFLICT DO NOTHING;
END LOOP;
FOR r IN SELECT value FROM jsonb_array_elements(d->'reviews') LOOP
 IF NOT EXISTS(SELECT 1 FROM public.recipes live WHERE live.id=(r->>'id')::uuid AND to_jsonb(live.ingredients)=r->'ingredients' AND to_jsonb(live.steps)=r->'steps' AND coalesce(live.time_source->'selected_scenario','null'::jsonb)=r->'selected_scenario') THEN RAISE EXCEPTION 'Source drift: %',r->>'title'; END IF;
 IF EXISTS(SELECT 1 FROM public.recipe_ingredient_name_reviews v WHERE v.recipe_id=(r->>'id')::uuid AND (to_jsonb(v.source_ingredients)<>r->'ingredients' OR to_jsonb(v.source_steps)<>r->'steps' OR v.source_scope<>r->'selected_scenario')) THEN RAISE EXCEPTION 'Review snapshot changed'; END IF;
 INSERT INTO public.recipe_ingredient_name_reviews(recipe_id,source_ingredients,source_steps,source_scope) VALUES((r->>'id')::uuid,ARRAY(SELECT jsonb_array_elements_text(r->'ingredients')),ARRAY(SELECT jsonb_array_elements_text(r->'steps')),r->'selected_scenario') ON CONFLICT DO NOTHING;
 FOR o IN SELECT value FROM jsonb_array_elements(r->'occurrences') LOOP
 INSERT INTO public.recipe_ingredient_name_mappings(recipe_id,line_index,source_text,canonical_key,disposition,status,reason) VALUES((r->>'id')::uuid,(o->>'line_index')::integer,o->>'source_text',o->>'canonical_key',o->>'disposition',o->>'status',o->>'reason') ON CONFLICT DO NOTHING;
 IF NOT EXISTS(SELECT 1 FROM public.recipe_ingredient_name_mappings m WHERE m.recipe_id=(r->>'id')::uuid AND m.line_index=(o->>'line_index')::integer AND (to_jsonb(m)-'recipe_id')=(o-'requirement_groups')) THEN
   UPDATE public.recipe_ingredient_name_mappings m SET canonical_key=o->>'canonical_key',disposition=o->>'disposition',status=o->>'status',reason=o->>'reason'
   WHERE m.recipe_id=(r->>'id')::uuid AND m.line_index=(o->>'line_index')::integer AND m.source_text=o->>'source_text' AND m.status='unknown' AND m.canonical_key IS NULL AND m.disposition='required'
     AND m.reason='Name or form requires review; no match is assumed.' AND o->>'status'='reviewed';
   IF NOT FOUND THEN RAISE EXCEPTION 'Mapping collision: %',r->>'title'; END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.recipe_ingredient_requirement_options p WHERE p.recipe_id=(r->>'id')::uuid AND p.line_index=(o->>'line_index')::integer) THEN
  IF (SELECT count(*) FROM public.recipe_ingredient_requirement_options p WHERE p.recipe_id=(r->>'id')::uuid AND p.line_index=(o->>'line_index')::integer)<>(SELECT coalesce(sum(jsonb_array_length(value)),0) FROM jsonb_array_elements(o->'requirement_groups'))
   OR EXISTS(SELECT 1 FROM public.recipe_ingredient_requirement_options p WHERE p.recipe_id=(r->>'id')::uuid AND p.line_index=(o->>'line_index')::integer AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(o->'requirement_groups') WITH ORDINALITY z(options,group_index) CROSS JOIN LATERAL jsonb_array_elements_text(z.options) opt(key) WHERE z.group_index=p.group_index AND opt.key=p.canonical_key)) THEN RAISE EXCEPTION 'Requirement options collision'; END IF;
 END IF;
 FOR g IN SELECT value,ordinality FROM jsonb_array_elements(o->'requirement_groups') WITH ORDINALITY LOOP
  FOR k IN SELECT jsonb_array_elements_text(g.value) LOOP
   INSERT INTO public.recipe_ingredient_requirement_options(recipe_id,line_index,group_index,canonical_key) VALUES((r->>'id')::uuid,(o->>'line_index')::integer,g.ordinality::integer,k) ON CONFLICT DO NOTHING;
  END LOOP;
 END LOOP;
 END LOOP;
END LOOP;
END $seed$;
COMMIT;`;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const data = buildIngredientMappings();
  writeFileSync(
    new URL('../data/ingredients/name-mappings.json', import.meta.url),
    JSON.stringify(data, null, 2) + '\n'
  );
  writeFileSync(
    new URL('../data/ingredients/import-name-mappings.sql', import.meta.url),
    mappingSeedSql(data)
  );
  const describe = (r) => ({
    recipe_id: r.id,
    title: r.title,
    name_review_complete: r.occurrences.every((o) => o.status === 'reviewed'),
    unresolved_lines: r.occurrences
      .filter((o) => o.status === 'unknown')
      .map((o) => o.source_text),
  });
  writeFileSync(
    new URL(
      '../data/ingredients/main-meal-review-summary.json',
      import.meta.url
    ),
    JSON.stringify(
      {
        checked_on: '2026-12-01',
        scope:
          'Listed ingredient-name coverage; quantity and allergen safety are not established.',
        canonical_names: data.catalog.length,
        aliases: data.aliases.length,
        reviewed_occurrences: data.reviews
          .flatMap((r) => r.occurrences)
          .filter((o) => o.status === 'reviewed').length,
        unresolved_occurrences: data.reviews
          .flatMap((r) => r.occurrences)
          .filter((o) => o.status === 'unknown').length,
        complete_recipes: data.reviews.filter((r) =>
          r.occurrences.every((o) => o.status === 'reviewed')
        ).length,
        main_meals: data.reviews
          .filter((r) => Object.hasOwn(mainMealDecisions, r.title))
          .map(describe),
        source_follow_up: data.reviews
          .filter((r) =>
            [
              'Barbecue Sauce (Sweet)',
              'Homemade Paneer',
              'Italian Dressing II',
              'Oven Pancakes',
            ].includes(r.title)
          )
          .map(describe),
      },
      null,
      2
    ) + '\n'
  );
  console.log(
    JSON.stringify({
      recipes: data.reviews.length,
      canonicalNames: data.catalog.length,
      aliases: data.aliases.length,
      reviewedOccurrences: data.reviews
        .flatMap((r) => r.occurrences)
        .filter((o) => o.status === 'reviewed').length,
      fullyMappedRecipes: data.reviews.filter(
        (r) =>
          r.occurrences.length &&
          r.occurrences.every((o) => o.status === 'reviewed')
      ).length,
    })
  );
}
