import {checkCourtJournals} from './court-journals-mobile.mjs';
import {legacyOpenings} from './legacy-court-fixtures.mjs';
import {checkCourtPlans,checkCourtDispatch} from './court-plans-mobile.mjs';
// 本地手机回归。内测域名和模型请求均由本地拦截。传 --saves DIR 可导出两份合成的验收档。
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const firstVisit=!!process.env.COURT_FRESH;
const dispatch=process.argv.includes('--dispatch');
const journals=process.argv.includes('--journals');
const plans=dispatch||journals||process.argv.includes('--plans');
const out=process.argv.includes('--saves')&&process.argv[process.argv.indexOf('--saves')+1];
if(out)mkdirSync(out,{recursive:true});
const host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
const errors=[],requests=[],replies=[];
const page=await browser.newPage({viewport:process.env.COURT_NARROW?{width:320,height:690}:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',
  locale:'zh-CN',serviceWorkers:'block'});
page.setDefaultTimeout(6500);
page.on('pageerror',e=>errors.push(e.message));
page.on('dialog',d=>d.accept());
let inkAvailable=false;
await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(dispatch&&url.origin===host&&url.pathname==='/api/trial/status')return route.fulfill({json:{
    available:inkAvailable,eligible:true,active:inkAvailable,ink:978,inkLimit:1000,enabledInkTypes:inkAvailable?['hui','songyan']:[]}});
  if(url.origin==='https://model.invalid'){
    requests.push(route.request().postDataJSON().messages.map(m=>m.content).join('\n'));
    const answer=replies.shift();
    if(typeof answer==='function')return answer(route);
    if(!answer)errors.push('意外的叙事请求');
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[{finish_reason:'stop',
      message:{role:'assistant',content:JSON.stringify(answer||{})}}]}});
  }
  const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
  if(url.origin!==host||!file.startsWith(root+sep)||!existsSync(file))return route.abort();
  return route.fulfill({path:file});
});
const $=selector=>page.locator(selector).first();
const click=async selector=>{
  await page.waitForTimeout(140);
  if(await $('.guide-close').isVisible())await $('.guide-close').tap();
  await $(selector).tap();await page.waitForTimeout(180);
};
const shot=async name=>{
  if(!out)return;
  if(name!=='failure'){
    await page.waitForFunction(()=>!document.querySelector('#toast.on,.deltas.on'));
    await page.waitForTimeout(260);
  }
  await page.screenshot({path:resolve(out,name+'.png'),animations:'disabled'});
};
// 旧版说明读过也应看到新步骤。在真实视口内点完，核对金框命中、文案、案卷与精力。
const guides=new Set();
async function tour(name,expected,replay=false){
  if(!replay&&guides.has(name)){
    assert.equal(await $('.guide-layer').count(),0,'已看过的说明不再自动打开 '+name);
    return;
  }
  guides.add(name);
  const snapshot=()=>page.evaluate(()=>JSON.stringify([state.turn,state.energy,state.npcLife,state.butterflyEnd]));
  const before=await snapshot(),count=requests.length;
  for(const title of expected){
    await page.waitForSelector('.guide-layer[style*="visible"] .panel-guide');
    await page.waitForTimeout(180);
    const info=await page.evaluate(()=>{
      const ring=document.querySelector('.guide-ring').getBoundingClientRect();
      const card=document.querySelector('.panel-guide').getBoundingClientRect();
      const copy=document.querySelector('.guide-copy');
      const target=document.elementFromPoint((ring.left+ring.right)/2,(ring.top+ring.bottom)/2);
      const el=target?.closest('button,summary,textarea,input,.journal-day,.court-private,.npc-correction,li')||target;
      return {title:document.querySelector('.guide-head strong').innerText,copy:copy.innerText,
        target:el?.id+' '+(el?.innerText||'').slice(0,46),action:el?.getAttribute('onclick'),clipped:copy.scrollHeight-copy.clientHeight,
        clear:(card.bottom<=ring.top||card.top>=ring.bottom)&&card.left>=0&&card.right<=innerWidth+1&&
          card.top>=0&&card.bottom<=innerHeight+1&&!!target&&!target.closest('.panel-guide')};
    });
    assert.equal(info.title,title,name+JSON.stringify(info));
    if(name==='旬报复看'){
      const example=await $('.court-account[data-court-example]').getAttribute('data-court-example');
      assert.ok(example&&info.copy.includes('输入「'+example+'」'),info.copy);
      assert.match(info.copy,title==='想救她？'?/本旬歇下前去办/:/不想插手，照常歇下即可/);
    }
    if(name==='名簿'&&title.startsWith('想插手'))assert.match(info.copy,/宫务.*行事.*旧织户名簿.*留一份副本/);
    if(name==='追问'||name==='行事')assert.doesNotMatch(info.copy,/点心/);
    if(name==='追问'&&title==='问的是这一桩吗？'){
      assert.match(info.copy,/保结/);assert.doesNotMatch(info.copy,/针眼|手脚/);
    }
    if(name==='追问'&&title==='接着上回的事问'){
      assert.match(info.copy,/太医何时到/);
      assert.doesNotMatch(info.copy,/二更|三更/);
    }
    if(name==='拜访'&&title==='打听内情该找谁？')assert.equal(info.action,await page.evaluate(()=>"Game.visitNpc('"+courtCurrents().at(-1).witness+"')"));
    assert.ok(info.clear&&info.clipped<=1,name+JSON.stringify(info));
    if(!replay)await shot('说明-'+name+'-'+title.replace(/[，？]/g,''));
    await $('.guide-advance').tap();await page.waitForTimeout(80);
  }
  assert.equal(await $('.guide-layer').count(),0,name+' 有未点完的说明');
  assert.equal(await snapshot(),before,name+' 光看说明不能结算或入档');
  assert.equal(requests.length,count);
  console.log('说明',name,expected.length,replay?'手动重看':'已验');
}
const checkSize=async()=>assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.court-book,.journal-day,.journal-picker,.journal-links,.npc-fact')]
  .every(el=>el.scrollWidth<=el.clientWidth+1)));
