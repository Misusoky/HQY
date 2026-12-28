import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function city(){
  const f=fixture();
  f.run(`cleanStart();state.turn=4;state.time={year:1,month:3,xun:'上旬'};
    const pc=state.protagonist,emperor=state.world.emperor.name;
    state.relationships={[emperor]:{type:'宠爱',value:51}};
    state.plots=[];state.pending=[];state.energy=40;state.inventory=[];
    const rel=state.relationships[emperor],calls=[],errors=[],results=[],notes=[],shown=[],cards=[];
    const grant='他将一块腰牌递给你，嘱你收好。';
    const pass=()=>({narrative:'养心殿的珠帘卷了起来。'+grant,hasEvent:false,
      palacePass:{from:emperorSceneId(),where:'养心殿',item:'出宫腰牌',to:'player',effective:true,stage:'done',quote:grant},
      statePatch:{'inventory.add':[{name:'出宫腰牌',count:2},{name:'旁的东西'}],'protagonist.silver':0,energy:100}});
    const bag=()=>[hasPalacePass(),state.inventory.reduce((n,i)=>n+i.count,0),state.energy,pc.silver];
    const later=()=>new Promise(resolve=>{release=resolve});let release;
    callModel=async (msg,opts)=>{
      calls.push([msg,opts]);if(!results.length)throw Error('未安排模拟回包');
      const p=results.shift();
      return JSON.stringify(await (typeof p==='function'?p():p));
    };
    toast=(t)=>notes.push(t);persistCurrent=()=>true;schedulePalaceNotices=syncActionState=()=>{};
    Object.assign(Game,{applySceneBg(){},setChatBg(){},showIncident(p){shown.push(p)},
      handleCallErr(e){errors.push(e.message)},errBackHome(){phase='FOCUS_SELECT'}});
    Object.assign(UI,{goHome(){},withSceneMotion(_,f){f()},closeSheet(){},syncGlobalBar(){},renderSheet(){},updateStatusbar(){},
      showBusy(){},hideBusy(){},renderTurnCard(p){cards.push(p)},flashDeltas(){},actResult(...args){shown.push(args)},errCard(x){errors.push(x)}});`);
  return f;
}

