import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return {}}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=c=>vm.runInContext(c,ctx);
  run(`state={turn:8,time:{era:'绍兴',year:1,month:5,xun:'上旬'},protagonist:{name:'闻人令仪',rank:'妃',silver:100,attributes:{}},world:{},npcs:{
      晚晴:{name:'晚晴',realName:'赵晚晴',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:92}},
      素心:{name:'素心',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:0}},
      小满:{name:'小满',rank:'宫女',servant:{role:'maid',job:'针线',loyalty:53}},
      高德全:{name:'高德全',rank:'太监',servant:{role:'eunuch',job:'传话'}},
      宋嬷嬷:{name:'宋嬷嬷',rank:'嬷嬷'}
    },servantIds:['晚晴','素心','小满','高德全'],
    relationships:{赵晚晴:{type:'好感',value:68,note:'旧交情'}}};
    const notices=[];toast=t=>notices.push(t);phase='FOCUS_SELECT';syncActionState=()=>{};
    UI.updateStatusbar=()=>{};UI.renderSheet=()=>{};UI.flashDeltas=()=>{};
  `);
  return run;
}

test('普通与和亲新开局：陪嫁忠心 70，其余 50，另存好感',()=>{
  const run=fixture();
  for(const code of [
    "buildOpeningWorld({name:'沈明月',age:19,rank:'正五品贵人',family:'官家',attributes:{},skills:{}}).state",
    'buildHeqinOpening()'
  ]){
    run(`state=${code};ensureServants(state)`);
    const rows=JSON.parse(run('JSON.stringify(servantRows().map(({id,sv})=>({job:sv.job,role:sv.role,bond:servantLoyalty(id),dowry:servantIsDowry(sv),extra:Object.hasOwn(sv,"loyalty")})))'));
    const personal=rows.filter(x=>x.job==='贴身');
    assert.equal(personal.length,2);
    assert.ok(personal.every(x=>x.role==='maid'&&x.bond===70&&x.dowry&&x.extra));
    assert.ok(rows.filter(x=>x.job!=='贴身').every(x=>x.bond===50&&!x.dowry&&x.extra));
    assert.ok(run('!!familySecretRoute()'));
  }
});

test('老档分别保留好感与实有忠心，包括零值，不误纳别宫嬷嬷',()=>{
  const run=fixture();
  run('ensureServants(state);ensureServants(state)');
  assert.equal(run("relNumOf('晚晴')"),68);
  assert.equal(run("state.relationships.晚晴.note"),'旧交情');
  assert.equal(run("Object.hasOwn(state.relationships,'赵晚晴')"),false);
  assert.equal(run("relNumOf('素心')"),null);
  assert.equal(run("servantLoyalty('素心')"),0);
  assert.equal(run("servantLoyalty('小满')"),53);
  assert.equal(run("servantLoyalty('高德全')"),50);
  assert.equal(run("state.servantIds.includes('宋嬷嬷')"),false);
  assert.equal(run("servantLoyalty('晚晴')"),92);
});

test('贴身名额只有两席、只能侍女；交接不重置好感，详情分列好感和忠心',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantAssignJob('小满','贴身');Game.servantAssignJob('高德全','贴身');");
  assert.equal(run("servantJobCount('贴身')"),2);
  assert.equal(run("servantOf('小满').job"),'针线');
  assert.equal(run("servantOf('高德全').job"),'传话');
  run("Game.servantAssignJob('晚晴','闲差');Game.servantAssignJob('小满','贴身');");
  assert.equal(run("relNumOf('晚晴')"),68);
  assert.equal(run("servantLoyalty('小满')"),53);
  assert.equal(run("state.protagonist.maids[0]"),'素心');
  assert.match(run("UI.sheetServantDetail('小满')"),/>忠心<[^]*>好感</);
});

test('赏罚与好感分别入账；在场心气更新忠心，不在场不改',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantReward('晚晴',5)");
  assert.equal(run("relNumOf('晚晴')"),68);
  assert.equal(run("servantLoyalty('晚晴')"),94);
  assert.equal(run("familySecretRoute()"),'晚晴');
  run("applyPatch({relationships:{晚晴:{value:72}},servantMood:{赵晚晴:'感激',晚晴:'感激',小满:'寒心'}},new Set(['晚晴']));");
  assert.equal(run("relNumOf('晚晴')"),72);
  assert.equal(run("servantLoyalty('晚晴')"),97);
  assert.equal(run("servantLoyalty('小满')"),53);
  run("Game.servantReprimand('晚晴');applyPatch({'relationships.晚晴.value':-4},new Set(['晚晴']));");
  assert.equal(run("servantSceneBrief('赵晚晴').loyalty"),93);
  assert.equal(run("servantSceneBrief('赵晚晴').affinity"),0);
  assert.equal(run("servantJobPower('贴身')"),1);
});

