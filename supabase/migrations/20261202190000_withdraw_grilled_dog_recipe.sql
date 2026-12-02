-- Withdraw Grilled Dog and let foreign keys cascade to its ingredient records.
-- supabase db push (CLI 3.x) adds no transaction: run these statements atomically.
begin;

delete from public.recipes as r
where r.id = '323d4978-df06-5e5e-8dfa-513a09571604'::uuid
  and r.title = 'Grilled Dog'
  and not exists (
    select 1 from recipe_data.recipe_demo_variants as v where v.recipe_id = r.id
  );

commit;
