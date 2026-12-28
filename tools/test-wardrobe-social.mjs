import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function fixture(){
  const elements=new Map(), get=k=>{
    if(!elements.has(k))elements.set(k,{innerHTML:'',textContent:'',dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},appendChild(){},setAttribute(){},style:{}});
    return elements.get(k);
  };
  const ctx=vm.createContext({document:{documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[],addEventListener(){}},window:{addEventListener(){}},location:{search:''},navigator:{},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['content','rules','storage','wardrobe','model','ui','game']){
    const name='js/'+file+'.js';
    vm.runInContext(readFileSync(name,'utf8'),ctx,{filename:name});
  }
  run(`
    state={turn:4,time:{year:1,month:5,xun:'上旬'},world:{emperor:{name:'周明'}},protagonist:{name:'谢明珠',rank:'贵人',attributes:{}},
      npcs:{冯常在:{name:'冯常在',realName:'冯兰',rank:'常在',known:true},陆美人:{name:'陆美人',rank:'美人',known:true},
        迎春:{name:'迎春',rank:'宫女',known:true}},
      relationships:{冯常在:{type:'好感',value:40},陆美人:{type:'好感',value:20}},
      dressLayers:{top:'wardrobe-001',skirt:'jiangxiu-skirt'},npcTastes:{冯常在:{values:{food:'茶香',color:'石榴红',style:'华贵'},discovered:[]}},
      inventory:[],xunBook:{turn:4,snap:{},actions:[]}};
    const bubbles=[];let saves=0;
    persistCurrent=()=>{saves++;return true};callModel=()=>{throw Error('衣着反应不应该调用模型')};
    Game.bubbleNode=(side,name,text,segs)=>{bubbles.push({side,name,text});return {}};
    Game.setChatSpeaker=()=>{};UI.flashDeltas=()=>{};
    const open=mark=>{sceneCtx={who:'冯常在',lines:[],cast:[],wardrobeSocial:mark};};
    const visit=(met=true)=>open({kind:'visit',who:'冯常在',turn:state.turn,met});
    const speech=(name,text,evidence)=>Game.bubble('npc',name,text,undefined,evidence);
  `);
  return {run,flush:()=>new Promise(setImmediate)};
}
test('上下装任一件的颜色或风格命中；整套不会借用未穿的上下装',()=>{
  const {run}=fixture();
  assert.equal(run("Wardrobe.visitLook(state,npcTasteOf(state,'冯兰').values).part"),'skirt');
  assert.equal(run("Wardrobe.visitLook(state,{style:'华贵'}).part"),'top');
  assert.equal(run("state.dressLayers.full='wardrobe-018';Wardrobe.visitLook(state,{color:'石榴红',style:'素净'})"),null);
});
test('本人亲口招呼时主动提衣着：同一场两项都中也只加 1，重进同旬仍不加',async()=>{
  const {run,flush}=fixture();
  run("visit();speech('冯常在','快进来坐。');speech('冯常在','喝盏茶吧。')");
  await flush();
  assert.equal(run("relNumOf('冯常在')"),41);
  assert.equal(run("bubbles.filter(x=>x.side==='sys'&&x.text.includes('好感 +1')).length"),1);
  assert.match(run("sceneCtx.lines.at(-1).text"),/绛红/);
  assert.equal(run("knownNpcTastes(state,'冯兰').map(x=>x.value).join()"),'石榴红');
  assert.equal(run("saves"),1);
  run("visit();speech('冯常在','又来了。')");
  await flush();
  assert.equal(run("relNumOf('冯常在')"),41);
});
test('闭门、宫人代答、转述和不合喜好都没有效果',async()=>{
  const {run,flush}=fixture();
  run("visit(false);speech('迎春','我家小主不便见客。');speech('冯常在','请回吧。');speech('冯常在','引文',[])");
  await flush();
  assert.equal(run("relNumOf('冯常在')"),40);
  run("visit();state.dressLayers.full='wardrobe-003';speech('冯常在','进来坐。')");
  await flush();
  assert.equal(run("relNumOf('冯常在')"),40);
  assert.equal(run('saves'),0);
});
test('回包尚未落到当前场景时读档，旧档衣着奖励不串到新档',async()=>{
  const {run,flush}=fixture();
  run("visit();speech('冯常在','来坐。');state={...state};sceneCtx=null");
  await flush();
  assert.equal(run("relNumOf('冯常在')"),40);
});
test('大宴与七夕宴穿衣建议不同；只给席上开口的妃嫔一份好感，不给宫人或没见到的人',async()=>{
  const {run,flush}=fixture();
  assert.equal(run("Wardrobe.feastLook(state,{id:'yuandan'}).fits"),true);
  assert.equal(run("Wardrobe.feastLook(state,{id:'qixi'}).fits"),false);
  assert.equal(run("state.dressLayers.full='wardrobe-021';Wardrobe.feastLook(state,{id:'qixi'}).fits"),true);
  run("open({kind:'feast',fest:'qixi',turn:state.turn});speech('迎春','请入座。');speech('陆美人','这边还有个空位。');speech('冯常在','坐下看灯吧。')");
  await flush();
  assert.equal(run("relNumOf('陆美人')"),21);
  assert.equal(run("relNumOf('冯常在')"),40);
  assert.equal(run("bubbles.filter(x=>x.side==='sys'&&x.text.includes('赴宴衣着')).length"),1);
});

