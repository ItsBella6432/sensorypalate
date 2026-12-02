import assert from 'node:assert/strict';
import {
  parseDurationRange,
  analyzeRecipeTimes,
} from './recipe-time-evidence.mjs';

assert.deepEqual(parseDurationRange('1½ hours'), { min: 90, max: 90 });
assert.deepEqual(parseDurationRange('20–30 minutes'), { min: 20, max: 30 });
assert.deepEqual(parseDurationRange('1 hour 30 minutes'), { min: 90, max: 90 });
assert.equal(parseDurationRange('overnight'), null);
assert.deepEqual(parseDurationRange('1 1/2 hours'), { min: 90, max: 90 });
assert.deepEqual(parseDurationRange('twenty-five minutes'), {
  min: 25,
  max: 25,
});

const recipe = (steps, extras = {}) => ({
  id: 'example',
  ingredients: ['1 onion', 'water'],
  steps,
  ...extras,
});
let result = analyzeRecipeTimes(
  recipe(['Bake for 30 minutes. Check after 20 minutes.'])
);
assert.equal(result.step_evidence.length, 2);
assert.equal(result.step_evidence[1].role, 'checkpoint');
assert.equal(result.cook_candidate.min, 33); // 30 min + 3 min estimated heat-up; checkpoint excluded
assert.equal(result.cook_candidate.status, 'step_estimate_unvalidated');

result = analyzeRecipeTimes(
  recipe(['Refrigerate for 2 hours.', 'Mix and serve.'])
);
assert.equal(result.step_evidence[0].role, 'wait');
assert.equal(result.cook_candidate, null); // absence of heat is insufficient to prove no cooking

result = analyzeRecipeTimes(recipe(['Fry for 3 minutes per side.']));
assert(result.flags.includes('per_side_or_batch'));
assert.equal(result.cook_candidate, null);

result = analyzeRecipeTimes(
  recipe(['Cook on high for 4 hours or on low for 8 hours.'])
);
assert(result.flags.includes('alternative_or_open_ended'));
assert.equal(result.cook_candidate, null);
result = analyzeRecipeTimes(
  recipe(['Bring to a boil, then simmer for 20 minutes.'])
);
assert.equal(result.cook_candidate, null);

result = analyzeRecipeTimes(
  recipe(['Put chocolate in the oven until it melts.', 'Bake for 30 minutes.'])
);
assert(result.flags.includes('untimed_heating'));
assert.equal(result.cook_candidate, null);

result = analyzeRecipeTimes(recipe(['Chop the onion.', 'Fry until golden.']));
assert(result.prep_candidate.min > 0);
assert(result.flags.includes('untimed_heating'));
assert.equal(result.cook_candidate, null);

result = analyzeRecipeTimes(
  recipe(['Mix and bake.'], {
    source_time: 'Prep: 20 minutesBaking: 60 minutes',
  })
);
assert.equal(result.prep_candidate.min, 20);
assert.equal(result.prep_candidate.status, 'source_labelled');
assert.equal(result.cook_candidate.min, 60);
console.log('PASS: step time evidence, uncertainty and source precedence');
