// node --test tools/test-reverse-layout.mjs。隔离 localStorage，模型只用本地替身。
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const resultText=get=>['Summary','Story','Effect','Status'].map(key=>get('#layoutResult'+key).textContent).join(' ');
function fixture(){
  const els=new Map(),saves=new Map();
  const get=key=>{
    if(!els.has(key)){
      const cl=new Set();
      els.set(key,{style:{},open:false,innerHTML:'',textContent:'',isConnected:true,focus(){},
        setAttribute(name,value){this[name]=String(value)},
        toggleAttribute(name,on){if(on)this[name]='';else delete this[name]},
        showModal(){this.open=true},close(){this.open=false},
        classList:{add:x=>cl.add(x),remove:x=>cl.delete(x),contains:x=>cl.has(x)}});
    }
    return els.get(key);
  };
  // 换旬会等待原案生成，须让真实的超时退出路径可执行。
  const ctx=vm.createContext({navigator:{},location:{search:'',protocol:'file:'},AbortController,console,
    window:{addEventListener(){},scrollTo(){}},document:{addEventListener(){},documentElement:{dataset:{}},
      querySelector:get,getElementById:id=>get('#'+id),querySelectorAll:()=>[]},
    localStorage:{getItem:k=>saves.get(k)??null,setItem:(k,v)=>saves.set(k,v)},setTimeout,clearTimeout});
  const run=src=>vm.runInContext(src,ctx);
  for(const n of ['content','rules','storage','model','ui','game']){
    const file='js/'+n+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  run(`state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));phase='FOCUS_SELECT';
    const actor='王贵妃',friend='周嫔',maid=state.servantIds.find(id=>state.npcs[id].servant.role==='maid');
    // 固定局号使短流程覆盖同一份例案，72 点恰落在“一证一援”和“二证一援”之间。
    state.noticeRunId='test-533';
    state.time={era:'元朔',year:1,month:2,xun:'下旬'};state.turn=3;state.energy=100;
    state.protagonist.name='沈月华';state.protagonist.rank='正六品 美人';state.protagonist.silver=115;
    Object.assign(state.protagonist.attributes,{忌惮:20,才华:70,体质:65});
    state.npcs[actor]={known:true,name:actor,realName:'王玉容',rank:'正二品 贵妃',fear:68,favor:52,
      profile:{traits:['谨慎'],depth:'相熟'},memories:[{text:'主控驳斥了她对份例账目的说法。'}]};
    state.npcs[friend]={known:true,name:friend,realName:'周婉',rank:'从四品 嫔',fear:53,profile:{traits:[]}};
    state.npcs[maid].servant.job='贴身';
    state.relationships={皇帝:{type:'宠爱',value:25},[actor]:{type:'仇恨',value:-36},
      [friend]:{type:'好感',value:47},[maid]:{type:'好感',value:65}};
    state.schemes=[];state.schemeMeta={lastSpawn:-99,tickTurn:-1};
    state.npcLife={news:[]};state.mainLine=null;state.chronicle=[];state.plots=[];state.pending=[];
    state.plotMeta={graceTurn:0};state.factions=[];state.inventory=[];state.secrets=[];state.spyLeverages=[];
    state.pregnancy=null;state.courtCrisis={};state.xunBook=null;
    const stats=()=>[state.protagonist.attributes.忌惮,state.protagonist.silver,state.npcs[actor].fear,state.relationships[actor].value];
    const now=()=>pendingResponse();
    const odds=()=>responseOdds(now()).counter;
    const forced=(kind,level=1,id='fixture')=>{
      const sc={id,who:actor,stage:'布子',method:kind,severity:level,clues:[]};
      state.schemes.push(sc);openResponse(sc);return sc;
    };
    const leverage=(id,level=2)=>{const row={id,t:'旧事',createdTurn:2,spyLeverage:{npc:actor,level,fact:'宫物印记有误'}};
      state.spyLeverages.push(row);return row;};
    const messages=[];
    const closeRealSheet=UI.closeSheet.bind(UI);
    UI.markHtml=x=>x;UI.closeSheet=()=>{};UI.renderSheet=()=>{};UI.updateStatusbar=()=>{};UI.flashDeltas=()=>{};
    UI.openNativePopup=d=>d.showModal();UI.withSceneMotion=(kind,f)=>f();UI.goHome=()=>{};
    Game.bubble=(side,who,line)=>messages.push(line);Game.renderSceneOpts=()=>{};
    toast=()=>{};schedulePalaceNotices=()=>{};routedModelReady=()=>false;
    Game.leavePlace=()=>{};Game.endCityTrip=()=>{};Game._xunAfterDawn=()=>{};
    xunMainQuestCheck=()=>{};resolveNight=()=>null;rankLadder=()=>({});fearTick=()=>{};
    tickNpcSpies=()=>{};tickFamilyHouse=()=>{};servantTick=()=>{};factionTick=()=>{};autoFactionSync=()=>{};
    syncFamilySisterFaction=()=>{};annualConsortIntake=()=>null;tickHiddenFormulaEffects=()=>{};
    tickCourtRivalCase=()=>{};npcLifePregnancyTick=()=>{};tickFactionApproach=()=>{};
    Game.settleFestivalAttire=()=>{};Game._endXunOpening=()=>false;
    saveXunStart();`);
  const value=src=>JSON.parse(run('JSON.stringify('+src+')'));
  return {run,get,saves,value,ctx};
}

test('无案正常换旬。旧档无暗流字段也可继续，不拦截 NPC 间的暗流',()=>{
  const {run}=fixture();
  run(`delete state.schemes;delete state.schemeMeta;delete state.layoutResults;
    state.relationships[actor]={type:'好感',value:65};
    state.npcLife.currents=[{id:'两宫旧事',actor:friend,victim:actor,trail:[{notice:'宫门已启',fact:'宫门已启',heard:2}]}];
    state=normalizeState(state);Game.nextTurn()`);
  assert.equal(run('state.turn'),4);
  assert.equal(run('now()'),undefined);
  assert.equal(run('state.npcLife.currents[0].id'),'两宫旧事');
  assert.match(run('courtPublicEcho(state,{matches:()=>true})'),/宫门已启/);
  assert.equal(run('loadCurrent().state.turn'),4);
});

test('旬首依旧怨选案，只一条预警，刷新、读面板、普通对话均不重抽或泄密',()=>{
  const {run,get,value}=fixture();
  run(`schemeTick();saveXunStart();schemeTick();UI.showPalaceNews(npcLifeReadyNews())`);
  assert.equal(run('now().response.kind'),'allotment');
  assert.equal(run('now().severity'),1);
  assert.deepEqual(value('npcLifeReadyNews().map(x=>x.kind).sort()'),['暗流/待应对','递话/御前消息/提点'].sort());
  const news=get('#palaceNewsBody').innerHTML;
  assert.equal((news.match(/私扣份例/g)||[]).length,1);
  assert.doesNotMatch(news,/王贵妃|王玉容|旧怨|签押|交割簿/);
  const snapshot=run('JSON.stringify(state.schemes)');
  assert.match(run('UI.responseHtml()'),/本旬末截止.*|应对成算/);
  assert.doesNotMatch(run('UI.responseHtml()+UI.layoutLedgerHtml()'),/王贵妃|王玉容|交割簿|旧怨/);
  assert.equal(run('adjudicateSchemes(xunSerial(state.time)).fire.length'),0);
  assert.doesNotMatch(run('JSON.stringify(compactState(state,"拜访"))'),/sc-3-0|递状|私扣份例|暗流\/待应对/);
  run('restoreSave(loadCurrent());schemeTick()');
  assert.equal(run('JSON.stringify(state.schemes)'),snapshot);
  assert.deepEqual(value('npcLifeReadyNews().map(x=>x.kind).sort()'),['暗流/待应对','递话/御前消息/提点'].sort());
  assert.equal(run('state.chronicle.length'),0);
});

test('交情、双方威势、靠山与实际持有的材料影响出手，绝不反用主控的把柄',()=>{
  const {run}=fixture();
  run(`delete state.npcs[actor].memories;const rel=state.relationships[actor]={type:'好感',value:-3};
    state.npcs[actor].fear=4;state.protagonist.attributes.忌惮=90;
    leverage('主控所有');state.secrets=[{id:'私事',who:actor,kind:'把柄',learned:true,text:'未知的份银'}]`);
  assert.equal(run('schemeHosts(state).length'),0);
  assert.equal(run('responseSource(state,actor)'),null);
  assert.equal(run('state.npcs[actor].fear=90;schemeHosts(state)[0].who'),'王贵妃');
  assert.equal(run('rel.value=60;schemeHosts(state).length'),0);
  run(`rel.value=-10;state.secrets.push({id:'隐情',holder:actor,who:'主控',kind:'把柄',text:'份例争议',
    level:2,evidence:[{title:'外账',text:'藏在对方处的私账'}]});schemeTick()`);
  assert.equal(run('now().response.kind'),'allotment');
  assert.equal(run('responseOdds(now()).strength'),81);
  assert.doesNotMatch(run('UI.responseHtml()'),/外账|私账|隐情/);
  assert.equal(run('state.secrets[1].used'),true);
  assert.equal(run('state.spyLeverages.length'),1);
});

test('查交割簿、拜访求助会即时计入。重复证据、同人别名、婉拒、错人无收益',async()=>{
  const {run,get,value}=fixture();
  run('schemeTick();var sc=now(),id=sc.id;Game.checkLayoutEvidence(id,0);Game.checkLayoutEvidence(id,0)');
  assert.equal(run('state.energy'),92);
  assert.equal(run('odds()'),57);
  assert.match(run('UI.responseHtml()'),/交割簿.*|查证 \+11/);
  run(`sc.response.evidence[0].text='不可直接显示的长证词';
    sc.response.evidence.push({...sc.response.evidence[0]});
    sceneCtx={visitId:friend,who:actor,lines:[]};phase='EVENT_CHOICE'`);
  assert.doesNotMatch(run('UI.responseHtml()'),/长证词/);
  assert.equal(run('odds()'),57);
  await run('Game.askCaseHelp(id)');
  assert.equal(run('sc.response.aid.length'),0);
  await run('sceneCtx.who=friend;Game.askCaseHelp(id)');
  assert.equal(run('odds()'),66);
  assert.equal(run("askResponseAid(state,sc,'周婉')"),null);
  await run('sceneCtx.who=sceneCtx.visitId=actor;Game.askCaseHelp(id)');
  assert.equal(run('odds()'),66);
  assert.equal(run('sc.response.aid[1].points'),0);
  assert.equal(run('askResponseAid(state,sc,actor)'),null);
  await run('sceneCtx.who=sceneCtx.visitId=maid;Game.askCaseHelp(id)');
  assert.equal(run('odds()'),79);
  assert.match(run('messages.at(-1)'),/79%/);
  assert.match(run('UI.caseHelpHtml(maid)'),/disabled/);
  assert.equal(run('loadCurrent().state.schemes[0].response.aid.length'),3);
  assert.deepEqual(value('stats()'),[20,115,68,-36]);
  assert.equal(get('#layoutResultDialog').open,false);
});

test('同一案号以旬末状态裁定。多一份反证足以从未成转为成功，台账与知情范围分开',()=>{
  const {run,value}=fixture();
  run(`schemeTick();const id=now().id;collectLayoutEvidence(state,now(),0);askResponseAid(state,now(),maid);
    saveToSlot(1);const lose=resolveResponse(now())`);
  assert.equal(run('lose.status'),'failure');
  assert.equal(run('lose.chance'),71);
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/王贵妃|王玉容/);
  assert.match(run('UI.layoutLedgerHtml()'),/未明/);
  run(`loadFromSlot(SV.manual(1));const sc=now();collectLayoutEvidence(state,sc,2);const win=resolveResponse(sc)`);
  assert.equal(run('win.id===id&&lose.roll===win.roll'),true);
  assert.equal(run('win.status'),'success');
  assert.equal(run('win.chance'),82);
  assert.deepEqual(value('stats()'),[22,115,66,-36]);
  assert.equal(run('resolveResponse(sc)'),null);
  assert.match(run('UI.layoutLedgerHtml()'),/王贵妃/);
  assert.match(run('layoutWitnessBrief(state,maid)'),/据实作证/);
  assert.doesNotMatch(run('layoutWitnessBrief(state,maid)'),/王贵妃|签押/);
  assert.equal(run('layoutWitnessBrief(state,friend)'),'');
  assert.doesNotMatch(run("sceneConflictContinuity(state,friend)"),/私扣份例|王贵妃/);
});

