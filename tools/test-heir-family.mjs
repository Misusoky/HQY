import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';


function fixture(){
  const els=new Map(),get=id=>{if(!els.has(id))els.set(id,{innerHTML:'',textContent:'',focus(){},classList:{add(){},remove(){},contains(){return false}}});return els.get(id);};
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';
    vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  run(`
    state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
    state.turn=10;state.time={era:'隆兴',year:1,month:3,xun:'上旬'};state.energy=100;
    state.heirs=[];state.chronicle=[];state.pending=[];state.npcLife={news:[]};phase='FOCUS_SELECT';
    state.protagonist.silver=300;
    for(const id of ['林贵人','杨贵人'])state.npcs[id]={known:true,rank:'贵人',arc:'合成',name:id,realName:id+'甲'};
    state.heirs=['阿玉','阿宁'].map(name=>({name,age:6,gender:'皇女',mother:state.protagonist.name,traits:['懂事']}));
    confirm=()=>true;toast=()=>{};syncActionState=()=>{};UI.flashDeltas=UI.updateStatusbar=UI.renderSheet=UI.actResult=()=>{};
    UI.heirFamilyResult=()=>{};
    const scenes=[];UI.heirVisitScene=(name,lines)=>scenes.push({name,lines});
    const child=()=>state.heirs[0],reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    function prepare(){
      Game.setHeirTeacher(0,'scholar');
      Game.trainHeir(0,'study');
      Game.heirVisit(0,'林贵人');
      Game.heirVisit(0);Game.heirVisit(0);
      state.turn++;Game.heirVisit(0);
    }
  `);
  return run;
}
test('分龄，抱哄与游园独立记账，同旬重复不另扣',()=>{
  const r=fixture();
  r('child().age=0;child().依赖=20;Game.heirFamilyAction(0,"garden")');
  assert.equal(r('state.energy'),100);
  assert.deepEqual(Array.from(r('heirFamilyActList(child()).map(x=>x[0])')),['hold']);
  r('Game.heirFamilyAction(0,"hold");Game.heirFamilyAction(0,"hold");reload();Game.heirFamilyAction(0,"hold")');
  assert.equal(r('state.energy'),92);
  assert.ok(r('child().依赖>20'));
  assert.equal(r('child().growth.family.memories.length'),1);
  assert.equal(r('state.heirs[1].growth'),undefined);
  r('child().age=6;state.turn++;Game.heirFamilyAction(0,"garden")');
  assert.equal(r('state.energy'),77);
  assert.equal(r('child().growth.family.memories.at(-1).kind'),'garden');
});
test('禁足、御前限制、退场与寄养均不允许无权带走',()=>{
  const r=fixture();
  r('child().raisedBy="杨贵人";Game.heirFamilyAction(0,"garden");child().raisedBy=state.protagonist.name;child().dead=true;Game.heirFamilyAction(0,"play");delete child().dead');
  assert.equal(r('state.energy'),100);
  r('state.mainLine={fanScroll:{facts:{noPrivateVisit:child().name}}};Game.heirFamilyAction(0,"play")');
  assert.equal(r('state.energy'),100);
  r('delete state.mainLine;courtDetained=()=>true;Game.heirFamilyAction(0,"garden")');
  assert.equal(r('state.energy'),100);
});
test('不同性情影响同一行动，按实记住上回与主动请求',()=>{
  const r=fixture();
  r('child().traits=["倔强"];child().growth={family:{request:{turn:state.turn,kind:"play",text:"来找你"}}};Game.heirFamilyAction(0,"play")');
  assert.match(r('child().growth.family.memories[0].text'),/自己来/);
  assert.equal(r('child().growth.family.request.done'),true);
  r('state.turn++;Game.heirFamilyAction(0,"play")');
  assert.match(r('child().growth.family.memories.at(-1).text'),/还记得上回/);
  r('child().traits=["沉静"];state.turn++;Game.heirFamilyAction(0,"play")');
  assert.match(r('child().growth.family.memories.at(-1).text'),/画纸/);
});
test('主控子女主动邀约每旬最多一份，只在年龄与可相见条件满足时发生',()=>{
  const r=fixture();
  r('for(const h of state.heirs){h.age=6;h.依赖=90};const issued=[];npcLifeIssue=(...args)=>issued.push([state.turn,...args]);for(let i=0;i<80;i++){state.turn++;tickHeirFamily();tickHeirFamily()}');
  assert.ok(r('issued.length>1'));
  // Two invocations per turn must not create two requests.
  assert.equal(r('new Set(issued.map(x=>x[0])).size'),r('issued.length'));
});
test('聊天只在收到有效孩子台词后扣一次精力；失败不扣，重复操作不再加亲密',async()=>{
  const r=fixture();
  r(`globalThis.AbortController=class{constructor(){this.signal={aborted:false}}abort(){this.signal.aborted=true}};
    child().age=6;child().依赖=10;
    Game.openScene=(_,local)=>{phase='EVENT_CHOICE';sceneCtx={heirFamily:local.heirFamily,who:child().name,lines:[]}};Game.chatBusy=Game.bubble=Game.scrollChatEnd=()=>{};Game.renderSceneOpts=()=>{phase='EVENT_CHOICE'};saveActionProgress=()=>true;UI.closeSheet=()=>{};
    storyInk=()=>null;Game.startHeirTalk(0);callModel=async()=>{throw new Error('network')}`);
  await r('Game.sendHeirTalk("今天过得怎么样？")');
  assert.equal(r('state.energy'),100);
  assert.equal(r('child().growth'),undefined);
  r(`callModel=async()=>JSON.stringify({narrative:'',hasEvent:true,scene:{state:'ongoing',who:child().name,parts:[{type:'say',who:child().name,text:'我学会折一只小雀啦。'}]},statePatch:{'protagonist.silver':99999}})`);
  await r('Game.sendHeirTalk("今天过得怎么样？")');
  assert.equal(r('state.energy'),90);
  assert.equal(r('state.protagonist.silver'),300);
  const before=r('child().依赖');
  await r('Game.sendHeirTalk("今天过得怎么样？")');
  assert.equal(r('state.energy'),90);
  assert.equal(r('child().依赖'),before);
  assert.equal(r('child().growth.family.memories.length'),1);
  r('reload();phase="FOCUS_SELECT";sceneCtx=null;Game.heirFamilyAction(0,"talk")');
  assert.equal(r('sceneCtx'),null);
});

test('婴儿界面只显示实际开放的照看动作，不误报精力不足',()=>{
  const r=fixture();
  r('child().age=0;child().依赖=40');
  const html=r('UI.sheetHeirs(0)');
  assert.match(html,/抱哄/);assert.doesNotMatch(html,/精力不足/);assert.doesNotMatch(html,/聊天 精力/);
});
