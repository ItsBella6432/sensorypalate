import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  analyzeRecipeTimes,
  TIME_RULE_VERSION,
} from './recipe-time-evidence.mjs';

const dir = resolve(process.argv[2] ?? '../recipe-expansion');
const read = async (name) =>
  JSON.parse(await readFile(resolve(dir, name), 'utf8'));
const write = async (name, value) =>
  writeFile(resolve(dir, name), JSON.stringify(value, null, 2) + '\n');
const { recipes } = await read('wikibooks-cleaned.json');
const original = new Map(
  (await read('wikibooks-original.json')).map((r) => [
    r.recipe_data.url,
    r.recipe_data,
  ])
);
const checks = new Map(
  (await read('time-source-checks.json')).checks.map((c) => [c.source_id, c])
);
let reviews = new Map();
try {
  reviews = new Map(
    (await read('time-content-review.json')).reviews.map((r) => [
      r.source_id,
      r,
    ])
  );
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const cleanTime = (raw) =>
  raw
    ?.replace(/<br\s*\/?>/gi, ' ')
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, '$1')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() ?? null;
const records = recipes.map((recipe) => {
  const result = analyzeRecipeTimes(recipe);
  const check = checks.get(recipe.id);
  const liveTime = cleanTime(check?.live_time_text);
  const live = liveTime
    ? analyzeRecipeTimes({ ...recipe, source_time: liveTime })
    : null;
  result.live_source = {
    status: check?.status ?? 'not_checked',
    revision_id: check?.revision_id ?? null,
    revision_timestamp: check?.revision_timestamp ?? null,
    fetched_at: check?.fetched_at ?? null,
    time_text: liveTime,
  };
  result.live_labelled_evidence = live?.labelled_evidence ?? [];
  // Keep the snapshot and live evidence side by side; identify any promoted fields.
  for (const field of ['prep_candidate', 'cook_candidate']) {
    if (
      live?.[field]?.status === 'source_labelled' &&
      result[field]?.status !== 'source_labelled'
    ) {
      result[field] = {
        ...live[field],
        provenance: 'live_source',
        revision_id: check.revision_id,
      };
    } else if (
      live?.[field]?.status === 'source_labelled' &&
      result[field]?.status === 'source_labelled' &&
      (live[field].min !== result[field].min ||
        live[field].max !== result[field].max)
    ) {
      result.flags.push('source_versions_disagree');
    }
  }
  result.additional_original_evidence = (
    original.get(recipe.source_url)?.text_lines ?? []
  )
    .filter(
      (l) =>
        /(?:prep(?:aration)?|cook(?:ing)?|total)\s+time|(?:overnight|\d+\s*(?:minutes?|hours?))/i.test(
          l.text
        ) &&
        !recipe.steps.includes(l.text) &&
        !recipe.ingredients.includes(l.text)
    )
    .map((l) => ({ text: l.text, section: l.section }));
  if (result.additional_original_evidence.length)
    result.flags.push('additional_source_text_to_review');
  // Re-evaluate missing flags after live source promotion.
  if (result.prep_candidate)
    result.flags = result.flags.filter(
      (f) => f !== 'missing_preparation_basis'
    );
  if (result.cook_candidate)
    result.flags = result.flags.filter(
      (f) => f !== 'missing_complete_cooking_time'
    );
  result.flags = [...new Set(result.flags)];
  const reviewed = reviews.get(recipe.id);
  if (reviewed) {
    assert.equal(
      reviewed.source_text_sha256,
      result.source_text_sha256,
      'Source changed after timing assessment'
    );
    result.content_review = reviewed;
    result.review_status = reviewed.decision.startsWith('blocked_')
      ? 'blocked'
      : 'text_assessed';
    result.assessed_times = {
      prep: reviewed.prep_minutes,
      cook: reviewed.cook_minutes,
      notes: reviewed.notes,
    };
  }
  return result;
});
assert.equal(records.length, recipes.length);
assert.equal(new Set(records.map((r) => r.source_id)).size, recipes.length);
for (const r of records)
  for (const field of ['prep_candidate', 'cook_candidate']) {
    const value = r[field];
    if (value)
      assert(
        Number.isFinite(value.min) && value.min >= 0 && value.max >= value.min
      );
  }
const summary = {
  rule_version: TIME_RULE_VERSION,
  records: records.length,
  live_source_checks: Object.fromEntries(
    ['fetched', 'missing', 'failed', 'not_checked'].map((s) => [
      s,
      records.filter((r) => r.live_source.status === s).length,
    ])
  ),
  preparation: {
    source_labelled: records.filter(
      (r) => r.prep_candidate?.status === 'source_labelled'
    ).length,
    estimated_unvalidated: records.filter(
      (r) => r.prep_candidate?.status === 'operation_estimate_unvalidated'
    ).length,
    unknown: records.filter((r) => !r.prep_candidate).length,
  },
  cooking: {
    source_labelled: records.filter(
      (r) => r.cook_candidate?.status === 'source_labelled'
    ).length,
    estimated_unvalidated: records.filter(
      (r) => r.cook_candidate?.status === 'step_estimate_unvalidated'
    ).length,
    unknown: records.filter((r) => !r.cook_candidate).length,
  },
  both_candidates: records.filter((r) => r.prep_candidate && r.cook_candidate)
    .length,
  waiting_evidence_records: records.filter(
    (r) =>
      r.waiting_evidence.length ||
      r.labelled_evidence.some((e) =>
        /^(?:chilling|refrigeration|soaking|resting|marinating)/.test(e.label)
      )
  ).length,
  step_evidence_records: records.filter((r) => r.step_evidence.length).length,
  additional_original_evidence_records: records.filter(
    (r) => r.additional_original_evidence.length
  ).length,
  flags: Object.fromEntries(
    [...new Set(records.flatMap((r) => r.flags))]
      .sort()
      .map((flag) => [
        flag,
        records.filter((r) => r.flags.includes(flag)).length,
      ])
  ),
  content_review_completed: records.filter((r) => r.content_review).length,
  text_assessed: records.filter((r) => r.review_status === 'text_assessed')
    .length,
  blocked_after_content_review: records.filter(
    (r) => r.review_status === 'blocked'
  ).length,
  estimate_validation:
    'No observed user preparation times or independent timing validation available. All estimates remain candidates.',
};
await write('time-enrichment.json', { summary, records });
await write('time-summary.json', summary);
const priority = (r) =>
  r.review_status === 'blocked' || r.flags.includes('source_versions_disagree')
    ? 0
    : r.prep_candidate && r.cook_candidate
      ? 1
      : r.additional_original_evidence.length
        ? 2
        : 3;
await write('time-review-queue.json', {
  records: [...records]
    .sort((a, b) => priority(a) - priority(b))
    .map((r) => ({
      source_id: r.source_id,
      title: r.title,
      review_status: r.review_status,
      priority: priority(r),
      flags: r.flags,
    })),
});
console.log(JSON.stringify(summary, null, 2));
