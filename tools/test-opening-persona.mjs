import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const ctx=vm.createContext({window:{addEventListener(){}},navigator:{},location:{search:''},
    localStorage:{getItem(){return null}},setTimeout(){},document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){return null}}});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['content','family-origins','rules','storage','model','ui','game'])run(readFileSync('js/'+file+'.js','utf8'));
  run(`const originalPick=wlPick;let chosen,draws=0;
    wlPick=pool=>pool===WORLD_LIB.emperorTraits?(draws++,chosen):originalPick(pool);`);
  return run;
}

test('七份原长档案留在随机池，新增八份帝设仅作可选预设不冲淡随机比例',()=>{
  const run=fixture();
  assert.equal(run('new Set(EMP_PRESETS.map(p=>p.name)).size'),18);
  assert.equal(run('COURT_PERSONAS.length'),7);
  for(const extra of ['借命君','厌香君','算账君','戏台君','怕黑君','钝刀君','厌食君','留白君']){
    assert.equal(run(`EMP_PRESETS.some(p=>p.name==='${extra}')`),true,extra);
    assert.equal(run(`COURT_PERSONAS.some(p=>p.name==='${extra}')`),false,extra);
  }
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

test('十六份随机身世都是未婚秀女可用的六栏档案，和亲身份不混入普通随机',()=>{
  const run=fixture();
  const presets=JSON.parse(run('JSON.stringify(FAMILY_ORIGIN_PRESETS)'));
  assert.equal(new Set(presets).size,16);
  for(const draft of presets){
    assert.deepEqual(draft.split('\n').map(x=>x.split('：')[0]),['门第','身世','身份','家中','性情','入宫']);
    assert.ok(draft.split('\n').every(x=>x.split('：')[1]?.trim()));
    assert.doesNotMatch(draft.split('\n')[4],/擅针线|擅琴|会骑马|工小楷|识常用药材|懂调养|听得懂乡音|擅算用度|会画花鸟/);
    assert.match(draft.split('\n')[5],/^入宫：未婚，按例参选。.+$/);
    assert.doesNotMatch(draft,/婆母|夫家|守寡|不拘旧婚|我早年|和亲/);
    assert.ok(draft.length<=300);
  }
  assert.match(run('HEQIN_FAMILY_PRESET'),/^身份：雁国公主，未曾出嫁。[\s\S]*不参加普通采选[\s\S]*婚事与寻兄如何抉择，尚未可知。$/);
});
test('十八份帝设写人格、特质、处事、待人、私下相处、忌讳，不把初见和感情走向写死',()=>{
  const run=fixture();
  const presets=JSON.parse(run('JSON.stringify(EMP_PRESETS)'));
  assert.equal(new Set(presets.map(x=>x.text)).size,18);
  for(const {name,text} of presets){
    assert.deepEqual(text.split('\n').map(x=>x.split('：')[0]),['人格','特质','处事','待人','私下相处','忌讳']);
    assert.ok(text.split('\n').every(x=>x.split('：')[1]?.trim()));
    // 百工君写的是对陌生人的习惯，不是已经与玩家见过一面。
    const manner='待人：初见少寒暄，发现长处便热络。';
    if(name==='百工君')assert.ok(text.split('\n')[3].startsWith(manner));
    assert.doesNotMatch(name==='百工君'?text.replace(manner,''):text,/<player>|主控|初见|入宫那日/);
  }
});
