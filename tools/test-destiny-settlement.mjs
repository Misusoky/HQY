import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const files=['content','rules','storage','model','ui','fan-chapter-data','fan-story','destiny-scenes','game','fan-scroll-ui'];
const src=files.map(f=>[f,readFileSync('js/'+f+'.js','utf8')]);
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(route='fan',stage=1,ordinary=false) {
 const node={innerHTML:'',style:{},classList:{add(){},remove(){},contains(){return false},toggle(){}},focus(){},remove(){},replaceChildren(...children){this.children=children}};
 const nodes=new Map(), store=new Map(), sent=[], out=[];
 const get=k=>{if(!nodes.has(k))nodes.set(k,{...node});return nodes.get(k)};
 const ctx=vm.createContext({console,URL,crypto,window:{addEventListener(){}},document:{querySelector:get,querySelectorAll:()=>[],createElement:()=>({...node}),getElementById:get,addEventListener(){},documentElement:{dataset:{}}},location:new URL('https://dev.hongqiangyin-preview.pages.dev/'),navigator:{},
 localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},setTimeout,clearTimeout,AbortController,queueMicrotask,
 sent,out, fetch:async (url,opts)=>{
   assert.equal(url,'https://fixture.invalid/v1/chat/completions');
   sent.push(JSON.parse(opts.body).messages);
   const payload=out.shift();
   assert.ok(payload,'mock reply required');
   const value=typeof payload==='function'?await payload():payload;
   return {ok:true,status:200,headers:{get:()=> 'application/json'},text:async()=>JSON.stringify({choices:[{message:{content:JSON.stringify(value)}}]})};
 }});
 for(const [f,text] of src)vm.runInContext(text,ctx,{filename:'js/'+f+'.js'});
 const run=s=>vm.runInContext(s,ctx);
 run(`loadSettings=()=>({apiKey:'fixture-only',baseUrl:'https://fixture.invalid/v1',model:'fixture',stream:false});
  state=buildOpeningWorld({name:'董秋水',rank:'答应',attributes:{外貌:72,才华:72,体质:72,忌惮:90},constitutionBase:72,skills:{琴:62,棋:62,书:62,画:62,歌:62,舞:62}}).state;
  state.npcs={颜更衣:{rank:'更衣',name:'颜更衣',realName:'颜澄',arc:'a',profile:{traits:['温厚']}},贺才人:{rank:'才人',name:'贺才人',arc:'a'},
      方嫔:{rank:'嫔',name:'方嫔',arc:'a',profile:{traits:['清傲']}},罗贵妃:{rank:'贵妃',name:'罗贵妃',arc:'a'},陈皇后:{rank:'皇后',name:'陈皇后',arc:'a'}};
  state.relationships={皇帝:{type:'宠爱',value:90},颜更衣:{type:'好感',value:32},贺才人:{type:'好感',value:29},方嫔:{type:'好感',value:55},罗贵妃:{type:'仇恨',value:20}};
  state.emperor={intimacy:70};state.world.emperor.persona='';state.world.emperor.traits='冷面端方';
  state.protagonist.rank='妃';state.protagonist.attributes.忌惮=90;
  state.factions=[{name:'方氏一系',leader:'方嫔',attitude:'盟友',members:[],defunct:false}];
  state.npcs.罗贵妃.lifeArc={office:'六宫当值'};
  state.chronicle=[];state.plots=[];state.pending=[];startMainLine('${route}',true);state.mainLine.stage=${stage};mainLineSync();
  const actualBubble=Game.bubble.bind(Game), actualOptions=Game.renderSceneOpts.bind(Game);Game.renderActChip=()=>{};
  UI.syncGlobalBar=UI.updateStatusbar=UI.flashDeltas=UI.renderTurnCard=()=>{};Game.setChatBg=Game.bubble=Game.renderSceneOpts=Game.chatBusy=()=>{};
  Game.handleCallErr=e=>console.error(e); schedulePalaceNotices=()=>{}; toast=(...x)=>{if(/Error|失败|not defined|is not a function/.test(x[0]))console.log("toast",...x)};
  Game.recordNpcRumor=()=>false;
  const popup=document.getElementById('fanScrollDialog');
  popup.addEventListener=(_type,fn)=>{popup.onClose=fn};
  UI.markHtml=x=>x;UI.openNativePopup=d=>{d.open=true};
  UI.closeNativePopup=d=>{d.open=false;const fn=d.onClose;d.onClose=null;fn?.()};
  let opening;
  const send=Game.requestScene.bind(Game);
  Game.requestScene=(...args)=>{if(args[1]==='（绘卷开场）')opening=args;else send(...args)};
  function sendOpening(){const args=opening;opening=null;send(...args)}

  var chapter;
  function openChapter(k=state.mainLine.stage){
    phase='FOCUS_SELECT';document.querySelector('#chatOpts').innerHTML='';
    FanScrollUI.open();FanScrollUI.showProgress();FanScrollUI.pickPage(k);
    chapter=sceneCtx?.destiny;
    if(!chapter)return false;
    return true;
  }
  function reload(){persistCurrent();restoreSave(loadCurrent());sceneCtx=null;phase='FOCUS_SELECT'}
  `);
 // 旧五章与续章的台词核验在和亲档保留。
 if(route==="fan"&&!ordinary)run("state.openingRoute={id:'heqin',unifiedDestiny:true}");
 function report(step,who,text,opts={}){
  const {answer='',playerQuote='',type='say',quote=text,report=true,extra=[]}=opts;
  return {narrative:'',scene:{state:'ongoing',who,parts:[{type,who,text},...extra]},...(report?{chapterBeat:{step,who,quote,answer,playerQuote}}:{})};
 }
 async function reply(payload,player){
   out.push(payload);
   if(player!==undefined)run('Game.sceneRound('+JSON.stringify(player)+')');
   else run("sendOpening()");
   await tick();assert.equal(out.length,0);assert.equal(run('phase'),run("chapter.c.done||document.querySelector('#chatOpts').innerHTML.includes('Game.sceneDone()')")?'RESOLVING':'EVENT_CHOICE');
 }
 async function end(payload={narrative:'',scene:{state:'resolve',parts:[]}}){
   if(!run('sceneCtx'))return;
   const n=sent.length;run('Game.sceneEnd()');assert.equal(sent.length,n);await tick();assert.equal(out.length,0);assert.ok(["RESOLVING","TURN_END"].includes(run("phase")),run("phase"));
 }
 return {run,reply,end,report,sent,out};
}
const scripts={
 fan:[
  [['颜更衣','昨儿人家把我的座签翻了。我怕连进殿说话的份都没了。'],['陈皇后','把颜氏的座签翻回来，往后照这一席坐。']],
  [['方嫔','此荐一准，替我们传话的旧人都要撤。我能具名担责。'],['罗贵妃','我荐自己宫里的人，是想管上殿前当值。'],['皇帝','撤了这道荐帖，原来的女官留下当差。']],
  [['方嫔','清点一差算我一份，旧交若问，准她们来找我。'],['陈皇后','董氏具名，方氏清点。从今往后，按这个分工。']],
  [['陈皇后','钥匙还没交定。核查若有差错，须有一人共同署名。'],['皇帝','把钥匙交给董氏，方氏与她共同署名。']],
  [['陈皇后','谁来荐人、出了错找谁，今日都得写清。'],['皇帝','此后六宫荐人，由董氏裁定，失职也先问她。','六宫用人由我裁定，错了先问我。','own']]
 ],
 tong:[
  [['颜更衣','陛下在廊下喝茶，我就在外头候着。'],['皇帝','方才你说爱淡茶。朕叫人换了清一些的。','我素来喜欢淡茶。']],
  [['方嫔','方才那张请帖原是御前留你的，现下已教人撤了。'],['皇帝','请帖撤下。人前仍只照旧例请安。']],
  [['皇帝','那张请帖是朕撤下的。朕等了半日，尚不知你肯不肯来。'],['皇帝','朕原怕旁人议论，没问过你要不要这份庇护。','陛下不该替我推掉那张请帖。']],
  [['皇帝','朕方才又想叫内侍替你推辞，这便犯了你上次说的界限。'],['皇帝','这道口谕已经收回。来与不来，悉听你的意思。']],
  [['皇帝','朕在门外，今夜可愿见朕？若许相见，朕还想问你我能不能继续。'],['皇帝','以后若须避嫌，朕先与你说明白，往来由你定。','愿意见，也愿继续这段情分。','willing']]
 ],
 an:[
  [['颜更衣','从前有人被搜屋，连门都由旁人看。这儿的钥匙也没定谁管。'],['颜更衣','那就由你收好钥匙，进出先留名，我亲眼见了。','钥匙我收，往后进出先留名。']],
  [['方嫔','只听说你改了门禁，我误当你以后也不肯见我了。'],['方嫔','我去同经手的人说清，收回你有意不见我那句话。']],
  [['陈皇后','这节礼缺了人，原要作罢。你的琴能接这一段吗？'],['陈皇后','你续的这段合礼，序乐照此继续。','（依礼弹奏）我愿替她把序乐弹完。']],
  [['罗贵妃','你改了门禁，我请限你夜里随意出入。'],['陈皇后','有名册为证，夜禁撤了，只守原来的规矩。','这册上进出都有名，请依旧例。']],
  [['陈皇后','这回封殿清点，恐怕你身边经手的人也要换。'],['方嫔','那夜出入的名册我亲眼看过，可以为你作证。'],['皇帝','原宫照住，旧人照差，出入也恢复定例。','我愿每月交名册核验，原宫照旧。']]
 ]
};
function ready(f,route,k){
 if(route==='fan'&&k===5)f.run("state.palaceOffice={name:'份例核查',suspended:false}");
 if(route==='an'&&k===4)f.run("state.relationships.方嫔.value=55");
}
for(const [route,pages] of Object.entries(scripts)){
 test(route+' 正常回包顺序开完五章，逐章核查请求、读档及任务账',async()=>{
  const f=fixture(route), initial=f.run('state.turn');
  for(const [idx,beats] of pages.entries()){
   const k=idx+1;
   ready(f,route,k);
   assert.equal(f.run('openChapter()'),true,route+k);
   for(const [index,[who,line,p,answer]] of beats.entries()){
    const extra=route==='fan'&&k===1&&index===1?[{type:'narr',text:'值事宫人把座签翻回原处。'}]:[];
    const a=f.report(index+1,who,line,{answer,playerQuote:p,extra,report:false});
    const choice=route==='fan'&&k===4&&index===1?'我愿领核查的钥匙。':p;
    await f.reply(a,index===0?undefined:choice||'请把眼下的事说清楚。');
    assert.equal(f.run('chapter.c.proof.length'),index+1,JSON.stringify([route,k,index,f.run('sceneCtx.lines')]));
    assert.match(f.sent.at(-1).at(-1).content,new RegExp('第 '+k+' 章'));
    assert.match(f.sent.at(-1)[0].content,/本场信息/);
   }
   assert.equal(f.run('state.mainLine.stage'),k+1);
   assert.equal(f.run('state.turn'),initial);
   if(k===2){
    f.run('reload()');
    assert.equal(f.run('state.mainLine.destinyBook.chapters[2].proof.length'),beats.length);
    assert.equal(f.run('state.mainLine.stage'),3);
   }
   await f.end();
   assert.equal(f.run('state.mainLine.destinyBook.chapters['+k+'].done'),true);
   assert.equal(f.run('state.mainLine.stage'),k+1);
   assert.equal(f.run('state.mainLine.finished'),false);
   assert.equal(f.run('mainLinePlot().stage'),'进行中');
   assert.equal(f.run('state.turn'),initial);
   assert.equal(f.run('DestinyScenes.finish(state,chapter)'),false);
   f.run('reload()');
   assert.equal(f.run('DestinyScenes.view(state,'+k+').completed'),true);
  }
 });
}

