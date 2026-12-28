import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function city(){
  const f=fixture();
  f.run(`cleanStart();state.turn=4;state.time={year:1,month:3,xun:'上旬'};
    const pc=state.protagonist,emperor=state.world.emperor.name;
    state.relationships={[emperor]:{type:'宠爱',value:51}};
    state.plots=[];state.pending=[];state.energy=40;state.inventory=[];
    const rel=state.relationships[emperor],calls=[],errors=[],results=[],notes=[],shown=[];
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
      showBusy(){},hideBusy(){},flashDeltas(){},actResult(...args){shown.push(args)},errCard(x){errors.push(x)}});`);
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
