import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return {}}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const n of ['content','rules','family-origins','storage','model','ui','game'])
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

test('普通与和亲新开局：陪嫁 40 其余 20，只有一份好感',()=>{
  const run=fixture();
  for(const code of [
    "buildOpeningWorld({name:'沈明月',age:19,rank:'正五品贵人',family:'官家',attributes:{},skills:{}}).state",
    'buildHeqinOpening()'
  ]){
    run(`state=${code};ensureServants(state);ensureServants(state)`);
    const rows=JSON.parse(run('JSON.stringify(servantRows().map(({id,sv})=>({job:sv.job,role:sv.role,bond:servantAffinity(id),same:relNumOf(id)===servantAffinity(id),dowry:servantIsDowry(sv),extra:Object.hasOwn(sv,"loyalty")})))'));
    const personal=rows.filter(x=>x.job==='贴身');
    assert.equal(personal.length,2);
    assert.ok(personal.every(x=>x.role==='maid'&&x.bond===40&&x.dowry&&x.same&&!x.extra));
    assert.ok(rows.filter(x=>x.job!=='贴身').every(x=>x.bond===20&&!x.dowry&&x.same&&!x.extra));
    assert.ok(run('!!familySecretRoute()'));
  }
});

test('老档取较高值并只迁移一次，保留旧备注和真零，不误纳别宫宫人',()=>{
  const run=fixture();
  run('ensureServants(state);ensureServants(state)');
  assert.equal(run("relNumOf('晚晴')"),92);
  assert.equal(run("state.relationships.晚晴.note"),'旧交情');
  assert.equal(run("Object.hasOwn(state.relationships,'赵晚晴')"),false);
  assert.equal(run("relNumOf('素心')"),0);
  assert.equal(run("servantAffinity('小满')"),53);
  assert.equal(run("servantAffinity('高德全')"),20);
  assert.equal(run("state.servantIds.includes('宋嬷嬷')"),false);
  assert.equal(run("Object.hasOwn(servantOf('晚晴'),'loyalty')"),false);
  run("setServantAffinity('晚晴',8);state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.equal(run("relNumOf('晚晴')"),8);
});

test('补新人 20；贴身名额两席，交接不重置，概况和宫谱只显示好感',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantAssignJob('小满','贴身');Game.servantAssignJob('高德全','贴身');");
  assert.equal(run("servantJobCount('贴身')"),2);
  assert.equal(run("servantOf('小满').job"),'针线');
  assert.equal(run("servantOf('高德全').job"),'闲差');
  run("confirm=()=>false;Game.servantAssignJob('晚晴','闲差')");
  assert.equal(run("servantHasJob(servantOf('晚晴'),'贴身')"),true);
  run("confirm=()=>true;Game.servantAssignJob('晚晴','闲差');Game.servantAssignJob('小满','贴身');");
  assert.equal(run("relNumOf('晚晴')"),92);
  assert.equal(run("servantAffinity('小满')"),53);
  assert.equal(run("state.protagonist.maids[0]"),'素心');
  assert.match(run("UI.sheetServantDetail('小满')"),/>好感</);
  assert.doesNotMatch(run("UI.sheetServantDetail('小满')"),/>忠心</);
  assert.match(run("gongpuPane='宫人';UI.sheetRegistry()"),/好感[^]*离心/);
  assert.ok(run("servantQuotaSync().length>0"));
  assert.ok(run("state.servantIds.slice(4).every(id=>relNumOf(id)===20&&!Object.hasOwn(servantOf(id),'loyalty'))"));
});

test('赏罚和在场对话写入同一值，旧心气不和数值叠加，未到场不扣分',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantReward('晚晴',5)");
  assert.equal(run("relNumOf('晚晴')"),94);
  assert.equal(run("familySecretRoute()"),'晚晴');
  run("applyPatch({relationships:{晚晴:{value:96},小满:{value:1}},servantMood:{赵晚晴:'感激',晚晴:'感激',小满:'寒心'}},new Set(['晚晴']));");
  assert.equal(run("servantAffinity('晚晴')"),96);
  assert.equal(run("servantAffinity('小满')"),53);
  run("applyPatch({servantMood:{赵晚晴:'感激',晚晴:'感激'}},new Set(['晚晴']));");
  assert.equal(run("servantAffinity('晚晴')"),99);
  run("Game.servantReprimand('晚晴');const afterReprimand=servantAffinity('晚晴');applyPatch({'relationships.小满.value':0,'relationships.赵晚晴.value':-4},new Set(['晚晴']));");
  // 关系补丁沿用全局的单次十点上限，未到场者不受影响。
  assert.equal(run("servantSceneBrief('赵晚晴').affinity"),run('afterReprimand')-10);
  assert.equal(run("servantAffinity('小满')"),53);
  assert.equal(run("activePersonalMaids().filter(({id})=>servantEffectiveLoyalty(id)>=SERVANT_BOND.capable).length"),1);
});

