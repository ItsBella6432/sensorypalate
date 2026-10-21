# NHLBI 演示路径与逐条评分复核

这是 AI 辅助源文与语义复核，不是独立真人复核或用户能力校准。全部记录仍不可直接用于线上筛选。
演示默认原文第一项；备选完整保留，未知数量不补值，内部汤汁不外购。原始数据未改。
评分顺序为 Energy / Dexterity / Precision。? 表示未知；Difficulty 全部未知，不拿 dexterity 顶替。
分值仍使用 rubric 1.0.0，仅输入改为明确演示路径；没有伪造真人批准或验证结果。

| 食谱 | 原文候选 E/D/P | 演示候选 E/D/P | 状态 |
|---|---|---|---|
| 20-Minute Chicken Creole | 4 / 5 / 4 | 4 / 5 / 4 | 待独立人工与用户校准 |
| Alaska Salmon Salad | 2 / 3 / 3 | 2 / 3 / 3 | 待独立人工与用户校准 |
| Apple Coffee Cake | 3 / 4 / 8 | 3 / 4 / 8 | 待独立人工与用户校准 |
| Asian-Style Steamed Salmon | 3 / 5 / 6 | 3 / 5 / 6 | 待独立人工与用户校准 |
| Asparagus With Lemon Sauce | 6 / 4 / 4 | 6 / 4 / 4 | 待独立人工与用户校准 |
| Autumn Salad | 2 / 3 / 3 | 2 / 3 / 3 | 待独立人工与用户校准 |
| Baby Spinach With Golden Raisins and Pine Nuts | 3 / 1 / ? | 3 / 1 / ? | 待独立人工与用户校准 |
| Baked Fish | 3 / 5 / 4 | 3 / 5 / 4 | 待独立人工与用户校准 |
| Baked French Fries | 3 / 3 / 7 | 3 / 3 / 7 | 待独立人工与用户校准 |
| Baked Salmon Dijon | 5 / 5 / 7 | 5 / 5 / 7 | 待独立人工与用户校准 |
| Baked Tilapia With Tomatoes | 2 / 6 / 5 | 2 / 6 / 5 | 待独立人工与用户校准 |
| Braised Cod With Leeks | 4 / 4 / 8 | 4 / 4 / 8 | 待独立人工与用户校准 |
| Caribbean Pink Beans | 3 / 7 / 4 | 3 / 7 / 4 | 待独立人工与用户校准 |
| Chicken and Mushroom Fricassee | 5 / 6 / 6 | 5 / 6 / 6 | 待独立人工与用户校准 |
| Chicken Chile Stew | 4 / 4 / 4 | 4 / 4 / 4 | 待独立人工与用户校准 |
| Chicken Picadillo | 6 / 7 / 4 | 6 / 7 / 4 | 待独立人工与用户校准 |
| Chicken Salad | 2 / 3 / ? | 2 / 3 / ? | 待独立人工与用户校准 |
| Cold Fusilli Pasta with Summer Vegetables | 6 / 8 / 4 | 6 / 8 / 4 | 待独立人工与用户校准 |
| Couscous With Carrots, Walnuts, and Raisins | 5 / 6 / 3 | 5 / 4 / ? | 待独立人工与用户校准 |
| Creamy Squash Soup With Shredded Apples | 6 / 6 / 6 | 5 / 2 / 4 | 待独立人工与用户校准 |
| Flavorful Green Beans | 3 / 3 / 4 | 3 / 3 / 4 | 待独立人工与用户校准 |
| Fresh Lumpia (Lumpiang Sariwa) | 6 / 10 / 7 | 6 / 10 / 7 | 待独立人工与用户校准 |
| Garden Potato Salad | 2 / 4 / 4 | 2 / 4 / 4 | 待独立人工与用户校准 |
| Grapesicles | 1 / 4 / ? | 1 / 4 / ? | 待独立人工与用户校准 |
| Grilled Tuna With Chickpea and Spinach Salad | 3 / 7 / 8 | 3 / 7 / 8 | 待独立人工与用户校准 |

## 20-Minute Chicken Creole

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/20-minute-chicken-creole)

- 工作量复核：细切鸡胸、切蔬菜和香草构成主要准备工作；鲜罗勒、欧芹各1 tbsp，不混入干香草路径。
- 控制要求及限制：同时含高温翻炒与短时搅拌；原食谱标题的20分钟不能当作体力评分。
- 当前候选：4 / 5 / 4；正式评分仍为空。
- 原文绑定指纹：`a5fd63114db7a63757586c3b956e987f9a6298c342e79cf2f0c00dc6c619def5`。

