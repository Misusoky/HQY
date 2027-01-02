import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read=f=>readFileSync(f,'utf8');
const scripts=['content','rules','family-origins','outside-palace','storage','model','ui','outside-talk','game']
  .map(file=>new vm.Script(read('js/'+file+'.js'),{filename:file+'.js'}));
function fixture(){
  const elements=new Map(),saved=new Map();
  function get(id){
    if(!elements.has(id)){
      const classes=new Set();
      elements.set(id,{id:id.slice(1),style:{},value:'',innerHTML:'',textContent:'',dataset:{},disabled:false,
        open:false,reset(){},focus(){},contains(){return false},querySelector:q=>get(id+' '+q),querySelectorAll:()=>[],
        classList:{add:t=>classes.add(t),remove:t=>classes.delete(t),contains:t=>classes.has(t),toggle(){}}});
    }
    return elements.get(id);
  }
  const c=vm.createContext({console,window:{addEventListener(){}},navigator:{},location:{search:''},AbortController,URL,
    crypto:{randomUUID:()=> 'offline-action-'+String(saved.size)},
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[],getElementById:id=>get('#'+id)},
    localStorage:{getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value)},
    setTimeout(){},clearTimeout(){},fetch(){throw Error('离线测试禁止网络请求')}});
  for(const script of scripts)script.runInContext(c);
  const run=src=>vm.runInContext(src,c);
  const result=src=>JSON.parse(run('JSON.stringify('+src+')'));
  run("$('#screen-create').classList.add('active');$('#screen-court').classList.add('active');crRollAll();cr.name='许静意';Game.readCourt=()=>null;Game.startWorldGen=()=>{}");
  return {run,get,result,saved};
}

test('十四份特殊身世直接套用本地数值包与家谱，不耗AI；原稿不带品级、固定任务或固定结局',async()=>{
  const {run,get,result}=fixture();
  const html=read('index.html');
  const ids=['surrender','convict','borrowed','minister','star','orphan','pact','witness','salt','fake','astrologer','troupe','mausoleum','posthouse'];
  run('let calls=[];callModel=async(m,o)=>{calls.push([m,o]);return JSON.stringify({grade:"正九品",family:[]})}');
  for(const key of ids){
    assert.ok(html.includes("Game.applyFamilyStoryPreset('"+key+"')"),key);
    run("Game.applyFamilyStoryPreset('"+key+"')");
    const draft=get('#courtFamilyStory').value;
    assert.ok(draft.length>60&&draft.length<=300,key+' len='+draft.length);
    assert.doesNotMatch(draft,/初封|结局|玩家必须|既定路线|正九品|正四品/);
    const pack=result("FamilyOrigins.presetPack('"+key+"')");
    assert.ok(pack&&pack.silver>=0&&pack.silver<=200,key+' silver');
    const attrVals=Object.values(pack.attrs);
    assert.ok(attrVals.every(v=>v>=50&&v<=75)&&attrVals.reduce((a,b)=>a+b,0)<=195,key+' attrs');
    const skillVals=Object.values(pack.skills);
    assert.ok(skillVals.length<=2&&skillVals.every(v=>v>0&&v%5===0)&&skillVals.reduce((a,b)=>a+b,0)<=40,key+' skills');
    assert.equal(await run('Game.generateOpeningRank()'),true);
    run('Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state)');
    const kin=result('state.familyHouse.people');
    assert.ok(kin.length>=2&&kin.every(p=>p.identity&&p.situation&&p.route),key);
    assert.ok(kin.filter(p=>p.route==='open').every(p=>p.goal),key);
    assert.equal(run('state.protagonist.familyBackstory'),draft);
    assert.equal(run('state.protagonist.silver'),pack.silver,key+' silver applied');
    assert.equal(run('state.protagonist.rank'),run("rankWithGrade(RANK_ORDER.find(t=>RANK_GRADE[t]==='"+pack.grade+"'))"),key+' rank applied');
    assert.equal(run('state.openingRoute?.id'),undefined);
    assert.equal(run('familyResidenceAvailable(state)'),false);
    assert.equal(run('familyLetters().length'),0);
    run('state=normalizeState(JSON.parse(JSON.stringify(state)))');
    assert.deepEqual(result('state.familyHouse.people'),kin);
  }
  assert.equal(run('calls.length'),0);
});

test('在押、受制、失踪和已故都不会因为找到侍女或读旧档而直接通书',()=>{
  const {run,result}=fixture();
  run("activePersonalMaids=()=>[{id:'春桃',sv:{}}];servantMoleActive=()=>false;servantEffectiveLoyalty=()=>90");
  for(const [key,roles] of [['convict',['父亲']],['borrowed',['嫡姐','生母']],['orphan',['父亲']],['heqin',['父亲','母亲','兄长']]]){
    run("state={turn:4,time:{xun:'下旬'},protagonist:{name:'许静意',familyBackstory:FamilyOrigins.draft('"+key+"')||HEQIN_FAMILY_PRESET}};initFamilyHouse(state);phase='FOCUS_SELECT'");
    for(const role of roles){
      const i=result('state.familyHouse.people.findIndex(p=>p.role==="'+role+'")');
      assert.ok(i>=0);
      run('state.familyHouse.people['+i+'].contactFound=true;initFamilyHouse(state)');
      assert.equal(run('beginFamilyInquiry('+i+')'),false);
      for(const via of ['official','secret'])assert.ok(run("familyMailBlocked('"+via+"','letter',"+i+")"));
      assert.doesNotMatch(run('UI.sheetFamilyPerson('+i+')'),/写家书|托人打听/);
    }
  }
});

test('改过的原稿不用原预设关系，按完整身世的结构化家谱核对引文、身份和重复人物',async()=>{
  const {run,get,result}=fixture();
  run("Game.applyFamilyStoryPreset('borrowed')");
  get('#courtFamilyStory').value='门第：吴家\n家中：姑母在城南开店，母亲下落未明。';
  run("Game.updateFamilyStoryCount();callModel=async()=>JSON.stringify({grade:'从九品',family:["+
    "{role:'姑母',name:'许秋华',quote:'姑母在城南开店',identity:'铺主',situation:'在城南经营铺面',field:'trade',goal:'攒钱赎铺',route:'open'},"+
    "{role:'姑母',name:'许秋桃',quote:'姑母在城南开店',route:'held'},"+
    "{role:'父亲',name:'许开',quote:'父亲在北镇任职',route:'open'},"+
    "{role:'母亲',name:'韩春',quote:'母亲下落未明',route:'lost'}]})");
  assert.equal(await run('Game.generateOpeningRank()'),true);
  run('Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state)');
  assert.deepEqual(result('state.familyHouse.people.map(p=>[p.role,p.contactChannel])'),[['姑母','known'],['母亲','closed']]);
  assert.match(run('UI.sheetFamilyPerson(0)'),/许秋华[\s\S]*攒钱赎铺/);
  assert.equal(run('state.protagonist.openingFamilyRoster'),undefined);
});

function game(origin='pact'){
  const f=fixture();
  f.run("Game.applyFamilyStoryPreset('"+origin+"')");
  f.run(
    "state={turn:4,time:{era:'永宁',year:1,month:3,xun:'下旬'},energy:50,inventory:[],relationships:{},world:{},pending:[],plots:[],"+
    "protagonist:{name:'许静意',rank:'正九品采女',attributes:{才华:61},silver:11,familyBackstory:$('#courtFamilyStory').value},"+
    "npcs:{春桃:{name:'春桃'}}};initFamilyHouse(state);phase='FOCUS_SELECT';"+
    "let courier=true,loyalty=40,mole=false,restricted=false;"+
    "activePersonalMaids=()=>courier?[{id:'春桃',sv:{status:'当差'}}]:[];servantEffectiveLoyalty=()=>loyalty;servantMoleActive=()=>mole;"+
    "courtDetained=()=>restricted;palaceNoticeReceipts=()=>[];"+
    "const O=OutsidePalace,h=()=>state.familyHouse,m=i=>h().mail.at(i),p=i=>O.person(h(),i),"+
    "step=()=>{state.turn++;tickFamilyHouse();tickFamilyHouse()},"+
    "reload=()=>{state=JSON.parse(JSON.stringify(state));initFamilyHouse(state);O.normalize(state)},"+
    "packet=(c,extra={})=>({who:c.who,rejected:false,outcome:'reply',action:'none',text:'你说的事，我记下了。',memory:'你托我留意消息。',...extra}),"+
    "post=(c,extra={})=>O.post(c,'原信，不替你作决定。',O.validate(c,packet(c,extra)));"
  );
  return f;
}

