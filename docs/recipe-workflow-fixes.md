# Recipe workflow fixes (2026-10-20)

## Deployed RPC repair

Migration `20261020233201_fix_recipe_preference_rpcs.sql` replaces the stale
text-enum comparisons with numeric 1–10 comparisons. `get_recipe_ids` delegates
to `get_recipes`, so their filtering cannot diverge. Both original signatures,
defaults and result formats are retained. Both functions now use SECURITY
INVOKER and an empty search_path; all relation/function names are qualified.
Existing function grants and recipe data are retained.

No saved preferences: default queries browse all recipes, including unrated
ones. With saved preferences: NULL effort ratings do not qualify as matches.
Explicit time/difficulty/chopping limits are enforced even without preferences.
Unknown chopping is excluded when chopping is not allowed. Allergens are NOT
screened: there is still no reviewed recipe-allergen catalog. These RPCs do not
certify allergy safety.

The generated local filename was aligned with the exact version recorded by the
remote migration tool. Isolated Postgres tests use real RLS roles and synthetic
users, not production users. The legacy-function fixture reproduces the former
22P02 error on smallint preference columns.

```sh
node scripts/test-recipe-rpcs.mjs
```

## Local ingredient normalization draft

`data/recipes/nhlbi-ingredients.normalized.json` contains all 235 source material
lines across 25 recipes. The source JSON and cloud recipes were not rewritten.
Each occurrence has recipe ID + line index, original text, source URL, parsed
amount/unit, preparation terms, notes, candidate canonical ID, warnings and an
explicit unreviewed status. Repeated garlic lines in different parts of one
recipe remain separate occurrences, not a combined total.

Current coverage: 201 lines map through explicit aliases; 33 ingredient lines
remain unresolved (alternatives, compound ingredients or context-dependent
items); one line is equipment (wooden skewers). All mappings remain unreviewed,
not approved for allergy screening or automatic fridge matching. Fresh garlic
and garlic powder have different IDs. Fractions retain their stated units;
no volume/weight/clove conversions or substitutions are inferred. Alternatives
inside parentheses are also flagged and left unresolved, not just alternatives
in the main ingredient name.

```sh
node scripts/normalize-ingredients.mjs
node --test scripts/test-ingredient-normalization.mjs
```

## Connected session, preferences and recipe flow

`src/lib/anonymous-session.ts` safely reuses existing sessions and deduplicates
concurrent anonymous initialization. Two tests use the real Supabase SDK against
a local HTTP fixture (no production accounts created).

```sh
node --experimental-strip-types --test scripts/test-anonymous-session.mjs
```

After the user's explicit follow-up authorization, AuthProvider is mounted in
the root layout. The fridge reuses the same anonymous-session initializer; its
existing feature logic and design are preserved. Existing permanent sessions
are reused rather than replaced with guests. Anonymous sessions remain tied to
the current device/browser storage; clearing storage can lose access to them.

PreferencesProvider reads the current user's cloud preferences and uses the
existing atomic save_user_preferences RPC to save them. Loading/error states
block edits; failures are displayed and do not navigate to recipes or mark a
draft saved. Account-scoped helpers pin requests to the initiating user token.
The form resets on account changes. No old unscoped local draft is uploaded.

The recipe page waits for the session and cloud preferences. Saved preferences
use get_recipes; explicit unverified browsing reads the full catalog, including
unrated recipes. Failed filtered queries do not silently fall back to all
recipes. Both modes retain loading, retry, UUID detail navigation, and clear
notices that allergens are not screened. Unknown effort is never filled with a
default rating. Existing styling is retained.

The existing cardTitle text variant is included in its TypeScript union, and
the shared default container uses Colors.light.background instead of reading
a nonexistent Colors.background property.

## Internal trigger permissions

Migration 20261020234907_restrict_rls_trigger_execution.sql revokes EXECUTE on
public.rls_auto_enable() from PUBLIC, anon and authenticated. The ensure_rls
event trigger remains enabled. This closes the exposed SECURITY DEFINER
warning without disabling automatic RLS or changing tables/recipe records.

Legacy device-only preference drafts have not been uploaded to the cloud. No
bulk source-data replacement, new catalog tables, permission expansion, commit
or push was performed for this work.

## Verification

- 19 Node regression tests pass (recipe requests, errors/cancellation, explicit
  browse mode, session initialization and ingredient parsing/preservation).
- Isolated Postgres tests pass for atomic preference saves/RLS, numeric recipe
  filtering and seed idempotence against both supported list-column shapes.
- Full TypeScript check and focused ESLint checks pass.
- Cloud checks confirm both RPCs agree, 25 source imports remain valid, client
  roles cannot execute rls_auto_enable, and ensure_rls remains enabled.
- Local web smoke test against the real project: a disposable guest saved
  synthetic preferences (energy 1, dexterity 5, precision 5, no allergies),
  refreshed and recovered them, opened filtered results (2), switched to all
  recipes (29), and opened the NHLBI Chicken Creole details. This test guest
  and its preference row are retained; no teammate account was modified.
- Native iOS/Android devices and concurrent edits from another device were not
  exercised. Ingredient mappings still require human review; no allergy-safe
  recommendation is provided. Remaining advisor notices about guest access and
  password leak protection are separate from the repaired trigger permissions.
