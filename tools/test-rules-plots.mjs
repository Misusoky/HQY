import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function sample(){
  const f=fixture();
  f.run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};checkPlotNotices=()=>{};
    state.factions=[];state.plots=[];state.secrets=[];state.pending=[];state.protagonist.points=0;
    const friend=Object.keys(state.npcs).find(id=>isConsortNpc(id,state.npcs[id]));
    const make=(id,title)=>({id,title,stage:'进行中',next:'回禀原委',tie:'问安',goal:'查清底细',investigation:true});
    const q='库门登记的时辰与落款相合。';
    const post=(plots,narrative=q,text='')=>{const p={narrative,statePatch:{plots}};
      applyPatch(settlementPatch(p,null,{opts:{mode:{text}}}),new Set([friend]))};
    const finish=(id,extra={})=>({id,stage:'已兑现',note:'已核清',evidence:q,...extra});
    const load=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  return f;
}

test('两条原单独立核对，乱序重复和跨旬读档不会重开奖励或销错单',()=>{
  const {run,json}=sample();
  run(`state.plots.push(make('A','库门启闭'),make('B','晨昏点卯'));
    post([finish('A'),finish('A'),finish('B',{evidence:'全簿无误。'}),{id:'A',stage:'进行中'}]);`);
  assert.deepEqual(json('state.plots.map(p=>[p.id,p.stage,!!p.paid])'),[['A','已兑现',true],['B','进行中',false]]);
  assert.equal(run('state.protagonist.points'),10);
  run(`load();state.turn++;post([{id:'A',stage:'进行中'},finish('A'),finish('B')]);load();post(finish('B'))`);
  assert.equal(run('state.protagonist.points'),20);
  assert.equal(run('activePlots().length'),0);
});

test('复述历史、作废、原单改号与虚构暗流都不发放积分',()=>{
  const {run,json}=sample();
  run(`state.plots=[make('A','库门启闭'),{...make('S','另案'),schemeId:'S'}];
    post([{id:'A',stage:'已作废',evidence:q},{...make('Z','库门启闭')},
      {id:'D',stage:'进行中',schemeId:'伪造',title:'改写'},finish('S'),finish('extra')]);
    post([{id:'A',stage:'进行中'},finish('A')]);`);
  assert.deepEqual(json('state.plots.map(x=>[x.id,x.stage])'),[['A','已作废'],['S','进行中']]);
  assert.equal(run('state.protagonist.points'),0);
});

test('用原话核查查证来意，普通闲话里的词不会决定事项性质或派系输赢',()=>{
  const {run,json}=sample();
  run(`post([make('x','应承旧事'),{...make('y','随行'),request:'等我回来再问'},
      {...make('z','我想把那桩旧事看个明白'),request:'带上前日的簿子'},
      {...make('k','她说不必去查账'),investigation:false}],q,'请带上前日的簿子。');
    const row=state.plots[0];
    state.factions=[{name:'兰台',leader:friend,members:[],attitude:'压制',stepPlotId:row.id,esc:0}];
    state.npcs[friend].fear=80;
    post(finish(row.id,{outcome:'landed',note:'那桩旧事虽败露，今日仍然得手。'}));`);
  assert.deepEqual(json('state.plots.map(p=>p.id)'),['z','k']);
  assert.equal(run('state.factions[0].esc'),1);
});

test('查证线严核出处、当前原单和持有人，不按人名抽取别的秘密',()=>{
  const {run,json}=sample();
  run(`state.plots=[make('A','库门启闭')];const known=secretAdd(friend,'与此案无关的旧事','旧事');
    const proposed={who:friend,text:'登记的时辰与落款相合',kind:'旧事',plotId:'A',verified:true,quote:q,source:'document'};
    const discover=(data,ids=['A'])=>settlePlotDiscoveries({narrative:q,statePatch:{secrets:{add:[data]}}},null,ids);
    applyPatch({secrets:{learn:[{who:friend}],use:[known.id]}});`);
  for(const expr of ["{...proposed,verified:false}","{...proposed,source:'rumor'}","{...proposed,plotId:'other'}",
    "{...proposed,quote:'未见的密信'}","{...proposed,text:known.text}","{...proposed,who:'虚构人物'}","{...proposed,source:'witness'}"]){
    assert.equal(run('discover('+expr+').length'),0);
  }
  assert.equal(run("discover(proposed,[]).length"),0);
  assert.equal(run("discover(proposed).length"),1);
  run('load()');
  assert.equal(run("discover(proposed).length"),0);
  assert.deepEqual(json('state.secrets.map(s=>[s.learned,s.used,s.source?.plotId])'),[[false,false,null],[true,false,'A']]);
  assert.equal(run("state.secrets[1].source.quote"),'库门登记的时辰与落款相合。');
});

