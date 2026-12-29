import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const scripts=['content','rules','storage','model','ui','game'].map(f=>
  new vm.Script(readFileSync('js/'+f+'.js','utf8'),{filename:f+'.js'}));
const dev='dev.hongqiangyin-preview.pages.dev';
// 同一份合成名册，控制消息到达的时间。实际的路由、核收、落账和笔墨回执走网页代码。
function game({hostname=dev,ink=false}={}){
  const elements=new Map(),requests=[],settled=[];
  const $=id=>{
    if(!elements.has(id))elements.set(id,{textContent:'',innerHTML:'',style:{},classList:{add(){},remove(){},contains:()=>false},
      insertAdjacentHTML(_,t){this.innerHTML+=t}});
    return elements.get(id);
  };
  const context=vm.createContext({console,document:{documentElement:{dataset:{}},getElementById:$,querySelector:$,querySelectorAll:()=>[],addEventListener(){}},
    navigator:{},window:{addEventListener(){}},location:{hostname,search:''},localStorage:{getItem(){return null},setItem(){}},$,
    URL,AbortController,TextDecoder,crypto,setTimeout(){},clearTimeout(){},
    Trial:{scope:ink,usesInk:()=>ink,routeType:()=>'hui',routeModel:()=>'test-hui',refresh(){},endpoint:()=>'https://mock.invalid/api/trial/chat'},
    fetch(url,options){
      const data=JSON.parse(options.body);
      if(String(url).endsWith('/settle')){settled.push(data);return Promise.resolve(new Response('{}'))}
      return new Promise(resolve=>{
        requests.push({data,signal:options.signal,reply(patch,finish='stop',usage={prompt_tokens:1700,completion_tokens:511,prompt_cache_hit_tokens:365}){
          const content=typeof patch==='string'?patch:JSON.stringify({statePatch:patch});
          resolve(new Response(JSON.stringify({choices:[{finish_reason:finish,message:{content}}],usage,
            ...(ink?{inkCharge:2.31,inkReceipt:'test-receipt'}:{})}),{headers:{'Content-Type':'application/json'}}));
        }});
      });
    }
  });
  for(const script of scripts)script.runInContext(context);
  const run=source=>vm.runInContext(source,context);
  run(`
    let seed=20261220;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const A='祁妃',B='葛贵人',W='桑嫔';
    const person=(name,rank,traits,faction)=>({name,rank:rankWithGrade(rank),profile:{traits},known:true,lifeArc:{},favor:41,fear:39,faction});
    state={turn:0,time:{era:'元安',year:1,month:2,xun:'上旬'},energy:91,system:{shop:[]},protagonist:{name:'晏传音',rank:'嫔',attributes:{忌惮:22,体质:65}},
      npcs:{祁妃:person(A,'妃',['执拗'],'西宫'),葛贵人:person(B,'贵人',['耿直'],'东宫'),桑嫔:person(W,'嫔',['谨慎'],'南宫')},
      relationships:{皇帝:{type:'宠爱',value:10},桑嫔:{type:'好感',value:77}},npcMeets:{桑嫔:7},world:{residence:'留春苑'},schemes:[],factions:[],plots:[],pending:[],
      secrets:[{who:A,text:'她私下留着生辰帖，兄长没赴过北地',learned:false}]};
    state.npcs[A].lifeArc.office='宴仪协理';
    state.npcs[A].lifeArc.ties={[B]:-11};state.npcs[B].lifeArc.ties={[A]:-11};
    history=[];phase='FOCUS_SELECT';
    loadSettings=()=>({baseUrl:'https://mock.invalid/v1',apiKey:'local',model:'scene',otherModel:'writer'});
    UI.updateStatusbar=UI.flashDeltas=UI.showPalaceNews=syncActionState=queueActionAutosave=Game.seekPromotion=()=>{};
    UI.showBusy=()=>{throw new Error('不许占用前台加载')};
    npcLifePrepare({});npcLifeStage(null);npcLifeResolve();state.npcLife.finished=0;
    function advance(unread=false){
      const job=confirmNpcJournal(),before=xunSerial(state.time);
      state.turn++;state.time=advanceTime(state.time,fastPace(state));paceRememberDate(state,before);
      const book=npcLifePrepare(job?{draw:npcJournalDraw(job.seed),docket:job.draft.docket}:null);
      if(job){
        book.journalPending={turn:job.draft.turn,size:job.draft.people.length};
        if(job.ready)finishNpcJournal();
      }
      captureXunStart();
      if(!unread)book.briefingReadTurn=state.turn;
      Game._runNpcLife();
    }
    function pageFor(id=A){return UI.sheetPreviewLedger({id})}
    function at(id){return Object.values(state.npcs[id].activityByXun||{}).flat()}
  `);
  return {run,requests,settled,json:source=>JSON.parse(run('JSON.stringify('+source+')'))};
}
// 这些是测试输入，不加载进游戏。
const pair={祁妃:'她想让妹妹能自己选夫婿',葛贵人:'她已许诺替兄长促成这门亲事',
  经过:'祁妃当面退还庚帖，葛贵人拒绝接手，转身请媒人回了葛家。',交情:'结怨'};
const single={桑嫔:'她不想让父亲再替自己求人',经过:'桑嫔把父亲托人送来的请托书原封退了回去。'};
const all={npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,pair.经过,['葛贵人',pair.交情,'当面']],桑嫔:[single.桑嫔,single.经过]}};
const plan={pair:1,move:'设局',stake:'北军遗孤能否保住学籍',item:'赤缎保结',why:'争取军中旧部相助',
  act:'把对方认领的孤儿名字挪到逃军一栏',seen:'兵部递回赤缎保结，要两宫重新报出孩子的姓名',
  sign:'赤缎背面有两道针孔',next:'逼她自己撤名'};
test('合写限内测且必须有接口。看账、恢复旧档和未配置时不新发请求',()=>{
  for(const hostname of ['localhost','hongqiangyin.pages.dev','preview.hongqiangyin-preview.pages.dev']){
    const {run,requests}=game({hostname});
    assert.equal(run('beginNpcJournal()'),undefined);
    assert.equal(run('pageFor()'),'');
    assert.equal(requests.length,0);
  }
  const {run,requests}=game();
  assert.ok(run('pageFor().includes("journal-picker")'));
  assert.equal(run('loadSettings=()=>({});beginNpcJournal()'),undefined);
  assert.equal(requests.length,0);
});
test('歇下立即预取一次，取消不改档。确认后同一件事只结一次，双方看到各自的理由',async()=>{
  const {run,requests,json}=game();
  const before=run('JSON.stringify(state)'),prior=run('seed');
  run('var job=beginNpcJournal()');
  assert.equal(requests.length,1);
  assert.equal(run('beginNpcJournal()===job'),true);
  assert.equal(run('abortCtrl'),null);
  assert.equal(run('seed'),prior);
  const body=requests[0].data;
  assert.ok(body.max_tokens<=2300);
  assert.doesNotMatch(JSON.stringify(body),/兄长没赴过北地|晏传音/);
  assert.match(body.messages[1].content,/祁妃.*葛贵人/s);
  requests[0].reply({...all,relationships:{皇帝:{value:100}},npcs:{祁妃:{dead:true}},npcLifeChoice:{npc:'桑嫔'}});
  await run('job.promise');
  assert.equal(run('JSON.stringify(state)'),before);
  assert.equal(run('beginNpcJournal()===job'),true);
  run('advance()');
  assert.equal(requests.length,1);
  assert.equal(run('state.npcLife.journalStat.count'),3);
  assert.equal(run('courtTie(A,B)'),-19);
  assert.equal(run('courtTie(B,A)'),-19);
  assert.equal(run('state.relationships.皇帝.value'),10);
  assert.equal(run('state.npcs[A].dead'),undefined);
  assert.equal(run('state.npcLife.journals[0].rows.length'),2);
  assert.equal(run('npcLifeMeeting(A).opening'),pair.经过);
  assert.equal(run('npcLifeMeeting(B).opening'),pair.经过);
  assert.equal(run('npcJournalApply(job.draft,job.patch,{})'),0);
  assert.equal(run('courtTie(B,A)'),-19);
  assert.deepEqual(json('[at(A),at(B),at(W)]'),[[],[],[]]);
  assert.match(run('pageFor()'),/自己选夫婿.*退还庚帖.*葛贵人.*结怨/);
  assert.doesNotMatch(run('pageFor()'),/已许诺替兄长/);
  assert.match(run('pageFor(B)'),/已许诺替兄长.*退还庚帖/);
  assert.doesNotMatch(run('JSON.stringify(compactState(state,"拜访祁妃"))'),/自己选夫婿|已许诺替兄长|journals|journalStat/);
  assert.equal(run('at(A).length'),0);
  assert.equal(run('npcJournalRequest(45).messages[1].content.includes("自己选夫婿")'),true);
  assert.equal(requests.length,1);
});
test('迟到的合写不挡行动。旬首快照补上同一份既成近况，避开醒来后的精力变动',async()=>{
  const {run,requests,json}=game();
  run('var job=beginNpcJournal();advance()');
  assert.equal(run('phase'),'FOCUS_SELECT');
  assert.equal(run('state.npcLife.journalPending.turn'),0);
  assert.match(run('pageFor()'),/正在续写 3 人/);
  run('state.energy=52');
  requests[0].reply(all);
  await run('job.promise');
  assert.equal(run('state.energy'),52);
  assert.equal(run('safePoint.state.energy'),91);
  assert.deepEqual(json('safePoint.state.npcLife.journals'),json('state.npcLife.journals'));
  assert.equal(run('safePoint.state.npcLife.journalPending'),undefined);
  assert.equal(run('state.npcLife.journalStat.input'),1700);
  assert.match(run('pageFor()'),/3 \/ 3 人.*输入 1700.*输出 511.*缓存命中 365/);
  assert.equal(run('npcJournalJobs.size'),0);
  assert.equal(run('state.npcLife.resolved'),1);
});
test('晚到回复不跨档，不替退场者行动，改主意只撤与之有关的草稿',async()=>{
  for(const change of ['state.npcs[A].dead=true','state.npcs[A].lifeArc.rev=3','state.npcs[A].faction="中宫"']){
    const {run,requests}=game();
    run('var job=beginNpcJournal();'+change+';advance()');
    requests[0].reply(all);await run('job.promise');
    assert.equal(run('state.npcLife.journalStat.count'),1,change);
    assert.equal(run('courtTie(A,B)'),-11);
    assert.equal(run('npcJournalRecent(W).length'),1);
  }
  const {run,requests}=game();
  run('var job=beginNpcJournal();advance();cancelInFlight();state=cloneGameData(state);finishNpcJournal()');
  assert.equal(requests[0].signal.aborted,true);
  requests[0].reply(all);await run('job.promise');
  assert.equal(run('state.npcLife.journalStat.missed'),'读档中断');
  assert.equal(run('state.npcLife.journals'),undefined);
  assert.equal(run('courtTie(A,B)'),-11);
  assert.equal(requests.length,1);
});