test('合宜衣着的忌惮在散席结算，不在入席提前加，读档换衣也不会多领',()=>{
  const {run}=fixture();
  run(`state.dressLayers={top:'haitang',skirt:'brocade'};state.protagonist.attributes['忌惮']=20;
    recalcFactionPower=()=>{};UI.updateStatusbar=()=>{};toast=()=>{};UI.renderSheet=()=>{};syncActionState=()=>{};
    feastJob=()=>null;phase='FOCUS_SELECT';sceneCtx=null;
    Game.recordFestivalAttendance(festivalOf(state.time));`);
  assert.equal(run("state.protagonist.attributes['忌惮']"),21);
  assert.match(run("UI.gongFestivalHtml(festivalOf(state.time))"),/散席结算/);
  run("state=JSON.parse(JSON.stringify(state));state.dressLayers={top:'wardrobe-031'};Game.finishAttendedFeast(xunSerial(state.time));");
  assert.equal(run("state.protagonist.attributes['忌惮']"),22);
  assert.doesNotMatch(run("UI.gongFestivalHtml(festivalOf(state.time))"),/散席结算/);
  run("Game.finishAttendedFeast(xunSerial(state.time));Game.settleFestivalAttire();");
  assert.equal(run("state.protagonist.attributes['忌惮']"),22);
});

test('衣着不合和未赴宴不扣忌惮，换成合宜也不能补领；上限 100',()=>{
  const {run}=fixture();
  run(`recalcFactionPower=()=>{};UI.updateStatusbar=()=>{};toast=()=>{};feastJob=()=>null;
    state.protagonist.attributes['忌惮']=20;state.dressLayers={top:'wardrobe-031'};`);
  assert.equal(run("Game.settleFestivalAttire()"),0);
  run("Game.recordFestivalAttendance(festivalOf(state.time));state.dressLayers={top:'haitang'};");
  assert.equal(run("Game.settleFestivalAttire()"),0);
  assert.equal(run("state.protagonist.attributes['忌惮']"),21);
  run("delete state.lastFestSerial;state.protagonist.attributes['忌惮']=99;Game.recordFestivalAttendance(festivalOf(state.time));");
  assert.equal(run("Game.settleFestivalAttire()"),0);
  assert.equal(run("state.protagonist.attributes['忌惮']"),100);
  assert.equal(run("!!state.wardrobeFeastAttire"),false);
});

test('本人说样式端正合眼缘时，未知喜好即时入档，不用先问，满好感也能知道',async()=>{
  const {run,flush}=fixture();
  run(`state.npcTastes['冯常在'].values={food:'茶香',color:'月白',style:'端正'};
    state.dressLayers={skirt:'wardrobe-029'};relSetNum('冯常在',100);visit();
    speech('冯常在','这大热天的，过来可是有什么事？')`);
  await flush();
  assert.match(run("sceneCtx.lines.at(-1)?.text"),/样式端正，很合我眼缘/);
  assert.equal(run("knownNpcTastes(state,'冯兰').map(x=>x.value).join()"),'端正');
  assert.match(run("UI.npcTastesHtml('冯常在')"),/风格.*端正/);
  assert.equal(run("bubbles.filter(x=>x.text==='已得知冯常在喜欢端正（风格）').length"),1);
  assert.equal(run("relNumOf('冯常在')"),100);
  run(`state=JSON.parse(JSON.stringify(state));state.turn++;visit();speech('冯常在','来坐吧。')`);
  await flush();
  assert.equal(run("knownNpcTastes(state,'冯兰').map(x=>x.value).join()"),'端正');
  assert.match(run("UI.npcTastesHtml('冯常在')"),/风格.*端正/);
  assert.equal(run("bubbles.filter(x=>x.text==='已得知冯常在喜欢端正（风格）').length"),1);
});
