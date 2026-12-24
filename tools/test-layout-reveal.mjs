import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),get=k=>{if(!els.has(k))els.set(k,{innerHTML:'',style:{},classList:{add(){},remove(){}}});return els.get(k)};
  const cx=vm.createContext({navigator:{},AbortController,setTimeout(){},clearTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'file:'},document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get},localStorage:{getItem(){return null}},$:get,UI:{updateStatusbar(){},isEmperorId:()=>false},console,notes:[]});
  const run=s=>vm.runInContext(s,cx);
  for(const f of ['js/content.js','js/rules.js','js/storage.js','js/game.js'])vm.runInContext(readFileSync(f,'utf8'),cx,{filename:f});
  run(`state={turn:6,time:{year:1,month:4,xun:'上旬'},protagonist:{name:'闻人令仪',rankEpithet:'宁'},npcs:{王贵妃:{name:'王贵妃',known:true,spy:{active:true,since:4}}},schemes:[],plots:[],pending:[]};
    Game.bubble=(_k,_n,text)=>notes.push(text);chronicleAdd=t=>notes.push(t);logXunAction=()=>{};
    syncActionState=()=>{};var deductions=[];globalThis.applyIntrigueFearLoss=(_s,id,n)=>{deductions.push([id,n]);return n};
  `);
  return {run,get};
}
const fact='眼线亲见王贵妃私下递话，托宋嬷嬷替她妹妹留任。';
const goal='让王贵妃撤回对晚晴的指控';
// Fixtures here exercise old saves that already held a leverage card.
function seedOldLeverage(run){
  run(`state.turn=7;state.spyLeverages=[{id:'old-lead',t:'王贵妃旧事',createdTurn:7,
    spyLeverage:{npc:'王贵妃',fact:${JSON.stringify(fact)},goal:''}}];`);
}
function revealFixture({model=true,saved=true}={}){
 const {run,get}=fixture();seedOldLeverage(run);
 run(readFileSync('js/model.js','utf8'));
 const dialog=get('#layoutResultDialog'),listeners=new Set();
 Object.assign(dialog,{dataset:{},isConnected:true,open:false,
   addEventListener:(type,f)=>{if(type==='close')listeners.add(f)},
   removeEventListener:(type,f)=>{if(type==='close')listeners.delete(f)},
   close:()=>{dialog.open=false;for(const f of [...listeners]){listeners.delete(f);f()}}
 });
 run(`var item=spyLeverageRows()[0];phase='FOCUS_SELECT';npcLifeEligible=()=>true;
   globalThis.loadSettings=()=>({apiKey:${JSON.stringify(model?'mock':'')}});
   courtDetained=()=>false;disguiseActive=()=>false;
   UI.closeSheet=()=>{};UI.updateStatusbar=()=>notes.push('statusbar');
   UI.openNativePopup=d=>{d.open=true;notes.push({popup:[$('#layoutResultTitle').textContent,$('#layoutResultStory').textContent,$('#layoutResultEffect').textContent]})};
   UI.closeNativePopup=d=>d.close();
   saveActionProgress=()=>{notes.push('saved');return ${saved}};
   globalThis.callModel=(request,opts)=>{notes.push({request,lane:opts.modelLane});return new Promise((resolve,reject)=>{globalThis.resolveScene=resolve;globalThis.rejectScene=reject})};`);
 const begin=()=>run("Game.settleLeverageNow(pendingKey(item),{id:'custom',text:'让她撤回对晚晴的指控'})");
 const result=()=>JSON.parse(run('JSON.stringify(state.layoutResults[0])'));
 const openings=()=>JSON.parse(run('JSON.stringify(notes.filter(n=>n.popup).map(n=>n.popup))'));
 return {run,get,dialog,begin,result,openings};
}

