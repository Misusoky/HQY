import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector(){return {}}},window:{addEventListener(){}},
    navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  run(`state={turn:33,time:{year:1,month:2,xun:'下旬'},protagonist:{name:'闻人令仪',rank:'正二品贵妃',attributes:{}},
    familyHouse:{sister:'闻人采女',people:[{name:'闻人怀远',role:'父亲',affection:42}]},world:{},npcs:{
      闻人采女:{name:'闻人采女',realName:'闻人清宁',rank:'正九品采女',known:true,profile:{traits:['谨慎','柔婉'],biography:[]}},
      谢美人:{name:'谢美人',rank:'正六品美人',known:true,profile:{traits:['爽直']}}
    },relationships:{闻人采女:{type:'好感',value:41}}};
    sceneCtx=null;Game.homeLocation=()=>'';UI.npcSkillsSection=()=>'';UI.npcTimelineHtml=()=>'';UI.mindSection=()=>'';UI.relBadge=()=>'';`);
  return run;
}
test('旧档保留性情与好感，不重抽；改位份后仍是同一位族妹',()=>{
  const run=fixture();
  run('initFamilyHouse(state)');
  assert.equal(run('state.familyHouse.sisterDrive'),'caution');
  assert.equal(run('state.relationships.闻人采女.value'),41);
  assert.equal(run('state.npcs.闻人采女.profile.traits.join()'),'谨慎,柔婉');
  assert.match(run("familySisterBrief('闻人清宁').drive"),/宫里的分寸/);
  run("state=JSON.parse(JSON.stringify(state));state.npcs.闻人采女.rank='正六品美人';state.npcs.闻人采女.lifeArc={rankChanged:true};initFamilyHouse(state)");
  assert.match(run("familySisterBrief(npcLifeName('闻人采女')).origin"),/家中举荐/);
  assert.match(run("UI.sheetNpcDetail('闻人采女')"),/主控的族妹/);
  assert.doesNotMatch(run("UI.sheetNpcDetail('谢美人')"),/族妹/);
});
test('开场存档摘要与后续气泡提示都带亲缘和自己的打算，不污染无关人物',()=>{
  const run=fixture();
  const pack=JSON.parse(run("JSON.stringify(compactState(state,'拜访闻人清宁').npcs)"));
  assert.equal(pack.闻人采女.familyKin.role,'主控的族妹');
  assert.equal(Object.hasOwn(pack.谢美人,'familyKin'),false);
  assert.equal(run("compactState(state,'拜访谢美人').npcs.闻人采女.familyRole"),'主控的族妹');
  assert.match(run("buildSystem('拜访闻人清宁','routine')"),/【族妹人设】/);
  assert.match(run("buildSceneSystem('闻人清宁')"),/【族妹人设】[\s\S]*不补儿时交情/);
  assert.doesNotMatch(run("buildSceneSystem('谢美人')"),/【族妹人设】/);
});
test('家书荐入的新族妹仍从采女与原好感起步，同时带入独立人设',()=>{
  const run=fixture();
  run(`delete state.familyHouse.sister;delete state.familyHouse.sisterDrive;
    delete state.npcs.闻人采女;delete state.relationships.闻人采女;
    chronicleAdd=()=>{};giveAvatar=()=>'';ensureNpcSkills=()=>{};
    admitFamilySister(state.familyHouse);`);
  assert.equal(run('state.relationships[state.familyHouse.sister].value'),30);
  assert.match(run('state.npcs[state.familyHouse.sister].rank'),/采女/);
  assert.match(run('familySisterBrief(state.familyHouse.sister).drive'),/宫里/);
  assert.ok(run('state.npcs[state.familyHouse.sister].profile.traits.length')>=2);
});
