# 《红墙序》第二批待接入剧情索引：「深宫众生」

- 基线分支：`hongqiangxu`（`3f34303`），参考第一批 `antigravity/hqx-story-draft`（120 条）避免题材重复
- 新增数量：**400 个事件 / 821 个选项与回应**（全部以 `life2.` 开头）
- 分配：妃嫔身世 80、宫斗及派系 100、宫人际遇 60、皇嗣成长 60、节宴与宫外见闻 60、跨旬旧事 40
- 状态：**独立保存于 `docs/待接入剧情第二批/`，未改游戏代码、旧档机制或已有剧情，未合并、未部署**

## 文件清单

| 文件 | 数量 | 题材 |
| --- | ---: | --- |
| `life2_backstory_a.js` | 40 | 妃嫔身世（queen/ferry/opera/herbs） |
| `life2_backstory_b.js` | 40 | 妃嫔身世（loom/rider/ink/plum） |
| `life2_intrigue_a.js` | 50 | 宫斗及派系（银两、炭火、联名、站队、拒绝与疏远） |
| `life2_intrigue_b.js` | 50 | 宫斗及派系（匿名条、伪证、背锅、换帅、旧怨与妥协） |
| `life2_servants.js` | 60 | 宫人际遇（侍女、嬷嬷、门房、厨娘、药童、马童等） |
| `life2_heirs.js` | 60 | 皇嗣成长（幼龄 3–6、学龄 7–11、少年 12–16，不限性别） |
| `life2_feasts_city.js` | 60 | 节宴 30 + 宫外见闻 30（东市/西市/茶楼/寺观/回府/黑市） |
| `life2_echoes.js` | 40 | 跨旬旧事（全部以 `after`/`delay`/`follow`/`same` 承接本批真实选择） |

## 接入与自检说明

- 全部事件仅使用 `hongqiangxu/js/engine/story.js` 已支持的字段：`tale(id, title, place, cast, script, choices, options)`。
- 包含拒绝、疏远、误会、冷场、妥协与关系恶化分支（多处 `like < 0` / `trust < 0` / `fear > 0`），不再让每个选项都通往 NPC 认可。
- 凡涉及银两支出的选项均对应实际 `silver: -N`，还款/追回均对应实际 `silver: +N`。
- 接入前请由小砚建立规则版本／迁移边界，确保历史存档按原规则重放后再启用本批新事件，并复跑长局重复率审计。

## 一、妃嫔身世 · 前半（1–40：queen / ferry / opera / herbs）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.back.1` | 娘家捎来的旧茶砖 | 当面拜访 | queen | 到场 | 11 / 10 | 记 l2BackQueenTeaGive |
| `life2.back.2` | 不肯改的字帖 | 当面拜访 | queen | 到场 | 11 / 10 | — |
| `life2.back.3` | 妹妹的嫁妆单 | 当面拜访 | queen | 好感≥18 | 10 / 12 | 记 l2BackQueenSis |
| `life2.back.4` | 严厉的乳母 | 当面拜访 | queen | 信任≥5 | 10 / 10 | — |
| `life2.back.5` | 幼时摔过的旧疤 | 当面拜访 | queen | 好感≥22 | 10 / 12 | — |
| `life2.back.6` | 空着的祖宅偏院 | 当面拜访 | queen | 8/9/10月 | 10 / 12 | — |
| `life2.back.7` | 不爱听的奉承 | 当面拜访 | queen | 谨慎≥3 | 10 / 10 | — |
| `life2.back.8` | 守规矩的代价 | 当面拜访 | queen | 好感≥30；信任≥12 | 9 / 14 | 记 l2BackQueenDream |
| `life2.back.9` | 被退回的绣帕 | 当面拜访 | queen | 好感≥20 | 10 / 12 | — |
| `life2.back.10` | 账本上的空行 | 当面拜访 | queen | 好感≥25；信任≥10 | 10 / 14 | — |
| `life2.back.11` | 外祖父的旧算盘 | 当面拜访 | ferry | 到场 | 11 / 10 | — |
| `life2.back.12` | 少收的那一文 | 当面拜访 | ferry | 到场 | 11 / 10 | — |
| `life2.back.13` | 涨水那年的船 | 当面拜访 | ferry | 5/6/7月 | 10 / 12 | — |
| `life2.back.14` | 不爱借钱给亲戚 | 当面拜访 | ferry | 到场 | 11 / 10 | 记 l2BackFerryRefuse |
| `life2.back.15` | 假银子吃过的亏 | 当面拜访 | ferry | 到场 | 10 / 10 | — |
| `life2.back.16` | 想修的石阶 | 当面拜访 | ferry | 好感≥20 | 10 / 12 | 记 l2BackFerrySteps |
| `life2.back.17` | 讨厌欠人情 | 当面拜访 | ferry | 到场 | 10 / 10 | — |
| `life2.back.18` | 输掉的赌局 | 当面拜访 | ferry | 到场 | 10 / 10 | — |
| `life2.back.19` | 河上的灯影 | 当面拜访 | ferry | 好感≥24 | 9 / 12 | — |
| `life2.back.20` | 母亲的旧账箱 | 当面拜访 | ferry | 好感≥26；信任≥10 | 9 / 14 | — |
| `life2.back.21` | 先生的木拍子 | 当面拜访 | opera | 到场 | 11 / 10 | — |
| `life2.back.22` | 辨得出脚步声 | 当面拜访 | opera | 到场 | 11 / 10 | — |
| `life2.back.23` | 唱错的字 | 当面拜访 | opera | 好感≥20 | 10 / 12 | 记 l2BackOperaScore |
| `life2.back.24` | 退回的银赏 | 当面拜访 | opera | 到场 | 10 / 10 | — |
| `life2.back.25` | 怕黑的毛病 | 当面拜访 | opera | 到场 | 10 / 10 | — |
| `life2.back.26` | 被挤走的师姐 | 当面拜访 | opera | 好感≥24 | 9 / 14 | — |
| `life2.back.27` | 不爱喝的甜汤 | 当面拜访 | opera | 到场 | 11 / 10 | — |
| `life2.back.28` | 写不完的唱本 | 当面拜访 | opera | 好感≥22；信任≥8 | 10 / 12 | 记 l2BackOperaBook |
| `life2.back.29` | 镜子里的旧发饰 | 当面拜访 | opera | 到场 | 10 / 10 | — |
| `life2.back.30` | 误会的掌声 | 当面拜访 | opera | 到场 | 10 / 10 | — |
| `life2.back.31` | 晒坏的艾草 | 当面拜访 | herbs | 到场 | 11 / 10 | — |
| `life2.back.32` | 妹妹的来信 | 当面拜访 | herbs | 到场 | 11 / 10 | 记 l2BackHerbsSis |
| `life2.back.33` | 不肯乱开的方子 | 当面拜访 | herbs | 到场 | 10 / 10 | — |
| `life2.back.34` | 旧药臼的裂纹 | 当面拜访 | herbs | 到场 | 10 / 10 | — |
| `life2.back.35` | 医者的脾气 | 当面拜访 | herbs | 到场 | 10 / 10 | — |
| `life2.back.36` | 偷抄的医案 | 当面拜访 | herbs | 好感≥24；信任≥10 | 9 / 14 | 记 l2BackHerbsNotes |
| `life2.back.37` | 药香熏过的衣裳 | 当面拜访 | herbs | 到场 | 11 / 10 | — |
| `life2.back.38` | 没救回来的老人 | 当面拜访 | herbs | 好感≥26；信任≥10 | 9 / 14 | — |
| `life2.back.39` | 给太医留的面子 | 当面拜访 | herbs | 到场 | 10 / 12 | — |
| `life2.back.40` | 想开一间小药铺 | 当面拜访 | herbs | 好感≥28；信任≥12 | 9 / 14 | — |