test('等铺排时只开一次遮罩、不露胜负；模型返回后完整结果同刻出现',async()=>{
 const f=revealFixture();f.get('#layoutResultStory').textContent='旧结果';
 f.get('#layoutResultEffect').textContent='旧数值';
 const done=f.begin(),local=f.result();
 assert.equal(f.run('spyLeverageRows().length'),0);
 assert.equal(f.run('state.layoutResults.length'),1);
 assert.match(f.run('JSON.stringify(notes)'),/saved.*"lane":"story"/);
 assert.deepEqual(f.openings(),[['正在铺排','','']]);
 assert.equal(f.get('#layoutResultStory').hidden,true);
 assert.equal(f.get('#layoutResultEffect').hidden,true);
 assert.equal(f.get('#layoutResultDone').hidden,true);
 f.run('Game.finishLayoutResult()');
 assert.equal(f.run('Game._layoutJob.controller.signal.aborted'),false);
 assert.equal(f.run("notes.includes('statusbar')"),false);
 const won=local.status==='success';
 const paragraphs={opening:'殿中茶还热着，你把王贵妃托宋嬷嬷替她妹妹留任一节缓缓说了。',
   exchange:'「妹妹的事归妹妹，怎的牵扯起晚晴了？」她挑起眉梢。你只问：「私下递话，究竟合不合规矩？」',
   turn:won?'她若再拿规矩压晚晴，便得先把自己递话的缘故交代清楚。她端着茶，半晌没沾唇。':'她把两桩事拆开，追问晚晴那日到底做了什么。你只能重提她妹妹，话已失了先机。',
   ending:won?'王贵妃终于点头，撤回了对晚晴的指控。':'她始终不肯撤回对晚晴的指控。'};
 const reply=Object.values(paragraphs).join('\n');
 f.run('resolveScene('+JSON.stringify(JSON.stringify({status:local.status,target:local.name,purpose:'story',...paragraphs})) +')');
 await done;
 assert.equal(f.get('#layoutResultTitle').textContent,local.title);
 assert.equal(f.get('#layoutResultStory').textContent,reply);
 assert.equal(f.get('#layoutResultEffect').textContent,local.effect);
 assert.equal(f.get('#layoutResultStory').hidden,false);
 assert.equal(f.get('#layoutResultEffect').hidden,false);
 assert.equal(f.get('#layoutResultDone').hidden,false);
 assert.equal(f.result().story,reply);
 assert.doesNotMatch(reply,/合上手里的纸|叫人送客/);
 assert.equal(f.openings().length,1);
 assert.equal(f.run("notes.filter(n=>n==='saved').length"),2);
});

test('结算铺排没有接口、存档失败、超时或格式错误时只展示一次完整兜底',async()=>{
 for(const kind of ['no-model','no-save','timeout','invalid']){
  const f=revealFixture({model:kind!=='no-model',saved:kind!=='no-save'});
  const done=f.begin(),local=f.result();
  if(kind==='timeout')f.run("rejectScene(new Error('timeout'))");
  if(kind==='invalid'){
    assert.throws(()=>f.run(`parseLayoutStory('{"status":"success","reply":"模型试图说她已经办成了这件事。"}','failure')`));
    const wrong=local.status==='success'?'failure':'success';
    // 非法改判会纠正一次，第二次也返回同一非法内容，避免无计时器的测试悬空。
    const raw=JSON.stringify({status:wrong,reply:'模型试图替玩家改掉刚才的布局胜负。',changes:{silver:999}});
    f.run('globalThis.callModel=async()=>'+JSON.stringify(raw)+';resolveScene('+JSON.stringify(raw)+')');
  }
  await done;
  assert.deepEqual(f.openings(),[kind==='timeout'||kind==='invalid'?['正在铺排','','']:[local.title,local.story,local.effect]]);
  assert.equal(f.get('#layoutResultTitle').textContent,local.title);
  assert.equal(f.get('#layoutResultStory').textContent,local.story);
  assert.equal(f.get('#layoutResultEffect').textContent,local.effect);
  assert.equal(f.get('#layoutResultStory').hidden,false);
  assert.equal(f.get('#layoutResultEffect').hidden,false);
  assert.equal(f.result().story,local.story);
  assert.notEqual(f.run('state.silver'),999);
 }
});

test('取消、切档、离开当旬焦点或弹窗卸载，晚回包不重开弹窗、不再改存档',async()=>{
 for(const kind of ['closed','new-save','new-phase','disconnected']){
  const f=revealFixture(),done=f.begin(),local=f.result();
  if(kind==='closed')f.dialog.close();
  if(kind==='new-save')f.run('cancelInFlight();state={...state,layoutResults:[]}');
  if(kind==='new-phase')f.run("phase='EVENT_CHOICE'");
  if(kind==='disconnected')f.dialog.isConnected=false;
  const reply='一阵风从窗边吹来，这是一条不应当回写的篇章。';
  f.run('resolveScene('+JSON.stringify(JSON.stringify({status:local.status,target:local.name,reply}))+')');
  const receipt=await done;
  assert.equal(f.run('notes.filter(n=>n.request).length'),1);
  assert.equal(receipt.story,local.story);
  assert.equal(f.openings().length,1);
  assert.equal(f.get('#layoutResultStory').textContent,'');
  assert.equal(f.run("notes.filter(n=>n==='saved').length"),1);
  if(kind==='new-save')assert.equal(f.run('state.layoutResults.length'),0);
  else assert.equal(f.result().story,local.story);
  if(kind!=='disconnected')assert.equal(f.dialog.open,false);
 }
});