test('翻手第四章，拒绝或有条件接任时，即使回包授钥匙也不落账',async()=>{
 for(const choice of ['钥匙我不接。','若先交还我一人核查，我才愿接这差事。']){
  const f=fixture('fan',4);
  assert.equal(f.run('openChapter()'),true);
  await f.reply(f.report(1,'陈皇后','核查的钥匙还在这里。'));
  await f.reply(f.report(2,'皇帝','核查的钥匙交给你。'),choice);
  await f.end();
  assert.equal(f.run('state.mainLine.stage'),4);
  assert.equal(f.run('!!state.palaceOffice'),false);
 }
});
test('翻手第五章，分工取玩家确定的选择，缺盟友可以改选后重结',async()=>{
 const f=fixture('fan',5);ready(f,'fan',5);
 f.run('state.factions=[];openChapter()');
 await f.reply(f.report(1,'陈皇后','荐人出了错，往后要找谁？'));
 await f.reply(f.report(2,'皇帝','由你这一系分担，各领一项。',{answer:'share'}),'由盟友分担。');
 await f.end();
 assert.equal(f.run('state.mainLine.finished'),false);
 f.run('reload();openChapter()');
 await f.reply(f.report(2,'皇帝','日常用人往后由御前裁定。',{answer:'own'}),'我不掌日常用人，请御前裁定。');
 await f.end();
 assert.equal(f.run('state.mainLine.stage'),6);
 assert.equal(f.run('state.mainLine.finished'),false);
 assert.equal(f.run('state.palaceOffice.staffing'),'御前裁定');
});
test('白首第五章，许进门、委婉拒绝、截取引文和后来撤回都无法当成应允',async()=>{
 for(const choice of ['我只许你进来避雨。','我愿不愿同你再续旧情，难道由你决定？','各自安好。','我从没说过我愿意继续这段关系。','我愿意继续这段关系。']){
   const f=fixture('tong',5);f.run('openChapter()');
   await f.reply(f.report(1,'皇帝','今夜可愿见朕？'));
   await f.reply(f.report(2,'皇帝',choice==='我愿意继续这段关系。'?'朕听见了。':'往后避嫌，朕会先问你。',{answer:'willing',playerQuote:'我愿意继续这段关系'}),choice);
   if(choice==='我愿意继续这段关系。'){
     f.run('reload();openChapter()');
     await f.reply(f.report(2,'皇帝','朕听明白了，这就离开。',{report:false}),'我收回方才的话。以后别来了。');
   }
   await f.end();
   assert.equal(f.run('state.mainLine.finished'),false);
 }
});
test('岁安第三章，拒绝献技、仪节取消均不得过关',async()=>{
 const f=fixture('an',3);f.run('openChapter()');
 await f.reply(f.report(1,'陈皇后','这节礼缺了人，可愿接这一段？'));
 await f.reply(f.report(2,'陈皇后','那这一节礼取消。'),'我不弹琴。');
 await f.end();
 assert.equal(f.run('state.mainLine.stage'),3);
});
test('翻手第一章，显示晋位后的称呼，收场新回包不能补演，从续聊实际动作补认',async()=>{
 const f=fixture();
 f.run("state.npcs.颜更衣.rank='才人';state.npcs.颜更衣.lifeArc={rankChanged:true};openChapter()");
 const display=f.run('npcLifeName(chapter.cast.low,state)');
 await f.reply(f.report(1,display,'她们翻了我的座签。',{report:false}));
 await f.reply(f.report(2,'陈皇后','把颜氏的座签翻回来。',{report:false}),'请留她的座。');
 await f.end({narrative:'值事人把座签翻回原处。',scene:{state:'resolve',parts:[{type:'narr',text:'值事人把座签翻回原处。'}]}});
 assert.equal(f.run('state.mainLine.stage'),1);
 f.run('reload();openChapter()');
 await f.reply({narrative:'',scene:{state:'ongoing',who:'陈皇后',parts:[{type:'narr',text:'值事人把座签翻回原处。'}]}},'我等等看。');
 await f.end();
 assert.equal(f.run('state.mainLine.stage'),2);
});
test('第一章的首次达标者保留，晋位倒戈后由合格者接手，死者不能再发话',async()=>{
 const f=fixture('fan');
 f.run(`state.relationships.贺才人.value=39;
   state.npcs.颜更衣.rank='嫔';
   state.relationships.颜更衣={type:'仇恨',value:55};reload();openChapter()`);
 assert.equal(f.run('state.mainLine.destinyBook.contacts.low'),'颜更衣');
 assert.equal(f.run('chapter.cast.low'),'贺才人');
 await f.reply(f.report(1,'颜更衣','我和你已经两清，席位不劳费心。'));
 assert.equal(f.run('chapter.c.proof.length'),0);
 assert.match(f.sent.at(-1).at(-1).content,/已与主控交恶/);
 f.run("state.npcs.颜更衣.dead=true;reload();openChapter()");
 await f.reply(f.report(1,'贺才人','昨日宫人挪了我的座签。'),'你亲眼见到什么？');
 assert.equal(f.run('chapter.c.proof.length'),1);
 assert.doesNotMatch(f.sent.at(-1).at(-1).content,/"id":"颜更衣"/);
});
test('翻手第二章优先取实际施压的领袖，已撤荐帖接演后果',async()=>{
 const f=fixture('fan',2);
 f.run(`state.relationships.罗贵妃={type:'好感',value:2};
   state.factions.push({leader:'罗贵妃',name:'罗氏一系',attitude:'敌对',members:[]});
   state.mainLine.stage=1;DestinyScenes.rememberOutside(state,[{who:'npc',name:'皇帝',text:'朕已撤这道荐帖。'}]);state.mainLine.stage=2;openChapter()`);
 assert.equal(f.run('chapter.cast.opponent'),'罗贵妃');
 assert.match(f.run('chapter.opening'),/旧事已有明确结果/);
 await f.reply(f.report(1,'方嫔','荐帖撤下，旧人如今已经领了差。'));
 assert.match(f.sent.at(-1).at(-1).content,/不要再撤一次/);
 await f.reply(f.report(2,'罗贵妃','往后这件差事出了错，总得问经手的人。'),'请你先说谁能调整当值。');
 await f.reply(f.report(3,'皇帝','荐帖已经撤了，原经手人照旧当差。'),'旧人该留的就留。');
 await f.end();
 assert.equal(f.run('state.mainLine.stage'),3);
 assert.match(f.run('state.mainLine.destinyBook.chapters[2].facts.recommendation.text'),/荐帖已经撤了/);
});
test('岁安第四章撤限和缩限进入不同的第五章开场，退场者旧仇不锁章',async()=>{
 for(const [verdict,mode,opening] of [
  ['有名册为证，夜禁撤了，往后照旧。','lifted',/限制已经撤去/],
  ['改为只限夜里出入，白日仍依定例。','narrowed',/缩窄的处置仍记在册上/]
 ]){
  const f=fixture('an',4);f.run('openChapter()');
  await f.reply(f.report(1,'罗贵妃','请限制她夜里出入。'));
  await f.reply(f.report(2,'陈皇后',verdict),'我有原来的出入名册，请明示。');
  await f.end();assert.equal(f.run('chapter.c.facts.mode'),mode);
  f.run("state.npcs.罗贵妃.status='冷宫';state.relationships.罗贵妃.value=60;reload();openChapter()");
  assert.match(f.run('chapter.opening'),opening);
  assert.equal(f.run('mainLinePlot().title'),'长乐岁安·岁岁无惊');
  assert.match(f.run('UI.sheetDestiny()'),/定下住处、出入与差事的去向/);
 }
});
test('白首帝设否定掌控不误判，旧关目在日常结算不跳章，和亲绘卷入口保留',()=>{
 const f=fixture('tong');
 f.run("state.world.emperor.persona='温厚端方，厌恶掌控他人';state.mainLine.beats.remembered=2;reload();mainLineAfterSettle()");
 assert.equal(f.run('state.mainLine.stage'),1);
 assert.equal(f.run('openChapter()&&chapter.romance'),'distance');
 for(const route of ['fan','tong','an']){
   const h=fixture(route);
   h.run("state=buildHeqinOpening();startMainLine("+JSON.stringify(route)+",true);phase='FOCUS_SELECT';FanScrollUI.open();FanScrollUI.showProgress();FanScrollUI.pickPage(1)");
   assert.match(h.run("document.getElementById('fanScrollBody').innerHTML"),/共 10 章/);
   assert.doesNotMatch(h.run("document.getElementById('fanScrollBody').innerHTML"),/暂未开放/);
   assert.equal(h.run('sceneCtx'),null);
 }
});
test('读档取消在途回包，新档不收旧档的结章证据',async()=>{
 const f=fixture();
 f.run('openChapter()');
 await f.reply(f.report(1,'颜更衣','昨日收走了我的座签。'));
 let deliver;
 f.out.push(()=>new Promise(resolve=>{deliver=resolve}));
 f.run("Game.sceneRound('请给她留座。')");
 await tick();
 f.run("reload();state.protagonist.name='另一合成档';openChapter()");
 deliver(f.report(2,'陈皇后','把颜氏的座签翻回来。',{extra:[{type:'narr',text:'值事宫人把座签翻回原处。'}]}));
 await tick();
 assert.equal(f.run('state.protagonist.name'),'另一合成档');
 assert.equal(f.run('chapter.c.proof.length'),1);
 assert.equal(f.run('state.mainLine.stage'),1);
});
test('已有核查权首次演第四章暂收，拒领续读不重扣，明确接任才恢复',async()=>{
 const f=fixture('fan',4);
 f.run("state.palaceOffice={name:'份例核查',staffing:'自行裁定',suspended:false};openChapter()");
 assert.equal(f.run('auditAuthority()'),'');
 await f.reply(f.report(1,'陈皇后','核查的钥匙暂扣，须有人具名。'));
 await f.reply(f.report(2,'皇帝','核查的钥匙交给你。'),'钥匙我不接。');
 await f.end();
 f.run('reload();openChapter()');
 assert.equal(f.run('auditAuthority()'),'');
 assert.equal(f.run("state.chronicle.filter(c=>c.text.includes('核查钥匙暂收')).length"),1);
 await f.reply(f.report(2,'皇帝','核查的钥匙交给你。'),'我愿领核查的钥匙。');
 await f.end();
 assert.equal(f.run('auditAuthority()'),'自行裁定');
});

