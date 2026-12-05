begin;
create function public.ingredient_name_key(value text) returns text
language sql immutable strict security invoker set search_path='' as $$
 select pg_catalog.lower(pg_catalog.regexp_replace(pg_catalog.btrim(pg_catalog.replace(value,pg_catalog.chr(160),' ')),'[[:space:]]+',' ','g'));
$$;

create table public.ingredient_catalog (
 key text primary key check(key ~ '^[a-z][a-z0-9-]*$'),
 label text not null check(length(btrim(label))>0)
);
create table public.ingredient_name_aliases (
 alias_key text primary key check(alias_key=public.ingredient_name_key(alias_key) and length(alias_key)>0),
 canonical_key text not null references public.ingredient_catalog(key),
 allowed_states text[] not null check(cardinality(allowed_states)>0 and allowed_states <@ array['whole','pre-cut','cooked','frozen']::text[])
);
create index ingredient_aliases_canonical on public.ingredient_name_aliases(canonical_key);
create table public.recipe_ingredient_name_reviews (
 recipe_id uuid primary key references public.recipes(id) on delete cascade,
 source_ingredients text[] not null,
 source_steps text[] not null,
 source_scope jsonb not null
);
create table public.recipe_ingredient_name_mappings (
 recipe_id uuid not null references public.recipe_ingredient_name_reviews(recipe_id) on delete cascade,
 line_index integer not null check(line_index>0),
 source_text text not null,
 canonical_key text references public.ingredient_catalog(key),
 disposition text not null check(disposition in ('required','excluded')),
 status text not null check(status in ('reviewed','unknown')),
 reason text not null check(length(btrim(reason))>0),
 primary key(recipe_id,line_index),
 check((status='unknown' and canonical_key is null and disposition='required') or (status='reviewed' and ((canonical_key is not null and disposition='required') or (canonical_key is null and disposition='excluded'))))
);
create index ingredient_mapping_canonical on public.recipe_ingredient_name_mappings(canonical_key) where canonical_key is not null;

alter table public.ingredient_catalog enable row level security;
alter table public.ingredient_name_aliases enable row level security;
alter table public.recipe_ingredient_name_reviews enable row level security;
alter table public.recipe_ingredient_name_mappings enable row level security;
revoke all on public.ingredient_catalog,public.ingredient_name_aliases,public.recipe_ingredient_name_reviews,public.recipe_ingredient_name_mappings from public,anon,authenticated;
grant select on public.ingredient_catalog,public.ingredient_name_aliases,public.recipe_ingredient_name_reviews,public.recipe_ingredient_name_mappings to authenticated;
create policy read_ingredient_catalog on public.ingredient_catalog for select to authenticated using(true);
create policy read_ingredient_aliases on public.ingredient_name_aliases for select to authenticated using(true);
create policy read_ingredient_reviews on public.recipe_ingredient_name_reviews for select to authenticated using(true);
create policy read_ingredient_mappings on public.recipe_ingredient_name_mappings for select to authenticated using(true);

create function public.get_recipe_ingredient_availability(p_max_missing integer default 2,p_include_unresolved boolean default false)
returns table(recipe_id uuid,title text,required_count integer,matched_count integer,missing_count integer,unresolved_count integer,
 missing_ingredients text[],unresolved_ingredients text[],unrecognized_fridge_items text[],name_review_complete boolean,quantity_checked boolean,preparation_scope_checked boolean)
language plpgsql stable security invoker set search_path='' as $function$
begin
 if auth.uid() is null then raise exception 'An authenticated session is required' using errcode='42501'; end if;
 if p_max_missing is null or p_max_missing<0 or p_max_missing>100 or p_include_unresolved is null then raise exception 'Missing threshold must be between 0 and 100; unresolved flag must not be null' using errcode='22023'; end if;
 return query
 with own_stock as materialized (
  select f.name,f.preparation_state,a.canonical_key
  from public.fridge_items f left join public.ingredient_name_aliases a
   on a.alias_key=public.ingredient_name_key(f.name) and f.preparation_state=any(a.allowed_states)
  where f.user_id=auth.uid() and f.quantity>0
 ), stock as (select distinct canonical_key from own_stock where canonical_key is not null),
 eligible as materialized (select f.id from public.get_recipes() f),
 scoped as (
  select r.id,r.title,r.ingredients,
   (v.source_ingredients is not distinct from r.ingredients and v.source_steps is not distinct from r.steps
    and v.source_scope=coalesce(r.time_source->'selected_scenario','null'::jsonb)) as valid
  from eligible e join public.recipes r on r.id=e.id left join public.recipe_ingredient_name_reviews v on v.recipe_id=r.id
 ), needs as (
  select r.id,i.line,m.canonical_key,coalesce(m.status,'unknown') as status,coalesce(m.disposition,'required') as disposition
  from scoped r cross join lateral unnest(r.ingredients) with ordinality as i(line,line_index)
  left join public.recipe_ingredient_name_mappings m on m.recipe_id=r.id and m.line_index=i.line_index and m.source_text=i.line and r.valid
 ), known as (
  select distinct n.id,n.canonical_key,c.label,(s.canonical_key is not null) as present
  from needs n join public.ingredient_catalog c on c.key=n.canonical_key left join stock s on s.canonical_key=n.canonical_key
  where n.status='reviewed' and n.disposition='required'
 ), result as (
  select r.id,r.title,
   (select count(*)::integer from known k where k.id=r.id) as required_count,
   (select count(*)::integer from known k where k.id=r.id and k.present) as matched_count,
   (select count(*)::integer from known k where k.id=r.id and not k.present) as missing_count,
   case when coalesce(cardinality(r.ingredients),0)=0 then 1 else (select count(*)::integer from needs n where n.id=r.id and n.status='unknown') end as unresolved_count,
   array(select k.label from known k where k.id=r.id and not k.present order by k.label) as missing_ingredients,
   case when coalesce(cardinality(r.ingredients),0)=0 then array['No source ingredient list'] else array(select n.line from needs n where n.id=r.id and n.status='unknown' order by n.line) end as unresolved_ingredients
  from scoped r
 )
 select x.id,x.title,x.required_count,x.matched_count,x.missing_count,x.unresolved_count,x.missing_ingredients,x.unresolved_ingredients,
  array(select distinct s.name from own_stock s where s.canonical_key is null order by s.name),x.unresolved_count=0,false,false
 from result x where x.missing_count<=p_max_missing and (p_include_unresolved or x.unresolved_count=0)
 order by x.missing_count,x.title,x.id;
end $function$;
revoke all on function public.ingredient_name_key(text),public.get_recipe_ingredient_availability(integer,boolean) from public,anon,authenticated;
grant execute on function public.ingredient_name_key(text),public.get_recipe_ingredient_availability(integer,boolean) to authenticated;
comment on function public.get_recipe_ingredient_availability(integer,boolean) is 'Listed food ingredient-name presence only. Unknown mappings are separate from missing names. Existing get_recipes effort/allergen gates apply. Does not verify quantity, all equipment, preparation scope or allergy safety.';
notify pgrst,'reload schema';
commit;
