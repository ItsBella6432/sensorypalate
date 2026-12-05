# Recipe expansion and scoring review

The 2024-07-31 [Wikibooks Cookbook snapshot](https://huggingface.co/datasets/gossminn/wikibooks-cookbook/tree/49fb73e) supplied 3,895 records. Section extraction, whitespace normalization, and exact deduplication checks retained 3,818 recipes with usable ingredient and step text. Of those, 2,724 received three complete candidate scores. Wikibooks contributors authored the recipe text under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each reviewed record retains a source link and an input fingerprint.

The analysis applied the same lexical heuristic to the original 25 NHLBI recipes and the expansion cohort. At equal effort limits of 3, 5, and 10, the original cohort yielded 2, 7, and 22 matches. The combined cohort of 3,843 yielded 385, 1,404, and 2,746 matches. All counts are before allergy filtering. The original cohort's separately adopted ratings give 0, 13, and 25 matches.

The content review covered 100 recipes, drawn equally from four automated-score strata. Within that sample, matches at 3/3/3 changed from 25 to 8. The original 25 matches yielded 23 above at least one limit and two with insufficient information. All eight reviewed matches came from the incomplete-score stratum and include drinks, sauces, and dressings. The sample results describe the selected strata. User trials, independent ratings, and allergen validation remain future work. These results are for offline analysis.

- [Full coverage and cleaning counts](coverage-summary.json)
- [Per-recipe scores and reasons](recipe-review-results.json)
- [Readable review report](recipe-review-report.txt)

## Reproducing the automated run

Download [`recipes_parsed.mini.json` from the pinned snapshot](https://huggingface.co/datasets/gossminn/wikibooks-cookbook/resolve/49fb73e/recipes_parsed.mini.json). Its SHA-256 is `67fd704a6d9280742d2f217ad9f9e4f50921b84fcdefdff9bac749a518c4d46b`.

```sh
node scripts/analyze-wikibooks-recipes.mjs /path/to/recipes_parsed.mini.json /path/to/output-directory
```

The run writes cleaned recipes, candidate scores, exclusions, the deterministic 100-recipe sample, and the coverage summary to the output directory. The committed per-recipe review records the subsequent content assessments separately.
