# Adopted project ratings, version project-semantic-v1

Deployment verified: migration `20261112202334_nhlbi_project_ratings_v1.sql` is applied to the group Supabase project. All 25 rated recipes are returned by `get_recipes` without saved-user restrictions. Under equal effort limits 3/5/10, the effort gate admits 0/13/25 recipes before allergen restrictions. Missing allergen annotations continue to exclude results for users with allergies. Passing these checks verifies implementation and coverage, not user-calibrated ranking quality.

These 25 ratings were adopted for the user's requested project recommendation release on 2026-11-12 following an AI-assisted content review. NHLBI authored the recipes, not the scores. No independent human review, clinical validation, inter-rater agreement or user calibration is claimed. Historical lexical drafts and demo variants remain unchanged.

Energy measures active preparation, repetition, mixing and container handling; waiting time alone does not raise it. Dexterity measures cutting, peeling, grating, draining and fine assembly. Precision measures timing, doneness, heat adjustment, ratios and coordination. Difficulty is a separate overall judgment of preparation and execution complexity, not a synonym for dexterity. Chopping is true when the recipe requires cutting ingredients, including work listed in the ingredient list.

Anchors: 1–2 simple handling/minimal preparation with broad tolerance; 3–4 routine cutting or a single heated process; 5–6 substantial preparation, fine cutting or several monitored stages; 7–8 demanding repetition, hot transfers, tight timing or complex coordination; 9–10 exceptionally demanding fine assembly/coordination within this catalog. Dimension-specific evidence determines placement; scores are ordinal project estimates and equal intervals have not been established.

Assume ingredients require the preparation explicitly listed (including cooked/peeled potatoes), ordinary manual tools, and the stated recipe batch. Explicit premade/pureed ingredients do not imply making them from scratch. For alternatives, use the more demanding specified preparation, except unquantified dried-mushroom substitution is outside the fresh-mushroom rating scope. Actual aids/prepared ingredients can change demands. Do not infer new food temperatures, allergen clearance or substitutions from these scores.

The review JSON stores the exact current catalog ingredient/step arrays and individual reasons. Two catalog differences from the original import were checked: added 'individual' for grapes, and consolidated lemon juice for tuna. Neither changes the assessed task demands. SQL guards every source array and previous null score, updates all 25 atomically, preserves the other four records, and invalidates these adopted scores if source ingredients or steps later change. Allergen filtering remains a separate existing gate: a recipe can be eligible for effort matching and still be excluded for an allergic user.

