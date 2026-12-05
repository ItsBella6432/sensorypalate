-- Empty placeholder recipes can appear as matches for an empty fridge.
delete from public.recipes as r
using (values
  ('54783d35-baeb-482b-b52c-af51a0db173d'::uuid, 'Recipe Three'),
  ('ada54d0d-c5f0-4756-b919-5b7c2ef7e496'::uuid, 'Recipe Four')
) as target(id, title)
where r.id = target.id
  and r.title = target.title
  and coalesce(cardinality(r.ingredients), 0) = 0
  and not exists (
    select 1 from public.recipe_ingredients as i where i.recipe_id = r.id
  );