test('同一封信可先等消息，再据实送达，未到不得提前入账或把结果给剧情，跨档重复结算仅交付一次',()=>{
  const {run,result}=game();
  run("const c=O.context(0,'secret','errand');post(c,{outcome:'waiting',text:'我正托客商打听。',relation:'closer',finish:{outcome:'done',action:'silver',text:'五两已托来人捎上。',memory:'母亲替你捎来五两。'}})");
  assert.equal(run('state.energy'),45);
  assert.equal(run('state.protagonist.silver'),11);
  assert.equal(run('familyArrivals().length'),0);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'闲谈'))"),/五两已托|我正托/);
  assert.equal(run("post(c,{outcome:'refused'})"),null);
  assert.equal(run('state.energy'),45);
  run('reload();step()');
  assert.equal(run('m(0).stage'),'waiting');
  assert.equal(run('p(0).affection'),32);
  assert.equal(run('state.protagonist.silver'),11);
  assert.match(run("familyMailBlocked('secret','letter',0)"),/回音/);
  const progress=result('familyArrivals().map(a=>a.receipt)');
  assert.equal(progress.length,1);
  run('m(0).read=m(0).notified=true;reload();step();reload();tickFamilyHouse()');
  assert.equal(run('m(0).stage'),'done');
  assert.equal(run('p(0).affection'),32);
  assert.equal(run("state.npcs['春桃'].memories.length"),1);
  assert.equal(run('state.protagonist.silver'),16);
  assert.equal(run('familyArrivals().length'),1);
  assert.notEqual(run('familyArrivals()[0].receipt'),progress[0]);
  assert.match(run("familyMailBlocked('secret','errand',2)"),/六旬/);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run('h().mail.length'),1);
});

test('只有合规门路才接受请求，权限与角色编号由程序核对，模型无法借通用补丁改资源',()=>{
  const {run}=game();
  run("const c=O.context(0,'official','letter');state.time.xun='上旬'");
  assert.match(run("familyMailBlocked('official','letter',0)"),/下旬/);
  assert.equal(run("post(c)"),null);
  run('loyalty=39');
  assert.match(run("familyMailBlocked('secret','letter',0)"),/40/);
  run("loyalty=40;state.time.xun='下旬';restricted=true");
  assert.ok(run("O.blocked(0,'official','letter')"));
  run('restricted=false');
  for(const bad of [
    {who:'kin-1'},{action:'silver',outcome:'done'},{outcome:'waiting'},{outcome:'done',action:'rank'},
    {answer:'decline'},{outcome:'missing'},{memory:''},{rejected:'false'},{ask:{kind:'royal',title:'求官'}}
  ])assert.throws(()=>run('post(c,'+JSON.stringify(bad)+')'),/不合/);
  assert.equal(run('h().mail.length'),0);
  run("post(c,{outcome:'refused',text:'此事非我力所能及。',memory:'母亲拒绝过问内廷人事。',relation:'colder',statePatch:{protagonist:{silver:999},familyHouse:{lead:true}}});step()");
  assert.equal(run('state.protagonist.silver'),11);
  assert.equal(run('h().lead'),undefined);
  assert.equal(run('p(0).affection'),28);
  assert.match(run('p(0).memories.at(-1).text'),/拒绝/);
  assert.equal(run('m(0).stage'),'refused');
  run("state.energy=4;state.time.fastMonth=true;state.time.xun='上旬'");
  assert.equal(run("familyMailBlocked('official','letter',0)"),'');
  assert.match(run("familyMailBlocked('official','errand',0)"),/精力/);
});

test('求助随原信而来，附银要明选，答复途中失去递信侍女仅退回一次，复信可再办',()=>{
  const {run}=game('witness');
  run("post(O.context(1,'secret','letter'),{ask:{kind:'funds',title:'添一副绷子'},text:'阿姐，能否借我五两？'});step()");
  assert.equal(run('m(0).ask.status'),'open');
  assert.equal(run('O.context(0,"official","letter").canAsk'),false);
  assert.throws(()=>run("post(O.context(1,'secret','letter',p(1),m(0).id),{answer:'agree'})"));
  assert.equal(run('state.protagonist.silver'),11);
  assert.ok(run("O.blocked(0,'secret','remit',m(0).id)"));
  run("const reply=()=>O.context(1,'secret','remit',p(1),m(0).id);post(reply(),{answer:'agree'})");
  assert.equal(run('m(0).ask.status'),'sent');
  assert.equal(run('state.protagonist.silver'),6);
  run('reload();mole=true;step();reload();tickFamilyHouse()');
  assert.equal(run('m(1).stage'),'undelivered');
  assert.equal(run('state.protagonist.silver'),11);
  assert.equal(run('m(0).ask.status'),'open');
  run("mole=false;post(reply(),{answer:'agree',text:'银子已收到，绷子买好了。',memory:'妹妹已买到绷子。'});step();reload();step()");
  assert.equal(run('state.protagonist.silver'),6);
  assert.equal(run('m(0).ask.status'),'agree');
  assert.equal(run('O.question(h(),1)'),undefined);
  assert.match(run('p(1).memories.at(-1).text'),/绷子/);
});

test('晋封触发的家事只投递一次，先暂缓再婉拒，不会强发任务、编造人脉或每旬催促',()=>{
  const {run}=game('borrowed');
  run("noteFamilyPromotion('美人');step();reload();noteFamilyPromotion('贵人');step()");
  assert.equal(run('h().mail.length'),1);
  assert.equal(run('p(m(0).contact).role'),'嫡母');
  assert.match(run('m(0).reply'),/笔迹|字迹/);
  run("const reply=()=>O.context(1,'official','letter',p(1),m(0).id);post(reply(),{answer:'later'});step()");
  assert.equal(run('m(0).ask.status'),'later');
  run("post(reply(),{answer:'decline',relation:'colder'});step();for(let i=0;i<24;i++)step()");
  assert.equal(run('m(0).ask.status'),'decline');
  assert.equal(run('p(1).affection'),28);
  assert.equal(run('h().mail.length'),3);
  assert.equal(run('state.energy'),50);
  assert.equal(run('state.pending.length'),0);
});

test('消息保留出处和知情边界，失败不发好处，六旬后可再托其他事',()=>{
  const {run}=game('minister');
  run("const c=O.context(0,'secret','errand');post(c,{outcome:'failed',memory:'访旧人未果。'});step()");
  assert.equal(run('O.known(state)'),undefined);
  run("state.turn+=5;post(O.context(0,'secret','errand'),{outcome:'done',action:'news',text:'已有乡人回京。',memory:'旧日同僚说有乡人回京，尚未核实。'});step()");
  assert.equal(run("compactState(state,'闲谈').outsideNews"),undefined);
  run("m(1).read=true");
  assert.match(run("JSON.stringify(compactState(state,'闲谈').outsideNews)"),/仅你听到.*父亲.*乡人回京/);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'闲谈').outsideNews)"),/旧日同僚/);
  assert.doesNotMatch(run("JSON.stringify(compactState(state,'闲谈'))"),/原信，不替|访旧人未果/);
  assert.equal(run("O.context(0,'secret','letter').canAsk"),true);
});

test('沉寂的家谱、失踪者和无门路者不发晋封信，已存在的普通家书不被替代',()=>{
  const {run}=game('convict');
  run("noteFamilyPromotion('常在');step();step()");
  assert.equal(run('h().mail.length'),0);
  run("beginFamilyInquiry(1);step();noteFamilyPromotion('贵人');step();step()");
  assert.equal(run('h().mail.length'),1);
  assert.equal(run('p(m(0).contact).role'),'弟弟');
  run("state.familyHouse=null;delete state.protagonist.familyBackstory;state.protagonist.family='商贾';state.protagonist.origin=CR_ORIGINS[0];initFamilyHouse(state);noteFamilyPromotion('美人');step()");
  assert.equal(run('familyLetters().length'),2);
  assert.equal(run('h().greeting'),undefined);
});

