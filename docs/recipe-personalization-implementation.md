# Recipe data and preference ranking — Shenguo

Update 2026-11-12: the subsequent `project-semantic-v1` release adopts content-reviewed project estimates for all 25 NHLBI recipes. See [per-recipe ratings and reasoning](nhlbi-project-ratings.md). All 25 now appear in the live recipe RPC; 13 meet uniform capacity 5 before allergen filtering. The earlier coverage/remaining-work notes below describe the state before that release. Independent human/user calibration is still not claimed.

## Delivered scope

- Quantity normalization: `quantity_value` (numeric), `quantity_max` (numeric range upper bound), and `unit_canonical` are generated from the existing text fields in `public.recipe_ingredients`. Editing the source fields regenerates these values automatically. The former five-character quantity limit is removed.
- Presentation: recipe lists and details share fraction/unit formatting through `toRecipe`. For example, `1½ C` becomes `1 1/2 cups`; units are pluralized for display when the amount is above 1, while the parsed `unit` stays canonical. Original database strings and the complete ingredient/preparation/alternative text remain available. No weight-to-volume conversion or ingredient substitution is inferred. Fresh garlic and garlic powder stay distinct.
- Data correction: Grilled Tuna With Chickpea and Spinach Salad uses **half a 10 oz bag** of spinach. The previous structured entry said `10 oz (½ bag)`. A guarded migration restores `½ bag (10 oz)` without renaming the ingredient or affecting its allergen relation.
- Preference ranking: the recipe page retains the shared `get_recipes` RPC for user-specific filtering, then applies the capacity/coverage gate and lower-relative-effort ordering. The former Difficulty sorting bug (sorting by dexterity) is corrected. Sorting no longer reloads the database.
- Data science: the existing traceable recipe feature extraction/candidate scoring pipeline is evaluated across every integer energy/dexterity/precision capacity combination, 1–10. The reproducible result is in `recipe-ranking-evaluation.json`.

## Ranking contract

1. Known user allergens are excluded by the existing server RPC.
2. When allergies are selected, `allergy_free` must be true. In this RPC that flag means **all ingredients have an allergen annotation**, not that a recipe is universally allergen-free. Incomplete coverage is excluded from personalized results.
3. All three effort ratings must be integer values 1–10 and individually no greater than the corresponding user limit. Missing values are never replaced with zero. Recipes with empty ingredients or directions are not recommended.
4. Among eligible recipes, sort ascending by `(energy / energyLimit + dexterity / dexterityLimit + precision / precisionLimit) / 3`. Ties use title then ID. Other explicit sort choices remain available.

The equal weights and numeric distances on the ordinal 1–10 scales are prototype assumptions. This is an explainable rule-based ranking baseline, not trained ML, a measured physical effort scale, or a clinically validated accessibility assessment. An easy dimension cannot compensate for exceeding a hard limit in another dimension.

## Data coverage and evaluation

Read-only snapshot captured from the group project on 2026-11-12: 29 recipes, 256 recipe/ingredient rows. After migration, 232 rows have numeric quantities, one has a numeric range, and 203 have recognized canonical units. Every non-null existing quantity parsed successfully. The other 24 quantities remain unspecified; descriptive sizes and missing units remain null rather than being guessed.

Only four live catalog records have complete effort ratings; some are team test records. The 25 NHLBI originals still have null live ratings. They remain browseable but are not silently promoted into personalized results with fabricated ratings. Existing versioned candidate demos remain separate.

Offline evaluation of the 25 candidate demo variants: 21 have all three usable candidate scores, four remain incomplete. Across 1,000 capacity profiles there are 240 distinct ordered result sets and zero eligibility monotonicity violations. With uniform capacity 3/5/10, respectively 2/8/21 variants pass. These are coverage/sensitivity results, not recommendation accuracy or user-validation results. Allergens are not evaluated in this candidate-score experiment; the separate RPC integration test exercises known-allergen exclusion and unknown-coverage rejection.

## Integration and verification

Migration `20261112191828_ingredient_amounts_v1.sql` is applied to project `nlfajqptyfwuimbpqhim`; its filename matches the hosted migration history. It was created through the CLI, tested locally on the captured catalog, then applied through the Supabase SQL integration. The existing tables, RLS policies, authenticated read permissions, recipe IDs, and allergen joins remain in place.

Reproduce checks from the repository root:

```powershell
node --experimental-strip-types --test scripts/test-*.mjs
node node_modules/typescript/bin/tsc --noEmit
node --experimental-strip-types scripts/evaluate-recipe-ranking.mjs
node node_modules/expo/bin/cli export --platform web
```

The database test preserves all 256 original rows/fields except the guarded spinach correction, checks fraction/range parsing and generated-column updates, and verifies anonymous callers cannot execute the new parsing helpers. The RPC integration test loads the team's current ingredient migration and the new migration together. Frontend/database parsing share tested numeric semantics while ingredient text remains the display source.

## Remaining work requiring evidence

- Independently review and calibrate the NHLBI effort ratings before enabling them as live recommendation ratings. The implementation does not assert that generated candidate scores are validated.
- Collect user judgments or task-completion observations to compare the baseline ranking with alphabetical or single-score sorting. Report coverage and usefulness separately; do not call the offline sensitivity check an accuracy test.
- The group should classify/remove its placeholder recipes before a production demo. They are not deleted by this change.
- List filtering currently uses the team's structured ingredient RPC, while detail/all-catalog reads use the source arrays. Both now share formatting, but the group's existing manual ingredient edits can still differ semantically from source text. The spinach discrepancy is corrected; this change does not automatically rewrite ingredient identities or alternative choices.
- Existing Supabase advisories include two teammate trigger functions without fixed `search_path`; this change's functions explicitly set it and are security invoker. See [Supabase function search-path guidance](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable). Existing anonymous-session and password-policy notices are unchanged.

No GitHub push is part of this task. Device/browser interaction and independent user testing are separate from TypeScript, SQL, transport tests, and the web build.
