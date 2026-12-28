import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function evening(){
  const f=fixture();
  f.run(`
    cleanStart();delete state.tutorialOpening;state.turn=9;state.energy=20;state.protagonist.silver=20;
    state.pregnancy=null;state.postpartumUntil=0;
    state.inventory.unshift({name:'承恩香',usable:true,count:2});
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const other=Object.keys(state.npcs).find(id=>nightNpcEligible(id));
    const chief=chamberChief();
    const ask=mode=>Game.setNightIntent(mode),burn=()=>Game.useInstant(0);
    const plan=()=>{state.chamberIntel={plan:{turn:9,chief,status:'pending',kind:'npc',target:other}};
      state.relationships[chief]={type:'好感',value:25}};
    const night=()=>{
      state.nightForce=state.turn;
      const n=resolveNight(state.turn);
      n.phase='together';n.step=2;n.lines=[{who:'npc',name:'皇帝',text:'不如留下？',evidence:[{type:'say',text:'不如留下？'}]}];
      n.offer={action:'share',player:'none',emperor:'invite',step:2};return n;
    };
    UI.renderSheet=UI.updateStatusbar=UI.closeSheet=UI.actResult=UI.flashDeltas=syncActionState=toast=()=>{};
  `);
  return f;
}

test('递牌、取消改口、恢复、旧档和跨旬共用同一笔精力与打点',()=>{
  const {run,json}=evening();
  run("ask('strive');ask('strive');confirm=()=>false;ask('avoid')");
  assert.deepEqual(json('[state.energy,state.protagonist.silver,state.xunIntent.mode]'),[10,10,'strive']);
  run("confirm=()=>true;delete state.xunIntent.submitted;reload();ask('avoid');ask('wait');state.energy=0;reload()");
  assert.match(run('UI.nightIntentHtml()'),/恢复争取不再扣费/);
  run("ask('strive');ask('strive');ask('other')");
  assert.deepEqual(json('[state.energy,state.protagonist.silver,state.xunIntent.mode,state.xunIntent.paid]'),[0,10,'strive',true]);
  run("state.turn++;state.energy=10;ask('strive')");
  assert.deepEqual(json('[state.energy,state.protagonist.silver,state.xunIntent.paid]'),[0,0,true]);
});

test('只递牌时即使后来手头宽裕也不自动打点，选回静候不把旧付款当作新安排',()=>{
  const {run,json}=evening();
  run("state.protagonist.silver=9;ask('strive');ask('wait');reload();state.protagonist.silver=80;ask('strive')");
  assert.deepEqual(json('[state.energy,state.protagonist.silver,state.xunIntent.paid]'),[10,80,false]);
  run("ask('wait');pickNightPartner=()=>({kind:'me'});const n=resolveNight(state.turn)");
  assert.deepEqual(json("[n.phase,n.source,n.paid]"),['summons','summon',false]);
});

test('避宠和点香互斥，递过话再点香先确认。点香后辞召不记侍寝不再收费',()=>{
  const {run,json}=evening();
  run("ask('avoid');burn()");
  assert.equal(run("state.inventory[0].count"),2);
  run("ask('wait');burn();ask('avoid');ask('strive');burn()");
  assert.deepEqual(json('[state.xunIntent.mode,state.inventory[0].count,state.energy,state.protagonist.silver]'),['wait',1,20,20]);
  run("const n=resolveNight(state.turn);chamberRest(n,'declined',0);ask('strive');resolveNight(state.turn)");
  assert.deepEqual(json('[n.source,state.bedchamber.log.map(x=>x.kind),state.energy,state.pregnancy]'),['incense',['declined'],20,null]);
  const other=evening().run;
  other("plan();chamberIntelAttempt();confirm=()=>false;burn()");
  assert.equal(other("state.chamberIntel.plan.status==='attempted'&&state.inventory[0].count===2&&state.nightForce==null"),true);
});

test('帝位和双方年龄有冲突时，递牌、献香与御前递话都停，退场者不再获得新夜账',()=>{
  for(const change of ['state.npcs.皇帝.lifeArc={dead:true}','state.world.emperor.dead=true','state.emperor.alive=false',
    'state.emperor.age=17','state.protagonist.dead=true','state.protagonist.alive=false',
    'state.protagonist.age=16','state.outsidePalace="pass"','state.emperor.absence={reason:"离京"}']){
    const {run,json}=evening();
    run("plan();"+change+";chamberIntelAttempt();delete state.chamberIntel;ask('strive');burn()");
    assert.deepEqual(json('[state.energy,state.protagonist.silver,state.inventory[0].count]'),[20,20,2],change);
    run("state.nightForce=9;const r=resolveNight(9)");
    assert.notEqual(run('r.kind'),'me',change);
    if(!run('activeEmperor(state)'))assert.equal(run('r.kind'),'none',change);
  }
});

test('夜话途中离场、迁宫、第三人听话、冒用说话人均不能确立当轮意愿',()=>{
  const {run}=evening();
  run(`const n=night(),c={phase:'together',player:'request',emperor:'accept',actions:['share'],action:'share',mood:'静静等候'};
    const packet=(change={},extra={})=>({scene:{state:'ongoing',who:'皇帝',chamber:c,
      parts:[{type:'say',who:'皇帝',text:'朕也愿意。',to:'player',...extra}],...change}})`);
  assert.ok(run('chamberResponse(packet(),n)'));
  for(const bad of ["{move:{where:'御花园'}}","{departures:['皇帝']}","{},{to:'太后'}","{},{speaker:'太后'}","{},{name:'宫女'}"]){
    assert.equal(run("chamberResponse(packet("+bad+"),n)"),null,bad);
  }
  run("n.visit=true;n.where=state.world.residence;state.world.residence='另一宫'");
  assert.equal(run("chamberRest(n,'shared',2)"),false);
  assert.equal(run("state.bedchamber.log.length"),0);
});

test('旧夜话邀约须对得上当时的帝本人、同轮答话和未决状态',()=>{
  for(const change of ["n.lines[0].evidence[0].text='另一句话'","n.lines[0].evidence[0].to='侍卫'",
    "n.lines[0].evidence[0].who='宫女'","n.lines[0].evidence[0].unverified=true",
    "n.events.push({step:2,action:'share',result:'decline',by:'emperor'})","n.offer.step=1"]){
    const {run}=evening();
    run("const n=night();"+change+";reload()");
    assert.equal(run("chamberOffer(chamberCurrent())"),null,change);
    assert.equal(run("state.bedchamber.log.length"),0);
  }
});
