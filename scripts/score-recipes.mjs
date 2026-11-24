import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  normalizeIngredient,
  normalizeRecipes,
  NORMALIZATION_VERSION,
} from './normalize-ingredients.mjs';

export const RUBRIC_VERSION = '1.0.0';
// Project-defined lexical heuristics, NOT clinical/occupational-therapy ratings.
// Every hit is a cue to review, not a claim that every action has been parsed.
const patterns = {
  action:
    /\b(add|place|put|combine|mix|stir|stirring|toss|sprinkle|serve|pour|heat|preheat|cook|bake|boil|simmer|cover|remove|knead|whisk|grate|shred|chop|mince|cut|peel|slice|dice|strain|drain|roll|wrap|fold|thread|squeeze|mash|sift|brush|scrub|brown|sauté|saute|grill|broil|flake|blend|coat|arrange|rinse|fluff|ladle)\b/gi,
  handling:
    /\b(mix|combine|stir|stirring|toss|sprinkle|pour|place|add|brush|rinse|blend)\b/gi,
  cut: /\b(cut|chop(?:ped|ping)?|minc(?:e|ed|ing)|slic(?:e|ed|ing)|dic(?:e|ed|ing)|julienn(?:e|ed|ing))\b/gi,
  fine_cut:
    /\b(?:minc(?:e|ed|ing)|julienn(?:e|ed|ing)|finely\s+(?:chop(?:ped|ping)?|shred(?:ded|ding)?|slic(?:e|ed|ing))|thin(?:ly)?\s+(?:strips|slic(?:e|es|ed|ing)))\b/gi,
  labor:
    /\b(knead(?:ing)?|whisk(?:ing)?|grat(?:e|ed|ing)|shred(?:ded|ding)?|mash(?:ed|ing)?)\b/gi,
  sustained:
    /\b(?:stir(?:ring)?|whisk(?:ing)?)\s+(?:constantly|continuously)\b/gi,
  assembly:
    /\b(?:wrapp(?:ed|ing)|wrap|fold(?:ed|ing)?|roll(?:ed|ing)?|thread(?:ed|ing)?|skewer(?:ed|ing)?)\b/gi,
  drain: /\b(?:drain|strain)(?:ed|ing)?\b/gi,
  peel_grate: /\b(?:peel|grate|shred)(?:d|ed|ing|ded)?\b/gi,
  temperature: /\b\d+(?:\.\d+)?\s*[°º]?\s*[FC]\b/g,
  fine_size:
    /\b(?:finely|thin(?:ly)?|julienn(?:e|ed)|\d+(?:[½¼¾]|\/\d+)?[- ]inch)\b|[¼½¾⅛⅓⅔⅜⅝⅞⅙⅚][- ]inch\b/gi,
  short_window: /\b(?:for|about)\s+(\d+)(?:\s*[–-]\s*(\d+))?\s+minutes?\b/gi,
  doneness:
    /\buntil\b[^.;]*(?:golden|opaque|thicken|tender|flake|comes out clean)[^.;]*/gi,
  batch: /\b(?:in batches|at a time|repeat|each side)\b/gi,
  parallel:
    /\b(?:meanwhile|while\s+[^.;]{0,50}\b(?:cooks?|cooking|bakes?|baking|simmers?|simmering|boils?|boiling))\b/gi,
  tool: /\b(?:food processor|mixing bowl|serving bowl|salad bowl|baking sheet|baking dish|baking pan|grill pan|sauté pan|saute pan|steamer basket|saucepan|colander|skillet|blender|grater|microwave|oven|broiler|fork|knife|spatula|spoon|bowl|pot|pan|skewer|toothpick)s?\b/gi,
};