test('合并版旧档：低好感不再判背主；默认忠心补一次且保留已有内鬼事件',()=>{
  const run=fixture();
  run(`delete state.npcs.晚晴.servant.loyalty;
    state.npcs.晚晴.servant.dowry=true;
    state.relationships.赵晚晴.value=1;
    delete state.npcs.小满.servant.loyalty;
    state.npcs.小满.servant.warn='回话短了';
    state.relationships.小满={type:'好感',value:2};
    state.npcs.素心.servant.mole={who:'王贵妃',known:true};
    ensureServants(state);`);
  assert.equal(run("relNumOf('晚晴')"),1);
  assert.equal(run("servantLoyalty('晚晴')"),70);
  assert.equal(run("relNumOf('小满')"),2);
  assert.equal(run("servantLoyalty('小满')"),50);
  assert.equal(run("servantOf('小满').warn"),'');
  assert.equal(run("servantOf('素心').mole.known"),true);
  run("setServantLoyalty('小满',39);ensureServants(state);");
  assert.equal(run("servantLoyalty('小满')"),39);
});

test('没有受罚的宫人不会因长期闲置跌进离心；好感原样不动',()=>{
  const run=fixture();
  run(`ensureServants(state);
     state.npcs.高德全.servant.job='闲差';
     state.relationships.高德全={type:'好感',value:5};
     Math.random=()=>0.8;
     for(let i=0;i<60;i++){state.turn++;servantTick()}`);
  assert.equal(run("servantLoyalty('高德全')"),45);
  assert.equal(run("relNumOf('高德全')"),5);
  assert.equal(run("servantTier(servantLoyalty('高德全'))"),'安分');
});

test('普通宫人对话收到草稿授权范围和反例，不把草稿当执行',()=>{
  const run=fixture();
  run(`sceneCtx={who:'晚晴',lines:[{who:'me',text:'先拟个单子给我过目'}]};`);
  const prompt=run("buildSceneSystem('晚晴')");
  assert.match(prompt,/已答就用，能做先做/);
  assert.match(prompt,/只请素日走动过的，冷清也无妨/);
  assert.match(prompt,/不再问请到哪一品，更不先发请帖/);
  assert.match(prompt,/先送哪封/);
  assert.match(prompt,/"draftContacts":/);
  assert.doesNotMatch(prompt,/忠心即好感/);
});

test('只清旧合并版的成批未证实收买，已查实内鬼和孤立个案保留',()=>{
  const run=fixture();
  run(`for(const [id,n] of Object.entries(state.npcs)){
    if(!n.servant)continue;
    n.servant.loyalty=50;
    n.servant.warn=id+'近来与别宫的人走得近，问起来只说不上来。';
    n.servant.mole={who:'王贵妃',known:id==='素心'};
    state.relationships[id]={value:5};
  }
  state.servantMeta={insider:'晚晴'};ensureServants(state);`);
  assert.equal(run("servantOf('晚晴').mole"),null);
  assert.equal(run("servantOf('晚晴').warn"),'');
  assert.equal(run("state.servantMeta.insider"),'');
  assert.equal(run("servantOf('素心').mole.known"),true);
  run(`state.npcs.小满.servant.mole={who:'李妃',known:false};ensureServants(state)`);
  assert.equal(run("servantOf('小满').mole.who"),'李妃');
});

test('本宫嬷嬷能通过宫人问话入场，自称老奴',()=>{
  const run=fixture();
  run(`state.energy=100;ensureServants(state);
    state.npcs.高德全.servant.role='matron';
    ensureXunBook=()=>{};logXunAction=()=>{};UI.closeSheet=()=>{};
    var opened;Game.openScene=(p)=>{opened=p};Game.maidTalk('高德全');`);
  assert.match(run('opened.scene.line'),/老奴/);
  assert.equal(run('opened.scene.who'),'高德全');
});

test('月俸在品级和称号入口一致，领取首次按新数额，不重发已领月份',()=>{
  const run=fixture();
  assert.deepEqual(JSON.parse(run('JSON.stringify(MONTHLY_RANK_ALLOWANCE.map(x=>monthlySalaryFor(x[0])))')),
    [125,105,90,76,65,56,48,42,36,32,28,25,22,20,18,16,14,12]);
  assert.equal(run("allowanceSilverFor('宁贤妃')"),76);
  assert.equal(run("allowanceSilverFor('官女子')"),12);
  assert.equal(run("allowanceMaterialBudgetFor('官女子')"),6);
  run(`state.protagonist.rank='官女子';state.schemes=[];state.energy=100;
    ensureXunBook=()=>{};logXunAction=()=>{};UI.updateHomebar=()=>{};
    document.querySelector=()=>({classList:{contains:()=>false}});
    Game.claimResult=()=>{};rollAllowanceShortfall=()=>null;
    Game.claimAllowance();Game.claimAllowance();`);
  assert.equal(run('state.protagonist.silver'),112);
  assert.equal(run('state.allowance.silver'),12);
});
