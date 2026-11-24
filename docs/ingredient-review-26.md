# 26 条待复核食材的逐项核查

**最新实施进度（2026-10-21，v2.2.0）**：以下26条现均有结构化处理记录：
5条已确定共同身份，17组保留备选并按用户确认采用第一项作为演示，1条拆成同时
需要的两种装饰配料，1条标为内部汤汁；另2条沿用已确认鲜版本。不是所有21个
复合/选项/内部产物父行都应填写单一canonical_id。未知数量和其他限制仍保留。
25份演示输入及AI辅助评分复核见`recipe-demo-review.md`；尚未获得独立真人验证，
未更新数据库、页面或执行commit/push。下文保留最初逐条核查的历史措辞。

**实施进度更新（2026-10-21）**：项目负责人已在本次对话确认下文两个鲜版本。
已新增独立的 `data/recipes/nhlbi-ingredient-selections.json`，并由 normalizer v2.1.0
在原行 ID、原文及 URL 全部吻合时挂载选择记录。以下“待确认”“本次未改代码”
等措辞记录的是最初核查时的状态；此更新取代两条方案的待确认状态。原文及父行
保持不变，26 个空 canonical_id 父行中，2 行已有项目选择、24 行尚无项目选择。
未更新数据库、页面或正式评分，也未执行 commit/push。

核查日期：2026-10-21。范围：本地标准化 v2.0.0 中 `canonical_id` 为空的
26 条食材，来自 14 个 NHLBI 食谱页面。逐条对照了原网页的 Ingredients 和
Directions，以及本地保存的原文。下文是语义核查及建模建议，不是自动替代规则、
产品配方确认、过敏安全审核或经真人用户验证的评分。

本文件独立于生成脚本，不会在重新生成候选数据时被覆盖。没有改动原始食谱、
标准化输出、候选评分、页面、数据库、commit 或远端分支。下文出现的 ID 只是
建议的本地标识，未创建数据库记录。

## 结论概览

| 类型 | 条数 | 后续处理建议 |
|---|---:|---|
| 可以确定共同食材身份 | 5 | 保留品种、切法或包装约束；不能因此认定数量已足够或所有形态可互换 |
| 明确的食材或形态选项组 | 17 | 保留互斥选项，不同时计入购物需求，不自动挑一个 |
| 同一行同时要求两种食材 | 1 | 拆成两个子成分，保留原行和未知数量 |
| 食谱内部产物 | 1 | 记录前序步骤依赖，不重复计入采购或库存需求 |
| 原文仍有身份或数量歧义 | 2 | 保留阻断标记；不凭常识补成确定答案 |
| 合计 | 26 | 全部完成本次语义复核，但没有标记为正式批准或线上可用 |

“已完成语义复核”与“可以赋予一个唯一 canonical_id”不同。例如鲜姜和姜粉都是
明确的选项，但仍不能合成一种食材。对于五条共同身份可以确定的记录，当前
normalizer 仍会保守输出 null；本报告不擅自覆盖它，实施需要单独修改和测试。

## 逐项结论

### 1–2 Chicken Creole 的两种香草

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/20-minute-chicken-creole)

**1. 原第 8 行：basil。** `91381131-8329-5fcd-a079-122aa64440a4:8`

- 结论：明确的形态选项。主选项是 1 tbsp 鲜罗勒，清洗、擦干、切碎；备选是
  1 tsp 干罗勒。建议分别保留 `basil` 与 `dried-basil`。
- “rinsed, dried”中的 dried 是洗后弄干，不把鲜罗勒变成干香草。
- 这两个数量由本食谱直接给出，不是普遍适用的鲜干香草换算公式。

**2. 原第 9 行：parsley。** `91381131-8329-5fcd-a079-122aa64440a4:9`

- 结论：明确的形态选项。1 tbsp 鲜欧芹或 1 tsp 干欧芹，分别为 `parsley` 和
  `dried-parsley`。处理方式仍是清洗、擦干、切碎。
- 不能既扣一份鲜欧芹又扣一份干欧芹；选择干版本时也不能沿用鲜版本的切碎工作量。

### 3–4 Asian-Style Steamed Salmon

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/asian-style-steamed-salmon)

**3. 原第 2 行：shiitake mushroom caps。** `be8f7c30-1c44-5fc2-a918-40477d0a8b76:2`

