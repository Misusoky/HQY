import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('新手可从高亮的布局按钮看面板，收起后继续，宫务不再误导',()=>{
  const elements=new Map();
  const get=key=>{if(!elements.has(key))elements.set(key,{textContent:'',classList:{toggle(){},contains(){return true}}});return elements.get(key);};
  const timers=[];
  const c=vm.createContext({document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get,body:get('body')},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},
    setTimeout(fn,delay){timers.push({fn,delay});return timers.length},clearTimeout(){}});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  run(`Game._tutorialSteps=Game._tutorialPlan();
    Game._tutorialIndex=Game._tutorialSteps.findIndex(s=>s.title==='布局');
    Game._tutorialStage='open';Game._tutorialPosition=()=>{};UI.syncGlobalBar=()=>{};Game.renderTutorial();`);
  assert.equal(get('#guideTitle').textContent,'布局');
  assert.match(get('#guideText').textContent,/眼线：.*每三旬.*\n情报：.*去查.*\n把柄：.*发起布局/);
  assert.equal(run('Game._tutorialTarget'),'#hsIntrigue');
  const html=readFileSync('index.html','utf8');
  assert.match(html,/<button[^>]+id="hsIntrigue"[^>]+onclick="UI\.openSheet\('布局'\)"/);
  assert.match(html,/<button[^>]+class="sheet-close"[^>]+onclick="UI\.closeSheet\(\)"/);
  let allowed=true;
  const event=selector=>({target:{closest:sel=>sel===selector?get(sel):null},
    preventDefault(){allowed=false},stopPropagation(){}});
  const click=selector=>{c.e=event(selector);run('Game._tutorialCapture(e)');};
  click('#hsRest');assert.equal(allowed,false);
  allowed=true;click('#hsIntrigue');assert.equal(allowed,true);
  timers.find(t=>t.delay===90).fn();
  assert.equal(run('Game._tutorialTarget'),'#sheet .sheet-close');
  assert.equal(get('#guideText').textContent,'请点击返回');
  click('#sheet .sheet-close');
  timers.find(t=>t.delay===100).fn();
  assert.equal(get('#guideTitle').textContent,'才艺修习');
  const gong=run("Game._tutorialSteps.find(s=>s.title==='宫务').text");
  assert.match(gong,/眼线、情报和把柄请到住处的「布局」/);
});
