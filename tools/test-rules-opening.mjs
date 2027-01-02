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

test('普通定志按原键和余量预告、结算，卡面、实账、纪事和命途同步',()=>{
  const {run,json,node}=fixture();
  run(`cleanStart();state.tutorialOpening={phase:'story'};
    const k=state.world.emperor.name;state.relationships={[k]:{value:96,type:'宠爱',note:'原记'}};
    state.emperor.intimacy=99;
    state.protagonist.attributes.忌惮=98;
    toast=Game._afterOpening=()=>{};Game._dreamRender()`);
  const cards=node('#dreamOps').innerHTML;
  assert.match(cards,/宠爱 \+4，知心 \+1/);
  assert.match(cards,/积分 \+100，忌惮 \+2/);
  assert.match(cards,/三旬内.*相差不满四阶/);
  run(`Game._dreamChoose('tong');Game._dreamChoose('fan')`);
  assert.deepEqual(json("[state.mainLine.id,state.relationships[k],state.emperor.intimacy,state.protagonist.points]"),
    ['tong',{value:100,type:'宠爱',note:'原记'},100,100]);
  assert.equal(run("Object.hasOwn(state.relationships,'皇帝')"),false);
  assert.match(run('LifeEndingUI.directory()'),/宠爱 \+4，知心 \+1/);
  assert.match(run("JSON.stringify(state.chronicle)"),/宠爱 \+4，知心 \+1/);
  run("state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.equal(run("applyOpeningBuff('tong')"),'');
  assert.match(run('LifeEndingUI.directory()'),/宠爱 \+4，知心 \+1/);
  run("cleanStart();state.protagonist.attributes.忌惮=98;startMainLine('fan')");
  assert.match(run("applyOpeningBuff('fan')"),/积分 \+100，忌惮 \+2/);
  assert.deepEqual(json('[state.protagonist.points,state.protagonist.attributes.忌惮]'),[200,100]);
});

test('和亲有专属阶段或已有路线标记时都不补初赐，旧志误留的拉拢不越界',()=>{
  for(const phase of ['story','heqin-destiny']){
    const {run,node}=fixture();
    run(`cleanStart();state.tutorialOpening={phase:'${phase}'};
      if(state.tutorialOpening.phase==='story')state.openingRoute={id:'heqin'};
      toast=saveXunStart=Game.enterMain=()=>{};Game._dreamRender()`);
    assert.doesNotMatch(node('#dreamOps').innerHTML,/宠爱 \+20|积分 \+100|登门拉拢/);
    assert.match(node('#dreamOps').innerHTML,/好感每涨一次/);
    run("Game._dreamChoose('fan')");
    assert.equal(run("state.protagonist.points"),100);
    assert.match(run("LifeEndingUI.directory()"),/和亲入宫/);
    run(`state.openingWoo={until:xunSerial(state.time)+1,done:false}`);
    assert.equal(run('openingWooActive()'),false);
    run(`state.openingRoute={id:'heqin'};state.mainLine={id:'an'}`);
    assert.equal(run("applyOpeningBuff('an')"),'');
    assert.equal(run('openingWooActive()'),false);
    assert.match(run('LifeEndingUI.directory()'),/和亲入宫/);
  }
});

test('拉拢旧纪事原样保存，当前命途按实际窗口显示且不续期',()=>{
  const {run}=fixture();
  run(`cleanStart();startMainLine('an');applyOpeningBuff('an');
    const prior=state.mainLine.openingBuff='开局之赐：入宫头一个月内，必有人登门拉拢';
    const until=state.openingWoo.until;
    chronicleAdd(prior,[]);state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.equal(run("state.mainLine.openingBuff===prior&&JSON.stringify(state.chronicle).includes(prior)"),true);
  assert.match(run("LifeEndingUI.directory()"),/三旬内.*四阶/);
  assert.doesNotMatch(run("LifeEndingUI.directory()"),/必有人/);
  assert.equal(run("openingWooActive()&&state.openingWoo.until===until"),true);
  assert.equal(run("state.time.month+=2;openingWooActive()"),false);
});

test('六种默认家世的忌惮只随册命品级，确认和建档同值，旧档不重算',()=>{
  const {run,json,node}=fixture();
  run(`$('#screen-court').classList.add('active');Game.readCourt=()=>null;
    crRollAll();Game.startWorldGen=()=>{};
    const withFamily=i=>{cr.family=i;crRollAttrs();Game.updateOpeningRank();Game.confirmCreate();
      const card=Game._createdProtagonist;
      const s=buildOpeningWorld(card).state,known=s.protagonist.attributes.忌惮;
      s.protagonist.attributes.忌惮=0;
      return [CR_FAMILIES[i].fear,cr.attrs.忌惮,card.attributes.忌惮,known,normalizeState(s).protagonist.attributes.忌惮]};`);
  const levels=[5,8,11,17,20,20];
  assert.equal(run('CR_FAMILIES.length'),levels.length);
  for(const [i,value] of levels.entries()){
    assert.deepEqual(json('withFamily('+i+')'),[value,value,value,value,0]);
    assert.equal(node('#courtRank').textContent,'');
    assert.equal(node('#courtRank').hidden,true);
  }
});

test('自拟改封与清空重选只取本次实际品阶，和亲专档不沿用旧草稿值',()=>{
  const {run,json}=fixture();
  run(`$('#screen-court').classList.add('active');Game.readCourt=()=>null;Game.startWorldGen=()=>{};
    crRollAll();cr.family=5;crRollAttrs();cr.name='江洄';
    const story='自幼随父远行。';$('#courtFamilyStory').value=story;
    Game._openingRank={story,player:cr.name,grade:'正九品',rank:'正九品采女',family:[]};
    Game.confirmCreate();
    const draft=Game._createdProtagonist;
    const original=buildOpeningWorld(draft).state;
    $('#courtFamilyStory').value='';Game.updateOpeningRank();Game.confirmCreate();
    const next=Game._createdProtagonist;`);
  assert.deepEqual(json('[draft.attributes.忌惮,original.protagonist.attributes.忌惮,next.attributes.忌惮]'),[8,8,20]);
  assert.equal(run('buildHeqinOpening().protagonist.attributes.忌惮'),run("openingFearByRank('妃')"));
});
