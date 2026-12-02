import assert from 'node:assert/strict';
import { sourceTimes } from './recipe-time.mjs';

assert.deepEqual(sourceTimes('Prep: 20 minutesBaking: 60 minutes'), {
  prep: 20,
  cook: 60,
  total: null,
  evidence: [
    { label: 'prep', text: '20 minutes' },
    { label: 'baking', text: '60 minutes' },
  ],
});
assert.equal(
  sourceTimes('Prep: 10 minutesCooking: 5 minutes per skillet').cook,
  null
);
assert.equal(sourceTimes('Prep: 5 minutesChilling: 60 minutes').cook, null);
assert.equal(
  sourceTimes('Prep: overnightCooking: 2–3 minutes each').prep,
  null
);
assert.equal(sourceTimes('Prep: 20 minutesCook: 30–40 minutes').cook, null);
assert.equal(sourceTimes('Cooking: ~30 minutes').cook, null);
assert.equal(sourceTimes('Cooking: 5 minutesBaking: 20 minutes').cook, null);
assert.equal(
  sourceTimes(
    'Prep: 30 minutesCooking: 2 hours 15minutesTotal: 2 hours 45 minutes'
  ).total,
  165
);
assert.equal(sourceTimes('8 h, 10 minutes').total, 490);
assert.equal(sourceTimes('8 h, 10 minutes').cook, null);
console.log('PASS: source-labelled preparation and cooking times');