test('留席：回包让求助者打转时，上首出面定席并实际换签，不替玩家承诺',async()=>{
 const f=fixture('fan',1);
 f.run('openChapter()');
 await f.reply(f.report(1,'颜更衣','座签被挪到柱子后头了。我可不敢先坐。'));
 await f.reply(f.report(1,'颜更衣','我不愿出头，你替我听着。'),'嫔妾在旁听着。');
 assert.match(f.sent.at(-1).at(-1).content,/【本轮交棒】下一项待核 2，由 陈皇后/);
 assert.match(f.sent.at(-1).at(-1).content,/嫔妾在旁听着/);
 assert.equal(f.run('chapter.c.proof.length'),2);
 assert.equal(f.run('chapter.c.proof[1].who'),'陈皇后');
 assert.match(f.run('chapter.c.proof[1].evidence[0].text'),/座签摆回了原处/);
 assert.equal(f.run("sceneCtx.lines.filter(x=>x.who==='me').length"),1);
 assert.equal(f.run('state.mainLine.stage'),2);
 await f.end();assert.equal(f.run('state.mainLine.stage'),2);
});

test('留席不替明确告退的人定案；普通聊天发言头像不改互动目标',async()=>{
 const f=fixture('fan',1);f.run('openChapter()');
 await f.reply(f.report(1,'颜更衣','我的座签不在原处了。'));
 await f.reply(f.report(1,'颜更衣','你倒说说这是怎么回事。'),'嫔妾告退，不等了。');
 assert.equal(f.run('chapter.c.proof.length'),1);
 f.run(`Game.bubbleNode=()=>({});document.querySelector('#chatBody').appendChild=()=>{};
   document.querySelector('#chatAva').dataset={};sceneCtx={who:'颜更衣',investigation:true};
   actualBubble('npc','颜更衣','好。');actualBubble('npc','陈皇后','这席照原座。');
   actualBubble('narr','','内侍去了。');actualBubble('npc','颜更衣','',[{act:'她抬眼。'}]);`);
 assert.equal(f.run("document.querySelector('#chatAva').dataset.speaker"),'陈皇后');
 assert.equal(f.run('sceneCtx.who'),'颜更衣');
});

test('白首也按已演关目换人，不能让引见人一直说；就地接话不重试',async()=>{
  const f=fixture('tong',1);assert.equal(f.run('openChapter()'),true);
  await f.reply(f.report(1,'颜更衣','陛下在廊下喝茶，我就在外头候着。'));
  const n=f.sent.length;
  await f.reply(f.report(1,'颜更衣','我仍在廊下候着，陛下在喝茶。'),'我素来喜欢淡茶。');
  assert.equal(f.sent.length,n+1);
  assert.equal(f.run('chapter.c.proof.length'),2);
  assert.equal(f.run('chapter.c.proof[1].who'),'皇帝');
  assert.equal(f.run('state.mainLine.stage'),2);
});

test('绘卷先交代目标，当场引导，核验成立后收起输入框并可不调用模型收章',async()=>{
 const f=fixture('fan',1);
 f.run("phase='FOCUS_SELECT';FanScrollUI.open();FanScrollUI.showProgress()");
 const directory=f.run("document.getElementById('fanScrollBody').innerHTML");
 assert.match(directory,/开始本章/);
 assert.match(directory,/替被撤席的人争取实际的位置/);
 assert.doesNotMatch(directory,/本章要事：处理荐帖/);
 assert.equal(f.run('openChapter()'),true);
 f.run('actualOptions([])');
 assert.match(f.run("$('#chatOpts').innerHTML"),/先听她说清座次/);
 await f.reply(f.report(1,'颜更衣','昨儿人家把我的座签翻了。我怕连进殿说话的份都没了。'));
 f.run('actualOptions([])');
 assert.match(f.run("$('#chatOpts').innerHTML"),/在旁听上首定夺/);
 await f.reply(f.report(2,'陈皇后','把颜氏的座签翻回来，往后照这一席坐。',{extra:[{type:'narr',text:'值事宫人把座签翻回原处。'}]}),'请上首定夺。');
 assert.match(f.run("$('#chatOpts').innerHTML"),/继续/);
 assert.doesNotMatch(f.run("$('#chatOpts').innerHTML"),/<textarea/);
 assert.equal(f.run('state.mainLine.stage'),2);
 const calls=f.sent.length;
 const turn=f.run('state.turn');
 f.run('Game.finishDestinyScene();Game.finishDestinyScene()');
 assert.equal(f.sent.length,calls);
 assert.equal(f.run('state.mainLine.stage'),2);
 assert.equal(f.run('state.turn'),turn);
 assert.equal(f.run('chapter.c.done'),true);
});

test('留席：复现截图，明确已坐定且依言落座，旧档续开直接显示收束',async()=>{
 const f=fixture('fan',1);
 f.run("state.npcs.何常在={...state.npcs.颜更衣,name:'何常在',realName:'何元君',rank:'常在'};delete state.npcs.颜更衣;state.relationships.何常在={type:'好感',value:32};delete state.relationships.颜更衣;openChapter()");
 await f.reply(f.report(1,'何常在','我这席被挪到柱后了。'));
 await f.reply(f.report(2,'陈皇后','何常在既坐定了，这席便照此例。李采女，席散后把各宫排次誊一份送到本宫案上。',{
  report:false,extra:[{type:'narr',text:'何常在依言落座，向皇后欠身。'}]}),'嫔妾只在旁听上首定夺。');
 // 旧版已显示结果，尚未手动点击收束。
 f.run('state.mainLine.stage=1;delete chapter.c.done;delete chapter.c.memory;reload();openChapter();actualOptions([])');
 assert.match(f.run("$('#chatOpts').innerHTML"),/收束本章/);
 const calls=f.sent.length;
 f.run('Game.finishDestinyScene()');
 assert.equal(f.sent.length,calls);
 assert.equal(f.run('state.mainLine.stage'),2);
 assert.match(f.run('chapter.c.facts.action.text'),/何常在依言落座/);
});
test('留席：仅有意向、坐了别人、上首未定和定后撤回都不算完成',()=>{
 const scenarios=[
  ['颜更衣尚未落座，只往椅旁站了站。','颜更衣在此席留至本宫右手第三位。'],
  ['方嫔依言落座，向皇后欠身。','颜更衣在此席留至本宫右手第三位。'],
  ['颜更衣依言落座，向皇后欠身。','若今后有余座，颜更衣在此席留至本宫右手第三位。'],
  ['颜更衣依言落座，向皇后欠身。','颜更衣在此席留至本宫右手第三位。','这处席位作罢，此席另议。']
 ];
 for(const [narr,line,cancel] of scenarios){
  const f=fixture('fan',1);
  f.run('openChapter()');
  const rows=[{who:'npc',name:'颜更衣',text:'我这席被挪到柱后了。'},
    {who:'npc',name:'陈皇后',text:line},{who:'narr',text:narr},
    ...(cancel?[{who:'npc',name:'陈皇后',text:cancel}]:[])];
  assert.equal(f.run('DestinyScenes.review(state,chapter,'+JSON.stringify(rows)+').length'),1,JSON.stringify(rows));
 }
});

