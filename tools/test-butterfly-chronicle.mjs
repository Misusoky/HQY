import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map(),node=id=>{
    if(!nodes.has(id))nodes.set(id,{open:false,textContent:'',focus(){},classList:{contains(){return false}}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({
    phase:'FOCUS_SELECT',state:{turn:5,protagonist:{points:16,name:'陆青蘅',rank:'答应'},heirs:[],npcs:{},butterflyKnown:true,mainLine:{id:'an',finished:false}},
    document:{getElementById:node},studioSkillOf:()=>({}),libUnseenBooks:()=>[],
    persistCurrent:()=>!ctx.blockSave,saveActionProgress:()=>!ctx.blockSave,LifeCard:{paint(){},reset(){}},
    UI:{openNativePopup:d=>d.open=true,closeNativePopup:d=>d.open=false,closeSheet(){},show:s=>ctx.screen=s}
  });
  for(const path of ['content','rules','scroll-stories','destiny-scenes','life-endings','butterfly-chronicle'])
    vm.runInContext(readFileSync('js/'+path+'.js','utf8'),ctx);
  ctx.toast=text=>ctx.notice=text;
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
  assert.equal(x.node('butterflyTaskBox').hidden,true);
  assert.equal(x.node('hsButterflyDot').hidden,true);
  assert.equal(x.ctx.state.protagonist.points,20);
  x.ctx.state.turn=8;
  x.run('onOpen(state)');
  assert.equal(x.node('butterflyTaskBox').hidden,false);
  assert.notEqual(x.ctx.state.butterflyTask.id,'practice');
});

test('旧志向圆满不能直接落幕，条件达成且主动确认后才收束，梦醒阶段可续读',()=>{
  const x=fixture(),s=x.ctx.state;
  x.run('requestEnd()');assert.equal(x.node('butterflyEndConfirm').open,false);
  s.mainLine.finished=true;
  assert.equal(x.run('enterEnding("an")'),false);
  x.run('requestEnd("an")');assert.equal(x.node('butterflyEndConfirm').open,false);
  s.turn=72;
  x.run('requestEnd("quiet")');assert.equal(x.node('butterflyEndConfirm').open,true);
  assert.equal(x.run('enterEnding("tong")'),false);
  x.ctx.blockSave=true;
  assert.equal(x.run('enterEnding("quiet")'),false);
  assert.equal(s.butterflyEnd,undefined);
  x.ctx.blockSave=false;
  assert.equal(x.run('enterEnding()'),true);
  const card=s.butterflyEnd.card;
  assert.equal(card.title,'深宫自守');
  assert.equal(x.ctx.phase,'DREAM_END');
  assert.equal(x.node('butterflyEndingTitle').textContent,'朱蝶归来');
  assert.equal(x.run('wake()'),true);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
  x.run('leaveEnding()');assert.equal(x.ctx.screen,'#screen-start');
  assert.equal(x.run('showEnding()'),true);
  assert.equal(s.butterflyEnd.card,card);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
});

test('点选后境遇改变、切换存档或取消弹窗均不能落幕',()=>{
  const x=fixture(),s=x.ctx.state;
  s.turn=72;
  x.run('requestEnd("quiet")');
  s.palaceOffice={name:'份例核查'};
  assert.equal(x.run('enterEnding()'),false);
  assert.equal(x.node('butterflyEndConfirm').open,false);
  delete s.palaceOffice;
  x.run('requestEnd("quiet")');
  x.node('butterflyEndConfirm').open=false;
  assert.equal(x.run('enterEnding()'),false);
  x.run('requestEnd("quiet")');
  x.ctx.state=JSON.parse(JSON.stringify(s));
  assert.equal(x.run('enterEnding()'),false);
  assert.equal(s.butterflyEnd,undefined);
  assert.equal(x.ctx.state.butterflyEnd,undefined);
});

test('和亲终章须先完成原路线，并从原终章进入梦醒',()=>{
  const x=fixture(),s=x.ctx.state;
  s.openingRoute={id:'heqin'};x.ctx.phase='HEQIN_END';
  x.node('heqinFinale').open=true;
  assert.equal(x.run('enterEnding("regicide")'),false);
  assert.equal(x.node('heqinFinale').open,false);
  s.heqinFinale={id:'regicide'};x.node('heqinFinale').open=true;
  assert.equal(x.run('enterEnding("regicide")'),true);
  assert.equal(x.node('heqinFinale').open,false);
  assert.equal(x.node('butterflyEndingTitle').textContent,'黄粱一梦');
  assert.match(x.node('butterflyWakeText').textContent,/母亲/);
  assert.doesNotMatch(x.node('butterflyWakeText').textContent,/选秀/);
});

test('迷糊蝶与绘卷用底部面板；短提示仍留在独立弹窗',()=>{
  const html=readFileSync('index.html','utf8'), css=readFileSync('css/game.css','utf8');
  assert.match(html,/<dialog id="butterflyDialog" class="[^"]*home-bottom-dialog/);
  assert.match(html,/<dialog id="fanScrollDialog" class="[^"]*home-bottom-dialog/);
  assert.doesNotMatch(html,/<dialog id="fanScrollLocked" class="[^"]*home-bottom-dialog/);
  assert.match(css,/\.rules-dialog\.home-bottom-dialog\{\s*position:fixed;inset:auto 0 0/);
  assert.match(css,/@starting-style\{\s*\.rules-dialog\.home-bottom-dialog\[open\]\{transform:translateY\(105%\)/);
  assert.match(css,/\.butterfly-task\[hidden\]\{display:none\}/);
  assert.match(css,/@keyframes home-sheet-out\{[^\n]*translateY\(105%\)/);
});
