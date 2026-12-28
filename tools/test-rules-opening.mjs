import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './rules-audit-fixture.mjs';

test('原料、通用、无事旬、赴约、节宴、收尾及逐轮请求同用当月历法和逐件办理规则',()=>{
  const {run}=fixture();
  run(`cleanStart(); sceneCtx={who:'皇帝',round:2,lines:[],ledger:[]}`);
  for(const [key,file] of Object.entries({WORLD_BOOK:'02-世界书',STYLE_GUIDE:'03-叙事文风',PROMPT_TEMPLATE:'01-系统提示词'}))
    assert.equal(run(key).trim(),readFileSync('宫斗模拟器原料/'+file+'.md','utf8').trim());
  for(const expr of ['WORLD_BOOK','STYLE_GUIDE','PROMPT_TEMPLATE','NPC_JOURNAL_SYSTEM',
    ...['routine','appointment','banquet','event','full'].map(k=>"buildStaticSystem('"+k+"')"),
    "buildSceneSystem('皇帝')","buildSettleSystem()"]){
    const body=run(expr);
    assert.doesNotMatch(body,/一场只办一件事|固定每月两旬|每月固定两旬|每月两旬制|每月分为两旬|每[一]?旬十天|前两年.*绘卷|太医[^。\n]{0,12}下官|主控年龄.{0,6}\d+岁|首个主线任务/);
    if(expr.includes('Static')||expr.startsWith('buildSettle'))assert.match(body,/快进月/);
    if(expr.startsWith('build'))assert.match(body,/逐件|多件事/);
  }
});

test('分宫在故事开始就符合名额，普通与自定初封在读档前后同址，解锁不跨档',()=>{
  const {run,json}=fixture();
  for(const rank of ['从九品官女子','正七品常在','正五品贵人','从四品嫔','正四品贵嫔']){
    for(const table of ['null','defaultCourtTable()']){
      run(`{
        const built=buildOpeningWorld({...samplePlayer,rank:'${rank}'},${table});
        state=built.state;
        globalThis.story=built.storyPages;
        globalThis.entryText=built.text;
        globalThis.before=JSON.stringify(['player',...palaceConsortIds(state)].map(k=>[k,residenceOf(state,k)]));
      }`);
      assert.equal(run("story.map(x=>x.text).join('\\n\\n')===entryText"),true);
      assert.equal(run("entryText.includes(consortHonorific(state.protagonist.rank))"),true);
      assert.doesNotMatch(run("entryText"),/明日晨起再叙|往后一个「小主」/);
      assert.equal(run(`residencePalaces(state).every(p=>{
        const rs=residenceResidents(state,p);
        return rs.filter(r=>r.hall==='正殿').length<=1&&rs.filter(r=>r.hall!=='正殿').length<=2})`),true,rank);
      run(`state.tutorialOpening={phase:'story',pages:story};
        state=normalizeState(JSON.parse(JSON.stringify(state)));
        for(const [id,depth] of openingPeople(state))unlockNpc(id,depth);`);
      assert.deepEqual(json("['player',...palaceConsortIds(state)].map(k=>[k,residenceOf(state,k)])"),json("JSON.parse(before)"));
      assert.ok(run(`[state.world.mainConsort,...state.world.factionLeaders.map(x=>x.leader),
         ...state.protagonist.maids].filter(Boolean).every(id=>state.npcs[id].known)`));
      const people=json('Object.entries(state.npcs).filter(([,v])=>v.known).map(([id,n])=>[id,n.profile.depth])');
      run('state=normalizeState(JSON.parse(JSON.stringify(state)));for(const [id,depth] of openingPeople(state))unlockNpc(id,depth)');
      assert.deepEqual(json('Object.entries(state.npcs).filter(([,v])=>v.known).map(([id,n])=>[id,n.profile.depth])'),people);
    }
  }
});

