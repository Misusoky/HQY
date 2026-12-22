import {legacyOpenings} from './legacy-court-fixtures.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const nodes=new Map(),get=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',insertAdjacentHTML(_pos,t){this.innerHTML+=t},style:{},classList:{add(){},remove(){}}});return nodes.get(k)};
  const ctx=vm.createContext({console,navigator:{},setTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'file:'},
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector:get},localStorage:{getItem(){return null},setItem(k,v){this[k]=v}},$:get,notes:[]});
  const run=s=>vm.runInContext(s,ctx);
  for(const f of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx,{filename:f});
  run(legacyOpenings);
  run(`state={turn:12,time:{year:1,month:7,xun:'上旬'},protagonist:{rank:'妃',name:'主控'},
    npcs:Object.fromEntries([['王贵妃','贵妃'],['赵妃','妃'],['李贵人','贵人'],['周答应','答应']]
      .map(([name,rank])=>[name,{name,rank,known:true}])),relationships:{},npcLife:{news:[]},schemes:[],plots:[],pending:[],factions:[]};
    state.npcs.周答应.lifeArc={office:'女学讲授'};
    UI.closeSheet=()=>{};Game.bubble=(_k,_n,t)=>notes.push(t);Game.sayParts=p=>notes.push(p);
    Game.renderSceneOpts=opts=>notes.push(opts);Game.chatBusy=()=>{};Game.handleCallErr=e=>notes.push(e.message);
    syncActionState=()=>{};loadSettings=()=>({apiKey:'stub'});
    Game.openScene=(p,local)=>{sceneCtx={who:p.scene.who,round:1,lines:[],...local};phase='EVENT_CHOICE';notes.push(p)};
    function finishCaseSetup(){tickCourtRivalCase();state.turn+=2;tickCourtRivalCase();}
  `);
  return run;
}
test('不问话也有宫廷冲突、身故与差事交接；普通剧情看不见私案真相',()=>{
  const run=fixture();
  run('tickCourtRivalCase()');
  assert.equal(run('state.npcLife.rivalCase.stage'),'rivalry');
  assert.match(run("state.npcLife.news.map(r=>r.text).join()"),/各自带人离席/);
  assert.equal(run('courtIntelRows().length'),0);
  run('state.turn=14;tickCourtRivalCase();tickCourtRivalCase()');
  assert.equal(run('state.npcs.周答应.dead'),true);
  assert.equal(run('state.npcs.赵妃.lifeArc.office'),'女学讲授');
  assert.equal(run('courtIntelRows().length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.equal(run("Object.hasOwn(compactState(state),'courtIntel')"),false);
  assert.doesNotMatch(run('courtAftermathBrief()'),/王贵妃|相逼|亲口向我承认/);
});
test('既有死亡不被认作新案凶手的受害者',()=>{
  const run=fixture();
  run('tickCourtRivalCase();state.npcs.周答应.dead=true;state.turn=14;recordCourtDeath("周答应");tickCourtRivalCase()');
  assert.equal(run('state.npcLife.rivalCase.stage'),'cancelled');
  assert.equal(run('courtIntelRows().length'),0);
});
test('从情报去查：只认本人当场交付，两证印证发一次三级，跨场保留',async()=>{
  const run=fixture();
  run(`finishCaseSetup();phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','letter');
    var data=courtIntelById('rival-court-case'),step=data.steps[0],requests=[];
    const payload=(who,statement,verdict,type='say')=>JSON.stringify({narrative:'',scene:{parts:[{type,who,text:statement}]},testimony:verdict,
      options:[{text:'这封信能否让我带走？'},{text:'我不会当众供出你。'}]});
    callModel=async(msg)=>{requests.push(JSON.parse(msg));return payload(step.who,'我须先问问主意。',{id:step.id,quote:step.quote})};
  `);
  await run("Game.requestCourtIntel('你见过那封信吗？')");
  assert.equal(run('data.found.length'),0);
  assert.equal(run('spyLeverageRows().length'),0);
  run('callModel=async()=>payload(data.steps[1].who,step.quote,{id:step.id,quote:step.quote},step.type)');
  await run("Game.requestCourtIntel('愿闻其详。')");
  assert.equal(run('data.found.length'),0);
  run('callModel=async()=>payload(step.who,step.quote,{id:step.id,quote:step.quote},step.type)');
  await run("Game.requestCourtIntel('愿闻其详。')");
  assert.equal(run('data.found.length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
  run(`state=JSON.parse(JSON.stringify(state));phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','order');
    data=courtIntelById('rival-court-case');step=data.steps[1];
    callModel=async()=>payload(step.who,step.quote,{id:step.id,quote:step.quote});`);
  await run("Game.requestCourtIntel('她亲口同你说了什么？')");
  assert.equal(run('spyLeverageRows()[0].spyLeverage.level'),3);
  assert.match(run('UI.sheetLeverageDetail(spyLeverageRows()[0].id)'),/三级把柄/);
  assert.doesNotMatch(run("UI.sheetCourtIntel('rival-court-case')"),/三级/);
  assert.equal(run('grantCourtLeverage(data)'),null);
  run('migrateSpyLeverages(state)');
  assert.equal(run('spyLeverageRows()[0].spyLeverage.level'),3);
  assert.match(run('spyLeverageRows()[0].spyLeverage.fact'),/亲口向我承认/);
});
test('普通情报可以查无实据；二级须另一人佐证；等级与问话轮数无关',()=>{
  const run=fixture();
  run(`state.npcs.王贵妃.spy={active:true,since:9};
    var minor=recordSpyIntel('王贵妃','换差的消息',COURT_INTEL_TRIVIAL[0]);
    var s=minor.steps[0];verifyCourtTestimony(minor,s,{id:s.id,quote:s.quote},s.quote);
    grantCourtLeverage(minor);
  `);
  assert.equal(run('minor.closed'),true);
  assert.equal(run('spyLeverageRows().length'),0);
  run(`state.turn=15;var major=recordSpyIntel('王贵妃','撤人差事的线索',COURT_INTEL_TRIVIAL[2]);
    s=major.steps[0];verifyCourtTestimony(major,s,{id:s.id,quote:s.quote},s.quote);`);
  assert.equal(run('grantCourtLeverage(major)'),null);
  run('s=major.steps[1];verifyCourtTestimony(major,s,{id:s.id,quote:s.quote},s.quote);grantCourtLeverage(major)');
  assert.equal(run('spyLeverageRows()[0].spyLeverage.level'),2);
});
test('三级把柄不是判决：只有御前本人正式裁断才改变 NPC 状态',()=>{
  const run=fixture();
  run(`finishCaseSetup();var row=courtIntelRows()[0];row.found=row.steps.map(s=>s.id);row.closed=true;
    var card=grantCourtLeverage(row);var judge=emperorSceneId(),quote=courtRulingQuote('王贵妃',3);
    var mark={key:card.id,npc:'王贵妃',level:3,judge,courtRuling:quote,goal:card.spyLeverage.goal};
    chronicleAdd=()=>{};logXunAction=()=>{};UI.updateStatusbar=()=>{};
    sceneCtx={intrigue:mark,lines:[]};
    var verdict={schemeOutcome:'win',schemeEvidence:quote};
    Game.finishPlayerIntrigue(verdict,[{who:'npc',name:'赵妃',text:quote}]);`);
  assert.equal(run('state.npcs.王贵妃.status'),undefined);
  assert.equal(run('spyLeverageRows().length'),1);
  run("state.npcs.王贵妃.fear=63;state.npcs.王贵妃.favor=41;mark.settled=false;Game.finishPlayerIntrigue(verdict,[{who:'npc',name:judge,text:quote}]);");
  assert.equal(run('state.npcs.王贵妃.status'),'冷宫幽禁');
  assert.equal(run('state.npcs.王贵妃.fear'),63);
  assert.equal(run('state.npcs.王贵妃.favor'),41);
  assert.equal(run('spyLeverageRows().length'),0);
});
test('试玩原话回归：交信与稍后读到的内容可以分开，不必复述底本',async()=>{
  const run=fixture();
  run(`finishCaseSetup();phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','letter');
    var row=courtIntelRows()[0],step=row.steps[0];
    const respond=(type,text,who=step.who)=>JSON.stringify({narrative:'',scene:{parts:[{type,who,text}]},options:[]});
    callModel=async()=>respond('say','明日我再把原信递到你手里。');`);
  await run("Game.requestCourtIntel('先看看信？')");
  assert.equal(run('row.received?.letter'),undefined);
  run(`callModel=async()=>respond('act','她从袖中抽出原信，递到你手里。');`);
  await run("Game.requestCourtIntel('不写递信人的名字。')");
  assert.equal(run('row.received.letter'),true);
  assert.equal(run('row.found.length'),0);
  run(`callModel=async()=>respond('say','听说'+dispName(row.suspect)+'以她身边人的去留相逼，要她单独赴约。');`);
  await run("Game.requestCourtIntel('里头说的是什么？')");
  assert.equal(run('row.found.length'),0);
  run(`callModel=async()=>respond('say',dispName(row.suspect)+'以她身边人的去留相逼，要她单独赴约。');`);
  await run("Game.requestCourtIntel('那是听来的，还是这封信写的？')");
  assert.equal(run('row.found[0]'),'letter');
  assert.equal(run('spyLeverageRows().length'),0);
});
test('实机第二次原话回归：递来、逼她独去、另一轮补上威胁都能确认',()=>{
  const run=fixture();
  run(`finishCaseSetup();var row=courtIntelRows()[0],step=row.steps[0];
    var progress1=courtIntelProgress(row,step,[{who:step.who,type:'act',text:'指尖压着袖口，半晌才抽出一封信，递来'},
      {who:step.who,type:'say',text:'信里逼她独去的，是'+dispName(row.suspect)+'。许是我想多了。'}]);
    var progress2=courtIntelProgress(row,step,[{who:step.who,type:'say',text:'信里写着，拿她身边人的去留相逼。许是我想多了。'}]);`);
  assert.equal(run('progress1'),'received');
  assert.equal(run('progress2'),'confirmed');
});
test('实机第三次原话：递出与拿身边人相逼足以确认，附加字段错括号可恢复',()=>{
  const run=fixture();
  run(`finishCaseSetup();var row=courtIntelRows()[0],step=row.steps[0];
    var response={narrative:'',scene:{parts:[{type:'act',who:step.who,text:'袖中取出一封信，捏在手里，迟疑片刻才递出'},
       {type:'say',who:step.who,text:dispName(row.suspect)+'拿她身边人逼她单独赴约。'}]},options:[]};
    var parsed=parseCourtIntelPayload(JSON.stringify(response)+',"testimony":{"id":"letter","quote":"原信"}}');
    var actual=courtIntelProgress(row,step,parsed.scene.parts);`);
  assert.equal(run('actual'),'confirmed');
  assert.equal(run('parsed.testimony.id'),'letter');
});
test('原信到手才可查看；可直接读实物，不用追着证人重复案情',()=>{
  const run=fixture();
  run("finishCaseSetup();phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','letter');var row=courtIntelRows()[0];Game.readCourtLetter();");
  assert.equal(run('row.found.length'),0);
  run("row.received={letter:true};Game.readCourtLetter();Game.readCourtLetter()");
  assert.equal(run('row.found[0]'),'letter');
  assert.equal(run('row.found.length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
});
test('实机原话「把信笺放到你掌心」算交付，只抽出信不算',()=>{
  const run=fixture();
  run("finishCaseSetup();var row=courtIntelRows()[0],step=row.steps[0]");
  assert.equal(run("courtIntelProgress(row,step,[{type:'act',who:step.who,text:'袖中抽出一封信笺，放在自己膝上'}])"),'');
  assert.equal(run("courtIntelProgress(row,step,[{type:'act',who:step.who,text:'把信笺放到你掌心，退开半步，低头不语'}])"),'received');
});
test('调查顾虑：只说一次，明确回应或拒绝会成为后续轮次的事实',async()=>{
  const run=fixture();
  run(`finishCaseSetup();phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','letter');
    var row=courtIntelRows()[0],step=row.steps[0],inputs=[];
    const say=text=>JSON.stringify({narrative:'',scene:{parts:[{type:'say',who:step.who,text}]},options:[]});
    const worry='信里的称呼一查就会查到递信的人。';
    callModel=async(msg)=>{inputs.push(JSON.parse(msg));return say(worry)};
  `);
  await run("Game.requestCourtIntel('你肯把原信借我吗？')");
  assert.equal(run('row.concerns.letter.stage'),'raised');
  await run("Game.requestCourtIntel('递信的人我不会追究。')");
  assert.equal(run('row.concerns.letter.stage'),'addressed');
  assert.match(run('inputs.at(-1).顾虑.玩家原话'),/不.*追究/);
  assert.equal(run('notes.flat().filter(x=>x?.text===worry).length'),1);
  run("callModel=async(msg)=>{inputs.push(JSON.parse(msg));return say('我今日住在西院。')};");
  await run("Game.requestCourtIntel('你现在住哪？')");
  assert.equal(run('inputs.at(-1).顾虑.状态'),'玩家已经给出处理方式');
  assert.ok(run("notes.flat().some(x=>x?.text==='我今日住在西院。')"));
  await run("Game.requestCourtIntel('我改主意了，不能答应隐去递信人的姓名。')");
  assert.equal(run('row.concerns.letter.stage'),'declined');
  assert.equal(run("courtConcernChoice(step,'我不一定问递信的人。')"),'');
  assert.equal(run("courtConcernChoice(step,'你当真不问递信人？')"),'');
  assert.equal(run("courtConcernChoice(step,'称呼我替你隐去。',true)"),'addressed');
});
test('第二名证人的顾虑不串到第一人，明确婉拒和具体处置不被吞',()=>{
  const run=fixture();
  run(`finishCaseSetup();var row=courtIntelRows()[0],step=row.steps[1],letter=row.steps[0];
    row.concerns={letter:{stage:'addressed',answer:'不查递信人'}};
    var parts=[{type:'say',who:step.who,text:'要是传出去，旁人该说我串供。既不能替我保密，我不交。'}];`);
  assert.equal(run("courtConcernForTurn(row,step,'我来问你一件事').stage"),'unspoken');
  assert.equal(run("courtConcernChoice(step,'我会把你的证人身份遮住。')"),'addressed');
  assert.equal(run("stripRevisitedCourtConcern(step,'declined',parts)[0].text"),'既不能替我保密，我不交。');
  assert.match(run("stripRevisitedCourtConcern(letter,'addressed',[{type:'act',who:letter.who,text:'她把信递到你手里'}])[0].text"),/递到你手里/);
});
test('接话不剧透藏在原信里的名字，主控猜测不能当作证人已说',()=>{
  const run=fixture();
  run(`finishCaseSetup();var row=courtIntelRows()[0],s=row.suspect;
    var spoiler={text:'本宫只查'+s+'，不查递信人。'};
    var safe={text:'我只查这封信，不查递信人。'};`);
  assert.equal(run("courtIntelPublicReply(row,[{text:'信里怎么称呼，娘娘要拿它查人么？'}],[],spoiler)"),false);
  assert.equal(run("courtIntelPublicReply(row,[],[{who:'me',text:s}],spoiler)"),false);
  assert.equal(run("courtIntelPublicReply(row,[],[],safe)"),true);
  assert.equal(run("courtIntelPublicReply(row,[{text:s+'叫她赴约。'}],[],spoiler)"),true);
});

test('旧档眼线线索从知情人暗查，不能把被查人拉到现场或当成证人',async()=>{
  const run=fixture();
  run(`state.servantIds=['素心'];
    state.npcs.素心={name:'素心',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:80}};
    var legacy=addCourtIntel({id:'legacy',title:'王贵妃 · 眼线情报',report:'散席后，她私下拦住一名宫女；第二日那人便换了差事。',
      suspect:'王贵妃',source:'spy',level:0,steps:[{id:'answer',who:'王贵妃',quote:'是她自己央我换差，好近些照看病中的姊姊。'}]});
    phase='FOCUS_SELECT';
    Game.openCourtIntel('legacy','answer');
    var whoAtStart=sceneCtx.who,requestData;
    const payload=(who,text)=>JSON.stringify({narrative:'',scene:{parts:[{type:'say',who,text}]},options:[],
      testimony:{id:'answer',quote:text}});
    var quote=courtSpyIntelQuote(legacy.steps[0]);
    callModel=async(msg)=>{requestData=JSON.parse(msg);return payload('王贵妃',quote)};
  `);
  assert.match(run("UI.sheetCourtIntel('legacy')"),/托亲信暗查.*私下打听那名宫女/);
  assert.equal(run('whoAtStart'),'素心');
  assert.match(run('notes[0].scene.parts[0].text'),/还未惊动被查的人/);
  await run("Game.requestCourtIntel('去问问宫女是怎么换差的。')");
  assert.equal(run('requestData.对话人'),'素心');
  assert.equal(run('legacy.found.length'),0);
  run("callModel=async()=>payload('素心',quote)");
  await run("Game.requestCourtIntel('她怎么说？')");
  assert.equal(run('legacy.closed'),true);
  assert.equal(run('spyLeverageRows().length'),0);
  run("state.npcs.素心.servant.status='已遣出';phase='FOCUS_SELECT';");
  assert.match(run("UI.sheetCourtIntel('legacy')"),/宫女说，是她自己求换差/);
});

test('贴身宫女能用旧回包字段说话；错人或匿名仍不记证，也不弹阻塞框',async()=>{
  const run=fixture();
  run(`state.servantIds=['maid-q'];
    state.npcs['maid-q']={name:'青禾',realName:'林青禾',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:80}};
    var row=addCourtIntel({id:'spy-maid',title:'眼线情报',report:'有人换了差事。',suspect:'王贵妃',source:'spy',level:0,
      steps:[{id:'answer',who:'王贵妃',quote:'是她自己央我换差，好近些照看病中的姊姊。'}]});
    phase='FOCUS_SELECT';Game.openCourtIntel('spy-maid','answer');
    var request,reply,asked=0,activeStep;const modelPayload=(scene,testimony)=>JSON.stringify({narrative:'',scene,options:[],testimony});
    callModel=async(msg,opt)=>{asked++;request=opt.messages;return reply};`);
  const line='奴婢听见她自个儿要换差，可再去问清。';
  run(`reply=modelPayload({who:'青禾',line:${JSON.stringify(line)}})`);
  await run("Game.requestCourtIntel('吩咐你去查这件事。')");
  assert.equal(run('notes.at(-2)[0].text'),line);
  assert.equal(run('notes.at(-2)[0].who'),'maid-q');
  assert.match(run("request[0].content"),/"parts":\[\{"type":"say","who":"maid-q"/);
  assert.equal(run('row.found.length'),0);
  run(`activeStep=courtIntelInquiry(row,row.steps[0]);
    reply=modelPayload({who:'青禾',parts:[{type:'对白',speaker:'王贵妃',line:activeStep.quote},
      {type:'say',text:activeStep.quote}]},{id:activeStep.id,quote:activeStep.quote});`);
  await run("Game.requestCourtIntel('查得如何了？')");
  assert.equal(run('row.found.length'),0);
  assert.equal(run('phase'),'EVENT_CHOICE');
  assert.match(run("$('#chatOpts').innerHTML"),/重试这句/);
  assert.equal(run("notes.includes('没有收到问话对象本人的回应')"),false);
  run(`reply=modelPayload({parts:{role:'对白',speaker:'林青禾',line:activeStep.quote}},{id:activeStep.id,quote:activeStep.quote});`);
  await run("Game.requestCourtIntel(lastRequest.choice)");
  assert.equal(run('row.found.length'),1);
  assert.equal(run('asked'),3);
  assert.equal(run('lastRequest'),null);
});

test('青禾问清换差缘由，不必照背底本便能查结；无把柄、无重复待查',async()=>{
  const run=fixture();
  run(`state.servantIds=['maid-q'];state.npcs['maid-q']={name:'青禾',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    var row=addCourtIntel({id:'spy-clean',title:'王贵妃 · 眼线情报',report:COURT_INTEL_TRIVIAL[0].report,
      suspect:'王贵妃',source:'spy',level:0,steps:[{id:'answer',quote:COURT_INTEL_TRIVIAL[0].quote}]});
    phase='FOCUS_SELECT';Game.openCourtIntel('spy-clean','answer');
    let spoken,req;callModel=async m=>{req=JSON.parse(m);return JSON.stringify({narrative:'',scene:{who:'青禾',parts:[{type:'say',who:'青禾',text:spoken}]}})}`);
  for(const line of [
    '（低声）娘娘，奴婢还没问清。她似乎是自己求换差，好照看病中的姊姊。',
    '娘娘，奴婢问过了。她说是管事叫她换差，好照看病中的姊姊。',
    '娘娘，奴婢问过了。她说自己求换差，可不知道是不是为了照看病中的姊姊。',
    '娘娘，奴婢问过了。她说自己求换差，好照看家里的姊姊。'
  ]){
    run('spoken='+JSON.stringify(line));
    await run("Game.requestCourtIntel('你去查清底细。')");
    assert.equal(run('row.found.length'),0);
  }
  const actual='（低声）娘娘，本宫问过了。她说自己求换差，好照看病中的姊姊。';
  run('spoken='+JSON.stringify(actual));
  await run("Game.requestCourtIntel('你去查清底细。')");
  assert.equal(run("req.称谓.对话人自称"),'奴婢');
  assert.equal(run("Object.hasOwn(req.称谓,'mySelf')"),false);
  assert.equal(run('sceneServantSpeech("maid-q",spoken)'),actual.replace('本宫','奴婢'));
  assert.match(run("notes.find(t=>typeof t==='string'&&t.includes('调查结束'))"),/没有可用把柄/);
  assert.equal(run('row.closed'),true);
  assert.equal(run('row.found.length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.match(run("UI.sheetCourtIntel('spy-clean')"),/已查结，未形成把柄/);
  assert.doesNotMatch(run("UI.sheetCourtIntel('spy-clean')"),/去查/);
});

test('有把柄的暗查不能靠模糊回报跳过取证，已说出确切底本无需重复字段',()=>{
  const run=fixture();
  run(`state.servantIds=['青禾'];state.npcs.青禾={name:'青禾',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    var row=addCourtIntel({id:'spy-proof',title:'眼线情报',report:COURT_INTEL_TRIVIAL[1].report,suspect:'王贵妃',
      source:'spy',level:1,steps:[{id:'answer',quote:COURT_INTEL_TRIVIAL[1].quote}]});
    var step=courtIntelInquiry(row,row.steps[0]);
    const verdict=text=>courtIntelProgress(row,step,[{type:'say',who:step.who,text}]);`);
  assert.equal(run("verdict('娘娘，奴婢问过了。她说这事可疑。')"),'');
  assert.equal(run("verdict('（低声）娘娘，问清了。'+step.quote)"),'confirmed');
});

test('情报问法只填草稿，查无实据自动归档；拒绝或没去查不能领证',async()=>{
  const run=fixture();
  run(`state.servantIds=['青禾'];state.npcs.青禾={name:'青禾',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    var row=addCourtIntel({id:'unproven',title:'待核对',report:'帖子没有送到',suspect:'王贵妃',source:'spy',level:0,steps:[{id:'answer',lead:'问当晚值夜的两人，帖子在哪儿断了消息',quote:SPY_NO_SPECIFIC_PROOF}]});
    phase='FOCUS_SELECT';Game.openCourtIntel('unproven','answer');
    var input=document.querySelector('#chatInput');input.value='自己写的话';Game.draftCourtQuestion();`);
  assert.equal(run('input.value'),'自己写的话');
  run("input.value='';Game.draftCourtQuestion()");
  assert.match(run('input.value'),/问当晚值夜的两人/);
  assert.equal(run('row.found.length'),0);
  run(`var spoken='还没查，娘娘。';callModel=async()=>JSON.stringify({narrative:'',scene:{who:'青禾',parts:[{type:'say',who:'青禾',text:spoken}]}})`);
  await run("Game.requestCourtIntel(input.value)");
  assert.equal(run('Boolean(row.closed)'),false);
  run("spoken='奴婢问过值夜的两人，没找到凭据。'");
  await run("Game.requestCourtIntel(input.value)");
  assert.equal(run('row.closed'),true);
  assert.match(run("UI.sheetCourtIntel('unproven')"),/问过值夜的两人/);
  assert.equal(run('spyLeverageRows().length'),0);
  assert.match(run("UI.courtIntelHtml()"),/待查情报 · 0[\s\S]*<details class="sec"><summary class="sec-cap">已归档 · 1/);
});

test('搁置可恢复，不冒充查结或奖励；新增可调查情报不都围着差事转',()=>{
  const run=fixture();
  run(`UI.sheetBack=()=>{};
    addCourtIntel({id:'shelve',title:'搁置这条',source:'spy',report:'线索',steps:[]});phase='FOCUS_SELECT';
    Game.shelveCourtIntel('shelve');`);
  assert.match(run('UI.courtIntelHtml()'),/待查情报 · 0[\s\S]*已搁置/);
  assert.match(run("UI.sheetCourtIntel('shelve')"),/恢复追查/);
  assert.equal(run("Boolean(courtIntelById('shelve').closed)"),false);
  assert.equal(run('spyLeverageRows().length'),0);
  run("Game.shelveCourtIntel('shelve')");
  assert.match(run('UI.courtIntelHtml()'),/待查情报 · 1/);
  assert.equal(run('COURT_INTEL_TRIVIAL.length'),30);
  assert.equal(run('new Set(COURT_INTEL_TRIVIAL.map(x=>x.kind)).size'),30);
  assert.ok(run('COURT_INTEL_TRIVIAL.every(x=>x.report&&x.lead&&x.quote)&&COURT_INTEL_TRIVIAL.slice(9).every(x=>x.level<=1)'));
});


test('同一眼线轮换完三十类才重头；查问提示不提前泄露取证结果',()=>{
  const run=fixture();
  run(`state.servantIds=['青禾'];
    state.npcs.青禾={name:'青禾',rank:'宫女',servant:{role:'maid',job:'贴身'}};
    state.npcs.王贵妃.spy={since:9,active:true,risk:0};
    for(let i=0;i<30;i++){state.turn=12+3*i;settleNpcSpyLeads();}`);
  assert.equal(run('courtIntelRows().length'),30);
  assert.equal(run('new Set(courtIntelRows().map(r=>r.title)).size'),30);
  assert.equal(run('spyLeverageRows().length'),0);
  run("var letter=courtIntelRows().find(r=>r.title.endsWith('家书'));var clue=courtIntelInquiry(letter,letter.steps[0]);");
  assert.equal(run('clue.who'),'青禾');
  assert.match(run('courtIntelQuestion(letter,letter.steps[0])'),/递信的黄门/);
  assert.doesNotMatch(run("UI.sheetCourtIntel(letter.id)"),/被那位娘娘拦下/);
  run('state.turn+=3;settleNpcSpyLeads()');
  assert.equal(run('courtIntelRows()[30].title'),run('courtIntelRows()[0].title'));
});


function spyDialogue(kind=1,level=1){
  const run=fixture();
  run(`state.servantIds=['素心'];
    state.npcs.素心={name:'素心',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:80}};
    var row=addCourtIntel({id:'invest',title:'王贵妃 · 情报',report:COURT_INTEL_TRIVIAL[${kind}].report,source:'spy',suspect:'王贵妃',level:${level},
      steps:[{id:'answer',quote:${kind===8?'COURT_GOSSIP_LEGACY_QUOTE':`COURT_INTEL_TRIVIAL[${kind}].quote`}}]});
    phase='FOCUS_SELECT';Game.openCourtIntel('invest','answer');
    var saved=0,inputs=[],payload;syncActionState=()=>saved++;
    callModel=async(msg)=>{inputs.push(JSON.parse(msg));return JSON.stringify(payload)};
    const say=(text,who='素心')=>({type:'say',who,text});
    const evidenceAt=(n,text)=>({n,text});
    const adjudicateIntel=(status,lines=[])=>({stepId:'answer',status,lines});
    const tell=(text,status,lines)=>({narrative:'',scene:{parts:[say(text)]},investigation:adjudicateIntel(status,lines)});
    Game.recordLine=(who,text)=>sceneCtx.lines.push({who,text});
    Game.sayParts=parts=>{notes.push(parts);for(const part of parts)sceneCtx.lines.push({who:'npc',text:part.text})};
  `);
  return run;
}
test('口风旧档自由交谈：推辞不记证；沿上下文追问，模型把具体话说出来才入账',async()=>{
  const run=spyDialogue(8);
  run("payload=tell('那话太脏，奴婢实在讲不出口。','open')");
  await run("Game.sceneRound('你这是怎么了？')");
  assert.equal(run('row.found.length'),0);
  assert.doesNotMatch(run("UI.sheetCourtIntel('invest')"),/连守门的狗/);
  run(`var proof='值夜的宫女就站在帘外，听见她学人家说什么「她这点恩宠，连狗都不肯替她叫」。奴婢找原先说话的人对过，根本没这句。';
    payload=tell(proof,'confirmed',[evidenceAt(2,proof)]);`);
  await run("Game.sceneRound('这里没旁人，就我听。')");
  assert.match(run('inputs.at(-1).整场对话[1].text'),/讲不出口/);
  assert.equal(run('row.closed'),true);
  assert.match(run("UI.sheetCourtIntel('invest')"),/连狗都不肯替她叫.*已取得把柄/s);
  assert.equal(run('spyLeverageRows()[0].spyLeverage.level'),1);
  assert.match(run('spyLeverageRows()[0].spyLeverage.fact'),/连狗都不肯替她叫/);
  assert.equal(run('grantCourtLeverage(row)'),null);
  assert.equal(run('JSON.parse(localStorage[SV.cur]).state.courtIntel[0].closed'),true);
});
test('另一类情报跨轮拼出事实，半截线索先更新详情，跨场仍能续查',async()=>{
  const run=spyDialogue();
  run(`var first='花房当值的给奴婢看过交班签，她进来的时候，那枝花早断了。';
    var second='签条那位看过，却还把后来上值的人叫来，当着大家痛骂。';
    payload=tell(first,'partial',[evidenceAt(1,first)]);`);
  await run("Game.sceneRound('你先坐下，慢慢说。')");
  assert.equal(run('row.found.length'),0);
  assert.match(run("UI.sheetCourtIntel('invest')"),/已问到：花房当值/);
  assert.equal(run('spyLeverageRows().length'),0);
  run(`state=JSON.parse(JSON.stringify(state));row=courtIntelById('invest');phase='FOCUS_SELECT';Game.openCourtIntel('invest','answer');
    payload=tell(second,'confirmed',[evidenceAt(1,first),evidenceAt(2,second)]);`);
  await run("Game.sceneRound('后来呢？')");
  assert.equal(run('inputs.at(-1).证人实录[0].text'),run('first'));
  assert.equal(run('row.closed'),true);
  assert.match(run("UI.sheetCourtIntel('invest')"),/花房当值.*痛骂/s);
  assert.doesNotMatch(run("UI.sheetCourtIntel('invest')"),/去查/);
});
test('收场整场复核：未带结算字段也能补记，纯动作、错人和伪造引句不通过',async()=>{
  const run=spyDialogue(3);
  run(`var proof='递帖子的小邓问过收帖人，她压根没收到。那位替她回绝，还拿她的名字落款。';
    payload={narrative:'',scene:{who:'素心',parts:[{type:'act',who:'素心',text:'作势要讲那件事。'},say(proof,'王贵妃')]},
      investigation:adjudicateIntel('confirmed',[evidenceAt(1,proof)])};`);
  await run("Game.sceneRound('我想听听她怎么回的。')");
  assert.equal(run('row.found.length'),0);
  run(`payload={narrative:'',scene:{parts:[say(proof)]}};`);
  await run("Game.sceneRound('说下去。')");
  assert.equal(run('row.found.length'),0);
  run(`payload={narrative:'',investigation:adjudicateIntel('confirmed',[evidenceAt(2,proof)])};`);
  await run('Game.sceneEnd()');
  assert.equal(run('row.closed'),true);
  assert.equal(run('spyLeverageRows().length'),1);
  assert.match(run("UI.sheetCourtIntel('invest')"),/小邓问过收帖人.*已取得把柄/s);
});
test('问清却没查到：可查结不发把柄；有把柄的案不能被模型随意抹掉',async()=>{
  for(const level of [0,1]){
    const run=spyDialogue(0,level);
    run(`var proof='两头的人奴婢都走了一趟，谁也拿不出能证实的凭据。';payload=tell(proof,'cleared',[evidenceAt(1,proof)]);`);
    await run("Game.sceneRound('这趟如何？')");
    assert.equal(run('Boolean(row.closed)'),level===0);
    assert.equal(run('spyLeverageRows().length'),0);
  }
});
test('模型声称已办不够：空白引文、改写引文、单独应声或信未到手都不能结算',()=>{
  const run=spyDialogue(1);
  run(`var step=courtIntelInquiry(row,row.steps[0]),w=[say('是。'),say('花房那日的值夜人来过。')];
    var v=(n,text)=>adjudicateIntel('confirmed',[evidenceAt(n,text)]);`);
  assert.equal(run("courtIntelAssessment(row,step,v(1,'是。'),w)"),null);
  assert.equal(run("courtIntelAssessment(row,step,v(2,'花枝早折了。'),w)"),null);
  assert.equal(run("courtIntelAssessment(row,{...step,type:'act'},v(2,w[1].text),w)"),null);
  assert.equal(run('row.found.length'),0);
});

test('原信分两段动作交付：情报卡出现已到手；读信后落档，重开不会发两次',async()=>{
 const run=fixture();
 run(`finishCaseSetup();phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','letter');
   var row=courtIntelRows()[0],step=row.steps[0],stored='';
   persistCurrent=()=>{stored=JSON.stringify(state)};
   const payload=(a,b)=>JSON.stringify({narrative:'',scene:{who:step.who,
     parts:[{type:'act',text:a},{type:'act',text:b}]},options:[]});
   callModel=async()=>payload('从匣中抽出一封折好的旧信','只许你看看，她把信放回匣里，走到你面前。');`);
 await run("Game.requestCourtIntel('可否借我？')");
 assert.equal(run('row.received?.letter'),undefined);
 run(`callModel=async()=>payload('从匣中抽出一封折好的旧信','折好后将它轻轻推至你面前。');`);
 await run("Game.requestCourtIntel('读过便还你。')");
 assert.match(run("UI.sheetCourtIntel(row.id)"),/查看原信.*已到手/);
 assert.equal(run('row.found.length'),0);
 assert.equal(run("JSON.parse(stored).courtIntel[0].received.letter"),true);
 run(`phase='FOCUS_SELECT';UI.renderSheet=()=>{};toast=()=>{};Game.readCourtLetter(row.id);Game.readCourtLetter(row.id);`);
 assert.equal(run('row.found.join()'),'letter');
 assert.equal(run("JSON.parse(stored).courtIntel[0].found.join()"),'letter');
 assert.doesNotMatch(run("UI.sheetCourtIntel(row.id)"),/查看原信.*已到手/);
});

test('调查已给答复，证人改说同一问不记证，纠偏一次后才回写',async()=>{
  const run=spyDialogue(1);
  run(`const q='到底是谁在花房当值？', fix='花房当值的拿给我看过交班签，她是后来到的。';
    var attempts=[],responses=[tell(q,'open'),tell('是谁在花房当值呢？','open'),tell(fix,'partial',[evidenceAt(2,fix)])];
    callModel=async(msg)=>{attempts.push(JSON.parse(msg));return JSON.stringify(responses.shift());};`);
  await run("Game.sceneRound('你想知道什么？')");
  await run("Game.sceneRound('签上写着花房当值的梅儿。')");
  assert.equal(run('attempts.length'),3);
  assert.match(run('attempts.at(-1).续问纠偏'),/只纠正一次/);
  assert.equal(run('row.found.length'),0);
  assert.match(run("UI.sheetCourtIntel('invest')"),/花房当值/);
});
