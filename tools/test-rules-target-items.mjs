import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function shop(){
  const f=fixture();
  f.run(`cleanStart();state.turn=8;state.energy=80;state.protagonist.points=200;
    const emp='玄帝',a='许嫔',b='姜常在',maid='兰蕙';
    state.world.emperor.name=emp;
    state.npcs={皇帝:{name:'皇帝',rank:'皇帝'},[a]:{name:a,known:true,rank:'从四品嫔',lifeArc:{}},
      [b]:{name:b,rank:'正七品常在',known:true,lifeArc:{}},
      [maid]:{rank:'宫女',known:true,servant:{role:'maid',loyalty:30}},
      薛嫔:{known:true,rank:'从四品嫔',dead:true},宫人甲:{known:true,rank:'宫女',left:true},
      崔妃:{known:true,rank:'正三品妃',status:'冷宫'},董嫔:{known:false,rank:'从四品嫔'}};
    state.servantIds=[maid];state.relationships={[emp]:{type:'宠爱',value:40},[a]:{type:'好感',value:22},
      薛嫔:{type:'好感',value:88},百灵:5,吕氏:{type:'仇恨',value:10}};
    state.inventory=[];state.system.shop=[];delete state.system.shopV;
    const notices=[],choice={};
    Object.assign(UI,{renderSheet(){},goSheet(page){choice.page=page},updateStatusbar(){},actResult(title,text,deltas){notices.push(deltas)}});
    toast=schedulePalaceNotices=()=>{};
    function buy(name){
      const i=state.system.shop.push({...SHOP_CATALOG[name],name})-1;
      Game.buyItem(i);return state.inventory.find(it=>it.name===name)
    }
    const choose=name=>Game.useItem(state.inventory.findIndex(it=>it.name===name));
    const knot='同心结',card='邂逅笺',scent='迷魂香';`);
  return f;
}

test('从商城买同心结到行囊赠出，更新好感、宫人关系和帝的唯一宠爱键，不能把赠物当知心',()=>{
  for(const [id,amount,key] of [['许嫔',24,'许嫔'],['兰蕙',32,'兰蕙'],['皇帝',41,'玄帝'],['百灵',7,'百灵']]){
    const {run,json}=shop();
    run(`const token=buy(knot);const before=mlIntimacy(state);choose(knot)`);
    assert.equal(run('choice.page'),'赠结');
    assert.equal(run('state.protagonist.points'),170);
    run("Game.giveKnot('"+id+"');Game.giveKnot('"+id+"')");
    assert.equal(run("relNumOf('"+key+"')"),amount,id);
    assert.equal(run('Object.hasOwn(state.relationships,"皇帝")'),false,id);
    assert.equal(run('mlIntimacy(state)'),run('before'),id);
    assert.deepEqual(json('[state.energy,state.inventory.length,notices.length,state.itemUseTurn]'),[80,0,1,8]);
    assert.match(run('notices[0][0]'),new RegExp('→ '+amount));
    run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
    assert.equal(run("relNumOf('"+key+"')"),amount,id);
  }
});

test('过场、择人取消、同名替换、封顶、跨档和离宫均不扣。快进看本月而非设置',()=>{
  for(const change of ["UI.closeSheet()","cancelInFlight()","state.turn++","state=JSON.parse(JSON.stringify(state))",
    "state.inventory=[{...token}]","state.npcs[a].left=true","state.relationships[a].value=100",
    "state.itemUseTurn=8","phase='EVENT_CHOICE'"]){
    const {run}=shop();
    run("const token=buy(knot);choose(knot);"+change+";Game.giveKnot(a)");
    assert.equal(run('state.inventory[0].count'),1,change);
    assert.equal(run('notices.length'),0,change);
  }
  const {run}=shop();
  run('state.time.fastMonth=true;state.fastPace=false;buy(knot);choose(knot);Game.giveKnot(a);buy(knot);choose(knot);Game.giveKnot(a)');
  assert.equal(run('relNumOf(a)'),26);
  assert.equal(run('state.inventory[0].count'),1);
});

test('择人显示和确认共用身份，旧识可赠，仇恨、未知、冷宫、已故、离开的人无效',()=>{
  const {run,json}=shop();
  for(const page of ['择人','迷香','赠结']){
    const ids=json("courtItemTargets(state,'"+page+"')");
    assert.ok(['皇帝','许嫔','姜常在','兰蕙'].every(id=>ids.includes(id)));
    assert.ok(!['玄帝','薛嫔','宫人甲','崔妃','董嫔','不存在'].some(id=>ids.includes(id)));
    if(page==='赠结'){assert.ok(ids.includes('百灵'));assert.ok(!ids.includes('吕氏'))}
  }
  run("buy(scent);choose(scent);Game.pickIncenseTarget('崔妃')");
  assert.equal(run('state.inventory[0].count'),1);
  run("buy(card);choose(card);Game.pickMeetTarget('不存在')");
  assert.equal(run('state.inventory[1].count'),1);
  assert.ok(!run('state.gardenMeetWhom'));
});

