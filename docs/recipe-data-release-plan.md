# 食谱版本化接入与部署记录

## 最新部署状态：2026-10-21

项目负责人要求自行复核并直接实施后，已通过Supabase插件部署迁移
`20261021225443_versioned_recipe_demos.sql`，导入25条`1.0.0`演示版本。
数据库存取层和独立客户端读取模块已接通；现有页面没有切换到新接口。
下面原“接入准备”部分保留为设计依据，以本节实际结果为准。

### 已实现接口和限制

- 存储：非暴露schema中的`recipe_data.recipe_demo_variants`，复合主键为
  `(recipe_id,variant_version)`。同版本内容不可改写，只有发布开关可由管理员调整。
- 查询：`public.get_recipe_demo_variants(p_recipe_id uuid default null,
  p_variant_version text default '1.0.0')`，SECURITY INVOKER且search_path为空。
- RLS仅允许anon/authenticated读取已发布、原食材/步骤/独立URL行仍匹配的演示记录；
  两个角色均不能INSERT/UPDATE/DELETE。schema未加入Data API暴露列表。
- 为支持invoker，授予schema USAGE及表SELECT，但不授予客户端写入。此处细化了
  原设计“撤销直接读写”的建议；RLS仍是强制读取边界，不使用SECURITY DEFINER绕过。
- 实际使用三列smallint保存candidate_energy/dexterity/precision，RPC将其组装为
  candidate_scores JSON。Difficulty仍为空；approved_scores强制为空，eligible_for_app
  强制false。AI辅助复核不是独立真人验证。
- 新读取模块：`src/lib/recipe-demo-variants.ts`中的`fetchRecipeDemoVariants`。
  集合GET省略空UUID参数，使用数据库默认值，避免字符串"null"的22P02错误。
  读单条时显式传recipeId，版本始终明确。候选值不进入StoredRecipe正式评分字段。

### 已执行验证

- 25份源食谱的食材、步骤和来源URL在云端预检全部匹配。
- 公开客户端key真实读取25条；按ID读取1条；未知版本返回空；内部schema访问
  返回PGRST106，确认未对Data API直接暴露。未创建测试账户。
- 云端角色验证authenticated可读25条；临时关闭一条发布状态的回滚事务中，anon
  仅可见24条且该ID返回空；两种客户端角色均无写权限。事务已回滚。
- 重复执行相同导入后，25条版本记录含created_at在内的指纹不变：
  `d1b47b7ee0c3eb893f198951728c81ca`。
- 原29份食谱完整行指纹保持`8c0cdd69b63b4d0c4744645e51bbdfce`；
  原两个筛选函数定义指纹保持`5cb501da8a2bfc98474352759e6152da`。
- 本地数据库测试涵盖整批回滚、同版本冲突、不可改写、隐藏草稿、源文/URL后缀漂移、
  缺失审核字段和无效分数；客户端测试涵盖未知值、错误处理、参数及候选/批准隔离。
  没有执行真实多连接并发竞争或页面端到端测试。
- 最终串行运行全部`test-*.mjs`，68项通过；新增文件ESLint及独立读取模块的严格
  TypeScript检查通过，git diff --check通过。Node类型剥离/模块类型及Git换行提示
  不属于测试失败，未为消除提示修改小组配置。

### 本轮文件范围

- `supabase/migrations/20261021225443_versioned_recipe_demos.sql`
- `supabase/seeds/nhlbi-recipe-demo-variants.sql`
- `scripts/import-recipe-variants.mjs`
- `scripts/test-recipe-variant-db.mjs`
- `scripts/test-recipe-variant-client.mjs`
- `scripts/verify-recipe-variants.mjs`
- `src/lib/recipe-demo-variants.ts`
- `docs/versioned-recipe-execution.md`
- 本部署记录。其余先前未提交的数据标准化工作保留，未混入页面改动。

### 安全检查及回退