function negated(text, start) {
  const clause = text
    .slice(0, start)
    .split(/[.;!?:]/)
    .at(-1);
  return /\b(?:do not|don't|never|without|no need to)\b/i.test(clause);
}

function collect(text, kind, index, evidence) {
  for (const [rule, pattern] of Object.entries(patterns)) {
    // Basic verbs, timing and tools are read from instructions, not nouns in a food name.
    if (
      kind === 'ingredient' &&
      ![
        'cut',
        'fine_cut',
        'labor',
        'assembly',
        'drain',
        'peel_grate',
        'fine_size',
      ].includes(rule)
    )
      continue;
    for (const match of text.matchAll(
      new RegExp(pattern.source, pattern.flags)
    )) {
      if (negated(text, match.index)) continue;
      if (
        rule === 'assembly' &&
        /\b(?:a|an|the|each|wooden|spring|bread|dinner|cinnamon)\s+$/i.test(
          text.slice(0, match.index)
        )
      )
        continue;
      if (
        rule === 'short_window' &&
        (Number(match[1]) < 1 || Number(match[2] ?? match[1]) > 5)
      )
        continue;
      evidence.push({
        id: `${kind}:${index}:${rule}:${match.index}`,
        rule_id: rule,
        source_kind: kind,
        source_index: index,
        quote: text,
        matched_text: match[0],
        start: match.index,
        end: match.index + match[0].length,
      });
    }
  }
}

function candidate(components, available, reason) {
  const evidence_ids = [...new Set(components.flatMap((c) => c.evidence_ids))];
  return {
    score:
      available && evidence_ids.length
        ? Math.min(
            10,
            Math.max(
              1,
              components.reduce((s, c) => s + c.points, 0)
            )
          )
        : null,
    components: available ? components : [],
    evidence_ids: available ? evidence_ids : [],
    reason:
      available && evidence_ids.length
        ? 'heuristic_candidate_requires_review'
        : reason,
  };
}

export function scoreRecipe(recipe) {
  assert(
    recipe && typeof recipe.id === 'string' && recipe.id.trim(),
    'Recipe needs a stable ID.'
  );
  assert(
    Array.isArray(recipe.steps) &&
      recipe.steps.every((s) => typeof s === 'string'),
    'Steps must be strings.'
  );
  assert(
    Array.isArray(recipe.ingredients) &&
      recipe.ingredients.every((s) => typeof s === 'string'),
    'Ingredients must be strings.'
  );
  const evidence = [];
  recipe.steps.forEach((text, index) => collect(text, 'step', index, evidence));
  const preparedIngredientLines = [];
  recipe.ingredients.forEach((text, index) => {
    const normalized = normalizeIngredient(text);
    if (normalized.kind === 'equipment') return;
    if (
      normalized.ingredient_forms.some((form) =>
        ['canned', 'frozen', 'cooked', 'ground', 'powder', 'pureed'].includes(
          form
        )
      )
    ) {
      preparedIngredientLines.push(index);
      return;
    }
    collect(text, 'ingredient', index, evidence);
  });
  const hits = (rule) => evidence.filter((e) => e.rule_id === rule);
  const ids = (rule) => hits(rule).map((e) => e.id);
  const has = (rule) => hits(rule).length > 0;
  const component = (rule, points) => ({
    rule_id: rule,
    points,
    evidence_ids: ids(rule),
  });
  const actions = hits('action');
  const available =
    recipe.steps.length > 0 &&
    recipe.ingredients.some((s) => s.trim()) &&
    actions.length > 0;
  const warnings = [
    'heuristic_not_user_validated',
    'unmentioned_actions_or_tools_may_be_missing',
  ];
  if (preparedIngredientLines.length)
    warnings.push('prepared_ingredient_cues_not_assumed_manual');
  if (!available) warnings.push('insufficient_source_evidence');
  const prepEvidence = evidence.filter(
    (e) =>
      e.source_kind === 'ingredient' &&
      ['cut', 'labor', 'peel_grate', 'drain', 'assembly'].includes(e.rule_id)
  );
  const prepLines = [...new Set(prepEvidence.map((e) => e.source_index))];
  if (prepLines.length)
    warnings.push('ingredient_preparation_assumes_unprepared_stock');
  if (
    recipe.ingredients.some((s) =>
      normalizeIngredient(s).warnings.includes('alternative_or_compound')
    ) ||
    recipe.steps.some((s) => /\bor\b/i.test(s))
  )
    warnings.push('alternative_paths_require_review');
  if (
    recipe.steps.some((s) =>
      /\b(?:do not|don't|never|without|no need to)\b/i.test(s)
    )
  )
    warnings.push('negated_clauses_excluded');
  const energy = [
    component('action', 1 + Math.floor(Math.max(0, actions.length - 1) / 6)),
  ];
  if (has('labor')) energy.push(component('labor', 2));
  if (has('sustained')) energy.push(component('sustained', 2));
  if (prepLines.length)
    energy.push({
      rule_id: 'ingredient_prep_load',
      points: Math.min(2, Math.ceil(prepLines.length / 5)),
      evidence_ids: prepEvidence.map((e) => e.id),
    });
  const dexSignals = [
    'handling',
    'cut',
    'fine_cut',
    'assembly',
    'drain',
    'peel_grate',
  ];
  const dex = [
    {
      rule_id: 'dexterity_evidence_base',
      points: 1,
      evidence_ids: evidence
        .filter((e) => dexSignals.includes(e.rule_id))
        .map((e) => e.id),
    },
  ];
  for (const [rule, weight] of [
    ['cut', 2],
    ['fine_cut', 2],
    ['assembly', 3],
    ['drain', 2],
    ['peel_grate', 1],
  ])
    if (has(rule)) dex.push(component(rule, weight));
  const precSignals = [
    'temperature',
    'fine_size',
    'short_window',
    'doneness',
    'batch',
    'parallel',
  ];
  const prec = [
    {
      rule_id: 'precision_evidence_base',
      points: 1,
      evidence_ids: evidence
        .filter((e) => precSignals.includes(e.rule_id))
        .map((e) => e.id),
    },
  ];
  for (const [rule, weight] of [
    ['temperature', 2],
    ['fine_size', 2],
    ['short_window', 1],
    ['doneness', 2],
    ['batch', 1],
    ['parallel', 1],
  ])
    if (has(rule)) prec.push(component(rule, weight));
  const actionCounts = recipe.steps.map(
    (_, i) => actions.filter((e) => e.source_index === i).length
  );
  return {
    recipe_id: recipe.id,
    title: recipe.title ?? null,
    source_url: recipe.source_url ?? null,
    rubric_version: RUBRIC_VERSION,
    normalization_version: NORMALIZATION_VERSION,
    review_status: 'unreviewed',
    eligible_for_app: false,
    review: { reviewer: null, reviewed_at: null, notes: null },
    warnings,
    features: {
      step_count: recipe.steps.length,
      action_mention_count: actions.length,
      max_action_mentions_per_step: Math.max(0, ...actionCounts),
      ingredient_prep_line_count: prepLines.length,
      observed_tools: [
        ...new Set(
          hits('tool').map((e) =>
            e.matched_text.toLowerCase().replace(/s$/, '')
          )
        ),
      ].sort(),
      parallel_signal_count: hits('parallel').length,
    },
    candidate_chopping: has('cut') ? true : null,
    candidate_scores: {
      energy: candidate(energy, available, 'insufficient_source_evidence'),
      dexterity: candidate(
        dex,
        available && dexSignals.some(has),
        'no_supported_handling_evidence'
      ),
      precision: candidate(
        prec,
        available && precSignals.some(has),
        'no_supported_precision_evidence'
      ),
      difficulty: {
        score: null,
        components: [],
        evidence_ids: [],
        reason: 'not_defined_in_v1_do_not_reuse_dexterity',
      },
    },
    evidence,
  };
}

export function scoreRecipes(recipes) {
  assert(Array.isArray(recipes), 'Expected recipes array.');
  assert.equal(
    new Set(recipes.map((r) => r.id)).size,
    recipes.length,
    'Duplicate recipe IDs.'
  );
  return recipes.map(scoreRecipe);
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const recipes = JSON.parse(
    await readFile(
      new URL('../data/recipes/nhlbi-recipes.json', import.meta.url),
      'utf8'
    )
  );
  const items = scoreRecipes(recipes);
  const source_sha256 = createHash('sha256')
    .update(JSON.stringify(recipes))
    .digest('hex');
  await writeFile(
    new URL('../data/recipes/nhlbi-accessibility.draft.json', import.meta.url),
    JSON.stringify(
      {
        schema_version: 1,
        rubric_version: RUBRIC_VERSION,
        normalization_version: NORMALIZATION_VERSION,
        source_sha256,
        review_status: 'unreviewed',
        eligible_for_app: false,
        purpose:
          'Project-defined lexical candidate scores for local human review only. Not validated accessibility ratings or allergy screening. No database import.',
        items,
      },
      null,
      2
    ) + '\n'
  );
  const normalizedIngredients = normalizeRecipes(recipes);
  const unresolved = normalizedIngredients.filter(
    (i) => i.kind === 'ingredient' && !i.canonical_id
  );
  const titles = new Map(recipes.map((r) => [r.id, r.title]));
  const selected = normalizedIngredients.filter((i) => i.project_selection);
  const interpreted = normalizedIngredients.filter((i) => i.interpretation);
  const unhandled = unresolved.filter(
    (i) => !i.project_selection && !i.interpretation
  );
  const escapeCell = (value) =>
    String(value).replaceAll('|', '/').replaceAll('\n', ' ');
  const unresolvedCells = unresolved.map(
    (i) =>
      `| ${escapeCell(titles.get(i.recipe_id))} | ${i.line_index + 1} | ${escapeCell(i.original_text)} | ${i.warnings.join(', ')} |`
  );
  const cells = items.map(
    (r) =>
      `| ${r.title.replaceAll('|', '/')} | ${r.candidate_scores.energy.score ?? '?'} | ${r.candidate_scores.dexterity.score ?? '?'} | ${r.candidate_scores.precision.score ?? '?'} | ${r.features.step_count} | Pending |`
  );
  await writeFile(
    new URL('../docs/recipe-accessibility-review.md', import.meta.url),
    [
      '# NHLBI accessibility candidate review',
      '',
      `Generated by scripts/score-recipes.mjs. Rubric ${RUBRIC_VERSION}. All 25 entries remain unreviewed.`,
      'Scores are project-defined heuristics, not user-validated measurements. A question mark means unknown, not low demand.',
      'Do not copy these scores into live filtering until the rubric and each recipe have been reviewed. Difficulty is undefined; allergens are not screened.',
      'See recipe-data-rules.md for formulas and review instructions. Full evidence and source indices are in data/recipes/nhlbi-accessibility.draft.json.',
      '',
      '| Recipe | Energy | Dexterity | Precision | Source steps | Review |',
      '|---|---:|---:|---:|---:|---|',
      ...cells,
      '',
      '## Confirmed local project variants',
      '',
      `${selected.length} source lines have explicit user-confirmed fresh variants. These are project choices, not corrections to the source or approved app data.`,
      'Choices are in data/recipes/nhlbi-ingredient-selections.json. Source identity fields and originals remain unchanged. Candidate scores above still use original text, not these selected branches; they require branch-aware review before use.',
      'The remaining 24 interpretations and first-option demo selections are in nhlbi-ingredient-interpretations.json. Run scripts/recipe-demo.mjs for the branch-specific review in recipe-demo-review.md; this table deliberately remains the original-input baseline.',
      '| Recipe | Line | Selected components (all required) | Disabled alternatives |',
      '|---|---:|---|---|',
      ...selected.map(
        (i) =>
          `| ${escapeCell(titles.get(i.recipe_id))} | ${i.line_index + 1} | ${escapeCell(i.project_selection.components.map((c) => `${c.quantity} ${c.unit} fresh ${c.canonical_id}`).join('; '))} | ${escapeCell(i.project_selection.disabled_alternatives.join('; '))} |`
      ),
      '',
      '## Unresolved ingredient lines',
      '',
      `${unresolved.length} parent lines lack a single canonical ID (some are valid choices, compounds or derived products). ${selected.length} have explicit fresh selections and ${interpreted.length} source lines have interpretations; ${unhandled.length} parent lines lack both a mapping and a resolution. Originals are preserved. Demo defaults are separate from this baseline.`,
      '| Recipe | Line | Original ingredient text | Flags |',
      '|---|---:|---|---|',
      ...unresolvedCells,
      '',
      'This generated table is a preview. Record actual review decisions in a separate reviewed dataset; rerunning the generator overwrites this preview.',
      '',
    ].join('\n')
  );
  console.log(
    JSON.stringify({
      recipes: items.length,
      eligibleForApp: 0,
      candidates: Object.fromEntries(
        ['energy', 'dexterity', 'precision'].map((k) => [
          k,
          items.filter((r) => r.candidate_scores[k].score !== null).length,
        ])
      ),
    })
  );
}
