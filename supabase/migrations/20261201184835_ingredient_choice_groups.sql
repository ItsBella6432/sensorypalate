begin;
create table public.recipe_ingredient_requirement_options (
 recipe_id uuid not null,
 line_index integer not null,
 group_index integer not null check(group_index>0),
 canonical_key text not null references public.ingredient_catalog(key),
 primary key(recipe_id,line_index,group_index,canonical_key),
 foreign key(recipe_id,line_index) references public.recipe_ingredient_name_mappings(recipe_id,line_index) on delete cascade
);
create index ingredient_requirement_options_canonical on public.recipe_ingredient_requirement_options(canonical_key);
alter table public.recipe_ingredient_requirement_options enable row level security;
revoke all on public.recipe_ingredient_requirement_options from public,anon,authenticated;
grant select on public.recipe_ingredient_requirement_options to authenticated;
create policy read_ingredient_requirement_options on public.recipe_ingredient_requirement_options for select to authenticated using(true);
comment on column public.recipe_ingredient_name_mappings.canonical_key is 'Representative name key for compatibility. Availability uses requirement option groups when present; this key alone does not select one source alternative.';
create or replace function public.get_recipe_ingredient_availability(p_max_missing integer default 2,p_include_unresolved boolean default false)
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
  select r.id,i.line,i.line_index,m.canonical_key,coalesce(m.status,'unknown') as status,coalesce(m.disposition,'required') as disposition
  from scoped r cross join lateral unnest(r.ingredients) with ordinality as i(line,line_index)
  left join public.recipe_ingredient_name_mappings m on m.recipe_id=r.id and m.line_index=i.line_index and m.source_text=i.line and r.valid
 ), choice_options as (
  select n.id,n.line_index,p.group_index,p.canonical_key from needs n join public.recipe_ingredient_requirement_options p on p.recipe_id=n.id and p.line_index=n.line_index
  where n.status='reviewed' and n.disposition='required'
  union all
  select n.id,n.line_index,1,n.canonical_key from needs n where n.status='reviewed' and n.disposition='required'
   and not exists(select 1 from public.recipe_ingredient_requirement_options p where p.recipe_id=n.id and p.line_index=n.line_index)
 ), option_groups as (
  select o.id,o.line_index,o.group_index,array_agg(o.canonical_key order by o.canonical_key) as option_keys,
   string_agg(c.label,' or ' order by o.canonical_key) as label,bool_or(s.canonical_key is not null) as present
  from choice_options o join public.ingredient_catalog c on c.key=o.canonical_key left join stock s on s.canonical_key=o.canonical_key
  group by o.id,o.line_index,o.group_index
 ), known as (
  select distinct g.id,g.option_keys,g.label,g.present from option_groups g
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
notify pgrst,'reload schema';
commit;
