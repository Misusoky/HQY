import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

function fixture(){
  const nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',classList:{add(){},remove(){}}});
    return nodes.get(id);
  };
  const ctx=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){},querySelector:get},
    navigator:{},location:{search:'',protocol:'file:'},localStorage:{getItem(){return null}},
    UI:{markHtml:s=>s,isEmperorId:()=>false},setTimeout(){},$:get,console});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['js/content.js','js/rules.js','js/game.js'])run(readFileSync(f,'utf8'));
  run(`state={turn:1,time:{},protagonist:{rank:'从二品贤妃'},npcs:{皇后:{rank:'正一品皇后'}}};
    Game.renderActChip=()=>{};
    sceneCtx={who:'皇后',round:1,lines:[{who:'npc',text:'本宫听说，御前那封家书的章程，是你拟的？'}],
      displayTalk:{who:'皇后',reply:'由前端编造的话，不应出现。'}};`);
  return {run,get};
}

test('两条合格模型建议随 NPC 回话立即可用，不经过模型补写',()=>{
  const {run,get}=fixture();
  run(`Game.renderSceneOpts([
    {text:'是臣妾拟的。娘娘觉得哪一处不妥？',stance:'坦承',evidence:'章程，是你拟的'},
    {text:'娘娘为何此时问起此事？',stance:'探问',evidence:'章程，是你拟的'}
  ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),2);
  assert.equal(run('sceneCtx.lastOptions[1].text'),'娘娘为何此时问起此事？');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/data-refill-replies|由前端编造/);
  assert.match(get('#chatOpts').innerHTML,/chat-opt-text/);
});

test('无模型选项不造句，超限整条不取，自己输入仍可用',()=>{
  const {run,get}=fixture();
  run('Game.renderSceneOpts([])');
  assert.doesNotMatch(get('#chatOpts').innerHTML,/class="chat-opt"|何处听来|别往外传|由前端编造/);
  assert.match(get('#chatOpts').innerHTML,/id="chatInput".*Game\.sceneCustom/);
  assert.match(get('#chatOpts').innerHTML,/data-refill-replies/);
  run(`Game.renderSceneOpts([
    {text:'章'.repeat(37),evidence:'章程，是你拟的'},
    {text:'章'.repeat(36),evidence:'章程，是你拟的'}
  ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),1);
  assert.equal(run('Array.from(sceneCtx.lastOptions[0].text).length'),36);
  assert.match(run('SCENE_REPLY_PAIR_RULE'),/最多 36 字/);
  assert.match(readFileSync('css/game.css','utf8'),/\.chat-opt-text\{[^}]*-webkit-line-clamp:3/);
});

test('当面问及传闻允许自然接话，但问句不是事情已证实的证据',()=>{
  const {run}=fixture();
  run(`sceneCtx.lines=[{who:'npc',text:'本宫听说，陛下授意你取章程，可有此事？'}];
    Game.renderSceneOpts([
      {text:'陛下授意我取章程，娘娘不必再问。',evidence:'陛下授意你取章程'},
      {text:'娘娘为何问起这份章程？',evidence:'陛下授意你取章程'}
    ]);`);
  assert.equal(run('sceneCtx.lastOptions.length'),1);
  assert.equal(run('sceneCtx.lastOptions[0].text'),'娘娘为何问起这份章程？');
});
