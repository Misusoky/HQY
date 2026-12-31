# 《红墙序》待接入剧情包索引

- 基线分支：`hongqiangxu`（`3f34303`）
- 新增数量：**120 个事件 / 240 个选项与回应**
- 状态：**独立保存，未接入 `hongqiangxu/index.html` 与事件池，未改任何原有事件、规则、数值、存档协议或随机逻辑，未提交、未部署**
- 格式：严格沿用 `hongqiangxu/js/engine/story.js` 的 `tale(id, title, place, cast, script, choices, options)` 接口与既有字段。

## 文件清单

| 文件 | 数量 | 内容 |
| --- | ---: | --- |
| `hqx_pending_audience.js` | 30 | 皇帝日常相处、御前拜访（十种帝设各 2 个不同阶段 + 10 个季节/位份/回响通用） |
| `hqx_pending_night.js` | 20 | 夜话、承宠前后及次晨相处（十种帝设各 1 个 + 5 个关系边界/意愿 + 5 个次晨） |
| `hqx_pending_palace.js` | 30 | 六宫拜访、妃嫔交游及积怨（八位核心角色各 2 个不同阶段 + 14 个性情与 NPC 互动） |
| `hqx_pending_places.js` | 25 | 御花园 4、藏书阁 4、小厨房 4、马球场 4、太医院 4、曲水亭 2、内务府 1、墨妙斋 1、六宫 1 |
| `hqx_pending_chains.js` | 15 | 5 条 3 阶段跨旬链条（炭账风波、旧信回音、失窃的玉蝉、琴谱旧账、同舟一程） |

## 机制建议（供小砚审核）

- 所有 120 个事件均**仅使用当前 `engine/story.js` 已支持的字段**，可直接通过校验并按原机制结算。
- `hqx_pending_night.js` 中标记 `// [机制建议] stageHint: 'morning_after'` 的 5 个次晨事件目前以 `place: 'night'` 挂载，若后续希望拆分到独立「侍寝次晨」转场弹窗中，可按该注释新增路由条件。
- 接入前需为新规则建立规则版本／迁移边界，确保历史存档按原规则完整重放，新事件仅在版本边界后生效。
- 建议接入后复跑 `node tests/hqx/long-audit.mjs` 与 `node tests/hqx/scene-lock.mjs` 检查御前、夜间与各高重复地点的重复率变化。

