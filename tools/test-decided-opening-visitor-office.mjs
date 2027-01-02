import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

test('新开局不扩阶、不添人，合法的普通与自定初封保证名册有相差不满四阶的可来妃嫔',()=>{
  const {run}=fixture(310);
  const count=run(`(()=>{
    let checked=0;
    for(const rank of RANK_ORDER.slice(0,RANK_ORDER.indexOf('贵嫔')+1)){
      for(const table of [null,defaultCourtTable()]){
        for(let i=0;i<30;i++){
          cleanStart({rank:rankWithGrade(rank)},table);
          const consorts=Object.keys(state.npcs).filter(id=>isConsortNpc(id,state.npcs[id]));
          if(consorts.length!==8)throw Error('名册人数变化 '+rank);
          if(table)validateCourtSave(state);
          const visit=pickWooVisitor();
          if(!visit||!openingWooVisitorEligible(state,visit.id))throw Error('无合资格来客 '+rank);
          if(Math.abs(rankGapToMe(visit.id))>=4||occupyingQueen(state)===visit.id)throw Error('等级或中宫错误');
          startMainLine('an');applyOpeningBuff('an');
          if(!openingWooActive())throw Error('未开启三旬窗口');
          const until=state.openingWoo.until;
          state=normalizeState(JSON.parse(JSON.stringify(state)));
          if(state.openingWoo.until!==until||!pickWooVisitor())throw Error('读档改变来客窗口');
          checked++;
        }
      }
    }
    return checked;
  })()`);
  assert.equal(count,720);
});
test('已有合格人选状态变更后不接见：仇恨、升降越界、禁足、中宫、退出均排除，不伪造人物',()=>{
  const {run}=fixture(315);
  run(`cleanStart();const v=pickWooVisitor(),id=v.id; const n=state.npcs[id];
    const copy=()=>JSON.parse(JSON.stringify(state));const old=copy();`);
  for(const mutation of [
    "state.relationships[id]={type:'仇恨',value:80}",
    "state.relationships[id]={type:'好感',value:-20}",
    "state.npcs[id].status='病重'",
    "state.npcs[id].health='卧床'",
    "state.npcs[id].state='离宫'",
    "state.npcs[id].dead=true",
    "state.npcs[id].state='冷宫'",
    "state.npcs[id].state='废黜'",
    "state.npcs[id].rank='正二品 贵妃'",
    "state.npcs[id].lifeArc={penaltyUntil:state.turn+1}",
    "state.npcs[id].topGrant={office:'中宫'}",
    "state.npcs[id].left=true"
  ]){
    run("state=JSON.parse(JSON.stringify(old));"+mutation);
    assert.equal(run('openingWooVisitorEligible(state,id)'),false,mutation);
    assert.notEqual(run('pickWooVisitor()?.id'),run('id'),mutation);
  }
  for(const mutation of [
    "state.npcs[id].known=false;delete state.relationships[id]",
    "state.relationships[id]={type:'好感',value:-19}",
    "state.npcs[id].lifeArc={pregnancy:{start:state.turn},postpartumUntil:state.turn+1}"
  ]){
    run("state=JSON.parse(JSON.stringify(old));"+mutation);
    assert.equal(run('openingWooVisitorEligible(state,id)'),true,mutation);
  }
});
test('旧和亲专档沿现行迁移，不另立和议线、不重开大婚、不重领开局赏赐，历史保留',()=>{
  const {run}=fixture(312);
  run(`state=buildHeqinOpening();delete state.openingRoute.secretVersion;
    state.turn=28; state.time.month=7;state.tutorialDone=true;delete state.tutorialOpening;
    state.mainLine={id:'an',startAt:0,openingBuff:'原有心愿'};
    state.protagonist.points=86;state.protagonist.silver=49;
    state.familyHouse={people:[{role:'母亲',name:'先后'},{role:'兄长',name:'闻人清'}],mail:[{contact:0,text:'旧和议家书',arrived:true}]};
    state.chronicle.push({time:fmtTime(state.time),text:'当年曾议两国和约',knownTo:[]});
    state.pending.push({id:HEQIN_LETTER_ID,t:HEQIN_LETTER_TITLE},{id:'other',t:'学习棋艺'});
    state=normalizeState(state); const first=JSON.stringify(state.familyHouse.archive);
    state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  assert.equal(run("state.openingRoute.id"),'heqin');
  assert.equal(run("heqinSecret(state)&&!state.tutorialOpening&&state.turn===28"),true);
  assert.equal(run("state.familyHouse.archive.mail[0].text"),'旧和议家书');
  assert.equal(run("JSON.stringify(state.familyHouse.archive)===first"),true);
  assert.ok(run("state.chronicle.some(x=>x.text==='当年曾议两国和约')"));
  assert.equal(run("state.pending.some(x=>x.id===HEQIN_LETTER_ID)"),false);
  assert.ok(run("state.pending.some(x=>x.id==='other')"));
  assert.equal(run("applyOpeningBuff('an')"),'');
  assert.equal(run("state.protagonist.points===86&&state.protagonist.silver===49"),true);
});
test('在册原授权人授差有效，受任代理人即使掌差或自称代旨也没有转授权',()=>{
  const {run}=fixture(320);
  run(`cleanStart(); const pool=Object.keys(state.npcs).filter(id=>npcLifeEligible(id)&&id!==occupyingQueen(state));
    const [proxy,receiver]=pool; state.npcs[proxy].lifeArc={office:'苑囿照料'};
    state.npcs[receiver].lifeArc={}; const office='宫册校勘';
    const grant=(issuer)=>{const basis=npcLifeName(issuer)+'将'+office+'授予'+npcLifeName(receiver);return {npc:receiver,topic:'宫礼',goal:'校勘宫册',fact:basis+'，她接过册本。',effect:'得差',office,issuer,result:'已授任',basis}};
  `);
  assert.equal(run('npcLifeIssuer(proxy)'),false);
  assert.equal(run("npcLifeApplyStep(receiver,{...grant(proxy),delegatedBy:'皇帝',authority:'代旨'})"),false);
  assert.equal(run('state.npcs[receiver].lifeArc.office'),undefined);
  assert.equal(run("npcLifeApplyStep(receiver,grant('皇帝'))"),true);
  assert.equal(run('state.npcs[receiver].lifeArc.office'), '宫册校勘');
});

test('自定义表本身没有相近可用席位时不篡改玩家的名额或晋位规则，现有提示不承诺虚假人选',()=>{
  const {run}=fixture(513);
  run(`const table=defaultCourtTable();
    for(const t of Object.keys(WL_LOW_RANKS))table[RANK_GRADE[t]].cap=0;
    table.正七品.cap=5;cleanStart({rank:'从九品官女子'},table);validateCourtSave(state)`);
  assert.equal(run("courtCount(state,'正七品')"),5);
  assert.equal(run('pickWooVisitor()'),null);
  assert.match(run("openingGiftOffer('an',state).text"),/若有合资格人选/);
});