## 一、妃嫔身世 · 后半（41–80：loom / rider / ink / plum）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.back.41` | 不能剪掉的布边 | 当面拜访 | loom | 到场 | 11 / 10 | — |
| `life2.back.42` | 磨亮的铜顶针 | 当面拜访 | loom | 到场 | 11 / 10 | — |
| `life2.back.43` | 被冒名的绣样 | 当面拜访 | loom | 好感≥20 | 10 / 12 | 记 l2BackLoomProof |
| `life2.back.44` | 挑剔的颜色 | 当面拜访 | loom | 到场 | 11 / 10 | — |
| `life2.back.45` | 缝进夹层的银子 | 当面拜访 | loom | 到场 | 10 / 10 | — |
| `life2.back.46` | 乳娘老了 | 当面拜访 | loom | 好感≥22 | 10 / 12 | 记 l2BackLoomNurse |
| `life2.back.47` | 忍下的委屈 | 当面拜访 | loom | 好感≥24 | 10 / 12 | — |
| `life2.back.48` | 怕做错的衣裳 | 当面拜访 | loom | 到场 | 10 / 10 | — |
| `life2.back.49` | 拆掉的旧嫁衣 | 当面拜访 | loom | 好感≥26 | 9 / 12 | — |
| `life2.back.50` | 织样上的小错 | 当面拜访 | loom | 到场 | 10 / 10 | — |
| `life2.back.51` | 踩响的地板 | 当面拜访 | rider | 到场 | 11 / 10 | — |
| `life2.back.52` | 大哥的来信 | 当面拜访 | rider | 到场 | 11 / 10 | — |
| `life2.back.53` | 不会哭的性子 | 当面拜访 | rider | 到场 | 10 / 10 | — |
| `life2.back.54` | 边地的烤饼 | 当面拜访 | rider | 到场 | 11 / 10 | 记 l2BackRiderBread |
| `life2.back.55` | 不肯让的球场 | 当面拜访 | rider | 到场 | 10 / 10 | — |
| `life2.back.56` | 学不会的绕弯子 | 当面拜访 | rider | 到场 | 10 / 10 | — |
| `life2.back.57` | 挂在墙上的旧弓 | 当面拜访 | rider | 到场 | 10 / 12 | — |
| `life2.back.58` | 冬天的雪橇 | 当面拜访 | rider | 11/12/1月 | 10 / 10 | — |
| `life2.back.59` | 挑剔的马鞍 | 当面拜访 | rider | 到场 | 10 / 10 | — |
| `life2.back.60` | 怕见不到草原 | 当面拜访 | rider | 好感≥26；信任≥10 | 9 / 14 | — |
| `life2.back.61` | 改建了的旧园 | 当面拜访 | ink | 到场 | 11 / 10 | 记 l2BackInkGarden |
| `life2.back.62` | 不肯卖的画 | 当面拜访 | ink | 到场 | 10 / 10 | — |
| `life2.back.63` | 残缺的松烟墨 | 当面拜访 | ink | 到场 | 11 / 10 | — |
| `life2.back.64` | 厌恶应酬画 | 当面拜访 | ink | 到场 | 10 / 10 | — |
| `life2.back.65` | 舅父的批注 | 当面拜访 | ink | 到场 | 10 / 10 | — |
| `life2.back.66` | 偏爱阴天画画 | 当面拜访 | ink | 到场 | 11 / 10 | — |
| `life2.back.67` | 不敢画的人像 | 当面拜访 | ink | 好感≥24 | 9 / 14 | — |
| `life2.back.68` | 画册的空白页 | 当面拜访 | ink | 好感≥24 | 10 / 12 | 记 l2BackInkCorner |
| `life2.back.69` | 洗坏的一支笔 | 当面拜访 | ink | 到场 | 10 / 10 | — |
| `life2.back.70` | 讨厌被评价 | 当面拜访 | ink | 到场 | 10 / 10 | — |
| `life2.back.71` | 永远只送半盒 | 当面拜访 | plum | 到场 | 11 / 10 | 记 l2BackPlumHalf |
| `life2.back.72` | 长姐的香谱 | 当面拜访 | plum | 到场 | 11 / 10 | — |
| `life2.back.73` | 看人下菜碟 | 当面拜访 | plum | 薄情≥4 | 10 / 10 | — |
| `life2.back.74` | 记仇的鼻子 | 当面拜访 | plum | 到场 | 10 / 10 | — |
| `life2.back.75` | 不爱提童年 | 当面拜访 | plum | 到场 | 10 / 12 | — |
| `life2.back.76` | 试探的回礼 | 当面拜访 | plum | 到场 | 10 / 10 | — |
| `life2.back.77` | 配错的一炉香 | 当面拜访 | plum | 到场 | 11 / 10 | — |
| `life2.back.78` | 留给自己的香 | 当面拜访 | plum | 好感≥26；信任≥10 | 9 / 14 | 记 l2BackPlumTrue |
| `life2.back.79` | 怕被抛弃的精明 | 当面拜访 | plum | 好感≥30；信任≥12 | 9 / 14 | — |
| `life2.back.80` | 寄不出的谢礼 | 当面拜访 | plum | 好感≥22 | 10 / 12 | — |

