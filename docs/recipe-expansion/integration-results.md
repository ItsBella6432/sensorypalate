# Reviewed recipe release — 2026-12-01

The shared Supabase project `nlfajqptyfwuimbpqhim` now contains **125 recipes**: the original 29 plus 96 reviewed expansion recipes. OpenCola remains held because its review explicitly requires further ingredient/dosing assessment.

## Verification

- Imported 96 recipes and 694 ingredient occurrences in one transaction. Every new recipe and occurrence has allergen status `unknown`; none receive allergy clearance.
- Original 29 recipe rows remain identical. Ordered JSON aggregate MD5 before and after: `5514d9c04868bdbf19550104aa00b942`.
- Live unrestricted `get_recipes()` returns 125. Explicit total-time filtering returns zero expansion recipes because their elapsed totals are unknown.
- Local Postgres tests cover all 96 release records, identical reruns, collision rollback, saved 3/3/3 preferences (10 matching new recipes) and allergy-restricted exclusion (zero new recipes).
- Real public API using the App data layer returns 125 recipes, 96 with release metadata; a new recipe detail loads original ingredients and time evidence.
- All 82 tests, TypeScript and lint on changed App files pass. Expo web bundle returns HTTP 200. Browser interaction and visual layout were not verified because browser access was unavailable in this chat.
- Supabase security advisor findings are unchanged from the baseline.

## App behavior

Cards and details distinguish preparation/cooking source values, estimates, ranges and unknowns. Details show waiting stages, selected preparation conditions, source limitations and Wikibooks attribution. A total is not inferred from potentially overlapping stages. Known upper bounds drive preparation/cooking sorting; unknowns sort last.

The existing filtered RPC signature and allergy gate are retained. The App enriches only IDs already returned by that RPC with original ingredient lines and timing metadata. It cannot add a recipe excluded by the RPC.

The generated database `hours`/`minutes` columns sum scalar preparation and cooking values. The first import attempt correctly rolled back because those columns cannot be inserted explicitly. The corrected importer omits them. Migration `reviewed_elapsed_time_guard` prevents their sum from being treated as elapsed time for records marked `not_computed_from_potentially_overlapping_stages`.

## Scope and remaining work

These are reviewed project estimates, not independent user validation. Allergen review is separate and remains incomplete. For users selecting any allergy restriction, new recipes remain excluded.

Original ingredient lines are authoritative. The legacy `ingredient_name` field stores those unparsed lines as occurrence identifiers for this release; quantity/unit fields remain NULL. They are **not canonical ingredient entities** and must not be treated as verified ingredient matches or quantitative analysis input. This avoids adopting known errors in the old provisional parser. Canonical ingredient matching and allergen annotation require a later reviewed mapping.

Release files are in `data/recipes/reviewed-expansion/`: the 97-candidate input (including the held record), the 96-record payload and the exact import SQL. Run `node scripts/build-reviewed-release.mjs` to regenerate. The importer rejects changed existing records and unexpected occurrences. Source-array edits also invalidate adopted ratings through the existing database trigger.

Supabase changes are live. App code and reproducible release files are maintained on the `recipe-expansion-review` branch; deployment of the App is separate from updating Supabase. The remaining 3,722 expansion records, including OpenCola, have not been published by this release.

## Follow-up: align instructions with reviewed scope

The App now displays Barbecue Sauce (Sweet) as one sauce-making step plus three separately labelled optional meat-serving steps. The ratings and estimates apply only to the sauce, with optional minced garlic selected; meat preparation/baking and cooling/storage are excluded. Original database ingredients, instructions, ratings and timing evidence remain unchanged. The presentation checks the expected source instructions and rejects a changed source instead of silently reusing the grouping.

The main page gives a short scope statement; additional review notes are expandable. Legacy copy that combined effort and allergen review is removed from the display. Effort ratings are labelled as project estimates without user validation, while incomplete allergen information has a separate notice. Titles such as “20-Minute Chicken Creole” retain their source name and explain that the title is not a verified total duration.

Browser checks confirmed the sauce grouping, review-note toggle and corrected NHLBI wording. The regression suite now contains 86 passing tests.

## Main synchronization

Merged main through `e114044` into the expansion branch. Resolved the detail-page and card conflicts by retaining main's guided cooking, timer/progress display, accessible rating layout and Expo 58 dependency versions alongside the expansion's timing ranges, source notices and sauce-only scope. Optional meat instructions remain outside the active cooking sequence. Cards ignore saved progress whose step count differs from the current preparation.

After installing the locked Expo 58 dependencies, all 87 tests and TypeScript pass. Full ESLint reports zero errors and two warnings (generated router types and an unused value in main's themed-text component). Browser verification shows one active sauce step with its 10–15 minute timer, plus three separately labelled optional meat instructions. This synchronization does not modify Supabase data or main directly.

## Scope change — data only

At the owner's request this branch no longer modifies App code. `src/`, `package.json` and `package-lock.json` are identical to `dev-branch` (Expo 57); the display work described above (timing ranges, scope notices, sauce grouping, fridge coverage UI) is not included and is left to the frontend teammates. The branch now contains only data, scripts, documentation and additive Supabase migrations. `get_recipes` keeps its signature; reviewed recipes may have null preparation/cooking hours, which the existing client already displays as unknown. All 80 data tests, TypeScript and ESLint pass.

## Withdrawn recipes (2026-12-02)

Grilled Dog was withdrawn from the reviewed expansion because it was inappropriate for the app, and Recipe Two, Recipe Three, and Recipe Four were placeholders.