function scene(origin='pact'){
  const f=game(origin),{run,get}=f;
  const form=get('#familyComposeForm');
  const select=keys=>({value:keys[0],options:keys.map(value=>({value})),disabled:false});
  const route=select(['official','secret']),request=select(['letter','sister','silver','gift','errand','remit']);
  const letter={value:'',disabled:false,maxLength:800,dispatchEvent(){}};
  form.elements=Object.assign([route,request,letter,get('#familyComposeSend')],{route,request,letter});
  form.reset=()=>{letter.value='';route.value='official';request.value='letter'};
  run(String.raw`
    let replies=[],calls=[],saves=0,charges=[],notices=[],bubbles=[],pendingReply;
    const transport=callModel,originalInk=newTrialInkAction,originalSettle=settleTrialInk,writeSave=saveActionProgress;
    const Trial={scope:true,usesInk:()=>true};
    newTrialInkAction=()=>({id:'ink-'+calls.length,sent:0,receipts:new Map()});
    settleTrialInk=(action,raw)=>{
      if(action.posted||!action.receipts.has(raw))throw Error('错误的笔墨回执');
      charges.push(action.id);action.posted=true;
    };
    callModel=async(_msg,opts)=>{
      const input=JSON.parse(opts.messages.at(-1).content);
      calls.push({opts,input});
      const r=await replies.shift();
      if(!r)throw Error('测试没有安排回包');
      const raw=typeof r==='string'?r:JSON.stringify(packet(input,r));
      if(opts.inkAction)opts.inkAction.receipts.set(raw,'offline');
      return raw;
    };
    const delayed=()=>replies.push(new Promise(resolve=>pendingReply=resolve));
    const compose=(id,text,kind='letter',via='secret')=>{
      Game.openFamilyCompose(id);
      const fields=$('#familyComposeForm').elements;
      fields.letter.value=text;fields.request.value=kind;fields.route.value=via;
      Game.updateFamilyCompose();
    };
    const chat=text=>{$('#chatInput').value=text;return Game.sceneCustom()};
    const plain=()=>{
      state.familyHouse=null;delete state.protagonist.familyBackstory;
      state.protagonist.family='商贾';state.protagonist.origin=CR_ORIGINS[0];
      initFamilyHouse(state);
    };
    const enter=(place,gate='pass')=>{
      state.outsidePalace=gate;Game._place=place;Game.renderPlaceActs();
    };
    const back=()=>{delete state.outsidePalace;Game._place=null};
    syncActionState=()=>{};saveActionProgress=(...args)=>{saves++;return true};
    toast=t=>notices.push(t);
    UI.markHtml=x=>x;UI.updateStatusbar=UI.syncGlobalBar=UI.flashDeltas=()=>{};
    UI.openNativePopup=dialog=>dialog.open=true;UI.closeNativePopup=dialog=>dialog.open=false;
    UI.closeSheet=()=>$('#sheet').classList.remove('on');
    UI.renderSheet=(name,id)=>{
      $('#sheetTitle').textContent=name;
      $('#sheetBody').innerHTML=name==='亲眷详情'?UI.sheetFamilyPerson(id):
        name==='宫外故交'?OutsideTalk.friendDetail(id):UI.familyIncomingHtml(id);
    };
    UI.openSheet=(name,_,id)=>{UI.renderSheet(name,id);$('#sheet').classList.add('on')};
    Game.setChatBg=where=>$('#chatTitle').textContent=where;
    Game.scrollChatEnd=Game.setChatSpeaker=()=>{};
    Game.bubbleNode=(side,name,text,parts)=>{const b={side,name,text,parts};bubbles.push(b);return b};
    $('#chatBody').appendChild=()=>{};
    UI.withSceneMotion=(_,show)=>show();
    Event=class{};
  `);
  return {...f,form,route,request,letter};
}

test('同一扇家书窗完成代办、回话和归档，未抵达的文字与行动不出现在界面，过程中不另扣笔墨',async()=>{
  const {run,result,get,form,request}=scene();
  run("compose(0,'我只是问问，若有余力，帮我打听一下市价。','errand','official')");
  assert.equal(get('#familyCompose').open,true);
  assert.ok(request.options.find(x=>x.value==='silver').hidden);
  assert.equal(request.options.find(x=>x.value==='errand').hidden,false);
  run("delayed();const sent=Game.sendFamilyMail();Game.sendFamilyMail()");
  assert.equal(run('calls.length'),1);
  assert.equal(form.dataset.busy,'1');
  assert.equal(run('calls[0].opts.modelLane'),'other');
  assert.equal(run('calls[0].input.words'),'我只是问问，若有余力，帮我打听一下市价。');
  assert.equal(run('state.energy'),50);
  await run("pendingReply({outcome:'waiting',text:'有个客商尚未归来。',finish:{outcome:'done',action:'news',text:'北岸市价有变。',memory:'客商说北岸棉价涨了一成。'}});sent");
  assert.equal(run('h().mail.length'),1);
  assert.equal(run('state.energy'),45);
  assert.deepEqual(result('charges'),['ink-0']);
  assert.equal(get('#familyCompose').open,false);
  assert.equal(form.dataset.busy,undefined);
  assert.match(get('#sheetBody').innerHTML,/回信/);
  assert.doesNotMatch(get('#sheetBody').innerHTML,/市价有变|尚未归来/);
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/致母亲/);
  run('step();Game.readFamilyMail(0)');
  assert.match(get('#sheetBody').innerHTML,/有个客商尚未归来/);
  assert.doesNotMatch(get('#sheetBody').innerHTML,/北岸|OutsideTalk.answer/);
  assert.equal(run('UI.palaceWork().mail.length'),1);
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/在办/);
  run('reload();step();Game.readFamilyMail(0)');
  assert.match(get('#sheetBody').innerHTML,/北岸市价有变/);
  assert.equal(run('UI.palaceWork().mail.length'),0);
  assert.equal(run('calls.length'),1);
  assert.equal(run('charges.length'),1);
});

test('来信只提示一处，查看、回信、随信寄银、入账沿用原亲眷与原信，婉拒草稿可以更改',async()=>{
  const {run,get,letter,request}=scene('witness');
  run("noteFamilyPromotion('贵人');step();UI.showPalaceNews([],familyArrivals());");
  assert.match(get('#palaceNewsBody').innerHTML,/妹妹来信/);
  assert.doesNotMatch(get('#palaceNewsBody').innerHTML,/巷口绣坊/);
  run("Game._shownPalaceNews={owner:state,turn:state.turn,rows:[],letters:familyArrivals()};Game.openPalaceNewsLetter(0)");
  assert.match(get('#palaceNewsBody').innerHTML,/巷口绣坊.*OutsideTalk.answer\(0\)/s);
  assert.equal(run('UI.palaceWork().mail.length'),1);
  run("OutsideTalk.answer(0);Game.addFamilyLetterPreset('decline')");
  assert.equal(get('#palaceNewsModal').classList.contains('on'),false);
  assert.match(letter.value,/帮不上忙/);
  assert.match(get('#familyReplyTo').textContent,/绣坊/);
  assert.equal(request.options.find(x=>x.value==='remit').hidden,false);
  assert.equal(run('state.protagonist.silver'),11);
  letter.value='这五两给你做学钱。';
  request.value='remit';
  await run("Game.updateFamilyCompose();replies.push({answer:'agree',text:'学钱已收，明日就去学。',memory:'你捎了五两学钱。'});Game.sendFamilyMail()");
  assert.equal(run('calls[0].input.answerTo.id'),run('m(0).id'));
  assert.equal(run('state.protagonist.silver'),6);
  assert.equal(run('m(0).ask.status'),'sent');
  assert.equal(run('UI.palaceWork().mail.length'),1);
  run('reload();step()');
  assert.equal(run('m(0).ask.status'),'agree');
  assert.match(run('UI.familyIncomingHtml(1)'),/五两已经送到/);
  run('Game.readFamilyMail(1);step()');
  assert.equal(run('UI.palaceWork().mail.length'),0);
  assert.equal(run('state.protagonist.silver'),6);
  assert.equal(run('charges.length'),1);
});

test('送信时身份不符、信路变化、切档、空正文和笔墨回执失败均不扣款，回包失效不改新档',async()=>{
  const {run,letter,get,form}=scene();
  await run("compose(0,'  ','errand');Game.sendFamilyMail()");
  assert.equal(run('calls.length'),0);
  await run("compose(0,'请母亲帮我问问','errand');replies.push({who:'kin-1'});Game.sendFamilyMail()");
  assert.match(get('#familyComposeStatus').textContent,/草稿/);
  assert.equal(letter.value,'请母亲帮我问问');
  await run("delayed();const s1=Game.sendFamilyMail();loyalty=0;pendingReply({outcome:'done',action:'silver'});s1");
  assert.equal(run('h().mail.length'),0);
  assert.equal(run('state.energy'),50);
  await run("loyalty=40;delayed();const s2=Game.sendFamilyMail();cancelInFlight();reload();pendingReply({outcome:'done',action:'silver'});s2");
  assert.equal(run('calls[2].opts.signal.aborted'),true);
  assert.equal(form.dataset.busy,undefined);
  assert.equal(run('h().mail.length'),0);
  await run("newTrialInkAction=()=>null;compose(0,'再问一句','errand');Game.sendFamilyMail()");
  assert.match(get('#familyComposeStatus').textContent,/笔墨/);
  assert.equal(run('state.energy'),50);
  assert.equal(run('calls.length'),3);
  assert.equal(run('charges.length'),0);
  assert.equal(run('saves'),0);
});


