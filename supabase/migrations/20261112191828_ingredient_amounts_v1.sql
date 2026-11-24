-- Add numeric projections without renaming ingredients or losing original text.
begin;
create function public.ingredient_amount_v1(raw text)
returns numeric[] language plpgsql immutable strict security invoker
set search_path = '' as $$
declare
  parts text[]; part text; m text[]; n numeric; values_ numeric[] := '{}';
  glyphs text[] := array['¼','½','¾','⅓','⅔','⅛','⅜','⅝','⅞','⅙','⅚'];
  replacements text[] := array['1/4','1/2','3/4','1/3','2/3','1/8','3/8','5/8','7/8','1/6','5/6'];
  i integer;
begin
  if length(raw)>128 then return null; end if;
  parts := regexp_split_to_array(btrim(raw), '\s*[-–—]\s*');
  if cardinality(parts) not between 1 and 2 then return null; end if;
  foreach part in array parts loop
    for i in 1..cardinality(glyphs) loop
      part := replace(part,glyphs[i],' '||replacements[i]);
    end loop;
    part := btrim(part);
    if part ~ '^\d+(\.\d+)?$' then n := part::numeric;
    else
      m := regexp_match(part,'^(?:(\d+)\s+)?(\d+)/(\d+)$');
      if m is null or m[3]::numeric=0 or m[2]::numeric>=m[3]::numeric then return null; end if;
      n := coalesce(m[1]::numeric,0) + m[2]::numeric/m[3]::numeric;
    end if;
    if n<=0 then return null; end if;
    values_ := array_append(values_,n);
  end loop;
  if cardinality(values_)=2 and values_[2]<values_[1] then return null; end if;
  return values_;
end $$;

create function public.ingredient_unit_v1(raw text)
returns text language sql immutable strict security invoker set search_path = '' as $$
  select '{"c":"cup","cup":"cup","cups":"cup","tablespoon":"tbsp","tablespoons":"tbsp","tbsp":"tbsp","teaspoon":"tsp","teaspoons":"tsp","tsp":"tsp","ounce":"oz","ounces":"oz","oz":"oz","pound":"lb","pounds":"lb","lbs":"lb","lb":"lb","gram":"g","grams":"g","g":"g","kilograms":"kg","kg":"kg","milliliters":"ml","ml":"ml","liters":"l","l":"l","clove":"clove","cloves":"clove","can":"can","cans":"can","bag":"bag","bags":"bag","box":"box","boxes":"box","carton":"carton","cartons":"carton","stalk":"stalk","stalks":"stalk","fillet":"fillet","fillets":"fillet","drop":"drop","drops":"drop"}'::jsonb ->> split_part(lower(btrim(raw)), ' ', 1);
$$;

revoke all on function public.ingredient_amount_v1(text), public.ingredient_unit_v1(text) from public,anon;
grant execute on function public.ingredient_amount_v1(text), public.ingredient_unit_v1(text) to authenticated;

alter table public.recipe_ingredients
  alter column ingredient_quantity type text,
  add column quantity_value numeric generated always as ((public.ingredient_amount_v1(ingredient_quantity))[1]) stored,
  add column quantity_max numeric generated always as ((public.ingredient_amount_v1(ingredient_quantity))[2]) stored,
  add column unit_canonical text generated always as (public.ingredient_unit_v1(ingredient_unit)) stored;
comment on column public.recipe_ingredients.quantity_value is 'v1 numeric amount, or range lower bound. Null means absent/unparsed, never zero. Original ingredient_quantity remains authoritative.';
comment on column public.recipe_ingredients.quantity_max is 'v1 upper bound for a range; null for a single amount. No mass/volume or package conversions.';
comment on column public.recipe_ingredients.unit_canonical is 'v1 recognized unit alias; null for unrecognized/descriptive units. Preserve ingredient_unit.';

-- Source says half of a 10 oz bag, not 10 oz. Guard the exact original fields
-- so a teammate's intervening correction is never overwritten.
update public.recipe_ingredients ri
set ingredient_quantity='½', ingredient_unit='bag (10 oz)'
from public.recipes r
where ri.recipe_id=r.id
  and r.title='Grilled Tuna With Chickpea and Spinach Salad'
  and '½ bag (10 oz) leaf spinach, rinsed and dried'=any(r.ingredients)
  and ri.ingredient_name='leaf spinach, rinsed and dried'
  and ri.ingredient_quantity='10' and ri.ingredient_unit='oz (½ bag)';
commit;