| Recipe | Energy | Dexterity | Precision | Difficulty | Chopping | Review rationale |
|---|---:|---:|---:|---:|---|---|
| 20-Minute Chicken Creole | 5 | 5 | 4 | 5 | true | 切鸡肉细条并处理七种蔬菜/香草，准备量中等；高温炒鸡3–5分钟后转煮沸及焖煮，需要及时调火。 |
| Alaska Salmon Salad | 3 | 3 | 4 | 4 | true | 烤鱼、剥碎、冷却后拌合；芹菜与葱需要切碎。体力较低，但需判断鱼熟度及安排冷却。 |
| Apple Coffee Cake | 6 | 5 | 6 | 6 | true | 五杯苹果需去核削皮切块，坚果需切碎；筛粉、分三次拌稠面糊和烤盘搬运增加负担。配比、避免过拌和牙签熟度检查提高精细要求。 |
| Asian-Style Steamed Salmon | 3 | 5 | 5 | 5 | true | 鲜姜切末、菌菇切片、鱼分份需要刀工；单锅短时焖煮体力较低，4–5分钟鱼熟度与调火需注意。干菌菇替代准备未详述，评分适用鲜菌菇路径。 |
| Asparagus With Lemon Sauce | 4 | 5 | 5 | 5 | true | 修整芦笋、擦柠檬皮、切半挤汁去籽，需手部控制；蒸菜同时做酱并防止过熟，存在并行注意需求。 |
| Autumn Salad | 2 | 4 | 2 | 3 | true | 薄切苹果、切碎核桃后拌沙拉，操作总量低、无加热；薄切刀工使灵巧度高于精细时序要求。 |
| Baby Spinach With Golden Raisins and Pine Nuts | 5 | 4 | 6 | 5 | false | 高火炒松子需防焦；20 oz菠菜分多批加水翻炒，最后压出热水，属于反复热锅操作。没有切菜步骤，但有明显时机控制。 |
| Baked Fish | 4 | 4 | 5 | 5 | true | 蒜末和柠檬切块，鱼逐片浸液、裹屑并移入烤盘；重复湿滑食材操作和475°F烤箱使用需控制。 |
| Baked French Fries | 5 | 5 | 5 | 5 | true | 四个大土豆切半英寸长条、浸泡后彻底擦干，准备负担明显；高温烘烤中揭箔和翻面需控制，等待一小时不计体力。 |
| Baked Salmon Dijon | 3 | 4 | 4 | 4 | true | 切葱末和鱼分份后短暂搅拌酱料、抹酱烘烤；无持续搅拌，原关键词算法高估了whisk的体力。仍需判断鱼熟度。 |
| Baked Tilapia With Tomatoes | 5 | 5 | 4 | 5 | true | 四个番茄削皮切碎，另有橄榄、洋葱、蒜和柠檬准备；混合覆盖鱼后单次烘烤，准备量高于烹饪时序负担。 |
| Braised Cod With Leeks | 5 | 5 | 6 | 6 | true | 韭葱薄切、胡萝卜细条、土豆定厚切片和鱼分份；分阶段加菜及鱼，持续关注蔬菜软度和鱼熟度。 |
| Caribbean Pink Beans | 5 | 5 | 4 | 5 | true | 一磅豆子挑拣、浸泡沥水，重锅搬运和多种蔬菜/大蕉细切；长煮期间补水，时间宽容。隔夜等待不计体力。 |
| Chicken and Mushroom Fricassee | 6 | 6 | 7 | 7 | true | 多种蔬菜切丁、香草切末和鸡腿处理；热炖锅从炉灶移到烤箱再移回，捞鸡并调稠酱汁，多阶段热容器操作提高要求。 |
| Chicken Chile Stew | 7 | 6 | 6 | 7 | true | 三磅鸡切块，七个辣椒需烤、去皮去籽切碎；分批煎鸡、转移重锅和高火脱釉，准备及热锅处理较重。90分钟焖煮不直接增加体力分。 |
| Chicken Picadillo | 6 | 6 | 5 | 6 | true | 洋葱、双色椒细切，鸡肉切细条，蒜捣碎及香草/橄榄处理；翻炒后加多种调料焖煮并捞月桂叶，准备密集。 |
| Chicken Salad | 4 | 4 | 4 | 4 | true | 第一步明确要求烤鸡、切块、冷藏，不能当作直接使用熟鸡的两步冷拌菜；芹菜需切碎。原文烤制细节简略，评分不是烤鸡安全操作指南。 |
| Cold Fusilli Pasta with Summer Vegetables | 6 | 6 | 5 | 6 | true | 三夸脱沸水煮面后沥洗，另有薄切椒、洋葱、刨/切西葫芦及奶酪准备；热锅沥水和多种刀工增加体力与灵巧度。 |
| Couscous With Carrots, Walnuts, and Raisins | 4 | 5 | 4 | 5 | true | 核桃切碎、胡萝卜削皮刨丝或薄切；烘炒粗麦粉后缓慢加水，煮沸离火焖放。刀工较高但多为单锅顺序操作。 |
| Creamy Squash Soup With Shredded Apples | 5 | 6 | 6 | 6 | true | 苹果削皮刨丝或切细条，微波解冻与备料并行；奶分次加入持续搅拌并在将沸时停火。冷冻南瓜泥不额外假定手工处理整南瓜。 |
| Flavorful Green Beans | 5 | 4 | 4 | 5 | true | 两磅豆角清洗逐条掐尖，葱蒜切碎，使用煮锅与炒锅；反复准备及容器转移增加体力，偶尔搅拌且熟度窗口较宽。 |
| Fresh Lumpia (Lumpiang Sariwa) | 8 | 9 | 8 | 9 | true | 五种蔬菜切细丝、虾去壳去肠、蒜处理；炒馅沥汤留汁再调稠酱，薄皮浸软立即擦干并重复包卷，细手工与多阶段协调最高。 |
| Garden Potato Salad | 6 | 5 | 4 | 6 | true | 食材栏明确三磅土豆煮熟、去皮、切半英寸块，还需处理芹菜葱和香草；搬锅沥水及搅拌机操作不可忽略。冷藏等待不计体力。 |
| Grapesicles | 3 | 6 | 3 | 5 | false | 96颗葡萄清洗后逐颗穿在尖木签上，重复精确对位使灵巧度明显高于体力；交替颜色和冷冻安排控制较简单，无切菜要求。 |
| Grilled Tuna With Chickpea and Spinach Salad | 5 | 5 | 7 | 6 | true | 鱼分份、蒜与香草切末、番茄切瓣和鹰嘴豆沥洗；高温烤架/近热源烤炉，每面3–4分钟翻鱼，同时备沙拉，时机控制较高。 |