test('收场从已展示的本人证词取证，转述、拟写的收场台词和非本案都不授予证据',()=>{
  const {run}=sample();
  run(`state.plots.push(make('A','库门启闭'));
    sceneCtx={who:friend,plotId:'A',cast:[friend],lines:[
      {who:'me',text:'是你亲历的么？',listener:friend},
      {who:'npc',name:friend,text:q,rumor:true,evidence:[{type:'say',text:q,to:'player'}]}]};
    const close=()=>{const p={scene:{state:'resolve',who:friend,parts:[{who:friend,type:'say',text:q}]},
      statePatch:{secrets:{add:[{who:friend,witness:friend,source:'witness',text:'登记的时辰与落款相合',
        verified:true,kind:'旧事',quote:q,plotId:'A'}]}}};guardDialoguePatch(p,sceneCtx);
      return settlePlotDiscoveries(p,sceneCtx)};
  `);
  assert.equal(run('close().length'),0);
  run("delete sceneCtx.lines[1].rumor;sceneCtx.plotId='B'");
  assert.equal(run('close().length'),0);
  run("sceneCtx.plotId='A'");
  assert.equal(run('close().length'),1);
  assert.equal(run('state.secrets[0].source.witness===friend'),true);
  assert.equal(run('close().length'),0);
});

function deadline(){
  const f=sample();
  f.run(`state.turn=40;state.time={era:'景安',year:3,month:4,xun:'上旬'};
    const now=xunSerial(state.time),due={...make('A','库门启闭'),latest:now,dueText:'本旬',touch:now-2};
    const late={...make('B','晨昏点卯'),touch:now-9};
    const miss={t:'白瓷砚',touch:state.turn-9};
    state.pending=[miss];state.plots=[due,late];
    const adj={due:[due],overdue:[],before:{A:'本旬'},stale:[late],pendStale:[miss]};
    UI.renderTurnCard=()=>{};UI.updateStatusbar=()=>{};
    const open=()=>finalize({hasEvent:true,scene:{state:'ongoing',who:friend},narrative:q,changes:[],
      statePatch:{plots:[finish('A'),finish('B')]}},{focus:'旬首',adj,opts:{_lifeOpening:true}});
    const respond=()=>sceneCtx={who:friend,plotId:'A',cast:[friend],round:1,ledger:[],lines:[
      {who:'me',text:'请把簿子给我看看。'},{who:'npc',name:friend,text:q}]};
    const close=(plots=[],again='')=>{const p={hasEvent:false,scene:{state:'resolve'},narrative:again,changes:[],
      statePatch:{plots}};guardDialoguePatch(p,sceneCtx);finalize(p,{focus:'旬首',choice:'剧情应对',adj})};
    const status=()=>[...state.plots.map(p=>p.stage),state.protagonist.points];`);
  return f;
}

test('到期事项等玩家接话后结算。开场不能抢兑或销账，收场同一原单只发一次',()=>{
  const {run,json}=deadline();
  run('open()');
  assert.deepEqual(json('status()'),['进行中','进行中',0]);
  assert.deepEqual(json('[late.staleMiss||0,miss.staleMiss||0]'),[0,0]);
  run("respond();close([finish('A')]);close([finish('A')])");
  assert.deepEqual(json('status()'),['已兑现','进行中',10]);
  assert.deepEqual(json('[late.staleMiss,miss.staleMiss]'),[1,1]);
});

test('拖延改期必须有可换算的未来期限，未处理的到期条目按原规则错过，旧话不能改判',()=>{
  for(const [dueText,stage] of [['下旬','进行中'],['换个日子','已作废'],['本旬','已作废']]){
    const {run}=deadline();
    run("open();respond();close([{id:'A',note:'管事请延后核验。',evidence:q,dueText:'"+dueText+"'}])");
    assert.equal(run('due.stage'),stage,dueText);
    assert.equal(run('state.protagonist.points'),0);
  }
  const {run}=deadline();
  run("open();respond();sceneCtx.proofEnd=1;close([finish('A')],q)");
  assert.equal(run('due.stage'),'已作废');
});