test('什么都不做也按期结算，重复换旬、刷新回执、重复确认不重扣，随后才按新旬开案',async()=>{
  const {run,value,get}=fixture();
  run(`schemeTick();const id=now().id;const order=[];
    resolveNight=()=>{order.push('夜账'+state.turn+'·'+state.protagonist.silver);return null};
    const tick=schemeTick;schemeTick=()=>{order.push('旬首'+state.turn);return tick()}`);
  await run('Game.nextTurn()');
  run('Game.nextTurn();Game.advanceXun()');
  assert.deepEqual(value('order'),[]);
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  assert.equal(run('loadCurrent().state.layoutReveal.id'),run('id'));
  assert.equal(run('layoutReceipt(state,id).chance'),46);
  assert.equal(get('#layoutResultDialog').open,true);
  assert.match(resultText(get),/银两 −4/);
  run('restoreSave(loadCurrent());Game.nextTurn()');
  await run('Game.revealLayoutResult(layoutReceipt(state,id))');
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  run('Game.finishLayoutResult();Game.finishLayoutResult()');
  assert.deepEqual(value('order'),['夜账3·111','旬首4']);
  assert.equal(run('loadCurrent().state.turn'),4);
  assert.equal(run('loadCurrent().state.layoutReveal'),undefined);
  assert.equal(run('state.schemes.filter(x=>x.id===id&&x.receipt).length'),1);
  run('restoreSave(loadCurrent());schemeTick()');
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
});

test('三级案有冷却，代价递增。最终属性与援助能扳回重案，保留最低机会与数值边界',()=>{
  const {run,value}=fixture();
  run(`state.turn=10;const sc=forced('frame',3);const check=()=>responseDamage(state,sc).amount;`);
  assert.match(run('UI.responseHtml()'),/重案.*削弱威势.*忌惮 −4/);
  assert.doesNotMatch(run('UI.responseHtml()'),/银两 −|罚俸/);
  assert.equal(run('check()'),4);
  assert.equal(run('responseLevel(state,{severity:3})'),2);
  assert.equal(run('responseLevel({...state,turn:18},{severity:3})'),3);
  assert.equal(run('responseLevel({...state,turn:2},{severity:3})'),1);
  assert.equal(run('odds()'),31);
  run(`state.protagonist.attributes.才华=105;state.protagonist.attributes.忌惮=80;
    collectLayoutEvidence(state,sc,0);askResponseAid(state,sc,maid);askResponseAid(state,sc,friend)`);
  assert.equal(run('odds()'),79);
  // 固定同一点数，比较有无准备。换旬按钮走的仍是同一个结算器。
  run(`layoutRoll=(_s,_id,_turn,chance)=>({roll:30,won:30<chance});const outcome=resolveResponse(sc)`);
  assert.equal(run('outcome.status'),'success');
  assert.deepEqual(value('stats()'),[84,115,64,-36]);
  for(const [level,cost] of [[1,4],[2,6],[3,8]]){
    run(`state.turn+=9;state.protagonist.attributes.忌惮=10;state.protagonist.silver=100;
      resolveResponse(forced('allotment',${level},'lv'+${level}))`);
    assert.equal(run('state.protagonist.silver'),100-cost);
  }
  run(`state.turn+=9;state.protagonist.silver=2;state.protagonist.attributes.忌惮=1;state.npcs[actor].fear=99;
    resolveResponse(forced('frame',3,'bounds'))`);
  assert.deepEqual(value('stats()'),[0,2,100,-36]);
});

test('所有案由的损失与预告逐项一致，免罪金牌只在实际抵扣时消耗一次',()=>{
  const {run,value}=fixture();
  run(`state.turn=11;layoutRoll=()=>({roll:0,won:true});
    const track=()=>[...stats(),mlFavor(state),state.protagonist.attributes.体质,state.relationships[friend].value]`);
  const rows=[['steal',4,3],['medicine',5,3],['divide',6,3],['rumor',0,3],['frame',0,3],['allotment',1,6]];
  for(const [kind,index,amount] of rows){
    const before=value('track()');
    const sc=run(`forced('${kind}',2,'${kind}')`);
    assert.ok(run('UI.responseHtml()').includes('−'+amount),kind);
    run('resolveResponse(now())');
    assert.equal(before[index]-value('track()')[index],amount);
    assert.equal(sc.done,true);
  }
  run(`state.inventory.push({name:'免罪金牌（小）',count:1});const sc=forced('frame',1,'ward');`);
  const old=value('stats()');
  assert.match(run('UI.responseHtml()'),/免罪金牌/);
  run('resolveResponse(sc);resolveResponse(sc)');
  assert.deepEqual(value('stats().slice(0,2)'),old.slice(0,2));
  assert.equal(run('state.inventory.length'),0);
});

test('主动布局与反向布局共用成色、证据、判定、得手增益。目标效果和好感只落一次',async()=>{
  const {run,value,get}=fixture();
  run(`var item=leverage('a',3);item.evidence=[{title:'留底',text:'不可直出'},{title:'留底',text:'副本'}];
    layoutRoll=()=>({roll:0,won:true});`);
  assert.equal(run('layoutOdds(item)'),84);
  assert.doesNotMatch(run('UI.sheetLeverageDetail(pendingKey(item))'),/不可直出|副本/);
  await run('Game.settleLeverageNow(pendingKey(item),{id:"fear"})');
  assert.deepEqual(value('stats()'),[24,115,64,-37]);
  assert.equal(run('loadCurrent().state.layoutResults[0].status'),'success');
  assert.equal(run('state.spyLeverages.length'),0);
  assert.match(resultText(get),/你的忌惮 \+4 · 王贵妃忌惮 −4 · 对你的好感 −1/);
  assert.equal(run('resolveLeverageLayout(state,item,{id:"fear"})'),null);
  run('Game.finishLayoutResult();item=leverage("b",1)');
  await run('Game.settleLeverageNow(pendingKey(item),{id:"favor"})');
  assert.equal(run('state.npcs[actor].favor'),50);
  assert.deepEqual(value('stats()'),[26,115,64,-38]);
  run('Game.finishLayoutResult();layoutRoll=()=>({roll:99,won:false});item=leverage("c")');
  await run('Game.settleLeverageNow(pendingKey(item),{id:"favor"})');
  assert.equal(run('state.npcs[actor].favor'),50);
  assert.deepEqual(value('stats()'),[23,115,67,-39]);
  assert.equal(run('state.turn'),3);
  assert.equal(run('state.layoutResults.length'),3);
});

test('先存再调，整段展示。回包夹带改判、数值、错人或嵌入补丁一律不用',async()=>{
  const {run,value,get}=fixture();
  run(`schemeTick();routedModelReady=()=>true;
    var release,asked,atRequest,flags,attempts=0;
    callModel=(q,opts)=>{if(++attempts>1)return Promise.resolve('{}');asked=q;atRequest=loadCurrent().state;
      flags=[opts.noStream,opts.noRetry,opts.modelLane];
      return new Promise(resolve=>{release=resolve})}`);
  const pending=run('Game.nextTurn()');
  assert.equal(run('atRequest.protagonist.silver'),111);
  assert.equal(run('atRequest.schemes[0].receipt.status'),'failure');
  assert.ok(run('atRequest.schemes[0].receipt.story.length')>15);
  assert.deepEqual(value('flags'),[true,true,'story']);
  assert.doesNotMatch(run('asked'),/王贵妃|王玉容|私账/);
  assert.doesNotMatch(resultText(get),/反制未成|−4|未明/);
  run('release(JSON.stringify({status:"success",target:actor,reply:"她得胜了。",statePatch:{"protagonist.silver":3000}}))');
  await pending;
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  assert.match(resultText(get),/反制未成.*银两 −4/s);
  assert.doesNotMatch(resultText(get),/王贵妃|得胜/);
  for(const reply of ['王玉容挨了罚。','主控忌惮加了二十点。','其实发难者另有其人。她成功了。','当日连份银也被追缴了。','她的体质也跟着受损。']){
    assert.throws(()=>run(`parseLayoutStory(JSON.stringify({status:'failure',target:'主控',reply:${JSON.stringify(reply)}}),JSON.parse('{"status":"failure","target":"主控"}'),state)`));
  }
});

