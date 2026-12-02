# Ingredient availability: database handoff

The database now supports exact, curated ingredient-name matching between a signed-in user's fridge and eligible recipes. It does not change the App screens; the teammate building fridge filtering can use the RPC below.

## Call from the existing signed-in client

```ts
const { data, error } = await supabase.rpc('get_recipe_ingredient_availability', {
  p_max_missing: 2,
  p_include_unresolved: false,
});
```

The threshold is inclusive: this returns recipes with **at most two confirmed unmatched ingredient names**. It first applies the existing `get_recipes()` effort and allergy restrictions. It reads only `auth.uid()`'s positive-quantity fridge rows; there is no user-ID argument. A guest authenticated through Supabase anonymous sign-in has its own UID and follows the same ownership rules.

Each row includes `recipe_id`, `title`, `required_count`, `matched_count`, `missing_count`, `missing_ingredients`, `unresolved_count`, `unresolved_ingredients`, `unrecognized_fridge_items`, `name_review_complete`, `quantity_checked` and `preparation_scope_checked`.

- `required_count` counts distinct known requirement groups, not quantities or source lines. Repeated salt entries count once. A source's “lemon juice or vinegar” is one group satisfied by either option. “Parsley and lemon” is two required groups; having only one is insufficient.
- Unknown or ambiguous source names are **unresolved**, not confirmed missing or matched. They are excluded by default. Use `p_include_unresolved: true` only for review/debugging, not as an automatic recommendation mode.
- Only display a match percentage when `name_review_complete` is true and `required_count > 0`.
- `unrecognized_fridge_items` means unknown aliases or unsupported preparation states for this user's stock. It never includes another user's item names.
- `quantity_checked` and `preparation_scope_checked` are always false in this version. Having some flour does not establish that the user has enough flour. Matching water does not establish that it is already warm. Tools are outside this food-name check.
- Keep the existing recipe suitability and allergen messages. These name mappings do not verify allergen safety or make the source's preparation conditions true.

## Mapping rules and scope

Case, outer whitespace, repeated spaces and nonbreaking spaces are normalized. Other spelling differences require explicit aliases: catsup and ketchup match, but fuzzy spelling, arbitrary substitutions and unit conversion are not used. Garlic powder is distinct from fresh garlic. Raw ingredients such as quinoa, garlic and celery reject cooked/frozen stock; explicit forms require the corresponding curated alias. A generic name is not expanded into all varieties.

The first snapshot covers all 125 public recipes. Of these, 123 have nonempty ingredient lists and step arrays; two placeholder records have no usable source list. There are 950 source ingredient occurrences. Initial decisions cover 75 occurrences (including three explicit optional/equipment exclusions), using 54 canonical name entries and 87 aliases. Twelve recipes have every listed food ingredient mapped or explicitly excluded; the others remain partial/unknown. “Complete” here refers only to listed food-name mapping, not all preparation dependencies.

The sauce's reviewed preparation selects minced garlic; peanut sauce selects rice vinegar and omits optional cayenne; cold Dalgona coffee includes ice. These decisions are tied to the retained preparation scope. Source-explicit alternatives are retained as option groups. Unspecified red pepper, vanilla, pepper and thyme forms remain unresolved where the source does not identify them. No allergen mappings are inherited.

## Tables and maintenance

- `ingredient_catalog`: canonical name keys and labels. Separate from the legacy `ingredients` table, whose names may contain complete source lines.
- `ingredient_name_aliases`: exact normalized stock aliases, canonical keys and allowed fridge preparation states.
- `recipe_ingredient_name_reviews`: source ingredient array, steps and selected preparation scope for each reviewed snapshot.
- `recipe_ingredient_name_mappings`: one-based source line index, preserved text, name decision, required/excluded status and explanation.
- `recipe_ingredient_requirement_options`: required group number within a source line and permitted canonical options. Every group is required; any one member satisfies that group. The parent mapping's `canonical_key` is a compatibility representative, not a selected source alternative. **Use the availability RPC to compute matches**, rather than joining only the representative key.

Authenticated clients can read this public recipe metadata but cannot write it. All five tables have RLS. The RPC is security invoker, with a fixed search path; existing own-fridge policies still apply. No user stock or account data is included in the committed snapshot.

If source ingredients, steps, selected scope or an occurrence's text change, old mappings stop counting as matches. Source arrays are compared exactly. The builder also checks a SHA-256 fingerprint before reusing curated positional decisions. Seed import is transactional, permits identical reruns and rejects collisions or source drift. It can promote only untouched unknown rows to reviewed decisions after checking their exact source snapshot. Existing reviewed rows and populated option groups cannot silently be rewritten.

Edit `data/ingredients/curated-names.mjs` after reviewing the exact source lines. Update reviewed fingerprints only after checking source changes. Run:

```sh
node scripts/build-ingredient-mappings.mjs
node --experimental-strip-types --test scripts/test-ingredient-matching-db.mjs
```

The generated `name-mappings.json` and `import-name-mappings.sql` are the reviewable import artifacts. Keep uncertain requirements unresolved. Adding a name mapping must never silently confirm allergens, quantities or interchangeable preparation forms.

