import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function clinic(){
  const f=fixture();
  f.run(`cleanStart();state.turn=12;state.time={year:2,month:8,xun:'下旬',era:'景平'};
    state.npcs={医官甲:{name:'杜行简',rank:'院判',known:false},医官乙:{name:'赵应',rank:'医官',known:true}};
    state.relationships={皇帝:{type:'宠爱',value:40}};
    state.factions=[];state.heirs=[];state.pending=[];state.chronicle=[];state.hospital={};
    state.protagonist.silver=30;state.energy=50;state.pregnancy=null;
    const reset=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const act=x=>Game.hospitalAction(x);
    const notifications=[];toast=t=>notifications.push(t);UI.flashDeltas=rows=>notifications.push(rows);
    UI.markHtml=x=>x;UI.goSheet=t=>notifications.push(t);UI.updateStatusbar=UI.renderSheet=()=>{};
    const care=()=>state.pending.filter(hospitalCareRow);
    const next=()=>advanceCourtClock(state);
    const cash=()=>[state.protagonist.silver,state.energy,state.protagonist.attributes.体质,state.hospital.records.length];
    const add=(id,i,v)=>{state.npcs[id]={name:id,realName:'沈氏'+i,rank:rankWithGrade('贵人'),known:true,
      profile:{traits:['好胜']},lifeArc:{ties:{}}};state.relationships[id]=v};`);
  return f;
}

test('请脉和领药按本旬限次、根基与实付银两，不因读档重领，残缺脉案可续写',()=>{
  const {run,json}=clinic();
  run(`state.hospital.records=[null,'旧录'];state.protagonist.attributes.体质=61;act('treat');act('examine');act('examine');`);
  assert.deepEqual(json('cash()'),[30,50,61,2]);
  assert.equal(run('state.npcs.医官甲.known'),true);
  for(const silver of [3,'无','Infinity']){
    run('state.protagonist.silver='+JSON.stringify(silver)+";act('treat')");
    assert.equal(run('state.protagonist.silver'),silver);
  }
  run("state.protagonist.silver=4;act('treat');reset();act('treat');act('examine')");
  assert.deepEqual(json('cash()'),[0,50,65,3]);
  assert.equal(run("state.protagonist.attributes.孕率"),33);
  assert.match(run('UI.sheetHospitalRecords()'),/旧录/);
  run("next();state.protagonist.silver=8;act('examine');act('treat');act('review')");
  assert.deepEqual(json('cash()'),[8,50,65,4]);
  run("state.protagonist.attributes.体质=0;act('treat')");
  assert.deepEqual(json('cash()'),[4,50,6,5]);
});

test('核查药房错旬簿按档内方法、证人和实际节奏给回音，复诊同历，不能重复领赏',()=>{
  const {run,json}=clinic();
  run("state.fastPace=true;state.hospital.review={title:'产后复诊',due:13};act('examine');act('archive');act('witness');act('closeCase');act('review')");
  assert.deepEqual(json('cash()'),[30,42,65,1]);
  assert.match(run('UI.sheetHospitalCase()'),/九月有回音/);
  assert.match(run('UI.sheetHospital()'),/九月起可复诊/);
  assert.doesNotMatch(run('UI.sheetHospitalCase()'),/原簿的领用日期无误/);
  run("state.fastPace=false");
  assert.match(run('UI.sheetHospitalCase()'),/九月上旬有回音/);
  run("next();reset();act('review');act('review');act('closeCase');act('closeCase');reset();act('closeCase')");
  assert.deepEqual(json('cash()'),[36,42,65,2]);
  assert.match(run('UI.sheetHospitalCase()'),/原簿的领用日期无误/);
  assert.equal(run("state.chronicle.filter(x=>x.text.includes('药房错旬簿结案')).length"),1);
});

