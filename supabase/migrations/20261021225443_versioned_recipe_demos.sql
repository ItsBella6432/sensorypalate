-- Versioned, explicitly unvalidated demo data. Existing recipes/RPCs are untouched.
create schema recipe_data;
revoke all on schema recipe_data from public;

create table recipe_data.recipe_demo_variants (
  recipe_id uuid not null references public.recipes(id) on delete restrict,
  variant_version text not null check (variant_version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  source_fingerprint text not null check (source_fingerprint ~ '^[a-f0-9]{64}$'),
  input_fingerprint text not null check (input_fingerprint ~ '^[a-f0-9]{64}$'),
  source_url text not null check (source_url like 'https://www.nhlbi.nih.gov/%'),
  source_ingredients text[] not null check (cardinality(source_ingredients) > 0),
  source_steps text[] not null check (cardinality(source_steps) > 0),
  payload jsonb not null check (coalesce(jsonb_typeof(payload) = 'object'
    and payload ?& array['recipe_id','demo_version','eligible_for_app','ingredients','steps']
    and jsonb_typeof(payload->'ingredients') = 'array'
    and jsonb_typeof(payload->'steps') = 'array'
    and payload->>'recipe_id' = recipe_id::text
    and payload->>'demo_version' = variant_version
    and payload->'eligible_for_app' = 'false'::jsonb, false)),
  candidate_energy smallint check (candidate_energy between 1 and 10),
  candidate_dexterity smallint check (candidate_dexterity between 1 and 10),
  candidate_precision smallint check (candidate_precision between 1 and 10),
  approved_scores jsonb check (approved_scores is null),
  review_status text not null check (review_status in ('draft','ai_reviewed')),
  review_metadata jsonb not null check (coalesce(jsonb_typeof(review_metadata) = 'object'
    and review_metadata->'independent_human_review' = 'false'::jsonb, false)),
  eligible_for_app boolean not null default false check (not eligible_for_app),
  is_demo_published boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (recipe_id, variant_version),
  check (not is_demo_published or review_status = 'ai_reviewed')
);

alter table recipe_data.recipe_demo_variants enable row level security;
alter table recipe_data.recipe_demo_variants force row level security;
revoke all on recipe_data.recipe_demo_variants from public, anon, authenticated;
grant usage on schema recipe_data to anon, authenticated;
grant select on recipe_data.recipe_demo_variants to anon, authenticated;

-- Usage/SELECT is necessary for the invoker RPC, but the schema is NOT added to
-- PostgREST exposed schemas. RLS still protects drafts if it is ever exposed.
create policy read_published_current_demos on recipe_data.recipe_demo_variants
  for select to anon, authenticated using (
    is_demo_published and review_status = 'ai_reviewed'
    and exists (
      select 1 from public.recipes r where r.id = recipe_id
        and r.ingredients = source_ingredients and r.steps = source_steps
        and source_url = any(string_to_array(replace(coalesce(r.overview,''),chr(13),''),chr(10)))
    )
  );

create function recipe_data.protect_demo_variant() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if (to_jsonb(new) - 'is_demo_published') is distinct from
     (to_jsonb(old) - 'is_demo_published') then
    raise exception 'Immutable demo version: import a new version instead' using errcode = '23000';
  end if;
  return new;
end;
$$;
revoke all on function recipe_data.protect_demo_variant() from public, anon, authenticated;
create trigger immutable_demo_version before update on recipe_data.recipe_demo_variants
  for each row execute function recipe_data.protect_demo_variant();

create function public.get_recipe_demo_variants(
  p_recipe_id uuid default null,
  p_variant_version text default '1.0.0'
) returns table (
  recipe_id uuid, variant_version text, source_url text,
  source_fingerprint text, input_fingerprint text, payload jsonb,
  candidate_scores jsonb, approved_scores jsonb, review_status text,
  eligible_for_app boolean, label text
) language sql stable security invoker set search_path = '' as $$
  select v.recipe_id, v.variant_version, v.source_url,
    v.source_fingerprint, v.input_fingerprint, v.payload,
    jsonb_build_object('energy',v.candidate_energy,'dexterity',v.candidate_dexterity,
      'precision',v.candidate_precision,'difficulty',null),
    v.approved_scores, v.review_status, v.eligible_for_app,
    'Project demo variant; candidate scores are not validated'::text
  from recipe_data.recipe_demo_variants v
  join public.recipes r on r.id = v.recipe_id
  where v.variant_version = p_variant_version
    and (p_recipe_id is null or v.recipe_id = p_recipe_id)
    and v.is_demo_published and v.review_status = 'ai_reviewed'
    and r.ingredients = v.source_ingredients and r.steps = v.source_steps
    and v.source_url = any(string_to_array(replace(coalesce(r.overview,''),chr(13),''),chr(10)))
  order by v.recipe_id;
$$;
revoke all on function public.get_recipe_demo_variants(uuid,text) from public, anon, authenticated;
grant execute on function public.get_recipe_demo_variants(uuid,text) to anon, authenticated;
comment on table recipe_data.recipe_demo_variants is
  'Source-bound project demos only. No independent human/user calibration. No production filtering eligibility.';
notify pgrst, 'reload schema';