test('换档前后，第一章场上知情者、玩家原话与实做均保留，御前不能让退场人回来作证',async()=>{
 const f=fixture('fan');
 f.run('openChapter()');
 await f.reply(f.report(1,'颜更衣','我的座签被人挪了。'));
 await f.reply(f.report(2,'陈皇后','给她换一席。',{extra:[{type:'narr',text:'宫人换上一张座签。'}]}),'请留她在东首。');
 f.run('reload();openChapter()');
 assert.equal(f.run('chapter.k'),2);
 const m=f.run('state.mainLine.destinyBook.chapters[1].memory');
 assert.equal(m.choice,'请留她在东首。');
 assert.equal(m.known.颜更衣.say,'我的座签被人挪了。');
 assert.equal(m.known.陈皇后.say,'给她换一席。');
 assert.equal(m.known.方嫔,undefined);
 assert.match(f.run('chapter.opening'),/换上一张座签/);
 const allowed=()=>f.run("(()=>{const p={scene:{parts:[{type:'say',who:'颜更衣',text:'我认得那人。'}]}};DestinyScenes.limitPayload(p,chapter);return p.scene.speakers.includes('颜更衣')})()");
 assert.ok(allowed());f.run('state.npcs.颜更衣.dead=true');assert.ok(!allowed());
});

test('三途后五章遇空回包，逐章由在场人给出可核实的行动，完成后读档不重结',async()=>{
 for(const route of ['fan','tong','an']){
   const f=fixture(route,6);
   for(let k=6;k<=10;k++){
     assert.ok(f.run('openChapter()'));
     const blank={narrative:'',scene:{state:'ongoing',parts:[]}};
     await f.reply(blank);
     assert.equal(f.run('chapter.c.proof.length'),1,route+k+' '+f.run('JSON.stringify(sceneCtx.lines)'));
     await f.reply(blank,'（旁观）');
     assert.equal(f.run('chapter.c.done'),true,route+k+' '+f.run('JSON.stringify(sceneCtx.lines)'));
     assert.ok(f.run('chapter.c.memory.action'));
     f.run('reload()');
     assert.equal(f.run('state.mainLine.stage'),Math.min(k+1,10));
     assert.equal(f.run('state.mainLine.finished'),k===10);
     assert.equal(f.run('DestinyScenes.finish(state,chapter)'),false);
   }
 }
});

test('原场景仍在，取消请求后到达的旧回包也不能改对白或结算',async()=>{
 const f=fixture('fan');
 f.run('openChapter()');
 await f.reply(f.report(1,'颜更衣','我的座签叫人撤了。'));
 let respond;
 f.out.push(()=>new Promise(resolve=>{respond=resolve}));
 f.run("Game.sceneRound('我想请她坐下。')");
 await tick();
 assert.equal(f.run("loadCurrent().state.mainLine.destinyBook.chapters[1].lines.at(-1).text"),'我想请她坐下。');
 f.run('cancelInFlight()');
 respond(f.report(2,'陈皇后','照原座次留席。',{extra:[{type:'narr',text:'座签摆回了原处。'}]}));
 await tick();
 assert.equal(f.run('chapter.c.lines.at(-1).who'),'me');
 assert.equal(f.run('state.mainLine.stage'),1);
});

for(const change of ['stable','dead','hostile','demoted']){
 test('执柄之途 · 目录进场与逐章重载 '+change,async()=>{
   const f=fixture('fan',1,true),r=f.run;
   r('state.world.factionLeaders=[];state.factions[0].player=true;state.relationships.方嫔.value=95;reload()');
   for(let k=1;k<=10;k++){
     assert.ok(r('openChapter()'),k+' '+r('JSON.stringify(mlStageCheck(state,state.mainLine).reqs)'));
     if(k===6){
       if(change==='dead')r('state.npcs.方嫔.dead=true');
       if(change==='hostile')r("state.relationships.方嫔={type:'仇恨',value:80}");
       if(change==='demoted')r("state.npcs.方嫔.rank='更衣'");
       r('reload();openChapter()');
       if(change==='dead')assert.ok(!r('chapter.cast.high'));
     }
     await f.reply({narrative:'',scene:{state:'ongoing',parts:[{type:'say',who:'路人',text:'全数定罪'}]},statePatch:{protagonist:{rank:'皇后'}}});
     assert.equal(r('state.protagonist.rank'),'妃');
     assert.ok(!r('chapter.c.done'));
     const ids=r('DestinyScenes.guide(state,chapter).options.map(a=>a.id)');
     const id=['press','book','join','yield','bond','check','verify','send','bear',change==='stable'?'sole':'alone'][k-1];
     assert.ok(ids.includes(id),change+k+' '+ids);
     r('Game.finishDestinyScene('+JSON.stringify(id)+')');
     assert.equal(r('chapter.c.done'),true);
     if(k===6)assert.equal(r('chapter.c.facts.witness'),change==='stable');
     const n=r('state.chronicle.length');
     r("Game.finishDestinyScene('press');reload()");
     assert.equal(r('state.chronicle.length'),n);
     assert.equal(r('state.mainLine.stage'),Math.min(k+1,10));
   }
   assert.ok(r('state.mainLine.finished'));
 });
}

test('翻案只随原卷，重载保留证据与旬限，裁决只扣一次',async()=>{
 const f=fixture('fan',4,true),r=f.run;
 r(`state.schemes=[{id:'old',who:'罗贵妃',method:'duty',stage:'布子',severity:1,clues:[]}];
 openResponse(state.schemes[0]);collectLayoutEvidence(state,pendingResponse(),0);
 state.schemes.push({id:'other',done:true,method:'seat',response:{kind:'seat'},result:'win',resolvedTurn:state.turn});
 openChapter()`);
 assert.equal(r('chapter.c.caseId'),'old');
 assert.equal(r('DestinyScenes.guide(state,chapter).options.length'),0);
 const before=r('JSON.stringify([pendingResponse().firedTurn,pendingResponse().response.checked,state.energy])');
 r('reload();openChapter()');
 assert.equal(r('JSON.stringify([pendingResponse().firedTurn,pendingResponse().response.checked,state.energy])'),before);
 r('resolveResponse(pendingResponse());reload();openChapter()');
 const stats=r('JSON.stringify([state.protagonist.attributes,state.schemes[0].receipt])');
 r("Game.finishDestinyScene('receipt');reload()");
 assert.equal(r('state.mainLine.stage'),5);
 assert.equal(r('JSON.stringify([state.protagonist.attributes,state.schemes[0].receipt])'),stats);
 assert.equal(r('state.schemes.length'),2);
});
test('旧档仅续未完章，退场后重算出场人，伪造裁决不能过章',async()=>{
 const f=fixture('fan',6,true),r=f.run;
 r(`state.mainLine.destinyBook.chapters={3:{done:true,facts:{assignment:{who:'方嫔'}}},5:{done:true,ending:'保留旧文'}};
 reload();openChapter();
 chapter.c.inquiry={key:DestinyScenes.inquiry(state,chapter).key,first:0,second:2};
 state.npcs.方嫔.dead=true`);
 assert.equal(r('DestinyScenes.inquiry(state,chapter).done'),false);
 assert.doesNotMatch(r('JSON.stringify(DestinyScenes.inquiry(state,chapter).items)'),/方嫔/);
 await f.reply({...f.report(1,'方嫔','本宫亲自交代'),statePatch:{silver:1000}});
 assert.ok(!r("chapter.c.lines.some(x=>x.name==='方嫔')"));
 assert.equal(r('state.mainLine.destinyBook.chapters[5].ending'),'保留旧文');
 assert.equal(r('DestinyScenes.decide(state,chapter,"sole")'),false);
});
test('绘卷发难转宫务，败诉后仍可凭新条件接印，不重扣',()=>{
 const f=fixture('fan',4,true),r=f.run;
 r(`state.turn=40;state.schemeMeta={lastSpawn:-99};state.plotMeta.graceTurn=0;
 state.relationships.罗贵妃.value=-90;state.npcs.罗贵妃.fear=100;
 state.mainLine.destinyBook.chapters[1]={done:true,roles:{enemy:'罗贵妃'},beganTurn:35};
 openChapter()`);
 assert.equal(r("pendingResponse()?.response.kind"),'duty',r('JSON.stringify(schemeHosts(state))'));
 r(`const originalRoll=layoutRoll;
 layoutRoll=()=>({roll:0,won:true});
 resolveResponse(pendingResponse());layoutRoll=originalRoll;reload();openChapter();
 Game.finishDestinyScene('receipt');reload();openChapter()`);
 assert.equal(r('chapter.k'),5);
 assert.equal(r('state.mainLine.destinyBook.chapters[4].facts.lost'),true);
 assert.equal(r('state.schemes.length'),1);
 assert.ok(!r("DestinyScenes.guide(state,chapter).options.some(x=>x.id==='own')"));
 r("Game.finishDestinyScene('bond')");
 assert.equal(r('auditAuthority()'),'御前裁定');
});
test('旧敌退场不继承私证，无核查权可归权或留待再议',()=>{
 const f=fixture('fan',7,true),r=f.run;
 r('openChapter();state.npcs.罗贵妃.dead=true;reload();openChapter()');
 assert.equal(r("DestinyScenes.guide(state,chapter).options.some(x=>x.id==='deal')"),false);
 r("Game.finishDestinyScene('verify');reload();openChapter()");
 const before=r('state.protagonist.attributes.忌惮');
 r("Game.finishDestinyScene('stop');reload();openChapter()");
 assert.ok(r('state.protagonist.attributes.忌惮')<before);
 r("Game.finishDestinyScene('pass');reload();openChapter();Game.finishDestinyScene('later');reload()");
 assert.equal(r('state.mainLine.finished'),false);
 r("openChapter();Game.finishDestinyScene('return');reload()");
 assert.equal(r('state.mainLine.finished'),true);
 assert.ok(!r('auditAuthority()'));
 assert.match(r('state.mainLine.cloudEnding'),/归权/);
});