test('邂逅笺只扣所选原件，重复点和选同一人不重耗，取消改选保留原约',()=>{
  const {run,json}=shop();
  run(`const token=buy(card);choose(card);
    const other={...token,count:2};state.inventory.unshift(other);Game.pickMeetTarget(a);Game.pickMeetTarget(a)`);
  assert.deepEqual(json('[token.count,other.count,state.gardenMeetWhom]'),[0,2,'许嫔']);
  run('choose(card);Game.pickMeetTarget(a);confirm=()=>false;Game.pickMeetTarget(b)');
  assert.deepEqual(json('[other.count,state.gardenMeetWhom]'),[2,'许嫔']);
  run('confirm=()=>true;Game.pickMeetTarget(b)');
  assert.deepEqual(json('[other.count,state.gardenMeetWhom]'),[1,'姜常在']);
});

function garden(){
  const f=shop();
  f.run(`state.walkCount=0;state.protagonist.attributes.体质=52;state.gardenMeetWhom=a;
    const jobs=[],errors=[];
    callModel=(msg,opts)=>new Promise((resolve,reject)=>jobs.push({msg,opts,reject,answer:v=>resolve(JSON.stringify(v))}));
    Object.assign(UI,{showBusy(){},hideBusy(){},renderTurnCard(){},flashDeltas(){},markHtml:x=>x,
      syncGlobalBar(){},goHome(){},errCard:text=>errors.push(text)});
    Object.assign(Game,{applySceneBg(){},backHome(){},setChatBg(){},bubble(){},scrollChatEnd(){}});
    const result=(id=a,part={})=>({hasEvent:true,narrative:'你来到园中。',changes:['体质 +30'],
      statePatch:{'protagonist.attributes.体质':82,protagonist:{constitutionBase:85}},
      scene:{who:id,state:'ongoing',where:'御花园',parts:[{type:'say',who:id,text:'今年的木樨开得早。',...part}]}});
    const view=()=>[state.energy,state.walkCount,state.protagonist.attributes.体质,state.protagonist.constitutionBase,state.gardenMeetWhom];`);
  return f;
}

test('预约园中偶遇，错人后可重试；在途重复点重试不会吞掉正确回复，实际只记一次费与一次气血',async()=>{
  const {run,json}=garden();
  const pending=run('Game.gardenWalk()');
  assert.equal(run('jobs.length'),1);
  assert.ok(run('jobs[0].opts.strictReview'));
  assert.deepEqual(json('view()'),[80,0,52,65,'许嫔']);
  run('jobs[0].answer(result(b))');await pending;
  assert.equal(run('errors.length'),1);
  assert.deepEqual(json('view()'),[80,0,52,65,'许嫔']);
  const retry=run('Game.retry()');
  run('Game.retry();Game.gardenWalk()');
  assert.equal(run('jobs.length'),2);
  run('jobs[1].answer(result())');await retry;
  assert.deepEqual(json('view()'),[70,1,53,65,null]);
  run('Game.incidentGo();Game.incidentGo();Game.retry()');
  assert.equal(run('state.npcMeets[a]'),1);
  assert.deepEqual(json('view()'),[70,1,53,65,null]);
});

test('拒见、转述、离宫、临时禁足、接口失败或切档都不能耗掉一次约定和恢复',async()=>{
  for(const mode of ['refusal','quote','exit','sick','reject','abort']){
    const {run,json}=garden();
    const task=run('Game.gardenWalk()');
    if(mode==='exit')run("state.npcs[a].left=true");
    if(mode==='sick')run("state.npcs[a].lifeArc.penaltyUntil=12");
    if(mode==='abort')run("cancelInFlight();state=normalizeState(JSON.parse(JSON.stringify(state)))");
    run(mode==='reject'?"jobs[0].reject(Error('接口超时'))":mode==='quote'?
      "jobs[0].answer(result(a,{type:'quote'}))":mode==='refusal'?
      "jobs[0].answer({hasEvent:false,narrative:'园中无人。',changes:[],statePatch:{}})":"jobs[0].answer(result())");
    await task;
    assert.deepEqual(json('view()'),[80,0,52,65,'许嫔'],mode);
    assert.equal(run('!!Game._pendingEvent'),false,mode);
  }
});

test('本旬恢复看实际次数、疾病、根基和气血上限，高强度活动须引用本旬行事',()=>{
  const {run}=garden();
  run('state.time.fastMonth=true;state.fastPace=false');
  assert.equal(run('gardenWalkRecovery(state)'),2);
  run("state.protagonist.attributes.体质=64");
  assert.equal(run('gardenWalkRecovery(state)'),1);
  run("state.protagonist.constitutionBase=110;state.protagonist.attributes.体质=100");
  assert.equal(run('gardenWalkRecovery(state)'),0);
  run("state.protagonist.attributes.体质=60;logXunAction('马球场·骑射')");
  assert.equal(run("gardenWalkRecovery(state,{strain:true,action:'骑射'})"),2);
  assert.equal(run("gardenWalkRecovery(state,{strain:true,action:'马球场·骑射'})"),0);
  run("state.playerIllness={active:{label:'头风'}}");
  assert.equal(run('gardenWalkRecovery(state)'),0);
  run("delete state.playerIllness;state.walkCount=1");
  assert.equal(run('gardenWalkRecovery(state)'),0);
});