test('未应对的旧派系步骤只在收场落地一次，陈年事项每旬只累积一次未理会，读档不重计',()=>{
  const {run,json}=deadline();
  run(`due.factionId='兰台';
    state.factions=[{name:'兰台',leader:friend,members:[],step:'按下报呈',stepPlotId:'A',attitude:'压制',esc:0}];
    open()`);
  assert.equal(run('state.factions[0].esc'),0);
  run('respond();close();close()');
  assert.deepEqual(json('[state.factions[0].esc,state.factions[0].stepPlotId,due.stage,state.protagonist.points]'),[1,'','已兑现',0]);
  run('load();autoExpireStalePlots(adj)');
  assert.equal(run("state.plots.find(p=>p.id==='B').staleMiss"),1);
  run('for(let i=0;i<2;i++){state.turn++;autoExpireStalePlots(adj);autoExpireStalePlots(adj)}');
  assert.equal(run("state.plots.find(p=>p.id==='B').stage"),'已作废');
});

function incident(){
  const f=deadline();
  f.run(`Object.assign(Game,{applySceneBg(){},setChatBg(){},bubble(){},quoteBubble(){},scrollChatEnd(){}});
    Object.assign(UI,{markHtml:x=>x,closeSheet(){},syncGlobalBar(){},renderSheet(){},showBusy(){},hideBusy(){},actResult(){},errCard(){}});
    const packet=(plotIds)=>({scene:{state:'ongoing',plotIds,who:friend,where:'御花园',parts:[
      {type:'say',who:friend,text:'难得碰面，你也来走走？'}]},hasEvent:true,changes:[],narrative:'',statePatch:{}});
    const arrive=(opts,judgment,ids)=>{const p=packet(ids);
      bookSceneAgenda(p,openingPlotPlan(state,opts,judgment),judgment,'旬首');
      Game.showIncident(p);Game.incidentGo();Game.incidentGo();return p};
    const active=()=>[phase,sceneCtx.plotId,sceneCtx.plotIds,sceneCtx.brief.kind,scenePlotAsk(sceneCtx)];`);
  return f;
}

test('旬首按实际出场事项决定简报，重入不退场。普通单见、暗流、宴席不承接别场原单',()=>{
  const {run,json,node}=incident();
  run(`arrive({_xunPop:true},adj,['B','B','非原单'])`);
  assert.deepEqual(json('active().slice(0,4)'),['EVENT_CHOICE','B',['B'],'plot']);
  assert.match(node('#incTitle').innerHTML,/晨昏点卯/);
  assert.doesNotMatch(run('active()[4]'),/玩家选「去办」/);
  assert.doesNotMatch(run('sceneCtx.brief.question'),/谁在阻止|失去什么/);
  run(`Game.openScene(packet(['B']))`);
  assert.deepEqual(json('active()'),['EVENT_CHOICE','',[],'social','']);
  for(const situation of ["{...adj,schemeFire:[{who:friend}]}","{...adj,fest:{name:'赏花'}}"]){
    assert.equal(run('openingPlotPlan(state,{},'+situation+').refs.length'),0);
  }
});

test('一场承接多条原单，错号、错证、被谈及但未承接的条目不跟着改动',()=>{
  const {run,json}=incident();
  run(`state.plots.push(make('C','核对印章'));
    arrive({_xunPop:true},adj,['A','B','C']);
    sceneCtx.dialogueAction=true;
    const second='宫门点卯已毕。';
    sceneCtx.lines.push({who:'npc',name:friend,text:q},{who:'npc',name:friend,text:second});
    const p={changes:[],statePatch:{plots:[finish('A'),finish('B',{evidence:second}),
      finish('C'),{id:'C',next:'改换下一步'}]}};
    guardDialoguePatch(p,sceneCtx);
    applyPatch(settlementPatch(p),new Set([friend]));`);
  assert.deepEqual(json('sceneCtx.plotIds'),['A','B']);
  assert.deepEqual(json('status()'),['已兑现','已兑现','进行中',20]);
  assert.equal(run('state.plots[2].next'),'回禀原委');
});

test('原单未指定时，只有一条独立到期的旬首可自动承接，闲聊、疑似相关的引线均不强绑',()=>{
  const {run}=incident();
  assert.equal(run('openingPlotPlan(state,{_xunPop:true},adj).required'),null);
  assert.equal(run("openingPlotPlan(state,{_xunPop:true},{due:[due]}).required===due"),true);
  assert.equal(run("openingPlotPlan(state,{leadIds:['A']},{}).required"),null);
  run("arrive({leadIds:['A']},{},['B'])");
  assert.equal(run("sceneCtx.plotId"),'');
});