function routedFixture(route,profile,settings={}){
 const f=fixture(route,1,true);
 f.run(readFileSync('js/trial.js','utf8'));
 f.run(`state.turn=45;
 const config=${JSON.stringify({apiKey:'',otherApiProfile:'',storyApiProfile:profile,...settings})};
 loadSettings=()=>config;
 const posts=[],failures=[];
 Game.handleCallErr=e=>failures.push(e.message);
 fetch=async(url,opts)=>{
   url=String(url);
   if(url.includes('/api/trial/status'))return {ok:true,json:async()=>({active:true,available:true,enabledInkTypes:['hui','songyan'],remaining:1898324,ink:1898})};
   const body=JSON.parse(opts.body);
   posts.push({url,body,auth:opts.headers.Authorization});
   if(url.endsWith('/settle'))return {ok:true,status:200};
   const data=out.shift();
   const result=typeof data==='function'?await data():data;
   if(result.wire)return {ok:true,status:200,headers:{get:()=> 'text/plain'},text:async()=>result.wire};
   return {ok:!result.error,status:result.error?429:200,headers:{get:()=> 'application/json'},
     text:async()=>JSON.stringify(result.error?{message:result.error}:{inkReceipt:'receipt-'+body.actionId,
     choices:[{message:{content:JSON.stringify(result)}}]})};
 };
 const settled=()=>posts.filter(p=>p.url.endsWith('/settle'));
 const chats=()=>posts.filter(p=>!p.url.endsWith('/settle'));
 `);
 return f;
}
for(const route of ['fan','tong','an'])for(const profile of ['@ink-songyan','@ink-hui','@ink','@current','saved']){
 test('绘卷目录、开场、旧档续聊按剧情分工 '+route+' '+profile,async()=>{
   const ink=profile.startsWith('@ink');
   const f=routedFixture(route,profile,{otherApiProfile:ink?'saved':'@ink-songyan',
     apiKey:profile==='@current'?'current-test':'',baseUrl:'https://current.invalid/v1',model:'current',
     apiProfiles:[{id:'saved',baseUrl:'https://saved.invalid/v1',apiKey:'saved-test',model:'saved'}]});
   const r=f.run;
   assert.ok(r('openChapter()'));
   const who=r('chapter.who');
   await f.reply(f.report(1,who,'我刚才看见有人进来了。'));
   r('reload();openChapter()');
   assert.equal(r('chats().length'),1);
   await f.reply(f.report(1,who,'我又问了一遍，是值房来送信的人。'),'方才是谁？');
   assert.equal(r('failures.join()'),'');
   assert.equal(r('chats().length'),2);
   if(ink){
     const type=profile==='@ink-songyan'?'songyan':'hui';
     assert.ok(r(`chats().every(p=>p.url==='https://dev.hongqiangyin-preview.pages.dev/api/trial/chat'&&!p.auth&&p.body.inkType==='${type}')`));
     assert.equal(r('settled().length'),2);
     assert.ok(r("chats().every(p=>settled().some(q=>q.body.actionId===p.body.actionId&&q.body.inkReceipt==='receipt-'+p.body.actionId))"));
   }else{
     const key=profile==='@current'?'current':'saved';
     assert.ok(r(`chats().every(p=>p.url==='https://${key}.invalid/v1/chat/completions'&&p.auth==='Bearer ${key}-test'&&!p.body.actionId&&!p.body.inkType)`));
     assert.equal(r('settled().length'),0);
   }
 });
}
test('绘卷旧档优先笔墨，失效的配置不得改用另一用途或主密钥',async()=>{
 const f=routedFixture('fan','');
 f.run("localStorage.setItem('hqy_dev_ink_on','1');openChapter()");
 await f.reply(f.report(1,'颜更衣','我还没进去。'));
 assert.equal(f.run('chats()[0].body.inkType'),'hui');
 for(const profile of ['deleted','@current']){
   const h=routedFixture('an',profile,{apiKey:profile==='deleted'?'not-for-use':'',otherApiProfile:'@ink-songyan'});
   h.run("localStorage.setItem('hqy_dev_ink_on','1');openChapter()");
   assert.equal(h.run('posts.length'),0);
   assert.equal(h.run('sceneCtx'),null);
   assert.match(h.run("document.getElementById('fanScrollLockedTitle').textContent"),/剧情对话接口不可用/);
   assert.match(h.run("document.getElementById('fanScrollLockedBody').children[0].textContent"),profile==='deleted'?/已删除/:/密钥/);
 }
});
test('绘卷笔墨仅采纳在场者有效回包，余额错误、空白、局部替演、切档不结算',async()=>{
 for(const route of ['fan','tong','an']){
   const f=routedFixture(route,'@ink-songyan'),r=f.run;
   r('openChapter()');
   await f.reply({error:'笔墨余额不足。'});
   assert.match(r('failures[0]'),/余额不足/);
   await f.reply({narrative:'',scene:{parts:[]}},'谁在门口？');
   await f.reply(f.report(1,'不在场的人','我亲自来过。'),'我再问了一声。');
   let release;
   f.out.push(()=>new Promise(resolve=>{release=resolve}));
   r("Game.sceneRound('你还在吗？')");
   await tick();
   r('reload()');
   release(f.report(1,'颜更衣','是我。'));
   await tick();
   assert.equal(r('settled().length'),0);
 }
});

test('绘卷请求被取消后不结算，改走已分配的个人接口不带笔墨回执',async()=>{
 const f=routedFixture('fan','@ink-songyan',{apiKey:'private-test',baseUrl:'https://private.invalid/v1'});
 const r=f.run;
 r('openChapter()');
 let release;
 f.out.push(()=>new Promise(resolve=>{release=resolve}));
 r('sendOpening()');await tick();
 r("cancelInFlight();config.storyApiProfile='@current'");
 release(f.report(1,'颜更衣','迟到的回复。'));await tick();
 assert.equal(r('settled().length'),0);
 r("phase='EVENT_CHOICE'");
 await f.reply(f.report(1,'颜更衣','请看手上的签。'),'你拿的什么？');
 assert.equal(r('chats()[1].url'),'https://private.invalid/v1/chat/completions');
 assert.equal(r('chats()[1].body.actionId'),undefined);
 assert.equal(r('settled().length'),0);
});

test('空席明确受损者、经手人及主持，拒收看签、反串和无据指认',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r('openChapter()');
 assert.match(r('chapter.opening'),/颜更衣.*引座宫人.*原座已撤.*陈皇后/);
 await f.reply(f.report(1,'颜更衣','娘娘，席签压着，是怕风掀了去么？'));
 await f.reply(f.report(1,'颜更衣','席签是尚仪局按册排的，妾身不过早来了几步，替娘娘看着，免得风大吹跑了。'),'你的席位怎么被撤了？是谁吩咐的？');
 assert.equal(r('settled().length'),0);
 assert.equal(r('chapter.c.lines.at(-1).who'),'me');
 assert.ok(r('chapter.retryReply'));
 assert.equal(r('chapter.c.lines[0].who'),'narr');
 assert.ok(!r("chapter.c.lines.some(l=>l.text.includes('怕风')||l.text.includes('替娘娘'))"));
 const prompt=r('chats().at(-1).body.messages.at(-1).content');
 assert.match(prompt,/颜更衣本人的席签/);
 assert.match(prompt,/陈皇后掌席次裁定/);
 assert.match(prompt,/均无实证/);
 for(const [who,text] of [['陈皇后','我的席签让人撤了。'],['陈皇后','宫人换上一张座签，引她坐到东首。'],['颜更衣','是罗贵妃吩咐的。'],['颜更衣','你已答应替我作保。']]){
   await f.reply(f.report(1,who,text),'再说清些。');
   assert.ok(!r('chapter.c.lines.some(l=>l.text==='+JSON.stringify(text)+')'));
 }
 assert.equal(r('settled().length'),0);
});
test('先存裁定，拦连点，行动成功后只展示、记账一次，重载能回看',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r("openChapter();Game.bubble=(...args)=>(globalThis.shown??=[]).push(args)");
 let release;
 f.out.push(()=>new Promise(resolve=>{release=resolve}));
 const end=r("Game.finishDestinyScene('judge')");
 await tick();
 r("Game.finishDestinyScene('move')");
 assert.equal(r('chats().length'),1);
 assert.equal(r('loadCurrent().state.mainLine.stage'),2);
 assert.equal(r('chapter.c.facts.seat'),'后排');
 assert.equal(r('globalThis.shown?.length||0'),0);
 assert.match(r('chats()[0].body.messages.at(-1).content'),/已定行动.*呈请上首裁定.*后排/);
 release({narrative:'',scene:{parts:[{type:'act',who:'陈皇后',text:'拿起签来看了看。'},{type:'say',who:'陈皇后',text:'前排若再添一案，岂不堵住了路？'}]},statePatch:{protagonist:{rank:'皇后'}}});
 await end;await tick();
 assert.equal(r('settled().length'),1);
 assert.equal(r('shown.filter(x=>x[0]==="sys").length'),1);
 assert.equal(r('state.protagonist.rank'),'妃');
 r('reload()');
 assert.match(r('state.mainLine.destinyBook.chapters[1].lines.map(l=>l.text).join("")'),/捧到陈皇后.*拿起签.*堵住.*添案/);
 assert.equal(r('chats().length'),1);
});
test('错位与失败的演出退回本地完整经过，不扣墨，原卷与选择保持不动',async()=>{
 for(const item of [{error:'不可用'},...['我已答应了。','我拒绝。','幕后是罗贵妃。','这是皇后授意的。'].map(text=>({scene:{parts:[{type:'narr',text:'经手人翻了一页。'},{type:'say',who:'颜更衣',text}]}}))]){
   const f=routedFixture('fan','@ink-hui'),r=f.run;
   r("state.mainLine.destinyBook.chapters[1]={done:true,roles:{low:'颜更衣'},facts:{seat:'后排',help:'颜更衣'}};state.mainLine.stage=2;openChapter()");
   f.out.push(item);
   await r("Game.finishDestinyScene('list')");await tick();
   assert.equal(r('settled().length'),0);
   assert.equal(r('state.mainLine.stage'),3);
   assert.match(r('chapter.c.lines.map(x=>x.text).join("")'),/名册并排.*追问旧例.*旁人的名字/);
   assert.equal(r('chapter.c.facts.regular'),true);
 }
});
test('演出途中读档，旧回包不再补写判词，不重复扣墨',async()=>{
 const f=routedFixture('fan','@ink-hui'),r=f.run;
 r('openChapter()');
 let release;f.out.push(()=>new Promise(resolve=>{release=resolve}));
 const end=r("Game.finishDestinyScene('press')");await tick();
 r('reload()');
 const original=r('JSON.stringify(state.mainLine.destinyBook.chapters[1])');
 release({scene:{parts:[{type:'narr',text:'席间人抬起头来。'},{type:'say',who:'陈皇后',text:'请看。'}]}});
 await end;
 assert.equal(r('JSON.stringify(state.mainLine.destinyBook.chapters[1])'),original);
 assert.equal(r('settled().length'),0);
 assert.equal(r('state.mainLine.stage'),2);
});