test('主动布局中途换档，迟到回包无权写入另一档。合法回文完整取代本地经过',async()=>{
  const {run,get}=fixture();
  run(`const originalRequest=callModel;var first=leverage('first'),release;saveToSlot(1);routedModelReady=()=>true;
    callModel=()=>new Promise(resolve=>{release=resolve});`);
  const pending=run('Game.settleLeverageNow(pendingKey(first),{id:"fear"})');
  run(`loadFromSlot(SV.manual(1));release('{"status":"failure","target":"王贵妃","reply":"旧事早已过去。"}')`);
  await pending;
  assert.equal(run('layoutResultRows(state).length'),0);
  assert.equal(get('#layoutResultDialog').open,false);
  // 恢复真实请求组装、非流式解析与回执校验，只在 fetch 边界返回模拟数据。
  run(`callModel=originalRequest;var posted;
    loadSettings=()=>({baseUrl:'https://model.invalid',apiKey:'fixture',stream:true,model:'fixture'});
    globalThis.fetch=async(_url,opt)=>{
      posted=JSON.parse(opt.body);
      const q=JSON.parse(posted.messages.at(-1).content);
      const won=q.结果代码==='success';
      const content=JSON.stringify({status:q.结果代码,target:q.对象,purpose:q.目的,
        opening:'御前正说起宫物的去向，你趁势提了一句王贵妃经手的宫物印记有误。',
        exchange:'王贵妃把袖口慢慢理平。「印记有误，便是我有意为之么？」你问她，既然留了心，为何当日却不曾指出？',
        turn:won?'她急着分辩，一时竟把话说岔了。御前那点笑意便也跟着收了。':'她只问那一点误差怎能归到她头上。你手中再无凭据，殿上静了片刻，便转了别的话。',
        ending:won?'自那日后，御前待她冷淡了几分。':'御前待她照旧，圣眷未减。'});
      return {ok:true,status:200,headers:{get:()=>'application/json'},
        text:async()=>JSON.stringify({choices:[{message:{content},finish_reason:'stop'}]})};
    }`);
  await run('Game.settleLeverageNow(pendingKey(state.spyLeverages[0]),{id:"favor"})');
  assert.equal(run('posted.messages.length'),2);
  assert.notEqual(run('posted.stream'),true);
  assert.match(run('posted.messages[1].content'),/已定后果/);
  assert.match(resultText(get),/把袖口慢慢理平/);
  assert.match(run('loadCurrent().state.layoutResults[0].story'),/把袖口慢慢理平/);
});

test('求助只问表态，模型不能冒认别人的口供或让婉拒变援助。超时用完整本地结果',async()=>{
  const {run,value,get,ctx}=fixture();
  run(`schemeTick();const sc=now();sceneCtx={who:actor,visitId:actor,lines:[]};phase='EVENT_CHOICE';
    routedModelReady=()=>true;var asked;
    callModel=async q=>{asked=q;return JSON.stringify({status:'help',target:friend,reply:'我答应作证。',points:99})}`);
  await run('Game.askCaseHelp(sc.id)');
  assert.equal(run('JSON.parse(asked).结果代码'),'decline');
  assert.equal(run('odds()'),46);
  assert.doesNotMatch(run('messages.join("")'),/我答应作证/);
  assert.equal(run('loadCurrent().state.schemes[0].response.aid[0].points'),0);
  ctx.setTimeout=setTimeout;
  ctx.clearTimeout=clearTimeout;
  run(`phase='FOCUS_SELECT';sceneCtx=null;LAYOUT_RULES.timeout=10;callModel=()=>new Promise(()=>{})`);
  await run('Game.nextTurn()');
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  assert.match(resultText(get),/反制未成.*内务府.*追缴.*银两 −4/s);
});

test('连续 48 旬按实际排期开案，前六旬只有一级，每案只报一次，三级之间至少八旬',()=>{
  const {run,value}=fixture();
  run(`state.relationships.皇帝.value=82;
    state.relationships[friend]={type:'仇恨',value:-55};
    state.npcs[friend].rank='贵妃';state.npcs[friend].fear=72;
    state.plotMeta.graceTurn=2;
    // 活跃长局里不断有真实的新冲突，单靠一条旧怨不能逼出固定次数。
    const trial=[];
    for(let i=0;i<48;i++){
      state.turn=i;state.time={era:'元朔',year:Math.floor(i/24)+1,month:Math.floor(i%24/2)+1,xun:i%2?'下旬':'上旬'};
      state.relationships.皇帝.value=82;
      for(const [index,id] of [actor,friend].entries()){
        const matter=['宫门私递书信','私扣份银','冒领宫物','截宠','离间两宫'][(Math.floor(i/3)+index)%5];
        state.npcs[id].memories=[{turn:i,text:'主控驳斥了'+matter+'之说。'}];
      }
      schemeTick();schemeTick();
      const p=now();
      if(!p)continue;
      trial.push([i,p.severity,p.who,p.id,npcLifeReadyNews().filter(n=>n.kind==='暗流/待应对').length]);
      resolveResponse(p);schemeTick();
      if(now())throw new Error('同一旬不应再发难');
    }`);
  const trial=value('trial');
  assert.ok(trial.length>=4&&trial.length<16,JSON.stringify(trial));
  assert.ok(trial[0][0]>=2&&trial[0][0]<6);
  assert.ok(trial.filter(([t])=>t<6).every(([,v])=>v===1));
  assert.equal(new Set(trial.map(row=>row[3])).size,trial.length);
  let high=-99,previous=-99;
  const actors=new Map();
  for(const [turn,level,actor,,warnings] of trial){
    assert.equal(warnings,1);
    assert.ok(turn-previous>=3);
    assert.ok(turn-(actors.get(actor)??-99)>=7);
    if(level===3){assert.ok(turn-high>=8);high=turn}
    actors.set(actor,turn);previous=turn;
  }
  assert.ok(trial.filter(([,v])=>v===3).length>=2);
  assert.equal(run('state.schemes.filter(x=>x.receipt).length'),trial.length);
});

test('已败露的眼线与伪件可引出后续。先查明递状人才提往事，同一物证只用一次',()=>{
  const {run}=fixture();
  run(`state.npcs[actor].spy={exposed:true,active:false,riskTurn:2};
    schemeTick();var sc=now();`);
  assert.equal(run('sc.response.kind'),'rumor');
  assert.doesNotMatch(run('UI.responseHtml()'),/眼线|王贵妃/);
  assert.equal(run('state.npcs[actor].spy.usedAgainstPlayer'),true);
  run('sc.response.identified=true');
  assert.match(run('UI.responseHtml()'),/眼线曾经败露/);
  run(`resolveResponse(sc);state.turn=8;
    const past={id:'布局-伪件',target:actor,status:'exposed',level:2,summary:'伪件被识破',turn:7};
    state.layoutResults=[past];sc=forced('frame',1,'evidence');`);
  assert.equal(run('sc.severity'),2);
  assert.equal(run('responseOdds(sc).strength'),77); // 被当场识破的伪件只有一份，不再重复充作旁证。
  assert.equal(run('past.usedAgainstPlayer'),true);
  assert.doesNotMatch(run('UI.responseHtml()'),/伪件/);
  assert.equal(run('responseSource(state,actor)'),null,'已用过的伪件不能再作为还击起因');
  run('sc.response.identified=true;resolveResponse(sc)');
  assert.match(run('sc.receipt.summary'),/王贵妃.*伪件/);
  assert.doesNotMatch(run('layoutWitnessBrief(state,friend)'),/伪件/);
});

test('阵营和职守改变援助，援助封顶，低才华也能从第一份证据获益',()=>{
  const {run}=fixture();
  run(`const sc=forced('allotment');state.relationships[friend].value=30;
    const faction={name:'甲',leader:friend,members:[],attitude:'盟友'};state.factions=[faction];`);
  assert.equal(run('responseAidOffer(state,sc,friend).points'),9);
  assert.equal(run("faction.attitude='敌对';responseAidOffer(state,sc,friend).points"),0);
  assert.equal(run("faction.attitude='盟友';faction.leader=actor;faction.members=[friend];responseAidOffer(state,sc,actor).points"),0);
  run(`state.factions=[];state.relationships[maid].value=20;
    state.npcs[maid].servant.job='闲差'`);
  assert.equal(run('responseAidOffer(state,sc,maid).points'),0);
  assert.equal(run("state.npcs[maid].servant.job='掌事';responseAidOffer(state,sc,maid).points"),14);
  run(`state.relationships[friend].value=70;
    askResponseAid(state,sc,maid);askResponseAid(state,sc,friend)`);
  assert.equal(run('responseOdds(sc).aid'),22);
  assert.equal(run('sc.response.aid[1].delta'),8);
  assert.equal(run('askResponseAid(state,sc,actor)'),null);
  run(`resolveResponse(sc);state.turn=11;state.protagonist.attributes.才华=0;
    const strong=forced('frame',3,'strong');strong.response.source={level:3,proofs:3};
    const before=odds();collectLayoutEvidence(state,strong,0)`);
  assert.equal(run('before'),12);
  assert.equal(run('odds()-before'),11);
});

