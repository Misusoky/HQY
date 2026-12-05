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

test('普通与和亲新开局：两位陪嫁贴身从好感 70 开始，其余从 50 开始',()=>{
  const run=fixture();
  for(const code of [
    "buildOpeningWorld({name:'沈明月',age:19,rank:'正五品贵人',family:'官家',attributes:{},skills:{}}).state",
    'buildHeqinOpening()'
  ]){
    run(`state=${code};ensureServants(state)`);
    const rows=JSON.parse(run('JSON.stringify(servantRows().map(({id,sv})=>({job:sv.job,role:sv.role,bond:servantBond(id),dowry:servantIsDowry(sv),extra:Object.hasOwn(sv,"loyalty")})))'));
    const personal=rows.filter(x=>x.job==='贴身');
    assert.equal(personal.length,2);
    assert.ok(personal.every(x=>x.role==='maid'&&x.bond===70&&x.dowry&&!x.extra));
    assert.ok(rows.filter(x=>x.job!=='贴身').every(x=>x.bond===50&&!x.dowry&&!x.extra));
    assert.ok(run('!!familySecretRoute()'));
  }
});

test('老档以已有好感优先，无好感则沿用旧忠心（包括 0），不会把别宫嬷嬷拉进来',()=>{
  const run=fixture();
  run('ensureServants(state);ensureServants(state)');
  assert.equal(run("relNumOf('晚晴')"),68);
  assert.equal(run("state.relationships.晚晴.note"),'旧交情');
  assert.equal(run("Object.hasOwn(state.relationships,'赵晚晴')"),false);
  assert.equal(run("relNumOf('素心')"),0);
  assert.equal(run("relNumOf('小满')"),53);
  assert.equal(run("relNumOf('高德全')"),50);
  assert.equal(run("state.servantIds.includes('宋嬷嬷')"),false);
  assert.equal(run('servantRows().some(({sv})=>Object.hasOwn(sv,"loyalty"))'),false);
});

test('贴身名额只有两席、只能侍女；交接不重置好感，详情只显示一项数字',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantAssignJob('小满','贴身');Game.servantAssignJob('高德全','贴身');");
  assert.equal(run("servantJobCount('贴身')"),2);
  assert.equal(run("servantOf('小满').job"),'针线');
  assert.equal(run("servantOf('高德全').job"),'传话');
  run("Game.servantAssignJob('晚晴','闲差');Game.servantAssignJob('小满','贴身');");
  assert.equal(run("relNumOf('晚晴')"),68);
  assert.equal(run("relNumOf('小满')"),53);
  assert.equal(run("state.protagonist.maids[0]"),'素心');
  assert.equal(run("UI.sheetServantDetail('小满').match(/好感（忠心）/g).length"),1);
});

test('赏罚和对话只用同一好感；已有关系回写不叠加心气，同值驱动差事判定',()=>{
  const run=fixture();
  run("ensureServants(state);Game.servantReward('晚晴',5);");
  assert.equal(run("relNumOf('晚晴')"),70);
  assert.equal(run("familySecretRoute()"),'晚晴');
  run("applyPatch({relationships:{晚晴:{value:72}},servantMood:{赵晚晴:'感激'}},new Set(['晚晴']));");
  assert.equal(run("relNumOf('晚晴')"),72);
  run("applyPatch({servantMood:{晚晴:'感激'}},new Set(['晚晴']));");
  assert.equal(run("relNumOf('晚晴')"),75);
  run("Game.servantReprimand('晚晴');");
  assert.equal(run("relNumOf('晚晴')"),71);
  assert.equal(run("servantSceneBrief('赵晚晴').loyalty"),71);
  run("applyPatch({'relationships.晚晴.value':-4},new Set(['晚晴']));");
  assert.equal(run("relNumOf('晚晴')"),0);
  assert.equal(run("servantJobPower('贴身')"),0);
});