test('旧合并档离心事故不复发，保留旧档已查实的事件',()=>{
  const run=fixture();
  run(`delete state.npcs.晚晴.servant.loyalty;
    state.npcs.晚晴.servant.dowry=true;
    state.relationships.赵晚晴.value=1;
    delete state.npcs.小满.servant.loyalty;
    state.npcs.小满.servant.warn='回话短了';
    state.relationships.小满={type:'好感',value:2};
    state.npcs.素心.servant.mole={who:'王贵妃',known:true};
    ensureServants(state);`);
  assert.equal(run("relNumOf('晚晴')"),70);
  assert.equal(run("relNumOf('小满')"),50);
  assert.equal(run("servantOf('小满').warn"),'');
  assert.equal(run("servantOf('素心').mole.known"),true);
  run("setServantAffinity('小满',9);ensureServants(state);");
  assert.equal(run("servantAffinity('小满')"),9);
});

test('离心严格在 10 以下；不受罚长期空闲也不会掉入离心',()=>{
  const run=fixture();
  run(`ensureServants(state);
    state.protagonist.silver=0;
    state.npcs.高德全.servant.job='闲差';
    state.npcs.素心.servant.mole={known:true};
    setServantAffinity('晚晴',10);
    setServantAffinity('小满',9);
    Math.random=()=>0.8;
    for(let i=0;i<60;i++){state.turn++;servantTick()}`);
  assert.equal(run("servantAffinity('高德全')"),15);
  assert.equal(run("servantTier(20)"),'安分');
  assert.equal(run("servantTier(40)"),'尽心');
  assert.notEqual(run("servantTier(10)"),'离心');
  assert.equal(run("servantTier(9)"),'离心');
  assert.equal(run("servantOf('晚晴').warn"),'');
  assert.ok(run("servantOf('小满').warn"));
  assert.match(run('UI.gongServantHtml()'),/离心 2/);
});