test('中途退场只撤案，旧剧情收口与通用补丁均不能提前处置或重写案卷',async()=>{
  const {run,value}=fixture();
  run(`schemeTick();const sc=now();const saved=JSON.stringify(state.schemes);
    applyPatch({schemeDefuse:{id:sc.id},schemeExpose:{id:sc.id},schemes:[],layoutReveal:{id:'冒名'},
      'layoutResults.0.status':'success','schemes.0.who':friend,'schemeMeta.tickTurn':-1,
      'spyLeverages.0':{id:'fake'}});
    shelveOrdinaryScheme(sc);applySchemeOutcome(sc,'lose');applySchemeCost(sc,1);resolveSchemeByModel(sc,'lose')`);
  assert.equal(run('JSON.stringify(state.schemes)===saved'),true);
  assert.equal(run('state.layoutReveal'),undefined);
  assert.equal(run('state.schemeMeta.tickTurn'),3);
  assert.equal(run('state.spyLeverages.length'),0);
  run("state.npcs[actor].status='冷宫幽禁'");
  assert.equal(run('askResponseAid(state,sc,maid)'),null);
  assert.equal(run('collectLayoutEvidence(state,sc,0)'),null);
  assert.equal(run('state.energy'),100);
  assert.match(run('UI.responseHtml()'),/旬末撤回/);
  await run('Game.nextTurn()');
  assert.equal(run('sc.receipt.status'),'withdrawn');
  assert.deepEqual(value('stats()'),[20,115,68,-36]);
  assert.equal(run('resolveResponse(sc)'),null);
});

test('旧暗流只展示已阅的公报，私下事实、未读条目和普通旁观者互不串线',()=>{
  const {run}=fixture();
  run(`state.npcLife.currents=[{actor:actor,victim:friend,trail:[{heard:2,turn:2,notice:'公报甲',fact:'案底甲'},{turn:2,notice:'未读乙'}]}];
    state.npcLife.fixedResults=[{npc:actor,story:'旧事',ending:'旧底稿',turn:3}];
    npcLifeIssue(actor,'暗流/旧事','公报丙');`);
  assert.match(run('UI.layoutLedgerHtml()'),/公报甲/);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/案底甲|未读乙|公报丙|旧底稿/);
  run('npcLifeReadNews(npcLifeReadyNews());schemeTick();askResponseAid(state,now(),friend);resolveResponse(now())');
  assert.match(run('UI.layoutLedgerHtml()'),/公报丙/);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/案底甲|未读乙|旧底稿/);
  assert.doesNotMatch(run('layoutWitnessBrief(state,friend)'),/反制未成|反制成功|王贵妃|银两/);
  assert.equal(run('layoutWitnessBrief(state,maid)'),'');
});

test('主动查证和当面交锋兼容旧把柄，重载后不重复消费、结算或显示证词原文',()=>{
  const {run,value}=fixture();
  run(`const item=leverage('legacy',1),key=pendingKey(item);
    item.evidence=[{title:'宫门值簿',text:'原文不能展示'}];
    Math.random=()=>0;Game.gatherLeverageEvidence(key);`);
  assert.equal(run('state.energy'),92);
  assert.equal(run('leverageEvidenceRows(item).length'),2);
  assert.doesNotMatch(run('UI.gongLeveragesHtml()'),/原文不能展示|查证结果/);
  run(`const proof='本宫撤回对晚晴的指控',goal='让她撤回对晚晴的指控';
    sceneCtx={who:actor,intrigue:{key,npc:actor,goal},lines:[{who:'npc',text:proof}]};
    const play=()=>Game.finishPlayerIntrigue({schemeOutcome:'win',schemeEvidence:proof},sceneCtx.lines);
    play();play();saveActionProgress();restoreSave(loadCurrent());`);
  assert.deepEqual(value('stats()'),[22,115,68,-37]);
  assert.equal(run('state.layoutResults.length'),1);
  assert.equal(run('state.spyLeverages.length'),0);
  assert.match(run('UI.layoutLedgerHtml()'),/当面交锋/);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/NaN|undefined|原文不能展示/);
});

test('跳过生成即时读本地结果，晚到回包不写入。单独文案请求不携带身世和旧剧情',async()=>{
  const {run,get,value}=fixture();
  run(`state.protagonist.familyBackstory='某个未公开的家庭往事';
    schemeTick();routedModelReady=()=>true;var release,req;callModel=(q,opt)=>{req=opt.messages;return new Promise(resolve=>release=resolve)}`);
  const pending=run('Game.nextTurn()');
  assert.doesNotMatch(run("JSON.stringify(familyBackstoryContext(req,state,'layoutResult'))"),/某个未公开|王贵妃|旧怨/);
  run('Game.finishLayoutResult()');
  await pending;
  const html=resultText(get);
  run(`release(JSON.stringify({status:'failure',target:'主控',reply:'烛火忽然一颤。'}))`);
  await Promise.resolve();
  assert.ok(html.includes('反制未成'));
  assert.equal(resultText(get),html);
  assert.doesNotMatch(run('loadCurrent().state.schemes[0].receipt.story'),/烛火/);
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
});


test('开案后改名和跨槽读取保持同一点数，自定义成色与查证记录可还原',()=>{
  const {run}=fixture();
  run(`const l=leverage('old-quality',2);l.spyLeverage.quality=67;
    collectLeverageEvidence(state,l,null,()=>0);const before=layoutOdds(l);
    schemeTick();saveToSlot(1);
    const first=resolveResponse(now());loadFromSlot(SV.manual(1));
    state.protagonist.name='另一个名字';state.world.emperor.name='改名';
    const second=resolveResponse(now())`);
  assert.equal(run('first.id===second.id&&first.roll===second.roll&&first.status===second.status'),true);
  assert.equal(run('state.spyLeverages[0].spyLeverage.quality'),67);
  assert.equal(run('layoutOdds(state.spyLeverages[0])===before'),true);
  assert.equal(run('leverageEvidenceRows(state.spyLeverages[0]).length'),1);
  assert.equal(run('leverageEvidenceAttempts(state.spyLeverages[0])'),1);
});

test('只认实际持有者。通用获知、使用与提示词不能把对手的材料交给主控',()=>{
  const {run}=fixture();
  run(`state.secrets=[
    {id:'1',who:actor,kind:'把柄',text:'主控的凭据',holder:'player',learned:true},
    {id:'2',who:'主控',kind:'把柄',text:'对手的凭据',holder:actor,learned:false}]`);
  assert.equal(run("secretLearn('2')"),null);
  assert.equal(run('state.secrets[1].learned'),false);
  run("state.secrets[1].learned=true;secretUse('2')");
  assert.equal(run('state.secrets[1].used'),undefined);
  assert.match(run('secretsBrief()'),/主控的凭据/);
  assert.doesNotMatch(run('secretsBrief()'),/对手的凭据/);
  assert.equal(run("secretsKnownOf('主控').length"),0);
  assert.equal(run('responseSource(state,actor).id'),'2');
});

test('主动成功会立即影响同旬防守，双方忌惮和好感各有独立边界',()=>{
  const {run,value}=fixture();
  run(`state.protagonist.attributes.忌惮=23;state.relationships[actor].value=-99;
    state.npcs[actor].fear=1;const sc=forced('allotment');
    const l=leverage('same-turn',1);const base=odds();
    layoutRoll=()=>({roll:0,won:true});
    resolveLeverageLayout(state,l,leverageGoalSpec(l,{id:'fear'}));`);
  assert.equal(run('odds()-base'),1);
  assert.deepEqual(value('stats()'),[25,115,0,-100]);
  run(`state.protagonist.attributes.忌惮=99;
    layoutRoll=()=>({roll:99,won:false});resolveResponse(sc)`);
  assert.deepEqual(value('stats()'),[100,115,0,-100]);
  assert.equal(run("state.schemes[0].receipt.effect.includes('你的忌惮 +1')"),true);
});


test('重复备份优先保留已结回执，低余额和低体质都按风险栏给出的下限执行',async()=>{
  const {run,value}=fixture();
  run(`state.turn=12;state.protagonist.silver=6;state.protagonist.attributes.忌惮=2;
    const sc=forced('allotment',3,'clamp'),stale=JSON.parse(JSON.stringify(sc));
    layoutRoll=()=>({roll:0,won:true});`);
  assert.match(run('UI.responseHtml()'),/银两 −8.*眼下最多扣 6/);
  await run('Game.nextTurn()');
  assert.deepEqual(value('stats()'),[2,0,72,-36]);
  run(`state.schemes.unshift(stale);saveToSlot(2);loadFromSlot(SV.manual(2));`);
  assert.equal(run('state.schemes.length'),1);
  assert.equal(run('now()'),undefined);
  assert.equal(run('state.layoutReveal.advance'),true);
  assert.equal(run("layoutReceipt(state,'clamp').status"),'failure');
  assert.deepEqual(value('stats()'),[2,0,72,-36]);
  run(`delete state.layoutReveal;state.turn+=8;state.protagonist.attributes.体质=4;forced('medicine',3,'health')`);
  assert.match(run('UI.responseHtml()'),/体质 −4.*眼下最多扣 3/);
  run('resolveResponse(now())');
  assert.equal(run('state.protagonist.attributes.体质'),1);
  assert.match(run("layoutReceipt(state,'health').effect"),/体质 −3/);
});

test('求助请求正在生成时只入账一次，保留输入草稿，回包也不能挪用其他角色',async()=>{
  const {run,get}=fixture();
  get('#chatInput').value='原本想说的话';
  run(`schemeTick();const sc=now();sceneCtx={who:friend,visitId:friend,lines:[]};phase='EVENT_CHOICE';
    routedModelReady=()=>true;var release,attempts=0;
    callModel=()=>{attempts++;return new Promise(resolve=>release=resolve)}`);
  const first=run('Game.askCaseHelp(sc.id)');
  await run('Game.askCaseHelp(sc.id)');
  run('Game.nextTurn();Game.sceneEnd()');
  assert.equal(run('attempts'),1);
  assert.equal(run('state.turn'),3);
  assert.equal(run('loadCurrent().state.schemes[0].response.aid.length'),1);
  assert.equal(run('odds()'),55);
  assert.ok(get('#chatOpts').inert);
  run(`release(JSON.stringify({status:'help',target:friend,reply:'改由旁人替罪受过。'}))`);
  await first;
  assert.doesNotMatch(run('messages.join("")'),/旁人|替罪/);
  assert.match(run('messages.join("")'),/代递申辩/);
  assert.equal(get('#chatOpts').inert,false);
  assert.equal(get('#chatInput').value,'原本想说的话');
});