test('养心殿和宫门共用宠爱、接见、精力和持牌资格，恰好 20 可以求得，扣至 0 不昏厥',async()=>{
  const {run,json}=city();
  for(const change of ['rel.value=50','rel.value=51;state.energy=19','state.energy=20;state.emperor.absence="离宫"',
      'state.emperor.absence=null;state.emperor.dead=true']){
    run(change+';Game.askPalacePass()');
    assert.equal(run('calls.length'),0,change);
    assert.match(run('UI.sheetOuting()'),/disabled onclick="Game.askPalacePass/);
  }
  run(`delete state.emperor.dead;Game._place='yangxin';Game.renderPlaceActs();results.push(pass());`);
  assert.match(run("$('#placeActs').innerHTML"),/求出宫腰牌/);
  await run('Game.askPalacePass()');
  assert.deepEqual(json('errors'),[]);
  assert.deepEqual(json('bag()'),[true,1,0,30]);
  assert.equal(run('state.emperor.lastContact===xunSerial(state.time)'),true);
  assert.equal(run('calls[0][1].strictReview'),true);
  assert.equal(run('calls[0][1].review(pass())||""'),'');
  assert.equal(run('UI.sheetOuting().includes("Game.askPalacePass")'),false);
  assert.equal(run("PLACES.yangxin.acts.find(a=>a.go==='askPalacePass').show()"),false);
});

test('慢回包未交付前不入囊，重复点击和复用旧请求也只结算一次',async()=>{
  const {run,json}=city();
  const work=run('results.push(later);Game.askPalacePass()');
  run('const request=lastRequest;Game.askPalacePass();request.run()');
  assert.deepEqual(json('bag()'),[false,0,40,30]);
  run('release(pass())');await work;
  await run('request.run()');
  run("phase='FOCUS_SELECT';Game.askPalacePass()");
  assert.deepEqual(json('errors'),[]);
  assert.equal(run('calls.length'),1);
  assert.deepEqual(json('bag()'),[true,1,20,30]);
});

test('错误对象、条件或半句，转述，接口失败均不发牌，原请求可重试',async()=>{
  const {run,json}=city();
  run(`for(const v of [{from:'内侍'},{to:'赵嫔'},{stage:'proposed'},{effective:false},{where:'御花园'},
    {item:'借牌'},{quote:grant.slice(2)}]){const p=pass();Object.assign(p.palacePass,v);results.push(p)}
    results.push({...pass(),visitReception:'away'},()=>{throw Error('断网')},pass());`);
  await run('Game.askPalacePass()');
  while(run('results.length>1')){
    assert.deepEqual(json('bag()'),[false,0,40,30]);
    await run('lastRequest.run()');
  }
  assert.equal(run('errors.length'),9);
  await run('lastRequest.run()');
  assert.deepEqual(json('bag()'),[true,1,20,30]);
});

test('取消、读档、换月、帝宠失效、皇帝离场或身份改变均丢弃旧回包',async()=>{
  for(const command of ['lastRequest=null','runEpoch++','state.turn++','rel.value=50','state.world.emperor.name="赵荃"',
    'state.emperor.absence="病中"','pc.rank="正六品美人"','state.energy=0','state.outsidePalace="paid"']){
    const {run}=city();
    const work=run('results.push(later);Game.askPalacePass()');
    run(command+';release(pass())');await work;
    assert.equal(run('hasPalacePass()'),false,command);
    assert.equal(run('pc.silver'),30);
    assert.equal(run('state.energy'),command==='state.energy=0'?0:40);
  }
});

test('御前授牌可继续交谈，第三人转述、地点和听者不符都不算交付',async()=>{
  const {run,json}=city();
  run(`const event=()=>({...pass(),hasEvent:true,narrative:'',scene:{who:emperorSceneId(),where:'养心殿',state:'ongoing',
    parts:[{type:'act',who:emperorSceneId(),to:'player',text:grant}]}});`);
  for(const fault of ["r.type='quote'","r.to='内侍'","r.who='内侍'","p.scene.where='水榭'","r.rumor=true","r.unverified=true"]){
    assert.equal(run(`(()=>{const p=event(),r=p.scene.parts[0];${fault};return !!Game.passPetitionIssue(p,{who:emperorSceneId(),where:'养心殿'})})()`),true,fault);
  }
  await run('results.push(event());Game.askPalacePass()');
  assert.deepEqual(json('errors'),[]);
  assert.deepEqual(json('bag()'),[true,1,20,30]);
  assert.equal(run('shown[0].scene.state'),'ongoing');
});

test('只有实物御赐腰牌可验，保留无来源旧备注，不能典赠或自行添加',()=>{
  const {run}=city();
  assert.equal(run("addToInventory([{name:'出宫腰牌',count:1,src:'御赐'}]);hasPalacePass()"),false);
  run("const old={name:'出宫腰牌',count:1,note:'御赐·可出入宫门',pawnable:true};state.inventory.push(old)");
  assert.equal(run("hasPalacePass()&&!pawnAllowed(old)&&!giftAllowed(old)"),true);
  for(const v of ['{count:0}','{count:Infinity}','{count:.8}','{src:"东市"}','{plotId:"plot"}','{displayed:true}',
    '{pawned:true}','{keepsake:true}','{crafted:true}']){
    assert.equal(run('state.inventory=[{...old,...'+v+'}];hasPalacePass()'),false,v);
  }
});

test('固定门费只许明确支付，重复过门、街市切换与读档同程不重扣。回宫再出重新验门',()=>{
  const {run,json}=city();
  run("UI.openSheet=()=>{};pc.silver=50.01;Game.departCity('false')");
  assert.equal(run("state.outsidePalace"),undefined);
  for(const bad of ['14.99','15.001','NaN','Infinity','-15','1e20']){
    run('pc.silver='+bad+';Game.departCity(true)');
    assert.equal(run("state.outsidePalace"),undefined,bad);
    assert.equal(run("Object.is(pc.silver,"+bad+")"),true,bad);
  }
  run("pc.silver=50.01;Game.departCity(true);Game.departCity(true);Game.cityGo('westMarket');Game.enterPlace('yangxin')");
  assert.deepEqual(json("[pc.silver,state.outsidePalace,state.location,Game._place]"),[35.01,'paid','京城·宫外','westMarket']);
  run(`Game.placeBack();Game.cityGo('eastMarket');Game.placeBack();
    const saved=JSON.parse(JSON.stringify(state));saved.location='养心殿';
    state=normalizeState(saved);Game.departCity(true);`);
  assert.deepEqual(json("[state.protagonist.silver,state.outsidePalace,state.location]"),[35.01,'paid','京城·宫外']);
  run('Game.cityBack();Game.cityBack();Game.departCity(true)');
  assert.equal(run("state.protagonist.silver"),20.01);
  run('Game.cityBack();state.location=PALACE_OUTSIDE;state=normalizeState(state)');
  assert.equal(run("state.location===state.world.residence"),true);
  for(const k of ['eastMarket','westMarket','teahouse','temple','family']){
    assert.equal(run("PLACES."+k+".acts.find(a=>a.go==='outing').cost===OUTINGS."+k+".cost"),true,k);
  }
  assert.equal(run("'market' in OUTINGS||'market' in PLACES"),false);
});

test('听书实际回包才扣茶钱、精力并加慧心。拒收重复发放和模型自买物品',async()=>{
  const {run,json}=city();
  run(`pc.silver=29.01;Game.departCity(true);Game.cityGo('teahouse');const before=wisdomOf(state);
    const tea={narrative:'说书人说到第三折，留了个关子。',hasEvent:false,changes:['银两 +100'],
    statePatch:{protagonist:{silver:-3,attributes:{慧心:100,才华:100}},
      'inventory.add':[{name:'茶叶'}],energy:95,lastTeahouseMonth:null}};
    results.push(()=>{throw Error('断网')},later);`);
  await run("Game.outing('teahouse')");
  assert.deepEqual(json("[state.energy,pc.silver,wisdomOf(state)-before,state.lastTeahouseMonth]"),[40,14.01,0,null]);
  const retry=run('lastRequest.run()');
  run("Game.cityBack();Game.placeBack();Game.outing('teahouse');release(tea)");
  await retry;
  assert.deepEqual(json('errors'),['断网']);
  assert.deepEqual(json("[state.energy,pc.silver,wisdomOf(state)-before,state.lastTeahouseMonth,state.inventory.length]"),[25,9.01,1,'1-3',0]);
  run("Game.closeActResult();Game.cityGo('teahouse');Game.outing('teahouse')");
  assert.deepEqual(json("[calls.length,state.location,state.outsidePalace,pc.silver]"),[2,'京城·宫外','paid',9.01]);
});

test('每一处实际消耗与按钮一致，同一趟可以接着逛。东市与西市听闲话不允许回包购物或扣打点银',async()=>{
  const {run,json}=city();
  run(`pc.silver=45;state.energy=100;state.familyHouse.letterAt=state.turn+1;Game.departCity(true);
    const news={narrative:'巷子里有一户人家推开了窗子。',hasEvent:false,
      statePatch:{'protagonist.silver':1,'inventory.add':[{name:'海棠',count:10,src:'东市'}]}};
    results.push(news,news,news,news)`);
  for(const k of ['eastMarket','westMarket','temple','family']){
    const cost=run("OUTINGS."+k+".cost"),prev=run("state.energy");
    await run(`Game.cityGo('${k}');Game.outing('${k}')`);
    assert.deepEqual(json('errors'),[],k);
    assert.deepEqual(json("[state.energy,pc.silver,state.inventory.length,state.location]"),[prev-cost,30,0,'京城·宫外'],k);
    run('Game.closeActResult()');
  }
  assert.equal(run('calls.length'),4);
});

test('换旬和换月、取消、换地点、状态变更、精力和余额失效都不能从迟到回包补扣',async()=>{
  for(const change of ["state.time.month++","state.time.xun='下旬'","state.pregnancy={}",
    "Game._place='temple'","state.energy=14","pc.silver=4","state.lastTeahouseMonth=marketKey()",
    "lastRequest=null","state.outsidePalace='pass'","state.protagonist={...pc}",
    "phase='FOCUS_SELECT';Game.cityBack();Game.departCity(true);Game.cityGo('teahouse')"]){
    const {run,json}=city();
    run("pc.silver=80;Game.departCity(true);Game.cityGo('teahouse');results.push(later)");
    const call=run("Game.outing('teahouse')");
    run(change);const previous=json('[state.energy,pc.silver,wisdomOf(state)]');
    run("release({narrative:'逢着说书人收摊。',hasEvent:false,statePatch:{}})");
    await call;
    assert.deepEqual(json("[state.energy,pc.silver,wisdomOf(state)]"),previous,change);
    assert.deepEqual(json("shown"),[],change);
  }
});

test('回宫再到同一铺子、月份或报价改变均需重新确认',async()=>{
  for(const change of ["Game.cityBack();Game.departCity(true);Game.cityGo('eastMarket')",
      "state.time.month++","state.turn++","g[1]++","state.pregnancy={}","Game.placeBack();Game.cityGo('eastMarket')"]){
    const {run,json}=city();
    run(`pc.silver=300;Game.departCity(true);Game.cityGo('eastMarket');
      const g=CITY_MARKET_GOODS.eastMarket.stalls[0].goods[0],dlg=$('#cityPurchaseConfirm');
      let close;dlg.addEventListener=(evt,fn)=>{close=fn};UI.openNativePopup=()=>{};`);
    const order=run("Game.buyCityMarket('eastMarket',g[0])");
    run(change);const silver=run('pc.silver');
    run("dlg.returnValue='buy';close()");
    await order;
    assert.deepEqual(json('[state.inventory.length,pc.silver]'),[0,silver],change);
  }
});

test('有送达家书时回府先选答复，退出、过期原单与重复点击不扣费、不代答',()=>{
  const {run,json}=city();
  run(`const pages=[];UI.openSheet=x=>pages.push(x);
    pc.silver=120;Game.departCity(true);Game.cityGo('family');Game.outing('family');
    const letter=familyLetter(),key=letter.key,h=letter.record,index=letter.story.choices.findIndex(x=>!x.silver);`);
  assert.deepEqual(json("[pages,calls.length,!!h.reply,state.energy]"),[['回府家事'],0,false,40]);
  run("Game.placeBack();Game.familyAction('visit',index,key)");
  assert.deepEqual(json("[state.energy,!!h.reply]"),[40,false]);
  run("Game.cityGo('family');Game.familyAction('visit',index,'promotion');Game.familyAction('reply',index,key)");
  assert.deepEqual(json("[state.energy,!!h.reply]"),[40,false]);
  run("Game.familyAction('visit',index,key);Game.familyAction('visit',index,key)");
  assert.deepEqual(json("[state.energy,h.reply?.via,h.reply?.index,calls.length,Game._place]"),[20,'回府',run('index'),0,null]);
});

test('只有本场在途原单实物及完整实际交接凭据可以入囊，市井闲话不成交',()=>{
  const {run,json}=city();
  run(`const q='她把红缎包的小印交到你手里。',a={id:'a',title:'寻印',stage:'进行中'},b={...a,id:'b',title:'求字'};
    state.plots=[a,b];const stock={name:'小印',count:1,plotId:'a',evidence:q};
    function check(k,it=stock){
      const p={narrative:q,statePatch:{'inventory.add':[it]}};
      guardActionCosts(p,{cityOuting:{kind:k}},{refs:[a]});return p.statePatch['inventory.add'];
    }`);
  assert.deepEqual(json("check('temple')"),[json("stock")]);
  assert.equal(run("check('eastMarket').length+check('westMarket').length"),0);
  for(const v of ["{plotId:'b'}","{plotId:'lost'}","{evidence:q.slice(1)}","{rumor:true}","{verified:false}"]){
    assert.deepEqual(json("check('temple',{...stock,..."+v+"})"),[],v);
  }
  run('state.plots=[{...a},b]');
  assert.equal(run("check('temple').length"),0);
});
