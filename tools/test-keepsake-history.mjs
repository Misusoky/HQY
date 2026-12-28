// 只载入规则，以合成实录复核；无浏览器、网络或生成请求。
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function fixture(){
  const ctx=vm.createContext({console,window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){}},
    location:{search:''},navigator:{},localStorage:{getItem(){return null}},setTimeout(){},clearTimeout(){}});
  const run=src=>vm.runInContext(src,ctx);
  for(const name of ['content','rules','wardrobe','storage','model','fit-portraits','dressing','ui','game'])
    run(readFileSync('js/'+name+'.js','utf8'));
  run(`
    state={turn:4,time:{year:1,month:3,xun:'上旬',era:'景和'},world:{},protagonist:{name:'令仪',rank:'妃',attributes:{}},
      npcs:{方嫔:{name:'方嫔',known:true},沈美人:{name:'沈美人',known:true},李嫔:{name:'李嫔',known:true}},
      inventory:[],relationships:{},pending:[],chronicle:[],plots:[],dressLayers:{hair:'tinglan'}};
    const stock=Dressing.stock('杏花木簪');state.npcs.方嫔.inventory=[{...stock,count:1}];
    const receive=()=>deliverDialogueGift(state,'方嫔',stock,false);
    const view=id=>Keepsakes.context(state,[id]);
    const book=()=>state.keepsakeBook.records;
    const rows=[{type:'say',who:'方嫔',text:'为你贺生辰，收下这杏花木簪。'},
      {type:'player',listener:'方嫔',text:'我收下了。'},{type:'say',who:'沈美人',text:'姐姐送的这支簪子很衬你。'}];
    const transfer={sender:'方嫔',recipient:'player',item:stock.name,count:1,gift:true,status:'accepted',line:'L1',answerLine:'L2',
      reason:'贺生辰',witnessLines:['L3','L42']};
    const facts=v=>incomingGiftFacts([v],[],rows);
  `);
  return run;
}
test('只按实际签收记一件，来历按知情人分开，未佩戴及换下不展示',()=>{
  const run=fixture();
  assert.equal(run(`const ctx={};const post=v=>{const p={dialogueFacts:facts(v)};bindDialogueEvidence(p,rows);return settleIncomingGifts(state,ctx,rows,p.dialogueFacts)};
    post({...transfer,status:'offered'});state.inventory.length`),0);
  assert.equal(run('post(transfer);post(transfer);state.inventory.length'),1);
  assert.equal(run("view('方嫔')"),undefined);
  assert.equal(run("Keepsakes.bindHair(state,state.inventory[0].pieceId);view('方嫔').穿戴[0].知情[0].缘由"),'贺生辰');
  assert.equal(run("view('沈美人').穿戴[0].知情[0].赠者"),'方嫔');
  assert.equal(run("view('李嫔').穿戴[0].知情.length"),0);
  assert.equal(run("Keepsakes.bindHair(state,null);view('方嫔')"),undefined);
});
test('同名同赠者分件，代送在途跨读档，原件只退一次',()=>{
  const run=fixture();
  assert.equal(run("receive();receive();state.inventory.length"),2);
  assert.equal(run("const [a,b]=state.inventory;a.pieceId!==b.pieceId"),true);
  assert.equal(run("Keepsakes.bindHair(state,a.pieceId);consumeInventoryRef(a);Keepsakes.move(state,a,'P1','代送');state=JSON.parse(JSON.stringify(state));view('方嫔')"),undefined);
  assert.equal(run("Keepsakes.move(state,a,'沈美人','交付','复命','P1')"),true);
  assert.equal(run(`const ctx={};const transferId=dialogueItemReceipt(state,ctx,'沈美人',a,1,true);state.dialogueReceipts.at(-1).scene=-1;
    const retRows=[{type:'act',who:'沈美人',text:'她递回原簪。'},{type:'player',listener:'沈美人',text:'我接回簪子。'}];
    const back=()=>dialogueItemReturn(state,ctx,retRows,{kind:'item',stage:'returned',returnId:transferId,npc:'沈美人',target:'player',item:a.name,count:1,handed:true,line:'L1',answerLine:'L2'});!!back()`),true);
  assert.equal(run('back()'),'');
  assert.equal(run('state.inventory.length'),2);
  assert.equal(run("book()[0].origin.npc"),'方嫔');
  assert.equal(run('book()[1].events.length'),0);
});
test('无证据不补史，购买、材料和负数补丁不冒用原件',()=>{
  const run=fixture();
  assert.equal(run("addToInventory([{...stock,src:'市集'}]);deliverDialogueGift(state,'方嫔',dialogueGiftStock('素绢'));state.keepsakeBook"),undefined);
  assert.equal(run("receive();addToInventory([{name:stock.name,count:-1,pieceId:'K1'}],{fromModel:true});state.inventory.at(-1).count"),1);
  assert.equal(run("Keepsakes.move(state,state.inventory.at(-1),'pawn','典当',{price:3});book()[0].owner"),'pawn');
});
test('遗失和毁去须有实际动作与随后结果，复核按单件绑定',()=>{
  const run=fixture();
  for(const status of ['lost','destroyed']){
    assert.equal(run(`reviewedItems([{sender:'player',status:'${status}',item:stock.name,count:1,id:'I1',line:'L1',answerLine:'L2'}],
      {items:[{name:stock.name,id:'I1',pieceId:'K1'}]},rows).outgoing.length`),0);
    assert.equal(run(`reviewedItems([{sender:'player',status:'${status}',item:stock.name,count:1,id:'I1',line:'L1',answerLine:'L2'}],
      {items:[{name:stock.name,id:'I1',pieceId:'K1'}]},[{type:'player'},{type:'narr'}]).outgoing[0].pieceId`),'K1');
  }
});
test('本人确证告知才记赠者，听者不继承未说的日期与缘由',()=>{
  const run=fixture();
  assert.equal(run(`receive();const piece=state.inventory[0];Keepsakes.bindHair(state,piece.pieceId);
    Keepsakes.learn(state,piece,'李嫔',{giver:'沈美人'})`),false);
  assert.equal(run(`Keepsakes.learn(state,piece,'李嫔',{giver:'方嫔',said:'是方嫔送的',reply:'原来如此。'})`),true);
  assert.equal(run(`JSON.stringify(view('李嫔').穿戴[0].知情[0])`),'{"人物":"李嫔","赠者":"方嫔"}');
});
test('复核后只移除指定那一件，销毁结果重放不动同名物',()=>{
  const run=fixture();
  assert.equal(run(`
    receive();receive();
    const it=state.inventory[1],items=[{id:'I2',item:it}],ctx={};
    const actions=[{type:'player',text:'我折断簪子'},{type:'narr',text:'木簪断成两截。'}];
    const p={sceneItemTransfers:reviewedItems([{sender:'player',status:'destroyed',item:stock.name,count:1,id:'I2',line:'L1',answerLine:'L2'}],
      {items:[{id:'I2',name:it.name,pieceId:it.pieceId}]},actions).outgoing};
    reviewedDialoguePayloads.add(p);syncActionState=()=>{};UI.updateStatusbar=()=>{};
    Game.settleSceneItemReview(p,ctx,items,actions);Game.settleSceneItemReview(p,ctx,items,actions);
    [state.inventory.length,book()[0].owner,book()[1].owner,book()[1].events.length].join()`),'1,player,destroyed,1');
});
test('同批两件信物逐件入库，普通同名商品不合并，原件交易不改变另一件',()=>{
  const run=fixture();
  assert.equal(run(`const added=deliverDialogueGift(state,'方嫔',stock,false,2);added.length`),2);
  assert.equal(run(`const a=added[0],b=added[1];a.pieceId!==b.pieceId&&a.count===1&&b.count===1`),true);
  assert.equal(run(`addToInventory([{...stock,count:1,src:'市集'}]);state.inventory.length`),3);
  assert.equal(run(`Keepsakes.move(state,a,'pawn','典当',{});consumeInventoryRef(a);Keepsakes.lookup(state,b).owner`),'player');
});