## 二、宫斗及派系 · 前半（1–50）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.intrigue.1` | 少发的两两银 | 当面拜访 | consort | 野心≥3 | 12 / 9 | 记 l2Int1Proof |
| `life2.intrigue.2` | 拉拢的帖子 | 当面拜访 | consort | 好感≥10 | 12 / 10 | 记 l2Int2Join/l2Int2Refuse |
| `life2.intrigue.3` | 被截胡的汤药 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int3Note |
| `life2.intrigue.4` | 借人干活 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int4Lent |
| `life2.intrigue.5` | 宴前传来的话 | 当面拜访 | consort | 好感<35 | 11 / 10 | 记 l2Int5Warn |
| `life2.intrigue.6` | 联名上呈 | 当面拜访 | consort | 到场 | 12 / 10 | 记 l2Int6Sign/l2Int6NoSign |
| `life2.intrigue.7` | 被转送的礼 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.8` | 谁先开口求情 | 当面拜访 | consort | 到场 | 11 / 12 | 记 l2Int8Help |
| `life2.intrigue.9` | 空出的好宫室 | 当面拜访 | consort | 野心≥4 | 11 / 10 | 记 l2Int9Rival |
| `life2.intrigue.10` | 退回的谢礼 | 当面拜访 | consort | 谨慎≥4 | 10 / 10 | — |
| `life2.intrigue.11` | 借题发挥 | 当面拜访 | consort | 善妒≥4 | 11 / 10 | — |
| `life2.intrigue.12` | 半真半假的消息 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int12Gossip |
| `life2.intrigue.13` | 暗地里的推荐 | 当面拜访 | consort | 好感≥20 | 10 / 12 | 记 l2Int13Rec |
| `life2.intrigue.14` | 两头讨好 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.15` | 查出来的假账 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int15Coal |
| `life2.intrigue.16` | 被抢走的功劳 | 当面拜访 | consort | 到场 | 10 / 12 | 记 l2Int16Grudge |
| `life2.intrigue.17` | 拆台的玩笑 | 当面拜访 | consort | 善妒≥3 | 11 / 10 | — |
| `life2.intrigue.18` | 分给谁的炭 | 内务府 | maid | 11/12/1/2月 | 11 / 10 | 记 l2Int18Fair/l2Int18Note |
| `life2.intrigue.19` | 冷场的一桌茶 | 当面拜访 | consort | 好感<25 | 11 / 10 | 记 l2Int19Clear |
| `life2.intrigue.20` | 背后议论的丫头 | 六宫 | maid | 到场 | 11 / 10 | 记 l2Int20Saw/l2Int20Track |
| `life2.intrigue.21` | 被推出来当挡箭牌 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.22` | 买消息的价钱 | 黑市 | maid | 到场 | 10 / 12 | 记 l2Int22Clue/l2Int22Hint |
| `life2.intrigue.23` | 借势压人 | 当面拜访 | consort | 野心≥4 | 11 / 10 | — |
| `life2.intrigue.24` | 错送的贺礼 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.25` | 试探你的底牌 | 当面拜访 | consort | 知心≥15 | 11 / 10 | — |
| `life2.intrigue.26` | 拒绝站队 | 当面拜访 | consort | 好感≥15 | 10 / 12 | 记 l2Int26Neutral/l2Int26Ally |
| `life2.intrigue.27` | 暗中的绊子 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.28` | 不肯借的名册 | 当面拜访 | consort | 谨慎≥3 | 10 / 10 | — |
| `life2.intrigue.29` | 被利用的善心 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.30` | 当众赔不是 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.31` | 宫宴座次 | 节宴 | any | 1/5/8/12月 | 10 / 12 | — |
| `life2.intrigue.32` | 偷换的熏香 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.33` | 旧友反目 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.34` | 被偷看的信 | 当面拜访 | consort | 到场 | 10 / 12 | 记 l2Int34Seal |
| `life2.intrigue.35` | 银子买平安 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.36` | 不肯露面的靠山 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.37` | 一碗凉茶的试探 | 当面拜访 | consort | 好感<20 | 10 / 10 | — |
| `life2.intrigue.38` | 替谁说话 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.39` | 门外的礼物单 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.40` | 错位的账册 | 内务府 | maid | 到场 | 11 / 10 | — |
| `life2.intrigue.41` | 假意道歉 | 当面拜访 | consort | 好感<25 | 10 / 10 | — |
| `life2.intrigue.42` | 护着自己人 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.43` | 被剪坏的盆栽 | 御花园 | maid | 到场 | 10 / 10 | 记 l2Int43Thread |
| `life2.intrigue.44` | 空头的许诺 | 当面拜访 | consort | 薄情≥3 | 10 / 10 | — |
| `life2.intrigue.45` | 谁泄了口风 | 当面拜访 | consort | 好感≥15 | 10 / 12 | — |
| `life2.intrigue.46` | 争抢的太医 | 太医院 | maid | 到场 | 10 / 10 | — |
| `life2.intrigue.47` | 不肯让步的旧怨 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.48` | 借银子的算盘 | 当面拜访 | consort | 好感≥20 | 10 / 14 | 记 l2Int48Loan/l2Int48Small |
| `life2.intrigue.49` | 挑拨的话 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int49Sway |
| `life2.intrigue.50` | 势弱时的冷暖 | 当面拜访 | consort | 好感≥18 | 10 / 14 | 记 l2Int50Stick |

## 二、宫斗及派系 · 后半（51–100）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.intrigue.51` | 匿名塞进来的字条 | 住处 | maid | 到场 | 10 / 14 | 记 l2Int51Keep/l2Int51Check |
| `life2.intrigue.52` | 被退回的联名 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.53` | 冒充熟人的传话 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int53Fake |
| `life2.intrigue.54` | 谁该背这口锅 | 当面拜访 | consort | 到场 | 10 / 12 | 记 l2Int54Audit |
| `life2.intrigue.55` | 故意走漏的消息 | 当面拜访 | consort | 野心≥4 | 10 / 12 | — |
| `life2.intrigue.56` | 派系换帅 | 当面拜访 | consort | 位份≥嫔；好感≥20 | 10 / 12 | 记 l2Int56Lead |
| `life2.intrigue.57` | 被扣下的请安帖 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.58` | 假病躲差 | 当面拜访 | consort | 到场 | 10 / 10 | — |
| `life2.intrigue.59` | 偷听来的话 | 御花园 | maid | 到场 | 10 / 12 | 记 l2Int59Hank |
| `life2.intrigue.60` | 当面核对 | 当面拜访 | consort | 好感≥10 | 9 / 14 | 记 l2Int60Mercy |
| `life2.intrigue.61` | 谁在讨好太后 | 当面拜访 | consort | 善妒≥3 | 11 / 10 | — |
| `life2.intrigue.62` | 宴后酒疯 | 节宴 | any | 1/8/12月 | 10 / 12 | 记 l2Int62Save |
| `life2.intrigue.63` | 抢先告状 | 当面拜访 | consort | 好感<20 | 10 / 12 | — |
| `life2.intrigue.64` | 借口送礼探病 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.65` | 不肯分摊的礼钱 | 当面拜访 | consort | 到场 | 11 / 10 | 记 l2Int65Chip |
| `life2.intrigue.66` | 伪造的谢帖 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.67` | 利益一致的对手 | 当面拜访 | consort | 好感<20 | 10 / 14 | 记 l2Int67Deal |
| `life2.intrigue.68` | 替主子挡嘴 | 六宫 | maid | 到场 | 11 / 10 | — |
| `life2.intrigue.69` | 无声的排挤 | 节宴 | any | 1/5/8/12月 | 10 / 12 | — |
| `life2.intrigue.70` | 翻旧账的宴席 | 当面拜访 | consort | 善妒≥4 | 10 / 10 | — |
| `life2.intrigue.71` | 买通门房失败 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.72` | 被删掉的名字 | 内务府 | maid | 到场 | 10 / 12 | 记 l2Int72Fix/l2Int72Tell |
| `life2.intrigue.73` | 假装大度 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `life2.intrigue.74` | 私下的交易 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.75` | 被误伤的侍女 | 当面拜访 | consort | 到场 | 10 / 10 | — |
| `life2.intrigue.76` | 争着献艺 | 节宴 | any | 1/5/8/12月 | 10 / 12 | — |
| `life2.intrigue.77` | 告密者的代价 | 当面拜访 | consort | 到场 | 10 / 10 | — |
| `life2.intrigue.78` | 被冷落后的反击 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.79` | 旧怨新仇 | 当面拜访 | consort | 到场 | 10 / 12 | 记 l2Int79Complain |
| `life2.intrigue.80` | 谁拿走了最后一把伞 | 六宫 | maid | 4/5/6/7/8月 | 11 / 10 | 记 l2Int80Umbrella |
| `life2.intrigue.81` | 算错的份例银 | 内务府 | maid | 到场 | 10 / 14 | 记 l2Int81Honest/l2Int81Keep |
| `life2.intrigue.82` | 宴上抢先敬酒 | 节宴 | any | 1/5/8/12月 | 10 / 12 | — |
| `life2.intrigue.83` | 背地里的盟友 | 当面拜访 | consort | 好感≥30；信任≥12 | 10 / 14 | 记 l2Int83Cover |
| `life2.intrigue.84` | 拒接烫手山芋 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.85` | 被截走的家书 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.86` | 不讨喜的直话 | 当面拜访 | consort | 野心≥4 | 11 / 10 | — |
| `life2.intrigue.87` | 冷眼旁观 | 当面拜访 | consort | 好感<28 | 10 / 10 | — |
| `life2.intrigue.88` | 示好的旧仇人 | 当面拜访 | consort | 好感<25 | 10 / 14 | 记 l2Int88Truce |
| `life2.intrigue.89` | 被挪走的炭盆 | 住处 | maid | 11/12/1/2月 | 10 / 12 | — |
| `life2.intrigue.90` | 暗中帮衬 | 当面拜访 | consort | 好感≥18；11/12/1/2月 | 10 / 12 | 记 l2Int90Cream |
| `life2.intrigue.91` | 假传恩旨 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.92` | 被抄袭的贺词 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.93` | 派系分赃不均 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.94` | 不敢接的托付 | 当面拜访 | consort | 好感≥28；信任≥10 | 9 / 14 | — |
| `life2.intrigue.95` | 藏起来的证据 | 藏书阁 | maid | 到场 | 9 / 16 | 记 l2Int95Old/l2Int95Copy |
| `life2.intrigue.96` | 借酒问话 | 节宴 | any | 1/5/8/12月 | 10 / 14 | — |
| `life2.intrigue.97` | 失信的代价 | 当面拜访 | consort | 好感<30 | 9 / 14 | — |
| `life2.intrigue.98` | 被退回的证词 | 当面拜访 | consort | 到场 | 10 / 12 | — |
| `life2.intrigue.99` | 无言的妥协 | 当面拜访 | consort | 到场 | 10 / 14 | 记 l2Int99Peace |
| `life2.intrigue.100` | 风雨欲来 | 当面拜访 | consort | 到场 | 10 / 14 | 记 l2Int100Clean |