function struggle(){
  const g=game();
  g.run(`
    Math.random=()=>0.1;
    state.turn=1;
    state.npcs[A].lifeArc.ties[B]=state.npcs[B].lifeArc.ties[A]=-25;
    state.relationships[A]={value:81};state.relationships[B]={value:72};
    const read=()=>npcLifeReadNews(npcLifeReadyNews());
    const step=proposal=>{
      const old=xunSerial(state.time);
      state.turn++;state.time=advanceTime(state.time);paceRememberDate(state,old);
      tickCourtRivalCase();npcLifePrepare();courtPlanRequest('旬首');npcLifeStage([],proposal);npcLifeResolve();
    };
    const base=${JSON.stringify(plan)};
    delete base.pair;base.who=A;base.target=B;
    step(base);read();
    const c=courtCurrents().at(-1);
    function say(who,line,reply='我听明白了。',tag){
      const d=planCourtCounsel(line,who,planCourtMove(line,who));
      return commitCourtCounsel(d,[{who:'npc',name:who,text:reply}],tag);
    }
  `);
  assert.equal(g.run('c.item'),'赤缎保结');
  return g;
}
test('不点案名也能从对话插手。挑拨只改变听者一侧，两边分别听话，不能靠复读刷分',()=>{
  const {run,json}=struggle();
  const before=json('[courtTie(A,B),courtTie(B,A)]');
  assert.match(run('say(A,"葛贵人欺人太甚，姐姐难道还忍得下？")'),/动了气/);
  const after=json('[courtTie(A,B),courtTie(B,A)]');
  assert.ok(after[0]<before[0]);
  assert.equal(after[1],before[1]);
  assert.match(run('say(A,"不能再忍，别让葛贵人踩到头上！")'),/没再改变/);
  assert.deepEqual(json('[courtTie(A,B),courtTie(B,A)]'),after);
  assert.match(run('say(B,"祁妃如此欺你，岂能忍，趁胜追击！")'),/动了气/);
  assert.ok(run('courtTie(B,A)')<before[1]);
  assert.equal(run('state.npcLife.counsels.length'),2);
  assert.equal(run('courtActions(c,B).includes("议和")'),false);
  assert.match(run('npcJournalRequest(9).messages[1].content'),/激将.*照此行动/);
  assert.match(run('pageFor("@me")'),/激将.*好感.*忌惮/);
  assert.doesNotMatch(run('pageFor(B)'),/葛贵人欺人太甚/);
  assert.equal(run('c.traces.length'),1);
});
test('同一句警告的分量取决于交情、忌惮和本人性情。拒绝、犹豫、听进去各自有回音',()=>{
  for(const [favor,fear,level,pattern] of [[5,1,0,/没听进去/],[9,20,1,/留了个心眼/],[81,20,2,/警告|警信/]]){
    const {run}=struggle();
    run(`state.relationships[B].value=${favor};state.protagonist.attributes.忌惮=${fear};
      sceneCtx={who:B,lines:[{who:'me',listener:B,text:'这份赤缎保结上有诈，小心！'},{who:'npc',name:B,text:'心里有数了。'}]};
      const rows=Game.sceneItemReviewRows(sceneCtx),d=courtCounselHearing(B,true,c,'示警');
      const fact={kind:'counsel',action:'示警',caseId:c.id,revision:c.trail.length,stage:d.level?'done':'refused',
        effective:true,npc:B,basis:'L1',line:'L2',source:'say'};
      const warn=dialogueCourtOptions(state,sceneCtx,B).find(x=>x.action==='warn');
      if(d.level===2)Object.assign(fact,warn,{kind:'court',executed:true});
      const report=settleDialogueCourt(state,sceneCtx,fact,rows);
    `);
    assert.equal(run('d.level'),level);
    assert.match(run('report'),pattern);
    assert.equal(run('sceneCtx.courtCaseId'),run('c.id'));
    assert.equal(run('strategyScene(state,sceneCtx).场景'),'暗流交涉');
    assert.equal(run('!!c.moves.warn'),level===2);
    assert.equal(run('state.npcLife.counsels.length'),1);
    run('step(null); const echoes=npcLifeReadyNews().filter(r=>r.kind.startsWith("递话/"))');
    assert.equal(run('echoes.length'),1);
    assert.match(run('echoes[0].text'),pattern);
    assert.ok(run('privateCourtNews(echoes[0].kind)'));
    assert.equal(run('at(B).filter(x=>x.storyKey?.startsWith("counsel/")).length'),0);
    run('read();npcLifeReadNews(echoes)');
    assert.equal(run('at(B).filter(x=>x.storyKey?.startsWith("counsel/")).length'),level===2?0:1);
    assert.equal(run('state.npcLife.counsels[0].heard'),3);
    assert.doesNotMatch(run('JSON.stringify(compactState(state,"宴席"))'),/心里有数了|没听进去/);
    assert.equal(run('sceneReplyArchive(state,B).some(x=>JSON.stringify(x).includes("心里有数了"))'),false);
  }
});
test('相助能改变双方声势，转而劝和不会叠加旧好处。没有铁证时双方可以讲和，有痕迹不能一笔勾销',()=>{
  const {run,json}=struggle();
  const start=json('c.edge');
  assert.match(run('say(B,"这回由我给你撑腰。")'),/有你撑腰/);
  assert.equal(run('c.edge[1]'),start[1]+2);
  run('say(B,"别再斗了，各退一步吧。"); say(A,"你也消消气，各退一步吧。")');
  assert.deepEqual(json('c.edge'),start);
  assert.equal(run('state.npcLife.counsels[0].superseded'),true);
  assert.equal(run('courtActions(c,A).includes("要挟")'),false);
  assert.equal(run('courtActions(c,A).includes("议和")'),false);
  run('c.traces=[]');
  assert.deepEqual(json('courtActions(c,B)'),['议和']);
  run('step(null)');
  assert.equal(run('c.trail.at(-1).title'),'议和');
  assert.ok(run('c.closed!=null'));
  assert.match(run('npcLifeReadyNews().map(r=>r.text).join("")'),/握手言和/);
});
test('拟稿、传闻、否定和未到场的人不改局势。问话不能当作主角承诺或意外毁证',()=>{
  const {run}=struggle();
  const before=run('JSON.stringify(state)');
  for(const line of ['她说我帮你作证。','听说祁妃要反击？','我不会帮你。','不要挑拨她们。','你想不想和解？','（心想，我替你出头）','改日再去替她说话']){
    assert.equal(run('planCourtCounsel('+JSON.stringify(line)+',B)?.kind||""'),'',line);
  }
  assert.match(run('UI.courtDraftLabel("给葛贵人递话，我给你撑腰")'),/相助.*葛贵人/);
  assert.equal(run('planCourtCounsel("我愿替你说话","宫女")'),undefined);
  assert.equal(run('JSON.stringify(state)'),before);
  assert.match(run('commitCourtCounsel(planCourtCounsel("给葛贵人递话，我给你撑腰"),[],null,{missed:true})'),/没能递到/);
  assert.equal(run('state.npcLife.counsels[0].failed'),true);
  assert.equal(run('courtCounselMemory(B)'),"");
  run('step(null);read()');
  assert.doesNotMatch(run('JSON.stringify(at(B))'),/没递到|我给你撑腰/);
});
test('含蓄的言语可以由同场模型听懂，但须对上玩家原话和本人本轮回复。模型不能定强度或替旁人应下',()=>{
  const {run}=struggle();
  run(`const input='不如让祁妃也有个台阶下。',answer='那这件事先放一放。';
    const tag={kind:'劝和',quote:'祁妃也有个台阶下',reply:'先放一放',level:99,who:A};
    const here=[{who:'npc',name:B,text:answer}];
    const guess=(lines,p)=>commitCourtCounsel(planCourtCounsel(input,B),lines,p);`);
  assert.equal(run('guess(here,{...tag,quote:"我叫你不要再争了"})'),'');
  assert.equal(run('guess([{who:"npc",name:A,text:answer}],tag)'),'');
  assert.equal(run('guess(here,{...tag,kind:"定罪"})'),'');
  assert.match(run('guess(here,tag)'),/不向祁妃下狠手/);
  assert.equal(run('state.npcLife.counsels[0].level'),2);
  assert.equal(run('state.npcLife.counsels[0].who'),'葛贵人');
  assert.equal(run('courtCurrents().length'),1);
});
test('向第三个人请援会作用在所帮的那一边。说情不替人签字或作证，改口不能刷分',()=>{
  const {run,json}=struggle();
  const edge=json('c.edge'),clues=json('c.traces');
  const line='请桑嫔为葛贵人说句话，这事关乎孩子的一辈子。';
  run('const aid=planCourtCounsel('+JSON.stringify(line)+')');
  assert.deepEqual(json('[aid.who,aid.rival,aid.kind]'),['桑嫔','葛贵人','请援']);
  for(const phrase of ['请桑嫔相助葛贵人。','我去找桑嫔帮一帮葛贵人。','让桑嫔替葛贵人出头。','请桑嫔帮葛贵人。']){
    const r=run('planCourtCounsel('+JSON.stringify(phrase)+')');
    assert.deepEqual([r?.who,r?.rival,r?.kind],['桑嫔','葛贵人','请援'],phrase);
  }
  assert.notEqual(run('planCourtCounsel("请求桑嫔替我说情。")?.kind'),'相助');
  assert.match(run('commitCourtCounsel(aid)'),/替葛贵人说情/);
  assert.equal(run('c.edge[1]'),edge[1]+2);
  assert.equal(run('c.edge[0]'),edge[0]);
  assert.equal(run('c.moves.testify'),undefined);
  assert.equal(run('c.ally')||null,null);
  assert.deepEqual(json('c.traces'),clues);
  assert.equal(run('courtTie(W,B)'),8);
  assert.equal(run('courtTie(B,W)'),0);
  assert.equal(run('planCourtCounsel("我为葛贵人说句话",B).kind'),'相助');
  assert.equal(run('planCourtCounsel("可别替葛贵人说话",W)?.kind||""'),'');
  assert.match(run('say(W,"请你替祁妃说句话。")'),/替祁妃说情/);
  assert.deepEqual(json('c.edge'),[edge[0]+2,edge[1]]);
  run('step(null);read()');
  assert.equal(run('at(B).filter(r=>r.storyKey?.startsWith("counsel/")).length'),0);
});
test('合写支持每人单独叙述一场交锋，双方各有下文。读档保留交集，恩怨只算一次',async()=>{
  const {run,requests,json}=game();
  run('var job=beginNpcJournal()');
  requests[0].reply({npcLife:{
    祁妃:['她要替妹妹留下退婚的余地','祁妃当面拒绝了葛贵人送来的庚帖。',['葛贵人','结怨','当面']],
    葛贵人:['她知道兄长不肯背上悔婚的骂名','葛贵人拦住祁妃，把退亲书一并还给了她。'],
    桑嫔:'桑嫔得知旧友在外求告无门，私下送还了她留作凭据的家书。'}});
  await run('job.promise');run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),3);
  assert.equal(run('courtTie(A,B)'),-19);
  assert.match(run('pageFor(A)'),/妹妹留下.*庚帖.*退亲书.*葛贵人/);
  assert.match(run('pageFor(B)'),/悔婚.*退亲书.*庚帖/);
  assert.doesNotMatch(run('pageFor(A)'),/悔婚的骂名/);
  assert.equal(run('npcLifeMeeting(W)')||null,null);
  assert.equal(run('state.npcs[W].lifeArc.observed'),undefined);
  assert.match(run('pageFor(W)'),/旧友.*家书/);
  const pages=json('state.npcLife.journals');
  run('normalizeNpcJournals(state,state.npcLife)');
  assert.deepEqual(json('state.npcLife.journals'),pages);
  assert.equal(run('courtTie(A,B)'),-19);
});
test('漏写、静止、越权和提前报出下一招的段落不混进近来。有效的另一人照常保留',async()=>{
  const {run,requests}=game();
  const proposed={npcLife:{祁妃:['急着要保住差事','她独坐沉思，一言不发。'],葛贵人:['母家熬不下去了','葛贵人已被打入冷宫。'],桑嫔:[single.桑嫔,single.经过]}};
  run('var job=beginNpcJournal()');requests[0].reply(proposed);await run('job.promise');run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('npcJournalRecent(A).length'),0);
  assert.equal(run('npcJournalRecent(B).length'),0);
  assert.match(run('pageFor(W)'),/请托书/);
  assert.equal(run('npcLifeEligible(B)'),true);
  const combined={statePatch:{courtPlan:plan,npcLife:{祁妃:['争一口气',plan.act],桑嫔:[single.桑嫔,single.经过]}}};
  assert.equal(run('Object.keys(parsePrivateLife('+JSON.stringify(JSON.stringify(combined))+').npcLife).join()'),'桑嫔');
  assert.equal(requests.length,1);
});
test('合写用量和笔墨按采用的回执结算。没确认、截断或全被拦下不扣，不另起补写',async()=>{
  for(const mode of ['ok','empty','truncated']){
    const {run,requests,settled}=game({ink:true});
    run('var job=beginNpcJournal()');
    assert.equal(requests.length,1);
    requests[0].reply(mode==='empty'?{}:all,mode==='truncated'?'length':'stop');
    await run('job.promise');
    assert.equal(settled.length,0);
    run('advance()');
    assert.equal(requests.length,1);
    assert.equal(settled.length,mode==='ok'?1:0);
    assert.equal(run('state.npcLife.journalStat.count'),mode==='ok'?3:0);
    if(mode!=='ok')assert.equal(run('state.npcLife.journalStat.ink'),undefined);
    assert.doesNotMatch(run('JSON.stringify(state)'),/test-receipt|mock.invalid/);
  }
});

