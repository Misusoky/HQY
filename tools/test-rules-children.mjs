import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function home(){
  const f=fixture();
  f.run(`
    cleanStart();state.turn=3;state.energy=100;state.protagonist.silver=50;
    const child={name:'雨桐',id:'child-1',mother:'明妃',raisedBy:state.protagonist.name,gender:'皇女',age:6,依赖:50};
    const sibling={...child,mother:state.protagonist.name,name:'承玉',id:'child-2'};
    state.heirs=[child,sibling];state.npcs.雨桐={name:'雨桐',rank:'皇嗣',age:child.age};
    UI.actResult=UI.renderSheet=UI.updateStatusbar=UI.openNurseryHeir=UI.closeSheet=()=>{};
    Game.chatBusy=Game.bubble=Game.scrollChatEnd=()=>{};
    syncActionState=saveActionProgress=()=>true;storyInk=()=>null;toast=()=>{};
    Game.openScene=(_,local)=>{phase='EVENT_CHOICE';sceneCtx={who:child.name,lines:[],...local}};
    let respond,controllerSignal,called=0;
    callModel=(data,{signal})=>new Promise(r=>{called++;respond=r;controllerSignal=signal});
    const answer=(line='新学的诗，我会背了。',who='雨桐',voice)=>respond(JSON.stringify({
      scene:{state:'ongoing',who,parts:[{who,type:'say',text:line,childVoice:voice}]},
      statePatch:{'protagonist.silver':500}
    }));
  `);
  return f;
}

test('生母与实际抚养人各按孩子核对。亲身陪伴和三课受相同探视限制，择师不冒充亲见',()=>{
  const {run}=home();
  for(const [deny,reset] of [['child.noPrivateVisit=true','delete child.noPrivateVisit'],
    ["state.outsidePalace='pass'","delete state.outsidePalace"],
    ["child.mother=state.protagonist.name;child.raisedBy='明妃'","child.raisedBy=state.protagonist.name"]]){
    run(deny);
    assert.doesNotMatch(run('UI.sheetHeirs(0)'),/Game\.trainHeir/);
    run("for(const a of HEIR_ACTIONS)Game.trainHeir(0,a.k);Game.heirFamilyAction(0,'play');Game.startHeirTalk(0)");
    assert.equal(run('state.energy'),100);
    assert.equal(run('sceneCtx'),null);
    run(reset);
  }
  run("child.noPrivateVisit=true;Game.setHeirTeacher(0,'scholar');Game.setHeirTeacher(0,'scholar')");
  assert.equal(run('state.protagonist.silver'),20);
  run("delete child.noPrivateVisit;Game.trainHeir(0,'study')");
  assert.ok(run('child.学识>0'));
  assert.equal(run('state.energy'),80);
  run("Game.heirFamilyAction(0,'constructor');Game.heirFamilyAction(0,'__proto__')");
  assert.equal(run('state.energy'),80);
});

test('皇嗣条目与人物条目任一退场即停用。历史保留，名册、相邀、晋封、背景与落幕取同一人',()=>{
  for(const change of ["child.status='已故'","child.dead=true","state.npcs.雨桐.left=true","state.npcs.雨桐.lifeArc={dead:true}"]){
    const {run}=home();
    run(change);
    assert.equal(run("heirMine(state).map(h=>h.name).join('')"),'承玉',change);
    assert.equal(run("heirSeatCount(state)"),1,change);
    assert.equal(run("compactState(state,'').heirs.some(h=>h.name==='雨桐')"),false,change);
    assert.doesNotMatch(run('heirSummary(state)'),/雨桐/);
    assert.match(run('UI.sheetHeirRegistry()'),/雨桐.*(?:已故|离宫)/s);
    run("Game.trainHeir(0,'study');Game.setHeirTeacher(0,'scholar');Game.startHeirTalk(0)");
    assert.equal(run("state.energy===100&&state.protagonist.silver===50&&sceneCtx===null"),true,change);
  }
});

test('等待首句时换人、更名、调养、御令、跨旬或精力不足，原单不记账并放开操作',async()=>{
  for(const change of ["state.heirs.reverse()","child.name='雨竹'","child.raisedBy='另一人'","child.noPrivateVisit=true",
    "child.dead=true","state.turn++","state.energy=5","sceneCtx.heirFamily.controller.abort()"]){
    const {run}=home();
    const first=run("Game.startHeirTalk(0);Game.sendHeirTalk('今日可好')");
    await run("Game.sendHeirTalk('第二次点')");
    run(change+';answer()');
    await first;
    assert.equal(run("called"),1);
    assert.equal(run("phase"),'EVENT_CHOICE',change);
    assert.equal(run("sceneCtx.heirFamily.busy||!!sceneCtx.heirFamily.controller"),false,change);
    assert.equal(run("!child.growth&&child.依赖===50&&sceneCtx.lines.length===0"),true,change);
    assert.equal(run('state.energy'),change==='state.energy=5'?5:100,change);
  }
});

test('两至五岁按本轮语义区分身边小事，错人和无效回话可重发，第二句权限消失不补账',async()=>{
  const {run,node}=home();
  run("child.age=4;Game.startHeirTalk(0)");
  for(const reply of ["answer('我在。','承玉')","answer('别人都该听我管。','雨桐','adultAffairs')"]){
    const task=run("Game.sendHeirTalk('怎么了')");
    run(reply);await task;
    assert.equal(run("state.energy"),100);
    assert.equal(node('#chatInput').value,'怎么了');
  }
  const task=run("Game.sendHeirTalk('看看你的新衣')");
  run("answer('尚服局送来的花花好看。','雨桐','daily')");await task;
  assert.equal(run("state.energy"),90);
  assert.equal(run("state.protagonist.silver"),50);
  const memory=run("JSON.stringify(child.growth)");
  assert.match(memory,/花花好看/);
  const later=run("Game.sendHeirTalk('还有别的事吗')");
  run("child.noPrivateVisit=true;answer('迟来的回话')");await later;
  assert.equal(run("JSON.stringify(child.growth)"),memory);
  assert.equal(run("sceneCtx.lines.length"),2);
});

test('主动读档终止原请求，旧消息、精力与成长记录不落到新档',async()=>{
  const {run}=home();
  const first=run("Game.startHeirTalk(0);Game.sendHeirTalk('回来啦')");
  run("cancelInFlight();cleanStart();state.energy=43;answer()");
  await first;
  assert.equal(run('controllerSignal.aborted'),true);
  assert.equal(run('phase'),"FOCUS_SELECT");
  assert.equal(run('state.energy'),43);
  assert.equal(run("!!child.growth"),false);
});