## 三、宫人际遇（60 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.servant.1` | 寄回家的半吊钱 | 住处 | maid | 到场 | 11 / 10 | 记 l2Srv1Help |
| `life2.servant.2` | 藏起来的碎饼 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.3` | 想出宫的年岁 | 庭院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.4` | 揉红的眼睛 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.5` | 被扣的饭菜 | 六宫 | maid | 到场 | 11 / 10 | — |
| `life2.servant.6` | 老嬷嬷的膝盖 | 庭院 | maid | 5/6/7/10/11月 | 11 / 10 | — |
| `life2.servant.7` | 不识字的门房 | 内务府 | maid | 到场 | 11 / 10 | 记 l2Srv7Gate |
| `life2.servant.8` | 打翻的墨碟 | 墨妙斋 | maid | 到场 | 11 / 10 | — |
| `life2.servant.9` | 绣房的夜工 | 庭院 | maid | 到场 | 10 / 10 | — |
| `life2.servant.10` | 想学认字的侍女 | 住处 | maid | 到场 | 11 / 12 | 记 l2Srv10Teach |
| `life2.servant.11` | 摔裂的陶罐 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.12` | 替姐妹顶班 | 住处 | maid | 到场 | 10 / 12 | — |
| `life2.servant.13` | 库房的老猫 | 内务府 | maid | 到场 | 11 / 10 | — |
| `life2.servant.14` | 怕冷的小马童 | 马球场 | maid | 11/12/1/2月 | 11 / 10 | 记 l2Srv14Coat |
| `life2.servant.15` | 不敢寄出的信 | 住处 | maid | 到场 | 11 / 12 | — |
| `life2.servant.16` | 熬坏的参汤 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.17` | 藏书阁的灰 | 藏书阁 | maid | 到场 | 11 / 10 | — |
| `life2.servant.18` | 小药童的错药 | 太医院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.19` | 花匠的嫁接法 | 御花园 | maid | 到场 | 11 / 10 | — |
| `life2.servant.20` | 吵架的两人 | 庭院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.21` | 偷偷练字的太监 | 六宫 | maid | 到场 | 11 / 10 | 记 l2Srv21Paper |
| `life2.servant.22` | 缝补旧鞋 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.23` | 守夜打盹 | 住处 | maid | 到场 | 10 / 10 | — |
| `life2.servant.24` | 误发的俸银 | 内务府 | maid | 到场 | 11 / 10 | — |
| `life2.servant.25` | 捡到的铜钥匙 | 御花园 | maid | 到场 | 11 / 10 | — |
| `life2.servant.26` | 老嬷嬷的忠告 | 庭院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.27` | 怕黑的新丫头 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.28` | 不肯收的小费 | 六宫 | maid | 到场 | 11 / 10 | 记 l2Srv28Loyal |
| `life2.servant.29` | 抱怨差事苦 | 庭院 | maid | 11/12/1/2月 | 11 / 10 | — |
| `life2.servant.30` | 被冤枉的丫头 | 住处 | maid | 到场 | 10 / 12 | — |
| `life2.servant.31` | 侍女的家乡菜 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.32` | 挑水的独腿汉 | 庭院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.33` | 想换班的宫人 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.34` | 被撕坏的账页 | 内务府 | maid | 到场 | 11 / 10 | — |
| `life2.servant.35` | 丢了香囊的丫头 | 御花园 | maid | 到场 | 11 / 10 | — |
| `life2.servant.36` | 偷听来的唱词 | 曲水亭 | maid | 到场 | 11 / 10 | — |
| `life2.servant.37` | 借来的棉衣 | 住处 | maid | 11/12/1/2月 | 11 / 10 | — |
| `life2.servant.38` | 算错的菜钱 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.39` | 藏在树洞里的核桃 | 御花园 | maid | 到场 | 11 / 10 | — |
| `life2.servant.40` | 夜半的哭声 | 庭院 | maid | 到场 | 10 / 12 | 记 l2Srv40Care |
| `life2.servant.41` | 剪坏的窗纸 | 住处 | maid | 10/11/12/1月 | 11 / 10 | — |
| `life2.servant.42` | 宫女的小秘密 | 庭院 | maid | 到场 | 10 / 12 | — |
| `life2.servant.43` | 老画工的眼花 | 墨妙斋 | maid | 到场 | 11 / 10 | — |
| `life2.servant.44` | 马倌的苦衷 | 马球场 | maid | 到场 | 11 / 10 | — |
| `life2.servant.45` | 多出来的茶点 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.46` | 争功的小太监 | 六宫 | maid | 到场 | 11 / 10 | — |
| `life2.servant.47` | 旧书架后的鞋 | 藏书阁 | maid | 到场 | 11 / 10 | — |
| `life2.servant.48` | 太医的午饭 | 太医院 | maid | 到场 | 11 / 10 | — |
| `life2.servant.49` | 不合身的冬衣 | 住处 | maid | 10/11/12/1月 | 11 / 10 | — |
| `life2.servant.50` | 侍女的旧帕子 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.51` | 偷藏的桂花 | 御花园 | maid | 9/10月 | 11 / 10 | — |
| `life2.servant.52` | 被骂哭的小厨童 | 小厨房 | maid | 到场 | 11 / 10 | — |
| `life2.servant.53` | 雨夜敲门声 | 住处 | maid | 4/5/6/7/8月 | 10 / 12 | 记 l2Srv53Dry |
| `life2.servant.54` | 想跟主子学的手艺 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.55` | 退下来的老笔 | 墨妙斋 | maid | 到场 | 11 / 10 | — |
| `life2.servant.56` | 争着干脏活 | 庭院 | maid | 11/12/1/2月 | 11 / 10 | — |
| `life2.servant.57` | 门前的野鸽子 | 住处 | maid | 到场 | 11 / 10 | — |
| `life2.servant.58` | 少算的工钱 | 内务府 | maid | 到场 | 10 / 12 | 记 l2Srv58Fair |
| `life2.servant.59` | 悄悄还回来 | 住处 | maid | 到场 | 10 / 12 | — |
| `life2.servant.60` | 一年到头 | 庭院 | maid | 12月 | 11 / 12 | — |

## 四、皇嗣成长（60 个：幼龄 / 学龄 / 少年）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.heir.1` | 不肯喝的米糊 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.2` | 门槛有多高 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.3` | 问不完的为什么 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.4` | 撕破的绘本 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.5` | 怕打雷的夜晚 | 皇嗣 | child | 5/6/7/8月；含年龄筛选 | 11 / 10 | — |
| `life2.heir.6` | 认错的邻居 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.7` | 护食的小猫 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.8` | 不肯分享的玩具 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.9` | 踩水坑 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.10` | 画在墙上的太阳 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.11` | 学叫父亲 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.12` | 睡前的故事 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.13` | 讨厌吃青菜 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.14` | 第一支毛笔 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.15` | 不想吃药 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.16` | 数不清的台阶 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.17` | 藏起来的糖人 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.18` | 学大人的样子 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.19` | 舍不得乳母 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.20` | 带土的小野菊 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.21` | 先生的戒尺 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.22` | 羡慕别宫的马 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.23` | 写坏的贺寿字 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.24` | 藏起来的零嘴 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.25` | 同学之间的拌嘴 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.26` | 偷看闲书 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.27` | 怕被比较 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.28` | 第一次下棋 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.29` | 帮小宫女说话 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.30` | 换牙的小缺口 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.31` | 挑食与长高 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.32` | 捡到的小雀 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.33` | 问起宫外的生活 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.34` | 给父母画的小像 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.35` | 不服气的小组长 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.36` | 怕冷不肯早起 | 皇嗣 | child | 11/12/1/2月；含年龄筛选 | 11 / 10 | — |
| `life2.heir.37` | 学做小风筝 | 皇嗣 | child | 3/4月；含年龄筛选 | 11 / 10 | — |
| `life2.heir.38` | 替宫人求情 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.39` | 书房里的新朋友 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.40` | 给帝看的一份功课 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.41` | 自己的主意 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.42` | 关于前程的困惑 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.43` | 被冷落的伴读 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.44` | 第一次独自处事 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.45` | 顶撞之后 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.46` | 读史的争议 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.47` | 听见闲话之后 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.48` | 悄悄准备的生辰礼 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.49` | 不喜欢的社交 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.50` | 学医还是习武 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.51` | 第一封给帝的短札 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.52` | 关于银钱的观念 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.53` | 失手打碎的旧物 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.54` | 想帮院里人 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.55` | 熬夜练琴 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.56` | 少年的沉默 | 皇嗣 | child | 按年龄段筛选 | 10 / 12 | — |
| `life2.heir.57` | 谈起旧时的你 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.58` | 学会拒绝 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.59` | 雨夜对弈 | 皇嗣 | child | 按年龄段筛选 | 11 / 10 | — |
| `life2.heir.60` | 站在台阶上 | 皇嗣 | child | 按年龄段筛选 | 10 / 14 | — |

