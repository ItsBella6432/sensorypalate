import { createHash } from 'node:crypto';
import { sourceTimes } from './recipe-time.mjs';

export const TIME_RULE_VERSION = 'time-evidence-v1';
const fractions = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
};
const words = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  half: 0.5,
  quarter: 0.25,
};
function normalize(text) {
  return text
    .replace(
      /(?:(\d+)\s+)?(\d+)\/(\d+)/g,
      (raw, whole, numerator, denominator) =>
        Number(denominator) > 0
          ? String(Number(whole ?? 0) + Number(numerator) / Number(denominator))
          : raw
    )
    .replace(/(\d+)?\s*([½¼¾⅓⅔⅛⅜⅝⅞])/g, (_, whole, fraction) =>
      String(Number(whole ?? 0) + fractions[fraction])
    )
    .replace(/\b(?:half|quarter)\s+(?:an?|of an?)\b/gi, (m) =>
      String(/^half/i.test(m) ? 0.5 : 0.25)
    )
    .replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|\d+)\s+and\s+(?:a\s+)?half\b/gi,
      (_, value) => String((words[value.toLowerCase()] ?? Number(value)) + 0.5)
    )
    .replace(
      /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[ -](one|two|three|four|five|six|seven|eight|nine)\b/gi,
      (_, tens, ones) =>
        String(words[tens.toLowerCase()] + words[ones.toLowerCase()])
    )
    .replace(
      /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|half|quarter)\b/gi,
      (word) => String(words[word.toLowerCase()])
    )
    .replace(/\ban?\s+(?=hours?|minutes?|seconds?)/gi, '1 ');
}
const durationPattern =
  /(\d+(?:\.\d+)?)\s*(?:(?:–|—|-|to)\s*(\d+(?:\.\d+)?)\s*)?(?:(?:more|additional)\s+)?(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/gi;
const factor = (unit) =>
  /^(?:hour|hr)/i.test(unit) ? 60 : /^(?:second|sec)/i.test(unit) ? 1 / 60 : 1;
export function parseDurationRange(raw) {
  const text = normalize(raw);
  const matches = [...text.matchAll(durationPattern)];
  if (!matches.length) return null;
  const residue = text
    .replace(durationPattern, '')
    .replace(/\b(?:and|about|approximately|around)\b|[\s,~]/gi, '');
  if (residue) return null;
  const min = matches.reduce((n, m) => n + Number(m[1]) * factor(m[3]), 0);
  const max = matches.reduce(
    (n, m) => n + Number(m[2] ?? m[1]) * factor(m[3]),
    0
  );
  if (min <= 0 || max < min) return null;
  return { min, max };
}

const heat =
  /\b(?:bak(?:e|ing)|roast\w*|fry|fried|frying|saut[eé]\w*|simmer\w*|boil\w*|grill\w*|broil\w*|microwav\w*|steam\w*|cook\w*|heat\w*|preheat\w*|melt\w*|oven|toast\w*|poach\w*|blanch\w*|sear\w*|braz?is\w*)\b/i;
const wait =
  /\b(?:chill\w*|refrigerat\w*|freez\w*|frozen|marinat\w*|soak\w*|rest\w*|cool\w*|ris(?:e|ing)|proof\w*|ferment\w*|stand|leave|let sit)\b/i;
const checkpoint =
  /\b(?:check\w*|last|remaining|before the end|stir every|turn every|after every|every|towards? the end)\b/i;
const prepOperations = [
  [
    'cut',
    /\b(?:chop(?:ping)?|slic(?:e|ing)|dic(?:e|ing)|minc(?:e|ing)|cut(?:ting)?)\b/i,
    2,
    6,
  ],
  ['peel', /\b(?:peel\w*|trim\w*|seed\w*|core\w*)\b/i, 2, 5],
  ['grate', /\b(?:grat(?:e|ing)|shred\w*)\b/i, 2, 5],
  [
    'mix',
    /\b(?:mix(?:ing)?|stir(?:ring)?|combin(?:e|ing)|whisk(?:ing)?|beat(?:ing)?|blend(?:ing)?|cream(?!\s+cheese))\b/i,
    1,
    3,
  ],
  ['knead', /\bknead\w*\b/i, 5, 12],
  [
    'shape',
    /\b(?:roll\w*|shap\w*|form\w*|fold\w*|stuff\w*|wrap\w*|assembl\w*)\b/i,
    3,
    10,
  ],
  ['wash', /\b(?:wash\w*|rins\w*|drain\w*)\b/i, 1, 3],
  [
    'transfer',
    /\b(?:pour\w*|transfer\w*|greas\w*|measur\w*|weigh\w*)\b/i,
    1,
    3,
  ],
];
function sourceCandidate(entries, pattern) {
  const matching = entries.filter((e) => pattern.test(e.label));
  if (matching.length !== 1) return null;
  const range = parseDurationRange(matching[0].text);
  return range
    ? {
        ...range,
        status: 'source_labelled',
        evidence: matching[0],
        approximate: /\b(?:about|around|approximately)\b|~/i.test(
          matching[0].text
        ),
      }
    : null;
}
export function analyzeRecipeTimes(recipe) {
  const labelled = sourceTimes(recipe.source_time).evidence;
  const flags = new Set();
  const stepEvidence = [];
  const prepEvidence = [];
  let heatingSteps = 0;
  let timedHeatingSteps = 0;
  for (const [index, originalStep] of recipe.steps.entries()) {
    for (const original of originalStep.split(
      /[.;!?]\s+(?=[A-Za-z])|\bthen\b/i
    )) {
      const text = normalize(original);
      const heating = heat.test(text);
      if (heating) heatingSteps++;
      const durations = [...text.matchAll(durationPattern)];
      const isComplex =
        /\b(?:each|per side|both sides|either side|per batch|batches|repeat|at the same time|meanwhile|simultaneously|alternatively|optional|or until|or more|at least)\b/i.test(
          text
        );
      if (
        /\b(?:each|per side|both sides|either side|per batch|batches|repeat)\b/i.test(
          text
        )
      )
        flags.add('per_side_or_batch');
      if (/\b(?:meanwhile|simultaneously|at the same time|while)\b/i.test(text))
        flags.add('possible_overlap');
      if (
        /\b(?:alternatively|optional|optionally|instead|either|or until|or more|at least|maximum|minimum|up to)\b/i.test(
          text
        ) ||
        (durations.length > 1 && /\bor\b/i.test(text))
      )
        flags.add('alternative_or_open_ended');
      if (/overnight|several hours|a few minutes/i.test(text))
        flags.add('unquantified_duration');
      let timedHeat = false;
      for (const match of durations) {
        const prefix = text.slice(0, match.index);
        const clause = prefix.split(/[.;!?]|\b(?:then|and then)\b/i).at(-1);
        let role = checkpoint.test(clause)
          ? 'checkpoint'
          : wait.test(clause)
            ? 'wait'
            : heat.test(clause)
              ? 'cook'
              : 'unclassified';
        // For a later clause without a verb, preserve uncertainty instead of inheriting heat.
        const range = {
          min: Number(match[1]) * factor(match[3]),
          max: Number(match[2] ?? match[1]) * factor(match[3]),
        };
        stepEvidence.push({
          step_index: index,
          text: original,
          duration_text: match[0],
          ...range,
          role,
          timeline_ambiguous: isComplex,
        });
        if (role === 'cook') timedHeat = true;
      }
      if (heating && timedHeat) timedHeatingSteps++;
      if (heating && !timedHeat) flags.add('untimed_heating');
      if (!heating && !wait.test(text)) {
        for (const [operation, pattern, min, max] of prepOperations) {
          if (pattern.test(text))
            prepEvidence.push({
              step_index: index,
              operation,
              min,
              max,
              text: original,
            });
        }
      }
    }
  }
  let prepCandidate = sourceCandidate(labelled, /^prep/);
  let cookCandidate = sourceCandidate(labelled, /^(?:cook|baking)/);
  const prepSource = prepCandidate !== null;
  if (!prepCandidate && prepEvidence.length) {
    // Generic, deliberately broad estimates. Setup/measurement 2–5 minutes;
    // operations are counted once per class per step. They are not measured data.
    prepCandidate = {
      min: 2 + prepEvidence.reduce((n, e) => n + e.min, 0),
      max: 5 + prepEvidence.reduce((n, e) => n + e.max, 0),
      status: 'operation_estimate_unvalidated',
      basis:
        'Generic setup 2–5 min plus operation ranges; no user-specific speed calibration or batch scaling.',
    };
  }
  const cookEvidence = stepEvidence.filter((e) => e.role === 'cook');
  if (
    !cookCandidate &&
    heatingSteps > 0 &&
    heatingSteps === timedHeatingSteps &&
    cookEvidence.length &&
    !flags.size
  ) {
    cookCandidate = {
      min: 3 + cookEvidence.reduce((n, e) => n + e.min, 0),
      max: 10 + cookEvidence.reduce((n, e) => n + e.max, 0),
      status: 'step_estimate_unvalidated',
      basis:
        'Timed heating stages plus generic 3–10 min heat-up allowance; verify equipment, overlap and completeness.',
    };
  }
  if (!prepCandidate) flags.add('missing_preparation_basis');
  if (!cookCandidate) flags.add('missing_complete_cooking_time');
  if (
    !prepSource &&
    prepCandidate &&
    labelled.some((e) => /^prep/.test(e.label))
  )
    flags.add('unparsed_preparation_label');
  if (recipe.extraction_review) flags.add('source_extraction_needs_review');
  const sourceTotal = sourceCandidate(labelled, /^total/);
  const total =
    sourceTotal ??
    (labelled.length ? null : parseDurationRange(recipe.source_time ?? ''));
  if (
    total &&
    prepCandidate &&
    cookCandidate &&
    prepCandidate.min + cookCandidate.min > total.max + 1
  )
    flags.add('components_exceed_source_total');
  return {
    source_id: recipe.id,
    title: recipe.title,
    source_url: recipe.source_url,
    source_text_sha256: createHash('sha256')
      .update(
        JSON.stringify([recipe.ingredients, recipe.steps, recipe.source_time])
      )
      .digest('hex'),
    rule_version: TIME_RULE_VERSION,
    source_time_text: recipe.source_time ?? null,
    labelled_evidence: labelled,
    step_evidence: stepEvidence,
    preparation_operations: prepEvidence,
    prep_candidate: prepCandidate,
    cook_candidate: cookCandidate,
    source_total: total,
    waiting_evidence: stepEvidence.filter((e) => e.role === 'wait'),
    flags: [...flags],
    review_status: 'pending',
  };
}