test('太医院只从当值医官取证，已完成的核验保留原名。身份、余额、阶段和凭据不符不拨银',()=>{
  const {run,json}=clinic();
  run(`state.relationships.赵应={type:'好感',value:25};act('examine');
    state.energy=4;act('witness');state.energy='余五';act('witness');`);
  assert.equal(run('state.hospital.case.stage'),'clue');
  run("state.energy=5;act('witness');state.npcs.医官乙.name='新任';state.npcs.医官乙.left=true;reset()");
  assert.match(run('UI.sheetHospitalCase()'),/赵应/);
  assert.doesNotMatch(run('UI.sheetHospitalCase()'),/新任/);
  run("act('closeCase');act('archive');act('closeCase')");
  assert.deepEqual(json('cash()'),[36,0,65,1]);
  for(const item of [{stage:'checking',route:'archive'},{stage:'checking',route:'witness',due:null},
      {stage:'checking',route:'archive',due:'坏日期'},{stage:'checking',route:'constructor',due:2},
      {stage:'checking',route:'__proto__',due:1},{stage:'waiting',due:10},{stage:'clue',route:'archive',due:1}]){
    run('state.hospital.case='+JSON.stringify(item)+";act('closeCase')");
    assert.doesNotMatch(run('UI.sheetHospitalCase()'),/Game\.hospitalAction\('closeCase'\)|<span>交回更正条/);
    assert.equal(run('state.protagonist.silver'),36);
  }
});

test('喜脉由太医实到当旬才确认，换人只更新现时说明，历史脉案和大事记不换名',()=>{
  const {run,json}=clinic();
  run("startPregnancy();const start=state.pregnancy;startPregnancy()");
  assert.equal(run("start===state.pregnancy"),true);
  assert.equal(run("Game.pregConfirmPop()"),false);
  assert.equal(run('heirSeatCount(state)'),0);
  assert.deepEqual(json("compactState(state,'休养').pregnancy"),{confirmed:false,month:0,health:'未验'});
  run("Game.horseTrain();Game.outing();state.npcs.医官甲.left=true;next()");
  assert.doesNotMatch(run("notifications.join('')+UI.nightLedgerHtml()"),/有孕|杜行简|医官甲/);
  assert.equal(run("Game.pregConfirmPop()"),true);
  assert.equal(run('state.pregnancy.doctor'),'医官乙');
  assert.equal(run("Game.pregConfirmPop()"),false);
  assert.equal(run("heirSeatCount(state)"),1);
  run("state.npcs.医官乙.status='停职中';reset()");
  assert.equal(run("compactState(state,'休养').pregnancy.doctor"),'当值太医');
  assert.doesNotMatch(run('pregnancyBrief()+UI.nightLedgerHtml()'),/医官乙|赵应/);
  assert.match(run('UI.sheetHospitalRecords()'),/赵应/);
  assert.equal(run("state.chronicle.filter(r=>r.text.includes('赵应')).length"),1);
  assert.equal(run("state.hospital.records.filter(r=>r.title==='喜脉').length"),1);
});

test('八位妃嫔同时符合生嫉条件，报喜最多实扣四人，按原键、仇恨与实际余量显示',()=>{
  const {run,json}=clinic();
  run(`for(let i=0;i<8;i++)add('嫔'+i,i,2);
    state.relationships.嫔0={type:'仇恨',value:45};
    state.relationships.嫔1={type:'好感',value:-99};
    delete state.relationships.嫔2;state.relationships.沈氏2=1;
    Math.random=()=>.5;startPregnancy();next();Game.pregConfirmPop();`);
  assert.deepEqual(json("state.pregnancy.envy"),['嫔0','嫔1','嫔2','嫔3']);
  assert.deepEqual(json("Array.from({length:8},(_,i)=>layoutRelation(state,'嫔'+i).value)"),[-50,-100,-4,-3,2,2,2,2]);
  assert.equal(run("state.relationships.嫔2"),undefined);
  assert.deepEqual(json("Game._pregReport.envy.map(x=>[x.label,x.drop])"),[['仇恨',5],['好感',1],['好感',5],['好感',5]]);
  assert.match(run("notifications.flat().join('')"),/仇恨 \+5.*好感 -1/);
  run('reset();confirmPregnancy()');
  assert.equal(run('state.relationships.嫔0.value'),50);
  assert.equal(run('state.pregnancy.envy.length'),4);
});