test('宫外四处都要先放行，错地、禁足、有孕、未回宫写信、低精力及特殊身世回府均不能穿过权限',()=>{
  const {run,get}=scene();
  for(const id of ['eastMarket','westMarket','teahouse','temple']){
    run("back();Game._place='"+id+"';Game.renderPlaceActs();OutsideTalk.start('"+id+"')");
    assert.doesNotMatch(get('#placeActs').innerHTML,/OutsideTalk.start/);
    assert.equal(run('sceneCtx'),null);
    run("enter('"+id+"');");
    assert.match(get('#placeActs').innerHTML,new RegExp("OutsideTalk.start\\('"+id+"'\\)"));
    for(const block of ['restricted=true','state.pregnancy={}','state.energy=9',"Game._place='family'"]){
      run(block+";OutsideTalk.start('"+id+"')");
      assert.equal(run('sceneCtx'),null);
      run("restricted=false;delete state.pregnancy;state.energy=50;Game._place='"+id+"'");
    }
    run("OutsideTalk.start('"+id+"');Game.sceneEnd()");
    assert.equal(run('state.energy'),50);
    assert.equal(run("p('"+id+"')"),undefined);
  }
  run("enter('family');OutsideTalk.start(0)");
  assert.doesNotMatch(get('#placeActs').innerHTML,/找亲眷说话/);
  assert.equal(run('sceneCtx'),null);
  assert.match(run("familyMailBlocked('secret','letter',0)"),/回宫/);
  assert.equal(run('calls.length'),0);
});

test('交谈沿用现有气泡，成功后只扣一次，不为宫中添人物，回宫凭许可继续往来',async()=>{
  const {run,get,result,request,route,letter}=scene();
  run("enter('eastMarket','paid');OutsideTalk.start('eastMarket')");
  assert.equal(run('phase'),'EVENT_CHOICE');
  assert.match(get('#chatOpts').innerHTML,/data-guide-page="宫外交谈"/);
  assert.doesNotMatch(get('#chatOpts').innerHTML,/互动|妙言/);
  assert.equal(run('state.energy'),50);
  await run("replies.push({who:'city-westMarket'});chat('这匹料子哪里不好？')");
  assert.equal(get('#chatInput').value,'这匹料子哪里不好？');
  assert.equal(run("p('eastMarket')"),undefined);
  assert.equal(run('charges.length'),0);
  run("delayed();const say=chat('这匹料子哪里不好？');chat('不要再扣一次')");
  assert.equal(run('calls.length'),2);
  assert.equal(run('calls[1].opts.privateLife'),true);
  assert.doesNotMatch(run("JSON.stringify(calls[1].opts.messages)"),/许静意|南境部中|正九品采女/);
  assert.equal(run('calls[1].opts.modelLane'),'story');
  await run("pendingReply({act:'翻过绣样',text:'针脚粗了。',memory:'你曾问起针脚。',relation:'closer'});say");
  assert.equal(run('state.energy'),40);
  assert.equal(run("p('eastMarket').mailAllowed"),false);
  assert.match(run("OutsideTalk.friendDetail('eastMarket')"),/你回宫后才可递信/);
  await run("replies.push({text:'下回差人送来就是。',memory:'你问过送信的事，已说定。',allowMail:true,relation:'closer'});chat('往后我能否托人送信？')");
  assert.equal(run("p('eastMarket').affection"),18);
  assert.ok(result('calls[2].input.lines').some(x=>x.text==='针脚粗了。'));
  assert.equal(run("p('eastMarket').mailAllowed"),true);
  assert.equal(run("bubbles.filter(x=>x.side==='me').length"),2);
  assert.equal(run("bubbles.filter(x=>x.side==='npc').length"),3);
  assert.equal(run('state.energy'),40);
  assert.equal(run('state.xunBook.actions.length'),1);
  run('Game.sceneEnd()');
  assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('sceneCtx'),null);
  assert.equal(get('#cityview').classList.contains('on'),true);
  assert.equal(run('state.outsidePalace'),'paid');
  assert.equal(run('state.protagonist.silver'),11);
  assert.deepEqual(result('Object.keys(state.npcs)'),['春桃']);
  assert.equal(run('state.pending.length'),0);
  run("enter('eastMarket');OutsideTalk.start('eastMarket')");
  assert.equal(run('sceneCtx'),null);
  run("back();reload();compose('eastMarket','');Game.addFamilyLetterPreset('safe')");
  assert.doesNotMatch(letter.value,/家里|宫中/);
  assert.ok(route.options[0].disabled&&request.options[1].disabled);
  assert.match(run('UI.sheetFamily()'),/吴巧娘/);
  await run("replies.push({text:'多谢关照。',memory:'你从远处捎信报平安。'});Game.sendFamilyMail()");
  assert.equal(get('#sheetTitle').textContent,'宫外故交');
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/致吴巧娘/);
  assert.match(run('JSON.stringify(calls[3].input.memories)'),/针脚/);
  assert.equal(run('calls[3].opts.privateLife'),true);
  run('step();Game.readFamilyMail(0)');
  assert.equal(get('#sheetTitle').textContent,'宫外来信');
  assert.match(get('#sheetBody').innerHTML,/多谢关照/);
  assert.equal(run('charges.length'),3);
});

test('对话中权限变化与取消后的旧回复失效，不得凭回包结交、收礼或出宫',async()=>{
  const {run}=scene();
  run("enter('westMarket');OutsideTalk.start('westMarket')");
  await run("delayed();const s=chat('今日有什么香？');restricted=true;pendingReply({allowMail:true});s");
  assert.equal(run("p('westMarket')"),undefined);
  assert.equal(run('state.energy'),50);
  await run("restricted=false;delayed();const old=chat('这批香从哪里来？');cancelInFlight();sceneCtx=null;phase='FOCUS_SELECT';back();reload();pendingReply({allowMail:true});old");
  assert.equal(run("p('westMarket')"),undefined);
  assert.equal(run('state.outsidePalace'),undefined);
  assert.equal(run('calls[1].opts.signal.aborted'),true);
  assert.equal(run('charges.length'),0);
});

test('普通家谱可回府当面商量，先留待答复再回信，亲眷原有家事保持原样',async()=>{
  const {run,get}=scene();
  run("plain();h().letterAt=30;enter('family');OutsideTalk.start(1)");
  assert.match(get('#placeActs').innerHTML,/找亲眷说话/);
  await run("replies.push({text:'要把织机留着吗？',ask:{kind:'advice',title:'织机去留'},memory:'兄长当面问起织机。'});chat('兄长有什么话尽管说。')");
  assert.equal(run('state.energy'),30);
  assert.equal(run('m(0).ask.status'),'open');
  assert.equal(run('m(0).via'),'face');
  assert.equal(run('familyArrivals().length'),0);
  assert.match(run('UI.questLedgerHtml()'),/织机去留/);
  await run("replies.push({answer:'later'});chat('让我想一想。')");
  assert.equal(run('m(0).ask.status'),'later');
  assert.equal(run('state.energy'),30);
  assert.equal(run('h().mail.length'),1);
  run("Game.sceneEnd();back();Game.readFamilyMail(0)");
  assert.equal(get('#sheetTitle').textContent,'当面所托');
  await run("OutsideTalk.answer(0);$('#familyComposeForm').elements.letter.value='我看还是先留着。';replies.push({answer:'agree',memory:'你建议留住织机。'});Game.sendFamilyMail()");
  assert.equal(run('m(0).ask.status'),'sent');
  run('step()');
  assert.equal(run('m(0).ask.status'),'agree');
  assert.equal(run('h().reply'),undefined);
  assert.equal(run('h().letterAt'),30);
  assert.equal(run('state.protagonist.silver'),11);
});

test('按章受阻按原制问罪，不提前收取托事精力，固定捎银与旧和亲密信保留各自的结算',async()=>{
  const {run,get,request,route}=scene('minister');
  await run("state.relationships['皇帝']={type:'宠爱',value:20};compose(0,'此信交由宫门审核。','errand','official');replies.push({rejected:true});Game.sendFamilyMail()");
  assert.equal(run('m(0).rejected'),true);
  assert.equal(run('state.energy'),50);
  assert.equal(run('mlFavor(state)'),15);
  assert.equal(get('#familyNotice').open,true);
  assert.equal(run('charges.length'),1);
  run("step();plain();Game.openFamilyCompose(0)");
  assert.equal(request.options[2].hidden,false);
  await run("compose(0,'请捎银两。','silver');Game.sendFamilyMail()");
  assert.equal(run('m(0).outside'),undefined);
  run('step()');
  assert.equal(run('state.protagonist.silver'),41);
  run("state.openingRoute={id:'heqin'};initFamilyHouse(state);Game.openFamilyCompose(0)");
  assert.equal(route.value,'secret');
  assert.equal(request.options[4].hidden,true);
  assert.equal(request.options[3].hidden,false);
  await run("$('#familyComposeForm').elements.letter.value='一切安好。';Game.sendFamilyMail()");
  assert.equal(run('m(-1).heqin'),true);
  assert.equal(run('m(-1).outside'),undefined);
  assert.equal(run('calls.length'),1);
});

