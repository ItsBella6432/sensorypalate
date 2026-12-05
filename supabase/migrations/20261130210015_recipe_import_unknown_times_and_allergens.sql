begin;
alter table public.recipes
  alter column prep_hours drop not null, alter column prep_hours drop default,
  alter column prep_minutes drop not null, alter column prep_minutes drop default,
  alter column cook_hours drop not null, alter column cook_hours drop default,
  alter column cook_minutes drop not null, alter column cook_minutes drop default,
  add column time_source jsonb,
  add column allergen_review_status text check (allergen_review_status in ('unknown','reviewed'));
alter table public.recipe_ingredients
  add column allergen_review_status text check (allergen_review_status in ('unknown','reviewed'));
comment on column public.recipes.time_source is 'Original time text and extraction evidence. Unknown prep, cook and total fields remain NULL.';
comment on column public.recipes.allergen_review_status is 'New import workflow sets unknown until the full recipe is assessed. NULL preserves legacy annotation behavior.';
comment on column public.recipe_ingredients.allergen_review_status is 'New import workflow sets unknown until this ingredient occurrence and alternatives are assessed. NULL preserves legacy annotation behavior.';
CREATE OR REPLACE FUNCTION public.get_recipes(max_prep_h smallint DEFAULT 1000, max_hours smallint DEFAULT 10000, max_diff smallint DEFAULT 10000, chopping_allowed boolean DEFAULT true, extra_energy smallint DEFAULT 0, extra_dex smallint DEFAULT 0, extra_prec smallint DEFAULT 0)
 RETURNS TABLE(id uuid, title text, overview text, ingredients text[], steps text[], prep_hours smallint, prep_minutes smallint, cook_hours smallint, cook_minutes smallint, difficulty smallint, energy smallint, dexterity smallint, "precision" smallint, chopping boolean, allergy_free boolean)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
  declare
    pref_energy smallint;
    pref_dex smallint;
    pref_prec smallint;
  begin
    if max_prep_h is null or max_hours is null or max_diff is null
      or chopping_allowed is null or extra_energy is null or extra_dex is null or extra_prec is null
      or max_prep_h < 0 or max_hours < 0 or max_diff < 0 then
      raise exception 'Recipe limits must be non-null and maximums non-negative' using errcode = '22023';
    end if;
    -- anon cannot read user_preferences. Do not touch it without an authenticated UID.
    if auth.uid() is not null then
      select p.energy_level, p.dexterity, p.precision_tolerance
        into pref_energy, pref_dex, pref_prec
        from public.user_preferences p where p.user_id = auth.uid();
    end if;
    return query
      with ua as ( -- user allergies
        select allergen_name from user_allergies where auth.uid() is not null and auth.uid() = user_id
      ), allergy_recipes as ( -- recipe entries with known user allergens
        select distinct r.id from recipes r
        left join recipe_ingredients ri on (ri.recipe_id = r.id)
        left join ingredient_allergens ra on (ra.ingredient = ri.ingredient_name)
        where exists (select 1 from ua where ua.allergen_name = ra.allergen) -- true if recipe has user allergen
      ), unknown_recipes as ( -- recipes with unknown allergens
        select distinct r.id from recipes r
        left join recipe_ingredients ri on (ri.recipe_id = r.id)
        -- where there is no listing in ingredient_allergens for an ingredient in the recipe
        where ri.allergen_review_status = 'unknown'
           or not exists (select 1 from ingredient_allergens ra where ra.ingredient = ri.ingredient_name)
      )
      select r.id,r.title,r.overview,
        array_agg (concat_ws(' ',ri.ingredient_quantity, ri.ingredient_unit, ri.ingredient_name)) filter (where ri.ingredient_name is not null) as ingredients,
        r.steps, r.prep_hours,r.prep_minutes,r.cook_hours,r.cook_minutes,
        r.difficulty,r.energy,r.dexterity,r."precision",r.chopping, (r.allergen_review_status is distinct from 'unknown' and not exists (select 1 from unknown_recipes where unknown_recipes.id = r.id)) as allergy_free
      from recipes r left join recipe_ingredients ri on (ri.recipe_id = r.id)
      where not exists (select 1 from allergy_recipes where allergy_recipes.id = r.id) -- recipe does not have allergen
        and (max_prep_h = 1000 or (r.prep_hours::integer * 60 + r.prep_minutes) <= max_prep_h::integer * 60)
        and (max_hours = 10000 or (r.hours::integer * 60 + r.minutes) <= max_hours::integer * 60)
        and (not exists (select 1 from ua) or (
          r.allergen_review_status is distinct from 'unknown'
          and not exists (select 1 from unknown_recipes where unknown_recipes.id = r.id)
        ))
        and (r.difficulty <= max_diff or (r.difficulty is null and max_diff = 10000))
        and (chopping_allowed or r.chopping is false)
        and (pref_energy is null or (
          r.difficulty is not null
          and r.energy <= pref_energy::integer + extra_energy
          and r.dexterity <= pref_dex::integer + extra_dex
          and r."precision" <= pref_prec::integer + extra_prec
        ))
      group by r.id;
  end;
$function$;

notify pgrst,'reload schema';
commit;
