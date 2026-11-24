import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  normalizeRecipes,
  NORMALIZATION_VERSION,
} from './normalize-ingredients.mjs';
import { scoreRecipe, RUBRIC_VERSION } from './score-recipes.mjs';

export const DEMO_VERSION = '1.0.0';
const readJson = async (name) =>
  JSON.parse(
    await readFile(new URL(`../data/recipes/${name}`, import.meta.url), 'utf8')
  );
const stepChoices = await readJson('nhlbi-demo-step-choices.json');
const reviewNotes = await readJson('nhlbi-score-review-notes.json');
const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function buildDemoRecipe(recipe) {
  const { id, source_url, ingredients, steps } = recipe;
  const review = reviewNotes.items.find((r) => r.recipe_id === id);
  assert(review, `No source review for recipe ${id}`);
  assert.equal(
    digest({ id, source_url, ingredients, steps }),
    review.source_fingerprint,
    `Source mismatch for recipe ${id}; re-review before generating a demo.`
  );
  const normalized = normalizeRecipes([recipe]);
  const ingredient_inputs = [];
  const equipment_inputs = [];
  const external_requirements = [];
  const derived_components = [];
  const choices = [];
  const limitations = new Set(review.issues);
  for (const row of normalized) {
    assert(
      !row.warnings.some((w) => w.endsWith('source_mismatch')),
      `Source mismatch at ${row.id}`
    );
    if (row.kind === 'equipment') {
      equipment_inputs.push({
        parent_id: row.id,
        original_text: row.original_text,
        source_url,
      });
      continue;
    }
    let components;
    let external = true;
    const interpretation = row.interpretation;
    if (row.project_selection) {
      components = row.project_selection.components.map((c) => ({
        ...c,
        demo_text: `${c.quantity} ${c.unit} fresh ${c.canonical_id}, ${c.preparation.join(', ')}`,
      }));
      choices.push({
        parent_id: row.id,
        selection: 'explicit_fresh_variant',
        disabled_alternatives: row.project_selection.disabled_alternatives,
      });
    } else if (interpretation) {
      for (const warning of interpretation.limitations ?? [])
        limitations.add(warning);
      if (interpretation.type === 'choice') {
        assert.equal(
          interpretation.demo_selected_option,
          0,
          'Demo uses the confirmed first-option policy.'
        );
        components = [interpretation.options[0]];
        choices.push({
          parent_id: row.id,
          selection: 'first_listed_option',
          selected_option: 0,
          options: structuredClone(interpretation.options),
        });
      } else if (interpretation.type === 'compound') {
        components = interpretation.components;
      } else if (interpretation.type === 'derived') {
        components = [interpretation.component];
        external = false;
        derived_components.push({
          parent_id: row.id,
          ...structuredClone(interpretation.component),
          purchase_required: false,
          produced_by_step: interpretation.produced_by_step,
          used_by_step: interpretation.used_by_step,
          source_section: interpretation.source_section,
          target_section: interpretation.target_section,
        });
      } else {
        assert.equal(interpretation.type, 'identity');
        components = [interpretation.component];
      }
    } else {
      assert(row.canonical_id, `Unresolved demo ingredient ${row.id}`);
      components = [
        {
          canonical_id: row.canonical_id,
          quantity: row.quantity,
          unit: row.unit,
          package_size: row.package_size,
          demo_text: row.original_text,
        },
      ];
    }
    for (const [index, component] of components.entries()) {
      for (const warning of component.limitations ?? [])
        limitations.add(warning);
      const input = {
        ...structuredClone(component),
        id: `${row.id}:demo:${index + 1}`,
        parent_id: row.id,
        original_line_index: row.line_index,
        original_text: row.original_text,
        source_url,
        text: component.demo_text,
        optional: /\boptional\b/i.test(row.original_text),
      };
      ingredient_inputs.push(input);
      if (external) external_requirements.push(structuredClone(input));
    }
  }
  const step_inputs = steps.map((original_text, index) => {
    const choice = stepChoices.items.find(
      (c) => c.recipe_id === id && c.index === index
    );
    if (choice)
      assert.equal(
        choice.original_text,
        original_text,
        `Source mismatch at step ${index + 1}`
      );
    return {
      index,
      original_text,
      text: choice?.demo_text ?? original_text,
      rationale: choice?.rationale ?? null,
    };
  });
  return {
    recipe_id: id,
    title: recipe.title,
    source_url,
    demo_version: DEMO_VERSION,
    source_fingerprint: review.source_fingerprint,
    eligible_for_app: false,
    policy:
      'First-listed source ingredient/tool/preparation route for a project demo; explicit two fresh-herb selections retained. Not the only valid source recipe.',
    ingredients: ingredient_inputs.map((i) => i.text),
    steps: step_inputs.map((i) => i.text),
    ingredient_inputs,
    equipment_inputs,
    step_inputs,
    external_requirements,
    derived_components,
    choices,
    limitations: [...limitations],
  };
}

