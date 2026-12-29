import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function ready(){
  const f=fixture();
  f.run(`cleanStart();state.turn=7;state.energy=80;state.pending=[];
    const [from,to]=palaceConsortIds(state).filter(id=>npcLifeEligible(id)&&rankTitleOf(state.npcs[id].rank)!=='皇后');
    for(const id of [from,to]){state.npcs[id].known=true;state.relationships[id]={type:'好感',value:35}}
    const title='菖蒲香囊',ref='dialogue-gift-old',fee=focusEnergyCost('宫务');
    const bag=()=>[{name:title,count:4,crafted:true,category:'绣'},{name:'蕙兰香囊',count:5,crafted:true,category:'绣'}];
    const gift=(patch={},work={})=>({id:ref,t:'香囊礼约',work:{next:'另备原物',...work},
      dialogueGift:{direction:'give',item:title,count:2,npc:to,...patch}});
    const incoming=(patch={})=>({id:ref,t:'来礼',work:{due:7},
      dialogueGift:{direction:'receive',item:'木片',npc:from,stage:'arrived',...patch}});
    const parcel=(x={})=>({t:'代送旧约',id:'proxy-gift-7-2',work:{due:7},proxyGift:{carrier:from,target:to,item:{name:title,count:2},...x}});
    const load=(row,again=2)=>{state.inventory=bag();state.pending=[row];
      for(let i=0;i<again;i++)state=normalizeState(JSON.parse(JSON.stringify(state)));return state.pending[0]};
    const attempts=[],notes=[],results=[];
    UI.updateStatusbar=UI.flashDeltas=UI.closeSheet=UI.sheetBack=Game.bubble=syncActionState=schedulePalaceNotices=()=>{};
    UI.goSheet=(...a)=>attempts.push(a);toast=t=>notes.push(t);
    callModel=()=>{attempts.push('模型');throw Error('不应请求')};
    const stats=()=>[state.energy,state.inventory[0].count,state.inventory[1].count,state.pending.length,state.inventory.length];
    const close=(item,patch={},selected=state.inventory[0])=>{
      const order=dialogueWorkOrder(item),act={order,key:pendingKey(item),text:item.t,cost:fee};
      if(selected)act.delivery={it:selected,count:2,need:pendingDeliveryOf(item)};
      const line='这两只我收下了。';
      const p={narrative:line,pendingOutcome:{...order,status:'done',success:true,accepted:true,completionEvidence:line,...patch}};
      Game.applyPendingOutcome(act,p);results.push(p);return p;
    };`);
  return f;
}
test('旧送礼约定缺交物栏，仍按原名原数选物。到期也必须选实物，不能只听回话便销单',async()=>{
  for(const work of ['{}','{due:7}','{delivery:{name:title}}']){
    const {run,json}=ready();
    run(`const row=load(gift({},${work}));const name=pendingDeliveryLabel(pendingDeliveryOf(row));`);
    assert.equal(run('name'),run('title'));
    assert.equal(run("pendingWorkStep(row).label"),'选物提交');
    assert.equal(run("pendingDeliveryQuantity(row)"),2);
    await run('Game.pendingAction(ref)');
    assert.deepEqual(json("attempts"),[['提交待办物品','dialogue-gift-old']]);
    assert.deepEqual(json("pendingDeliveryOptions(row).map(x=>x.i)"),[0]);
    run("close(row,{},null)");
    assert.deepEqual(json('stats()'),[80,4,5,1,2]);
    run("close(row);close(row)");
    assert.deepEqual(json('stats()'),[80-run('fee'),2,5,0,2]);
    assert.equal(run("state.dialogueTaskClosed.length"),1);
    assert.equal(run("state.dialogueReceipts.filter(x=>x.kind==='item'&&x.item===title&&x.count===2).length"),1);
  }
});
test('送礼件数互相矛盾或受赠人未整份收下时，不扣物、不加交情、不消原单',()=>{
  for(const patch of ['{quantity:1}','{quantity:3}','{accepted:false}','{npc:from}','{item:"蕙兰香囊"}','{count:1}']){
    const {run,json}=ready();
    run(`const row=load(gift({},{delivery:{name:title}}));const before=state.relationships[to].value;close(row,${patch})`);
    assert.deepEqual(json('stats()'),[80,4,5,1,2],patch);
    assert.equal(run('state.relationships[to].value'),run('before'));
  }
});
test('旧礼约数量、去向、物品或在途原单不完整，不降格成普通待办，不能借交付、收下、复命或拖延触发结算',async()=>{
  for(const bad of [
    "gift({count:0})","gift({count:'2'})","gift({count:2,quantity:1})","gift({sender:to})","gift({target:from})",
    "gift({},{delivery:{name:'蕙兰香囊'}})","gift({},{delivery:{name:title,count:1}})","gift({},{delivery:false})",
    "incoming({count:-1})","incoming({quantity:0})","incoming({count:2,target:to})","incoming({direction:'other'})",
    "parcel({carrier:to})","parcel({item:{name:title,count:-1}})","parcel({payer:'player',amount:7})"
  ]){
    const {run,json}=ready();
    run(`const row=load(${bad}),key=pendingKey(row),html=UI.sheetPendingDetail(key);
      const coins=state.protagonist.silver,original=JSON.stringify(row);
      dialogueGiftArrivalTick();Game.answerIncomingGift(key,true);`);
    assert.equal(run('state.pending.length'),1,bad);
    assert.equal(run("ordinaryPending(row)"),false,bad);
    assert.equal(run("pendingDeliveryOptions(row).length"),0,bad);
    assert.equal(run("dialogueTaskEntries(state,null,[from,to]).length"),0,bad);
    assert.equal(run('stalePending().includes(row)'),false,bad);
    assert.match(run('html'),/原单.*核实/,bad);
    assert.doesNotMatch(run('html'),/pendingAction|answerIncomingGift|前往办理|听回话|选物提交/,bad);
    await run("Game.pendingAction(key)");
    assert.deepEqual(json('attempts'),[],bad);
    assert.deepEqual(json('stats()'),[80,4,5,1,2],bad);
    assert.equal(run("state.protagonist.silver===coins&&JSON.stringify(row)===original"),true);
  }
});
test('旧来礼未写数量仍认一份，复读和重复收礼只有一件；旧代递同样保留单件原物',()=>{
  const {run,json}=ready();
  run(`const row=load(incoming());delete state.npcs[from].inventory;
    Game.answerIncomingGift(ref,true);Game.answerIncomingGift(ref,true);
    state=normalizeState(JSON.parse(JSON.stringify(state)));Game.answerIncomingGift(ref,true);`);
  assert.equal(run("state.inventory.filter(x=>x.name==='木片').reduce((s,x)=>s+x.count,0)"),1);
  assert.equal(run('state.pending.length'),0);
  run(`const oldParcel=parcel({item:{name:title}});delete oldParcel.id;
    const saved=load(oldParcel);`);
  assert.deepEqual(json('[saved.proxyGift.item.count,saved.proxyGift.carrier,saved.proxyGift.target]'),[1,run('from'),run('to')]);
});

test('有交物栏的亲办委托也要核本人所选实物和完整数量，纯请示不能用收物签单',()=>{
  for(const patch of ["{}","{item:title,count:1}","{item:title,count:2,quantity:1}","{item:'别件',count:2}","{item:title,count:2}"]){
    const {run,json}=ready();
    run(`const row=load({id:'dialogue-task-7-1',t:'交给绣房的两只香囊',
      dialogueTask:{actor:'player',scope:'ordinary',npc:to},work:{delivery:{name:title,count:2}}});
      close(row,${patch});`);
    const ok=patch==='{item:title,count:2}';
    assert.deepEqual(json('stats()'),ok?[80-run('fee'),2,5,0,2]:[80,4,5,1,2],patch);
  }
  const {run}=ready();
  run(`const row=load({id:'dialogue-task-7-2',t:'请示能否借绣架',
    dialogueTask:{actor:'npc',scope:'petition',npc:to,target:from},work:{due:7}});
    const order=dialogueWorkOrder(row),proof='回话已经递来了。';
    const p={narrative:proof,pendingOutcome:{...order,status:'done',accepted:true,success:true,completionEvidence:proof}};`);
  assert.ok(run("finalPendingReply({order},row,p).unresolved"));
});