test('有期限的传闻仍能追查，办理入口只显示实际行动，已完和旧专案不再能操作',()=>{
  const {run}=incident();
  run("due.rumor=true;due.next='带去玉佩';state.inventory.push({name:'玉佩',count:1})");
  const view=()=>run("UI.sheetPlotDetail('A')");
  assert.match(view(),/开始追查/);
  assert.doesNotMatch(view(),/Game\.plotAct/);
  run("Game.plotChase('A')");
  assert.match(view(),/去办/);
  assert.doesNotMatch(view(),/交出玉佩/);
  assert.equal(view().match(/Game\.plotAct/g)?.length,1);
  for(const flag of ["due.schemeId='暗流'","delete due.schemeId;due.stage='已兑现'","due.stage='已作废'"]){
    run(flag);
    assert.doesNotMatch(view(),/Game\.(?:plotAct|plotChase|plotDefer)|UI\.dropPlot/);
  }
});

test('去办不预扣、不把作废的回包移给新单，卡片与自由对白都不能凭收尾旁白办结',async()=>{
  for(const mode of ['ok','closed','replaced','wrong','cancel']){
    const {run,json}=incident();
    run(`state.energy=70;const energy=focusEnergyCost('宫务');
      let respondTo,asked,failed='';
      callModel=async(msg,o)=>{asked=msg;return new Promise(done=>respondTo=p=>done(JSON.stringify(p)))};
      Game.handleCallErr=e=>{failed=e.message};Game.errBackHome=()=>{phase='FOCUS_SELECT'};
      const promise=Game.plotAct('A')`);
    assert.equal(run('state.energy'),70);
    assert.match(run('asked'),/本场原单/);
    if(mode==='closed')run("due.stage='已作废'");
    if(mode==='replaced')run('state.plots[0]={...due}');
    if(mode==='cancel')run('cancelInFlight()');
    run(mode==='wrong'?"respondTo({narrative:q,hasEvent:false,statePatch:{plots:[finish('A')]}})":"respondTo(packet(['B']))");
    await run('promise');
    assert.equal(run('state.energy'),mode==='ok'?run('70-energy'):70,mode);
    assert.equal(run('state.protagonist.points'),0,mode);
    if(mode==='ok'){
      run('Game.incidentGo()');
      assert.deepEqual(json('active().slice(1,3)'),['A',['A']]);
      assert.match(run('active()[4]'),/玩家选「去办」/);
      assert.equal(run("plotChangesFor({narrative:q,statePatch:{plots:[finish('A')]}},sceneCtx).length"),0);
    }
    if(mode==='wrong')assert.ok(run('failed'));
  }
});

test('宫务期限和旬首裁决互认，整月上下旬同场到期，远期和纯传闻不催办',()=>{
  for(const fast of [true,false]){
    const {run,json}=deadline();
    run(`state.time.fastMonth=${fast};state.time.xun='下旬';const serial=xunSerial(state.time);
      state.pending=[];state.schemes=[];
      const items=[{latest:serial-2},{latest:serial-1},{latest:serial},{latest:serial+7},
        {latest:null,rumor:true},{latest:null}].map((data,i)=>({...make('Z'+i,'案'+i),earliest:serial-10,touch:serial-9,...data,dueText:''}));
      state.plots=items;
      const tri=adj=>[adj.overdue,adj.due,adj.stale].map(list=>list.map(x=>x.id));
      const shown=plotUrgency(),planned=adjudicatePlots(true)`);
    assert.deepEqual(json('tri(shown)'),fast?[['Z0'],['Z1','Z2'],['Z5']]:[['Z0','Z1'],['Z2'],['Z5']]);
    assert.deepEqual(json('tri(planned)'),json('tri(shown)'));
    assert.doesNotMatch(run("UI.plotRow(items[3],shown)+UI.plotRow(items[4],shown)"),/搁置发酵|将到期|已逾期|还剩|本旬截止|迫在眉睫|办理中|长远目标|传闻/);
    assert.match(run("UI.sheetPlotDetail('Z1')"),fast?/本旬截止/:/已逾期 1 旬/);
    assert.match(run("UI.plotRow(items[1],shown)"),fast?/本旬截止/:/已逾期 1 旬/);
  }
});