test('执柄问答按唯一现称归档，否定见闻不作实证，单句回应不添旁白',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r("state.npcs.颜更衣.name='裴贵人';openChapter()");
 await f.reply({scene:{state:'ongoing',parts:[{type:'say',who:'裴贵人',text:'帘子一落就不让我进了。'}]}});
 assert.equal(r('settled().length'),1);
 const n=r('chapter.c.lines.length');
 await f.reply({scene:{state:'ongoing',parts:[{type:'dialogue',speaker:'裴贵人',content:'我没有亲眼看见。到门口时，签就压在下头了。'}]}},'裴贵人莫慌，若由你自己说，你可有亲眼看见是谁收去了席签？');
 assert.equal(r('settled().length'),2);
 assert.match(r('chats().at(-1).body.messages.at(-1).content'),/点名":"颜更衣/);
 assert.equal(r('chapter.c.lines.length'),n+2);
 assert.match(r('chapter.c.lines.at(-1).text'),/没有亲眼看见/);
 assert.equal(r('state.mainLine.stage'),1);
 for(const [speaker,text] of [['陈皇后','我不知情。'],['颜更衣','我亲眼看见是她。'],['颜更衣','我没有亲眼看见，是皇后授意的。']]){
   await f.reply(f.report(1,speaker,text),'裴贵人，亲眼见过么？');
   assert.equal(r('chapter.c.lines.at(-1).who'),'me');
   assert.ok(r('chapter.retryReply'));
 }
 assert.equal(r('settled().length'),2);
 f.out.push({scene:{state:'ongoing',parts:[{type:'say',who:'陈皇后',text:'册上空着，原来那张签给我瞧瞧。'}]}});
 await r("Game.finishDestinyScene('press')");await tick();
 assert.equal(r('settled().length'),3);
 assert.equal(r('state.mainLine.stage'),2);
 assert.match(r("chapter.c.lines.map(l=>l.text).join('')"),/那张签给我瞧瞧/);
});

test('执柄共用日常分段别名、单人整句、四段动作、转义及中转包装，原回执只结一次',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r('openChapter()');
 const who='颜更衣',line='我只瞧见托盘下露出一角。';
 const samples=[
   {scene:{who,line:'（她低头）'+line}},
   {scene:{parts:JSON.stringify([{role:'台词',speaker:who,utterance:line}])}},
   {scene:{speakers:[who],parts:[{t:'gesture',content:'瞧了瞧门边。'},{role:'对白',words:'还在帘外。'},{type:'narr',text:'帘子垂下。'},{type:'dialog',dialogue:line}]}},
   {narrative:'```json\n'+JSON.stringify({scene:{who,parts:[{act:'抬起手。',say:line}]}})+'\n```'},
   {message:{content:JSON.stringify({scene:JSON.stringify({who,parts:[line]})})}},
   {parts:[{type:'npc',who,speech:line,text:line}]}
 ];
 for(const [i,item] of samples.entries()){
   await f.reply(item,i?'颜更衣，你见到什么？':undefined);
   assert.equal(r('settled().length'),i+1,r('chapter.shape'));
   assert.match(r('chapter.c.lines.at(-1).text'),/只瞧见托盘/);
   assert.equal(r('state.mainLine.stage'),1);
 }
 assert.equal(r('chats().length'),samples.length);
 assert.ok(r('settled().every((s,i)=>s.body.actionId===chats()[i].body.actionId)'));
});
test('执柄不从无署名、坏段、冲突署名及越权发言拼接出可扣墨的半份回复，诊断不含原文',async()=>{
 const f=routedFixture('fan','@ink-hui'),r=f.run;
 r('openChapter()');
 const good={type:'say',who:'颜更衣',text:'帘里还看不清。'};
 for(const [i,scene] of [
   {line:'谁能认得我？'},
   {parts:[good,{type:'secret-name',text:'secret-value'}]},
   {parts:[{...good,name:'陈皇后'}]},
   {parts:[good,{type:'say',who:'颜更衣',text:'我已答应。'}]},
   {parts:[{...good,content:'另一种回答'}]},
   {parts:Array(13).fill(good)}
 ].entries()){
   await f.reply({scene},i?'颜更衣，如何？':undefined);
   assert.equal(r('settled().length'),0);
   assert.match(r('chapter.shape'),/^[A-Za-z0-9-]{1,21}$/);
   assert.doesNotMatch(r('JSON.stringify(chapter.c.lines)'),/帘里还看不清|secret/);
 }
});

function closingWire(content,finish_reason,inkReceipt='first',sse=false){
 const row={choices:[{message:{content},finish_reason}],inkReceipt};
 return {wire:sse?'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: '+JSON.stringify({choices:[{finish_reason}]})+'\n\ndata: [DONE]\n':JSON.stringify(row)};
}
test('收章补写只在落盘后沿用同一笔墨行动，只核销完整候选，重载不再结算',async()=>{
 for(const reason of ['length','max_tokens','stop']){
  const f=routedFixture('fan','@ink-songyan'),r=f.run;
  r('openChapter()');
  let persisted;
  f.out.push(closingWire('{"who":"陈皇后","say":"未完',reason),()=>{
    persisted=r('JSON.stringify([loadCurrent().state.mainLine.stage,state.chronicle,state.relationships])');
    return closingWire(JSON.stringify({who:'陈皇后',say:'为何要把册子藏起来？'}),'stop','second');
  });
  await r("Game.finishDestinyScene('press')");await tick();
  assert.equal(r('chats().length'),2);
  assert.equal(r('chats()[0].body.actionId'),r('chats()[1].body.actionId'));
  assert.ok(r('chats().every(x=>x.body.max_tokens===2300)'));
  assert.equal(r('settled().length'),1);
  assert.equal(r('settled()[0].body.inkReceipt'),'second');
  assert.match(r("chapter.c.lines.map(l=>l.text).join('')"),/藏起来/);
  assert.doesNotMatch(r("chapter.c.lines.map(l=>l.text).join('')"),/未完/);
  assert.equal(r('JSON.stringify([state.mainLine.stage,state.chronicle,state.relationships])'),persisted);
  r('reload()');assert.equal(r('state.mainLine.stage'),2);assert.equal(r('chats().length'),2);
 }
});
test('两次截断保留原判，无结算，读档取消未发出的补写',async()=>{
 for(const cancel of [false,true]){
  const f=routedFixture('fan','@ink-hui'),r=f.run;
  r("state.mainLine.stage=2;openChapter()");
  f.out.push(()=>{if(cancel)r('reload()');return closingWire('{"scene":','length')},closingWire('{"scene":','length'));
  await r("Game.finishDestinyScene('list')");await tick();
  assert.equal(r('chats().length'),cancel?1:2);
  assert.equal(r('settled().length'),0);
  assert.equal(r('state.mainLine.stage'),3);
  assert.match(r("state.mainLine.destinyBook.chapters[2].lines.map(l=>l.text).join('')"),/名册并排/);
 }
});
test('完整 JSON 在预算边界仍核对署名，个人 SSE 截断不擅自重发',async()=>{
 for(const mode of ['ok','wrong','sse','cut']){
  const ink=['ok','wrong'].includes(mode);
  const f=routedFixture('fan',ink?'@ink-hui':'@current',{apiKey:'fixture',baseUrl:'https://mine.invalid',model:'fixture',stream:true}),r=f.run;
  r('openChapter()');
  const content=mode==='cut'?'{"say":':JSON.stringify({who:mode==='wrong'?'颜更衣':'陈皇后',say:'先请掌册人出来。'});
  f.out.push(closingWire(content,'length','first',!ink));
  await r("Game.finishDestinyScene('judge')");await tick();
  assert.equal(r('chats().length'),1);
  assert.equal(r('settled().length'),mode==='ok'?1:0);
  assert.equal(r("chapter.c.lines.some(l=>l.text.includes('先请掌册人'))"),['ok','sse'].includes(mode));
 }
});
test('否定见闻与问句不充当指认，括号内本人对白和动作分栏，其他分句仍查',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r('openChapter()');
 await f.reply(f.report(1,'颜更衣','此事可曾查明？',{extra:[{type:'act',who:'颜更衣',text:'垂下眼，妾身未曾亲耳听见那番话。'}]}));
 assert.equal(r('settled().length'),1);
 assert.equal(r("chapter.c.lines.at(-1).segments.find(s=>s.act).act"),'垂下眼');
 assert.ok(r("chapter.c.lines.at(-1).segments.some(s=>s.text?.includes('未曾亲耳听见'))"));
 await f.reply(f.report(1,'颜更衣','我没有亲眼看见来人。（妾身只认得那张纸。）'),'你见过她么？');
 assert.equal(r('settled().length'),2);
 assert.ok(!r("chapter.c.lines.at(-1).segments.some(s=>s.act?.includes('妾身'))"));
 await f.reply(f.report(1,'颜更衣','我没见过来人，但我亲耳听见她认了。'),'再问来由。');
 assert.equal(r('settled().length'),2);
 assert.match(r('chapter.shape'),/-C03\.1\.1$/);
});

