# Ingredient normalization and candidate scoring rules

## Status and scope

This is a local, reproducible review pipeline for the 25 NHLBI recipes already
in the repository. It does not update Supabase, change app filtering, or alter
teammate screens. NHLBI supplies the recipes, not these accessibility scores.
All mappings and scores remain unreviewed. The scores are project-defined
lexical heuristics, not clinical measurements or validated user requirements.

Outputs:

- `data/recipes/nhlbi-ingredients.normalized.json`: all 235 original material
  lines with stable occurrence IDs, candidate identities and parsed fields.
- `data/recipes/nhlbi-accessibility.draft.json`: per-recipe features, candidate
  scores, rule components, warnings and exact source evidence.
- `docs/recipe-accessibility-review.md`: generated, human-readable score preview.

No runtime module imports these outputs. The original recipe JSON, SQL seed,
database scores and source attribution remain unchanged.

## Ingredient normalization version 2.2.0

Keep `original_text`, `recipe_id`, zero-based `line_index`, source URL and the
existing occurrence ID (`recipe UUID:one-based line number`). A repeated garlic
line in a sauce is not merged with garlic in the filling. Only an explicit
`For ...:` heading is treated as a recipe section; none is guessed.

Separate identity, amount, unit, package size, preparation and explicit form:

| Source | Interpretation |
|---|---|
| `2 cloves garlic, minced` | garlic; 2 cloves; minced |
| `1 tsp garlic powder` | garlic-powder, not fresh garlic |
| `2 bags (10 oz each) leaf spinach` | 2 bags; package size 10 oz each; do not convert automatically |
| `12 oz salmon fillet, cut into 4 portions (3 oz each)` | 12 oz salmon fillet; portion note retained, not an alternative or package |
| `1–2 Tbsp olive oil` | exact quantity null; range 1–2; unit tbsp |
| `fresh ginger (or 2 tsp ground)` | original option text retained; canonical identity unresolved |

Rules:

- Normalize only explicit aliases, case, plural unit names and recognized
  fractions. Units are case-insensitive. No fuzzy matching or implicit swaps.
- Fresh/dried, raw/cooked, frozen/canned, powder/whole forms remain distinct.
  `ingredient_forms` records words in the ingredient identity, not inferred raw
  state. Surface drying after washing is preparation, not a dried-food form.
- Keep package counts and sizes separate. `per_package: false` means the text
  did not explicitly say “each”; it is not authorization to multiply quantities.
- Preserve quantity ranges as bounds with null exact quantity. Zero, impossible
  fractions, reversed/nonfinite ranges are flagged invalid, not accepted as
  usable quantities. Missing quantity remains unknown.
- No cup-to-gram, clove-to-tablespoon or other cross-unit conversion is inferred.
- An unknown unit stays null and is flagged. Counted produce may have a known
  number with no stated measurement unit; do not invent one.
- “or”, “such as”, compound food names and “each” in the main ingredient text
  remain unresolved. Parenthetical “each” for packages or portions is not an
  alternative. `alternative_texts` preserves the entire option-bearing text;
  it is not a list of fully parsed, interchangeable choices.
- Equipment lines are excluded from food identities. Unknown names remain
  unmapped. No allergen absence or ingredient substitution is inferred.

The current batch maps 213 of 235 parent lines (208 explicit aliases plus five
source-bound identity interpretations), keeps 21 nonsingle-identity parents,
and identifies one equipment line. All 26 originally unresolved lines now have
either an interpretation or an explicit project selection. Nonsingle parents
are valid choices, compound materials or internal products, not forced aliases.
“Mapped” does not mean approved. Every parent has `review_status: unreviewed`.

### Explicit project selections (version 1.0.0)

`data/recipes/nhlbi-ingredient-selections.json` stores two user-confirmed local
variants separately from raw parsing. `normalizeRecipes` attaches a
`project_selection` only when occurrence ID, exact original text and source URL
all match. A changed source produces `project_selection_source_mismatch` and
no applied selection. Ordinary `normalizeIngredient` never selects a branch.

- Fricassee line 9: fresh parsley and fresh chives, **2 tbsp each**, both rinsed,
  surface-dried and minced. These are simultaneous components, not alternatives.