## 一、皇帝日常相处、御前拜访（30 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联旗标/链 |
| --- | --- | --- | --- | --- | --- | --- |
| `audx.p0.coat` | 旧大氅的里子 | 当面拜访 | 皇帝 | 帝设:寡言念旧；好感<40 | 18 / 8 | 记 audxOldCoat |
| `audx.p0.letterbox` | 匣子里的旧名帖 | 当面拜访 | 皇帝 | 帝设:寡言念旧；好感≥28；知心≥16 | 16 / 10 | 记 audxOldFriends |
| `audx.p1.tea` | 退回去的新茶 | 当面拜访 | 皇帝 | 帝设:清冷自持；好感<40 | 18 / 8 | — |
| `audx.p1.rain` | 廊下避雨 | 当面拜访 | 皇帝 | 帝设:清冷自持；好感≥30；知心≥18 | 16 / 10 | — |
| `audx.p2.shoe` | 门外那双鞋 | 当面拜访 | 皇帝 | 帝设:热烈多疑；好感<40 | 18 / 8 | — |
| `audx.p2.trust` | 先告诉谁 | 当面拜访 | 皇帝 | 帝设:热烈多疑；好感≥32；知心≥18 | 16 / 10 | 记 audxNoBlame |
| `audx.p3.medicine` | 换过的药碗 | 当面拜访 | 皇帝 | 帝设:沉稳护短；好感<40 | 18 / 8 | — |
| `audx.p3.giftcut` | 退回的寿礼 | 当面拜访 | 皇帝 | 帝设:沉稳护短；好感≥28；知心≥16 | 16 / 10 | 记 audxGiftCheck |
| `audx.p4.clock` | 走慢的水漏 | 当面拜访 | 皇帝 | 帝设:务实好奇；好感<40 | 18 / 8 | — |
| `audx.p4.recipe` | 改良的炭盆 | 当面拜访 | 皇帝 | 帝设:务实好奇；好感≥26；知心≥15 | 16 / 10 | 记 audxStovePlan |
| `audx.p5.parrots` | 学舌的鸟 | 当面拜访 | 皇帝 | 帝设:风趣敏锐；好感<40 | 18 / 8 | — |
| `audx.p5.boring` | 最难接的话 | 当面拜访 | 皇帝 | 帝设:风趣敏锐；好感≥30；知心≥18 | 16 / 10 | — |
| `audx.p6.name` | 记错的姓氏 | 当面拜访 | 皇帝 | 帝设:温和多虑；好感<40 | 18 / 8 | — |
| `audx.p6.cat` | 台阶上的猫 | 当面拜访 | 皇帝 | 帝设:温和多虑；好感≥26；知心≥15 | 16 / 10 | — |
| `audx.p7.inkstone` | 摔裂的砚台 | 当面拜访 | 皇帝 | 帝设:正直急躁；好感<40 | 18 / 8 | — |
| `audx.p7.promise` | 爽约的赔礼 | 当面拜访 | 皇帝 | 帝设:正直急躁；好感≥30；知心≥18 | 16 / 10 | 记 audxEarlyWord |
| `audx.p8.riddle` | 对不上联 | 当面拜访 | 皇帝 | 帝设:聪明好胜；好感<40 | 18 / 8 | — |
| `audx.p8.wager` | 一盘快棋 | 当面拜访 | 皇帝 | 帝设:聪明好胜；好感≥28；知心≥18 | 16 / 10 | — |
| `audx.p9.calendar` | 划满的日程 | 当面拜访 | 皇帝 | 帝设:耐心重诺；好感<40 | 18 / 8 | 记 audxOpenSlot |
| `audx.p9.seed` | 等发芽的核桃 | 当面拜访 | 皇帝 | 帝设:耐心重诺；好感≥32；知心≥20 | 16 / 10 | 记 audxWalnut |
| `audx.gen.season.spring` | 柳絮入殿 | 当面拜访 | 皇帝 | 3/4月 | 12 / 10 | — |
| `audx.gen.season.summer` | 冰鉴的去处 | 当面拜访 | 皇帝 | 6/7/8月 | 12 / 10 | — |
| `audx.gen.season.autumn` | 新收的桂子 | 当面拜访 | 皇帝 | 9/10月 | 12 / 10 | — |
| `audx.gen.season.winter` | 暖炉的灰 | 当面拜访 | 皇帝 | 11/12/1月 | 12 / 10 | — |
| `audx.gen.cold` | 无话可说的片刻 | 当面拜访 | 皇帝 | 到场 | 11 / 7 | — |
| `audx.gen.highrank` | 协理六宫的难处 | 当面拜访 | 皇帝 | 位份≥嫔 | 14 / 12 | — |
| `audx.gen.lowrank` | 殿外的礼数 | 当面拜访 | 皇帝 | 好感<25 | 13 / 10 | — |
| `audx.gen.rumor` | 宫道上的闲话 | 当面拜访 | 皇帝 | 好感≥20 | 10 / 12 | — |
| `audx.gen.recall.coat` | 补丁还在吗 | 当面拜访 | 皇帝 | 帝设:寡言念旧；承 audx.p0.coat（隔2旬，选项0） | 14 / 一次 | — |
| `audx.gen.recall.walnut` | 冒尖的核桃 | 当面拜访 | 皇帝 | 帝设:耐心重诺；承 audx.p9.seed（隔4旬） | 15 / 一次 | — |