test('分段校验只扣一次，独立回答保留，坏句及依赖结论均不进回看',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r('openChapter()');
 await f.reply(f.report(1,'颜更衣','我没看清来人。一定是有人挡着。因此得去找她。',{extra:[{type:'act',who:'颜更衣',text:'垂下眼。'}]}));
 assert.equal(r('settled().length'),1);
 assert.match(r('chapter.c.lines.at(-1).text'),/没看清/);
 assert.doesNotMatch(r('chapter.c.lines.at(-1).text'),/挡着|因此/);
 await f.reply(f.report(1,'颜更衣','我亲眼看见她递了纸条。',{extra:[{type:'act',who:'颜更衣',text:'垂下眼，您能陪我去问么？'}]}),'颜更衣，怎么了？');
 assert.equal(r('settled().length'),2);
 assert.match(r('chapter.c.lines.at(-1).text'),/您能陪我去问么？/);
 assert.ok(r("chapter.c.lines.at(-1).segments.every(x=>!x.act?.includes('？'))"));
 assert.doesNotMatch(r("chapter.c.lines.map(x=>x.text).join('')"),/递了纸条/);
 r('reload();openChapter()');
 assert.doesNotMatch(r("JSON.stringify(chapter.c)"),/C03|挡着|递了纸条|因此得去/);
 assert.equal(r('settled().length'),2);
});
test('未证实内容不能留下半句、单独动作或代裁，诊断精确到段和句',async()=>{
 const f=routedFixture('fan','@ink-hui'),r=f.run;
 r('openChapter()');
 const who='颜更衣';
 for(const [i,[text,code]] of [
   ['我一定是看错了，所以才在这里。','C04.1.1'],
   ['我没有看清。我愿意替你担保。','C01.1.2'],
   ['我已等了许久。是她下令的。','C02.1.2'],
   ['已经查过了。因此就是她。','C05.1.1'],
   ['我亲耳听见了。','C03.1.1']
 ].entries()){
   await f.reply(f.report(1,who,text,{extra:[{type:'act',who,text:'低头。'}]}),i?'你听说了什么？':undefined);
   assert.equal(r('chapter.shape'),'P2sa-'+code);
   assert.equal(r('settled().length'),0);
   assert.equal(r('state.mainLine.stage'),1);
 }
});
test('已定裁决只采纳独立疑问，不让附带推论改判，保留原档进度与回执',async()=>{
 for(const [k,choice] of [[1,'judge'],[2,'list']]){
   const f=routedFixture('fan','@ink-songyan'),r=f.run;
   if(k===2)r("state.mainLine.destinyBook.chapters[1]={done:true,roles:{low:'颜更衣'},facts:{seat:'后排',help:'颜更衣'}};state.mainLine.stage=2");
   r("openChapter()");
   const speaker=r("DestinyScenes.cloudPlan(state,chapter,'"+choice+"').locked.回应人");
   f.out.push({who:speaker,say:'你还记得当时的时辰吗？已经查清了。'});
   await r("Game.finishDestinyScene('"+choice+"')");await tick();
   assert.equal(r('settled().length'),1);
   assert.equal(r('state.mainLine.stage'),k+1);
   assert.match(r("chapter.c.lines.map(l=>l.text).join('')"),/记得当时的时辰/);
   assert.doesNotMatch(r("chapter.c.lines.map(l=>l.text).join('')"),/已经查清/);
   assert.match(r('chats()[0].body.messages.at(-1).content'),/实际应对和确定后果由游戏稍后展示/);
 }
});
test('不能拿其他人一句话替掉本人失实回答，也不能挪用残缺的引用',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r('openChapter()');
 await f.reply(f.report(1,'颜更衣','我亲耳听见有人认下了。',{extra:[{type:'say',who:'陈皇后',text:'你愿到这里说话吗？'}]}));
 assert.equal(r('settled().length'),0);
 await f.reply(f.report(1,'颜更衣','我听说「一定是这样。你愿到这里说话吗？」'),'颜更衣，再说说。');
 assert.equal(r('settled().length'),0);
 assert.equal(r('state.mainLine.stage'),1);
 assert.doesNotMatch(r('JSON.stringify(chapter.c.lines)'),/这里说话/);
});
test('O1s 结章按原席、后排、同席、帘外和改差单分别验真，整场只交付一次',async()=>{
 for(const [choice,seat,say] of [
   ['press','原席','没有证据，岂能定罪？她坐回原处。'],
   ['move','同席','我只怕被栽赃。究竟是谁吩咐的？'],
   ['judge','后排','上首在后排添了座。谁能为这张签作证？'],
   ['move','同席','妾没有亲眼看见是谁撤的座。同席会不会太挤？'],
   ['private','未入席','殿内并未添座。我不敢断言幕后是谁。'],
   ['list',null,'两班同时轮换，未见单独撤差的凭据。谁愿意作保？'],
   ['book',null,'不知是谁授意的。我并未答应作保。']
 ]){
   const f=routedFixture('fan','@ink-songyan'),r=f.run;
   if(!seat)r("state.mainLine.destinyBook.chapters[1]={done:true,roles:{low:'颜更衣'},facts:{seat:'后排',help:'颜更衣'}};state.mainLine.stage=2");
   r("openChapter();Game.bubble=(...args)=>(globalThis.shown??=[]).push(args)");
   const who=r("DestinyScenes.cloudPlan(state,chapter,'"+choice+"').locked.回应人");
   let release;
   if(choice==='press')f.out.push(closingWire('{"say":','length'));
   f.out.push(()=>new Promise(res=>{release=res}));
   const end=r("Game.finishDestinyScene('"+choice+"')");
   await tick();
   assert.equal(r('globalThis.shown?.length||0'),0);
   assert.equal(r('settled().length'),0);
   release({who,say});await end;await tick();
   assert.equal(r('settled().length'),1,choice+' '+r('chapter.shape'));
   assert.equal(r('new Set(chats().map(x=>x.body.actionId)).size'),1);
   assert.equal(r('shown.filter(x=>x[0]==="sys").length'),1);
   if(seat)assert.equal(r('chapter.c.facts.seat'),seat);
   r('reload()');
   assert.equal(r('state.mainLine.stage'),seat?2:3);
   assert.equal(r('state.mainLine.destinyBook.chapters['+(seat?1:2)+'].lines.map(x=>x.text)').filter(x=>x===say).length,1);
 }
});
test('O1s 否认与追问不能夹带改判、伪证、越权或替他人决定，保留本地判词且匿名拒收',async()=>{
 for(const [choice,say,wrong] of [
   ['judge','没有证据，岂能定罪？她坐回原处。'],
   ['press','上首在后排添了座。谁能为这张签作证？'],
   ['press','我没有看清是谁，但我找到了新证据。'],
   ['press','我没有证据也能定罪。'],
   ['press','我已带来证人，你还想问谁？'],
   ['press','是谁授意的？从今日起由我掌印。'],
   ['press','谁说是她授意的？'],
   ['press','她已答应作保。'],
   ['press','谁能作证？',true],
   ['press','谁能作证？你点头应下了。'],
   ['private','原席还空着，叫她坐回原席。'],
   ['move','是她指使的。'],
   ['press','把她挪到柱后。'],
   ['press','本宫的忌惮增加两点。'],
   ['book','两班同时轮换，日子合旧例。']
 ]){
   const f=routedFixture('fan','@ink-songyan'),r=f.run;
   if(choice==='book')r("state.mainLine.destinyBook.chapters[1]={done:true,roles:{low:'颜更衣'},facts:{seat:'后排',help:'颜更衣'}};state.mainLine.stage=2");
   r('openChapter()');
   const who=wrong?'颜更衣':r("DestinyScenes.cloudPlan(state,chapter,'"+choice+"').locked.回应人");
   f.out.push({who,say});await r("Game.finishDestinyScene('"+choice+"')");await tick();
   assert.equal(r('settled().length'),0,say);
   assert.equal(r('state.mainLine.stage'),choice==='book'?3:2);
   assert.match(r('chapter.shape'),wrong?/^O1s$/:/^O1s-[A-Z0-9-]+$/);
   assert.ok(!r('chapter.c.lines.map(x=>x.text)').includes(say));
 }
});

