import {legacyOpenings} from './legacy-court-fixtures.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
function fixture(){
  const nodes=new Map(),get=k=>{if(!nodes.has(k))nodes.set(k,{innerHTML:'',insertAdjacentHTML(_pos,t){this.innerHTML+=t},style:{},classList:{add(){},remove(){}}});return nodes.get(k)};
  const ctx=vm.createContext({console,navigator:{},setTimeout(){},clearTimeout(){},window:{addEventListener(){}},location:{search:'',protocol:'file:'},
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
    // 逐轮接口同时返回查证回执。按各场景手填来源与交接，文字仍单独送入真实的问证入口。
    function investigationReply(text,{delivered=false,confirmed=false,read=false,at=1,concern}={}){
      const mark=sceneCtx.investigation,who=sceneCtx.who,source=mark.stepId==='letter'?'document':'firsthand';
      const line={n:(sceneCtx.courtWitness?.length||0)+at,text};
      const letter=delivered?{from:who,to:'player',item:'letter',stage:'done',effective:true,accepted:true,...line}:undefined;
      return {caseId:mark.id,stepId:mark.stepId,who,letter,read,source,concern,
        status:confirmed?'confirmed':'open',lines:confirmed?[line]:[]};
    }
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
    const payload=(who,statement,verdict,type='say',facts)=>JSON.stringify({narrative:'',scene:{parts:[{type,who,text:statement}]},testimony:verdict,
      investigation:investigationReply(statement,facts),
      options:[{text:'这封信能否让我带走？'},{text:'我不会当众供出你。'}]});
    callModel=async(msg)=>{requests.push(JSON.parse(msg));return payload(step.who,'我须先问问主意。',{id:step.id,quote:step.quote})};
  `);
  await run("Game.requestCourtIntel('你见过那封信吗？')");
  assert.equal(run('data.found.length'),0);
  assert.equal(run('spyLeverageRows().length'),0);
  run('callModel=async()=>payload(data.steps[1].who,step.quote,{id:step.id,quote:step.quote},step.type,{confirmed:true,delivered:true,read:true})');
  await run("Game.requestCourtIntel('愿闻其详。')");
  assert.equal(run('data.found.length'),0);
  run('callModel=async()=>payload(step.who,step.quote,{id:step.id,quote:step.quote},step.type,{confirmed:true,delivered:true,read:true})');
  await run("Game.requestCourtIntel('愿闻其详。')");
  assert.equal(run('data.found.length'),1);
  assert.equal(run('spyLeverageRows().length'),0);
  run(`state=JSON.parse(JSON.stringify(state));phase='FOCUS_SELECT';Game.openCourtIntel('rival-court-case','order');
    data=courtIntelById('rival-court-case');step=data.steps[1];
    callModel=async()=>payload(step.who,step.quote,{id:step.id,quote:step.quote},'say',{confirmed:true});`);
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
    const respond=(type,text,facts,who=step.who)=>JSON.stringify({narrative:'',scene:{parts:[{type,who,text}]},
      investigation:investigationReply(text,facts),options:[]});
    callModel=async()=>respond('say','明日我再把原信递到你手里。');`);
  await run("Game.requestCourtIntel('先看看信？')");
  assert.equal(run('row.received?.letter'),undefined);
  run(`callModel=async()=>respond('act','她从袖中抽出原信，递到你手里。',{delivered:true});`);
  await run("Game.requestCourtIntel('不写递信人的名字。')");
  assert.equal(run('row.received.letter'),true);
  assert.equal(run('row.found.length'),0);
  run(`callModel=async()=>respond('say','听说'+dispName(row.suspect)+'以她身边人的去留相逼，要她单独赴约。');`);
  await run("Game.requestCourtIntel('里头说的是什么？')");
  assert.equal(run('row.found.length'),0);
  run(`callModel=async()=>respond('say',dispName(row.suspect)+'以她身边人的去留相逼，要她单独赴约。',{confirmed:true});`);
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
    const say=(text,concern)=>JSON.stringify({narrative:'',scene:{parts:[{type:'say',who:step.who,text}]},
      investigation:investigationReply(text,{concern}),options:[]});
    const worry='信里的称呼一查就会查到递信的人。';
    callModel=async(msg)=>{inputs.push(JSON.parse(msg));return say(worry,inputs.length===1?{stage:'raised',n:1,text:worry}:
      {stage:'addressed',explicit:true,answer:'递信的人我不会追究。'})};
  `);
  await run("Game.requestCourtIntel('你肯把原信借我吗？')");
  assert.equal(run('row.concerns.letter.stage'),'raised');
  await run("Game.requestCourtIntel('递信的人我不会追究。')");
  assert.equal(run('row.concerns.letter.stage'),'addressed');
  assert.match(run('inputs.at(-1).本轮主控言行'),/不.*追究/);
  assert.equal(run("JSON.stringify(inputs.at(-1)).split('递信的人我不会追究。').length"),2);
  assert.equal(run('notes.flat().filter(x=>x?.text===worry).length'),1);
  run("callModel=async(msg)=>{inputs.push(JSON.parse(msg));return say('我今日住在西院。',inputs.length===4?{stage:'declined',explicit:true,answer:'我改主意了，不能答应隐去递信人的姓名。'}:undefined)};");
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
    phase='FOCUS_SELECT';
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
   const payload=(a,b,delivered)=>JSON.stringify({narrative:'',investigation:investigationReply(b,{delivered,at:2}),scene:{who:step.who,
     parts:[{type:'act',text:a},{type:'act',text:b}]},options:[]});
   callModel=async()=>payload('从匣中抽出一封折好的旧信','只许你看看，她把信放回匣里，走到你面前。');`);
 await run("Game.requestCourtIntel('可否借我？')");
 assert.equal(run('row.received?.letter'),undefined);
 run(`callModel=async()=>payload('从匣中抽出一封折好的旧信','折好后将它轻轻推至你面前。',true);`);
 await run("Game.requestCourtIntel('读过便还你。')");
 assert.match(run("UI.sheetCourtIntel(row.id)"),/查看原信.*已到手/);
 assert.equal(run('row.found.length'),0);
 assert.equal(run("JSON.parse(stored).courtIntel[0].received.letter"),true);
 run(`phase='FOCUS_SELECT';UI.renderSheet=()=>{};toast=()=>{};Game.readCourtLetter(row.id);Game.readCourtLetter(row.id);`);
 assert.equal(run('row.found.join()'),'letter');
 assert.equal(run("JSON.parse(stored).courtIntel[0].found.join()"),'letter');
 assert.doesNotMatch(run("UI.sheetCourtIntel(row.id)"),/查看原信.*已到手/);
});


