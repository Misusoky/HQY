import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

// 复现所报的同旬闲逛与唐贵嫔照面。旧档气血可能暂高于根基，按原规则逐旬自然回落。
function garden(hp,base=65){
  const f=fixture();
  f.run(`cleanStart({name:'江洄',rank:'从五品才人',silver:186,points:240});
    state.turn=54;Object.assign(state.time,{era:'建武',year:3,month:4,xun:'下旬',fastMonth:false});
    state.energy=72;state.walkCount=0;state.protagonist.attributes.体质=${hp};
    state.protagonist.constitutionBase=${base};syncPregRate(state.protagonist.attributes);
    state.npcs['唐贵嫔']={name:'唐贵嫔',known:true,rank:'正四品贵嫔',lifeArc:{}};
    state.relationships['唐贵嫔']={type:'好感',value:22};
    state.gardenMeetWhom='唐贵嫔';state.plots=[];state.pending=[];state.schemes=[];
    const flashes=[],errors=[],cards=[];
    Object.assign(UI,{showBusy(){},hideBusy(){},updateStatusbar(){},renderTurnCard(p){cards.push(p.changes)},flashDeltas(xs){flashes.push(...xs)},
      markHtml:x=>x,syncGlobalBar(){},goHome(){},errCard:text=>errors.push(text)});
    Object.assign(Game,{applySceneBg(){},backHome(){},setChatBg(){},bubble(){},scrollChatEnd(){}});
    schedulePalaceNotices=toast=()=>{};
    Game.handleCallErr=e=>errors.push(e.message);
    const response={hasEvent:true,narrative:'御花园西边芍药圃旁，唐贵嫔带着两个宫女缓步看花，见你过来，先停了脚。',
      changes:['体质 -3'],statePatch:{'protagonist.attributes.体质':${hp-3},protagonist:{constitutionBase:12,attributes:{体质:10}}},
      scene:{who:'唐贵嫔',state:'ongoing',where:'御花园芍药圃',when:'午后',parts:[
        {type:'act',who:'唐贵嫔',text:'扶着宫女的手转过身来，朝你微微颔首。'},
        {type:'say',who:'唐贵嫔',text:'江才人也来赏花了？这几日风大，仔细着凉。'}]}};
    callModel=async()=>JSON.stringify(response);
    const view=()=>[state.energy,state.walkCount,state.protagonist.attributes.体质,state.protagonist.constitutionBase];
  `);
  return f;
}
test('御花园原报场景：旧档超根基3点，开场及进入对话不提前扣气血',async()=>{
  const {run,json}=garden(68);
  run('response.statePatch={};response.changes=[]');
  await run('Game.gardenWalk()');
  assert.deepEqual(json('errors'),[]);
  assert.equal(run("$('#incidentModal').classList.contains('on')"),true);
  assert.match(run("$('#incBody').innerHTML"),/仔细着凉/);
  assert.deepEqual(json('view()'),[62,1,68,65]);
  assert.ok(!json('flashes').some(x=>/体质.*[−-]/.test(x)));
  assert.ok(!json('cards').flat().some(x=>/体质.*[−-]/.test(x)));
  run('Game.incidentGo();Game.incidentGo()');
  assert.deepEqual(json('view()'),[62,1,68,65]);
});
test('普通满血、未满血及已有本旬恢复均不接受模型假扣；合法首趟恢复照常',async()=>{
  for(const [hp,recovered,already] of [[65,0,false],[52,1,false],[52,0,true]]){
    const {run,json}=garden(hp);
    if(already)run('state.dailyRecoveryTurn=state.turn');
    await run('Game.gardenWalk()');
    assert.deepEqual(json('errors'),[]);
    assert.deepEqual(json('view()'),[62,1,hp+recovered,65]);
    assert.ok(!json('flashes').some(x=>/体质.*[−-]/.test(x)));
  }
});
test('非气血补丁、读档与空补丁不提前回落；真正气血及根基变动仍按原上限',()=>{
  const {run,json}=garden(68);
  run('state=normalizeState(JSON.parse(JSON.stringify(state)));applyPatch({});applyPatch({"protagonist.silver":190})');
  assert.deepEqual(json('view()'),[72,0,68,65]);
  run('applyPatch({"protagonist.attributes.体质":62})');
  assert.deepEqual(json('view()'),[72,0,62,65]);
  run('applyPatch({"protagonist.attributes.体质":90})');
  assert.deepEqual(json('view()'),[72,0,65,65]);
  run('applyPatch({"protagonist.constitutionBase":60})');
  assert.deepEqual(json('view()'),[72,0,60,60]);
});
test('缺失根基的旧档按原迁移补根基70，原有73气血仍每旬只自然回落一点',()=>{
  const {run,json}=garden(73,70);
  run(`delete state.protagonist.constitutionBase;state=normalizeState(JSON.parse(JSON.stringify(state)));
    // 固定旬首运气，隔离另有缘由的伤病及宫斗。
    Math.random=()=>.99;state.gardenMeetWhom=null;
    Game._xunAfterDawn=()=>{};UI.pushCard=()=>{};UI.goHome=()=>{};`);
  assert.deepEqual(json('view()'),[72,0,73,70]);
  run('applyPatch({})');
  assert.equal(run('state.protagonist.attributes.体质'),73);
  run('Game.finishXun(null,null)');
  assert.deepEqual(json('view().slice(1)'),[0,72,70]);
  run('applyPatch({})');
  assert.equal(run('state.protagonist.attributes.体质'),72);
});