## 五、节宴与宫外见闻（60 个：节宴 30 + 宫外 30）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.feast.1` | 多摆的一副筷子 | 节宴 | any | 1月 | 11 / 10 | — |
| `life2.feast.2` | 冷掉的屠苏酒 | 节宴 | any | 1月 | 11 / 10 | — |
| `life2.feast.3` | 压岁的小荷包 | 节宴 | any | 12月 | 11 / 10 | — |
| `life2.feast.4` | 散开的龙舟彩带 | 节宴 | any | 5月 | 11 / 10 | — |
| `life2.feast.5` | 咸甜粽子之争 | 节宴 | any | 5月 | 11 / 10 | — |
| `life2.feast.6` | 太浓的雄黄酒 | 节宴 | any | 5月 | 11 / 10 | — |
| `life2.feast.7` | 七夕穿针的彩线 | 节宴 | any | 7月 | 11 / 10 | — |
| `life2.feast.8` | 被风吹熄的巧灯 | 节宴 | any | 7月 | 11 / 10 | — |
| `life2.feast.9` | 中秋赏月的乌云 | 节宴 | any | 8月 | 11 / 10 | — |
| `life2.feast.10` | 切歪的月饼 | 节宴 | any | 8月 | 11 / 10 | — |
| `life2.feast.11` | 重阳糕里的硬核桃 | 节宴 | any | 9月 | 11 / 10 | — |
| `life2.feast.12` | 登高的台阶 | 节宴 | any | 9月 | 11 / 10 | — |
| `life2.feast.13` | 守岁的困意 | 节宴 | any | 12月 | 11 / 10 | — |
| `life2.feast.14` | 错发的新年帖 | 节宴 | any | 1月 | 11 / 10 | — |
| `life2.feast.15` | 酒酣的乐工 | 节宴 | any | 1/8/12月 | 11 / 10 | — |
| `life2.feast.16` | 席间掉的筷子 | 节宴 | any | 1/5/8/12月 | 11 / 10 | — |
| `life2.feast.17` | 菊花酒太苦 | 节宴 | any | 9月 | 11 / 10 | — |
| `life2.feast.18` | 雨夜宫宴 | 节宴 | any | 5/7/8月 | 11 / 10 | — |
| `life2.feast.19` | 失踪的香包 | 节宴 | any | 5月 | 11 / 10 | — |
| `life2.feast.20` | 烟花太响 | 节宴 | any | 12月 | 11 / 10 | — |
| `life2.feast.21` | 被冷落的远亲 | 节宴 | any | 1月 | 11 / 10 | — |
| `life2.feast.22` | 七夕晒书 | 节宴 | any | 7月 | 11 / 10 | — |
| `life2.feast.23` | 中秋灯谜 | 节宴 | any | 8月 | 11 / 10 | — |
| `life2.feast.24` | 席上的暖锅 | 节宴 | any | 12月 | 11 / 10 | — |
| `life2.feast.25` | 新酿的桂花醪 | 节宴 | any | 8月 | 11 / 10 | — |
| `life2.feast.26` | 忘带礼单 | 节宴 | any | 9月 | 11 / 10 | — |
| `life2.feast.27` | 谁的披风 | 节宴 | any | 1/12月 | 11 / 10 | — |
| `life2.feast.28` | 不爱吃姜的小姑娘 | 节宴 | any | 5月 | 11 / 10 | — |
| `life2.feast.29` | 七夕许愿纸 | 节宴 | any | 7月 | 11 / 10 | — |
| `life2.feast.30` | 年终的残烛 | 节宴 | any | 12月 | 11 / 10 | — |
| `life2.city.1` | 东市的旧绣线 | 东市 | maid | 到场 | 11 / 10 | — |
| `life2.city.2` | 裁缝的难处 | 东市 | maid | 到场 | 11 / 10 | — |
| `life2.city.3` | 卖发簪的老奶奶 | 东市 | maid | 到场 | 11 / 10 | — |
| `life2.city.4` | 讨价还价 | 东市 | maid | 到场 | 11 / 10 | — |
| `life2.city.5` | 街角的糖炒栗子 | 东市 | maid | 9/10/11月 | 11 / 10 | — |
| `life2.city.6` | 西市的假香料 | 西市 | maid | 到场 | 11 / 10 | — |
| `life2.city.7` | 异乡的陶瓷杯 | 西市 | maid | 到场 | 11 / 10 | — |
| `life2.city.8` | 受潮的药材 | 西市 | maid | 到场 | 11 / 10 | — |
| `life2.city.9` | 走丢的小男孩 | 西市 | maid | 到场 | 11 / 10 | — |
| `life2.city.10` | 驼队的铜铃 | 西市 | maid | 到场 | 11 / 10 | — |
| `life2.city.11` | 茶楼的新书段 | 茶楼 | maid | 到场 | 11 / 10 | — |
| `life2.city.12` | 邻桌的争论 | 茶楼 | maid | 到场 | 11 / 10 | — |
| `life2.city.13` | 窗外的卖花声 | 茶楼 | maid | 5/6/7/8月 | 11 / 10 | — |
| `life2.city.14` | 忘付茶钱的秀才 | 茶楼 | maid | 到场 | 11 / 10 | 记 l2City14Scholar |
| `life2.city.15` | 下雨天的茶客 | 茶楼 | maid | 到场 | 11 / 10 | — |
| `life2.city.16` | 寺观的早课钟 | 寺观 | maid | 到场 | 11 / 10 | — |
| `life2.city.17` | 签文看不懂 | 寺观 | maid | 到场 | 11 / 10 | — |
| `life2.city.18` | 寺后的菜园 | 寺观 | maid | 到场 | 11 / 10 | — |
| `life2.city.19` | 舍粥的门槛 | 寺观 | maid | 到场 | 11 / 10 | — |
| `life2.city.20` | 寺檐下的猫头鹰 | 寺观 | maid | 到场 | 11 / 10 | — |
| `life2.city.21` | 家门前的老槐树 | 回府 | maid | 到场 | 11 / 10 | — |
| `life2.city.22` | 家里的新晚辈 | 回府 | maid | 到场 | 11 / 10 | — |
| `life2.city.23` | 厨房里的家常汤 | 回府 | maid | 到场 | 11 / 10 | — |
| `life2.city.24` | 亲戚的请托 | 回府 | maid | 到场 | 11 / 12 | — |
| `life2.city.25` | 临行塞的布袋 | 回府 | maid | 到场 | 11 / 10 | — |
| `life2.city.26` | 黑市上的古旧铜镜 | 黑市 | maid | 到场 | 11 / 12 | — |
| `life2.city.27` | 匿名求医的怪客 | 黑市 | maid | 到场 | 11 / 12 | — |
| `life2.city.28` | 被查的私货 | 黑市 | maid | 到场 | 11 / 12 | — |
| `life2.city.29` | 低价甩卖的旧书 | 黑市 | maid | 到场 | 11 / 12 | — |
| `life2.city.30` | 陌生的传话人 | 黑市 | maid | 到场 | 10 / 14 | 记 l2City30Rumor |

