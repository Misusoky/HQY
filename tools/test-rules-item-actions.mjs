import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function room(){
  const f=fixture();
  f.run(`cleanStart();
    state.energy=30;state.protagonist.attributes.体质=55;state.protagonist.attributes.外貌=52;
    const a='许常在',b='殷贵人';
    for(const [id,rank] of [[a,'常在'],[b,'贵人']])
      state.npcs[id]={name:id,rank:rankWithGrade(rank),known:true,lifeArc:{},profile:{traits:[]}};
    const jobs=[],drawn=[],errors=[];
    callModel=(q,o)=>new Promise((resolve,reject)=>jobs.push({signal:o.signal,answer:o=>resolve(JSON.stringify(o)),reject}));
    const read=id=>Game.readMind(id);
    const answer={impression:'我瞧你倒是个细心人。'};
    const card={name:'读心笺',count:2,note:'原件',usable:false};
    const cake={name:'薄荷凉糕',count:2,cook:true,usable:true,cookQi:true};
    state.inventory=[card,cake];state.secrets=[{who:a,kind:'隐私',id:'a1',text:'她怕打雷。'}];
    const food={hasEvent:false,narrative:'你舀了两勺，入口清凉。',changes:[],statePatch:{
      'inventory.add':[{name:'薄荷凉糕',count:-1}], 'items.others':['薄荷凉糕'],
      'protagonist.attributes.体质':95,protagonist:{silver:55,attributes:{外貌:87}},energy:0}};
    const readPhase=()=>[card.count,cake.count,state.energy,state.protagonist.silver,
      state.protagonist.attributes.体质,state.protagonist.attributes.外貌];
    Object.assign(UI,{hideBusy(){},showBusy(){},updateStatusbar(){},flashDeltas(){},
      renderTurnCard(){},actResult(){},errCard(t){errors.push(t)},renderSheet(name,id){drawn.push(id)}});
    schedulePalaceNotices=toast=Game.backHome=()=>{};`);
  return f;
}

test('读心笺两次点击只发一次，关闭后换人，迟来的旧话不覆盖或泄露隐私',async()=>{
  const {run,json}=room();
  const earlier=run('read(a)');
  run('read(a); UI.closeSheet()');
  assert.equal(run('jobs.length'),1);
  assert.equal(run('jobs[0].signal.aborted'),true);
  const later=run('read(b)');
  run('jobs[1].answer(answer)');
  await later;
  run('jobs[0].answer(answer)');
  await earlier;
  assert.deepEqual(json('[card.count,impView[a],impView[b].text,drawn.at(-1),!!state.secrets[0].learned]'),
    [1,null,'我瞧你倒是个细心人。','殷贵人',false]);
});
test('读心失败、换旬、换档、人物离宫、道具被移走都不误扣或补造',async()=>{
  for(const change of ["jobs[0].reject(Error('超时'))","state.turn++","cancelInFlight();cleanStart()",
      'state.npcs[a].lifeArc.dead=true','state.inventory.shift()']){
    const {run}=room();
    const pending=run('read(a)');
    run(change+';jobs[0].answer(answer)');
    await pending;
    assert.equal(run('card.count'),2,change);
    assert.equal(run('state.inventory.some(x=>x.name==="读心笺"&&x!==card)'),false,change);
    assert.equal(run('!!impView[a]'),false,change);
  }
});
test('吃食等待回复时不预扣，网络错误重试和回包重写库存、体质、外貌、银两只按实际效果结一次',async()=>{
  const {run,json}=room();
  const pending=run('Game.useItem(1)');
  run('Game.useItem(1);jobs[0].reject(Error("offline"))');
  await pending;
  assert.equal(run('jobs.length'),1);
  assert.deepEqual(json('readPhase()'),[2,2,30,30,55,52]);
  assert.match(run('errors[0]'),/offline/);
  const retry=run('lastRequest.run()');
  run('lastRequest.run();jobs[1].answer(food)');
  await retry;
  assert.equal(run('jobs.length'),2);
  assert.equal(run('lastRequest'),null);
  assert.deepEqual(json('readPhase()'),[2,1,30+run('FOOD_ENERGY_GAIN'),30,56,52]);
  assert.equal(run('state.inventory.length'),2);
});
test('慢回包跨档或人物已退场，行动不托管给另一件物品，不扣精力或改历史',async()=>{
  for(const change of ['cancelInFlight();cleanStart()', 'state.npcs[a].lifeArc.dead=true;food.scene={who:a,state:"ongoing",line:"蒙你惦念。"};food.hasEvent=true']){
    const {run}=room();
    run("cake.name='素笺';cake.cook=false");
    const pending=run('Game.useItem(1)');
    run(change+';jobs[0].answer(food)');
    await pending;
    assert.equal(run('cake.count'),2);
    assert.equal(run('history.length'),0);
    if(change.includes('dead'))assert.equal(run('state.energy'),30);
  }
});