test('和亲预设、手改家谱与旧专档只走自己的事实，旧家录归档，称号与兄长看本档',()=>{
  const {run,json}=fixture();
  run("cleanStart({familyBackstory:HEQIN_FAMILY_PRESET,openingFamilyRoster:[]})");
  assert.deepEqual(json("state.familyHouse.people.map(k=>k.route)"),['dead','dead','lost']);
  assert.equal(run('state.servantMeta.originMode'),'yan');
  assert.equal(run('heqinRouteBrief(state)'),'');
  run(`cleanStart({familyBackstory:HEQIN_FAMILY_PRESET.split('家中：')[0]+'家中：母亲寄居洛阳。',
    openingFamilyRoster:[{role:'母亲',quote:'母亲寄居洛阳',name:'江宜',route:'open'}]})`);
  assert.deepEqual(json("state.familyHouse.people.map(k=>k.name)"),['江宜']);
  assert.equal(run('state.servantMeta.originMode'),'palace');
  assert.equal(run('state.openingRoute'),undefined);
  run(`state=buildHeqinOpening();state.openingRoute.title='宁昭容';
    state.protagonist.familyBackstory='旧的另一本家谱';delete state.openingRoute.secretVersion;
    state.familyHouse={people:[{role:'母亲',name:'不再来信'},{role:'兄长',name:'闻人清'}],mail:[{contact:0,text:'旧信'}]};
    state=normalizeState(state);state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.equal(run("state.familyHouse.archive.mail[0].text"),'旧信');
  assert.equal(run("state.familyHouse.mail.length"),0);
  assert.match(run("heqinRouteBrief(state)"),/兄长闻人清.*初封宁昭容/);
  assert.doesNotMatch(run("heqinRouteBrief(state)"),/并未亡国|初封宁妃/);
  assert.equal(run("state.protagonist.familyBackstory='另一本';familyBackstoryContext([],state).length"),0);
});

test('旧模板不污染实际请求，开局增益、积分变化小窗、旧档余额和读档防重相符',()=>{
  const {run,json}=fixture();
  run(`cleanStart({emperorPersona:'今日本人的帝设'});
    Object.assign(state.protagonist,{special:'旧任务',security:'假定已查',settleRule:'旧打折',emperorPersona:'旧帝设'});
    Object.assign(state.system,{points:850,mainQuests:'旧章节',activeQuest:'过期剧情'});
    const a=statSnapshot();startMainLine('fan');applyOpeningBuff('fan');applyOpeningBuff('fan')`);
  assert.equal(run("state.protagonist.points"),200);
  assert.ok(json("statDeltaList(a)").includes('积分 +100'));
  const brief=run("JSON.stringify(compactState(state,''))");
  assert.doesNotMatch(brief,/旧任务|假定已查|旧打折|旧帝设|旧章节|过期剧情/);
  assert.equal(brief.split('今日本人的帝设').length,2);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)));applyOpeningBuff('fan')");
  assert.equal(run("state.protagonist.points"),200);
  run("delete state.protagonist.points;state.system.points=17;state=normalizeState(state)");
  assert.equal(run("state.protagonist.points"),17);
});

test('原稿只入资料层，旧档高位自拟身世与当旬额外回包不混入选秀',()=>{
  const {run}=fixture();
  run(`cleanStart({rank:'正四品贵嫔',familyBackstory:'你从前与帝在水榭相见，爱登临远眺。',openingFamilyRoster:[]});
     history=[{turn:0,focus:'入宫',narrative:state.protagonist.familyBackstory,log:state.lastNode}];
     const messages=familyBackstoryContext(buildMessages('与帝见面',{kind:'event'}),state)`);
  assert.equal(run("JSON.stringify(messages).split('水榭相见').length"),2);
  assert.doesNotMatch(run("JSON.stringify(messages.filter(m=>m.role==='assistant'))"),/选秀|水榭相见/);
  assert.doesNotMatch(run("JSON.stringify(state.npcGoalCards)"),/低位妃嫔|选秀/);
});
