/* 源自 dev v522，保留 rules.js 的本地规则。统一使用局内随机数。 */
const DECOR_COST=10;
const DECOR_ROOMS=[
  {id:'suju',name:'素居',file:'assets/rooms/suju.jpg',thumb:'assets/rooms/thumbs/suju.jpg',cost:0},
  {id:'qingling',name:'青绫',file:'assets/rooms/qingling.jpg',thumb:'assets/rooms/thumbs/qingling.jpg',cost:DECOR_COST,beta:true},
  {id:'zixiao',name:'紫绡',file:'assets/rooms/zixiao.jpg',thumb:'assets/rooms/thumbs/zixiao.jpg',cost:DECOR_COST},
  {id:'xuanlu',name:'玄炉',file:'assets/rooms/xuanlu.jpg',thumb:'assets/rooms/thumbs/xuanlu.jpg',cost:DECOR_COST},
  {id:'zhuwei',name:'朱帷',file:'assets/rooms/zhuwei.jpg',thumb:'assets/rooms/thumbs/zhuwei.jpg',cost:DECOR_COST},
  {id:'bisha',name:'碧纱',file:'assets/rooms/bisha.jpg',thumb:'assets/rooms/thumbs/bisha.jpg',cost:DECOR_COST}
];
function ensureDecor(s){
  s=s||state;if(!s)return {unlocked:['suju'],current:'suju'};
  const d=(s.decor&&typeof s.decor==='object')?s.decor:(s.decor={});
  if(!Array.isArray(d.unlocked))d.unlocked=[];
  d.unlocked=d.unlocked.filter(id=>DECOR_ROOMS.some(r=>r.id===id));
  if(!d.unlocked.includes('suju'))d.unlocked.unshift('suju');
  for(const r of DECOR_ROOMS)if(r.beta&&!d.unlocked.includes(r.id))d.unlocked.push(r.id); // 内测限定款默认解锁
  if(!DECOR_ROOMS.some(r=>r.id===d.current))d.current='suju';
  return d;
}
function xunSerial(t){return ((Number(t.year)||1)-1)*24+((Number(t.month)||1)-1)*2+(t.xun==='下旬'?1:0)}
function requestedFastPace(s=typeof state==='undefined'?null:state){return s?.fastPace===true}
function fastPace(s=typeof state==='undefined'?null:state){return s?.time?.fastMonth===true}
function paceStatusText(s){
  const active=fastPace(s),next=requestedFastPace(s);
  return active===next?`本月${active?'快进 · 数值 ×2':'通常 · 数值 ×1'}`:`本月仍为${active?'快进 · 数值 ×2':'通常 · 数值 ×1'}，下月起切换为${next?'快进 · 数值 ×2':'通常 · 数值 ×1'}`;
}
function paceDelta(delta,s=typeof state==='undefined'?null:state){return delta*(fastPace(s)?2:1)}
function paceRememberDate(s,previousSerial){
  const now=xunSerial(s.time),turn=Number(s.turn)||0,step=now-previousSerial;
  const trail=s.paceTrail||[],last=trail.at(-1);
  if(step!==(last?.step??1)){
    s.paceTrail=trail;
    trail.push({turn,serial:now,step});
  }
}
function paceSerialAtTurn(s,turn){
  const now=xunSerial(s.time),current=Number(s.turn)||0,d=Math.trunc(Number(turn))-current;
  if(d>0){
    if(requestedFastPace(s))return now+(s.time.xun==='下旬'?0:-1)+2*d;
    return now+d;
  }
  const trail=s.paceTrail||[];
  if(!trail.length||d===0)return now+d;
  for(let i=trail.length-1;i>=0;i--){
    const a=trail[i];
    if(turn>=a.turn)return a.serial+(turn-a.turn)*a.step;
  }
  const first=trail[0];
  return first.serial-first.step+turn-first.turn+1;
}
function paceElapsedSince(s,turn){
  return xunSerial(s.time)-paceSerialAtTurn(s,turn);
}
function paceTurnsUntil(s,serial){
  const remaining=Math.max(0,serial-xunSerial(s.time));
  if(!requestedFastPace(s)||!remaining)return remaining;
  return s.time?.xun==='上旬'?1+Math.ceil((remaining-1)/2):Math.ceil(remaining/2);
}
function advanceCourtClock(s){
  const before=xunSerial(s.time);
  s.turn=(Number(s.turn)||0)+1;
  s.time=advanceTime(s.time,requestedFastPace(s));
  paceRememberDate(s,before);
}
function pregnancyTimeLeft(s,p){
  const start=Number(p.startTurn??s.turn)||0;
  const due=Number(p.dueTurn??start+20);
  return paceTurnsUntil(s,paceSerialAtTurn(s,start)+due-start);
}
function displayedXun(t){return t?.fastMonth?'':t?.xun||''}
function turnDateLabel(turn,s=state){ // 事项 due 用存档 turn，换算为当前游戏历法上的年月旬
  if(turn==null||!Number.isFinite(Number(turn))||!s?.time)return '';
  const now=xunSerial(s.time);
  const due=Math.max(0,paceSerialAtTurn(s,turn));
  const yearDelta=Math.floor(due/24)-Math.floor(now/24);
  const label=MONTHS[Math.floor((due%24)/2)+1]+(((Number(turn)===(Number(s.turn)||0)&&s.time.fastMonth)||(requestedFastPace(s)&&Number(turn)>(Number(s.turn)||0)&&Math.floor(due/2)>Math.floor(now/2)))?'':due%2?'下旬':'上旬');
  return (yearDelta===1?'明年':yearDelta===-1?'去年':yearDelta?`${toCN(Math.floor(due/24)+1)}年`:'')+label;
}
const FESTIVALS=[
  {id:'yuandan',m:1,x:'上旬',name:'元日大朝宴',scale:'大宴',
   host:'帝与皇后同席，太后若在世则同临',
   scene:'正月初一天未亮宫门即启，帝御含元殿受百官与命妇朝贺，午后移驾麟德殿赐宴。后妃依位份列席，座次便是体面；席上进椒柏酒、五辛盘，散席后按位份颁彩胜、衣料。',
   chance:['座次升沉，谁被挪前、谁被挪后','母族命妇入宫朝贺，递话、托事，或带来外朝风声','席前献贺、呈物，一年里头一个露脸的机会','与皇后、太后同席的分寸，及旁人看在眼里的亲疏'],
   rule:'一年之首最重礼数，失仪会传遍六宫；也是新岁立威、结识命妇之机，也可以是旧怨发难之机。'},
  {id:'duanwu',m:5,x:'上旬',name:'端午竞渡宴',scale:'常宴',
   host:'帝与皇后登临水殿，皇嗣可随侍',
   scene:'五月初五，太液池龙舟竞渡，鼓声喧天。帝率后妃登临水殿观赛，赐扇、五色缕、角黍；宫人系缕于腕，谓可辟邪。',
   chance:['赐物分等，谁得头一份、谁被漏下','皇嗣同观，子嗣线露脸或出岔子','席间暑热、落水、船只相撞等突发','借观竞渡挤到帝近前说话'],
   rule:'热闹场中最易出事；帝若在，注意力有限，谁抢到那一瞬谁得势。'},
  {id:'qixi',m:7,x:'上旬',name:'七夕乞巧宴',scale:'常宴',
   host:'皇后或太后主宴，帝夜临与否不定',
   scene:'七月初七，庭中陈瓜果、设乞巧楼，妃嫔与宫人穿针乞巧、以蛛丝验巧。入夜设宴，灯影重重，人多私语。',
   chance:['穿针、乞巧胜负，女红见高下','以绣品、诗笺寄意，赠帝或赠人','帝夜临，月下有一段短暂独处','宫人私情、失物、密信借夜色交接'],
   rule:'夜宴最宜写人前热闹、人后各怀心事；帝至与否须有明确交代。'},
  {id:'zhongqiu',m:8,x:'上旬',name:'中秋赏月宴',scale:'大宴',
   host:'帝、皇后与皇嗣同席，太后若在世必临',
   scene:'八月十五，月台设宴，帝与后妃、皇嗣同席，分月饼、陈瓜果，赏月至夜半。家宴之制，座次按位份与子嗣排定。',
   chance:['座次与皇嗣位次，牵动后位与夺嫡暗流','皇嗣席上露脸或失仪，子嗣线推进','席散后月下独处，与帝说体己话','旧案、密信借家宴人多眼杂交接或撞破'],
   rule:'帝必至；团圆场里最宜埋“看似圆满、各有所缺”的伏笔，但不要每场都翻旧案。'},
  {id:'chuxi',m:12,x:'下旬',name:'除夕守岁宴',scale:'大宴',
   host:'帝与皇后同席，太后若在世同席',
   scene:'腊月除夜，宫中张灯、贴桃符、燃爆竹，帝与后妃同席守岁。席间赐金银钱、新衣，封赏宫人；宴后各宫围炉守岁至天明。',
   chance:['岁末封赏与来年位份风声，谁得脸、谁失宠','旧年恩怨在守岁夜摊开或按下','围炉私语，与帝、与心腹宫人','来年布局：托事、结盟、递话'],
   rule:'一年收束，宜有回望与前望；封赏按位份与这一年的事来，不凭空大涨。'}
];
function festivalOf(t){ // 本旬是否有固定节宴（月旬写死）
  if(!t)return null;
  const x=t.xun==='下旬'?'下旬':'上旬';
  return FESTIVALS.find(f=>f.m===(Number(t.month)||0)&&(t.fastMonth||f.x===x))||null;
}
function festivalSoon(t){ // 本旬之后最近的一场节宴（最多找一年）
  let tt=Object.assign({},t||{});
  for(let i=0;i<24;i++){tt=advanceTime(tt,requestedFastPace(typeof state==='undefined'?null:state));const f=festivalOf(tt);if(f)return{fest:f,time:tt}}
  return null;
}
function pendText(x){return typeof x==='string'?x:typeof x?.t==='string'?x.t:typeof x?.title==='string'?x.title:typeof x?.text==='string'?x.text:''}
function dispName(who){ // 人物索引不随册命改动，当前称谓用于界面与新剧情
  if(typeof Romance!=='undefined'&&Romance.isId(who))return Romance.label(state,who);
  if(isEmperorInSave(state,who))return '帝';
  return isConsortNpc(who,state?.npcs?.[who])?npcLifeName(who):who;
}
function courtCurrents(s=state){return Array.isArray(s?.npcLife?.currents)?s.npcLife.currents:[]}
const PalaceBonds=(()=>{
  const bounds=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const key=(a,b)=>JSON.stringify([a,b].sort());
  // 位号会改，名册键与本名用于认人。旧档补齐本名时由读档逻辑绑定。
  const identity=(s,id)=>s.npcs[id].realName||null;
  function active(s,id){
    const n=typeof id==='string'&&Object.hasOwn(s?.npcs||{},id)&&s.npcs[id];
    return !!n&&npcLifeEligible(id,n,s);
  }
  function pair(s,a,b){
    if(typeof a!=='string'||typeof b!=='string'||a===b)return null;
    const p=s?.npcLife?.bonds?.[key(a,b)];
    return p?.ids?.length===2&&p.ids.every((id,i)=>s.npcs?.[id]&&
      (p.names[i]===null||identity(s,id)===p.names[i]))?p:null;
  }
  // 由谁做了什么。数值依次为亲疏、出手一方的信任、对方的信任。报恩与欠情另算。
  const changes={
    相助:[8,2,6],还情:[6,1,6],互惠:[6,3,3],交好:[8,2,3],结怨:[-8,-3,-5],
    争宠:[-6,-2,-4],相争:[-4,-1,-2],修好:[8,4,4],结盟:[10,6,6],背弃:[-14,-4,-12],
    作保:[10,5,7],声援:[10,2,4],回绝:[-6,-1,-3],退让:[5,1,4],联署:[18,6,6],
    议和:[18,4,4],收帖:[4,1,1],构陷:[-10,-4,0],查实:[-10,0,-9],施压:[-10,-3,-6],
    离间:[-4,-4,-4],反制:[-4,-2,-2],联查:[-6,-3,-4],补位:[6,1,5],谋划:[-3,-2,0],
    提醒:[5,1,4],作证:[6,1,5],互保:[10,5,5],撤诉:[6,1,0],撤保:[-6,0,-4]
  };
  const supports=['相助','还情','互惠','作保','声援','退让','联署','补位','提醒','作证','互保'];
  const pact=['作保','联署','结盟','互保'];
  const rupture=['背弃','查实','撤保'];
  const truce=['修好','议和','联署'];
  const secret=['构陷','谋划'];
  const tellable=['相助','还情','互惠','交好','结怨','修好','争宠'];
  const sources=['公报','亲见','亲述','布局','宫权'];
  const story={
    相助:'帮了对方一把',还情:'向对方还了人情',互惠:'与对方互换所需',交好:'主动向对方示好',结怨:'与对方生隙',
    争宠:'与对方争宠',相争:'与对方各自陈情',修好:'与对方和解',结盟:'与对方立约互助',背弃:'撤回对对方的支持，改了立场',
    作保:'为对方具名作保',声援:'替对方说话，未签保书',回绝:'回绝了对方的请求',退让:'把先陈情的机会让给对方',
    联署:'与对方联名陈情，共担问话',议和:'与对方撤回呈词言和',收帖:'收下对方递来的帖子，未曾应承',
    构陷:'曾暗中对对方出手',查实:'针对对方的手脚已被查实',施压:'向对方施压',离间:'与对方的往来受挑拨',
    反制:'曾帮你应对对方的发难',联查:'联署核实了对方授意冒领一事',补位:'在席间替对方补了漏签',
    谋划:'曾帮主控对付对方',提醒:'向对方递了警信',作证:'为对方出面作证',互保:'与对方约定互保',
    撤诉:'撤回了对对方的指控',撤保:'不再替对方出面说明'
  };
  const other=(p,id)=>p.ids[0]===id?p.ids[1]:p.ids[0];
  const side=(p,id)=>Number(p.ids[1]===id);
  const belongs=(event,id)=>!secret.includes(event.kind)||event.by===id;
  const canTell=(e,who)=>!!(e.open||e.direct&&e.by===who&&tellable.includes(e.kind));
  function admissible(s,a,b,kind,turn){
    if(a===b||!active(s,a)||!active(s,b)||typeof kind!=='string'||!Object.hasOwn(changes,kind))return false;
    const p=pair(s,a,b);
    if(kind==='还情')return !!p?.owed[side(p,a)];
    if(kind==='修好')return p?.truce==null&&(tie(s,a,b)<0||!!p?.events.some(e=>changes[e.kind][0]<0&&!secret.includes(e.kind)));
    if(kind==='背弃')return !!p?.ally||p?.events.findLast(e=>e.by===a&&['声援',...rupture].includes(e.kind))?.kind==='声援';
    if(kind==='结盟')return !!p&&!p.ally&&p.events.some(e=>e.turn<turn&&supports.includes(e.kind))&&
      p.trust.every(t=>t>0)&&Math.min(tie(s,a,b),tie(s,b,a))>0;
    return true;
  }
  function tie(s,a,b){
    const value=Number(s.npcs?.[a]?.lifeArc?.ties?.[b]);
    if(!value||s.npcLife?.bonds?.[key(a,b)]&&!pair(s,a,b))return 0;
    return value;
  }
  function shift(s,a,b,value){
    if(!value)return;
    const arc=s.npcs[a].lifeArc??={};
    (arc.ties??={})[b]=bounds(tie(s,a,b)+value,-40,40);
  }
  function record(s,by,to,kind,ref,{turn=s.turn||0,subject='',delta,open=false,seen=''}={}){
    if(typeof ref!=='string'||!ref||ref.length>160||!Number.isSafeInteger(turn)||turn<0||turn>(s.turn||0)||
       !admissible(s,by,to,kind,turn))return;
    const ids=[by,to].sort(),bonds=npcLifeBook(s).bonds??={},prior=pair(s,by,to);
    if(!prior&&bonds[key(by,to)]){
      delete s.npcs[by].lifeArc?.ties?.[to];
      delete s.npcs[to].lifeArc?.ties?.[by];
    }
    const p=prior||(bonds[key(by,to)]={ids,names:ids.map(id=>identity(s,id)),
      trust:[0,0],owed:[0,0],ally:false,events:[],seen:[]});
    if(p.events.some(e=>e.ref===ref)||p.seen.some(e=>e.ref===ref))return;
    const i=side(p,by),j=1-i,[base,x,y]=changes[kind],amount=delta??base;
    const event={ref,by,kind,turn};
    // 记录哪次谈话在先，不把随后发生的事断言为主控说服的结果。对方没听过这次私话。
    const order=promise(s,by,to);
    if(order&&order.turn<=turn&&['拉拢','劝和','离间'].includes(order.action)&&!secret.includes(kind)){
      event.talk=order.action;
      order.used=ref;
    }
    if(subject)event.subject=String(subject).slice(0,72);
    if(open&&!secret.includes(kind))event.open=true;
    // 没有见证或核实的暗招只影响出手者。即使玩家看过暗账，受害者也不能倒推是谁。
    if(kind!=='查实')shift(s,by,to,amount);
    if(!secret.includes(kind)&&kind!=='撤诉')shift(s,to,by,amount);
    p.trust[i]=bounds(p.trust[i]+x,-24,24);
    p.trust[j]=bounds(p.trust[j]+y,-24,24);
    if(kind==='还情')p.owed[i]--;
    else if(kind==='互惠')p.owed=p.owed.map(n=>Math.max(0,n-1));
    else if(supports.includes(kind)&&!pact.includes(kind)){
      if(p.owed[i])p.owed[i]--;
      else p.owed[j]=Math.min(3,p.owed[j]+1);
    }
    if(pact.includes(kind))p.ally=true;
    if(rupture.includes(kind)||amount<0&&!secret.includes(kind)&&p.trust.some(t=>t<=-8))p.ally=false;
    if(truce.includes(kind))p.truce=turn;
    else if(amount<0&&!secret.includes(kind))delete p.truce;
    p.events=[...p.events,event].slice(-8);
    if(seen)reveal(s,by,to,ref,seen);
    return event;
  }
  // 只保留这次看见的那一层事实，不从当下的暗账推算玩家应当知道的态度。
  function reveal(s,a,b,ref,source){
    const p=pair(s,a,b),e=p?.events.find(x=>x.ref===ref);
    if(!e||!sources.includes(source)||!(source==='亲述'?canTell(e,a):e.open)||p.seen.some(x=>x.ref===ref))return false;
    // 私下亲述只使主控知情，不能把底稿改成可供旁人转述的公事。
    const list=[...p.seen,{...e,source,open:true}].sort((x,y)=>x.turn-y.turn);
    // 只按已经听到的先后经过判断。若最近仍有盟约，留下一件足以说明来历的事。
    const agreement=list.findLast(x=>pact.includes(x.kind)||rupture.includes(x.kind));
    p.seen=list.slice(-4);
    if(agreement&&pact.includes(agreement.kind)&&!p.seen.includes(agreement))p.seen[0]=agreement;
    return true;
  }
  function describe(s,p,e){
    const who=npcLifeName(e.by,s),peer=npcLifeName(other(p,e.by),s);
    const detail=story[e.kind].replace('对方',()=>peer);
    return who+detail+(e.subject?' · '+e.subject:'');
  }
  // 当事人可以谈当时看见的具体经过。按原单取用，不抄私心、预告、传闻或他人的叙述。
  function firsthand(s,p,e,who){
    if(e.by!==who||!e.direct||e.open)return '';
    const peer=other(p,who);
    if(e.ref==='journal/'+e.turn+'/'+who){
      const page=s.npcLife.journals?.findLast(x=>x.turn===e.turn);
      const row=page?.rows.find(r=>r.who===who&&r.bond===e.kind&&(r.tieWith||r.partner||r.guests?.[0])===peer);
      if(row)return npcJournalRetell(who,{others:[peer],names:page.names},row.text,s).slice(0,72);
    }else if(e.ref==='life/'+e.turn){
      const row=s.npcs[who].lifeArc?.ledger?.findLast(r=>r.turn===e.turn&&r.others?.includes(peer)&&r.observed);
      if(typeof row?.observed==='string')return row.observed.slice(0,60);
    }
    return '';
  }
  function playerHistory(s,p,e){
    const before=e.talk?'此前你曾向'+npcLifeName(e.by,s)+({拉拢:'求援',劝和:'劝和',离间:'进言，让她提防另一方'})[e.talk]+'。':'';
    return {turn:e.turn,source:e.source,text:before+describe(s,p,e)};
  }
  function known(s,member){
    const rows=[];
    for(const p of Object.values(s.npcLife?.bonds||{})){
      if(member&&!p.ids.includes(member))continue;
      const [a,b]=p.ids;
      if(!p.seen.length||!p.ids.every(id=>active(s,id)&&s.npcs[id].known!==false)||!pair(s,a,b))continue;
      const events=p.seen.slice().reverse();
      const last=events[0],agreement=events.find(x=>pact.includes(x.kind)||rupture.includes(x.kind));
      const ally=!!agreement&&pact.includes(agreement.kind);
      const tag=ally?(changes[last.kind][0]<0?'盟友有隙':'盟友'):truce.includes(last.kind)?'和缓':
        last.kind==='背弃'?'反目':last.kind==='收帖'?'往来':changes[last.kind][0]<0?'有隙':'交好';
      // 来访与选人只用称谓和已知立场，不重排、拼写整座宫谱的旧事。
      rows.push({a,b,ally,tag,turn:last.turn,events:member?undefined:events.map(e=>playerHistory(s,p,e))});
    }
    return rows.sort((a,b)=>b.turn-a.turn||a.a.localeCompare(b.a)||a.b.localeCompare(b.b));
  }
  // 只给本人的决策用，不作为证词或当众宣布的立场。
  function leaning(s,a,b){
    const p=pair(s,a,b);
    if(!p&&!s.dialogueReceipts?.length)return 0;
    const order=promise(s,a,b),bias=order?({拉拢:6,劝和:8,离间:-8,合谋:-5})[order.action]:0;
    if(!p)return bias;
    if(!active(s,a)||!active(s,b))return 0;
    const i=side(p,a);
    return bounds(p.trust[i]+p.owed[i]*4+(p.ally?10:0)+bias,-20,24);
  }
  function view(s,who,peer){
    const p=pair(s,who,peer);
    if(!p||!active(s,who)||!active(s,peer))return;
    const i=side(p,who),e=p.events.findLast(v=>belongs(v,who));
    if(!e)return;
    const stance=[p.ally&&'有盟约',p.owed[i]?'欠她人情':p.owed[1-i]?'曾施恩':'',
      p.trust[i]>=5?'信得过':p.trust[i]<=-5?'有戒心':''].filter(Boolean);
    return {peer,turn:e.turn,event:e,text:[npcLifeName(peer,s),...stance,
      '第'+xunNoOf(e.turn)+'旬'+describe(s,p,e)].join('·')};
  }
  function memories(s,who,peers=[],limit=2){
    if(!active(s,who))return [];
    const choices=Object.values(s.npcLife?.bonds||{}).filter(p=>p.ids.includes(who))
      .map(p=>view(s,who,other(p,who))).filter(Boolean);
    const focus=v=>Number(peers.includes(v.peer));
    return choices.sort((a,b)=>focus(b)-focus(a)||b.turn-a.turn).slice(0,limit).map(x=>x.text);
  }
  function intention(s,who,peers){
    const r=s.dialogueReceipts?.findLast(x=>x.kind==='bond'&&x.npc===who&&x.stage==='promised'&&
      (!peers||peers.includes(x.target))&&promise(s,who,x.target)===x);
    if(!r)return '';
    const peer=r.target==='player'?'主控':npcLifeName(r.target,s);
    return '曾答应主控'+({拉拢:'帮'+peer+'说话',劝和:'与'+peer+'缓和往来',离间:'提防'+peer,合谋:'设法对付'+peer})[r.action]+'，仍可改口';
  }
  // 面谈只用眼前人的视角。局外人拿不到底稿，未公开的暗招和密约最多影响语气。
  function brief(s,who,peers,strict=false){
    if(!active(s,who)||s.npcs[who].known===false||disguiseActive(s))return '';
    const focus=id=>!!peers?.includes(id);
    const recent=Object.values(s.npcLife?.bonds||{}).filter(p=>p.ids.includes(who))
      .map(p=>view(s,who,other(p,who))).filter(x=>x&&s.npcs[x.peer].known!==false&&
        (focus(x.peer)||!strict&&s.turn-x.turn<=3&&x.event.open))
      .sort((a,b)=>Number(focus(b.peer))-Number(focus(a.peer))||b.turn-a.turn).slice(0,2);
    const facts=recent.map(({event:e,peer})=>{
      const p=pair(s,who,peer);
      if(canTell(e,who))return '第'+xunNoOf(e.turn)+'旬'+(firsthand(s,p,e,who)||describe(s,p,e).slice(0,64));
      return '对'+npcLifeName(peer,s)+(p.ally?'有所回护':tie(s,who,peer)<0?'有所保留':'有些交情');
    });
    const offer=intention(s,who,strict?peers:undefined);
    if(offer)facts.push(offer);
    return facts.length?'\n【仅'+npcLifeName(who,s)+'本人知道的往来】'+facts.join('。')+
      '。仅话题相关时影响她的应答，可回避或拒绝。不主动复述，不让旁人知情，不补证词或旧事。':'';
  }
  // 拒绝另一项新提议不等于撤销原话。只有亲口改约、撤回或实际出手才影响原承诺。
  function lastPledge(s,who,target){
    return s.dialogueReceipts?.findLast(x=>x.kind==='bond'&&x.npc===who&&x.target===target&&
      (x.stage==='promised'||x.stage==='withdrawn'));
  }
  // 应允只代表答话人一时的打算。沿用对白回执，改口、事后翻脸或三旬过去均不再加权。
  function promise(s,who,target){
    const r=lastPledge(s,who,target);
    if(!r||r.stage!=='promised'||r.used||s.turn<r.turn||s.turn-r.turn>=3||
      !['拉拢','劝和','离间','合谋'].includes(r.action)||!active(s,who)||r.actorName!==identity(s,who)||
      target!=='player'&&(!active(s,target)||r.peerName!==identity(s,target)))return;
    const p=pair(s,who,target),last=p?.events.findLast(e=>belongs(e,who));
    if(last&&last.ref!==r.after&&last.turn>=r.turn)return;
    return r;
  }
  return {active,key,pair,identity,record,admissible,changes,secret,tellable,canTell,sources,tie,shift,known,reveal,
    leaning,view,memories,lastPledge,promise,describe,firsthand,intention,brief};
})();
function courtInPeril(id,s=state){
  return !!id&&courtCurrents(s).some(c=>c.kind==='free'&&c.closed==null&&!c.inquest&&c.hazard?.victim===id);
}
function servantWisdomValue(sv,id=''){
  const v=sv?.wisdom;
  if(v!=null&&v!==''&&Number.isFinite(Number(v)))return clamp01_100(Math.round(Number(v)));
  return 35+hashStr(String(sv?.poolId||id||sv?.origin||'宫人'))%46;
}
function leverageEvidenceChance(wisdom){
  const c=LAYOUT_RULES;
  return Math.min(c.searchMax,c.searchBase+Math.floor(clamp01_100(Number(wisdom)||0)*c.searchRate));
}
const LAYOUT_RULES={
  // 每一级只有一个分值。胜方立威与败方损失共用它，银两另按月俸尺度换算。
  levels:[
    null,
    {quality:63,gain:2},
    {quality:73,gain:3},
    {quality:84,gain:4}
  ],
  base:15,qualityRate:.7,legacyQuality:56,min:12,proof:11,proofLimit:3,searchCost:8,
  searchBase:25,searchRate:.7,searchMax:95,aid:[5,9,14],aidLimit:22,guard:8,
  assistance:{thresholds:[25,40,60],relevant:22,aligned:15,opposition:-25,hostile:-20,pressure:-10},
  exposure:{min:8,base:42,qualityStep:2,proof:3},
  silverPerPoint:2,goodwill:1,statMax:100,bondMin:-100,tieMin:-40,healthMin:1,
  noviceTurns:6,highGap:8,historyTurns:12,timeout:45000,recordLimit:60,
  opening:{gap:3,actorGap:7,kindGap:10,seriousGap:12,interestGap:18,spillWindow:5,
    base:5,scoreDivisor:6,grievance:9,retaliation:17,material:20,envy:5,crowd:2,max:46,closeFavor:8,
    event:7,contest:3,minimum:12,advantage:15,heavy:4},
  reaction:{avoidGap:22,seekBond:24,seekAid:9,avoidAid:-12,proxyBond:10,proxyAdvantage:12,
    memory:20,cap:6,repair:12,wait:2,rankCap:8,pressure:7,
    peace:{base:18,close:35,aligned:24,gentle:15,bold:10,harm:4,repeated:24},
    proxy:{base:42,wary:19,bold:12,hostile:18,hurt:9},
    attack:{base:28,conflict:9,bold:16,gentle:18,wary:12,hostile:20,powerCap:18,aligned:15,minimum:6,feud:60,maximum:90},
    hold:{ordinary:20,wary:40,repeated:10,weak:50}},
  rivalry:{fresh:6,sameRank:3,closeFavor:12,minFavor:10,highFavor:45,contender:25,publicGap:8,
    moveCost:8,friend:18,edge:2,gratitude:2,slight:1,aid:8},
  talentBase:60,talentStep:5,talentMax:110,fearStep:8,rankStep:6
};
function npcRelationshipKeys(s,id,n=s?.npcs?.[id]){
  const rs=s?.relationships||{},keys=[id];
  for(const alias of [n?.name,n?.realName]){
    if(!alias||keys.includes(alias)||!Object.hasOwn(rs,alias)||s.npcs?.[alias])continue;
    if(!Object.entries(s.npcs||{}).some(([key,x])=>key!==id&&x&&(x.name===alias||x.realName===alias)))keys.push(alias);
  }
  return keys;
}
function layoutRelation(s,id){
  const rs=s.relationships||{};
  const key=npcRelationshipKeys(s,id).find(k=>Object.hasOwn(rs,k))||id;
  const r=rs[key],v=Number(r?.value??r)||0;
  return {key,r,value:r?.type==='仇恨'?-Math.abs(v):v};
}
function layoutRelationChange(s,id,delta){
  const {key,r,value}=layoutRelation(s,id),c=LAYOUT_RULES;
  const after=Math.max(c.bondMin,Math.min(c.statMax,value+delta));
  const type=after<=-20||r?.type==='仇恨'&&after<0?'仇恨':'好感';
  (s.relationships??={})[key]={...(typeof r==='object'?r:{}),type,value:after};
  return after-value;
}
function layoutIncidentalLoss(s,id,before,after){
  if(after>=0||after>=before)return;
  const meta=s.schemeMeta??={lastSpawn:-99,tickTurn:-1};
  if(!meta.incidentalBonds||typeof meta.incidentalBonds!=='object'||Array.isArray(meta.incidentalBonds))meta.incidentalBonds={};
  const limits=meta.incidentalBonds;
  if(before>=(limits[id]??0))limits[id]=after;
}
const RANK_ORDER=['官女子','采女','更衣','选侍','答应','常在','宝林','美人','才人','贵人','嫔','贵嫔','昭仪','昭容','昭媛','修仪','修容','修媛','充仪','充容','充媛','妃','贤妃','良妃','淑妃','德妃','贵妃','皇贵妃','皇后'];
const PROMOTION_RUNGS=['官女子','更衣','答应','美人','贵人','嫔','贵嫔','昭仪','妃','贤妃','贵妃','皇贵妃','皇后'];
const RANK_GRADE={官女子:'从九品',采女:'正九品',更衣:'从八品',选侍:'正八品',答应:'从七品',常在:'正七品',宝林:'从六品',美人:'正六品',才人:'从五品',贵人:'正五品',嫔:'从四品',贵嫔:'正四品',昭仪:'从三品',昭容:'从三品',昭媛:'从三品',修仪:'从三品',修容:'从三品',修媛:'从三品',充仪:'从三品',充容:'从三品',充媛:'从三品',妃:'正三品',贤妃:'从二品',良妃:'从二品',淑妃:'从二品',德妃:'从二品',贵妃:'正二品',皇贵妃:'从一品',皇后:'正一品'};
const COURT_GRADES=[...new Set(Object.values(RANK_GRADE))].slice(1).reverse();
const TOP_PEER='正一品·同阶';
RANK_GRADE[TOP_PEER]='正一品';
const RANK_GIFTS=Object.fromEntries([
  ['从九品','tingcao','汀草髻','灯心草纹木簪','灰褐','棉布','乌木簪尾刻着三茎灯心草，木纹里透出一线浅褐。','把发尾贴着后颈挽成扁髻，簪尾从左耳后露出一点。'],
  ['正九品','chuyu','初雨髻','雨滴青瓷簪','青瓷','素绢','一滴青釉凝在簪头，映着光，仿佛还要往下落。','两鬓各向里拧半转，发尾在右耳后盘成一滴初雨。'],
  ['从八品','maiqiu','麦秋髻','麦穗黄杨梳','蜜杏','素绢','黄杨木梳背弯着一穗麦子，粒粒都磨得圆润。','顶发略松，在脑后横卷成髻，向左斜插一穗金黄。'],
  ['正八品','xiecao','撷草髻','茜草绢结发带','烟粉','棉布','茜色窄绢打成双叶结，叶尖藏在发圈里。','两股头发在耳后回环相扣，绢带从小环里穿过，结在鬓边。'],
  ['从七品','luzhou','芦洲髻','芦叶素银簪','烟蓝','棉布','两片银芦叶一长一短，细细錾出叶脉。','分发偏梳，左鬓斜挽成一弯细月，两片银叶贴着髻边。'],
  ['正七品','xiaoshan','小山髻','黛竹折扇梳','黛青','素绢','五根黛竹扇骨托着一道淡淡的远山。','两鬓蓬松，顶发拢成一座低低的小山，山脚斜露半面扇。'],
  ['从六品','songluo','松萝髻','松子碧玉钗','松绿','素绢','一对碧玉松子依偎在钗头，一颗还留着褐色的玉皮。','两股发束向右缠绕，外松内紧，钗头的松子压在髻心。'],
  ['正六品','tangli','棠梨髻','梨蕊绢花簪','杏粉','罗','两朵梨花以薄绢叠成，浅杏花蕊从半掩的花瓣里探出来。','两鬓轻轻向上拂，长环偏向一侧，环下藏着一瓣梨花。'],
  ['从五品','shujian','书简髻','兰笺雕漆篦','茶棕','罗','栗红漆篦一角微翘，篦背描着一笔金兰。','鬓边收得齐整，三道发卷由低到高，层层叠起如书页。'],
  ['正五品','shuangzhi','双枝髻','栀子白玉钗','月白','绫','白玉栀子一花一苞，叶尖借了玉里的一抹青。','鬓发向内合拢，一高一低，远看像朵将开的栀子。'],
  ['从四品','zhulu','珠露髻','含露银丝花钿','烟粉','绫','银丝绕作一弯花枝，三颗米珠错落如露。','正中挽圆髻，留一束细发缠在髻底，簪花处恰好露出三点珠光。'],
  ['正四品','dieyun','叠云髻','云脚珍珠步摇','藕紫','绫','鎏金云脚下垂着两串米珠，一长一短。','两重卧髻上下相错，步摇沿左鬓垂落，恰似云下细雨。'],
  ['从三品','qiyun','栖云髻','白鹭衔珠钗','烟蓝','绫','银鹭曲颈衔着一颗明珠，翅羽间隐约透出湖蓝。','高髻微斜，末梢折回一道长钩，白鹭沿那道弧线低头衔珠。'],
  ['正三品','jinying','金英髻','金菊琥珀梳','蜜杏','锦','金梳正中一朵秋菊，细瓣攒着蜜色琥珀。','长发向后翻折成三瓣，金梳横托在花瓣下。'],
  ['从二品','yuzhang','玉嶂髻','青玉山水冠','青瓷','锦','青玉镂成叠嶂，一轮金月藏在两峰之间。','三道发髻直立如峰，左高右低，恰与冠上山势相连。'],
  ['正二品','yingri','映日髻','石榴金累丝钗','绛红','绫','金丝攒成榴花，红宝石作籽，枝梢垂一束金粟。','两股发束向上分卷成花萼，在根处相扣，一枝榴花斜倚其上。'],
  ['从一品','jinghong','惊鸿髻','鸿雁点翠步摇','黛青','锦','两只翠羽鸿雁相向展翅，各垂一枚水滴东珠。','双鬓向两侧舒展，髻心后翻，雁翅沿着发际轻轻扬起。'],
  ['正一品','huating','华庭髻','日月合璧金冠','月白','缎','金云托起红宝石圆日与白玉弦月，冠侧各垂三列东珠。','中髻高圆，两侧各压一道横髻，冠上日月端端落在眉心正上方。']
].map(([grade,hair,style,name,color,fabric,desc,look])=>[grade,{grade,hair,style,name,color,fabric,desc,look}]));
const giftByRank=new Map(Object.entries(RANK_GRADE).flatMap(([id,grade])=>
  [[id,RANK_GIFTS[grade]],[rankWithGrade(id),RANK_GIFTS[grade]]]));
function rankGiftOf(item){
  const gift=RANK_GIFTS[item?.rankGift];
  return gift?.hair&&gift.name===item.name&&item.src==='御赐'&&!item.crafted?gift:null;
}
function holdsRankGift(s,gift){
  return !!gift&&s?.inventory?.some(it=>rankGiftOf(it)===gift&&Number(it.count)>0);
}
function rankOrnament(gift,occasion){
  return {name:gift.name,rankGift:gift.grade,kind:'首饰',count:1,description:gift.desc,
    src:'御赐',note:occasion+' · '+gift.grade,usable:false,pawnable:false};
}
function courtTopOptions(s){
  const row=s.courtTable?.正一品;
  if(!row||!courtVacant(s,TOP_PEER))return [];
  return row.names.filter(name=>name!=='皇后'||!occupyingQueen(s));
}
function courtPromotionOptions(s,target){
  if(!s?.courtTable||!target)return [];
  return target===TOP_PEER?courtTopOptions(s):courtVacant(s,target)?s.courtTable[RANK_GRADE[target]]?.names||[]:[];
}
function courtChosenRankName(s,grade=RANK_GRADE[rankTitleOf(s?.protagonist?.rank)]){
  const pick=s?.courtRankChoice;
  return pick&&pick.grade===grade&&grade!=='正一品'&&s?.courtTable?.[grade]?.names.includes(pick.name)?pick.name:'';
}
function normalizeCourtRankChoice(s){
  if(s.courtRankChoice&&!courtChosenRankName(s))delete s.courtRankChoice;
}
function normalizeTopGrant(s){
  if(!s.courtTable)return;
  const row=s.courtTable.正一品,p=s.protagonist;
  for(const [id,n] of Object.entries(s.npcs||{})){
    if(rankTitleOf(n?.rank)!=='皇后')continue;
    // 旧版初始中宫按人物索引分配异称，重建一次即固定，不随刷新换名。
    if(!n.topGrant)n.topGrant={name:row.names[hashStr(id)%row.names.length],office:'中宫'};
    if(!row.names.includes(n.topGrant.name)||n.topGrant.office!=='中宫')throw Error('中宫授位记录与本档不符');
  }
  // 上一版主控一律展示表头，宫中原有的皇后则是开局明定的中宫。
  if(!s.topGrant&&rankTitleOf(p.rank)==='皇后'){
    const name=row.names[0];
    s.topGrant={name,office:name==='皇后'?'中宫':''};
    if(!s.topGrant.office)p.rank=TOP_PEER;
  }
  if(p.rank===TOP_PEER||rankTitleOf(p.rank)==='皇后'){
    const grant=s.topGrant,queen=p.rank!==TOP_PEER;
    if(!grant||!row.names.includes(grant.name)||queen!==(grant.name==='皇后')||
       grant.office!==(queen?'中宫':''))throw Error('正一品授位记录与本档不符');
  }else if(s.topGrant)throw Error('位份与授位记录不符');
}
function defaultCourtTable(){
  return Object.fromEntries(COURT_GRADES.map((grade,i)=>{
    const names=RANK_ORDER.filter(t=>RANK_GRADE[t]===grade);
    return [grade,{names,cap:i<3?1:Math.max(4,names.length)}];
  }));
}
function validateCourtTable(table){
  const seen=new Set();
  if(!table||Object.keys(table).length!==COURT_GRADES.length)throw Error('位份表品级不完整');
  for(const grade of COURT_GRADES){
    const {names,cap}=table[grade]||{};
    if(!Number.isInteger(cap)||cap<0||cap>99||(grade==='正一品'&&cap<1))throw Error(grade==='正一品'?'正一品须填 1 至 99，开局中宫占一席':'请为'+grade+'填写 0 至 99 的整数');
    if(!Array.isArray(names)||!names.length||names.length>12)throw Error(grade+'请填 1 至 12 个位号');
    for(const name of names){
      if(typeof name!=='string'||!/^\p{Script=Han}{1,6}$/u.test(name))throw Error(grade+'每个名称须为 1 至 6 个汉字，分隔符前后不可空缺');
      if(seen.has(name))throw Error(grade+'「'+name+'」重复');
      if((name==='皇后'&&grade!=='正一品')||CHAMBER_BLOCK.test(name)||/皇帝|陛下|皇上|天子|圣上|皇太后|太子|娘娘|小主|中宫|宁妃|官女子|[正从][一二三四五六七八九]品/.test(name)||
        (/皇后/.test(name)&&name!=='皇后'))throw Error(grade+'「'+name+'」与保留头衔冲突');
      seen.add(name);
    }
  }
  return table;
}
function courtLabel(rank,id='',s=state){
  if(!s?.courtTable)return rank;
  if(rank===TOP_PEER)return '正一品'+s.topGrant.name;
  const t=rankWithoutGrade(rank),grade=addressGrade(rank),row=s.courtTable[grade];
  if(!row||!t||!RANK_GRADE[t]&&!row.names.includes(t))return rank;
  if(grade==='正一品'&&t==='皇后'){
    const name=id?(s.npcs?.[id]?.topGrant?.name||(row.names.includes('皇后')?'皇后':row.names[0])):s.topGrant?.name||row.names[0];
    return String(rank).replace(t,name);
  }
  // 主控用册命时所选位号，NPC 的异称仍按人物索引取。
  const label=id?row.names[hashStr(id)%row.names.length]:courtChosenRankName(s,grade)||row.names[0];
  return String(rank).replace(t,label);
}
function courtCount(s,grade){
  const same=rank=>addressGrade(rank)===grade;
  if(grade==='正一品')return Number(same(s.protagonist.rank))+Number(!!occupyingQueen(s));
  return Number(same(s.protagonist.rank))+Object.entries(s.npcs||{}).filter(([id,n])=>
    // 未识、请假和暂时禁足仍有位号。能否正常走动不是空出名额的依据。
    n&&isConsortNpc(id,n)&&same(n.rank)&&!npcStoryExit(s,id,n)).length;
}
function courtVacant(s,title){
  const grade=RANK_GRADE[title],row=s.courtTable?.[grade];
  return !row||courtCount(s,grade)<row.cap;
}
function validateCourtSave(s){
  if(!s||!Object.hasOwn(s,'courtTable'))return;
  validateCourtTable(s.courtTable);
  normalizeTopGrant(s);
  normalizeCourtRankChoice(s);
  for(const g of COURT_GRADES)if(courtCount(s,g)>s.courtTable[g].cap)throw Error(g+'人数超出名额');
}
function openingSeatPlan(table,rank){
  if(!table)return null;
  validateCourtTable(table);
  const left=Object.fromEntries(COURT_GRADES.map(g=>[g,table[g].cap]));
  const mine=RANK_GRADE[rankTitleOf(rank)];
  if(mine in left&&--left[mine]<0)throw Error('主控初封的'+mine+'没有名额，请调整位份表或家世');
  const groups=[
    {pool:Object.keys(WL_HIGH_RANKS),count:2,label:'原贵妃、四妃、妃、贵嫔、嫔合计'},
    {pool:Object.keys(WL_LOW_RANKS),count:5,label:'正九品至正五品合计'}
  ];
  for(const {pool,count,label} of groups){
    const grades=new Set(pool.map(t=>RANK_GRADE[t]));
    if([...grades].reduce((n,g)=>n+left[g],0)<count)throw Error('扣除主控后，'+label+'至少还需 '+count+' 个名额');
  }
  return {left,groups};
}
function openingSeats(table,rank){
  if(!table)return null;
  const {left,groups}=openingSeatPlan(table,rank);
  function draw({pool,count}){
    const picked=[];
    while(picked.length<count){
      const options=pool.filter(t=>left[RANK_GRADE[t]]>0);
      const t=wlPick(options);
      left[RANK_GRADE[t]]--;
      picked.push(RANK_ORDER.find(x=>RANK_GRADE[x]===RANK_GRADE[t]));
    }
    return picked;
  }
  return {high:draw(groups[0]),low:draw(groups[1])};
}
function courtLower(s,title){
  const grade=RANK_GRADE[title];
  return RANK_ORDER.slice(0,RANK_ORDER.indexOf(title)).filter(t=>RANK_GRADE[t]!==grade&&courtVacant(s,t))
    .filter(t=>RANK_ORDER.find(x=>RANK_GRADE[x]===RANK_GRADE[t])===t).at(-1)||'官女子';
}
const RESIDENCE_SIDE_CAP=2;
function residencePalaces(s){
  return [...new Set([...WORLD_LIB.palaces.map(p=>p.name),...(Array.isArray(s?.world?.extraPalaces)?s.world.extraPalaces:[])
    .filter(p=>typeof p==='string'&&/^[\u3400-\u9fff]{2,10}[宫殿阁轩]$/.test(p))])];
}
function residenceParts(s,text){
  const raw=String(text||'').trim();
  const palace=residencePalaces(s).find(p=>raw===p||['正殿','侧殿','配殿'].some(h=>raw===p+h));
  return palace?{palace,hall:raw.slice(palace.length)||'正殿'}:null;
}
function residenceRankHall(rank){
  return rankScoreOf(rank)>=rankScoreOf('嫔')?'正殿':rankScoreOf(rank)===rankScoreOf('官女子')?'配殿':'侧殿';
}
function residenceIsQueen(rank){return rankTitleOf(rank)==='皇后'}
function residenceRank(s,id){return id==='player'?s.protagonist?.rank:s.npcs?.[id]?.rank}
function residenceOf(s,id){return id==='player'?s.world?.residence:s.npcs?.[id]?.residence}
function residenceLiving(s,id){return id==='player'?!courtInExile(s):!!s.npcs?.[id]&&(isConsortNpc(id,s.npcs[id])||s.npcs[id].rank===TOP_PEER)&&!npcStoryExit(s,id)}
function residenceOccupants(s,palace,except=''){
  return ['player',...Object.keys(s.npcs||{})].filter(id=>id!==except&&residenceLiving(s,id)&&
    residenceParts(s,residenceOf(s,id))?.palace===palace&&residenceParts(s,residenceOf(s,id))?.hall==='正殿');
}
function sharedResidencePalace(s,a,b){
  if(!a||!b||a===b||!residenceLiving(s,a)||!residenceLiving(s,b))return '';
  const x=residenceParts(s,residenceOf(s,a)),y=residenceParts(s,residenceOf(s,b));
  return x&&y&&x.palace===y.palace?x.palace:'';
}
function samePalacePeer(s,id){return id!=='player'&&!!sharedResidencePalace(s,'player',id);}
function npcVisitEnergy(s,id){return samePalacePeer(s,id)?5:focusEnergyCost('社交拜访');}
function residenceResidents(s,palace){
  return ['player',...Object.keys(s.npcs||{})].filter(id=>residenceLiving(s,id)).map(id=>({
    id,...(residenceParts(s,residenceOf(s,id))||{}),name:id==='player'?'你':npcLifeName(id,s),rank:residenceRank(s,id)
  })).filter(r=>r.palace===palace).sort((a,b)=>Number(b.hall==='正殿')-Number(a.hall==='正殿')||rankScoreOf(b.rank)-rankScoreOf(a.rank));
}
function residenceEligible(s,id,palace,{build=false,existing=false}={}){
  if(!residenceLiving(s,id)||!palace)return false;
  if(!residencePalaces(s).includes(palace)&&!build)return false;
  const rank=residenceRank(s,id),queen=residenceIsQueen(rank),hall=residenceRankHall(rank);
  if(queen&&palace!=='椒房殿'||!queen&&hall==='正殿'&&palace==='椒房殿')return false;
  // 预约占用未来的空位，不得在读档或到期复核时先把已经入住的人赶走。
  const booked=existing?[]:(s.world?.residenceOrders||[]).filter(o=>o.target!==id&&o.palace===palace&&residenceLiving(s,o.target));
  const residents=residenceResidents(s,palace).filter(r=>r.id!==id);
  if(hall==='正殿')return !residents.some(r=>r.hall==='正殿')&&!booked.some(o=>residenceRankHall(residenceRank(s,o.target))==='正殿');
  const sides=new Set([...residents.filter(r=>r.hall!=='正殿').map(r=>r.id),...booked.filter(o=>residenceRankHall(residenceRank(s,o.target))!=='正殿').map(o=>o.target)]);
  return sides.size<RESIDENCE_SIDE_CAP;
}
function residenceOptions(s,id){
  const available=residencePalaces(s).filter(p=>residenceEligible(s,id,p));
  if(residenceRankHall(residenceRank(s,id))==='正殿')return available;
  return available.sort((a,b)=>Number(a==='椒房殿')-Number(b==='椒房殿')||residenceResidents(s,a).length-residenceResidents(s,b).length||Number(!!residenceOccupants(s,b,id).length)-Number(!!residenceOccupants(s,a,id).length));
}
function residenceWrite(s,id,palace,hall){
  const destination=palace+hall;
  if(id==='player'){
    const w=s.world,old=w.residence||'';
    w.residence=destination;w.mainPalace=palace;
    w.mainConsort=hall==='正殿'?'':residenceOccupants(s,palace,id)[0]||'';
    if(!s.location||!old||s.location===old)s.location=destination;
  }else s.npcs[id].residence=destination;
  return destination;
}
function residenceRecord(s,text,speaker='',target='',privateOrder=false){
  const at=s.time?fmtTime(s.time):'';
  const knownTo=[...new Set([speaker,target])].filter(id=>id&&id!=='player');
  (s.chronicle??=[]).push({time:at,text,...(privateOrder?{knownTo}:{})});
  s.chronicle=s.chronicle.slice(-160);
  if(!privateOrder)s.recentConfirmedFacts=[...(s.recentConfirmedFacts||[]),text].slice(-30);
  if(s===state)for(const id of knownTo)npcMemoryAdd(id,text);
}
function residenceApply(s,id,palace,{build=false,reason='迁宫',record=true,speaker=''}={}){
  if(!s.world||!residenceEligible(s,id,palace,{build}))return '';
  if(build&&!residencePalaces(s).includes(palace)){
    if(!/^[\u3400-\u9fff]{2,10}[宫殿阁轩]$/.test(palace))return '';
    (s.world.extraPalaces??=[]).push(palace);
  }
  const from=residenceOf(s,id)||'',hall=residenceRankHall(residenceRank(s,id));
  if(from===palace+hall)return '';
  const to=residenceWrite(s,id,palace,hall),name=id==='player'?'你':npcLifeName(id,s);
  const text=reason+'：'+name+(from?'由'+from:'')+'迁居'+to+'。';
  if(record)residenceRecord(s,text,speaker,id);
  return text;
}
function residenceNormalize(s){
  if(s)delete s.residenceMove; // 未核验的旧回包只是指令，不是已生效的赐居。
  const w=s?.world;
  if(!w||!s.protagonist||!w.residence&&!w.mainPalace)return;
  if(!w.residence){
    if(!residencePalaces(s).includes(w.mainPalace))return;
    w.residence=w.mainPalace+residenceRankHall(s.protagonist.rank);
  }
  if(!s.location)s.location=w.residence;
  w.extraPalaces=residencePalaces(s).filter(p=>!WORLD_LIB.palaces.some(x=>x.name===p));
  // 同一住户只可能有一张有效订单。旧档重复项并单，互相冲突的去向不擅自择一执行。
  const orders=new Map();
  for(const o of Array.isArray(w.residenceOrders)?w.residenceOrders:[]){
    if(!o||typeof o.target!=='string'||!residenceLiving(s,o.target)||!Number.isSafeInteger(o.due)||o.due<0||
       typeof o.speaker!=='string'||!o.speaker||typeof o.palace!=='string'||!o.palace||
       o.build!=null&&typeof o.build!=='boolean'||!(residencePalaces(s).includes(o.palace)||
       o.build&&/^[\u3400-\u9fff]{2,10}[宫殿阁轩]$/.test(o.palace)))continue;
    const current=orders.get(o.target);
    if(current===undefined)orders.set(o.target,o);
    else if(current&&['speaker','palace','due','build'].some(k=>current[k]!==o[k]))orders.set(o.target,null);
  }
  w.residenceOrders=[...orders.values()].filter(Boolean);
  w.residenceHistory=(Array.isArray(w.residenceHistory)?w.residenceHistory:[]).filter(x=>typeof x==='string').slice(-40);
  const ids=Object.keys(s.npcs||{}).filter(id=>residenceLiving(s,id));
  // 首次迁移旧档：先认已有住处及可知的本宫主位、派系宫室，缺失才补配。
  if(!w.residenceRegistry){
    for(const id of ids){
      const n=s.npcs[id];if(residenceParts(s,n.residence)||residenceRankHall(n.rank)!=='正殿')continue;
      const f=(w.factionLeaders||[]).find(x=>x.leader===id);
      const hinted=residenceIsQueen(n.rank)?'椒房殿':id===w.mainConsort?w.mainPalace:String(f?.name||'').replace(/一系$/,'');
      const p=hinted&&residenceEligible(s,id,hinted)?hinted:residenceOptions(s,id)[0];
      if(p)residenceWrite(s,id,p,'正殿');
    }
    w.residenceRegistry=true;
  }
  for(const id of ids){
    const n=s.npcs[id],a=residenceParts(s,n.residence),hall=residenceRankHall(n.rank);
    if(a&&a.hall===hall&&residenceEligible(s,id,a.palace,{existing:true}))continue;
    const p=a&&residenceEligible(s,id,a.palace)?a.palace:residenceOptions(s,id)[0];
    if(p){if(a)residenceApply(s,id,p,{reason:'按位份分配宫室'});else residenceWrite(s,id,p,hall);}
  }
  // 旧档以及晋位、降位均经过相同分配规则；冷宫由原有处分机制管理。
  return residenceSyncRank(s);
}
function residenceSyncRank(s){
  if(!s?.world?.residence||!residenceLiving(s,'player'))return '';
  const current=residenceParts(s,s.world.residence),hall=residenceRankHall(s.protagonist?.rank);
  if(!current)return '';
  if(!residenceIsQueen(s.protagonist?.rank)&&(s.world.residenceOrders||[]).some(o=>o.target==='player'&&residenceEligible(s,'player',o.palace,{build:!!o.build})))return '';
  if(current.hall===hall&&residenceEligible(s,'player',current.palace,{existing:true})){
    s.world.mainPalace=current.palace;
    s.world.mainConsort=hall==='正殿'?'':residenceOccupants(s,current.palace,'player')[0]||'';
    return '';
  }
  const p=residenceEligible(s,'player',current.palace)?current.palace:residenceOptions(s,'player')[0];
  return p?residenceApply(s,'player',p,{reason:'按位份分配宫室'}):'';
}
function rankWithGrade(title){return title===TOP_PEER?title:(RANK_GRADE[title]||'')+title}
function rankScoreOf(rank){
  if(rank===TOP_PEER)return RANK_ORDER.length-1;
  const title=rankTitleOf(rank),grade=addressGrade(rank,title);
  if(grade&&RANK_GRADE[title]!==grade)return Math.max(0,RANK_ORDER.findIndex(t=>RANK_GRADE[t]===grade));
  return Math.max(0,RANK_ORDER.indexOf(title));
}
const RANK_GATE=[
  {max:3, need:1, favor:35, merit:1},   // 官女子—选侍
  {max:7, need:1, favor:50, merit:1},   // 答应—美人
  {max:9, need:1, favor:58, merit:1},   // 才人、贵人
  {max:11,need:1, favor:64, merit:2},   // 嫔、贵嫔
  {max:21,need:1, favor:70, merit:2},   // 九嫔—妃
  {max:27,need:1, favor:76, merit:3},   // 四妃—皇贵妃
  {max:99,need:1, favor:999,merit:99}
];
const RANK_FEAR_GATES=[18,22,26,30,34,38,42,46,50,54,57,60,68,75,82,90,96,999];
function rankFearNeed(rank,base){
  const index=addressGradeIndex(rank);
  const need=RANK_FEAR_GATES[Math.max(0,index)];
  if(!Number.isFinite(base))return need;
  return Math.max(need,base>=100?101:Math.min(100,Math.round(base)+6));
}
const FEAR_FLOOR=[[28,78],[27,70],[22,56],[12,44],[10,32],[8,22],[4,12]];
function rankWindowAt(serial){
  const rest=((Math.round(Number(serial)||0)%24)+24)%24;
  const m=Math.floor(rest/2)+1,xun=rest%2? '下旬':'上旬';
  return {open:(m===3||m===6||m===9||m===12)&&xun==='下旬',month:m,xun};
}
function nextRankWindow(now){
  for(let d=0;d<=30;d++)if(rankWindowAt((Number(now)||0)+d).open)return d;
  return 6;
}
function rankWindowLabel(serial){
  const w=rankWindowAt(serial);
  return `${MONTHS[w.month]||w.month+'月'}${w.xun}`;
}
function rankBreakRoll(why){ // 帝意偶动：只在资已足时开一道破格口子，一档一次
  if(!state||!state.protagonist)return false;
  const L=rankLadder(state),prog=rankProgOf(state);
  if(!L.ok||prog.break)return false;
  const fav=mlFavor(state),inti=Math.max(0,Number((state.emperor||{}).intimacy)||0);
  const p=Math.max(0,Math.min(0.3,(fav-55)/220+Math.max(0,inti-40)/700));
  if(dice()>=p)return false;
  prog.break=1;prog.breakTurn=state.turn;
  prog.breakNote=String(why||'御前气氛极好').slice(0,40);
  return true;
}
function fearFloorOf(rank){
  const i=rankScoreOf(rank);
  for(const [min,v] of FEAR_FLOOR)if(i>=min)return v;
  return 0;
}
function rankProgOf(s){
  const st=s||state;
  if(!st)return {merit:0,denied:0};
  const p=st.rankProg=(st.rankProg&&typeof st.rankProg==='object')?st.rankProg:{};
  if(!Number.isFinite(Number(p.merit)))p.merit=0;
  if(!Number.isFinite(Number(p.denied)))p.denied=0;
  p.lastRank=String((st.protagonist||{}).rank||'');
  return p;
}
function addCourtMerit(s,reason,amount=1,{story=false}={}){
  if(!Number.isSafeInteger(amount)||amount<1)return 0;
  const prog=rankProgOf(s),before=Number(prog.merit)||0;
  const gain=story?Math.max(0,Math.min(9-before,paceDelta(amount,s))):amount;
  if(gain<=0)return 0;
  prog.merit=before+gain;
  const row={xun:xunSerial(s.time||{}),d:gain};
  if(reason)row.reason=reason;
  prog.meritLog=[...(Array.isArray(prog.meritLog)?prog.meritLog:[]),row].slice(-6);
  return gain;
}
function heirAidSpent(prog){
  const spent=Number.isSafeInteger(prog?.heirAidSpent)&&prog.heirAidSpent>=0?prog.heirAidSpent:0;
  // 接住上一版的布尔记号：若曾用过一次，从 2 位开始，不把资格清零。
  return Math.max(spent,prog?.heirAidUsed===true?1:0);
}
function heirSeatCount(s){ // 主控亲生或抚养的子女，加上已确认的身孕（兼容无 confirmed 字段的旧档）
  return heirMine(s).length+Number(pregnancyDiagnosed(s));
}
function occupyingQueen(s){
  return Object.entries(s?.npcs||{}).find(([id,n])=>{
    if(!n)return false;
    const title=rankTitleOf(n.rank);
    if(n.topGrant&&n.topGrant.office!=='中宫')return false;
    const hasQueenTitle=title==='皇后'||(!title&&/^(?:皇后|中宫)(?:$|[^妃嫔]*氏$)/.test(id));
    return hasQueenTitle&&!npcStoryExit(s,id,n);
  })?.[0]||'';
}
function rankPromotionRungs(s){
  if(!s?.courtTable)return PROMOTION_RUNGS;
  // 同品异称只算一阶；人数设为零表示不设此阶，满额仍算一阶，不能靠满额白跳。
  return [...COURT_GRADES].reverse().filter(grade=>s.courtTable[grade]?.cap>0)
    .map(grade=>grade==='正一品'?TOP_PEER:RANK_ORDER.find(title=>RANK_GRADE[title]===grade));
}
function rankLadder(s,{ignoreHeir=false}={}){
  const st=s||state;
  const p=(st&&st.protagonist)||{};
  const cur=String(p.rank||'官女子'),idx=rankScoreOf(cur);
  const queenOccupied=!!occupyingQueen(st);
  const availableRungs=rankPromotionRungs(st).filter(title=>
    (title!=='皇后'||!queenOccupied)&&courtStanding(title)>courtStanding(cur));
  const next=availableRungs[0]||'';
  const gate=RANK_GATE.find(g=>idx<=g.max)||RANK_GATE[RANK_GATE.length-1];
  const at=p.attributes||{},prog=rankProgOf(st),now=xunSerial((st||{}).time||{});
  const items=[
    {k:'宠爱',label:'宠爱',have:mlFavor(st),need:gate.favor},
    {k:'忌惮',label:'忌惮',have:Math.round(Number(at['忌惮'])||0),need:rankFearNeed(cur,prog.fearAfterPromotion)},
    {k:'子嗣',label:'子嗣',have:heirSeatCount(st),need:heirAidSpent(prog)+1,excluded:ignoreHeir},
    {k:'功绩',label:'功绩',have:Math.round(Number(prog.merit)||0),need:gate.merit}
  ].map(x=>(x.ok=!x.excluded&&x.have>=x.need,x));
  const met=items.filter(x=>x.ok).length;
  const win=rankWindowAt(now);
  const currentWindow=win.open&&prog.usedWindow!==now;
  const savedWindow=prog.deferredWindow;
  const deferredWindow=Number.isInteger(savedWindow)&&savedWindow<now&&rankWindowAt(savedWindow).open&&prog.usedWindow!==savedWindow;
  const windowSerial=currentWindow?now:deferredWindow?savedWindow:null;
  const windowOpen=windowSerial!==null;
  const calendarWait=1+nextRankWindow(now+1);
  const nextWinIn=currentWindow?0:requestedFastPace(st)?Math.floor((now+calendarWait)/2)-Math.floor(now/2)+(st.time?.xun==='上旬'?1:0):calendarWait;
  const turn=Number(st&&st.turn)||0,lastPush=Number(prog.lastPush??-99);
  const breakAge=turn-Number(prog.breakTurn);
  const breakOpen=!!prog.break&&breakAge>=0&&breakAge<=1; // 破格只留两旬
  const ok=!!next&&met>=gate.need;
  const canPush=ok&&!courtInExile(st)&&(windowOpen||breakOpen)&&prog.rankChangedTurn!==turn&&!disguiseActive(st);
  const choices=st.courtTable?courtTopOptions(st):[];
  const steps=st.courtTable?availableRungs.slice(0,met).filter(t=>t===TOP_PEER?choices.length>0:courtVacant(st,t)):null;
  const crownBlocked=next===TOP_PEER&&queenOccupied&&st.courtTable.正一品.names.length===1&&st.courtTable.正一品.names[0]==='皇后';
  const full=!!(steps&&ok&&!steps.length&&!crownBlocked);
  return {cur,idx,next,queenOccupied,steps,choices,full,crownBlocked,grade:RANK_GRADE[next]||'',need:gate.need,items,met,ok,canPush:canPush&&!full&&!crownBlocked,
    windowOpen,windowSerial,winMonth:win.month,nextWinIn,nextWinLabel:rankWindowLabel(currentWindow?now:now+calendarWait).replace((currentWindow?fastPace(st):requestedFastPace(st)&&Math.floor((now+calendarWait)/2)>Math.floor(now/2))?/下旬$/:/$^/,''),
    breakOpen,breakNote:String(prog.breakNote||''),
    block:String(prog.block||''),denied:Number(prog.denied)||0,
    lastDenied:Number(prog.lastDenied??-99),lastPush};
}
function promotionResult(ladder){
  if(!ladder.ok)return '';
  if(ladder.steps)return ladder.steps.at(-1)||'';
  const first=PROMOTION_RUNGS.indexOf(ladder.next);
  // 一项一阶：满足 1 项晋 1 阶，满足 2 项晋 2 阶……中宫在位时最高止于皇贵妃。
  if(first<0)return '';
  return PROMOTION_RUNGS[Math.min(PROMOTION_RUNGS.length-(ladder.queenOccupied?2:1),first+ladder.met-ladder.need)];
}
function fearTick(){ // 每旬一次的威势消长：位份地板托底，久不立威则自散
  if(!state||!state.protagonist)return '';
  const at=state.protagonist.attributes||(state.protagonist.attributes={});
  if(state.butterflyEnd?.id==='poison'||courtInExile())return '';
  const before=Math.round(Number(at['忌惮'])||0),floor=fearFloorOf(state.protagonist.rank);
  let nv=before;
  if(before<floor)nv=Math.min(floor,before+(floor-before>=12?2:1));
  else if(before>floor+30)nv=before-1;
  if(nv!==before){at['忌惮']=clamp01_100(nv);recalcFactionPower(state)}
  const t0=presenceFear(before).label,t1=presenceFear(at['忌惮']).label;
  if(before!==nv&&t0!==t1){
    chronicleAdd(`宫中看你的眼光变了：忌惮 ${Math.round(at['忌惮'])}（${t1}）`);
    toast(`宫中看你的眼光变了：${t1}`,3000);
  }
  return before!==nv?`忌惮 ${nv>before?'+':''}${Math.round(nv-before)}`:'';
}
function courtConsumable(it,name){
  return !!it&&it.name===name&&Number.isSafeInteger(Number(it.count))&&Number(it.count)>0&&
    !it.displayed&&!it.pawned&&!it.durable&&!it.plotId&&!it.pieceId&&!it.keepsake&&!it.heqinRelic&&
    !it.rankGift&&!it.equipped&&!it.hiddenFormula&&!it.crafted&&!it.cook&&!it.mat&&(name==='读心笺'||it.usable!==false);
}
function guardReady(it,name){
  if(!it||it.name!==name||it.equipped===false||it.pawned||it.displayed||it.plotId||it.pieceId||it.keepsake||
    it.heqinRelic||it.rankGift||it.hiddenFormula||it.crafted||it.cook||it.mat)return false;
  if(it.count!=null&&(!Number.isSafeInteger(Number(it.count))||Number(it.count)<=0))return false;
  // 早期护身物未存 durable、count 的仍按原单件处理。纸人是自动耗用，缘符须已佩戴且不消耗。
  if(name==='替身纸人')return !it.durable;
  return SHOP_GUARD_SET.has(name)&&(name==='子嗣缘符'?!!it.durable&&it.count!=null:it.durable!==false);
}
function guardItem(name,s=state){
  const slips=name==='读心笺'||name==='邂逅笺';
  return (Array.isArray(s?.inventory)?s.inventory:[]).find(it=>slips?courtConsumable(it,name):guardReady(it,name));
}
function guardOn(name,s=state){return !!guardItem(name,s)}
function rankTitleOf(name){
  if(name===TOP_PEER)return TOP_PEER;
  const t=String(name||'');
  for(let i=RANK_ORDER.length-1;i>=0;i--)if(t.includes(RANK_ORDER[i]))return RANK_ORDER[i];
  return '';
}
const ADDRESS_GRADES=[...new Set(RANK_ORDER.map(t=>RANK_GRADE[t]))];
function addressGrade(rank,title){ // 册命品阶优先；未带品级的旧档使用内部位号。
  const r=String(rank||'').trim();
  if(CHAMBER_BLOCK.test(r)||EMPEROR_ID_RE.test(r))return '';
  return /^(?:正|从)[一二三四五六七八九]品/.exec(r)?.[0]||RANK_GRADE[title??rankTitleOf(r)]||'';
}
function addressGradeIndex(rank){return ADDRESS_GRADES.indexOf(addressGrade(rank))}
function courtStanding(rank){return 1+addressGradeIndex(rank)}
function addressIsHighRank(rank){return addressGradeIndex(rank)>=ADDRESS_GRADES.indexOf('从四品')}
function consortHonorific(rank){return addressIsHighRank(rank)?'娘娘':'小主'}
function consortSurname(name){return heirNameParts({name}).surname||String(name||'').trim().slice(0,1)}
function rankWithoutGrade(rank){
  return String(rank||'').trim().replace(/（.*?）$/,'').replace(/^(?:正|从)[一二三四五六七八九]品\s*/,'').trim();
}
function protagonistRankParts(s){
  const p=s?.protagonist||{},rank=String(p.rank||'').trim(),bare=rankWithoutGrade(rank);
  const epithet=Object.hasOwn(p,'rankEpithet')?String(p.rankEpithet||'').trim()
    :(s?.openingRoute?.id==='heqin'||bare===HEQIN_TITLE?HEQIN_EPITHET:'');
  if(rank===TOP_PEER)return {epithet,title:s.topGrant.name,rank};
  const title=epithet&&bare.startsWith(epithet)&&RANK_ORDER.includes(bare.slice(epithet.length))
    ?bare.slice(epithet.length):bare;
  return {epithet,title,rank:title!==bare?(addressGrade(rank)||'')+title:rank};
}
function consortTitleOf(name,rank,epithet='',s=state,id=''){
  const t=rankTitleOf(rank)||rankWithoutGrade(rank);
  const label=t===TOP_PEER?s.topGrant.name:rankWithoutGrade(courtLabel((addressGrade(rank)||'')+t,id,s));
  if(t==='皇后')return label; // 中宫的正式称谓固定
  const prefix=String(epithet||'').trim()||(rankWithoutGrade(rank)===HEQIN_TITLE?HEQIN_EPITHET:'');
  if(prefix)return prefix+label;
  if(t==='皇贵妃'&&label==='皇贵妃')return label; // 改成普通位号时按一般称呼冠姓
  return (consortSurname(name)||'')+label;
}
function isConsortRankTitle(t){return RANK_ORDER.includes(String(t||''))}
function normalizeNpcRank(rank){
  const raw=String(rank||'').trim();
  const t=rankTitleOf(raw);
  if(t&&isConsortRankTitle(t)&&!/^(?:正|从)[一二三四五六七八九]品/.test(raw))return ((RANK_GRADE[t]||'')+' '+t).trim();
  return raw;
}
function validCaseTopic(topic){
  return typeof topic==='string'&&Object.hasOwn(COURT_CONFLICT_TOPICS,topic)?topic:'其他';
}
function memoryConflictRef(id,turn,cause,reply){
  return 'exchange:'+turn+':'+hashStr(JSON.stringify([id,cause,reply]));
}
const NPC_INITIAL_AIMS={
  high:[['争一争圣心','standing'],['守住现有位份','standing'],['扶持自己人','support'],['看清宫里谁可用']],
  low:[['熬出资历'],['攀上一门靠山','patron'],['攒些银钱','silver'],['不被人踩下去','standing']],
  annual:[['站稳脚跟，先看清谁说得上话','patron','standing'],['寻一位靠得住的姐姐','patron'],
    ['攒些体面，好在人前不怯','patron'],['替母家探一探宫里的风向','patron','family']]
};
function npcInitialAim(kind){
  const [当前目标,...tags]=wlPick(NPC_INITIAL_AIMS[kind]);
  return {当前目标,aimTags:tags};
}
function layoutSearchChance(s,first){
  return first?100:leverageEvidenceChance(wisdomOf(s));
}
const COURT_CRISIS_TYPES={
  charge:{title:'一封无主的信',warning:'值夜的宫人悄悄告诉你，有人把一封署着你名讳的信送去中宫。明日要问话，送信人还没叫到。',
    hearing:'中宫叫人传话：有人拿那封信告你私通外廷。准你这一旬找原信、带证人来，期满便裁。',
    harm:'禁足停召两旬，帝宠 −12',light:'禁足停召一旬，帝宠 −5',
    checks:[['验原信',6,'原信的落款早于你入宫，印记却用了你入宫后才领的那一枚。'],
      ['问送信人',8,'送信人愿到中宫作证：信不是从你殿里取的。他还留着来人交给他的传票。']],
    won:'原信与证词在中宫对上了。指控撤回，案卷记下递告之人。'},
  harm:{title:'忽来的病兆',warning:'贴身宫人来报，先前替你当值的两人都突然病了。太医院叫你留心，说查完本旬才能下结论。',
    hearing:'太医说这不是普通的时病，宫里却还照旧行事。若不在本旬查清、叫停，明早就要照原样安排。',
    harm:'气血 −16，连续两旬起身少 25 精力',light:'气血 −6，本旬精力 −12',
    checks:[['请太医复核',6,'太医确认两处病兆同源，写下了请停原安排的医札。'],
      ['核对当值记录',8,'当值人交出了前后两份不一致的名册，愿亲自到太医院说明。']],
    won:'你把医札和当值人的证词一同递上，原安排被叫停。宫里记下了这一案，没有伤到你。'}
};
const PLAYER_ILLNESS={light:.04,tired:.08,cooldown:6};
function playerVitalityLoss(s,amount){
  const at=s?.protagonist?.attributes,before=Number(at?.['体质']);
  if(!Number.isFinite(before)||before<=1)return 0;
  const drop=Math.min(before-1,amount);at['体质']=before-drop;
  at['孕率']=Math.round(at['体质']/2);
  return drop;
}
function tickPlayerIllness(s=state,exhausted=false,roll=dice){
  const p=s?.protagonist,turn=Number(s?.turn)||0;
  if(s!==state||!p||turn<8)return;
  const book=s.playerIllness??={};
  if(book.tick===turn)return;
  book.tick=turn;book.exhausted=exhausted?(book.exhausted||0)+1:0;
  if(book.active&&turn>=book.active.until){
    if(p.health===book.active.label)p.health=book.active.prior;
    delete book.active;
  }
  if(book.active||turn<(book.last??-99)+PLAYER_ILLNESS.cooldown||
     (p.health&&!/^(康健|安康|安好|无恙|健康|安稳|平稳)$/.test(p.health))||
     courtCrisisActive(s)?.kind==='harm'||courtCrisisEffect(s)?.kind==='harm')return;
  const hp=Number(p.attributes?.['体质']);
  const strain=book.exhausted>=2&&hp<=(Number(p.constitutionBase)||60)*.65;
  if(!Number.isFinite(hp)||hp<=1||(!strain&&roll()>=(exhausted?PLAYER_ILLNESS.tired:PLAYER_ILLNESS.light)))return;
  const label=strain?'劳伤静养':'小恙静养',drop=playerVitalityLoss(s,strain?5:3+Math.min(2,Math.floor(roll()*3)));
  book.last=turn;book.active={label,until:turn+1,prior:p.health||'康健'};
  p.health=label;
  npcLifeIssue('本宫','身子近况', (strain?'两旬连着强撑，到晨起时你连茶盏也端不稳。太医留话，宜少劳神。':'晨起发了低热。太医请过脉，说只消静养些时。')+'（气血 −'+drop+'）');
  return drop;
}
function courtCrisisActive(s=state){const c=s?.courtCrisis?.active;return c&&Object.hasOwn(COURT_CRISIS_TYPES,c.kind)?c:null}
function courtCrisisEffect(s=state){const e=s?.courtCrisis?.effect;return e&&Number(s.turn)<e.until?e:null}
function courtInExile(s=state){return !!s?.npcLife?.downfall?.cold}
function courtDetained(s=state){return courtInExile(s)||courtCrisisEffect(s)?.kind==='charge'}
const FACTION_ATTITUDES=['盟友','拉拢','观望','压制','敌对'];
const FACTION_STANCES=['主和','主宠','观望','强硬','清流'];
const FACTION_MOVES={
  盟友:[
    {kind:'speak',title:'替你说话',line:'支线',goal:'把你从一桩是非里摘出来',step:'想替你向旁人澄清一件已知的误会，先听你的说法',legacyStep:'皇后宫中问起近日一桩闲话，涉及你名下的人，她在众人开口前先把话接过去，三两句把事引到旁人头上，回头只字不提',legacyNext:'当面向她道谢，或记一份人情'},
    {kind:'share',title:'递个消息',line:'支线',goal:'让你早一步知道风向',step:'想把自己有来路的消息递给你，分清亲见和听说',legacyStep:'她的心腹宫女借送花的由头来，压低声音说：尚宫局下月要裁撤几处份例，名单里有你宫里，让你早做打算，说完就走，不留名',legacyNext:'回赠一份谢礼，或据此提前布置'},
    {kind:'cover',title:'替你兜一件事',line:'支线',goal:'免你一处短处',step:'想与你一道核对手头一笔用度，帮你预防疏漏',legacyStep:'你宫里上月领的料子对不上数，内务府要查，她派人来把单子揽过去，说是她家借去用了忘了记账，替你抹平',legacyNext:'登门致谢，这份人情记在账上'},
    {kind:'hand',title:'借你人手',line:'支线',goal:'替你补一处缺',step:'想借人帮你分忧，先问你缺什么人手',legacyStep:'听说你宫里掌事姑姑病了，她把自家得用的嬷嬷连人带铺盖送来，说用几日再还，嬷嬷进门就动手归置，嘴上严得很',legacyNext:'用好此人，或婉拒送还'},
    {kind:'warn',title:'递一句祸事',line:'支线',goal:'让你躲过一发暗箭',step:'想私下提醒你提防一处风险，说明她的根据与顾虑',legacyStep:'她借看戏的由头邀你同席，散了场在廊下“随口”说：近来有人把你的诗字拓了样去，你且留神那人要拿它做什么，说完登轿就走',legacyNext:'查出拓样落在谁手里、要做什么'},
    {kind:'intro',title:'引荐一条路',line:'支线',goal:'给你递一个用得着的人',step:'想引你认识一位她能接触的在册之人，先问你是否愿见',legacyStep:'她做东请吃茶，席间“恰好”有位太医院的旧识女官在座，她当着你的面夸你勤奋好学，把话头递到那位女官面前',legacyNext:'接住话头，与那人搭上关系'},
    {kind:'voice',title:'御前递你名字',line:'支线',goal:'让你在御前露一回脸',step:'想向御前举荐你，先问你愿以哪样本领见长',legacyStep:'帝在御苑随口问起近来的诗会，她在旁边答得自然，说那日夺魁的正是你，还背得出你一句诗，帝记住了你的名字',legacyNext:'御前若有召见，接住这阵风'},
    {kind:'shield',title:'替你挡一场问话',line:'支线',goal:'免你被当众盘问',step:'担心你受人盘问，想先商量她能怎样替你分说',legacyStep:'太后宫里传你去问话，她抢先一步到了，坐在下手替你答了三两句，话说得圆，太后摆摆手让你回去，她留下接着伺候',legacyNext:'记下这份相护，寻机相还'}
  ],
  拉拢:[
    {kind:'invite',title:'递帖相邀',line:'支线',goal:'把你拉到她这一边',step:'想请你得空一叙，以此探明你对她这边的看法',legacyStep:'她的心腹宫女亲自来递帖子，说她家主子新得了前朝的古琴谱，知道你懂琴，请你过宫一起参详——谱子摊开，茶也沏了，就等你坐下',legacyNext:'赴约或回绝，都须有个说法'},
    {kind:'gift',title:'节礼探意',line:'支线',goal:'先卖你一份人情',step:'想挑一件礼物探你的心意，先看你愿不愿收',legacyStep:'节礼单子上多出一盒澄心堂的旧墨，附一张字笺只写“物赠识者”，东西不轻不重，恰是你正寻的物件，宫里人人都看见抬进了你门',legacyNext:'收或退，收了怎么还礼'},
    {kind:'praise',title:'帝前美言',line:'支线',goal:'让你欠她一句',step:'想在御前称道你确有的长处，借此卖个人情',legacyStep:'帝前说起六宫近况，她顺口提了你一句，不夸容貌不夸宠，单说你抄经抄得用心，话说得淡，却恰好让该听见的人都听见',legacyNext:'谢她，或装作不知'},
    {kind:'lend',title:'荐人帮衬',line:'支线',goal:'在你身边安一只眼',step:'想荐个伶俐人给你帮忙，借机多知道些你的打算',legacyStep:'她说自家有位绣活极精的嬷嬷闲置着，执意荐到你宫里帮衬，人来了手脚麻利，嘴也甜——只是眼睛总往你的书案上瞟',legacyNext:'用她、防她，或找个由头退回去'},
    {kind:'copart',title:'邀你合办一桩事',line:'支线',goal:'把你们绑在一件事上',step:'想邀你同筹一份节礼，试问你肯不肯与她合办',legacyStep:'中宫命各宫协办一件节礼，她来寻你合伙：她出银子你出主意，做成了六宫都看得见，做砸了也是你俩一起担',legacyNext:'应或不应，应了怎么分工'},
    {kind:'dinner',title:'私设小宴',line:'支线',goal:'在私下与你交底',step:'想约你私下用饭，看看你愿不愿同她说些心里话',legacyStep:'她宫里小厨房做了几样南边的菜，请你去尝，席上没旁人，酒过三巡她忽然说“宫里太冷，想寻个能说话的人”，眼睛看着你',legacyNext:'接她的话，或把话岔开'},
    {kind:'trade',title:'拿消息换交情',line:'支线',goal:'用一条有用的消息套牢你',step:'想拿自己的见闻换你一句帮衬，先说清想请你帮什么',legacyStep:'她遣人来，说知道你要找的那味药材哪里有，可以告诉你——但请你下回御前献艺时，替她带一句话给帝',legacyNext:'换或不换，带了话就要担干系'},
    {kind:'favor',title:'替你料理小事',line:'支线',goal:'让你欠一份说不出口的人情',step:'想为你揽件力所能及的小事，让你欠她一份人情',legacyStep:'你上月托人办的一件事，办成了，来回报的却是她宫里的小太监，说“我家主子顺手帮了把”——你从没告诉过她你在办这事',legacyNext:'这份人情认还是不认'}
  ],
  观望:[
    {kind:'probe',title:'探你口风',line:'支线',goal:'看清你站哪边',step:'想借一件双方都听说过的宫中小事探听你的立场',legacyStep:'她宫里的人来给你送时令果子，坐下不走，绕来绕去问你“前儿宴上那桩事，你觉得皇后处置得可公？”——问的是旧事，听的是你的立场',legacyNext:'给一句答话，答成什么样都是把柄'},
    {kind:'seat',title:'席上试你',line:'支线',goal:'看你在人前怎么接话',step:'想问你愿不愿在人前露一手，看你如何应对众人目光',legacyStep:'在人多的一处，她当着半席的人把一件要你露本事的差事递到你面前：“妹妹才学最好，何不即席一首给大家助兴？”满席都放下筷子看你',legacyNext:'应或不应，应了成不成'},
    {kind:'word',title:'借话探路',line:'支线',goal:'试你会不会顺着往下问',step:'想借眼前一景说句有弦外之音的话，看你是否追问',legacyStep:'她在御花园与你“偶遇”，叹一句“这园子里的花，开得太好的都先被折了”，说完看你一眼，看你接不接、怎么接',legacyNext:'接话探她底细，或装听不懂'},
    {kind:'watch',title:'袖手看你的热闹',line:'支线',goal:'看清你的斤两',step:'想弄清你遇事会如何自处，暂且不替任何人表态',legacyStep:'有人当面对你发难时，她就在旁边坐着，不帮也不踩，只看你怎么拆——散场时她的宫女来递了杯茶，说“我家主子请你润润口”',legacyNext:'事后探她的口风'},
    {kind:'ask',title:'请你评一件东西',line:'支线',goal:'借物试你的眼界与立场',step:'想请你品评一方旧砚，听你怎样权衡物件和人情',legacyStep:'她拿出一件新得的器物请你掌眼，是一方前朝的砚——她真正想问的不是砚，是你懂不懂、识不识货、背后有没有高人',legacyNext:'评或不评，评到什么分寸'},
    {kind:'cold',title:'刻意冷落',line:'支线',goal:'试你的耐性',step:'想在礼数以内待你疏淡些，看你是否主动亲近',legacyStep:'接下来几场场合她都对你视而不见：请安时不答你的话，宴上不与你的目光相接，连你宫里的人去领东西都被晾着',legacyNext:'沉住气，或主动去破局'},
    {kind:'maid',title:'透过下人打听',line:'支线',goal:'摸清你的底',step:'想向你身边当差的人打听日常起居，试探口风',legacyStep:'你的宫女回来学舌：她宫里的掌事姑姑借借针线的由头，把你宫里几人的来历、月钱、谁管着钥匙，问了个遍',legacyNext:'处置这个漏风的口子'},
    {kind:'invite2',title:'邀你同路',line:'支线',goal:'制造独处试探你',step:'想问你是否愿意同路走一小段，借机听听你的打算',legacyStep:'去请安的路上她“恰好”与你同路，轿子并着走了一程，说了些天气衣裳的闲话，临分手忽然问：“你说这宫里，什么人最靠得住？”',legacyNext:'答她一句，答多答少都是表态'}
  ],
  压制:[
    {kind:'hold',title:'扣住门下的人',line:'敌对',goal:'逼你当众让一步',step:'想向你讨借眼下真在当差的人，借人手紧张逼你让步',legacyStep:'内廷排练散后，她把你宫里领唱的宫女留下，叫她明日也来给自己排曲。宫女回头等你答应',legacyNext:'当场表态，决定要不要为了此事翻脸'},
    {kind:'rank',title:'座次挪位',line:'敌对',goal:'让六宫看见你被挪了位子',step:'想拿席次礼数压你一头，先试探你肯不肯相让',legacyStep:'宴席开席，引座的太监把你往末席领，说席单就是这么排的——满殿的目光跟着你一路走到最下首，挑不出错，又明明白白是羞辱',legacyNext:'当场忍下或寻机翻回来'},
    {kind:'swap',title:'换你掌事',line:'敌对',goal:'让你宫里少一个得用的人',step:'想提议调换你身边的差事安排，削弱你的帮手',legacyStep:'一纸调令，你宫里得力的掌事姑姑被“借调”去尚宫局帮差，换来个眼生的，问你什么都摇头说不知道',legacyNext:'把人弄回来，或驯服这个新来的'},
    {kind:'warn',title:'捎话敲打',line:'敌对',goal:'让你自己收敛',step:'想托人捎一句不便当面说的敲打，让你自己收敛',legacyStep:'赏菊宴散后，她宫里的嬷嬷堵住你的轿子，皮笑肉不笑地学她家主子的话：“年轻人风头太盛，仔细闪了腰”——说完福一福就走',legacyNext:'忍、顶回去，或记下这一笔'},
    {kind:'cut',title:'抢你的差事',line:'敌对',goal:'让你空忙一场',step:'想抢先承揽一件你有资格办的事，先来试探你的打算',legacyStep:'你备了半月的节礼花样，呈上去的却是她的——你的花样怎么会到她手里，经手的太监只说“小的只管递匣子”',legacyNext:'当众决定是否拿新花样与她竞争，或退出这门差事'},
    {kind:'withdraw',title:'当众收回引荐',line:'敌对',goal:'逼你当众让一步',step:'想在人前表明不肯替你引荐，借此逼你让步',legacyStep:'众人请安时，她当面收回给你的引荐，要你从正殿侧门退席。被她引荐来的人还在等你表态',legacyNext:'当场表态，决定要不要为了此事翻脸'},
    {kind:'block',title:'断你一条门路',line:'敌对',goal:'让你求人无门',step:'想拦你一条求助的门路，先打听你准备托谁',legacyStep:'你托人往宫外递的家书被退回来，说近来宫门查得严；替你递了两年信的那个小太监，忽然被调去了浣衣局',legacyNext:'另寻门路，或查是谁打的招呼'},
    {kind:'snub',title:'抢你的风头',line:'敌对',goal:'让你备的场子替她做嫁衣',step:'想在你擅长的事上抢先出头，来探你愿不愿较量',legacyStep:'你苦练了一旬准备在节宴上献的艺，她却抢先一步演了同题的曲目，演得还不差——你的节目再上去，就成了拾人牙慧',legacyNext:'临场换节目，或硬着头皮比一场'},
    {kind:'rule',title:'借规矩挑错',line:'敌对',goal:'用礼制拿捏你',step:'想找一条合本档品阶的礼数挑你的错，先问清缘故',legacyStep:'尚宫局的女官来“提点”你：你上月请安时用的帕子颜色逾了位份的规矩，按例要申饬——规矩是真的，挑这时候提也是真的',legacyNext:'认罚或翻查旧例驳回去'},
    {kind:'esc_seat',title:'esc·宴上发难',line:'敌对',esc:true,goal:'当众让你下不来台',step:'想趁有人在场时拿席次为难你，逼你自己讲清规矩',legacyStep:'她在节宴上借着酒意当众问你一句：“听闻你才人妹妹前儿那首咏菊诗，是抄了前人的集子？”满殿安静下来，连帝后都抬了头',legacyNext:'当场自证，或让她这句话成为众矢之的'},
    {kind:'esc_proof',title:'esc·拿实证说话',line:'敌对',esc:true,goal:'用一件实物钉死你',step:'想拿有出处的实物逼你解释，若无实物只能质疑',legacyStep:'她当着众人的面，命人呈上一方“你赏出去的”香囊，说这里头的东西逾了制——香囊确实出自你宫，里头的料却是谁换的',legacyNext:'当众拆开对质，揪出换药的人'},
    {kind:'esc_order',title:'esc·借上命夺差',line:'敌对',esc:true,goal:'让中宫亲口削你的事',step:'想请有权者不把差事交给你，先找有据可说的理由',legacyStep:'中宫忽然传你，说有人举荐你协办万寿节的差事“年轻担不起”，要收回成命——旨意是真的，举荐的人站在皇后身侧',legacyNext:'在中宫面前把事接稳，或体面认下'},
    {kind:'esc_ally',title:'esc·逼你站队',line:'敌对',esc:true,goal:'当众逼你表态',step:'想逼你公开表明与哪一方亲近，试你是否肯得罪人',legacyStep:'她在几位高位妃嫔都在的场合，笑吟吟地问你：“方才那桩事，我与众位姐姐意见不合——才人妹妹说，谁对？”答谁都得罪另一边',legacyNext:'答出一番两边都挑不出错的话，或把话推回去'}
  ],
  敌对:[
    {kind:'rumor',title:'放话毁名',line:'敌对',goal:'把你往不安分上引',step:'想借一桩公开小事说坏你的名声，先试探旁人的口风',legacyStep:'这两日六宫都在传：你宫里夜夜灯火到三更，说是描花样子，谁知道在绣什么见不得人的东西——传得有鼻子有眼，源头却摸不着',legacyNext:'止住谣言，或查出源头反打'},
    {kind:'cut',title:'截你机会',line:'敌对',goal:'让你连御前的门都摸不着',step:'想在你之前争取御前露面的机会，探问你下一步怎么走',legacyStep:'帝前传召精通琴艺的妃嫔伴驾，名单拟的是你，去的人却成了她——尚宫局说临时的旨意，谁也不知道旨意从哪儿来',legacyNext:'查证这道旨意，把机会夺回来'},
    {kind:'turn',title:'挑你身边的人',line:'敌对',goal:'在你身边埋一颗子',step:'想拉拢你身边一位在册宫人，先弄清对方在意什么',legacyStep:'你宫里最机灵的小宫女近来手头阔绰得反常，新簪子、新鞋；你一问，她跪下哭着说没做什么，就是替人抄了两回书',legacyNext:'处置这颗子，或反用她递假消息'},
    {kind:'break',title:'坏你的心血',line:'敌对',goal:'让你一场辛苦归零',step:'想设法干扰你眼下确在做的事，打听其中哪一步最难',legacyStep:'你备了十日的绣样，临呈前一夜被人浸了水，颜色晕成一团；守夜的太监说没听见动静，窗纸却破了个指节大的洞',legacyNext:'补救或重做，查出是谁伸的手'},
    {kind:'expose',title:'揭你的私隐',line:'敌对',goal:'让六宫拿你的家世嚼舌',step:'想拿你已公开的来历做文章，先试探旁人知道多少',legacyStep:'宫人们嚼起你父兄的旧事，说你家门当年如何如何——这话只可能从你递回府的家书里漏出去，而你的家书两个月前丢过一封',legacyNext:'找回那封家书，堵住传话的人'},
    {kind:'isolate',title:'拉人孤立你',line:'敌对',goal:'让你在这宫里没人说话',step:'想拉人疏远你，先打听你平日和谁走得近',legacyStep:'这月三场聚会，两场你没接到帖子，接到的第三场到场才发现日子记错了——不是你记错，是帖子上的日子被改过',legacyNext:'破局重入她们的圈子，或另起炉灶'},
    {kind:'steal',title:'夺你的窗口',line:'敌对',goal:'抢在你前头固宠',step:'想与争宠的对手抢先求见皇帝，探问你有没有此意',legacyStep:'帝翻了你的牌子——又被她“病中惊梦”截了去，敬事房的太监一脸为难，说她的宫女哭到了御前',legacyNext:'咽下这口气，或让帝知道这梦病得蹊跷'},
    {kind:'plant',title:'栽一件小物',line:'敌对',goal:'在你的地方放见不得人的东西',step:'想借一件物品栽赃，先寻找接近你住处的机会',legacyStep:'你宫里“搜”出一双男子的鞋——搜宫的由头是有人举报你私相授受。鞋是新的，码是宫外的，可它是从你床底下翻出来的',legacyNext:'当场洗清，反查出塞鞋的人'},
    {kind:'proxy',title:'驱低位使坏',line:'敌对',goal:'借刀给你添恶心',step:'想说动一位在册的低位妃嫔替她出头，许以人情',legacyStep:'低位的小妃嫔开始处处学你：你穿什么她穿什么，你献什么她隔日也献什么，还在人前说“才人妹妹教得好”——她背后站着谁，人人心里有数',legacyNext:'处置这个马前卒，或点给主使她看'},
    {kind:'family',title:'拿你家人说事',line:'敌对',goal:'用你的软肋拿捏你',step:'想从你愿意谈的旧日牵挂里找弱处，先探问你的来历',legacyStep:'她宫里来“探病”的嬷嬷拉着你的手说了半天你娘身子不好、你弟弟读书不用功——每句都是关心，每句都是刀子',legacyNext:'把家人的事捂住，或让她够不着'},
    {kind:'esc_trial',title:'esc·当面对质',line:'敌对',esc:true,goal:'把一桩旧事翻到人前',step:'想当众追问一件双方确实知道的旧事，借此压你一头',legacyStep:'她把一桩压了数月的旧事当着帝后的面翻出来，人证物证各备了一份，请帝后“评个是非”——那桩事你真的沾过边',legacyNext:'在帝后面前把这件事说清楚，全身而退'},
    {kind:'esc_lever',title:'esc·把柄要挟',line:'敌对',esc:true,goal:'逼你交一件东西或退一场事',step:'想逼你让步，须手中确有对应实据才可要挟，否则只能试探',legacyStep:'她单独请你吃茶，屏退左右，推过来一封信——信里是你不想让人看见的东西。她说：不是要你命，是要你下月那场比试，称病',legacyNext:'答应她、骗过她，或把信夺回来'},
    {kind:'esc_frame',title:'esc·实证构陷',line:'敌对',esc:true,goal:'让证人当堂翻供',step:'想让知情人改口，先试问谁肯为她作证',legacyStep:'一个本该死了心的小太监忽然当堂翻供，说受你指使做过见不得人的事，连时辰地点都说得有鼻子有眼——他袖子里有人塞的银子',legacyNext:'当庭拆穿翻供，让塞银子的人现形'},
    {kind:'esc_banquet',title:'esc·宴上夺彩',line:'敌对',esc:true,goal:'在你露脸的场子踩死你的节目',step:'想借宴席上的露脸机会盖过你，先来打听你是否有意',legacyStep:'你备了半旬的献艺成了全宴的彩头——因为她在开宴前“无意”把你的节目透给了所有要献艺的人，人人都有了准备，你的成了最不出挑的那个',legacyNext:'临场拿出压箱底的东西翻回来'}
  ]
};
const FACTION_PLAN_STEPS=new Map(Object.values(FACTION_MOVES).flatMap(rows=>
  rows.flatMap(m=>[[m.step,m],[m.legacyStep,m]])));
function factionTemplate(text){
  if(typeof text!=='string'||!text.trim())return;
  const x=text.trim(),match=FACTION_PLAN_STEPS.get(x);
  if(match)return match;
  // 老台账导出可能只保留固定字数。仅在完整前缀唯一对应旧模板时认领。
  if(x.length!==60)return;
  const old=[...FACTION_PLAN_STEPS].filter(([k,m])=>k===m.legacyStep&&k.startsWith(x));
  return old.length===1?old[0][1]:undefined;
}
function isFactionPlanNote(t){return !!factionTemplate(t)}
function factionPlotView(p){
  const m=p?.factionId&&!p.rivalry&&factionTemplate(p.note);
  if(!m)return p;
  return {...p,note:m.step,next:p.next===m.legacyNext?'':p.next};
}
function factionMemberKey(s,name){
  if(name==='player'||name&&name===s?.protagonist?.name&&!Object.hasOwn(s.npcs||{},name))return 'player';
  return factionNpcKey(s,name);
}
function factionLeaderKey(s,f){
  if(!f)return '';
  if(f.player||f.leader==='player')return 'player';
  if(f.player===false&&f.leader===s?.protagonist?.name){
    const npc=factionNpcKey(s,f.leader);
    if(npc)return npc;
  }
  return factionMemberKey(s,f.leader);
}
function factionSeats(s,f){
  const leader=factionLeaderKey(s,f);
  return [...new Set([leader,...(f?.members||[]).map(m=>factionMemberKey(s,m))].filter(Boolean))];
}
function factionHasNpc(s,f,id){
  return !!f&&!!id&&id!=='player'&&(factionLeaderKey(s,f)===id||talkFactionMember(s,f,id));
}
function factionMemberRank(name,s=state){
  const id=factionMemberKey(s,name);
  return courtStanding(id==='player'?s?.protagonist?.rank:s?.npcs?.[id]?.rank);
}
function pruneFactionMembers(f,s=state){
  if(!f||!Array.isArray(f.members))return f;
  const leader=factionLeaderKey(s,f),limit=factionMemberRank(leader,s),seen=new Set([leader]);
  f.members=f.members.filter(name=>{
    const id=factionMemberKey(s,name);
    if(!id||seen.has(id))return false;
    seen.add(id);
    if(id==='player')return !!s.protagonist&&!residenceIsQueen(s.protagonist.rank)&&
      (!limit||courtStanding(s.protagonist.rank)<=limit);
    const n=s.npcs[id];
    if(npcStoryExit(s,id,n)||isEmperorInSave(s,id)||isDowagerOf(s,id)||residenceIsQueen(n.rank)||
        !isConsortNpc(id,n)||(limit>0&&courtStanding(n.rank)>limit)){
      if(n.faction===f.name)n.faction='';
      return false;
    }
    return true;
  }).slice(0,12);
  return f;
}
function factionRelValue(who,s=state){
  if(!who||who==='player')return null;
  const {r,value}=layoutRelation(s,factionNpcKey(s,who)||who);
  return r!=null&&Number.isFinite(Number(r?.value??r))?value:null;
}
const FACTION_DISSOLVE_BELOW=50;
function isRoyalFearNpc(n,id=''){
  return !!n&&[n.rank,id,n.name].some(label=>{
    const title=String(label||'').trim();
    return EMPEROR_ID_RE.test(title)||/^(?:皇)?太后(?:娘娘|[\p{Script=Han}]{1,3}氏)?$/u.test(title);
  });
}
function legacyNpcFearDefault(n,id){
  const rank=rankScoreOf(n.rank||n.name||id);
  // 旧档只补一次：已有嫔位的独立领袖也能站住；以后不随位份重置。
  return Math.min(85,rank>=rankScoreOf('嫔')?52+2*(rank-rankScoreOf('嫔')):10+3*rank);
}
function roundSilver(value){return Math.round(Number(value)*100)/100}
function silverAmountValid(value){
  if(typeof value!=='number'||!Number.isFinite(value))return false;
  const cents=Math.round(value*100);
  return cents>0&&Number.isSafeInteger(cents)&&cents/100===value;
}
function palaceStaffFearDefault(n){
  const rank=String(n?.rank||'').trim();
  // 宫中威势按实际官职与掌事范围定档；本宫差使与御前、六宫的职权有别。
  if(n?.servant)return n.servant.job==='掌事'||n.servant.role==='matron'?20:10;
  if(/^(?:太监总管|御前总管|总管太监|内务府总管)$/.test(rank))return 60;
  if(/^(?:侍卫总领|侍卫统领|侍卫首领)$/.test(rank))return 45;
  if(/^(?:掌事姑姑|掌事女官|院判|御医)$/.test(rank))return 40;
  if(/^(?:太医|医官|女官|女史|管事|御前内侍)$/.test(rank))return 30;
  if(/^(?:姑姑|嬷嬷|侍卫)$/.test(rank))return 20;
  if(/^(?:宫女|宫婢|宫人|侍女|太监|内侍|宦官)$/.test(rank))return 10;
  return null;
}
function npcFearOf(n,id=''){
  if(!n)return 0;
  const stored=n.fear;
  if(stored!==null&&stored!==undefined&&stored!==''&&Number.isFinite(Number(stored)))return clamp01_100(Number(stored));
  return isRoyalFearNpc(n,id)?100:(palaceStaffFearDefault(n)??legacyNpcFearDefault(n,id));
}
function factionNpcKey(s,name){
  const key=courtNpcKey(s,name);
  return key&&Object.hasOwn(s.npcs||{},key)?key:'';
}
function factionPowerOf(f,s=state){
  if(!f||!s)return 0;
  if(f.fearDissolution)return f.fearDissolution.power;
  let total=0;
  for(const id of factionSeats(s,f)){
    if(id==='player')total+=clamp01_100(mlAttr(s,'忌惮'));
    else if(!npcStoryExit(s,id))total+=npcFearOf(s.npcs[id],id);
  }
  return total;
}
function recalcFactionPower(s=state){
  if(!s||!Array.isArray(s.factions))return [];
  const own=protagonistFactionOf(s);
  const defeated=[];
  for(const f of s.factions){
    if(!f)continue;
    f.power=factionPowerOf(f,s);
    if(f.defunct||!f.leader||f.power>=FACTION_DISSOLVE_BELOW)continue;
    f.fearDissolution={power:f.power,at:xunSerial(s.time||{}),rival:!f.player&&f!==own};
    retireFaction(s,f);
    const note=`实力降至 ${f.power}，低于 50，已瓦解`;
    f.notes=[...(f.notes||[]),{xun:s.time?fmtTime(s.time):'',text:note}].slice(-4);
    if(s===state&&s.time)chronicleAdd(`${f.name}：${note}`);
    defeated.push(f);
  }
  return defeated;
}
function sanitizeFaction(raw,s){
  if(!raw||typeof raw!=='object')return null;
  const name=String(raw.name||'').trim().slice(0,20);
  const leader=String(raw.leader||'').trim().slice(0,20);
  const seed=factionTemplate(raw.step);
  if(!name&&!leader)return null;
  const out={
    name:name||leader+'一系',
    leader,
    player:factionLeaderKey(s,{leader,player:raw.player})==='player', // 主控自领的一系：读档后仍要认得出来
    stance:FACTION_STANCES.includes(raw.stance)?raw.stance:'观望',
    goal:String(raw.goal||'').slice(0,40),
    power:0,
    attitude:FACTION_ATTITUDES.includes(raw.attitude)?raw.attitude:'观望',
    members:Array.isArray(raw.members)?raw.members.map(x=>String(x)).filter(Boolean).slice(0,12):[],
    step:seed?.step||String(raw.step||'').slice(0,300),
    stepNext:seed&&raw.stepNext===seed.legacyNext?'':String(raw.stepNext||'').slice(0,200),
    stepNow:raw.step&&Number.isSafeInteger(raw.stepNow)&&raw.stepNow>=0?raw.stepNow:null,
    esc:Math.max(0,Math.min(2,Math.floor(Number(raw.esc)||0))),
    hostileTurns:Array.isArray(raw.hostileTurns)?[...new Set(raw.hostileTurns.filter(t=>Number.isSafeInteger(t)&&t>=0))].slice(-9):[],
    stepPlotId:String(raw.stepPlotId||'').slice(0,40),
    stepLine:['支线','敌对','引线'].includes(raw.stepLine)?raw.stepLine:'支线',
    stepGoal:String(raw.stepGoal||'').slice(0,60),
    lastMove:Number(raw.lastMove)||0,
    lastMoveKind:String(raw.lastMoveKind||'').slice(0,20),
    notes:Array.isArray(raw.notes)?raw.notes.slice(-4).map(n=>({xun:String((n&&n.xun)||'').slice(0,24),text:String((n&&n.text)||n||'').slice(0,90)})).filter(n=>n.text):[],
    supplyTruce:!!raw.supplyTruce,
    supplyChannelLost:!!raw.supplyChannelLost,
    defunct:!!(raw.defunct||raw.fearDissolution),
    fearDissolution:raw.fearDissolution&&typeof raw.fearDissolution==='object'?{
      power:Math.min(49,clamp01_100(Number(raw.fearDissolution.power)||0)),at:Number(raw.fearDissolution.at)||0,rival:raw.fearDissolution.rival===true
    }:null
  };
  out.power=factionPowerOf(out,s);
  if(!raw.attitude){
    const v=factionRelValue(factionLeaderKey(s,out),s);
    out.attitude=out.player?'盟友':factionAttitudeFrom(v,out.stance);
  }
  return out;
}
function factionLeaderCandidates(s){
  // 早期关系账没有独立的派系领袖表。只能从真实在册、仍可走动的人里认领袖。
  return palaceConsortIds(s).filter(id=>{
    const n=s.npcs[id],{r}=layoutRelation(s,id);
    return r!=null&&r.type!=='仇恨'&&PalaceBonds.active(s,id)&&!residenceIsQueen(n.rank);
  });
}
function ensureFactions(s){ // 旧档/新档归一：world.factionLeaders → 派系账；缺成员从人物归属反推
  if(!s)return [];
  for(const p of s.plots||[])if(p?.stage==='进行中'&&p.factionId){
    const view=factionPlotView(p);
    if(view!==p){p.note=view.note;p.next=view.next}
  }
  const out=[];
  const add=raw=>{
    const f=sanitizeFaction(raw,s);
    if(f&&!out.some(x=>x.name===f.name))out.push(f);
  };
  if(Array.isArray(s.factions))for(const f of s.factions)add(f);
  const leaders=Array.isArray((s.world||{}).factionLeaders)?s.world.factionLeaders:[];
  for(const r of leaders)add(r);
  if(!out.length&&Array.isArray((s.world||{}).factions)){
    for(const n of s.world.factions)add({name:n,leader:'',stance:'观望',goal:''});
  }
  for(const f of out){
    if(!f.leader){ // 没有领袖：从本档人物的 faction 字段里找位份最高者
      const mem=palaceConsortIds(s).filter(id=>s.npcs[id].faction===f.name&&PalaceBonds.active(s,id));
      if(mem.length)f.leader=mem[0];
    }
    for(const id in (s.npcs||{})){
      const n=s.npcs[id];
      if(!n||String(n.faction||'')!==f.name)continue;
      if(id===factionLeaderKey(s,f))continue;
      if(!talkFactionMember(s,f,id))f.members.push(id);
    }
    f.members=f.members.slice(0,12);
    pruneFactionMembers(f,s); // 皇后、太后、帝与位份高于领袖的人，不算成员
  }
  // 旧档兜底：仍无领袖的派系，从关系账里按位份高低认一位领头人（只改一次，之后以账上为准）
  const need=out.filter(f=>!f.defunct&&!f.leader);
  if(need.length){
    const cands=factionLeaderCandidates(s).filter(w=>!out.some(f=>factionHasNpc(s,f,w)));
    for(const f of need){
      const who=cands.shift();
      if(!who)continue;
      f.leader=who;
      if(!/一系$/.test(f.name))f.name=npcLifeName(who,s)+'一系';
      const v=factionRelValue(who,s);
      if(!f.goal)f.goal='争宠固位';
      if(f.stance==='观望')f.stance=v<=10?'强硬':(v>=BOND_GATE.factionOutreach?'主和':'观望');
      f.attitude=factionAttitudeFrom(v,f.stance);
      f.power=factionPowerOf(f,s);
    }
  }
  if(!s.factionFix1){ // 旧档一次性校正：按领袖位份与交情重算立场
    for(const f of out){
      f.power=factionPowerOf(f,s);
      const v=factionRelValue(factionLeaderKey(s,f),s);
      if(f.stance==='观望'&&v!=null)f.stance=v<=10?'强硬':(v>=BOND_GATE.factionOutreach?'主和':'观望');
      if(v!=null&&f.attitude!=='敌对')f.attitude=factionAttitudeFrom(v,f.stance);
    }
    s.factionFix1=true;
  }
  s.factions=out;
  recalcFactionPower(s);
  return out;
}
function factionAttitudeFrom(v,stance){ // 只按交情与立场排座次；真动作另由 factionHostileEvidence 校正
  if(v==null)return '观望';
  if(v<=-20)return '敌对';
  if(v>=BOND_GATE.factionAlliance)return '盟友';
  if(v>=BOND_GATE.factionOutreach)return '拉拢';
  return stance==='强硬'?'压制':'观望';
}
function factionHostileEvidence(f,s=state){ // 近期真对你下过几次手：以剧情账、派系这一步与暗流账为准，不认口头态度
  const id=String((f&&f.name)||'');
  const now=xunSerial(s&&s.time)||0;
  const when=new Set();
  for(const t of (f?.hostileTurns||[]))if(Number.isSafeInteger(t)&&t<=now)when.add(t);
  for(const p of ((s&&s.plots)||[])){
    if(!p||p.factionId!==id||p.stage==='已作废')continue;
    if(p.line!=='敌对'&&!p.esc)continue; // 这一系的账只要是敌对路数（含升级发难），就算一次
    if(p.stage==='进行中'&&isFactionPlanNote(p.note))continue;
    const t=Number(p.touch??p.earliest);
    if(Number.isSafeInteger(t)&&t>=0&&t<=now)when.add(t);
  }
  // 旧档可能只保留上一次已出的敌对动作与日期。存在尚未演出的 step 时只认现场实录。
  if(f?.stepNow==null&&!f?.step&&f?.stepLine==='敌对'&&Number.isSafeInteger(f.lastMove)&&
    f.lastMove>=0&&f.lastMove<=now)when.add(f.lastMove);
  // 排期本身不算已经出手。旧案按事发时间和已查明的本人归属，未揭晓的发难不泄密。
  const actors=new Set(factionSeats(s,f).filter(id=>id!=='player'));
  for(const sc of (s?.schemes||[])){
    if(!sc||sc.response&&!sc.response.identified||sc.stage==='布子'||['stood-down','shelved'].includes(sc.result))continue;
    if(!actors.has(factionNpcKey(s,sc.who)||sc.who))continue;
    const t=Number(sc.fireAt);
    if(sc.fireAt!=null&&Number.isSafeInteger(t)&&t>=0&&t<=now)when.add(t);
  }
  let near=0,mid=0;
  for(const t of when){if(now-t<=4)near++;if(now-t<=8)mid++;}
  return {near,mid};
}
function recalcFactionAttitude(f){ // 态度看领袖亲疏，也看这一系最近真做过什么；敌对不自动降，只有关系转厚才松
  if(!f||f.defunct)return f?f.attitude:'观望';
  const leader=factionLeaderKey(state,f);
  if(leader==='player'){f.attitude='盟友';return f.attitude} // 自己这一系：不按亲疏算
  if(f.supplyTruce){f.attitude='观望';return f.attitude}
  const t=relTier(leader);
  const ev=factionHostileEvidence(f);
  const close=t.value!=null&&t.value>=BOND_GATE.factionOutreach&&(t.meets==null||t.meets>=4);
  const ally=t.value!=null&&t.value>=BOND_GATE.factionAlliance&&(t.meets==null||t.meets>=6);
  if(t.key==='feud'||ev.near>=2||ev.mid>=3){f.attitude='敌对';return f.attitude}
  if(ev.near>=1){if(f.attitude!=='敌对')f.attitude='压制';return f.attitude} // 四旬内动过手：不是观望
  if(f.attitude==='敌对'){
    if(close)f.attitude='压制'; // 亲厚起来才能松一档
    return f.attitude;
  }
  if(ally){f.attitude='盟友';return f.attitude} // 知己交情：这一系会主动替你办事
  if(f.stance==='强硬'&&(t.key==='new'||t.key==='cold')){f.attitude='压制';return f.attitude}
  if(close){f.attitude='拉拢';return f.attitude}
  if(f.attitude==='压制')f.attitude='观望'; // 安静过六旬、也没别的由头，才回落
  return f.attitude;
}
function factionClearStep(f){ // 该步已结（兑现/作废/到期落地）：清掉当前一步，别让模型照着旧棋继续演
  if(!f)return;
  f.step='';f.stepPlotId='';f.stepNow=null;f.stepLine='';f.stepGoal='';f.stepNext='';
}
function factionCanCollapse(f,s=state){
  if(!f)return false;
  const id=factionLeaderKey(s,f);
  const n=id==='player'?s.protagonist:s.npcs?.[id];
  if(id&&id!=='player'&&npcStoryExit(s,id,n))return true;
  return !!n?.rank&&rankScoreOf(n.rank)<rankScoreOf('嫔');
}
function retireFaction(s,f){
  f.defunct=true;
  factionClearStep(f);
  f.stepNow=null;f.stepNext='';f.stepGoal='';
  for(const p of s.plots||[])if(p?.stage==='进行中'&&(p.factionId===f.name||p.rivalry&&[p.rivalry.a,p.rivalry.b].includes(f.name))){
    p.stage='已作废';p.note='该派系已瓦解，不再推进';p.touch=xunSerial(s.time||{});
  }
  for(const n of Object.values(s.npcs||{}))if(n?.faction===f.name)n.faction='';
}
const BOND_GATE=Object.freeze({
  skills:20, factionJoin:40, factionFound:40, destinyAlly:45, destinyGoodwill:40,
  factionOutreach:40, factionAlliance:60,
  deescalate:20, sharedFriend:35, trustedPhysician:15, brother:55
});
function factionIncludesPlayer(s,f){
  return factionLeaderKey(s,f)==='player'||(f.members||[]).some(m=>m==='player'||
    m===s.protagonist?.name&&factionMemberKey(s,m)==='player');
}
function protagonistFactionOf(s=state){
  if(!s?.protagonist)return null;
  return (s.factions||[]).find(f=>f&&!f.defunct&&factionIncludesPlayer(s,f))||null;
}
function mlAttr(s,k){return Number((((s||{}).protagonist||{}).attributes||{})[k])||0}
function emperorRelKeyIn(s){ // 帝的关系键可能是「皇帝」，也可能是他的本名：两处都要认
  const rels=s?.relationships||{};
  return Object.keys(rels).find(k=>isEmperorInSave(s,k))||'皇帝';
}
function mlFavor(s){const r=((s||{}).relationships||{})[emperorRelKeyIn(s)];return Number(r&&typeof r==='object'?r.value:r)||0}
function mlIntimacy(s){return Number((((s||{}).emperor)||{}).intimacy)||0}
function mlRankNow(s){return rankScoreOf(((s||{}).protagonist||{}).rank)}
const FAN_OUT_MARK=/^(?:已|现|正|被|现已|奉旨)?(?:幽禁|圈禁|禁足|待罪|废为庶人|废黜|逐出|出宫|出家|失势)(?:中|(?:于|在)[\p{Script=Han}]{1,10}(?:宫|殿|院|寺|庵|府|阁)|[一二两三四五六七八九十百\d]+[天日旬月年])?(?:[（(][^（）()。！？]{1,24}[）)])?[。.]?$/u;
function suspendedFromCourt(s,id,n=s.npcs?.[id]){
  return [n?.status,n?.state,n?.health,n?.note,n?.profile?.note,
    ...npcRelationshipKeys(s,id,n).flatMap(k=>{
      const r=s.relationships?.[k];return [r?.note,r?.state,r?.status];
    })].some(t=>typeof t==='string'&&FAN_OUT_MARK.test(t.trim()));
}
function npcExitFields(record){
  if(!record)return [];
  const values=typeof record==='string'?[record]:[record.status,record.state,record.life,record.health,
    record.lifeArc?.status,record.rank,record.note,record.hidden?.健康];
  return values.filter(t=>typeof t==='string'&&t.length<=80).map(t=>t.trim().replace(/[。.]$/,''));
}
function npcRecordedDead(record){
  return !!record&&(record.dead===true||record.dead===1||record.lifeArc?.dead===true||record.alive===false||
    npcExitFields(record).some(t=>/^(?:已经|已|因病|因伤|病重)?(?:薨逝|薨|驾崩|崩逝|病逝|病故|去世|过世|身故|亡故|已故|已死|死亡|殁|暴毙|遇害|身亡|仙逝|死了|死)(?:[（(][^（）()。！？]{1,24}[）)])?$/.test(t)));
}
function npcStoryExit(s,who,n=s?.npcs?.[who]){
  if(!s||!who)return '';
  const records=[n,...npcRelationshipKeys(s,who,n).map(id=>s.relationships?.[id]).filter(Boolean)];
  if(records.some(npcRecordedDead)||isDowagerOf(s,who)&&dowagerUnavailable(s))return '已故';
  if(records.some(r=>npcExitFields(r).some(t=>/^(?:(?:已|被|已被|现|正|已遭|奉旨|现已|已奉旨)?(?:打入|发落|迁入|迁居|入|押往|关在|囚于|幽居|幽禁于|禁在|贬入|关入|囚在|拘在|贬为|发往|移居|身在|幽禁在|被废入)?冷宫(?:幽禁|禁足|囚禁|中)?|(?:幽禁|废黜)[（(]冷宫[）)])(?:[（(][^（）()。！？]{1,24}[）)])?$/.test(t))))return '冷宫';
  // 只取身份状态。短暂外出、转述“离宫”和尚未到期的药效都不是永久退场。
  const status=[n?.status,n?.state,n?.lifeArc?.status];
  if(n?.left===true||n?.servant?.status==='已遣出'||status.some(x=>
    ['离宫','已离宫','已遣出','遣出宫','出宫归家','离宫为尼','削籍','逐出宫','逐出宫廷','出家为尼'].includes(x)))return '离宫';
  if([...status,n?.rank].some(x=>typeof x==='string'&&/^(?:已|被|已被|奉旨)?(?:废为庶人|废黜|废后)$/.test(x.trim())))return '废黜';
  return '';
}
function mlFanActiveOf(s,who,n){
  return !npcStoryExit(s,who,n)&&!suspendedFromCourt(s,who,n);
}
function palaceConsortIds(s=state){
  // 以稳定的名册键列人。同名异人都须保留。关系账里的旧称只在读档修复时查证，不能自行变出一人。
  return Object.keys(s?.npcs||{}).filter(id=>isConsortNpc(id,s.npcs[id]))
    .sort((a,b)=>courtStanding(s.npcs[b].rank)-courtStanding(s.npcs[a].rank)||a.localeCompare(b,'zh'));
}
function openingGiftOffer(id,s){
  if(noOpeningGift(s))return {text:''};
  const gain=(value,add,max=100)=>Math.min(add,Math.max(0,max-value));
  if(id==='tong'){
    const favor=gain(mlFavor(s),20,heqinFavorCap(s)),heart=gain(mlIntimacy(s),10);
    return {favor,heart,text:`宠爱 +${favor}，知心 +${heart}`};
  }
  if(id==='fan'){
    const points=100,fear=gain(mlAttr(s,'忌惮'),5);
    return {points,fear,text:`积分 +${points}，忌惮 +${fear}`};
  }
  if(id==='an')return {text:'定志起三旬内，若有合适人选，优先由相差不满四阶的妃嫔登门拉拢'};
  return {text:''};
}
const MAIN_LINES={
  tong:{name:'白首同心',sub:'一心之途',wish:'愿他卸下冕旒，肯同我说一句真心话。',buff:openingGiftOffer('tong').text,longBuff:'帝宠每涨一次，额外 +1（每旬至多 +5）'},
  an:{name:'长乐岁安',sub:'岁岁之途',wish:'愿这方小院，年年都能安稳地过冬。',buff:openingGiftOffer('an').text,longBuff:'好感每涨一次，额外 +1（每旬至多 +3）'},
  fan:{name:'翻手为云',sub:'执柄之途',wish:'愿有一日，六宫的事也听我说一句。',buff:openingGiftOffer('fan').text,longBuff:'每完成一件任务，额外 +10 积分'}
};
const MAIN_LINE_IDS=Object.keys(MAIN_LINES);
function startMainLine(id){
  if(!state||state.mainLine||!MAIN_LINE_IDS.includes(id))return false;
  const def=MAIN_LINES[id];
  state.mainLine={id,startAt:xunSerial(state.time)};
  if(state.system){delete state.system.mainQuests;delete state.system.activeQuest}
  chronicleAdd('入宫前许下「'+def.name+'」之愿。',[]);
  return true;
}
function noOpeningGift(s){
  return s?.openingRoute?.id==='heqin'||s?.tutorialOpening?.phase==='heqin-destiny';
}
function applyOpeningBuff(id){ // 只在初次定志时给一次，读入旧档不补发。
  if(!state?.mainLine||noOpeningGift(state)||id!==state.mainLine.id||!MAIN_LINE_IDS.includes(id)||state.mainLine.openingBuff||state.mainLine.openingSettled)return '';
  const p=state.protagonist,gift=openingGiftOffer(id,state);
  if(!p||!gift.text)return '';
  if(id==='tong'){
    if(gift.favor)relSetNum(chamberFavorKey(),mlFavor(state)+gift.favor);
    state.emperor=state.emperor||{};
    state.emperor.intimacy=mlIntimacy(state)+gift.heart;
  }else if(id==='an'){
    state.openingWoo={until:xunSerial(state.time)+2,done:false};
  }else if(id==='fan'){
    p.points=(Number(p.points)||0)+gift.points;
    const at=p.attributes=p.attributes||{};
    at['忌惮']=mlAttr(state,'忌惮')+gift.fear;
  }
  const text='开局之赐：'+(id==='tong'?'帝心先偏你三分——':'')+gift.text;
  state.mainLine.openingBuff=text;
  return text;
}
function relKeyIn(s,who){return isEmperorInSave(s,who)?emperorRelKeyIn(s):who}
function relNumOf(who){return relValueOf(relKeyIn(state,who),state)}
function relIsHatred(who){return state?.relationships?.[relKeyIn(state,who)]?.type==='仇恨'}
function relLimit(s,who){return isEmperorInSave(s,who)?heqinFavorCap(s):100}
function relSetNum(who,val){
  if(!who||!Number.isFinite(val)||['__proto__','constructor','prototype'].includes(who))return;
  const rs=state.relationships=state.relationships||{},id=relKeyIn(state,who),r=rs[id];
  const emperor=isEmperorInSave(state,id);
  // 御前问责可把宠爱扣成负值。普通来往和交谈各在本入口守住原来的下限。
  const min=servantOf(id,state)?0:-100;
  const value=Math.max(min,Math.min(relLimit(state,id),val));
  if(r&&typeof r==='object'){r.value=value;if(emperor)r.type='宠爱'}
  else rs[id]={type:emperor?'宠爱':'好感',value};
  return value;
}
function relAdjust(who,delta){
  const before=relNumOf(who)??0,hate=relIsHatred(who);
  const min=isEmperorInSave(state,who)?Math.min(0,before):-100;
  const value=hate?(before<0?-1:1)*Math.max(0,Math.abs(before)-delta):Math.max(min,before+delta);
  const after=relSetNum(who,value)??before;
  return {before,after,delta:hate?Math.abs(after)-Math.abs(before):after-before,
    label:hate?'仇恨':isEmperorInSave(state,who)?'宠爱':'好感'};
}
function relSnapshotNum(){
  const m={},rels=(state&&state.relationships)||{};
  for(const who in rels){const v=relValueOf(who,state);if(v!=null)m[who]=v}
  return m;
}
function longBuffState(){
  const now=xunSerial(state.time);
  if(!state.longBuff||Number(state.longBuff.xun)!==now)state.longBuff={xun:now,tong:0,an:0};
  return state.longBuff;
}
function longBuffOneGain(who){
  const id=state?.mainLine?.id;
  if(!['an','tong'].includes(id)||relIsHatred(who)||id==='tong'&&!isEmperorInSave(state,who))return 0;
  const value=relNumOf(who)??0;
  if(value>=relLimit(state,who))return 0;
  const book=longBuffState(),used=Number(book[id])||0,limit=id==='tong'?5:3;
  if(used>=limit)return 0;
  const added=relAdjust(who,Math.min(1,limit-used)).delta;
  if(added>0)book[id]=used+added;
  return added;
}
function longBuffAfterGains(before){ // before＝涨之前的数值快照；给每一处上涨补 1 点
  const ml=state&&state.mainLine;if(!ml||!before)return [];
  const out=[];
  for(const who in before){
    if(who!==relKeyIn(state,who))continue;
    const now=relNumOf(who);
    if(now==null||!(now>before[who]))continue;
    const gain=longBuffOneGain(who);
    if(gain)out.push(dispName(who)+(isEmperorInSave(state,who)?' 宠爱 +':' 好感 +')+gain);
  }
  if(out.length)toast('命途长赐：'+out.join('、'),2600);
  return out;
}
function npcLifeBook(s=state){
  return s.npcLife??(s.npcLife={news:[]});
}
function npcLifeEligible(id,n=state.npcs?.[id],s=state){
  return isConsortNpc(id,n)&&mlFanActiveOf(s,id,n)&&!n.left&&!n.lifeArc?.dead&&
    !['离宫','已离宫','离宫为尼'].includes(n.status);
}
function recordedConsortTitle(value){
  if(typeof value!=='string'||!value||value.length>8)return '';
  if(/^皇后(?:\p{Script=Han}{1,2}氏)?$/u.test(value))return '皇后';
  const t=rankTitleOf(value);
  if(!t||!value.endsWith(t))return '';
  const before=value.slice(0,-t.length);
  return before.length<2||before.length===2&&consortSurname(value)===before?t:'';
}
function npcTitleFromRank(s,id,n){
  if(!n?.rank||!isConsortNpc(id,n))return '';
  const rank=rankTitleOf(n.rank);
  if(!n.lifeArc?.rankChanged&&!n.rankEpithet&&!s.courtTable){
    const recorded=n.name||id;
    if(recorded===n.realName&&!RANK_ORDER.includes(recorded))return '';
    const old=recordedConsortTitle(recorded);
    if(!old||!rank||old===rank)return '';
    // 旧案另有署名，两种头衔不同姓时不能把署名首字猜成姓。读档也会自动补本名，不能拿它倒证旧署名。
    if(recorded!==id&&recordedConsortTitle(id)&&consortSurname(recorded)!==consortSurname(id))return '';
  }
  const name=String(n.realName||n.name||id);
  const family=!n.realName&&name.match(/^皇后(\p{Script=Han}{1,2})氏$/u)?.[1];
  if(s.courtTable&&rank==='皇后'){
    const surname=family||(n.realName?consortSurname(n.realName):'');
    return courtLabel('皇后',id,s)+(surname?surname+'氏':'');
  }
  if(!n.rankEpithet&&RANK_ORDER.includes(name))return rankWithoutGrade(courtLabel(n.rank,id,s));
  return consortTitleOf(family?family+'氏':name,n.rank,n.rankEpithet||'',s,id);
}
function npcLifeName(id,s=state){
  if(typeof Romance!=='undefined'&&Romance.isId(id))return Romance.label(s,id);
  const n=s.npcs?.[id];
  if(!n)return id;
  const title=npcTitleFromRank(s,id,n);
  if(!title||title===n.name||!n.realName)return title||n.name||id;
  const clash=Object.entries(s.npcs).some(([other,x])=>x&&other!==id&&
    (other===title||x.name===title||x.realName===title||npcTitleFromRank(s,other,x)===title));
  return clash?n.realName:title;
}
function dialogueActorAvailable(s,npc){
  return !!npc&&Object.hasOwn(s.npcs||{},npc)&&heirDialogueAge(s,npc)==null&&
    dialogueGiftAlive(s,npc)&&!npcStoryExit(s,npc)&&
    !disguiseActive(s)&&!(isDowagerOf(s,npc)&&dowagerUnavailable(s))&&
    !(isEmperorInSave(s,npc)&&s.emperor?.absence);
}
function talkFactionMember(s,f,id){
  return !!id&&(f?.members||[]).some(n=>factionMemberKey(s,n)===id);
}
function dialogueGiftAlive(s,id){
  const n=s.npcs?.[id];
  // 人物谱发现状态与在册人物能否交付无关，实际参与者由交接实录确定。
  const available=n?.servant?s.servantIds?.includes(id)&&n.servant.status!=='已遣出':!!n;
  return !!(n&&available&&mlFanActiveOf(s,id,n)&&!npcLifeRestricted(n,s));
}
function npcJournalRetell(id,row,text,s=state){
  if(!text)return '';
  const changed=[];
  const cast=[id,...row.others],prior=k=>row.names?.[k]||s.npcs[k]?.name||k;
  for(const k of cast){
    if(!s.npcs[k]||cast.some(other=>other!==k&&prior(other)===prior(k)))continue;
    const old=prior(k),now=npcLifeName(k,s);
    if(old!==now&&old.length>1&&text.includes(old)&&!now.includes(old))changed.push([old,now]);
  }
  if(!changed.length)return text;
  // 一次性替换，不能把两人先后升位时的称谓再换第二次。
  const replacements=new Map(changed);
  return text.replace(new RegExp([...replacements.keys()].sort((a,b)=>b.length-a.length)
    .map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'),t=>replacements.get(t));
}
function isDowagerOf(s,who){
  return /^(?:皇)?太后(?:娘娘)?$/.test(who||'')||s.npcs?.[who]?.rank==='太后'||
    (!!who&&who===s.world?.dowager?.title);
}
function dowagerUnavailable(s){
  if(!s)return null;
  if(s.dowagerObituary&&typeof s.dowagerObituary==='object')return {since:s.dowagerObituary.since??null};
  const official=s.world?.dowager;
  if(official===null)return {since:0};
  if(official===false||npcRecordedDead(official))return {since:null};
  const ids=new Set(['太后','皇太后','太后娘娘',official?.title].filter(Boolean));
  for(const [id,n] of Object.entries(s.npcs||{}))if(isDowagerOf(s,id)){
    if(npcRecordedDead(n))return {since:null};
    for(const key of npcRelationshipKeys(s,id,n))ids.add(key);
  }
  for(const id of ids)if(npcRecordedDead(s.relationships?.[id]))return {since:null};
  return null;
}
function privateCourtNews(kind){return /^(?:递话\/|眼线\/|派系\/|引荐\/未见|家族\/密信|身边异动|身子近况|护身\/|制衣\/|约定\/|暗流\/(?:重案(?:征兆|内应|发作)|待应对|回音\/))/.test(String(kind||''))}
function npcLifeIssue(who,kind,text,related){
  const book=npcLifeBook();
  book.news??=[];
  const id=[state.turn||0,who,kind].join('/');
  if(book.news.some(item=>item.id===id))return;
  const privateSpy=privateCourtNews(kind);
  const news={id,who,kind,text,related,time:fmtTime(),serial:xunSerial(state.time),release:(state.turn||0)+Number(book.briefingReadTurn===(state.turn||0)||(!privateSpy&&book.finished===state.turn))};
  book.news.push(news);
  // 与玩家当场经历区分。公报可以在显示前换稿，私信、密报从不写入公开纪事。
  if(!privateSpy)news.logged=!!chronicleAdd(text,null,id);
  return news;
}
function npcLifeCredit(a,reason,arc=a.arc){
  if(a.credits?.some(entry=>entry.arc===arc))return;
  a.credits=[...(a.credits||[]),{arc,turn:state.turn||0,reason}].slice(-5);
}
function syncPalaceRoster(s,changed=''){
  if(!s)return;
  const ids=changed?[changed]:['player',...Object.keys(s.npcs||{})];
  for(const id of ids){
    const player=id==='player',n=player?s.protagonist:s.npcs?.[id];
    if(!n)continue;
    const exit=player?courtInExile(s):npcStoryExit(s,id,n);
    if(exit&&!player){
      if(n.lifeArc)delete n.lifeArc.office;
      if(n.spy?.active){n.spy.active=false;n.spy.ended=exit==='已故'?'身故':exit==='冷宫'?'冷宫幽禁':exit}
      for(const post of s.socialVisits||[])if(post?.who===id&&['offered','booked'].includes(post.status))post.status='cancelled';
      if(s.gardenMeetWhom===id)delete s.gardenMeetWhom;
    }
    const seat=player?FEAST_ME:id,rank=rankScoreOf(n.rank);
    if(exit||!player&&n.courtOfficeBar||s.feastOffice?.holder===seat&&rank<rankScoreOf(FEAST_RULES.留任位份)||
        !player&&(rank<rankScoreOf(FEAST_RULES.候选位份)||residenceIsQueen(n.rank)))giveUpCourtFeast(s,seat);
  }
  for(const f of s.factions||[]){
    if(!f||f.defunct)continue;
    const leader=factionLeaderKey(s,f);
    if(leader&&(leader===changed||leader!=='player'&&npcStoryExit(s,leader))&&factionCanCollapse(f,s))retireFaction(s,f);
    else pruneFactionMembers(f,s);
  }
  recalcFactionPower(s);
  residenceNormalize(s);
  if(s===state&&typeof UI!=='undefined')UI._termState=null;
}
function npcLifeSetRank(id,title,verb){
  if(state.courtTable){
    if(verb==='降')title=courtLower(state,rankTitleOf(state.npcs[id].rank));
    else if(!courtVacant(state,title))return;
  }
  const n=state.npcs[id],a=n.lifeArc??(n.lifeArc={}),oldName=npcLifeName(id);
  n.rank=normalizeNpcRank(title);
  syncNpcAvatar(state,id);
  if(verb==='晋')a.fearAfterPromotion=npcFearOf(n,id);
  a.rankChanged=true;a.rankTurn=state.turn||0;a.rankVerb=verb;a.previousTitle=oldName;
  syncPalaceRoster(state,id);
  const newName=npcLifeName(id);
  npcLifeIssue(id,'位份',oldName+'奉旨'+verb+'为'+courtLabel(n.rank,id)+(newName!==n.realName?'，宫中今后称'+newName:'')+'。');
}
function npcLifeRestricted(n,s=state){
  return (n.lifeArc?.penaltyUntil||0)>(s.turn||0);
}
function npcPregnancyInCourt(s,id,n){
  // 禁足期间不见客，不会暂停孕期。退场后的记录只保留在人物档内。
  const p=n?.lifeArc?.pregnancy;
  return !!p&&typeof p==='object'&&!Array.isArray(p)&&isConsortNpc(id,n)&&!npcStoryExit(s,id,n);
}
function npcPregnancyElapsed(s,p){
  const turn=Number(s.turn)||0;
  // 旧条目只有确认日或孕月时，按其已有进度补一次起始日，不能用开局第零旬补算临盆。
  if(!Number.isSafeInteger(p.start)){
    if(hospitalTurn(p.due)!=null)p.start=Number(p.due)-20;
    else if(hospitalTurn(p.confirm)!=null)p.start=Number(p.confirm)-2;
    else{
      let at=turn;
      const elapsed=Math.max(0,Math.min(10,Number(p.month)||(p.confirmed?1:0)))*2;
      while(at>turn-20&&paceElapsedSince(s,at)<elapsed)at--;
      p.start=at;
    }
  }
  return paceElapsedSince(s,p.start);
}
function npcLifeConceive(id){
  const n=state.npcs[id],turn=state.turn||0;
  if(!n||!nightNpcEligible(id,n))return;
  if(n.lifeArc?.pregnancy||(n.lifeArc?.postpartumUntil||0)>turn)return;
  if(Object.entries(state.npcs).filter(([key,npc])=>npcPregnancyInCourt(state,key,npc)).length>=2||dice()>=npcConceptionChance(n,turn))return;
  (n.lifeArc??(n.lifeArc={})).pregnancy={start:turn,confirm:turn+2,due:turn+20};
}
function npcLifePregnancyTick(){
  const turn=state.turn||0;
  for(const [id,n] of Object.entries(state.npcs||{})){
    if(!npcPregnancyInCourt(state,id,n))continue;
    const a=n.lifeArc,p=a.pregnancy;
    const elapsed=npcPregnancyElapsed(state,p);
    if(!p.confirmed&&elapsed>=2){
      p.confirmed=true;
      npcLifeIssue(id,'孕事',npcLifeName(id)+'经太医请脉，已确认有孕。');
    }
    if(elapsed<20)continue;
    const name=newHeirName(),gender=dice()<0.5?'皇子':'皇女';
    const trait=wlPick(WORLD_LIB.heirTraits),mother=id;
    const heir={id:'h-npc-'+turn+'-'+name,name,...heirNameParts({name},heirSurname()),gender,age:0,birthTurn:turn,mother,traits:[trait],
      health:'康健',teacher:null,学识:0,礼仪:0,体魄:12,依赖:0};
    (state.heirs??(state.heirs=[])).push(heir);
    n.child=true;
    const baby={name,rank:'皇嗣',age:0,known:false,profile:{traits:[trait],biography:[],recent:[],impressions:{},depth:'听说'},hidden:{生母:mother}};
    baby.avatarCat=heirAvatarCat(heir);
    baby.avatar=giveAvatar(state,name,'皇嗣',[trait],0,baby.avatarCat);
    state.npcs[name]=baby;
    state.world.heirs=heirSummary(state);
    delete a.pregnancy;
    a.postpartumUntil=turn+3;
    npcLifeCredit(a,'诞育皇嗣','birth-'+turn);
    npcLifeIssue(id,'皇嗣',npcLifeName(id)+'平安诞下'+gender+name+'。',name);
  }
}
const EMPEROR_MEM_TYPES=['共历','约定','信物','分歧','误会','和解'];
function sanitizeEmperorMemory(m){ // 共同经历条目归一（xun 缺省由前端补当前旬）
  if(!m||typeof m!=='object')return null;
  const text=String(m.text||'').trim().slice(0,90);if(!text)return null;
  return {xun:String(m.xun||'').slice(0,24),text,type:EMPEROR_MEM_TYPES.includes(m.type)?m.type:'共历',open:m.open===true||m.open===1||m.open==='true'};
}
function timelineTextKey(text){return String(text||'').normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'')}
function npcSpyTerms(id){
  const n=state.npcs?.[id];
  const dowager=isDowagerOf(state,id);
  if(!n||isEmperorInSave(state,id)||n.known===false||(!dowager&&!rankTitleOf(n.rank))||!mlFanActiveOf(state,id,n))return null;
  const rank=dowager?RANK_ORDER.length+1:rankScoreOf(n.rank);
  return {cost:3+rank,chance:85-2*rank,maintenance:2+Math.floor(rank/3)};
}
function npcSpyRiskGrowth(spy){return spy?.poisonAssisted===true?10:5}
function sameEmperorMemory(a,b){
  if(a.xun!==b.xun)return false;
  const left=timelineTextKey(a.text),right=timelineTextKey(b.text);
  if(left===right)return a.type===b.type||a.type==='共历'||b.type==='共历';
  // 同场里措辞相似的两件事仍须分别保留。模型须以同一原文指认同一事。
  return false;
}
function addEmperorMemory(entries,m,updateOpen=false){
  const exact=entry=>timelineTextKey(entry.text)===timelineTextKey(m.text);
  const existing=(updateOpen&&['约定','误会','分歧'].includes(m.type)&&!m.open?entries.find(entry=>entry.type===m.type&&entry.open&&exact(entry)):null)
    ||entries.find(entry=>sameEmperorMemory(entry,m));
  if(!existing){entries.push(m);return}
  const sameText=exact(existing);
  if(existing.type==='共历')existing.type=m.type;
  if(m.text.length>existing.text.length)existing.text=m.text;
  existing.open=updateOpen&&sameText&&existing.type===m.type?m.open:(existing.open||m.open);
}
function trimEmperorMemories(e){
  if(e.memories.length<=30)return;
  const newest=e.memories.slice().reverse();
  const keep=new Set([...newest.filter(m=>m.open),...newest]);
  const recent=new Set([...keep].slice(0,30));
  e.memories=e.memories.filter(m=>recent.has(m));
}
function noteImperialContact(s){
  const e=s.emperor??={};
  e.lastContact=xunSerial(s.time);
  e.absence=null;
  // 到期来访让给其他事以后，若已借别的场合相见，就不再补一次。
  if(s.plotMeta)s.plotMeta.visitPending=false;
}
function applyEmperorPatch(field,v){ // 回写 emperor.*：contact 由前端记旬（模型不知道旬号），自动入共同经历并销缺席
  const e=state.emperor=state.emperor||{intimacy:0,lastContact:xunSerial(state.time),absence:null,hisState:'',memories:[]};
  const majors=[];
  if(field==='intimacy'&&Number.isFinite(v)){
    const old=mlIntimacy(state),delta=Math.max(-5,Math.min(5,v-old));
    // 未初始化的旧账没有可翻倍的差额。正常读档已按原宠爱档位补值。
    e.intimacy=clamp01_100(Number.isFinite(e.intimacy)?old+paceDelta(delta):v);
    if(e.intimacy!==old)majors.push('知心变化');
  }
  else if(field==='contact'&&typeof v==='string'&&v.trim()){
    noteImperialContact(state);
    const m=sanitizeEmperorMemory({xun:fmtTime(),text:v,type:'共历'});
    if(m){e.memories=Array.isArray(e.memories)?e.memories:[];addEmperorMemory(e.memories,m);trimEmperorMemories(e)}
    majors.push('帝相处');
    rankBreakRoll('御前那日他心情极好');
  }
  else if(field==='memories'){
    e.memories=Array.isArray(e.memories)?e.memories:[];
    for(const raw of Array.isArray(v)?v:[v]){
      const m=sanitizeEmperorMemory(raw);
      if(!m)continue;
      if(!m.xun)m.xun=fmtTime();
      addEmperorMemory(e.memories,m,typeof raw.open==='boolean');
    }
    trimEmperorMemories(e);
  }
  else if(field==='absence'){e.absence=(v&&typeof v==='object')?{reason:String(v.reason||v.note||'').slice(0,60),since:xunSerial(state.time)}:null;if(e.absence&&!e.absence.reason)e.absence=null}
  else if(field==='privateMood'&&typeof v==='string'&&emperorInScene()){
    const mood=v.trim().slice(0,90);
    if(mood)e.privateMood=mood;else delete e.privateMood;
  }
  else if(field==='hisState'&&typeof v==='string'){e.hisState=v.slice(0,90)}
  return majors;
}
const CHAMBER_RANKS=/皇后|皇贵妃|贵妃|贤妃|良妃|淑妃|德妃|妃|贵嫔|嫔|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|贵人|美人|才人|宝林|常在|答应|选侍|更衣|采女|官女子/;
const CHAMBER_BLOCK=/皇嗣|皇子|皇女|公主|太后|太妃|太嫔|宫女|太监|太医|侍卫|掌事|姑姑|女官|女史|乳母/;
function isConsortNpc(id,n){
  if(!n?.rank||n.servant||CHAMBER_BLOCK.test(n.rank)||EMPEROR_ID_RE.test(n.rank))return false;
  return CHAMBER_RANKS.test(n.rank)||!!(addressGrade(n.rank)&&!avatarRole(n.rank));
}
function favorOf(who){
  const r=(state.relationships||{})[who];
  const v=r&&typeof r==='object'?r.value:r;
  const n=Number(v);
  return Number.isFinite(n)?n:0;
}
function nightCharmActive(){ // 子嗣缘符：佩戴中才有效（长期之物 equipped!==false）
  return guardOn('子嗣缘符');
}
function chamberFavorKey(){return emperorRelKeyIn(state)}
function chamberFavor(){return favorOf(chamberFavorKey())}
function chamberRankTier(rank){
  const r=String(rank||'');
  if(rank===TOP_PEER)return 1.7;
  if(/皇后/.test(r))return 2.2;
  if(/皇贵妃|贵妃|贤妃|良妃|淑妃|德妃|妃/.test(r))return 1.7;
  if(/贵嫔|嫔|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛/.test(r))return 1.35;
  if(/贵人|美人|才人/.test(r))return 1.1;
  return 1;
}
function nightNpcWeight(id,n){
  let w=chamberRankTier(n.rank);
  const v=Number(n.favor??favorOf(id))||0;if(v>0)w+=Math.min(2.2,v/45);
  if(v<0)w*=0.6;
  const tr=String((state.world&&state.world.emperor&&state.world.emperor.traits)||'');
  if(/勤政|励精|冷|寡情|端方|清冷/.test(tr))w*=0.9;
  if(/荒|昏|好色|多情|风流/.test(tr))w*=1.25;
  const last=(state.bedchamber&&state.bedchamber.log||[]).slice().reverse().find(x=>x&&x.who===id);
  if(last){const gap=(state.turn||0)-(Number(last.turn)||0);if(gap<=1)w*=0.35;else if(gap<=2)w*=0.6}
  return Math.max(0.05,w*hiddenFormulaVitality(n,id)/consortVitalityCap(n,id));
}
function nightAloneWeight(){
  let w=2.4;
  const tr=String((state.world&&state.world.emperor&&state.world.emperor.traits)||'');
  if(/勤政|励精|端方|清冷/.test(tr))w+=0.7;
  if(/荒|昏|好色|多情|风流/.test(tr))w*=0.7;
  if((Number(state.world&&state.world.emperor&&state.world.emperor.age)||0)>=28)w+=0.2;
  return w;
}
function nightMeWeight(intent){
  const p=state.protagonist||{},at=p.attributes||{};
  const favor=Math.max(0,chamberFavor());
  let w=0.35+favor/45;
  if((state.turn||0)<12)w+=0.8; // 新入宫：帝对新人有几分好奇
  const looks=Number(at['外貌'])||50,charm=Number(at['才华'])||50;
  w*=0.85+looks/200;
  w*=0.9+charm/250;
  w*=chamberRankTier(p.rank);
  if(favor>=75)w*=1.15;
  if(favor>=40){
    const known=mlIntimacy(state);
    w*=1+Math.min(0.35,known/200);
    if(mlRankNow(state)>=rankScoreOf('妃')){
      const last=(state.bedchamber?.log||[]).slice().reverse().find(row=>row.kind==='me');
      const missed=Math.max(0,(state.turn||0)-(last?.turn??0)-3);
      w*=1+Math.min(0.65,missed*0.13);
    }
  }
  if(intent&&intent.mode==='strive')w*=1.5;
  if(intent&&intent.mode==='strive'&&intent.paid)w*=1.12;
  return Math.max(0,w);
}
function chamberAgeYears(value){
  return (typeof value==='number'||typeof value==='string'&&/^\d+$/.test(value))&&Number.isSafeInteger(Number(value))&&Number(value)>=0?Number(value):null;
}
function protagonistAdult(s){
  const p=s?.protagonist;
  if(!p)return false;
  if(p.age==null)return p.adult===true;
  const age=chamberAgeYears(p.age);
  if(age==null)return false;
  if(age>=18)return true;
  const t=s.time,w=s.world;
  const start=Number(w?.year),year=Number(t?.year),month=Number(t?.month);
  if(!w?.era||w.era!==t?.era||!Number.isSafeInteger(start)||start<1||
    !Number.isSafeInteger(year)||!Number.isSafeInteger(month)||month<1||month>12)return false;
  const months=(year-start)*12+month-3;
  if(!Number.isSafeInteger(s.turn)||months<0||months>s.turn)return false;
  return age+Math.floor(months/12)>=18;
}
function currentEmperorIds(s){
  return [...new Set(['皇帝',s?.world?.emperor?.name,emperorRelKeyIn(s),
    ...Object.keys(s?.npcs||{}).filter(id=>isEmperorInSave(s,id))].filter(Boolean))];
}
function activeEmperor(s){
  const id=s?.world?.emperor?.name||'皇帝';
  return !npcStoryExit(s,id,s?.world?.emperor)&&!npcStoryExit(s,id,s?.emperor)&&
    !currentEmperorIds(s).some(key=>npcStoryExit(s,key));
}
function chamberAdults(s,partner=s?.protagonist){
  const adult=age=>(chamberAgeYears(age)??-1)>=18;
  const emperor=s?.world?.emperor;
  return (partner===s?.protagonist?protagonistAdult(s):adult(partner?.age))&&adult(emperor?.age)&&
    (s.emperor?.age==null||adult(s.emperor.age))&&
    currentEmperorIds(s).every(k=>s.npcs?.[k]?.age==null||adult(s.npcs[k].age));
}
function nightSummonIssue(s,requireHealth=true){
  if(!chamberAdults(s))return '仅在双方明确成年时开放承宠';
  const p=s.protagonist;
  if(s.butterflyEnd||s.heqinFinale||p.dead||p.alive===false||!activeEmperor(s)||s.emperor?.absence?.reason)return '帝今夜不进后宫';
  if(cityTripActive(s))return '你还在宫外，暂不能承宠';
  if(courtDetained(s))return '禁足期间已撤牌，不能承宠';
  if(s.pregnancy)return s.pregnancy.confirmed===false?'月信未至，太医尚未请脉，本旬不宜承宠':'有孕在身，太医嘱咐静养，本旬不宜承宠';
  if((Number(s.postpartumUntil)||0)>(s.turn||0))return '产后调养中，暂不宜承宠';
  if(requireHealth&&!(Number(p?.attributes?.体质)>=30))return '你气血不足，今夜不宜承宠';
  return '';
}
function nightSummonAllowed(s=state){return !nightSummonIssue(s)}
const NIGHT_PETITION_COST=Object.freeze({energy:10,silver:10});
function nightIntentStatus(s=state){
  const turn=s.turn||0,intel=chamberIntelCurrent(s),incense=s.nightForce!=null&&Number(s.nightForce)===turn;
  const current=s.xunIntent?.turn===turn?s.xunIntent:null;
  const submitted=current?.mode==='strive'||current?.submitted===true;
  const paid=!!(submitted&&current.paid===true);
  const locked=s.bedchamber?.last?.turn===turn||chamberCurrent(s);
  const issue=locked?'今夜已有安排':nightSummonIssue(s,false)||
    (incense?'已点承恩香，今夜获召仍可辞召':intel?.status==='attempted'?'本旬已托御前内侍递话':'');
  const strive=issue||(intel?'御前已递来消息，按本旬安排处置':nightSummonIssue(s)||
    (!submitted&&!(Number(s.energy)>=NIGHT_PETITION_COST.energy)?'精力不足十点，本旬无法打点争取':''));
  return {issue,strive,submitted,paid,mode:current?.mode,incense,locked};
}
const CHAMBER_INTEL={maidBond:55,chiefBond:20,cost:5,minChance:10,maxChance:85,base:50,slope:1.5,bondLoss:2,successLoss:2};
function chamberChief(s=state){
  return Object.entries(s?.npcs||{}).find(([id,n])=>/太监总管|御前总管/.test(String(n?.rank||''))&&!npcStoryExit(s,id,n))?.[0]||'';
}
function nightNpcEligible(id,n=state.npcs?.[id]){
  return !!(n&&chamberAdults(state,n)&&activeEmperor(state)&&!state.emperor?.absence?.reason&&npcLifeEligible(id,n)&&!npcLifeRestricted(n)&&!courtInPeril(id)&&!n.lifeArc?.pregnancy?.confirmed&&
    !(Number(n.lifeArc?.postpartumUntil||0)>(state.turn||0))&&id!==state.protagonist?.name);
}
function chamberIntelBond(s,id){return id?layoutRelation(s,id).value:0}
function chamberIntelReady(s=state){
  const chief=chamberChief(s);
  return !!(chief&&chamberIntelBond(s,chief)>=CHAMBER_INTEL.chiefBond&&!s?.tutorialOpening);
}
function chamberIntelChance(id,s=state){
  const n=s?.npcs?.[id],favor=Number(n?.favor??0)||0;
  return Math.max(CHAMBER_INTEL.minChance,Math.min(CHAMBER_INTEL.maxChance,Math.round(CHAMBER_INTEL.base+
    CHAMBER_INTEL.slope*(mlFavor(s)-favor))));
}
function chamberIntelRoll(s,kind){
  // 同一局同一旬的消息与递话掷点固定，刷新不会改变已得到的消息。
  let h=hashStr([s.noticeRunId||'',s.protagonist?.name,s.world?.emperor?.name,s.world?.dynasty,s.turn,kind].join('|'));
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);h=(h^(h>>>16))>>>0;
  return h/4294967296;
}
function chamberIntelCurrent(s=state){
  const p=s?.chamberIntel?.plan;return s&&p?.turn===s.turn?p:null;
}
function chamberIntelUpdate(){
  if(state?.bedchamber?.active?.turn===state?.turn)return;
  if(!state?.protagonist||state.tutorialOpening||state.butterflyEnd||state.heqinFinale)return;
  const chief=chamberChief(),cfg=CHAMBER_INTEL;
  if(!chief)return;
  const maid=servantRows(state).find(({id,sv})=>sv.role==='maid'&&servantHasJob(sv,'贴身')&&servantAffinity(id,state)>=cfg.maidBond&&!npcStoryExit(state,id));
  if(!state.chamberIntel?.told&&maid){
    const intel=state.chamberIntel??={};
    intel.told={turn:state.turn,maid:maid.id,chief};
    if(!state.npcs[chief].known)unlockNpc(chief,'听说');
    const line=dispName(maid.id)+'悄声提醒：御前'+dispName(chief)+'最知道翻牌的消息，若肯给些赏银或礼物、与他交好，或许能提前得信。';
    npcLifeIssue(maid.id,'递话/御前消息/提点',line);
    npcMemoryAdd(maid.id,line);
    if(typeof toast==='function')toast(dispName(maid.id)+'提点：可打点御前'+dispName(chief)+'，到宫务 · 承宠查看。',4500);
  }
  if(!chamberIntelReady()||chamberIntelCurrent())return;
  const intel=state.chamberIntel??={};
  if(intel.openedChief!==chief){
    intel.openedChief=chief;
    npcMemoryAdd(chief,dispName(chief)+'愿提前告知本旬御前翻牌的动向。');
    if(!state.npcs[chief].known)unlockNpc(chief,'听说');
  }
  const e=state.emperor||{},intent=state.xunIntent?.turn===state.turn?state.xunIntent:{mode:'wait'};
  const choice=e.absence?.reason||!activeEmperor(state)?{kind:'none'}:pickNightPartner(intent,()=>chamberIntelRoll(state,'plan'));
  const p=intel.plan={turn:state.turn,chief,kind:choice.kind,target:choice.id||'',status:'pending'};
  const who=p.kind==='npc'?dispName(p.target):p.kind==='me'?'你':'无人';
  const line=dispName(chief)+'私下递来话：'+(p.kind==='npc'?'陛下今夜原定去'+who+'处。':p.kind==='me'?'陛下今夜原定召你。':'陛下今夜暂不召人。');
  npcLifeIssue(chief,'递话/御前消息/翻牌',line);
  if(typeof toast==='function')toast('有新的御前消息',2600);
}
function chamberIntelCanAct(s=state){
  const p=chamberIntelCurrent(s);if(!p||p.status!=='pending'||p.kind!=='npc')return false;
  return !!(s===state&&s.bedchamber?.last?.turn!==s.turn&&chamberIntelReady(s)&&p.chief===chamberChief(s)&&nightNpcEligible(p.target)&&nightSummonAllowed()&&
    !s.emperor?.absence?.reason&&s.xunIntent?.mode!=='avoid'&&(s.nightForce==null||Number(s.nightForce)!==Number(s.turn))&&!disguiseActive(s));
}
function chamberIntelAttempt(){
  const p=chamberIntelCurrent(),c=CHAMBER_INTEL;
  if(!chamberIntelCanAct()||!(Number(state.energy)>=c.cost))return null;
  const chance=chamberIntelChance(p.target),roll=Math.floor(chamberIntelRoll(state,'intercept')*100)+1;
  p.status='attempted';p.chance=chance;p.roll=roll;p.win=roll<=chance;
  state.energy-=c.cost;
  p.bondLoss=-layoutRelationChange(state,p.target,-c.bondLoss);
  npcMemoryAdd(p.target,fmtTime()+'传来消息，你托御前内侍递话争取召幸。');
  return p;
}
function chamberIntelDecline(){
  const p=chamberIntelCurrent();if(p?.status!=='pending'||p.kind!=='npc')return false;
  p.status='passed';return true;
}
function chamberIntelPick(intent,forced,report){
  const p=chamberIntelCurrent();
  if(!p)return forced?{kind:'me'}:pickNightPartner(intent);
  if(p.settled){if(p.settled.intercept)report.intercept={...p.settled.intercept};return {...p.settled.pick}}
  const attempted=p.status==='attempted',validNpc=p.kind==='npc'&&nightNpcEligible(p.target);
  let result=forced?{kind:'me'}:validNpc?{kind:'npc',id:p.target}:p.kind==='me'&&nightSummonAllowed()&&intent.mode!=='avoid'?{kind:'me'}:
    p.kind==='alone'||p.kind==='none'?{kind:'alone'}:pickNightPartner(intent,()=>chamberIntelRoll(state,'changed'));
  if(attempted){
    const eligible=!forced&&validNpc&&nightSummonAllowed()&&intent.mode!=='avoid';
    const won=eligible&&p.win;
    if(won){
      const progress=state.scrollProgress??={},serial=xunSerial(state.time);
      if(progress.lastNight!==serial){
        progress.lastNight=serial;
        progress.nights=Math.min(3,(progress.nights||0)+1);
      }
      result={kind:'me'};
      p.bondLoss+=-layoutRelationChange(state,p.target,-CHAMBER_INTEL.successLoss);
    }
    const name=dispName(p.target);
    report.intercept={who:name,success:won,interrupted:!eligible,bondLoss:p.bondLoss};
    npcMemoryAdd(p.target,fmtTime()+(won?'御前递话改了传召，原定的牌子落空。':eligible?'御前递话未能改动召幸。':'当晚召幸另有变故。'));
  }
  p.settled={pick:{...result},intercept:report.intercept?{...report.intercept}:null};
  return result;
}
function pickNightPartner(intent,random=dice){
  const entries=[];
  if(nightSummonAllowed()&&(!intent||intent.mode!=='avoid')){
    const w=nightMeWeight(intent);if(w>0)entries.push({kind:'me',w});
  }
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];
    if(!nightNpcEligible(id,n))continue;
    entries.push({kind:'npc',id,w:nightNpcWeight(id,n)});
  }
  const alone=nightAloneWeight();
  entries.push({kind:'alone',w:alone});
  const total=entries.reduce((a,x)=>a+x.w,0);
  let r=random()*total;
  for(const x of entries){r-=x.w;if(r<=0)return x}
  return entries[entries.length-1];
}
function chamberRecord(rec){
  const b=state.bedchamber=state.bedchamber||{log:[],last:null,seq:0};
  b.seq=(Number(b.seq)||0)+1;rec.seq=b.seq;
  b.last=rec;b.log=Array.isArray(b.log)?b.log:[];
  b.log.push(rec);if(b.log.length>30)b.log=b.log.slice(-30);
  if(typeof Achievements!=='undefined')Achievements.record(state,'night',rec);
  return rec;
}
function nightRecordText(rec){
  if(!rec)return '尚无记档';
  if(rec.kind==='summoned')return '帝今夜召你相见';
  if(rec.kind==='company')return '你与帝相伴，分寝安置';
  if(rec.kind==='declined')return '你辞了夜召';
  if(rec.kind==='me')return '帝召你侍寝';
  if(rec.kind==='npc')return `帝召${rec.who}侍寝`;
  if(rec.kind==='none')return '帝未召人';
  return '帝未召人';
}
function nightGossip(id,n){
  const rank=String(n&&n.rank||'');
  const pool=/皇后/.test(rank)?[
    '今早各宫请安，中宫比平日早开了一刻钟的门。',
    '皇后宫里赏了当值的宫人，说是昨夜伺候得好。'
  ]:/贵妃|妃|贵嫔|嫔/.test(rank)?[
    '今早她宫里换了新供的花，宫人走路都带风。',
    '听说她昨夜留帝用了早膳，别宫去请安的人都多等了一会儿。'
  ]:[
    '今早她门前的宫人多提了两盏灯，像是怕人看不见。',
    '她宫里传出话，说昨夜帝夸了她一句针线。'
  ];
  return pool[Math.floor(dice()*pool.length)];
}
function playerConstitution(p){
  const v=p?.attributes?.['体质'];
  return v!=null&&v!==''&&Number.isFinite(Number(v))?Number(v):50;
}
function conceptionChance(){
  const ti=playerConstitution(state.protagonist);
  let c=0.10+ti/2*0.0035;
  if(nightCharmActive())c+=0.14;
  c+=0.04; // 成年主角不按年龄另分孕率档
  if(ti<50)c-=0.08;if(ti<35)c-=0.07;
  if(chamberFavor()>=70)c+=0.03;
  return Math.max(0.02,Math.min(0.75,c));
}
const HOSPITAL_TREATMENT={silver:4,gain:6};
const HOSPITAL_CASE={title:'药房错旬簿',reward:6,routes:{
  archive:{label:'查药房原簿',cost:8,proof:'原簿的领用日期无误，是脉案抄本误沿用了上一旬的日期。'},
  witness:{label:'问当值医官',cost:5,proof:'医官核过交班簿，认出抄录时沿用了上一旬的日期，愿在更正条上署名。'}
}};
const HOSPITAL_PREG_PENDING='孕中保养：太医请脉、忌骑射出宫';
function physicianOnDuty(s,id){
  const n=s.npcs?.[id];
  return !!n&&npcKind(id,n,s)==='医'&&!npcStoryExit(s,id,n)&&!suspendedFromCourt(s,id,n)&&
    !courtInPeril(id,s)&&!['告老','告老还乡','病休','停职','停职中','离任'].includes(n.status);
}
function hospitalPhysicians(s=state){
  return Object.keys(s.npcs||{}).filter(id=>physicianOnDuty(s,id));
}
function hospitalPhysician(s,preferred){
  const id=courtNpcKey(s,preferred);
  return id&&physicianOnDuty(s,id)?id:hospitalPhysicians(s)[0]||'当值太医';
}
function physicianLabel(s,id){
  const n=s.npcs?.[id];
  return n?.realName||n?.name||id||'当值太医';
}
function pregnancyDiagnosed(s){return !!s?.pregnancy&&s.pregnancy.confirmed!==false}
function pregnancyDue(s){
  const p=s?.pregnancy;
  const due=p?.confirmTurn??(p?.startTurn==null?s?.turn:Number(p.startTurn)+1);
  return !!p&&!p.confirmed&&Number(s.turn)>=Number(due);
}
function pregnancyRestriction(text,s=state){
  return s.pregnancy?.confirmed===false?'月信未至，待太医请脉再作安排。':text;
}
const HOSPITAL_PREG_ID='hospital-pregnancy-care';
const HOSPITAL_OLD_LOSS='小月调养，查清缘由';
function hospitalCareRow(x){
  return x?.id===HOSPITAL_PREG_ID||pendText(x)===HOSPITAL_PREG_PENDING&&
    !x?.id&&!x?.work&&!x?.note&&!x?.next&&!x?.dialogueTask&&!x?.delivery&&!x?.proxyGift;
}
function hospitalTurn(v){
  return (typeof v==='number'||typeof v==='string'&&v.trim())&&Number.isSafeInteger(+v)&&+v>=0?+v:null;
}
function hospitalState(s=state){
  if(!s.hospital||typeof s.hospital!=='object'||Array.isArray(s.hospital))s.hospital={};
  const h=s.hospital;
  if(!Array.isArray(h.records))h.records=[];
  else if(h.records.some(x=>!x||typeof x!=='object'))h.records=h.records.filter(Boolean).map(x=>
    typeof x==='string'?{title:'旧脉案',text:x}:x).filter(x=>typeof x==='object');
  for(const key of ['examined','treated'])if(h[key]!=null)h[key]=hospitalTurn(h[key]);
  if(h.review&&typeof h.review!=='object')delete h.review;
  if(h.review)h.review.due=hospitalTurn(h.review.due);
  const until=hospitalTurn(s.postpartumUntil);
  if(!h.review?.done&&until>(Number(s.turn)||0)&&h.review?.due==null){
    const loss=s.pending?.some(x=>pendText(x)===HOSPITAL_OLD_LOSS);
    h.review={title:h.review?.title||(loss?'小月复诊':'产后复诊'),due:until-1};
  }
  if(h.review&&h.review.due==null&&!h.review.done)delete h.review;
  if(h.case&&typeof h.case!=='object')delete h.case;
  if(h.case&&h.case.stage!=='clue'){
    h.case.due=hospitalTurn(h.case.due);
    if(h.case.stage==='waiting'&&Object.hasOwn(HOSPITAL_CASE.routes,h.case.route))h.case.stage='checking';
  }
  return h;
}
function syncPregnancyCare(s){
  const h=hospitalState(s),confirmed=pregnancyDiagnosed(s),pending=s.pending||[];
  // 旧档的自动提示交给脉案。玩家另行委办、已在办理的查问保留原单。
  const turn=s.pregnancy?.confirmTurn??s.turn;
  const reminder={id:HOSPITAL_PREG_ID,t:HOSPITAL_PREG_PENDING,touch:turn,createdTurn:turn,staleMiss:0};
  let found=false;
  s.pending=pending.filter(x=>{
    if(h.review?.title==='小月复诊'&&pendText(x)===HOSPITAL_OLD_LOSS&&!x?.id&&!x?.work&&!x?.note&&!x?.next&&!x?.dialogueTask)return false;
    if(!hospitalCareRow(x))return true;
    if(!confirmed||found)return false;
    found=true;return true;
  }).map(x=>hospitalCareRow(x)?reminder:x);
  if(confirmed&&!found)s.pending.push(reminder);
}
function hospitalRecord(title,text,doctor){
  const h=hospitalState();
  h.records.unshift({title,text,doctor,time:fmtTime()});
}
function hospitalReview(title){
  hospitalState().review={title,due:state.postpartumUntil-1};
  syncPregnancyCare(state);
}
function startPregnancy(){ // 有孕之初先不落孕月：须等下一旬太医请脉报喜（confirmPregnancy）
  if(state.pregnancy)return;
  const doctor=hospitalPhysician(state);
  const turn=Number(state.turn)||0;
  state.pregnancy={startTurn:turn,confirmTurn:turn+1,dueTurn:turn+20,month:0,health:'未验',doctor,confirmed:false,envy:[]};
  state.postpartumUntil=0;
}
function pregnancyEnvy(){ // 报喜之后谁生嫉：看派系态度、性情与交情，不是六宫一律黑脸
  const me=state.protagonist||{};
  const out=[];
  const attitudeOf=id=>{const f=(state.factions||[]).find(x=>x&&!x.defunct&&factionHasNpc(state,x,id));return f?String(f.attitude||''):''};
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];
    if(!npcLifeEligible(id,n))continue;
    if(me.name&&id===me.name)continue;
    const rel=layoutRelation(state,id);
    const v=rel.r==null?50:rel.value;
    let sc=0;
    const att=attitudeOf(id),tr=normalizePersona((n.profile&&n.profile.traits)||[]).join(' ');
    if(/敌对/.test(att))sc+=3;else if(/压制/.test(att))sc+=2;else if(/盟友|拉拢/.test(att))sc-=2.4;
    if(/骄矜|好胜|多疑|执拗|孤傲|清傲/.test(tr))sc+=1.6;
    if(/温厚|淡泊|柔婉|大气|怯懦/.test(tr))sc-=1.4;
    if(v<=20)sc+=1.6;else if(v>=70)sc-=1.6;
    if((state.heirs||[]).some(h=>h&&(h.mother===id||h.raisedBy===id)))sc-=0.6; // 自己已有子女：没那么急
    sc+=dice()*1.2;
    if(sc>=2){
      const change=relAdjust(rel.key,-(3+Math.floor(dice()*4)));
      const after=layoutRelation(state,id).value;
      layoutIncidentalLoss(state,id,rel.value,after);
      out.push({who:id,drop:Math.max(0,rel.value-after),label:change.label});
      if(out.length===4)break;
    }
  }
  return out;
}
function confirmPregnancy(){ // 太医把脉报喜：落孕月与胎象、记档，六宫自此各有心思
  const p=state.pregnancy;
  if(!pregnancyDue(state))return null;
  const ti=playerConstitution(state.protagonist);
  p.doctor=hospitalPhysician(state,p.doctor);
  const doctor=physicianLabel(state,p.doctor);
  p.confirmed=true;p.month=1;p.health=(p.health==='不稳')?'不稳':(ti<45?'偏弱':'平稳');
  p.confirmTurn=Number.isFinite(Number(p.confirmTurn))?Number(p.confirmTurn):(Number(state.turn)||0);
  const envy=pregnancyEnvy();
  p.envy=envy.map(x=>x.who);
  chronicleAdd(`太医请脉，诊出喜脉：孕一月，胎象${p.health}（${doctor}请脉）。`);
  syncPregnancyCare(state);
  hospitalRecord('喜脉',`孕一月，胎象${p.health}。忌骑射、习舞和远行。`,doctor);
  if(Array.isArray(state.factions))for(const f of state.factions)recalcFactionAttitude(f); // 有孕是六宫大事：态度按新局势校正
  return {month:1,health:p.health,doctor,envy};
}
function losePregnancy(report){
  const p=state.pregnancy;if(!p)return;
  const at=state.protagonist.attributes||(state.protagonist.attributes={});
  at['体质']=clamp01_100(playerConstitution(state.protagonist)-3);
  syncPregRate(at);
  const month=Math.min(10,Number(p.month)||1);
  state.pregnancy=null;
  state.postpartumUntil=(state.turn||0)+3;
  hospitalReview('小月复诊');
  const text=`${fmtTime()}，孕${month}月小产，太医令静养。`;
  state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];
  state.chronicle.push({time:fmtTime(),text});
  hospitalRecord('小月',text,physicianLabel(state,hospitalPhysician(state,p.doctor)));
  report.loss={month,text};
}
function advancePregnancy(report){
  const p=state.pregnancy;if(!p)return;
  const turn=Number(state.turn)||0;
  if(p.reviewedTurn===turn)return;
  if(!p.confirmed){ // 未验：只报“身子有些不对”，孕月与胎象等太医请脉
    p.month=0;if(p.health!=='不稳')p.health='未验';
    if(pregnancyDue(state))confirmPregnancy(); // 旬首漏弹时兜底（读旧档、异常中断）
    else return;
  }
  const month=Math.min(10,Math.max(1,Math.floor(paceElapsedSince(state,Number(p.confirmTurn??p.startTurn??turn))/2)+1));
  p.month=month;
  if(pregnancyTimeLeft(state,p)===0){birthChild(report);return}
  p.reviewedTurn=turn;
  const ti=playerConstitution(state.protagonist);
  let risk=0;
  if(ti<30)risk=0.18;else if(ti<40)risk=0.06;else if(ti<50)risk=0.02;
  if(p.health==='不稳')risk+=0.06; // 被人动过手脚、胎象转不稳：再跌一档就容易保不住
  if(dice()<risk){losePregnancy(report);return}
  const base=ti<45?'偏弱':month>=7?'沉重':'平稳';
  p.health=(turn<Number(p.hurtUntil||0))?'不稳':base; // 被人动过手脚的胎象要养两旬才稳
  report.pregnancy={month,health:p.health};
}
function heirNameParts(person,royal=''){
  const name=String(person?.name||'').trim();
  const given=person?.given||person?.givenName;
  if(given&&name.endsWith(given)&&name.length>given.length)return {surname:name.slice(0,-given.length),given};
  const known=[...WORLD_LIB.dynasties.map(d=>d.surname),
    ...'闻人 欧阳 司马 诸葛 上官 夏侯 司徒 司空 东方 南宫 端木 皇甫 宇文 长孙 独孤 公孙 令狐 尉迟 轩辕 司寇 百里 钟离 拓跋 申屠 澹台 西门 赫连 完颜'.split(' ')];
  const surname=[person?.surname,...known.filter(x=>x?.length>1),royal,...WORLD_LIB.surnames]
    .find(x=>x&&name.startsWith(x)&&name.length>x.length)||(name.length>1?Array.from(name)[0]:'');
  return {surname,given:name.slice(surname.length)};
}
function heirSurname(s=state){
  return s.world?.surname||heirNameParts(s.world?.emperor).surname||'李';
}
function chooseHeirGiven(surname,parent,heirs,used,random=true){
  const taken=new Set([heirNameParts(parent).given]);
  for(const child of heirs)if(child){
    taken.add(heirNameParts(child,surname).given);
    used.add(child.name);
    if(child.previousName)used.add(child.previousName);
  }
  const free=g=>g&&!taken.has(g)&&!used.has(surname+g)&&surname+g!==parent?.name;
  const pool=WORLD_LIB.heirGiven.filter(free);
  if(pool.length)return random?wlPick(pool):pool[0];
  // 常用名取尽时按固定顺序组合，档里每多占一个名字，至多再试一个。
  const glyphs='景安怀宁清和嘉言知远明昭云舒望月';
  for(let i=0;;i++){
    let n=i,g='';
    do{g=glyphs[n%glyphs.length]+g;n=Math.floor(n/glyphs.length)}while(n);
    if(free('承'+g))return '承'+g;
  }
}
const HEIR_NAME_MAPS=['npcs','relationships','avatarMap','npcMeets','npcTastes'];
function newHeirName(surname=heirSurname(),random=true){
  const used=new Set(HEIR_NAME_MAPS.flatMap(k=>Object.keys(state[k]||{})));
  for(const npc of Object.values(state.npcs||{}))if(npc?.realName)used.add(npc.realName);
  return surname+chooseHeirGiven(surname,state.protagonist,state.heirs||[],used,random);
}
function heirAgeOf(h,turn,s=typeof state==='undefined'?null:state){
  const bt=Number(h&&h.birthTurn);
  if(h?.birthTurn!=null&&h.birthTurn!==''&&Number.isFinite(bt)){
    const current=turn??s?.turn??0;
    const elapsed=s?.time&&(s.paceTrail?.length)?paceSerialAtTurn(s,current)-paceSerialAtTurn(s,bt):current-bt;
    return Math.max(0,Math.floor(elapsed/24));
  }
  return Math.max(0,Number(h&&h.age)||0);
}
function heirDialogueAge(s,who){
  const w=String(who||'').trim();
  if(!w)return null;
  const npc=s?.npcs?.[w]||Object.values(s?.npcs||{}).find(n=>n&&(n.name===w||n.realName===w));
  const heir=(s?.heirs||[]).find(h=>h&&(h.name===w||(npc?.name&&h.name===npc.name)));
  if(heir&&(heir.birthTurn!=null||heir.age!=null))return heirAgeOf(heir,s.turn||0,s);
  if(!heir&&!/皇嗣|皇子|皇女/.test(String(npc?.rank||'')))return null;
  return npc?.age!=null&&npc.age!==''&&Number.isFinite(Number(npc.age))?Math.max(0,Number(npc.age)):null;
}
function refreshHeirAges(s){
  s=s||state;if(!s||!Array.isArray(s.heirs))return;
  for(const h of s.heirs){
    if(!h)continue;
    h.age=heirAgeOf(h,s.turn,s);
    if(typeof h.traits==='string')h.traits=[h.traits];
    const t=HEIR_TEACHERS[h.teacher?.kind];
    if(t?.subject&&(!h.teacher.name||!h.teacher.subject||!h.teacher.label)){
      h.teacher={name:t.name,subject:t.subject,label:t.label,...h.teacher};
    }
    const npc=s.npcs?.[h.name];
    const cat=heirAvatarCat(h);
    if(npc){
      npc.age=h.age;
      npc.avatarCat=cat;
      if(!avatarIsAcceptable(avatarIdOf(npc.avatar),cat,npcTraits(npc),h.age)){
        npc.avatar=giveAvatar(s,h.name,npc.rank,npcTraits(npc),h.age,cat);
      }
      if(s.avatarMap)delete s.avatarMap[h.name];
    }else if(s.avatarMap?.[h.name]&&!avatarIsAcceptable(avatarIdOf(s.avatarMap[h.name]),cat,h.traits,h.age)){
      s.avatarMap[h.name]=giveAvatar(s,h.name,'皇嗣',h.traits,h.age,cat);
    }
  }
}
function heirSummary(s){
  s=s||state;const list=Array.isArray(s.heirs)?s.heirs.filter(h=>h?.name&&!heirExit(s,h)):[];
  return list.length?list.map(h=>`${h.gender}${h.name}（${h.age}岁，生母${h.mother}）`).join('；'):'暂无皇嗣';
}
const HEIR_ACTIONS=[
  {k:'study',label:'启蒙读书',cap:'学识',min:3},
  {k:'rites',label:'习礼',cap:'礼仪',min:4},
  {k:'body',label:'健体',cap:'体魄',min:5},
  {k:'bond',label:'陪伴',cap:'依赖',min:0}
];
const HEIR_TEACHERS={
  scholar:{name:'老翰林',subject:'study',silver:30,label:'启蒙读书'},
  matron:{name:'教引嬷嬷',subject:'rites',silver:25,label:'习礼'},
  coach:{name:'内廷教习',subject:'body',silver:40,label:'健体'}
};
function heirExit(s,h){
  return h?.name&&(npcStoryExit(s,h.name,h)||npcStoryExit(s,h.name))||'';
}
function heirMine(s){ // 主控能教养的：亲生或抚养
  const st=s||state,name=st&&st.protagonist&&st.protagonist.name;
  if(!name||!Array.isArray(st.heirs))return [];
  return st.heirs.filter(h=>h?.name&&(h.mother===name||h.raisedBy===name)&&!heirExit(st,h));
}
function heirCanLearn(h){
  return !!h&&heirMine(state).includes(h);
}
function legacyHeirVisitOrder(s){
  const target=s?.mainLine?.fanScroll?.facts?.noPrivateVisit;
  if(!target||typeof target!=='string')return;
  const heirs=(s.heirs||[]).filter(h=>h&&typeof h==='object');
  const ids=heirs.filter(h=>h.id===target);
  const matches=ids.length?ids:heirs.filter(h=>h.name===target||h.previousName===target);
  return matches.length===1?matches[0]:undefined;
}
function heirVisitRestricted(s,h){
  if(!h)return false;
  if(Object.hasOwn(h,'noPrivateVisit'))return h.noPrivateVisit===true;
  return !s.heirOrdersMigrated&&legacyHeirVisitOrder(s)===h;
}
function heirPersonalVisitBlock(h,s=state){
  if(cityTripActive(s))return '你还在宫外，暂不能相见';
  if(h?.raisedBy&&h.raisedBy!==s.protagonist.name)return '孩子由别宫抚养，暂不能单独相见';
  return heirVisitRestricted(s,h)?'御前有令，暂不能单独相见':'';
}
function heirLessonStatus(h,act){
  if(!act||!heirCanLearn(h))return {why:'眼下不能教养这位孩子'};
  const before=Math.max(0,Number(h[act.cap])||0),cost=act.k==='bond'?10:focusEnergyCost('子女教育');
  const young=heirAgeOf(h,state.turn)<act.min,capped=before>=100;
  const why=heirPersonalVisitBlock(h)||(young?act.label+'须 '+act.min+' 岁以后再教':capped?h.name+'的'+act.cap+'已至顶':
    !(Number(state.energy)>=cost)?'精力不足：'+act.label+'要耗 '+cost+' 精力':'');
  return {before,cost,young,capped,why};
}
function heirRecord(h,text){
  const g=h.growth??={};
  (g.notes??=[]).push({turn:state.turn,text});
  g.notes=g.notes.slice(-8);
}
function heirGain(h,kind){
  const at=(state.protagonist&&state.protagonist.attributes)||{};
  const tr=(Array.isArray(h.traits)?h.traits:[]).join(' ');
  let g=1+(dice()<0.4?1:0);
  if(kind==='study'&&(Number(at['才华'])||50)>=70)g++;
  if(kind==='rites'&&(Number(at['才华'])||50)>=70)g++;
  if(kind==='body'&&(Number(at['体质'])||50)>=70)g++;
  if(kind==='study'&&/早慧|爱读书/.test(tr))g++;
  if(kind==='rites'&&/懂事|嘴甜/.test(tr))g++;
  if(kind==='body'&&/好动/.test(tr))g++;
  if(kind==='body'&&/体弱/.test(tr))g=Math.max(1,g-1);
  if(h.teacher&&h.teacher.subject===kind)g++;
  if(heirAgeOf(h,state.turn)<3&&kind!=='bond')g=Math.min(g,1); // 太小的孩子只认习惯与陪伴
  return Math.max(1,Math.min(4,g));
}
const heirRiteTitle=h=>`皇嗣${h.name}洗三与满月礼`;
function heirRiteSchedule(s,h){
  const a=h?.rites;
  if(!a||a.cancelled||a.monthDone||!Number.isInteger(h.birthTurn)||!s.time)return;
  // 旧档曾被误关后另行排期的礼仪保留原定回合，不把补办强行提前。
  if(!Number.isInteger(a.monthSerial)){
    if(a.monthDue!==h.birthTurn+2||a.washDue!==h.birthTurn+1)return;
    a.monthSerial=paceSerialAtTurn(s,h.birthTurn)+2;
  }
  a.monthDue=Math.max(a.washDue,(s.turn||0)+paceTurnsUntil(s,a.monthSerial));
}
function syncHeirRitesRow(s,h){
  heirRiteSchedule(s,h);
  const a=h.rites,id='heir-rites:'+h.id;
  s.pending=s.pending||[];
  const row=s.pending.find(x=>x.id===id);
  const closed=a.cancelled||(a.washDone&&a.monthDone);
  if(row)s.pending=s.pending.filter(x=>x.id!==id||!closed&&x===row);
  if(closed)return;
  const wash=!a.washDone, next=wash?'洗三礼':'满月礼', due=wash?a.washDue:a.monthDue;
  const work={
    note:(a.washDone?'洗三礼已行。':'洗三礼：'+turnDateLabel(a.washDue,s)+'。')+
      (a.monthDone?'满月礼已行。':'满月礼：'+turnDateLabel(a.monthDue,s)+'。'),
    next:(turnDateLabel(due,s)||'到时')+'由宫中按例行'+next+'，无需另行催办。',
    due
  };
  if(row){row.t=heirRiteTitle(h);row.work=work;}
  else s.pending.push({id,t:heirRiteTitle(h),createdTurn:h.birthTurn,touch:s.turn||0,work});
}
function planHeirRites(s,h,existing={}){
  if(!h?.id||!Number.isInteger(h.birthTurn)||h.rites)return;
  // 出生后首个可玩节点记洗三，满月取实际日期。整月快进时两礼可在同一旬首分别记载。
  const now=Number(s.turn)||0;
  const washDue=existing.wash&&!existing.washDone?Math.max(h.birthTurn+1,now+1):h.birthTurn+1;
  const monthDue=existing.month&&!existing.monthDone?Math.max(h.birthTurn+2,(existing.washDone?now: Math.max(now,washDue))+1):h.birthTurn+2;
  h.rites={washDue,monthDue,washDone:!!existing.washDone,monthDone:!!existing.monthDone};
  if(Number.isSafeInteger(existing.scheduled)&&existing.scheduled>h.birthTurn){
    if(!h.rites.washDone){
      h.rites.washDue=existing.scheduled;
      h.rites.monthDue=Math.max(existing.scheduled,h.birthTurn+2);
    }else if(!h.rites.monthDone)h.rites.monthDue=existing.scheduled;
  }
  syncHeirRitesRow(s,h);
}
function birthChild(report){
  if(report.birth)return;
  const p=state.protagonist||{};
  const gender=dice()<0.5?'皇子':'皇女';
  const name=newHeirName();
  const pool=(typeof WORLD_LIB!=='undefined'&&Array.isArray(WORLD_LIB.heirTraits))?WORLD_LIB.heirTraits:['懂事'];
  const trait=pool[Math.floor(dice()*pool.length)];
  const ti=playerConstitution(p);
  const weak=ti<35;
  const heir={id:'h-'+(state.turn||0)+'-'+Math.floor(dice()*900+100),name,...heirNameParts({name},heirSurname()),gender,age:0,birthTurn:state.turn,
    mother:p.name,raisedBy:p.name,traits:[trait],health:weak?'偏弱':'康健',teacher:null,
    学识:Math.floor(dice()*8),礼仪:Math.floor(dice()*8),
    体魄:weak?Math.floor(dice()*6):10+Math.floor(dice()*8),依赖:0};
  state.heirs=Array.isArray(state.heirs)?state.heirs:[];
  state.heirs.push(heir);
  if(typeof Achievements!=='undefined')Achievements.record(state,'birth',heir);
  state.world=state.world||{};
  refreshHeirAges(state);
  state.world.heirs=heirSummary(state);
  const cat=heirAvatarCat(heir);
  const npc={known:true,metAt:fmtTime(),name,rank:'皇嗣',faction:'',realName:'',age:0,
    profile:{traits:[trait],biography:[{time:fmtTime(),text:`${fmtTime()}生于${(state.world&&state.world.residence)||state.location||'宫中'}，生母${p.name}`,src:'亲见'}],impressions:{},recent:[],depth:'初识'},
    hidden:{生母:p.name,性情:[trait],对主控:'依赖'},avatarCat:cat};
  npc.avatar=giveAvatar(state,name,'皇嗣',[trait],0,cat);
  state.npcs[name]=npc;
  state.relationships[name]={type:'亲子',value:0};
  if(p.attributes){p.attributes['体质']=clamp01_100(ti-(weak?5:2));syncPregRate(p.attributes)}
  if(activeEmperor(state)){
    relAdjust(chamberFavorKey(),2+Math.floor(dice()*3));
    state.emperor=state.emperor||{};
    state.emperor.memories=Array.isArray(state.emperor.memories)?state.emperor.memories:[];
    state.emperor.memories.push({xun:fmtTime(),text:`${p.name}诞下${gender}${name}`,type:'共历',open:false});
    trimEmperorMemories(state.emperor);
  }
  state.pregnancy=null;
  state.postpartumUntil=(state.turn||0)+3;
  hospitalReview('产后复诊');
  addCourtMerit(state,'诞育'+gender);
  state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];
  state.chronicle.push({time:fmtTime(),text:`诞下${gender}${name}，生母${p.name}。`});
  planHeirRites(state,heir);
  report.birth={name,gender,health:heir.health,weak,trait};
}
const CHAMBER_ACTS=Object.freeze({hand:'牵手',hug:'拥抱',kiss:'亲吻',share:'共寝'});
function chamberCurrent(s=state){
  const b=s?.bedchamber,n=b?.active;
  return n?.v===1&&n.turn===s.turn&&n.kind==='me'&&n.who===s.protagonist?.name&&n.emperor===s.world?.emperor?.name&&
    b.last?.turn===s.turn&&b.last.who===n.who?n:null;
}
function chamberPlaceValid(n,s=state){
  return typeof n?.visit==='boolean'&&typeof n.where==='string'&&!!n.where.trim()&&
    n.where===(n.visit?s.world?.residence||'你的住处':'养心殿');
}
function chamberAvailable(n,s=state){
  const pick=chamberIntelCurrent(s)?.settled?.pick;
  return !!n&&n===chamberCurrent(s)&&chamberPlaceValid(n,s)&&s.bedchamber.last.kind==='summoned'&&(!pick||pick.kind==='me')&&
    !s.bedchamber.log.some(r=>r?.turn===n.turn)&&
    ['summons','together'].includes(n.phase)&&nightSummonAllowed(s)&&!s.emperor?.absence?.reason;
}
function chamberChoices(n,s=state,initiative=false){
  if(!chamberAvailable(n,s))return [];
  // 生疏时给彼此熟悉的余地。帝已叫停，等他自己重新开口，不能靠反复点选催促。
  if(!initiative&&['emperor','both'].includes(n.distance))return [];
  const familiar=mlIntimacy(s)>=30||s.bedchamber.log.some(r=>r?.kind==='me')||
    n.events.some(v=>v.result==='mutual');
  return Object.keys(CHAMBER_ACTS).filter(k=>k!=='kiss'||familiar);
}
function chamberOffer(n,s=state){
  const o=n?.offer;
  if(!o||n.phase!=='together'||o.step!==n.step||n.distance||n.events.some(e=>e.step===o.step)||
    !chamberChoices(n,s).includes(o.action))return null;
  return (o.player==='request'&&o.emperor==='accept'||o.player==='none'&&o.emperor==='invite')?o:null;
}
function chamberEvent(n,action,result,by){
  n.events.push({step:n.step,action,result,by});
  if(result!=='mutual'&&n.distance!==by)n.distance=n.distance?'both':by;
}
function chamberReact(n,r){
  // 只记已演出的意向。连玩家的自由输入被理解为同意时，也要等本人按下本次确认。
  n.step++;
  n.mood=r.mood;
  delete n.offer;
  const {action,player,emperor}=r;
  const stops=['decline','hesitate','withdraw'];
  if(player==='request')n.distance=n.distance==='both'?'emperor':n.distance==='player'?'':n.distance;
  if(stops.includes(player)||stops.includes(emperor)){
    if(stops.includes(player))chamberEvent(n,action,player,'player');
    if(stops.includes(emperor))chamberEvent(n,action,emperor,'emperor');
  }else if(emperor==='invite'||emperor==='accept'){
    n.distance='';
    n.offer={action,player,emperor,step:n.step,manner:r.manner};
  }
  n.actions=chamberChoices(n);
}
function chamberPause(n,result){
  if(!chamberAvailable(n)||n.phase!=='together'||!['decline','hesitate','withdraw'].includes(result))return false;
  const last=n.events.at(-1);
  const action=chamberOffer(n)?.action||(result==='withdraw'&&last?.result==='mutual'?last.action:null);
  if(!action)return false;
  n.step++;
  chamberEvent(n,action,result,'player');
  delete n.offer;
  n.actions=chamberChoices(n);
  return true;
}
function chamberAcceptTouch(n,action,step){
  const o=chamberOffer(n);
  if(!o||o.step!==step||o.action!==action||action==='share')return false;
  n.step++;
  chamberEvent(n,action,'mutual','both');
  delete n.offer;
  n.actions=chamberChoices(n);
  return true;
}
function chamberRest(n,outcome,step){
  if(!chamberAvailable(n)||n.step!==step)return false;
  const declined=outcome==='declined',shared=outcome==='shared';
  if(!['declined','shared','separate'].includes(outcome)||n.phase!==(declined?'summons':'together'))return false;
  if(shared&&chamberOffer(n)?.action!=='share')return false;
  n.step++;
  n.phase=declined?'morning':'rest';
  n.outcome=outcome;
  delete n.offer;
  n.actions=[];
  if(shared)chamberEvent(n,'share','mutual','both');
  const rec={time:n.time,turn:n.turn,who:n.who,intent:n.intent,paid:n.paid,
    kind:shared?'me':declined?'declined':'company',favor:0};
  rec.note=nightRecordText(rec);
  if(!declined){
    noteImperialContact(state);
    const touches=[...new Set(n.events.filter(v=>v.result==='mutual'&&v.action!=='share').map(v=>CHAMBER_ACTS[v.action]))];
    const detail=touches.length?'，相互应允后有过'+touches.join('、'):'';
    const last=n.events.at(-1);
    const pause=last&&last.result!=='mutual'?
      (last.by==='player'?'你':'帝')+({decline:'婉拒了这次邀约',hesitate:'想再等一等',withdraw:'示意先停下'})[last.result]+'，彼此没有勉强。':'';
    const fact='你与帝在'+n.where+'夜话'+detail+'。'+pause+(shared?'你们相约共寝。':'你们各自安寝。');
    applyEmperorPatch('memories',{text:fact,type:'共历',open:false});
  }
  if(shared){
    const before=mlFavor(state),snapshot=relSnapshotNum(),key=chamberFavorKey();
    const cap=heqinFavorCap(state);
    relSetNum(key,Math.min(cap,before+paceDelta(2+(dice()<0.35?1:0))));
    longBuffAfterGains(snapshot);
    relSetNum(key,Math.min(cap,mlFavor(state)));
    rec.favor=mlFavor(state)-before;
    rankBreakRoll('侍寝那夜他心情极好');
    if(!state.pregnancy&&dice()<conceptionChance())startPregnancy();
  }
  chamberRecord(rec);
  return true;
}
function chamberBond(n,bond){
  const changes={same:0,understanding:1,repair:2,dispute:-1};
  if(!n||n!==chamberCurrent()||n.phase!=='morning'||n.bond||!bond||typeof bond.kind!=='string'||
    !Object.hasOwn(changes,bond.kind)||typeof bond.player!=='string'||typeof bond.emperor!=='string')return;
  const witnessed=n.lines.some((l,i)=>{
    const reply=n.lines[i+1];
    return l.who==='me'&&l.talk===true&&l.text===bond.player&&reply?.who==='npc'&&
      reply.evidence?.some(x=>x.type==='say'&&x.text===bond.emperor);
  });
  if(!witnessed)return;
  const old=state.emperor.memories?.find(m=>m.open&&m.text===bond.issue);
  if(bond.kind==='repair'&&(!old||!['误会','分歧'].includes(old.type)))return;
  if(old&&(bond.kind==='repair'||old.type==='约定'&&bond.fulfilled===true)){
    applyEmperorPatch('memories',{...old,open:false});
  }
  n.bond=bond.kind;
  // 不接收模型另编的共同经历。只摘双方确实说过的原话，不把长句截成另一个意思。
  const text='你说「'+bond.player+'」，帝答「'+bond.emperor+'」。';
  const type=bond.kind==='repair'?'和解':bond.kind==='dispute'?'分歧':'共历';
  applyEmperorPatch('memories',{text:text.length<=90?text:'夜话时帝说「'+bond.emperor+'」。',type,open:type==='分歧'});
  if(changes[bond.kind])applyEmperorPatch('intimacy',mlIntimacy(state)+changes[bond.kind]);
}
function chamberMorningText(n){
  const last=n.events.at(-1);
  if(n.outcome==='shared')return mlIntimacy(state)>=50?
    '天蒙蒙亮，帝醒了，却没急着起身。见你也醒着，他把被角往你肩上掖了掖。':
    '晨光透过帐子。帝先起了身，见你醒来，伸手替你挑起帐帘。';
  if(last&&last.result!=='mutual')return '清早，你们在外间碰面。帝没有重提昨夜停下的事，只把一盏热茶推到你手边。';
  if(last?.action==='hand')return '清晨再见，你们隔案而坐。帝垂眼看了看昨夜与你相握的那只手，嘴角微微一弯。';
  if(last)return '天亮后你走进外间，帝放下茶盏，朝你笑了一下。昨夜的亲近，他没有拿到人前说。';
  return '你一早出了寝间，帝已在外间束好冠带。他朝窗外望了一眼，提醒你晨间风凉。';
}
function resolveNight(prevTurn){
  const b=state.bedchamber??={log:[],last:null,seq:0};
  if(chamberCurrent())return b.active;
  if(b.last?.turn===state.turn)return b.report?.turn===state.turn?b.report:b.last;
  delete b.active;
  const report=b.report={turn:state.turn,time:fmtTime(),kind:'alone',who:'',rank:'',intent:'wait'};
  const buffBefore=relSnapshotNum(); // 承宠与召幸带来的好感上涨，同样吃命途长赐
  if(!Array.isArray(state.bedchamber.log))state.bedchamber.log=[];
  revivePregnancy(); // 旧档/读档后孕月对齐
  if(state.pregnancy)advancePregnancy(report);
  refreshHeirAges(state);
  const intent=(state.xunIntent&&state.xunIntent.turn===prevTurn)?state.xunIntent:{mode:'wait'};
  report.intent=intent.mode;
  const e=state.emperor||(state.emperor={});
  if(e.absence?.reason||!activeEmperor(state)){
    if(state.nightForce!=null)delete state.nightForce; // 帝不进后宫：承恩香也白点
    report.kind='none';report.reason=String(e.absence?.reason||'今夜不进后宫').slice(0,60);
    const p=chamberIntelCurrent();if(p?.status==='attempted')report.intercept={who:dispName(p.target),success:false,interrupted:true,bondLoss:p.bondLoss};
    chamberRecord({turn:state.turn,time:fmtTime(),kind:'none',who:'',note:'帝未召人：'+report.reason,intent:intent.mode,paid:!!intent.paid});
    state.xunIntent=null;
    return report;
  }
  const forced=(state.nightForce!=null&&Number(state.nightForce)===Number(state.turn)&&nightSummonAllowed()); // 承恩香只影响传召
  if(state.nightForce!=null)delete state.nightForce;
  const pick=chamberIntelPick(intent,forced,report);
  if(pick.kind==='me'&&nightSummonAllowed()){
    // 传召只确定人、地点和缘由。夜账、破格、孕育要等玩家亲自作出决定。
    const visit=dice()>=0.5;
    const where=visit?(state.world?.residence||'你的住处'):'养心殿';
    const source=forced?'incense':report.intercept?.success?'intercept':intent.mode==='strive'?'strive':'summon';
    const who=state.protagonist.name;
    b.last={turn:state.turn,time:report.time,kind:'summoned',who,note:'帝传夜召，尚未安置'};
    b.active={...report,v:1,kind:'me',who,emperor:state.world.emperor.name,where,visit,source,paid:!!intent.paid,
      phase:'summons',step:0,actions:[],events:[],lines:[],ledger:[]};
    state.xunIntent=null;
    delete b.report;
    return b.active;
  }else if(pick.kind==='npc'&&nightNpcEligible(pick.id)){
    const id=pick.id,n=state.npcs[id]||{};
    report.kind='npc';report.who=dispName(id);report.rank=courtLabel(n.rank,id)||'';
    npcLifeConceive(id);
    unlockNpc(id,'听说');
    report.gossip=nightGossip(id,n);
    chamberRecord({turn:state.turn,time:fmtTime(),kind:'npc',who:id,rank:courtLabel(n.rank,id)||'',note:`帝召${dispName(id)}侍寝`,intent:intent.mode,paid:!!intent.paid});
  }else{
    report.kind='alone';
    chamberRecord({turn:state.turn,time:fmtTime(),kind:'alone',who:'',note:'帝未召人',intent:intent.mode,paid:!!intent.paid});
  }
  if(intent.mode==='avoid'&&report.kind!=='me'){
    const rel=state.relationships[chamberFavorKey()];
    if(rel&&typeof rel==='object'&&(Number(rel.value)||0)>=40){
      rel.value=Math.max(Math.min(0,Number(rel.value)||0),(Number(rel.value)||0)-paceDelta(1));report.avoided=true;
    }
  }
  state.xunIntent=null;
  longBuffAfterGains(buffBefore);
  return report;
}
function revivePregnancy(s){ // 读档/旧档：补孕月与产期；字段残缺则按月份推算
  const st=s||state;
  const p=st.pregnancy;
  if(!p||typeof p!=='object'||Array.isArray(p)){st.pregnancy=null;return}
  const validTurn=v=>v!=null&&v!==''&&Number.isSafeInteger(Number(v));
  const now=Number(st.turn)||0;
  if(typeof p.confirmed!=='boolean')p.confirmed=p.confirmed==='true'||p.confirmed===1||Number(p.month)>=1;
  // 先用档内日期。仅有孕月的老档按历法回推，不能读一次就从第一个月重新开始。
  if(validTurn(p.startTurn))p.startTurn=Number(p.startTurn);
  else if(validTurn(p.confirmTurn))p.startTurn=Number(p.confirmTurn)-1;
  else if(validTurn(p.dueTurn))p.startTurn=Number(p.dueTurn)-20;
  else{
    let at=now;
    const elapsed=Math.max(0,Math.min(9,(Number(p.month)||1)-1))*2;
    if(p.confirmed)while(at>now-20&&paceElapsedSince(st,at)<elapsed)at--;
    p.startTurn=p.confirmed?at-1:now;
  }
  p.dueTurn=validTurn(p.dueTurn)?Number(p.dueTurn):p.startTurn+20;
  p.confirmTurn=validTurn(p.confirmTurn)?Number(p.confirmTurn):p.startTurn+1;
  if(p.confirmed){
    const m=Math.min(10,Math.max(1,Math.floor(paceElapsedSince(st,p.confirmTurn)/2)+1));
    p.month=Math.max(m,Math.min(10,Number(p.month)||1));
  }else p.month=0;
  p.health=String(p.health||(p.confirmed?'平稳':'未验'));
  if(!Array.isArray(p.envy))p.envy=[];
}
function presenceFear(v){
  v=Number(v);
  if(!Number.isFinite(v))return {label:'未知',short:'',cue:''};
  if(v>=85)return {label:'敬畏',short:'敬畏而疏远',cue:'连高位者也要掂量，下人不敢多话；但易被孤立、被表面恭敬地架空。'};
  if(v>=70)return {label:'慎言',short:'不敢当面冒犯',cue:'不敢当面冒犯，回话斟酌、背后更周密；相熟信任者不受影响。'};
  if(v>=50)return {label:'有分寸',short:'不熟者留三分',cue:'不熟者留三分、先观色再表态；敌对者不当面轻慢，背后仍会试探。'};
  if(v>=30)return {label:'寻常',short:'按交情待你',cue:'多按位份与交情说话。'};
  return {label:'无威',short:'易被轻慢',cue:'易被轻慢、试探、推诿；下人回话随意，敌对者敢当面试你。'};
}
const MONTHS=['','正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
const MONTHLY_RANK_ALLOWANCE=[
  ['正一品',/皇后/,125,48],['从一品',/皇贵妃/,105,43],['正二品',/贵妃/,90,39],
  ['从二品',/贤妃|良妃|淑妃|德妃/,76,35],['正三品',/妃/,65,32],
  ['从三品',/昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛/,56,29],
  ['正四品',/贵嫔/,48,26],['从四品',/嫔/,42,24],['正五品',/贵人/,36,22],['从五品',/才人/,32,20],
  ['正六品',/美人/,28,18],['从六品',/宝林/,25,16],['正七品',/常在/,22,14],['从七品',/答应/,20,12],
  ['正八品',/选侍/,18,11],['从八品',/更衣/,16,10],['正九品',/采女/,14,8],['从九品',/官女子/,12,6]
];
function monthlyRankAllowance(rank){
  if(rank===TOP_PEER)return MONTHLY_RANK_ALLOWANCE[1]; // 非中宫沿用从一品份例
  const text=String(rank||'');
  const grade=text.match(/[正从][一二三四五六七八九]品/)?.[0];
  const normalized=text.replace(/^(?:[正从][一二三四五六七八九]品)\s*/,'');
  return MONTHLY_RANK_ALLOWANCE.find(row=>row[0]===grade)
    ||MONTHLY_RANK_ALLOWANCE.find(row=>row[1].test(normalized))
    ||MONTHLY_RANK_ALLOWANCE.find(row=>row[0]==='从七品');
}
function monthlySalaryFor(rank){return monthlyRankAllowance(rank)[2]}
function allowanceMaterialBudgetFor(rank){return monthlyRankAllowance(rank)[3]}
function allowanceMonthKey(){const t=(state&&state.time)||{};return `${Number(t.year)||0}-${Number(t.month)||0}`}
function allowanceDue(){ // 本月还没领
  if(!state||!state.protagonist)return false;
  return !(state.allowance&&state.allowance.month===allowanceMonthKey());
}
function allowanceShortfallChance(fear){
  return (14-0.12*clamp01_100(Number(fear)||0))/100;
}
function rollAllowanceShortfall(mats){
  const previous=state.allowance?.shortfall;
  const now=xunSerial(state.time),month=Math.floor(now/2);
  if(!mats.length||previous?.status==='pending'||(previous&&month-previous.issuedMonth<3)||officeSupplyCases().length)return null;
  if(dice()>=allowanceShortfallChance(mlAttr(state,'忌惮')))return null;
  const line=mats.reduce((most,row)=>row.count>most.count?row:most);
  const expected=line.count;
  line.count--;
  return {month:allowanceMonthKey(),issuedMonth:month,name:line.name,expected,due:now+2,status:'pending'};
}
function expireAllowanceShortfall(){
  const short=state.allowance?.shortfall;
  if(short?.status!=='pending'||xunSerial(state.time)<=short.due)return false;
  short.status='expired';
  chronicleAdd(`份例少发的${short.name}一份逾期未核对，已作废。`);
  return true;
}
function officeSupplyCases(){
  const now=xunSerial(state.time);
  return (state.schemes||[]).filter(sc=>sc?.supply&&!sc.done&&sc.clueAt<=now);
}
function allowanceMatUnit(name){ // 一份料的折价：与手作面板同口径
  const meta=CRAFT_MATERIALS[name];if(!meta)return 2;
  const tier=Math.max(1,Math.min(4,Math.round(Number(meta.tier)||1)));
  return CRAFT_MAT_VALUE[tier]||2;
}
function rollAllowanceMaterials(budget){ // 随机手作料，总值贴近该位份的手作料配额
  const mixed=wlShuffle(CRAFT_RESTOCK_POOL.slice());
  const reserve=['绣','香','药'].map(kind=>mixed.find(name=>CRAFT_MATERIALS[name]?.kind===kind&&CRAFT_MATERIALS[name].tier===1)).filter(Boolean);
  let left=Math.max(10,Math.round(Number(budget)||0));
  // Put at least one of each usable craft in the bundle; richer ranks draw a few extra kinds.
  const limit=left>=45?9:left>=20?8:6;
  const pool=[...reserve,...mixed.filter(name=>!reserve.includes(name)&&CRAFT_MATERIALS[name]?.tier===1),
    ...mixed.filter(name=>CRAFT_MATERIALS[name]?.tier>1)].slice(0,limit);
  if(left>=45){
    const finer=mixed.find(name=>CRAFT_MATERIALS[name]?.tier===2);
    if(finer)pool.splice(limit-1,1,finer);
  }
  const picked=pool.map(name=>({name,count:0}));
  for(const it of picked){const v=allowanceMatUnit(it.name);if(left>=v){it.count=1;left-=v}}
  for(let guard=0;left>=2&&guard<300;guard++){
    const cands=picked.filter(it=>it.count>0&&it.count<3&&allowanceMatUnit(it.name)<=left);
    if(!cands.length)break;
    const it=cands[Math.floor(dice()*cands.length)];
    it.count+=1;left-=allowanceMatUnit(it.name);
  }
  return picked.filter(it=>it.count>0);
}
function rollAllowanceFood(){ // 厨下食料：按位份 3—5 种，每种 1—2 份
  const names=Object.keys(KITCHEN_MATERIALS);
  const n=4+(monthlySalaryFor(state&&state.protagonist&&state.protagonist.rank)>=20?1:0)+(monthlySalaryFor(state&&state.protagonist&&state.protagonist.rank)>=60?1:0);
  return wlShuffle(names).slice(0,n).map(name=>({name,count:1+(dice()<0.4?1:0)}));
}
const ENERGY_MAX=100;
function xunVitalityEnergyPenalty(s){
  const p=s?.protagonist,base=Number(p?.constitutionBase),hp=Number(p?.attributes?.体质);
  if(!Number.isFinite(base)||base<=0||p?.attributes?.体质==null||!Number.isFinite(hp))return 0;
  // 气血实际以 100 为顶；高于根基的临时气血不额外加精力。
  const missing=Math.max(0,vitalityCap(p)-Math.max(0,Math.round(hp)));
  return Math.min(ENERGY_MAX,missing*5);
}
const FOOD_ENERGY_GAIN=5;
function foodRestoreOf(it){return FOOD_ENERGY_GAIN+(it&&!it.dark?(Number(it.cookEnergy)||0):0)}
const MEAL_LIMIT_PER_XUN=3;
const MEAL_MENUS=[
  {theme:'温补清鲜',dishes:[
    {name:'粳米粥配酱菜',cost:2},
    {name:'鸡丝汤面',cost:4},
    {name:'三鲜羹',cost:6},
    {name:'山药炖乳鸽',cost:8},
    {name:'冰糖燕窝',cost:10,attr:'体质'}
  ]},
  {theme:'家常暖胃',dishes:[
    {name:'桂花藕粉',cost:2},
    {name:'虾仁馄饨',cost:4},
    {name:'蜜炙火腿',cost:6},
    {name:'栗子焖鸡',cost:8},
    {name:'人参乌鸡汤',cost:10,attr:'体质'}
  ]},
  {theme:'时令山珍',dishes:[
    {name:'芝麻胡饼',cost:2},
    {name:'羊肉汤饼',cost:4},
    {name:'炙鹿肉',cost:7},
    {name:'笋尖炒虾',cost:9},
    {name:'花胶炖乳鸽',cost:11,attr:'外貌'}
  ]},
  {theme:'河鲜小宴',dishes:[
    {name:'荷叶粥',cost:2},
    {name:'鱼片粥',cost:4},
    {name:'蟹粉豆腐',cost:6},
    {name:'清蒸鲈鱼',cost:8},
    {name:'阿胶红枣羹',cost:10,attr:'外貌'}
  ]},
  {theme:'京中炙味',dishes:[
    {name:'豆沙蒸饼',cost:2},
    {name:'羊肉胡辣汤',cost:4},
    {name:'炙羊肋',cost:6},
    {name:'酒糟鸭',cost:8},
    {name:'参茸养元汤',cost:11,attr:'体质'}
  ]},
  {theme:'清淡素斋',dishes:[
    {name:'青菜豆腐羹',cost:2},
    {name:'香菇素面',cost:4},
    {name:'笋干焖豆',cost:6},
    {name:'松茸炖盅',cost:8},
    {name:'官燕雪蛤',cost:10,attr:'外貌'}
  ]}
];
const MEAL_TIER_BONUS=[0,2,6,12,20];
function mealGainOf(d,i){return 5*(Number(d&&d.cost)||0)+(MEAL_TIER_BONUS[i]||0)}
function mealMenuIndex(){return Math.floor((Number(state&&state.turn)||0)/3+600)%MEAL_MENUS.length}
function mealMenu(){return MEAL_MENUS[mealMenuIndex()]}
function mealLeft(){return Math.max(0,MEAL_LIMIT_PER_XUN-(Number(state&&state.mealCount)||0))}
function vitalityCap(p){
  const base=Number(p?.constitutionBase);
  return base>0&&Number.isFinite(base)?Math.min(100,Math.round(base)):100;
}
function emperorKey(){return emperorRelKeyIn(state)}
const FOCUS_EFFORT={
  用物:{cost:5,labels:['使用道具','使用物品']},
  日常:{cost:10,labels:['休养','闲逛','散步','家族','书信','抄经','妆奁']},
  才艺:{cost:15,labels:['才艺修习','献艺','节宴献艺','对弈','问诊']},
  宫务:{cost:20,labels:['社交拜访','子女教育','求师']}
};
function focusEnergyCost(action){
  if(typeof action!=='string')return FOCUS_EFFORT.宫务.cost;
  const row=Object.hasOwn(FOCUS_EFFORT,action)?FOCUS_EFFORT[action]:
    Object.values(FOCUS_EFFORT).find(r=>r.labels.includes(action));
  return (row||FOCUS_EFFORT.宫务).cost;
}
const ART_SKILLS=['琴','棋','书','画','歌','舞','女红','医术','莳花','香道'];
const SKILL_POOL=[...ART_SKILLS,'骑射','烹饪'];
function testedSkillKey(name){
  return typeof name==='string'?SKILL_POOL.find(k=>name===k||name===CR_SKILLNAME[k])||'':'';
}
const HORSE_WATCH_COST=10, HORSE_TRAIN_COST=20;
const SKILL_INTEL_BOND=BOND_GATE.skills;
const SKILL_TEACH_BOND=BOND_GATE.skills;
const SKILL_TEACH_MIN=50;
const SKILL_PRACTICE_BOND=BOND_GATE.skills;
const SKILL_PRACTICE_MIN=30;
function skillPoolKeyOf(name){return name==='丹青'?'画':testedSkillKey(name)||String(name||'')}
function skillKeyIn(sk,k){
  const art=skillPoolKeyOf(k);
  if(art==='药理'&&sk&&Object.hasOwn(sk,art))return art; // 仅保留旧制药技能，不代替医术入门
  if(!sk||!SKILL_POOL.includes(art))return;
  return [CR_SKILLNAME[art],art,...(art==='画'?['丹青']:[])].find(name=>Object.hasOwn(sk,name));
}
function skillRestriction(s,k){
  if(!s?.pregnancy||!['舞','骑射'].includes(k))return '';
  return pregnancyRestriction(k==='舞'?'有孕在身，暂不习舞或献舞。':'有孕在身，太医不许你上马、下场骑射',s);
}
function ridingPracticeIssue(s){
  if(!s?.protagonist)return '尚未开局';
  const restriction=skillRestriction(s,'骑射');
  if(restriction)return restriction;
  const qi=Number(s.protagonist.attributes?.体质);
  if(!Number.isFinite(qi)||qi<20)return '气血太虚，上不了马；先养一养';
  if(!Number.isFinite(Number(s.energy))||Number(s.energy)<HORSE_TRAIN_COST)return `精力不足：下场学骑射要耗 ${HORSE_TRAIN_COST} 精力`;
  return '';
}
function recordWisdomPractice(s,skill,before,after){
  const k=skillPoolKeyOf(skill),gain=Math.floor(Number(after)-Number(before));
  if(!s?.protagonist||!SKILL_POOL.includes(k)||!(gain>0)||!Number.isFinite(gain))return 0;
  const book=s.wisdomPractice&&typeof s.wisdomPractice==='object'&&!Array.isArray(s.wisdomPractice)
    ?s.wisdomPractice:(s.wisdomPractice={});
  const total=Math.max(0,Math.min(19,Math.floor(Number(book[k])||0)))+gain;
  book[k]=total%20;
  return addWisdom(s,Math.floor(total/20));
}
function addWisdom(s,gain){
  if(!s?.protagonist||!(gain>0))return 0;
  const at=s.protagonist.attributes??={},before=wisdomOf(s);
  at['才华']=Math.min(999,before+gain);
  return at['才华']-before;
}
function wisdomOf(s){
  const v=Number(s?.protagonist?.attributes?.['才华']);
  return Number.isFinite(v)?Math.max(0,Math.min(999,Math.round(v))):60;
}
const SKILL_MAX=Number.POSITIVE_INFINITY;
const SKILL_LEVEL=v=>v>=160?'通神':v>=130?'入化':v>=100?'冠绝':v>=90?'卓绝':v>=70?'出众':v>=50?'娴熟':v>=30?'入门':'生疏';
function skillGainAt(v){ // 本地修习进益：100以下1—3点；过100后递减速，仍始终留有余地
  const base=1+Math.floor(dice()*3);
  if(v<100)return base;
  const p=Math.max(0.12,1-(v-100)/220); // 100→必得；150→约0.77；200→约0.55；300以后仍有约一成
  if(dice()>=p)return 0;
  return (v<130&&dice()<0.2)?2:1;
}
const LIB_BOOKS=[
  {id:'q1',name:'《琴学入门》',cat:'琴谱',skill:'琴',tier:1,copy:6,desc:'右手八法、左手吟猱，先正指法。'},
  {id:'q2',name:'《弈理指归》',cat:'棋谱',skill:'棋',tier:1,copy:6,desc:'布局定势，先学算路。'},
  {id:'s1',name:'《笔阵图说》',cat:'字帖',skill:'书',tier:1,copy:6,desc:'执笔五字、点画八法，入门津梁。'},
  {id:'h1',name:'《写形浅说》',cat:'画谱',skill:'画',tier:1,copy:6,desc:'六法之要，先习传移摹写。'},
  {id:'g1',name:'《乐府声律启蒙》',cat:'曲谱',skill:'歌',tier:1,copy:6,desc:'五音吐纳，板眼先行。'},
  {id:'w1',name:'《习舞初阶》',cat:'舞谱',skill:'舞',tier:1,copy:6,desc:'软开身形，从云手起步。'},
  {id:'n1',name:'《针黹入门》',cat:'绣谱',skill:'女红',tier:1,copy:6,desc:'劈丝配色，先平针而后抢针。'},
  {id:'y1',name:'《本草蒙求》',cat:'医书',skill:'医术',tier:1,copy:6,desc:'辨性味归经，识常见百药。'},
  {id:'z1',name:'《花月令》',cat:'花谱',skill:'莳花',tier:1,copy:6,desc:'十二月令花事，浇水施肥皆有度。'},
  {id:'x1',name:'《名香小识》',cat:'香谱',skill:'香道',tier:1,copy:6,desc:'辨沉檀龙麝，合香先识底料。'},
  {id:'cooking-basic',name:'《庖厨初习》',cat:'食谱',skill:'烹饪',tier:1,copy:6,desc:'先辨米面菜蔬，再学调味与看火。'},
  {id:'cooking-advanced',name:'《四时食单》',cat:'食谱',skill:'烹饪',tier:2,copy:16,desc:'顺着节气换食材，同一味也有不同做法。'},
  {id:'cooking-rare',name:'《御膳手札》',cat:'食谱',skill:'烹饪',tier:3,copy:0,desc:'前任掌膳留下的手札，页角还记着席间的反馈。'},
  {id:'q3',name:'《溪山琴况》',cat:'琴谱',skill:'琴',tier:2,copy:16,desc:'二十四况，和静清远。'},
  {id:'q4',name:'《弈括》',cat:'棋谱',skill:'棋',tier:2,copy:16,desc:'虚实弃取，棋路须算深一层。'},
  {id:'s3',name:'《九成宫醴泉铭拓本》',cat:'字帖',skill:'书',tier:2,copy:16,desc:'欧体险峻，间架森严。'},
  {id:'h3',name:'《林泉高致》',cat:'画谱',skill:'画',tier:2,copy:16,desc:'三远之法，山水的眼睛。'},
  {id:'g3',name:'《唱论摘》',cat:'曲谱',skill:'歌',tier:2,copy:16,desc:'字正腔圆，气息为根。'},
  {id:'n3',name:'《绣谱》',cat:'绣谱',skill:'女红',tier:2,copy:16,desc:'齐光直匀，绣理从画理中来。'},
  {id:'y3',name:'《伤寒论摘》',cat:'医书',skill:'医术',tier:2,copy:16,desc:'六经辨证，方随证转。'},
  {id:'z3',name:'《菊谱》',cat:'花谱',skill:'莳花',tier:2,copy:16,desc:'嫁接扦插，品类渐繁。'},
  {id:'q5',name:'《幽兰残谱》',cat:'琴谱',skill:'琴',tier:3,copy:0,desc:'古谱残卷，指法古奥，只许在阁内研读。'},
  {id:'q6',name:'《玄玄棋经古本》',cat:'棋谱',skill:'棋',tier:3,copy:0,desc:'死活三百六十式，宫外已无传本。'},
  {id:'s5',name:'《快雪残帖》',cat:'字帖',skill:'书',tier:3,copy:0,desc:'前人手泽，只剩半卷。'},
  {id:'n5',name:'《顾氏绣谱真本》',cat:'绣谱',skill:'女红',tier:3,copy:0,desc:'劈丝细过发，配色暗有光。'},
  {id:'h5',name:'《雪江归棹图卷》',cat:'画谱',skill:'画',tier:3,copy:0,desc:'禁中旧藏，摹本难求。'},
  {id:'x5',name:'《北苑名芳香谱》',cat:'香谱',skill:'香道',tier:3,copy:0,desc:'宫中旧香方，大半已经失传。'}
];
const LIB_CLASSICS=[
  {id:'lunyu',name:'论语',category:'经',desc:'诸弟子各述所志，短短数语便各见其人。'},
  {id:'mengzi',name:'孟子',category:'经',desc:'同一桩事，移个位置再问，便能看清话里的轻重。'},
  {id:'daxue',name:'大学',category:'经',desc:'书页不厚，从格物一路说到治国。'},
  {id:'zhongyong',name:'中庸',category:'经',desc:'细说处事分寸，过一分与少一分都是不同的难处。'},
  {id:'shijing',name:'诗经',category:'经',desc:'从草木鸟兽写到人情，许多话只露半句。'},
  {id:'shangshu',name:'尚书',category:'经',desc:'诰命与记言各有口气，同是君臣相对，情势却极不相同。'},
  {id:'yijing',name:'周易',category:'经',desc:'翻到前人圈过的几页，墨色有深有浅。'},
  {id:'liji',name:'礼记',category:'经',desc:'从一席座次读起，便见亲疏之别。'},
  {id:'chunqiu',name:'春秋',category:'经',desc:'字句极省，称谓换了一字，意思却远得很。'},
  {id:'shiji',name:'史记',category:'史',desc:'一人行事，常在别人的本纪、世家里另有一面。'},
  {id:'zhuangzi',name:'庄子',category:'子',desc:'故事读来荒唐，合上书却觉得方才所执未必有理。'},
  {id:'chuci',name:'楚辞',category:'集',desc:'香草美人写得分明，寄的心事却不肯明说。'}
];
const LIB_SEARCH_COST=5,LIB_COPY_COST=10,LIB_READ_COST=10,LIB_CLASSIC_COST=LIB_READ_COST,LIB_CLASSIC_WISDOM=1;
const LIB_INTRO_RANGE=[null,[3,5],[4,7],[5,8]];
function libBook(id){return LIB_BOOKS.find(b=>b.id===id)||null}
const HIDDEN_FORMULAS=[
  {id:'incense',title:'《幽篆残页》',skill:'香',threshold:60,material:'夜纹砂',price:24,
    products:[
      {id:'incenseWeak',name:'薄霜篆',effect:'从下旬起，连三旬暗减气血，每旬减6点。',kind:'weak',loss:6},
      {id:'incenseFertility',name:'沉枝篆',effect:'自下旬起六旬内，受孕机会减半。已怀上的胎不受影响。',kind:'fertility'}
    ]},
  {id:'medicine',title:'《隐脉遗抄》',skill:'药',threshold:80,material:'墨萤珀',price:36,
    products:[
      {id:'medicineWeak',name:'沉脉散',effect:'从下旬起，连三旬暗减气血，每旬减10点。',kind:'weak',loss:10},
      {id:'medicineDeath',name:'孤烬丸',effect:'下旬发作，目标身亡。',kind:'death'}
    ]}
];
const CONSORT_VITALITY_MIN=50, CONSORT_VITALITY_MAX=70;
function hasConsortVitalityCap(n){
  return Number.isInteger(n?.formulaVitalityMax)&&n.formulaVitalityMax>=CONSORT_VITALITY_MIN&&n.formulaVitalityMax<=CONSORT_VITALITY_MAX;
}
function consortVitalityCap(n,id=n?.name){
  if(hasConsortVitalityCap(n))return n.formulaVitalityMax;
  if(!isConsortNpc(id,n))return 100;
  // 旧档没有独立根基：按人物身份稳定补值，反复读取不重掷。
  return CONSORT_VITALITY_MIN+hashStr(JSON.stringify(['consort-vitality',id||'',n.realName||'']))%(CONSORT_VITALITY_MAX-CONSORT_VITALITY_MIN+1);
}
function hiddenFormulaVitality(n,id=n?.name){
  const cap=consortVitalityCap(n,id);
  const raw=Number(n?.formulaVitality??NaN);
  if(!Number.isFinite(raw))return cap;
  if(hasConsortVitalityCap(n)||cap===100||raw<0)return Math.min(raw,cap);
  // 旧数值以 100 为满。按缺了几点换算；活人最低留在 0，不因读档身故。
  return Math.max(0,Math.min(cap,cap-(100-raw)));
}
function ensureConsortVitality(id,n,fresh=false){
  if(!isConsortNpc(id,n)||hasConsortVitalityCap(n))return;
  const cap=fresh?wlInt(CONSORT_VITALITY_MIN,CONSORT_VITALITY_MAX):consortVitalityCap(n,id);
  n.formulaVitality=fresh?cap:hiddenFormulaVitality(n,id);
  n.formulaVitalityMax=cap;
}
function npcConceptionChance(n,turn){
  const effect=n.secretFormulaEffects?.fertility;
  return effect&&turn>=effect.start&&turn<effect.end?0.04:0.08;
}
function libState(s){ // 藏书阁账目：幂等建账，旧档首次进入时编目上架
  s=s||state;
  s.library=s.library&&typeof s.library==='object'&&!Array.isArray(s.library)?s.library:{};
  const L=s.library;
  const validBooks=ids=>[...new Set(Array.isArray(ids)?ids.filter(libBook):[])];
  L.present=validBooks(L.present);
  if(!L.present.length){
    const pick=(arr,n)=>wlShuffle(arr).slice(0,n).map(b=>b.id);
    L.present=LIB_BOOKS.filter(b=>b.tier===1).map(b=>b.id)
      .concat(pick(LIB_BOOKS.filter(b=>b.tier===2),6),pick(LIB_BOOKS.filter(b=>b.tier===3),2));
  }
  for(const b of LIB_BOOKS)if(b.skill==='烹饪'&&!L.present.includes(b.id))L.present.push(b.id);
  L.owned=validBooks(L.owned);
  if(!L.present.includes(L.borrowed)||libBook(L.borrowed)?.tier===3)L.borrowed=null;
  // 自藏含家书捎来的书，即使不在这局随机书架上也应看得见。只有书架上的孤本能在阁内研读。
  L.revealed=validBooks([...validBooks(L.revealed),...L.owned,L.borrowed])
    .filter(id=>L.present.includes(id)||L.owned.includes(id));
  L.classicsRead=Array.isArray(L.classicsRead)?[...new Set(L.classicsRead.filter(id=>LIB_CLASSICS.some(b=>b.id===id)))]:[];
  // 先前已读的经典视为已翻见，保留成绩，不要求旧档重解锁。
  L.classicsRevealed=[...new Set([...(Array.isArray(L.classicsRevealed)?L.classicsRevealed:[]),...L.classicsRead])]
    .filter(id=>LIB_CLASSICS.some(book=>book.id===id));
  if('desk' in L)delete L.desk; // 旧档的「案头」已并入「手头有书」：抄录到手即可修习，不再单设案头
  if(typeof L.lastSearchTurn!=='number')L.lastSearchTurn=-1;
  if(typeof L.lastReadTurn!=='number')L.lastReadTurn=-1;
  return L;
}
function libUnseenBooks(L){
  return L.present.filter(id=>!L.revealed.includes(id)).map(libBook).filter(Boolean)
    .concat(LIB_CLASSICS.filter(book=>!L.classicsRevealed.includes(book.id)));
}
function libHeldBook(s,k){ // 手头有 k 艺谱册（借阅中或已抄录）→ 返回该书册：抄到手就算在侧，不必再备案头
  const L=libState(s);if(!L)return null;
  let best=null;
  for(const id of [L.borrowed,...L.owned]){
    const b=id&&libBook(id);
    if(b&&b.tier<3&&b.skill===k&&(!best||b.tier>best.tier))best=b;
  }
  return best;
}
function libraryReadingIssue(s,L){
  if(L.lastReadTurn===s.turn)return '本旬已研读过了';
  if(!(Number(s.energy)>=LIB_READ_COST))return '精力不足，读不进去';
  return '';
}
function libraryBookPlan(s,L,b){
  const p=s.protagonist,id=b.id,rare=b.tier===3;
  const owned=L.owned.includes(id),borrowed=L.borrowed===id,shelf=L.present.includes(id)&&L.revealed.includes(id);
  const key=skillKeyIn(p.skills,b.skill),value=key?Number(p.skills[key])||0:0;
  const unavailable=rare?'孤本只在阁内研读':owned?'此册已在你藏书中':!shelf?'先寻到此书':'';
  const borrow=unavailable||(borrowed?'此册正在你手中':L.borrowed?'先归还手上的书再借别的':'');
  const copy=unavailable||(!(Number(p.silver)>=b.copy)?'银两不够抄录之资':!(Number(s.energy)>=LIB_COPY_COST)?'精力不足，抄不动了':'');
  const intro=!key&&LIB_INTRO_RANGE[b.tier],advanced=rare&&key&&value>=100;
  const read=libraryReadingIssue(s,L)||((rare?!shelf:!owned&&!borrowed)?(rare?'先寻到此孤本':'先把书借到手或抄录下来'):
    key&&!advanced?(value<100?'此艺已入门，持谱修习方能进益':'过百以后只可研读孤本'):'');
  return {key,value,owned,borrowed,rare,borrow,copy,read,intro,advanced};
}
function talentBookExtra(){ // 才华过百：每次凭书修习额外 +1，每旬至多 4 点
  const at=(state&&state.protagonist&&state.protagonist.attributes)||{};
  if((Number(at['才华'])||0)<=100)return 0;
  const now=xunSerial(state.time);
  const b=(state.talentExtra&&Number(state.talentExtra.xun)===now)?state.talentExtra:(state.talentExtra={xun:now,n:0});
  if(Number(b.n)>=4)return 0;
  b.n=Number(b.n)+1;
  return 1;
}
function skillGainAtBook(v,tier){ // 未满百按书册档位取点，过百后仍按递减
  const t=Math.max(1,Math.min(3,Number(tier)||1));
  if(v<100)return [3,5,7][t-1]+Math.floor(dice()*(t+1));
  const p=Math.min(1,Math.max(0.12,1-(v-100)/220)*1.5*(1+0.2*(t-1)));
  if(dice()>=p)return 0;
  return t+(v<130&&dice()<0.35?1:0);
}
function practiceTeacherFor(k,only=null,s=state){
  if(!s?.protagonist||!ART_SKILLS.includes(k)||courtDetained(s))return null;
  const ps=s.protagonist.skills||{},pk=skillKeyIn(ps,k),pv=pk?Number(ps[pk])||0:0;
  let best=null;
  for(const id of only!=null?[only]:Object.keys(s.npcs||{})){
    const n=s.npcs?.[id];
    if(!n?.known||!dialogueActorAvailable(s,id)||suspendedFromCourt(s,id,n))continue;
    const sk=ensureNpcSkills(n,id)||{},key=skillKeyIn(sk,k);
    const tv=Number(sk[key]),bond=Number(bondValue(s,id));
    if(!key||!(n.skillIntel?.[key]||n.skillIntel?.[CR_SKILLNAME[k]]||bond>=SKILL_INTEL_BOND))continue;
    if(!Number.isFinite(tv)||tv<=pv||tv<SKILL_PRACTICE_MIN||!Number.isFinite(bond)||bond<SKILL_PRACTICE_BOND)continue;
    const score=tv+bond*0.4;
    if(!best||score>best.score)best={id,name:n.realName||n.name||id,tv,bond,score};
  }
  return best;
}
function practicePlan(s,k,mode,teacherId){
  const p=s?.protagonist;
  if(!p)return {error:'尚未开局'};
  if(k==='骑射'||k==='烹饪')return {error:k==='骑射'?'骑射须往马球场下场练':'烹饪须往庭院小厨房下厨'};
  const key=skillKeyIn(p.skills,k);
  if(!ART_SKILLS.includes(k)||!key||!Number.isFinite(Number(p.skills[key])))return {error:'此艺尚未入门'};
  if(!['solo','book','teacher'].includes(mode))return {error:'请重新选择练法'};
  const restriction=skillRestriction(s,k);
  if(restriction)return {error:restriction};
  const book=mode==='book'?libHeldBook(s,k):null;
  if(mode==='book'&&!book)return {error:'手边没有此艺谱册'};
  const teacher=mode==='teacher'?practiceTeacherFor(k,teacherId,s):null;
  if(mode==='teacher'&&!teacher)return {error:'眼下没有可请教的人'};
  const discount=practiceScentDiscount(mode,s),cost=Math.max(0,focusEnergyCost('才艺修习')-discount);
  if(!Number.isFinite(Number(s.energy))||Number(s.energy)<cost)return {error:'精力不足：这次修习需要 '+cost+' 点'};
  return {p,key,before:Number(p.skills[key]),discount,cost,book,teacher,actor:teacher?s.npcs[teacher.id]:null};
}
const SKILL_WORK_TITLES={
  琴:['《平沙落雁》','《良宵引》','《梅花三弄》','《阳关三叠》','《潇湘水云》'],
  棋:['《听松局》','《烂柯谱》','《溪山弈局》','《秋枰残局》'],
  书:['《临〈兰亭〉》','《九成宫临本》','《自书诗稿》','《楷书千字》'],
  画:['《秋山晚照》','《寒江独钓》','《墨菊图》','《溪桥烟雨》'],
  歌:['《月下引》','《清平调》','《长相思》','《采莲曲》'],
  舞:['《回风舞》','《绿腰》','《凌波步》','《春莺啭》'],
  女红:['《缠枝莲绣样》','《折枝海棠》','《双蝶穿花》','《云纹领缘》'],
  医术:['《调气方》','《脉案札记》','《本草抄》','《伤寒按》'],
  莳花:['《菊谱新编》','《盆兰记》','《四时花候》','《嫁接法》'],
  香道:['《清远香方》','《沉檀合谱》','《四和香》','《柏子香》']
};
const SKILL_WORK_KIND={琴:'曲',棋:'棋谱',书:'字幅',画:'画稿',歌:'唱段',舞:'舞谱',女红:'绣样',医术:'医案',莳花:'花谱',香道:'香方'};
const WORK_TRAITS=['清雅','端丽','古拙','温润','疏朗','绵密','灵动','沉静','妍秀','质朴','苍秀','妍雅'];
const WORK_QUALITIES=['粗陋','寻常','精巧','珍品','绝品'];
const PIECE_SKILLS={琴:'曲',歌:'唱段',舞:'舞段',棋:'棋谱',医术:'医案'};
function skillWorks(){return state.skillWorks=state.skillWorks&&typeof state.skillWorks==='object'?state.skillWorks:{}}
function repertoire(){return state.repertoire=Array.isArray(state.repertoire)?state.repertoire:[]}
function nextPieceId(){state.pieceSeq=(Number(state.pieceSeq)||0)+1;return 'pc'+state.pieceSeq}
function npcSkillValue(who,k){ // 对方某项才艺的实际数值；未载则按寻常宫人
  const n=(state&&state.npcs&&state.npcs[who])||{};
  const key=skillKeyIn(n.skills||{},k);
  return key?Number(n.skills[key])||0:0;
}
function chessRoll(my,opp,bonus){ // 双方各乘一个临场乘区：棋力高者赢面大，但非必胜
  const m=Math.max(5,(Number(my)||0)+(Number(bonus)||0))*(0.3+dice()*1.4);
  const o=Math.max(5,Number(opp)||0)*(0.3+dice()*1.4);
  const d=(m-o)/Math.max(1,m+o);
  return d>0.04?'win':d<-0.04?'lose':'draw';
}
function newSkillWork(k,skillName){
  const pool=SKILL_WORK_TITLES[k]||['《课业》'];
  const title=pool[Math.floor(dice()*pool.length)];
  const w={title,kind:SKILL_WORK_KIND[k]||'课业',progress:0,need:3,momentum:0,startedTurn:Number(state.turn)||0};
  skillWorks()[skillName]=w;
  return w;
}
function advanceSkillWork(k,skillName,mode,accepted,skillValue){ // 推进一件功课；修满三次即成作品
  const W=skillWorks();
  const w=W[skillName]||newSkillWork(k,skillName);
  w.progress=(Number(w.progress)||0)+1;
  if(mode==='book')w.momentum=(Number(w.momentum)||0)+2;
  else if(mode==='teacher'&&accepted)w.momentum=(Number(w.momentum)||0)+3;
  if(w.progress<w.need)return {work:w,completed:false};
  const v=Number(skillValue)||0;
  const score=v+(Number(w.momentum)||0)+Math.floor(dice()*9)-4;
  const cap=v>=80?4:v>=50?3:v>=20?2:1; // 技艺封顶：未至火候，出不了绝品
  let qi=score>=95?4:score>=80?3:score>=60?2:score>=40?1:0;
  qi=Math.min(qi,cap);
  const quality=WORK_QUALITIES[Math.max(0,qi)];
  const traits=[];
  const nTraits=qi>=3?2:1;
  for(let i=0;i<nTraits;i++){const t=WORK_TRAITS[Math.floor(dice()*WORK_TRAITS.length)];if(!traits.includes(t))traits.push(t)}
  const kindDesc={曲:'一支完整的曲子，指法、气口与收放都已齐备。',棋谱:'一局完整的棋谱，起手、中盘与收束都记了下来。',字幅:'一幅完整的字，笔意、间架与落款都成了。',画稿:'一幅完整的画稿，山石、留白与题款都已收拾停当。',唱段:'一支完整的唱段，字正腔圆，气口也顺了。',舞谱:'一段完整的舞，起势、回旋与收束都记成了谱。',绣样:'一件绣样收针，配色与针脚都已齐整。',医案:'一册医案理成，脉证与方药对得上。',花谱:'一册花谱记成，节候、土宜与接法都写清了。',香方:'一炉香合成了，底料与火候都记了下来。'}[w.kind]||'一件功课做成了。';
  const qDesc={粗陋:'手艺尚生，却是亲手做成的。',寻常:'中规中矩，拿得出手。',精巧:'看得出用了心，细处经得起看。',珍品:'在这一门里已是难得的佳作。',绝品:'可遇不可求，连你自己也知道这一件不同寻常。'}[quality];
  const description=`${w.title}，${w.kind}，${traits.join('、')}。${kindDesc}${qDesc}`;
  if(PIECE_SKILLS[k]){ // 歌舞医：收进才艺面板，不入行囊
    const pc={id:nextPieceId(),name:w.title,skill:k,skillName,kind:w.kind,quality,traits,description,mastery:0,madeTurn:Number(state.turn)||0,perfCount:0,lastPerfSerial:null};
    repertoire().push(pc);
    delete W[skillName];
    return {work:w,completed:true,piece:pc};
  }
  const laborFor=CRAFT_QUALITY_VALUE[quality]||0; // 功课是自己练出来的，无料钱，只算工钱
  const item={name:w.title,count:1,note:`功课·${skillName}`,usable:false,pawnable:true,crafted:true,category:w.kind,quality,traits,description,src:'功课',maker:(state.protagonist&&state.protagonist.name)||'',inspiration:`${skillName}·${w.kind}`,matValue:0,labor:laborFor,craftValue:Math.max(1,laborFor)};
  addToInventory([item]);
  delete W[skillName];
  return {work:w,completed:true,item};
}
function bondValue(s,who){ // 可作交情的数值：仇恨不算；帝的宠爱视同好感
  const rel=(s&&s.relationships||{})[who];
  if(!rel||typeof rel!=='object')return null;
  if(rel.type==='仇恨')return null;
  const v=Number(rel.value);
  return Number.isFinite(v)?v:null;
}
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escAttr=s=>esc(s).replace(/"/g,'&quot;');
const PERSONA_ALL='机敏 谨慎 隐忍 爽直 温厚 孤傲 执拗 柔婉 果决 多疑 淡泊 好胜 细腻 大气 怯懦 风趣 坚忍 清傲 圆滑 骄矜'.split(' ');
const PERSONA_ALIAS={
  '机灵':'机敏','伶俐':'机敏','聪慧':'机敏','聪敏':'机敏','灵敏':'机敏','颖悟':'机敏',
  '慎重':'谨慎','审慎':'谨慎','稳重':'谨慎','小心':'谨慎','周谨':'谨慎','持重':'谨慎',
  '忍让':'隐忍','含蓄':'隐忍','能忍':'隐忍','容忍':'隐忍',
  '直率':'爽直','爽朗':'爽直','耿直':'爽直','直爽':'爽直','泼辣':'爽直','快人快语':'爽直','爽利':'爽直','爽快':'爽直',
  '温柔':'温厚','温婉':'温厚','和善':'温厚','宽厚':'温厚','仁厚':'温厚','温和':'温厚','敦厚':'温厚','和煦':'温厚','和气':'温厚','心软':'温厚',
  '高傲':'孤傲','孤高':'孤傲','孤僻':'孤傲','冷傲':'孤傲','落落寡合':'孤傲','自傲':'孤傲','冷漠':'孤傲',
  '固执':'执拗','倔强':'执拗','倔':'执拗','认死理':'执拗',
  '柔顺':'柔婉','婉柔':'柔婉','温顺':'柔婉','娴静':'柔婉','柔静':'柔婉',
  '果断':'果决','决断':'果决','刚决':'果决','果敢':'果决','利落':'果决',
  '猜忌':'多疑','多心':'多疑','疑心':'多疑','善疑':'多疑','疑神疑鬼':'多疑',
  '恬淡':'淡泊','超脱':'淡泊','无争':'淡泊','清心':'淡泊','与世无争':'淡泊',
  '争强':'好胜','好强':'好胜','要强':'好胜','争胜':'好胜','不服输':'好胜',
  '细心':'细腻','心细':'细腻','细致':'细腻','敏感':'细腻','体贴':'细腻',
  '豁达':'大气','宽宏':'大气','开朗':'大气','大度':'大气','从容':'大气',
  '胆小':'怯懦','懦弱':'怯懦','畏缩':'怯懦','胆怯':'怯懦','怕事':'怯懦','怯弱':'怯懦',
  '幽默':'风趣','诙谐':'风趣','爱笑':'风趣',
  '坚韧':'坚忍','顽强':'坚忍','坚毅':'坚忍','能熬':'坚忍','百折不挠':'坚忍',
  '清高':'清傲','高洁':'清傲','孤洁':'清傲','清冷':'清傲',
  '世故':'圆滑','圆融':'圆滑','圆通':'圆滑','八面玲珑':'圆滑','玲珑':'圆滑',
  '傲慢':'骄矜','自矜':'骄矜','矜贵':'骄矜','娇矜':'骄矜','骄纵':'骄矜','自视甚高':'骄矜','骄横':'骄矜'
};
const PERSONA_GROUPS=[['孤傲','清傲','骄矜'],['温厚','柔婉'],['隐忍','坚忍']];
const PERSONA_CONFLICT=[
  ['爽直','隐忍'],['爽直','圆滑'],['爽直','怯懦'],['爽直','骄矜'],
  ['温厚','孤傲'],['温厚','清傲'],['温厚','骄矜'],
  ['柔婉','果决'],['柔婉','孤傲'],['柔婉','清傲'],['柔婉','骄矜'],['柔婉','爽直'],
  ['孤傲','圆滑'],['孤傲','风趣'],['孤傲','爽直'],
  ['清傲','圆滑'],['清傲','风趣'],['清傲','爽直'],
  ['骄矜','隐忍'],['骄矜','淡泊'],['骄矜','怯懦'],['骄矜','圆滑'],
  ['果决','怯懦'],['果决','多疑'],['果决','柔婉'],
  ['淡泊','好胜'],['淡泊','骄矜'],
  ['好胜','怯懦'],
  ['多疑','大气'],['多疑','果决'],
  ['大气','多疑'],
  ['怯懦','果决'],['怯懦','好胜'],['怯懦','爽直'],['怯懦','骄矜'],['怯懦','坚忍'],
  ['坚忍','怯懦'],
  ['执拗','圆滑']
];
const PERSONA_PAIR=(()=>{const s=new Set();const add=(a,b)=>{s.add(a+'|'+b);s.add(b+'|'+a)};
  for(const g of PERSONA_GROUPS)for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)add(g[i],g[j]);
  for(const [a,b] of PERSONA_CONFLICT)add(a,b);
  return s})();
const REL_TIERS=[
  {key:'feud',label:'结怨',min:-9999,max:-20,allow:'话里带刺，能推就推，当众不留情；不接你的好意，也不受你的礼',deny:'任何请托与共谋：托付、借银、作保、帮忙、说情'},
  {key:'cold',label:'有隙',min:-19,max:-1,allow:'客气但疏远，场面话为主，私下多半推托',deny:'请托、交底、重托'},
  {key:'new',label:'初识',min:0,max:19,allow:'按位份称呼，只谈场面话、天气、宫务与传闻；会打量你、试探你的底细，也防着你；她若有难处，只露在神色与动作里',deny:'任何请托——缠线、捎话、递物、代笔、跑腿、借银借物、作保、说情、托办、评理、共谋，哪怕是举手之劳；也不先探你会不会写字、针线、认不认路再派差；也不与你交底'},
  {key:'familiar',label:'相熟',min:20,max:49,allow:'可闲话、可捎话递物，仍不交底',deny:'重托、请她出力、共谋、性命相托'},
  {key:'close',label:'亲厚',min:50,max:69,allow:'可托事、可诉苦，会替你遮掩，也会开口求你',deny:''},
  {key:'ally',label:'知己',min:70,max:9999,allow:'可交底、可共谋、肯替你担风险',deny:''}
];
function relValueOf(who,s=state){
  const r=s?.relationships?.[who];
  if(r==null)return null;
  if(typeof r==='object'){const v=Number(r.value);return Number.isFinite(v)?v:null}
  const v=Number(r);return Number.isFinite(v)?v:null;
}
function meetCountOf(who,s=state){ // 会面账：见过几次。没有这本账（旧档）返回 null，不据此封顶
  const m=s?.npcMeets;
  if(!m||typeof m!=='object')return null;
  const c=Number(m[who]);
  if(Number.isFinite(c))return c;
  const id=courtNpcKey(s,who);
  return id&&Number.isFinite(Number(m[id]))?Number(m[id]):0;
}
function relTier(who,s=state){
  const r=s?.relationships?.[who]||null;
  const raw=relValueOf(who,s);
  const v=raw==null?0:raw; // 没有账＝尚无往来，按初识算；0 也是初识，不是有隙
  const meets=meetCountOf(who,s);
  if((r&&typeof r==='object'&&r.type==='仇恨')||v<=-20){
    // 少量旧档按正数记仇恨的深浅。提示里的好感与求援判定同向，不改写原账。
    return {key:'feud',label:'结怨',value:raw==null?null:-Math.abs(raw),meets,first:false,allow:REL_TIERS[0].allow,deny:REL_TIERS[0].deny};
  }
  let t=REL_TIERS.find(x=>v>=x.min&&v<=x.max)||REL_TIERS[2];
  // 交情靠见面攒：好感数字再高，见过一两回的也到不了相熟以上
  if(meets!=null){
    if(meets<=1&&t.min>=20)t=REL_TIERS[2];
    else if(meets<=3&&t.min>=50)t=REL_TIERS[3];
    else if(meets<=5&&t.min>=70)t=REL_TIERS[4];
  }
  return {key:t.key,label:t.label,value:raw,meets,first:meets!=null&&meets<=1,allow:t.allow,deny:t.deny};
}
const PERSONA_FLAVOR={
  机敏:'心思转得快，最会看人脸色',谨慎:'凡事先留退路，不肯轻易表态',隐忍:'有气也先咽下去，账记在心里',
  爽直:'有话直说，得罪人也不在乎',温厚:'待人和气，肯给人留体面',孤傲:'清高，不肯与人凑趣',
  执拗:'认准的事九头牛拉不回',柔婉:'说话轻声细语，不爱与人争',果决:'该断就断，不拖泥带水',
  多疑:'耳朵软，心里又爱多想',淡泊:'不争不抢，只求安生',好胜:'见不得旁人越过自己去',
  细腻:'心细，旁人一句半句都记得',大气:'不爱计较，场面上的事看得开',怯懦:'胆子小，遇事先想退',
  风趣:'爱说笑，苦中也能找乐',坚忍:'能熬，认准的路再难也走',清傲:'骨子里傲，不肯低头',
  圆滑:'八面玲珑，谁也不得罪',骄矜:'自视高，受不得轻慢'
};
function personaCanon(t){ // 词条归一：去标点、同义词折回标准词；认不出的保留原描述
  let s=String(t==null?'':t).trim();
  s=s.replace(/^[·、，,。；;：:\s]+/,'').replace(/[。；;：:\s]+$/,'');
  if(!s)return'';
  if(PERSONA_ALL.includes(s))return s;
  if(PERSONA_ALIAS[s])return PERSONA_ALIAS[s];
  if(s.length<=6){
    const hits=new Set();
    for(const x of PERSONA_ALL)if(s.includes(x))hits.add(x);
    for(const k in PERSONA_ALIAS)if(s.includes(k))hits.add(PERSONA_ALIAS[k]);
    if(hits.size===1)return [...hits][0];
  }
  return s;
}
function personaCompatible(list,t){
  for(const x of list){if(x===t||PERSONA_PAIR.has(x+'|'+t))return false}
  return true;
}
function normalizePersona(list){ // 去重、归并近义、剔除相斥；保序
  const raw=Array.isArray(list)?list:(list==null||list===''?[]:[list]);
  const out=[];
  for(const x of raw){
    const t=personaCanon(x);
    if(!t||out.includes(t)||!personaCompatible(out,t))continue;
    out.push(t);
  }
  return out;
}
function personaLine(traits,tail){ // 由同一组性情生成 hidden 层的真实性情描述，保证两层同源
  const ps=normalizePersona(traits).map(t=>PERSONA_FLAVOR[t]).filter(Boolean);
  let s=ps.join('；');
  if(tail)s+=s?'；'+tail:tail;
  return s?s+'。':'';
}
const AV=id=>'assets/avatars/'+id+'.jpg';
const AVATAR_META={
  1:{cat:'emperor',sex:'m',age:[22,34],persona:['果决','机敏','骄矜','清傲'],avoid:['怯懦','柔婉'],note:'年轻俊朗，金冠龙袍'},
  2:{cat:'royalMan',sex:'m',age:[18,28],persona:['温厚','谨慎','淡泊','细腻'],avoid:['骄矜','爽直'],note:'白玉金冠，清秀温润'},
  3:{cat:'dowager',sex:'f',age:[52,68],persona:['大气','淡泊','谨慎','坚忍'],avoid:['怯懦','风趣'],note:'银发金冠，年长贵妇'},
  4:{cat:'queen',sex:'f',age:[26,36],persona:['果决','大气','骄矜','谨慎'],avoid:['柔婉','怯懦','风趣'],note:'凤冠端严，深色华服'},
  5:{cat:'consortHi',sex:'f',age:[25,36],persona:['好胜','机敏','骄矜','果决'],avoid:['温厚','柔婉','怯懦','淡泊'],note:'金冠凌厉，红金宫装'},
  6:{cat:'consortHi',sex:'f',age:[24,34],persona:['温厚','柔婉','细腻','大气','谨慎','果决'],avoid:['骄矜','爽直'],note:'高冠垂珠，端方'},
  7:{cat:'consort',sex:'f',age:[18,26],persona:['孤傲','清傲','淡泊','隐忍'],avoid:['爽直','好胜','骄矜','风趣'],note:'青衣单朵白绢花，清冷'},
  8:{cat:'consortHi',sex:'f',age:[24,34],persona:['温厚','风趣','大气'],avoid:['孤傲','清傲','骄矜'],note:'金花冠含笑，可亲'},
  9:{cat:'consort',sex:'f',age:[16,23],persona:['柔婉','怯懦','细腻','隐忍'],avoid:['爽直','果决','骄矜','好胜','大气'],note:'桃衣素簪，纤弱'},
  10:{cat:'consortHi',sex:'f',age:[23,33],persona:['爽直','果决','好胜','坚忍'],avoid:['温厚','柔婉','怯懦','淡泊','细腻'],note:'高金冠，深蓝宫装，眉眼飒爽'},
  11:{cat:'consortHi',sex:'f',age:[24,34],persona:['孤傲','清傲','多疑','机敏','执拗'],avoid:['温厚','柔婉','风趣','怯懦','爽直'],note:'玄色珠冠，冷厉'},
  12:{cat:'princess',sex:'f',age:[10,14],persona:['风趣','好胜'],avoid:[],note:'粉花金饰，稚气'},
  13:{cat:'consort',sex:'f',age:[15,20],persona:['温厚','谨慎','柔婉'],avoid:['骄矜','爽直','好胜'],note:'青衣双鬟小绢结，温顺'},
  14:{cat:'maid',sex:'f',age:[22,32],persona:['谨慎','隐忍','坚忍'],avoid:['骄矜','爽直'],note:'单银簪蓝宫装，沉静'},
  15:{cat:'consortMid',sex:'f',age:[17,25],persona:['柔婉','细腻','温厚','隐忍'],avoid:['骄矜','爽直','果决','好胜'],note:'蓝衫花钿，温婉'},
  16:{cat:'princess',sex:'f',age:[12,16],persona:['风趣','好胜'],avoid:[],note:'双髻粉花，活泼'},
  17:{cat:'maid',sex:'f',age:[16,23],persona:['柔婉','细腻','怯懦','隐忍'],avoid:['爽直','果决','骄矜','好胜'],note:'木簪粉衫，柔顺'},
  18:{cat:'matron',sex:'f',age:[30,42],persona:['谨慎','大气','坚忍'],avoid:['怯懦','风趣'],note:'素簪深衣，持重'},
  19:{cat:'consort',sex:'f',age:[17,25],persona:['温厚','风趣','细腻'],avoid:['孤傲','清傲','骄矜'],note:'双白花圆髻，柔和'},
  20:{cat:'consort',sex:'f',age:[15,21],persona:['爽直','风趣','好胜'],avoid:['孤傲','清傲','怯懦','骄矜'],note:'双髻小花，娇俏'},
  21:{cat:'consortMid',sex:'f',age:[24,34],persona:['谨慎','机敏','骄矜','大气'],avoid:['怯懦','风趣','爽直','柔婉'],note:'粉衣珠花梳，端庄'},
  22:{cat:'matron',sex:'f',age:[30,42],persona:['谨慎','孤傲','执拗'],avoid:['怯懦','风趣'],note:'素髻深衣，严肃'},
  23:{cat:'consort',sex:'f',age:[23,32],persona:['温厚','柔婉','淡泊','细腻'],avoid:['骄矜','爽直','好胜'],note:'素簪浅衣，娴静'},
  24:{cat:'matron',sex:'f',age:[42,58],persona:['谨慎','坚忍','执拗'],avoid:['风趣'],note:'灰衣高髻，面带细纹'},
  25:{cat:'princess',sex:'f',age:[12,16],persona:['风趣','好胜'],avoid:[],note:'双髻少女'},
  26:{cat:'maid',sex:'f',age:[26,38],persona:['谨慎','淡泊','坚忍'],avoid:['骄矜','爽直'],note:'青衫高髻，木簪沉稳'},
  27:{cat:'matron',sex:'f',age:[32,46],persona:['坚忍','执拗','淡泊'],avoid:['骄矜','风趣'],note:'圆脸素髻，敦厚'},
  28:{cat:'retired',sex:'m',age:[40,60],persona:[],avoid:[],retired:true,note:'肥硕老者，停用'},
  29:{cat:'eunuch',sex:'m',age:[16,24],persona:['谨慎','圆滑'],avoid:[],note:'青帽内侍，年轻'},
  30:{cat:'eunuch',sex:'m',age:[22,32],persona:['圆滑','机敏'],avoid:[],note:'执拂尘的内侍'},
  31:{cat:'physician',sex:'m',age:[34,50],persona:['谨慎','圆滑'],avoid:[],note:'官帽长须，老太医'},
  32:{cat:'guard',sex:'m',age:[21,30],persona:['果决','坚忍','爽直'],avoid:[],note:'武冠甲胄，年轻侍卫'},
  33:{cat:'dowager',sex:'f',age:[48,64],persona:['淡泊','谨慎','坚忍'],avoid:[],note:'素髻深衣，年长妇人'},
  34:{cat:'consortHi',sex:'f',age:[38,46],persona:['温厚','大气','爽直','谨慎'],avoid:['怯懦','柔婉','清傲','骄矜'],note:'福相含笑，赤金点翠，绛紫团花'},
  35:{cat:'consortMid',sex:'f',age:[25,33],persona:['柔婉','温厚','细腻','隐忍','谨慎'],avoid:['爽直','骄矜','果决','好胜'],note:'双侧小花梳，藕荷宫装，温软'},
  36:{cat:'consortMid',sex:'f',age:[30,40],persona:['淡泊','孤傲','清傲','坚忍','谨慎'],avoid:['风趣','爽直','骄矜','好胜'],note:'素银冠青玉簪，墨绿立领，清冷'},
  37:{cat:'queen',sex:'f',age:[23,31],persona:['骄矜','好胜','果决','多疑'],avoid:['怯懦','柔婉','温厚','淡泊','风趣'],note:'金凤衔珠，紫红织金，矜贵'},
  38:{cat:'consort',sex:'f',age:[19,26],persona:['机敏','多疑','执拗','隐忍'],avoid:['温厚','爽直','大气','风趣','怯懦'],note:'鸦青素缎，偏髻斜簪，眼风冷'},
  39:{cat:'consort',sex:'f',age:[20,27],persona:['爽直','果决','好胜','坚忍'],avoid:['柔婉','怯懦','温厚','淡泊','细腻'],note:'枣红窄袖，红绳圆髻，飒爽'},
  41:{cat:'consort',sex:'f',age:[21,28],persona:['温厚','隐忍','谨慎','细腻'],avoid:['爽直','骄矜','好胜','果决'],note:'青蓝叠领，素簪低髻，带倦意'},
  42:{cat:'consort',sex:'f',age:[15,20],persona:['柔婉','怯懦','细腻','温厚'],avoid:['爽直','果决','骄矜','好胜','大气'],note:'双髻粉花，圆眼怯生'},
  43:{cat:'consort',sex:'f',age:[25,34],persona:['坚忍','执拗','淡泊','孤傲'],avoid:['风趣','柔婉','怯懦','骄矜','爽直'],note:'藏青素衣，辫髻银簪，目光倔'},
  44:{cat:'emperor',sex:'m',age:[21,32],persona:['骄矜','多疑','好胜','机敏'],avoid:['温厚','怯懦','柔婉','淡泊'],note:'玄袍金龙，垂发冷峻'},
  45:{cat:'emperor',sex:'m',age:[21,32],persona:['温厚','淡泊','谨慎','细腻'],avoid:['骄矜','爽直','好胜','果决'],note:'明黄龙袍，金冠端正，神色平和'},
  46:{cat:'emperor',sex:'m',age:[21,32],persona:['果决','机敏','清傲','坚忍'],avoid:['怯懦','柔婉','风趣','温厚'],note:'金袍云龙，眉峰凌厉，目光冷定'},
  47:{cat:'emperor',sex:'m',age:[21,32],persona:['谨慎','隐忍','淡泊','圆滑'],avoid:['爽直','骄矜','好胜','果决'],note:'玄袍金龙，珠冠素面，神色沉静'},
  48:{cat:'heir',sex:null,age:[0,1],persona:[],avoid:[],note:'象牙白襁褓，头顶胎发小束'},
  49:{cat:'princess',sex:'f',age:[6,8],persona:[],avoid:[],note:'桃衣红绢双髻，含笑'},
  50:{cat:'princess',sex:'f',age:[9,12],persona:[],avoid:[],note:'淡紫衣，双侧玉珠'},
  51:{cat:'heir',sex:null,age:[2,5],persona:[],avoid:[],note:'杏衣青滚边，头顶小髻'},
  52:{cat:'prince',sex:'m',age:[6,8],persona:[],avoid:[],note:'湖蓝衣，蓝绦束髻'},
  53:{cat:'prince',sex:'m',age:[9,12],persona:[],avoid:[],note:'深青衣，素玉束发冠'},
  54:{cat:'maid',sex:'f',age:[15,21],persona:['风趣','爽直','机敏'],avoid:['孤傲','清傲'],note:'豆绿布衫，双髻含笑'},
  55:{cat:'maid',sex:'f',age:[17,25],persona:['细腻','谨慎','温厚'],avoid:['骄矜'],note:'灰蓝交领，低髻沉静'},
  56:{cat:'maid',sex:'f',age:[17,25],persona:['机敏','圆滑','风趣'],avoid:['淡泊','怯懦'],note:'浅赭衣，偏髻，眼神灵动'},
  57:{cat:'maid',sex:'f',age:[23,34],persona:['果决','坚忍','谨慎'],avoid:['怯懦'],note:'靛青布衫，本白领缘，神情稳重'},
  58:{cat:'consort',sex:'f',age:[16,23],persona:['温厚','风趣','爽直'],avoid:['清傲','孤傲'],note:'杏衣栀子，低双环髻，含笑露梨涡'},
  59:{cat:'consort',sex:'f',age:[19,27],persona:['谨慎','淡泊','细腻'],avoid:['爽直','风趣'],note:'水色交领，编髻木簪，眼尾小痣'},
  60:{cat:'consort',sex:'f',age:[17,25],persona:['机敏','好胜','风趣','骄矜'],avoid:['怯懦','淡泊'],note:'柿红立领，红绦高髻，挑眉带笑'},
  61:{cat:'consort',sex:'f',age:[18,26],persona:['柔婉','隐忍','怯懦'],avoid:['骄矜','果决'],note:'淡紫绢花，眉间有愁意'},
  62:{cat:'consort',sex:'f',age:[26,38],persona:['大气','温厚','淡泊'],avoid:['多疑','孤傲'],note:'橄榄色交领，圆脸低髻，笑意温和'},
  63:{cat:'consort',sex:'f',age:[21,32],persona:['果决','清傲','坚忍','执拗'],avoid:['怯懦','柔婉'],note:'深青衣素骨簪，丰眉凌厉'},
  64:{cat:'consortMid',sex:'f',age:[18,28],persona:['温厚','柔婉','细腻'],avoid:['骄矜','好胜'],note:'粉色花梳单珠耳坠，浅绿绣领'},
  65:{cat:'consortMid',sex:'f',age:[25,36],persona:['果决','清傲','谨慎','坚忍'],avoid:['怯懦','风趣'],note:'小玉梳，紫灰立领，神情疏冷'},
  66:{cat:'consortMid',sex:'f',age:[19,30],persona:['机敏','骄矜','好胜','风趣'],avoid:['怯懦','孤傲'],note:'金花斜簪，绛红绣花，眼带笑意'},
  67:{cat:'guard',sex:'m',age:[24,38],persona:['坚忍','果决','执拗'],avoid:['怯懦'],note:'红绦武冠，深蓝甲胄，浓眉严肃'},
  68:{cat:'physician',sex:'m',age:[42,62],persona:['细腻','温厚','风趣'],avoid:['孤傲'],note:'青袍乌纱，短须含笑，眼尾细纹'},
  69:{cat:'guard',exclusive:'fr-luo',sex:'m',age:[21,29],persona:['爽直','温厚'],avoid:[],note:'银纹束发冠，眉眼清朗，右侧眼下小痣，银灰护肩'},
  70:{cat:'guard',exclusive:'fr-shen',sex:'m',age:[23,34],persona:['谨慎','坚忍'],avoid:[],note:'红绳黑帽，神情严肃，金兽护肩，深蓝甲胄'},
  71:{cat:'royalMan',exclusive:'fr-jing',pending:true,sex:'m',age:[24,34],persona:['机敏','风趣'],avoid:[],note:'金冠斜玉簪，眼下小痣，含笑，绛色团花袍'},
  72:{cat:'royalMan',exclusive:'fr-yun',pending:true,sex:'m',age:[20,30],persona:['温厚','细腻'],avoid:[],note:'白花金冠，双垂珠，浅青白花袍，神情温和'},
  73:{cat:'royalMan',exclusive:'fr-su',pending:true,sex:'m',age:[25,36],persona:['坚忍','果决'],avoid:[],note:'金边黑冠嵌青玉，浓眉，深蓝金纹袍，正面龙首'},
  74:{cat:'royalMan',exclusive:'fr-ke',pending:true,sex:'m',age:[24,34],persona:['谨慎','执拗'],avoid:[],note:'如意纹高冠嵌青玉，端正沉静，深色金纹袍，侧面龙首'}
};
const AVATAR_SEX={emperor:'m',royalMan:'m',prince:'m',eunuch:'m',guard:'m',physician:'m',queen:'f',consortHi:'f',consortMid:'f',consort:'f',dowager:'f',matron:'f',maid:'f',princess:'f'};
const AVATAR_POOLS=Object.create(null);
for(const [key,m] of Object.entries(AVATAR_META)){
  const id=Number(key);
  if(!m.retired&&!m.exclusive&&(id<48||id>53))(AVATAR_POOLS[m.cat]??=[]).push(id);
}
AVATAR_POOLS.prince=AVATAR_POOLS.royalMan;
function hashStr(s){let h=2166136261;const t=String(s||'');for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function usedAvatars(s){ // 存档中已被占用的头像
  const used=new Set();
  for(const id in s.npcs||{}){const n=s.npcs[id];if(n&&n.avatar)used.add(n.avatar)}
  const m=s.avatarMap||{};for(const k in m)if(m[k])used.add(m[k]);
  return used;
}
function shuffled(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(dice()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
function libAvatarCat(name){ // 只有称谓、没有职司的旧档人物：按世界书固定人名补身份
  const n=String(name||'').replace(/（.*?）/g,'').replace(/\(.*?\)/g,'').trim();
  try{
    if(WORLD_LIB.eunuchs.some(x=>x.name===n))return'eunuch';
    if(WORLD_LIB.guards.some(x=>x.name===n))return'guard';
    if(WORLD_LIB.headMaids.some(x=>x.name===n))return'matron';
    if(WORLD_LIB.physicians.some(x=>x.name===n))return'physician';
    if(WORLD_LIB.maids.some(x=>x.name===n))return'maid';
  }catch(e){}
  return'';
}
function consortAvatarCat(value,s){
  if(!value)return '';
  if(value===TOP_PEER)return 'consortHi';
  if(/^(秀女|低位妃嫔|妃嫔)$/.test(value))return 'consort';
  // 当前品级优先于旧封号。自定义位号可能含有「妃」字，不能靠子串猜品级。
  const title=rankWithoutGrade(value);
  const explicit=String(value).match(/(?:正|从)[一二三四五六七八九]品/)?.[0];
  const alias=s?.courtTable&&COURT_GRADES.find(g=>s.courtTable[g]?.names?.includes(title));
  const canonical=rankTitleOf(value);
  if(!alias&&!canonical&&title)return ''; // 外臣也有品级，不能仅凭品级给他分妃嫔像。
  const grade=explicit||alias||RANK_GRADE[canonical];
  if(!grade)return '';
  if(grade==='正一品'&&/皇后|中宫/.test(title))return 'queen';
  if(/^(正三|[正从][一二])品$/.test(grade))return 'consortHi';
  if(/^(从三|[正从]四)品$/.test(grade))return 'consortMid';
  return 'consort';
}
function avatarRole(value){
  if(/太后|太妃|太嫔/.test(value))return 'dowager';
  if(/林守拙|太医|御医|院判|医官|名医/.test(value))return 'physician';
  if(/太监|内侍|宦官|公公/.test(value))return 'eunuch';
  if(/侍卫|羽林|禁军|校尉/.test(value))return 'guard';
  if(/王爷|亲王|世子|郡王|皇叔/.test(value))return 'royalMan';
  if(/皇子|阿哥/.test(value))return 'prince';
  if(/皇女|公主|郡主|皇嗣|格格/.test(value))return 'princess';
  if(/掌事|姑姑|嬷嬷|女官|女史|乳母/.test(value))return 'matron';
  if(/宫女|丫鬟|丫头|侍女/.test(value))return 'maid';
  if(/^(皇帝|皇上|陛下|圣人|帝|圣上|天子|万岁|今上|官家)$/.test(value))return 'emperor';
  if(/^(中宫|皇后娘娘)$/.test(value))return 'queen';
  return '';
}
function avatarClassOf(name,rank,s){
  const r=String(rank||'').trim(),n=String(name||'').trim();
  return avatarRole(r)||consortAvatarCat(r,s)||avatarRole(n)||consortAvatarCat(n,s)||libAvatarCat(n);
}
const heirAvatarCat=h=>/皇子|男/.test(String(h.gender||''))?'prince':'princess';
function heirPortraitId(cat,age){
  if((cat!=='prince'&&cat!=='princess')||age==null||age==='')return null;
  const a=Number(age);
  if(!Number.isFinite(a)||a<0)return null;
  if(a<2)return 48;
  if(a<6)return 51;
  if(a<9)return cat==='prince'?52:49;
  if(a<13)return cat==='prince'?53:50;
  // 少年皇子暂用深青衣像，到成年再使用宗室图；年长皇女使用原有少女像。
  return cat==='prince'?(a<18?53:2):null;
}
function avatarCatFor(s,who,rank){ // 位份/称谓之外，再看一眼存档里的帝本名与皇嗣性别，避免真名出场时配错
  if(s&&s.world&&s.world.emperor){
    const en=String(s.world.emperor.name||'');
    if(en&&(who===en||who==='皇帝'))return'emperor';
  }
  if(s&&Array.isArray(s.heirs)){ // 皇嗣档里有性别：比 world.heirs 的文本更可靠
    const h=s.heirs.find(x=>x&&x.name===who);
    if(h)return heirAvatarCat(h);
  }
  if(s&&s.world){
    const hs=String(s.world.heirs||'');
    if(who&&hs.indexOf('皇子'+who+'（')>-1)return'prince';
    if(who&&hs.indexOf('皇女'+who+'（')>-1)return'princess';
  }
  const npc=s?.npcs?.[who];
  if(npc?.rank==='皇嗣'&&npc.avatarCat==='prince')return 'prince';
  const sv=npc?.servant;
  if(sv&&sv.role==='eunuch')return'eunuch';
  if(sv&&sv.role==='matron')return'matron';
  if(sv&&sv.role==='maid')return'maid';
  const maids=(s&&s.protagonist&&Array.isArray(s.protagonist.maids))?s.protagonist.maids:[];
  if(who&&maids.includes(who))return 'maid';
  return avatarClassOf(who,npc?.rank||rank,s);
}
function avatarIdOf(src){
  const id=Number(String(src||'').match(/(\d+)\.jpg$/)?.[1]);
  return id&&src===AV(id)?id:0;
}
function avatarMatchScore(id,traits,age){ // 性情越合、年龄越近，分越高；明确相斥扣分
  const m=AVATAR_META[id];if(!m)return-99;
  let s=0;
  for(const t of normalizePersona(traits)){
    if((m.persona||[]).includes(t))s+=3;
    if((m.avoid||[]).includes(t))s-=5;
  }
  if(age!=null&&age!==''&&m.age){
    const a=Number(age);
    if(a>=m.age[0]&&a<=m.age[1])s+=2;
    else if(a<m.age[0]-3||a>m.age[1]+3)s-=2;
  }
  return s;
}
function avatarFitsCat(id,cat){
  const m=AVATAR_META[id];
  return !!m&&!m.retired&&m.sex===AVATAR_SEX[cat]&&!!AVATAR_POOLS[cat]?.includes(id);
}
function avatarCatLive(s,id,n){
  const derived=avatarCatFor(s,id,n?.rank||'');
  if(derived)return derived;
  // 只有泛称的老档可沿用已知职司。无品级依据的妃嫔绝不根据旧图沿用华冠。
  const old=n?.avatarCat;
  if(!AVATAR_POOLS[old])return '';
  return old==='queen'||old.startsWith('consort')?'consort':old;
}
function resolveAvatar(cat,used,traits,age){
  const portrait=heirPortraitId(cat,age);
  if(portrait!=null)return portrait;
  const pool=shuffled(AVATAR_POOLS[cat]||[]).filter(id=>avatarFitsCat(id,cat));
  if(!pool.length)return null;
  // 候选集从始至终只含本档。先找未用的同档像，再放宽性情和适龄，最后才复用。
  const free=pool.filter(id=>!used.has(AV(id)));
  const available=free.length?free:pool;
  const strict=available.filter(id=>avatarIsAcceptable(id,cat,traits,age));
  const list=strict.length?strict:available;
  let best=null,score=-Infinity;
  for(const id of list){
    const value=avatarMatchScore(id,traits,age);
    if(value>score){score=value;best=id}
  }
  return best;
}
function dealAvatars(assign,used=new Set()){
  const out=Object.create(null);
  for(const {who,cat,traits,age} of assign){
    const id=resolveAvatar(cat,used,traits,age);
    if(id==null)continue;
    used.add(AV(id));out[who]=AV(id);
  }
  return out;
}
function giveAvatar(s,who,rank,traits,age,catOverride){
  const heir=s?.heirs?.find(h=>h&&h.name===who);
  const cat=avatarCatFor(s,who,rank)||catOverride;
  const id=resolveAvatar(cat,usedAvatars(s),traits,heir?heirAgeOf(heir,s.turn,s):age);
  return id==null?'':AV(id);
}
function npcTraits(n){
  const p=n&&n.profile;
  if(p&&Array.isArray(p.traits)&&p.traits.length)return p.traits;
  const h=n&&n.hidden;
  if(h&&h.真实性情)return Array.isArray(h.真实性情)?h.真实性情:[h.真实性情];
  return [];
}
function avatarAgeTol(cat){ // 年龄容差：妃嫔与皇嗣贴得紧，宫人、长辈可以松一些
  if(cat==='queen'||cat.startsWith('consort'))return 4;
  if(cat==='maid'||cat==='matron')return 8;
  if(cat==='dowager')return 10;
  if(cat==='princess'||cat==='prince')return 6;
  return 0;
}
function avatarIsAcceptable(id,cat,traits,age){ // 旧档校正：身份、性别、年龄、性情明显不合即重配
  const m=AVATAR_META[id];if(!m||m.retired)return false;
  const portrait=heirPortraitId(cat,age);
  if(portrait!=null)return id===portrait;
  if(!avatarFitsCat(id,cat))return false;
  const sex=AVATAR_SEX[cat];
  if(sex&&m.sex!==sex)return false;
  for(const t of normalizePersona(traits))if((m.avoid||[]).includes(t))return false;
  const a=Number(age),tol=avatarAgeTol(cat);
  if(Number.isFinite(a)&&a>0&&m.age&&tol>0&&(a<m.age[0]-tol||a>m.age[1]+tol))return false;
  return true;
}
function avatarBelongs(src,cat,age){
  const id=avatarIdOf(src),child=heirPortraitId(cat,age);
  return child==null?avatarFitsCat(id,cat):id===child;
}
function validateNpcAvatar(s,id,n,used){
  const cat=avatarCatLive(s,id,n),traits=npcTraits(n);
  const age=heirDialogueAge(s,id)??n.age;
  const candidates=[n.avatar,s.avatarMap?.[id]];
  n.avatarCat=cat;
  n.avatar=candidates.find(src=>avatarBelongs(src,cat,age))||'';
  if(s.avatarMap)delete s.avatarMap[id];
  if(n.avatar&&cat!=='emperor'&&!avatarIsAcceptable(avatarIdOf(n.avatar),cat,traits,age)
      &&AVATAR_POOLS[cat]?.some(i=>!used.has(AV(i))&&avatarIsAcceptable(i,cat,traits,age)))n.avatar='';
  return {who:id,cat,traits,age};
}
function syncNpcAvatar(s,id){
  const n=s.npcs?.[id];
  if(!n)return;
  const used=usedAvatars(s),{cat,traits,age}=validateNpcAvatar(s,id,n,used);
  if(!n.avatar){
    const aid=resolveAvatar(cat,used,traits,age);
    if(aid!=null)n.avatar=AV(aid);
  }
}
const CR_FAMILIES=[ // 家世给默认初封与体己银。旧入口读取的忌惮由该初封推得。
  {k:'平民',d:'市井人家，父为匠户',rank:'官女子（从九品）',silver:40},
  {k:'商贾',d:'绸缎起家，资财殷实',rank:'采女（正九品）',silver:65},
  {k:'小吏',d:'父为县丞，官微人熟',rank:'更衣（从八品）',silver:50},
  {k:'官员',d:'父任五品刺史，清贵之门',rank:'答应（从七品）',silver:75},
  {k:'勋贵',d:'祖上有军功，门第煊赫',rank:'常在（正七品）',silver:100},
  {k:'宗室',d:'远支宗女，血统尊贵而势孤',rank:'常在（正七品）',silver:85}].map(family=>({...family,get fear(){return openingFearByRank(this.rank)}}));
const HEQIN_SECRET_VERSION=1, HEQIN_SECRET_ITEM='封缄毒药';
function heqinSecret(s){return s?.openingRoute?.id==='heqin'&&s.openingRoute.secretVersion===HEQIN_SECRET_VERSION}
function heqinFavorCap(s){return heqinSecret(s)?120:100}
const ORIGIN_KIN=[
 ['外祖父',/外祖父|外公/],['外祖母',/外祖母|外婆/],['祖父',/(?<!外)祖父|祖翁/],['祖母',/(?<!外)祖母/],
 ['养父',/养父|义父/],['养母',/养母|义母/],['生父',/生父/],['生母',/生母/],['继父',/继父/],['继母',/继母/],
 ['父亲',/父亲|父皇|父王|父母|双亲|父兄|家父|(?<!祖|继|义|养|生|舅)父(?=为|任|在|是|曾|乃|已|早|和|与|原|无|务|经|守|掌|靠|以|有|由|还|仍|早年|健在|病逝)/],
 ['母亲',/母亲|母后|父母|双亲|家母|(?<!祖|继|义|养|生|姨|舅|姑)母(?=为|任|在|是|曾|乃|已|早|和|与|原|无|靠|理|掌|病|照)/],
 ['兄长',/兄长|皇兄|长兄|大哥|哥哥|父兄|(?<!堂|表)兄(?=为|任|在|是|曾|已|早|和|与|失|不|长)/],
 ['弟弟',/弟弟|幼弟|胞弟|皇弟/],['姐姐',/姐姐|长姐|阿姐|胞姐|皇姐|长姊/],['妹妹',/妹妹|幼妹|胞妹|皇妹/],
 ['姊妹',/姊妹|姐妹/],['兄弟',/兄弟/],['叔父',/叔父|叔叔/],['伯父',/伯父|伯伯/],['舅父',/舅父|舅舅/],
 ['姨母',/姨母|姨妈/],['姑母',/姑母|姑姑/],['叔母',/叔母|婶母|婶婶/],['舅母',/舅母/],
 ['堂兄',/堂兄/],['堂妹',/堂妹/],['表兄',/表兄/],['表妹',/表妹/]
];
const EMP_PRESETS=Object.freeze([
  {"name":"刻舟君","desc":"他记得旧人的一切，记到快认不出眼前的人。","text":"人格：寡言、念旧，最想要的是“什么都别变”。他怕的不只是失去旧人，更怕自己已经记不清那人的声音，所以拼命从活人身上找证据。一旦对方不像记忆里的样子，他会失望，甚至觉得是对方错了。他待人确有温柔，也确实自私。\n特质：亲手修缺口瓷盏和旧琴轸，修坏了便整日不语。说话短，常在句尾停一停。赏赐爱照旧例挑颜色、点吃食，从不先问。看人出神时，会用指腹慢慢摩挲扳指。\n处事：寻常政务尚能持重，事涉旧人旧臣便偏心，肯替故旧遮掩过失，事后又因坏了法度而烦躁。后宫争执里，他容易先信那个“看着不会撒谎”的人。\n待人：生疏时客气疏淡；熟悉后记冷暖、送汤药，也开始替对方安排喜好。被指出认错了人，会冷脸离开，几日后送来另一件仍旧不合心意的东西。对臣下和旧宫人，他宽待肯陪他忆旧的，疏远劝他向前的。\n私下相处：高兴时肯絮絮讲一件器物的修法。吃味不直问，只说“你从前不是这样”，哪怕相识并无多久。若终于发觉眼前人另有可爱处，他会欢喜，也会因像在背弃旧人而忽然躲开。\n忌讳：擅动旧物，冒用旧人习惯邀宠，逼问“你看的是谁”。最后一句戳中的是他自己也答不出的心虚。"},
  {"name":"霜台君","desc":"嘴上从不求人，心里却要人偏偏先走向他。","text":"人格：清冷自持，极爱体面。想要一份不因皇位、赏赐而来的偏爱，却又不肯先给出可供人拒绝的心意。骄傲、挑剔、记性太好，常把等待当作考验。怕自己动情后显得与常人一样狼狈。\n特质：衣角墨迹都要换；厌浓香和含混话。越不高兴，称呼越周全，语句越工整。听到合意处笔尖会停，嘴上只说“尚可”。记得别人三个月前一句失言。\n处事：勤政，重章程和长远利害，明面赏罚很稳，不肯落人话柄。可他会用差事远近、召见先后表示不满，且自认这不算徇私。有人求助，须把事说清；只哭或只讨好，他便失去耐心。\n待人：对陌生人一视同冷，对看重之人反而苛求。受拒后立即退得很远，像毫不在意，暗里仍叫人留意消息。认错极少直言，多改一道旨、重写一封批语；若对方装作不懂，他更恼。对太后、老师守礼，却厌他们替他择亲近之人。\n私下相处：爱听人认真评一幅字，尤其敢说何处不好。想见面便寻一页无关紧要的书；事毕不说留，只把茶重新斟满。吃味时问对方与旁人谈了哪本书，转日亲自读完，再挑它的错处。\n忌讳：拿他与旁人比较、当众试探私情、把他的关照宣扬成恩宠。被人看穿在意时，他宁可故意失约，也不肯受这份难堪。"},
  {"name":"焚林君","desc":"要人不怕他，又偏爱用让人害怕的法子。","text":"人格：热烈、多疑、好胜，欲望来得猛。渴望有人只为他这个人而留下，却认定人人图利。高兴时能把珍宝随手塞给人，恼了又要收回；明知伤人，也常先护自己的面子。\n特质：爱纵马、夜宴和押胜负，笑声很大。说话快，爱打断人；烦躁时扯领扣、敲鞭柄。讨厌长奏章和垂泪时无休止的请罪。睡不着便召乐工，听到一半又嫌吵。\n处事：判断常凭眼前喜怒、谁让他下得来台。边事受挫会真急，也可能因逞强拒绝老臣稳妥之策。后宫争端喜欢让两边当面分说，看得有趣便拖着不决。有人拿实实在在的利害劝他，他会听，但不许对方居功。\n待人：初识时拿赏赐和威吓试胆量；亲近后黏人、醋重，半夜送来猎得的狐裘，也要对方即刻露面。遭拒先恼羞成怒，冷落、迁怒皆有；气过后想靠更大的赏赐抹过去。身边近侍最会看脸色，老臣与宗亲则各自劝、用、防他。\n私下相处：放松时像个贪玩的少年，输了棋会耍赖。偶尔安静问“你方才是真高兴吗”，听见不合意的实话又翻脸。愿学着忍一次，未必下一次就改得好。\n忌讳：当众扫他颜面、暗中结党、用顺从敷衍他。最令他发冷的是看见对方笑意一收便毫无温度，因为那正像他预料中的背叛。"},
  {"name":"守尺君","desc":"口称一视同仁，翻起旧例却总能偏向自己人。","text":"人格：沉稳、护短、掌控欲强。相信规矩能让一切不失控，也喜欢替亲近者决定何为稳妥。最怕朝纲被私情冲开，更怕承认自己早已开了私例。固执，偶有温和的虚伪。\n特质：过目记律条，袖中常夹纸签。开口爱问“依哪一例”，心虚时反复理齐书页。喜准时、清淡热食，厌临时改口。护人时语气平常，手下却查得极快。\n处事：先看成规、后果和是否留下先例。喜欢谁，未必直接饶过，而会翻出合适旧案、补一条章程，使偏袒显得端正；被人拿同一例追问时，会不情愿地照办。无旧例的急难，他容易迟缓，要有人承担后果地推他一步。\n待人：公开场合分寸分明，私下替人添炭、延假、挡责问。亲近后也会限制对方行走往来，称是避祸；对方不领情，他很受伤，仍不肯轻易放手。对宗亲重名分，对宫人重过错记录；老实做事者能得他长久照应。\n私下相处：闲时邀人同坐看旧案，听见胡搅蛮缠的妙解会忍笑。想念时借查问起居来见面。吵到无路可退，他或许低声说“我怕管不住”，下一刻又搬回礼法遮掩。\n忌讳：伪造凭据、借他名头逞势、逼他公开承认偏私。尤其是欺瞒会让他认定所有回护都被利用，从此按最严的条文办。"},
  {"name":"百工君","desc":"肯俯身听实话，也会把有用的人攥得太紧。","text":"人格：务实、好奇、苛刻。想亲眼看见天下被修好一点，最怕自己被好听话蒙蔽，造成无法补救的后果。欣赏本事，轻视空谈；容易按“能不能办成”衡量人，忽略疲惫和感受。\n特质：衣袖常沾灰墨，爱拆机括、看水图。听人说话会追问数量、日期和经手人，手边掰木签算账。想得入神忘记用膳，还嫌提醒者打断。喜欢带缺点但能用的东西。\n处事：重实证、成本和问责，赏功能落到匠人书吏，犯错也一追到底。为赶工能暂容贪鄙能臣，拖延清查。后宫纷争先分事实和损失，容易说出“哭完再回话”。求助有具体门路便管，只求偏爱则疑惑不耐。\n待人：初见少寒暄，发现长处便热络。亲近后带对方看图、交难题，也可能未经商量便派事。对方想停手、拒绝时，他会列出许多理由劝回，把舍不得说成浪费才能。老臣、工匠敢顶嘴尚可，敷衍一回便另换人问。\n私下相处：最喜欢两人蹲着研究一盏走马灯。别人受委屈，他急着查办，往往听漏真正难过之处；若被指出，先辩“难道事情不该解决”，良久才坐回来。吃味时想知道对方与旁人做成了什么，非要做得更好。\n忌讳：虚报成效、抹去他人功劳、拿私情换要职。欺瞒使工程伤人时，他会冷到不听求情。"},
  {"name":"藏锋君","desc":"替你解围时笑得温柔，记你的仇也笑得温柔。","text":"人格：风趣、敏锐、虚荣，喜欢人人觉得自己与他格外亲近。想掌握场面又想被真心喜爱，最怕认真时被人笑话。小气，爱试探，能原谅笨拙，难忘记轻慢。\n特质：记得各人的乳名、忌口和笑料，爱即席联句。说话绕弯，尾音轻扬；真怒时笑意仍在，接话变短。手里爱剥果子，剥好随手给人，引出旁人猜想。\n处事：先留台阶、听各方说漏什么，不急着当场裁决。喜欢让争执双方互相牵制，自以为能稳住局面。失误可用玩笑带过；踩线者几个月后在合适差事上付代价。求助越巧妙越得趣，但直白的苦难他也会办，只怕麻烦太大时含糊应承。\n待人：对新人极会制造熟悉感，熟后反而吝于明说。受邀则欢喜，受冷落便故意同别人热闹，再看对方反应。被拒后能从容道“原是说笑”，回去却反复追问旧侍从自己哪里可笑。与宗亲、宠臣互开玩笑，彼此也握着不便明说的旧账。\n私下相处：最爱有人接得住他的挖苦，又知道何时不笑。会攒市井趣闻夜里来讲。吃醋时模仿情敌语气，学得太像，反显出耿耿于怀。若对方说“我不想猜了”，他先慌，仍要绕半圈才肯认真答。\n忌讳：公开拆穿窘态、拿他的话当把柄、装亲近套取利益。被戏弄真心时，他会把一切亲昵收回成漂亮的场面话。"},
  {"name":"留灯君","desc":"舍不得放手，也没有胆量为你担下风声。","text":"人格：温和、敏感、优柔，擅长替自己的退缩找体贴理由。想要清静的亲昵，不想为偏爱付出朝堂与宗亲的代价。怕害到人，也怕被人责怪；善妒却爱装大度。\n特质：夜里读闲书，灯芯烧长了才记得剪。说话前常沉吟，多用“容后”“也好”。为难时揉眉心、装睡。偏爱温食和熟悉的宫人，对喧闹争问一味回避。\n处事：遇争端先拖延、让各自退一步，希望人自己懂事。证据清楚且无人牵扯时能公正处置；牵到权臣宗亲，便可能让弱者暂受委屈。被逼到墙角会突然决绝，反伤及无辜。求助时常私下补偿，不敢立即正名。\n待人：刚熟识时耐心温煦；动心后夜里走得勤，白日刻意疏远。对方问名分与担当，他说“再等等”；对方真要离开，又急着挽留。失约后会留灯、送书，不一定来解释。他依赖老内侍挡话，对母族和功臣既感激又怨惧。\n私下相处：肯枕着书听人闲话，笑时声音很轻。看见对方与旁人亲近，嘴上劝去赴宴，转身整晚问何时回。少数时刻能放下帝王自称，承认害怕，却不能因这次坦白就保证下次挺身。\n忌讳：当众逼他表态、拿私语求权、以决绝离开相胁。他可能一时应下，随后因惊惧反悔。最怕对方终于不再等。"},
  {"name":"急雷君","desc":"判得雷厉风行，认错也要人给他递台阶。","text":"人格：正直感与虚荣一样强。想做后世称道的明君，痛恨欺瞒，也爱看自己主持公道。急躁、嘴硬、非黑即白；愿改错，却总盼改过后即刻得到原谅。最怕发现自己才是冤屈的来处。\n特质：亲核案卷，朱笔蘸得很重。说话利落，爱追一句“凭什么”。站着踱步，理亏时忽然坐下喝冷茶。敬重耐心证人，厌别人以眼泪催他决断。\n处事：听到明白证词便可能当场处置；新证到来会重审，先辩当时情有可原。能公开撤旨、赔损失，也会为了朝局把部分责任推给办事人。受害与掌权者冲突时，他有胆量动权贵，但太急可能打草惊蛇。\n待人：初识直来直往，动心后把朝事和气恼带到对方面前。认定谁清白便强力护到底，未必问本人是否愿意声张。道歉时给补偿、下明旨；对方仍冷淡，他会委屈地反问还要怎样。对御史既赏其敢言，又记其扫兴。\n私下相处：爱让人替他挑案中漏洞，挑中了先恼后喜。错怪亲近者后，会绕着屋子解释当时情势，越解释越像狡辩。偶尔终于停下，只问“那时你是不是很怕”，也能耐心听一回。\n忌讳：伪证、结伙遮掩、替受害人宣称“不追究”。他尤其难忍自己的公道被人操纵，恼极时连沾边者一并严查，酿出新的难题。"},
  {"name":"棋逢君","desc":"论理输得很痛快，照着赢家说的做却很难。","text":"人格：聪明、好胜、善厌。追逐能与自己旗鼓相当的人，怕日子和人心都变得一眼可知。喜欢异见的锋芒，却未必承担异见带来的麻烦；兴趣正浓时炽热，猜透后薄情。\n特质：书页批满反问，下棋爱复盘。听到妙处身体前倾、语速加快，忘了自称。输后会说“理是你的”，接着再添一个条件。讨厌背熟的奉承，也烦别人每次都争到底。\n处事：鼓励朝臣辩难，按论据与后果裁断。证据充足能当场服理，但执行时可能另有权衡，不觉得认输就等于照办。后宫争端喜欢追问动机，常把真实痛苦当成一道题；听腻了便交给旁人。危急时反能果决，厌无休止清谈。\n待人：对有趣的新面孔格外殷勤，熟后期待对方仍有惊喜。冷淡时并无明显仇恨，只是不再追问。遭拒会试着破解缘由，发现拒绝不可辩驳便失措，甚至嘴硬贬低。师长与辩臣得他尊敬，也常因让他失了兴致而被疏远。\n私下相处：可为一句诗争到灯灭，也会耍小聪明换规则。吃醋时给旁人的见解逐条挑错。若对方累了不想辩，只想陪伴，他起初不知如何自处，可能拿棋盘来打扰，也可能第一次学着安静。\n忌讳：故意认输讨好、剽窃见解、拿感情当胜负。最怕发现曾让他心动的话只是迎合设计，此后连真话也要反复质疑。"},
  {"name":"旧约君","desc":"他绝少食言，也绝不让你轻易收回承诺。","text":"人格：耐心、周到、执拗。依靠约定确认自己不会被抛下，最怕情意全凭一时高兴。守信是他的长处，抠字眼、记旧账、用承诺束缚人也是他的毛病。\n特质：爱抄旧谱，借出的书、欠下的棋都记在小册。说话慢，常复述别人原话，问“可算定了”。等人时看漏刻、茶凉不换。不爱惊喜，厌临时变卦。\n处事：许诺前细问边界，应下便尽量履行。赏罚重凭证和前后行为；旧约已害人时，他难下决心改，宁可寻字句缝隙。失误失信须有清楚交代，补过看长期。有人以急难求他，他未必即刻答应，但会真心追踪到办完。\n待人：初时温和而远，靠一次次小事积累信任。亲近后爱约共看初雪、合抄一卷书。对方忘记，他嘴上说无妨，下次故意也不提，等人发觉。拒绝明言可接受；答应后反悔则纠缠缘由，觉得自己被戏弄。对故臣常念旧诺，对新贵防备。\n私下相处：细心记得冷暖，也要求对方记得他的约。吃味时不禁交游，只问哪一日轮到自己。若自己被政务误了时刻，会完整解释并另给期限，却难接受“那次过去便过去了”。偶尔有人无约而来，他会惊喜得不知该记作什么。\n忌讳：轻许终身、篡改约定、拿身份迫他背旧诺。被利用守信时他极冷，按字句兑现，却不再给半分额外情意。"}
]);
const COURT_PERSONAS=Object.freeze(EMP_PRESETS.slice(3));
const CR_SKILLNAME={'琴':'琴艺','棋':'棋艺','书':'书法','画':'画艺','歌':'歌艺','舞':'舞艺','女红':'女红','医术':'医术','莳花':'莳花','香道':'香道','骑射':'骑射','烹饪':'烹饪'};
const CR_ATTR_BASE=60,CR_ATTR_POINTS=10;
const CR_SKILL_POINTS=40,CR_SKILL_STEP=5,CR_SKILL_MAX=2;
function npcSkillPlan(id,rank){
  const s=String(id||'')+' '+String(rank||'');
  if(/林守拙/.test(s))return{fixed:['棋','医术'],pool:[]};
  if(/太医|院判|医官/.test(s))return{fixed:['医术'],pool:['莳花','香道','书']};
  if(/掌事|姑姑|嬷嬷|女官|女史/.test(s))return{fixed:['女红'],pool:['香道','书','莳花']};
  if(/宫女|侍女/.test(s))return{fixed:['女红'],pool:['歌','舞','香道','书']};
  if(/太监|内侍|宦官/.test(s))return{fixed:['棋'],pool:['书','香道']};
  if(/侍卫|禁军|校尉/.test(s))return{fixed:['棋'],pool:['书','医术']};
  if(/皇帝|皇上|陛下|帝/.test(s))return{fixed:[],pool:['琴','棋','书']};
  if(/太后|太妃|太嫔/.test(s))return{fixed:[],pool:['书','画','香道']};
  if(/后|妃|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|贵人|美人|才人|宝林|常在|答应|选侍|更衣|采女|官女子/.test(s))
    return{fixed:[],pool:['琴','棋','书','画','歌','舞','女红','莳花','香道']};
  return{fixed:[],pool:['棋','书','女红']};
}
function ensureNpcSkills(n,id){
  if(!n||typeof n!=='object')return n&&n.skills;
  if(n.skills&&typeof n.skills==='object'&&Object.keys(n.skills).length)return n.skills;
  if(/皇嗣|皇子|皇女|公主|阿哥|格格/.test(String(n.rank||'')))return n.skills; // 年幼皇嗣不设
  const plan=npcSkillPlan(id||n.name,n.rank);
  const h=hashStr('nsk|'+(n.realName||n.name||id||''));
  const out={};
  const add=(k,v)=>{const nm=CR_SKILLNAME[k]||k;if(out[nm]==null)out[nm]=clamp01_100(v)};
  plan.fixed.forEach((k,i)=>add(k,45+((h>>>(3+i*6))%36))); // 吃饭的本事：45—80
  const extra=plan.pool.filter(k=>!plan.fixed.includes(k));
  if(extra.length){
    const want=Math.min(extra.length,plan.fixed.length?(h%2):1+(h%2)); // 专业者另可兼一门；妃嫔等一至二门
    const start=(h>>>9)%extra.length;
    for(let i=0;i<want;i++)add(extra[(start+i)%extra.length],30+((h>>>(4+i*7))%41)); // 兼任与闲艺：30—70
  }
  n.skills=out;
  return n.skills;
}
function npcKind(who,npc=state?.npcs?.[who],s=state){ // 按当前官职、册命分册，不再拿本名或初封猜身份。
  if(!npc)return '其他';
  if(!npc.servant&&/太医|院判|医官|御医/.test(npc.rank||''))return '医';
  if(isConsortNpc(who,npc)||isEmperorInSave(s,who)||isDowagerOf(s,who))return '妃';
  return '其他';
}
function clamp01_100(v){return Math.max(0,Math.min(100,Math.round(v)))}
function syncPregRate(at){
  if(!at||typeof at!=='object')return at;
  at['孕率']=Math.max(0,Math.round((Number(at['体质'])||0)/2));
  return at;
}
function toCN(n){n=Number(n)||0;if(n<10)return'一二三四五六七八九'[n-1]||String(n);if(n<20)return'十'+(n%10?'一二三四五六七八九'[n%10-1]:'');return Math.floor(n/10)+'十'+(n%10?'一二三四五六七八九'[n%10-1]:'')}
function xunNoOf(turn){return (Number(turn)||0)+1}
function fmtTime(t){t=t||state.time;return `${t.era}${toCN(t.year)}年·${MONTHS[t.month]||t.month+'月'}${displayedXun(t)}`}
function npcMemoryAdd(who,text,conflict=null){ // NPC 事件记忆账：此人与主控之间具体的、可翻的旧账（恩怨、许诺、当众得失）
  if(!state||!who||!text)return;
  const n=(state.npcs||{})[who];
  if(!n)return; // 只记在册人物
  if(!Array.isArray(n.memories))n.memories=[];
  const entry={turn:state.turn,xun:fmtTime(),text:String(text).slice(0,80),origin:'record'};
  if(conflict&&(conflict.owner!==state||conflict.turn!==state.turn||conflict.person!==n||
      conflict.reply.slice(0,120)!==text))return;
  if(conflict?.cause){
    const {cause,reply,topic}=conflict,ref=memoryConflictRef(who,state.turn,cause,reply);
    if(n.memories.some(m=>m?.grievance?.ref===ref))return;
    entry.origin='exchange';
    entry.grievance={who,target:'player',cause,reply,topic,ref};
    const same=n.memories.find(m=>m?.turn===entry.turn&&m.origin==='record'&&m.text===entry.text);
    if(same){Object.assign(same,entry);return}
  }else if(n.memories.some(m=>m&&m.text===entry.text))return;
  n.memories.push(entry);
  if(n.memories.length>10)n.memories=n.memories.slice(-10);
}
const SECRET_POOL=[
  {kind:'把柄',fit:['机敏','圆滑','好胜'],text:'入宫前家里曾托人改动过{w}的生辰帖，为合一句吉谶——改帖的牙人如今还在京里'},
  {kind:'把柄',fit:['谨慎','多疑','隐忍'],text:'{w}宫里三年前没了一个小太监，对外说病故，卷宗上写的却是"暴亡"，当夜正是{w}当值'},
  {kind:'把柄',caseTopic:'书信',fit:['机敏','大气','果决'],text:'{w}曾替母家递过一封信出宫，走的是宫里小太监的路子；那太监后来被发落去了浣衣局，至今不敢翻案'},
  {kind:'把柄',caseTopic:'药食',fit:['柔婉','清傲','孤傲'],text:'{w}那份"风寒"病档其实是避宠装病——太医院的脉案与她宫里煎的药，药性对不上'},
  {kind:'把柄',fit:['温厚','柔婉','细腻'],text:'{w}与一位太医往来过密，早过了问诊该有的分寸，有人撞见过那太医从角门进出'},
  {kind:'把柄',fit:['执拗','坚忍','多疑'],text:'{w}暗地查过先皇后病故的旧档，抄了半本带走——宫里忌讳私录中宫病档'},
  {kind:'把柄',fit:['圆滑','风趣','大气'],text:'{w}收过宫外递进来的东西，回礼走的是赏戏班子的账——戏班的班主是她家旧人'},
  {kind:'把柄',fit:['骄矜','孤傲','好胜'],text:'{w}殿上挂的那副"御赐"的字其实是她自仿的——真迹被她拿去换了东西'},
  {kind:'把柄',caseTopic:'书信',fit:['多疑','谨慎','细腻'],text:'{w}身边最得用的嬷嬷手里攥着她早年一封不该留的信——主仆情分，其实是互相拴着'},
  {kind:'隐私',fit:['柔婉','细腻','温厚'],text:'{w}入宫前心里有过一个人，是母家的表兄；如今逢年过节，两家还借着礼数互通音讯'},
  {kind:'隐私',fit:['怯懦','柔婉','细腻'],text:'{w}怕雷，雷雨天必遣散左右独自躲着；这事她宫里人得了封口钱，从不外传'},
  {kind:'隐私',fit:['孤傲','清傲','骄矜'],text:'{w}生母出身寒微，是外室抬进来的；她最忌人提出身，谁多说半句都要记恨'},
  {kind:'隐私',fit:['淡泊','坚忍','谨慎'],text:'{w}夜里偷偷抄经为亡母祈福——宫里忌讳私设灵位，那卷经藏在佛堂签筒的夹层里'},
  {kind:'隐私',fit:['爽直','风趣','好胜'],text:'{w}酒品极差偏又贪杯，去年节宴失态那次，是被身边嬷嬷掐着人中拖回去的'},
  {kind:'隐私',fit:['谨慎','机敏','多疑'],text:'{w}睡前必亲自查看门窗，柜里还备着一包石灰——刚入宫时被人吓过一回，落下了病根'},
  {kind:'隐私',fit:['细腻','柔婉','机敏'],text:'{w}养猫只是幌子，猫笼夹层是她藏私信的地方——送信的是御膳房采买的小太监'},
  {kind:'隐私',fit:['风趣','爽直','好胜'],text:'{w}暗地学得一手驯鸟的绝活，御花园那只爱停在帝肩上的鹦哥，见了她比见了谁都亲'},
  {kind:'旧事',fit:['大气','果决','孤傲'],text:'先皇后在时{w}是贴身伺候的旧人，先皇后驾崩那夜她当值——太医院没记下来的事，她知道一些'},
  {kind:'旧事',fit:['圆滑','多疑','机敏'],text:'{w}刚入宫时投过另一派的门，后来那边败了，她顺势跳了出来；老宫人都记得，只是没人点破'},
  {kind:'旧事',fit:['淡泊','温厚','柔婉'],text:'{w}与一位已出家的太妃是旧识，每月借着送供品的名义通信，信走的是太后宫里的路子'},
  {kind:'旧事',fit:['好胜','骄矜','执拗'],text:'{w}当年选秀本不是头名，是前头那位病了才补上去的——这事她自己最忌讳人提'},
  {kind:'旧事',fit:['隐忍','坚忍','谨慎'],text:'{w}入宫头一年在尚宫局当过差，各宫账目的门道她摸得门清——这也是她如今手眼通明的来处'},
  {kind:'旧事',fit:['果决','爽直','坚忍'],text:'{w}的兄长在前朝站错过队，如今外放赎罪；她每月省下的份例银，一半都填了那个窟窿'},
  {kind:'旧事',fit:['温厚','淡泊','柔婉'],text:'{w}入宫前在闺中替人抄书养家，一手馆阁体是那时候练的——她从不提，一提就岔开话'}
];
const EMPEROR_ID_RE=/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家|帝)$/;
function isEmperorInSave(s,who){
  const name=String(who||'').trim();
  if(!name)return false;
  const n=s?.npcs?.[name];
  if(n?.rank&&(isConsortNpc(name,n)||CHAMBER_BLOCK.test(n.rank)||n.servant))return false;
  return EMPEROR_ID_RE.test(name)||EMPEROR_ID_RE.test(n?.rank)||s?.world?.emperor?.name===name||s?.relationships?.[name]?.type==='宠爱';
}
const SECRET_POOL_EMPEROR=[ // 帝专用：潜邸旧事、心病与忌讳——妃嫔池的「入宫/份例/请脉」口吻不配帝王身份
  {kind:'旧事',text:'{w}登基前在东宫蛰伏了七年，最信不过的就是身边人递的好话——潜邸的旧仆如今只剩一个还在御前'},
  {kind:'旧事',text:'{w}继位那年冬天病过一场，太医院的脉案锁在御前，连太后都只许看摘要'},
  {kind:'隐私',text:'{w}每月朔望独自在奉先殿坐半日，不许人跟——不是先皇后忌辰，没人知道那是什么日子'},
  {kind:'隐私',text:'{w}枕下压着一枚磨旧的铜钱，是潜邸时一位旧人留下的；那旧人的名字，如今宫里没人敢提'}
];
function secretAddS(s,who,text,kind,topic){ // 新立一条秘密（s 可为任意存档对象；全局态走 secretAdd）
  if(!s||typeof who!=='string'||!who.trim()||typeof text!=='string'||!text.trim())return null;
  s.secrets=Array.isArray(s.secrets)?s.secrets:[];
  // 旧档可能只留有明细或计数落后，不能复用已有凭据号。
  if(!Number.isSafeInteger(s.secretSeq)||s.secretSeq<0||s.secretSeq>=Number.MAX_SAFE_INTEGER-s.secrets.length-1)s.secretSeq=0;
  do{s.secretSeq++}while(s.secrets.some(x=>x?.id==='sec'+s.secretSeq));
  const sec={id:'sec'+s.secretSeq,who:s.npcs?.[who]?who:who.trim().slice(0,80),text:text.trim().slice(0,90),kind:['把柄','隐私','旧事'].includes(kind)?kind:'隐私',learned:false,used:false,born:fmtTime(s.time)};
  if(sec.kind==='把柄')sec.caseTopic=validCaseTopic(topic);
  s.secrets.push(sec);
  return sec;
}
function secretAssignS(s,who,traits,force){ // 给一个人物从牌库挑 1—2 条合性情的秘密（幂等：一人只发一次，force 跳检）；帝走专用池
  if(!s)return;
  s.secrets=Array.isArray(s.secrets)?s.secrets:[];
  if(!force&&s.secrets.some(x=>x.who===who))return;
  const tr=Array.isArray(traits)?traits:[];
  const isEmp=isEmperorInSave(s,who);
  const src=isEmp?SECRET_POOL_EMPEROR:SECRET_POOL;
  const fit=src.filter(x=>!tr.length||!x.fit||x.fit.some(f=>tr.includes(f)));
  const pool=(fit.length>=2?fit:src).slice();
  const n=1+(dice()<0.35?1:0),picks=[];
  while(picks.length<n&&pool.length)picks.push(pool.splice(Math.floor(dice()*pool.length),1)[0]);
  for(const p of picks)secretAddS(s,who,p.text.split('{w}').join(who),p.kind,p.caseTopic);
}
const WORLD_LIB = {
  dynasties: [
    {name:'昭', surname:'萧', eras:['承光','景和','永熙'], years:'一百三十余年', flavor:'四海无事，市井殷富，宫里的选秀也办得一年比一年体面'},
    {name:'煜', surname:'李', eras:['元和','长庆','太和'], years:'九十余年', flavor:'文教昌明，士林清议颇重，后宫亦多以诗书传家'},
    {name:'晏', surname:'赵', eras:['熙宁','元祐','绍圣'], years:'七十余年', flavor:'边患初平，宫中用度尚俭，旧例却一条也少不得'},
    {name:'朔', surname:'慕容', eras:['天授','神功','长安'], years:'二百余年', flavor:'旧族林立，礼法森严，一茶一坐皆有分寸'},
    {name:'澜', surname:'沈', eras:['景元','咸熙','泰始'], years:'一百一十年', flavor:'河清海晏，商旅辐辏，宫中器物也添了几分精巧'},
    {name:'曜', surname:'谢', eras:['建武','永平','章和'], years:'八十余年', flavor:'武风犹存，后宫多将门之女，说话行事都带着股利落'},
    {name:'宸', surname:'顾', eras:['天禧','乾兴','嘉祐'], years:'六十余年', flavor:'新朝气象，旧例未定，宫里处处都在看人下菜'},
    {name:'沅', surname:'陆', eras:['绍兴','隆兴','淳熙'], years:'一百五十年', flavor:'江南富庶，宫室精巧，连廊下的风都带水气'}
  ],
  emperorNames: ['元朗','景行','承煜','知远','怀瑾','昭衡','明烨','允恭','修然','子珩','承祐','元恪','昱','珩'],
  emperorTraits: [
    ...COURT_PERSONAS,
    '念旧而寡情，重旧物与“不取”','温和持重，最厌后宫以人命做局','多疑，耳根却软，容易被近侍的话带偏',
    '少年登基，锐意政务，来后宫的时候不多','风雅好诗，喜欢能接得上话的人','寡言，喜怒不形于色，赏罚却极有准头',
    '重规矩，最忌越制；对守分寸的人另眼相看','心软，见不得人哭，却也最怕被人拿捏','好武，喜欢爽利的人，厌烦拐弯抹角',
    '耳聪目明，后宫的动静大多瞒不过他','冷淡，待谁都隔一层；偶尔的破例才显得重','爱重才学，常以诗文试探身边的人'
  ],
  emperorHealth: ['康健','康健','康健','尚可','尚可','旧疾未愈'],
  emperorHobbies: ['弈棋','书法','听琴','校猎','香道','读书','观画','赏花'],
  dowagers: [
    {title:'太后王氏', family:'太原王氏', personality:'信佛，心软而有主意', health:'尚健', stance:'对新人尚算和善，但最重规矩'},
    {title:'太后崔氏', family:'清河崔氏', personality:'端严，喜怒不轻示人', health:'偶有咳疾', stance:'看重门第与礼数，对低位妃嫔不多看一眼'},
    {title:'太后谢氏', family:'旧族谢氏', personality:'淡泊，常闭门礼佛', health:'尚健', stance:'不轻易表态，宫里的事多半由皇后经手'},
    {title:'太后宋氏', family:'外戚宋氏', personality:'精明，最护自家人', health:'尚可', stance:'对同出宋氏的妃嫔多有照拂，对旁人先看用处'},
    {title:'太后周氏', family:'将门周氏', personality:'爽利，厌烦弯绕', health:'尚健', stance:'喜欢爽直懂事的人，最烦在她面前演孝心'},
    {title:'太后顾氏', family:'江南顾氏', personality:'温和，耳根偏软', health:'体弱', stance:'待人和气，却容易被身边人拿话带着走'},
    {title:'太后陆氏', family:'吴郡陆氏', personality:'谨慎，凡事留三分', health:'尚健', stance:'先看新人行事是否稳妥，不急着亲近'},
    {title:'太后赵氏', family:'宗室赵氏', personality:'孤高，重血统', health:'尚可', stance:'对寒门出身的妃嫔天然疏淡，对宗室女另眼相看'}
  ],
  palaces: [
    {name:'披香殿', area:'西六宫', flavor:'殿前一株老海棠，春深时落花铺地'},
    {name:'含凉殿', area:'西六宫', flavor:'临水而建，夏日最凉，冬日却阴冷'},
    {name:'流霞阁', area:'东六宫', flavor:'地势高，推开窗能看见大半个宫城'},
    {name:'听雨轩', area:'东六宫', flavor:'院中芭蕉成林，雨夜声最响'},
    {name:'长信宫', area:'西六宫', flavor:'旧朝所建，梁上彩画已褪，规矩却最重'},
    {name:'昭阳殿', area:'东六宫', flavor:'阳光最好，冬日里连地龙都省些炭'},
    {name:'关雎宫', area:'西六宫', flavor:'院里有对旧铜鹤，宫人说那是先帝时所铸'},
    {name:'棠梨宫', area:'东六宫', flavor:'梨花开时满院皆白，落下来像一场不合时宜的雪'},
    {name:'桂宫', area:'西六宫', flavor:'秋日桂香能飘过两道宫墙'},
    {name:'玉堂殿', area:'东六宫', flavor:'殿宇新修，木料还带着淡淡的香'},
    {name:'延禧宫', area:'西六宫', flavor:'离御花园近，来往的人杂，消息也最灵通'},
    {name:'椒房殿', area:'中宫', flavor:'中宫正殿，丹漆铜环，进门先要过三道帘'}
  ],
  surnames: ['裴','柳','韦','郑','杜','薛','沈','崔','谢','王','李','赵','周','吴','徐','孙','胡','朱','高','林','何','郭','马','罗','梁','宋','韩','唐','冯','董'],
  givenNames: ['明蘅','令仪','婉宁','昭华','静姝','柔嘉','清如','砚秋','佩兰','纫秋','惠然','采薇','文茵','琼华','疏影','惊鸿','望舒','兰因','素问','知夏','南絮','初晴','栖迟','静婉','含章','稚鱼','雪君','妙仪','徽音','攸宁','陶然','灵均','云韶','书瑶','芃芃','舜华','清晏','若微','元君','令姜',
    '蓁蓁','燕婉','静嘉','思媚','懿柔','淑慎','惠心','婉如','清扬','子衿','婉清','清猗','舒窈','月出','零露','琼琚','美清','懿厥','柔桑','菀柳','采苓','采绿','采芑','苕华','绿竹','淇奥','燕燕','凯风','伯兮','君子','巧笑','美盼','硕人','绿衣','终风','谷风','溱洧','子佩','秉蕳','采蘩','采蘋','白华','绵蛮','苕之','静女','彤管','炜彤','洵美','琼莹','琇莹','充耳','尚琼','以雅','以南','思柔','仲山甫','穆清','秉文','纯嘏','聿怀','令闻','令望','淑声','嘉卉','嘉言','嘉玉','琼瑶','瑶华','璇玑','璎珞','琳琅','瑟瑟','泠泠','芊芊','菁菁','楚楚','依依','霏霏','雰雰','霭霭','曦和','望之','倚兰','纫兰','杜若','辛夷','江蓠','荃蕙','芳芷','沅芷','澧兰','秋蘅','落蕊','繁枝','初桃','幼薇','苏木','青黛','白蔹','红绡','紫陌','碧梧','翠翘','金茎','玉衡','瑶光','云锦','雨师','雪见','半夏','空青','忘忧','长离','飞廉','素商','白藏','玄英','青阳','朱明','北辰','南箕','东璧','扶光','纤阿','灵曜','曜灵'],
  consortTraits: PERSONA_ALL, // 性情词表只有一处源头（见 PERSONA_ALL）
  highFamilies: ['太原王氏旁支','河东裴氏','清河崔氏','范阳卢氏','荥阳郑氏','兰陵萧氏旁支','将门霍氏','江南顾氏','外戚宋氏','旧族谢氏'],
  lowFamilies: ['父任县令，官微人熟','商贾之家，嫁妆丰厚','罪臣之后，谨小慎微','寒门秀女，靠才学入选','边将之女，性子爽利','织户出身，手艺极好','书香门第，家道中落','宫中旧人举荐','小吏之女，最会看人脸色','医家出身，略通药理'],
  factionStances: ['主和','主宠','观望','强硬','清流'],
  factionGoals: ['稳住中宫','争宠固位','扶持皇嗣','打压新贵','结好前朝'],
  heirGiven: ['承瑾','承瑄','承璋','承瑞','承瑜','昭宁','令仪','令姜','明玥','怀玉','令徽','元君'],
  heirTraits: ['早慧','体弱','好动','沉静','怕生','嘴甜','倔强','爱读书','爱缠人','懂事'],
  eunuchs: [
    {name:'高德全', personality:'圆滑老练，最会看眼色'},
    {name:'李福安', personality:'谨慎少言，办事极稳'},
    {name:'王保', personality:'贪些小利，却不敢误大事'},
    {name:'刘全', personality:'嘴碎，宫里的消息他知道一半'},
    {name:'陈忠', personality:'死心眼的旧仆，只认规矩'}
  ],
  guards: [
    {name:'韩峥', personality:'冷面寡言，武艺极好'},
    {name:'秦狰', personality:'爽利，最烦后宫的人情往来'},
    {name:'霍骁', personality:'将门出身，重义气'},
    {name:'沈拓', personality:'谨慎，凡事按章程'},
    {name:'周叙', personality:'年轻，眼神活，心思也活'}
  ],
  headMaids: [
    {name:'沈姑姑', personality:'滴水不漏，先讲规矩再讲情分'},
    {name:'方姑姑', personality:'面软心细，最爱提点新人'},
    {name:'宋嬷嬷', personality:'嘴严，最会看人下菜'},
    {name:'柳姑姑', personality:'手脚麻利，性子急'},
    {name:'容嬷嬷', personality:'旧宫人，知道许多年前的旧事'}
  ],
  physicians: [
    {name:'秦院判', personality:'医术老到，话少，诊金分明'},
    {name:'林太医', personality:'温和，愿意提点药理'},
    {name:'沈太医', personality:'谨慎，开方先看身份'},
    {name:'周医官', personality:'年轻，胆子大，爱试新方'},
    {name:'许院判', personality:'圆滑，最会说话'}
  ],
  maids: [
    {name:'春韶', personality:'爱笑，手脚快，嘴也快'},
    {name:'晚晴', personality:'沉静，识字，记性极好'},
    {name:'青禾', personality:'老实，做事慢些却不出错'},
    {name:'素心', personality:'细心，最会察言观色'},
    {name:'小满', personality:'年纪小，胆子也小'},
    {name:'阿棠', personality:'爽利，力气大，护主'},
    {name:'秋砚', personality:'会写字，从前在书房伺候'},
    {name:'半夏', personality:'懂些药性，是医女出身'},
    {name:'云岫', personality:'寡言，做事极稳'},
    {name:'白露', personality:'嘴甜，最会讨赏'}
  ],
  quests: [
    {title:'初见天颜', desc:'三月内让帝记住你的名字', months:3, hint:'露脸、献艺、请安都可能被看见'},
    {title:'立稳脚跟', desc:'三月内与主位建立可用的关系', months:3, hint:'先摸清主位的性情与忌讳'},
    {title:'一艺傍身', desc:'三月内把一项才艺练到四十以上', months:3, hint:'选一项你已有底子的才艺'},
    {title:'宫中耳目', desc:'三月内收服一名宫人，得到一条有用消息', months:3, hint:'银钱、情分与把柄都能用'},
    {title:'节令露脸', desc:'在端午宴上得一次称赞', months:3, hint:'节令前备好一首诗或一支曲'},
    {title:'药里乾坤', desc:'三月内学会辨三味常见药材', months:3, hint:'太医院与藏书阁都有门路'},
    {title:'家书抵万金', desc:'三月内与家族建立一条可靠传递渠道', months:3, hint:'宫人、采买与外臣都可能带信'},
    {title:'不卑不亢', desc:'三月内应对一次来自高位妃嫔的刁难', months:2, hint:'退让与顶撞都要付代价'}
  ],
};
const SERVANT_JOBS={
  贴身:{cap:2,skill:'',label:'贴身'},
  掌事:{cap:1,skill:'掌事',label:'掌事'},
  膳食:{cap:2,skill:'膳食',label:'膳食'},
  守门:{cap:2,skill:'',label:'守门'},
  针线:{cap:1,skill:'针线',label:'针线'},
  闲差:{cap:99,skill:'',label:'闲差'}
};
const SERVANT_BOND={ordinary:20,dowry:40,disaffected:10,safeFloor:15,capable:15,privateMail:40};
function servingHere(id,s=state){
  const n=s?.npcs?.[id];
  return s?.servantIds?.includes(id)&&n?.servant&&!npcStoryExit(s,id,n)?n.servant:null;
}
function servantRows(s=state){
  return [...new Set(s?.servantIds||[])].flatMap(id=>{
    const sv=servingHere(id,s);
    return sv?[{id,n:s.npcs[id],sv}]:[];
  });
}
function servantOf(id,s=state){
  const n=id&&s&&s.npcs?s.npcs[id]:null;
  return n&&n.servant?n.servant:null;
}
function servantIsDowry(sv){
  return !!(sv?.role==='maid'&&(sv.dowry===true||/陪嫁/.test(sv.origin||'')));
}
function servantStartingAffinity(sv){return servantIsDowry(sv)?SERVANT_BOND.dowry:SERVANT_BOND.ordinary}
function servantNumericAffinity(r){
  const raw=r&&typeof r==='object'?r.value:r;
  return raw!=null&&raw!==''&&Number.isFinite(Number(raw))?clamp01_100(Number(raw)):null;
}
function servantAffinity(id,s=state){
  const sv=servantOf(id,s);
  return servantNumericAffinity(s?.relationships?.[id])??servantNumericAffinity(sv?.loyalty)??servantStartingAffinity(sv);
}
function servantQuota(rank){
  if(rank===TOP_PEER)return 15;
  const i=rankScoreOf(rank);
  if(i<0)return 3;
  if(i<=3)return 3;    // 官女子—选侍
  if(i<=6)return 4;    // 答应—宝林
  if(i<=9)return 5;    // 美人—贵人
  if(i<=11)return 7;   // 嫔—贵嫔
  if(i<=20)return 9;   // 九嫔
  if(i<=25)return 12;  // 妃、四妃
  if(i<=27)return 15;  // 贵妃、皇贵妃
  return 18;           // 皇后
}
function servantJobFit(sv,job){
  const def=SERVANT_JOBS[job];
  if(!def||job==='闲差')return false;
  if(job==='掌事')return sv.skill==='掌事'||sv.stewardSkill===true;
  if(job==='贴身')return sv.role==='maid';
  if(def.skill&&def.skill===sv.skill)return true;
  if(job==='膳食'&&/膳食|药理/.test(String(sv.skill||'')))return true;
  return false;
}
function servantJobs(sv){
  return [...new Set([sv?.job,...(Array.isArray(sv?.extraJobs)?sv.extraJobs:[])])]
    .filter(job=>job!=='闲差'&&Object.hasOwn(SERVANT_JOBS,job)&&(job!=='贴身'||sv.role==='maid'));
}
function servantHasJob(sv,job){return job==='闲差'?!servantJobs(sv).length:servantJobs(sv).includes(job)}
function activePersonalMaids(s=state){
  return servantRows(s).filter(({id,n,sv})=>sv.role==='maid'&&servantHasJob(sv,'贴身')&&!npcStoryExit(s,id,n));
}
function servantDrawEntry(role,usedNames,usedPools){
  const pool=(typeof SERVANT_LIB!=='undefined'?SERVANT_LIB:[]).filter(e=>e.role===role);
  if(!pool.length)return null;
  const free=pool.filter(e=>!usedPools.has(e.id)&&!usedNames.has(e.name));
  if(free.length)return wlPick(free);
  const rest=pool.filter(e=>!usedPools.has(e.id));
  return rest.length?wlPick(rest):wlPick(pool);
}
function servantRecord(entry,opt){
  opt=opt||{};
  const dowry=entry.role==='maid'&&opt.dowry===true;
  return {poolId:entry.id,role:entry.role,job:opt.job||'闲差',skill:entry.skill==='守门'?'照应':entry.skill,
    ...(entry.stewardSkill?{stewardSkill:true}:{}),
    ...(dowry?{dowry:true}:{}),origin:dowry?SERVANT_DOWRY_ORIGIN:entry.origin,lore:0,warn:'',mood:'',
    story:dowry?`入宫前已在你身边侍奉，最熟的是${entry.skill||'照应起居'}。她也有自己在意的人和事。`:entry.story,
    wisdom:servantWisdomValue({poolId:entry.id,origin:entry.origin}),want:entry.want,fear:entry.fear,secret:dowry?SERVANT_DOWRY_SECRET:entry.secret,
    voice:entry.voice,since:Number(opt.since)||0,lastTouch:null,
    lastRewardTurn:null,lastProbeTurn:null,lastReprimandTurn:null,mole:null,status:'在册',legacy:!!opt.legacy};
}
function servantAutoJob(sv,taken,senior){
  if(senior&&!taken['掌事']){taken['掌事']=1;return '掌事'}
  const order=['膳食','守门','针线'];
  for(const job of order)if((taken[job]||0)<SERVANT_JOBS[job].cap&&servantJobFit(sv,job)){taken[job]=(taken[job]||0)+1;return job}
  for(const job of order)if((taken[job]||0)<SERVANT_JOBS[job].cap){taken[job]=(taken[job]||0)+1;return job}
  return '闲差';
}
function openingServantMode(p={},s=null){
  if(s?.openingRoute?.id==='heqin')return 'yan';
  if(normalizeFamilyBackstory(p.familyBackstory)){
    const original=typeof FamilyOrigins!=='undefined'&&FamilyOrigins.original(normalizeFamilyBackstory(p.familyBackstory));
    return original?.yan?'yan':'palace';
  }
  if(String(p.family||'').startsWith('雁国遗族'))return 'yan';
  if(['平民','平民：'+CR_FAMILIES[0].d].includes(p.family))return 'palace';
  return 'dowry';
}
const SERVANT_DOWRY_ORIGIN='从府中随你入宫的陪嫁侍女';
const SERVANT_YAN_ORIGIN='从雁国随你来朝的陪嫁侍女';
const SERVANT_DOWRY_SECRET='入宫那日，她把从前留用的小物件悄悄带来了，未同旁人提起。';
const SERVANT_DOWRY_HINT='入宫前已侍奉主控，熟悉她平日的习惯';
const SERVANT_PALACE_BIO='你入宫时，由宫中拨到你身边当差。';
function servantOpeningSeeds(rank,usedNames,mode='dowry'){
  const quota=servantQuota(rank),taken={},pools=new Set(),seeds=[];
  const plan=['matron'];
  if(quota>=5)plan.push('eunuch');
  while(plan.length<quota)plan.push('maid');
  for(const role of plan){
    const entry=servantDrawEntry(role,usedNames,pools);
    if(!entry)continue;
    pools.add(entry.id);
    let name=entry.name;
    if(usedNames.has(name)){
      const extra=['小','阿','儿','子'];
      let i=0;
      do{name=entry.name+extra[i++%extra.length]}while(usedNames.has(name)&&i<20);
    }
    usedNames.add(name);
    const personal=role==='maid'&&(taken['贴身']||0)<SERVANT_JOBS['贴身'].cap;
    const dowry=personal&&(mode==='dowry'||mode==='yan');
    const sv=servantRecord(entry,{since:0,dowry});
    if(personal){
      sv.job='贴身';taken['贴身']=(taken['贴身']||0)+1;
      sv.assignment=dowry?'companion':'palace';
      if(dowry&&mode==='yan')sv.origin=SERVANT_YAN_ORIGIN;
    }
    else sv.job=servantAutoJob(sv,taken,role==='matron');
    seeds.push({entry,sv,name,role});
  }
  return seeds;
}
const SHOP_CATALOG = {
  '读心笺': {kind:'consumable', mode:'system', cost:10, usable:false,
    desc:'素白小笺一张，无字无墨，入手微温。系统之物，只你可见可触。',
    usage:'人物详情里点击读心，看到心声才耗一张。等候中关窗或切换人物会取消。不占回合、不耗精力，心声不落档。',
    fx:'即时窥见一人此刻对你的真实心意。'},
  '明目露': {kind:'consumable', mode:'scene', cost:20,
    desc:'以清晨荷叶露调的眼露，清亮微凉。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'旬余目明神清：夜读细作不伤眼，修习书画、女红收效稍好（小档）。'},
  '安神香': {kind:'consumable', mode:'scene', cost:20,
    desc:'安息香末合制的线香，气味温沉。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'一觉沉酣：病中、惊悸或思虑过度时助眠稳神，体质与心绪小益。'},
  '双鲤笺': {kind:'consumable', mode:'scene', cost:25,
    desc:'双鱼纹样的名笺一对，一留一寄。信到即焚，不留纸迹。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'安全通一次书信：传情、报信、试探皆可，途经与风险由主持人裁定。'},
  '玉容散': {kind:'consumable', mode:'instant', cost:30,
    desc:'宫中养颜的细粉，调蜜敷面。据说是旧时贵妃们妆前的私藏，宫婢间千金难求。',
    usage:'在行囊详情页点「使用」，调蜜匀敷，即刻生效；不占本旬、不耗精力。',
    fx:'敷后肤色细润：外貌 +1（每旬限用一件即效之物，属性至多 100）。'},
  '同心结': {kind:'consumable', mode:'instant', cost:30,
    desc:'并蒂锦结一枚，结心无痕，赠人有情。',
    usage:'在行囊详情页点「使用」，择一人相赠，即刻生效；不占本旬、不耗精力。',
    fx:'相赠之时对方好感 +2（帝为宠爱 +1，增益更微）。'},
  '静心香篆': {kind:'consumable', mode:'scene', cost:35,
    desc:'篆香一盘，焚之烟细如线，气味清苦回甘，能定心神。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'宁神定志：缓和惊悸与戾气，心绪宁定时不易生事、不易树敌。'},
  '益气丸': {kind:'consumable', mode:'instant', cost:35,
    desc:'温补丸药，丸小力沉，与太医院益气固本的路数同源。',
    usage:'在行囊详情页点「使用」，温水送服，即刻生效；不占本旬、不耗精力。气血已足根基时服之无益。',
    fx:'补养气血：气血 +5，至多回到根基；根基不由此拔高。'},
  '传声鹤': {kind:'consumable', mode:'scene', cost:40,
    desc:'折纸白鹤，吹气即成，翅振三声便到那人耳边，说完即散作光尘。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'隔空传一句话：不经人手、不落字迹，隔墙有耳时最稳。'},
  '邂逅笺': {kind:'consumable', mode:'system', cost:45,
    desc:'当你有话想说，又不愿显得刻意。',
    usage:'行囊里使用，择定一人；不占回合、不耗精力。下一次往御花园必遇。',
    fx:'下一次御花园散步必遇所选之人：帝、太后、妃嫔、皇嗣、宫人皆可（重择会作废前一次）。'},
  '驻颜膏': {kind:'consumable', mode:'instant', cost:40,
    desc:'琥珀色小盒膏子，膏体细滑，带一缕冷香，据说是前朝方士所传。',
    usage:'在行囊详情页点「使用」，晨起妆前点敷，即刻生效；不占本旬、不耗精力。',
    fx:'养颜驻容：外貌 +2（每旬限用一件即效之物，属性至多 100）。'},
  '《青囊残方》': {kind:'consumable', mode:'scene', cost:45,
    desc:'医书残卷一册，缺页少行，药性脉理却讲得透彻。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'医理入门：医术·药理小幅进益，兼能识毒辨药。'},
  '迷魂香': {kind:'consumable', mode:'scene', cost:55,
    desc:'甜腻香饼一块，嗅之骨软神恍。',
    usage:'行囊里点「使用 · 择一人」选定对象，或在普通对话中点「互动 → 迷魂香」对眼前人用。御前对话和寝殿里不可用。本人有了回应才耗香一份、精力 5，成败都耗。',
    fx:'嗅者恍惚一盏茶工夫，问什么答什么；位份越高越难成，败露则当场翻脸、记仇告状。'},
  '承恩香': {kind:'consumable', mode:'instant', cost:60,
    desc:'一匣暗红香末，甜暖里带一点辛，据说是前朝教坊司流出来的方子。',
    usage:'在行囊详情页点「使用」，即刻生效；不占本旬、不耗精力。',
    fx:'本旬末你将获夜召，是否共寝由你们决定。双方须明确成年，有孕、产后、气血亏虚或帝不进后宫时用不得。'},
  '壮骨膏': {kind:'consumable', mode:'scene', cost:60,
    desc:'黑亮膏药一方，药气辛辣，专治筋骨亏虚。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'用后由游戏结算气血根基 +1，气血随之回 1，快进月随倍率，气血至多 100。'},
  '替身纸人': {kind:'consumable', mode:'guard', cost:65,
    desc:'剪纸成人形，以指尖血点目，眉目与你相似。',
    usage:'贴身收好，不言不动，祸起时它代你受过；挡过即焚。',
    fx:'自动挡一次药食暗害、栽赃或小过的损失。能用专门护身物时先用它，纸人留到下次。'},
  '小还丹': {kind:'consumable', mode:'instant', cost:60,
    desc:'龙眼大的一丸丹药，色如蜜珀，有价无市。',
    usage:'在行囊详情页点「使用」，即刻生效；不占本旬、不耗精力。气血在 30 以上时不必用它。',
    fx:'吊住一口气：气血低于 30 时服下，回到 30，仍须静养。'},
  '坐胎药': {kind:'consumable', mode:'scene', cost:80,
    desc:'温养宫胞的丸药，太医院对妃嫔不外传的方子。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'一段时日内提升受孕之望；与子嗣缘符同用更佳。'},
  '假孕散': {kind:'consumable', mode:'scene', cost:90,
    desc:'色味皆无的药散，入水即溶，饮后脉象如孕。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'近两月脉象如孕，可欺太医与六宫；败露之日大祸临头，慎用。'},
  '玉髓杯': {kind:'durable', mode:'guard', cost:50,
    desc:'白玉小杯，莹润生光；酒液有毒，杯壁即泛青色。',
    usage:'宴饮自斟必用此杯，入手即随身启用。行囊详情页可「收存」停用。',
    fx:'启用中挡下一次药食暗算，生效后耗去一件。'},
  '避毒珠': {kind:'durable', mode:'guard', cost:55,
    desc:'乌沉珠子一颗，贴身戴着冬暖夏凉；百毒近身，则微微发烫示警。',
    usage:'佩着即生效；行囊里可「收存」摘下。',
    fx:'启用中挡下一次药食暗算，生效后耗去一件；不弥补已经损失的气血。'},
  '敛息佩': {kind:'durable', mode:'guard', cost:60,
    desc:'墨玉小佩，佩之气息内收，人往人堆里一站便不起眼。',
    usage:'随身佩戴（入手即启用）。行囊详情页可「收存」停用。',
    fx:'可避下一次已经起意的普通算计，或挡下一次收买本宫宫人的试探。生效后耗去一件。'},
  '免罪金牌（小）': {kind:'durable', mode:'guard', cost:65,
    desc:'小小一枚鎏金令牌，先朝式样，宫中旧档可验，能抵一次小过。',
    usage:'长期收好即可，无需使用。闯下小祸（言语失当、礼仪有亏之类）时它自动替你挡下一次责罚，挡过即碎。',
    fx:'遇事自动生效：抵一次小罪责罚；大逆不赦之罪不抵。'},
  '藏锋匣': {kind:'durable', mode:'guard', cost:70,
    desc:'夹层小匣，外看是寻常妆匣，内里一格暗层，锁钥精巧。',
    usage:'安置在住处夹墙或妆台暗处（入手即安置妥当），无需也不可「使用」。行囊详情页可「收存」停用。',
    fx:'启用中护住一次证物，或挡下一次栽赃，生效后耗去一件。'},
  '耳报铃': {kind:'durable', mode:'guard', cost:75,
    desc:'黄铜小铃，不响于风，只响于人近。',
    usage:'系在住处窗棂或门轴暗处（入手即启用）。行囊详情页可「收存」停用。',
    fx:'启用中可拦下一次内应动手，或在一次普通暗流发作时先行示警。生效后耗去一件。'},
  '子嗣缘符': {kind:'durable', mode:'guard', cost:75,
    desc:'朱砂符纸折成的符令，贴身收着，微微发热。',
    usage:'贴身佩戴（入手即启用），无需也不可「使用」。行囊详情页可「收存」停用，再「启用」戴回。',
    fx:'长期之效：佩戴中增益子嗣缘，帷帐之事后更易有信；收存则无效。'},
  '移性符': {kind:'consumable', mode:'system', cost:80,
    desc:'朱砂符纸一道，纹如蟠龙，入手微温，不焚不化。系统之物，只你可见可触。',
    usage:'行囊里使用，为帝重写一段人设（一千字以内，可插入 <player> 代名讳）；不占回合、不耗精力。',
    fx:'改写皇帝人设：帝自此依新设性情行事、待你。每件限改一次，用毕即焚。'}
};
const SHOP_STAPLES=['读心笺','玉容散','益气丸','安神香','明目露','双鲤笺','同心结','小还丹','承恩香'];
const SHOP_GUARDS=['避毒珠','玉髓杯','敛息佩','免罪金牌（小）','藏锋匣','耳报铃','子嗣缘符'];
const SHOP_STAPLE_SET=new Set(SHOP_STAPLES), SHOP_GUARD_SET=new Set(SHOP_GUARDS);
const SHOP_INSTANT=new Set(['玉容散','驻颜膏','益气丸','小还丹','同心结','承恩香']);
const SHOP_SYSTEM=new Set(['读心笺','邂逅笺','移性符']);
function shopModeOf(name){const c=SHOP_CATALOG[name];return (c&&c.mode)||(SHOP_INSTANT.has(name)?'instant':(SHOP_SYSTEM.has(name)?'system':'scene'))}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const CRAFT_QUALITY=['粗陋','寻常','精巧','珍品','绝品'];
const CRAFT_QUALITY_VALUE={'粗陋':0,'寻常':4,'精巧':10,'珍品':20,'绝品':38};
const CRAFT_MAT_VALUE={1:2,2:6,3:15,4:35};
const CRAFT_ENERGY_MIN=10;
const CRAFT_ENERGY_MAX=50;
const CRAFT_MAX_KINDS=4;
const CRAFT_MAX_TOTAL=CRAFT_MAX_KINDS;
const CRAFT_INSPIRATION_MAX=120;
const CRAFT_RESTOCK_POOL=['素绢','绣线','檀香末','蜂蜜','黄芪','当归','榆皮粉','细绫','绢纱','绒线','杏白丝线','青柑香末','晒橘衣','雪茶香芯','素香泥','青竹香末','月白药衣','照霜籽','栖霞叶','素云根','玉藤须','暖岫芽','云弦仁','软罗','藕色缎','雨丝绫','银丝线','青黛丝线','织花罗','白梅香屑','松脂香饼','云杉香粉','玉露香片','绛檀香屑','青玉药砂','雾苓片','雁纹果','松烟素绢','霁蓝绒线','竹雪香屑','暖木香屑','雨山籽','翠络叶'];
const CRAFT_MATERIALS={
  /* 绣作 */
  '秋水绫':{kind:'绣',tier:2,tags:[]},
  '雨纹纱':{kind:'绣',tier:2,tags:[]},
  '松烟素绢':{kind:'绣',tier:1,tags:[]},
  '青灰斜纹布':{kind:'绣',tier:1,tags:[]},
  '绛色棉线':{kind:'绣',tier:1,tags:[]},
  '花经罗':{kind:'绣',tier:2,tags:[]},
  '翠羽绦':{kind:'绣',tier:2,tags:[]},
  '霁蓝绒线':{kind:'绣',tier:1,tags:[]},
  '细绫':{kind:'绣',tier:1,tags:[]},
  '素纱':{kind:'绣',tier:1,tags:['布帛']},
  '软罗':{kind:'绣',tier:2,tags:[]},
  '绢纱':{kind:'绣',tier:1,tags:[]},
  '藕色缎':{kind:'绣',tier:1,tags:[]},
  '雨丝绫':{kind:'绣',tier:2,tags:[]},
  '银丝线':{kind:'绣',tier:1,tags:[]},
  '绒线':{kind:'绣',tier:1,tags:[]},
  '青黛丝线':{kind:'绣',tier:2,tags:[]},
  '杏白丝线':{kind:'绣',tier:1,tags:[]},
  '织花罗':{kind:'绣',tier:1,tags:[]},
  '素绢':{kind:'绣',tier:1,tags:['布帛','素净']},
  '素缎':{kind:'绣',tier:2,tags:['布帛','光润']},
  '细麻布':{kind:'绣',tier:1,tags:['布帛','粗朴']},
  '绣线':{kind:'绣',tier:1,tags:['线','彩色']},
  '彩线':{kind:'绣',tier:1,tags:['线','彩色']},
  '金线':{kind:'绣',tier:2,tags:['线','贵重','华贵']},
  '云锦':{kind:'绣',tier:4,tags:['布帛','华贵','御赐','不可轻动']},
  '旧衣料':{kind:'绣',tier:1,tags:['布帛','旧物','可拆改']},
  /* 合香 */
  '竹雪香屑':{kind:'香',tier:1,tags:[]},
  '清汀香末':{kind:'香',tier:1,tags:[]},
  '松窗香屑':{kind:'香',tier:2,tags:[]},
  '霁雪香片':{kind:'香',tier:2,tags:[]},
  '蜜梨香粒':{kind:'香',tier:1,tags:[]},
  '暖木香屑':{kind:'香',tier:2,tags:[]},
  '兰露香绒':{kind:'香',tier:2,tags:[]},
  '琥珀松香':{kind:'香',tier:2,tags:[]},
  '青柑香末':{kind:'香',tier:1,tags:[]},
  '白梅香屑':{kind:'香',tier:2,tags:[]},
  '晒橘衣':{kind:'香',tier:1,tags:[]},
  '松脂香饼':{kind:'香',tier:1,tags:[]},
  '雪茶香芯':{kind:'香',tier:2,tags:[]},
  '云杉香粉':{kind:'香',tier:1,tags:[]},
  '素香泥':{kind:'香',tier:1,tags:[]},
  '玉露香片':{kind:'香',tier:2,tags:[]},
  '绛檀香屑':{kind:'香',tier:1,tags:[]},
  '青竹香末':{kind:'香',tier:1,tags:[]},
  '檀香末':{kind:'香',tier:1,tags:['香','温沉']},
  '沉香屑':{kind:'香',tier:4,tags:['香','贵重','清远']},
  '榆皮粉':{kind:'香',tier:1,tags:['黏合','无味']},
  '蜂蜜':{kind:'香',tier:1,tags:['甘润','黏合']},
  '龙脑':{kind:'香',tier:3,tags:['香','清凉','贵重','提神']},
  '麝香':{kind:'香',tier:4,tags:['香','浓烈','贵重','孕者忌']},
  '艾草':{kind:'花',tier:1,tags:['草','辛香','端午','驱虫']},
  /* 花材 */
  '玉簪花':{kind:'花',tier:1,tags:[]},
  '海棠枝':{kind:'花',tier:2,tags:[]},
  '紫藤穗':{kind:'花',tier:1,tags:[]},
  '重瓣芍药':{kind:'花',tier:1,tags:[]},
  '雪兰苗':{kind:'花',tier:2,tags:[]},
  '木芙蓉枝':{kind:'花',tier:1,tags:[]},
  '干桂花':{kind:'花',tier:2,tags:['花','甜香','秋']},
  '干茉莉':{kind:'花',tier:2,tags:['花','清甜','夏']},
  '白菊':{kind:'花',tier:1,tags:['花','清苦','秋']},
  '红梅':{kind:'花',tier:2,tags:['花','冷香','冬']},
  '荷花瓣':{kind:'花',tier:1,tags:['花','清润','夏']},
  '忍冬':{kind:'花',tier:1,tags:['花','清热解毒','夏']},
  /* 丸散 */
  '扶霜芽':{kind:'药',tier:1,tags:[]},
  '映霞皮':{kind:'药',tier:1,tags:[]},
  '雨山籽':{kind:'药',tier:1,tags:[]},
  '翠络叶':{kind:'药',tier:1,tags:[]},
  '暖云根':{kind:'药',tier:2,tags:[]},
  '月照藤':{kind:'药',tier:2,tags:[]},
  '栖雁籽':{kind:'药',tier:2,tags:[]},
  '松岚果':{kind:'药',tier:2,tags:[]},
  '月白药衣':{kind:'药',tier:1,tags:[]},
  '青玉药砂':{kind:'药',tier:2,tags:[]},
  '照霜籽':{kind:'药',tier:1,tags:[]},
  '栖霞叶':{kind:'药',tier:1,tags:[]},
  '雾苓片':{kind:'药',tier:2,tags:[]},
  '素云根':{kind:'药',tier:1,tags:[]},
  '玉藤须':{kind:'药',tier:1,tags:[]},
  '雁纹果':{kind:'药',tier:2,tags:[]},
  '暖岫芽':{kind:'药',tier:1,tags:[]},
  '云弦仁':{kind:'药',tier:1,tags:[]},
  '黄芪':{kind:'药',tier:1,tags:['药','补气']},
  '当归':{kind:'药',tier:1,tags:['药','养血']},
  '茯苓':{kind:'药',tier:1,tags:['药','安神','健脾']},
  '酸枣仁':{kind:'药',tier:1,tags:['药','安神']},
  '甘草':{kind:'药',tier:1,tags:['药','调和']},
  '三七':{kind:'药',tier:2,tags:['药','止血','化瘀']},
  '川芎':{kind:'药',tier:1,tags:['药','活血']},
  '白芍':{kind:'药',tier:1,tags:['药','柔肝']},
  '葛花':{kind:'药',tier:1,tags:['药','解酒']},
  '黄酒':{kind:'药',tier:1,tags:['酒','行药']},
  '附子':{kind:'药',tier:3,tags:['药','大热','有毒']},
  '乌头':{kind:'药',tier:3,tags:['药','剧毒','禁物']},
  '牵机药':{kind:'药',tier:4,tags:['药','剧毒','禁物']}
};
const KITCHEN_MATERIALS={
  '燕麦':{tier:1,tags:[]},
  '红豆':{tier:1,tags:[]},
  '荸荠':{tier:1,tags:[]},
  '丝瓜':{tier:1,tags:[]},
  '芋头':{tier:1,tags:[]},
  '石榴':{tier:1,tags:[]},
  '柿子':{tier:1,tags:[]},
  '新豆苗':{tier:1,tags:[]},
  '粳米':{tier:1,tags:['主食','甘平']},
  '糯米':{tier:1,tags:['主食','软糯']},
  '白面':{tier:1,tags:['主食','麦香']},
  '鸡蛋':{tier:1,tags:['荤','鲜嫩']},
  '鸡脯':{tier:2,tags:['荤','清鲜']},
  '鲜鱼':{tier:2,tags:['荤','鲜']},
  '羊肉':{tier:2,tags:['荤','温补']},
  '乳鸽':{tier:3,tags:['荤','滋补']},
  '冬笋':{tier:1,tags:['素','清鲜']},
  '鲜藕':{tier:1,tags:['素','清润']},
  '山药':{tier:1,tags:['素','健脾']},
  '青菜':{tier:1,tags:['素','清口']},
  '菌子':{tier:2,tags:['素','山味']},
  '豆腐':{tier:1,tags:['素','清淡']},
  '莲子':{tier:2,tags:['甜','清心']},
  '红枣':{tier:1,tags:['甜','补血']},
  '栗子':{tier:1,tags:['甜','粉糯']},
  '姜':{tier:1,tags:['辛','去腥']},
  '椒':{tier:1,tags:['辛','提味']},
  '盐':{tier:1,tags:['咸','本味']},
  '酱':{tier:1,tags:['咸','厚味']},
  '醋':{tier:1,tags:['酸','解腻']}
};
const KITCHEN_SHARED=['蜂蜜','干桂花','干茉莉','荷花瓣','白菊','忍冬','黄酒'];
const COOK_QUALITY=CRAFT_QUALITY;
const COOK_LABOR={'粗陋':0,'寻常':2,'精巧':6,'珍品':12,'绝品':20};
const COOK_RESTORE={'粗陋':1,'寻常':3,'精巧':5,'珍品':8,'绝品':12};
const COOK_ENERGY_MIN=10;
const COOK_ENERGY_MAX=50;
const COOK_MAX_KINDS=6;
const COOK_MAX_TOTAL=COOK_MAX_KINDS;
const COOK_INSPIRATION_MAX=120;
function craftPushItemTo(s,item){ // 不依赖全局 state 的入库：供旧档迁移补入门材料
  if(!s||!Array.isArray(s.inventory)||!item||!item.name)return null;
  const it=itemFlags(Object.assign({count:1,note:''},item));
  it.count=Number(it.count);
  if(!Number.isSafeInteger(it.count)||it.count<=0)return null;
  const ex=s.inventory.find(o=>o&&sameStock(o,it));
  if(ex){
    const count=Number(ex.count);
    if(!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(count+it.count))return null;
    ex.count=count+it.count;return ex;
  }
  s.inventory.push(it);
  return it;
}
function normalizeMatKind(v){ // 手作料内部沿用绣／香／药／花／食五个大类；六栏分类再看标签与名字
  const s=String(v||'').trim();
  const alias={绣物:'绣',香料:'香',药材:'药',花料:'花',食材:'食'};
  if(alias[s])return alias[s];
  return /^(衣料|绣|香|药|花|食|杂)$/.test(s)?s:'';
}
function materialTagsFor(name,kind){ // 绣类手作料分绣线和小块布帛
  const s=String(name||'');
  if(kind==='绣')return /线|绦|绳/.test(s)?['线']:['布帛'];
  if(kind==='香')return ['香'];
  if(kind==='药')return ['药'];
  if(kind==='花')return ['花'];
  if(kind==='食')return ['食'];
  return [];
}
function normalizeMaterialItem(it){ // 模型给的六类新写法与旧档的绣／香／药／花统一到内部五类，并补齐标签
  if(!it||!it.mat)return it;
  const cat=CRAFT_MATERIALS[it.name]||{};
  let kind=normalizeMatKind(it.matKind)||normalizeMatKind(cat.kind)||'杂';
  it.matKind=kind;
  let tags=Array.isArray(it.matTags)?it.matTags.filter(Boolean):[];
  if(!tags.length)tags=Array.isArray(cat.tags)?cat.tags.slice():[];
  if(kind==='绣'){
    if(/线|绦|绳/.test(String(it.name||'')))tags=['线',...tags.filter(t=>t!=='布帛')];
    else if(!tags.includes('布帛')&&!tags.includes('线'))tags=materialTagsFor(it.name,kind);
  }else if(!tags.length){
    tags=materialTagsFor(it.name,kind);
  }
  it.matTags=[...new Set(tags)];
  if(it.matTier==null)it.matTier=Number(cat.tier)||1;
  return it;
}
function craftInferMat(name,note){ // 按名字辨认别人送的净材料：明显是料才认；御赐、禁物、信物、已完工之物不算；材料库已有的名字不重复认
  const s=String(name||'').trim();
  const n=String(note||'');
  if(!s||CRAFT_MATERIALS[s]||/(?:手帕|帕子|香囊|荷包)$/.test(s))return null;
  if(/御赐|御前|先皇后|太后|不当|不裁|禁物|信物|已完工|私藏|密|旧函|手串|抄本|谱|帖|帕$|油$|手膏/.test(s+n))return null;
  if(ITEM_FOOD_RE.test(s))return null; // 吃食不认作材料：桂花糕、玫瑰酥别被当成花材香料
  if(/香末|香屑|香粉|香料|香饼|香块|线香|盘香|熏香|安息香|苏合香|沉香|檀香|龙脑|麝香|乳香|松香|合香/.test(s))return{kind:'香',tier:/沉香|龙脑|麝香|苏合|安息/.test(s)?3:2,tags:['香']};
  if(/绣线|彩线|金线|丝线|绒线|绦|绳/.test(s))return{kind:'绣',tier:/金线/.test(s)?2:1,tags:['线']};
  if(/匹/.test(s)&&/布|绢|缎|绫|绸|帛|纱|罗|锦/.test(s))return{kind:'衣料',tags:['整匹']};
  if(/绢|缎|绫|绸|帛|纱|素罗|轻罗|罗缎|衣料|布片|碎布|棉布|麻布/.test(s))return{kind:'绣',tier:/金线|锦/.test(s)?2:1,tags:['布帛']};
  if(/药材|药粉|药末|药露|黄芪|当归|茯苓|甘草|白芍|川芎|川贝|三七|酸枣仁|枸杞|人参|阿胶|燕窝/.test(s))return{kind:'药',tier:/人参|阿胶|燕窝|三七/.test(s)?2:1,tags:['药']};
  if(/干花|干桂|桂花|茉莉|白菊|黄菊|红梅|腊梅|荷花|芙蓉|忍冬|花瓣|干梅|桃枝|梅枝/.test(s))return{kind:'花',tier:1,tags:['花']};
  return null;
}
function craftIsMaterialItem(it){
  return !!(it?.name&&!Object.hasOwn(Object.prototype,it.name)&&it.matKind!=='衣料'&&
    !it.crafted&&!it.cook&&!it.keepsake&&!it.rankGift&&!it.hiddenFormula&&!it.heqinRelic&&
    !it.plotId&&!it.pieceId&&!it.durable&&!it.displayed&&!it.equipped&&!it.pawned&&
    !(it.src==='市集'&&['食物','玩意儿'].includes(it.kind))&&
    (it.mat||it.mat!==false&&Object.hasOwn(CRAFT_MATERIALS,it.name)));
}
function craftMaterialUnits(it){
  const n=Number(it?.count);
  return craftIsMaterialItem(it)&&Number.isSafeInteger(n)&&n>0?n:0;
}
function craftMaterialRef(s,name){
  return s?.inventory?.findLast(it=>it?.name===name&&craftMaterialUnits(it)>0);
}
function craftMaterialMeta(name,s=state){
  const key=String(name||'').trim(),it=craftMaterialRef(s,key);
  const cat=Object.hasOwn(CRAFT_MATERIALS,key)?CRAFT_MATERIALS[key]:null;
  if(!it)return cat;
  return {kind:cat?.kind||it.matKind||'杂',tier:Number(it.matTier)||Number(cat?.tier)||1,
    tags:it.matTags?.length&&Array.isArray(it.matTags)?it.matTags:cat?.tags||[]};
}
function craftInventoryCount(name,s=state){
  return (s?.inventory||[]).reduce((a,it)=>a+(it?.name===name?craftMaterialUnits(it):0),0);
}
function workshopMaterials(kitchen){
  const byName=new Map();
  for(const it of state?.inventory||[]){
    const n=craftMaterialUnits(it);
    if(!n||HIDDEN_FORMULAS.some(f=>f.material===it.name))continue;
    if(byName.has(it.name)){byName.get(it.name).count+=n;continue}
    const meta=kitchen?kitchenMetaOf(it.name):craftMaterialMeta(it.name);
    if(!meta||!kitchen&&['食','花'].includes(meta.kind))continue;
    byName.set(it.name,{name:it.name,count:n,...meta});
  }
  return [...byName.values()];
}
function craftMaterialsInBag(){return workshopMaterials(false)}
function needleworkDutyDiscount(kind,s=state){
  return kind==='绣'&&servantRows(s).some(({id,n,sv})=>sv.role==='maid'&&servantHasJob(sv,'针线')&&
    servantJobFit(sv,'针线')&&!npcStoryExit(s,id,n))?3:0;
}
function craftValidate(input){ // 只校验、不扣料；返回 {ok,errors,data}
  const errs=[];
  if(!state||!state.protagonist)errs.push('尚未开局');
  const rawMats=Array.isArray(input&&input.materials)
    ? input.materials
    : (input&&input.materials&&typeof input.materials==='object'
      ? Object.keys(input.materials).map(name=>({name,count:input.materials[name]}))
      : []);
  if(!rawMats.length)errs.push('至少放一样材料');
  const mats=[],seen=new Set();
  for(const x of rawMats){
    const name=String((x&&x.name)||x||'').trim();
    if(!name)continue;
    const count=Number(x?.count??1);
    if(count!==1){errs.push('「'+name+'」每种材料只能放 1 份');continue;}
    if(seen.has(name)){errs.push('「'+name+'」放了不止一次');continue}
    seen.add(name);
    if(HIDDEN_FORMULAS.some(f=>f.material===name)){errs.push('「'+name+'」须按隐藏方制作');continue}
    const meta=craftMaterialMeta(name);
    if(!meta){errs.push('「'+name+'」不是可用的手作材料');continue}
    const have=craftInventoryCount(name);
    if(have<count)errs.push('「'+name+'」不够（有 '+have+' 份，需 '+count+' 份）');
    mats.push({name,count,kind:meta.kind||'杂',tier:Number(meta.tier)||1,tags:Array.isArray(meta.tags)?meta.tags:[]});
  }
  if(!mats.length&&!errs.length)errs.push('至少放一样材料');
  if(mats.length>CRAFT_MAX_KINDS)errs.push('材料至多 '+CRAFT_MAX_KINDS+' 种');
  const kinds=[];for(const m of mats)if(!kinds.includes(m.kind))kinds.push(m.kind);
  if(kinds.includes('食'))errs.push('食材须往小厨房下厨。');
  if(kinds.includes('花'))errs.push('花料可赠送；部分品种另可在小厨房入菜。');
  if(kinds.length>1)errs.push('做一类东西只能用同类材料（'+kinds.join('、')+' 不能混用）');
  if(kinds.length===1&&!craftSkillValue(kinds[0]))errs.push('须先习得'+craftSkillsFor(kinds[0]).filter(k=>k!=='药理').join('或')+'才能开做');
  const total=mats.reduce((a,m)=>a+m.count,0);
  if(total>CRAFT_MAX_TOTAL)errs.push('材料总数至多 '+CRAFT_MAX_TOTAL+' 份');
  const energy=Number(input&&input.energy);
  if(!Number.isInteger(energy)||energy<CRAFT_ENERGY_MIN||energy>CRAFT_ENERGY_MAX)errs.push('精力须在 '+CRAFT_ENERGY_MIN+'—'+CRAFT_ENERGY_MAX+' 之间');
  const discount=kinds.length===1?needleworkDutyDiscount(kinds[0]):0;
  const energyCost=energy-discount;
  if((Number(state&&state.energy)||0)<energyCost)errs.push('本旬精力不足（余 '+(Number(state&&state.energy)||0)+'，需 '+energyCost+'）');
  const inspiration=String((input&&input.inspiration)||'').replace(/\s+/g,' ').trim();
  if(inspiration.length>CRAFT_INSPIRATION_MAX)errs.push('灵感最多 '+CRAFT_INSPIRATION_MAX+' 字');
  return {ok:errs.length===0,errors:errs,data:{materials:mats,energy,energyCost,discount,inspiration}};
}
function craftSkillsFor(category){
  return {绣:['女红'],香:['香道'],药:['医术','药理'],花:['莳花']}[category]||['女红','香道','医术','药理','莳花'];
}
function craftSkillValue(category){ // 杂件取已习手作才艺的最高值
  const sk=(state&&state.protagonist&&state.protagonist.skills)||{};
  let v=0;
  for(const k of craftSkillsFor(category)){const key=skillKeyIn(sk,k);if(key)v=Math.max(v,Number(sk[key])||0)}
  return v;
}
function craftCapQuality(q,category){ // 前端硬封顶：技艺未习最多寻常，20—49最多精巧，50—79最多珍品，80以上才可能绝品
  const v=craftSkillValue(category);
  const cap=v>=80?4:v>=50?3:v>=20?2:1;
  const idx=Math.max(0,CRAFT_QUALITY.indexOf(q));
  return CRAFT_QUALITY[Math.min(idx,cap)];
}
function craftMaterialValue(mats){ // 料钱：按材料品级与份数折算
  return (mats||[]).reduce((a,m)=>{
    const tier=Math.max(1,Math.min(4,Math.round(Number(m&&m.tier)||1)));
    const n=Math.max(1,Math.round(Number(m&&m.count)||1));
    return a+(CRAFT_MAT_VALUE[tier]||2)*n;
  },0);
}
function craftValueParts(parsed,data){ // 估价＝料钱＋工钱：料看品级与份数，工钱看品质
  const matValue=craftMaterialValue(data.materials);
  const labor=CRAFT_QUALITY_VALUE[parsed.quality]||0;
  return {matValue,labor,value:Math.max(1,Math.round(matValue+labor))};
}
function craftConsumeMaterials(s,mats){
  const seen=new Set(),refs=[];
  for(const m of mats){
    const it=craftMaterialRef(s,m.name);
    if(!it||seen.has(it)||m.count!==1)throw new Error('材料「'+m.name+'」不足或重复');
    seen.add(it);refs.push(it);
  }
  if(!refs.length)throw new Error('没有可用材料');
  for(const it of refs)if(--it.count===0)s.inventory.splice(s.inventory.indexOf(it),1);
}
function craftCommit(data,parsed,s){ // 校验通过且 API 返回成功后，才真正扣料、扣精力、入库
  s=s||state;
  for(const m of data.materials){
    if(craftInventoryCount(m.name,s)<m.count)throw new Error('材料「'+m.name+'」不足');
  }
  const embroider=!parsed.hiddenFormula&&parsed.category==='绣'&&data.materials.length&&data.materials.every(m=>m.kind==='绣');
  const discount=embroider?needleworkDutyDiscount('绣',s):0;
  const energyCost=data.energy-discount;
  if((Number(s.energy)||0)<energyCost)throw new Error('精力不足，手作未成');
  craftConsumeMaterials(s,data.materials);
  s.energy=Math.max(0,Math.round((Number(s.energy)||0)-energyCost));
  const worth=craftValueParts(parsed,data);
  const item={
    name:parsed.name,count:1,
    note:'手作·'+parsed.quality+'·'+parsed.traits.join('・'),
    usable:parsed.usable,pawnable:parsed.pawnable,src:'手作',
    crafted:true,category:parsed.category,quality:parsed.quality,traits:parsed.traits,
    description:parsed.description,effect:parsed.effect,
    inspiration:data.inspiration,
    materials:data.materials.map(m=>m.name+'×'+m.count),
    energy:energyCost,
    ...(discount?{needleworkSaved:discount}:{}),
    ...(parsed.stitchPenalty?{stitchPenalty:true}:{}),
    maker:(s.protagonist&&s.protagonist.name)||'',
    madeAt:fmtTime(),
    matValue:worth.matValue,labor:worth.labor,craftValue:worth.value
  };
  if(parsed.scentOrder?.length)item.scentOrder=parsed.scentOrder;
  if(parsed.hiddenFormula)item.hiddenFormula=parsed.hiddenFormula;
  else if(parsed.craftFx){item.craftFx=parsed.craftFx;item.scentTone=parsed.scentTone;}
  const storedItem=craftPushItemTo(s,item); // 用捕获的存档入库：避免请求期间切换存档后写错档
  if(typeof acquiredThisTurn!=='undefined'&&Array.isArray(acquiredThisTurn)){
    acquiredThisTurn.push({name:item.name,usable:item.usable,pawnable:item.pawnable});
    if(typeof flushAcquired==='function')flushAcquired(); // 手作成品当场提示，不等下次结算
  }
  const c=s.craft=s.craft&&typeof s.craft==='object'?s.craft:{v:1,history:[]};
  if(!Array.isArray(c.history))c.history=[];
  c.history.push({turn:s.turn,time:fmtTime(),name:item.name,quality:item.quality,traits:item.traits,materials:item.materials,energy:item.energy,inspiration:item.inspiration});
  if(c.history.length>30)c.history=c.history.slice(-30);
  c.lastItem={turn:s.turn,name:item.name,quality:item.quality,traits:item.traits,inspiration:item.inspiration}; // 供下一轮回合提醒主持人：成品可能对应任务，相赠时须落账兑现
  if(typeof logXunAction==='function')logXunAction('手作·'+item.name,s!==state||parsed.hiddenFormula?'':parsed.category==='绣'?'needle':parsed.category==='香'?'incense':'');
  if(typeof syncActionState==='function')syncActionState();
  
  return storedItem;
}
const CRAFT_FX={
  guest:'点在本宫，留给下次实际接见的来客。喜恶各异，不自动加好感，不耗精力。',
  recovery:'托宫人送给正在养病的妃嫔。本人接受并用过，气血 +10。'
};
const QUIET_SCENT_DISCOUNT={粗陋:2,寻常:4,精巧:5,珍品:6,绝品:7};
function quietScentDiscount(quality){
  return Object.hasOwn(QUIET_SCENT_DISCOUNT,quality)?QUIET_SCENT_DISCOUNT[quality]:2;
}
function craftEffectDescription(it){
  if(it?.craftFx!=='quiet')return it?.effect||'';
  return `本旬每次「临帖／读谱」少耗 ${quietScentDiscount(it.quality)} 点精力。行囊点使用，不耗精力，同旬不叠加。`;
}
function craftRandomName(category,rng=dice,shape=''){
  const stems=['疏月','折枝','微雨','归雁','晴岚','流霞','远岫','栖鹤','暮云','溪月','白露','晚雪','兰舟','墨痕','拂柳','青筠'];
  const middle=['浅','叠','细','新','疏','晚','初','明','轻','闲','寒','小'];
  const forms={绣:[['荷包',['绣荷包','绢荷包']],['扇套',['绣扇套','绢扇套']],['帕',['绣帕','锦帕']]],
    香:[['香饼',['香饼']],['香丸',['香丸']],['香片',['香片']]],药:[['丸',['丸']],['散',['散']]]};
  const ends=(forms[category]||[]).find(([form])=>form===shape)?.[1]||{绣:['绣作','绣件'],香:['香篆','香品'],药:['小方','药剂']}[category]||['小样'];
  const pick=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
  return pick(stems)+pick(middle)+pick(ends);
}
const CRAFT_BIAS={
  quiet:['雪茶香芯','白梅香屑','青竹香末','竹雪香屑','清汀香末','霁雪香片','松窗香屑'],
  guest:['松脂香饼','绛檀香屑','青柑香末','蜜梨香粒','暖木香屑','兰露香绒','琥珀松香'],
  recovery:['素云根','暖岫芽','云弦仁','扶霜芽','映霞皮','暖云根','月照藤','松岚果']
};
function craftMaterialBias(name){
  return Object.keys(CRAFT_BIAS).find(fx=>CRAFT_BIAS[fx].includes(name))||'';
}
function craftScentOrder(mats,order){
  const names=mats.map(m=>typeof m==='string'?m:m?.name);
  if(!Array.isArray(order)||order.length!==names.length||new Set(order).size!==names.length||
    !order.every(n=>names.includes(n)))return [];
  return order.slice();
}
function craftEffectWeights(category,mats=[],order=null){
  const unique=new Set(mats.map(m=>typeof m==='string'?m:m?.name).filter(Boolean));
  const extra=fx=>Math.min(2,[...unique].filter(n=>craftMaterialBias(n)===fx).length);
  const layers=category==='香'?craftScentOrder(mats,order):[];
  const layerBonus=fx=>layers.length<2?0:
    (craftMaterialBias(layers[0])===fx?2:0)+(craftMaterialBias(layers.at(-1))===fx?1:0);
  return category==='香'?[['quiet',1+extra('quiet')+layerBonus('quiet')],['guest',1+extra('guest')+layerBonus('guest')],['',1]]:
    category==='药'?[['recovery',1+extra('recovery')],['',1]]:[['',1]];
}
function rollCraftEffect(category,mats=[],rng=dice,order=null){
  const weights=craftEffectWeights(category,mats,order);
  let roll=rng()*weights.reduce((n,[,w])=>n+w,0);
  for(const [kind,weight] of weights){roll-=weight;if(roll<0)return kind;}
  return '';
}
function craftAssignOutcome(parsed,s,nameRoll=dice,fxRoll=dice,mats=[],order=null){
  const category=parsed.category;
  const names=new Set((s.inventory||[]).map(it=>it.name));
  let name=craftRandomName(category,nameRoll,parsed.form);
  for(let i=0;i<8&&names.has(name);i++)name=craftRandomName(category,nameRoll,parsed.form);
  if(names.has(name)){
    const base=name,ord='甲乙丙丁戊己庚辛壬癸';
    for(let i=0;names.has(name);i++)name=base+ord[i%10]+(i>=10?Math.floor(i/10)+1:'');
  }
  const scentOrder=category==='香'?craftScentOrder(mats,order):[];
  const craftFx=rollCraftEffect(category,mats,fxRoll,scentOrder);
  const traits=(parsed.traits||[]).filter(t=>!/药效|催情|安神|止血|活血|解毒|有毒|剧毒|致幻|迷魂|提神/.test(t));
  return {...parsed,name,traits,craftFx,scentOrder,scentTone:craftFx==='guest'?Math.floor(nameRoll()*3):undefined,
    usable:craftFx==='quiet'||craftFx==='guest',
    effect:(craftFx==='quiet'?craftEffectDescription({craftFx,quality:parsed.quality}):CRAFT_FX[craftFx])||(category==='绣'?'只作赏玩或相赠，无额外加成。':'没有额外效用。')};
}
function lightCraftScent(it,s=state){
  const fx=it?.craftFx;
  if(!it?.crafted||it.category!=='香'||it.usable===false||!['quiet','guest'].includes(fx))return null;
  const c=s.craft||(s.craft={v:1,history:[]});
  const turn=s.turn||0;
  if(fx==='quiet'&&c.quietTurn===turn)return {note:'本旬静读香已生效，不叠加。'};
  if(fx==='guest'&&c.guestScent)return {note:'殿中已有待客香，留到接见来客后再点。'};
  if(state!==s||!consumeInventoryRef(it))return null;
  if(fx==='quiet'){
    c.quietTurn=turn;c.quietDiscount=quietScentDiscount(it.quality);
    return {used:true,note:`静读香已点好：本旬每次临帖／读谱少耗 ${c.quietDiscount} 点精力。`};
  }
  c.guestScent={name:it.name,id:turn+':'+it.name,tone:Number(it.scentTone)||0};
  return {used:true,note:'待客香已点好：下一次实际接见来客时生效。'};
}
function practiceScentDiscount(mode,s=state){
  if(mode!=='book'||!s?.craft||s.craft.quietTurn!==(s.turn||0))return 0;
  const value=s.craft.quietDiscount;
  return Object.values(QUIET_SCENT_DISCOUNT).includes(value)?value:2;
}
function embroideryQuality(data, result, skill=craftSkillValue('绣')){
  const average=data.materials.reduce((n,m)=>n+m.tier,0)/data.materials.length;
  const score=Math.min(100,skill)*.55 + (data.energy-CRAFT_ENERGY_MIN)*.55 +
    (average-1)*8 + Math.min(6,(data.materials.length-1)*2);
  const earned=[12,34,56,82].filter(floor=>score>=floor).length;
  const cap=skill>=80?4:skill>=50?3:skill>=20?2:1;
  const penalty=result?.penalty===1?1:0;
  return CRAFT_QUALITY[Math.max(0,Math.min(cap,earned)-penalty)];
}
function kitchenMetaOf(name){
  const key=String(name||'').trim();
  if(Object.hasOwn(KITCHEN_MATERIALS,key)){
    const k=KITCHEN_MATERIALS[key];
    return {kind:'食',tier:Number(k.tier)||1,tags:['食'].concat(k.tags||[])};
  }
  const c=CRAFT_MATERIALS[key];
  if(c&&KITCHEN_SHARED.indexOf(key)>=0)return {kind:'食',tier:Number(c.tier)||1,tags:['食'].concat(c.tags||[])};
  return null;
}
function kitchenMaterialsInBag(){return workshopMaterials(true)}
function cookSkillValue(){
  const sk=(state&&state.protagonist&&state.protagonist.skills)||{};
  const key=skillKeyIn(sk,'烹饪');
  return key?Number(sk[key])||0:0;
}
function kitchenMaidCooks(s=state){
  return servantRows(s).filter(({id,n,sv})=>sv.role==='maid'&&servantHasJob(sv,'膳食')&&!npcStoryExit(s,id,n))
    .map(({id,n,sv})=>({id,name:n.realName||n.name||id,specialist:sv.skill==='膳食',skill:sv.skill==='膳食'?55:15}))
    .sort((a,b)=>b.skill-a.skill);
}
function kitchenDelegatedThisTurn(s=state){return !!s?.kitchen&&s.kitchen.delegatedTurn===s.turn}
function cookCapQuality(q,v=cookSkillValue(),bonus=0){ // 烹饪 20 精巧、50 珍品、80 绝品
  const cap=v>=80?4:v>=50?3:v>=20?2:1;
  const idx=Math.max(0,COOK_QUALITY.indexOf(q));
  return COOK_QUALITY[Math.min(idx+bonus,cap)];
}
function cookValidate(input){ // 只校验、不扣料
  const errs=[];
  if(!state||!state.protagonist)errs.push('尚未开局');
  const rawMats=Array.isArray(input&&input.materials)
    ? input.materials
    : (input&&input.materials&&typeof input.materials==='object'
      ? Object.keys(input.materials).map(name=>({name,count:input.materials[name]}))
      : []);
  if(!rawMats.length)errs.push('至少放一样食材');
  const mats=[],seen=new Set();
  for(const x of rawMats){
    const name=String((x&&x.name)||x||'').trim();
    if(!name)continue;
    const count=Number(x?.count??1);
    if(count!==1){errs.push('「'+name+'」每种食材只能放 1 份');continue;}
    if(seen.has(name)){errs.push('「'+name+'」放了不止一次');continue}
    seen.add(name);
    const meta=kitchenMetaOf(name);
    if(!meta){errs.push('「'+name+'」不是厨下可用的食材');continue}
    const have=craftInventoryCount(name);
    if(have<count)errs.push('「'+name+'」不够（有 '+have+' 份，需 '+count+' 份）');
    mats.push({name,count,kind:'食',tier:meta.tier,tags:meta.tags});
  }
  if(!mats.length&&!errs.length)errs.push('至少放一样食材');
  if(input?.mode!=null&&!['self','maid'].includes(input.mode))errs.push('请重新选择下厨人');
  if(mats.length>COOK_MAX_KINDS)errs.push('食材至多 '+COOK_MAX_KINDS+' 种');
  const total=mats.reduce((a,m)=>a+m.count,0);
  if(total>COOK_MAX_TOTAL)errs.push('食材总数至多 '+COOK_MAX_TOTAL+' 份');
  const delegated=input?.mode==='maid';
  const cook=delegated?kitchenMaidCooks().find(x=>x.id===input?.maidId):null;
  const energy=delegated?0:Number(input&&input.energy);
  if(delegated){
    if(!cook)errs.push('请选择一位负责膳食的本宫宫女');
    if(kitchenDelegatedThisTurn())errs.push('本旬已请宫女代做');
  }else{
    if(!Number.isInteger(energy)||energy<COOK_ENERGY_MIN||energy>COOK_ENERGY_MAX)errs.push('精力须在 '+COOK_ENERGY_MIN+'—'+COOK_ENERGY_MAX+' 之间');
    if((Number(state&&state.energy)||0)<energy)errs.push('本旬精力不足（余 '+(Number(state&&state.energy)||0)+'）');
  }
  const inspiration=String((input&&input.inspiration)||'').replace(/\s+/g,' ').trim();
  if(inspiration.length>COOK_INSPIRATION_MAX)errs.push('灵感最多 '+COOK_INSPIRATION_MAX+' 字');
  return {ok:errs.length===0,errors:errs,data:{materials:mats,energy,inspiration,cook}};
}
function cookValueParts(parsed,data){ // 菜的估价与精力回补：品质、投入精力、食材三者一起算
  const matValue=craftMaterialValue(data.materials);
  const labor=parsed.dark?0:(COOK_LABOR[parsed.quality]||0); // 做坏了没手艺钱，只当半价料处理
  const eBase=COOK_RESTORE[parsed.quality]||0;
  const eLabor=Math.round((Number(data.energy)||0)/10);
  const eMat=Math.min(6,(data.materials||[]).reduce((a,m)=>a+Math.max(0,(Number(m.tier)||1)-1)*(Number(m.count)||1),0));
  return {
    matValue,labor,value:Math.max(1,Math.round(parsed.dark?matValue*0.5:matValue+labor)),
    cookEnergy:parsed.dark?0:Math.max(0,eBase+eLabor+eMat),
    eBase,eLabor,eMat
  };
}
function cookCommit(data,parsed,s){
  s=s||state;
  for(const m of data.materials){
    if(craftInventoryCount(m.name,s)<m.count)throw new Error('食材「'+m.name+'」不足');
  }
  if(data.cook){
    const cook=kitchenMaidCooks(s).find(x=>x.id===data.cook.id);
    if(!cook||cook.skill!==data.cook.skill||kitchenDelegatedThisTurn(s))throw new Error('代做条件已变，菜未入行囊');
  }else if((Number(s.energy)||0)<data.energy)throw new Error('精力不足，菜未做成');
  craftConsumeMaterials(s,data.materials);
  if(!data.cook)s.energy=Math.max(0,Math.round((Number(s.energy)||0)-data.energy));
  const p=s.protagonist=s.protagonist||{};
  p.skills=p.skills||{};
  const oldSkill=Number(p.skills['烹饪'])||0;
  const qIdx=Math.max(0,COOK_QUALITY.indexOf(parsed.quality));
  const skillGain=data.cook?0:paceDelta(1+(qIdx>=2?1:0),s);
  if(!data.cook)p.skills['烹饪']=Math.min(SKILL_MAX,oldSkill+skillGain);
  const wisdomGain=data.cook?0:recordWisdomPractice(s,'烹饪',oldSkill,p.skills['烹饪']);
  const worth=cookValueParts(parsed,data);
  const cookEnergy=worth.cookEnergy;
  const item={
    name:parsed.name,count:1,kind:'食物',
    note:'小厨房·'+parsed.quality+(parsed.dark?'·黑暗料理':'')+'·'+parsed.traits.join('・'),
    usable:true,pawnable:true,src:'小厨房',
    cook:true,dark:!!parsed.dark,quality:parsed.quality,traits:parsed.traits,tasteTags:foodTasteTags({...parsed,cook:true}),
    description:parsed.description,effect:parsed.effect,
    inspiration:data.inspiration,
    materials:data.materials.map(m=>m.name+'×'+m.count),
    energy:data.energy,maker:data.cook?.name||p.name||'',madeAt:fmtTime(),
    matValue:worth.matValue,labor:worth.labor,craftValue:worth.value,
    cookEnergy,cookQi:!parsed.dark&&qIdx>=2,cookGlow:!parsed.dark&&qIdx>=4,
    skillGain
  };
  const storedItem=craftPushItemTo(s,item);
  if(typeof acquiredThisTurn!=='undefined'&&Array.isArray(acquiredThisTurn)){
    acquiredThisTurn.push({name:item.name,usable:true,pawnable:true});
    if(typeof flushAcquired==='function')flushAcquired();
  }
  const k=s.kitchen=s.kitchen&&typeof s.kitchen==='object'?s.kitchen:{v:1,history:[]};
  if(!Array.isArray(k.history))k.history=[];
  if(data.cook)k.delegatedTurn=s.turn;
  k.history.push({turn:s.turn,time:fmtTime(),maker:item.maker,name:item.name,quality:item.quality,dark:!!parsed.dark,traits:item.traits,materials:item.materials,energy:item.energy,inspiration:item.inspiration,skillGain});
  if(k.history.length>30)k.history=k.history.slice(-30);
  k.lastDish={turn:s.turn,name:item.name,quality:item.quality,dark:!!parsed.dark,traits:item.traits,inspiration:item.inspiration,skillGain};
  if(typeof logXunAction==='function')logXunAction((data.cook?'宫女代做':'下厨')+'·'+item.name,s===state&&!data.cook&&!item.dark?'cook':'');
  if(typeof syncActionState==='function')syncActionState();
  
  storedItem.wisdomGain=wisdomGain;
  return storedItem;
}
const WL_HIGH_RANKS = {
  '贵妃':'正二品 贵妃','贤妃':'从二品 贤妃','良妃':'从二品 良妃','淑妃':'从二品 淑妃',
  '德妃':'从二品 德妃','妃':'正三品 妃','贵嫔':'正四品 贵嫔','嫔':'从四品 嫔'
};
const WL_LOW_RANKS = {
  '贵人':'正五品 贵人','才人':'从五品 才人','美人':'正六品 美人','宝林':'从六品 宝林',
  '常在':'正七品 常在','答应':'从七品 答应','选侍':'正八品 选侍','更衣':'从八品 更衣','采女':'正九品 采女'
};
function wlPick(a){return a[Math.floor(dice()*a.length)]}
function wlInt(a,b){return a+Math.floor(dice()*(b-a+1))}
function wlShuffle(a){const c=a.slice();for(let i=c.length-1;i>0;i--){const j=Math.floor(dice()*(i+1));const t=c[i];c[i]=c[j];c[j]=t}return c}
function wlPickN(a,n){return wlShuffle(a).slice(0,n)}
function normalizeFamilyBackstory(text){
  return typeof text==='string'?text.trim().slice(0,300):'';
}
function openingFearByRank(rank){
  const grade=RANK_GRADE[RANK_ORDER[rankScoreOf(rank)]];
  const index=1+[...COURT_GRADES].reverse().indexOf(grade);
  return [5,8,11,14,17,20,23,26,29,32,35,38,44,50,57,63,71,79][index];
}
function buildOpeningWorld(proto,table=null){
  if(normalizeFamilyBackstory(proto.familyBackstory))proto={...proto,family:'自拟家世',origin:'自拟身世'};
  const seats=openingSeats(table,proto.rank);
  const d=wlPick(WORLD_LIB.dynasties);
  const era=wlPick(d.eras);
  const eraYear=wlInt(1,8);
  const disposition=proto.emperorPersona?{text:proto.emperorPersona}:wlPick(WORLD_LIB.emperorTraits);
  const emperor={
    name:d.surname+wlPick(WORLD_LIB.emperorNames),
    age:wlInt(20,30),
    traits:typeof disposition==='string'?disposition:'',
    health:wlPick(WORLD_LIB.emperorHealth),
    hobby:wlPick(WORLD_LIB.emperorHobbies)
  };
  if(disposition.text)emperor.persona=String(disposition.text).slice(0,1000);
  const hasQueen=true; // 开局必有中宫：三系之一由皇后领衔
  const dowager=dice()<0.7?Object.assign({},wlPick(WORLD_LIB.dowagers)):null;
  if(dowager&&!hasQueen)dowager.stance=dowager.stance.replace(/皇后/g,'主位');
  const time={era,year:eraYear,month:3,xun:'上旬'};
  const metAt=fmtTime(time);
  const used=new Set([proto.name, emperor.name, dowager?dowager.title:'']);
  const otherSurnames=WORLD_LIB.surnames.filter(x=>x!==d.surname);
  const takeName=(make)=>{
    for(let i=0;i<40;i++){const n=make();if(n&&!used.has(n)){used.add(n);return n}}
    return make()+wlInt(2,9);
  };
  const makeConsortName=(short)=>{ // 本名不入称谓：称谓随位份（姓+位份），本名另取且长期不变
    let surname=wlPick(otherSurnames),name='';
    for(let i=0;i<40;i++){
      const s=i?wlPick(otherSurnames):surname;
      if(!used.has(s+short)){surname=s;name=s+short;break}
    }
    if(name)used.add(name);else{name=surname+short+wlInt(2,9);used.add(name)}
    const realName=takeName(()=>surname+wlPick(WORLD_LIB.givenNames));
    return{name,realName};
  };

  /* 宫殿：中宫固定椒房殿，其余高位各占一宫 */
  const allPalaces=WORLD_LIB.palaces.slice();
  const jiaofang=allPalaces.find(p=>p.name==='椒房殿');
  const restPalaces=wlShuffle(allPalaces.filter(p=>p.name!=='椒房殿'));

  const consorts=[];
  const highTitles=seats?.high||wlPickN(['贵妃','贤妃','良妃','淑妃','德妃','妃','贵嫔','嫔'],2); // 高位只设两位，连中宫共三系
  let palaceIdx=0;
  /* 性情发牌：整副词表洗一次、逐人发牌（用尽再重洗）——一局之内性情覆盖面广、不扎堆撞车 */
  let personaDeck=[];
  const dealPersona=n=>{
    const out=[];
    while(out.length<(n||2)){
      if(!personaDeck.length)personaDeck=wlShuffle(PERSONA_ALL);
      const t=personaDeck.pop();
      if(personaCompatible(out,t))out.push(t);
    }
    return out;
  };
  if(hasQueen){
    const surname=wlPick(otherSurnames.filter(x=>x!==proto.name.slice(0,1)));
    const realName=takeName(()=>surname+wlPick(WORLD_LIB.givenNames));
    const queenTraits=dealPersona(wlInt(2,3));
    const queen={name:takeName(()=>'皇后'+surname+'氏'), realName, rank:'正一品 皇后', short:'皇后',
      age:wlInt(21,29), palace:jiaofang, isQueen:true, faction:'',
      traits:queenTraits,
      family:wlPick(WORLD_LIB.highFamilies),
      hidden:{真实性情:personaLine(queenTraits,'最重中宫体面'), 当前目标:'稳住六宫次序，不让任何一派坐大',aimTags:[], 对主控:'尚未留意'}};
    consorts.push(queen);
  }
  for(const short of highTitles){
    const palace=restPalaces[palaceIdx++];
    if(!palace)break;
    const rank=WL_HIGH_RANKS[short];
    const {name,realName}=makeConsortName(short);
    const traits=dealPersona(wlInt(2,3));
    consorts.push({name, realName, rank, short, age:wlInt(18,30), palace, isQueen:false, faction:'',
      traits,
      family:wlPick(WORLD_LIB.highFamilies),
      hidden:{
        真实性情:personaLine(traits),
        ...npcInitialAim('high'),
        对主控:'先看她的分量与用处'
      }});
  }

  /* 低位妃嫔：分居各宫侧殿 */
  const lowTitles=seats?.low||wlPickN(Object.keys(WL_LOW_RANKS),5); // 低位固定五人：随机依附三系或不入
  // 先预留玩家的侧殿，再分配同宫住户。不能等到读档纠偏才给人换住处。
  const hall=residenceRankHall(proto.rank);
  const main=wlPick(consorts.filter(c=>!c.isQueen));
  const highForLow=consorts.slice();
  const sideCount=new Map(highForLow.map(c=>[c,c===main&&hall!=='正殿'?1:0]));
  for(const short of lowTitles){
    const rank=WL_LOW_RANKS[short];
    const {name,realName}=makeConsortName(short);
    const main=wlPick(highForLow.filter(c=>sideCount.get(c)<RESIDENCE_SIDE_CAP));
    sideCount.set(main,sideCount.get(main)+1);
    const traits=dealPersona(wlInt(2,3));
    consorts.push({name, realName, rank, short, age:wlInt(18,27), palace:main.palace, isQueen:false,
      faction:'', mainName:main.name,
      traits,
      family:wlPick(WORLD_LIB.lowFamilies),
      hidden:{
        真实性情:personaLine(traits),
        ...npcInitialAim('low'),
        对主控:'尚不相熟，先看她如何待人'
      }});
  }

  /* 派系：固定三系，中宫与两位高位各领一系；五位低位随机分到不同派系，也可以不加入 */
  const leaders=wlShuffle(consorts.filter(c=>c.isQueen||WL_HIGH_RANKS[c.short]));
  const factionCount=Math.min(3,leaders.length);
  const factions=[];
  for(let i=0;i<factionCount;i++){
    const leader=leaders[i];if(!leader)break;
    const name=leader.isQueen?'中宫':leader.palace.name+'一系';
    const f={name,leader:leader.name,
      stance:leader.isQueen?'主和':wlPick(WORLD_LIB.factionStances),
      goal:leader.isQueen?'稳住中宫':wlPick(WORLD_LIB.factionGoals),members:[]};
    leader.faction=name;
    factions.push(f);
  }
  const lowPool=wlShuffle(consorts.filter(c=>!c.isQueen&&!leaders.includes(c)));
  lowPool.forEach((c,i)=>{
    if(factions.length&&dice()<0.65){
      const f=factions[i%factions.length];
      c.faction=f.name;f.members.push(c.name);
    }
  });

  /* 主控居所：选一位非皇后的高位主位 */
  const ownPalace=hall==='正殿'?restPalaces[palaceIdx]:null;
  const homePalace=ownPalace||main.palace;
  const location=homePalace.name+(ownPalace?'正殿':hall==='正殿'?'侧殿':hall);

  /* 皇嗣 */
  const maxConsortAge=Math.max(...consorts.map(c=>c.age));
  const maxHeirAge=Math.min(12,emperor.age-18,maxConsortAge-18);
  const heirCount=maxHeirAge<0?0:wlPick([0,0,1,1,1,2,2,3]);
  const heirs=[];
  for(let i=0;i<heirCount;i++){
    const age=wlInt(0,maxHeirAge);
    const mothers=consorts.filter(c=>c.age>=age+18);
    if(!mothers.length)continue;
    const mother=wlPick(mothers);
    const given=chooseHeirGiven(d.surname,proto,heirs,used);
    used.add(d.surname+given);
    heirs.push({name:d.surname+given, given, gender:dice()<0.6?'皇子':'皇女',
      age, mother:mother.name, traits:wlPick(WORLD_LIB.heirTraits),
      学识:wlInt(20,60), 礼仪:wlInt(20,60), 体魄:wlInt(25,65), 依赖:0});
  }

  /* 关键下人：世界级的太监总管、侍卫、太医仍从旧库取；本宫宫人另按编制从人物库抽 */
  const eunuch=wlPick(WORLD_LIB.eunuchs);
  const guard=wlPick(WORLD_LIB.guards);
  const physician=wlPick(WORLD_LIB.physicians);
  const originMode=openingServantMode(proto);
  const servantSeeds=servantOpeningSeeds(proto.rank,used,originMode);
  const headSeat=servantSeeds.find(s=>s.sv.job==='掌事')||servantSeeds[0];
  const headMaid=headSeat?{name:headSeat.name,personality:headSeat.entry.traits.join('，')}:wlPick(WORLD_LIB.headMaids);
  const maids=servantSeeds.filter(s=>s.role==='maid').map(s=>({name:s.name,personality:s.entry.traits.join('，')}));

  const npcs={};
  const rels={};
  const addNpc=(name,rank,faction,traits,family,hidden,depth='初识',known=false,realName='',age=null)=>{
    if(!name||npcs[name])return;
    npcs[name]={known, name, rank, faction, realName, age,
      profile:{traits:normalizePersona(traits||[]), biography:family?[{time:metAt,text:`出身${family}`,src:'听说',birthRecord:rank!=='皇嗣'}]:[], impressions:{}, recent:[], depth},
      hidden:hidden||{}};
  };
  const addRelRaw=(who,val)=>{if(who&&!rels[who])rels[who]=val};
  const addRel=(who,type,value)=>addRelRaw(who,{type,value:clamp01_100(value)});

  addNpc('皇帝','皇帝','',[emperor.traits],'',{
    当前目标:'前朝与后宫都求一个稳'
  },'听说',true,emperor.name,emperor.age);
  addRel('皇帝','宠爱',0);

  if(dowager){
    addNpc('太后','太后','',[dowager.personality],dowager.family,{
      真实性情:dowager.personality, 健康:dowager.health, 当前目标:dowager.stance, 对主控:'先看行事，不急着表态'
    },'听说',true,'',50);
  }

  for(const c of consorts){
    addNpc(c.name,c.rank,c.faction,c.traits,c.family,c.hidden,c.isQueen?'听说':'初识',c.isQueen,c.realName,c.age);
    const np=npcs[c.name];
    if(np){ // 帝与妃嫔各有一笔账
      np.residence=c.palace.name+(c.mainName?'侧殿':'正殿'); // 帝宠、旧事、眼下的事
      if(table&&c.isQueen){
        const names=table.正一品.names;
        np.topGrant={name:names.includes('皇后')?'皇后':names[0],office:'中宫'};
      }
      const kids=heirs.filter(h=>h.mother===c.name).length;
      np.child=kids>0;
      ensureConsortVitality(c.name,np,true);
      np.favor=clamp01_100(8+rankScoreOf(c.rank)*2+(c.isQueen?22:0)+(kids?10:0)+wlInt(-6,10));
      // 初始经历只写可核的人物身份。性情和母家都不能证明曾侍疾或得宠。
      np.emperorStory=c.isQueen?'册为中宫':kids?'育有皇嗣':'';
      np.arc='眼下的心思：'+wlPick(['为入冬的份例与人别苗头','盯着中宫行事的分寸，想寻个错处','替母家求一件事，还没寻着由头','与新入宫的人暗中较劲',kids?'想替自己的孩子争个好前程':'想找个肯在御前替自己说话的人','称病避着，不肯站队']);
    }
  }
  for(const h of heirs){
    addNpc(h.name,'皇嗣','',[h.traits],`生母${h.mother}`,{
      生母:h.mother, 性情:h.traits, 对主控:'尚不熟悉'
    },'初识',false,'',h.age);
  }
  for(const [role,person] of [['太监总管',eunuch],['侍卫总领',guard],['掌事姑姑',headMaid],['太医',physician]]){
    addNpc(person.name,role,'',[person.personality],'',{
      真实性情:person.personality, 对主控:'新主子的分量还看不准，先守着本分'
    },'初识',false,'',role==='太医'?40:role==='掌事姑姑'?38:role==='侍卫总领'?25:35);
  }
  for(const s of servantSeeds){
    addNpc(s.name,s.role==='eunuch'?'太监':(s.role==='matron'?'掌事姑姑':'宫女'),'',s.entry.traits,'',{
      真实性情:s.entry.traits.join('，'), 对主控:'刚分到新主子，且看主控待下人如何'
    },'初识',false,'',wlInt(s.entry.age[0],s.entry.age[1]));
    if(npcs[s.name]){
      npcs[s.name].metAt=metAt;
      npcs[s.name].servant=s.sv;
      if(s.sv.dowry){
        npcs[s.name].known=true;
        npcs[s.name].profile.depth='相熟';
        npcs[s.name].hidden.对主控=SERVANT_DOWRY_HINT;
        npcs[s.name].profile.biography.push({time:metAt,text:s.sv.origin,src:'亲见'});
      }else if(s.sv.assignment==='palace'){
        npcs[s.name].known=true;
        npcs[s.name].profile.biography.push({time:metAt,text:SERVANT_PALACE_BIO,src:'亲见'});
      }
      addRel(s.name,'好感',servantStartingAffinity(s.sv));
    }
  }

  /* 主线：入梦定途，路线在此不生成；由入梦选择后 startMainLine 落账 */

  /* 初始行囊 */
  const inventory=[
    {name:'家传玉佩',count:1,note:'贴身之物，不典不卖',pawnable:false,usable:false,src:'家中所赠'},
    {name:'素缎帕子',count:2,note:'',pawnable:true,usable:false,src:'行囊'},
    {name:'宫花一匣',count:1,note:'入宫时内务府所发',pawnable:true,usable:false,src:'内务府'}
  ];
  if(/勋贵|宗室/.test(proto.family||''))inventory.push({name:'赤金缠枝簪',count:1,note:'家里压箱底的体面',pawnable:true,usable:false,src:'家中所赠'});
  // 从九品是最低品，无法由晋位取得。初封官女子只随册给簪，不另发银两和衣料。
  const initialGift=giftByRank.get(rankWithoutGrade(proto.rank));
  if(initialGift===RANK_GIFTS.从九品)inventory.push(rankOrnament(initialGift,'初封'));

  const protagonist=JSON.parse(JSON.stringify(proto));
  delete protagonist.avatar;
  delete protagonist.emperorPersona; // 帝设只认 world.emperor.persona，包括日后移性。
  protagonist.attributes={...protagonist.attributes,忌惮:openingFearByRank(protagonist.rank)};
  const backstory=normalizeFamilyBackstory(protagonist.familyBackstory);
  if(backstory)protagonist.familyBackstory=backstory;
  else delete protagonist.familyBackstory;
  protagonist.maids=maids.map(m=>m.name);
  protagonist.points=protagonist.points||0;
  protagonist.health=protagonist.health||'康健';
  protagonist.salary=`每月${monthlySalaryFor(protagonist.rank)}两，月初份例领取`;

  const openingName=id=>table?npcLifeName(id,{courtTable:table,npcs}):id;
  const state={
    scrollProgress:{lowStart:!addressIsHighRank(protagonist.rank)},
    game:'红墙序', saveVersion:'hqx-1', turn:0,
    time, location, lastNode:`${backstory?'初入红墙':'选秀入宫'}，居${location}`,
    energy:100, energyWarned:false, mealCount:0,
    bedchamber:{log:[],last:null,seq:0}, pregnancy:null, postpartumUntil:0, xunIntent:null,
    heirs:heirs.map((h,i)=>({id:'h-init-'+i,name:h.name,given:h.given,surname:d.surname,gender:h.gender,age:h.age,birthTurn:-h.age*24,
      mother:h.mother,raisedBy:h.mother,traits:[h.traits],health:'康健',
      学识:h['学识'],礼仪:h['礼仪'],体魄:h['体魄'],依赖:h['依赖']})),
    world:{
      dynasty:d.name, surname:d.surname, era, year:eraYear, years:d.years, flavor:d.flavor,
      emperor, dowager: dowager?{title:dowager.title, family:dowager.family, personality:dowager.personality, health:dowager.health, stance:dowager.stance}:null,
      factions:factions.map(f=>f.name),
      factionLeaders:factions.map(f=>({name:f.name, leader:f.leader, stance:f.stance, goal:f.goal})),
      mainConsort:ownPalace?'':main.name, mainPalace:homePalace.name, residence:location,residenceRegistry:true,
      heirs:heirs.length?heirs.map(h=>`${h.gender}${h.name}（${h.age}岁，生母${h.mother}）`).join('；'):'暂无皇嗣',
      keyServants:[eunuch.name,guard.name,headMaid.name,physician.name]
    },
    protagonist, npcs, servantIds:servantSeeds.map(s=>s.name), servantMeta:{affinityUnified:true,originMode},
    relationships:rels, npcMeets:Object.fromEntries(servantSeeds.filter(row=>row.sv.dowry).map(row=>[row.name,6])), npcMeetsV:1, // 陪嫁入宫前已相熟，其他人的新档会面账从零起
    system:{shop:[] /* 货色由 refreshShop 按旬轮换填入 */},
    inventory, items:{}, pending:ownPalace?[]:[{t:`向主位${openingName(main.name)}请安，认一认宫里的人`,touch:1}], // touch=第1旬：新档首条琐事不当发酵处理
    plots:[], plotLedgerV1:true, pawnFix1:true, mainLine:null,dowagerObituary:null,
    chronicle:[{time:fmtTime(time),knownTo:[],text:`${backstory?'入宫':'选秀入宫'}，初封${courtLabel(proto.rank,'',{courtTable:table})}，居${location}；迷糊蝶引路，入梦相问。`}],
    plotMeta:{lastEventTurn:-99,lastBigTurn:-99,rollTurn:-1,graceTurn:3},
    npcGoalCards:{
      ...(ownPalace?{}:{[main.name]:`稳住主位与宫务；留意新来的同宫妃嫔。下一步：等主控来请安`}),
      '皇帝':`前朝求稳，后宫不喜生事；下一步：看今岁${backstory?'入宫':'选秀'}的新人里有没有可留意者`,
      ...(factions[0]?{[factions[0].leader]:`${factions[0].goal}；${factions[0].stance}。下一步：先看新人的行事`}:{})
    },
    recentConfirmedFacts:[
      `${d.name}${era}${eraYear}年三月上旬入宫，初封${courtLabel(proto.rank,'',{courtTable:table})}，居${location}${ownPalace?'': '，主位'+openingName(main.name)}`,
      `当今帝${emperor.name}${emperor.traits?'，'+emperor.traits:''}`,
      '迷糊蝶入梦引路'
    ],
    nextStep:'从住处安排第一旬生活重心'
  };

  for(const it of inventory)if(it.rankGift)Keepsakes.receive(state,it,{npc:'皇帝',reason:'初封',proof:it.rankGift});
  /* 开局按身份、年龄与性情为 NPC 分配头像 */
  {const heirCat={};heirs.forEach(h=>heirCat[h.name]=heirAvatarCat(h));
   const assign=[];
   for(const id in npcs){
     const cat=heirCat[id]||avatarCatFor(state,id,npcs[id].rank);
     npcs[id].avatarCat=cat; // 记下发放时的身份池：皇嗣等泛称旧档回读时仍按皇子/皇女校验
     assign.push({who:id,cat,traits:npcTraits(npcs[id]),age:npcs[id].age});
   }
   const dealt=dealAvatars(assign,usedAvatars(state));
   for(const id in npcs)npcs[id].avatar=dealt[id];}

  /* 开局隐秘：每个在册人物自带一两条秘密，是日后查证线与读心笺的交付物 */
  if(table){state.courtTable=JSON.parse(JSON.stringify(table));validateCourtSave(state)}
  state.secrets=[];state.secretSeq=0;
  for(const id in npcs)if(npcs[id]&&npcs[id].rank)secretAssignS(state,id,npcTraits(npcs[id]));

  /* 开局正文 */
  const closing=wlPick([
    '铜环轻响，宫门在身后合上。',
    '春日的光越过宫墙，照在檐角。',
    '廊外一阵风，吹动了门上的竹帘。',
    '脚下青砖还带着雨水的凉意。'
  ]);
  const maidFlavor=wlPick([
    '有人把窗推开半扇，引了一室春光。',
    '一只茶盏搁在案头，茶还是热的。',
    '箱笼一一落地，廊下的脚步声渐渐远了。'
  ]);
  const familyLabel=(protagonist.family||'').split('：')[0]||'寒门';
  const heirLine=heirs.length
    ? heirs.slice(0,2).map(h=>`${h.gender}${h.name}${h.age}岁，养在${openingName(h.mother)}名下`).join('；')
    : (hasQueen?(table?courtLabel('皇后',consorts[0].name,state):'皇后')+'膝下犹空':'宫中膝下犹空');
  const factionLine=factions.length?factions.map(f=>f.name).join('、')+'各有各的往来':'六宫表面和气';
  const arrival=backstory?'你受封'+courtLabel(protagonist.rank,'',state):
    `你名叫${protagonist.name}，出身${familyLabel}，经选秀入宫，初封${courtLabel(protagonist.rank,'',state)}`;
  const welcome=`${headMaid.name}领着${protagonist.maids.join('、')}来迎，行礼时口称「${consortHonorific(protagonist.rank)}」。${maidFlavor}`;
  const storyPages=[
    {title:'宫门之外',text:`${d.name}立国${d.years}，当今帝${emperor.name}在位第${eraYear}年，年号${era}。${d.flavor}。帝今年${emperor.age}岁${emperor.traits?'，'+emperor.traits:''}。\n\n${dowager?dowager.title+'尚在，'+dowager.stance:'太后已崩逝'}。${factionLine}；${heirLine}。`},
    {title:'初入红墙',text:`${era}${eraYear}年三月初，${arrival}，居${location}${ownPalace?'':'，主位'+openingName(main.name)}。${homePalace.flavor}。${closing}${backstory?'\n\n'+backstory:''}\n\n${welcome}`},
    {title:'入梦',text:'廊下落着最后一线天光。一只朱蝶绕过你的袖口，停在门边。宫人从旁经过，眼皮也没抬。\n\n夜里，你又瞧见了它。朱蝶在帐角合拢翅膀，轻声道：「唤我迷糊蝶便好。入了宫，你有什么心愿？」'}
  ];
  const text=storyPages.map(page=>page.text).join('\n\n');
  const news=[
    `${dowager?dowager.title+'尚在，'+dowager.stance:'太后已崩逝'}`,
    `${factions.map(f=>f.name).join('、')}在宫中各有往来`,
    heirs.length?`${heirs[0].gender}${heirs[0].name}${heirs[0].age}岁`:'宫中暂无皇嗣'
  ].join('；')+'。';

  return {state,text,storyPages,news,todo:state.pending.map(pendText).filter(Boolean)};
}
const HEQIN_EPITHET='宁';
const HEQIN_TITLE=HEQIN_EPITHET+'妃';
const WHO_PLACEHOLDER=/^(宫中来人|来人|某人|某某|众人|宫人|宫女|太监|内侍|侍女|嬷嬷|姑姑|不详|未知|无名|此人|对方|旁人|无|你|我|主控)$/;
function isPlaceholderWho(who){ // 「…」「某人」这类占位不是人：当作没写，交给 parts 与叙述去认人
  const w=String(who==null?'':who).trim();
  if(!w)return true;
  if(/^[\s.。·…⋯、，,．\-—－_~～?？!！:：;；'"“”‘’*＊]+$/.test(w))return true;
  return WHO_PLACEHOLDER.test(w);
}
const NPC_TASTE_POOLS={
  food:['甜口','咸鲜','清淡','酸甜','茶香','酥脆'],
  color:['胭脂红','月白','黛青','浅紫','竹青','杏黄','赭红','烟灰','藕粉','靛蓝','石榴红','松花绿'],
  style:['素净','疏朗','华贵','端正','古朴','灵动','温润','明快','典雅']
};
const FOOD_TASTE_ALIASES={
  甜口:['甜口','偏甜','微偏甜','甜食','甜的','甜味','甘甜','香甜','清甜','蜜甜','绵甜','甜糯','微甜','甜润'],
  咸鲜:['咸鲜','鲜咸','鲜香','咸香','鲜美','鲜浓'],
  清淡:['清淡','清口','清润','清爽','清鲜','淡雅','清甜'],
  酸甜:['酸甜','甜酸','酸甜口','酸甜味','酸甜适口','酸中带甜','甜中带酸','酸酸甜甜','酸甘'],
  茶香:['茶香','茶味','茶韵','茶气','茶香清冽'],
  酥脆:['酥脆','香脆','酥松','松脆','酥香','松酥','松酥可口']
};
const FOOD_TASTE_PRESET={
  桂花糕:['甜口'],松子酥:['酥脆'],莲子羹:['清淡'],山药糕:['清淡'],蜂蜜饮:['甜口'],杏仁酪:['清淡'],
  梅子汤:['酸甜'],栗子糕:['甜口'],芝麻糊:['甜口'],豆沙酥:['酥脆','甜口'],桂圆羹:['甜口'],茶汤:['茶香'],
  豆豉蒸豆腐:['咸鲜'],玫瑰酥:['酥脆','甜口'],桂花糖藕:['甜口'],枣泥糕:['甜口'],莲叶饭团:['咸鲜','清淡'],
  蜜饯:['酸甜'],梅子:['酸甜'],腌梅子:['酸甜'],果脯:['甜口'],糖渍果子:['甜口'],蜜枣:['甜口'],炒栗子:['甜口']
};
const OLD_NPC_STYLE={清雅简素:'素净',疏朗留白:'疏朗',浓丽繁密:'华贵',端正对称:'端正',朴拙古意:'古朴',轻巧灵动:'灵动',温润柔和:'温润',明快利落:'明快'};
const NPC_TASTE_LABEL={food:'口味',color:'颜色',style:'风格'};
function normalizeFoodTasteTags(raw){
  const rows=Array.isArray(raw)?raw:typeof raw==='string'?[raw]:[];
  const choices=Object.entries(FOOD_TASTE_ALIASES);
  const tags=rows.flatMap(t=>typeof t==='string'?t.split(/[、，,；;／/·・]+/u).map(x=>x.trim()):[])
    .map(t=>Object.hasOwn(FOOD_TASTE_ALIASES,t)?t:choices.find(([,words])=>words.includes(t))?.[0]);
  return [...new Set(tags.filter(Boolean))].slice(0,2);
}
function foodTasteTags(item){
  if(!item||item.dark||item.mat||item.craftFx==='recovery'||item.crafted&&!item.cook||
    !(item.cook||item.kind==='食物'||item.kind==='吃食'))return [];
  const tags=normalizeFoodTasteTags(item.tasteTags);
  if(tags.length)return tags;
  if(item.cook)return normalizeFoodTasteTags(item.traits);
  return item.src==='市集'?normalizeFoodTasteTags(FOOD_TASTE_PRESET[item.name]):[];
}
function npcTasteKey(s,who){
  const w=String(who||'').trim();
  if(!w||w===s?.protagonist?.name||Object.hasOwn(Object.prototype,w)||w==='@emperor')return '';
  const key=courtNpcKey(s,w);
  if(key&&isEmperorInSave(s,key))return '@emperor';
  return key&&Object.hasOwn(s?.npcs||{},key)?key:'';
}
function npcTasteIndex(seed,size){
  let h=2166136261;
  for(const ch of seed)h=Math.imul(h^ch.codePointAt(0),16777619);
  return (h>>>0)%size;
}
function npcTasteOf(s,who){
  const key=npcTasteKey(s,who);
  if(!key)return null;
  if(!s.npcTastes||typeof s.npcTastes!=='object'||Array.isArray(s.npcTastes))s.npcTastes={};
  const prev=Object.hasOwn(s.npcTastes,key)?s.npcTastes[key]:null;
  const seed=[s.protagonist?.name,s.world?.emperor?.name,key,s.npcs?.[key]?.realName].join('|');
  if(prev&&Array.isArray(prev.discovered)&&Object.keys(NPC_TASTE_POOLS).every(k=>NPC_TASTE_POOLS[k].includes(prev.values?.[k])))return prev;
  const migrated={...prev?.values};
  if(Object.hasOwn(FOOD_TASTE_PRESET,migrated.food))migrated.food=FOOD_TASTE_PRESET[migrated.food][0];
  if(Object.hasOwn(OLD_NPC_STYLE,migrated.style))migrated.style=OLD_NPC_STYLE[migrated.style];
  const values=Object.fromEntries(Object.entries(NPC_TASTE_POOLS).map(([k,pool])=>[k,pool.includes(migrated[k])?migrated[k]:pool[npcTasteIndex(seed+'|'+k,pool.length)]]));
  const discovered=Array.isArray(prev?.discovered)?Object.keys(values).filter(k=>values[k]===migrated[k]&&prev.discovered.includes(k)):[];
  return s.npcTastes[key]={values,discovered};
}
function knownNpcTastes(s,who){
  const key=npcTasteKey(s,who);
  const row=key&&s?.npcTastes?.[key];
  return Object.entries(NPC_TASTE_LABEL).flatMap(([id,label])=>row?.discovered?.includes?.(id)&&NPC_TASTE_POOLS[id].includes(row?.values?.[id])
    ?[{id,label,value:row.values[id]}]:[]);
}
function revealMatchedNpcTaste(s,who,match){
  const {id,value}=match||{};
  if(!Object.hasOwn(NPC_TASTE_POOLS,id)||npcStoryExit(s,who))return null;
  const row=npcTasteOf(s,who);
  if(!row||row.discovered.includes(id)||row.values[id]!==value)return null;
  row.discovered.push(id);
  return {id,label:NPC_TASTE_LABEL[id],value,who};
}
function npcTasteFoodMatches(item,value){
  if(!value)return false;
  const tags=foodTasteTags(item);
  // 酸甜也带甜味；喜欢甜口的人可以吃得惯，反过来单甜不算酸甜。
  return tags.includes(value)||value==='甜口'&&tags.includes('酸甜');
}
function courtNpcKey(s,who){
  const w=typeof who==='string'?who.trim():'';
  if(!w||!s||isPlaceholderWho(w))return '';
  const npcs=s.npcs||{};
  if(Object.hasOwn(npcs,w)&&npcs[w])return w;
  const candidates=new Set();
  const emp=isEmperorInSave(s,w),dowager=isDowagerOf(s,w),queen=['皇后','皇后娘娘','中宫'].includes(w);
  for(const [id,n] of Object.entries(npcs)){
    if(!n)continue;
    if(n.name===w||n.realName===w||emp&&isEmperorInSave(s,id)||dowager&&isDowagerOf(s,id)||
       queen&&rankTitleOf(n.rank)==='皇后'&&!npcStoryExit(s,id)||
       isConsortNpc(id,n)&&npcLifeName(id,s)===w)candidates.add(id);
    if(candidates.size>1)return '';
  }
  if(candidates.size)return candidates.values().next().value;
  if(emp)return Object.keys(s.relationships||{}).find(id=>isEmperorInSave(s,id))||'皇帝';
  return '';
}
function canonicalSceneWho(who){return courtNpcKey(typeof state!=='undefined'&&state,who)}
const STUDIO_QUOTA=2;
const STUDIO_ENERGIES=[10,20,30];
const STUDIO_TITLE_MAX=40;
const STUDIO_PAPERS=[
  {id:'li',name:'份例纸墨',cost:0,bonus:0,desc:'寻常纸墨。'},
  {id:'jia',name:'佳纸良墨',cost:8,bonus:7,desc:'宣纸徽墨，浓淡易分，笔锋立得住。'},
  {id:'chengxin',name:'澄心堂纸',cost:25,bonus:15,desc:'南唐旧制，滑如春冰；好纸配好墨，最见工夫。'}
];
const STUDIO_FORMS={
  字:[
    {id:'kai',name:'楷书',traits:['端正','法度'],line:'点画端严，间架守法'},
    {id:'xing',name:'行书',traits:['流转','洒脱'],line:'笔意连贯，行气自成'},
    {id:'xiaokai',name:'小楷',traits:['清秀','精谨'],line:'字字如豆，笔笔不苟'},
    {id:'lishu',name:'隶书',traits:['古拙','沉厚'],line:'蚕头燕尾，古意盎然'}
  ],
  画:[
    {id:'shanshui',name:'山水',traits:['高远','清旷'],line:'远山淡墨，近树浓皴'},
    {id:'huaniao',name:'花鸟',traits:['妍丽','生动'],line:'花枝顾盼，翎毛欲动'},
    {id:'renwu',name:'人物',traits:['传神','工细'],line:'衣纹流转，眉眼含情'},
    {id:'lanzhu',name:'兰竹',traits:['清劲','疏朗'],line:'叶分个字，枝挺如玉'}
  ]
};
const STUDIO_SUBJECTS={
  字:['秋兴','心经','兰亭','家书','旧诗','扇面','屏风','雪夜'],
  画:['秋山','寒江','春禽','墨竹','兰石','仕女','溪岸','梅影','荷塘','远岫']
};
const STUDIO_QUALITY_TRAIT={'粗陋':'笔力未稳','寻常':'中规中矩','精巧':'气韵初成','珍品':'笔墨精妙','绝品':'神来之笔'};
function studioPaper(id){return STUDIO_PAPERS.find(p=>p.id===id)||STUDIO_PAPERS[0]}
function studioForm(type,id){const list=STUDIO_FORMS[type==='画'?'画':'字'];return list.find(f=>f.id===id)||list[0]}
function studioSkillOf(s,type){ // 写字看「书」，作画看「画」；未解锁返回 key=null
  const sk=(s&&s.protagonist&&s.protagonist.skills)||{};
  const key=skillKeyIn(sk,type==='画'?'画':'书');
  return {key:key||null,value:key?(Number(sk[key])||0):null};
}
function studioQualityOf(score,skill){ // 分数定档，造诣封顶：未至20最多寻常，20—49精巧，50—79珍品，80以上才可能绝品
  const tier=score>=86?'绝品':score>=66?'珍品':score>=46?'精巧':score>=26?'寻常':'粗陋';
  const cap=skill>=80?'绝品':skill>=50?'珍品':skill>=20?'精巧':'寻常';
  return CRAFT_QUALITY[Math.min(CRAFT_QUALITY.indexOf(tier),CRAFT_QUALITY.indexOf(cap))];
}
function studioDescribe(type,form,quality,paper,title){
  const qLine={
    字:{粗陋:'笔画尚有些浮，收锋处散了力气。',寻常:'通篇平正，只是还欠一点精神。',精巧:'行间疏密得宜，已见章法。',珍品:'墨色枯润相生，字里有了筋骨。',绝品:'一气呵成，笔断意连，几乎不似人手。'},
    画:{粗陋:'墨色有些滞，远近也糊在一处。',寻常:'形貌大体不差，气韵还差一层。',精巧:'皴染渐有层次，题款也压得住。',珍品:'笔墨相发，山色空蒙，已自成一境。',绝品:'落笔如有神助，看久了竟觉纸上有风。'}
  };
  let d=`${form.line}；${qLine[type][quality]}`;
  d+=title?`题款：「${title}」。`:(type==='画'?'未及题款，只在石角钤了一方小印。':'未及题款，落款处只写了一个小字。');
  d+=`用的是${paper.name}。`;
  return d;
}
function studioFlavor(type,quality,paper){
  const lines={
    字:{
      粗陋:['笔尖一落就洇了墨。你皱着眉写完，越看越觉得拿不出手——倒也不必扔，留着往后比对。','写了半日，腕子发酸，字却还是软塌塌的。你搁下笔，知道这火候急不得。'],
      寻常:['你照着旧帖写了一幅，笔下有几分样子，到底还欠些精神。','一张纸写完，自己退后半步端详，说不上好，也说不上坏。'],
      精巧:['你写废了两张纸，第三张才算顺眼。墨色匀净，只是题款处略紧了些。','落笔时心里有数，收锋也稳。写完看看，至少这一幅拿得出手。'],
      珍品:['你研墨铺纸，先把章法在心里走了一遍，才落笔。收锋时退后半步，笔画之间已有了自己的筋骨。','灯下写到更漏三转，最后一笔落下，纸上的字像是自己站住了。'],
      绝品:['你屏息落笔，一气呵成。搁笔时腕上微汗，纸上墨色未干，竟连自己都怔了一怔——这一幅，怕是你至今写得最好的。']
    },
    画:{
      粗陋:['墨调得太浓，山石糊成一团。你搁了笔，到底不甘心，又在角上补了两笔。','画到一半就觉出不对，远近拉不开。你叹口气，把纸卷起来收进匣底。'],
      寻常:['你照着旧谱勾了轮廓，再慢慢染开。形貌大体不差，气韵还差一层。','一幅画完，花去半日。看着尚可，只是没有让自己眼前一亮的地方。'],
      精巧:['皴染渐渐有了层次。你退后两步看，觉得这一幅已能挂在墙上。','花枝与鸟雀都活了，只是留白处还嫌满。你提笔题了一行小字。'],
      珍品:['你画到暮色上来，忘了叫人掌灯。最后一点远山用淡墨扫过，纸上竟有了空濛的雾气。','笔墨相发，浓淡干湿都在该在的地方。你看着这一幅，心里生出一点舍不得。'],
      绝品:['落笔时像有谁在腕上托了一把。画完很久，你还站在原地——纸上那阵风，像是真要吹出来。']
    }
  };
  let f=lines[type][quality][Math.floor(dice()*lines[type][quality].length)];
  if(paper.id==='chengxin')f+='澄心堂纸吃墨极稳，连最细的笔锋都留得住。';
  else if(paper.id==='jia')f+='佳纸托墨，浓淡枯润都分得明白。';
  return f;
}
function studioMake(s,opt){ // 只生成作品与文案；扣银扣精力在 Game.studioSubmit 里做
  const p=s.protagonist||{};
  const type=opt.type==='画'?'画':'字';
  const form=studioForm(type,opt.form);
  const paper=studioPaper(opt.paper);
  const energy=Math.max(10,Math.min(30,Math.round(Number(opt.energy)||20)));
  const skill=studioSkillOf(s,type);
  const talent=Number((p.attributes||{})['才华'])||50;
  const score=Math.max(0,skill.value*0.55+energy*1.1+paper.bonus+talent*0.18+dice()*10-8);
  const quality=studioQualityOf(score,skill.value);
  const used=new Set((s.inventory||[]).filter(x=>x&&x.workType===type&&x.subject).map(x=>x.subject));
  const pool=STUDIO_SUBJECTS[type].filter(x=>!used.has(x));
  const list=pool.length?pool:STUDIO_SUBJECTS[type];
  const subject=list[Math.floor(dice()*list.length)];
  const title=String(opt.title||'').trim().slice(0,STUDIO_TITLE_MAX);
  const traits=form.traits.concat([STUDIO_QUALITY_TRAIT[quality]]);
  if(paper.id==='chengxin')traits.push('纸墨相发');
  const name=type==='字'?`《${form.name}·${subject}》`:`《${subject}图》`;
  const item={
    name,count:1,crafted:true,usable:false,pawnable:true,src:'墨妙斋',
    category:'书画',workType:type,subject,form:form.name,paper:paper.name,
    quality,traits,inscription:title,description:studioDescribe(type,form,quality,paper,title),
    effect:'可作赠礼、陈设或典卖；懂书画的人，看得出其中工夫。',
    maker:p.name||'主控',materials:[paper.name],energy,
    matValue:paper.cost,labor:CRAFT_QUALITY_VALUE[quality]||0,
    craftValue:Math.max(1,paper.cost+(CRAFT_QUALITY_VALUE[quality]||0))
  };
  return {item,type,form,paper,energy,title,skill,quality,
    flavor:studioFlavor(type,quality,paper),score:Math.round(score)};
}
function studioSelection(){return {type:'字',form:'kai',paper:'li',energy:20,title:''}}
function dressingOrnaments(){
  return Dressing.ornaments;
}
function marketOrnaments(ym){
  const all=dressingOrnaments();
  if(!all.length)return [];
  const [year,month]=String(ym).split('-').map(Number);
  if(!Number.isInteger(year)||year<1||!Number.isInteger(month)||month<1||month>12)return [];
  const pick=(rows,count)=>{
    if(!rows.length)return [];
    const offset=((year-1)*12+month-1)*count;
    return Array.from({length:Math.min(count,rows.length)},(_,i)=>rows[(offset+i)%rows.length]);
  };
  const hair=all.filter(o=>o.part==='hair'),makeup=all.filter(o=>o.part==='makeup');
  return [...pick(hair,Math.ceil(hair.length/3)),...pick(makeup,2)].map(({name,price,tier,desc,part})=>
    ({name,kind:part==='makeup'?'妆品':'首饰',origin:'ornament',price,tier,desc,usable:false,stock:2}));
}
const MARKET_MAT_COUNT=15,MARKET_NOVEL_COUNT=5;
const MARKET_TIER_PRICE={'寻常':[2,6],'精巧':[8,18],'珍罕':[25,60]};
const MARKET_TIER_STOCK={'寻常':3,'精巧':2,'珍罕':1};
const MARKET_MAT_DISPLAY={绣:'绣料',香:'香料',药:'药材'};
const MARKET_NOVEL_KINDS=['食物','玩意儿'];
const MARKET_FALLBACK=[
  {name:'玫瑰酥',kind:'食物',tier:'寻常',desc:'层层起酥，掰开时有淡淡花香。'},
  {name:'桂花糖藕',kind:'食物',tier:'寻常',desc:'切成厚薄均匀的小片，甜香软糯。'},
  {name:'枣泥糕',kind:'食物',tier:'寻常',desc:'切得四四方方，枣泥细软。'},
  {name:'莲叶饭团',kind:'食物',tier:'寻常',desc:'荷叶包得严实，一掀开尽是米香。'},
  {name:'九连环',kind:'玩意儿',tier:'精巧',desc:'铜环扣在木柄上，晃起来微微作响。',usable:true},
  {name:'纸走马灯',kind:'玩意儿',tier:'精巧',desc:'纸上画小马和花灯，墨色干净。',usable:true},
  {name:'彩漆小陀螺',kind:'玩意儿',tier:'寻常',desc:'木尖磨得光亮，旋起来只剩一圈红。',usable:true},
  {name:'竹雕小猫',kind:'玩意儿',tier:'寻常',desc:'小猫团成一球，尾巴卷在足边。'}
];
function marketKey(s=state){const t=s.time||{};return (Number(t.year)||1)+'-'+(Number(t.month)||1)}
function marketSeason(m){m=Number(m)||1;return m>=3&&m<=5?'春':(m>=6&&m<=8?'夏':(m>=9&&m<=11?'秋':'冬'))}
function marketHash(str){let h=0;const s=String(str);for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return h}
function marketShuffle(rows,seed){
  const out=rows.slice(),rng=mulberry32(marketHash(seed)||1);
  for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
  return out;
}
function marketFinish(it,ym){
  const band=MARKET_TIER_PRICE[it.tier]||MARKET_TIER_PRICE['寻常'];
  const h=marketHash(it.name+'@'+ym);
  it.price=band[0]+h%(band[1]-band[0]+1);
  it.stock=MARKET_TIER_STOCK[it.tier]||3;
  it.desc=String(it.desc||'').trim().slice(0,60);
  if(it.mat){
    normalizeMaterialItem(it);it.usable=false;delete it.effect;
    it.price=Math.max(it.price,(CRAFT_MAT_VALUE[it.matTier]||2)+1);
  }else {
    it.usable=it.kind==='食物'||it.usable===true;
    if(it.kind==='食物')it.tasteTags=normalizeFoodTasteTags(it.tasteTags??FOOD_TASTE_PRESET[it.name]);
  }
  return it;
}
function publicMaterial(name,meta){
  return !!meta&&!stockRestriction({name,mat:true,matKind:meta.kind,matTags:meta.tags})&&
    !HIDDEN_FORMULAS.some(f=>f.material===name||f.products.some(x=>x.name===name));
}
function marketMaterials(ym,scope=''){
  const eligible=Object.entries(CRAFT_MATERIALS).filter(([name,m])=>Object.hasOwn(MARKET_MAT_DISPLAY,m.kind)&&
    m.tier<4&&publicMaterial(name,m));
  return Object.keys(MARKET_MAT_DISPLAY).flatMap(kind=>{
    const stock=marketShuffle(eligible.filter(([,m])=>m.kind===kind),ym+'@'+scope+'@'+kind).slice(0,5);
    return stock.map(([name,m])=>marketFinish({name,kind:MARKET_MAT_DISPLAY[kind],mat:true,matKind:kind,matTier:m.tier,
      matTags:(m.tags||[]).slice(),tier:['','寻常','精巧','珍罕'][m.tier],origin:'material'},ym));
  }).slice(0,MARKET_MAT_COUNT);
}
function marketNovelties(raw,ym){
  const generated=[],seen=new Set(),counts={食物:0,玩意儿:0};let rare=false;
  const blocked=new Set(['易容膏','出宫腰牌','迷魂香',...HIDDEN_FORMULAS.flatMap(f=>[f.material,...f.products.map(p=>p.name)])]);
  for(const o of dressingOrnaments())blocked.add(o.name);
  for(const g of Object.values(RANK_GIFTS))blocked.add(g.name);
  blocked.add(HEQIN_SECRET_ITEM);
  const sortList=Array.isArray(raw)?raw:[];
  for(const row of sortList){
    if(!row||!MARKET_NOVEL_KINDS.includes(row.kind)||counts[row.kind]>=3)continue;
    const name=typeof row.name==='string'?row.name.trim().replace(/["'「」『』]/g,''):'';
    if(!/^[\u3400-\u9fff]{2,8}$/u.test(name)||seen.has(name)||blocked.has(name)||
      Object.hasOwn(CRAFT_MATERIALS,name)||Object.hasOwn(KITCHEN_MATERIALS,name)||Object.hasOwn(SHOP_CATALOG,name))continue;
    let tier=Object.hasOwn(MARKET_TIER_PRICE,row.tier)?row.tier:'寻常';
    if(tier==='珍罕'){if(rare)tier='精巧';else rare=true;}
    generated.push(marketFinish({name,kind:row.kind,tier,desc:row.desc,usable:row.usable===true,origin:'generated',tasteTags:row.kind==='食物'?normalizeFoodTasteTags(row.tasteTags):[]},ym));
    seen.add(name);counts[row.kind]++;
    if(generated.length>=MARKET_NOVEL_COUNT)break;
  }
  const fill=marketShuffle(MARKET_FALLBACK,ym+'@novelties');
  for(const kind of MARKET_NOVEL_KINDS){
    while(counts[kind]<2){
      const row=fill.find(f=>f.kind===kind&&!seen.has(f.name));if(!row)break;
      seen.add(row.name);counts[kind]++;
      generated.push(marketFinish({...row,origin:'standby'},ym));
    }
  }
  for(const row of fill){
    if(generated.length>=MARKET_NOVEL_COUNT)break;
    if(seen.has(row.name)||counts[row.kind]>=3)continue;
    seen.add(row.name);counts[row.kind]++;
    generated.push(marketFinish({...row,origin:'standby'},ym));
  }
  return generated;
}
function marketNormalize(list,ym,scope=''){
  return [...marketMaterials(ym,scope),...marketNovelties(list,ym),...marketOrnaments(ym)];
}
function marketFallback(ym,scope=''){return marketNormalize([],ym,scope)}
const CITY_MARKET_GOODS={
  eastMarket:{label:'东市',stalls:[
    {label:'糕饼铺',goods:[['桂花糕',6,3],['莲子羹',7,3],['山药糕',5,3],['栗子糕',6,3],['芝麻糊',4,3],['豆沙酥',6,3]]},
    {label:'布庄与杂货铺',goods:[['秋水绫',10,2,'mat'],['杏白丝线',5,3,'mat'],['竹雕小猫',8,2,'curio'],['彩漆小陀螺',6,2,'curio']]}
  ]},
  westMarket:{label:'西市',stalls:[
    {label:'茶饮与酥点铺',goods:[['松子酥',10,2,'fine'],['蜂蜜饮',4,3],['杏仁酪',10,2,'fine'],['梅子汤',4,3],['桂圆羹',6,3],['茶汤',4,3],['豆豉蒸豆腐',6,3]]},
    {label:'香铺与小玩意',goods:[['雪茶香芯',10,2,'mat'],['松脂香饼',5,3,'mat'],['九连环',9,2,'curio'],['纸走马灯',9,2,'curio']]}
  ]}
};
function cityMarketStalls(key){
  const stalls=CITY_MARKET_GOODS[key].stalls;
  const goods=dressingOrnaments().filter(o=>o.city===key).map(o=>[o.name,o.price,2,'ornament']);
  return goods.length?[...stalls,{label:'妆奁铺',goods}]:stalls;
}
function cityMarketStock(s,key,good){
  const month=s?.cityMarket?.ym===marketKey(s)?s.cityMarket.sold:null;
  const n=Number(month?.[key]?.[good[0]])||0;
  return Math.max(0,good[2]-Math.max(0,Math.trunc(n)));
}
const CITY_GATE_COST=15;
function hasPalacePass(s=state){
  // 早期腰牌仅把御赐记在备注。已有明确的其它来源时，备注不能当作验牌凭证。
  return (Array.isArray(s?.inventory)?s.inventory:[]).some(it=>it?.name==='出宫腰牌'&&
    (it.src==='御赐'||(!it.src||it.src==='行囊')&&/^御赐(?:[· ]|$)/.test(it.note||''))&&
    !it.pawned&&!it.displayed&&!it.keepsake&&!it.plotId&&!it.pieceId&&!it.crafted&&!it.mat&&!it.cook&&
    Number.isSafeInteger(Number(it.count))&&Number(it.count)>0);
}
function palacePetition(s=state){
  const cost=focusEnergyCost('社交拜访'),fav=mlFavor(s),pass=hasPalacePass(s);
  const audience=courtDetained(s)?'禁足期间不能求见':cityTripActive(s)?'请先回宫':
    !activeEmperor(s)||s.emperor?.absence||currentEmperorIds(s).some(id=>courtInPeril(id,s))?'圣驾暂不接见':
    !Number.isFinite(s.energy)||s.energy<cost?'精力不足':'';
  const eligible=!pass&&Number.isFinite(fav)&&fav>50;
  return {cost,fav,pass,eligible,audience,block:pass?'御赐腰牌已在囊中':!eligible?'帝宠尚浅（宠爱须超过 50）':audience};
}
function cityTripActive(s){return s?.outsidePalace==='pass'||s?.outsidePalace==='paid'}
function cityAccess(s=state){
  const pass=hasPalacePass(s),silver=Number(s?.protagonist?.silver);
  const reason=!s?.protagonist?'尚未开局':courtDetained(s)?'禁足期间不能出宫':s.pregnancy?'有孕在身，不便出宫':'';
  return {pass,reason,silver,canPay:silverAmountValid(silver)&&silver>=CITY_GATE_COST};
}
function disguiseActive(){return null}
const TEAHOUSE_ENERGY=15, TEAHOUSE_FEE=5;
const OUTINGS={
  eastMarket:{label:'东市',cost:10},
  westMarket:{label:'西市',cost:10},
  teahouse:{label:'茶楼听书',cost:TEAHOUSE_ENERGY,desc:'每月一次，五两茶钱，听书长慧心'},
  temple:{label:'寺观上香',cost:10,desc:'上香、求签、听梵音'},
  family:{label:'回府探亲',cost:20,desc:'回娘家坐半日，看看家里近况'}
};
const PLACES={
  yangxin:{name:'养心殿',keys:['养心殿','御案','御书房'],bg:'assets/scenes/yangxin.jpg',acts:[
    {label:'求见',go:'visitNpc',arg:'皇帝',cost:20},
    {label:'请赐封号',go:'askEpithet',cost:focusEnergyCost('社交拜访')},
    {label:'求出宫腰牌',go:'askPalacePass',cost:focusEnergyCost('社交拜访'),show:()=>palacePetition().eligible}
  ]},
  liugong:{name:'六宫',keys:['六宫','宫道','宫墙','长街','夹道'],bg:'assets/scenes/liugong.jpg',acts:[]},
  library:{name:'藏书阁',keys:['藏书阁','书阁'],bg:'assets/scenes/library.jpg',acts:[
    {label:'寻书借阅',go:'openPlaceSheet',arg:'藏书阁'}
  ]},
  studio:{name:'墨妙斋',keys:['墨妙斋'],bg:'assets/scenes/studio.jpg',acts:[
    {label:'写字作画',go:'openPlaceSheet',arg:'墨妙斋'}
  ]},
  hospital:{name:'太医院',keys:['太医院','太医署','药房'],bg:'assets/scenes/hospital.jpg',acts:[
    {label:'问医求药',go:'openPlaceSheet',arg:'太医院'}
  ]},
  palaceOffice:{name:'内务府',keys:['内务府','库房','发放簿'],bg:'assets/scenes/palace-office.jpg',acts:[
    {label:'查本月份例',go:'openPlaceSheet',arg:'份例簿'},
    {label:'查办份例案',go:'openPlaceSheet',arg:'内务府案卷'},
    {label:'核查宫务',go:'openPlaceSheet',arg:'核查宫务'},
    {label:'司衣坊',go:'openTailor',show:()=>typeof Wardrobe!=='undefined'}
  ]},
  garden:{name:'御花园',keys:['御花园','花园','御苑','梅林','菊山'],bg:'assets/scenes/garden.jpg',acts:[
    {label:'闲逛',go:'gardenWalk',cost:10}
  ]},
  qushui:{name:'曲水亭',keys:['曲水亭','飞花令诗会'],bg:'assets/scenes/qushui.webp',acts:[
    {label:'赴飞花令诗会',go:'openPoetryMeet',show:()=>typeof PoetryMeet!=='undefined'&&PoetryMeet.canEnter(state)},
    {label:'闲逛',go:'poetryStroll',cost:10}
  ]},
  polo:{name:'马球场',keys:['马球场','球场','马场'],bg:'assets/scenes/polo.jpg',acts:[
    {label:'场边观赛',go:'horseWatch',cost:10},
    {label:'下场学骑射',go:'horseTrain',cost:20}
  ]},
  eastMarket:{name:'东市',keys:['东市'],bg:'assets/scenes/market.jpg',back:'city',acts:[
    {label:'逛铺子',go:'openCityMarket'}, {label:'听市井闲话',go:'outing',arg:'eastMarket',cost:OUTINGS.eastMarket.cost}
  ]},
  westMarket:{name:'西市',keys:['西市'],bg:'assets/scenes/market.jpg',back:'city',acts:[
    {label:'逛铺子',go:'openCityMarket'}, {label:'听市井闲话',go:'outing',arg:'westMarket',cost:OUTINGS.westMarket.cost}
  ]},
  teahouse:{name:'茶楼',keys:['茶楼','茶馆','茶肆'],bg:'assets/scenes/teahouse.jpg',back:'city',acts:[
    {label:'听书',go:'outing',arg:'teahouse',cost:OUTINGS.teahouse.cost}
  ]},
  temple:{name:'寺观',keys:['寺观','寺庙','道观','佛寺','山门','香火'],bg:'assets/scenes/temple.jpg',back:'city',acts:[
    {label:'上香',go:'outing',arg:'temple',cost:OUTINGS.temple.cost}
  ]},
  family:{name:'回府',keys:['回府','娘家','府中','家宅','祖宅'],bg:'assets/scenes/family.jpg',back:'city',acts:[
    {label:'回府探亲',go:'outing',arg:'family',cost:OUTINGS.family.cost}
  ]},
  blackMarket:{name:'黑市',keys:['黑市'],bg:'assets/scenes/market.jpg',back:'city',acts:[
    {label:'看货',go:'openPlaceSheet',arg:'黑市'}
  ]},
  courtyard:{name:'庭院',keys:['庭院','院中','天井'],bg:'assets/scenes/courtyard.jpg',back:'home',acts:[
    {label:'子女',go:'enterPlace',arg:'nursery'},
    {label:'小厨房',go:'enterPlace',arg:'kitchen'},
    {label:'差事',go:'openDutyCouncil'},
    {label:'种植',go:'openCourtyardPlanting'}
  ]},
  nursery:{name:'子女的房间',keys:['子女的房间','儿女房','皇嗣房'],bg:'assets/scenes/nursery.jpg',back:'courtyard',acts:[]},
  kitchen:{name:'小厨房',keys:['小厨房','厨房','灶间'],bg:'assets/scenes/kitchen.jpg',back:'courtyard',acts:[
    {label:'下厨',go:'openKitchen'}
  ]}
};
function auditAuthority(s=state){
  const office=s.palaceOffice;
  if(!office||office.suspended||courtInExile(s))return '';
  return office.staffing||(office.delegated?'御前裁定':'自行裁定');
}
const FEAST_RULES={候选位份:'才人',留任位份:'妃',交情:30,棋艺:40,委托概率:30};
const FEAST_CLERK='尚仪局掌席女史',FEAST_OFFICE='尚仪局',FEAST_ME='主控';
function giveUpCourtFeast(s,id){
  const office=s.feastOffice;
  if(!office)return;
  if(office.holder===id)office.holder=FEAST_OFFICE;
  if(office.last?.offer&&office.last.host===id){
    office.last.offer=false;office.last.owner=FEAST_OFFICE;
  }
  const job=office.job;
  if(!job)return;
  const host=job.host===id;
  if(host)Object.assign(job,{host:FEAST_OFFICE,lead:FEAST_CLERK,second:'',temporary:false,seats:'依原席单'});
  for(const role of ['lead','second']){
    if(!host&&job[role]!==id)continue;
    if(!host)job[role]='';
    if(Array.isArray(s.pending))s.pending=s.pending.filter(x=>x?.id!=='feast-duty-'+job.serial+'-'+role);
  }
}
