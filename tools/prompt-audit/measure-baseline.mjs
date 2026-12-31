// 沿真实调用链截取《红墙引》dev 分支全部主要场景的出站 messages，计量实际字数、结构占比、重复规则及 XHS fit() 行为。
// 全程离线（复用 harness.mjs 的 fetch 拦截），不调用真实模型。
import {writeFileSync} from 'node:fs';
import {world,BASE_SETUP,LONG_SETUP,SCENE_SETUP} from './harness.mjs';

const XHS_DIALOGUE_STYLE="【对白表达·每轮执行】先回应玩家实际说的事，按人物身份、所知和眼下目的直接表达态度、行动或真实答复。可以自然结束，不必抛问题维持对话。禁止把“是……还是……”“我只问你一句”“你倒说说”等当作固定收尾；只有人物确实需要澄清未知事实、且关系和场合合理时才问具体问题。不要用反问代替回答、复述玩家话或逼出二选一；不改变剧情事实、规则或既定输出格式。";
const XHS_HINT='\n【平台输出限制】只能输出不超过约 2048 token 的完整 JSON。保留必要字段、引用和结构，不要重复旁白与说明。';
const XHS_LIMIT=12000-XHS_DIALOGUE_STYLE.length-2; // 11829

function analyzeXhsFit(messages){
  const list=messages.map(m=>({role:m.role,content:String(m.content||'')}));
  list[list.length-1].content+=XHS_HINT;
  const total=list.reduce((n,m)=>n+m.content.length,0);
  if(total<=XHS_LIMIT) return {fitsDirectly:true,totalAfterHint:total,limit:XHS_LIMIT,margin:XHS_LIMIT-total,droppedHistory:0,chunks:0,each:null,hardFail:null};
  let dropped=0;
  while(list.reduce((n,m)=>n+m.content.length,0)>XHS_LIMIT && list.length>2){
    const i=list.findIndex((m,j)=>j>0&&j<list.length-1&&m.role!=='system');
    if(i<0) break;
    list.splice(i,1); dropped++;
  }
  const afterDrop=list.reduce((n,m)=>n+m.content.length,0);
  if(afterDrop<=XHS_LIMIT) return {fitsDirectly:false,fitsAfterHistoryDrop:true,totalAfterHint:total,afterDrop,limit:XHS_LIMIT,droppedHistory:dropped,chunks:0,each:null,hardFail:null};
  const last=list[list.length-1];
  const systems=list.slice(0,-1).map(m=>m.content).join('\n');
  if(last.content.length>10000) return {fitsDirectly:false,totalAfterHint:total,afterDrop,limit:XHS_LIMIT,droppedHistory:dropped,chunks:0,each:null,hardFail:'user>10000'};
  const budget=XHS_LIMIT-last.content.length-100;
  if(budget<1200) return {fitsDirectly:false,totalAfterHint:total,afterDrop,limit:XHS_LIMIT,droppedHistory:dropped,chunks:0,each:null,hardFail:`budget<1200 (${budget})`};
  let chunks=0;
  for(let p=0;p<systems.length;){
    let end=Math.min(p+9000,systems.length);
    if(end<systems.length){const cut=systems.lastIndexOf('\n',end);if(cut>p+6000)end=cut+1;}
    chunks++;p=end;
  }
  if(chunks>10) return {fitsDirectly:false,totalAfterHint:total,afterDrop,limit:XHS_LIMIT,droppedHistory:dropped,chunks,each:null,hardFail:'chunks>10'};
  const each=Math.max(180,Math.floor(budget/chunks)-30);
  return {fitsDirectly:false,fitsAfterHistoryDrop:false,totalAfterHint:total,afterDrop,limit:XHS_LIMIT,droppedHistory:dropped,chunks,each,budget,hardFail:null};
}