test('读心与份例案耗笺共用道具校验，展示物、任务物、已典物与同名作品都不能抵用',async()=>{
  const {run,json}=room();
  run(`const copies=[{pawned:true},{displayed:true},{durable:true},{pieceId:'物证'},{count:1.5},{plotId:'旧案'},
      {keepsake:true},{crafted:true},{cook:true},{mat:true},{count:0}].map(extra=>({...card,...extra}));
    state.inventory=copies.slice();read(a)`);
  assert.equal(run('jobs.length'),0);
  assert.doesNotMatch(run('UI.mindSection(a)'),/onclick/);
  assert.equal(run("guardSpend('读心笺')"),false);
  run("state.inventory.push(card);const use=read(a);jobs[0].answer(answer)");
  await run('use');
  assert.deepEqual(json("[card.count,guardSpend('读心笺'),state.inventory.length===copies.length,guardOn('读心笺')]"),[1,true,true,false]);
  assert.equal(run('state.inventory.every((it,i)=>it===copies[i])'),true);
});

test('读心回包到达前关系、当事人、原件或现称变动即作废，未认识的名册条目不开放窥心',async()=>{
  for(const change of ["card.pawned=true","card.plotId='物证'","card.count=1","state.npcs[a].known=false",
    "state.npcs[a].rankEpithet='安'","state.npcs[a].realName='岑沅'","state.relationships[a]={type:'好感',value:91}"]){
    const {run}=room();
    const pending=run("read(a)");
    run(change+";const before=card.count;jobs[0].answer(answer)");
    await pending;
    assert.equal(run("!impView[a]&&card.count===before&&!state.secrets[0].learned"),true,change);
  }
  const {run}=room();
  await run("state.npcs[a].known=false;read(a)");
  assert.equal(run("jobs.length"),0);
});

test('读心、典卖、待确认的来客和入囊提醒不跨档。无效档或存储失败保留原会话，迟到的计时器不抢新提示',async()=>{
  const {run,json,timers}=room();
  run(`const log=[];toast=x=>log.push(x);
    const original=state,newGame=cloneGameData(state),slot=SV.manual(1),bad=SV.manual(2);
    newGame.protagonist.name='褚雪';newGame.npcs[a].realName='许芸';
    localStorage.setItem(slot,JSON.stringify({state:newGame,history:[]}));
    localStorage.setItem(bad,'{"state":{"turn":5}}');`);
  const read=run('read(a)');
  run('jobs[0].answer(answer)');await read;
  run(`const v=UI.mindSection(a);
    state.inventory.push({name:'旧档花笺',pawnable:true,count:1});Game.pawnItem(state.inventory.length-1);
    Game._visitGate={who:a,save:state};$('#visitGateModal').classList.add('on');
    addToInventory([{name:'旧档玉扣'}]);
    const overview=()=>[state===original,!!impView[a],soldNotes.length,acquiredThisTurn.length,
      !!Game._visitGate,$('#visitGateModal').classList.contains('on')];`);
  const oldTimer=timers.findLast(t=>t.delay===350);
  assert.ok(oldTimer);
  assert.ok(run('v.includes(answer.impression)'));
  assert.deepEqual(json('overview()'),[true,true,1,1,true,true]);
  assert.equal(run('loadFromSlot(bad)'),false);
  assert.deepEqual(json('overview()'),[true,true,1,1,true,true]);
  assert.equal(run(`const saveImpl=localStorage.setItem;
    localStorage.setItem=()=>{throw Error('QuotaExceeded')};
    const ok=loadFromSlot(slot);localStorage.setItem=saveImpl;ok`),false);
  assert.deepEqual(json('overview()'),[true,true,1,1,true,true]);
  assert.equal(run('loadFromSlot(slot)'),true);
  assert.deepEqual(json('overview()'),[false,false,0,0,false,false]);
  assert.doesNotMatch(run('UI.mindSection(a)'),/细心人|怕打雷/);
  assert.equal(run('state.protagonist.name'),'褚雪');
  assert.equal(oldTimer.cancelled,true);
  run("log.length=0;addToInventory([{name:'新档点心'}])");
  const next=timers.findLast(t=>t.delay===350);
  oldTimer.fn();
  assert.deepEqual(json('log'),[]);
  assert.equal(run('acquiredThisTurn.length'),1);
  next.fn();next.fn();
  assert.deepEqual(json('log'),['获得「新档点心」']);
});

test('切档途中迟到的读心回复不扣新档笺，未落盘的旧显示不覆盖相同编号的新人物',async()=>{
  const {run,json}=room();
  run("const next=cloneGameData({state,history});next.state.npcs[a].realName='许婉';");
  const later=run('read(a)');
  run("restoreSave(next);jobs[0].answer(answer)");
  await later;
  assert.equal(run('jobs[0].signal.aborted'),true);
  assert.deepEqual(json('[state.inventory[0].count,!!impView[a],!!state.secrets[0].learned]'),[2,false,false]);
  const current=run('read(a)');
  run("jobs[1].answer({impression:'我同你今日才相识。'})");await current;
  assert.deepEqual(json('[state.inventory[0].count,impView[a]?.text]'),[1,'我同你今日才相识。']);
});
