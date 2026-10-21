# Versioned recipe demo implementation

Spec: recipe-data-release-plan.md. The project owner requested direct self-review
and implementation on 2026-10-21; execute inline without another approval loop.
No commit/push or teammate-screen changes are included.

## Contract and decisions

- Preserve public.recipes and both existing filtering RPCs byte-for-byte.
- Use recipe_data.recipe_demo_variants, unique (recipe_id, variant_version).
- Publish only explicitly labelled demo records; candidate scores never become
  approved ratings. Independent human/user validation stays false.
- Ruling: use a non-exposed schema plus SECURITY INVOKER RPC and row-level
  SELECT grants for published demos. Invoker needs schema usage/table SELECT;
  RLS hides drafts and stale originals. This replaces the earlier blanket
  client-SELECT revocation suggestion, avoiding any privileged definer code.
- Imports are atomic, idempotent for identical contents, and reject same-version
  conflicts. Changing source recipes hides stale variants. Clients cannot write.
- All work occurs in the existing isolated staging directory before scoped copy.

## Tasks / ledger

- [x] 1. Self-review generated 25 variants and source mappings; lock inputs.
- [x] 2. Write failing database tests; implement CLI-generated migration,
  reproducible import generator and immutable-version protections; verify locally.
- [x] 3. Write failing client tests; add independent typed RPC reader, not screens.
- [x] 4. Fresh review before deployment; address critical/important findings.
- [x] 5. Apply migration and import through the scoped Supabase connector; verify
  public-key reads, RLS, idempotency, original-data/RPC fingerprints and advisors.
- [x] 6. Record actual deployed migration version, commands, verification and
  limitations. Preserve all existing dirty files; no automatic commit/push.

Review focus: stale source; same-version conflict/concurrent insert; unpublished
draft access; candidate/approved confusion; mutation of originals or old RPCs.

Predeployment review: one important URL-boundary issue reproduced (suffix/query
changes passed substring comparison), fixed by exact source-URL line equality
in RLS, RPC and importer with a red/green database regression test. Missing JSON
safety fields also fail closed via COALESCE(..., false), not nullable CHECKs.
Actual multi-connection races are not exercised by PGlite; importer serializes
with an advisory transaction lock and verifies the saved row after conflict.

Live integration finding: GET RPC serializes explicit null UUID as text "null"
(Postgres 22P02). The collection reader now omits p_recipe_id so the SQL default
applies; a red/green client contract test covers the omission. No permission or
database signature was relaxed to work around it.

Deployment: MCP migration version 20261021225443, local CLI-generated migration
renamed to match remote history. 25 v1.0.0 records imported and reimported;
whole-row fingerprint unchanged on reimport. Original29 recipe rows and old2
RPC definitions match their preflight fingerprints. Public-key real client
read/list/detail/version checks pass; internal schema is not exposed. Rolled-back
publication test verifies anon hides the disabled row; both app roles cannot
write. Existing five security WARNs unchanged, documented with remediation links.
No actual multi-connection race test or UI end-to-end test; no screens changed.
