# Preparation, cooking and waiting times

The enrichment workflow checks Wikibooks source records and current source pages. It saves evidence for each recipe instead of filling absent times with zero.

From the repository directory, run:

```sh
node scripts/fetch-recipe-time-sources.mjs ../recipe-expansion
node scripts/enrich-recipe-times.mjs ../recipe-expansion
node --test scripts/test-recipe-time*.mjs
```

The data directory must contain `wikibooks-cleaned.json` and `wikibooks-original.json`. Optional `time-content-review.json` records individual textual assessments. The fetcher caches source page revisions in `time-source-checks.json`, resumes failed requests, and observes rate-limit delays. A missing live page does not invalidate or silently replace the retained source snapshot.

Outputs:

- `time-enrichment.json`: one record per recipe, with source labels, step durations, waits, preparation operations, candidate ranges and review status.
- `time-summary.json`: coverage and uncertainty counts. Counts of estimates are not counts of validated times.
- `time-review-queue.json`: the remaining records and their flags; blocked and conflicting records are prioritized.

## Meanings

`source_labelled` means the source labels a preparation or cooking duration. The source can still be wrong, ambiguous or inconsistent. Ranges and approximate source values are retained. A source's generic “Time” field is not silently assigned to preparation or cooking.

`operation_estimate_unvalidated` uses a generic setup allowance of 2–5 minutes and these ranges, counted once per operation type per instruction segment: cutting 2–6, peeling 2–5, grating 2–5, mixing 1–3, kneading 5–12, shaping 3–10, washing/draining 1–3, and measuring/transferring 1–3 minutes. These are project assumptions, not empirical timing measurements. Batch size, pre-cut ingredients, tools and user abilities can change them substantially.

`step_estimate_unvalidated` sums explicit timed heating stages only when the parser detects no untimed heating, alternative, batch, overlap or other timeline ambiguity. It adds a generic 3–10 minute heating allowance. This allowance is a draft assumption and can be inappropriate for equipment such as a microwave. It must be checked before adoption.

`text_assessed` means the named record's source text was individually checked and its scope/estimate recorded. It does not mean an independent reviewer or user timed the recipe. `blocked` means the check found an unresolved dependency, contradiction or ambiguity. All other records remain `pending`.

Cooling, refrigeration, marinating, resting and fermentation are separate waiting evidence. Waits are not automatically added together because they may overlap. Zero cooking time is recorded only after the individual instructions and ingredient states have been checked; absence of a heating keyword is insufficient.

The local import builder stores candidates, assessments and uncertainty inside `time_source`. It projects only exact, non-approximate source-labelled values into scalar preparation/cooking fields, and withholds values from records blocked by checks or contradictions. Estimated ranges are not collapsed to invented exact values. Neither this analysis nor a timing assessment completes allergen or accessibility-score review or authorizes app publication.

Source: Wikibooks Cookbook, via the retained 2024-07-31 dataset snapshot and logged live revisions. Preserve each recipe's source URL and the dataset's CC BY-SA 4.0 attribution when distributing derived records.