test('普通宫人对话收到草稿授权范围和反例，不把草稿当执行',()=>{
  const run=fixture();
  run(`sceneCtx={who:'晚晴',lines:[{who:'me',text:'先拟个单子给我过目'}]};`);
  const prompt=run("buildSceneSystem('晚晴')");
  assert.match(prompt,/逐件授权范围.*拟稿.*供主控过目/);
  assert.match(prompt,/未获另行授权不得发帖、送出、花钱或代主控应下/);
  assert.match(prompt,/暂停或收回就停止未办部分/);
  assert.ok(run("DUTY_SCOPE_RULES.includes(DUTY_AUTHORIZATION_RULE)"));
  assert.match(prompt,/"draftContacts":/);
  assert.match(prompt,/好感同时反映交情与当差时的信任/);
  assert.doesNotMatch(prompt,/好感管交情，忠心管当差|两项独立/);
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

test('皇后月份例保留材料种类，每样最多三份，高位不再每月囤数百份',()=>{
  const run=fixture();
  const all=JSON.parse(run(`JSON.stringify(MONTHLY_RANK_ALLOWANCE.map(([rank])=>{
    const rows=rollAllowanceMaterials(allowanceMaterialBudgetFor(rank));
    return {counts:rows.map(r=>r.count),kinds:[...new Set(rows.map(r=>CRAFT_MATERIALS[r.name].kind))]};
  }))`));
  assert.equal(all[0].counts.length,9);
  assert.ok(all[0].counts.reduce((a,b)=>a+b,0)<=24);
  for(const row of all){
    assert.ok(row.counts.every(n=>n>=1&&n<=3));
    assert.deepEqual([...row.kinds].sort(),['绣','药','香'].sort());
  }
});

test('禁足时补领按钮禁用、有原因且保留期限，解禁后按原规则补发一次',()=>{
  const run=fixture();
  run(`const now=xunSerial(state.time),name=Object.keys(CRAFT_MATERIALS)[0];
    state.allowance={month:allowanceMonthKey(),materials:[],food:[],shortfall:{name,expected:1,status:'pending',due:now+1,month:allowanceMonthKey()}};
    state.courtCrisis={effect:{kind:'charge',until:state.turn+2}};
    Game._place='palaceOffice';state.energy=100;
    ensureXunBook=()=>{};logXunAction=()=>{};UI.actResult=()=>{};`);
  const disabled=run('UI.sheetAllowanceRegister()');
  assert.match(disabled,/禁足期间不能去内务府核对/);
  assert.match(disabled,/截止。逾期失去这份材料/);
  assert.match(disabled,/onclick="Game\.checkAllowanceShortfall\(\)" disabled>/);
  run('Game.checkAllowanceShortfall()');
  assert.equal(run('state.energy'),100);
  assert.equal(run('state.allowance.shortfall.status'),'pending');
  run('delete state.courtCrisis.effect');
  assert.doesNotMatch(run('UI.sheetAllowanceRegister()'),/onclick="Game\.checkAllowanceShortfall\(\)" disabled>/);
  run('Game.checkAllowanceShortfall();Game.checkAllowanceShortfall();');
  assert.equal(run('state.energy'),95);
  assert.equal(run('state.allowance.shortfall.status'),'recovered');
  assert.equal(run('state.allowance.materials[0].count'),1);
});

test('清贫农家、八款特殊身世与自拟原稿不再自动有陪嫁，仍保留两名贴身宫女',()=>{
  const run=fixture();
  for(const key of ['surrender','convict','borrowed','minister','star','orphan','pact','witness','own']){
    run(`state=buildOpeningWorld({
      name:'岑清妍',adult:true,rank:'官女子',family:'官家',attributes:{},skills:{},
      familyBackstory:${key==='own'?JSON.stringify('我原是山野农户，家中只有老母。'):`FamilyOrigins.draft('${key}')`}
    }).state;ensureServants(state);const personal${key}=servantRows().filter(({sv})=>servantHasJob(sv,'贴身'));`);
    assert.equal(run(`personal${key}.length`),2);
    assert.equal(run(`personal${key}.every(({id,sv,n})=>sv.assignment==='palace'&&!servantIsDowry(sv)&&servantAffinity(id)===20&&meetCountOf(id)===0&&n.profile.depth==='初识')`),true);
    assert.equal(run(`personal${key}.every(({id})=>servantSceneBrief(id).relationshipOrigin.includes('宫中拨属'))`),true);
    assert.doesNotMatch(run(`buildSceneSystem(personal${key}[0].id)`),/从府中随你入宫的陪嫁侍女|入宫前已侍奉主控/);
  }
  run("state=buildOpeningWorld({name:'岑清妍',rank:'官女子',family:'平民：'+CR_FAMILIES[0].d,attributes:{},skills:{}}).state");
  assert.equal(run("servantRows().filter(({sv})=>servantHasJob(sv,'贴身')&&!servantIsDowry(sv)).length"),2);
});

test('特殊身世旧档修正固定来历；留住真实好感、会面次数、差事和旧实录，不重复扣历史',()=>{
  const run=fixture();
  run(`state=buildOpeningWorld({name:'岑清妍',adult:true,rank:'官女子',family:'官家',attributes:{},skills:{}}).state;
    state.protagonist.familyBackstory=FamilyOrigins.draft('star');
    delete state.servantMeta.originMode;
    const oldId=activePersonalMaids()[0].id, otherId=activePersonalMaids()[1].id;
    const oldPortrait=state.npcs[oldId].avatar;
    const oldPool=servantOf(oldId).poolId;
    setServantAffinity(oldId,57);
    state.npcMeets[oldId]=8;
    state.npcs[oldId].profile.biography.push({time:'今旬',text:'你托她去查了份例。',src:'亲见'});
    state.npcs[oldId].profile.recent.push('玩家问过采买事宜。');
    servantOf(oldId).lore=2;
    state=normalizeState(JSON.parse(JSON.stringify(state)));
    state=normalizeState(JSON.parse(JSON.stringify(state)));
  `);
  assert.equal(run("state.servantMeta.originMode"),'palace');
  assert.equal(run("servantIsDowry(servantOf(oldId))"),false);
  assert.equal(run("servantOf(oldId).origin===SERVANT_LIB.find(x=>x.id===oldPool).origin"),true);
  assert.equal(run("servantAffinity(oldId)"),57);
  assert.equal(run("meetCountOf(oldId)"),2);
  assert.equal(run("meetCountOf(otherId)"),0);
  assert.equal(run("state.npcs[otherId].profile.depth"),'初识');
  assert.equal(run("servantOf(oldId).lore"),2);
  assert.equal(run("state.npcs[oldId].avatar===oldPortrait"),true);
  assert.equal(run("servantHasJob(servantOf(oldId),'贴身')"),true);
  assert.equal(run("state.npcs[oldId].profile.biography.some(b=>b.text==='你托她去查了份例。')"),true);
  assert.equal(run("state.npcs[oldId].profile.recent.includes('玩家问过采买事宜。')"),true);
  assert.match(run("buildSceneSystem(oldId)"),/宫中拨属/);
  assert.doesNotMatch(run("buildSceneSystem(oldId)"),/从府中随你入宫的陪嫁侍女|入宫前已侍奉主控/);
});
