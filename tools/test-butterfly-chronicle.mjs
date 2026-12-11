import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map(),node=id=>{
    if(!nodes.has(id))nodes.set(id,{open:false,textContent:'',focus(){}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({
    phase:'FOCUS_SELECT',state:{turn:5,protagonist:{points:16},butterflyKnown:true,mainLine:{id:'an',finished:false}},
    document:{getElementById:node},studioSkillOf:()=>({}),libUnseenBooks:()=>[],
    persistCurrent:()=>!ctx.blockSave,
    UI:{openNativePopup:d=>d.open=true,closeNativePopup:d=>d.open=false,closeSheet(){},show:s=>ctx.screen=s}
  });
  vm.runInContext(readFileSync('js/butterfly-chronicle.js','utf8'),ctx);
  return {ctx,node,run:x=>vm.runInContext('ButterflyChronicle.'+x,ctx)};
}

test('唤来朱蝶后派一张蝶笺；隔三旬换新，读过红点消失，不与上次重复',()=>{
  const x=fixture(),s=x.ctx.state;
  s.butterflyKnown=false;
  assert.equal(x.run('tick(state,()=>0)'),false);
  s.butterflyKnown=true;
  assert.equal(x.run('tick(state,()=>0)'),true);
  assert.equal(s.butterflyTask.id,'practice');
  x.run('refreshBadge(state)');assert.equal(x.node('hsButterflyDot').hidden,false);
  x.run('onOpen(state)');assert.equal(x.node('hsButterflyDot').hidden,true);
  s.turn=7;assert.equal(x.run('tick(state,()=>0)'),false);
  s.turn=8;assert.equal(x.run('complete(state,"practice")'),false);
  assert.equal(x.run('tick(state,()=>0)'),true);
  assert.equal(s.butterflyTask.id,'needle');
  assert.equal(s.protagonist.points,16);
});

test('只按已完成的指定动作奖励；快进不翻倍，刷新后也不重发',()=>{
  const x=fixture(),s=x.ctx.state;
  x.run('tick(state,()=>0)');
  assert.equal(x.run('complete(state,"book")'),false);
  s.fastPace=true;
  assert.equal(x.run('complete(state,"practice")'),true);
  assert.equal(s.protagonist.points,20);
  x.ctx.state=JSON.parse(JSON.stringify(s));
  assert.equal(x.run('complete(state,"practice")'),false);
  x.run('onOpen(state)');
  assert.match(x.node('butterflyTaskMeta').textContent,/4 积分已入账/);
});

test('普通命途只在圆满且主动确认后收束，梦醒阶段可续读',()=>{
  const x=fixture(),s=x.ctx.state;
  x.run('requestEnd()');assert.equal(x.node('butterflyEndConfirm').open,false);
  s.mainLine.finished=true;
  assert.equal(x.run('enterEnding("an")'),false);
  x.run('requestEnd()');assert.equal(x.node('butterflyEndConfirm').open,true);
  assert.equal(x.run('enterEnding("tong")'),false);
  x.ctx.blockSave=true;
  assert.equal(x.run('enterEnding("an")'),false);
  assert.equal(s.butterflyEnd,undefined);
  x.ctx.blockSave=false;
  assert.equal(x.run('enterEnding("an")'),true);
  assert.equal(x.ctx.phase,'DREAM_END');
  assert.equal(x.node('butterflyEndingTitle').textContent,'朱蝶归来');
  assert.equal(x.run('wake()'),true);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
  x.run('leaveEnding()');assert.equal(x.ctx.screen,'#screen-start');
  assert.equal(x.run('showEnding()'),true);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
});

test('和亲终章须先完成原路线，并从原终章进入梦醒',()=>{
  const x=fixture(),s=x.ctx.state;
  s.openingRoute={id:'heqin'};x.ctx.phase='HEQIN_END';
  x.node('heqinFinale').open=true;
  assert.equal(x.run('enterEnding("regicide")'),false);
  s.heqinFinale={id:'regicide'};
  assert.equal(x.run('enterEnding("regicide")'),true);
  assert.equal(x.node('heqinFinale').open,false);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
  assert.match(x.node('butterflyWakeText').textContent,/母亲/);
  assert.doesNotMatch(x.node('butterflyWakeText').textContent,/选秀/);
});