## Alaska Salmon Salad

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/alaska-salmon-salad)

- 工作量复核：烤熟、拆碎、冷藏后混合；切葱和芹菜发生在原料准备中。
- 控制要求及限制：冷藏时间不计体力；烤制的温度与时长原文未量化，不能把缺失当作低精度要求。
- 当前候选：2 / 3 / 3；正式评分仍为空。
- 原文绑定指纹：`8022f022a9bc47e4a5c4076938c75bdd3d10f9ae796c1fdc97f2a18666c921ba`。

## Apple Coffee Cake

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/apple-coffee-cake)

- 工作量复核：去核去皮切苹果、打蛋、过筛、分次混合后烘烤；不因静置30分钟提高体力分。
- 控制要求及限制：牙签检测、烤箱温度和分批拌入需要关注；算法可能未完整识别过筛、打蛋等劳动。
- 当前候选：3 / 4 / 8；正式评分仍为空。
- 原文绑定指纹：`b44c19b2bf8d60257a41c589ddd1e59efbe661dc3be49e697ddc21d9aaa0bb17`。

## Asian-Style Steamed Salmon

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/asian-style-steamed-salmon)

- 工作量复核：采用菌盖和鲜姜末，不假设干香菇用量及泡发过程。
- 控制要求及限制：薄切/分份鱼肉与短时间炖煮影响操作控制；覆盖锅盖不是无监管烹饪。
- 当前候选：3 / 5 / 6；正式评分仍为空。
- 原文绑定指纹：`86bfb4166ebd2762191bf996a16758f1df63c5866b29cb69b3ff9123498cd293`。

## Asparagus With Lemon Sauce

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/asparagus-lemon-sauce)

- 工作量复核：柠檬皮刨丝、切半榨汁与蒸芦笋同时进行。
- 控制要求及限制：两任务并行和热蒸汽需单独评审；步骤中的不要煮过头不应抹掉此前的正向动作。
- 当前候选：6 / 4 / 4；正式评分仍为空。
- 原文绑定指纹：`1591085d5a2e40c7d64a63da4be0de99d6635a21a193ca894a2f8552ef5aaf82`。

## Autumn Salad

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/autumn-salad)

- 工作量复核：采用混合生菜；苹果薄片和碎核桃的准备不能因凉拌步骤短而漏计。
- 控制要求及限制：约5 cups不是所有包装的通用换算；凉拌缺少精度关键词不能证明低需求。
- 当前候选：2 / 3 / 3；正式评分仍为空。
- 原文绑定指纹：`8f0b096d1704379862001f8b07e4a1148b31c35f1c04ea1241386fbac45b0b3f`。

## Baby Spinach With Golden Raisins and Pine Nuts

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baby-spinach-golden-raisins-and)

- 工作量复核：反复少量加入菠菜、翻炒并挤出水分；并非只需一次搅拌。
- 控制要求及限制：少量多次和热水挤压可能被词法规则低估；需要真人确认操作难度。
- 当前候选：3 / 1 / ?；正式评分仍为空。
- 原文绑定指纹：`b8a97bf7d848a144e030857859d6aa91a202f57c88a76d099e663a322d17f7e0`。

## Baked Fish

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-fish)

- 工作量复核：采用脱脂buttermilk与碎玉米片，保留逐片双面裹料路线。
- 控制要求及限制：裹料、重复处理、热烤箱影响操作；碎玉米片的碾碎劳动可能未被充分计入。
- 当前候选：3 / 5 / 4；正式评分仍为空。
- 原文绑定指纹：`8c18edbd9cf5a69d1f7db9146ac6843e25605e4ee3ab494505747525427f80da`。

## Baked French Fries

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-french-fries)

- 工作量复核：切半英寸长条、彻底擦干、涂油、烘烤、翻面；冷藏1小时不增加体力分。
- 控制要求及限制：475°F和热盘操作、厚度控制需审阅；总时间不能替代主动劳动量。
- 当前候选：3 / 3 / 7；正式评分仍为空。
- 原文绑定指纹：`d94d05afa106b5b3f33048c4d3baad15593525c6d9b3bafca002bdaddd3120c0`。

## Baked Salmon Dijon

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-salmon-dijon)