function summarize(name,category,setup,body){
  const msgs=body.messages||[];
  const sysChars=msgs.filter(m=>m.role==='system').reduce((n,m)=>n+String(m.content).length,0);
  const userChars=msgs.length?String(msgs[msgs.length-1].content).length:0;
  const histChars=msgs.slice(0,-1).filter(m=>m.role!=='system').reduce((n,m)=>n+String(m.content).length,0);
  const total=sysChars+userChars+histChars;
  const fullText=msgs.map(m=>m.content).join('\n');
  const markers=['COPY_STYLE_RULE','叙事人称','称呼','旁白称','知情','不替玩家','options','只输出','只返回','JSON','待办','银两','把柄','退场名单'];
  const counts={
    jsonRemind:(fullText.match(/只(?:输出|返回|交)[^。\n]{0,20}JSON/g)||[]).length,
    secondPerson:(fullText.match(/称(?:玩家|主控)(?:为)?「你」|用第二人称「你/g)||[]).length,
    noReplacePlayer:(fullText.match(/不替(?:玩家|主控|她)/g)||[]).length,
    noEcho:(fullText.match(/不(?:重复|复述|照抄)/g)||[]).length,
    emperorCall:(fullText.match(/自称「?朕/g)||[]).length,
    optionsEmpty:(fullText.match(/options[^。\n]{0,16}(?:空数组|\[\])/g)||[]).length,
  };
  return {
    name,category,setup,
    msgCount:msgs.length,
    maxTokens:body.max_tokens,
    temperature:body.temperature,
    sysChars,histChars,userChars,total,
    xhs:analyzeXhsFit(msgs),
    counts,
    systemPreview:msgs.find(m=>m.role==='system')?.content.slice(0,220)||'',
    userPreview:msgs.at(-1)?.content.slice(0,220)||'',
  };
}