## 二、夜话、承宠前后及次晨相处（20 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联旗标/链 |
| --- | --- | --- | --- | --- | --- | --- |
| `nightx.p0.pillow` | 旧枕巾的香气 | 夜话 | 皇帝 | 帝设:寡言念旧；知心≥10 | 16 / 6 | — |
| `nightx.p1.space` | 灯前的半张案 | 夜话 | 皇帝 | 帝设:清冷自持；知心≥10 | 16 / 6 | — |
| `nightx.p2.ask` | 别瞒我 | 夜话 | 皇帝 | 帝设:热烈多疑；知心≥12 | 16 / 6 | — |
| `nightx.p3.guard` | 谁先睡着 | 夜话 | 皇帝 | 帝设:沉稳护短；知心≥12 | 16 / 6 | — |
| `nightx.p4.stars` | 窗缝里的风 | 夜话 | 皇帝 | 帝设:务实好奇；知心≥10 | 16 / 6 | — |
| `nightx.p5.confide` | 玩笑之后的安静 | 夜话 | 皇帝 | 帝设:风趣敏锐；知心≥12 | 16 / 6 | — |
| `nightx.p6.worry` | 半夜惊醒 | 夜话 | 皇帝 | 帝设:温和多虑；知心≥12 | 16 / 6 | — |
| `nightx.p7.sorry` | 白天的重话 | 夜话 | 皇帝 | 帝设:正直急躁；知心≥12 | 16 / 6 | — |
| `nightx.p8.bet` | 熄灯之前 | 夜话 | 皇帝 | 帝设:聪明好胜；知心≥12 | 16 / 6 | — |
| `nightx.p9.future` | 明年的打算 | 夜话 | 皇帝 | 帝设:耐心重诺；知心≥14 | 16 / 6 | — |
| `nightx.before.consent` | 不急着吹灯 | 夜话 | 皇帝 | 知心≥8 | 14 / 8 | — |
| `nightx.before.past` | 各自的顾虑 | 夜话 | 皇帝 | 好感≥25；知心≥18 | 13 / 一次 | 记 nightxHonest |
| `nightx.before.boundary` | 不提的那个人 | 夜话 | 皇帝 | 知心≥15 | 12 / 8 | — |
| `nightx.before.touch` | 试探的一步 | 夜话 | 皇帝 | 知心≥22 | 13 / 一次 | — |
| `nightx.after.talk` | 熄灯之后的沉默 | 夜话 | 皇帝 | 好感≥35；知心≥28 | 12 / 一次 | 记 nightxUnmasked |
| `nightx.morning.hairpin` | 床头的发簪 | 夜话 | 皇帝 | 知心≥14 | 14 / 8 | — |
| `nightx.morning.breakfast` | 早起的一碗粥 | 夜话 | 皇帝 | 知心≥16 | 13 / 8 | — |
| `nightx.morning.robe` | 系错的盘扣 | 夜话 | 皇帝 | 知心≥12 | 13 / 8 | — |
| `nightx.morning.leave` | 清晨分别 | 夜话 | 皇帝 | 知心≥18 | 12 / 8 | — |
| `nightx.morning.recall` | 那晚的话算数 | 夜话 | 皇帝 | 知心≥28；承 nightx.after.talk（隔2旬） | 15 / 一次 | — |

## 三、六宫拜访、妃嫔之间交游及积怨（30 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联旗标/链 |
| --- | --- | --- | --- | --- | --- | --- |
| `palx.queen.ledger` | 两本对不上的账 | 当面拜访 | queen | 好感<35 | 15 / 9 | — |
| `palx.queen.tired` | 卸下凤钗的下午 | 当面拜访 | queen | 好感≥28；信任≥10 | 14 / 10 | — |
| `palx.ferry.debt` | 旧账不算了 | 当面拜访 | ferry | 好感<35 | 15 / 9 | — |
| `palx.ferry.boat` | 渡口的来信 | 当面拜访 | ferry | 好感≥26；信任≥8 | 14 / 10 | 记 palxFerryRiver |
| `palx.opera.voice` | 哑了半天的嗓子 | 当面拜访 | opera | 好感<35 | 15 / 9 | — |
| `palx.opera.rival` | 旧搭档的帖子 | 当面拜访 | opera | 好感≥26；信任≥10 | 14 / 10 | — |
| `palx.herbs.tea` | 苦得发甜 | 当面拜访 | herbs | 好感<35 | 15 / 9 | — |
| `palx.herbs.error` | 记错的一味药 | 当面拜访 | herbs | 好感≥28；信任≥10 | 14 / 10 | — |
| `palx.loom.swatch` | 褪色的靛蓝 | 当面拜访 | loom | 好感<35 | 15 / 9 | — |
| `palx.loom.secretmark` | 袖口的暗记 | 当面拜访 | loom | 好感≥28；信任≥10 | 14 / 10 | 记 palxLoomClue |
| `palx.rider.bored` | 闷出来的脾气 | 当面拜访 | rider | 好感<35 | 15 / 9 | — |
| `palx.rider.hometown` | 边地的马匹 | 当面拜访 | rider | 好感≥28；信任≥10 | 14 / 10 | — |
| `palx.ink.critique` | 画不出的神态 | 当面拜访 | ink | 好感<35 | 15 / 9 | — |
| `palx.ink.patron` | 拒掉的画约 | 当面拜访 | ink | 好感≥26；信任≥10 | 14 / 10 | — |
| `palx.plum.smoke` | 偏偏不爱浓香 | 当面拜访 | plum | 好感<35 | 15 / 9 | — |
| `palx.plum.trust` | 不想当传声筒 | 当面拜访 | plum | 好感≥28；信任≥10 | 14 / 10 | 记 palxPlumAlly |
| `palx.gen.ambition.seat` | 席位的先后 | 当面拜访 | consort | 野心≥4 | 12 / 10 | — |
| `palx.gen.caution.rumor` | 门外的耳朵 | 当面拜访 | consort | 谨慎≥4 | 12 / 10 | — |
| `palx.gen.mercy.maid` | 替宫女说情 | 当面拜访 | consort | 宽和≥4 | 12 / 10 | — |
| `palx.gen.honor.promise` | 还回来的人情 | 当面拜访 | consort | 重诺≥4 | 12 / 10 | — |
| `palx.gen.envy.gift` | 眼熟的料子 | 当面拜访 | consort | 善妒≥4 | 12 / 10 | — |
| `palx.gen.cold.visit` | 不冷不热的茶 | 当面拜访 | consort | 薄情≥4 | 12 / 10 | — |
| `palx.gen.npc.cat` | 两宫争猫 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `palx.gen.npc.hair` | 同样的发样 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `palx.gen.npc.borrow` | 借走未还的书 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `palx.gen.npc.music` | 隔墙的琴声 | 当面拜访 | consort | 到场 | 11 / 10 | — |
| `palx.gen.low.cold` | 冷淡的寒暄 | 当面拜访 | consort | 好感<15 | 14 / 8 | — |
| `palx.gen.high.confide` | 私下的真心话 | 当面拜访 | consort | 好感≥40；信任≥15 | 14 / 12 | — |
| `palx.gen.gift.return` | 不肯收的回礼 | 当面拜访 | consort | 好感≥20 | 12 / 10 | — |
| `palx.gen.alliance.split` | 道不同 | 当面拜访 | consort | 好感≥25 | 11 / 12 | — |