test('模型写的当众交集只取可见经过。两人都等到点过记下了才入档，不能替她们公布私心',async()=>{
  const {run,requests}=game();
  const seen='祁妃当众退回庚帖，葛贵人转身把婚书递到了祁家长辈手里。';
  run('var job=beginNpcJournal()');
  requests[0].reply({npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,seen],桑嫔:['怕牵累旧友','桑嫔暗中安排旧友当众出面，自己没在场。']}});
  await run('job.promise');run('advance(true);const news=npcLifeReadyNews().filter(r=>r.kind==="六宫/当众")');
  assert.equal(run('news.length'),1);
  assert.equal(run('news[0].text'),seen);
  assert.doesNotMatch(run('npcMoveBrief()'),/自己选夫婿|已许诺替兄长|旧友/);
  assert.equal(run('at(A).length+at(B).length'),0);
  run('npcLifeReadNews(news);npcLifeReadNews(news)');
  for(const id of ['A','B']){
    assert.equal(run('at('+id+').length'),1);
    assert.equal(run('at('+id+')[0].text'),seen);
    assert.ok(run('at('+id+')[0].proof'));
  }
  assert.equal(run('at(W).length'),0);
});
test('劝和以后，同一份合写能让当众的结果直接接上私下回音，旁人只能看到自己的那部分',async()=>{
  const {run,requests}=game();
  run(`state.relationships[A]={value:90};
    const d=planCourtCounsel('你和葛贵人各退一步吧。',A);
    commitCourtCounsel(d,[{who:'npc',name:A,text:'我愿意看在你的面子上。'}]);
    var job=beginNpcJournal();`);
  const seen='祁妃当众撤回呈词，葛贵人交还了那张退亲书。';
  requests[0].reply({npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,seen]}});
  await run('job.promise');run('advance(true);const news=npcLifeReadyNews()');
  assert.equal(run('news.filter(r=>r.journalFact).length'),1);
  assert.match(run('news.find(r=>r.counsel===0).text'),/各退一步.*当众撤回呈词/);
  assert.doesNotMatch(run('npcMoveBrief()'),/看在你的面子上|各退一步/);
  run('npcLifeReadNews(news)');
  assert.match(run('at(A)[0].text'),/看在你的面子上/);
  assert.equal(run('at(B)[0].text'),seen);
  assert.equal(run('at(B)[0].source'),'宫中公报');
});
test('如果上旬劝住了人，合写不能让她当场又去栽赃。猜主角想法、未发生的赏罚和死讯一律不采纳',()=>{
  const {run}=game();
  run(`state.relationships[A]={value:90};
      commitCourtCounsel(planCourtCounsel('你和葛贵人各退一步吧。',A),[{who:'npc',name:A,text:'先收手。'}]);
      const draft=npcJournalRequest(3)`);
  assert.equal(run(`npcJournalRows(draft,{祁妃:['怕夜长梦多','祁妃栽赃葛贵人夺走了求亲的家书。']}).length`),0);
  for(const text of ['祁妃当众下令放逐了自己的旧部。','祁妃承认曾参与陷害葛贵人的把戏。','祁妃下令发配前来申冤的旧识。','祁妃今日被打入冷宫，禁足不见客。','祁妃猜到玩家想拉拢自己。','祁妃遇喜，今日大赏六宫。','祁妃殿中忽然传出薨逝的消息。','祁妃还要等等，暂时没有行动。']){
    assert.equal(run('npcJournalRows(draft,{祁妃:["她怕受人欺负",'+JSON.stringify(text)+']}).length'),0,text);
  }
});
test('当面叫到另一个人时，用本人的交情核对。原先在说话的人不能替她表态，寒暄不算挑拨',()=>{
  const {run}=game();
  run(`state.relationships[A]={value:8};state.relationships[B]={value:87};
    sceneCtx={who:A,cast:[A,B],lines:[{who:'me',listener:A,text:'（转向葛贵人）你和祁妃各退一步吧。'}]};
    const request={kind:'counsel',action:'劝和',rival:A,npc:B,source:'say',basis:'L1',line:'L2',stage:'done',effective:true};
    const reply={who:'npc',name:A,text:'让我替她答应。'};
    Game.dialogueAudience(sceneCtx,{listeners:[B]},[{type:'say',who:A}]);
    sceneCtx.lines.push(reply);
    const refused=settleDialogueCourt(state,sceneCtx,request,Game.sceneItemReviewRows(sceneCtx));`);
  assert.equal(run('refused'),'');
  assert.equal(run('courtTie(B,A)'),-11);
  assert.equal(run('sceneCtx.wantWho'),undefined);
  run(`sceneCtx.lines.pop();
    Game.dialogueAudience(sceneCtx,{listeners:[B]},[{type:'say',who:A},{type:'say',who:B}]);
    sceneCtx.lines.push({who:'npc',name:B,text:'我听到了。'});
    settleDialogueCourt(state,sceneCtx,request,Game.sceneItemReviewRows(sceneCtx));
    const d=state.npcLife.counsels.at(-1);`);
  assert.equal(run('sceneCtx.wantWho'),'葛贵人');
  assert.equal(run('d.who'),'葛贵人');
  assert.equal(run('d.rival'),'祁妃');
  assert.equal(run('d.favor'),87);
  assert.equal(run('d.level'),2);
  assert.equal(run('courtTie(B,A)'),-3);
  for(const line of ['小心脚下！','我站在廊下。','让我来帮你梳妆。','（我站起身）姐姐安好。'])
    assert.equal(run('planCourtCounsel('+JSON.stringify(line)+',A)?.kind'),undefined,line);
});
test('说“别再跟她争”只凭亲耳听见的对象和已读公报。两可时不按暗账猜想',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');
  const action='祁妃当众退回两家换过的庚帖，葛贵人当面撕了婚书。';
  requests[0].reply({npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,action]}});
  await run('job.promise');
  run(`advance(true);const ask=()=>planCourtCounsel('别再跟她争了，退一步吧。',A);`);
  assert.equal(run('ask().rival'),undefined);
  run('npcLifeReadNews(npcLifeReadyNews())');
  assert.equal(run('ask().rival'),'葛贵人');
  run(`sceneCtx={who:A,lines:[{who:'npc',name:A,text:'桑嫔又退了帖子。'}]}`);
  assert.equal(run('ask().rival'),'桑嫔');
  run(`sceneCtx.lines.push({who:'npc',name:A,text:'她的妹妹和葛贵人是旧识。'})`);
  assert.equal(run('ask().rival'),undefined);
});
test('两宫尚未交锋时已经听进劝，当旬不能另起一招害她。只在这两人真交锋时兑现之前的相助',()=>{
  const {run}=game();
  run(`state.turn=1;state.relationships[A]={value:90};
      const say=line=>commitCourtCounsel(planCourtCounsel(line,A),[{who:'npc',name:A,text:'知道了。'}]);
      say('先和葛贵人各退一步吧。');const d=courtDocket(2,npcJournalDraw(42));
      const pair=d.pairs.find(p=>p.a===A&&p.b===B);`);
  assert.ok(run('pair'));
  assert.ok(run('pair.moves.every(m=>m!=="要挟"&&m!=="设局")'));
  run(`say('葛贵人为难你，有我在，我给你撑腰！');state.turn=2;
    const c=courtOpenPlan(d,{pair,stake:'谁能保举兄长',item:'保举书'})`);
  assert.equal(run('c.edge[0]'),2);
  assert.equal(run('c.edge[1]'),0);
  assert.equal(run('c.traces.length'),0);
  assert.equal(run('state.npcLife.counsels[1].caseId'),run('c.id'));
  assert.equal(run('courtOpeningAdvice(A,B,2).length'),0);
});
test('第二位当事人也可以接上合写的公开下文，只引用亲自带回的答复，不把玩家原话当成她回的',async()=>{
  const {run,requests}=game();
  run(`state.relationships[B]={value:90};
    const d=planCourtCounsel('给葛贵人递话，祁妃的事就此揭过吧。');
    commitCourtCounsel(d,[],null,{delivered:'来人读出「祁妃的事就此揭过吧」。葛贵人托人回了句「我去撤回帖子」。'});
    var job=beginNpcJournal();`);
  assert.equal(run('state.npcLife.counsels[0].answer'),'我去撤回帖子');
  const action='祁妃当众收起庚帖，葛贵人让人撤回了请媒人到场的帖子。';
  requests[0].reply({npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,action]}});
  await run('job.promise');run('advance(true);const news=npcLifeReadyNews()');
  assert.equal(run('news.filter(x=>x.journalFact).length'),1);
  assert.match(run('news.find(x=>x.counsel===0).text'),/揭过吧」。她听进去了，托人回话「我去撤回帖子」。后来，祁妃/);
  run('npcLifeReadNews(news)');
  assert.equal(run('at(A)[0].text'),action);
  assert.equal(run('at(B).length'),1);
  assert.doesNotMatch(run('JSON.stringify(at(A))'),/揭过吧|我去撤回帖子/);
});
test('缺稿统计分清漏写和没有实际行动。私心里提到另一人不让她成为知情者',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');
  requests[0].reply({npcLife:{
    祁妃:['她不想把葛贵人牵扯进来','祁妃当众退回父亲的保举书，把兄长叫了回去。'],
    桑嫔:['熬出资历','桑嫔熬出资历，导致她和祁妃关系紧张。']
  }});
  await run('job.promise');run('advance(true)');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.match(run('pageFor()'),/没有交来个人近况 1 人/);
  assert.match(run('pageFor()'),/没有新行动 1 人/);
  assert.doesNotMatch(run('pageFor(B)'),/退回父亲/);
  run('npcLifeReadNews(npcLifeReadyNews())');
  assert.equal(run('at(B).length'),0);
  assert.doesNotMatch(run('JSON.stringify(at(A))'),/牵扯进来/);
});
test('听劝的一方不能主动加害，对手仍能出招。两篇都写过的同一段经过不重复显示',()=>{
  const {run}=game();
  run(`state.relationships[A]={value:90};
    commitCourtCounsel(planCourtCounsel('你和葛贵人各退一步吧。',A),[{who:'npc',name:A,text:'我会先收手。'}]);
    const draft=npcJournalRequest(11);
    const check=text=>npcJournalRows(draft,{祁妃:{私心:'她要保住母亲的名声',经过:text},葛贵人:['她不肯把原件给家人看',text]});
    const r=check('葛贵人当众威胁祁妃交出婚书，祁妃退回了聘礼。');`);
  assert.equal(run('r.length'),1);
  assert.equal(run('r[0].partner'),'葛贵人');
  assert.equal(run('r[0].motive'),'她不肯把原件给家人看。');
  assert.equal(run('check("祁妃当众威胁葛贵人交出婚书，葛贵人退回了聘礼。").length'),0);
  assert.equal(run('check("祁妃亲自上朝，葛贵人上前阻拦。").length'),0);
});
test('快速连过两旬只丢掉来不及的那一稿，已落实的劝说照样有回音，旧回包不能补改后来的局势',async()=>{
  const {run,requests}=game();
  run(`state.relationships[A]={value:10};
    commitCourtCounsel(planCourtCounsel('与葛贵人各退一步吧。',A),[{who:'npc',name:A,text:'让我再想想。'}]);
    var first=beginNpcJournal();advance(true);var next=beginNpcJournal();advance(true);`);
  assert.equal(requests.length,2);
  assert.equal(requests[0].signal.aborted,true);
  assert.equal(run('state.npcLife.journalStat.missed'),'已再过旬');
  assert.equal(run('state.npcLife.news.filter(r=>r.counsel===0).length'),1);
  requests[1].reply(all);
  await run('next.promise');
  const book=run('JSON.stringify(state.npcLife)');
  requests[0].reply({npcLife:all.npcLife,courtPlan:plan});
  await run('first.promise');
  assert.equal(run('JSON.stringify(state.npcLife)'),book);
  assert.equal(run('state.npcLife.journals.length'),1);
  assert.equal(run('state.npcLife.journals[0].turn'),1);
  assert.equal(run('npcJournalJobs.size'),0);
});
test('同一份合写只请确实听到话的人捎回音。私信不写进另一人或常规模型的背景，旬首回退仍然在',async()=>{
  const {run,requests}=game();
  run(`state.relationships[A]={value:90};
    const d=planCourtCounsel('你和葛贵人各退一步吧。',A);
    commitCourtCounsel(d,[{who:'npc',name:A,text:'我容她再想想。'}]);
    var job=beginNpcJournal();advance(true);`);
  const prompt=requests[0].data.messages.at(-1).content;
  const table=JSON.parse(prompt.split('\n').at(-1)).statePatch.npcLife;
  assert.ok(Object.hasOwn(table.祁妃,'回话'));
  assert.equal(Object.hasOwn(table.葛贵人,'回话'),false);
  const action='祁妃当众撤回荐书，葛贵人也交还了原稿。';
  requests[0].reply({npcLife:{
    祁妃:{私心:'她要保住老将军的名声',经过:action,回话:'这回依你，给她留条退路'},
    葛贵人:{私心:'若把原稿留下，兄长会追问',经过:action,回话:'我依你，明日再来。'}
  }});
  await run('job.promise');run('const heard=npcLifeReadyNews();');
  assert.equal(requests.length,1);
  assert.match(run('heard.find(x=>x.counsel===0).text'),/祁妃听进去了，捎来一句「这回依你，给她留条退路」。后来，祁妃当众/);
  assert.equal(run('safePoint.state.npcLife.counsels[0].later'),'这回依你，给她留条退路');
  assert.doesNotMatch(run('JSON.stringify(state.npcLife.journals)'),/留条退路|明日再来/);
  assert.doesNotMatch(run('pageFor(B)'),/留条退路|明日再来/);
  assert.equal(run('at(A).length'),0);
  run('normalizeNpcJournals(state,state.npcLife); npcLifeReadNews(heard)');
  assert.match(run('at(A)[0].text'),/留条退路/);
  assert.doesNotMatch(run('JSON.stringify(at(B))'),/留条退路/);
  assert.doesNotMatch(run('JSON.stringify(compactState(state,"宴席"))'),/留条退路/);
});
test('回话不能更改接受程度、承诺作证或传递秘密。无效回话不牵连人物本人合规的经过',async()=>{
  const {run,requests}=game();
  run(`state.protagonist.attributes.忌惮=1;
    const d=planCourtCounsel('各退一步吧，别和葛贵人斗了。',A);
    commitCourtCounsel(d,[{who:'npc',name:A,text:'这门亲事万万退不得。'}]);
    const r=state.npcLife.counsels[0];var job=beginNpcJournal();`);
  assert.equal(run('r.level'),0);
  assert.match(run('npcJournalReply(r,"不劳你再劝，我自有主意。")'),/不劳你再劝/);
  for(const text of ['我都依你，我替她签字作证。','你说得对。','我自有主意，圣上已把葛贵人打入冷宫。','不必你劝，我已查实她是凶手。','我不劳桑嫔操心。'])
    assert.equal(run('npcJournalReply(r,'+JSON.stringify(text)+')'),'',text);
  requests[0].reply({npcLife:{祁妃:{私心:pair.祁妃,经过:pair.经过,回话:'你说得对，我全听你的。'}}});
  await run('job.promise');run('advance(true)');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('r.later'),undefined);
  assert.match(run('npcLifeReadyNews().find(x=>x.counsel===0).text'),/没听进去.*万万退不得/);
});
test('公报订正发生那一旬的同一条传闻，不提前订正，不把同一物件的另一个猜测坐实',async()=>{
  const {run,requests,json}=game();
  const action='祁妃当众交回了母亲的婚书，葛贵人当面退还订金。';
  run(`const date=xunSerial(state.time);
    recordNpcActivity(A,${JSON.stringify(action)},'传闻',date);
    recordNpcActivity(A,'有人借那张婚书替父亲求官。','传闻',date);
    var job=beginNpcJournal()`);
  requests[0].reply({npcLife:{祁妃:{私心:'她看重妹妹的终身',经过:action}}});
  await run('job.promise');run('advance(true)');
  assert.deepEqual(json('at(A).map(e=>e.source)'),['传闻','传闻']);
  run('npcLifeReadNews(npcLifeReadyNews());npcLifeReadNews(npcLifeReadyNews());');
  const items=json('state.npcs[A].activityByXun[date]');
  assert.equal(items.length,2);
  assert.equal(items[0].source,'宫中公报');
  assert.ok(items[0].proof&&items[0].earlier&&items[0].corrected);
  run(`state.npcs[A].rumors=[{xun:serialTimeText(date),text:${JSON.stringify(action)}}];
    migrateNpcActivity(state.npcs[A])`);
  assert.equal(run('saveNpcActivity(state.npcs[A],date,'+JSON.stringify(action)+',"传闻")'),false);
  assert.deepEqual(json('state.npcs[A].activityByXun[date]'),items);
  assert.equal(items[1].source,'传闻');
  assert.equal(run('at(A).length'),2);
  assert.equal(run('at(B).length'),1);
});
test('隔了多旬再落笔，也能接回最后一次交锋的主语、缘由与结果。短期缓存不跨页和存档',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');requests[0].reply(all);
  await run('job.promise');run(`advance();
    const original=npcJournalRecent(A)[0];
    for(let i=1;i<9;i++)state.npcLife.journals.push({turn:i,size:3,rows:[]});
    state.turn=10;const line=npcJournalLine(A)`);
  assert.match(run('line'),/自己选夫婿.*早先已办 祁妃当面退还庚帖，葛贵人拒绝接手/);
  assert.equal(run('npcJournalRecent(A)[0].turn'),0);
  run('state.npcLife.journals=[]');
  assert.equal(run('npcJournalRecent(A).length'),0);
});
test('主角私下劝和不能被改写成对手在劝。省掉本人主语时在两边都能看见是谁动手',()=>{
  const {run}=game();
  run(`state.protagonist.attributes.忌惮=1;
    commitCourtCounsel(planCourtCounsel('你和葛贵人各退一步吧。',A));
    const draft=npcJournalRequest(12);
    const samples=text=>npcJournalRows(draft,{祁妃:{私心:'担心家人的名声受损',经过:text}});`);
  assert.match(run('draft.messages[1].content'),/主角私下劝祁妃与葛贵人和解/);
  assert.equal(run('samples("祁妃当众拒绝葛贵人的劝解，葛贵人转身离去。").length'),0);
  assert.equal(run('samples("私下把葛贵人送来的婚书退还原主。")[0].text'),'祁妃私下把葛贵人送来的婚书退还原主。');
  assert.equal(run('samples("葛贵人当面退还祁妃曾经写下的婚约。")[0].text'),'葛贵人当面退还祁妃曾经写下的婚约。');
});