export function scoreDemoRecipe(recipe) {
  const demo = buildDemoRecipe(recipe);
  const score = scoreRecipe({
    ...recipe,
    ingredients: demo.ingredients,
    steps: demo.steps,
  });
  score.input_view = 'project_demo_variant';
  score.demo_version = DEMO_VERSION;
  score.source_fingerprint = demo.source_fingerprint;
  score.input_fingerprint = digest({
    ingredients: demo.ingredients,
    steps: demo.steps,
  });
  score.source_semantic_review = structuredClone(
    reviewNotes.items.find((i) => i.recipe_id === recipe.id)
  );
  score.warnings.push('demo_variant_not_user_calibrated');
  for (const e of score.evidence) {
    e.quote_context = 'demo_input_not_original_source';
    e.original_quote =
      e.source_kind === 'step'
        ? demo.step_inputs[e.source_index].original_text
        : demo.ingredient_inputs[e.source_index].original_text;
    if (e.source_kind === 'ingredient')
      e.parent_id = demo.ingredient_inputs[e.source_index].parent_id;
  }
  return { demo, score, baseline_scores: scoreRecipe(recipe).candidate_scores };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const recipes = await readJson('nhlbi-recipes.json');
  const items = recipes.map(scoreDemoRecipe);
  const output = {
    schema_version: 1,
    demo_version: DEMO_VERSION,
    normalization_version: NORMALIZATION_VERSION,
    rubric_version: RUBRIC_VERSION,
    review_status: 'ai_source_reviewed_pending_independent_human_review',
    eligible_for_app: false,
    independent_human_review: false,
    source_sha256: digest(recipes),
    purpose:
      'Local first-path demo and source-linked candidate score review. No database import, allergy clearance, or validated user-capacity ratings.',
    items,
  };
  await writeFile(
    new URL('../data/recipes/nhlbi-demo-review.json', import.meta.url),
    JSON.stringify(output, null, 2) + '\n'
  );
  const fmt = (score) => score ?? '?';
  const formatScores = (scores) =>
    ['energy', 'dexterity', 'precision']
      .map((key) => fmt(scores[key].score))
      .join(' / ');
  const md = [
    '# NHLBI 演示路径与逐条评分复核',
    '',
    '这是 AI 辅助源文与语义复核，不是独立真人复核或用户能力校准。全部记录仍不可直接用于线上筛选。',
    '演示默认原文第一项；备选完整保留，未知数量不补值，内部汤汁不外购。原始数据未改。',
    '评分顺序为 Energy / Dexterity / Precision。? 表示未知；Difficulty 全部未知，不拿 dexterity 顶替。',
    '分值仍使用 rubric 1.0.0，仅输入改为明确演示路径；没有伪造真人批准或验证结果。',
    '',
    '| 食谱 | 原文候选 E/D/P | 演示候选 E/D/P | 状态 |',
    '|---|---|---|---|',
    ...items.map(
      (i) =>
        `| ${i.demo.title} | ${formatScores(i.baseline_scores)} | ${formatScores(i.score.candidate_scores)} | 待独立人工与用户校准 |`
    ),
    '',
    ...items.flatMap((i) => {
      const note = i.score.source_semantic_review;
      return [
        `## ${i.demo.title}`,
        '',
        `[NHLBI 原食谱](${i.demo.source_url})`,
        '',
        `- 工作量复核：${note.workload_review}`,
        `- 控制要求及限制：${note.control_and_limitations}`,
        `- 当前候选：${formatScores(i.score.candidate_scores)}；正式评分仍为空。`,
        `- 原文绑定指纹：\`${i.demo.source_fingerprint}\`。`,
        '',
      ];
    }),
    '## 接入前仍需完成',
    '',
    '独立人工复核、评分与用户自评量表校准、未决数量/商品成分/处理范围确认，以及数据库迁移和接口测试。',
    '本次未变更云端、既有 RPC、前端或原始 NHLBI 配方。',
    '',
  ];
  await writeFile(
    new URL('../docs/recipe-demo-review.md', import.meta.url),
    md.join('\n')
  );
  console.log(
    JSON.stringify({
      recipes: items.length,
      sourceReviewed: reviewNotes.items.length,
      eligibleForApp: 0,
      selectedIngredientGroups: items.reduce(
        (n, i) => n + i.demo.choices.length,
        0
      ),
    })
  );
}