test('六种案由逐级互换攻守，同点数、同成算、同目的只扣同一项，旁证不增加伤害',()=>{
  const {run,value}=fixture();
  run(`const mirrorStart=JSON.stringify(state);
    function playMirror(reverse,method,topic,level,purpose,proofs,win){
      state=JSON.parse(mirrorStart);
      state.turn=12;
      const p=state.protagonist,n=state.npcs[actor],peer=state.npcs[friend];
      p.attributes.忌惮=40;
      Object.assign(n,{rank:p.rank,attributes:{才华:70},fear:40,favor:25,silver:115,formulaVitality:65,
        formulaVitalityMax:70,lifeArc:{ties:{[friend]:20}}});
      peer.lifeArc={ties:{[actor]:20}};
      state.factions=[{name:'承明宫',leader:actor,members:[friend]}];
      state.relationships[friend].value=20;
      // 用真实判定函数选择两组边界点数，两边取相同的案号、日期、把柄和旁证。
      const id=Array.from({length:1000},(_,i)=>'mirror-'+i)
        .find(key=>{const {roll}=layoutRoll(state,key,state.turn,50);return win?roll<12:roll>=88});
      const evidence=Array.from({length:proofs},(_,i)=>({id:'p'+i,title:'证词'+i,text:'私下原文'}));
      if(proofs)evidence.push({...evidence[0]});
      let receipt,chance,roll,preview,again;
      if(reverse){
        state.secrets=[{holder:actor,who:'主控',id:'实据',text:topic,kind:'把柄',level,evidence}];
        const sc=forced(method,level,id);
        preview=UI.responseHtml();
        receipt=resolveResponse(sc);
        chance=100-receipt.chance;roll=99-receipt.roll;
        again=resolveResponse(sc);
      }else{
        const item=leverage(id,level);
        item.createdTurn=state.turn;item.evidence=evidence;
        const selection={id:purpose,ally:friend};
        preview=UI.layoutGoalPreview(item,selection);
        receipt=resolveLeverageLayout(state,item,selection);
        chance=receipt.chance;roll=receipt.roll;
        again=resolveLeverageLayout(state,item,selection);
      }
      const main=[p.attributes.忌惮,p.silver,mlFavor(state),p.attributes.体质,state.relationships[friend].value];
      const other=[n.fear,n.silver,n.favor,n.formulaVitality,n.lifeArc.ties[friend]];
      return {attacker:reverse?other:main,defender:reverse?main:other,ally:peer.lifeArc.ties[actor],
        chance,roll,again,purpose:receipt.purpose,preview,status:receipt.status,bond:state.relationships[actor].value};
    }`);
  const methods=[
    ['allotment','份例','silver',1],['rumor','私递书信','fear',0],['frame','冒领','fear',0],
    ['steal','御前','favor',2],['divide','离间','bond',4],['medicine','脉案','health',3]
  ];
  for(const [method,topic,purpose,index] of methods)for(const level of [1,2,3])for(const win of [true,false]){
    let earlier;
    for(const proofs of [0,1,3]){
      const args=JSON.stringify([method,topic,level,purpose,proofs,win]);
      const [active,reverse]=value(`[false,true].map(side=>playMirror(side,...${args}))`);
      const points=level+1,loss=purpose==='silver'?points*2:points;
      const attacker=[40+(win?points:-points),115,25,65,20],defender=[40,115,25,65,20];
      if(win)defender[index]-=loss;
      else defender[0]+=points;
      assert.equal(active.chance,reverse.chance,args);
      assert.equal(active.roll,reverse.roll,args);
      assert.equal(active.bond,-37,args);
      assert.equal(reverse.bond,-36,args);
      assert.equal(active.ally,defender[4],args);
      assert.equal(reverse.ally,20,args);
      assert.equal(active.status,win?'success':'failure',args);
      assert.equal(reverse.status,win?'failure':'success',args);
      for(const result of [active,reverse]){
        assert.deepEqual(result.attacker,attacker,args);
        assert.deepEqual(result.defender,defender,args);
        assert.equal(result.purpose,purpose,args);
        assert.equal(result.again,null,args);
        assert.ok(result.preview.includes('−'+loss),args);
        assert.ok(!result.preview.includes('私下原文'));
        assert.ok(result.chance>=12&&result.chance<=88);
      }
      if(earlier!==undefined)assert.equal(active.chance,Math.min(88,earlier+(proofs===1?11:22)),args);
      earlier=active.chance;
    }
  }
});

test('旧账与所图分开，私扣份例也可为争宠，跨槽后只按已预告的帝宠结算',()=>{
  const {run,value}=fixture();
  run(`state.npcs[actor].hidden={当前目标:'借旧事让主控失宠'};
    schemeTick();const original=now().response.seed;
    saveToSlot(1);loadFromSlot(SV.manual(1));
    state.npcs[actor].hidden.当前目标='追缴份银';
    const sc=now();`);
  assert.equal(run('sc.response.kind'),'allotment');
  assert.equal(run('sc.response.purpose'),'favor');
  assert.equal(run('sc.response.seed===original'),true);
  for(const markup of ['UI.responseHtml()','UI.responseHtml(true)']){
    assert.match(run(markup),/私扣份例.*削减帝宠.*帝宠 −2/s);
    assert.doesNotMatch(run(markup),/王贵妃|借旧事|银两 −/);
  }
  run(`layoutRoll=()=>({won:true,roll:0});const receipt=resolveResponse(sc)`);
  assert.deepEqual(value('stats()'),[20,115,70,-36]);
  assert.equal(run('mlFavor(state)'),23);
  assert.match(run('receipt.effect'),/发难者忌惮 \+2 · 帝宠 −2/);
  assert.match(run('receipt.story'),/御前/);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/追缴|王贵妃|借旧事/);
});

test('点名离间按本名锁定当事人，不能改选好感更高的人，点名多人或已退场时也不改扣',()=>{
  const {run,value}=fixture();
  run(`state.turn=12;layoutRoll=()=>({won:true,roll:0});
    state.npcs.李妃={name:'李妃',known:true,rank:'正三品 妃'};
    state.relationships.李妃={type:'好感',value:80};
    state.npcGoalCards={王玉容:'借份例一事离间主控与周婉'};
    const first=forced('allotment',2,'one');`);
  assert.equal(run('first.response.purpose'),'bond');
  assert.equal(run('first.response.ally'),'周嫔');
  assert.match(run('UI.responseHtml()'),/周嫔好感 −3/);
  run(`resolveResponse(first);state.turn++;
    state.npcGoalCards.王玉容='离间主控与周嫔、李妃';
    const unclear=forced('allotment',2,'two');
    state.npcGoalCards.王玉容='离间主控与周嫔';state.npcs[friend].dead=true;
    const absent=forced('allotment',2,'three');`);
  assert.equal(run('unclear.result===absent.result&&absent.result==="stood-down"'),true);
  assert.deepEqual(value('[state.relationships[friend].value,state.relationships.李妃.value]'),[44,80]);
  assert.deepEqual(value('stats()'),[20,115,71,-36]);
});

test('自保、否定和针对别人的目标不套在主控身上，明确削弱威势才覆盖份例追银',()=>{
  const {run}=fixture();
  run(`const purposeOf=goal=>{state.npcs[actor].lifeArc={goal};return npcLayoutPurpose(state,actor)?.purpose}`);
  for(const text of ['担心自己失宠','不争宠','避免伤身','无意立威','使周嫔失宠','离间盟友并追缴份银']){
    assert.equal(run(`purposeOf('${text}')`),undefined,text);
  }
  assert.equal(run("purposeOf('借旧案削弱主控的威势')"),'fear');
  assert.equal(run("forced('allotment').response.purpose"),'fear');
  assert.match(run('UI.responseHtml()'),/你的忌惮 −2/);
  assert.doesNotMatch(run('UI.responseHtml()'),/银两 −/);
});

test('离间只扣开案时指定的人，盟友或帝宠对象缺失不转扣威势，也不改扣新盟友',()=>{
  const {run,value}=fixture();
  run(`state.turn=12;layoutRoll=()=>({won:true,roll:0});
    const sc=forced('divide',2,'fixed');
    state.npcs.李妃={name:'李妃',known:true,rank:'正三品 妃'};
    state.relationships.李妃={type:'好感',value:80};
    saveToSlot(1);loadFromSlot(SV.manual(1));`);
  assert.equal(run('now().response.ally'),'周嫔');
  assert.match(run('UI.responseHtml()'),/周嫔好感 −3/);
  run('resolveResponse(now())');
  assert.deepEqual(value('[state.relationships[friend].value,state.relationships.李妃.value]'),[44,80]);
  run(`state.turn++;const second=forced('divide',2,'gone');state.npcs.李妃.dead=true;
    const earlier=stats();const retired=resolveResponse(second);`);
  assert.equal(run('retired.status'),'withdrawn');
  assert.deepEqual(value('stats()'),value('earlier'));
  assert.equal(run('state.relationships[friend].value'),44);
  run(`state.turn++;state.npcs[friend].known=false;delete state.relationships.皇帝;
    const gone=forced('divide',1,'no-ally'),missing=forced('steal',1,'no-emperor');`);
  assert.equal(run('gone.result===missing.result&&gone.result==="stood-down"'),true);
  assert.equal(run('now()'),undefined);
  assert.deepEqual(value('stats()'),value('earlier'));
});

