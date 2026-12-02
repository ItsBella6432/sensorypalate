begin;
create function public.get_recipe_fridge_coverage(p_assume_pantry boolean default true,p_browse_all boolean default false)
returns table(recipe_id uuid,title text,required_count integer,matched_count integer,missing_count integer,unresolved_count integer,
 missing_ingredients text[],unresolved_ingredients text[],unrecognized_fridge_items text[],name_review_complete boolean,quantity_checked boolean,preparation_scope_checked boolean,assumed_ingredients text[],suitability_filtered boolean)
language plpgsql stable security invoker set search_path='' as $function$
declare pantry_keys constant text[]:=array['water','salt','olive-oil','vegetable-oil','canola-oil','cooking-oil','cooking-spray','black-pepper','white-pepper'];
begin
 if auth.uid() is null then raise exception 'An authenticated session is required' using errcode='42501'; end if;
 if p_assume_pantry is null or p_browse_all is null then raise exception 'Coverage flags must not be null' using errcode='22023'; end if;
 return query
 with own_stock as materialized (
  select f.name,f.preparation_state,a.canonical_key
  from public.fridge_items f left join public.ingredient_name_aliases a
   on a.alias_key=public.ingredient_name_key(f.name) and f.preparation_state=any(a.allowed_states)
  where f.user_id=auth.uid() and f.quantity>0
 ), stock as (select distinct canonical_key from own_stock where canonical_key is not null),
 eligible as materialized (select r.id from public.recipes r where p_browse_all union all select f.id from public.get_recipes() f where not p_browse_all),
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
  select distinct g.id,g.option_keys,g.label,g.present,(p_assume_pantry and g.option_keys && pantry_keys) as pantry from option_groups g
 ), result as (
  select r.id,r.title,
   (select count(*)::integer from known k where k.id=r.id and not k.pantry) as required_count,
   (select count(*)::integer from known k where k.id=r.id and not k.pantry and k.present) as matched_count,
   (select count(*)::integer from known k where k.id=r.id and not k.pantry and not k.present) as missing_count,
   case when coalesce(cardinality(r.ingredients),0)=0 then 1 else (select count(*)::integer from needs n where n.id=r.id and n.status='unknown') end as unresolved_count,
   array(select k.label from known k where k.id=r.id and not k.pantry and not k.present order by k.label) as missing_ingredients,
   case when coalesce(cardinality(r.ingredients),0)=0 then array['No source ingredient list'] else array(select n.line from needs n where n.id=r.id and n.status='unknown' order by n.line) end as unresolved_ingredients
  from scoped r
 )
 select x.id,x.title,x.required_count,x.matched_count,x.missing_count,x.unresolved_count,x.missing_ingredients,x.unresolved_ingredients,
  array(select distinct s.name from own_stock s where s.canonical_key is null order by s.name),x.unresolved_count=0,false,false,case when p_assume_pantry then array(select distinct c.label from choice_options o join public.ingredient_catalog c on c.key=o.canonical_key where o.id=x.id and o.canonical_key=any(pantry_keys) order by c.label) else array[]::text[] end,not p_browse_all
 from result x
 order by x.missing_count,x.title,x.id;
end $function$;
revoke all on function public.get_recipe_fridge_coverage(boolean,boolean) from public,anon,authenticated;
grant execute on function public.get_recipe_fridge_coverage(boolean,boolean) to authenticated;
comment on function public.get_recipe_fridge_coverage(boolean,boolean) is 'Descriptive own-fridge ingredient-name coverage, with explicit pantry assumptions and unknowns. Browse-all mode does not apply suitability gates and must not be used as saved-preference recommendations. Quantities, preparation scope and allergy safety are not certified.';
notify pgrst,'reload schema';
commit;