test('同题异事按原单号保留，同号以终态和已发奖记录为准，损坏的重复旧行不触发补奖',()=>{
  for(const reverse of [false,true]){
    const {run,json}=sample();
    run(`const first=make('A','同日交接'),other={...make('B','同日交接'),goal:'送到太医院'};
      state.plots=[first,other,{...first,stage:'已兑现',note:'已经核对',touch:7},
        {...first,stage:'已兑现',paid:true,paidXun:8,note:'已交接'},
        make('C','不曾相见'),{...make('C','不曾相见'),stage:'已作废'},
        make('D','尚存虚行'),{...make('D','尚存虚行'),stage:'已兑现'}];
      if(${reverse})state.plots.reverse();
      applyPatch({plots:[]});load();load();post([finish('A'),finish('C'),finish('D')]);
      const list=()=>state.plots.map(p=>[p.id,p.stage,p.paidXun||0]).sort()`);
    assert.deepEqual(json('list()'),[['A','已兑现',8],['B','进行中',0],['C','已作废',0],['D','已兑现',0]]);
    assert.equal(run('state.protagonist.points'),0);
    assert.equal(run("state.plots.find(p=>p.id==='A').note"),'已交接');
    run("post(finish('B'));load();post(finish('B'))");
    assert.equal(run('state.protagonist.points'),10);
  }
});

test('新立、补缺与改期不得篡改原单，换号重报不占容量，坏阶段不算进展或抢走积分',()=>{
  const {run,json}=sample();
  run(`const old={...make('A','书信交接'),win:'当面看过落款',line:'敌对',touch:1};
    state.plots=[old];
    const another={...old,id:'B',goal:'请另一位宫人交还书信',investigation:false};
    post([{...another,id:'C',goal:old.goal,title:'书信 · 交接'},another,
      {...another,id:'D'}, {...another,id:'F',stage:'假的'},
      {...old,stage:'已办',next:'凭空推进'}]);load();
    post(finish('A',{line:'目标',title:'另起一事',goal:'换个目标',tie:'别案',win:'换个条件'}));`);
  assert.deepEqual(json('state.plots.map(p=>[p.id,p.stage,p.goal])'),[['A','已兑现','查清底细'],['B','进行中','请另一位宫人交还书信']]);
  assert.deepEqual(json('Object.values((({title,line,tie,next,win})=>({title,line,tie,next,win}))(state.plots[0]))'),
    ['书信交接','敌对','问安','回禀原委','当面看过落款']);
  assert.equal(run('state.protagonist.points'),10);
});

test('闲聊中临时再办旧事，须玩家亲口提出后有确切的本人回应，错序、转述、截短、冒名及旁人私语均不销单',()=>{
  const {run}=incident();
  run(`const ask='把前日簿上的两个时辰拿来，当面核实罢。';
    const me={who:'me',text:ask,listener:friend},reply={who:'npc',name:friend,text:q};
    const test=(lines,extra={},ctx={})=>{
      sceneCtx={who:friend,lines,dialogueAction:true,...ctx};
      const p={statePatch:{plots:[finish('A',{request:ask,...extra})]}};
      guardDialoguePatch(p,sceneCtx);
      return settlementPatch(p).plots?.length||0;
    };`);
  for(const invalid of ["[reply]","[reply,me]","[me,{...reply,closing:true}]","[me,{...reply,rumor:true}]",
    "[me,{...reply,name:'虚构的人'}]","[me,{...reply,evidence:[{type:'say',to:'旁人',text:q}]}]",
    "[me,{...reply,text:'并不是说'+q}]","[me,reply],{evidence:'时辰'}","[me,reply],{request:'当面'}",
    "[me,reply],{},{banquet:{}}","[me,reply],{},{scheme:{}}","[me,reply],{},{proofEnd:1}","[me,reply,me]"]){
    assert.equal(run('test('+invalid+')'),0,invalid);
  }
  assert.equal(run("test([me,reply])"),1);
  assert.equal(run("test([me,{who:'narr',text:'你摊开了簿子。'+q+'你把它合上。'}])"),1);
});