test('常规偶遇遵守当旬冷却，即使候选池空也不拉来不在场的人；暂时受限不作废笺',()=>{
  const {run}=garden();
  run(`state.emperor.lastGardenTurn=state.turn;state.npcs[a].lifeArc.penaltyUntil=12;
    state.npcs[b].left=true;state.npcs[maid].servant.status='已遣出'`);
  assert.equal(run('Game._gardenMeetPick()'),null);
  assert.equal(run('state.gardenMeetWhom'),'许嫔');
  run('state.turn=12');
  assert.equal(run('Game._gardenMeetPick()'),'许嫔');
});

function screen(f,sheet='sheetHiddenFormulaTargets',who='许嫔'){
  const {run}=f;
  run('UI.npcCard=id=>({name:id,role:""})');
  const html=run(`UI.${sheet}()`);
  const onclick=html.match(new RegExp('data-id="'+who+'" onclick="([^"]+)"'))?.[1];
  assert.ok(onclick,sheet+' 应能选中 '+who);
  return ()=>run(`(function(){${onclick}}).call({dataset:{id:'${who}'}})`);
}

test('四种择人实际按钮只认当前人选列表，重新选物、换人、旧档及已关闭的名单不触发下一次操作',()=>{
  for(const [name,sheet] of [['同心结','sheetKnotTargets'],['邂逅笺','sheetMeetTargets'],
    ['迷魂香','sheetIncenseTargets'],['薄霜篆','sheetHiddenFormulaTargets']]){
    const f=shop(),{run,json}=f;
    run(`state.npcs[a].spy={active:true};confirm=()=>true;
      let rounds=0;Game.round1=()=>rounds++;
      const start=()=>{const i=state.inventory.push(${name==='薄霜篆'?
        "{name:'薄霜篆',count:1,hiddenFormula:'incenseWeak',usable:true}":
        "itemFlags({name:'"+name+"',count:1,src:'商城购入'})"})-1;Game.useItem(i)};
      const signature=()=>[state.inventory,state.npcs,state.energy,state.relationships,state.gardenMeetWhom,notices,rounds];
      start()`);
    for(const change of ['start()', 'state.npcs[a]={...state.npcs[a]}', 'state.npcs[a].realName="易名"',
      'Game._targetPick.item.count++','state.turn++','UI.closeSheet()','state=normalizeState(JSON.parse(JSON.stringify(state)))']){
      const click=screen(f,sheet);
      run(change);
      const before=json('signature()');
      click();
      assert.deepEqual(json('signature()'),before,name+' '+change);
      run('start()');
    }
    const click=screen(f,sheet);
    const count=run('state.inventory.length');
    click();click();
    if(name==='迷魂香')assert.equal(run('rounds'),1);
    else assert.equal(run('state.inventory.length'),count-1,name);
  }
});

test('密用核对方名、状态、在岗眼线和精力。取消可再选，拒绝和旧单均不预扣',()=>{
  const f=shop(),{run,json}=f;
  run(`const agent=state.npcs[a].spy={active:true};
    const formula={name:'薄霜篆',count:2,hiddenFormula:'incenseWeak',usable:true};
    const begin=()=>{state.inventory=[{...formula}];Game.useItem(0)};
    const cost=HIDDEN_FORMULA_USE_COST;begin();confirm=()=>false`);
  const click=screen(f);click();
  assert.deepEqual(json('[state.inventory[0].count,state.energy]'),[2,80]);
  run('confirm=()=>true;agent.exposed=true');click();
  run('agent.exposed=false;state.energy=cost-1');click();
  assert.deepEqual(json('[state.inventory[0].count,state.energy,state.npcs[a].secretFormulaEffects]'),[2,run('cost')-1,null]);
  run('state.energy=80');
  for(const patch of ["{name:'孤烬丸'}","{hiddenFormula:'medicineDeath'}",'{count:0}',"{pieceId:'K0'}",'{displayed:true}',
    '{pawned:true}','{plotId:"案"}','{mat:true}','{equipped:true}','{durable:true}','{usable:false}']){
    run('state.inventory=[{...formula,...'+patch+'}]');
    assert.equal(run('applyHiddenFormula(state.inventory[0],a)'),false,patch);
  }
  run('begin();state.energy=Infinity');
  assert.equal(run('applyHiddenFormula(state.inventory[0],a)'),false);
  run('state.energy=cost;begin();confirm=()=>false');
  const okay=screen(f);
  okay();run('confirm=()=>true');okay();okay();
  assert.deepEqual(json('[state.inventory[0].count,state.energy,agent.poisonAssisted,state.npcs[a].secretFormulaEffects.weak.left]'),[1,0,true,3]);
});
