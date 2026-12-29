import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function palace(){
  const f=fixture();
  f.run(`cleanStart();phase='FOCUS_SELECT';state.turn=9;state.energy=68;state.inventory=[];
    state.plots=[];state.schemes=[];state.courtCrisis={};
    const actor='魏贵妃';
    state.npcs[actor]={known:true,name:actor,realName:'魏玉娘',rank:rankWithGrade('贵妃'),fear:52,lifeArc:{},profile:{traits:[]}};
    state.relationships[actor]={type:'仇恨',value:-70};
    const stock=(name,extra={})=>itemFlags({name,count:1,src:'商城购入',...extra});
    const own=(...names)=>state.inventory.push(...names.map(k=>stock(k)));
    const read=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const count=name=>state.inventory.filter(it=>it.name===name).reduce((v,it)=>v+it.count,0);
    const active=()=>[count('避毒珠'),count('替身纸人'),count('玉髓杯'),count('耳报铃')];
    const harm=()=>{state.courtCrisis={active:{kind:'harm',actor,hearing:9,deadline:10,direct:true}};
      courtCrisisTick()};
    const orders=(method='allotment',purpose='silver',severity=1)=>{
      const sc={id:'原案',stage:'布子',method,severity,who:actor};
      state.schemes.push(sc);openResponse(sc,{intent:{purpose}});return sc;
    };
    const resolve=won=>{layoutRoll=()=>({roll:won?0:99,won});return resolveResponse(pendingResponse())};
    const detail=i=>UI.sheetItemDetail(i);
    const notes=[],jobs=[],errors=[];
    toast=t=>notes.push(t);
    Object.assign(UI,{hideBusy(){},showBusy(){},updateStatusbar(){},flashDeltas(){},renderSheet(){},closeSheet(){},
      renderTurnCard(){},actResult(){},markHtml:t=>t});
    Game.errBackHome=Game.backHome=schedulePalaceNotices=()=>{};Game.handleCallErr=e=>errors.push(e);
    callModel=(q,o)=>new Promise(resolve=>jobs.push(v=>resolve(JSON.stringify(v))));`);
  return f;
}

test('商城所有条目按真实模式分流。读取、商城说明和行囊详情不能把自动物件当成一次剧情',()=>{
  const {run,json}=palace();
  for(const [name,mode] of json('Object.entries(SHOP_CATALOG).map(([k,v])=>[k,v.mode])')){
    run('state.inventory=[stock('+JSON.stringify(name)+')]');
    const route=run('inventoryUseKind(state,state.inventory[0])');
    const expected=({读心笺:'mind',迷魂香:'incense',邂逅笺:'meet',移性符:'shift',替身纸人:'auto'})[name]||
      (mode==='guard'?'equip':mode);
    assert.equal(route,expected,name);
    const html=run('detail(0)');
    assert.equal(html.includes('Game.useItem('),!['equip','mind','auto'].includes(expected),name);
    assert.equal(html.includes('Game.toggleEquip('),expected==='equip',name);
    if(expected==='auto'){
      assert.match(html,/自动护身/);
      run("Game.useItem(0);read();Game.useItem(0)");
      assert.equal(run('state.inventory[0].count'),1);
      assert.equal(run('jobs.length'),0);
    }
  }
});

test('同名食物、作品和假冒商城来源不能得道具效用，护身物不能从通用剧情修补',()=>{
  const {run}=palace();
  run(`state.inventory=[
    itemFlags({name:'同心结',count:1,cook:true,usable:true}),
    itemFlags({name:'避毒珠',count:1,crafted:true,category:'绣',usable:false}),
    itemFlags({name:'迷魂香',count:1,plotId:'追查',usable:true})]`);
  assert.equal(run('inventoryUseKind(state,state.inventory[0])'),'food');
  assert.doesNotMatch(run('detail(0)'),/即刻生效|相赠之时/);
  assert.doesNotMatch(run('detail(1)'),/Game\.toggleEquip|挡下一次/);
  assert.doesNotMatch(run('detail(2)'),/Game\.useItem/);
  assert.equal(run("guardSpend('避毒珠')"),false);
  for(const row of [{name:'替身纸人',plotId:'追查'},{name:'耳报铃',mat:true},{name:'丝绦',src:'商城购入'}])
    assert.equal(run("state.plots=[{id:'追查',stage:'进行中'}];storyStock("+JSON.stringify(row)+")"),null);
});