test('交回重复前情后不追着再扣一回笔墨，下次只提示双方和结果，仍能拦住重演',async()=>{
  const {run,requests}=game();
  for(let i=0;i<3;i++){
    run('var job=beginNpcJournal()');
    assert.equal(requests.length,i+1);
    if(i===1)assert.match(run('npcJournalLine(A)'),/退还庚帖/);
    if(i===2){
      assert.match(run('npcJournalLine(A)'),/自己选夫婿.*牵涉葛贵人.*回了葛家.*新的一步/);
      assert.doesNotMatch(run('npcJournalLine(A)'),/退还庚帖/);
    }
    requests[i].reply(all);
    await run('job.promise');run('advance()');
    assert.equal(run('state.npcLife.journalStat.count'),i?0:3);
  }
  assert.equal(requests.length,3);
  assert.equal(run('state.npcLife.journalStat.reasons["重复前情"]'),3);
  assert.match(run('npcJournalRecent(A)[0].text'),/退还庚帖/);
});
test('幼儿年龄、称谓和第三人的身份要和名册相符，上一旬的主角不是回话中点名的妃嫔',()=>{
  const {run}=game();
  run("state.heirs=[{name:'小树',age:0,gender:'皇子',mother:A}];const draft=npcJournalRequest(0)");
  assert.equal(run("npcJournalChildMismatch('祁妃当众护住刚满周岁的皇子。',[A])"),true);
  assert.equal(run("npcJournalChildMismatch('祁妃当众护住三岁的皇子。',[A])"),true);
  assert.equal(run("npcJournalChildMismatch('祁妃当众护住皇子。',[A])"),false);
  assert.equal(run("npcJournalChildMismatch('葛贵人当众护住她的皇子。',[B])"),true);
  run("state.heirs[0].age=1");
  assert.equal(run("npcJournalChildMismatch('祁妃当众护住刚满周岁的皇子。',[A])"),false);
  assert.equal(run("npcJournalChildMismatch('祁妃当众护住刚满周岁的公主。',[A])"),true);
  const answer="({who:A,rival:B,input:'她若再为难你，我替你出头。',level:2})";
  assert.equal(run('npcJournalReply('+answer+',"多谢你，葛贵人既不肯，我会想法子。")'),'');
  assert.equal(run('npcJournalReply('+answer+',"多谢你相护，我就不再退让了。")'),'多谢你相护，我就不再退让了');
});
test('一句话里有暗留的手脚，即使写了当众也不能播报。省略主语的行动仍能看清经手人',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');
  requests[0].reply({npcLife:{
    祁妃:{私心:'想让妹妹自己做主',经过:'表面当众把婚书交给葛贵人，暗在夹层里留了回信。'},
    桑嫔:{私心:'怕这件事连累父亲',经过:'屏退左右，将葛贵人带来的求援书锁进匣子。'}
  }});
  await run('job.promise');run('advance(true)');
  assert.equal(run('state.npcLife.journalStat.count'),2);
  assert.match(run('npcJournalRecent(W)[0].text'),/^桑嫔屏退左右/);
  assert.match(run('npcJournalRecent(A)[0].text'),/^祁妃表面/);
  assert.doesNotMatch(run('JSON.stringify([npcLifeReadyNews(),npcLifeMeeting(A),npcLifeMeeting(W)])'),/夹层|锁进匣子/);
});
test('晋位沿用同一个人。送往下旬的双方前情都用新称谓，账上当时怎么叫仍照旧',async()=>{
  const {run,requests}=game();
  run("state.npcs[A].realName='祁伊人';var job=beginNpcJournal()");
  requests[0].reply(all);
  await run('job.promise');run("advance();state.npcs[A].rank=rankWithGrade('贵妃');state.npcs[A].lifeArc.rankChanged=true;");
  assert.equal(run("npcLifeName(A)"),'祁贵妃');
  assert.match(run("npcJournalLine(B)"),/祁贵妃当面退还庚帖/);
  assert.doesNotMatch(run("npcJournalLine(A)"),/祁妃当面/);
  assert.match(run("pageFor(A)"),/祁妃当面退还庚帖/);
  run("var job=beginNpcJournal()");
  requests[1].reply({npcLife:{祁贵妃:['她怕葛家再上门逼婚','祁贵妃交还当年借过的旧印，葛贵人亲自收回。']}});
  await run('job.promise');run("advance();state.npcs[A].rank=rankWithGrade('皇贵妃');");
  assert.equal(run("state.npcLife.journals.at(-1).names[A]"),'祁贵妃');
  assert.match(run("npcJournalLine(A)"),/皇贵妃交还/);
  assert.match(run("npcJournalLine(B)"),/皇贵妃交还/);
});
test('省去称谓和修饰语的重述也不能算新一步。真的改口、转交和退还仍可承接',()=>{
  const {run}=game();
  run("const prior={others:[B],text:'祁妃因母家的事被当众驳回，转头向葛贵人哭诉求援，却遭葛贵人冷眼避开。'}");
  assert.equal(run("npcJournalRepeats(A,prior,'祁妃因被驳回，转头向葛贵人哭诉求助遭冷眼避开。')"),true);
  assert.equal(run("npcJournalRepeats(A,prior,'祁妃转头向葛贵人哭诉求援，葛贵人终于改口，收下了她的家书。')"),false);
  assert.equal(run("npcJournalRepeats(A,prior,'祁妃失望至极，亲手把母亲留下的婚书还给了媒人。')"),false);
});
test('谋划选中一行仍须按人名对准双方，不能用经手人或出手人自己的名字调包。退回动作也不制造罪证',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');
  requests[0].reply(all);
  await run('job.promise');run("advance();var next=beginNpcJournal();const d=next.draft.docket");
  assert.ok(run("d.pairs.length"));
  const text=requests[1].data.messages.at(-1).content;
  const prompt=JSON.parse(text.split('\n').at(-1)).statePatch;
  assert.match(text,/前情，已经结束.*此刻的处境.*六宫谋划.*pair选一行.*第一人出招.*出手人全称.*物件名/s);
  assert.match(text,/courtPlan各栏只能写这一行的妃嫔.*act开头照抄本行第一位出手人全称/);
  assert.equal(text.split(pair.经过).length,2);
  assert.equal(prompt.courtPlan.pair,'');
  assert.equal(prompt.courtPlan.move,'');
  assert.equal(prompt.courtPlan.who,undefined);
  assert.equal(prompt.courtPlan.target,undefined);
  assert.match(run("courtPlanPrompt({...d,pairs:[{a:A,b:B,w:W,moves:['结盟','设局']}]},null,false,true)"),
    /1[.] 祁妃对葛贵人，经手人桑嫔.*可选 结盟、设局/);
  run('const battle={...'+JSON.stringify(plan)+',who:A,target:B};delete battle.pair;const list={pairs:[{a:A,b:B,w:W,moves:["设局"]}]}');
  const prep=t=>'checkCourtPlan({...battle,act:'+JSON.stringify(t)+'},list,null)';
  assert.equal(run(prep('祁妃仿对手笔迹，在赤缎保结上写入逃将的名字。')+'.reject'),undefined);
  for(const t of ['桑嫔假意愿将赤缎保结呈给葛贵人，实则暗中调包。','葛贵人冒签了保结，暗中替换掉逃军姓名。','伪造旧名册的印信，把冒领一事嫁祸给祁妃。']){
    assert.match(run(prep(t)+'.reject'),/出手人不符/);
    assert.equal(run(prep(t)+'.plan'),undefined);
  }
  for(const item of ['一纸伪作江南旧事请帖','冒签的举荐书','藏毒的手帕']){
    const result=run('checkCourtPlan({...battle,item:'+JSON.stringify(item)+'},list,null)');
    assert.ok(result.reject);
    assert.equal(result.subject,undefined);
  }
  assert.equal(run('courtCurrents().length'),0);
  requests[1].reply(all);await run('next.promise');
});
test('同一旬不能只把一句话换个名字发给全宫，含糊地拒见所有人也不算推进',()=>{
  const {run}=game();
  run("const q=npcJournalRows(npcJournalRequest(10),{祁妃:['母亲逼婚。','祁妃让人退回了母亲的信，当场撕了庚帖。'],葛贵人:['不肯悔婚。','葛贵人让人退回了母亲的信，当场撕了庚帖。'],桑嫔:['她不肯站队。','桑嫔称病拒见任何试探之人，只求保全自身。']});");
  assert.equal(run("q.length"),1);
});
test('合写名册放在提案外层也要逐人验收。内外两张名册不能叠加，不接受夹带的结算或提前写出的提案',async()=>{
  const {run,requests}=game();
  run('var job=beginNpcJournal()');
  const raw={
    statePatch:{courtPlan:plan,'protagonist.attributes.忌惮':-2},
    npcLife:{桑嫔:{私心:single.桑嫔,经过:single.经过},祁妃:{私心:pair.祁妃,经过:plan.act}}
  };
  requests[0].reply(JSON.stringify(raw));await run('job.promise');run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('state.npcLife.journals[0].rows[0].who'),'桑嫔');
  assert.equal(run('state.protagonist.attributes.忌惮'),22);
  raw.statePatch.npcLife={葛贵人:{私心:pair.葛贵人,经过:pair.经过}};
  assert.equal(run('Object.keys(parsePrivateLife('+JSON.stringify(JSON.stringify(raw))+').npcLife).join()'),'葛贵人');
});
test('合写后又抄了一次空栏，保留原句逐条验收。不能改对白、跨人借话、挽回空提案或绕过处分核对',async()=>{
  const {run,requests,settled}=game({ink:true});
  const say='她答「这两个字是 "经过":"来信","经过":""。」';
  const raw='{"statePatch":{"courtPlan":{"act":"抢先递状","act":""},"npcLife":{'+
    '"桑嫔":{"私心":"'+single.桑嫔+'","私心":" ","经过":"'+single.经过+'","经过":"","经过":""},'+
    '"葛贵人":{"私心":'+JSON.stringify(say)+',"经过":"葛贵人获封贵妃，皇帝下诏褒奖。","经过":""},'+
    '"祁妃":{"私心":"家里答应了这门亲事。","经过":""}}}}';
  const decode='parsePrivateLife('+JSON.stringify(raw)+')';
  const result=run(decode);
  assert.equal(result.npcLife.桑嫔.经过,single.经过);
  assert.equal(result.npcLife.桑嫔.私心,single.桑嫔);
  assert.equal(result.npcLife.葛贵人.私心,say);
  assert.equal(result.npcLife.祁妃.经过,'');
  assert.equal(result.courtPlan.act,'');
  assert.equal(run('journalOmitBlankCopies(\'{"回话":"前一句","回话":"改后一句"}\')'),'{"回话":"前一句","回话":"改后一句"}');
  assert.equal(game({hostname:'hongqiangyin.pages.dev'}).run(decode+'.npcLife.桑嫔.经过'),'');
  run('var job=beginNpcJournal()');
  requests[0].reply(raw);await run('job.promise');run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('state.npcLife.journals[0].rows[0].text'),single.经过);
  assert.equal(requests.length,1);
  assert.equal(settled.length,1);
});
test('近况没有写清人物，合格的私话仍在，按一次实际采用结算。私话不替另一人留下记录',async()=>{
  const {run,requests,settled}=game({ink:true});
  run("state.npcs[B].rank=rankWithGrade('才人');state.npcs[B].name='葛才人';state.protagonist.attributes.忌惮=2;commitCourtCounsel(planCourtCounsel('你和葛才人各退一步吧。',A));var job=beginNpcJournal();advance(true)");
  requests[0].reply({npcLife:{祁妃:{私心:'想保住这次面陈的机会。',经过:'祁妃当众拒和才人与解，坚持守在殿外。',回话:'我偏要争个明白，别再劝了。'}}});
  await run('job.promise');
  assert.equal(run('state.npcLife.journalStat.count'),0);
  assert.equal(run('state.npcLife.journalStat.answers'),1);
  assert.equal(run('state.npcLife.journalStat.reasons["指代不清"]'),1);
  assert.equal(requests.length,1);
  assert.equal(settled.length,1);
  assert.equal(run('safePoint.state.npcLife.counsels[0].later'),'我偏要争个明白，别再劝了');
  assert.match(run('UI.journalUsage()'),/另收回话 1 人/);
  assert.doesNotMatch(run('JSON.stringify(npcLifeReadyNews())'),/拒和才人与解/);
  assert.doesNotMatch(run('pageFor(B)'),/我偏要争个明白/);
  run('normalizeNpcJournals(state,state.npcLife);npcLifeReadNews(npcLifeReadyNews())');
  assert.equal(run('state.npcLife.journalStat.answers'),1);
  assert.match(run('JSON.stringify(at(A))'),/没听进去.*我偏要争个明白/);
  assert.equal(run('at(B).length'),0);
});
test('不能把玩家给她撑腰倒写成她答应给旁人撑腰，更不能由此误加二人交情',()=>{
  const {run}=game();
  run("commitCourtCounsel(planCourtCounsel('葛贵人若再为难你，我替你出头。',A));const q=npcJournalRows(npcJournalRequest(10),{祁妃:{私心:'不肯向葛贵人低头',经过:'祁妃私下应允撑腰，于画案前以新图暗指葛贵人退让。'}});");
  assert.equal(run("q.length"),0);
  assert.equal(run("courtTie(A,B)"),-11);
});