test('原案与证物在结算前更换，或传闻冒充证词，都不能凭相同案号结案',()=>{
  const {run,json}=incident();
  run(`arrive({_xunPop:true},adj,['A']);
    sceneCtx.lines.push({who:'npc',name:friend,text:q});
    const packet2=()=>({statePatch:{plots:[finish('A')]}});
    const before=settlementPatch(packet2());
    const book=Game._sceneBookings.get(sceneCtx);
    state.plots[0]={...due};
    const after=settlementPatch(packet2());applyPatch(before);applyPatch(after);`);
  assert.equal(run('before.plots.length'),1);
  assert.equal(run('after.plots.length'),0);
  assert.deepEqual(json('status()'),['进行中','进行中',0]);
  run(`const who=friend;
    const data={who,source:'document',text:'时辰',kind:'旧事',plotId:'A',verified:true,quote:'时辰'};
    const discover=changes=>settlePlotDiscoveries({narrative:'她否认'+q,statePatch:{secrets:{add:[{...data,...changes}]}}},null,['A']);`);
  assert.equal(run('discover({}).length'),0);
  assert.equal(run('discover({quote:q}).length'),0);
});

test('开场与逐轮对白只带可见原单。专业暗流、旧线和别处要办的事不能靠地名进场',()=>{
  const {run}=incident();
  run(`state.plots=[{...make('A','御花园紫檀牌'),note:'铜牌只准本人见到。'},
    {...make('B','御花园黄绢'),note:'别处暗号只准另一位见到。'},
    {...make('C','御花园夜访'),schemeId:'C'},{...make('D','御花园唱酬'),rivalry:{}},
    {...make('E','御花园对句'),paid:true},make(DESTINY_PLOT_ID,'御花园旧关')];
    const hits=matchLeads(['御花园']);
    const act=adjudicatePlots(true,{kind:'act',ids:['A']});
    const sys=buildMessages('请去一趟御花园。',{kind:'event',openingWho:friend,plotIds:['A']})[0].content;
    arrive({leadIds:['A','B']},{},['A']);
    const talk=buildSceneSystem(friend);`);
  assert.equal(run('hits.map(p=>p.id).join()'),'A,B');
  assert.doesNotMatch(run('act.text'),/自查·在途账目|本轮必须兑现|补一句一次见面/);
  for(const key of ['sys','talk']){
    assert.match(run(key),/御花园紫檀牌/);
    assert.doesNotMatch(run(key),/御花园黄绢|别处暗号|御花园夜访|御花园唱酬|御花园旧关/);
  }
  assert.equal(run('state.plots[0].echoTotal'),1);
  assert.equal(run('state.plots[1].echoTotal'),undefined);
  run(`bookSceneAgenda(packet(['A']),openingPlotPlan(state,{leadIds:['A']},{}),{},'再谈')`);
  assert.equal(run('state.plots[0].echoTotal'),1);
  assert.equal(run('state.plots[0].echoMiss'),1);
});

test('同地点仅作候选，散步未办原事不会耗掉提示或挡住闲逛所得。背景捎带、假注和无证改期不入账',async()=>{
  for(const kind of ['quiet','wrong','ignored','unproved','written']){
    const {run,json}=incident();
    run(`state.turn=5;state.energy=100;state.pending=[{id:'pt',t:'御花园的茶会',touch:5}];
      state.plots=[{...make('A','御花园旧印'),touch:now},{...make('B','花笺'),touch:now}];
      state.schemes=[];state.gardenMeetWhom=null;
      let attempts=0,err,job,request;
      Game._gardenMeetPick=()=>'';Game.backHome=()=>{};Game.handleCallErr=e=>err=e.message;
      gardenLeverage=()=>{attempts++;return null};
      const kind='${kind}';
      const edits={wrong:[finish('B')],ignored:[{id:'A',evidence:q}],unproved:[{id:'A',dueText:'下旬'}],written:[{id:'A',next:'去院中辨印',evidence:q}]};
      callModel=async(msg,o)=>{request=msg;job=o;return JSON.stringify({narrative:q,hasEvent:false,changes:[],statePatch:{plots:edits[kind]||[]}})};
      const go=Game.gardenWalk()`);
    await run('go');
    assert.equal(run('err'),undefined,kind);
    assert.deepEqual(json('job.plotIds'),['A']);
    assert.doesNotMatch(run('request'),/必须兑现|呼应引线/);
    assert.deepEqual(json('[attempts,state.plots[0].echoTotal||0,state.plots[0].echoMiss||0]'),kind==='written'?[0,1,0]:[1,0,0],kind);
    assert.equal(run("state.plots[1].stage"),'进行中');
    assert.equal(run('state.protagonist.points'),0);
  }
});

