import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
 const node={textContent:'',classList:{add(){},remove(){}}};
 const c=vm.createContext({console,window:{addEventListener(){}},document:{querySelector:()=>node,addEventListener(){},documentElement:{dataset:{}}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
 for(const n of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+n+'.js','utf8'),c);
 const run=s=>vm.runInContext(s,c);
 run(`state={turn:33,time:{year:2,month:9,xun:'上旬'},energy:100,npcs:{皇帝:{name:'皇帝',rank:'皇帝'},王贵妃:{name:'王贵妃',rank:'贵妃'}},relationships:{},
  protagonist:{rank:'皇后'},inventory:[{name:'栖鹤寒香品',category:'香',count:2}],pending:[],plots:[]};
  const item=state.inventory[0];sceneCtx={who:'皇帝',lines:[],gifts:[]};var notices=[];
  Game.bubble=(_k,_n,t)=>notices.push(t);syncActionState=()=>{};UI.updateStatusbar=()=>{};logXunAction=()=>{};
  const audit=p=>{const rows=Game.sceneItemReviewRows(sceneCtx);
     return Game.settleSceneItemReview(p,sceneCtx,Game.sceneItemCandidates(sceneCtx,rows),rows);};
 `);
 return run;
}

test('普通来访中 NPC 明确带走上旬合的香，不点物品也扣一件，不能重复扣',()=>{
 const run=fixture();
 run(`sceneCtx.lines=[{who:'me',text:'这盒栖鹤寒香品是我上旬合的。'},
  {who:'npc',name:'皇帝',text:'（将栖鹤寒香品收进袖中）朕回去试试。'}];
  const payload={statePatch:{'inventory.add':[{name:item.name,count:-1},{name:item.name,count:1},{name:'别的赏物',count:1}]}};
  audit(payload);audit(payload);`);
 assert.equal(run('item.count'),1);
 assert.equal(run('notices.length'),1);
 assert.match(run('notices[0]'),/栖鹤寒香品.*×1/);
 assert.equal(run("payload.statePatch['inventory.add'].length"),1);
});
test('逐字材料指代可靠才补结算；收场捏造原话或指错人没有效果',()=>{
 for(const [who,part,expected] of [
  ['皇帝','把这盒香收进袖中',1],['王贵妃','把这盒香收进袖中',2],['皇帝','这香已交到宫外',2],
 ]){
  const run=fixture();
  run(`sceneCtx.lines=[{who:'me',text:'栖鹤寒香品是我上旬亲手合的。'},{who:'npc',name:'皇帝',text:'（把这盒香收进袖中）'}];
    audit({sceneItemTransfers:[{id:'I1',who:${JSON.stringify(who)},quote:${JSON.stringify(part)}}]});`);
  assert.equal(run('item.count'),expected);
 }
});
test('只是展示、未收、日后才带、已经递回、旁白给主控、代送或同名物品不误扣',()=>{
 const cases=[
  `[{who:'npc',name:'皇帝',text:'（拿起栖鹤寒香品闻了闻）'}]`,
  `[{who:'npc',name:'皇帝',text:'这盒栖鹤寒香品朕还没收下。'}]`,
  `[{who:'npc',name:'皇帝',text:'下旬朕再带走栖鹤寒香品。'}]`,
  `[{who:'narr',text:'皇帝没有拿走栖鹤寒香品。'}]`,
  `[{who:'npc',name:'皇帝',text:'（把栖鹤寒香品收进袖中）'},{who:'npc',name:'皇帝',text:'（又递回你手上）'}]`,
  `[{who:'npc',name:'皇帝',text:'（把栖鹤寒香品收进袖中）'},{who:'npc',name:'皇帝',text:'（又把这盒香递回你手上）'}]`,
  `[{who:'narr',text:'皇帝把栖鹤寒香品递给你，你收好。'}]`,
  `[{who:'quote',name:'皇帝',text:'皇帝带走了栖鹤寒香品。'}]`,
 ];
 for(const lines of cases){
  const run=fixture();run(`sceneCtx.lines=${lines};audit({});`);
  assert.equal(run('item.count'),2,lines);
 }
 const run=fixture();
 run(`sceneCtx.pendingGift={proxy:true,item};sceneCtx.lines=[{who:'npc',name:'皇帝',text:'（拿走栖鹤寒香品）'}];audit({});`);
 assert.equal(run('item.count'),2);
 run("sceneCtx.pendingGift=null;state.inventory.push({...item,note:'同名另件'});audit({})");
 assert.equal(run('item.count'),2);
});
test('收场发起一次请求同时复核待办和物品，对证及调查也带复核',async()=>{
 for(const mode of ['visit','investigation','supplyHearing']){
  const run=fixture();
  const body=`sceneCtx.lines=[{who:'me',text:'这盒栖鹤寒香品留给陛下。'},{who:'npc',name:'皇帝',text:'（皇帝把栖鹤寒香品收进袖中）'}];
   sceneCtx.${mode}=true; var sent=[],hooks=[];
   Game.chatBusy=()=>{};Game.proxyGiftAudit=()=>{};Game.proxyGiftReviewReports=()=>{};
   Game.dialogueTaskResult=()=>hooks.push('待办');Game._sceneResolve=()=>hooks.push('结果');
   buildSettleMessages=msg=>[{role:'user',content:msg}];talkFactionPrompt=()=>'';guardExitedStory=p=>p;
   callModel=(msg,opts)=>{sent.push({msg,opts}); return Promise.resolve('{"narrative":"","taskUpdates":[]}');};
   Game.requestScene('收场','（结束对话）',undefined,undefined,undefined,true);`;
  run(body);await new Promise(r=>setImmediate(r));
  assert.equal(run('sent.length'),1);
  assert.match(run('sent[0].msg'),/全场物品复核/);
  assert.match(run('sent[0].msg'),/整场待办审查/);
  assert.equal(run('item.count'),1);
  assert.equal(run('hooks.join("、")'),'待办、结果');
 }
});

test('新合的香可由明确的近期指代定位，泛说一盒香不猜物品',()=>{
 const run=fixture();
 run(`state.craft={lastItem:{turn:32,name:item.name}};
   sceneCtx.lines=[{who:'me',text:'陛下闻闻这盒香。'},{who:'npc',name:'皇帝',text:'（把这盒香收进袖中）'}];
   audit({});`);
 assert.equal(run('item.count'),2);
 run(`sceneCtx.lines[0].text='这盒是上旬亲手合的香。';audit({});`);
 assert.equal(run('item.count'),1);
});