- 结论：菌盖与干香菇是两个形态选项。主选项是 0.5 cup 香菇菌盖，清洗切片；
  备选干香菇在原文中获准，但干品用量、是否复水和复水后体积都没有说明。
- 主选项可用 `shiitake-mushroom-cap`，备选应使用独立的 dried-shiitake 标识。
  不能把 0.5 cup 原封不动套在干品上，也不能凭经验补重量或复水时间。

**4. 原第 3 行：ginger。** `be8f7c30-1c44-5fc2-a918-40477d0a8b76:3`

- 结论：2 tbsp 鲜姜末，或 2 tsp ground ginger。主选项可用 `fresh-ginger`，
  ground 版本应单独标识；不能与鲜姜共同计数。
- 备选里的 ginger 名称被省略，但可由本行 fresh ginger 的指代确认。不要把这个
  具体食谱给出的替代比例扩展为任意姜类产品的通用换算。

### 5 Autumn Salad

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/autumn-salad)

**5. 原第 3 行：mixed lettuce greens。** `7bbebba5-440f-5526-a06f-44f9d621ade6:3`

- 结论：开放式选项组，主选项为 mixed lettuce greens，备选为用户偏爱的 lettuce。
  主选项可用 `mixed-lettuce-greens`；备选没有一个足够具体的唯一品种。
- 保留 1 bag 和约 5 cups 两种原文描述；5 cups 是约数，不是“任何一袋生菜都等于
  5 cups”的换算表，也不是包装重量。不能把 mixed lettuce 与所有生菜品种视为同物。

### 6–7 Baked Fish

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-fish)

**6. 原第 3 行：buttermilk。** `62a4a807-5289-509c-a005-016346355a54:3`

- 结论：0.25 cup buttermilk，选 fat-free 或 1 percent 两种规格之一。不是普通牛奶
  与 buttermilk 的任选关系，也不是额外添加 1% 的某种原料。
- 建议保留共同食材 buttermilk 和两种独立规格；不能静默去掉 fat-free/1 percent
  约束而声称任意 buttermilk 都完全匹配。

**7. 原第 9 行：cornflakes / bread crumbs。** `62a4a807-5289-509c-a005-016346355a54:9`

- 结论：0.5 cup 碎 cornflakes 或 regular bread crumbs。Directions 的裹屑步骤
  确认它们用于同一裹料功能，而不是要求两种都用。
- 两者保留不同 ID；cornflakes 的 crumbled 处理也保留。共享的是食谱用量与用途，
  不是成分相同。网页没有提供具体商品配料表，不能据名称生成“无过敏原”结论。

### 8 Baked Tilapia With Tomatoes

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-tilapia-tomatoes)

**8. 原第 11 行：parsley and lemon wedges。** `67c98f10-e4ff-5efe-a684-4159b1986bb2:11`

- 结论：两个同时存在的配料，不是替代选项。拆为 parsley 和 lemon 两个子成分，
  lemon 的形态为 wedges，共享 garnish 用途。
- 两者的原料用量均未给出。Directions 提到用 parsley 和 a lemon wedge 装饰，
  不能据此凭空补一整颗柠檬或一汤匙欧芹，也不把 garnish 自动解释成 optional。
- 应保留父行 ID，并给两个子成分稳定后缀，避免破坏原文追溯关系。

### 9 Braised Cod With Leeks

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/braised-cod-leeks)

**9. 原第 6 行：parsley。** `720c2c78-aa6c-5af5-aa38-3c42eb885f0b:6`

- 结论：2 tbsp 鲜欧芹或 2 tsp 干欧芹，原文两种量都明确。与第 2 项同样保留
  两个形态身份，但不能把第 2 项的 1 tbsp 数量复制过来。
- 鲜版本有清洗、擦干、切碎的准备描述；干版本不能沿用这些工作量。

### 10–12 Chicken and Mushroom Fricassee

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-and-mushroom-fricassee)

**10. 原第 6 行：pearl onions。** `c7abb57c-8aa9-599a-a728-825aa88e67e2:6`

- 结论：1 cup 珍珠洋葱，raw 或 frozen 两种状态。共同身份是 pearl onion，状态
  选项要保留；不能把 frozen 解释为 cooked，也不能默认为已去皮。
- 两种状态在本食谱中被允许，不代表它们在所有处理、重量或可及性评分上相同。