const SCENARIOS=[
  // 1. 旬首/日常/事件开场
  {name:'日常无戏（routine·闭门修习）',category:'routine',setup:'base',code:`
    state.plotMeta={graceTurn:99};
    Game.round1('本旬专注闭门临帖修习书艺。','修习·书',10,{skipDice:true});
  `},
  {name:'日常无戏（routine·复杂长档）',category:'routine',setup:'long',code:`
    state.plotMeta={graceTurn:99};
    Game.round1('本旬专注闭门临帖修习书艺。','修习·书',10,{skipDice:true});
  `},
  {name:'旬首剧情开场（event·御花园偶遇方嫔）',category:'event',setup:'base',code:`
    Game.round1('午后在御花园散步，偶遇方嫔。','外出·御花园散步',10,{skipDice:true,meetWho:'方嫔',whoHint:'方嫔',gardenWalk:true});
  `},
  {name:'旬首剧情开场（event·复杂长档+自拟行事）',category:'event',setup:'long',code:`
    Game.round1('命抱琴去内务府查问本月炭火与纸墨份例短少之事，并递话约方嫔一叙。','吩咐·查份例',10,{allowScene:true,freeAction:true,mode:{kind:'act',text:'查问本月炭火与纸墨份例短少之事，并约方嫔一叙',who:'',ctx:['内务府','份例','方嫔']}});
  `},
  {name:'登门拜访（visitNpc·普通妃嫔）',category:'visit',setup:'base',code:`
    Game.visitNpc('方嫔');
  `},
  {name:'登门拜访（visitNpc·复杂长档+家世原稿）',category:'visit',setup:'long',code:`
    state.protagonist.familyBackstory='父任江南织造，与方嫔兄长旧识，入宫前曾同赴元宵灯会，临别赠过半块青玉佩。';
    Game.visitNpc('方嫔');
  `},
  {name:'登门拜访（visitNpc·和亲公主见皇帝）',category:'visit_emp',setup:'base',code:`
    state.openingRoute={id:'heqin',title:'宁妃',prologueSeen:true,letterRulesSubmitted:true,letterRulesApproved:false};
    state.world.emperor.persona='寡言多疑，记旧物不记情话，常在夜里批折子，对<player>既提防又留心。';
    Game.visitNpc('皇帝');
  `},
  {name:'NPC主动来访（incomingVisit·方嫔登门）',category:'incoming',setup:'base',code:`
    const v={id:'方嫔',reason:'带了新焙的茶来坐坐',reasonKind:'social'};
    Game.round1('方嫔亲自登门，说是带了新焙的茶来坐坐。','来访·方嫔',0,{skipDice:true,_xunPop:true,arrival:v,displayGuest:'方嫔',hostGuest:'方嫔',whoHint:'方嫔'});
  `},
  {name:'节宴开场（banquet·中秋宫宴）',category:'banquet',setup:'base',code:`
    state.time={year:1,month:8,xun:'中旬'};
    Game.round1('中秋宫宴开席，你按位份入座。','赴宴 · 中秋宴',0,{skipDice:true,forceScene:true,mode:{kind:'fest'}});
  `},
  // 2. 场景自由对白
  {name:'场景自由对白（普通妃嫔·基础档）',category:'scene_talk',setup:'base',code:
    SCENE_SETUP('方嫔')+"Game.sceneRound('西边那棵老树今年还开花么？');"
  },
  {name:'场景自由对白（普通妃嫔·复杂长档+多轮+离场名单）',category:'scene_talk',setup:'long',code:
    SCENE_SETUP('方嫔','你也来赏花么？',`
      state.npcs.旧妃={name:'旧妃',rank:'妃',known:true,dead:true};
      for(let i=0;i<14;i++){
        sceneCtx.lines.push({who:'me',text:'第'+i+'句：方嫔可知上月内务府发的银子少了两成？',listener:'方嫔'});
        sceneCtx.lines.push({who:'npc',name:'方嫔',text:'第'+i+'句回：我也听说了些风声，不过单凭口说无凭。'});
      }
      sceneCtx.ledger=['谈及内务府份银短少','方嫔提醒须拿凭据'];
      sceneCtx.round=15;
    `)+"Game.sceneRound('那你手里那份上月签收单子，可否借我看一眼？');"
  },
  {name:'场景自由对白（皇帝·私下相处 social）',category:'scene_emp',setup:'base',code:`
    state.world.emperor.persona='寡言克制，记旧物，不喜人拿眼泪套话。';
    state.emperor.privateMood='上回御花园她避而不答，心里仍挂念她是否在防着自己。';
    state.emperor.memories=[{xun:'第6旬',type:'信物',text:'赐她白玉镇纸',open:false},{xun:'第11旬',type:'约定',text:'约好秋后看她新画的墨竹',open:true}];
  `+SCENE_SETUP('皇帝','你怎么独自站在这里吹风？')+"Game.sceneRound('臣妾只是出来透口气，陛下今日政事忙完了么？');"
  },
  {name:'场景自由对白（本宫贴身宫人·委办差事）',category:'scene_maid',setup:'base',code:
    SCENE_SETUP('抱琴','小主唤奴婢何事？')+"Game.sceneRound('你先替我拟一份邀帖草稿，列出常来往的几位，拿给我过目后再决定发不发。');"
  },
  {name:'场景自由对白（节宴多人在场）',category:'scene_banquet',setup:'base',code:
    SCENE_SETUP('方嫔','今夜月色正好，妹妹可尝了这盏桂花酿？',`
      sceneCtx.cast=['方嫔','沈美人','皇帝'];
      sceneCtx.banquet={name:'中秋宴',serial:1};
      sceneCtx.meta={where:'麟德殿',when:'戌时'};
    `)+"Game.sceneRound('（举杯向方嫔与沈美人致意）多谢方嫔关心，不知沈美人今日准备了什么雅兴？');"
  },
  {name:'场景自由对白（主动布局·伪造文书）',category:'scene_intrigue',setup:'long',code:
    SCENE_SETUP('方嫔','你今日找我，可是有要紧事？',`
      sceneCtx.intrigue={goal:'迫使方嫔放弃争掌宴之权',goalKind:'yield',fact:'仿造的签押账页',forgery:{quality:72},forgeryName:'仿造账页',evidence:[{title:'库房旧单',text:'九月少领三两炭银'}],privatePlan:'先试探她口风，再看是否亮出伪造账页'};
      sceneCtx.brief={kind:'scheme',question:'掌宴之争',stake:'胜则得掌宴主理'};
    `)+"Game.sceneRound('我听说上月库房的炭银对不上，方嫔可曾过目？');"
  },
  {name:'场景自由对白（份例对证·主持人听辩）',category:'hearing',setup:'base',code:`
    const now=xunSerial(state.time);
    const c={id:'sc-h1',who:'方嫔',target:'allotment',stage:'潜伏',severity:'中',firedTurn:13,supply:{ledger:now,witness:now,order:null,host:'皇后',openedAt:now}};
    state.schemes=[c];
    state.npcs.皇后={name:'皇后',realName:'萧氏',rank:'皇后',known:true};
    sceneCtx={who:'皇后',cast:['皇后'],meta:{where:'凤仪宫',when:'辰时'},lines:[{who:'npc',name:'皇后',text:'既已升座，你有何凭据尽管呈来。'}],ledger:[],round:1,supplyHearing:{id:'sc-h1',host:'皇后',action:'clear'}};
    phase='EVENT_CHOICE';
    Game.sceneRound('嫔妾已备齐副册与经手宫人签证，请皇后娘娘过目。');
  `},
  {name:'份例对证裁决（hearing·end）',category:'hearing_end',setup:'base',code:`
    const now=xunSerial(state.time);
    const c={id:'sc-h1',who:'方嫔',target:'allotment',stage:'潜伏',severity:'中',firedTurn:13,supply:{ledger:now,witness:now,order:null,host:'皇后',openedAt:now}};
    state.schemes=[c];
    state.npcs.皇后={name:'皇后',realName:'萧氏',rank:'皇后',known:true};
    sceneCtx={who:'皇后',cast:['皇后'],meta:{where:'凤仪宫',when:'辰时'},lines:[{who:'npc',name:'皇后',text:'既已升座，你有何凭据尽管呈来。'},{who:'me',text:'嫔妾呈上库房副册与经手宫人签字，请娘娘核查。',listener:'皇后'},{who:'npc',name:'皇后',text:'副册与签证皆合，此事本宫已明了。'}],ledger:[],round:2,supplyHearing:{id:'sc-h1',host:'皇后',action:'clear'}};
    phase='EVENT_CHOICE';
    Game.sceneEnd();
  `},
  {name:'场景自由对白（迷魂香追问）',category:'scene_incense',setup:'base',code:
    SCENE_SETUP('沈美人','头怎么有些发沉……',`
      sceneCtx.incense={who:'沈美人',remaining:2};
    `)+"Game.sceneRound('前日往我茶里换药的事，是谁指使你的？');"
  },
  // 3. 场景互动（赠礼/献艺）
  {name:'场景互动（赠礼·sceneItem）',category:'scene_gift',setup:'base',code:
    SCENE_SETUP('方嫔')+`
      const it=state.inventory[0];
      const row=Game.sendSceneAct('','这方湖丝帕子是我新绣的，送与方嫔姐姐留着使。');
      const msg=Game.giftMsg(it,'方嫔','这方湖丝帕子是我新绣的，送与方嫔姐姐留着使。',true,row);
      Game.requestScene(msg,'',MAX_OUTPUT_TOKENS,true,true,false,{who:'方嫔',item:it,canTransfer:true,intentText:'送帕子'});
    `
  },
  {name:'场景互动（献艺·抚琴）',category:'scene_perf',setup:'base',code:
    SCENE_SETUP('皇帝','既在此处，不如抚一曲听听。')+`
      const row=Game.sendSceneAct('（抚琴一曲）','臣妾献丑了。');
      const msg=Game.perfMsg({improv:true,skill:'琴'},'皇帝','臣妾献丑了。',row);
      Game.requestScene(msg,'',MAX_OUTPUT_TOKENS,true,true,false,null,{who:'皇帝',skill:'琴',kind:'perf'});
    `
  },
  // 4. 结算与复核
  {name:'场景收场结算（settle·普通妃嫔·基础档）',category:'settle',setup:'base',code:
    SCENE_SETUP('方嫔')+`
      sceneCtx.lines.push({who:'me',text:'我下旬替你把《漱玉词》借来。',listener:'方嫔'},{who:'npc',name:'方嫔',text:'那便有劳妹妹了。'});
      Game.sceneEnd();
    `
  },
  {name:'场景收场结算（settle·复杂长档+多轮+待办+布局）',category:'settle',setup:'long',code:
    SCENE_SETUP('方嫔','你今日找我，可是有要紧事？',`
      sceneCtx.scheme={id:'sc1',who:'方嫔',target:'reputation',severity:'中',methodName:'构陷份例',exposed:false};
      for(let i=0;i<12;i++){
        sceneCtx.lines.push({who:'me',text:'第'+i+'轮：我已查清账册并非我经手，请你当众收回此言。',listener:'方嫔'});
        sceneCtx.lines.push({who:'npc',name:'方嫔',text:'第'+i+'轮：若你拿不出副册对证，我岂能凭空认错？'});
      }
    `)+"Game.sceneEnd();"
  },
  {name:'场景收场结算（settle·皇帝私下收场）',category:'settle_emp',setup:'base',code:`
    state.world.emperor.persona='寡言克制，记旧物。';
    state.emperor.memories=[{xun:'第11旬',type:'约定',text:'约好看墨竹',open:true}];
  `+SCENE_SETUP('皇帝','今日难得清静。')+`
      sceneCtx.lines.push({who:'me',text:'臣妾已把墨竹画好了，改日呈给陛下。',listener:'皇帝'},{who:'npc',name:'皇帝',text:'好，朕记着。'});
      Game.sceneEnd();
    `
  },
  {name:'对白事实复核（reviewDialogueRecord）',category:'review',setup:'long',code:
    SCENE_SETUP('方嫔')+`
      sceneCtx.lines.push({who:'me',text:'抱琴你先拿五两银子替我送去给方嫔，再把那本诗集替我借回来。',listener:'抱琴'},
        {who:'npc',name:'抱琴',text:'奴婢这就收好五两银子，替小主送去并借诗集。'});
      const rows=Game.sceneItemReviewRows(sceneCtx);
      const entries=dialogueTaskEntries(state,sceneCtx,rows.map(x=>x.text).join('。'));
      const items=Game.sceneItemCandidates(sceneCtx,rows);
      reviewDialogueRecord(state,sceneCtx,rows,entries,items,['dialogueFacts','dialogueGifts','taskUpdates','residenceMove','sceneItemTransfers']);
    `
  },
  // 5. 承宠夜话与次晨
  {name:'承宠夜话开场（chamber·opening）',category:'chamber',setup:'base',code:`
    state.world.emperor.persona='念旧寡言，重分寸。';
    const n={turn:state.turn,time:fmtTime(),where:'养心殿',visit:false,source:'incense',phase:'summons',mood:'平静',events:[],distance:'none',offer:null,outcome:null,actions:[]};
    callModel('',{messages:chamberOpeningMessages(n),modelLane:'story',expect:'payload'});
  `},
  {name:'承宠夜话次晨收场（chamber·morning）',category:'chamber_morning',setup:'base',code:`
    state.world.emperor.persona='念旧寡言，重分寸。';
    const n={turn:state.turn,time:fmtTime(),where:'养心殿',visit:false,source:'incense',phase:'rest',mood:'温和',events:[{kind:'hand',mutual:true}],distance:'none',offer:null,outcome:'separate',actions:[]};
    sceneCtx={who:'皇帝',night:n,lines:[]};
    callModel('',{messages:buildSettleMessages('按昨夜实际记录写清晨的分别。只有 talk=true 的原话可作 bond 依据。\\n'+JSON.stringify({outcome:'separate',talk:true,lines:[{who:'player',text:'夜深了，各自歇息吧。'},{who:'emperor',say:['好，明早再送你回宫。']}]})),modelLane:'story',expect:'payload'});
  `},
  // 6. 宫务/后台/专项
  {name:'宫务短行动（courtAction）',category:'court_action',setup:'base',code:`
    const c={id:'c1',kind:'free',item:'内务府炭银副册',traces:[{sign:'私印缺角'}],trail:[{notice:'内务府炭银副册去向不明，各宫议论纷纷。',heard:14}]};
    const move={c,key:'protect',input:'命人将炭银副册封存入匣。',fact:'已将副册封存入匣。'};
    const req=courtActionRequest(move,'',{freeAction:true},{},[],null);
    callModel('',{messages:req.messages,maxTokens:req.maxTokens});
  `},
  {name:'王爷/侍卫私下往来（romance·正常对白）',category:'romance',setup:'base',code:`
    const id=Object.keys(Romance.cast)[0];
    const p=Romance.person(state,id);
    p.stage='friend';p.first={turn:6,place:'garden',greeting:'久仰。'};
    p.memories=[{key:'m1',turn:8,place:'garden',words:'殿下安好。',say:'免礼，今日风大。',act:'颔首',step:'talk',you:'unclear',he:'unclear',visit:'none',gift:'none',mail:'none'}];
    const c={s:state,p,id,turn:state.turn,key:'r-14-1',channel:'face',face:true,place:'garden',near:['方嫔'],allowed:['talk','probe','confidant','refuse','part'],gifts:['none','offer'],visits:['none','offer'],words:'方才听闻宫门外雨雪大了，殿下出宫时多加件披风吧。',session:{meeting:p.first,duty:'宗亲入宫请安'}};
    RomanceModel.turn(c,new AbortController().signal,[]);
  `},
  {name:'王爷/侍卫独立核收（romance·review）',category:'romance_review',setup:'base',code:`/* handled in loop */`},
  {name:'宫外亲眷来信（outside·家书托事）',category:'outside',setup:'base',code:`
    if(!state.familyHouse?.people?.length){state.familyHouse={house:'江府',people:[{role:'母亲',name:'林氏',alive:true,reach:'known'}],mail:[],friends:{}};}
    const p=state.familyHouse.people[0];
    const c=OutsidePalace.context(0,'official','errand',p,'');
    const msgs=OutsidePalace.messages(c,'女儿在宫中安好，烦请家中替我打听一下内务府采买旧账的经手人。');
    callModel('',{messages:msgs,privateLife:true,expect:'outsideReply'});
  `},
  {name:'妃嫔近况合写（npcJournal·全宫长档）',category:'journal',setup:'long',code:`
    const roster=Object.entries(state.npcs).filter(([id,n])=>n?.known&&!n.dead&&id!=='皇帝').slice(0,8).map(([id,n])=>({id,name:n.name,rank:n.rank,traits:n.profile?.traits||[]}));
    callModel('',{messages:[{role:'system',content:NPC_JOURNAL_SYSTEM},{role:'user',content:JSON.stringify({turn:state.turn,roster})}],privateLife:true,expect:'privateLife'});
  `},
  {name:'暗流布局成戏（layoutStory）',category:'layout',setup:'base',code:`
    callModel('',{messages:[{role:'system',content:LAYOUT_SCENE_PROMPT},{role:'user',content:JSON.stringify({status:'success',target:'方嫔',purpose:'揭破其私扣份银',cast:['方嫔','皇后'],facts:['库房副册与领用簿差三两','经手宫人已签字']})}],expect:'layoutResult'});
  `},
  {name:'梳妆匹配（dressing）',category:'dressing',setup:'base',code:`
    requestDressing('抱琴','hair',{name:'青玉兰花簪',color:'青白',material:'青玉'},[{id:'h1',name:'双环望仙髻'},{id:'h2',name:'垂挂髻'}]);
  `},
  {name:'宫市上新（market）',category:'market',setup:'base',code:`
    callModel('一年五月，请生成五样夏季市货。',{messages:[{role:'system',content:MARKET_SYSTEM},{role:'user',content:'一年五月，请生成五样夏季市货。'}],expect:'market'});
  `},
  {name:'通用后备（buildMessages full·长档）',category:'full_fallback',setup:'long',code:`
    callModel('本旬巡查各宫份例并与方嫔议事。',{kind:'full'});
  `},
];