test('请求中的物件原地变为证物、易手或替换效用，回复不能按旧效果结账',async()=>{
  for(const change of ["it.plotId='他案'","it.pieceId='王府所授'","it.src='邵嫔'","it.cookEnergy=90","it.name='换了别的'","it.count++"]){
    const {run}=palace();
    const job=run("const it={name:'甜汤',count:2,usable:true,cook:true};state.inventory=[it];Game.useItem(0)");
    const n=run(change+";jobs[0]({hasEvent:false,narrative:'你尝了一口。',statePatch:{'protagonist.silver':500}});it.count");
    await job;
    if(run('errors.length'))throw run('errors[0]');
    assert.equal(run('it.count'),n,change);
    assert.equal(run('state.energy'),68,change);
    assert.equal(run('state.protagonist.silver'),30,change);
    assert.equal(run('history.length'),0,change);
  }
});

test('重案先用启用的专门护身物，单次扣一件。下一案才轮到随身纸人，已受伤不事后免除',()=>{
  const {run,json}=palace();
  run("own('替身纸人','避毒珠','玉髓杯');state.inventory[2].equipped=false;read();harm();courtCrisisTick()");
  assert.equal(run("state.courtCrisis.last.result"),'ward');
  assert.deepEqual(json("active()"),[0,1,1,0]);
  run('read();harm();courtCrisisTick();read()');
  assert.deepEqual(json('active()'),[0,0,1,0]);
  assert.equal(run("state.courtCrisis.last.result"),'ward');
  assert.equal(run("state.protagonist.attributes.体质"),65);
  run("own('替身纸人');state.courtCrisis={active:{kind:'harm',actor,struck:6,hearing:9,deadline:10}}");
  assert.equal(run("finishCourtCrisis(state,'ward')"),null);
  assert.equal(run("count('替身纸人')"),1);
});

test('待应对小过 · 护身不压过玩家自己的反制。原案已撤或本人退场不扣物',()=>{
  for(const [won,exit] of [[true,false],[false,false],[true,true]]){
    const {run,json}=palace();
    run("own('替身纸人','耳报铃');const sc=orders();read()");
    assert.ok(run('!!pendingResponse()'));
    assert.deepEqual(json('active()'),[0,1,0,1]);
    if(exit)run('state.npcs[actor].lifeArc.dead=true');
    run('const receipt=resolve('+won+');resolve('+won+');read()');
    assert.equal(run('state.protagonist.silver'),30);
    assert.deepEqual(json('active()'),[0,won&&!exit?0:1,0,1]);
    if(won&&!exit)assert.match(run('receipt.effect'),/替身纸人/);
  }
});

test('新手轻案先用最终等级检查金牌，旧的强度不能提前花掉耳报铃',()=>{
  const {run,json}=palace();
  run("state.turn=1;own('免罪金牌（小）','耳报铃','替身纸人');const sc=orders('allotment','silver',3)");
  assert.equal(run('sc.severity'),1);
  assert.equal(run('responseProtected(state,sc)'),'免罪金牌（小）');
  run('resolve(true)');
  assert.deepEqual(json("[count('免罪金牌（小）'),...active(),state.protagonist.silver]"),[0,0,1,0,1,30]);
});

test('旧档发难仍按原案只挡一次栽赃，主线不扣第二件。普通宫斗不拿纸人挡失宠',()=>{
  const {run}=palace();
  run(`own('替身纸人','替身纸人');const sc={mainLine:true,method:'frame',stage:'发难',id:'旧栽赃',who:actor};
    state.schemes=[sc];adjudicateSchemes(2);adjudicateSchemes(2)`);
  assert.equal(run('sc.result'),'ward');
  assert.equal(run("count('替身纸人')"),1);
  assert.equal(run("responseProtected(state,{severity:2,response:{kind:'rumor',purpose:'favor'}})"),'');
  assert.equal(run("responseProtected(state,{severity:3,response:{kind:'allotment',purpose:'silver'}})"),'');
});

test('子嗣缘符仅认随身有效原物，不花次数。收存、同名信物、任务物及异常件数无效',()=>{
  const {run}=palace();
  for(const prop of ['子嗣缘符','避毒珠','替身纸人']){
    for(const extra of [{count:1.4},{count:0},{pawned:true},{displayed:true},{equipped:false},{mat:true},{cook:true},
      {heqinRelic:true},{rankGift:true},{crafted:true},{keepsake:true},{pieceId:'甲'},{plotId:'乙'}]){
      run('state.inventory=[{...stock('+JSON.stringify(prop)+'),...'+JSON.stringify(extra)+'}]');
      assert.equal(run('guardOn(state.inventory[0].name)'),false,JSON.stringify([prop,extra]));
      assert.equal(run('nightCharmActive()'),false);
    }
  }
  run("state.inventory=[];own('子嗣缘符')");
  assert.equal(run('nightCharmActive()'),true);
  assert.equal(run("guardSpend('子嗣缘符')"),false);
  assert.equal(run("count('子嗣缘符')"),1);
});