test('身后覆核把验过原件的人写清楚，旧档的第一人称也不会像故人在说话',()=>{
  const {run}=game();
  run(`
    const witness='传问发生在登记之前',q={id:'inquiry',kind:'free',trail:[],edge:[0,0],moves:{},traces:[{index:1,holder:W,sign:witness}],
      item:'请托书',actor:A,victim:B,deceased:B,witness:W,hazard:{index:1},inquest:{level:1,step:1}};
    state.npcLife.currents=[q];tickCourtInquiry(q);
    const checked=q.trail.at(-1);
  `);
  assert.match(run('checked.fact'),/^桑嫔核对了原件，发现传问发生在登记之前。/);
  assert.doesNotMatch(run('checked.notice'),/传问发生在登记之前/);
  assert.match(run('checked.tip.line'),/^我亲手核对过/);
  run("checked.fact=checked.tip.line+'。'+checked.notice");
  assert.match(run('pageFor(B)'),/桑嫔说「我亲手核对过，传问发生在登记之前。」尚宫局/);
  assert.deepEqual(run('at(B).length'),0);
});

test('不能对调两人的名字重演同一幕、换第三人再来一回，或凭空换得帝王的赏罚',()=>{
  const {run}=game();
  const rows=[['祁妃','葛贵人'],['葛贵人','祁妃'],['桑嫔','祁妃']];
  const echoes=Object.fromEntries(rows.map(([p,t])=>[p,['母亲在外受了欺侮',p+'私下求见'+t+'商议退路，被拒后转而同情旧友，愿与其共守中宫规矩。']]));
  assert.equal(run('npcJournalRows(npcJournalRequest(10),'+JSON.stringify(echoes)+').length'),1);
  run("const grant=line=>npcJournalRows(npcJournalRequest(10),{祁妃:['要替母亲求个公道',line]})");
  for(const line of ['祁妃当众斥责葛贵人多管闲事，自己却得皇上赐下戏本一份。','祁妃斥退葛贵人，令其闭门养病。','祁妃命葛贵人转达圣意，令其护住幼子。','祁妃悄悄拒绝了东宫太子派人送来的请帖。']){
    assert.equal(run('grant('+JSON.stringify(line)+').length'),0);
  }
  assert.equal(run("grant('祁妃当众退回了先帝赐给母亲的旧玉佩，换回了她的亲笔信。').length"),1);
});