test('交涉开场、自由对白、结案逐轮读主控封号与双方礼数，改位后不沿用上一轮',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r("state.mainLine.stage=2;state.mainLine.destinyBook.chapters[1]={done:true,roles:{low:'颜更衣'},facts:{seat:'原席',help:'颜更衣'}};openChapter()");
 await f.reply(f.report(2,'颜更衣','这张改差单是给我的。'));
 r("state.protagonist.rankEpithet='昭';state.npcs.颜更衣.rank='贵妃';state.npcs.颜更衣.lifeArc={rankChanged:true};state.relationships.颜更衣={type:'仇恨',value:30}");
 await f.reply(f.report(2,'颜更衣','值房没有交代缘由。'),'为何改差？');
 f.out.push({who:'颜更衣',say:'交接簿要留在哪里？'});
 await r("Game.finishDestinyScene('book')");await tick();
 const calls=r('chats().map(c=>c.body.messages)');
 assert.equal(calls.length,3);
 for(const [i,ms] of calls.entries()){
   const system=ms.find(x=>x.role==='system').content,content=ms.at(-1).content;
   const data=JSON.parse(content.slice(content.indexOf('{"可出场"')).split('\n')[0]);
   const actor=data.可出场.find(x=>x.id==='颜更衣');
   assert.match(system,/"身份":"后宫妃嫔"/);
   assert.ok(system.includes('"现称":"'+(i?'昭妃':'董妃')+'"'),system);
   assert.equal(actor.宫中身份,'妃嫔');
   assert.equal(actor.当面称主控,i?'昭妃':'董妃娘娘');
   assert.equal(actor.本人自称,i?'本宫':'嫔妾');
   assert.equal(actor.主控对其自称,i?'臣妾':'本宫');
   if(i)assert.equal(actor.交情,'结怨');
   assert.doesNotMatch(system+content,/沈大人|请大人/);
 }
});
test('三途十章均从绘卷提醒，缺条件如实展示，不造案不重发，旧档仍认已读',()=>{
 for(const route of ['fan','tong','an']){
   const r=fixture(route,1,true).run;
   r("phase='FOCUS_SELECT';Game._questQueue=[];state.schemes=[];state.factions=[]");
   for(let k=1;k<=10;k++){
     r("state.mainLine.stage="+k+";mainLineSync();var q={kind:'new',id:'p-destiny-"+k+"',title:'旧题',goal:'过时'}");
     assert.ok(r('queueQuest(q)'));
     assert.equal(r('queueQuest(q)'),false);
     r("flushQuestQueue()");
     assert.match(r("$('#questTitle').textContent"),/绘卷/);
     const html=r("$('#questBody').innerHTML");
     assert.ok(html.includes(r('DestinyScenes.card(state,state.mainLine.stage).title')));
     assert.match(html,/住处 · 绘卷/);assert.doesNotMatch(html,/宫务 · 行事|旧题|过时/);
     if(!r('mlStageCheck(state,state.mainLine).all'))assert.match(html,/还需/);
     r("markQuestNotice(Game._questNotice);Game._questNotice=null;Game._questOpen=false");
     assert.equal(r('queueQuest(q)'),false);
   }
   assert.equal(r('state.schemes.length'),0);
   r('reload()');assert.equal(r('queueQuest(q)'),false);
 }
});
test('翻案提醒跟随已锁原卷、期限与裁决，队列不保留已过章或改道前的目标',()=>{
 const r=fixture('fan',4,true).run;
 r("state.schemes=[{id:'d',who:'罗贵妃',method:'duty',stage:'布子',severity:1,clues:[]}];openResponse(state.schemes[0]);var info=()=>DestinyScenes.chapterNotice(state).tip");
 const before=r('JSON.stringify(state.schemes)');
 assert.match(r('info()'),/宫务 · 行事.*待应对/);
 assert.equal(r('JSON.stringify(state.schemes)'),before);
 r("state.schemes.push({id:'s',supply:{},clueShown:true,clueAt:0});state.mainLine.destinyBook.chapters[4]={caseId:'s',begun:true}");
 assert.match(r('info()'),/内务府.*份例案/);
 r("state.schemes[1].done=true");
 assert.match(r('info()'),/绘卷.*继续/);
 r("phase='FOCUS_SELECT';Game._questQueue=[];queueQuest({kind:'new',id:'p-destiny-4'});state.mainLine.stage=5");
 assert.equal(r('flushQuestQueue()'),false);
 r("queueQuest({kind:'new',id:'p-destiny-5'});mainLineSwitch('an');flushQuestQueue()");
 assert.equal(r("Game._questNotice.id"),'p-destiny-switch');
 assert.match(r("$('#questTitle').textContent"),/绘卷.*改道/);
});
test('和亲旧档按封号称呼，旧名中的皇后不覆盖降位，御前与宫人按身份自称',()=>{
 const r=fixture('fan').run;
 r("state.protagonist.rankEpithet='宁';state.protagonist.rank='贤妃';openChapter()");
 assert.match(r("DestinyScenes.system(state,chapter)"),/宁贤妃/);
 const roster=()=>{
   const prompt=r('DestinyScenes.prompt(state,chapter,false,true)');
   return JSON.parse(prompt.slice(prompt.indexOf('{"可出场"')).split('\n')[0]).可出场;
 };
 assert.ok(roster().some(x=>x.当面称主控==='宁贤妃娘娘'));
 r("state.npcs.陈皇后.rank='更衣';state.npcs.陈皇后.lifeArc={rankChanged:true};chapter.cast.judge='陈皇后';chapter.cast.ruler='皇帝';state.npcs.许姑姑={rank:'掌事姑姑',servant:{role:'matron'}};chapter.cast.helper='许姑姑'");
 const people=roster();
 assert.equal(people.find(x=>x.id==='陈皇后').当面称主控,'宁贤妃娘娘');
 assert.equal(people.find(x=>x.id==='皇帝').本人自称,'朕');
 assert.equal(people.find(x=>x.id==='许姑姑').本人自称,'老奴');
});

test('翻案缺卷不串案不补造证人，只有已存裁决才能核收，结案演出按实落档',async()=>{
 for(const mode of ['lost','receipt','explain','yield']){
   const f=routedFixture('fan','@ink-songyan'),r=f.run;
   r(`state.mainLine.stage=4;state.mainLine.destinyBook.chapters={
     2:{done:true,facts:{register:true}},3:{done:true,facts:{pledge:'递保书',assignment:{who:'方嫔'}}}};
     state.schemes=[];state.plotMeta.graceTurn=99;state.factions[0].player=true;state.world.factionLeaders=[];reload();`);
   if(mode==='lost')r(`state.mainLine.destinyBook.chapters[4]={begun:true,caseId:'missing',lines:[]};
     state.schemes.push({id:'separate',method:'seat',done:true,result:'win',response:{kind:'seat'},resolvedTurn:state.turn});reload()`);
   if(mode==='receipt'){
     r(`state.schemes=[{id:'old',who:'罗贵妃',method:'duty',stage:'布子',severity:1,clues:[]}];
       openResponse(state.schemes[0]);openChapter()`);
     const before=r('JSON.stringify(state.schemes)');
     assert.equal(r("DestinyScenes.decide(state,chapter,'receipt')"),false);
     assert.equal(r("DestinyScenes.decide(state,chapter,'explain')"),false);
     assert.equal(r('JSON.stringify(state.schemes)'),before);
     assert.match(r('DestinyScenes.guide(state,chapter).direction'),/拜访.*求助.*歇下/);
     r("collectLayoutEvidence(state,pendingResponse(),0);askResponseAid(state,pendingResponse(),'方嫔');reload();openChapter()");
     assert.equal(r('pendingResponse().response.aid.length'),1);
     r("resolveResponse(pendingResponse());reload()");
   }
   assert.ok(r('openChapter()'));
   const prompt=r("DestinyScenes.prompt(state,chapter,false,true)");
   if(mode==='lost'){
     assert.match(prompt,/注明缺卷/);
     assert.doesNotMatch(prompt,/把原卷呈上|尚可查证|核收原案裁决/);
   }else if(mode==='receipt'){
     assert.match(prompt,/核收原案裁决/);
     assert.ok(prompt.includes(r('state.schemes[0].receipt.summary')));
   }else assert.doesNotMatch(prompt,/宫务照原卷办理|去宫务|正式发难在宫务/);
   const before=r('JSON.stringify([state.schemes,state.energy,state.protagonist.attributes])');
   const speaker=r("DestinyScenes.cloudPlan(state,chapter,'"+mode+"').locked.回应人");
   f.out.push({who:speaker,say:'当日经手的是哪一班？'});
   await r("Game.finishDestinyScene('"+mode+"')");await tick();
   assert.equal(r('settled().length'),1,mode+' '+r('chapter.shape'));
   r('reload()');
   assert.equal(r('state.mainLine.stage'),5);
   assert.equal(r('state.mainLine.destinyBook.chapters[4].facts.action'),mode);
   assert.equal(r('JSON.stringify([state.schemes,state.energy,state.protagonist.attributes])'),before);
 }
});

test('核收可引用原案递状和援助，场外人不能发言、换角或补证，重载不重判',async()=>{
 const f=routedFixture('fan','@ink-songyan'),r=f.run;
 r(`state.mainLine.stage=4;state.mainLine.destinyBook.chapters={3:{done:true,facts:{pledge:'递保书',assignment:{who:'方嫔'}}}};
 state.schemes=[{id:'original',who:'罗贵妃',method:'duty',stage:'布子',severity:1,clues:[]}];
 state.relationships.方嫔.value=95;const sc=state.schemes[0];openResponse(sc);
 sc.response.identified=true;
 sc.response.evidence=RESPONSE_CASES.duty.leads.slice(0,2).map(([,title,text])=>({title,text}));
 askResponseAid(state,sc,'方嫔');resolveResponse(sc);reload();openChapter();
 const receiptPlan=DestinyScenes.cloudPlan(state,chapter,'receipt');
 const evaluateScene=(say,who=receiptPlan.locked.回应人)=>DestinyScenes.cloudShow(state,chapter,receiptPlan,DestinyScenes.cloudPayload(JSON.stringify({who,say}),'talk',chapter));`);
 assert.throws(()=>r("evaluateScene('我愿意受罚。','董秋水')"),/缺少可显示/);
 assert.ok(r("evaluateScene('递状人是罗贵妃，方嫔出面作保。交班牌可核过了？')"),r('chapter.shape')+' '+r('JSON.stringify(receiptPlan.locked)'));
 const playerTitle=r("consortTitleOf(state.protagonist.name,state.protagonist.rank,state.protagonist.epithet||'',state)");
 assert.ok(r('evaluateScene('+JSON.stringify(playerTitle+'，交班牌可核过了？')+')'),r('chapter.shape'));
 assert.equal(r('evaluateScene('+JSON.stringify(playerTitle+'已经认罪。')+')'),null);

 for(const [message,actor] of [['方嫔说：「我来作保。」'],['方嫔出面作保，又呈上新的证据。'],['递状人是方嫔。'],['方嫔出面作保。','方嫔'],['值房具结上写了什么？'],['罗贵妃上前答话。'],['贺才人也来了。']]) assert.equal(r('evaluateScene(...'+JSON.stringify(actor?[message,actor]:[message])+')'),null,message);
 const before=r('JSON.stringify(state.schemes[0].receipt)');
 f.out.push({who:r('receiptPlan.locked.回应人'),say:'递状人是罗贵妃，方嫔出面作保。轮值旧册可带来了？'});
 await r("Game.finishDestinyScene('receipt')");await tick();
 assert.equal(r('settled().length'),1,r('chapter.shape'));r('reload()');
 assert.equal(r('state.mainLine.stage'),5);
 assert.equal(r('JSON.stringify(state.schemes[0].receipt)'),before);
});
