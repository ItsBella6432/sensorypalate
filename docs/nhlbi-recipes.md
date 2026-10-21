# NHLBI recipes

`data/recipes/nhlbi-recipes.json` contains 25 recipes from official NHLBI pages.
Each includes source URL, attribution, original ingredients, directions, reported
times, available nutrition, and raw source fields. Images and logos are excluded.

Collection: https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes
Reuse policy: https://www.nhlbi.nih.gov/about/contact/trademark-branding-and-logo

Disability-related scores and allergens are null and marked unreviewed. Null does
not mean allergen-free or low effort. Source times may omit waiting/chilling;
those instructions remain in the original steps. No safety certification is claimed.

The existing recipes table's total hours/minutes columns are generated. The seed
omits them. Source attribution and URL are appended to overview because the
existing table has no separate provenance columns. Full metadata stays in JSON.

`node scripts/import-nhlbi-recipes.mjs` validates JSON and generates
`supabase/seeds/nhlbi-recipes.sql`. The seed adds missing source-derived IDs using
ON CONFLICT DO NOTHING, without updating existing recipes or changing permissions.
Repeat-import and existing-row preservation tests pass for text[] and jsonb lists
and generated time columns using an isolated PGlite database.

## Hosted import verified (2026-10-14)

All 25 records were imported into project `nlfajqptyfwuimbpqhim` using the
authenticated Supabase SQL MCP connection. The public client key remains unable
to insert recipes; no anonymous-write permissions were added.

The owner approved the remote migration
`allow_unknown_recipe_accessibility_annotations`, which changes only these five
columns to allow NULL. Existing defaults, range checks, time columns, RLS,
policies, and grants were retained:

```sql
alter table public.recipes
  alter column difficulty drop not null,
  alter column energy drop not null,
  alter column dexterity drop not null,
  alter column "precision" drop not null,
  alter column chopping drop not null;
```

This prerequisite must be applied before running the seed against a database
whose annotation columns are still NOT NULL. Pass explicit NULL for unreviewed
annotations: omitting them uses the existing defaults (1 / false), which are not
evidence-based annotations for these source recipes.

Verification: `node scripts/verify-nhlbi-recipes.mjs` read all 25 records through
the public Data API and compared title, overview (including source attribution),
ingredients, and steps with the local dataset. Result: expected 25, imported 25,
status verified. The database contains 29 recipes in total; all four pre-existing
rows were compared in full and are unchanged. RLS, policies, and table grants
also match the pre-import snapshot, and all five CHECK constraints remain.

Accessibility ratings and allergen annotations are still unreviewed, not safe or
low-effort by default. No frontend integration or ranking behavior was changed.

The initial import left frontend files unchanged. In the subsequent approved
integration, the recipe list, card, and detail screens were connected to this
table. See `docs/recipe-data-integration.md`. Auth, preferences, and fridge
behavior are unchanged, and suitability filtering remains intentionally deferred.
