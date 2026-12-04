import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map();
  const get=id=>{
    if(!els.has(id))els.set(id,{textContent:'',classList:{toggle(_cls,on){this.on=on}},style:{}});
    return els.get(id);
  };
  get('#tbEpithetStat').parentElement=get('.gb-stats');
  const ctx=vm.createContext({$:get,window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}},setTimeout(){},document:{querySelector:get,addEventListener(){}},console});
  for(const p of ['js/content.js','js/rules.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  return {ctx,get,run:code=>vm.runInContext(code,ctx)};
}

test('和亲旧档拆封号，已晋位存档恢复封号且不动当前位份',()=>{
  const {run}=fixture();
  assert.equal(run(`state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'正三品宁妃'},npcs:{}};
    normalizeProtagonistRank(state);normalizeProtagonistRank(state);
    [state.protagonist.rankEpithet,state.protagonist.rank,consortTitleOf(state.protagonist.name,state.protagonist.rank,state.protagonist.rankEpithet)].join('|')`),'宁|正三品妃|宁妃');
  assert.equal(run(`state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃'},npcs:{}};
    normalizeProtagonistRank(state);
    [state.protagonist.rankEpithet,state.protagonist.rank,sceneAddress('皇后').callMe].join('|')`),'宁|从二品贤妃|宁贤妃');
  assert.match(run('addressBrief(state)'),/封号「宁」.*当前正式称谓「宁贤妃」/);
});

test('晋升及降位都不接受模型夹带的封号，合称不混入位份',()=>{
  const {run}=fixture();
  const result=run(`
    state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'正三品宁妃'},turn:12,time:{},npcs:{},relationships:{}};
    normalizeProtagonistRank(state);
    statSnapshot=()=>({at:{}});relSnapshotNum=()=>({});disguiseActive=()=>null;
    rankLadder=()=>({canPush:true,windowSerial:10});promotionResult=()=>'贤妃';
    noteFamilyPromotion=()=>{};chronicleAdd=()=>{};toast=()=>{};removeCompletedPlotItems=()=>{};
    servantQuotaSync=()=>{};syncAvatarsToRanks=()=>{};longBuffAfterGains=()=>{};
    applyPatch({protagonist:{rank:'宁贤妃',rankEpithet:'假'},'protagonist.rankEpithet':''});
    const raised=state.protagonist.rank+'|'+sceneAddress('皇后').title;
    applyPatch({'protagonist.rank':'正三品妃'});
    raised+'|'+state.protagonist.rank+'|'+state.protagonist.rankEpithet;
  `);
  assert.equal(result,'从二品贤妃|宁贤妃|正三品妃|宁');
});

test('顶栏拆开封号与位份，无封号时不占位置',()=>{
  const {run,get}=fixture();
  run(`UI.syncGlobalBar=()=>{};UI.updateRoomDisplay=()=>{};fmtTime=()=> '七月下旬';
    state={openingRoute:{id:'heqin'},protagonist:{name:'闻人令仪',rank:'从二品贤妃'},npcs:{},energy:80};
    UI.updateHomebar();`);
  assert.equal(get('#tbEpithet').textContent,'宁');
  assert.equal(get('#tbRank').textContent,'贤妃');
  assert.equal(get('#tbEpithetStat').hidden,false);
  assert.equal(get('.gb-stats').classList.on,true);
  run(`state={protagonist:{name:'沈明月',rank:'正五品贵人'},npcs:{},energy:80};
    UI.updateHomebar()`);
  assert.equal(get('#tbEpithetStat').hidden,true);
  assert.equal(get('.gb-stats').classList.on,false);
  assert.equal(get('#tbRank').textContent,'贵人');
  assert.equal(run("sceneAddress('皇后').title"),'沈贵人');
  const html=readFileSync('index.html','utf8');
  assert.ok(html.indexOf('id="tbEpithetStat"')<html.indexOf('id="tbRank"'));
});