const start=()=>{
  const seedRandom=()=>{let seed=1549;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)};
  seedRandom();
  const built=buildOpeningWorld({name:'裴云岫',rank:rankWithGrade('嫔'),age:20,family:'翰林之家',origin:'京畿',
    attributes:{体质:65,才华:68,外貌:62,忌惮:38},constitutionBase:65,skills:{书法:30,女红:25},silver:100,points:100,health:'康健',maids:[]});
  state=normalizeState(built.state);
  history=[{turn:0,focus:'入宫',choice:'',narrative:built.text,log:'选秀入宫，迷糊蝶引路'}];
  state.butterflyGreetingHandled=true;state.tutorialDone=true;
  startMainLine('fan',true);applyOpeningBuff('fan');
  state.plotMeta.graceTurn=16;state.pending=[];
  for(const step of built.tutorial||[])for(const id of step.unlock||[])unlockNpc(id,step.depth||'初识');
  const ids=courtContenders().sort((a,b)=>rankScoreOf(state.npcs[b].rank)-rankScoreOf(state.npcs[a].rank)),[a,v,w,d]=ids;
  for(const id of ids){
    unlockNpc(id,'初识');state.relationships[id]={type:'好感',value:25};state.npcMeets[id]=3;
    state.npcs[id].favor=Math.min(state.npcs[id].favor||12,39);
  }
  state.relationships[w].value=78;state.npcMeets[w]=8;
  state.npcs[v].favor=87;
  state.npcs[a].lifeArc={office:'宴仪协理',ties:{[v]:-26}};
  state.npcs[w].lifeArc={ties:{[v]:14}};
  state.npcs[d].lifeArc={ties:{[v]:-9}};
  Game.enterMain(true);saveXunStart();
  return {v,w};
};
// 依照本场实际名册和行号模拟独立复核。只在测试里给出语义判定，不从对白猜行动。
const reviewed=answer=>async route=>{
  const messages=route.request().postDataJSON().messages;
  const data=JSON.parse(messages.at(-1).content);
  const result=Object.fromEntries(data.fields.map(f=>[f,f==='residenceMove'?null:[]]));
  Object.assign(result,answer?.(data));
  return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[{finish_reason:'stop',
    message:{role:'assistant',content:JSON.stringify(result)}}]}});
};
async function visit(who,question,line,kind,rival){
  const where=await page.evaluate(id=>npcVisitPlan(state,id).room,who);
  assert.ok(where);
  const turn=text=>({hasEvent:true,visitReception:'met',narrative:'',changes:[],statePatch:{},scene:{
    state:'ongoing',who,where,parts:[{type:'say',who,text}]}});
  const answer=turn(line);answer.dialogueCheck='action';
  replies.push(turn('你坐近些，外面还有人。'),answer,reviewed(({roles,rows,fields})=>{
    assert.ok(fields.includes('dialogueFacts'));
    const actor=roles.find(x=>x.npc===who);
    const fact={npc:who,basis:rows.find(r=>r.type==='player'&&r.text===question).line,
      line:rows.find(r=>r.who===who&&r.text===line&&r.type==='say').line,kind,stage:'done',effective:true,source:'say'};
    if(kind==='courtTip'){
      const {caseId,tipKey,firsthand,content}=actor.tip;
      assert.ok(line.includes(content),content);
      Object.assign(fact,{caseId,tipKey,firsthand,disclosed:true});
    }else if(kind==='court'){
      const {caseId,revision,action,target}=actor.court.find(o=>o.action==='warn'&&o.target===who);
      Object.assign(fact,{caseId,revision,action,target,executed:true});
    }else{
      assert.ok(actor.counsel.includes('劝和'));
      Object.assign(fact,{rival,action:'劝和',stage:'refused'});
    }
    return {dialogueFacts:[fact]};
  }));
  if(kind==='counsel')replies.push(reviewed(({counselCandidates:[v]})=>{
    assert.deepEqual([v.action,v.stage,v.npc,v.rival],['劝和','refused',who,rival]);
    return {counselActions:[{...v,valid:true}]};
  }));
  replies.push({hasEvent:false,narrative:'她把窗掩上，送你到门边。',scene:{state:'resolve',parts:[]},changes:[],statePatch:{}},
    reviewed(({fields,rows})=>{
      assert.ok(fields.includes('dialogueFacts')&&rows.some(r=>r.who===who&&r.text===line));
      return {};
    }));
}
async function order(action,narrative,statePatch={},target){
  const quote=await $('#focusText').inputValue();
  const options=await page.evaluate(({quote,action,target})=>courtOrderBook(state,quote,false).entries
    .filter(x=>x.opt.action===action&&(!target||x.opt.target===target)).map(x=>x.view),{quote,action,target});
  assert.equal(options.length,1,JSON.stringify(options));
  const [{ref,送达后:stage}]=options;
  assert.equal(stage,'done');
  replies.push({hasEvent:false,narrative,statePatch,changes:[],courtOrders:[{ref,quote,receipt:narrative,stage}]});
}
const api=on=>page.evaluate(yes=>saveSettings({...loadSettings(),apiKey:yes?'local':'',
  baseUrl:'https://model.invalid/v1',model:'local',stream:false,bgm:false}),on);
