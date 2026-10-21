-- Internal event trigger only: clients must not execute this definer function.
-- The ensure_rls event trigger and automatic RLS protection remain enabled.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