test('未决的玉佩转手不能换个简称偷跑。经手人的独立回话仍可采纳，旁人的同类物件不受牵连',()=>{
  const {run,json}=game();
  run(`const draft=npcJournalRequest(2);
    draft.docket={pairs:[{a:A,b:B,w:W}]};
    const next={who:A,target:B,item:'半块断裂的玉佩',move:'结盟',act:'祁妃悄悄塞给桑嫔半块断裂的玉佩'};
    const notes={桑嫔:{私心:'想保住妹妹的婚事',经过:'桑嫔当众收下祁妃的玉佩，答应在保书上签字。'},
      葛贵人:{私心:'母亲不肯认下她的亲事',经过:'葛贵人把自己订亲的玉佩退回家去。'}};
    const omitted=new Map(),allowed=npcJournalRows(draft,notes,omitted,next);
    const separated=lines=>parsePrivateLife(JSON.stringify({statePatch:{npcLife:lines,courtPlan:next}})).npcLife;
    const reply='你放心，我心里有数。';
    const revised=separated({桑嫔:{...notes[W],经过:next.act,回话:reply},葛贵人:{...notes[B],回话:next.act}});
  `);
  assert.deepEqual(json('allowed.map(r=>r.who)'),['葛贵人']);
  assert.equal(run('omitted.get(W)'),'与待判的行动重合');
  assert.deepEqual(json('revised[W]'),{回话:'你放心，我心里有数。'});
  assert.deepEqual(json('revised[B]'),json('notes[B]'));
});

test('听闻后退避和暂时搁置不能凑数，真的拒绝、退回东西后再离开仍有分量',()=>{
  const {run,json}=game();
  run(`const checked=npcJournalRows(npcJournalRequest(2),{
    祁妃:['不肯为人出面','祁妃听闻争执只默默退去避风头。'],
    葛贵人:['怕坏了名声','葛贵人查阅名册后把此事暂且搁置。'],
    桑嫔:['她认定不能再护短','桑嫔把兄长的请托书退回去，默默退去。']
  });`);
  assert.deepEqual(json('checked.map(x=>x.who)'),['桑嫔']);
});

test('交东西不等于栽赃，神色不能拿来作证。实物留图，实物的收件簿仍可誊抄',()=>{
  const {run}=game();
  run(`const proposal=${JSON.stringify(plan)},d={pairs:[{a:A,b:B,w:W,moves:['设局']}]};
    const handoff=checkCourtPlan({...proposal,act:'祁妃把保结塞给桑嫔，请她当众查验。'},d);
    const trick=checkCourtPlan({...proposal,act:'祁妃将葛贵人的假签押塞给桑嫔，请她送去查验。',sign:'桑嫔指尖微颤，祁妃眼角泛起冷笑。'},d);
    const fine=checkCourtPlan({...proposal,sign:'封边里藏有一排旧针眼'},d);`);
  assert.match(run('handoff.reject'),/交接/);
  assert.equal(run('trick.reject'),undefined);
  assert.equal(run('trick.sign'),'');
  assert.equal(run('fine.sign'),'封边里藏有一排旧针眼');
  assert.equal(run("courtProofCopy({item:'半块染油酥饼'})"),'验样图');
  assert.equal(run("courtProofCopy({item:'送饼名簿'})"),'副本');
});
test('保举可以被当面退回，妃嫔不会直接给旧部授官或发落朝臣',()=>{
  const {run,json}=game();
  run(`const allowed=npcJournalRows(npcJournalRequest(3),{
    祁妃:['她想保举兄长','祁妃递了荐书，兄长即刻获得虚衔。'],
    葛贵人:['担心旧部连累母亲','葛贵人呈交旧部名单，旧部即刻离京去职。'],
    桑嫔:['想为兄长谋出路','桑嫔替兄长求职，祁妃当面退回荐书。']
  });`);
  assert.deepEqual(json('allowed.map(x=>x.who)'),['桑嫔']);
});
test('歇下只带牵挂的题目，过滤同义的泛泛心愿。幕后的细节不能出现在名册或公报里',()=>{
  const {run}=game();
  run(`state.secrets=[
      {who:A,text:'有人动过祁妃的生辰帖，压在药柜下。'},
      {who:A,text:'祁妃与太医在三更时私下见面。'},
      {who:A,text:'兄长谋了官职。',used:true}];
    state.npcs[A].hidden={当前目标:'熬出资历'};
    state.npcs[A].arc='眼下的心思：护住母家的前程，还没寻着由头';
    const story=npcJournalRequest(8);
    const brief=story.people.find(p=>p.id===A).line;`);
  assert.match(run('brief'),/牵挂 生辰帖、太医.*护住母家的前程/);
  assert.doesNotMatch(run('story.messages.at(-1).content'),/三更|药柜|有人动过|官职|熬出资历|还没寻着由头/);
  assert.equal(run('npcLifeReadyNews().length'),0);
  assert.equal(run('state.secrets.some(x=>x.learned)'),false);
});