test('旧档按案由恢复待办，已结回执按历史原样保留。帝宠兼容本名数字与零余额',()=>{
  const {run,value}=fixture();
  run(`state.turn=12;layoutRoll=()=>({won:true,roll:0});
    state.world.emperor.name='李琮';delete state.relationships.皇帝;state.relationships.李琮=2;
    const sc=forced('steal',3,'old');
    delete sc.response.purpose;state.npcs[actor].hidden={当前目标:'打压新贵'};
    saveToSlot(1);loadFromSlot(SV.manual(1))`);
  assert.equal(run('now().response.purpose'),'favor');
  assert.match(run('UI.responseHtml()'),/帝宠 −4.*眼下最多扣 2/);
  run(`const historical=resolveResponse(now());
    delete historical.purpose;historical.effect='旧档所记 · 帝宠 −18';saveToSlot(2);loadFromSlot(SV.manual(2))`);
  assert.equal(run('state.relationships.李琮'),0);
  assert.deepEqual(value('stats()'),[20,115,72,-36]);
  assert.equal(run('resolveResponse(state.schemes.at(-1))'),null);
  assert.match(run('UI.layoutLedgerHtml()'),/旧档所记 · 帝宠 −18/);
  assert.doesNotMatch(run('UI.layoutLedgerHtml()'),/undefined|NaN/);
  run(`state.turn++;state.npcs[actor].hidden={};state.protagonist.silver=0;
    state.inventory=[{name:'免罪金牌（小）',count:1}];
    const zero=resolveResponse(forced('allotment',1,'bottom'));`);
  assert.equal(run('state.inventory[0].count'),1);
  assert.equal(run('state.protagonist.silver'),0);
  assert.match(run('zero.effect'),/银两已到下限/);
  assert.doesNotMatch(run('zero.story'),/追缴/);
});

test('一键旧档补银和体质只在得手后写入，重读不重补，不能动妃嫔的病况与根基',()=>{
  const {run,value}=fixture();
  run(`const n=state.npcs[actor];n.health='略有风寒';
    const row=leverage('silver',3),before=JSON.stringify(n),budget=monthlySalaryFor(n.rank),initial=hiddenFormulaVitality(n,actor);
    const previews=['health','silver','favor','fear'].map(id=>UI.layoutGoalPreview(row,{id}));`);
  assert.ok(run('before===JSON.stringify(n)'));
  assert.match(run('previews.join(" ")'),/体质 −4.*银两 −8.*宠爱 −4.*忌惮 −4/);
  run(`layoutRoll=()=>({won:true,roll:0});
    resolveLeverageLayout(state,row,{id:'silver'});
    resolveLeverageLayout(state,leverage('health',2),{id:'health'});
    saveToSlot(1);loadFromSlot(SV.manual(1));`);
  assert.equal(run('state.npcs[actor].silver'),run('budget-8'));
  assert.equal(run('hiddenFormulaVitality(state.npcs[actor],actor)'),run('initial-3'));
  assert.equal(run('state.npcs[actor].health'),'略有风寒');
  assert.equal(run('state.npcs[actor].formulaVitalityMax'),run('initial'));
  assert.equal(run('state.npcs[actor].favor'),52);
  assert.deepEqual(value('stats()'),[27,115,68,-38]);
  run(`state.npcs[actor].silver=1;state.npcs[actor].formulaVitality=2;
    resolveLeverageLayout(state,leverage('silver2',2),{id:'silver'});
    resolveLeverageLayout(state,leverage('health2',2),{id:'health'});
    saveToSlot(2);loadFromSlot(SV.manual(2))`);
  assert.equal(run('state.npcs[actor].silver'),0);
  assert.equal(run('hiddenFormulaVitality(state.npcs[actor],actor)'),1);
  assert.match(run('state.layoutResults.at(-1).effect'),/体质 −1/);
});

test('主动布局只可选同派相识者。查证保留所选对象和扣减量，不泄露暗账里的私交',()=>{
  const {run,value,get}=fixture();
  run(`const l=leverage('choice',2),key=pendingKey(l),n=state.npcs[actor];
    const other='李妃';
    state.npcs[other]={name:other,rank:'正三品 妃',known:false};
    n.lifeArc={ties:{[friend]:16,[other]:22}};
    state.npcs[friend].lifeArc={ties:{[actor]:16}};`);
  assert.doesNotMatch(run('UI.leverageGoalHtml(l,key)'),/value="bond"|李妃/);
  run('state.factions=[{name:"含凉殿",leader:actor,members:[friend,other]}]');
  assert.match(run('UI.leverageGoalHtml(l,key)'),/离间她与盟友.*周嫔/s);
  assert.doesNotMatch(run('UI.leverageGoalHtml(l,key)'),/李妃/);
  assert.equal(run('resolveLeverageLayout(state,l,{id:"bond",ally:other})'),null);
  assert.equal(run('state.spyLeverages.length'),1);
  get('#intrigueGoalChoice').value='bond';
  get('#layoutAlly').value='周嫔';
  run('UI.updateLeverageGoal(key)');
  const preview=get('#layoutPreview').textContent;
  assert.match(preview,/王贵妃与周嫔的交情 −3/);
  run(`let rendered;UI.renderSheet=()=>{rendered=UI.sheetLeverageDetail(key)};
    Math.random=()=>0;Game.gatherLeverageEvidence(key);
    layoutRoll=()=>({won:true,roll:0});`);
  assert.match(run('rendered'),/value="bond" selected/);
  assert.match(run('rendered'),/value="周嫔" selected/);
  assert.ok(run('rendered').includes(preview));
  assert.equal(get('#layoutPreview').textContent,preview);
  run('resolveLeverageLayout(state,l,UI.pendingIntrigueGoal());saveToSlot(1);loadFromSlot(SV.manual(1))');
  assert.deepEqual(value('[state.npcs[actor].lifeArc.ties[friend],state.npcs[friend].lifeArc.ties[actor]]'),[13,13]);
  assert.equal(run('state.npcs[actor].lifeArc.ties[other]'),22);
  assert.equal(run('state.relationships[friend].value'),47);
  assert.equal(run('state.layoutResults[0].ally'),run('friend'));
  assert.match(run('UI.layoutLedgerHtml()'),/离间她与周嫔/);
});

test('请托和含糊的自定目的不连带扣点，清晰的单一目的只按等级，不接受传入的伤害或第三人',()=>{
  const {run,value}=fixture();
  run(`layoutRoll=()=>({won:true,roll:0});
    const tryGoal=(id,text)=>resolveLeverageLayout(state,leverage(text,1),
      {id,text,purpose:'silver',damage:[{kind:'体质',amount:55}],target:friend});`);
  for(const [id,text] of [['help','请她替我追缴份银'],['custom','让她收回对春韶的指控'],['custom','不要降低她的帝宠'],
    ['custom','让她降低忌惮和宠爱'],['custom','避免损伤我的体质']]){
    assert.equal(run(`tryGoal('${id}','${text}').purpose`),'story');
  }
  assert.deepEqual(value('stats()'),[30,115,68,-41]);
  assert.equal(run('state.npcs[actor].silver'),undefined);
  assert.equal(run('state.npcs[actor].favor'),52);
  assert.equal(run('state.npcs[actor].formulaVitality'),undefined);
  assert.equal(run("tryGoal('custom','削减她的帝宠。').purpose"),'favor');
  assert.equal(run('state.npcs[actor].favor'),50);
  assert.equal(run('state.npcs[friend].fear'),53);
  assert.equal(run('state.relationships[friend].value'),47);
  assert.deepEqual(value('stats()'),[32,115,68,-42]);
  assert.equal(run("tryGoal('custom','削减周婉的帝宠').purpose"),'story');
  assert.equal(run('state.npcs[actor].favor'),50);
  assert.equal(run('state.npcs[friend].favor'),undefined);
});

test('威势上限、手中成色、对手才华和位份在主控一键布局时同样有效。伪件没有真凭据加成',()=>{
  const {run}=fixture();
  run(`const item=leverage('attacker',2),n=state.npcs[actor],l=item.spyLeverage;
    const before=layoutOdds(item);n.attributes={才华:80}`);
  assert.equal(run('before-layoutOdds(item)'),4);
  assert.equal(run('n.fear=76;before-layoutOdds(item)'),5);
  assert.ok(run("n.rank='正六品 美人';layoutOdds(item)>before-5"));
  run(`n.fear=100;n.rank='正二品 贵妃';const trueCard=layoutOdds(item);l.forgery={quality:73};`);
  assert.equal(run('trueCard-layoutOdds(item)'),11);
  run(`l.forgery.quality=0;state.protagonist.attributes.忌惮=1;
    layoutRoll=()=>({won:false,roll:99})`);
  assert.equal(run('layoutOdds(item)'),12);
  run('const loss=resolveLeverageLayout(state,item,{id:"favor"})');
  assert.equal(run('state.protagonist.attributes.忌惮'),0);
  assert.equal(run('state.npcs[actor].fear'),100);
  assert.equal(run('state.npcs[actor].favor'),52);
  assert.equal(run('loss.effect'),'王贵妃忌惮 已到上限 · 你的忌惮 −1 · 对你的好感 −1');
});

test('同案只耗一件护具。开案、查阅和还原均不花，护住时不再连耗耳报铃',()=>{
  for(const [method,item] of [['medicine','避毒珠'],['medicine','玉髓杯'],['frame','藏锋匣'],['allotment','免罪金牌（小）']]){
    const {run,value}=fixture();
    run(`state.inventory=[{name:'${item}',count:2},{name:'耳报铃',count:1}];
      const items=()=>state.inventory.map(x=>x.count);
      const targets=()=>[...stats().slice(0,2),state.protagonist.attributes.体质];
      forced('${method}');UI.responseHtml();saveToSlot(1);loadFromSlot(SV.manual(1));UI.responseHtml()`);
    const start=value('targets()');
    assert.equal(run('responseProtected(state,now())'),item);
    assert.equal(run('responseOdds(now()).guard'),0);
    assert.deepEqual(value('items()'),[2,1]);
    run('layoutRoll=()=>({roll:100,won:false});resolveResponse(now())');
    assert.deepEqual(value('items()'),[2,1]);
    run(`loadFromSlot(SV.manual(1));layoutRoll=()=>({roll:0,won:true});const sc=now();resolveResponse(sc);resolveResponse(sc)`);
    assert.deepEqual(value('items()'),[1,1]);
    assert.deepEqual(value('targets()'),start);
    assert.equal(run('state.npcs[actor].fear'),70);
    assert.ok(run('sc.receipt.effect').includes(item));
  }
});