const snapshot=async name=>{
  const save=await page.evaluate(()=>JSON.stringify({game:'带着系统去宫斗',saveVersion:'web-1',state,history},null,2));
  assert.doesNotMatch(save,/apiKey|baseUrl|model\.invalid/);
  if(out)writeFileSync(resolve(out,name+'.json'),save);
  return save;
};
const restore=async save=>{
  await api(false);
  await page.evaluate(()=>UI.openSheet('设置'));
  await $('#importFile').setInputFiles({name:'court.json',mimeType:'application/json',buffer:Buffer.from(save)});
  await page.waitForSelector('#palaceNewsModal.on');
  await page.waitForFunction(turn=>state.turn===turn,JSON.parse(save).state.turn);
  await page.waitForTimeout(220);
};
async function notices(stopAtNews=false){
  for(let i=0;i<9;i++){
    if(stopAtNews&&await $('#palaceNewsModal.on').isVisible())return;
    const closed=await page.evaluate(()=>{
      const b=document.querySelector('#palaceNewsModal.on #palaceNewsClose,#visitGateModal.on .btn-line,#questModal.on button,#pregModal.on button,#promoteModal.on .rm-ops button,#dawnModal.on .rm-ops button');
      if(b){b.click();return true}
      return false;
    });
    if(!closed)break;
    await page.waitForTimeout(60);
  }
  assert.deepEqual(await page.evaluate(()=>[phase,...[...document.querySelectorAll('.restmodal.on')].map(n=>n.id)]),['FOCUS_SELECT']);
}
async function advance(turn,keepNews=false,rest=false){
  assert.equal(await page.evaluate(()=>phase),'FOCUS_SELECT');
  if(rest){
    await click('#hsRest');
    await page.waitForSelector('#restModal.on');
    await click('#restModal button:text-is("确认歇下")');
    await page.waitForFunction(next=>state.turn===next,turn);
    await page.waitForTimeout(390);
    await notices(keepNews);
  }else await page.evaluate(()=>Game.advanceXun());
  await page.waitForTimeout(70);
  assert.equal(await page.evaluate(()=>state.turn),turn);
  if(!keepNews&&!rest)await notices();
}
async function act(action,text,narrative,result,image){
  await api(true);
  await click('#screen-main [data-tab="宫务"]');
  await tour('行事',firstVisit?['宫里的事从哪儿办起？','先看看谁在等你','想帮谁？','写好了怎么交代？','不登门也能劝她']:['想帮谁？','不登门也能劝她']);
  await $('#focusText').fill(text);
  const count=requests.length;
  await order(action,narrative,{npcLife:{currents:[]},'protagonist.attributes.忌惮':1});
  await click('button:text-is("安排下去")');
  await page.locator('#actModal.on #actBody').filter({hasText:/\S/}).waitFor();
  await tour('回音',['这一步办成了吗？']);
  assert.equal(requests.length-count,1);
  assert.match(requests.at(-1),/已读案卷与传话.*courtOrders/);
  assert.doesNotMatch(requests.at(-1),/本轮行动已判/);
  assert.equal(await page.evaluate(key=>courtCurrents()[0].moves[key],action),true);
  assert.match(await $('#actBody').innerText(),result);
  assert.notEqual(await page.evaluate(()=>state.protagonist.attributes.忌惮),1);
  await shot(image);
  await api(false);await click('#actModal .rm-ops button');
  await notices(); // 行事可能招来日常访客，先在门房辞客再歇下。
}
async function residents(who,available=true){
  const palace=await page.evaluate(id=>residenceParts(state,residenceOf(state,id))?.palace,who);
  assert.ok(palace,who+' 应有确实住所');
  await click('#hsOut');
  await click('#mapview button:has-text("六宫")');
  await click('#placeActs button[data-palace="'+palace+'"]');
  assert.equal(await $('#sheetBody .palace-resident[onclick*="'+who+'"]').isEnabled(),available);
}
async function ask(who,question,line,intervene=false,preview){
  await api(true);
  const count=requests.length;
  await visit(who,question,line,intervene?'court':'courtTip');
  await residents(who);
  await tour('拜访',firstVisit?['点人名登门拜访','打听内情该找谁？']:['打听内情该找谁？']);
  await click('#sheetBody [onclick*="'+who+'"]');
  await click('#incidentModal button:has-text("前往应对")');
  const talk=plans?'问的是这一桩吗？':'接着上回的事问';
  await tour('追问',firstVisit?[talk,'写好再发','聊完点这里收场','你说的话也算数','说了几件事，怎么核对？']:[talk,'你说的话也算数','说了几件事，怎么核对？']);
  if(preview)await preview();
  await $('#chatInput').fill(question);
  await click('#chatDraft .go');
  await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&sceneCtx?.round>=2);
  const text=await $('#chatBody').innerText(),prompt=requests[count+1];
  assert.equal(requests.length-count,3);
  assert.match(requests[count+2],/只做事实复核/);
  assert.ok(prompt.includes(question)&&text.includes(line));
  if(intervene){
    assert.match(prompt,/【本轮公开案情与劝说】/);
    assert.equal(await page.evaluate(()=>courtCurrents().at(-1).moves.warn),true);
    assert.match(text,/递话示警/);
    await shot('当面提醒');
  }else{
    assert.match(prompt,/【私下见闻】/);
    assert.ok(prompt.includes(line.slice(0,-1)));
    assert.match(text,/近来 · (传闻|已证实)/);
    await shot('私访-'+(count?'覆核':'传闻'));
  }
  await click('#chatEnd');await click('#chatEnd');
  await click('#chatview button:text-is("继续")');
  await notices();
  assert.equal(requests.length-count,5,'开场、回应、逐轮复核、收场、收场复核各一次');
  assert.match(requests.at(-1),/只做事实复核/);
  assert.equal(replies.length,0);
  await api(false);
}
try{
  await page.goto(host,{waitUntil:'domcontentloaded',timeout:30000});
  if(!plans)await page.addScriptTag({content:legacyOpenings});
  const {w,v}=await page.evaluate(start);
  await page.evaluate(fresh=>{for(const key of ['mapview','六宫','chatview','宫谱','宫务','设置','设置/笔墨','NPC详情','screen-main','宫务/行事','宫谱/后宫','设置/存档','状态','状态/属性','位份','核查宫务','布局','布局/眼线','布局/把柄'])
    if(!fresh||!['六宫','chatview','宫务','宫务/行事','NPC详情'].includes(key))localStorage.setItem('hqy.guide.'+key,'1')},firstVisit);
  await page.evaluate(()=>UI.openSheet('设置'));
  await tour('笔墨余额',['笔墨是怎么扣的？','谁来续写六宫？']);
  if(dispatch){
    assert.equal(await page.evaluate(()=>localStorage.getItem('hqy.guide.设置/选墨')),null);
    const info='#sheet button[aria-controls="devInkInfo"]';
    assert.equal(await $('#devInkInfo').isVisible(),false);
    await click(info);
    assert.match(await $('#devInkInfo').innerText(),/每段成功采用的回复按用量扣 1～24 笔墨，命中缓存更少。妙言写入草稿即扣/);
    await click('#devInkClose');
    assert.equal(await $('#devInkInfo').isVisible(),false);
    inkAvailable=true;
    await click('#sheet button:text-is("刷新笔墨")');
    await tour('选墨',['怎么领笔墨？']);
    assert.match(await $('#trialQuotaText').innerText(),/978.*1000/);
    assert.equal(await page.evaluate(()=>Trial.active()),false);
  }
  await click('.sheet-snav button:text-is("通用")');
  await tour('设置',['想看六宫背后发生了什么？']);
  await click('button:text-is("查看暗流账")');
  await tour('空账',['这本账有剧透','先挑一个人']);
  assert.equal(await page.evaluate(()=>localStorage.getItem('hqy.guide.查看暗流账/逐旬')),null);
  await click('#sheet .sheet-close');
  if(journals){
    await checkCourtJournals({page,click,$,snapshot,tour,firstVisit,notices,api,requests,replies,shot,checkSize,visit,residents,order,v,w});
  }else if(plans){
    await (dispatch?checkCourtDispatch:checkCourtPlans)({page,click,$,snapshot,restore,tour,firstVisit,advance,notices,api,requests,replies,ask,shot,checkSize,order,residents});
  }else{
  await advance(1);
  await advance(2,true);
  await tour('旬报',['后宫有了新消息']);
  // 第一份验收档单独设置御前停召，避免临时有孕使两宫中止争印。常规测试仍走正常翻牌。
  await page.evaluate(()=>state.emperor.absence={reason:'为协理印一事召见廷臣，暂停翻牌',since:xunSerial(state.time)});
  const first=await snapshot('01-半幅请印书');
  await page.evaluate(()=>state.emperor.absence=null);
  assert.match(await $('#palaceNewsBody').innerText(),/协理印/);
  await notices();
  for(let t=3;t<=6;t++)await advance(t);
  assert.equal(await page.evaluate(()=>courtCurrents()[0].trail.at(-1).title),'失势');
  await page.evaluate(()=>UI.openSheet('设置'));
  await click('.sheet-snav button:text-is("通用")');
  await click('button:text-is("查看暗流账")');
  const ledger=['从哪一旬读起？','她们怎么碰到一起的？','想看得更细？'];
  await tour('按人翻账',ledger);
  assert.equal(await page.evaluate(()=>localStorage.getItem('hqy.guide.查看暗流账/私话')),null);
  await click('.journal-more:has(.court-private) > summary');
  await tour('私话',['谁知道这句话？']);
  await click('#sheet .guide-open');
  await tour('按人翻账',['这本账有剧透','先挑一个人',...ledger,'谁知道这句话？'],true);
  await $('.court-caption').evaluate(el=>el.closest('#sheetBody').scrollTop=0);
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.journal-day')].map(el=>Number(el.dataset.journalTurn))),
    await page.evaluate(()=>[...new Set(courtCurrents()[0].trail.filter(r=>npcJournalPeople(courtCurrents()[0],r).includes(document.querySelector('#journalPerson').value)).map(r=>r.turn))].reverse()));
  assert.match(await $('.journal-day').innerText(),/撤牌|撤去|停牌/);
  await checkSize();await shot('请印书-失势');
  await click('#sheet .sheet-close');
  for(let t=7;t<=10;t++)await advance(t);
  await advance(11,true);
  await tour('死讯',['这位妃嫔已经离世']);
  assert.match(await $('#palaceNewsBody').innerText(),/薨逝/);
  const second=await snapshot('02-三更才开的门');
  await notices();
  assert.equal(requests.length,0);
  console.log('第 3–12 旬，公报、失势、身故和暗流账均在本地推进');
  await restore(second);
  await tour('死讯',['这位妃嫔已经离世']);
  await click('#palaceNewsClose');
  await advance(12,true,true);
  assert.equal(await $('.court-bulletin .court-subject').innerText(),'宫门钥牌');
  const witness=await page.evaluate(id=>npcLifeName(id),w);
  assert.ok((await $('.court-bulletin').innerText()).includes(witness+'奉命誊录回话。'));
  await shot('薨逝后-过问');
  await notices();
  const clue=()=>page.evaluate(id=>Object.values(state.npcs[id].activityByXun).flat().filter(row=>row.storyKey?.endsWith('/summons')),v);
  assert.equal((await clue()).length,0);
  assert.equal(await page.evaluate(()=>courtCurrents().at(-1).witness),w);
  if(out){
    await page.evaluate(()=>UI.openSheet('查看暗流账'));
    await page.waitForTimeout(260);
    assert.match(await $('.journal-days').innerText(),/可私访/);
    await $('.journal-day').evaluate(el=>el.scrollIntoView({block:'end'}));
    await shot('宫门案-可私访');
    await click('#sheet .sheet-close');
    assert.equal((await clue()).length,0);
  }
  await ask(w,'那晚的急召，太医何时到的？','听跟诊的说，太医二更就叩过门了。');
  assert.equal((await clue())[0].proof,false);
  await page.evaluate(()=>Game.loadSlot(SV.auto,true));
  await notices();
  await advance(13,true,true);
  assert.ok((await $('.court-bulletin').innerText()).includes(witness+'把两本簿子并排呈上'));
  assert.doesNotMatch(await $('.court-bulletin').innerText(),/二更/);
  await shot('薨逝后-追问');
  await notices();
  assert.equal((await clue())[0].proof,false);
  await ask(w,'上回说到太医叩门，后来查到什么？','两簿都记着二更叩门，三更才放太医进去。');
  assert.match(requests.at(-4),/上次本人已对主控说过/);
  assert.equal((await clue()).length,1);
  assert.ok((await clue())[0].corrected);
  await click('#screen-main [data-tab="宫谱"]');
  await tour('故人',['你能在哪里遇见他们？','身后事记在哪里？']);
  await click('#sheetBody summary:has-text("故人")');
  await click('#sheetBody [onclick*="'+v+'"]');
  await tour('近来',['这件事听谁说的？','上回那句话有下文了']);
  if(firstVisit)assert.equal(await page.evaluate(()=>localStorage.getItem('hqy.guide.NPC详情')),null,'先看故人不会用掉第一次结交活人的说明');
  assert.match(await $('.npc-timeline').innerText(),/已订正/);
  await $('.npc-correction').evaluate(el=>el.scrollIntoView({block:'center'}));
  await checkSize();await shot('故人-近来');
  await click('.npc-timeline-tools button');
  await tour('完整记录',['怎样往回查？']);
  await click('#sheet .sheet-close');
  await advance(14);await advance(15);
  assert.equal(await page.evaluate(()=>npcStoryExit(state,courtCurrents().at(-1).actor)),'冷宫');
  await page.evaluate(()=>UI.openSheet('查看暗流账'));
  await page.waitForTimeout(250);
  await checkSize();await shot('宫门案-处分');
  await $('.journal-day').evaluate(el=>el.scrollIntoView({block:'end'}));
  await shot('宫门案-追查');
  await click('#sheet .sheet-close');
  console.log('高宠身故后隔旬私访，读档取证及故人档案断言通过');
  await restore(first);
  await click('#palaceNewsClose');
  const passive=requests.length;
  for(let t=3;t<=6;t++){
    await advance(t,true,true);
    assert.equal(await $('.court-bulletin .court-subject').innerText(),'协理印');
    if(t===6)break;
    await shot('旁观-第'+(t+1)+'旬');
    await notices();
  }
  assert.match(await $('#palaceNewsBody').innerText(),/洗清干政之罪/);
  assert.equal(requests.length,passive);
  await shot('不插手-本旬新鲜事');
  await notices();
  await restore(first);
  await click('#palaceNewsClose');
  assert.equal(await page.evaluate(()=>state.turn),2);
  await advance(3);
  await act('destroy','趁她更衣时取出请印书底稿，撕碎后烧了。','你烧了请印书底稿，火盆里那半个花押红了一瞬，便黑了下去。',/毁去凭据/,'自由行动-毁证');
  await advance(4);await advance(5);await advance(6,true);
  assert.match(await $('#palaceNewsBody').innerText(),/无从坐实/);
  assert.equal(await page.evaluate(()=>!!state.npcs[courtCurrents()[0].actor].courtOfficeBar),false);
  await shot('毁证后-悬印');
  await notices();
  console.log('毁掉底稿后一案悬而未决，人物免于无证处分');
  await restore(first);
  await click('#palaceNewsClose');
  const target=await page.evaluate(()=>npcLifeName(courtCurrents().at(-1).victim));
  await act('warn','给'+target+'递一句话，千万不要在请印书上落花押。','送信的人带回了她暂不落笔的口信。',/递话示警/,'自由行动-示警');
  await advance(3,true);
  assert.match(await $('#palaceNewsBody').innerText(),/撕了请印书/);
  await shot('自由行动-拒署');
  await notices();
  await restore(first);
  await click('#palaceNewsClose');
  await ask(v,'姐姐别在请印书上落花押，防着她换页。','多亏你这句话，那支笔我不碰了。',true);
  await advance(3,true);
  assert.match(await $('#palaceNewsBody').innerText(),/撕了请印书/);
  await notices();
  console.log('自由行事或亲访递话，均实际改变下旬裁断，没有另起请求');
  // 主动布局、被人发难两种开场只检查教学，不发送对话。下一个场景从独立的旬首状态恢复。
  await page.evaluate(()=>UI.openSheet('布局'));
  await click('.sheet-snav button:text-is("把柄")');
  await tour('把柄',['出手前先看代价']);
  await click('#sheet .sheet-close');
  for(const defense of [false,true]){
    await page.evaluate(defense=>{
      const who=courtCurrents()[0].actor;
      const p={eventSource:who,scene:{state:'ongoing',who,line:'你说这半幅花押，究竟是谁留下的？'}};
      if(defense)bookSceneAgenda(p,{refs:[]},{schemeFire:[{who,methodName:'借印构陷',target:'恩宠',severity:1}]},'剧情');
      Game.openScene(p,
        {localOpening:true,intrigue:defense?null:{goal:'请她撤回呈文',npc:who}});
    },defense);
    assert.equal(await page.evaluate(()=>sceneCtx.scheme?.methodName||sceneCtx.intrigue?.goal),defense?'借印构陷':'请她撤回呈文');
    await tour(defense?'发难':'布局',[defense?'怎么替自己辩白？':'这一局由你先开口']);
    await restore(first);
    await click('#palaceNewsClose');
  }
  await page.setViewportSize({width:320,height:690});
  await page.evaluate(()=>{saveSettings({...loadSettings(),theme:'dark'});UI.openSheet('查看暗流账')});
  await page.waitForTimeout(350);await checkSize();await shot('暗流账-窄屏');
  await click('#sheet .sheet-close');
  await page.evaluate(()=>{
    state.protagonist.attributes.忌惮=4;
    state.palaceOffice={name:'份例核查'};
    state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:-3};
    resolveSchemeByModel({who:'裴贵嫔',methodName:'借印构陷',target:'恩宠',severity:1},'lose');
    Game.backHome();UI.updateStatusbar();
  });
  await tour('冷宫',['为什么出不了宫门？']);
  assert.equal(await $('#tbRank').innerText(),'冷宫');
  await page.evaluate(()=>{
    const loss=npcLifeBook().downfall.log.at(-1);
    UI.showPalaceNews([{kind:'暗流/败局/1',text:loss.reason+'。宠爱 −10，忌惮 −2。'+loss.warning}]);
  });
  await tour('受罚',['这一局输了什么？']);
  await click('#palaceNewsClose');
  await click('#tbRank');
  await tour('原位份',['为什么没有晋位窗口？']);
  assert.doesNotMatch(await $('#sheetBody').innerText(),/争取晋位|本旬开/);
  await click('#sheet .sheet-close');
  await click('#screen-main [data-tab="状态"]');
  await tour('状态',['两项数值怎么看？']);
  assert.match(await $('.court-standing').innerText(),/-13.*冷宫/);
  await click('#sheet .sheet-close');
  await page.evaluate(()=>UI.openSheet('核查宫务'));
  await tour('核查',['为何不能再核账？']);
  await click('#sheet .sheet-close');
  await page.evaluate(()=>UI.openSheet('查看暗流账'));
  await tour('处境',['从哪一步开始失势？']);
  await click('#sheet .sheet-close');
  await click('#hsOut');
  assert.ok(!await page.evaluate(()=>document.querySelector('#mapview').classList.contains('on')));
  await page.evaluate(()=>{
    resolveSchemeByModel({who:'裴贵嫔',methodName:'假证',target:'名声',severity:2},'lose');
    Game.showCourtEnding();
  });
  await page.waitForSelector('#butterflyEnding[open]');
  assert.match(await $('#butterflyEndingText').innerText(),/冷宫/);
  await tour('终章',['这一夜怎么往下读？']);
  await shot('失势');
  await click('#butterflyWakeNext');
  assert.match(await $('#butterflyEndingText').innerText(),/毒汤/);
  await shot('终章');
  await click('#butterflyWakeExit');
  await page.evaluate(()=>Game.loadSlot(SV.auto,true));
  await page.waitForSelector('#butterflyEnding[open]');
  assert.match(await $('#butterflyEndingText').innerText(),/毒汤/);
  console.log('冷宫禁行、毒汤两幕和自动档终章通过');
  }
  assert.deepEqual(errors,[]);
} catch(e){
  console.error(await page.evaluate(()=>typeof phase==='undefined'?{loaded:false}:({phase,turn:state?.turn,lines:sceneCtx?.lines?.slice(-3),dialog:document.body.innerText.slice(-260)})));
  console.error('请求',requests.length,'剩余回复',replies.length,'错误',errors);
  await shot('failure');throw e;
} finally {await browser.close()}
