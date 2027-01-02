/* 来自本版游戏代码的公开资料，供玩家手册的模型 API 使用。 */
const ButterflyCatalog=(()=>{
  // 静态规则用玩家手册；会随版本改的数值、按钮和表格尽量从游戏定义读取。
  function catalog(){
    const ornaments=dressingOrnaments();
    const places=Object.values(PLACES).map(p=>({地点:p.name,行动:p.name==='六宫'?residencePalaces(null).map(宫名=>({按钮:宫名,精力:0,条件:'点宫名查看住户，再点妃嫔拜访'})):p.acts.map(a=>({按钮:a.label,精力:a.cost,未开放:a.disabled||undefined,
      条件:a.label==='求出宫腰牌'?'宠爱严格大于50、可以求见且没有腰牌':undefined}))}));
    const rank=RANK_ORDER.map(r=>({位份:r,品级:RANK_GRADE[r],月例银两:monthlySalaryFor(r)}));
    const main=MAIN_LINE_IDS.map(id=>({志向:MAIN_LINES[id].name,开局:MAIN_LINES[id].buff,长赐:MAIN_LINES[id].longBuff}));
    return {
      妙言:{内容:Object.keys(MIAOYAN_TOPICS).map(key=>key==='NPC'?'谈及某人':key),态度:Object.keys(MIAOYAN_STYLES),锦囊:STRATEGY_TIPS},
      御前消息:CHAMBER_INTEL,掌宴:FEAST_RULES,地图和场景行动:places,宫门打点银两:CITY_GATE_COST,太医院查妃嫔气血银两:HOSPITAL_PULSE_FEE,
      寝殿夜话:{互动:Object.values(CHAMBER_ACTS),按钮:Object.values(CHAMBER_BUTTONS),
        条件:'你与皇帝都须年满十八岁。夜召时「略过」是辞召，「入帐相见」只赴约。传召、递牌、用香或截宠成功都不代表同意。',
        相处:'你可以说话、献艺、赠礼。互动随关系和心意变化，点亲近的动作只准备询问，发送后双方都愿意、你再确认才会发生。你们都可以拒绝、迟疑或改意。',
        安寝:'你们确认共寝才记侍寝并有机会怀孕。你点两次分寝按钮就各自安歇。谈心也可改变知心。次晨你辞别回宫，帝来你的住处时由你送驾。'},
      才艺:SKILL_POOL,修习和求师:{知悉才艺好感:SKILL_INTEL_BOND,求师好感:SKILL_TEACH_BOND,师傅才艺严格超过:SKILL_TEACH_MIN},
      宫人差事:SERVANT_DUTY_INFO,子女择师:HEIR_TEACHERS,伪造把柄门槛:FORGED_LEVERAGE_TIERS,品级月俸:rank,命途:main,
      藏书夹页:HIDDEN_FORMULAS.map(f=>({册名:f.title,对应才艺:f.skill==='香'?'香道':'医术',才艺必须严格超过:f.threshold,说明:'进藏书阁后最下方查看，不靠反复翻书抽取'})),
      藏书阁书目:LIB_BOOKS.map(b=>({书:b.name,才艺:b.skill,档次:LIB_TIERS[b.tier],抄录银两:b.copy})),
      经史子集:LIB_CLASSICS.map(b=>({书:b.name,分类:b.category})),
      积分商城目录:Object.entries(SHOP_CATALOG).map(([名称,x])=>({名称,积分:x.cost,用途:x.fx,入口:x.usage})),
      黑市货名:BLACK_MARKET_GOODS.map(g=>({货名:g.name,银两:g.price})),
      庭院种植:typeof CourtyardPlanting==='undefined'?undefined:CourtyardPlanting.catalog(),
      东西市价目:Object.entries(CITY_MARKET_GOODS).map(([key,m])=>({地名:m.label,摊位:cityMarketStalls(key).map(s=>({摊名:s.label,货品:s.goods.map(([名称,银两,月存量])=>({名称,银两,月存量}))}))})),
      装潢:DECOR_ROOMS.map(x=>({名称:x.name||x.title||x.id})),
      音乐:BGM_TRACKS.map(x=>x.name),
      发型妆容可直接试换:typeof Fitting!=='undefined'&&Fitting.freeLooks,
      品阶御赐:Object.values(RANK_GIFTS).map(g=>({品阶:g.grade,饰品:g.name,
        衣料:g.grade==='从九品'?undefined:g.color+g.fabric+'一匹'})),
      普通梳妆首饰:ornaments.filter(o=>o.part==='hair').map(o=>o.name),
      普通妆品:ornaments.filter(o=>o.part==='makeup').map(o=>o.name),
      饰品梳妆:!ornaments.length?undefined:Object.fromEntries(Object.entries(Dressing.labels).map(
        ([part,label])=>[label,Dressing.choices(part).map(c=>({款式:c.name,关键词:c.keywords}))])),
      派系门槛:{自动入系:BOND_GATE.factionJoin,自立所需好感:BOND_GATE.factionFound,瓦解实力下限:FACTION_DISSOLVE_BELOW},行囊分类:ITEM_TABS.map(([,label])=>label)
    };
  }
  return {catalog};
})();