Apply both `ingredient_name_matching` and `ingredient_choice_groups` migrations before running the current seed. The availability RPC's arguments and response fields are unchanged, so the frontend call above still works.

## Deployment verification — 2026-12-01

Migration and seed are live on the shared Supabase project. A read-only authenticated-role smoke test with an unused synthetic UID returns 12 name-complete recipes at a maximum of 100 missing names. No test accounts, fridge entries or notifications were created. All 125 recipe rows are unchanged: their ordered JSON aggregate MD5 remains `facb514377985fe42da268a4d3e2f987`.

Live checks confirm 54 canonical entries, 87 aliases, 123 source snapshots and 950 occurrence records (75 reviewed, 875 unknown). All four new tables have RLS. Authenticated clients cannot insert aliases, unsigned clients cannot call the availability RPC, and the RPC does not use security definer. The local regression suite additionally checks cross-user isolation, name/form distinctions, missing thresholds, unresolved names, source drift, transactional import collisions and the existing effort/allergen gates.

## Main-meal follow-up — 2026-12-01

Current coverage is **137 canonical name entries, 244 aliases and 221 reviewed source occurrences**, with 729 occurrences still unresolved. Name-complete recipes increased from 12 to **27**: fourteen main meals and Paneer were added. Fifteen main meals were inspected; Baked Tilapia With Tomatoes retains an unresolved thyme form. The complete cohort and unresolved lines are recorded in `data/ingredients/main-meal-review-summary.json`.

Source follow-up resolved Paneer as an explicit lemon-juice-or-vinegar group. The three other nearly complete recipes retain their uncertain red pepper, pepper or vanilla form; the evidence and limitations are in `data/ingredients/source-follow-up.json`. These unknowns are not treated as confirmed missing or present.

The updated regression tests exercise a roll-forward from the original 75 reviewed occurrences; identical reimports; rollback on option-group changes; a main meal with exactly 0, 1 and 2 missing groups; either/both alternatives; combined parsley-and-lemon requirements; raw/cooked stock; and all previous user, effort and allergy restrictions. They do not create live user accounts or alter users' fridges.

Production verification returns all 27 name-complete recipes at an unrestricted missing-name threshold for an unused test UID with empty stock. Paneer has two requirements, with its acid group labelled “Lemon juice or Vinegar.” All 125 original recipe rows remain unchanged (same aggregate MD5 above). The new option table has RLS and no client write privilege. The frontend still needs the teammate's filtering UI; this release changes only database support and review artifacts.

## Coverage RPC for the frontend — 2026-12-01

This branch adds the database function `get_recipe_fridge_coverage(p_assume_pantry boolean default true, p_browse_all boolean default false)` (migration `20261202002026_recipe_fridge_coverage.sql`). **It is not called by the App.** The frontend, including the existing fridge matching in `src/lib/fridge-match.ts`, is owned by the frontend teammates and is unchanged by this branch; they can decide whether and how to adopt this RPC. The older availability RPC remains compatible.

The RPC returns coverage for every eligible recipe, including unresolved names. It adds `assumed_ingredients` and `suitability_filtered` to the availability fields. It is authenticated-only, security invoker, and reads only the caller's fridge. A client should validate the counters and unknown counts rather than treat an error or unknown result as a complete match.

The remainder of this section describes the matching policy as it was prototyped against this RPC; it is a suggestion for the frontend, not shipped behaviour.

In saved-preference mode, the existing effort/allergen gates apply first, and only name-complete recipes can pass the ingredient filter. The missing allowance defaults to 25% and rounds up over distinct required AND/OR groups. Below 100%, the allowance is capped at `required_count - 1` so a recipe with counted ingredients needs at least one actual match. At 100%, zero matches are allowed, but unknown names still do not qualify. A name-complete recipe with no counted groups can pass on the explicitly shown pantry assumptions alone.

Pantry assumptions are on by default and can be turned off. Only reviewed water, salt, olive/vegetable/canola/generic cooking oil, cooking spray, black pepper and white pepper names qualify. An ambiguous “pepper” stays unresolved. A pantry option can satisfy its OR group; separate AND groups remain required. Recipe cards identify the assumed names. Optional/excluded ingredients do not contribute to the denominator.

Browse-all mode retains all recipes and labels incomplete matching. Its coverage has `suitability_filtered=false` and must not be used as personalized recommendations. Details use this descriptive mode and carry the card's pantry option in navigation. Both surfaces describe name matches and unmatched names, without claiming enough quantity or suitable preparation state. Source preparation forms remain distinct in the database, but fine-grained preparation adequacy is not certified.

No recipe data was added or changed by this integration. Live verification found 125 recipes, 27 name-complete recipes, and the same before/after full-row JSON aggregate MD5 (`9410eb35bd26f05893310afb4d4da496`, using `row_to_json`, unlike the earlier JSONB fingerprint). With empty stock, Quinoa (Cooked) has one missing group with pantry assumptions and three without them. No user accounts or stock entries were created for these checks.
