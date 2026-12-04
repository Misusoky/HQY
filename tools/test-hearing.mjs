import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture() {
  const boxes=new Map();
  const get=id=>{if(!boxes.has(id))boxes.set(id,{classList:{add(){},remove(){}},innerHTML:''});return boxes.get(id)};
  const cx=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){},querySelector:get},navigator:{},
    location:{protocol:'file:',search:''},localStorage:{getItem(){}},setTimeout(){},setInterval(){},clearTimeout(){},
    $:get, UI:{markHtml:x=>x,updateStatusbar(){},closeSheet(){}}, console, calls:[],
  });
  for(const path of ['js/content.js','js/rules.js','js/game.js'])vm.runInContext(readFileSync(path,'utf8'),cx,{filename:path});
  const run=s=>vm.runInContext(s,cx);
  run(`state={turn:5,time:{},inventory:[],npcs:{},schemes:[{id:'case1',who:'管事',clueAt:4,fireAt:5,supply:{ledger:true,witness:true,order:true}}]};
    xunSerial=()=>state.turn; syncActionState=()=>{}; logXunAction=()=>{};
    Game.renderActChip=()=>{}; Game.bubble=(kind,name,text)=>calls.push(text);
    Game.requestScene=(...args)=>calls.push(args);
    finishSupplyCase=(sc,action)=>{calls.push(action);sc.done=true; if(action==='expose')state.palaceOffice={name:'份例核查'};return '结案';};
    updateSupplyPlot=()=>{};withDeltas=fn=>fn();toast=text=>calls.push(text);loadSettings=()=>({apiKey:'fixture'});
    sceneCtx={who:'管事',round:1,lines:[],supplyHearing:{id:'case1',action:'expose',goal:'查实授意',proof:'副册、签证、传令存根',standard:'逐一核对'}};`);
  return { run,get };
}

test('证据只开启对证，不能直接结案；办案入口检查证据、时机和重复尝试',()=>{
  const {run}=fixture();
  run(`Game.openSupplyHearing=(sc,action,route)=>calls.push(route.goal);phase='FOCUS_SELECT';Game.supplyCaseAction('expose','case1')`);
  assert.equal(run('state.palaceOffice'),undefined);
  assert.equal(run('state.schemes[0].done'),undefined);
  assert.match(run('calls[0]'),/当众/);
  assert.equal(run(`state.schemes[0].supply.order=false;supplyHearingRoute(state.schemes[0],'expose',5,5)`),null);
  assert.ok(run(`supplyHearingRoute(state.schemes[0],'clear',5,5)`));
  assert.equal(run(`supplyHearingRoute(state.schemes[0],'clear',4,4)`),null);
});

test('未作答、空泛回答、伪造原话和拒绝判词都不会授予核查权；有效应答才落账',()=>{
  const {run,get}=fixture();
  run("phase='EVENT_CHOICE';Game.sceneEnd()");
  assert.match(run('calls.at(-1)'),/没有当面陈说/);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`sceneCtx.lines=[{who:'me',text:'我没什么要说的'}];Game.finishSupplyHearing({supplyVerdict:{success:true,reason:'答得不错',quote:'我没什么要说的'}})`);
  assert.equal(run('state.palaceOffice'),undefined);
  assert.equal(run('state.schemes[0].supply.hearingAttemptTurn'),5);
  assert.equal(run(`supplyHearingRoute(state.schemes[0],'expose',5,5)`),null);
  assert.ok(run(`supplyHearingRoute(state.schemes[0],'expose',6,6)`));
  run(`state.turn++;sceneCtx.lines=[{who:'me',text:'请对验副册，再核经手人签证和传令存根'}];Game.finishSupplyHearing({supplyVerdict:{success:true,reason:'证据成立',quote:'这句并不是玩家说的'}})`);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`state.turn++;Game.finishSupplyHearing({supplyVerdict:{success:false,reason:'没讲清签押和授意者的联系'}})`);
  assert.equal(run('state.palaceOffice'),undefined);
  run(`state.turn++;Game.finishSupplyHearing({supplyVerdict:{success:true,reason:'把副册和签押均解释清楚',quote:'核经手人签证和传令存根'}})`);
  assert.equal(run('state.palaceOffice.name'),'份例核查');
  assert.equal(run('state.schemes[0].done'),true);
  assert.match(get('#chatOpts').innerHTML,/继续/);
});

test('顶层空或无效时使用有效的嵌套选项，无可靠选项也能接话',()=>{
  const {run,get}=fixture();
  assert.equal(run(`scenePayloadReplies({options:[],scene:{options:[{text:'问库房副册'}]}}).length`),1);
  assert.equal(run(`scenePayloadReplies({options:[{},null,{text:'问副册。'}],scene:{options:['问副册','请作证']}}).length`),2);
  run(`sceneCtx={who:'管事',lines:[{who:'npc',text:'库房副册收在西架上。'}]};Game.renderSceneOpts([{text:'昨夜来过的妃子早已答应了'}])`);
  const html=get('#chatOpts').innerHTML;
  assert.match(html,/库房副册收在西架上/);
  assert.doesNotMatch(html,/早已答应/);
  assert.equal((html.match(/class="chat-opt"/g)||[]).length,2);
  run(`sceneCtx.lines=[];Game.renderSceneOpts([])`);
  assert.match(get('#chatOpts').innerHTML,/示意对方往下说/);
});