test('家中引见只为原稿明载的旧交，代问需私递且要本人肯接信，拆阅后才可写信，不给会面或证词',async()=>{
  for(const [key,id,role] of [['orphan',1,'守城旧部'],['surrender',0,'归义伯旧部'],['borrowed',1,'知府家旧仆']]){
    const {run,get,route,request}=scene(key);
    const who=JSON.stringify(key);
    assert.equal(run("O.context("+id+",'official','errand').options.includes('introduce')"),false);
    assert.equal(run("O.context("+id+",'secret','letter').options.includes('introduce')"),false);
    assert.equal(run("O.context("+id+",'secret','errand').options.includes('introduce')"),true);
    run("compose("+id+",'请替我先问一声，他可愿意接我的信？','errand')");
    assert.match(get('#familyComposeStatus').textContent,new RegExp(role));
    await run("replies.push({outcome:'done',action:'introduce',text:'已代为问过，他肯收信。',memory:'旧人答应日后可以通书。'});Game.sendFamilyMail()");
    assert.match(run('calls[0].input.allowed.introduce'),new RegExp(role));
    assert.equal(run('p('+who+')'),undefined);
    run('reload();step();reload()');
    assert.equal(run('p('+who+')'),undefined);
    assert.doesNotMatch(run('UI.sheetFamily()'),/UI.goSheet\('宫外故交'/);
    if(key==='orphan'){
      run("Game._shownPalaceNews={owner:state,turn:state.turn,rows:[],letters:familyArrivals()};$('#palaceNewsModal').classList.add('on');Game.openPalaceNewsLetter(0);Game._dismissPalaceNews()");
    }else run("Game.readFamilyMail(0)");
    run("Game.readFamilyMail(0);reload()");
    assert.deepEqual(run('Object.keys(h().friends).join()'),key);
    assert.equal(run('p('+who+').role'),role);
    assert.equal(run('h().people.some(x=>x.role===p('+who+').role)'),false);
    assert.match(run('OutsideTalk.friendDetail('+who+')'),/由亲眷引见/);
    assert.equal(run('O.canWrite(h(),'+who+')'),true);
    assert.ok(run("O.blocked("+who+",'official','letter')"));
    assert.ok(run("familyMailBlocked('secret','gift',"+who+")"));
    assert.match(run('UI.sheetFamily()'),new RegExp(role));
    run("enter('temple');OutsideTalk.start("+who+")");
    assert.equal(run('sceneCtx'),null);
    run("back();Game.openFamilyCompose("+who+")");
    assert.equal(route.value,'secret');
    assert.ok(request.options.find(x=>x.value==='sister').hidden);
    await run("$('#familyComposeForm').elements.letter.value='旧人是否安好？';replies.push({text:'诸位尚安。',memory:'你捎信问过旧日故人。'});Game.sendFamilyMail()");
    assert.equal(get('#sheetTitle').textContent,'宫外故交');
    assert.equal(run("calls[1].input.who"),'friend-'+key);
    run('step();state.turn+=6');
    assert.equal(run("O.context("+id+",'secret','errand').options.includes('introduce')"),false);
    assert.equal(run('h().lead'),undefined);
    assert.equal(run('state.pending.length'),0);
    assert.equal(run('state.energy'),45);
    assert.equal(run('charges.length'),2);
  }
});

test('改写身世、请错人、对方拒绝、等候中或未送达的引见不能取得联络',()=>{
  const {run}=scene('borrowed');
  run("const intro=()=>O.context(1,'secret','errand'),draft=state.protagonist.familyBackstory");
  assert.equal(run("O.context(0,'secret','errand').options.includes('introduce')"),false);
  run("state.protagonist.familyBackstory+='一'");
  assert.equal(run("intro().options.includes('introduce')"),false);
  run("state.protagonist.familyBackstory=draft;post(intro(),{outcome:'refused'});step();Game.readFamilyMail(0)");
  assert.equal(run("p('borrowed')"),undefined);
  run("state.turn+=6;post(intro(),{outcome:'waiting',finish:{outcome:'done',action:'introduce',text:'问过了，肯收信。',memory:'说明肯收信。'}});step();Game.readFamilyMail(1)");
  assert.equal(run("p('borrowed')"),undefined);
  run("courier=false;step();Game.readFamilyMail(1);reload()");
  assert.equal(run('m(1).stage'),'undelivered');
  assert.equal(run("p('borrowed')"),undefined);
});

test('份例案需要已经见到的案子，线索不作证据，只用于原案且不另扣取册精力',()=>{
  const {run}=scene('minister');
  run("const c=()=>O.context(0,'secret','errand'),first={id:'first',supply:{},who:'李妃',clueAt:50,fireAt:52},other={id:'other',supply:{},clueAt:5,fireAt:10};state.schemes=[first];");
  assert.equal(run("c().options.includes('ledger')"),false);
  run("first.clueAt=1;state.schemes.push(other);post(c(),{outcome:'done',action:'ledger',text:'可去问问经手人，副册另存一处。',memory:'父亲提到另存的副册。'});step();reload()");
  assert.equal(run('h().lead'),true);
  assert.equal(run('h().outsideLeadFor'),'first');
  assert.equal(run('state.schemes[0].supply.ledger'),undefined);
  run("persistCurrent=()=>{};UI.renderSheet=()=>{};Game.supplyCaseAction('family','other')");
  assert.equal(run('state.schemes[1].supply.lead'),undefined);
  run("Game.supplyCaseAction('family','first')");
  assert.equal(run('state.schemes[0].supply.lead'),true);
  assert.equal(run('state.schemes[0].supply.ledger'),undefined);
  assert.equal(run('h().lead'),undefined);
  assert.match(run('state.schemes[0].supply.resultText'),/父亲/);
  run("Game.supplyCaseAction('ledger','first')");
  assert.equal(run('state.schemes[0].supply.ledger'),true);
  assert.equal(run('state.energy'),45);
  assert.equal(run('state.schemes[0].supply.witness'),undefined);
  assert.equal(run('state.schemes[0].done'),undefined);
});

test('线索寄出后若原案已结、已经取册或者另开新案，不能把副册功劳转给下一案',()=>{
  for(const change of ['first.done=true','first.supply.ledger=true','state.schemes.shift()']){
    const {run}=game('minister');
    run("const first={id:'A',supply:{},clueAt:1},second={id:'B',supply:{},clueAt:1};state.schemes=[first,second];"+
      "post(O.context(0,'secret','errand'),{outcome:'done',action:'ledger'});"+change+";step()");
    assert.equal(run('h().lead'),undefined);
    assert.equal(run('second.supply.lead'),undefined);
    assert.match(run('m(0).notes.join()'),/不必再找/);
  }
});

test('手作和慧心由熟识的人按能力实付，熟识前不能托事，回宫收到的材料仍能用于既有手作',async()=>{
  for(const [place,action,item,kind] of [['eastMarket','thread','杏白丝线','绣'],['westMarket','incense','松脂香饼','香'],['teahouse','wisdom',null,null]]){
    const {run}=scene('witness');
    const id=JSON.stringify(place);
    run("enter("+id+");OutsideTalk.start("+id+")");
    await run("replies.push({allowMail:true,relation:'closer'});chat('日后可否托人给你递信？')");
    assert.deepEqual(run('Object.keys(calls[0].input.allowed).length'),0);
    run("Game.sceneEnd();back();step()");
    assert.match(run("O.blocked("+id+",'secret','errand')"),/相熟|还不够熟/);
    await run("compose("+id+",'上回你说的事怎么样了？');replies.push({relation:'closer'});Game.sendFamilyMail()");
    run('step()');
    assert.equal(run('p('+id+').affection'),20);
    const c='O.context('+id+",'secret','errand')";
    assert.equal(run(c+".options.includes('silver')"),false);
    assert.throws(()=>run('post('+c+",{outcome:'done',action:'rank'})"));
    run('post('+c+",{outcome:'done',action:'"+action+"'});reload();step();reload();tickFamilyHouse()");
    if(item){
      assert.equal(run('state.inventory.length'),1);
      assert.equal(run('state.inventory[0].name'),item);
      assert.equal(run('state.inventory[0].count'),1);
      assert.equal(run('state.inventory[0].mat'),true);
      assert.equal(run('state.inventory[0].matKind'),kind);
    }else assert.equal(run('wisdomOf(state)'),62);
    assert.equal(run('state.protagonist.silver'),11);
    assert.equal(run('state.energy'),35);
  }
});

test('托人打听会显示回话时间，禁足或换人后原信路无效，可再打听，旧家书请托也不能绕开门禁',()=>{
  const {run,get}=scene('convict');
  run("Game.seekFamilyContact(1);Game.seekFamilyContact(1)");
  assert.match(get('#sheetBody').innerHTML,/正在打听/);
  const ledger=run('UI.questLedgerHtml()');
  assert.doesNotMatch(ledger,/打听弟弟的信路/);
  run('restricted=true;reload();step()');
  assert.equal(run('p(1).contactFound'),undefined);
  assert.match(run('UI.sheetFamily()'),/未寻到门路/);
  assert.doesNotMatch(run('UI.questLedgerHtml()'),/打听弟弟的信路/);
  assert.ok(run('familyInquiryBlocked(1)'));
  run("restricted=false;Game.seekFamilyContact(1);mole=true;step()");
  assert.equal(run('p(1).contactFound'),undefined);
  run("mole=false;Game.seekFamilyContact(1);reload();step()");
  assert.equal(run('p(1).contactChannel'),'private');
  assert.match(run("state.npcs['春桃'].memories.at(-1).text"),/打听过弟弟/);
  assert.equal(run("familyMailBlocked('secret','letter',1)"),'');
  assert.ok(run("familyMailBlocked('official','letter',1)"));
  run("plain();restricted=true");
  for(const key of ['letter','sister','silver','gift'])assert.ok(run("familyMailBlocked('secret','"+key+"',0)"));
  run("restricted=false;enter('eastMarket')");
  for(const key of ['letter','sister','silver','gift'])assert.ok(run("familyMailBlocked('secret','"+key+"',0)"));
  assert.equal(run('calls.length'),0);
});

test('受托后好感回落只影响下次请托，先前约好的银两和引见仍按本人原约兑现',()=>{
  for(const [origin,i,action] of [['pact',0,'silver'],['borrowed',1,'introduce']]){
    const {run}=scene(origin);
    run("post(O.context("+i+",'secret','errand'),{outcome:'waiting',relation:'colder',finish:{outcome:'done',action:'"+action+"',text:'已办妥。',memory:'事情虽麻烦，仍依约办成了。'}});reload();step();reload()");
    assert.equal(run('p('+i+').affection'),28);
    assert.equal(run('m(0).stage'),'waiting');
    assert.equal(run('state.protagonist.silver'),11);
    run('step();Game.readFamilyMail(0);reload();step();step()');
    assert.equal(run('m(0).stage'),'done');
    assert.equal(run('state.protagonist.silver'),action==='silver'?16:11);
    if(action==='introduce')assert.equal(run("p('borrowed').role"),'知府家旧仆');
    assert.equal(run('h().mail.length'),1);
    assert.equal(run('state.energy'),45);
    assert.equal(run('p('+i+').affection'),28);
    run('state.turn+=6');
    assert.equal(run("O.context("+i+",'secret','errand').options.includes('"+action+"')"),false);
  }
});

test('读档中坏回包、错人和重复原信都不能变更受托事项或重复交付，退银仍可回到原请求',()=>{
  for(const change of ["m(0).plan.action='silver'","m(0).bind='another-person'","delete m(0).due"]){
    const {run}=game();
    run("post(O.context(0,'secret','errand'),{outcome:'done',action:'news'});"+change+";h().mail.push(null,{...m(0)});reload();step();reload();step()");
    assert.equal(run('h().mail.length'),1);
    assert.equal(run('m(0).stage'),'undelivered');
    assert.equal(run('state.protagonist.silver'),11);
    assert.equal(run('O.known(state)'),undefined);
  }
  const {run}=scene('witness');
  run("noteFamilyPromotion('贵人');step();post(O.context(1,'secret','remit',p(1),m(0).id),{answer:'agree'});m(1).plan.action='silver';h().mail.push({...m(1)});reload();step();reload();step()");
  assert.equal(run('state.protagonist.silver'),11);
  assert.equal(run('m(0).ask.status'),'open');
  assert.equal(run('UI.palaceWork().mail.length'),1);
  assert.match(run('UI.questLedgerHtml()'),/未送达/);
  run('Game.readFamilyMail(1)');
  assert.equal(run('UI.palaceWork().mail.length'),1);
  assert.match(run('UI.questLedgerHtml()'),/待你答复/);
  run("post(O.context(1,'secret','letter',p(1),m(0).id),{answer:'later'});step();Game.readFamilyMail(2);post(O.context(1,'secret','letter',p(1),m(0).id),{answer:'none'});step()");
  assert.equal(run('UI.palaceWork().mail.length'),1);
  run('Game.readFamilyMail(3)');
  assert.equal(run('m(0).ask.status'),'later');
  assert.match(run('UI.questLedgerHtml()'),/你已暂缓/);
});

// 只在 VM 内造回包。真实的请求、解包、笔墨回执与存档逻辑照常执行，无法接触网络。
function offlineTransport(){
  const f=scene('witness');
  f.run(String.raw`
    callModel=transport;settleTrialInk=originalSettle;newTrialInkAction=originalInk;saveActionProgress=writeSave;
    Object.assign(Trial,{routeType:()=> 'songyan',endpoint:()=> 'https://offline.invalid/api/trial/chat',
      routeModel:(_,lane)=> 'fixture-'+lane,refresh:()=>{}});
    let receipt='fixture',n=0;
    crypto.randomUUID=()=> 'offline-action-'+(++n);
    fetch=async(url,opts)=>{
      const body=JSON.parse(opts.body);
      const path=String(url);
      if(path!=='https://offline.invalid/api/trial/chat'&&path!=='https://offline.invalid/api/trial/settle')throw Error('不允许的请求');
      calls.push({url:path,body,saved:localStorage.getItem(SV.cur)});
      if(path.endsWith('/settle'))return {ok:true,status:200};
      const input=JSON.parse(body.messages.at(-1).content);
      const r=await replies.shift();
      if(!r)throw Error('未安排回包');
      const content=typeof r==='string'?r:JSON.stringify(packet(input,r));
      return {ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({
        inkReceipt:receipt,choices:[{message:{content}}]})};
    };
  `);
  return f;
}

test('沿用笔墨两档与存档，只有合规回包写入成功才结算，过旬不另发请求，宫中隐情不外传',async()=>{
  const {run,result,saved,get}=offlineTransport();
  await run("compose(0,'母亲近日可安？');replies.push({text:'家里很好。'});Game.sendFamilyMail()");
  assert.equal(run('calls.length'),2,get('#familyComposeStatus').textContent);
  assert.equal(run('calls[0].body.model'),'fixture-other');
  assert.equal(run('calls[0].body.actionId'),'offline-action-1');
  assert.doesNotMatch(run('JSON.stringify(calls[0].body.messages)'),/焚毁文书|焚书人|那晚迟归|【主控来历/);
  assert.match(run('calls[0].body.messages[0].content'),/第二人称/);
  assert.match(run('calls[1].url'),/\/settle$/);
  assert.deepEqual(result('calls[1].body'),{actionId:'offline-action-1',inkReceipt:'fixture'});
  assert.equal(run('JSON.parse(calls[1].saved).state.familyHouse.mail.length'),1);
  assert.equal(saved.get('sgd_current'),saved.get('sgd_slot_auto'));
  run("step();step();enter('temple');OutsideTalk.start('temple')");
  assert.equal(run('calls.length'),2);
  await run("replies.push({text:'施主请坐。'});chat('师父安好。')");
  assert.equal(run('calls.length'),4);
  assert.equal(run('calls[2].body.model'),'fixture-story');
  assert.match(run('calls[3].url'),/\/settle$/);
  assert.deepEqual(result('calls[3].body'),{actionId:'offline-action-2',inkReceipt:'fixture'});
  assert.equal(run('JSON.parse(calls[3].saved).state.energy'),40);
  assert.doesNotMatch(run('JSON.stringify(calls[2].body.messages)'),/许静意|采女|焚毁文书|家里很好/);
});

test('笔墨接口返回空回执、坏结构、他人回复或者本地无法写档时，不提交结算或追加请求',async()=>{
  for(const setup of ["receipt='';replies.push({})","replies.push('坏回包')","replies.push({who:'kin-1'})",
    "saveActionProgress=()=>false;replies.push({outcome:'failed'})"]){
    const {run,saved}=offlineTransport();
    await run("compose(0,'请代问近况','errand');"+setup+";Game.sendFamilyMail()");
    assert.equal(run('calls.length'),1);
    assert.match(run('calls[0].url'),/\/chat$/);
    assert.equal(saved.has('sgd_current'),false);
    if(!setup.startsWith('saveActionProgress')){
      assert.equal(run('state.energy'),50);
      assert.equal(run('h().mail.length'),0);
    }
  }
});

test('拟封只收能核实的家谱，空家谱与残缺回包有别，旧稿迟到和席位超限不记笔墨',async()=>{
  const {run,get,result}=offlineTransport();
  run("$('#screen-create').classList.add('active');$('#screen-court').classList.add('active')");
  const field=get('#courtFamilyStory');
  field.value='门第：盐户\n家中：母亲在城南开店。';
  run('Game.updateFamilyStoryCount()');
  for(const bad of [
    {grade:'正九品'},
    {grade:'正九品',family:[{role:'母亲',quote:'母亲在城南开店'}]},
    {grade:'正九品',family:[{role:'母亲',quote:'母亲在渡口行船',route:'open'}]},
    {grade:'正三品',family:[]}
  ]){
    run('replies.push('+JSON.stringify(JSON.stringify(bad))+')');
    assert.equal(await run('Game.generateOpeningRank()'),false);
    assert.equal(run('Game._openingRank'),null);
    assert.match(field.value,/城南开店/);
    if(bad.grade==='正九品')assert.match(get('#courtRankResult').textContent,/核实家谱/);
  }
  run('delayed()');
  const ask=run('Game.generateOpeningRank()');
  field.value='自幼孤身，未认过亲。';
  run("Game.updateFamilyStoryCount();pendingReply(JSON.stringify({grade:'正九品',family:[]}))");
  assert.equal(await ask,false);
  assert.deepEqual(result("calls.map(c=>c.url.split('/').at(-1))"),Array(5).fill('chat'));
  assert.equal(run("calls[0].body.messages[0].content.includes('\"route\":\"open\"')"),true);
  assert.doesNotMatch(run('JSON.stringify(calls[0].body.messages)'),/焚毁文书/);
  assert.equal(await run("replies.push(JSON.stringify({grade:'正九品',family:[]}));Game.generateOpeningRank()"),true);
  assert.equal(run('calls.length'),7);
  assert.equal(run('calls[5].body.actionId'),run('calls[6].body.actionId'));
  assert.match(run('calls[6].url'),/\/settle$/);
  run('Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state)');
  assert.deepEqual(result('h().people'),[]);
  assert.equal(run('h().backgroundOnly'),true);
  assert.equal(run('familyResidenceAvailable(state)'),false);
  assert.equal(run('familyLetters().length'),0);
});

test('玩家改写和亲稿后，亲缘和住处以本次确认的稿件为准，读档不恢复原预设或旧路线',async()=>{
  const {run,get,result}=fixture();
  run("Game.applyFamilyStoryPreset('heqin')");
  get('#courtFamilyStory').value='身份：雁国公主，未曾出嫁。\n门第：南都旧宅\n家中：姑母在南都织布。';
  run("Game.updateFamilyStoryCount();callModel=async()=>JSON.stringify({grade:'正九品',family:[{role:'姑母',name:'闻人善',quote:'姑母在南都织布',route:'open',field:'craft'}]})");
  assert.equal(await run('Game.generateOpeningRank()'),true);
  run("Game.confirmCreate();state=normalizeState(buildOpeningWorld(Game._createdProtagonist).state);state=normalizeState(JSON.parse(JSON.stringify(state)))");
  assert.equal(run('state.familyHouse.house'),'南都旧宅');
  assert.equal(run('state.protagonist.family'),'南都旧宅');
  assert.deepEqual(result('state.familyHouse.people.map(p=>[p.role,p.route])'),[['姑母','open']]);
  assert.equal(run('state.openingRoute?.id'),undefined);
  assert.equal(run('familyResidenceAvailable(state)'),false);
});

test('家书明确指定的姑母、长辈或旧识才是转寄人，不能凭叙述字样取得门路，经手人不知道私信正文',async()=>{
  for(const [story,choice,who] of [[3,0,'姑母'],[5,1,'族中长辈'],[-1,0,'家中旧识']]){
    const {run,route}=scene();
    run("plain();courier=false;state.familyHouse=null;state.protagonist.origin=CR_ORIGINS["+story+"];initFamilyHouse(state);step()");
    assert.ok(run("O.blocked(0,'secret','letter')"));
    assert.equal(run("replyFamilyLetter("+choice+",false,'opening')"),true);
    run('step();reload()');
    assert.equal(run('O.intermediary(h(),0).role'),who);
    const to=story===3?1:0;
    run("compose("+to+",'私下要说的事。')");
    assert.match(route.options[1].textContent,new RegExp(who));
    await run("replies.push({text:'记得那一封旧信。',memory:'你托我保管旧信。'});Game.sendFamilyMail()");
    assert.equal(run('m(-1).route.kin'),run('h().courier'));
    run('reload();step();reload()');
    assert.equal(run('m(-1).stage'),'reply');
    if(story===3){
      assert.match(run('p(0).memories.at(-1).text'),/姑母给生母转递/);
      assert.doesNotMatch(run("JSON.stringify(O.messages(O.context(0,'secret','letter'),'想问候你。'))"),/私下要说|保管旧信/);
      run("p(0).status='已故'");
      assert.ok(run("O.blocked(1,'secret','letter')"));
    }
  }
  const {run}=scene();
  run("plain();courier=false;step();familyStory(h()).choices[0].status='有人提到转送和转寄，尚未答应。';replyFamilyLetter(0);step()");
  assert.equal(run('h().courier'),undefined);
  assert.ok(run("O.blocked(0,'secret','letter')"));
});

test('暂缓和婉拒的请托保留结构化历史，后续普通问候仍不重复建单',()=>{
  const {run,result}=game('witness');
  run("post(O.context(1,'secret','letter'),{ask:{kind:'funds',title:'置办绣具'},text:'阿姐，能捎五两么？'});step();post(O.context(1,'secret','letter',p(1),m(0).id),{answer:'decline'});step();reload()");
  assert.deepEqual(result("JSON.parse(O.messages(O.context(1,'secret','letter'),'近来可好？').at(-1).content).resolvedRequests"),[{title:'置办绣具',kind:'funds',status:'decline'}]);
  assert.throws(()=>run("post(O.context(1,'secret','letter'),{ask:{kind:'funds',title:'置办绣具'}})"));
});
test('禁足、出宫和身故时旧家书选项同样不可执行，不扣精力',()=>{
  const {run}=scene();
  run('plain();step();restricted=true');
  assert.equal(run('replyFamilyLetter(0)'),false);
  assert.equal(run('askFamilyAid()'),false);
  assert.equal(run('state.energy'),50);
  run("restricted=false;enter('eastMarket')");
  assert.equal(run('replyFamilyLetter(0)'),false);
  assert.equal(run('replyFamilyLetter(0,true)'),false);
  run("back();state.protagonist.dead=true");
  assert.ok(run("familyMailBlocked('secret','gift',0)"));
  assert.equal(run('replyFamilyLetter(0)'),false);
});
test('旧家族当面办理必须确实在家中，孕期不可借旧菜单绕过限制',()=>{
  const {run}=scene();
  run("plain();step();enter('family');state.pregnancy={}");
  assert.equal(run('replyFamilyLetter(0,true)'),false);
  run('delete state.pregnancy');
  assert.equal(run('replyFamilyLetter(1,true)'),true);
  assert.equal(run('state.energy'),30);
});
test('已故亲眷没有新信路，旧转寄人去世后不得继续借名私递',()=>{
  const {run}=scene();
  run("plain();h().courier=p(0).name;p(0).status='已故';courier=false");
  assert.equal(run('O.reach(h(),0)'),'dead');
  assert.ok(run("familyMailBlocked('secret','gift',1)"));
  assert.ok(run("familyMailBlocked('official','letter',0)"));
});
test('私递的交割只留在原信，普通剧情提示不暴露收信人及所付财物',()=>{
  const {run}=game('pact');
  run("post(O.context(0,'secret','errand'),{outcome:'done',action:'silver',text:'五两已经交给来人。'});step()");
  assert.equal(run('state.protagonist.silver'),16);
  assert.doesNotMatch(run("JSON.stringify(state.chronicle||[])"),/五两|你与.*的往来/);
  assert.match(run('JSON.stringify(m(0).notes)'),/5 两银/);
});
test('宫外见闻必须来自已拆阅的真实原信，人物换人或原信退回后不再引入',()=>{
  const {run}=game('minister');
  run("post(O.context(0,'secret','errand'),{outcome:'done',action:'news',text:'听说旧人回京了。'});step();m(0).read=true");
  assert.match(run('JSON.stringify(O.known(state))'),/旧人回京/);
  run("p(0).name='另一人'");
  assert.equal(run('O.known(state)'),undefined);
});

test('普通家书只给本人可知的真实家谱名单，特殊身世与故交不泄露其他亲属',()=>{
  const {run,result}=scene();
  run("plain()");
  const h=result("JSON.parse(O.messages(O.context(0,'official','letter'),'家中可好？').at(-1).content)");
  assert.deepEqual(h.household.map(x=>x.role),result('h().people.map(p=>p.role)'));
  assert.doesNotMatch(JSON.stringify(h.household),/memories|牵挂|affection/);
  assert.match(run("O.messages(O.context(0,'official','letter'),'家中可好？')[0].content"),/绝不能仅凭门第/);
  const special=game('borrowed');
  assert.equal(special.run("JSON.parse(O.messages(O.context(1,'secret','letter'),'家中可好？').at(-1).content).household"),undefined);
});

test('复杂问事以模型所报的具体结论和门路为准；不合法回包指出字段且不结算',()=>{
  const {run}=game();
  run("const c=O.context(0,'secret','errand');const before=JSON.stringify(h());");
  assert.throws(()=>run("O.validate(c,packet(c,{outcome:'waiting',finish:{outcome:'reply',action:'none',text:'还不知实情。',memory:'未能核实。'}}))"),
    error=>error.outsideField==='finish.outcome');
  assert.equal(run('JSON.stringify(h())===before'),true);
  assert.equal(run('state.energy'),50);
  run("post(c,{outcome:'waiting',action:'none',finish:{outcome:'failed',action:'none',text:'我问过了，尚无实据。'}})");
  assert.equal(run('state.energy'),45);
  run('step();step()');
  assert.equal(run('m(0).stage'),'failed');
  assert.equal(run('state.protagonist.silver'),11);
  assert.equal(run('h().mail.length'),1);
});

test('迟回缺正文时模型可重新裁定一次，首轮无效不收费且不产生第二封信',async()=>{
  const {run,get}=scene();
  await run("compose(0,'帮我查清一件难事。','errand','secret');replies.push({outcome:'waiting',text:'我去打听。',finish:{outcome:'failed',action:'none'}},{outcome:'refused',action:'none',text:'这事我没有门路，恕难相帮。',memory:'你托我问事，我未能帮忙。'});Game.sendFamilyMail()");
  assert.equal(run('calls.length'),2);
  assert.equal(run('h().mail.length'),1);
  assert.equal(run('state.energy'),45);
  assert.deepEqual(JSON.parse(run('JSON.stringify(charges)')),['ink-1']);
  assert.equal(get('#familyCompose').open,false);
  run('step()');
  assert.equal(run('m(0).stage'),'refused');
});

test('撤销后保留草稿，原请求迟到也不能解锁或寄出第二次的信',async()=>{
  const {run,result,form,get,letter}=scene();
  run("compose(0,'请你替我问问','errand','official');delayed();const older=Game.sendFamilyMail(),response1=pendingReply");
  assert.equal(get('#familyComposeCancel').textContent,'取消发送');
  run("Game.cancelFamilyRequest()");
  assert.equal(get('#familyCompose').open,true);
  assert.equal(letter.value,'请你替我问问');
  assert.equal(run('calls[0].opts.signal.aborted'),true);
  run("delayed();const newer=Game.sendFamilyMail()");
  await run("response1({outcome:'done',action:'silver'});older");
  assert.equal(form.dataset.busy,'1');
  assert.equal(letter.disabled,true);
  assert.equal(run('h().mail.length'),0);
  assert.equal(run('state.energy'),50);
  await run("pendingReply({outcome:'done',action:'news',text:'甲地价低。',memory:'我只问过甲地。'});newer");
  assert.equal(run('h().mail.length'),1);
  assert.equal(run('h().mail[0].agreed'),'news');
  assert.equal(run('state.energy'),45);
  assert.deepEqual(result('charges'),['ink-1']);
  assert.equal(form.dataset.busy,undefined);
});

test('宫门审阅族中请托时关窗、换信、换人或换门路都不能代寄',async()=>{
  for(const edit of ["$('#familyCompose').open=false","fields.letter.value='新信'","fields.route.value='secret'",
    "fields.request.value='letter'","form.dataset.contact='1'","h().people[0].name='同族另一人'",
    "h().people[0]={...h().people[0]}","Game.cancelFamilyRequest()"]){
    const {run,form}=scene();
    run("plain();compose(0,'家中近来如何','silver','official');const form=$('#familyComposeForm'),fields=form.elements;let resolve;callModel=()=>new Promise(done=>resolve=done);const sending=Game.sendFamilyMail()");
    await run(edit+";resolve(JSON.stringify({rejected:true}));sending");
    assert.equal(form.dataset.busy,undefined,edit);
    assert.equal(run('h().mail.length'),0,edit);
    assert.equal(run("$('#familyNotice').open===true"),false,edit);
  }
});

test('原信、代递侍女、亲眷身份与约定事项在两次跨旬交割时都须对得上',()=>{
  for(const edit of ["m(0).text='别的原信'","p(0).identity='同名异人'","state.npcs.春桃.realName='同名新调来的人'",
    "m(0).plan.text='声称已捎十两'","m(0).agreed=m(0).plan.action='silver'","m(0).sent--"]){
    const {run}=game();
    run("post(O.context(0,'secret','errand'),{outcome:'done',action:'news'});"+edit+";reload();step();step()");
    assert.equal(run('m(0).stage'),'undelivered',edit);
    assert.equal(run('state.protagonist.silver'),11,edit);
    assert.equal(run('O.known(state)'),undefined,edit);
  }
  const {run}=game();
  run("post(O.context(0,'secret','errand'),{outcome:'waiting',text:'我再问一问。',finish:{outcome:'done',action:'silver',text:'已捎去五两。',memory:'母亲替你捎来五两。'}});step();m(0).plan.text='改口';reload();step()");
  assert.equal(run('m(0).stage'),'undelivered');
  assert.equal(run('state.protagonist.silver'),11);
});

test('固定家书私递按最初的收信人和经手人交割，普通旧家书兼容，同一原信只捎银一次',async()=>{
  for(const [edit,expected] of [["p(0).status='已故'",11],["m(0).contact=1",11],["state.npcs.春桃.realName='新来者'",11],
    ["m(0).text='另一次委托'",11],["m(0).request='gift'",11],["courier=false",11],
    ["delete m(0).order;delete m(0).bind;delete m(0).route;delete m(0).courier",41],["",41]]){
    const {run}=scene();
    await run("plain();compose(0,'能否替我备些银子','silver');Game.sendFamilyMail()");
    assert.equal(run('h().mail[0].request'),'silver');
    run(edit+";h().mail.push({...m(0)});reload();step();reload();step()");
    assert.equal(run('state.protagonist.silver'),expected,edit);
    assert.equal(run("state.inventory.some(it=>it.name==='封缄毒药')"),false,edit);
    assert.equal(run('h().mail.filter(m=>m.request&&!m.rejected).length'),expected===41?1:0,edit);
  }
});

test('无效转寄人不能单凭名字托带，普通请托和求援共用在办记录与六旬间隔',async()=>{
  const {run}=scene();
  run("plain();courier=false;h().courier='查无此人'");
  assert.ok(run("familyMailBlocked('secret','silver',0)"));
  run('h().courier=p(0).name;p(1).name=p(0).name');
  assert.ok(run("familyMailBlocked('secret','silver',0)"));
  run("courier=true;h().resolved={turn:state.turn,text:'家中已回话'}");
  await run("compose(0,'家里能否捎银','silver');Game.sendFamilyMail()");
  assert.equal(run("askFamilyAid()"),false);
  run("step()");
  assert.equal(run("askFamilyAid()"),false);
  assert.match(run("familyMailBlocked('secret','gift',1)"),/六旬/);
  assert.equal(run("familyMailBlocked('secret','letter',1)"),'');
  run("state.turn+=5");
  assert.equal(run('askFamilyAid()'),true);
  assert.match(run("familyMailBlocked('secret','gift',1)"),/在办/);
  assert.equal(run("O.context(1,'secret','errand').options.length"),0);
  run('step()');
  assert.equal(run('state.protagonist.silver'),71);
  assert.match(run("familyMailBlocked('secret','silver',1)"),/六旬/);
});

test('托亲眷寻谱校验本人和实际书价，已买到或亲眷身故原数退回，旧单不能变为赠银',()=>{
  for(const edit of ["p(0).status='已故'","p(0).name='新名'","libState(state).owned.push(book.id)","h().request.aid.silver=1000"]){
    const {run}=scene();
    run("plain();h().story=0;h().resolved={turn:state.turn,text:'家中已回话'};state.protagonist.silver=200;const book=familyContactBook(0)");
    assert.equal(run("askFamilyAid(0)"),true);
    assert.equal(run('state.protagonist.silver'),run('200-book.copy'));
    run(edit+";reload();step();reload();step()");
    assert.equal(run('state.protagonist.silver'),edit.includes('1000')?run('200-book.copy'):200,edit);
    assert.equal(run('libState(state).owned.filter(x=>x===book.id).length'),edit.startsWith('p(0)')?0:1,edit);
    assert.equal(run('h().request'),undefined);
  }
});