**11. 原第 8 行：chicken legs / thighs。** `c7abb57c-8aa9-599a-a728-825aa88e67e2:8`

- 结论：1 lb 去皮鸡肉，腿部或 thigh 两个部位选项。保留质量要求与原文列出的
  4 whole legs, split / 8 thighs 数量说明，不把它们建立为通用重量等价。
- 文本的腿部命名和支数不能保证对应市场上所有切割方式。后续库存匹配需要用户
  指明实际部位，不能用任意数量的鸡胸肉替代，也不擅自给骨头状态下结论。

**12. 原第 9 行：each fresh herbs。** `c7abb57c-8aa9-599a-a728-825aa88e67e2:9`

- 结论：原文仍有数量与选项范围歧义。2 tbsp each 表示每种所选鲜香草的量，
  不应合计成“所有香草一共 2 tbsp”。parsley、chives 是 such as 的示例，不是
  证明必须且只能用这两种。
- 干版本写 2 tsp dried，但没有把 each 的作用范围和干香草种类完全展开。
  不能直接生成“两种干香草各 2 tsp”的已批准配方，也不能凭空决定选几种。
- 建议保留 `herb_selection_required` 与 `quantity_scope_unresolved`，待团队明确
  采用的具体香草组合后，再生成每种香草的子记录。

### 13 Chicken Chile Stew

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-chile-stew)

**13. 原第 2 行：chicken breast / leg。** `096132d4-35ec-50fd-ad73-83a8f04cecb4:2`

- 结论：3 lb boneless、skinless chicken；breast 或 leg 是部位选项，cubed
  是两者共享的切块要求。可以记录共同的 chicken 上层类别，但不能丢失去骨去皮
  约束，也不能与第 11 项的鸡肉直接合并。
- 两种部位保留各自 ID，3 lb 是所选方案的总量，不是两个方案各要 3 lb。

### 14 Chicken Picadillo

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-picadillo)

**14. 原第 14 行：cilantro / dried coriander。** `49e0c168-eab3-51b5-a841-1269ed6faf16:14`

- 结论：主选项明确：1 tbsp fresh cilantro，清洗擦干切碎。原文另写可换成
  1 tsp dried coriander，但没有明确 coriander 的部位或进一步加工形式。
- 不能未经确认就把备选写成 coriander seed、ground coriander 或 dried cilantro
  leaf 中任何一个；它们不能因为名称相关就得到同一 canonical_id。
- 主选项可提出 `cilantro`；备选的名称、数量及歧义原样保存，标记
  `alternative_identity_unresolved`，暂不用于自动匹配。

### 15–17 Cold Fusilli Pasta with Summer Vegetables

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/cold-fusilli-pasta-summer)

**15. 原第 5 行：zucchini。** `f9ed60a2-b56f-5b84-aac4-8952e371961b:5`

- 结论：可以确定共同身份 `zucchini`。or 连接的是 shredded finely 和 sliced
  into small chunks 两种处理方式，不是两种食材。
- 保留 1 medium、约 1 cup 以及两种处理选项，不自动把一根中号 zucchini 换算成
  固定重量。处理方式选择仍会影响准备工作与评分。

**16. 原第 6 行：chickpeas / garbanzo beans。** `f9ed60a2-b56f-5b84-aac4-8952e371961b:6`

- 结论：可以确定共同身份。括号中 garbanzo beans 在本页是在解释 chickpeas 的
  同义名称，并非要求不同食材。可建议沿用 `low-sodium-chickpea`，同时保存罐装、
  低钠要求和 drained/rinsed 处理。
- 数量是 1 can，标示罐规格 15.5 oz；这不是沥干后的重量。不能据此补成固定的
  沥干质量，也不能把普通钠含量产品直接认定为完全匹配。

**17. 原第 7 行：basil。** `f9ed60a2-b56f-5b84-aac4-8952e371961b:7`

- 结论：1 tbsp 鲜罗勒或 1 tsp 干罗勒。鲜版本的 cut into thin strips 是处理
  信息，不是新的 basil 品种。保留鲜干选项和各自数量，不自动选择。

### 18–19 Couscous With Carrots Walnuts and Raisins

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/couscous-carrots-walnuts-and)

**18. 原第 6 行：pumpkin pie spice / cinnamon。** `e99b76a4-880b-5e14-af7a-ad65bfbedc88:6`

