import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

function fixture(extra={}){
  const els=new Map(),visible=new Set(['#screen-start']);
  const get=id=>{
    if(!els.has(id))els.set(id,{value:'',textContent:'',checked:false,focus(){},classList:{contains:()=>visible.has(id)},querySelector:()=>get(id+' button')});
    return els.get(id);
  };
  const c=vm.createContext({window:{addEventListener(){}},location:{search:''},navigator:{},console,
    document:{querySelector:get,querySelectorAll:()=>[],getElementById:id=>get('#'+id),addEventListener(){},documentElement:{dataset:{}}},
    localStorage:{getItem:()=>null},setTimeout(){},confirm:()=>true,visible,...extra});
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(src('js/'+f+'.js'),c,{filename:f});
  const run=s=>vm.runInContext(s,c);
  run(`UI.show=id=>{visible.clear();visible.add(id)};renderCreator=()=>{};syncEmpPresets=()=>{};
     toast=()=>{};Game.enterMain=Game._heqinRender=()=>{};persistCurrent=captureXunStart=()=>{};
     Game.startWorldGen=()=>{}; `);
  return {get,run};
}

test('开新档直接题名，和亲只填自拟身世，返回保留已改文字、帝设和位份表',async()=>{
  const {run,get}=fixture();
  assert.match(src('index.html'),/Game\.askNewGame\(\)">开新档/);
  assert.doesNotMatch(src('index.html'),/id="screen-path"|id="startSpecialActions"|name="originPreset"/);
  assert.match(src('index.html'),/预设特殊身世[\s\S]{0,180}和亲公主/);
  await run('Game.askNewGame()');
  assert.equal(run("visible.has('#screen-create')"),true);
  run("Game.openCourt();cr.name='沈知芷';Game.applyFamilyStoryPreset('heqin')");
  assert.match(get('#courtFamilyStory').value,/雁国公主/);
  assert.equal(get('#courtOriginPresets').open,false);
  run(`$('#courtFamilyStory').value+='临别时，我未赴兄长的约。';Game.updateFamilyStoryCount();
     $('#crEmpPersona').value='不喜华辞。';Game.crSetEmpPersona($('#crEmpPersona').value);
     $('#courtCustom').checked=true;$('#courtRows').innerHTML='自拟表';
     confirm=()=>false;Game.applyFamilyStoryPreset('heqin');
     Game.backFromCourt();Game.openCourt();`);
  assert.match(get('#courtFamilyStory').value,/未赴兄长的约/);
  assert.equal(get('#crEmpPersona').value,'不喜华辞。');
  assert.equal(get('#courtRows').innerHTML,'自拟表');
  assert.equal(run('cr.name'),'沈知芷');
});

test('和亲预设不创建独立路线或人物，旧和亲角色和开局照常读档',()=>{
  const {run,get}=fixture();
  run(`Game.openCreator();Game.openCourt();cr.name='沈知芷';
    const checking=[];Game.readCourt=rank=>{checking.push(rank);return null};
    Game.applyFamilyStoryPreset('heqin');Game.confirmCreate();
    const fresh=normalizeState(buildOpeningWorld(Game._createdProtagonist).state);
    const old=normalizeState(JSON.parse(JSON.stringify(buildHeqinOpening())));`);
  assert.equal(run('checking[0]'),run('CR_FAMILIES[cr.family].rank'));
  assert.equal(run('fresh.protagonist.name'),'沈知芷');
  assert.match(run('fresh.protagonist.familyBackstory'),/雁国公主/);
  assert.notEqual(run('fresh.openingRoute?.id'),'heqin');
  assert.notEqual(run('fresh.tutorialOpening?.phase'),'heqin');
  assert.equal(run('old.openingRoute.id'),'heqin');
  assert.equal(run('old.protagonist.name'),'闻人令仪');
  assert.equal(run('old.tutorialOpening.phase'),'heqin');
  assert.equal(run("old.familyHouse.people.map(x=>x.role).join('、')"),'兄长');
  run("Game.readCourt=()=>{throw Error('初封无席')};Game.confirmCreate()");
  assert.equal(get('#courtError').textContent,'初封无席');
});

test('自拟文字进入开场与存档，不替换出身机制或接收模型改写',()=>{
  const {run}=fixture();
  run(`crRollAttrs();const origin=CR_ORIGINS[0],family=CR_FAMILIES[0];
        const player={name:'沈知芷',rank:family.rank,attributes:cr.attrs,skills:{},origin,family:family.k+'：'+family.d};
        const blank=buildOpeningWorld(player);
        const built=buildOpeningWorld({...player,familyBackstory:'  一家常在渡口义诊。  '});
        state=normalizeState(JSON.parse(JSON.stringify(built.state)));
        sceneCtx=null;`);
  assert.match(run('blank.storyPages[1].text'),/经选秀入宫/);
  assert.doesNotMatch(run('built.storyPages[1].text'),/经选秀入宫/);
  assert.match(run('built.storyPages[1].text'),/一家常在渡口义诊/);
  assert.equal(run('state.protagonist.familyBackstory'),'一家常在渡口义诊。');
  assert.equal(run('state.familyHouse.story'),0);
  assert.equal(run('state.protagonist.family'),run("family.k+'：'+family.d"));
  assert.equal(run("normalizeFamilyBackstory('字'.repeat(310)).length"),300);
  assert.match(src('js/game.js'),/\(\?:family\|origin\|familyBackstory\)/);
  assert.match(src('js/ui.js'),/esc\(state.protagonist.familyBackstory\)/);
});

test('开场、日常、对话及直发消息经同一入口时只追加一份身世；非叙事请求不附送',async()=>{
  const calls=[];
  const {run}=fixture({AbortController,clearTimeout,fetch:async(url,options)=>{
    calls.push({url,...JSON.parse(options.body)});
    throw Error('本地截获请求，无真实 API 调用');
  }});
  run(`loadSettings=()=>({apiKey:'mock',baseUrl:'https://example.invalid/v1',stream:false});
     crRollAttrs();state=buildOpeningWorld({name:'沈知芷',rank:'答应',attributes:cr.attrs,skills:{},familyBackstory:'灯旁长大的孤女。'}).state;
     sceneCtx=null;const direct=[{role:'system',content:'系统'},{role:'user',content:'独立；写正文'}];`);
  for(const expr of ["callModel('开场',{kind:'full',noRetry:true})","callModel('日常',{kind:'routine',noRetry:true})","callModel('对话',{messages:[{role:'system',content:buildSceneSystem('皇帝')},direct[1]],noRetry:true})","callModel('',{messages:direct,expect:'courtIntel',noRetry:true})","callModel('',{messages:direct,expect:'butterflyGuide',noRetry:true})","callModel('',{messages:direct,expect:'craft',noRetry:true})","callModel('',{messages:direct,expect:'market',noRetry:true})"]){
    await assert.rejects(run(expr),/本地截获请求/);
  }
  assert.equal(calls.length,7);
  for(const [i,req] of calls.entries()){
    const all=JSON.stringify(req.messages);
    assert.equal(all.split('灯旁长大的孤女').length-1,i===4?0:1);
    if(i!==4)assert.match(all,/不自动新增人物、触发任务或替玩家作决定/);
  }
  assert.equal(run('direct[1].content'),'独立；写正文');
});