test('过夜删掉前一行，旧行号仍跟原人。另一位经手人、改了主意或多出的裁定不能代原案结算',()=>{
  const {run}=game();
  run(`const first={a:B,b:A,w:W,moves:['设局']},second={a:A,b:B,w:W,moves:['设局']};
    const draft={people:[A,B,W].map(id=>({id,name:npcLifeName(id)})),docket:{turn:2,pairs:[first,second]}};
    const propose=(pair,extra={})=>{
      const d=state.npcLife.deliberation={turn:2,pairs:[pair]};
      const attached=npcJournalPlan(draft,{...${JSON.stringify(plan)},pair:2,...extra});
      return attached?checkCourtPlan(d.proposal,d):null;
    };`);
  assert.equal(run('propose(second).pair.a'),'祁妃');
  assert.equal(run('propose(second).pair.b'),'葛贵人');
  assert.equal(run("propose({...second,w:'另一人'})"),null);
  assert.equal(run("propose(second,{target:W}).reject"),'当事人不合');
  assert.equal(run('propose(second,{result:"成功"}).reject'),'越权裁定');
  assert.equal(run('draft.people[0].stale=true;propose(second)'),null);
});
test('她先婉拒一人，再向另一人求助。第三人能看见交集，读档后依然只给真正交手的两人记旧怨',async()=>{
  const {run,requests,json}=game();
  run('var job=beginNpcJournal()');
  requests[0].reply({npcLife:{
    祁妃:{私心:'她得保住妹妹亲自选婿的机会。',经过:'祁妃当面婉拒桑嫔的试探，转身寻葛贵人替妹妹说情。',来往:['桑嫔','结怨','当面']}
  }});
  await run('job.promise');run('advance()');
  assert.deepEqual(json('[courtTie(A,W),courtTie(W,A),courtTie(A,B),courtTie(B,W)]'),[-8,-8,-11,0]);
  run('const lines=()=>[A,W,B].map(id=>npcJournalSide(state.npcLife.journals[0].rows[0],id))');
  assert.deepEqual(json('lines().map(x=>[x.other,x.tie])'),[['桑嫔','结怨'],['祁妃','结怨'],['祁妃',null]]);
  assert.match(run('pageFor(A)'),/桑嫔 · 结怨/);
  assert.doesNotMatch(run('pageFor(B)'),/结怨/);
  const copy=json('state.npcLife.journals');
  run('normalizeNpcJournals(state,state.npcLife)');
  assert.deepEqual(json('state.npcLife.journals'),copy);
  assert.deepEqual(json('[courtTie(A,W),courtTie(A,B)]'),[-8,-11]);
  run("state.npcLife.journals[0].rows[0].tieWith='退场者';normalizeNpcJournals(state,state.npcLife)");
  assert.equal(run("lines().some(x=>x.tie)"),false);
  assert.equal(run("npcJournalRows(npcJournalRequest(23),{祁妃:['护着这份交情','祁妃拒绝告发葛贵人，退回了状纸。']})[0].tie"),undefined);
});
test('只看见别人递信不算自己出手。真拦下信件和当面退回则能接着往下写',()=>{
  const {run,json}=game();
  run(`const kept=npcJournalRows(npcJournalRequest(89),{
    祁妃:['她不肯得罪贵人','祁妃在廊下驻足，亲眼看见宫人偷偷传递家书，心中默记未动。'],
    葛贵人:['不想连累母家','葛贵人见到有人递送密信，一言不发，扯住来人将信退回。'],
    桑嫔:['想控制尚宫局','桑嫔当众命人把祁妃列入重点考察组，暂停一切活动。']
  });`);
  assert.deepEqual(json('kept.map(x=>x.who)'),['葛贵人']);
});
test('退场人物不能复活。有效的回话和当事人本人的近况分开审，退稿归明缘由，不计漏写',async()=>{
  const {run,requests}=game();
  run("state.world.dowager=null;state.protagonist.attributes.忌惮=2;commitCourtCounsel(planCourtCounsel('你同葛贵人各退一步吧。',A));var job=beginNpcJournal()");
  requests[0].reply({courtPlan:plan,npcLife:{
    祁妃:{私心:'不想连累兄长',经过:'祁妃亲自去向太后求情。',回话:'我自有分寸，不必劳烦。'},
    葛贵人:{私心:'她想保护妹妹',经过:plan.act},
    桑嫔:{私心:single.桑嫔,经过:single.经过,回话:'太后劝我依你。'}
  }});
  await run('job.promise');
  assert.equal(run('job.patch.npcLife[W].回话'),undefined);
  assert.equal(run('job.patch.npcLife[A].经过'),undefined);
  run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('state.npcLife.journalStat.answers'),1);
  assert.equal(run('state.npcLife.journalStat.reasons["与在场人物或事实不符"]'),1);
  assert.equal(run('state.npcLife.journalStat.reasons["与待判的行动重合"]'),1);
  assert.doesNotMatch(run('JSON.stringify(state.npcLife.journals)'),/太后|逃军/);
});
test('当面不听劝，合写不能在第三人前替她允诺让路。自己的回绝和对手主动退让分别保留',async()=>{
  const {run,requests}=game();
  run("state.protagonist.attributes.忌惮=2;commitCourtCounsel(planCourtCounsel('你与葛贵人各退一步吧。',A));var job=beginNpcJournal()");
  requests[0].reply({npcLife:{
    祁妃:{私心:'不愿损害自己的清誉',回话:'我自有分寸，不必你替我做主。',经过:'当众向桑嫔提及葛贵人劳苦却遭冷遇，并直言祁妃愿让路以全大局。'},
    葛贵人:{私心:'怕耽搁妹妹的亲事',经过:'葛贵人愿意退一步，当面把庚帖交还祁妃。'}
  }});
  await run('job.promise');run('advance()');
  assert.equal(run('state.npcLife.journalStat.count'),1);
  assert.equal(run('state.npcLife.journalStat.reasons["与当场回应不符"]'),1);
  assert.equal(run('state.npcLife.journals[0].rows[0].who'),'葛贵人');
  assert.equal(run('state.npcLife.counsels[0].later'),'我自有分寸，不必你替我做主');
  assert.equal(run('courtDeclinedTruce(state.npcLife.counsels[0],"祁妃说她不愿退让。")'),false);
});

test('同一份合写里，下一人的两栏错放进上一人名下。只按歇下时的名册拆开，逐人审查且只结一次笔墨',async()=>{
  const {run,requests,settled,json}=game({ink:true});
  run("commitCourtCounsel(planCourtCounsel('我给你撑腰。',W));var job=beginNpcJournal()");
  requests[0].reply({npcLife:{
    祁妃:{私心:'她怕父亲擅改妹妹亲事',经过:'祁妃把媒人拦在宫门外，退回了两家的庚帖。',
      葛贵人:{私心:'怕耽误兄长前程',经过:'葛贵人请皇上直接给兄长授官，皇上当即应允并赐婚。',
        桑嫔:{私心:single.桑嫔,经过:single.经过,回话:'有你撑腰，我放心多了。'}}}
  }});
  await run('job.promise');
  assert.deepEqual(json('Object.keys(job.patch.npcLife)'),['祁妃','葛贵人','桑嫔']);
  assert.equal(run('job.patch.npcLife[A][B]'),undefined);
  run('advance()');
  assert.equal(requests.length,1);
  assert.equal(settled.length,1);
  assert.deepEqual(json('state.npcLife.journals.at(-1).rows.map(r=>r.who)'),['祁妃','桑嫔']);
  assert.equal(run('state.npcLife.journalStat.answers'),1);
  assert.equal(run('state.npcLife.journalStat.count'),2);
  assert.doesNotMatch(run('pageFor(A)'),/有你撑腰，我放心多了|父亲托人送来|赐婚/);
  assert.match(run('pageFor(W)'),/父亲托人送来/);
});

