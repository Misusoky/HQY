import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function medicine(){
  const f=fixture(508);
  f.run(`cleanStart();state.turn=12;state.time={year:2,month:8,xun:'上旬',era:'景平'};
    state.energy=75;state.protagonist.attributes.体质=65;state.protagonist.skills={书法:20,画艺:20,女红:20,琴艺:20};
    state.pregnancy=null;state.hospital={};state.npcs.医官甲={name:'医官甲',rank:'医官',known:true};state.chronicle=[];
    const jobs=[],errors=[],results=[],notices=[];
    callModel=(q,o)=>new Promise((resolve,reject)=>jobs.push({q,resolve:r=>resolve(JSON.stringify(r)),reject}));
    const reply={hasEvent:false,narrative:'你依原先的用法用了这份药。',changes:[],statePatch:{shopMedicine:{恶意:true},pregnancy:{confirmed:true},'protagonist.skills.书法':99}};
    Object.assign(UI,{showBusy(){},hideBusy(){},updateStatusbar(){},flashDeltas(){},renderTurnCard(){},actResult(...x){results.push(x)},errCard(t){errors.push(t)},renderSheet(){},closeSheet(){}});
    Embroidery={practiceBonus:()=>0};StudioPractice={has:()=>false};
    toast=x=>notices.push(x);schedulePalaceNotices=Game.backHome=()=>{};
    const add=name=>{state.inventory=[{name,count:2,src:'商城购入',usable:true}];return state.inventory[0]};
    const next=()=>advanceCourtClock(state),reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const apply=name=>applyShopMedicine(state,name);
    const effect=name=>shopMedicineActive(state,name);
  `);
  return f;
}
test('场景用药一次扣原件和5精力，失败、并发、重试、跨档、有效期重复使用均不额外扣',async()=>{
  for(const name of ['坐胎药','假孕散','明目露']){
    const {run}=medicine();
    run('const item=add('+JSON.stringify(name)+');const first=Game.useItem(0)');
    run("Game.useItem(0);jobs[0].reject(Error('离线'))");await run('first');
    assert.equal(run('item.count'),2);assert.equal(run('state.energy'),75);assert.equal(run('!!state.shopMedicine'),false);
    run('const retry=lastRequest.run();lastRequest.run();jobs[1].resolve(reply)');await run('retry');
    assert.equal(run('item.count'),1);assert.equal(run('state.energy'),70);
    assert.equal(run('effect('+JSON.stringify(name)+')'),true);
    assert.equal(run('state.pregnancy'),null);assert.equal(run('state.protagonist.skills.书法'),20);
    assert.equal(run("!!state.shopMedicine.恶意"),false);
    run('phase="FOCUS_SELECT";reload();Game.useItem(0)');
    assert.equal(run('state.inventory[0].count'),1);assert.equal(run('jobs.length'),2);
  }
  const {run}=medicine();
  run("const item=add('坐胎药');const job=Game.useItem(0);cancelInFlight();cleanStart();jobs[0].resolve(reply)");await run('job');
  assert.equal(run('item.count'),2);assert.equal(run('!!state.shopMedicine'),false);
});
test('坐胎药本旬与下旬实际受孕机会乘1.5，保留缘符原值，刷新与重用不叠加',()=>{
  const {run}=medicine();
  const base=run('conceptionChance()');
  run("apply('坐胎药');apply('坐胎药');reload()");
  assert.equal(run('conceptionChance()'),base*1.5);
  run('next();reload()');assert.equal(run('conceptionChance()'),base*1.5);
  run('next();reload()');assert.equal(run('conceptionChance()'),base);
  run("apply('坐胎药');next();apply('坐胎药');next()");
  assert.equal(run('conceptionChance()'),base*1.5);
  run('next();reload()');assert.equal(run('conceptionChance()'),base);
  run("state.inventory=[{name:'子嗣缘符',count:1,durable:true,equipped:true,src:'商城购入'}]");
  const charm=run('conceptionChance()');
  assert.ok(charm>base);
  run("apply('坐胎药')");
  assert.equal(run('conceptionChance()'),Math.min(.75,charm*1.5));
});
test('假孕散两个月内的实际请脉累计次数，头两次不抽识破骰，第三次起风险逐步上升，刷新不重掷',()=>{
  const {run,json}=medicine();
  run("apply('假孕散');let rolls=0;Math.random=()=>{rolls++;return .99};Game.hospitalAction('examine');Game.hospitalAction('examine');const firstRolls=rolls;reload();rolls=0;Game.hospitalAction('examine')");
  assert.equal(run("state.shopMedicine.假孕散.checks"),1);assert.equal(run('firstRolls'),0);assert.equal(run('rolls'),0);
  assert.match(run('UI.sheetHospital()'),/未识破假孕散/);
  run("next();rolls=0;Game.hospitalAction('examine')");
  assert.equal(run("state.shopMedicine.假孕散.checks"),2);assert.equal(run('rolls'),0);
  assert.equal(run('fakePulseRisk(2)'),0);
  assert.ok(run('fakePulseRisk(3)>0&&fakePulseRisk(4)>fakePulseRisk(3)'));
  assert.equal(run("state.pregnancy===null&&heirSeatCount(state)===0"),true);
  run("next();rolls=0;Game.hospitalAction('examine');const thirdRolls=rolls;reload();rolls=0;Game.hospitalAction('examine')");
  assert.equal(run("state.shopMedicine.假孕散.checks"),3);assert.equal(run('thirdRolls'),1);assert.equal(run('rolls'),0);
  run("next();rolls=0;Math.random=()=>{rolls++;return 0};Game.hospitalAction('examine');const fourthRolls=rolls;reload()");
  assert.equal(run("state.shopMedicine.假孕散.closed"),'exposed');
  assert.equal(run('fourthRolls'),1);
  assert.match(run('UI.sheetHospital()'),/假孕已被识破/);
  assert.equal(run("state.pregnancy===null&&heirSeatCount(state)===0"),true);
  assert.equal(run("compactState(state,'',null,'另一个人').pulseReport"),undefined);
  assert.match(run("compactState(state,'',null,state.shopMedicine.假孕散.lastDoctor).pulseReport"),/识破假孕/);
});
test('两个月按历法而不是点击次数，药效过后复诊不能写成小产或生产；真孕走原结算',()=>{
  const {run}=medicine();
  run("apply('假孕散');Game.hospitalAction('examine');state.fastPace=true;next();next();next();reload()");
  assert.equal(run("effect('假孕散')"),false);
  run("Game.hospitalAction('examine')");
  assert.equal(run("state.shopMedicine.假孕散.closed"),'expired');
  assert.match(run('UI.sheetHospital()'),/未见喜脉/);
  assert.equal(run("state.pregnancy===null&&heirSeatCount(state)===0"),true);
  run("startPregnancy();next();confirmPregnancy()");
  assert.equal(run("pregnancyDiagnosed(state)"),true);
  assert.match(run("shopMedicineIssue(state,'假孕散')"),/真实孕事/);
});
test('明目露本旬三艺实际修习多一小档，其他艺不加；快进遵循原倍率，跨旬自然结束',()=>{
  const {run,json}=medicine();
  run("Math.random=()=>0;apply('明目露');Game.localPractice('书','solo');Game.localPractice('画','solo');Game.localPractice('女红','solo');Game.localPractice('琴','solo')");
  assert.deepEqual(json("[state.protagonist.skills.书法,state.protagonist.skills.画艺,state.protagonist.skills.女红,state.protagonist.skills.琴艺]"),[22,22,22,21]);
  assert.match(run('JSON.stringify(results)'),/明目露/);
  run("state.energy=75;next();reload();Game.localPractice('书','solo')");
  assert.equal(run('state.protagonist.skills.书法'),23);
  run("state.time.fastMonth=true;state.energy=75;apply('明目露');Game.localPractice('书','solo')");
  assert.equal(run('state.protagonist.skills.书法'),27);
  assert.equal(run("eyeMedicineBonus(state,'琴')"),0);
});
