import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

const drain=()=>new Promise(resolve=>setImmediate(resolve));
function withInk(){
  const f=fixture(),calls=[],payments=[],codes=[];
  let serial=0;
  f.ctx.crypto.randomUUID=()=>String(++serial);
  f.ctx.fetch=(url,{body})=>{
    const path=new URL(url).pathname,form=JSON.parse(body);
    if(path==='/api/trial/settle'){
      payments.push(form);
      return Promise.resolve(Response.json({settled:true},{status:codes.shift()||200}));
    }
    assert.equal(path,'/api/trial/chat');
    const inkReceipt='r'+calls.length;
    return new Promise(resolve=>calls.push({form,inkReceipt,reply:payload=>resolve(Response.json({
      choices:[{message:{content:JSON.stringify(payload)},finish_reason:'stop'}],inkReceipt}))}));
  };
  f.run(`globalThis.Trial={scope:true,usesInk:()=>true,routeType:()=>'hui',routeModel:()=>'offline',
      endpoint:()=>'https://offline.invalid/api/trial/chat',refresh:async()=>{}};
    cleanStart();loadSettings=()=>({stream:false});
    const [id,other]=palaceConsortIds(state).filter(k=>isConsortNpc(k,state.npcs[k])&&rankTitleOf(state.npcs[k].rank)!=='皇后'),notices=[];
    state.npcs[id].known=true;state.secrets=[];
    const card={name:'读心笺',count:2};state.inventory=[card];
    toast=t=>notices.push(t);syncActionState=UI.renderSheet=UI.updateStatusbar=UI.showBusy=UI.hideBusy=UI.openSheet=schedulePalaceNotices=()=>{};
    Game.previewCourtReply=()=>{};
    const meet=()=>{phase='EVENT_CHOICE';sceneCtx={who:id,scheme:{stage:'发难',who:'未明对手'},round:2,
      lines:[{who:'npc',name:id,text:'你当真见过那封信？'}]}};`);
  const reply=data=>{
    assert.ok(calls.length,'预期已发起模拟请求');
    calls.at(-1).reply(data);
  };
  const receipt=i=>({actionId:calls[i].form.actionId,inkReceipt:calls[i].inkReceipt});
  return {...f,calls,payments,codes,reply,receipt};
}
test('换人、改稿和超长锦囊均不扣墨。采用新稿才按这一稿的回执结算，重投同单不再生成',async()=>{
  const {run,node,calls,payments,codes,reply,receipt}=withInk();
  run('meet()');
  const editor=node('#chatInput');
  const draft=()=>run("Game.makeMiaoyan('拟一句')");
  const first=draft();
  run("state.npcs[id]={...state.npcs[id]}");
  reply({reply:'方才那封信你还留着么？'});await first;
  assert.equal(editor.value,'');assert.equal(payments.length,0);
  const second=draft();
  editor.value='我自己写';reply({reply:'不知是谁写的？'});await second;
  assert.equal(editor.value,'我自己写');assert.equal(payments.length,0);
  const third=run("Game.makeMiaoyan('投石问路')");
  reply({reply:'过'.repeat(37)});await third;
  assert.equal(editor.value,'我自己写');assert.equal(payments.length,0);
  codes.push(503,200);
  const success=run('Game.makeMiaoyan()');
  await run("Game.makeMiaoyan('拟一句')");
  reply({reply:'这信上写的什么？'});await success;await drain();
  assert.equal(editor.value,'这信上写的什么？');
  assert.equal(calls.length,4);assert.deepEqual(payments,[receipt(3),receipt(3)]);
  assert.equal(run('sceneCtx.lines.length'),1);
});
test('读心时失去原笺不扣墨，同名新笺再窥心只结算新的一次',async()=>{
  const {run,reply,payments,receipt}=withInk();
  const ask=()=>run('Game.readMind(id)');
  const answer={impression:'我倒想听听你的道理。',mind:{speaker:run('id'),listener:'player',rank:'none',mine:'none',yours:'none',refs:['status']}};
  const first=ask();
  run('state.inventory=[{...card}]');
  reply(answer);await first;
  assert.equal(run('state.inventory[0].count'),2);assert.equal(payments.length,0);
  const second=ask();reply(answer);await second;
  assert.equal(run('state.inventory[0].count'),1);
  assert.deepEqual(payments,[receipt(1)]);
});
test('判诗未核实不记分不扣墨。已判无效占一轮，按已采用结果结算',async()=>{
  const {run,payments,reply,receipt}=withInk();
  run(`state.turn=5;state.time={era:'景安',year:1,month:2,xun:'上旬'};
    Game._place='qushui';Game.renderPlaceActs=UI.flashDeltas=()=>{};PoetryMeet.open();`);
  const ask=()=>run("document.getElementById('poetryAnswer').value='海上生明月';PoetryMeet.submit()");
  const first=ask();reply({verdict:'uncertain',score:0,source:''});await first;
  assert.equal(run('state.poetryMeet.used'),0);assert.equal(payments.length,0);
  const second=ask();reply({verdict:'rejected',score:0,source:'离线判诗'});await second;
  assert.equal(run('state.poetryMeet.used'),1);assert.deepEqual(payments,[receipt(1)]);
});
test('小厨房回包先到时等小游戏。取消和丢失材料均不结算，完成入囊才扣墨',async()=>{
  const {run,payments,reply,receipt}=withInk();
  run(`Game._place='kitchen';state.energy=80;state.protagonist.skills={烹饪:55};
    state.inventory=[{name:'粳米',matKind:'食',count:3,mat:true}];
    const args={mode:'self',materials:{粳米:1},energy:20};let finish;
    const start=()=>Cook.make(args,{signal:new AbortController().signal,result:new Promise(r=>finish=r)});`);
  const food={name:'清粥',quality:'珍品',traits:['清甜'],dark:false,description:'浅瓷盏中盛着粥。'};
  const first=run('start()');reply(food);await drain();
  assert.equal(payments.length,0);run('finish(null)');await assert.rejects(first,{name:'AbortError'});
  const second=run('start()');reply(food);await drain();
  run('state.inventory=[{...state.inventory[0]}];finish(true)');
  await assert.rejects(second,/原料或耗费/);
  assert.equal(payments.length,0);assert.equal(run("craftInventoryCount('粳米')"),3);
  const third=run('start()');run('finish(true)');reply(food);await third;
  assert.equal(run("craftInventoryCount('粳米')"),2);assert.deepEqual(payments,[receipt(2)]);
});

