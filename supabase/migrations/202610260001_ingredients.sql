
create table public.ingredients ( -- ingredients table
  id uuid not null default gen_random_uuid (), -- id to allow renaming of ingredients later
  name text not null,
  checked_at timestamp with time zone, -- stores timestamps to know last time an ingredient's allergens were verified, null if not checked yet
  -- checked_at may matter  if a new allergen has been added and the ingredient still needs to be evaluated for it
  constraint ingredients_pk primary key (id),
  constraint ingredients_name_key unique (name)
) TABLESPACE pg_default;
grant select on table public.ingredients to authenticated;
create policy read_ingredients on public.ingredients for select to authenticated using (true);

alter table public.user_allergies -- explicitly drop foreign key constraint from user_allergies
  drop constraint user_allergies_allergen_name_fkey;

alter table public.allergens -- add id to allergens to allow renaming/specifying later (e.g. nuts -> all nuts, and peanuts are added separately)
  add column id uuid not null default gen_random_uuid(),
  add constraint allergens_name_key unique (name),
  drop constraint allergens_pkey,
  add constraint allergens_pkey primary key (id);

alter table public.user_allergies -- reinstitute foreign key for user_allergies
  add constraint user_allergies_allergen_name_fkey foreign KEY (allergen_name) references allergens (name) on update CASCADE; -- may want a flag to pass to the user on frontend that something has changed, but should never actually change the meaning of an allergen

-- add base value for no allergens, uuid as 0s for convenience if desired
insert into allergens (name,id) values ('NONE','00000000-0000-0000-0000-000000000000');

create table public.ingredient_allergens ( -- matches each ingredient to its allergens
  ingredient text not null,
  allergen text not null, -- 'NONE' indicates evaluated and no allergens found
  constraint ingredient_allergens_pkey primary key (ingredient, allergen),
  constraint ingredient_allergens_ingredient_fkey foreign KEY (ingredient) references public.ingredients (name) on delete CASCADE,
  constraint ingredient_allergens_allergen_fkey foreign KEY (allergen) references public.allergens (name) on update CASCADE on delete CASCADE
) TABLESPACE pg_default;
grant select on table public.ingredient_allergens to authenticated;
create policy read_ingredient_allergens on public.ingredient_allergens for select to authenticated using (true);

create or replace function reset_ingredient_allergens() -- resets ingredient allergen relation to unknown/null
returns trigger
as $$
begin
  delete from only public.ingredient_allergens where ingredient = old.name; -- remove all allergen entries
  return new;
end;
$$ language plpgsql;

create trigger rename_ingredient before update of name -- reset allergen connections when renaming
  on public.ingredients
  for each row
  when (old.name is distinct from new.name) -- if name has actually changed
  execute function reset_ingredient_allergens();

create table public.recipe_ingredients ( -- matches each recipe to its ingredients
  recipe_id uuid not null,
  ingredient_quantity varchar(5),
  ingredient_unit text,
  ingredient_name text not null,
  constraint recipe_ingredient_pkey primary key (recipe_id, ingredient_name),
  constraint recipe_ingredient_recipe_fkey foreign KEY (recipe_id) references public.recipes (id) on delete CASCADE,
  constraint recipe_ingredient_ingredient_fkey foreign KEY (ingredient_name) references public.ingredients (name) on delete CASCADE on update CASCADE
) TABLESPACE pg_default;
grant select on table recipe_ingredients to authenticated;
create policy read_recipe_ingredients on public.recipe_ingredients for select to authenticated using (true);

create or replace function check_new_recipe_ingredients() -- inserts ingredient to ingredients table if not already there
returns trigger
as $$
begin
  if not exists (
    select 1 from public.ingredients i
    where i.name = new.ingredient_name
  )
  then
    insert into public.ingredients(name) values (new.ingredient_name);
  end if;
  return new;
end;
$$ language plpgsql;

create trigger upsert_recipe_ingredients before insert or update of ingredient_name
  on public.recipe_ingredients
  for each row
  execute function check_new_recipe_ingredients();

insert into public.recipe_ingredients (recipe_id, ingredient_quantity, ingredient_unit, ingredient_name) -- insert all recipe-ingredient pairs
  select
    id, 
    substring(text_ingredient from '^(\d+|\d([\/-]\d+|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞)]?)?|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])?\s') as quantity, -- opening digit, if exists, is quantity
    substring(text_ingredient from '^(?:\d+|\d(?:[\/-]\d+|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞)]?)?|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])\s(\S+?)\s') as unit, -- if digit exists, next is unit
    substring(text_ingredient from '^(?:(?:\d+|\d(?:[\/-]\d+|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞)]?)?|[½⅓⅕⅙⅛⅔⅖⅚⅜¾⅗⅝⅞⅘¼⅐⅑⅒⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])\s\S+?\s)?(.+)') as name -- everything else is name
  from ( select id, unnest(ingredients) as text_ingredient from public.recipes ); -- manually cleaned after

alter table public.fridge_items
  add column ingredient text,
  add constraint fridge_items_ingredient_fkey foreign KEY (ingredient) references public.ingredients (name)
    on delete SET NULL -- don't CASCADE deletion, just note that this fridge_item no longer connects to an ingredient, can trigger function to check if there is another valid ingredient match after
    on update CASCADE; -- if ingredient name is updated, CASCADE, but may still want to trigger a check in case this means there is a different ingredient better matching

drop function get_recipes(max_prep_h smallint, max_hours smallint, max_diff smallint, chopping_allowed boolean, extra_energy smallint, extra_dex smallint, extra_prec smallint);
create or replace function get_recipes(max_prep_h smallint default 1000, max_hours smallint default 10000, max_diff smallint default 10000, chopping_allowed boolean default true,
                                        extra_energy smallint default 0, extra_dex smallint default 0, extra_prec smallint default 0)
returns table(id uuid, title text, overview text, ingredients text[], steps text[], prep_hours smallint, prep_minutes smallint, cook_hours smallint, cook_minutes smallint,
                difficulty smallint, energy smallint, dexterity smallint, "precision" smallint, chopping boolean, allergy_free boolean) 
security invoker
set search_path = public
as $$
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
        where not exists (select 1 from ingredient_allergens ra where ra.ingredient = ri.ingredient_name)
      )
      select r.id,r.title,r.overview,
        array_agg (concat_ws(' ',ri.ingredient_quantity, ri.ingredient_unit, ri.ingredient_name)) filter (where ri.ingredient_name is not null) as ingredients,
        r.steps, r.prep_hours,r.prep_minutes,r.cook_hours,r.cook_minutes,
        r.difficulty,r.energy,r.dexterity,r."precision",r.chopping, not exists (select 1 from unknown_recipes where unknown_recipes.id = r.id) as allergy_free
      from recipes r left join recipe_ingredients ri on (ri.recipe_id = r.id)
      where not exists (select 1 from allergy_recipes where allergy_recipes.id = r.id) -- recipe does not have allergen
        and (r.prep_hours::integer * 60 + r.prep_minutes) <= max_prep_h::integer * 60
        and (r.hours::integer * 60 + r.minutes) <= max_hours::integer * 60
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
$$ language plpgsql stable


-- alter table recipes drop column ingredients; -- no longer need these arrays