test('耳报铃只在发难时示警一次，重复换档不再耗用或叠加成算',()=>{
  const {run,value}=fixture();
  run(`state.inventory=[{name:'耳报铃',count:2}];forced('allotment');
    const saved=()=>[state.inventory[0].count,responseOdds(now()).guard,odds()];
    saveToSlot(1)`);
  assert.deepEqual(value('saved()'),[1,8,54]);
  run(`loadFromSlot(SV.manual(1));openResponse(now());UI.responseHtml();schemeTick();loadFromSlot(SV.manual(1))`);
  assert.deepEqual(value('saved()'),[1,8,54]);
  run('const sc=now();resolveResponse(sc);resolveResponse(sc)');
  assert.equal(run('state.inventory[0].count'),1);
  assert.match(run('sc.receipt.effect'),/耳报铃/);
});

test('内测按人翻账与公开暗流账都只写已确认的递状人，不提前串联名字或重复记账',()=>{
  const {run}=fixture();
  run(`location.hostname='dev.hongqiangyin-preview.pages.dev';
    const book=id=>UI.journalTimeline(id,UI.journalCast(),state.turn);
    schemeTick();saveToSlot(1)`);
  assert.doesNotMatch(run('book(actor)'),/私扣份例/);
  run('resolveResponse(now())');
  assert.doesNotMatch(run('book(actor)'),/私扣份例/);
  assert.doesNotMatch(run('book("@me")'),/王贵妃|王玉容/);
  assert.match(run('book("@me")'),/幕后人未明/);
  assert.equal((run('book("@me")').match(/「私扣份例」反制未成/g)||[]).length,1);
  run('loadFromSlot(SV.manual(1));collectLayoutEvidence(state,now(),2);resolveResponse(now())');
  assert.match(run('book(actor)'),/私扣份例/);
  assert.match(run('book("@me")'),/王贵妃/);
  assert.doesNotMatch(run('book(friend)'),/私扣份例/);
});

test('等待判词期间只能等待，完整结果展示后才能进入下一旬且只扣一次',async()=>{
  const {run,value,get}=fixture();
  run(`schemeTick();routedModelReady=()=>true;var release;
    requestLayoutStory=()=>new Promise((resolve,reject)=>release=()=>reject(new Error('timeout')))`);
  const pending=run('Game.nextTurn()');
  assert.equal(get('#layoutResultDone').hidden,true);
  run('Game.finishLayoutResult()');
  assert.equal(get('#layoutResultDialog').open,true);
  assert.equal(run('Game._layoutJob.controller.signal.aborted'),false);
  assert.equal(run('state.turn'),3);
  run('release()');
  await pending;
  assert.equal(get('#layoutResultDone').hidden,false);
  assert.match(resultText(get),/反制未成/);
  assert.deepEqual(value('stats()'),[20,111,70,-36]);
  await run('Game.nextTurn()');
  assert.equal(run('state.turn'),3);
  run('Game.finishLayoutResult()');
  assert.equal(run('state.turn'),4);
  assert.equal(run('state.protagonist.silver'),111);
});

test('局号分开抽签，旧案沿用 v342 开案时的点数；改名、换档不会把旧案换算法',()=>{
  const {run,value}=fixture();
  run(`const sc=forced('rumor',1,'old-seed');
    const old=JSON.stringify(['沈月华','赵曜','old-seed',state.turn]);
    sc.response.seed=old;
    const expected=99-hashStr('布局:'+old)%100;
    state.protagonist.name='陆檀';saveToSlot(1);loadFromSlot(SV.manual(1));`);
  assert.equal(run('resolveResponse(now()).roll'),run('expected'));
  assert.equal(run('resolveResponse(state.schemes[0])'),null);
  const pair=value(`['一','二'].map(noticeRunId=>layoutSeed({...state,noticeRunId},'sc-6-0',6))`);
  assert.notEqual(pair[0],pair[1]);
});

test('主动布局成败都会留下亲历，敢于还击者再起时有前因，化解后不能拿同一张旧账重开',()=>{
  for(const won of [false,true]){
    const {run}=fixture();
    run(`state.turn=10;state.npcs[actor].memories=[];
      layoutRoll=()=>({won:${won},roll:${won?5:95}});
      const item=leverage('旧信',2);
      item.spyLeverage.fact='王贵妃曾将书信托人带出宫门。';
      const outcome=resolveLeverageLayout(state,item,{id:'favor'});
      state.turn=11;
      const host=responseCandidate(state,actor),source=host.source;
      const method=chooseResponseMethod(state,host);
      const sc=spawnScheme(state,actor,method);openResponse(sc,host);`);
    assert.equal(run('outcome.reaction'),'还击');
    assert.equal(run('source.type'),'还击');
    assert.equal(run('sc.response.kind'),'rumor');
    assert.equal(run('outcome.usedAgainstPlayer'),true);
    assert.match(run('layoutWitnessBrief(state,actor)'),/芥蒂/);
    assert.doesNotMatch(run('layoutWitnessBrief(state,friend)'),/芥蒂|王贵妃/);
    assert.doesNotMatch(run('UI.responseHtml()'),/得了手|未能如愿|王贵妃/);
    run('sc.response.identified=true;const first=resolveResponse(sc);const draft=layoutDrafts.get(first)');
    assert.match(run('draft.facts.旧事.join("")'),/书信托人/);
    assert.equal(run('draft.facts.前案.把柄'),run('outcome.leverage'));
    assert.equal(run('draft.facts.场所'),'宫门');
    assert.match(run('first.story'),/书信托人/);
    assert.ok(run('!first.story.includes(draft.facts.关联)'));
    assert.match(run('draft.facts.关联'),won?/得了手/:/未能如愿/);
    run('state.turn=23;saveToSlot(1);loadFromSlot(SV.manual(1))');
    assert.equal(run('responseSource(state,actor)'),null);
    assert.equal(run('responseCandidate(state,actor)'),null);
    run(`state.secrets.push({id:'newproof',who:'主控',kind:'把柄',holder:actor,level:2,text:'另一次书信往来'});`);
    assert.equal(run('responseSource(state,actor).id'),'newproof');
    assert.equal(run('chooseResponseMethod(state,responseCandidate(state,actor)).id'),'rumor');
  }
});
test('主动布局后的修好与避让落实到本人拜访和援助，旧交不会无故转为报复',()=>{
  const {run,value}=fixture();
  run(`state.turn=10;state.npcs[actor].memories=[];state.relationships[actor]={type:'好感',value:48};
    const ahead=JSON.stringify(state);
    function attitude(avoid){
      state=JSON.parse(ahead);
      if(avoid){state.protagonist.attributes.忌惮=95;state.npcs[actor].fear=5;state.relationships[actor].value=15}
      const outcome=resolveLeverageLayout(state,leverage('旧印'),{id:'fear'});
      state.turn++;
      const sc={id:'他案',who:friend,stage:'布子',method:'allotment',severity:1,clues:[]};
      state.schemes.push(sc);openResponse(sc);
      const help=responseAidOffer(state,sc,actor);
      return [outcome.reaction,help.points,!!responseCandidate(state,actor),layoutWitnessBrief(state,actor)];
    }
    const pair=[attitude(false),attitude(true)];`);
  assert.deepEqual(value('pair.map(a=>a.slice(0,3))'),[['拉拢',9,false],['避让',0,false]]);
  assert.match(run('pair[0][3]'),/修好/);assert.match(run('pair[1][3]'),/少交底/);
});

test('两宫暗流限已听到并牵涉私交或本人出手的记录，案卷存在不代表必然牵连',()=>{
  const {run}=fixture();
  run(`state.turn=11;state.npcs[actor].memories=[];
    const t={turn:10,by:actor,against:friend,about:[actor,friend],notice:'王贵妃质问周嫔为何私改花签。',fact:'不可见的案底'};
    const c={id:'floral',actor,victim:friend,trail:[t]};state.npcLife.currents=[c]`);
  assert.equal(run('courtResponseSource(state,actor)'),null);
  run('t.heard=10;state.relationships[friend].value=15');
  assert.equal(run('courtResponseSource(state,actor)'),null);
  run('state.relationships[friend].value=52');
  assert.equal(run('courtResponseSource(state,actor).type'),'牵连');
  assert.equal(run('responseCandidate(state,actor).intent.named[0]'),'周嫔');
  assert.doesNotMatch(run('JSON.stringify(responseSource(state,actor))'),/不可见/);
  run('state.turn=17');assert.equal(run('responseSource(state,actor)'),null);
  run(`c.trail.push({turn:16,move:'silence',recipient:actor,heard:16,fact:'你当面叫她不要再提那件事。'})`);
  assert.equal(run('responseSource(state,actor).type'),'插手');
  assert.equal(run('c.trail.length'),2);assert.equal(run('c.closed'),undefined);
});

test('没有可扣余额时自动计划不启动。有孕只能提高动机，态度和冷却仍然有效',()=>{
  const {run}=fixture();
  run(`state.turn=9;state.protagonist.silver=0;const none=responseCandidate(state,actor)`);
  assert.equal(run('chooseResponseMethod(state,none)'),null);
  run(`state.protagonist.silver=200;state.npcs[actor].memories=[];
    state.relationships[actor]={type:'好感',value:7};`);
  assert.equal(run('responseCandidate(state,actor)'),null);
  run(`state.pregnancy={confirmed:true,envy:[actor],confirmTurn:2};const candidate=responseCandidate(state,actor)`);
  assert.equal(run('chooseResponseMethod(state,candidate).id'),'medicine');
  assert.ok(run('openingRisk(candidate)>0&&openingRisk(candidate)<50'));
  run(`const sc=spawnScheme(state,actor,chooseResponseMethod(state,candidate));openResponse(sc,candidate);
    resolveResponse(sc);state.turn+=19;`);
  assert.equal(run('responseCandidate(state,actor)'),null);
  assert.equal(run('compactState(state,"拜访周嫔").pregnancy.envy'),undefined);
});

