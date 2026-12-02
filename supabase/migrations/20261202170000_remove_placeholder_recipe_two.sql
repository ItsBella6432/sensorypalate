-- Remove the test recipe and its unused ingredient names.
-- Block concurrent recipe ingredient writes until the orphan check and delete finish.
-- supabase db push (CLI 3.x) adds no transaction: run these statements atomically.
begin;

lock table public.recipe_ingredients in share row exclusive mode;

delete from public.recipes as r
where r.id = '22c5f420-d50d-45b4-980e-be94599169d3'::uuid
  and r.title = 'Recipe Two'
  and r.overview = 'This is a second recipe stored'
  and not exists (
    select 1 from recipe_data.recipe_demo_variants as v where v.recipe_id = r.id
  );

delete from public.ingredients as i
where i.name in (
    'Another Ingredient',
    'another',
    'and this',
    'and this one too',
    'and some very long complex and precise ingredient name too'
  )
  and not exists (
    select 1 from public.recipe_ingredients as ri where ri.ingredient_name = i.name
  );

commit;
