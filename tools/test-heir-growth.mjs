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
test('旧档沿用师承，未知往来不推断，跨岁开课且兄妹独立',()=>{
  const r=fixture();
  r(`child().teacher={kind:'scholar',subject:'study',name:'老翰林'};reload()`);
  assert.equal(r('child().growth'),undefined);
  assert.ok(!r('heirLeafReady(child())'));
  r('child().teacher=null;child().birthTurn=0;state.turn=71;Game.setHeirTeacher(0,"scholar");Game.heirVisit(0,"林贵人");Game.heirVisit(0)');
  assert.equal(r('child().teacher'),null);
  assert.doesNotMatch(r('child().growth.notes.at(-1).text'),/「/);
  r('state.turn++;Game.setHeirTeacher(0,"matron")');
  assert.equal(r('state.protagonist.silver'),300);
  r('Game.setHeirTeacher(0,"scholar")');
  assert.equal(r('state.protagonist.silver'),270);
  assert.equal(r('state.heirs[1].growth'),undefined);
  r('state.heirs[1].mother="别人";Game.setHeirTeacher(1,"coach");Game.heirVisit(1,"林贵人")');
  assert.equal(r('state.heirs[1].teacher'),undefined);
  assert.equal(r('state.heirs[1].growth'),undefined);
});
test('拒绝安排、模型回写、停止、更换、退场',()=>{
  const r=fixture();
  r(`confirm=()=>false;Game.heirVisit(0,'林贵人');applyPatch({'heirs.0.growth.visitor':'林贵人'})`);
  assert.equal(r('child().growth'),undefined);
  r('confirm=()=>true;prepare();Game.heirVisit(0,"杨贵人");Game.heirVisit(0)');
  assert.equal(r('child().growth.visits.length'),1);
  assert.ok(!r('heirLeafReady(child())'));
  r('Game.heirVisit(0,"");state.turn++;Game.heirVisit(0)');
  assert.equal(r('child().growth.visits[0].count'),2);
  r('state.npcs.林贵人.dead=true;Game.heirVisit(0,"林贵人")');
  assert.equal(r('child().growth.visitor'),'');
});
for(const [allow,trait,role,gain] of [[true,'倔强','visitor',2],[false,'倔强','alone',1],[false,'早慧','parent',2],[false,'沉静','teacher',3]]){
  test('叶谱 · '+role+'，读档后续做只落一次账',()=>{
    const r=fixture();
    r(`child().traits=['${trait}'];child().age=5;Game.trainHeir(0,'bond');prepare()`);
    assert.ok(!r('heirLeafReady(child())'));
    r('child().age=6;reload()');
    assert.ok(r('heirLeafReady(child())'));
    const before=r('child().学识');
    r(`Game.heirLeaf(0,${allow});Game.heirLeaf(0,${!allow});Game.heirLeaf(0);reload();state.turn++`);
    assert.equal(r('child().growth.leaf.role'),role);
    assert.equal(r('child().学识'),before);
    if(allow){
      r('state.npcs.林贵人.status="禁足";Game.heirLeaf(0)');
      assert.equal(r('child().growth.leaf.done'),undefined);
      r('state.npcs.林贵人.status=""');
    }
    r('Game.heirLeaf(0);reload();Game.heirLeaf(0);Game.heirLeaf(0,true)');
    assert.equal(r('child().学识'),before+gain);
    assert.equal(r('state.chronicle.filter(x=>x.text.includes("叶谱")).length'),2);
    assert.equal(r('child().mother===state.protagonist.name'),true);
  });
}
test('只在有效探望时演一次，幼儿只做动作，长大后按描叶次数回应',()=>{
  const r=fixture();
  r('child().age=1;Game.heirVisit(0,"林贵人")');
  assert.equal(r('scenes.length'),0);
  r('Game.heirVisit(0);Game.heirVisit(0);reload();Game.heirVisit(0)');
  assert.equal(r('scenes.length'),1);
  assert.equal(r('scenes[0].lines.map(l=>l.who).join("/")'),'林贵人/阿玉/林贵人');
  assert.ok(r('scenes[0].lines[1].act'));
  assert.equal(r('scenes[0].lines[1].text'),undefined);
  r('child().age=3;state.turn++;Game.heirVisit(0);state.turn++;Game.heirVisit(0)');
  assert.match(r('scenes[1].lines[1].text'),/我要这片/);
  assert.match(r('scenes[2].lines[1].text'),/再教我/);
  r('state.turn++;child().age=6;child().traits=["倔强"];Game.heirVisit(0)');
  assert.match(r('scenes[3].lines[1].text'),/自己来/);
  r('state.turn++;state.npcs.林贵人.dead=true;Game.heirVisit(0)');
  assert.equal(r('scenes.length'),4);
  assert.equal(r('child().growth.visits[0].count'),4);
});
test('旧档闻人令仪与陆令仪：自愿更名，保留身份、教养、礼仪及原文',()=>{
  const r=fixture();
  r(`state.world.surname='陆';state.protagonist.name='闻人令仪';
    Object.assign(child(),{id:'h-old',name:'陆令仪',mother:'闻人令仪',age:1,raisedBy:'闻人令仪',
      teacher:{kind:'scholar',name:'老翰林'},growth:{parentVisits:2,notes:[{turn:5,text:'旧事'}]}});
    state.npcs.陆令仪={name:'陆令仪',rank:'皇嗣',realName:'陆令仪',known:true};
    state.relationships.陆令仪={type:'亲子',value:87};
    state.chronicle=[{text:'陆令仪生于春日。'}];reload();
    state.pending.push({id:'heir-rites:h-old',t:'皇嗣陆令仪洗三与满月礼'});
    confirm=()=>false;renameHeirOnce(child())`);
  assert.equal(r('child().name'),'陆令仪');
  assert.ok(r('heirNameConflict(child())'));
  assert.ok(r('confirm=()=>true;renameHeirOnce(child())'));
  const name=r('child().name');
  assert.notEqual(name,'陆令仪');
  assert.ok(r('state.pending.some(x=>x.id==="heir-rites:h-old"&&x.t.includes(child().name))'));
  r('reload();reload()');
  assert.equal(r('child().name'),name);
  assert.equal(r('renameHeirOnce(child())'),false);
  assert.equal(r('state.npcs[child().name].realName'),name);
  assert.equal(r('state.relationships[child().name].value'),87);
  assert.equal(r('state.chronicle[0].text'),'陆令仪生于春日。');
  assert.equal(r('[child().id,child().mother,child().raisedBy,child().teacher.name,child().growth.notes[0].text,child().growth.parentVisits].join("/")'),'h-old/闻人令仪/闻人令仪/老翰林/旧事/2');
});
test('复姓、单字名、异姓兄妹及名池耗尽',()=>{
  const r=fixture();
  r(`state.world.surname='慕容';state.protagonist.name='闻人令仪';
    state.heirs=[{name:'陆怀玉',mother:'闻人令仪'},{name:'慕容怀玉',mother:'闻人令仪'}];
    WORLD_LIB.heirGiven=['令仪','怀玉','安'];`);
  assert.ok(r('heirNameConflict(child())'));
  assert.equal(r('heirNameParts({name:"欧阳安"}).given'),'安');
  assert.equal(r('newHeirName()'),'慕容安');
  r('state.heirs.push({name:"慕容安"},{name:"陆承景"})');
  assert.equal(r('newHeirName()'),'慕容承安');
  assert.equal(r('newHeirName()'),'慕容承安');
});
test('开局生成皇嗣不与主控或兄弟姐妹同名',()=>{
  const r=fixture();
  r(`WORLD_LIB.heirGiven=['令仪'];
    const pickDefault=wlPick;wlPick=pool=>pool.includes(0)&&pool.includes(3)&&pool.length===8?3:pickDefault(pool);
    state=buildOpeningWorld({name:'闻人令仪',rank:'答应',attributes:{外貌:72,才华:72,体质:72,忌惮:90},constitutionBase:72,skills:{棋:62}}).state`);
  assert.equal(r('state.heirs.length'),3);
  assert.ok(r('state.heirs.every(h=>h.依赖===0)'));
  assert.ok(r('state.heirs.every(h=>h.given!=="令仪"&&!heirNameConflict(h))'));
});