- 工作量复核：细切葱、分份鱼肉、手动搅打酱汁、涂抹后烤制。
- 控制要求及限制：不可因为名称包含干香草就省掉手动搅打；高温及鱼肉熟度控制仍需人工校准。
- 当前候选：5 / 5 / 7；正式评分仍为空。
- 原文绑定指纹：`b3b507a88e120630ab8d1ae0198c2c4486e3e897520eb720088a3fa52348266a`。

## Baked Tilapia With Tomatoes

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/baked-tilapia-tomatoes)

- 工作量复核：西红柿去皮切碎、蒜末、洋葱丁、鱼肉摆盘后烤制；欧芹和柠檬同时保留且量未知。
- 控制要求及限制：未知装饰用量仍是阻断项，不补数字；不能按缺少用量推断零准备负担。
- 当前候选：2 / 6 / 5；正式评分仍为空。
- 原文绑定指纹：`94bf219e7cfaf8b0003014760444ce333c73dc2b73b7b21a79db0aa62229403b`。

## Braised Cod With Leeks

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/braised-cod-leeks)

- 工作量复核：采用鲜欧芹；韭葱薄片、胡萝卜细条、土豆片及鱼肉分份形成刀工负担。
- 控制要求及限制：锅上炖煮、加鱼与熟度判断需关注；刀工与精度不是同一维度。
- 当前候选：4 / 4 / 8；正式评分仍为空。
- 原文绑定指纹：`2d46e23a9d38342b6bbb38e0aad8b2f72b4d2e3d6846f52bddf146182cad7a47`。

## Caribbean Pink Beans

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/caribbean-pink-beans)

- 工作量复核：挑豆、浸泡、沥水、长时煮豆后加入细切食材。
- 控制要求及限制：过夜浸泡不加体力分，但约1小时煮豆仍要检查水位；不能把等待误认为完全无人监管。
- 当前候选：3 / 7 / 4；正式评分仍为空。
- 原文绑定指纹：`46acceb2f03f19514da573befedc3a956e09a9ba70da424fde433fc9413c8ae2`。

## Chicken and Mushroom Fricassee

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-and-mushroom-fricassee)

- 工作量复核：采用生珍珠洋葱、去皮鸡腿、鲜欧芹和细香葱各2 tbsp；保持分组与份量。
- 控制要求及限制：先炉灶后烤箱再返回炉灶，切碎及热锅搬动是主要负担；腿支数与1 lb不是通用换算。
- 当前候选：5 / 6 / 6；正式评分仍为空。
- 原文绑定指纹：`4d8d63642d800ca59c210ce87e9e4162bb318b24423b396271c0714519bce1c0`。

## Chicken Chile Stew

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-chile-stew)

- 工作量复核：采用去骨去皮鸡胸切块；辣椒烤制去皮去籽和蒜压碎也在准备范围。
- 控制要求及限制：分批煎、热锅去釉和刮汁需要控制；1.5小时慢煮不能直接映射为高体力。
- 当前候选：4 / 4 / 4；正式评分仍为空。
- 原文绑定指纹：`f46e821ca64ad165276a57842d056d87a7721495f8d5a5a0fb5fb18261df5ed0`。

## Chicken Picadillo

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-picadillo)

- 工作量复核：采用1 tbsp鲜香菜装饰；洋葱椒细切、蒜压碎、鸡肉细条、橄榄切碎均保留。
- 控制要求及限制：不采用含义未明的dried coriander；翻炒熟度描述未量化，不能由候选精度值担保安全。
- 当前候选：6 / 7 / 4；正式评分仍为空。
- 原文绑定指纹：`94cae61e8b7b8299d5ac2b00452a101a179a4863b227eb790bbbecb3e5d0e0cb`。

## Chicken Salad

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/chicken-salad)

- 工作量复核：先烤鸡、切块、冷藏后混合；不是只读取拌沙拉两步。
- 控制要求及限制：源文未给烤鸡时间/温度，保留未知；不可把未知精度填成1。
- 当前候选：2 / 3 / ?；正式评分仍为空。
- 原文绑定指纹：`c3e2743226654e49ecf6f99a9ca7582bd9f15ce96eb51c37966ed9f7054499fe`。

## Cold Fusilli Pasta with Summer Vegetables

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/cold-fusilli-pasta-summer)