- Picadillo line 14: **1 tbsp fresh cilantro**, rinsed, surface-dried and chopped,
  retained as garnish. Dried coriander remains unsupported, not reinterpreted
  as seeds or leaves.

Each selected component has its own stable child ID and parent ID. The full
source text and disabled alternative wording are preserved. The confirmation
is the project owner's choice on 2026-10-21, not an independent expert review,
an assertion of source author intent, or approval of accessibility/allergen
data. `eligible_for_app` remains false. The parent `canonical_id` stays null:
21 parent rows still lack a single ID: **2 have explicit fresh variants and
19 have choice/compound/derived interpretations**. No app or database consumer
is added.

Scoring still reads original text and can include alternative-path cues. This
baseline does not revise scores or pretend they describe a selected variant.
The separate demo review below supplies branch-specific candidate inputs.

### Remaining 24 interpretations and explicit demo view

`nhlbi-ingredient-interpretations.json` binds five identities, seventeen choice
groups, one all-required garnish compound and one derived filling broth to
exact original occurrence IDs, text and URLs. Choice options retain their
individual amounts, forms and unknowns. The confirmed demo policy selects
option index 0, never both options. These are project demo choices, not source
corrections or a claim that all alternatives are equivalent.

`scripts/recipe-demo.mjs` builds an isolated view of all 25 recipes. It never
rewrites source recipes. Explicit first preparation/tool paths are recorded
in `nhlbi-demo-step-choices.json`; “or until” is not treated as a choice. Each
demo ingredient maps back to its parent occurrence; each step preserves its
original text. The two existing fresh selections remain unchanged. Equipment
is retained separately; explicitly optional ingredients retain an optional
flag, rather than becoming mandatory stock requirements.

Source ID, URL, all ingredients and all steps must match the per-recipe SHA-256
snapshot in `nhlbi-score-review-notes.json`. Stale sources fail closed. An edit
requires renewed review and a version bump; fingerprints are consistency
guards, not proof of an independent reviewer or source authenticity.

`nhlbi-demo-review.json` and `docs/recipe-demo-review.md` contain the selected
inputs, candidate scores and 25 recipe-specific AI-assisted semantic notes.
The lexical rubric stays at 1.0.0. Raw-input scores remain separately available
as baseline. Each score evidence offset refers to the **demo quote**, with the
original quote and parent ID retained for traceability. No validated scores are
filled in; every record still has `eligible_for_app: false`.

Known unresolved source detail (garnish amounts, dried-mushroom quantity,
carrot preparation scope, inferred oregano form, wrapper product composition)
is preserved. Selecting a supported primary path does not resolve or approve
the other branch. Canned chickpeas retain can count and package size, not an
invented drained mass. Filling broth is internal to steps 4→5 and is excluded
from external requirements; no ingredient or allergen inheritance is certified.

The 25 semantic notes identify likely lexical undercounts and unknowns. They
do not constitute a human/user validation study. A lower demo candidate score
after removing an unused route is not proof that the recipe is easier.
See `recipe-data-release-plan.md` for the undeployed database/API handoff.

## Candidate scoring rubric version 1.0.0

The candidate scale is 1–10, with larger values representing more detected
demand. It matches the app's numeric range, but has NOT been calibrated against
the users' self-ratings. Do not assume a candidate 5 is equivalent to a user's
capacity 5 until the team evaluates that relationship.

Read steps and ingredient preparation cues separately. Each hit records a
rule ID, source kind, source index, full quote, matched text, and character
offsets. Counts are **keyword mentions**, not a complete semantic count of
physical actions. Multiple rule categories may cite the same words.

All dimensions are null when instructions or ingredients are missing, or no
supported instruction action is found. A dimension without its own evidence
also stays null. Null is never filled with 1 or interpreted as safe.

### Energy

Start at `1 + floor((action mentions - 1) / 6)` for positive action evidence.
Add the following, then clamp to 1–10:

| Evidence category | Added points | Cap |
|---|---:|---|
| Kneading, whisking, grating, shredding or mashing | 2 | Once per recipe |
| Stirring or whisking constantly/continuously | 2 | Once per recipe |
| Ingredient lines with preparation cues | ceil(distinct lines / 5) | 2 |

Action mentions include supported instruction verbs such as add, mix, cook,
bake, strain and serve. Repeated mentions are counted; minutes are not. Total
elapsed time, chilling, soaking and marinating duration do not add energy
points. This is a workload proxy, not measured active minutes or exertion.

