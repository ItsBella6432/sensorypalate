CREATE OR REPLACE FUNCTION public.get_recipe_ids(max_prep_h smallint DEFAULT 1000, max_hours smallint DEFAULT 10000, max_diff smallint DEFAULT 10000, chopping_allowed boolean DEFAULT true, extra_energy smallint DEFAULT 0, extra_dex smallint DEFAULT 0, extra_prec smallint DEFAULT 0)
 RETURNS TABLE(id uuid)
 LANGUAGE sql
 SECURITY DEFINER
AS $function$
  with prefs (energy, dex, prec) as (
    select
      CASE
        WHEN energy_level='Low' THEN 3
        WHEN energy_level='Medium' THEN 7
        WHEN energy_level='High' THEN 10
      END,
      CASE
        WHEN dexterity='Limited' THEN 3
        WHEN dexterity='Moderate' THEN 7
        WHEN dexterity='Full' THEN 10
      END,
      CASE
        WHEN precision_tolerance='Low' THEN 3
        WHEN precision_tolerance='Medium' THEN 7
        WHEN precision_tolerance='High' THEN 10
      END
    from user_preferences where auth.uid() is not null and auth.uid() = user_id
  )
  select r.id from recipes r left join prefs p on true
  where auth.uid() is null or p is null or (
    (r.prep_hours < max_prep_h or (r.prep_hours = max_prep_h and r.prep_minutes = 0)) and (r.hours < max_hours or (r.hours = max_hours and r.minutes = 0))
    and r.difficulty <= max_diff and r.energy <= p.energy+extra_energy and r.dexterity <= p.dex+extra_dex and r.precision <= p.prec+extra_prec
    and not (r.chopping and not chopping_allowed)
  )
$function$
;

CREATE OR REPLACE FUNCTION public.get_recipes(max_prep_h smallint DEFAULT 1000, max_hours smallint DEFAULT 10000, max_diff smallint DEFAULT 10000, chopping_allowed boolean DEFAULT true, extra_energy smallint DEFAULT 0, extra_dex smallint DEFAULT 0, extra_prec smallint DEFAULT 0)
 RETURNS TABLE(id uuid, title text, overview text, ingredients text[], steps text[], prep_hours smallint, prep_minutes smallint, cook_hours smallint, cook_minutes smallint, difficulty smallint, energy smallint, dexterity smallint, "precision" smallint, chopping boolean)
 LANGUAGE sql
 SECURITY DEFINER
AS $function$with prefs (energy, dex, prec) as (
    select energy_level, dexterity, precision_tolerance
    from user_preferences where auth.uid() is not null and auth.uid() = user_id
  )
  select r.id, r.title, r.overview, r.ingredients, r.steps, r.prep_hours, r.prep_minutes, r.cook_hours, r.cook_minutes, r.difficulty, r.energy, r.dexterity, r.precision, r.chopping from recipes r left join prefs p on true
  where auth.uid() is null or p is null or (
    (r.prep_hours < max_prep_h or (r.prep_hours = max_prep_h and r.prep_minutes = 0)) and (r.hours < max_hours or (r.hours = max_hours and r.minutes = 0))
    and r.difficulty <= max_diff and r.energy <= p.energy+extra_energy and r.dexterity <= p.dex+extra_dex and r.precision <= p.prec+extra_prec
    and not (r.chopping and not chopping_allowed)
  )$function$
;