## 四、日常地点见闻与小互动（25 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联旗标/链 |
| --- | --- | --- | --- | --- | --- | --- |
| `placex.garden.bench` | 湿了的石凳 | 御花园 | maid | 4/5/6/7/8月 | 12 / 9 | — |
| `placex.garden.bamboo` | 削笋的时节 | 御花园 | maid | 2/3/4月 | 12 / 9 | — |
| `placex.garden.leaves` | 扫不完的银杏 | 御花园 | maid | 10/11月 | 12 / 9 | — |
| `placex.garden.fish` | 抢食的锦鲤 | 御花园 | maid | 到场 | 11 / 8 | — |
| `placex.library.bug` | 书页里的蠹虫 | 藏书阁 | maid | 到场 | 12 / 9 | — |
| `placex.library.missing` | 缺了末卷的游记 | 藏书阁 | maid | 到场 | 12 / 9 | — |
| `placex.library.nap` | 打盹的抄书人 | 藏书阁 | maid | 到场 | 12 / 8 | — |
| `placex.library.map` | 改过名字的驿站 | 藏书阁 | maid | 到场 | 11 / 9 | — |
| `placex.kitchen.salt` | 放错的盐罐 | 小厨房 | maid | 到场 | 12 / 9 | — |
| `placex.kitchen.winter` | 冻裂的陶缸 | 小厨房 | maid | 11/12/1/2月 | 12 / 9 | — |
| `placex.kitchen.leftover` | 多蒸的馒头 | 小厨房 | maid | 到场 | 12 / 8 | — |
| `placex.kitchen.fire` | 湿柴生烟 | 小厨房 | maid | 到场 | 11 / 8 | — |
| `placex.polo.ball` | 卡在草丛的木球 | 马球场 | maid | 到场 | 12 / 9 | — |
| `placex.polo.saddle` | 磨破的鞍垫 | 马球场 | maid | 到场 | 12 / 9 | — |
| `placex.polo.wind` | 逆风挥杆 | 马球场 | maid | 到场 | 12 / 9 | — |
| `placex.polo.hoof` | 新钉的马蹄铁 | 马球场 | maid | 到场 | 11 / 9 | — |
| `placex.hospital.herb` | 晾晒的药草 | 太医院 | maid | 到场 | 12 / 9 | — |
| `placex.hospital.chart` | 字迹潦草的脉案 | 太医院 | maid | 到场 | 12 / 9 | — |
| `placex.hospital.tea` | 防风的汤饮 | 太医院 | maid | 9/10/11/12/1/2月 | 12 / 9 | — |
| `placex.hospital.pillow` | 安神的药枕 | 太医院 | maid | 到场 | 11 / 9 | — |
| `placex.qushui.paper` | 水里的花瓣 | 曲水亭 | maid | 3/4/5月 | 12 / 9 | — |
| `placex.qushui.echo` | 隔水的琴音 | 曲水亭 | maid | 到场 | 12 / 9 | — |
| `placex.office.seal` | 干掉的印泥 | 内务府 | maid | 到场 | 12 / 10 | — |
| `placex.studio.ink` | 蹭花的扇面 | 墨妙斋 | maid | 到场 | 12 / 10 | — |
| `placex.liugong.cat` | 宫道上的小刺猬 | 六宫 | maid | 到场 | 12 / 9 | — |