test('多位证人均有具体作用，幕后未明的案卷不夹带姓名、证词底稿、婉拒者、种子或私人旧案',()=>{
  const {run,value}=fixture();
  run(`state.turn=11;state.layoutResults=[{id:'旧事',turn:8,status:'failure',target:actor,summary:'王贵妃有一份私账',goal:'削弱威势'}];
    state.npcLife.currents=[{id:'案底',trail:[{heard:10,turn:10,notice:'王贵妃与周嫔交恶',fact:'只存底稿'}]}];
    const sc=forced('allotment',2,'names');collectLayoutEvidence(state,sc,0);
    askResponseAid(state,sc,actor);askResponseAid(state,sc,friend);askResponseAid(state,sc,maid);
    layoutRoll=()=>({won:false,roll:99});const result=resolveResponse(sc);const mark=layoutDrafts.get(result);
    const speaker=state.npcs[maid].name;
    const good={status:'success',target:'主控',purpose:'silver',
      opening:'内务府送来一张问帖，指你私扣份例。你问短在哪一笔，回话却只说是这一月。',
      exchange:'周嫔将你的申辩递上。'+speaker+'站出来作证，指明她经手的正是交割簿上那几项。你请人将拨出去的数目重念一回。',
      turn:'领出的数合了，指控却始终说不出哪一手出了短缺。你指着账尾，等来的只有一阵沉默。',
      ending:'内务府将问帖收回，月例照旧。'};
    const parse=(change={})=>parseLayoutStory(JSON.stringify({...good,...change}),mark,state);`);
  assert.equal(run('responseOdds(sc).aid'),22);
  assert.deepEqual(value('mark.facts.援助.map(a=>a.所为)'),['代递申辩','据实作证']);
  assert.doesNotMatch(run('JSON.stringify(mark)'),/王贵妃|王玉容|只存底稿|私账|婉拒|v2:|还击/);
  assert.match(run('mark.facts.证据[0].核得'),/总数/);
  assert.match(run('result.story'),/周嫔.*申辩/);
  assert.ok(run('result.story.includes(speaker)'));
  assert.equal(run('parse().split("\\n").length'),4);
  for(const variant of [
    "{target:'周嫔'}","{purpose:'health'}","{status:'failure'}","{changes:['银两 +2']}",
    "{turn:good.turn+'真正的幕后人就是王贵妃。'}","{turn:good.turn+'林贵妃忽然到场作证。'}",
    "{turn:good.turn+'另有证人献上凭据。'}","{turn:good.turn+'再罚禁足一旬。'}",
    "{turn:good.turn+'幕后之人是尚宫。'}","{turn:good.turn+'另罚二十两银子。'}",
    "{exchange:good.exchange.replace('作证','拒绝作证').replace('经手','转述')}",
    "{ending:'内务府按例追缴了份银。'}","{exchange:good.exchange.replace(speaker,'她')}",
    "{exchange:good.exchange.replace('交割簿','册子')}","{exchange:good.exchange.replace('申辩','问候')}"]){
    assert.throws(()=>run('parse('+variant+')'),undefined,variant);
  }
  assert.doesNotMatch(run('JSON.stringify(result)'),/王玉容|只存底稿|v2:/);
  run("mark.facts.证据[0].题名='已核证词 1';good.exchange=good.exchange.replace('交割簿','已核证词 1')");
  assert.match(run('parse()'),/已核证词 1/);
  assert.throws(()=>run("parse({ending:good.ending+'另罚5两。'})"));
});


test('结案只收成功落档的完整回包，校验纠错沿用一次行动，等待时不能跳过，空包、中断、切档及写盘失败都不扣',async()=>{
  for(const mode of ['repair','invalid','early-finish','closed','stale','save-failed','missing']){
    const {run,value,ctx}=fixture(),sent=[],debited=[];
    let release;
    Object.assign(ctx,{URL,crypto,TextEncoder,Trial:{scope:true,usesInk:()=>true,routeType:()=> 'hui',
      routeModel:()=> 'deepseek-flash',endpoint:()=> 'https://local.invalid/api/trial/chat',refresh(){}},
      fetch:async(url,opts)=>{
        const body=JSON.parse(opts.body);
        if(String(url).endsWith('/settle')){
          debited.push(body);
          assert.match(run('loadCurrent().state.schemes[0].receipt.story'),/头一笔数目/);
          return Response.json({settled:true});
        }
        sent.push(body);
        if(['early-finish','closed','stale'].includes(mode))await new Promise(r=>release=r);
        const bad=mode==='invalid'||mode==='repair'&&sent.length===1;
        const data={status:'failure',target:'主控',purpose:'silver',
          opening:'内务府拿私扣份例一事来问你。你请人从头一笔数目讲起，究竟是哪一处支得少了？',
          exchange:'「娘娘，拨出来是一回事，交到人手里是另一回事。」你正要还口，却找不到一处可以当面核对的地方。',
          turn:'话问了几遍，仍绕不过发到各人手里的那一步。你这才听出原先的辩解落了空。',
          ending:bad?'问帖撤下，月银照旧。':'内务府仍从你的私银中追缴了这一笔。'};
        return Response.json({choices:[{message:{content:JSON.stringify(data)},finish_reason:'stop'}],
          inkReceipt:mode==='missing'?undefined:'accepted-'+sent.length});
      }});
    run(`schemeTick();routedModelReady=()=>true;saveToSlot(1);
      const originalSave=saveActionProgress;let saves=0;
      saveActionProgress=(...args)=>++saves===2&&${mode==='save-failed'}?false:originalSave(...args)`);
    const playing=run('Game.nextTurn()');
    assert.equal(run('loadCurrent().state.schemes[0].receipt.status'),'failure');
    if(mode==='early-finish'||mode==='closed'){
      assert.equal(run('Game._layoutJob.ready'),false);
      assert.equal(run("$('#layoutResultDone').hidden"),true);
      run('Game.finishLayoutResult()');
      assert.equal(run('state.turn'),3);
      assert.equal(run('Game._layoutJob.dialog.open'),true);
      assert.equal(debited.length,0);
      if(mode==='closed')run('Game._layoutJob.dialog.close();Game._layoutJob.closed()');
      release();
    }
    if(mode==='stale'){run('loadFromSlot(SV.manual(1))');release()}
    await playing;
    await new Promise(r=>setImmediate(r));
    assert.equal(sent.length,['repair','invalid'].includes(mode)?2:1,mode);
    assert.equal(new Set(sent.map(x=>x.actionId)).size,1);
    assert.doesNotMatch(JSON.stringify(sent),/王贵妃|王玉容|对份例账目的说法/);
    const used=mode==='repair'||mode==='early-finish';
    assert.equal(debited.length,used?1:0,mode);
    if(mode==='stale'){assert.equal(run('state.protagonist.silver'),115);continue}
    const story=run('state.schemes[0].receipt.story');
    assert.deepEqual(value('stats()'),[20,111,70,-36]);
    if(used){
      assert.equal(run('Game._layoutJob.ready'),true);
      assert.equal(debited[0].actionId,sent[0].actionId);
      assert.equal(debited[0].inkReceipt,mode==='repair'?'accepted-2':'accepted-1');assert.match(story,/头一笔数目/);
    }else assert.doesNotMatch(story,/头一笔数目/);
    assert.equal(story,run('loadCurrent().state.schemes[0].receipt.story'));
  }
});

test('旬末复核具名递状、三份凭据和作保。原案人可追叙，不代言，不混用身份，诊断匿名',async()=>{
 const {run}=fixture();
 run(`state.mainLine=null;state.relationships[friend].value=95;
 const sc=forced('duty',2);
 sc.response.purpose='fear';
 sc.response.identified=true;
 sc.response.evidence=RESPONSE_CASES.duty.leads.map(([,title,text])=>({title,text}));
 askResponseAid(state,sc,friend);
 layoutRoll=()=>({won:false,roll:90});
 const result=resolveResponse(sc),mark=layoutDrafts.get(result);
 const good={status:'success',target:'主控',purpose:'fear',
   scene:'值房里有人指你私换当值。递状人是王贵妃。掌事问：「沈美人，换班可是你吩咐的？」你请她翻看交班牌，发牌时你还没遣人到值房。轮值旧册上，两班历来可以互代。值房具结也写明，经手人没见过你亲自点人。周嫔出面作保。掌事把旧例与今日的时辰一一核对，没再追问。',
   ending:'值房撤了这道问话。再传差事时，众人仍如常应声。'};
 const parse=scene=>parseLayoutStory(JSON.stringify({...good,scene}),mark,state);
 const why=scene=>{try{parse(scene);return ''}catch(e){return e.layoutReason}};
 var req;callModel=async(q,opt)=>{req=opt.messages;return JSON.stringify(good)};`);
 assert.equal(run('mark.facts.原案记录.援助[0]'),'周嫔 · 出面作保');
 assert.match(run('parse(good.scene)'),/周嫔出面作保/);
 const story=await run('requestLayoutStory(state,mark,{controller:new AbortController()})');
 assert.match(story,/递状人是王贵妃/);
 assert.doesNotMatch(run('JSON.stringify(req)'),/沈月华|王玉容|在场援助/);
 for(const [append,code] of [['周嫔道：「此事交给我。」','P1'],['「我来处置。」周嫔答道。','P1'],['递状人是周嫔。','P2'],['周嫔作证。','P3'],['另有证人递来一封信。','E1'],['遂罚禁足三日。','R1'],['沈月华上前。','P5']]){
   const reason=run('why(good.scene+'+JSON.stringify(append)+')');
   assert.ok(reason?.endsWith(code),code+' '+reason);
   assert.doesNotMatch(reason,/沈月华|周嫔|王贵妃|交班牌/);
 }
});
