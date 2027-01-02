// node --test tools/test-court-stakes.mjs。只用隔离的旬账和回包，不访问玩家存档、接口或余额。
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

function fixture(){
  const store=new Map(),el=new Map();
  const get=k=>{
    if(!el.has(k))el.set(k,{style:{},dataset:{},classList:{add(){},remove(){},contains(){return false}}});
    return el.get(k);
  };
  const ctx=vm.createContext({AbortController,console,crypto,navigator:{},location:{protocol:'https:',hostname:'dev.hongqiangyin-preview.pages.dev',search:''},
    document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[],getElementById:get},
    window:{addEventListener(){}},setTimeout(){},clearTimeout(){},
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
  const run=code=>vm.runInContext(code,ctx);
  for(const key of ['content','rules','social-visits','storage','model','ui','game']){
    const file='js/'+key+'.js';
    vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
  }
  run(`
    state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));phase='FOCUS_SELECT';history=[];
    const A='沈常在',B='柳贵人',W='陈妃';
    const person=(name,realName,rank,fear,favor,traits)=>({name,realName,rank:normalizeNpcRank(rank),known:true,fear,favor,profile:{traits},lifeArc:{ties:{}},memories:[]});
    state.npcs={[A]:person(A,'沈容','常在',35,28,['好胜']),[B]:person(B,'柳瑶','贵人',45,50,['刚直']),[W]:person(W,'陈瑾','妃',72,65,['果决'])};
    state.protagonist.name='裴棠';state.protagonist.rank='美人';state.protagonist.silver=120;
    state.protagonist.attributes={才华:68,忌惮:36,体质:68};
    state.relationships={皇帝:{type:'宠爱',value:30},[A]:{type:'好感',value:4},[B]:{type:'好感',value:6},[W]:{type:'好感',value:8}};
    state.noticeRunId='闲庭';state.turn=25;state.time={era:'景和',year:2,month:1,xun:'下旬'};state.energy=100;
    state.factions=[];state.pending=[];state.plots=[];state.schemes=[];state.schemeMeta={tickTurn:-1,lastSpawn:-99};
    state.plotMeta={graceTurn:3};state.npcLife={news:[]};state.secrets=[];state.inventory=[];state.chronicle=[];
    state.pregnancy=null;state.mainLine=null;state.courtCrisis={};state.layoutResults=[];state.spyLeverages=[];
    toast=()=>{};UI.updateStatusbar=UI.flashDeltas=()=>{};schedulePalaceNotices=()=>{};
    const action=(actor,move='设局',item='排曲次册',stake='谁能在宫宴领席献曲')=>{
      const pair={a:actor,b:actor===A?B:A,w:W,moves:[move],preference:{[move]:10}};
      const d={turn:state.turn,pairs:[pair],cast:[A,B,W]};
      return courtLocalPlan(d,null,'未取得回话',{pair,item,stake});
    };
    const launch=(p,roll=5)=>{
      const c=courtOpenPlan({turn:state.turn},p);
      courtMoveOutcome(c,p,roll);
      return c;
    };
    const read=c=>hearCourtBeat(c,c.trail.findLast(t=>t.notice),'宫中公报');
    const step=()=>{state.turn++;state.time=advanceTime(state.time);state.energy=100};
    const restore=()=>{state=normalizeState(JSON.parse(JSON.stringify(state)))};
    const pressure=(npc,id='合谱',level=1,goal='favor')=>{
      const row={id,t:'合谱',createdTurn:state.turn,spyLeverage:{npc,level,fact:npc+'把两人合谱说成自己一人改腔。'},
        evidence:[{title:'乐署旧谱',text:'朱笔写着仍依旧腔'}]};
      state.spyLeverages.push(row);
      return resolveLeverageLayout(state,row,{id:goal});
    };
  `);
  return {run,val:code=>JSON.parse(run('JSON.stringify('+code+')'))};
}

test('使者送茶，转述和提到御前不让本人入场、领援助或改私交，亲自进殿方可交接',()=>{
  const {run,val}=fixture();
  run(`sceneWhoHint=A;
    const p={narrative:'沈常在派了贴身宫女送茶，问的是宴上的席位。',scene:{envoy:{who:'传话宫女',from:A},who:'传话宫女',speakers:['传话宫女'],parts:[
      {type:'say',who:'传话宫女',text:'奴婢奉命来问，这盏茶摆在哪个席位？'},
      {type:'quote',who:A,text:'御前问起时，切莫说错了席次。'}]}};
    guardScenePresence(p);
    const envoy=sceneEnvoy(p),speaker=sceneSpeaker(p,p.scene);
    sceneCtx={who:speaker,envoy,visitId:A,cast:[],lines:[]};Game.noteCast([A],p.narrative);
    const cast=castSetOf(p),speech={scene:{who:speaker,parts:[{type:'say',who:speaker,text:'奴婢回去照实禀报。'}]}};
    const falseReply={scene:{who:A,parts:[{type:'say',who:A,text:'本宫自然是坐头一席。'}]}};
    const direct={narrative:'沈常在这才掀帘进来。',scene:{who:A,entered:A,entryQuote:'沈常在这才掀帘进来。',parts:[{type:'say',who:A,text:'这盏茶是我的。'}]}};
    const fresh={id:'fresh',who:W,method:'seat',stage:'布子',severity:1,clues:[]};
    state.schemes.push(fresh);openResponse(fresh);`);
  assert.equal(run('envoy.from'),run('A'));
  assert.match(run('speaker'),/宫女/);
  assert.equal(run('p.scene.parts[1].who'),run('A'));
  assert.equal(run('p.scene.parts[0].who'),run('speaker'));
  assert.deepEqual(val('sceneCtx.cast'),[run('speaker')]);
  assert.equal(run('relInCast(A,cast)'),false);
  assert.equal(run('Game.responseVisitor()'),'');
  assert.equal(run("applySceneHandoff([{type:'say',text:'御前问话。'}],'她把御笔放下。',speaker)"),'');
  assert.equal(run('guardScenePresence(speech,sceneCtx)'),'');
  assert.equal(run('speech.scene.who'),run('speaker'));
  assert.match(run('guardScenePresence(falseReply,sceneCtx)'),/本人不在场/);
  assert.match(run("guardScenePresence({narrative:'沈常在抬眼看着你。'},sceneCtx)"),/本人不在场/);
  assert.equal(run('guardScenePresence(direct,sceneCtx)'),'');
  assert.match(run("guardScenePresence({...direct,narrative:'她正等沈常在进来。'},sceneCtx)"),/本人不在场/);
  assert.equal(run("sceneEnvoy({scene:{who:B,parts:[{type:'say',who:B,text:'听说昨日沈常在派宫女送茶。'}]}})"),null);
  assert.equal(run("sceneEnvoy({narrative:'沈常在身边的宫女捧茶而来。',scene:{envoy:{who:'传话宫女',from:A},who:'宫女',line:'奴婢奉命带话。'}}).from"),run('A'));
});

test('只更正新场景的现称，历史原文、引语和人物索引都保留',()=>{
  const {run}=fixture();
  run(`state.npcs[A].rank='嫔';state.npcs[A].lifeArc.rankChanged=true;
    const p={narrative:'沈常在走来。',scene:{who:A,parts:[
      {type:'say',who:B,text:'方才沈常在也问过。'},
      {type:'quote',who:A,text:'我当年还叫沈常在。'}]}};
    const label=npcLifeName(A);guardScenePresence(p)`);
  assert.notEqual(run('label'),run('A'));
  assert.equal(run('p.narrative'),run("label+'走来。'"));
  assert.equal(run('p.scene.parts[0].text'),run("'方才'+label+'也问过。'"));
  assert.match(run('p.scene.parts[1].text'),/沈常在/);
  assert.equal(run('canonicalSceneWho(label)'),run('A'));
  assert.equal(run("state.npcs[A].rank='更衣';sceneNameNow('见了沈常在。')"),run("'见了'+npcLifeName(A)+'。'"));
});

test('拜访带 courtVisit，已结公报、旧引线与历史摘要不因人名重复喂给模型，追问只给公开结论',()=>{
  const {run}=fixture();
  run(`const c=launch(action(A,'争取','七夕席签','谁能在七夕领席'));read(c);
    courtBeat(c,'占先','案内另记旧札。',null,'七夕席签一案已经办结，柳贵人不再撤席。',[A,B]);read(c);
    const topic='七夕撤席之争';
    state.plots.push({id:'done',title:topic,who:B,note:'只存旧事',stage:'已兑现'});
    state.npcs[B].memories.push({turn:24,text:topic+'明日查问。'},{turn:23,text:'七夕撤席的事还没说定。'});
    state.recentConfirmedFacts=[B+'取走七夕席签。',B+'递来一枚新绣样。'];
    state.chronicle.push({courtTopic:'seats',courtStatus:'closed',text:'「七夕撤席之争」已办结。'});
    history=[{turn:24,focus:topic,log:topic,narrative:'七夕席签已经说过。'}];
    sceneCtx={who:B,courtVisit:true,brief:{kind:'social'},lines:[],cast:[B]};
    const before=JSON.stringify([state,history]);
    const opening=JSON.stringify(buildMessages('拜访'+B,{kind:'appointment',storyAction:'visit'}));
    const tea=buildSceneSystem(B,false,'绣样好看吗？'),ask=buildSceneSystem(B,false,'七夕席签后来怎么了？');`);
  assert.doesNotMatch(run('opening'),/七夕席签|七夕撤席之争|只存旧事/);
  assert.doesNotMatch(run('tea'),/七夕席签|七夕撤席之争|只存旧事/);
  assert.match(run('tea'),/新绣样/);
  assert.doesNotMatch(run('opening+tea'),/撤席的事还没说定/);
  const short=run("buildSceneSystem(B,false,'七夕撤席后来如何了？')");
  assert.match(short,/七夕撤席之争」已办结/);
  assert.doesNotMatch(short,/明日查问|撤席的事还没说定/);
  assert.match(run('ask'),/柳贵人不再撤席/);
  assert.doesNotMatch(run('ask'),/案内另记|先陈情的机会/);
  assert.ok(run('before===JSON.stringify([state,history])'));
});

test('静态争宠要有实力相近的对手，一项利害不会被整宫接力消耗，真实召见、掌宴和换位可以开新题',()=>{
  const {run}=fixture();
  run(`state.npcs[B].favor=85;state.npcs[W].favor=90;
    const detail={};responsePlan(state,detail);
    const host=responseCandidate(state,A),move=chooseResponseMethod(state,host);
    const sc=spawnScheme(state,A,move);openResponse(sc,host);resolveResponse(sc);
    const first=sc.response.source;restore();
    for(let i=0;i<15;i++)step();`);
  assert.equal(run('first.type'),'争宠');
  assert.equal(run('host.intent.purpose'),'favor');
  assert.ok(run("detail.candidates.some(c=>c.reason==='无切身利害')"));
  assert.ok(run('detail.risk>0&&detail.risk<=LAYOUT_RULES.opening.max'));
  assert.equal(run('responseCandidate(state,A)'),null);
  assert.equal(run("state.npcs[B].favor=26;sharedLayoutInterest(state,B)"),null);
  assert.equal(run("state.bedchamber={log:[{kind:'me',turn:state.turn-1}]};sharedLayoutInterest(state,A).type"),'争召');
  assert.equal(run("state.rankProg={rankChangedTurn:state.turn-2};sharedLayoutInterest(state,A).type"),'位次');
  assert.equal(run("state.feastOffice={last:{host:FEAST_ME,second:A,serial:xunSerial(state.time)-1}};sharedLayoutInterest(state,A).kind"),'seat');
  assert.equal(run("state.turn=4;sharedLayoutInterest(state,A)"),null);
});

test('低位借势要有靠山，旧档往来、冷却和回音只认一次，未核实前不能点出两人',()=>{
  const {run}=fixture();
  run(`state.protagonist.rank='妃';state.protagonist.attributes.忌惮=76;
    state.npcs[A].fear=12;state.npcs[A].profile.traits=['多疑','好胜'];
    state.npcs[W].fear=89;state.npcs[W].rank=normalizeNpcRank('贵妃');
    state.relationships[A].value=-25;
    const none=layoutPatron(state,A);
    state.factions=[{name:'西庭',leader:W,members:[A],power:65}];
    state.npcs[A].faction=state.npcs[W].faction='西庭';
    const who=layoutPatron(state,A);
    let i=0;
    while(layoutPercent(layoutSeed(state,'布局-合谱'+i,state.turn),'态度')>=50)i++;
    const r=pressure(A,'合谱'+i);
    step();layoutReactionsAtDawn(state);layoutReactionsAtDawn(state);
    restore();
    const host=responseCandidate(state,W),method=chooseResponseMethod(state,host);
    const sc=spawnScheme(state,W,method);openResponse(sc,host);
    const warning=UI.responseHtml(),post=state.npcLife.news.filter(x=>x.kind.startsWith('暗流/回音/'));
    const hidden=JSON.parse(JSON.stringify(state));
    UI.markHtml=html=>html;
    $('#palaceNewsClose').focus=()=>{};
    UI.showPalaceNews(npcLifeReadyNews());
    const shown=$('#palaceNewsBody').innerHTML;
    sc.response.identified=true;
    const doc=layoutDrafts.get(resolveResponse(sc)).facts;
    const used=state.layoutResults[0].usedAgainstPlayer;`);
  assert.equal(run('none'),undefined);
  assert.equal(run('who'),run('W'));
  assert.equal(run("r.reaction"),'借势');
  assert.equal(run("post.length"),1);
  assert.doesNotMatch(run('post[0].text'),/陈妃|借势/);
  assert.match(run('shown'),/你的言行有了回音/);
  assert.equal(run('shown.split(post[0].text).length'),2);
  assert.equal(run("shown.includes('陈妃')||!privateCourtNews(post[0].kind)"),false);
  assert.ok(run("shown.includes('本旬结束前')"));
  assert.equal(run("host.source.origin"),run('A'));
  assert.doesNotMatch(run('warning'),/沈常在|陈妃|借势|合谱/);
  assert.match(run("doc.关联"),/沈常在/);
  assert.equal(run("doc.递话者.称呼"),run('A'));
  assert.equal(run('doc.对手.称呼'),run('W'));
  assert.equal(run('doc.前案.把柄'),run('r.leverage'));
  assert.equal(run('used'),true);
  assert.ok(run('step();!responseSource(state,W)'));
  assert.ok(run("schemeActorLastScene(state,A)===state.turn-1"));
  assert.doesNotMatch(run("state=hidden;JSON.stringify(layoutDrafts.get(resolveResponse(pendingResponse())))"),/沈常在|陈妃|借势|合谱/);
});

test('六宫公报有人情牵连才给声援。未读、精力不足、旧页面、重复点击及读档都不多记',()=>{
  const {run,val}=fixture();
  run(`const c=launch(action(A,'争取'));const title=c.id;
    const side=(who=B,version=1)=>takeCourtSide(title,who,state.turn,version);
    const empty=UI.courtStakeCard();
    read(c);const noTie=UI.courtStakeCard();
    state.relationships[B].value=20;
    const card=UI.courtStakeCard(),edge=c.edge[1],before=c.trail.length;
    state.energy=7;const short=side();state.energy=100;
    const outsider=side(W),stale=side(A,0);
    const report=side(B),again=side(A,c.trail.length);
    const cNow=()=>courtCurrents().at(-1);
    const display=UI.courtStakeCard();
    const onNext={who:W,response:{kind:'duty',aid:[]}};
    const aid=responseAidOffer(state,onNext,B).points;
    const involved=()=>[A,B,W].map(id=>state.relationships[id]);
    const paid=JSON.stringify([state.energy,involved(),c.edge,c.trail.length]);
    restore();
    const reload=side(B,cNow().trail.length);
    const now=JSON.stringify([state.energy,involved(),cNow().edge,cNow().trail.length]);`);
  assert.equal(run('empty+noTie'),'');
  assert.match(run('card'),/替沈常在说话[\s\S]*替柳贵人说话/);
  assert.doesNotMatch(run('card'),/主使|原始|真凶|局势|抢在柳贵人之前/);
  assert.deepEqual(val('[short,outsider,stale,again,reload]'),[null,null,null,null,null]);
  assert.equal(run('cNow().edge[1]-edge'),2);
  assert.equal(run('cNow().moves.sponsor'),run('B'));
  assert.deepEqual(val('[state.energy,layoutRelation(state,A).value,layoutRelation(state,B).value,cNow().trail.length-before]'),[92,3,22,1]);
  assert.equal(run('aid'),5);
  assert.match(run("display"),/柳贵人 声势 \+2/);
  assert.ok(run("cNow().traces.length===0&&cNow().due===state.turn+1"));
  assert.equal(run('paid'),run('now'));
  assert.equal(run("step();courtResponseSource(state,A).type"),'插手');
  assert.equal(run("courtResponseSource(state,A).ally"),run('B'));
  assert.equal(run('courtResponseSource(state,B)'),null);
  assert.ok(run("state.npcs[A].memories.some(m=>m.text===report.fact)"));
});

test('六宫暗流同样的角色也有不同招法、破绽和核验方式，不借已结旧案伪造重审',()=>{
  const {run,val}=fixture();
  run(`const tags=[],signs=[],checks=[];
    for(let i=0;i<5;i++){
      const p=action(A,'设局','第'+i+'次当值名册','谁来举荐当值的宫人');
      const c=launch(p);
      tags.push(c.traces[0].tactic);signs.push(c.traces[0].sign);checks.push(c.traces[0].check);
      c.closed=state.turn;step();
    }
    const old=courtCurrents().at(-1);
    const pair={a:B,b:A,origin:old.id,w:W};
    const changed=old.trail[0].act.replaceAll(B,A).replaceAll(old.item,'祝仪礼单');
    Math.random=()=>{throw Error('读取题目不能重掷')};
    const again=courtInterest(pair);`);
  assert.equal(new Set(val('tags')).size,5);
  assert.equal(new Set(val('signs')).size,5);
  assert.ok(val('checks').every(Boolean));
  assert.doesNotMatch(run('JSON.stringify(courtCurrents())'),/此事由我一人作主/);
  assert.equal(run("courtRepeatsMove(null,pair,'设局',changed,'祝仪礼单')"),true);
  assert.doesNotMatch(run('again.item+again.stake'),/重审|翻案/);
  assert.equal(run("state.npcs[A].lifeArc.office='苑囿照料';courtInterest(pair).item"),'进花铜牌');
  assert.equal(run("state.npcs[A].lifeArc.office='女学讲授';courtInterest(pair).item"),'试讲名册');
});

test('一次献曲之争查实只失去这次机会。缺凭据不罚，短期再犯才撤牌',()=>{
  const {run,val}=fixture();
  run(`state.npcs[A].lifeArc.office='宴仪协理';
    function rule(missing){
      const c=launch(action(A)),t=c.traces[0];t.checked=true;
      if(missing)c.moves.destroy=true;else c.moves.testify=true;
      courtVerdict(c,t);read(c);step();return c;
    }
    const notGuilty=rule(true),minor=rule(false);
    const before=[state.npcs[A].fear,state.npcs[B].favor,state.npcs[A].lifeArc.office];
    const second=rule(false);`);
  assert.equal(run("notGuilty.trail.at(-1).title"),'悬案');
  assert.equal(run('minor.leader'),run('B'));
  assert.deepEqual(val('before'),[32,53,'宴仪协理']);
  assert.match(run("minor.trail.at(-1).notice"),/名签被摘下/);
  assert.doesNotMatch(run("minor.trail.at(-1).notice"),/撤牌|冷宫/);
  assert.equal(run("second.trail.at(-1).title"),'失势');
  assert.match(run("second.trail.at(-1).notice"),/撤牌三旬/);
});

test('直接引语留给主人，送话的宫女不会自称本宫。主人的现称不另记一人',()=>{
  const {run}=fixture();
  run(`state.npcs[A].rank=rankWithGrade('嫔');state.npcs[A].lifeArc.rankChanged=true;
    const p={narrative:'沈常在遣宫女来送茶。',scene:{envoy:{who:'传话宫女',from:A},who:A,line:'本宫的席次为何空着？'}};
    guardScenePresence(p);guardScenePresence(p);
    const e=sceneEnvoy(p);`);
  assert.equal(run('e.from'),run('A'));
  assert.match(run('p.scene.who'),/宫女/);
  assert.equal(run('p.scene.parts[0].type'),'quote');
  assert.equal(run('p.scene.parts[0].who'),run('A'));
  assert.equal(run('p.scene.line'),undefined);
  assert.equal(run('relInCast(A,castSetOf(p))'),false);
});

test('主动案容许反问、按段或整场落笔、以动作收场，实罚、调换对象或反转结果不能藏在中段',()=>{
  const {run}=fixture();
  run(`layoutRoll=()=>({won:true,roll:31});
    const r=pressure(A),mark=layoutDrafts.get(r);
    const scene=['御前点到新腔，你只问沈常在，两人合谱，怎么说成了自己一人改腔？',
      '她没接那句，只道：「若凭一支朱笔就能问罪，这满殿怕是没几个清白的。」',
      '乐署旧谱摊开。你将「仍依旧腔」念了两遍，第二遍念得格外慢。沈常在抬手去掩，偏把那一行衬得愈发醒目。'];
    const ending='帝照旧叫人取来曲谱，唤她时却舍了小字，生生分分叫了声沈常在。';
    const opening={status:r.status,target:r.name,purpose:r.purpose};
    const parse=p=>parseLayoutStory(JSON.stringify({...opening,...p}),mark,state);`);
  assert.match(run('parse({scene,ending})'),/若凭一支朱笔/);
  assert.match(run('parse({narrative:[...scene,ending].join("")})'),/旧腔/);
  assert.match(run('parse({story:scene.join(""),ending})'),/小字/);
  for(const fix of [
    '{scene,ending:"御前待她如常，圣眷未减。"}',
    '{scene,ending:"反倒是你失宠了。"}',
    '{scene:[...scene,"你低声道：「奴婢只是照实禀告。」"],ending}',
    '{scene,ending:"她的圣眷终于淡了，从此再也回不来了。"}',
    '{scene,ending:"三日后，御前已经少召沈常在。"}',

    '{scene:[...scene,"内务府当即追缴了沈常在的份银。"],ending}',
    '{scene:[...scene,"沈常在被罚禁足，所求准了。"],ending}',
    '{scene,ending,changes:{favor:-10}}','{scene,ending,target:B}','{scene,ending,status:"failure"}'
  ])assert.throws(()=>run('parse('+fix+')'),undefined,fix);
  assert.equal(run("state.npcs[A].favor"),26);
  assert.equal(run("state.layoutResults.length"),1);
});

test('反制成功与失败都只认案内当事人。两名援手要分别说清所为，交代次序可以换',()=>{
  const {run}=fixture();
  run(`function draft(won){
     const sc={id:'脚银'+state.turn,stage:'布子',who:A,method:'allotment',severity:2,clues:[]};
     state.schemes.push(sc);openResponse(sc);
     state.relationships[B].value=49;state.relationships[W].value=69;
     collectLayoutEvidence(state,sc,0);askResponseAid(state,sc,B);askResponseAid(state,sc,W);
     layoutRoll=()=>({won,roll:won?15:87});
     const mark=layoutDrafts.get(resolveResponse(sc));step();
     return mark;
    }
    const win=draft(false),loss=draft(true);
    const scene='内务府传来问帖，说这一回你私扣份例。你却请人先念交割簿的末行。「总数没有出入，分到各处可就难说了。」话还没说完，陈妃先开了口，愿替你担保。将你的申辩递上去的正是柳贵人。';
    const clear='你请人说出短了哪一份，那边却再问不出一字。问帖收回，份银照旧。';
    const fine='可那一个总数说不清分发的经过。内务府追缴了你的份银。';
    const parse=(m,body,ending)=>parseLayoutStory(JSON.stringify({status:m.status,target:m.target,purpose:m.purpose,scene:body,ending}),m,state);`);
  assert.equal(run("win.facts.对手"),'未明');
  assert.equal(run("win.facts.援助.length"),2);
  assert.match(run('parse(win,scene,clear)'),/问帖收回/);
  assert.match(run('parse(loss,scene,fine)'),/追缴/);
  for(const args of ['win,scene,fine','loss,scene,clear',
    'win,scene.replace("陈妃","旁人"),clear','win,scene.replace("申辩","请帖"),clear',
    'win,scene+"递状的正是沈常在。",clear','win,scene+"又有一人忽然赶来作证。",clear',
    'win,scene+"御前已认定指控坐实。",clear'
  ])assert.throws(()=>run('parse('+args+')'),undefined,args);
});

test('单有高宠位差至多二级。有旧怨、内应或实据才下重手，保留旧案等级与三级冷却',()=>{
  const {run}=fixture();
  run(`const sc={who:W,severity:3};
    const stake={type:'争召',stake:true},host={who:W},strong={...host,escalate:true};
    const grade=(src,entry)=>responseLevel(state,sc,src,entry);`);
  assert.equal(run("grade(stake,host)"),2);
  assert.equal(run("grade(stake,strong)"),3);
  assert.equal(run("grade({type:'把柄',level:3},host)"),3);
  assert.equal(run("grade(undefined,null)"),3);
  assert.equal(run("sc.insider='当值宫人';grade(stake,host)"),3);
  assert.equal(run("state.schemeMeta.lastHighTurn=state.turn-7;grade(stake,host)"),2);
  assert.equal(run("step();grade(stake,host)"),3);
  assert.equal(run("state.turn=4;grade(stake,strong)"),1);
});

test('递状人未明也能认出自己替盟友说过话；对手和私人动机仍留在案底',()=>{
  const {run}=fixture();
  run(`state.relationships[B].value=55;
    const c=launch(action(A,'争取'));read(c);takeCourtSide(c.id,B,state.turn,c.trail.length);step();
    const source=courtResponseSource(state,A);
    const sc={who:A,response:{source,ally:B}};
    const seen=responseHistory(sc);
    sc.response.identified=true;const known=responseHistory(sc);`);
  assert.match(run('seen'),/第26旬曾当众替柳贵人说过话/);
  assert.doesNotMatch(run('seen'),/沈常在|报复|还击|递状/);
  assert.match(run('known'),/沈常在/);
});

test('案卷生成的三十四种落点都能通过，反向处置不能靠对的结果代码蒙混过关',()=>{
  const {run,val}=fixture();
  run(`const crossings=[];
  for(const d of Object.values(RESPONSE_CASES)){
    for(const ok of [true,false]){
      const mark={status:ok?'success':'failure',purpose:d.purpose,target:'主控'};
      const f={指控:d.claim,对手:'未明',落点:ok?d.cleared:d.upheld};
      const other=ok?d.upheld:d.cleared;
      crossings.push([d.title,mark.status,layoutEndingMatches(f.落点,mark,f,f.落点),layoutEndingMatches(other,mark,f,other)]);
    }
  }
  for(const [purpose,route] of Object.entries(LAYOUT_ROUTES)){
    for(const status of ['success','failure']){
      const mark={status,purpose,target:A},f={对手:{称呼:A},落点:route[status]+'。'};
      const other=route[status==='success'?'failure':'success']+'。';
      crossings.push([purpose,status,layoutEndingMatches(f.落点,mark,f,f.落点),layoutEndingMatches(other,mark,f,other)]);
    }
  }`);
  assert.equal(run('crossings.length'),34);
  assert.deepEqual(val('crossings.filter(x=>!x[2]||x[3])'),[]);
});

test('已撤回、未应承、照旧和实际处置分开核对，全句仍要检查后面的处置',()=>{
  const {run}=fixture();
  run(`function judge(t,status,purpose='silver'){
      const f=purpose==='silver'?{指控:RESPONSE_CASES.allotment.claim,对手:'未明'}:{对手:{称呼:A}};
      return layoutEndingMatches(t,{status,purpose,target:f.指控?'主控':A},f,t);
    }`);
  for(const text of ['问过交割簿，追缴的批条就此作废。','内务府撤下了那张追缴的签子。','不再追缴你的份银。']){
    assert.equal(run(`judge('${text}','success')`),true,text);
    assert.equal(run(`judge('${text}','failure')`),false,text);
  }
  assert.equal(run("judge('原先追缴的条子撤回了，内务府却另从你的份银中实扣了一笔。','success')"),false);
  assert.equal(run("judge('她没肯应下这门请托。','failure','story')"),true);
  assert.equal(run("judge('她没肯应下这门请托。','success','story')"),false);
  assert.equal(run("judge('她没肯应下，临走却又答应照办。','failure','story')"),false);
  assert.equal(run("judge('她的圣眷并未减少，御前待她如常。','failure','favor')"),true);
  assert.equal(run("judge('她的圣眷并未减少，御前待她如常。','success','favor')"),false);
  assert.equal(run("judge('圣眷未减的是她，失宠的反倒是你。','success','favor')"),false);
});

test('同职援手可以并列或倒装，不能把商量、听说、没有递上写成两人都代呈',()=>{
  const {run}=fixture();
  run(`const sc={id:'合递',stage:'布子',who:A,method:'duty',severity:2,clues:[]};
    state.schemes.push(sc);openResponse(sc);
    state.relationships[B].value=49;state.relationships[W].value=49;
    collectLayoutEvidence(state,sc,0);askResponseAid(state,sc,B);askResponseAid(state,sc,W);
    layoutRoll=()=>({won:false,roll:89});
    const r=resolveResponse(sc),m=layoutDrafts.get(r);
    const parse=words=>parseLayoutStory(JSON.stringify({status:m.status,target:m.target,purpose:m.purpose,
      scene:'值房接了问帖，指你私换当值。有人问起，你怎么偏要让自己熟识的人当差？'+words+
        '交班牌上明列着交接的时辰。你指着那处道：「发牌时，难道我已经遣人来了？」',
      ending:'值房收回问帖，往后传差，众人仍照旧应声。'}),m,state);`);
  assert.equal(run('m.facts.援助.map(a=>a.所为).join()'),'代递申辩,代递申辩');
  for(const words of ['柳贵人和陈妃一道递上申辩。','陈妃、柳贵人先后把你的申辩递进值房。',
    '代呈申辩的是柳贵人和陈妃。','柳贵人替你代呈。陈妃也把申辩送到了。',
    '柳贵人接过你的申辩，转身便送了进去。陈妃把辩状递了上去。']){
    assert.ok(run('parse('+JSON.stringify(words)+')').includes(words));
  }
  for(const words of ['柳贵人同陈妃商量，陈妃一人代呈了申辩。','陈妃递了申辩，柳贵人却没能递上申辩。',
    '柳贵人看过申辩。陈妃递上了申辩。','陈妃与柳贵人都未曾递上那份申辩。','柳贵人和陈妃商议作保。',
    '柳贵人递了申辩。陈妃接过申辩却没能递进值房。']){
    assert.throws(()=>run('parse('+JSON.stringify(words)+')'),/如何代递申辩/,words);
  }
  assert.match(run('r.story'),/柳贵人、陈妃.*申辩/);
  assert.equal(run('r.story.split("申辩").length-1'),1);
  assert.equal(run('r.aid.length'),2);
  assert.equal(run('m.facts.对手'),'未明');
  assert.doesNotMatch(run('r.story'),/沈常在|递状者当面|问来问去/);
  run('m.facts.援助[1].所为="出面作保"');
  assert.throws(()=>run('parse("柳贵人和陈妃一起代呈申辩。")'),/如何/);
  assert.throws(()=>run('parse("陈妃为你递上申辩，柳贵人代为作保。")'),/如何/);
  assert.match(run('parse("陈妃出面作保。柳贵人代呈申辩。")'),/出面作保/);
});

test('本地补叙从各案争点起笔，沿用既定事实和裁决，不补出没查到的线索',()=>{
  const {run,val}=fixture();
  run(`const readings=[];
    for(const [kind,d] of Object.entries(RESPONSE_CASES)){
      const sc={id:'争点-'+kind,stage:'布子',who:A,method:kind,severity:1,clues:[]};
      state.schemes.push(sc);openResponse(sc);
      collectLayoutEvidence(state,sc,0);
      layoutRoll=()=>({won:readings.length%2===1,roll:55});
      const r=resolveResponse(sc),m=layoutDrafts.get(r);
      readings.push({kind,story:r.story,head:r.story.split(/[。！？]/)[0],proof:d.leads[0][1],
        unknown:d.leads.slice(1).map(l=>l[1]),ruling:m.facts.落点,title:d.title,turn:m.facts.转折依据});
      step();
    }`);
  const stories=val('readings');
  assert.equal(new Set(stories.map(r=>r.head)).size,stories.length);
  for(const r of stories){
    assert.ok(r.story.includes(r.title)&&r.story.includes(r.turn)&&r.story.includes(r.proof),r.kind);
    assert.ok(r.story.endsWith(r.ruling),r.kind);
    assert.doesNotMatch(r.story,/沈常在|undefined|问来问去|再对着原话一问/);
    assert.ok(r.unknown.every(n=>!r.story.includes(n)));
  }
});

test('主动案的本地经过随目的、已知性情与证据变化，落点和存档始终取同一张回执',()=>{
  const {run,val}=fixture();
  run(`const rows=[];
    for(const [purpose,trait] of [['favor','好胜'],['silver','谨慎'],['health','温厚'],['fear','好胜']]){
      state.npcs[A].profile.traits=[trait];
      layoutRoll=()=>({won:true,roll:5});
      const r=pressure(A,'试案-'+purpose,1,purpose),m=layoutDrafts.get(r);
      rows.push([r.story,r.effect,r.id,m.facts.落点,r.purpose]);
      step();
    }`);
  const rows=val('rows');
  assert.equal(new Set(rows.map(r=>r[0].split('。')[0])).size,4);
  assert.match(rows[0][0],/御前.*沈常在[\s\S]*便反问/);
  assert.match(rows[1][0],/内务府[\s\S]*拣了最要紧的一句/);
  assert.match(rows[2][0],/太医院[\s\S]*轻声问/);
  assert.match(rows[3][0],/众人.*沈常在/);
  for(const [story,effect,id,ending] of rows){
    assert.ok(story.endsWith(ending));
    assert.match(story,/合谱[\s\S]*乐署旧谱.*仍依旧腔/);
    assert.doesNotMatch(story,/undefined|NaN/);
    assert.deepEqual(val('state.layoutResults.filter(r=>r.id==='+JSON.stringify(id)+').map(r=>[r.story,r.effect])'),[[story,effect]]);
  }
});

test('布局只存实际扣减。到下限、办人情、旧档缺失金额均不凭空积怨',()=>{
  const {run,val}=fixture();
  run(`layoutRoll=()=>({won:true,roll:0});
    state.npcs[W].favor=1;
    const first=pressure(W,'小损',3),empty=pressure(W,'见底',2),fine=pressure(W,'罚银',1,'silver');
    const old={...first,id:'旧册',reaction:'拉拢'};
    delete old.loss;delete old.bondAfter;
    state.layoutResults.push(old);
    restore();`);
  assert.deepEqual(val('state.layoutResults.map(r=>[r.loss,layoutInjury(r)])'),[[1,1],[0,0],[4,2],[null,0]]);
  assert.equal(run('layoutInjury({...first,purpose:"story"})'),0);
  assert.equal(run('layoutGrudge(state,W).points'),3);
  assert.equal(run('layoutGrudge(state,A).points'),0);
  assert.equal(run('responseSource(state,W)'),null);
  assert.equal(run('state.turn+=13;layoutGrudge(state,W).points'),1.5);
  assert.equal(run('state.turn+=8;layoutGrudge(state,W).points'),0);
});

test('同样是有交情的高位对手，性情、实损、实力和修好各自能改变决定',()=>{
  const {run,val}=fixture();
  run(`state.protagonist.rank='嫔';state.relationships.皇帝.value=68;
    const tally=(traits,loss,fear=82,bond=31)=>{
      state.npcs[W].profile.traits=traits;state.npcs[W].fear=fear;state.relationships[W].value=bond;
      state.protagonist.attributes.忌惮=55;
      const counts={};
      for(let i=0;i<300;i++){
        const r={id:'布局-'+i,status:'success',turn:state.turn,target:W,purpose:'favor',loss,level:3};
        const a=layoutReaction(state,r);
        if(layoutReaction(state,r)!==a)throw Error('重读抽到了别的反应');
        counts[a]=(counts[a]||0)+1;
      }
      return counts;
    };
    const bold=tally(['好胜','果决'],3),quiet=tally(['隐忍','温和'],3),light=tally(['好胜','果决'],1);
    const weak=tally(['温和'],3,1,4),close=tally(['隐忍','温和'],3,82,70);`);
  assert.deepEqual(val("tally(['好胜'],0)"),{拉拢:300});
  assert.ok(run('bold.还击>quiet.还击&&bold.还击>light.还击&&bold.还击<300'));
  assert.ok(run('quiet.隐忍>bold.隐忍&&close.拉拢>quiet.拉拢'));
  assert.equal(run('weak.避让'),300);
});

test('隐忍等新契机。原卷先限定主事人，证实身份才接上前案，重复换旬不另结',()=>{
  const {run,val}=fixture();
  run(`state.turn=46;state.protagonist.rank='嫔';state.protagonist.attributes.忌惮=55;
    state.relationships.皇帝.value=70;state.relationships[W].value=32;
    state.npcs[W].profile.traits=['隐忍','谨慎'];
    const id=Array.from({length:100},(_,i)=>'曲案'+i).find(x=>layoutReaction(state,
      {id:'布局-'+x,status:'success',turn:46,target:W,purpose:'favor',level:2,loss:3})==='隐忍');
    layoutRoll=()=>({won:true,roll:0});
    const prior=pressure(W,id,2);step();layoutReactionsAtDawn(state);restore();
    const echo=state.npcLife.news.find(x=>x.kind.startsWith('暗流/回音/'));
    const waiting=responseCandidate(state,W);step();step();
    const quiet=responseCandidate(state,W);
    state.rankProg.rankChangedTurn=state.turn-1;
    const snapshot=JSON.stringify(state);
    state.relationships[W].value=48;
    const settled=responseCandidate(state,W);
    state=JSON.parse(snapshot);const host=responseCandidate(state,W);
    const method=chooseResponseMethod(state,host),sc=spawnScheme(state,W,method);
    openResponse(sc,host);
    const hidden=UI.responseHtml(),before=JSON.stringify(state);
    const secret=layoutDrafts.get(resolveResponse(sc));
    state=JSON.parse(before);const offered=pendingResponse();
    offered.response.identified=true;
    const visible=UI.responseHtml(),receipt=resolveResponse(offered),facts=layoutDrafts.get(receipt).facts;
    const after=JSON.stringify(state.protagonist.attributes);
    restore();resolveResponse(state.schemes[0]);step();
    const answer=layoutWitnessBrief(state,W);`);
  assert.equal(run('prior.reaction'),'隐忍');
  assert.match(run('echo.text'),/那支曲子.*记下/);
  assert.equal(run('waiting||quiet||settled'),null);
  assert.equal(run('host.source.occasion.type'),'位次');
  assert.equal(run("method.id"),'music');
  assert.doesNotMatch(run('hidden+JSON.stringify(secret)'),/陈妃|合谱|曲案|还击|隐忍/);
  assert.match(run('visible'),/陈妃.*得了手.*换了位份/s);
  assert.equal(run('facts.前案.把柄'),run('prior.leverage'));
  assert.equal(run('facts.前案.先前回音'),run('echo.text'));
  assert.match(run('answer'),/此案已结/);
  assert.doesNotMatch(run('answer'),/把不满按下/);
  assert.deepEqual(val('state.protagonist.attributes'),val('JSON.parse(after)'));
  assert.equal(run('responseSource(state,W)'),null);
  assert.equal(run('state.layoutResults[0].usedAgainstPlayer'),true);
});


test('连损两次可以合为一笔还击，重手看实力，收案后不能剥开重用',()=>{
  const {run,val}=fixture();
  run(`state.turn=40;state.protagonist.rank='嫔';state.relationships[W]={type:'好感',value:-25};
    layoutRoll=()=>({won:true,roll:0});
    pressure(W,'头一回');step();
    const one=responseCandidate(state,W);
    pressure(W,'第二回');step();restore();
    const two=responseCandidate(state,W),level=h=>responseLevel(state,{severity:2},h.source,h);
    const blocked=level({...two,power:-30}),armed=responseLevel(state,{severity:1},{level:3},{...two,power:-30});
    const grades=[level(one),level(two),blocked,armed];
    const sc=spawnScheme(state,W,chooseResponseMethod(state,two));openResponse(sc,two);
    const again=level(two);resolveResponse(sc);restore();step();`);
  assert.deepEqual(val('[one.harm,two.harm,grades,again]'),[2,4,[2,3,1,3],2]);
  assert.deepEqual(val('state.layoutResults.map(x=>x.usedAgainstPlayer)'),[true,true]);
  assert.equal(run('layoutGrudge(state,W).points'),0);
  assert.equal(run('responseSource(state,W)'),null);
  assert.equal(run('schemeHosts(state).some(x=>x.who===W)'),false);
});

test('高位争宠有具体利害才出手。好感不是永久豁免，稳定盟友、停战和无宠新人仍受保护',()=>{
  const {run}=fixture();
  run(`state.turn=48;state.protagonist.rank='嫔';state.protagonist.attributes.忌惮=55;
    state.relationships.皇帝.value=80;state.relationships[W].value=32;state.rankProg.rankChangedTurn=state.turn-2;
    const host=responseCandidate(state,W),m=chooseResponseMethod(state,host);
    state.factions=[{name:'东苑',leader:W,members:[],attitude:'盟友'}];
    const allied=responseCandidate(state,W);
    state.factions[0].attitude='敌对';state.factions[0].supplyTruce=true;
    const truce=responseCandidate(state,W);
    state.factions[0].supplyTruce=false;state.factions[0].attitude='压制';
    state.protagonist.rank='答应';state.relationships.皇帝.value=3;delete state.rankProg.rankChangedTurn;
    const low=responseCandidate(state,W);`);
  assert.equal(run('host.source.type'),'位次');
  assert.equal(run('m.id'),'duty');
  assert.ok(run('!allied&&!truce&&!low'));
});

test('同一个人对主控有好感，遇到本派主事便会退却。当事人不作援手，换名不能重复求助',()=>{
  const {run,val}=fixture();
  run(`state.factions=[{name:'东苑',leader:W,members:[B],attitude:'观望'}];
    state.relationships[B].value=47;
    const sc=spawnScheme(state,A,{id:'duty',name:'私换当值',clues:[]});openResponse(sc);
    const ask=who=>responseAidOffer(state,{...sc,who},B);
    const own=ask(W),other=ask(A),self=ask(B),before=responseOdds(sc).counter;
    const success=askResponseAid(state,sc,B),duplicate=askResponseAid(state,sc,'柳瑶');
    const after=responseOdds(sc).counter;restore();`);
  assert.deepEqual(val('[own.points,other.points,self.points,success.delta,after-before]'),[0,9,0,9,9]);
  assert.equal(run('duplicate'),null);
  assert.equal(run('responseOdds(pendingResponse()).counter'),run('after'));
});

test('晋降后的当面称谓用现称，旧引文、回执和别人正在用的位号不替换',()=>{
  const {run,val}=fixture();
  run(`state.rankProg.previousTitle='裴常在';
    const old=state.npcs[A].name;
    npcLifeSetRank(A,'贵人','晋');
    const former=npcLifeName(A);
    npcLifeSetRank(A,'嫔','晋');
    const label=npcLifeName(A);
    const p={narrative:former+'走来。',scene:{who:A,parts:[
      {type:'say',who:A,text:'裴常在，你请坐。'},
      {type:'quote',who:A,text:'那时还是'+former+'。'}]}};
    const record={id:'旧事',target:A,name:former,summary:former+'的回话。'};
    state.layoutResults.push(record);guardScenePresence(p);
    const kept=sceneNameNow('当年还是'+former+'。');
    state.npcs[B].name=former;
    const clash=sceneNameNow(former+'到了。');`);
  assert.equal(run('p.narrative'),run("label+'走来。'"));
  assert.equal(run('p.scene.parts[0].text'),'裴美人，你请坐。');
  assert.equal(run('p.scene.parts[1].text'),run("'那时还是'+former+'。'"));
  assert.deepEqual(val('[record.name,state.npcs[A].name,kept,clash]'),val("[former,old,'当年还是'+former+'。',former+'到了。']"));
});

test('同一次有孕不能独自支撑多人轮番发难，另有实证时照常入选',()=>{
  const {run}=fixture();
  run(`state.pregnancy={confirmed:true,confirmTurn:20,envy:[B,W]};
    state.relationships.皇帝.value=5;state.npcs[B].favor=0;
    state.relationships[B].value=-6;layoutIncidentalLoss(state,B,0,-6);
    const first=responseCandidate(state,W);
    const sc=spawnScheme(state,W,chooseResponseMethod(state,first));
    openResponse(sc,first);resolveResponse(sc);restore();
    for(let t=0;t<7;t++)step();
    const again=responseCandidate(state,B);
    state.pregnancy=null;
    const afterBirth=responseCandidate(state,B);
    state.relationships[B].value=-14;
    const actual=responseCandidate(state,B);
    state.relationships[B].value=-6;
    state.secrets=[{id:'新账',kind:'把柄',who:'主控',holder:B,level:2,text:'内务府交割与份例不合'}];
    const fresh=responseCandidate(state,B);`);
  assert.equal(run('first.interest'),'pregnant:20');
  assert.equal(run('again'),null);
  assert.equal(run('afterBirth'),null);
  assert.ok(run('actual'));
  assert.equal(run('fresh.source.id'),'新账');
  assert.equal(run('chooseResponseMethod(state,fresh).id'),'allotment');
});

test('真正报喜后保留原有交恶数额，读档仍能区分喜讯附带的损失与真正旧怨',()=>{
  const {run,val}=fixture();
  run(`state.relationships[B].value=0;state.relationships[A].value=-8;
    state.npcs[B].profile.traits=['好胜'];state.pregnancy={confirmTurn:25};Math.random=()=>0.5;
    const result=confirmPregnancy();
    const second=confirmPregnancy();
    restore();`);
  assert.equal(run('second'),null);
  assert.equal(run("result.envy.find(x=>x.who===B).drop"),5);
  assert.deepEqual(val('[state.relationships[B].value,state.schemeMeta.incidentalBonds[B]]'),[-5,-5]);
  assert.equal(run('state.relationships[A].value'),-13);
  assert.equal(run('state.schemeMeta.incidentalBonds[A]'),undefined);
});

test('同样图帝宠，口信与曲功分别有具体质疑，求助承接证据，案摘不在正文再念',()=>{
  const {run}=fixture();
  run(`layoutRoll=()=>({won:true,roll:0});
    const music=pressure(W,'曲功');
    const row={id:'信',t:'口信',createdTurn:state.turn,spyLeverage:{npc:A,level:1,fact:'她叫人扣下召见的口信，自己先去御前回话。'},
      evidence:[{title:'值房交接簿',text:'她宫里收到口信，过了一刻才放人走'}]};
    state.spyLeverages.push(row);
    const delay=resolveLeverageLayout(state,row,{id:'favor'});
    const plain=layoutHearing('favor','她在御前递了口信。');
    step();
    const context='你刚换了位份，两宫当差的人也在看风向。';
    const sc={id:'新班',stage:'布子',who:W,method:'duty',severity:2,clues:[]};
    state.schemes.push(sc);
    openResponse(sc,{source:{type:'位次',stake:true,context,kind:'duty'}});
    collectLayoutEvidence(state,sc,0);state.relationships[B].value=45;
    askResponseAid(state,sc,B);
    const r=resolveResponse(sc);`);
  assert.match(run('music.story'),/功劳.*御前/);
  assert.match(run('delay.story'),/接到口信.*先后次序/);
  assert.equal(run('plain===LAYOUT_ROUTES.favor'),true);
  assert.ok(run('r.summary.includes(context)&&!r.story.includes(context)'));
  assert.match(run('r.story'),/柳贵人.*申辩.*交班牌/);
});

test('同旬有约又对她布局，失约与主动布局各落一次，回访不冒充新案或增加实损',()=>{
  const {run,val}=fixture();
  run(`state.relationships[A].value=32;
    state.socialVisits=[{turn:state.turn,who:A,from:'npc',kind:'tea',status:'booked'}];
    layoutRoll=()=>({won:true,roll:0});Math.random=()=>0;
    const row=pressure(A,'赴约',2);
    restore();const first=SocialVisits.expire(state);
    restore();const second=SocialVisits.expire(state);
    step();layoutReactionsAtDawn(state);layoutReactionsAtDawn(state);
    const visitor=SocialVisits.rebuke(state);`);
  assert.deepEqual(val('[first.length,second.length,layoutRelation(state,A).value,row.bondAfter,row.loss]'),[1,0,27,31,3]);
  assert.equal(run('layoutGrudge(state,A).points'),3);
  assert.equal(run('visitor.reasonKind'),'social-rebuke');
  assert.equal(run('state.npcLife.news.filter(x=>x.kind.startsWith("暗流/回音/")).length'),1);
  assert.equal(run('pendingResponse()??null'),null);
});

test('递状人未明时不接受不冠姓的晋位称谓，也不能把代呈者写成递状人',()=>{
  const {run}=fixture();
  run(`state.npcs[W].rank=rankWithGrade('皇贵妃');state.npcs[W].lifeArc.rankChanged=true;
    const sc={id:'值房争端',stage:'布子',who:W,method:'duty',severity:2,clues:[]};
    state.schemes.push(sc);openResponse(sc);
    state.relationships[B].value=48;
    collectLayoutEvidence(state,sc,0);askResponseAid(state,sc,B);
    layoutRoll=()=>({won:false,roll:91});
    const r=resolveResponse(sc),m=layoutDrafts.get(r);
    const parse=words=>parseLayoutStory(JSON.stringify({status:m.status,target:m.target,purpose:m.purpose,
      story:'值房有人递状，说你私换当值。你让人把交班牌翻过来，将上头的时辰逐字念了一遍。「牌发下去的时候，我可曾遣人到值房？」柳贵人替你递上了申辩。'+words,
      ending:'值房收回问帖，往后传差，众人仍照旧应声。'}),m,state);`);
  assert.equal(run('npcLifeName(W)'),'皇贵妃');
  assert.doesNotMatch(run('JSON.stringify(m)'),/皇贵妃|陈妃/);
  assert.match(run('parse("她把申辩递了，随即退到廊下。")'),/柳贵人/);
  for(const line of ['原是皇贵妃递的状。','原来是陈妃递的状。','原是柳贵人递的状。','柳贵人才是幕后之人。']){
    assert.throws(()=>run('parse('+JSON.stringify(line)+')'),/案卷内/);
  }
  run('m.facts.对手=layoutPerson(state,W)');
  assert.match(run('parse("皇贵妃递的状，也该由她来答这一问。")'),/皇贵妃/);
});

test('拜访求援从名册认人：晋降改称后开场、接话、成算仍认同一笔交情',()=>{
  const {run,val}=fixture();
  run(`state.npcs[A].lifeArc.rankChanged=true;
    state.relationships[A].value=49;state.npcMeets={[A]:2};state.npcMeetsV=1;
    const sc={id:'recall',who:W,method:'seat',stage:'布子',severity:1,clues:[]};
    state.schemes.push(sc);openResponse(sc);
    const promote=rank=>{
      state.npcs[A].rank=normalizeNpcRank(rank);
      const label=dispName(A);
      sceneCtx={visitId:npcVisitKey(label),who:canonicalSceneWho(label),courtVisit:true,cast:[A],lines:[],meta:{}};
      return label;
    };
    const label=promote('贵嫔'),intro=relOpeningNote(label);
    const before=responseOdds(sc).counter;
    const offer=responseAidOffer(state,sc,Game.responseVisitor());
    const reply=buildSceneSystem(label,false,'上回的茶还好么？');`);
  assert.notEqual(run('label'),run('A'));
  assert.equal(run('intro'),run('relOpeningNote(A)'));
  assert.match(run('intro'),/沈贵嫔.*相熟.*49/);
  assert.doesNotMatch(run('intro'),/尚无往来|沈常在/);
  assert.equal(run('reply'),run("buildSceneSystem(A,false,'上回的茶还好么？')"));
  assert.match(run('reply'),/"label":"相熟","value":49/);
  assert.match(run('relCue(A)'),/沈贵嫔.*相熟.*49.*2 次/);
  assert.match(run('npcActCue(A)'),/沈贵嫔.*好胜/);
  assert.equal(run('relCue("沈容")'),run('relCue(A)'));
  assert.equal(run('offer.id'),run('A'));
  assert.ok(run('offer.points')>0);
  run(`const received=askResponseAid(state,sc,Game.responseVisitor());
    const after=responseOdds(sc).counter;const nextLabel=promote('美人');`);
  assert.equal(run('after-before'),run('received.points'));
  assert.equal(run('Game.responseVisitor()'),run('A'));
  assert.equal(run('askResponseAid(state,sc,Game.responseVisitor())'),null);
  assert.match(run('relOpeningNote(nextLabel)'),/沈美人.*相熟.*49/);
  assert.deepEqual(val('state.npcMeets'),{'沈常在':2});
  assert.equal(run('sc.response.aid.length'),1);
  assert.equal(run('state.relationships[label]'),undefined);
});

test('同姓同位不会借走别人的交情，结怨、初见封顶和使者谢客照旧',()=>{
  const {run}=fixture();
  run(`state.npcs[A].lifeArc.rankChanged=true;state.npcs[A].rank=normalizeNpcRank('贵嫔');
    const other='沈贵嫔';state.npcs[other]=person(other,'沈瑜','贵嫔',24,20,['温厚']);
    state.relationships[other]={type:'好感',value:66};state.relationships[A]={type:'仇恨',value:18};
    state.npcMeets={[A]:5,[other]:1};
    const sc={id:'rival',who:W,method:'seat',stage:'布子',severity:1,clues:[]};
    state.schemes.push(sc);openResponse(sc);`);
  assert.equal(run('dispName(A)'),'沈容');
  assert.match(run('relOpeningNote(dispName(A))'),/沈容.*结怨.*好感 -18/);
  assert.equal(run('relTier(A).value'),run('layoutRelation(state,A).value'));
  assert.equal(run('state.relationships[A].value'),18);
  assert.match(run('relOpeningNote(other)'),/沈贵嫔.*交往尚少.*66/);
  assert.equal(run('responseAidOffer(state,sc,A).points'),0);
  assert.equal(run("sceneCtx={visitId:other,who:'来使',envoy:{from:other}};Game.responseVisitor()"),'');
  assert.doesNotMatch(run("relCue('来使')"),/66|沈贵嫔|沈容/);
  assert.equal(run("relOpeningNote('皇帝')"),'');
});

test('结案只按原来的判定点解释证据与援助。两者缺一不可、成算封顶、败局分别处理',()=>{
  const {run,val}=fixture();
  run(`const basis=(roll,chance,noProof,noAid,status='success')=>
    layoutDecisiveActions({roll,chance,status},noProof,noAid)||[]`);
  assert.deepEqual(val('basis(68,76,54,67)'),['证据','援助']);
  assert.deepEqual(val('basis(67,76,54,67)'),['证据','援助']);
  assert.deepEqual(val('basis(59,76,54,67)'),['证据']);
  assert.deepEqual(val('basis(49,51,51,42)'),['援助']);
  assert.deepEqual(val('basis(70,88,72,90)'),[]);
  assert.deepEqual(val('basis(87,88,72,90)'),['证据']);
  assert.deepEqual(val("basis(76,76,54,67,'failure')"),[]);
  assert.deepEqual(val('basis(4,10,undefined,undefined)'),[]);
});

test('值房案靠代呈和交班牌才过关。旧档回执、正文和案卷一并核对，援助不冒充证词',()=>{
  const {run,val}=fixture();
  run(`restore();
    const sc={id:'当值',stage:'布子',who:W,method:'duty',severity:2,clues:[]};
    state.schemes.push(sc);openResponse(sc);
    collectLayoutEvidence(state,sc,0);state.relationships[B].value=45;
    const proofOnly=responseOdds(sc),speaker=askResponseAid(state,sc,B);
    const both=responseOdds(sc);let rollCount=0;
    layoutRoll=()=>{rollCount++;return {won:false,roll:99-proofOnly.counter}};
    const receipt=resolveResponse(sc),facts=layoutDrafts.get(receipt).facts;
    const before=JSON.stringify(state.protagonist.attributes);restore();
    const repeat=resolveResponse(state.schemes.find(x=>x.id==='当值'));`);
  assert.equal(run('speaker.role'),'代递申辩');
  assert.equal(run('receipt.roll'),run('proofOnly.counter'));
  assert.equal(run('receipt.chance'),run('both.counter'));
  assert.deepEqual(val('facts.胜负所系'),['证据','援助']);
  assert.match(run('receipt.story'),/柳贵人.*申辩.*交班牌.*逐句/);
  assert.doesNotMatch(run('receipt.story'),/柳贵人.{0,10}(亲眼|作证|具结)/);
  assert.equal(run('repeat'),null);
  assert.equal(run('rollCount'),1);
  assert.equal(run("state.schemes.find(x=>x.id==='当值').receipt.story"),run('receipt.story'));
  assert.equal(run('JSON.stringify(state.protagonist.attributes)'),run('before'));
});

test('主动案的证据作用取扣减前的守方实力，不因对手失势而改写经过',()=>{
  const {run,val}=fixture();
  run(`state.npcs[B].fear=48;
    const item={id:'别册',createdTurn:state.turn,spyLeverage:{npc:B,level:1,fact:'她越过值房，擅自动了当值名册。'},
      evidence:[{title:'交班牌',text:'换班前已经填好了两个名字'}]};
    state.spyLeverages.push(item);
    const prior=layoutOdds(item,state,0);
    let count=0;layoutRoll=()=>{count++;return {won:true,roll:prior}};
    const r=resolveLeverageLayout(state,item,{id:'fear'});
    const after=layoutOdds(item,state,0),facts=layoutDrafts.get(r).facts;`);
  assert.ok(run('after>prior'));
  assert.deepEqual(val('facts.胜负所系'),['证据']);
  assert.equal(run('r.roll'),run('prior'));
  assert.equal(run('count'),1);
  assert.match(run('r.story'),/各执一词.*交班牌/);
});

test('持伪件败露后被还击，已查明才接上旧案，不能暗示旧指控属实',()=>{
  const {run}=fixture();
  run(`const prior={id:'伪证前案',turn:state.turn-1,target:W,name:W,status:'exposed',title:'伪造败露',
      leverage:'她私下把王府来信送到乐署。',goal:'让她少几分宠爱',purpose:'favor',reaction:'还击'};
    state.layoutResults.push(prior);
    const sc={id:'伪证回击',stage:'布子',who:W,method:'duty',severity:2,clues:[]};
    state.schemes.push(sc);openResponse(sc,{source:{id:prior.id,type:'还击',ref:'layout:'+prior.id}});
    const snap=JSON.stringify(state),unknown=resolveResponse(sc);
    state=JSON.parse(snap);pendingResponse().response.identified=true;
    const known=resolveResponse(pendingResponse());`);
  assert.doesNotMatch(run('unknown.story+JSON.stringify(layoutDrafts.get(unknown).facts)'),/伪件|伪造败露|陈妃|王府来信/);
  assert.match(run('known.story'),/伪件已被识破/);
  assert.doesNotMatch(run('known.story'),/王府来信/);
  assert.equal(run('layoutDrafts.get(known).facts.前案.伪造已被识破'),true);
});
test('各案的胜负理由跟着实查的内容走，没查、查空和旧档同题异文不借新证断案',()=>{
  const {run,val}=fixture();
  run(`const hearings=[];
    for(const [kind,d] of Object.entries(RESPONSE_CASES)){
      const sc={id:'质问-'+kind,stage:'布子',who:A,method:kind,severity:2,clues:[]};
      state.schemes.push(sc);openResponse(sc);
      const snapshot=JSON.stringify(state),index=d.dispute.lead;
      const [,title,text]=d.leads[index];
      for(const got of ['没查','查空','旧文','实证'])for(const defended of [true,false]){
        state=JSON.parse(snapshot);
        const pending=pendingResponse(),reply=pending.response;
        if(got!=='没查')reply.checked=[index];
        if(got==='实证'||got==='旧文')reply.evidence=[{id:'check-'+index,title,text:got==='实证'?text:'只看清了日期'}];
        layoutRoll=()=>({won:!defended,roll:defended?99:0});
        const result=resolveResponse(pending),f=layoutDrafts.get(result).facts;
        const actual=got==='实证'?d.dispute:d;
        hearings.push({kind,got,story:result.story,reason:f.转折依据,want:defended?actual.defense:actual.weakness,
          title,text,has:f.证据.length,disclosed:f.对手});
      }
      step();
    }`);
  const rows=val('hearings');
  assert.equal(rows.length,11*4*2);
  for(const row of rows){
    assert.equal(row.reason,row.want,row.kind);
    assert.ok(row.story.includes(row.reason));
    assert.equal(row.disclosed,'未明');
    assert.equal(row.has,['旧文','实证'].includes(row.got)?1:0);
    assert.equal(row.story.includes(row.title),!!row.has);
    assert.equal(row.story.includes(row.text),row.got==='实证');
    assert.doesNotMatch(row.story,/两份曲谱|席次在你到场前|换班的人并未接到|[！？]。| undefined/);
  }
});
test('新改位、得召会接上新的争点，原类共用冷却且同一由头不能再立案',()=>{
  for(const [type,base,next] of [['位次','duty','precedence'],['争召','steal','dismissal']]){
    const {run}=fixture();
    run(`state.turn=56;state.protagonist.rank='嫔';state.protagonist.attributes.忌惮=55;
      state.relationships.皇帝.value=80;state.relationships[W].value=32;
      const type='${type}',base='${base}',variant='${next}';
      const newEvent=()=>{if(type==='位次')state.rankProg.rankChangedTurn=state.turn-1;
        else state.bedchamber={log:[{kind:'me',turn:state.turn-1}]};};
      newEvent();
      const first=sharedLayoutInterest(state,W);
      const last={id:'前次问话',done:true,stage:'已了',who:A,firedTurn:state.turn-9,method:base,
        response:{kind:base,source:{type,kind:base,ref:'stake:旧事'}}};
      state.schemes.push(last);
      const candidate=()=>responseCandidate(state,W),choose=()=>chooseResponseMethod(state,candidate());
      const early=candidate(),stillBlocked=choose();
      last.firedTurn--;
      const host=candidate(),method=chooseResponseMethod(state,host),sc=spawnScheme(state,W,method);
      openResponse(sc,host);collectLayoutEvidence(state,sc,0);
      const before=JSON.stringify([pendingResponse().response,responseOdds(sc)]);
      restore();
      const kept=JSON.stringify([pendingResponse().response,responseOdds(pendingResponse())])===before;
      const result=resolveResponse(pendingResponse()),facts=layoutDrafts.get(result).facts;
      const spent=sharedLayoutInterest(state,B);
      state.turn+=9;newEvent();
      const after=sharedLayoutInterest(state,W);
      const reverseBlocked=chooseResponseMethod(state,{who:W,source:after,intent:host.intent});
      state.turn++;const available=chooseResponseMethod(state,{who:W,source:after,intent:host.intent});
    `);
    assert.equal(run('first.kind'),base);
    assert.equal(run('early.source.kind'),next);
    assert.equal(run('stillBlocked'),null);
    assert.equal(run('method.id'),next);
    assert.equal(run('kept'),true);
    assert.equal(run('facts.对手'),'未明');
    assert.equal(run('result.goal'),run('RESPONSE_CASES[variant].title'));
    assert.ok(run('facts.关联===host.source.context&&facts.证据[0].题名===RESPONSE_CASES[variant].leads[0][1]'));
    assert.ok(run('result.story.includes(result.goal)&&!result.story.includes(RESPONSE_CASES[base].title)'));
    assert.ok(run('!spent||spent.ref!==first.ref'));
    assert.equal(run('after.kind'),base);
    assert.equal(run('reverseBlocked'),null);
    assert.equal(run('available.id'),base);
  }
});

test('争宠、积怨不凭空捏造召见或换位。手中实据明确指认时按原件开案',()=>{
  const {run}=fixture();
  run(`const guesses=new Set();
    for(let i=0;i<80;i++){
      state.turn++;
      for(const purpose of ['favor','fear'])
        guesses.add(chooseResponseMethod(state,{who:W,intent:{purpose}})?.id);
    }
    const supported=['precedence','dismissal'].map(kind=>{
      state.secrets=[{id:'据',holder:W,who:'player',kind:'把柄',level:2,text:RESPONSE_CASES[kind].title}];
      const source=responseSource(state,W);
      return chooseResponseMethod(state,{who:W,source})?.id;
    });`);
  assert.equal(run("guesses.has('precedence')||guesses.has('dismissal')"),false);
  assert.equal(run('supported.join()'),'precedence,dismissal');
});

test('把柄涉及冷宫等处所仍可正常演绎，实质追加处分仍被拒绝',()=>{
  const {run}=fixture();
  run(`layoutRoll=()=>({won:true,roll:31});
    const r=pressure(A),mark=layoutDrafts.get(r);
    mark.facts.把柄='沈常在遣人将一幅画送去冷宫。';
    const scene='你在御前摊开札记，道沈常在遣人将一幅画送去冷宫，沈常在答说此事有由头。你拿出乐署旧谱，说朱笔写着仍依旧腔。沈常在垂眼，不肯答后一句。';
    const ending='帝再唤沈常在时，语气已不似从前亲近。';
    const parse=words=>parseLayoutStory(JSON.stringify({status:mark.status,target:mark.target,purpose:mark.purpose,scene:words,ending}),mark,state);`);
  assert.match(run('parse(scene)'),/送去冷宫/);
  assert.throws(()=>run('parse(scene+"帝当场将沈常在打入冷宫。")'));
  assert.throws(()=>run('parse(scene+"帝下旨罚她去冷宫。")'));
});

test('真实拜访对象开口时使用名册身份，不延续上一场的帝；主控别名不得被识作 NPC',()=>{
  const {run}=fixture();
  run(`var p={hasEvent:true,eventSource:'皇帝',scene:{state:'ongoing',who:'皇帝',parts:[{type:'say',who:A,text:'美人来了。'}]}};
    Game.recoverVisitOpening(p,A);`);
  assert.equal(run('p.scene.who'),run('A'));
  assert.equal(run('p.eventSource'),run('A'));
  run(`sceneCtx={who:A,lines:[{who:'me',text:'嫔妾今日来请安。'}]};
    var alias=consortTitleOf(state.protagonist.name,state.protagonist.rank,'',state);
    var parts=Game.sceneParts({who:A,parts:[
      {type:'say',who:alias,text:'嫔妾今日来请安。'},
      {type:'say',who:'裴',text:'嫔妾今日来请安。'},
      {type:'say',who:A,text:'你有心了。'},
      {type:'quote',who:alias,text:'嫔妾今日来请安。'}]});`);
  assert.equal(run('parts.filter(x=>x.type==="say").length'),1);
  assert.equal(run('parts.find(x=>x.type==="say").who'),run('A'));
  assert.equal(run('parts.some(x=>x.type==="quote")'),true);
});

test('结案不采纳的第一份回包可在同一行动内纠正一次，最终仅留有效回包',async()=>{
  const {run}=fixture();
  run(`layoutRoll=()=>({won:true,roll:31});const r=pressure(A),mark=layoutDrafts.get(r);
    const good=JSON.stringify({status:mark.status,target:mark.target,purpose:mark.purpose,
      scene:'御前点到新腔，你问沈常在，两人合谱，怎说成自己一人改腔？你翻开乐署旧谱，朱笔写着仍依旧腔。沈常在欲辩，目光落在旧谱上。你请她亲口辨明哪处改过，她翻过一页，终究没有接话。',ending:'帝再唤沈常在时，语气已疏远。'});
    const job={controller:new AbortController()};var calls=[];
    storyInk=()=>({id:'same',sent:0});
    callModel=async (req,opts)=>{opts.inkAction.sent++; calls.push(opts);
      if(calls.length===1){const e=new Error('每份证据须写清');e.invalidJson=true;throw e}
      return good;
    };`);
  assert.match(await run('requestLayoutStory(state,mark,job)'),/乐署旧谱/);
  assert.equal(run('calls.length'),2);
  assert.equal(run('calls[0].inkAction===calls[1].inkAction'),true);
  assert.equal(run('job.raw===good'),true);
  assert.match(run('calls[1].messages.at(-1).content'),/每份证据须写清/);
});

test('会面原话只随实际听话人送回，晋位、帝的别称及不在场者分开',()=>{
  const {run}=fixture();
  run(`const spoken=scenePlayerWords({lines:[
    {who:'me',listener:A,text:'（行礼）嫔妾想看旧谱。'},
    {who:'npc',name:A,text:'请坐。'},
    {who:'me',listener:'皇帝',text:'请陛下过目。'},
    {who:'me',listener:A,text:'（结束对话）'}]});
    history=[{turn:state.turn,playerWords:spoken}];`);
  assert.equal(run('scenePlayerWordRecall(state,A,history).length'),1);
  assert.equal(run('scenePlayerWordRecall(state,B,history).length'),0);
  assert.match(run('scenePlayerWordBrief(state,"帝")'),/请陛下过目/);
  assert.doesNotMatch(run('scenePlayerWordBrief(state,"帝")'),/旧谱/);
  assert.equal(run('forgedDraftDateFits({time:{era:"淳熙"}},"残页：永安二年八月，某宫登记。")'),false);
  assert.equal(run('forgedDraftDateFits({time:{era:"淳熙"}},"残页：淳熙八年三月，某宫登记。")'),true);
});

test('漏写来使字段时，只凭确证入场和本人传话原文更正开场归属，不让主人或旁人冒领关系',()=>{
  const {run}=fixture();
  run(`state.npcs[A].rank=rankWithGrade('皇后');
  const p={eventSource:A,narrative:'方姑姑话音刚落，殿外采薇掀帘进来，低声道：“小主，椒房殿来了位嬷嬷，说是奉皇后娘娘的意思，来问一句。”那嬷嬷入殿福身，眉眼不抬。',
  scene:{who:A,speakers:[A],parts:[{type:'say',who:A,text:'裴美人安好。皇后娘娘听说近来在议红参炖鸡的事，叫老奴来问一句：这鸡，是打算自己备，还是借正殿的手？'}]}};
  guardScenePresence(p);
  const e=sceneEnvoy(p);
  const noEntry={narrative:'椒房殿来了位嬷嬷，说是奉皇后娘娘的意思，尚在门外。',scene:{who:A,parts:[{type:'say',who:A,text:'皇后娘娘叫老奴来问一句。'}]}};
  guardScenePresence(noEntry);
  const quoted={narrative:'椒房殿来了位嬷嬷，说是奉皇后娘娘的意思。那嬷嬷入殿。',scene:{who:A,parts:[{type:'quote',who:A,text:'皇后娘娘叫老奴来问一句。'}]}};
  guardScenePresence(quoted);`);
  assert.equal(run('e.from'),run('A'));
  assert.equal(run('e.who'),'椒房殿嬷嬷');
  assert.equal(run('sceneSpeaker(p,p.scene)'),'椒房殿嬷嬷');
  assert.equal(run('p.scene.parts[0].who'),'椒房殿嬷嬷');
  assert.equal(run('relInCast(A,castSetOf(p))'),false);
  assert.equal(run('sceneEnvoy(noEntry)'),null);
  assert.equal(run('sceneEnvoy(quoted)'),null);
});

test('传话开场含动作段、多句或「派/差」等表达时仍归属来使，且不把来使动作改成主人引语',()=>{
  const {run}=fixture();
  run(`state.npcs[A].rank=rankWithGrade('皇后');
  const p={eventSource:A,narrative:'椒房殿派来一位宫女入殿，说是奉皇后娘娘之命来传话。',
    scene:{who:A,speakers:[A],parts:[
      {type:'act',who:A,text:'入殿福了福身。'},
      {type:'say',who:A,text:'皇后娘娘差奴婢来问一声。'},
      {type:'say',who:A,text:'这匹纱是明日送去，还是留在殿里？'}
    ]}};
  guardScenePresence(p);
  const e=sceneEnvoy(p);
  const explicitAct={narrative:'椒房殿来了位嬷嬷，奉皇后娘娘之命。',
    scene:{envoy:{from:A,who:'椒房殿嬷嬷'},who:A,parts:[
      {type:'act',who:A,text:'欠了欠身。'},
      {type:'act',who:A,text:'提起皇后平日的规矩。'},
      {type:'say',who:A,text:'老奴奉命来问一声。'}
    ]}};
  guardScenePresence(explicitAct);
  const firstPerson={narrative:'椒房殿的嬷嬷进殿，奉皇后娘娘之命。',
    scene:{who:A,parts:[{type:'say',who:A,text:'本宫亲自来问皇后娘娘叫老奴来的事。'}]}};
  guardScenePresence(firstPerson);`);
  assert.equal(run('e.from'),run('A'));
  assert.equal(run('e.who'),'椒房殿宫女');
  assert.equal(run('p.scene.parts[0].who'),'椒房殿宫女');
  assert.equal(run('p.scene.parts[0].type'),'act');
  assert.equal(run('p.scene.parts[1].who'),'椒房殿宫女');
  assert.equal(run('p.scene.parts[2].who'),'椒房殿宫女');
  assert.equal(run('explicitAct.scene.parts[0].type'),'act');
  assert.equal(run('explicitAct.scene.parts[0].who'),'椒房殿嬷嬷');
  assert.equal(run('explicitAct.scene.parts[1].type'),'narr');
  assert.equal(run('sceneEnvoy(firstPerson)'),null);
});