Ingredient preparation assumes unprepared stock and is explicitly flagged.
For example, ready-chopped vegetables may reduce actual work; this pipeline
does not automatically adapt scores to fridge preparation states.
Equipment and identities explicitly marked canned, frozen, cooked, ground,
powder or pureed do not contribute ingredient-side manual preparation cues.
Instruction-side tasks are still read. This conservative exclusion is flagged;
it does not prove that a prepared ingredient requires no further work.

### Dexterity

Use a base of 1 only when handling or a dexterity-related cue is present.
Add each detected category once and clamp to 1–10:

| Evidence category | Added points |
|---|---:|
| Cutting, slicing, chopping, dicing, mincing or julienning | 2 |
| Fine chopping/mincing/julienning or thin-strip cues | 2 |
| Folding, wrapping, rolling, threading or skewering | 3 |
| Draining or straining | 2 |
| Peeling, grating or shredding | 1 |

Simple handling verbs such as mix, stir, pour or place support the base but
add no extra category points. A rule may miss a technique or mistake a noun
for a task; source evidence must be reviewed before adopting a score.

### Precision

Use a base of 1 only when at least one precision cue is present. Add each
category once and clamp to 1–10:

| Evidence category | Added points |
|---|---:|
| Explicit numeric Celsius/Fahrenheit temperature | 2 |
| Fine/thin/size-specific handling cue | 2 |
| “for/about” a numeric window whose upper bound is at most 5 minutes | 1 |
| An “until” phrase with a supported doneness cue | 2 |
| Batches, at-a-time, repeat or each-side cue | 1 |
| Meanwhile or supported while-cooking cue | 1 |

These are attention/control proxies. A short duration is not proof of a strict
deadline; setting an oven temperature is not proof that a recipe is difficult.
Human review must correct these approximations. Food temperatures are merely
quoted from the source, not supplied or certified by this project.

### Other features and unknowns

- `step_count`: number of original instruction strings, not split substeps.
- `action_mention_count` and `max_action_mentions_per_step`: supported positive
  verb mentions in instructions. Passive time does not increase them.
- `observed_tools`: explicit tool words only, not a complete equipment list.
- `parallel_signal_count`: detected wording, not a measured concurrency count.
- `candidate_chopping`: true with a positive cutting cue, otherwise null.
  No cue does not establish that chopping is unnecessary.
- `difficulty`: always null in v1. Do not reuse dexterity as difficulty.
- Negative clauses introduced by do not, don't, never, without or no need to
  are excluded conservatively until the next sentence/clause delimiter. This
  is not a full negation parser; excluded positives may require correction.
- Alternative ingredients or instruction paths trigger a review warning. Cues
  from different alternatives can be combined in this draft; do not treat that
  union as the demand of one selected path. No default option is selected.

## Reproduction and review

```sh
node scripts/normalize-ingredients.mjs
node scripts/score-recipes.mjs
node scripts/recipe-demo.mjs
node --test scripts/test-ingredient-normalization.mjs scripts/test-recipe-scoring.mjs scripts/test-recipe-demo.mjs
```

Both JSON outputs include a SHA-256 of the parsed original recipe dataset and
the processing versions. No timestamps or random values affect generation.
Changing rules must bump the relevant version and regenerate the preview.

Before any live import:

1. Agree on the rule definitions with the team. Inspect source ingredient and
   instruction evidence, including work hidden in ingredient preparation.
2. Review all unresolved identities, alternatives, units, forms and amounts.
   Preserve the source and do not silently combine separate ingredient lines.
3. Review each candidate score and correct missed/false cues. Have another
   person independently check a sample; investigate disagreements before using
   the rubric. No agreement or accuracy result is claimed yet.
4. Store approved decisions separately with source hash, reviewer, date,
   rationale and rubric version. These generator-owned drafts are overwritten
   on rerun; manual approval must not be stored only in a generated preview.
5. Design and review an explicit database migration/import and app handling of
   unknowns. This task deliberately provides neither a live importer nor any
   automatically eligible record (`eligible_for_app` is always false).

Allergy screening is a separate hard-safety problem, not a score component.
No allergen catalog, allergen-free certification, automatic substitution,
fridge coverage ranking or user evaluation was implemented by this task.
