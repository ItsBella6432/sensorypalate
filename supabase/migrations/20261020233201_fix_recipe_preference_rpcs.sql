-- Keep both existing RPC signatures; one numeric filtering implementation.
-- Unknown effort ratings are browseable without saved preferences, but do not
-- qualify as matches for a user with saved preferences. No allergy certification.
create or replace function public.get_recipes(
  max_prep_h smallint default 1000,
  max_hours smallint default 10000,
  max_diff smallint default 10000,
  chopping_allowed boolean default true,
  extra_energy smallint default 0,
  extra_dex smallint default 0,
  extra_prec smallint default 0
) returns table(
  id uuid, title text, overview text, ingredients text[], steps text[],
  prep_hours smallint, prep_minutes smallint, cook_hours smallint, cook_minutes smallint,
  difficulty smallint, energy smallint, dexterity smallint, "precision" smallint, chopping boolean
) language plpgsql stable security invoker set search_path = '' as $$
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
    select r.id,r.title,r.overview,r.ingredients,r.steps,
      r.prep_hours,r.prep_minutes,r.cook_hours,r.cook_minutes,
      r.difficulty,r.energy,r.dexterity,r."precision",r.chopping
    from public.recipes r
    where (r.prep_hours::integer * 60 + r.prep_minutes) <= max_prep_h::integer * 60
      and (r.hours::integer * 60 + r.minutes) <= max_hours::integer * 60
      and (r.difficulty <= max_diff or (r.difficulty is null and max_diff = 10000))
      and (chopping_allowed or r.chopping is false)
      and (pref_energy is null or (
        r.difficulty is not null
        and r.energy <= pref_energy::integer + extra_energy
        and r.dexterity <= pref_dex::integer + extra_dex
        and r."precision" <= pref_prec::integer + extra_prec
      ));
end;
$$;

create or replace function public.get_recipe_ids(
  max_prep_h smallint default 1000,
  max_hours smallint default 10000,
  max_diff smallint default 10000,
  chopping_allowed boolean default true,
  extra_energy smallint default 0,
  extra_dex smallint default 0,
  extra_prec smallint default 0
) returns table(id uuid)
language sql stable security invoker set search_path = '' as $$
  select r.id from public.get_recipes(
    max_prep_h,max_hours,max_diff,chopping_allowed,extra_energy,extra_dex,extra_prec
  ) r;
$$;

-- CREATE OR REPLACE retains the existing function grants. No table grants change.
notify pgrst, 'reload schema';