test('宫市取消、全数作废后补常备货都不扣墨。部分采用扣一笔，本月重开不再请求',async()=>{
  const {run,reply,payments,calls,receipt}=withInk(),ask=()=>run('Game.openMarket()');
  const row={name:'山楂酪',kind:'食物',tier:'寻常'},fake={name:'出宫腰牌',kind:'玩意儿',tier:'珍罕'};
  const first=ask();run('Game.cancelMarket()');reply({items:[row]});await first;
  assert.equal(payments.length,0);
  const retry=ask();reply({items:[fake]});await retry;
  assert.equal(run("state.market.items.filter(x=>x.origin==='generated').length"),0);
  assert.equal(payments.length,0);
  run('state.time.month++');
  const second=ask();reply({items:[fake,row]});await second;await ask();
  assert.equal(run("state.market.items.filter(x=>x.origin==='generated').length"),1);
  assert.deepEqual(payments,[receipt(2)]);assert.equal(calls.length,3);
  assert.equal(run("JSON.stringify(state).includes('inkReceipt')"),false);
});
test('家书审核缺字段、改动收信人或取消不记费用。真正收到退信时只采用一次审核',async()=>{
  const {run,reply,node,payments,receipt}=withInk();
  const form=node('#familyComposeForm');
  const route={value:'',options:[{},{}]},request={value:'',options:[{value:'letter'},{value:'silver'}]},letter={value:'家中一切可好？'};
  form.elements=Object.assign([route,request,letter],{route,request,letter});
  node('#familyCompose').open=true;
  run(`state.turn=11;state.time.xun='下旬';const kin=state.familyHouse.people;
    const index=kin.findIndex((p,i)=>OutsidePalace.canWrite(state.familyHouse,i)&&OutsidePalace.reach(state.familyHouse,i)==='known');
    UI.closeNativePopup=n=>n.close();UI.openNativePopup=n=>n.showModal();UI.flashDeltas=()=>{};
    const compose=()=>OutsideTalk.prepare($('#familyComposeForm'),index);`);
  assert.equal(run('compose()'),true);request.value='silver';
  const send=()=>run('Game.sendFamilyMail()');
  const first=send();reply({rejected:0});await first;
  const second=send();run('kin[index]={...kin[index]}');reply({rejected:false});await second;
  assert.equal(run('state.familyHouse.mail.length'),0);assert.equal(payments.length,0);
  run('compose()');request.value='silver';
  const third=send();run('Game.cancelFamilyRequest()');reply({rejected:true});await third;
  assert.equal(run('state.familyHouse.mail.length'),0);assert.equal(payments.length,0);
  const last=send();reply({rejected:true});await last;
  assert.equal(run('state.familyHouse.mail.length'),1);assert.equal(run('state.familyHouse.mail[0].rejected'),true);
  assert.deepEqual(payments,[receipt(3)]);
});
test('派系回信按期本人答复才结墨，拒绝可计，串单与改期不计',async()=>{
  for(const mode of ['stale','wrong','refuse','leave']){
    const {run,reply,payments,receipt}=withInk();
    run(`state.turn=11;state.npcs[id].faction='采薇一系';
      state.factions=[{name:'采薇一系',leader:other,members:[id]}];
      const row={id:'job1',title:'离系商议',factionTalk:{npc:id,from:'采薇一系'},work:{due:11,note:'到时请回信'}};
      state.pending=[row];Game._endXunOpening=()=>true;`);
    const pending=run('Game._requestFactionLetter(row)');
    if(mode==='stale')run('row.work.due++');
    reply({narrative:'',factionLetter:{id:mode==='wrong'?'job2':'job1',npc:run('id'),
      decision:mode==='refuse'?'refuse':'leave',text:mode==='refuse'?'我愿意留下。':'我已离开了。'}});
    await pending;
    assert.equal(run("state.npcs[id].faction"),mode==='leave'?'':'采薇一系');
    assert.equal(run('state.pending.length'),mode==='stale'?1:0);
    assert.deepEqual(payments,['leave','refuse'].includes(mode)?[receipt(0)]:[],mode);
  }
});
test('非合写近况分开暂存与采用。只有切实续写入册才结算，重复收尾和过期回包无效',async()=>{
  for(const mode of ['valid','invalid','stale']){
    const {run,reply,payments,receipt}=withInk();
    run(`state.turn=12;state.npcLife={news:[],turn:12,slots:[id]};
      npcLifePrompt=()=>'请续写近况';courtPlanRequest=()=>'';
      Game._endXunOpening=()=>true;routedModelReady=()=>true;`);
    const pending=run('Game._runNpcLife()');
    if(mode==='stale')run('state.turn++');
    reply({narrative:'',statePatch:{npcLife:[{npc:run('id'),topic:'心愿',goal:'想给母亲备一件礼物',fact:mode==='invalid'?'':'她找出一块秋香色绸料，裁好两片鞋面。'}]}});
    await pending;
    assert.equal(payments.length,0);
    run('npcLifeResolve();npcLifeResolve()');
    assert.equal(run("!!state.npcs[id].lifeArc?.facts?.length"),mode==='valid');
    assert.deepEqual(payments,mode==='valid'?[receipt(0)]:[]);
  }
});
