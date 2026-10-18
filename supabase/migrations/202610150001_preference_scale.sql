begin;

-- Store energy, dexterity, and precision as 1-10, matching the UI.
-- Converts the original text enums (Low/Medium/High) onto that scale.

drop function if exists public.save_user_preferences(text, text, text, text[]);
drop function if exists public.save_user_preferences(integer, integer, integer, text[]);
drop function if exists public.save_user_preferences(smallint, smallint, smallint, text[]);

alter table public.user_preferences
  drop constraint if exists user_preferences_energy_level_check,
  drop constraint if exists user_preferences_dexterity_check,
  drop constraint if exists user_preferences_precision_tolerance_check;

-- USING converts existing rows, but not the column default expression.
alter table public.user_preferences
  alter column energy_level drop default,
  alter column dexterity drop default,
  alter column precision_tolerance drop default;

alter table public.user_preferences
  alter column energy_level type smallint using (
    case energy_level::text
      when 'Low' then 1
      when 'Limited' then 1
      when 'Medium' then 5
      when 'Moderate' then 5
      when 'High' then 10
      when 'Full' then 10
      else energy_level::smallint
    end
  ),
  alter column dexterity type smallint using (
    case dexterity::text
      when 'Low' then 1
      when 'Limited' then 1
      when 'Medium' then 5
      when 'Moderate' then 5
      when 'High' then 10
      when 'Full' then 10
      else dexterity::smallint
    end
  ),
  alter column precision_tolerance type smallint using (
    case precision_tolerance::text
      when 'Low' then 1
      when 'Limited' then 1
      when 'Medium' then 5
      when 'Moderate' then 5
      when 'High' then 10
      when 'Full' then 10
      else precision_tolerance::smallint
    end
  );

alter table public.user_preferences
  alter column energy_level set default 5,
  alter column dexterity set default 5,
  alter column precision_tolerance set default 5;

alter table public.user_preferences
  add constraint user_preferences_energy_level_check
    check (energy_level between 1 and 10),
  add constraint user_preferences_dexterity_check
    check (dexterity between 1 and 10),
  add constraint user_preferences_precision_tolerance_check
    check (precision_tolerance between 1 and 10);

create function public.save_user_preferences(
  p_energy_level smallint,
  p_dexterity smallint,
  p_precision_tolerance smallint,
  p_allergies text[]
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
revoke all on function public.save_user_preferences(smallint, smallint, smallint, text[]) from public, anon;
grant execute on function public.save_user_preferences(smallint, smallint, smallint, text[]) to authenticated;

commit;