test('零体质不会在保养、临盆或小月结算时回填为五十，孕期风险同旬只验一次',()=>{
  const {run,json}=clinic();
  run("state.protagonist.attributes.体质=0;startPregnancy();next();confirmPregnancy()");
  assert.equal(run('conceptionChance()'),.02);
  assert.equal(run('state.pregnancy.health'),'偏弱');
  run("let rolls=0;Math.random=()=>{rolls++;return .99};advancePregnancy({});reset();const before=rolls;advancePregnancy({})");
  assert.equal(run('rolls-before'),0);
  run("next();Math.random=()=>.15;const report={};advancePregnancy(report);advancePregnancy({})");
  assert.deepEqual(json('[report.loss.month,state.protagonist.attributes.体质,state.protagonist.attributes.孕率,care().length,state.hospital.review.title]'),
    [1,0,0,0,'小月复诊']);
  assert.equal(run('state.pending.some(x=>pendText(x)===HOSPITAL_OLD_LOSS)'),false);
  run("next();act('review');next();act('review');reset();act('review')");
  assert.equal(run("state.hospital.records.filter(r=>r.title==='小月复诊').length"),1);
  run("state.world.emperor.dead=true;const boon=mlFavor(state);const born={};birthChild(born);birthChild(born)");
  assert.deepEqual(json("[state.heirs.length,born.birth.health,state.protagonist.attributes.体质,mlFavor(state)-boon]"),[1,'偏弱',0,0]);
});

test('孕中保养只指向太医院，不作为普通委托发酵。读档及小月不损及玩家另行委办的同题原单',async()=>{
  const {run,json}=clinic();
  run(`startPregnancy();next();confirmPregnancy();
    state.pending.push(HOSPITAL_PREG_PENDING,{id:'player-request',t:HOSPITAL_PREG_PENDING,work:{due:16,note:'询问当日情形'}});
    reset();reset();const key=pendingKey(care()[0]);Game.dropPending(key);
    applyPendingPatch({remove:[{id:HOSPITAL_PREG_ID}],update:[{id:HOSPITAL_PREG_ID,note:'已交付'}]});
    state.turn+=6;`);
  assert.equal(run('care().length'),1);
  assert.equal(run('adjudicatePlots(false).pendStale.some(hospitalCareRow)'),false);
  assert.equal(run('dialogueKnownPending(care()[0],"医官甲")'),false);
  assert.match(run('UI.sheetGongwu()'),/太医院[^>]*><span>孕中保养/);
  await run('Game.pendingAction(key)');
  assert.equal(run('notifications.at(-1)'),'太医院');
  run("losePregnancy({});state.pending.push({t:HOSPITAL_OLD_LOSS},{id:'look',t:HOSPITAL_OLD_LOSS,work:{due:22}});reset()");
  assert.deepEqual(json("state.pending.filter(x=>[HOSPITAL_PREG_PENDING,HOSPITAL_OLD_LOSS].includes(pendText(x))).map(x=>x.id)"),['player-request','look']);
});

test('禁足不暂停孕期，退场不占在册名额也不补生。仅有孕月的旧档按历补足，不从开局推',()=>{
  const {run,json}=clinic();
  run(`state.turn=90;state.fastPace=true;
    for(const id of ['林美人','陈才人','叶嫔','夏妃'])add(id,id,20);
    const ns=state.npcs;state.world.emperor.age=30;
    for(const id of ['林美人','陈才人','叶嫔'])ns[id].lifeArc.pregnancy={confirmed:true,due:state.turn};
    ns.林美人.dead=true;ns.陈才人.left=true;ns.叶嫔.status='禁足三旬';
    ns.夏妃.age=22;Math.random=()=>.01;npcLifeConceive('夏妃');
    npcLifePregnancyTick();npcLifePregnancyTick();`);
  assert.equal(run('ns.夏妃.lifeArc.pregnancy?.start'),90);
  assert.deepEqual(json('state.heirs.map(x=>x.mother)'),['叶嫔']);
  run("ns.夏妃.lifeArc.pregnancy={month:2,confirmed:true};npcLifePregnancyTick();reset();npcLifePregnancyTick()");
  assert.equal(run('state.heirs.length'),1);
  run("for(let i=0;i<7;i++){next();npcLifePregnancyTick()}");
  assert.equal(run('state.heirs.length'),1);
  run("next();npcLifePregnancyTick();reset();npcLifePregnancyTick()");
  assert.deepEqual(json('state.heirs.map(x=>x.mother)'),['叶嫔','夏妃']);
});
