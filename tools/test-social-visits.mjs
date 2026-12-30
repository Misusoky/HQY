import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function fixture(){
  const c=vm.createContext({console,document:{documentElement:{dataset:{}},querySelectorAll:()=>[],querySelector:()=>null,addEventListener(){}},
    window:{addEventListener(){}},location:{search:''},navigator:{},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
  const run=x=>vm.runInContext(x,c);
  for(const f of ['content','rules','wardrobe','social-visits','storage','model','ui','game'])
    vm.runInContext(readFileSync('js/'+f+'.js','utf8'),c,{filename:f});
  run(`
    state={turn:4,time:{era:'景和',year:1,month:3,xun:'上旬'},energy:80,world:{residence:'长信宫侧殿',emperor:{name:'周明'}},emperor:{},
      protagonist:{name:'谢明珠',rank:'贵人',attributes:{忌惮:20}},
      npcs:{冯常在:{name:'冯常在',realName:'冯兰',rank:'常在',known:true,location:'春和殿',profile:{traits:['好胜']}},陆美人:{name:'陆美人',rank:'美人',known:true,palace:'绮云宫'}},
      relationships:{冯常在:{type:'好感',value:65},陆美人:{type:'好感',value:40}},
      dressLayers:{top:'wardrobe-001',skirt:'jiangxiu-skirt'},inventory:['松子酥','绿豆糕','桂花茶','栗子羹','杏仁饼'].map(name=>({name,kind:'食物',count:2})),
      pending:[],plots:[],factions:[],npcLife:{news:[]},plotMeta:{},xunBook:{turn:4,snap:{},actions:[]}};
    phase='FOCUS_SELECT';
    const calls=[],notices=[],rng=[];
    Math.random=()=>rng.shift()??0;
    toast=t=>notices.push(t);syncActionState=()=>{};persistCurrent=()=>true;
    UI.renderSheet=()=>{};UI.closeSheet=()=>{};UI.updateStatusbar=()=>{};UI.actResult=(...args)=>notices.push(args);
    UI.flashDeltas=()=>{};logXunAction=()=>{};ensureXunBook=()=>state.xunBook;
    Game.round1=(...args)=>calls.push(args); Game.homeLocation=()=>state.world.residence;
    Game.offerGateVisit=(who,cb,opts)=>{globalThis.gate={who,cb,opts};return true}
    const book=()=>SocialVisits.pending(state)[0]; const offer=()=>SocialVisits.offer({id:'陆美人',kind:'consort',reasonKind:'familiar'},()=>{});
  `);
  return run;
}
test('发帖先按数值和近况判定，仅落待办；不立即调模型',()=>{
 const run=fixture();
 const healthy=run("SocialVisits.chance('冯常在','home')");
 run("state.npcs.冯常在.lifeArc={postpartumUntil:8}");
 assert.ok(run("SocialVisits.chance('冯常在','home')")<healthy);
 run("Game.inviteNpc('冯常在','home')");
 assert.equal(run('calls.length'),0);assert.equal(run('state.energy'),75);assert.equal(run('book().status'),'booked');
 assert.match(run('SocialVisits.ledger(state)'),/与冯常在之约.*本旬赴约/);
 assert.match(run('UI.sheetPendingDetail(book().id)'),/备食 · 0\/4.*赴约/s);
 run("Game.inviteNpc('陆美人','garden')");assert.equal(run('SocialVisits.pending(state).length'),1);
});
test('婉拒不产生赴约待办，不调用模型',()=>{
 const run=fixture();run("rng.push(.99);Game.inviteNpc('冯常在','garden')");
 assert.equal(run('state.socialVisits[0].status'),'declined');assert.equal(run('SocialVisits.pending(state).length'),0);assert.equal(run('calls.length'),0);
});
test('NPC递帖的地点与答复一致：应约、婉辞、读档、本人赴约',()=>{
 const run=fixture();run('offer()');
 assert.equal(run('book().status'),'offered');assert.equal(run('calls.length'),0);
 assert.match(run('gate.opts.text'),/陆美人.*约/);
 run('gate.cb(true)');assert.equal(run('book().status'),'booked');
 run('state=JSON.parse(JSON.stringify(state));SocialVisits.normalize(state)');
 assert.match(run('UI.sheetPendingDetail(book().id)'),/与陆美人之约/);
 run('SocialVisits.attend(book().id)');assert.equal(run('calls.length'),1);
 assert.match(run('calls[0][0]'),/御花园.*赏花/);
 assert.equal(run('calls[0][3].socialAppointment.who'),'陆美人');
 assert.equal(run('book().status'),'booked'); // 直到真实开场被接纳
 assert.equal(run('SocialVisits.commit(calls[0][3].socialAppointment)'),true);
 assert.equal(run('SocialVisits.commit(calls[0][3].socialAppointment)'),false);
 const second=fixture();second('offer();gate.cb(false)');
 assert.equal(second('SocialVisits.pending(state).length'),0);
 assert.equal(second("relNumOf('陆美人')"),40);
});
test('住处小聚最多四道、预备不扣、开场成功只消耗一次，重载保留',()=>{
 const run=fixture();run("Game.inviteNpc('冯常在','home');for(let i=0;i<5;i++)SocialVisits.toggleFood(book().id,i)");
 assert.equal(run('book().food.length'),4);assert.equal(run('state.inventory.map(x=>x.count).join()'),'2,2,2,2,2');
 assert.match(run('UI.sheetPendingDetail(book().id)'),/备食 · 4\/4/);
 run('state=JSON.parse(JSON.stringify(state));SocialVisits.normalize(state);SocialVisits.attend(book().id)');
 assert.match(run('calls[0][0]'),/松子酥、绿豆糕、桂花茶、栗子羹/);
 assert.doesNotMatch(run('calls[0][0]'),/杏仁饼/);
 assert.equal(run('state.inventory.map(x=>x.count).join()'),'2,2,2,2,2');
 run('SocialVisits.commit(calls[0][3].socialAppointment);SocialVisits.commit(calls[0][3].socialAppointment)');
 assert.equal(run('state.inventory.map(x=>x.count).join()'),'1,1,1,1,2');
 assert.equal(run('state.socialVisits[0].served.length'),4);
});
test('物品已另用不得凭空上菜，重新核对后才赴约',()=>{
 const run=fixture();run("Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);state.inventory.shift();SocialVisits.attend(book().id)");
 assert.equal(run('calls.length'),0);assert.equal(run('book().food.length'),0);
 run('SocialVisits.attend(book().id)');assert.equal(run('calls.length'),1);
});
test('当旬末失约只扣一次好感，性格决定幅度并留下可触发的回访',()=>{
 const run=fixture();run("Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);SocialVisits.expire(state);SocialVisits.expire(state)");
 assert.equal(run("relNumOf('冯常在')"),61);
 assert.equal(run('state.inventory[0].count'),2);
 assert.equal(run('SocialVisits.pending(state).length'),0);
 run('state.turn++;');assert.match(run('SocialVisits.rebuke(state).reason'),/失了她的.*之约/);
 run('SocialVisits.markRebuke(SocialVisits.rebuke(state))');assert.equal(run('SocialVisits.rebuke(state)'),null);
});
test('未答复、已赴约或当事人故去不当成失约扣分',()=>{
 const run=fixture();run('offer();SocialVisits.expire(state)');
 assert.equal(run("relNumOf('陆美人')"),40);
 const r2=fixture();r2("Game.inviteNpc('冯常在','tea');SocialVisits.attend(book().id);SocialVisits.commit(calls[0][3].socialAppointment);SocialVisits.expire(state)");
 assert.equal(r2("relNumOf('冯常在')"),65);
 const r3=fixture();r3("Game.inviteNpc('冯常在','garden');state.npcs.冯常在.dead=true;SocialVisits.expire(state)");
 assert.equal(r3("relNumOf('冯常在')"),65);
});
test('宫务的待布局红点持久到案结，与宴席红点独立',()=>{
 const run=fixture();run(`const badges={};document.querySelectorAll=()=>[{toggleAttribute:(k,v)=>badges[k]=v,setAttribute:(k,v)=>badges[k]=v}];pendingResponse=()=>({});UI.syncFestivalBadge()`);
 assert.equal(run("badges['data-response-pending']"),true);
 assert.match(run("badges['aria-label']"),/待应对的布局/);
 run('pendingResponse=()=>null;UI.syncFestivalBadge()');assert.equal(run("badges['data-response-pending']"),false);
});

test('好感零也可正常相邀；亲近更容易、结怨不应约、近况不重复压低成算',()=>{
  const run=fixture();
  run("state.protagonist.rank='美人';state.relationships.陆美人.value=0");
  const neutral=run("SocialVisits.chance('陆美人','garden')");
  assert.ok(neutral>=0.4&&neutral<=0.55);
  run("state.relationships.陆美人.value=30");
  const familiar=run("SocialVisits.chance('陆美人','tea')");
  assert.ok(familiar>neutral&&familiar>=0.6);
  run("state.relationships.陆美人.value=70");
  assert.ok(run("SocialVisits.chance('陆美人','home')")>=0.8);
  run("state.npcs.陆美人.lifeArc={postpartumUntil:8,pregnancy:{due:5}};state.npcs.陆美人.note='忙';");
  assert.ok(run("SocialVisits.chance('陆美人','home')")>=0.6);
  run("state.relationships.陆美人.value=-25");
  assert.equal(run("SocialVisits.chance('陆美人','home')"),0);
  run("state.relationships.陆美人.value=30;state.npcs.陆美人.status='禁足'");
  assert.equal(run("SocialVisits.chance('陆美人','garden')"),0);
});
test('恰有五点精力可发一帖，四点不可递',()=>{
  const run=fixture();
  run("state.energy=4;Game.inviteNpc('冯常在','garden')");
  assert.equal(run('state.energy'),4);
  run("state.energy=5;Game.inviteNpc('冯常在','garden')");
  assert.equal(run('state.energy'),0);
  assert.equal(run('book().status'),'booked');
});

test('现居和实职入册，自定义位号、改封、临时禁足、长期退场与无主旧称分开',()=>{
  const r=fixture();
  r(`Object.assign(state.npcs,{
    玉人:{name:'冯玉人',known:true,rank:'正五品 玉人'},
    胡皇后:{name:'胡明玉',known:true,rank:'正五品 贵人'},
    郑才人:{name:'郑才人',known:true,rank:'正一品 皇后',topGrant:{office:'中宫'}},
    陈嫔:{name:'陈嫔',known:true,rank:'侍卫'},
    冯妃:{known:true,rank:'妃',left:true},
    从前:{known:false,rank:'常在'},
    遗存:{rank:'常在'}});
    Object.assign(state.relationships,{旧贵人:12,从前:10,遗存:9});
    const listed=who=>inviteCandidates().some(c=>c.id===who);
    state.npcs.陆美人.note='听说有人被禁足';`);
  for(const who of ['玉人','胡皇后','陆美人','遗存'])assert.ok(r('listed("'+who+'")'),who);
  for(const who of ['旧贵人','从前','冯妃','陈嫔','郑才人'])assert.equal(r('listed("'+who+'")'),false,who);
  r("state.emperor.absence={reason:'出巡'};state.npcs.陆美人.lifeArc={penaltyUntil:5}");
  assert.equal(r("listed('皇帝')||listed('陆美人')"),false);
  r("state.turn=5;state.emperor.absence=null;state.world.emperor.dead=true");
  assert.equal(r("listed('皇帝')"),false);
  assert.equal(r("listed('陆美人')"),true);
  assert.equal(r("SocialVisits.chance('皇帝')"),0);
});

test('门房的旧答复不追到重载后的原帖，换人后不会向新住客记失约',()=>{
  const r=fixture();
  r(`state.npcs.陆美人.realName='陆青';offer();const key=book().id;
    state=JSON.parse(JSON.stringify(state));SocialVisits.normalize(state);
    gate.cb(true);gate.cb(false);`);
  assert.equal(r('book().status'),'offered');
  assert.equal(r("SocialVisits.answer(key,'false')"),false);
  assert.equal(r('SocialVisits.answer(key,true)'),true);
  r("state.npcs.陆美人.realName='陆霞';SocialVisits.expire(state)");
  assert.equal(r("SocialVisits.get(state,key).status"),'cancelled');
  assert.equal(r("relNumOf('陆美人')"),40);
  assert.equal(r("SocialVisits.get(state,key).rebuke"),undefined);
});

test('同帖的已赴、已拒或已撤副本优先于待赴记录，同期旧档缺发帖标志也不重发',()=>{
  for(const status of ['attended','declined','cancelled','missed']){
    const r=fixture();
    r(`Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);
      state.socialVisits.push({...book(),who:'冯兰',status:'${status}'});delete state.inviteTurn;
      SocialVisits.normalize(state);SocialVisits.normalize(state);Game.inviteNpc('陆美人','tea');SocialVisits.expire(state);`);
    assert.equal(r("state.socialVisits.length"),1,status);
    assert.equal(r('state.socialVisits[0].status'),status);
    assert.equal(r("state.energy"),75);
    assert.equal(r('state.socialVisits[0].food.length'),0);
    assert.equal(r("relNumOf('冯常在')"),65);
  }
});

test('赴约回包须认原人、原地点、原选择、可用食物和原帖，错误状态一份也不先扣',()=>{
  for(const cmd of [
    "state.npcs.冯常在.realName='冯悦'",
    "state.npcs.冯常在={...state.npcs.冯常在}",
    "state.npcs.冯常在.left=true",
    "state.world.residence='延平宫正殿'",
    "state.npcLife.downfall={cold:true}",
    "state.inventory[1]={...state.inventory[1]}",
    "state.inventory[1].displayed=true",
    "state.inventory[1].hiddenFormula=true",
    "state.inventory[1].plotId='p10'",
    "state.inventory[1].count=1.5",
    "book().food.pop()",
    "state=JSON.parse(JSON.stringify(state))",
    "account.food[1]=account.food[0]",
    "account.who='陆美人'",
    "account.where='别院'",
    "book().kind='tea'"
  ]){
    const r=fixture();
    r(`Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);SocialVisits.toggleFood(book().id,1);
      SocialVisits.attend(book().id);const account=calls[0][3].socialAppointment;`);
    assert.equal(r("SocialVisits.canCommit(account)"),true);
    r(cmd);
    assert.equal(r("SocialVisits.canCommit(account)"),false,cmd);
    assert.equal(r("SocialVisits.commit(account)"),false,cmd);
    assert.equal(r("state.inventory[0].count"),2,cmd);
    assert.equal(r("book().status"),'booked',cmd);
  }
});

test('同名物件不吃到物证、陈设或信物，召见与原帖不能混用，场景地点不可偷换',()=>{
  const r=fixture();
  r(`const item=state.inventory[0];state.inventory.unshift({...item,plotId:'证物'},{...item,pieceId:'K1'},{...item,displayed:true});
    Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);SocialVisits.attend(book().id);
    const account=calls[0][3].socialAppointment,dialogue='今日与您相约，来讨杯茶。';
    const check=(where,who='冯常在')=>({hasEvent:true,scene:{state:'ongoing',where,who,
      parts:[{type:'say',who,text:dialogue}],openingClaim:{kind:'summons',who,quote:dialogue}}});`);
  assert.match(r("Game.appointmentSceneIssue(check('御花园'),account)"),/地点/);
  assert.match(r("Game.appointmentSceneIssue(check(account.where,'陆美人'),account)"),/本人/);
  assert.equal(r("Game.appointmentSceneIssue(check(account.where),account)"),'');
  assert.match(r("Game.visitOpeningClaimIssue(check(account.where),'冯常在',{socialAppointment:account})"),/传召/);
  assert.equal(r("SocialVisits.commit(account)"),true);
  assert.equal(r("state.inventory.slice(0,4).map(x=>x.count).join()"),'2,2,2,1');
  assert.equal(r("SocialVisits.commit(account)"),false);
});

test('公开试玩回归：真正的赴约生成失败保留重试，读档后不计爽约，成功只兑现一次',()=>{
  const run=fixture();run("Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);SocialVisits.attend(book().id)");
  assert.equal(run("SocialVisits.markOpeningFailure(calls[0][3].socialAppointment)"),true);
  assert.equal(run('book().status'),'booked');
  assert.match(run('SocialVisits.details(book())'),/不计失约/);
  run('state=JSON.parse(JSON.stringify(state));SocialVisits.normalize(state)');
  assert.equal(run('book().openingFailed'),true);
  run('SocialVisits.expire(state)');
  assert.equal(run('state.socialVisits[0].status'),'cancelled');
  assert.equal(run("relNumOf('冯常在')"),65);
  assert.equal(run('state.inventory[0].count'),2);
  const retry=fixture();retry("Game.inviteNpc('冯常在','home');SocialVisits.toggleFood(book().id,0);SocialVisits.attend(book().id);SocialVisits.markOpeningFailure(calls[0][3].socialAppointment);SocialVisits.attend(book().id)");
  assert.equal(retry('SocialVisits.commit(calls[1][3].socialAppointment)'),true);
  assert.equal(retry('state.socialVisits[0].openingFailed'),undefined);
  assert.equal(retry('state.socialVisits[0].status'),'attended');
  assert.equal(retry('state.inventory[0].count'),1);
  assert.equal(retry('SocialVisits.commit(calls[1][3].socialAppointment)'),false);
});