- 工作量复核：鹰嘴豆别名合并；西葫芦采用细丝，罗勒采用鲜版本。
- 控制要求及限制：蔬菜切形、煮面与沥水均需计入；整罐15.5 oz不是沥干质量。
- 当前候选：6 / 8 / 4；正式评分仍为空。
- 原文绑定指纹：`43d67ed2600683602c33cf9c0004b3c1d0c087ff749a314ed93478723201aa22`。

## Couscous With Carrots, Walnuts, and Raisins

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/couscous-carrots-walnuts-and)

- 工作量复核：采用pumpkin pie spice和胡萝卜丝；核桃粗切、炉灶翻炒后静置。
- 控制要求及限制：胡萝卜cut in half修饰范围仍未清楚，未猜测；这份评分需带着未决准备细节使用。
- 当前候选：5 / 4 / ?；正式评分仍为空。
- 原文绑定指纹：`f0a215cbf36bac47bb370e86685c3141f7d51593f738c8d608f0777fa10be8d7`。

## Creamy Squash Soup With Shredded Apples

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/creamy-squash-soup-shredded-apples)

- 工作量复核：苹果采用手工刨丝路线，不混入食物处理机或细切路线。
- 控制要求及限制：需要微波解冻、并行备苹果、分次加奶和搅拌；候选精度降低不代表已证明更容易。
- 当前候选：5 / 2 / 4；正式评分仍为空。
- 原文绑定指纹：`e3db2c98659f4ef634407472e4c3c7dcd9e6631bd5914aac217206b2e974543f`。

## Flavorful Green Beans

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/flavorful-green-beans)

- 工作量复核：摘豆尖、切葱蒜、煮豆与另锅炒香后合并。
- 控制要求及限制：摘尖和多锅处理可能被词法评分漏计；较长煮制与间歇搅拌需分开讨论。
- 当前候选：3 / 3 / 4；正式评分仍为空。
- 原文绑定指纹：`9291820f516b083e45c16399c0bf2a6ce2ed1021ab658b9d392ce47b7c0c7416`。

## Fresh Lumpia (Lumpiang Sariwa)

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/fresh-lumpia-lumpiang-sariwa)

- 工作量复核：采用鸡胸绞肉及第一种春卷皮；保留切丝、过滤馅料、制酱、浸皮、折卷和重复装配。
- 控制要求及限制：1 cup汤汁来自第4步并用于第5步，不重复采购；春卷皮商品成分未知，不作过敏安全结论。
- 当前候选：6 / 10 / 7；正式评分仍为空。
- 原文绑定指纹：`bee26d2c23b580d7b9bc7d10307508862bd4ded67ff00375629543500a2ca9cd`。

## Garden Potato Salad

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/garden-potato-salad)

- 工作量复核：土豆在原料里要求煮熟去皮切块；酱汁采用blender路径后两阶段冷藏。
- 控制要求及限制：煮土豆发生在正式步骤之外，词法动作数可能低估体力；冷藏不加体力分。
- 当前候选：2 / 4 / 4；正式评分仍为空。
- 原文绑定指纹：`0117a47ce7071f4f568c41466a01c955f998a27d4c38ca50f93b8b558a66b27e`。

## Grapesicles

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/grapesicles)

- 工作量复核：洗葡萄、交替颜色穿签、冷冻；木签属于工具不是食材。
- 控制要求及限制：穿签需要抓握和对位，即便未检出精度关键词也不能给最低精度分。
- 当前候选：1 / 4 / ?；正式评分仍为空。
- 原文绑定指纹：`e26c91a7f36d291f741026964c14371e61461cce6693e42fcb56feb94f26a7cf`。

## Grilled Tuna With Chickpea and Spinach Salad

[NHLBI 原食谱](https://www.nhlbi.nih.gov/health/heart-healthy-living/healthy-foods/healthy-eating-recipes/grilled-tuna-chickpea-and-spinach)

- 工作量复核：采用橄榄油和原文第一种oregano；用grill pan而非broiler；鹰嘴豆为半罐。
- 控制要求及限制：保留每面3–4分钟及鱼肉熟度文本；高温翻面和夹取需要实际评审，不能由词法分值保证。
- 当前候选：3 / 7 / 8；正式评分仍为空。
- 原文绑定指纹：`eb87f93b5d05e78182a62d4de18c3372628ab6fe25deb0b8d2ed7e94a272cd03`。

## 接入前仍需完成

独立人工复核、评分与用户自评量表校准、未决数量/商品成分/处理范围确认，以及数据库迁移和接口测试。
本次未变更云端、既有 RPC、前端或原始 NHLBI 配方。
