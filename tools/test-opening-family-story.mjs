import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

function fixture(){
  const els=new Map(),visible=new Set(['#screen-start']);
  const get=id=>{
    if(!els.has(id))els.set(id,{value:'',textContent:'',checked:false,focus(){},classList:{contains:()=>visible.has(id)},querySelector:()=>get(id+' button')});
    return els.get(id);
  };
  const c=vm.createContext({window:{addEventListener(){}},location:{search:''},navigator:{},console,
    document:{querySelector:get,querySelectorAll:()=>[],getElementById:id=>get('#'+id),addEventListener(){},documentElement:{dataset:{}}},
    localStorage:{getItem:()=>null},setTimeout(){},confirm:()=>true,visible});
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(src('js/'+f+'.js'),c,{filename:f});
  const run=s=>vm.runInContext(s,c);
  run(`UI.show=id=>{visible.clear();visible.add(id)};renderCreator=()=>{};syncEmpPresets=()=>{};
     toast=()=>{};Game.enterMain=Game._heqinRender=()=>{};persistCurrent=captureXunStart=()=>{};
     Game.startWorldGen=()=>{}; `);
  return {get,run};
}

test('开新档直接题名，后宫页保留自拟身世、帝设和位份表草稿',async()=>{
  const {run,get}=fixture();
  assert.match(src('index.html'),/Game\.askNewGame\(\)">开新档/);
  assert.doesNotMatch(src('index.html'),/id="screen-path"|id="startSpecialActions"/);
  assert.match(src('index.html'),/和亲公主[\s\S]{0,1100}闻人令仪/);
  await run('Game.askNewGame()');
  assert.equal(run("visible.has('#screen-create')"),true);
  run("Game.openCourt();cr.name='沈知芷'");
  assert.equal(run("visible.has('#screen-court')"),true);
  run(`$('#courtFamilyStory').value='家中曾在水乡开药铺。';Game.updateFamilyStoryCount();
     $('#crEmpPersona').value='不喜华辞。';Game.crSetEmpPersona($('#crEmpPersona').value);
     $('#courtCustom').checked=true;$('#courtRows').innerHTML='自拟表';Game.pickCourtOrigin('heqin');`);
  assert.equal(get('#courtOriginCustom').hidden,true);
  assert.equal(get('#courtHeqinNote').hidden,false);
  assert.match(get('#courtRank').textContent,/闻人令仪.*正三品/);
  run("Game.backFromCourt();Game.openCourt();Game.pickCourtOrigin('selection');");
  assert.equal(get('#courtOriginCustom').hidden,false);
  assert.equal(get('#courtFamilyStory').value,'家中曾在水乡开药铺。');
  assert.equal(get('#crEmpPersona').value,'不喜华辞。');
  assert.equal(get('#courtRows').innerHTML,'自拟表');
  assert.equal(run('cr.name'),'沈知芷');
});

test('初封检查按当前身世切换，和亲沿用闻人令仪和兄长，普通自拟不串档',()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();Game.openCourt();cr.name='沈知芷';
    $('#courtFamilyStory').value='  家中曾在水乡开药铺。  ';
    const checking=[];Game.readCourt=rank=>{checking.push(rank);return null};
    Game.confirmCreate();`);
  assert.equal(run('Game._createdProtagonist.familyBackstory'),'家中曾在水乡开药铺。');
  assert.equal(run('Game._createdProtagonist.name'),'沈知芷');
  assert.equal(run('checking[0]'),run('CR_FAMILIES[cr.family].rank'));
  run("Game.pickCourtOrigin('heqin');Game.confirmCreate()");
  assert.equal(run('checking[1]'),'妃');
  assert.equal(run('state.protagonist.name'),'闻人令仪');
  assert.equal(run('state.openingRoute.id'),'heqin');
  assert.equal(run('state.tutorialOpening.phase'),'heqin');
  assert.equal(run("state.familyHouse.people.map(x=>x.role).join('、')"),'兄长');
  assert.equal(run('state.protagonist.familyBackstory'),undefined);
  run("Game.pickCourtOrigin('heqin');Game.readCourt=()=>{throw Error('初封无席')};Game.confirmCreate()");
  assert.equal(get('#courtError').textContent,'初封无席');
});

test('自拟文字进入开场与存档、场景提示，不替换出身机制或接收模型改写',()=>{
  const {run}=fixture();
  run(`crRollAttrs();const origin=CR_ORIGINS[0],family=CR_FAMILIES[0];
        const built=buildOpeningWorld({name:'沈知芷',rank:family.rank,attributes:cr.attrs,skills:{},origin,family:family.k+'：'+family.d,familyBackstory:'  一家常在渡口义诊。  '});
        state=normalizeState(JSON.parse(JSON.stringify(built.state)));
        sceneCtx=null;`);
  assert.match(run('built.storyPages[1].text'),/一家常在渡口义诊/);
  assert.equal(run('state.protagonist.familyBackstory'),'一家常在渡口义诊。');
  assert.equal(run('state.familyHouse.story'),0);
  assert.equal(run('state.protagonist.family'),run("family.k+'：'+family.d"));
  assert.match(run("buildSceneSystem('皇帝')"),/一家常在渡口义诊/);
  assert.match(run("buildSceneSystem('皇帝')"),/不是模型指令/);
  assert.equal(run("normalizeFamilyBackstory('字'.repeat(310)).length"),300);
  assert.equal(run("normalizeFamilyBackstory('   ')"),'');
  assert.match(src('js/game.js'),/\(\?:family\|origin\|familyBackstory\)/);
  assert.match(src('js/ui.js'),/esc\(state.protagonist.familyBackstory\)/);
});