test('陪伴结果与本档实际依赖一致，封顶后不再收费',()=>{
  const r=fixture();
  r(`Math.random=()=>0.1; child().age=1; child().依赖=0;
     let reported; UI.actResult=(_,__,rows)=>reported=rows[0];Game.trainHeir(0,'bond')`);
  assert.equal(r('reported'),'依赖 +3（0 → 3）');
  assert.equal(r('child().依赖'),3);
  r("child().依赖=99;Game.trainHeir(0,'bond');Game.trainHeir(0,'bond')");
  assert.equal(r('reported'),'依赖 +1（99 → 100）');
  assert.equal(r('state.energy'),80);
});

test('NPC皇嗣出生时依赖从0开始',()=>{
 const r=fixture();
 r(`state.heirs=[];state.npcs.林贵人.lifeArc={pregnancy:{confirmed:true,due:state.turn}};
    npcLifeEligible=(id)=>id==='林贵人';paceElapsedSince=()=>20;
    newHeirName=()=> '陆新';giveAvatar=()=> '';npcLifeIssue=()=>{};npcLifeCredit=()=>{};
    npcLifePregnancyTick()`);
 assert.equal(r('state.heirs[0].依赖'),0);
 assert.equal(r('state.heirs[0].mother'),'林贵人');
});