- 结论：0.5 tsp 两种调味料任选其一。`pumpkin-pie-spice` 是复合调味料身份，
  cinnamon 是另一身份；不能把复合香料直接重命名为 cinnamon。
- 不凭常见配方推断这个 pumpkin pie spice 的具体成分或成分比例。

**19. 原第 9 行：carrots。** `e99b76a4-880b-5e14-af7a-ad65bfbedc88:9`

- 结论：可以确定共同身份 `carrot`，0.5 cup。or 连接 shredded 和 thinly sliced
  两种处理方式，清洗和去皮信息仍保留。
- 分号后的 cut in half 修饰范围没有足够清晰地展开；不自动分配给两种路径，
  原文保存并留 `preparation_scope_requires_confirmation`。不能据此改变原量。

### 20 Creamy Squash Soup With Shredded Apples

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/creamy-squash-soup-shredded-apples)

**20. 原第 2 行：apples。** `40e0a4bb-cf4f-59b1-abc8-68994d099847:2`

- 结论：可以确定共同身份 `apple`，数量为 2 medium。Golden Delicious 和 Gala
  是 try 后的品种建议，不是必须同时购买两种，也不是另外增加的食材。
- 品种建议保留；不扩展成“所有苹果可无条件互换”的一般规则。Directions 还给了
  手工或机器处理路径，但本次不把任一条路径设置成默认。

### 21–23 Fresh Lumpia

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/fresh-lumpia-lumpiang-sariwa)

**21. 原第 2 行：ground chicken breast / lean pork。** `d88b1068-3fe9-5590-ad4c-ff38eb18b3ca:2`

- 结论：0.5 cup 两种肉任选其一，不是 chicken 与 pork 的混合肉。主选项明确为
  ground chicken breast；备选写 lean pork。第一步称 ground meat，提示猪肉
  也应是适合该步骤的形态，但这是步骤语境推断，应单独记录而非改写原料原文。
- 保留肉类身份、部位、lean/ground 的依据；不能把它们合并为同一种库存物品。

**22. 原第 13 行：broth from preparing the filling。** `d88b1068-3fe9-5590-ad4c-ff38eb18b3ca:13`

- 结论：明确的食谱内部产物，不是另一杯需要购买的 chicken broth。页面把这行
  放在 lumpia sauce 分组，第 4 步要求保留滤出的液体，第 5 步使用其中 1 cup。
- 建议表示为 `derived_component`，来源 filling、生产步骤 4、消费步骤 5，
  数量 1 cup。不能与原料表中另列的 0.5 cup low-sodium chicken broth 合并或
  再扣一次库存。
- 这份汁液接触了整个馅料，不能因为名字叫 broth 就脱离馅料成分独立做安全判断。
  本次只记录依赖关系，不计算或批准过敏原结果。

**23. 原第 19 行：Vietnamese spring-roll wrappers / lumpia wrappers。** `d88b1068-3fe9-5590-ad4c-ff38eb18b3ca:19`

- 结论：8 张两种 wrapper 任选其一，保留不同产品身份；步骤中每次用一张，
  但原料行没有写 piece 单位，结构化时可把 count=8 与“张”的显示解释分开记录。
- 网页未给具体产品成分，不能仅凭 Vietnamese 或 lumpia 推断某款商品的配方，
  也不能宣称两种 wrapper 在成分或处理要求上等价。需要所选产品标签才能进一步匹配。

### 24–26 Grilled Tuna With Chickpea and Spinach Salad

[NHLBI 原页面](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/grilled-tuna-chickpea-and-spinach)

**24. 原第 1 行：olive / canola oil。** `15721932-8705-5b44-aed1-fbb197147b22:1`

- 结论：1 tbsp olive oil 或 canola oil。oil 是共享的中心词，不能拆出一个叫
  “olive”的食材再加 canola oil；也不能把这行分成各 1 tbsp 两种油。
- 保留 `olive-oil` 和独立的 `canola-oil` 选项，选择前不扣库存。

**25. 原第 4 行：oregano。** `15721932-8705-5b44-aed1-fbb197147b22:4`

- 结论：1 tbsp oregano, minced，或 1 tsp dried。备选名称可通过本行指代确认
  为 oregano。主选项没有直接写 fresh，虽由 minced 与 dried 对照可作鲜品推断，
  仍应把这个推断与原文字段区分，不把 fresh 伪装成源页面明示词。