test('汉字、数字月份和同月下旬统一换历，跨年与切换快进按实际下个可玩旬推算',()=>{
  const {run,json}=deadline();
  run(`state.time.month=12;state.time.xun='下旬';state.time.year=3;state.fastPace=false;
    const when=t=>dueRangeFromText(t)?.latest??null;
    const list=xs=>xs.map(when);
    const next=()=>list(['本旬','下一旬','两旬内','二旬后','三旬内'])`);
  assert.deepEqual(json("list(['本月内','十二月内','腊月下旬','12月','下月上旬','景安三年腊月下旬','景安4年二月上旬','明年十二月','十一月内','13月','无期','0旬内','999999999999999999旬'])"),
    [71,71,71,71,72,71,74,95,93,null,null,null,null]);
  assert.deepEqual(json('next()'),[71,72,72,73,73]);
  run('state.fastPace=true');
  assert.deepEqual(json('next()'),[71,73,73,75,75]);
  run("state.time.xun='上旬'");
  assert.deepEqual(json('next()'),[70,71,71,73,73]);
  run('state.time.month=4;state.time.year=2');
  assert.equal(run("when('明年七月下旬')"),61);
  assert.equal(run("when('本月下旬')"),31);
});

test('详情只读，月日矛盾在旧档校准。相对期限不因翻看、读档、推进和重复回包滚动顺延',()=>{
  const {run,json}=deadline();
  run(`due.earliest=now;due.latest=now+5;due.dueText='四月下旬';
    late.latest=now+3;late.dueText='四旬内';
    const dates=()=>state.plots.map(p=>p.latest);
    const inspect=()=>{UI.sheetPlotDetail('A');UI.sheetPlotDetail('B');plotUrgency()};
    inspect();inspect()`);
  assert.deepEqual(json('dates()'),[59,57]);
  run('load();load();inspect()');
  assert.deepEqual(json('dates()'),[55,57]);
  run("advanceCourtClock(state);load();adjudicatePlots(true,{kind:'act'});inspect()");
  assert.deepEqual(json('dates()'),[55,57]);
  run("post({id:'B',evidence:q,dueText:'下旬'});post({id:'B',note:'理由不明',evidence:q,dueText:'过些时候'})");
  assert.deepEqual(json('dates()'),[55,57]);
});

test('超过四旬的原单不能借改期、颁奖、追查或旧回包翻案，同名派系的下一步仍在',()=>{
  for(const fast of [true,false]){
    const {run,json}=deadline();
    run(`state.time.fastMonth=${fast};state.time.xun='下旬';
      const first=xunSerial(state.time)-(fastPace(state)?1:0);
      due.latest=first-5;late.latest=first-4;due.factionId='兰台';
      const f={name:'兰台',leader:friend,stepPlotId:'new',members:[],attitude:'敌对',esc:0};
      state.factions=[f];state.schemes=[];state.pending=[];
      const delay=id=>({id,dueText:'下旬',note:'当事人请求延期。',evidence:q});
      const before=JSON.stringify(state.plots);
      const detail=UI.sheetPlotDetail('A');
      const same=before===JSON.stringify(state.plots);
      post([delay('A'),finish('A'),delay('B')]);
      const expired=adjudicatePlots(true);`);
    assert.equal(run('same'),true);
    assert.doesNotMatch(run('detail'),/Game\.(?:plotAct|plotChase|plotDefer)/);
    assert.deepEqual(json('[due.stage,late.stage,late.latest>now,f.stepPlotId,f.esc,state.protagonist.points]'),['已作废','进行中',true,'new',0,0]);
    assert.equal(run("expired.overdue.length"),0);
    run(`const newrow=state.plots[0]={...due,stage:'进行中',latest:now+2,title:'不同记录'};
      autoSettleDuePlots({overdue:[due]})`);
    assert.equal(run('newrow.stage'),'进行中');
  }
});

test('旧派系排期只走原裁决。已失联的排期读档清除，不凭标题绑定到别单或重判得失',()=>{
  const {run,json}=incident();
  run(`due.factionId='兰台';due.rumor=true;late.title=due.title;
    state.npcs[friend].fear=80;
    state.factions=[{name:'兰台',leader:friend,members:[],attitude:'敌对',stepPlotId:'A',step:'旧棋',esc:0}];
    let calls=0;Game.round1=()=>calls++;Game.plotChase('A');Game.plotAct('A');UI.dropPlot('A');
    const detail=UI.sheetPlotDetail('A');
    const current=()=>state.factions.find(f=>f.name==='兰台');`);
  assert.deepEqual(json('[calls,due.factionId,due.stage,current().stepPlotId]'),[0,'兰台','进行中','A']);
  assert.doesNotMatch(run('detail'),/Game\.(?:plotAct|plotChase|plotDefer)|UI\.dropPlot/);
  run('load()');
  assert.equal(run('current().stepPlotId'),'A');
  run("state.plots=state.plots.filter(p=>p.id!=='A');load();load()");
  assert.deepEqual(json('[current().stepPlotId,current().esc,state.protagonist.points]'),['',0,0]);
});

