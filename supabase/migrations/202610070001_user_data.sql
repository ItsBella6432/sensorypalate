begin;

-- First MVP migration. Recipe/catalog tables remain a later migration.
create table public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  energy_level text not null check (energy_level in ('Low', 'Medium', 'High')),
  dexterity text not null check (dexterity in ('Limited', 'Moderate', 'Full')),
  precision_tolerance text not null check (precision_tolerance in ('Low', 'Medium', 'High'))
);

create table public.allergens (
  name text primary key
);
insert into public.allergens (name) values
  ('Dairy'), ('Gluten'), ('Nuts'), ('Shellfish'), ('Eggs'), ('Soy');

create table public.user_allergies (
  user_id uuid not null references auth.users(id) on delete cascade,
  allergen_name text not null references public.allergens(name),
  primary key (user_id, allergen_name)
);

-- Free-text ingredient names match the current UI. A shared ingredient catalog
-- can be added later without allowing users to edit canonical allergen metadata.
create table public.fridge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  quantity numeric not null default 1 check (
    quantity > 0 and quantity < 'Infinity'::numeric and quantity <> 'NaN'::numeric
  ),
  preparation_state text not null default 'whole'
    check (preparation_state in ('whole', 'pre-cut', 'cooked', 'frozen')),
  unit text check (unit is null or length(btrim(unit)) between 1 and 50),
  created_at timestamptz not null default now()
);
create unique index fridge_items_user_name on public.fridge_items (user_id, lower(btrim(name)));

alter table public.user_preferences enable row level security;
alter table public.allergens enable row level security;
alter table public.user_allergies enable row level security;
alter table public.fridge_items enable row level security;

revoke all on public.user_preferences, public.user_allergies, public.fridge_items, public.allergens from anon, authenticated;
grant select, insert, update, delete on public.user_preferences, public.user_allergies, public.fridge_items to authenticated;
grant select on public.allergens to authenticated;

create policy own_preferences on public.user_preferences for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_allergies on public.user_allergies for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_fridge on public.fridge_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy read_allergens on public.allergens for select to authenticated using (true);

-- Preferences and allergies are saved in one transaction. RLS still applies:
-- this function runs as the caller, never as the database owner.
create function public.save_user_preferences(
  p_energy_level text, p_dexterity text, p_precision_tolerance text, p_allergies text[]
) returns void language plpgsql security invoker set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
begin
  if current_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_allergies is null then
    raise exception 'Allergies must be an array' using errcode = '22023';
  end if;
  insert into public.user_preferences (user_id, energy_level, dexterity, precision_tolerance)
    values (current_user_id, p_energy_level, p_dexterity, p_precision_tolerance)
    on conflict (user_id) do update set energy_level = excluded.energy_level,
      dexterity = excluded.dexterity, precision_tolerance = excluded.precision_tolerance;
  delete from public.user_allergies where user_id = current_user_id;
  insert into public.user_allergies (user_id, allergen_name)
    select distinct current_user_id, unnest(p_allergies);
end;
$$;
revoke all on function public.save_user_preferences(text, text, text, text[]) from public, anon;
grant execute on function public.save_user_preferences(text, text, text, text[]) to authenticated;

commit;