test('错层名册不吸收另一份补丁、他人的私话、局外人和重复名字。同名优先保留原行',()=>{
  const {run,json}=game();
  run(`
    const list=npcJournalRequest(8).people;
    const block={私心:'她怕连累母家',经过:'葛贵人把订亲的文书还了回去。'};
    const inside={私心:'不想再欠人情',经过:'祁妃收回请托书当面撕毁。',葛贵人:{...block,回话:'我的话不可外传。'}};
    const split=map=>parsePrivateLife(JSON.stringify({npcLife:map}),list).npcLife;
    const direct=split({祁妃:inside,葛贵人:block});
    const extra=split({祁妃:{...inside,statePatch:{桑嫔:block},局外人:{...block,桑嫔:block}},葛贵人:block});
  `);
  assert.deepEqual(json('direct[B]'),json('block'));
  assert.equal(run("direct[A][B]"),undefined);
  assert.equal(run("extra[W]"),undefined);
  assert.equal(run("extra.局外人"),undefined);
  assert.equal(run("split({祁妃:{...inside,桑嫔:{回话:'我会出面。'}}})[W]"),undefined);
  assert.equal(run("split({祁妃:{私心:'尚未想定',葛贵人:block}})[B]"),undefined);
  assert.equal(run("parsePrivateLife(JSON.stringify({npcLife:{祁妃:inside}})).npcLife[B]"),undefined);
  assert.equal(run("journalSeparateRows({祁妃:inside},[{name:A}])[B]"),undefined);
  run("location.hostname='hongqiangyin.pages.dev'");
  assert.equal(run("split({祁妃:inside})[B]"),undefined);
});
test('只说联名或婉拒了对方的提议也要等成败。经手人的私话、另一次退亲和无关人的作保不受影响',()=>{
  const {run,json}=game();
  run(`
    const d=npcJournalRequest(13);
    d.docket={pairs:[{a:A,b:B,w:W}]};
    const next={pair:1,move:'结盟',item:'县学具结书',act:'葛贵人想请桑嫔联名向御前递交保书。'};
    const raw={葛贵人:{私心:'要看清盟友',经过:'葛贵人邀桑嫔共议，请她联名替兄长作保。',
      桑嫔:{私心:'怕牵连自身',经过:'桑嫔婉拒了葛贵人的提议，称还要再想一想。',回话:'你放心，我会留心。'}}};
    const p=parsePrivateLife(JSON.stringify({npcLife:raw,courtPlan:next}),d.people);
    const omitted=new Map(),attempt=npcJournalRows(d,p.npcLife,omitted,p.courtPlan);
    const tryLine=(who,t)=>npcJournalRows(d,{[who]:['她要保住兄长前程',t]},new Map(),next);
  `);
  assert.equal(run("attempt.length"),0);
  assert.deepEqual(json('[omitted.get(B),omitted.get(W)]'),['与待判的行动重合','与待判的行动重合']);
  assert.equal(run('p.npcLife[W].回话'),'你放心，我会留心。');
  assert.equal(run("tryLine(W,'桑嫔婉拒了葛贵人来替兄长提亲的媒人，退回了生辰帖。').length"),1);
  assert.equal(run("tryLine(B,'葛贵人答应为手下女史作保，递交保书。').length"),1);
});
test('无名栏只接同场人的当面反应，整段照常核验。不能安给主角、换人、复活故人或另行授官',()=>{
  const {run,json}=game();
  run(`
    const list=npcJournalRequest(17);
    state.world.dowager=null;
    const note=t=>parsePrivateLife(JSON.stringify({npcLife:{祁妃:{私心:'她得护着自己的妹妹',经过:'祁妃去找葛贵人退亲。','':t}}}),list.people);
    const approved=t=>npcJournalRows(list,note(t).npcLife);
  `);
  const good='葛贵人收了庚帖，当着祁妃的面把它交还媒人。';
  assert.deepEqual(json("approved('"+good+"').map(r=>r.text)"),['祁妃去找葛贵人退亲。'+good]);
  assert.equal(run("note('"+good+"').npcLife[A].回话"),undefined);
  assert.equal(run("note('').npcLife[A].经过"),'祁妃去找葛贵人退亲。');
  for(const unsafe of ['桑嫔收下庚帖。','葛贵人答应了桑嫔的请求，帮她退亲。','我替你去说情。','葛贵人请太后出面传话。','葛贵人当场应允并直接授官。']){
    assert.equal(run('approved('+JSON.stringify(unsafe)+').length'),0,unsafe);
  }
});
test('亲自去请人可以入账，跟在后头的擅自答复不能入账，也不能用她点头作证',()=>{
  const {run,json}=game();
  run(`
    const d={pairs:[{a:A,b:B,w:W,reason:'她们原有旧怨',moves:['争取','结盟']}]};
    const ask='祁妃向桑嫔出示密折，请她替兄长说情';
    const go=(suffix,sign)=>checkCourtPlan({pair:1,move:'争取',why:'为保住兄长的前程',
      stake:'能否保住兄长的差事',item:'前朝密折副本',act:ask+suffix,
      seen:'密折收在桑嫔袖中，桑嫔点头应允作保。',sign},d,null);
  `);
  for(const tail of ['，桑嫔犹豫后点头应允担保。','。她听后拒绝签字。','，桑嫔当即签了字。','，经手人不肯替她说话。']){
    const move=json('go('+JSON.stringify(tail)+',"桑嫔在折角轻点，默许借名引火上身之策。")');
    assert.equal(move.reject,undefined);
    assert.equal(move.act,'向桑嫔出示密折，请她替兄长说情');
    assert.equal(move.sign,'');
    assert.doesNotMatch(move.seen,/点头|担保/);
  }
  const valid=json("go('，她若不肯，便取回折子。','折角留下了两枚并排的针孔。')");
  assert.match(valid.act,/若不肯/);
  assert.match(valid.sign,/针孔/);
});
test('同一份密折换称副本也要等结果。动机不能把父亲的官位写给母亲，仍可为母家求情',()=>{
  const {run}=game();
  run(`
    const d=npcJournalRequest(12);
    state.npcs[A].profile.biography=[{text:'出身父任县令，官微人熟'}];
    d.docket={pairs:[{a:A,b:B,w:W,reason:'两宫向来不和',moves:['争取']}]};
    const plea={pair:1,move:'争取',stake:'谁能保住家中长辈的差事',item:'前朝密折副本',act:'祁妃向桑嫔出示密折，请她替家中长辈说情'};
    const trial=why=>checkCourtPlan({...plea,why},d.docket,null);
    const words=t=>npcJournalRows(d,{祁妃:['她要保住父亲的差事',t]},new Map(),plea);
  `);
  assert.equal(run("trial('葛贵人需稳住东宫的地位').why"),'两宫向来不和');
  assert.equal(run("trial('葛贵人若先开口，兄长就要受累').why"),'葛贵人若先开口，兄长就要受累');
  assert.equal(run("trial('急着要保母亲官位').why"),'两宫向来不和');
  assert.equal(run("trial('她为母家高堂担忧').why"),'她为母家高堂担忧');
  assert.equal(run("words('祁妃向桑嫔求助，请她协助传递密折。').length"),0);
  assert.equal(run("words('祁妃收回桑嫔送来的家书副本，托人交还父亲。').length"),1);
});
test('求援接上当旬的公开下文。肯说情的人可以到时没开口，主角还不知道她受谁要挟',()=>{
  const {run}=struggle();
  run(`const aid=planCourtCounsel('请桑嫔替葛贵人说情。');commitCourtCounsel(aid);
    const rec=state.npcLife.counsels.at(-1),nextTurn=state.turn+1;
    const after=(title,notice,by=A,success=true,spokenSupport=false)=>{
      c.trail.push({title,turn:nextTurn,notice,by,success,spokenSupport,against:B,
        fact:'祁妃暗地里恐吓桑嫔',tip:'祁妃扣人作要挟'});
      const line=courtCounselFollow(rec,c,nextTurn);
      c.trail.pop();
      return line;
    };`);
  const quiet=run("after('要挟','桑嫔不肯再替葛贵人说明赤缎保结的来历。')");
  assert.match(quiet,/来历.*没再替葛贵人开口/);
  assert.doesNotMatch(quiet,/祁妃|恐吓|要挟|扣人/);
  assert.equal(run("after('要挟','有人不肯作证。')"),'');
  assert.equal(run("after('要挟','桑嫔不肯替祁妃作证。')"),'');
  assert.match(run("after('要挟','桑嫔没有改口，把最初的收件记录交给了葛贵人。',A,false)"),/交给了葛贵人.*复验/);
  assert.match(run("after('结盟','桑嫔签了字，愿意为葛贵人的说法作保。',B)"),/请她签字作保，她签了/);
  assert.match(run("after('策反','桑嫔怕被牵连，拒绝替葛贵人担保。',B,false)"),/没肯落笔/);
  assert.match(run("after('结盟','桑嫔当众替葛贵人说了话，却没有签字担保。',B,true,true)"),/说了话，没有签字/);
  assert.equal(run("after('结盟','桑嫔接受了别人的请求。',B)"),'');
  assert.equal(run("after('结盟','葛贵人见了桑嫔。',B)"),'');
});

test('旧经过、只在心里惦念的人和结构不合法的来往均不结交情，不按措辞猜行动',()=>{
  const {run}=game();
  run(`const draft=npcJournalRequest(17);
    const decide=extra=>npcJournalRows(draft,{祁妃:{私心:'她担心桑嫔说出去。',经过:'祁妃当众交还庚帖，葛贵人拦住她，当面说要绝交。',...extra}})[0]`);
  for(const relation of [null,'结怨',['桑嫔','结怨','当面'],['祁妃','结怨','当面'],
    ['葛贵人','结怨'],['葛贵人','结怨','据说'],['葛贵人','结盟','当众'],['葛贵人','还情','当众'],['葛贵人','交好','当面','补记']]){
    const row=run('decide({来往:'+JSON.stringify(relation)+'})');
    if(relation==null)assert.ok(row?.text);
    else assert.equal(row,undefined);
    assert.equal(row?.bond,undefined);
  }
  assert.equal(run("decide({来往:['葛贵人','结怨','当面']}).bond"),'结怨');
  assert.equal(run('courtTie(A,B)'),-11);
  assert.equal(run('PalaceBonds.known(state).length'),0);
});
test('当面与当众的范围不同，后台落账和听到公报分开，迟到的同页不覆盖后来的事',async()=>{
  for(const scope of ['当面','当众']){
    const {run,requests}=game();
    run('var job=beginNpcJournal()');
    requests[0].reply({npcLife:{'祁妃+葛贵人':[pair.祁妃,pair.葛贵人,'祁妃当众交还庚帖，葛贵人接过后递回了退婚书。',['葛贵人','互惠',scope]]}});
    await run('job.promise');run('advance(true);npcJournalBulletin(state.npcLife)');
    assert.equal(run('PalaceBonds.known(state).length'),0);
    assert.equal(run('PalaceBonds.pair(state,A,B).events.length'),1);
    const privateBrief=run('PalaceBonds.brief(state,A,[B],true)');
    assert.match(privateBrief,/庚帖.*退婚书/);
    assert.doesNotMatch(privateBrief,/妹妹能自己选夫婿|已许诺替兄长/);
    assert.equal(run('npcLifeReadyNews().filter(x=>x.journalFact).length'),Number(scope==='当众'));
    run('npcLifeReadNews(npcLifeReadyNews());npcLifeReadNews(npcLifeReadyNews())');
    assert.equal(run('PalaceBonds.known(state).length'),Number(scope==='当众'));
    assert.doesNotMatch(run('UI.sheetPalaceBonds()'),/妹妹能自己选夫婿|已许诺替兄长/);
    const before=run('JSON.stringify(state.npcLife.bonds)');
    assert.equal(run('npcJournalStore(state,state.npcLife.journals[0],{})'),0);
    assert.equal(run('JSON.stringify(state.npcLife.bonds)'),before);
  }
});

test('同一份交集互报相反结果或公开范围时不留可转述的底稿，换人和迁居后旧稿作废',()=>{
  const {run}=game();
  run(`const draft=npcJournalRequest(13),pair=${JSON.stringify(pair)};
    const text='祁妃当众交还庚帖，葛贵人接过后递回了退婚书。';
    const decide=(kind,scope)=>npcJournalRows(draft,{
      祁妃:{私心:pair.祁妃,经过:text,来往:[B,'互惠','当面']},
      葛贵人:{私心:pair.葛贵人,经过:text,来往:[A,kind,scope]}
    });
    const again=()=>decide('互惠','当面');`);
  assert.match(run('draft.messages[1].content'),/"来往":\[\]/);
  assert.equal(run('again().length'),1);
  assert.equal(run("decide('互惠','当众').length"),0);
  assert.equal(run("decide('结怨','当面').length"),0);
  run(`const previous=state.npcs[B].realName;state.npcs[B].realName='葛云凝'`);
  assert.equal(run('again().length'),0);
  run("state.npcs[B].realName=previous;state.npcs[B].residence='凝晖宫东暖阁'");
  assert.equal(run('again().length'),0);
});

test('近况名册把性情、牵挂和志向与实际经历分列，不能把题目推成旧托付',()=>{
  const {run}=game();
  run(`state.heirs=[];
    state.secrets=[{who:A,text:'先皇后在时祁妃曾当值，有一件不愿提起的旧事',kind:'旧事',learned:false,used:false}];
    state.npcs[A].hidden={当前目标:'扶持皇嗣'};
    state.npcs[A].arc='';
    state.npcs[A].lifeArc.ledger=[{turn:state.turn,fact:'祁妃命宫人归还宴仪簿'}];
    const draft=npcJournalRequest(8);
    const portrait=draft.people.find(p=>p.id===A).line;`);
  assert.match(run('portrait'),/身份 .*性情 执拗/);
  assert.match(run('portrait'),/牵挂 先皇后（仅题目）/);
  assert.match(run('portrait'),/志向 扶持皇嗣（仅目标，非经历）/);
  assert.match(run('portrait'),/实情 祁妃命宫人归还宴仪簿/);
  assert.doesNotMatch(run('draft.messages[1].content'),/曾当值|不愿提起的旧事|所托/);
  assert.match(run('draft.messages[0].content'),/性情、牵挂.*志向、私心和原打算都不是既往事实/);
  assert.match(run('draft.messages[0].content'),/没有在册子女.*不能.*志向当成已有人可托/);
  assert.match(run('draft.messages[0].content'),/不要求每人都牵扯争斗或同一事务/);
  assert.match(run('draft.messages[1].content'),/各人没有共同实事时分别写自己眼下的生活/);
});