部署前后security advisors均为相同5条已有WARN，未新增本次变更相关告警：
4条[匿名登录策略提醒](https://supabase.com/docs/guides/database/database-advisors?queryGroups=lint&lint=0012_auth_allow_anonymous_sign_ins)，
以及[泄露密码保护未开启](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)。
未擅自更改小组认证或现有用户数据策略。

如需停用演示，管理员将新表对应版本的is_demo_published改为false即可，不删除原食谱。
后续新内容使用新版本；相同导入不会重新公开管理员已经停用的版本。
保留本地迁移、可复现seed和验证脚本；本轮未执行commit/push。

执行真实只读验收：`node --experimental-strip-types scripts/verify-recipe-variants.mjs`。
重新生成导入文件：`node scripts/import-recipe-variants.mjs`，生成本地SQL不代表执行云端导入。

## 以下为部署前设计依据

## 本轮交付和边界

剩余24行已建立源文绑定解释：5行共同身份、17组选项、1行复合配料、1行内部产物。
结合之前确认的2行鲜版本，原先26条均有处理记录。“有处理记录”不等于所有信息完整。
备选完整保留；演示选第一项；未知量、商品成分、胡萝卜处理范围等仍明确保留。

25份食谱已有明确演示输入、逐条AI辅助语义评审和对应候选评分。真人独立复核、
用户自评与食谱量表校准没有完成。Difficulty未定义；所有正式评分为空，
`eligible_for_app`保持false。本轮未修改Supabase、既有RPC、应用页面或原食谱。

## 2026-10-21只读云端核查

项目：`nlfajqptyfwuimbpqhim`。通过Supabase SQL接口检查了表结构、策略及函数定义，
没有执行DDL或写入SQL。

- `public.recipes`共29行。`ingredients`和`steps`为数组；四个评分列为可空smallint。
- recipes已启用RLS；现有SELECT策略允许anon和authenticated读取。
- `get_recipe_ids`复用`get_recipes`，两个现有签名保持不动。
- 云端`get_recipes`对已保存偏好的用户要求difficulty非空，并比较energy、dexterity、
  precision。不能只写入3个候选分值就声称这些食谱已正确进入个性化筛选。
- 不能用dexterity填充difficulty，也不能为了演示取消未知值保护。

因此不覆盖recipes中的原始ingredients/steps或正式评分。更不对全部29行做批量UPDATE。

## 建议的下一阶段数据契约

先用独立的、版本化草稿存储演示路径，保持原食谱及现有读取行为不变。
初次迁移建议在非暴露的内部schema创建`recipe_demo_variants`；真实DDL需在下一阶段
按项目流程生成并经过本地数据库测试，本文件不是可直接执行的迁移。

建议字段：

| 字段 | 用途/约束 |
|---|---|
| recipe_id | uuid，外键指向原recipes，不能绑定队友的其他食谱 |
| variant_version | 文本，与recipe_id组成唯一键 |
| source_fingerprint | 绑定原ID、URL、ingredients、steps，源文变化须重审 |
| input_fingerprint | 绑定实际演示食材及步骤 |
| payload | jsonb，选项、子配料、内部产物、演示文本及来源映射 |
| candidate_scores | jsonb，可为空，仅供审核和明确标识的演示展示 |
| approved_scores | 初始为空，不从候选复制；含difficulty的量表须另行定义 |
| review_status | 初始draft/ai_reviewed，不允许客户端改成approved |
| review_metadata | 审核者类型、版本、日期、限制，不伪造独立真人审核 |

草稿schema不加入Data API暴露列表，撤销客户端写入；仅授予invoker查询必需的
USAGE/SELECT，并由RLS限制已发布且源文一致的演示。不能直接通过Data API查该schema。
导入由受控后端执行，不把secret/service-role key放进应用；任何后续公开读接口须
明确其演示用途并单独授权，不能靠SECURITY DEFINER绕过权限问题。
安全依据：[Supabase RLS文档](https://supabase.com/docs/guides/database/postgres/row-level-security)。

## 页面接入建议（本轮未实现）

独立读取演示variant，不改变现有`get_recipes`/`get_recipe_ids`返回类型。
建议演示DTO包含原recipe_id、variant_version、source_url、演示ingredients/steps、
完整选项、选择说明、review_status、候选分值和未知字段。不要把候选分值放进
现有正式评分字段供筛选；也不将本地脚本直接打包进React Native应用。

页面清楚标示“项目演示版本；候选评分未校准”，允许查看原文和备选；缺少用量
显示“原文未提供”，不显示0或伪造默认量。过敏原功能单独设计，不能由空值判断安全。
生产式个性化筛选继续使用经批准的数据；演示浏览与该筛选保持分离。

## 迁移与接口验收清单

1. 确认数据契约、人工复核与评分口径；未确定的字段继续为空。
2. 再检查实时云端结构和小组分支差异，用CLI生成新迁移，在本地或专门测试库试验。
   不把草稿SQL放进会自动部署的migrations目录。
3. 小事务导入25个绑定ID的variant；已有同版本但不同指纹时拒绝覆盖，要求新版本。
   重复导入相同版本和指纹应幂等。只写新的variant表。
4. 验证原29份食谱、队友4份食谱、用户偏好及冰箱数据均未被修改；核查权限和advisors。
5. 测试匿名/已登录读取边界、禁止客户端写入、原文失配、未知字段、选项切换、
   父子配料展示、内部汤汁不重复采购以及既有RPC返回行为。
6. 需要重新选择备选时重新计算/复核路径，不沿用第一分支的分值。任何缺少用量或
   商品信息的记录不能宣称库存充足或过敏安全。
7. 再明确授权云端部署与队友页面接入。回退优先停用演示入口或撤销公开读取，
   保留版本和审核记录，不删除原食谱或队友数据。

## 本轮验证范围

本地测试直接覆盖标准化解释、第一选项策略、原文失配阻断、未知用量、半罐规格、
内部汤汁、证据定位、两条既有鲜版本、确定性及原始输入不变。云端只读结构核查
不等于迁移或页面联调通过；本轮没有运行任何新的云端导入或页面集成测试。