## 六、跨旬旧事（40 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联链/旗标 |
| --- | --- | --- | --- | --- | --- | --- |
| `life2.echo.1` | 分出去的茶砖 | 当面拜访 | queen | 承 life2.back.1（隔2旬，同一人，选项0） | 16 / 一次 | 旧茶新韵·第2段 |
| `life2.echo.2` | 妹妹的回信 | 当面拜访 | queen | 承 life2.back.3（隔3旬，同一人，选项0） | 16 / 一次 | 中宫家书·第2段 |
| `life2.echo.3` | 被顶撞后的客气 | 当面拜访 | queen | 承 life2.back.3（隔2旬，同一人，选项1） | 16 / 一次 | 中宫家书·第2段 |
| `life2.echo.4` | 表哥的铺子黄了 | 当面拜访 | ferry | 承 life2.back.14（隔3旬，同一人，选项0） | 16 / 一次 | 渡口借贷·第2段 |
| `life2.echo.5` | 修好的南岸石阶 | 当面拜访 | ferry | 承 life2.back.16（隔3旬，同一人，选项1） | 16 / 一次 | 南岸石阶·第2段 |
| `life2.echo.6` | 补全的一段过门 | 当面拜访 | opera | 承 life2.back.28（隔3旬，同一人，选项0） | 16 / 一次 | 教坊残本·第2段 |
| `life2.echo.7` | 妹妹留在外祖母家 | 当面拜访 | herbs | 承 life2.back.32（隔3旬，同一人，选项0） | 16 / 一次 | 医家姊妹书·第2段 |
| `life2.echo.8` | 药草话题的隔阂 | 当面拜访 | herbs | 承 life2.back.32（隔2旬，同一人，选项1） | 16 / 一次 | 医家姊妹书·第2段 |
| `life2.echo.9` | 乳娘的新剪刀 | 当面拜访 | loom | 承 life2.back.46（隔3旬，同一人，选项0） | 16 / 一次 | 乳娘剪刀·第2段 |
| `life2.echo.10` | 灶房烤出的芝麻饼 | 当面拜访 | rider | 承 life2.back.54（隔2旬，同一人，选项0） | 16 / 一次 | 边地烤饼·第2段 |
| `life2.echo.11` | 后巷的藤架小景 | 当面拜访 | ink | 承 life2.back.68（隔3旬，同一人，选项1） | 16 / 一次 | 旧京新角落·第2段 |
| `life2.echo.12` | 又送了半盒香 | 当面拜访 | plum | 承 life2.back.71（隔3旬，同一人，选项0） | 16 / 一次 | 半盒香规矩·第2段 |
| `life2.echo.13` | 补回来的银子 | 当面拜访 | consort | 承 life2.intrigue.1（隔2旬，同一人，选项1） | 16 / 一次 | 花瓶扣银·第2段 |
| `life2.echo.14` | 没去那场茶席 | 当面拜访 | consort | 承 life2.intrigue.2（隔2旬，同一人，选项1） | 16 / 一次 | 茶席站队·第2段 |
| `life2.echo.15` | 借出去的人回来了 | 当面拜访 | consort | 承 life2.intrigue.4（隔2旬，同一人，选项0） | 16 / 一次 | 借人余波·第2段 |
| `life2.echo.16` | 躲过的一杯酒 | 当面拜访 | consort | 承 life2.intrigue.5（隔2旬，同一人，选项0） | 16 / 一次 | 宴前提醒·第2段 |
| `life2.echo.17` | 冬衣补发之后 | 当面拜访 | consort | 承 life2.intrigue.6（隔2旬，同一人，选项0） | 16 / 一次 | 联名补衣·第2段 |
| `life2.echo.18` | 保住了的老宫女 | 当面拜访 | consort | 承 life2.intrigue.8（隔3旬，同一人，选项0） | 16 / 一次 | 花瓶求情·第2段 |
| `life2.echo.19` | 银霜炭的对账 | 当面拜访 | consort | 承 life2.intrigue.15（隔2旬，同一人，选项0） | 16 / 一次 | 炭账查证·第2段 |
| `life2.echo.20` | 假条子里的线索 | 当面拜访 | consort | 承 life2.intrigue.22（隔3旬，选项0） | 14 / 一次 | 黑市线索·第2段 |
| `life2.echo.21` | 二十两如数奉还 | 当面拜访 | consort | 承 life2.intrigue.48（隔2旬，同一人，选项0） | 18 / 一次 | 急难周转·第2段 |
| `life2.echo.22` | 五两救急的回礼 | 当面拜访 | consort | 承 life2.intrigue.48（隔2旬，同一人，选项2） | 18 / 一次 | 急难周转·第2段 |
| `life2.echo.23` | 落井下的报应 | 当面拜访 | consort | 承 life2.intrigue.49（隔3旬，选项1） | 14 / 一次 | 流言反噬·第2段 |
| `life2.echo.24` | 雨夜撑腰的回音 | 当面拜访 | consort | 承 life2.intrigue.50（隔3旬，同一人，选项0） | 18 / 一次 | 冷暖自知·第2段 |
| `life2.echo.25` | 查清的假传话 | 当面拜访 | consort | 承 life2.intrigue.53（隔2旬，同一人，选项0） | 16 / 一次 | 冒名传话·第2段 |
| `life2.echo.26` | 那次合作真成了 | 当面拜访 | consort | 承 life2.intrigue.67（隔3旬，同一人，选项0） | 16 / 一次 | 亦敌亦友·第2段 |
| `life2.echo.27` | 还回来的油纸伞 | 住处 | maid | 承 life2.intrigue.80（隔2旬，选项0） | 15 / 一次 | 雨檐借伞·第2段 |
| `life2.echo.28` | 账房对出来的窟窿 | 内务府 | maid | 承 life2.intrigue.81（隔3旬，选项0） | 16 / 一次 | 多发俸银·第2段 |
| `life2.echo.29` | 新刨子寄到了 | 住处 | maid | 承 life2.servant.1（隔3旬，选项0） | 15 / 一次 | 弟弟的刨子·第2段 |
| `life2.echo.30` | 门房的提醒 | 住处 | maid | 承 life2.servant.7（隔3旬，选项0） | 15 / 一次 | 门房签条·第2段 |
| `life2.echo.31` | 侍女的第一页账 | 住处 | maid | 承 life2.servant.10（隔3旬，选项0） | 16 / 一次 | 认字记账·第2段 |
| `life2.echo.32` | 挑了一匹稳当马 | 马球场 | maid | 承 life2.servant.14（隔3旬，选项0） | 15 / 一次 | 冬日棉背心·第2段 |
| `life2.echo.33` | 写满字的废纸 | 六宫 | maid | 承 life2.servant.21（隔3旬，选项0） | 15 / 一次 | 练字太监·第2段 |
| `life2.echo.34` | 奶奶病情好转 | 庭院 | maid | 承 life2.servant.40（隔3旬，选项0） | 15 / 一次 | 奶奶病信·第2段 |
| `life2.echo.35` | 干爽公文的回报 | 内务府 | maid | 承 life2.servant.53（隔3旬，选项0） | 15 / 一次 | 雨夜公文·第2段 |
| `life2.echo.36` | 补回的半天工钱 | 内务府 | maid | 承 life2.servant.58（隔3旬，选项0） | 15 / 一次 | 瓦匠工钱·第2段 |
| `life2.echo.37` | 还茶钱的秀才 | 茶楼 | maid | 承 life2.city.14（隔3旬，选项0） | 16 / 一次 | 茶钱信义·第2段 |
| `life2.echo.38` | 换了人手的内务府 | 内务府 | maid | 承 life2.city.30（隔3旬，选项0） | 16 / 一次 | 内务风声·第2段 |
| `life2.echo.39` | 紫线头的去向 | 六宫 | maid | 承 life2.intrigue.43（隔2旬，选项1） | 15 / 一次 | 墨兰断叶·第2段 |
| `life2.echo.40` | 查账风波平息 | 当面拜访 | consort | 承 life2.intrigue.100（隔3旬，同一人，选项0） | 16 / 一次 | 采买查账·第2段 |
