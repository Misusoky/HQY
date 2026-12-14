import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({window:{addEventListener(){}},navigator:{},location:{search:''},
    localStorage:{getItem(){return null}},setTimeout(){},document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){return null}}});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['content','rules','storage','model','ui','game'])run(readFileSync('js/'+file+'.js','utf8'));
  run(`const originalPick=wlPick;let chosen,draws=0;
    wlPick=pool=>pool===WORLD_LIB.emperorTraits?(draws++,chosen):originalPick(pool);`);
  return run;
}

test('七份新增帝设均可手选和随机，和亲入档后剧情用主控名，读档不重抽',()=>{
  const run=fixture();
  assert.equal(run('new Set(EMP_PRESETS.map(p=>p.name)).size'),10);
  for(let i=0;i<7;i++){
    run(`chosen=COURT_PERSONAS[${i}];draws=0`);
    assert.ok(run('EMP_PRESETS.includes(chosen)&&WORLD_LIB.emperorTraits.includes(chosen)&&chosen.text.length<=1000'));
    run('state=normalizeState(JSON.parse(JSON.stringify(buildHeqinOpening())))');
    assert.ok(run("state.world.emperor.persona===chosen.text&&state.world.emperor.traits===''"));
    assert.equal(run("compactState(state,'').world.emperor.persona"),run("chosen.text.replaceAll('<player>','闻人令仪')"));
    assert.equal(run('draws'),1);
  }
});

test('手写帝设不叠加随机性情，留空仍可抽到原有短性情',()=>{
  const run=fixture();
  run("chosen=WORLD_LIB.emperorTraits.find(t=>typeof t==='string');state=normalizeState(buildHeqinOpening(defaultCourtTable(),'私下问<player>的意见'))");
  assert.equal(run('draws'),0);
  assert.equal(run('emperorPersonaText(state)'),'私下问闻人令仪的意见');
  run('state=normalizeState(buildHeqinOpening())');
  assert.ok(run('state.world.emperor.traits===chosen&&!state.world.emperor.persona'));
  assert.equal(run('draws'),1);
});
