import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const el=()=>({children:[],appendChild(n){this.children.push(n)},insertAdjacentHTML(){},style:{},classList:{add(){},remove(){},contains(){return false}}});
  const nodes=new Map();
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},createElement:el,addEventListener(){},querySelector(id){
    if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);
  }},window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem(){return null}},setTimeout(){},clearTimeout(){}});
  for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),ctx);
  const run=s=>vm.runInContext(s,ctx);
  run(`UI.markNode=s=>({text:s});avatarHtml=()=>'';
     state=normalizeState(buildHeqinOpening());
     const servantId=state.servantIds[0];const pref=npcTasteOf(state,servantId);
     const npcId=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
     const npcPref=npcTasteOf(state,npcId);
     sceneCtx={who:servantId,lines:[]};
     const sys=()=>$('#chatBody').children.filter(x=>x.className==='msg sys').map(x=>x.children[0].children[0].text);
  `);
  return run;
}
test('从开局给所有在册人物生成盖住的三项偏好，旧档补生且不传给通用模型或匹配错名字',()=>{
  const run=fixture();
  assert.ok(run("Object.keys(state.npcs).every(id=>Object.keys(npcTasteOf(state,id).values).length===3&&knownNpcTastes(state,id).length===0)"));
  assert.equal(run("Object.hasOwn(compactState(state),'npcTastes')"),false);
  assert.equal(run("npcTasteOf(state,'假名字')"),null);
  assert.equal(run("npcTasteOf(state,'陛下')===npcTasteOf(state,state.world.emperor.name)"),true);
  assert.match(run("UI.sheetNpcDetail(npcId)"),/喜好[^]*尚未得知。/);
  assert.match(run("UI.sheetServantDetail(servantId)"),/喜好[^]*尚未得知。/);
  run(`const oldSave=JSON.parse(JSON.stringify(state));delete oldSave.npcTastes;
       const before=JSON.stringify(normalizeState(oldSave).npcTastes);delete oldSave.npcTastes;
       const after=JSON.stringify(normalizeState(oldSave).npcTastes);`);
  assert.equal(run('before===after'),true);
});
test('真实本人台词才解锁，并紧跟气泡提示；独立喜好栏只显示已学项，读档不丢',()=>{
  const run=fixture();
  run(`const food=pref.values.food;
    Game.bubble('me','','我最喜欢'+food+'。');
    Game.bubble('quote',servantId,'我最喜欢'+food+'。');
    Game.bubble('narr','','她最喜欢'+food+'。');
    Game.bubble('npc',servantId,'',[{act:'奴婢最喜欢'+food+'。'}]);
    for(const t of ['她最喜欢'+food+'。','奴婢不喜欢'+food+'。','奴婢看您喜欢'+food+'。','奴婢听说她喜欢'+food+'。','奴婢最喜欢'+food+'？','她曾说「我最喜欢'+food+'」。','这碗尝着不错。','奴婢偏说「我喜欢'+food+'」哄她。']){
      Game.bubble('npc',servantId,t);
    }`);
  assert.equal(run('sys().length'),0);
  assert.equal(run('knownNpcTastes(state,servantId).length'),0);
  run(`Game.bubble('npc',servantId,'',[{text:'娘娘，奴婢一向偏爱「'+food+'」。'}]);
    Game.bubble('npc',servantId,'奴婢喜欢'+food+'。');`);
  assert.equal(run('sys().length'),1);
  assert.match(run('sys()[0]'),/^已得知.+的喜好：/);
  assert.equal(run('sys()[0].endsWith(food)'),true);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.food)"),true);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.color)"),false);
  assert.equal(run("UI.npcTastesHtml(servantId).includes(pref.values.style)"),false);
  assert.equal(run("knownNpcTastes(normalizeState(JSON.parse(JSON.stringify(state))),servantId)[0].value===food"),true);
  assert.equal(run("knownNpcTastes(state,npcId).length"),0);
});
test('主动打听只给本人相关项，礼物相合时区别已知与碰巧；无关话题不送隐藏偏好',()=>{
  const run=fixture();
  assert.equal(run("npcTasteSceneCue(state,npcId,'那封家书已经送了吗？')"),'');
  assert.match(run("npcTasteSceneCue(state,npcId,'姐姐平日喜欢什么颜色？')"),/颜色：.+主控尚未得知/);
  assert.doesNotMatch(run("npcTasteSceneCue(state,npcId,'姐姐平日喜欢什么颜色？')"),/食物：|风格：/);
  assert.match(run("npcTasteSceneCue(state,npcId,'您喜欢什么样的画风？')"),/风格：/);
  run("const dish={name:'梨花小点',cook:true,tasteTags:[npcPref.values.food]};");
  assert.match(run("npcTasteSceneCue(state,npcId,'（递出点心）',dish)"),/正合口味.+不得说主控早知道/);
  assert.equal(run('knownNpcTastes(state,npcId).length'),0);
  run("learnNpcTastes(state,npcId,['本宫喜欢'+npcPref.values.food+'。'])");
  assert.match(run("npcTasteSceneCue(state,npcId,'（将点心赠她）',dish)"),/主控已得知.+认出主控记得这口/);
});

test('旧存档保留已解锁喜好，新风格和手作标签共用二字词',()=>{
  const run=fixture();
  run(`state.npcTastes[npcId]={values:{food:'桂花糕',color:'月白',style:'清雅简素'},discovered:['food','style']};
    npcTasteOf(state,npcId)`);
  assert.equal(run("knownNpcTastes(state,npcId).map(x=>x.value).join('/')"),'甜口/素净');
  assert.equal(run("NPC_TASTE_POOLS.style.every(s=>s.length===2&&CRAFT_SYSTEM.includes(s))"),true);
});

test('自然说法也会当场解锁：口味同义、倒装与当前问题的省主语答复',()=>{
  const run=fixture();
  run(`pref.values={food:'清淡',color:'月白',style:'素净'};
    Game.bubble('npc',servantId,'她一向喜欢素净。');
    Game.bubble('npc',servantId,'奴婢听说主子爱吃清淡些。');
    Game.bubble('npc',servantId,'我最喜欢胭脂红。');
    Game.bubble('npc',servantId,'这碗清淡，尝着不错。');
    Game.bubble('npc',servantId,'最爱素净的。');`);
  assert.equal(run('sys().length'),0);
  run(`Game.bubble('npc',servantId,'奴婢平日吃得淡些。');
    Game.bubble('npc',servantId,'月白，奴婢穿着更顺眼。');
    sceneCtx.lines.push({who:'me',text:'你喜欢什么风格？'});
    Game.bubble('npc',servantId,'偏爱素净些的。');
    Game.bubble('npc',servantId,'奴婢喜欢素净。');`);
  assert.equal(run("knownNpcTastes(state,servantId).map(x=>x.value).join('/')"),'清淡/月白/素净');
  assert.equal(run('sys().length'),3);
  assert.match(run('UI.npcTastesHtml(servantId)'),/清淡[\s\S]*月白[\s\S]*素净/);
});