## 五、跨旬宫斗、旧事回响及人物关系变化（15 个）

| ID | 标题 | 场合 | 对象 | 触发条件 | 权重 / 冷却 | 关联旗标/链 |
| --- | --- | --- | --- | --- | --- | --- |
| `chainx.charcoal.1` | 湿了半车炭 | 内务府 | maid | 10/11/12/1/2月 | 14 / 一次 | 炭账风波·第1段；记 chainxCharcoalProof/chainxCharcoalWait |
| `chainx.charcoal.2` | 谁要拿湿炭 | 当面拜访 | consort | 承 chainx.charcoal.1（隔1旬） | 16 / 一次 | 炭账风波·第2段；记 chainxCharcoalFix/chainxCharcoalHold |
| `chainx.charcoal.3` | 干炭的去处 | 当面拜访 | 皇帝 | 承 chainx.charcoal.2（隔2旬） | 18 / 一次 | 炭账风波·第3段 |
| `chainx.letter.1` | 没署名的信 | 当面拜访 | consort | 好感≥18 | 14 / 一次 | 旧信回音·第1段；记 chainxLetterCheck/chainxLetterProbe |
| `chainx.letter.2` | 信里的字迹 | 当面拜访 | consort | 承 chainx.letter.1（隔2旬，同一人） | 18 / 一次 | 旧信回音·第2段；记 chainxLetterSaved/chainxLetterInsider |
| `chainx.letter.3` | 换掉的传话人 | 当面拜访 | consort | 承 chainx.letter.2（隔2旬，同一人） | 18 / 一次 | 旧信回音·第3段 |
| `chainx.jade.1` | 遗失的玉蝉 | 六宫 | maid | 到场 | 14 / 一次 | 失窃的玉蝉·第1段；记 chainxJadeClue/chainxJadeCalm |
| `chainx.jade.2` | 不是同一件东西 | 当面拜访 | consort | 承 chainx.jade.1（隔1旬） | 16 / 一次 | 失窃的玉蝉·第2段；记 chainxJadeClear/chainxJadeQuiet |
| `chainx.jade.3` | 找到的主子 | 御花园 | maid | 承 chainx.jade.2（隔2旬） | 16 / 一次 | 失窃的玉蝉·第3段 |
| `chainx.score.1` | 藏书阁的半卷谱 | 藏书阁 | maid | 到场 | 13 / 一次 | 琴谱旧账·第1段；记 chainxScoreCopy/chainxScoreNote |
| `chainx.score.2` | 认得这笔字的人 | 当面拜访 | opera | 承 chainx.score.1（隔2旬） | 16 / 一次 | 琴谱旧账·第2段；记 chainxScorePlay/chainxScoreAsk |
| `chainx.score.3` | 御前的合奏 | 当面拜访 | 皇帝 | 承 chainx.score.2（隔2旬） | 18 / 一次 | 琴谱旧账·第3段 |
| `chainx.ally.1` | 共同的对头 | 当面拜访 | consort | 好感≥22 | 14 / 一次 | 同舟一程·第1段；记 chainxAllyJoin/chainxAllyWait |
| `chainx.ally.2` | 内务府的回话 | 当面拜访 | consort | 承 chainx.ally.1（隔2旬，同一人） | 18 / 一次 | 同舟一程·第2段；记 chainxAllyClose/chainxAllySteady |
| `chainx.ally.3` | 雨后送伞 | 当面拜访 | consort | 承 chainx.ally.2（隔2旬，同一人） | 18 / 一次 | 同舟一程·第3段 |