const results=[];
for(const sc of SCENARIOS){
  const w=world();
  w.run(sc.setup==='long'?LONG_SETUP:BASE_SETUP);
  let r;
  if(sc.name.includes('romance·review')){
    const sent=[];
    let turnNo=0;
    w.ctx.fetch=(url,opts)=>{
      const body=JSON.parse(opts.body);
      sent.push(body);
      turnNo++;
      if(turnNo===1){
        const id=w.run('Object.keys(Romance.cast)[0]');
        const reply={id:'r-14-2',who:id,say:'既如此，本王自当遵命。',act:'拱手退后一步',step:'refuse',you:'no',he:'unclear',basis:'往后不必再私下相见了',reply:'既如此，本王自当遵命。',visit:'none',gift:'none',mail:'none',reveal:'',witness:'',boundaryBy:'player'};
        return Promise.resolve({ok:true,status:200,headers:{get:()=>'application/json'},text:()=>Promise.resolve(JSON.stringify({choices:[{message:{content:JSON.stringify(reply)},finish_reason:'stop'}]}))});
      }
      return new Promise(()=>{});
    };
    w.run(`
      const id=Object.keys(Romance.cast)[0];
      const p=Romance.person(state,id);
      p.stage='friend';p.first={turn:6,place:'garden',greeting:'久仰。'};
      const c={s:state,p,id,turn:state.turn,key:'r-14-2',channel:'face',face:true,place:'garden',near:[],allowed:['talk','refuse','part'],gifts:['none'],visits:['none'],words:'往后不必再私下相见了，请殿下自重。',session:{meeting:p.first}};
      Romance.current=()=>true;
      RomanceModel.turn(c,new AbortController().signal,[]);
    `);
    for(let i=0;i<50&&sent.length<2;i++) await new Promise(res=>setImmediate(res));
    r={bodies:sent.length>=2?[sent[1]]:[]};
  } else {
    r=await w.capture(sc.code);
  }
  if(r.error||!r.bodies.length){
    results.push({name:sc.name,category:sc.category,setup:sc.setup,error:r.error||'no request captured'});
  }else{
    results.push(summarize(sc.name,sc.category,sc.setup,r.bodies[0]));
  }
}

writeFileSync('tools/prompt-audit/baseline-metrics.json',JSON.stringify(results,null,2));
console.log('Scenario | Setup | Total | Sys | Hist | User | XHS Direct? | Chunks / Each | Fail');
console.log('---|---|---|---|---|---|---|---|---');
for(const x of results){
  if(x.error){console.log(`${x.name} | ${x.setup} | ERR: ${x.error.slice(0,80)}`);continue;}
  const xhs=x.xhs;
  const direct=xhs.fitsDirectly?`YES (margin ${xhs.margin})`:xhs.fitsAfterHistoryDrop?`DROP_HIST(${xhs.droppedHistory})`:`COMPRESS`;
  const ck=xhs.chunks?`${xhs.chunks}ch / ${xhs.each}字`:'-';
  console.log(`${x.name} | ${x.setup} | ${x.total} | ${x.sysChars} | ${x.histChars} | ${x.userChars} | ${direct} | ${ck} | ${xhs.hardFail||'-'}`);
}