function setup(roll=20,level=1){
 const run=fixture();
 run(`state.servantIds=['素心'];state.npcs.素心={name:'素心',rank:'宫女',servant:{role:'maid',job:'贴身',loyalty:80}};
 var row=addCourtIntel({id:'check',source:'spy',title:'王贵妃 · 花房',report:COURT_INTEL_TRIVIAL[1].report,suspect:'王贵妃',level:${level},steps:[{id:'answer',lead:'核交班签',quote:COURT_INTEL_TRIVIAL[1].quote}]});
 layoutPercent=()=>${roll-1};phase='FOCUS_SELECT';routedModelReady=()=>true;
 saveActionProgress=()=>{localStorage.snapshot=JSON.stringify(state);return true};UI.updateStatusbar=()=>{};
 UI.openNativePopup=d=>{d.open=true};UI.closeNativePopup=d=>{d.open=false};var requests=[];
 callModel=async(msg,opts)=>{requests.push(JSON.parse(msg));return JSON.stringify({outcome:opts.spyOutcome,story:'素心暗中寻访花房的经手宫人，回来将本次查证的结果如实禀明。'});};`);
 return run;
}
test('查证一次直接结案，成功取得一条把柄并存档，模型只写结果',async()=>{
 const run=setup();assert.match(run("UI.sheetCourtIntel('check')"),/查证成算 65%/);
 await run("Game.openCourtIntel('check')");
 assert.equal(run('requests.length'),1);assert.equal(run('phase'),'FOCUS_SELECT');
 assert.equal(run('row.spyInvestigation.outcome'),'leverage');
 assert.equal(run('state.spyLeverages.length'),1);assert.equal(run('state.spyLeverages[0].spyLeverage.level'),1);
 assert.equal(run('JSON.parse(localStorage.snapshot).spyLeverages.length'),1);
 assert.equal(run("$('#spyInvestigationDialog').open"),true);
 assert.equal(run("$('#spyInvestigationDone').hidden"),false);
 assert.doesNotMatch(run("UI.sheetCourtIntel('check')"),/onclick="Game.openCourtIntel/);
 run("Game.finishSpyInvestigation();state=JSON.parse(localStorage.snapshot)");
 await run("Game.openCourtIntel('check')");
 assert.equal(run('requests.length'),1);assert.equal(run('state.spyLeverages.length'),1);
});
test('失败不发把柄、不揭露未查明的事实；读档也不能重抽',async()=>{
 const run=setup(90);
 await run("Game.openCourtIntel('check')");
 assert.equal(run('row.spyInvestigation.outcome'),'unproven');assert.equal(run('requests[0].已核材料.length'),0);
 assert.equal(run('spyLeverageRows().length'),0);
 run("state=JSON.parse(localStorage.snapshot)");await run("Game.openCourtIntel('check')");
 assert.equal(run('requests.length'),1);
});
test('无过失的消息能查清但不产生把柄；模型超时保留完整本地结果',async()=>{
 const run=setup(10,0);run("callModel=async()=>{throw Error('timeout')}");
 await run("Game.openCourtIntel('check')");
 assert.equal(run('row.spyInvestigation.outcome'),'cleared');
 assert.equal(run('spyLeverageRows().length'),0);
 assert.match(run("$('#spyInvestigationStory').textContent"),/不能据此发难/);
});
test('模型改写裁决不被接受',async()=>{
 const run=setup(90);run("callModel=async()=>JSON.stringify({outcome:'leverage',story:'这段文字足够长，但是结果与原本已经确定的调查结果不相符。'})");
 await run("Game.openCourtIntel('check')");
 assert.equal(run('spyLeverageRows().length'),0);
 assert.match(run("$('#spyInvestigationStory').textContent"),/未能找到/);
});

test('卡42：皇贵妃旧档保留实绩，眼线查实后须亲自呈证并获帝裁断，读档后方可册后',()=>{
  const run=fixture();
  run(`state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
    const queen=occupyingQueen(state)||'皇后赵氏';
    state.npcs[queen]={name:queen,rank:'正一品皇后',known:true,spy:{active:true,since:1}};
    state.turn=15;state.time={year:1,month:6,xun:'下旬'};
    state.protagonist.rank='正二品贵妃';
    state.protagonist.attributes.忌惮=97;
    state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:99};
    state.rankProg={merit:4};phase='FOCUS_SELECT';
    UI.flashDeltas=()=>{};UI.updateStatusbar=()=>{};logXunAction=()=>{};toast=()=>{};
    routedModelReady=()=>true;`);
  assert.equal(run('promotionResult(rankLadder(state))'),'皇贵妃');
  assert.doesNotMatch(run('UI.rankPaneHtml()'),/前往布局|请废皇后/);
  run(`state.protagonist.rank='从一品皇贵妃';state=normalizeState(JSON.parse(JSON.stringify(state)))`);
  const page=run('UI.rankPaneHtml()');
  for(const word of ['宠爱','99／','忌惮','97／','子嗣','功绩','晋位窗口'])assert.ok(page.includes(word),word);
  assert.doesNotMatch(page,/争取晋位|前往布局|请废皇后|宠爱看帝前|中宫仍在位，可继续积攒实绩/);
  assert.equal(run("addCourtMerit(state,'查清旧案');state.rankProg.merit"),5);
  run(`const incident=COURT_INTEL_TRIVIAL.find(x=>x.level===2);
    const row=recordSpyIntel(queen,incident.report,incident);
    state.noticeRunId='queen';
    for(let i=0;i<100&&layoutPercent(layoutSeed(state,row.id,row.createdTurn),'spy-investigation')>=SPY_INVESTIGATION_CHANCE;i++)state.noticeRunId='queen'+i;
    settleSpyInvestigation(row);
    state=normalizeState(JSON.parse(JSON.stringify(state)));
    const card=spyLeverageRows()[0],key=pendingKey(card);`);
  assert.match(run('UI.sheetLeverageDetail(key)'),/入御书房请废皇后/);
  assert.equal(run('card.spyLeverage.forgery={};canPetitionQueen(state,card)'),false);
  assert.equal(run("delete card.spyLeverage.forgery;state.protagonist.rank='妃';canPetitionQueen(state,card)"),false);
  run(`state.protagonist.rank='从一品皇贵妃';
    function plead(){phase='FOCUS_SELECT';Game.pendingIntrigue(key,{id:'deposeQueen'});return sceneCtx.intrigue}
    const mark=plead(),proof={who:'me',text:card.spyLeverage.fact},order={who:'npc',name:mark.judge,text:queenDecree(queen)};
    const verdict={schemeOutcome:'win',schemeEvidence:order.text};`);
  assert.equal(run('sceneCtx.who'),run('emperorSceneId()'));
  for(const rows of ['[order]','[proof,{...order,rumor:true}]','[proof,{...order,unverified:true}]',"[proof,{...order,name:'赵妃'}]","[proof,{...order,text:'暂且再查。'}]"]){
    run('plead();Game.finishPlayerIntrigue(verdict,'+rows+')');
    assert.equal(run('occupyingQueen(state)'),run('queen'));
    assert.equal(run('spyLeverageRows().length'),1);
  }
  run('plead();Game.finishPlayerIntrigue(verdict,[proof,order]);state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('spyLeverageRows().length'),0);
  assert.equal(run('npcStoryExit(state,queen)'),'冷宫');
  assert.equal(run('rankTitleOf(state.protagonist.rank)'),'皇贵妃');
  assert.equal(run('promotionResult(rankLadder(state))'),'皇后');
  assert.match(run("phase='FOCUS_SELECT';UI.rankPaneHtml()"),/争取晋位/);
  assert.equal(run(`applyPatch({'protagonist.rank':'皇后'});
    state=normalizeState(JSON.parse(JSON.stringify(state)));rankTitleOf(state.protagonist.rank)`),'皇后');
});