test('原单范围贯穿开场、接话和收尾，编号相同的替换案及场外凭证不会随行囊带入',()=>{
  const {run}=incident();
  run(`const on={...make('A','请核对青笺'),note:'写着雨后方取。'};
    const off={...make('B','请转交黄笺'),note:'写着未时方取。'};
    state.plots=[on,off,{...make('C','暗室案'),schemeId:'C'},
      {...make('D','针脚案'),paid:true},{...make('E','茶盏案'),rivalry:{}},{...make('F','夜探案'),factionId:'瑶'},
      {...make('G','旧信封'),stage:'已兑现'}];
    state.inventory=[{name:'青玉扣',note:'雨后交还',count:1,plotId:'A'},
      {name:'黄玉扣',note:'未时交还',count:1,plotId:'B'},{name:'冷香丸',count:1,plotId:'C'}];
    state.schemes=[{id:'C',supply:{},who:friend,stage:'发难',note:'未揭供词'}];
    const relevant=()=>JSON.stringify(buildSettleMessages('已告辞'));
    const opening=JSON.stringify(buildMessages('请去御花园。',{kind:'event',openingWho:friend,plotIds:['A']}));
    arrive({leadIds:['A','B']},{},['A']);`);
  for(const expr of ['opening','relevant()']){
    assert.match(run(expr),/请核对青笺/);
    assert.match(run(expr),/青玉扣/);
    assert.doesNotMatch(run(expr),/请转交黄笺|黄玉扣|冷香丸|未时方取|未时交还|未揭供词/);
  }
  run("Game.recordLine('me','另有一张黄笺，你可曾转交？')");
  assert.match(run('relevant()'),/请转交黄笺/);
  assert.doesNotMatch(run('relevant()'),/黄玉扣|未时方取|未时交还|暗室案|针脚案|茶盏案|夜探案|旧信封/);
  run("state.plots[0]={...on,title:'另案重号',note:'替换后的证词'}");
  assert.doesNotMatch(run('relevant()+buildSceneSystem(friend)'),/另案重号|替换后的证词|青玉扣/);
  assert.equal(run('scenePlotIds(state,sceneCtx).length'),0);
});

test('同名仍按原始键识别。旧行动和临时提到的同名者不能给听者带入私心、近况和暗账',()=>{
  const {run}=incident();
  run(`state.npcs.甲妃={name:'甲妃',realName:'陶雨',rank:'妃',known:true,
    hidden:{在意:'留给甲的字条'},profile:{recent:['折过一支凌霄']}};
    state.npcs.乙嫔={name:'乙嫔',realName:'陶雨',rank:'嫔',known:true,
      hidden:{在意:'留给乙的扇面'},profile:{recent:['折过一支芍药']}};
    Game._lastFocus='布局·甲妃';sceneCtx=null;sceneWhoHint='甲妃';history=[];
    const ids=[...npcFocusIds('今又说起陶雨',state,new Set(),friend)];
    const prompt=k=>JSON.stringify(buildMessages('甲妃、乙嫔和陶雨都可认得这花？',{kind:'event',openingWho:k,plotIds:[]}));
    const closingText=k=>{sceneCtx={who:k,cast:[k,'甲妃','乙嫔'],lines:[],standalone:true};return JSON.stringify(buildSettleMessages('甲妃乙嫔'))};`);
  assert.deepEqual([...run("ids.filter(id=>['甲妃','乙嫔'].includes(id))")],[]);
  for(const expr of ['prompt(friend)','closingText(friend)'])assert.doesNotMatch(run(expr),/留给甲的字条|留给乙的扇面|折过一支/);
  for(const expr of ["prompt('甲妃')","closingText('甲妃')"]){
    assert.match(run(expr),/留给甲的字条/);
    assert.match(run(expr),/折过一支凌霄/);
    assert.doesNotMatch(run(expr),/留给乙的扇面|折过一支芍药/);
  }
});
