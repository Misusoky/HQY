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
  const ctx=vm.createContext({$:get,window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}},setTimeout(){},document:{documentElement:{dataset:{}},querySelector:get,addEventListener(){}},console});
  for(const p of ['js/content.js','js/rules.js','js/storage.js','js/ui.js','js/game.js'])
    vm.runInContext(readFileSync(p,'utf8'),ctx,{filename:p});
  return {ctx,get,run:code=>vm.runInContext(code,ctx)};
}

test('检查重名、保留位号、非法人数和预留主控后的席位',()=>{
  const {run}=fixture();
  for(const value of ["{names:['采女','采女'],cap:1}","{names:['皇帝'],cap:1}","{names:['嫔'],cap:1}","{names:['云'],cap:1.2}","{names:['云'],cap:-1}"]){
    assert.throws(()=>run(`validateCourtTable({...defaultCourtTable(),正九品:${value}})`));
  }
  run("const table=defaultCourtTable();for(const t of Object.keys(WL_LOW_RANKS))table[RANK_GRADE[t]].cap=0;table.正七品.cap=5");
  assert.throws(()=>run("openingSeats(table,'常在')"),/至少/);
  assert.throws(()=>run("openingSeats(table,'采女')"),/初封/);
  assert.equal(run("openingSeats(table,'官女子').low.length"),5);
});

test('同阶共额，主控与未识 NPC 都占位，年选托底，读档保留称谓及命途门槛',()=>{
  const {run}=fixture();
  run(`const table=defaultCourtTable();
    for(const t of Object.keys(WL_LOW_RANKS))table[RANK_GRADE[t]].cap=0;
    table.正七品={names:['月华','星华','云华'],cap:6};
    crRollAttrs();state=buildOpeningWorld({name:'李初雪',rank:'常在（正七品）',attributes:cr.attrs,skills:{}},table).state;
    table.正七品.cap=0;`);
  assert.equal(run("courtCount(state,'正七品')"),6);
  assert.equal(run("Object.values(state.npcs).filter(n=>rankTitleOf(n.rank)).length"),8);
  assert.equal(run("mlRankNow(state)"),5);
  assert.equal(run("sceneAddress('皇帝').title"),'李月华');
  assert.equal(run("state.time.year++;rankTitleOf(annualConsortIntake().rank)"),'官女子');
  assert.equal(run("readSave(JSON.parse(JSON.stringify({format:'hqy-court-1',courtSave:{state}}))).state.courtTable.正七品.cap"),6);
  assert.throws(()=>run("state.courtTable.正七品.cap=5;readSave({state})"),/超出/);
  assert.equal(run("readSave({protagonist:{rank:'常在'}},true).state.courtTable"),undefined);
});

test('晋位满额不能越资，降位跳过满阶，和亲沿用宁号',()=>{
  const {run}=fixture();
  run(`state={turn:1,time:{year:1,month:3,xun:'下旬'},courtTable:defaultCourtTable(),protagonist:{rank:'贵人',attributes:{忌惮:99}},npcs:{甲:{rank:'嫔'}},relationships:{}};
    state.courtTable.从四品={names:['丽仪','云仪'],cap:1};`);
  assert.equal(run("rankLadder(state).full"),true);
  assert.equal(run("promotionResult(rankLadder(state))"),'');
  assert.equal(run("courtLower(state,'贵嫔')"),'贵人');
  assert.equal(run("state.npcs.甲.dead=true;promotionResult(rankLadder(state))"),'嫔');
  assert.equal(run("const t=defaultCourtTable();t.正三品.names=['夫人'];state=buildHeqinOpening(t);sceneAddress('皇帝').title"),'宁夫人');
});
