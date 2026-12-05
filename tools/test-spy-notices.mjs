import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  const get=k=>{
    if(!nodes.has(k)){
      const el={innerHTML:'',textContent:'',focus(){},classList:{on:false,contains(){return this.on},add(){this.on=true},remove(){this.on=false}}};
      nodes.set(k,el);
    }
    return nodes.get(k);
  };
  const ctx=vm.createContext({document:{addEventListener(){},querySelector:get,querySelectorAll(){return []},documentElement:{dataset:{}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=c=>vm.runInContext(c,ctx);
  run(`state={turn:8,time:{era:'绍兴',year:1,month:5,xun:'上旬'},protagonist:{rank:'妃',silver:100},
    pending:[],npcs:{王贵妃:{rank:'贵妃',name:'王贵妃',realName:'王玉',spy:{since:6,active:true,risk:6}}},
    relationships:{王玉:{type:'好感',value:3}},npcLife:{news:[]}};
    syncActionState=()=>{};UI.markHtml=s=>s;UI.updateStatusbar=()=>{};flushQuestQueue=()=>false;Game.seekPromotion=()=>{};
    function ready(turn){state.turn=turn;state.npcLife={turn,staged:turn,resolved:turn,news:state.npcLife.news};phase='FOCUS_SELECT';}
  `);
  return {get,run};
}

test('已有眼线每满三旬即使暗账或 API 缺回报也带回新把柄；弹窗只读一次，待办可布局',()=>{
  const {run,get}=fixture();
  run('ready(8);Game._endXunOpening()');
  assert.equal(run('state.pending.length'),0);
  run('ready(9);Game._endXunOpening()');
  assert.equal(run('state.pending.length'),1);
  assert.equal(get('#palaceNewsTitle').textContent,'眼线密报');
  assert.match(get('#palaceNewsBody').innerHTML,/带回把柄.*王贵妃/);
  const fact=run('state.pending[0].spyLeverage.fact');
  assert.ok(fact.length>10);
  assert.match(run('UI.sheetPendingDetail(pendingKey(state.pending[0]))'),/布局/);
  run('Game.closePalaceNews();Game._endXunOpening()');
  assert.equal(get('#palaceNewsModal').classList.contains('on'),false);
  assert.equal(run('state.npcLife.news.length'),0);
  assert.doesNotMatch(run("JSON.stringify(state.npcs.王贵妃.activityByXun)"),/宫中公报/);
  run('ready(12);Game._endXunOpening()');
  assert.equal(run('state.pending.length'),2);
  assert.notEqual(run('state.pending[1].spyLeverage.fact'),fact);
});

test('有同旬亲见的原始把柄就直接用，不再另外编一条',()=>{
  const {run}=fixture();
  run(`ready(9);state.npcs.王贵妃.lifeArc={observedTurn:9,observed:'王贵妃托内侍替心腹求情。'};Game._endXunOpening();`);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('state.pending[0].spyLeverage.fact'),'王贵妃托内侍替心腹求情。');
  assert.equal(run('state.npcs.王贵妃.spy.privateLeadCount'),undefined);
});

test('败露扣到被盯本人的现有关系键，跨零也扣一次；密报不会变成公报',()=>{
  const {run,get}=fixture();
  run('ready(9);Math.random=()=>0;tickNpcSpies();tickNpcSpies();Game._endXunOpening();');
  assert.equal(run('state.npcs.王贵妃.spy.active'),false);
  assert.equal(run('state.relationships.王玉.value'),-5);
  assert.equal(run('Object.hasOwn(state.relationships,"王贵妃")'),false);
  assert.equal(run('state.pending.length'),0);
  assert.match(get('#palaceNewsBody').innerHTML,/眼线败露.*王贵妃.*好感 −8/);
  run('Game.closePalaceNews();tickNpcSpies();Game._endXunOpening();');
  assert.equal(run('state.relationships.王玉.value'),-5);
  assert.equal(run('state.npcLife.news.length'),0);
  assert.equal(run('state.npcs.王贵妃.activityByXun'),undefined);
});