- 建议保留 `oregano` 与 `dried-oregano` 两个选项和各自量。不要把该食谱的
  替代量当成所有 oregano 产品的通用换算。

**26. 原第 6 行：chickpeas / garbanzo beans。** `15721932-8705-5b44-aed1-fbb197147b22:6`

- 结论：与第 16 项一样可以确定共同身份 `low-sodium-chickpea`，但属于 salad
  分组，数量是 0.5 can，不是 1 can。保留罐装、低钠、沥干与冲洗处理。
- 15.5 oz 描述整罐规格，不是半罐沥干后的重量。不要自动写成 7.75 oz 可食重量。

## 两条歧义的进一步处理（2026-10-21）

重新核对了两页原料表与完整 Directions。以下是可执行的处理建议，尚未写入
normalizer、原始 JSON 或数据库；不是宣称原作者的所有备选均已得到确认。

### 第 12 条：混合香草

- **已经明确**：鲜香草的 `2 Tbsp each` 是每种所选鲜香草各 2 tbsp，
  不是总共 2 tbsp。步骤 5 只要求加入 herbs，没有进一步限定组合。
- **仍不明确**：`such as` 只给出 parsley、chives 的示例，未限定所有允许的组合；
  干版本 2 tsp 的作用范围也没有补充说明。
- **建议的项目方案，待确认**：明确选用鲜欧芹和鲜细香葱各 2 tbsp，二者均需
  清洗、擦干、切碎；记录为同一父行下两个同时需要的成分。这是从原文示例选定
  的一个具体方案，不是声称原食谱必须且只能这样搭配。
- 暂不支持这一行的干香草备选，也不把 chives 匹配成普通葱或 garlic chives。
  保留完整原文及原行 ID，项目选择与来源事实分开记录。选择确认之前不生成
  已批准的库存需求或按该组合重算正式评分。

### 第 14 条：鲜香菜与 dried coriander

- **已经明确**：主选项是 1 tbsp 鲜香菜叶，清洗、擦干、切碎；步骤 5 也明确
  使用鲜香菜作装饰。因此可以只采用这一条清楚的路径，不需要猜干版本身份。
- **建议的项目方案，待确认**：采用 `cilantro` 鲜版本 1 tbsp，保留 garnish
  用途；不要把 garnish 自动当成可省略。
- `1 tsp dried coriander` 的原文仍保存，但身份不确定的备选暂不提供自动选择、
  替换或库存匹配。既不改成香菜籽，也不改成干香菜叶。
- 这是“只支持明确主选项”的范围收敛，不是证明了干版本的真实含义。

### 验收界限

确认上述项目方案后，后续实施应为这两个固定行 ID 添加独立、可追溯的选择记录，
不添加适用于所有食谱的模糊替换规则。测试应覆盖：欧芹和细香葱各自 2 tbsp、
鲜香菜 1 tbsp、未确认的干备选不匹配、原行及原文保留，以及生成草稿不会变成
线上已批准数据。目前仅文档给出方案，26 条 null 的统计未改变。

原始 PDF 的两个官方链接本次分别出现抓取超时及重定向到食谱索引，未取得可用于
进一步消歧的 PDF 页面；上述事实依据是两页当前官方 HTML 和 Directions。

## 对后续实现的建议

无需为了把 null 数量清零而强制把所有行变成一个 canonical_id。建议采用以下
分层，但本次没有实施代码或数据库变更：

1. 五条共同身份已确定的行，可在增加别名/处理方式语义测试后进一步匹配。
2. 十七条真实选项组使用 `choice_group`，分支各有食材 ID、数量、单位和依据，
   并保留 `selected_option: null`；不能自动把所有分支同时列为必需食材。
3. garnish 复合行使用父行加两个子成分；未知数量不能伪造。
4. filling broth 使用内部产物及步骤依赖，不计外购需求。
5. herbs 数量范围和 dried coriander 身份继续保留歧义阻断。

即使以上语义修改完成，商品成分、库存数量是否足够、配料跨单位换算、具体分支
选择、过敏原审核和按分支重新计算工作量仍需分别处理。原有候选评分不能仅因为
食材身份复核完成就被标记为正式批准。
