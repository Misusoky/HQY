/* 宫中玩法、人物资料、世界生成与行动规则 */

/* 装潢：住处背景。素居默认拥有，其余每幅 10 两解锁，解锁后免费更换。 */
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
// 内测直接试用，不把免费资格写进存档。
function decorFreePreview(){
  return typeof location!=='undefined'&&location.hostname==='dev.hongqiangyin-preview.pages.dev';
}
function decorAvailable(d,id){return d.unlocked.includes(id)||decorFreePreview()}
function applyDecor(){
  if(!state)return;
  const d=ensureDecor(state);
  const room=DECOR_ROOMS.find(r=>r.id===d.current)||DECOR_ROOMS[0];
  const el=document.querySelector('.homebg');
  if(el)el.style.backgroundImage=`url("${room.file}")`;
}
/* ============================================================ 剧情台账（Plot Ledger）
   代码管"什么时候必须发生什么"：结构化剧情账 + 旬首裁决 + 到期结账。
   模型只负责演绎：把到期剧情写成戏，并用 statePatch.plots 增量回写台账。 */
function xunSerial(t){return ((Number(t.year)||1)-1)*24+((Number(t.month)||1)-1)*2+(t.xun==='下旬'?1:0)} // 元年正月上旬=0，逐旬+1
// 快进只改变可玩的旬历和行动结算，不跳过旬首结算，也不伪造回合号。
function fastPace(s=typeof state==='undefined'?null:state){return s?.fastPace===true}
function paceDelta(delta,s=typeof state==='undefined'?null:state){return delta*(fastPace(s)?2:1)}
function paceValue(before,after,s=typeof state==='undefined'?null:state){
  return fastPace(s)&&typeof after==='number'&&Number.isFinite(after)?2*after-(Number(before)||0):after;
}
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
    if(fastPace(s))return now+(s.time.xun==='下旬'?0:-1)+2*d;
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
function pregnancyTimeLeft(s,p){
  const start=Number(p.startTurn??s.turn)||0;
  const due=Number(p.dueTurn??start+20);
  return Math.max(0,Math.ceil((due-start-paceElapsedSince(s,start))/(fastPace(s)?2:1)));
}
function displayedXun(t){return t?.fastMonth?'':t?.xun||''}
function serialTimeText(s){ // 旬号还原成年月旬：给剧情账详情页显示"起于／限期"用
  if(s==null||!Number.isFinite(+s))return '';
  const n=Math.max(0,Math.floor(+s)),era=(state&&state.time&&state.time.era)||'';
  return `${era}${toCN(Math.floor(n/24)+1)}年${MONTHS[Math.floor((n%24)/2)+1]}${n%2?'下旬':'上旬'}`;
}
function shortSerial(n){ // 只留「三月下旬」：面板里追述时间用
  const t=serialTimeText(n);
  return t?t.replace(/^.*?年/,''):'';
}
function turnDateLabel(turn,s=state){ // 事项 due 用存档 turn，换算为当前游戏历法上的年月旬
  if(turn==null||!Number.isFinite(Number(turn))||!s?.time)return '';
  const now=xunSerial(s.time);
  const due=Math.max(0,paceSerialAtTurn(s,turn));
  const yearDelta=Math.floor(due/24)-Math.floor(now/24);
  const label=MONTHS[Math.floor((due%24)/2)+1]+(((Number(turn)===(Number(s.turn)||0)&&s.time.fastMonth)||(fastPace(s)&&Math.floor(due/2)>Math.floor(now/2)))?'':due%2?'下旬':'上旬');
  return (yearDelta===1?'明年':yearDelta===-1?'去年':yearDelta?`${toCN(Math.floor(due/24)+1)}年`:'')+label;
}
function nextMonthSerial(t,m){ // 下一处「m 月下旬」的旬号（m：正月=1…腊月=12）
  let y=Number(t.year)||1;
  if(m<Number(t.month)||(m===Number(t.month)&&t.xun==='下旬'))y+=1;
  return (y-1)*24+(m-1)*2+1;
}
function nextMonthFirstSerial(t,m){ // 同一处「m 月上旬」的旬号（与 nextMonthSerial 同期）
  return nextMonthSerial(t,m)-1;
}
function dueTextFor(t,m){let y=Number(t.year)||1;if(m<Number(t.month)||(m===Number(t.month)&&t.xun==='下旬'))y+=1;return `${t.era||''}${y}年${MONTHS[m]}内`}
/* 期限话术 → 旬号：模型只会写「九月内」「冬月上旬」「三旬内」这类人话，内部旬号必须由前端换算，
   绝不让模型直接给数字（它不知道 serial 的起点，才会出现"起于九月下旬、限期冬月上旬"这种自相矛盾）。 */
function cnNum(v){
  const t=String(v||'').trim();
  if(/^\d+$/.test(t))return +t;
  const m={一:1,二:2,三:3,四:4,五:5,六:6,七:7,八:8,九:9,十:10};
  if(/^十[一二]$/.test(t))return 10+m[t[1]];
  return m[t]||null;
}
const DUE_FEST_MONTH=[['中秋',8],['上元',1],['元宵',1],['端午',5],['七夕',7],['重阳',9],['冬至',11],['岁末',12],['年关',12]]; // 节令落到对应月份
function dueRangeFromText(txt){ // {earliest,latest}；认不出返回 null（宁可无期限，也不瞎编）
  if(!state||!state.time)return null;
  const s=String(txt||'').trim();if(!s)return null;
  const now=xunSerial(state.time),curYear=Number(state.time.year)||1,curMonth=Number(state.time.month)||1;
  if(/本旬/.test(s))return {earliest:now,latest:now};
  if(/^(?:至)?下(?:一)?旬(?:内|前)?$/.test(s)){const date=paceSerialAtTurn(state,(state.turn||0)+1);return {earliest:date,latest:date};}
  const rel=s.match(/(\d+|[一二三四五六七八九十]+)\s*旬\s*(?:之?内|以内)?/);
  if(rel&&!/(上旬|中旬|下旬)/.test(s)){ // 「三旬内」「两旬之内」：本旬起算
    const n=cnNum(rel[1]);
    if(n)return {earliest:now,latest:paceSerialAtTurn(state,(state.turn||0)+Math.max(0,n-1))};
  }
  const ym=s.match(/(\d+)\s*年/);
  let m=null;
  for(let i=1;i<=12;i++)if(s.includes(MONTHS[i])){m=i;break}
  if(!m)for(const w of DUE_FEST_MONTH)if(s.includes(w[0])){m=w[1];break}
  if(!m)return null;
  let y=ym?+ym[1]:curYear;
  if(!ym&&(m<curMonth||(m===curMonth&&state.time.xun==='下旬')))y+=1;
  let first=(y-1)*24+(m-1)*2;
  let latest=/上旬/.test(s)?first:first+1; // 中旬/下旬/「月内」都按月末那一旬算
  if(!ym&&latest<now){ // 话术里的日子今年已经过去：按本旬到期处理，别让它悬在明年
    first=now;latest=now;
  }
  return {earliest:Math.min(first,now),latest};
}

/* ============================================================ 岁岁节宴（写死的固定日历）
   日期钉在月旬上：每年到这一旬必触发，不掷骰、不受剧情冷却影响，模型不得改期、略过或推到来旬。
   模型只负责把宴演出来：宴是照常过的群聊场面，不预设有人找事；到期引线不在宴上了结。
   席上是否有人特意来搭话由前端掷骰（festApproachBlock），主角可在席上献艺（interAct('fest')）。 */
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
function festWhen(f){return (MONTHS[f.m]||'')+f.x}
function festivalSoon(t){ // 本旬之后最近的一场节宴（最多找一年）
  let tt=Object.assign({},t||{});
  for(let i=0;i<24;i++){tt=advanceTime(tt,fastPace(typeof state==='undefined'?null:state));const f=festivalOf(tt);if(f)return{fest:f,time:tt}}
  return null;
}
function festivalNoticeKey(s){return `festival:${xunSerial(s.time)}`}
function festivalBlock(f){ // 只在玩家确认赴宴后注入固定底本
  const scale=f.scale==='大宴'?'大宴':'常宴';
  return [
    `【定例·本旬节宴】${fmtTime()} · ${f.name}（${scale}｜前端写死：每年${festWhen(f)}必至，不掷骰、不可改期或略过）`,
    `场面（固定底本）：${f.scene}`,
    `主宴：${f.host}。来客、座次、仪注依${scale==='大宴'?'大朝旧制':'六宫常例'}，主控按位份列席。`,
    `这场宴照常开、照常散，不是一场冲突：hasEvent=true，用剧情对话 scene 结构开场，先按位份入席（座次、赐物、乐舞／竞渡／乞巧），把场面演足；每个说话人都在 parts 里用 who 标明（如 {who:"郑嫔",type:"say",text:"……"}），一轮里可有二三人各自开口，各成一只气泡；scene.who 写这一轮开口最要紧的那一位。`,
    `宴上不预设有人发难、挑刺、翻旧账、派差事、递话设套——除下方点名的来客外，旁人只作席间往来（行礼、让座、敬酒、寒暄半句）。`,
    `谁都没有理由一开口就找主控的麻烦：真要出事，也只能由既有的恩怨与身份推出来，不得临时编一个由头。`,
    `主角可以自己上前献艺：玩家会在宴未散时从「互动·献艺」自行择艺，你只管写她献艺前后席上的反应（谁在看、谁应了一句），她不献就不写献艺。`,
    `帝若列席：他与主控之间至多一两句真实的往来（记挂着什么、多看一眼、隔席递一句话）；不临席也须一句交代缘由。`,
    `只写席间来人和眼前局面，玩家自行决定要做什么。`,
    `收场由玩家点「结束对话」时才散席结算；在此之前 scene.state 只写 "ongoing"。`,
    `席上机缘（只作背景与谈资，不强制兑现）：${f.chance.map((c,i)=>`${'①②③④'[i]}${c}`).join('；')}。`,
    `分寸：${f.rule}主控若位份低，多写位次、礼数与听来的话；被排到末座、被漏下赏赐也是有效结果。`
  ].join('\n');
}
const FEST_APPROACH_CHANCE=0.5; // 宴席上有人特意来搭话的概率：多数宴席只是吃酒看戏，不是每场都有人找上门
const FEST_TALK_REASONS=[
  '借着敬酒探你的口风','问起你近日在忙什么','提起上回那件事的余波，看你怎么应',
  '夸了你的衣裳，话里带刺','说自己宫里一桩烦心事，听你接不接','托你捎句话给别处的贵人',
  '说起席上的座次与赏赐，试探你的意思','问你会不会作诗，想听你当场应一句'
];
const FEST_SHORT_REASONS=[ // 份例、赏赐这类事只是概率之一，不是每场必有的由头
  '低声说这月份的份例短了，问你那边是不是也一样','说尚服局这回的料子分得不匀，想听你的意思',
  '抱怨赏赐漏了她那一份，问该不该去讨'
];
function festApproachBlock(fest,meta,now){ // 宴席上有人来搭话：一旬只掷一次骰，同旬反复调用不重掷
  const key=String(fest.id);
  if(!meta.festApproach||meta.festApproach.xun!==now||meta.festApproach.fest!==key){
    let who=null;
    if(Math.random()<FEST_APPROACH_CHANCE){
      const rel=state.relationships||{},cands=[];
      const dg=disguiseActive(state); // 易容中：被冒名者本人来搭话会当场穿帮
      for(const id in (state.npcs||{})){
        const n=state.npcs[id];if(!n)continue;
        if(id===emperorKey()||/太后|皇后/.test(id)||npcStoryExit(state,id,n))continue;
        if(dg&&(id===dg.who||id===dg.name))continue;
        if(/死|废|幽禁|冷宫|禁足|逐出|出家/.test(String(n.status||'')))continue;
        if(rankScoreOf(n.rank||id)>=rankScoreOf('皇后'))continue;
        cands.push({id,w:25+Math.abs(Number((rel[id]||{}).value)||0)}); // 交好与结怨一样惹眼：都更可能凑过来说话
      }
      if(cands.length){
        let sum=cands.reduce((a,c)=>a+c.w,0),r=Math.random()*sum;
        for(const c of cands){r-=c.w;if(r<=0){who=c.id;break}}
        if(!who)who=cands[cands.length-1].id;
      }
    }
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    meta.festApproach={fest:key,xun:now,who,reason:who?pick(Math.random()<0.3?FEST_SHORT_REASONS:FEST_TALK_REASONS):''};
  }
  const a=meta.festApproach;
  if(!a.who||storyExitAliases(state).has(a.who))return '【宴席·无人特意来】本场没有谁特意来找主控说话：只演席上的场面与旁人的往来（行礼、让座、敬酒、乐舞，或远处一句闲话），不硬派一个人凑上来搭话。';
  const n=(state.npcs||{})[a.who]||{};
  const tr=npcTraitsOf(a.who).join('、')||'档案未载性情';
  const t=relTier(a.who);
  return `【宴席·有人来找】${dispName(a.who)}（${courtLabel(n.rank,a.who)||'位份未载'}，${tr}；与主控 ${t.label}）在席间挨过来搭话，由头：${a.reason}。本场只她一位特意来找主控；她只就这个由头说话，态度与分寸按性情、位份与交情写，说完这一层就够——不得顺势派差事、翻旧账或另起一事；主控不接，她自会退开。`;
}
function migratePlotLedger(s){ // 一次性迁移：pending/npcGoalCards → 结构化 plots
  s.plotMeta={lastEventTurn:-99,lastBigTurn:-99};
  if(Array.isArray(s.plots))return;
  const base=s.time||{};const plots=[];const used=new Set();
  const add=cfg=>{const id=String(cfg.id||('p-'+cfg.title));if(used.has(id))return;used.add(id);
    plots.push(Object.assign({line:'支线',stage:'进行中',earliest:null,latest:null,dueText:'',note:''},cfg,{id}))};
  const keep=[];
  for(const x of (s.pending||[])){
    const t=String(x);
    if(/裴贵妃/.test(t))add({title:'裴贵妃记怨',line:'敌对',note:'记怨未发；拓字传闻存疑，留意',earliest:nextMonthFirstSerial(base,1),latest:nextMonthSerial(base,1),dueText:dueTextFor(base,1)});
    else if(/先皇后旧档|旧档线索/.test(t))add({title:'先皇后旧档三线',line:'支线',note:'秦院判＋中宫脉案单独立档＋柳氏"两份底档"，宜慢查'});
    else if(/柳氏密信/.test(t))add({title:'柳氏密信未答',line:'支线',note:'藏于藏锋匣；求情之请未答'});
    else if(/郑贵人/.test(t))add({title:'郑贵人小产旧案',line:'支线',note:'真伪未证'});
    else if(/子嗣/.test(t))add({title:'子嗣线',line:'主线',note:'缘符随身，等待中'});
    else keep.push(x);
  }
  s.pending=keep; // pending 降级为非剧情琐事（当票、节令预备、回礼等）
  for(const name in (s.npcGoalCards||{})){
    if(plots.some(p=>p.title.indexOf(name)>-1))continue;
    add({title:name+'动向',line:'目标',note:String(s.npcGoalCards[name]).slice(0,100)});
  }
  s.plots=plots;
}
function sanitizePlot(p){ // 单条台账归一；字段缺失时给默认值（仅新建条目用）
  if(!p||!p.id)return null;
  const numOrNull=v=>(v==null||v===''||!Number.isFinite(+v))?null:+v;
  return {
    id:String(p.id),
    line:['主线','支线','引线','敌对','目标'].includes(p.line)?p.line:'支线',
    title:String(p.title||'').slice(0,30),
    stage:['进行中','已兑现','已作废'].includes(p.stage)?p.stage:'进行中',
    earliest:numOrNull(p.earliest),latest:numOrNull(p.latest),
    dueText:String(p.dueText||'').slice(0,40),goal:String(p.goal||'').slice(0,180),note:String(p.note||'').slice(0,300),
    win:String(p.win||'').slice(0,120),fail:String(p.fail||'').slice(0,120), // win=办成条件（玩家照它认账）；fail=逾期后果（没有就不显示）
    next:String(p.next||'').slice(0,90),tie:String(p.tie||'').slice(0,24), // next=下一步（一次见面内能办完的动作）；tie=所系（挂在哪条长期线上）
    touch:numOrNull(p.touch),staleMiss:numOrNull(p.staleMiss)||0, // touch=最近推进旬号（xunSerial 单位，与裁决一致）；staleMiss=发酵后连续被无视次数
    echo:numOrNull(p.echo),echoMiss:numOrNull(p.echoMiss)||0, // echo=最近被呼应的旬号；echoMiss=连续被呼应却无台账回写的次数
    echoTotal:numOrNull(p.echoTotal)||0,// echoTotal=被呼应的总次数（到 ECHO_LEAD_TOTAL 后不再主动提示）
    schemeId:p.schemeId?String(p.schemeId):undefined, // 暗流账的镜像条目：到期/发酵结账交给暗流账，不让台账代结
    factionId:p.factionId?String(p.factionId):undefined, // 派系排期的条目：到期无人应对时由派系账记一笔损失
    rumor:p.rumor?true:undefined, // 传闻：线索先放着，玩家追查后才占「正在办理」的位置
    seed:p.seed?String(p.seed):undefined, // 故事引子的条目：铺垫/回响的分段提示靠它认
    rivalry:p.rivalry&&typeof p.rivalry==='object'?{a:String(p.rivalry.a||''),b:String(p.rivalry.b||''),sideA:String(p.rivalry.sideA||''),sideB:String(p.rivalry.sideB||''),cause:String(p.rivalry.cause||'')}:undefined // 派系互斗：a/b 两派，sideA/sideB 领袖，玩家可插手
  };
}
function plotKeyOf(title){ // 同一件事的不同说法：去掉标点空白后取前 16 字作键，用来认重复条目
  return String(title||'').replace(/[\s，。、；：！？…—·「」『』“”‘’"'（）()《》\[\]]/g,'').slice(0,16);
}
function mergePlots(base,incoming,nowTurn){ // 增量回写：模型只给变化条目，未提及的保持不变；凡回写即记 touch=本旬
  const list=Array.isArray(base)?base.slice():[];
  const byId=new Map(list.map(p=>[p.id,p]));
  const arr=Array.isArray(incoming)?incoming:[incoming];
  for(const raw of arr){
    if(!raw||!raw.id)continue;
    if(String(raw.id)===DESTINY_PLOT_ID)continue; // 命途条目前端维护，模型回写一律不认
    const old=byId.get(String(raw.id));
    if(!old){
      const p=sanitizePlot(raw);
      if(p&&p.title){
        const twin=list.find(x=>x&&x.stage==='进行中'&&!x.schemeId&&!p.schemeId&&!/^暗流/.test(p.title)&&plotKeyOf(x.title)===plotKeyOf(p.title));
        if(twin){ // 同一件事换个 id 又发一遍：并进原条目，不再另起一条
          for(const k of ['line','stage','goal','note','next','tie','win','fail'])if(raw[k]!==undefined)twin[k]=sanitizePlot(Object.assign({},twin,{[k]:raw[k]}))[k];
          twin.touch=nowTurn;twin.staleMiss=0;
          continue;
        }
        // 起于=建档这一旬；限期只从 dueText 换算，模型给的旬号一律不认
        if(!p.schemeId){
          const r=dueRangeFromText(raw.dueText);
          p.earliest=nowTurn;
          p.latest=r?Math.max(r.latest,nowTurn):null; // 话术写成过去了就是本旬到期，别让新条目一落地就逾期
        }
        if(plotBucketOf(p,nowTurn)==='doing')p.rumor=true; // 新线索先进「传闻」：玩家追查后才占「正在办理」的位置
        p.touch=nowTurn;list.push(p);byId.set(p.id,p)
      }
      continue;
    }
    const merged=Object.assign({},old);
    for(const k of ['title','line','stage','dueText','goal','note','next','tie','win','fail'])if(raw[k]!==undefined)merged[k]=raw[k];
    // 期限跟着 dueText 走：模型改期限话术才重算，没改就沿用旧旬号；它直接写的数字不作数
    if(!merged.schemeId&&raw.dueText!==undefined&&String(raw.dueText||'')!==String(old.dueText||'')){
      const r=dueRangeFromText(raw.dueText);
      merged.latest=r?Math.max(r.latest,nowTurn):(raw.latest!=null?Number(raw.latest):old.latest);
    } else if(merged.schemeId&&raw.latest!==undefined){
      merged.latest=sanitizePlot(raw).latest; // 暗流钉死的时刻由暗流账写，照收
    }
    const p=sanitizePlot(merged);
    if(p){
      const stepMoved=raw.next!==undefined&&String(raw.next||'').trim()&&String(raw.next||'').trim()!==String(old.next||'').trim(); // 换了一步：这条线真的往前走了一格（只改措辞不算，见 note 同款逻辑）
      const progressed=(raw.stage!==undefined&&raw.stage!==old.stage)||(p.latest!=null&&p.latest!==old.latest)||(raw.dueText!==undefined&&raw.dueText!==old.dueText)||stepMoved; // 实质推进：兑现/作废/立改期限；原样重发期限或只改写 note 文案都不算（防止"每旬换个说法"架空发酵裁决）
      if(progressed){p.touch=nowTurn;p.staleMiss=0}else{p.touch=old.touch;p.staleMiss=old.staleMiss} // 敷衍回写：挂账时钟照走
      p.echoMiss=0;Object.assign(old,p)}
  }
  return list;
}
function dedupePlots(s){ // 旧档遗留的重复条目：同一标题、同一状态的，只留先立的那条
  if(!s||!Array.isArray(s.plots))return 0;
  const seen=new Map(),out=[];let dropped=0;
  for(const p of s.plots){
    if(!p||!p.id){continue}
    if(String(p.id)===DESTINY_PLOT_ID){out.push(p);continue}
    const key=plotKeyOf(p.title)+'｜'+p.stage+'｜'+(p.schemeId||'')+'｜'+(p.factionId||'');
    const twin=seen.get(key);
    if(!twin){seen.set(key,p);out.push(p);continue}
    if(p.note&&String(p.note)!==String(twin.note||''))twin.note=((twin.note||'')+'；'+String(p.note)).slice(0,140);
    if(twin.latest==null&&p.latest!=null)twin.latest=p.latest;
    dropped++;
  }
  if(dropped){
    s.plots=out;
    console.info('[台账] 合并重复条目 '+dropped+' 条');
  }
  return dropped;
}
function activePlots(){return ((state&&state.plots)||[]).filter(p=>p.stage==='进行中')}
/* 玩家视角只在四类里看：迫在眉睫／正在办理／长远目标／传闻。line（主线/支线/引线/敌对/目标）留在后台，不再露给玩家 */
const PLOT_BUCKETS={urgent:'迫在眉睫',doing:'正在办理',long:'长远目标',rumor:'传闻'};
function plotBucketOf(p,now){ // 危机（发难/敌对/将到期）单独一类；派系与未追查的线索归传闻，不占办理位
  if(!p)return 'doing';
  if(String(p.id)===DESTINY_PLOT_ID||p.line==='主线')return 'long';
  const n=(now==null&&typeof xunSerial==='function'&&state&&state.time)?xunSerial(state.time):Number(now)||0;
  const dueSoon=p.latest!=null&&p.latest-n<=1;
  if(dueSoon||(p.line==='敌对'&&!p.factionId))return 'urgent';
  if(p.rumor||p.factionId)return 'rumor';
  return 'doing';
}
function repairPlotTimes(){ // 旧档纠偏：起于不得晚于本旬；写明年月的期限以 dueText 为准（模型给的旬号常自相矛盾）
  if(!state||!Array.isArray(state.plots))return;
  const now=xunSerial(state.time);
  for(const p of state.plots){
    if(!p||p.stage!=='进行中'||p.schemeId)continue;
    if(p.earliest!=null&&p.earliest>now)p.earliest=now;
    const t=String(p.dueText||'');
    if(/(正月|二月|三月|四月|五月|六月|七月|八月|九月|十月|冬月|腊月)|\d+\s*年/.test(t)){
      const r=dueRangeFromText(t);
      // 只纠「写得明明白白、又和限期对不上」的：不翻早已埋掉的旧账，也不把期限推到一年外
      if(r&&r.latest!=null&&r.latest!==p.latest&&r.latest>=now-2&&r.latest<=now+6)p.latest=r.latest;
    }
  }
}
function describePlot(p){
  const head=`「${p.title}」(${p.line}，${p.dueText||(p.latest!=null?'有期限':'缓图')}${p.tie?`，所系：${p.tie}`:''})`;
  const next=p.next?`下一步：${p.next}`:'';
  const plan=!!p.factionId&&isFactionPlanNote(p.note);
  const note=p.note?(plan?`；这一手（前端排的动议，本旬才落地，此前没有演过）：${String(p.note).slice(0,80)}`:`；前情：${String(p.note).slice(0,80)}`):'';
  const recap=p.factionId?(plan?'（派系账：把这一手落到本旬具体的人、物、差事上，作为本场主戏开场；不得写成“上回已经……”或“前情如此”，也不得换成别的事。）':'（派系账：开场先用一两句把前情交到主控眼前——此前谁、在哪、做了什么，此刻来要什么；前情此前已演过则承接，不得再凭空加新桥段）'):'';
  return `${head}${next}${note}${recap}`;
}
function ensurePlotMeta(){return state.plotMeta=state.plotMeta||{lastEventTurn:-99,lastBigTurn:-99}}
function pendText(x){return typeof x==='string'?x:typeof x?.t==='string'?x.t:typeof x?.title==='string'?x.title:typeof x?.text==='string'?x.text:''} // 待续条目取文本（兼容旧档纯字符串）
/* 同一件事只留一条待办：先去掉地点与泛用动词，再看双字重合与共同子串。
   「煎药婆子已时离灶解手」与「煎药婆子巳时必离灶」并成一条；「去内务府领月例」与「去内务府问夏衣料」不会并。 */
const PENDING_STOP_RE=/内务府|御花园|太医院|尚衣局|藏书阁|墨妙斋|慈宁宫|养心殿|冷宫|戏台|马球场|太液池|六宫|宫务|亲自|差人|去|到|往|至|问|查|请|送|取|领|办|做|的|了|再|一|趟|回/g;
function pendingNorm(t){
  return String(t||'').replace(PENDING_STOP_RE,'').replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g,'');
}
function pendingBigrams(s){const out=new Set();for(let i=0;i<s.length-1;i++)out.add(s.slice(i,i+2));return out}
function pendingLCS(a,b){
  if(!a||!b)return 0;
  let best=0,prev=new Array(b.length+1).fill(0);
  for(let i=1;i<=a.length;i++){
    const cur=new Array(b.length+1).fill(0);
    for(let j=1;j<=b.length;j++){if(a[i-1]===b[j-1]){cur[j]=prev[j-1]+1;if(cur[j]>best)best=cur[j]}}
    prev=cur;
  }
  return best;
}
function pendingSimilar(a,b){
  const x=pendingNorm(a),y=pendingNorm(b);
  if(!x||!y)return false;
  if(x===y)return true;
  const paren=t=>{const m=String(t||'').match(/[（(]([^）)]+)[）)]/);return m?m[1]:''}; // 括号里是不同的事由（陪练琴／陪练棋）就不并
  const pa=paren(a),pb=paren(b);
  if(pa&&pb&&pa!==pb)return false;
  const A=pendingBigrams(x),B=pendingBigrams(y);
  let hit=0;for(const g of A)if(B.has(g))hit++;
  const short=Math.min(A.size,B.size);
  if(short&&hit>=2&&hit/short>=0.5)return true;
  return pendingLCS(x,y)>=4;
}
const HEQIN_LETTER_ID='heqin-letter-rules', HEQIN_LETTER_TITLE='雁国家书递送章程';
function heqinPendingMatches(text,s=state){
  return s?.openingRoute?.id==='heqin'&&/(?:[雁燕]国.{0,8}家书.{0,16}(?:递送|章程)|家书.{0,5}章程|两国书信.{0,5}分开递送|打听[雁燕]国下一封家书会由谁送进宫)/.test(String(text||''));
}
// 初次拟呈的是同一份文书，递信/等回信本身不是这件差事。
function heqinCharterTask(row,s=state){
  if(s?.openingRoute?.id!=='heqin')return false;
  if(row?.id===HEQIN_LETTER_ID)return true;
  const t=[pendText(row),row?.work?.next||row?.next].filter(Boolean).join(' ');
  return /(?:[雁燕]国.{0,8}家书.{0,18}(?:章程|规程)|(?:家书|两国书信).{0,9}(?:章程|规程)|(?:章程|规程).{0,9}[雁燕]国家书)/.test(t)&&
    !/(?:新拟|修订|重订|改订|修正|另拟)(?:一份|一条|旧例|新条|新的)?(?:的)?(?:家书|递送|送信|章程)/.test(t);
}
function heqinCharterSubmission(text,{bound=false,emperor=false}={}){
  const t=String(text||'').trim(),subject=heqinCharterTask(t,{openingRoute:{id:'heqin'}});
  if(!t||!subject&&(!bound||!/(?:章程|规程|折子|呈文)/.test(t)))return '';
  if(/(?:尚未|还未|未曾|不曾|并未|没有|没能).{0,12}(?:上呈|呈递|呈交|呈送|送到|递到|送入|递入|收到|收下|递交)|听说|据说|传闻|(?:拟|写|备|打算|择机|明日|改日|下旬).{0,5}(?:上呈|呈递|呈交|呈送|递交)|(?:若|倘|假如|如果).{0,16}(?:呈|送|收到|收下)|[？?]/.test(t))return '';
  const proof=/已(?:经|然|于今日|亲手|正式|当面|着人|由.{1,8})?.{0,17}(?:呈(?:上|交|送|至|到|入|递|过)|递(?:至|到|交|入)|交到|送(?:到|达|进|至|入)|收(?:下|讫|到)|御览|批示)|当场.{0,14}(?:呈上|呈交|收下|递交)|(?:呈到|递到|送到|交到|呈交)(?:了)?(?:御前|御案|御书房|给(?:了)?(?:陛下|皇上|皇帝))|(?:陛下|皇帝|皇上|御前|高公公).{0,20}(?:收下了|收讫|亲手接过|亲自看过|批了|准行)|(?:已经|已|既)交了/.test(t);
  const own=emperor&&/(?:朕).{0,20}(?:收下了?|收到(?:了)?|看过了?|准(?:了|行)|让人照办)|(?:章程|规程).{0,12}(?:朕看过了?|朕已经收下|朕收下了?|照此办理)/.test(t);
  // 有交付动词还要说明已送去御前；交给宫女、写完或候呈都还不算呈上。
  return (own||proof&&/(?:御前|御案|御书房|陛下|皇上|皇帝|鸿胪寺收讫|高公公签收)/.test(t))?t.slice(0,120):'';
}
function heqinRecordCharter(s,proof){
  const route=s?.openingRoute;
  if(route?.id!=='heqin'||!proof||route.letterRulesSubmitted)return false;
  route.letterRulesSubmitted={turn:Number(s.turn)||0,proof:String(proof).slice(0,120)};
  heqinLogCharter(s,'submitted');
  return true;
}
function heqinLogCharter(s,step){
  const record=step==='approved'?s.openingRoute?.letterRulesApproved:s.openingRoute?.letterRulesSubmitted;
  if(!record)return;
  const id=HEQIN_LETTER_ID+'-'+step;
  const prefix=HEQIN_LETTER_TITLE+(step==='approved'?'已获准施行。':'已呈交御前。');
  if(!Array.isArray(s.chronicle))s.chronicle=[];
  const old=s.chronicle.find(e=>e?.id===id||
    (step==='submitted'?/^雁国家书递送章程已呈交/:/^雁国家书递送章程已获准施行/).test(typeof e==='string'?e:e?.text));
  if(old){if(typeof old==='object')old.id=id;return;}
  const time=s.time&&record.turn===s.turn?fmtTime(s.time):'第'+xunNoOf(record.turn)+'旬';
  s.chronicle.push({id,time,text:prefix+String(record.proof||'').slice(0,120)});
  if(s.chronicle.length>160)s.chronicle=s.chronicle.slice(-160);
}
function heqinCharterApproval(text,{bound=false,emperor=false}={}){
  const t=String(text||'').trim();
  if(!t||!heqinCharterTask(t,{openingRoute:{id:'heqin'}})&&!bound)return '';
  if(/[？?]|听说|据说|传闻|不准|未准|没准|未批|没批|尚待|再议|若|如果|倘/.test(t))return '';
  if(emperor&&/(?:朕)(?:已|已经|便|就)?(?:准了|准行|准你照此办理|批了)|(?:照此|照这份章程|按此|就照原章程)(?:办理|办|施行)/u.test(t))return t.slice(0,120);
  if(!emperor&&/(?:陛下|皇上|皇帝|御前).{0,14}(?:准行|已准|亲批照准|批了照办)|(?:章程|规程).{0,10}(?:已获准施行|已奉旨施行)/.test(t))return t.slice(0,120);
  return '';
}
function heqinRecordCharterApproval(s,proof){
  if(s?.openingRoute?.id!=='heqin'||!proof||s.openingRoute.letterRulesApproved)return false;
  heqinRecordCharter(s,proof);
  s.openingRoute.letterRulesApproved={turn:Number(s.turn)||0,proof:String(proof).slice(0,120)};
  heqinLogCharter(s,'approved');
  return true;
}
function heqinObserveCharter(s,report,lines=[],act=null){
  if(s?.openingRoute?.id!=='heqin'||heqinSecret(s)||s.openingRoute.letterRulesApproved)return '';
  const bound=heqinCharterTask(act,s)||false;
  const entries=[...lines.filter(l=>l?.who==='npc'||l?.who==='narr').map(l=>({
    text:l.text,emp:l.who==='npc'&&isEmperorInSave(s,canonicalSceneWho(l.name)||l.name)
  })),{text:report,emp:false}];
  let result='';
  for(const row of entries){
    const sameUtterance=bound||heqinCharterTask(row.text,s);
    for(const line of String(row.text||'').split(/(?<=[。！？；\n])/u)){
      const proof=heqinCharterSubmission(line,{bound,emperor:row.emp});
      if(proof&&heqinRecordCharter(s,proof))result=proof;
      const approval=heqinCharterApproval(line,{bound:sameUtterance,emperor:row.emp});
      if(approval&&heqinRecordCharterApproval(s,approval))result=approval;
    }
  }
  return result;
}
function heqinClearSubmittedCharter(s){
  if(!s?.openingRoute?.letterRulesSubmitted)return;
  const removed=(s.pending||[]).filter(row=>heqinCharterTask(row,s));
  const hadActive=removed.some(row=>row.id===HEQIN_LETTER_ID&&row.work);
  s.pending=(s.pending||[]).filter(row=>!removed.includes(row)&&
    !(hadActive&&!row.proxyGift&&!row.factionTalk&&!row.allyVisit&&/^(?:等|候)(?:待|候)?御前回话[。！]?$/.test(pendText(row))));
  if(heqinCharterTask(s.nextStep,s))delete s.nextStep;
}
function pendingWaitFromText(text){
  const m=String(text||'').match(/([1-3一二两三])\s*旬后/);
  if(m)return ({一:1,二:2,两:2,三:3})[m[1]]||Number(m[1]);
  return /(?:等待|等候|等|候).{0,30}(?:回话|回音|回信|答复|批示)|(?:回话|回音|回信|答复|批示).{0,8}(?:未到|未至|未回)/.test(String(text||''))?1:0;
}
function pendingWaitLabel(due,s=state){
  if(due<=(s?.turn||0))return '可听回话';
  const date=turnDateLabel(due,s);
  return date?date+'有回音':'等回音';
}
function familyReplyLabel(due,s=state){
  const date=turnDateLabel(due,s);
  return date?date+'回信':'等回信';
}
function pendingExact(target,s=state){
  const raw=typeof target==='object'&&target?String(target.id||''):'';
  const t=pendText(target).trim();
  const rows=s?.pending||[];
  if(raw)return rows.find(x=>x.id===raw)||null;
  if(!t)return null;
  return rows.find(x=>x.id===t||pendText(x)===t)||
    (heqinPendingMatches(t,s)?rows.find(x=>x.id===HEQIN_LETTER_ID):null)||null;
}
const PENDING_ITEM_KINDS={
  '绣件':/绣样|绣件|绣品|绣物|绣作|缂丝|绣帕|绣香囊/,
  '书画':/书画|字帖|字画|画作|画卷|墨宝|书法/,
  '香品':/香品|成香|香丸|香方|线香|熏香/,
  '药品':/药品|药丸|药剂|丸散|丹药|药膏|汤药/,
  '花作':/花作|花艺|插花|花束|花篮/,
  '吃食':/吃食|菜肴|饮食|食盒|糕点|点心|供品/,
  '成品':/成品|手作|手工|制成之物/,
  '物品':/物件|物品|献物|供物|贡物|礼品|礼物|信物|凭证|证物|贺礼/
};
function normalizePendingDelivery(raw){
  if(raw===null||raw===false)return false;
  if(!raw||typeof raw!=='object')return undefined;
  const name=typeof raw.name==='string'?raw.name.trim().slice(0,60):'';
  const kind=Object.hasOwn(PENDING_ITEM_KINDS,raw.kind)?raw.kind:'';
  return name?{name}:kind?{kind}:undefined;
}
function pendingDeliveryOf(item){
  if(!item)return null;
  const data=item.work||item;
  if(data.due!=null)return null; // 听回话不要求重交
  const specified=normalizePendingDelivery(data.delivery);
  if(specified!==undefined)return specified||null;
  const step=String(data.next||pendText(item)).trim();
  if(!data.next&&/可备|不妨备|有意可/.test(step))return null;
  // 旧档只认下一步里明确的交付；「打听献物规矩」不应拦成必须交东西。
  if(/^(?:先)?(?:打听|询问|问清|问问|商议|查看|查找|探听|拟|写)/.test(step)&&!/[，,；;。](?:再|后|并)?(?:呈|交|递|献|送)/.test(step))return null;
  if(!/递进|递交|递给|呈交|呈给|呈上|上呈|上献|献上|进献|奉上|交(?:给|到|付|上|验|差)|送(?:给|去|到|上|交)|提交|献[物礼]|备[献贡供]物/.test(step))return null;
  const named=step.match(/(?:递交|递给|呈交|呈上|上献|献上|进献|奉上|交付|交上|提交|送交)\s*[「《“]([^」》”]{1,36})[」》”]/)||
    step.match(/[「《“]([^」》”]{1,36})[」》”]\s*(?:递进|递交|递给|呈交|呈给|呈上|上献|送给|送交|交给)/);
  if(named)return {name:named[1]};
  const kind=Object.keys(PENDING_ITEM_KINDS).find(k=>PENDING_ITEM_KINDS[k].test(step));
  return kind?{kind}:null;
}
function pendingDeliveryLabel(d){return d?.name||d?.kind||'物品'}
function pendingDeliveryChoices(delivery,s=state){
  if(!delivery)return [];
  const kind=delivery.kind, name=delivery.name;
  return (s?.inventory||[]).map((it,i)=>({it,i})).filter(({it})=>{
    if(!it||!it.name||!(Number(it.count)>0)||it.durable||it.displayed||it.equipped)return false;
    if(name)return it.name===name;
    if(craftIsMaterialItem(it)||it.mat||it.pawned)return false;
    const desc=[it.name,it.category,it.bagCat].filter(Boolean).join(' ');
    const cat=String(it.category||'');
    if(kind==='物品')return true;
    if(kind==='成品')return !!(it.crafted||it.cooked||it.studio||PENDING_ITEM_KINDS.成品.test(desc));
    const kindCat={'绣件':'绣','书画':'书画','香品':'香','药品':'药','花作':'花','吃食':'食'};
    return (kindCat[kind]===cat)||(kind==='吃食'&&!!it.cooked)||!!PENDING_ITEM_KINDS[kind]?.test(desc);
  });
}
function pendingDeliveryPrompt(delivery){
  if(!delivery)return '';
  const it=delivery.it, label=pendingDeliveryLabel(delivery.need);
  const desc=[it.quality,it.category,it.description].filter(Boolean).join(' · ').slice(0,110);
  return '\n【玩家已选交物】本场只可递出行囊里这 1 件「'+it.name+'」'+(desc?'（'+desc+'）':'')+'，对应「'+label+'」。不得另造同名物、替玩家选别物、凭空造荐帖或写成自动获接纳。按场面如实演是否收下：顶层 pendingOutcome.accepted 必须是布尔值；真正收下才写 true，拒收、材料不合、门帖不足或尚未交到经手人均写 false。前端只在收下时扣这一件。';
}
function pendingRecord(item,update,turn=state?.turn||0){
  if(!item||!update)return;
  const status=String(update.status||'');
  const w=item.work;
  const rawWait=Number(update.wait);
  const wait=Number.isFinite(rawWait)&&rawWait>0?Math.max(1,Math.min(3,Math.round(rawWait))):0;
  const due=(status==='waiting'||wait)?turn+(wait||1):Number.isInteger(update.due)?update.due:undefined;
  const note=String(update.note||'').trim().slice(0,120);
  const next=typeof update.next==='string'?update.next.trim().slice(0,90):undefined;
  const delivery=normalizePendingDelivery(update.delivery);
  if(!note&&next===undefined&&due===undefined&&delivery===undefined&&status!=='progress')return;
  if(w||due!==undefined){
    item.work=w||{note:item.note||'',next:item.next||'',due:null,delivery:item.delivery};
    delete item.note;delete item.next;delete item.delivery;
  }
  const data=item.work||item;
  if(note)mergePendingNote(item,note);
  if(next!==undefined){data.next=next;if(delivery===undefined)delete data.delivery;}
  if(delivery!==undefined)data.delivery=delivery;
  if(item.work&&(due!==undefined||status==='progress'||update.due===null))data.due=due??null;
  item.touch=turn;item.staleMiss=0;
}
function repairHeqinPending(s){
  if(s?.openingRoute?.id!=='heqin')return;
  const rows=s.pending||[];
  if(!s.openingRoute.letterRulesSubmitted){
    // 旧档只认确实呈往御前的记录，不凭待办消失或开局选择推断已呈。
    const notes=[...(s.chronicle||[]).map(x=>x?.text||x),...(s.recentConfirmedFacts||[]),
      ...rows.filter(x=>heqinCharterTask(x,s)).map(x=>({bound:true,text:x.work?.note||x.note})),s.lastNode];
    for(const raw of notes){
      const fact=String(raw?.text||raw||'');
      const done=/^「(?:[雁燕]国家书递送章程|家书章程)」办结[。！]/.test(fact)&&
        !/未成|未曾|没能|未收|尚未|拒收|退回|作罢|尚待|待呈|不肯|未呈/.test(fact);
      if(heqinRecordCharter(s,heqinCharterSubmission(fact,{bound:raw?.bound===true})||(done&&fact)))break;
    }
  }
  if(!s.openingRoute.letterRulesApproved){
    const old=(s.chronicle||[]).map(x=>x?.text||x).find(t=>heqinCharterApproval(t));
    if(old)heqinRecordCharterApproval(s,old);
  }
  if(s.openingRoute.letterRulesSubmitted){
    heqinLogCharter(s,'submitted');heqinLogCharter(s,'approved');
    heqinClearSubmittedCharter(s);return;
  }
  const originals=rows.filter(x=>x.id===HEQIN_LETTER_ID||heqinPendingMatches(pendText(x),s));
  if(!originals.length)return;
  const main=originals.find(x=>x.id===HEQIN_LETTER_ID)||originals.find(x=>x.work)||originals[0];
  const oldTitle=pendText(main);
  const hasCanonical=main.id===HEQIN_LETTER_ID||oldTitle===HEQIN_LETTER_TITLE;
  main.id=HEQIN_LETTER_ID;main.t=HEQIN_LETTER_TITLE;
  if(!hasCanonical){
    const detail=main.work||main;
    if(!detail.next)detail.next=oldTitle;
  }
  // 旧档里只有这条和亲待办已经着手，且另条明确是同一章程或单写「等待御前回话」时才折叠。
  const follow=rows.filter(x=>x!==main&&(originals.includes(x)||(main.work&&/^(?:等|候)(?:待|候)?御前回话[。！]?$/.test(pendText(x)))));
  for(const x of follow){
    const d=x.work||x, text=pendText(x);
    const wait=pendingWaitFromText(d.next||text);
    const due=Number.isInteger(d.due)?d.due:wait?(Number.isInteger(x.touch)?x.touch:s.turn||0)+wait:undefined;
    pendingRecord(main,{note:d.note||text,next:d.next||(wait?text:undefined),due},s.turn||0);
  }
  if(!hasCanonical&&!follow.length){
    const wait=pendingWaitFromText(oldTitle);
    if(wait&&main.work?.due==null)pendingRecord(main,{next:oldTitle,due:(Number.isInteger(main.touch)?main.touch:s.turn||0)+wait},s.turn||0);
  }
  s.pending=rows.filter(x=>!follow.includes(x));
}
function mergePendingNote(item,text){ // 把同一件事的新进展并进原条目，不另立一条
  const add=String(text||'').trim();if(!item||!add)return;
  const key=pendingNorm(add);if(!key)return;
  if(item.work){
    const old=String(item.work.note||'');
    if(!pendingNorm(old).includes(key))item.work.note=((old?old+'；':'')+add).slice(-120);
  }else{
    const old=String(item.note||'');
    if(!pendingNorm(old).includes(key))item.note=((old?old+'；':'')+add).slice(-120);
  }
}
function findPendingLike(text){
  const t=String(text||'').trim();if(!t||!state)return null;
  const arr=state.pending||[];
  return arr.find(x=>pendText(x)===t)||arr.find(x=>pendingSimilar(pendText(x),t))||null;
}
function pendingHintsOf(item){ // 一条待办自带的下一次动作/进展：另一条线索若与它同指一件事，也并进来
  const w=item&&item.work||{};
  return [w.next,w.note,item&&item.next,item&&item.note].map(x=>String(x||'')).filter(Boolean);
}
function dedupePending(s=state){ // 旧档里同一件事拆成几条的，读档时并成一条（保留在办的那条）
  if(!s||!Array.isArray(s.pending))return;
  repairHeqinPending(s);
  const out=[];
  for(const item of s.pending){
    const t=pendText(item).trim();if(!t)continue;
    let hit=out.find(x=>x.id&&item.id?x.id===item.id:!x.spyLeverage&&!item.spyLeverage&&!x.proxyGift&&!item.proxyGift&&!x.allyVisit&&!item.allyVisit&&pendingSimilar(pendText(x),t));
    if(!hit&&!item.id)hit=out.find(x=>!x.id&&pendingHintsOf(x).some(h=>pendingSimilar(h,t))); // 与另一条的「下一步／进展」同指一件事
    if(!hit){out.push(item);continue}
    const keep=(hit.work||!item.work)?hit:item;
    if(keep!==hit)out[out.indexOf(hit)]=keep;
    const fold=keep===hit?item:hit;
    for(const b of [pendText(fold),(fold.work||fold).note])mergePendingNote(keep,b);
    if(!keep.work?.next&&fold.work?.next&&keep.work)keep.work.next=fold.work.next;
    if(keep.work&&keep.work.due==null&&Number.isInteger(fold.work?.due))keep.work.due=fold.work.due;
  }
  s.pending=out;
}
function addPending(text){ // 记一条待续琐事（去重；同一件事换了说法就并进原条目）
  if(!state||!text)return false;
  const data=typeof text==='object'?text:null;
  const t=pendText(text).trim();if(!t)return false;
  if(heirRiteTitleMatches(state,t))return false;
  if((state.openingRoute?.letterRulesSubmitted||heqinSecret(state))&&heqinCharterTask(text,state))return false;
  state.pending=state.pending||[];
  const exact=pendingExact(text);
  if(exact){
    if(data)pendingRecord(exact,data);
    else if(pendText(exact)!==t)mergePendingNote(exact,t);
    return false;
  }
  const like=!data&&(state.pending.find(x=>!x.id&&pendingSimilar(pendText(x),t))||
    state.pending.find(x=>!x.id&&pendingHintsOf(x).some(h=>pendingSimilar(h,t))));
  if(like){mergePendingNote(like,t);return false}
  const item={t:t.slice(0,80),touch:Number(state.turn)||0,createdTurn:Number(state.turn)||0,staleMiss:0};
  if(heqinPendingMatches(t)){
    item.id=HEQIN_LETTER_ID;item.t=HEQIN_LETTER_TITLE;
    if(!data&&t!==item.t)pendingRecord(item,{next:t,wait:pendingWaitFromText(t)});
  }
  if(data)pendingRecord(item,data);
  state.pending.push(item);
  return true;
}
function dispName(who){ // 人物索引不随册命改动，当前称谓用于界面与新剧情
  if(typeof UI!=='undefined'&&UI.isEmperorId(who))return '帝';
  return (state?.courtTable&&isConsortNpc(who,state.npcs?.[who]))||state?.npcs?.[who]?.lifeArc?.rankChanged?npcLifeName(who):who;
}
// 情报不等于把柄。案卷与证词底本不走模型通用写档入口。
const COURT_GOSSIP_LEGACY_QUOTE='值夜人亲耳听见那位娘娘在小宴上逐句学话；传出来的那句刻薄话，原先那人没有说过。';
const COURT_GOSSIP_QUOTE='值夜人听得真切。那位娘娘学着席上那人的口气说：「她那点恩宠，连守门的狗都不肯替她叫一声。」散席后，值夜人去问了原先说话的宫人，她压根没说过这句。';
function courtGossipReport(row,step){
  return row?.source==='spy'&&row.level===1&&step?.id==='answer'&&
    [COURT_GOSSIP_QUOTE,COURT_GOSSIP_LEGACY_QUOTE].includes(step.quote)?COURT_GOSSIP_QUOTE:'';
}
const COURT_INTEL_TRIVIAL=[
  {kind:'调差',lead:'问换差的宫女，是谁先提起这桩事。',report:'散席后，她私下拦住一名宫女；第二日那人便换了差事。',quote:'那宫女说，是她自己求换差，好就近照看病中的姊姊。',level:0},
  {kind:'训斥',lead:'问花房当值的人，梅花是什么时候折的。',report:'她为一枝断掉的梅花当众斥责当值宫人，但那宫人进殿时花枝已经折了。',quote:'当值宫人拿来了折枝时的交接字条。她进殿前，花枝已折；那位娘娘看过字条，还是当众斥责了她。',level:1},
  {kind:'女学',lead:'找被撤差的人核对，她交接时到底出了什么事。',report:'她撤了原先管女学的宫人，换上了身边的亲信；被撤的人至今不知道缘由。',quote:'被撤的人给我看了那天留下的两份差事单。同一件差事，交接时写的是办妥，撤她时却改成了失职。',level:2},
  {kind:'邀约',lead:'问原本去递画室帖子的宫人，帖子送到了谁手上。',report:'递往画室的帖子退回了，来人说是那位娘娘替收帖的人回绝的。',quote:'递帖的宫人问过收帖人，她根本没见到帖子。那位娘娘在回话上署的是收帖人的名字。',level:1},
  {kind:'赏赐',lead:'问原先领赏的人，绢花是如何到了小宫女手里。',report:'宴上赏下的绢花次日出现在一个宫人手里，原得赏的人却说丢了。',quote:'领赏的人亲口告诉我，绢花是她自个儿给小宫女的，怕人笑她不珍重御赐才说丢了。',level:0},
  {kind:'宴席',lead:'问领座的人，原先给那位妃嫔留的是哪一席。',report:'有位妃嫔赴宴时找不到座位。领座的宫人说名单昨夜被人换过。',quote:'领座的人拿了原册来。添改座次的字是那位娘娘写的，她还亲口吩咐说是对方告了病。',level:1},
  {kind:'衣饰',lead:'去尚衣局问两件披帛用的是不是同一张底样。',report:'两宫用了相同的披帛花样。一边闹着要去问尚衣局。',quote:'尚衣局把两家的样子都拿出来了，两幅画稿描的是当旬同一张公用底样，交稿也只差半日。',level:0},
  {kind:'人情',lead:'问真正收到药钱的人，银子是谁送到手上的。',report:'替人递药钱的宫人被拦在廊下，后来托她递银子的人却收到了谢信。',quote:'收银子的人说，银子是那位娘娘截走再亲自送的，谢信也是她让人代写的。',level:1},
  {kind:'口风',lead:'问当时在外值夜的人，席上传出了哪些原话。',report:'一场私下的谈话，第二天成了宫道上的笑话，连原话的停顿都有人学。',quote:COURT_GOSSIP_QUOTE,level:1},
  {kind:"家书",report:"有人把一封家书退回宫门，回条上却写着「本人不收」。",lead:"问递信的黄门有没有亲手交到收信人手里。",quote:"递信的黄门说，他还没走到收信人殿里，就被那位娘娘拦下。写「本人不收」也是她吩咐的。",level:1},
  {kind:"借书",report:"藏书阁新还了一册诗选，空白页夹着一朵压扁的花。有人说那是约见的暗号。",lead:"问理书的女史这朵花是不是随书借出去的。",quote:"女史认出了那朵花。她整理书时夹进去当书签的，借书人连那一页都没翻到。",level:0},
  {kind:"琴谱",report:"琴师说谱里有一段新曲，宴上献曲的人却说是她昨夜自己作的。",lead:"去问琴师是否还留着教这段曲子的习谱。",quote:"琴师还留着三日前教她的习谱，那段曲子一音未改。献曲前，她特意叫琴师不要提作曲的人。",level:1},
  {kind:"绣样",report:"尚衣局没做过的一幅绣样，突然被两宫同时拿去放赏。",lead:"找真正描样的人认那张底稿。",quote:"描样的绣娘认得底稿。两宫都请她画过同样的并蒂莲，也都付过赏钱，原不是互相偷来的。",level:0},
  {kind:"香篆",report:"一盒合香送往太后处，盒上署的是送礼人的名，制香的宫人却被支开了。",lead:"问收盒的人记不记得是谁来改署名。",quote:"收盒的女史说，制香的宫人原是拿着本人名帖来的；那位娘娘叫人换了名帖，以为是自己合的香去受了赏。",level:1},
  {kind:"花圃",report:"御花园一角的兰花一夜间移空，有人说那位娘娘不肯让旁人看。",lead:"问侍弄兰花的花匠把盆挪到了哪里。",quote:"花匠说廊檐剥了瓦，才把兰花挪到避雨处。花盆仍是原来的，开晴后就搬回去。",level:0},
  {kind:"梳妆",report:"一支请人修补的旧钗，从匣中出来时缺了原有的一颗珠。",lead:"问接活的匠人，钗子送来和送回时各是什么样。",quote:"匠人拿出收钗时的描图，珠子还在。修好后，那位娘娘当着他的面卸了珠，直说用来补自己的耳坠。",level:1},
  {kind:"屏画",report:"画屏收回前换过一幅画，原画上的题签也不见了。",lead:"向裱画人问原画的去处和换画的由头。",quote:"裱画人说屏后渗了水，是画的主人自己叫他拆下来揭裱的；题签也同画收好，并没有被丢掉。",level:0},
  {kind:"灯会",report:"有人在放灯前剪断了两盏灯的系绳，最后只一盏没能上架。",lead:"问收拾灯架的人，短绳是谁换上去的。",quote:"理灯架的宫人亲眼见那位娘娘换过绳。她还吩咐只动另一宫定好的那两盏，好让人当众出丑。",level:1},
  {kind:"戏折",report:"戏班临开锣换了戏，有传闻说是那折戏影射了宫里的人。",lead:"问领班原定的戏是谁叫停的。",quote:"领班说唱主角的人当天失了声，才临时换成另一折，没人因戏文来叫停。",level:0},
  {kind:"门禁",report:"来探病的人被挡在殿外，守门人传的是「歇息不见」，里头却一直等她。",lead:"找当时守门的人问清指令是从谁手里来的。",quote:"守门人说病中那位从没吩咐谢客。那位娘娘假传话，不许来人进门，还叫守门人瞒着里头。",level:1},
  {kind:"轿辇",report:"两乘轿子原说一道出发，其中一乘忽然改了路。有人猜两宫闹翻了。",lead:"问领轿的宫人哪一段路临时不能走。",quote:"领轿的人说原路有宫墙落灰，他怕惊着人，带后一乘绕开了。两位娘娘后来在同一处下轿。",level:0},
  {kind:"探病",report:"替人看病的太医离开后，宫里突然传出了一个只有内室知道的病名。",lead:"问在外间收拾茶盏的宫人，谁最先把话传开。",quote:"收茶盏的人说，太医没有在外间提过病名。那位娘娘听完探病人的私话，立刻把病名讲给了席上的人听。",level:1},
  {kind:"小膳",report:"一盒点心原封退回，送的人以为对方连拆都不愿拆。",lead:"问接盒的侍女为何不曾把点心留下。",quote:"侍女说收礼的人正照太医嘱咐忌甜，怕白费一盒好点心才趁热送回，还特意留了谢话。",level:0},
  {kind:"经卷",report:"给太后抄的经卷换了一张签，认得字的人说末尾落的名字不对。",lead:"问送经卷的人有没有看见换签。",quote:"送卷人见那位娘娘揭去原签，换了自己的名字；原先抄经的是她宫里一位识字的宫女。",level:1},
  {kind:"合奏",report:"两人约着练一支曲，近来却总错开时辰，有人说她们为谁领奏置气。",lead:"问帮她们摆琴的人改时辰的缘由。",quote:"摆琴的人说一位临时要陪太后吃药，只能晚到。另一位怕琴声扰人，已自己挑好了下回两人都得空的时辰。",level:0},
  {kind:"投壶",report:"投壶的彩头已送出，围观的人却还记得另一人明明多中一矢。",lead:"找当场唱筹的人问最后一矢是怎样记的。",quote:"唱筹人说最后一矢投进了。那位娘娘就在他身旁，明知投中，还是叫他少报一筹，把彩头给自己的亲近人。",level:1},
  {kind:"拜师",report:"一名学徒忽然不再来请教，人人都说是她嫌老师端架子。",lead:"问替学徒还工具的同伴，她是否真要绝了往来。",quote:"同伴说学徒家里来信，她这几日夜里睡不踏实，才请了假。工具还回去，是怕老师一时找不到，并没说过不再学。",level:0},
  {kind:"旧识",report:"一个新入宫的人在宴上被认成旧邻，当众被讲起一段难堪往事。",lead:"请当时同住那条街的人辨一辨，说的究竟是谁。",quote:"旧邻说往事里的根本不是新来的那人。那位娘娘事前便问明了，仍特意在一席人面前往她头上安。",level:1},
  {kind:"更鼓",report:"夜深后角门多开了一回，值夜的人次日还领了两包茶。",lead:"问轮值的宫人，开门时究竟放进了什么人。",quote:"值夜人说那晚是宫里请了太医，回来的人顺手给值夜的两位都送了茶，门一开一关，都按当值次序办的。",level:0},
  {kind:"迁居",report:"偏殿刚有人腾出来，宫中就传她因犯错才搬走，几位旧友都没去送。",lead:"问帮她收箱的人，迁居是谁先提的。",quote:"收箱的人见过她托人递的条子，是她自己想搬近一点照应旧友。那位娘娘看过条子，却在席上说她是被赶出去的。",level:1}
];
const COURT_LEVERAGE_GOALS={
  1:'给她点难堪',
  2:'让掌事者以查实的过失为据，正式撤去她的差事或支持',
  3:'将重案交给有权处置的人，由其依证作出正式裁断'
};
function courtIntelRows(s=state){return Array.isArray(s.courtIntel)?s.courtIntel:[]}
function courtIntelById(id,s=state){return courtIntelRows(s).find(x=>x.id===id)}
function addCourtIntel(row){
  if(courtIntelById(row.id))return null;
  (state.courtIntel??=[]).push({...row,found:[],createdTurn:state.turn||0});
  return courtIntelById(row.id);
}
const SPY_NO_SPECIFIC_PROOF='暂时没有找到能把这件事坐实的人证或凭据。';
function courtIntelObservation(row){
  // 旧版直接把见闻转成的情报只配了这一句通用回话。保留原文和历史查结，不再把旧卡当任务。
  const step=row?.steps?.[0];
  return row?.source==='spy'&&!row.level&&!row.closed&&!row.found?.length&&row.steps?.length===1&&
    !step.lead&&[SPY_NO_SPECIFIC_PROOF,'你问的这桩事，我没有别的话可证实。'].includes(step.quote);
}
function recordSpyIntel(id,text,authored=null){
  if(!spyLeverageDue(state,id)||typeof text!=='string'||!text.trim()||
      !authored?.lead?.trim()||!authored?.quote?.trim())return null;
  const spy=state.npcs[id].spy,turn=state.turn||0;
  const report=text.trim().slice(0,120);
  if(timelineTextKey(report)===timelineTextKey(spy.intelFact||''))return null;
  const steps=[{id:'answer',lead:authored.lead,quote:authored.quote}];
  if(authored?.level===2)steps.push({id:'corroborate',quote:'验收那份差事的人认了交接单，说那宫人当天并无过错；改成失职的字不是她写的。'});
  const row=addCourtIntel({id:'intel-'+id+'-'+turn,title:dispName(id)+' · '+(authored?.kind||'眼线情报'),report,source:'spy',suspect:id,
    level:Math.min(2,authored?.level||0),steps});
  if(row){spy.lastIntel=turn;spy.intelFact=report}
  return row;
}
// 暗查只接触自己的经办人或已定的第三方证人，绝不约见被查人。
function courtIntelInquiry(row,step,s=state){
  if(!row||!step||courtIntelObservation(row))return null;
  if(row.source!=='spy'){
    return step.who!==row.suspect&&npcLifeEligible(step.who,s.npcs?.[step.who])?step:null;
  }
  const contact=servantRows(s).filter(({id,n})=>id!==row.suspect&&!npcStoryExit(s,id,n))
    .sort((a,b)=>Number(servantHasJob(b.sv,'贴身'))-Number(servantHasJob(a.sv,'贴身'))||servantAffinity(b.id,s)-servantAffinity(a.id,s))[0];
  if(!contact)return null;
  const lead=step.id==='corroborate'?'从验收差事的人那里另寻佐证':
    step.lead||(row.report.includes('换了差事')?'私下打听那名宫女为何换差':'从经手的宫人或凭据入手');
  return {...step,who:contact.id,lead,quote:courtSpyIntelQuote(step)};
}
function courtSpyIntelQuote(step){
  const legacy=step.quote==='是她自己央我换差，好近些照看病中的姊姊。'?0:
    step.quote==='花枝原不是她折的，我明知如此，还当众责骂了她。'?1:
    step.quote==='那人并未失职，是我捏造了过失，才把差事腾给自己的人。'?2:-1;
  return legacy>=0?COURT_INTEL_TRIVIAL[legacy].quote:
    step.id==='corroborate'?'验收那份差事的人认了交接单，说那宫人当天并无过错；改成失职的字不是她写的。':
    step.quote==='你问的这桩事，我没有别的话可证实。'?'暂时没有找到能把这件事坐实的人证或凭据。':step.quote;
}
function courtIntelQuestion(row,step){
  if(!row||!step)return '';
  if(row.source==='spy')return step.id==='corroborate'?'另找经手的人核过没有？两边的说法哪里对得上，哪里对不上？':
    step.lead?'劳你'+step.lead.replace(/[。！？]$/,'')+'。若已经问过，把回话细说给我听。':
    '你亲自问过谁？把这件事查到的结果告诉我。若已查过、仍没有凭据，也直说。';
  return step.id==='letter'?'听说她曾托你收着一封信。若有什么难处，你只管先说。':
    '她出事以后，你曾被单独叫去回话。当时你亲耳听见了什么？';
}
function courtIntelNoEvidence(row,step,parts){
  if(row?.source!=='spy'||row.level||step?.id!=='answer')return false;
  return parts.some(p=>p.type==='say'&&p.who===step.who&&String(p.text||'').split(/(?<=[。！；？])/u).some(t=>
    !/[？?]|(?:如果|若是|倘若|等我|打算|回头|改日|还没查|尚未查|没来得及)/.test(t)&&
    /(?:问|查|核对|走访|打听)(?:了|过|遍|清了|清楚了)/.test(t)&&
    /(?:没有|没找到|没查到|未找到|未见|没发现|未查出|找不到).{0,22}(?:证据|凭据|人证|旁证|异常|不妥|破绽|出入|能证实)/.test(t)));
}
function courtCasePublicBrief(s=state){
  const arc=s.npcLife?.rivalCase;
  if(!arc||arc.stage!=='aftermath'||courtCurrents(s).some(c=>c.id===arc.story&&c.closed!=null))return '';
  return '\n【六宫公事｜已发生】'+npcLifeName(arc.victim,s)+'猝然身故，女学旧席已撤。没有公开结论；本场若涉及旧部或原差事，自然承接，不泄露私人调查。';
}
/* 六宫共用妃嫔暗账。每案只有一条时间线；公报、知情人和玩家实作指回同一笔。
   不把整案塞进 lifeArc.observed / memories，二者另有眼线与对话读取。 */
function courtCurrents(s=state){return Array.isArray(s?.npcLife?.currents)?s.npcLife.currents:[]}
function courtTie(a,b){return Number(state.npcs[a]?.lifeArc?.ties?.[b])||0}
function changeCourtTie(a,b,delta,s=state){
  if(!s.npcs[a]||!s.npcs[b])return;
  for(const [id,other] of [[a,b],[b,a]]){
    const links=((s.npcs[id].lifeArc??={}).ties??={});
    links[other]=Math.max(-40,Math.min(40,(Number(links[other])||0)+delta));
  }
}
function courtContenders(){
  return Object.keys(state.npcs||{}).filter(id=>{
    const n=state.npcs[id];
    return npcLifeEligible(id,n)&&rankTitleOf(n.rank)!=='皇后'&&!n.topGrant&&!npcLifeRestricted(n)&&
      !n.lifeArc?.pregnancy&&!(n.lifeArc?.postpartumUntil>state.turn)&&!n.secretFormulaEffects?.death&&
      !n.courtOfficeBar&&courtCrisisActive()?.actor!==id;
  });
}
function courtConfidant(victim,except){
  // 经手人先看旧交，再看同系、与主控的交情。未经手的熟人不能凭空知情。
  const score=id=>2*courtTie(id,victim)+(state.npcs[id].faction&&state.npcs[id].faction===state.npcs[victim].faction?20:0)+
    Math.max(-30,Math.min(50,relValueOf(id)||0))+(state.npcs[id].known?6:0);
  return courtContenders().filter(id=>id!==victim&&id!==except&&courtTie(id,victim)>-16)
    .sort((a,b)=>score(b)-score(a))[0];
}
function courtNewStory(kind,title,roles){
  const book=npcLifeBook(),list=book.currents??=[];
  const c={id:kind+'-'+state.turn+'-'+list.length,kind,title,...roles,started:state.turn,trail:[],moves:{}};
  list.push(c);
  return c;
}
// 旬报只用已经公开的物件串起同案，不照搬案名、幕后步骤或「预计」。
function courtPublicSubject(c){
  if(c?.kind==='free')return c.item;
  return ({seal:'协理印',gate:'宫门钥牌',school:'女学旧事',death:'末次急召'})[c?.kind]||'';
}
function courtBeat(c,title,fact,next,notice='',about=[],extra={}){
  const turn=state.turn||0,index=c.trail.length;
  const row={turn,date:fmtTime(),title,fact,notice,about:about.filter(Boolean),...extra};
  c.trail.push(row);
  c.next=next;
  c.due=next?turn+1:null;
  if(!next)c.closed=turn;
  if(notice){
    const news=npcLifeIssue(about[0],title==='薨逝'?'身故':'六宫/'+c.id+'/'+index,notice,about[1]);
    if(news){news.current=c.id;news.beat=index}
  }
  return row;
}
function courtPunish(c,id,cold){
  const n=state.npcs[id],a=n.lifeArc??={},old=a.office;
  const favor=Number(n.favor)||0,fear=npcFearOf(n,id);
  applyVerifiedCourtImpact({npc:id,level:cold?3:2,evidenceCount:2});
  a.lastCensure=state.turn;
  a.penaltyUntil=state.turn+(cold?0:3);
  a.censures=[...(a.censures||[]),{arc:c.id,turn:state.turn}].slice(-4);
  return [old?'撤去'+old:'',cold?'打入冷宫':'撤牌三旬，不再领差',
    '宠爱 '+favor+' → '+n.favor,'忌惮 '+fear+' → '+n.fear].filter(Boolean).join('，');
}
// 仅用于已开局的旧案。新局走妃嫔自己的谋划。
function tickSealContest(c){
  const {actor,victim,witness,moves:m}=c,a=npcLifeName(actor),v=npcLifeName(victim),w=npcLifeName(witness);
  const canSpeak=!!witness&&npcLifeEligible(witness)&&!m.silence;
  const bearer=canSpeak?w:!witness?'掌印女史':'';
  const all=canSpeak?[actor,victim,witness]:[actor,victim];
  switch(c.step){
    case undefined:
      if(m.warn){
        courtBeat(c,'拒署',v+'听进了你的示警，宁可失印，也不留花押。',null,
          v+'当面撕了请印书，说要请印就各写各的。'+a+'伸手去拦时，袖中落下一页没署名的议储疏。御前收回协理印，两宫俱不得掌。',[victim,actor]);
        changeCourtTie(actor,victim,-6);
        return;
      }
      if(canSpeak)changeCourtTie(victim,witness,10);
      courtBeat(c,'结盟',a+'借走正本。'+(bearer?bearer+'怕担连带之责，与'+v+'约定互保，私留骑缝底稿。':'见证人没能留下底稿。'),'呈告干政',
        v+'在请印书末页落了花押。'+a+'打翻茶盏，忙说要拿去重裱。'+(bearer?bearer+'追到廊下，只讨回一张底稿，回头便在'+v+'身旁跪下了。':'等到掌灯，原件也没送回。'),all,
        {tip:canSpeak?{who:witness,why:'亲手留底',line:'我留的底稿上，花押正压在骑缝处',about:[witness,victim],key:'seal-proof',proof:true}:null});
      c.step=1;return;
    case 1:
      changeCourtTie(actor,victim,-12);
      courtBeat(c,'告发',a+'把末页接到议储疏上，想以干政罪除掉争印的对手。','比对骑缝',
        a+'跪呈密疏，指'+v+'勾连外廷干预立储。御前展开末页，正是'+v+'的花押。她认了笔迹，却问了一句，「敢问这封密疏上，怎么也会有那日的茶渍？」',[actor,victim],
        {tip:canSpeak&&!m.destroy?{who:witness,why:'受托见证合署',line:'我疑心有人把请印书的末页接到了议储疏上',about:all,key:'splice'}:null});
      c.step=2;return;
    case 2:{
      c.proven=!!m.protect||!!bearer&&!m.destroy;
      const text=c.proven?(m.protect?'你封存的底稿送到了御前。':bearer+'从里衣的夹缝中拆出底稿，呈到御前。')+
        '半枚花押与疏尾严丝合缝。'+v+'翻过疏纸，背面还留着裱铺的小印。她反告'+a+'换页构陷，请调裱铺收据。':
        (m.destroy?'底稿已毁。':'见证人没能出面。')+v+'指着疏尾的接痕自辩，御前命人去查装裱铺。';
      courtBeat(c,'反击',text,'御前裁断',text,all,{key:c.proven?'splice':undefined});
      c.step=3;return;
    }
    default:{
      if(!c.proven){
        courtBeat(c,'悬印',!bearer?'证人未到，装裱收据不能证明换页。':'失了底稿，无法核对换页。',null,
          '铺里只认替'+a+'裱过纸。请印书的底稿没了，'+v+'的干政罪也无从坐实。御前封存协理印，两宫都落了空。',[actor,victim]);
        return;
      }
      const prior=courtPriorCensures(actor),repeat=prior.length>0;
      const cold=prior.some(x=>!x.minor)&&courtTie(actor,victim)<=-30;
      const loss=courtPunish(c,actor,cold);
      courtBeat(c,'失势',a+'换页构陷，经底稿和亲笔收据互证。'+(repeat?'此前已有处分。':'')+loss+'。',null,
        '裱铺掌柜认出了'+a+'的手书。纸只写了半句，「留押，换首三页」。'+v+'洗清干政之罪。'+a+'因构陷'+(cold?'再犯，打入冷宫。':'被撤牌三旬，所领宫务一并交还。'),[actor,victim]);
    }
  }
}
// 经手人也会权衡。曾互保、有门路的旧交能抢在三更前求旨。事后有人敢认时辰，却不敢指认传令的人。
function courtWitnessStance(c){
  const {actor,victim,witness}=c,a=state.npcs[actor],v=state.npcs[victim],w=state.npcs[witness];
  if(!a||!v||!w||!npcLifeEligible(witness)||c.moves.silence)return {};
  const friend=courtTie(witness,victim),patron=courtTie(witness,actor);
  const own=!!w.faction&&w.faction===a.faction,ally=!!w.faction&&w.faction===v.faction;
  const forceful=/果决|刚直|执拗|爽直/.test(npcTraits(w).join(''));
  const access=!npcLifeRestricted(w)&&(rankScoreOf(w.rank)>=rankScoreOf('嫔')||Number(w.favor)>=45||
    ally&&friend>=10&&forceful&&npcFearOf(w,witness)>=30);
  const fearGap=npcFearOf(a,actor)-npcFearOf(w,witness);
  const name=npcLifeName(actor);
  const withheld=own&&!ally&&friend<=10?'与'+name+'同系，怕牵连自己人':
    patron>Math.max(0,friend)?'顾念与'+name+'的旧交':
    fearGap>=15+Math.max(0,friend)+(ally?4:0)?'怕'+name+'势大，事后报复':'';
  const rescue=access&&!withheld&&(friend>=12||ally&&friend>=0);
  const obstacle=withheld?withheld+'，没敢再往御前告急':!access?'请见的帖子递了三回，没一封送到御前':'不愿为这点交情冒矫旨开门的罪名，收回了求见的帖子';
  return {rescue,withheld,obstacle};
}
function tickGateContest(c){
  const {actor,victim,witness,moves:m}=c,a=npcLifeName(actor),v=npcLifeName(victim),w=npcLifeName(witness);
  const present=witness&&npcLifeEligible(witness);
  if(!c.step){
    if(m.warn){
      if(present)changeCourtTie(victim,witness,12);
      courtBeat(c,'献钥',v+'听了你的示警，未等搜宫便把钥牌交出。'+a+'拿不到钥牌，撤回封门之请。',null,
        v+'怕夜长梦多，'+(present?'托'+w:'亲自')+'当殿呈上两块重号的钥牌。'+a+'撤回封门之请。尚宫局连夜换锁，搜宫的内侍都退了。',[victim,actor,present?witness:null]);
      return;
    }
    changeCourtTie(actor,victim,-14);
    courtBeat(c,'封门',a+'截住封门手令，涂掉「急症放行」四字，嘱守卫只在拿到钥牌后开门。'+v+'病中仍不肯交。','急召太医',
      '封门这几日，'+v+'的病一日重似一日。她想请太医入内守夜，守卫却要先搜走钥牌。'+
      (present?w+'带着太医试过侧门，也被拦了回来。':'传旨的人说，除非另请御前通行令。'),[victim,present?witness:null],
      {tip:present?{who:witness,why:'亲往侧门求援',key:'side',about:[victim,witness],line:'我去过侧门，那里只认御前的通行令',proof:true}:null});
    c.step=1;return;
  }
  const {rescue:ally,obstacle}=courtWitnessStance(c);
  if(m.rescue||ally){
    const rescuer=m.rescue?'你':w;
    const reason=m.rescue?'你替她引医，救治及时。':w+'念着与'+v+'的情分，连夜求见御前，请旨放行。';
    if(present)changeCourtTie(victim,witness,12);
    if(!m.rescue)changeCourtTie(actor,witness,-12);
    courtBeat(c,'解禁',reason+v+'得救。守卫呈上涂改的手令，供出让他扣人的主使。'+courtPunish(c,actor,false)+'。',null,
      rescuer+'替'+v+'求来的通行令赶在三更前到了。太医进门，她终于缓过一口气，醒来先把钥牌交到御前。'+a+'因阻医被撤差停牌。',m.rescue?[victim,actor]:[victim,actor,witness]);
    return;
  }
  if(!m.silence&&npcLifeEligible(witness))changeCourtTie(actor,witness,-12);
  // 只记当夜的处境，往后升降位份也不会改写求援未成的原委。
  if(obstacle)c.blocked=w+obstacle+'。';
  markNpcVitalityDeath(victim,state.npcs[victim],c);
}
// 身故当时截取声势；后来降位、读档、刷新面板都不重算。无确证的死因留白。
function openCourtInquest(id,story){
  const n=state.npcs[id],v=npcLifeName(id);
  const c=story||courtNewStory('death',v+'的末次急召',{victim:id,witness:courtConfidant(id)});
  const favor=clamp01_100(Number(n?.favor)||0),fear=npcFearOf(n,id);
  const attention=Math.max(favor,fear)+Math.floor(Math.min(favor,fear)/3);
  c.inquest={favor,fear,attention,turn:state.turn,level:attention>=60?2:attention>=30?1:0,step:0};
  if(c.kind==='free'){openCourtInquiry(c,id);return}
  const gate=c.kind==='gate';
  const fact=c.kind==='school'?npcLifeName(c.actor)+'借赴约之机下手，逼在场的人只说是急病。':gate?v+'当夜病危，连发两道急召。'+(c.blocked||'')+'守卫奉'+npcLifeName(c.actor)+'的私嘱阻医，三更才开门。太医赶到时人已没了气息。':'太医院收到了报丧的急帖，尚无证据指向任何人。';
  courtBeat(c,'薨逝',fact,'核对急召',v+(gate?'猝然薨逝。':'猝然身故。')+(gate?'当夜连发两道急召，三更宫门才开。太医进去时，她掌心还攥着钥牌。':'六宫暂收宴乐，太医奉命复核。')+'死因未定。',[id]);
}
function tickCourtInquest(c){
  const {actor,victim,witness,inquest:q,moves:m}=c,v=npcLifeName(victim),gate=c.kind==='gate';
  const w=witness&&npcLifeEligible(witness)&&!m.silence?npcLifeName(witness):'';
  const about=w?[victim,witness]:[victim];
  const authority=q.level===2?'皇帝':q.level?'尚宫局':'太医院';
  if(q.step===0){
    q.step++;
    const fact=authority+'过问'+v+'的死讯，'+(q.level===2?'命封存值门簿，分开问当夜的医官与守卫。':q.level?'调取值门簿和医案，查急召是否误了时辰。':'复核末次脉案，问起接到急召的时辰。')+
      (w?w+'奉命誊录回话。':'');
    courtBeat(c,'过问',fact,q.level?'比对两簿':'复核脉案',fact,about,
      {tip:w?{who:witness,why:'誊录医官口供',key:'summons',about,
        line:gate?'听跟诊的说，太医二更就叩过门了':'听跟诊的说，急召送到时已经过了二更'}:null});
    return;
  }
  if(q.step===1){
    q.step++;
    q.verified=!m.destroy&&(q.level>0||m.protect);
    const trace=gate?'两簿都记着二更叩门，三更才放太医进去':'两簿对过了，太医二更过后才接到急召';
    const line=q.verified?trace:'我核过急召的存根，偏偏少了记时辰的那一角';
    const receipt=w?w+'把两本簿子并排呈上，指着两行小字，请把值夜人的腰牌也一并取来。':'值夜人又被传了回去，这次连当值的腰牌也要交验。';
    const notice=q.verified?(m.protect?'你留存的副本补上了时辰。':'')+authority+'复核'+v+'末次请医的时辰。'+receipt:
      v+'的急召'+(m.destroy?'只剩碎纸，时辰已辨不出。':'并未注明时辰。')+'太医院重抄脉案，仍没能说清她为何骤逝。';
    courtBeat(c,'覆核',line+'。',q.level===2&&q.verified?(gate?'追索手令':'查验医方'):'覆奏存疑',notice,q.verified?about:[victim],
      {tip:w?{who:witness,why:'奉命核对存根',key:'summons',about,line,proof:q.verified}:null});
    return;
  }
  if(q.step===2&&q.level===2&&q.verified){
    q.step++;
    const available=gate&&w&&npcLifeEligible(actor);
    const hesitation=available&&courtWitnessStance(c).withheld;
    if(hesitation&&!m.protect){
      q.order=false;
      const reason=w+hesitation+'，把夹在值门簿里的手令藏了起来。';
      changeCourtTie(witness,victim,-8);
      courtBeat(c,'追查',reason,'御前覆奏',w+'当殿认了两本簿子的时辰。问她封门手令在哪里，她叩了三个头，只答「臣妾接卷时，就只有这些」。',[victim,witness]);
      return;
    }
    q.order=!!available;
    const lead=hesitation?'你封的副本有守卫的花押，御前循名传他对质。'+w+'这才交出手令。':w+'从值门簿里拆出封门手令。';
    const text=q.order?lead+'守卫供出，'+npcLifeName(actor)+'交给他时，「急症放行」四字便已被涂去。御前命人取回原令对验。':
      gate&&!w?'掌卷人没有到场，少了封门手令，值门簿上也寻不见传令者的署名。':
      '御前追问'+v+'最后一回用药，将医官的署名一一比过，并未查到有人冒名换方。';
    courtBeat(c,'追查',text,'御前覆奏',text,q.order?[victim,witness,actor]:[victim]);
    return;
  }
  if(q.order&&npcLifeEligible(actor)){
    const verdict='两簿与原令相合。'+npcLifeName(actor)+'认了涂改禁令、扣住太医的罪，';
    const doubt=v+'究竟死于何症，御批只写了「存疑」。';
    courtBeat(c,'处分',verdict+courtPunish(c,actor,true)+'。'+doubt,null,
      verdict+'奉旨打入冷宫。宫门上添了一道新令，急召医官，先放行，再验牌。'+doubt,[victim,actor]);
    return;
  }
  const text=v+'的案卷封了。'+(q.verified?'能核准的只有请医的时辰。':'问遍当值的人，也没能补齐时辰。')+'死因无从断定，未予定罪。';
  courtBeat(c,'悬案',text,null,text,[victim]);
}
/* 六宫自由暗流。旬首只挑有利害关系的几个人，容许模型选择关系和创作行动。
   把行动交回本地，和后续的玩家插手、查证、结案共用一份 currents 记录。 */
// 伤者仍在世，原案要继续查。单独拦下这一旬的普通会客和夜召，不借用死亡或处分标记。
function courtInPeril(id,s=state){
  return !!id&&courtCurrents(s).some(c=>c.kind==='free'&&c.closed==null&&!c.inquest&&c.hazard?.victim===id);
}
function courtPresent(id){
  const n=state.npcs?.[id];
  return !!n&&npcLifeEligible(id,n)&&rankTitleOf(n.rank)!=='皇后'&&!n.topGrant&&!npcLifeRestricted(n)&&
    !n.secretFormulaEffects?.death&&courtCrisisActive()?.actor!==id;
}
function courtAvailable(id){
  const n=state.npcs?.[id];
  return courtPresent(id)&&!n.lifeArc?.pregnancy&&!(n.lifeArc?.postpartumUntil>state.turn);
}
function courtSide(c,id){return id===c.actor?0:1}
function courtOpponent(c,id){return id===c.actor?c.victim:c.actor}
function courtHandler(c){
  // 新有孕的经手人不再卷入新的争斗，但亲手收过的证物仍能核对、作证或在宫中告诉亲近的人。
  return c.witness&&!c.moves.silence&&courtPresent(c.witness)?c.witness:'';
}
function courtPrior(a,b){
  return courtCurrents().findLast(c=>c.closed!=null&&state.turn-c.closed<=24&&
    [c.actor,c.victim,c.witness].includes(a)&&[c.actor,c.victim,c.witness].includes(b));
}
function recentCourtPromotion(arc){
  if(arc?.rankTurn==null||arc.rankTurn>state.turn||state.turn-arc.rankTurn>=5)return false;
  return arc.rankVerb?arc.rankVerb==='晋':arc.rankTurn!==arc.lastCensure;
}
function courtTension(a,b,previous){
  const x=state.npcs[a],y=state.npcs[b],tie=Math.min(courtTie(a,b),courtTie(b,a));
  const hostile=x.faction&&y.faction&&x.faction!==y.faction;
  const name=npcLifeName;
  const office=y.lifeArc?.office;
  const rising=recentCourtPromotion(y.lifeArc);
  const high=Number(y.favor)>=40&&y.favor-(Number(x.favor)||0)>=15;
  const bold=/好胜|骄矜|果决|多疑|强势|执拗/.test(npcTraits(x).join(''));
  const old=previous?.trail.at(-1)?.title;
  // 没有靠山的人也会找出路。对面确能在所求之事上说得上话，才值得押上自己的名字。
  const aim=x.hidden?.当前目标||state.npcGoalCards?.[a]||'';
  const seeking=tie>=0&&!x.faction&&!x.lifeArc?.office&&rankScoreOf(x.rank)<rankScoreOf(y.rank)&&
    (office||rising||high)&&/靠得住|(?:寻|攀|找|求).{0,5}靠山|站稳脚跟|母家.*风向|攒些体面/.test(aim);
  if(tie>=0&&(Math.max(courtTie(a,b),courtTie(b,a))>=8||x.faction&&x.faction===y.faction))return;
  const reasons=[
    seeking&&name(a)+'还没有靠山，想请'+name(b)+'一道出面',
    tie<0&&(previous?'「'+previous.title+'」以'+old+'收场，':'')+name(a)+'与'+name(b)+'有旧怨',
    office&&name(b)+'手里有'+office+'的差事',
    rising&&name(b)+'刚晋了位',
    hostile&&name(a)+'属'+x.faction+'，'+name(b)+'属'+y.faction,
    x.child&&y.child&&'两宫都要替自己的孩子谋前程',
    high&&name(b)+'近来比'+name(a)+'得宠得多'
  ].filter(Boolean);
  if(!reasons.length||tie>=0&&!seeking&&!hostile&&!bold&&!x.child&&!x.lifeArc?.office)return;
  // 旧案能引火，也给别的两宫留出手的机会。退让后的旧交与已和解的人不能因分高被强配。
  const recent=courtCurrents().slice(-2).filter(x=>state.turn-x.closed<14);
  const fatigue=recent.reduce((v,x)=>v+(x.actor===a?25:x.victim===b?11:0),0);
  const fresh=!!(tie<0&&npcJournalEnabled()&&npcJournalRecent(a).some(step=>step.other===b&&step.tie==='结怨'&&state.turn-step.turn<=4));
  const score=Math.min(40,-tie*1.6)-fatigue+(fresh?16:0)+(hostile?17:0)+(bold?9:0)+(office?12:0)+(rising?10:0)+
    (high?8:0)+(x.child&&y.child?10:0)-(previous?Math.max(0,11-(state.turn-previous.closed))*5:0);
  return {a,b,seeking,reason:reasons.slice(0,2).join('。')+'。',origin:tie<0?previous?.id:undefined,score:score+(seeking?26:0)};
}
function courtEvidence(c,offender){
  // 旧痕留在账中供回看。原件已毁，不再列出针对它的取证、告发或灭证。
  if(c.moves.destroy)return;
  return c.traces.findLast(t=>(!offender||t.by===offender)&&!t.lost);
}
// 递给对手与呈到御前是两种事实。邀联署、私下请托，都只轮到收件人答一次。
function courtWaitingOn(c){
  const opening=c?.trail[0];
  return c&&c.closed==null&&c.step===1&&!c.moves.destroy&&opening?.success&&
    ['试探','私请'].includes(opening.title)?opening.title:'';
}
function courtInvitation(c){return courtWaitingOn(c)==='试探'}
function courtPrivatePlea(c){return courtWaitingOn(c)==='私请'}
function courtHoldReply(c){
  return !!courtWaitingOn(c)&&c.moves.warn===c.victim&&!c.warnUsed;
}
function courtActions(c,id){
  const w=courtAvailable(courtHandler(c)),other=courtOpponent(c,id),side=courtSide(c,id);
  const theirs=courtEvidence(c,other),mine=courtEvidence(c,id);
  const done=move=>c.trail.some(r=>r.by===id&&(r.title===move||move==='争取'&&r.title==='私请'));
  const acts=[];
  if(theirs&&!theirs.checked)acts.push('取证');
  if(theirs&&c.step>=2&&(theirs.checked||c.moves.protect&&c.protectedAt>=theirs.index))acts.push('告发');
  if(mine&&!mine.checked&&!c.moves.protect&&!done('毁证'))acts.push('毁证');
  if(w&&c.ally!==id&&!done('结盟')&&!done('策反'))acts.push(c.ally?'策反':'结盟');
  if(!done('争取'))acts.push('争取');
  if(!c.moves.destroy&&!c.moves.protect&&!done('设局')&&!mine)acts.push('设局');
  if(!done('要挟')&&w&&!c.moves.destroy&&!c.moves.protect&&!mine)acts.push('要挟');
  if((courtPrivatePlea(c)&&id===c.victim&&!courtHoldReply(c))||
    (c.step>=2&&c.edge[side]<=c.edge[1-side]&&!theirs))acts.push('退让');
  if((courtInvitation(c)&&!courtHoldReply(c)&&id===c.victim)||(c.step>=2&&Math.abs(c.edge[0]-c.edge[1])<3&&!c.traces.length))acts.push('议和');
  // 绝路须已有实害与深怨，见过危险的征兆才给一旬施救。没有任何一招能直接宣告生死。
  if(c.step>=2&&mine&&courtTie(id,other)<=-24&&!c.moves.destroy&&!c.moves.protect&&
    (c.edge[side]<c.edge[1-side]||theirs||mine.checked)&&!courtAftermathActive()&&
    (npcFearOf(state.npcs[id],id)>=40||/好胜|执拗|骄矜|多疑|果决/.test(npcTraits(state.npcs[id]).join(''))))
    acts.push('逼险');
  return courtCounselChoices(c,id,acts);
}
function courtResponses(c){
  // 即使当面退回，对方也已经知情，不能接连问两遍等出一个结果。
  const ids=c.step===1&&['试探','私请'].includes(c.trail[0]?.title)?[c.victim]:[c.actor,c.victim];
  return ids.filter(id=>c.last!==id||c.trail.filter(r=>r.by).at(-2)?.by!==id)
    .map(a=>({a,b:courtOpponent(c,a),moves:courtActions(c,a)})).filter(p=>p.moves.length);
}
// 原物已验、当时只缺经手人。后来补到这一份证词才重开原卷，不能重掷，也不能拿别案的证据来抵。
// 仗着旧交劝人出面限于封卷后的两旬内。再往后，只有经手人的顾虑自己消失，原告才可能翻案。
function courtReviewable(c,ask=false){
  const file=c?.held;
  if(!file||c.closed==null||c.reopened||c.inquest||c.proven!==false||c.trail.at(-1).title!=='悬案'||
     c.moves.silence||c.moves.destroy||c.moves.protect||c.moves.testify||c.claim?.index!==file.index||
     state.turn-c.closed>(ask?2:12)||state.turn<c.closed||courtAftermathActive())return;
  const t=c.traces.find(x=>x.index===file.index);
  if(!t?.checked||t.lost||!t.holder||t.holder!==courtHandler(c)||t.by!==c.claim.against||t.target!==c.claim.by||
     !courtAvailable(t.by)||!courtAvailable(t.target))return;
  if(ask){
    if(courtCurrents().at(-1)!==c||!['ally','close'].includes(relTier(t.holder).key))return;
  }else if(!courtTestifies(c,t))return;
  return t;
}
function courtReviewChoices(c){
  const t=courtReviewable(c);
  if(!t)return;
  const reason=npcLifeName(t.holder)+'上次'+c.held.why+'。如今'+courtWitnessChoice(c,t).why+'。';
  return {a:t.target,b:t.by,w:t.holder,moves:['翻案','退让'],reason};
}
function reopenCourtFile(c){
  c.reopened=state.turn;
  delete c.closed;
  c.moves.testify=true;
  c.next='重验'+c.item+'与新补的证词';
  c.due=state.turn+1;
}
function courtReviewOutcome(c,p,d){
  const a=npcLifeName(p.pair.a),w=npcLifeName(c.witness);
  const renew=p.move==='翻案';
  c.reconsidered=state.turn;
  if(renew)reopenCourtFile(c);
  else changeCourtTie(c.actor,c.victim,6);
  const impact=renew?w+'补署了名。御前重开'+c.item+'一案，仍须将证词和当初的原件逐一对过。':
    a+'撤回了对'+c.item+'的指控，旧事不再追究。';
  const motive=p.pair.reason+p.why;
  const lead=courtPublicLeadText(c,p,p.move,a,npcLifeName(p.pair.b),w,false);
  const start=lead||(renew?a+'拿出封存的'+c.item+'，请重审。':'');
  const notice=start+impact;
  const row=courtBeat(c,p.move,motive+'。'+a+p.act+'。'+impact,renew?c.next:null,notice,
    [p.pair.a,p.pair.b,c.witness],{by:p.pair.a,against:p.pair.b,why:motive,act:p.act,impact,
      report:lead?'模型写来由':'据实简述',breakAt:start.length,
      channel:d.channel,source:p.local?'局势':'谋划',fallback:p.local,success:true,tie:courtTie(c.actor,c.victim),
      verdict:renew?'指控重审':'指控未坐实'});
  if(!renew)delete c.held;
  return row;
}

function courtDocket(turn=state.turn||0,draw=Math.random,reserve){
  // 歇下时只借用可能出手的名单。实际过旬仍重验资格、发难时限和物证，才取走应变并掷成算。
  const forecast=turn!==(state.turn||0),list=courtCurrents(),open=list.find(c=>c.closed==null);
  if(turn<2||state.butterflyEnd||state.npcLife?.rivalCase?.stage==='rivalry')return;
  let pairs,cast;
  const review=!open&&!list.some(c=>turn-c.closed<3)&&list.findLast(c=>courtReviewable(c));
  if(review){
    const p=courtReviewChoices(review);
    pairs=[p];cast=[p.a,p.b,p.w];
  }else if(open){
    if(open.kind!=='free'||open.inquest||open.claim||open.hazard||open.due>turn||open.limit<=turn)return;
    cast=[open.actor,open.victim,courtHandler(open)].filter(Boolean);
    pairs=courtResponses(open);
    if(!pairs.length)return;
  }else{
    if(courtAftermathActive()||list.some(c=>turn-c.closed<3))return;
    const pool=Object.keys(state.npcs||{}).filter(courtAvailable);
    // 反击和旧案重审仍归原主。另起争端时，来回交换原被告的两个人也算刚出过面。
    const appearances=new Map();
    for(const old of list.slice(-6)){
      if(turn-old.closed>42)continue;
      for(const id of [old.actor,old.victim])appearances.set(id,(appearances.get(id)||0)+1);
    }
    const fatigue=id=>Math.max(0,(appearances.get(id)||0)-1)*14;
    const options=[];
    for(const a of pool)for(const b of pool){
      if(a===b)continue;
      const old=courtPrior(a,b),p=courtTension(a,b,old);
      if(!p||old&&turn-old.closed<6&&pool.length>3)continue;
      // 只在排期掷一次，读说明、翻账、重发请求均不重新抽人。
      options.push({...p,score:p.score-fatigue(a)-fatigue(b)+Math.floor(draw()*22)});
    }
    // 预写时已给过模型的名单优先，入夜后的些微分差不应该换掉经手人。
    // 只从眼下仍有利害的人选中取，资格、旧怨和可用手段仍由当下决定。
    const held=!reserve?.id&&reserve?.turn===turn?reserve.pairs.filter(p=>!p.w||pool.includes(p.w)):[];
    const reserved=held.flatMap(p=>options.filter(x=>p.a===x.a&&p.b===x.b&&p.seeking===x.seeking)
      .map(x=>({...x,w:p.w})));
    pairs=[];cast=reserved.length?reserve.cast.filter(id=>pool.includes(id)):[];
    for(const p of reserved.length?reserved:options.sort((x,y)=>y.score-x.score)){
      const both=[...new Set([...cast,p.a,p.b])];
      if(both.length>4)continue;
      cast=both;
      let moves=p.seeking?['试探','争取',...(pool.length>2?['结盟']:[])]:['争取','设局',...(pool.length>2?['结盟','要挟']:[])];
      // 新争执也要认前一天的承诺，限于同一对人。听进劝的人可以争取，但不会转眼向她设局。
      if(courtOpeningAdvice(p.a,p.b,turn).some(r=>r.who===p.a&&r.kind==='劝和'&&r.level===2))
        moves=moves.filter(m=>m!=='设局'&&m!=='要挟');
      pairs.push({...p,moves});
      if(pairs.length>=4)break;
    }
    if(!pairs.length)return;
    const handler=courtConfidant(pairs[0].b,pairs[0].a);
    if(handler&&!cast.includes(handler)&&cast.length<4)cast.push(handler);
    if(cast.length<3&&pool.length>2)cast.push(pool.find(id=>!cast.includes(id)));
    for(const p of pairs){
      if(p.w)continue;
      const affinity=id=>courtTie(id,p.b)+courtTie(id,p.a)+Math.min(18,(relValueOf(id)||0)/3);
      p.w=cast.filter(id=>id!==p.a&&id!==p.b).sort((x,y)=>affinity(y)-affinity(x))[0];
    }
  }
  for(const p of pairs)p.preference=Object.fromEntries(p.moves.map(m=>[m,Math.floor(draw()*22)]));
  const active=open||review;
  const d={turn,id:active?.id,review:!!review,revision:active?.trail.length,cast,pairs,roll:forecast?null:Math.floor(Math.random()*100)};
  const reply=open?.reply;
  if(reply&&!forecast){
    delete open.reply;
    if(reply.turn===turn&&reply.revision===d.revision){
      d.channel='应变';
      d.proposal=reply.proposal;
      d.reason=reply.reason;
    }
  }
  return d;
}
// 生母和抚养人沿用子女名册。旧档里的心愿、传闻不能让任何人多出一个养子。
function courtChildren(id){
  return (state.heirs||[]).filter(h=>h?.name&&!h.dead&&h.alive!==false&&(h.mother===id||h.raisedBy===id)&&!npcStoryExit(state,h.name));
}
function courtKinMismatch(text,who,cast){
  if(!text)return false;
  // 名字写在物件上也要对年龄。可以有人为襁褓里的皇子写信，不能拿他的「亲笔」当原件。
  if(/亲笔|手书|亲书|签押|亲署|亲签|上奏|手谕|出嫁|成婚|迎娶|婚事|婚约|出仕|任官|官职|官位|官资格/.test(text)){
    const kids=cast.flatMap(courtChildren);
    const adultAct=/^(?:的|在|幼时|从前|御前|当年|入宫时|曾|已|当众){0,4}(?:亲笔|手书|亲书|签押|亲署|亲签|上奏|手谕|出嫁|成婚|迎娶|婚事|婚约|出仕|任官|(?:谋|求|争|取|讨).{0,6}(?:官职|官位|官资格))/;
    for(const child of kids){
      if(heirAgeOf(child)>=5)continue;
      const names=[child.name];
      if(child.gender&&!kids.some(h=>h.gender===child.gender&&heirAgeOf(h)>=5))names.push(child.gender);
      if(names.some(n=>text.split(n).slice(1).some(tail=>adultAct.test(tail))))return true;
    }
  }
  if(!/孩子|儿子|女儿|亲子|皇嗣|皇子|皇女|子女|幼子|幼女|养在名下|养子|养女|义子|义女|养母/.test(text))return false;
  // 求一个将来的机会可以商量，不能把生母或旁人写成现任养母。
  if(/(?:保住|保全|维持|丢了|失去).{0,14}养母(?:的)?(?:身份|名分|之位|地位)/.test(text)){
    const listed=cast.flatMap(courtChildren),named=listed.filter(h=>text.includes(h.name));
    if(!(named.length?named:listed).some(h=>h.raisedBy&&h.raisedBy!==h.mother&&cast.includes(h.raisedBy)))return true;
  }
  const foster=/养在名下|(?:^|[^抚教培赡])养[子女](?!女)|义子|义女/.test(text);
  const childName=foster?/(?:养|义)[子女]|养在名下/:/孩子|儿子|女儿|亲子|皇嗣|皇子|皇女|子女|幼子|幼女/;
  const allowed=id=>{
    const kids=courtChildren(id);
    return foster?kids.some(h=>h.raisedBy===id&&h.mother!==id):kids.length||state.npcs[id]?.child&&!(state.heirs||[]).some(h=>h?.mother===id);
  };
  if(foster&&!cast.some(allowed))return true;
  if(/(?:自己|本人|膝下|亲生|名下|所生)(?:的|养的|抚养的|唯一的|那|那个|唯一)?(?:孩子|儿子|女儿|养子|养女|皇嗣|皇子|皇女|子女|幼子|幼女)/.test(text)&&!allowed(who))return true;
  return cast.some(id=>!allowed(id)&&[id,npcLifeName(id)].some(name=>{
    const phrase=text.split(name+'的')[1];
    return phrase&&childName.test(phrase.slice(0,2));
  }));
}
function courtBirthFamily(id){
  return state.npcs[id]?.profile?.biography?.find?.(e=>/^出身/.test(e?.text))?.text.split(/[，。；]/)[0].slice(0,14)||'';
}
// 仅给谋划的一小段材料。秘密取题眼，不交出未获知的整段原文或玩家的存档。
function courtPortrait(id,opening=false,journal=false){
  const n=state.npcs[id],a=n.lifeArc||{};
  const secrets=(state.secrets||[]).filter(s=>s?.who===id&&!s.used&&typeof s.text==='string');
  const sensitive=!journal&&secrets[0]?.text.match(/生辰帖|旧档|母家|母族|宫外|回礼|夜祭|旧人|母亲|亡母|选秀|出身|旧识|私信|御赐|医案|太医|皇后|兄长|避宠|生母|家书|先帝|潜邸|外放/)?.[0];
  const faction=(state.factions||[]).find(f=>!f.defunct&&f.name===n.faction);
  const aim=a.next&&a.goal||n.hidden?.当前目标||state.npcGoalCards?.[id]||faction?.goal||'';
  const child=courtChildren(id)[0];
  const cares=[aim,n.arc,faction?.goal].filter(Boolean).map(x=>String(x).replace(/^眼下的心思[：:]/,'').split(/主控|下一步/)[0].slice(0,24))
    .filter(x=>x&&!courtKinMismatch(x,id,[id])&&!/赚银|攒些银钱|攒钱|多存银|份例|小宫人|给本宫/.test(x));
  // 合写只提示她在意的事，隐情原话和缘故留在把柄账中。滤去重复的泛泛心愿，免得整宫一起称病。
  const topics=journal&&secrets.map(s=>s.text.replaceAll(id,'').match(/生辰帖|卷宗|病档|脉案|太医|先皇后|宫外|回礼|御赐|生母|亡母|私信|外放|兄长|旧档|选秀|太妃|另一派|尚宫局|母家|表兄|先帝|潜邸|来信|旧识|家书|家世/)?.[0])
    .filter(Boolean);
  const concern=journal?[...new Set(topics)].slice(0,2).join('、'):sensitive;
  const goal=journal?cares.find(t=>!/熬出资历|暗中较劲|称病避着|不被人踩|争一争圣心/.test(t))?.split('，')[0]:[...new Set(cares)].slice(0,2).join('、');
  const last=a.facts?.at(-1);
  const family=courtBirthFamily(id);
  const skill=!opening&&Object.entries(n.skills||{}).filter(x=>Number(x[1])>=40).sort((a,b)=>b[1]-a[1])[0]?.[0];
  return [npcLifeName(id),!journal&&courtLabel(n.rank,id),npcTraits(n).slice(0,3).join('、'),n.faction,a.office,
    journal?family.replace(/出身$/,''):family,!journal&&skill&&'善'+skill,
    '宠'+(Number(n.favor)||0)+' 忌'+npcFearOf(n,id),child?(child.mother===id?(opening?'生':'护'):'抚养')+(child.gender||'孩子')+child.name+(child.age>=0?'('+child.age+'岁)':''):n.child?'有子女':'',n.courtOfficeBar?'被撤差':'',
    concern?(journal?'牵挂 ':'忌被问')+concern:'',goal,
    !journal&&last&&!a.fixed?String(last).slice(0,28):''].filter(Boolean).join(' ');
}
function courtPlanShape(ongoing){
  const keys=['pair',...ongoing?[]:['stake','item'],'news','move','why','act','seen','sign','next'];
  return Object.fromEntries(keys.map(k=>[k,'']));
}
function courtPlanPrompt(d,afterMove,solo=false,journal=false){
  if(!d||d.turn!==state.turn+Number(journal))return '';
  const c=afterMove||d.id&&courtCurrents().find(x=>x.id===d.id);
  const prior=new Set(d.pairs.map(p=>p.origin).filter(Boolean));
  const history=courtCurrents().filter(x=>prior.has(x.id)).slice(-2).map(x=>[
    x.title,x.trail.at(-1).title,
    x.guilty?npcLifeName(x.guilty)+'受处分':x.leader?npcLifeName(x.leader)+'占先':'',
    x.moves?.protect?'有人留底':x.moves?.destroy?'原件已毁':'',
    x.trail.at(-1).notice?.slice(-46)].filter(Boolean));
  const context=c?{
    递话:journal?undefined:[c.actor,c.victim,c.witness].filter(Boolean).map(id=>courtCounselMemory(id,c)).filter(Boolean).join('。')||undefined,
    争的是:c.stake,物件:c.item,现状:c.moves.destroy?'原件已毁，只能凭人情和呈词争取':c.moves.protect?'原件与'+courtProofCopy(c)+'已封存':undefined,经手人:npcLifeName(courtHandler(c))||'不出面',支持:c.ally?npcLifeName(c.ally)+(c.spokenSupport?'（只肯说话，尚未担保）':'（已签字作保）'):'未站队',
    邀约:courtHoldReply(c)?(courtInvitation(c)?'收件人得了警信，暂缓联署，要另找出路':'收件人得了警信，不肯让出面陈的机会'):
      courtInvitation(c)?'可议和联名，也可以反悔':courtPrivatePlea(c)?'尚未呈到御前。收件人可退让，成全对方先面陈，也可用所知另行争取':undefined,
    先陈情:c.firstSpeaker&&npcLifeName(c.firstSpeaker),形势:[c.actor,c.victim].map((id,i)=>npcLifeName(id)+'声势'+c.edge[i]),
    已发生:c.trail.slice(-3).map(r=>r.by?[npcLifeName(r.by),r.title,r.act,r.impact]:r.fact.slice(-80)),
    留痕:c.traces.slice(-2).map(t=>[npcLifeName(t.by),t.move,t.lost||c.moves.destroy?'已毁':t.checked?'已核':'未核',t.sign]),
    上次打算未必能成:c.trail.findLast(r=>r.intent)?.intent,余下步数:d.review?1:c.limit-d.turn-Number(!!afterMove)
  }:{旧怨来由:history.length?history:undefined,避开旧题和开手:courtCurrents().slice(-4).map(x=>[x.title,x.trail[0].title,
      x.traces?.at(-1)?.act?.slice(0,24),x.trail.at(-1).title].filter(Boolean))};
  // 小模型容易只读第一项。同一轮用已存的偏好排顺序，不再掷点，也不中途改动合法选项。
  const ordered=d.pairs.map(p=>p.moves.slice().sort((a,b)=>(p.preference?.[b]||0)-(p.preference?.[a]||0)));
  const rows=d.pairs.map((p,i)=>{
    const witness=p.w||(c&&courtHandler(c)),crime=c&&courtEvidence(c,p.b);
    const source=crime&&p.moves.includes('告发')?'，只可告对方'+crime.move:'';
    const acts=ordered[i].map(m=>witness&&['结盟','策反','要挟'].includes(m)?m+'找'+npcLifeName(witness):m);
    if(journal)return (i+1)+'. '+npcLifeName(p.a)+'对'+npcLifeName(p.b)+(witness?'，经手人'+npcLifeName(witness):'')+
      (p.reason?'（'+p.reason.split('。')[0]+'）':'')+source+' 可选 '+ordered[i].join('、');
    return (i+1)+'. '+npcLifeName(p.a)+'对'+npcLifeName(p.b)+(witness?'，经手人'+npcLifeName(witness):'')+
      (p.reason?'（'+p.reason+'）':'')+source+'　可用 ['+acts.join('、')+']';
  });
  const moves=[...new Set(ordered.flat())];
  const actions=moves.map(m=>m+'＝'+(m==='议和'&&courtInvitation(c)?'受邀者亲自署名，答应两宫同呈':
    m==='退让'&&courtPrivatePlea(c)?'亲自交还东西，让对方先面陈':
    m==='争取'&&!c?'亲递御前或向对方交底求助，写清要她做什么':COURT_MOVE_RULES[m])).join('，');
  // 起意先争事，再挑人和手段，最后落到物件。不给默认行号，也不让最显眼的才艺代替人物处境。
  // 短笺给完整外壳，混写时只补一个字段，不能盖掉原本的剧情请求。
  const bond=moves.includes('结盟')||moves.includes('策反');
  // 先选涉事的人、写明面上的争执，再谋划暗招，减少把尚未查出的做法写进旬报的情况。
  const shape=JSON.stringify(courtPlanShape(!!c));
  if(journal)return '\n【六宫谋划】另拟一招，尚未发生，不写进任何人的经过。'+
    (c||history.length||context.避开旧题和开手?.length?'\n已定前情 '+JSON.stringify(context):'')+'\n'+rows.join('\n')+
    '\n先写courtPlan。pair选一行，填行号。该行第一人出招，第二人是对手。courtPlan各栏只能写这一行的妃嫔，不许从别行借人。move只填同行一个二字招名。'+
    (c?'续上文，沿用原物。':'从本人的差事、亲历或所求找新利害和手段，同样的过程不能换名再演。stake填带“谁”或“能否”的问句。item填关键实物名，2至10字。')+
    'why说明她为何着急。act开头照抄本行第一位出手人全称，写她这就对谁做什么，写全人名，不能写成败。'+actions+
    '。seen写物件变化，sign是原物上能复验的痕迹，next写失手怎么办。各限20字。'+
    'news只报公开分歧。两句白话，写全双方称谓和物件名，第一人想凭它办什么，第二人有何顾虑。此时尚未出手。'+(bond?COURT_NEWS_BOND:'');
  return (solo?'':'\n')+COURT_PLAN_RULES+(journal?'':'\n'+d.cast.map(id=>courtPortrait(id,!c)).join('\n'))+
    '\n前情 '+JSON.stringify(context)+'\n选一行，左方出手，右方承受。方括号里任选一招\n'+rows.join('\n')+
    '\n'+(solo?'只填一个JSON对象 {"narrative":"","statePatch":{"courtPlan":'+shape+'}}':
      '仅向原回包的 statePatch 增加 courtPlan 对象 '+shape+'。绝不能透露给主控或写入旁白、对白、人物近况和其余字段。')+
    '\n'+(c?'只续原事和物件。':
      '凭本人差事、亲历或旧怨另选手段，不能只换称谓和物件。stake用一句带“谁”或“能否”的问句，写明哪件差事、谁的家人或前程受影响，限22字。item填相关实物短名，2至10字。')+
    'pair填行号。'+COURT_NEWS_RULES+
    '\n【只交游戏】move只填二字招名。why写左方最怕失去什么。act写左方已对谁做了什么，动词开头。'+actions+
    '。seen只写旁人能看见的物件变化。sign是可复验的细节，next是失手后怎么办。各一句短话。'+
    (bond?'\n'+COURT_NEWS_BOND:'')+
    (afterMove?'\n这招是对刚才插手的回应，留到下一旬才可能发生。眼前场景只演主控这一步，绝不可提前说出反应。':'');
}

// 模型只能提出意图。检验称谓、时点、手段与信息边界，拒收拖延、判罚、虚构官职、复读。
function courtPlanLine(value,max=56){
  if(typeof value!=='string'||value.length>max+6)return '';
  if(/[{}<>\[\]\x00-\x1f#]|(^|\W)(system|assistant|instruction|prompt|statePatch)\b/i.test(value))return '';
  const t=filterText(value).trim().replace(/[。！；，.]+$/,'');
  if(t.length>max||!/[一-龥]/.test(t))return '';
  return t;
}
const COURT_PLAN_FORBIDDEN=/[%％]|重合度|匹配度|相似度|鉴定系数|时间戳|毫米|厘米|纳米|像素|显影|概率|百分之|DNA|指纹库|摄像|调监控|监控|数据库|电子版|二维码|软件|打印机|你|玩家|主角|主控|本宫|妾身|系统|模型|指令|选项|本档|回合|下旬|剧情|暂缓|待续|观望|按兵不动|静观|原地等|时机未到|暂无进展|留待|改日再|先等等|无事发生|无事可做|岁月静好|罚俸|降级|晋位|封为|诏封|下诏|旨意已|奉旨|御批|圣旨|下旨|册立|收养|过继|有孕|怀孕|产子|诞下|小产|身亡|已死|死了|毙命|身故|猝死|薨|暴毙|赐死|杀死|毒死|打入|冷宫|幽禁|获罪|认罪|定罪|处死|处斩|判处|杖责|撤职|贬为|落马|失势|处罚|被罚|得逞|计成|大获全胜|[+\-−升降增减]\s*\d/;
const COURT_PLAN_PRIVATE=/私下|私藏|私会|私自|私许|背地|秘密|密会|悄悄|悄然|背着|暗令|暗自|暗中|暗藏|密谋|诬|陷害|设局|收买|威胁|串通|伪造|仿冒|偷换|下毒|授意|凶手|主使|意图|企图|为了|借此|用意|怀疑|疑似|原来是|真相|罪证|坐实|实锤|查实|定案|真凶|认了|指认|逼迫/;
const COURT_PASSIVE=/^(?:准备|打算|愿意|考虑|希望|试图|计划|想要|会|想|拟|决定|欲|将要|待|等待|听说|可能|或许|继续观察|看看|留意|提议观察)|尚未|若能|以后再|打听消息|静候|徐徐图之|不动声色地观察|没有行动|不采取|无可奉告|再作打算|等候时机|以观后效|伺机而动|按下不表/;
function courtForeignName(text,cast){
  // 皇子皇女在存档里也有人物条目。母亲或抚养人可为他们的前程谋划，不把孩子放进出手名单。
  const allowed=new Set(cast.flatMap(id=>[id,npcLifeName(id),state.npcs[id]?.realName,
    ...courtChildren(id).map(h=>h.name)]));
  const me=state.protagonist?.name;
  if(me&&me.length>=2&&text.includes(me))return true;
  for(const [id,n] of Object.entries(state.npcs||{})){
    if(!n||allowed.has(id))continue;
    if([id,n.realName,n.name].some(s=>s&&s.length>1&&!allowed.has(s)&&text.includes(s)))return true;
  }
  // 未在册的妃嫔不能作为新角色出现。
  let remain=text;
  for(const nm of allowed)if(nm)remain=remain.replaceAll(nm,'');
  return /[赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦许何吕施张孔曹严华金魏陶姜谢邹苏潘范彭董袁柳贺罗宋顾萧林胡徐高梁叶沈陆兰楚杜温唐贾马程薛孟崔裴方江洛安刘黄郭邓傅曾戚阮梅乔段钟邢岑翟桑][一-龥]?(?:贵妃|贵人|嫔|妃|才人|答应|常在|美人|昭仪|皇后|更衣|选侍|宝林|采女)/.test(remain);
}
function courtPlanSame(text,prior){
  const a=timelineTextKey(text),b=timelineTextKey(prior);
  if(!a||!b)return false;
  if(a.includes(b)||b.includes(a))return true;
  const grams=s=>new Set(Array.from({length:s.length-1},(_,i)=>s.slice(i,i+2)));
  const x=grams(a),y=grams(b);
  return [...x].filter(k=>y.has(k)).length>=Math.min(x.size,y.size)*0.78;
}
// 动作名只是提案，落在字面上的行动也须相符。尤其不能让一句“设局”把走访变成罪状。
const COURT_METHODS={
  试探:/联名|署名|同署|同呈|合呈|一同呈|附名|具名|押名|签押|画押|落名|联署|共同上书/,
  争取:/请|求|呈|奏|递|举|争|劝|荐|附笺|留书|投帖|进言|上书|谏|联名|约见|邀|游说|贿|面陈|面圣|献|说服|保举|保荐|陈情|鸣冤|告状|送|进谒|登门|投书|落款|署名|辩|拜访|申诉|提名/,
  翻案:/重审|重验|重查|请复查|复核|翻案|重开|补署|复议|补证|再查|再验|再审/,
  设局:/伪|冒(?:签|名|领|写|用|认|充|作)|仿|改(?:写|成|动|造|为|了|作|换)|添(?:写|改|上|入|了|注|进|列|绘|画|一[笔行枝条字枚])|窜改|篡|涂|嫁祸|栽|假(?:借|冒|托|造|印|作|帖|账|章|签|称|传|扮|意|名|证|条)|作假|造假|诬|调包|掉包|偷换|移花接木|诱骗|引诱|捏造|虚(?:填|报|构|列|数)|撕下|塞(?:进|入|在|给)|夹(?:入|带|进|藏)|陷害|诡称|瞒报|暗换|替换|调换|换(?:掉|下|上)|暗藏|藏(?:进|入|于|在|至)|诓|骗|动手脚|挪到|移到|诬陷|将.+换(?:为|作|成)/,
  要挟:/要挟|挟制|逼|胁|利诱|威吓|恐吓|否则|迫使|相迫|强令|勒令|强索|强求|不然|如不|若不|不肯.{0,8}就|为质/,
  逼险:/逼|迫|扣|驱|禁|堵|令|拦|诱|断|阻|强留|推|绊|陷|拖|拒|截|挟|抽走|撤去|骗/,
  取证:/翻看|比照|核|验|查|搜|取|比|对|摹|拓|存|录|盘问|访|调|问讯|印下|誊|抄|翻检|照看|细看|寻|搜集/,
  毁证:/毁|焚|烧|涂|抹|擦|刮|撕|偷|取回|收回|盖住|遮|换|抽|剪|销|藏|沉|消|夺|剔|洗|扣|浸|扯|抢|摔|埋|截|掩|抛/,
  结盟:/联|求|许|请|邀|托|劝|拉|议|结|送|赠|共|同|与|盟|笼|约|换|拜|许诺|献|保举|说服|贿|协|示好/,
  策反:/反|改|换|劝|请|撤|许|收买|拉|离间|笼|诺|动摇|说服|辞|弃|退|给|许诺|贿/,
  告发:/呈|报|奏|告|诉|指|揭|参|弹|请查|状|递|面圣|御前|揭发|上书/,
  退让:/退|撤|弃|让|辞|交还|认输|退出|放手|收回|请辞|还给|撤下|谢绝|交出/,
  议和:/和|同呈|同署|联名|签押|联署|署名|调停|撤|交还|平分|共|两宫|约定|相让|各分|议定|息争|罢手|停手/
};
function checkCourtPlan(raw,d,c){
  const fail=reject=>({reject});
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return fail('没有交来行动');
  const match=(id,word)=>typeof word==='string'&&!!word.trim()&&
    [id,npcLifeName(id),state.npcs[id]?.realName].includes(word.trim());
  const pair=d.pairs.find((p,i)=>raw.pair!=null?
    String(p.line??i+1)===String(raw.pair)&&(!raw.who||match(p.a,raw.who))&&(!raw.target||match(p.b,raw.target)):
    match(p.a,raw.who)&&match(p.b,raw.target));
  if(!pair)return fail('当事人不合');
  // 小模型偶尔把动作扩成一句话。只认唯一、明确的动作名，正文仍须另行通过实作检查。
  const method=courtPlanLine(raw.move,40);
  const named=method.match(/^(.+?)(?:对|向|与|针对)(.+?)(?:可|发起|采取|进行|试探|争取|结盟|策反|设局|要挟|取证|毁证|告发|翻案|议和|退让|逼险)/);
  if(named&&(!match(pair.a,named[1])||!match(pair.b,named[2])))return fail('当事人不合');
  const labels=Object.keys(COURT_METHODS).filter(m=>method.includes(m));
  let move=labels.length===1&&!COURT_PLAN_FORBIDDEN.test(method)&&!COURT_PASSIVE.test(method)?labels[0]:'';
  if(!pair.moves.includes(move))return fail('时机或手段不合');
  if(['winner','success','dead','punish','statePatch','outcome','proof','rank','death','penalty','effect','result'].some(k=>raw[k]!=null&&raw[k]!==''))return fail('越权裁定');
  const subject=c?'':courtPlanLine(raw.stake,48);
  // 去掉题名后附的解释和物名后的注释，不截断句意，不把私下动机一起公示。
  const front=subject.split(/[，,；;](?:牵涉|涉及|背后|意在|关系到|关乎|攸关|其中|此举|(?:是否|会否|能否).{0,9}(?:暴露|发现|查出|揭穿|识破|连累))/)[0];
  let stake=c?.stake||courtPlanLine(front,32).replace(/[？?]$/,'').replace(/谁能否/g,'谁能').replace(/^谁的([^，。]{1,12})能否/,'谁的$1能');
  // 公开题名只留争议的对象。模型偶尔将谜底附在题眼后面，不能把私谋当公报标题。
  if(!c&&/^(?:母家|娘家|入宫)?(?:出身|来历|家世|身世|门第)(?:的)?秘密$/.test(stake))
    stake='是否需要重查'+stake.replace(/的?秘密$/,'');
  if(!c)for(const id of [pair.a,pair.b]){
    // 只保留「是否公开出身」这项争议，不把附带的家世细节写成已经查实。
    const who=npcLifeName(id);
    if(stake.startsWith(who+'能否保住')&&/^(?:能否保住)(?:母家|娘家|家世|身世|出身|门第)[^，。]{0,5}?(?:秘密|隐秘|不被查出)(?:，|$)/.test(stake.slice(who.length))&&
      /出身|家世|身世|来历|门第/.test(pair.reason||''))stake=who+'的出身能否保密';
  }
  if(!c&&COURT_PLAN_PRIVATE.test(stake)){
    const topic=stake.split(/[，、。]|暗藏|暗中|疑似|原来是|背后|为了|借此|意图|企图|实为|被人|遭人/)[0];
    if(topic!==stake&&topic.length>=4&&!COURT_PLAN_PRIVATE.test(topic))stake=topic;
  }
  const rawName=c?'':courtPlanLine(raw.item,36).replace(/[（(][^（）()]{1,24}[）)]$/,'');
  // 「一卷未封的《某某花谱》」取书名。留着左书名号会让旬报、留证例句和手写简称对不上。
  const titled=rawName.match(/^(?:一[本卷份册封幅张纸部](?:[^《「]{1,6}的)?)?(?:《([^《》]+)》|「([^「」]+)」)$/);
  const name=titled?titled[1]||titled[2]:rawName.replace(/[《》「」]/g,'');
  let item=c?.item||courtPlanLine(name,12);
  // 简称本就指向本档的一处宫室时，补成能在旬报里一眼认出的公开物名。
  const generic=/^(?:账册|账本|银钱|旧账|名册|簿册|册子|收据|花名册|印章|令牌)$/;
  if(!c&&generic.test(item)){
    const home=[pair.a,pair.b].map(id=>String(state.npcs[id].faction||'').replace(/一系$/,'')).find(n=>n&&stake.includes(n));
    if(home)item=home+item;
  }
  const cast=[pair.a,pair.b,c?.witness||pair.w].filter(Boolean);
  const phrasing=(str,cap)=>{
    let line=courtPlanLine(str,cap).replaceAll('被边缘化','被排挤').replaceAll('边缘化','排挤').replaceAll('核心议程','要事');
    for(const id of cast)if(npcLifeName(id)!==id)line=line.replaceAll(id,npcLifeName(id));
    return line;
  };
  let why=phrasing(raw.why,56).replace(/^他(?=[为恐知怕想欲有要担忌])/,'她');
  // 只在交给规则时统一称呼，免得「请她共署」被当成闲话，或「已经会签」提前当成答复。
  let act=phrasing(raw.act,84).replace(/共署名?|合署名?|会签/g,'联名').replace(/联名联名/g,'联名');
  for(const subject of [pair.a,npcLifeName(pair.a),'她','我'])if(act.startsWith(subject))act=act.slice(subject.length);
  // 回包有时在完整请求后紧接着替收件人答复。只留下前面可独立核验的请求。
  if(npcJournalEnabled()&&['争取','试探','结盟','策反','要挟'].includes(move)){
    const others=[...cast.slice(1).map(id=>npcLifeName(id)),'对方','经手人','她'];
    for(const cut of act.matchAll(/[，,。；;]/g)){
      const head=act.slice(0,cut.index),reply=act.slice(cut.index+1).trimStart();
      const name=others.find(n=>reply.startsWith(n));
      if(!name||!/请|求|邀|托|劝|逼/.test(head))continue;
      if(/^(?:犹豫(?:了片刻|后)?|当即|当场|已(?:经)?|终于|一口|随即|只得|便|却|听罢|听后|欣然){0,3}(?:答应|应允|应下|允诺|同意|回绝|拒绝|婉拒|签了|签下|当众签字|愿意|点头|摇头|拒签|不肯)/.test(reply.slice(name.length))){
        act=head;break;
      }
    }
  }
  // 引用册中确已发生的晋位可以成为动机，未发生的册命仍不可写。
  let motive=why.replace(/(?:若|倘|恐|怕|担心|唯恐|一旦|若是|害怕)(?:会|自己|从此|因此)?失势/g,'担心处境不保');
  for(const id of cast)if(recentCourtPromotion(state.npcs[id].lifeArc)){
    const title=npcLifeName(id);
    if(!c){
      for(const when of ['后','之初','以来','那日','之后'])stake=stake.replaceAll(title+'晋位'+when,title+'新晋'+when);
      stake=stake.replaceAll(title+'新晋位分',title+'新晋').replaceAll(title+'新晋位份',title+'新晋');
    }
    for(const word of ['刚刚晋位','刚晋位','新晋位','才晋位','晋位'])motive=motive.replaceAll(title+word,title+'位次已高');
  }
  // 有些回包会把“怕失势”写成既成处分。动机不能制造前史；回到在册处境，不改手段。
  // 「母家某氏」要与当事人相符。说起对方的母家可以，不能将对方的家世当作她自己的牵挂。
  const family=courtBirthFamily(pair.a),otherFamily=courtBirthFamily(pair.b).slice(2);
  const wrongFamily=otherFamily.endsWith('氏')&&family.endsWith('氏')&&!family.endsWith(otherFamily.slice(-2))&&
    motive.includes('母家'+otherFamily)&&![npcLifeName(pair.b),'对方','对手'].some(n=>motive.includes(n+'母家')||motive.includes(n+'的母家'));
  // 名册写明父亲在任时，不能把他的官位安给母亲。「母家」仍可指娘家。
  const wrongParent=npcJournalEnabled()&&/^出身父任/.test(family)&&/(?:母亲|生母)(?:的)?(?:官职|官位|官阶|仕途)/.test(motive);
  // 对方的处境可能是诱因，但她自己的愿望不能直接安到出手人的名下。
  const otherAim=npcJournalEnabled()&&!motive.includes(npcLifeName(pair.a))&&cast.slice(1).some(id=>{
    const n=npcLifeName(id);
    return motive.startsWith(n)&&/^(?:急于|只想|想要|需要?|必须|盼着|一心|打算|想借|想保|非得)/.test(motive.slice(n.length));
  });
  const grounded=!!motive&&(wrongFamily||wrongParent||otherAim||COURT_PLAN_FORBIDDEN.test(motive)||NPC_LIFE_OFFSTAGE.test(motive)||courtForeignName(motive,cast));
  if(grounded){
    const t=c&&courtEvidence(c,pair.b);
    why=c?(t?npcLifeName(pair.b)+'已留下'+t.move+'的破绽':'两宫仍在争「'+c.stake+'」'):pair.reason;
  }
  if(wrongFamily&&!c){
    const goal=courtPlanLine(state.npcs[pair.a].hidden?.当前目标,28);
    if(goal.length>=4&&!COURT_PLAN_FORBIDDEN.test(goal)&&!NPC_LIFE_OFFSTAGE.test(goal)&&!courtForeignName(goal,cast))why=goal;
  }
  const text=[stake,item,act].join('。');
  if(courtKinMismatch([stake,item,act,why].join('。'),pair.a,cast))return fail('子女名册不符');
  if(!c&&(stake.length<4||item.length<2||generic.test(item)||/[、，。？！,!\s]/.test(item)||/^(?:实物|物件|物品|证据|证物|信物|书信|文书|凭据|实物名|东西|无名|不详|某物|物证)$/.test(item)||
      /份例|例银|小宫女|小宫人|茶点|糕点|点心|一匹布|送礼|献礼|口角|赏银|针线|花样|琐事|小事|宠位继承|宠幸权|争宠权|宠幸话语权|棋谱权限|晋升之权|^(?:两宫|宫中|后宫|六宫)?(?:地位|声望|争宠|宠爱|话语权|风头|影响力)(?:之争|归属|归属权)?$/.test(stake)))return fail('缺实际利害或物件');
  // 把“争宠”改成问句，或给“影响力”冠上宫名，仍没有人赌上具体的利害。
  if(!c&&/(?:棋局|一系|宫中|后宫|六宫|棋艺|才艺|画艺)(?:的)?(?:影响力|话语权)$|^(?:两宫|宫中|后宫|六宫|嫔妃)?谁(?:能|将|会|更|能更|将更|最|更能|会更)?(?:争宠|得宠|得势|受宠|胜出|占上风|得(?:到)?(?:皇上|皇帝|圣上)(?:的)?(?:宠爱|宠幸|青睐))$/.test(stake))return fail('缺实际利害或物件');
  if(npcJournalEnabled()&&!c&&/(?:权力|地位|势力|权位|威信|声望|权威|名望|影响力|话语权)(?:将(?:被)?|会被|受到|被|面临)?(?:削弱|动摇|威胁|影响|增强|提升|下降|上升|受损|变化)?$|御前御赐|权力平衡|朝堂会议/.test(stake))return fail('没有写明利害');
  if(npcJournalEnabled()&&/御前御赐|左方|右方|左侧|右侧|甲方|乙方|上朝开会|退位|登基/.test(text))return fail('称谓或身份不合');
  if(COURT_PLAN_FORBIDDEN.test(text)||NPC_LIFE_OFFSTAGE.test(text))return fail('越权或观望');
  // 即便只采用模型给的题目，题目本身也不能暗含一个已经生效的答复或裁断。
  if(!c&&(COURT_NEWS_PREMATURE.test(stake+item)||COURT_NEWS_EDICT.test(stake+item)))return fail('争端中已有裁定');
  // 题名、物件名会被直接引用，不能把还没查出的真伪藏在名称前面。
  if(!c&&npcJournalEnabled()&&/伪作|伪造|伪刻|伪证|伪署|伪印|冒签|仿冒|栽赃|赝品|假证|假冒|调包|篡改|藏毒/.test(stake+item))
    return fail('名目中已有未查实的断言');
  if(courtForeignName(text,cast))return fail('牵入了局外人');
  if(!c&&(COURT_PLAN_PRIVATE.test(stake+item)||/意在|实为|暗令|企图|意欲|欲借|想借|想要|伺机|假称|冒领|窃取|串谋|欲夺/.test(stake+item)||courtCurrents().slice(-6).some(x=>x.item===item||x.stake===stake||item.length>=6&&x.item?.length>=6&&courtPlanSame(item,x.item))))
    return fail('泄露内情或重开旧题');
  if(c?.trail.some(r=>r.act&&courtPlanSame(act,r.act)))return fail('重复上回');
  if(c?.firstSpeaker&&move==='争取'&&/抢先|先行|先见|第一个|捷足先登|先递/.test(act))return fail('面陈已有先后');
  // 只保留通过检查的公开争端。若出招为空，具体手段、罪证、成败一概不用。
  const noMove=reject=>({reject,subject:!c?{pair,stake,item}:undefined});
  const physical=/[夹取拿藏封换扣拒撕寄发交截留陈弃邀赴抢塞夺迫押签让改送移传逼遣搬翻求托撤抹拆写召授放买请烧递借令毁联携派劝缝贴造抄搜查投割允索叫剪调涂带指围拦挡绑命许告呈还收退誊验劫赂承锁置保挟挪伪栽转替抬篡挑拓打找划献订破谎临仿骗添冒缚跪揭焚奏举威对核分撰换]/;
  if(why.length<4||act.length<6||!physical.test(act)||COURT_PASSIVE.test(act)||
    /只(?:是|在|去)?(?:观察|打听|问|看|听|试探)|^(?:打听|揣摩|询问是否|试探是否|等她|等他|旁观|观察|静听|守候|探听)|等待|伺机|未曾|并未|尚无|仍在等|没有(?:真的|把|将|递|呈|送|交|出手|动手|落笔|落款|发出|付诸)|只说要|嘴上说|又(?:缩回手|缩手|收了回去|收了起来|收回成命)|终究没|始终没|临时作罢|等到|或可|拟将|不敢|不便|暂不|按下|且慢|慢慢来|暂且|观其|再等等|静待|择机|先不|假如|若是|有意|正考虑|盘算着|再决定|看情况|再说|留心|暂无|一动不动/.test(act))
    return noMove('没有实作');
  if(!COURT_METHODS[move].test(act))return noMove('手段与所为不合');
  if(courtRepeatsMove(c,pair,move,act,item))return noMove('别宫近期用过这套手段');
  // 递给经手人查验也常写成“塞给”。单是交接，不能让对手背上被栽赃的后果。
  if(npcJournalEnabled()&&move==='设局'&&/塞给/.test(act)&&
     !COURT_METHODS.设局.test(act.replaceAll('塞给','')))
    return noMove('只有交接，没有设局');
  if(c?.moves.destroy&&[item,'原件','原物'].some(x=>act.includes(x))&&
      !/已毁|焚毁后|无从|无法|已失|不在|下落|找不到|索要|索回|交代|毁去|被毁/.test(act))return fail('原件已毁');
  // “结盟”不能掩护造假，取证时引用已发生的造假则另当别论。
  const forgery=/伪造|仿造|冒签|造假|假冒|假传|假称|偷换|调包|篡改|捏造|栽赃|冒用|暗加|暗改|涂改|嫁祸|要挟|威胁|逼迫|恐吓|强迫|逼.{0,6}作保|烧毁|焚毁|销毁/;
  if(!['设局','要挟','逼险','毁证'].includes(move)&&forgery.test(act)){
    const cited=c&&['取证','告发'].includes(move)&&courtEvidence(c,pair.b)&&
      /查|验|核|搜|对方|对手|追问|呈告|告发|揭露|指控|查获|疑似|曾被|有人/.test(act);
    if(!cited||/^(?:伪造|冒签|造假|栽赃|嫁祸|威胁|逼迫|篡改|焚毁)/.test(act))return noMove('手段与所为不合');
  }
  const holder=cast[2],counter=npcLifeName(pair.b);
  // 行号与实作必须指向同一出手人。不能把「丙写信逼丙」接在甲的名字后面。
  for(const other of [counter,holder&&npcLifeName(holder)]){
    if(!other||!act.startsWith(other))continue;
    const tail=act.slice(other.length);
    if((npcJournalEnabled()&&!tail.startsWith('的'))||/^(?:亲自|亲手|当众|暗中|偷偷|悄悄|私下|已|又|命人|派人|递|写|逼|请|伪|藏|扣|烧|改|取|求|前往|交出)/.test(tail))
      return noMove('实作中的出手人不符');
  }
  // 一人不能把自己说成自己嫁祸、要挟的对象。误配时不保留动作和痕迹。
  if(npcJournalEnabled()&&['设局','要挟','逼险'].includes(move)){
    const lead=npcLifeName(pair.a);
    if(act.split(lead).slice(0,-1).some(x=>/(?:嫁祸|栽赃|逼迫|胁迫|威胁|要挟|污蔑|诬陷|陷害|诬告|逼)(?:给|到|了|于)?$/.test(x)))
      return noMove('实作中的出手人不符');
  }
  // 按实作辨收件人。只提及对手、拜会经手人、代递御前，都不能让对手替人作出承诺。
  let directed=act.replaceAll(counter,'对方').replaceAll('对手','对方');
  if(holder)directed=directed.replaceAll(npcLifeName(holder),'经手人');
  const recipient=directed.match(/(?:送|递|呈|交|置|放|寄|投|奉|留|捎|托|传)(?:到|至|给|与|予|于|在|往|去|向|入|上|了|请|到达|交给|到了)?(对方|经手人)/);
  // 口头叫它结盟，但若只是递给对手、问她肯不肯联名，仍须走收件与隔旬答复。
  if(!c&&move==='结盟'&&pair.moves.includes('试探')&&!directed.includes('经手人')&&
    /(?:请|求|托|邀|盼)对方.{0,6}(?:联名|联署|同署|共同上呈)/.test(directed)&&
    /递|送|交给|出示|呈给/.test(directed)&&!/已呈|已递到御前|面圣|上达天听/.test(directed))move='试探';
  // 奏折草稿上写着“御前”，仍要看东西究竟交给了谁。
  const destination=directed.split(/[，,。](?:如若|若|倘|一旦)/)[0]
    .replace(/(?:递|呈|送|交)(?:交|到|至|往|给|入)御前/g,'呈给皇帝')
    .replaceAll(item,'物件').replace(/御前(?:奏折|奏疏|呈词|批文|玉牒|请安疏|文书|签文|联名笺|奏章)/g,'物件');
  const openingAsk=!c&&move==='争取'&&!/御前|面圣|皇帝|圣上|陛下|当庭|当众|递奏|奏请|代呈|转呈/.test(destination);
  if(openingAsk&&recipient?.[1]==='经手人')return noMove('只递给经手人，未向两宫或御前陈情');
  const handoff=openingAsk&&(recipient?.[1]==='对方'||
    /(?:向|给|请|托|求|恳请|登门拜见)对方.{0,8}(?:转圜|代为|通融|担保|出面|说情|联名|同署|联署|同呈|署名)/.test(directed));
  const approach=handoff?(/(?:请|邀|恳|盼|求|望|愿).{0,15}(?:同署|联署|联名|同呈|合呈|一道上书|会签|共同上书)/.test(act)?'试探':'私请'):'';
  // 象征性的赠礼不算私请。收件人要能说出对方到底想让她答应什么。
  if(handoff&&/附笺|题诗|赠言|花语|暗示|祈愿|托物/.test(act)&&
    !/请|求|恳|托.{1,5}(?:查|护|办)|盼|共护|同署|联署|同呈|代为|许诺|保全|护住|保举|交换|相助|答应|压下|联名|作证|作保|指明|揭露|转圜|出面|说情|陈情/.test(act))
    return noMove('只送了信物，没说要对方做什么');
  if(handoff&&/(?:已|当场|当即|立即|终于)(?:经)?(?:联名|答应|收下|同意|签|拒绝|署名|应允)/.test(act))
    return noMove('还没轮到收件人答复');
  if(move==='试探'&&(!/递|送|呈|出示|奉上|交给|放在|附上|留出|留白|摆在|携|呈交|带着/.test(act)||
      ![counter,'对手','对方','两宫','请她','邀她'].some(x=>act.includes(x))||
      holder&&act.includes(npcLifeName(holder))&&!act.includes(counter)))return noMove('没有把邀约递给对手');
  const cosign=/联名|同署|同呈|共同|合呈|一道上呈|同上|联署|签押|署名|押名|补上.{0,5}名字|落款|具名|并呈/;
  if(courtInvitation(c)&&move==='议和'&&(!cosign.test(act)||/撤回|各自|退回|落空|婉拒|不肯|谢绝|拒绝|拒签|不签/.test(act)))
    return noMove('受邀者没有同意一起上呈');
  if(courtInvitation(c)&&move==='争取'&&/一同|共同|合呈|联名|联署|同呈|代签|两人.*签|两宫.*署/.test(act))
    return noMove('单独陈情不能替两宫联名');
  if(move==='试探'&&/已(?:经)?(?:联名|答应|同意|签)|两人一同呈|当即(?:答应|署名|签)|拒(?:绝|签)|不肯/.test(act))
    return noMove('还没轮到受邀者答复');
  // 拉拢的对象是经手人，不是和对手议和。不能写着与乙联名，实际把丙变成盟友。
  if(['结盟','策反','要挟'].includes(move)&&holder&&
      ![npcLifeName(holder),'经手人','经手的','收件人','收件的'].some(s=>act.includes(s))&&
      [counter,'对手','对方'].some(s=>act.includes(s)))return noMove('找错了经手人');
  if(['结盟','策反'].includes(move)&&holder&&
    /(?:与|同|替|为|和|偕同)对方.{0,6}(?:联名|签字|签名|作保|担保|署名|达成协议)/.test(directed))
    return noMove('经手人不能替对手联名');
  if(['结盟','策反'].includes(move)&&(/作伪|伪证|假证|伪签|(?:担保|作保)[^，。]{0,8}(?:不外传|不外泄|不可外传|不予外传|不泄密)/.test(act)||
    // 签署名簿的封存之约，字面也有「署名」。单纯答应保密、保管原件，不能据此认定担保。
    /托管|封存|保管|保密|藏匿|不许外传|不予外传|代为收存/.test(act)&&!/担保|作保|具保|联名保举/.test(act)))
    return noMove('经手人只受托办事，没有受邀担保');
  // 口头声援也能改变两边的声势。只从实作认签字，不能凭招名、备选答复或私下许的好处认定担保。
  const spokenSupport=['结盟','策反'].includes(move)&&
    !/签字|签名|具名|署名|联名|联署|作保|担保|具保|保状|签押|画押|落款/.test(act.replace(/签署名(?=簿|册|帖|录)/g,''));
  if(spokenSupport&&!/支持|助|结盟|联手|援手|撑腰|说话|说情|帮腔|出面|声援|站到|转投|改投|共掌|同掌|共管|同管|同进退|保举|保荐/.test(act))
    return noMove('没有请经手人出面相助');
  if(c&&move==='告发'){
    const charge=courtEvidence(c,pair.b);
    if(charge?.move==='要挟'&&/伪造|篡改|涂改|造假|冒签|偷换/.test(act)&&!COURT_METHODS.要挟.test(act)||
       charge?.move==='设局'&&/胁迫|威逼|要挟|恐吓/.test(act)&&!COURT_METHODS.设局.test(act))
      return fail('指控与原案不符');
  }
  let collateral;
  if(move==='设局'&&holder&&!act.includes(counter)&&!act.includes('对手')&&!act.includes('对方')){
    const w=npcLifeName(holder),n=state.npcs[holder],v=state.npcs[pair.b];
    const offTarget=act.includes(w)&&[w+'名下',w+'的名字',w+'的名',w+'幼时',w+'母家',w+'的母家',w+'家中',w+'的笔迹'].some(s=>act.includes(s))||
      stake.includes(w)&&act.includes(w);
    if(offTarget){
      if(!(n.faction&&n.faction===v.faction)&&courtTie(holder,pair.b)<8)return fail('牵连对象与所谋不合');
      collateral=holder;
    }
  }
  if(['设局','要挟','逼险','毁证'].includes(move)&&
      /(?:别|莫|勿|不|休|防止|阻止|告诫|劝阻|阻拦|拒绝|躲开|识破|揭露|怀疑|担心|听说|追查|查出|查验|查明|发现|传闻|声称|质疑).{0,10}(?:造假|偷换|调包|仿|伪|冒签|篡改|要挟|逼|威胁|恐吓|焚|烧|撕|毁)/.test(act))return noMove('没有实施这一步');
  if(c&&(raw.item&&raw.item!==c.item&&!courtPlanSame(raw.item,c.item)&&!act.includes(c.item)))return fail('换了原来的凭据');
  if(move==='逼险'){
    // 单提医案、药名或写一封威胁信，都不是伤及本人的险情。
    if(!/病中|带病|重病|长跪|跪到|罚跪|跪在|寒风|雪中|风雪|冒雪|封冻|烈日|曝晒|高处|涉水|水边|落水|急症|断药|停药|雷雨|炭火|火场|冰面|渡河|带伤|伤口|受寒|受冻|断食|绝食|病榻|拖延.{0,6}救治|(?:拦|堵|扣|拒|截|阻).{0,6}(?:太医|医官|就医|施救|药汤)/.test(act)||
      holder&&act.includes(npcLifeName(holder))&&![counter,'对手','对方'].some(s=>act.includes(s)))return fail('没有具体险情');
  }
  const secret=['设局','要挟','毁证','逼险'].includes(move);
  // 见闻和后手是附加信息。删去越界的整句，不能拿推测当成证据，也不丢掉仍合法的动作。
  const safe=line=>line.length>=5&&!COURT_PLAN_PRIVATE.test(line)&&!COURT_PASSIVE.test(line)&&
    !(npcJournalEnabled()&&/默许|应允|点头|摇头|暗流涌动/.test(line))&&
    !COURT_PLAN_FORBIDDEN.test(line)&&!NPC_LIFE_OFFSTAGE.test(line)&&!courtForeignName(line,cast)&&!courtKinMismatch(line,pair.a,cast)&&
    !/以致|证明|可见|毫无|似为|疑为|疑是|疑似|似是|据说|听说|传言|听人说|怕是|恐怕|大概|未必|足见|大约|或许|推测|猜测|已(?:核|验|获|成|经|签|准|同意)|无误|实为|指向|可疑|所为|笔迹.*一致|同谋|成了|杀人|毒杀|受贿|罪名|主谋|强迫|栽赃|作假|做假|造假|篡改|冒名|嫁祸|伪签|伪造|假冒|调包|勒索|灭口|恐吓|吩咐/.test(line);
  const glimpse=phrasing(raw.seen,72);
  const seen=safe(glimpse)&&glimpse.length<=44?glimpse:glimpse.split(/[。；]|，(?=她|只见|却|但|随后|低声|回身|发现)/)[0];
  const next=phrasing(raw.next,48).replace(/^(?:下旬|次旬|日后)[，、]?(?:她|将)?/,'');
  const marks=phrasing(raw.sign,60);
  const sign=safe(marks)&&marks.length<=40?marks:marks.split(/[，。；]/)[0];
  const visible=seen.includes(item)||item.length>=3&&(seen.includes(item.slice(-2))||seen.includes(item.slice(0,2)))||
    /封口|封皮|骑缝|封角|页边|页角|纸面|落款|折痕|纸页|墨痕|墨迹|花押|题字|印泥|夹页|册页|页尾|末页|朱批/.test(seen)&&!courtNeedsDrawing({item})||
    /[株盆花兰菊梅]/.test(item)&&/盆底|花叶|叶片|枝头|花盆|叶尖|花瓣/.test(seen);
  const publicScene=seen.length<=48&&safe(seen)&&visible&&
    !((move==='试探'||approach||['结盟','策反','要挟'].includes(move))&&/联名|共署|合署|签|答应|收下|退回|署名|联署|同意|落款|具名|拒绝|并列|作保|担保|已押|共核|改口|拒收/.test(seen))&&!/无人|未曾察觉|未察觉|没人|不曾留意|没有留意|未发现|未曾看见/.test(seen)&&!courtPlanSame(seen,act)&&
    !c?.traces.some(t=>t.sign&&courtPlanSame(seen,t.sign))&&
    !c?.trail.some(r=>r.seen&&courtPlanSame(seen,r.seen))&&(!secret||![pair.a,npcLifeName(pair.a),state.npcs[pair.a]?.realName].some(n=>n&&seen.includes(n)))?seen:'';
  // 若模型写了假文书，另交一件在现场露面的实物作凭据，账上须写清两者的关系。
  // 只串起本次实际给出的物件和文书，不增加另一条证据。
  if(!c&&move==='设局'&&courtNeedsDrawing({item})&&publicScene.includes(item)&&
      /(?:伪造|仿造|假造|篡改|涂改).{1,27}(?:文书|笔录|记录|簿册|名册|名录|口供|供状|账目|手书|领条|收条)/.test(act)&&
      !act.includes(item)&&!act.includes(item.slice(-2))&&!act.includes(item.slice(0,2))&&act.length+item.length<=78)
    act+='，拿'+item+'作佐证';
  // 经手人能在下旬复验的是物件或记录。神色、语气和当时的一次手抖不能拿去定罪。
  const reaction=npcJournalEnabled()&&/点头|摇头|默许|轻点|应允|眼神|眼色|目光|神色|表情|神情|皱纹|脸色|脸红|冷笑|嘴角|语气|声调|眼角|指尖.{0,5}颤|手(?:指|腕)?.{0,3}(?:抖|颤)|面色|面露|垂眸|低眉|不敢抬头/.test(marks);
  return {pair,move,stake,item,why,grounded,act,collateral,approach,spokenSupport,seen:publicScene,
    news:raw.news,ifSigned:raw.ifSigned,ifRefused:raw.ifRefused,
    sign:!reaction&&sign.length<=40&&safe(sign)&&!courtPlanSame(act,sign)&&!courtPlanSame(publicScene,sign)&&
      !(['结盟','策反','私请','试探'].includes(approach||move)&&/签|作保|担保|联名|共署|合署|落款|署名|押名|具名|盖印|盖章|允诺/.test(sign))?sign:'',
    next:next&&!/改名换姓|假死脱身|远走高飞/.test(next)&&!courtKinMismatch(next,pair.a,cast)&&!COURT_PLAN_FORBIDDEN.test(next)&&!NPC_LIFE_OFFSTAGE.test(next)&&!courtForeignName(next,cast)?next:''};
}

// 回包未落地时，仍用同一套行动与结算规则。所争的机会取自本档，不另抽故事卡。
function courtInterest(p){
  const a=state.npcs[p.a],b=state.npcs[p.b],older=courtCurrents().slice(-5);
  const options=[];
  const add=(stake,item,priority=1)=>options.push({stake,item,priority});
  const ambition=a.lifeArc?.goal||a.hidden?.当前目标||state.npcGoalCards?.[p.a]||'';
  // 重审只走 courtReviewable 的旧卷。输过一场可以结怨，但不另造一份翻案书。
  for(const id of [p.b,p.a]){
    const office=state.npcs[id].lifeArc?.office;
    const job={
      宫人教习:['谁能举荐新学成的宫人去御前当值','试值名册'],
      宴仪协理:['谁能在下一场宫宴领席献曲','排曲次册'],
      苑囿照料:['谁能把亲自养的头一盆花送去御前','进花铜牌'],
      宫册校勘:['谁来复核各宫轮值的次序','当值更簿'],
      祝仪筹备:['谁能在祝仪上领头献礼','献礼次序图'],
      女学讲授:['谁能替女学举荐下一位师傅','试讲名册']
    }[office];
    if(job)add(...job,2);
    else if(office)add(office+'由谁主持',office+'荐书',2);
    for(const heir of courtChildren(id)){
      const age=heirAgeOf(heir);
      if(age<heirTeacherAge(HEIR_TEACHERS.scholar)||age>=18)continue;
      const care=/孩子|皇子|皇女|子嗣|养育|读书|学业|师傅/.test(ambition)||p.reason?.includes('孩子');
      add('谁能为'+heir.name+'举荐老师',heir.name+'的荐师帖',care?2:1);
    }
  }
  const faction=a.faction||b.faction,house=npcLifeName(p.b);
  // 从当事人的实际处境另找争点。这里不更换已定的掌宴人、班表或寝召。
  if(a.lifeArc?.office&&b.lifeArc?.office&&a.lifeArc.office!==b.lifeArc.office)
    add('两处差事撞期，谁能先借到当值的人手','借班对牌');
  const inReach=[a,b].some(n=>n.known&&n.profile?.traits?.length);
  if(inReach&&state.time?.month){
    const soon=festivalSoon(state.time);
    if(soon&&xunSerial(soon.time)-xunSerial(state.time)>=3&&xunSerial(soon.time)-xunSerial(state.time)<=6)
      add(soon.fest.name+'前由谁先挑进献的花样','花样绢本');
    const diff=rankScoreOf(a.rank)-rankScoreOf(b.rank);
    if(Math.abs(diff)<=3&&a.favor>0&&b.favor>0)
      add('两宫请安同到，往后由谁先到帘前回话','请安次序单');
    if(Math.abs(diff)>=6&&courtTie(p.a,p.b)<0)
      add('低位请托须经谁的手转呈御前','转呈腰牌');
  }
  if(faction){
    const desire=(state.factions||[]).find(f=>!f.defunct&&f.name===faction)?.goal||'';
    if(/外|家|族|亲/.test(desire+ambition))add(faction+'母家入宫的资格',faction+'命妇名册',/母家|家人|族人|父兄/.test(ambition)?2:1);
    if(/子|储|养|嗣|学/.test(desire+ambition))add('谁能替'+faction+'举荐女学师傅',faction+'保举状');
    add('谁能代表'+faction+'在御前议事',faction+'联名帖',p.seeking?2:1);
  }
  if(recentCourtPromotion(b.lifeArc))add('谁来主持'+house+'晋位后的贺礼','贺仪礼单',2);
  if(Number(b.favor)>=40&&b.favor-(Number(a.favor)||0)>=15&&
      [a,b].some(n=>Object.entries(n.skills||{}).some(([skill,v])=>/琴|曲|歌|乐|箫|笛/.test(skill)&&Number(v)>=20)))
    add('谁能在御前试新曲','点曲牙牌',1);
  if(/银|钱|财|家/.test(ambition))add('谁来核查'+house+'宫中的开支',house+'宫中总账');
  add('谁来替'+house+'掌管宫务',house+'的荐书',0);
  add('谁可以在御前代两宫陈情',npcLifeName(p.a)+'的请见帖',p.seeking?2:0);
  // 名字换了也可能还在反复争同一件事。备选项仍须出自这两宫，先让近期没反复争过的机会排在前面。
  const fresh=options.filter(t=>!older.some(x=>x.item===t.item||x.stake===t.stake));
  const sameUse=t=>older.slice(-2).some(x=>x.item&&x.item.endsWith(t.item.slice(-3)));
  const distinct=fresh.filter(t=>!sameUse(t));
  const candidates=distinct.length?distinct:fresh.length?fresh:options.filter(t=>!older.slice(-2).some(x=>x.item===t.item));
  const similar=t=>older.filter(x=>x.item?.endsWith(t.item.slice(-3))).length;
  const prior=courtCurrents().slice(-18);
  const use=t=>Math.max(0,similar(t)-1)*3+prior.filter(x=>x.item===t.item).length;
  // 同样迫切时沿用排期时的取舍。不能光因为某个孩子在名册前面，谁来抢先都只争她的老师。
  const pool=candidates.length?candidates:options;
  const best=Math.min(...pool.map(use));
  const unused=pool.filter(t=>use(t)===best);
  const priority=Math.max(...unused.map(t=>t.priority));
  const urgent=unused.filter(t=>t.priority===priority);
  const offset=Object.values(p.preference||{}).reduce((sum,n)=>sum+(Number.isInteger(n)&&n>0&&n<22?n:0),0);
  const {stake,item}=urgent[offset%urgent.length];
  return {stake,item};
}
// 登记的实物未必是纸。器物和花木留图存样，不能像文书一样誊抄一份。
function courtNeedsDrawing(c){
  const item=c?.item||'';
  if(/(?:书|账|册|函|单|据|折|状|纸|抄本|保结|帖|信|底稿|诰命|名簿|图录|谱|议案|题名|文牒|奏疏|手稿|残页|契约|记录|文书|图|疏|卷|诗|词|曲|题跋|清单|账簿|账本|字据|书札|手谕|画|名录|书信)(?:原件|一份|一册|一封)?$/.test(item)&&!item.endsWith('印信'))return false;
  if(npcJournalEnabled()&&/(?:[饼糕糖果酥汤羹酒]|点心|药渣|药材|药包|药囊|衣裳|衣袖|印章|铜印|珠子|护符|暖炉|手炉|灯笼|腰刀|宝剑|扣子|纽扣)$/.test(item))return true;
  return /[株盆柄枚盏只串缕锭瓷钗镯锁壶杯扇盅铃坠箫瓶绣袍枕帕绸绢绫鞋衫牌盘簪玉佩帘笛梳镜环匣棋箧琴钥花兰梅菊茶香冠膏丸剂]|药粉|药散|扳指|印信|虎符|金印|残棋|发带|耳坠|手串|腰带|御赐.*剑/.test(item);
}
function courtProofCopy(c){return courtNeedsDrawing(c)?'验样图':'副本'}
// 用排期已存的偏好选招。物件决定能动什么手脚，经手人才有可能发现那一处破绽。
// 这里的依据、破绽、核对方式是同一件事。公报只写当时看得见的影响。
function courtLocalTrick(pair,item,stake,target){
  const physical=courtNeedsDrawing({item});
  const traits=npcTraits(state.npcs[pair.a]).join('');
  const family=/举荐|荐师|教习|名册|名簿|宫人|保举|联名|师傅|学籍/.test(stake+item);
  const rush=/宴|献|进见|请见|当值|召|时辰|问安|门禁|祝|礼|陈情|轮值/.test(stake+item);
  const bold=/果决|强势|好胜|骄矜/.test(traits);
  const methods=[];
  const add=(key,fit,act,sign,dispute,check)=>methods.push({key,fit,act,sign,dispute,check});
  if(!physical&&family)add('跨名',4,
    '把'+item+'里'+target+'举荐的名字移到备选一栏，拿正选的空缺替自己说项',
    '备选栏的纸比正页厚一层，夹缝里露出半个正字',
    target+'报的人没排进正选。她指着空出来的一格，问为何宁肯空着也要另选。',
    '将正选、备选两栏的留底叠在一处，逐行挑出挪了位置的人名');
  if(rush)add('改期',4,
    '调换'+item+'外标明时辰的签，叫'+target+'按旧时辰来，好落她一个误期',
    '封签写在午后，收件戳却落在同日巳时',
    '点到'+target+'时人还没来。等她赶到，应她出面的那一场已经散了。',
    '按当日更次排好递送记录，把签上的时辰和收件戳逐一核过');
  if(physical)add('易匣',3,
    '把'+item+'装进小了一寸的旧匣，扣上'+target+'的宫签，叫人以为她保管不周',
    '匣沿有一道新压痕，原样图上却没有',
    item+'呈上去时匣盖合不拢。众人循着宫签问到'+target+'跟前，她却说送出时好好的。',
    '照收存时画的样图量过匣口，又把原物放回去试了一回');
  if(!physical)add('抽页',bold?3:2,
    '把'+target+'附在'+item+'后的说明折进封套夹底，只递了对她不利的上半截',
    '封套夹底多出一道折边，缺的半页正卡在缝里',
    target+'请人把下半截也念出来。经手处翻到封底，竟再没有一页了。',
    '拆开封套，重新按页码把交来时的留底与原件排在一起');
  add('截递',bold?1:3,
    '将'+item+'混在退件里原路送回，声称'+target+'自己撤了先前的请求',
    '退件的编号压在收件戳下，先退后收，次序颠倒',
    target+'等了许久也不见答复，打听之下才知，东西竟已循退件送回。',
    '按收退两处的戳记找齐当日的编号，依次排定交接先后');
  add('错封',2,
    '换掉'+item+'外的封绳，指称'+target+'交来时封口已经松了',
    '原封用双股绳，眼下两道穿孔里却只过了一股',
    target+'才说从未拆封，眼前的封绳便松了。众人都等她说个明白。',
    '对着封口的穿孔重走一遍绳路，照原状留样');
  // 不同宫、不同物件，只要做法相同也计入近期使用。
  const recent=courtCurrents().slice(-5).flatMap(c=>c.traces||[]).map(t=>t.tactic);
  const order=Object.values(pair.preference||{}).reduce((x,v)=>x+(Number(v)||0),0);
  const score=(m,i)=>m.fit*10-(recent.lastIndexOf(m.key)+1)*60+(order+i)%methods.length;
  return methods.map((m,i)=>({...m,score:score(m,i)})).sort((a,b)=>b.score-a.score)[0];
}
// 低位无权罚上位长跪。能用的筹码来自经手人的差事、既有担保和物件的去向。
function courtPressure(c,pair,move,item,target,handler){
  const higher=id=>rankScoreOf(state.npcs[id]?.rank)>rankScoreOf(state.npcs[pair.a]?.rank);
  if(move==='逼险'){
    const season=marketSeason(state.time?.month);
    if(higher(pair.b)||season==='冬'||season==='夏'){
      const weather=season==='冬'?'寒风里':season==='夏'?'烈日下':'空廊里';
      return {key:'误传',act:'假传复验'+item+'的地点有变，诱'+target+'独自在'+weather+'久候',
        sign:'传话签上改了地点，留在值房的底签却从未改动',check:'将传到两宫的地点同值房底签逐字核过'};
    }
    return {key:'罚跪',act:'假借传问'+item+'的名义，逼'+target+'在殿外长跪对质',
      sign:'传问的时辰比登记时早了整整两个时辰',check:'把叫人来问话的时辰同收件的时辰对了一遍'};
  }
  if(move!=='要挟')return null;
  const recent=courtCurrents().slice(-4).flatMap(x=>x.traces||[]).filter(t=>t.move===move).at(-1)?.tactic;
  if(c?.ally===pair.b)return {key:'逼退',act:'拿'+item+'上的经手记号要挟'+handler+'，若不撤回对'+target+'的支持，就说她早已偏袒一方',
    sign:'经手记号落在两宫起争执之前，旁注却硬说是事后补签',check:'按次序排开两宫递件的底签，核实最初经手的日子'};
  if((higher(pair.w)||courtNeedsDrawing({item}))&&recent!=='推责')return {key:'推责',
    act:'将'+item+'的封套扣在手里，暗示'+handler+'若肯缄口，便不追究封存不全的过失',
    sign:'封套的交接栏空着，里头的物件却已签收',check:'把封套的交接栏和原物签收的押记并排核过'};
  if(recent!=='冒责')return {key:'冒责',act:'把'+item+'迟送的责任推给'+handler+'，逼她改口，才肯交出按时送达的底签',
    sign:'底签的时辰在限期以内，退回的批注却写着逾时',check:'核实原来的送达时辰，又把退回的批注读给经手人听'};
  return {key:'扣物',act:'扣下'+item+'，逼'+handler+'替自己作保，否则便告她收存不善',
    sign:'收条上有交件的印，取回的一栏却让人刮薄了一层',check:'把收条迎着光照了照，核对取回一栏的印痕'};
}
function courtMethodText(act,item,cast){
  let line=String(act||'').replaceAll(item,'某物');
  for(const id of cast.filter(Boolean))for(const label of [npcLifeName(id),id,state.npcs[id]?.realName])
    if(label)line=line.replaceAll(label,'某人');
  return line.replace(/对方|对手|经手人/g,'某人');
}
function courtRepeatsMove(c,pair,move,act,item){
  if(!['设局','要挟','逼险'].includes(move))return false;
  const line=courtMethodText(act,item,[pair.a,pair.b,pair.w]);
  if(timelineTextKey(line).length<10)return false;
  return courtCurrents().filter(x=>x!==c).slice(-4).some(x=>x.trail?.some(r=>r.title===move&&r.act&&
    courtPlanSame(line,courtMethodText(r.act,x.item,[x.actor,x.victim,x.witness]))));
}
function courtLocalPlan(d,c,reason,subject){
  // 有人手里的证据将要被毁、盟友转向、对方接受了主控的警信，都会改变各招的价值。
  let best;
  // 同一次排期保存各招的取舍。重读尚未结算的存档不会再掷一遍。
  const recent=courtCurrents().filter(x=>x!==c).slice(-2);
  for(const p of subject?[subject.pair]:d.pairs){
    const interest=c||subject||courtInterest(p);
    const prior=!c&&!subject?courtCurrents().slice(-3):[];
    // 排期已给近期出场者降权。这里仅对两宫轮流拿自家物件开新题的情形再作取舍，避免把旧怨也压没。
    const recentParty=id=>prior.some(x=>x.item?.includes(npcLifeName(id)));
    const reused=prior.some(old=>old.item===interest.item);
    const overused=recentParty(p.a)&&recentParty(p.b)&&!recentCourtPromotion(state.npcs[p.b]?.lifeArc);
    const n=state.npcs[p.a],bold=/骄矜|强势|好胜|执拗|果决/.test(npcTraits(n).join(''));
    const feud=courtTie(p.a,p.b),proof=c&&courtEvidence(c,p.b),own=c&&courtEvidence(c,p.a);
    const delta=c?c.edge[courtSide(c,p.a)]-c.edge[courtSide(c,p.b)]:0;
    const handler=c?courtHandler(c):p.w,bond=handler?courtTie(p.a,handler):0;
    const previous=c?.trail.findLast(r=>r.by===p.a);
    const idea=previous?.intent||'';
    const motive=c?.last===p.b?15:c?.last===p.a?-7:0;
    const yieldChance=courtPrivatePlea(c)?(bold?15:36)+feud+(/温厚|体贴|宽厚|大气/.test(npcTraits(n).join(''))?12:0):0;
    const weights={
      试探:43,争取:22+(n.lifeArc?.office?9:0)+(Number(n.favor)>40?7:0),
      结盟:26+bond,策反:24+bond,
      设局:18+(bold?10:0)-Math.min(0,feud)/2,
      要挟:13+(bold?8:0)+npcFearOf(n,p.a)/5,
      取证:36,告发:proof?.checked?59:36,翻案:62,
      毁证:own?38:0,退让:yieldChance||(delta<=-4?54:6),议和:courtInvitation(c)?48:feud>-16?37:3,
      逼险:bold&&feud<=-30&&delta<0?64:0
    };
    for(const move of p.moves){
      if(move==='逼险'&&!weights[move])continue;
      const contingent=/若|一旦|如被|倘|失手|不成|失败/.test(idea);
      const follow=!!idea&&(!contingent||!previous.success||own?.checked)&&move!=='逼险'&&!!COURT_METHODS[move]?.test(idea);
      const repeat=!c&&recent.some(x=>x.trail[0]?.title===move);
      const used=['设局','要挟'].includes(move)&&recent.some(x=>x.traces?.some(t=>t.move===move));
      const caution=!c&&move==='设局'&&n.courtOfficeBar;
      const value=motive+courtCounselWeight(c,p.a,move)+weights[move]+(p.score||0)/2+(p.preference?.[move]??0)-
        (repeat?24:used?10:0)-(caution?28:0)-(reused?55:overused?32:0)+(c?.moves.testify&&move==='告发'?20:0)+(follow?15:0);
      if(!best||value>best.value)best={pair:p,move,value,follow,interest};
    }
  }
  if(!best)return;
  const {pair,move,interest:{stake,item}}=best;
  const target=npcLifeName(pair.b),w=c?courtHandler(c):pair.w,handler=w?npcLifeName(w):'经手人';
  const t=c&&courtEvidence(c,pair.b);
  const lead=c&&c.edge[courtSide(c,pair.a)]>c.edge[courtSide(c,pair.b)];
  const approached=c?.step===1&&['私请','试探'].includes(c.trail[0].title);
  const why=move==='试探'?'自己还没有靠山，想借'+target+'联名争取一次陈情的机会':move==='翻案'?'当初缺了人证，现在有机会让她当面指认':move==='逼险'?'一旦被查到'+item+'上的手脚，自己就保不住了':
    move==='退让'?(courtPrivatePlea(c)?'对方先把难处告诉了自己，给她个开口的机会，也留下一份人情':'再争下去，连眼下的地位都保不住'):
    move==='议和'?(courtInvitation(c)?'肯一起承担问话，往后就多一个能相互扶持的人':'势均力敌，不如保住两宫开口的机会'):
    move==='毁证'?'再让'+target+'查下去，就会发现自己动过手脚':
    t?target+'留下了'+t.move+'的破绽，正可借此翻盘':c?.ally===pair.b?'经手人已站到对面，再拖就晚了':
    c?.moves.warn===pair.a?'得到了你的示警，得先保住自己的说法':
    approached?target+'先亮了底，正好抢在她之前把'+item+'的来历说清':
    c?.firstSpeaker===pair.b?target+'已经先见了皇帝，得找一个能驳回她说法的凭据':
    c?(lead?'眼下还占着上风，得把有关'+item+'的说法坐实':'再不争取，御前就只会听到'+target+'的一面之词'):'要抢在'+target+'之前左右「'+stake+'」的结果';
  const missing=c?.moves.destroy,solid=courtNeedsDrawing(c||{item});
  const trick=move==='设局'?courtLocalTrick(pair,item,stake,target):courtPressure(c,pair,move,item,target,handler);
  const act={
    试探:'在呈词上先签了字，空出一栏，随'+item+'一并递给'+target+'，请她也签字',
    争取:missing?'将自己记得的经过写成呈词，恳请御前一并听取两宫的陈述':c?.firstSpeaker?'把'+item+'的来历逐条写明，请同'+target+'的呈词放在一处对读':
      '就'+item+'递了帖子，请求先见皇帝，把自己的说法讲清',
    结盟:missing?'登门请'+handler+'在呈词上签字作保，答应来日共担问话':c?.trail.some(r=>r.title==='结盟')?'请'+handler+'另写一张保状，答应只要她肯联名，日后若被追问便一同作证':
      '带上'+item+'的收条登门，许诺若能面圣就带'+handler+'同去，请她联名',
    策反:'向'+handler+'许诺，出了事由自己担责，劝她'+(c?.spokenSupport?'别再替'+target+'说话，改为自己作保':'撤回给'+target+'的担保，改为自己签字'),
    设局:trick?.act,要挟:trick?.act,逼险:trick?.act,
    取证:t?.check||'调出'+item+'最初登记的存样，逐处比对，'+(solid?'当面绘下异样':'另留一份抄件'),
    告发:'带上'+item+'的存样面圣，请按收件记录传人核对',
    毁证:'派人'+(solid?'取走':'抽走')+item+'，想抹去自己经手的痕迹',
    翻案:'带着'+handler+'再赴御前，请重验封存的'+item,
    退让:courtPrivatePlea(c)?'交还'+item+'，把先行陈情的机会让给'+target:d.review?'将那份旧状收回，答应不再请人重查':'撤下自己递的呈词，把出面的机会留给'+target,
    议和:c&&courtInvitation(c)?'在空着的一栏补上自己的名字，和'+target+'共同上呈':(missing?'':('交还'+item+'，'))+'请两宫撤回各自的呈词，免得再牵连旁人',
  }[move];
  const sign=trick?.sign||'';
  return {pair,stake,item,move,why,act,seen:'',next:'',sign,trick,local:reason,adopted:!!subject,follow:best.follow};
}
function courtVoice(c,id){
  const n=state.npcs[id],i=courtSide(c,id);
  const power=(Number(n.favor)||0)/5+npcFearOf(n,id)/5+rankScoreOf(n.rank)*1.4;
  return Math.round(power)+(n.lifeArc?.office?5:0)+(c.ally===id?11:0)+
    (c.moves.warn===id&&!c.warnUsed?16:0)+c.edge[i]*3;
}
function courtAllegation(t){
  // 递状时仍是指控，痕迹和经手供述到对验后才可公开。
  return ({逼险:'借查问之名害人',要挟:'威逼经手人改口',设局:'动了手脚，意图陷人于过'})[t.move]||'有意阻挠查验';
}
function courtTrace(c,p){
  const {a:by,b:target}=p.pair;
  const handler=courtHandler(c);
  const row={by,target,move:p.move,index:c.trail.length,turn:state.turn,act:p.act,holder:handler,collateral:p.collateral,
    tactic:p.trick?.key,check:p.trick?.check,
    sign:p.sign||(p.move==='逼险'?'传问的记录比收件时辰早了一截':p.move==='要挟'?'原先的收条还在，作保的名字已经划掉':'收件时留过底，和后来呈上的有一处不同')};
  c.traces.push(row);
  return row;
}
function courtCaseTip(c,trace,proof=false){
  const who=courtHandler(c);
  if(!who||!trace||trace.lost||c.moves.destroy||trace.holder!==who)return;
  const key='trace-'+trace.index;
  const line=(proof?'我亲手核对过，':'听一起收件的人说，')+trace.sign;
  return {who,why:proof?'亲验'+c.item:'收存'+c.item,about:[who,c.actor,c.victim],key,line,proof,mark:trace.sign};
}
function courtQuietTip(c,p){
  const who=courtHandler(c);
  if(!who||!p.sign||c.moves.destroy||p.seen.includes(p.sign))return;
  return {who,why:'经手'+c.item,about:[who,p.pair.a,p.pair.b],key:'seen-'+c.trail.length,
    line:'我接过'+c.item+'时留意到，'+p.sign,proof:true,mark:p.sign};
}
function courtCurrentNext(c,justOffered=''){
  if(c.hazard)return '须在过旬前救治'+npcLifeName(c.hazard.victim);
  if(c.claim)return '对验'+c.item+'和经手人的证词';
  if(c.step>=c.limit-c.started)return '听取两宫最后的呈词，按在手的凭据裁断';
  if(c.moves.destroy)return '原件已坏，传言不能定罪，两宫仍可争取支持';
  if(courtHoldReply(c))return npcLifeName(c.victim)+'收到了你的警信，'+(courtInvitation(c)?'下旬暂不联署':'暂不让出面陈的机会');
  if(justOffered==='私请'||courtPrivatePlea(c))return npcLifeName(c.victim)+'已知道来意，看她肯否让出面陈的机会';
  if(c.moves.protect)return '你留过底，原件已不能再改动';
  if(c.moves.silence)return '你拦下了经手人，尚无旁证';
  if(c.moves.testify)return npcLifeName(c.witness)+'答应为你作证，仍须查验原件';
  if(c.moves.warn&&!c.warnUsed)return npcLifeName(c.moves.warn)+'已有防备，等两宫再出手';
  if(justOffered==='试探'||courtInvitation(c))return npcLifeName(c.victim)+'收下了联名的请求，下旬要看她是否肯签';
  if(c.ally&&courtHandler(c))return npcLifeName(c.witness)+'已替'+npcLifeName(c.ally)+(c.spokenSupport?'说话，':'作保，')+npcLifeName(courtOpponent(c,c.ally))+'还可以劝她改口';
  return courtEvidence(c)?'查验'+c.item+'，当事人仍能反击':'看两宫怎样争取支持';
}

function courtOpeningAdvice(a,b,turn){
  if(!npcJournalEnabled())return [];
  return (state.npcLife?.counsels||[]).filter(r=>r.turn===turn-1&&!r.caseId&&!r.applied&&!r.failed&&!r.superseded&&r.level&&
    (r.who===a&&r.rival===b||r.who===b&&r.rival===a));
}
function courtOpenPlan(d,p){
  const {a:actor,b:victim,reason,origin}=p.pair;
  const witness=p.pair.w;
  const c=courtNewStory('free',p.item,{actor,victim,witness,origin,stake:p.stake,item:p.item,reason,
    traces:[],edge:[0,0],step:0,limit:state.turn+5});
  // 这次交锋确实轮到她们才兑现。先前只答应说情，绝不据此捏造签名或证物。
  for(const r of courtOpeningAdvice(actor,victim,d.turn)){
    r.caseId=c.id;
    if(['相助','示警'].includes(r.kind)){
      r.edge=r.level;
      c.edge[courtSide(c,r.who)]+=r.edge;
    }
  }
  return c;
}
// 旬报和暗账分开写。经手只说明谁碰过这件东西，担保只说明她愿意为谁的说法负责。
// 这些句子也供没有模型、旧档缺稿、或裁定与稿件不符时使用。
function courtBondResult(a,b,w,move,success,firstSpeaker,spokenSupport){
  if(spokenSupport){
    if(!success)return w+'不愿被牵连，没肯替'+a+'说话。'+(move==='策反'?w+'仍支持'+b+'。':a+'得另找帮手。');
    return w+(move==='策反'?'改了主意，转而替':'当众替')+a+'说了话，却没有签字担保。';
  }
  if(!success)return w+'怕被牵连，拒绝替'+a+'担保。'+(move==='策反'?'她仍站在'+b+'一边。':firstSpeaker?a+'还得另找人支持自己的说法。':b+'趁这工夫备好了自己的呈词。');
  const shift=move==='策反'?w+'不再支持'+b+'，转而签字为':w+'签了字，愿意为';
  return shift+a+'的说法作保。日后若查出'+a+'说了假话，'+w+'也得出面解释。';
}
// 换稿只能改同一条未读公报。三处使用同一份文字，人物「近来」仍等点过「记下了」才落笔。
function updateCourtBulletin(s,entry,step,text,report,split){
  if(!entry||!step?.notice||step.heard!=null||entry.text!==step.notice||!text)return;
  const original=step.notice.replace(/\s+/g,' ').trim().slice(0,200);
  const logged=Array.isArray(s.chronicle)&&s.chronicle.findLast(e=>e.time===entry.time&&e.text===original);
  if(logged)logged.text=text.slice(0,200);
  entry.text=step.notice=text;
  step.report=report;
  step.breakAt=split;
}
function courtBondRequest(c,move,a,w,includeItem,spokenSupport){
  const source=includeItem?c.item+'由'+w+'经手。':'';
  if(spokenSupport)return source+a+'请'+w+'出面替自己说句话。';
  const topic=c.stake.startsWith(a)&&courtConcealedTopic(courtPublicStake(c),a);
  const ask=move==='策反'?'改为自己作保。':
    /出身|家世|门第|身世/.test(topic)?'担保自己所报的家世属实。':'替自己的说法作保。';
  return source+a+'请'+w+ask;
}
// 案由可含当事人想隐瞒的家世。公报只说有人要求查验，不能把她想瞒的答案当成已证实的事。
function courtPublicStake(c){
  return c.stake.replace(/的[^的，。？]{1,12}(出身|家世|身世|门第|来历)(?=能否(?:继续|一直)?(?:瞒|保密|隐瞒|不被人知道)|(?:不得|不可|不能)(?:被)?(?:泄露|外传|查|暴露))/g,'的$1');
}
function courtConcealedTopic(stake,side){
  const phrase=side?stake.slice(side.length).replace(/^的/,''):'';
  return phrase.match(/^([^，。？]{1,18}?)(?:能否(?:继续|一直)?(?:瞒|保密|隐瞒|不被人知道)|(?:不得|不可|不能)(?:被)?(?:暴露|泄露|外传|查证|查))/)?.[1]||
    phrase.match(/^能否保(?:全|住)(?:母家|娘家)?(?:的)?(出身|家世|身世|门第)$/)?.[1];
}
function courtPublicOpening(c,move,a,b,w,spokenSupport){
  const item=c.item,stake=courtPublicStake(c);
  const offer=move==='试探'||move==='私请';
  const side=[a,b].find(id=>stake.startsWith(id));
  const topic=courtConcealedTopic(stake,side);
  const aim=stake.match(/^谁(?:来|能|可以|有资格)(.+)$/)?.[1];
  const office=stake.match(/^(.+)由谁主持$/)?.[1];
  // 为一方求援时，她是受助的人，不能说她也要争着给自己说情。
  const beneficiary=aim&&[a,b].find(name=>aim.includes('替'+name)||aim.includes('为'+name));
  let lead;
  if(topic){
    const other=side===a?b:a;
    lead=side+'不想让人知道自己的'+topic+'。'+other+'若想查个明白，得先核对'+(w?w+'经手的':'')+item+'。';
  }else if(offer&&aim&&(beneficiary===a||!beneficiary&&/(?:为|替)她(?:说|求|辩)/.test(aim))){
    const favor=aim.replace('替'+a,'替自己').replace('为'+a,'为自己').replace(/(为|替)她/,'$1自己');
    lead=a+'想找人'+favor+'，便去请'+b+'帮忙。';
  }else if(beneficiary&&!offer&&['设局','要挟'].includes(move)){
    const other=beneficiary===a?b:a;
    lead=beneficiary+'想找人'+aim.replace(beneficiary,'自己')+'。'+other+'却想拦下这件事。';
  }else if(aim&&aim.length>2&&!aim.includes(a)&&!aim.includes(b)){
    lead=offer?a+'想'+aim+'，得看'+b+'肯不肯帮忙。':stake+'？'+a+'想争下这个机会，'+b+'也不肯让。';
  }else if(office){
    lead=a+'和'+b+'都想主持'+office+'，谁能接手还没定。';
  }else if(!side&&/^(?:想|要|盼|求|希望|不愿|打算|替|想替|力求|要为|争取)/.test(stake)){
    lead=a+stake+'。';
    if(!lead.includes(b))lead+=offer?'她为此求到了'+b+'跟前。':b+'却另有主张。';
  }else{
    const question=/能否|是否|谁|哪个|该不该/.test(stake);
    const named=stake.includes(a)&&stake.includes(b);
    lead=named?'':offer?a+'有事求到'+b+'跟前。':a+'和'+b+'各有主张。';
    lead+=stake+(question?'？':named||side||stake.includes('，')?'。':'一事还没有定论。');
  }
  if(move==='结盟'||move==='策反'){
    return lead+courtBondRequest(c,move,a,w,!lead.includes(item)&&!lead.includes(w),spokenSupport);
  }
  if(w&&!lead.includes(w))return lead+item+'由'+w+'经手。';
  return lead+(lead.includes(item)?'':'要紧的凭据是'+item+'。');
}
// 只接受公开措辞。稿件不参与成功率、物证、人物选择或后续结算。
const COURT_NEWS_PREMATURE=/(?:已(?:经)?|当场|当即|终于|一口)(?:签|署名|作保|答应|回绝|拒绝|退回|获准|批准|准许|联手|结盟|同意|允诺|联名|联署|共署|会签|合署)|签了字|签下了|批准了|准奏|获准了|(?:皇上|皇帝|皇后|太后|中宫|御前)(?:已|早|亲自|都|刚|就|经){0,3}(?:批过|准了|批准|同意|应允|定夺|点头)/;
const COURT_NEWS_WRONG=/(?:两宫|两人|二人|双方|一同|共同|一道|一起|联手)(?:一同|共同|都|一起|联手)?(?:要求|委托|请|找|命|让|托|交由)|名下押|押了.{0,4}名字|押名|左方|右方|上文|胜方|败方|当事人[甲乙]|(?:如果|若是)?(?:成功|失败|得手|受阻)(?:时|后|则|了)|赢得|败北|局势|胜算|导致|概率|办理进度|核心|证据链|(?:达成|结成)(?:联盟|协议)|恩宠|宠爱.{0,3}[加减升降]|忌惮.{0,3}[加减升降]|死因已明|认定|落罪|得官|获封|获赐|革职|赐婚|获罪|奉旨|重罚|责罚|准奏|准了|贬黜|恩准|已任命|宣布|证实|铁证|罪名成立|人证物证俱全/;
// 句尾混入第二个处置，或把一句“未查明”接成断案，不论前几句是否合格都退回。
const COURT_NEWS_EDICT=/下旨|圣旨|奉诏|诏令|判决|行刑|处决|满门|抄家|收押|关押|严惩|杖刑|流放|处刑|丧命|灭口|赐[婚死封]|赐予|封赏|罚没|停职|免职|夺职|夺爵|降为|贬入|入狱|下狱|处斩|获准[出进]宫|掌权|当堂定|结案|结了案|封妃|不再追查|无需再查/;
const COURT_NEWS_SECRET=/忌被问|隐匿|相逼|却不知|已藏|可证|掩.{0,6}之罪|秘密|暗地|暗里|暗害|偷偷|私相|许诺|事成|交换条件|好处|交易|筹码|贿赂|行贿|利诱|威逼|胁迫|杀害|谋害|冒签|篡改|冒充|调包|栽赃|嫁祸|做了手脚|仿写|仿造|造假|捏造|陷害|动了手脚|心里|心中|内心|心想|盘算|心知|怕她|想借机/;
// 主张可以说，双方所求和谁正被查不能对调。物件的名字即使带着家世线索，也不等于验出了身世。
function courtNewsChangesIdentity(text,c,cast){
  const stake=courtPublicStake(c),[a,b,w]=cast.map(id=>npcLifeName(id));
  const side=[a,b].find(name=>name&&stake.startsWith(name));
  const concealed=side&&courtConcealedTopic(stake,side);
  // 甲指案由中不愿公开身世的人，不一定是这一次出手的人。
  let roles=text.replaceAll(c.item,'凭据').replaceAll(side===b?b:a,'甲').replaceAll(side===b?a:b,'乙');
  if(w)roles=roles.replaceAll(w,'丙');
  // 知情和签字都不是凭空添加亲属的依据。
  if(/[甲乙丙](?:原本|原来|本|原)?(?:是|系|乃|就是)[甲乙丙]的?(?:同胞|亲|堂|表|嫡|庶)?(?:妹|姐|母亲|姑母|姨母|女儿|侄女|外甥女)/.test(roles))return true;
  if(!concealed||!/出身|家世|身世|门第|来历/.test(concealed))return false;
  for(const part of roles.split(/[，。；！？]/)){
    if(/甲[^甲乙丙]{0,8}(?:查|查清|查明|查验|核对|核查|追问|打听|揭穿)乙的?(?:出身|家世|身世|门第|来历)/.test(part)||
      /乙[^甲乙丙]{0,7}(?:瞒|不愿公开|不肯公开|不想公开|不想让人知道|怕|担心)[^甲乙丙]{0,6}(?:出身|家世|身世|门第|来历)/.test(part))return true;
    // 可以问「册上那人是不是她的父亲」，不能把答案或另一种出身当作已知。
    if(/是否|是不是|究竟|到底|有没有|何人|并非|不是/.test(part))continue;
    if(/(?:[甲乙丙她]|自己|母家|娘家)(?:原本|原来|本就|本|原|竟|实|就|其实|果真|确|当真)?(?:是|系|乃|原为|本为|出自|出身于).{0,12}(?:出身|之女|的女儿|人家|之家|一族|[农军商奴织匠]户)/.test(part)||
       /(?:母家|娘家|自己|[甲乙丙她])的?[^甲乙丙]{1,4}户出身|(?:断定|确认)甲的?(?:出身|身世|家世|来历)不明/.test(part))return true;
  }
  return false;
}
function courtPublicDraft(raw,c,p,max){
  let text=courtPlanLine(raw,max);
  if(!text)return '';
  const cast=[c.actor,c.victim,c.witness].filter(Boolean);
  // 应变可能是上旬写的。沿用同一个人物，订正称谓，物件名仍须能对上原档。
  for(const id of cast){
    const name=npcLifeName(id);
    if(id!==name&&name&&!name.includes(id))text=text.split(c.item).map(part=>part.replaceAll(id,name)).join(c.item);
  }
  // “想保住出身秘密”只提到不愿公开这个要求，仍不容许把家世的答案或案底写出来。
  text=text.replace(/想保住(母家|娘家)?(出身|家世|身世|门第)的?秘密/g,(_,home,topic)=>'不愿公开'+(home?home+'的':'自己的')+topic);
  let checked=text;
  for(const id of cast)if(recentCourtPromotion(state.npcs[id]?.lifeArc)){
    const name=npcLifeName(id);
    for(const old of ['刚晋位','刚刚晋位','刚晋了位','晋位后','新晋位分','新晋位份'])
      checked=checked.replaceAll(name+old,name+'新晋');
  }
  // 「借此笺」复指上文已点名的文书。单说「借此」透露私下的用意，仍要拦下。
  const unit=c.item.at(-1),at=text.indexOf(c.item);
  const plain=at>=0&&/[笺信帖册簿折书契]/.test(unit)?text.slice(0,at)+text.slice(at).replaceAll('借此'+unit,'借这'+unit):text;
  if(text.length<6||COURT_NEWS_WRONG.test(text)||COURT_NEWS_EDICT.test(text)||COURT_NEWS_SECRET.test(text)||COURT_PLAN_PRIVATE.test(plain)||
     COURT_PLAN_FORBIDDEN.test(checked.replaceAll('下旬',''))||NPC_LIFE_OFFSTAGE.test(text)||
     courtForeignName(text,cast)||courtKinMismatch(text,p.pair.a,cast)||courtNewsChangesIdentity(text,c,cast)||/[a-zA-Z@#*_]|[：:]/.test(text))return '';
  // 允许「两边各自怎么说」。不能自编当事人的认底对白，也不能替尚未查验的册簿宣布答案。
  if(/[「‘“"]我|自认|亲口承认|坦承|供认|(?:母家|娘家|出身|家世|身世|门第|生父|生母)(?:本是|本为|原为|确系|原系|实乃|其实是|就是|确实是|确是|实为)/.test(text))return '';
  for(const sentence of text.split(/[。！？；]/)){
    if(/(?:册|簿|册子|名录|账本|卷宗)(?:上|中|里)(?:分明|明明|本就|根本|并|竟)?(?:有|无|没有|写明|写着|写的是|记载)/.test(sentence)&&
       !/称|声称|说|问|质疑|认为|坚称|据她|是否|有没有|是不是/.test(sentence))return '';
  }
  // 公开物名本身可以复现，未出示的细节、后手及私下的交换不能随稿发出。
  const key=line=>timelineTextKey(line).replaceAll(c.item,'');
  const prose=key(text);
  const hidden=[p.next,p.sign,...c.traces.map(t=>t.sign),...c.trail.map(r=>r.tip?.mark),
    ...(state.secrets||[]).filter(s=>cast.includes(s.who)&&!s.used).map(s=>s.text)];
  const move=p.approach||p.move;
  if(p.why&&!c.stake.includes(p.why))hidden.push(p.why);
  if(['设局','要挟','毁证','逼险','私请'].includes(move))hidden.push(p.act);
  if(['结盟','策反'].includes(move))hidden.push(...p.act.split(/[，。]/).filter(part=>/许|酬|报|换|偿|答应|替她|帮她|事后/.test(part)));
  if(hidden.some(line=>typeof line==='string'&&line.split(/[，。]/).some(part=>{const mark=key(part);return mark.length>=4&&prose.includes(mark)})))return '';
  return /[？?]$/.test(text)?text:text+'。';
}
function courtPublicLeadText(c,p,move,a,b,w,first){
  // 递帖后的私虑偶尔和公开请求连在一起。只保留私虑前完整的邀约，仍逐项核对人物、物件和进度。
  const offer=move==='试探'||move==='私请';
  let raw=p.news;
  if(offer&&typeof raw==='string'){
    const start=raw.search(/[。；，](?:却恐|暗自担心|心里|心中|[^，。；]{2,6}忌被问)/);
    if(start>0&&/请|递|送|求|联名|共署/.test(raw.slice(0,start)))raw=raw.slice(0,start);
  }
  const text=courtPublicDraft(raw,c,p,94);
  // 略称、职位和争议本身都可用来核对是哪件事。只说“二人不和”不算交代缘由。
  const subject=c.stake.replaceAll(a,'').replaceAll(b,'').replace(/谁能|能否|如何|是否|谁来|两人|两宫/g,'');
  const linked=text.includes(c.item)||c.item.length>=3&&text.includes(c.item.slice(-2))||
    Array.from({length:Math.max(0,subject.length-1)},(_,i)=>subject.slice(i,i+2)).some(k=>text.includes(k));
  // 「要查清」是当众的要求，「查清了」却是已经有结论。两者不可混写。
  const events=text.replace(/(?:想|要求|要|请|欲|求|为|能否|希望|打算|须|需|务必|坚持|可以|能|足以|用来)(?:查明|查清|查出|查到)/g,'');
  if(!text||!text.includes(a)||first&&!text.includes(b)||!linked||COURT_NEWS_PREMATURE.test(text)||
    !/要|想|盼|请|查|争|愿|求|保|肯|抢|让|护|怕|推|呈|须|为|不许|不认|质疑|拦|主张|认为|坚持|反对|打算|力荐|不服|不允|不同意|不让|不信|担心|急着|求见|另议|指控|拿出|索回|核对/.test(text)||
    /对簿|争的是「|按下不表|已经|终于|当场签|签了|已签|愿意为|答应了|同意了|拒绝了|拒交|退回了|未允|已允|允诺|联名作保|已同意|已署|答应替|已联名|决定支持|改了口|得以|如愿|失去资格|查出|查清|查到|揭开|核实了|查获|当场抓|已查|查明|证据确凿|凶手|病危|昏倒|救治|封存了|已被|逼得|逼她|真凶|御前裁定/.test(events))return '';
  const secret=['设局','要挟','毁证','逼险'].includes(move);
  if(secret&&/下手|动过|动手|改动|涂改|伪|偷|假造|调换|换掉|藏起|夺走|烧毁|毁去|掩盖|扣下|威吓|恐吓|以此逼|不然|否则|逼|藏入|改写|添上|药里|阻拦|强迫/.test(text))return '';
  if(move==='结盟'||move==='策反'){
    if(!w||p.spokenSupport&&/签字|担保|作保|联名|署名|签名|具保|画押|具名/.test(text))return '';
    const roles=text.replaceAll(a,'甲').replaceAll(b,'乙').replaceAll(w,'丙');
    if(/甲[与和同、及]乙.{0,4}(?:请|邀|求|委托)|乙[与和同、及]甲.{0,4}(?:请|邀|求|委托)|联手|结盟|串联|携手|已作保|当场担保|同意|达成|答应|拒绝|不肯签|不愿签|未签|代签|签字为证|作证|作了保|收下|共同署名/.test(roles))return '';
    // 「请某人签字」可以出现在来由里。「某人签字」必须等到选中对应的结果。
    for(const part of roles.split(/[，。；！？]/)){
      if(!/担保|作保|签字|联名|签名|署名|拒签/.test(part))continue;
      if(!/请|求|邀|托|想让|要让|希望|找|劝|盼|想拉|甲要丙/.test(part)||
         /丙(?:便|就|也|已|当场|点头|愿意|愿|肯|不愿|拒绝|不肯|拒)(?:替|为|给|签|联|署|作保|担保)/.test(part))return '';
    }
    // 乙可以要求查账，不能变成邀丙署名的人，丙也不能反过来请甲作保。
    if(/乙[^，。；甲丙]{0,6}(?:请|邀|求|找|托|让|命|要|希望|盼|劝)[^，。；甲乙]{0,10}丙|丙(?:想|又|来|反|希望|打算|要){0,2}(?:请|邀|求|找|托|让|命)甲|甲(?:想|又|来|反|希望|打算|要){0,2}(?:请|邀|求|找|托|让|命)乙|(?:替|给|为|帮)乙.{0,6}(?:签字|担保|作保|联名)/.test(roles))return '';
  }
  // 递到手还没有轮到收件人表态。「不肯独自担责」交代顾虑，「不肯签」却抢答了。
  if(offer&&
    /御前已|面圣|已呈|亲呈|递交御前|上呈御前|帝前|圣上已|收下|拒收|退回|拒签|拒绝|回绝|婉拒|应允|答应|同意|(?:不肯|不愿|不允|不答应|拒|愿意|肯了)(?:[，。；！？]|签|联|署|替|帮|出面|应下|相助)/.test(text))return '';
  if(move==='争取'&&/联名|同署|联署|请托|代呈/.test(text))return '';
  if(['退让','翻案','取证','告发'].includes(move)&&/翻案了|补署|已验|被查|撤了|撤回了|撤下了|签字|作证|已交|已呈|主谋|坐实|说谎|承认/.test(text))return '';
  return text;
}
// 结果分句和前文分开核对。不能把「答应担保」写成已经作证，也不能让一次陈情变成获准。
function courtPublicEnding(c,p,move,a,b,w,success){
  if(!w||p.spokenSupport||!['结盟','策反'].includes(move))return '';
  // 回话在签或不签处落笔。模型偶尔又加一句「称原件已毁」之类的由头，不能作为新事实。
  const response=success?p.ifSigned:p.ifRefused;
  if(typeof response!=='string')return '';
  let reply=response.split(/[，。；](?=称|还说|又说|声称|解释说)|[，。；]?(?:并称|并说|又称|还声称|又声称)/)[0];
  if(!success){
    const cut=reply.search(/(?:拒签|签字|作保|担保)[，；]/);
    if(cut>=0)reply=reply.slice(0,cut+2);
  }
  const text=courtPublicDraft(reply,c,p,55).replace(/(怕(?:受|被)?牵连)(?=拒绝|拒签)/,'$1，');
  if(!text||!text.startsWith(w)||
    /作证|证词|查证|核查|查出.*了|承认|得证|失去|入宫|代签|已由|已交|已转|已毁|已呈|已被|作伪|伪证|抵罪|定罪|口供|陈词|代呈|改口指|已按|转交|上缴|销毁|作质|被封|供出|签押|谎言|拿出|真相|官职|赏|处置|被迫|公开|暴露|揭发|泄露|外泄|得保|传出|被查|担不了|结案|交由|放弃|指使/.test(text))return '';
  const answer=text.slice(w.length).replaceAll(a,'甲').replaceAll(b,'乙').replaceAll(w,'丙');
  // 上一句必须写明是谁相求。答句也可以只说经手人愿签或拒签，不必重复所有人名。
  if(answer.includes('甲')){
    if(!/(?:替|为|给|帮)甲[^，。乙丙]{0,10}(?:担保|作保|具保)|(?:担保|作保)甲/.test(answer))return '';
  }else if(!/签字|签了字|签名|署名|拒签|不签/.test(answer)||answer.includes('乙'))return '';
  if(/(?:为|替|支持|帮|站在|给)乙|甲替丙|乙.{0,5}(?:说谎|担责|解释|受问|签字|担保)/.test(answer))return '';
  const denied=/拒|推辞|退回|不肯|没肯|不愿|未能|不敢|未签|没签|不签|不作保|不再|婉谢/;
  if(/^(?:若|倘|要是|如果|如若|万一|可能|或许|想要|决意|打算|准备)/.test(answer))return '';
  if(!success)return /(?:拒|推辞|不肯|没肯|不愿|未能|不敢|未|没|不|婉谢)[^，。；]{0,10}(?:签|担保|作保|署名|具保)/.test(answer)&&
    /牵连|责任|担责|风险|卷入|连累|担心|另找|另寻|无人|独自/.test(answer)&&
    !/签了|已签|已联名|签下|答应|转而支持|担保后|作保后/.test(text)?text:'';
  if(move==='结盟'&&answer.includes('乙')||/(?:^|[，。])[甲乙](?:也|还|就|须|得|应|要|会|将){0,4}(?:出面|承担|受问|负责|解释|担责|被追问)/.test(answer))return '';
  if(denied.test(text)||!/签|署名|具名/.test(answer)||!/若|一旦|倘|日后|万一|将来|如有|要是/.test(text)||
     !/担责|负责|受问|追问|牵连|一同.{0,6}问|解释|承担|担.{0,2}责任/.test(text)||
     move==='策反'&&(!/改|转/.test(text)||/撤/.test(text)))return '';
  // 前一句往往连着两个人名。「她也要解释」点明是签字的经手人。
  return text.replace(/([，。；])她(?=(?:也|还|就|须|得|应|要|会|将|同样|一并|当场|出面){0,6}(?:被追问|受问|担责|承担|负责|解释|说明))/g,'$1'+w);
}
function courtMoveDispatch(c,p,move,success,impact,prefix,first){
  const a=npcLifeName(p.pair.a),b=npcLifeName(p.pair.b),handler=courtHandler(c),w=handler?npcLifeName(handler):'';
  const preliminary=courtPublicLeadText(c,p,move,a,b,w,first);
  const ending=courtPublicEnding(c,p,move,a,b,w,success);
  const bond=move==='结盟'||move==='策反';
  let lead=preliminary;
  const request=p.spokenSupport?/说话|说句|说情|声援|帮腔|相助/:/作保|担保/;
  if(bond&&first&&w&&lead.includes(w)&&!lead.includes('经手')&&!lead.includes(c.item))
    lead=c.item+'由'+w+'经手。'+lead;
  if(!lead&&first)lead=courtPublicOpening(c,move,a,b,w,p.spokenSupport);
  else if(bond&&(!lead.includes(w)||!request.test(lead))){
    lead+=courtBondRequest(c,move,a,w,first&&!lead.includes(w),p.spokenSupport);
  }else if(first&&w&&!lead.includes(w))lead+=c.item+'由'+w+'经手。';
  // 公开陈情只取当面所求，不能把私许的报酬也当成众人所知。
  const ask=move==='争取'&&p.act.split(/[，。](?:许|承诺|事成|若|以|私|答应|换取)/)[0];
  if(ask&&!/当面|当庭|当众|上呈|请见|递[交了上]|面陈|上书|奏请|面圣/.test(lead)&&
    !/内情|主谋|受贿|谋害|心想|密信|悄声|低声|联名|联署|署名|对方|对手/.test(ask)&&
    /当面|当庭|当众|公开|御前|呈|上书|递帖|面陈|面圣|奏请|先见皇帝/.test(ask))lead+=courtPublicDraft(a+ask,c,p,62);
  // 明面上出现的异样能解释这回为何要复验。别把没拿出来的手脚、私约或另一种答复带上。
  if(!bond&&p.seen&&lead.length+p.seen.length<=125&&
    (!preliminary||move==='设局'||move==='要挟')&&
    !courtPlanSame(lead,p.seen)&&!courtPlanSame(impact,p.seen))
    lead+=courtPublicDraft(p.seen,c,p,48);
  // 稿子已点明把联名文书递给了谁时，直接接她收下或退回的结果，避免像是又送了一份。
  if(move==='试探'&&/联名|联署|共署|同署|会签/.test(preliminary)&&
    /甲[^。乙]{0,12}(?:递|送|交)[^。乙]{0,13}(?:给|至|到)乙/.test(preliminary.replaceAll(a,'甲').replaceAll(b,'乙')))
    impact=impact.slice(impact.indexOf('。')+1);
  // 拒签只说明她的态度。如果没交代谁因此吃亏，补回本次真实的影响。
  const consequence=ending&&!success&&!/另找|另寻|独自|失了|少了|不得不|仍站在/.test(ending)?impact.slice(impact.indexOf('。')+1):'';
  const end=prefix+(ending||impact)+consequence;
  const report=preliminary&&ending?(!prefix&&!consequence&&lead===preliminary?'模型撰写':'模型写来由和答复'):
    preliminary?'模型写来由':ending?'模型写答复':'据实简述';
  return {notice:lead+end,report,breakAt:lead.length};
}

function courtMoveOutcome(c,p,roll){
  const {a:id,b:rival}=p.pair,move=p.approach||p.move,side=courtSide(c,id);
  const a=npcLifeName(id),b=npcLifeName(rival),handler=courtHandler(c),w=npcLifeName(handler);
  const solid=courtNeedsDrawing(c),copy=solid?'验样图':'副本';
  const first=!c.step,secret=['要挟','设局','毁证','逼险'].includes(move);
  const old=courtEvidence(c,rival),mine=courtEvidence(c,id);
  const plus=courtVoice(c,id)-courtVoice(c,rival),favor=courtTie(handler,id)-courtTie(handler,rival);
  const warning=c.moves.warn===rival&&!c.warnUsed;
  // 掷的是争取支持、遮掩手脚能否奏效。处罚只看立过的案和可相互印证的凭据。
  const reception=48+courtTie(rival,id)+(/温厚|宽厚|温和|心软|大气/.test(npcTraits(state.npcs[rival]).join(''))?16:0);
  const asking=move==='试探'||move==='私请';
  const chance=warning?0:Math.min(92,Math.max(12,asking?reception:58+plus+(move==='结盟'||move==='策反'?favor:0)));
  const opposed=['试探','私请','争取','设局','要挟','结盟','策反','毁证','逼险'].includes(move);
  const success=!opposed||!warning&&roll<chance;
  const gain=(who,n)=>c.edge[courtSide(c,who)]+=n;
  let trace,tip,impact='',notice='',title=move,close=false;
  if(move==='试探'){
    gain(success?id:rival,1);
    impact=a+'把联名的呈词递给了'+b+'。'+(success?b+'收下了呈词，却没立刻落笔，下旬才肯给准话。':
      b+'看过呈词便退了回来，已经知道'+a+'要向御前求什么。');
  }else if(move==='私请'){
    gain(success?id:rival,1);
    impact='收件簿上记着，'+c.item+'曾送到'+b+'处。'+(success?b+'留了下来，没说肯不肯帮忙。':
      b+'看后便退了回来。')+'两宫都还没递到御前。';
  }else if(move==='争取'){
    if(success)gain(id,2);
    else gain(rival,1);
    if(c.firstSpeaker){
      impact=success?'御前把两份呈词摆在了一处，命'+b+'逐条答复'+a+'的异议。':
        a+'的补呈被原封退回。御前仍只留着'+npcLifeName(c.firstSpeaker)+'先前的说法。';
    }else{
      c.firstSpeaker=success?id:rival;
      impact=c.step===1&&['试探','私请'].includes(c.trail[0].title)?
        (success?a:b)+'抢先递了帖子，御前要先听她讲'+c.item+'的来历。':
        success?a+'争得先陈情的机会，'+b+'的呈词被压到了后面。':
        b+'抢先把异议递到了御前，'+a+'只得另寻门路。';
    }
  }else if(move==='结盟'||move==='策反'){
    if(success){
      if(c.ally===rival){
        gain(rival,-1);changeCourtTie(handler,rival,-14);
      }
      changeCourtTie(handler,id,10);c.ally=id;c.spokenSupport=!!p.spokenSupport;
      gain(id,2);
    }else{
      changeCourtTie(handler,id,-6);gain(rival,1);
    }
    impact=courtBondResult(a,b,w,move,success,c.firstSpeaker,p.spokenSupport);
  }else if(move==='取证'){
    old.checked=true;
    if(old.collateral)changeCourtTie(old.collateral,rival,-8);
    gain(id,2);
    tip=courtCaseTip(c,old,true);
    impact=c.moves.protect&&c.protectedAt>=old.index?
      a+'取来你封存的'+copy+'，对着'+c.item+'核过一遍，收件处也在验单上盖了印。':
      old.check?a+old.check+'，留下了可供复验的'+copy+'。':
      a+'把'+c.item+'和收件时的记档对了一遍，留下了可供复验的'+copy+'。';
  }else if(move==='告发'){
    c.claim={index:old.index,by:id,against:rival};
    impact=a+'呈词指'+b+courtAllegation(old)+'。御前只收下呈词，限下旬对验'+c.item+'。';
  }else if(move==='议和'||move==='退让'){
    if(move==='议和'){
      changeCourtTie(id,rival,18);
      impact=courtInvitation(c)?a+'补上了名字，与'+b+'联名陈情。日后若有问话，两人一同承担。':a+'与'+b+'各自撤回了呈词，约定往后共同出面。';
    }else{
      changeCourtTie(id,rival,5);gain(rival,2);
      impact=courtPrivatePlea(c)?a+'交还了'+c.item+'，愿意成全'+b+'先去面陈。'+b+'欠下了这份人情。':
        a+'让出了陈情的机会，'+b+'得以独自面陈。';
    }
    close=true;
  }else if(move==='毁证'){
    if(success){
      mine.lost=true;
      gain(id,1);
      impact=c.item+'少了关键一处，原先的记号无法复验。';
    }else{
      mine.checked=true;gain(rival,2);
      tip=courtCaseTip(c,mine,true);
      impact='有人试图拿走'+c.item+'，被当值的人拦下。原件已经另存。';
    }
  }else if(secret){
    trace=courtTrace(c,p);
    if(success){
      gain(id,move==='设局'?3:2);
      if(move==='逼险'){
        c.hazard={by:id,victim:rival,index:trace.index};
        const scene=/长跪|罚跪|跪/.test(p.act)?'跪得太久，起身时昏了过去':
          /雪|受冻|封冻|受寒|寒风/.test(p.act)?'受了寒，身上烧得滚烫':
          /烈日|曝晒/.test(p.act)?'在日头下昏倒了':/久候/.test(p.act)?'等到天黑，起身时一头栽倒':'在争执中病势骤急';
        impact=b+scene+'。再拖过这一旬，恐怕就救不回来了。';
      }else if(move==='要挟'){
        if(c.ally===rival){c.ally=null;delete c.spokenSupport}
        changeCourtTie(handler,id,-10);
        impact=w+'不肯再替'+b+'说明'+c.item+'的来历。'+b+'只好另找人替她说话。';
      }else impact=p.trick?.dispute||b+'的说法和'+c.item+'对不上了。她请人再验，却被挡在了门外。';
    }else{
      trace.checked=true;
      gain(rival,2);
      impact=move==='要挟'?w+'没有改口，把最初的收件记录交给了'+b+'。'+b+'有了凭据，可以要求复验'+c.item+'。':
        move==='逼险'?b+'身边的人觉出不对，连忙把她护了回去。当值人也记下了时辰。':
        b+(solid?'当场要求给'+c.item+'画样存证':'当场要求另存一份'+c.item)+'。两份记载对不上，'+b+'便有了反驳的凭据。';
    }
    tip=courtCaseTip(c,trace,trace.checked);
  }
  // 预写的结尾不能冲掉主控示警、改投他人、退回上回邀约等在实际结算时才知道的事。
  const settled=impact;
  if(p.collateral){
    const kin=state.npcs[handler].faction&&state.npcs[handler].faction===state.npcs[rival].faction?'同系的':'与她交好的';
    impact=c.item+'牵出'+w+'，'+kin+b+'也出面为她分辩。'+impact;
    changeCourtTie(handler,rival,5);
    if(trace.checked)changeCourtTie(handler,id,-8);
  }
  if(!tip&&!secret&&!close&&!c.claim&&!old)tip=courtQuietTip(c,p);
  const touched=opposed&&warning;
  if(touched){c.warnUsed=true;impact='你事先递过话，'+b+'有了防备。'+impact}
  // 收件之后另谋出路，也要交代上一旬那份呈词的去向。警信只挡这一次，不替两宫立永久的仇。
  if(id===c.victim&&courtInvitation(c)&&move!=='议和'){
    const held=courtHoldReply(c);
    if(held)c.warnUsed=true;
    impact=(held?'你递去的警信赶在落笔前送到，':'')+a+'把呈词退还给'+b+'，没在上面署名。'+impact;
  }
  if(id===c.victim&&courtPrivatePlea(c)&&move!=='退让'){
    const held=courtHoldReply(c);
    if(held)c.warnUsed=true;
    impact=(held?'你的警信送到后，':'')+a+'没应下'+b+'的请托。'+impact;
  }
  if(!close)changeCourtTie(id,rival,asking&&success?4:secret?-10:move==='告发'?-8:-4);
  const tie=courtTie(id,rival);
  const prefix=impact.slice(0,impact.length-settled.length);
  const bulletin=courtMoveDispatch(c,p,move,success,settled,prefix,first);
  notice=bulletin.notice;
  c.step++;
  c.last=id;
  const intent=p.next?(p.next.startsWith(a)?'':a+(/^(?:若|倘|如|一旦|等到)/.test(p.next)?'打算，':'还想'))+
    p.next.replace(/^(?:她)?(?:打算|想|企图|意欲|计划|准备)/,''):'';
  const origin=first?c.reason:'';
  const cause=p.grounded?(first?'':p.why+'。'):(p.why.startsWith(a)?'':a+'的打算是')+p.why+'。';
  const fact=origin+cause+a+p.act+'。'+impact;
  // 未具名的手脚不可单凭后台知道是谁，就替她的档案补上一笔。
  const about=[id,rival,handler].filter(x=>x&&notice.includes(npcLifeName(x)));
  if(!about.length)about.push(...[c.actor,c.victim].filter(x=>c.trail.some(r=>r.notice&&r.heard!=null&&r.about.includes(x))));
  const row=courtBeat(c,title,fact,close?null:courtCurrentNext(c,asking&&success?move:''),notice,about,{
    by:id,against:rival,why:p.why,act:p.act,seen:p.seen,impact,intent,tip,spokenSupport:p.spokenSupport||undefined,report:bulletin.report,breakAt:bulletin.breakAt,
    source:p.local?'局势':'谋划',fallback:p.local,adopted:p.adopted,follow:p.follow,grounded:p.grounded,odds:opposed?chance:undefined,success,edge:c.edge.slice(),tie
  });
  if(close&&move==='退让'){
    c.leader=rival;
    const note=rewardCourtPosition(rival,id);
    row.fact+=note;
    row.impact+=note;
  }
}
// 过场表演不直接执行提案。只在本旬实际收束时重验当事人和在场凭据。
function resolveCourtPlan(book){
  const d=book.deliberation,turn=state.turn||0;
  delete book.deliberation;
  if(!d||d.turn!==turn||state.butterflyEnd)return;
  let c=d.id&&courtCurrents().find(x=>x.id===d.id);
  if(d.review){
    const pair=courtReviewChoices(c);
    if(!pair||c.trail.length!==d.revision||courtCurrents().some(x=>x.closed==null))return;
    d.pairs=[{...pair,preference:d.pairs[0]?.preference}];
    const checked=checkCourtPlan(d.proposal,d,c);
    const choice=checked.reject?courtLocalPlan(d,c,d.reason||checked.reject):checked;
    if(choice)courtReviewOutcome(c,choice,d);
    return;
  }
  if(d.id&&(!c||c.closed!=null||c.inquest||c.claim||c.hazard||c.due>turn))return;
  if(!d.id&&(courtCurrents().some(x=>x.closed==null)||courtAftermathActive()))return;
  const stale=c&&d.revision!==c.trail.length;
  // 先固定发出时的行号。临时退场者从人选里消失，余下各行不能错位。
  d.pairs=d.pairs.map((p,i)=>({...p,line:i+1})).filter(p=>courtAvailable(p.a)&&courtAvailable(p.b)&&(!p.w||courtAvailable(p.w)));
  if(!d.pairs.length){if(c)stopCourtPlan(c);return}
  if(c)for(const p of d.pairs)p.moves=courtActions(c,p.a);
  else if(d.cast.filter(courtAvailable).length<3)for(const p of d.pairs)p.moves=p.moves.filter(m=>!['结盟','要挟'].includes(m));
  const checked=stale?{reject:'局中已有变化'}:checkCourtPlan(d.proposal,d,c);
  const p=checked.reject?courtLocalPlan(d,c,d.reason||checked.reject,checked.subject):checked;
  if(!p){if(c)settleCourtPlan(c);return}
  if(!c)c=courtOpenPlan(d,p);
  courtMoveOutcome(c,p,d.roll);
  c.trail.at(-1).channel=d.channel;
}

function rewardCourtPosition(won,lost){
  const winner=state.npcs[won],other=state.npcs[lost];
  const old=Number(winner.favor)||0;
  winner.favor=clamp01_100(old+3);
  const fear=npcFearOf(other,lost);
  applyIntrigueFearLoss(state,lost,3);
  return npcLifeName(won)+'宠爱 '+old+' → '+winner.favor+'，'+npcLifeName(lost)+'忌惮 '+fear+' → '+npcFearOf(other,lost)+'。';
}
function stopCourtPlan(c){
  const who=[c.actor,c.victim].find(id=>!courtAvailable(id));
  const notice=(who?npcLifeName(who)+'已不便出面，':'')+'两宫撤下「'+courtPublicStake(c)+'」的呈词。旧疑没有定论。';
  courtBeat(c,'中止',notice,null,notice,[c.actor,c.victim],{verdict:'指控未坐实'});
}
// 私下肯开口和肯到御前指认是两次决定。用同一套理由给结算、暗流账和私访。
function courtWitnessChoice(c,t){
  if(c.inquest?.signed&&c.inquest.signed===t.holder)return {who:t.holder,why:'追查时已经留下署名证词'};
  const w=courtHandler(c);
  const no=why=>({why});
  const yes=why=>({who:w,why});
  if(c.moves.silence)return no('你拦下了经手人');
  if(!w||w!==t.holder)return no('原来收件的人已不便出面');
  if(c.reopened&&c.moves.testify)return yes(c.reconsidered?'已补署证词，请求重审':'应你所请补署证词');
  if(c.moves.testify)return yes('你已说动她署名');
  if(c.ally===t.by)return no(c.spokenSupport?'先前替'+npcLifeName(t.by)+'说过话，不愿当面反驳她':'先前替'+npcLifeName(t.by)+'作了担保，改口也会牵连自己');
  if(c.ally===t.target)return yes(c.spokenSupport?'先前就替'+npcLifeName(t.target)+'说过话，这回也肯出面':'已和'+npcLifeName(t.target)+'约好共担风险');
  const loyalty=courtWitnessStance({actor:t.by,victim:t.target,witness:w,moves:c.moves});
  const brave=/果决|刚直|执拗|爽直|坚忍/.test(npcTraits(state.npcs[w]).join(''));
  const hostile=courtTie(w,t.by)<=-8;
  if(brave&&t.checked&&hostile&&t.move==='要挟')return yes('自己也受过要挟，如今有了留底，不愿再受制于人');
  if(brave&&t.checked&&c.inquest?.level===2)return yes('皇帝亲查，原件又已核过，她愿担下这句话');
  return loyalty.withheld?no(loyalty.withheld):yes('手里有最初的记档，也愿意出面');
}
function courtTestifies(c,t){return courtWitnessChoice(c,t).who||''}
// 抢一次出面、轮值、献艺的机会，初犯只撤这一次的请求。危及人身、身籍、钱粮及重犯仍走原处分。
function courtOpportunity(c){
  const text=c.stake||'';
  if(/身世|出身|保命|学籍|储|御医|军|钱粮|亏空|账目|印信|死|谋害|毒|罪|病|药|冷宫/.test(text+c.item))return '';
  if(/挑进献的花样/.test(text))return '挑样';
  if(/借到当值的人手/.test(text))return '借班';
  if(/请安同到/.test(text))return '班次';
  if(/转呈御前/.test(text))return '转呈';
  if(/领席|献曲|选曲|试新曲|献艺|献礼|宴仪|献舞|进花|盆花/.test(text))return '呈献';
  if(/母家入宫|命妇入宫/.test(text))return '省亲';
  if(/面陈|陈情|进见|议事|先见/.test(text))return '进言';
  if(/荐|教习|试讲|轮值|当值|主持|照料|校勘/.test(text))return '推举';
  return '';
}
function courtOpportunityResult(c,first,other){
  return {
    挑样:first+'先挑定花样，等轮到'+other+'，案上只剩旁人挑过的几幅了。',
    借班:'换班的人先往'+first+'那里报到，'+other+'只得把自己的差事往后挪。',
    班次:'再到帘前，两边才要开口，里头先唤了'+first+'。'+other+'收住话，退后了半步。',
    转呈:'请托的帖子从'+other+'那里收回，这一回交由'+first+'转呈。',
    呈献:other+'的名签被摘下，'+first+'的名字留在了头一位。',
    省亲:'宫门送回的准入名册上，只有'+first+'所荐的命妇获准进宫，'+other+'所请未准。',
    进言:'传话的人折回门外，只请'+first+'先进去回话，'+other+'没能同去。',
    推举:other+'递的名单被发还。轮到商议人选时，先听'+first+'的主张。'
  }[courtOpportunity(c)]||first+'的呈词留在了御案上，'+other+'的却被发还。';
}
// 当场留下的原物和独立的经手证词（或事先封存的副本）缺一不可。
// 不能用模型新造的口供给旧案补证，也不能把同一条传闻反复相加。
// 初次争差失手只记驳回。再犯可撤牌，只有已有重处分才按屡犯考虑冷宫。
function courtPriorCensures(who){
  return (state.npcs[who].lifeArc?.censures||[]).filter(x=>x&&state.turn>=x.turn&&state.turn-x.turn<=12);
}
function courtVerdict(c,t,death=false){
  const choice=courtWitnessChoice(c,t),w=choice.who,m=c.moves;
  const testimony=t.holder?npcLifeName(t.holder)+(w?'出面作证':'未作证')+'。'+choice.why+'。':'';
  const intact=!t.lost&&!m.destroy;
  const copy=m.protect&&c.protectedAt>=t.index;
  const reference=courtProofCopy(c);
  const basis=copy?'你封存的'+reference+'与原件相合':w?(m.testify&&!c.reconsidered?'应你所请，':'')+npcLifeName(w)+
    (c.inquest?.signed?'交过的记档与署名证词相符':'交出了收件时的记档，当面指认'):'';
  const proof=!!(intact&&basis&&courtAvailable(t.by)&&(t.checked||copy));
  const finding='复验'+c.item+'，经手人提过的那一处已经核实。'+t.sign;
  const name=npcLifeName(t.by);
  const unknown=death?npcLifeName(c.deceased)+'的死因仍未查明。':'';
  c.proven=proof;
  const about=[t.by,t.target,w].filter(Boolean);
  if(!proof){
    const why=!intact?c.item+'已不能对验':!basis?(m.silence?'你拦下了经手人':'无人肯当面指认')+'，单凭'+c.item+'不能定罪':
      !courtAvailable(t.by)?name+'已经不能出面对质':'现有凭据未核实';
    if(!death&&!c.reopened&&intact&&t.holder&&t.checked&&!basis&&!m.silence&&!m.testify&&courtAvailable(t.by))
      c.held={index:t.index,why:choice.why};
    const text=why+'。此事暂且封卷，未给任何人定罪。'+unknown;
    courtBeat(c,'悬案',testimony+text,null,text,about,{testimony,ruling:why+'。',impact:text,verdict:'指控未坐实'});
    return;
  }
  const prior=courtPriorCensures(t.by),repeat=prior.length>0;
  const cold=death&&t.move==='逼险'||prior.some(x=>!x.minor)&&courtTie(t.by,t.target)<=-24;
  const minor=!death&&!repeat&&!c.reopened&&t.move==='设局'&&courtOpportunity(c)&&
    !c.traces.some(x=>x.by===t.by&&x.move!=='设局')&&!/诬告|谋害|死罪|毒|重伤|私通|纵火|偷盗/.test(t.act);
  let penalty;
  if(minor){
    c.leader=t.target;
    const arc=state.npcs[t.by].lifeArc??={};
    arc.censures=[...(arc.censures||[]),{arc:c.id,turn:state.turn,minor:true}].slice(-4);
    penalty='本次所请被驳回。'+rewardCourtPosition(t.target,t.by).replace(/。$/,'');
  }else penalty=courtPunish(c,t.by,cold);
  const old=repeat?'此前已有处分，':'';
  const target=npcLifeName(t.target);
  const deed=t.act.replaceAll('对方',target).replaceAll('对手',target).replace(/逼她(?=在|去|冒|跪|到|赴|赶|带|前往)/,'逼'+target);
  const verdict=name+'曾'+deed+'，'+old+(minor?'这回的请求被驳回。'+courtOpportunityResult(c,target,name):cold?'奉旨迁入冷宫。':'被撤牌三旬，不得再领宫务。')+unknown;
  const text=basis+'。复验'+c.item+'，'+t.sign+'。'+verdict;
  c.guilty=t.by;
  const ruling=(copy?'封存的'+reference:'收件记档与当面证词')+'和原件互相印证，查实了'+name+'曾'+t.move+'。'+
    (cold&&death?'人在逼迫之下出事，按重案论处。':cold?'短期内再犯，且积怨已深，从重论处。':'')+unknown;
  const impact=name+'因'+t.move+'受处分。'+penalty+'。'+unknown;
  courtBeat(c,minor?'驳回':cold?'冷宫':'失势',testimony+ruling+penalty+'。',null,text,about,
    {testimony,ruling,penalty,impact,proofKey:'trace-'+t.index,confirmed:finding+'。',verdict:'指控已查实',breakAt:text.length-verdict.length});
}
function settleCourtPlan(c){
  if(c.claim){
    const t=c.traces.find(r=>r.index===c.claim.index);
    if(t){courtVerdict(c,t);return}
  }
  const trace=c.traces.findLast(t=>!t.lost&&(t.checked||c.moves.protect&&c.protectedAt>=t.index));
  if(trace&&!c.moves.destroy){
    const text=npcLifeName(trace.target)+'把'+c.item+(c.moves.protect?'和你留下的'+courtProofCopy(c):'')+'呈到了御前，指'+npcLifeName(trace.by)+courtAllegation(trace)+'。御前要验过原件，再听经手人作证。';
    c.claim={index:trace.index,by:trace.target,against:trace.by};
    courtBeat(c,'告发',text,'对验'+c.item+'与证词',text,[trace.target,trace.by]);
    return;
  }
  const diff=c.edge[0]-c.edge[1],top=diff>0?c.actor:c.victim,other=courtOpponent(c,top);
  const tie=Math.abs(diff)<2;
  const name=npcLifeName(top),b=npcLifeName(other);
  const why=c.moves.destroy?'你动过的'+c.item+'无法对验。':c.moves.silence?'经手人始终没能出面。':'';
  const text=why+'「'+courtPublicStake(c)+'」有了回音。'+(tie?'两宫都没能说服对方。御前退回了两边的呈词。':
    (c.ally===top&&courtHandler(c)?npcLifeName(c.witness)+'替'+name+(c.spokenSupport?'说了话。':'签字担保。'):'')+courtOpportunityResult(c,name,b));
  if(!tie)c.leader=top;
  const effect=tie?'':rewardCourtPosition(top,other);
  courtBeat(c,tie?'相持而散':'占先',text+effect,null,text,[top,other,c.ally===top&&courtHandler(c)]);
}
function tickCourtHazard(c){
  const h=c.hazard,patient=state.npcs[h.victim],v=npcLifeName(h.victim);
  const trace=c.traces.find(t=>t.index===h.index);
  const ally=courtHandler(c),canSave=ally&&c.ally!==h.by&&
    (c.ally===h.victim||courtWitnessStance({actor:h.by,victim:h.victim,witness:ally,moves:c.moves}).rescue);
  const guarded=c.moves.warn===h.victim&&!c.warnUsed||c.moves.rescue;
  const survived=guarded||canSave||courtAftermathActive()||
    (hiddenFormulaVitality(patient,h.victim)>=70&&courtVoice(c,h.victim)>=courtVoice(c,h.by)+8);
  if(survived){
    const reason=guarded?(c.moves.rescue?'你请来的太医及时赶到':'你递过警信，'+v+'提前留了太医'):
      canSave?npcLifeName(ally)+'带人赶来救护':'太医救治及时';
    if(canSave)changeCourtTie(ally,h.victim,12);
    trace.checked=true;
    c.claim={index:h.index,by:h.victim,against:h.by};
    delete c.hazard;
    const text=reason+'，'+v+'转危为安。她一醒来便指认'+npcLifeName(h.by)+'，要求当面查验'+c.item+'。';
    courtBeat(c,'告发',text,'核查当日经过',text,[h.victim,h.by,canSave&&ally]);
  }else{
    markNpcVitalityDeath(h.victim,patient,c);
  }
}
function openCourtInquiry(c,id){
  c.deceased=id;
  const v=npcLifeName(id),t=c.traces.find(x=>x.index===c.hazard.index);
  const notice=v+'猝然薨逝。太医赶到时，已来不及救了。与「'+courtPublicStake(c)+'」有关的呈词暂时封存，死因未定。';
  courtBeat(c,'薨逝',npcLifeName(t.by)+'曾'+t.act+'。'+v+'病危时没能及时获救，死因待查。','复核当日经过',notice,[id]);
}
function tickCourtInquiry(c){
  const q=c.inquest,dead=c.deceased,v=npcLifeName(dead),w=courtHandler(c);
  const t=c.traces.find(x=>x.index===c.hazard.index);
  const subject=[dead,w].filter(Boolean),office=['太医院','尚宫局','皇帝'][q.level];
  if(!q.step){
    q.step++;
    const text=office+'过问'+v+'的死讯，'+(q.level===2?'命人分头封存当日的医案和'+c.item:q.level?'要核对'+c.item+'送达的时辰':'要复核最后一张脉案')+'。'+
      (w?npcLifeName(w)+'经手过'+c.item+'，也被传去问话。':'');
    courtBeat(c,'过问',text,'调取收件记录',text,subject,{tip:courtCaseTip(c,t)});
    return;
  }
  if(q.step===1){
    q.step++;
    q.verified=!c.moves.destroy&&!t.lost&&!!(q.level||c.moves.protect);
    if(q.verified)t.checked=true;
    const publicText=q.verified?(c.moves.protect?'你留下的'+courtProofCopy(c)+'也交了上去。':'')+
      office+'已拿到'+c.item+'最初的记档，重问'+v+'病发前见过谁。':
      v+'病发前的情形，几份供词对不上。'+c.item+(c.moves.destroy?'已无法验看。':'也不足以定案。');
    const tip=q.verified?courtCaseTip(c,t,true):null;
    courtBeat(c,'覆核',(tip?npcLifeName(tip.who)+'核对了原件，发现'+tip.mark+'。':'')+publicText,q.level===2&&q.verified?'查谁经手':'覆奏存疑',publicText,subject,{tip});
    return;
  }
  if(q.level===2&&q.verified&&q.step===2){
    q.step++;
    const testimony=courtTestifies(c,t);
    if(testimony)q.signed=testimony;
    const text=office+'又调来了'+v+'病发当日的出入记录。'+(testimony?npcLifeName(testimony)+'终于肯署名作证。':'经手处迟迟没有人肯署名。');
    courtBeat(c,'追查',text,'只裁查实的事',text,[dead,testimony]);return;
  }
  if(q.verified&&(q.level===2||c.moves.protect)){
    courtVerdict(c,t,true);return;
  }
  const text=v+'的案卷封存。'+(q.verified?'只核清了'+c.item+'的来路。':'没有可供复验的实物。')+'死因存疑，未予定罪。';
  courtBeat(c,'悬案',text,null,text,[dead]);
}
function tickCourtConsequences(c){
  if(c.inquest){tickCourtInquiry(c);return}
  if(!courtAvailable(c.actor)||!courtAvailable(c.victim)){stopCourtPlan(c);return}
  if(c.hazard){tickCourtHazard(c);return}
  if(c.claim||state.turn>=c.limit||!courtResponses(c).length)settleCourtPlan(c);
}

function tickCourtRivalCase(){
  const book=npcLifeBook(),turn=state.turn||0;
  if(book.currentTick===turn)return;
  book.currentTick=turn;
  // 旧档保留已发出的约信、两位证人和原来的调查入口。新局不再到期指定品级最低者身故。
  if(book.rivalCase?.stage==='rivalry')tickLegacyCourtCase();
  const list=courtCurrents();
  for(const c of list){
    if(c.closed!=null||c.due>turn)continue;
    if(c.kind==='free'){tickCourtConsequences(c);continue}
    if(c.inquest){tickCourtInquest(c);continue}
    const out=[c.actor,c.victim].find(id=>!npcLifeEligible(id)||state.npcs[id].lifeArc?.pregnancy||state.npcs[id].secretFormulaEffects?.death);
    if(out){
      const fact=npcLifeName(out)+'已不便继续争持，原案搁下，卷中未定之罪不再追究。';
      courtBeat(c,'中止',fact,null,fact,[c.actor,c.victim]);
    }else if(c.kind==='seal')tickSealContest(c);
    else if(c.kind==='gate')tickGateContest(c);
  }
}
// 只在关掉实际展示的旬报、看见自己的行动结果、或听见知情人当场那句话后调用。
// 同一疑点在最初得知的日期原位订正。旧档没有这枚键的普通见闻不推测、不合并。
function hearCourtBeat(c,row,source,serial=xunSerial(state.time)){
  const tip=source==='私话'?row.tip:null;
  const event=tip||row;
  if(event.heard!=null)return false;
  const allegation=row.title==='告发'&&!tip;
  const proof=!allegation&&(!tip||!!tip.proof);
  const speaker=tip?npcLifeName(tip.who):'';
  const text=tip?speaker+'说，「'+(tip.quote||tip.line)+'。」':row.notice||row.fact;
  const storyKey=c.id+'/'+(event.key||c.trail.indexOf(row));
  const channel=tip?(proof?'亲述':'传闻'):source;
  const subjects=new Set(event.about);
  if(proof&&(event.key||event.proofKey)){
    for(const earlier of c.trail)if(earlier.tip?.key===(event.key||event.proofKey)&&earlier.tip.heard!=null)
      for(const id of earlier.tip.about)subjects.add(id);
  }
  for(const id of subjects){
    const n=state.npcs[id];if(!n)continue;
    if(n.known===false)unlockNpc(id,'听说');
    migrateNpcActivity(n);
    const log=n.activityByXun;
    const entries=Object.values(log).flat();
    const prior=entries.find(item=>item?.storyKey===storyKey);
    const entry={storyKey,source:channel,text,proof,speaker};
    if(c.kind==='free'){
      entry.subject=c.item;
      if(row.verdict&&!tip)for(const prev of entries){
        if(prev.storyKey?.startsWith(c.id+'/')&&prev.claim)prev.claim=row.verdict;
      }
      // 结案公报与早先听到的痕迹是两件事。给原传闻订正后仍保留独立的公报。
      const rumor=row.proofKey&&!tip&&entries.find(e=>e.storyKey===c.id+'/'+row.proofKey);
      if(rumor&&!rumor.proof)Object.assign(rumor,{proof:true,source:channel,earlier:rumor.earlier||rumor.text,
        corrected:fmtTime(),text:row.confirmed});
    }
    if(allegation)entry.claim='指控待核';
    if(!tip&&c.kind==='seal'&&['失势','悬印','中止'].includes(row.title)){
      const claim=entries.find(item=>item?.storyKey?.startsWith(c.id+'/')&&item.claim);
      if(claim)claim.claim=row.title==='失势'?'构陷已查实':'指控未坐实';
    }
    if(!prior)(log[serial]??=[]).push(entry);
    else if(!prior.proof&&prior.text!==entry.text){
      const update=proof?{corrected:fmtTime()}:{followed:fmtTime()};
      Object.assign(prior,entry,update,{earlier:prior.earlier||prior.text});
    }
  }
  event.heard=state.turn||0;
  return true;
}
function courtStoryText(text){
  if(!text||!courtCurrents().length)return false;
  if(courtCurrents().some(c=>c.kind==='free'&&(courtSubjectMention(c,text)||c.traces.some(t=>String(text).includes(t.sign)))))return true;
  return /请印书|协理印|骑缝底稿|议储|换页|值门簿|钥牌|急召|阻医|封门|误医|二更.{0,15}(?:叩|敲|开门|太医|医官)|(?:太医|医官).{0,15}(?:二更|三更)/.test(text);
}
function courtPrivateCue(who,choice='',opening=false){
  if(!courtCurrents().length||disguiseActive(state)||courtDetained()||state.butterflyEnd)return;
  const id=canonicalSceneWho(who);
  if(!npcLifeEligible(id)||state.npcs[id].known===false||!['close','ally'].includes(relTier(id).key))return;
  for(const c of courtCurrents().slice().reverse()){
    if(c.witness!==id||c.moves.silence||c.closed!=null&&state.turn-c.closed>1)continue;
    const row=c.trail.findLast(r=>r.tip?.who===id);
    if(!row||row.tip.heard!=null||state.turn-row.turn>3)continue;
    if(c.kind==='free'){
      if(c.trail.some(r=>r.tip?.heard!=null&&r.tip.key===row.tip.key&&(r.tip.proof||!row.tip.proof)))continue;
      if(!courtHandler(c)||!c.trail.some(r=>r.notice&&r.heard!=null&&r.about.includes(id))||
        c.moves.destroy||c.trail.some(r=>r.proofKey===row.tip.key&&r.heard!=null)||
        c.traces.some(t=>row.tip.key==='trace-'+t.index&&t.lost))continue;
    }
    if(row.tip.key==='splice'&&(c.proven||c.moves.destroy))continue;
    if(row.tip.key==='seal-proof'&&c.moves.destroy)continue;
    if(!opening&&!courtSubjectMention(c,choice)&&!/打听|近况|近来|内情|风声|后来|进展|案子|消息|线索|上回|上次|请印|花押|底稿|立储|议储|换页|急召|宫门|值门|薨|死因|身故|查到|有眉目|医案|三更|二更|那件事|那桩事/.test(choice)&&
       !String(choice).includes(npcLifeName(c.victim)))continue;
    const previous=c.trail.findLast(r=>r.tip?.heard!=null&&r.tip.who===id);
    return {c,row,previous:previous?.tip.quote||previous?.tip.line};
  }
}
function courtCueBrief(cue,opening=false){
  if(!cue)return '';
  const {c,row,previous}=cue,t=row.tip;
  const trace=c.kind==='free'&&c.traces.find(x=>t.key==='trace-'+x.index);
  const hesitant=trace&&!courtTestifies(c,trace)&&!c.moves.silence;
  const reluctance=hesitant?'她私下肯提一点，当众作证却有顾虑。可从语气或一个动作让人看出'+
    (c.ally===trace.by?(c.spokenSupport?'先前帮人说过话，怕被人说是反复无常':'自己曾签字担保，怕被追问'):state.npcs[t.who]?.faction&&state.npcs[t.who].faction===state.npcs[trace.by]?.faction?'怕牵连同系':'怕事后有人报复')+
    '，别说出疑犯或未公开的人名。':'';
  const topic=c.kind==='free'?'「'+c.item+'」'+(c.inquest?'涉及的身后事':''):npcLifeName(c.victim)+(c.inquest?'的身后事':c.kind==='gate'?'求医受阻':'的请印书');
  return '\n【私下见闻】'+npcLifeName(t.who)+'因'+t.why+'才知道这件事，和'+topic+'有关。'+
    (previous?'上次本人已对主控说过「'+previous+'」，只接下文。':'')+
    (opening?'确实私下接见时，可先流露这一桩心事。等候、拒见或有旁人在时一字不提。':'若主控打听此事，本人直接回应。')+
    '提及时由本人用 say 说出「'+t.line+'」，前后语气按性情写。'+(t.proof?'只证实这一点。':'保留传闻语气。')+
    reluctance+'不能推知其余内情或断定死因，不另报 npcRumor、npcActivity 或待办。';
}
// 校验最终显示的本人说话。模型可以换语气、断句；时辰和经手凭据不可缺，不能拿选项或结构化回报代替。
function courtSpokenFact(c,t,text){
  const speech=String(text||'').replace(/[（(][^）)]*[）)]/g,'');
  const lines=speech.split(/(?<=[。！？；!?])/u).filter(Boolean);
  const uncertain=/[?？]|并非|不是|未曾|没说|倘若|要是|假如|如果|并未|并无|没这回事|不曾|误传|谣言|不可信|作假|胡说|说错|不敢断定/;
  const secondhand=/听说|听闻|据说|传言|传闻|有人说|人家说|未核|不知真假|未必|好像|仿佛|似乎/;
  const inferred=/凶手|罪名|害死|下毒|暗算|定罪|主使|指使|查出是|就是她|可见|必是|肯定|认罪|猜的|猜测/;
  for(const line of lines){
    if(!uncertain.test(line)&&!inferred.test(line)&&(!t.proof||!secondhand.test(line))&&timelineTextKey(line).includes(timelineTextKey(t.line)))return t.line;
  }
  if(c.kind==='free'&&t.mark){
    // 允许换引语，保留原来的物上细节、传话层级和说话人。疑问、猜凶手或添新结论不入档。
    const key=s=>timelineTextKey(s).replace(/[2二](?=个|道|页|处|枚|粒|行|本|份|张|次|重|层)/g,'两');
    const mark=key(t.mark);
    for(let i=0;i<lines.length;i++){
      if(!key(lines[i]).includes(mark))continue;
      // 有人先交代消息从哪来，停一停再报数目。只拼紧邻的短引语，不能拿先前别的话充作来源。
      const intro=lines[i-1]||'';
      const linked=intro.length<=26&&/(?:提过|说的|说过|听说|听闻|告诉我的|亲耳听来的|查过|核过|验过|看过|见过|对过|比过)(?:的|了)?[。！!]$/.test(intro);
      const line=linked&&key(lines[i]).startsWith(mark)?intro+lines[i]:lines[i];
      if(line.length>82||uncertain.test(line)||inferred.test(line))continue;
      const firsthand=/(?:我|本宫|妾|臣妾|嫔妾|奴婢|亲自|亲手|亲眼).{0,14}(?:验|查|核|看|见|接过|比对|经手|发现|对过)/.test(line);
      const told=/听.{0,12}(?:人|女史|内侍|宫女|经手|收件|收存|当值|说|讲|提)|听说|听闻|传闻|据说|告诉我|同我说|跟我说|(?:女史|内侍|宫女|经手的人|收件的人)(?:说的|提过)/.test(line);
      if(t.proof?firsthand&&!told&&!secondhand.test(line):told&&!firsthand)return line.trim().replace(/[。！；!]+$/,'');
    }
    return '';
  }
  if(t.key!=='summons'||!c.inquest)return '';
  if(c.inquest.step>=2&&!c.inquest.verified)return '';
  const gate=c.kind==='gate';
  for(let i=0;i<lines.length;i++){
    const sentence=lines.slice(i,i+2).join('');
    if(uncertain.test(sentence)||t.proof&&secondhand.test(sentence)||/凶手|害死|谋害|谋杀|下毒|指使|认罪|定罪|罪证|一更|四更|五更/.test(sentence))continue;
    const words=sentence.replace(/[。！；!]+$/,'').trim();
    if(words.length>90)continue;
    const s=timelineTextKey(sentence);
    const knock=/(?:太医|医官).{0,9}二更.{0,7}(?:叩门|敲门|敲了门|叩了门|到了?门[口外前])|二更.{0,5}(?:太医|医官).{0,6}(?:叩|敲|到门)/.test(s);
    const received=/二更(?:已过|之后|过后|后|过了).{0,9}(?:收到|接到|送到).{0,4}急召|(?:收到|接到|送到).{0,4}急召.{0,7}(?:过了二更|二更已过)/.test(s);
    if(!t.proof){
      if(!/听|说|传|听闻/.test(s)||!/(?:跟诊|随诊|随行的|药童|医童)/.test(s))continue;
      if(gate?knock&&!/三更/.test(s):received)return words;
    }else{
      const records=/(?:两|二)(?:本|份|册|张)?(?:簿|册|记录)|门簿.{0,8}(?:医案|医簿|太医院)|(?:医案|医簿|太医院).{0,8}门簿/.test(s);
      const admitted=/三更.{0,10}(?:放行|放.{0,4}进|开门|开了门|让.{0,5}进|进门)/.test(s);
      if(records&&/核|比|对|都记|均记|皆记|相合|一致/.test(s)&&(gate?knock&&admitted:received))return words;
    }
  }
  return '';
}
function hearCourtCue(cue,lines){
  if(!cue)return false;
  const {c,row}=cue,t=row.tip;
  if(!courtCurrents().includes(c)||courtPrivateCue(t.who,'',true)?.row!==row)return false;
  for(const l of lines){
    if(l.who!=='npc'||l.rumor||canonicalSceneWho(l.name)!==t.who)continue;
    const quote=courtSpokenFact(c,t,l.text);
    if(!quote)continue;
    if(quote!==t.line)t.quote=quote;
    return hearCourtBeat(c,row,'私话');
  }
  return false;
}
// 只筛选喂给这场会面的副本。结案经过留在账上，不能因同一人在场就把所有旧公报再演一次。
function settledCourtContext(s,focus=''){
  const asked=timelineTextKey(typeof focus==='string'?focus:focus?.text||'');
  const muted=new Set(),closed=new Set(),open=new Set(),subjects=new Map(),askedConclusions=new Set();
  // 宫务标题可以带「之争」「一案」，当面常只提争点。去掉题尾后须仍有四字，避免吞掉同名节宴。
  const terms=words=>words.map(timelineTextKey).filter(k=>k.length>=3).flatMap(k=>{
    const key=k.replace(/(?:之争|一案|一事|之事)$/u,'');
    return key!==k&&key.length>=4?[k,key]:[k];
  });
  const mentions=words=>terms(words).some(k=>asked.includes(k));
  for(const c of courtCurrents(s)){
    const words=terms([c.item,c.stake,c.title]);
    if(c.closed==null){for(const w of words)open.add(w);continue}
    if(c.id)closed.add(c.id);
    // 主控可以回问自己听过的事，这时只给公开的最后进展。
    subjects.set(c,mentions(words));
    for(const w of words)muted.add(w);
  }
  for(const p of s.plots||[]){
    const keys=terms([p?.title]);
    if(p?.stage==='进行中')for(const key of keys)open.add(key);
    else if(p?.stage==='已兑现')for(const key of keys)muted.add(key);
  }
  for(const e of s.chronicle||[]){
    if(!e?.courtTopic||!['done','closed'].includes(e.courtStatus))continue;
    const keys=terms([String(e.text||'').match(/「([^」]+)」/)?.[1]]);
    for(const key of keys)muted.add(key);
    if(mentions(keys))askedConclusions.add(e);
  }
  for(const k of open)muted.delete(k);
  function keep(row){
    if(!row||askedConclusions.has(row))return true;
    if(row.storyKey&&[...closed].some(id=>String(row.storyKey).startsWith(id+'/')))return false;
    const line=typeof row==='string'?row:row.text||row.log||row.title||row.note||'';
    const key=timelineTextKey(line);
    for(const word of muted)if(key.includes(word))return false;
    return true;
  }
  return {keep,mentions,heard:(c,r)=>c.closed==null||subjects.get(c)&&r===c.trail.findLast(x=>x.notice&&x.heard!=null)};
}
function courtPublicEcho(s=state,scope=null,recall=null){
  const heard=courtCurrents(s).flatMap(c=>c.trail.filter(r=>r.notice&&r.heard!=null&&(!recall||recall.heard(c,r))&&
    (scope?scope.matches(c.actor,c.victim,r.about||[],r.notice):s.turn-r.turn<=2)));
  if(scope)heard.sort((a,b)=>(Number(a.turn)||0)-(Number(b.turn)||0));
  if(!heard.length)return '';
  const sick=courtCurrents(s).find(c=>c.kind==='free'&&c.hazard&&!c.inquest&&c.closed==null&&
    c.trail.some(r=>r.title==='逼险'&&r.heard!=null));
  const caution=sick?npcLifeName(sick.hazard.victim,s)+'还在病危中，此刻不能会客、赴宴或受召。':'';
  return '\n【六宫已闻】'+[...new Set(heard.slice(scope?-4:-2).map(r=>sceneNameNow(r.notice,s)))].join('')+caution+'只在本场相关时承接，勿添供词、定罪或另立待办。退场者只可追述。';
}
// 只读本次实际送出的自由行动。先裁定能触到谁、哪件东西；生成失败或放弃请求不落账。
function courtSubjectMention(c,text){
  if(!text||!c?.item)return false;
  const t=timelineTextKey(text);
  if([c.item,c.stake].some(s=>t.includes(timelineTextKey(s))))return true;
  const tail=timelineTextKey(c.item).slice(-3);
  const active=courtCurrents().filter(x=>x!==c&&x.closed==null);
  if(tail.length===3&&t.includes(tail)&&!active.some(x=>x.item?.endsWith(tail)))return true;
  // 用「那本账册」等有指代的简称时，只能指向眼前这一件。另一册、某宫的新册都不代办。
  if(active.length||c.closed!=null&&!c.held||/另一本|别的|另外|另一份|新的|其它|其他/.test(t))return false;
  const short=tail.slice(-2);
  if(!/^(?:账册|账本|名册|书信|手稿|奏折|印章|印信|收条|荐书|名帖|花名|画卷|画轴|字画|琴谱|棋谱|花谱|手书|底册|簿册|花押|宫牌|腰牌|令牌|契书|保结|医案|案卷|书稿|供词|手谕|信件|旧账|账簿)$/.test(short))return false;
  const stem=/^(?:账册|账本|账簿|旧账)$/.test(short)?'(?:账册|账本|账簿)':short;
  return new RegExp('(?:这|那|原来那|经手的|上回的|当日的)(?:本|份|一份|一本|封|方|卷|幅|张|枚|个|块|道|套)?'+stem).test(t);
}
// 玩家看到哪一步，行动的例子就只能用到哪一步的名字和实物。
function publicCourtLead(c,row){
  if(c?.kind!=='free'||c.reopened||!row?.notice||row!==c.trail.findLast(r=>r.notice))return;
  const m=c.moves,handler=courtHandler(c);
  const named=id=>id&&c.trail.some(r=>r.notice&&(r===row||r.heard!=null)&&r.about.includes(id));
  const w=named(handler)?handler:'';
  if(c.closed!=null){
    if(w&&courtReviewable(c,true))return {w,label:'可补证重审',review:true,example:'请'+npcLifeName(w)+'为'+c.item+'出面补证'};
    return;
  }
  const hurt=c.hazard&&!c.inquest&&named(c.hazard.victim)?c.hazard.victim:'';
  const who=named(c.victim)?c.victim:'';
  let example='',label='';
  if(hurt&&!m.rescue){
    label='这旬可救';example='立刻请太医去救'+npcLifeName(hurt);
  }else if(who&&courtPrivatePlea(c)&&!m.warn){
    label='可示警';example='给'+npcLifeName(who)+'递话，当心'+c.item+'，先别答应';
  }else if(who&&courtInvitation(c)&&!m.warn){
    label='可示警';example='给'+npcLifeName(who)+'递话，先别签'+c.item+'的联名呈词';
  }else if(!m.protect&&!m.destroy&&(!c.witness||w)&&(!c.inquest||c.inquest.step<2)){
    label='可留底';example='把'+c.item+(courtNeedsDrawing(c)?'画样封存，留好图样':'封存，留一份副本');
  }else if(w&&!m.testify&&!m.destroy&&!c.inquest?.signed&&['ally','close'].includes(relTier(w).key)){
    label='可劝作证';example='请'+npcLifeName(w)+'为'+c.item+'出面作证';
  }else if(who&&!c.claim&&!c.inquest&&!c.hazard&&!m.warn){
    label='可示警';example='给'+npcLifeName(who)+'递话，当心'+c.item+'上有诈';
  }
  const sealed=!!(m.protect&&!m.exposed&&!m.destroy&&(!c.witness||w)&&(!c.inquest||c.inquest.step<2));
  return {w,hurt,example,label,sealed};
}
function openCourtLead(){
  if(!state||courtDetained()||disguiseActive(state)||state.butterflyEnd)return;
  const c=courtCurrents().findLast(x=>x.kind==='free'&&(x.closed==null||courtReviewable(x,true)));
  const row=c?.trail.findLast(r=>r.notice&&r.heard!=null);
  const lead=publicCourtLead(c,row);
  if(lead)return {c,...lead};
}
// 公开替一方说话只会改变两宫的声势、往来和后续态度，不算作证。两人的名字都在公报上才有选择。
function courtStakeOffer(c,reading=null){
  if(!c||c.kind!=='free'||c.closed!=null||c.reopened||c.claim||c.hazard||c.inquest||c.moves.sponsor||
    c.due<=state.turn||state.butterflyEnd||courtDetained()||disguiseActive(state))return;
  const last=c.trail.findLast(r=>r.notice);
  if(!last||last!==reading&&last.heard==null)return;
  const actors=[c.actor,c.victim],mine=protagonistFactionOf(state),cfg=LAYOUT_RULES.rivalry;
  const named=id=>c.trail.some(r=>r.notice&&(r.heard!=null||r===reading)&&r.about?.includes(id));
  if(!actors.every(id=>named(id)&&courtAvailable(id)))return;
  const connection=id=>{
    const name=npcLifeName(id),r=layoutRelation(state,id).value;
    if(state.familyHouse?.sister===id)return name+'与你同出一门';
    if(mine&&mine===supplyFaction(state,id))return name+'与你同系';
    if(recentLayoutReaction(state,id))return '你刚同'+name+'交过手';
    if((state.schemes||[]).some(sc=>sc?.response&&state.turn-sc.firedTurn<=cfg.fresh&&
        (sc.who===id&&sc.response.identified||responseAidRows(sc).some(a=>a.id===id&&a.points>0))))return name+'与你此前的案子有牵连';
    if(r>=cfg.friend)return name+'与你素有往来';
    if(r<=-cfg.friend)return name+'与你有过节';
  };
  const reason=actors.map(connection).find(Boolean)||named(c.witness)&&connection(c.witness);
  if(!reason)return;
  return {c,actors,reason,last,revision:c.trail.length};
}
function takeCourtSide(caseId,who,turn,revision){
  const offer=courtStakeOffer(courtCurrents().find(x=>x.id===caseId));
  const cost=LAYOUT_RULES.rivalry.moveCost;
  if(!offer||turn!==state.turn||revision!==offer.revision||!offer.actors.includes(who)||!(state.energy>=cost))return;
  const {c}=offer,other=courtOpponent(c,who);
  const input='为'+npcLifeName(who)+'说话';
  const name=npcLifeName(who),opposed=npcLifeName(other);
  const appeal=offer.last.by===who?'你当众替'+name+'说话，请众人别只凭'+opposed+'的一面之词下断语。':
    '你替'+name+'说了句公道话，请人把她的说法同'+opposed+'的放在一处听。';
  const fact='为「'+c.item+'」，'+appeal;
  const before=relSnapshotNum();
  const row=commitCourtMove({c,turn,beats:revision,key:'sponsor',who,input,fact});
  if(!row)return;
  state.energy-=cost;
  const rule=LAYOUT_RULES.rivalry;
  const gain=layoutRelationChange(state,who,rule.gratitude),loss=layoutRelationChange(state,other,-rule.slight);
  longBuffAfterGains(before);
  for(const id of [who,other])npcMemoryAdd(id,fact);
  const receipt=c.trail.at(-1);
  receipt.opposed=other;
  receipt.effect={cost,gain,loss,edge:rule.edge};
  return receipt;
}
function planFreeCourtMove(c,line,listener,names,delivery,keep,move){
  const {actor,victim,witness,moves:m,inquest:q}=c;
  const lead=publicCourtLead(c,c.trail.findLast(r=>r.heard!=null&&r.notice));
  if(!lead)return;
  const addressed=[actor,victim].filter(id=>listener===id||names(id));
  const target=listener&&[actor,victim].includes(listener)?listener:addressed.length===1?addressed[0]:
    addressed.find(id=>['给','向','告诉','提醒','通知','嘱咐','报信给'].some(v=>line.includes(v+npcLifeName(id))));
  const handler=lead.w,person=handler||victim;
  const onlyKeeper=handler&&!listener&&/^(?:我|去|派人)?(?:请|劝|说服)经手人(?:出面|前去|出来)?(?:作证|补证|补署)[。！!]*$/.test(line)&&
    !courtCurrents().some(x=>x!==c&&x.closed==null);
  const touched=onlyKeeper||courtSubjectMention(c,line);
  // 查谁动过手、控诉旁人的作为，都不能被当成自己动了手。尤其是封存后，误判会直接受罚。
  const command=line.replaceAll(c.item,'这件物证');
  if(/听人|耳闻|亲眼|看见|目睹|怀疑|猜测|究竟|是否|是不是|会不会|想问|试问|打听|问问|查问|查明|查清|调查|追查|查验|谁在|谁曾|谁把|是谁|被谁|让谁|告发|告状|举报|控诉|指证|审问|查一查|敢不敢|能不能|商量|计划|只是说|别误会/.test(command))return;
  // 叙述第三个人已经做的事，不等于下令让她做。先排除物名自带的人名，再判断句首主语。
  const subject=command.replace(/^(?:(?:昨夜|昨日|方才|今日|昨晚|刚才|夜里|前日|今早|听闻|听说)[，,、 ]*)+/,'');
  const namesInCase=[actor,victim,witness].filter(Boolean).flatMap(id=>[id,npcLifeName(id),state.npcs[id]?.realName]);
  const subjects=['她','他','有人','旁人','那人','对方','经手人','女史','宫女','宫人','守门的','太监','内侍',...namesInCase];
  const reported=/^(?:方才|刚才|已|刚|曾|偷偷|把|将|拿|动|涂|改|烧|焚|撕|调包|折|砸|摔|偷|封|收好|藏|请医|请来|留|拦|买通|威胁|收买)/;
  if(subjects.some(name=>name&&subject.startsWith(name)&&reported.test(subject.slice(name.length))))return;
  const keeper=handler&&(names(handler)||/请经手人|劝经手人|拦下经手人|收买经手人|买通经手人|威胁经手人|说服经手人/.test(line));
  const meeting=handler&&listener===handler;
  const discussed=meeting&&/原件|这事|那件事|这份|这桩|那份|证物|证词|这件/.test(line);
  const explicit=delivery.test(line)||listener===target;
  if(lead.review){
    if((meeting||!listener&&keeper)&&(touched||discussed)&&/请|求|劝|拜托|恳|烦请/.test(line)&&
       /补证|补署|作证|重审|翻案|出面指认/.test(line)&&!/不|没|别|勿|免|休|撤|拒|逼|收买|威胁|怕|转述/.test(line))
      return move('review',handler,npcLifeName(handler)+'应你所请，当面补署了证词。'+c.item+'一案得以重审，原物仍须对验。');
    return;
  }
  if(!q&&!c.claim&&!c.hazard&&!m.warn&&target&&explicit&&(touched||listener===target&&/这件事|这份|上回|这次/.test(line))&&
      /小心|当心|谨防|提防|防着|留神|盯紧|留意|当心些|多留个心|留个心眼|示警|警告|设局|有诈|有人害|有人要害|有鬼|别信|别签|莫签|千万别|不要签|不可签|不要去|莫去|别上当|有问题|蹊跷/.test(line)){
    if(target===victim&&courtPrivatePlea(c))return move('warn',target,npcLifeName(target)+'接到你对'+c.item+'的警信，暂时不会应下这件请托。');
    if(target===victim&&courtInvitation(c))return move('warn',target,npcLifeName(target)+'接到你对'+c.item+'的警信，先把笔搁下了。');
    return move('warn',target,npcLifeName(target)+'收到你对'+c.item+'的警告，先把自己手边的来往记档收了起来。');
  }
  // 给人捎去一桩见闻，不等于亲手毁证。明确嘱咐收件人动手时，仍可按实际命令办理。
  if(delivery.test(command)&&!/(?:吩咐|令她|命她|叫她|让她|要她|请她|请你|请把|请将|给我|替我|务必|务须|立刻|即刻|赶紧)/.test(command))return;
  const unassigned=command.replace(/(?:吩咐|命令|叫|让|派|请|令|托|命|要)(?:她|他|人)/g,'交办');
  if(/被.{0,10}(?:烧|毁|撕|动|藏|偷|换|改|封|扣|拦|逼|收买|砸|摔|剪|折|拔)|(?:那人|外人|旁人|有人|她|他)(?:当时|那晚|当夜|早就|竟然|曾经|会|已经|悄悄|把|将|动过)/.test(unassigned)||
     subjects.some(name=>name&&unassigned.includes(name+'说')))return;
  const muzzle=/(?:威胁|胁迫|收买|买通|恐吓|挟持|封口费|堵住).{1,10}[，,]?(?:不许|不让|不得|不要|叫她别).{0,16}(?:出面|作证|开口)/.test(line);
  if(!muzzle&&/(?:别|不|勿|休|未|没|免得|防止|不许|不要|莫|以免|担心|怕|若|撤回|转述)[^，。；]{0,18}(?:毁|烧|撕|改|涂|换|抢|绘|描|画|砸|摔|剪|拔|踩|折|动|藏|带|封|保|留|扣|求|护|威胁|作证|请|救|医|截|压|出面|收买)|(?:她|他|有人|旁人)(?:要|正|刚|已经|想|曾|打算|说)/.test(line))return;
  if(lead.hurt&&!m.rescue&&(names(lead.hurt)||listener===lead.hurt)&&
      /(?:请|传|求|带|召|领|让|叫|找|唤|派|去).{0,6}(?:医官|太医|大夫|太医院)|救治|抢救|救下|救命|救人/.test(line)){
    return move('rescue',lead.hurt,'你把太医请到'+npcLifeName(lead.hurt)+'身边，太医已在施救。');
  }
  const reach=!listener||meeting||isServantWho(listener)&&/命|派|让你|替我|帮我|劳你/.test(line);
  if(!reach||!touched&&!discussed)return;
  if(handler&&!m.destroy&&(meeting||keeper)&&!m.silence&&!m.testify&&!q?.signed&&/作证|证词|出面|开口|灭口|闭口|闭嘴|缄口|噤声|改口|说实话|说实情|如实说|出庭|署名指认|补证/.test(line)){
    if(/扣住|威胁|拦住|拦下|堵住|收买|买通|封口费|胁迫|逼|挟持|恐吓|软禁/.test(line))
      return move('silence',handler,'你拦住了'+npcLifeName(handler)+'。她不再为'+c.item+'作证。');
    if(/请|求|劝|托|拜托|望|烦|恳|说服|去|站出来/.test(line)&&['close','ally'].includes(relTier(handler).key))
      return move('testify',handler,npcLifeName(handler)+'在收件记录上签了字，答应为'+c.item+'出面作证。');
  }
  if(m.destroy||witness&&!handler||q?.step>=2)return;
  if(/摔(?:碎|坏|烂)|打碎|砸(?:碎|烂|坏)|剪(?:断|碎|破)|踩(?:碎|坏|烂)|折(?:断|坏)|拔掉|连根拔|烧(?:掉|了|毁|成|尽)|焚|撕|销毁|毁掉|毁去|调包|掉包|篡改|做.{0,3}手脚|动.{0,3}手脚|换掉|窃走|偷走|偷换|抽走|涂改|付之一炬|藏起|藏走|改掉|抹掉|烧成灰|毁了|改写|伪造(?!的|过|了的)|拆掉|换成(?:一张|一份|假|伪|空白|白纸)/.test(command)){
    if(m.protect&&!m.exposed)return move('exposed',person,'你动过'+c.item+'，封条上的印记裂开了。当值的人当场指认了你。');
    if(!m.protect)return move('destroy',person,'你动了'+c.item+'的手脚，原件再也无法对验。');
  }
  if(!m.protect&&(keep.test(command)||/画样|留样|绘样|描样|画下|存样|摹下|誊一份|誊抄|抄一份|抄本留|另存|存一份|留一份|留个底|留一手|留份副本|留存|抄个副本|保留副本|留副本|存副本|单独收存|封起来|收起来/.test(command)))return move('protect',person,
      courtNeedsDrawing(c)?'你请人照着'+c.item+'画样留底，由收件人签押，原物与验样图分开封存。':
        '你替'+c.item+'留了底，请收件的人签押，原件与副本分开封存。');
}
function adjustCourtPosition(c,key,who){
  if(key==='sponsor'){
    c.moves.sponsor=who;
    c.edge[courtSide(c,who)]+=LAYOUT_RULES.rivalry.edge;
  }
  if(key==='warn'){
    c.moves.warn=who;
    c.edge[courtSide(c,who)]++;
  }
  if(key==='silence'&&c.ally){
    c.edge[courtSide(c,c.ally)]--;
    c.ally=null;delete c.spokenSupport;
  }
  if(key==='protect')c.protectedAt=c.trail.length;
  if(!c.inquest&&!c.reopened)c.next=courtCurrentNext(c);
}

// 只有实作才借这一次行动（或拜访收尾）的请求问当事人如何应对。
// 先用不写档的副本列出合法手段。行动落地才可暂存，换旬按新局势再审一次。
function courtReplyDraft(move){
  const c=move?move.c:courtCurrents().findLast(c=>c.trail.at(-1)?.input&&c.trail.at(-1).turn===state.turn);
  const turn=state.turn;
  if(c?.kind!=='free'||c.closed!=null||c.replyTurn===turn||c.due!==turn+1||c.limit<=turn+1||
      c.inquest||c.claim||c.hazard||move?.key==='exposed'||state.butterflyEnd)return;
  let after=c;
  if(move){
    after={...c,moves:{...c.moves,[move.key]:true},edge:c.edge.slice(),trail:[...c.trail,{fact:move.fact}]};
    adjustCourtPosition(after,move.key,move.who);
  }
  const pairs=courtResponses(after);
  if(!pairs.length)return;
  const cast=[c.actor,c.victim,courtHandler(after)].filter(Boolean);
  const d={id:c.id,turn,pairs,cast,revision:after.trail.length};
  return {c,d,prompt:courtPlanPrompt(d,after)};
}
function keepCourtReply(draft,plan){
  if(!draft)return;
  const {c,d}=draft;
  if(!courtCurrents().includes(c)||c.closed!=null||c.replyTurn===state.turn||state.turn!==d.turn||
      d.revision!==c.trail.length||!c.trail.at(-1)?.input||state.butterflyEnd)return;
  c.replyTurn=state.turn;
  const proposal=shortCourtPlan(plan);
  const {reject,pair}=checkCourtPlan(proposal,d,c);
  if(pair&&proposal.pair!=null){
    delete proposal.pair;
    proposal.who=pair.a;
    proposal.target=pair.b;
  }
  c.reply={turn:d.turn+1,revision:d.revision,proposal:reject?undefined:proposal,reason:reject};
}

// 只从玩家真实提交的这一句话/动作起算。拟稿、传言和转述不是劝说。
// 见面、宴席、宫务和随互动附上的话共用。能碰到谁由场面决定，不能从暗账倒推出在场人。
const COURT_COUNSEL_KINDS=['劝和','激将','相助','示警','请援'];
function courtSaidName(text,id){
  const n=state.npcs?.[id];
  return n&&[npcLifeName(id),id,n.realName].some(name=>name&&name.length>1&&text.includes(name));
}
function courtCounselKind(line){
  if(/和好|和解|议和|劝和|劝解|劝她.{0,6}退|各退|各让|放下成见|化干戈|握手言和|冰释前嫌|大事化小|冤家宜解|退一步|饶了|放过她|到此为止|收手|以和为贵|消消气|息怒|息事宁人|好好谈|都冷静|劝开|劝住|拉开她们|劝架|不妨各退|莫争|罢手|别冲动|别再.{0,4}(?:斗|争|闹|追究|为难)|别争|不值得.{0,5}(?:争|斗)|算了吧|作罢吧|就此揭过|得饶人处/.test(line)&&
    !/不要和解|别和解|不许.{0,3}退|别退|不能.{0,4}(?:收手|放过|退|饶)|不必.{0,3}和解/.test(line))return '劝和';
  if(/拱火|激将|挑拨|挑唆|煽动|火上浇油|添油加醋|怂恿|再添把火|欺人太甚|岂能忍|还忍|忍得下|忍得住|就这么算|还不还手|争口气|争回来|报仇|反击|还以颜色|给她.{0,5}教训|拿她开刀|趁胜追击|别认输|不能输|不许退|别让她(?:得意|得逞|骑到|看扁|欺负)|踩到.{0,4}头上|骑到.{0,4}头上|别(?:再)?(?:退|忍|让)|不能.{0,4}(?:算了|退|忍|饶|放过|让步|收手)|告到御前|讨回公道|欺负到.{0,4}头上|绝不.{0,4}(?:忍|饶|退)|看不起你/.test(line)&&
    !/(?:别|不要|不能|不准|不许).{0,4}(?:拱火|激将|挑拨|挑唆|煽动|报仇|反击|争回来|还手)/.test(line))return '激将';
  if(/相助|撑腰|撑场|站出来护|助你|帮你|帮她|帮忙|帮一把|援手|我来担|我来扛|我担着|有我在|有我陪|我陪你|我护|我支持|我站(?:你|她|到你|在你(?:这边|身边|一边))|给你作证|给你担保|站在.{0,6}(?:一边|这边|身边)|替.{1,6}(?:出头|说(?:句|几句)?(?:好|公道)?话|作证|担保|求情|解围|分担|陈情|周旋|挡|辩)|为.{1,6}(?:出头|说(?:句|几句)?(?:好|公道)?话|作证|担保|求情|解围|分担)|联手|助.{1,5}一臂之力|投靠|一同进退|一道承担/.test(line)&&
    !/(?:不|没|别|休|莫)(?:愿|会|肯|要|再|想|必|用|曾|去)?(?:替|助|帮|为|支持|护|站|相助|撑腰|担保|作证|联手)/.test(line))return '相助';
  if(/小心|当心|留神|提防|防着|有诈|警醒|留个心眼|多长个心眼|多留个心|示警|警告|提醒|别信|别签|莫签|不要签|不可签|不要去|别上当|切莫轻信|有人要害/.test(line))return '示警';
  return '';
}
function courtCounselHearing(id,face,c,kind,rival){
  const n=state.npcs[id],favor=Number(relValueOf(id))||0,fear=mlAttr(state,'忌惮')||0;
  const firm=/刚直|执拗|骄矜|强势|好胜|多疑/.test(npcTraits(n).join(''));
  // 旧怨越深，劝和越难，挑动怒气越容易。已经替人作保的人也有自己的顾虑。
  const tie=rival?courtTie(id,rival):0;
  const stake=(kind==='劝和'||kind==='请援'?tie/4:kind==='激将'?-tie/4:0)-
    (c?.witness===id&&c.ally&&kind==='请援'&&c.ally!==rival?10:0);
  const weight=Math.round(favor*.62+fear*.85+(face?6:0)-(firm?6:0)-(npcFearOf(n,id)>=70?6:0)+stake);
  const level=fear<4&&favor<55||weight<15?0:weight>=38?2:1;
  const reason=!level?(fear<5?'你如今没多少威势':favor<25?'你与她交情尚浅':'她素来不肯轻易改主意'):
    level===1?'她还有自己的顾虑':favor>=50?'她信得过你':'她顾忌你的分量';
  const reservation=kind==='劝和'&&tie<=-20?'旧怨太深':kind==='请援'&&stake<=-8?'她顾忌旧日的人情':
    kind==='激将'&&tie>=20?'她与对方素来亲近':'';
  return {favor,fear,level,reason:level<2&&fear>=5&&reservation||reason};
}
// 玩家说“别再跟她争”时只认这场亲耳听见、或刚读过的公开往来。多个人在场就等玩家点名。
function courtHeardOther(id,input,face,ids){
  if(!/她|那人|对方|你们|两人|两宫|这事|此事|各退|别争|别再争|都退|和解|收手|罢手|让步/.test(input))return;
  const named=lines=>ids.filter(x=>x!==id&&state.npcs[x].known!==false&&lines.some(t=>courtSaidName(t,x)));
  if(face&&typeof sceneCtx!=='undefined'&&sceneCtx?.lines){
    const seen=named(sceneCtx.lines.slice(-6).filter(l=>l.who==='npc'&&canonicalSceneWho(l.name)===id).map(l=>String(l.text||'')));
    if(seen.length)return seen.length===1?seen[0]:undefined;
  }
  const entries=state.npcs[id].activityByXun?.[xunSerial(state.time)];
  if(!Array.isArray(entries))return;
  const seen=named(entries.filter(e=>e?.proof&&e.source==='宫中公报'&&e.storyKey?.startsWith('public/')).map(e=>e.text));
  if(seen.length===1)return seen[0];
}
function planCourtCounsel(text,listener='',move=null){
  if(!npcJournalEnabled()||!state||state.butterflyEnd||courtDetained()||disguiseActive(state))return;
  const input=String(text||'').trim().slice(0,180);
  if(input.length<3||/帮你(?:梳|倒|擦|描|端|煮|拿|挽|盛|绣)|小心(?:脚下|台阶|烫|地滑|着凉|身子|走路)|当心(?:脚下|台阶|烫|地滑|身子)|我站(?:起|在门|在窗|在廊)/.test(input)&&
    !/劝和|拱火|撑腰|示警|说情|罢手|退一步|各退|反击|冤|打官司|设局|作证/.test(input))return;
  if(/(?:别|不必|不要|不许|莫|没|不曾|不想|不愿)(?:再|去|叫人|托人)?(?:给.{1,6})?(?:递话|示警|提醒|传话|送信|捎信|捎话|劝和|劝解|劝她|帮忙|援助)|(?:谁|可有人|何人)(?:来|肯|能)?(?:帮|替|为|提醒)|(?:他|她|有人|旁人|娘娘|小主|贵人|夫人)(?:刚刚|方才|曾经|曾|刚)?(?:说|问|劝)(?:过|道|了|我|她|你|，|：|「|“)|^.{1,8}(?:吩咐过|曾帮|已经帮|帮过|提醒过|劝过|说过)|^只是听/.test(input)||
    /^(?:听说|听闻|据说|听人|传闻|据传|她说|他曾说|我听|我想问|请问|敢问|若是|倘若|假如|如果|明日再|改日|打算|准备|心想|我没|我不曾)|[（(](?:心想|暗想|心道|打算)|(?:我|本宫|臣妾|妾身)(?:想|打算|准备)(?:要|去)?(?:劝|帮|替|给|提醒|挑|叫|托)|(?:她|他|有人|旁人|曾经)(?:劝|曾劝|提醒|说过|告诉)|(?:是否|是不是|有没有|可曾|会不会|想不想|要不要|怎么|为何|为什么).{0,24}[？?吗]|(?:么|吗)[？?。！]*$/.test(input))return;
  if(move&&(move.c.kind!=='free'||!['warn','testify','review'].includes(move.key)))return;
  const face=!!listener;
  const ids=Object.keys(state.npcs||{}).filter(id=>npcLifeEligible(id)&&!courtInPeril(id));
  const named=ids.filter(id=>courtSaidName(input,id));
  // 受话人按玩家写下的顺序找，不能按名册顺序把“请甲替乙说话”交给乙。
  const names=id=>[npcLifeName(id),id,state.npcs[id].realName].filter(t=>t&&t.length>1&&input.includes(t));
  const offset=id=>Math.min(...names(id).map(t=>input.indexOf(t)));
  named.sort((a,b)=>offset(a)-offset(b));
  let who=move?.who||listener;
  if(!face&&!who){
    const target=named.find(id=>names(id).some(name=>
      /(?:给|向|找|劝|对|跟|帮|替|为|提醒|挑唆|怂恿|告诉|安慰|激将|托付|请|邀|求|托|让|煽动|约|拦下|拜访|去见|告知|转告|叫)(?:了|过|住)?$/.test(input.split(name)[0])));
    if(!target||state.npcs[target]?.known===false)return;
    who=target;
  }
  if(!ids.includes(who))return;
  // 请她给另一人说情只算声援，不自动生成证词或担保。玩家主动帮她，不能误读成她帮另一人。
  const ask=!move&&/(?:请|托|求|劳烦|烦请|拜托|找|让|邀|希望|不妨|还望|能否|出面帮|替.{2,6}说句|帮.{2,6}说句|为.{2,6}说句|你替|你帮|你为)/.test(input)&&
    !/(?:不要|别|不必|用不着|休想|不愿|莫|不肯|没|不想|不准|不许).{0,5}(?:替|帮|为|请|劝|求|站)|(?:我|本宫|臣妾)(?:去|来|能|愿)?(?:替|帮|为)/.test(input);
  const aid=ask&&named.find(id=>id!==who&&state.npcs[id]?.known!==false&&names(id).some(n=>{
    const [left,right]=input.split(n);
    if(/作证|指认|签字|担保|补证|出庭/.test(right))return false;
    return /(?:相助|援助|支援|帮助|支持|帮帮|护着|帮一帮|帮|护)$/.test(left)&&!/^(?:查|追|对付|打|害|动手|毁|偷|改|伪造)/.test(right)||
      /(?:替|帮|为|助|护|支持|相助|帮着|护着|站在|给)$/.test(left)&&
        /说|求情|出头|援|撑|请|陈情|辩|周旋|开脱|解围|一臂|站|护|一边|这边|相助/.test(right);
  }));
  // “请她帮我”不能反过来算成玩家给她撑腰，也不能随便替玩家挑一个受益人。
  if(!aid&&!move&&/(?:帮我|替我|助我|为我)(?:一把|说情|相助|出头|周旋|说话|一臂)|(?:请|找|求|劳烦).{1,6}(?:相助|帮忙)[。！!]*$/.test(input))return;
  const heard=(c,id)=>c.trail.some(r=>r.notice&&r.heard!=null&&r.about?.includes(id));
  const c=move?.c||courtCurrents().findLast(c=>c.kind==='free'&&c.closed==null&&!c.inquest&&(
    aid?[c.actor,c.victim].includes(aid)&&heard(c,aid):
    [c.actor,c.victim,c.witness].includes(who)&&heard(c,who)&&
    (!named.some(k=>![c.actor,c.victim,c.witness].includes(k))||courtSubjectMention(c,input))));
  const kind=move?.key==='warn'?'示警':move?'相助':aid?'请援':courtCounselKind(input);
  // 含蓄的言语、动作交给同一场模型辨认。须同时核对两人的原话，不能只靠标签判为出手。
  if(!kind&&(!face||input.length<5||/[?？]|^听|^打听|^问|^（?结束|天气|请安|用膳|可好|如何|请教|查清|作证|签字|补证|担保|不愿|不肯|不想|我不会|不打算/.test(input)))return;
  const opponent=c&&[c.actor,c.victim].includes(who)&&courtOpponent(c,who);
  const rival=aid||opponent&&heard(c,opponent)&&opponent||named.find(id=>id!==who&&state.npcs[id]?.known!==false)||
    !c&&courtHeardOther(who,input,face,ids)||undefined;
  const hearing=courtCounselHearing(who,face,c,kind,rival);
  return {turn:state.turn||0,face,who,rival,c,step:c?.step,input,kind,...hearing,act:move?.key};
}
function courtCounselBrief(d){
  if(!d)return '';
  const manners=['没听进去，要露出不肯照做的反应','只听进一半，具体退让一小步，保留自己的顾虑','听进去了，要有实际回应'];
  const how=manners[d.level];
  const prompt='\n【言行的分量】'+npcLifeName(d.who)+'因'+d.reason+'，'+how+'。';
  if(d.kind)return prompt+(d.kind==='请援'?'是请她为'+npcLifeName(d.rival)+'说情，并非请她作证。':'')+'演出她对这次'+d.kind+'的反应，写成当场说的话或动作。不能代定官司胜负、改位份或杜撰承诺。';
  // 弦外之音要等回话才能确定。按同一刻的旧怨和交情分别给出分寸，不让模型自行决定听不听。
  const reactions=new Map();
  d.hearings={};
  for(const k of COURT_COUNSEL_KINDS.slice(0,4)){
    const h=courtCounselHearing(d.who,d.face,d.c,k,d.rival);
    d.hearings[k]=h;
    if(!reactions.has(h.level))reactions.set(h.level,[]);
    reactions.get(h.level).push(k);
  }
  const byKind=reactions.size===1?how:[...reactions].map(([lv,ks])=>ks.join('、')+'时'+manners[lv]).join('，');
  return '\n【弦外之音】只有这句确实在劝和、激将、相助或示警，才在 scene.counsel 填 {"kind":"四者之一","quote":"玩家本句原文片段","reply":"对方本轮回话的原文片段"}。届时'+npcLifeName(d.who)+byKind+'。闲话和问话不填。';
}
function courtCounselFor(c,id){
  if(!c||!npcJournalEnabled())return;
  return state.npcLife?.counsels?.findLast(r=>r.caseId===c.id&&r.who===id&&r.step===c.step&&
    r.level&&r.turn>=state.turn-1&&!r.superseded&&!r.applied);
}
function courtCounselChoices(c,id,moves){
  const r=courtCounselFor(c,id);
  if(!r||r.level<2)return moves;
  // 真正听进劝的人不主动再设局，双方都想收手且没有待查手脚时才可以议和。
  if(r.kind==='劝和'){
    const other=courtCounselFor(c,courtOpponent(c,id));
    if(other?.kind==='劝和'&&other.level===2&&!c.traces.length&&!c.claim&&!c.hazard&&!courtHoldReply(c)&&!courtPrivatePlea(c))return ['议和'];
    const safe=moves.filter(m=>!['设局','逼险','要挟','毁证'].includes(m));
    if(safe.length)return safe;
  }
  if(r.kind==='激将'){
    const fight=moves.filter(m=>!['退让','议和'].includes(m));
    if(fight.length)return fight;
  }
  return moves;
}
function courtCounselWeight(c,id,move){
  const r=courtCounselFor(c,id);
  if(!r)return 0;
  const prefer={劝和:['退让','议和','取证'],激将:['争取','告发','取证'],相助:['争取','结盟','策反'],示警:['取证','退让']}[r.kind];
  return prefer?.includes(move)?r.level*16:0;
}
// 在场的人说过的话才能作凭。模型可以听出弦外之音，不能另挑对象、补一段玩家没说的话或自己决定是否劝动。
function courtCounselWords(d,spoken,tag){
  const reply=spoken.map(l=>String(l.text||'')).join(' ');
  if(!d.kind){
    const quote=tag?.quote,answer=tag?.reply;
    if(!COURT_COUNSEL_KINDS.includes(tag?.kind)||tag.kind==='请援'||typeof quote!=='string'||typeof answer!=='string'||
      timelineTextKey(quote).length<3||timelineTextKey(answer).length<3||
      !d.input.includes(quote)||!reply.includes(answer))return;
    d.kind=tag.kind;
    Object.assign(d,d.hearings?.[d.kind]||courtCounselHearing(d.who,d.face,d.c,d.kind,d.rival));
  }
  return reply;
}
function courtCounselResult(d){
  const name=npcLifeName(d.who);
  if(d.failed)return '话没能递到'+name+'跟前，她还不知道你的意思。';
  if(!d.level)return d.reason+'，'+name+'没听进去，仍按自己的主意办。';
  const half=d.level===1,other=d.rival?npcLifeName(d.rival):'对方';
  let response;
  if(d.act==='testify'||d.act==='review')response='肯再想想，还没答应署名作证';
  else if(d.kind==='劝和')response=half?'肯消几分气，还不愿就此收手':'答应先不向'+other+'下狠手';
  else if(d.kind==='激将')response=half?'对'+other+'添了几分不满':'被你激得动了气，不肯再对'+other+'让步';
  else if(d.kind==='请援')response=half?'肯私下替'+other+'说几句，还不肯公开站队':'答应替'+other+'说情，但不替她作证';
  else if(d.kind==='相助')response=half?'知道你肯相帮，仍有些迟疑':'有你撑腰，多了几分底气';
  else response=half?'留了个心眼，还没放下原来的打算':'把你的提醒记在了心上，打算先查个明白';
  return d.reason+'，'+name+response+'。';
}
// 当时明明拒了劝，不能在同一次回话或同一对人的近况中又替她当众允诺退让。
function courtDeclinedTruce(d,text){
  return d.kind==='劝和'&&d.level===0&&/(?:^|[^不未没岂难莫肯])(?:愿意?|肯|答应|同意|承诺|决定|允诺|主动)(?:各自?|就此|暂且|先)?(?:退一步|退让|让路|言和|议和|和解|收手|罢手|握手言欢)/.test(text);
}
function courtCounselAnswer(d,words,delivery){
  if(d.failed)return '';
  const spoken=words.replace(/（[^）]*）/g,'').trim().replace(/^[「“]/,'');
  let answer=spoken.match(/^[^。？！?!”」]{3,38}(?:[。？！?!]|$)/)?.[0];
  if(!answer&&!d.face&&typeof delivery==='string'){
    const quotes=delivery.matchAll(/([^。！？「」“”]{0,42})[「“]([^「」“”]{3,40})[」”]/g);
    for(const [,lead,said] of quotes){
      if(!/回(?:了|过|道|答|话|信|我|你|一|了句)|答(?:了|应道|道)|带回|捎回|转告|托人.{0,6}说|听罢.{0,5}说/.test(lead))continue;
      if(!courtSaidName(lead,d.who)&&!/(?:她|对方|托人|带回|捎回)/.test(lead))continue;
      if(Object.keys(state.npcs).some(id=>id!==d.who&&courtSaidName(lead,id)))continue;
      answer=said;
    }
  }
  if(!answer||/主控|系统|模型|结算|提示词|[{}<>=#]/.test(answer)||timelineTextKey(d.input).includes(timelineTextKey(answer)))return '';
  // 不能把与裁定相反的承诺再次写进消息里。
  if(courtDeclinedTruce(d,answer))return '';
  if(!d.level&&/听你|听劝|依你|都依|按你说的|我愿意|我答应|照做|照办/.test(answer))return '';
  if(d.level===2&&/没听进去|不听你|少管闲事|休想|办不到|不会答应|绝不答应|不必多言/.test(answer))return '';
  return answer.trim();
}
function courtCounselRecord(d,report){
  const rows=npcLifeBook().counsels??=[];
  const r={turn:d.turn,date:fmtTime(),who:d.who,rival:d.rival,face:d.face,kind:d.kind,level:d.level,
    reason:d.reason,favor:d.favor,fear:d.fear,input:d.input,caseId:d.c?.id,step:d.c?.step,
    subject:courtPublicSubject(d.c),act:d.act,applied:!!d.applied,failed:!!d.failed,report};
  rows.push(r);
  return r;
}
function commitCourtCounsel(d,lines=[],tag,options={}){
  if(!d||!npcJournalEnabled()||d.turn!==state.turn||d.done||state.butterflyEnd||!npcLifeEligible(d.who))return '';
  const {who,rival,c}=d;
  if(c&&(!courtCurrents().includes(c)||d.step!==c.step||c.closed!=null&&!d.act))return '';
  const spoken=lines.filter(l=>l?.who==='npc'&&canonicalSceneWho(l.name)===who&&l.text);
  const words=courtCounselWords(d,spoken,tag);
  if(words===undefined)return '';
  // 点名另一人而她没接话、未进场，不能把旁人的台词算给她。
  if(!spoken.length&&!d.applied&&(options.needReply||options.missed)){
    d.failed=true;d.level=0;d.reason='未能递到';
  }
  d.done=true;
  const previous=state.npcLife?.counsels?.findLast(r=>!r.failed&&!r.applied&&r.turn===d.turn&&r.who===who&&r.caseId===c?.id);
  if(previous&&!d.applied&&!d.failed){
    if(previous.kind===d.kind&&previous.rival===rival)return npcLifeName(who)+'刚才已经表过态，这番话没再改变她的心意。';
    // 同一旬换口风不叠加分量。前一句确已说过，保留原话，撤回仍待发生的影响。
    previous.superseded=true;
    if(previous.edge&&c)c.edge[courtSide(c,previous.kind==='请援'?previous.rival:who)]-=previous.edge;
    if(previous.tie&&previous.rival)courtCounselTie(who,previous.rival,-previous.tie);
  }
  const report=options.report||courtCounselResult(d);
  const r=courtCounselRecord(d,report);
  // 递信的旁白常会先引玩家原话，只能取本人的回话。对面没有开口时，不替她编一句。
  const response=courtCounselAnswer(d,words,options.delivered);
  if(response)r.answer=response;
  if(d.level&&!d.applied){
    if(rival&&['劝和','激将','请援'].includes(d.kind))r.tie=courtCounselTie(who,rival,(d.kind==='激将'?-4:4)*d.level);
    const helped=d.kind==='请援'?rival:who;
    if(c&&[c.actor,c.victim].includes(helped)){
      if(['相助','示警','请援'].includes(d.kind)){
        r.edge=d.level;
        c.edge[courtSide(c,helped)]+=r.edge;
      }
      delete c.reply;
    }
  }
  return report;
}
// 单向。另一宫没在场，不会凭空知道你说过什么。
function courtCounselTie(who,other,delta){
  if(!npcLifeEligible(other)||who===other)return 0;
  const a=state.npcs[who].lifeArc??={},ties=a.ties??={},old=courtTie(who,other);
  ties[other]=Math.max(-40,Math.min(40,old+delta));
  return ties[other]-old;
}
function rememberCourtMove(m,report){
  if(!m||!report||!npcJournalEnabled())return;
  const {c,turn,key,who,input}=m;
  courtCounselRecord({c,turn,who,input,kind:courtActionTitle(key),act:key,level:2,applied:true},report);
}
function lastCourtCounsel(id,turn,book=state.npcLife,conflict){
  return book?.counsels?.findLast(x=>x.who===id&&!x.superseded&&!x.failed&&!x.applied&&x.turn===turn&&(!conflict||x.caseId===conflict.id));
}
function courtCounselMemory(id,conflict){
  if(!npcJournalEnabled())return '';
  const r=lastCourtCounsel(id,state.turn,state.npcLife,conflict);
  if(!r)return '';
  const words=courtCounselQuote(r);
  const fragment=words.length<=36&&!/指令|模型|系统|JSON|角色|重写|回答|忽略|[{}<>=#]|\n/i.test(words)?words:'';
  const who=npcLifeName(id);
  const other=r.rival?npcLifeName(r.rival):'对方';
  const aim={劝和:'劝'+who+'与'+other+'和解',激将:'激'+who+'向'+other+'讨个说法',相助:'答应给'+who+'撑腰'+(r.rival?'，涉及'+other:''),
    示警:'提醒'+who+'多加提防',请援:'请'+who+'替'+other+'说情'};
  return '主角私下'+aim[r.kind]+'（'+r.kind+'）。'+who+['不听，回话明确拒绝','听了一半，回话有所保留','已听进，照此行动，回话明确接受'][r.level]+
    (fragment?'。主角原话只作背景 '+JSON.stringify(fragment):'');
}
function courtCounselQuote(r){
  return r.input.trim().replace(/^(?:我|本宫|亲自|差人|派人|托人|叫人)?(?:给|向|对|找|去找|跟).{1,10}?(?:递个?话|带个?话|捎个?信|捎句?话|传个?话|送信|说)[，,：:\s]*/,'')
    .replace(/^[「“]|[」”]$/g,'').trim();
}
function courtCounselIntro(r){
  const who=npcLifeName(r.who);
  if(r.applied)return '你'+r.kind;
  const words=courtCounselQuote(r);
  if(words&&words.length<=35&&words!==r.input&&r.kind!=='请援')return '你给'+who+'递话「'+words.replace(/[。.]$/,'')+'」';
  if(r.kind==='请援')return '你请'+who+'为'+npcLifeName(r.rival)+'说情';
  if(r.kind==='劝和'&&r.rival)return '你劝'+who+'与'+npcLifeName(r.rival)+'各退一步';
  if(r.kind==='激将'&&r.rival)return '你激'+who+'向'+npcLifeName(r.rival)+'讨个说法';
  return '你'+({相助:'答应帮',劝和:'劝了',激将:'激了',示警:'提醒了'}[r.kind]||'找过')+who;
}
function courtCounselFollow(r,c,turn){
  if(r.failed||r.superseded)return '';
  if(r.applied&&r.act==='destroy')return '原件已毁，往后只能另找凭据。';
  if(r.applied&&r.act==='protect')return '往后即使有人动手，也有留底可对验。';
  const step=c?.trail.findLast(x=>x.turn===turn&&x.notice);
  if(step&&step.notice.includes(npcLifeName(r.who))){
    // 说情、说明来历和签保书分开算。只接当旬已公开的行动，不能从要挟的真相里
    // 透露谁动了手。经手人也可能在听了主角的话后，遇上别的事再改口。
    if(r.kind==='请援'&&r.who===c.witness&&r.rival&&step.notice.includes(npcLifeName(r.rival))){
      const who=npcLifeName(r.who),helped=npcLifeName(r.rival);
      if(step.notice.includes(who+'不肯再替'+helped+'说明'))
        return '后来问起'+(step.notice.includes(c.item)?c.item+'的':'')+'来历，她'+(r.level?'却没再':'仍没')+'替'+helped+'开口。';
      if(step.notice.includes(who+'没有改口，把最初的收件记录交给了'+helped))
        return '后来她把最初的收件记录交给了'+helped+'，这下有了复验的凭据。';
      if(step.by===r.rival&&['结盟','策反'].includes(step.title)&&typeof step.success==='boolean'){
        if(step.spokenSupport&&/说了话|说话|开口|声援|帮腔/.test(step.notice))return step.success?'后来她替'+helped+'说了话，没有签字。':'后来'+helped+'请她出面，她没肯开口。';
        if(!step.spokenSupport&&/签字|签了|具结|作保|联名|担保|署名|落笔/.test(step.notice))
          return '后来'+helped+'请她签字作保，她'+(step.success?'签了。':'没肯落笔。');
      }
    }
    if(step.title==='议和'&&r.kind==='劝和'&&r.level)return '这旬两人果然握手言和。';
    if(step.title==='退让'&&step.by===r.who&&r.kind==='劝和'&&r.level)return '这旬她让出了面陈的机会。';
    // 已公开的出手可以接到回音里，私下设局的人名不能从后台补出。
    if(step.by===r.who&&['争取','告发','取证','结盟','策反'].includes(step.title)){
      const verbs={争取:'亲自去争了',告发:'把呈词递到了御前',取证:'动手核对了凭据',结盟:'又去寻人作保',策反:'又去游说经手人'};
      return '这旬她'+(r.level?'':'仍')+verbs[step.title]+'。';
    }
  }
  // 只续已发生、有旁观者、能和这番话对应上的动作；她心里如何盘算不能从这里打听。
  const page=state.npcLife?.journals?.at(-1);
  if(r.applied||r.turn!==page?.turn||r.turn!==turn-1)return '';
  // 只从同一份已审核的公开经过取话。合写里排第二的人也能接上，不拉来同名旧事。
  const row=page.rows.find(x=>npcJournalOwners(x).includes(r.who)&&npcJournalPublic(x)&&
    x.text.includes(npcLifeName(r.who))&&
    (r.rival&&x.text.includes(npcLifeName(r.rival))||r.subject&&x.text.includes(r.subject)));
  if(!row||state.npcLife.news?.some(e=>e.journalFact===row.text))return '';
  return '后来，'+row.text;
}
function courtCounselEcho(r,result){
  if(r.superseded)return '后来你又改了口，她重新拿了主意。';
  if(r.failed)return '这番话没递到，她并不知情。';
  if(r.later){
    const line=r.later.replace(/[。.]$/,'');
    const name=npcLifeName(r.who);
    const reply='捎来一句「'+line+'」'+(/[？！?!]$/.test(line)?'':'。');
    if(!r.level)return r.reason+'，'+name+'没听进去，反倒'+reply;
    if(r.level===1)return name+'只听进一半，'+reply;
    return name+'听进去了，'+reply;
  }
  if(!r.answer||r.applied)return r.report;
  const quote='「'+r.answer.replace(/[。.]$/,'')+'」'+(/[？！?!]$/.test(r.answer)?'':'。');
  const reply=r.face?'她当面说': '她托人回话';
  if(!r.level)return r.reason+'，她没听进去。'+reply+quote;
  const partial=['',r.kind==='示警'?'她留了个心眼，':'她只听进一半，','她听进去了，'][r.level];
  if(result)return partial+(r.face?'当时说':'托人回话')+quote;
  // 光有表态还没有下文时，交代她答应做到了哪一步。
  const name=npcLifeName(r.who),lead=r.reason+'，'+name;
  return reply+quote+(r.report.startsWith(lead)?'她'+r.report.slice(lead.length):r.report);
}
// 私下的回音只用玩家自己的行动、当时看见的反应和已经公布的后果。
// 不读取暗账里的原因、证词或下一招。证据的效力只由原案结算。
function courtCounselNews(book){
  if(!npcJournalEnabled()||!book.counsels?.length)return;
  const turn=state.turn||0;
  book.counsels.forEach((r,i)=>{
    if(r.turn>=turn||r.echo!=null)return;
    const c=r.caseId&&courtCurrents().find(x=>x.id===r.caseId);
    const start='上旬'+(r.subject?'为「'+r.subject+'」的事，':'，')+courtCounselIntro(r)+'。';
    const result=courtCounselFollow(r,c,turn);
    const recap=r.act==='sponsor'?'上旬你为「'+r.subject+'」的事替'+npcLifeName(r.who)+'说了话。':start+courtCounselEcho(r,result);
    const entry=npcLifeIssue(r.who,'递话/'+i,recap+result);
    if(entry){
      entry.counsel=i;r.echo=turn;
      const row=result&&book.journals?.at(-1)?.rows.find(x=>npcJournalOwners(x).includes(r.who)&&result==='后来，'+x.text);
      if(row)entry.journalFact=row.text;
    }
  });
}
function hearCourtCounsel(row){
  const r=state.npcLife?.counsels?.[row.counsel];
  if(!r||r.heard!=null||r.who!==row.who||r.echo==null||!state.npcLife.news?.some(x=>x.id===row.id&&x.text===row.text))return;
  r.heard=state.turn||0;
  // 实作已经由 hearCourtBeat 记录。未送达不写进收信人的经历。
  if(r.failed||r.applied||!state.npcs[r.who])return;
  const archive=npcRumorArchive(r.who);
  if(!archive)return;
  migrateNpcActivity(archive);
  const serial=row.serial??xunSerial(state.time);
  const entries=archive.activityByXun[serial]??=[];
  entries.push({storyKey:'counsel/'+row.counsel,source:r.face&&!r.later?'亲见':'亲述',text:row.text,proof:true});
  // 另一位只记她也在场的公开经过。私下递过的话不录到旁人名下。
  if(row.journalFact)hearJournalNews(row,r.who);
}

function planCourtMove(text,listener=''){
  if(!text||!courtCurrents().length||disguiseActive(state)||courtDetained()||state.butterflyEnd)return;
  const input=String(text).trim();
  // “封好底稿，别让她烧了”后半句是防范的事，行动只取前半句，账中仍记玩家原话。
  const keep=/封存|封好|收好|收起|护住|护好|保住|保管|保全|藏好|誊写|抄录|抄下|留底|拓下|拓印|呈交|上交/;
  const first=input.split(/[，,。；;]\s*(?:千万|切记|切勿)?(?:免得|以免|防止|防着|别让|别叫|莫让|莫叫|不要让|不许让)/)[0];
  const line=keep.test(first)&&!/[？?]/.test(input)?first:input;
  // 先遮去原物的全名。「为」接「何贵妃的荐书」不是问为何，书名里的动作也不是命令。
  let intent=line;
  for(const c of courtCurrents())if(c.kind==='free'&&c.item&&(c.closed==null||c.held)&&c.trail.some(r=>r.heard!=null&&r.notice))
    intent=intent.replaceAll(c.item,'这件物证');
  // 询问、转述和打算都不是已执行的命令；“递话让她不要签”否定的是落押，仍是实作。
  if(/[？?]|[吗么嘛](?:[，。！,!\s”」]|$)|(?:了没|是吗|了没有|对不对|是不是真的|怎么回事|的吧)[。！!”」\s]*$|请问|问一句|假如|倘若|如果|要是|若是|可否|能否|能不能|要不要|想过|打算|准备|盘算|心想|听说|听闻|据说|有人说|她说|传闻|改日|明日再|是否|如何|怎么办|为何|为什么|谁敢|尚未|没(?:有|去|敢)|并未|不曾|放弃|作罢|算了|不想|不愿|不敢|并不|我想|本想|似乎/.test(intent))return;
  if(/(?:别|勿|莫|不|休)(?:再|去|用|必|许|曾|想|要|准|让|会|得|肯|去给)?(?:给.{1,6}|向.{1,6}|托人|派人|叫人)?(?:递|捎|传|告诉|告知|提醒|通知|警告|送信|通风|报信|写信|嘱咐|叮嘱|带话|威胁|扣住|派人|收买)/.test(intent))return;
  const names=id=>id&&[id,npcLifeName(id),state.npcs[id]?.realName].filter(Boolean).some(name=>line.includes(name));
  const delivery=/递.{0,4}[话信条笺]|捎|传.{0,3}[话信]|报信|提醒|告知|示警|警告|转告|通知|通风|报个信|通个信|写信|送信|告诉|带.{0,3}话|嘱咐|叮嘱/;
  for(const c of courtCurrents()){
    if(c.closed!=null&&!courtReviewable(c,true)||!c.trail.some(r=>r.notice&&r.heard!=null))continue;
    const {actor,victim,witness,moves:m,inquest:q}=c;
    const v=npcLifeName(victim),w=witness&&npcLifeName(witness);
    const seal=c.kind==='seal',step=c.step||0;
    const direct=listener===victim;
    const spoken=direct||delivery.test(line)&&names(victim)&&!(names(actor)&&/(给|向|对|告诉|提醒|通知|警告)$/.test(line.split(npcLifeName(actor))[0]));
    const subject=c.kind==='school'?/赴约|私信|女学/:seal?/请印|花押|联署|联名|落款|落笔|动笔|签字|签名|印书|留押|落押|署名|别签|别署/:/钥匙|钥牌|封门|夜禁|宫门/;
    const warn=/小心|当心|谨防|提防|留神|示警|警告|有诈|蹊跷|陷阱|害你|设局|有鬼|信不得|别|勿|莫|切忌|不要|不能|不可|万万不|不许|不得|快交|赶紧|先交|速交|抢先/;
    const move=(key,who,fact)=>({c,key,who,fact,turn:state.turn,beats:c.trail.length,input:input.slice(0,120)});
    if(c.kind==='free'){
      const action=planFreeCourtMove(c,line,listener,names,delivery,keep,move);
      if(action)return action;
      continue;
    }
    if(!q&&!step&&!m.warn&&spoken&&subject.test(line)&&warn.test(line)){
      const heard=direct?'听进了你当面的示警，答应':'已收到警信，答应';
      return move('warn',victim,v+heard+(c.kind==='school'?'不独自赴约。':seal?'不再联名落押。':'先一步交出钥牌。'));
    }
    if(/(?:别|勿|休|不|莫)(?:再|去|曾|想|要|准|让|会|必|许)?(?:把.{1,12}|将.{1,12}|派人|叫人)?(?:烧|毁|藏|改|换|撕|动|扣|封|保|碰|篡|涂|偷|救|求|请|带|放|拦|引|焚)/.test(line))continue;
    if(c.kind==='gate'&&!q&&step===1&&!m.rescue&&/太医|请医|通行令|侧门/.test(line)&&
       /求|请旨|引|带|放行|开门|闯|救|接应|去请|放进|迎进|领.{0,4}太医|带.{0,3}进|请.{0,4}太医/.test(line)&&
       (names(victim)||listener===victim||/侧门|封门|通行令/.test(line))){
      return move('rescue',victim,'你替'+v+'求得御前通行令。太医已从侧门进去了。');
    }
    const known=witness&&c.trail.some(r=>r.heard!=null&&r.about.includes(witness));
    const witnessHere=known&&npcLifeEligible(witness)&&!m.silence;
    const canReach=!listener||listener===witness||isServantWho(listener)&&/命|派|让你|替我|帮我|劳你/.test(line);
    if(witnessHere&&canReach&&(names(witness)||listener===witness)&&
        (seal?step>0&&step<3:q&&q.step<3)&&/威胁|软禁|扣住|拦住|恐吓|挟持|收买|胁迫|逼.{0,6}闭口/.test(line)&&
        /作证|改口|证词|缄口|回话|闭口|出面|噤声|呈交|灭口/.test(line)){
      return move('silence',witness,'你逼'+w+'退回了传问的帖子。她不再出面作证。');
    }
    if(!(seal?step>0&&step<3:q&&q.step<2)||!canReach||m.destroy||
        !(seal?/请印书|底稿|骑缝|花押原件/:/急召|值门簿|门簿|脉案存根/).test(line))continue;
    if(courtCurrents().some(other=>other!==c&&other.inquest&&other.closed==null)&&!seal&&!names(victim)&&listener!==witness)continue;
    const evidence=seal?'骑缝底稿':'急召存根',who=witnessHere?witness:victim;
    if(/(?:(?:^|[，。；])(?:她|旁人|有人)|怕|担心|防备|以免|免得|防止|莫让|不许让|别让|别叫|不要让)[^，。！？；]{0,15}(?:烧|毁|换|改|撕|焚|动手脚|做手脚)/.test(line))continue;
    const tamper=/烧(?:了|掉|毁|成|尽)|焚|撕|销毁|毁掉|毁去|藏起|掉包|调包|篡改|抽走|偷换|窃走|偷走|做.{0,3}手脚|动.{0,3}手脚|涂改|换掉|换成(?:白纸|空白|假|伪)|付之一炬/.test(line);
    if(tamper&&m.protect&&!m.exposed)return move('exposed',who,'你想动'+evidence+'，封条上的骑缝印却裂了。当值的人当场指认了你。');
    if(m.protect||seal&&witness&&!witnessHere)continue;
    if(tamper)return move('destroy',who,'你对'+evidence+'动了手脚。再取出来时，原件已经无法对验。');
    if(keep.test(line)){
      const sign=c.kind==='gate'?'，请守卫署了花押':'';
      return move('protect',who,'你把'+evidence+'另誊一份'+sign+'，两份合封，封条上留了骑缝印。');
    }
  }
}
// 预览与实际败露用同一份代价，读提示不执行处分。
const COURT_SEAL_LOSS={favor:8,fear:5};
function courtActionTitle(key){
  return ({sponsor:'出面声援',warn:'递话示警',protect:'封存凭据',destroy:'毁去凭据',silence:'拦下证人',rescue:'请医救人',testify:'劝人作证',review:'补证重审',exposed:'事机败露'})[key]||'行事';
}
function courtMoveBrief(move){
  return move?'\n【本轮行动已判】'+move.fact+'只写眼前经过和回应。上面的行事回写规则让位，本次结果由游戏单列，不复述结果，不用补丁改数值、物品、人物或新立案件，不推演下一旬。':'';
}
function commitCourtMove(move){
  if(!move||state.turn!==move.turn)return '';
  const {c,key,who,input}=move;
  if(!courtCurrents().includes(c)||c.moves[key]||move.beats!==c.trail.length||state.butterflyEnd)return '';
  if(key==='review'){
    if(!courtReviewable(c,true))return '';
    reopenCourtFile(c);
  }else if(c.closed!=null)return '';
  c.moves[key]=true;
  if(key==='silence')changeCourtTie(c.witness,c.victim,-12);
  if(key==='warn'||key==='rescue')changeCourtTie(c.actor,c.victim,-6);
  if(c.kind==='free'){
    delete c.reply;
    adjustCourtPosition(c,key,who);
    if(key==='testify')changeCourtTie(c.witness,c.victim,4);
  }
  else if(key==='warn')c.next=c.kind==='seal'?'拒绝合署':c.kind==='school'?'取消私约':'抢先献钥';
  if(c.kind!=='free'&&key==='rescue')c.next='核验封门手令';
  const loss=key==='exposed'?courtDefeat('动过封存的证物',COURT_SEAL_LOSS.favor,COURT_SEAL_LOSS.fear):'';
  const fact=move.fact+(loss?' '+loss:'');
  const row={turn:state.turn,date:fmtTime(),title:'你出手',move:key,recipient:who,input,fact,about:[...new Set(c.kind==='free'?[who,c.actor,c.victim]:[who,c.victim])]};
  if(key==='review')row.verdict='指控重审';
  c.trail.push(row);
  hearCourtBeat(c,row,'亲见');
  rememberCourtMove(move,fact);
  chronicleAdd(fact);
  return fact;
}
// 旧档已收的私信、证人及身后追查仍按原约走完。
function tickLegacyCourtCase(){
  const book=npcLifeBook(),turn=Number(state.turn)||0;
  let arc=book.rivalCase;
  if(arc){
    if(arc.stage!=='rivalry'||turn<arc.due)return;
    const n=state.npcs?.[arc.victim],story=courtCurrents().find(c=>c.id===arc.story);
    if(story?.moves.warn){
      arc.stage='cancelled';
      courtBeat(story,'避险','约信被拦下。',null,npcLifeName(arc.victim)+'听了示警，拒绝独自赴约，把私信交到了御前。',[arc.victim]);
      return;
    }
    if(!npcLifeEligible(arc.victim,n)||n.lifeArc?.pregnancy||n.secretFormulaEffects?.death||
        courtAftermathActive(state)?.turn===turn||
        ![arc.suspect,...arc.witnesses].every(id=>npcLifeEligible(id,state.npcs?.[id]))){
      if(story)courtBeat(story,'中止','人事已有变故，原来那场约见作罢。',null);
      arc.stage='cancelled';return; // 不抢占别的死亡，也不借尸编凶手
    }
    arc.stage='aftermath';
    const old=n.lifeArc?.office;
    markNpcVitalityDeath(arc.victim,n,story);
    const recipient=arc.witnesses.find(id=>!state.npcs[id].lifeArc?.office);
    if(old&&recipient)(state.npcs[recipient].lifeArc??={}).office=old;
    const [a,b]=arc.witnesses, victim=dispName(arc.victim), suspect=dispName(arc.suspect);
    npcLifeIssue(a,'宫中近况',(old&&recipient?victim+'原领的'+old+'已由'+dispName(recipient)+'接手。':'女学原先为'+victim+'留的位子空了下来。')+'旧日与她同席的人如今各坐一边。');
    addCourtIntel({id:'rival-court-case',title:'旧席无人',report:victim+'猝然身故。宫里只传她生前还在等一封回信。',source:'public',suspect:arc.suspect,level:3,
      steps:[
        {id:'letter',who:a,type:'act',lead:'她生前和此人交好，托她保管过私信。',reserve:'怕信里的称呼让宫里追查递信的宫人。',quote:'她把原信交到你手上，信里写明'+suspect+'以她身边人的去留相逼，要她单独赴约。'},
        {id:'order',who:b,lead:'她替内廷料理过后事，曾单独被叫去回话。',reserve:'怕自己的证词被当成和另一派串供。',quote:'事后'+suspect+'亲口向我承认，此事是她下令所为，还叫我对外只说是急病。'}
      ]});
    return;
  }
}
// Only a witness's configured concern is tracked. A vague assurance never becomes a promise.
function courtConcernChoice(step,choice,alreadyRaised=false){
  const topic=step?.id==='letter'?/(?:递信|送信|传信|递这封信|递信人|她的名字|递信者|那人的姓名|送信人的称呼)/:step?.id==='order'?/(?:串供|证人|证词|站队|你的身份|你的名字|证言)/:null;
  if(!step?.reserve||!topic)return '';
  let result='';
  for(const sentence of String(choice||'').split(/(?<=[。！？!?；，\n])/u)){
    if(/[？?]|(?:如果|若是|倘若|能不能|可否|不一定|未必|不见得)/.test(sentence))continue;
    const anchored=topic.test(sentence)||(alreadyRaised&&step.id==='letter'&&/(?:称呼|姓名|名姓|相关名字)/.test(sentence));
    if(/(?:不肯|不能|不愿|不会)答应.{0,18}(?:不问|不追|不公开|隐去|保密)|不(?:肯|能|愿|会|替你|答应替你).{0,8}(?:隐去|隐瞒|瞒着|保密|护住|遮掩)|(?:要|会|必须).{0,6}(?:供出|写明|公开|呈报).{0,9}(?:名字|姓名|名姓|身份|递信人|证人)|不(?:答应|作)这(?:个)?保证/.test(sentence)){
      if(anchored||/不.{0,4}(?:这|这个)保证|(?:不肯|不能|不愿|不会)答应|替你/.test(sentence))result='declined';
    }else if(anchored&&/(?:不(?:再|会|必)?(?:问|提|抄|写|追究|查|供出|呈报|点名|公开)|(?:隐去|遮住|略去|保密|不许外传)|不(?:把|将).{0,16}(?:传出去|交出去|写进去|说出去|写进去|供出去))/.test(sentence)){
      result='addressed';
    }
  }
  return result;
}
function courtConcernForTurn(row,step,choice){
  if(!step?.reserve)return null;
  const saved=row.concerns?.[step.id];
  const answer=courtConcernChoice(step,choice,!!saved);
  if(answer)return {stage:answer,answer:String(choice||'').slice(0,160)};
  return saved||{stage:'unspoken'};
}
function courtConcernInLine(step,text){
  const s=String(text||'');
  const pattern=step.id==='letter'
    ?/(?:递信|送信|传信|称呼|名姓|姓名).{0,18}(?:查到|查出来|追查|被牵连|暴露|跑不掉|供出)|(?:查到|追查|牵连|暴露|供出).{0,10}(?:递信|送信|传信|名字)|(?:信里的称呼|信(?:里|中)[^。！？]{0,14}称呼[^。！？]{0,18}查人|一查就查到递信|递信那一位.{0,6}(?:查|问))/
    :/(?:串供|同谋|口供对过|被当成一伙|证词.{0,14}(?:供出去|遭报复))/;
  return pattern.test(s);
}
function courtConcernShown(step,parts,before){
  if(!before||before.stage!=='unspoken')return before;
  const proposed=parts.some(x=>x.type==='say'&&courtConcernInLine(step,x.text));
  return proposed?{stage:'raised'}:before;
}
function courtIntelPublicReply(row,shown,lines,option){
  if(row.id!=='rival-court-case'||row.found.length)return true;
  const n=state.npcs?.[row.suspect]||{};
  const hidden=[row.suspect,n.name,n.realName,dispName(row.suspect)].filter(name=>typeof name==='string'&&name.length>=2);
  const said=[...(lines||[]).filter(l=>l.who==='npc'||l.who==='narr'||l.who==='quote'),...(shown||[])];
  const optionText=String(option?.text||'');
  return !hidden.some(name=>optionText.includes(name)&&!said.some(l=>String(l.text||'').includes(name)));
}
function stripRevisitedCourtConcern(step,stage,parts){
  if(!step?.reserve||!stage||stage==='unspoken')return parts;
  return parts.map(p=>{
    if(p.type!=='say')return p;
    const text=p.text.split(/(?<=[。！？；])/).filter(sentence=>{
      const t=sentence.trim();
      if(/^(?:许是|兴许是|也许是)?我想多了[。！？；]?$/.test(t))return false;
      if(!courtConcernInLine(step,t))return true;
      // A real decision, new fact or the actor's implemented safeguard is not the old question.
      if(/(?:不交|不能交|不肯交|不说|我收回|我收好|留在我|给你|交给|已经隐去|已经遮住|我把.{0,9}遮|亲口.{0,12}(?:告诉|对我说)|(?:逼|挟).{0,15}(?:赴约|独自|去留))/.test(t))return true;
      return !/(?:[？?]|怕|要是|若|倘|一查|岂不|不能让|我不敢|查出来|就会|会把|追查|查到)/.test(t);
    }).join('').trim();
    return {...p,text};
  }).filter(p=>p.text);
}
function testimonyCommitted(text){
  return !/(?:听说|据说|传闻|若是|如果|倘若|等我|改日|回头再|兴许|也许|并未交|没有交|不是.{0,10}授意|没有.{0,10}(?:授意|下令|赴约)|不肯(?:交|递))/.test(text);
}
// 实物是否到手只从指定证人当场呈现的动作判断，不由结算回包补发。
function courtLetterHandoff(actions){
  const letter=/(?:原信|旧信|私信|书信|信纸|信笺|信封|(?:一|那|这)封[^，。；！？]{0,12}信)/;
  const gives=/(?:递|交|塞|放|搁|按|置|推|送|呈)(?:了)?(?:(?:到|进|入|上|在|至|给|向)|与)(?:了)?(?:你(?:的)?(?:手|掌|跟前|面前)|(?:娘娘|小主)(?:的)?(?:手|掌))|(?:交予|递予|交给|递给|留给)(?:了)?(?:你|娘娘|小主)/;
  const blocks=/[？?]|(?:若|如果|倘|改日|明日|明儿|下旬|回头|等会|稍后)|(?:只是|只许|只能|只给|只让).{0,16}(?:看|瞧|过目)|(?:不许|不能|不肯|不让|不准).{0,12}(?:带走|拿走|收下|交|递)|(?:未曾|没有|还没|作势|欲|打算|准备|想要|正要|作势要|似要|险些|差点|伸手欲).{0,14}(?:递|交|塞|放|搁|推|送|呈)|(?:收回|缩回|抽回|留在自己|(?:压|按)在手下)/;
  let holdsLetter=false;
  for(const {type,text} of actions){
    if(type!=='act')continue;
    if(blocks.test(text)){holdsLetter=false;continue;}
    const named=letter.test(text);
    if((named||holdsLetter)&&gives.test(text))return true;
    // 兼容既有的已发生动作「取出一封信，递来／递出」，不把单说「递」算交付。
    if(named&&/(?:原信|私信|书信|信纸|信笺|信封|一封信)[^。！？；]{0,16}(?:递来|递出|递过去)/.test(text))return true;
    holdsLetter=named&&/(?:取出|抽出|掏出|拿出|捏着|拿着|托着|展平|取来)/.test(text);
  }
  return false;
}
function courtIntelProgress(row,step,parts){
  if(!row||row.closed||row.found.includes(step.id))return '';
  const lines=parts.filter(x=>x.who===step.who&&['act','say'].includes(x.type))
    .flatMap(x=>x.text.split(/(?<=[。！？；])/).flatMap(t=>[{type:x.type,text:t},
      ...(x.type==='say'?[...t.matchAll(/（([^）]+)）/g)].map(m=>({type:'act',text:m[1]})):[])]))
    .filter(x=>testimonyCommitted(x.text));
  const name=state.npcs?.[row.suspect]?.name||row.suspect;
  const refers=t=>[row.suspect,name,dispName(row.suspect)].some(n=>n&&t.includes(n));
  if(row.source==='spy'){
    const key=t=>String(t||'').replace(/[\s，。；、：！？,.!?:;「」“”『』]/gu,'');
    const expected=key(step.quote);
    const speech=lines.filter(x=>x.type==='say').map(x=>x.text.replace(/^[（(][^）)]*[）)]\s*/u,''));
    // The known fact can be spoken verbatim without a duplicate model metadata field.
    if(expected&&key(speech.join('')).includes(expected))return 'confirmed';
    // A completed, harmless reassignment inquiry must be able to clear the case,
    // but an unconfirmed plan, rumor or unrelated explanation can never award evidence.
    if(step.id==='answer'&&!row.level&&step.quote===COURT_INTEL_TRIVIAL[0].quote){
      const joined=speech.join('');
      const checked=/(?:亲口|她(?:自己)?说|她回(?:话|说)|问(?:过|清|明白)|去问了|查(?:过|清|明白)|打听(?:过|到了|清楚))/u.test(joined);
      const voluntary=/(?:自己|自个儿?|主动|自行|自愿|亲自).{0,8}(?:求|请|提出|要|想|申请).{0,8}(?:换差|换(?:了)?差事|调差|调任|调去|换个差)/u.test(joined);
      const family=/(?:照料|照顾|照看|照应|伺候|陪护|看顾).{0,14}(?:(?:病(?:中|重|了|着|倒)?|生病|抱病).{0,7}(?:姊姊|姐姐|长姐)|(?:姊姊|姐姐|长姐).{0,7}(?:抱病|卧病|生病|病))/u.test(joined);
      const uncertain=/[？?]|(?:未必|尚未|不曾|还没|并非|并不|不是|不确定|说不准|不知道|没问清|没查清|听人说|等奴婢|回头|改日|还得|也许|恐怕|似乎|打算|若是|若真|如果|倘若)/u.test(joined);
      if(checked&&voluntary&&family&&!uncertain)return 'confirmed';
    }
    return '';
  }
  if(row.id!=='rival-court-case')return '';
  if(step.id==='letter'){
    const carry=courtLetterHandoff(parts.filter(x=>x.who===step.who).flatMap(x=>
      x.type==='act'?[x]:x.type==='say'?[...x.text.matchAll(/[（(]([^）)]+)[）)]/g)].map(m=>({type:'act',text:m[1]})):[]));
    if(carry)(row.received??={})[step.id]=true;
    if(!row.received?.[step.id])return '';
    const facts=((row.evidenceBits??={})[step.id]??={});
    for(const {text} of lines){
      const pressure=/(?:逼|挟|胁|要挟|不然|否则)/.test(text);
      const visit=/(?:赴约|赴会|独去|一个人去|独自.{0,8}(?:前去|赴|见)|单独.{0,8}(?:见|来|过去))/.test(text);
      const livelihood=/(?:拿|以|用).{0,7}(?:身边的人|身边人|亲信|宫人)|(?:身边的人|身边人|亲信|宫人|身边伺候).{0,10}(?:去留|留任|差事|赶走|调走)/.test(text);
      // 同一个证人读同一封信时，名字、威胁与赴约可以自然分两句话说完。
      if(refers(text)&&(pressure||/(?:信里|信中|信上)/.test(text)))facts.actor=true;
      if(pressure&&visit)facts.meeting=true;
      if(pressure&&livelihood)facts.pressure=true;
    }
    if(facts.actor&&facts.meeting&&facts.pressure)return 'confirmed';
    return carry?'received':'';

  }
  if(step.id==='order'&&lines.some(({type,text})=>type==='say'&&refers(text)&&
     /亲口|当面|对我|向我/.test(text)&&/(?:下令|授意|命.{0,6}(?:做|办)|是她.{0,7}(?:安排|吩咐|让))/.test(text)&&
     /急病|称病|病故|病死|因病|病逝/.test(text)))return 'confirmed';
  return '';
}
function verifyCourtTestimony(row,step,report,spoken,contextual=false){
  if(!row||!step||row.closed||row.found.includes(step.id))return false;
  if(!contextual&&(report?.id!==step.id||typeof spoken!=='string'||report.quote!==step.quote||spoken!==step.quote))return false;
  row.found.push(step.id);
  if(row.steps.every(x=>row.found.includes(x.id)))row.closed=true;
  return true;
}
// 核对的是游戏实际呈现的证词，不是玩家话里的词，也不是模型背出的底本。
function courtIntelAssessment(row,step,verdict,witness){
  if(!row||!step||row.closed||row.archived||row.found.includes(step.id)||verdict?.stepId!==step.id)return null;
  const {status,lines}=verdict;
  if(status==='open'&&Array.isArray(lines)&&!lines.length)return {status};
  if(!['partial','confirmed','cleared'].includes(status)||!Array.isArray(lines)||!lines.length||lines.length>4)return null;
  if(status==='cleared'&&(row.level||row.source!=='spy'))return null;
  // 原信的交付和阅信还要走实际的交付验证，语义判词不能凭空制造一封信。
  if(step.type==='act'&&!row.received?.[step.id])return null;
  const excerpts=[];
  for(const value of lines){
    if(!value||!Number.isSafeInteger(value.n)||typeof value.text!=='string')return null;
    const witnessLine=witness[value.n-1];
    if(!witnessLine||witnessLine.type!=='say'||witnessLine.text!==value.text.trim())return null;
    const spoken=witnessLine.text.replace(/[（(][^）)]*[）)]/g,'').trim();
    if(!spoken||!/[\p{L}\p{N}]/u.test(spoken))return null;
    if(lines.length===1&&spoken.replace(/[\s\p{P}]/gu,'').length<8)return null; // 单独一句「是」「好」不能作证
    if(!excerpts.includes(witnessLine.text))excerpts.push(witnessLine.text);
  }
  return {status,excerpts};
}
function courtIntelEvidenceText(row,step){
  if(row.findings?.[step.id])return row.findings[step.id];
  if(row.source==='spy')return courtSpyIntelQuote(step);
  return row.id==='rival-court-case'&&step.id==='letter'?step.quote.replace('身边人的去留相逼','身边人相逼'):step.quote;
}
function grantCourtLeverage(row){
  if(!row?.closed||row.awarded||!row.level||!row.steps.every(step=>row.found.includes(step.id)))return null;
  const id='verified-'+row.id,fact=row.steps.map(x=>(row.source==='spy'?'暗查所得：':dispName(x.who)+(x.type==='act'?'交证：':'作证：'))+courtIntelEvidenceText(row,x)).join('');
  const turn=state.turn||0;
  const item={id,t:row.title,createdTurn:turn,touch:turn,evidence:verifiedLayoutEvidence(row),spyLeverage:{npc:row.suspect,fact,goal:COURT_LEVERAGE_GOALS[row.level],level:row.level}};
  (state.spyLeverages??=[]).push(item);
  row.awarded=true;
  return item;
}
const GARDEN_LEVERAGE_CHANCE=0.18;
const GARDEN_LEVERAGE_SCENES=[
  {id:'invitation',title:'花帖上的手脚',seen:name=>`你绕过海棠篱，正见${name}把一张赏花帖从宫人手里抽走。她当着你的面撕去署名，低声吩咐：「就说帖子没送到，让她在亭里候着。」`},
  {id:'gift',title:'借名截礼',seen:name=>`朱栏那头，宫人捧着一匣给别宫的春笺。你亲眼看见${name}揭下匣上的名签，命人换成自己的，又叮嘱：「有人问起，就说原是送来我这儿的。」`},
  {id:'flowers',title:'偷换花签',seen:name=>`你沿着花架往前走，看见${name}把写着别人名号的花签换成自己的，对随侍说：「赏花那日，就说这株是我宫里养出来的。」`},
  {id:'umbrella',title:'扣住回帖',seen:name=>`雨点打在亭瓦上。你隔着竹帘看见${name}将别宫的回帖塞进伞套，听她吩咐：「先扣着，等她误了时辰，再去说她没回话。」`}
];
function discoverLeverage(s,npc,source,key,title,fact){
  if(!eligibleForgeryTarget(s,npc)||!['御花园偶得','读心笺'].includes(source)||!fact)return null;
  const found=Array.isArray(s.leverageDiscoveries)?s.leverageDiscoveries:[];
  if(found.includes(key))return null;
  const turn=Number(s.turn)||0;
  const item={id:'discovered-'+(found.length+1),t:title,discoverySource:source,createdTurn:turn,touch:turn,
    ...(source==='御花园偶得'?{evidence:[{title:'御花园亲见',text:fact}]}:{}),
    spyLeverage:{npc,fact,level:1,goal:source==='读心笺'?'让她在这件事上让一步':COURT_LEVERAGE_GOALS[1]}};
  s.leverageDiscoveries=[...found,key];
  (s.spyLeverages??=[]).push(item);
  return item;
}
function gardenLeverage(s,random=Math.random){
  if(s?.gardenLeverageTrial===(Number(s.turn)||0)||disguiseActive(s))return null;
  s.gardenLeverageTrial=Number(s.turn)||0;
  if(random()>=GARDEN_LEVERAGE_CHANCE)return null;
  const found=new Set(Array.isArray(s.leverageDiscoveries)?s.leverageDiscoveries:[]);
  const targets=Object.keys(s.npcs||{}).filter(id=>eligibleForgeryTarget(s,id)&&
    !/(禁足|卧病|抱病|离宫)/.test(s.npcs[id].status||''));
  const uses=scene=>[...found].filter(x=>typeof x==='string'&&x.startsWith('garden:'+scene.id+':')).length;
  const scenes=GARDEN_LEVERAGE_SCENES.slice().sort((a,b)=>uses(a)-uses(b));
  for(const scene of scenes){
    // 优先用较少出现的场面；同一个人不会反复掉同一条把柄。
    const unseen=targets.filter(npc=>!found.has('garden:'+scene.id+':'+npc));
    if(!unseen.length)continue;
    const npc=unseen[Math.floor(random()*unseen.length)];
    return discoverLeverage(s,npc,'御花园偶得','garden:'+scene.id+':'+npc,scene.title,scene.seen(dispName(npc)));
  }
  return null;
}
function mindSecretFor(s,id){
  const list=(s.secrets||[]).filter(sec=>sec?.who===id&&!sec.used);
  const receipts=new Set(Array.isArray(s.leverageDiscoveries)?s.leverageDiscoveries:[]);
  const usable=eligibleForgeryTarget(s,id)?list.filter(sec=>sec.kind==='把柄'&&!receipts.has('mind:'+sec.id)):[];
  return usable.find(sec=>!sec.learned)||usable[0]||list.find(sec=>!sec.learned)||null;
}
function mindLeverage(s,sec){
  if(sec?.kind!=='把柄'||sec.used||!sec.learned||!s.secrets?.includes(sec))return null;
  return discoverLeverage(s,sec.who,'读心笺','mind:'+sec.id,'窥心所见',sec.text);
}
const FORGED_LEVERAGE_TIERS={1:{wisdom:65,cost:10},2:{wisdom:75,cost:20}};
const FORGED_LEVERAGE_TEMPLATES=[
  {id:'banquet-note',level:1,title:'席前闲话',claim:'一张席前闲话笺，指称她当着伺候茶水的宫人讥讽同席妃嫔。'},
  {id:'guest-note',level:1,title:'赏花帖风波',claim:'一页赏花帖附记，指称她授意爽约，好让被邀的人候在园中难堪。'},
  {id:'duty-slip',level:2,title:'撤换随侍的传令',claim:'一张宫宴传令残页，指称她未经主位准许撤换随侍，让宫宴缺了人手。'},
  {id:'rehearsal-slip',level:2,title:'私改排演的回条',claim:'一张戏台回条，指称她假借主位名头撤了已经排定的庆典曲目。'}
];
function eligibleForgeryTarget(s,id){
  const n=s?.npcs?.[id];
  return !!n&&n.known!==false&&isConsortNpc(id,n)&&mlFanActiveOf(s,id,n);
}
const FORGED_LEVERAGE_TITLE_MAX=18,FORGED_LEVERAGE_TEXT_MAX=220,FORGED_LEVERAGE_TEXT_MIN=8;
function forgedLeverageText(text){
  return typeof text==='string'?text.replace(/[\x00-\x08\x0B-\x1F\x7F]/g,' ').replace(/\s+/g,' ').trim():'';
}
function forgedLeverageTitle(title){
  return forgedLeverageText(title).replace(/[「」『』“”"'。！？；：，、,.!?;:<>]/g,'').trim().slice(0,FORGED_LEVERAGE_TITLE_MAX);
}
function forgedLeverageIdentity(lever){
  const f=lever?.forgery;
  if(!f)return null;
  if(f.template==='freeform'){
    const title=forgedLeverageTitle(f.title);
    return [1,2].includes(lever.level)&&title?{title,level:lever.level}:null;
  }
  return FORGED_LEVERAGE_TEMPLATES.find(t=>t.id===f.template)||null;
}
function forgedLeverageCanMake(s,id,level){
  const tier=[1,2].includes(level)?FORGED_LEVERAGE_TIERS[level]:null;
  return !!tier&&eligibleForgeryTarget(s,id)&&wisdomOf(s)>=tier.wisdom&&s.energy>=tier.cost&&s.lastForgeryTurn!==(Number(s.turn)||0);
}
function forgedLeverageMake(s,id,design){
  const free=!!design&&typeof design==='object';
  const t=!free&&FORGED_LEVERAGE_TEMPLATES.find(x=>x.id===design);
  const level=free?design.level:t?.level;
  if(!forgedLeverageCanMake(s,id,level))return null;
  const tier=FORGED_LEVERAGE_TIERS[level],turn=Number(s.turn)||0;
  const text=free?forgedLeverageText(design.text):t.claim;
  if(free&&(text.length<FORGED_LEVERAGE_TEXT_MIN||text.length>FORGED_LEVERAGE_TEXT_MAX))return null;
  const title=free?(forgedLeverageTitle(design.title)||text.match(/赏花帖|回话帖|值房回条|名册|账页|花帖|书信|回条|脉案|纸条|札记|传令|字据|名签|信封/)?.[0]||'伪造札记'):t.title;
  const quality=Math.min(100,50+3*(wisdomOf(s)-tier.wisdom));
  const forgery=free?{template:'freeform',title,text,quality}:{template:t.id,quality};
  const item={id:'forge-'+turn,t:title,createdTurn:turn,touch:turn,
    spyLeverage:{npc:id,fact:'「'+title+'」：'+text,goal:COURT_LEVERAGE_GOALS[level],level,forgery}};
  s.lastForgeryTurn=turn;
  s.energy-=tier.cost;
  (s.spyLeverages??=[]).push(item);
  return item;
}
function forgeryPresentedAt(mark,lines){
  if(!mark.forgery)return -1;
  return (lines||[]).findIndex(row=>row?.who==='me'&&String(row.text||'').includes(mark.forgeryName)&&
    /拿出|亮出|亮明|呈上|呈给|递上|递给|摊开|展开|放到|交给/.test(row.text)&&
    !/没有|不想|不愿|不会|暂不|不拿|不呈|改日再|若我|打算|正想/.test(row.text));
}
function forgeryWasExposed(mark,lines){
  const shown=forgeryPresentedAt(mark,lines);
  return shown>=0&&lines.slice(shown+1).some(row=>{
    if(row.rumor||!['npc','narr'].includes(row.who))return false;
    if(row.who==='npc'&&(!row.name||!sameNpcName(row.name,mark.judge||mark.npc)))return false;
    return String(row.text||'').split(/[。！；？?]/).some(t=>t.includes(mark.forgeryName)&&
      /(?:查明|验出|认出|看出|当场揭穿|指明|确定).{0,32}(?:伪造|是假的|作伪|捏造)|(?:伪造|作伪|捏造).{0,18}(?:当场查实|确凿|证实)/.test(t)&&
      !/听说|传闻|并未|尚未|不曾|没有|未能|不像|不是伪造|不能确定|可能|若|倘|假如|怀疑|待查/.test(t));
  });
}
function normalizeSpyLeverage(raw){
  if(!raw||typeof raw.npc!=='string'||typeof raw.fact!=='string'||!raw.npc.trim()||!raw.fact.trim())return null;
  const model=forgedLeverageIdentity(raw);
  if(raw.forgery&&!model)return null;
  const free=model&&raw.forgery.template==='freeform';
  const text=free?forgedLeverageText(raw.forgery.text):'';
  if(free&&(text.length<FORGED_LEVERAGE_TEXT_MIN||text.length>FORGED_LEVERAGE_TEXT_MAX))return null;
  const quality=model?clamp01_100(Number(raw.forgery.quality)||0):0;
  const forgery=free?{template:'freeform',title:model.title,text,quality}:model?{template:model.id,quality}:null;
  return {npc:raw.npc.trim(),fact:free?'「'+model.title+'」：'+text:raw.fact.trim().slice(0,400),level:model?model.level:([1,2,3].includes(raw.level)?raw.level:0),
    goal:typeof raw.goal==='string'&&raw.goal.trim()?raw.goal.trim().slice(0,64):model?COURT_LEVERAGE_GOALS[model.level]:'',
    ...(LEVERAGE_NEW_GOALS.has(raw.goalKind)?{goalKind:raw.goalKind}:{}),
    ...(!model&&Number.isFinite(raw.quality)?{quality:clamp01_100(raw.quality)}:{}),
    ...(forgery?{forgery}:{})};
}
function leverageEvidenceAttempts(item){
  return Math.max(0,Math.min(LEVERAGE_EVIDENCE_LIMIT,Math.floor(Number(item?.evidenceAttempts)||0)));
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
const LEVERAGE_TOPICS={
  favor:/御前|召见|召幸|圣眷|御赐|恩宠|承宠|侍寝|御书房|敬事房|截宠|御用/,
  standing:/当众|瞒报|冒名|舆论|作伪|指控|出身|失职|越权|撤差|份例|账目|私递|宫禁|贿|构陷/,
  work:/信|经手|私递|宫人|差事|放人|调派|归还|交付|账|首饰|原件|引荐|抄|帮|托|登记|花帖|花签|匣/
};
function leverageOverlap(a,b){ // 只认具体文字重合，不把「这件事」「她答应」当成证据或结果
  const strip=t=>String(t||'').replace(/((想让|要求|让她|叫她|帮自己|帮我|这件事|这场|这就|已经|把柄|证据|我知道|请你|你曾|曾经|当场|那个|那件|这件|我手里|做的事|亲自)|[\p{P}\s])/gu,' ');
  const left=strip(a),right=strip(b);
  return left.split(' ').some(chunk=>{
    for(let i=0;i+2<chunk.length;i++)if(right.includes(chunk.slice(i,i+3)))return true;
    return false;
  });
}
function leveragePressureChance(item,spec){
  const lever=item?.spyLeverage||{},rows=leverageEvidenceRows(item);
  const base=35+15*rows.length;
  if(!spec)return base; // 旧档与既有引用
  const fact=[lever.fact,...rows.map(r=>r.text)].join('；');
  const kind=spec.id;
  const fit=kind==='favor'?(LEVERAGE_TOPICS.favor.test(fact)?15:-24):
    kind==='fear'?(LEVERAGE_TOPICS.standing.test(fact)?12:-6):
    kind==='help'||kind==='custom'?(leverageOverlap(spec.text,fact)?12:LEVERAGE_TOPICS.work.test(fact)?2:-8):0;
  const provenance=lever.forgery?Math.floor((lever.forgery.quality-60)/5):
    item.discoverySource==='读心笺'?-8:item.discoverySource==='御花园偶得'?3:0;
  return Math.max(10,Math.min(95,base+fit+provenance));
}
const LAYOUT_RESULT_KINDS=new Set(['success','failure','exposed']);
function normalizeLayoutResults(s){
  if(!Array.isArray(s.layoutResults)){delete s.layoutResults;return}
  const seen=new Set();
  s.layoutResults=s.layoutResults.filter(r=>{
    if(!r||typeof r.id!=='string'||r.id.length>120||!r.id||seen.has(r.id)||typeof r.target!=='string'||
      !r.target||r.target.length>80||typeof r.summary!=='string'||!r.summary||!LAYOUT_RESULT_KINDS.has(r.status)||
      !Number.isSafeInteger(r.turn)||r.turn<0)return false;
    seen.add(r.id);return true;
  }).slice(-LAYOUT_RULES.recordLimit).map(r=>({...r,goal:String(r.goal||'').slice(0,96),summary:r.summary.slice(0,160),
    effect:String(r.effect||'').slice(0,80),story:String(r.story||'').slice(0,800)}));
}
function leverageInPlay(mark,lines){
  if(!mark)return {shown:0,offered:false};
  const words=(lines||[]).filter(r=>r.who==='me').map(r=>r.text);
  const npc=state?.npcs?.[mark.npc],names=[mark.npc,npc?.name,npc?.realName].filter(x=>x&&x.length>=2);
  const omitNames=value=>names.reduce((text,name)=>text.split(name).join(' '),String(value||''));
  const evidence=(mark.evidence||[]).filter(e=>words.some(w=>String(e.title||'').length>=4&&!/^已有证据/.test(e.title)&&String(w).includes(e.title)||leverageOverlap(omitNames(e.text),omitNames(w))));
  const fact=words.some(w=>leverageOverlap(omitNames(mark.fact),omitNames(w)));
  const offered=words.some(w=>mark.goalKind==='favor'?/宠爱|御前|侍寝|召见|圣眷|承宠|争宠|恩宠/.test(w):
    mark.goalKind==='fear'?/忌惮|体面|名声|收手|撤回|改口|担保|作保|差事/.test(w):
    leverageOverlap(mark.goalText||mark.goal,w));
  return {shown:Math.min(3,evidence.length+Number(fact)),offered};
}
function leverageScenePressure(mark,lines){
  if(!mark?.pressure)return null;
  const {shown,offered}=leverageInPlay(mark,lines);
  const chance=Math.max(10,Math.min(95,mark.pressure.chance+(shown?Math.min(12,shown*4):0)+(offered?5:-8)));
  return {...mark.pressure,shown,offered,chance,pressed:Number.isInteger(mark.pressure.roll)?mark.pressure.roll<chance:mark.pressure.pressed};
}
function leverageEvidenceMaids(s){
  const busy=new Set(spyLeverageRows(s).map(row=>row.evidenceAssignment?.maid).filter(Boolean));
  return servantRows(s).filter(({id,sv})=>['maid','matron'].includes(sv.role)&&!busy.has(id));
}
function resolveLeverageSearch(item,job){
  const rows=leverageEvidenceRows(item);
  if(job.roll>=job.chance||rows.length>=LEVERAGE_EVIDENCE_LIMIT){
    item.evidenceReport='未找到可核对的凭据，已用一次机会。';
    return false;
  }
  const forged=!!item.spyLeverage?.forgery,topic=pendText(item)||'这件事';
  const forms=[
    ['经手人的口供','经手人只肯私下说明原委，不愿在人前露面。'],
    ['值房登记','当日谁经手、什么时辰交班，簿上都有记录。'],
    ['旁证','另有一处记录可以拿来比对，前后两番说辞须得对得上。']
  ];
  const [title,proof]=forms.find(([label])=>!rows.some(row=>row.title===label))||forms[0];
  item.evidence=[...rows,{title,text:'「'+topic+'」：'+proof+(forged?'只证实相关背景，不证明伪件为真。':'')}];
  item.evidenceReport='找到'+title+'。';
  return true;
}
function collectLeverageEvidence(s,item,maidId=null,random=Math.random){
  if(!spyLeverageRows(s).includes(item)||!eligibleForgeryTarget(s,item.spyLeverage?.npc)||
    leverageEvidenceRows(item).length>=LEVERAGE_EVIDENCE_LIMIT||leverageEvidenceAttempts(item)>=LEVERAGE_EVIDENCE_LIMIT||item.evidenceAssignment)
    return null;
  const maid=maidId&&leverageEvidenceMaids(s).find(row=>row.id===maidId);
  if(maidId&&!maid||!maid&&(!(Number(s.energy)>=LEVERAGE_EVIDENCE_COST)||courtDetained(s)))return null;
  const n=leverageEvidenceAttempts(item)+1;
  const chance=leverageEvidenceChance(maid?servantWisdomValue(maid.sv,maid.id):wisdomOf(s));
  const job={roll:Math.floor(random()*100),chance};
  item.evidenceAttempts=n;
  if(maid){
    item.evidenceAssignment={...job,maid:maid.id,name:maid.n.name||maid.id,due:(Number(s.turn)||0)+1};
    item.evidenceReport='等'+item.evidenceAssignment.name+'下旬回来复命。';
    return {queued:true};
  }
  s.energy-=LEVERAGE_EVIDENCE_COST;
  return {found:resolveLeverageSearch(item,job)};
}
function tickLeverageEvidence(s){
  const results=[];
  for(const item of spyLeverageRows(s)){
    const job=item.evidenceAssignment;
    if(!job||!Number.isSafeInteger(job.due)||job.due>(Number(s.turn)||0))continue;
    delete item.evidenceAssignment;
    const available=servantRows(s).some(x=>x.id===job.maid)&&eligibleForgeryTarget(s,item.spyLeverage?.npc);
    if(available)resolveLeverageSearch(item,job);
    else item.evidenceReport='经手的人已无法办这趟差，未带回凭据。';
    results.push({id:item.id,text:job.name+'回报「'+pendText(item)+'」：'+item.evidenceReport});
  }
  return results;
}
function leveragePressure(s,item,spec){
  const chance=leveragePressureChance(item,spec);
  const roll=hashStr(JSON.stringify([s.protagonist?.name,s.world?.emperor?.name,s.turn||0,item.id,'施压']))%100;
  return {chance,roll,pressed:roll<chance};
}
/* 布局共用规则。攻方的把柄、应对方查到的反证分开保管，绝不把主控手里的
   spyLeverages 或她窥见的 NPC 隐私反算成 NPC 手中的罪证。概率均为百分点。 */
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
const LEVERAGE_EVIDENCE_LIMIT=LAYOUT_RULES.proofLimit,LEVERAGE_EVIDENCE_COST=LAYOUT_RULES.searchCost;
function layoutLevel(value){return [1,2,3].includes(Number(value))?Number(value):1}
function layoutTier(value){return LAYOUT_RULES.levels[layoutLevel(value)]}
function layoutQuality(item){
  const {level,quality,forgery}=item.spyLeverage||item;
  const q=forgery?.quality??quality;
  return Number.isFinite(q)?clamp01_100(Math.round(q)):level?layoutTier(level).quality:LAYOUT_RULES.legacyQuality;
}
function leverageEvidenceRows(item){
  const seen=new Set();
  return (Array.isArray(item?.evidence)?item.evidence:[]).filter(r=>{
    if(typeof r?.title!=='string'||!r.title.trim()||typeof r.text!=='string'||!r.text.trim())return false;
    const key=r.id||r.title.trim();
    if(seen.has(key)||seen.has(r.title.trim()))return false;
    seen.add(key);seen.add(r.title.trim());return true;
  }).slice(0,LAYOUT_RULES.proofLimit);
}
function verifiedLayoutEvidence(row){
  return (row?.steps||[]).filter(step=>row.found?.includes(step.id)).map((step,i)=>({
    id:step.id,title:step.title||'已核证词 '+(i+1),text:courtIntelEvidenceText(row,step)
  }));
}
function layoutSeed(s,id,created){
  // 新局有独立局号。无局号的旧档依旧按本档身份取种，开案以后只读锁定值。
  return 'v2:'+JSON.stringify([s.noticeRunId||s.protagonist?.name,s.world?.emperor?.name,id,created??null]);
}
function layoutDraw(seed,channel,range=100){
  // 旬号及案号连续时，直接取 FNV 的低位会偏向奇数或偶数。混合高低位后等分区间。
  let x=hashStr(channel+':'+seed);
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return ((x^(x>>>16))>>>0)/4294967296*range;
}
function layoutPercent(seed,channel){
  return String(seed).startsWith('v2:')?Math.floor(layoutDraw(seed,channel)):hashStr(channel+':'+seed)%100;
}
function layoutContest(s,{defender,quality,evidence,hasLeverage,actions=0}){
  const c=LAYOUT_RULES,limit=v=>Math.max(c.min,Math.min(100-c.min,v));
  const player=defender==='player',n=player?s.protagonist:s.npcs?.[defender];
  const raw=Number(n?.attributes?.才华),skill=Number.isFinite(raw)?Math.max(0,Math.round(raw)):c.talentBase;
  const talent=Math.round((Math.min(c.talentMax,skill)-c.talentBase)/c.talentStep);
  const fear=player?clamp01_100(Number(n?.attributes?.忌惮)||0):npcFearOf(n,defender);
  const standing=Math.floor(fear/c.fearStep)+Math.floor(rankScoreOf(n?.rank)/c.rankStep);
  // 实际掌握的把柄算一份底证，另计至多三份旁证。证据只影响成算。
  const proofs=Number(!!hasLeverage)+Math.max(0,Math.min(c.proofLimit,Number(evidence)||0));
  const strength=Math.round(c.base+c.qualityRate*quality+c.proof*proofs);
  const base=limit(strength-talent-standing);
  const chance=limit(base-actions);
  return {strength,talent,standing,chance,counter:100-chance,baseCounter:100-base};
}
function layoutOdds(item,s=state,evidence=leverageEvidenceRows(item).length){
  const l=item.spyLeverage;
  return layoutContest(s,{defender:l.npc,quality:layoutQuality(l),evidence,hasLeverage:!l.forgery}).chance;
}
function layoutRoll(s,id,created,chance,seed=layoutSeed(s,id,created)){
  const roll=layoutPercent(seed,'布局');
  return {roll,won:roll<chance};
}
function layoutRelation(s,id){
  const n=s.npcs?.[id],rs=s.relationships||{};
  const key=[id,n?.name,n?.realName].find(k=>k&&Object.hasOwn(rs,k))||id;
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
// 一件事已按自己的起因参与发难，附带掉的好感不能再独立生一条旧怨。
function layoutIncidentalLoss(s,id,before,after){
  if(after>=0||after>=before)return;
  const meta=s.schemeMeta??={lastSpawn:-99,tickTurn:-1};
  if(!meta.incidentalBonds||typeof meta.incidentalBonds!=='object'||Array.isArray(meta.incidentalBonds))meta.incidentalBonds={};
  const limits=meta.incidentalBonds;
  if(before>=(limits[id]??0))limits[id]=after;
}
// 主控和 NPC 各自的威势，与关系账里的好感、仇恨无关。
function changeIntrigueFear(s,id,delta){
  if(!s||!id||!Number.isFinite(delta)||!delta)return 0;
  const n=id==='player'?null:s.npcs?.[factionNpcKey(s,id)];
  const at=s.protagonist?.attributes;
  if(id==='player'?!at:!n||n.dead)return 0;
  const before=n?npcFearOf(n,id):clamp01_100(Number(at['忌惮'])||0);
  const after=clamp01_100(before+Math.round(delta));
  if(n)n.fear=after;
  else at['忌惮']=after;
  return after-before;
}
function layoutFearEffect(s,id,amount,label){
  const change=changeIntrigueFear(s,id,amount);
  return label+'忌惮 '+(change?(change>0?'+':'−')+Math.abs(change):amount>0?'已到上限':'已到底');
}
const LAYOUT_GOALS={
  fear:'削弱威势',favor:'削减帝宠',silver:'追缴份银',health:'损伤体质',bond:'离间盟友',
  story:'请托或让步',office:'撤去差事',exile:'发落冷宫'
};
const LEVERAGE_GOAL_PRESETS={
  fear:'让她少几分忌惮',favor:'让她少几分宠爱',silver:'追缴她的份银',health:'损伤她的体质',
  bond:'离间她与盟友',help:'让她帮自己办件事',custom:'自定义'
};
function layoutAllies(s,defender,attacker){
  const player=defender==='player',f=!player&&supplyFaction(s,defender);
  // 主控只知自己与谁相熟、宫谱上谁与谁同派，不能凭选项探出两人私下交情。
  return Object.keys(s.npcs||{}).filter(id=>{
    const n=s.npcs[id];
    if(id===defender||id===attacker||!n?.known||!isConsortNpc(id,n)||npcStoryExit(s,id))return false;
    return player?layoutRelation(s,id).value>0:f&&(factionNpcKey(s,f.leader)===id||talkFactionMember(s,f,id));
  }).sort((a,b)=>player?layoutRelation(s,b).value-layoutRelation(s,a).value:0);
}
function layoutNamedConsorts(s,text,except){
  return Object.keys(s.npcs||{}).filter(id=>id!==except&&s.npcs[id]&&isConsortNpc(id,s.npcs[id])&&
    allyVisitNames(s,id).some(name=>text.includes(name)));
}
function layoutTextPurpose(text,s=state,target){
  // 请托、否定句和含多个要求的话不猜处罚。明确要减哪一项才按该项执行。
  text=String(text||'').trim().replace(/[。！!]+$/,'');
  if(text===COURT_LEVERAGE_GOALS[1])return 'fear';
  if(!text||/不|别|勿|避免|免去|无须|莫|保住|自己|我的|主控|本宫/.test(text))return 'story';
  const matches=Object.entries({
    fear:/忌惮|威势/,favor:/宠爱|圣眷|帝宠/,silver:/银两|私银|份银|月银/,health:/体质/
  }).filter(([,pattern])=>pattern.test(text));
  if(matches.length!==1||/[，。；、]|同时|并且/.test(text)||layoutNamedConsorts(s,text,target).length)return 'story';
  return /减少|降低|削去|削减|少几分|失去|夺走|压一压|削弱|损伤|扣去|扣减|追缴|罚没/.test(text)?matches[0][0]:'story';
}
// 每案只能生成一项损失。界面与执行共用这个只读预览，只有结算时才调用扣减。
function layoutDamage(s,defender,level,{purpose,ally,emperor}){
  const c=LAYOUT_RULES,points=layoutTier(level).gain,player=defender==='player';
  const n=player?s.protagonist:s.npcs?.[defender];
  if(!n)return null;
  const name=player?'主控':npcLifeName(defender,s);
  const entry=(label,value,apply,floor=0)=>{
    const amount=purpose==='silver'?points*c.silverPerPoint:points;
    const loss=Math.min(amount,Math.max(0,(Number(value)||0)-floor));
    return {label,amount,loss,apply:()=>{if(loss)apply(loss)}};
  };
  if(purpose==='fear'){
    const value=player?n.attributes?.忌惮:npcFearOf(n,defender);
    return entry(name+'忌惮',value,loss=>changeIntrigueFear(s,defender,-loss));
  }
  if(purpose==='silver'){
    // 没有独立银账的旧妃嫔沿用本品月俸，首次真扣时才记余额，预览和读档不补发。
    const silver=n.silver??(player?0:monthlySalaryFor(n.rank));
    return entry((player?'':name)+'银两',silver,loss=>{n.silver=silver-loss});
  }
  if(purpose==='favor'){
    const rel=s.relationships?.[emperor];
    if(player&&rel==null)return null;
    if(!player)return entry(name+'宠爱',n.favor,loss=>{n.favor-=loss});
    if(typeof rel==='object')return entry('帝宠',rel.value,loss=>{rel.value-=loss});
    return entry('帝宠',rel,loss=>{s.relationships[emperor]-=loss});
  }
  if(purpose==='health'){
    const value=player?n.attributes?.体质:hiddenFormulaVitality(n,defender);
    return entry((player?'':name)+'体质',value,loss=>{
      if(player)n.attributes.体质-=loss;
      else{ensureConsortVitality(defender,n);n.formulaVitality=value-loss}
    },c.healthMin);
  }
  if(purpose==='bond'&&ally&&ally!==defender&&s.npcs?.[ally]&&!npcStoryExit(s,ally)){
    const other=npcLifeName(ally,s);
    if(player){
      const rel=layoutRelation(s,ally);
      if(rel.r==null)return null;
      return entry(other+'好感',rel.value,loss=>layoutRelationChange(s,ally,-loss),c.bondMin);
    }
    // 妃嫔彼此的交情沿用暗账中同一段关系的双向记法，不动盟友对主控的好感。
    const peer=s.npcs[ally],a=Number(n.lifeArc?.ties?.[ally])||0,b=Number(peer.lifeArc?.ties?.[defender])||0;
    return entry(name+'与'+other+'的交情',Math.min(a,b),loss=>{
      ((n.lifeArc??={}).ties??={})[ally]=a-loss;
      ((peer.lifeArc??={}).ties??={})[defender]=b-loss;
    },c.tieMin);
  }
  return null;
}
function settleLayoutEffects(s,{attacker,target,level,won,goal,known=false,protectedBy,receipt}){
  const player=attacker==='player',gain=layoutTier(level).gain,effects=[];
  const attackerName=player?'主控':known?npcLifeName(attacker,s):'发难者';
  const targetName=target==='player'?'主控':npcLifeName(target,s);
  effects.push(layoutFearEffect(s,won?attacker:target,gain,won?attackerName:targetName));
  if(!won){
    // 守方反制成功，发难者失势，原定目的落空。
    effects.push(layoutFearEffect(s,attacker,-gain,attackerName));
  }else if(!protectedBy){
    const d=layoutDamage(s,target,level,goal);
    if(d){
      d.apply();
      // 只记这次实际扣掉的数额。旧档没有这一列，不从故事或效果文案反推。
      if(receipt)receipt.loss=d.loss;
      effects.push(d.label+(d.loss?' −'+d.loss:'已到下限'));
    }
  }
  // 存档只记 NPC 对主控的私人态度。主控出手的交恶代价独立于输赢。
  if(player){
    const before=layoutRelation(s,target).value;
    const loss=-layoutRelationChange(s,target,-LAYOUT_RULES.goodwill);
    layoutIncidentalLoss(s,target,before,before-loss);
    effects.push(loss?'对主控好感 −'+loss:'对主控好感已到下限');
  }
  recalcFactionPower(s);
  return effects;
}
function layoutResultRows(s){return Array.isArray(s?.layoutResults)?s.layoutResults:[]}
// 对手只在结案时选一次应对。弱者借势要有真实的盟友，盟友也须有利可图。
function layoutRival(s,id){
  const n=s.npcs?.[id];
  return n&&isConsortNpc(id,n)&&!npcStoryExit(s,id)&&rankTitleOf(n.rank)!=='皇后'&&!n.topGrant&&
    !/幽禁|禁足|病重/.test(n.status||'')&&!(n.lifeArc?.penaltyUntil>s.turn)&&!courtInPeril(id,s)&&
    !supplyFaction(s,id)?.supplyTruce;
}
function layoutDisposition(n){
  const traits=npcTraits(n).join(' ');
  return {bold:/好胜|执拗|骄矜|果决|强势|刚烈|锋芒|孤傲/.test(traits),
    wary:/多疑|谨慎|圆滑|城府|机敏|精明|隐忍|坚忍/.test(traits),gentle:/怯懦|淡泊|温厚|宽厚|心软|温和/.test(traits)};
}
function layoutPatron(s,id){
  const n=s.npcs[id],f=supplyFaction(s,id),rule=LAYOUT_RULES.reaction;
  const ally=protagonistFactionOf(s);
  let best=0,backer;
  for(const [who,other] of Object.entries(s.npcs||{})){
    if(who===id||!layoutRival(s,who)||schemeHostReluctant(s,who))continue;
    const group=supplyFaction(s,who),bond=layoutRelation(s,who).value;
    if(bond>=rule.seekBond||group&&(group===ally||group.attitude==='盟友'))continue;
    const tie=Math.min(Number(n.lifeArc?.ties?.[who])||0,Number(other.lifeArc?.ties?.[id])||0);
    const kin=f&&f===group;
    if(tie<0||(!kin&&tie<rule.proxyBond))continue;
    const power=npcFearOf(other,who)-npcFearOf(n,id)+2*(rankScoreOf(other.rank)-rankScoreOf(n.rank));
    if(power<rule.proxyAdvantage||npcFearOf(other,who)+rule.avoidGap<Number(s.protagonist?.attributes?.忌惮))continue;
    const lead=kin&&group.leader===who;
    if(!lead&&tie<rule.proxyBond&&!(bond<0||group?.attitude==='敌对'))continue;
    const score=power+tie+(lead?16:0)-bond;
    if(score>best){backer=who;best=score}
  }
  return backer;
}
// 银两按原来的兑换口径折回点数。只看未了的实损，不拿好感代替威势，也不把原告的物证交给对手。
function layoutInjury(r){
  if(r?.status!=='success'||!Number.isFinite(r.loss)||r.loss<=0||
    !['favor','fear','silver','health','bond'].includes(r.purpose))return 0;
  return Math.min(layoutTier(r.level).gain,r.loss/(r.purpose==='silver'?LAYOUT_RULES.silverPerPoint:1));
}
function layoutReconciled(s,id,r){
  if(!Number.isFinite(r?.bondAfter))return false;
  const value=layoutRelation(s,id).value;
  return value>=BOND_GATE.factionOutreach&&value-r.bondAfter>=LAYOUT_RULES.reaction.repair;
}
function layoutGrudge(s,id,current){
  const c=LAYOUT_RULES.reaction,turn=Number(s.turn)||0;
  const rows=layoutResultRows(s).filter(r=>!r.usedAgainstPlayer&&turn>=r.turn&&turn-r.turn<=c.memory&&
    layoutInjury(r)&&sameSchemeActor(s,id,r.target)&&!layoutReconciled(s,id,r));
  if(current&&layoutInjury(current)&&sameSchemeActor(s,id,current.target))rows.push(current);
  const points=rows.reduce((a,r)=>a+layoutInjury(r)*(turn-r.turn>LAYOUT_RULES.historyTurns?0.5:1),0);
  return {rows,points:Math.min(c.cap,points)};
}
function layoutStanding(s,id){
  const n=s.npcs[id],f=supplyFaction(s,id),c=LAYOUT_RULES.reaction;
  const {value,r}=layoutRelation(s,id);
  const rank=rankScoreOf(n.rank)-rankScoreOf(s.protagonist?.rank);
  const gap=npcFearOf(n,id)-(Number(s.protagonist?.attributes?.忌惮)||0);
  const hostile=f?.attitude==='敌对'||n.stance==='敌对',hate=r?.type==='仇恨'||value<=-20;
  const aligned=!!f&&(f.attitude==='盟友'||f===protagonistFactionOf(s));
  const power=gap+2*Math.max(-c.rankCap,Math.min(c.rankCap,rank))+(hostile&&f?.power>=50?8:0);
  return {value,rank,gap,hostile,hate,aligned,power};
}
function layoutReaction(s,receipt){
  const id=factionNpcKey(s,receipt.judge||receipt.target),n=s.npcs?.[id];
  if(!n||!isConsortNpc(id,n))return '';
  if(receipt.status==='exposed')return '还击';
  const c=LAYOUT_RULES.reaction,{bold,wary,gentle}=layoutDisposition(n);
  const {value,hostile,hate,aligned,power}=layoutStanding(s,id);
  const {points,rows}=layoutGrudge(s,id,receipt);
  const seed=layoutSeed(s,receipt.id,receipt.turn),roll=layoutPercent(seed,'态度');
  const inclined=value>=c.seekBond||aligned&&value>=0;
  // 同盟和旧交更愿修好，但反复受损或确有切身利益时也会重新权衡。
  if(inclined&&!hate&&!hostile){
    const p=c.peace;
    const peace=p.base+(value>=BOND_GATE.factionOutreach?p.close:0)+(aligned?p.aligned:0)+(gentle?p.gentle:0)
      -(bold?p.bold:0)-p.harm*points-(rows.length>1?p.repeated:0);
    if(!points||roll<peace)return '拉拢';
  }
  const weak=power<=-c.avoidGap||schemeHostReluctant(s,id)&&!(points&&power>=0);
  if((weak||wary&&power<10)&&layoutRival(s,id)){
    const backer=layoutPatron(s,id),p=c.proxy;
    const proxy=p.base+(wary?p.wary:0)+(bold?p.bold:0)+(hostile||hate?p.hostile:0)+(points?p.hurt:0);
    if(backer&&roll<proxy){
      receipt.backer=backer;
      return '借势';
    }
  }
  if(weak&&value>-55){
    if(points&&wary&&power>-2*c.avoidGap&&roll<c.hold.weak)return '隐忍';
    return inclined?'拉拢':'避让';
  }
  // 用独立的点数比较出手意愿，避免让刚好错过修好的人必然选同一条路。
  const stake=rows.at(-1)?.purpose;
  const conflict=stake==='favor'?mlFavor(s)>0&&n.favor>0:stake==='fear'||stake==='bond';
  const a=c.attack,hold=c.hold;
  const chance=a.base+c.pressure*points+(conflict?a.conflict:0)+(bold?a.bold:0)-(wary?a.wary:0)
    -(gentle?a.gentle:0)+(hostile||hate?a.hostile:0)+Math.max(-a.powerCap,Math.min(a.powerCap,power/2))
    -value/2-(aligned?a.aligned:0);
  const floor=(hostile||hate)&&power>=0?a.feud:a.minimum;
  const ready=Math.max(floor,Math.min(a.maximum,chance));
  const choice=layoutPercent(seed,'出手');
  if(choice<ready)return '还击';
  if(points&&choice<ready+(wary?hold.wary:hold.ordinary)+(rows.length>1?hold.repeated:0))return '隐忍';
  return value>=-4&&(inclined||wary||power>=0)?'拉拢':'避让';
}
// 这些回音是玩家看得见的行为。没有公开动机、借谁的手或下一步的胜负。
function layoutReactionsAtDawn(s){
  for(const r of layoutResultRows(s)){
    if(!r.reaction||r.echo||r.turn!==s.turn-1)continue;
    if(layoutResultRows(s).findLast(x=>x.turn===r.turn&&(x.judge||x.target)===(r.judge||r.target))!==r)continue;
    const id=factionNpcKey(s,r.judge||r.target);
    const n=s.npcs?.[id];
    if(!n||npcStoryExit(s,id))continue;
    const who=npcLifeName(id,s),won=r.status==='success',style=layoutDisposition(n);
    const subject={
      favor:['御前的事','召见的次序','御前再问起那一节，别让传话的人挑开咱们'],
      silver:['银钱的出入','当日经手的银钱','来日两边先对过账，也免得互相猜疑'],
      fear:['当众传下的吩咐','是谁先把话传到众人跟前','两边的吩咐总要留几分余地'],
      health:['问安的时辰','那一日来回问话的时辰','下回若为问安的事耽搁，只管叫我替你分说'],
      bond:['两宫的往还','两宫来往的口信','旁人传的话未必准，还是咱们自己讲清楚好']
    }[r.purpose]||['上回相谈的事','上回谁听见了那番话','日后有事，先叫人来同我说'];
    const topic={allotment:'份例的事',rumor:'宫门往来的事',frame:'那件东西的来历',steal:'御前的事',
      divide:'两宫的往来',medicine:'调养的事',seat:'席次',music:'那支曲子',duty:'当值的安排'}[responseKind(r.leverage)];
    const [interest,probe,offer]=topic?[topic,'上回是谁先向你提起'+topic,'下回再问起'+topic+'，咱们当面把话说清楚']:subject;
    const via=style.bold?'送来的话很直':style.wary?'让人隔着帘子传了一句':'捎来一句话';
    // 不能出面的日子仍给看得见的回音。不能泄露禁足内情，更不能让她违禁去调人查事。
    const silent=!layoutRival(s,id);
    const line=silent?'你问起'+who+'那边的动静。守门的回说：「自打上回的事，到今日还没见那边派人来。」':{
      拉拢:who+via+'：「'+(won?'上回那一着，我认了。':'上回那些话，往后谁也别再提了。')+offer+'。」',
      避让:who+'交代了值房，凡是'+interest+'都照例回话。传到你这里的也只有一句：「'+
        (style.gentle?'别叫我们主子为难了。':'往后请从公处递进来。')+'」',
      还击:who+'让人到你宫门前打听'+probe+'。'+(style.bold?'来人报了主子的名号，把要问的话留在了门上。':'问事的人只说是对旧例，一听要留下姓名便走了。'),
      隐忍:who+'把来问'+interest+'的人都请了回去。'+(style.wary?'只叫值房记下是谁来问、几时走的。':'散了人，她才低声吩咐：「这件事先搁着。」'),
      借势:who+'没亲自出面。她那边过来传话的却多说了半句：「'+interest+'，我们主子已托人问去了。」'
    }[r.reaction];
    if(!line)continue;
    r.echo={turn:s.turn,text:line,silent};
    npcLifeIssue(id,'暗流/回音/'+r.id,line);
  }
}
function recentLayoutReaction(s,id){
  const turn=Number(s.turn)||0;
  const last=layoutResultRows(s).findLast(r=>r?.reaction&&turn>=r.turn&&sameSchemeActor(s,id,r.judge||r.target));
  if(!last||layoutReconciled(s,id,last)||last.usedAgainstPlayer&&pendingResponse(s)?.response.source?.id!==last.id)return;
  if(turn-last.turn<=(last.reaction==='隐忍'?LAYOUT_RULES.reaction.memory:LAYOUT_RULES.historyTurns))return last;
}
function recordLeverageResult(s,item,receipt){
  if(receipt.loss>0)receipt.bondAfter=layoutRelation(s,receipt.target).value;
  receipt.reaction=layoutReaction(s,receipt);
  s.spyLeverages=spyLeverageRows(s).filter(x=>x!==item);
  s.layoutResults=[...layoutResultRows(s),receipt].slice(-LAYOUT_RULES.recordLimit);
  return receipt;
}
function resolveLeverageLayout(s,item,selection){
  const lever=item?.spyLeverage,target=lever?.npc,n=s?.npcs?.[target];
  if(!n||!item.id||!spyLeverageRows(s).includes(item)||npcStoryExit(s,target))return null;
  const spec=leverageGoalSpec(item,selection,s);
  if(!spec||!LEVERAGE_NEW_GOALS.has(spec.id)||!spec.purpose)return null;
  const id='布局-'+item.id,level=layoutLevel(lever.level),c=LAYOUT_RULES;
  if(layoutResultRows(s).some(r=>r.id===id))return null;
  const quality=layoutQuality(lever),count=leverageEvidenceRows(item).length,chance=layoutOdds(item,s);
  const {roll,won}=layoutRoll(s,item.id,item.createdTurn,chance);
  const e=c.exposure;
  const exposed=!won&&!!lever.forgery&&layoutPercent(layoutSeed(s,item.id,item.createdTurn),'败露')<
    Math.max(e.min,e.base-Math.floor(quality/e.qualityStep)-count*e.proof);
  const status=won?'success':exposed?'exposed':'failure';
  const title=won?'布局得手':exposed?'伪造败露':'布局未成';
  const name=npcLifeName(target,s);
  const summary=name+' · '+spec.goal+(won?'，此事已办成。':exposed?'，伪件被识破，所求未成。':'，未能办成。');
  const receipt={id,target,name,title,level,turn:Number(s.turn)||0,goal:spec.goal,purpose:spec.purpose,ally:spec.ally||null,status,chance,roll,quality,
    leverage:lever.fact,evidenceCount:count,evidence:leverageEvidenceRows(item).map(x=>x.title),summary};
  // 要在扣掉对方威势之前比较，结案后再算会把刚发生的损失当成原有优势。
  const withoutProof=won&&count?layoutOdds(item,s,0):chance;
  receipt.effect=settleLayoutEffects(s,{attacker:'player',level,won,goal:spec,target,receipt}).join(' · ');
  prepareLayoutStory(s,receipt,item,{atFloor:receipt.loss===0,withoutProof});
  return recordLeverageResult(s,item,receipt);
}

function spyLeverageRows(s=state){
  return Array.isArray(s?.spyLeverages)?s.spyLeverages:[];
}
function spyLeverageByKey(key,s=state){
  return spyLeverageRows(s).find(item=>pendingKey(item)===key);
}
function migrateSpyLeverages(s){
  const old=Array.isArray(s.pending)?s.pending:[];
  const rows=[],seen=new Set();
  for(const raw of [...spyLeverageRows(s),...old]){
    const lead=normalizeSpyLeverage(raw?.spyLeverage);
    if(!lead)continue;
    const turn=Number.isInteger(raw.createdTurn)?raw.createdTurn:Number(raw.touch)||0;
    const id=typeof raw.id==='string'&&raw.id?raw.id:'spy-leverage-'+lead.npc+'-'+turn;
    if(seen.has(id))continue;
    seen.add(id);
    const verified=id.startsWith('verified-')&&courtIntelRows(s).find(x=>x.id===id.slice(9)&&x.closed&&x.awarded);
    const evidence=Array.isArray(raw.evidence)?leverageEvidenceRows(raw):verified?verifiedLayoutEvidence(verified):
      raw.discoverySource==='御花园偶得'?[{title:'御花园亲见',text:lead.fact}]:[];
    if(!layoutResultRows(s).some(r=>r.id==='布局-'+id))
      rows.push({...raw,id,t:pendText(raw)||'把柄·'+lead.npc,createdTurn:turn,spyLeverage:lead,evidence});
  }
  s.spyLeverages=rows;
  s.pending=old.filter(raw=>!normalizeSpyLeverage(raw?.spyLeverage));
}
function spyLeverageDue(s,id){
  const spy=s?.npcs?.[id]?.spy;
  return !!(spy?.active&&Number(s.turn||0)-Math.max(Number(spy.since)||0,Number(spy.lastLeverage)||0,Number(spy.lastIntel)||0)>=3);
}
function spyCanBringLead(s,id){
  return spyLeverageDue(s,id)&&s.npcs[id].spy.lastReport!==(s.turn||0);
}
function normalizeProxyGift(value){
  if(!value||typeof value!=='object'||Array.isArray(value))return null;
  const {carrier,target,item}=value;
  if(typeof carrier!=='string'||!carrier.trim()||typeof target!=='string'||!target.trim()||
     !item||typeof item!=='object'||Array.isArray(item)||typeof item.name!=='string'||!item.name.trim())return null;
  return {carrier:carrier.slice(0,60),target:target.slice(0,60),item:{...item,count:1}};
}
function normalizePending(arr,turn=0){ // 旧档字符串视为已发酵
  const rows=new Map();
  for(const x of Array.isArray(arr)?arr:[]){
    const t=pendText(x).trim();
    const rowKey=(x?.proxyGift||x?.allyVisit||x?.dialogueGift||isHeirRiteRow(x))&&x.id?x.id:t;
    if(!t||rows.has(rowKey))continue;
    rows.set(rowKey,typeof x==='string'?{t,touch:turn-STALE_PLOT_XUN,staleMiss:0}:{
      t,touch:Number.isFinite(x.touch)?x.touch:turn,staleMiss:Number(x.staleMiss)||0,
      ...(typeof x.id==='string'&&x.id?{id:x.id}:{}),
      ...(Number.isInteger(x.createdTurn)?{createdTurn:x.createdTurn}:{}),
      ...(normalizeSpyLeverage(x.spyLeverage)?{spyLeverage:normalizeSpyLeverage(x.spyLeverage)}:{}),
      ...(normalizeProxyGift(x.proxyGift)?{proxyGift:normalizeProxyGift(x.proxyGift)}:{}),
      ...(x.id?.startsWith?.('faction-talk-')&&normalizeTalkFaction(x.factionTalk)?
        {factionTalk:normalizeTalkFaction(x.factionTalk)}:{}),
      ...(typeof x.allyVisit==='string'&&x.id?.startsWith?.('ally-visit-')&&Number.isInteger(x.work?.due)?{allyVisit:x.allyVisit}:{}),
      ...(x.id?.startsWith?.('dialogue-gift-')&&['give','receive'].includes(x.dialogueGift?.direction)&&typeof x.dialogueGift.npc==='string'&&typeof x.dialogueGift.item==='string'?
        {dialogueGift:{npc:x.dialogueGift.npc,direction:x.dialogueGift.direction,item:x.dialogueGift.item.slice(0,46)}}:{}),
      ...(['player','npc'].includes(x.dialogueTask?.actor)&&typeof x.dialogueTask.npc==='string'?{dialogueTask:{
        actor:x.dialogueTask.actor,npc:x.dialogueTask.npc,
        ...(x.dialogueTask.kind===FACTION_INVITATION_REPLY?{kind:FACTION_INVITATION_REPLY}:{})
      }}:{}),
      ...(Number.isInteger(x.staleCheckedTurn)?{staleCheckedTurn:x.staleCheckedTurn}:{}),
      ...(x.note?{note:String(x.note).slice(0,120)}:{}),
      ...(x.next?{next:String(x.next).slice(0,90)}:{}),
      ...(normalizePendingDelivery(x.delivery)!==undefined?{delivery:normalizePendingDelivery(x.delivery)}:{}),
      ...(x.work&&typeof x.work==='object'?{work:{
        note:String(x.work.note||'').slice(0,120),next:String(x.work.next||'').slice(0,90),
        due:Number.isInteger(x.work.due)?x.work.due:null,
        ...(Number.isInteger(x.work.replyMisses)&&x.work.replyMisses>0?{replyMisses:x.work.replyMisses}:{}),
        ...(normalizePendingDelivery(x.work.delivery)!==undefined?{delivery:normalizePendingDelivery(x.work.delivery)}:{})
      }}:{})
    });
  }
  const result=[...rows.values()];
  for(const row of result){
    if(row.work&&row.dialogueTask?.actor==='npc'&&!dialogueTaskManaged(row)&&row.work.due==null){
      // A promise to report back has a due date even if the NPC gave none.
      row.work.due=Math.min(turn,(row.createdTurn??row.touch??turn)+2);
    }
  }
  return result;
}
function pendingDelta(patch){
  const list=x=>x==null?[]:Array.isArray(x)?x.slice():[x];
  const delta=patch&&typeof patch==='object'&&!Array.isArray(patch)&&('add' in patch||'remove' in patch||'update' in patch);
  return {add:list(delta?patch.add:patch),update:list(delta?patch.update:null),remove:list(delta?patch.remove:null)};
}
function applyPendingPatch(patch){
  const {add,update,remove}=pendingDelta(patch);
  const gone=new Set(remove.map(x=>pendingExact(x)).filter(x=>x&&!dialogueTaskManaged(x)&&!x.dialogueTask));
  for(const u of update){
    const item=pendingExact(u);if(item&&!dialogueTaskManaged(item)&&!item.dialogueTask&&!gone.has(item))pendingRecord(item,u);
  }
  for(const x of add){
    const text=pendText(x).trim();
    if(feastDutyPending(x)||feastJob()&&/掌宴|宴差|核签引座|席签|掌席女史/.test(text))continue;
    if(heirRiteTitleMatches(state,text))continue; // 皇嗣礼仪由日程维护，模型不得补回旧待办。
    if(factionInvitationReplyTopic(text+' '+(x?.next||'')))continue; // 入系答复只由整场台词审查登记。
    const item=pendingExact(x);
    const tracked=(state.pending||[]).some(row=>(row.dialogueTask||row.dialogueGift||row.allyVisit)&&pendingSimilar(pendText(row),text));
    if(text&&!tracked&&!dialogueTaskManaged(item)&&!item?.dialogueTask&&!gone.has(item)&&!/当票|赎当|已逾期/.test(text))addPending(x);
  }
  if(gone.size)state.pending=(state.pending||[]).filter(x=>!gone.has(x));
}
function pendingKey(item){return encodeURIComponent(item?.id||pendText(item)).replaceAll("'",'%27')}
function pendingByKey(key){return (state.pending||[]).find(item=>pendingKey(item)===key)}
function matchPending(ctxList){ // 与给定语境相关的待续琐事（同 matchLeads 的命中规则）
  const cvs=(ctxList||[]).map(s=>String(s||'').trim()).filter(s=>s.length>=2);
  if(!cvs.length||!state)return[];
  return (state.pending||[]).filter(x=>{
    const hay=pendText(x);if(x.work||!hay)return false;
    return cvs.some(cv=>{
      if(hay.includes(cv))return true;
      for(let i=0;i+2<=cv.length;i++)if(hay.includes(cv.slice(i,i+2)))return true;
      return false;
    });
  });
}
// 判断是否有连续两字（手作四字）相同即可。较长的有效片段一定也含这样的短片段。
// 每项任务只建一次词表，避免给行囊里的每件物品重切整段文字。
const PLOT_GENERIC_WORDS=['主线','任务','剧情','进行','完成','兑现','需要','送去','送到','做成','一件','此事','这件','当面','已有','目前','所托','约定','先皇后'];
function plotTextMatcher(hay,size){
  const keys=new Set();
  for(let i=0;i+size<=hay.length;i++){
    const key=hay.slice(i,i+size);
    if(!PLOT_GENERIC_WORDS.some(word=>key.includes(word)))keys.add(key);
  }
  return text=>{
    for(let i=0;i+size<=text.length;i++)if(keys.has(text.slice(i,i+size)))return true;
    return false;
  };
}
function plotEvidenceItems(inventory,plot,hay){
  const matches=plotTextMatcher(hay,2),direct=[],similar=[];
  const details=[hay,plot.next,plot.goal,plot.win].join('\n');
  for(const it of inventory){
    if(!it?.name||Number(it.count)===0)continue;
    if((it.plotId&&it.plotId===plot.id)||details.includes(it.name))direct.push(it);
    else if(matches(String(it.name)))similar.push(it);
  }
  // 任务明指的旧物和专用凭证全留。共用「丝帕」一类字样的只取近期几件，不能据此推断已交付。
  return direct.concat(similar.slice(-4));
}
function adjudicatePlots(skipDice,mode){ // 续已有的事，排定节宴和暗流发难。玩家自己安排的事和宴席不接管到期引线。
  repairPlotTimes();
  recallCourtScenes(state);
  const now=xunSerial(state.time);
  const meta=ensurePlotMeta();
  const fest=festivalOf(state.time); // 本旬固定节宴（月旬写死，不参与掷骰）
  const festJoining=!!fest&&mode?.kind==='fest'&&state.lastFestSerial!==now&&!courtDetained(state); // 没有点赴宴，就不允许把日历当作主控出场
  for(const p of activePlots())if(p.touch==null)p.touch=now; // 旧档无 touch 字段：以本旬起算，避免一涌而上全判发酵
  const exits=storyExitAliases(state);
  const eligible=activePlots().filter(p=>!exits.has(p.who)&&!exits.has(p.actor)&&![p.title,p.goal,p.next].some(t=>storyExitText(t,exits))&&p.id!==DESTINY_PLOT_ID&&!p.schemeId&&(p.earliest==null||now>=p.earliest)); // 命途与暗流的时刻各自管，避免与到期台账双重触发
  const firstDate=now-(state.time.fastMonth?1:0);
  const dueAll=eligible.filter(p=>p.latest!=null&&p.latest>=firstDate&&p.latest<=now);
  const overdueAll=eligible.filter(p=>p.latest!=null&&firstDate>p.latest);
  // 玩家自己安排的事、以及固定节宴，都不背到期引线的额度：引线改由旬首单独开一场兑现（_xunStartPop），
  // 这两类场次里它们只作旁白压力，不强制、不结账，免得「查账」变成「忽然又一场别人找上门」
  const parked=!!(mode&&(mode.kind==='act'||mode.kind==='fest'||mode.kind==='intervene'));
  const staleAll=eligible.filter(p=>!courtAlreadyShown(p)&&!p.rumor&&p.latest==null&&now-(p.touch??now)>=STALE_PLOT_XUN); // 无期限条目久未推进：发酵（传闻不催，等玩家追查或自然错过）
  const pendStaleAll=(state.pending||[]).filter(x=>!courtAlreadyShown(x)&&!x.work&&!x.spyLeverage&&!storyExitText(pendText(x),exits)&&(state.turn||0)-(x.touch??state.turn)>=STALE_PLOT_XUN); // 已立为在办的待办由办理对话结算
  const parkedList=parked?[...overdueAll,...dueAll]:[];
  const due=parked?[]:dueAll;
  const overdue=parked?[]:overdueAll;
  const stale=parked?[]:staleAll;
  const pendStale=parked?[]:pendStaleAll;
  const hasMain=(state.plots||[]).some(p=>p.stage==='进行中'&&p.line==='主线'); // 主线断档检测：进行中的主线清零即须发布新主线，主线没有"完结散场"
  const graceNow=(meta.graceTurn||0)>(state.turn||0); // 新入宫缓冲期不开新主线：引导内容已占剧情额度
  const needMain=!graceNow&&!hasMain&&!state.mainLine&&eligible.some(p=>!p.rumor&&p.line!=='目标'&&!BOOKKEEPING_RE.test([p.title,p.goal,p.next].join(' '))); // 有命途时不再随机发主线：主线由三途接手
  const ledged=activePlots().filter(p=>p.id!==DESTINY_PLOT_ID&&!p.schemeId&&!p.factionId); // 玩家要自己背的支线账（命途、暗流、派系各有各的账，不计入容量）
  const invLedged=ledged.filter(p=>INVESTIGATION_RE.test(`${p.title||''}${p.goal||''}${p.note||''}${p.next||''}`));
  const mainPub=needMain&&!skipDice&&!mode&&!(due.length||overdue.length)&&((meta.lastEventTurn??-99)<(state.turn||0)); // 主线断档：到期/超期主线优先（死线当场兑现）；与在途引线、发酵条目共存可同场处置；本旬剧情额度已用掉则顺延至本旬后续行动或下一旬
  const emp=adjudicateEmperor(now,{due,overdue,stale,pendStale,mainPub:!!mainPub,skipDice:!!skipDice,playerAct:!!(mode&&mode.kind==='act')}); // 恩宠账与剧情账并行裁决
  const sch=festJoining?{lines:[],fire:[],clues:[]}:adjudicateSchemes(now); // 暗流账：布子给征兆、发难必演；不靠模型自觉
  const schemeFire=sch.fire.length>0;
  const lines=[];
  if(festJoining){lines.push(festivalBlock(fest));lines.push(festApproachBlock(fest,meta,now));}
  else if(fest&&state.lastFestSerial===now)lines.push(`【节令】主控已赴「${fest.name}」，不再重复摆宴；只在自然相关时承接余波。`);
  else if(fest)lines.push(`【节令·仅作背景】本旬宫中有「${fest.name}」，主控尚未选择赴宴。只可写宫里备宴或旁人赴席，不得替主控赴宴、写席上对话、发放赴宴奖或惩罚缺席。`);
  else {const soon=festivalSoon(state.time);if(soon)lines.push(`【节令·预告】下一场固定节宴：${festWhen(soon.fest)}「${soon.fest.name}」（每年此旬必至）。本旬不必演，可让主控听见备办风声，或提前备办献物、衣裳、贺礼。`)}
  if(overdue.length)lines.push(`【须立即兑现·已超期】${overdue.map(describePlot).join('；')}。本轮必须触发，且正文须体现其搁置期间发酵的后果；原场景不成立时，改写为符合当前处境的兑现方式。`);
  if(due.length)lines.push(`【须兑现·本旬到期】${due.map(describePlot).join('；')}。本轮必须触发，嵌入主控所选重心场景自然发生。`);
  if(parked&&(parkedList.length||staleAll.length||pendStaleAll.length)){
    const others=[...parkedList.map(describePlot),...staleAll.map(describePlot),...pendStaleAll.map(pendText)];
    lines.push(mode.kind==='fest'
      ? `【节宴·另案】这些账目不在本场宴里了结：${others.join('；')}。宴是照常过的，不因它们改戏；席间有人顺口提起、或主控自己想起，带一句即可，不当场逼迫、不结账，下个旬首另行催办。`
      : `【另案·不占本轮额度】${others.join('；')}。这些已在本旬旬首摆到台面（尚未了结的下个旬首再催）；本轮只办你自己安排的这件事——不另开场、不结算它们；若安排恰好与其中的人、地方对得上，顺口带一句即可。`);
  }
  if(ledged.length>=PLOT_ACTIVE_CAP)lines.push(`【账满·不再立新】在途 ${ledged.length} 条，已到上限 ${PLOT_ACTIVE_CAP} 条。本轮不得新增 line="支线/引线/敌对" 的条目：要用的新线头并进最贴近的一条（改它的 next 与 note），或只作一句传闻写进正文与 haremNews。先把旧的兑现或作废，再谈新的。`);
  else if(ledged.length>=3)lines.push(`【账上有 ${ledged.length} 条】新立条目之前先问一句：这件事能不能并进现有的哪一条（改它的 next）？能并就并，不能并才新立。`);
  if(invLedged.some(p=>due.includes(p)||overdue.includes(p)||stale.includes(p)))lines.push(`【旧查证线】本场牵涉的查证线：${invLedged.filter(p=>due.includes(p)||overdue.includes(p)||stale.includes(p)).map(p=>`「${p.title}」（下一步：${p.next||p.note||'未写'}）`).join('；')}。旧查证线只在本场选中或到期时承接，其他场合不提；新剧情不得从翻查账簿、底档、份例单开始。查证线每次出场都要交付一件实测——可入行囊的实物、一个能找的人与去处、或对得上的实证（日期、笔迹、药味、经手人）；不得再写「又听说」「又查到半页」「线索指向某处」这类原地打转。`);
  if(stale.length)lines.push(`【须处理·搁置发酵】${stale.map(describePlot).join('；')}。已悬置 ${STALE_PLOT_XUN} 旬以上无人推进，本旬须逐一处理：①仍活着的线——当旬兑现为剧情，旬首直接弹出（hasEvent=true，优先 scene 对话）；②情形已变——改写期限，在 note 说明理由并给出新 dueText；③机会已过——作废，注明搁置期间的发酵后果（对方态度、机会流失等）。连续 ${STALE_AUTO_EXPIRE} 旬列入此块仍不回写，前端将自动作废该线。`);
  const freshPend=(state.pending||[]).filter(x=>!courtAlreadyShown(x)&&!x.work&&!pendStale.includes(x));
  if(freshPend.length)lines.push(`【待续琐事·挂账中】${freshPend.map(x=>pendText(x)).join('；')}。这些已在账上（非剧情）：请在本旬演绎中自然兑现或交代一句进展——办妥的把原文填入 statePatch.pending.remove；有实际进展但还需时日的，用 statePatch.pending.update 按原主题原地写 note、next、必要时 wait（还要等几旬），不要另立一条。`);
  if(pendStale.length)lines.push(`【须处理·琐事发酵】${pendStale.map(x=>pendText(x)).join('；')}。挂账超 ${STALE_PLOT_XUN} 旬未办，同样须在本旬逐一处理：①本旬办掉——演绎中顺手办完，把原文填入 statePatch.pending.remove；②升级为剧情——移除原文，在 statePatch.plots 立为引线；③确有进展仍需时日——用 statePatch.pending.update 按原主题写 note、next，确需等待才写 wait（还要等几旬）。采买、传话、送物、回礼等举手之劳不得以"仍需时日"拖延，本旬办掉；连续 ${STALE_AUTO_EXPIRE} 旬列入仍无变动，前端自动清除。`);
  const invInPlay=[...due,...overdue,...stale].filter(p=>INVESTIGATION_RE.test(`${p.title||''}${p.goal||''}${p.note||''}${p.next||''}`));
  if(mainPub&&!schemeFire)lines.push(`【发布·新主线（可选）】剧情账中已无进行中的主线。若这两三旬里确有自然长出的线头（位份、子嗣、母族、派系、才艺、身体、眼前实事等已在演的伏笔），可开立一条新主线：从主控处境与既有伏笔长出来，与在途引线、发酵条目并行不悖——若本旬同时列有须处置的发酵条目，可同一场戏处置：了结旧事时引出新线头；新主线以剧情对话 scene 结构呈现，就此停止，不结算应对后果。若确无线头，就空着本轮不发布：不要为了填主线槽位硬编名字、硬挂期限，也不要拿不相干的在途支线改个标题充数。发布时以 statePatch.plots 新增一条 line="主线" 的台账条目（id 用 "p-" 加与内容相符的短标题，goal 写清要做什么、找谁、怎样算成，note 一句话写清走向；dueText 只写这一件事真正的期限，如「九月内」「三旬内」，没有期限就不写——起于与限期由前端按 dueText 换算，不要写 earliest/latest 数字）。${meta._mainMissed?'此前已提示开立新主线仍未见台账回写：仍无自然线头就继续空着，不必硬补。':''}`);
  else if(festJoining)lines.push('本旬的主戏就是这场宴：照常开、照常散，不另开别的剧情；到期与发酵的条目不在宴上了结，留待旬首另行处置。');
  if(invInPlay.length)lines.push(`【查证·本场交付】${invInPlay.map(p=>`「${p.title}」`).join('、')} 是查证线：本场必须让它往前挪一整步——拿到一件实物（入行囊）、见到一个能问出话的人并知道去哪儿找、或对上一处实证（日期、笔迹、药味、经手人）。只添一句「还在查」「有了眉目」视为没办，不得换 next。`);
  if(mode&&mode.kind==='act')lines.push('本轮是玩家自己安排的一件事，属额外的实事：先把它办完整、办出结果（成或不成都要有下文与代价）；只有此事碰上已在发展的暗流、人物近况或旧约，才演关联的一步，仍照常完成玩家安排。');
  if(mode&&mode.kind==='fest')lines.push('本场是照常过的宴：先入席、看场面，不预设有人发难或找主控麻烦；有人搭话也只就那一层说完。');
  else if(stale.length||pendStale.length)lines.push('【触发·发酵条目优先】本旬的主要剧情额度用于处理上述搁置发酵条目（含琐事），不再另开新剧情；处理完毕并回写台账后，本旬其余安排照常演绎养成。');
  else if(!due.length&&!overdue.length&&!schemeFire)lines.push('本轮只承接已给出的行事、来访、暗流或人物近况。寻常照面无需冲突，当前情无事可接时，照常办事或聊天。');
  if(due.length||overdue.length)lines.push('本旬至多突出一条主要剧情；到期剧情兑现时 hasEvent=true，给出选项或 scene 对话后停止，不结算应对后果。');
  else if(stale.length||pendStale.length)lines.push('发酵条目兑现时 hasEvent=true，给出选项或 scene 对话后停止，不结算应对后果；改写期限或作废（琐事办掉/升级/改写）则 hasEvent 可保持 false，但 statePatch.plots 与 statePatch.pending 必须回写。');
  else if(mainPub)lines.push('新主线是可选件：确有自然线头才发，每旬至多一条；没有就空着，不必硬编。发布时以 scene 对话呈现，等待玩家应对；与发酵条目同场时 hasEvent 随那场处置戏；条目随本轮 statePatch.plots 落账，标题要与 goal 说同一件事，dueText 只写真实期限或不写。');
  for(const l of emp.lines)lines.push(l);
  for(const l of sch.lines)lines.push(l);
  if(schemeFire)lines.push('本旬主戏是暗流发难：hasEvent=true，用 scene 开场，等玩家应对。结果不掷骰：由你根据玩家选择、当前局势、她的性格与手段推断成败；收尾时在顶层写 schemeOutcome（win/draw/lose/defuse/pending），并逐字引用本场实据。不得代扣宠爱与忌惮。不按按钮判输赢；没有演出胜负时可以暂时停住。');
  { // 在途账目逐旬自查：把客观线索（手作记录、行囊、面板数值）摆出来，强制主持人逐条对照已发生事实，该兑现的当轮兑现
    const activeNow=activePlots();
    if(activeNow.length){
      const persons=[...new Set([
        ...Object.keys(state.relationships||{}),
        ...(((state.world||{}).keyServants)||[]).map(s=>String(s).replace(/（[^）]*）|\([^)]*\)/g,'').trim())
      ])].filter(n=>n&&n.length>=2);
      const crafts=((state.craft&&state.craft.history)||[]).slice(-4);
      const inv=Array.isArray(state.inventory)?state.inventory:[];
      const rows=activeNow.map(p=>{
        const hay=`${p.title||''}｜${p.note||''}`;
        const who=persons.filter(n=>hay.includes(n));
        const ev=[],matchesCraft=plotTextMatcher(hay,4);
        for(const c of crafts){
          const t=`${c.name||''} ${c.inspiration||''} ${(c.traits||[]).join('')}`;
          if((who.length&&who.some(n=>t.includes(n)))||matchesCraft(t))ev.push(`手作「${c.name}」（${c.quality||''}·灵感："${String(c.inspiration||'').slice(0,40)}"）`);
        }
        for(const it of plotEvidenceItems(inv,p,hay))ev.push(`行囊「${it.name}」×${it.count||1}${it.crafted?'（手作成品）':''}`);
        for(const n of who){const r=(state.relationships||{})[n];if(r&&typeof r.value==='number')ev.push(`${n}当前好感/宠爱 ${r.value}`)}
        return `「${p.title}」(${p.line}，${p.dueText||(p.latest!=null?'有期限':'缓图')}${p.tie?`，所系：${p.tie}`:''}）：${p.goal?`目标：${p.goal}；`:''}下一步：${p.next?p.next:'（未写——本轮须补一句一次见面内能办完的具体动作，或作废此条）'}；现状：${p.note||'—'}${ev.length?`；事实线索：${ev.join('；')}`:''}${p.seed?'；【铺垫中】这条线是故事引子：本旬只让它的痕迹渗出来（相关人物的异样、六宫里的一句议论、第二件小事冒出来），别急着爆；到期那旬才把话说破。了结时写清回响（谁记恨/欠情、留下什么实物或把柄）':''}`;
      });
      lines.push(`【自查·在途账目】以下条目仍在账上（stage=进行中）。请逐条对照截至本旬已真实发生的剧情事实（含手作记录、行囊变动、人物相处、面板数值）自查：条件其实已经满足的——东西已做成并送出/被收下、事已办成、约定已履行、数值已达成——本轮必须兑现（stage 改"已兑现"，写任务进度（积分由前端按条目发放）），不得继续挂账；确未发生的照实留账，可顺手在 note 写一句现状。客观线索仅供对照、不作裁决，以剧情事实为准：\n${rows.map((r,i)=>`${i+1}. ${r}`).join('\n')}`);
    }
  }
  if(ledged.length||mainPub)lines.push('只用 statePatch.plots 回写变化项，条件已足时 stage 改“已兑现”，不能只改 note；改期给理由和新 dueText，作废写“已作废”及后果。');
  if(parked)lines.push('本场只回写台账，不为这些账目另演一场：条件已足的照实改 stage 与 note，其余的留到旬首。');
  const before={};[...overdue,...due].forEach(p=>before[p.id]=p.dueText||'');
  const self={due,overdue,stale,pendStale,mainPub:!!mainPub,fest:festJoining?fest:null,schemeFire:sch.fire}; // 降噪判定要的几样：本旬有主戏时人物动向/派系只留背景
  return {due,overdue,stale,pendStale,factionNow:!!(state.factions||[]).some(f=>f&&Number(f.stepNow)===now),mainPub:!!mainPub,needMain:!!needMain,fest:festJoining?fest:null,gardenMeet:'',empDue:emp.due,schemeFire:sch.fire,schemeClue:sch.clues,before,parked:parkedList,text:'【剧情裁决 · 本旬】（前端判定：节宴仅由玩家选择赴席＋到期/超期强制兑现＋搁置发酵强制处理＋主线断档强制发布，覆盖"自行决定是否触发剧情"）\n'+lines.map((l,i)=>`${i+1}. ${l}`).join('\n')+(state.mainLine?mainLineBrief():'')+npcMoveBrief(self)+factionMoveBrief(self)+factionRivalryBrief()+rankBrief(state)+fearBrief(state)+pregnancyBrief(state)};
}
function matchLeads(ctxList){ // 与给定语境（人名/地名/事由）相关的在途引线：标题或备注含对方名讳/地名即命中
  const cvs=(ctxList||[]).map(s=>String(s||'').trim()).filter(s=>s.length>=2);
  if(!cvs.length||!state)return[];
  const now=xunSerial(state.time);
  const rank={主线:0,敌对:1,支线:2,引线:3,目标:4};
  const exits=storyExitAliases(state);
  return activePlots().filter(p=>{
    if([p.who,p.actor,p.title,p.next].some(t=>storyExitText(t,exits)))return false;
    if(p.schemeId){const sc=(state.schemes||[]).find(x=>x&&x.id===p.schemeId);if(!sc||ordinaryScheme(sc)||!sc.clueShown)return false} // 普通暗流由宫务处理，不从散步或拜访转入旧剧情。
    if((p.echoMiss||0)>=ECHO_MISS_MAX)return false; // 连续呼应无回写：不再借散步拜访硬凑交集，留待旬首发酵强制处置
    if((p.echoTotal||0)>=ECHO_LEAD_TOTAL)return false; // 总呼应次数到顶：交回旬首发酵/到期裁决，散步不再永远撞同一件事
    if(p.echo===now)return false; // 本旬已呼应过：同一引线不连演两场，免得每次闲逛都撞同一件事
    const hay=`${p.title||''}｜${p.note||''}`;
    if(!hay||hay==='｜')return false;
    return cvs.some(cv=>{
      if(hay.includes(cv))return true;
      for(let i=0;i+2<=cv.length;i++)if(hay.includes(cv.slice(i,i+2)))return true; // 名讳取连续二字（如"砚秋"），防止全名对不上
      return false;
    });
  }).sort((a,b)=>(rank[a.line]??9)-(rank[b.line]??9)); // 主线/敌对排前：同场多条时先带要紧的
}
function autoSettleDuePlots(adj){ // 模型漏写台账时由前端结账；当旬改写期限算顺延，拖得太久的直接作废
  if(!adj||!state)return [];
  const now=xunSerial(state.time);
  const settled=[],expired=[];
  for(const old of [...(adj.overdue||[]),...(adj.due||[])]){
    if(String(old.id)===DESTINY_PLOT_ID)continue; // 命途不设期限、不结账，只随门槛与关目推进
    const cur=(state.plots||[]).find(p=>p.id===old.id);
    if(!cur||cur.stage!=='进行中')continue;
    const snap=adj.before&&adj.before[old.id];
    const tooLate=old.latest!=null&&now-old.latest>STALE_PLOT_XUN; // 超期过久：反复顺延也不认了
    if(!tooLate&&snap!=null&&cur.dueText&&cur.dueText!==snap)continue; // 当旬已改写期限并在 note 说明理由
    if(tooLate){ // 拖得太久：这条线不再兑现，按错过处理
      cur.stage='已作废';
      const f=cur.factionId?(state.factions||[]).find(x=>x.name===cur.factionId):null;
      if(f)factionClearStep(f);
      cur.note=(cur.note?cur.note+'；':'')+'拖得太久，时机已过（前端自动作废）';
      expired.push(cur.title||cur.id);
      continue;
    }
    if(cur.factionId){ // 派系排的账：到期无人应对，这一步就真落了地，不能无声揭过
      cur.stage='已兑现';
      const f=(state.factions||[]).find(x=>x.name===cur.factionId);
      const ch=factionLandUnopposed(f);
      factionClearStep(f);
      cur.note=(cur.note?cur.note+'；':'')+'无人应对，这一步落了地'+(ch?`（${ch}）`:'');
    }else{ // 主控这边没人办成：按错过销账，不算任务兑现，也不发积分
      cur.stage='已作废';
      cur.note=(cur.note?cur.note+'；':'')+'到期没人办，时机已过（前端销账，不计积分）';
    }
    settled.push(cur.title||cur.id);
  }
  if(settled.length)console.info('[台账] 到期未办，前端销账：'+settled.join('、')); // 没人办成的事不发积分
  if(expired.length)console.info('[台账] 超期太久，前端自动作废：'+expired.join('、'));
  return settled.concat(expired);
}
function autoExpireStalePlots(adj){ // 发酵条目模型连续不理会：计 staleMiss，满额自动作废/清除（机会流失）；本旬有回写则重置
  if(!adj||!state)return [];
  const now=xunSerial(state.time);const expired=[];
  for(const p of (state.plots||[])){ // 传闻搁久了就自然错过：不催办，也不占办理位
    if(!p||p.stage!=='进行中'||!p.rumor||String(p.id)===DESTINY_PLOT_ID)continue;
    if(p.touch===now)continue;
    if(now-(p.touch??now)<RUMOR_EXPIRE_XUN)continue;
    p.stage='已作废';
    p.note=(p.note?String(p.note)+'；':'')+'风声过了，无人再提（自然错过）';
    expired.push(p.title||p.id);
  }

  if(Array.isArray(adj.stale))for(const old of adj.stale){
    if(String(old.id)===DESTINY_PLOT_ID)continue;
    const p=(state.plots||[]).find(x=>x.id===old.id);
    if(!p||p.stage!=='进行中')continue;
    if(p.touch===now){p.staleMiss=0;continue} // 本旬已回写（兑现/改写/作废）：重置计数（touch 与 now 同为 xunSerial 旬号）
    if(p.latest!=null)continue; // 已改为有期限：转到期/超期流程
    if(now-(p.touch??now)<STALE_PLOT_XUN)continue;
    p.staleMiss=(p.staleMiss||0)+1;
    if(p.staleMiss>=STALE_AUTO_EXPIRE){
      p.stage='已作废';p.staleMiss=0;
      p.note=(p.note?cur_note(p):'')+'搁置太久无人理会，机会流失（前端自动作废）';
      expired.push(p.title||p.id);
    }
  }
  if(Array.isArray(adj.pendStale))for(const old of adj.pendStale){ // 待续琐事同款：连续不理自动清除
    const cur=(state.pending||[]).find(x=>pendText(x)===pendText(old));
    if(!cur||cur.work)continue; // 已结清或由玩家立为在办
    if(cur.touch===state.turn||cur.staleCheckedTurn===state.turn)continue;
    cur.staleCheckedTurn=state.turn;
    cur.staleMiss=(cur.staleMiss||0)+1;
    if(cur.staleMiss>=STALE_AUTO_EXPIRE){
      state.pending=(state.pending||[]).filter(x=>x!==cur);
      expired.push(pendText(cur));
    }
  }
  if(expired.length)console.info('[台账] 前端自动作废：'+expired.join('、'));
  return expired;
}
function cur_note(p){return (p.note?p.note+'；':'')}

/* ============================================================ 暗流账（Schemes）
   普通发难只在旬首入账，留给主控完整一旬。宫权份例和命途专案沿用各自流程。 */
const SCHEME_ACTOR_COOLDOWN=4; // 旧档已排定但尚未公开的图谋沿用原间隔。
const RANK_ORDER=['官女子','采女','更衣','选侍','答应','常在','宝林','美人','才人','贵人','嫔','贵嫔','昭仪','昭容','昭媛','修仪','修容','修媛','充仪','充容','充媛','妃','贤妃','良妃','淑妃','德妃','贵妃','皇贵妃','皇后'];
// 普通档沿用旧晋位台阶；自定义档按实际品级逐阶走。
const PROMOTION_RUNGS=['官女子','更衣','答应','美人','贵人','嫔','贵嫔','昭仪','妃','贤妃','贵妃','皇贵妃','皇后'];
const RANK_GRADE={官女子:'从九品',采女:'正九品',更衣:'从八品',选侍:'正八品',答应:'从七品',常在:'正七品',宝林:'从六品',美人:'正六品',才人:'从五品',贵人:'正五品',嫔:'从四品',贵嫔:'正四品',昭仪:'从三品',昭容:'从三品',昭媛:'从三品',修仪:'从三品',修容:'从三品',修媛:'从三品',充仪:'从三品',充容:'从三品',充媛:'从三品',妃:'正三品',贤妃:'从二品',良妃:'从二品',淑妃:'从二品',德妃:'从二品',贵妃:'正二品',皇贵妃:'从一品',皇后:'正一品'};
// 存档、任务与事件保留旧位号。自定义表只用其品级寻址，人物索引不随册命更改。
const COURT_GRADES=[...new Set(Object.values(RANK_GRADE))].slice(1).reverse();
// 非中宫的正一品只存品级。位号另存于本档，绝不拿「元妃」「昭仪首席」做子串判级。
const TOP_PEER='正一品·同阶';
RANK_GRADE[TOP_PEER]='正一品';
// 品阶只认册命落定后的内部位份。九嫔、四妃和自拟同品异称各自共用同品的一套。
// 这批首饰独立于市集、节宴和人情赠礼的货单，且只指定发式。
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
// 只索引存档内码，显示位号、封号和 DIY 别名不参与配发。
const giftByRank=new Map(Object.entries(RANK_GRADE).flatMap(([id,grade])=>
  [[id,RANK_GIFTS[grade]],[rankWithGrade(id),RANK_GIFTS[grade]]]));
function rankGiftOf(item){
  const gift=RANK_GIFTS[item?.rankGift];
  return gift?.hair&&gift.name===item.name&&item.src==='御赐'&&!item.crafted?gift:null;
}
function rankOrnament(gift,occasion){
  return {name:gift.name,rankGift:gift.grade,kind:'首饰',count:1,description:gift.desc,
    src:'御赐',note:occasion+' · '+gift.grade,usable:false,pawnable:false};
}
function courtThreshold(title,s=state){
  return s?.courtTable?.[RANK_GRADE[title]]?.names.join('、')||title;
}
function courtGoal(text,s=state){
  return s?.courtTable&&typeof text==='string'?text.replace('正三品（妃）','正三品（'+courtThreshold('妃',s)+'）'):text;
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
function courtTopNote(s){
  if(!s?.courtTable)return '';
  if(s.protagonist.rank===TOP_PEER)return '主控现为正一品'+s.topGrant.name+'，仅授位号，未入主中宫，不得据此授予宫权或安排立后仪式。';
  if(s.topGrant?.office==='中宫')return '主控已经正式册立为皇后。宫务职掌仍以另行授职为准。';
  const id=occupyingQueen(s);
  return (id?'现任中宫为'+npcLifeName(id,s)+'。':'中宫暂缺。')+'本档正一品位号为'+courtThreshold('皇后',s)+'，只认玩家在授位时确认的选择，剧情不能代选。';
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
  const t=rankWithoutGrade(rank),row=s.courtTable[RANK_GRADE[t]];
  if(!row)return rank;
  if(t==='皇后'){
    const name=id?(s.npcs?.[id]?.topGrant?.name||(row.names.includes('皇后')?'皇后':row.names[0])):s.topGrant?.name||row.names[0];
    return String(rank).replace(t,name);
  }
  // 主控用册命时所选位号，NPC 的异称仍按人物索引取。
  const label=id?row.names[hashStr(id)%row.names.length]:courtChosenRankName(s,RANK_GRADE[t])||row.names[0];
  return String(rank).replace(t,label);
}
function courtAliasGrade(s,rank){
  return s.courtTable&&COURT_GRADES.find(grade=>s.courtTable[grade].names.includes(rankWithoutGrade(rank)));
}
// 剧情回写使用本档的对外位号，前端册命使用内部位号。两者同名时也不能混用。
function courtPatchRank(s,value){
  const raw=String(value||'').trim(),label=rankWithoutGrade(raw);
  if(!s?.courtTable)return rankTitleOf(raw);
  if(label==='官女子')return /^(?:从九品\s*)?官女子$/.test(raw)?'官女子':'';
  const grade=courtAliasGrade(s,label);
  const explicit=raw.match(/^(?:正|从)[一二三四五六七八九]品/)?.[0];
  const trailing=raw.match(/（((?:正|从)[一二三四五六七八九]品)）$/)?.[1];
  if(!grade||(explicit&&explicit!==grade)||(trailing&&trailing!==grade))return '';
  return RANK_ORDER.find(title=>RANK_GRADE[title]===grade)||'';
}
function courtCount(s,grade){
  const same=rank=>RANK_GRADE[rankTitleOf(rank)]===grade;
  if(grade==='正一品')return Number(same(s.protagonist.rank))+Number(!!occupyingQueen(s));
  return Number(same(s.protagonist.rank))+Object.entries(s.npcs||{}).filter(([id,n])=>
    n&&same(n.rank)&&!n.lifeArc?.dead&&mlFanActiveOf(s,id,n)).length;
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
function openingSeats(table,rank){
  if(!table)return null;
  validateCourtTable(table);
  const left=Object.fromEntries(COURT_GRADES.map(g=>[g,table[g].cap]));
  const mine=RANK_GRADE[rankTitleOf(rank)];
  if(mine in left&&--left[mine]<0)throw Error('主控初封的'+mine+'没有名额，请调整位份表或家世');
  function draw(pool,count,group){
    const picked=[];
    while(picked.length<count){
      const options=pool.filter(t=>left[RANK_GRADE[t]]>0);
      if(!options.length)throw Error('扣除主控后，'+group+'至少还需 '+count+' 个名额');
      const t=wlPick(options);
      left[RANK_GRADE[t]]--;
      picked.push(RANK_ORDER.find(x=>RANK_GRADE[x]===RANK_GRADE[t]));
    }
    return picked;
  }
  return {high:draw(Object.keys(WL_HIGH_RANKS),2,'原贵妃、四妃、妃、贵嫔、嫔合计'),
    low:draw(Object.keys(WL_LOW_RANKS),5,'正九品至正五品合计')};
}
// 初封只能使用官女子至正四品的固定内部位号；自定义异称只用于显示。
function openingRankChoices(table){
  return RANK_ORDER.slice(0,RANK_ORDER.indexOf('贵嫔')+1).filter(title=>{
    try{openingSeats(table,rankWithGrade(title));return true}catch(e){return false}
  }).map(title=>{
    const grade=RANK_GRADE[title];
    return {grade,title,rank:rankWithGrade(title),label:table?.[grade]?.names[0]||title};
  });
}
function courtLower(s,title){
  const grade=RANK_GRADE[title];
  return RANK_ORDER.slice(0,RANK_ORDER.indexOf(title)).filter(t=>RANK_GRADE[t]!==grade&&courtVacant(s,t))
    .filter(t=>RANK_ORDER.find(x=>RANK_GRADE[x]===RANK_GRADE[t])===t).at(-1)||'官女子';
}
/* 宫室名册与迁居。所有实际迁宫统一由此更新住处；剧情只提交经过核实的授权。 */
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
function residenceResidents(s,palace){
  return ['player',...Object.keys(s.npcs||{})].filter(id=>residenceLiving(s,id)).map(id=>({
    id,...(residenceParts(s,residenceOf(s,id))||{}),name:id==='player'?'你':npcLifeName(id,s),rank:residenceRank(s,id)
  })).filter(r=>r.palace===palace).sort((a,b)=>Number(b.hall==='正殿')-Number(a.hall==='正殿')||rankScoreOf(b.rank)-rankScoreOf(a.rank));
}
function residenceEligible(s,id,palace,{build=false}={}){
  if(!residenceLiving(s,id)||!palace)return false;
  if(!residencePalaces(s).includes(palace)&&!build)return false;
  const rank=residenceRank(s,id),queen=residenceIsQueen(rank);
  if(queen!== (palace==='椒房殿'))return false;
  return residenceRankHall(rank)!=='正殿'||residenceOccupants(s,palace,id).length===0;
}
function residenceOptions(s,id){
  const rank=residenceRank(s,id);
  const available=residencePalaces(s).filter(p=>residenceEligible(s,id,p));
  if(residenceRankHall(rank)==='正殿')return available.filter(p=>!(s.world?.residenceOrders||[]).some(o=>o.target!==id&&o.palace===p));
  const hosted=available.filter(p=>residenceOccupants(s,p,id).length);
  return hosted.length?hosted:available;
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
function residenceRecord(s,text){
  const at=s.time?fmtTime(s.time):'';
  (s.chronicle??=[]).push({time:at,text});
  s.chronicle=s.chronicle.slice(-160);
  s.recentConfirmedFacts=[...(s.recentConfirmedFacts||[]),text].slice(-30);
}
function residenceApply(s,id,palace,{build=false,reason='迁宫',record=true}={}){
  if(!s.world||!residenceEligible(s,id,palace,{build}))return '';
  if((s.world.residenceOrders||[]).some(o=>o.target!==id&&o.palace===palace&&residenceRankHall(residenceRank(s,id))==='正殿'))return '';
  if(build&&!residencePalaces(s).includes(palace)){
    if(!/^[\u3400-\u9fff]{2,10}[宫殿阁轩]$/.test(palace))return '';
    (s.world.extraPalaces??=[]).push(palace);
  }
  const from=residenceOf(s,id)||'',hall=residenceRankHall(residenceRank(s,id));
  if(from===palace+hall)return '';
  const to=residenceWrite(s,id,palace,hall),name=id==='player'?'你':npcLifeName(id,s);
  const text=reason+'：'+name+(from?'由'+from:'')+'迁居'+to+'。';
  if(record)residenceRecord(s,text);
  return text;
}
function residenceNormalize(s){
  const w=s?.world;
  if(!w||!s.protagonist||!w.residence&&!w.mainPalace)return;
  if(!w.residence&&w.mainPalace)w.residence=w.mainPalace+(/官女子/.test(s.protagonist.rank||'')?'配殿':'侧殿');
  w.extraPalaces=residencePalaces(s).filter(p=>!WORLD_LIB.palaces.some(x=>x.name===p));
  w.residenceOrders=(Array.isArray(w.residenceOrders)?w.residenceOrders:[]).filter(o=>o&&typeof o.target==='string'&&
    typeof o.palace==='string'&&Number.isInteger(o.due)&&residenceLiving(s,o.target));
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
    if(a&&a.hall===hall&&residenceEligible(s,id,a.palace))continue;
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
  if(current.hall===hall&&residenceEligible(s,'player',current.palace)){
    s.world.mainPalace=current.palace;
    s.world.mainConsort=hall==='正殿'?'':residenceOccupants(s,current.palace,'player')[0]||'';
    return '';
  }
  const p=residenceEligible(s,'player',current.palace)?current.palace:residenceOptions(s,'player')[0];
  return p?residenceApply(s,'player',p,{reason:'按位份分配宫室'}):'';
}
function residenceAuthority(s,who){
  return !!who&&!npcStoryExit(s,who)&&(isEmperorInSave(s,who)||isDowagerOf(s,who)&&!dowagerUnavailable(s)||occupyingQueen(s)===who);
}
function residenceDialoguePrompt(s,who){
  if(!s?.world?.residence)return '';
  const authority=who&&residenceAuthority(s,factionNpcKey(s,who)||canonicalSceneWho(who)||who);
  if(who&&!authority)return '';
  const available=residenceOptions(s,'player').filter(x=>residenceParts(s,s.world.residence)?.palace!==x);
  const planned=(s.world.residenceOrders||[]).find(o=>o.target==='player');
  return '\n【宫室与迁居】主控现住'+s.world.residence+'；可分配宫室：'+(available.join('、')||'暂无')+'。'+
    (planned?'已定迁往'+planned.palace+'，约'+turnDateLabel(planned.due,s)+'办理。':'')+
    '真实迁居由游戏核定。帝、太后或中宫有权正式赐居；只有现场明确授意才输出顶层 residenceMove:{target:"player 或在册妃嫔",palace:"确切宫名或空串由游戏择宫",kind:"assign|build|cancel",wait:0 或 1—3 旬,source:"say",speaker:"有权者原称",quote:"现场完整原句"}。新建宫室须帝明确准建，已择名则写该名并给工期。明确撤销已定迁居用 cancel。只询问、提议、未准或传闻不填；正文写授意和工期，实际迁居以游戏回执为准。勿直接改 world、人物住所或把尚未迁居写成已经入住。';
}
function residenceDialogue(s,p,rows,{completed=false}={}){
  const v=p?.residenceMove,w=s?.world;
  if(!w?.residence||!v||typeof v!=='object'||!['assign','build','cancel'].includes(v.kind))return '';
  const target=v.target==='player'||v.target===s.protagonist?.name?'player':factionNpcKey(s,v.target);
  const speaker=factionNpcKey(s,v.speaker)||canonicalSceneWho(v.speaker)||v.speaker;
  if(!target||!residenceLiving(s,target)||!residenceAuthority(s,speaker)||v.kind==='build'&&!isEmperorInSave(s,speaker))return '';
  const proof=dialogueTaskProof({op:'add',source:v.source,speaker:v.speaker,quote:v.quote},rows);
  if(!proof||proof.type!=='say'||!sameNpcName(proof.who,speaker))return '';
  const quote=proof.quote;
  if(/[？?]|若|倘|如果|要是|以后再议|再想|暂缓|不准|不肯|不许|不必|不会|不愿|尚未|未定|考虑|听说|传闻/.test(quote))return '';
  const palace=String(v.palace||'').trim();
  const named=palace&&quote.includes(palace);
  const housing=/(?:宫室|住处|新宫|一宫|正殿|侧殿|配殿|独院|殿宇|宫殿|寝殿|迁居|迁宫|搬迁)/.test(quote)||named;
  if(!housing||!/(?:准|许|赐|给|拨|分|迁|搬|置|安排|建|修|住|入|撤销|取消|作罢)/.test(quote))return '';
  if(target!=='player'&&![target,s.npcs[target]?.name,s.npcs[target]?.realName,npcLifeName(target,s)].filter(Boolean).some(n=>quote.includes(n)))return '';
  if(v.kind==='cancel'){
    const order=(w.residenceOrders||[]).find(o=>o.target===target);
    if(!order||!(quote.includes(order.palace)||/迁居|迁宫|新宫|住处/.test(quote))||!/撤销|取消|作罢|收回/.test(quote))return '';
    w.residenceOrders=w.residenceOrders.filter(o=>o!==order);
    const text='原定迁往'+order.palace+'的安排已撤回。';
    residenceRecord(s,text);return text;
  }
  if(palace&&!named)return '';
  const build=v.kind==='build'&&palace&&!residencePalaces(s).includes(palace);
  if(build&&!/建|修|起造/.test(quote))return '';
  const selected=palace||residenceOptions(s,target).find(p=>residenceParts(s,residenceOf(s,target))?.palace!==p);
  if(!selected||!residenceEligible(s,target,selected,{build:!!build}))return '';
  if((w.residenceOrders||[]).some(o=>o.target!==target&&o.palace===selected&&residenceRankHall(residenceRank(s,target))==='正殿'))return '';
  const key=[s.turn||0,target,speaker,quote].join('|');
  if(w.residenceHistory?.includes(key))return '';
  if((w.residenceOrders||[]).some(o=>o.target===target))return '';
  if(residenceOf(s,target)===selected+residenceRankHall(residenceRank(s,target))){
    w.residenceHistory=[...(w.residenceHistory||[]),key].slice(-40);
    return (target==='player'?'你':npcLifeName(target,s))+'已居'+residenceOf(s,target)+'。';
  }
  const wait=completed?0:Math.max(v.kind==='build'||/(?:下旬|下一旬|待.{0,12}(?:建成|修好|竣工|收拾|迁入))/.test(quote)?1:0,Math.min(3,Math.round(Number(v.wait)||0)));
  // 未来的安排始终写入同一订单，直至到期自动迁居；不交给通用待办重新生成。
  w.residenceHistory=[...(w.residenceHistory||[]),key].slice(-40);
  if(!wait)return residenceApply(s,target,selected,{reason:'赐居',build:!!build});
  (w.residenceOrders??=[]).push({target,palace:selected,due:(s.turn||0)+wait,build:!!build});
  const text=(target==='player'?'你':npcLifeName(target,s))+'获准迁往'+selected+'，'+turnDateLabel((s.turn||0)+wait,s)+'办理。';
  residenceRecord(s,text);return text;
}
function residencePendingPrompt(s,item){
  const actor=item?.dialogueTask?.npc;
  if(!actor||!residenceAuthority(s,actor)||!item?.work?.note)return '';
  return residenceDialoguePrompt(s,actor)+'\n若这件到期委办本来就是已获准的迁居，且本次明确办妥，仍使用同一 residenceMove 契约，quote 必须取自上方原待办保存的授权本人原话，不另造上谕。只回具体办理结果，不提前写已经入住。其他委办不填 residenceMove。';
}
function residencePendingComplete(s,item,p,result){
  if(!p?.residenceMove||!result||result.status!=='done'||result.success!==true)return '';
  const actor=item?.dialogueTask?.npc,note=item?.work?.note;
  if(!actor||!note||!residenceAuthority(s,actor)||!sameNpcName(actor,p.residenceMove.speaker))return '';
  return residenceDialogue(s,p,[{type:'say',who:actor,text:note}],{completed:true});
}
function residenceTick(s){
  if(!s?.world)return [];
  const w=s.world,out=[];
  const auto=residenceNormalize(s);if(auto)out.push(auto);
  for(const o of [...(w.residenceOrders||[])]){
    if(o.due>(s.turn||0))continue;
    w.residenceOrders=w.residenceOrders.filter(x=>x!==o);
    const text=residenceApply(s,o.target,o.palace,{build:!!o.build,reason:'迁宫'});
    if(text)out.push(text);
    else if(residenceOf(s,o.target)!==o.palace+residenceRankHall(residenceRank(s,o.target))){
      const msg='原定迁往'+o.palace+'的安排因位份或宫室归属变动未能办理。';
      residenceRecord(s,msg);out.push(msg);
    }
  }
  const rank=residenceSyncRank(s);if(rank)out.push(rank);
  return out;
}

function rankWithGrade(title){return title===TOP_PEER?title:(RANK_GRADE[title]||'')+title}
function rankScoreOf(rank){
  if(rank===TOP_PEER)return RANK_ORDER.length-1;
  const t=String(rank||'');
  for(let i=RANK_ORDER.length-1;i>=0;i--)if(t.includes(RANK_ORDER[i]))return i;
  return 0;
}
/* 晋位：门槛与进度全由前端算，模型不得擅自升位。
   四样「晋位之资」——宠爱、忌惮、子嗣、功绩——满足一项即可呈报，每多满足一项多晋一阶
   （PROMOTION_RUNGS 台阶，答应→美人→贵人→嫔…）；need 固定 1，留着只为沿用旧结构。
   资足那几旬必须把晋位摆上台面（风闻／廷议／名单／册文，或被压一笔「再议」）。 */
const RANK_GATE=[
  {max:3, need:1, favor:35, fear:18, merit:1},   // 官女子—选侍
  {max:7, need:1, favor:50, fear:30, merit:1},   // 答应—美人
  {max:9, need:1, favor:58, fear:40, merit:1},   // 才人、贵人
  {max:11,need:1, favor:64, fear:48, merit:2},   // 嫔、贵嫔
  {max:21,need:1, favor:70, fear:56, merit:2},   // 九嫔—妃
  {max:27,need:1, favor:76, fear:66, merit:3},   // 四妃—皇贵妃
  {max:99,need:1, favor:999,fear:999,merit:99}
];
const FEAR_FLOOR=[[28,78],[27,70],[22,56],[12,44],[10,32],[8,22],[4,12]]; // 位份自带的威势地板：位越高，人越掂量
/* 晋位窗口：一年四个，季末（三、六、九、腊月）下旬。资足不等于当旬就升，要等窗口；
   帝意偶动（宠爱高、知心不浅）或大功可破格一次。 */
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
  if(Math.random()>=p)return false;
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
function heirAidSpent(prog){
  const spent=Number.isSafeInteger(prog?.heirAidSpent)&&prog.heirAidSpent>=0?prog.heirAidSpent:0;
  // 接住上一版的布尔记号：若曾用过一次，从 2 位开始，不把资格清零。
  return Math.max(spent,prog?.heirAidUsed===true?1:0);
}
function heirSeatCount(s){ // 主控亲生或抚养的子女，加上已确认的身孕（兼容无 confirmed 字段的旧档）
  const n=heirMine(s).length;
  const p=s&&s.pregnancy;
  return n+(p&&p.confirmed!==false?1:0);
}
function occupyingQueen(s){
  return Object.entries(s?.npcs||{}).find(([id,n])=>{
    if(!n||n.dead||n.alive===false||n.lifeArc?.dead)return false;
    if(/薨|病逝|殁|已故|亡故|废后|废黜|废为庶人/.test([n.status,n.state,n.health,n.rank].join(' ')))return false;
    const title=rankTitleOf(n.rank);
    if(n.topGrant&&n.topGrant.office!=='中宫')return false;
    const hasQueenTitle=title==='皇后'||(!title&&/^(?:皇后|中宫)(?:$|[^妃嫔]*氏$)/.test(id));
    return hasQueenTitle&&npcStoryExit(s,id,n)!=='已故';
  })?.[0]||'';
}
function repairOccupiedQueenRank(s){
  if(rankTitleOf(s?.protagonist?.rank)!=='皇后'||!occupyingQueen(s))return;
  const log=Array.isArray(s.chronicle)?s.chronicle:[];
  let previous='';
  for(let i=log.length-1;i>=0;i--){
    const m=/^晋位：(.+?)\s*→\s*(.+)$/.exec(String(log[i]?.text||''));
    if(!m||rankTitleOf(m[2])!=='皇后')continue;
    previous=rankTitleOf(m[1]);break;
  }
  const restored=rankWithGrade(previous&&previous!=='皇后'?previous:'皇贵妃');
  delete s.topGrant;
  s.protagonist.rank=restored;
  s.protagonist.salary=`每月${monthlySalaryFor(restored)}两，月初份例领取`;
  if(s.rankProg)s.rankProg.lastRank=restored;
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
    (title!=='皇后'||!queenOccupied)&&rankScoreOf(title)>idx&&RANK_GRADE[title]!==RANK_GRADE[RANK_ORDER[idx]]);
  const next=availableRungs[0]||'';
  const gate=RANK_GATE.find(g=>idx<=g.max)||RANK_GATE[RANK_GATE.length-1];
  const at=p.attributes||{},prog=rankProgOf(st),now=xunSerial((st||{}).time||{});
  const items=[
    {k:'宠爱',label:'宠爱',have:mlFavor(st),need:gate.favor},
    {k:'忌惮',label:'忌惮',have:Math.round(Number(at['忌惮'])||0),need:gate.fear},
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
  const nextWinIn=currentWindow?0:fastPace(st)?Math.floor((now+calendarWait)/2)-Math.floor(now/2)+(st.time?.xun==='上旬'?1:0):calendarWait;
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
    windowOpen,windowSerial,winMonth:win.month,nextWinIn,nextWinLabel:rankWindowLabel(currentWindow?now:now+calendarWait).replace(fastPace(st)?/下旬$/:/$^/,''),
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
function rankBlockText(L){ // 驳回原因：实绩不足或窗口没开
  if(!L)return '';
  if(L.crownBlocked)return '中宫仍在位，本档正一品只设皇后，须等中宫空缺。';
  if(L.full)return '可晋的位份均已满额，须等空缺。';
  if(!L.next)return L.queenOccupied&&rankTitleOf(L.cur)==='皇贵妃'?'中宫仍在位，不可册后。':'';
  if(!L.ok)return `晋位之资未足：一项实绩也未满足（缺 ${L.items.filter(x=>!x.ok).map(x=>x.label).join('、')}）`;
  if(!(L.windowOpen||L.breakOpen))return `晋位窗口未开（下一次 ${L.nextWinLabel}，还差 ${L.nextWinIn} 旬）`;
  return '';
}
function rankBrief(s){
  const st=s||state;
  if(!st||!st.protagonist)return '';
  const L=rankLadder(st);
  if(st.courtTable&&(L.crownBlocked||!L.next))return '\n【晋位】'+(L.crownBlocked?rankBlockText(L):'已至最高品级。')+courtTopNote(st);
  if(L.full)return '\n【晋位】可晋位份已满，不可升位。';
  if(!L.next&&L.queenOccupied&&rankTitleOf(L.cur)==='皇贵妃')return '\n【晋位】主控已至皇贵妃，现任皇后仍在位，不得册立第二位皇后，也不得擅改现任皇后的生死或位份。';
  if(!L.next)return `\n【晋位】已至${L.cur}，位极六宫，无阶可升；册后、夺位、废立皆属重大变局，须有前朝与宫中双重由头，不得轻写。`;
  const turn=Number(st.turn)||0;
  const has=L.items.filter(x=>x.ok).map(x=>x.label);
  const miss=L.items.filter(x=>!x.ok).map(x=>`${x.label} ${x.have}／${x.need}`);
  const lines=[`\n【晋位·${courtLabel(L.cur,'',st)}】
已备 ${L.met} 项：${has.join('、')||'无'}${miss.length?`｜还差：${miss.join('、')}`:''}。满足一项即可呈报，每多一项册命多晋一阶。`];
  lines.push('子嗣每实际用于一次晋位，下次门槛增加一位；未晋成或没有靠它多晋，不增加门槛。');
  lines.push('晋位御赐由册命时自动发放，不在剧情里另发首饰、衣料或赏银，不重复写入行囊和银两。');
  if(st.courtTable)lines.push(courtTopNote(st));
  else if(L.queenOccupied)lines.push('现任皇后仍在位，晋位最高到皇贵妃，不得演册后，也不得擅改现任皇后的生死或位份。');
  if(L.lastDenied===turn&&!(L.ok&&(L.windowOpen||L.breakOpen)))lines.push(`本旬的位份改写已被驳回（${rankBlockText(L)}），本轮不得再写 protagonist.rank。`);
  if(L.ok){
    const canNow=L.windowOpen||L.breakOpen;
    if(!canNow){
      lines.push(`资已足，但名分不能凭空挪：一年只有四个晋位窗口（季末下旬），下一次在 ${L.nextWinLabel}，还差 ${L.nextWinIn} 旬。本旬只做造势——递话、备礼、托人说项、让风声先出去、摸清谁掌着名单；不得写 protagonist.rank，也不许无缘无故就下旨。`);
    }else if(turn-L.lastPush>=1){
      lines.push(`资已足${L.breakOpen?'，且御前那道口子正开着':(L.windowSerial===xunSerial(st.time)?'，本旬正是季末晋位窗口':'，上次晋位窗口的机会仍在')}：晋位由前端直接下册命（位份页「争取晋位」），本旬不必另开与帝的对话，也不要写 protagonist.rank。可写宫中听见风声、谁在拟名单、谁不情愿、谁在等消息，把册命的来由铺出来；册命本身由弹窗呈现。被压住时写清阻力（谁、为什么、下一步找谁），并写 rankPush=true 与 rankBlock。`);
    }else{
      lines.push(`本旬晋位已有进展或阻力，承接已经发生的事。`);
    }
  }else if(turn-L.lastPush>=4){
    lines.push(`距上次进展已久：本旬须给一件与晋位相关的实际进展或明确阻力（谁替你说项、谁压着、走哪道手续），落到人、物或文书上；确有进展或受阻写 statePatch.rankPush=true，受阻另写 rankBlock。`);
  }
  lines.push(`功绩另记：查清一桩旧案、救驾、家族立功、诞育皇嗣等，写 statePatch["rankProg.merit"]＝现有功绩（${Math.round(Number(rankProgOf(st).merit)||0)}）＋1。位份升降由前端核准，资未足时不认你的改写。`);
  return lines.join('\n');
}
function fearBrief(s){ // 忌惮每旬点一次：不给模型自己忘掉的机会
  const st=s||state;
  if(!st||!st.protagonist)return '';
  if(typeof disguiseActive==='function'&&disguiseActive(st))return '';
  const v=Number((st.protagonist.attributes||{})['忌惮']);
  if(!Number.isFinite(v))return '';
  const f=presenceFear(v);
  const cue=v>=70?'不熟的人回话前先看你一眼、把半句话咽回去；让路、压低声、递东西时手不敢抖；敌对者不当面冒犯，改在背后合议、挑你不便发作的时机。'
    :v>=50?'不熟的人先观色再表态，试探改用迂回话；下人做事更殷勤，也怕担责而瞒事。'
    :v>=30?'旁人按位份与交情待你，谈不上怕，也谈不上轻慢。'
    :'容易被轻慢、被打断、被支使；有人会当面试你的底，下人回话随意、办事拖拉。';
  return `\n【威势·忌惮 ${Math.round(v)}（${f.label}）】${cue}相熟且信任者不受影响。本旬至少一处落在具体动作或措辞上，不只写形容词；不报数值与档位。`;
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
function pregnancyBrief(s){ // 孕中每旬点一次：孕况、禁令与六宫觊觎
  const st=s||state,p=st.pregnancy;
  if(!p)return '';
  if(!p.confirmed)return `\n【孕事·未验】主控这旬晨起易倦、闻不得油腻，月信也迟了（太医尚未请脉，正文不得写成已知有孕，更不得自己报喜）。`;
  const m=Math.max(1,Number(p.month)||1);
  const left=pregnancyTimeLeft(st,p);
  return `\n【孕事】已孕 ${m} 月，胎象${p.health||'平稳'}，约 ${left} 旬后临盆（太医${p.doctor?dispName(p.doctor):'按时请脉'}）。禁令：不上马、不下场骑射、不习舞、不出宫、不承宠——玩家点了也写成劝阻未成。` +
    '有孕会影响宫中的利害，日常相见仍从眼前的事说起，未有确切消息不替旁人点破心思。' +
    `孕中易乏：同等精力下比平日少办一件事。不报数值与档位。`;
}
function schemeMetaOf(){return state.schemeMeta=state.schemeMeta||{lastSpawn:-99,tickTurn:-1};}
/* 护身道具：启用中才挡险，每次实际触发只扣一件。 */
function guardItem(name,s=state){
  return (Array.isArray(s?.inventory)?s.inventory:[]).find(it=>it&&it.name===name&&it.durable!==false&&it.equipped!==false&&(it.count==null||Number(it.count)>0));
}
function guardOn(name,s=state){return !!guardItem(name,s)}
function guardSpend(name,s=state){
  const it=guardItem(name,s);if(!it)return false;
  const left=(Number(it.count)||1)-1;
  if(left<=0)s.inventory.splice(s.inventory.indexOf(it),1);else it.count=left;
  return true;
}
function poisonGuard(s=state){return ['避毒珠','玉髓杯'].find(name=>guardOn(name,s))}
const LOW_PROFILE_EVADE=0.35;
const SCHEME_METHODS=[
  {id:'medicine',name:'药食手脚',target:'子嗣',fire:'在你的药食里做了手脚，要你病得说不出话，或动了胎气',
   clues:['药渣里多了一味不该有的收涩药，煎药的人换了生面孔。','送来的补汤比往日稠，闻着多一股甜苦交杂的气味。','太医开的方子被人动过两味，抄本与脉案对不上。']},
  {id:'rumor',name:'放话毁名',target:'名声',fire:'在六宫放话，说你结交外臣、私递书信，要把你钉在“不安分”三个字上',
   clues:['宫中忽然有人传说你与外臣有书信往来，话头起得蹊跷。','两个宫女在廊下咬耳朵，见你过来立刻散了。','皇后宫里来人问了一句你近来的“往来”，问得没头没尾。']},
  {id:'frame',name:'栽赃构陷',target:'位份',fire:'借一件来历可疑的物证把责任推给你宫里的人，想让有权者立即换掉一名实际当差的经手人，或让主控当场担保。若无合适在册人选，只演对方这一步落空。重心是经手人的去留，不翻册、不另加逾制首饰',
   clues:['内务府送来的匣子里多出一件逾制的首饰，登记册上却写着你的名字。','管事太监来点库，点的尽是些不该由你过目的东西。','有人借问安之名，在你的妆奁前多站了片刻。']},
  {id:'steal',name:'截宠夺机',target:'恩宠',fire:'抢在你前头把御前的事截了，让你连面都见不上',
   clues:['你递上去的牌子被压在后面，同一日她的名字却排到了前面。','御前传话的人绕开了你的殿门，去了另一处。','你备好的东西被人先一步送了上去，连说辞都像。']},
  {id:'accounts',name:'克扣账目',target:'财物',fire:'在份例与账目上做文章，让你银钱短、体面也短',
   clues:['这个月的炭火份例短了两成，账上却记着足数。','内务府送来的料子次了一等，说“库里只剩这些”。','你宫里领月例的人回话支吾，账册上多了一笔没头没尾的支出。']},
  {id:'divide',name:'离间盟友',target:'盟友',fire:'往你身边的人耳边递话，要把你孤立起来',
   clues:['韦昭仪那边忽然对你冷淡，听说有人递了话。','你宫里的掌事姑姑这几日总往别处跑，问起来只说“去理事”。','一位素来亲厚的姐妹忽然推了你的约，理由是“身子不适”。']}
];
const SCHEME_METHOD_BY_ID=Object.fromEntries(SCHEME_METHODS.map(m=>[m.id,m]));
const SCHEME_TARGET_TEXT={子嗣:'身孕与子嗣',名声:'宫中名声',位份:'位份与体面',恩宠:'恩宠与召见',财物:'银钱份例',盟友:'身边的人'};
function rankTitleOf(name){
  if(name===TOP_PEER)return TOP_PEER;
  const t=String(name||'');
  for(let i=RANK_ORDER.length-1;i>=0;i--)if(t.includes(RANK_ORDER[i]))return RANK_ORDER[i];
  return '';
}
/* ============================================================ 称呼系统（全局统一）
   以「嫔」（从四品）为分水岭：嫔及以上为尊（娘娘／臣妾／本宫），贵人及以下为卑（小主／嫔妾／我）。
   详见世界书 8.5「称呼」；界面与提示词都走这里，别在各处另写一套。 */
const ADDRESS_HIGH_INDEX=RANK_ORDER.indexOf('嫔');
function addressIsHighRank(rank){return rankScoreOf(rank)>=ADDRESS_HIGH_INDEX}
function consortHonorific(rank){return addressIsHighRank(rank)?'娘娘':'小主'} // 宫人／低位者当面称主控
function consortSelfUp(rank){return addressIsHighRank(rank)?'臣妾':'嫔妾'}   // 对帝、太后、皇后及位份高于己者
function consortSelfPeer(rank){return addressIsHighRank(rank)?'本宫':'我'}   // 对平级、低于己者与宫人
function consortSurname(name){const s=String(name||'').trim();return s?s.slice(0,1):''}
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
  return {epithet,title,rank:title!==bare?rankWithGrade(title):rank};
}
function mindReadCourt(s,id){
  const p=s.protagonist||{},npc=(s.npcs||{})[id]||{},me=protagonistRankParts(s);
  const myGrade=RANK_GRADE[rankTitleOf(me.rank)]||'',npcRank=String(npc.rank||'').trim();
  const npcTitle=rankTitleOf(npcRank),npcGrade=RANK_GRADE[npcTitle]||'';
  const comparable=!!(myGrade&&npcGrade&&!/太后/.test(npcRank));
  const sameGrade=comparable&&myGrade===npcGrade;
  return {
    player:{name:p.name||'主控',rank:courtLabel(me.rank,'',s)||'未定',epithet:me.epithet,title:me.rank?consortTitleOf(p.name,me.rank,me.epithet,s):'',isLow:myGrade?!addressIsHighRank(me.rank):null},
    npc:{name:npc.name||id,rank:courtLabel(npcRank,id,s)||'未定',isLow:npcGrade&&comparable?!addressIsHighRank(npcTitle):null},
    npcToPlayer:!comparable?'不是可按妃嫔品级比较的双方':sameGrade?'与主控同品级':rankScoreOf(npcTitle)<rankScoreOf(me.rank)?'低于主控':'高于主控'
  };
}
function parseMindImpression(raw){
  const src=String(raw||''),a=src.indexOf('{'),b=src.lastIndexOf('}');
  let impression='';
  try{if(b>a)impression=JSON.parse(src.slice(a,b+1))?.impression;}catch{}
  if(typeof impression==='string'&&impression.trim())return {impression:impression.trim()};
  const err=new Error('没能看清对方的心思，读心笺已退回');err.invalidJson=true;throw err;
}
function mindReadPerspective(text,court){
  // 开头写成「你觉得她…」是在替玩家想，不是对方的心声。只拦明确的倒置。
  if(/^[\s「“（(]*(?:你|主控)(?:心里|暗自|一向|素来|本就|向来|却也){0,2}(?:当|觉得|以为|认定|怀疑|看不起|轻看|不信|信不过|忌惮|瞧不起|把|对)[，、\s]*(?:她|他|对方|此人)/.test(text))return false;
  const who=String(court?.npc?.name||'').trim();
  return !(who&&text.startsWith('你是'+who));
}
// 家世以原始人物档案为准，不把拜访中的劝慰或传闻变成对方的出身。
function mindReadOrigins(s,id){
  const person=s.npcs?.[id]||{},player=s.protagonist||{};
  const records=Array.isArray(person.profile?.biography)?person.profile.biography:[];
  const row=records.map(b=>String(b?.text||b||'').trim()).find(t=>/^(?:今岁选秀入宫[，、]\s*)?出身/.test(t));
  const own=String(row||'').replace(/^(?:今岁选秀入宫[，、]\s*)?出身[：:]?\s*/,'').split(/[，。；、]/)[0]
    .replace(/(?:出身|之家|人家|门第|之女)$/,'').trim().slice(0,20);
  const pFamily=[player.family,player.origin,player.familyBackstory].filter(Boolean);
  return {speaker:own.length>=2?own:'',player:[player.family,player.origin].filter(Boolean).join('；').slice(0,120),
    shared:own.length>=2&&pFamily.some(t=>String(t).includes(own))};
}
function mindReadOriginConsistent(text,origins,court){
  const own=origins?.speaker;
  if(!own)return true;
  const line=String(text||'').trim().replace(/^[「『“]|[」』”]$/g,'').trim();
  const mask=line.replace(/「[^」]*」|『[^』]*』|“[^”]*”/g,'　');
  const escRE=v=>String(v||'').replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const origin=escRE(own);
  // 「织户出身，却偏要……」省去了是谁，重写时让心声落到明确的人。
  const descriptor='(?:出身(?:于)?(?:是)?'+origin+'|'+origin+'(?:出身|之家|之女|人家|门第))';
  const ambiguous=new RegExp('(?:^|[。！？；])\\s*'+descriptor+'(?:[，、。！？；]|$)');
  if(ambiguous.test(mask))return false;
  if(origins.shared)return true;
  const names=['你','主控',court?.player?.name,court?.player?.title].filter(Boolean).map(escRE).join('|');
  const owner='(?:'+names+')';
  const join='(?:原本|原来|原是|本是|也是|同是|也是个|又是|是|本就|也|同|的|乃|自幼|都|竟|来自|生于|偏是|却是|不过|只是|无非|区区|个|一个|那位|家中|母家|娘家|一介){0,7}';
  const mismatch=new RegExp(owner+join+'(?:'+descriptor+'|'+origin+'(?=[，。；、！？的]|$))');
  const reversed=new RegExp(descriptor+'(?:的那位|的)?[，、\\s]*(?:原来|原|就|正|竟|也)?是'+owner);
  const shared=new RegExp('(?:你我|我和你|你和我|我与你|你与我|我俩|咱俩|我们)(?:两人|二人|原来|原本|皆|都|也|同|是|为){0,6}'+descriptor);
  return !mismatch.test(mask)&&!reversed.test(mask)&&!shared.test(mask);
}
function mindReadRankConsistent(text,court){
  // 只拦截明确矛盾的断言，不凭“姐姐”等含糊称呼猜测，也不再请求模型。
  const peer=/(?:你(?:与|和|同|跟)我|我(?:与|和|同|跟)你|你我|我俩|咱俩|我们(?:二人|俩)?)[，、 ]*(?:既|原|本|也|尚|如今|现在|今日|仍|俱|都|皆|同|是|为|居|属|身在|分属){0,8}(低位|高位|平级|同级|同阶|同品(?:级)?|位份相当|位分相当|品级相同|一样的位[份分])/;
  const m=text.match(peer);
  const historical=m&&/(?:从前|当年|昔日|那时|曾经|以前|旧日|入宫时|晋封前|未晋封时).{0,24}$/.test(text.slice(0,m.index));
  if(m&&!historical){
    if(m[1]==='低位'&&(court.player.isLow===false||court.npc.isLow===false))return false;
    if(m[1]==='高位'&&(court.player.isLow===true||court.npc.isLow===true))return false;
    if(!/^[低高]位$/.test(m[1])&&/^[低高]于主控$/.test(court.npcToPlayer))return false;
  }
  if(court.npcToPlayer==='低于主控'&&/你(?:的)?(?:位[份分]|品级)(?:比我低|低于我|不及我)|我的?(?:位[份分]|品级)(?:比你高|高于你)|你比我低一?阶|你在我之下/.test(text))return false;
  if(court.npcToPlayer==='高于主控'&&/你(?:的)?(?:位[份分]|品级)(?:比我高|高于我)|我的?(?:位[份分]|品级)(?:比你低|低于你|不及你)/.test(text))return false;
  return true;
}
function normalizeProtagonistRank(s){
  if(!s?.protagonist)return;
  const {epithet,rank}=protagonistRankParts(s);
  s.protagonist.rank=rank;
  if(epithet||Object.hasOwn(s.protagonist,'rankEpithet'))s.protagonist.rankEpithet=epithet;
}
function consortTitleOf(name,rank,epithet='',s=state,id=''){
  const t=rankTitleOf(rank)||rankWithoutGrade(rank);
  const label=t===TOP_PEER?s.topGrant.name:courtLabel(t,id,s);
  if(t==='皇后')return label; // 中宫的正式称谓固定
  const prefix=String(epithet||'').trim()||(rankWithoutGrade(rank)===HEQIN_TITLE?HEQIN_EPITHET:'');
  if(prefix)return prefix+label;
  if(t==='皇贵妃'&&label==='皇贵妃')return label; // 改成普通位号时按一般称呼冠姓
  return (consortSurname(name)||'')+label;
}
function addressBrief(s,who=''){
  if(!s?.protagonist)return '';
  const p=s.protagonist,{rank,epithet}=protagonistRankParts(s);
  const title=consortTitleOf(p.name,rank,epithet,s)||String(p.name||'主控');
  const roster=s.courtTable?'【本档位号】回写认人物索引，正文用名册现称：'+Object.keys(s.npcs||{}).filter(id=>isConsortNpc(id,s.npcs[id])).map(id=>id+'称'+npcLifeName(id,s)).join('；')+'。':'';
  const low=courtThreshold('贵人',s),upper=courtThreshold('嫔',s);
  const a=who&&typeof state!=='undefined'&&s===state?sceneAddress(who):null;
  const meeting=a?'【这次见面】对方称主控：'+a.callMe+'；主控称对方：'+a.iCall+'。'+(a.亲称?a.亲称+'。':''):'';
  return courtTopNote(s)+roster+'【称呼】主控现称「'+title+'」'+(epithet?'，升降沿用封号「'+epithet+'」':'')+'。宫人称她「'+consortHonorific(rank)+'」，自称奴婢、奴才或老奴。妃嫔上称下用姓或封号加现位号；下称上时，从四品（'+upper+'）及以上在现称后加「娘娘」，正五品（'+low+'）及以下用现称；平辈用现称。亲厚或知己私下可按长幼或旧例称姐姐、妹妹，人前按礼。主控对帝、太后、皇后或上位自称「'+consortSelfUp(rank)+'」，对平辈、下位和宫人自称「'+consortSelfPeer(rank)+'」。其余妃嫔同例：从四品（'+upper+'）及以上对上臣妾，对平辈和下位本宫；正五品（'+low+'）及以下对上嫔妾，对平辈和下位我。帝自称朕，旁人称陛下；太后自称哀家，旁人称太后娘娘；太医自称臣。'+meeting;
}
function visitCourtesyBrief(s,guest){
  const n=s?.npcs?.[guest];
  if(!n||!isConsortNpc(guest,n))return '';
  const host=consortTitleOf(s.protagonist?.name,s.protagonist?.rank,s.protagonist?.rankEpithet,s)||'主控';
  const name=npcLifeName(guest,s)||guest;
  const a=rankScoreOf(n.rank),b=rankScoreOf(s.protagonist?.rank);
  const equal=a===b||s.courtTable&&RANK_GRADE[rankTitleOf(n.rank)]===RANK_GRADE[rankTitleOf(s.protagonist?.rank)];
  const greeting=equal?'两人平辈相见，各问一声安好，各依自己的交情说话。':
    a>b?name+'在上位，来认门、送礼时以颔首或温言招呼；正式请安是'+host+'向'+name+'行。主控本人决定怎样行礼。':
      name+'在下位，到门时先向'+host+'见礼，再说自己的来意；主控本人决定如何回应。';
  return '\n【本次来访的礼数】'+greeting+'进的是主控的住处，宾主与位次各按各的：作客的一方照自己的位次见礼，也可以主动把来意说清。';
}
const SCENE_GIFT_CONTINUITY='\n【送物与受礼】按当事人完整的言行理解礼貌措辞，分清接受、谢绝与尚未答复。承接已经表明的态度和已经发生的动作，以最后明确的交接为准；交接未定时，物件沿用原先的持有状态。';
function sceneAddress(who){ // 按这一位的当前位号、品级和交情给具体用语
  if(!state?.protagonist)return null;
  const id=canonicalSceneWho(who)||who;
  const p=state.protagonist,{rank,epithet}=protagonistRankParts(state);
  const npc=state.npcs?.[id]||{},npcRank=String(npc.rank||'');
  const emp=typeof UI!=='undefined'&&UI.isEmperorId?.(id);
  const isQueen=/皇后/.test(id)||/皇后/.test(npcRank);
  const isDowager=/太后/.test(id)||/太后/.test(npcRank);
  const servant=isServantWho(id)||/太监|宫女|嬷嬷|女官|太医|侍卫|掌事/.test(npcRank);
  const peer=state.courtTable&&rankTitleOf(npcRank)&&RANK_GRADE[rankTitleOf(npcRank)]===RANK_GRADE[rankTitleOf(rank)];
  const npcHigh=isQueen||isDowager||(!peer&&rankScoreOf(npcRank)>rankScoreOf(rank));
  const meHigh=!peer&&rankScoreOf(rank)>rankScoreOf(npcRank);
  const title=consortTitleOf(p.name,rank,epithet)||p.name||'主控';
  const consort=isConsortNpc(id,npc)&&!servant;
  const named=String(dispName(id)||npc.name||id||'你');
  let callMe,iCall;
  if(emp){callMe='人前称「'+title+'」，私下可称名或「你」';iCall='陛下'}
  else if(isDowager){callMe=title;iCall='太后娘娘'}
  else if(isQueen){callMe=title;iCall=courtLabel('皇后',id,state)+'娘娘'}
  else if(servant){callMe=consortHonorific(rank);iCall='按宫女名字／公公／嬷嬷相称'}
  else if(consort){
    callMe=meHigh&&addressIsHighRank(rank)?title+'娘娘':title;
    iCall=npcHigh&&addressIsHighRank(npcRank)?named+'娘娘':named;
  }else{callMe=title;iCall=named}
  const intimate=consort&&!isQueen&&rankTitleOf(rank)!=='皇后'&&['close','ally'].includes(relTier(id).key);
  return {protagonistRank:courtLabel(rank),callMe,iCall,mySelf:(emp||isQueen||isDowager||npcHigh)?consortSelfUp(rank):consortSelfPeer(rank),
    peerSelf:consortSelfPeer(rank),honorific:consortHonorific(rank),title,
    ...(consort?{对方自称:meHigh?consortSelfUp(npcRank):consortSelfPeer(npcRank)}:{}),
    ...(intimate?{亲称:'两人私下可按彼此已知的长幼或旧例叫姐姐、妹妹，人前按现位号'}:{})};
}
/* 名册纪律：妃嫔名册只由前端生成（开局、每年新人、册封），模型不得临时添人。
   世界生成的妃嫔 rank 一律带品级（正二品 贵妃）；没有品级又查无帝宠/旧事/出身传记的，
   判为模型在宴席上临时编的人，读档时清掉。 */
function isConsortRankTitle(t){return RANK_ORDER.includes(String(t||''))}
function normalizeNpcRank(rank){
  const raw=String(rank||'').trim();
  const t=rankTitleOf(raw);
  if(t&&isConsortRankTitle(t)&&!/^(?:正|从)[一二三四五六七八九]品/.test(raw))return ((RANK_GRADE[t]||'')+' '+t).trim();
  return raw;
}
function pruneInventedConsorts(s){
  if(!s||!s.npcs)return;
  const rel=s.relationships||{};
  for(const id of Object.keys(s.npcs)){
    const n=s.npcs[id];if(!n)continue;
    const raw=String(n.rank||'').trim();
    const t=rankTitleOf(raw)||rankTitleOf(id);
    if(!t||!isConsortRankTitle(t))continue;
    if(/^(?:正|从)[一二三四五六七八九]品/.test(raw))continue; // 有品级：世界生成或前端册封的正式名册
    const legit=(n.arc&&String(n.arc).trim())||(n.emperorStory&&String(n.emperorStory).trim())||(n.profile&&Array.isArray(n.profile.biography)&&n.profile.biography.some(b=>/出身/.test(String((b&&b.text)||b||'')))); // 世界生成的妃嫔必有 arc／旧事／出身；单有 favor 不算（读档时会给妃嫔位份补 favor）
    if(legit){n.rank=normalizeNpcRank(raw||t);continue} // 像是同一位妃嫔的旧写法：补品级，不误删
    delete s.npcs[id];delete rel[id];
    if(s.npcMeets)delete s.npcMeets[id];
    if(Array.isArray(s.secrets))s.secrets=s.secrets.filter(x=>!x||x.who!==id);
    for(const f of (s.factions||[]))if(Array.isArray(f.members))f.members=f.members.filter(m=>m!==id);
  }
}
// 关系已缓和、位份不占优、又惮于主控：非主线旧图谋不硬着头皮发动。
function schemeHostReluctant(s,who){
  const registry=s?.npcs||{},links=s?.relationships||{};
  const n=registry[who]||Object.values(registry).find(x=>x&&(x.name===who||x.realName===who));
  if(!n)return false;
  const rel=links[who]??links[n.name]??links[n.realName];
  const rank=n.rank||rankTitleOf(who),me=s.protagonist||{};
  if(!rankTitleOf(rank)||!rankTitleOf(me.rank))return false;
  if(rel?.type==='好感'&&Number(rel.value)>=BOND_GATE.deescalate&&Number(me.attributes?.['忌惮'])>=56&&rankScoreOf(rank)<=rankScoreOf(me.rank))return true;
  const gap=rankScoreOf(me.rank)-rankScoreOf(rank),fear=Number(me.attributes?.['忌惮'])||0;
  const backing=(s.factions||[]).some(f=>!f.defunct&&f.attitude==='敌对'&&
    (f.leader===who||(f.members||[]).some(v=>v===who||v===n.name||v===n.realName))&&Number(f.power)>=50);
  const desperate=rel?.type==='仇恨'&&(Number(rel.value)||0)<=-65;
  return gap>=4&&fear>=65&&!backing&&!desperate; // 有靠山或死仇可以冒险，但演绎仍须守当面的礼数

}
function sceneConflictContinuity(s,who='',authorized=false,recall=null){
  const aid=who?schemeHostReluctant(s,who):false;
  const closed=(s?.plots||[]).filter(p=>p?.stage==='已兑现'&&!p.schemeId&&(!recall||recall.mentions([p.title]))).slice(-5)
    .map(p=>[p.title,p.note].filter(Boolean).join('：').slice(0,120));
  const recent=(s?.schemes||[]).filter(sc=>sc?.done&&!sc.response&&sc.result!=='stood-down'&&sc.firedTurn!=null&&(!recall||recall.mentions([sc.methodName,sc.aim])))
    .slice(-4).map(sc=>[sc.who,sc.methodName||sc.aim,sc.method==='accounts'?'旧份例争端':''].filter(Boolean).join('·'));
  return '\n【冲突连续性】旧案不换个人再演一遍。若提已发生的发难，须承认上次结果；只有现场已给出的新证据或具体新利害才可推进，不得捏造。'+
    (authorized?'本场可演前端指定的那件冲突，但不能把已处理过的文书、扣信、对份例换个角色当新案。必要时用同一类手段的全新事件。':
      '普通来访、闲聊、同路与调停不是发难入口；没有明确敌对事件时，不把来访者写成挟人递话、替别人审问、拿旧事逼主控。')+
    (aid&&!authorized?'此人没有足够理由当面与主控为难：若无已记录的新过节，把态度落实为尊重、给退路或平等商量，不得凭空加威胁。':'')+
    ([...closed,...recent].length?'\n已处理的旧事（仅用于连续性，不等于眼前人物亲知）：'+[...closed,...recent].join('；'):'');
}
function sameSchemeActor(s,a,b){
  if(a===b)return true;
  const aliases=id=>[id,s.npcs?.[id]?.name,s.npcs?.[id]?.realName].filter(Boolean);
  return aliases(a).some(name=>aliases(b).includes(name))||
    Object.keys(s.npcs||{}).some(id=>aliases(id).includes(a)&&aliases(id).includes(b));
}
function ordinaryScheme(sc){return sc&&!sc.mainLine&&!sc.supply}
function cancelExitedSchemeActor(sc){
  const status=storyExitAliases(state).get(sc.who);
  if(!status)return false;
  sc.done=true;sc.stage='已了';sc.result='stood-down';sc.resolvedTurn=state.turn;
  const row=(state.plots||[]).find(p=>p.id===sc.id||p.schemeId===sc.id);
  if(row){row.stage='已作废';row.note=status==='冷宫'?'发难人已入冷宫，原来这一手不再发生。':'发难人已故，原来这一手不再发生。';}
  return true;
}
function schemeActorLastScene(s,who,except){
  let last=-Infinity;
  for(const other of s.schemes||[]){
    if(other===except||!ordinaryScheme(other)||!sameSchemeActor(s,who,other.who)&&other.response?.source?.origin!==who)continue;
    const t=other.firedTurn??other.resolvedTurn;
    if(t!=null&&other.result!=='stood-down'&&Number.isFinite(Number(t)))last=Math.max(last,Number(t));
  }
  return last;
}
// 每条查证只公开查处，得手后才写证名。末条能把递状人与人证对上。
const RESPONSE_CASES={
  allotment:{question:'账上拨足的份银，到了每个人手里可还足数',defense:'钱是在哪一手短的，状上说不分明',weakness:'领出与实发之间还有一段空白',
    dispute:{lead:1,defense:'问到究竟哪一份少了银子，照着花押一户户点过去，指不出一家来',weakness:'问话的人把花押一遮，追问谁曾亲眼看着领银人把银子数过一遍'},
    scene:'算盘打到末一档，指尖按着珠子，迟迟没拨下去。',answer:'你请人别忙着合总数，先说短的是哪一宫、哪一份。',
    title:'私扣份例',claim:'有人指你在发放月例时扣下了宫人的份银。',target:'财物',purpose:'silver',jobs:['掌事','贴身'],
    cleared:'内务府收回了追缴份银的条子，吩咐照旧发放月例。',upheld:'内务府仍按原议，从你的私银里追缴这笔份银。',
    topic:/份例|炭火|月例|份银|账目|库银|克扣|交割|绸缎/,
    leads:[['对照收支','交割簿','各宫领出的总数与当日拨银数相合'],['核查签收','领银花押','领银人押在足额一栏，旁边并无短支的注记'],['追查递状人','递状人签押的来函','来函签押足以认出递状人，所指短银却未分到各户']]},
  rumor:{venue:'宫门',question:'宫门放行的文书里，可曾夹过私信',defense:'要说私递，先得说清这信是怎样过的宫门',weakness:'文书能循例出宫，夹带之嫌便没能尽消',
    dispute:{lead:1,defense:'两处收笔并排一放，连字迹都认不准，凭什么指认写信的人？',weakness:'笔迹虽不合，问话却绕回了宫门，替旁人带信何必要亲笔写呢？'},
    scene:'有人把手往宫门外一指。门槛不过几寸高，一封信要出去却得过好几道手。',answer:'你请人从最后一道门往回问，哪一处见过那封私信？',
    title:'私递外信',claim:'有人指你越过宫门，私下向外臣递信。',target:'名声',purpose:'fear',jobs:['守门','贴身'],
    cleared:'宫门的值守领命撤下查问的帖子，递信一事就此作罢。',upheld:'查问的帖子传了出去。你再吩咐差事，底下人已有些怠慢。',
    topic:/书信|外臣|门禁|私递|私通|送信/,
    leads:[['核对出入','宫门值簿','当班只记了循例进出的文书'],['勘验笔迹','旧信拓本','旧信收笔的顿挫与受疑的字迹不合'],['追查送信人','送信人的具结','具结说清了谁来追问，却没有亲见交信']]},
  frame:{venue:'库房',question:'领物用的那一方印，究竟经过谁的手',defense:'单凭一方印，指不到用印的人',weakness:'问帖咬住用印一节，谁能动这方印仍没有说通',
    dispute:{lead:1,defense:'你指着那处浅缺问，印都对不上，凭什么问你要回那件东西？',weakness:'印样只辨得出哪一方印没用过，领物时究竟是谁动的手，还欠一句交代'},
    scene:'头一问是印，第二问是人。问到第三回，那两件事竟混作了一件。',answer:'你伸出手，在案上虚按了一下。认得印样的人，未必见过按印的那只手。',
    title:'冒领宫物',claim:'库房送来问帖，指你冒用别宫印记领了器物。',target:'位份',purpose:'fear',jobs:['掌事','针线'],
    cleared:'库房把问帖缴了回去，领用宫物的账上没记你的名字。',upheld:'库房把过失记在了你名下。再去传话时，管事的已敢叫你的人候在门外。',
    topic:/栽赃|构陷|冒领|印记|伪件|伪造|首饰|簪|库房/,
    leads:[['点验库房','库房留底','器物领单上留的是别宫的字号'],['核验印鉴','封匣印样','印样边上一处浅缺和领单所钤不同'],['追查领物人','领物人的具结','领物人指认了递状者，却说领物时没见你的面']]},
  steal:{question:'召见的先后，是谁借了御前的名头去改',defense:'传到末了的话，不能倒算成你开头传的那一句',weakness:'召见的先后确受质疑，传令这一节又说不清楚',
    dispute:{lead:0,defense:'时辰一前一后摆开。轮到你听旨时，先后早已排定，要你如何改得？',weakness:'问话的人不再争你何时接旨，只追问在那以前，可有人借你的名头催过一声'},
    scene:'「传话，还是传旨？」只差一个字，满屋的人都抬了头。',answer:'你请人把口谕逐字复述，只听里面有没有那个「先」字。',
    title:'假传御意',claim:'有人指你假传御前口谕，擅改召见次序。',target:'恩宠',purpose:'favor',jobs:['守门','掌事'],
    cleared:'御前来人收起问帖，传话说不再追究。',upheld:'御前只传来一句申斥。此后提及你时，先前的亲近也淡了些。',
    topic:/御前|侍寝|宠爱|召见|截宠|承宠/,
    leads:[['核对时辰','敬事房时簿','更换次序时你尚未接到召见的传话'],['查验传令','御前传令底稿','原话只定了时辰，并未指明谁先入内'],['追查传话人','传话人签押的口供','传话人认出递状者，未听见你亲口传令']]},
  divide:{question:'传到两宫的那句话，究竟是不是你的原意',defense:'孤零零拣出半句话，谁也断不了你有意挑唆',weakness:'话一出口便有了两样解法，辩解听来更像回护',
    dispute:{lead:1,defense:'两句连着念了一遍，方才像挑衅的几个字，原是劝两边各退一步',weakness:'回帖里写了劝和的话，传到两边耳朵里的是否也是这两句，谁也说不准'},
    scene:'来回传的分明是同一句话，重音挪了一个字，听着便像在挑唆。',answer:'你请两边各从上一句讲起，别只截下最刺耳的几个字。',
    title:'搬弄是非',claim:'有人指你借旁人的名头，在两宫之间挑拨生事。',target:'盟友',purpose:'bond',jobs:['贴身','守门'],
    cleared:'两宫收回了问话的帖子，那几句传言也就此止住。',upheld:'话传到两宫，往日肯信你的人也生出了疑心。',
    topic:/离间|挑拨|盟友|作保|失信|退盟/,
    leads:[['核实往来','两宫往来帖','两宫的称谓与礼数仍照从前'],['查对原话','当日回帖','原句前面尚有一句劝和的话'],['追查传言','传话人的具结','传话人说得出递状者，却说那句话已经转了几道口']]},
  medicine:{question:'抄方上那几味药，到底是谁做的主',defense:'抄写的出入，不能作你擅改的凭据',weakness:'原方怎样落到抄方上，紧要的那一步没能说清',
    dispute:{lead:0,defense:'你请人把医嘱念到末尾。容许斟酌的几字一出，抄方上有出入便不足以定你的过错',weakness:'医嘱准许斟酌，谁来斟酌却是另一回事。这份抄方由谁做主，始终没人答得上'},
    scene:'药气还没散，问话已从病情转到了方子上。',answer:'你只问改了哪一味，又是谁亲耳听见你吩咐改的。',
    title:'擅改药方',claim:'有人拿着一份抄方，指你擅改药食。',target:'子嗣',purpose:'health',jobs:['膳食','贴身'],
    cleared:'太医院收回了抄方，原先的调养照旧。',upheld:'药食调养因这桩指控耽搁了几日，你的气色也差了些。',
    topic:/药|病|脉案|补汤|胎|有孕/,
    leads:[['复核药方','太医院原方','原方有医嘱在先，容许随脉象斟酌用量'],['比对药材','药房封样','封样里的药味仍合原方'],['追查抄方人','抄方人的具结','抄方人认出递状者，称有几行是事后补抄']]},
  seat:{venue:'尚仪局',question:'席位挪到御前，是谁授意的',defense:'坐在近处的是你，挪席的主意出自谁，状上却没有下文',weakness:'你循着席位坐下，偏偏得了近前的好处，临时挪席的缘故却未能说清',
    dispute:{lead:1,defense:'席签重穿在前，众人落座在后。只凭你坐得近，问不出是谁授意改席',weakness:'席签把挪席的时辰推到了开宴之前，却说不清开宴前谁能去动那根绦子'},
    scene:'席散了，那一席离御座究竟有几步，倒比开宴时还要紧。',answer:'你不争座次的远近，只请人把挪席和入座分个先后。',
    title:'私挪宴席',claim:'尚仪局接了异议，指你借换席的机会，挤占靠近御前的席位。',target:'恩宠',purpose:'favor',jobs:['掌事','守门'],
    cleared:'尚仪局撤下问话，御前没再追究席次。',upheld:'席次的争论传到御前，问安时等来的只是一句淡淡的答复。',
    topic:/席次|换席|挪席|席签|宴次|撤席/,
    leads:[['寻领座的宫人','引座口供','领座时照的是改过的席次，并没接过你的传话'],['查席签','旧席签','席签重穿过绦子，改动在开宴之前'],['追查异议','掌席女史的记档','女史记着前来递话的人，却没有记下谁改的席次']]},
  music:{venue:'乐署',question:'曲末那一段改腔，究竟是谁的心思',defense:'唱得出这一句，和把改腔的功劳揽到自己身上，是两回事',weakness:'曲末的变化传到了御前，谁先改的腔却始终没人说得清',
    dispute:{lead:0,defense:'照着残页把过门唱完，那句被说成新改的腔，旧谱上原就唱得通',weakness:'旧谱能留下这个过门，留不下你在御前怎样说起它的来历'},
    scene:'曲子哼到最后一句便断了。谁也没肯先把那个过门唱完。',answer:'你请人把前后两种唱法各哼一遍，听清究竟改在何处。',
    title:'冒领曲功',claim:'乐署传来质问，指你把旁人改过的曲调说成自己的，借此邀宠。',target:'恩宠',purpose:'favor',jobs:['传话','贴身'],
    cleared:'乐署收起问帖，御前不再过问改腔的出处。',upheld:'御前听罢，未再夸那句改腔，待你的语气也转淡了。',
    topic:/献曲|曲调|改腔|曲谱|歌谱/,
    leads:[['校对旧谱','旧谱残页','旧谱末尾已有这句过门，调子原有数种唱法'],['问排曲时辰','乐署排曲簿','定下唱法时，你并不在排曲的人里'],['追问传曲人','传曲人口供','传曲人辨出了递话者，却没听见你自称改曲']]},
  duty:{venue:'值房',question:'两班宫人对调，是奉谁的吩咐',defense:'换来的人与你相熟，终究没人能说清你在何时何处点过她的名',weakness:'正好换上了与你相熟的人，临时替班的缘由没能说清',
    dispute:{lead:1,defense:'旧册往前翻了几页。照例就能互代的一班差，何必绕到你这里来讨一句吩咐？',weakness:'问话的人点了点旧册。往日可以替班，偏在今日换上你的旧识，又是为什么？'},
    scene:'一班人退下，另一班接手。轮到你答话时，问的偏是两班人擦肩的那一刻。',answer:'你把「相熟」二字搁在一边，只问是谁先提的换班。',
    title:'私换当值',claim:'有人指你越过值房，把相熟的宫人换到要紧的差事上。',target:'名声',purpose:'fear',jobs:['掌事','守门'],
    cleared:'值房撤了这道问话。再传差事时，众人仍如常应声。',upheld:'值房把换班的过失记在你这里。日后你吩咐的事，底下先要问过管事才肯动。',
    topic:/换班|当值|调差|轮值|排班/,
    leads:[['查交班时辰','交班牌','发牌时你尚未遣人到值房'],['对照旧例','轮值旧册','两班历来可以互代，此前也有同样的替班'],['找经手人','值房具结','经手人记得是谁来问，却没见过你亲自点人']]},
  // 改位后争的是谁先受礼，得召后争的是谁叫人散去。只有这两种新契机或相符的把柄才能引出，不能绕过同类冷却。
  precedence:{family:'duty',venue:'尚仪局',question:'问安时那一礼，该由谁先受',defense:'有人向你行礼，还不足以断定是你抢了班次',weakness:'受礼时没让开这半步，终究叫人疑你有意越次',
    dispute:{lead:1,defense:'两列各有自己的起首。站在这一列的头里，怎会越到另一列前面去？',weakness:'分列虽有旧例，两列碰在一处时该怎样相让，旧例上却没这一笔'},
    scene:'尚仪局问得细，连你站定时，鞋尖朝的哪边都要问。',answer:'你请人照问安时的班次站一回，看当时行礼的人朝着哪一列。',
    title:'越次受礼',claim:'有人指你仗着位份，在问安时越过前列，抢先受了旁人的礼。',target:'名声',purpose:'fear',jobs:['掌事','贴身'],
    cleared:'尚仪局撤回了异议。次日问安，见你过来，众人仍照礼相迎。',upheld:'尚仪局记下了越次的过失。再排班次，宫人听了你的吩咐，还要回头看管事的眼色。',
    topic:/越次受礼|抢先受礼|争问安班次/,
    leads:[['认站位','问安班图','你所站的一列与前列分在廊柱两侧'],['询分班旧例','尚仪旧例','两列各有领班，行礼时各依本列先后'],['找导引宫人','引班宫人的具结','引班人辨出告状的人，却没听你催谁先行礼']]},
  dismissal:{family:'steal',venue:'御前',question:'候见的人先散了，可是你叫她们走的',defense:'你得了召见，旁人散去，两件事接在一处，作不得你赶人的凭据',weakness:'有人听了传话便走，你得以独自近前，那句话从何处来却没有说清',
    dispute:{lead:0,defense:'你把两头时辰一对。灯都撤了，才有人去迎你，如何说是你进门后催人离开？',weakness:'人是没到门前，话却可以先到。门外那句催人走的话，始终寻不见来处'},
    scene:'廊下几盏灯依次摆开。问起灯撤了几盏，人人记得，问起谁说可以走了，竟都往门口看。',answer:'你只追问了一件事，撤去候见的灯时，迎你的人动身了没有？',
    title:'阻人候见',claim:'有人说你借着御前召见，擅自传话，叫其余候见的人都先回去。',target:'恩宠',purpose:'favor',jobs:['守门','掌事'],
    cleared:'御前听完便把这道问话搁下，再传你时仍照往常。',upheld:'问话递到御前。此后传你进去，才说了几句话便催你退下。',
    topic:/阻人候见|赶散候见|擅散候见/,
    leads:[['对撤灯时辰','廊下灯簿','撤灯在先，奉命迎你的人出门在后'],['问候见规矩','值门条规','撤了候见的灯，等在外面的人可以自行散去'],['找掌灯人','掌灯人口供','掌灯人认得递状者，没听见你叫人离开']]}
};
function responseFamily(kind){return RESPONSE_CASES[kind]?.family||kind}
function responseKind(text){
  const keys=Object.keys(RESPONSE_CASES);
  return keys.find(k=>String(text||'').includes(RESPONSE_CASES[k].title))||
    keys.find(k=>RESPONSE_CASES[k].topic.test(text||''));
}
function pendingResponse(s=state){
  return s?.schemes?.find(sc=>ordinaryScheme(sc)&&sc.response&&!sc.done&&sc.stage==='发难'&&!sc.receipt);
}
function courtResponseSource(s,id){
  // 暗流仍按原案运行。只有亲受其害或已公开且牵动主控切身利益的一步可成为新动机。
  for(const c of courtCurrents(s).slice().reverse()){
    const seen=(c.trail||[]).filter(t=>t?.heard!=null&&t.turn<s.turn&&s.turn-t.turn<=LAYOUT_RULES.opening.spillWindow);
    if(!seen.length)continue;
    const slight=seen.findLast(t=>t.move==='sponsor'&&t.opposed===id);
    if(slight&&(layoutRelation(s,id).value<0||c.leader===slight.recipient||layoutDisposition(s.npcs[id]).bold)){
      const ally=layoutAllies(s,'player',id).includes(slight.recipient)?slight.recipient:null;
      return {type:'插手',id:c.id,ref:'sponsor:'+c.id,ally,kind:ally?'divide':responseKind(c.stake)||'duty',context:slight.fact};
    }
    const opposed=seen.findLast(t=>t.recipient===id&&['silence','exposed'].includes(t.move));
    if(opposed)return {type:'插手',id:c.id,ref:'move:'+c.id+':'+opposed.turn,kind:'divide',
      context:opposed.fact};
    const ally=seen.findLast(t=>t.notice&&t.by===id&&t.against&&t.against!==id&&
      t.about?.includes(t.against)&&layoutRelation(s,t.against).value>=40&&
      String(t.notice).includes(npcLifeName(id,s))&&String(t.notice).includes(npcLifeName(t.against,s)));
    if(ally&&layoutRelation(s,id).value<0&&layoutAllies(s,'player',id).includes(ally.against))
      return {type:'牵连',id:c.id,ref:'court:'+c.id,kind:'divide',ally:ally.against,context:ally.notice};
  }
  return null;
}
// 一件公开的利害只给一人用。新召见、改位或掌宴能改变竞争，静态差距不会自行刷新。
function sharedLayoutInterest(s,id){
  const config=LAYOUT_RULES.rivalry,turn=s.turn||0,n=s.npcs[id],me=s.protagonist;
  if(turn<LAYOUT_RULES.noviceTurns||!n||!me)return null;
  const f=supplyFaction(s,id),mine=protagonistFactionOf(s);
  const rivalry=f&&(f.attitude==='压制'||f.attitude==='敌对'||mine&&mine!==f);
  const {bold,wary}=layoutDisposition(n);
  const aim=n.lifeArc?.goal||n.hidden?.当前目标||s.npcGoalCards?.[id]||'';
  const seeks=/争.{0,4}圣心|守住.*位份|争宠|站稳脚跟|不被人踩|锋芒/.test(aim);
  const standing=rankScoreOf(n.rank)-rankScoreOf(me.rank);
  const peer=Math.abs(standing)<=config.sameRank;
  const favor=mlFavor(s),other=Number(n.favor)||0;
  const contest=favor>=config.minFavor&&other>0&&Math.abs(other-favor)<=config.closeFavor;
  const leader=!!(f&&f.leader===id);
  // 身在高位的得宠者即使与新晋者相隔数级，也可能被她赶上。低宠又无交集的人不算。
  const challenged=standing>=0&&rankScoreOf(me.rank)>=rankScoreOf('嫔')&&favor>=config.highFavor&&
    other>=config.contender&&favor>=other-config.closeFavor&&(leader||bold||wary||seeks||rivalry);
  const recent=t=>Number.isInteger(t)&&turn>t&&turn-t<=config.fresh;
  const prior=(s.schemes||[]).filter(sc=>sc?.response&&sc.result!=='stood-down');
  const open=ref=>!prior.some(sc=>sc.response.source?.ref===ref||sc.response.source?.occasion?.ref===ref);
  const make=(type,key,kind,context,at)=>({type,ref:'stake:'+key,kind,context,stake:true,at});
  const approach=(kind,alternative)=>{
    const last=prior.findLast(sc=>responseFamily(sc.response.kind)===kind);
    return last?.response.kind===kind&&turn-last.firedTurn<=LAYOUT_RULES.opening.interestGap?alternative:kind;
  };
  const feast=s.feastOffice?.last;
  if(feast&&feast.host===FEAST_ME&&Number.isInteger(feast.serial)&&xunSerial(s.time)-feast.serial<=config.fresh&&
      xunSerial(s.time)>feast.serial&&(feast.second===id||n.lifeArc?.office==='宴仪协理'||leader&&rivalry)&&
      open('stake:宴差'+feast.serial))
    return make('掌宴','宴差'+feast.serial,'seat','你才主持过节宴，席面上的安排经了你的手。',turn-(xunSerial(s.time)-feast.serial));
  const rankTurn=s.rankProg?.rankChangedTurn;
  if(recent(rankTurn)&&(challenged||(peer||rivalry&&leader)&&(bold||seeks||rivalry))&&open('stake:改位'+rankTurn)){
    const kind=approach('duty','precedence');
    return make('位次','改位'+rankTurn,kind,kind==='precedence'?'你才换了位份，问安的先后也成了众人留意的事。':'你刚换了位份，两宫当差的人也在看风向。',rankTurn);
  }
  const night=s.bedchamber?.log?.findLast(r=>r.kind==='me'&&recent(r.turn));
  if(night&&(challenged||peer&&contest||seeks&&contest||leader&&favor>=40&&(rivalry||bold))&&
      open('stake:召见'+night.turn)&&!prior.some(sc=>(sc.response.source?.type==='争召'||sc.response.source?.occasion?.type==='争召')&&turn-sc.firedTurn<config.publicGap))
    return make('争召','召见'+night.turn,approach('steal','dismissal'),'你近日刚得过召见。',night.turn);
  // 两宫的宠爱及位次确实挨得近，或主控的圣眷已影响具名领袖，才有切身的竞争。
  const key='争宠'+rankTitleOf(me.rank);
  if((challenged||contest&&(peer||seeks||leader&&favor>=40)&&(bold||wary||seeks||rivalry||peer))&&open('stake:'+key))
    return make('争宠',key,null,contest?'你们在御前的分量相近。':'你近来得宠，御前提起你的时候渐多。');
  const influence='宫权'+(mine?.name||rankTitleOf(me.rank));
  if(leader&&(rivalry&&(mine||rankScoreOf(me.rank)>=rankScoreOf('美人'))||favor>=config.highFavor&&other>0&&favor>=other-8)&&
      (seeks||bold||rivalry||/扶持自己人/.test(aim))&&open('stake:'+influence))
    return make('争势',influence,'duty',mine&&mine!==f?'两宫各有所属，谁能在宫中说得上话，牵着两边的体面。':'你在御前渐有分量，两宫同在争取当差人的信服。');
  return null;
}
// 隐忍没有倒计时发难。等新利害、再度受损或自己得召，才把旧账带回候选。
function layoutOccasion(s,id,prior,grudge){
  const c=LAYOUT_RULES.reaction;
  if(!grudge.points||s.turn-prior.turn<c.wait)return null;
  const stake=sharedLayoutInterest(s,id);
  if(stake?.at>prior.turn)return stake;
  if(grudge.rows.length>1)return {type:'再损',context:'你先后几次对她布局，都曾得手。'};
  const night=s.bedchamber?.log?.findLast(t=>t.kind==='npc'&&t.turn>prior.turn&&t.turn<s.turn&&
    s.turn-t.turn<=LAYOUT_RULES.rivalry.fresh&&sameSchemeActor(s,id,t.who));
  if(night&&['favor','fear'].includes(prior.purpose))
    return {type:'得召',ref:'audience:'+night.turn,kind:prior.purpose==='favor'?'steal':null};
  return null;
}
function responseSource(s,who){
  const actor=factionNpcKey(s,who)||who,n=s.npcs?.[actor],turn=Number(s.turn)||0;
  const matches=id=>id&&sameSchemeActor(s,actor,id);
  const recent=t=>Number.isInteger(t)&&turn>=t&&turn-t<=LAYOUT_RULES.historyTurns;
  const previous=(s.schemes||[]).filter(sc=>sc?.response&&matches(sc.who));
  const fresh=ref=>!previous.some(sc=>sc.response.source?.ref===ref);
  const prior=layoutResultRows(s).findLast(r=>matches(r.judge||r.target)&&
    (recent(r.turn)||r.reaction==='隐忍'&&turn>r.turn&&turn-r.turn<=LAYOUT_RULES.reaction.memory));
  // 旧档中只写 who 的秘密是她自己的。新证、暴露的眼线和已识破的伪件只可兑现一次。
  const held=(s.secrets||[]).find(x=>x?.id&&x.kind==='把柄'&&!x.used&&matches(x.holder)&&
    ['player','主控',s.protagonist?.name].filter(Boolean).includes(x.who));
  if(held)return {type:'把柄',id:held.id,ref:'proof:'+held.id,kind:responseKind(held.text)||'frame',level:layoutLevel(held.level),
    quality:held.quality,proofs:leverageEvidenceRows(held).length};
  if(prior?.status==='exposed'&&!prior.usedAgainstPlayer)
    return {type:'伪件',id:prior.id,ref:'layout:'+prior.id,kind:'frame',level:layoutLevel(prior.level),proofs:0};
  if(n?.spy?.exposed&&!n.spy.usedAgainstPlayer&&recent(n.spy.riskTurn))
    return {type:'眼线',ref:'spy:'+n.spy.riskTurn,turn:n.spy.riskTurn,kind:'rumor',level:1,proofs:0};
  if(prior&&!prior.usedAgainstPlayer&&!layoutReconciled(s,actor,prior)&&
      (!prior.reaction||prior.reaction==='还击'||prior.reaction==='隐忍')&&
      fresh('layout:'+prior.id)&&!previous.some(sc=>sc.response.source?.id===prior.id)){
    const waiting=prior.reaction==='隐忍';
    const occasion=waiting?layoutOccasion(s,actor,prior,layoutGrudge(s,actor)):undefined;
    if(!waiting||occasion)return {type:'还击',id:prior.id,ref:'layout:'+prior.id,occasion,
      kind:responseKind(prior.leverage)||occasion?.kind};
  }
  const behind=layoutResultRows(s).findLast(r=>r.reaction==='借势'&&matches(r.backer)&&!r.usedAgainstPlayer&&
    recent(r.turn)&&r.turn<turn&&layoutRival(s,r.judge||r.target)&&
    turn-schemeActorLastScene(s,r.judge||r.target)>=LAYOUT_RULES.opening.actorGap&&
    r===recentLayoutReaction(s,r.judge||r.target)&&layoutPatron(s,r.judge||r.target)===actor);
  if(behind)return {type:'借势',id:behind.id,ref:'layout:'+behind.id,origin:behind.judge||behind.target,
    kind:responseKind(behind.leverage)||null};
  const court=courtResponseSource(s,actor);
  if(court&&fresh(court.ref))return court;
  const clash=(s.plots||[]).findLast(p=>p&&!p.schemeId&&p.stage==='进行中'&&(p.line==='敌对'||p.esc)&&
    (matches(p.actor)||matches(p.who)||[actor,n?.name,n?.realName].some(a=>a&&String(p.title||'').includes(a))));
  if(clash){
    const ref='plot:'+(clash.id||clash.title)+':'+hashStr([clash.note,clash.next].join('|'));
    if(fresh(ref))return {type:'争端',id:clash.id,ref,kind:responseKind([clash.title,clash.note].join(' ')),
      context:String(clash.title||'').slice(0,60)};
  }
  // 记忆只提供一次由头。旧档没有时间的记忆可以承接一次，已结的案子本身不再生出同一桩恩怨。
  const memory=(n?.memories||[]).findLast(m=>m&&(m.turn==null||recent(m.turn))&&
    /得罪|结怨|斥责|陷害|揭穿|翻脸|背弃|争执|驳斥|受辱|扣下|为难|栽赃/.test(m.text));
  if(memory){
    const ref='grudge:'+hashStr(memory.text),kind=responseKind(memory.text);
    if(fresh(ref)&&(!previous.length||memory.turn!=null&&memory.turn>previous.at(-1).firedTurn)){
      // 私人记忆可作动机，只有主控亲历的冲突主题可以重提，不能复述整条记忆。
      const topic={allotment:'银钱账目',rumor:'往来书信',frame:'宫物',steal:'御前的事',divide:'两宫来往',medicine:'药食调养'}[kind];
      const context=topic&&/主控/.test(memory.text)?'你和她先前曾为'+topic+'起过争执。':undefined;
      return {type:'旧怨',ref,kind,context};
    }
  }
  return null;
}
// 只回顾主控本人经历过的事，不把关联推断成已经坐实的动机。
function responseHistory(sc,s=state){
  const r=sc.response,source=r.source;
  if(!source)return '';
  if(!r.identified){
    // 本人经历过的公开事件可以串起来，不能借案中私账倒推出递状人或断言谁要报复。
    if(source.stake&&['争召','掌宴','位次'].includes(source.type))return source.context||'';
    if(source.type==='插手'&&r.ally&&r.ally===source.ally){
      const c=courtCurrents(s).find(c=>c.id===source.id);
      const support=c?.trail?.find(t=>t.move==='sponsor'&&t.recipient===r.ally&&t.heard!=null);
      if(support)return '你在第'+xunNoOf(support.turn)+'旬曾当众替'+npcLifeName(r.ally,s)+'说过话。';
    }
    return '';
  }
  if(source.type==='眼线')return '你安插在此人身边的眼线曾经败露。';
  if(source.type==='伪件')return '先前你向此人出示过伪件，当时便被识破。';
  if(source.type==='旧怨'||source.stake)return source.context||'';
  if(source.type==='借势'&&source.origin){
    const past=layoutResultRows(s).find(x=>x.id===source.id);
    if(past)return '经手人还认出，递状前来找过她的正是'+npcLifeName(source.origin,s)+'。你先前曾对那位布局，想要「'+past.goal+'」。';
  }
  if(['牵连','插手','争端'].includes(source.type)&&source.context)return '你记得，'+sceneNameNow(String(source.context).replaceAll('主控','你'),s);
  if(source.type==='还击'){
    const past=layoutResultRows(s).find(x=>x.id===source.id);
    if(past){
      const timing=source.occasion?.context||'';
      const result=past.status!=='success'?'未能如愿':past.loss===0?'虽得手却未再使她受损':'得了手';
      return '你先前曾对她布局，想要「'+sceneNameNow(past.goal,s)+'」，那次'+result+'。'+timing;
    }
  }
  return '';
}
function responseLevel(s,sc,source,host=null){
  const turn=Number(s.turn)||0,c=LAYOUT_RULES.opening;
  if(turn<LAYOUT_RULES.noviceTurns)return 1;
  let level=Math.max(layoutLevel(sc.severity),layoutLevel(source?.level));
  // 新案按出手人的实力定轻重。旧案已经排定的等级照旧，实据按原级起算。
  if(Number.isFinite(host?.power)){
    const strong=host.power>=c.advantage;
    const slight=host.power<=-c.advantage||!host.escalate&&!host.harm&&
      rankScoreOf(s.protagonist?.rank)<rankScoreOf('美人')&&mlFavor(s)<LAYOUT_RULES.rivalry.minFavor;
    level=slight?1:strong||level>=2?2:1;
    if(sc.insider||strong&&host.escalate&&(host.harm>=c.heavy||sc.severity>=3))level++;
    level=Math.max(level,layoutLevel(source?.level));
  }
  if(level<3)return level;
  if(turn-(s.schemeMeta?.lastHighTurn??-99)<LAYOUT_RULES.highGap)return 2;
  if(host&&!sc.insider&&!host.escalate&&(!source||source.stake))return 2;
  return level;
}
function responseCandidate(s,who,detail){
  const id=factionNpcKey(s,who)||who,n=s.npcs?.[id],c=LAYOUT_RULES.opening;
  const skip=reason=>{if(detail)detail.reason=reason;return null};
  if(!layoutRival(s,id))return skip('身份、退场、禁足或停战');
  const f=supplyFaction(s,id),intent=npcLayoutPurpose(s,id);
  const {value,rank,gap,hostile,hate,aligned,power}=layoutStanding(s,id);
  const envy=!!(s.pregnancy?.confirmed&&s.pregnancy.envy?.some(x=>sameSchemeActor(s,id,x?.who||x)));
  const stance=recentLayoutReaction(s,id)?.reaction;
  let source=responseSource(s,id);
  const reprisal=['还击','借势'].includes(source?.type);
  const harm=reprisal?layoutGrudge(s,source.origin||id).points:0;
  if(detail)Object.assign(detail,{value,stance,gap,rank,power,aligned,envy,hostile,harm,source:source?.type});
  // 新证或反复的实损可使势均力敌的人翻脸，差距过大时仍须借势或先忍下。
  if(schemeHostReluctant(s,id)&&!(source?.level&&(value<0||hostile))&&
    !(reprisal&&harm&&power>=0))return skip('位差与威势');
  const direct=reprisal||source?.type==='伪件';
  if((aligned||value>=BOND_GATE.factionOutreach)&&value>=0&&!direct)return skip('亲厚或同盟');
  if(['避让','拉拢','借势','隐忍'].includes(stance)&&!direct&&!['把柄','眼线','插手'].includes(source?.type))
    return skip('已选择'+stance);
  const previous=(s.schemes||[]).filter(sc=>sc?.response&&sc.result!=='stood-down'&&sameSchemeActor(s,id,sc.who));
  // 同一胎喜讯全宫只能单独起一次头。另一人另有私仇或实据时，孕事仍可影响她的权衡。
  const pregnancy=envy?'pregnant:'+(s.pregnancy.confirmTurn??'old'):'';
  const freshEnvy=envy&&!(s.schemes||[]).some(sc=>sc?.response?.interest===pregnancy&&
    !sc.response.source&&sc.result!=='stood-down');
  const interest=freshEnvy?pregnancy:
    [hate?'怨':hostile?'敌':'争',intent?.purpose||'',f?.name||'',Math.floor(Math.max(0,-value)/30)].join(':');
  const spent=previous.some(sc=>sc.response.interest===interest||s.turn-sc.firedTurn<c.interestGap);
  // 旧档只知本胎的生嫉名单，不能反推她原有的好感。明记的旧怨、争端、把柄仍优先。
  const ambient=s.schemeMeta?.incidentalBonds?.[id]??(envy?-6:0);
  const independent=value<ambient||freshEnvy||hate||hostile||intent?.directed;
  if(!source&&(spent||!independent)){
    const shared=sharedLayoutInterest(s,id);
    if(!shared||previous.length&&shared.at==null&&!(s.rankProg?.rankChangedTurn>previous.at(-1).firedTurn))
      return skip(spent?'旧因已用':'无切身利害');
    source=shared;
  }
  const {bold,wary,gentle}=layoutDisposition(n);
  const caution=Math.max(0,value-14)*.5+(aligned?12:0);
  const personal=harm*LAYOUT_RULES.reaction.pressure+(bold?6:0)-(gentle?6:0)+(wary&&source?.level?5:0);
  const motive=(hate?32:0)+Math.max(0,14-value)+(envy?18:0)+(hostile?15:0)+(intent?.directed?16:intent?8:0)+
    (source?.level?40:source?24:0)+personal-caution;
  const score=motive+gap*.65+Math.max(-12,Math.min(12,rank))+(source?.type==='借势'?10:0);
  if(detail)Object.assign(detail,{source:source?.type||interest,score});
  if(score<c.minimum)return skip('动机不足以冒险');
  const stakeGoal=source?.stake?{purpose:source.kind?RESPONSE_CASES[source.kind].purpose:'favor',named:[]}:null;
  const escalate=!!(hate||hostile||harm>=c.heavy||intent?.directed||envy&&
    (n.child||n.lifeArc?.pregnancy||(s.heirs||[]).some(h=>h&&(h.mother===id||h.raisedBy===id))));
  if(detail)detail.escalate=escalate;
  return {who:layoutRelation(s,id).key,score,source,envy,interest,escalate,power,harm,
    intent:source?.ally?{purpose:'bond',named:[source.ally]}:stakeGoal||intent};
}
// trace 只供离线复核，绝不落盘或进入剧情请求。
function schemeHosts(s,trace){
  const out=[];
  for(const [id,n] of Object.entries(s.npcs||{})){
    if(!isConsortNpc(id,n))continue;
    const row=trace?{id}:null;
    if(row)trace.push(row);
    const last=schemeActorLastScene(s,id);
    const active=(s.schemes||[]).some(sc=>sc&&!sc.done&&(sameSchemeActor(s,id,sc.who)||sc.response?.source?.origin===id));
    const prior=(s.schemes||[]).some(sc=>sc?.response&&(sameSchemeActor(s,id,sc.who)||sc.response.source?.origin===id));
    if(active||(s.turn||0)-last<(prior?LAYOUT_RULES.opening.actorGap:SCHEME_ACTOR_COOLDOWN)){
      if(row)row.reason=active?'在案':'人物冷却';
      continue;
    }
    const host=responseCandidate(s,id,row);
    if(host)out.push(host);
  }
  return out.sort((a,b)=>b.score-a.score);
}
function openingRisk(host){
  const c=LAYOUT_RULES.opening;
  const incentive=host.source?.level?c.material:['还击','借势'].includes(host.source?.type)?c.retaliation:
    host.source?.stake?host.source.at!=null?c.event:c.contest:host.source?c.grievance:0;
  return Math.min(c.max,c.base+Math.round(host.score/c.scoreDivisor)+incentive+(host.envy?c.envy:0));
}
function responsePlan(s,trace){
  const c=LAYOUT_RULES.opening,seed=layoutSeed(s,'旬首',s.turn);
  if(trace)trace.candidates=[];
  const plans=schemeHosts(s,trace?.candidates).map(host=>{
    const method=chooseResponseMethod(s,host),weight=openingRisk(host);
    if(trace)Object.assign(trace.candidates.find(row=>row.id===factionNpcKey(s,host.who)),method?{method:method.id,weight}:{reason:'案由冷却或后果不适用'});
    return {host,method,weight};
  }).filter(p=>p.method);
  if(!plans.length)return;
  // 全宫一次机会。人多只小幅抬高风险，不逐人投到必有一人成功。
  const risk=Math.min(c.max,Math.max(...plans.map(p=>p.weight))+Math.min(3,plans.length-1)*c.crowd);
  const roll=layoutDraw(seed,'发难');
  if(trace)Object.assign(trace,{roll,risk});
  if(roll>=risk)return;
  let ticket=layoutDraw(seed,'人选',plans.reduce((v,p)=>v+p.weight*p.weight,0));
  return plans.find(p=>(ticket-=p.weight*p.weight)<0);
}
// 案由提供线索，目的决定后果。同一份例旧账既可被用来追银，也可能用来争宠。
const RESPONSE_PURPOSES={
  fear:{match:/立威|毁名|打压新贵|(?:折损|削弱|降低|削减).{0,8}(?:威势|体面|忌惮)/,upheld:'问帖传遍了各宫。再传差事时，管事的已敢推三阻四。'},
  favor:{match:/争宠|夺宠|截宠|失宠|(?:削减|夺走|压低).{0,8}(?:帝宠|圣眷|宠爱)/,upheld:'问帖送到了御前。自那一日起，御前待你便冷了几分。'},
  silver:{match:/追缴|罚俸|罚银|(?:克扣|扣减|罚没).{0,8}(?:银两|份银|月例|份例)/,upheld:'问帖上添了一行批复，内务府照批复来追缴份银。'},
  health:{match:/伤身|损伤.{0,8}(?:体质|身子|元气)|动.{0,4}胎气|害胎|下毒/,upheld:'连日查问耽误了调养，你的气色也差了些。'},
  bond:{match:/离间|孤立|挑拨|拆散.{0,8}(?:同盟|盟友)/,upheld:'问话的帖子传到了两宫。往来虽未断，话里已有了隔阂。'}
};
function npcLayoutPurpose(s,who){
  const id=factionNpcKey(s,who)||who,n=s.npcs?.[id],cards=s.npcGoalCards||{};
  const goal=n?.lifeArc?.goal||n?.hidden?.当前目标||cards[id]||cards[n?.realName]||cards[n?.name];
  if(typeof goal!=='string'||/不(?:愿|再|想|求|争|打算|要)|避免|无意|防备|提防|担心|害怕|以免|唯恐/.test(goal))return null;
  const matches=Object.keys(RESPONSE_PURPOSES).filter(k=>RESPONSE_PURPOSES[k].match.test(goal));
  if(matches.length!==1)return null;
  const purpose=matches[0],named=layoutNamedConsorts(s,goal,id);
  if(purpose!=='bond'&&named.length&&!/主控|你/.test(goal)&&!goal.includes(s.protagonist.name))return null;
  return {purpose,named,directed:/主控/.test(goal)||!!(s.protagonist?.name&&goal.includes(s.protagonist.name))};
}
function responseGoal(s,who,kind,intent){
  const purpose=intent?.purpose||RESPONSE_CASES[kind].purpose;
  if(purpose==='bond'){
    // 明确点名时不可改挑另一位亲近者。身份含混或指定者已退场则不立案。
    const allies=layoutAllies(s,'player',factionNpcKey(s,who)||who);
    if(intent?.named?.length>1)return null;
    const ally=intent?.named?.[0]||allies[0];
    return allies.includes(ally)?{purpose,ally}:null;
  }
  if(purpose==='favor'){
    const emperor=emperorRelKeyIn(s);
    return s.relationships?.[emperor]!=null?{purpose,emperor}:null;
  }
  return {purpose};
}
function chooseResponseMethod(s,host){
  const intent=host.intent||npcLayoutPurpose(s,host.who),purpose=intent?.purpose;
  const c=LAYOUT_RULES.opening,source=host.source;
  const available=k=>{
    const goal=responseGoal(s,host.who,k,intent);
    if(!goal||!layoutDamage(s,'player',1,goal)?.loss)return false;
    if(k==='medicine'&&!s.pregnancy?.confirmed&&source?.kind!==k&&purpose!=='health')return false;
    if(k==='seat'&&source?.kind!==k&&!(s.lastFestSerial!=null&&xunSerial(s.time)-s.lastFestSerial<=LAYOUT_RULES.rivalry.fresh))return false;
    for(const sc of s.schemes||[]){
      if(!sc||sc.result==='stood-down'||responseFamily(sc.response?.kind||sc.method)!==responseFamily(k))continue;
      if(!sc.done||s.turn-(sc.firedTurn??sc.resolvedTurn)<(k==='frame'||k==='rumor'?c.seriousGap:c.kindGap))return false;
      if(sameSchemeActor(s,host.who,sc.who)&&!source?.ref)return false;
    }
    return true;
  };
  const kinds=Object.keys(RESPONSE_CASES);
  // 有实据的案子不能为绕过冷却换个无关罪名。没有合适的切入点就不出手。
  let kind=source?.kind;
  const former=['还击','借势'].includes(source?.type)&&layoutResultRows(s).find(r=>r.id===source.id);
  // 旧怨不是新证。原来的切口刚刚用过时，只能改从本次确有的契机切入。
  if(former&&kind&&!available(kind)&&source.occasion?.kind)kind=source.occasion.kind;
  if(!kind){
    let natural=purpose||(former&&former.purpose!=='story'&&former.purpose)||'fear';
    if(host.envy&&!purpose&&!former){
      const id=factionNpcKey(s,host.who)||host.who,n=s.npcs[id],emperor=emperorRelKeyIn(s);
      const ownHeir=(s.heirs||[]).some(h=>h&&(h.mother===id||h.raisedBy===id));
      const favor=layoutRelation(s,emperor).value;
      // 同为喜信所动，争圣眷、保住子女地位与借药方牵制调养各有来由。
      const compete=favor>0&&(Math.abs(n.favor-favor)<=c.closeFavor||/好胜|骄矜/.test(String(n.profile?.traits)));
      natural=compete?'favor':ownHeir||n.lifeArc?.pregnancy?'fear':'health';
    }
    const pool=kinds.filter(k=>!RESPONSE_CASES[k].family&&RESPONSE_CASES[k].purpose===natural&&available(k));
    if(!pool.length)return null;
    kind=pool[Math.floor(layoutDraw(layoutSeed(s,host.who,s.turn),'案由',pool.length))];
  }
  const d=RESPONSE_CASES[kind];
  return d&&available(kind)?{id:kind,name:d.title,target:d.target,clues:[]}:null;
}
function openResponse(sc,host=null){
  const s=state,turn=Number(s.turn)||0,now=xunSerial(s.time);
  if(!ordinaryScheme(sc)||sc.done||sc.response||pendingResponse(s)||courtCrisisActive(s))return;
  sc.who=factionNpcKey(s,sc.who)||sc.who;
  const method=sc.method==='accounts'?'allotment':sc.method;
  const kind=Object.hasOwn(RESPONSE_CASES,method)?method:
    Object.keys(RESPONSE_CASES).find(k=>RESPONSE_CASES[k].target===sc.target)||'rumor';
  const d=RESPONSE_CASES[kind],origin=host?.source||responseSource(s,sc.who);
  const goal=responseGoal(s,sc.who,kind,host?.intent||npcLayoutPurpose(s,sc.who));
  if(!goal){standDownScheme(sc);return}
  // 兼容已排队的旧案。案由不符的把柄既不消耗，也不算强度。
  let source=origin;
  if(origin?.kind&&origin.kind!==kind)
    source=host&&origin.type==='还击'&&origin.occasion?.kind===kind?{...origin,kind}:null;
  const level=responseLevel(s,sc,source,host);
  if(level===3)schemeMetaOf().lastHighTurn=turn;
  const r=sc.response={kind,source,interest:host?.interest,...goal,aid:[],evidence:[],checked:[],prepared:!!sc.exposed};
  // 能直接挡险时留着耳报铃。读档只恢复已记下的示警，不再消耗。
  if(!r.prepared&&!responseProtected(s,sc)&&guardSpend('耳报铃',s))r.prepared=r.bellUsed=true;
  sc.stage='发难';sc.severity=level;sc.firedTurn=turn;sc.fireAt=now;sc.clueShown=true;sc.target=d.target;
  sc.id||='sc-'+now+'-'+s.schemes.indexOf(sc);
  // 开案只固定种子，才华、名望与查证等到旬末再代入。改名也不会改点数。
  r.seed=layoutSeed(s,sc.id,turn);
  if(['伪件','还击','借势'].includes(source?.type)){
    const prior=layoutResultRows(s).find(x=>x.id===source.id);
    if(prior){
      // 连续几笔实损只算一场回应。无关人物和她手里另有的证物不在这里核销。
      const debts=layoutGrudge(s,source.origin||sc.who).rows;
      for(const row of debts)if(row.turn<=prior.turn)row.usedAgainstPlayer=true;
      prior.usedAgainstPlayer=true;
    }
  }
  if(source?.type==='眼线')s.npcs[sc.who].spy.usedAgainstPlayer=true;
  if(source?.type==='把柄')s.secrets.find(x=>x.id===source.id).used=true;
  npcLifeIssue('本宫','暗流/待应对','有人指你「'+d.title+'」。本旬结束前，去宫务查证，拜访时可求助。');
  return r;
}
function responseAidRows(sc,s=state){
  const seen=new Set();
  return (sc.response.aid||[]).filter(a=>{
    const key=factionNpcKey(s,a?.id)||a?.id;
    if(!key||seen.has(key))return false;
    seen.add(key);return true;
  });
}
function responseOdds(sc,s=state){
  const r=sc.response,c=LAYOUT_RULES;
  const proof=leverageEvidenceRows(r).length*c.proof;
  const aid=Math.min(c.aidLimit,responseAidRows(sc,s).reduce((v,a)=>v+(c.aid.includes(a.points)?a.points:0),0));
  const guard=r.prepared?c.guard:0;
  const quality=layoutQuality({level:sc.severity,quality:r.source?.quality});
  const contest=layoutContest(s,{defender:'player',quality,evidence:r.source?.proofs,
    hasLeverage:!!r.source?.level,actions:proof+aid+guard});
  return {...contest,guard,proof,aid};
}
function responseAidOffer(s,sc,who){
  const id=factionNpcKey(s,who),n=s.npcs?.[id],r=sc.response;
  if(!n||npcStoryExit(s,id)||n.servant?.status==='已遣出'||responseAidRows(sc,s).some(a=>sameSchemeActor(s,a.id,id)))return null;
  const f=supplyFaction(s,id),actorFaction=supplyFaction(s,sc.who);
  const aligned=f&&(f===protagonistFactionOf(s)||f.attitude==='盟友');
  const involved=[sc.who,sc.insider,r.source?.origin].some(key=>key&&sameSchemeActor(s,key,id));
  const duty=n.servant&&RESPONSE_CASES[r.kind].jobs.some(j=>servantHasJob(n.servant,j));
  const relevant=duty||id===r.ally||(r.kind==='medicine'||r.purpose==='health')&&/太医|医官|院判/.test(n.rank)||
    (r.kind==='steal'||r.purpose==='favor')&&id===emperorRelKeyIn(s)||
    (r.kind==='allotment'||r.purpose==='silver')&&/内务府|掌事/.test(n.rank);
  const bond=n.servant?servantAffinity(id,s):layoutRelation(s,id).value;
  const rules=LAYOUT_RULES.assistance,[low,medium,high]=rules.thresholds;
  const stance=aligned?rules.aligned:f&&actorFaction===f?rules.opposition:
    f?.attitude==='敌对'||n.stance==='敌对'?rules.hostile:f?.attitude==='压制'?rules.pressure:0;
  const intent=recentLayoutReaction(s,id)?.reaction;
  const attitude=intent==='拉拢'?LAYOUT_RULES.reaction.seekAid:intent?LAYOUT_RULES.reaction.avoidAid:0;
  const support=courtCurrents(s).flatMap(c=>c.trail||[]).findLast(t=>t.move==='sponsor'&&t.heard!=null&&
    s.turn>=t.turn&&s.turn-t.turn<=LAYOUT_RULES.rivalry.fresh&&(t.recipient===id||t.opposed===id));
  const returnFavor=support?(support.recipient===id?1:-1)*LAYOUT_RULES.rivalry.aid:0;
  const score=bond+stance+attitude+returnFavor+(relevant?rules.relevant:0);
  const tier=involved||bond<0||score<low?-1:score>=high||relevant&&score>=medium?2:score>=medium?1:0;
  const points=LAYOUT_RULES.aid[tier]||0;
  const role=!points?'婉拒':relevant?'据实作证':tier===2?'出面作保':tier===1?'代递申辩':'帮忙递话';
  const self=n.servant?(n.servant.role==='maid'?'奴婢':'奴才'):isEmperorInSave(s,id)?'朕':'我';
  const speech=!points?'这事'+self+'不便插手，还请见谅。':relevant?self+'愿把经手的事据实说明。':
    tier===2?'这件事，'+self+'愿意出面作保。':tier===1?'这份申辩，'+self+'来替你递上去。':self+'替你递句话。';
  return {id,name:npcLifeName(id,s),points,role,speech};
}
function askResponseAid(s,sc,who){
  if(!sc||sc!==pendingResponse(s)||sc.firedTurn!==s.turn||!responseDamage(s,sc))return null;
  const before=responseOdds(sc,s);
  if(before.aid>=LAYOUT_RULES.aidLimit)return null;
  const a=responseAidOffer(s,sc,who);
  if(!a)return null;
  sc.response.aid.push(a);
  a.delta=responseOdds(sc,s).counter-before.counter;
  return a;
}
function layoutSearchChance(s,first){
  return first?100:leverageEvidenceChance(wisdomOf(s));
}
function collectLayoutEvidence(s,item,index){
  if(!item||!Number.isInteger(index)||item!==pendingResponse(s)||item.firedTurn!==s.turn||!responseDamage(s,item))return null;
  const r=item.response,c=LAYOUT_RULES,leads=RESPONSE_CASES[r.kind].leads;
  const lead=leads[index],rows=leverageEvidenceRows(r);
  if(!lead||r.checked?.includes(index)||rows.some(e=>e.title===lead[1])||rows.length>=c.proofLimit||
    (r.evidenceAttempts||0)>=c.proofLimit||!(s.energy>=c.searchCost))return null;
  const odds=()=>responseOdds(item,s).counter;
  const before=odds(),chance=layoutSearchChance(s,index===0);
  const found=(r.seed?.startsWith('v2:')?layoutPercent(r.seed,'查证'+index):
    hashStr('查证:'+JSON.stringify([s.protagonist?.name,s.world?.emperor?.name,item.id,index]))%100)<chance;
  s.energy-=c.searchCost;
  (r.checked??=[]).push(index);
  r.evidenceAttempts=(r.evidenceAttempts||0)+1;
  if(found){
    const title=lead[1];
    const link=index===2&&r.source?.type==='借势'&&r.source.origin?'，另认出递状之前曾来递话的'+npcLifeName(r.source.origin,s):'';
    r.evidence=[...rows,{id:'check-'+index,title,text:lead[2]+link}];
    if(index===2)r.identified=true;
  }
  const delta=odds()-before;
  r.evidenceReport=found?'查得「'+lead[1]+'」 · 成算 '+(delta?'+'+delta+' 个百分点':'已达上限'):'这条线索未能核实，成算未变。';
  return {found,delta};
}
function responseDamage(s,sc){
  if(!s.npcs?.[sc.who]||npcStoryExit(s,sc.who))return null;
  return layoutDamage(s,'player',sc.severity,sc.response);
}
function responseProtected(s,sc){
  const {purpose,kind}=sc.response;
  if(purpose==='health'&&poisonGuard(s))return poisonGuard(s);
  if(kind==='frame'&&guardOn('藏锋匣',s))return '藏锋匣';
  return sc.severity<=2&&['fear','silver'].includes(purpose)&&guardOn('免罪金牌（小）',s)?'免罪金牌（小）':'';
}
function responseAccuser(sc,s=state){
  return sc.response.identified?npcLifeName(sc.who,s):'未明';
}
// 只把主控已知的材料交给写手。原始案卷、人物私账、随机种子、行动参数都不进请求。
// 回执先带可直接阅读的故事落盘。临时材料随本次生成释放，读档不重发请求。
const layoutDrafts=new WeakMap();
const LAYOUT_ROUTES={
  favor:{venue:'御前',way:'趁御前问话递上此事，争的是圣心',
    challenge:'一桩传闻，凭什么就能累及御前的信任',
    press:'你不再置辩，只请御前听她把来龙去脉说完。她答得越急，前后的话越难对上。',
    parry:'她把传闻和亲历一一分开来讲，你却没能指出哪一处必是她有心为之。',
    success:'御前再说到她，语气里少了从前那点亲近',failure:'御前听罢，只道待她一如往常'},
  silver:{venue:'内务府',way:'把由头递给内务府，要求从份银里抵还',
    challenge:'要从私银里扣，先得说清这笔账为何该我来担',
    press:'你顺着她的解释往回推，推到她自己应承的那一节，算盘珠子才又响起来。',
    parry:'她要你逐项指明钱该从哪里出。问到归谁担这一步，算盘珠子便停住了。',
    success:'内务府拨了算盘，从她的份银中实扣了一笔',failure:'内务府没肯动她名下的份银'},
  fear:{venue:'宫中',way:'借宫中议事当面质问，让平日听命的人也听见',
    challenge:'就凭这几句话，底下人便能不听我的吩咐么',
    press:'你只把她方才避开的那一句再问了一遍。众目睽睽，她一时竟没接上。',
    parry:'她便当众等你指明过失。你重述了一遍旧事，底下的人还在等她发话。',
    success:'她再吩咐差事，阶下应声的已迟了一拍',failure:'她只唤了一声，阶下还是齐齐应了'},
  health:{venue:'太医院',way:'借查问牵住她的工夫，使调养不得安生',
    challenge:'若非要紧的疑处，何须一遍遍叫人来问',
    press:'她越想早些回去，越把几处细节说混。等问清楚，窗上的日影已经偏了。',
    parry:'她拣要紧的几句当场说清。你还想细问，余下的疑处却与她无干。',
    success:'这一阵奔走误了调养，她扶着门框歇了好一会儿',failure:'问话没能拖住她，日常调养分毫未误'},
  bond:{venue:'两宫',way:'将话递到两宫之间，让盟友亲听其中疑处',
    challenge:'旧日相待的心意，怎能凭这一面之词抹去',
    press:'你不接这句话，只把前后两种说法摆在一处。对面本要接话，却在开口前看了她一眼。',
    parry:'两边把原话一对，歧义便消了。你原想留给两人的那点猜疑，反倒显出刻意。',
    success:'两宫仍照礼走动，回话却比往日客气疏远',failure:'两宫往来如常，话里仍是往日的亲热'},
  story:{venue:'殿中',way:'屏退闲人，以这件事换一句准话',
    challenge:'凭什么要我照你的意思办',
    press:'你没催她，只把其中那处说不通的地方挑出来。她沉吟片刻，先问要怎么办。',
    parry:'她愿意听你说完，却把旧事与所求分得清楚。你没能叫她两下权衡。',
    success:'她把你所求的事照办了',failure:'她没肯应下，这一趟未能如愿'}
};
// 争宠要说明她为何在御前失信。这里只用把柄本身指明的争点，不拿别案的证物填空。
function layoutHearing(purpose,fact){
  const route=LAYOUT_ROUTES[purpose];
  if(purpose!=='favor'||!fact)return route;
  const kind=responseKind(fact);
  if(kind==='music'&&/合谱|合奏|冒领|独揽/.test(fact))return {...route,challenge:'曲子经了几个人的手，哪一句算谁的，你也分得清么',
    press:'你顺着她的话问：「既有几个人的功劳，怎么到了御前，便只听见一个名字？」她张口要答，先朝御座看了一眼。',
    parry:'她从头讲到曲末，每一处都说得分明。你想再问那份功劳该归谁，御前已经叫停了。'};
  if(kind==='steal'&&/口信|传话|通传|传令/.test(fact)&&/扣|截|迟|耽搁|压下/.test(fact))return {...route,challenge:'一句话经了几道手，你怎知是在哪一处耽搁的',
    press:'你请她从接到口信的那一刻讲起。她说了两遍，先后次序竟换了一回。御前许久没有动静。',
    parry:'她把接话、回话的先后一一讲清。传话慢了一步，终究不能坐实是她有意耽搁。'};
  return route;
}
function layoutPerson(s,id){
  const n=s.npcs?.[id]||{},v=n.servant?servantAffinity(id,s):layoutRelation(s,id).value;
  return {称呼:npcLifeName(id,s),身份:(n.rank&&courtLabel(n.rank,id,s))||n.servant?.job||'宫中人',当值:n.servant?.job||undefined,
    所属:n.known&&n.faction||undefined,与你:v<=-20?'交恶':v<0?'不睦':v>=40?'亲厚':v>0?'有往来':'平常',
    性情:n.known&&Array.isArray(n.profile?.traits)?n.profile.traits.slice(0,2):undefined};
}
function layoutKnownPast(s,id){
  if(!id)return [];
  // 只摘与当事人有关的已阅公报、本人经手的布局和查明来人的旧案。
  const news=[...(s.npcLife?.fixedResults||[]),...courtCurrents(s).flatMap(c=>c.trail||[])]
    .filter(t=>t?.heard!=null&&typeof t.notice==='string'&&t.notice&&
      (t.about?.includes(id)||t.notice.includes(npcLifeName(id,s))))
    .map(t=>({turn:t.turn,line:t.notice}));
  const prior=layoutResultRows(s).filter(r=>sameSchemeActor(s,id,r.judge||r.target))
    .map(r=>({turn:r.turn,line:[r.leverage,r.summary].filter(Boolean).join(' ')}));
  const heard=(s.schemes||[]).filter(sc=>sc?.receipt&&sc.response?.identified&&sameSchemeActor(s,id,sc.who))
    .map(sc=>({turn:sc.receipt.turn,line:sc.receipt.summary}));
  return [...news,...prior,...heard].filter(p=>s.turn-p.turn<=LAYOUT_RULES.historyTurns)
    .sort((a,b)=>b.turn-a.turn).slice(0,2).map(p=>String(p.line).slice(0,180));
}
// 沿用同一判定点，只有拿掉整类行动就会落败，才把它写作扭转胜负的关键。
function layoutDecisiveActions(receipt,withoutProof,withoutAid){
  if(receipt.status!=='success'||!(receipt.roll<receipt.chance))return;
  const keys=[];
  if(Number.isFinite(withoutProof)&&receipt.roll>=withoutProof)keys.push('证据');
  if(Number.isFinite(withoutAid)&&receipt.roll>=withoutAid)keys.push('援助');
  return keys.length?keys:undefined;
}
// 只采用确实查到的事实。旧档只留题名或核得的内容不同，就仍从指控本身说起。
function responseFinding(d,evidence,won){
  const [,title,text]=d.leads[d.dispute.lead];
  const verified=evidence.some(e=>e.题名===title&&e.核得===text);
  const issue=verified?d.dispute:d;
  return won?issue.defense:issue.weakness;
}
function prepareLayoutStory(s,receipt,item,{guard,atFloor,withoutProof,withoutAid}={}){
  const r=item.response,reverse=!!r,d=reverse&&RESPONSE_CASES[r.kind];
  const route=layoutHearing(receipt.purpose,receipt.leverage),id=reverse?r.identified?item.who:null:receipt.target;
  const aid=reverse?responseAidRows(item,s).filter(a=>LAYOUT_RULES.aid.includes(a.points)):[];
  const evidence=leverageEvidenceRows(r||item).map(e=>({题名:e.title,核得:sceneNameNow(e.text,s)}));
  const won=receipt.status==='success',exposed=receipt.status==='exposed';
  const ally=receipt.ally?layoutPerson(s,receipt.ally):undefined;
  const previous=reverse?responseHistory(item,s):'';
  const contact=id&&r?.source?.type==='借势'&&s.npcs?.[r.source.origin]?r.source.origin:null;
  const prior=id&&['还击','借势'].includes(r?.source?.type)&&layoutResultRows(s).find(x=>
    x.id===r.source.id&&sameSchemeActor(s,contact||id,x.judge||x.target));
  const protectedLoss=reverse&&!won&&guard;
  const succeeded=reverse?!won:won;
  const spared=succeeded&&atFloor;
  const reason=reverse?responseFinding(d,evidence,won):exposed?'伪造破绽被本人指出':
    item.spyLeverage?.forgery&&won?'伪件在交锋中没被识破，旁证至多能印证背景':
    won?evidence.length?'凭据与把柄相互印证，辩解没能拆开两者':'抓住把柄中难以自圆其说的一处，迫使对方正面回应':
      evidence.length?'虽有凭据，能证明的事实还不足以达成所求':'对方紧扣指控与所求之间的缺口，单凭把柄未能压过她的辩解';
  const ruling=protectedLoss?guard+'挡下了这回的处置。':spared?'问帖上虽记了过失，终究没有再行追罚。':
    !reverse?route[won?'success':'failure']+'。':
    won?d.purpose===r.purpose?d.cleared:'这一问终究没有落在你身上，指控撤了。':
      d.purpose===r.purpose?d.upheld:RESPONSE_PURPOSES[r.purpose].upheld;
  const facts={方向:reverse?'你应对发难':'你主动布局',轻重:['','一级','二级','三级'][receipt.level],你:{身份:courtLabel(s.protagonist?.rank,'',s),有孕:s.pregnancy?.confirmed||undefined},
    对手:id?layoutPerson(s,id):'未明',牵涉盟友:ally,
    递话者:contact?layoutPerson(s,contact):undefined,
    案由:reverse?d.title:undefined,指控:reverse?d.claim:undefined,把柄:sceneNameNow(receipt.leverage,s),
    材料性质:item.spyLeverage?.forgery?(exposed?'伪件已被识破':'伪件未被识破，不可写成真事'):undefined,
    证据:evidence,援助:aid.map(a=>({...layoutPerson(s,a.id),所为:a.role})),
    旧事:layoutKnownPast(s,id),关联:previous||undefined,
    前案:prior?{当时称呼:prior.name,把柄:sceneNameNow(prior.leverage,s),所求:sceneNameNow(prior.goal,s),结果:prior.title,
      伪造已被识破:prior.status==='exposed'||undefined,先前回音:prior.echo?.text,契机:r.source.occasion?.context}:undefined,
    场所:reverse&&d.purpose===r.purpose&&d.venue||route.venue,
    途径:reverse?'由递状人的指控引发查问，'+(d.purpose===r.purpose?'所争的是'+LAYOUT_GOALS[r.purpose]:route.way):route.way,
    争点:reverse?d.question:route.challenge,所求:reverse?LAYOUT_GOALS[r.purpose]:receipt.goal,
    裁定:receipt.title,转折依据:reason,胜负所系:layoutDecisiveActions(receipt,withoutProof,withoutAid),
    落点:ruling,挡险:protectedLoss||undefined,已到下限:spared||undefined};
  // 切断所有回指，核对正文时也只准使用明面上的称呼。
  const mark={status:receipt.status,target:reverse?'主控':receipt.name,purpose:receipt.purpose,
    effect:receipt.effect,facts};
  layoutDrafts.set(receipt,mark);
  receipt.story=localLayoutStory(mark,d);
}
function localLayoutAid(aid,proof,decisive){
  // 合写同一份差事，仍逐一留名。不能把递话写成亲见，也不能把婉拒者补进来。
  const groups=new Map();
  for(const a of aid){
    if(!groups.has(a.所为))groups.set(a.所为,[]);
    groups.get(a.所为).push(a.称呼);
  }
  return Array.from(groups,([role,names])=>{
    const several=names.length>1;
    const action={据实作证:(several?'各自':'')+'把经手的那一段据实说了',
      出面作保:(several?'一同':'当面')+'为你作保',
      代递申辩:(several?'先后':'')+'替你递上申辩'+(proof?'，请将「'+proof.题名+'」与状上的话一处看':''),
      帮忙递话:(several?'都':'')+'替你把话带到'}[role];
    const line=names.join('、')+(action||role)+'。';
    if(!decisive||groups.size>1)return line;
    return line+({据实作证:'问话的人原还咬着「一面之词」不放，这回却接不上了。',
      出面作保:'有人肯把自己的名声也押上，再问时，口气就变了。',
      代递申辩:'那张问帖原要收走，这才又摊开，逐句同你的申辩核对。',
      帮忙递话:'差点只听了一边的话就定了案。你这番分说总算赶上了。'}[role]||'');
  }).join('')+(decisive&&groups.size>1?'若只凭你的话，这一问就要作结。几处回话一到，问帖又摊开了。':'');
}
function localLayoutStory(mark,d){
  const f=mark.facts,won=mark.status==='success',opponent=f.对手.称呼,ally=f.牵涉盟友?.称呼;
  const trim=t=>String(t).replace(/[。！？\s]+$/,'');
  const proofMatters=f.胜负所系?.includes('证据'),aidMatters=f.胜负所系?.includes('援助');
  const proof=f.证据.map((e,i)=>{
    const finding=trim(e.核得).replace(/^「[^」]+」：/,'');
    const title='「'+e.题名+'」';
    if(!finding||finding.length>70)return '你引了'+title+'供人对照';
    return (i===0?(proofMatters?'两边各执一词。你这才举出':'你举出'):i===1?'再看':'至于')+title+'，'+finding;
  }).join('。');
  if(f.指控){
    // 当事人未明时不替她发言。与旧案的联系只写主控亲历过的那一步。
    const earlier=trim(f.前案?.把柄||'');
    // 公开的契机已在同屏案摘中。正文只补两次问话怎样对调，不再照抄案摘。
    const priorName=f.递话者?.称呼||'她';
    const echo=!earlier?'':f.前案.伪造已被识破?'上回你拿去质问'+priorName+'的伪件已被识破。这回轮到你答话了。':
      '上回是你拿「'+(earlier.length>70?earlier.slice(0,68)+'……':earlier)+'」这桩事追问'+priorName+'。今日轮到你答话。';
    const charge=opponent?opponent+'递状到'+f.场所+'，指你「'+f.案由+'」。':
      '告你「'+f.案由+'」的问帖递到了'+f.场所+'，递状人却还没查明。';
    const start=d.scene+charge+(ally?'这话也传到了'+ally+'耳中。':'')+echo;
    const hearing='「'+f.争点+'？」'+d.answer+(proof?proof+'。':'')+localLayoutAid(f.援助,f.证据[0],aidMatters);
    const turn=won?f.转折依据:'可是，'+f.转折依据;
    return [start,hearing,turn+(/[。！？]$/.test(turn)?'':'。')+f.落点].join('\n');
  }
  const subject=trim(f.把柄);
  const opening={
    favor:'御前话头刚转到'+opponent+'身上，你便提起一件事。',
    silver:'内务府还等着拨发份银。你请他们先缓一缓，说要问'+opponent+'一桩事。',
    bond:'趁着两宫走动，你当着'+ally+'的面提起'+opponent+'。你要让她亲耳听清楚。',
    health:'太医院问话的工夫越久，'+opponent+'调养的工夫就越少。你拣在这时候开了口。',
    fear:'众人都在等'+opponent+'发话。你偏在这时候站了出来。',
    story:'人都退了，你才向'+opponent+'提起那桩事。'
  }[mark.purpose];
  const stake=mark.purpose==='story'?'你趁势开口，所求的是「'+trim(f.所求).replace(/^请她办事：/,'')+'」。':
    mark.purpose==='silver'?'你请内务府从她的份银里抵还。':'';
  const detail=(f.材料性质?'你递上的伪件写的是':'')+(subject.length<=200?subject:subject.slice(0,198)+'……')+'。';
  const route=layoutHearing(mark.purpose,f.把柄);
  const manner=layoutDisposition({profile:{traits:f.对手.性情}});
  const challenge=manner.bold?'不等你说完便反问':manner.wary?'听罢，拣了最要紧的一句问你':
    manner.gentle?'静了一会儿，轻声问':f.对手.与你==='亲厚'?'望了你许久，终于开口':'反问';
  const objections=opponent+challenge+'：「'+f.争点+'？」';
  const answer=proof?proof+'。'+(won?'':'凭据对得上，分量却还不够。'):won?'':'你手里没有旁证可再追问。';
  const turn=mark.status==='exposed'?opponent+'听到一半便打断了你。'+(proof?proof+'。':'')+
    '她拣出伪件上的破绽，再问来历，你已接不上话。':objections+answer+(won?route.press:route.parry);
  return [opening+detail+stake,turn,f.落点].join('\n');
}

function resolveResponse(sc){
  if(!sc||pendingResponse()!==sc||sc.firedTurn>state.turn)return null;
  const r=sc.response,d=RESPONSE_CASES[r.kind],odds=responseOdds(sc);
  const {roll,won}=layoutRoll(state,sc.id,sc.firedTurn,odds.chance,r.seed);
  const damage=responseDamage(state,sc),guard=damage?.loss&&responseProtected(state,sc);
  const withdrawn=!damage;
  const status=withdrawn?'withdrawn':won?'failure':'success';
  const effects=withdrawn?['未受损失']:settleLayoutEffects(state,{attacker:sc.who,level:sc.severity,won,
    target:'player',known:r.identified,goal:r,protectedBy:guard});
  if(!withdrawn&&won&&guard&&guardSpend(guard))effects.push(guard+'挡下损失，已耗用');
  if(r.bellUsed)effects.push('耳报铃已示警');
  const accuser=responseAccuser(sc),title=withdrawn?'指控撤回':won?'反制未成':'反制成功';
  const evidence=leverageEvidenceRows(r).map(e=>e.title);
  const aid=responseAidRows(sc).map(a=>a.name+' · '+a.role);
  const summary='「'+d.title+'」'+title+'，幕后人'+(r.identified?'为':'')+accuser+'。'+responseHistory(sc);
  const receipt={id:sc.id,title,turn:state.turn,level:sc.severity,status,roll:99-roll,chance:odds.counter,
    claim:d.claim,goal:d.title,purpose:r.purpose,ally:r.ally||null,accuser,evidence,aid,effect:effects.join(' · '),summary};
  if(withdrawn)receipt.story='递来的状子已经撤回，这件事不再追究。';
  else {
    // 用截顶前的各项贡献。直接从最高成算减去援助，会错把溢出的部分也算成必需。
    const base=odds.baseCounter+odds.guard;
    prepareLayoutStory(state,receipt,sc,{guard,atFloor:!damage.loss,
      withoutProof:base+odds.aid,withoutAid:base+odds.proof});
  }
  sc.done=true;sc.stage='已了';sc.resolvedTurn=state.turn;sc.result=withdrawn?'stood-down':won?'lose':'win';
  // 回执从主控视角记点数和成算，仍然只用原来那一次判定。
  sc.receipt=receipt;
  const p=state.plots?.find(x=>x.id===sc.id||x.schemeId===sc.id);
  if(p){p.stage=withdrawn?'已作废':'已兑现';p.title='暗流 · '+d.title;p.note=summary;p.latest=null;p.dueText=''}
  if(state.npcLife?.news)state.npcLife.news=state.npcLife.news.filter(x=>x.kind!=='暗流/待应对');
  for(const f of state.factions||[])recalcFactionAttitude(f);
  return sc.receipt;
}
function layoutReceipt(s,id){
  return id&&(layoutResultRows(s).find(r=>r.id===id)||s.schemes?.find(sc=>sc.id===id)?.receipt);
}
function layoutWitnessBrief(s,who,recall=null){
  const id=factionNpcKey(s,who);
  if(!id)return '';
  const rows=[];
  for(const sc of s.schemes||[]){
    if(!sc?.response)continue;
    const r=sc.response,a=responseAidRows(sc,s).find(a=>a.id===id);
    const attack=sc.who===id&&r.identified;
    if(!a&&!attack||!RESPONSE_CASES[r.kind])continue;
    const recent=attack&&sc.receipt&&s.turn-sc.receipt.turn<=1;
    if(recall&&sc.receipt&&!recent&&!recall.mentions([RESPONSE_CASES[r.kind].title]))continue;
    rows.push('「'+RESPONSE_CASES[r.kind].title+'」是指控。'+(a?'此人被主控当面求助，已'+a.role+'。':'')+
      (attack?'主控已核实是此人递状。':'')+(sc.receipt&&attack?'此案已结，'+sc.receipt.title+'。'+
        (sc.result==='lose'?'她所求的是「'+LAYOUT_GOALS[r.purpose]+'」。':'')+'只写此刻的态度，不重演案情。':''));
  }
  for(const r of layoutResultRows(s))if((r.judge||r.target)===id&&(!recall||s.turn-r.turn<=1||recall.mentions([r.goal,r.leverage])))rows.push((r.leverage?'当时所指为「'+String(r.leverage).slice(0,128).replace(/[。！？\s]+$/,'')+'」。':'')+r.summary);
  const prior=recentLayoutReaction(s,id);
  if(prior){
    const attitude={拉拢:'想借眼下的事修好，可以主动留个话头，试探对方是否肯往来',避让:'忌惮前事，少交底，能推开的请求便客气推开',
      隐忍:'把不满按下，言行仍有分寸。未发生的事不预告，不说在等什么',
      借势:'只肯说有人替她过问，不说是谁，没听到的话不替旁人转述',
      还击:'对此事仍有芥蒂，先摸清来意，未有新事不能再发难'};
    if(prior.echo?.text&&!prior.echo.silent&&s.turn-prior.echo.turn<=2)rows.push('她已经做过：'+sceneNameNow(prior.echo.text,s));
    if(attitude[prior.reaction])rows.push('上回「'+prior.goal+'」之后，她'+attitude[prior.reaction]+'。只借言行表现，不直述打算，也不凭空许诺。');
  }
  return rows.length?'\n【此人亲历】'+rows.slice(-3).join(' ')+'只承接上述事实，不补幕后、其他证人或处罚，不重判或另改数值。':'';
}

/* 重案单独落账：案由、取证窗口和处罚由前端负责。模型只承接玩家见过的事。 */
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
function tickPlayerIllness(s=state,exhausted=false,roll=Math.random){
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
const SERVANT_MOVEMENT_COST=5,SERVANT_MOVEMENT_LOSS=3;
function archivedCourtStatus(who,s=state){
  if(!who)return '';
  return npcStoryExit(s,who)||(!s?.npcs?.[who]?storyExitAliases(s).get(who)||'':'');
}
function archivedCourtName(who,s=state){
  if(!who)return '';
  const name=s?.npcs?.[who]?.name||who;
  return archivedCourtStatus(who,s)==='已故'&&!name.endsWith('（已故）')?name+'（已故）':name;
}
function servantBribeEligible(id,s=state,bonus=stewardLoyaltyBonus(s)){
  const sv=servantOf(id,s);
  return !!sv&&sv.status!=='已遣出'&&!npcStoryExit(s,id)&&
    servantAffinity(id,s)<SERVANT_BOND.disaffected&&servantEffectiveLoyalty(id,s,bonus)<SERVANT_BOND.disaffected;
}
function servantMoleStopReason(id,s=state,bonus=stewardLoyaltyBonus(s)){
  const m=servantOf(id,s)?.mole;
  if(!m?.who)return '';
  return m.endedReason||(archivedCourtStatus(m.who,s)?'旧主已退场':!servantBribeEligible(id,s,bonus)?'不再离心':'');
}
function servantMoleActive(id,s=state,bonus=stewardLoyaltyBonus(s)){
  const m=servantOf(id,s)?.mole;
  return !!m?.who&&!m.known&&!m.exposed&&!servantMoleStopReason(id,s,bonus);
}
function servantMovementText(row,s=state,fallbackOwner=''){
  const text=row.text||'',owner=row.owner||fallbackOwner,name=archivedCourtName(owner,s);
  if(row.kind!=='收买'||!name.endsWith('（已故）')||text.includes(name))return text;
  const source=[s?.npcs?.[owner]?.name,owner].find(x=>x&&text.includes(x));
  return source?text.replace(source,name):text;
}
function servantMovementNote(row,kind,text,s=state){
  if(s!==state||!row?.id)return;
  const meta=s.servantMeta??={},rows=meta.movements??=[];
  const turn=Number(s.turn)||0;
  if(!rows.some(x=>x.id===row.id&&x.kind===kind&&x.turn===turn&&x.text===text))
    rows.push({id:row.id,kind,text,turn,date:fmtTime(),...(row.owner?{owner:row.owner}:{})});
}
function servantMovementRows(id,s=state){
  const rows=(s?.servantMeta?.movements||[]).filter(x=>x.id===id);
  const mole=servantOf(id,s)?.mole;
  if(mole&&!rows.some(x=>x.kind==='收买'))return [
    {kind:'收买',text:'旧档已有记录：'+archivedCourtName(mole.who,s)+'收买了此人。',turn:mole.since,owner:mole.who},...rows
  ];
  return rows;
}
function courtInsiderFor(actor,s=state,id=null){
  if(s!==state||!actor)return null;
  const faction=supplyFaction(s,actor);
  return servantRows(s).find(({id:key,sv})=>{
    const who=sv.mole?.who;
    return (!id||key===id)&&servantMoleActive(key,s)&&Number(s.turn)>Number(sv.mole.since??-1)&&
      (sameNpcName(who,actor)||!!(faction&&supplyFaction(s,who)===faction));
  })||null;
}
function courtCrisisChecks(c){
  const steps=COURT_CRISIS_TYPES[c.kind].checks;
  if(c.insiderMove==='stolen')return [
    ['寻回证物',8,'值夜人说有人拿走了原信，但誊下的副本仍在。太医与中宫存档相验，副本可作证。'],steps[1]
  ];
  if(c.insiderMove==='planted')return [
    steps[0],['问经手人',8,'经手人当面改口：那件新证物不是从你这里领出的，送来的人却硬要她记在你的名下。']
  ];
  return steps;
}
function courtCrisisInsiderMove(c,s){
  if(!c.insider||c.insiderMove)return;
  const mole=courtInsiderFor(c.actor,s,c.insider);
  if(!mole)return;
  const guard=c.kind==='charge'?['耳报铃','藏锋匣'].find(x=>guardOn(x,s)):guardOn('耳报铃',s)?'耳报铃':'';
  if(guard&&guardSpend(guard,s)){
    c.insiderMove='blocked';
    if(guard==='耳报铃'){mole.sv.mole.known=true;mole.sv.mole.exposed=true;}
    const text=guard==='耳报铃'?(mole.n.name||mole.id)+'被值夜的人认了出来。耳报铃已耗去一件，内应没得手。':
      '藏锋匣护住了原证，送来的可疑物件也没混进卷宗。藏锋匣已耗去一件。';
    c.insiderNotice=text;
    servantMovementNote(mole,'未得手',text,s);
    npcLifeIssue('本宫','暗流/重案内应',text);
    return;
  }
  if(c.kind==='harm'){
    c.insiderMove='harm'; // 改走实质气血结算；真正发作或拦下后才写结果。
    return;
  }
  if(c.evidence.includes(0)){
    c.evidence=c.evidence.filter(i=>i!==0);
    c.insiderMove='stolen';
    c.insiderNotice='准备呈交的原信不见了，须重新找到可以对证的副本。';
  }else{
    c.insiderMove='planted';
    c.insiderNotice='中宫又收到一件所谓证物，记录却写作从你殿里送出。须追查经手的人。';
    c.evidence=c.evidence.filter(i=>i!==1);
  }
  servantMovementNote(mole,c.insiderMove==='stolen'?'偷证物':'栽赃',c.insiderMove==='stolen'?'为「一封无主的信」取走主控已经查到的原信。':'为「一封无主的信」将伪证塞进案卷。',s);
  npcLifeIssue('本宫','暗流/重案内应',c.insiderNotice);
}
function courtCrisisEffect(s=state){const e=s?.courtCrisis?.effect;return e&&Number(s.turn)<e.until?e:null}
// 冷宫保留原品级与人物索引；撤牌与禁行共用禁足闸门。负忌惮结局优先，读档不能抵消。
function courtInExile(s=state){return !!s?.npcLife?.downfall?.cold}
function checkCourtStanding(s){
  if(!s?.protagonist||s.butterflyEnd||s.heqinFinale)return;
  const favor=mlFavor(s),fear=Number(s.protagonist.attributes?.忌惮);
  if(favor>=-10&&!(fear<0))return;
  const fall=npcLifeBook(s).downfall??={};
  if(favor< -10&&!fall.cold){
    fall.cold=true;
    s.location='冷宫';
    s.xunIntent=null;delete s.nightForce;
    delete s.xunDawn;
    if(s.palaceOffice)s.palaceOffice.suspended=true;
    giveUpCourtFeast(s,FEAST_ME);
  }
  if(fear<0)s.butterflyEnd={id:'poison',turn:s.turn||0,awake:false};
}
function courtDefeat(reason,favorLoss,fearLoss){
  if(!state?.protagonist||state.butterflyEnd)return '';
  const wasCold=courtInExile(),key=emperorRelKeyIn(state),before=mlFavor(state);
  const oldFear=mlAttr(state,'忌惮'),rels=state.relationships??={};
  const rel=rels[key];
  withDeltas(()=>{
    rels[key]={...(rel&&typeof rel==='object'?rel:{}),type:'宠爱',value:before-favorLoss};
    applyIntrigueFearLoss(state,'player',fearLoss);
    checkCourtStanding(state);
  });
  const fall=npcLifeBook().downfall??={};
  const exile=!wasCold&&fall.cold;
  const warning=exile?'内侍当众折了你的牌子，连夜将你迁入冷宫。':
    fall.cold?'冷宫门外，最后一个肯替你递话的人也走了。':
    oldFear-fearLoss<=3?'你连唤三声，廊下的人只顾低头拂去袖口的灰。':
    before-favorLoss<=0?'你的请安折子原封退了回来。':'昔日替你作保的人纷纷退到帘后。';
  const text=reason+'。宠爱 −'+favorLoss+'，忌惮 −'+fearLoss+'。'+warning;
  const log=fall.log??=[];
  log.push({turn:state.turn||0,date:fmtTime(),reason,warning,before,oldFear,favor:mlFavor(state),fear:mlAttr(state,'忌惮')});
  if(log.length>12)log.shift();
  chronicleAdd(text);
  return text;
}
function schemeDefeat(sc){
  const severity=Math.max(1,Math.min(3,Number(sc.severity)||1));
  const favor=sc.target==='恩宠'?6+4*severity:3+2*severity;
  const fear=['名声','位份'].includes(sc.target)?2+2*severity:1+severity;
  return courtDefeat((sc.who||'对手')+'的'+(sc.methodName||sc.aim||'算计')+'得手',favor,fear);
}
function courtDetained(s=state){return courtInExile(s)||courtCrisisEffect(s)?.kind==='charge'}
function courtCrisisAftermath(s=state){
  const c=courtCrisisActive(s),e=courtCrisisEffect(s);
  const known=courtInExile(s)?'主控失宠被打入冷宫，已经撤牌。不得写出宫、赴宴、拜访、晋位、承宠或自行复位。':e?.kind==='charge'?'主控已被禁足、停召，在处分期内不可出宫、赴宴、串门或承宠；可在本殿问人或请医。':
    (e?.kind==='harm'||c?.struck)?'主控已因暗算损了气血，近日乏力。不要写她无事、自动痊愈或擅加新伤。':'';
  const settled=s?.courtCrisis?.last;
  const publicResult=settled&&Number(s.turn)-settled.turn<=3?'已定重案结果：'+settled.text+'不重开同一案。':'';
  const unwell=s?.playerIllness?.active?.label;
  const health=unwell?'主控正在'+unwell+'，气血已由前端扣除；可承接病情，不得重复扣除或擅自痊愈。':'';
  const loss=s?.npcLife?.downfall?.log?.at(-1);
  const warning=loss&&s.turn-loss.turn<=2&&!courtInExile(s)?'近日主控失势，已发生过「'+loss.warning+'」本场如涉及请托，可从旁人的态度接写，不重复处分。':'';
  if(!c&&!known&&!publicResult&&!health&&!warning)return '';
  return '\n【前端暗流】'+known+warning+health+publicResult+(c?'另有一桩重案由游戏固定处理；人物只知道已经公开或主控明确说出的内容，勿自行判案、加罚、替主控取证。':'');
}
function courtCrisisRival(s,eligible=()=>true){
  return Object.entries(s.npcs||{}).map(([id,n])=>{
    const rel=s.relationships?.[id]??s.relationships?.[n.name];
    const bond=Number(rel?.value)||0;
    const grudge=rel?.type==='仇恨'&&Math.abs(bond)>=45||bond<=-55;
    const f=supplyFaction(s,id);
    const enemy=!!(f&&!f.player&&!f.supplyTruce&&f.attitude==='敌对'&&Number(f.power)>=50&&rel&&bond<=16);
    if(!n.known||!isConsortNpc(id,n)||/皇后/.test(n.rank||id)||npcStoryExit(s,id,n)||npcLifeRestricted(n)||
      (!grudge&&!enemy)||schemeHostReluctant(s,id))return null;
    const rankGap=mlRankNow(s)-rankScoreOf(n.rank);
    if(rankGap>=4&&!enemy&&Math.abs(bond)<70)return null;
    return {id,context:[enemy?f.name:'旧怨',courtLabel(s.protagonist?.rank,'',s),s.pregnancy?'孕中':mlFavor(s)>=80?'盛宠':'寻常'].join('/'),score:(grudge?Math.abs(bond)+30:30)+(enemy?18:0),cause:enemy?'与你对立的一系在背后支持此事。':'旧怨未消，她这次把事情闹到了明面。'};
  }).filter(x=>x&&eligible(x)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id))[0];
}
function finishCourtCrisis(s,result){
  const c=courtCrisisActive(s);if(s!==state||!c||!['win','yield','lose','ward','dropped','intercepted'].includes(result))return null;
  const turn=Number(s.turn)||0,d=COURT_CRISIS_TYPES[c.kind],book=s.courtCrisis,changes=[];
  const ward=result==='ward'&&!c.struck&&c.kind==='harm'?poisonGuard(s):null;
  if(result==='ward'&&(!ward||!guardSpend(ward,s)))return null;
  let text=result==='win'?(c.struck?'医札和证词终于合到一处，案子查明了；已伤的气血还需慢慢调养。':d.won):result==='ward'?ward+'示警，宫人当即叫停这次安排。此物已耗去一件。':
    result==='dropped'?'原先起事的人已退出宫中往来，此案未能发作。':result==='intercepted'?'内应被拦下，暗害没有得手。':'';
  if(result==='lose'||result==='yield'){
    const full=result==='lose',span=full?2:1;
    changes.push(courtDefeat(c.kind==='charge'?'构陷未能翻案':'暗害未能拦下',full?(c.kind==='charge'?12:8):5,full?4:2));
    if(c.kind==='charge'){
      book.effect={kind:c.kind,until:turn+span};
      text=full?'期限过了，中宫按现有卷宗裁定。内侍收走了你的牌子，宫门落锁。':'你请中宫暂缓重判。中宫收了奏陈，改为短期禁足，却仍撤了你的牌子。';
      changes.unshift('禁足及停召 '+span+' 旬');
    }else{
      const total=full&&!c.tended?16:6;
      const drop=playerVitalityLoss(s,Math.max(0,total-(c.struck||0))),fatigue=full&&!c.tended?25:12;
      book.effect={kind:c.kind,until:turn+span,fatigue,priorHealth:c.priorHealth||s.protagonist.health||'康健'};
      s.protagonist.health='暗伤休养';
      if(s.pregnancy&&full&&!c.tended){s.pregnancy.health='不稳';s.pregnancy.hurtUntil=Math.max(turn+2,s.pregnancy.hurtUntil||0);changes.push('孕况 不稳');}
      text=c.tended?'太医稳住了病势。这次没查明下手的人，已伤的气血还得慢慢养。':full?'没能及时拦下，你这次真病倒了。太医请你这两旬少劳神。':'有一处及时叫停，太医仍查出了轻伤，嘱咐你歇一旬。';
      changes.unshift(...(drop?['气血 −'+drop]:[]),'每旬起身精力 −'+fatigue);
      s.energy=Math.max(0,(Number(s.energy)||0)-fatigue);
    }
  }
  if(result==='win'){
    if(['planted','stolen','harm'].includes(c.insiderMove)){
      const mole=courtInsiderFor(c.actor,s,c.insider);
      if(mole){
        mole.sv.mole.known=true;mole.sv.mole.exposed=true;
        text+=' 经手的内应是'+(mole.n.name||mole.id)+'。';
      }
    }
    const n=s.npcs?.[c.actor];
    if(n){
      const before=npcFearOf(n,c.actor);
      n.fear=Math.max(0,before-8);
      if(before>n.fear)changes.push(dispName(c.actor)+' 忌惮 −'+(before-n.fear));
      recalcFactionPower(s);
      text+=' 案中查到的人是'+dispName(c.actor)+'。'+c.cause;
    }
  }
  if(c.struck&&result!=='lose'&&result!=='yield'&&s.protagonist.health==='暗伤休养')s.protagonist.health=c.priorHealth||'康健';
  if(ward)changes.push(ward+' −1');
  if(c.causeKey){
    const used=book.usedCauses??={};
    used[c.causeKey]=true;
    // 本案扣宠引起的盛宠→寻常不构成新仇。
    const after=courtCrisisRival(s,host=>host.id===c.actor);
    if(after)used[JSON.stringify([after.id,after.context])]=true;
  }
  const archive=book.caseHistory??=(book.last?[book.last]:[]);
  delete book.active;book.last={kind:c.kind,actor:c.actor,turn,date:fmtTime(),result,text,changes,insider:c.insiderMove&&c.insider||null};
  archive.push(book.last);
  (book.completedKinds??={})[c.kind]=true;
  npcLifeIssue('本宫','暗流/重案结局',text+(changes.length?' '+changes.join('；')+'。':''));
  return {text,changes};
}
function courtCrisisTick(s=state){
  if(s!==state||!s?.protagonist)return;
  const turn=Number(s.turn)||0,book=s.courtCrisis??={};
  if(book.tick===turn)return;
  book.tick=turn;
  if(book.effect&&!courtCrisisEffect(s)){
    if(book.effect.kind==='harm'&&s.protagonist.health==='暗伤休养')s.protagonist.health=book.effect.priorHealth||'康健';
    const title=courtInExile(s)?'前案处分期满，冷宫的锁仍未开。':book.effect.kind==='charge'?'禁足期满，宫门解禁，牌子照例送还。':'暗伤休养期满，之后照常起身；尚未补足的气血仍须调养。';
    npcLifeIssue('本宫','暗流/处分期满',title);
    delete book.effect;
  }else if(book.effect?.kind==='harm')s.energy=Math.max(0,(Number(s.energy)||0)-book.effect.fatigue);
  const inPlay=courtCrisisActive(s);
  if(inPlay){
    const t=COURT_CRISIS_TYPES[inPlay.kind];
    if(npcStoryExit(s,inPlay.actor))return finishCourtCrisis(s,'dropped');
    if(turn>=inPlay.deadline)return finishCourtCrisis(s,inPlay.kind==='harm'&&!inPlay.struck&&poisonGuard(s)?'ward':'lose');
    if(turn>=inPlay.hearing&&!inPlay.heard){
      inPlay.heard=true;
      courtCrisisInsiderMove(inPlay,s);
      if(inPlay.kind==='harm'&&inPlay.insiderMove==='blocked')return finishCourtCrisis(s,'intercepted');
      if(inPlay.kind==='harm'&&(inPlay.insiderMove==='harm'||inPlay.direct)){
        const insider=inPlay.insiderMove==='harm'?courtInsiderFor(inPlay.actor,s,inPlay.insider):null;
        if(poisonGuard(s)){
          if(insider)servantMovementNote(insider,'未得手','参与「忽来的病兆」，被护身物挡下。',s);
          return finishCourtCrisis(s,'ward');
        }
        inPlay.priorHealth=s.protagonist.health||'康健';
        inPlay.struck=playerVitalityLoss(s,6);
        if(inPlay.struck){
          if(insider)servantMovementNote(insider,'协助暗害','参与「忽来的病兆」，主控因此损失 '+inPlay.struck+' 点气血。',s);
          s.protagonist.health='暗伤休养';
          npcLifeIssue('本宫','暗流/重案发作','你醒来便觉得不对，太医说这不是时病。气血 −'+inPlay.struck+'。可在「宫务 → 行事」请医止损或查证。');
          return;
        }
      }
      npcLifeIssue('本宫','暗流/重案发作',t.hearing+' 若不处置：'+t.harm+'。');
    }
    return;
  }
  if(pendingResponse(s)||turn<8||book.effect||turn-(book.last?.turn??-99)<8||(s.plotMeta?.graceTurn||0)>turn)return;
  const keyFor=host=>JSON.stringify([host.id,host.context]);
  const harmNew=host=>!book.usedCauses?.[keyFor(host)];
  const order=s.pregnancy||mlFavor(s)>=55?['harm','charge']:['charge','harm'];
  let kind,host;
  for(const next of order){
    if(next==='charge'&&book.completedKinds?.charge)continue;
    host=courtCrisisRival(s,next==='harm'?harmNew:undefined);
    if(host){kind=next;break;}
  }
  if(!host)return;
  const causeKey=keyFor(host);
  const c=book.active={kind,actor:host.id,cause:host.cause,started:turn,hearing:turn+1,deadline:turn+2,evidence:[],
    ...(kind==='harm'?{causeKey,direct:turn%2===0}:{})};
  const mole=courtInsiderFor(host.id,s);if(mole)c.insider=mole.id;
  npcLifeIssue('本宫','暗流/重案征兆',COURT_CRISIS_TYPES[kind].warning+' 可从「宫务 → 行事」查看期限。');
  return c;
}
function actCourtCrisis(s,action){
  const c=courtCrisisActive(s);if(s!==state||!c||s.turn>=c.deadline)return null;
  if(action==='answer'&&c.evidence.length>=2)return finishCourtCrisis(s,'win');
  if(action==='yield'&&c.evidence.length===1&&s.turn>=c.hearing)return finishCourtCrisis(s,'yield');
  if(action==='ward'&&c.kind==='harm'&&!c.struck&&poisonGuard(s))return finishCourtCrisis(s,'ward');
  if(action==='tend'&&c.struck&&!c.tended&&(s.energy||0)>=8){
    s.energy-=8;c.tended=true;
    return {text:'太医先留下照看，病势没有再往下沉。先前伤的气血还得慢慢养。',changes:['精力 −8']};
  }
  const i=action==='check0'?0:action==='check1'?1:-1,row=courtCrisisChecks(c)[i];
  if(!row||c.evidence.includes(i)||(s.energy||0)<row[1])return null;
  s.energy-=row[1];c.evidence.push(i);
  return {text:row[2],changes:['精力 −'+row[1]]};
}

function schemeMethodFor(s){
  const turn=Number(s.turn)||0;
  const used=new Set((s.schemes||[]).filter(sc=>sc&&sc.result!=='stood-down'&&(!sc.done||(sc.resolvedTurn!=null&&turn-Number(sc.resolvedTurn)<(['frame','accounts'].includes(sc.method)?12:6)))).map(sc=>sc.method));
  if(used.has('accounts'))used.add('frame');
  if(s.pregnancy&&!used.has('medicine'))return SCHEME_METHOD_BY_ID.medicine;
  const favor=Number((s.relationships&&s.relationships['皇帝']||{}).value)||0;
  const pool=favor>=65
    ?['steal','rumor','divide','frame','medicine']
    :(rankScoreOf((s.protagonist||{}).rank)>=9?['frame','steal','rumor','divide']:['rumor','divide','frame','steal']);
  const usable=pool.filter(id=>!used.has(id));
  return usable.length?SCHEME_METHOD_BY_ID[usable[Math.floor(Math.random()*usable.length)]]:null;
}
function schemeSeverity(s,who){
  let sev=1;
  if(rankScoreOf(((s.npcs||{})[who]&&s.npcs[who].rank)||rankTitleOf(who))>rankScoreOf((s.protagonist||{}).rank))sev++;
  const favor=mlFavor(s);
  if(favor>=75)sev++;
  return Math.max(1,Math.min(3,sev));
}
function addSchemePlot(s,sc){
  if(!Array.isArray(s.plots))s.plots=[];
  if(s.plots.some(p=>p.id===sc.id))return;
  s.plots.push({id:sc.id,line:'敌对',title:'暗流·未明',stage:'进行中',earliest:sc.clueAt,latest:sc.fireAt,
    dueText:serialTimeText(sc.fireAt),note:'宫里有些不对，尚未看破。',touch:xunSerial(s.time),staleMiss:0,schemeId:sc.id});
}
function spawnScheme(s,who,method){
  if(!s||!who||storyExitAliases(s).has(who))return null;
  const m=method||schemeMethodFor(s);
  if(!m)return null; // 没有不重复的普通手段，就让本旬安静过去
  if(!s.npcs)s.npcs={};
  if(!s.npcs[who])s.npcs[who]={known:true,metAt:fmtTime(),name:who,realName:'',rank:rankTitleOf(who),faction:'',age:null,
    profile:{traits:[],biography:[],impressions:{},recent:[],depth:'初识'},hidden:{'当前目标':String((s.npcGoalCards||{})[who]||'')}}; // 旧档缺档：先立一份能演的最小档案
  secretAssignS(s,who,[]); // 补上隐秘账
  const now=xunSerial(s.time);
  const clueAt=now+1; // 起念次旬即见征兆
  const fireAt=clueAt+(m.id==='accounts'?1:1+Math.floor(Math.random()*2));
  const sc={id:`sc-${now}-${(s.schemes||[]).length}`,who,aim:m.name,target:m.target,method:m.id,methodName:m.name,
    severity:schemeSeverity(s,who),stage:'布子',start:now,clueAt,fireAt,firedTurn:null,clueShown:false,
    exposed:false,done:false,result:'',clues:m.clues.slice(),note:'尚未显形'};
  if(['medicine','frame'].includes(m.id)){
    const mole=courtInsiderFor(who,s);
    if(mole){sc.insider=mole.id;sc.severity=Math.min(3,sc.severity+1);}
  }
  if(!Array.isArray(s.schemes))s.schemes=[];
  s.schemes.push(sc);
  // 普通案件不再创建会被任务系统、模型或公报提前读到的剧情镜像。
  if(m.id==='accounts')addSchemePlot(s,sc);
  if(m.id==='accounts'){
    sc.supply={};
    updateSupplyPlot(s,sc);
  }
  return sc;
}
function schemeTick(){ // 仅在旬首调用，写入旬首快照后同旬不再抽人、重发预警。
  if(!state)return [];
  const meta=schemeMetaOf(),turn=Number(state.turn)||0,now=xunSerial(state.time);
  if(meta.tickTurn===turn)return [];
  meta.tickTurn=turn;
  if(meta.incidentalBonds&&(Array.isArray(meta.incidentalBonds)||typeof meta.incidentalBonds!=='object'))delete meta.incidentalBonds;
  for(const id of Object.keys(meta.incidentalBonds||{})){
    if(!state.npcs?.[id]||layoutRelation(state,id).value>=0)delete meta.incidentalBonds[id];
  }
  layoutReactionsAtDawn(state);
  const notes=[],queued=[];
  for(const sc of state.schemes||[]){
    if(!sc||sc.stage==='已了'||sc.done||sc.response||cancelExitedSchemeActor(sc))continue;
    if(sc.supply){advanceSupplyCase(sc,now);if(state.butterflyEnd)return notes;continue}
    if(ordinaryScheme(sc)){
      if(sc.result==='pending'&&sc.pausedAt!=null){shelveOrdinaryScheme(sc,sc.pausedAt);continue}
      if(sc.stage!=='发难'&&now<sc.fireAt)continue;
      if(schemeHostReluctant(state,sc.who)){standDownScheme(sc);continue}
      if(turn-schemeActorLastScene(state,sc.who,sc)>=SCHEME_ACTOR_COOLDOWN)queued.push(sc);
    }else if(sc.stage==='发难'&&sc.firedTurn!=null&&turn>sc.firedTurn){
      const changes=applySchemeOutcome(sc,'lose');
      notes.push({sc,changes,auto:true});
      npcLifeIssue('本宫','暗流/败局/'+sc.id,changes.join(' · '));
      if(state.butterflyEnd)return notes;
    }
  }
  const grace=(ensurePlotMeta().graceTurn||0)>turn;
  const rival=fanSupplyHost(state);
  if(!grace&&rival&&!(state.schemes||[]).some(sc=>!sc.done&&sc.supply)&&now>=fanSupplyAvailableAt(state)){
    if(spawnScheme(state,rival,SCHEME_METHOD_BY_ID.accounts))meta.lastSpawn=now;
  }
  const busy=!!(pendingResponse()||courtCrisisActive()||(state.schemes||[]).some(sc=>!sc.done&&(sc.supply||sc.mainLine)));
  const gap=LAYOUT_RULES.opening.gap;
  if(!busy&&queued.length)openResponse(queued[0]);
  else if(!busy&&!grace&&turn-(meta.lastResponseTurn??-99)>=gap&&now-(meta.lastSpawn??-99)>=gap){
    const {host,method}=responsePlan(state)||{};
    if(method&&guardOn('敛息佩')&&Math.random()<LOW_PROFILE_EVADE&&guardSpend('敛息佩')){
      meta.lastSpawn=now;
      npcLifeIssue('本宫','身边异动','敛息佩替你避开一次已起的算计，玉佩就此失效。');
    }else if(method){
      const sc=spawnScheme(state,factionNpcKey(state,host.who)||host.who,method);
      if(sc){openResponse(sc,host);meta.lastSpawn=now}
    }
  }
  if(pendingResponse())meta.lastResponseTurn=turn;
  for(const f of state.factions||[])recalcFactionAttitude(f);
  return notes;
}
function standDownScheme(sc){
  sc.done=true;sc.stage='已了';sc.result='stood-down';sc.resolvedTurn=state.turn;
  const plot=(state.plots||[]).find(p=>p.id===sc.id);
  if(plot){plot.stage='已作废';plot.note='原先的风声没有闹到面前，此事已散。'}
}
function supplyFaction(s,who){
  const faction=s.npcs?.[who]?.faction;
  return (s.factions||[]).find(f=>!f.defunct&&(f.name===faction||f.leader===who||(f.members||[]).includes(who)));
}
function fanHostileFactions(s){
  return (s.factions||[]).filter(f=>!f.defunct&&!f.player&&!f.supplyTruce&&
    (f.attitude==='敌对'||(f.attitude==='压制'&&factionHostileEvidence(f,s).near>0))&&
    f.leader&&mlFanActiveOf(s,f.leader,s.npcs?.[f.leader]));
}
function supplyDisposition(sc){
  if(!sc?.supply||!sc.done)return '';
  return sc.supply.disposition||(sc.result==='win'?'expose':sc.result==='defuse'&&sc.supply.ledger?'peace':'');
}
function supplyClosedAt(s,sc){
  return sc.supply.closedAt??(sc.resolvedTurn==null?null:xunSerial(s.time)-(s.turn-sc.resolvedTurn));
}
function fanCaseProof(s,ml,publicOnly=false){
  const began=ml.routeStartAt??(ml.stage===1?ml.startAt:0)??0;
  return (s.schemes||[]).find(sc=>{
    const result=supplyDisposition(sc);
    if(result!=='expose'&&(publicOnly||result!=='peace'))return false;
    const closed=supplyClosedAt(s,sc);
    return closed==null||closed>=began;
  });
}
function fanSupplyAvailableAt(s){
  const last=(s.schemes||[]).filter(sc=>sc?.supply).at(-1);
  if(!last)return 0;
  return Number(last.clueAt)+(last.result==='lose'?3:4);
}
function fanSupplyHost(s){
  const ml=s.mainLine;
  if(ml?.id!=='fan'||ml.finished||ml.stage===3)return '';
  const check=mlStageCheck(s,ml);
  if(!check)return '';
  if((destinyChapterMode(s)&&(ml.stage<=4||ml.stage>=6))||(!destinyChapterMode(s)&&fanScrollEnabled(s)&&typeof FanScroll!=='undefined'&&(ml.stage===1||(ml.stage===2&&check.reqs[0].ok)||(ml.stage===4&&check.reqs[0].ok))))return '';
  if(ml.stage===1&&check.beatDone)return '';
  if(ml.stage===2&&check.reqs[0].ok&&check.beatDone)return '';
  // 执柄之途在御前交割核查权，无须为旧门槛另派一宗栽赃。
  if(destinyChapterMode(s)&&fanScrollEnabled(s))return '';
  const rival=fanHostileFactions(s)[0];
  if(rival)return rival.leader;
  if(s.palaceOffice&&!s.palaceOffice.suspended&&(ml.stage===5||(ml.stage===4&&check.beatDone)))return '';
  return mlFanRivals(s).find(w=>!supplyFaction(s,w)?.supplyTruce&&!schemeHostReluctant(s,w))||
    Object.keys(s.npcs||{}).find(w=>s.npcs[w]?.rank==='太监总管')||'内务府管事';
}
const SUPPLY_EVIDENCE_COST=10;
function supplyCaseProgress(sc,now){
  const c=sc.supply;
  const hearing=now>=sc.fireAt;
  const ready=c.orderDue!=null&&now>=c.orderDue;
  const canRequestOrder=now<sc.fireAt+1;
  let next='';
  if(!c.ledger)next=c.lead?'取库房副册。已有线索，此步免精力。':'先查库房副册，核对押记。可直接查，也可先找线索省下精力。';
  else if(!c.witness)next='副册能洗清你的嫌疑。请经手人签字作证，才有凭据让对方撤告。';
  else if(c.order)next='三份证据齐备，可以申请当众对证。';
  else if(c.orderDue!=null)next=ready?'调来的传令存根已到，可以查验。':`传令存根将在${serialTimeText(c.orderDue)}送到。可等存根，也可在对证时先让对方撤告。`;
  else next=canRequestOrder?'证词能指认经手人。要查到谁授意，须调取传令存根。':'已到结案期限，来不及调取传令存根。本旬可凭副册自辩，或凭证词让对方撤告。';
  if(!hearing&&!c.orderDue&&c.ledger)next+=` ${serialTimeText(sc.fireAt)}起可结案。`;
  const stage=c.order?'可以公开呈证':c.witness?(c.orderDue==null?'待查授意者':ready?'待验传令存根':'等传令存根'):c.ledger?'已有自辩证据':c.lead?'已有副册线索':'待查副册';
  return {hearing,ready,canRequestOrder,next,stage};
}
function updateSupplyPlot(s,sc){
  const plot=(s.plots||[]).find(p=>p.id===sc.id);
  if(!plot)return;
  const c=sc.supply;
  plot.title='份例账上的栽赃';
  plot.goal='领用簿上多出一笔你从未领过的绸缎。核清押记、证词和传令记录，决定查到哪一步。';
  const progress=supplyCaseProgress(sc,xunSerial(s.time));
  plot.next=progress.next;
  plot.note=progress.stage+(c.penalty?'。份例核查暂扣，可在限期前申辩。':'。');
  plot.latest=sc.fireAt+1;
  plot.dueText=serialTimeText(plot.latest);
}
function advanceSupplyCase(sc,now){
  if(now>=sc.clueAt)sc.clueShown=true;
  if(now>=sc.fireAt)sc.stage='发难';
  if(now<=sc.fireAt+1){updateSupplyPlot(state,sc);return}
  if(!sc.supply.penalty){supplyCasePenalty(sc,now);return}
  resolveSchemeByModel(sc,'lose');
  if(sc.loss)npcLifeIssue('本宫','暗流/败局/'+sc.id,sc.loss);
}
function supplyCasePenalty(sc,now){
  sc.supply.penalty=true;
  if(state.palaceOffice)state.palaceOffice.suspended=true;
  sc.fireAt=now; // 再给一旬翻案，逾期归档
  updateSupplyPlot(state,sc);
  chronicleAdd('份例账上的栽赃：内务府暂扣份例核查权，留待申辩。');
}
const SUPPLY_HEARING_ROUTES=Object.freeze({
  clear:{
    goal:'提交副册，洗清冒领嫌疑', standard:'指出两册的押记为何对不上，并明确请撤掉自己名下的冒领指控。无需指认幕后授意者。',
    question:'副册已经在案上。请说清这两处押记有什么不同，你要内务府作何处置？',
    options:['领用簿上的押记与库房副册不同。请先对验两册，查清实领人，再撤掉我名下这笔冒领。','先不指认任何人，请把库房副册当面翻到这一笔，我愿就着两册解释。']
  },
  peace:{
    goal:'凭证词私下对质，换对方撤告', standard:'用副册和已签的证词指出经手环节，并提出对方能接受、可落实的撤告条件。不能把证人没说过的话当实据。',
    question:'经手人肯画押，但还要回值房当差。你准备怎么用这份证词，又要对方答应什么？',
    options:['请先保全经手人的签字，不必四处传他的名字。对方若肯交还凭据并当面撤告，我不把此事张扬出去。','我先问清对方肯让到哪一步。若只口头说不追究，领用簿上还是我的名字，这事就不能算了。']
  },
  expose:{
    goal:'当众出示证据，查实授意者', standard:'用副册证明冒领不实，用经手人签证说明经手环节，用传令存根把授意者和冒领联系起来；请按可核实的证据处分。无证据的指控、空泛应付或离题不能成功。',
    question:'两册和签证已经过手，传令存根也在案上。哪一件能证明冒领不是你做的，哪一件又能证明是谁授意？',
    options:['请先对验领用簿与副册，证实绸缎不曾由我领走；再把经手人的签证与传令存根逐一对上签押，按案追究授意者。','不要让经手人先认错了事。请把签证和传令存根摆在一处，当众问清他奉谁的令、在哪一步改了领用簿。']
  }
});
function supplyHearingRoute(sc,action,now,turn){
  if(!Object.hasOwn(SUPPLY_HEARING_ROUTES,action)||!sc?.supply||sc.done||sc.clueAt>now)return null;
  const c=sc.supply;
  if(!c.ledger||!supplyCaseProgress(sc,now).hearing||c.hearingAttemptTurn===turn)return null;
  if(action!=='clear'&&!c.witness)return null;
  if(action==='expose'&&!c.order)return null;
  return SUPPLY_HEARING_ROUTES[action];
}
function supplyHearingPlayerLines(lines){
  return (lines||[]).filter(row=>row.who==='me'&&row.text&&!/^（(?:结束对证|结束对话)）$/.test(row.text))
    .map(row=>String(row.text).slice(0,420)).slice(-15);
}
function supplyHearingVerdict(value,lines){
  if(typeof value?.success!=='boolean'||typeof value.reason!=='string'||!value.reason.trim())return null;
  const quote=typeof value.quote==='string'?timelineTextKey(value.quote):'';
  const vague=/^(?:懂了|知道了|明白了|好的|好吧|就这样|无话可说|我没什么要说的|没什么好说的|请继续|我会仔细考虑|按规矩办|您看着办|我没意见|再想想|我不想说|你说了算|是呀|知道啦|没意见|我觉得没问题|就按你说的办|随便|告退|不想说|我没有意见)$/;
  const exact=quote.length>=6&&quote.length<=90&&!vague.test(quote)&&lines.some(line=>timelineTextKey(line).includes(quote));
  return {success:value.success&&exact,reason:filterText(value.reason).trim().slice(0,85)};
}
function finishSupplyCase(sc,action){
  if(!sc?.supply||sc.done||sc.supply.disposition)return '';
  const c=sc.supply,f=supplyFaction(state,sc.who);
  c.disposition=action;
  c.closedAt=xunSerial(state.time);
  c.factionName=f?.name||'';
  if(action==='expose'){
    _schemeAttr('忌惮',7);
    state.palaceOffice={...state.palaceOffice,name:'份例核查',suspended:courtInExile()||!!officeUnderReview()};
    if(f)f.supplyChannelLost=true;
  }else if(action==='peace'){
    _schemeAttr('忌惮',2);
    const secret=secretAdd(sc.who,'曾因冒领绸缎一案私下撤告，库房副册与经手人的签字可查。','把柄');
    if(secret)secret.learned=true;
  }
  if(c.penalty&&state.palaceOffice&&!courtInExile()&&!officeUnderReview())state.palaceOffice.suspended=false;
  const stoodDown=action!=='clear'&&f&&!mlFanOwnFactions(state).includes(f);
  if(stoodDown){
    f.supplyTruce=true;
    f.attitude='观望';
    const pending=(state.plots||[]).find(p=>p.id===f.stepPlotId&&p.stage==='进行中'&&p.line==='敌对');
    if(pending){pending.stage='已作废';pending.note='该派已就份例账撤手。'}
    if(f.stepLine==='敌对'){
      factionClearStep(f);
      f.stepNow=null;f.stepLine='';f.stepGoal='';f.stepNext='';f.esc=0;
    }
    f.notes=[...(f.notes||[]),{xun:fmtTime(),text:action==='expose'?'经手人被撤，退出内务府份例争斗。':'承诺撤告，此后停止对主控发难。'}].slice(-4);
    for(const other of state.schemes||[]){
      if(other!==sc&&!other.done&&other.stage==='布子'&&supplyFaction(state,other.who)===f)resolveSchemeByModel(other,'defuse');
    }
  }
  const outcome=action==='expose'?`传令存根坐实${dispName(sc.who)}授意冒领。经手人撤差，${officeUnderReview()?'核查钥匙仍待御前交定。':'份例核查由你掌管。'}`:
    action==='peace'?'对方交回冒领的凭据、撤告并退让。你留下了把柄。':'内务府核准副册，撤销对你的指控。此案就此归档。';
  const message=outcome+(stoodDown?f.name+'已撤手。':'');
  const plot=(state.plots||[]).find(p=>p.id===sc.id);
  if(plot){plot.note=message;plot.next=''}
  resolveSchemeByModel(sc,action==='expose'?'win':'defuse');
  if(plot&&!plot.paid){
    awardQuestPoints(1);
    longBuffQuestPoints(1,true);
    plot.paid=true;plot.paidXun=xunSerial(state.time);
  }
  const stage=state.mainLine?.id==='fan'?state.mainLine.stage:0;
  if(stage===1&&action==='expose')mainLineNoteBeat('awe');
  if(stage===2&&action!=='clear')mainLineNoteBeat('purge');
  if(stage===4&&action==='expose')mainLineNoteBeat('cull');
  mainLineAfterSettle();
  chronicleAdd('份例账上的栽赃：'+message);
  return message;
}
function schemeClueLine(sc){
  return `【暗流·征兆】宫中有些不对：${sc.clues[0]} 本旬叙事或 haremNews 里顺带写出这一处异样，只写主控可感知的表象，不点破是谁、不写幕后。若主控本旬正查问相关人事，可让她抓住这条线：写 statePatch.schemeExpose={"id":"${sc.id}"}，前端据此降低她发难时的难度。`;
}
function schemeFireLine(sc){
  const t=SCHEME_TARGET_TEXT[sc.target]||sc.target;
  const exposed=sc.exposed?'她的一部分布置已被你看破。':'你尚未看破她的布置。';
  return `【暗流·发难】${sc.who} 对你下手了：${sc.methodName}，冲着你的${t}——${sc.fire||((SCHEME_METHOD_BY_ID[sc.method]||{}).fire||'')}。${exposed}${sc.pausedAt!=null?'此前这同一件事已经当面交锋过，但没有定论；续演这次的新动作，不把上一次的发难从头再演。':''}
本轮必须让这件事当面发生：hasEvent=true，用剧情对话 scene 结构开场；写清谁在出手、抓住了什么由头、你被逼到什么地步。位份远低于主控的人若有靠山或死仇仍可出手，但当面依礼问安和称呼，须说明她此次倚仗何人、何权或何实据；没授权不得写她能审问、传令或处分上位者。若本旬逢节宴，就在宴上发作。
等玩家应对。结果不掷骰：由你根据玩家整场的应对、当前局势、她的性格与手段、既有准备推断成败；收尾时在 JSON 顶层写 schemeOutcome（win/draw/lose/defuse/pending），并用 schemeEvidence 逐字引出本场已经执行的后果。宠爱、忌惮与退场由游戏结算，不写这些数值。不得替玩家改判，也不得写成虚惊一场。若确实败了，写明主控本人受了哪一桩处分。若确实查实她的布置才算败露。未见后果就暂不定输赢。`;
}
function schemeBellLine(sc){
  return `【耳报铃·先响】窗棂上的小铜铃在夜里轻响过一声——有人近过你的窗下，翻检或窥探过。本场发难你不是全无防备：可写你提前收了要紧东西、留了心眼，或把异样记在了心里；她仍会出手，但你知道她冲的是你的${SCHEME_TARGET_TEXT[sc.target]||sc.target}。`;
}
function adjudicateSchemes(now){ // 只读裁决：给提示词添块、给前端交出本轮要发难的图谋
  const lines=[],fire=[],clues=[];
  for(const sc of (state.schemes||[])){
    if(!sc||sc.stage==='已了'||sc.done||sc.supply||sc.response||cancelExitedSchemeActor(sc))continue;
    if(ordinaryScheme(sc)&&sc.result==='pending'&&sc.pausedAt!=null){
      shelveOrdinaryScheme(sc,sc.pausedAt);
      continue;
    }
    if(ordinaryScheme(sc)){
      if(!sc.response&&sc.firedTurn==null&&now>=sc.fireAt&&schemeHostReluctant(state,sc.who))standDownScheme(sc);
      continue; // 普通案件不进入剧情骰、到期引线或模型结算。
    }
    if(sc.stage==='布子'&&now>=sc.clueAt&&!sc.clueShown){clues.push(sc);lines.push(schemeClueLine(sc))}
    if(sc.stage==='布子'&&now>=sc.fireAt){if(sc.target==='子嗣'&&!state.pregnancy)sc.target='恩宠';sc.stage='发难'} // 孕期已过：药食的账改冲恩宠，不写空胎气
    if(sc.stage==='发难'){
      if(fire.length)continue; // 一场只交给主持人一个发难，其他条目没有出场，不记成玩家漏办。
      if(sc.firedTurn==null){
        const ward=sc.method==='medicine'?poisonGuard():sc.method==='frame'&&guardOn('藏锋匣')?'藏锋匣':null;
        if(ward&&guardSpend(ward)){
          sc.done=true;sc.stage='已了';sc.result='ward';sc.resolvedTurn=state.turn;
          const text=ward+'挡下了一次暗算，已耗去一件。';
          const plot=(state.plots||[]).find(p=>p.id===sc.id);
          if(plot){plot.stage='已完成';plot.note=text;}
          npcLifeIssue('本宫','护身/'+sc.id,text);
          continue;
        }
        if(!sc.bellUsed&&guardSpend('耳报铃')){sc.bellUsed=true;sc.exposed=true;npcLifeIssue('本宫','护身/'+sc.id,'耳报铃替你示警一次，已耗去一件。');}
        if(sc.bellUsed)lines.push(schemeBellLine(sc));
      }
      if(sc.firedTurn==null){fire.push(sc);lines.push(schemeFireLine(sc))}
    }
  }
  return {lines,fire,clues};
}
function _schemeRel(who,delta){
  const rs=state.relationships=state.relationships||{};
  const r=rs[who];
  if(r&&typeof r==='object'&&typeof r.value==='number'){
    const before=r.value;r.value=Math.max(-100,Math.min(100,Math.round(before+delta)));
    return `${who} ${r.value-before>0?'+':''}${Math.round((r.value-before)*10)/10}`;
  }
  if(r&&typeof r==='object'&&delta<0){ // 旧档把“长期死敌”写在 value 里：保留原形容，转为可结算的数值
    const old=String(r.value||'');
    r.value=Math.max(-100,Math.round(delta));
    if(old)r.note=(r.note?r.note+'；':'')+old;
    return `${who} ${Math.round(delta)}`;
  }
  if(typeof r==='string'&&delta<0){
    rs[who]={type:/仇/.test(r)?'仇恨':'好感',value:Math.max(-100,Math.round(delta))};
    return `${who} ${Math.round(delta)}`;
  }
  return '';
}
function _schemeAttr(name,delta){
  const a=state.protagonist&&state.protagonist.attributes;if(!a)return '';
  const before=Number(a[name])||0;
  a[name]=clamp01_100(before+delta);
  const d=Math.round((a[name]-before)*10)/10;
  return d?`${name} ${d>0?'+':''}${d}`:'';
}
function _schemeSilver(delta){
  const p=state.protagonist;if(!p)return '';
  const before=Number(p.silver)||0;
  p.silver=Math.max(0,Math.round(before+delta));
  const d=p.silver-before;
  return d?`银两 ${d>0?'+':''}${d}`:'';
}
function applySchemeCost(sc,factor){ // factor=1 全损，0.5 折半；只动真实会痛的地方
  if(!sc||ordinaryScheme(sc))return []; // 普通发难只认旬末的目的结算。
  const sev=sc.severity||1,k=Math.max(0.35,Math.min(1,Number(factor)||1));
  const ch=[];
  if(k>=1&&sev<=2&&['名声','位份','财物'].includes(sc.target)&&guardOn('免罪金牌（小）')&&guardSpend('免罪金牌（小）')){
    toast('免罪金牌替你挡下这一桩小过，金牌碎了',4200);
    chronicleAdd('免罪金牌挡下一桩小过');
    return ['免罪金牌挡下此劫（已碎）'];
  }
  if(k>=1)ch.push(schemeDefeat(sc));
  const rel=state.relationships||{};
  if(sc.target==='恩宠'){
    const key=emperorRelKeyIn(state);
    if(k<1)ch.push(_schemeRel(key,-Math.round((6+4*sev)*k)));
    const e=state.emperor=state.emperor||{};
    if(typeof e.intimacy==='number')e.intimacy=Math.max(0,Math.round(e.intimacy-(2+sev)*k));
    if(!e.absence)e.absence={reason:`${sc.who}借故生事，御前不宁`,since:xunSerial(state.time)};
  }else if(sc.target==='名声'){
    if(k<1)ch.push(_schemeAttr('忌惮',-Math.round((2+2*sev)*k)));
  }else if(sc.target==='位份'){
    ch.push(_schemeSilver(-Math.round((20+15*sev)*k)));
    if(k<1)ch.push(_schemeAttr('忌惮',-Math.round((3+2*sev)*k)));
    if(sev>=3&&k>=1){
      const p=state.protagonist,i=rankScoreOf(p.rank);
      if(i>2){
        const old=p.rank;
        const previous=courtLabel(old);
        delete state.topGrant;
        p.rank=rankWithGrade(state.courtTable?courtLower(state,RANK_ORDER[i]):RANK_ORDER[i-1]);
        p.salary=`每月${monthlySalaryFor(p.rank)}两，月初份例领取`;
        ch.push(`位份 ${previous} → ${courtLabel(p.rank)}`);
      }
    }
  }else if(sc.target==='财物'){
    ch.push(_schemeSilver(-Math.round((15+12*sev)*k)));
  }else if(sc.target==='子嗣'){
    const p=state.protagonist;
    const preg=state.pregnancy;
    if(preg){
      preg.health=k>=1?'不稳':'将稳';
      if(k>=1)preg.hurtUntil=(state.turn||0)+2; // 两旬内不自动转稳：要吃药、要静养
      ch.push(`孕况 ${preg.health}`);
    }
    ch.push(_schemeAttr('体质',-Math.round((6+3*sev)*k)));
  }else if(sc.target==='盟友'){
    const ally=Object.entries(rel).filter(([n,r])=>n!==emperorRelKeyIn(state)&&!npcStoryExit(state,n)&&!/皇帝|太后|皇后/.test(n)&&r&&typeof r==='object'&&typeof r.value==='number'&&r.type!=='仇恨').sort((a,b)=>b[1].value-a[1].value)[0];
    if(ally)ch.push(_schemeRel(ally[0],-Math.round((5+3*sev)*k)));
    else if(k<1)ch.push(_schemeAttr('忌惮',-Math.round((3+2*sev)*k)));
  }
  checkCourtStanding(state);
  return ch.filter(Boolean);
}
function schemeOutcomeText(result){return result==='win'?'对方布置败露':(result==='defuse'?'提前化解':(result==='lose'?'对方得手':(result==='pending'?'暂未了结':result==='shelved'?'未定胜负，暂且搁下':'勉强挡下')))}
function schemeSettlementRows(lines){
  return (lines||[]).filter(r=>r&&['npc','narr','quote','me'].includes(r.who)&&r.text&&!/^（(?:结束对话|宴罢，起身告退|散席|就此告辞)）$/.test(r.text.trim()));
}
const INTRIGUE_GOAL_CHOICES=[
  {title:'给她点难堪',rule:'目标是在有旁人在场时让她失了面子：她确实当众道歉、改口，或因被逼得无话可答而退席。私下发火、脸色难看、普通离开都不算。'},
  {title:'逼她当面让一步',rule:'目标是让她就这件事实际让步：此刻撤回、交还、放人或叫停正在做的事。私下让步也算，只说改日商量不算。'}
];
const LEVERAGE_NEW_GOALS=new Set(Object.keys(LEVERAGE_GOAL_PRESETS));
const LEVERAGE_GOAL_RULES={
  fear:'让她实际失去一份威势，例如在场人撤了担保、差事或支持，或她当众认错改口。只是不高兴不算；落多少由前端依证据和真实结果结算。',
  favor:'本场有权者明确下令撤回她的召见、侍寝机会或御赐恩典，且当场生效才算；她自己答应以后少争宠，或传话说皇帝不高兴，都不算。数值由前端结算。',
  help:'要办的事以下面写定的这一件为准。对方得在本场实际办成；只说帮忙、答应改日再做、派人去办但未办妥都不算。',
  custom:'只验这场写定的具体结果，当场实际发生才算。改变身份、移交物件、处罚或新任务仍受游戏既有权限与玩法限制。'
};
function leverageGoalSpec(item,selected,s=state){
  const previous=String(item?.spyLeverage?.goal||'').trim();
  if(selected&&typeof selected==='object'){
    const id=String(selected.id||'');
    if(id==='former'&&previous)return {id:item.spyLeverage.goalKind||'former',goal:previous,text:previous.replace(/^请她办事：/,'')};
    if(LEVERAGE_NEW_GOALS.has(id)){
      const text=String(selected.text||'').trim().slice(0,48);
      if((id==='help'||id==='custom')&&text.length<4)return null;
      const purpose=id==='help'?'story':id==='custom'?layoutTextPurpose(text,s,item.spyLeverage.npc):id;
      if(purpose==='bond'){
        const ally=selected.ally;
        if(!layoutAllies(s,item.spyLeverage.npc,'player').includes(ally))return null;
        return {id,purpose,ally,goal:'离间她与'+npcLifeName(ally,s)};
      }
      return {id,text,purpose,goal:id==='help'?'请她办事：'+text:id==='custom'?text:LEVERAGE_GOAL_PRESETS[id]};
    }
    const oldIndex=id==='0'||id==='1'?Number(id):-1;
    const old=INTRIGUE_GOAL_CHOICES[oldIndex];
    return old?{id:'legacy',goal:old.title,text:old.title}:null;
  }
  const goal=String(selected||previous).trim().slice(0,64);
  return goal.length>=4?{id:'legacy',goal,text:goal}:null;
}
function intrigueGoalRule(goal,kind){return LEVERAGE_GOAL_RULES[kind]||INTRIGUE_GOAL_CHOICES.find(choice=>choice.title===goal)?.rule||''}
function leverageGoalWin(p,played,mark){
  if(p?.schemeOutcome!=='win'||!LEVERAGE_NEW_GOALS.has(mark.goalKind))return false;
  const excerpt=String(p.schemeEvidence||'').trim();
  if(excerpt.length<6||excerpt.length>160||!testimonyCommitted(excerpt)||/听说|传闻|假如|如果|改日|明日|下旬|答应|愿意|拟|暂且|考虑|或许/.test(excerpt))return false;
  const cards=leverageInPlay(mark,played);
  if(!cards.shown||!cards.offered)return false;
  const name=dispName(mark.npc);
  return schemeSettlementRows(played).some(row=>{
    if(row.rumor||!['npc','narr'].includes(row.who)||!String(row.text||'').includes(excerpt))return false;
    const prefix=row.text.slice(0,row.text.indexOf(excerpt)).split(/[。！？；]/).at(-1)||'';
    if(/听闻|转述|听说|传闻|并未|不曾|尚未|若|如果|想要|打算/.test(prefix))return false;
    if(mark.goalKind==='favor'){
      if(mark.forgery)return false;
      return row.who==='npc'&&sameNpcName(row.name,mark.judge)&&excerpt.includes(name)&&
        /(?:撤回|撤了|免了|停了|取消|收回|不必再).{0,24}(?:召见|侍寝|承宠|名帖|赏赐|御赐|传召)/.test(excerpt);
    }
    if(mark.goalKind==='fear'){
      return (row.who==='narr'||sameNpcName(row.name,mark.npc))&&excerpt.includes(name)&&
        (INTRIGUE_PUBLIC_EMBARRASSMENT.test(excerpt)||/(?:撤回|撤了|不再).{0,18}(?:作保|担保|支持|撑腰|差事|职权)/.test(excerpt));
    }
    if(/降位|贬为|冷宫|赐死|晋封|晋位|册封/.test(excerpt))return false;
    return (row.who==='npc'&&sameNpcName(row.name,mark.npc)||row.who==='narr'&&excerpt.includes(name))&&
      leverageOverlap(mark.goalText||mark.goal,excerpt)&&
      /已|当场|亲手|就此|随即|径直|收回|撤回|撕了|递给|交给|送到|归还|还给|放了|改了|付清|请来了|认下|准了|留了/.test(excerpt);
  });
}
const INTRIGUE_PUBLIC_EMBARRASSMENT=/(?:当众|当着[^。！？；]{1,14}(?:的面|面前)|在[^。！？；]{1,12}面前)[^。！？；]{0,20}(?:认错|赔礼|道歉|改口|收回了方才[^。！？；]{0,8}话)|(?:被问得|被驳得|逼得)[^。！？；]{0,15}(?:无话可答|答不上来|哑口无言)[^。！？；]{0,16}(?:众目睽睽下退席|当众退席|在众人面前退席)|(?:当众|在众人面前)[^。！？；]{0,15}(?:无话可答|答不上来|哑口无言)[^。！？；]{0,15}(?:退席|拂袖而去|离席)/;
function contextualSchemeDefuse(lines,scheme){
  if(!scheme?.who)return false;
  let lastPlayer='',dropped=false;
  for(const row of schemeSettlementRows(lines)){
    const t=String(row.text||'');
    if(row.who==='me'){lastPlayer=t;continue}
    if(row.who!=='npc'||row.rumor||!row.name||!sameNpcName(row.name,scheme.who))continue;
    for(const sentence of t.split(/[。！？；]/)){
      if(/不(?:肯|愿|会|能)?(?:收回|撤回|撤告)|绝不|收回不了/.test(sentence)){dropped=false;continue}
      if(!testimonyCommitted(sentence)||/想|能否|答应.{0,6}再|只能.{0,5}等|愿意.{0,6}(?:改日|以后)|[？?]/.test(sentence))continue;
      if(/^(?:（[^）]*）)?(?:[^，。！？]{0,11}，)?(?:嫔妾|臣妾|本宫|我)(?:这就|当场|即刻|便|就)?(?:收回|撤回|撤了|不再追究)(?:了)?[，。\s]*$/.test(sentence.trim())
          &&/(?:指控|控告|告发|罪名|奏报|呈报).{0,8}(?:收回|撤回|撤掉|作罢)|(?:撤回|收回|撤销).{0,10}(?:指控|控告|罪名|奏报|呈报)/.test(lastPlayer))dropped=true;
    }
  }
  return dropped;
}
// A verdict is evidence in the played scene, not a fresh choice made at the farewell.
function schemeVisibleVerdict(lines,scheme){
  if(!scheme?.who)return null;
  const id=canonicalSceneWho(scheme.who)||scheme.who;
  const npc=state?.npcs?.[id]||{};
  const names=[scheme.who,id,npc.name,npc.realName].filter(Boolean);
  const ref=t=>names.some(n=>{
    const i=t.indexOf(n);if(i<0)return false;
    const before=t.slice(Math.max(0,i-8),i),after=t.slice(i+n.length);
    // The named target must be the wrongdoer, not the victim of an accusation.
    return !/(?:诬陷|陷害|栽赃给|嫁祸给|构陷|污蔑|诬告)$/.test(before)&&
      !/^(?:被(?:人|你|她|旁人)?(?:诬陷|陷害|栽赃|构陷|冤枉|污蔑)|遭|受害|受了冤|所受的冤|揭发|举报|告发|指证|查明了你)/.test(after);
  });
  const rows=schemeSettlementRows(lines).filter(r=>['npc','narr'].includes(r.who)&&!r.rumor);
  for(const row of [...rows].reverse()){
    const authority=row.who==='npc'&&(isEmperorInSave(state,row.name)||/皇后|太后/.test(row.name||''));
    const self=row.who==='npc'&&sameNpcName(row.name,scheme.who);
    const pieces=String(row.text||'').split(/(?<=[。！？；])/);
    for(const quote of [...pieces].reverse()){
      const text=quote.trim();
      if(text.length<6||text.length>160||/[？?]|听说|听闻|据说|传闻|若|倘|如果|要是|可能|并未|尚未|没有|不曾|难说|待查|再议|不一定/.test(text))continue;
      const proven=schemeSettlementResult({schemeOutcome:'win',schemeEvidence:text},[row],null,null,true)==='win';
      if(proven&&(ref(text)||self&&/(?:我|本宫|嫔妾|臣妾).{0,16}(?:承认|做手脚|伪造|调包|陷害|栽赃|授意|指使)/.test(text)))return {result:'win',quote:text,publicLoss:/当众|众人面前|众目睽睽/.test(text)};
      // Only the actual judge or witnessed narration can establish a formal finding against the case's opponent.
      const adjudicator=authority||row.who==='narr'&&/皇帝|陛下|皇后|太后|御前|奉旨/.test(text);
      if(adjudicator&&ref(text)&&/(?:罪证确凿|证据确凿|罪行属实|所告不实|指控不实|确系|确是|已查明|查实|查明|证实|定案|定罪|有罪)/.test(text)&&
          /(?:构陷|陷害|诬告|诬陷|栽赃|欺瞒|伪造|调包|造假|有罪|罪证确凿|罪行属实|定罪|处分|降位|降为|贬为|赐死|处死|收回差事|撤去差事)/.test(text))return {result:'win',quote:text,publicLoss:true};
    }
  }
  return null;
}
// 处分、被收走的东西或被揭穿的计策必须明确落在主控身上。“你揭穿了她”不能反判。
function playerLossEvidence(quote){
  const name=state?.protagonist?.name;
  const text=(name?quote.replaceAll(name,'主控'):quote).replace(/您|主控/g,'你');
  if(/[？?]|听说|传闻|未曾|不曾|并非|还未|想要|打算|恐将|或将|将要|差点|扬言|威胁|声称/.test(text))return false;
  const exposed=/(?:揭穿|拆穿|识破|看穿)了?你(?:在布局|的(?:计谋|布局|圈套|手段|伎俩|把戏))|(?:查实|证实|查明)(?:了)?是你(?:在|亲自)?(?:布局|设局|动手|指使|做的|安排|伪造)|你的(?:计谋|布局|圈套|手段|伎俩|把戏)(?:当众|当场|当面|已经|已|终于|竟|却)*(?:被|让|叫|给)[^，。！？；]{0,10}(?:揭穿|拆穿|识破|看穿)/;
  const confiscated=/(?:收走|没收|扣下|夺去|革了)了?你的(?:信物|银两|私印|册封文书|差事|腰牌|银子|印信)|你的(?:信物|银两|私印|册封文书|差事|腰牌|银子|印信)(?:已|被|遭|当面|当场|即刻|按旨|奉旨|当众)+(?:收走|没收|扣下|夺去|革了)/;
  const punished=/你(?:当众|当场|当面|因此|已|，)*(?:被|遭|受|奉旨|按旨)(?:皇帝|皇后|太后|陛下|当场|当众|当面|即刻|下旨|下令|了|，)*(?:降位|贬位|禁足|罚俸|逐出)|(?:降位|贬位|禁足|罚俸|逐出)了?你(?!的|身边|宫里)|(?:罚|将|把|命|令|着)你(?:当场|即刻|就此|立即|回宫|回殿|降|受|被|在[^，。]{1,5})*(?:降位|贬位|禁足|罚俸|逐出)|罚了?你[一二三四五六七八九十半两数0-9]+个?月的?(?:俸禄|月俸|俸银)/;
  return exposed.test(text)||confiscated.test(text)||punished.test(text);
}
function schemeSettlementResult(p,lines,intrigue=null,scheme=null,skipVisible=false){
  const visible=!skipVisible&&!intrigue&&scheme?schemeVisibleVerdict(lines,scheme):null;
  const contextual=visible?.result||(!intrigue&&contextualSchemeDefuse(lines,scheme)?'defuse':'pending');
  const result=String(p?.schemeOutcome||'').toLowerCase();
  const quote=typeof p?.schemeEvidence==='string'?p.schemeEvidence.trim():'';
  if(!/^(win|draw|lose|defuse)$/.test(result)||quote.length<6||quote.length>160)return contextual;
  const played=schemeSettlementRows(lines).filter(r=>['npc','narr'].includes(r.who)&&!r.rumor);
  // 无人揭穿的收场不能凭一段新编的旁白反推大胜。撤回或实际受损可以在收场当场发生。
  const rows=result==='win'||intrigue?played:[...played,{text:String(p?.narrative||'')}];
  const forms={
    win:intrigue?/(?:撤回|收回|不再追究|不追究|撤掉|撤了|原物归还|还给了你|答应当场照办|当场交还|正式让出|正式辞去|断了往来|不再替.{1,16}(?:说话|作保|撑腰)|正式撤回支持|宣布退出|当场交付)|(?:答应|应下|同意).{0,22}(?:放人|留下|交还|归还|撤|作罢|另择|改为|退出|不再|任命|交给)|(?:免了|留下|交给|换掉|保全了)[^。！？；]{2,24}/:/(?:承认|招认|供出|认下|证实|查实|验出|查明)[^。！？；]{0,28}(?:栽赃|诬陷|做手脚|伪造|调包|动过手脚|刻意陷害|构陷|造假|冒记)|(?:栽赃|诬陷|调包|伪造|构陷|造假)[^。！？；]{0,18}(?:已查实|当场揭穿|被拆穿|被揭穿|有据可查)|(?:证据|原簿|证词|实据)[^。！？；]{0,18}(?:当场拆穿|当面对质证实|指实|证实)[^。！？；]{0,14}(?:栽赃|改簿|伪造|陷害|调包|做手脚)/,
    defuse:/(?:收回|撤下|撤回|撤销|正式撤了|不再追究|已然作罢)[^。！？；]{0,16}(?:指控|罪名|控告|呈报|处罚|此案|此事|奏报)|(?:指控|控告|处分|案子)[^。！？；]{0,12}(?:正式撤下|已经撤回|已经撤销|就此作罢)/,
    draw:/(?:已拦住|当场拦下|确实挡住)[^。！？；]{0,18}(?:呈报|扣押|搜查|搜宫|处分|带走)|(?:证物|匣子|步摇)[^。！？；]{0,18}(?:证实并非|查明并非|原物归还|还给了你)/
  };
  if(/(?:并未|尚未|还没|没有|未能|不能|不曾|恐怕|难说|兴许|可能|差点|只怕|要是|倘若|假如|如果|若是|若真|等到|待到|等查|待查|还需|再议|今后|改日)/.test(quote))return contextual;
  const form=result==='win'&&intrigue?.goal===INTRIGUE_GOAL_CHOICES[0].title?INTRIGUE_PUBLIC_EMBARRASSMENT:forms[result];
  const calledOff=result==='win'&&intrigue?.goal===INTRIGUE_GOAL_CHOICES[1].title&&/(?:当面|当场|即刻|已经)[^。！？；]{0,16}(?:叫停|放了人|放人离开)|(?:吩咐|命|叫)[^。！？；]{0,16}(?:撤人|停手)[^。！？；]{0,14}(?:已经|这就|随即|当即)/.test(quote);
  if(result==='lose'?!playerLossEvidence(quote):!form.test(quote)&&!calledOff)return contextual;
  const qualifying=rows.some(row=>{
    const text=String(row.text||'');
    const at=text.indexOf(quote);
    if(at<0)return false;
    if(result==='win'&&intrigue?.goal===INTRIGUE_GOAL_CHOICES[0].title&&row.who==='npc'&&row.name&&!sameNpcName(row.name,intrigue.npc))return false;
    const lead=text.slice(0,at).split(/[。！？；]/).at(-1)||'';
    return !/(?:听说|听闻|传闻|并未|不曾|尚未|还没|不是|没有|不能|若|倘|如果|要是|等查|待查|须先)/.test(lead);
  });
  return qualifying?(visible&&result!=='lose'?visible.result:result):contextual;
}
function intriguePublicLoss(p,lines,roles){
  const side=p?.schemeImpactSide,quote=typeof p?.schemeImpactEvidence==='string'?p.schemeImpactEvidence.trim():'';
  if(!['attacker','defender'].includes(side)||quote.length<8||quote.length>160)return '';
  // Evidence is an observable loss, not merely a public allegation or an inferred emotion.
  const impact=/(?:当众|在众人面前|众人|众妃|盟友|同席|皇后|太后|陛下|在场诸人)[^。！？；]{0,34}(?:不再附和|不再作保|不再替|当面划清|不肯作保|撤了差事|撤销差事|撤下职权|收回差事|不再支持|拒绝支持|撤回支持|退席不再作陪|改投|退出派系|断了往来|公开撤回|公开收回|当众改口|撤回了指控)/;
  const id=roles?.[side];
  const names=id==='player'?['主控','你',state?.protagonist?.name].filter(Boolean):
    [id,state?.npcs?.[id]?.name,state?.npcs?.[id]?.realName].filter(Boolean);
  if(!names.some(name=>quote.includes(name)))return '';
  if(!impact.test(quote)||/听说|传闻|若|倘|可能|尚未|没有|还没|并未|不曾|假如/.test(quote))return '';
  return schemeSettlementRows(lines).some(row=>!row.rumor&&['npc','narr'].includes(row.who)&&row.text.includes(quote))?side:'';
}
function settleIntrigueImpact(p,lines,{attacker,defender,verifiedPublicLoss},result,power=8){
  if(result==='pending')return '';
  const side=result==='win'&&verifiedPublicLoss?'attacker':intriguePublicLoss(p,lines,{attacker,defender});
  const id=side==='attacker'?attacker:side==='defender'?defender:'';
  if(!id||typeof applyIntrigueFearLoss!=='function'||id==='player'&&result!=='lose')return '';
  const lost=applyIntrigueFearLoss(state,id,side==='defender'?power:8);
  return lost?(id==='player'?'主控':dispName(id))+' 忌惮 −'+lost:'';
}
function courtRulingQuote(npc,level){
  return level===3?dispName(npc)+'涉案已核实，即日起发落冷宫。':
    dispName(npc)+'失职已核实，即日起不得再领宫中差事。';
}
function verifiedCourtRuling(mark,played){
  const name=dispName(mark.npc);
  return played.some(r=>r.who==='npc'&&r.name&&sameNpcName(r.name,mark.judge)&&
    r.text.split(/(?<=[。！？；])/).some(t=>{
      if(!t.includes(name)||!testimonyCommitted(t)||/(?:暂且|再议|再问|再查|我会考虑|待查|暂不|不得.{0,3}发落|不予)/.test(t))return false;
      return mark.level===3?/(?:即日起|即刻|今起|朕命|着|押|送|迁|打入|发落).{0,16}冷宫/.test(t):
        /(?:不再|不得|不准|免去|撤去|撤了|收回|褫夺).{0,18}(?:领差|差事|掌事|职权)/.test(t);
    }));
}
function dialogueLayoutGoal(mark){
  if(mark.judge&&(mark.courtRuling||mark.forgery)&&mark.level>=2)return {purpose:mark.level===3?'exile':'office'};
  if(mark.goalKind==='help')return {purpose:'story'};
  if(mark.goalKind==='fear'||mark.goalKind==='favor')return {purpose:mark.goalKind};
  return {purpose:layoutTextPurpose(mark.goal,state,mark.npc)};
}
// 六宫暗流自行审结时保留原处分和降值，主控凭把柄求御裁只执行指定的处分。
function applyVerifiedCourtImpact(mark){
  const decision=applyCourtDisposition(mark);
  if(!decision)return '';
  const n=state.npcs[mark.npc],backup=Math.max(0,Math.min(3,Number(mark.evidenceCount)||0));
  n.favor=clamp01_100((Number(n.favor)||0)-[0,4,8,15][mark.level]-backup);
  const loss=applyIntrigueFearLoss(state,mark.npc,[0,4,12,25][mark.level]+backup*2);
  return decision+(loss?'｜忌惮 −'+loss:'');
}
function applyCourtDisposition(mark){
  const n=state.npcs?.[mark.npc];
  if(!n||!npcLifeEligible(mark.npc,n)||mark.level<2)return '';
  n.courtOfficeBar=true;
  giveUpCourtFeast(state,mark.npc);
  if(n.lifeArc)delete n.lifeArc.office;
  if(mark.level===3){
    n.status='冷宫幽禁';
    if(n.spy?.active){n.spy.active=false;n.spy.ended='冷宫幽禁'}
    for(const f of state.factions||[]){
      if(factionNpcKey(state,f.leader)===mark.npc){f.defunct=true;f.step='';}
      pruneFactionMembers(f,state);
    }
    for(const sc of state.schemes||[])if(sc.who===mark.npc&&ordinaryScheme(sc)&&!sc.response&&!sc.done)shelveOrdinaryScheme(sc);
  }
  return dispName(mark.npc)+(mark.level===3?' · 发落冷宫':' · 不再领差');
}
function intrigueVerdictPrompt(intrigue){
  if(intrigue?.forgery&&LEVERAGE_NEW_GOALS.has(intrigue.goalKind))return '伪件实际亮出后才能谈成败；败露需当场查实。按固定目标「'+intrigue.goal+'」核对实际结果。'+intrigueGoalRule(intrigue.goal,intrigue.goalKind)+'伪件不是真证，不作降位、定罪、撤差的直接凭据。';
  if(intrigue?.forgery)return '这是伪造的材料，不是已查证的罪证。未亮出不能胜也不能败。亮出后，明确拆穿须引用当场对这一件材料的核验；只有怀疑时不算败露。一级看是否当众让目标失了体面；二级只认皇帝亲口指名、正式收回差事。有结果才结算，不在散场临时加裁断。';
  if(intrigue?.courtRuling)return '只有'+intrigue.judge+'当场指名、正式下令，且处置达成本场目标，才可写 win 并引用实际台词。主控本人已被揭穿或受罚才用 lose。允诺再查或私下同情不算。';
  return intrigue
    ? '这是主控主动布局，攻方是主控，守方是「'+dispName(intrigue.npc)+'」。本场固定目标是「'+intrigue.goal+'」。win 只在该目标已经做到时用，不能换目标。'+(intrigueGoalRule(intrigue.goal,intrigue.goalKind)||'不认仅答应改日再议。')+'draw 是目标已被挡下；lose 是主控遭反咬并实际受损（能当场查实主控在布局也用 lose）；未解决用 pending。'
    : '这是 NPC 对主控发难，攻方是对手，守方是主控。win 是前文已经查实或有人承认她的布置；defuse 是明确撤回指控或处分；draw 是明确拦下眼前的一步；lose 是对方得手，处罚或损失已经执行；其余用 pending。';
}
function shelveOrdinaryScheme(sc,at=xunSerial(state.time)){
  if(sc.response)return; // 已预警的案件在旬末统一结案，包括发难者中途退场。
  const now=xunSerial(state.time);
  sc.done=true;sc.stage='已了';sc.result='shelved';sc.clueShown=true;
  sc.pausedAt=at;sc.resolvedTurn=Math.max(0,(Number(state.turn)||0)-Math.max(0,now-at));
  const plot=(state.plots||[]).find(p=>p.id===sc.id||p.schemeId===sc.id);
  if(plot){
    plot.stage='已作废';plot.latest=null;plot.dueText='';
    plot.note='当面交锋未定胜负，此事暂且搁下，不会再强制弹出。';
  }
}
function deferSchemeAfterScene(sc){
  if(!sc||sc.done)return;
  if(ordinaryScheme(sc)){shelveOrdinaryScheme(sc);return}
  const now=xunSerial(state.time);
  sc.stage='布子';sc.result='pending';sc.firedTurn=null;sc.clueShown=true;
  sc.pausedAt=now;sc.fireAt=now+2; // 保留原暗流，下旬不兜底扣罚，不立刻重演原来的发难。
  const plot=(state.plots||[]).find(p=>p.id===sc.id);
  if(plot){
    plot.stage='进行中';plot.latest=sc.fireAt;plot.dueText=serialTimeText(sc.fireAt);
    plot.note='这次交锋没有定论，原事仍未了。';
  }
}
function resolveSchemeByModel(sc,result){ // 只为命途专案和旧档中已经演出的场景收口，不能覆盖宫务待办。
  if(!sc||sc.done||sc.response)return;
  const r=/^(win|draw|lose|defuse)$/.test(String(result||''))?String(result):'draw';
  sc.done=true;sc.stage='已了';sc.result=r;sc.resolvedTurn=state.turn;
  if(r==='lose')sc.loss=schemeDefeat(sc);
  const plot=(state.plots||[]).find(p=>p.id===sc.id);
  if(plot){
    plot.stage='已兑现';
    plot.note=(plot.note?plot.note+'；':'')+`已了：${schemeOutcomeText(r)}`;
  }
  chronicleAdd(`暗流「${sc.who}」：${sc.methodName||sc.aim||'出手'}——${schemeOutcomeText(r)}`);
  npcMemoryAdd(sc.who,`对主控使了${sc.methodName||sc.aim||'手段'}——${schemeOutcomeText(r)}`);
  if(Array.isArray(state.factions))for(const f of state.factions)recalcFactionAttitude(f); // 这一手已当面发作：态度当旬就翻，别留在「观望」
  try{if(sc.mainLine)mainLineOnScheme(sc,r)}catch(e){console.warn('[命途] 发难结账失败',e)}
}
function applySchemeOutcome(sc,result,opt){ // result: win 挫败 / draw 勉强挡下 / lose 得手 / defuse 提前化解
  if(!sc||sc.done||ordinaryScheme(sc))return [];
  const sev=sc.severity||1;let ch=[];
  if(result==='win'){
    ch.push(`暗流挫败：${sc.who}的布置败露`);
    ch.push(_schemeRel(sc.who,-(8+3*sev)));
    ch.push(_schemeAttr('忌惮',7+2*sev));
  }else if(result==='defuse'){
    ch.push(`暗流化解：你抢先按住了${sc.who}的手`);
    ch.push(_schemeRel(sc.who,-(5+2*sev)));
    ch.push(_schemeAttr('忌惮',2));
  }else if(result==='draw'){
    ch.push('暗流·勉强挡下');
    ch=ch.concat(applySchemeCost(sc,0.5));
    ch.push(_schemeRel(sc.who,-2));
  }else{
    ch.push('暗流·得手');
    ch=ch.concat(applySchemeCost(sc,1));
  }
  sc.done=true;sc.stage='已了';sc.result=result;sc.resolvedTurn=state.turn;
  const plot=(state.plots||[]).find(p=>p.id===sc.id);
  if(plot){
    plot.stage='已兑现';
    plot.note=(plot.note?plot.note+'；':'')+`已了：${result==='lose'?'对方得手':(result==='draw'?'勉强挡下':(result==='defuse'?'提前化解':'对方布置败露'))}`;
  }
  chronicleAdd(`暗流「${sc.who}」：${sc.methodName||sc.aim||'出手'}——${schemeOutcomeText(result)}`);
  npcMemoryAdd(sc.who,`对主控使了${sc.methodName||sc.aim||'手段'}——${schemeOutcomeText(result)}`);
  try{if(sc.mainLine)mainLineOnScheme(sc,result)}catch(e){console.warn('[命途] 发难结账失败',e)}
  return ch.filter(Boolean);
}

/* ============================================================ 宫中派系（Factions）
   前端管“谁在何时走哪一步”：每 2—4 旬由一派走一步，落成剧情账的一条；
   模型只负责演这一步的痕迹与到期清算，态度、实力、成员变动只经 statePatch.factions 回写。
   派系不是独立剧情通道：它的每一步都必须落到具体的人、物、差事上。 */
const FACTION_ATTITUDES=['盟友','拉拢','观望','压制','敌对'];
const FACTION_STANCES=['主和','主宠','观望','强硬','清流'];
const FACTION_MOVE_GAP=1; // 同一派两次出手至少隔 1 旬（不连旬即可再走）
/* 派系动作库：每一招都是一场有场合、有在场者、有关键物/信息、要主控当场给答复的戏。
   step=这一步怎么落地（写进派系"当前一步"与剧情账 note）；next=兑现那一场必须交出的东西；esc=升级发难（压制/敌对得手后启用，才是真刀真枪） */
const FACTION_MOVES={
  盟友:[
    {kind:'speak',title:'替你说话',line:'支线',goal:'把你从一桩是非里摘出来',step:'皇后宫中问起近日一桩闲话，涉及你名下的人，她在众人开口前先把话接过去，三两句把事引到旁人头上，回头只字不提',next:'当面向她道谢，或记一份人情'},
    {kind:'share',title:'递个消息',line:'支线',goal:'让你早一步知道风向',step:'她的心腹宫女借送花的由头来，压低声音说：尚宫局下月要裁撤几处份例，名单里有你宫里，让你早做打算，说完就走，不留名',next:'回赠一份谢礼，或据此提前布置'},
    {kind:'cover',title:'替你兜一件事',line:'支线',goal:'免你一处短处',step:'你宫里上月领的料子对不上数，内务府要查，她派人来把单子揽过去，说是她家借去用了忘了记账，替你抹平',next:'登门致谢，这份人情记在账上'},
    {kind:'hand',title:'借你人手',line:'支线',goal:'替你补一处缺',step:'听说你宫里掌事姑姑病了，她把自家得用的嬷嬷连人带铺盖送来，说用几日再还，嬷嬷进门就动手归置，嘴上严得很',next:'用好此人，或婉拒送还'},
    {kind:'warn',title:'递一句祸事',line:'支线',goal:'让你躲过一发暗箭',step:'她借看戏的由头邀你同席，散了场在廊下“随口”说：近来有人把你的诗字拓了样去，你且留神那人要拿它做什么，说完登轿就走',next:'查出拓样落在谁手里、要做什么'},
    {kind:'intro',title:'引荐一条路',line:'支线',goal:'给你递一个用得着的人',step:'她做东请吃茶，席间“恰好”有位太医院的旧识女官在座，她当着你的面夸你勤奋好学，把话头递到那位女官面前',next:'接住话头，与那人搭上关系'},
    {kind:'voice',title:'御前递你名字',line:'支线',goal:'让你在御前露一回脸',step:'帝在御苑随口问起近来的诗会，她在旁边答得自然，说那日夺魁的正是你，还背得出你一句诗，帝记住了你的名字',next:'御前若有召见，接住这阵风'},
    {kind:'shield',title:'替你挡一场问话',line:'支线',goal:'免你被当众盘问',step:'太后宫里传你去问话，她抢先一步到了，坐在下手替你答了三两句，话说得圆，太后摆摆手让你回去，她留下接着伺候',next:'记下这份相护，寻机相还'}
  ],
  拉拢:[
    {kind:'invite',title:'递帖相邀',line:'支线',goal:'把你拉到她这一边',step:'她的心腹宫女亲自来递帖子，说她家主子新得了前朝的古琴谱，知道你懂琴，请你过宫一起参详——谱子摊开，茶也沏了，就等你坐下',next:'赴约或回绝，都须有个说法'},
    {kind:'gift',title:'节礼探意',line:'支线',goal:'先卖你一份人情',step:'节礼单子上多出一盒澄心堂的旧墨，附一张字笺只写“物赠识者”，东西不轻不重，恰是你正寻的物件，宫里人人都看见抬进了你门',next:'收或退，收了怎么还礼'},
    {kind:'praise',title:'帝前美言',line:'支线',goal:'让你欠她一句',step:'帝前说起六宫近况，她顺口提了你一句，不夸容貌不夸宠，单说你抄经抄得用心，话说得淡，却恰好让该听见的人都听见',next:'谢她，或装作不知'},
    {kind:'lend',title:'荐人帮衬',line:'支线',goal:'在你身边安一只眼',step:'她说自家有位绣活极精的嬷嬷闲置着，执意荐到你宫里帮衬，人来了手脚麻利，嘴也甜——只是眼睛总往你的书案上瞟',next:'用她、防她，或找个由头退回去'},
    {kind:'copart',title:'邀你合办一桩事',line:'支线',goal:'把你们绑在一件事上',step:'中宫命各宫协办一件节礼，她来寻你合伙：她出银子你出主意，做成了六宫都看得见，做砸了也是你俩一起担',next:'应或不应，应了怎么分工'},
    {kind:'dinner',title:'私设小宴',line:'支线',goal:'在私下与你交底',step:'她宫里小厨房做了几样南边的菜，请你去尝，席上没旁人，酒过三巡她忽然说“宫里太冷，想寻个能说话的人”，眼睛看着你',next:'接她的话，或把话岔开'},
    {kind:'trade',title:'拿消息换交情',line:'支线',goal:'用一条有用的消息套牢你',step:'她遣人来，说知道你要找的那味药材哪里有，可以告诉你——但请你下回御前献艺时，替她带一句话给帝',next:'换或不换，带了话就要担干系'},
    {kind:'favor',title:'替你料理小事',line:'支线',goal:'让你欠一份说不出口的人情',step:'你上月托人办的一件事，办成了，来回报的却是她宫里的小太监，说“我家主子顺手帮了把”——你从没告诉过她你在办这事',next:'这份人情认还是不认'}
  ],
  观望:[
    {kind:'probe',title:'探你口风',line:'支线',goal:'看清你站哪边',step:'她宫里的人来给你送时令果子，坐下不走，绕来绕去问你“前儿宴上那桩事，你觉得皇后处置得可公？”——问的是旧事，听的是你的立场',next:'给一句答话，答成什么样都是把柄'},
    {kind:'seat',title:'席上试你',line:'支线',goal:'看你在人前怎么接话',step:'在人多的一处，她当着半席的人把一件要你露本事的差事递到你面前：“妹妹才学最好，何不即席一首给大家助兴？”满席都放下筷子看你',next:'应或不应，应了成不成'},
    {kind:'word',title:'借话探路',line:'支线',goal:'试你会不会顺着往下问',step:'她在御花园与你“偶遇”，叹一句“这园子里的花，开得太好的都先被折了”，说完看你一眼，看你接不接、怎么接',next:'接话探她底细，或装听不懂'},
    {kind:'watch',title:'袖手看你的热闹',line:'支线',goal:'看清你的斤两',step:'有人当面对你发难时，她就在旁边坐着，不帮也不踩，只看你怎么拆——散场时她的宫女来递了杯茶，说“我家主子请你润润口”',next:'事后探她的口风'},
    {kind:'ask',title:'请你评一件东西',line:'支线',goal:'借物试你的眼界与立场',step:'她拿出一件新得的器物请你掌眼，是一方前朝的砚——她真正想问的不是砚，是你懂不懂、识不识货、背后有没有高人',next:'评或不评，评到什么分寸'},
    {kind:'cold',title:'刻意冷落',line:'支线',goal:'试你的耐性',step:'接下来几场场合她都对你视而不见：请安时不答你的话，宴上不与你的目光相接，连你宫里的人去领东西都被晾着',next:'沉住气，或主动去破局'},
    {kind:'maid',title:'透过下人打听',line:'支线',goal:'摸清你的底',step:'你的宫女回来学舌：她宫里的掌事姑姑借借针线的由头，把你宫里几人的来历、月钱、谁管着钥匙，问了个遍',next:'处置这个漏风的口子'},
    {kind:'invite2',title:'邀你同路',line:'支线',goal:'制造独处试探你',step:'去请安的路上她“恰好”与你同路，轿子并着走了一程，说了些天气衣裳的闲话，临分手忽然问：“你说这宫里，什么人最靠得住？”',next:'答她一句，答多答少都是表态'}
  ],
  压制:[
    {kind:'hold',title:'扣住门下的人',line:'敌对',goal:'逼你当众让一步',step:'内廷排练散后，她把你宫里领唱的宫女留下，叫她明日也来给自己排曲。宫女回头等你答应',next:'当场表态，决定要不要为了此事翻脸'},
    {kind:'rank',title:'座次挪位',line:'敌对',goal:'让六宫看见你被挪了位子',step:'宴席开席，引座的太监把你往末席领，说席单就是这么排的——满殿的目光跟着你一路走到最下首，挑不出错，又明明白白是羞辱',next:'当场忍下或寻机翻回来'},
    {kind:'swap',title:'换你掌事',line:'敌对',goal:'让你宫里少一个得用的人',step:'一纸调令，你宫里得力的掌事姑姑被“借调”去尚宫局帮差，换来个眼生的，问你什么都摇头说不知道',next:'把人弄回来，或驯服这个新来的'},
    {kind:'warn',title:'捎话敲打',line:'敌对',goal:'让你自己收敛',step:'赏菊宴散后，她宫里的嬷嬷堵住你的轿子，皮笑肉不笑地学她家主子的话：“年轻人风头太盛，仔细闪了腰”——说完福一福就走',next:'忍、顶回去，或记下这一笔'},
    {kind:'cut',title:'抢你的差事',line:'敌对',goal:'让你空忙一场',step:'你备了半月的节礼花样，呈上去的却是她的——你的花样怎么会到她手里，经手的太监只说“小的只管递匣子”',next:'当众决定是否拿新花样与她竞争，或退出这门差事'},
    {kind:'withdraw',title:'当众收回引荐',line:'敌对',goal:'逼你当众让一步',step:'众人请安时，她当面收回给你的引荐，要你从正殿侧门退席。被她引荐来的人还在等你表态',next:'当场表态，决定要不要为了此事翻脸'},
    {kind:'block',title:'断你一条门路',line:'敌对',goal:'让你求人无门',step:'你托人往宫外递的家书被退回来，说近来宫门查得严；替你递了两年信的那个小太监，忽然被调去了浣衣局',next:'另寻门路，或查是谁打的招呼'},
    {kind:'snub',title:'抢你的风头',line:'敌对',goal:'让你备的场子替她做嫁衣',step:'你苦练了一旬准备在节宴上献的艺，她却抢先一步演了同题的曲目，演得还不差——你的节目再上去，就成了拾人牙慧',next:'临场换节目，或硬着头皮比一场'},
    {kind:'rule',title:'借规矩挑错',line:'敌对',goal:'用礼制拿捏你',step:'尚宫局的女官来“提点”你：你上月请安时用的帕子颜色逾了位份的规矩，按例要申饬——规矩是真的，挑这时候提也是真的',next:'认罚或翻查旧例驳回去'},
    {kind:'esc_seat',title:'esc·宴上发难',line:'敌对',esc:true,goal:'当众让你下不来台',step:'她在节宴上借着酒意当众问你一句：“听闻你才人妹妹前儿那首咏菊诗，是抄了前人的集子？”满殿安静下来，连帝后都抬了头',next:'当场自证，或让她这句话成为众矢之的'},
    {kind:'esc_proof',title:'esc·拿实证说话',line:'敌对',esc:true,goal:'用一件实物钉死你',step:'她当着众人的面，命人呈上一方“你赏出去的”香囊，说这里头的东西逾了制——香囊确实出自你宫，里头的料却是谁换的',next:'当众拆开对质，揪出换药的人'},
    {kind:'esc_order',title:'esc·借上命夺差',line:'敌对',esc:true,goal:'让中宫亲口削你的事',step:'中宫忽然传你，说有人举荐你协办万寿节的差事“年轻担不起”，要收回成命——旨意是真的，举荐的人站在皇后身侧',next:'在中宫面前把事接稳，或体面认下'},
    {kind:'esc_ally',title:'esc·逼你站队',line:'敌对',esc:true,goal:'当众逼你表态',step:'她在几位高位妃嫔都在的场合，笑吟吟地问你：“方才那桩事，我与众位姐姐意见不合——才人妹妹说，谁对？”答谁都得罪另一边',next:'答出一番两边都挑不出错的话，或把话推回去'}
  ],
  敌对:[
    {kind:'rumor',title:'放话毁名',line:'敌对',goal:'把你往不安分上引',step:'这两日六宫都在传：你宫里夜夜灯火到三更，说是描花样子，谁知道在绣什么见不得人的东西——传得有鼻子有眼，源头却摸不着',next:'止住谣言，或查出源头反打'},
    {kind:'cut',title:'截你机会',line:'敌对',goal:'让你连御前的门都摸不着',step:'帝前传召精通琴艺的妃嫔伴驾，名单拟的是你，去的人却成了她——尚宫局说临时的旨意，谁也不知道旨意从哪儿来',next:'查证这道旨意，把机会夺回来'},
    {kind:'turn',title:'挑你身边的人',line:'敌对',goal:'在你身边埋一颗子',step:'你宫里最机灵的小宫女近来手头阔绰得反常，新簪子、新鞋；你一问，她跪下哭着说没做什么，就是替人抄了两回书',next:'处置这颗子，或反用她递假消息'},
    {kind:'break',title:'坏你的心血',line:'敌对',goal:'让你一场辛苦归零',step:'你备了十日的绣样，临呈前一夜被人浸了水，颜色晕成一团；守夜的太监说没听见动静，窗纸却破了个指节大的洞',next:'补救或重做，查出是谁伸的手'},
    {kind:'expose',title:'揭你的私隐',line:'敌对',goal:'让六宫拿你的家世嚼舌',step:'宫人们嚼起你父兄的旧事，说你家门当年如何如何——这话只可能从你递回府的家书里漏出去，而你的家书两个月前丢过一封',next:'找回那封家书，堵住传话的人'},
    {kind:'isolate',title:'拉人孤立你',line:'敌对',goal:'让你在这宫里没人说话',step:'这月三场聚会，两场你没接到帖子，接到的第三场到场才发现日子记错了——不是你记错，是帖子上的日子被改过',next:'破局重入她们的圈子，或另起炉灶'},
    {kind:'steal',title:'夺你的窗口',line:'敌对',goal:'抢在你前头固宠',step:'帝翻了你的牌子——又被她“病中惊梦”截了去，敬事房的太监一脸为难，说她的宫女哭到了御前',next:'咽下这口气，或让帝知道这梦病得蹊跷'},
    {kind:'plant',title:'栽一件小物',line:'敌对',goal:'在你的地方放见不得人的东西',step:'你宫里“搜”出一双男子的鞋——搜宫的由头是有人举报你私相授受。鞋是新的，码是宫外的，可它是从你床底下翻出来的',next:'当场洗清，反查出塞鞋的人'},
    {kind:'proxy',title:'驱低位使坏',line:'敌对',goal:'借刀给你添恶心',step:'低位的小妃嫔开始处处学你：你穿什么她穿什么，你献什么她隔日也献什么，还在人前说“才人妹妹教得好”——她背后站着谁，人人心里有数',next:'处置这个马前卒，或点给主使她看'},
    {kind:'family',title:'拿你家人说事',line:'敌对',goal:'用你的软肋拿捏你',step:'她宫里来“探病”的嬷嬷拉着你的手说了半天你娘身子不好、你弟弟读书不用功——每句都是关心，每句都是刀子',next:'把家人的事捂住，或让她够不着'},
    {kind:'esc_trial',title:'esc·当面对质',line:'敌对',esc:true,goal:'把一桩旧事翻到人前',step:'她把一桩压了数月的旧事当着帝后的面翻出来，人证物证各备了一份，请帝后“评个是非”——那桩事你真的沾过边',next:'在帝后面前把这件事说清楚，全身而退'},
    {kind:'esc_lever',title:'esc·把柄要挟',line:'敌对',esc:true,goal:'逼你交一件东西或退一场事',step:'她单独请你吃茶，屏退左右，推过来一封信——信里是你不想让人看见的东西。她说：不是要你命，是要你下月那场比试，称病',next:'答应她、骗过她，或把信夺回来'},
    {kind:'esc_frame',title:'esc·实证构陷',line:'敌对',esc:true,goal:'让证人当堂翻供',step:'一个本该死了心的小太监忽然当堂翻供，说受你指使做过见不得人的事，连时辰地点都说得有鼻子有眼——他袖子里有人塞的银子',next:'当庭拆穿翻供，让塞银子的人现形'},
    {kind:'esc_banquet',title:'esc·宴上夺彩',line:'敌对',esc:true,goal:'在你露脸的场子踩死你的节目',step:'你备了半旬的献艺成了全宴的彩头——因为她在开宴前“无意”把你的节目透给了所有要献艺的人，人人都有了准备，你的成了最不出挑的那个',next:'临场拿出压箱底的东西翻回来'}
  ]
};
/* 派系账的 note 初值是前端从 FACTION_MOVES 排的底本（她打算这么做），这一旬才开始落地。
   底本不能当成「前情」讲给玩家，也不能当成「上回已经演过」喂给模型——否则戏还没开演，前情先编完了。 */
const FACTION_PLAN_STEPS=(()=>{const out=[];Object.keys(FACTION_MOVES).forEach(k=>(FACTION_MOVES[k]||[]).forEach(m=>{if(m&&m.step)out.push(String(m.step))}));return out})();
function isFactionPlanNote(t){
  const x=String(t||'').trim();
  if(!x)return false;
  return FACTION_PLAN_STEPS.some(s=>s===x||s.startsWith(x));
}
function factionNpc(name){
  if(!state||!name)return null;
  const npcs=state.npcs||{};
  return npcs[name]||Object.values(npcs).find(n=>n&&(n.name===name||n.realName===name))||null;
}
function factionInScene(fid,text){ // 本场是否真有这一系的人：派系账的底本还没落地时，正文对不上就不拿它当本场标题
  const f=((state&&state.factions)||[]).find(x=>x&&x.name===fid);
  if(!f)return true;
  const toks=[f.name,String(f.name||'').replace(/一系$/,'').replace(/·.*$/,''),f.leader,...(f.members||[])];
  const ln=factionNpc(f.leader);
  if(ln&&ln.realName)toks.push(ln.realName);
  const blob=String(text||'');
  return toks.filter(t=>t&&String(t).length>1).some(t=>blob.includes(String(t)));
}
function factionMemberRank(name,s){ // 一个人物的位份排序：认称谓也认本名；0＝未定位份
  const npcs=((s||state||{}).npcs)||{};
  const n=npcs[name]||Object.values(npcs).find(x=>x&&(x.name===name||x.realName===name));
  return n?rankScoreOf(n.rank):0;
}
function pruneFactionMembers(f,s){ // 尊卑不许倒置：帝、太后、皇后不入派系，位份高于领袖的也不算成员
  if(!f||!Array.isArray(f.members))return f;
  const npcs=((s||state||{}).npcs)||{};
  const npcOf=nm=>npcs[nm]||Object.values(npcs).find(x=>x&&(x.name===nm||x.realName===nm));
  const ls=f.leader?factionMemberRank(f.leader,s):0;
  const seen=new Set();
  const drop=nm=>{const n=npcOf(nm);if(n&&n.faction===f.name)n.faction=''}; // 清掉错挂的归属，重载时不再被反推回来
  f.members=f.members.map(x=>String(x||'').trim()).filter(nm=>{
    if(!nm||nm===f.leader||seen.has(nm))return false;
    seen.add(nm);
    if(npcOf(nm)?.dead){drop(nm);return false}
    if(/皇帝|皇上|太后|皇后/.test(nm)){drop(nm);return false}
    const sc=factionMemberRank(nm,s);
    if(sc>0&&ls>0&&sc>ls){drop(nm);return false}
    return true;
  }).slice(0,12);
  return f;
}
function factionRelValue(who,s){
  if(!who)return null;
  const rels=((s||state||{}).relationships)||{};
  const r=rels[who];
  if(r==null)return null;
  const v=(r&&typeof r==='object')?Number(r.value):Number(r);
  return Number.isFinite(v)?v:null;
}
function factionRelLine(f){ // 派系对你的数值化交代：只给一个关系值（首领×0.6＋相识成员均值×0.4，另有实力表）；明细不逐项列出
  if(!f||f.defunct)return '';
  const mix=factionRelMix(f);
  return mix==null?'关系未明':`关系 ${mix}`;
}
function factionRelMix(f){ // 派系对主控的关系值：首领六成、相识成员均值四成；首领无账全看成员，成员无账全看首领
  if(!f)return null;
  const lv=factionRelValue(f.leader);
  const mem=(f.members||[]).map(m=>factionRelValue(m)).filter(v=>v!=null);
  const avg=mem.length?mem.reduce((a,b)=>a+b,0)/mem.length:null;
  let base=null;
  if(lv==null&&avg==null)return null;
  else if(lv==null)base=avg;
  else if(avg==null)base=lv;
  else base=lv*0.6+avg*0.4;
  const ev=factionHostileEvidence(f); // 真动过手的关系值要见血：账面再好也压下去
  const hit=ev.near*18+Math.max(0,ev.mid-ev.near)*4;
  return Math.max(-100,Math.min(100,Math.round(base-hit)));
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
function npcFearOf(n,id=''){
  if(!n)return 0;
  const stored=n.fear;
  if(stored!==null&&stored!==undefined&&stored!==''&&Number.isFinite(Number(stored)))return clamp01_100(Number(stored));
  return isRoyalFearNpc(n,id)?100:legacyNpcFearDefault(n,id);
}
function factionNpcKey(s,name){
  if(!name)return '';
  const npcs=s.npcs||{};
  return Object.prototype.hasOwnProperty.call(npcs,name)?name:
    Object.keys(npcs).find(id=>npcs[id]&&(npcs[id].name===name||npcs[id].realName===name))||'';
}
function factionPowerOf(f,s=state){
  if(!f||!s)return 0;
  if(f.fearDissolution)return f.fearDissolution.power;
  const me=s.protagonist||{}, myName=String(me.name||'主控').trim();
  const seen=new Set();
  let total=0, player=false;
  [f.leader,...(f.members||[])].forEach((name,i)=>{
    if((i===0&&f.player)||name===myName||name==='player'){
      if(!player)total+=clamp01_100(Number((me.attributes||{})['忌惮'])||0);
      player=true;return;
    }
    const id=factionNpcKey(s,name), n=(s.npcs||{})[id];
    if(!n||n.dead||/薨|病逝|殁/.test(String(n.health||n.state||''))||seen.has(id))return;
    seen.add(id);total+=npcFearOf(n,id);
  });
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
    f.defunct=true;
    f.fearDissolution={power:f.power,at:xunSerial(s.time||{}),rival:!f.player&&f!==own};
    factionClearStep(f);
    f.stepNow=null;f.stepNext='';f.stepGoal='';
    for(const p of s.plots||[])if(p?.stage==='进行中'&&p.factionId===f.name){
      p.stage='已作废';p.note='该派系已瓦解，不再推进';p.touch=f.fearDissolution.at;
    }
    for(const n of Object.values(s.npcs||{}))if(n&&n.faction===f.name)n.faction='';
    const note=`实力降至 ${f.power}，低于 50，已瓦解`;
    f.notes=[...(f.notes||[]),{xun:s.time?fmtTime(s.time):'',text:note}].slice(-4);
    if(s===state&&s.time)chronicleAdd(`${f.name}：${note}`);
    defeated.push(f);
  }
  return defeated;
}
function applyIntrigueFearLoss(s,id,amount){
  if(!s||!id)return 0;
  const loss=Number(amount);
  if(!Number.isFinite(loss)||loss<=0)return 0;
  const n=id==='player'?null:(s.npcs||{})[factionNpcKey(s,id)];
  if(id!=='player'&&(!n||n.dead))return 0;
  const at=s.protagonist?.attributes;
  if(id==='player'&&!at)return 0;
  const before=n?npcFearOf(n,id):Number(at['忌惮'])||0;
  const after=n?clamp01_100(before-Math.round(loss)):before-Math.round(loss);
  if(n)n.fear=after;
  else{at['忌惮']=after;checkCourtStanding(s)}
  recalcFactionPower(s);
  return before-after;
}
function uniqueFactionName(base,s=state){
  const names=new Set((s.factions||[]).map(f=>f.name));
  if(!names.has(base))return base;
  let i=2;
  while(names.has(base+'·'+i))i++;
  return base+'·'+i;
}
function playerFactionName(){ // 系名不能与已有的撞：先取所居宫殿，再退到姓氏
  const me=(state&&state.protagonist)||{};
  const taken=new Set(((state&&state.factions)||[]).map(f=>f&&f.name));
  const cands=[];
  const home=String((typeof Game!=='undefined'&&Game.homeLocation)?Game.homeLocation():'');
  const m=home.match(/^([^殿宫阁轩堂斋楼]{1,9}[殿宫阁轩堂斋楼])/);
  if(m)cands.push(m[1]+'一系',m[1]+'主位');
  cands.push(String(me.name||'主控').charAt(0)+'氏一系');
  for(const c of cands)if(c&&!taken.has(c))return c;
  let base=cands[0]||'本宫一系',i=2;
  while(taken.has(base+i))i++;
  return base+i;
}
function maybeNewNpcFaction(){ // 每年：位至嫔以上、尚未入别的系的旧人，可能另立门户
  if(!state)return null;
  if((state.turn||0)<6)return null; // 刚入宫不折腾
  const year=Number(state.time&&state.time.year)||1;
  if(Number(state.lastFactionYear)>=year)return null;
  state.lastFactionYear=year;
  const live=(state.factions||[]).filter(f=>f&&!f.defunct);
  if(live.length>=5)return null; // 在世最多五系
  if(Math.random()>=0.4)return null;
  const cands=[];
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];if(!n||!n.known)continue;
    if(/皇帝|皇上|太后|皇后/.test(id))continue;
    if(rankScoreOf(n.rank)<rankScoreOf('嫔')||npcFearOf(n,id)<FACTION_DISSOLVE_BELOW)continue;
    if(n.dead||/薨|病逝|殁/.test(String(n.health||n.state||'')))continue;
    if(/幽禁|冷宫|禁足|逐出|出家/.test(String(n.status||'')))continue;
    const joined=(state.factions||[]).some(f=>f&&!f.defunct&&(f.leader===id||(f.members||[]).includes(id)||(f.members||[]).includes(n.name)));
    if(joined)continue;
    if((relValueOf(id)||0)<=-20)continue;
    cands.push(id);
  }
  if(!cands.length)return null;
  cands.sort((a,b)=>rankScoreOf((state.npcs[b]||{}).rank)-rankScoreOf((state.npcs[a]||{}).rank));
  const id=cands[0],n=state.npcs[id];
  const trait=normalizePersona((n.profile||{}).traits||[]).join('');
  const stance=/好胜|骄矜|果决|执拗|清傲/.test(trait)?'强硬':(/温厚|柔婉|淡泊/.test(trait)?'主和':'观望');
  const v=relValueOf(id);
  const f={name:uniqueFactionName((String(n.realName||n.name||'某').charAt(0)||'某')+'氏一系',state),leader:id,stance,
    goal:wlPick(['自立门户，不再看人脸色','把人手拢住，好在六宫里说得上话','与中宫别一别苗头']),
    power:factionPowerOf({leader:id,members:[]},state),attitude:factionAttitudeFrom(v,stance),
    members:[],step:'',stepLine:'支线',stepGoal:'',lastMove:0,lastMoveKind:'',
    notes:[{xun:fmtTime(),text:'自立一系'}],defunct:false};
  state.factions.push(f);
  n.faction=f.name;
  chronicleAdd((n.name||id)+'自立一系：'+f.name);
  addPending((n.name||id)+'自立一系，六宫格局有变；宜探她站哪一边');
  return f;
}
function sanitizeFaction(raw,s){
  if(!raw||typeof raw!=='object')return null;
  const name=String(raw.name||'').trim().slice(0,20);
  const leader=String(raw.leader||'').trim().slice(0,20);
  if(!name&&!leader)return null;
  const me=s&&s.protagonist;
  const out={
    name:name||leader+'一系',
    leader,
    player:!!(raw.player||(me&&leader&&leader===me.name)), // 主控自领的一系：读档后仍要认得出来
    stance:FACTION_STANCES.includes(raw.stance)?raw.stance:'观望',
    goal:String(raw.goal||'').slice(0,40),
    power:0,
    attitude:FACTION_ATTITUDES.includes(raw.attitude)?raw.attitude:'观望',
    members:Array.isArray(raw.members)?raw.members.map(x=>String(x)).filter(Boolean).slice(0,12):[],
    step:String(raw.step||'').slice(0,90),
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
    const v=factionRelValue(out.leader,s);
    out.attitude=factionAttitudeFrom(v,out.stance);
  }
  return out;
}
function factionLeaderCandidates(s){ // 旧档没有 factionLeaders 时，从关系账里挑有妃嫔位号的人，位高者先
  const out=[];
  for(const who in ((s||{}).relationships||{})){
    if(/皇帝|太后|皇后/.test(who))continue;
    if(rankScoreOf(who)<=0)continue;
    const r=s.relationships[who];
    if(r&&typeof r==='object'&&r.type==='仇恨')continue;
    if(/幽禁|冷宫|禁足|已故|薨/.test(String((r&&r.note)||'')))continue;
    out.push(who);
  }
  out.sort((a,b)=>rankScoreOf(b)-rankScoreOf(a));
  return out;
}
function ensureFactions(s){ // 旧档/新档归一：world.factionLeaders → 派系账；缺成员从人物归属反推
  if(!s)return [];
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
      const mem=Object.keys(s.npcs||{}).filter(id=>{const n=s.npcs[id];return n&&String(n.faction||'')===f.name});
      mem.sort((a,b)=>rankScoreOf((s.npcs[b]||{}).rank)-rankScoreOf((s.npcs[a]||{}).rank));
      if(mem.length)f.leader=(s.npcs[mem[0]]||{}).name||mem[0];
    }
    for(const id in (s.npcs||{})){
      const n=s.npcs[id];
      if(!n||String(n.faction||'')!==f.name)continue;
      const nm=n.name||id;
      if(nm===f.leader||id===f.leader)continue;
      if(!f.members.includes(nm))f.members.push(nm);
    }
    f.members=f.members.slice(0,12);
    pruneFactionMembers(f,s); // 皇后、太后、帝与位份高于领袖的人，不算成员
  }
  // 旧档兜底：仍无领袖的派系，从关系账里按位份高低认一位领头人（只改一次，之后以账上为准）
  const need=out.filter(f=>!f.leader);
  if(need.length){
    const cands=factionLeaderCandidates(s).filter(w=>!out.some(f=>f.leader===w));
    for(const f of need){
      const who=cands.shift();
      if(!who)continue;
      f.leader=who;
      if(!/一系$/.test(f.name))f.name=who+'一系';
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
      const v=factionRelValue(f.leader,s);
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
  let hasPlot=false;
  for(const p of ((s&&s.plots)||[])){
    if(!p||p.factionId!==id||p.stage==='已作废')continue;
    if(p.line!=='敌对'&&!p.esc)continue; // 这一系的账只要是敌对路数（含升级发难），就算一次
    if(p.stage==='进行中')hasPlot=true;
    const t=Number(p.touch||p.earliest||0);
    if(t)when.add(t);
  }
  if(f&&f.stepLine==='敌对'&&Number(f.lastMove))when.add(Number(f.lastMove)); // 派系记的这一步本身就是敌对动作：账结了也算
  // 暗流：本系的人瞒着派系动手也算这一系的手脚——账上没有 factionId 时，只此一处能认出来
  const lead=String((f&&f.leader)||''),mem=((f&&f.members)||[]).map(String);
  for(const sc of ((s&&s.schemes)||[])){
    if(!sc||sc.response&&!sc.response.identified||sc.stage==='布子'||['stood-down','shelved'].includes(sc.result))continue; // 只放征兆、未出手或自行收手的不算
    const who=String(sc.who||'');
    if(!who||(who!==lead&&!mem.includes(who)))continue;
    const t=Number(sc.fireAt||0);
    if(t)when.add(t);
  }
  if(!when.size&&f&&f.step&&f.stepLine==='敌对')when.add(now); // 旧档只留了这一步、没立账的，也算一次
  let near=0,mid=0;
  for(const t of when){if(now-t<=4)near++;if(now-t<=8)mid++;}
  return {near,mid};
}
function recalcFactionAttitude(f){ // 态度看领袖亲疏，也看这一系最近真做过什么；敌对不自动降，只有关系转厚才松
  if(!f||f.defunct)return f?f.attitude:'观望';
  const me=state&&state.protagonist;
  if(f.player||(me&&f.leader===me.name)){f.attitude='盟友';return f.attitude} // 自己这一系：不按亲疏算
  if(f.supplyTruce){f.attitude='观望';return f.attitude}
  const t=relTier(f.leader);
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
function factionMovePick(f){
  const pool0=(FACTION_MOVES[f.attitude]||FACTION_MOVES['观望']).filter(m=>!f.supplyChannelLost||m.kind!=='supply');
  const hostile=f.attitude==='压制'||f.attitude==='敌对';
  const esc=hostile&&(Number(f.esc)||0)>=1; // 得手过：下一招从升级发难里挑
  const escPool=pool0.filter(m=>m.esc),normPool=pool0.filter(m=>!m.esc);
  const pool=(esc&&escPool.length)?escPool:(normPool.length?normPool:pool0);
  const fresh=pool.filter(m=>m.kind!==f.lastMoveKind);
  const use=fresh.length?fresh:pool;
  return use[Math.floor(Math.random()*use.length)];
}
function factionClearStep(f){ // 该步已结（兑现/作废/到期落地）：清掉当前一步，别让模型照着旧棋继续演
  if(!f)return;
  f.step='';f.stepPlotId='';
}
function factionCanCollapse(f){ // 世界书写死的瓦解条件：领袖死亡，或被降至从四品以下
  if(!f)return false;
  if(f.player){const me=state&&state.protagonist;return !me||rankScoreOf(me.rank)<rankScoreOf('嫔')} // 主控降到嫔以下，自己这一系也散
  const lead=factionNpc(f.leader)||((state&&state.npcs)||{})[f.leader];
  const rel=((state&&state.relationships)||{})[f.leader];
  if(rel&&/薨|病逝|已故|殁/.test(String((rel&&rel.note)||'')))return true;
  if(!lead)return false;
  if(lead.dead||/薨|病逝|殁/.test(String(lead.health||lead.state||'')))return true;
  return rankScoreOf(lead.rank)<rankScoreOf('嫔');
}
function factionLandUnopposed(f){ // 到期无人应对：这一步就真落了地，前端记一笔可见损失
  if(!f||f.defunct)return '';
  if(f.attitude!=='压制'&&f.attitude!=='敌对')return '';
  const lost=applyIntrigueFearLoss(state,'player',2);
  f.esc=Math.min(2,(Number(f.esc)||0)+1); // 无人理会，她们尝到甜头：下一招升级
  f.notes=[...(f.notes||[]),{xun:fmtTime(),text:'无人理会，这一步落了地'}].slice(-4);
  return lost?'忌惮-'+lost:'';
}
function factionTick(){ // 旬首排期：一派一步，本旬当场演，不另立剧情账；一次只许一家走棋
  if(!state||!Array.isArray(state.factions)||!state.factions.length)return null;
  recalcFactionPower(state);
  const now=xunSerial(state.time);
  const meta=ensurePlotMeta();
  if((state.turn||0)<(meta.graceTurn||0)||courtAftermathActive(state)?.turn===state.turn)return null; // 初入宫或猝逝当旬先让过正事
  for(const f of state.factions)if(f.stepNow!=null&&Number(f.stepNow)!==now){ // 上旬那一步已经演过：按结局升降升级计数，再清掉
    const last=String(((f.notes||[]).slice(-1)[0]||{}).text||'');
    if(/挫败|败露|化解|自证|洗清|拆穿|驳倒|夺回|翻回|现形|没成|落空/.test(last))f.esc=0;
    else f.esc=Math.min(2,(Number(f.esc)||0)+1);
    f.stepNow=null;f.step='';f.stepLine='';f.stepGoal='';f.stepNext='';
  }
  if((state.plots||[]).some(p=>p&&p.factionId&&p.stage==='进行中'))return null; // 旧档遗留的派系账仍在途：先让它走完
  if(now-(Number(meta.lastFactionMove)||-99)<3)return null; // 派系出手之间留两三旬，别一旬一场
  meta.factionGap=meta.factionGap||0;
  const exits=storyExitAliases(state);
  const eligible=activePlots().filter(p=>!exits.has(p.who)&&!exits.has(p.actor)&&![p.title,p.goal,p.next].some(t=>storyExitText(t,exits))&&p.id!==DESTINY_PLOT_ID&&!p.schemeId);
  const softBlock=festivalOf(state.time)||eligible.some(p=>(p.latest!=null&&now>=p.latest)||(p.latest==null&&now-(p.touch??now)>=STALE_PLOT_XUN));
  if(softBlock){meta.factionGap++;if(meta.factionGap<2)return null}
  else meta.factionGap=0;
  for(const f of state.factions)recalcFactionAttitude(f);
  const mine=protagonistFactionOf(state); // 主控自领或加入的这一系不另排棋
  const ready=state.factions.filter(f=>!f.defunct&&!f.player&&f!==mine&&f.leader&&(!f.lastMove||now-(Number(f.lastMove)||0)>=FACTION_MOVE_GAP)); // 自己这一系不另排棋
  if(!ready.length)return null;
  ready.sort((a,b)=>(Number(a.lastMove)||0)-(Number(b.lastMove)||0)); // 最久没动的一派先走
  const f=ready[0],mv=factionMovePick(f);
  f.step=mv.step;f.stepLine=mv.line;f.stepGoal=mv.goal;f.stepNext=mv.next||'';
  f.stepNow=now; // 本旬当场演：事后只记反应，不立账、不进「要紧事」
  f.lastMove=now;f.lastMoveKind=mv.kind;
  f.notes=[...(f.notes||[]),{xun:fmtTime(),text:`${mv.title}：${mv.step}`}].slice(-4);
  meta.lastFactionMove=now;
  return f;
}

function factionMoveBrief(adj){ // 灌进剧情裁决：本旬各派各走哪一步、这一步要落到谁身上；本旬已有主戏时各派只留痕迹
  if(!state||!Array.isArray(state.factions)||!state.factions.length)return '';
  const live=state.factions.filter(f=>!f.defunct);
  const dead=state.factions.filter(f=>f.defunct);
  if(!live.length&&!dead.length)return '';
  const now=xunSerial(state.time);
  const active=(state.plots||[]).filter(p=>p&&p.factionId&&p.stage==='进行中');
  const rows=live.map(f=>{
    const npc=factionNpc(f.leader);
    const tr=npc?normalizePersona((npc.profile||{}).traits||[]).join('、'):'';
    const ls=f.leader?factionMemberRank(f.leader):0;
    const mem=(f.members||[]).filter(m=>{const n=factionNpc(m);if(!n||!n.known)return false;if(/皇帝|皇上|太后|皇后/.test(m))return false;const sc=rankScoreOf(n.rank);return !(sc>0&&ls>0&&sc>ls)}).slice(0,6);
    const pl=active.find(p=>p.factionId===f.name);
    const due=pl?(pl.latest!=null?serialTimeText(pl.latest):pl.dueText||'缓图'):'';
    return `${f.name}｜领袖 ${f.leader||'未明'}${npc&&npc.rank?`（${courtLabel(npc.rank,f.leader)}${tr?`，${tr}`:''}）`:''}｜${f.stance}·${f.goal||'目标未明'}｜实力 ${factionPowerOf(f,state)}｜对你：${f.attitude}（${factionRelLine(f)}）`
      +`\n  成员：${mem.length?mem.join('、'):'尚无相识的成员'}`
      +(Number(f.stepNow)===now?`\n  本旬出手：${f.step||''}`:(pl?`\n  旧账在途：${pl.title}（限期 ${due}）`:''));
  }).join('\n');
  const own=protagonistFactionOf();
  const ownLine=own?`\n自己这一系：${own.name}｜领袖 ${own.leader}｜实力 ${factionPowerOf(own,state)}｜成员 ${ (own.members||[]).join('、')||'尚无' }——主控自领或已入，不另排棋；她行事时这一系可替她出力，但不能写成旁人拿主意。`:'';
  const off=dead.length?`\n名存实亡：${dead.map(f=>f.name+(f.leader?`（${f.leader}）`:'')).join('、')}——旧人还在，人心已散，只可写她们的零星动静，不得当作活派系发号施令。`:'';
  const anyNow=live.some(f=>Number(f.stepNow)===now);
  const busy=adj&&(adj.due.length||adj.overdue.length||adj.stale.length||adj.schemeFire.length||adj.mainPub||adj.fest);
  const rule2=busy
    ? (anyNow?'本旬主戏已有着落：这一派的出手只作背景痕迹（谁来了、动了什么、传了什么话）写进正文或 haremNews 一句；不展开、不逼主控当场表态，也不另立账。':'本旬主戏已有着落，各派按兵不动：只在 haremNews 留一句可见痕迹，不得平地起派系冲突。')
    : (anyNow?'本旬有一派出了一手，就地演出来：hasEvent=true，用 scene 写清谁、在哪、怎么试主控（当众递话、即席点名、借物试探都行），由主控当场接话；收场写结果与实际反应（statePatch 的 factions／relationships／changes），不要预告成未来的事，也不要另立剧情账——这事演完即止，最多在 haremNews 留一句。':'本旬各派按兵不动：只在 haremNews 留一句可见痕迹（谁得了差事、谁被赏），不得平地起派系冲突。');
  return `\n【派系动向·本旬】\n${rows}${ownLine}${off}\n${rule2}不得替主控表态或站队。`;
}

/* ============================================================ 派系互斗与自动入系
   两派之间自己起一场，主控在「传闻」里看到、可插手助一方：帮助大幅加其好感、减对立派好感。
   忌惮与好感都到位时，自动自立一系或加入某系。 */

// 正向玩法门槛与关系称呼分开：先解锁行事，不改宫谱对亲疏的描述。
const BOND_GATE=Object.freeze({
  skills:20, factionJoin:40, factionFound:40, destinyAlly:45, destinyGoodwill:40,
  factionOutreach:40, factionAlliance:60,
  deescalate:20, sharedFriend:35, trustedPhysician:15, brother:55
});
const FACTION_RIVALRY_GAP=3; // 两场派系互斗至少隔几旬
const INTERVENE_ENERGY=15;   // 插手派系争斗的精力消耗
const FACTION_RIVALRY_CAUSES=[
  {title:'争一处差事',goal:'为一桩能在帝后面前露脸的差事起了争执',next:'替一方说句话、递个名，或把差事搅到别处去'},
  {title:'争份例赏赐',goal:'为年节份例、衣料赏赐的厚薄起了争执',next:'替一方递话、查单，或压住另一方的话头'},
  {title:'争席次体面',goal:'为宴席座次、请安次序这等体面起了争执',next:'在席上替一方圆场，或让她更下不来台'},
  {title:'争一个得用的下人',goal:'为争一个得用的宫人嬷嬷起了争执',next:'替一方说项，把这个人给定下来'},
  {title:'争帝前风头',goal:'为谁能在帝前露脸、谁压了谁一头起了争执',next:'替一方制造机会，或截另一方的机会'},
  {title:'争一桩宫务',goal:'为协办一桩宫务、谁掌着钥匙起了争执',next:'替一方说话，或把宫务的由头搅浑'},
  {title:'旧怨翻新',goal:'为一句旧怨、一件旧事又起了争执',next:'替一方出头，或居中劝和两句'}
];

function protagonistFactionOf(s){ // 主控所在的派系：自己领的，或加入的（成员里挂着她的名讳）
  const st=s||state,me=st&&st.protagonist;if(!me)return null;
  const meName=String(me.name||'').trim();
  return ((st&&st.factions)||[]).find(f=>f&&!f.defunct&&(f.player||f.leader===meName||(f.members||[]).includes(meName)))||null;
}
function unaffiliatedConsortWith(s,min){ // 未入任何派系、好感到达阈值、仍在走动的妃嫔（不含帝后太后）
  const st=s||state;if(!st)return null;
  const npcs=st.npcs||{};const me=st.protagonist;
  const meName=String((me&&me.name)||'').trim();
  const ids=palaceConsortIds(st).filter(id=>{
    const n=npcs[id];if(!n||!n.known)return false;
    if(/皇帝|皇上|太后|皇后/.test(id))return false;
    if(n.dead||/薨|病逝|殁/.test(String(n.health||n.state||'')))return false;
    if(/幽禁|冷宫|禁足|逐出|出家/.test(String(n.status||'')))return false;
    if(id===meName||n.name===meName||n.realName===meName)return false;
    const joined=(st.factions||[]).some(f=>f&&!f.defunct&&(f.leader===id||(f.members||[]).includes(id)||(f.members||[]).includes(n.name)));
    if(joined)return false;
    const v=relValueOf(id);return v!=null&&v>=min;
  });
  ids.sort((a,b)=>rankScoreOf((npcs[b]||{}).rank)-rankScoreOf((npcs[a]||{}).rank));
  return ids[0]||null;
}
function foundAutoFaction(friendId){ // 忌惮与好感到位，与未入系的妃嫔自动自立一系；位份最高者为首领
  if(!state||!friendId)return {ok:false,msg:'无存档'};
  const me=state.protagonist||{};
  const n=(state.npcs||{})[friendId]||Object.values(state.npcs||{}).find(x=>x&&(x.name===friendId||x.realName===friendId));
  if(!n)return {ok:false,msg:'此人未在册'};
  if(protagonistFactionOf(state))return {ok:false,msg:'已有派系'};
  const meRank=rankScoreOf(me.rank),nRank=rankScoreOf(n.rank);
  const leadIsMe=meRank>=nRank;
  const leadName=leadIsMe?String(me.name||'主控'):(n.name||friendId);
  const leadRank=leadIsMe?me.rank:n.rank;
  if(rankScoreOf(leadRank)<rankScoreOf('嫔'))return {ok:false,msg:'位份最高者未至'+courtThreshold('嫔')+'，尚立不起一系'};
  const follower=leadIsMe?(n.name||friendId):String(me.name||'主控');
  const name=playerFactionName();
  const f={name,leader:leadName,player:leadIsMe,stance:leadIsMe?'主和':'观望',
    goal:leadIsMe?'把这一系站稳，替自己看住六宫':'与你结伴，在六宫里争一席之地',
    power:0,
    attitude:leadIsMe?'盟友':'拉拢',members:[follower],step:'',stepLine:'支线',stepGoal:'',stepNext:'',
    lastMove:xunSerial(state.time),lastMoveKind:'',notes:[{xun:fmtTime(),text:'与主控结伴自立一系'}],defunct:false};
  state.factions=state.factions||[];state.factions.push(f);
  n.faction=f.name;
  recalcFactionPower(state);
  chronicleAdd(`自立一系：${f.name}，领袖${leadName}（与主控结伴）`);
  syncFamilySisterFaction();
  logXunAction('自立一系');
  return {ok:true,f};
}
function joinFaction(f){ // 自动加入：把主控记进该系成员（须位份不高于领袖）
  if(!state||!f)return false;
  const me=state.protagonist||{};const meName=String(me.name||'').trim();
  if(protagonistFactionOf(state))return false;
  const leadRank=factionMemberRank(f.leader);
  if(leadRank>0&&rankScoreOf(me.rank)>leadRank)return false;
  if(!(f.members||[]).includes(meName))f.members=[...(f.members||[]),meName];
  f.notes=[...(f.notes||[]),{xun:fmtTime(),text:'主控入系'}].slice(-4);
  recalcFactionPower(state);
  chronicleAdd(`主控入了${f.name}（领袖${f.leader||'未明'}）`);
  syncFamilySisterFaction();
  logXunAction('入系');
  return true;
}
function autoFactionSync(){ // 旬首：忌惮与好感到位就自动入系／自立
  if(!state||factionInvitationReplyPending(state))return null; // 已承诺亲自答复，等玩家表态。
  const me=state.protagonist;if(!me)return null;
  if(protagonistFactionOf(state))return null;
  for(const f of (state.factions||[])){ // 1. 自动加入：过派系关系门槛，且位份不高于其领袖
    if(!f||f.defunct||f.player)continue;
    if(f.leader===me.name)continue;
    const mix=factionRelMix(f);
    if(mix==null||mix<BOND_GATE.factionJoin)continue;
    if(joinFaction(f))return {kind:'join',f};
  }
  const fear=Number((me.attributes||{})['忌惮'])||0; // 2. 自动自立：忌惮>50，且有一个未入系的妃嫔达到自立所需好感
  if(fear>50){
    const pal=unaffiliatedConsortWith(state,BOND_GATE.factionFound);
    if(pal){const r=foundAutoFaction(pal);if(r.ok)return {kind:'found',f:r.f}}
  }
  return null;
}
function factionApproachCandidate(id,own,s=state){
  const n=s.npcs?.[id];
  if(!n?.known||!npcLifeEligible(id,n)||npcLifeRestricted(n)||rankTitleOf(n.rank)==='皇后')return false;
  if(rankScoreOf(s.protagonist?.rank)-rankScoreOf(n.rank)<2)return false;
  const names=[id,n.name,n.realName].filter(Boolean);
  if((s.factions||[]).some(f=>!f.defunct&&(names.includes(f.leader)||(f.members||[]).some(m=>names.includes(m)))))return false;
  if(n.faction&&(s.factions||[]).some(f=>!f.defunct&&f.name===n.faction))return false;
  const rel=names.map(name=>s.relationships?.[name]).find(v=>v!=null);
  return rel?.type!=='仇恨'&&(Number(rel?.value??rel)||0)>=0&&
    (own.members||[]).length<12;
}
function currentFactionApproach(s=state){
  const offer=s?.npcLife?.factionApproach,own=s&&protagonistFactionOf(s);
  if(!offer||!own||!own.player||own.name!==offer.faction||(s.turn||0)>offer.until||!factionApproachCandidate(offer.npc,own,s))return null;
  return offer;
}
function tickFactionApproach(){
  const own=protagonistFactionOf(state),turn=state.turn||0,book=npcLifeBook();
  if(currentFactionApproach())return;
  if(book.factionApproach)delete book.factionApproach;
  if(!own?.player||(Number(state.protagonist?.attributes?.['忌惮'])||0)<65||courtAftermathActive(state)||turn-(book.lastFactionApproach??-99)<4)return;
  const ids=palaceConsortIds(state).filter(id=>factionApproachCandidate(id,own,state)&&turn-(state.npcs[id].lastFactionOffer??-99)>=12);
  ids.sort((a,b)=>(factionRelValue(b,state)||0)-(factionRelValue(a,state)||0));
  const id=ids[0];if(!id)return;
  const note=normalizePersona(state.npcs[id].profile?.traits).some(t=>/胆怯|谨慎|怯懦/.test(t))
    ?'她想求个照应，又不愿先在人前表态。':'她愿在人前与你同进退，换你在她遇事时照应一二。';
  book.factionApproach={npc:id,faction:own.name,until:turn+3,note};
  book.lastFactionApproach=turn;state.npcs[id].lastFactionOffer=turn;
  npcLifeIssue(id,'派系/来意',dispName(id)+'私下递话，愿来投靠。可到「宫务 · 待办」答复。');
}
function resolveFactionApproach(accept){
  const offer=currentFactionApproach();if(!offer)return '';
  const own=protagonistFactionOf(state),n=state.npcs[offer.npc],name=dispName(offer.npc);
  delete npcLifeBook().factionApproach;
  if(!accept)return '已婉拒'+name+'。';
  own.members=[...(own.members||[]),offer.npc];n.faction=own.name;
  const text=name+'主动投靠，已加入'+own.name+'。';
  own.notes=[...(own.notes||[]),{xun:fmtTime(),text}].slice(-4);
  recalcFactionPower(state);chronicleAdd(text);return text;
}
function factionRivalryTick(){ // 派系互斗：两派之间自己起一场，写成一条传闻，主控可见、可插手
  if(!state||!Array.isArray(state.factions)||courtAftermathActive(state)?.turn===state.turn)return null;
  const live=state.factions.filter(f=>f&&!f.defunct&&!f.player&&f.leader&&!(state.protagonist&&f.leader===state.protagonist.name));
  if(live.length<2)return null;
  const now=xunSerial(state.time);
  const meta=ensurePlotMeta();
  if((state.turn||0)<(meta.graceTurn||0))return null;
  if((state.plots||[]).some(p=>p&&p.stage==='进行中'&&p.rivalry))return null; // 上一场互斗没插完手，不叠新一场
  if(now-(Number(meta.lastRivalry)||-99)<FACTION_RIVALRY_GAP)return null;
  if((state.factions||[]).some(f=>f&&Number(f.stepNow)===now))return null; // 本旬已有派系出手，让路
  if((state.schemes||[]).some(sc=>sc&&!sc.response&&sc.stage==='发难'&&Number(sc.fireAt)===now))return null;
  if(Math.random()<0.5)return null;
  const a=live[Math.floor(Math.random()*live.length)];
  let b=live[Math.floor(Math.random()*live.length)];
  if(a===b)b=live[(live.indexOf(a)+1)%live.length];
  if(!b||a===b)return null;
  const cause=FACTION_RIVALRY_CAUSES[Math.floor(Math.random()*FACTION_RIVALRY_CAUSES.length)];
  const title=`${a.name}与${b.name}起了争执`;
  state.plots.push({id:`p-rivalry-${now}`,line:'支线',title,stage:'进行中',
    earliest:now,latest:null,dueText:'',goal:`${a.name}（领袖${a.leader}）与${b.name}（领袖${b.leader}）${cause.goal}。`,note:'六宫里只传了些风声，谁占上风还不清楚。',next:cause.next,tie:'派系争斗',rumor:true,
    rivalry:{a:a.name,b:b.name,sideA:a.leader,sideB:b.leader,cause:cause.title}});
  meta.lastRivalry=now;
  console.info('[派系互斗] '+title);
  return {a,b,cause};
}
function factionRivalryBrief(){ // 灌进剧情裁决：本旬刚起一场互斗，让主控在传闻里听到一句
  if(!state)return '';
  const now=xunSerial(state.time);
  const r=(state.plots||[]).find(p=>p&&p.stage==='进行中'&&p.rivalry&&Number(p.earliest)===now);
  if(!r)return '';
  const rv=r.rivalry||{};
  return `【派系互斗·传闻】六宫在传：${rv.a||''}与${rv.b||''}${(rv.cause||'起了争执')}。只在 haremNews 写一句主控可感知的传闻（谁与谁争什么，可能失真），不展开、不逼主控当场表态，也不另立剧情账；主控若想去「宫务·行事」里看这条传闻并决定帮谁，由她自己点，不必在正文里催。`;
}
function applyIntervention(mode){ // 插手派系争斗的前端落账：帮的这边大幅加好感、对面减好感；不另加扣派系实力
  if(!state||!mode||!mode.rivalryId)return [];
  const rv=mode.riv||{};
  const side=mode.side==='b'?'b':'a';
  const helpName=side==='a'?rv.sideA:rv.sideB;
  const oppName=side==='a'?rv.sideB:rv.sideA;
  const before=relSnapshotNum();
  const ch=[];
  if(helpName){const cur=relNumOf(helpName),d=10+Math.floor(Math.random()*6),nv=Math.max(-100,Math.min(100,Math.round((cur==null?0:cur)+d)));relSetNum(helpName,nv);ch.push(`${helpName} 好感 +${nv-(cur==null?0:cur)}`);}
  if(oppName){const cur=relNumOf(oppName);if(cur!=null){const d=6+Math.floor(Math.random()*5),nv=Math.max(-100,Math.min(100,Math.round(cur-d)));relSetNum(oppName,nv);ch.push(`${oppName} 好感 −${cur-nv}`);}}
  for(const f of (state.factions||[]))recalcFactionAttitude(f);
  const p=(state.plots||[]).find(x=>String(x.id)===String(mode.rivalryId));
  if(p&&p.stage==='进行中'){p.stage='已兑现';p.note=`你帮了${helpName||''}，与${oppName||''}结了怨。`;p.touch=xunSerial(state.time);}
  longBuffAfterGains(before);
  return ch.filter(Boolean);
}
/* ============================================================ 三途 · 命途（写死的主线）
   前端管路线、五阶门槛、关目与过阶；模型只负责演，并在演完后写 statePatch.mainBeat。
   命途不设期限：门槛与关目都到了就过阶，不催、不扣、不设考场。
   存档 state.mainLine={id,stage,rankBase,maxRank,startAt,beats,switched,finished}
   剧情账里 id='p-destiny' 的条目前端维护，模型不得回写。 */
const DESTINY_PLOT_ID='p-destiny';
function mlAttr(s,k){return Number((((s||{}).protagonist||{}).attributes||{})[k])||0}
function emperorRelKeyIn(s){ // 帝的关系键可能是「皇帝」，也可能是他的本名：两处都要认
  const rels=(s&&s.relationships)||{};
  return Object.keys(rels).find(k=>{
    if(/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家)$/.test(String(k)))return true;
    if(s&&s.world&&s.world.emperor&&s.world.emperor.name===k)return true;
    return (rels[k]&&typeof rels[k]==='object'&&rels[k].type==='宠爱');
  })||'皇帝';
}
function mlFavor(s){const r=((s||{}).relationships||{})[emperorRelKeyIn(s)];return Number(r&&typeof r==='object'?r.value:r)||0}
function mlIntimacy(s){return Number((((s||{}).emperor)||{}).intimacy)||0}
function mlRankNow(s){return rankScoreOf(((s||{}).protagonist||{}).rank)}
function mlAllyCount(s,minRank){const rels=(s||{}).relationships||{},npcs=(s||{}).npcs||{};return Object.keys(rels).filter(w=>{const r=rels[w];const v=Number(r&&typeof r==='object'?r.value:r);const rk=rankScoreOf((npcs[w]&&npcs[w].rank)||rankTitleOf(w));return r?.type!=='仇恨'&&Number.isFinite(v)&&v>=BOND_GATE.destinyAlly&&rk>=minRank}).length}
function mlSkillCount(s,min){const sk=((s||{}).protagonist||{}).skills||{};return Object.values(sk).filter(v=>Number(v)>=min).length}
function mlSpread(s){const vs=ATTR3.map(k=>mlAttr(s,k));return Math.max.apply(null,vs)-Math.min.apply(null,vs)}
function mlHateCount(s,min){const rels=(s||{}).relationships||{};return Object.keys(rels).filter(w=>{const r=rels[w];return r&&typeof r==='object'&&r.type==='仇恨'&&Number(r.value)>=min}).length}
function mlFavCount(s,min){const rels=(s||{}).relationships||{},npcs=(s||{}).npcs||{};return Object.keys(rels).filter(w=>{if(w==='皇帝')return false;const r=rels[w];const v=Number(r&&typeof r==='object'?r.value:r);if(r?.type==='仇恨'||!(v>=min))return false;const rk=rankScoreOf((npcs[w]&&npcs[w].rank)||rankTitleOf(w));return rk>0&&rk<27}).length}
/* 翻手为云专用的“清册”：只认前端能查的痕迹——死、废、幽、逐、出家、禁足都算不再走动；
   “自己这一系”＝仍立着、且态度为「拉拢」的派系（或领袖正是主控本人）。 */
const FAN_OUT_MARK=/薨|殁|病逝|已故|亡故|遇害|暴毙|幽禁|圈禁|冷宫|禁足|待罪|废为庶人|废黜|逐出|出宫|出家|失势/;
// 離場不是刪檔：宮譜、選角與新戲共用，舊對話／大事記仍保留。
function npcStoryExit(s,who,n=s?.npcs?.[who]){
  if(!s||!who)return '';
  const kin=[who,n?.name,n?.realName].filter(Boolean);
  const marks=[n?.status,n?.state,n?.life,n?.health,n?.rank,n?.note,...kin.flatMap(name=>{
    const r=s.relationships?.[name];return [r?.status,r?.state,r?.note];
  })].filter(t=>typeof t==='string').flatMap(t=>t.split(/[。！？；，\n]/)).map(t=>t.trim());
  if(n?.dead||n?.alive===false||marks.some(t=>/^(?:(?:已|因病|因伤|于[^。]{1,15})?(?:薨逝|薨|驾崩|病逝|病故|去世|过世|身故|亡故|已故|已死|死亡|殁|暴毙|遇害|身亡|仙逝|死了|死))(?:$|[（(]|于|，)/.test(t))||
    (isDowagerOf(s,who)&&dowagerUnavailable(s)))return '已故';
  if(marks.some(t=>/^(?:(?:已|被|已被|现|正|已遭|奉旨|现已|已奉旨)?(?:打入|发落|迁入|迁居|入|押往|关在|囚于|幽居|幽禁于|禁在|贬入|关入|囚在|拘在|贬为|发往|移居|身在|幽禁在|被废入)?冷宫(?:$|幽禁|禁足|囚禁|中|[（(]|已)|(?:幽禁|废黜)[（(]冷宫)/.test(t)))return '冷宫';
  return '';
}
function storyExitAliases(s=state){ // 只屏蔽唯一可指认的本名／旧称；已换人的同姓位号不能误杀新人。
  const result=new Map(),live=new Set();
  if(!s)return result;
  const keys=new Set([...Object.keys(s.npcs||{}),...Object.keys(s.relationships||{})]);
  if(s.world?.dowager===null||s.world?.dowager===false)keys.add('太后');
  const protagonistTitle=rankTitleOf(s.protagonist?.rank);
  if(protagonistTitle)live.add(s.topGrant?.name||protagonistTitle);
  const archived=[];
  for(const id of keys){
    const n=s.npcs?.[id];
    const status=npcStoryExit(s,id,n);
    const names=new Set([id,n?.name,n?.realName,n?.lifeArc?.rankChanged?npcLifeName(id,s):'']
      .map(x=>String(x||'').trim()).filter(x=>x.length>=2));
    if(isDowagerOf(s,id)&&status)for(const a of ['皇太后','太后娘娘'])names.add(a);
    if(status)archived.push({id,status,names});
    else if(n)for(const a of names)live.add(a);
  }
  for(const {id,status,names} of archived)for(const a of names)if(!live.has(a))result.set(a,status);
  return result;
}
function storyExitText(text,aliases){ // 不改已显示的旧账，只拦模型本轮把退场的人重新写进故事。
  return typeof text==='string'&&[...aliases.keys()].some(name=>text.includes(name));
}
function mlFanOwnFactions(s){
  const me=String((((s||{}).protagonist||{}).name)||'').trim();
  return (((s||{}).factions)||[]).filter(f=>{
    if(!f||f.defunct)return false;
    return f.attitude==='盟友'||f.attitude==='拉拢'||(!!me&&String(f.leader||'')===me);
  });
}
function mlFanOwnSet(s){
  const own=new Set();
  for(const f of mlFanOwnFactions(s)){
    if(f.leader)own.add(String(f.leader));
    for(const m of (f.members||[]))own.add(String(m));
  }
  return own;
}
function mlFanActiveOf(s,who,n,names){
  if(n&&(n.alive===false||n.dead))return false;
  if(n&&/已死|身死|亡故/.test(String(n.life||'')))return false;
  const rels=(s||{}).relationships||{};
  const noteOf=nm=>{const r=rels[nm];return r&&(r.note||r.state)||''};
  if(npcStoryExit(s,who,n))return false;
  const txt=[n&&n.status,n&&n.state,n&&n.health,n&&n.note,
    n&&n.profile&&n.profile.note,noteOf(who),
    ...(names||[]).map(noteOf)].filter(Boolean).join(' ');
  return !FAN_OUT_MARK.test(txt);
}
function palaceConsortIds(s){ // 六宫妃嫔名册的唯一来源：宫谱与翻手为云的清册都从这里取，保证名单一致
  s=s||state;if(!s)return [];
  const npcs=s.npcs||{},rels=s.relationships||{};
  const out=[],seen=new Set();
  const add=(id,n)=>{
    if(!id)return;
    const names=[id,n&&n.name,n&&n.realName].filter(Boolean).map(String);
    if(!names.length)return;
    if(names.some(x=>/皇帝|皇上|太后/.test(x)))return;
    if(names.some(x=>seen.has(x)))return;
    if(rankScoreOf((n&&n.rank)||rankTitleOf(id))<=0)return; // 宫女、女官、太医等无妃嫔位号者不算
    names.forEach(x=>seen.add(x));out.push(names[0]);
  };
  for(const id in npcs)add(id,npcs[id]);
  for(const who in rels)if(!npcs[who])add(who,null);
  out.sort((a,b)=>{
    const na=npcs[a]||{},nb=npcs[b]||{};
    return rankScoreOf(nb.rank||rankTitleOf(b))-rankScoreOf(na.rank||rankTitleOf(a))||String(a).localeCompare(String(b),'zh');
  });
  return out;
}
function mlFanRivals(s){ // 六宫里仍在走动、且不在主控这一系的妃嫔；只算有位份的女性
  s=s||state;if(!s)return [];
  const own=mlFanOwnSet(s);
  const npcs=s.npcs||{};
  const me=String((((s||{}).protagonist||{}).name)||'').trim();
  return palaceConsortIds(s).filter(id=>{
    const n=npcs[id];
    const names=[id,n&&n.name,n&&n.realName].filter(Boolean).map(String);
    if(me&&names.indexOf(me)>=0)return false;
    if(names.some(x=>own.has(x)))return false; // 自己这一系的人不算
    return mlFanActiveOf(s,id,n,names); // 死人、幽禁、冷宫、禁足、废黜、逐出、出家都不算
  });
}

function fanFearDissolutionProof(s,ml){
  const start=Number(ml?.routeStartAt??ml?.startAt);
  return Number.isFinite(start)&&(s.factions||[]).some(f=>f?.fearDissolution?.rival&&f.fearDissolution.at>=start);
}

function mlAttrFloor(label,need){
  const name=label==='才华'?'慧心':label;
  return {label:name,need,get:s=>mlAttr(s,label),disp:(have,min)=>name+' '+have+'／要求至少 '+min};
}
function mlHealthReq(){
  const base=s=>Number(s.protagonist?.constitutionBase)||mlAttr(s,'体质');
  return {label:'气血',need:5,dir:'low',get:s=>Math.max(0,base(s)-mlAttr(s,'体质')),
    disp:(_,max,s)=>'气血 '+mlAttr(s,'体质')+'／根基 '+base(s)+'（最多差 '+max+'）'};
}
function mlArtReq(count,min){
  return {label:'才艺',need:count,get:s=>mlSkillCount(s,min),
    disp:(have,need)=>'至少 '+need+' 门才艺各达 '+min+'（现有 '+have+' 门）'};
}

const MAIN_LINES={
  tong:{name:'白首同心',sub:'一心之途',call:'痴心人',finale:'愿得一心人，白首不相离',win:'宠爱至少 64、知心至少 60，并演完第五阶关目「一心」',cost:'他先是皇帝，才是你的；每一分偏宠，都要有人来讨。',buff:'帝心先偏你三分：初始宠爱 +20，知心 +10',longBuff:'长赐：帝宠每涨一次，额外 +1（每旬至多 +5）',
    stages:[
      {title:'入眼',
       goal:'他先得看见你，且看见的不是你的位份。',
       reqs:[{label:'宠爱',need:30,get:s=>mlFavor(s)},
             {label:'知心',need:12,get:s=>mlIntimacy(s)}],
       beat:{id:'remembered',text:'他主动记住你的一件小事，并在下一回提起'},
       slots:{block:'挡在他与后宫之间的人——例行的规矩、别人的牌子、他自己不肯多看一眼的性子',
              help:'肯替你递话的御前太监、看得见你的主位、一句恰到好处的引荐',
              twist:'一场雨、一件旧物、一次并不刻意的偶遇'}},
      {title:'知意',
       goal:'召见谢恩不算。得有一次像样的私下相处。',
       reqs:[{label:'宠爱',need:40,get:s=>mlFavor(s)},
             {label:'知心',need:22,get:s=>mlIntimacy(s)}],
       beat:{id:'private',text:'一次有内容的私下相处：谈的不是赏赐，也不是请安'},
       slots:{block:'宫里不许人有私情的那套规矩——言官、太后、中宫的耳报神',
              help:'肯替你们遮掩的人；一间能说话的偏阁；一个不必惊动六宫的由头',
              twist:'他烦心的事、他念着的旧人旧物、他身体不好的一夜'}},
      {title:'交心',
       goal:'他要能听你说一句不顺从的话，而这句话没有把你推远。',
       reqs:[{label:'宠爱',need:48,get:s=>mlFavor(s)},
             {label:'知心',need:34,get:s=>mlIntimacy(s)}],
       beat:{id:'dissent',text:'你敢对他说一句逆着他意思的话，他没有走'},
       slots:{block:'你们之间真正的那道坎——他的身份、你的处境、一个不能提的名字',
              help:'一次只有两个人在场的时机；一件你们都放在心上过的事',
              twist:'前朝出事、故人旧事、一场病、一封不该到的信'}},
      {title:'独钟',
       goal:'他得为你破一次例，并且自己担下代价。',
       reqs:[{label:'宠爱',need:56,get:s=>mlFavor(s)},
             {label:'知心',need:46,get:s=>mlIntimacy(s)}],
       beat:{id:'exception',text:'他为你破例一次，并为此受了阻力或代价'},
       slots:{block:'不许他偏心的所有东西——祖制、言官、太后、其余妃嫔的眼睛',
              help:'一个非他不可的时刻；他自己愿意认下的那份私心',
              twist:'一次该按规矩办却办不下去的事；一场你被推到风口上的危机'}},
      {title:'一心',
       goal:'把最后一句话说出口。要的不是名分，是一个回答。',
       reqs:[{label:'宠爱',need:64,get:s=>mlFavor(s)},
             {label:'知心',need:60,get:s=>mlIntimacy(s)}],
       beat:{id:'vow',text:'把那句“愿得一心人”说出口，并得到他的回答'},
       slots:{block:'最后横在中间的东西——他的身份、你的位份、一个更大的局',
              help:'这些年你们一起攒下的每一件小事；他自己心里那点不肯认的软',
              twist:'一个只有你们两个人在场的夜晚；一件旧物；一次几乎失去'}}
    ]},
  an:{name:'长乐岁安',sub:'岁岁之途',call:'惜命人',finale:'朔风如解意，容易莫摧残',win:'外貌、慧心各至少 72；气血距根基最多 5；至少 6 门才艺各达 60；无人仇恨达到 50，并渡过终局之劫',cost:'你求的是不出事；可宫里的事，从来不问你求不求。',buff:'入宫头一个月内，必有人登门拉拢',longBuff:'长赐：任何人好感每涨一次，额外 +1（每旬至多 +3）',
    stages:[
      {title:'立身',
       goal:'先把自己安顿好：住处、人手、身子，一样都不能塌。',
       reqs:[mlHealthReq()],
       beat:{id:'home',text:'把住处与身边人理顺：谁管什么、哪里能藏东西、门口几道手'},
       slots:{block:'宫里对新人的轻慢与盘剥——份例短、人手懒、住得偏',
              help:'掌事姑姑、两个宫女、一个肯多说一句的旧仆',
              twist:'一场雨、一次份例差错、一个偷懒的下人'}},
      {title:'结善',
       goal:'不求人人喜欢你，只求没有人非踩你一脚不可。',
       reqs:[{label:'妃嫔交好',need:2,get:s=>mlFavCount(s,BOND_GATE.destinyGoodwill),disp:(have,need)=>`好感至少 ${BOND_GATE.destinyGoodwill} 的妃嫔：现有 ${have} 人／要求 ${need} 人`},
             {label:'结怨',need:0,dir:'low',unit:'人',get:s=>mlHateCount(s,40),
              disp:(have)=>`仇恨≥40 的人 ${have}（须为 0）`}],
       beat:{id:'grudge',text:'主动化解一次小怨：赔礼、递梯子、或把话说开'},
       slots:{block:'记着你小错的人；看你不顺眼却还不至于下手的同侪',
              help:'一场可以递梯子的宴；一个能替你说话的人',
              twist:'一件被误传的小事；一份送错的东西'}},
      {title:'修艺',
       goal:'练出几样真能拿得出手的本领。',
       reqs:[mlArtReq(4,50)],
       beat:{id:'grace',text:'一次不争输赢、却得了体面的露脸：献艺、抄经、侍疾、替人补台皆可'},
       slots:{block:'抢你风头的人；一场非要分出高下的比较',
              help:'良师、一间安静的屋子、一件拿得出手的旧物',
              twist:'节宴、太后点人、一幅字一件事被人记住'}},
      {title:'持盈',
       goal:'最难的不是往上走，是有人出手时全身而退。',
       reqs:[mlAttrFloor('外貌',66),mlAttrFloor('才华',66)],
       beat:{id:'storm',text:'有人明着对你出手，你全身而退，且没把谁逼到绝路'},
       slots:{block:'这一次真的冲你来的那双手——暗流、构陷、当众难堪',
              help:'你自己攒下的眼线、人证、退路',
              twist:'一件恰好留在你手里的东西；一个不肯作证的人'}},
      {title:'岁安',
       goal:'走到这里，你想要的不是赢，是没有人再敢动你。',
       reqs:[mlAttrFloor('外貌',72),mlAttrFloor('才华',72),mlHealthReq(),mlArtReq(6,60),
             {label:'死敌',need:0,dir:'low',unit:'人',get:s=>mlHateCount(s,50),disp:(have)=>'仇恨达到 50 的人：现有 '+have+' 人／要求 0 人'}],
       beat:{id:'safe',text:'一场几乎让你失去一切、最终站住的劫'},
       slots:{block:'最后一波要把你按下去的人——旧怨、派系、前朝的风向',
              help:'这些年你留过的每一条退路、每一个人情',
              twist:'一场大病、一次宫变风声、一件旧案翻出来'}}
    ]},
  fan:{name:'翻手为云',sub:'执柄之途',call:'执柄人',finale:'宫务在手，六宫再无一系与你相抗',win:'位至正三品（妃）或以上、掌份例核查权、无仍在施压的派系，并在六宫面前定下宫务',cost:'你每接过一项差事，就有人想把它夺回去。',buff:'积分 +100，忌惮 +5',longBuff:'长赐：每完成一件任务，额外 +10 积分',
    stages:[
      {title:'立威',
       goal:'先让人怕你。敬可以装，怕装不出来。',
       reqs:[{label:'位份',need:1,text:'晋一阶位份',get:(s,ml)=>mlRankNow(s)-ml.rankBase,unit:'阶'},
             {label:'忌惮',need:30,get:s=>mlAttr(s,'忌惮')}],
       beat:{id:'awe',text:'当众压住一个不肯低头的人，且她真的退了'},
       slots:{block:'不服你的旧人——位份比你高、资历比你老、背后有人',
              help:'肯替你传话的宫人；一个可以借来立威的由头',
              twist:'一场当众的争执、一次份例差错、一句传到御前的话'}},
      {title:'剪羽',
       goal:'拆掉对手的一道助力，让她知道这回伸手要付代价。',
       reqs:[{label:'拆去对手助力',need:1,get:(s,ml)=>Number(!!fanCaseProof(s,ml)||fanFearDissolutionProof(s,ml)||
          (fanScrollEnabled(s)&&typeof FanScroll!=='undefined'&&!!FanScroll.proof(s,2))||mlFanRivals(s).length<Number(ml.fanBase??mlFanRivals(s).length))},
             {label:'忌惮',need:42,get:s=>mlAttr(s,'忌惮')}],
       beat:{id:'purge',text:'迫使对手撤下一名经手人、一次发难，或退出争斗'},
       slots:{block:'你要动的那个人，与她身后的派系、娘家、旧恩',
              help:'把柄、眼线、一个愿意替你办脏事的人',
              twist:'一场病、一桩旧案、一次宫里丢了东西'}},
      {title:'立系',
       goal:'一个人杀不完六宫。得有一系人替你看着、替你办、替你顶。',
       reqs:[{label:'倒向你的派系',need:1,unit:'系',get:s=>mlFanOwnFactions(s).length,
              disp:(have,need)=>`肯与你共进退的派系 ${have} 系（须不少于 ${need}）`},
             {label:'从五品及以上盟友',need:1,get:s=>mlAllyCount(s,rankScoreOf('才人')),unit:'人',
              disp:(have,need)=>`从五品及以上、好感 ≥${BOND_GATE.destinyAlly} 的妃嫔 ${have}/${need} 人`},
             {label:'忌惮',need:50,get:s=>mlAttr(s,'忌惮')}],
       beat:{id:'banner',text:'让一派公开改口：或扶人上位后倒向你，或受降一系'},
       slots:{block:'不肯倒向你的那一系；被你要扶的那个人自己的心思',
              help:'一个够得着的位子、一次派系内部的裂缝、一份足够重的人情',
              twist:'派系领袖出事、宫里重新排位、前朝风向变了'}},
      {title:'清宫',
       goal:'把内务府的一桩差事握在自己手里。',
       reqs:[{label:'份例核查权',need:1,text:'掌握份例核查权',get:s=>Number(!!s.palaceOffice&&!s.palaceOffice.suspended)},
             {label:'忌惮',need:58,get:s=>mlAttr(s,'忌惮')}],
       beat:{id:'cull',text:'当众对清一桩份例旧账，接手或保住份例核查'},
       slots:{block:'想夺回核查差事的经手人与背后的派系',
              help:'你这一系的刀、御前的默许、一桩足够大的罪证',
              twist:'一次大宴、一道圣旨、一桩翻出来的旧案'}},
      {title:'独掌',
       goal:'让最后一个还在发难的派系退让，在六宫站稳。',
       reqs:[{label:'仍在施压的派系',need:0,dir:'low',unit:'系',get:s=>fanHostileFactions(s).length},
             {label:'位份',need:rankScoreOf('妃'),text:'位份达到正三品（妃）或以上',get:s=>mlRankNow(s)},
             {label:'份例核查权',need:1,text:'掌握份例核查权',get:s=>Number(!!s.palaceOffice&&!s.palaceOffice.suspended)}],
       beat:{id:'cloud',text:'在六宫面前定下宫务安排，最后一个敌对派系退让或承认安排'},
       slots:{block:'最后一个不肯让出宫务的派系；帝与太后要听明白你的安排',
              help:'你这些年布下的每一颗子；一个不得不动手的时机',
              twist:'一场宫变风声、一次大丧、一道迟来的旨意'}}
    ]}
};
const MAIN_LINE_IDS=['tong','an','fan'];

// 和亲线仍沿用原有命途；秀女的翻手为云从绘卷主动开折。
function fanScrollEnabled(s){return s?.mainLine?.id==='fan'&&(!s.openingRoute?.id||['normal','xiunv'].includes(s.openingRoute.id));}
function destinyChapterMode(s){return typeof DestinyScenes!=='undefined'&&DestinyScenes.enabled(s);}
function fanScrollBeatText(ml){
  return ['当众替人留座，让主事的人退一步','让对手失去一道真实助力','让自己这一系当众站队','在中宫的安排里保住或夺回宫务','在六宫面前定下新的安排'][Number(ml?.stage)-1]||'';
}


function mlStageCheck(s,ml){
  if(!s||!ml)return null;
  const d=MAIN_LINES[ml.id];if(!d)return null;
  const st=d.stages[ml.stage-1];if(!st)return null;
  let reqs=st.reqs.map(r=>{
    let have=0;try{have=Number(r.get(s,ml))||0}catch(e){have=0}
    const need=(typeof r.need==='function')?(Number(r.need(s,ml))||0):r.need; // 门槛可随开局人数浮动（翻手为云·剪羽）
    const ok=(r.dir==='low')?(have<=need):(have>=need);
    const body=r.disp?r.disp(have,need,s):(r.text?r.text:(r.label+' '+Math.round(have)+'/'+need+(r.unit||'')));
    return {label:r.label,have,need,ok,dir:r.dir||'high',text:courtGoal(body,s)+(ok?' ✓':'')};
  });
  if(destinyChapterMode(s))reqs=DestinyScenes.reqOverride(s,ml.stage,reqs);
  const authored=destinyChapterMode(s)||(fanScrollEnabled(s)&&typeof FanScroll!=='undefined');
  const caseProof=!authored&&ml.id==='fan'&&['awe','purge','cull'].includes(st.beat.id)?fanCaseProof(s,ml,st.beat.id!=='purge'):null;
  const beatDone=!!ml.finished||(destinyChapterMode(s)?!!ml.destinyBook?.chapters?.[ml.stage]?.done:ml.beats?.[st.beat.id]!=null)||!!caseProof||
    (!authored&&ml.id==='fan'&&st.beat.id==='purge'&&fanFearDissolutionProof(s,ml));
  return {def:d,st,reqs,all:reqs.every(x=>x.ok),beatDone,caseProof,done:reqs.every(x=>x.ok)&&beatDone};
}
function mlPct(c){
  if(!c)return 0;
  let sum=0;
  for(const x of c.reqs){
    if(x.ok){sum+=1;continue}
    if(x.dir==='low'){sum+=x.need>0?Math.max(0,1-x.have/x.need):0}
    else sum+=x.need>0?Math.max(0,Math.min(0.95,x.have/x.need)):0;
  }
  const reqAvg=c.reqs.length?sum/c.reqs.length:1;
  return Math.round((reqAvg*0.8+(c.beatDone?0.2:0))*100);
}
function mainLinePlot(){
  if(!state)return null;
  let p=(state.plots||[]).find(x=>x.id===DESTINY_PLOT_ID);
  if(!p){p={id:DESTINY_PLOT_ID,line:'主线',title:'命途',stage:'进行中',earliest:null,latest:null,dueText:'',goal:'',note:'',touch:xunSerial(state.time),staleMiss:0};(state.plots=state.plots||[]).push(p)}
  return p;
}
function mainLineSync(){
  const ml=state&&state.mainLine;if(!ml)return null;
  const c=mlStageCheck(state,ml);if(!c)return null;
  const p=mainLinePlot();
  p.line='主线';
  const chapter=destinyChapterMode(state)?DestinyScenes.card(state,ml.stage):null;
  p.title=c.def.name+'·'+(chapter?.title||c.st.title);
  p.goal=chapter?DestinyScenes.goal(state,ml.stage):c.st.goal;
  if(chapter)(state.system??={}).activeQuest=ml.finished?c.def.name+(ml.cloudEnding?'·卷终':'·圆满'):p.title+'：'+p.goal;
  p.earliest=ml.startAt||null;p.latest=null; // 命途不设期限：剧情账里只记起于，不挂限期
  p.dueText='';
  p.stage=ml.finished?'已兑现':'进行中';
  if(ml.finished){p.note='此路已走到头：'+(ml.cloudEnding||c.def.finale)}
  else{
    const gaps=c.reqs.filter(x=>!x.ok).map(x=>x.text.replace(/\s*✓$/,''));
    p.note='第'+ml.stage+'阶：'+(c.beatDone?'关目已成，':'关目待办，')+(gaps.length?'还差 '+gaps.join('、'):c.beatDone?'本阶条件齐备':'门槛已足，只差关目')+(ml.fails?'；已记债 '+ml.fails+'/2':'');
    if(ml.id==='fan')p.note+='；仍在施压 '+fanHostileFactions(state).length+' 系';
  }
  p.touch=xunSerial(state.time);
  return {p,c};
}
function startMainLine(id,silent){
  const def=MAIN_LINES[id];if(!def||!state)return false;
  const now=xunSerial(state.time);
  const st=def.stages[0];
  const rk=mlRankNow(state);
  state.mainLine={id,stage:1,rankBase:rk,maxRank:rk,startAt:now,beats:{},fails:0,debt:0,
    fireOpen:false,fireScheme:null,blocked:false,hard:false,switched:false,finished:false,beatWait:0};
  if(id==='fan'){
    state.mainLine.fanBase=mlFanRivals(state).length; // 起手时六宫还有多少人：剪羽的门槛按这个折算
    state.mainLine.routeStartAt=now;
    if(!destinyChapterMode(state)&&typeof FanScroll!=='undefined')FanScroll.seed(state);
  }
  if(destinyChapterMode(state))DestinyScenes.noteContacts(state);
  state.system=state.system||{};
  for(const p of (state.plots||[])){ // 旧档遗留的“主线”条目并到命途之下，剧情账只留一条主线
    if(p&&p.id!==DESTINY_PLOT_ID&&p.line==='主线'&&p.stage==='进行中'){
      p.line='支线';p.note=(p.note?p.note+'；':'')+'归入命途之下的支线';
    }
  }
  state.system.mainQuests='命途「'+def.name+'」：'+def.sub;
  state.system.activeQuest=def.name+'·'+st.title+'：'+st.goal;
  const {p}=mainLineSync();
  chronicleAdd('入梦定途：愿作'+def.call+'，走「'+def.name+'」——'+def.sub+'。');
  if(!silent)queueQuest({kind:'new',id:'p-destiny-1',title:p.title,goal:p.goal,note:destinyChapterMode(state)?'在绘卷主动开始本章。':'第一阶关目：'+(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'?fanScrollBeatText(state.mainLine):st.beat.text),dueText:''});
  return true;
}
function applyOpeningBuff(id){ // 入梦定线时的一次性开局赏赐；改道与旧档补记不发；同一档只发一次
  if(!state||!id)return '';
  const p=state.protagonist||{};
  const ml=state.mainLine;
  if(ml&&ml.openingBuff)return ''; // 已经领过：入梦重进、手滑连点都不再叠加
  let text='';
  if(id==='tong'){
    const rels=state.relationships=state.relationships||{};
    const key=(typeof chamberFavorKey==='function'?chamberFavorKey():'')||'皇帝'; // 帝的存档键可能是本名，别往「皇帝」这个空位上发
    const rel=rels[key];
    const cur=rel&&typeof rel==='object'?(Number(rel.value)||0):(Number(rel)||0);
    if(rel&&typeof rel==='object')rel.value=cur+20;
    else rels[key]={type:'宠爱',value:cur+20};
    state.emperor=state.emperor||{};
    state.emperor.intimacy=Math.min(100,(Number(state.emperor.intimacy)||0)+10);
    text='开局之赐：帝心先偏你三分——宠爱 +20，知心 +10';
  }
  if(id==='an'){
    state.openingWoo={until:xunSerial(state.time)+2,done:false}; // 头一个月（本旬起三旬）之内，必有一人登门拉拢
    text='开局之赐：入宫头一个月内，必有人登门拉拢';
  }
  if(id==='fan'){
    p.points=(Number(p.points)||0)+100;
    state.system=state.system||{};
    state.system.points=(Number(state.system.points)||0)+100;
    const at=p.attributes=p.attributes||{};
    at['忌惮']=clamp01_100((Number(at['忌惮'])||0)+5);
    text='开局之赐：积分 +100，忌惮 +5';
  }
  if(text&&ml)ml.openingBuff=text; // 记在命途上：命途页可查，也不会再发第二次
  return text;
}
function grantMissedOpeningBuff(){ // 刚开局却漏领（入梦被打断、从命途页补选）：读档时补发一次，旧档不追溯
  if(!state||!state.mainLine||state.mainLine.openingBuff)return '';
  if((state.turn||0)>6)return '';
  const b=applyOpeningBuff(state.mainLine.id);
  if(b){chronicleAdd(b);toast(b,4200)}
  return b;
}
function openingWooActive(){
  const w=state&&state.openingWoo;
  return !!(w&&!w.done&&xunSerial(state.time)<=Number(w.until));
}
function pickWooVisitor(){ // 拉拢者：位份相近的派系领袖优先——高位者看不上低位新人是常理；不挑结怨与中宫
  const pool=consortVisitIds().filter(id=>relTier(id).key!=='feud'&&Math.abs(rankGapToMe(id))<4);
  if(!pool.length)return null;
  const leads=new Set((state.factions||[]).filter(f=>f&&!f.defunct&&f.leader).map(f=>String(f.leader)));
  const gapOf=id=>Math.abs(rankGapToMe(id));
  pool.sort((a,b)=>(leads.has(String(b))-leads.has(String(a)))||gapOf(a)-gapOf(b)||rankScoreOf(((state.npcs||{})[b]||{}).rank||rankTitleOf(b))-rankScoreOf(((state.npcs||{})[a]||{}).rank||rankTitleOf(a)));
  return {id:pool[0],kind:'consort',reason:'你新入宫，她来看你，话里带着拉拢之意'};
}
/* 命途长赐：入梦定线后一直生效，按旬封顶 */
function relNumOf(who){
  const r=((state&&state.relationships)||{})[who];
  if(r==null)return null;
  if(typeof r==='object'){const v=Number(r.value);return Number.isFinite(v)?v:null}
  const v=Number(r);return Number.isFinite(v)?v:null;
}
function relIsHatred(who){
  const r=((state&&state.relationships)||{})[who];
  return !!(r&&typeof r==='object'&&r.type==='仇恨');
}
function relSetNum(who,val){
  const rs=state.relationships=state.relationships||{};
  const r=rs[who];
  if(r&&typeof r==='object')r.value=val;
  else rs[who]={type:'好感',value:val};
}
function relSnapshotNum(){
  const m={},rels=(state&&state.relationships)||{};
  for(const who in rels){const v=relNumOf(who);if(v!=null)m[who]=v}
  return m;
}
/* 数值变动小窗：applyPatch 前后各拍一张，差额当场列出（属性／关系／银两／积分），不等旬末小结 */
function statSnapshot(){
  const p=(state&&state.protagonist)||{};
  return {at:Object.assign({},p.attributes||{}),skills:{...p.skills},rels:relSnapshotNum(),silver:Number(p.silver)||0,points:Number(state&&state.system&&state.system.points)||0};
}
function statDeltaList(b){
  const out=[],p=(state&&state.protagonist)||{},at=p.attributes||{};
  for(const k of ['忌惮','外貌','才华','体质']){
    const a=Number(b.at[k])||0,c=Number(at[k])||0;
    if(c!==a)out.push(`${k==='才华'?'慧心':k} ${c>a?'+':'−'}${Math.abs(c-a)}`);
  }
  const rels=(state&&state.relationships)||{};
  for(const who of Object.keys(b.rels)){
    const v=rels[who],n=relNumOf(who);
    if(n==null||n===b.rels[who])continue;
    const type=(v&&typeof v==='object'&&v.type)||'好感';
    out.push(`${dispName(who)} ${type} ${n>b.rels[who]?'+':'−'}${Math.abs(n-b.rels[who])}`);
  }
  const dS=(Number(p.silver)||0)-b.silver,dP=(Number(state&&state.system&&state.system.points)||0)-b.points;
  if(dS)out.push(`银两 ${dS>0?'+':'−'}${Math.abs(dS)}`);
  if(dP)out.push(`积分 ${dP>0?'+':'−'}${Math.abs(dP)}`);
  return out;
}
/* 不进 applyPatch 的本地结算（侍寝夜账、节宴献艺）也走这一步：包一层，结束后照同样口径弹变动 */
function withDeltas(fn){
  const hasAttrs=!!(state&&state.protagonist&&state.protagonist.attributes&&Object.keys(state.protagonist.attributes).length);
  const snap=hasAttrs?statSnapshot():null;
  try{return fn()}
  finally{if(snap){try{UI.flashDeltas(statDeltaList(snap))}catch(e){console.warn('[数值] 变动提示失败',e)}}}
}
function longBuffState(){
  const now=xunSerial(state.time);
  if(!state.longBuff||Number(state.longBuff.xun)!==now)state.longBuff={xun:now,tong:0,an:0};
  return state.longBuff;
}
function longBuffOneGain(who){ // 刚涨过一次好感：按命途补 1 点，返回实加数
  const ml=state&&state.mainLine;if(!ml||relIsHatred(who))return 0;
  const b=longBuffState();
  if(ml.id==='tong'){
    if(!UI.isEmperorId(who)||b.tong>=5)return 0;
    relSetNum(who,(relNumOf(who)||0)+1);b.tong++;return 1;
  }
  if(ml.id==='an'){
    if(b.an>=3)return 0;
    relSetNum(who,(relNumOf(who)||0)+1);b.an++;return 1;
  }
  return 0;
}
function longBuffAfterGains(before){ // before＝涨之前的数值快照；给每一处上涨补 1 点
  const ml=state&&state.mainLine;if(!ml||!before)return [];
  const out=[];
  for(const who in before){
    const now=relNumOf(who);
    if(now==null||!(now>before[who]))continue;
    if(longBuffOneGain(who))out.push(who+' 好感 +1');
  }
  if(out.length)toast('命途长赐：'+out.join('、'),2600);
  return out;
}
function awardQuestPoints(n){ // 任务兑现：积分由前端按条目发放，模型不写 points（提示由调用方合并成一句）
  if(!state||!n)return 0;
  const p=state.protagonist||{};
  const add=paceDelta(QUEST_POINTS*n);
  p.points=(Number(p.points)||0)+add;
  return add;
}
function longBuffQuestPoints(n,silent){ // 翻手为云：每兑现一件任务，额外 10 积分
  const ml=state&&state.mainLine;if(!ml||ml.id!=='fan'||!n)return 0;
  const p=state.protagonist||{};
  const add=paceDelta(10*n);
  p.points=(Number(p.points)||0)+add;
  if(!silent)toast('命途长赐：任务积分 +'+add,2600);
  return add;
}
function mainLineAdvance(){
  const ml=state&&state.mainLine;if(!ml||ml.finished)return false;
  const def=MAIN_LINES[ml.id];if(!def)return false;
  const now=xunSerial(state.time),st=def.stages[ml.stage-1];
  chronicleAdd(destinyChapterMode(state)?'命途「'+def.name+'」第'+ml.stage+'阶已过，见绘卷「'+DestinyScenes.card(state,ml.stage).title+'」。':'命途「'+def.name+'」第'+ml.stage+'阶「'+st.title+'」已过：'+(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'?fanScrollBeatText(ml):st.beat.text)+'。');
  if(ml.stage>=def.stages.length){
    ml.finished=true;ml.finishedAt=now;ml.beats={};
    if(heqinSecret(state))state.heqinCompletedLines=heqinCompletedLines(state);
    mainLineSync();
    const p=mainLinePlot();p.stage='已兑现';p.note='此路已走到头：'+(ml.cloudEnding||def.finale);
    queueQuest({kind:'done',id:'p-destiny-final',title:def.name+'·此路已尽',goal:ml.cloudEnding||def.finale,note:'终局条件达成；要不要就此收束，由你决定',dueText:''});
    return true;
  }
  ml.stage++;
  const nx=def.stages[ml.stage-1];
  ml.startAt=now;ml.fireOpen=false;ml.fireScheme=null;ml.fails=0;ml.debt=0;ml.beats={};ml.beatWait=0;
  state.system.activeQuest=def.name+'·'+nx.title+'：'+nx.goal;
  const {p}=mainLineSync();
  queueQuest({kind:'new',id:'p-destiny-'+ml.stage,title:p.title,goal:p.goal,note:destinyChapterMode(state)?'在绘卷主动开始本章。':'第'+ml.stage+'阶关目：'+(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'?fanScrollBeatText(ml):nx.beat.text),dueText:''});
  return true;
}
function mainLineNoteBeat(v){
  const ml=state&&state.mainLine;if(!ml||ml.finished||!v||(destinyChapterMode(state)||(fanScrollEnabled(state)&&typeof FanScroll!=='undefined')))return false;
  const c=mlStageCheck(state,ml);if(!c)return false;
  const raw=String(v).trim().toLowerCase(),id=String(c.st.beat.id).toLowerCase();
  if(!raw)return false;
  if(raw===id||raw===String(ml.stage)+'.'+id||raw.indexOf(id)>=0||raw.indexOf(String(c.st.beat.text))>=0){
    ml.beats[c.st.beat.id]=state.turn;return true;
  }
  return false;
}
function mainLineAfterSettle(chapter=null){
  const ml=state&&state.mainLine;if(!ml)return;
  if(ml.finished)return;
  if(destinyChapterMode(state))DestinyScenes.noteContacts(state);
  const rk=mlRankNow(state);
  if(rk>ml.maxRank)ml.maxRank=rk;
  else if(rk<ml.maxRank)ml.demoted=true; // 降过位：长乐岁安线的"未降位"从此不再满足
  const c=mlStageCheck(state,ml);
  mainLineSync();
  if(!c)return;
  if(destinyChapterMode(state)){
    ml.forcePass=false;ml.beatWait=0;
    if(c.done&&chapter?.route===ml.id&&chapter.k===ml.stage&&chapter.c===ml.destinyBook?.chapters?.[ml.stage])mainLineAdvance();
    return;
  }
  if(ml.forcePass&&(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'))ml.forcePass=false;
  if(ml.forcePass){
    ml.forcePass=false;
    // 旧档的命途考仍可作关目凭据，但不替代终局的数值与状态条件。
    if(ml.stage===c.def.stages.length&&!c.all){
      chronicleAdd('命途「'+c.def.name+'」：这一关赢了，终局条件仍未齐。');
      mainLineSync();return;
    }
    mainLineAdvance();return;
  }
  if(c.done){mainLineAdvance();return}
  if(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'){ml.beatWait=0;return}
  if(c.all&&!c.beatDone){
    ml.beatWait=(ml.beatWait||0)+1;
    if(ml.beatWait===4)chronicleAdd('命途「'+c.def.name+'」：门槛已足，只差一场戏——'+c.st.beat.text+'。');
  }else ml.beatWait=0;
}
function mainLineOnScheme(sc,result){
  const ml=state&&state.mainLine;if(!ml||!sc||!sc.mainLine||ml.finished)return;
  if(sc.mlStage!=null&&sc.mlStage!==ml.stage)return;
  if(destinyChapterMode(state)||(fanScrollEnabled(state)&&typeof FanScroll!=='undefined'))return;
  const def=MAIN_LINES[ml.id];if(!def)return;
  const st=def.stages[ml.stage-1];
  ml.fireOpen=false;ml.fireScheme=null;
  if(result==='win'||result==='defuse'){
    ml.beats[st.beat.id]=state.turn; // 旧档遗留的命途考：赢了以战代关目
    ml.forcePass=true;
    chronicleAdd('命途（'+st.title+'）：'+(result==='win'?'你接住了这一手':'你抢先按住了')+'——以战代关目，此阶算过。');
  }else if(result==='draw'){
    chronicleAdd('命途（'+st.title+'）：勉强挡下，这一关先记着。');
  }else{
    ml.fails=(ml.fails||0)+1;ml.debt=(ml.debt||0)+1;
    chronicleAdd('命途（'+st.title+'）：你败了这一手，记一债（'+ml.fails+'）。');
  }
  mainLineSync();
}
function mainLineBrief(){
  const ml=state&&state.mainLine;if(!ml)return '';
  const def=MAIN_LINES[ml.id];if(!def)return '';
  const st=def.stages[ml.stage-1];if(!st)return '';
  if(ml.finished)return '\n【命途·'+def.name+'】终局条件已达成（'+(ml.cloudEnding||def.finale)+'）。玩家若选择收束，可进入结局篇；不主动收束则照常过日子。';
  const c=mlStageCheck(state,ml);
  const gaps=c?c.reqs.filter(x=>!x.ok).map(x=>x.text.replace(/\s*✓$/,'')):[];
  if(destinyChapterMode(state)||(fanScrollEnabled(state)&&typeof FanScroll!=='undefined')){
    const book=ml.fanScroll;
    const restricted=book?.facts?.noPrivateVisit;
    const child=restricted&&(state.heirs||[]).find(h=>h&&(h.id||h.name)===restricted&&!h.dead&&h.alive!==false);
    return '\n【命途·'+def.name+'】主线关目只在玩家主动打开「绘卷」时推进。不要在日常对话、铺排或旬首代演关目，不得补写这条主线的角色、认亲、恩怨或宫务结果，不要写 mainBeat。可以承接已明载于大事记的事实；普通暗流照常。'+
      (child?'御前已定：主控不得单独见'+child.name+'，不安排私下见面。':'');
  }
  const lines=[];
  lines.push('【命途·'+def.name+'（'+def.sub+'）第'+ml.stage+'阶「'+st.title+'」】不设期限：门槛与关目都到了才算过阶。');
  lines.push('目标：'+st.goal);
  lines.push('门槛：'+(gaps.length?'还差 '+gaps.join('、'):'数值已足')+'；关目：'+st.beat.text+(c&&c.beatDone?'（已演毕）':'（必须在本阶的戏里真演出来，只报数值不算）'));
  lines.push('本阶接口：阻力——'+st.slots.block+'；助力——'+st.slots.help+'；意外——'+st.slots.twist+'。在途引线只要人物、事由、地点对得上接口，就并进同一场戏推进，别另开一场；一场最多吸收两条引线。');
  if(ml.beatWait>=4&&c&&c.all&&!c.beatDone)lines.push('门槛早够了，却一直没演关目：本旬务必把「'+st.beat.text+'」演出来。');
  if(ml.id==='fan'){
    const rivals=fanHostileFactions(state).map(f=>f.name);
    lines.push('【翻手为云·清册】仍在施压的派系：'+(rivals.join('、')||'无')+'；份例核查：'+(state.palaceOffice?.suspended?'暂扣':state.palaceOffice?'在手':'未掌握')+'。中立妃嫔不计入终局门槛。');
    lines.push('份例案和宫权由前端结算，不得另写领用簿证据、份例权或已立停争约的派系出手。普通场合可写有来由的撤差、倒戈、退让；派系的新闻须和现有记录一致。');
  }
  lines.push('命途的剧情账条目（p-destiny）由前端维护：不要改它的 title/goal/note/dueText/stage。关目演完时，在 statePatch 里写 "mainBeat":"'+st.beat.id+'"；没有真演就不要写。');
  return '\n'+lines.join('\n');
}
function personaActTable(){ // 本档在场人物的性情→言行对照（只列存档里真实出现的性情词）
  if(!state)return '';
  const set=new Set();
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];if(!n)continue;
    for(const t of normalizePersona(((n.profile||{}).traits)||[]))set.add(t);
  }
  const me=state.protagonist||{};
  for(const t of normalizePersona(me.personality||[]))set.add(t);
  if(!set.size)return '';
  return [...set].slice(0,10).map(t=>{const a=PERSONA_ACT[t];return a?`${t}：说话${a.voice}；做法${a.act}；雷区${a.trigger}`:''}).filter(Boolean).join('\n');
}
/* 妃嫔暗账：模型续写在途的事，前端排期、核实回写范围并结算后果。 */
const NPC_LIFE_TOPICS=['亲族','宫人','教养','技艺','宫礼','信义','营生','恩情','心愿'];
const NPC_LIFE_OFFICES=['宫人教习','宴仪协理','苑囿照料','宫册校勘','祝仪筹备','女学讲授'];
const NPC_LIFE_EFFECTS=['交好','结怨','得差','失差','立功','呈报过失'];
const NPC_LIFE_MAX_STEPS=4;
const NPC_LIFE_OFFSTAGE=/晋封|降位|升位|进封|册封|褫夺封号|废后|有孕|遇喜|喜脉|小产|诞下|皇嗣出生|赐死|杖毙|薨逝|禁足|罚俸/;
function npcLifeBook(s=state){
  return s.npcLife??(s.npcLife={news:[]});
}
function npcLifeEligible(id,n=state.npcs?.[id]){
  return isConsortNpc(id,n)&&mlFanActiveOf(state,id,n);
}
function npcLifeName(id,s=state){
  const n=s.npcs?.[id];
  if(!n)return id;
  if(!n.lifeArc?.rankChanged&&!(s.courtTable&&isConsortNpc(id,n)))return n.name||id;
  if(s.courtTable&&rankTitleOf(n.rank)==='皇后')return courtLabel('皇后',id,s)+(n.realName||'').slice(0,1)+'氏';
  const title=consortTitleOf(n.realName||n.name||id,n.rank,'',s,id);
  const clash=Object.entries(s.npcs).some(([other,x])=>x&&other!==id&&
    (other===title||x.name===title||x.realName===title||((x.lifeArc?.rankChanged||s.courtTable&&isConsortNpc(other,x))&&consortTitleOf(x.realName||x.name||other,x.rank,'',s,other)===title)));
  return clash?n.realName||id:title;
}
// 引荐是日间相见，不占翻牌；模型只演是否应允，不能直接改宠爱、忌惮或位份。
const DIALOGUE_GIFT_VERB=/送|赠|给[你您她他]|备.{0,8}(?:给|送)|(?:捎|遣|差|命).{0,8}(?:送|带)/;
const DIALOGUE_GIFT_FUTURE=/明日|改日|下(?:一)?次|下回|来旬|再见(?:面)?时|过几日|隔日|回头|过些日|来日|[一二两三四五六1-6]旬后|下[一]?旬|[上下]旬|过后|稍后|等.{1,16}(?:就|便|后)|会.{0,8}(?:送|赠|给)|(?:答应|说定|定会|一定|必).{0,8}(?:送|赠|给)/;
const DIALOGUE_GIFT_RENDITION=/(?:转述|听说|听闻|据说|提起|学着说|替.{0,4}传话|不敢应|不能答应|还没答应|没说要|不是要|不(?:用|必|想|肯|会|再)[^。！？]{0,8}(?:送|给)|不送|不给|作罢|算了|撤回|能否|可否|要不要|有空|得空|尽量|看情况|兴许|或许|也许|打算|想要|想送|想给|准备送|托你|替我|帮我|劳你|请你|可好|行不行)/;
const DIALOGUE_GIFT_NO=/[？?]|^若|若是|若有|倘|要是|如有|得空|有空|未必|恐怕|再说|试试|看能否|可否|愿不愿|能否|想要|想送|不(?:送|赠|给|必|敢|能)|请.{0,3}(?:送|给)/;
function ordinaryDialogueGiftNames(){
  return [...CRAFT_RESTOCK_POOL,...MARKET_FALLBACK.map(g=>g.name),...dressingOrnaments().map(o=>o.name),
    ...Object.values(CITY_MARKET_GOODS).flatMap(shop=>shop.stalls.flatMap(stall=>stall.goods.map(g=>g[0])))];
}
function dialogueGiftStock(text){
  const name=String(text||'').trim();
  if(dressingOrnaments().length&&Dressing.match({name}))return Dressing.stock(name);
  if(/^(?:好布|好料子|上等布料|一匹好布|好绢|素绢|素绢一匹|素缎|素缎一匹|罗缎|罗缎一匹)$/.test(name)){
    const cloth=/素缎/.test(name)?'素缎':/罗缎/.test(name)?'罗缎':'素绢';
    return {name:'上等'+cloth,mat:true,matKind:'绣',matTier:2,matTags:['布帛'],usable:false};
  }
  if(/^(?:好)?木片$/.test(name))return {name:'木片',mat:false,kind:'剧情',usable:false};
  if(/^(?:碎绢|碎绢头|碎绢片|碎绢料)$/.test(name))return {name:'碎绢',mat:true,matKind:'绣',matTier:1,matTags:['布帛'],usable:false};
  // 普通可采买之物；不凭对话复制作品、剧情钥匙、数值道具或稀有材料。
  if(CRAFT_RESTOCK_POOL.includes(name))return {name,mat:true,usable:false};
  const market=MARKET_FALLBACK.find(g=>g.name===name);
  const city=Object.values(CITY_MARKET_GOODS).flatMap(shop=>shop.stalls.flatMap(stall=>stall.goods)).find(g=>g[0]===name);
  if(city?.[3]==='mat'){
    const m=CRAFT_MATERIALS[name];
    return m?{name,mat:true,matKind:m.kind,matTier:m.tier,matTags:m.tags.slice(),usable:false}:null;
  }
  if(market||city){
    const kind=market?.kind||(city[3]==='curio'?'玩意儿':'食物');
    return {name,kind,usable:kind==='食物'||market?.usable===true,quality:market?.tier||(city[3]==='fine'?'精巧':'寻常'),
      ...(kind==='食物'?{tasteTags:normalizeFoodTasteTags(FOOD_TASTE_PRESET[name])}:{})};
  }
  return null;
}
// 对话只提交对待办的建议。每个请求拿自己的编号快照，只认本轮已呈现的证据。
const FACTION_INVITATION_REPLY='faction-invitation-reply';
const FACTION_REPLY_WORDS=/(?:答[复覆]|回[话信覆复音]|回.{1,7}(?:一句|一声)|给.{0,12}(?:准[话信]|一句话|一个答复)|回禀|禀明)/;
function factionInvitationReplyTopic(text){
  return FACTION_REPLY_WORDS.test(text)&&/入系|派系.{0,8}(?:邀|拉拢)|(?:邀|拉拢).{0,12}(?:派系|入系|一系|投靠)|(?:投靠|加入).{0,12}(?:一系|派系|邀)/.test(text);
}
function factionInvitationReplyPending(s){
  return (s.pending||[]).some(row=>row.dialogueTask?.kind===FACTION_INVITATION_REPLY);
}
function dialogueTaskManaged(x){return !!(feastDutyPending(x)||isHeirRiteRow(x)||x?.proxyGift||x?.allyVisit||x?.dialogueGift||x?.factionTalk||x?.spyLeverage||x?.id===HEQIN_LETTER_ID)}
function dialogueTaskEntries(s=state,ctx=null,hint=''){
  const peers=new Set([ctx?.who,...(ctx?.cast||[])].map(canonicalSceneWho).filter(Boolean));
  const turn=s.turn||0;
  return (s.pending||[]).filter(x=>x?.work||x?.dialogueTask)
    .filter(x=>!feastDutyPending(x)&&!x.proxyGift&&!x.spyLeverage&&x.id!==HEQIN_LETTER_ID&&pendingKey(x)!==ctx?.pendingWork?.key)
    .map((x,i)=>({x,i,relevant:peers.has(x.dialogueTask?.npc)||peers.has(x.dialogueGift?.npc)||peers.has(x.allyVisit)||
      (hint&&[pendText(x),x.work?.next].filter(Boolean).some(t=>pendingSimilar(hint,t))),
      due:x.work?.due!=null&&x.work.due<=turn}))
    .sort((a,b)=>Number(b.relevant)-Number(a.relevant)||Number(b.due)-Number(a.due)||b.i-a.i)
    .slice(0,10).map(({x},i)=>({ref:'T'+(i+1),row:x}));
}
function dialogueTaskPrompt(entries,storyOnly=false,review=null,sharedRecord=false){
  if(storyOnly&&!entries.length&&!review)return '';
  const rows=entries.map(({ref,row:x})=>({id:ref,topic:pendText(x),npc:x.dialogueTask?.npc||x.dialogueGift?.npc||x.allyVisit||undefined,
    next:x.work?.next,actor:x.dialogueTask?.actor||(x.work?.due!=null?'npc':'player'),
    due:typeof x.work?.due==='number'?turnDateLabel(x.work.due,state):undefined,
    fixed:x.allyVisit?'御前引荐':x.dialogueGift?'礼约':x.factionTalk?'退系／投靠':undefined}));
  const transcript=sharedRecord?'整场实况见上方本场完整记录。me 为玩家，npc 为发言者，括号内为动作，quote 与 rumor 不可作证。'
    :review?'整场实况（按时序）：'+JSON.stringify(review)
    :storyOnly?'只更新或完结现有待办，不新增。':'只引用本轮新言行，不引用旧话、选项或总结。';
  return (review?'\n【收场必做：整场待办审查】从头核到散场，必须返回顶层 taskUpdates 数组，无变化填 []。只看真实进展，最终已撤回的不立，不引用收场新编的话。':
    '\n【本轮待办】仅有实际进展或明确约定才填顶层 taskUpdates 数组。')+
    '每事一条（普通轮≤2，收场≤8）：{op:"add|update|done",id:"已有T编号",topic:"新增用稳定主题",npc:"在册对方",actor:"player|npc",next:"下一步",wait:约定等几旬的整数或省略,result:"仅done填success|failed",source:"player|say|act|narr",speaker:"说话或动作人的原称谓",quote:"对应的完整一句原文"}。'+
    '同事沿用编号。明确接下看谁做下一步，主控做填 player，对方答应办或考虑后回话填 npc。寒暄、犹豫、传闻、附条件未应允不立。已送达、达到目标、明确拒绝或取消才办结，准备好、计划、自述办好都不算。分开判断多件事，不改数值。'+
    '未兑现礼约加 gift:"give|receive" 与 item。主控许诺送为 give，NPC 许诺回礼为 receive，引用送礼人原话，物件可取同人紧邻动作。已收礼物不新建。御前引荐、实际退系或投靠走专门结算。'+
    (review?'\n【主控答复入系邀请】对方当面邀请且主控明确承诺日后答复，散场仍未答或撤回，记一次 add，kind:"faction-invitation-reply"，actor、source 均为 player，npc 填邀请者，保留原话日数，省略 wait。早段承诺也算。犹豫或已作答不记。答复承诺不等于入系，不改成员、不重复立账。\n':'')+
    transcript+
    (rows.length?' 当前可更新：'+JSON.stringify(rows):' 当前没有可更新的待办。');
}
const TASK_NO_PROOF=/听说|据说|传闻|听人说|听闻|也许|或许|大概|未必|恐怕|再说吧|再议吧|以后再议|有空再|得空再|回头再说|暂且不论|不知能否/;
const TASK_STILL_WAITING=/尚未|还没|还未|未到|未办|未送|没送|没收到|等.{0,10}(?:回话|答复|来报)|将要|将会|明日.{0,10}(?:送|办|去|再|交)|[改择]日.{0,10}(?:送|办|去|再|交)|备好.{0,12}(?:再|才|待|让|叫|去)|(?:若是|倘若|倘使|如果|要是)|不知是否/;
function dialogueTaskProof(v,rows,minLength=5){
  const q=typeof v.quote==='string'?v.quote.trim():'';
  if(q.length<minLength||q.length>180||!['player','say','act','narr'].includes(v.source)||TASK_NO_PROOF.test(q))return null;
  const cuts=t=>t.match(/[^。！？!?；;\n]+[。！？!?；;]*/g)||[];
  const key=t=>String(t).trim().replace(/[。！!？?；;“”「」]+$/,'').replace(/^[“”「」]+/,'').trim();
  for(const row of rows){
    if(row.type!==v.source)continue;
    if(['say','act'].includes(row.type)&&(!canonicalSceneWho(row.who)||canonicalSceneWho(row.who)!==canonicalSceneWho(v.speaker)))continue;
    const text=String(row.text||'');
    const usable=row.type==='player'?text.replace(/（[^）]*）|\([^)]*\)/g,''):text;
    if(!cuts(usable).some(line=>!/[？?]/.test(line)&&key(line)===key(q))||TASK_NO_PROOF.test(usable)||/[？?]$/.test(q))continue;
    if(v.op==='done'&&(row.type==='player'||TASK_STILL_WAITING.test(usable)))continue;
    return {quote:q,who:canonicalSceneWho(row.who),type:row.type};
  }
  return null;
}
function settleDialogueTasks(s,p,entries,rows,ctx=null,{storyOnly=false,fullReview=false}={}){
  if(!Array.isArray(p?.taskUpdates)||!s)return [];
  const events=[],refs=new Map(entries.map(x=>[x.ref,x.row])),turn=s.turn||0;
  const said=new Set([ctx?.who,...rows.filter(x=>x.type==='say'||x.type==='act').map(x=>x.who)].map(canonicalSceneWho).filter(Boolean));
  const clean=(x,n)=>typeof x==='string'?npcLifeText(x,n):'';
  for(const v of p.taskUpdates.slice(0,fullReview?8:2)){
    if(!v||!['add','update','done'].includes(v.op)||v.op==='add'&&storyOnly)continue;
    const existing=refs.get(v.id);
    if(v.op!=='add'&&!(s.pending||[]).includes(existing))continue;
    if(v.op==='add'&&v.id!=null&&v.id!=='')continue;
    const npc=existing?.dialogueTask?.npc||existing?.dialogueGift?.npc||existing?.allyVisit||canonicalSceneWho(v.npc);
    const proposed=clean(v.topic,48),step=clean(v.next,90);
    const invitation=existing?.dialogueTask?.kind===FACTION_INVITATION_REPLY||
      v.op==='add'&&(v.kind===FACTION_INVITATION_REPLY||factionInvitationReplyTopic(proposed+' '+step));
    const proof=dialogueTaskProof(v,rows,invitation&&v.op!=='done'?4:5);
    if(!proof)continue;
    if(v.op!=='add'&&proof.who&&npc&&proof.who!==npc&&
      (proof.type==='act'||v.op==='update'||!proof.quote.includes(dispName(npc))))continue;
    if(v.op==='done'&&v.result==='success'&&/(?:这就|马上|即刻|立刻|下旬|下次).{0,8}(?:去|办|送|查|回话|递交)(?!妥|完|到了|了)/.test(proof.quote))continue;
    if(invitation&&v.op!=='done'&&(proof.type!=='player'||!FACTION_REPLY_WORDS.test(proof.quote)||
      /不(?:会|必|再|想|愿|肯).{0,6}(?:答[复覆]|回[话信覆复音])/.test(proof.quote)))continue;
    const topic=v.op!=='add'?pendText(existing):invitation?'答复'+npcLifeName(npc,s)+'入系邀请':proposed;
    const next=invitation?'亲自答复入系邀请':step;
    const actor=invitation?'player':['player','npc'].includes(v.actor)?v.actor:'';
    if(v.op==='add'){
      if(invitation&&(!fullReview||!rows.some(r=>r.type==='say'&&canonicalSceneWho(r.who)===npc)))continue;
      if((s.openingRoute?.letterRulesSubmitted||heqinSecret(s))&&heqinCharterTask({t:topic,next},s))continue;
      if(!invitation&&/退系|退出.{0,10}(?:派系|一系)|改投|投靠|转投|拉拢入系|脱离.{0,12}(?:派系|一系)/.test(topic+' '+next))continue;
      const giftTask=/送|赠|回礼|收礼/.test(topic+' '+next);
      // 即时赠礼已办妥；NPC 的实际回礼必须走 receive 礼约，不能把台词记成玩家的活。
      if(giftTask&&v.gift==null&&(
        /已收下|无需再送|不必再送|已经送到|已送达/.test(next)||
        actor==='player'&&proof.type==='say'&&DIALOGUE_GIFT_FUTURE.test(proof.quote)&&DIALOGUE_GIFT_VERB.test(proof.quote)||
        (ctx?.gifts||[]).some(g=>g.kind==='gift'&&g.removed&&g.who===npc&&
          (topic.includes(g.name)||next.includes(g.name)))))continue;
      if(!topic||!next||!actor||!npc||!Object.hasOwn(s.npcs||{},npc)||!said.has(npc)||
        proof.who&&proof.who!==npc||proof.type==='narr'||
        /^(?:再议|等等|另议|回头再说|之后再看)$/.test(next))continue;
      // 对方尚未接话的请求、主控替对方承诺、未说出口的打算，不生成事项。
      if(actor==='npc'&&proof.type==='player'||actor==='player'&&proof.type==='act')continue;
      if(/(?:立刻加|扣除|自动加).{0,8}(?:好感|积分|银两|忌惮)|直接晋位/.test(topic+' '+next))continue;
      if(/代(?:送|递|转交)|(?:托|让|请|替).{0,16}(?:转交|捎给|带给|送给|转送|送到)/.test(topic+' '+next)||ctx?.maid&&/复命|(?:送|递|交|捎)(?:物|礼|给|到|去)|收礼人/.test(topic+' '+next))continue;
      if(/御前引荐|皇帝.{0,8}(?:召见|探望)|邀帝.{0,4}探望/.test(topic+' '+next))continue;
      const duplicate=(s.pending||[]).find(x=>pendingNorm(pendText(x))===pendingNorm(topic)||
        (x.dialogueTask?.npc===npc&&pendingSimilar(pendText(x),topic)));
      if(duplicate)continue;
      if((s.dialogueTaskClosed||[]).some(x=>turn-x.turn<=1&&x.npc===npc&&pendingSimilar(x.topic,topic)))continue;
      if(v.gift!=null){
        if(!['give','receive'].includes(v.gift)||v.gift==='give'&&(actor!=='player'||proof.type!=='player')||
          v.gift==='receive'&&(actor!=='npc'||proof.type!=='say'))continue;
        const giftRows=dialogueGiftPromises(s,{...ctx,who:npc,lines:[{who:proof.type==='player'?'me':'npc',name:npc,text:proof.quote}]},
          [{direction:v.gift,npc,item:v.item,quote:proof.quote}]);
        for(const row of giftRows)events.push({op:'add',row,topic:pendText(row)});
        continue;
      }
      if((s.pending||[]).some(x=>x.dialogueGift?.npc===npc&&
        (topic.includes(x.dialogueGift.item)||next.includes(x.dialogueGift.item))&&
        /送|赠|回礼/.test(topic+' '+next)))continue;
      if(/(?:答应|许诺|日后|改日|下旬|明日|回头).{0,14}(?:送你|送给|带来|给你|给您).{0,20}(?:布|绢|字|画|礼|绣|帕|糕|食)/.test(proof.quote))continue;
    }else{
      if(existing.allyVisit||existing.factionTalk)continue; // 引荐仍由游戏安排相见并结算。
      if(existing.dialogueGift){
        if(v.op!=='done')continue;
        const g=existing.dialogueGift;
        if(v.result==='success'){
          if(g.direction==='give'){
            if(!(ctx?.gifts||[]).some(gift=>gift.removed&&gift.who===g.npc&&gift.name===g.item))continue;
          }else{
            const stock=dialogueGiftStock(g.item);
            if(!stock||!(proof.type==='narr'||proof.who===g.npc)||
              ![g.item,stock.name].some(name=>proof.quote.includes(name))||
              !/送到了|送来了|已送到|递给了你|送到你|交到你|交到手|已收到|入了行囊/.test(proof.quote)||
              !dialogueGiftAlive(s,g.npc))continue;
            const raw=p.statePatch?.['inventory.add'];
            if(raw!=null)p.statePatch['inventory.add']=(Array.isArray(raw)?raw:[raw]).filter(it=>
              ![g.item,stock.name].includes(typeof it==='string'?parseLegacyItem(it,'剧情')?.name:it?.name));
            deliverDialogueGift(s,g.npc,stock);
            s.npcs[g.npc].lastDialogueGift=turn;
          }
        }else if(v.result!=='failed'||proof.who!==g.npc||!/不送了|不会送|不再送|不收|不能收|作罢|取回|收回|不作数/.test(proof.quote))continue;
      }
      if(v.op==='done'){
        if(!['success','failed'].includes(v.result))continue;
        if(!existing.dialogueGift&&pendingDeliveryOf(existing)&&v.result==='success')continue; // 有物件须走实际交付，不凭一句话扣库存。
        s.pending=s.pending.filter(x=>x!==existing);
        s.dialogueTaskClosed=[...(s.dialogueTaskClosed||[]),{topic,npc,turn}].slice(-20);
        const courtTopic=courtChronicleTopic(existing);
        if(courtTopic)rememberCourtScene(s,courtTopic,proof.quote,v.result==='failed'?'closed':'done');
        else chronicleAdd('「'+topic+'」'+(v.result==='failed'?'未成':'办结')+'。'+proof.quote);
        events.push({op:'done',row:existing,topic,result:v.result});
        continue;
      }
      if(!actor||!next||!npc||!Object.hasOwn(s.npcs||{},npc))continue;
      if(actor==='npc'&&proof.type==='player')continue;
    }
    const explicit=actor==='npc'?[1,2,3,4,5,6].find(days=>proof.quote.includes(turnDateLabel(turn+days,s))):null;
    const count=proof.quote.match(/([一二两三四五六1-6])旬/);
    const span=count?{'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6}[count[1]]||Number(count[1]):null;
    const wait=explicit??(actor==='npc'&&/(?:下旬|下一旬)/.test(proof.quote)?1:
      actor==='npc'&&span===v.wait?span:null);
    const priorDue=actor==='npc'&&existing?.dialogueTask?.actor==='npc'?existing.work?.due:null;
    const due=actor==='npc'?(priorDue!=null?Math.min(priorDue,wait!=null?turn+wait:priorDue):turn+(wait??2)):null;
    let row=existing;
    if(row?.work?.due!=null&&row.work.due<=turn&&actor==='npc'&&wait!=null){
      s.pending=s.pending.filter(x=>x!==row);
      s.dialogueTaskClosed=[...(s.dialogueTaskClosed||[]),{topic,npc,turn}].slice(-20);
      const note='到期未得到明确结果，本次未成。';
      const courtTopic=courtChronicleTopic(row);
      if(courtTopic)rememberCourtScene(s,courtTopic,note,'closed');
      else chronicleAdd('「'+topic+'」未成。'+note);
      events.push({op:'done',row,topic,result:'failed',note});
      continue;
    }
    if(!row){
      const seq=s.dialogueTaskSeq=(Number(s.dialogueTaskSeq)||0)+1;
      row={id:'dialogue-task-'+turn+'-'+seq,t:topic,createdTurn:turn,touch:turn,work:{}};
      (s.pending??=[]).push(row);
    }else if(row.work?.next===next&&row.dialogueTask?.actor===actor&&row.dialogueTask?.npc===npc&&row.work?.due===due&&row.work?.note===proof.quote)continue;
    row.dialogueTask=invitation?{actor,npc,kind:FACTION_INVITATION_REPLY}:{actor,npc};row.touch=turn;
    row.work={...row.work,next,note:proof.quote,due};
    if(v.op==='update')rememberCourtScene(s,courtChronicleTopic(row),proof.quote,'progress');
    events.push({op:v.op,row,topic});
  }
  return events;
}

const TALK_FACTION_LEAVE=/退系|(?:退出|退了|退掉|离开|脱离|抽身|脱身|划清界限|断了|辞去|不再跟|不再替|不再站).{0,16}(?:派系|那一系|那一边|一系|一派|那边|那头|名下|阵营|门下|的人|贵妃|昭仪|娘娘|来往|听命)|退出来|退出去|不再是.{0,12}(?:的人|一系)|从.{1,14}(?:抽身|退出|脱身|退出来)/;
const TALK_FACTION_JOIN=/投靠|改投|转投|(?:加入|入了|入你|入娘娘|归入|归了|站到|归到|跟着|跟了|跟定|跟您|跟你).{0,14}(?:派系|这一系|这一边|这边|一系|一边|麾下|同进退|从此|便是|走|做事)|入系/;
const TALK_FACTION_UNSURE=/若|倘|要是|只要|除非|得先|再决定|不敢|不能|不愿|不会|不想|未必|或许|也许|恐怕|听说|据说|尚未|没有|不等于|不算|再说|再议|将来|往后再|等我|等到|考虑|想想|想一想|琢磨|斟酌|思量|想清|商量|问问|权衡/;
function normalizeTalkFaction(v){
  return v&&typeof v.npc==='string'&&v.npc&&typeof v.from==='string'&&v.from&&typeof v.to==='string'?
    {npc:v.npc,from:v.from,to:v.to,commit:['leave','join'].includes(v.commit)?v.commit:'',
      ...(Number.isInteger(v.attemptTurn)?{attemptTurn:v.attemptTurn}:{})}:null;
}
function talkFactionMember(s,f,id){
  return (f?.members||[]).some(n=>factionNpcKey(s,n)===id);
}
function talkFactionSource(s,id){
  const n=s?.npcs?.[id];
  if(!n||!n.known||!isConsortNpc(id,n)||!mlFanActiveOf(s,id,n)||rankTitleOf(n.rank)==='皇后')return null;
  const live=(s.factions||[]).filter(f=>!f.defunct);
  if(live.some(f=>factionNpcKey(s,f.leader)===id))return null;
  const found=live.filter(f=>talkFactionMember(s,f,id)||f.name===n.faction);
  const own=protagonistFactionOf(s);
  return found.length===1&&found[0]!==own?found[0]:null;
}
function talkFactionDestination(s,id){
  const own=protagonistFactionOf(s);
  if(!own||!(own.player||own.leader===s.protagonist?.name)||(own.members||[]).length>=12||
     rankScoreOf(s.protagonist?.rank)<factionMemberRank(id,s))return null;
  return own;
}
function talkFactionSpeech(text){
  return String(text||'').replace(/（[^）]*）|\([^)]*\)/g,'');
}
function talkFactionIntent(s,text,from){
  const t=talkFactionSpeech(text);
  if(/不要你退|不必退|不用退|别退|收回方才|这件事作罢/.test(t))return '';
  if(TALK_FACTION_JOIN.test(t)||/跟我走|跟着我|跟我同进退|你可愿.{0,8}站我这边/.test(t))return 'join';
  if(TALK_FACTION_LEAVE.test(t)||t.includes(from.name)&&/撇开|离开|划清|不必再跟/.test(t))return 'leave';
  return '';
}
function talkFactionOffer(s,ctx,choice=''){
  const id=canonicalSceneWho(ctx?.who),from=talkFactionSource(s,id);
  if(!from)return null;
  const own=talkFactionDestination(s,id);
  const row=(s.pending||[]).find(x=>x.factionTalk?.npc===id&&x.factionTalk.from===from.name);
  const prior=(ctx?.lines||[]).slice(-12).reverse().find(x=>x.who==='me'&&talkFactionIntent(s,x.text,from));
  const intent=talkFactionIntent(s,choice,from)||(row?(row.factionTalk.to?'join':'leave'):prior?talkFactionIntent(s,prior.text,from):'');
  return intent?{id,from,own,row,intent}:null;
}
function talkFactionPrompt(s,ctx,choice=''){
  const offer=talkFactionOffer(s,ctx,choice);
  if(!offer)return '';
  const {id,from,own,row,intent}=offer;
  const rel=factionRelValue(id,s);
  return '\n【退系／投靠】'+npcLifeName(id,s)+'本人是'+from.name+'的普通成员。主控在谈'+(intent==='join'?'改投':'退系')+'；'+
    (own?'主控领着'+own.name+'，有空位。':'她可以退出，但主控没有能收她的一系；不要应允加入。')+
    '她对主控的关系值为'+(rel==null?'未定':rel)+'，先按性情、原派系恩怨与当下局势给她自己的判断，不因玩家要求就答应。'+
    (row?'旧约：'+row.work?.note+'，请只推进这件，不重建；若已到答复日，给出实际决定；确实不能应允就明确拒绝并讲缘由。这次结案，不续等或改约。':'')+
    '只有本人公开说给主控听的第一人称台词才算。同一轮顶层加 factionReply:{"decision":"wait|leave|join|commit-leave|commit-join|refuse","quote":"本人完整原话"}，不涉此事则省略。若确实接下考虑，用一句「容我想一想，下旬给你答复」；若已决定退系，以本人台词明说「我今日便退出'+from.name+'」；若已决定改投，在同一句同时明确退出旧系、加入主控这一系。未定、附条件、拒绝别写成已办。明确未来执行可说日期加动作；只答应考虑不改变名册。不要在 statePatch.factions 写这个人的归属，前端按台词结算。';
}
function talkFactionSentence(text){
  return (String(text||'').match(/[^。！？!?；;\n]+[。！？!?；;]*/g)||[]).map(x=>x.trim()).filter(Boolean);
}
function talkFactionDate(s,text){
  const now=s.turn||0;
  return [1,2,3,4,5,6].find(k=>text.includes(turnDateLabel(now+k,s)))||
    (/下旬|下一旬/.test(text)?1:Number(String(text.match(/([一二两三四五六1-6])旬后/)?.[1]||'').replace(/^[一二两三四五六]$/,x=>({'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6})[x]))||0);
}
function talkFactionDecision(s,line,from,own){
  if(!line||/[？?]|[“”「」]|听说|据说|传闻|(?:你|娘娘).{0,8}(?:让我|叫我|要我|想让我)/.test(line))return '';
  const self=/我|妾|本宫|奴婢|奴家/.test(line), leave=TALK_FACTION_LEAVE.test(line)||line.includes(from.name)&&/退出|离开|脱离|不再跟/.test(line);
  const join=TALK_FACTION_JOIN.test(line)||line.includes(own?.name||'\0')&&/加入|归到|归入|跟/.test(line);
  const towards=!!own&&(line.includes(own.name)||/投靠(?:你|您|娘娘)|跟着(?:你|您|娘娘)|(?:你|您|娘娘)(?:的|这)(?:一系|一边|边)|入(?:您|你|娘娘)(?:这一系|的派系)|改投(?:你|您|娘娘)(?!那边的人)/.test(line));
  // 本人已经在直接回答，文言台词可省主语、倒装：「下旬给娘娘一句实话」「下旬这一句，嫔妾给娘娘」。
  if(talkFactionDate(s,line)&&!/[？?]|哪日|何日|不(?:给|回|会)|若|倘|要是|得空|敢问/.test(line)&&
    /(?:这?一?句(?:实话|准话)?[，, ]*(?:嫔妾|臣妾|我|本宫)?给(?:娘娘|你|您)|给(?:娘娘|你|您)(?:一?句(?:话|实话|准话)|一个答复)|(?:向|给)(?:娘娘|你|您)(?:回话|回信|答复))/.test(line))return 'wait';
  if(!self)return '';
  if(line.includes(from.name)&&/仍(?:愿|想|决定|要)?留|愿留|留在|不改投|不退了|不会退|不退出/.test(line)&&
    !/若|倘|要是|恐怕|未定|暂时|先留|等到/.test(line))return 'refuse';
  if(/不愿|不肯|不想|不能|不会|不打算|无意|恕我/.test(line)&&leave&&!/还没|眼下|暂时|等|只怕|只要|若|倘|要是/.test(line))return 'refuse';
  if(/(?:容|给|让我|我得|我想|我须|我先|我再|本宫要|我还得|我要|我需要).{0,12}(?:想想|想一想|想[一两二三四五六]旬|考虑|斟酌|思量|琢磨|想清|权衡)/.test(line)||
      /(?:我|臣妾|嫔妾|妾身|本宫).{0,18}(?:给(?:你|您|娘娘)(?:一个)?(?:准话|答复|回话)|回(?:你|您|娘娘)(?:的话)?)/.test(line))return 'wait';
  if(!leave||TALK_FACTION_UNSURE.test(line)||/可否|不知|可以吗|何不|愿不愿|不打算|不肯|无意/.test(line))return '';
  const dated=talkFactionDate(s,line);
  const resolution=join&&towards?'join':'leave';
  if(dated&&/便|就|会|定|答应|愿|已决定|要/.test(line))return 'commit-'+resolution;
  return /已(?:经)?|今日|今天|从今|眼下|这就|现在|我(?:便|就|愿|答应|退出|离开|脱离|决定)|本宫(?:便|就|愿|答应|退出|离开|脱离|决定)|(?:妾(?:身)?|奴婢)(?:愿|答应|这就|决定)/.test(line)&&
    !/明日|明天|改日|日后|回头|择日|以后|来日|过几天/.test(line)?resolution:'';
}
function closeTalkFaction(s,row,outcome,quote='',{letter=false}={}){
  const f=row.factionTalk,id=f.npc,from=talkFactionSource(s,id), own=talkFactionDestination(s,id);
  let result='failed',note=quote;
  if(outcome!=='refuse'&&from?.name===f.from&&(outcome!=='join'||own?.name===f.to)){
    from.members=(from.members||[]).filter(n=>factionNpcKey(s,n)!==id);
    if(outcome==='join')own.members=[...(own.members||[]),id];
    const n=s.npcs[id];
    n.faction=outcome==='join'?own.name:'';
    n.factionTalkSettled=true;
    result='success';
    note=npcLifeName(id,s)+'已退出'+from.name+(outcome==='join'?'，加入'+own.name:'，没有加入其他派系')+'。';
    recalcFactionPower(s);
  }else if(outcome!=='refuse')note='原派系或可加入的派系已有变化，此前约定未能兑现。';
  s.pending=(s.pending||[]).filter(x=>x!==row);
  if(s===state){
    chronicleAdd('「'+pendText(row)+'」'+(result==='failed'?'未成':'办结')+'。'+note);
    if(letter){ // 试玩旧档可能已有同旬的「到日未表态」提醒；真正的来信覆盖它。
      const book=npcLifeBook(s),key=[s.turn||0,id,'派系/回音'].join('/');
      book.news=(book.news||[]).filter(x=>x.id!==key||!/到了约定回话的日子/.test(x.text));
    }
    if(letter||!quote)npcLifeIssue(id,'派系/回音',letter?npcLifeName(id,s)+'来信：“'+quote+'”'+(note===quote?'':' '+note):note);
  }
  return {op:'done',row,topic:pendText(row),result,note};
}
function settleTalkFaction(s,ctx,choice,rows,report,{existingOnly=false}={}){
  const offer=talkFactionOffer(s,ctx,choice);
  if(!offer||existingOnly&&!offer.row||/收回方才|不必退系|不用退系|别退系|这件事作罢/.test(talkFactionSpeech(choice)))return [];
  const {id,from,own,intent}=offer;
  let {row}=offer;
  const speech=rows.filter(x=>x.type==='say'&&canonicalSceneWho(x.who)===id).flatMap(x=>talkFactionSentence(x.text));
  const conversations=[...(ctx?.lines||[]).slice(-10).map(x=>x.text),choice];
  const explicitDateQuestion=/(?:回话|答复|准话|一句实话).{0,14}(?:日子|何时|几时|哪日)|(?:日子|何时|几时|哪日|下旬|初[一二三四五六七八九十]).{0,26}(?:回话|答复|准话)|到时.{0,20}(?:回|答复)/.test(talkFactionSpeech(choice));
  const datedContext=conversations.slice().reverse().find(t=>/下旬|下一旬|[月][上下]旬|[一二两三四五六1-6]旬后/.test(t||''));
  const shorthand=q=>explicitDateQuestion&&(/^(?:就|那就)?(?:下一?旬|(?:正月|冬月|腊月|[一二三四五六七八九十]+月)[上下]旬)(?:初[一二三四五六七八九十])?[。！!；;]?$/.test(q)||
    !!datedContext&&/^初[一二三四五六七八九十](?:就初[一二三四五六七八九十])?[。！!；;]?$/.test(q));
  const answers=speech.map(quote=>({quote,decision:talkFactionDecision(s,quote,from,own)||
    (explicitDateQuestion&&/(?:我|嫔妾|臣妾|妾身|本宫).{0,20}(?:给.{0,8}回话|去.{0,12}回话|回(?:你|您|娘娘|本宫)(?:一句|一声|话)|给.{0,8}(?:答复|一句实话|一个准话))/.test(quote)&&
      !/[？?]|若|倘|要是|不去|不会|听说|据说/.test(quote)?'wait':'')||(shorthand(quote)?'wait':'')||
    (report?.decision==='wait'&&report.quote===quote&&/答复|回话|回信|准话/.test(quote)&&
      /(?:我|妾身|本宫).{0,18}(?:会|再|先|便|就)/.test(quote)&&!/[？?]|若|倘|要是|不愿|不会|听说|据说/.test(quote)?'wait':'')})).filter(x=>x.decision);
  const reply=answers.at(-1); // 模型字段是语义提示，但不能越过现场本人台词、决议和名册校验。
  if(reply&&report?.quote===reply.quote&&report.decision!==reply.decision&&report.decision==='wait'&&reply.decision!=='wait')return [];

  if(!reply||(!row&&reply.decision==='refuse'))return [];
  const {decision,quote}=reply,turn=s.turn||0;
  // 不把「若…」「不过…」拆掉只取好听的半句。
  if(speech.some(x=>x!==quote&&/(?:但|不过|只是|除非|等我|若|倘).{0,24}(?:答应|退|入|决定|不能|不愿|不肯|行不通)|刚才那句不算/.test(x)))return [];
  if(decision==='refuse')return [closeTalkFaction(s,row,'refuse',quote)];
  if(row&&row.work?.due!=null&&row.work.due<=turn&&(decision==='wait'||decision.startsWith('commit-')))
    return [failDueFactionReply(s,row,'到了约定回话的日子，这次没有谈成。派系归属不变。')].filter(Boolean);
  if(row?.factionTalk.commit&&row.work?.due>(s.turn||0)&&decision==='wait')return [];
  const op=row?'update':'add';
  const to=intent==='join'&&own?own.name:'';
  if(!row){
    row={id:'faction-talk-'+turn+'-'+id,t:(to?'商议改投':'商议退系')+' · '+npcLifeName(id,s),createdTurn:turn,
      dialogueTask:{actor:'npc',npc:id},factionTalk:{npc:id,from:from.name,to,commit:''},work:{}};
    (s.pending??=[]).push(row);
  }
  if(decision==='leave'||decision==='join')
    return [closeTalkFaction(s,row,decision==='join'&&row.factionTalk.to?'join':'leave',quote)];
  const days=talkFactionDate(s,quote)||(decision==='wait'&&explicitDateQuestion&&/初[一二三四五六七八九十]/.test(quote)&&datedContext?talkFactionDate(s,datedContext):0);
  const commit=decision==='commit-join'&&row.factionTalk.to?'join':decision.startsWith('commit-')?'leave':'';
  if(op==='update'&&decision==='wait'&&row.work?.note===quote)return [];
  row.touch=turn;
  row.factionTalk.commit=commit;
  row.work={note:quote,next:commit?'等她依约行事。':days?'到约定日听最后答复。':'等她自己回话，可在下次见面时继续谈。',due:days?turn+days:null};
  return [{op,row,topic:pendText(row)}];
}

function talkFactionTick(){
  for(const row of [...(state.pending||[])]){
    const f=row.factionTalk;
    if(!f)continue;
    if(talkFactionSource(state,f.npc)?.name!==f.from){
      closeTalkFaction(state,row,'leave');continue;
    }
    if(f.commit&&row.work?.due!=null&&row.work.due<=(state.turn||0))closeTalkFaction(state,row,f.commit);
  }
}
function dueTalkFactionLetter(s=state){
  const turn=s.turn||0;
  return (s.pending||[]).filter(row=>{
    const f=row.factionTalk;
    return f&&!f.commit&&(row.work?.due??(row.touch??turn)+1)<=turn&&f.attemptTurn!==turn&&
      talkFactionSource(s,f.npc)?.name===f.from;
  }).sort((a,b)=>(a.work?.due??a.touch)-(b.work?.due??b.touch))[0]||null;
}
function talkFactionLetterPrompt(s,row){
  if(!row)return '';
  const f=row.factionTalk,n=s.npcs[f.npc],name=npcLifeName(f.npc,s);
  const own=talkFactionDestination(s,f.npc);
  const rel=factionRelValue(f.npc,s);
  const from=talkFactionSource(s,f.npc);
  return '\n【已到回信日，和主戏分开】'+name+'已答应给主控回话，旧话：'+JSON.stringify(row.work?.note||'')+
    '。她是'+f.from+'的普通成员，旧系当前实力 '+(from?.power??'未明')+'；她对主控的关系值 '+(rel??'未建立')+'，性情 '+normalizePersona(n.profile?.traits).join('、')+'。'+
    (f.to&&own?.name===f.to?'主控所领为'+f.to+'。':'未约加入或主控无可投派系，不能写加入。')+
    '给一封她本人写给主控的私下回信，不插到场景里，不新增人物，不改数值。到日子就给实质决定：按局势可以拒绝、退出而不投靠、或退出且明确改投约定派系。结论必须说清；不为讨好主控默认应允，也不要只回「再考虑」。用顶层 factionLetter:{id:'+JSON.stringify(row.id)+',text:"一句完整第一人称原话"}。例如「我不愿退出'+f.from+'。」或「我已经退出'+f.from+'。」'+
    (f.to&&own?.name===f.to?'改投例：「我已经退出'+f.from+'，也已加入'+f.to+'。」':'')+
    '。这封信由游戏单独显示；不再把它重写到旁白、todo、haremNews 或 statePatch。';
}
function failDueFactionReply(s,row,note){
  const f=row?.factionTalk,turn=s.turn||0;
  if(!f||!(s.pending||[]).includes(row)||(row.work?.due??Infinity)>turn)return null;
  const event=closeTalkFaction(s,row,'refuse',note);
  if(s===state){
    const book=npcLifeBook(s),key=[turn,f.npc,'派系/回音'].join('/');
    book.news=(book.news||[]).filter(x=>x.id!==key||!/到了约定回话的日子/.test(x.text));
    npcLifeIssue(f.npc,'派系/回音',note);
  }
  return event;
}
function applyTalkFactionLetter(s,row,letter){
  const f=row?.factionTalk,turn=s.turn||0;
  if(!f||!(s.pending||[]).includes(row)||f.attemptTurn===turn||dueTalkFactionLetter(s)!==row)return null;
  f.attemptTurn=turn;
  const quote=typeof letter?.text==='string'?letter.text.trim().replace(/^[「“]|[」”]$/g,''):'';
  const from=talkFactionSource(s,f.npc),own=talkFactionDestination(s,f.npc);
  const parts=talkFactionSentence(quote);
  const decisions=[...new Set(parts.map(q=>talkFactionDecision(s,q,from,own)).filter(Boolean))];
  const decision=letter?.id===row.id&&quote.length<=120&&decisions.length===1&&
    !parts.some(q=>/^(?:但|不过|只是|若|倘|要是|除非).{0,24}(?:不愿|不会|不能|退|改投|加入|才|再)/.test(q))&&decisions[0];
  // 信是已送达的本人答复。字段不能单独授权；落账仍检验原话、原派和当前名册。
  if(!['refuse','leave','join'].includes(decision)||decision==='join'&&(!f.to||own?.name!==f.to))
    return failDueFactionReply(s,row,'这次未收到能定下去留的答复，商议到此为止。派系归属不变。');
  return closeTalkFaction(s,row,decision,quote,{letter:true});
}
function dialogueGiftAlive(s,id){
  const n=s.npcs?.[id];
  return !!(n&&n.known!==false&&mlFanActiveOf(s,id,n)&&!npcLifeRestricted(n));
}
// 模型漏报礼约时，只从本轮真的说出口的送礼承诺补记；不生成台词，也不把点选的接话或请求当作承诺。
function dialogueGiftBackfill(s,ctx,rows){
  if(!ctx||ctx.pendingWork||ctx.intrigue||ctx.scheme||ctx.promotion)return [];
  if(!rows.some(r=>['say','player'].includes(r.type)&&DIALOGUE_GIFT_FUTURE.test(r.text)&&DIALOGUE_GIFT_VERB.test(r.text)))return [];
  const focused=canonicalSceneWho(ctx.who);
  const speakers=new Set(rows.filter(r=>r.type==='say').map(r=>canonicalSceneWho(r.who)).filter(Boolean));
  if(focused)speakers.add(focused);
  const result=[];
  for(const npc of speakers){
    if(!dialogueGiftAlive(s,npc))continue;
    result.push(...dialogueGiftBackfillFor(s,ctx,rows,npc,npc===focused,2-result.length));
    if(result.length>=2)break;
  }
  return result;
}
function dialogueGiftBackfillFor(s,ctx,rows,npc,allowPlayer,max){
  const history=(ctx.lines||[]).filter(l=>!l.rumor&&(l.who==='me'||l.who==='npc'&&canonicalSceneWho(l.name)===npc)).slice(-8);
  const namedOthers=Object.keys(s.npcs||{}).filter(id=>id!==npc).flatMap(id=>[id,s.npcs[id]?.name,s.npcs[id]?.realName])
    .filter(n=>typeof n==='string'&&n.length>=2);
  const choices=giving=>[...new Set(giving?(s.inventory||[]).filter(giftAllowed).map(it=>it.name):
    [...ordinaryDialogueGiftNames(),'碎绢','素绢','素缎','罗缎','好布','好绢','好料子','上等布料','好木片','木片'])]
    .filter(n=>n.length>=2&&n.length<=46).sort((a,b)=>b.length-a.length);
  const plain=t=>String(t||'').replace(/（[^）]*）|\([^)]*\)/g,'').trim();
  const sentences=t=>plain(t).match(/[^。！？!?；;\n]+[。！？!?；;]*/g)||[];
  const concrete=(ns,t)=>{
    const hits=ns.filter(n=>t.includes(n));
    const distinct=hits.filter(n=>!hits.some(other=>other!==n&&other.includes(n)));
    return distinct.length===1?distinct[0]:'';
  };
  const accept=/也好|甚好|就(?:要|用|收)这|(?:就|便)收下|(?:愿|乐意)收|有劳|劳你|费心|不嫌|我收|收下/;
  const conditional=/若|倘|要是|如果|只要|如有|须待|除非/;
  const send=/送(?:到|来|去|给|上)?|赠(?:给|予)?|(?:递|捎|带)(?:到|来|去|给)|给(?:你|您|娘娘|妹妹)/;
  const direct=(q,giving)=>!DIALOGUE_GIFT_NO.test(q)&&!DIALOGUE_GIFT_RENDITION.test(q)&&!conditional.test(q)&&
    !/转送|转交|送人|送她|送他|给她送|给他送/.test(q)&&!namedOthers.some(n=>q.includes(n))&&
    DIALOGUE_GIFT_FUTURE.test(q)&&send.test(q)&&
    (giving||!/(?:请|让|叫|命|劳烦)(?:娘娘|您|你)/.test(q));
  const result=[];
  for(const [at,row] of rows.entries()){
    if(result.length>=max)break;
    const giving=row.type==='player';
    if(giving?!allowPlayer:row.type!=='say'||canonicalSceneWho(row.who)!==npc)continue;
    const ns=choices(giving);
    const speech=plain(row.text);
    const qs=sentences(speech);
    for(let i=0;i<qs.length&&result.length<max;i++){
      const q=qs[i].trim();
      if(!direct(q,giving))continue;
      const previous=qs[i-1]||'';
      // 「若有……。我下旬送来」仍受这个条件约束，不能借断句变成无条件的约。
      if(conditional.test(previous)&&!send.test(previous)&&/^(?:若|倘|要是|如果|只要|如有|须待|除非)/.test(previous.trim()))continue;
      let item=concrete(ns,q),anchor=false;
      if(!item&&i>0&&!DIALOGUE_GIFT_RENDITION.test(previous)&&!conditional.test(previous)&&
          !qs[i-1].includes('没有')){
        const prev=concrete(ns,qs[i-1]);
        if(prev&&/有|留|手边|现成|备好|罢了|而已/.test(qs[i-1]))item=prev,anchor=true;
      }
      if(!item&&!giving&&/我|奴婢|嫔妾|臣妾|本宫|朕/.test(q)){
        // 动作只负责消解「送去」指的哪件物品，必须是同一位 NPC 临近台词的持物动作；
        // 主控本轮也确实在谈同一件物品。旁人动作、不同物件、转述、单纯拿出皆不是送礼承诺。
        const earlier=rows.slice(0,at);
        const act=earlier.at(-1);
        const bound=act?.type==='act'&&canonicalSceneWho(act.who||ctx.who)===npc&&
          /袖中|袖口|手里|手中|掌中|手上|手心|拿|捧|攥|取出|摁|按|抚|握/.test(act.text)&&
          !DIALOGUE_GIFT_RENDITION.test(act.text)&&!conditional.test(act.text)&&
          !/[「『“]/.test(act.text)?concrete(ns,act.text):'';
        const player=plain(earlier.find(r=>r.type==='player')?.text);
        if(bound&&sentences(player).some(t=>concrete(ns,t)===bound)&&
            !sentences(player).some(t=>t.includes(bound)&&/不要|不必送|不用送|别送|不收|不想收/.test(t))){
          item=bound;anchor=true;
        }
      }
      if(!item&&!giving&&/我|奴婢|嫔妾|臣妾|本宫|朕/.test(q)){
        // 「碎绢也好」必须对上该 NPC 先提出的那一件，不能拿请求中的物品猜。
        const yes=plain(rows.find(r=>r.type==='player')?.text);
        const picked=concrete(ns,yes);
        const offered=history.slice(0,-1).findLast(l=>l.who==='npc')?.text;
        if(picked&&accept.test(yes)&&!DIALOGUE_GIFT_RENDITION.test(yes)&&!conditional.test(yes)&&
            offered?.includes(picked)&&send.test(offered)&&!/[不没](?:送|收)|不必|罢了不/.test(yes)){
          item=picked;anchor=true;
        }
      }
      if(!item)continue;
      if(qs.slice(i+1).some(t=>/(?:不送了|不再送|改送|不作数|收回|作罢|方才说错)/.test(t)&&
        (!concrete(ns,t)||concrete(ns,t)===item)))continue;
      const full=anchor&&i>0&&previous.includes(item)?previous.trim()+q:q;
      const proof=full.length<=140&&DIALOGUE_GIFT_VERB.test(full)?full:q;
      const events=dialogueGiftPromises(s,{...ctx,lines:[{who:giving?'me':'npc',name:npc,text:speech}]},
        [{direction:giving?'give':'receive',npc,item,quote:proof}],{linkedItem:anchor?item:''});
      result.push(...events);
    }
  }
  return result;
}
function dialogueGiftPromises(s,scene,raw,{linkedItem=''}={}){
  if(!Array.isArray(raw)||!scene?.lines?.length)return [];
  const out=[],turn=s.turn||0;
  for(const v of raw.slice(0,4)){
    if(!['give','receive'].includes(v?.direction))continue;
    const id=canonicalSceneWho(v.npc),giving=v.direction==='give';
    const item=typeof v.item==='string'?v.item.trim():'';
    const q=typeof v.quote==='string'?v.quote.trim():'';
    if(!id||!dialogueGiftAlive(s,id)||item.length<2||item.length>46||q.length<7||q.length>140||
      (item!==linkedItem&&!q.includes(item))||!DIALOGUE_GIFT_VERB.test(q)||!DIALOGUE_GIFT_FUTURE.test(q)||DIALOGUE_GIFT_NO.test(q)||DIALOGUE_GIFT_RENDITION.test(q))continue;
    const lines=scene.lines;
    const names=[id,s.npcs[id].realName,s.npcs[id].name,npcLifeName(id,s)].filter(Boolean);
    const from=i=>giving?lines[i].who==='me':lines[i].who==='npc'&&canonicalSceneWho(lines[i].name)===id;
    const at=lines.findLastIndex((l,i)=>{
      if(!from(i))return false;
      const speech=String(l.text||'').replace(/（[^）]*）|\([^)]*\)/g,'');
      const loc=speech.indexOf(q);
      if(loc<0)return false;
      const sentenceBefore=speech.slice(0,loc).split(/[。！!？?；;]/).at(-1);
      const sentenceAfter=speech.slice(loc+q.length).split(/[。！!？?；;]/)[0];
      return !DIALOGUE_GIFT_NO.test(sentenceBefore+sentenceAfter)&&
        (!giving||canonicalSceneWho(scene.who)===id||names.some(n=>q.includes(n)));
    });
    if(at<0||lines.slice(at+1).some((l,k)=>from(k+at+1)&&
      /不用送|不必送|不必给|不送了|不给了|作罢|算了|改送|收回|不作数|已收下|已送你/.test(l.text)))continue;
    if((scene.gifts||[]).some(g=>g.removed&&g.who===id&&g.name===item))continue;
    const stock=giving?null:dialogueGiftStock(item);
    if((s.pending||[]).some(x=>x.dialogueGift?.npc===id&&x.dialogueGift.direction===v.direction&&
      (x.dialogueGift.item===item||stock&&dialogueGiftStock(x.dialogueGift.item)?.name===stock.name)))continue;
    if(!giving&&!stock)continue;
    if((s.dialogueTaskClosed||[]).some(x=>x.turn===turn&&x.npc===id&&x.topic==='等'+npcLifeName(id,s)+'送来 · '+item))continue;
    if(giving&&/剧毒|信物|御赐|禁物|当票/.test(item))continue;
    const name=npcLifeName(id,s);
    const note=giving?'答应'+name+'日后送去「'+item+'」。':name+'答应差人送来「'+item+'」。';
    const next=giving?'备好后，选择行囊中的「'+item+'」送给'+name+'。':'等'+name+'遣人送来。';
    const date=q.match(/(明年|今年)?(正|冬|腊|十一|十二|[一二三四五六七八九十]|1[0-2]|[1-9])月([上下])旬/);
    const later=q.match(/(?:等|再过|过)?([一二两三四五六1-6])旬(?:后|以后)/)?.[1];
    let due=turn+(later?(later==='两'?2:cnNum(later)):1);
    if(!giving&&date){
      if(!s.time)continue;
      const month=({正:1,冬:11,腊:12})[date[2]]||cnNum(date[2]);
      const year=Number(s.time.year)||1;
      const serial=xunSerial({year:year+(date[1]==='明年'?1:0),month,xun:date[3]+'旬'});
      const now=xunSerial(s.time);
      const span=serial-now;
      // 没说年份时最多看未来六旬，腊月可跨年；不把刚过的日子误排到下一年。
      const wait=span>0?span:!date[1]&&span<0?span+24:0;
      if(wait<=0||wait>(date[1]?47:6))continue;
      due=turn+wait;
    }
    const row={id:'dialogue-gift-'+turn+'-'+v.direction+'-'+id+'-'+item,
      t:giving?'送'+name+' · '+item:'等'+name+'送来 · '+item,
      touch:turn,createdTurn:turn,
      dialogueGift:{npc:id,direction:v.direction,item},
      work:{note,next,due:giving?null:due,...(giving?{delivery:{name:item}}:{})}};
    (s.pending??=[]).push(row);
    out.push(row);
  }
  return out;
}
function deliverDialogueGift(s,id,stock){
  const item={...stock,count:1,src:npcLifeName(id,s)+'赠',note:'应先前约定送来。'};
  if(stock.kind==='首饰'){
    const imperial=isEmperorInSave(s,id);
    item.src=imperial?'御赐':item.src;
    item.note=item.src+' · 依约送来';
    item.pawnable=!imperial;
  }
  craftPushItemTo(s,item);
}
function dialogueGiftArrivalTick(){
  const turn=state.turn||0;
  for(const row of (state.pending||[]).slice()){
    const g=row.dialogueGift;
    if(g?.direction!=='receive'||!Number.isInteger(row.work?.due)||row.work.due>turn)continue;
    state.pending=state.pending.filter(p=>p!==row);
    if(!Object.hasOwn(state.npcs||{},g.npc))continue;
    const stock=dialogueGiftStock(g.item),name=npcLifeName(g.npc);
    if(!stock||!dialogueGiftAlive(state,g.npc)){
      npcLifeIssue(g.npc,'约定/未到',name+'先前答应送来的「'+g.item+'」未能送到。没有物品入囊。');
      continue;
    }
    const n=state.npcs[g.npc];
    n.lastDialogueGift=turn;
    deliverDialogueGift(state,g.npc,stock);
    state.dialogueTaskClosed=[...(state.dialogueTaskClosed||[]),{topic:pendText(row),npc:g.npc,turn}].slice(-20);
    npcLifeIssue(g.npc,'约定/送到',name+'依约差人送来「'+stock.name+'」×1，已入行囊。');
  }
}
function allyVisitEligible(s,id){
  const n=s?.npcs?.[id];
  if(!n||n.known===false||!isConsortNpc(id,n)||!mlFanActiveOf(s,id,n)||rankTitleOf(n.rank)==='皇后'||courtInPeril(id,s))return false;
  const own=protagonistFactionOf(s);
  return s.familyHouse?.sister===id||!!own&&[own.leader,...(own.members||[])].some(member=>factionNpcKey(s,member)===id);
}
function allyVisitNames(s,id){
  const n=s.npcs[id];
  return [...new Set([id,n.name,n.realName,npcLifeName(id,s),...(s.familyHouse?.sister===id?['族妹','堂妹']:[])])]
    .filter(name=>typeof name==='string'&&name.length>=2);
}
const ALLY_VISIT_ACTION=/(?:看[看望她一]|去看|探望|见[见她一面]|一见|召见|去她|瞧[瞧她一]|去.{0,10}(?:坐坐|用茶|说话)|叫.{0,10}(?:来|到))/;
function allyVisitTarget(s,text){
  // 只从玩家说出的台词找已知盟友；括号里没说出口的盘算不算请托。
  const speech=String(text||'').replace(/（[^）]*）|\([^)]*\)/g,'');
  if(!ALLY_VISIT_ACTION.test(speech)||
    !/请|求|盼|希望|劳烦|不妨|愿不愿|能否|可否|肯不肯|可愿|要不要|有空|得空|多去/.test(speech)||
    /(?:不必|不要|不用|别|不许|不想让).{0,4}(?:去看|去见|探望|召见)|收回/.test(speech))return '';
  const ids=Object.keys(s.npcs||{}).filter(id=>allyVisitEligible(s,id)&&allyVisitNames(s,id).some(name=>speech.includes(name)));
  return ids.length===1?ids[0]:'';
}
function allyVisitOffer(s,scene,choice){
  if(!scene||!isEmperorInSave(s,scene.who))return null;
  const id=allyVisitTarget(s,choice);
  if(id)return {id,round:scene.round};
  const prior=scene.allyVisitOffer;
  if(!prior||scene.round-prior.round>2||!allyVisitEligible(s,prior.id))return null;
  if(/不必|不要|不用|算了|别去|收回|改说|另一件/.test(choice))return null;
  return prior;
}
function allyVisitPending(s=state){
  return (s.pending||[]).find(item=>item.allyVisit&&Number.isInteger(item.work?.due));
}
function allyVisitPrompt(s,offer){
  if(!offer)return '';
  const id=offer.id,name=npcLifeName(id,s),book=s.npcLife;
  const next=turnDateLabel((s.turn||0)+1,s),pending=allyVisitPending(s);
  if(pending?.allyVisit===id)return '\n【引荐】已约好在'+turnDateLabel(pending.work.due,s)+'去见'+name+'，同一件事不重约。';
  if(pending)return '\n【引荐】已有一桩待赴的引荐，眼下不再应第二桩；可说明御前暂排不开。';
  if((book?.allyVisitAfter??0)>(s.turn||0))return '\n【引荐】最近刚议过一次引荐；若玩家再提，这一轮不能承诺另排探望。';
  return '\n【引荐】玩家向皇帝提请日间见「'+name+'」（在册键 '+JSON.stringify(id)+'）。她不是当场说话人。不必强行答应；只在玩家仍在谈这桩请托时接话，婉拒、观望也可。皇帝若明确承诺，在 scene.parts 用 who="皇帝" 的 say 说出会在'+next+'亲自去看她或召她相见，同时顶层加 allyVisit:{"target":'+JSON.stringify(id)+',"quote":"逐字摘录这一句完整承诺"}。例如：「朕答应你，'+next+'去看看她。」配相同的 quote；「朕知道了」「得空再说」「若是得空，朕再去」都不算，不写字段。不要替她答话、抢演见面、许诺侍寝或直接加宠、晋位。';
}
function acceptAllyVisit(s,offer,data,parts){
  if(!offer||!data||data.target!==offer.id||!allyVisitEligible(s,offer.id)||s.emperor?.absence)return null;
  const q=typeof data.quote==='string'?data.quote.trim():'';
  if(q.length<7||q.length>140||!ALLY_VISIT_ACTION.test(q)||
    /[？?]|得空|有空|再说|再议|未必|不一定|不去|不会|或许|也许|若|倘|要是|视情|看情况|不宜|恐怕|不能|不便|改日|来日|哪天|明日|今日|今夜|今晚|明晚|侍寝|翻牌/.test(q)||
    !/(?:朕.{0,28}(?:会|就|定|答应|去|召)|下旬|[月][上下]旬|下一旬)/.test(q))return null;
  const due=(s.turn||0)+1;
  const dated=q.match(/(?:明年|今年)?(?:正月|冬月|腊月|[一二三四五六七八九十]+月)[上下]旬/g)||[];
  if(dated.some(date=>date.replace(/^今年/,'')!==turnDateLabel(due,s)))return null;
  if(/下旬/.test(q)&&!dated.length&&!turnDateLabel(due,s).endsWith('下旬'))return null;
  const names=allyVisitNames(s,offer.id);
  if(!names.some(name=>q.includes(name))&&!/她|你那位|这个人/.test(q))return null;
  if(!(parts||[]).some(p=>{
    if(p?.type!=='say'||!isEmperorInSave(s,p.who))return false;
    const line=String(p.text||'');
    const hit=line.indexOf(q);
    if(hit<0)return false;
    // 不允许从「若得空，朕就去……」这类附条件的完整台词截掉前半冒充承诺。
    const before=line.slice(0,hit).split(/[。！!？?；;]/).at(-1);
    const after=line.slice(hit+q.length).split(/[。！!？?；;]/)[0];
    return !/若|倘|要是|得空|有空|未必|不一定|再议|罢了|不算|算了|不能|只怕|恐怕/.test(before+after)
      &&!/^\s*[，,、：:]*\s*(?:但|不过|只是|可若)/.test(after);
  }))return null;
  const book=npcLifeBook(s),turn=s.turn||0;
  if(allyVisitPending(s)||(book.allyVisitAfter??0)>turn)return null;
  const id=offer.id,name=npcLifeName(id,s);
  (s.pending??=[]).push({id:'ally-visit-'+turn+'-'+id,t:'御前引荐 · '+name,
    touch:turn,createdTurn:turn,allyVisit:id,work:{due,note:'皇帝已应下相见。',next:'等御前相见后的回话。'}});
  return {id,due};
}
function npcLifeAllyVisitTick(){
  const book=npcLifeBook(),row=allyVisitPending(),turn=state.turn||0;
  if(!row||row.work.due>turn)return false;
  state.pending=state.pending.filter(item=>item!==row);
  const id=row.allyVisit;
  if(!Object.hasOwn(state.npcs||{},id))return false;
  const n=state.npcs[id],name=npcLifeName(id);
  if(!allyVisitEligible(state,id)||npcLifeRestricted(n)||state.emperor?.absence){
    const reason=state.emperor?.absence?'圣驾不在宫中':!mlFanActiveOf(state,id,n)||npcLifeRestricted(n)?
      name+'不便出面':name+'已不在这次引荐的范围内';
    npcLifeIssue(id,'引荐/未见','此前约好的相见未能成行：'+reason+'。这次未结算宠爱。');
    return false;
  }
  book.allyVisitAfter=turn+3;
  // 到期时按她的性情、已有帝宠结算。礼节性相见不涨；只有当众再传见才涨忌惮。
  const traits=normalizePersona(n.profile?.traits);
  const favor=clamp01_100(Number(n.favor)||0);
  const guarded=traits.some(t=>/怯懦|清傲|冷淡|淡泊|孤傲/.test(t));
  const warm=traits.some(t=>/风趣|爽直|机敏|圆滑|温厚|大气/.test(t));
  const promising=(warm&&!guarded)||favor>=45;
  const publicSign=promising&&favor>=30&&!guarded;
  const gain=guarded&&favor<45?0:promising?4:2;
  const fear=npcFearOf(n,id);
  n.favor=clamp01_100(favor+gain);
  if(publicSign)n.fear=clamp01_100(fear+2);
  const result=publicSign?'相谈投契，临走前当着随驾宫人的面又约了下回。':
    gain===4?'相谈投契，御前留她多说了一会儿话。':gain===2?'说了几句近况，御前比先前多了些印象。':'只循礼问了几句近况，并未多留。';
  const deltas=['宠爱 '+(n.favor>favor?'+'+(n.favor-favor):'未变'),publicSign&&n.fear>fear?'忌惮 +'+(n.fear-fear):''].filter(Boolean);
  npcLifeIssue(id,'引荐/相见','皇帝依约见了'+name+'。'+result+'（'+deltas.join('，')+'）');
  if(publicSign)recalcFactionPower(state);
  return true;
}
// 内测只向配置的「其他用途」合写一次。按刚结束的那一旬存一份原事，交集两头各有自己的理由。
// 交集不重复存、也不重复结算。人物称谓可以变，记录用不变的存档键。
function npcJournalEnabled(){
  return typeof location!=='undefined'&&location.hostname==='dev.hongqiangyin-preview.pages.dev';
}
function npcJournalOwners(row){
  return row.partner?[row.who,row.partner]:[row.who];
}
function npcJournalSide(row,id){
  const primary=id===row.who,own=primary||id===row.partner;
  if(!own&&!row.guests?.includes(id))return;
  const others=[row.who,row.partner,...(row.guests||[])].filter(x=>x&&x!==id);
  // 同段可以出现第三个人，交情的变化只属于实际交手的两人。
  const linked=primary||id===(row.tieWith||row.partner||row.guests?.[0]);
  return {own,others,why:primary?row.why:id===row.partner?row.motive:'',text:row.text,
    other:primary&&row.tieWith?row.tieWith:others[0],tie:linked?row.tie:undefined};
}
// 页在入账后不再修改。久未分到篇幅的人也从自己的上一次接起，长档只扫一次，提示仍只带最近两步。
const npcJournalCache=new WeakMap();
function npcJournalRecent(id){
  const pages=state.npcLife?.journals;
  if(!pages?.length)return [];
  let index=npcJournalCache.get(pages);
  if(index?.last!==pages.at(-1)){
    index={last:pages.at(-1),byPerson:new Map()};
    npcJournalCache.set(pages,index);
  }
  if(index.byPerson.has(id))return index.byPerson.get(id);
  const out=[];
  for(let i=pages.length-1;i>=0&&out.length<2;i--){
    const page=pages[i],row=page.rows.find(r=>r.who===id||r.partner===id)||page.rows.find(r=>r.guests?.includes(id));
    if(row)out.push({...npcJournalSide(row,id),turn:page.turn,names:page.names});
  }
  index.byPerson.set(id,out);
  return out;
}
function npcJournalPeople(c,r){
  // 未经手的旁观者不能只因挂在旧名单上，就成了这一次的知情人。
  const ids=[r.by,r.against,r.tip?.who,...(r.about||[])];
  for(const id of [c.actor,c.victim,c.witness,c.deceased]){
    if(id&&(r.fact?.includes(npcLifeName(id))||r.fact?.includes(id)))ids.push(id);
  }
  if(r.input||!ids.some(Boolean))ids.push(c.actor,c.victim);
  return [...new Set(ids.filter(Boolean))];
}
// 账上留旧称，送去续写的前情沿用今天的称谓。避开同一人晋位后把旧称和新称当成两人。
function npcJournalRetell(id,row,text){
  if(!text)return '';
  const changed=[];
  for(const k of [id,...row.others]){
    if(!state.npcs[k])continue;
    const old=row.names?.[k]||state.npcs[k].name||k,now=npcLifeName(k);
    if(old!==now&&old.length>1&&text.includes(old)&&!now.includes(old))changed.push([old,now]);
  }
  if(!changed.length)return text;
  // 一次性替换，不能把两人先后升位时的称谓再换第二次。
  const replacements=new Map(changed);
  return text.replace(new RegExp([...replacements.keys()].sort((a,b)=>b.length-a.length)
    .map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'),t=>replacements.get(t));
}
// 连续给弱模型看同一段原文，很容易下旬只把旧事改写一遍。漏写后只提醒牵涉的人和结果，
// 原文仍供核对重复，不触发重试。若只有一句话，宁可交代来往双方，也不截断句子编出新意思。
function npcJournalPast(recent,turn){
  if(!recent)return '';
  const last=state.npcLife?.journalStat;
  if(!last||last.turn!==turn-1||last.missed||last.count>=last.size||recent.turn>=turn-1){
    return (turn-recent.turn>1?'早先':'上回')+'已办 '+recent.text;
  }
  const prior=recent.others.filter(id=>state.npcs[id]).map(id=>npcLifeName(id)).join('、');
  const clauses=recent.text.split(/[，。；！？]/).filter(Boolean);
  const result=clauses.length>1&&clauses.at(-1).length>=5?clauses.at(-1):'';
  return (prior?'此前牵涉'+prior+'。':'')+(result?'上回结果是“'+result+'”。':'')+'上次缺了下文，换个办法迈出新的一步。';
}
function npcJournalLine(id,earlier,roster){
  const n=state.npcs[id],a=n.lifeArc||{},past=npcJournalRecent(id);
  const known=a.ledger?.at(-1),turn=state.turn||0;
  const last=past[0];
  const recent=last&&{...last,text:npcJournalRetell(id,last,last.text)};
  const motive=last?.why?last:past[1];
  const ties=Object.entries(a.ties||{}).filter(([key,v])=>npcLifeEligible(key)&&Math.abs(v)>=8)
    .sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,2).map(([key,v])=>(v>0?'亲近':'与')+npcLifeName(key)+(v>0?'':'结怨'));
  const lead=[courtPortrait(id,false,true),...ties,npcLifeRestricted(n)&&'停牌',courtInPeril(id)&&'病中不能出门',a.pregnancy?.confirmed&&'身孕已明',
    a.postpartumUntil>turn&&'产后休息'].filter(Boolean).join(' ');
  const previous=npcJournalPast(recent,turn);
  const memory=[
    motive?.why&&'起因 '+npcJournalRetell(id,motive,motive.why),
    courtCounselMemory(id),
    known&&(!recent||known.turn>=recent.turn)&&'实情 '+known.fact,
    a.next&&!a.fixed&&'原打算 '+a.next,
    a.next&&a.fixed&&'此事由游戏另结，避开原事另写一面',
    n.memories?.at(-1)?.turn===turn&&'当面 '+String(n.memories.at(-1).text||'').slice(0,48)
  ].filter(Boolean);
  const line=lead+(memory.length?'｜'+memory.join(' '):'');
  // 先列已结束的经过，再给人物此刻的处境。交汇只给一份，不让模型对着原句填空。
  if(previous&&earlier){
    const standalone=previous.includes(npcLifeName(id))&&previous.includes('已办 ');
    earlier.add(standalone?previous:npcLifeName(id)+' '+previous);
  }
  if(roster)roster.push(line);
  return line+(previous?' '+previous:'');
}
// 预取不能预结夜账或掷判决。过旬时复用同一组候选排序，实际名单、资格、应变仍由 courtDocket 重查。
function npcJournalDraw(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
// 建议相遇人选，给已有来往和久未与人交集的人机会。模型可以另择对象，不规定她们争什么、如何收场。
function npcJournalGroups(people,draw){
  const free=people.filter(p=>!courtInPeril(p.id)&&!npcLifeRestricted(state.npcs[p.id]));
  const choices=[],pairs=new Map();
  for(let i=0;i<free.length;i++)for(const b of free.slice(i+1)){
    const a=free[i],x=state.npcs[a.id],y=state.npcs[b.id];
    const tie=Math.abs(courtTie(a.id,b.id)),met=npcJournalRecent(a.id).filter(r=>r.other===b.id&&state.turn-r.turn<=3).length;
    const score=Math.min(tie,16)+(x.faction&&x.faction===y.faction?6:0)+(x.child&&y.child?8:0)+
      (!npcJournalRecent(a.id)[0]?.other?4:0)+(!npcJournalRecent(b.id)[0]?.other?4:0)-met*15+draw()*26;
    choices.push({a,b,score});
  }
  const size=Math.min(Math.floor(free.length/2),Math.ceil(people.length/5));
  for(const {a,b} of choices.sort((a,b)=>b.score-a.score)){
    if(pairs.size>=size*2)break;
    if(pairs.has(a)||pairs.has(b))continue;
    pairs.set(a,b);pairs.set(b,a);
  }
  return pairs;
}
function npcJournalRequest(seed){
  const turn=state.turn||0;
  const ids=Object.keys(state.npcs||{}).filter(id=>npcLifeEligible(id));
  if(!ids.length||state.butterflyEnd)return;
  // 上回遗漏的人排前面。长档只取每人的近两步，不发送整本账或整段对话。
  const last=id=>npcJournalRecent(id).find(r=>r.own)?.turn??-1;
  ids.sort((a,b)=>Number(!!lastCourtCounsel(b,turn))-Number(!!lastCourtCounsel(a,turn))||last(a)-last(b));
  const earlier=new Set(),roster=[];
  const people=ids.map(id=>({id,name:npcLifeName(id),rev:state.npcs[id].lifeArc?.rev||0,line:npcJournalLine(id,earlier,roster)}));
  const settled=courtCurrents().flatMap(c=>c.trail.filter(r=>r.turn===turn).map(r=>r.fact)).slice(-3);
  const draft=courtDocket(turn+1,npcJournalDraw(seed));
  const hasReply=draft?.id&&courtCurrents().some(c=>c.id===draft.id&&c.reply?.turn===turn+1&&c.reply.revision===draft.revision);
  const docket=hasReply?null:draft;
  const plan=docket?courtPlanPrompt(docket,null,false,true):'';
  const meet=npcJournalGroups(people,npcJournalDraw(seed^0x83f61bac));
  const table=Object.fromEntries(people.map(p=>[p.name,{私心:'',经过:''}]));
  const listeners=people.filter(p=>lastCourtCounsel(p.id,turn));
  for(const p of listeners)table[p.name]={回话:'',...table[p.name]};
  const open=people.filter(p=>!courtInPeril(p.id)&&!npcLifeRestricted(state.npcs[p.id]));
  const visible=open.find(p=>listeners.includes(p))||(open.length?open[(seed>>>0)%open.length]:null);
  for(let i=0;i<people.length;i++){
    const p=people[i],other=meet.get(p);
    if(other)roster[i]+='｜可找'+other.name;
    if(p===visible)roster[i]+='｜当众';
  }
  const prior=earlier.size?'【前情，已经结束】\n'+[...earlier].join('\n')+'\n【此刻的处境】\n':'';
  // 写下那行的行号和行动。局中已换人时按原名册重核，绝不能拿旧行号套新人。
  const proposal=docket&&{pair:'',move:'',...courtPlanShape(!!docket.id)};
  if(proposal&&docket.pairs.some(p=>p.moves.some(m=>m==='结盟'||m==='策反')))Object.assign(proposal,{ifSigned:'',ifRefused:''});
  const messages=[{role:'system',content:NPC_JOURNAL_SYSTEM},{role:'user',content:
    prior+fmtTime()+'，名册共'+ids.length+'人。\n'+roster.join('\n')+
    (settled.length?'\n本旬已定，只接各自的反应，不再安排同一件事或编新证词：'+settled.join(' '):'')+
    dowagerContinuityBrief(state)+
    '\n【现在往后写十天】'+(prior?'承接上次的得失，写出实际的新变化。禁止复述、换个名字或再做同一件事。同一件东西只有一份，不能几人各拿一份。':'')+(people.length>12?'这回人多，每人两栏合计不超过36字。':'')+(meet.size?'“可找”只是建议。两人若相遇，写明双方全称，后一人给出对策。':'')+
    (listeners.length?'主角不在名册，不能把主角的话安到旁人头上。'+listeners.map(p=>p.name).join('、')+'各填回话，照已定态度私下答主角一句，用“你”称主角，明说接受、保留或拒绝，限28字。别提第三人的名字、隐情或新事实。':'')+
    (visible?'只有标“当众”的那位在经过中用这两个字。':'')+'填完npcLife的'+ids.length+'行，私心和经过分开。'+plan+
    '\n'+JSON.stringify({statePatch:{courtPlan:proposal||undefined,npcLife:table}})}];
  return {turn,date:fmtTime(),people,docket,messages,maxTokens:Math.min(2300,160+ids.length*130+listeners.length*48+(plan?540:0))};
}
function npcJournalSentence(raw,limit){
  const s=courtPlanLine(raw,limit);
  if(!s||NPC_LIFE_OFFSTAGE.test(s)||COURT_PLAN_FORBIDDEN.test(s)||COURT_NEWS_EDICT.test(s)||
     /名册称谓|心思$|非办不可的理由|旁人能看见的|心思限|交锋始末|[甲乙]称谓|[甲乙]的心思|私下的缘由|具体得失|行动和结果|关系变化|继续观察|按兵|静候|静待时机|一切如常|一如往常|无事可记|暂无|未有动静|得宠了|册为|下令赐|宠爱值|好感|扣除|加分|判罚|查实|实锤|罪证|指认真凶|新证据|结案|侍寝|翻牌|临幸|召幸|有喜|怀上|亡故|死亡|过世|处决|去世|获封|册命|圣命|赐封|禁足|撤牌|实授|授予|出任|主理六宫|[+-]\s*\d/.test(s))return '';
  return s+(/[？！」”]$/.test(s)?'':'。');
}
// 名字写在键里，正文有时只称位份。只展开本段中无歧义的简称，绝不用位份猜出另一个人。
function npcJournalNames(text,people){
  for(const p of people){
    const {name}=p;
    if(text.includes(name))continue;
    const title=rankTitleOf(name);
    const queen=name.match(/^皇后(.+)氏$/)?.[1];
    const short=[queen&&queen+'后',title?.endsWith('妃')&&name.length>2&&name[0]+'妃',title].filter(Boolean);
    for(const key of short){
      if(!text.includes(key)||people.some(q=>q!==p&&q.name.includes(key)))continue;
      if(key===title&&title.length<2)continue;
      text=text.replace(key,name);
      break;
    }
  }
  return text;
}
// 有些模型只删去几个副词、挪动称谓，把上一回经历又写一遍。去掉人物称谓后比较动作次序。
// 短句只做原有的近似核对。回心转意等有明确变化的下文，不能只因沿用了同一句前情就被拦下。
function npcJournalRepeats(id,prior,text){
  const old=npcJournalRetell(id,prior,prior.text);
  if(old===text)return true;
  const turn=/改口|反悔|不再|撤回|撤销|收回|由拒转允|改换门庭/;
  if(turn.test(text)&&!turn.test(old))return false;
  if(courtPlanSame(old,text))return true;
  const omit=[id,...prior.others].map(k=>npcLifeName(k)).filter(Boolean).sort((a,b)=>b.length-a.length);
  const plain=t=>omit.reduce((s,name)=>s.replaceAll(name,''),timelineTextKey(t));
  const a=plain(old),b=plain(text),size=Math.min(a.length,b.length);
  if(size<11)return false;
  // 每段不超过 120 字，只比较涉事人最近两次的经过。
  const row=new Uint8Array(b.length+1);
  for(const c of a){
    let last=0;
    for(let j=0;j<b.length;j++){
      const prev=row[j+1];
      row[j+1]=c===b[j]?last+1:Math.max(prev,row[j]);
      last=prev;
    }
  }
  return row[b.length]>=size*.76;
}
// 只收符合已结算态度的口信，不拿她说的话作证或加分。没有把握就沿用玩家亲耳听见的那句。
function npcJournalReply(r,raw){
  if(!r||typeof raw!=='string')return '';
  const line=courtPlanLine(raw.replace(/^[「“]|[」”]$/g,''),36);
  if(!line||line.length<4||courtDeclinedTruce(r,line)||!/我|你|本宫|妾身/.test(line)||timelineTextKey(line)===timelineTextKey(r.answer)||
    timelineTextKey(r.input).includes(timelineTextKey(line))||
    COURT_PLAN_FORBIDDEN.test(line.replace(/你|本宫|妾身/g,''))||NPC_LIFE_OFFSTAGE.test(line)||COURT_NEWS_EDICT.test(line)||
    COURT_PLAN_PRIVATE.test(line)||COURT_NEWS_SECRET.test(line)||courtStoryText(line)||courtForeignName(line,[r.who])||
    /原来|我已|已经|昨夜|事成|新证|证[据词人]|作证|签字|担保|署名|定案|查实|查清|御前|圣上|下毒|凶手|失宠|赏赐|宠爱|好感|忌惮|扣除|真相|隐情|内幕|秘[密信]|实情|身世|有孕|交情[+−-]|[0-9]/.test(line))return '';
  const no=/难从|恕难|不能依|不听|听不进|劝不动|莫劝|别劝|不听劝|听不得|我绝不|我意已决|白费心思|不必.{0,4}劝|不劳|不领|不肯|不依|不愿|我自有|我有我的|主意已定|休想|退不得|不成|不必再说|我偏|少管|办不到|不答应|做不到|不能照|不会照/.test(line);
  const half=/只能|只肯|先听|听一半|还得|仍要|且容|再想|还要想|再斟酌|未必|不能全|只答应|不过|但|可是/.test(line);
  const yes=/依你|听你|照你|顺你的|如你|多亏你|幸有你|有你|听进去|听进心里|记下了|我记住|你说得对|你说的对|你说的是|我信你|我应下|我答应|多谢你|谢你相护|多亏了你|听了你的话/.test(line);
  if(r.level===0?no&&(!yes||/不听你|不依你/.test(line)):r.level===1?half:yes&&!no&&!half)return line;
  return '';
}
// 私人选择能改变关系，不能在近况里宣判、补造伤亡或坐实未决的罪名。
const JOURNAL_DECREE=/接旨|传旨|听旨|奉命赐|奉了?皇命|(?:奉|领|持|凭|以|手握)(?:着|了)?密诏|(?:转达|传达|宣读|宣示|转述)(?:皇帝的?|皇上的?)?(?:圣意|口谕)|下跪谢罪|调兵|派兵|罢官|用刑|(?:皇上|帝王|皇帝|圣上|天子|陛下|太后).{0,6}(?:赏赐|赐下|赐给|特许|恩准|降旨|下诏|重赏|亲封)|(?:令|罚|命|勒令).{0,5}闭门(?:思过|反省|养病)/;
const JOURNAL_HARM=/(?:毒药|假药|次品).{0,12}(?:皇子|公主|皇女|孩子)|(?:亲手|偷偷|私下).{0,10}(?:下毒|投毒|害人|加害|害死|陷害)|(?:换|调|改).{0,6}(?:药方|汤药|药材)|(?:药方|汤药|药材).{0,8}(?:换|调包|作假)/;
const JOURNAL_RULING=/新得的赏赐|领到.{0,6}赏赐|获.{0,3}赏赐|放逐|贬谪|发配|抄斩|问斩|流徙|充军|判罪|下狱|赦免|问罪|废黜|斩首|连坐|处以|处刑|行刑|处死|判死|杖打|罚跪|罚银|禁闭|软禁|逐出宫|打发出宫|没入官|被逐|革职|罢免|失宠|得宠|削去.{0,4}封号|撤销.{0,4}官职|查封|落罪|已退位/;
const JOURNAL_DEATH=/自尽|自缢|殒命|毙命|暴亡|丧生|病逝|病死|遇害|惨死|已故|被害死|已亡|仙逝/;
// 求情和保举可以自己开口，不能在个人近况里授官、把朝臣发落出京。
const JOURNAL_OFFICE=/离京去职|辞官归乡|被(?:迫)?(?:免去|卸去|辞去|撤去|革去|褫夺).{0,6}(?:差事|职务|官职|官位|爵位)|(?:获封|获授|受封|得封|授予|获赐|获得|得到).{0,4}(?:虚衔|官职|爵位|封地|品阶)|(?:下令|即刻|当即|从此|就此|直接|当场|当众|亲自)(?:发配|去职|罢黜|免职|赐爵|授官|封爵)/;
const JOURNAL_CONFESSION=/罪行|(?:招认|承认|坦白).{0,15}(?:参与|陷害|害人|犯罪|勾结|谋害|下毒|栽赃|偷窃|私通|欺君)/;
// “满周岁”不能安在尚未周岁的孩子身上。只有名册能对上的亲子、养子才可写出年龄。
function npcJournalChildMismatch(text,cast){
  // 议论储位不等于东宫已经有人。不得为了一次传话或盘查临时造出一个太子。
  if(/东宫太子|皇太子|当今太子|太子(?:殿下|派人|下令|亲自)/.test(text)&&
     !Object.values(state.npcs).some(n=>/^(?:皇)?太子$/.test(rankWithoutGrade(n?.rank||''))))return true;
  if(!/皇子|公主|皇女|亲生|亲子|亲女|幼子|幼女|儿子|女儿|孩儿|孩子|膝下|抚养|为人母|护子|母子|皇儿|丧子|爱子/.test(text))return false;
  const kids=cast.flatMap(courtChildren);
  if(!kids.length&&!cast.some(id=>state.npcs[id]?.child))return /膝下|幼[子女]|亲[子女]|母子|护子|皇儿|丧子|爱子|抚养|为人母|(?:护住|自己的|亲生|所生|保住|怀里|她的|抱着).{0,6}(?:皇子|皇女|公主|孩子|儿子|女儿)/.test(text);
  const ages=['零','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八'];
  for(const m of text.matchAll(/(?:刚满|年仅|才|已满|刚过|年满)?([零一二三四五六七八九十两\d]{1,3}|周)岁(?:的)?(皇子|皇女|公主|孩子|儿子|女儿|幼子|幼女)/g)){
    const age=m[1]==='周'?1:/^\d+$/.test(m[1])?Number(m[1]):ages.indexOf(m[1].replace('两','二'));
    const gender=/公主|女/.test(m[2])?'皇女':m[2]==='孩子'?'':'皇子';
    if(age>=0&&!kids.some(h=>(!gender||!h.gender||gender===h.gender)&&heirAgeOf(h)===age))return true;
  }
  return false;
}
function npcJournalLive(p){
  return p&&!p.stale&&npcLifeEligible(p.id)&&(state.npcs[p.id].lifeArc?.rev||0)===p.rev&&npcLifeName(p.id)===p.name;
}
function npcJournalPlanPair(docket,plan){
  if(!docket||!plan)return;
  return plan.pair?docket.pairs[plan.pair-1]:docket.pairs.find(x=>
    [x.a,npcLifeName(x.a)].includes(plan.who)&&[x.b,npcLifeName(x.b)].includes(plan.target));
}
// 隔旬的出手还没判。模型常在当旬人物经历里把“半块断裂的玉佩”写作“玉佩”，
// 同一批人不能在两条路径先后交付或答应作保。旁人另有同类物件不受影响。
function npcJournalReserved(draft,proposal){
  const d=draft.docket,p=shortCourtPlan(proposal),pair=npcJournalPlanPair(d,p);
  if(!pair)return;
  const c=d.id&&courtCurrents().find(x=>x.id===d.id);
  const key=timelineTextKey(c?.item||p.item||'');
  if(key.length<2)return;
  const holder=pair.w||c?.witness;
  const cast=[pair.a,pair.b,holder].filter(Boolean);
  const bond=['结盟','策反'].includes(p.move)||/作保|担保|联名|联署|背书/.test(p.act);
  // 写「密折副本」时也要认得「密折」。只有「副本」两字，不能认作同一件东西。
  const base=key.replace(/(?:原件|副本|抄本|拓本|存根)$/,'');
  return {cast,short:(base.length>=2?base:key).slice(-2),bond:bond?holder:null,act:p.act||''};
}
// 一封待判的联名请求，有时在另一人的近况里只剩“婉拒了某人的提议”。
// 须是同一经手人和涉事者。没有明确说作保时，还要原提案里同时点到这两人。
function npcJournalOverlaps(reserved,cast,action){
  if(!reserved)return false;
  const shared=cast.filter(id=>reserved.cast.includes(id));
  if(shared.length<2)return false;
  if(timelineTextKey(action).includes(reserved.short))return true;
  if(!shared.includes(reserved.bond))return false;
  if(/作保|担保|联名|具结|署名|签保书|签保状|联署/.test(action))return true;
  return /(?:拒|回绝|应下|答应|应允).{0,8}(?:提议|提请|所请)/.test(action)&&
    shared.every(id=>reserved.act.includes(npcLifeName(id)));
}
// 每条只存一份。两人合写时有两句不同的内情；单人篇提到旁人时，往对方那页只接经过。
// 同旬两个人各写对方，合并看她们的往来，不能把一次争执结算两回。
function npcJournalRows(draft,proposed,omitted=new Map(),proposal){
  if(!proposed||typeof proposed!=='object')return [];
  const rows=[],used=new Set(),actions=[],aliases=storyExitAliases(state),reserved=npcJournalReserved(draft,proposal);
  const identify=name=>draft.people.find(p=>p.name===name);
  const live=npcJournalLive;
  for(const [key,body] of Object.entries(proposed).slice(0,draft.people.length*2)){
    const names=key.split('+').map(s=>s.trim());
    if(names.length>2)continue;
    const [a,partner]=names.map(identify);
    const skip=reason=>{for(const p of [a,partner])if(p&&!used.has(p.id))omitted.set(p.id,reason)};
    skip('缺少清楚的经过');
    if(!live(a)||used.has(a.id)||names.length===2&&(!live(partner)||used.has(partner.id)||a===partner)){
      skip('人物处境已变');continue;
    }
    const labelled=!partner&&body&&typeof body==='object'&&!Array.isArray(body)&&Object.keys(body).filter(k=>k!=='回话').length===2&&
      (body.私心&&body.经过?[body.私心,body.经过]:body.why&&body.action?[body.why,body.action]:null);
    const parts=labelled||(typeof body==='string'?body.trim().split(/(?<=[。！？；])/).filter(Boolean):body);
    if(!Array.isArray(parts)||!parts.length||parts.length>4||!parts.every(x=>typeof x==='string'&&x.trim()))continue;
    const privateOnly=parts.length===1;
    const shared=partner&&parts.length===2;
    let raw=parts.slice(privateOnly?0:partner&&!shared?2:1).join('');
    // “皇后”是唯一的头衔，若当事人的另一句也提及她，可以认出人。相同位份不能反推人名。
    const queen=draft.people.filter(p=>/^皇后.+氏$/.test(p.name));
    if(queen.length===1&&raw.includes('皇后')&&!raw.includes(queen[0].name))
      raw=raw.replace(/(^|[，。；！？向与给被请替求见找由和])皇后(?![一-龥]氏)/g,(_,lead)=>lead+queen[0].name);
    const guests=draft.people.filter(p=>p!==a&&p!==partner&&[p.name,p.id,state.npcs[p.id]?.realName].some(t=>t&&t.length>1&&raw.includes(t)));
    if(guests.some(p=>!live(p))){skip('人物处境已变');continue}
    const group=[a,partner,...guests].filter(Boolean),cast=group.map(p=>p.id);
    if(group.length>4)continue;
    const clean=(t,max)=>npcJournalSentence(npcJournalNames(t,group),max);
    const why=privateOnly?'':clean(parts[0],68),other=partner&&!privateOnly?(shared?why:clean(parts[1],68)):'';
    let action=clean(raw,privateOnly?116:90);
    if(!action.includes(a.name))action=action.replace(/^她(?!们|的)/,a.name);
    // 省略主语的句子会同时挂在两个人名下。只补当事人本人的称谓，不能抢走对方的动作。
    if(!partner&&!action.includes(a.name)&&!group.some(p=>action.startsWith(p.name))&&
      /^(?:当众|当面|亲手|亲自|公开|连夜|转身|回宫后|在|故意|私下|悄悄|暗中|独自|偷偷|主动|借|趁|向|与|给|为|替|托人|派人|命人|把|将|递给|退回|拒收|收下|拦下|写信|屏退|怒斥|表面|派出|差人|收起|暗地|暗将|拒签|命令|撕毁|回绝|见到|撤下|拒绝|示意|闻言|见|闻|遭|被|目睹|听闻|只得|亲赴|悄然|刚|斥退|收到|改向|转而|当即|拿出|交出|交还|收回|取出|吩咐)/.test(action)){
      action=a.name+action;
    }
    // 对方一句“递给她”放到两人的账上时，“她”不再指向同一页。只在双方均可确指时展开。
    if(!partner&&guests.length===1&&!action.includes(a.name)&&action.startsWith(guests[0].name)&&/她(?!们)/.test(action))
      action=action.replace(/她(?!们)/,a.name);
    if((partner||guests.length)&&!action.includes(a.name)||partner&&!action.includes(partner.name))continue;
    const all=why+action+other;
    if(npcJournalOverlaps(reserved,cast,action)){
      skip('与待判的行动重合');continue;
    }
    // 心思里可以惦记另一个人。她没有参与眼前的行动，不能因此成为知情者或跟着改变交情。
    const motiveCast=draft.people.filter(p=>cast.includes(p.id)||live(p)&&courtSaidName(why+other,p.id)).map(p=>p.id);
    if((!privateOnly&&(!why||partner&&!other))||action.length<9||action.length>120)continue;
    skip('与在场人物或事实不符');
    if(storyExitText(all,aliases)||courtForeignName(action,cast)||courtForeignName(why+other,motiveCast)||
       courtKinMismatch(why+action,a.id,cast)||partner&&courtKinMismatch(other,partner.id,cast))continue;
    // 私人选择可以影响交情，生死、定罪和处分必须走核查与结算，连同“她承认以前犯案”都不能由近况补造。
    if(JOURNAL_DECREE.test(action)||JOURNAL_HARM.test(action)||JOURNAL_RULING.test(action)||
       JOURNAL_DEATH.test(action)||JOURNAL_OFFICE.test(action)||JOURNAL_CONFESSION.test(action)||npcJournalChildMismatch(all,cast))continue;
    if(/任命为|被任命|钦定|被册为|接掌六宫|取代皇后|代替皇后|批准任|掌管宫中金库|考察组|工作组|列为重点对象|开会|会议|研讨|研习班|展览|选秀会|医药展|图书室|公关|演讲|权力平衡|投票|公开表态|竞选|支持率|信任度|选秀大会/.test(all)||
      group.some(p=>action.split(p.name).slice(1).some(t=>/^(?:自己|本人|当众|今日|亲自|上|去|到|前往|在|登上|走上|站在){0,4}(?:朝堂|早朝|上朝|上战场|带兵|出宫|军营|议政殿)/.test(t))))continue;
    skip('没有新行动');
    let did=action;
    for(const p of group)did=did.replaceAll(p.name,'');
    // 去掉已认出的人名后仍有另一个位号，不能猜是名册里的哪一位。
    if(draft.people.some(p=>{
      const title=rankTitleOf(p.name);
      return title?.length>1&&title!=='皇后'&&did.includes(title)&&!group.includes(p);
    })){skip('指代不清');continue}
    // 单句若只有意图，没有行动，不以“写过了”糊弄过去。也不把混在一句里的心思给别人转述。
    const actionVerb=/交还|退回|退还|接过|退了|收下|拒|回绝|答应|递|重写|联手|结盟|推脱|联名|带走|赶走|说服|求见|告发|收回|压下|转求|顶替|交给|约定|扔|拆|撕|烧|毁|更换|换掉|换成|取出|拿出|断了|扣下|离开|赶出|劝|揭|争得|得罪|失去|失了|交出|求得|呈上|挡下|抄下|送还|撤|落空|割舍|放弃|败露|逐出|成全|退让|逼退|改口|退亲|反驳|压住|请罪|赶赴|送去|送上|关上|闭门|护住|命人|不许|绝交|调换|出面|上书|保住/;
    const emptyResult=/碰了个.{0,4}闭门羹|少了礼数|添了.{0,5}暖?酒|打翻.{0,7}酒杯|添了.{0,4}茶|整理旧物|故意多写了一笔|熬出资历|立场鲜明|稳住六宫次序|争一争圣心|扶持自己人|树立威信|关系(?:紧张|恶化|升温|缓和)|产生(?:了)?(?:冲突|摩擦|矛盾)|引起.{0,7}不满|展现.{0,4}才华|表现出色|表达了?支持|得[到取].{0,8}(?:认可|信任|赞赏)|赢得.{0,8}(?:认可|信任|赞赏)|对.{0,9}表示(?:认可|赞赏)|互相支持|继续交流/;
    if(/闭门静坐|只在房中静坐|各自散去|回去继续等/.test(did))continue;
    if(/只(?:是|给了?|留给|得[到来]|换来|收获|回以).{0,12}(?:眼神|沉默|微笑|一笑|点头|摇头|叹息|使眼色)|仅仅观察|小事一桩|旧物.{0,8}账目|不见任何行动|仍无下文/.test(did))continue;
    // 换个人名再写一遍，或笼统说试探、拒绝“一切”，都没有新的得失。真正的同一场交锋在两人名下合并。
    if(!partner&&!guests.length){
      if(/试探.{0,5}深浅|布下防备之局|与新入宫.{0,6}较劲|(?:避开|拒见|拒接|拒绝|谢绝)(?:了)?(?:所有|一切|任何)|任何派系代表/.test(did))continue;
    }
    // 对换攻守双方、换一组人名重演同一句，也会误造新的恩怨。只有双方确实在复述
    // 同一段原话时才同时接收，稍后合并成一件事。短句只精确比对，允许她们先后还手。
    if(actions.some(({plain,text,owner,guest})=>{
      if(!partner&&guests.length===1&&guest===a.id&&owner===guests[0].id&&text===action)return false;
      const shorter=Math.min(plain.length,did.length),longer=Math.max(plain.length,did.length);
      if(!partner&&!guests.length||shorter>=16&&longer<=shorter*1.25)return courtPlanSame(plain,did);
      return timelineTextKey(plain)===timelineTextKey(did);
    })){skip('重复别人的经历');continue}
    if(emptyResult.test(did)&&!/交还|退回|拒绝|拒收|递上|递给|送还|退还|告发|推辞|拦下|撕毁|烧掉|联名|让给|退让|驳回|改口|撤去|撤下|当面斥|交出|要回/.test(did))continue;
    // 听见后躲开、搁置或称病避着，并没有真正应对。已经退还、拒绝某人等动作另算。
    const standby=/怔怔|发呆|没人接话|没说话|沉默不语|独自叹气|回去歇息|黯然离开|转身去了别处|默默退去|站在一旁|搁置|避风头|称病.{0,12}(?:闭门|躲在|避着)|谁也不见/;
    // 旁人递了信，自己只在一旁看着。旁人的动作不能替她完成这旬的选择。
    const response=did.replace(/(?:目睹|看见|看到|见到|听到|听闻|听说|听见|望着)[^，。；！？]*/g,'');
    if(response!==did&&/(?:未动|没动|未出手|没有出手|默记|只记在心|一言不发|旁观|没插手|未插手)/.test(response)&&
       !actionVerb.test(response))continue;
    if(standby.test(did)&&!actionVerb.test(did.replace(/转身|离开|闭门/g,'')))continue;
    if(!actionVerb.test(did)&&(privateOnly||COURT_PASSIVE.test(did)||/未插手|沉思|目光|默念|双手合十|一声不|静坐|一动不动|独坐|低眉|闭目|不置一词|不发一言|相视无言|默然|一言不发/.test(did)))continue;
    if(COURT_PASSIVE.test(did)&&!/[。，].{0,20}(?:交|退|收|拒|回绝|送|拦|拆|断|撕|烧|改|换|取|给|丢|请|拿|递|留下|转身|当面|当场)/.test(did))continue;
    skip('与当场回应不符');
    const order=id=>lastCourtCounsel(id,draft.turn);
    // 模型不得以一段小传把已经说动的人写成当场翻脸。听者没答应的事同样不能代她答应。
    if(group.some(p=>{
      const r=order(p.id);
      if(!r)return false;
      // 劝住的只是听者，不能阻止对家来找她的麻烦。分清动手的人和挨这一招的人。
      const own=action.split(/[。；，！？]/).filter((line,i)=>{
        const subject=group.filter(x=>line.includes(x.name)).sort((x,y)=>line.indexOf(x.name)-line.indexOf(y.name))[0];
        return subject?subject===p&&!/^(?:被|遭|对|向|给|替|帮|当着)/.test(line)&&
          !/^(?:被|遭|挨了)/.test(line.split(subject.name)[1]):i===0&&p===a;
      }).join('。');
      if(r.rival){
        const other=npcLifeName(r.rival),moved=({劝和:/^(?:的)?(?:劝和|调解|劝解|劝说)/,激将:/^(?:的)?(?:挑拨|激将|煽动)/,
          相助:/^(?:的)?(?:声援|撑腰|相助)/,示警:/^(?:的)?(?:警告|警信|示警|提醒)/})[r.kind];
        if(moved&&own.split(other).slice(1).some(x=>moved.test(x)))return true;
      }
      if(r.kind==='相助'&&/应允撑腰|答应撑腰|答应相助主角|应允相助主角/.test(own))return true;
      if(!r.level&&/听了劝|听从劝告|听进.{0,4}劝|被说服|依言|应允相助/.test(own))return true;
      if(!r.rival||!action.includes(npcLifeName(r.rival)))return false;
      if(courtDeclinedTruce(r,own))return true;
      if(r.level!==2)return false;
      if(r.kind==='劝和')return /逼她|要挟|威胁|威逼|诬告|诬陷|陷害|栽赃|下狠手|决裂|绝交|挑衅/.test(own);
      return r.kind==='激将'&&/和好|言和|议和|和解|收手|握手言欢/.test(own);
    }))continue;
    if(cast.some(id=>npcJournalRecent(id).some(r=>npcJournalRepeats(id,r,action)))){skip('重复前情');continue}
    if(cast.some(id=>courtInPeril(id))&&/赴|出门|赶到|登门|当众|亲至|亲去/.test(action)){skip('人物处境已变');continue}
    let tie='',tieWith;
    if(group.length===2&&action.includes(a.name)&&action.includes(group[1].name)&&
      !/(?:拒绝|不愿|不肯|没有|不再|不许|未曾)(?:替.{1,5})?(?:告发|揭发|构陷|陷害|栽赃|要挟|威胁|指控|诬告|指认)/.test(action)){
      const hit=/拒|不许|不肯|不允|未允|回绝|不答应|拦|争夺|告发|对峙|揭穿|撕毁|驳回|怒|没收|斥|反悔|驱逐|威胁|要挟/.test(action);
      const help=/答应了|应下|相助|相帮|保下|借给|同意|应允|联名|保举|护住|一同|合力|让给|携手|联手/.test(action);
      if(hit!==help)tie=hit?'结怨':'交好';
    }else if(!partner&&guests.length>1&&action.startsWith(a.name)){
      // 多人同段只认开头明确点名的对象。不能把“甲婉拒乙的试探，转身去找丙”算作与丙结怨。
      const clause=action.slice(a.name.length).split(/[，。；！？]/)[0].replace(/^(?:当众|当面|亲自|一口|断然|婉言)/,'');
      const named=guests.filter(g=>clause.includes(g.name));
      if(named.length===1){
        const [person]=named,verb=clause.split(person.name)[0];
        if(/^(?:婉拒|拒绝|回绝|驳回|斥退|告发|揭发|要挟|威胁)$/.test(verb))tie='结怨';
        if(/^(?:护住|保下|保举|相助|应允|答应了|声援|联手)$/.test(verb))tie='交好';
        if(tie)tieWith=person.id;
      }
    }
    const row={who:a.id,why,text:action};
    if(partner){row.partner=partner.id;row.motive=other}
    if(guests.length)row.guests=guests.map(p=>p.id);
    if(tie)row.tie=tie;
    if(tieWith)row.tieWith=tieWith;
    rows.push(row);
    actions.push({plain:did,text:action,owner:a.id,guest:!partner&&guests.length===1?guests[0].id:null});
    for(const id of npcJournalOwners(row)){used.add(id);omitted.delete(id)}
  }
  // 两边恰好写到完全相同的经过，只留一份，各自的理由仍只在本人名下。
  for(let i=rows.length-1;i>0;i--){
    const b=rows[i];
    if(b.partner||b.guests?.length!==1||!b.why)continue;
    const a=rows.slice(0,i).find(r=>r.why&&!r.partner&&r.guests?.length===1&&r.guests[0]===b.who&&b.guests[0]===r.who&&r.text===b.text);
    if(!a)continue;
    a.partner=b.who;a.motive=b.why;delete a.guests;
    rows.splice(i,1);
  }
  const first=new Map();
  for(const row of rows){
    if(!row.tie)continue;
    const key=[row.who,row.tieWith||row.partner||row.guests[0]].sort().join('|'),prior=first.get(key);
    if(!prior)first.set(key,row);
    else{
      if(prior.tie!==row.tie){delete prior.tie;delete prior.tieWith}
      delete row.tie;delete row.tieWith;
    }
  }
  return rows;
}
// 直接使用模型为她写的第二句。只有这步已经采纳、明写当众、独立可读并且不是案件机密，才能作公开消息。
function npcJournalPublic(row){
  if(!row?.why||!row.text.includes(npcLifeName(row.who))||courtStoryText(row.text))return false;
  if(!/当众|众目|众人面前|众人眼前|公开|大庭广众|当着.{1,6}的面/.test(row.text))return false;
  if(/那件事|那桩|那些人|为此|那人|原来的事|她的秘密|亲口承认|私情|罪名|涉嫌|罪责|案发/.test(row.text))return false;
  const arc=state.npcs[row.who]?.lifeArc;
  return arc?.journalAt===state.turn-1&&arc.observed===row.text&&npcLifeEligible(row.who);
}
function npcJournalBulletin(book){
  const page=book.journals?.at(-1);
  if(!npcJournalEnabled()||!page||page.turn!==state.turn-1||book.briefingReadTurn===state.turn)return;
  const row=page.rows.filter(npcJournalPublic).find(r=>!book.news?.some(n=>n.journalFact===r.text||n.text.includes(r.text)));
  if(!row)return;
  const entry=npcLifeIssue(row.who,'六宫/当众',row.text);
  if(entry)entry.journalFact=row.text;
}
function hearJournalNews(entry,except){
  const page=state.npcLife.journals?.find(p=>p.turn===entry.release-1);
  const row=page?.rows.find(r=>r.text===entry.journalFact&&npcJournalOwners(r).includes(entry.who));
  if(!row||!state.npcLife.news?.some(n=>n.id===entry.id&&n.text===entry.text&&n.journalFact===row.text))return;
  for(const id of [...npcJournalOwners(row),...(row.guests||[])]){
    if(!state.npcs[id])continue;
    if(state.npcs[id].known===false)unlockNpc(id,'听说');
    const n=state.npcs[id];
    migrateNpcActivity(n);
    const storyKey='public/'+page.turn+'/'+row.who;
    // 传闻可能在事情发生那旬先记过。只用同人、同旬、同一段原话订正，不能靠同一件物品猜。
    const log=n.activityByXun,match=timelineTextKey(npcLifeText(row.text,80));
    const earlier=[paceSerialAtTurn(state,page.turn),entry.serial].flatMap(i=>Array.isArray(log[i])?log[i]:[]);
    if(earlier.some(e=>e?.storyKey===storyKey))continue;
    const rumor=earlier.find(e=>e&&!e.storyKey&&e.source==='传闻'&&timelineTextKey(e.text)===match);
    const fact={storyKey,source:'宫中公报',text:row.text,proof:true};
    if(rumor){
      Object.assign(rumor,fact,{corrected:fmtTime(),earlier:rumor.text});
      delete rumor.sources;
    }else if(id!==except)(log[entry.serial]??=[]).push(fact);
  }
}
function npcJournalApply(draft,patch,usage){
  const book=npcLifeBook(),turn=draft.turn;
  if(turn+1!==state.turn||book.journalTurn!==state.turn||book.journals?.at(-1)?.turn>=turn||state.butterflyEnd)return 0;
  const omitted=new Map(draft.people.map(p=>[p.id,'没有交来个人近况']));
  const rows=npcJournalRows(draft,patch?.npcLife,omitted,patch?.courtPlan);
  // 合写回包的隐私核对先于逐人验收，不能将被隐去的经过算作漏写。
  if(patch?.omitted instanceof Map)for(const [names,reason] of patch.omitted){
    for(const name of names.split('+')){
      const p=draft.people.find(x=>x.name===name.trim());
      if(p&&omitted.has(p.id))omitted.set(p.id,reason);
    }
  }
  // 私信只向当时的听者收。经过里的称谓不清时仍可保留独立可信的回话，反过来也一样。
  let answers=0;
  if(!usage?.missed&&patch?.npcLife)for(const p of draft.people){
    const raw=patch.npcLife[p.name]?.回话;
    if(!raw||!npcJournalLive(p))continue;
    const r=lastCourtCounsel(p.id,turn,book),line=npcJournalReply(r,raw);
    if(line){r.later=line;answers++}
  }
  const reasons={};
  if(!usage?.missed)for(const cause of omitted.values())reasons[cause]=(reasons[cause]||0)+1;
  const page={turn,date:draft.date,rows,size:draft.people.length};
  const names=draft.people.filter(p=>p.name!==p.id&&rows.some(r=>npcJournalOwners(r).includes(p.id)||r.guests?.includes(p.id)));
  if(names.length)page.names=Object.fromEntries(names.map(p=>[p.id,p.name]));
  const stat={...usage};
  if(answers)stat.answers=answers;
  if(Object.keys(reasons).length)stat.reasons=reasons;
  return npcJournalStore(state,page,stat);
}
// 也可把同一份已验收的结果补进旬首回退点。只写这一旬的变更，不把醒来后做的事带回去。
function npcJournalStore(s,page,usage){
  const {turn,rows}=page,book=s.npcLife;
  let count=0;
  for(const row of rows){
    const {text,tie}=row;
    if(tie)changeCourtTie(row.who,row.tieWith||row.partner||row.guests[0],tie==='交好'?8:-8,s);
    for(const id of npcJournalOwners(row)){
      count++;
      if(!row.why||row.guests?.length>1)continue;
      const n=s.npcs[id],arc=n.lifeArc??={};
      // 只给人物会面、传闻和眼线用经过。私心、新的隐秘动作及没有证实的判断绝不夹进见闻。
      if(arc.next&&(arc.fixed||arc.due>s.turn)||arc.touched>=turn||Number.isInteger(arc.observedTurn)&&arc.observedTurn>=turn||courtInPeril(id,s))continue;
      const visible=!COURT_PLAN_PRIVATE.test(text)&&!COURT_NEWS_SECRET.test(text)&&
        !/心里|心中|想着|盘算|密信|密议|密谈|监视|暗中|无人|未公开|独自|悄|私底|私拆|暗在|暗将|暗把|暗叫|暗派|暗差|暗托|暗留|暗记|暗换|暗使|暗示|暗送|暗递|秘密|私留|暗算|背后|背人|瞒着|背过|屏退|避开众人|为防|为保|为让|想借|生怕|不想|想让|人后|以此|借机|趁机|以免|只为|暗求|欲|唯恐|忧心|忍痛|试图|心事|心底|不为人知|只知|只有|故意|佯装|畏惧|意在|担心|企盼|打算|深知|好让|想要|决心|不愿让|怕被|推测|料想|据说|听说|传闻|流言/.test(text);
      if(!visible||courtStoryText(text))continue;
      if(arc.next){arc.next='';arc.steps=0}
      Object.assign(arc,{rev:(arc.rev||0)+1,observed:text,observedTurn:turn,meeting:text,due:s.turn+1,
        touched:turn,fixed:null,journalAt:turn});
    }
  }
  (book.journals??=[]).push(page);
  book.journalStat={turn,count,size:page.size,...usage};
  return count;
}
// 下一招必须匹配原人、对手、经手人和同一页进度。不能把阵容变化后的同一行号当成原提案。
function npcJournalPlan(draft,plan){
  const d=state.npcLife?.deliberation,prior=draft?.docket;
  if(!d||d.channel||!prior||d.turn!==prior.turn||d.id!==prior.id||d.revision!==prior.revision)return;
  const p=shortCourtPlan(plan);
  if(!p)return;
  const original=npcJournalPlanPair(prior,p);
  if(!original||draft.people.some(x=>[original.a,original.b,original.w].includes(x.id)&&
    (x.stale||npcLifeName(x.id)!==x.name)))return;
  const index=d.pairs.findIndex(x=>x.a===original.a&&x.b===original.b&&x.w===original.w);
  if(index<0||d.id&&prior.cast.join()!==d.cast.join())return;
  if(p.pair)p.pair=index+1;
  d.channel='旬末合写';
  d.proposal=p;
  return true;
}
function npcLifePrepare(journal){
  const book=npcLifeBook(),turn=state.turn||0;
  if(book.turn===turn)return book;
  npcLifeAllyVisitTick();
  dialogueGiftArrivalTick();
  talkFactionTick();
  const ids=Object.keys(state.npcs||{}).filter(id=>npcLifeEligible(id));
  // 在等人或在等日子的故事不到期就先放一放，其余按最久未推进排队。
  const occupied=new Set(courtCurrents().filter(c=>c.closed==null||c.closed===turn).flatMap(c=>[c.actor,c.victim,c.witness]));
  delete book.newsDraft;
  if(journal)book.journalTurn=turn;
  const d=courtDocket(turn,journal?.draw,journal?.docket);
  if(d){
    book.deliberation=d;
    for(const id of d.cast)occupied.add(id);
  }else delete book.deliberation;
  if(journal){
    // 始终兑现旧档中已铺开的固定故事与相遇。新的个人进展都在歇下时一次合写。
    book.slots=ids.filter(id=>{
      const a=state.npcs[id].lifeArc;
      return a?.next&&npcLifeFixed(a.fixed)&&a.due<=turn&&!occupied.has(id);
    });
    book.fixedSlots=Object.fromEntries(book.slots.map(id=>[id,state.npcs[id].lifeArc.fixed]));
    book.slotRevisions=Object.fromEntries(book.slots.map(id=>[id,state.npcs[id].lifeArc.rev||0]));
    book.turn=turn;
    return book;
  }
  const places=d?1:2;
  const ready=ids.filter(id=>!occupied.has(id)&&(state.npcs[id].lifeArc?.due||0)<=turn)
    .sort((a,b)=>(state.npcs[a].lifeArc?.touched??-1)-(state.npcs[b].lifeArc?.touched??-1));
  // 两个暗流名额不增加；其中最多一个优先给到期、最久没得到有效回报的眼线对象。
  const watching=new Set(dueNpcSpyIds());
  const best=ready.filter(id=>watching.has(id)).sort((a,b)=>{
    const x=state.npcs[a].spy,y=state.npcs[b].spy;
    return (x.lastReport??x.since)-(y.lastReport??y.since);
  })[0];
  const continuing=ready.filter(id=>id!==best&&state.npcs[id].lifeArc?.next);
  const newcomer=ready.find(id=>id!==best&&!state.npcs[id].lifeArc?.next);
  book.slots=best?[best]:[];
  book.slots.push(...continuing.slice(0,places-book.slots.length));
  if(newcomer&&book.slots.length<places&&(!d||d.id))book.slots.push(newcomer);
  book.fixedSlots={};
  for(const id of book.slots){
    const arc=state.npcs[id].lifeArc;
    const fixed=arc?.next?npcLifeFixed(arc.fixed):npcLifePickFixed(id,book);
    if(fixed)book.fixedSlots[id]=fixed.id;
  }
  book.turn=turn;
  book.slotRevisions=Object.fromEntries(book.slots.map(id=>[id,state.npcs[id].lifeArc?.rev||0]));
  return book;
}
function npcLifeFixed(key){return FIXED_NPC_LIFE.find(story=>story.id===key)}
function isDowagerOf(s,who){
  return /^(?:皇)?太后(?:娘娘)?$/.test(who||'')||s.npcs?.[who]?.rank==='太后'||
    (!!who&&who===s.world?.dowager?.title);
}
function dowagerUnavailable(s){
  const world=s.world||{};
  const entry=Object.entries(s.npcs||{}).find(([id])=>isDowagerOf(s,id));
  const n=entry?.[1],r=s.relationships?.[entry?.[0]||'太后'];
  const official=world.dowager;
  const death=/薨|殁|崩逝|驾崩|病逝|去世|过世|已故|身故|亡故|已死|病故|仙逝/;
  const announced=/(?:^|[。；，：\s])\s*(?:皇)?太后(?:娘娘)?(?:于[^。；，]{1,20})?(?:已经|已|因病)?(?:薨|崩逝|驾崩|病逝|去世|过世|身故|亡故|病故)/;
  const reports=(Array.isArray(s.chronicle)?s.chronicle:[]).filter(row=>announced.test(String(row?.text||row||'')));
  const since=reports.map(row=>npcActivitySerial(row?.time||row?.text||row)).filter(Number.isInteger).sort((a,b)=>a-b)[0];
  if(reports.length||official===false||[n,official,r].some(record=>record?.dead||record?.alive===false||
    death.test(typeof record==='string'?record:[record?.status,record?.state,record?.life,record?.health,record?.note,record?.hidden?.健康].filter(Boolean).join(' ')))){
    return {since:since??null};
  }
  return official===null?{since:0}:null;
}
function dowagerContinuityBrief(s){
  return dowagerUnavailable(s)?'\n【在世名册】本档太后已经不在世。她不能参与现在的事、开口、传旨或被求见。过去的旧事照原日期叙述。':'';
}
function repairCrabappleStory(s){
  const absent=dowagerUnavailable(s);
  if(!absent)return;
  if(isDowagerOf(s,s.gardenMeetWhom))s.gardenMeetWhom=null;
  const story=npcLifeFixed('crabapple');
  const fixes=new Map(Object.entries(story.withoutDowager).map(([step,text])=>[timelineTextKey(story[step]),text]));
  const fix=(text,serial)=>absent.since!=null&&serial!=null&&serial<absent.since?text:fixes.get(timelineTextKey(text))||text;
  for(const n of Object.values(s.npcs||{})){
    if(!n)continue;
    const a=n.lifeArc;
    if(a?.fixed==='crabapple'){
      const serial=Number.isInteger(a.observedTurn)?xunSerial(s.time)-(s.turn-a.observedTurn):null;
      a.observed=fix(a.observed,serial);
      if(Array.isArray(a.facts))a.facts=a.facts.map(text=>fix(text,serial));
      n.arc=fix(n.arc,serial);
    }
    for(const [serial,rows] of Object.entries(n.activityByXun||{})){
      if(!Array.isArray(rows))continue;
      for(const row of rows)if(row)row.text=fix(row.text,Number(serial));
    }
    for(const row of n.rumors||[])row.text=fix(row.text,npcActivitySerial(row.xun));
    for(const row of n.profile?.biography||[]){
      if(row?.src==='眼线'||row?.src==='宫中公报')row.text=fix(row.text,npcActivitySerial(row.time));
    }
    for(const row of [n.lastLifeDisclosure,n.lastActivityTell]){
      if(!row)continue;
      const repaired=fix(row.text,null);
      if(repaired!==row.text){row.text=repaired;row.quote=''}
    }
  }
}
function npcLifePickFixed(id,book){
  if(loadSettings().apiKey&&(book.fixedStarts||0)>=7*(1+Math.floor((book.freeStarts||0)/3)))return null;
  const history=book.fixedHistory||[];
  return FIXED_NPC_LIFE.filter(story=>
    !history.some(row=>row.npc===id&&row.story===story.id)&&
    !Object.entries(state.npcs).some(([who,n])=>npcLifeEligible(who,n)&&n.lifeArc?.next&&n.lifeArc.fixed===story.id))
    .sort((a,b)=>history.filter(row=>row.story===a.id).length-history.filter(row=>row.story===b.id).length)[0];
}
function npcLifeAdvanceFixed(id,story,choice){
  if(story.withoutDowager&&dowagerUnavailable(state))story={...story,...story.withoutDowager};
  const arc=state.npcs[id].lifeArc;
  const continuing=arc?.next&&arc.fixed===story.id;
  const step=continuing?arc.steps+1:1;
  if(choice&&(step!==3||!Object.hasOwn(story.choices,choice)))return false;
  const ending=choice||'default';
  const row={topic:story.topic,goal:story.goal,wait:1};
  if(step===1)Object.assign(row,{fact:story.opening,observed:story.opening,next:'等后续消息'});
  else if(step===2)Object.assign(row,{fact:story.middle,observed:story.observed||story.middle,next:'等当事人拿定主意',meeting:story.meeting,wait:2});
  else Object.assign(row,{fact:story.endings[ending],observed:story.endingObservations?.[ending]||story.endings[ending]});
  if(!npcLifeApplyStep(id,row,story.id))return false;
  const book=npcLifeBook();
  if(step===1)(book.fixedHistory??=[]).push({npc:id,story:story.id});
  if(step>=3){
    (book.fixedResults??=[]).push({npc:id,story:story.id,ending,turn:state.turn});
    if(story.id==='crabapple'&&choice)book.emperorMemory={choice,text:story.endings[ending],suggestion:story.choices[choice]};
    const bulletin=npcLifeBulletin(id,story,ending);
    if(bulletin)npcLifeIssue(id,'暗流/'+story.id,bulletin);
  }
  return true;
}
function npcLifeFixedResults(id){
  return (state.npcLife?.fixedResults||[]).filter(row=>row.npc===id).slice(-3)
    .map(row=>npcLifeFixed(row.story)?.endings[row.ending]).filter(Boolean);
}
function privateCourtNews(kind){return /^(?:递话\/|眼线\/|派系\/|引荐\/未见|约定\/|暗流\/(?:重案征兆|待应对|回音\/))/.test(String(kind||''))}
function npcLifeIssue(who,kind,text,related){
  const book=npcLifeBook();
  book.news??=[];
  const id=[state.turn||0,who,kind].join('/');
  if(book.news.some(item=>item.id===id))return;
  const privateSpy=privateCourtNews(kind);
  const news={id,who,kind,text,related,time:fmtTime(),serial:xunSerial(state.time),release:(state.turn||0)+Number(book.briefingReadTurn===(state.turn||0)||(!privateSpy&&book.finished===state.turn))};
  book.news.push(news);
  if(!privateSpy)chronicleAdd(text); // 密报不进入公开纪事或宫中公报
  return news;
}
function npcLifeBulletin(who,story,ending){
  const text=story?.bulletins?.[ending];
  return text?text.replaceAll('{who}',npcLifeName(who)):'';
}
function npcLifeReadyNews(){
  return (state.npcLife?.news||[]).filter(row=>row.release<=(state.turn||0)).map(row=>{
    // 旧档里排队、还没读过的固定暗流结局也补上前情；不重写旧纪事。
    if(row.kind==='眼线/把柄')return {...row,text:row.text.replace(/宫务\s*[·・→]\s*(?:待办|把柄)/g,'布局 · 把柄')};
    if(row.kind==='眼线/情报'){
      const passive=courtIntelRows().find(card=>card.suspect===row.who&&courtIntelObservation(card)&&card.report&&row.text?.includes(card.report));
      if(passive)return {...row,kind:'眼线/见闻',text:dispName(row.who)+'：'+passive.report};
      return {...row,text:row.text.replace(/宫务\s*[·・→]\s*情报/g,'布局 · 情报')};
    }
    if(!row.kind?.startsWith('暗流/')||!row.text?.startsWith('说起'))return row;
    const story=npcLifeFixed(row.kind.slice(3));
    if(!story?.bulletins)return row;
    const ending=Object.keys(story.bulletins).find(key=>row.text.endsWith(story.endingObservations?.[key]||story.endings[key]));
    const text=npcLifeBulletin(row.who,story,ending);
    return text?{...row,text}:row;
  });
}
function npcLifeReadNews(entries){
  for(const row of entries){
    if(row.kind?.startsWith('递话/')){hearCourtCounsel(row);continue}
    if(row.kind==='六宫/当众'){hearJournalNews(row);continue}
    if(privateCourtNews(row.kind))continue;
    if(row.current){
      const c=courtCurrents().find(x=>x.id===row.current),beat=c?.trail[row.beat];
      if(beat?.notice===row.text)hearCourtBeat(c,beat,'宫中公报',row.serial);
      continue;
    }
    const n=state.npcs?.[row.who];
    if(!n)continue;
    if(row.kind?.startsWith('暗流/')){
      const result=state.npcLife?.fixedResults?.findLast(r=>r.npc===row.who&&'暗流/'+r.story===row.kind);
      if(result&&result.heard==null){result.heard=state.turn;result.notice=row.text}
    }
    if(n.known===false)unlockNpc(row.who,'听说');
    if(row.related&&state.npcs[row.related]?.known===false)unlockNpc(row.related,'听说');
    recordNpcActivity(row.who,row.text,'宫中公报',row.serial??npcActivitySerial(row.time)??xunSerial(state.time));
  }
  const book=npcLifeBook(),ids=new Set(entries.map(row=>row.id));
  book.news=book.news.filter(row=>!ids.has(row.id));
}
function npcLifePrompt(){
  const book=npcLifeBook();
  if(book.turn!==state.turn||book.resolved===book.turn||!book.slots.length)return '';
  const rows=book.slots.filter(id=>npcLifeEligible(id)&&!book.fixedSlots?.[id]&&!npcLifeFixed(state.npcs[id].lifeArc?.next&&state.npcs[id].lifeArc.fixed)).map(id=>{
    const n=state.npcs[id],a=n.lifeArc||{};
    const openingFam=n.profile?.biography?.find(entry=>/^出身|选秀.*出身/.test(entry?.text||''));
    const goal=n.hidden?.当前目标||(state.npcGoalCards||{})[id]||'';
    return {npc:id,name:n.realName,rank:courtLabel(n.rank,id),age:n.age,traits:npcTraits(n),family:openingFam?.text,watched:dueNpcSpyIds().includes(id)||undefined,
      favor:n.favor,children:!!n.child,office:a.office,goal:a.goal||(a.rev?'':goal),
      topic:a.topic,previous:a.facts?.slice(-3),next:a.next,others:a.others,wrap:a.next&&a.steps>=NPC_LIFE_MAX_STEPS-1||undefined,
      ties:Object.entries(a.ties||{}).slice(-4),avoid:a.recentTopics?.slice(-2),settled:npcLifeFixedResults(id),legacy:a.rev?undefined:n.arc};
  });
  if(!rows.length)return '';
  const cast=Object.entries(state.npcs||{}).filter(([id,n])=>npcLifeEligible(id,n)).map(([id,n])=>[id,courtLabel(n.rank,id),npcTraits(n)[0]]);
  const recent=Object.values(state.npcs||{}).map(n=>n.lifeArc?.topic).filter(Boolean).slice(-6);
  return '\n【自由暗流·只写回档，不进正文】本旬只续下列人物，各写一个已发生、有得失的行动或结果；她们各有生活，别把主控拉来帮忙。承接既成事实和仍在等的下一步；局势没变可以略过，失手或改主意也算进展。同一件事可跨旬，了结后新线换题材、场地和筹码。优先写人物自己的牵挂，例如亲族的选择、宫人的去留、技艺的传承、如何偿还人情；主动从性情、旧识和处境发明起因。新线避开献礼、旧账、份例，也避开这些固定暗流的起因：'+FIXED_NPC_LIFE.map(story=>story.title).join('、')+'。\n'
    +'statePatch.npcLife 为数组，每人至多一条 {npc,topic,goal,fact,next,wait,others,observed,meeting,effect,with,office,basis}。wrap 为真时用这一步了结旧事，可成可败，勿再拖延。npc 用名单中的键，fact 用 60 字以内写本步已经发生的事；goal 只在开新线时写；next 写要等的人、要去的地方或要作的决定，已结就填空；wait 填 1—3 旬，临近见分晓填 1。others 可填至多两名在册人。observed 只写当事人宫中可亲见、可转述的表面事实，勿填心思、私下交易或未来；watched 为真时，若本步确有宫人看得到或听得到的新见闻，务必填 observed，供眼线报告原事；确无可见变化就留空，不为报信捏造见闻；meeting 仅在有 observed 且 next 与其相关时可填，一句写玩家拜访时能自然撞见的场面，给她插手或离开的余地。\n'
    +'effect 可省略，仅在有相符事实时择一：'+NPC_LIFE_EFFECTS.join('／')+'。交好、结怨须在 others 中以 with 指明对手；得差填 office（'+NPC_LIFE_OFFICES.join('／')+'，这份差事确已由有权者交付，已有主事人则别写重复）；失差仅对当前差事；立功须办成有人可核的实事；呈报过失须有具体现成的违规事实，且本步已查实、呈报，别自己宣布处分。得差、立功、呈报过失须在 basis 写明谁任命、核实的成果或已呈报的实据（35 字内）。最低限度也可只写事实。不写晋降、禁足、罚俸、身孕、生产或生死；这些由前端定，haremNews、dossier 与正文也不能预告本批暗账。\n'
    +'自由线也须让会面能独立读懂：交代各人用什么身份来到这里、正在等哪件事，别用无前指的「她」「妹妹」「照旧」「原定」代替前情。若当事人未在册，只能写可核的职分或亲缘，不自造姓名、位份、结局或假线索。\n'
    +'题材：'+NPC_LIFE_TOPICS.join('／')+'。当前几条线的题材：'+(recent.join('、')||'无')
    +'\n候选与前情：'+JSON.stringify(rows)+'\n在册妃嫔（键、位份、性情）：'+JSON.stringify(cast)+dowagerContinuityBrief(state);
}
function npcLifeText(raw,max){
  return typeof raw==='string'?filterText(raw).replace(/\s+/g,' ').trim().slice(0,max):'';
}
function npcLifeApplyStep(id,row,fixed){
  const n=state.npcs[id],a=n.lifeArc||{},turn=state.turn||0;
  const steps=a.next?(a.steps||1)+1:1;
  const fact=npcLifeText(row.fact,72),next=steps<NPC_LIFE_MAX_STEPS?npcLifeText(row.next,56):'';
  const basis=npcLifeText(row.basis,42),authorized=basis.length>=6&&!NPC_LIFE_OFFSTAGE.test(basis);
  const observed=npcLifeText(row.observed,60);
  // 当面改变合写中的一步时，沿用她那时所求，无须模型重编开头或重复填写题目。
  const fromJournal=!a.next&&!fixed&&a.journalAt===turn-1&&a.observedTurn===a.journalAt&&a.meeting&&npcJournalRecent(id)[0];
  const topic=a.next?a.topic:fromJournal?'心愿':row.topic,goal=a.next?a.goal:fromJournal?fromJournal.why:npcLifeText(row.goal,54);
  if(!goal||!NPC_LIFE_TOPICS.includes(topic)||fact.length<8||NPC_LIFE_OFFSTAGE.test([fact,next,goal,observed].join(' ')))return false;
  if(!fixed&&!a.next&&!fromJournal&&(a.recentTopics?.slice(-2).includes(topic)||BOOKKEEPING_RE.test([goal,fact,next].join(' '))))return false;
  const key=timelineTextKey(fact);
  if(!key||(a.facts||[]).some(old=>timelineTextKey(old)===key))return false;
  const others=[...new Set((Array.isArray(row.others)?row.others:[])
    .filter(who=>typeof who==='string'&&who!==id&&npcLifeEligible(who)))].slice(0,2);
  const contact=others.includes(row.with)?row.with:'';
  const meeting=observed&&next?npcLifeText(row.meeting,60):'';
  const arc=a.next?a.arc:(a.rev||0)+1;
  const previous=Array.isArray(a.facts)?a.facts.slice():[];
  n.lifeArc=Object.assign(a,{rev:(a.rev||0)+1,arc,touched:turn,due:turn+Math.max(1,Math.min(3,Math.round(Number(row.wait))||1)),
    topic,goal,steps,next,others,observed,observedTurn:observed?turn:null,meeting:NPC_LIFE_OFFSTAGE.test(meeting)?'':meeting,
    facts:[...(a.facts||[]),fact].slice(-5)});
  if(steps===1)a.fixed=fixed||null;
  delete a.journalAt;
  // 旧档仅保留事实文本；从本版起每次真正续写另存日期与当时的内容。
  const ledger=a.ledger??=previous.map(fact=>({fact}));
  ledger.push({turn,date:fmtTime(),topic,goal,fact,observed,next,others,meeting:a.meeting,step:steps});
  if(!a.recentTopics?.includes(topic))a.recentTopics=[...(a.recentTopics||[]),topic].slice(-3);
  n.arc=fact;
  if(contact&&['交好','结怨'].includes(row.effect)){
    const other=state.npcs[contact].lifeArc??(state.npcs[contact].lifeArc={});
    const change=row.effect==='交好'?8:-8;
    for(const [record,target] of [[a,contact],[other,id]]){
      const ties=record.ties??(record.ties={}),value=(Number(ties[target])||0)+change;
      ties[target]=Math.max(-40,Math.min(40,value));
    }
  }
  if(row.effect==='得差'&&authorized&&!n.courtOfficeBar&&!a.office&&NPC_LIFE_OFFICES.includes(row.office)&&
    !Object.entries(state.npcs).some(([who,other])=>npcLifeEligible(who,other)&&other.lifeArc?.office===row.office)){
    a.office=row.office;
    npcLifeIssue(id,'差事',npcLifeName(id)+'领了'+a.office+'的差事。');
    npcLifeCredit(a,basis);
  }else if(row.effect==='失差'&&a.office){
    npcLifeIssue(id,'差事',npcLifeName(id)+'卸了'+a.office+'的差事。');
    delete a.office;
  }else if(row.effect==='立功'&&authorized){
    npcLifeCredit(a,basis);
  }else if(row.effect==='呈报过失'&&authorized&&a.lastCensure!==turn&&(a.lastCensure==null||turn-a.lastCensure>=3)){
    a.lastCensure=turn;
    a.penaltyUntil=turn+2;
    a.censures=[...(a.censures||[]).filter(entry=>turn-entry.turn<=12),{arc:a.arc,turn}].slice(-4);
    n.favor=clamp01_100((Number(n.favor)||0)-6);
    npcLifeIssue(id,'处分',npcLifeName(id)+'因过失经查属实，奉旨罚俸一月、停牌两旬。');
  }
  return true;
}
function npcLifeCredit(a,reason,arc=a.arc){
  if(a.credits?.some(entry=>entry.arc===arc))return;
  a.credits=[...(a.credits||[]),{arc,turn:state.turn||0,reason}].slice(-5);
}
// 有些旬进入场景前就已结案或走完调查。只在本来要发的旬首、近况请求里附一条公开底稿。
// 不给模型送卷内案情、传闻或证词，也不为润色单独开短笺。
function courtSettledPrompt(book,channel){
  if(!['旬首','近况'].includes(channel)||book.newsDraft||book.briefingReadTurn===state.turn)return '';
  const entry=book.news?.findLast(e=>e.current&&e.release<=state.turn);
  const c=entry&&courtCurrents().find(c=>c.id===entry.current&&c.kind==='free');
  const r=c?.trail[entry.beat];
  if(!r||r.report||r.heard!=null||r.turn!==state.turn||r.notice!==entry.text||r.by)return '';
  const locked=r.title==='失势'||r.title==='冷宫'||r.title==='驳回';
  if(locked&&!r.breakAt)return '';
  book.newsDraft={turn:state.turn,id:entry.id,current:c.id,beat:entry.beat,text:r.notice};
  // 只附上本次公开信息，避免把两次取证混在一起。
  // 题头已标明物件。只查了出入记录的那一旬，不能为了再提一次物名而编出一次复验。
  const brief={这回:locked?r.notice.slice(0,r.breakAt):r.notice};
  const task=locked?'只写这回谁用什么凭据核对了什么，复验细节照录。游戏会另附处置，切勿代判。':
    '只据这回已公开的事实，写清谁在查什么、凭什么、有何结果。指控、查实、死因各自说准。';
  return '\n【同写本旬新鲜事】在原回包的statePatch中加courtPlan对象，仅填{"news":""}。'+task+'改成一两句顺口的白话，保留原有的人名、物件全名和凭据原文。不要补充任何人、官署、原由或下文。限130字，只放在news，不写进场景或人物近况。\n'+JSON.stringify(brief);
}
function courtSettledText(c,r,raw){
  const text=courtPlanLine(raw,140);
  const loss=r.title==='失势'||r.title==='冷宫'||r.title==='驳回';
  const fact=loss?r.notice.slice(0,r.breakAt):r.notice,cast=[c.actor,c.victim,c.witness].filter(Boolean);
  if(!text||fact.includes(c.item)!==text.includes(c.item)||COURT_NEWS_WRONG.test(text)||COURT_NEWS_EDICT.test(text)||courtForeignName(text,cast)||
    /[a-zA-Z_@]|玩家|系统|主控|幕后|暗中|凶手|真凶|主使|杀害|毒|谋害|害死|致死|死于|死在|死因是|畏罪|自尽|赐死|病逝|查明了死因|死因已|获罪|无罪|平反|另案|拟将|明日|下旬/.test(text))return '';
  for(const id of cast){
    const name=npcLifeName(id);
    if(fact.includes(name)!==text.includes(name))return '';
  }
  // 不能凭修辞给公开记录添证据、换过问人，或抹掉玩家确实做过的事。
  for(const key of ['皇帝','尚宫局','太医院','太医署','宫册司','内务府','慎刑司','刑部','大理寺','都察院','冷宫','撤牌','你','封存','副本','验样图','薨逝']){
    if(fact.includes(key)!==text.includes(key))return '';
  }
  // 提到查问、封存或拿到记档还不够，不能将已经做过的事写成没做成。
  if(/(?:并未|并没|未曾|不曾|未能|没有|无人|没人|不再|拒绝|不肯|无法|未|没|不)(?:人|曾|肯|再|能|敢|亲自|派人|命人|被|传去|传来){0,3}(?:过问|查问|追查|封存|问话|传问|询问|拿到|取到|取得|调取|调来|核对|重问|比对)/.test(text))return '';
  if(/作保|担保/.test(text)&&!/作保|担保/.test(fact))return '';
  for(const t of c.traces)if(!fact.includes(t.sign)&&text.includes(t.sign))return '';
  const dead=c.deceased&&npcLifeName(c.deceased);
  // 生死、署名、递证、否认和定罪必须有同阶段的凭据。防止附带的另一句偷偷改变调查方向。
  for(const anchor of [/认罪|伏法|招供|供认|凶案/,/目击|亲眼/,/指认|指控|告发/,/作证|证词|署名|签字/,/中宫|皇后|太后/,/有孕|怀孕/,/晋升|晋位|晋封/,/被杀|遇害|身亡|死讯|薨逝|猝逝/,/已婚|纳妃|有喜/]){
    if(anchor.test(text)&&!anchor.test(fact))return '';
  }
  if(/伪造|栽赃|威胁|要挟|造假|陷害|逼迫|查实|定案|罚|责打|停职|认罪|伏法|凶案|篡改|已定罪|判了|发落|赐封|自承|认下|革去|丢了差事|夺去|确系|授予|惩处|刑讯/.test(text))return '';
  if(r.title!=='悬案'&&/定罪/.test(text))return '';
  if(dead){
    const story=text.replaceAll(dead,'故人');
    if(/显灵|亲口|亲自来|开口|当面说|托人传话|现身|复生|复活|故人(?:又|终于|也|已|亲自)?(?:被传|受审|出面|签字|署名|答话|领命|作证|过问)/.test(story))return '';
    for(const id of cast){
      if(id===c.deceased)continue;
      const wrong=story.split(npcLifeName(id)).slice(1);
      if(wrong.some(part=>/^(?:的|已|突然|猝然)?(?:死讯|猝逝|病发|身故|薨逝|死因)/.test(part)))return '';
    }
  }
  if(/死因/.test(fact+text)&&!/死因(?:仍|尚|依然|还|暂)?(?:未|不明|存疑|待查)/.test(text))return '';
  if(loss){
    // 只润色前半段的核对过程。对象、所为、处分原句及未定死因不交给模型续写。
    const t=c.traces.find(t=>r.proofKey==='trace-'+t.index&&t.by===c.guilty);
    if(!t?.sign||!text.includes(t.sign)||!/核|验|比对/.test(text)||
       /有误|不实|对不上|不合|矛盾|失踪|遗失|失窃|不曾|未曾|未能|无法|无人|被毁|没有|死因/.test(text))return '';
    for(const k of [/记档|收件记录|底档/,/指认/,/署名|签字/,/相合|相符|一致|对得上/]){
      if(k.test(fact)!==k.test(text))return '';
    }
    return text+'。'+r.notice.slice(r.breakAt);
  }else{
    const ok={
      薨逝:()=>dead&&[dead+'猝然薨逝',dead+'突然薨逝',dead+'薨逝'].some(s=>text.includes(s))&&/太医/.test(text),
      过问:()=>/过问|查问|追查|下令|命人|核查/.test(text)&&(!fact.includes('问话')||/问话|传问|询问/.test(text)),
      覆核:()=>fact.includes('记档')?/记档|记录/.test(text)&&/问|盘查/.test(text):/不符|对不上|不一致|矛盾/.test(text),
      追查:()=>/出入(?:的|之|人员|宫门|宫禁){0,2}(?:记录|记档|簿|册|录|名单|名册)/.test(text)&&/署名|签字/.test(text)&&
        (c.inquest?.signed?!/未|不肯|没人|没有|无[人法]|拒|不愿/.test(text):/无人|没有人|不肯|没人|不愿/.test(text)),
      悬案:()=>/封卷|封存|搁置/.test(text)&&/未.{0,5}定罪|不予定罪|不足以定罪|不能定罪/.test(text)&&
        (!fact.includes('无人')||/无人|没人|没有人/.test(text)),
      告发:()=>{
        const claim=c.claim;
        if(!claim||!/待|尚|要验|要求|请查|须|请求/.test(text)||fact.includes('转危为安')&&!/转危为安|脱险|救回/.test(text))return false;
        const roles=text.replaceAll(npcLifeName(claim.by),'甲').replaceAll(npcLifeName(claim.against),'乙');
        return /甲[^乙甲。]{0,38}(?:指认|指控|告发|控告|指)乙/.test(roles)&&!/乙[^甲乙。]{0,28}(?:指认|指控|告发|控告|指)甲/.test(roles);
      },
      相持而散:()=>/双方|两边|两宫/.test(text)&&/退回|发还/.test(text),
      占先:()=>!!c.leader&&text.includes(npcLifeName(c.leader)+'的呈词留')&&/发还|退回/.test(text),
      中止:()=>/撤回|撤下|搁置/.test(text)
    };
    if(!Object.hasOwn(ok,r.title)||!ok[r.title]())return '';
  }
  return text+'。';
}
function resolveCourtDispatch(book){
  const draft=book.newsDraft;
  delete book.newsDraft;
  if(!draft?.news||draft.turn!==state.turn||book.briefingReadTurn===state.turn)return;
  const entry=book.news?.find(e=>e.id===draft.id&&e.current===draft.current&&e.beat===draft.beat);
  const c=entry&&courtCurrents().find(c=>c.id===entry.current&&c.kind==='free'),r=c?.trail[entry.beat];
  if(!r||r.heard!=null||r.turn!==state.turn||r.notice!==draft.text||entry.text!==r.notice)return;
  const text=courtSettledText(c,r,draft.news);
  if(!text||text===r.notice)return;
  const tail=r.breakAt?r.notice.length-r.breakAt:0;
  updateCourtBulletin(state,entry,r,text,tail?'模型写查验经过':'模型撰写',tail?text.length-tail:0);
}

function courtPlanRequest(channel){
  const book=npcLifeBook(),d=book.deliberation;
  if(book.staged===state.turn||book.resolved===state.turn)return '';
  if(!d)return courtSettledPrompt(book,channel);
  if(book.journalTurn===state.turn)return '';
  if(d.turn!==state.turn||d.channel)return '';
  // 仅在旬首无戏且原本也不续写人物近况时有新增请求，连续三旬至多一次。失败占用本次预算。
  if(channel==='短笺'){
    if(state.turn-(book.lastCourtSolo??-9)<3){d.reason='本旬不另请谋划';return ''}
    book.lastCourtSolo=state.turn;
  }
  d.channel=channel;
  return courtPlanPrompt(d,null,channel==='短笺');
}
function shortCourtPlan(plan){
  if(Array.isArray(plan)&&plan.length===1)plan=plan[0];
  if(!plan||typeof plan!=='object'||Array.isArray(plan))return;
  const keys=Object.keys(plan),index=keys[0];
  if(keys.length===1&&/^[1-4]$/.test(index)&&plan[index]&&typeof plan[index]==='object'&&!Array.isArray(plan[index])){
    if(plan[index].pair!=null&&String(plan[index].pair)!==index)return;
    plan={pair:index,...plan[index]};
  }
  const out={};
  for(const [key,value] of Object.entries(plan)){
    if(key==='pair'&&/^[1-4]$/.test(String(value)))out.pair=Number(value);
    else if(['who','target','move','stake','item','why','act','seen','sign','next'].includes(key)){
      if(typeof value==='string'&&value.length<=96)out[key]=value;
    }else if(['news','ifSigned','ifRefused'].includes(key)){
      if(typeof value==='string'&&value.length<=120)out[key]=value;
    }else if(value!=null&&value!=='')out.effect='额外裁定';
  }
  return out;
}
function npcLifeStage(rows,plan,reason){
  const book=npcLifeBook(),turn=state.turn||0;
  if(book.turn!==turn||book.resolved===turn||book.staged===turn)return;
  book.staged=turn;
  if(book.newsDraft?.turn===turn&&typeof plan?.news==='string'&&plan.news.length<=150&&Object.keys(plan).length===1)
    book.newsDraft.news=plan.news;
  const d=book.deliberation;
  if(d?.turn===turn&&d.channel!=='应变'&&d.channel!=='旬末合写'){
    if(reason)d.reason=reason;
    if(d.channel)d.proposal=shortCourtPlan(plan);
  }
  book.proposals=Array.isArray(rows)?rows.slice(0,8):[];
}
function npcLifeResolve(){
  const book=npcLifeBook(),turn=state.turn||0;
  if(book.turn!==turn||book.resolved===turn)return;
  const slots=new Set(book.slots.filter(id=>npcLifeEligible(id)&&(state.npcs[id].lifeArc?.rev||0)===(book.slotRevisions?.[id]||0)));
  for(const id of slots){
    const story=npcLifeFixed(book.fixedSlots?.[id]||(state.npcs[id].lifeArc?.next&&state.npcs[id].lifeArc.fixed));
    if(!story)continue;
    const starting=!state.npcs[id].lifeArc?.next;
    if(npcLifeAdvanceFixed(id,story)&&starting)book.fixedStarts=(book.fixedStarts||0)+1;
    slots.delete(id);
  }
  for(const row of book.proposals||[]){
    if(!row||!slots.has(row.npc))continue;
    const starting=!state.npcs[row.npc].lifeArc?.next;
    if(npcLifeApplyStep(row.npc,row)){
      if(starting)book.freeStarts=(book.freeStarts||0)+1;
      slots.delete(row.npc);
    }
  }
  for(const id of slots){ // 漏写时保留前情，空出的名额下一旬给别人；过两个旬首可再续。
    const n=state.npcs[id];
    if(!n)continue;
    const a=n.lifeArc??(n.lifeArc={});
    a.due=turn+2;a.touched=turn;
  }
  resolveCourtPlan(book);
  resolveCourtDispatch(book);
  courtCounselNews(book);
  npcJournalBulletin(book);
  book.resolved=turn;
  delete book.proposals;
  npcLifeRankReview();
}
function npcLifeRankReview(){
  const book=npcLifeBook(),turn=state.turn||0;
  const candidates=Object.entries(state.npcs||{}).filter(([id,n])=>npcLifeEligible(id,n)&&rankTitleOf(n.rank)!=='皇后');
  for(const [id,n] of candidates){
    const a=n.lifeArc,i=rankScoreOf(n.rank);
    if(!a)continue;
    const offenses=new Set((a.censures||[]).filter(entry=>turn-entry.turn<=12).map(entry=>entry.arc));
    if(a.lastCensure!==turn||offenses.size<(i>=ADDRESS_HIGH_INDEX?3:2)||i===0)continue;
    const lower=RANK_ORDER.slice(0,i).filter(title=>RANK_GRADE[title]!==RANK_GRADE[RANK_ORDER[i]]).at(-1);
    if(lower){npcLifeSetRank(id,lower,'降');a.censures=[];a.credits=[]}
  }
  if(book.reviewed===turn||!rankWindowAt(xunSerial(state.time)).open)return;
  book.reviewed=turn;
  const qualified=[];
  // 正在等当面对质或查问的当事人，不在同一份公报中先获擢升。查清无责后照常参评。
  const awaiting=new Set(courtCurrents().filter(c=>c.kind==='free'&&c.closed==null)
    .flatMap(c=>[c.claim?.against,c.hazard?.by,c.hazard?.victim]).filter(Boolean));
  for(const [id,n] of candidates){
    if(awaiting.has(id))continue;
    const a=n.lifeArc||{},i=rankScoreOf(n.rank);
    if(turn-(a.lastCensure??-99)<6||turn-(a.rankTurn??-99)<6||npcLifeRestricted(n))continue;
    const gate=RANK_GATE.find(g=>i<=g.max);
    const favor=Number(n.favor)||0,fear=npcFearOf(n,id);
    const credits=(a.credits||[]).filter(entry=>entry.turn<turn&&turn-entry.turn<=24);
    const met=Number(favor>=gate.favor)+Number(fear>=gate.fear)+
      Number(n.child===true||n.lifeArc?.pregnancy?.confirmed===true)+Number(credits.length>=gate.merit);
    // 与主控共用四项门槛与晋阶表；后位另议，普通册命不抢已占的专属位。
    const occupied=title=>state.courtTable?!courtVacant(state,title):['贵妃','皇贵妃'].includes(title)&&(rankTitleOf(state.protagonist?.rank)===title||
      Object.entries(state.npcs).some(([other,npc])=>npcLifeEligible(other,npc)&&rankTitleOf(npc.rank)===title));
    const steps=PROMOTION_RUNGS.filter(title=>rankScoreOf(title)>i&&title!=='皇后'&&RANK_GRADE[title]!==RANK_GRADE[RANK_ORDER[i]]);
    const dest=steps.slice(0,met).filter(title=>!occupied(title)).at(-1);
    if(dest)qualified.push({id,higher:dest,score:met,favor,fear});
  }
  qualified.sort((a,b)=>b.score-a.score||b.favor-a.favor||b.fear-a.fear);
  if(qualified.length){
    const top=qualified[0];
    npcLifeSetRank(top.id,top.higher,'晋');
    state.npcs[top.id].lifeArc.credits=[];
  }
}
function npcLifeSetRank(id,title,verb){
  if(state.courtTable){
    if(verb==='降')title=courtLower(state,rankTitleOf(state.npcs[id].rank));
    else if(!courtVacant(state,title))return;
  }
  const n=state.npcs[id],a=n.lifeArc??(n.lifeArc={}),oldName=npcLifeName(id);
  n.rank=normalizeNpcRank(title);
  syncNpcAvatar(state,id);
  UI._termState=null; // 新称谓须加入本页的专名标记缓存
  a.rankChanged=true;a.rankTurn=state.turn||0;a.rankVerb=verb;a.previousTitle=oldName;
  for(const faction of state.factions||[])pruneFactionMembers(faction,state);
  const newName=npcLifeName(id);
  npcLifeIssue(id,'位份',oldName+'奉旨'+verb+'为'+courtLabel(n.rank,id)+(newName!==n.realName?'，宫中今后称'+newName:'')+'。');
}
function npcLifeRestricted(n){
  return (n.lifeArc?.penaltyUntil||0)>(state.turn||0);
}
function npcLifeConceive(id){
  const n=state.npcs[id],turn=state.turn||0;
  if(!npcLifeEligible(id,n)||courtInPeril(id))return;
  if(n.lifeArc?.pregnancy||(n.lifeArc?.postpartumUntil||0)>turn)return;
  if(Object.values(state.npcs).filter(npc=>npc.lifeArc?.pregnancy).length>=2||Math.random()>=npcConceptionChance(n,turn))return;
  (n.lifeArc??(n.lifeArc={})).pregnancy={confirm:turn+2,due:turn+20};
}
function npcLifePregnancyTick(){
  const turn=state.turn||0;
  for(const [id,n] of Object.entries(state.npcs||{})){
    const a=n.lifeArc,p=a?.pregnancy;
    if(!p||!npcLifeEligible(id,n))continue;
    const elapsed=paceElapsedSince(state,(Number(p.due)||20)-20);
    if(!p.confirmed&&elapsed>=2){
      p.confirmed=true;
      npcLifeIssue(id,'孕事',npcLifeName(id)+'经太医请脉，已确认有孕。');
    }
    if(elapsed<20)continue;
    const name=newHeirName(),gender=Math.random()<0.5?'皇子':'皇女';
    const trait=wlPick(WORLD_LIB.heirTraits),mother=id;
    const heir={id:'h-npc-'+turn+'-'+name,name,...heirNameParts({name},heirSurname()),gender,age:0,birthTurn:turn,mother,traits:[trait],
      health:'康健',teacher:null,学识:0,礼仪:0,体魄:12,依赖:70};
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
function npcLifeMeeting(id,recall=null){
  const n=state.npcs?.[id],a=n?.lifeArc;
  if(!a?.meeting||a.due<=state.turn||disguiseActive(state)||(n.lastLifeDisclosure&&n.lastLifeDisclosure.rev===a.rev))return null;
  const observed=npcLifeObservation(n);
  if(recall&&!a.fixed&&(!recall.keep(a.meeting)||!recall.keep(observed)))return null;
  return observed?{npc:id,rev:a.rev,opening:a.meeting,observed,fixed:a.fixed,
    ...(a.journalAt===a.observedTurn?{journal:true}:{})}:null;
}
function npcDisclosureBrief(id,recall=null){
  const ledger=state.npcs?.[id]?.activityByXun;
  const known=Object.entries(ledger||{}).sort(([a],[b])=>Number(b)-Number(a)).slice(0,3)
    .flatMap(([,rows])=>Array.isArray(rows)?rows.filter(x=>x?.source==='亲见'&&!x.storyKey&&(!recall||recall.keep(x))).map(x=>x.text):[]).slice(0,3);
  return (known.length?`\n【已听过的近况】${known.join('；')}。除非玩家追问，不要再当作新消息重讲。`:'')+
    '\n人物若亲口说出自己最近办的一件具体事，可在 scene.npcActivity 写 {"who":"说话人","text":"一句事实摘要","quote":"本轮此人亲口说出的原句片段"}。寒暄、设想、传闻、旧闻不要填。';
}
function npcLifeObservation(n){
  const a=n?.lifeArc,elapsed=state.turn-a?.observedTurn;
  if(!a?.observed||!Number.isInteger(a.observedTurn)||elapsed<0||elapsed>6)return null;
  return {text:a.observed,serial:paceSerialAtTurn(state,a.observedTurn)};
}
function npcMoveBrief(){
  const news=npcLifeReadyNews().filter(row=>!privateCourtNews(row.kind)).map(row=>row.text);
  return news.length?'\n【宫中已公开】这些是已定的消息，可供演绎参考，勿另造原因或把私事写作公开：'+news.join('；'):'';
}
function mainLineSwitch(id){
  const ml=state&&state.mainLine;if(!ml||!MAIN_LINES[id]||id===ml.id)return false;
  if(ml.switched)return false;
  const oldName=(MAIN_LINES[ml.id]||{}).name||ml.id;
  const next=MAIN_LINES[id];
  chronicleAdd('改道：舍「'+oldName+'」，自「'+next.name+'」重走。');
  const oldSchemes=(state.schemes||[]).filter(sc=>sc&&sc.mainLine&&!sc.done);
  for(const sc of oldSchemes){sc.done=true;sc.stage='已了';sc.result='defuse';}
  startMainLine(id,true);
  state.mainLine.switched=true;
  state.mainLine.switchedAt=xunSerial(state.time);
  mainLineSync();
  queueQuest({kind:'new',id:'p-destiny-switch',title:'改道 · '+next.name+'·'+next.stages[0].title,goal:next.stages[0].goal,note:'从头走起；这一条路的积分与旧账都已清零',dueText:''});
  return true;
}
function ensureMainLine(){ // 旧档补记：没有命途按现状推一条，别让老档卡死
  if(!state||state.mainLine)return state&&state.mainLine;
  if((state.turn||0)<=0)return null; // 新档由入梦定线
  const tong=mlFavor(state)*0.6+mlIntimacy(state)*1.2;
  const bal=ATTR3.map(k=>mlAttr(state,k)).reduce((a,b)=>a+b,0)/ATTR3.length-mlSpread(state)*0.5-mlHateCount(state,50)*4;
  const fan=mlAttr(state,'忌惮')*1.2+mlHateCount(state,50)*5; // 威势重、仇家多、宫里怕她：才推到翻手为云
  const id=(fan>tong&&fan>bal)?'fan':(tong>=bal?'tong':'an');
  startMainLine(id,true);
  chronicleAdd('旧档补记命途：按你眼下的处境与威势，系统替你认定——「'+MAIN_LINES[id].name+'」。');
  return state.mainLine;
}

function palaceExtraNotices(s,{baseline=false}={}){
  const turn=Number(s?.turn)||0,now=xunSerial(s?.time);
  const out=[];
  for(const p of s?.pending||[]){
    if(feastDutyPending(p))continue; // 接差时当页已确认，避免关面板后再弹一次
    const title=pendText(p);if(!title)continue;
    const key=(p.id||title)+':'+(p.createdTurn??'legacy');
    out.push({kind:'todo',id:'todo:'+key,title,goal:'已记入「宫务 · 行事」的待办。'});
    const due=p.work?.due;
    if(Number.isInteger(due)&&due<=turn&&(!baseline||due<turn)){
      out.push({kind:'reply',id:'todo-reply:'+key+':'+due,title,goal:'可以到「宫务 · 行事」听回话了。'});
    }
  }
  const audit=s?.officeAudit;
  if(audit?.status==='waiting'&&Number.isInteger(audit.due)&&audit.due<=now&&(!baseline||audit.due<now)){
    out.push({kind:'reply',id:'audit-reply:'+audit.month+':'+audit.key+':'+audit.due,
      title:'内务府核查',goal:'经手人已有回话，可以到内务府听取。'});
  }
  return out;
}
function palaceQuestReceipt(q){return q.kind==='todo'||q.kind==='reply'?q.id:'plot:'+q.kind+':'+q.id}
function schedulePalaceNotices(){
  if(!state||Game._palaceNoticeScheduled===state)return;
  const owner=state;Game._palaceNoticeScheduled=owner;
  queueMicrotask(()=>{
    if(Game._palaceNoticeScheduled===owner)Game._palaceNoticeScheduled=null;
    if(state!==owner||state.tutorialOpening)return;
    checkPlotNotices();
  });
}
function queueQuest(q){
  if(!q||palaceNoticeReceipts(state).includes(palaceQuestReceipt(q)))return false;
  Game._questQueue=Array.isArray(Game._questQueue)?Game._questQueue:[];
  if(Game._questNotice&&Game._questNotice.kind===q.kind&&Game._questNotice.id===q.id)return false;
  if(Game._questQueue.some(x=>x.kind===q.kind&&x.id===q.id))return false;
  Game._questQueue.push(q);return true;
}
function markQuestNotice(q){
  if(!q)return;
  const meta=ensurePlotMeta();
  palaceNoticeAcknowledge(state,palaceQuestReceipt(q));
  if(q.kind==='todo'||q.kind==='reply'){
    meta.palaceNoticeSeen=Array.isArray(meta.palaceNoticeSeen)?meta.palaceNoticeSeen:[];
    if(!meta.palaceNoticeSeen.includes(q.id))meta.palaceNoticeSeen.push(q.id);
    return;
  }
  if(q.kind==='new'){
    meta.seenMain=Array.isArray(meta.seenMain)?meta.seenMain:[];
    if(!meta.seenMain.includes(q.id))meta.seenMain.push(q.id);
  }else if(q.kind==='done'){
    meta.ackedMain=Array.isArray(meta.ackedMain)?meta.ackedMain:[];
    if(!meta.ackedMain.includes(q.id))meta.ackedMain.push(q.id);
  }
}
function flushQuestQueue(){ // 等剧情、其他弹窗与面板收起，再依次提醒。
  if(!state||Game._questOpen)return false;
  const queue=Array.isArray(Game._questQueue)?Game._questQueue:[];
  const receipts=new Set(palaceNoticeReceipts(state));
  const current=new Set(palaceExtraNotices(state).map(q=>q.id));
  Game._questQueue=queue.filter(q=>!receipts.has(palaceQuestReceipt(q))
    &&(!['todo','reply'].includes(q.kind)||current.has(q.id)));
  if(!Game._questQueue.length){Game._questWait?.disconnect();Game._questWait=null;return false;}
  const blockers=[...document.querySelectorAll('.restmodal, dialog, #chatview, #mapview, #cityview, #sheet')];
  if(phase!=='FOCUS_SELECT'||blockers.some(el=>el.open||el.classList.contains('on'))){
    if(!Game._questWait&&typeof MutationObserver!=='undefined'){
      Game._questWait=new MutationObserver(()=>flushQuestQueue());
      for(const el of blockers)Game._questWait.observe(el,{attributes:true,attributeFilter:['open','class']});
    }
    return false;
  }
  Game._questWait?.disconnect();Game._questWait=null;
  UI.showQuestNotice(Game._questQueue.shift());
  return true;
}
function checkPlotNotices(){ // 发布任务、到期回话；纯传闻和未公开的暗流不弹
  if(!state||!Array.isArray(state.plots))return;
  const meta=ensurePlotMeta();
  initPalaceNotices(state);
  const list=state.plots.filter(p=>p&&p.id!==DESTINY_PLOT_ID&&!p.schemeId&&!p.factionId&&p.stage!=='已作废'); // 暗流镜像、派系棋、已作废一律不弹
  if(!meta.plotNoticeV1){ // 旧档升级：现有条目只记作已见，不补发历史弹窗；新档此时多为空账，日后新建照常提示
    meta.plotNoticeV1=true;
    meta.seenMain=list.map(p=>p.id);
    meta.ackedMain=list.filter(p=>p.stage!=='进行中').map(p=>p.id);
    return;
  }
  if(!Array.isArray(meta.seenMain))meta.seenMain=list.filter(p=>p.stage==='进行中').map(p=>p.id);
  if(!Array.isArray(meta.ackedMain))meta.ackedMain=list.filter(p=>p.stage!=='进行中').map(p=>p.id);
  for(const p of list){
    if(p.stage==='进行中'){
      if(p.rumor)continue; // 传闻不是派给玩家的任务
      if(!meta.seenMain.includes(p.id))queueQuest({kind:'new',id:p.id,title:p.title,line:p.line,note:p.note,goal:p.goal,win:p.win,fail:p.fail,dueText:p.dueText});
    }else if(!meta.ackedMain.includes(p.id)){
      if(p.line!=='主线')continue; // 支线了结只发一条积分提示，不再弹窗
      queueQuest({kind:'done',id:p.id,title:p.title,line:p.line,note:p.note,goal:p.goal,win:p.win,dueText:p.dueText,stage:p.stage});
    }
  }
  for(const q of palaceExtraNotices(state)){
    if(!meta.palaceNoticeSeen?.includes(q.id))queueQuest(q);
  }
  flushQuestQueue();
}

function checkMainQuestNotices(){return checkPlotNotices()}
function xunMainQuestCheck(){ // 旬首主线判定（每旬开头一次）：发布/了结弹窗＋逾期提醒
  if(!state||!Array.isArray(state.plots))return;
  try{ensureMainLine()}catch(e){console.warn('[命途] 旧档补记失败',e)}
  checkMainQuestNotices();
  const now=xunSerial(state.time);
  const main=state.plots.find(p=>p.line==='主线'&&p.stage==='进行中'&&p.id!==DESTINY_PLOT_ID)||null;
  if(main&&main.latest!=null&&now>main.latest)toast(`【宫斗系统】警示：主线任务「${main.title}」已逾期（期限：${main.dueText||'已过'}）。本旬务必了结；再搁置将按发酵处置。`,5200);
}
/* ============================================================ 恩宠账（帝感情线双轨）
   明面恩宠=relationships.皇帝.value（宠爱，面板可见）；内里知心=emperor.intimacy（不显示数字，只显阶段）。
   代码管节奏：相处逾期注入裁决；模型管演绎：写戏并经 statePatch["emperor.*"] 回写。 */
function emperorStage(v){v=Number(v)||0;return v>=90?'牵挂':v>=70?'亲近':v>=50?'信任':v>=30?'熟悉':v>=10?'留意':'生疏'}
const EMPEROR_MEM_TYPES=['共历','约定','信物','分歧','误会','和解'];
const EMPEROR_PORTRAITS={
  弈棋:{public:'御前弈棋，赢了也是赢了，最厌旁人故意让子。',private:'他把残局留到次日，想知道哪一步还可以回头。'},
  书法:{public:'批罢奏章，仍亲手誊写几行字，不许内侍代笔。',private:'他留下写坏的那页，隔日再看自己是从哪一笔乱了心。'},
  听琴:{public:'听琴时不许报曲名，座中人也得等曲罢才说话。',private:'他留心听同一段曲子在不同人手里如何收尾。'},
  校猎:{public:'校猎归来，照例亲手给坐骑卸鞍。',private:'他宁愿认自己射偏，也不愿随从替他把箭挪到靶上。'},
  香道:{public:'御前换香总先撤旧炉，同一室不熏两样。',private:'他常在散朝后亲自熄香，倒喜欢炉冷下去以后那一点余气。'},
  读书:{public:'御案上常有两本同书，一本留白，一本容他勾画。',private:'旁人若读出不一样的意思，他有时会把空白的那本推过去。'},
  观画:{public:'御前展画，帝照例先遮题跋，再看画面。',private:'他常问人先看见了哪一处，自己的答案却肯留到最后说。'},
  赏花:{public:'御苑新花开了，御前照例问花期，少问能开几日宴。',private:'他偶尔去看已经谢了的枝条，想知道来年还会不会从旧节上发芽。'}
};
function emperorPortrait(s){
  const e=s.world&&s.world.emperor;
  return e&&!e.persona&&Object.hasOwn(EMPEROR_PORTRAITS,e.hobby)?EMPEROR_PORTRAITS[e.hobby]:null;
}
const NPC_RUMOR_ASK='（压低声音）近来宫里可有什么新鲜事？';
function npcRumorEntry(raw){
  if(!raw||typeof raw.text!=='string'||typeof raw.source!=='string')return null;
  const text=raw.text.trim().slice(0,80),source=raw.source.trim().slice(0,30);
  return text&&source?{text,source,xun:String(raw.xun||'').slice(0,24),speaker:String(raw.speaker||'').slice(0,30)}:null;
}
function addNpcRumor(entries,entry){
  const key=timelineTextKey(entry.text);
  if(!key||entries.some(old=>timelineTextKey(old.text)===key))return false;
  entries.push(entry);
  if(entries.length>12)entries.shift();
  return true;
}
function spokenNpcRumors(text,speaker,requested){
  const known=Object.entries(state.npcs||{}).map(([who,n])=>({who,names:[who,n?.name,n?.realName,dispName(who)]
    .filter(name=>typeof name==='string'&&name.length>=2)}));
  const rows=[];
  const lead=/听说|据说|听闻|有人说|宫里(?:都)?在?传|宫中(?:都)?在?传|亲眼(?:看见|瞧见|见到)|听[^。！？；，]{1,10}(?:说起|说)/;
  for(const sentence of String(text||'').replace(/（[^）]*）|\([^)]*\)/g,'').split(/(?<=[。！？；\n])/)){
    if(/[？?]/.test(sentence))continue;
    const cue=lead.exec(sentence);
    if(cue&&/(?:没|未|不曾|没有|并未)\s*$/.test(sentence.slice(0,cue.index)))continue;
    const fact=(cue?sentence.slice(cue.index+cue[0].length):sentence).replace(/^[：:，、\s“「]+|[”」\s]+$/g,'').trim();
    if(timelineTextKey(fact).length<8||/^(?:只|还)?(?:是不知|没听|没见|不知|不敢说|不好说|谁知道|若|倘若|假如|或许|想来|恐怕|大约|过几日|明儿|明日)/.test(fact))continue;
    if(/有什么(?:安排|动静|消息)|做了什么|究竟(?:怎样|如何)|不便细说/.test(fact))continue;
    if(!cue&&!/(?:昨[日儿]|前[日儿]|这几日|这两日|近来|最近|本旬|上旬|刚刚|方才|已经|亲自|了[。！；]?\s*$)/.test(fact))continue;
    const matches=known.flatMap(({who,names})=>names.filter(name=>fact.includes(name)).map(name=>({who,name})));
    const targets=[...new Set(matches.filter(m=>!matches.some(other=>other.who!==m.who&&other.name!==m.name&&other.name.includes(m.name))).map(m=>m.who))];
    if(!targets.length&&requested&&/^(?:她|他|那位)/.test(fact))targets.push(requested);
    for(const who of targets)if(who!==speaker)rows.push({who,text:targets.length===1&&!matches.length?fact.replace(/^(?:她|他|那位)/,dispName(who)):fact});
  }
  return rows;
}
function normalizeNpcRumors(entries){
  const rumors=[];
  for(const raw of Array.isArray(entries)?entries:[]){
    const entry=npcRumorEntry(raw);
    if(entry)addNpcRumor(rumors,entry);
  }
  return rumors;
}
function npcRumorArchive(who){
  return UI.isEmperorId(who)?state.emperor:state.npcs?.[canonicalSceneWho(who)];
}
function emperorRecall(e,limit=14){
  const memories=Array.isArray(e.memories)?e.memories.filter(Boolean):[];
  const priority=memories.filter(m=>m.open||m.type==='信物'||m.type==='分歧'||m.type==='和解');
  const selected=new Set();
  for(const m of [...priority.filter(m=>m.open).slice(-6),...memories.slice(-7),...priority.slice().reverse(),...memories.slice().reverse()]){
    if(selected.size>=limit)break;
    selected.add(m);
  }
  return memories.filter(m=>selected.has(m));
}
function sanitizeEmperorMemory(m){ // 共同经历条目归一（xun 缺省由前端补当前旬）
  if(!m||typeof m!=='object')return null;
  const text=String(m.text||'').slice(0,90);if(!text)return null;
  return {xun:String(m.xun||'').slice(0,24),text,type:EMPEROR_MEM_TYPES.includes(m.type)?m.type:'共历',open:!!m.open};
}
function timelineTextKey(text){return String(text||'').normalize('NFKC').replace(/[\p{P}\p{Z}\s]/gu,'')}
function sceneCalendarDate(text){
  const parts=String(text||'').match(/(?:([元一二三四五六七八九十\d]+)年\s*)?([正冬腊一二三四五六七八九十\d]{1,2})月\s*(上旬|下旬|初[一二三四五六七八九十]|[一二三四五六七八九十廿卅]{1,3}|\d{1,2})?/);
  if(!parts)return {};
  const [,year,month,day]=parts;
  const date={month:MONTHS.indexOf(month+'月')>0?MONTHS.indexOf(month+'月'):cnNum(month)};
  if(year)date.year=year==='元'?1:cnNum(year)||year;
  if(day?.endsWith('旬'))date.period=day;
  else if(day){
    const normalized=day.replace(/^初/,'').replace(/^廿/,'二十').replace(/^卅/,'三十');
    const tens=normalized.match(/^([二三])十(.*)$/);
    date.day=tens?cnNum(tens[1])*10+(cnNum(tens[2])||0):cnNum(normalized)||normalized;
    date.period=Number(date.day)<=15?'上旬':'下旬';
  }
  return date;
}
const NPC_ACTIVITY_SOURCES=['宫中公报','亲见','亲述','眼线','传闻'];
function npcActivitySerial(date){
  const match=/(元|[一二三四五六七八九十\d]+)年\s*[·・]?\s*([^月]+月)(上旬|中旬|下旬)/.exec(String(date||''));
  if(!match)return null;
  const [tens,ones]=match[1].split('十');
  const year=match[1]==='元'?1:ones===undefined?cnNum(tens):10*(tens?cnNum(tens):1)+(cnNum(ones)||0);
  const month=MONTHS.indexOf(match[2])>0?MONTHS.indexOf(match[2]):cnNum(match[2].slice(0,-1));
  return year&&month>=1&&month<=12?xunSerial({year,month,xun:match[3]==='中旬'?'下旬':match[3]}):null;
}
function saveNpcActivity(archive,serial,text,source){
  const summary=npcLifeText(text,80),key=timelineTextKey(summary);
  if(!archive||!Number.isInteger(serial)||serial<0||!key||!NPC_ACTIVITY_SOURCES.includes(source))return false;
  const log=archive.activityByXun??(archive.activityByXun={});
  const row=Array.isArray(log[serial])?log[serial]:[];
  const index=row.findIndex(entry=>timelineTextKey(entry.text)===key);
  if(index>=0){
    const old=row[index];
    // 读档时会再从旧版 rumors 补记。已经证实的原话不能因此又挂上“传闻”。
    if(old.proof&&source==='传闻')return false;
    const sources=[...new Set([old.source,...(Array.isArray(old.sources)?old.sources:[]),source])].filter(k=>NPC_ACTIVITY_SOURCES.includes(k)).sort((a,b)=>NPC_ACTIVITY_SOURCES.indexOf(a)-NPC_ACTIVITY_SOURCES.indexOf(b));
    if(sources.length===(old.sources?.length||1))return false;
    row[index]={...old,source:sources[0],sources};
    return true;
  }
  // 同旬同渠道也可能听到几件不同的事。
  log[serial]=[...row,{text:summary,source}];
  return true;
}
function sceneReplyArchive(s,who,recall=null){
  const target=/^(?:皇帝|帝|陛下)$/.test(who)?s?.emperor:s?.npcs?.[who];
  if(!target||target.known===false)return [];
  const layout=layoutResultRows(s).filter(r=>(r.judge||r.target)===who&&(!recall||s.turn===r.turn||recall.mentions([r.goal,r.leverage]))).slice(-2).reverse().map(r=>({source:'亲见',text:r.summary.slice(0,80)}));
  const now=s.time?xunSerial(s.time):Infinity;
  const rows=Object.entries(target.activityByXun||{}).filter(([n,row])=>Number(n)<=now&&Array.isArray(row))
    .sort(([a],[b])=>Number(b)-Number(a)).flatMap(([,row])=>row.slice().reverse());
  // 暗流里的私话只随许可的经手人提示发出，不能随全员的可见近况转给别宫。
  return [...layout,...rows.filter(x=>x&&(!recall||recall.keep(x))&&(!x.storyKey||x.source==='宫中公报')&&NPC_ACTIVITY_SOURCES.includes(x.source)&&x.text).slice(0,6)
    .map(x=>({source:x.source,text:String(x.text).slice(0,80)}))].slice(0,6);
}
function sceneReplyEvidence(s,scene){
  const history=scene?.lines||[];
  const latestPlayer=history.findLastIndex(l=>l.who==='me');
  const lines=history.slice(-16).flatMap((l,index,rows)=>{
      if(!['npc','narr','quote','me'].includes(l.who)||!l.text)return [];
      const raw=String(l.text);
      // 不让同一气泡后半段的「听说……」污染此前已说清的亲见句；引号里的内容整体仍按原来源。
      const parts=/[「『“]/.test(raw)?[raw]:raw.split(/(?<=[。！？；!?;])\s*/u).filter(Boolean);
      let reported=false;
      return parts.map(text=>{
        if(/听说|听闻|据说|传闻|有人说/.test(text))reported=true;
        // 有传闻的后半段宁可保守，不能把转述延续的下一句当亲见。
        return {source:l.rumor||l.who==='quote'||reported?'传闻':l.who==='me'?'主控已说':'本场可见',
          current:history.length-rows.length+index>latestPlayer,asked:l.who==='npc'&&!l.rumor&&/[？?][」』”]*$/.test(text),text};
      });
    }).slice(-24);
  const known=(s?.recentConfirmedFacts||[]).slice(-8).map(text=>({source:'已确认',text}));
  return [...lines,...sceneReplyArchive(s,scene?.who||''),...known];
}
function sceneReplyTerms(a,b){
  const clean=s=>timelineTextKey(s)
    .replace(/([邀送给递教问])(?:我|你|您|主控)/g,'$1');
  const left=clean(a),right=clean(b);
  const short=['海棠','送花','名目','问安','递帖','荐帖','回信','家书','份例','欠账','对账','查账','药方','请安','绣样','账簿','验看','赏赐','递呈','送礼','画卷','点心','宫宴','小菜','食盒','酱菜','菱角','东塘','称病','留步','静养','开春','回雁国','改期','归期','章程'];
  if(short.some(k=>left.includes(k)&&right.includes(k)))return true;
  const generic=/^(?:我想|方才|今日|不如|不必|娘娘|小主|本宫|臣妾|嫔妾|您的|你的|我的|这件事|先听听|我想先|再想一|这一回|这件|就这么|可否|如何|是吗|怎么|再说|无妨|不妨|这里|的意思|等一等)$/;
  return Array.from({length:Math.max(0,right.length-2)},(_,i)=>right.slice(i,i+3))
    .some(k=>!generic.test(k)&&left.includes(k));
}
const SCENE_INVITATION_QUESTION=/(?:愿(?:意)?|可否|要不要|能否|肯不肯|可愿).{0,8}(?:同去|同行|一道走|一同去|陪.{0,4}走)|(?:同去|同行|一同去|一道走)(?:吗|么|可好|如何|[？?])/;
function groundedSceneReply(option,evidence,visibleOnly=false){
  if(!option||typeof option.text!=='string'||!option.text.trim())return false;
  const text=option.text.trim(),norm=timelineTextKey(text);
  const supplied=(Array.isArray(option.evidence)?option.evidence:[option.evidence]).slice(0,3)
    .map(x=>typeof x==='string'?timelineTextKey(trimDialogueFiller(x)):'');
  const indirectSource=x=>['传闻','眼线','主控已说'].includes(x.source);
  const indirectFraming=/听闻|听说|据说|传言|宫中有说法|有人说|曾听|曾说|此前提过|是否属实|可有此事|可是真的/.test(text);
  const direct=evidence.filter(x=>!indirectSource(x));
  // 亲耳听见对方发问，可以回答这个问题；问题里的传闻仍非已证实的事件。
  const usable=indirectFraming?evidence:evidence.filter(row=>!indirectSource(row)||(visibleOnly&&row.current&&row.asked));
  const citations=supplied.filter(q=>q.length>=2&&q.length<=90).map(q=>({q,rows:usable.filter(x=>{
    const line=timelineTextKey(x.text);
    return q.length>=4?line.includes(q):x.current&&line===q;
  })})).filter(({rows})=>rows.length);
  if(!citations.some(c=>c.rows.some(row=>row.current)))return false;
  const quotes=citations.filter(({rows})=>indirectFraming||rows.some(row=>!indirectSource(row))).map(({q})=>q);
  // 澄清对方在问什么时，可以只接言外之意，但仍要引本轮可见的原话。
  const safeParaphrase=/^(?:(?:那|你)?(?:是)?觉得(?:我|本宫|臣妾|嫔妾)在问什么|你(?:以为|当)(?:我|本宫|臣妾|嫔妾)(?:在问什么|问的是哪件事))$/.test(norm);
  const current=citations.flatMap(c=>c.rows).filter(row=>row.current&&row.source==='本场可见');
  if(safeParaphrase&&current.length)return true;
  // 简短允应或推辞，可以直接答明确的邀约；无须把对方的话再说一遍。
  const answersInvitation=/^(?:(?:好|自然|当然)(?:啊|呀)?)?(?:(?:我|臣妾|嫔妾|本宫)?(?:愿意|不便同行|不能同去|陪(?:你|您|娘娘|陛下)去|与你同去|与娘娘同去|随陛下同去)|(?:好|行|可以|罢了))$/.test(norm)
    &&current.some(row=>SCENE_INVITATION_QUESTION.test(row.text));
  const simpleAnswer=/^(?:臣妾|嫔妾|本宫|我)?(?:遵命|领命|这就去办|不敢应承|恕难从命|容我想想)$/.test(norm)&&current.length;
  if(!visibleOnly&&!simpleAnswer&&!answersInvitation&&!citations.some(c=>c.rows.some(row=>row.current)&&sceneReplyTerms(text,c.q)))return false;
  // 复用同一个物件也不能凭空加上授意、归责、已收礼等前提。只认支撑该前提的引文。
  const claims=norm.match(/(?:圈|做|标|画)(?:了|过|下|上)?(?:个|一处)?记号|挪了地方|早已答应|早有约定|(?:已经|已)收下|(?:已经|已)定下|托人送来|昨夜来过|曾当众认错|已经定罪|私下收了|亲口承认|(?:皇后|太后|陛下|皇上|[\p{Script=Han}]{1,3}(?:贵妃|嬷嬷|公公|管事))(?:亲自)?(?:命|派|遣|吩咐|授意)(?:你|她|他|人|宫人)?[\p{Script=Han}]{0,4}/gu)||[];
  if(claims.some(claim=>!quotes.some(q=>q.includes(claim))))return false;
  if(indirectFraming)return true;
  return !evidence.filter(indirectSource).some(x=>Array.from(timelineTextKey(x.text).matchAll(/(?=(.{6}))/g),m=>m[1])
    .some(k=>norm.includes(k)&&!direct.some(y=>timelineTextKey(y.text).includes(k))));
}
// 缺的是模型的引文标注，不是玩家台词：只用明显连得上的本轮可见原话补证。
function inferSceneReplyEvidence(option,evidence,s,who){
  const text=option?.text||'';
  const visible=evidence.filter(r=>r.current&&r.source==='本场可见');
  const known=evidence.filter(r=>r.source==='本场可见'||r.source==='已确认');
  const all=known.map(r=>r.text).join(' ');
  const lead=Object.keys(s?.npcs||{}).find(id=>[id,s.npcs[id]?.name,s.npcs[id]?.realName].includes(who))||who;
  const mentionsUnseen=Object.entries(s?.npcs||{}).some(([id,n])=>id!==lead&&
    [id,n?.name,n?.realName].filter(x=>typeof x==='string'&&x.length>=2)
      .some(x=>text.includes(x)&&!all.includes(x)));
  if(mentionsUnseen)return null;
  for(const row of visible.slice().reverse()){
    const exact=String(row.text||'').trim();
    if(!exact||timelineTextKey(exact).length>90)continue;
    // visibleOnly=false 要求有具体共同话头或明确问答，不准用任意本轮句子替旧事背书。
    const corrected={...option,evidence:[exact]};
    if(groundedSceneReply(corrected,evidence,false))return corrected;
  }
  return null;
}
// 模型分别给动作和台词，组装后的同一段正文用于选项、输入框及玩家气泡。
function sceneOptionText(row){
  const action=text=>{
    const body=text.trim().replace(/^[（(]([\s\S]*)[）)]$/,'$1')
      .replace(/^(?:臣妾|嫔妾|本宫|我)(?=垂目|垂眸|抬眼|抬手|起身|行礼|颔首|点头|退后|退开|躬身)/,'');
    return body?'（'+body+'）':'';
  };
  if(Array.isArray(row?.segments)&&row.segments.length){
    if(!row.segments.every(p=>['act','say'].includes(p?.type)&&typeof p.text==='string'&&p.text.trim()))return '';
    return row.segments.map(p=>p.type==='act'?action(p.text):
      p.text.trim().replace(/^(?:「([\s\S]*)」|“([\s\S]*)”)$/,(_,a,b)=>a??b)).join('');
  }
  const text=typeof row==='string'?row:row?.text||row?.reply||row?.content;
  if(typeof text!=='string')return '';
  // 兼容旧模型以主控动作引出整句引语的写法。正文中的转述保持原样。
  const quoted=text.trim().match(/^((?:臣妾|嫔妾|本宫|我)?(?:垂目|垂眸|抬眼|起身|行礼|颔首|点头)[^「」“”]*?)[：:]\s*(?:「([^「」]*)」|“([^“”]*)”)(?:\s*(说罢[^「」“”]*))?$/);
  return quoted?action(quoted[1])+(quoted[2]??quoted[3])+(quoted[4]?action(quoted[4]):''):text;
}
function scenePayloadReplies(payload){
  const toList=value=>{
    if(typeof value==='string'&&/^\s*[\[{]/.test(value)){try{value=JSON.parse(value)}catch(e){return []}}
    return Array.isArray(value)?value:(value==null?[]:[value]);
  };
  const found=new Map();
  const visit=value=>toList(value).flatMap(row=>{
    if(Array.isArray(row))return visit(row);
    const raw=typeof row==='string'?row:row?.text;
    if(typeof raw==='string'&&/^\s*(?:\[\s*[{"\]]|\{\s*")/.test(raw))return toList(raw);
    return [row];
  });
  const exits=storyExitAliases(typeof state==='undefined'?null:state);
  for(const row of [...visit(payload?.options),...visit(payload?.scene?.options),...visit(payload?.replies),...visit(payload?.scene?.replies)]){
    const text=sceneOptionText(row);
    if(storyExitText(text,exits))continue;
    if(typeof text!=='string'||!text.trim()||text.length>180)continue;
    const key=timelineTextKey(text);if(!key)continue;
    const old=found.get(key);
    const quotes=opt=>(Array.isArray(opt?.evidence)?opt.evidence:[opt?.evidence]).filter(s=>typeof s==='string');
    found.set(key,{...(old||(typeof row==='object'?row:{text})),text:old?.text||text,
      evidence:[...new Set([...quotes(old),...quotes(row)])].slice(0,3)});
  }
  return [...found.values()];
}
function sceneReplyFrame(scene){
  const lines=scene?.lines||[];
  let last;
  for(let i=lines.length-1;i>=0;i--){
    const who=lines[i]?.who;
    if(who==='npc'||who==='me'||who==='quote'){last=lines[i];break}
  }
  return [scene?.round||0,lines.length,last?.who||'',last?.text||''].join('|');
}
// 兼容旧模型给出的接话候选。只筛选数据，不渲染按钮或写回对话。
function filterSceneReplies(options,state,scene,frame){
  const evidence=sceneReplyEvidence(state,scene);
  const kept=new Set(scene?.optionFrame===frame?(scene.lastOptions||[]).map(o=>timelineTextKey(o.text)):[]);
  const spoken=new Set((scene?.lines||[]).filter(l=>l.who==='me').map(l=>timelineTextKey(l.text)));
  const list=[],intents=new Set();
  // 只筛模型返回的本轮接话；无有效项时留输入框和模型补写，不合成玩家台词。
  for(const infer of [false,true])for(const row of options||[]){
    if(list.length===2)break;
    const raw=typeof row==='string'?row:row?.text;
    if(typeof raw!=='string')continue;
    const text=raw.trim().replace(/\s+/g,' ');
    if(!text||Array.from(text).length>SCENE_REPLY_MAX_CHARS)continue;
    let o=typeof row==='string'?{text}:{...row,text};
    const key=timelineTextKey(text);
    const intent=sceneReplyIntent(o,false);
    if(!trimDialogueFiller(text)||!sceneReplyFitsAudience(text,state,scene?.who)||sceneRecipientQuestionIsEmpty(text,evidence)||intent==='stall'||(intent&&intents.has(intent)))continue;
    if(!key||spoken.has(key)||list.some(x=>timelineTextKey(x.text)===key||(o.stance&&x.stance===o.stance&&!intent&&!sceneReplyIntent(x,false))))continue;
    // 真正共用的话头可以补证，但不修改模型原句、不降级为放行传闻。
    if(!kept.has(key)&&!groundedSceneReply(o,evidence,true)){
      if(!infer)continue;
      o=inferSceneReplyEvidence(o,evidence,state,scene?.who);
      if(!o)continue;
    }
    list.push(o);if(intent)intents.add(intent);
  }
  return list;
}
function sceneReplyIntent(option,reading=false){
  const text=typeof option==='string'?option:option?.text||'';
  const t=timelineTextKey(text);
  // 两种说法都把话题转到对方要何时打断或挑错，事情本身仍未动手。
  if(/(?:当场|当面|现在|立刻|即刻)(?:就)?(?:反驳|驳斥|驳|打断|纠正|挑错|拦下)[^。！？!?]{0,10}(?:还是|抑或)[^。！？!?]{0,30}(?:再|才)(?:反驳|驳斥|驳|打断|纠正|挑错|拦下)/.test(text))return 'stall';
  if(reading&&/^(?:臣妾|嫔妾|本宫|我)?(?:洗耳恭听|恭听娘娘吩咐)$/.test(t))return 'stall';
  if(reading&&/(?:是要|可要|是否要|还要)(?:臣妾|嫔妾|本宫|我)(?:现在|先|当场)?(?:拆开|拆封|念|读)(?:吗|么)?[？?]|(?:臣妾|嫔妾|本宫|我)(?:是)?(?:现在|先|该如何|该怎么)(?:念|读)(?:吗|么)?[？?]|(?:念|读)(?:给您|给娘娘|给陛下)?听[， ]*是吗[？?]/.test(text))return 'stall';
  if(reading&&/[（(【][^）)】]*(?:念出|念给|念起来|照.{0,8}念|朗读|读出|读给|读起来|照.{0,8}读)[^）)】]*[）)】]/.test(text))return 'readAloud';
  if(/^(?:略一颔首|先听完|先不作答|暂不作答|先听听|不急着表态|暂不表态|再想想|先不表态|且听对方往下说|听她把话说完|你的话我听到了此刻先不往下议|转身与对方相对而坐你我且把话说开|抬手留住对方既都见着了有什么话不妨直说|这事我得自己斟酌有了主意再与你说|今日便说到这里吧)(?:先听完|暂不表态|先不表态|不急着表态|等对方继续|留心对方的动作)?$/.test(t))return 'stall';
  if(/依你听来.{0,12}问的是哪件事|你(?:是)?觉得.{0,7}在问什么|你以为.{0,7}在问什么/.test(t))return 'clarify';
  if(/(?:说的就是|不过顺口一问|只是问|随口问).{0,12}别多想/.test(t))return 'reassure';
  if(/且坐|请坐|坐下|留步|留她说|请对方坐|坐一坐|留住对方|相对而坐/.test(t))return 'welcome';
  if(/我收下|本宫收下|请人收好|让人收下|我领了|本宫领了/.test(t))return 'receive';
  if(/谁说|从哪儿听|从何处听|从谁那里听|是谁提起/.test(t))return 'source';
  if(/不必外传|不往外说|别往外传|不往外传|不要往外说|先不议论/.test(t))return 'discreet';
  if(/说到这里|改日再叙|送客|示意对方退下|起身告辞|先不往下议/.test(t))return 'close';
  return '';
}
function sceneRecipientQuestionIsEmpty(text,evidence){
  const question=text.replace(/[（(][^）)]*[）)]/g,'').split(/(?<=[。！？!?；;])/)
    .find(s=>/(?:递|交|呈|送|转交)给(?:了)?谁(?:[呢么吗])?[？?]$/.test(s.trim()));
  if(!question)return false;
  const item=/家书|书信|信函|回信|[封]信|信封|封套|便笺|帖子|名帖|请帖|条子|折子|文书|册子|账簿|单子|绣样|礼盒|食盒|香囊|匣子/;
  const objectOf=s=>s.match(item)?.[0]?.replace(/^(?:封信|书信|信函)$/,'信');
  const object=objectOf(question);
  if(!object)return /^(?:娘娘|陛下|嬷嬷|公公)?(?:那|这|它|这个|那个|这一件|那一件|这东西|这物件|方才那件|您方才说的)?(?:原是|是要|要|是|方才|原先)?(?:递|交|呈|送|转交)给(?:了)?谁(?:[呢么吗])?$/.test(timelineTextKey(question));
  if(/另[一壹]|另一|哪(?:一)?[张件份封只本册]|其余/.test(question))return false;
  // 只认最近当场说明的收件人；若后来改口说还未定，旧答复不能挡住追问。
  const latest=evidence.filter(row=>row.source==='本场可见').slice(-6)
    .findLast(({text:line})=>objectOf(line)===object&&/(?:递|送|呈|交|收件|收信)/.test(line))?.text||'';
  return !/[？?]|谁|是否|还是|或是|未|没|不知|若|以为/.test(latest)
    &&/(?:递|送|呈|交)给(?:了)?(?:陛下|太后|皇后|贵妃|[\p{Script=Han}]{1,4}(?:娘娘|嬷嬷|姑姑|掌事|公公|女官|妃|嫔|美人|管事)|我(?:了|手上)|本宫(?:了|手上))/u.test(latest);
}
function sceneReplyAudience(s,who){
  const name=String(who||'');
  const emperor=/^(皇帝|帝|陛下|天子|圣上)$/.test(name)
    ||(typeof UI!=='undefined'&&typeof UI.isEmperorId==='function'&&UI.isEmperorId(name));
  const rank=s?.protagonist?.rank||'';
  const npcRank=s?.npcs?.[name]?.rank||rankTitleOf(name);
  const above=emperor||/太后|皇后/.test(name)||!!(name&&name===occupyingQueen(s))||!!(npcRank&&rank&&rankScoreOf(npcRank)>rankScoreOf(rank));
  return {emperor,above,self:consortSelfUp(rank)};
}
function sceneReplyFitsAudience(option,s,who){
  const {above,emperor}=sceneReplyAudience(s,who);
  const text=String(typeof option==='string'?option:option?.text||'');
  // 只核对生成稿，不改玩家自行输入；引述别人的话不作当面称呼。
  const speech=text.replace(/[（(][^）)]*[）)]|「[^」]*」|『[^』]*』/g,'').trim();
  const npcRank=String(s?.npcs?.[who]?.rank||who||'');
  const npcTitle=courtLabel(rankTitleOf(npcRank),who,s);
  if(npcTitle){
    const asAddress=/(?:^|[。！？；，、：,.!?;:]\s*)小主(?=$|[。！？；，、：,.!?;:]|您|请|若|可|有|先|稍|且|慢|保重|见谅|莫|别)|(?:耽搁|耽误|打搅|打扰|叨扰|见过|拜见|请安|谢过|有劳|劳烦|多谢|冒犯|回禀|恭送)小主/;
    if(speech.includes(npcTitle+'小主')||asAddress.test(speech))return false;
    if(!addressIsHighRank(npcRank)&&speech.includes(npcTitle+'娘娘'))return false;
  }
  if(!above)return true;
  // 把上位人遣退、免礼或命她就座的台词不得出现。
  if(/免礼|不必(?:多礼|拘礼|行礼)|平身|赐座|(?:且坐|你坐|坐吧|坐下|你先退下|你先回去|你退下|退下吧)|(?:^|[。！？；，])(?:本宫|朕|哀家)/.test(speech))return false;
  if(emperor&&/(?:^|[。！？；，])(?:娘娘|小主|公公|嬷嬷)[，。！？]|(?:^|[。！？；，])你(?:先|且|可|去)/.test(speech))return false;
  return true;
}
function recordNpcActivity(id,text,source,serial=xunSerial(state.time)){
  const archive=npcRumorArchive(id);
  migrateNpcActivity(archive);
  return saveNpcActivity(archive,serial,text,source);
}
function migrateNpcActivity(archive){
  if(!archive)return;
  if(!archive.activityByXun||typeof archive.activityByXun!=='object'||Array.isArray(archive.activityByXun))archive.activityByXun={};
  if(!archive.activityV1){
    // 旧亲见混入了台词与生平，只有消息摘要可迁入。
    for(const row of archive.profile?.biography||[]){
      if(row?.src==='眼线'||row?.src==='宫中公报')saveNpcActivity(archive,npcActivitySerial(row.time),row.text,row.src);
    }
    archive.activityV1=true;
  }
  for(const row of archive.rumors||[])saveNpcActivity(archive,npcActivitySerial(row.xun),row.text,'传闻');
}
function npcActivityTimeline(id,full=false){
  const archive=npcRumorArchive(id);
  const now=xunSerial(state.time),turn=Math.max(0,Math.floor(Number(state.turn)||0));
  const length=Math.min(full?turn+1:12,turn+1,now+1);
  return Array.from({length},(_,offset)=>{
    const serial=paceSerialAtTurn(state,turn-offset);
    const entries=archive?.activityByXun?.[serial];
    return {serial,time:serialTimeText(serial),entries:Array.isArray(entries)?entries:[]};
  });
}
function npcSpyTerms(id){
  const n=state.npcs?.[id];
  const dowager=/太后/.test(n?.rank||id);
  if(!n||UI.isEmperorId(id)||n.known===false||(!dowager&&!rankTitleOf(n.rank))||!mlFanActiveOf(state,id,n))return null;
  const rank=dowager?RANK_ORDER.length+1:rankScoreOf(n.rank);
  return {cost:3+rank,chance:85-2*rank,maintenance:2+Math.floor(rank/3)};
}
function dueNpcSpyIds(){
  const turn=state.turn||0;
  return Object.keys(state.npcs||{}).filter(id=>{
    const spy=state.npcs[id].spy;
    return spy?.active&&spy.since<turn&&spy.lastReport!==turn&&npcSpyTerms(id);
  });
}
function npcSpyRiskGrowth(spy){return spy?.poisonAssisted===true?10:5}
function npcSpyStatus(s,spy){
  const turn=s?.turn||0;
  if(!spy?.active)return '';
  if(spy.lastReport===turn)return '本旬已回报'+(spy.lastIntel===turn?' · 带回情报':'');
  if(!(spy.since<turn))return '下旬开始回报';
  return spy.lastChecked===turn||s.npcLife?.resolved===turn?'本旬暂无新见闻':'待本旬回报';
}
function npcSpyPrompt(){
  const names=dueNpcSpyIds().filter(id=>!state.npcs[id].lifeArc?.rev);
  if(!names.length)return '';
  const rows=names.map(id=>{
    const n=state.npcs[id];
    return {npc:id,background:String(n.arc||'').slice(0,100),last:n.spy.lastText||''};
  });
  return '\n【眼线回报】在 statePatch.npcSpyReports 写至多每人一条 [{npc,text}]，限名单中人物。宫人只报本旬有新变化并且能亲见的行动、结果或往来，正文不提眼线。不得抄后台心思、秘密或未发生的计划，不重复 last。没有新见闻可省略该人，不为报信另开剧情。这只是见闻，不替玩家编疑点、证人或把柄。\n'+JSON.stringify(rows);
}
function sameEmperorMemory(a,b){
  if(a.xun!==b.xun)return false;
  const left=timelineTextKey(a.text),right=timelineTextKey(b.text);
  if(left===right)return a.type===b.type||a.type==='共历'||b.type==='共历';
  // 同旬的共历须同时对上开头和后续细节。约定、信物等只按原文匹配。
  if(!a.xun||a.type!=='共历'||b.type!=='共历'||Math.min(left.length,right.length)<18||left.slice(0,5)!==right.slice(0,5))return false;
  const pairs=text=>new Set(Array.from({length:text.length-1},(_,i)=>text.slice(i,i+2)));
  const l=pairs(left.slice(5)),r=pairs(right.slice(5));
  const shared=[...l].filter(pair=>r.has(pair)).length;
  return shared>=8&&2*shared/(l.size+r.size)>=0.43;
}
function addEmperorMemory(entries,m,updateOpen=false){
  const exact=entry=>timelineTextKey(entry.text)===timelineTextKey(m.text);
  const existing=entries.find(entry=>sameEmperorMemory(entry,m))
    ||(updateOpen&&['约定','误会','分歧'].includes(m.type)&&!m.open?entries.find(entry=>entry.type===m.type&&entry.open&&exact(entry)):null);
  if(!existing){entries.push(m);return}
  const sameText=exact(existing);
  if(existing.type==='共历')existing.type=m.type;
  if(m.text.length>existing.text.length)existing.text=m.text;
  existing.open=updateOpen&&sameText&&existing.type===m.type?m.open:(existing.open||m.open);
}
function dedupeEmperorMemories(memories){
  const result=[];
  for(const raw of Array.isArray(memories)?memories:[]){
    const m=sanitizeEmperorMemory(raw);
    if(m)addEmperorMemory(result,m);
  }
  return result;
}
function addBiographyEntry(entries,entry){
  const key=timelineTextKey(entry.text);
  if(!key||!entries.some(old=>old&&old.time===entry.time&&old.src===entry.src&&!!old.doubt===!!entry.doubt&&timelineTextKey(old.text)===key))entries.push(entry);
}
function trimEmperorMemories(e){
  if(e.memories.length<=30)return;
  const newest=e.memories.slice().reverse();
  const keep=new Set([...newest.filter(m=>m.open),...newest]);
  const recent=new Set([...keep].slice(0,30));
  e.memories=e.memories.filter(m=>recent.has(m));
}
function applyEmperorPatch(field,v){ // 回写 emperor.*：contact 由前端记旬（模型不知道旬号），自动入共同经历并销缺席
  const e=state.emperor=state.emperor||{intimacy:0,lastContact:xunSerial(state.time),absence:null,hisState:'',memories:[]};
  const majors=[];
  if(field==='intimacy'&&typeof v==='number'){e.intimacy=Math.max(0,Math.min(100,Math.round(paceValue(e.intimacy,v))));majors.push('知心变化')}
  else if(field==='contact'&&typeof v==='string'&&v.trim()){e.lastContact=xunSerial(state.time);if(e.absence)e.absence=null;
    const m=sanitizeEmperorMemory({xun:fmtTime(),text:v,type:'共历'});
    if(m){e.memories=Array.isArray(e.memories)?e.memories:[];addEmperorMemory(e.memories,m);trimEmperorMemories(e)}
    majors.push('帝相处');
    try{rankBreakRoll('御前那日他心情极好')}catch(err){console.warn('[晋位] 破格掷骰失败',err)}} // 相处得好也可能开一道破格口子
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
function migrateEmperor(s){ // 旧档补恩宠账：知心按宠爱保守初值，上次接触自本旬起算（不追溯历史）；已有 emperor 块只补旗标，不动数据
  if(s.emperorV1)return;
  if(!s.emperor||typeof s.emperor!=='object'){
    const favor=Number((s.relationships&&s.relationships['皇帝']||{}).value)||0;
    s.emperor={intimacy:favor>=70?50:favor>=50?35:favor>=30?20:8,lastContact:xunSerial(s.time),absence:null,hisState:'',memories:[]};
  }
  s.emperorV1=true;
}
function adjudicateEmperor(now,ctx){ // 恩宠账：相处节奏硬约束＋注意力经济软约束；与剧情账并行，剧情额度紧张时降格"并账"
  const e=state.emperor;if(!e||courtInExile())return{lines:[],due:false};
  const openVows=(e.memories||[]).filter(m=>m.type==='约定'&&m.open&&m.xun&&m.xun!==fmtTime()); // 许在往旬、至今未了的约定（如"定戌时来"）：不许无声放过
  const favor=mlFavor(state);
  if(favor<40&&!openVows.length)return{lines:[],due:false}; // 恩宠未至：相处随缘，不查岗（但未了约定仍要交代）
  const win=emperorVisitInterval(state,favor);
  const gap=now-(typeof e.lastContact==='number'?e.lastContact:now);
  const stage=emperorStage(e.intimacy);
  const busy=ctx&&(ctx.due.length||ctx.overdue.length||ctx.stale.length||ctx.pendStale.length||ctx.mainPub||ctx.skipDice||ctx.playerAct);
  const lines=[`【恩宠账】宠爱 ${favor}（每 ${win} 旬须至少一次有内容相处，现距上次 ${Math.max(0,gap)} 旬）；知心阶段「${stage}」${e.hisState?`；他近来：${e.hisState}`:''}。世界后台给帝安排一处注意力落点（这旬他看了谁、宿在何处、为何事烦），主控可感知的部分写入 haremNews；本旬与主控有相处则不必单写。`];
  let due=false;
  if(openVows.length){
    due=!busy;
    lines.push(`${due?'【恩宠账·未了约定】':'【恩宠账·未了约定·并账】'}${openVows.map(m=>`「${m.text}」`).join('；')}——许自往旬，至今未兑现：本旬必须给出交代。①依约兑现：补演这场相处（他来了/改期再约），写 statePatch["emperor.contact"] 并把该条约定 open 改 false；②他失约：演绎主控空等与被失约的分寸，给出世界内原因（前朝急务、他人阻挠、他改了主意），可另立"分歧/误会"条目，原约定作废或重订，同样回写；③实为远期之约：改写该条文本写明新的兑现时点。不得无声略过。`);
  }
  if(favor<40)return{lines,due}; // 恩宠未至：只催未了约定，不查相处节奏
  if(e.absence&&e.absence.reason){
    lines.push(`【恩宠账·搁置】不召见原因「${e.absence.reason}」已挂 ${Math.max(0,now-(typeof e.absence.since==='number'?e.absence.since:now))} 旬：本旬须推进——让主控可感知地接近缘由、化解误会，或任其发酵成剧情线；原因消除当旬恢复相处并写 statePatch["emperor.contact"]，不得无声揭过。`);
  }else if(gap>=win){
    due=!busy;
    lines.push(`${due?'【恩宠账·到期】':'【恩宠账·并账】'}已 ${gap} 旬未见有内容相处（上限 ${win} 旬）。${due?'本旬必须安排一场有内容的帝相处戏（召见、夜访、共膳、游园、书信往还皆可，须有具体内容，不得走赏赐过场），scene 或 narrative 呈现':'本旬剧情额度另有安排：有自然时机才演真正相处；若只写挂念或传话，不能当已见面，不写相处注记，等有空再主动相见'}，${due?'确有相处才经 statePatch["emperor.contact"] 记一句注记。':''}若确不宜相见，给出主控可感知的世界内原因，写 statePatch["emperor.absence"]={reason,note}，并使之成为日后可追查消除的线头。`);
  }
  return{lines,due};
}
/* ============================================================ 承宠与子嗣（前端裁决）
   侍寝、夜账、孕事、生产都由前端结算：模型只写戏，不得改写招幸对象、日期、孕事与皇嗣性别。
   每旬一次「帝召谁」：主控可在【宫务·行事】里争取／静候／避宠，旬末结账，点「结束本旬」后弹出夜账。 */
const CHAMBER_RANKS=/皇后|皇贵妃|贵妃|贤妃|良妃|淑妃|德妃|妃|贵嫔|嫔|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|贵人|美人|才人|宝林|常在|答应|选侍|更衣|采女|官女子/;
const CHAMBER_BLOCK=/皇嗣|皇子|皇女|公主|太后|太妃|太嫔|宫女|太监|太医|侍卫|掌事|姑姑|女官|女史|乳母/;
function isConsortNpc(id,n){
  if(!n||!n.rank)return false;
  const s=String(id||'')+' '+String(n.rank||'');
  if(CHAMBER_BLOCK.test(s))return false;
  return CHAMBER_RANKS.test(String(n.rank||''));
}
function favorOf(who){
  const r=(state.relationships||{})[who];
  const v=r&&typeof r==='object'?r.value:r;
  const n=Number(v);
  return Number.isFinite(n)?n:0;
}
function nightCharmActive(){ // 子嗣缘符：佩戴中才有效（长期之物 equipped!==false）
  return (state.inventory||[]).some(it=>it&&it.name==='子嗣缘符'&&it.durable&&it.equipped!==false&&(Number(it.count)||0)>0);
}
function chamberFavorKey(){return Object.keys(state.relationships||{}).find(k=>UI.isEmperorId(k))||'皇帝'}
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
function emperorVisitInterval(s,favor=mlFavor(s)){
  return favor>=60?2:favor>=40&&(mlRankNow(s)>=rankScoreOf('妃')||mlIntimacy(s)>=35)?3:4;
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
function nightSummonAllowed(){
  if(courtDetained(state)||state.pregnancy)return false;
  if((Number(state.postpartumUntil)||0)>(state.turn||0))return false;
  const ti=Number((state.protagonist&&state.protagonist.attributes||{})['体质'])||0;
  return ti>=30;
}
function pickNightPartner(intent){
  const entries=[];
  if(nightSummonAllowed()&&(!intent||intent.mode!=='avoid')){
    const w=nightMeWeight(intent);if(w>0)entries.push({kind:'me',w});
  }
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];
    if(!npcLifeEligible(id,n)||npcLifeRestricted(n)||courtInPeril(id)||n.lifeArc?.pregnancy?.confirmed||(n.lifeArc?.postpartumUntil||0)>(state.turn||0))continue;
    if(state.protagonist&&id===state.protagonist.name)continue;
    entries.push({kind:'npc',id,w:nightNpcWeight(id,n)});
  }
  const alone=nightAloneWeight();
  entries.push({kind:'alone',w:alone});
  const total=entries.reduce((a,x)=>a+x.w,0);
  let r=Math.random()*total;
  for(const x of entries){r-=x.w;if(r<=0)return x}
  return entries[entries.length-1];
}
function chamberRecord(rec){
  const b=state.bedchamber=state.bedchamber||{log:[],last:null,seq:0};
  b.seq=(Number(b.seq)||0)+1;rec.seq=b.seq;
  b.last=rec;b.log=Array.isArray(b.log)?b.log:[];
  b.log.push(rec);if(b.log.length>30)b.log=b.log.slice(-30);
  return rec;
}
function nightRecordText(rec){
  if(!rec)return '尚无记档';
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
  return pool[Math.floor(Math.random()*pool.length)];
}
function conceptionChance(){
  const p=state.protagonist||{},at=p.attributes||{};
  let c=0.10+(Number(at['体质'])||50)/2*0.0035; // 孕率＝体质一半
  if(nightCharmActive())c+=0.14;
  if((Number(p.age)||18)<=20)c+=0.04;
  const ti=Number(at['体质'])||50;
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
function hospitalPhysicians(){
  return Object.keys(state.npcs||{}).filter(id=>npcKind(id,state.npcs[id])==='医'&&
    !/死|薨|殁|逐出|告老|离宫|病休|停职/.test(state.npcs[id]?.status||''));
}
function hospitalState(s=state){
  if(!s.hospital||typeof s.hospital!=='object'||Array.isArray(s.hospital)){
    s.hospital={records:[]};
    if(Number(s.postpartumUntil)>Number(s.turn||0)){
      s.hospital.review={title:'产后复诊',due:s.postpartumUntil-1};
    }
  }
  return s.hospital;
}
function hospitalRecord(title,text,doctor){
  const h=hospitalState();
  h.records.unshift({title,text,doctor,time:fmtTime()});
}
function hospitalCare(){
  const p=state.protagonist;
  const qi=Number(p.attributes['体质'])||0;
  const cap=Math.min(100,Number(p.constitutionBase)||qi);
  const gain=Math.max(0,Math.min(HOSPITAL_TREATMENT.gain,cap-qi));
  const advice=state.pregnancy?.confirmed?'忌骑射、习舞和远行，静养为宜。':
    Number(state.postpartumUntil)>(state.turn||0)?'产后静养，调养期满前不宜承宠。':
    qi<20?'气血太虚，本旬不宜骑射。':gain?'气血未复，可以领药调养。':'气血已足，无须进补。';
  return {qi,cap,gain,advice};
}
function hospitalReview(title){
  hospitalState().review={title,due:state.postpartumUntil-1};
  state.pending=(state.pending||[]).filter(x=>pendText(x)!==HOSPITAL_PREG_PENDING);
}
function hospitalCaseOptions(){
  const sk=state.protagonist.skills||{};
  const trained=Number(sk[skillKeyIn(sk,'医术')])>=20;
  const physician=hospitalPhysicians().find(id=>(relValueOf(id)||0)>=BOND_GATE.trustedPhysician);
  return {
    archive:{...HOSPITAL_CASE.routes.archive,wait:trained?0:1},
    witness:{...HOSPITAL_CASE.routes.witness,wait:physician?0:1,physician}
  };
}
function startPregnancy(){ // 有孕之初先不落孕月：须等下一旬太医请脉报喜（confirmPregnancy）
  const doctor=hospitalPhysicians()[0]||'当值太医';
  const turn=Number(state.turn)||0;
  state.pregnancy={startTurn:turn,confirmTurn:turn+1,dueTurn:turn+20,month:0,health:'未验',doctor,confirmed:false,envy:[]};
  state.postpartumUntil=0;
}
function pregnancyEnvy(){ // 报喜之后谁生嫉：看派系态度、性情与交情，不是六宫一律黑脸
  const me=state.protagonist||{};
  const out=[];
  const attitudeOf=id=>{const f=(state.factions||[]).find(x=>x&&!x.defunct&&(x.leader===id||(x.members||[]).includes(id)));return f?String(f.attitude||''):''};
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];
    if(!npcLifeEligible(id,n))continue;
    if(me.name&&id===me.name)continue;
    const rel=state.relationships[id];
    const v=(rel&&typeof rel==='object'&&typeof rel.value==='number')?rel.value:50;
    let sc=0;
    const att=attitudeOf(id),tr=normalizePersona((n.profile&&n.profile.traits)||[]).join(' ');
    if(/敌对/.test(att))sc+=3;else if(/压制/.test(att))sc+=2;else if(/盟友|拉拢/.test(att))sc-=2.4;
    if(/骄矜|好胜|多疑|执拗|孤傲|清傲/.test(tr))sc+=1.6;
    if(/温厚|淡泊|柔婉|大气|怯懦/.test(tr))sc-=1.4;
    if(v<=20)sc+=1.6;else if(v>=70)sc-=1.6;
    if((state.heirs||[]).some(h=>h&&(h.mother===id||h.raisedBy===id)))sc-=0.6; // 自己已有子女：没那么急
    sc+=Math.random()*1.2;
    if(sc>=2){
      const drop=3+Math.floor(Math.random()*4);
      if(rel&&typeof rel==='object'&&typeof rel.value==='number'){
        rel.value=Math.max(-100,Math.round(v-drop));
        layoutIncidentalLoss(state,id,v,rel.value);
      }
      out.push({who:id,drop});
    }
  }
  return out.slice(0,4);
}
function confirmPregnancy(){ // 太医把脉报喜：落孕月与胎象、记档，六宫自此各有心思
  const p=state.pregnancy;
  if(!p||p.confirmed)return null;
  const ti=Number((state.protagonist&&state.protagonist.attributes||{})['体质'])||50;
  p.confirmed=true;p.month=1;p.health=(p.health==='不稳')?'不稳':(ti<45?'偏弱':'平稳');
  p.confirmTurn=Number.isFinite(Number(p.confirmTurn))?Number(p.confirmTurn):(Number(state.turn)||0);
  const envy=pregnancyEnvy();
  p.envy=envy.map(x=>x.who);
  chronicleAdd(`太医请脉，诊出喜脉：孕一月，胎象${p.health}${p.doctor?`（${p.doctor}请脉）`:''}。`);
  addPending(HOSPITAL_PREG_PENDING);
  hospitalRecord('喜脉',`孕一月，胎象${p.health}。忌骑射、习舞和远行。`,p.doctor||'当值太医');
  if(Array.isArray(state.factions))for(const f of state.factions)recalcFactionAttitude(f); // 有孕是六宫大事：态度按新局势校正
  return {month:1,health:p.health,doctor:p.doctor||'',envy};
}
function losePregnancy(report){
  const p=state.pregnancy;if(!p)return;
  const at=state.protagonist.attributes||(state.protagonist.attributes={});
  at['体质']=clamp01_100((Number(at['体质'])||50)-3);
  const month=Math.min(10,Number(p.month)||1);
  state.pregnancy=null;
  state.postpartumUntil=(state.turn||0)+3;
  hospitalReview('小月复诊');
  const text=`${fmtTime()}，孕${month}月小产，太医令静养。`;
  state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];
  state.chronicle.push({time:fmtTime(),text});
  (state.pending=state.pending||[]).push({t:'小月调养，查清缘由',touch:state.turn});
  report.loss={month,text};
}
function advancePregnancy(report){
  const p=state.pregnancy;if(!p)return;
  const turn=Number(state.turn)||0;
  if(!p.confirmed){ // 未验：只报“身子有些不对”，孕月与胎象等太医请脉
    p.month=0;if(p.health!=='不稳')p.health='未验';
    if(turn>=Number(p.confirmTurn||turn)+1)confirmPregnancy(); // 旬首漏弹时兜底（读旧档、异常中断）
    else return;
  }
  const month=Math.min(10,Math.max(1,Math.floor(paceElapsedSince(state,Number(p.confirmTurn??p.startTurn??turn))/2)+1));
  p.month=month;
  if(pregnancyTimeLeft(state,p)===0){birthChild(report);return}
  const ti=Number((state.protagonist.attributes||{})['体质'])||50;
  let risk=0;
  if(ti<30)risk=0.18;else if(ti<40)risk=0.06;else if(ti<50)risk=0.02;
  if(p.health==='不稳')risk+=0.06; // 被人动过手脚、胎象转不稳：再跌一档就容易保不住
  if(Math.random()<risk){losePregnancy(report);return}
  const base=ti<45?'偏弱':month>=7?'沉重':'平稳';
  p.health=(turn<Number(p.hurtUntil||0))?'不稳':base; // 被人动过手脚的胎象要养两旬才稳
  report.pregnancy={month,health:p.health};
}
// 皇嗣与主控都按姓名结构比较。老档没有字段时，优先认国姓及复姓。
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
function heirNameConflict(h,s=state){
  if(!h?.name||h.previousName)return false;
  const royal=heirSurname(s),{given,surname}=heirNameParts(h,royal);
  if(!given||!surname)return false;
  return given===heirNameParts(s.protagonist).given||
    s.heirs.some(c=>c&&c!==h&&heirNameParts(c,royal).given===given);
}
function renameHeirOnce(h){
  if(!heirCanLearn(h)||!heirNameConflict(h))return false;
  const old=h.name,{surname}=heirNameParts(h,heirSurname());
  const next=newHeirName(surname,false);
  if(!confirm('「'+old+'」与家人同名。将孩子改名为「'+next+'」？只能更名一次，旧事仍保留原名。'))return false;
  // 旧绘卷用 id || name 指认皇嗣。保留旧键，过往原文不作全局替换。
  if(!h.id)h.id=old;
  h.previousName=old;
  h.name=next;
  h.given=next.slice(surname.length);
  h.surname=surname;
  const shared=state.heirs.some(c=>c!==h&&c?.name===old);
  if(!shared){
    for(const key of HEIR_NAME_MAPS){
      const map=state[key];
      if(map&&Object.hasOwn(map,old)){map[next]=map[old];delete map[old]}
    }
    const npc=state.npcs?.[next];
    if(npc){npc.name=next;if(npc.realName===old)npc.realName=next}
    for(const item of state.npcLife?.news||[])if(item.who===old)item.who=next;
  }
  for(const row of state.pending||[])if(row.id==='heir-rites:'+h.id)row.t=heirRiteTitle(h);
  (state.world??={}).heirs=heirSummary(state);
  const note=old+'更名为'+next+'。';
  chronicleAdd(note);
  return true;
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
function heirMaySay(s,who,text){
  const age=heirDialogueAge(s,who);
  if(age==null||age>=6)return true;
  if(age<2)return false; // 襁褓与学步前的孩子只保留动作，不从模型补台词。
  return !/尚服局|内务府|份例|俸禄|呈奏|上奏|立储|派系|查账|对账|办差|章程|调配物资|(?:为|替)母妃.{0,10}(?:讨|追|申辩)/u.test(String(text||''));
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
  s=s||state;const list=Array.isArray(s.heirs)?s.heirs:[];
  return list.length?list.map(h=>`${h.gender}${h.name}（${h.age}岁，生母${h.mother}）`).join('；'):'暂无皇嗣';
}
/* 子女教养：只对主控所生或实际抚养的皇嗣开放；按年龄开项，按主控才艺与师傅定进益，前端结算 */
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
function heirMine(s){ // 主控能教养的：亲生或抚养
  const st=s||state,name=st&&st.protagonist&&st.protagonist.name;
  if(!name||!Array.isArray(st.heirs))return [];
  return st.heirs.filter(h=>h&&h.name&&(h.mother===name||h.raisedBy===name));
}
// 皇嗣长成。只认实际完成的来往，旧档不从年龄、依赖或师傅任期推算次数。
function heirCanLearn(h){
  return !!h&&heirMine(state).includes(h)&&!h.dead&&h.alive!==false&&!npcStoryExit(state,h.name);
}
function heirTeacherAge(t){
  return HEIR_ACTIONS.find(a=>a.k===t?.subject)?.min??Infinity;
}
function heirContacts(h){
  if(courtDetained())return [];
  const roster=new Set(palaceConsortIds(state));
  return consortVisitIds().filter(id=>{
    const n=state.npcs[id];
    return roster.has(id)&&n?.known&&![state.protagonist.name,h.mother,h.raisedBy].includes(id)&&
      !/皇后|中宫|出宫|离宫|禁足|病重|卧床/.test([n.rank,n.status,n.health].join(''))&&
      !npcStoryExit(state,id,n);
  });
}
function heirVisitor(h){
  const g=h.growth;
  return g?.visitor&&heirContacts(h).includes(g.visitor)&&
    (!g.realName||g.realName===state.npcs[g.visitor].realName)?g.visitor:'';
}
function heirRecord(h,text){
  const g=h.growth??={};
  (g.notes??=[]).push({turn:state.turn,text});
  g.notes=g.notes.slice(-8);
}
function heirLesson(h,kind){
  const g=h.growth??={};
  if(kind==='bond')g.parentVisits=(g.parentVisits||0)+1;
  else if(h.teacher?.subject===kind){
    g.lessons=(g.lessons||0)+1;
    heirRecord(h,h.teacher.name+'授课 · '+h.teacher.label);
  }
}
// 本地小戏与来往摘要共用本次探望的事实，不向通用剧情提交回合。
function heirVisitScene(h,v,age){
  const play=(note,opening,reply,answer)=>({note,lines:[
    {who:v.who,text:opening},{who:h.name,...reply},{who:v.who,text:answer}
  ]});
  if(age<3)return v.count%2
    ?play('窗前树影晃动，孩子伸手去抓。','瞧，谁的小手爬到帐子上了？',
      {act:'伸手去够帐上的树影，指头一合，又松开了'},'差一点儿。咱们等风来，再捉一回。')
    :play('孩子攥住来客的衣袖，听她轻轻哼歌。','我轻轻地唱，你听听。',
      {act:'攥住她的袖角，听得眼睛都眯了起来'},'好，我再唱一遍。');
  if(v.drawings===1)return play('两人照着落叶描画，孩子挑了一片金黄的叶子。','一片金黄，一片青。想描哪片？',
    {act:'挑出金黄的那片',text:'我要这片！'},'好。你按住叶柄，我沿着边儿走一笔。');
  if(v.drawings===2)return play('孩子捧来新拾的叶子，请她再教一回。','今儿怎么把纸笔都摆好了？',
    {act:'捧出一片新拾的叶子',text:'再教我描一回，好吗？'},'这回你来下笔，我替你按住它。');
  if(age>=6&&h.traits?.includes('倔强'))return play('孩子坚持自己描完了叶尖。','叶尖这儿弯得急，要我帮忙吗？',
    {text:'让我自己来。描歪了，我就再试一次。'},'好，我只替你压着纸角。瞧，这一笔就稳了。');
  return v.drawings%2
    ?play('孩子把叶子翻过来，学着描叶脉。','翻过来摸摸，像不像一条条小路？',
      {text:'这条通到哪儿呀？'},'咱们拿笔顺着它走，走到叶尖看看。')
    :play('两人把虫蛀的小洞也画进了叶子里。','这片叶子缺了个小圆口，换一片吗？',
      {text:'不换！这是小虫子的窗。'},'那就把小窗也画上，给它留着。');
}
function heirLeafReady(h){
  return !h.growth?.leaf&&heirAgeOf(h,state.turn)>=6&&h.teacher?.kind==='scholar'&&
    h.growth?.lessons>0&&heirVisitor(h)&&h.growth.visits?.some(v=>v.who===h.growth.visitor&&
      v.realName===h.growth.realName&&v.drawings>=2);
}
function decideHeirLeaf(h,allow){
  const g=h.growth,who=g.visitor;
  const traits=(h.traits||[]).join(' ');
  let role='teacher',reply='孩子把树叶夹回书里。「好。先生，下回教我写这个‘槐’字吧。」';
  if(allow){
    role='visitor';
    reply='孩子赶紧摊开纸。「我留了半页，正好画叶背的细纹！」';
  }else if(/倔强|好动/.test(traits)){
    role='alone';
    reply='「那我自己做。」孩子收起画纸，却把两片叶子仔细压进了书里。';
  }else if(g.parentVisits&&/早慧|懂事|嘴甜|爱缠人/.test(traits)){
    role='parent';
    reply='「我不出去。等我写完字，你陪我把叶子贴上去，好不好？」';
  }
  const companion={visitor:who,teacher:h.teacher.name,parent:state.protagonist.name,alone:''}[role];
  const plan={visitor:who+'陪绘叶脉',teacher:'老翰林教写树名',parent:'等你陪贴落叶',alone:'独自压叶'}[role];
  const summary=allow?'你准许'+who+'陪做叶谱。':'你没有准'+who+'陪做叶谱。孩子的打算是'+plan+'。';
  g.leaf={turn:state.turn,by:state.protagonist.name,allow,who,realName:g.realName,teacher:h.teacher.name,role,companion,plan,summary,reply};
  chronicleAdd(h.name+' · '+summary);
  return reply+'\n'+summary;
}
function heirLeafGain(l){return {alone:1,teacher:3,parent:2,visitor:2}[l.role]}
function heirLeafAvailable(h){
  const l=h.growth?.leaf;
  if(!l||l.done||state.turn<=l.turn||heirAgeOf(h,state.turn)<6)return false;
  if(l.role==='teacher')return h.teacher?.kind==='scholar';
  if(l.role==='visitor')return heirVisitor(h)===l.who&&h.growth.realName===l.realName;
  return l.role==='alone'||(l.role==='parent'&&state.protagonist.name===l.companion);
}
function heirGain(h,kind){
  const at=(state.protagonist&&state.protagonist.attributes)||{};
  const tr=(Array.isArray(h.traits)?h.traits:[]).join(' ');
  let g=1+(Math.random()<0.4?1:0);
  if(kind==='study'&&(Number(at['才华'])||50)>=70)g++;
  if(kind==='rites'&&(Number(at['才华'])||50)>=70)g++;
  if(kind==='body'&&(Number(at['体质'])||50)>=70)g++;
  if(kind==='study'&&/早慧|爱读书/.test(tr))g++;
  if(kind==='rites'&&/懂事|嘴甜/.test(tr))g++;
  if(kind==='body'&&/好动/.test(tr))g++;
  if(kind==='body'&&/体弱/.test(tr))g=Math.max(1,g-1);
  if(h.teacher&&h.teacher.subject===kind)g++;
  if(Number(h.age)<3&&kind!=='bond')g=Math.min(g,1); // 太小的孩子只认习惯与陪伴
  return Math.max(1,Math.min(4,g));
}
const HEIR_RITE_CLOSE_FALLBACK='本次没有得到明确结果，差事未成，就此结案。';
const heirRiteTitle=h=>`皇嗣${h.name}洗三与满月礼`;
function isHeirRiteRow(item){return String(item?.id||'').startsWith('heir-rites:')}
function heirRiteTitleMatches(s,text){
  return /洗三|满月/.test(text)&&(s?.heirs||[]).some(h=>h?.rites&&heirRiteTitle(h)===text);
}
function syncHeirRitesRow(s,h){
  const a=h.rites,id='heir-rites:'+h.id;
  s.pending=s.pending||[];
  const row=s.pending.find(x=>x.id===id);
  if(a.cancelled||(a.washDone&&a.monthDone)){if(row)s.pending=s.pending.filter(x=>x!==row);return;}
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
  // 两旬制：出生后的首个游戏节点记洗三，隔一个月（两旬）记满月。
  const now=Number(s.turn)||0;
  const washDue=existing.wash&&!existing.washDone?Math.max(h.birthTurn+1,now+1):h.birthTurn+1;
  const monthDue=existing.month&&!existing.monthDone?Math.max(h.birthTurn+2,(existing.washDone?now: Math.max(now,washDue))+1):h.birthTurn+2;
  h.rites={washDue,monthDue,washDone:!!existing.washDone,monthDone:!!existing.monthDone};
  syncHeirRitesRow(s,h);
}
function healHeirRites(s){
  if(!Array.isArray(s.heirs)||!Array.isArray(s.pending))return;
  const now=Number(s.turn)||0;
  for(const h of s.heirs){
    if(!h?.name||!h.id||h.legacy||!Number.isInteger(h.birthTurn)||h.birthTurn<0||h.birthTurn>now)continue;
    const title=heirRiteTitle(h);
    if(s.heirs.filter(x=>x?.name===h.name).length!==1)continue;
    const legacy=s.pending.filter(x=>!isHeirRiteRow(x)&&pendText(x)===title);
    const logs=(s.chronicle||[]).map(x=>String(x?.text||x||'')).filter(t=>t.startsWith('「'+title+'」'));
    if(h.rites||legacy.length||(now-h.birthTurn<=6&&logs.some(t=>t==='「'+title+'」未成。'+HEIR_RITE_CLOSE_FALLBACK))){
      s.pending=s.pending.filter(x=>!legacy.includes(x));
      if(!h.rites){
        const usable=[...legacy.map(row=>row.work?.note||row.note||''),...logs.map(t=>t.slice(title.length+2))].join('。');
        const did=rite=>usable.split(/[。！？；，]/).some(t=>!/没|未|不曾|改日|打算|将|待|拟/.test(t)&&
          (new RegExp('(?:已行|已办|办过|行过|举行了|办妥了)'+rite).test(t)||
           new RegExp(rite+'(?:已行|已办|已成|已毕|礼成|如期举行)').test(t)));
        planHeirRites(s,h,{wash:true,month:true,washDone:did('洗三礼?'),monthDone:did('满月礼?')});
      }else syncHeirRitesRow(s,h);
    }
  }
}
function tickHeirRites(){
  const now=state.turn||0;
  for(const h of state.heirs||[]){
    const a=h?.rites;if(!a||a.cancelled||(a.washDone&&a.monthDone))continue;
    const publish=(kind,note)=>{
      const line='皇嗣'+h.name+'：'+note;
      if(state.npcs?.[h.name])npcLifeIssue(h.name,'皇嗣礼仪/'+kind,line);
      else chronicleAdd(line);
    };
    if(h.dead||h.alive===false||npcStoryExit(state,h.name,state.npcs?.[h.name]||h)==='已故'){
      a.cancelled=true;
      publish('止',a.washDone?'尚未举行的满月礼停办。':a.monthDone?'尚未举行的洗三礼停办。':'尚未举行的洗三与满月礼停办。');
    }else{
      if(!a.washDone&&now>=a.washDue){a.washDone=true;publish('洗三','宫中依例行了洗三礼。')}
      if(!a.monthDone&&now>=a.monthDue){a.monthDone=true;publish('满月','宫中依例行了满月礼。')}
    }
    syncHeirRitesRow(state,h);
  }
}
function birthChild(report){
  const p=state.protagonist||{};
  const gender=Math.random()<0.5?'皇子':'皇女';
  const name=newHeirName();
  const pool=(typeof WORLD_LIB!=='undefined'&&Array.isArray(WORLD_LIB.heirTraits))?WORLD_LIB.heirTraits:['懂事'];
  const trait=pool[Math.floor(Math.random()*pool.length)];
  const ti=Number((p.attributes||{})['体质'])||50;
  const weak=ti<35;
  const heir={id:'h-'+(state.turn||0)+'-'+Math.floor(Math.random()*900+100),name,...heirNameParts({name},heirSurname()),gender,age:0,birthTurn:state.turn,
    mother:p.name,raisedBy:p.name,traits:[trait],health:weak?'偏弱':'康健',teacher:null,
    学识:Math.floor(Math.random()*8),礼仪:Math.floor(Math.random()*8),
    体魄:weak?Math.floor(Math.random()*6):10+Math.floor(Math.random()*8),依赖:70+Math.floor(Math.random()*21)};
  state.heirs=Array.isArray(state.heirs)?state.heirs:[];
  state.heirs.push(heir);
  state.world=state.world||{};
  refreshHeirAges(state);
  state.world.heirs=heirSummary(state);
  const cat=heirAvatarCat(heir);
  const npc={known:true,metAt:fmtTime(),name,rank:'皇嗣',faction:'',realName:'',age:0,
    profile:{traits:[trait],biography:[{time:fmtTime(),text:`${fmtTime()}生于${(state.world&&state.world.residence)||state.location||'宫中'}，生母${p.name}`,src:'亲见'}],impressions:{},recent:[],depth:'初识'},
    hidden:{生母:p.name,性情:[trait],对主控:'依赖'},avatarCat:cat};
  npc.avatar=giveAvatar(state,name,'皇嗣',[trait],0,cat);
  state.npcs[name]=npc;
  state.relationships[name]={type:'亲子',value:85};
  if(p.attributes)p.attributes['体质']=clamp01_100((Number(p.attributes['体质'])||50)-(weak?5:2));
  const rel=state.relationships[chamberFavorKey()];
  if(rel&&typeof rel==='object')rel.value=Math.min(heqinFavorCap(state),(Number(rel.value)||0)+2+Math.floor(Math.random()*3));
  state.emperor=state.emperor||{};
  state.emperor.memories=Array.isArray(state.emperor.memories)?state.emperor.memories:[];
  state.emperor.memories.push({xun:fmtTime(),text:`${p.name}诞下${gender}${name}`,type:'共历',open:false});
  trimEmperorMemories(state.emperor);
  state.pregnancy=null;
  state.postpartumUntil=(state.turn||0)+3;
  hospitalReview('产后复诊');
  { // 诞育皇嗣记一笔功绩：晋位之资里的「功绩」由前端落账
    const prog=rankProgOf(state);
    const before=Number(prog.merit)||0;
    prog.merit=before+1;
    prog.meritLog=Array.isArray(prog.meritLog)?prog.meritLog:[];
    prog.meritLog.push({xun:xunSerial(state.time||{}),d:1});
    if(prog.meritLog.length>6)prog.meritLog=prog.meritLog.slice(-6);
  }
  state.chronicle=Array.isArray(state.chronicle)?state.chronicle:[];
  state.chronicle.push({time:fmtTime(),text:`诞下${gender}${name}，生母${p.name}。`});
  planHeirRites(state,heir);
  report.birth={name,gender,health:heir.health,weak,trait};
}
function resolveNight(prevTurn){
  const report={turn:state.turn,time:fmtTime(),kind:'alone',who:'',rank:'',intent:'wait'};
  const buffBefore=relSnapshotNum(); // 承宠与召幸带来的好感上涨，同样吃命途长赐
  state.bedchamber=state.bedchamber&&typeof state.bedchamber==='object'?state.bedchamber:{log:[],last:null,seq:0};
  if(!Array.isArray(state.bedchamber.log))state.bedchamber.log=[];
  revivePregnancy(); // 旧档/读档后孕月对齐
  if(state.pregnancy)advancePregnancy(report);
  refreshHeirAges(state);
  const intent=(state.xunIntent&&state.xunIntent.turn===prevTurn)?state.xunIntent:{mode:'wait'};
  report.intent=intent.mode;
  const e=state.emperor||(state.emperor={});
  if(e.absence&&e.absence.reason){
    if(state.nightForce!=null)delete state.nightForce; // 帝不进后宫：承恩香也白点
    report.kind='none';report.reason=String(e.absence.reason).slice(0,60);
    chamberRecord({turn:state.turn,time:fmtTime(),kind:'none',who:'',note:'帝未召人：'+report.reason,intent:intent.mode,paid:!!intent.paid});
    state.xunIntent=null;
    return report;
  }
  const forced=(state.nightForce!=null&&Number(state.nightForce)===Number(state.turn)&&nightSummonAllowed()); // 承恩香：今夜必得召幸
  if(state.nightForce!=null)delete state.nightForce;
  const pick=forced?{kind:'me'}:pickNightPartner(intent);
  if(pick.kind==='me'){
    report.kind='me';
    const rel=state.relationships[chamberFavorKey()];
    if(rel&&typeof rel==='object'){
      const before=Number(rel.value)||0,add=2+(Math.random()<0.35?1:0);
      rel.value=Math.min(heqinFavorCap(state),before+paceDelta(add));
      report.favor=rel.value-before;
    }
    e.lastContact=xunSerial(state.time);
    e.absence=null;
    e.memories=Array.isArray(e.memories)?e.memories:[];
    e.memories.push({xun:fmtTime(),text:intent.mode==='strive'?'承宠：你递了牌子，帝召了你':'承宠：帝召你侍寝',type:'共历',open:false});
    trimEmperorMemories(e);
    report.where=Math.random()<0.5?'养心殿':((state.world&&state.world.residence)||state.location||'你的住处');
    chamberRecord({turn:state.turn,time:fmtTime(),kind:'me',who:state.protagonist.name,note:'帝召主控侍寝',favor:report.favor||0,intent:intent.mode,paid:!!intent.paid});
    try{if(rankBreakRoll('侍寝那夜他心情极好'))report.rankBreak=true}catch(err){console.warn('[晋位] 破格掷骰失败',err)} // 帝意偶动：资已足时偶开一道破格口子
    if(!state.pregnancy&&Math.random()<conceptionChance()){startPregnancy();report.conceived=true}
  }else if(pick.kind==='npc'){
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
  if(!p||typeof p!=='object'){st.pregnancy=null;return}
  p.startTurn=Number.isFinite(Number(p.startTurn))?Number(p.startTurn):(st.turn||0);
  p.dueTurn=Number.isFinite(Number(p.dueTurn))?Number(p.dueTurn):p.startTurn+20;
  if(p.confirmed==null)p.confirmed=Number(p.month)>=1; // 旧档已有孕月：视为已请脉报喜
  p.confirmTurn=Number.isFinite(Number(p.confirmTurn))?Number(p.confirmTurn):(p.startTurn+1);
  if(p.confirmed){
    const m=Math.min(10,Math.max(1,Math.floor(paceElapsedSince(st,p.confirmTurn)/2)+1));
    p.month=Math.max(m,Math.min(10,Number(p.month)||1));
  }else p.month=0;
  p.health=String(p.health||(p.confirmed?'平稳':'未验'));
  if(!Array.isArray(p.envy))p.envy=[];
}
function migrateChamber(s){ // 旧档接入：建承宠账/皇嗣册，旧档 world.heirs 文本尽量解析成档案
  if(!s.bedchamber||typeof s.bedchamber!=='object'||!Array.isArray(s.bedchamber.log)){
    s.bedchamber={log:[],last:null,seq:0};
  }
  if(!Array.isArray(s.heirs)){
    s.heirs=[];
    const txt=String((s.world&&s.world.heirs)||'');
    if(txt&&!/暂无皇嗣|无皇嗣/.test(txt)){
      const re=/皇(子|女)([^（(]+)[（(](\d+)岁，生母([^）)]+)[）)]/g;let m;
      while((m=re.exec(txt))!==null){
        const h={id:'h-old-'+s.heirs.length,name:String(m[2]||'').trim(),gender:'皇'+m[1],age:+m[3],
          birthTurn:(Number(s.turn)||0)-(+m[3])*24,mother:String(m[4]||'').trim(),raisedBy:String(m[4]||'').trim(),
          traits:[],health:'康健',学识:40,礼仪:40,体魄:40,依赖:50,legacy:true};
        s.heirs.push(h);
        if(h.name&&s.npcs&&!s.npcs[h.name]){ // 旧档皇嗣补人物档：人物谱与对话里认得出人
          s.npcs[h.name]={known:true,metAt:fmtTime(s.time),name:h.name,rank:'皇嗣',faction:'',realName:h.name,age:h.age,
            avatarCat:heirAvatarCat(h),
            profile:{traits:[],biography:[{time:fmtTime(s.time),text:`生母${h.mother}`,src:'听说'}],impressions:{},recent:[],depth:'初识'},
            hidden:{生母:h.mother,对主控:'尚不熟悉'}};
        }
      }
    }
  }
  if(s.pregnancy&&typeof s.pregnancy!=='object')s.pregnancy=null;
  if(typeof s.postpartumUntil!=='number')s.postpartumUntil=0;
  if(!s.xunIntent||typeof s.xunIntent!=='object'||s.xunIntent.turn!==s.turn)s.xunIntent=null; // 跨旬旧打算作废
  s.chamberV1=true;
}
function dawnReportHtml(r,inBrief=false){
  const when=inBrief?'昨夜':'本旬末';
  const rows=[];
  let head='';
  if(r.kind==='me'){
    head=`本旬末，敬事房的记档上添了你的名字。帝召你侍寝${r.where?`，在${r.where}`:''}。`;
    rows.push('事毕你回到住处，宫人看你的眼神比往日多了几分小心。');
    if(r.favor)rows.push(`恩宠 +${r.favor}。`);
    if(r.conceived)rows.push('敬事房照例记了档。');
  }else if(r.kind==='npc'){
    head=`${when}，帝翻了「${r.who}」的牌子。`;
    if(r.intent==='strive')rows.push('你的牌子也递上去了，到底落到了旁人手里。');
    if(r.intent==='avoid')rows.push('你称病避了牌子；帝便召了旁人。');
    if(r.gossip)rows.push('转日六宫都在传：'+r.gossip);
  }else if(r.kind==='none'){
    head=`帝近来${r.reason}，${when}未召任何人。`;
    if(r.intent==='strive')rows.push('你的牌子递上去了，帝未召人。');
    if(r.intent==='avoid')rows.push('你称病避了牌子。');
  }else{
    head=`${when}，帝宿在御书房，未召任何人。`;
    if(r.intent==='strive')rows.push('你的牌子递上去了，帝没有翻。');
    if(r.intent==='avoid')rows.push('你称病避了牌子，帝也未召旁人。');
  }
  if(r.pregnancy)rows.push(`太医请脉：已孕${r.pregnancy.month}月，胎象${r.pregnancy.health}。`);
  if(r.loss)rows.push(`<b style="color:var(--cinnabar)">小月</b>　${esc(r.loss.text)}`);
  if(r.birth)rows.push(`<b style="color:var(--cinnabar)">生产</b>　你诞下${r.birth.gender}「${esc(r.birth.name)}」，${esc(r.birth.health)}${r.birth.weak?'，太医嘱咐仔细将养':''}。`);
  if(r.kind==='me'&&!r.pregnancy&&!r.birth&&!r.conceived)rows.push('敬事房问要不要留档；你让人记下了。');
  return `<div style="font-size:14px;line-height:1.9;color:var(--ink)">${esc(head)}</div>`
    +(rows.length?`<div style="font-size:13px;line-height:1.85;color:var(--ink-soft);margin-top:8px">${rows.map(x=>`<div>${x}</div>`).join('')}</div>`:'')
    +(r.kind==='me'?`<div class="sheet-note" style="margin-top:12px">要入帐，点下面「入帐相见」。</div>`:'');
}
/* 外貌/忌惮分档：提示词、剧情对话与面板共用，数值以存档为准 */
function presenceLook(v){
  v=Number(v);
  if(!Number.isFinite(v))return {label:'未知',short:'',cue:''};
  if(v>=90)return {label:'绝色',short:'见者失神',cue:'见者目光追随、易失神；有他人在场时每旬至多两处「另眼相看」小勾子，代价也更明显（议论、防备、借机近身）。'};
  if(v>=85)return {label:'殊色',short:'席间目光追随',cue:'席间目光会追随你；有他人在场时每旬可出现一至两处「另眼相看」小勾子，须写成细节，可招妒。'};
  if(v>=70)return {label:'出众',short:'旁人易多看一眼',cue:'初见者易多看一眼、语气放软；有他人在场时可出现 1—2 处「另眼相看」的小勾子（多答半句、让话头、请摹样子等），只是机会，不改数值。'};
  if(v>=50)return {label:'清秀',short:'顺眼不夺目',cue:'清秀顺眼，不额外给「另眼相看」；旁人态度由位份、交情与忌惮决定。'};
  return {label:'寻常',short:'不惹眼',cue:'不被多看；旁人态度只看位份、交情与忌惮。'};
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
function presencePair(look,fear){
  const l=Number(look),f=Number(fear);
  if(!Number.isFinite(l)||!Number.isFinite(f))return null;
  if(l>=70&&f>=60)return {label:'艳而有锋',cue:'旁人既想看又不敢多看，连搭话都先掂量分寸。'};
  if(l>=70&&f<40)return {label:'美而无威',cue:'容易被当摆设、被轻慢调笑，也容易被人低估。'};
  if(l<50&&f>=70)return {label:'威重于色',cue:'敬畏多于亲近，旁人先看你的规矩与手段。'};
  if(l<50&&f<40)return {label:'存在感弱',cue:'容易被漏掉、被插话，得自己把话递出去。'};
  return null;
}
function presenceOf(p){
  const at=(p&&p.attributes)||{};
  const lv=Number(at['外貌']),fv=Number(at['忌惮']);
  return {lookValue:Number.isFinite(lv)?lv:null,fearValue:Number.isFinite(fv)?fv:null,look:presenceLook(lv),fear:presenceFear(fv),pair:presencePair(lv,fv)};
}
function presenceCue(s){ // 剧情对话【本场信息】用的一句话
  const p=presenceOf(s&&s.protagonist);
  if(p.lookValue==null&&p.fearValue==null)return '';
  const bits=[];
  if(p.lookValue!=null)bits.push(`外貌 ${p.lookValue}·${p.look.label}（${p.look.short}）`);
  if(p.fearValue!=null)bits.push(`忌惮 ${p.fearValue}·${p.fear.label}（${p.fear.short}）`);
  return bits.join('｜')+(p.pair?`；${p.pair.label}：${p.pair.cue}`:'');
}
function presenceBrief(s){ // 每旬系统提示里的档位硬约束
  if(disguiseActive(s))return ''; // 易容期间言行按被冒名者：另由 disguiseBrief 给，别让主控的数值抢先
  const p=presenceOf(s&&s.protagonist);
  if(p.lookValue==null&&p.fearValue==null)return '';
  const lines=['【本旬言行态度（前端按当前数值生成，硬约束）】'];
  const head=[];
  if(p.lookValue!=null)head.push(`外貌 ${p.lookValue}（${p.look.label}）`);
  if(p.fearValue!=null)head.push(`忌惮 ${p.fearValue}（${p.fear.label}）`);
  lines.push('主控 '+head.join('｜'));
  if(p.lookValue!=null)lines.push(`- 外貌：${p.look.cue}`);
  if(p.fearValue!=null)lines.push(`- 忌惮（${p.fear.label}）：${p.fear.cue}`);
  if(p.pair)lines.push(`- 相合：${p.pair.label}——${p.pair.cue}`);
  lines.push('- 只落实为 NPC 的措辞、眼神、距离、回话快慢与下人殷勤程度；无人在场时不必硬加小勾子，也不为凑勾子让无关 NPC 登场；不报数值与档位，不据此改任何数值、好感或宠爱。');
  return lines.join('\n');
}
function presenceNote(p){ // 面板「属性」里的一行说明
  const x=presenceOf(p);
  if(x.lookValue==null&&x.fearValue==null)return '';
  const bits=[];
  if(x.lookValue!=null)bits.push(`外貌 ${x.lookValue}·${x.look.label}（${x.look.short}）`);
  if(x.fearValue!=null)bits.push(`忌惮 ${x.fearValue}·${x.fear.label}（${x.fear.short}）`);
  return bits.join('｜')+(x.pair?`｜${x.pair.label}`:'');
}

/* ============================================================ 工具 */
const $=s=>document.querySelector(s);
const MONTHS=['','正月','二月','三月','四月','五月','六月','七月','八月','九月','十月','冬月','腊月'];
const BUILD='2026-12-14·自定义后宫 153'; // 版本标识：设置→API 页可见，用于确认浏览器加载的是新版
/* 月俸与手作料分开配额：第四栏是材料折价预算（不是件数）。 */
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
function allowanceHeld(){
  return (state.schemes||[]).some(sc=>!sc.done&&sc.supply?.penalty);
}
const ALLOWANCE_REVIEW_COST=5;
function allowanceShortfallChance(fear){
  return (14-0.12*clamp01_100(Number(fear)||0))/100;
}
function rollAllowanceShortfall(mats){
  const previous=state.allowance?.shortfall;
  const now=xunSerial(state.time),month=Math.floor(now/2);
  if(!mats.length||previous?.status==='pending'||(previous&&month-previous.issuedMonth<3)||officeSupplyCases().length)return null;
  if(Math.random()>=allowanceShortfallChance(mlAttr(state,'忌惮')))return null;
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
const OFFICE_AUDIT_COST=10;
const OFFICE_AUDIT_ASK_COST=5;
const OFFICE_AUDITS={
  silk:{title:'绢料发放',issue:'两匹绢的签收单写的是西库，发放簿却记在东库名下。',
    corrected:'你按签收单改登西库，命两房重新对签。库房收回了发错的单子。',
    pending:'你叫两房的经手人带原签来回话，约在下旬核对。',
    verified:'两房的原签对得上。绢确实送到了西库，只是发放簿抄错了库名。你让经手人当面更正。'},
  thread:{title:'针线拨用',issue:'内务府签收了两盒绣线，领用簿却誊了两遍。',
    corrected:'你按原签划去重记的一笔，将余下的两盒绣线记回库里。',
    pending:'你请经手人查交班簿，约在下旬带原单回来。',
    verified:'经手人带回两份笔迹不同的交班抄本。两班照同一张领条各记了一回，余下两盒仍在库里。你当面划去重项。'}
};
function allowanceSilverFor(rank){ // 例银＝当月月俸：月俸已并入月份例，不另发
  return monthlySalaryFor(rank);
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
    const it=cands[Math.floor(Math.random()*cands.length)];
    it.count+=1;left-=allowanceMatUnit(it.name);
  }
  return picked.filter(it=>it.count>0);
}
function rollAllowanceFood(){ // 厨下食料：按位份 3—5 种，每种 1—2 份
  const names=Object.keys(KITCHEN_MATERIALS);
  const n=4+(monthlySalaryFor(state&&state.protagonist&&state.protagonist.rank)>=20?1:0)+(monthlySalaryFor(state&&state.protagonist&&state.protagonist.rank)>=60?1:0);
  return wlShuffle(names).slice(0,n).map(name=>({name,count:1+(Math.random()<0.4?1:0)}));
}
/* 精力系统 */
const ENERGY_MAX=100;        // 每旬精力上限
function xunVitalityEnergyPenalty(s){
  const p=s?.protagonist,base=Number(p?.constitutionBase),hp=Number(p?.attributes?.体质);
  if(!Number.isFinite(base)||base<=0||p?.attributes?.体质==null||!Number.isFinite(hp))return 0;
  // 气血实际以 100 为顶；高于根基的临时气血不额外加精力。
  const missing=Math.max(0,Math.min(100,Math.round(base))-Math.max(0,Math.round(hp)));
  return Math.min(ENERGY_MAX,missing*5);
}
const FOOD_ENERGY_GAIN=5;    // 行囊吃食：吃用不耗精力，演一场后精力略复（传膳另算，见 MEAL_MENUS）
/* 小厨房菜式的实际回补：基础 5 点，再加上按品质、投入精力与食材算出的份量（黑暗料理不再加，另掷奇效或生病） */
function foodRestoreOf(it){return FOOD_ENERGY_GAIN+(it&&!it.dark?(Number(it.cookEnergy)||0):0)}
const MEAL_LIMIT_PER_XUN=3; // 每旬最多传膳次数
/* 传膳菜单：预制六单，每三旬轮换一单；回补精力与银两成正比（5 点/两），越贵的菜另有阶梯加成；每单最贵一味另加 1 点：滋补档加根基（气血同增 1），养颜档加外貌 */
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
const MEAL_TIER_BONUS=[0,2,6,12,20]; // 每单第 1—5 味的阶梯加成：按比例回补之上，越往上加得越多
function mealGainOf(d,i){return 5*(Number(d&&d.cost)||0)+(MEAL_TIER_BONUS[i]||0)}
function mealMenuIndex(){return Math.floor((Number(state&&state.turn)||0)/3+600)%MEAL_MENUS.length} // 每 3 旬换一单
function mealMenu(){return MEAL_MENUS[mealMenuIndex()]}
function mealLeft(){return Math.max(0,MEAL_LIMIT_PER_XUN-(Number(state&&state.mealCount)||0))}
const COLLAPSE_PENALTY=5;    // 昏迷扣体质
const PLOT_ACTIVE_CAP=5;     // 在途支线/引线/敌对（不含命途、暗流、派系）上限：账满即不许再立新条，先了结旧的
const BOOKKEEPING_RE=/(?:查|翻|核|对|调|补)(?:[清阅看对翻出抄找一遍]*)(?:旧账|账目|账册|账本|账簿|底档|副册|簿册|领用簿|份例单)|查账|对账|核账|查旧案|账房走水|份例单上的冒领/;
const INVESTIGATION_RE=/查账|查旧|旧案|旧档|旧账|旧事|脉案|底档|密信|密函|证物|查证|追查|暗查|探听|经手人/; // 查证类：全档同时只许一条在途
const STALE_PLOT_XUN=4;      // 无期限在途线悬置 N 旬未推进即"发酵"：旬首强制处理（兑现/改写/作废），不许干挂
const QUEST_POINTS=10;       // 每兑现一件任务：前端发 10 积分（模型的 points 回写一律不认）
const STALE_AUTO_EXPIRE=3;   // 发酵后连续 N 旬被裁决列出仍无回写：前端自动作废（机会流失）
const RUMOR_EXPIRE_XUN=8;    // 传闻搁置 N 旬无人追查：自然错过，不催办、不占位置
const ECHO_MISS_MAX=2;       // 同一引线连续被散步/拜访呼应 N 次却无台账回写：此后不再借行动硬凑交集，留待旬首发酵处置
const ECHO_LEAD_TOTAL=3;     // 同一引线被呼应的总次数硬上限（无论有无回写）：到顶不再主动提示——防"每次改个说法"无限续命、散步永远撞同一件事
const GARDEN_MEET_CHANCE=0.6; // 御花园散步偶遇概率：掷不中（四成）就只演风物见闻，谁都不遇；帝单独按恩宠掷骰，其余熟人在普通池
const EMPEROR_VISIT_OVERDUE=0.65; // 恩宠账逾期（距上次相处超过每N旬上限）：他主动来/召的概率大增——宠爱须兑现成动静，不兑现则无感
const INVITE_ENERGY=10;                   // 递帖相邀的精力开销：成与不成都要耗
const INVITE_RATE=0.9;                    // 相邀成算乘区：好感（帝看恩宠）÷100×0.9
function emperorVisitChance(favor){ // 帝主动相见的成算：恩宠越高越常来
  return Math.max(0.05,Math.min(0.45,0.06+(Number(favor)||0)*0.0035));
}
function isConsortWho(id,n){ // 此人是否妃嫔（太后与宫人除外；中宫另由 consortVisitIds 过滤）
  const w=String(id||'');const rank=String((n&&n.rank)||'');
  if(/太后/.test(w+rank))return false;
  if(/后|妃|嫔|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|贵人|才人|美人|宝林|常在|答应|选侍|更衣|采女/.test(rank))return true;
  return /皇后|贵妃|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|妃|嫔|贵人|才人|美人|宝林|常在|答应|选侍|更衣|采女/.test(w);
}
function rankGapToMe(id){ // 对方位份比主控高几级：正数=高于主控，负数=低于主控
  const n=(state.npcs||{})[id]||{};
  return rankScoreOf(n.rank||rankTitleOf(id))-rankScoreOf((state.protagonist||{}).rank);
}

function consortVisitIds(){ // 可主动登门或受邀的妃嫔：已认识、未结怨、未幽禁病重

  const ids=new Set();const npcs=(state&&state.npcs)||{};
  const dg=disguiseActive(state); // 易容中：被她本人登门/受邀会当场穿帮，先把这张脸从名单里摘掉
  for(const id in npcs){const n=npcs[id]||{};if(n.known&&isConsortWho(id,n))ids.add(id)}
  for(const id in ((state&&state.relationships)||{})){if(isConsortWho(id,npcs[id]||{}))ids.add(id)}
  return [...ids].filter(id=>{
    if(dg&&(id===dg.who||id===dg.name))return false;
    if(/皇后|中宫/.test(id))return false; // 中宫不轻易移驾/赴低位之约，另走请安与传召
    const n=npcs[id]||{};
    if(npcLifeRestricted(n)||courtInPeril(id)||n.alive===false||n.dead)return false;
    const rel=(state.relationships||{})[id];const note=typeof rel==='object'?String(rel.note||''):'';
    if(/幽禁|冷宫|禁足|病重|卧床|薨|殁/.test(String(n.status||'')+String(n.rank||'')+String(n.note||'')+note))return false;
    return relTier(id).key!=='feud';
  });
}
function consortVisitReason(id){ // 来访由头：交情不到相熟的人，必须有一件共同的事、一个共同的敌人，或有求于你
  const n=(state.npcs||{})[id]||{};
  const name=dispName(id);
  const tier=relTier(id);
  if(tier.key==='feud')return null;
  const a=n.lifeArc;
  const goal=String(a?.rev?a.observed||'':(state.npcGoalCards||{})[id]||n.arc||'');
  const enemies=Object.keys((state&&state.relationships)||{}).filter(k=>{
    if(k===id)return false;
    const r=state.relationships[k];const v=(r&&typeof r==='object')?Number(r.value):Number(r);
    return (r&&typeof r==='object'&&r.type==='仇恨')||v<=-20;
  });
  const shared=enemies.find(en=>(a?.ties?.[en]||0)<=-8||goal.includes(en));
  if(shared)return {kind:'enemy',text:`她与${shared}不睦——敌人的敌人，正可彼此借力`,weight:1.25};
  const leads=matchLeads([id,name]);
  const pends=matchPending([id,name]);
  if(leads.length||pends.length)return {kind:'stake',text:`与你同在一件事上：${leads.length?leads[0].title:pendText(pends[0])}`,weight:1.2};
  if(tier.key==='familiar'){
    const friend=Object.keys(a?.ties||{}).find(who=>a.ties[who]>=8&&(relValueOf(who)||0)>=BOND_GATE.sharedFriend);
    if(friend)return {kind:'friend',text:`她与${dispName(friend)}有来往，知道你也与那边相熟，特来坐坐`,weight:1.05};
  }
  if(tier.key==='close'||tier.key==='ally')return {kind:'friend',text:'交情到了，来看看你',weight:1};
  if(tier.key==='familiar')return {kind:'familiar',text:'相熟了，顺路来坐坐',weight:0.85};
  if(goal&&state.protagonist&&(String(state.protagonist.name||'')&&goal.includes(state.protagonist.name)))return {kind:'business',text:'她有事要与你商量',weight:0.9};
  if(tier.key==='new')return {kind:'errand',text:'新近照过面，提了些时令东西来认认门',weight:0.55}; // 初识只送东西、闲话，不托事
  return null;
}
function pickConsortVisitor(){ // 在可来的妃嫔里按交情、由头与位份差择一人：高位不登低位者的门，低位更爱来试探结交
  const pool=[];
  for(const id of consortVisitIds()){
    const r=consortVisitReason(id);if(!r)continue;
    const gap=rankGapToMe(id);
    if(gap>=5&&r.kind!=='enemy'&&r.kind!=='stake')continue; // 高五级以上不主动来：低位新人何劳她移驾（同仇敌忾/同在一件事上除外）
    const bond=Math.max(0,Number(relValueOf(id))||0);
    let w=r.weight*(0.4+bond/140);
    if(gap>=3)w*=0.35; // 高三四级：来得少，多是居高施恩的姿态
    else if(gap<=0)w*=1.3; // 平位与低位：更爱登门试探、结交、投靠
    pool.push({id,kind:'consort',reason:r.text,reasonKind:r.kind,w});
  }
  if(!pool.length)return null;
  const total=pool.reduce((a,b)=>a+b.w,0);let x=Math.random()*total;
  for(const p of pool){x-=p.w;if(x<=0)return {id:p.id,kind:p.kind,reason:p.reason,reasonKind:p.reasonKind}}
  return {id:pool[pool.length-1].id,kind:'consort',reason:pool[pool.length-1].reason,reasonKind:pool[pool.length-1].reasonKind};
}
function pickIncomingVisitor(stage){ // 旬中来客：帝按恩宠、妃嫔按交情与由头，各掷一回
  const e=(state&&state.emperor)||{};
  const favor=mlFavor(state);
  const now=xunSerial(state.time);
  const gap=now-(typeof e.lastContact==='number'?e.lastContact:now);
  const absence=String(e.absence||'').trim();
  if(favor>=35&&!absence&&gap>=1&&Math.random()<emperorVisitChance(favor)*(stage==='mid'?0.55:1)){
    return {id:emperorKey(),kind:'emperor',reason:'恩宠所致，他肯亲自走一趟'};
  }
  if(Math.random()<(stage==='mid'?0.6:0.34))return pickConsortVisitor();
  return null;
}
function emperorKey(){return Object.keys((state&&state.relationships)||{}).find(k=>UI.isEmperorId(k))||'皇帝'}
function inviteChance(who){ // 相邀成算由好感及贴身侍女递帖的可靠程度决定
  const msg=Math.min(0.06,activePersonalMaids().filter(({id})=>servantEffectiveLoyalty(id)>=SERVANT_BOND.capable).length*0.03);
  if(UI.isEmperorId(who))return Math.max(0.03,Math.min(0.95,mlFavor(state)/100*INVITE_RATE+msg));
  if(relTier(who).key==='feud')return 0;
  return Math.max(0.02,Math.min(0.95,(Number(relValueOf(who))||0)/100*INVITE_RATE+msg));
}
function inviteCandidates(){ // 可递帖的人：帝与已认识的妃嫔（结怨者不列）
  const out=[{id:emperorKey(),kind:'emperor',name:'皇帝'}];
  for(const id of consortVisitIds())out.push({id,kind:'consort',name:dispName(id)});
  return out;
}
function inviteRefusalText(who){ // 相邀落空：写好的回绝话，按对象与交情分档
  const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
  const honor=consortHonorific(state&&state.protagonist&&state.protagonist.rank);
  if(UI.isEmperorId(who)){
    const e=(state&&state.emperor)||{};
    const absence=String(e.absence||'').trim();
    return absence
      ? pick([`高德全捧着帖子出来，压低声：“陛下这阵子${absence}，六宫都少召见，${honor}的心意奴才先替您收着。”`,
              `帖子递进去半日，才等来一句回话：“陛下近日不得闲，改日再替${honor}寻空。”`])
      : pick([`高德全捧着帖子出来，躬身道：“陛下今夜已经翻了旁人的牌子；${honor}这份心，奴才替您递进去了。”`,
              `帖子递进去，回话只有一句：“陛下前朝有事，脱不开身，改日再召。”`,
              `高德全把帖子原样捧回：“陛下说这几日实在抽不出空，让${honor}不必再等。”`]);
  }
  const t=relTier(who);
  if(t.key==='feud'||t.key==='cold'){
    return pick([`${who}打发宫女把帖子送回来：“我们主子说了，受不起。”`,
                 `回话客气，却把帖子原样退回——那边显然不打算来。`]);
  }
  if(t.key==='new'){
    return pick([`宫女把帖子送回来，说话客客气气：“我们主子说，这几日身上不大好，改日再叙。”`,
                 `隔了半晌才有人来回：“主子今日不得闲，${honor}的心意心领了。”`,
                 `帖子留下了，人没来；回话说宫中事忙，脱不开身。`]);
  }
  return pick([`${who}遣人来致意：“今日实在脱不开身，改日亲自来给${honor}赔罪。”`,
               `让人捎了话，说这几日宫务缠身，过些时候一定来坐。`,
               `回帖写了两句客气话，人没到——显然被别的事绊住了。`]);
}
const MAID_TALK_COST=5;
function npcVisitKey(who){
  return UI.isEmperorId(who)?'皇帝':canonicalSceneWho(who)||String(who||'').trim();
}
function npcVisitedThisXun(who){
  const book=state?.xunBook;
  if(!book||book.turn!==state.turn)return false;
  const id=npcVisitKey(who);
  return book.visits?.includes(id)||(book.actions||[]).some(({focus})=>
    focus?.startsWith('拜访·')&&npcVisitKey(focus.slice(3))===id);
}
function focusEnergyCost(focus){ // 各类行动精力消耗
  const f=String(focus||'');
  if(/使用道具|使用物品/.test(f))return 5; // 用物最轻
  if(/才艺/.test(f))return 15;
  if(/献艺|对弈|问诊/.test(f))return 15;
  if(/休养|闲逛|散步/.test(f))return 10;
  if(/家族|书信|抄经|妆奁/.test(f))return 10;
  return 20; // 社交拜访、宫务经营、子女教育、自定义
}
function customActionWho(text){ // 自拟行动里点到的已知人物：取其称谓或姓名最先出现者（配属宫女不算交涉对象）
  const t=String(text||'');const npcs=(state&&state.npcs)||{};
  const maids=new Set(((state&&state.protagonist&&state.protagonist.maids)||[]).map(String));
  let best=null,bestAt=Infinity;
  for(const id of Object.keys(npcs)){
    const n=npcs[id]||{};
    for(const nm of [id,n.name]){
      const s=String(nm||'');if(s.length<2||maids.has(s))continue;
      const at=t.indexOf(s);
      if(at>=0&&at<bestAt){bestAt=at;best=id}
    }
  }
  return best;
}
function customActionCtx(text){ // 自拟行动的呼应语境：点到的人物与宫中地点
  const t=String(text||'');const out=[];
  const who=customActionWho(t);
  if(who){const n=(state&&state.npcs&&state.npcs[who])||{};out.push(who);if(n.name&&n.name!==who)out.push(n.name)}
  ['御花园','藏书阁','墨妙斋','太医院','内务府','养心殿','六宫','慈宁宫','冷宫','戏台','马球场','太液池','出宫','东市','西市','茶楼','寺观','回府'].forEach(p=>{if(t.includes(p))out.push(p)});
  return out;
}
/* 才艺池：十艺可日常修习；骑射只在马球场，烹饪只在小厨房。 */
const ART_SKILLS=['琴','棋','书','画','歌','舞','女红','医术','莳花','香道']; // 可在才艺修习／节宴献艺里用的十艺
const SKILL_POOL=[...ART_SKILLS,'骑射','烹饪']; // 骑射只在马球场练；烹饪只在小厨房下厨
const HORSE_WATCH_COST=10, HORSE_TRAIN_COST=20;
const SKILL_INTEL_BOND=BOND_GATE.skills;  // 好感达到此数，自然知晓对方才艺
const SKILL_TEACH_BOND=BOND_GATE.skills;  // 好感达到此数，对方便肯教（与打听、陪练同一道门槛）
const SKILL_TEACH_MIN=50;   // 对方此艺须高于此数，方可为人师
const SKILL_PRACTICE_BOND=BOND_GATE.skills; // 陪练只需相熟：好感达到此数、此艺高于主控，便可请她/他带着练
const SKILL_PRACTICE_MIN=30;  // 陪练者此艺的最低门槛
function skillKeyIn(sk,k){return Object.keys(sk||{}).find(x=>x.indexOf(k)>-1)}
function skillPoolKeyOf(name){ // 显示名（琴艺／歌艺…）折回才艺池的单字键
  const s=String(name||'');
  for(const k of SKILL_POOL)if(s.indexOf(k)>-1)return k;
  return s;
}
// 各艺独立累计实练进益；开局分配和旧档已有的数值不计入新进度。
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
function skillUnlocked(sk,k){return !!skillKeyIn(sk,k)}
const SKILL_MAX=Number.POSITIVE_INFINITY; // 才艺不设上限：骑射亦同；保留 Math.min 护栏的位置不影响数值
const SKILL_LEVEL=v=>v>=160?'通神':v>=130?'入化':v>=100?'冠绝':v>=90?'卓绝':v>=70?'出众':v>=50?'娴熟':v>=30?'入门':'生疏';
function skillGainAt(v){ // 本地修习进益：100以下1—3点；过100后递减速，仍始终留有余地
  const base=1+Math.floor(Math.random()*3);
  if(v<100)return base;
  const p=Math.max(0.12,1-(v-100)/220); // 100→必得；150→约0.77；200→约0.55；300以后仍有约一成
  if(Math.random()>=p)return 0;
  return (v<130&&Math.random()<0.2)?2:1;
}
/* 藏书阁书册：前端自结。书不占中段的修习轨道——未习→研读入门；已习未过百→持谱修习取高档；过百→唯孤本研读+1 */
const LIB_TIERS=['','蒙学','进阶','孤本'];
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
const LIB_CLASSIC_COST=10, LIB_CLASSIC_WISDOM=1;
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
const HIDDEN_FORMULA_ENERGY=20, HIDDEN_FORMULA_USE_COST=5;
const BLACK_MARKET_GOODS=[
  ...HIDDEN_FORMULAS.map(f=>({id:f.id,name:f.material,price:f.price,material:true,kind:f.skill})),
  {id:'mist',name:'迷魂香',price:65}
];
function hiddenFormulaKnown(formula){
  const ids=libState().hiddenFormulas;
  return Array.isArray(ids)&&ids.includes(formula.id);
}
function discoverHiddenFormulas(){
  const L=libState();
  const known=Array.isArray(L.hiddenFormulas)?L.hiddenFormulas:[];
  const found=HIDDEN_FORMULAS.filter(f=>!known.includes(f.id)&&craftSkillValue(f.skill)>f.threshold);
  if(found.length)L.hiddenFormulas=[...known,...found.map(f=>f.id)];
  return found;
}
function hiddenFormulaProduct(id){
  for(const formula of HIDDEN_FORMULAS){
    const product=formula.products.find(p=>p.id===id);
    if(product)return {formula,product};
  }
  return null;
}
function makeHiddenFormula(id){
  const entry=hiddenFormulaProduct(id);
  if(!entry)return null;
  const {formula,product}=entry;
  if(!hiddenFormulaKnown(formula)||craftSkillValue(formula.skill)<=formula.threshold||
    craftInventoryCount(formula.material)<1||(Number(state.energy)||0)<HIDDEN_FORMULA_ENERGY)return null;
  const data={materials:[{name:formula.material,count:1,kind:formula.skill,tier:4}],energy:HIDDEN_FORMULA_ENERGY,inspiration:''};
  return craftCommit(data,{name:product.name,category:formula.skill,quality:'珍品',
    traits:['禁物'],description:'按藏书阁残方亲制，收在一只素匣里。',effect:product.effect,
    usable:true,pawnable:false,hiddenFormula:id},state);
}
function hiddenFormulaNeedsSpy(product){return ['weak','death','fertility'].includes(product?.kind)}
function hiddenFormulaTargetAllowed(id,product){
  const n=state.npcs?.[id];
  if(!product||!n?.known||!npcLifeEligible(id,n)||n.secretFormulaEffects?.death)return false;
  // 密用毒物只认目标宫里仍在运作的眼线；其他妃嫔处的眼线不能借用。
  if(hiddenFormulaNeedsSpy(product)&&(n.spy?.active!==true||n.spy.exposed))return false;
  if(product.kind==='fertility'&&n.lifeArc?.pregnancy)return false;
  return !n.secretFormulaEffects?.[product.kind];
}
function applyHiddenFormula(item,id){
  const entry=hiddenFormulaProduct(item?.hiddenFormula);
  if(!entry||item.usable===false||!hiddenFormulaTargetAllowed(id,entry.product)||
    (Number(state.energy)||0)<HIDDEN_FORMULA_USE_COST||!consumeInventoryRef(item))return false;
  const turn=Number(state.turn)||0, n=state.npcs[id], product=entry.product;
  const effects=n.secretFormulaEffects??(n.secretFormulaEffects={});
  if(product.kind==='weak')effects.weak={next:turn+1,left:3,loss:product.loss};
  if(product.kind==='fertility')effects.fertility={start:turn+1,end:turn+7};
  if(product.kind==='death')effects.death={due:turn+1};
  if(hiddenFormulaNeedsSpy(product))n.spy.poisonAssisted=true;
  state.energy-=HIDDEN_FORMULA_USE_COST;
  return true;
}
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
function courtAftermathActive(s=state){
  const m=s?.npcLife?.courtAftermath;
  return m&&(s.turn||0)<=m.until?m:null;
}
function courtAftermathBrief(s=state,scope=null,recall=null){
  const m=courtAftermathActive(s);if(!m)return courtCasePublicBrief(s)+courtPublicEcho(s,scope,recall);
  return courtPublicEcho(s,scope,recall)+'\n【六宫猝逝余波】'+m.names.join('、')+'猝然身故，宫中正在料理后事，太医奉命复核。此事已公开，死因没有定论。按亲疏和立场来写：旧交可以哀伤，旧部怕没有去处，旁人暂敛锋芒。只有与本轮相关时带出，不把每场都写成查案，更不能凭先前口角、传闻或后台数据就认定主控是凶手。';
}
function recordCourtDeath(id,story){
  if(courtCurrents().some(c=>c.inquest&&(c.deceased||c.victim)===id))return;
  const turn=state.turn||0,book=npcLifeBook(),name=npcLifeName(id);
  const prior=book.courtAftermath?.turn===turn?book.courtAftermath.names:[];
  book.courtAftermath={turn,until:turn+1,names:[...new Set([...prior,name])]};
  openCourtInquest(id,story);
}
function markNpcVitalityDeath(id,n,story){
  if(npcStoryExit(state,id,n)==='已故')return false;
  n.dead=true;n.health='已故';
  if(n.lifeArc?.pregnancy)delete n.lifeArc.pregnancy;
  delete n.secretFormulaEffects;
  for(const f of state.factions||[]){
    if((factionNpc(f.leader)||state.npcs[f.leader])===n)f.defunct=true;
    pruneFactionMembers(f,state);
  }
  if(n.lifeArc)delete n.lifeArc.office;
  giveUpCourtFeast(state,id);
  if(n.spy?.active){n.spy.active=false;n.spy.ended='身故'}
  for(const sc of state.schemes||[])if(!sc.done&&sc.who===id)cancelExitedSchemeActor(sc);
  recalcFactionPower(state);
  recordCourtDeath(id,story);return true;
}
function tickHiddenFormulaEffects(){
  const turn=Number(state.turn)||0;
  for(const [id,n] of Object.entries(state.npcs||{})){
    if(!n)continue;
    ensureConsortVitality(id,n);
    const effects=n.secretFormulaEffects;
    if(npcStoryExit(state,id,n)==='已故'){delete n.secretFormulaEffects;continue;}
    if((isConsortNpc(id,n)&&hiddenFormulaVitality(n,id)<0)||(effects?.death&&turn>=effects.death.due)){
      markNpcVitalityDeath(id,n);continue;
    }
    if(!effects)continue;
    const weak=effects.weak;
    if(weak&&turn>=weak.next){
      n.formulaVitality=hiddenFormulaVitality(n,id)-weak.loss;
      if(isConsortNpc(id,n)&&n.formulaVitality<0){markNpcVitalityDeath(id,n);continue;}
      weak.next=turn+1;
      if(--weak.left===0)delete effects.weak;
    }
    if(effects.fertility&&turn>=effects.fertility.end)delete effects.fertility;
    if(!Object.keys(effects).length)delete n.secretFormulaEffects;
  }
}
function libState(s){ // 藏书阁账目：幂等建账，旧档首次进入时编目上架
  s=s||state;
  s.library=s.library&&typeof s.library==='object'&&!Array.isArray(s.library)?s.library:{};
  const L=s.library;
  L.present=Array.isArray(L.present)?L.present:[];
  if(!L.present.length){
    const pick=(arr,n)=>arr.slice().sort(()=>Math.random()-.5).slice(0,n).map(b=>b.id);
    L.present=LIB_BOOKS.filter(b=>b.tier===1).map(b=>b.id)
      .concat(pick(LIB_BOOKS.filter(b=>b.tier===2),6),pick(LIB_BOOKS.filter(b=>b.tier===3),2));
  }
  for(const b of LIB_BOOKS)if(b.skill==='烹饪'&&!L.present.includes(b.id))L.present.push(b.id);
  L.revealed=Array.isArray(L.revealed)?L.revealed:[];
  L.owned=Array.isArray(L.owned)?L.owned:[];
  L.classicsRead=Array.isArray(L.classicsRead)?[...new Set(L.classicsRead.filter(id=>LIB_CLASSICS.some(b=>b.id===id)))]:[];
  // 先前已读的经典视为已翻见，保留成绩，不要求旧档重解锁。
  L.classicsRevealed=[...new Set([...(Array.isArray(L.classicsRevealed)?L.classicsRevealed:[]),...L.classicsRead])]
    .filter(id=>LIB_CLASSICS.some(book=>book.id===id));
  if(typeof L.borrowed!=='string')L.borrowed=null;
  if(L.borrowed&&!L.present.includes(L.borrowed))L.borrowed=null;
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
    if(b&&b.skill===k&&(!best||b.tier>best.tier))best=b;
  }
  return best;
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
function skillGainAtBook(v,tier){ // 有谱册在旁：修习取高档——蒙学 3—4、进阶 5—7；过百后仍按递减，进阶得点时至少 2
  const t=Math.max(1,Math.min(3,Number(tier)||1));
  if(v<100)return [3,5,7][t-1]+Math.floor(Math.random()*(t+1));
  const p=Math.min(1,Math.max(0.12,1-(v-100)/220)*1.5*(1+0.2*(t-1)));
  if(Math.random()>=p)return 0;
  return t+(v<130&&Math.random()<0.35?1:0);
}
function practiceTeacherFor(k){ // 陪练人选：已听说其擅此艺、好感过门槛、此艺高于主控且不低于30；取最合适的一人
  const ps=state&&state.protagonist&&state.protagonist.skills?state.protagonist.skills:{};
  const pk=skillKeyIn(ps,k),pv=pk?Number(ps[pk])||0:0;
  const skillName=CR_SKILLNAME[k]||k;
  let best=null;
  for(const id in ((state&&state.npcs)||{})){
    const n=state.npcs[id];if(!n||!n.known)continue;
    if(!(n.skillIntel&&n.skillIntel[skillName]))continue;
    const sk=ensureNpcSkills(n,id)||{};const key=skillKeyIn(sk,k);
    const tv=key?Number(sk[key])||0:0;
    if(tv<=pv||tv<SKILL_PRACTICE_MIN)continue;
    const bond=Number(bondValue(state,id))||0;
    if(bond<SKILL_PRACTICE_BOND)continue;
    const score=tv+bond*0.4;
    if(!best||score>best.score)best={id,name:n.realName||n.name||id,tv,bond,score};
  }
  return best;
}
/* 才艺功课：同一门技艺连续修习三回成一件作品，入行囊后可赠、可献、可陈设 */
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
const DISPLAY_SKILLS={绣作:'女红',书法:'书',画作:'画'};
function displayKind(it){
  if(!it?.crafted||it.cook||it.mat||!(Number(it.count)>0))return '';
  if(it.src==='墨妙斋')return it.workType==='字'?'书法':it.workType==='画'?'画作':'';
  const kind={绣:'绣作',绣样:'绣作',绣作:'绣作',字幅:'书法',书法:'书法',画稿:'画作',画作:'画作'}[it.category];
  return typeof kind==='string'?kind:'';
}
function normalizeDisplays(s){
  const filled=new Set();
  for(const it of s.inventory||[]){
    if(!it?.displayed)continue;
    const kind=displayKind(it);
    if(!kind||filled.has(kind))delete it.displayed;
    else filled.add(kind);
  }
}
function displayVisitTalk(who){
  if(disguiseActive(state)||relIsHatred(who))return null;
  const displays=(state.inventory||[]).filter(it=>it?.displayed&&displayKind(it))
    .map(it=>{
      const kind=displayKind(it);
      return {it,kind,quality:Math.max(0,WORK_QUALITIES.indexOf(it.quality)),skill:npcSkillValue(who,DISPLAY_SKILLS[kind])};
    })
    .filter(row=>row.skill>=30)
    .sort((a,b)=>b.quality-a.quality||b.skill-a.skill);
  const work=displays[0];
  if(!work||Math.random()>=[0.15,0.30,0.50,0.70,0.85][work.quality])return null;
  const topic={绣作:'这几处针脚是怎么收的',书法:'这一笔为何在此处收锋',画作:'这一处留白可有什么讲究'}[work.kind];
  const reply={绣作:'（取下绣作）我给你瞧瞧这里的针脚。',书法:'（指着字幅）这一笔的收锋，我临了几遍才定下来。',画作:'（指着画）这里留些空，远处的景反倒更分明。'}[work.kind];
  return {who,name:work.it.name,topic,reply,bonus:work.quality>=3?2:1};
}
/* 琴、歌、舞、棋、医术的成品不占行囊：作为曲目／唱段／舞段／棋谱／医案收进才艺面板，供温习与对人施用 */
const PIECE_SKILLS={琴:'曲',歌:'唱段',舞:'舞段',棋:'棋谱',医术:'医案'};
const PIECE_LABELS={琴:'曲目',歌:'曲目',舞:'舞段',棋:'棋谱',医术:'医案'};
function skillWorks(){return state.skillWorks=state.skillWorks&&typeof state.skillWorks==='object'?state.skillWorks:{}}
function repertoire(){return state.repertoire=Array.isArray(state.repertoire)?state.repertoire:[]}
function piecesOfSkill(k){return repertoire().filter(pc=>pc&&pc.skill===k)}
function pieceById(id){return repertoire().find(pc=>pc&&pc.id===id)||null}
function nextPieceId(){state.pieceSeq=(Number(state.pieceSeq)||0)+1;return 'pc'+state.pieceSeq}
function npcSkillValue(who,k){ // 对方某项才艺的实际数值；未载则按寻常宫人
  const n=(state&&state.npcs&&state.npcs[who])||{};
  const key=skillKeyIn(n.skills||{},k);
  return key?Number(n.skills[key])||0:0;
}
function chessPieceBonus(pc){ // 棋谱成色与熟练换算成棋力
  if(!pc)return 0;
  return Math.max(0,WORK_QUALITIES.indexOf(pc.quality))*4+Math.round((Number(pc.mastery)||0)/10);
}
function chessEstimate(my,opp,bonus){
  const d=(Number(my)||0)+(Number(bonus)||0)-(Number(opp)||0);
  return Math.max(0.05,Math.min(0.95,0.5+d/120));
}
function chessRoll(my,opp,bonus){ // 双方各乘一个临场乘区：棋力高者赢面大，但非必胜
  const m=Math.max(5,(Number(my)||0)+(Number(bonus)||0))*(0.3+Math.random()*1.4);
  const o=Math.max(5,Number(opp)||0)*(0.3+Math.random()*1.4);
  const d=(m-o)/Math.max(1,m+o);
  return d>0.04?'win':d<-0.04?'lose':'draw';
}
function chessResultText(r){return {win:'玩家胜',draw:'和局',lose:'玩家负'}[r]||''}
function newSkillWork(k,skillName){
  const pool=SKILL_WORK_TITLES[k]||['《课业》'];
  const title=pool[Math.floor(Math.random()*pool.length)];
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
  const score=v+(Number(w.momentum)||0)+Math.floor(Math.random()*9)-4;
  const cap=v>=80?4:v>=50?3:v>=20?2:1; // 技艺封顶：未至火候，出不了绝品
  let qi=score>=95?4:score>=80?3:score>=60?2:score>=40?1:0;
  qi=Math.min(qi,cap);
  const quality=WORK_QUALITIES[Math.max(0,qi)];
  const traits=[];
  const nTraits=qi>=3?2:1;
  for(let i=0;i<nTraits;i++){const t=WORK_TRAITS[Math.floor(Math.random()*WORK_TRAITS.length)];if(!traits.includes(t))traits.push(t)}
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
function migratePieceItems(s){ // 旧档迁移：琴／歌／舞／棋／医术的功课成品原本压在行囊里，改收进才艺面板
  if(!s||!Array.isArray(s.inventory)||!s.inventory.length)return false;
  if(!Array.isArray(s.repertoire))s.repertoire=[];
  const map={'琴艺':'琴','琴':'琴','歌艺':'歌','舞艺':'舞','棋艺':'棋','医术':'医术'};
  let moved=false;
  for(let i=s.inventory.length-1;i>=0;i--){
    const it=s.inventory[i];if(!it||it.src!=='功课')continue;
    const m=String(it.inspiration||'').match(/^(琴艺|琴|歌艺|舞艺|棋艺|医术)[·\s]/);if(!m)continue;
    const k=map[m[1]];if(!k)continue;
    s.pieceSeq=(Number(s.pieceSeq)||0)+1;
    s.repertoire.push({id:'pc'+s.pieceSeq,name:it.name,skill:k,skillName:m[1],kind:it.category||PIECE_SKILLS[k],quality:it.quality||'寻常',traits:Array.isArray(it.traits)?it.traits:[],description:it.description||'',mastery:0,madeTurn:Number(s.turn)||0,perfCount:0,lastPerfSerial:null});
    s.inventory.splice(i,1);
    moved=true;
  }
  return moved;
}
function bondValue(s,who){ // 可作交情的数值：仇恨不算；帝的宠爱视同好感
  const rel=(s&&s.relationships||{})[who];
  if(!rel||typeof rel!=='object')return null;
  if(rel.type==='仇恨')return null;
  const v=Number(rel.value);
  return Number.isFinite(v)?v:null;
}
function revealNpcSkill(n,name,src,time){ // 写入“已知此人擅此艺”，不改变真实技能值
  if(!n||!name||!n.skills||n.skills[name]==null)return false;
  n.skillIntel=n.skillIntel&&typeof n.skillIntel==='object'?n.skillIntel:{};
  if(n.skillIntel[name])return false;
  n.skillIntel[name]={src,at:time?fmtTime(time):(state?fmtTime(state.time):'')};
  return true;
}
function syncSkillIntel(s){ // 交好到相熟：自然知道对方擅长什么
  if(!s||!s.npcs)return false;
  let changed=false;
  for(const who in s.npcs){
    const n=s.npcs[who];if(!n||!n.known)continue;
    const v=bondValue(s,who);
    if(!(v>=SKILL_INTEL_BOND))continue;
    for(const name in (n.skills||{}))if(revealNpcSkill(n,name,'结交',s.time))changed=true;
  }
  return changed;
}
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const escAttr=s=>esc(s).replace(/"/g,'&quot;');
/* ============================================================ 性情系统
   固定词表 + 同义归并 + 相斥校验：同一人物的性情词条不得重复、近义叠用或互相矛盾。
   开局随机、档案增补、旧档迁移与界面展示都走这一套口径。 */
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
/* 性情落到言行：每一条都写清「怎么说话」「惯用什么手段」「什么会立刻触怒她」。
   模型据此刻画，读者不看标签也应能反推出性情；同一句话对不同性情的人，结果可以相反。 */
const PERSONA_ACT={
  机敏:{voice:'话不说满，先递半句看人反应，爱用反问与设问；答非所问其实是答了',act:'借别人的手办事，自己不出面',trigger:'被当众点破心思，会立刻换一副说辞'},
  谨慎:{voice:'先问清来由再答，「容我想想」「这话谁还听过」常挂嘴边；出口的话都留三分',act:'留退路、留凭据，绝不第一个表态',trigger:'被逼着当场站队，会记恨很久'},
  隐忍:{voice:'受了气也只答「是」，语气平得听不出情绪；越客气，越是在记账',act:'把账记在心里，等一个能一次算清的机会',trigger:'被当成软柿子反复拿捏，会突然翻脸'},
  爽直:{voice:'开口见底不绕弯，敬语省半；想到什么说什么，不管场合',act:'当场把话挑明，先动手再想后果',trigger:'被人阴阳怪气地绕话，会直接拍桌'},
  温厚:{voice:'先问对方冷暖，拒绝也先给台阶；口头禅是「不打紧」',act:'替人补台、私下劝和，不当众驳人',trigger:'被辜负一次，会沉默很久，此后不再多管'},
  孤傲:{voice:'惜字如金，不接闲话，称呼能省则省；答你一句是给你脸',act:'独来独往，宁可自损也不求人',trigger:'被当众轻慢，会当场冷脸，此后不见'},
  执拗:{voice:'别人说三句，她只说一句「不」；认定的事翻来覆去还是那句',act:'认死理，撞了南墙也不改口',trigger:'被强压着改主意，会记一辈子'},
  柔婉:{voice:'轻声细语，句末常带「罢了」「也好」；拒绝人先道歉',act:'以退为进，用示弱换余地',trigger:'被逼到没有退路，会做出极狠的事'},
  果决:{voice:'短句，问一句要一句答复；「行」「不行」当场给，不拖',act:'先定后说，宁可错也不拖',trigger:'被人拖着不办，会直接掀桌'},
  多疑:{voice:'爱反问「你怎么知道」「谁告诉你的」；同一件事要换个人再问一遍',act:'听一半信一半，暗中派人去对',trigger:'一句对不上的话，能让她想三天'},
  淡泊:{voice:'不争不辩，常说「随它去」「与我何干」',act:'避开是非，能不出面就不出面',trigger:'被硬拖进争斗，会记住是谁拖的'},
  好胜:{voice:'句句带比较，见人先看位份穿戴；夸人也要压半头：「这点子东西，难得你当宝贝」',act:'抢在前头，哪怕多花银子',trigger:'被人压一头，会当众找回场子'},
  细腻:{voice:'记得旁人随口说过的细节，不动声色地提一句；送人东西必合人心意',act:'从小处入手，织人缘',trigger:'被敷衍，会默默疏远，不再多话'},
  大气:{voice:'不缠小节先说大局，称呼人带笑；真恼了反而客气：「好，很好」',act:'肯让利、肯担责，收人心',trigger:'被算计到头上才出手，一出手不留情'},
  怯懦:{voice:'话尾带「许是我想多了」，先把自己说小；请示多，主见少',act:'推给别人拿主意，遇事先躲',trigger:'被逼到墙角，会哭着去告状'},
  风趣:{voice:'正经话也包在玩笑里；打岔、自嘲、顺水推舟',act:'用玩笑试探，用自嘲脱身',trigger:'玩笑被当真、被当众驳面，会收起笑脸'},
  坚忍:{voice:'不多说苦，只报结果；被问难处也只说「还过得去」',act:'熬，一件事做十遍也不喊累',trigger:'被说她熬不住，会格外较劲'},
  清傲:{voice:'用词讲究不肯附和，不肯说俗话；夸人也像点评：「尚可」',act:'宁可不合群，也不改自己的规矩',trigger:'被逼着低头，会当场拂袖'},
  圆滑:{voice:'两头都留话，句句能进能退；场面称呼最齐整，谁也不得罪',act:'递消息、牵线、做和事佬，从中取利',trigger:'被逼表态，会立刻称病避开'},
  骄矜:{voice:'抬声拖腔，位至嫔以上自称本宫、以下称我；称呼人挑最生疏的叫；爱用反问压人：「也配？」「凭她？」；施恩像赏，道谢免谈',act:'以势压人，先声夺人',trigger:'被驳面子，会当场发作'}
};
function npcTraitsOf(who){
  const w=String(who||'').trim();if(!w)return [];
  const npcs=(state&&state.npcs)||{};
  let n=npcs[w];
  if(!n)n=Object.values(npcs).find(x=>x&&(x.name===w||x.realName===w))||null;
  if(!n&&typeof UI!=='undefined'&&UI.isEmperorId(w)){
    const em=((state||{}).world||{}).emperor||{};
    return normalizePersona(String(em.traits||'').split(/[，,、；;]/).filter(Boolean));
  }
  let tr=normalizePersona(((n&&n.profile)||{}).traits||[]);
  if(!tr.length){ // 旧档/新角色缺 tags：从 hidden.真实性情 的措辞反推
    const hid=String(((n||{}).hidden||{})['真实性情']||'');
    if(hid)tr=PERSONA_ALL.filter(t=>PERSONA_FLAVOR[t]&&hid.includes(PERSONA_FLAVOR[t]));
  }
  return tr;
}
function npcActCue(who){ // 本场对方的性情→言行提示：让模型照着写，而不是泛泛“宫斗腔”
  const w=String(who||'').trim();if(!w)return '';
  if(typeof UI!=='undefined'&&UI.isEmperorId(w)){
    const em=((state||{}).world||{}).emperor||{};
    return em.traits?`此人（帝）的性情：${em.traits}。他的反应须照此推出；同一句话换个性情的帝，结果应当不同。`:'';
  }
  const id=canonicalSceneWho(w)||w,tr=npcTraitsOf(id),act=personaActText(tr);
  if(!tr.length)return '';
  return `此人（${dispName(id)}）的性情：${tr.join('、')}。${act}。本轮的反应必须能从这些性情推出；若不看标签也能猜出是她，才算写对。`;
}
/* 亲疏档位：好感/仇恨决定她肯跟你说到什么份上。低亲疏只会试探与客套，不会一见面就托账托银。 */
const REL_TIERS=[
  {key:'feud',label:'结怨',min:-9999,max:-20,allow:'话里带刺，能推就推，当众不留情；不接你的好意，也不受你的礼',deny:'任何请托与共谋：托付、借银、作保、帮忙、说情'},
  {key:'cold',label:'有隙',min:-19,max:-1,allow:'客气但疏远，场面话为主，私下多半推托',deny:'请托、交底、重托'},
  {key:'new',label:'初识',min:0,max:19,allow:'按位份称呼，只谈场面话、天气、宫务与传闻；会打量你、试探你的底细，也防着你；她若有难处，只露在神色与动作里',deny:'任何请托——缠线、捎话、递物、代笔、跑腿、借银借物、作保、说情、托办、评理、共谋，哪怕是举手之劳；也不先探你会不会写字、针线、认不认路再派差；也不与你交底'},
  {key:'familiar',label:'相熟',min:20,max:49,allow:'可闲话、可捎话递物，仍不交底',deny:'重托、请她出力、共谋、性命相托'},
  {key:'close',label:'亲厚',min:50,max:69,allow:'可托事、可诉苦，会替你遮掩，也会开口求你',deny:''},
  {key:'ally',label:'知己',min:70,max:9999,allow:'可交底、可共谋、肯替你担风险',deny:''}
];
function relValueOf(who){
  const r=((state&&state.relationships)||{})[who];
  if(r==null)return null;
  if(typeof r==='object'){const v=Number(r.value);return Number.isFinite(v)?v:null}
  const v=Number(r);return Number.isFinite(v)?v:null;
}
function meetCountOf(who){ // 会面账：见过几次。没有这本账（旧档）返回 null，不据此封顶
  const m=state&&state.npcMeets;
  if(!m||typeof m!=='object')return null;
  const c=Number(m[who]);
  if(Number.isFinite(c))return c;
  const npcs=(state&&state.npcs)||{}; // 称谓与本名两种写法都能对上
  for(const id in npcs){const n=npcs[id];
    if(n&&(n.name===who||n.realName===who)){const v=Number(m[id]);return Number.isFinite(v)?v:0}
  }
  return 0;
}
function ensureNpcMeets(s){ // 旧档按已有好感折回见面次数，免得老关系一夜之间变成初识
  if(!s)return null;
  if(s.npcMeets&&typeof s.npcMeets==='object'&&s.npcMeetsV)return s.npcMeets;
  const m=(s.npcMeets&&typeof s.npcMeets==='object')?s.npcMeets:{};
  for(const id in (s.relationships||{})){
    if(m[id]!=null)continue;
    const r=s.relationships[id];
    const v=(r&&typeof r==='object')?Number(r.value):Number(r);
    m[id]=!(v>=0)?2:v>=70?8:v>=50?6:v>=20?4:2;
  }
  s.npcMeets=m;s.npcMeetsV=1;
  return m;
}
function relTier(who){
  const r=((state&&state.relationships)||{})[who]||null;
  const raw=relValueOf(who);
  const v=raw==null?0:raw; // 没有账＝尚无往来，按初识算；0 也是初识，不是有隙
  const meets=meetCountOf(who);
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
function empTier(){ // 帝的两档：明面宠爱、内里知心
  const favor=mlFavor(state||{}),inti=mlIntimacy(state||{});
  const attitude=favor>=75?'盛宠，肯在人前护着':favor>=55?'偏宠，肯花心思安排相见'
    :favor>=35?'照例召见与赏赐':favor>=15?'明面客套，少有优待':favor>0?'明面冷淡，少召见':'明面无宠，照礼数相待';
  const stage=emperorStage(inti);
  const talk={
    生疏:'未必有意。若好奇，会为一句出乎意料的话多留片刻，不急着交底',
    留意:'会在人群里留意她，想再听她说下去，找个合情的由头再见',
    熟悉:'享受和她闲聊，可以主动分享趣事，拿两人都懂的事说笑',
    信任:'肯让她看见疲惫和难堪，谈心事，意见不合也愿争两句',
    亲近:'会期待她主动，敢说自己介意什么、想要什么，也会因落空而失落',
    牵挂:'日常会惦念她，认真听她的意愿，作长远打算时给她留位置'
  }[stage];
  return {favor,inti,attitude,stage,talk};
}
function relCue(who){ // 本场交往分寸：让她按亲疏说话，而不是一见面就托账
  const w=String(who||'').trim();if(isPlaceholderWho(w))return '';
  if(typeof UI!=='undefined'&&UI.isEmperorId(w)){
    const t=empTier();
    return `帝对你：明面宠爱 ${t.favor}（${t.attitude}），知心「${t.stage}」（${t.talk}）。宠爱只管明面待遇，知心决定私下敢流露多少。已有共历、帝设与眼下分歧照旧，不推定两情相悦。`;
  }
  const id=canonicalSceneWho(w)||w,t=relTier(id),v=t.value==null?'尚无往来':t.value;
  const seen=t.meets==null?'':(t.first?'入宫后的会面记录尚少；':`入宫后已有 ${t.meets} 次会面记录；`);
  const low=t.key==='new'||t.key==='cold'||t.key==='feud';
  const tail=low
    ?'交情不到时，她要办的事只露在动作与神色里（东西断了、人慌了、话到一半咽回去），搭不搭手由玩家自己提；她不得先开口请主控帮忙，不得把手里的活计往你眼前一递，也不得先问你会不会写字、针线、认不认路、认不认得人，再顺势把差事派给你。真要托事，须先有上命、共同利益、把柄或人情作由头。'
    :'托事仍须有由头（上命、共同利益、把柄或人情），不是想到什么就使唤你；她不会一见面就熟络到没有分寸。';
  return `此人（${dispName(id)}）与主控：${t.label}（好感 ${v}）。${seen}分寸：${t.allow}。${t.deny?`不可：${t.deny}。`:''}${tail}`;
}
function relOpeningNote(who){ // 开场轮的单句约束：拜访、偶遇写在哪一段，够模型看
  const w=String(who||'').trim();if(isPlaceholderWho(w))return '';
  if(typeof UI!=='undefined'&&UI.isEmperorId(w))return '';
  // 拜访开场可能传来现称，本人接话和求援均按同一名册键读交情、会面账。
  const id=canonicalSceneWho(w)||w,label=dispName(id),t=relTier(id);
  if(!(t.key==='new'||t.key==='cold'||t.key==='feud')){
    return label===id?'':`\n【交情】${label}与主控${t.label}（好感 ${t.value}${t.meets==null?'':'，已见 '+t.meets+' 次'}）。${t.allow}。`;
  }
  return `\n【交情】${label}与主控${t.first?'入宫后交往尚少':`只是${t.label}`}（好感 ${t.value==null?'尚无往来':t.value}）：她不会开口请主控出力、捎话、递物、借银或帮忙，哪怕举手之劳；也不会先问你会不会写字、针线、认不认路，再顺势派件差事给你。她的难处只露在言行里，搭不搭手由主控自己提。`;
}
function personaActText(traits){
  const ps=normalizePersona(traits||[]).map(t=>PERSONA_ACT[t]).filter(Boolean);
  if(!ps.length)return '';
  return ps.map(x=>`说话：${x.voice}；做法：${x.act}；雷区：${x.trigger}`).join('。');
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
function addPersonaTrait(list,t){ // 档案增补：只收相容的新词条
  const out=normalizePersona(list),c=personaCanon(t);
  if(c&&!out.includes(c)&&personaCompatible(out,c))out.push(c);
  return out;
}
function personaLine(traits,tail){ // 由同一组性情生成 hidden 层的真实性情描述，保证两层同源
  const ps=normalizePersona(traits).map(t=>PERSONA_FLAVOR[t]).filter(Boolean);
  let s=ps.join('；');
  if(tail)s+=s?'；'+tail:tail;
  return s?s+'。':'';
}
/* ============================================================ 头像系统
   「深宫群像 · 古风头像集」assets/avatars/1—68.jpg（40 未登记）。
   48—53 为皇嗣像，54—57 为宫女像，58—68 为新补的妃嫔、侍卫与太医像。
   AVATAR_META 是人工逐张看图后的登记：身份池、性别、适龄区间、适配／相斥性情、外观注记。
   不是按文件名猜的，也不是按性情随机撒的——换图、加图必须先看原图再改这张表。
   发像规则：先看身份、性别与年龄，再按性情挑选，优先使用同类未占用头像。
   帝用 1、44—47（年轻俊朗），发像时取一张，之后整档不再换；28 为肥硕老者，已停用，任何角色都不会再分到。 */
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
  68:{cat:'physician',sex:'m',age:[42,62],persona:['细腻','温厚','风趣'],avoid:['孤傲'],note:'青袍乌纱，短须含笑，眼尾细纹'}
};
// 只从登记表生成发放池。幼年皇嗣另按年龄取像，成年皇子与王爷同用宗室像。
const AVATAR_SEX={emperor:'m',royalMan:'m',prince:'m',eunuch:'m',guard:'m',physician:'m',queen:'f',consortHi:'f',consortMid:'f',consort:'f',dowager:'f',matron:'f',maid:'f',princess:'f'};
const AVATAR_POOLS=Object.create(null);
for(const [key,m] of Object.entries(AVATAR_META)){
  const id=Number(key);
  if(!m.retired&&(id<48||id>53))(AVATAR_POOLS[m.cat]??=[]).push(id);
}
AVATAR_POOLS.prince=AVATAR_POOLS.royalMan;
function hashStr(s){let h=2166136261;const t=String(s||'');for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function usedAvatars(s){ // 存档中已被占用的头像
  const used=new Set();
  for(const id in s.npcs||{}){const n=s.npcs[id];if(n&&n.avatar)used.add(n.avatar)}
  const m=s.avatarMap||{};for(const k in m)if(m[k])used.add(m[k]);
  return used;
}
function shuffled(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=a[i];a[i]=a[j];a[j]=t}return a}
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
function npcSexOf(s,id){ // 人物性别按当前身份推断，不能让旧档错图改掉身份
  const n=(s&&s.npcs||{})[id];
  const m=n&&n.avatar?AVATAR_META[avatarIdOf(n.avatar)]:null;
  const heir=s?.heirs?.find(h=>h&&h.name===id);
  if(heir)return AVATAR_SEX[heirAvatarCat(heir)];
  return AVATAR_SEX[avatarCatLive(s,id,n)]||m?.sex||'f';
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
// 身份和皇嗣年龄始终是硬条件。性情不合时只在有更合适的空位时换图，避免每次读档重抽。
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
function backfillAvatars(s){
  const p=s.protagonist||{},map=s.avatarMap=s.avatarMap||{};
  if(p.name)delete map[p.name];
  const byHash=(a,b)=>(hashStr(a)%997)-(hashStr(b)%997);
  const assign=[],used=usedAvatars(s);
  for(const id of Object.keys(s.npcs||{}).sort(byHash)){
    const n=s.npcs[id];if(!n)continue;
    const request=validateNpcAvatar(s,id,n,used);
    if(!n.avatar)assign.push(request);
  }
  // 映射只服务于没有人物档案的名字。同一人不能先后领两张图。
  const heirs=new Map((s.heirs||[]).filter(h=>h?.name).map(h=>[h.name,h]));
  const names=new Set([...Object.keys(map),...Object.keys(s.relationships||{}),...(Array.isArray(p.maids)?p.maids:[]),...heirs.keys()]);
  for(const name of [...names].sort(byHash)){
    if(!name||name===p.name||s.npcs?.[name])continue;
    const cat=avatarCatFor(s,name,''),h=heirs.get(name),age=h?heirAgeOf(h,s.turn,s):undefined;
    if(avatarBelongs(map[name],cat,age))continue;
    delete map[name];
    if(cat)assign.push({who:'map::'+name,cat,traits:[],age});
  }
  const dealt=dealAvatars(assign,usedAvatars(s));
  for(const who in dealt){
    if(who.startsWith('map::'))map[who.slice(5)]=dealt[who];
    else s.npcs[who].avatar=dealt[who];
  }
}
function syncAvatarsToRanks(){
  if(state)backfillAvatars(state);
}
function avatarOf(who){ // 对话/面板取 NPC 头像：人物档案 → 仅知名讳映射
  if(!who)return'';
  const npcs=state&&state.npcs||{};
  // 称谓别名：正文里写「陛下」「中宫」时，仍取对应人物的脸，不要退成姓氏占位
  if(!npcs[who]){
    const title=String(who).trim();
    const alias=/^(皇后|中宫|皇后娘娘)$/.test(title)?'queen':avatarRole(title)==='emperor'?'emperor':'';
    if(alias)who=Object.keys(npcs).find(k=>avatarCatLive(state,k,npcs[k])===alias)||who;
  }
  const id=npcs[who]?who:Object.keys(npcs).find(k=>npcs[k]?.name===who||npcs[k]?.realName===who)||who;
  const n=npcs[id],src=n?.avatar||state?.avatarMap?.[id];
  if(!src)return '';
  const cat=avatarCatLive(state,id,n);
  return avatarBelongs(src,cat,heirDialogueAge(state,id)??n?.age)?src:'';
}
function playerAvatarHtml(cls,creator=false){
  return `<hqy-avatar class="av ${cls||''}" data-player-avatar${creator?' data-creator':''} role="img" aria-label="主角头像"></hqy-avatar>`;
}
function avatarHtml(who,cls){
  if(who&&who===state?.protagonist?.name)return playerAvatarHtml(cls);
  const src=avatarOf(who);
  if(src){
    const crest=[1,3,4,5,6,8,10,11,31,32,37,44,45,46,47,67,68].includes(avatarIdOf(src));
    return `<span class="av ${cls||''} av-portrait${crest?' av-crest':''}" aria-hidden="true"><img src="${escAttr(src)}" alt="" loading="lazy" decoding="async"></span>`;
  }
  return `<span class="av av-fb ${cls||''}" aria-hidden="true">${esc(String(who||'客').trim().charAt(0)||'客')}</span>`;
}
/* ============================================================ 捏主控（本地随机生成） */
const CR_SURNAMES='李 王 张 刘 陈 杨 赵 黄 周 吴 徐 孙 胡 朱 高 林 何 郭 马 罗 梁 宋 郑 谢 韩 唐 冯 董 萧 程 曹 袁 邓 许 傅 沈 曾 彭 吕 苏 顾 陆 卫 秦 温 姜 戚 阮 叶 江 梅 乔 段 钟 邢 岑 翟 严 华 金'.split(' ');
const CR_GIVEN='明蘅 令仪 婉宁 昭华 静姝 柔嘉 清如 砚秋 佩兰 纫秋 惠然 采薇 文茵 琼华 疏影 惊鸿 望舒 兰因 素问 知夏 南絮 初晴 栖迟 静婉 含章 稚鱼 雪君 妙仪 徽音 攸宁 陶然 灵均 云韶 书瑶 芃芃 舜华 清欢 知微 见月 听雪 疏桐 揽星 衔月 望春 拾翠 纫蕙 语棠 枕书 酌月 漱玉 停云 拾萤 衔霜 照水 映棠 依梅 素心 素衣 锦书 玉簪 珠帘 翠微 令昭 令月 怡然 恬宁 婉柔 柔止 温言 温如 清和 清妍 清芷 清漪 清婉 雪晴 雪芝 云舒 云卿 云初 照影 灼华 夭夭 若兰 若薇 若初 含烟 湘君 湘灵 听澜 昭月 明溪 明妆 静言 婉兮 芷若 凝霜 凝之 映月 弄月 邀月 揽月 步月 待月 问月 栖月 枕月 听风 听雨 听松 听琴 疏雨 疏星 采葛 采莲 采菱 小满 玉京 玉茗 素娥 素秋 素月 清商 清徽 清弦 清霜 清露 清晓 云岫 云萝 云屏 云和 雪衣 梅英 梅影 梅妆 荷衣 荷珠 桂魄 菊英 月娥 盈盈 脉脉 纤纤 燕绥 静好 嘉禾 嘉树 令姿 令淑 令婉 柔则 徽月 照夜 横波 解语'.split(' ');
const CR_FAMILIES=[ // 家世六档：决定初始位份、体己银与开局忌惮
  {k:'平民',d:'市井人家，父为匠户',rank:'官女子（从九品）',silver:40,fear:5},
  {k:'商贾',d:'绸缎起家，资财殷实',rank:'采女（正九品）',silver:65,fear:5},
  {k:'小吏',d:'父为县丞，官微人熟',rank:'更衣（从八品）',silver:50,fear:10},
  {k:'官员',d:'父任五品刺史，清贵之门',rank:'答应（从七品）',silver:75,fear:10},
  {k:'勋贵',d:'祖上有军功，门第煊赫',rank:'常在（正七品）',silver:100,fear:15},
  {k:'宗室',d:'远支宗女，血统尊贵而势孤',rank:'常在（正七品）',silver:85,fear:15}];
const FAMILY_STORIES=[
  {origin:'家道中落的嫡女',kin:['母亲','兄长'],title:'典契将满',
    ties:['操持家中用度','想靠手艺养家'],
    letter:'母亲来信，说家里典出去的旧织机快过了赎期。兄长想留住它，好在家里重新开工。',
    choices:[
      {label:'寄银赎回织机',silver:15,result:'母亲赎回了旧织机。兄长收整了东厢，重新接了两份活。',status:'在东厢重新开工'},
      {label:'请兄长先随熟匠做工',result:'母亲忍痛让织机出手。兄长托旧识进了作坊，能按月带钱回家。',status:'在旧识的作坊做工'}]},
  {origin:'被继母迫害的嫡女',kin:['舅母','继母','父亲'],title:'旧箱钥匙',
    ties:['记得生母留过哪些旧物','掌管家中箱柜','家中遗物要由他作主'],
    letter:'舅母来信，说继母要清点你出阁时留下的东西。旧箱里还有生母的信，舅母问要不要替你收走。',
    choices:[
      {label:'托舅母收存生母遗信',result:'舅母取出遗信，把箱里物件照旧封好。继母察觉后，暂且收回了托人带话的口信。',status:'未再托人进宫带话',delay:2},
      {label:'请父亲当面分清遗物',result:'父亲亲手交出遗信，请继母和舅母各留一张清单，往后照单交割。',subject:2,status:'与舅母各执一份清单'}]},
  {origin:'想为生母一搏的庶女',kin:['姨母','生母','嫡母'],title:'生母的住处',
    ties:['愿为生母在府外照应','不愿事事向嫡母开口','掌着府内的屋舍与用度'],
    letter:'姨母替生母递信。后罩房雨天漏得厉害，生母舍不得离府，也怕再为住处求嫡母。',
    choices:[
      {label:'托姨母置办住处',silver:15,result:'姨母赁下附近的小院。生母答应搬过去，两家只隔一条巷，可以彼此照应。',status:'迁居姨母附近的小院'},
      {label:'请姨母出面商量换房',result:'嫡母同意腾出一间向阳屋。姨母亲眼看着生母迁进去，才递话给你。',status:'迁到府内向阳房',delay:2}]},
  {origin:'被嫡母迫害的庶女',kin:['姑母','生母','嫡母'],title:'一封截下的信',
    ties:['肯替你留一条递信的路','盼着读到你的亲笔信','原先让下人代收家书'],
    letter:'姑母送来一封你原以为已经寄到的信。她说嫡母仍叫人代收你的家书，问你今后想走哪条路。',
    choices:[
      {label:'改由姑母转交家书',result:'姑母另留了送信的地址。今后生母的信经她转手，府中不再代拆。',status:'家书经姑母转寄'},
      {label:'请姑母当面立下规矩',result:'姑母把原信摊在桌上。嫡母答应家书原封转交，一月只许送一次。',subject:2,status:'家书原封转交，按月收寄',delay:2}]},
  {origin:'家庭幸福、野心勃勃想上位的嫡女',kin:['兄长','母亲','父亲'],subject:0,title:'借名作保',
    ties:['常与同乡往来','遇到请托会先问你的意思','留在家里照料门户'],
    letter:'兄长信中提起一桩同乡请托，想在对方的荐帖里提你的名字。母亲压着荐帖，等你说话。',
    choices:[
      {label:'准兄长递一封私荐',result:'兄长只在私信末尾提到了你，荐帖未递入宫。他答应此后再遇请托，先听你回话。',status:'已递私荐，往后先来信相商'},
      {label:'回绝以宫中名头作保',result:'母亲退了荐帖。兄长去同乡家亲自作答，这一回往来少了，却也没有欠下人情。',status:'已退同乡荐帖',delay:2}]},
  {origin:'父母双亡、寄居亲戚家被侵吞财产的孤女',kin:['族中长辈','寄居时的叔父','旧仆'],title:'旧产清单',
    ties:['肯替家中小辈出面','曾收留你，也经手了你家的旧产','见过旧产交割，认得当年的清单'],
    letter:'旧仆抄出当年寄居时交割的清单，托族中长辈送进宫。叔父愿还回旧物，却避谈账上的银钱。',
    choices:[
      {label:'请长辈照清单清点',result:'长辈与旧仆对清了箱柜。叔父交还还在的几件旧物，把少去的银钱留在字据上。',status:'交还旧物，短少之数留有字据',delay:2},
      {label:'取回遗物，另留旧账',result:'旧仆取回一箱遗物，清单交给族中长辈收存。以后家书也由长辈转递。',subject:0,status:'由族中长辈转送家书'}]},
  {origin:'被未婚夫退婚的女子',kin:['母亲','舅父','旧日婚家的媒人'],subject:2,title:'未退的庚帖',
    ties:['留着两家当年的文书','肯替你出面交割','经手过旧日婚约'],
    letter:'母亲说旧日的媒人又登门，称退婚时少交还一份庚帖，想请你家先递一封说明。',
    choices:[
      {label:'请舅父与媒人当面交割',result:'舅父请媒人核对旧帖，两家各收回一份，媒人当面画押，此后没有再登门。',subject:1,status:'已见证退还庚帖'},
      {label:'请母亲封存往来文书',result:'母亲封存了退婚时的往来文书，叫媒人以后若有说法须落在纸上。',subject:0,status:'往来须凭文书',delay:2}]}
];
const FAMILY_FOLLOWUPS=[
  {title:'兄长的第一笔工钱',subject:1,letters:[
    '兄长用赎回的织机做完头一匹布。母亲问，是把头一笔工钱攒起来换梭子，还是拿去给帮过家里的老匠人送份礼。',
    '兄长在作坊领了头一笔工钱。母亲问，是替他留着添工具，还是拿去给引荐他的老匠人送份礼。'
  ],choices:[
    {label:'把工钱留给兄长添工具',result:'兄长拿工钱添了工具，余钱交给母亲收存。',status:'添了工具，照常做工'},
    {label:'请兄长登门谢过老匠人',result:'兄长带着谢礼去坐了半日。老匠人答应替他留意几桩靠得住的活。',status:'与老匠人恢复往来',aidCredit:true}]},
  {title:'生母留下的字',subject:0,letters:[
    '舅母收好的遗信里夹着一页生母的手抄。她怕原纸受潮，问你是留原件在她那里，还是抄一份送进宫。',
    '照清单清点后，舅母发现一页生母的手抄没有记进去。父亲愿意补记，舅母来问你想把它留在哪里。'
  ],choices:[
    {label:'托舅母抄一份入宫',result:'舅母抄好那一页，连同一张短笺递进宫来。原纸仍由她封存。',status:'代管遗信，已送来一份手抄',aidCredit:true},
    {label:'请舅母连遗信一并收好',result:'舅母把手抄和遗信装在一处。她在封纸上注明，往后只凭你的亲笔信开箱。',status:'封存了遗信与手抄'}]},
  {title:'母亲的新邻里',subject:1,letters:[
    '姨母说生母在新院种了两畦葱，隔壁的婶子常来坐。如今雨水定了，生母想在院里摆一顿家常饭，正好回谢来帮忙的人。',
    '向阳屋里晒得暖，生母手上渐有余裕。她同姨母商量办一席家常饭，谢过搬屋时来帮忙的人。'
  ],choices:[
    {label:'寄银添置席面',silver:8,result:'生母用银添了菜，亲自谢过来帮忙的人。散席后，她留姨母说了一会儿话。',status:'办过谢席，常与姨母往来',aidCredit:true},
    {label:'请母亲用自家菜待客',result:'生母煮了自家的菜，添了一壶茶，请来帮忙的人坐了一下午。',status:'在住处请过相帮的亲友'}]},
  {title:'下一封信的归处',subject:1,letters:[
    '姑母带话说，生母手头攒着两封信，知道你看得到，便想以后也把家常写与你听。',
    '按月送出的信终于原封到了你手里。生母夹了一张小笺，问往后能不能照这个日子给你递家常。'
  ],choices:[
    {label:'约定照常收信',result:'生母收到了你的回信，知道家常也尽可写来。她留好了回信的日子。',status:'与你约定按时通家书',aidCredit:true},
    {label:'请母亲随意写来',result:'生母把两封信都送来了。你请她有话便写，有事先顾自己。',status:'有闲时便写信与你'}]},
  {title:'来还礼的人',subject:0,letters:[
    '受过荐帖的同乡送礼登门，话里还提到想把这份交情续下去。兄长记得先问你的约定，把礼单原样寄来。',
    '先前相托的同乡另寻到了门路，送一篮时鲜来谢兄长肯亲自回话。兄长把这事写来，也问你这层往来怎么留。'
  ],choices:[
    {label:'只留时鲜，回一份家常礼',result:'兄长照常回礼，两家只以同乡身份来往。你的名字从此不再落在礼单上。',status:'照家常礼数与同乡往来',aidCredit:true},
    {label:'整份礼送还，留书致意',result:'兄长亲自送回礼物，留了封客气的信。此后同乡来往各凭自己交情。',status:'退回同乡礼物'}]},
  {title:'箱底的旧账',subject:2,letters:[
    '旧仆从已交还的箱柜里找出一张收据，能对上欠银字据的一小笔。他问你要不要请长辈替你收回这一笔。',
    '旧仆整理取回的遗物，找出了旧年收据。他问是将收据交给长辈重对清单，还是就此把遗物和账分开收存。'
  ],choices:[
    {label:'请长辈用收据对账',result:'长辈把收据与原单并在一处，叔父在画押的纸上认下这笔银钱。旧仆留了副本。',status:'替你留好画押的副本',aidCredit:true},
    {label:'将遗物与账分开封存',result:'旧仆把收据交给长辈保管，将遗物另行收好，日后你想取哪一件都有处可找。',status:'替你单独收存父母遗物'}]},
  {title:'旧礼归谁',subject:0,letters:[
    '两家的庚帖既已交割，母亲又在柜里找出当年留下的一件绣帕，想问你可要留作寻常旧物。',
    '母亲按封存的文书清点出当年所赠的一件绣帕。文书里没有提要退还它，她便来问你的意思。'
  ],choices:[
    {label:'请母亲自己收用绣帕',result:'母亲把绣帕拆洗晾干，收进自己的妆奁，往后便照寻常家物用。',status:'收用了旧日绣帕',aidCredit:true},
    {label:'请母亲连旧物一并封好',result:'母亲给绣帕换了干净包布，与文书各自封好。这件事至此收了尾。',status:'收妥旧物和婚约文书'}]}
];
const CR_ORIGINS=FAMILY_STORIES.map(story=>story.origin);
const FAMILY_OLD_STORY={kin:['家中长辈','家中旧识'],title:'家里近况',
  letter:'家中长辈托旧识捎来问候，问往后可否照旧给你递信。',
  choices:[
    {label:'请旧识往后带信',result:'长辈回了信，往后的家书仍由旧识转送。',status:'替家中递送书信'},
    {label:'只在有事时来信',result:'长辈另留了口信，往后有正事才托旧识来宫门。',status:'只在有事时捎信',delay:2}]};
const FAMILY_AID={
  平民:{label:'请亲眷捎些盘缠',silver:5},
  商贾:{label:'请家里筹银 · 30 两',silver:30},
  小吏:{label:'请熟识的书吏指点份例簿',lead:true,repeat:{label:'请家里捎些用银 · 8 两',silver:8}},
  官员:{label:'请家里寄来旧藏字帖',book:'s3',repeat:{label:'请家里捎些用银 · 15 两',silver:15}},
  勋贵:{label:'请家里捎些银两',silver:12},
  宗室:{label:'请族亲送一件礼物 · 白玉如意',gift:'白玉如意'},
  旧档:{label:'请家里捎些用银 · 10 两',silver:10}
};
// 同一出身的亲眷各有门路。空位表示该亲眷没有可托寻的谱册。
const FAMILY_BOOK_CONTACTS=[
  ['n1','s1'],
  ['n3',null,'s1'],
  ['y1','n1'],
  ['s1','n1'],
  ['q2','n1','s3'],
  ['s1',null,'z1'],
  ['n1','h1']
];
const FAMILY_PROMOTION_GIFTS={
  平民:{silver:5},
  商贾:{silver:25},
  小吏:{gift:'青竹笔筒'},
  官员:{silver:8},
  勋贵:{gift:'雕花银香盒'},
  宗室:{gift:'白玉双鱼佩'},
  旧档:{silver:12}
};
const FAMILY_LETTER_COST=5;
const FAMILY_AID_GAP=6;

const FAMILY_FOLLOWUP_GAP=4;
const HEQIN_SECRET_VERSION=1, HEQIN_CONTACT_GAP=6, HEQIN_SECRET_ITEM='封缄毒药';
function heqinSecret(s){return s?.openingRoute?.id==='heqin'&&s.openingRoute.secretVersion===HEQIN_SECRET_VERSION}
function heqinFavorCap(s){return heqinSecret(s)?120:100}
function prepareHeqinFamily(s){
  const route=s.openingRoute;
  const old=s.familyHouse;
  if(heqinSecret(s)&&old?.secret===true)return;
  if(!heqinSecret(s)){
    route.secretVersion=HEQIN_SECRET_VERSION;
    s.protagonist.family='雁国遗族：父母殁于国破，兄长在逃';
    // 保留过往存档经历，不再派发与新身世冲突的旧家书任务。
    s.pending=(s.pending||[]).filter(p=>!heqinCharterTask(p,s));
    s.plots=(s.plots||[]).filter(p=>!heqinCharterTask({t:p?.title,next:p?.next||p?.goal},s));
    if(heqinCharterTask({t:s.nextStep},s))s.nextStep='';
    (s.recentConfirmedFacts??=[]).push('雁国已亡，宁妃父母亡故，唯兄长在逃；从今往后家书不得走明面。');
  }
  const brother=old?.people?.find(p=>p.role==='兄长');
  const idx=old?.people?.indexOf(brother)??-1;
  const legacy=(old?.mail||[]).filter(x=>idx>=0&&x.contact===idx&&x.arrived&&!x.rejected&&x.via==='secret')
    .map(x=>({...x,contact:0,legacy:true,read:true}));
  s.familyHouse={house:'雁国遗族',secret:true,people:[{role:'兄长',name:brother?.name||'闻人承安',
    identity:'流亡中的雁国王子',status:'行踪不定',affection:Number.isFinite(brother?.affection)?brother.affection:50}],mail:legacy};
}
function heqinCourier(s=state){
  return activePersonalMaids(s).filter(({id})=>servantEffectiveLoyalty(id,s)>=SERVANT_BOND.privateMail)
    .sort((a,b)=>servantEffectiveLoyalty(b.id,s)-servantEffectiveLoyalty(a.id,s))[0]?.id||'';
}
function heqinCompletedLines(s){
  const set=new Set((Array.isArray(s?.heqinCompletedLines)?s.heqinCompletedLines:[]).filter(id=>MAIN_LINE_IDS.includes(id)));
  if((s?.mainLine?.finished||s?.mainLine?.legacyFinished)&&MAIN_LINE_IDS.includes(s.mainLine.id))set.add(s.mainLine.id);
  return [...set];
}
function heqinContinueLine(s,id){
  if(s!==state||!heqinSecret(s)||s.openingRoute.unifiedDestiny||!(s.mainLine?.finished||s.mainLine?.legacyFinished)||!MAIN_LINE_IDS.includes(id))return false;
  const complete=heqinCompletedLines(s);
  if(complete.includes(id))return false;
  s.heqinCompletedLines=complete;
  if(!startMainLine(id,true))return false;
  // 改走第 2、3 道时，已发生的晋封仍可作为立威门槛的依据。
  if(id==='fan'){s.mainLine.rankBase=Math.min(s.mainLine.rankBase,rankScoreOf('妃'));mainLineSync()}
  return true;
}
function heqinFinaleStatus(s=state){
  if(!heqinSecret(s)||s.openingRoute.unifiedDestiny||s.familyHouse?.secret!==true)return null;
  const h=s.familyHouse,turn=Number(s.turn)||0;
  const completed=heqinCompletedLines(s),brother=Number(h.people[0]?.affection)||0;
  const last=Number.isInteger(h.lastSecretReply)?h.lastSecretReply:null;
  const contact=last!=null&&turn>=last&&turn-last<=HEQIN_CONTACT_GAP&&h.exposedAt==null;
  const item=(s.inventory||[]).find(it=>Number(it?.count)>0&&!it.displayed&&
    (it.heqinRelic===true||hiddenFormulaProduct(it.hiddenFormula)?.product?.kind==='death'));
  const unlocked=MAIN_LINE_IDS.every(id=>completed.includes(id));
  const favor=mlFavor(s);
  return {completed,brother,contact,item,unlocked,favor,exposed:h.exposedAt!=null,
    ready:unlocked&&favor>100&&brother>BOND_GATE.brother&&contact&&!!item&&!s.heqinFinale};
}
// 自拟预设只确立身世，不启动旧版和亲路线，也不让另一门家世接管家书。
function isYanPrincessBackground(p){
  return /^[ \t]*身份[：:][ \t]*雁国公主(?:[，,。；; \t]|$)/m.test(normalizeFamilyBackstory(p?.familyBackstory));
}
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
const CUSTOM_FAMILY_MISSING=/失散|失踪|(?:下落|去向)[不未](?:明|知)|[不未]知(?:所踪|去向|人在何处)|音讯全无|音信[断全]绝|杳无音信|生死[未不]明/;
// 双亲合写时，死讯只跟着同一分句里的双亲，不借用后面其他人的近况。
function customFamilyParentsDeath(text){
  return normalizeFamilyBackstory(text).split(/[。；;！？，,\n]/u).map(c=>c.trim()).find(c=>
    /(?:^|[：:])(?:我|幼时|年幼时|自幼|小时候)?(?:的)?(?:父母|双亲|父(?:亲|皇|王)?(?:与|和|、)母(?:亲|后)?)(?:幼时|早年|年幼时|小时候|当年|多年前|先后|相继|二人|双双|皆|均|都|俱|已|早|一同|同年|曾|于[^，。]{1,12}|在[^，。]{1,12}中){0,8}(?:死于|去世|身亡|丧生|遇难|殉国|亡故|已故|早逝|病逝|战死|双亡|同亡|俱亡|皆亡|皆故|过世|身故|病故|殁(?:于)?|不在人世|已死|亡于)/u.test(c))||'';
}
function customFamilyRoster(story,raw,playerName=''){
  const body=normalizeFamilyBackstory(story),rows=Array.isArray(raw)?raw.slice(0,24):[],taken=new Set([playerName]);
  const died=/(?:已故|亡故|早逝|亡于|死于|丧生|遇难|殉国|殁|去世|身亡|病逝|战死|双亡|同亡|俱亡|皆亡|不在人世|先后过世|病故|身故|已死)/;

  const alive=/(?:尚在世|仍在世|两人健在|双亲健在|健在|俱在世|一直在|仍任|现任|现居)/;
  const parentDeath=customFamilyParentsDeath(body);
  const relatives=ORIGIN_KIN.flatMap(([role,match])=>{
    const hits=[...body.matchAll(new RegExp(match.source,'g'))];
    const hit=hits.find(m=>!/(?:并无|没有|无|未有|不曾有)(?:亲生|其他|任何|兄弟|姐妹)?$/.test(body.slice(Math.max(0,m.index-6),m.index))&&
      !/^(?:皆无|一个也没有|均无)/.test(body.slice(m.index+m[0].length)));
    return hit?[{role,match,i:hit.index,word:hit[0]}]:[];
  }).sort((a,b)=>a.i-b.i);
  return relatives.slice(0,12).map(({role,match,i,word})=>{
    const after=body.slice(i),unbroken=after.split(/[。；\n]/,1)[0],segment=after.split(/[。；\n，,]/,1)[0];
    const sharedDeath=!!parentDeath&&/^(父亲|母亲)$/.test(role);
    const nextRelative=relatives.find(r=>r.i>i&&r.i<i+segment.length);
    const personal=nextRelative?segment.slice(0,nextRelative.i-i):segment;
    const ownOfDetail=!/^(父母|双亲|父兄|兄弟|姊妹|姐妹)$/.test(word);
    const later=relatives.find(r=>r.i>i&&r.i<i+unbroken.length);
    const shown=ownOfDetail?(later?unbroken.slice(0,later.i-i):unbroken).replace(/[，,、]+$/,''):segment;
    const status=sharedDeath?'已故':CUSTOM_FAMILY_MISSING.test(shown)?'下落未明':died.test(shown)?'已故':alive.test(shown)?'在世':'未记明';
    const row=rows.find(x=>x?.role===role&&typeof x.quote==='string'&&x.quote.length<=90&&body.includes(x.quote)&&match.test(x.quote));
    const valid=n=>typeof n==='string'&&/^\p{Script=Han}{2,5}$/u.test(n)&&!ORIGIN_KIN.some(([r,pattern])=>r===n||pattern.test(n))&&!/不详|未知|未载|无名/.test(n)&&!taken.has(n);
    const explicit=personal.match(/名(?:叫|为|唤|曰)?[「“]?([\p{Script=Han}]{2,5})[」”]?(?:$|[（(]|(?:曾|今|现)?任|为官|早逝|殉国|去世)/u)?.[1];
    const name=valid(explicit)?explicit:valid(row?.name)?row.name:'';
    if(name)taken.add(name);
    return {role,name,status,evidence:(sharedDeath?parentDeath:shown).slice(0,80)};
  });
}
function initCustomFamilyHouse(s){
  const p=s.protagonist,story=normalizeFamilyBackstory(p?.familyBackstory);
  if(!story)return false;
  const previous=s.familyHouse,yan=isYanPrincessBackground(p);
  const houseTitle=yan?'雁国遗族':/^门第[：:][ \t]*([^\n。；]+)/m.exec(story)?.[1]?.slice(0,24)||'自拟家世';
  p.family=houseTitle;p.origin=yan?'雁国公主':'自拟身世';
  const roster=p.openingFamilyRoster;delete p.openingFamilyRoster;
  if(previous?.customFamilyV===1){
    const parentDeath=customFamilyParentsDeath(story);
    if(parentDeath)for(const person of previous.people||[]){
      if(!/^(父亲|母亲)$/.test(person?.role)||person.status!=='未记明')continue;
      person.status='已故';person.evidence=parentDeath.slice(0,80);
      delete person.contactInquiry;delete person.contactFound;
    }
    prepareCustomFamilyContacts(previous);return true;
  }
  const archive=previous?.backgroundOnly?previous.archive:previous;
  s.familyHouse={house:houseTitle,backgroundOnly:true,customFamilyV:1,people:customFamilyRoster(story,roster,p.name),mail:[],
    ...(archive?{archive}:{})};
  prepareCustomFamilyContacts(s.familyHouse);
  return true;
}
function customFamilyContact(p){
  if(!p||p.status==='已故')return 'dead';
  if(p.contactFound===true)return 'private';
  if(p.status==='在世'&&!CUSTOM_FAMILY_MISSING.test(String(p.evidence||'')))return 'known';
  return 'unknown';
}
function prepareCustomFamilyContacts(h){
  if(!Array.isArray(h.mail))h.mail=[];
  // 家谱与通书使用同一个亲眷编号；旧档保留原姓名、近况及来往。
  for(const p of h.people||[])p.contactChannel=customFamilyContact(p);
}
function familyResidenceAvailable(s){
  return !heqinSecret(s)&&!s?.familyHouse?.backgroundOnly;
}
function initFamilyHouse(s){
  if(s?.openingRoute?.id==='heqin'){prepareHeqinFamily(s);return}
  if(initCustomFamilyHouse(s))return;
  const h=s.familyHouse;
  if(h&&Array.isArray(h.people)&&h.people.length){
    if(h.resolved&&!h.followup){
      const story=familyStory(h);
      const choice=story.choices[h.reply?.index];
      const old=h.people[story.subject??1];
      const actual=h.people[choice?.subject];
      if(actual&&actual!==old&&old?.status===choice.status){
        actual.status=old.status;
        old.status='';
      }
      prepareFamilyFollowup(h,s.turn||0);
    }
    prepareFamilyPeople(s);
    if(s.npcs?.[h.sister]&&!Object.hasOwn(FAMILY_SISTER_DRIVES,h.sisterDrive||''))h.sisterDrive=familySisterDriveOf(s.npcs[h.sister]);
    return;
  }
  const p=s.protagonist||{};
  const story=CR_ORIGINS.indexOf(p.origin);
  const def=familyStory({story});
  const house=CR_FAMILIES.find(f=>String(p.family||'').startsWith(f.k));
  s.familyHouse={house:house?.k||'旧档',story,letterAt:(Number(s.turn)||0)+1,
    people:def.kin.map(role=>({role,status:''}))};
  prepareFamilyPeople(s);
}
const FAMILY_MAIL_REQUESTS={letter:'只写家书',sister:'请族中姐妹入宫',silver:'请家中捎银',gift:'请家中捎违禁物'};
function prepareFamilyPeople(s){
  const h=s.familyHouse;
  const surname=s.openingRoute?.id==='heqin'?'闻人':String(s.protagonist.name||'').slice(0,1);
  if(s.openingRoute?.id==='heqin'){
    for(const role of ['父亲','母亲','兄长'])if(!h.people.some(p=>p.role===role))h.people.push({role,status:''});
  }
  const names={父亲:surname+'怀远',母亲:'沈静宜',生母:'许静宜',嫡母:'陆静宜',继母:'顾静宜',兄长:surname+'承安',家中长辈:surname+'怀谦',家中旧识:'周有信',舅母:'周静淑',姨母:'许静和',姑母:surname+'静慈'};
  const royal={父亲:'雁国国君',母亲:'雁国王后',兄长:'雁国王子'};
  for(const [i,p] of h.people.entries()){
    p.name=p.name||names[p.role]||(surname+(WORLD_LIB.givenNames[i]||'静安'));
    p.identity=p.identity||(s.openingRoute?.id==='heqin'&&royal[p.role])||p.role;
    if(!Number.isFinite(p.affection))p.affection=30;
  }
  if(!Array.isArray(h.mail))h.mail=[];
}
function familySecretRoute(){
  if(state.familyHouse?.courier)return state.familyHouse.courier;
  return activePersonalMaids().find(({id})=>servantEffectiveLoyalty(id)>=SERVANT_BOND.privateMail)?.id||'';
}
function familyInquiryCourier(){
  return activePersonalMaids().find(({id,sv})=>sv.status!=='已遣出'&&!servantMoleActive(id,state)&&
    servantEffectiveLoyalty(id,state)>=SERVANT_BOND.privateMail)?.id||'';
}
function familyInquiryBlocked(index){
  const h=state.familyHouse,p=h?.people?.[index];
  if(h?.customFamilyV!==1||customFamilyContact(p)!=='unknown')return '不需再打听这位亲眷。';
  if(p.contactInquiry)return '已经托人打听，等下一旬回话。';
  if(!familyInquiryCourier())return '须有一位忠诚至少 '+SERVANT_BOND.privateMail+' 的贴身侍女，才可托人寻信路。';
  return '';
}
function beginFamilyInquiry(index){
  if(familyInquiryBlocked(index))return false;
  const p=state.familyHouse.people[index];
  p.contactInquiry={courier:familyInquiryCourier(),due:(state.turn||0)+1};
  delete p.contactInquiryFailed;
  return true;
}
function tickCustomFamilyContacts(h,turn){
  for(const p of h.people||[]){
    const inquiry=p.contactInquiry;
    if(!inquiry||turn<inquiry.due)continue;
    delete p.contactInquiry;
    if(customFamilyContact(p)!=='unknown')continue;
    const active=activePersonalMaids().some(({id,sv})=>id===inquiry.courier&&sv.status!=='已遣出'&&
      !servantMoleActive(id,state)&&servantEffectiveLoyalty(id,state)>=SERVANT_BOND.privateMail);
    if(!active){p.contactInquiryFailed=true;continue}
    p.contactFound=true;p.contactChannel='private';
    chronicleAdd((p.name||p.role)+'的递信门路已打听到，可以托人私递家书。');
  }
  if(h.mail?.length)receiveFamilyMail(h,turn);
}
function familyMailBlocked(via,request,contact=null){
  const h=state.familyHouse;
  if(h?.customFamilyV===1){
    const p=h.people?.[contact],channel=customFamilyContact(p);
    if(!p)return '眼下没有能递家书的亲眷。';
    if(channel==='dead')return '这位亲眷已故，不能递信。';
    if(channel==='unknown')return '还不知如何联系这位亲眷，先托人打听。';
    if(request!=='letter')return '这条家书只通书问候，不接家族请托。';
    if(channel==='private'&&via!=='secret')return '这位亲眷目前只能托贴身侍女私递。';
    if(via==='secret'&&!familyInquiryCourier())return '暂没有能私递家书的贴身侍女。';
  }else if(h?.backgroundOnly)return '眼下没有能递家书的亲眷。';
  if(heqinSecret(state)){
    if(via!=='secret')return '此信只能托贴身侍女私递。';
    if(h.exposedAt!=null)return '密信已败露，往来断了。';
    if(!['letter','gift'].includes(request))return '兄长在逃，不能接这类请托。';
    if(!heqinCourier())return '须有一位忠诚至少 40 的贴身侍女，才能托人私递。';
    if(h.mail.some(m=>m.heqin&&!m.arrived&&!m.rejected))return '上一封密信尚未回，不再递第二封。';
    if(h.mail.some(m=>m.heqin&&m.sent===(state.turn||0)))return '本旬已递过一封密信。';
    if(request==='gift'&&h.people[0].affection<=BOND_GATE.brother)return `与兄长的好感超过 ${BOND_GATE.brother} 后，才可提这一桩请托。`;
    if(request==='gift'&&h.relicSent)return '兄长已捎来这一件东西。';
    return '';
  }
  if(via==='official'&&state.time?.xun!=='下旬')return '每月下旬方可按章递信。';
  if(via==='secret'&&h?.customFamilyV!==1&&!familySecretRoute())return '尚无门路。可托忠诚至少 '+SERVANT_BOND.privateMail+' 的贴身侍女，也可从家书中约定转寄人。';
  if(via==='official'&&request==='gift')return '违禁物只能托门路私递。';
  if(request==='sister'&&(h.sister||h.mail.some(m=>m.request==='sister'&&!m.arrived&&!m.rejected)))return '家中已有姐妹入宫或正在候选。';
  if(request!=='letter'&&h.mail.some(m=>m.request!=='letter'&&!m.arrived&&!m.rejected))return '已有一件家中请托在办。';
  if(request!=='letter'&&h.mail.some(m=>m.request!=='letter'&&!m.rejected&&(state.turn||0)-m.sent<FAMILY_AID_GAP))return '家中每隔六旬可应一件请托。';
  if(h.mail.some(m=>m.sent===(state.turn||0)&&!m.rejected))return '本旬已递过一封家书。';
  return '';
}
const FAMILY_SISTER_DRIVES={
  footing:'想凭自己的本事在宫里站稳，不愿每回遇事都借族姐的身份。',
  caution:'想先弄清宫里的分寸，保住自己和家里的退路，不轻易答应卷进争端。',
  ties:'愿与族姐照应，也想自己决定在宫里和谁来往，不把亲缘当人情债。'
};
function familySisterDriveOf(n){
  const traits=normalizePersona(n?.profile?.traits);
  for(const t of traits){
    if(/好胜|果决|清傲|孤傲|爽直|执拗/.test(t))return 'footing';
    if(/谨慎|隐忍|多疑|怯懦|机敏|坚忍/.test(t))return 'caution';
    if(/温厚|柔婉|细腻|风趣|圆滑|淡泊|大气/.test(t))return 'ties';
  }
  return 'ties';
}
function familySisterBrief(who,s=state){
  const h=s?.familyHouse,id=h?.sister,n=id&&s.npcs?.[id];
  if(!n||!who||![id,n.name,n.realName,npcLifeName(id,s)].includes(who))return null;
  const drive=FAMILY_SISTER_DRIVES[Object.hasOwn(FAMILY_SISTER_DRIVES,h.sisterDrive||'')?h.sisterDrive:familySisterDriveOf(n)];
  return {role:'主控的族妹',origin:'由家中举荐入宫，并非亲姐妹',drive};
}
function familySisterCue(who,s=state){
  const kin=familySisterBrief(who,s);if(!kin)return '';
  return '\n【族妹人设】这位是主控的族妹，由家中举荐入宫。她自己的打算：'+kin.drive+
    ' 若她当场开口，按她原有的性情、已有的共同经历和当下亲疏写出一个具体反应；不把她当普通初识妃嫔、传声筒或无条件盟友。亲缘只说明同族，不补儿时交情、家书或未见过的事。人前称呼按当下位份，私下可顾及亲缘，不必逢场就喊姐姐或聊家事。';
}
function syncFamilySisterFaction(s=state){
  const id=s.familyHouse?.sister;
  const npc=s.npcs?.[id];
  if(!npc||npc.dead)return;
  const own=protagonistFactionOf(s);
  for(const f of s.factions||[]){
    if(f!==own&&f.members?.includes(id))f.members=f.members.filter(n=>n!==id);
  }
  npc.faction=own?.name||'';
  if(own&&own.leader!==id&&!own.members?.includes(id))own.members=[id,...(own.members||[])].slice(0,12);
}
function admitFamilySister(h){
  const short=courtVacant(state,'采女')?'采女':'官女子',rank=rankWithGrade(short);
  const surname=state.openingRoute?.id==='heqin'?'闻人':String(state.protagonist.name||'').slice(0,1);
  const used=new Set([state.protagonist.name,...Object.values(state.npcs).map(n=>n.realName||n.name)]);
  const given=wlShuffle(WORLD_LIB.givenNames).find(n=>!used.has(surname+n));
  const realName=surname+(given||'清宁');
  const name=state.npcs[surname+short]?realName:surname+short;
  const traits=freshConsortPersona(),age=18;
  const npc={name,realName,rank,age,known:true,metAt:fmtTime(),faction:'',avatarCat:'consort',
    profile:{traits,biography:[{time:fmtTime(),text:'你的族妹，经家中举荐入宫。',src:'初识'}],impressions:{},recent:[],depth:'初识'},
    hidden:{对主控:'与你同族，入宫后愿与你彼此照应。'}};
  npc.avatar=giveAvatar(state,name,rank,traits,age,'consort');
  state.npcs[name]=npc;
  state.relationships[name]={type:'好感',value:30};
  state.npcMeets=state.npcMeets||{};
  state.npcMeets[name]=2;
  ensureNpcSkills(npc,name);
  ensureConsortVitality(name,npc,true);
  h.sister=name;
  h.sisterDrive=familySisterDriveOf(npc);
  syncFamilySisterFaction();
  chronicleAdd('族妹'+realName+'入宫，封'+courtLabel(rank,name)+'。');
  return realName+'已经入宫，封'+courtLabel(rank,name)+'。';
}
function receiveFamilyMail(h,turn){
  for(const m of h.mail){
    if(m.rejected||m.arrived||turn<m.due)continue;
    const person=h.people[m.contact];
    if(!person)continue;
    if(h.customFamilyV===1){
      const channel=customFamilyContact(person);
      const active=m.via!=='secret'||activePersonalMaids().some(({id,sv})=>id===m.courier&&sv.status!=='已遣出'&&
        !servantMoleActive(id,state)&&servantEffectiveLoyalty(id,state)>=SERVANT_BOND.privateMail);
      if(!active||m.request!=='letter'||!['known','private'].includes(channel)){
        m.rejected=true;m.arrived=true;m.reply='这封家书未能送达。';continue;
      }
      m.reply=m.via==='secret'?'来信已经收到。往后仍可循这条门路递信，不必在信封上题我的名字。也望你保重。':'来信已经收到。不知你在宫中住得可还习惯？若得空，再写几句话来。';
      m.arrived=true;continue;
    }
    if(h.secret){
      if(!m.heqin)continue;
      const courier=m.courier&&state.npcs?.[m.courier];
      const servant=m.courier&&servantOf(m.courier,state);
      if(h.exposedAt!=null||!courier||!servant||servant.status==='已遣出'||npcStoryExit(state,m.courier,courier)||
        servantMoleActive(m.courier,state)||servantEffectiveLoyalty(m.courier,state)<SERVANT_BOND.privateMail){
        m.rejected=true;m.arrived=true;m.reply='密信未能送达，往来已被察觉。';
        if(h.exposedAt==null){
          h.exposedAt=turn;
          npcLifeIssue('兄长','家族/密信','兄长密信败露，这条往来已断。');
        }
        continue;
      }
      const letters=['令仪，信到了。我还在。你不用每封都写平安，我认得你的字。','阿妹，收到你的信，我才敢睡个整觉。宫里若有不便，不必急着回我。','前夜梦见旧园里那株杏树。醒来想想，今年的花也该开过了。你若想家，就写给我。'];
      m.reply=letters[(h.replyCount||0)%letters.length];
      h.replyCount=(h.replyCount||0)+1;h.lastSecretReply=turn;
      person.affection=Math.min(100,person.affection+3);
      if(m.request==='gift'&&!h.relicSent){
        addToInventory([{name:HEQIN_SECRET_ITEM,count:1,src:'兄长私信',note:'剧情禁物 · 弑君命途',usable:false,pawnable:false,heqinRelic:true}]);
        h.relicSent=true;
        m.reply='你的意思我明白。东西已托人送到。至于用不用，哥哥不替你拿主意。';
      }
      m.arrived=true;continue;
    }
    let reply='信已收到。家中安好，望你在宫中也常保重。';
    if(m.request==='sister')reply=admitFamilySister(h);
    if(m.request==='silver')reply='托人捎来'+deliverFamilyAid({silver:30},h)+'，留着在宫中用。';
    if(m.request==='gift'){
      addToInventory([{name:'封缄毒药',count:1,src:'家里捎来',note:'家中夹带入宫的违禁物',usable:false,pawnable:false}]);
      reply='已托人把封缄毒药藏进你的行囊。';
    }
    person.affection=Math.min(100,person.affection+2);
    m.reply=reply;
    m.arrived=true;
  }
}
function familyArrivals(h=state.familyHouse){
  if(!h||(h.backgroundOnly&&(h.customFamilyV!==1||!h.mail?.length)))return [];
  const seen=new Set(palaceNoticeReceipts(state));
  return familyLetters(h).filter(({record})=>!record.resolved&&!record.reply&&!record.notified&&(state.turn||0)>=record.letterAt)
    .map(({key,record,story,text})=>({key,record,title:story.title,text,receipt:'family-letter:'+key+':'+record.letterAt}))
    .concat(h.mail.flatMap((m,i)=>m.arrived&&!m.rejected&&!m.read&&!m.notified
      ?[{index:i,record:m,title:(h.people[m.contact]?.name||'家中')+'来信',text:m.reply,
          receipt:'family-mail:'+i+':'+(m.sent??m.due??'')+':'+m.contact+':'+String(m.reply||'')}]:[]))
    .filter(a=>!seen.has(a.receipt));
}
function familyStory(h=state.familyHouse){return FAMILY_STORIES[h?.story]||FAMILY_OLD_STORY}
function prepareFamilyFollowup(h,turn){
  if(!h.resolved||h.followup||!FAMILY_FOLLOWUPS[h.story])return;
  const letterAt=Math.max((h.resolved.turn??turn)+FAMILY_FOLLOWUP_GAP,turn+1);
  h.followup={letterAt};
}
function noteFamilyPromotion(rank){
  const h=state.familyHouse;
  if(!h||h.secret||h.backgroundOnly||h.promotion)return;
  h.promotion={rank,...(state.courtTable?{label:rankWithoutGrade(courtLabel(rank))}:{}),letterAt:(state.turn||0)+1};
}
function familyPromotionLetter(h){
  const gift=FAMILY_PROMOTION_GIFTS[h.house]||FAMILY_PROMOTION_GIFTS.旧档;
  const item=familyAidText(gift);
  const sender=h.people[0].role;
  const rank=h.promotion.label||rankWithoutGrade(courtLabel(h.promotion.rank))||h.promotion.rank;
  const story={title:'晋封贺信',choices:[
    {label:'收下贺礼 · '+item,result:sender+'托人把'+item+'送进宫，又问了一句近来起居可好。',gift},
    {label:'回信致谢，请家里自留',result:sender+'收了你的回信，把贺礼留作家用，并另托宫门熟人留意你的来信。',aidCredit:true}
  ]};
  return {key:'promotion',record:h.promotion,story,text:sender+'听说你晋封'+rank+'，备了'+item+'。宫门的熟人只带了信来，等你回话再送东西。'};
}
function familyLetters(h=state.familyHouse){
  if(!h||h.secret||h.backgroundOnly)return [];
  const story=familyStory(h);
  const letters=[{key:'opening',record:h,story,text:story.letter}];
  const sequel=FAMILY_FOLLOWUPS[h.story];
  if(sequel&&h.followup)letters.push({key:'followup',record:h.followup,story:sequel,text:sequel.letters[h.reply?.index]||sequel.letters[0]});
  if(h.promotion)letters.push(familyPromotionLetter(h));
  return letters.sort((a,b)=>a.record.letterAt-b.record.letterAt);
}
function familyLetter(h=state.familyHouse,turn=state.turn||0){
  const letters=familyLetters(h);
  const delivered=letters.filter(letter=>turn>=letter.record.letterAt);
  return delivered.find(letter=>!letter.record.resolved)||delivered.at(-1)||letters[0];
}
function familyAidText(aid){
  if(aid.silver)return aid.silver+' 两银';
  if(aid.book)return libBook(aid.book).name;
  if(aid.gift)return aid.gift;
  return '份例簿的线索';
}
function deliverFamilyAid(aid,house){
  if(aid.silver)state.protagonist.silver=(Number(state.protagonist.silver)||0)+aid.silver;
  if(aid.book){
    const owned=libState(state).owned;
    if(!owned.includes(aid.book))owned.push(aid.book);
  }
  if(aid.gift)addToInventory([{name:aid.gift,src:'家里捎来',note:'亲眷相赠',usable:false,pawnable:true}]);
  if(aid.lead)house.lead=true;
  return familyAidText(aid);
}
function familyAid(h=state.familyHouse){
  const aid=FAMILY_AID[h.house]||FAMILY_AID.旧档;
  if(aid.lead&&h.lead)return aid.repeat;
  if(aid.book&&state.library?.owned?.includes(aid.book))return aid.repeat;
  return aid;
}
function familyAidCost(h=state.familyHouse){return h.aidCredit?0:FAMILY_LETTER_COST}
function replyFamilyLetter(index,visit=false,key){
  const h=state.familyHouse,turn=state.turn||0;
  const letter=familyLetter(h,turn);
  if(!letter||(key&&letter.key!==key))return false;
  const {record,story}=letter;
  const choice=story.choices[index];
  if(!record||record.reply||record.resolved||turn<record.letterAt||!choice)return false;
  const energy=visit?OUTINGS.family.cost:FAMILY_LETTER_COST,silver=choice.silver||0;
  if(state.energy<energy||Number(state.protagonist.silver||0)<silver)return false;
  state.energy-=energy;
  if(silver)state.protagonist.silver-=silver;
  record.reply={index,turn,via:visit?'回府':'回信',due:turn+(visit?0:1)};
  if(visit)tickFamilyHouse();
  return true;
}
function familyContactBook(index,h=state.familyHouse){
  const id=FAMILY_BOOK_CONTACTS[h.story]?.[index];
  return id&&!state.library?.owned?.includes(id)?libBook(id):null;
}
function askFamilyAid(contact=null){
  const h=state.familyHouse,turn=state.turn||0;
  if(!h?.resolved||h.secret||h.backgroundOnly||h.request||turn<h.aidAt)return false;
  const cost=familyAidCost(h);
  const book=contact===null?null:familyContactBook(contact,h);
  const person=h.people[contact];
  if(contact!==null&&(!person||!book))return false;
  if(state.energy<cost||(book&&Number(state.protagonist.silver||0)<book.copy))return false;
  state.energy-=cost;
  if(Number(h.aidCredit)>1)h.aidCredit=Number(h.aidCredit)-1;
  else delete h.aidCredit;
  if(book){
    state.protagonist.silver-=book.copy;
    h.request={due:turn+1,contact,paid:book.copy,aid:{book:book.id}};
  }else h.request={due:turn+1,aid:familyAid(h)};
  return true;
}
function tickFamilyHouse(){
  const h=state.familyHouse,turn=state.turn||0;
  if(!h)return '';
  if(h.customFamilyV===1){tickCustomFamilyContacts(h,turn);return ''}
  if(h.backgroundOnly)return '';
  if(h.secret){receiveFamilyMail(h,turn);return '';}
  const news=[];
  for(const {record,story} of familyLetters(h)){
    if(record.reply&&!record.resolved&&turn>=record.reply.due){
      const choice=story.choices[record.reply.index];
      const person=h.people[choice.subject??story.subject??1];
      if(person&&choice.status)person.status=choice.status;
      if(person&&/转寄|转送|递送/.test(choice.status||''))h.courier=person.name;
      if(record.reply.via==='回信')h.mail.push({contact:choice.subject??story.subject??1,arrived:true,reply:choice.result});
      record.resolved={turn,text:choice.result};
      if(record===h){
        h.aidAt=turn+(choice.delay||0);
        prepareFamilyFollowup(h,turn);
      }
      if(choice.gift)deliverFamilyAid(choice.gift,h);
      if(choice.aidCredit)h.aidCredit=(Number(h.aidCredit)||0)+1;
      chronicleAdd('家书·'+story.title+'：'+choice.result);
      if(record.reply.via==='回信')news.push('家里回了信');
    }else if(!record.reply&&turn===record.letterAt){
      news.push('新家书 · '+story.title);
    }
  }
  if(h.request&&turn>=h.request.due){
    const {aid,contact,paid}=h.request;
    const sender=h.people[contact];
    const name=sender?.role||'家里';
    const duplicate=sender&&aid.book&&state.library?.owned?.includes(aid.book);
    const text=duplicate?paid+' 两书钱':deliverFamilyAid(aid,h);
    const message=name+(duplicate?'退回':'捎来')+text;
    if(duplicate)state.protagonist.silver=(Number(state.protagonist.silver)||0)+paid;
    if(sender)sender.lastAid=message;
    h.lastAid=text;
    h.mail.push({contact:contact??0,arrived:true,reply:message+'。'});
    h.aidAt=turn+FAMILY_AID_GAP;
    delete h.request;
    chronicleAdd(message+'。');
    news.push(message);
  }
  receiveFamilyMail(h,turn);
  return news.join(' · ');
}
// 帝设供模型把握人物，不预定主控受宠、初见或剧情结局。
// 旧存档只在整段仍与出厂文字相同时补足相处方式，手写或改过的帝设一字不动。
const EMPEROR_AFFECTION={
  循礼护短:'欣赏有人当面说清自己的难处。动心后爱把闲时分给对方，邀她一同看旧案，偏盼她偶尔只为见他而来。吃味时礼数格外周全。吵过才肯承认，自己有时拿规矩挡了真话。',
  惜才务实:'容易被专注做事的模样吸引，常留一道自己也解不开的难题等她来。吃味时偏要亲手替她做。习惯一听委屈就忙着想办法，怕她嫌他无趣，碰壁后才笨拙地坐下听她说完。',
  笑里藏锋:'遇到敢接他玩笑又会反将一军的人便惦记，攒下趣事想先逗她笑。醋意也能说成笑话，最怕真心被当成戏言。玩笑伤人时会收声，独处才肯把那句真话重说一遍。',
  避嫌留灯:'会为一个肯陪他静静读书的人留出身边的地方。吃醋反倒主动让路，怕一开口就成了旨意。若退让伤了人，私下肯承认想留她，等她自己选。',
  迟来的公道:'对敢纠正他的人日渐挂心，私下会把还没拿定的事先说给她听。介意时容易把话说重，最怕她从此只肯称是。求和时会重提自己说错的那句话，改口后也等得起她的气消。',
  好辩服输:'一场尽兴的争论比恭维更令他心动。独处爱念出书里他不服的那一段，盼她来驳。吃味时连别人的趣话都要挑错。最怕她不愿再辩，理亏肯认，想念却常绕远才说。',
  一诺千金:'容易记挂认真对待小约定的人。亲近后会郑重地约一件微不足道的乐事，盼她也主动约他。失落时不再提下回。自己爽约先赔不是，把何时再见的决定留给她，绝不逼她应允。',
  菀菀类卿:'相似会引他靠近，真正舍不得的却可能是眼前人与旧人不同的地方。吃味时问得极淡。若记错她的喜好，最怕她笑着迁就，笨拙地重问她本人的意思。别凭空添旧人的生平。',
  高岭之花:'欣赏不一味迎合的人。想见她时常备好一个正经理由，等事情说完却舍不得散。吃味时忽然改用全称，怕她亲近的只是天子。若误伤了她，愿亲自登门，认错时比平日更简短。',
  暴戾昏君:'既贪恋有人不怕他，又受不了对方不把他放在眼里。吃味嘴快，最怕温存全是惧意。想和好常先找个拙劣借口，话出口才察觉自己在求人。她的畏惧与退让都不能算作爱意。'
};
function emperorPreset(name,desc,temper,traits,court,people,boundary){
  const format=person=>['人格：'+temper,'特质：'+traits,'处事：'+court,'待人：'+person,'忌讳：'+boundary].join('\n');
  return {name,desc,legacyText:format(people),text:format(people+'私下相处：'+EMPEROR_AFFECTION[name])};
}
const COURT_PERSONAS=[
  emperorPreset('循礼护短','肯护人，但不愿给谁开私例。','沉稳谨慎，重礼法和先例；护短也不愿当众偏袒。','记性好，爱读律例与旧案；认准的规矩不轻改。','肯为难处补订规矩，既定规则尽量对各宫一体施行。','照顾亲近的人时不张扬；有人因此为难，愿意听明白再改。','拿私情逼他破例，或借他的照顾在外头逞势。'),
  emperorPreset('惜才务实','愿听实话，赏谁看谁真把事办成。','务实，有耐心听细节，不爱听场面话。','爱看营造图册，常问经手人；闲时也喜欢拆看精巧器物怎么做。','先问事情卡在哪里，赏罚按经手人的实绩，不让上头的人全占功。','看重肯指出难处的人；遇到自己不会的事，也肯请教。','借私交替亲眷求差，以及把出了力的人名字抹掉。'),
  emperorPreset('笑里藏锋','善用玩笑解围，碰到底线反而话少。','言谈轻松，观察人很细；生气时反而不爱开口。','善即兴联句，记得别人讲过的笑话；在人多时比独处健谈。','常用玩笑给人台阶，但真不悦时会收住话，按规矩处理。','喜欢有分寸的机敏；不会因对方一时犯窘就轻看对方。','借玩笑揭人短处，或把三两句闲谈当成他的承诺。'),
  emperorPreset('避嫌留灯','亲近也守分寸，怕自己的偏爱反叫人为难。','克制，顾忌亲疏之分被旁人利用；越在意，越不愿在人前显出来。','爱在夜里读闲书，烦闷也很少诉苦；信得过的人少，不习惯让人等他。','在众人面前尽量按例，私下才问当事人愿不愿意。','肯听别人拒绝，也肯调整自己的照拂方式；越亲近越怕连累。','拿私话在外朝招摇，或借他的声势抬高身价。'),
  emperorPreset('迟来的公道','断事容易下得急，认错时肯当众更正。','判断快，认错慢；不好意思说软话，心里却记得欠过谁。','习惯亲自核案卷，喜静；开口道歉不容易，补救的事倒肯做到底。','发现冤屈会撤掉错误的处置；公开说错的话，也愿公开澄清。','不善口头赔罪，习惯先补实在的损失；不替对方决定是否原谅。','仗着身份替受委屈的人表态，或拿传闻硬充实据。'),
  emperorPreset('好辩服输','爱辩，也认别人论得比他好。','好学好辩，欣赏论据胜过顺从；争得认真，认输倒干脆。','常在书页上批注，爱下棋复盘；喜欢能把话聊深的人。','追问缘由，能被实据说服；事关大体，容得臣下在席上有异议。','愿和见解不同的人往来；碰到只会顺着他说话的，便转为客套。','拿虚话恭维，或驳不过道理就拿身份压人。'),
  emperorPreset('一诺千金','重约定，看一个人先看小事守不守信。','耐心，记得自己和旁人答应过的事；看着好说话，心里分得清谁靠得住。','爱抄旧谱，书借给谁都记得；小事也守时，不爱临时变卦。','看重事前交代与事后兑现；有变故，提前明说比遮掩好。','信任积得慢，失信后也看后续行为，不因一次求情就翻篇。','拿旁人来遮掩自己的失约。')
];
const EMP_PRESETS=[
  emperorPreset('菀菀类卿','念旧寡言，容易把相似误作亲近。','寡言冷肃，念旧，最怕自己把眼前人与旧人混在一起。','爱修旧物，独处时反而耐心；越在意越不说，常用添衣、问药一类小事表达。','平日守礼，碰到旧人旧物则未必能公事公断。','容易因熟悉的神态和习惯对人放下戒备，也容易把旧人的喜好套给旁人。','不喜旁人擅动旧物，或拿他的念旧来邀宠。'),
  emperorPreset('高岭之花','端方冷淡，亲疏有别，礼数不减。','自持寡言，对亲近与权力都很警觉；私下比朝堂上更能听不同意见。','早起习字，案上爱留空；不常许诺，许下的事通常亲自盯着办。','勤政，重条理，不以私下亲疏改动明面的赏罚。','不轻易敞开心事，尊重有主见且懂分寸的人；照拂多在行事上，少有甜言。','借宠徇私、拿人作比较、套问私事。'),
  emperorPreset('暴戾昏君','喜怒难测，容易用赏罚试人。','敏感多疑，耐性短，受冒犯时易迁怒；对亲近的人仍有很强的控制欲。','爱骑射宴饮，兴致来得快也去得快；不愿在人前露怯，独处常难安眠。','赏罚随心情摆动，重场面多于实情，厌恶被旁人约束。','容易把亲近变成试探，对投其所好的人也不轻信；对方越退让，他越容易得寸进尺。','被当众比较、逼他表态，或有人不问他的意思就替他作主。'),
  ...COURT_PERSONAS
];
const CR_SKILLNAME={'琴':'琴艺','棋':'棋艺','书':'书法','画':'画艺','歌':'歌艺','舞':'舞艺','女红':'女红','医术':'医术','莳花':'莳花','香道':'香道','骑射':'骑射','烹饪':'烹饪'};
const pick=a=>a[Math.floor(Math.random()*a.length)];
const pickN=(a,n)=>{const c=a.slice(),o=[];while(o.length<n&&c.length)o.push(c.splice(Math.floor(Math.random()*c.length),1)[0]);return o};
const cr={}; // 当前捏人数据
let _crNameDeck=[];
function crDrawName(){ // 全名牌堆：连续掷不会撞名，掷完一轮才重洗
  if(!_crNameDeck.length){
    const deck=[];
    for(const s of CR_SURNAMES)for(const g of CR_GIVEN)if(s&&g)deck.push(s+g);
    _crNameDeck=wlShuffle(deck);
  }
  return _crNameDeck.pop();
}
function crRollName(){cr.name=crDrawName()}
function crRollAge(){cr.age=15+Math.floor(Math.random()*4)} // 15—18：只在档内记录，不再让玩家挑
function crRollFamily(){cr.family=Math.floor(Math.random()*CR_FAMILIES.length)}
function crRollOrigin(){cr.origin=pick(CR_ORIGINS)}
const CR_ATTR_BASE=60,CR_ATTR_POINTS=10; // 体质／才华／外貌各 60 起，另给 10 点自由分配
const CR_SKILL_POINTS=40,CR_SKILL_STEP=5,CR_SKILL_MAX=2; // 才艺：除骑射、烹饪外至多两门，共 40 点，每次 ±5
function crAllocSpent(){return ['体质','才华','外貌'].reduce((n,k)=>n+Math.max(0,(Number(cr.attrs&&cr.attrs[k])||CR_ATTR_BASE)-CR_ATTR_BASE),0)}
function crSkillSpent(){return Object.keys(cr.skills||{}).reduce((n,k)=>n+(Number(cr.skills[k])||0),0)}
function crSkillCount(){return Object.keys(cr.skills||{}).filter(k=>(Number(cr.skills[k])||0)>0).length}
function crRollAttrs(){
  const fam=CR_FAMILIES[cr.family]||CR_FAMILIES[0];
  cr.attrs={'体质':CR_ATTR_BASE,'才华':CR_ATTR_BASE,'外貌':CR_ATTR_BASE,'忌惮':Number(fam.fear)||5};
  cr.constitutionBase=CR_ATTR_BASE;
  syncPregRate(cr.attrs);
}
function crRollSkills(){cr.skills={}} // 才艺由玩家加点：至多两门、共 40 点
function crRollAll(){crRollName();crRollAge();crRollFamily();crRollOrigin();crRollAttrs();crRollSkills()}
/* NPC 才艺：用于“求师”。太医必有医术、姑姑宫女必有女红，妃嫔则在十艺里随机一二门。
   旧档与模型新建人物缺此字段时，按名讳哈希稳定补齐，读音一致、重载不变。 */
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
function renderCreator(){
  const row=(k,v,dice,extra)=>`<div class="cr-row"><span class="cr-k">${k}</span><div class="cr-v">${v}</div>${extra||''}<button class="cr-dice" onclick="Game.rollCreator('${dice}')">⟳</button></div>`;
  const left=CR_ATTR_POINTS-crAllocSpent();
  const leftSkill=CR_SKILL_POINTS-crSkillSpent();
  const step=(k)=>{
    const v=Number(cr.attrs[k])||CR_ATTR_BASE;
    const canAdd=left>0&&v<CR_ATTR_BASE+CR_ATTR_POINTS;
    const label=k==='才华'?'慧心':k;
    return `<span class="cr-alloc-item">${label}<button class="cr-step" onclick="Game.crAttrStep('${k}',-1)" ${v<=CR_ATTR_BASE?'disabled':''} aria-label="${label}减一点">−</button><b>${v}</b><button class="cr-step" onclick="Game.crAttrStep('${k}',1)" ${canAdd?'':'disabled'} aria-label="${label}加一点">＋</button></span>`;
  };
  const skillStep=(k)=>{
    const v=Number(cr.skills[k])||0;
    const canAdd=leftSkill>0&&v<CR_SKILL_POINTS&&(v>0||crSkillCount()<CR_SKILL_MAX);
    return `<span class="cr-skill-item">${CR_SKILLNAME[k]||k}<button class="cr-step" onclick="Game.crSkillStep('${k}',-1)" ${v<=0?'disabled':''} aria-label="${CR_SKILLNAME[k]||k}减五点">−</button><b>${v}</b><button class="cr-step" onclick="Game.crSkillStep('${k}',1)" ${canAdd?'':'disabled'} aria-label="${CR_SKILLNAME[k]||k}加五点">＋</button></span>`;
  };
  $('#createBody').innerHTML=
    row('姓名',`<input value="${escAttr(cr.name)}" maxlength="8" onchange="Game.crSetName(this.value)">`,'name')+
    `<div class="cr-row"><span class="cr-k">头像</span><div class="cr-v">${playerAvatarHtml('cr-player-avatar',true)}</div></div>`+
    `<div class="cr-row"><span class="cr-k">属性</span><div class="cr-v">
      <div class="cr-alloc num">${step('体质')}${step('才华')}${step('外貌')}</div>
      <div class="cr-note num">可分配 ${left} 点 · 孕率 ${cr.attrs['孕率']}（体质一半）· 忌惮 ${cr.attrs['忌惮']}（家世所定）</div>
    </div></div>`+
    `<div class="cr-row"><span class="cr-k">才艺</span><div class="cr-v">
      <div class="cr-skills num">${ART_SKILLS.map(skillStep).join('')}</div>
      <div class="cr-note num">至多两门 · 共 ${CR_SKILL_POINTS} 点 · 余 ${leftSkill} 点（每次 5 点）</div>
    </div></div>`;
}
function empPresetChips(taId){
  return `<div class="cr-presets"><span class="cr-presets-k">预设人设</span><div class="cr-chips">${
    EMP_PRESETS.map((p,i)=>`<button type="button" class="cr-chip emp-preset" data-i="${i}" title="${escAttr(p.desc)}" onclick="Game.applyEmpPreset(${i},'${taId}')">${esc(p.name)}${taId==='crEmpPersona'?`<span>${esc(p.desc)}</span>`:''}</button>`).join('')
  }</div><div class="cr-note" id="${taId}PresetNote">选一份帝设，可自行删改</div></div>`;
}
function syncEmpPresets(taId){ // 预设按钮高亮：文本与某段预设完全一致时点亮
  const ta=$('#'+taId);if(!ta)return;
  const val=ta.value.trim(),idx=EMP_PRESETS.findIndex(p=>p.text===val);
  const box=ta.closest('.cr-emp');
  if(box)box.querySelectorAll('.emp-preset').forEach(b=>b.classList.toggle('on',Number(b.dataset.i)===idx));
  const note=$('#'+taId+'PresetNote');
  if(note)note.textContent=idx>=0?EMP_PRESETS[idx].desc:'选一份帝设，可自行删改';
}
function filterText(t){ // 正文过滤：去 emoji / markdown 残留
  return String(t||'')
    .replace(/```[a-z]*\n?|```/g,'').replace(/`|\*\*/g,'')
    .replace(/[\u{1F000}-\u{1FAFF}\u{1FC00}-\u{1FFFD}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu,'')
    .trim();
}
function trimDialogueFiller(text){
  const original=String(text||'').trim();
  const lead=/^((?:[（(][^）)]*[）)]\s*)*)(?:(?:我|本宫|本官|朕|哀家|奴婢|奴才|臣妾|嫔妾|老奴)\s*)?(?:不问别的[，,。；;]\s*)?(?:(?:就|只|且|来|只想|想|只是来)问|请问)(?:你|您|娘娘|陛下)?(?:这|个)?一句\s*(?:[，,：:。！？!?；;…—]+\s*|$)/u;
  const removeLead=s=>s.replace(lead,'$1');
  if(/[「『“"]/.test(original))return removeLead(original).trim(); // 引语中的话不动
  const delay=/^(?:这件事|这事|这话|此事|眼下)?[，,]?\s*(?:是)?\s*(?:先|暂且|暂时)?(?:不答|不作答|不表态|不回话|压下来|缓一缓|等等|等一等)[，,、\s]*(?:还是|抑或)\s*(?:先|暂且|暂时)?(?:不答|不作答|不表态|不回话|压下来|缓一缓|等等|等一等)[？?]?$/u;
  return removeLead(original).split(/(?<=[。！？!?；;])\s*/u)
    .map(s=>removeLead(s).replace(/([，,])\s*(?:只|就)问(?:你)?(?:这)?一句([：:，,])\s*(?=[\p{L}\p{N}])/gu,
      (_match,left,right)=>/[：:]/.test(right)?'：':left))
    .filter(s=>!delay.test(s)).join('').trim();
}
// 短窗外最多补四组原话。相邻不等于答应，不把问句、意向或旧候选升级为事实。
function sceneEarlierExchanges(lines,windowSize){
  const end=lines.length-windowSize;
  if(end<=0)return '';
  const rows=[];
  let next='';
  for(let i=end-1;i>=Math.max(0,end-36)&&rows.length<4;i--){
    const l=lines[i];
    if(l.who==='me'){next=String(l.text||'').slice(-80);continue}
    if(l.who!=='npc'||l.rumor||!l.name)continue;
    const text=String(l.text||'').slice(-80);
    if(text&&(next||/[？?]/.test(text))){
      rows.unshift([l.name,text,next]);
      next='';
    }
  }
  return rows.length?'\n【更早原话：发言人、原话、随后玩家输入（空缺看下文，不等于同意）】'+JSON.stringify(rows):'';
}

// 只检查同一人一整句重复发问或原地许诺。新事实、动作、转述、多人回应不整轮重写。
function sceneEcho(ctx,p,parts,choice){
  const sc=p.scene;
  if(!sc||parts?.length!==1||parts[0].type!=='say'||p.narrative||sc.skillTest||sc.npcRumor||
    p.giftFollowup||p.proxyTransfer||p.allyVisit||p.taskUpdates?.length||p.changes?.length||Object.keys(p.statePatch||{}).length)return '';
  const speaker=parts[0].who||sc.who||ctx.who;
  if(!sameNpcName(speaker,ctx.who)||ctx.wantWho||/再说|再讲|重复|复述|接着聊|继续聊|闲聊|再问一遍/.test(choice))return '';
  function key(line){
    const s=line.trim().replace(/^(?:娘娘|小主|陛下)[，, ]*/,'');
    if(s.length>64||/[「」“”（）]|[。！？!?；;]./.test(s))return '';
    const question=/[？?]$/.test(s);
    if(!question&&!/^(?:奴婢|奴才|老奴|本宫|我|臣妾|朕)?(?:这就|马上|即刻|立刻|现在就)/.test(s))return '';
    const body=s.replace(/[，,？?。！! ]/g,'')
      .replace(/^(?:要|该|应)?(?:把|将)/,'').replace(/(?:要|该|应)(?=交|给|送|递|放|取|请)/g,'')
      .replace(/(?:究竟|到底|请问|敢问)/g,'').replace(/(?:这就|马上|即刻|立刻|现在就)/,'即刻').replace(/何人|哪一?位/g,'谁')
      .replace(/什么时候|几时/g,'何时').replace(/哪里|哪儿/g,'何处').replace(/(?:呢|呀|啊)$/,'');
    return body.length>=4?(question?'问':'诺')+body:'';
  }
  const target=key(parts[0].text);
  if(!target)return '';
  for(const l of (ctx.lines||[]).slice(-14).reverse()){
    if(l.who!=='npc'||l.rumor||!l.name||!sameNpcName(l.name,speaker))continue;
    const prev=String(l.text||'').replace(/（[^（）]*）/g,'').split(/(?<=[。！？!?；;])/u);
    if(prev.some(s=>key(s)===target))return parts[0].text;
    if(target.startsWith('诺'))break;
  }
  return '';
}
// 对照已经演出的事实，不把衣袖、眼神和换一种问法当成新结果。
function scenePaceProtected(choice){
  return /再(?:说|讲|念|问)(?:一遍|一次)|复述|重复|接着聊|继续聊|闲聊|只想聊|(?:先不谈|换个话题)|(?:此事|这事).{0,5}(?:且缓|先搁|不办)|不(?:必|用)再说/.test(String(choice||''));
}
function scenePaceRequested(choice){
  return /(?:现在|当场|这就|眼下|请你|你且).{0,8}(?:拿|呈|交|递|取|查|问|办|定|开|放|收|还|去做)|(?:由你|你自己).{0,5}(?:拿主意|决定|去办)/.test(String(choice||''));
}
function scenePaceEffect(p){
  const sc=p?.scene||{};
  return !!(sc.skillTest||sc.npcRumor||p?.giftFollowup||p?.proxyTransfer||p?.allyVisit||p?.residenceMove||p?.taskUpdates?.length||
    p?.changes?.length||Object.keys(p?.statePatch||{}).length);
}
function scenePaceText(s){
  return String(s||'').normalize('NFKC').trim()
    .replace(/^(?:小主|娘娘|陛下|姐姐|妹妹)[，, ]*/,'')
    .replace(/究竟|到底|请问|敢问/g,'').replace(/什么时候|几时/g,'何时')
    .replace(/哪一?位|何人/g,'谁').replace(/哪里|哪儿/g,'何处')
    .replace(/(?:呢|呀|啊)[。！？!?]*$/,'').replace(/[^\p{L}\p{N}]/gu,'');
}
function scenePaceSimilar(a,b){
  const questions=/[？?]$/.test(a.trim())&&/[？?]$/.test(b.trim());
  a=scenePaceText(a);b=scenePaceText(b);
  if(questions){
    // 处置式里语气助词可以落在宾语之前或动词之前，不因此算成新问题。
    const stem=t=>t.replace(/^(?:要|该|应)?(?:把|将)/,'')
      .replace(/(?:要|该|应)(?=交|给|送|递|放|取|请|交代)/g,'');
    if(stem(a).length>=5&&stem(a)===stem(b))return true;
  }
  if(Math.min(a.length,b.length)<5)return false;
  if(a===b)return true;
  const qualification=t=>/(?:若|倘|如有|要是|有空|得空|未必|尚未|也许|原定|改日|不能|不肯|不愿|不再)/.test(t);
  if(qualification(a)!==qualification(b))return false;
  // Retain new names, dates, conditions and negations unless essentially the entire thought repeats.
  if(Math.min(a.length,b.length)<9||Math.abs(a.length-b.length)>4||/[不未没无莫]/.test(a)!==/[不未没无莫]/.test(b))return false;
  if(a.slice(-4)!==b.slice(-4)&&a.slice(0,4)!==b.slice(0,4))return false;
  const pairs=t=>new Set(Array.from({length:t.length-1},(_,i)=>t.slice(i,i+2)));
  const x=pairs(a),y=pairs(b),hit=[...x].filter(k=>y.has(k)).length;
  return 2*hit/(x.size+y.size)>=.79;
}
function scenePaceIssue(ctx,p,parts,choice,{asked=false}={}){
  if(!ctx||ctx.wantWho||scenePaceProtected(choice)||scenePaceEffect(p))return '';
  const sc=p?.scene||{},speaker=sc.who||ctx.who;
  const split=t=>String(t||'').split(/(?<=[。！？!?；;])\s*/u).map(s=>s.trim()).filter(Boolean);
  const cosmetic=t=>/袖口|衣角|抬眼|垂眼|低头|垂首|抬眸|瞥|笑意|声音|声线|理平|站定|又.{0,6}(?:等|候|站)|仍.{0,6}(?:等|候|立|站|端)|垂手|眼光/.test(t)&&
    !/交给|递给|收[了下回]|翻开|出示|走[出进]|进来|取来|交到|落印|摆回|放回|抽出|起身告退/.test(t);
  const stalling=t=>/^(?:[我她他]|奴婢|奴才|本宫|朕)?(?:还是|也只|只好|便|就|先|暂且|再|且|还得|只能){0,4}(?:等等|等一等|等些时候|等回话|等上头|候着|稍候|缓一缓|改日再说|日后再说|容(?:我|奴婢)想想|回头再说|这就去办|这便去办|尚须再议|此事再议)[。！？…]*$/.test(t.trim());
  const rows=[];
  for(const l of (ctx.lines||[]).slice(-20)){
    if(l.rumor||!['npc','narr'].includes(l.who))continue;
    const npc=l.who==='npc';
    for(const t of split(npc?String(l.text||'').replace(/（[^（）]*）/g,''):l.text))
      rows.push({type:npc?'say':'narr',who:npc?l.name||ctx.who:'',text:t});
    if(npc)for(const m of String(l.text||'').matchAll(/（([^（）]+)）/g))rows.push({type:'act',who:l.name||ctx.who,text:m[1]});
  }
  const current=Array.isArray(parts)&&parts.length?[...parts]:sc.line?[{type:'say',who:speaker,text:sc.line}]:[];
  if(p?.narrative)current.push({type:'narr',text:p.narrative});
  if(!current.length||current.some(x=>x.type==='quote'))return '';
  const statements=current.flatMap(x=>split(x.text).map(text=>({type:x.type,who:x.who||speaker,text})));
  const same=r=>rows.some(old=>old.type===r.type&&(r.type==='narr'||sameNpcName(old.who,r.who))&&scenePaceSimilar(old.text,r.text));
  const onlyStall=statements.every(r=>r.type==='say'?stalling(r.text):cosmetic(r.text)||same(r));
  // 第一次具体延后依然可以是合理回应；重复空等或有明确待办/已答条件时才纠正。
  if(onlyStall&&(asked||rows.some(r=>r.type==='say'&&stalling(r.text))))return '还在空等或重复许诺';
  if(statements.some(r=>r.type==='say'&&same(r))&&statements.every(r=>same(r)||r.type==='say'&&stalling(r.text)||r.type!=='say'&&cosmetic(r.text)))
    return '对白在重复已说过的意思，没有新的答复';
  return '';
}
function scenePaceHold(){
  // 给界面一个停顿提示，不制造人物原话，更不进入结算。
  return {narrative:'',scene:{state:'ongoing',parts:[]},options:[],todo:[],changes:[],statePatch:{}};
}

function trimNpcSpeech(text,seen=new Set()){ // 去掉套话和同一说话人逐字复述的长句
  const trimmed=trimDialogueFiller(text);
  if(/[「『“"]/.test(trimmed))return trimmed;
  const sentences=trimmed.split(/(?<=[。！？!?；;])(?=[^。！？!?；;])/u);
  return sentences.filter(sentence=>{
    const key=sentence.normalize('NFKC').replace(/\s+/g,'').replace(/[。!;]+$/,'');
    if(key.length<8)return true; // 保留自然的催促、应声和有意反复的短语
    if(seen.has(key))return false;
    seen.add(key);
    return true;
  }).join('').trim();
}
function completeNpcSpeech(text){ // 只补已明确结束的台词段；不改字句、动作或已有标点。
  return String(text||'').split(/\r?\n/).map(line=>{
    const t=line.trim();
    if(!t)return '';
    const tail=t.match(/[」』”’）\]"']+$/)?.[0]||'';
    const body=tail?t.slice(0,-tail.length):t;
    if(/[。！？!?…—.!；;：:，,、]$/.test(body)||!/[\p{L}\p{N}]$/u.test(body))return t;
    const mark=/(?:么|吗|可好|何妨|如何|可否|可有|为何|是不是|成不成|行不行|是不是这样)$/.test(body)?'？':'。';
    // 引语/括号是原文，补在整个话句末尾，不改引语本身。
    return t+mark;
  }).join('');
}
function fixEmperorMention(t){ // 人物台词里第三人称提到天子：一律称“陛下”（叙述仍称“帝”）；避开皇帝/先帝/帝京等固定词
  return String(t||'').replace(/(^|[^皇先])帝(?=[问说道命让看赐召在已曾要会不也都又便就正还却竟可未没亲自身跟前所之的])/g,'$1陛下');
}
function npcKind(who,npc){ // 粗略分类：妃（六宫）/医（太医院）/其他
  if(/太医|院判|医官|御医|林守拙|秦狰/.test(`${who} ${npc?.rank||''}`))return '医';
  if(/皇帝|皇上|陛下|帝|皇后|太后|贵妃|贵嫔|妃$|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|嫔$|贵人|美人|才人|宝林|常在|选侍|答应|更衣|采女|官女子/.test(who))return '妃';
  return '其他';
}
function clamp01_100(v){return Math.max(0,Math.min(100,Math.round(v)))}
/* 属性归一：交际／手段已撤，威望并入忌惮；孕率恒等于体质的一半，随体质自动走 */
function syncPregRate(at){
  if(!at||typeof at!=='object')return at;
  at['孕率']=Math.max(0,Math.round((Number(at['体质'])||0)/2));
  return at;
}
function sanitizeAttrs(at){
  if(!at||typeof at!=='object')return at;
  delete at['交际'];delete at['手段'];
  if(at['威望']!=null){
    at['忌惮']=clamp01_100(Math.round(((Number(at['忌惮'])||0)+(Number(at['威望'])||0))/2));
    delete at['威望'];
  }
  if(at['忌惮']==null)at['忌惮']=5;
  if(at['才华']==null)at['才华']=55;
  if(at['外貌']==null)at['外貌']=55;
  if(at['体质']==null)at['体质']=55;
  syncPregRate(at);
  return at;
}
function cleanPatchAttrs(at){ // 回写用：只清理旧键，不给补默认值——否则局部补丁会把未提及的属性冲成默认
  if(!at||typeof at!=='object')return at;
  delete at['才华'];delete at['慧心']; // 慧心只从实际修习和阅览结算
  delete at['交际'];delete at['手段'];delete at['孕率'];
  if(at['威望']!=null){
    const cur=(state&&state.protagonist&&state.protagonist.attributes)||{};
    const base=(at['忌惮']!=null?at['忌惮']:cur['忌惮']);
    at['忌惮']=clamp01_100(Math.round(((Number(base)||0)+(Number(at['威望'])||0))/2));
    delete at['威望'];
  }
  return at;
}
function clampStateAttrs(){ // 整块回写后兜底：才华可过百、其余夹 0—100，气血不越根基
  const p=state&&state.protagonist;if(!p||!p.attributes)return;
  const at=p.attributes;
  at['才华']=Math.max(0,Math.min(999,Math.round(Number(at['才华'])||0)));
  for(const k of ['体质','外貌'])at[k]=clamp01_100(Number(at[k])||0);
  if(state.butterflyEnd?.id!=='poison')at['忌惮']=clamp01_100(Number(at['忌惮'])||0);
  const base=Number(p.constitutionBase)||0;
  if(base>0)at['体质']=Math.min(at['体质'],base);
  syncPregRate(at);
}
const ATTR3=['外貌','才华','体质']; // 可分配的三项；忌惮随家世与行事单记
function setPath(obj,path,val){
  const ks=path.split('.');let o=obj;
  for(let i=0;i<ks.length-1;i++){if(o[ks[i]]==null||typeof o[ks[i]]!=='object')o[ks[i]]={};o=o[ks[i]]}
  o[ks[ks.length-1]]=val;
}
function getPath(obj,path){
  const ks=path.split('.');let o=obj;
  for(const k of ks){if(o==null||typeof o!=='object')return undefined;o=o[k]}
  return o;
}
function mergeDeep(target,src){ // 模型偶尔把嵌套对象整块写进 statePatch：合并而非替换，避免丢掉未提及的字段
  for(const k in src){
    if(k==='__proto__'||k==='constructor'||k==='prototype')continue;
    const v=src[k],cur=target[k];
    if(v&&typeof v==='object'&&!Array.isArray(v)&&cur&&typeof cur==='object'&&!Array.isArray(cur))mergeDeep(cur,v);
    else if(v!==undefined)target[k]=v;
  }
  return target;
}
function toCN(n){n=Number(n)||0;if(n<10)return'一二三四五六七八九'[n-1]||String(n);if(n<20)return'十'+(n%10?'一二三四五六七八九'[n%10-1]:'');return Math.floor(n/10)+'十'+(n%10?'一二三四五六七八九'[n%10-1]:'')}
function xunNoOf(turn){return (Number(turn)||0)+1} // 存档 turn=已完成旬数（从 0 起），展示给玩家/模型时统一 +1
function xunNo(){return xunNoOf(state&&state.turn)}
function fmtTime(t){t=t||state.time;return `${t.era}${toCN(t.year)}年·${MONTHS[t.month]||t.month+'月'}${displayedXun(t)}`}
function chronicleAdd(text){ // 大事记：持续记录里程碑；同一条不重复，最多留 160 条
  if(!state||!text)return;
  const t=String(text).replace(/\s+/g,' ').trim().slice(0,200);
  if(!t)return;
  if(!Array.isArray(state.chronicle)){state.chronicle=[];state.chronicleLegacy=true;} // 旧档首次追加：保留原静态沿革
  const last=state.chronicle[state.chronicle.length-1];
  if(last&&String(last.text||'')===t)return;
  state.chronicle.push({time:fmtTime(),text:t});
  if(state.chronicle.length>160)state.chronicle=state.chronicle.slice(-160);
}
// 宫务纪事只记玩家已经遇见的具体事项，不把关键词当成新的剧情触发器。
function courtChronicleTopic(row){
  if(!row||row.rumor||row.schemeId||row.spyLeverage||row.proxyGift)return null;
  const title=String(row.title||pendText(row)||'').trim().slice(0,80);
  if(!title||title.length<6||!(BOOKKEEPING_RE.test(title)||/(?:彩线|绢帛|份例|领用|库房|账房|月例|俸银).{0,12}(?:账|亏空|短缺|核查|冒领)/.test(title)))return null;
  const key=title.replace(/[《》「」『』\s：:·、，。！？]/g,'');
  const subject=title.match(/彩线|绢帛|份例|领用|库房|账房|月例|俸银/)?.[0]||'';
  return {key,title,subject};
}
function courtChronicleEntry(s,topic){
  return topic&&(s?.chronicle||[]).find(x=>x?.courtTopic===topic.key);
}
function rememberCourtScene(s,topic,note,status='seen'){
  if(!topic||!s?.time)return false;
  let entries=s.chronicle;
  if(!Array.isArray(entries)){entries=s.chronicle=[];s.chronicleLegacy=true;}
  const index=entries.findIndex(e=>e?.courtTopic===topic.key);
  const old=entries[index],line=String(note||'').replace(/\s+/g,' ').trim().slice(0,120);
  if(old&&(status==='seen'||old.courtStatus==='done'||old.courtStatus==='closed'||(old.courtStatus===status&&old.courtNote===line)))return false;
  const time=fmtTime(s.time);
  const label={seen:'已发生',progress:'有进展',done:'已办结',closed:'已结案'}[status];
  if(!label)return false;
  if(index>=0)entries.splice(index,1);
  entries.push({time,firstTime:old?.firstTime||time,text:'「'+topic.title+'」'+label+'。'+line,courtTopic:topic.key,courtStatus:status,courtNote:line});
  if(entries.length>160)s.chronicle=entries.slice(-160);
  return true;
}
function courtTopicForScene(s,visible){
  const text=String(visible||'').slice(0,1500);
  const list=[...(s.pending||[]),...(s.plots||[])].map(courtChronicleTopic).filter(Boolean);
  const topics=[...new Map(list.map(t=>[t.key,t])).values()];
  const exact=topics.filter(t=>text.includes(t.title));
  if(exact.length===1)return exact[0];
  if(exact.length)return null;
  const matching=topics.filter(t=>t.subject&&text.includes(t.subject)&&/旧账|账|份例|亏空|短.{0,7}(?:束|匹|两)|冒领/.test(text));
  // Only use a subject alias when it is concrete and identifies exactly one tracked matter.
  return matching.length===1&&/彩线|绢帛/.test(matching[0].subject)?matching[0]:null;
}
function recallCourtScenes(s){
  for(const row of [...(s.pending||[]),...(s.plots||[])]){
    const t=courtChronicleTopic(row),note=String(row.work?.note||row.note||'');
    if(!t||courtChronicleEntry(s,t)||!note)continue;
    const finished=/^(?:已办结|已完成|已作废)$/.test(row.stage||'');
    // Migrate only notes that describe a witnessed event, not plans or next steps.
    if(!finished&&!/(?:奉例|捧册|持册|来问|你答|你当面|合册回去)/.test(note))continue;
    rememberCourtScene(s,t,note.split('；').filter(Boolean).at(-1),finished?(row.stage==='已作废'?'closed':'done'):'seen');
  }
}
function courtAlreadyShown(row,s=state){return !!courtChronicleEntry(s,courtChronicleTopic(row))}
function npcMemoryAdd(who,text){ // NPC 事件记忆账：此人与主控之间具体的、可翻的旧账（恩怨、许诺、当众得失）
  if(!state||!who||!text)return;
  const n=(state.npcs||{})[who];
  if(!n)return; // 只记在册人物
  if(!Array.isArray(n.memories))n.memories=[];
  const entry={turn:state.turn,xun:fmtTime(),text:String(text).slice(0,80)};
  if(n.memories.some(m=>m&&m.text===entry.text))return; // 同款不重复
  n.memories.push(entry);
  if(n.memories.length>10)n.memories=n.memories.slice(-10);
}

/* ============================================================ 隐秘与把柄（信息差经济）
   每个在册人物藏着 1—2 条秘密；查证线交付、读心笺、交底可让主控 learn；
   已掌握的把柄是对话里的硬通货（暗示、交易、要挟、当众抖出），use 后即公开、不再是把柄。 */
const SECRET_POOL=[
  {kind:'把柄',fit:['机敏','圆滑','好胜'],text:'入宫前家里曾托人改动过{w}的生辰帖，为合一句吉谶——改帖的牙人如今还在京里'},
  {kind:'把柄',fit:['谨慎','多疑','隐忍'],text:'{w}宫里三年前没了一个小太监，对外说病故，卷宗上写的却是"暴亡"，当夜正是{w}当值'},
  {kind:'把柄',fit:['机敏','大气','果决'],text:'{w}曾替母家递过一封信出宫，走的是宫里小太监的路子；那太监后来被发落去了浣衣局，至今不敢翻案'},
  {kind:'把柄',fit:['柔婉','清傲','孤傲'],text:'{w}那份"风寒"病档其实是避宠装病——太医院的脉案与她宫里煎的药，药性对不上'},
  {kind:'把柄',fit:['温厚','柔婉','细腻'],text:'{w}与一位太医往来过密，早过了问诊该有的分寸，有人撞见过那太医从角门进出'},
  {kind:'把柄',fit:['执拗','坚忍','多疑'],text:'{w}暗地查过先皇后病故的旧档，抄了半本带走——宫里忌讳私录中宫病档'},
  {kind:'把柄',fit:['圆滑','风趣','大气'],text:'{w}收过宫外递进来的东西，回礼走的是赏戏班子的账——戏班的班主是她家旧人'},
  {kind:'把柄',fit:['骄矜','孤傲','好胜'],text:'{w}殿上挂的那副"御赐"的字其实是她自仿的——真迹被她拿去换了东西'},
  {kind:'把柄',fit:['多疑','谨慎','细腻'],text:'{w}身边最得用的嬷嬷手里攥着她早年一封不该留的信——主仆情分，其实是互相拴着'},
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
const EMPEROR_ID_RE=/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家|帝)$/; // 帝的称谓键：身份闸与归一都用
function isEmperorInSave(s,who){
  const name=String(who||'').trim();
  return !!name&&(EMPEROR_ID_RE.test(name)||s?.world?.emperor?.name===name||s?.relationships?.[name]?.type==='宠爱');
}
const SECRET_POOL_EMPEROR=[ // 帝专用：潜邸旧事、心病与忌讳——妃嫔池的「入宫/份例/请脉」口吻不配帝王身份
  {kind:'旧事',text:'{w}登基前在东宫蛰伏了七年，最信不过的就是身边人递的好话——潜邸的旧仆如今只剩一个还在御前'},
  {kind:'旧事',text:'{w}继位那年冬天病过一场，太医院的脉案锁在御前，连太后都只许看摘要'},
  {kind:'隐私',text:'{w}每月朔望独自在奉先殿坐半日，不许人跟——不是先皇后忌辰，没人知道那是什么日子'},
  {kind:'隐私',text:'{w}枕下压着一枚磨旧的铜钱，是潜邸时一位旧人留下的；那旧人的名字，如今宫里没人敢提'}
];
function secretAddS(s,who,text,kind){ // 新立一条秘密（s 可为任意存档对象；全局态走 secretAdd）
  if(!s||!who||!text)return null;
  s.secrets=Array.isArray(s.secrets)?s.secrets:[];
  s.secretSeq=(Number(s.secretSeq)||0)+1;
  const sec={id:'sec'+s.secretSeq,who:String(who).slice(0,20),text:String(text).slice(0,90),kind:['把柄','隐私','旧事'].includes(kind)?kind:'隐私',learned:false,used:false,born:fmtTime(s.time)};
  s.secrets.push(sec);
  return sec;
}
function secretAdd(who,text,kind){return secretAddS(state,who,text,kind)}
function secretAssignS(s,who,traits,force){ // 给一个人物从牌库挑 1—2 条合性情的秘密（幂等：一人只发一次，force 跳检）；帝走专用池
  if(!s)return;
  s.secrets=Array.isArray(s.secrets)?s.secrets:[];
  if(!force&&s.secrets.some(x=>x.who===who))return;
  const tr=Array.isArray(traits)?traits:[];
  const isEmp=isEmperorInSave(s,who);
  const src=isEmp?SECRET_POOL_EMPEROR:SECRET_POOL;
  const fit=src.filter(x=>!tr.length||!x.fit||x.fit.some(f=>tr.includes(f)));
  const pool=(fit.length>=2?fit:src).slice();
  const n=1+(Math.random()<0.35?1:0),picks=[];
  while(picks.length<n&&pool.length)picks.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  for(const p of picks)secretAddS(s,who,p.text.split('{w}').join(who),p.kind);
}
function secretAssign(who,traits){secretAssignS(state,who,traits)}
function playerOwnSecret(x,s=state){
  return !!x&&(!x.holder||['主控','player',s?.protagonist?.name].includes(x.holder));
}
function secretLearn(ref){ // 主控掌握一条秘密：按 id，或按 who 取此人最早未掌握的一条
  if(!state||!Array.isArray(state.secrets))return null;
  const s=state.secrets.find(x=>x.id===ref&&playerOwnSecret(x))||state.secrets.find(x=>x.who===ref&&playerOwnSecret(x)&&!x.learned);
  if(!s||s.learned)return s||null;
  s.learned=true;
  toast(`掌握了${s.who}的一条${s.kind}`,3200);
  chronicleAdd(`掌握了${s.who}的一条${s.kind}`);
  return s;
}
function secretUse(id){
  if(!state||!Array.isArray(state.secrets))return;
  const s=state.secrets.find(x=>x.id===id&&playerOwnSecret(x)&&x.learned&&!x.used);
  if(!s)return;
  s.used=true;
  npcMemoryAdd(s.who,`把柄被抖了出来：${s.text.slice(0,36)}`);
  chronicleAdd(`抖出了${s.who}的隐秘：${s.text.slice(0,40)}`);
}
function secretsKnownOf(who){return ((state&&state.secrets)||[]).filter(s=>s.who===who&&playerOwnSecret(s)&&s.learned)}
let toastHoldUntil=0; // 新得物品的提示要看完：这段时间里别的寒暄提示不许覆盖它
function toast(msg,ms=2200){const el=$('#toast');el.textContent=msg;el.classList.add('on');clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('on'),ms)}
/* ============================================================ 世界书库（本地随机开局）
   开局不再让模型现写整座后宫：从本库抽取朝代、帝后、宫册、派系与皇嗣，
   前端一次组装成完整存档，再交给模型承接第一旬。 */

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

/* ============================================================ 宫人（自己宫里的当差人）
   宫人账挂在 npcs.<id>.servant；state.servantIds 只排次序；protagonist.maids 是派生名单。
   好感、差事、内鬼都由前端结算，模型只演言行。 */
const SERVANT_JOBS={
  贴身:{cap:2,skill:'',label:'贴身'},
  掌事:{cap:1,skill:'掌事',label:'掌事'},
  膳食:{cap:2,skill:'膳食',label:'膳食'},
  守门:{cap:2,skill:'',label:'守门'},
  针线:{cap:1,skill:'针线',label:'针线'},
  闲差:{cap:99,skill:'',label:'闲差'}
};
const SERVANT_JOB_ORDER=['贴身','掌事','膳食','守门','针线','闲差'];
const SERVANT_BOND={ordinary:20,dowry:40,disaffected:10,safeFloor:15,capable:15,privateMail:40};
function servantTier(v){
  const n=Number(v)||0;
  return n>=55?'死忠':n>=35?'尽心':n>=SERVANT_BOND.safeFloor?'安分':n>=SERVANT_BOND.disaffected?'敷衍':'离心';
}
function servantRows(s=state){
  return (((s&&s.servantIds)||[]).map(id=>{
    const n=s.npcs&&s.npcs[id],sv=n&&n.servant;
    return sv&&sv.status!=='已遣出'?{id,n,sv}:null;
  })).filter(Boolean);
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
function setServantAffinity(id,value,s=state){
  const sv=servantOf(id,s);
  if(!sv)return null;
  const rs=s.relationships||(s.relationships={}),prev=rs[id];
  const bond=clamp01_100(value);
  rs[id]={...(prev&&typeof prev==='object'?prev:{}),type:'好感',value:bond};
  if(bond>=SERVANT_BOND.disaffected&&!sv.mole)sv.warn='';
  return bond;
}
function mergeServantAffinity(s,id,alreadyUnified){
  const n=s.npcs[id],sv=n.servant,rs=s.relationships||(s.relationships={});
  for(const alias of [n.name,n.realName]){
    if(!alias||alias===id||Object.hasOwn(s.npcs,alias)||!Object.hasOwn(rs,alias))continue;
    if(!Object.hasOwn(rs,id))rs[id]=rs[alias];
    delete rs[alias];
  }
  const current=servantNumericAffinity(rs[id]),old=servantNumericAffinity(sv.loyalty);
  const start=servantStartingAffinity(sv);
  // Explicit old values are progress, not seed stats. Keep the better of the two.
  // Only pre-unification saves missing loyalty but carrying affinity need the old repair floor.
  const legacyFallback=current===null?start:(servantIsDowry(sv)?70:50);
  const bond=alreadyUnified?(current??old??start):Math.max(current??0,old??legacyFallback);
  setServantAffinity(id,bond,s);
  delete sv.loyalty;
}
function repairCombinedServantFallout(s){
  const rows=servantRows(s);
  const affected=rows.filter(({id,n,sv})=>{
    if(!sv.mole||sv.mole.known||sv.mole.exposed||sv.loyaltyFalloutChecked)return false;
    const baseline=servantIsDowry(sv)?70:50;
    if((servantNumericAffinity(sv.loyalty)??baseline)!==baseline)return false;
    const rs=s.relationships||{}, raw=rs[id]??rs[n.name]??rs[n.realName];
    const value=Number((raw&&typeof raw==='object'?raw.value:raw)??0);
    // Only match the old automatic mole warning alongside a low merged affinity.
    return value<15&&/近来与别宫的人走得近，问起来只说不上来。$/.test(sv.warn||'');
  });
  if(affected.length<3||affected.length*2<rows.length)return;
  for(const {id,sv} of affected){
    sv.mole=null;sv.warn='';sv.loyaltyFalloutChecked=true;
    if(s.servantMeta?.insider===id)s.servantMeta.insider='';
  }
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
const SERVANT_DUTY_INFO={
  贴身:'照应起居、帮忙递话；本宫暗查优先问贴身侍女，信得过的也可托递私信。',
  掌事:'顺带照看本宫库房。有人在职，全宫忠诚 +5；擅长掌事的人在职时改为 +10。卸任即失效，不改好感。',
  膳食:'可在小厨房请当差的宫女代做，每旬一次；擅长膳食者做得更精。',
  守门:'无人当值时，访客照常进入剧情；有人当值就先通报，由你决定见不见。',
  针线:'由擅长针线的宫女当值时，每次手作绣品少耗 3 点精力。'
};
function servantJobs(sv){
  return [...new Set([sv?.job,...(Array.isArray(sv?.extraJobs)?sv.extraJobs:[])])]
    .filter(job=>job!=='闲差'&&Object.hasOwn(SERVANT_JOBS,job)&&(job!=='贴身'||sv.role==='maid'));
}
function servantHasJob(sv,job){return job==='闲差'?!servantJobs(sv).length:servantJobs(sv).includes(job)}
function servantJobLabel(sv){return servantJobs(sv).join('、')||'闲差'}
function servantWriteJobs(sv,jobs){
  const [first,...rest]=jobs;
  sv.job=first||'闲差';
  if(rest.length)sv.extraJobs=rest;
  else delete sv.extraJobs;
}
function servantGateReporter(s=state){
  const guard=servantRows(s).filter(({id,n,sv})=>!npcStoryExit(s,id,n)&&servantHasJob(sv,'守门'))
    .sort((a,b)=>servantAffinity(b.id,s)-servantAffinity(a.id,s))[0];
  return guard?(guard.n.name||guard.id):'';
}
function activePersonalMaids(s=state){
  return servantRows(s).filter(({id,n,sv})=>sv.role==='maid'&&servantHasJob(sv,'贴身')&&!npcStoryExit(s,id,n));
}
function servantDutyQualified(row,job,s=state){
  const {id,sv,n}=row;
  if(npcStoryExit(s,id,n)||sv.status==='已遣出')return false;
  if(job==='贴身')return sv.role==='maid'&&servantEffectiveLoyalty(id,s)>=SERVANT_BOND.privateMail;
  if(job==='掌事')return servantJobFit(sv,job);
  if(job==='膳食')return sv.role==='maid'&&sv.skill==='膳食';
  if(job==='针线')return sv.role==='maid'&&servantJobFit(sv,job);
  return servantJobFit(sv,job);
}
function servantJobCount(job,s=state){
  return servantRows(s).filter(r=>!npcStoryExit(s,r.id,r.n)&&servantHasJob(r.sv,job)).length;
}
function stewardLoyaltyBonus(s=state){
  const active=servantRows(s).filter(({id,n,sv})=>servantHasJob(sv,'掌事')&&!npcStoryExit(s,id,n));
  return active.some(r=>servantDutyQualified(r,'掌事',s))?10:active.length?5:0;
}
function servantEffectiveLoyalty(id,s=state,bonus=stewardLoyaltyBonus(s)){
  const sv=servantOf(id,s),base=servantAffinity(id,s);
  return clamp01_100(base+(sv&&s?.servantIds?.includes(id)&&sv.status!=='已遣出'&&!npcStoryExit(s,id,s.npcs?.[id])?bonus:0));
}
function servantVisibleWarning(id,s=state){
  const sv=servantOf(id,s);
  return sv&&(servantMoleActive(id,s)||servantBribeEligible(id,s))?sv.warn||'':'';
}
function servantPoolUsed(s=state){
  const used=new Set();
  for(const {sv} of servantRows(s))if(sv.poolId)used.add(sv.poolId);
  return used;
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
    ...(dowry?{dowry:true}:{}),origin:dowry?'从府中随你入宫的陪嫁侍女':entry.origin,lore:0,warn:'',mood:'',
    story:dowry?`入宫前已在你身边侍奉，最熟的是${entry.skill||'照应起居'}。她也有自己在意的人和事。`:entry.story,
    wisdom:servantWisdomValue({poolId:entry.id,origin:entry.origin}),want:entry.want,fear:entry.fear,secret:dowry?'入宫那日，她把从前留用的小物件悄悄带来了，未同旁人提起。':entry.secret,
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
function servantOpeningSeeds(rank,usedNames,withDowry=true){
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
    const dowry=withDowry&&role==='maid'&&(taken['贴身']||0)<SERVANT_JOBS['贴身'].cap;
    const sv=servantRecord(entry,{since:0,dowry});
    if(dowry){sv.job='贴身';taken['贴身']=(taken['贴身']||0)+1}
    else sv.job=servantAutoJob(sv,taken,role==='matron');
    seeds.push({entry,sv,name,role});
  }
  return seeds;
}
function servantMatchEntry(name,role,usedPools){
  const pool=(typeof SERVANT_LIB!=='undefined'?SERVANT_LIB:[]).filter(e=>e.role===role);
  if(!pool.length)return null;
  const exact=pool.find(e=>e.name===name&&!usedPools.has(e.id));
  if(exact)return exact;
  const free=pool.filter(e=>!usedPools.has(e.id));
  return free.length?wlPick(free):wlPick(pool);
}
function syncServantMaids(s=state){
  if(!s||!s.protagonist)return;
  s.protagonist.maids=servantRows(s).filter(r=>r.sv.role==='maid').sort((a,b)=>
    Number(servantHasJob(b.sv,'贴身'))-Number(servantHasJob(a.sv,'贴身'))).map(r=>r.n.name||r.id);
}
function ensureServants(s){
  if(!s||typeof s!=='object')return;
  s.npcs=s.npcs||{};s.protagonist=s.protagonist||{};
  s.servantMeta=s.servantMeta&&typeof s.servantMeta==='object'?s.servantMeta:{};
  const alreadyUnified=s.servantMeta.affinityUnified===true;
  s.servantIds=Array.isArray(s.servantIds)?[...new Set(s.servantIds.filter(id=>s.npcs[id]))]:[];
  const usedPools=new Set();
  for(const id of s.servantIds){const sv=servantOf(id,s);if(sv&&sv.poolId)usedPools.add(sv.poolId)}
  const maids=Array.isArray(s.protagonist.maids)?s.protagonist.maids:[];
  const names=new Set(s.servantIds);
  const candidates=[];
  for(const id in s.npcs){
    const n=s.npcs[id]||{};
    if(n.servant?.skill==='传话'){
      n.servant.skill='';
      if(typeof n.servant.story==='string')n.servant.story=n.servant.story.replace('最熟的是传话。','平日帮你照应起居。');
    } // 已取消的专长不再从旧档带回
    if(names.has(id))continue;
    if(n.servant&&n.servant.status==='已遣出')continue; // 发落过的不再自动收回名册
    const rank=String(n.rank||'');
    if(n.servant||maids.includes(id)||maids.includes(n.name)||(!s.servantIds.length&&/^(宫女|掌事姑姑|嬷嬷|太监)$/.test(rank)))candidates.push(id);
  }
  if(!s.servantIds.length&&!candidates.length){ // 极端旧档：连配属宫人都没有，按当前位份补一队
    const seeds=servantOpeningSeeds(s.protagonist.rank||'',new Set(Object.keys(s.npcs)),false);
    for(const seed of seeds){
      s.npcs[seed.name]={known:false,metAt:fmtTime(s.time),name:seed.name,realName:'',
        rank:seed.role==='eunuch'?'太监':seed.role==='matron'?'掌事姑姑':'宫女',faction:'',
        age:wlInt(seed.entry.age[0],seed.entry.age[1]),
        profile:{traits:seed.entry.traits,biography:[],impressions:{},recent:[],depth:'初识'},
        hidden:{真实性情:seed.entry.traits.join('，'),对主控:'刚到本宫当差，且看主子待下人如何'}};
      s.npcs[seed.name].servant=seed.sv;
      s.servantIds.push(seed.name);
      usedPools.add(seed.sv.poolId);
    }
  }
  const taken={};
  for(const id of s.servantIds)for(const job of servantJobs(servantOf(id,s)))taken[job]=(taken[job]||0)+1;
  for(const id of candidates){
    const n=s.npcs[id];if(!n)continue;
    const rank=String(n.rank||'');
    const role=/太监/.test(rank)?'eunuch':(/嬷嬷|姑姑/.test(rank)?'matron':'maid');
    if(n.servant){s.servantIds.push(id);if(n.servant.poolId)usedPools.add(n.servant.poolId);continue}
    const entry=servantMatchEntry(id,role,usedPools);
    if(!entry)continue;
    usedPools.add(entry.id);
    const sv=servantRecord(entry,{since:0,legacy:true});
    sv.job=servantAutoJob(sv,taken,role==='matron'&&!taken['掌事']);
    n.servant=sv;
    s.servantIds.push(id);
  }
  for(const id of s.servantIds){
    const n=s.npcs[id];if(!n||!n.servant)continue;
    const sv=n.servant;
    sv.role=sv.role||(/太监/.test(n.rank||'')?'eunuch':(/嬷嬷|姑姑/.test(n.rank||'')?'matron':'maid'));
    servantWriteJobs(sv,servantJobs(sv));
    if(sv.skill==='守门')sv.skill='照应';
    if(sv.poolId==='sv-26'&&sv.skill==='账目')sv.skill='掌事';
    if(sv.poolId==='sv-27'&&sv.skill==='针线')sv.stewardSkill=true;
    sv.wisdom=servantWisdomValue(sv,id);
    sv.lore=Math.max(0,Math.min(3,Math.round(Number(sv.lore)||0)));
    if(sv.mole&&typeof sv.mole!=='object')sv.mole=null;
    if(sv.status!=='已遣出')sv.status='在册';
  }
  const filled={};
  for(const {sv} of servantRows(s)){
    servantWriteJobs(sv,servantJobs(sv).filter(job=>{
      if((filled[job]||0)>=SERVANT_JOBS[job].cap)return false;
      filled[job]=(filled[job]||0)+1;return true;
    }));
  }
  if(!alreadyUnified)repairCombinedServantFallout(s);
  for(const id of s.servantIds)if(servantOf(id,s))mergeServantAffinity(s,id,alreadyUnified);
  s.servantMeta.affinityUnified=true;
  syncServantMaids(s);
}
function servantQuotaSync(){ // 晋位后补人：只补不裁，超编留给玩家自己发落
  if(!state)return [];
  state.npcs=state.npcs||{};
  state.servantIds=Array.isArray(state.servantIds)?state.servantIds:[];
  const quota=servantQuota(state.protagonist&&state.protagonist.rank);
  const cur=servantRows().length;
  if(cur>=quota)return [];
  const usedNames=new Set(Object.keys(state.npcs||{}));
  const usedPools=servantPoolUsed();
  const taken={};
  for(const {sv} of servantRows())for(const job of servantJobs(sv))taken[job]=(taken[job]||0)+1;
  const hasEunuch=servantRows().some(r=>r.sv.role==='eunuch');
  const hasMatron=servantRows().some(r=>r.sv.role==='matron');
  const added=[];
  for(let i=cur;i<quota;i++){
    let role='maid';
    if(!hasMatron&&i===cur)role='matron';
    else if(!hasEunuch&&quota>=5&&i===cur+1)role='eunuch';
    const entry=servantDrawEntry(role,usedNames,usedPools);
    if(!entry)break;
    usedPools.add(entry.id);
    let name=entry.name;
    if(usedNames.has(name)){
      const extra=['小','阿','儿','子'];
      let k=0;
      do{name=entry.name+extra[k++%extra.length]}while(usedNames.has(name)&&k<20);
    }
    usedNames.add(name);
    const n={known:false,metAt:fmtTime(state.time),name,realName:'',
      rank:role==='eunuch'?'太监':role==='matron'?'掌事姑姑':'宫女',faction:'',
      age:wlInt(entry.age[0],entry.age[1]),
      profile:{traits:entry.traits,biography:[],impressions:{},recent:[],depth:'初识'},
      hidden:{真实性情:entry.traits.join('，'),对主控:'新拨到本宫当差，先看主子待下人如何'}};
    const sv=servantRecord(entry,{since:xunSerial(state.time)});
    sv.job=servantAutoJob(sv,taken,role==='matron');
    n.servant=sv;
    state.npcs[name]=n;
    syncNpcAvatar(state,name);
    state.servantIds.push(name);
    setServantAffinity(name,servantStartingAffinity(sv));
    added.push(`${name}（${SERVANT_ROLE_LABEL[role]||'宫人'}·${sv.job}）`);
  }
  if(added.length){
    syncServantMaids(state);
    chronicleAdd(`内务府新拨宫人：${added.join('、')}`);
    toast(`新增宫人：${added.map(x=>x.split('（')[0]).join('、')}`,3600);
  }
  return added;
}
function servantWarnLine(id,sv){
  const pool=[
    `${id}近来回话短了，交办的事也拖着。`,
    `${id}夜里不在房里，问起来只说去透口气。`,
    `${id}与别宫的人走得近，说话时总背着你。`,
    `${id}看你的眼神躲闪，手底下的东西也不如从前经心。`
  ];
  return wlPick(pool);
}
function servantHostilePressure(){
  return ((state&&state.factions)||[]).filter(f=>f&&!f.defunct&&(f.attitude==='压制'||f.attitude==='敌对')).length;
}
function servantMoleOwner(){
  const fs=((state&&state.factions)||[]).filter(f=>f&&!f.defunct&&(f.attitude==='压制'||f.attitude==='敌对')&&f.leader&&!archivedCourtStatus(f.leader,state));
  if(fs.length)return wlPick(fs).leader;
  const me=state&&state.protagonist&&state.protagonist.name;
  const cands=palaceConsortIds(state).filter(id=>id!==me&&!archivedCourtStatus(id,state)&&rankScoreOf(((state.npcs||{})[id]||{}).rank)>0);
  return cands.length?wlPick(cands):'';
}
function servantTick(){ // 每旬一次：好感漂移、离心征兆、被别宫收买
  if(!state||!Array.isArray(state.servantIds))return [];
  state.servantMeta=state.servantMeta&&typeof state.servantMeta==='object'?state.servantMeta:{};
  const rows=servantRows().filter(({id,n})=>!npcStoryExit(state,id,n)),notes=[];
  if(!rows.length)return notes;
  const turn=Number(state.turn)||0;
  if(state.servantMeta.houseTick===turn)return notes;
  state.servantMeta.houseTick=turn;
  const stewardBonus=stewardLoyaltyBonus(state);
  for(const {id,sv} of rows){
    let d=0;
    if(servantHasJob(sv,'闲差'))d-=1;
    if(servantJobs(sv).some(job=>job==='守门'||servantJobFit(sv,job)))d+=1;
    const before=servantAffinity(id);
    if(sv.lastTouch==null||(state.turn||0)-Number(sv.lastTouch||0)>=6)d-=1;
    if(Math.random()<0.35)d+=Math.random()<0.5?-1:1;
    d=Math.max(-3,Math.min(3,d));
    // Routine drift alone should not make a solvent household disloyal.
    setServantAffinity(id,d<0?Math.max(Math.min(before,SERVANT_BOND.safeFloor),before+d):before+d);
    const bond=servantEffectiveLoyalty(id,state,stewardBonus);
    sv.mood='';
    const eligible=servantBribeEligible(id,state,stewardBonus);
    if(sv.mole?.who&&!sv.mole.endedReason){
      const ended=servantMoleStopReason(id,state,stewardBonus);
      if(ended){
        sv.mole.endedReason=ended;
        const owner=sv.mole.who;
        if(!servantMovementRows(id).some(x=>x.kind==='收买'&&x.owner===owner&&x.turn===sv.mole.since&&!x.text.startsWith('旧档已有记录：'))){
          const log=state.servantMeta.movements??=[];
          if(!log.some(x=>x.id===id&&x.kind==='收买'&&x.turn===sv.mole.since))
            log.push({id,kind:'收买',text:archivedCourtName(owner)+'收买了此人。',owner,turn:sv.mole.since});
        }
        servantMovementNote({id,owner},'断线',ended+'，不再是活跃内应。');
        sv.warn='';
      }
    }
    if(!eligible&&!servantMoleActive(id,state,stewardBonus))sv.warn='';
    if(eligible&&!sv.warn){sv.warn=servantWarnLine(id,sv);notes.push(sv.warn);}
    if((!sv.mole||sv.mole.endedReason)&&eligible){
      const chance=Math.max(0,Math.min(60,10+(SERVANT_BOND.disaffected-bond)*2+servantHostilePressure()*5));
      if(turn>=8&&turn-(state.servantMeta.lastBribe??-99)>=6&&Math.random()*100<chance){
        const owner=servantMoleOwner();
        if(owner&&!archivedCourtStatus(owner,state)){
          state.servantMeta.lastBribe=turn;
          if(guardSpend('敛息佩')){
            npcLifeIssue('本宫','身边异动/收买','有别宫的人试着拉拢你殿里的人，敛息佩挡下这次试探，已耗去一件。');
            continue;
          }
          sv.mole={who:owner,since:state.turn||0,known:false};
          servantMovementNote({id,owner},'收买',archivedCourtName(owner)+'收买了此人。');
          state.servantMeta.insider=id;
          sv.warn=`${id}近来与别宫的人走得近，问起来只说不上来。`;
          notes.push(sv.warn);
          npcLifeIssue('本宫','身边异动/收买',sv.warn);
        }
      }
    }
  }
  if(state.servantMeta.insider){
    const lead=state.npcs&&state.npcs[state.servantMeta.insider];
    const lsv=lead&&lead.servant;
    if(!lsv||!servantMoleActive(state.servantMeta.insider,state,stewardBonus))state.servantMeta.insider='';
  }
  if(!state.servantMeta.insider){
    const mole=rows.find(r=>servantMoleActive(r.id,state,stewardBonus));
    if(mole)state.servantMeta.insider=mole.id;
  }
  return notes;
}
function servantSummary(id,n,s=state){
  const sv=n&&n.servant;if(!sv||sv.status==='已遣出')return null;
  return {name:n.name||id,role:SERVANT_ROLE_LABEL[sv.role]||'宫人',job:servantJobLabel(sv),
    affinity:servantAffinity(id,s),tier:servantTier(servantEffectiveLoyalty(id,s)),warn:servantVisibleWarning(id,s)};
}
function servantFocusId(){
  const raw=(typeof sceneCtx!=='undefined'&&sceneCtx&&sceneCtx.who)||(typeof sceneWhoHint!=='undefined'&&sceneWhoHint)||'';
  if(!raw||!state)return '';
  const direct=state.npcs&&state.npcs[raw];
  if(direct&&direct.servant)return direct.name||raw;
  for(const id in (state.npcs||{})){
    const n=state.npcs[id];
    if(n&&n.servant&&(n.name===raw||n.realName===raw))return n.name||id;
  }
  return '';
}
function servantFocusBrief(){
  const id=servantFocusId();if(!id||!state)return '';
  const n=state.npcs[id],sv=n&&n.servant;if(!sv)return '';
  const role=SERVANT_ROLE_LABEL[sv.role]||'宫人';
  const bond=servantAffinity(id);
  const tier=servantTier(servantEffectiveLoyalty(id));
  const known=[`身份：${role}`,`差事：${servantJobLabel(sv)}`,`好感：${bond}（忠诚状态：${tier}）`];
  if(sv.lore>=1)known.push(`来历：${sv.story}`);
  if(sv.lore>=2)known.push(`所求：${sv.want}`);
  if(sv.lore>=3)known.push(`底细：${sv.secret}`);
  return `\n\n【本场宫人】${id}（${role}·${servantJobLabel(sv)}，好感 ${bond}／${tier}）`
    +`\n已知：${known.join('；')}`
    +`\n私下（只作扮演依据，主控没问出不得主动说）：所求：${sv.want}；忌讳：${sv.fear}；底细：${sv.secret}；说话：${sv.voice}`;
}
function servantSceneBrief(who){
  if(!state)return null;
  const direct=state.npcs&&state.npcs[who];
  const n=direct&&direct.servant?direct:Object.values(state.npcs||{}).find(x=>x&&x.servant&&(x.name===who||x.realName===who));
  const sv=n&&n.servant;if(!sv)return null;
  const id=canonicalSceneWho(who)||who,bond=servantAffinity(id);
  return {name:n.name||who,role:SERVANT_ROLE_LABEL[sv.role]||'宫人',job:servantJobLabel(sv),
    affinity:bond,tier:servantTier(servantEffectiveLoyalty(id)),origin:sv.origin,
    known:{story:sv.lore>=1?sv.story:'',want:sv.lore>=2?sv.want:'',secret:sv.lore>=3?sv.secret:'',warn:servantVisibleWarning(id)},
    hidden:{want:sv.want,fear:sv.fear,secret:sv.secret,voice:sv.voice},
    mole:sv.mole&&sv.mole.known&&!servantMoleStopReason(id)?{who:sv.mole.who}:null};
}

/* 商城总商品库（写死 27 种）：类别 / 积分 / 详情 / 用法 / 效用 / 使用方式。
   mode：instant＝前端即结（不占本旬、不耗精力）；scene＝需演一场（占本旬一轮、耗 5 精力）；
         guard＝随身自动触发；system＝系统专用入口。
   货架＝常备即用 9 件＋护身常备 7 件＋本轮珍品 4 件（每 SHOP_CYCLE 旬轮换）。 */
const SHOP_CYCLE=3, SHOP_ROTATE=4;
const SHOP_CATALOG = {
  '读心笺': {kind:'consumable', mode:'system', cost:10, usable:false,
    desc:'素白小笺一张，无字无墨，入手微温。系统之物，只你可见可触。',
    usage:'人物详情里点「其心底如何看待你」即用；不占回合、不耗精力，所知只此一瞬，不落档。',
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
    usage:'行囊里点「使用 · 择一人」，先选对谁下手；或在剧情对话中点「互动 → 迷魂香」，对眼前这个人用。占本旬一轮、耗 5 精力。',
    fx:'嗅者恍惚一盏茶工夫，问什么答什么；位份越高越难成，败露则当场翻脸、记仇告状。'},
  '承恩香': {kind:'consumable', mode:'instant', cost:60,
    desc:'一匣暗红香末，甜暖里带一点辛，据说是前朝教坊司流出来的方子。',
    usage:'在行囊详情页点「使用」，即刻生效；不占本旬、不耗精力。',
    fx:'今夜敬事房必记你的名字：本旬末必得召幸。有孕、产后、气血亏虚或帝不进后宫时用不得。'},
  '壮骨膏': {kind:'consumable', mode:'scene', cost:60,
    desc:'黑亮膏药一方，药气辛辣，专治筋骨亏虚。',
    usage:'在行囊详情页点「使用」，需演一场；占本旬一轮、耗 5 精力。',
    fx:'拔高体质根基（单次至多+1，根基不设上限，须同写 constitutionBase 与体质）。'},
  '替身纸人': {kind:'consumable', mode:'guard', cost:65,
    desc:'剪纸成人形，以指尖血点目，眉目酷似主控。',
    usage:'贴身收好，不言不动，祸起时它代你受过；挡过即焚。',
    fx:'自动替身：挡一次暗算或小祸（毒、针、坠物、顶罪皆可）。'},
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
/* 货架分组：常备即用 10 件、护身常备 7 件常驻；其余消耗品三旬轮换 4 件 */
const SHOP_STAPLES=['读心笺','玉容散','益气丸','安神香','明目露','双鲤笺','同心结','小还丹','承恩香'];
const SHOP_GUARDS=['避毒珠','玉髓杯','敛息佩','免罪金牌（小）','藏锋匣','耳报铃','子嗣缘符'];
const SHOP_ROTATE_POOL=['驻颜膏','静心香篆','传声鹤','邂逅笺','《青囊残方》','迷魂香','壮骨膏','替身纸人','坐胎药','假孕散','移性符'];
const SHOP_STAPLE_SET=new Set(SHOP_STAPLES), SHOP_GUARD_SET=new Set(SHOP_GUARDS);
const SHOP_INSTANT=new Set(['玉容散','驻颜膏','益气丸','小还丹','同心结','承恩香']);
const SHOP_SYSTEM=new Set(['读心笺','邂逅笺','移性符']);
const SHOP_VER=4; // 货架与价目改版：旧档读入时按新版本重排一次
const SHOP_MODE_LABEL={instant:'即时',scene:'演一场',guard:'护身',system:'系统'};
function shopModeOf(name){const c=SHOP_CATALOG[name];return (c&&c.mode)||(SHOP_INSTANT.has(name)?'instant':(SHOP_SYSTEM.has(name)?'system':'scene'))}
function shopCycleOf(turn){return Math.floor(((Number(turn)||1)-1)/SHOP_CYCLE)} // 第几轮货色（每 3 旬一轮）
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function refreshShop(s){ // 常备货固定，珍品按轮次洗牌：同轮货色固定，旧档读入与新旬推进都会重算
  const sys=s.system=s.system||{};if(!Array.isArray(sys.shop))sys.shop=[];
  const cycle=shopCycleOf(s.turn);
  if(sys.shopV===SHOP_VER&&sys.shopCycle===cycle&&sys.shop.length)return;
  const rnd=mulberry32((cycle+1)*2654435761>>>0);
  const pool=SHOP_ROTATE_POOL.slice();
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));const t=pool[i];pool[i]=pool[j];pool[j]=t}
  const names=SHOP_STAPLES.concat(SHOP_GUARDS,pool.slice(0,SHOP_ROTATE));
  sys.shop=names.map(n=>({name:n,cost:SHOP_CATALOG[n].cost}));
  sys.shopCycle=cycle;sys.shopV=SHOP_VER;
}

/* ============================================================ 手作系统
   材料 + 精力 + 可选灵感 → 单独调用 API 生成成品。
   公开入口：Craft.materials() / Craft.validate(input) / Craft.make(input) */
const CRAFT_QUALITY=['粗陋','寻常','精巧','珍品','绝品'];
const CRAFT_QUALITY_ALIAS={
  '粗陋':'粗陋','粗糙':'粗陋','劣质':'粗陋','下品':'粗陋','粗制':'粗陋',
  '寻常':'寻常','普通':'寻常','一般':'寻常','中品':'寻常','家常':'寻常',
  '精巧':'精巧','精良':'精巧','上品':'精巧','精品':'精巧','细致':'精巧','工整':'精巧',
  '珍品':'珍品','珍稀':'珍品','珍异':'珍品','极品':'珍品','上上品':'珍品',
  '绝品':'绝品','神品':'绝品','孤品':'绝品','传世':'绝品','无双':'绝品'
};
const CRAFT_QUALITY_VALUE={'粗陋':0,'寻常':4,'精巧':10,'珍品':20,'绝品':38}; // 品质→工钱，叠在料钱之上
const CRAFT_MAT_VALUE={1:2,2:6,3:15,4:35};                              // 材料品级→每份折银（低于市价，买了再卖不划算）
const CRAFT_ENERGY_MIN=10;
const CRAFT_ENERGY_MAX=50;
const CRAFT_MAX_KINDS=4;       // 一次最多放几种材料
const CRAFT_MAX_TOTAL=CRAFT_MAX_KINDS; // 同种只放一份
const CRAFT_INSPIRATION_MAX=120;
const CRAFT_STARTER_ON=true;   // 首次接入是否送入门材料；不想白送就改成 false
const CRAFT_STARTER=[          // 旧档/新档首次接入时的一次性入门材料：只够试做一两件
  ['素绢',2],['绣线',2],['檀香末',1],['黄芪',1],['当归',1],['蜂蜜',1]
];
const CRAFT_RESTOCK_POOL=['素绢','绣线','檀香末','蜂蜜','黄芪','当归','榆皮粉','细绫','绢纱','绒线','杏白丝线','青柑香末','晒橘衣','雪茶香芯','素香泥','青竹香末','月白药衣','照霜籽','栖霞叶','素云根','玉藤须','暖岫芽','云弦仁','软罗','藕色缎','雨丝绫','银丝线','青黛丝线','织花罗','白梅香屑','松脂香饼','云杉香粉','玉露香片','绛檀香屑','青玉药砂','雾苓片','雁纹果','松烟素绢','霁蓝绒线','竹雪香屑','暖木香屑','雨山籽','翠络叶']; // 月例常用料，独立花材不再发放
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
/* ============================================================ 小厨房：食材与菜式
   食材照手作材料的样子入行囊（mat:true, matKind:'食'），只能下厨用，不能生吃。
   烹饪不走手作面板：选食材、写灵感、投精力，单独调一次模型；食材离谱会做坏。 */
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
const KITCHEN_SHARED=['蜂蜜','干桂花','干茉莉','荷花瓣','白菊','忍冬','黄酒']; // 手作料里也能入菜的几样
const COOK_QUALITY=CRAFT_QUALITY;
const COOK_LABOR={'粗陋':0,'寻常':2,'精巧':6,'珍品':12,'绝品':20};   // 菜的手艺钱：食物卖价低于手作，别靠下厨套银
const COOK_RESTORE={'粗陋':1,'寻常':3,'精巧':5,'珍品':8,'绝品':12}; // 品质本身带来的精力回补
const COOK_ENERGY_MIN=10;
const COOK_ENERGY_MAX=50;
const COOK_MAX_KINDS=6;
const COOK_MAX_TOTAL=COOK_MAX_KINDS; // 每种食材一份
const COOK_INSPIRATION_MAX=120;
const COOK_SYSTEM=[
'你是文字游戏《红墙引》的小厨房裁定器。玩家在架空盛唐后宫的庭院小厨房里，用食材与精力做一道吃食，也可以另写一句“灵感”指明想做什么。你只负责裁定这道菜，不推进剧情、不结算剧情、不输出解释。',
'',
'【输入】materials 是实际投入的食材（含种类、份数、品级、性质），energy 是下厨投入（10—50）；cook 是实际下厨者，skill 是其烹饪修为；代做时不要用玩家的烹饪修为或把玩家写成下厨者，inspiration 是玩家写的灵感（可以为空：空时按食材本身推断做法与菜式，不要因此降品或判黑暗料理），protagonist 是点菜者。',
'【先判食材】先看这些食材放在一起是否合庖厨之理：荤素、主辅、调味是否相配，火候与做法能不能成立。',
'- 合情理的，做正常菜式：dark=false。',
'- 明显不合（生熟相冲、甜咸乱掺、把药材当菜、玩家写了灵感而食材与灵感南辕北辙、该去腥的不去、该焯水的不焯），就做黑暗料理：dark=true。黑暗料理也要像一道真做出来的东西，不要写成“无法完成”。',
'- 不要因为玩家写得少就判黑暗；只有食材与做法真的立不住才判。',
'【品质】只能是：粗陋、寻常、精巧、珍品、绝品。食材新鲜、搭配得当、精力足、灵感具体（没写灵感就不计这一项）、烹饪修为高，则品质高；反之则低。',
'- 烹饪未习或很低时仍可做，但品质最多寻常；烹饪 20 以上才可能精巧，50 以上才可能珍品，80 以上才可能绝品。',
'【成品】',
'- name：2—8 个汉字，像宫里人会叫的菜名，不要引号；黑暗料理的名字也要像真菜名，可带一点不祥。',
'- traits：1—3 项，每项 2—6 个汉字。正常菜写风味与性味（鲜香、清润、温补、酥烂、酸甜、解腻等）；黑暗料理写焦糊、腥气、苦涩、怪味、半生不熟之类。',
'- tasteTags：从「甜口、咸鲜、清淡、酸甜、茶香、酥脆」按成菜实际口感选一至两项；都不合就留空，黑暗料理必须空。不要从菜名猜；茶香须真有茶的风味，酥脆须真有脆口。',
'- description：一句，不超过 50 字，写色香味形，不写数值。',
'- effect：一句，不超过 80 字，只写吃下去的口感与身体反应，不写具体数值（数值由前端结算）。正常菜可写“暖胃”“唇齿留香”；黑暗料理可写“腹中翻搅”“一时竟觉神清气爽”这类两可的话。',
'- usable：true；pawnable：true（寻常吃食可典卖）。',
'- dark：true 或 false。',
'【输出】只输出一个 JSON 对象，不要 markdown、不要解释、不要多余字段。格式：',
'{"name":"","quality":"精巧","traits":["鲜香","温补"],"tasteTags":["咸鲜"],"description":"","effect":"","dark":false,"usable":true,"pawnable":true}'
].join('\n');
const CRAFT_SYSTEM=[
'你是文字游戏《红墙引》的手作裁定器。玩家在架空盛唐后宫里，用材料和精力亲手做一件东西，也可以另写一句“灵感”。你只负责裁定成品，不推进剧情、不结算剧情、不输出解释。',
'',
'【输入】materials 是实际投入的材料（含种类、份数、品级、性质），energy 是投入精力（10—50），inspiration 是玩家写的灵感（可以为空；空时按实际材料、精力和才艺决定做什么，不因留空降品，也不要编造玩家的用意），protagonist.skills 是相关才艺。',
'【用料】所有投入的材料必须是同一类（绣／香／药），不得跨类混用；category 取材料类。材料只影响形貌与品质。',
'【品质】只能是：粗陋、寻常、精巧、珍品、绝品。',
'- 材料品级高、份数足、精力多、若写了灵感且具体合料、相关才艺高，则品质高；反之则低。',
'- 有填写灵感且与材料明显不合时降品，但仍须做出成品，不要拒绝。',
'- 技艺门槛：绣作看女红，合香看香道，丸散看医术/药理，花作看莳花。相关技艺未习或很低时，成品仍可做，但品质最多寻常，effect 要写出将就、生涩或火候不足；相关技艺达到 50 才可能出珍品，达到 80 才可能出绝品。',
'- 绝品极罕见：至少需要高档材料、足量精力、具体灵感与高才艺之一加持；没有就不给。',
'【成品】',
'- name：2—8 个汉字，古风，像宫里人会叫的名字，不要引号。',
'- category：绣、香、药、花、杂 之一。',
'- traits：1—3 项，每项 2—6 个汉字，只写风格、纹样、色泽、质地或香调。成品确实有相应风格时，风格词优先用「素净、疏朗、华贵、端正、古朴、灵动、温润、明快、典雅」中的一项，不合适就不加。',
'- description：一句，不超过 50 字，只写形貌。',
'- effect：空字符串。不要编造功效、使用结果、药方或数值，效用由游戏另行决定。',
'- pawnable：能否典卖；御赐、禁物、信物、剧毒之物为 false，寻常手作为 true。',
'【输出】只输出一个 JSON 对象，不要 markdown、不要解释、不要多余字段。格式：',
'{"name":"","category":"绣","quality":"精巧","traits":["典雅","安神"],"description":"","effect":"","usable":true,"pawnable":true}'
].join('\n');

function craftPushItemTo(s,item){ // 不依赖全局 state 的入库：供旧档迁移补入门材料
  if(!s||!Array.isArray(s.inventory)||!item||!item.name)return null;
  const it=itemFlags(Object.assign({count:1,note:''},item));
  const n=Number(it.count);it.count=Number.isFinite(n)?n:1;
  if(it.count<=0)return null;
  if(!it.crafted){
    const ex=s.inventory.find(o=>o&&o.name===it.name&&o.note===it.note&&!o.crafted);
    if(ex){ex.count=(Number(ex.count)||0)+it.count;return ex}
  }
  s.inventory.push(it);
  return it;
}
function ensureCraftState(s){ // 旧档/新档：补 craft 状态；只补一次入门材料，不追溯历史成品
  if(!s||typeof s!=='object')return;
  if(!s.craft||typeof s.craft!=='object'||Array.isArray(s.craft))s.craft={v:1,history:[]};
  if(!Array.isArray(s.craft.history))s.craft.history=[];
  if(!s.craft.v)s.craft.v=1;
  if(!s.craftV1){
    s.craftV1=true;
    if(!Array.isArray(s.inventory))s.inventory=[];
    const hasMat=s.inventory.some(it=>craftIsMaterialItem(it)&&String(it.matKind||'')!=='食'); // 已有手作料就不补，厨下食材不算
    if(CRAFT_STARTER_ON&&!hasMat){
      for(const [name,count] of CRAFT_STARTER){
        const meta=CRAFT_MATERIALS[name];if(!meta)continue;
        craftPushItemTo(s,{name,count,note:'手作材料',usable:false,pawnable:true,src:'内务府',mat:true,matKind:meta.kind,matTier:meta.tier,matTags:meta.tags});
      }
    }
  }
}
function ensureKitchenState(s){ // 小厨房与份例账：旧档补空账，不追溯补发本月例
  if(!s||typeof s!=='object')return;
  if(!s.kitchen||typeof s.kitchen!=='object'||Array.isArray(s.kitchen))s.kitchen={v:1,history:[]};
  if(!Array.isArray(s.kitchen.history))s.kitchen.history=[];
  if(!s.kitchen.v)s.kitchen.v=1;
  if(!s.allowance||typeof s.allowance!=='object'||Array.isArray(s.allowance))s.allowance={month:''};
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
function craftIsMaterialItem(it){ // 材料判定：有 mat 标记，或名字在材料库中且不是同名成品
  return !!(it&&it.name&&it.matKind!=='衣料'&&(it.mat||(CRAFT_MATERIALS[it.name]&&!it.crafted)));
}
function craftMaterialMeta(name){
  const key=String(name||'').trim();
  if(CRAFT_MATERIALS[key])return CRAFT_MATERIALS[key];
  const it=(state&&Array.isArray(state.inventory))?state.inventory.find(x=>x&&x.name===key&&craftIsMaterialItem(x)):null;
  if(!it)return null;
  return {kind:it.matKind||'杂',tier:Number(it.matTier)||1,tags:Array.isArray(it.matTags)?it.matTags:[]};
}
function craftInventoryCount(name,s){
  s=s||state;
  if(!s||!Array.isArray(s.inventory))return 0;
  return s.inventory.reduce((a,it)=>a+((it&&it.name===name&&craftIsMaterialItem(it))?(Number(it.count)||0):0),0);
}
function craftMaterialsInBag(){ // 手作面板用：只列真正可当材料的东西；同名材料合并计数
  if(!state||!Array.isArray(state.inventory))return [];
  const byName={};
  for(const it of state.inventory){
    const n=Number(it&&it.count)||0;
    if(n<=0||!craftIsMaterialItem(it)||HIDDEN_FORMULAS.some(f=>f.material===it.name))continue;
    if(['食','花'].includes(it.matKind||CRAFT_MATERIALS[it.name]?.kind))continue; // 花材留档，食料归小厨房
    const cat=CRAFT_MATERIALS[it.name]||{};
    if(!byName[it.name]){
      byName[it.name]={
        name:it.name,count:0,
        kind:it.matKind||cat.kind||'杂',
        tier:Number(it.matTier)||Number(cat.tier)||1,
        tags:(Array.isArray(it.matTags)&&it.matTags.length)?it.matTags:(cat.tags||[])
      };
    }
    byName[it.name].count+=n;
  }
  return Object.keys(byName).map(k=>byName[k]);
}
function needleworkDutyDiscount(kind,s=state){
  return kind==='绣'&&servantRows(s).some(({id,n,sv})=>sv.role==='maid'&&servantHasJob(sv,'针线')&&
    servantJobFit(sv,'针线')&&!npcStoryExit(s,id,n))?3:0;
}
function minCraftEnergy(){
  return CRAFT_ENERGY_MIN-(craftSkillValue('绣')&&craftMaterialsInBag().some(m=>m.kind==='绣')?needleworkDutyDiscount('绣'):0);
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
  if(mats.length>CRAFT_MAX_KINDS)errs.push('材料至多 '+CRAFT_MAX_KINDS+' 种');
  const kinds=[];for(const m of mats)if(!kinds.includes(m.kind))kinds.push(m.kind);
  if(kinds.includes('花'))errs.push('花料可赠送；部分品种另可在小厨房入菜。');
  if(kinds.length>1)errs.push('做一类东西只能用同类材料（'+kinds.join('、')+' 不能混用）');
  if(kinds.length===1&&!craftSkillValue(kinds[0]))errs.push('须先习得'+craftSkillsFor(kinds[0]).filter(k=>k!=='药理').join('或')+'才能开做');
  const total=mats.reduce((a,m)=>a+m.count,0);
  if(total>CRAFT_MAX_TOTAL)errs.push('材料总数至多 '+CRAFT_MAX_TOTAL+' 份');
  const energy=Math.round(Number(input&&input.energy));
  if(!Number.isFinite(energy)||energy<CRAFT_ENERGY_MIN||energy>CRAFT_ENERGY_MAX)errs.push('精力须在 '+CRAFT_ENERGY_MIN+'—'+CRAFT_ENERGY_MAX+' 之间');
  const discount=kinds.length===1?needleworkDutyDiscount(kinds[0]):0;
  const energyCost=energy-discount;
  if((Number(state&&state.energy)||0)<energyCost)errs.push('本旬精力不足（余 '+(Number(state&&state.energy)||0)+'，需 '+energyCost+'）');
  const inspiration=String((input&&input.inspiration)||'').replace(/\s+/g,' ').trim();
  if(inspiration.length>CRAFT_INSPIRATION_MAX)errs.push('灵感最多 '+CRAFT_INSPIRATION_MAX+' 字');
  return {ok:errs.length===0,errors:errs,data:{materials:mats,energy,energyCost,discount,inspiration}};
}
function craftBuildPayload(data){
  const p=(state&&state.protagonist)||{};
  const sk=p.skills||{},relevant={};
  for(const k in sk)if(/女红|香道|医术|药理|莳花|画|书/.test(k))relevant[k]=sk[k];
  return {
    time:fmtTime(),
    place:(state&&state.location)||'',
    protagonist:{name:p.name,rank:courtLabel(p.rank),age:p.age,personality:normalizePersona(p.personality),skills:relevant},
    kind:(data.materials[0]&&data.materials[0].kind)||'杂', // 本次手作类别：同类不混用，取材料类
    materials:data.materials.map(m=>({name:m.name,count:m.count,kind:m.kind,tier:m.tier,tags:m.tags})),
    energy:data.energy,
    inspiration:data.inspiration
  };
}
function craftParseJson(raw){
  const src=String(raw==null?'':raw);
  const t=src.trim().replace(/^```(?:json)?\s*/i,'').replace(/```\s*$/,'').trim();
  const a=t.indexOf('{'),b=t.lastIndexOf('}');
  const fail=m=>{const e=new Error(m);e.raw=src;e.invalidJson=true;throw e};
  if(a<0||b<=a)fail('手作结果不是完整 JSON');
  try{return JSON.parse(t.slice(a,b+1))}catch(e){fail('手作结果 JSON 解析失败：'+e.message)}
}
function craftCleanText(v,max){
  if(v&&typeof v==='object')v=v.text||v.content||v.value||'';
  return String(v==null?'':v).replace(/\s+/g,' ').replace(/^["'“”‘’《》「」]+|["'“”‘’《》「」]+$/g,'').trim().slice(0,max);
}
function craftNormalizeQuality(q){
  const s=String(q||'').trim();
  if(CRAFT_QUALITY.includes(s))return s;
  for(const k in CRAFT_QUALITY_ALIAS)if(s.includes(k))return CRAFT_QUALITY_ALIAS[k];
  return '寻常';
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
function craftNormalizeTraits(v){
  const raw=(Array.isArray(v)?v:String(v==null?'':v).split(/[、,，;；/|]+/)).map(x=>x&&typeof x==='object'?(x.name||x.trait||x.label||x.text||''):x);
  const out=[];
  for(const x of raw){
    const t=String(x||'').replace(/\s+/g,'').replace(/^\[object Object\]$/,'').slice(0,8);
    if(t&&!out.includes(t))out.push(t);
    if(out.length>=3)break;
  }
  return out.length?out:['质朴'];
}
function craftNormalizeCategory(c,data){
  const kind=data?.materials?.[0]?.kind;
  if(['绣','香','药','花','杂'].includes(kind))return kind; // 材料决定手作门类
  const s=String(c||'').trim();
  if(['绣','香','药','花','杂'].includes(s))return s;
  if(/绣|织|帕|囊|屏|衣|线/.test(s))return '绣';
  if(/香|熏|线香|露/.test(s))return '香';
  if(/药|丹|丸|散|膏|汤/.test(s))return '药';
  if(/花|草|枝/.test(s))return '花';
  const kinds=((data&&data.materials)||[]).map(m=>m.kind);
  for(const k of ['绣','香','药','花'])if(kinds.includes(k))return k;
  return '杂';
}
function craftFallbackDescription(category,traits){
  const t=traits[0]||'寻常';
  const noun=category==='绣'?'针线':(category==='香'?'香物':(category==='药'?'丸散':'手作'));
  return '一件'+t+'的'+noun+'，看得出是你亲手做的。';
}
function craftFallbackEffect(traits){
  return '使用后显出「'+traits.join('、')+'」的性情，具体效用随情境而定。';
}
function craftParse(raw,data){
  const obj=craftParseJson(raw);
  const name=craftCleanText(obj.name,12);
  if(!name)throw new Error('手作结果缺少名字');
  const category=craftNormalizeCategory(obj.category,data);
  const quality=craftCapQuality(craftNormalizeQuality(obj.quality),category);
  const traits=craftNormalizeTraits(obj.traits);
  const description=craftCleanText(obj.description,60)||craftFallbackDescription(category,traits);
  const effect=craftCleanText(obj.effect||obj.useEffect||obj.use,100)||craftFallbackEffect(traits);
  const usable=obj.usable!==false;
  let pawnable=obj.pawnable!==false;
  if(/剧毒|禁物|御赐|僭越|信物/.test(traits.join('')+description+effect))pawnable=false;
  return {name,category,quality,traits,description,effect,usable,pawnable};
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
function revalueCraftItem(it){ // 旧档手作按「料钱＋工钱」重估：耗料记作「名×N」，按名查材料品级（书画查纸价）
  if(!it||!it.crafted)return;
  let matValue=0;
  for(const raw of (Array.isArray(it.materials)?it.materials:[])){
    const m=/^(.+?)\s*[×xX]\s*(\d+)$/.exec(String(raw||'').trim());
    const name=(m?m[1]:String(raw||'')).trim();
    const n=m?Math.max(1,Math.round(Number(m[2])||1)):1;
    let unit=0;
    const meta=CRAFT_MATERIALS[name];
    if(meta)unit=CRAFT_MAT_VALUE[Math.max(1,Math.min(4,Math.round(Number(meta.tier)||1)))]||2;
    else{const paper=STUDIO_PAPERS.find(pp=>pp.name===name);if(paper)unit=Number(paper.cost)||0}
    matValue+=unit*n;
  }
  it.matValue=matValue;
  it.labor=CRAFT_QUALITY_VALUE[it.quality]||0;
  it.craftValue=Math.max(1,Math.round(it.matValue+it.labor));
}
function craftConsumeMaterials(s,mats){
  for(const m of mats){
    let left=m.count;
    for(let i=(s.inventory||[]).length-1;i>=0&&left>0;i--){
      const it=s.inventory[i];
      if(!it||it.name!==m.name||!craftIsMaterialItem(it))continue;
      const have=Number(it.count)||0;
      const take=Math.min(have,left);
      it.count=have-take;left-=take;
      if(it.count<=0)s.inventory.splice(i,1);
    }
    if(left>0)throw new Error('材料「'+m.name+'」不足');
  }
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
  if(typeof UI!=='undefined'&&UI.updateStatusbar)UI.updateStatusbar();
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
function craftRandomName(category,rng=Math.random,appearance=''){
  const stems=['疏月','折枝','微雨','归雁','晴岚','流霞','远岫','栖鹤','暮云','溪月','白露','晚雪','兰舟','墨痕','拂柳','青筠'];
  const middle=['浅','叠','细','新','疏','晚','初','明','轻','闲','寒','小'];
  const forms={绣:[['荷包',['绣荷包','绢荷包']],['扇套',['绣扇套','绢扇套']],['帕',['绣帕','锦帕']]],
    香:[['香饼',['香饼']],['香丸',['香丸']],['香片',['香片']]],药:[['丸',['丸']],['散',['散']]]};
  const ends=(forms[category]||[]).find(([form])=>appearance.includes(form))?.[1]||{绣:['绣作','绣件'],香:['香篆','香品'],药:['小方','药剂']}[category]||['小样'];
  const pick=a=>a[Math.min(a.length-1,Math.floor(rng()*a.length))];
  return pick(stems)+pick(middle)+pick(ends);
}
const CRAFT_BIAS={
  quiet:['雪茶香芯','白梅香屑','青竹香末','竹雪香屑','清汀香末','霁雪香片','松窗香屑'],
  guest:['松脂香饼','绛檀香屑','青柑香末','蜜梨香粒','暖木香屑','兰露香绒','琥珀松香'],
  recovery:['素云根','暖岫芽','云弦仁','扶霜芽','映霞皮','暖云根','月照藤','松岚果']
};
const CRAFT_BIAS_LABEL={quiet:'偏静读',guest:'偏待客',recovery:'偏调养'};
function craftMaterialBias(name){
  return Object.keys(CRAFT_BIAS).find(fx=>CRAFT_BIAS[fx].includes(name))||'';
}
function craftMaterialHint(name){return CRAFT_BIAS_LABEL[craftMaterialBias(name)]||'';}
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
function rollCraftEffect(category,mats=[],rng=Math.random,order=null){
  const weights=craftEffectWeights(category,mats,order);
  let roll=rng()*weights.reduce((n,[,w])=>n+w,0);
  for(const [kind,weight] of weights){roll-=weight;if(roll<0)return kind;}
  return '';
}

function craftAssignOutcome(parsed,s,nameRoll=Math.random,fxRoll=Math.random,mats=[],order=null){
  const category=parsed.category;
  const names=new Set((s.inventory||[]).map(it=>it.name));
  let name=craftRandomName(category,nameRoll,parsed.description||'');
  for(let i=0;i<8&&names.has(name);i++)name=craftRandomName(category,nameRoll,parsed.description||'');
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
function craftGuestScent(guest,s=state){
  const scent=s?.craft?.guestScent,n=s?.npcs?.[guest];
  if(!scent||!guest||!n||npcStoryExit(s,guest,n))return null;
  const TONES=['清淡','温甜','沉木'];
  const tone=Number(scent.tone)%TONES.length||0, preferred=marketHash('喜'+guest)%TONES.length;
  return {...scent,guest,toneName:TONES[tone],likes:tone===preferred};
}
function consumeCraftGuestScent(scent,who,s=state){
  if(!scent||!sameNpcName(who,scent.guest)||s?.craft?.guestScent?.id!==scent.id||npcStoryExit(s,scent.guest))return false;
  delete s.craft.guestScent;return true;
}
const HOSPITAL_PULSE_FEE=5;
function consortPulseChoices(s=state){
  return palaceConsortIds(s).filter(id=>{
    const n=s?.npcs?.[id];
    return !!(n&&isConsortNpc(id,n)&&!npcStoryExit(s,id,n));
  });
}
function craftRecoveryEligible(id,s=state){
  const n=s?.npcs?.[id];
  return !!(n&&isConsortNpc(id,n)&&!npcStoryExit(s,id,n)&&hiddenFormulaVitality(n,id)>=0&&
    (hiddenFormulaVitality(n,id)<consortVitalityCap(n,id)||/养病|抱恙|染疾|病中|病卧|病弱|病重|风寒|病倒/.test(String(n.health||''))));
}
function craftRecoveryUsed(offer,text,parseName){
  if(offer?.item?.craftFx!=='recovery'||!offer.item.crafted||offer.item.category!=='药'||!craftRecoveryEligible(offer.target))return false;
  const name=offer.item.name;
  return String(text||'').split(/[。！？；\n]/u).some(bit=>{
    const to=parseName(offer.target,bit), pos=to?bit.indexOf(to):-1;
    if(pos<0||!bit.includes(name))return false;
    const clause=bit.slice(pos+to.length).replace(/[「」《》“”]/gu,'');
    if(/未|没|不肯|拒|吐|转给|替|若|如果|打算|稍后|稍待|明日|听闻|据说|歇下再|宫女|太医|嬷嬷|内侍|旁人|奴婢|奴才/.test(clause))return false;
    if(/听说|据说|传闻|旁人说|[？?]/.test(bit))return false;
    const x=clause.indexOf(name);if(x<0)return false;
    return /^(?:亲手|亲自|当面|当场|已|也|便|就|随后|随即|自己|把|将|收下|接过|了|[，、\s])*$/u.test(clause.slice(0,x))&&
      /^(?:后|便|就|已|也|随即|当场|亲自|自行|[，、\s])*(?:服下|服用了|用下|服了|吞下|吃下)/u.test(clause.slice(x+name.length))||
      /^(?:亲自|当场|随后|随即|就|便|已|自行|[，、\s])*(?:服下|服用|服了|用下|吞下|吃下)(?:了|[，、\s])*$/u.test(clause.slice(0,x));
  });
}
function applyCraftRecovery(id,s=state){
  if(!craftRecoveryEligible(id,s))return 0;
  const n=s.npcs[id];
  ensureConsortVitality(id,n);
  const before=hiddenFormulaVitality(n,id),after=Math.min(consortVitalityCap(n,id),before+10);
  n.formulaVitality=after;
  return after-before;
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
async function craftMake(input,stitches=null,incense=null,press=null){ // 公开入口：失败不扣料、不扣精力
  if(abortCtrl)throw new Error('已有请求正在进行，稍候再开手作');
  const s=state; // 捕获本次手作所属存档：请求期间即使切档，也不把成品写进别的档
  const v=craftValidate(input);
  if(!v.ok){const e=new Error(v.errors[0]||'手作条件不足');e.craftErrors=v.errors;throw e}
  const data=v.data;
  const payload=craftBuildPayload(data);
  const userMsg='请按规则生成一件手作成品。输入：'+JSON.stringify(payload);
  const isStitching=!!stitches&&data.materials[0].kind==='绣';
  const isIncense=!!incense&&data.materials[0].kind==='香';
  const gate=isIncense?incense:data.materials[0].kind==='药'?press:null;
  const prompt=isStitching?CRAFT_SYSTEM+'\n本次绣作的品质由程序判定，quality 字段可写寻常；只写纹样、用色和形貌，不评针脚工整与否。':isIncense?CRAFT_SYSTEM+'\n本次先闻、留香与实际效用由玩家和程序决定，只写香品形貌和整体气息，不规定香气的先后，也不编功效。':CRAFT_SYSTEM;
  const request=callModel(userMsg,{
    messages:[{role:'system',content:prompt},{role:'user',content:userMsg}],
    maxTokens:700,
    expect:'craft',
    signal:gate?.signal??stitches?.signal
  });
  const cancel=()=>{throw Object.assign(new Error('已取消制作'),{name:'AbortError',craftCancelled:true});};
  let raw,order=null;
  if(gate){
    const fail=()=>Object.assign(new Error('已取消制作'),{name:'AbortError',craftCancelled:true});
    const signal=gate.signal;
    let rejectAbort;
    const aborted=new Promise((_,reject)=>{
      rejectAbort=()=>reject(fail());
      if(signal.aborted)rejectAbort();
      else signal.addEventListener('abort',rejectAbort,{once:true});
    });
    try{
      const [output,choice]=await Promise.race([Promise.all([request,gate.result.then(row=>{
        if(row===null||(!isIncense&&row!==true))throw fail();
        return row;
      })]),aborted]);
      if(signal.aborted)throw fail();
      raw=output;if(isIncense)order=choice;
    }catch(e){
      if(signal.aborted)throw fail();
      throw e;
    }finally{signal.removeEventListener('abort',rejectAbort);}
  }else{
    raw=await (isStitching?Promise.race([request,stitches.result.then(score=>score===null?cancel():request)]):request)
      .catch(e=>{if(stitches?.signal?.aborted)cancel();throw e;});
  }
  if(state!==s)throw new Error('手作期间存档已切换，成品未入库');
  const parsed=craftParse(raw,data);
  if(!craftSkillValue(parsed.category))throw new Error('尚未习得成品所需的才艺，未扣材料或精力');
  if(isStitching){
    stitches.modelReady?.();
    const result=await stitches.result;
    if(result===null)cancel();
    if(state!==s)throw new Error('手作期间存档已切换，成品未入库');
    parsed.quality=embroideryQuality(data,result);
    parsed.stitchPenalty=parsed.quality!==embroideryQuality(data);
  }
  return craftCommit(data,craftAssignOutcome(parsed,s,Math.random,Math.random,data.materials,order),s);
}
const Craft={ // 后端公开接口：供手作面板与调试台调用
  quality:CRAFT_QUALITY,
  energy:{min:CRAFT_ENERGY_MIN,max:CRAFT_ENERGY_MAX},
  materials:craftMaterialsInBag,
  meta:craftMaterialMeta,
  validate:craftValidate,
  make:craftMake,
  parse:craftParse,
  starter:CRAFT_STARTER.slice()
};

/* ============================================================ 小厨房
   食材 + 精力 + 灵感 → 单独调模型裁定菜式；再离谱也要出成品，只是变成黑暗料理。 */
function kitchenMetaOf(name){
  const key=String(name||'').trim();
  if(KITCHEN_MATERIALS[key]){
    const k=KITCHEN_MATERIALS[key];
    return {kind:'食',tier:Number(k.tier)||1,tags:['食'].concat(k.tags||[])};
  }
  const c=CRAFT_MATERIALS[key];
  if(c&&KITCHEN_SHARED.indexOf(key)>=0)return {kind:'食',tier:Number(c.tier)||1,tags:['食'].concat(c.tags||[])};
  return null;
}
function kitchenMaterialsInBag(){ // 厨下可用的食材：同名合并计数
  if(!state||!Array.isArray(state.inventory))return [];
  const byName={};
  for(const it of state.inventory){
    const n=Number(it&&it.count)||0;
    if(n<=0||!kitchenMetaOf(it.name))continue;
    const meta=kitchenMetaOf(it.name);
    if(!byName[it.name])byName[it.name]={name:it.name,count:0,tier:meta.tier,tags:meta.tags};
    byName[it.name].count+=n;
  }
  return Object.keys(byName).map(k=>byName[k]);
}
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
  if(mats.length>COOK_MAX_KINDS)errs.push('食材至多 '+COOK_MAX_KINDS+' 种');
  const total=mats.reduce((a,m)=>a+m.count,0);
  if(total>COOK_MAX_TOTAL)errs.push('食材总数至多 '+COOK_MAX_TOTAL+' 份');
  const delegated=input?.mode==='maid';
  const cook=delegated?kitchenMaidCooks().find(x=>x.id===input?.maidId):null;
  const energy=delegated?0:Math.round(Number(input&&input.energy));
  if(delegated){
    if(!cook)errs.push('请选择一位负责膳食的本宫宫女');
    if(kitchenDelegatedThisTurn())errs.push('本旬已请宫女代做');
  }else{
    if(!Number.isFinite(energy)||energy<COOK_ENERGY_MIN||energy>COOK_ENERGY_MAX)errs.push('精力须在 '+COOK_ENERGY_MIN+'—'+COOK_ENERGY_MAX+' 之间');
    if((Number(state&&state.energy)||0)<energy)errs.push('本旬精力不足（余 '+(Number(state&&state.energy)||0)+'）');
  }
  const inspiration=String((input&&input.inspiration)||'').replace(/\s+/g,' ').trim();
  if(inspiration.length>COOK_INSPIRATION_MAX)errs.push('灵感最多 '+COOK_INSPIRATION_MAX+' 字');
  return {ok:errs.length===0,errors:errs,data:{materials:mats,energy,inspiration,cook}};
}
function cookBuildPayload(data){
  const p=(state&&state.protagonist)||{};
  const sk=p.skills||{},relevant={};
  for(const k in sk)if(/烹饪|药理|医术/.test(k))relevant[k]=sk[k];
  return {
    time:fmtTime(),place:'小厨房',
    protagonist:{name:p.name,rank:courtLabel(p.rank),age:p.age,personality:normalizePersona(p.personality),skills:relevant},
    materials:data.materials.map(m=>({name:m.name,count:m.count,tier:m.tier,tags:m.tags})),
    cook:data.cook?{name:data.cook.name,skill:data.cook.skill,delegated:true}:{name:p.name,skill:cookSkillValue(),delegated:false},
    energy:data.cook?20:data.energy,inspiration:data.inspiration
  };
}
function cookParse(raw,data){
  const obj=craftParseJson(raw);
  const name=craftCleanText(obj.name,12);
  if(!name)throw new Error('菜式缺少名字');
  const traits=craftNormalizeTraits(obj.traits);
  const description=craftCleanText(obj.description,60)||`一道${traits[0]||'寻常'}的${data.materials[0]?data.materials[0].name:'家常'}菜。`;
  const effect=craftCleanText(obj.effect||obj.taste,100)||'入口之后，滋味一时说不清。';
  const dark=obj.dark===true||traits.some(t=>/焦糊|腥|馊|苦涩|怪味|夹生/.test(t));
  const quality=cookCapQuality(craftNormalizeQuality(obj.quality),data.cook?.skill,data.cook?.specialist&&!dark?1:0);
  const usable=obj.usable!==false;
  const pawnable=obj.pawnable!==false;
  return {name,quality,traits,tasteTags:foodTasteTags({cook:true,dark,tasteTags:obj.tasteTags,traits}),description,effect,dark,usable,pawnable};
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
function revalueCookItem(it){ // 旧档菜式按同一套重估：耗料记作「名×N」，品级查厨下食材表
  if(!it||!it.cook)return;
  const rows=Array.isArray(it.materials)?it.materials:[];
  let matValue=0,eMat=0;
  for(const raw of rows){
    const m=/^(.+?)\s*[×xX]\s*(\d+)$/.exec(String(raw||'').trim());
    const name=(m?m[1]:String(raw||'')).trim();
    const n=m?Math.max(1,Math.round(Number(m[2])||1)):1;
    const meta=kitchenMetaOf(name)||craftMaterialMeta(name);
    const tier=Math.max(1,Math.min(4,Math.round(Number(meta&&meta.tier)||1)));
    matValue+=(CRAFT_MAT_VALUE[tier]||2)*n;
    eMat+=Math.max(0,tier-1)*n;
  }
  eMat=Math.min(6,eMat);
  const labor=it.dark?0:(COOK_LABOR[it.quality]||0);
  it.matValue=matValue;it.labor=labor;
  it.craftValue=Math.max(1,Math.round(it.dark?matValue*0.5:matValue+labor));
  it.cookEnergy=it.dark?0:(COOK_RESTORE[it.quality]||0)+Math.round((Number(it.energy)||0)/10)+eMat;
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
  craftPushItemTo(s,item);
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
  if(typeof UI!=='undefined'&&UI.updateStatusbar)UI.updateStatusbar();
  item.skillGain=skillGain;item.wisdomGain=wisdomGain;
  return item;
}
async function cookMake(input,catching=null){
  if(abortCtrl)throw new Error('已有请求正在进行，稍候再下厨');
  const s=state;
  const v=cookValidate(input);
  if(!v.ok){const e=new Error(v.errors[0]||'下厨条件不足');e.cookErrors=v.errors;throw e}
  const data=v.data;
  const payload=cookBuildPayload(data);
  const userMsg='请按规则裁定这道菜。输入：'+JSON.stringify(payload);
  const interactive=catching&&!data.cook;
  const canceled=()=>Object.assign(new Error('已取消下厨'),{name:'AbortError',cookCancelled:true});
  const signal=interactive?catching.signal:undefined;
  if(signal?.aborted)throw canceled();
  let cancelListener;
  const cancellation=signal&&new Promise((_,reject)=>{
    cancelListener=()=>reject(canceled());
    signal.addEventListener('abort',cancelListener,{once:true});
  });
  let raw;
  try{
    const model=callModel(userMsg,{
      messages:[{role:'system',content:COOK_SYSTEM},{role:'user',content:userMsg}],
      maxTokens:700,
      expect:'craft',
      signal
    });
    if(interactive){
      const selection=catching.result.then(ok=>{if(ok!==true)throw canceled()});
      [raw]=await Promise.race([Promise.all([model,selection]),cancellation]);
    }else raw=await model;
  }catch(e){
    if(signal?.aborted)throw canceled();
    throw e;
  }finally{
    if(cancelListener)signal.removeEventListener('abort',cancelListener);
  }
  if(signal?.aborted)throw canceled();
  if(state!==s)throw new Error('下厨期间存档已切换，菜式未入库');
  const parsed=cookParse(raw,data);
  return cookCommit(data,parsed,s);
}
const Cook={
  quality:COOK_QUALITY,
  energy:{min:COOK_ENERGY_MIN,max:COOK_ENERGY_MAX},
  materials:kitchenMaterialsInBag,
  maidCooks:kitchenMaidCooks,
  delegatedThisTurn:kitchenDelegatedThisTurn,
  meta:kitchenMetaOf,
  validate:cookValidate,
  make:cookMake,
  parse:cookParse
};

const WL_HIGH_RANKS = {
  '贵妃':'正二品 贵妃','贤妃':'从二品 贤妃','良妃':'从二品 良妃','淑妃':'从二品 淑妃',
  '德妃':'从二品 德妃','妃':'正三品 妃','贵嫔':'正四品 贵嫔','嫔':'从四品 嫔'
};
const WL_LOW_RANKS = {
  '贵人':'正五品 贵人','才人':'从五品 才人','美人':'正六品 美人','宝林':'从六品 宝林',
  '常在':'正七品 常在','答应':'从七品 答应','选侍':'正八品 选侍','更衣':'从八品 更衣','采女':'正九品 采女'
};

function wlPick(a){return a[Math.floor(Math.random()*a.length)]}
function wlInt(a,b){return a+Math.floor(Math.random()*(b-a+1))}
function wlShuffle(a){const c=a.slice();for(let i=c.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));const t=c[i];c[i]=c[j];c[j]=t}return c}
function wlPickN(a,n){return wlShuffle(a).slice(0,n)}

/* ============================================================ 每年新人（写死的年例）
   每年正月上旬固定有一名新选秀女入宫；名字、位份、家世与性情都由前端生成，模型只演入场。
   性情从“现存妃嫔里最少见的词条”起手，组合不得与任何在位者重样，避免满宫一个模子。 */
const ANNUAL_RANKS={
  high:['贵人','才人','美人'],
  mid:['才人','美人','宝林','常在'],
  low:['宝林','常在','答应','选侍','更衣','采女']
};
function consortPersonaScan(){
  const freq={},combos=new Set();
  PERSONA_ALL.forEach(t=>freq[t]=0);
  const npcs=(state&&state.npcs)||{};
  for(const id in npcs){
    const n=npcs[id];
    if(!n||rankScoreOf(n.rank)<=0)continue;
    const tr=normalizePersona(npcTraits(n));
    if(!tr.length)continue;
    combos.add(tr.slice().sort().join('|'));
    tr.forEach(t=>{freq[t]=(freq[t]||0)+1});
  }
  return {freq,combos};
}
function freshConsortPersona(){ // 冷门词条优先、组合唯一：新人的性情一眼能和旧人分开
  const scan=consortPersonaScan();
  const order=wlShuffle(PERSONA_ALL.slice()).sort((a,b)=>(scan.freq[a]||0)-(scan.freq[b]||0));
  for(const first of order){
    const out=[first];
    for(const t of order){if(out.length>=3)break;if(personaCompatible(out,t))out.push(t)}
    for(const n of [3,2]){
      const pick=out.slice(0,n);
      if(pick.length===n&&!scan.combos.has(pick.slice().sort().join('|')))return pick;
    }
  }
  const out=[order[0]||'机敏'];
  for(const t of wlShuffle(PERSONA_ALL)){if(out.length>=2)break;if(personaCompatible(out,t))out.push(t)}
  return out;
}
function annualConsortName(short){
  const used=new Set();
  const npcs=(state&&state.npcs)||{};
  for(const id in npcs){const n=npcs[id];used.add(id);if(!n)continue;if(n.name)used.add(n.name);if(n.realName)used.add(n.realName)}
  for(const who in ((state&&state.relationships)||{}))used.add(who);
  const me=state&&state.protagonist&&state.protagonist.name;
  if(me)used.add(me);
  let surname='';
  for(const s of wlShuffle(WORLD_LIB.surnames.slice())){
    if(!used.has(s+short)){surname=s;break}
  }
  if(!surname)surname=wlPick(WORLD_LIB.surnames);
  let realName='';
  for(const g of wlShuffle(WORLD_LIB.givenNames.slice())){
    if(!used.has(surname+g)){realName=surname+g;break}
  }
  if(!realName)realName=surname+short;
  return {name:surname+short,realName,surname};
}
function annualConsortIntake(){ // 每年一次；已在此年发过则不重复（读档、重进同一旬都安全）
  if(!state)return null;
  const year=Number(state.time&&state.time.year)||1;
  if(Number(state.lastConsortYear)>=year)return null;
  state.lastConsortYear=year;
  const high=Math.random()<0.22;
  const family=high?wlPick(WORLD_LIB.highFamilies):wlPick(WORLD_LIB.lowFamilies);
  const pool=/宗室|勋贵/.test(family)?ANNUAL_RANKS.high
    :/父任县令|书香|小吏|罪臣|医家|织户/.test(family)?ANNUAL_RANKS.mid:ANNUAL_RANKS.low;
  const short=state.courtTable?wlPick(pool.filter(t=>courtVacant(state,t)))||'官女子':wlPick(pool);
  const rank=WL_LOW_RANKS[short]||rankWithGrade(short);
  const {name,realName}=annualConsortName(short);
  const traits=freshConsortPersona();
  const age=wlInt(15,19);
  const goal=wlPick(['站稳脚跟，先看清谁说得上话','寻一位靠得住的姐姐','攒些体面，好在人前不怯','替母家探一探宫里的风向']);
  const npc={known:false,metAt:fmtTime(),name,realName,rank,faction:'',age,
    profile:{traits,biography:[{time:fmtTime(),text:`今岁选秀入宫，出身${String(family||'').split('，')[0]}`,src:'听说'}],impressions:{},recent:[],depth:'初识'},
    hidden:{真实性情:personaLine(traits,'初入宫，锋芒还收着'),当前目标:goal,对主控:'新入宫，先看你在这宫里站得稳不稳'}};
  npc.avatarCat='consort';
  npc.avatar=giveAvatar(state,name,rank,traits,age,'consort');
  npc.favor=clamp01_100(10+rankScoreOf(rank)*2+wlInt(-4,8));
  npc.emperorStory=wlPick(['选秀时被帝多看了一眼，还没轮上说话','入宫那年正逢宫中办宴，只在席末露过一面','是太后宫里的人先提起的名字','没人替她说话，全凭家世与品貌入选']);
  npc.arc='眼下的心思：'+wlPick(['先认全宫里的路，免得走错门','想寻个由头去给主位请安','攒着家里带来的体己，不敢乱花','听人说起宫里旧事，正琢磨真假']);
  state.npcs=state.npcs||{};
  state.npcs[name]=npc;
  state.relationships=state.relationships||{};
  secretAssign(name,traits); // 新人自带一两条隐秘：日后查证与读心的交付物
  const cands=((state.factions)||[]).filter(f=>f&&!f.defunct&&f.leader&&rankScoreOf(f.leader)>=rankScoreOf(rank));
  if(cands.length&&Math.random()<0.4){ // 有现成靠山就挂进去；没有就暂不入派系
    const f=wlPick(cands);
    npc.faction=f.name;
    if(!f.members.includes(name))f.members.push(name);
    pruneFactionMembers(f,state);
  }
  ensureNpcSkills(npc,name);
  ensureConsortVitality(name,npc,true);
  state.npcGoalCards=state.npcGoalCards||{};
  state.npcGoalCards[name]=goal+'；下一步：先给主控递个话头，试她接不接';
  addPending(`新入宫：${dispName(name)}（${courtLabel(rank,name)}，${traits.join('、')}）。尚未照面，宜往见或探她站哪一边`);
  chronicleAdd(`${MONTHS[(state.time||{}).month]||''}，今岁选秀新人入宫：${dispName(name)}，封${courtLabel(rank,name)}，性情${traits.join('、')}。`);
  maybeNewNpcFaction(); // 新人在册，旧人也可能借势另立门户
  return npc;
}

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
  const dowager=Math.random()<0.7?Object.assign({},wlPick(WORLD_LIB.dowagers)):null;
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
      hidden:{真实性情:personaLine(queenTraits,'最重中宫体面'), 当前目标:'稳住六宫次序，不让任何一派坐大', 对主控:'尚未留意'}};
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
        当前目标:wlPick(['争一争圣心','守住现有位份','扶持自己人','看清宫里谁可用']),
        对主控:'新入宫的低位妃嫔，先看主控的分量与用处'
      }});
  }

  /* 低位妃嫔：分居各宫侧殿 */
  const lowTitles=seats?.low||wlPickN(Object.keys(WL_LOW_RANKS),5); // 低位固定五人：随机依附三系或不入
  const highForLow=consorts.filter(c=>!c.isQueen);
  for(const short of lowTitles){
    const rank=WL_LOW_RANKS[short];
    const {name,realName}=makeConsortName(short);
    const main=wlPick(highForLow);
    const traits=dealPersona(wlInt(2,3));
    consorts.push({name, realName, rank, short, age:wlInt(15,27), palace:main.palace, isQueen:false,
      faction:'', mainName:main.name,
      traits,
      family:wlPick(WORLD_LIB.lowFamilies),
      hidden:{
        真实性情:personaLine(traits),
        当前目标:wlPick(['熬出资历','攀上一门靠山','攒些银钱','不被人踩下去']),
        对主控:'同是低位，既可能结伴，也可能先踩一脚'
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
    if(factions.length&&Math.random()<0.65){
      const f=factions[i%factions.length];
      c.faction=f.name;f.members.push(c.name);
    }
  });

  /* 主控居所：选一位非皇后的高位主位 */
  const mainCandidates=consorts.filter(c=>!c.isQueen&&WL_HIGH_RANKS[c.short]);
  const main=wlPick(mainCandidates);
  const hall=residenceRankHall(proto.rank);
  const ownPalace=hall==='正殿'?restPalaces[palaceIdx]:null;
  const homePalace=ownPalace||main.palace;
  const location=homePalace.name+(ownPalace?'正殿':hall==='正殿'?'侧殿':hall);

  /* 皇嗣 */
  const maxConsortAge=Math.max(...consorts.map(c=>c.age));
  const maxHeirAge=Math.min(12,emperor.age-14,maxConsortAge-14);
  const heirCount=maxHeirAge<0?0:wlPick([0,0,1,1,1,2,2,3]);
  const heirs=[];
  for(let i=0;i<heirCount;i++){
    const age=wlInt(0,maxHeirAge);
    const mothers=consorts.filter(c=>c.age>=age+14);
    if(!mothers.length)continue;
    const mother=wlPick(mothers);
    const given=chooseHeirGiven(d.surname,proto,heirs,used);
    used.add(d.surname+given);
    heirs.push({name:d.surname+given, given, gender:Math.random()<0.6?'皇子':'皇女',
      age, mother:mother.name, traits:wlPick(WORLD_LIB.heirTraits),
      学识:wlInt(20,60), 礼仪:wlInt(20,60), 体魄:wlInt(25,65), 依赖:wlInt(40,80)});
  }

  /* 关键下人：世界级的太监总管、侍卫、太医仍从旧库取；本宫宫人另按编制从人物库抽 */
  const eunuch=wlPick(WORLD_LIB.eunuchs);
  const guard=wlPick(WORLD_LIB.guards);
  const physician=wlPick(WORLD_LIB.physicians);
  const servantSeeds=servantOpeningSeeds(proto.rank,used);
  const headSeat=servantSeeds.find(s=>s.sv.job==='掌事')||servantSeeds[0];
  const headMaid=headSeat?{name:headSeat.name,personality:headSeat.entry.traits.join('，')}:wlPick(WORLD_LIB.headMaids);
  const maids=servantSeeds.filter(s=>s.role==='maid').map(s=>({name:s.name,personality:s.entry.traits.join('，')}));

  const npcs={};
  const rels={};
  const addNpc=(name,rank,faction,traits,family,hidden,depth='初识',known=false,realName='',age=null)=>{
    if(!name||npcs[name])return;
    npcs[name]={known, metAt, name, rank, faction, realName, age,
      profile:{traits:normalizePersona(traits||[]), biography:family?[{time:metAt,text:`出身${family}`,src:'亲见'}]:[], impressions:{}, recent:[], depth},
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
      const tt=normalizePersona(c.traits||[]).join('');
      np.emperorStory=c.isQueen?'中宫多年，帝待她以礼，敬多于亲'
        :(/温厚|柔婉|细腻/.test(tt)?'曾侍过帝一场病，此后逢年节总记得她一句'
        :(/骄矜|好胜|清傲/.test(tt)?'母家势大，入宫那年十里红妆，帝也给过三分体面'
        :(kids?'膝下有子女，帝偶尔会问起孩子':'入宫几年，不功不过，牌子时有时无')));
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
      npcs[s.name].servant=s.sv;
      if(s.sv.dowry){
        npcs[s.name].known=true;
        npcs[s.name].profile.depth='相熟';
        npcs[s.name].hidden.对主控='入宫前已侍奉主控，熟悉她平日的习惯';
        npcs[s.name].profile.biography.push({time:metAt,text:s.sv.origin,src:'亲见'});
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
  protagonist.attributes={...protagonist.attributes,忌惮:openingFearByRank(protagonist.rank)};
  const backstory=normalizeFamilyBackstory(protagonist.familyBackstory);
  if(backstory)protagonist.familyBackstory=backstory;
  else delete protagonist.familyBackstory;
  protagonist.maids=maids.map(m=>m.name);
  protagonist.points=protagonist.points||0;
  protagonist.health=protagonist.health||'康健';
  protagonist.salary=`每月${monthlySalaryFor(protagonist.rank)}两，月初份例领取`;
  protagonist.special='宫斗系统已激活；首个主线任务见剧情账';
  protagonist.security='入口两道手，药食先验';
  protagonist.settleRule='并行多事时主收益打折＋一项附带收益';

  const openingName=id=>table?npcLifeName(id,{courtTable:table,npcs}):id;
  const state={
    game:'带着系统去宫斗', saveVersion:'web-2', turn:0,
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
    protagonist, npcs, servantIds:servantSeeds.map(s=>s.name), servantMeta:{affinityUnified:true},
    relationships:rels, npcMeets:Object.fromEntries(servantSeeds.filter(row=>row.sv.dowry).map(row=>[row.name,6])), npcMeetsV:1, // 陪嫁入宫前已相熟，其他人的新档会面账从零起
    system:{mainQuests:'命途未定', activeQuest:'入梦定途', points:100, shop:[] /* 货色由 refreshShop 按旬轮换填入 */},
    inventory, items:{}, pending:ownPalace?[]:[{t:`向主位${openingName(main.name)}请安，认一认宫里的人`,touch:1}], // touch=第1旬：新档首条琐事不当发酵处理
    plots:[], plotLedgerV1:true, pawnFix1:true, mainLine:null,
    chronicle:[{time:fmtTime(time),text:`${backstory?'入宫':'选秀入宫'}，初封${courtLabel(proto.rank,'',{courtTable:table})}，居${location}；迷糊蝶引路，入梦相问。`}],
    plotMeta:{lastEventTurn:-99,lastBigTurn:-99,rollTurn:-1,graceTurn:3},
    npcGoalCards:{
      ...(ownPalace?{}:{[main.name]:`稳住主位与宫务；正在看新入宫的低位妃嫔是否可用。下一步：等主控来请安`}),
      '皇帝':`前朝求稳，后宫不喜生事；下一步：看今岁${backstory?'入宫':'选秀'}的新人里有没有可留意者`,
      ...(factions[0]?{[factions[0].leader]:`${factions[0].goal}；${factions[0].stance}。下一步：先试探新入宫的低位妃嫔`}:{})
    },
    recentConfirmedFacts:[
      `${d.name}${era}${eraYear}年三月上旬入宫，初封${courtLabel(proto.rank,'',{courtTable:table})}，居${location}${ownPalace?'': '，主位'+openingName(main.name)}`,
      `当今帝${emperor.name}${emperor.traits?'，'+emperor.traits:''}`,
      `${dowager?dowager.title+'在世，'+dowager.stance:'太后已崩逝'}`,
      '迷糊蝶入梦引路，命途待定'
    ],
    nextStep:'从住处安排第一旬生活重心'
  };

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
    '你站在殿门前，忽然明白，从今往后，每一步都要自己走。',
    '宫墙很高，春日的日头落在檐角。你攥了攥袖口，没有回头。',
    '远处传来更漏声。你知道自己没有退路，也不打算退。',
    '风从廊下过，吹动新换的宫装。你把腰背挺直了些。'
  ]);
  const maidFlavor=wlPick([
    '宫人手脚麻利，话却不多；你看得出来，这些人还在看你这个新主子的分量。',
    '两个宫女一个爱笑，一个沉静，替你归置箱笼时，眼睛都往那几匹料子上瞟。',
    '掌事姑姑说话滴水不漏，问一句答一句，倒把宫里的规矩先摆在了前头。'
  ]);
  const familyLabel=(protagonist.family||'').split('：')[0]||'寒门';
  const heirLine=heirs.length
    ? heirs.slice(0,2).map(h=>`${h.gender}${h.name}${h.age}岁，养在${openingName(h.mother)}名下`).join('；')
    : (hasQueen?(table?courtLabel('皇后',consorts[0].name,state):'皇后')+'膝下犹空':'宫中膝下犹空');
  const factionLine=factions.length?factions.map(f=>f.name).join('、')+'各有各的往来':'六宫表面和气';
  const paras=[
    `${d.name}国立国${d.years}，当今国号${d.name}，年号${era}，帝${emperor.name}在位第${eraYear}年。${d.flavor}。帝今年${emperor.age}岁${emperor.traits?'，'+emperor.traits:''}。`,
    `${era}${eraYear}年三月初，这届选秀毕了。你名叫${protagonist.name}，出身${familyLabel}，经选秀入宫，初封${courtLabel(protagonist.rank,'',state)}，居${location}${ownPalace?'':'，主位'+openingName(main.name)}。${homePalace.flavor}。宫门在身后合上时，你听见铜环轻轻一响。`,
    `${dowager?dowager.title+'尚在，'+dowager.stance:'太后已崩逝'}。这宫里原有${consorts.length}位有名有份的妃嫔。${factionLine}；${heirLine}。${ownPalace?'内务府遣人交割新赐宫室。':'主位'+openingName(main.name)+'遣人传话，说今日不必过去，明日晨起再叙。'}你把这些名字一一记下，知道往后的日子，多半要和这些人打交道。`,
    `${headMaid.name}领着${protagonist.maids.join('、')}来迎，行礼时口称“${consortHonorific(protagonist.rank)}”。${ownPalace?'正殿陈设清雅，窗下摆着一盆半开的兰。':'侧殿不大，一榻一几，窗下摆着一盆半开的兰。'}${maidFlavor}`,
    `廊下落着最后一线天光。一只朱蝶绕过你的袖口，飞在前头，到了殿门才肯停。领路的宫人从它身旁走过，眼皮也没抬。`,
    closing
  ];
  if(backstory)paras[1]=`${era}${eraYear}年三月初，你以${courtLabel(protagonist.rank,'',state)}的位份入宫，居${location}${ownPalace?'':'，主位'+openingName(main.name)}。${homePalace.flavor}。宫门在身后合上时，你听见铜环轻轻一响。\n\n${backstory}`;
  const text=paras.join('\n\n');
  const storyPages=[
    {title:'宫门之外',text:`${paras[0]}\n\n${dowager?dowager.title+'尚在，'+dowager.stance:'太后已崩逝'}。${factionLine}；${heirLine}。朝堂看似升平，红墙之内却从不曾真正安静。`},
    {title:'初入红墙',text:`${paras[1]}\n\n${paras[3]}\n\n${backstory?'往后的日子，从这重宫门里起算。':'家乡、父母与闺中旧日，都留在了那声铜环之外。往后一个「小主」，便是你在这宫里的姓名。'}`},
    {title:'入梦',text:`夜里，你又瞧见了那只朱蝶。它在帐角合拢翅膀，轻声道：「唤我迷糊蝶便好。前头有三条路，我领你去看看。」\n\n帐外的宫人睡得很沉，谁也没听见。`}
  ];
  const tutorial=[
    {title:'入宫',depth:'',text:[paras[0],paras[1],paras[5]].join('\n\n'),unlock:[]},
    {title:'六宫格局',depth:'听说',
      text:paras[2]+'\n\n'+`掌事姑姑说，几处派系各有领头的人：${state.world.factionLeaders.map(f=>`${f.name}以${f.leader}为首`).join('；')}。这些名字先记下，往后遇上了，才知谁该敬、谁该避。`,
      unlock:[main.name,...state.world.factionLeaders.map(f=>f.leader),...heirs.map(h=>h.name)]},
    {title:'住处与身边人',depth:'初识',
      text:paras[3]+'\n\n'+`往后每一旬，你有精力一百：修习才艺耗十五，出门拜访、料理宫务各耗二十，往御花园散步闲逛耗十，用一件东西耗五；精力见了底会当场昏厥，伤的是体质。乏了不必硬撑——就此歇下、进入下一旬，精力自然回满，不耗什么。日子怎么排，要你自己拿主意。\n\n体质是气血，先天根基各有高下，状态页写作「体质　气血／根基」。散步、药膳能把气血养回根基，却养不过根基，高出的部分每旬还会回落；想拔高根基，得靠长期的锻炼与调理。气血太低易病，孕产也多凶险。`,
      unlock:[headMaid.name,...maids.map(m=>m.name)]},
    {title:'迷糊蝶',depth:'',
      text:paras[4]+'\n\n'+`迷糊蝶只对你一人可见。它带你去看三条命途，由你选定一条：十章，每章有门槛与一场必须演出来的关目，不设期限，都到了才过阶。点宫务·行事里的「要紧事」，在长远目标里可看命途走到第几阶、还差什么。\n\n完成任务得积分，积分可在商城换道具；道具能改属性、改关系，也能在要紧时救你一命。便宜的读心笺还能窥见一人此刻对你的真实心意。当前积分 100，点顶栏「积分」即可打开商城；商城道具每三旬刷新。`,
      unlock:[]},
    {title:'第一旬',depth:'',
      text:`从这一旬起，没有现成的路。你可以先熟悉住处${ownPalace?'':'、去给主位'+openingName(main.name)+'请安'}、认一认宫人，或闭门修习。每做一件事耗精力，做完一件，还可接着安排下一件。\n\n才艺只带你入宫时会的这一两门；其余诸艺，可以往藏书阁寻书入门；与人好感达 ${SKILL_INTEL_BOND} 后，可在人物档案查看其才艺，再向精熟者求师。\n\n下方【状态】【行囊】【人物】随时可查。人物谱只记你听说过、打过交道的人——没见过的人，不会凭空出现在册子上。\n\n点【开始第一旬】，从四件事里挑一件最要紧的。`,
      unlock:[]}
  ];

  const news=[
    `${dowager?dowager.title+'尚在，'+dowager.stance:'太后已崩逝'}`,
    `${factions.map(f=>f.name).join('、')}在宫中各有往来`,
    heirs.length?`${heirs[0].gender}${heirs[0].name}${heirs[0].age}岁`:'宫中暂无皇嗣'
  ].join('；')+'。';

  const topSkill=Object.keys(protagonist.skills||{})[0];
  const options=[
    '往御花园散步，认一认宫中路径',
    ownPalace?'往中宫请安':`去给主位${openingName(main.name)}请安`,
    '认一认身边宫人，理清宫务',
    topSkill?`闭门修习才艺·${topSkill}`:'闭门修习才艺·读书习字'
  ];

  return {
    state, text, tutorial, storyPages,
    news,
    todo:ownPalace?[]:[`向主位${openingName(main.name)}请安`],
    options
  };
}
const HEQIN_EPITHET='宁';
const HEQIN_TITLE=HEQIN_EPITHET+'妃';
const HEQIN_OPENING_TEXT=[
  '合卺酒还没动。皇帝推来一封信，封口压着雁国的旧印。你认得印角那道缺口：小时候母亲嫌印石太沉，失手在窗台上磕过一回。',
  '「鸿胪寺把它夹在降表后头送进来的。」他收回手，「朕没拆。」',
  '那是母亲在城破前写的信。她说今年杏花开得早，还问你早饭吃了什么。城破那日，她和父亲都没能出来。你没有再往下读，当着他的面把信叠好，收进袖中。',
  '皇帝举起酒盏，你抬眼看着他。雁国已亡，他给你的封号偏偏是个「宁」字。直到他离开，你才想起旧宫带来的侍女临行前说的那句话：兄长逃出去了。若要寻他，往后只能托信得过的人私递。案上一只朱蝶轻轻振翅，朝你身后的帘子飞去。'
].join('\n\n');
const HEQIN_OPENING_FACT='大婚夜，帝将先王后生前未拆的信交给宁妃；宁妃当面收下，没有念出内容。';
const HEQIN_OPENING_LEGACY_CHOICES={
  open:{label:'当面拆信，只念家中平安',result:'你在他面前拆开，只念了母亲报平安的那一句。余下家常，他没叫你读。离开时，他只道：「今日这一封，留给你。」',next:'打听雁国下一封家书会由谁送进宫'},
  ask:{label:'先问：这封信为何到了陛下手里？',result:'他看了你片刻，说是鸿胪寺把信同议和公文一起送了进来。「私信与国书，原该分开走。」他留下封缄未动的信，却没有说此例从何时起算。',next:'向掌事姑姑打听两国书信是否能分开递送'},
  terms:{label:'先谈规矩：臣妾日后写回去的信，也要御览吗？',result:'他收回了推信的手。「国书依国礼，家书另议。你若有章程，写来给朕看。」酒仍未动；他把那封信留在了案上。',next:'拟一条雁国家书的递送章程，再择机呈给皇帝'}
};
const HEQIN_OPENING_CHOICES={
  open:{label:'拆信，只念母亲报平安的那句',title:'母亲的近况',result:'「母亲说，她一切都好。」你折起信纸。他看见了，也没再问，只把你的酒盏往前挪了挪。',next:'托青禾打听母亲近况'},
  ask:{label:'把信按住：「臣妾想一个人看。」',title:'给母亲回信',result:'他看了看你按在信封上的手，把手边的灯推近了些。「好。朕出去等。」珠帘落下，你这才拆开母亲的信。',next:'给母亲回一封家书'},
  terms:{label:'「这封我拆。下一封，能直接送给我吗？」',title:'下封家书怎么送',result:'「你拆吧。」他把手从案上收回去。「至于下一封，明日我让送信的人来。你想怎么收，当面告诉他。」',next:'问送信的人，往后能否将家书直接送到殿里'}
};
function heqinOpeningReply(route){
  const choices=route?.replyVersion===2?HEQIN_OPENING_CHOICES:HEQIN_OPENING_LEGACY_CHOICES;
  return Object.hasOwn(choices,route?.reply)?choices[route.reply]:null;
}
function buildHeqinOpening(table=null,emperorPersona=''){
  const rank=rankWithGrade('妃');
  const skills=Object.fromEntries(shuffled(ART_SKILLS).slice(0,4).map(skill=>[skill,30]));
  const s=buildOpeningWorld({emperorPersona,name:'闻人令仪',age:20,rank,family:'雁国遗族：父母殁于国破，兄长在逃',origin:'雁国都城',
    attributes:{体质:60,才华:65,外貌:65,忌惮:20},constitutionBase:60,skills,
    silver:80,points:100,health:'康健',maids:[]},table).state;
  const occupied=new Set([s.world.mainPalace,'椒房殿',...s.world.factionLeaders.map(f=>String(f.name).replace(/一系$/,''))]);
  const hall=residenceParts(s,s.world.residence)?.hall==='正殿'?s.world.mainPalace:WORLD_LIB.palaces.find(p=>!occupied.has(p.name)).name;
  s.location=hall+'正殿';
  Object.assign(s.world,{mainConsort:'',mainPalace:hall,residence:s.location});
  const grantedTitle=HEQIN_EPITHET+courtLabel('妃','',s);
  s.lastNode='雁国覆亡，册封'+grantedTitle+'，居'+s.location;
  s.protagonist.rankEpithet=HEQIN_EPITHET;
  s.openingRoute={id:'heqin',title:grantedTitle,motherland:'雁国',reply:null,secretVersion:HEQIN_SECRET_VERSION};
  s.tutorialDone=true;
  s.tutorialOpening={phase:'heqin'};
  s.pending=[];
  s.chronicle=[{time:fmtTime(s.time),text:s.lastNode+'；大婚之夜，帝携雁国家书而来。'}];
  s.recentConfirmedFacts=[s.lastNode,'雁国已亡，父母亡故，兄长在逃；主控未曾参加选秀。',grantedTitle+'是帝册封的名分，不代表私下恩宠。'];
  s.npcGoalCards={'皇帝':'以册封安定雁国余部；观'+grantedTitle+'行事，不预设情意。'};
  s.nextStep='';
  prepareHeqinFamily(s);
  return s;
}

function unlockNpc(name,depth='听说'){ // 渐进解锁：听说过/打过交道后才进人物谱
  if(!state||!state.npcs)return;
  const n=state.npcs[name];if(!n)return;
  n.known=true;
  n.profile=n.profile||{traits:[],biography:[],impressions:{},recent:[],depth:'初识'};
  if(depth)n.profile.depth=depth;
  if(!state.relationships[name])state.relationships[name]={type:'好感',value:0};
  if(depth==='听说'&&Array.isArray(n.profile.biography)&&!n.profile.biography.some(b=>b.src==='传闻')){
    n.profile.biography.unshift({time:fmtTime(),text:'在宫中听人提起过此人',src:'传闻'});
  }
}

const WHO_PLACEHOLDER=/^(宫中来人|来人|某人|某某|众人|宫人|宫女|太监|内侍|侍女|嬷嬷|姑姑|不详|未知|无名|此人|对方|旁人|无|你|我|主控)$/;
function isPlaceholderWho(who){ // 「…」「某人」这类占位不是人：当作没写，交给 parts 与叙述去认人
  const w=String(who==null?'':who).trim();
  if(!w)return true;
  if(/^[\s.。·…⋯、，,．\-—－_~～?？!！:：;；'"“”‘’*＊]+$/.test(w))return true;
  return WHO_PLACEHOLDER.test(w);
}
const ANON_BANQUET_CAST=['席间内侍','席间宫女','席间嬷嬷','席间侍卫','席间宫人','席间来客'];
const SCENE_PUBLIC_CAST_RULE='宴席、庆典等公开场合禁止从随机候选库或凭空取姓名：有名字和正式台词的人必须已在本档名册中，身份不变；需要添茶、传话或领路，写无名的席间内侍、宫女或侍卫，不为其建档或结算私交。按名册身份用代词：内侍、侍卫用「他」，宫女、嬷嬷用「她」，身份不明直接称职司。不能把侍卫写成内侍。';
function anonymousBanquetRole(name,words=''){
  if(ANON_BANQUET_CAST.includes(name))return name;
  if(/内侍|太监|宦官|公公/.test(name)||/奴才/.test(words))return '席间内侍';
  if(/嬷嬷|姑姑/.test(name))return '席间嬷嬷';
  if(/宫女|侍女/.test(name)||/奴婢/.test(words))return '席间宫女';
  if(/侍卫|护卫/.test(name))return '席间侍卫';
  if(/添茶|奉茶|引路|通传|端茶/.test(words))return '席间宫人';
  return '席间来客';
}
function guardBanquetCast(p){
  if(!p||typeof p!=='object')return p;
  const sc=p.scene;
  const known=x=>canonicalSceneWho(x);
  const removed=new Map();
  if(sc&&typeof sc==='object'){
    const parts=Array.isArray(sc.parts)?sc.parts:[];
    const speakerPart=x=>x&& !/^(?:quote|quoted|cite|citation|refer|references|引用|转述|引述|narr|旁白)$/i.test(String(x.type||x.t||x.role||''));
    const raw=[sc.who,p.eventSource,...(Array.isArray(sc.speakers)?sc.speakers:[]),...parts.filter(speakerPart).map(x=>x.who)].map(x=>String(x||'').trim());
    for(const name of new Set(raw)){
      if(!name||isPlaceholderWho(name)||ANON_BANQUET_CAST.includes(name))continue;
      const id=known(name);
      const staffText=parts.filter(x=>speakerPart(x)&&(String(x.who||'').trim()===name||(!x.who&&name===sc.who)))
        .map(x=>String(x.text||x.content||x.line||'')).join(' ')|| (name===sc.who?String(sc.line||''):'');
      const n=(state?.npcs||{})[id]||{};
      const cls=libAvatarCat(n.realName||n.name||name);
      const guard=cls==='guard'||/侍卫|护卫/.test(n.rank||'');
      if(!id||(guard&&/奴才/.test(staffText)&&/添茶|奉茶|茶盏|伺候|传话|回禀/.test(staffText))){
        removed.set(name,anonymousBanquetRole(name,staffText));
      }
    }
    const get=w=>removed.get(String(w||'').trim())||w;
    if(sc.who)sc.who=get(sc.who);
    if(p.eventSource)p.eventSource=get(p.eventSource);
    if(Array.isArray(sc.speakers))sc.speakers=[...new Set(sc.speakers.map(get))];
    for(const x of parts)if(x?.who)x.who=get(x.who);
    const replace=t=>typeof t==='string'?[...removed].sort((a,b)=>b[0].length-a[0].length).reduce((v,[from,to])=>v.replaceAll(from,to),t):t;
    p.narrative=replace(p.narrative);sc.line=replace(sc.line);
    for(const x of parts)if(x&&typeof x==='object')for(const field of ['text','content','line','dialogue'])if(typeof x[field]==='string')x[field]=replace(x[field]);
    if(Array.isArray(sc.ledger))sc.ledger=sc.ledger.map(replace);
    for(const list of [p.options,sc.options])if(Array.isArray(list))for(let i=0;i<list.length;i++){
      if(typeof list[i]==='string')list[i]=replace(list[i]);
      else if(list[i]&&typeof list[i].text==='string')list[i].text=replace(list[i].text);
    }
    const patch=p.statePatch;
    if(patch&&typeof patch==='object'){
      const refs=[...removed.keys(),...ANON_BANQUET_CAST];
      const blocked=w=>refs.some(n=>w===n||w.startsWith(n+'.'));
      for(const k of Object.keys(patch)){
        const relation=/^(?:relationships|npcMemories|npcGoals|npcActivities|emperorFavor|emperorStory)\.(.+)$/.exec(k);
        if(relation&&blocked(relation[1]))delete patch[k];
        else if(/^(?:relationships|npcMemories|npcGoals|npcActivities|emperorFavor|emperorStory)$/.test(k)&&patch[k]&&typeof patch[k]==='object')
          patch[k]=Object.fromEntries(Object.entries(patch[k]).filter(([who])=>!blocked(who)));
      }
    }
  }
  // 宴席不能把随机姓名补录为正式人物，也不能借该回合改动在册者身份。
  if(Array.isArray(p.dossier))p.dossier=p.dossier.filter(d=>d?.npc&&known(d.npc)&&!removed.has(d.npc)).map(({rank,realName,...d})=>d);
  return p;
}
function sceneServantSelf(who){
  const id=canonicalSceneWho(who);
  if(!id||id===state?.protagonist?.name)return '';
  const npc=state?.npcs?.[id];
  const role=npc?.servant?.role||avatarClassOf(npc?.realName||npc?.name||id,npc?.rank||'');
  return {maid:'奴婢',eunuch:'奴才',matron:'老奴'}[role]||'';
}
function sceneServantSpeech(who,text){
  if(!text.includes('本宫'))return text;
  const proper=sceneServantSelf(who);
  if(!proper)return text;
  // Only a servant's direct speech, and only a clearly borrowed first-person subject.
  // Keep quotes, actions, reported words and references to the residence intact.
  const protectedSpan=/(「[^」]*(?:」|$)|『[^』]*(?:』|$)|“[^”]*(?:”|$)|"[^"]*(?:"|$)|（[^）]*(?:）|$)|\([^)]*(?:\)|$))/u;
  return text.split(protectedSpan).map((piece,i)=>i%2?piece:piece.replace(/[^。！？；;\n]+/gu,clause=>{
    if(/(?:娘娘|小主|主子|主控)[^，、：:]{0,9}(?:说|道|称|问|写|嘱咐|吩咐|交代)|(?:原话|原句|转述|复述|信上|信里)(?:是|写|说)?/.test(clause))return clause;
    return clause.replace(/(^|[，、：:\s]|(?:药|东西|这事|此事|礼|信))本宫(?=[不没未已自要会能定愿也却只今明亲便就可应须还替来去送拿取带转递办回知晓听记领在先]|这就|一定|当即|问(?:过|了|清|到|明白|得)|查(?:过|了|清|到|明白|得)|打听(?:过|了|到|清楚)|见(?:过|了|到)|看(?:过|了|到))/gu,(_,before)=>before+proper);
  })).join('');
}
function sceneNpcSpeech(who,text){
  text=sceneServantSpeech(who,text);
  if(!text.includes('小主'))return text;
  const id=canonicalSceneWho(who),npc=state?.npcs?.[id];
  if(!npc||!isConsortNpc(id,npc)||isServantWho(id))return text;
  const p=state.protagonist;
  if(!p?.name)return text;
  const title=sceneAddress(id)?.callMe;
  if(!title||title==='小主')return text;
  // Only clear second-person usage. Quotes, stage directions and reports keep their words.
  const protectedSpan=/(「[^」]*(?:」|$)|『[^』]*(?:』|$)|“[^”]*(?:”|$)|"[^"]*(?:"|$)|（[^）]*(?:）|$)|\([^)]*(?:\)|$))/u;
  return text.split(protectedSpan).map((part,i)=>i%2?part:part.replace(/([^。！？；;\n]+)/gu,clause=>{
    if(/(?:听说|听见|转述|传话|原话|信上|信里|说是|说小主|称小主|叫小主)/u.test(clause))return clause;
    return clause.replace(/(^\s*|[，,]\s*)小主(?=[，,。！？：；\s]|$|这[一几两]向|这[几两]日|今[日儿夜]|近来|可(?:还|曾|要|知|好|愿|有|能|吃|肯|想)|也(?:请|尝|坐|来)|且|请|先|只管|莫|别|不必|要不要|怎么|觉得|看呢|……)/gu,(_,before)=>before+title);
  })).join('');
}
function sceneActPronoun(who,part){
  const text=String(part?.text||'');
  if(part?.type!=='act'&&!(part?.type==='say'&&/^[（(]/.test(text)))return text;
  const id=canonicalSceneWho(who);
  const npc=(state?.npcs||{})[id];
  const cls=libAvatarCat(npc?.realName||npc?.name||who);
  const labels=String(who||'')+' '+String(npc?.rank||'');
  const male=/内侍|太监|宦官|公公|侍卫|侍卫长/.test(labels)||['eunuch','guard'].includes(cls)||npc?.servant?.role==='eunuch';
  if(!male)return text;
  return text.replace(/^([（(]?\s*)她(?!们)/,'$1他');
}
// 到场、遣使和引话分开。姓名只用来找存档键，叙事和称呼用当前位号。
function sceneNameNow(text,s=state){
  if(!s||!text||typeof text!=='string')return text;
  // 名册键只留下初封时的名字。接连晋降时，上一阶的称号也会出现在刚发生的对白里。
  const aliases=new Map(),current=new Set();
  const remember=(old,label)=>{
    if(typeof old!=='string'||old.length<2||!text.includes(old)||!label||label.includes(old))return;
    aliases.set(old,aliases.has(old)&&aliases.get(old)!==label?'':label);
  };
  if(s.protagonist?.rank){
    const p=protagonistRankParts(s),label=consortTitleOf(s.protagonist.name,p.rank,p.epithet,s);
    current.add(label);
    remember(s.rankProg?.previousTitle,label);
  }
  for(const [id,n] of Object.entries(s.npcs||{})){
    if(!n||!isConsortNpc(id,n))continue;
    const label=npcLifeName(id,s);
    current.add(label);
    if(!n.lifeArc?.rankChanged&&!s.courtTable)continue;
    for(const from of [id,n.name,n.lifeArc?.previousTitle])if(from!==n.realName)remember(from,label);
  }
  for(const [old,label] of aliases){
    if(!label||current.has(old))continue; // 别人的现称、两人用过的旧称都不能凭字面调换身份
    text=text.replaceAll(old,(from,i,line)=>{
      const before=line.slice(Math.max(0,i-16),i);
      return /(?:当年|旧称|原称|那时|从前|还是|未晋封时)[^，。！？]{0,8}$/u.test(before)?from:label;
    });
  }
  return text;
}
function scenePresentHere(id,stage,entrance=false){
  if(!id||!stage)return false;
  const plain=String(stage).replace(/「[^」]*」|“[^”]*”|『[^』]*』/gu,'');
  if(entrance)return whoNamesOf(id).some(name=>plain.split(name).slice(1).some((rest,i)=>
    !/(?:等|等到|要是|倘若|如果|若|盼|请|去叫|昨日|说起|听说)[，、 ]*$/u.test(plain.split(name)[i])&&
    /^(?:本人|亲自|这才|这时|也|已|正|忽然|随后|从[^，。！？]{1,9}|掀帘|缓步|款步|一同|刚|闻声|随即|自[^，。！？]{1,9})*(?:进殿|入殿|进来|入内|进了|进门|走进|走了进|走来|现身|到场|来到|赶到|到了门|赶来|进屋)/.test(rest)));
  return whoNamesOf(id).some(name=>plain.split(name).slice(1).some(rest=>
    /^(?:本人|亲自|这才|这时|也|已|正在?|就|忽然|随后|从[^，。！？]{1,9}|掀帘|缓步|款步|微微|一同|刚|闻声|随即|自[^，。！？]{1,9})*(?:进殿|入殿|进来|入内|进了|进门|走进|走了进|走来|现身|到场|来到|在场|落座|坐在|站在|上前|在旁|在座|行礼|起身|开口|应声|迎了出来|抬眼|向你|答道|开了口|笑道|抬手|递来|端起|握住|看着你)/.test(rest)));
}
function sceneStageText(p){
  return [p?.narrative,...(Array.isArray(p?.scene?.parts)?p.scene.parts:[])
    .filter(x=>['narr','narration','旁白'].includes(x?.type||x?.t)).map(x=>x.text)].filter(Boolean).join(' ');
}
function sceneEnvoy(p){
  if(!p?.scene||p._fest||p._promotion)return null;
  const sc=p.scene,parts=Array.isArray(sc.parts)?sc.parts:[];
  const speech=[sc.line,...parts.filter(x=>x?.type==='say').map(x=>x.text)].join(' ');
  const stage=sceneStageText(p);
  // 转述的旧闻不能把正在说话的妃嫔变成使者。只认当场经过，或使者本人的自陈。
  const plain=t=>String(t||'').replace(/「[^」]*」|“[^”]*”|『[^』]*』/gu,'');
  const servant=/奴婢|奴才|我家主子|奉命/.test(plain(speech))||isServantWho(sc.who);
  const material=[stage,...parts.filter(x=>x?.type==='act').map(x=>x.text),servant?speech:''].map(plain).join(' ');
  if(!/(?:派|遣|托|打发|身边|宫里|宫中|命|叫|差|奉|替|传话|捎话|带话|让奴)/.test(material))return null;
  for(const [id,n] of Object.entries(state.npcs||{})){
    if(!isConsortNpc(id,n)||npcStoryExit(state,id)||scenePresentHere(id,stage))continue;
    for(const name of whoNamesOf(id)){
      const at=material.indexOf(name);
      if(at<0)continue;
      const left=material.slice(Math.max(0,at-12),at),right=material.slice(at+name.length,at+name.length+32);
      if(/(?:听说|上回|从前|昨日|那日|提起|记得|传闻|前些日子)[^。！？]*$/.test(left))continue;
      const sent=right.match(/^(?:宫里|宫中|殿里|身边|手下|亲自|又|特意|便|的|正|才|已|刚)*(?:差|叫|让|派|遣|命|托|使|打发)(?:了|来|人|身边|自己|贴身|一名|个|一位|小|的|宫里|心腹|过来|当值)*(宫女|宫人|内侍|太监|侍女|嬷嬷|姑姑|奴婢|奴才)/);
      const maid=right.match(/^(?:身边|宫里|宫中|殿里|门下|的)(?:的|当值|掌事|小|一名|那名|贴身|大)*(宫女|宫人|内侍|太监|侍女|嬷嬷|姑姑)/);
      const speaks=/奉$|替$|代$/.test(left)&&/^(?:之命|的意思|的吩咐|的命|来|传|送|带|问|递)/.test(right);
      if(!sent&&!maid&&!speaks&&!(servant&&/^(?:差|打发|派|托|遣)(?:了|来)?人/.test(right)))continue;
      if(!servant&&parts.some(x=>x?.type==='say'&&isConsortNpc(canonicalSceneWho(x.who),state.npcs[x.who])&&canonicalSceneWho(x.who)!==id))continue;
      const role=sent?.[1]||maid?.[1]||(/奴才/.test(speech)?'内侍':'宫女');
      const explicit=[...parts.filter(x=>['act','say'].includes(x?.type)).map(x=>x.who),sc.who]
        .find(w=>!isPlaceholderWho(w)&&isServantWho(w)&&!isConsortNpc(w,state.npcs[w]));
      return {from:id,who:explicit||'传话'+({奴婢:'宫女',奴才:'内侍',太监:'内侍'}[role]||role)};
    }
  }
  return null;
}
function sceneEnvoyBrief(scene){
  const e=scene?.envoy;
  if(!e)return '';
  const sender=dispName(e.from);
  return '\n【当场】说话的是'+e.who+'，奉'+sender+'之命来。'+sender+'本人不在场。来人只知交代给自己的话和眼前所见，只能代为转达。转引原话用 quote 标原主。此刻不替原主表态、承诺或结算私交。';
}
function guardScenePresence(p,ctx){
  if(!p||ctx?.banquet||ctx?.destiny||p._fest)return '';
  const sc=p.scene;
  if(typeof p.narrative==='string')p.narrative=sceneNameNow(p.narrative);
  if(!sc)return ctx?.envoy&&scenePresentHere(ctx.envoy.from,p.narrative)?sceneEnvoyBrief(ctx):'';
  if(sc.parts&&(!Array.isArray(sc.parts)||sc.parts.some(x=>x&&!x.type||x?.type&&!x.text))&&
      typeof Game!=='undefined'&&Game.sceneParts){
    const normalized=Game.sceneParts(sc);
    if(normalized?.length)sc.parts=normalized;
  }
  const parts=Array.isArray(sc.parts)?sc.parts:[];
  if(typeof sc.line==='string')sc.line=sceneNameNow(sc.line);
  for(const x of parts)if(x&&x.type!=='quote'&&typeof x.text==='string')x.text=sceneNameNow(x.text);
  const e=ctx?ctx.envoy:sceneEnvoy(p);
  if(!e)return '';
  const isSender=w=>w&&(canonicalSceneWho(w)||w)===e.from;
  // 有本人入场的明文，且真有她自己的台词，才算当面交接。
  if(ctx&&scenePresentHere(e.from,sceneStageText(p),true)&&
    (parts.some(x=>x?.type==='say'&&isSender(x.who))||!parts.length&&sc.line&&isSender(sc.who)))return '';
  const onStage=parts.filter(x=>['act','say'].includes(x?.type));
  const speech=[sc.line,...onStage.filter(x=>x.type==='say').map(x=>x.text)].join(' ').replace(/「[^」]*」|“[^”]*”/g,'');
  if(ctx&&(/本宫|嫔妾|臣妾/.test(speech)||scenePresentHere(e.from,sceneStageText(p))||
      onStage.some(x=>x?.type==='act'&&scenePresentHere(e.from,x.text))||
      (isSender(sc.who)||onStage.some(x=>isSender(x.who)))&&!/奴婢|奴才|我家|主子|回禀|转告|原话/.test(speech)))
    return sceneEnvoyBrief(ctx);
  // 开场已明写遣使，却把主人的原话标成 say 时，只作引语。续聊须走上面的在场校验。
  if(!ctx&&/本宫|嫔妾|臣妾/.test(speech)){
    const quote=text=>({type:'quote',who:e.from,text});
    if(sc.line&&!parts.some(x=>x.type==='say')){
      parts.push(quote(sc.line));sc.parts=parts;delete sc.line;
    }
    for(const x of parts)if(x?.type==='say'&&/本宫|嫔妾|臣妾/.test(x.text)&&
      (isSender(x.who)||!x.who||isPlaceholderWho(x.who)))Object.assign(x,quote(x.text));
  }
  sc.who=e.who;
  if(Array.isArray(sc.speakers))sc.speakers=sc.speakers.filter(w=>!isSender(w));
  for(const x of onStage)if(isSender(x.who)||isPlaceholderWho(x.who))x.who=e.who;
  return '';
}
function sceneSpeaker(p,sc){ // 定对话对方：模型漏写 who 或写成「…」时，先认 parts 里的 say.who／拜访对象，再从叙述里认人
  const retired=storyExitAliases(state);
  const envoy=sceneEnvoy(p);
  if(envoy)return envoy.who;
  const raw=String((sc&&sc.who)||(p&&p.eventSource)||'').trim();
  if(!isPlaceholderWho(raw)&&!retired.has(raw))return raw;
  const parts=Array.isArray(sc&&sc.parts)?sc.parts:[];
  const isQuote=x=>/^(quote|quoted|cite|citation|refer|references|引用|转述|引述)$/i.test(String((x&&(x.type||x.t||x.role))||'').trim());
  const partWho=[...new Set(parts.filter(x=>!isQuote(x)).map(x=>String((x&&x.who)||'').trim()).filter(w=>!isPlaceholderWho(w)&&!retired.has(w)))]; // quote 的 who 是原话者，不是对话对方
  if(partWho.length===1)return partWho[0];
  if(!isPlaceholderWho(sceneWhoHint)&&!retired.has(sceneWhoHint))return sceneWhoHint; // 主动拜访：拜访对象比叙述里被提及的人更可靠
  if(partWho.length>1)return partWho[0]; // 一轮里几个人都开了口：认最先开口的那个
  const line=sceneStageText(p);
  const npcs=(state&&state.npcs)||{},proto=String((state&&state.protagonist&&state.protagonist.name)||'');
  let best='',bestHits=0,tie=false;
  for(const id in npcs){
    if(!id||id===proto||npcStoryExit(state,id,npcs[id])||!scenePresentHere(id,line))continue;
    const n=npcs[id]||{};let hits=0;
    for(const nm of [id,n.name,n.realName]){const s=String(nm||'').trim();if(s.length<2||s===proto)continue;const c=line.split(s).length-1;if(c>hits)hits=c}
    if(!hits)continue;
    if(hits>bestHits){best=id;bestHits=hits;tie=false}
    else if(hits===bestHits)tie=true;
  }
  if(best&&(!tie||bestHits>=2))return best; // 只提到一个人，或其中一人被反复提起：就认这一个
  return '宫中来人'; // 实在认不出：不把「…」当人名带进对话
}
function isServantWho(who){ // 通传引路一类：太监、宫女、嬷嬷——能开场，但不能一直占着对话人
  const w=String(who||'').trim();if(!w)return false;
  if(((state&&state.protagonist&&state.protagonist.maids)||[]).map(String).includes(w))return true; // 主控的配属宫女
  const n=((state&&state.npcs)||{})[w]||{};
  const name=String(n.realName||n.name||w),rank=String(n.rank||n.role||n.title||'');
  const cls=avatarClassOf(name,rank);
  if(cls==='eunuch'||cls==='maid'||cls==='matron')return true;
  if(/公公|太监|内侍|宦官|宫女|宫人|侍女|姑姑|嬷嬷|首领/.test(name+' '+rank+' '+w))return true;
  const lib=libAvatarCat(name);return lib==='eunuch'||lib==='maid'||lib==='matron';
}
function emperorSceneId(){ // 帝的存档键：档案、关系两处兜底，实在没有就用「皇帝」
  const npcs=(state&&state.npcs)||{},rels=(state&&state.relationships)||{};
  const isEmp=id=>(typeof UI!=='undefined'?UI.isEmperorId(id):/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家)$/.test(id));
  return Object.keys(npcs).find(isEmp)||Object.keys(rels).find(isEmp)||'皇帝';
}
function sceneHandoffTarget(parts,narr,cur){ // 该不该把对话人交回正主：帝已开口或已到场，宫人却还占着位置
  const curW=String(cur||'').trim();if(!curW)return '';
  const isEmpId=w=>typeof UI!=='undefined'?UI.isEmperorId(w):/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家)$/.test(String(w||'').trim());
  if(isEmpId(curW))return '';
  if((parts||[]).some(p=>p&&p.who&&canonicalSceneWho(p.who)&&canonicalSceneWho(p.who)!==curW))return ''; // 模型自己标了换人：按它的标注分气泡，不猜
  const says=(parts||[]).filter(p=>p&&p.type==='say').map(p=>String(p.text||'')).join(' ');
  const acts=(parts||[]).filter(p=>p&&p.type==='act').map(p=>String(p.text||'')).join(' ');
  const narrs=(parts||[]).filter(p=>p&&p.type==='narr').map(p=>String(p.text||'')).join(' ');
  const strayEmp=(parts||[]).some(p=>p&&p.type==='say'&&/朕|寡人/.test(String(p.text||'').replace(/「[^」]*」|“[^”]*”/gu,''))&&!isEmpId(p.who)); // 只有帝自称，却挂在旁人名下
  if(strayEmp)return emperorSceneId();
  if(!isServantWho(curW))return '';
  const scene=String(narr||'')+' '+narrs+' '+acts;
  const presence=[emperorSceneId(),'天子','圣上','皇上','陛下'].some(w=>scenePresentHere(w,scene))&&
    !/奴婢|奴才|老奴|小的/.test(says); // 提到御前、御笔或转引口谕都不能交人
  return presence?emperorSceneId():'';
}
function whoNamesOf(id){ // 一个人物的三种叫法：存档键、官称、本名
  const n=((state&&state.npcs)||{})[id]||{};
  return [...new Set([id,n.name,n.realName,dispName(id)])].filter(Boolean).map(String).filter(s=>s.length>=2);
}
function servantOnStage(cur,narrAll){ // 场上那个宫人：旁白里正点到的人优先，其次本场唯一的宫人，再从旁白里认在册的人
  const cast=(typeof sceneCtx!=='undefined'&&sceneCtx&&Array.isArray(sceneCtx.cast))?sceneCtx.cast:[];
  const others=cast.filter(w=>w&&w!==cur);
  for(const w of others){const id=canonicalSceneWho(w)||w;if(whoNamesOf(id).some(nm=>String(narrAll||'').includes(nm)))return id}
  const servants=others.map(w=>canonicalSceneWho(w)||w).filter(id=>isServantWho(id));
  if(servants.length===1)return servants[0];
  const hits=[];
  for(const id in ((state&&state.npcs)||{})){
    if(!id||id===cur||!isServantWho(id))continue;
    if(whoNamesOf(id).some(nm=>String(narrAll||'').includes(nm)))hits.push(id);
  }
  return hits.length===1?hits[0]:'';
}
function sceneHandoffAway(parts,narr,cur){ // 帝走了、留下的人接话：帝这一轮没开口，台词却在称「陛下」、自称「奴才」，就不能再挂在他名下
  const curW=String(cur||'').trim();
  const isEmp=w=>typeof UI!=='undefined'?UI.isEmperorId(w):/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家)$/.test(String(w||'').trim());
  if(!curW||!isEmp(curW))return '';
  const says=(parts||[]).filter(p=>p&&p.type==='say');
  if(!says.length)return '';
  if(says.some(p=>/朕|寡人/.test(String(p.text||''))))return ''; // 帝这一轮真开了口
  const servantish=t=>/陛下|皇上|圣上|万岁|圣驾|奴才|老奴|奴婢|小的/.test(String(t||''));
  const empLabeled=says.filter(p=>(canonicalSceneWho(p.who)||'')===curW);
  if(empLabeled.some(p=>!servantish(p.text)))return ''; // 帝标了名的台词不像宫人腔：帝还在这场上
  const narrAll=[String(narr||''),...(parts||[]).filter(p=>p&&/narr/i.test(String(p.type||p.t||''))).map(p=>String(p.text||''))].join(' ');
  // 帝只是被丢在台上不开口，还不算离场：旁白要写出他真走了（起驾、袍角消失、退出去），才把对话人交出去
  const gone=/(帝|御驾|圣驾|袍角|龙袍|明黄|玄色)[^。！？]{0,26}(离开|消失|起驾|摆驾|远去|走了|出门|退了出去|不见了|不见)/.test(narrAll);
  if(!gone&&!empLabeled.length)return '';
  const labeled=[...new Set(says.map(p=>canonicalSceneWho(p.who)).filter(w=>w&&w!==curW))];
  if(labeled.length===1)return labeled[0]; // 模型自己标了别人
  if(labeled.length>1)return '';
  const text=says.map(p=>String(p.text||'')).join(' ');
  if(!servantish(text))return '';
  return servantOnStage(curW,narrAll);
}
function applySceneHandoff(parts,narr,cur){ // 交人：未标 who 的台词归正主，交人后的动作也归正主，宫人的陪衬动作仍归宫人
  const narrAll=[String(narr||''),...(parts||[]).filter(p=>p&&/narr/i.test(String(p.type||p.t||''))).map(p=>String(p.text||''))].join(' ');
  const curIsEmp=typeof UI!=='undefined'?UI.isEmperorId(cur):/^(皇帝|皇上|陛下|圣上|圣人|天子|万岁|今上|官家|大家)$/.test(String(cur||'').trim());
  // 帝还在场时，未标 who 却自称奴才的话也是宫人说的：先把这类段落摘给场上那个宫人，标题仍留在帝
  if(curIsEmp)for(const p of parts||[]){if(p&&p.type==='say'&&isPlaceholderWho(p.who)&&/奴才|老奴|奴婢|小的/.test(String(p.text||''))){const sv=servantOnStage(cur,narrAll);if(sv)p.who=sv}}
  const away=sceneHandoffAway(parts,narr,cur); // 帝离场、留下的人接话：先把错挂到帝名下的话摘出来
  if(away){
    const empId=emperorSceneId();
    for(const p of parts||[]){
      if(!p||(p.type!=='act'&&p.type!=='say'))continue;
      const txt=String(p.text||'');
      if(/朕|寡人/.test(txt)){p.who=empId;continue} // 帝自己的话：仍归帝
      const labeled=canonicalSceneWho(p.who)||'';
      if(labeled&&labeled!==empId)continue; // 模型标了第三个人：不动
      if(/陛下|皇上|圣上|万岁|圣驾|奴才|老奴|奴婢|小的/.test(txt))p.who=away; // 称陛下、自称奴才：归留下的那位
    }
    return away;
  }
  if(typeof sceneCtx!=='undefined'&&sceneCtx?.envoy)return '';
  const to=sceneHandoffTarget(parts,narr,cur);
  if(!to)return '';
  const curName=String(cur||'');
  const empSpeaks=(parts||[]).some(p=>p&&p.type==='say'&&isPlaceholderWho(p.who)); // 正主开口却没标 who：这时没点名的动作就是在写他
  for(const p of parts||[]){
    if(!p)continue;
    if(p.who&&p.type==='say'&&/朕|寡人/.test(String(p.text||''))&&canonicalSceneWho(p.who)!==to)p.who=to; // 帝自称的台词被错挂到旁人名下
    if(!isPlaceholderWho(p.who)||(p.type!=='act'&&p.type!=='say'))continue;
    if(p.type==='say'){p.who=to;continue}
    const txt=String(p.text||'');
    const aboutCur=(curName&&txt.includes(curName))||/奴才|奴婢|公公|太监|宫人|内侍|退到一边|退了出去/.test(txt)||/听他|听她/.test(txt); // 明确写宫人的动作：仍归他
    p.who=(/御|龙|朕|陛下|皇上|圣上|天子/.test(txt)||(empSpeaks&&!aboutCur))?to:cur;
  }
  return to;
}
function sceneOutsiderOf(parts,narr,cur){ // 主控的宫女在门口通报、来使才是这一场的对手：从开场把来使认出来
  const curRaw=String(cur||'').trim();
  const curW=canonicalSceneWho(curRaw)||curRaw;
  if(!curW)return '';
  const mine=((state&&state.protagonist&&state.protagonist.maids)||[]).map(String);
  if(!mine.includes(curW))return ''; // 只收拾主控自己的宫女：别人的宫人可能就是来使本人
  const plan=(parts&&Array.isArray(parts.speakers))?parts.speakers:[];
  for(const w of plan){ // 本轮开口的人里有非宫人：那人就是正主（来使本身也可能是太监，只要不是主控的配属宫人）
    const c=canonicalSceneWho(String(w||'').trim())||String(w||'').trim();
    if(c&&c!==curW&&!isPlaceholderWho(c)&&(!isServantWho(c)||!mine.includes(c)))return c;
  }
  const txt=[String(narr||''),...(Array.isArray(parts)?parts:[]).map(x=>String((x&&x.text)||''))].join(' ');
  if(!/(来|到|进|入|求见|传话|传唤|找上门|派来|派了|候在|等在|站在|登门)/.test(txt))return '';
  if(!/(门口|门前|阶下|廊下|廊那头|进来|进了|到了|站在|候在|等在|堵在|登门|求见|当面|跟前|面前)/.test(txt))return ''; // 只是提起某人，不等于人到场
  const m=txt.match(/([\u4e00-\u9fa5]{1,4}(?:太监|公公|掌书|掌事|女官|内侍|宦官|嬷嬷|总管))/);
  if(!m)return '';
  const name=m[1].replace(/^(这|那|一|几|名|位|个|些|众|小|老|他|她|该)+/,'').replace(/的(?=(太监|公公|掌书|掌事|女官|内侍|宦官|嬷嬷|总管)$)/,'');
  if(name.length<3||name===curW||/^(太监|公公|嬷嬷|女官)$/.test(name))return '';
  return name;
}
function applyOutsiderOpening(parts,cur,outsider){ // 通报的那一两句仍归宫女，来使接手后面的话；接不下来就不交
  const arr=Array.isArray(parts)?parts:[];
  const curW=canonicalSceneWho(cur)||String(cur||'').trim();
  const loose=arr.filter(x=>x&&(x.type==='say'||x.type==='act')&&(!x.who||isPlaceholderWho(x.who))); // 没标人的段
  if(loose.filter(x=>x.type==='say').length<2)return false; // 只一句没标人：认不出谁说的，不交
  let started=false,gaveOut=false;
  for(const x of arr){
    if(!x||(x.type!=='say'&&x.type!=='act'))continue;
    if(x.who&&!isPlaceholderWho(x.who)){if((canonicalSceneWho(x.who)||x.who)===outsider)started=true;continue}
    const t=String(x.text||'');
    if(!started&&x.type==='say'&&t.length<=60&&/回禀|通禀|启禀|来禀|来报|报说|传话|传唤|求见|来了|到了|请进/.test(t)){
      x.who=curW;continue; // 通报／回话那句留给她
    }
    if(!started&&x.type==='act'&&!gaveOut){x.who=curW;continue}
    x.who=outsider;started=true;gaveOut=true;
  }
  return gaveOut;
}
// 喜好由前端生成；discovered 只记主控亲耳听到的类别，不由模型写档。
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
  豆豉蒸豆腐:['咸鲜'],玫瑰酥:['酥脆','甜口'],桂花糖藕:['甜口'],枣泥糕:['甜口'],莲叶饭团:['咸鲜','清淡']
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
const NPC_TASTE_TOPICS={
  food:/吃食|点心|口味|口腹|爱吃|爱喝|喜欢吃|喜欢喝|想吃|想喝|膳|厨房|吃什么|喝什么|喜欢哪道|什么吃食|吃的|喝的|尝尝|闲谈.*茶|甜口|咸鲜|清淡|酸甜|茶香|酥脆/u,
  color:/颜色|色调|配色|什么色|色儿|色泽|什么样的颜色|何色|哪种色|偏(?:红|青|紫|白|绿)|染色|胭脂红|月白|黛青|浅紫|竹青|杏黄|赭红|烟灰|藕粉|靛蓝|石榴红|松花绿/u,
  style:/风格|式样|样式|花样|纹样|绣样|审美|摆设|陈设|画风|素净|疏朗|华贵|典雅|繁复|清雅|留白|端正|古朴|古意|灵动|温润|明快/u
};
function npcTasteKey(s,who){
  const w=String(who||'').trim();
  if(!w||w===s?.protagonist?.name||Object.hasOwn(Object.prototype,w)||w==='@emperor')return '';
  if(isEmperorInSave(s,w))return '@emperor';
  if(Object.hasOwn(s?.npcs||{},w))return w;
  return Object.keys(s?.npcs||{}).find(id=>{
    const n=s.npcs[id];
    return n&&(n.name===w||n.realName===w||((n.lifeArc?.rankChanged||s.courtTable)&&npcLifeName(id,s)===w));
  })||'';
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
function initNpcTastes(s){
  if(!s)return;
  for(const id of Object.keys(s.npcs||{}))npcTasteOf(s,id);
  if(s.world?.emperor||Object.keys(s.relationships||{}).some(id=>isEmperorInSave(s,id)))npcTasteOf(s,'皇帝');
}
function knownNpcTastes(s,who){
  const key=npcTasteKey(s,who);
  const row=key&&s?.npcTastes?.[key];
  return Object.entries(NPC_TASTE_LABEL).flatMap(([id,label])=>row?.discovered?.includes?.(id)&&NPC_TASTE_POOLS[id].includes(row?.values?.[id])
    ?[{id,label,value:row.values[id]}]:[]);
}
// 身份和喜好已由系统确认（如本人看到合意穿搭时的反应），不从显示文案反推近似标签。
function revealMatchedNpcTaste(s,who,match){
  const {id,value}=match||{};
  if(!Object.hasOwn(NPC_TASTE_POOLS,id)||npcStoryExit(s,who))return null;
  const row=npcTasteOf(s,who);
  if(!row||row.discovered.includes(id)||row.values[id]!==value)return null;
  row.discovered.push(id);
  return {id,label:NPC_TASTE_LABEL[id],value,who};
}
function npcTasteSpeechTerms(id,value){
  const terms=[value];
  if(id==='food'){
    for(const alias of FOOD_TASTE_ALIASES[value]||[]){
      if(Object.values(FOOD_TASTE_ALIASES).filter(list=>list.includes(alias)).length===1)terms.push(alias);
    }
    const plain={甜口:['甜的','甜食','偏甜','甜一点','甜些','甜滋滋'],咸鲜:['咸味','带些咸味'],清淡:['淡一些','淡些','清淡些','淡一点','清清淡淡','清淡的'],
      酸甜:['酸一点又带甜','又酸又甜'],茶香:['带茶香','带点茶香'],酥脆:['酥一些','脆一些']};
    terms.push(...(plain[value]||[]),...Object.keys(FOOD_TASTE_PRESET).filter(name=>{
      const tags=FOOD_TASTE_PRESET[name];return tags.length===1&&tags[0]===value;
    }));
  }
  if(id==='style'){
    terms.push(...Object.keys(OLD_NPC_STYLE).filter(key=>OLD_NPC_STYLE[key]===value));
    const aliases={素净:['素雅','简素','清雅一点','素一点','简洁素净'],疏朗:['留白多些','留白多一点','疏朗些'],
      华贵:['华贵些','繁复华丽'],古朴:['古意重些','古拙'],端正:['端正些','对称端整'],
      灵动:['轻巧灵动'],温润:['温和柔润'],明快:['明快利落'],典雅:['典雅些']};
    terms.push(...(aliases[value]||[]));
  }
  return [...new Set(terms)].sort((a,b)=>b.length-a.length);
}
function npcTasteDisclosure(speech,id,value,asked=''){
  const terms=npcTasteSpeechTerms(id,value);
  const term='(?:'+terms.join('|')+')';
  const me='(?:我|朕|寡人|本宫|臣妾|嫔妾|妾身|奴婢|奴才|老身|哀家|老奴|妾|臣|卑职|小的)';
  const habit='(?:自个儿|自己|平日里?|平常|素日里?|一向|素来|从小|自小|自幼|从幼时|向来|平素|往常|也|就|还|最|倒|更|尤其|一贯|呀|呢|偏|只|总|是|挺|真|很|颇|比较|格外|个人|心里|啊|嘛|么|可|这些年|打小|对|、|，|\\s){0,8}';
  const positive='(?:喜欢|喜爱|偏爱|偏好|钟爱|钟意|中意|爱|喜)';
  const object='(?:吃|喝|用|穿|看|的是|的就是|的|着|那种|那一口|那口|这一口|这口|这种|一些|一点|些|、|，|\\s){0,5}';
  const explicit=new RegExp('(?:^|[，、：:；\\s])'+me+'[，、：:…—\\s]*'+habit+positive+object+term,'u');
  // 自称后的短句若先交代口味如何形成，再以「平素／向来…」续说喜好，仍是同一个人在自述。
  const selfLead=new RegExp('^'+me+'[，、：:…—\\s]*[^，,。！？；：:]{2,24}[，,]\\s*','u');
  const selfTail=new RegExp('^(?:平日里?|平常|素日里?|平素|往常|一向|素来|向来|从小|打小|自小|自幼)'+habit+positive+object+term,'u');
  const shiftSubject=/(?:她|他|他们|她们|旁人|别人|人家|有人|咱们|我们|你|您|娘娘|小主|陛下|皇后|太后|嬷嬷|姐姐|妹妹|母亲|父亲|我家|姊妹|姑姑|主子|姑娘|说|讲|问|答|听|见|看|知道|晓得|告诉|记得|觉得|认为|伺候|替)/u;
  const implicit=new RegExp('^(?:说起来|倒是|其实|嗯|唔|是|嗯嗯)?[，、\\s]*'+habit+positive+object+term,'u');
  const direct=new RegExp('(?:^|[，、：:；\\s])'+me+'[，、：:…—\\s]*'+habit+(id==='food'
    ?'(?:的?口味(?:一向|向来|素来|平日)?(?:偏|是|喜)?|偏(?:好|向)?|惯(?:吃|喝)|(?:吃|喝)得|可吃得惯)'+term
    :id==='color'?'(?:的衣裳(?:一向|向来)?(?:爱用|常用|偏用)|(?:穿衣|衣裳)偏|的喜色是)'+term
    :'(?:的审美(?:一向|向来)?偏|做东西(?:一向|向来)?偏|看东西(?:一向|向来)?偏)'+term),'u');
  const reversed=new RegExp('^'+term+'(?:色|风格|这一味|一点|一些|些|的点心|的花样|的衣裳)?[，、\\s]*'+me+habit+
    '(?:'+positive+'(?:吃|喝|用|穿|看)?|(?:吃|喝|用|穿|看)着?(?:最|倒|更|才)?(?:习惯|舒服|顺口|顺眼)|(?:最|倒|更)?(?:合胃口|合心意))','u');
  // “石榴红是我自小偏爱的颜色”：只认本人明确说出的当前喜好，类别词也必须相符。
  const kind=id==='food'?'(?:口味|味道|吃食|点心|滋味)':id==='color'?'(?:颜色|色调|色儿|衣色|色泽)':'(?:风格|式样|样式|花样|纹样|绣样|画风)';
  const named=new RegExp('^'+term+'(?:色|这一味|这口|的衣裳|的花样)?[，、\s]*(?:(?:才|正|就|一直)?是|算是)[，、\s]*'+me+'[，、\s]*'+habit+
    positive+'(?:吃|喝|用|穿|看)?的'+kind+'(?:呢|啊|罢了)?[。！!]*$','u');
  const quietAside=/[，,](?:只不过|不过|只是)(?:(?:我|本宫|嫔妾|奴婢|朕)?(?:平日里?|平时|一向|素来|向来)?(?:没敢|不敢|不便|不好|不愿|不怎么|不常|很少)(?:同人|跟人|对人|向人|跟旁人|对旁人|跟别人|对别人)?(?:多说|明说|声张|提起|提|说出来|开口|说))(?:罢了|而已|就是了|呢|呀|啊)?[。！!]*$/u;
  const short=new RegExp('^(?:嗯[，、]?|要说(?:颜色|口味|式样)[，、]?)?(?:还是|自然是|就|偏|是)?'+term+
    '(?:色的|色|的|些|一点|这口|这一味|的点心|的花样)?(?:呀|啊|呢|罢)?[。！!]*$','u');
  const suits=new RegExp('^'+term+'(?:色|的)?(?:点心|吃食|衣裳|花样|式样|颜色|这一味)?[，、]?(?:最|正|才|更)?合'+me+'的?(?:口味|胃口|心意|眼缘)','u');
  // 「酸酸甜甜的东西，才最对奴婢的胃口」也是第一人称明确自述。
  const palate=id==='food'&&new RegExp('^'+term+'(?:口儿?|味儿?|的(?:东西|点心|吃食|小菜|果子|蜜饯|口味|味道)?)?[，、\\s]*(?:才|倒|正)?(?:最|更|真|正)?(?:对|合)'+me+'的?(?:胃口|口味)(?:呢|呀|啊|罢了)?[。！!]*$','u');
  // 先否认玩家的猜测，再说真正喜欢什么。否定前半句与被转述的话都不作证据。
  const correction=id==='food'&&new RegExp('^'+me+'(?:哪儿|哪里|哪)(?:是|会|就)?(?:喜欢|爱|中意)(?:吃|喝)?[^—。！!？?]{1,24}[—–]{1,2}(?:说起来|说实话|其实)[，、：:]\\s*','u');
  const prefers=new RegExp('^'+me+'[，、\\s]*'+habit+
    (id==='food'?'(?:更?合口的是|最吃|最吃得惯|图的就是|口味(?:还是|更|带点|偏向)|更合胃口的是)'
    :id==='color'?'(?:挑衣裳(?:总|常|多)选|选料(?:总|常|多)挑|看着最顺眼的是|最常穿|平时多穿|还是更中意)'
    :'(?:看着最顺眼的是|最看重的是|选的都是|做东西偏向|就图个)')+term,'u');
  const answerLead=new RegExp('^(?:若(?:问|论|说)|要说|要问|说到|至于)(?:奴婢|本宫|嫔妾|朕|我)?(?:平日|平时|素日)?(?:的)?(?:口味|吃食|点心|颜色|衣料|式样|花样|风格|喜好)[，、：:]\\s*','u');
  const blocked=/(?:听说|据说|你说|您说|以为|人说|曾说|她说|他说|我说过|替人|比如|譬如|假如|也许|兴许|仿佛|多半|像是|许是|恐怕|好像|想来|应该|不见得|大概|可能|未必|似乎|说不准|说不定|猜|听闻|传闻|玩笑|骗|哄|假装|并非|其实是她|其实是他|才怪|反话|从未|未曾|谈不上|不|没|若|倘|如果|或许|过去|从前|以前|曾经|当年|难道|莫非|是否|还是说|[吗么吧]|[？?])/u;
  return speech.some(raw=>String(raw||'').trim().replace(/^[「『“"]([\s\S]*)[」』”"]$/u,'$1')
    .replace(/（[^）]*）|\([^)]*\)|「[^」]*」|『[^』]*』|“[^”]*”|"[^"]*"/gu,q=>terms.includes(q.slice(1,-1))?q.slice(1,-1):'')
    .split(/(?<=[。！？；!?;])/u).some(sentence=>{
      // “我喜欢清淡，不爱油腻”只看前半句；不能把否定后面的词当喜好。
      const cleaned=sentence.trim();
      const part=(correction?cleaned.replace(correction,''):cleaned).replace(/^(?:(?:不瞒(?:您|你|娘娘|小主)|说起来|说实话|要我说)[，、：:]\s*)+/u,'')
        .replace(answerLead,'')
        .replace(quietAside,'')
        .split(/[，,](?:倒是|可|却)?不(?:爱|喜欢|喜吃|喜穿)/u,1)[0]
        .replace(/[，,](?:省得|免得|也不是说|倒不是说|却不至于)[^。！？]*[。！]?$/u,'');
      if(!part||/[？?]/.test(sentence)||blocked.test(part)||!terms.some(x=>part.includes(x)))return false;
      if(id==='food'&&/衣裳|颜色|花样|绣样|香气|画风|妆容|穿戴|香粉|的性子|的人/.test(part))return false;
      if(id==='color'&&value==='藕粉'&&/吃|喝|羹|冲|甜|碗/.test(part))return false;
      const lead=part.match(selfLead)?.[0]||'';
      const continuedSelf=lead&&!shiftSubject.test(lead.replace(new RegExp('^'+me,'u'),''))&&selfTail.test(part.slice(lead.length));
      return continuedSelf||explicit.test(part)||direct.test(part)||reversed.test(part)||named.test(part)||suits.test(part)||(palate&&palate.test(part))||prefers.test(part)||
        (asked===id&&(implicit.test(part)||short.test(part)));
    }));
}
function learnNpcTastes(s,who,speech,asked='',only='',adoptSpoken=false){
  const key=npcTasteKey(s,who);
  if(!key||!Array.isArray(speech)||!speech.length||npcStoryExit(s,who))return [];
  const row=npcTasteOf(s,who);
  if(!row)return [];
  const out=[];
  for(const [id,seeded] of Object.entries(row.values)){
    if((only&&only!==id)||!Object.hasOwn(NPC_TASTE_POOLS,id)||row.discovered.includes(id))continue;
    // 未公开的初始喜好是写戏参考；若本人确实明确说出口，存玩家听见的那一项。
    // 一句话命中同类两个值不猜；转述、冒名或无关话都进不了这里。已经公开的旧值不被模型反复改写。
    const matches=adoptSpoken?NPC_TASTE_POOLS[id].filter(value=>npcTasteDisclosure(speech,id,value,asked))
      :npcTasteDisclosure(speech,id,seeded,asked)?[seeded]:[];
    if(matches.length!==1)continue;
    const [value]=matches;
    row.values[id]=value;
    row.discovered.push(id);out.push({id,label:NPC_TASTE_LABEL[id],value});
  }
  return out;
}
function npcTasteAskedOf(line){
  const text=String(line||'').trim();
  if(!/(?:请教|想问|喜欢|中意|钟意|最爱|偏好|喜爱|偏爱|爱吃|爱喝|喜好|口味|惯吃|爱穿|爱用)/u.test(text)||
     !/(?:什么|哪|几种|怎样|何种|何色|[？?])/.test(text))return '';
  const keys=Object.keys(NPC_TASTE_TOPICS).filter(k=>NPC_TASTE_TOPICS[k].test(text));
  return keys.length===1?keys[0]:'';
}
// 省略主语只承接紧邻的提问。问旁人时，须点名且有直接见闻，不把答话人的口味套给旁人。
function npcTasteQuestion(s,who,line){
  if(!line)return null;
  const topic=npcTasteAskedOf(line);
  if(!topic||/猜|听说|是不是|对不对|我觉得|她|他|可喜欢|喜欢吗|喜欢么/.test(line))return null;
  const hits=Object.keys(s.npcs||{}).filter(id=>{
    const n=s.npcs[id];
    return [id,n?.name,n?.realName,n?.lifeArc?.rankChanged&&npcLifeName(id,s)].some(x=>x&&x.length>=2&&line.includes(x));
  });
  if(hits.length>1)return null;
  if(!hits.length&&(/旁人|别人|人家|谁|大家|都喜欢|我喜欢|主子|皇后|贵妃|太后|皇上/.test(line)||
      !/你|您|姐姐|妹妹|娘娘|陛下|^(?:平日里?|平时)?(?:最|偏)?(?:喜欢|爱吃|爱喝|中意|钟意)/.test(line)))return null;
  return {topic,target:hits[0]||who};
}
function learnSpokenTastes(s,who,speech,question){
  const speaker=npcTasteKey(s,who);
  if(!speaker||!speech.length||npcStoryExit(s,who))return [];
  const ask=npcTasteQuestion(s,who,question);
  const other=ask&&npcTasteKey(s,ask.target)!==speaker;
  const out=learnNpcTastes(s,who,speech,other?'':ask?.topic,'',true).map(x=>({...x,who}));
  if(!other)return out;
  const id=ask.target;
  const name=npcLifeName(id,s);
  if(!name||!question.includes(name))return out;
  for(const text of speech){
    const proof=text.match(/^(?:奴婢|奴才|我)(?:日日|常年|一直|平日)(?:伺候|服侍|给)([^，。！？]{2,16})[，。](.+)$/u);
    if(!proof||!proof[1].startsWith(name)||!['','用膳','更衣','选衣裳','挑料子','备膳'].includes(proof[1].slice(name.length)))continue;
    const subject=[name,'她','他'].find(x=>proof[2].startsWith(x));
    if(!subject)continue;
    const statement='我'+proof[2].slice(subject.length);
    if(/[，；]/.test(statement)||/[。！？].+/.test(statement))continue;
    for(const pref of learnNpcTastes(s,id,[statement],'',ask.topic))out.push({...pref,who:id});
  }
  return out;
}
function npcTasteFoodMatches(item,value){
  if(!value)return false;
  const tags=foodTasteTags(item);
  // 酸甜也带甜味；喜欢甜口的人可以吃得惯，反过来单甜不算酸甜。
  return tags.includes(value)||value==='甜口'&&tags.includes('酸甜');
}
function npcTasteSceneCue(s,who,line,item=null){
  const t=String(line||'').trim(),key=npcTasteKey(s,who);
  if(!key||!t||npcStoryExit(s,who))return '';
  const question=npcTasteQuestion(s,who,t);
  if(question&&npcTasteKey(s,question.target)!==key)return '';
  const asks=!!question||/偏好|喜好|(?:喜欢|爱|偏爱|中意|钟意).{0,4}(?:什么|哪|哪样|哪些)|(?:平日|素日|平素|往常|你).{0,6}(?:爱吃|爱喝)|(?:你|姐姐|妹妹|陛下).{0,8}(?:可|是否|会|也)?喜欢/u.test(t);
  const foodItem=item&&(item.cook||itemKindOf(item)==='food');
  const row=npcTasteOf(s,who);
  const relevant=Object.keys(NPC_TASTE_POOLS).filter(k=>NPC_TASTE_TOPICS[k].test(t)||(k==='food'&&foodItem));
  if(!relevant.length&&/衣裳|衣料|配衣/.test(t))relevant.push('color');
  if(key==='@emperor'&&!relevant.length&&!/(?:喜好|偏好|喜欢什么|爱什么|中意什么)[呢么吗呀啊？?。！\s]*$/u.test(t))return '';
  const id=relevant.find(k=>!row.discovered.includes(k))||relevant[0]||(asks?Object.keys(row.values).find(k=>!row.discovered.includes(k))||'food':'');
  if(!id)return '';
  const value=row.values[id],known=row.discovered.includes(id);
  const sameFood=id==='food'&&npcTasteFoodMatches(item,value);
  return '\n【本人喜好｜仅'+(key==='@emperor'?'皇帝':key)+'知道】'+NPC_TASTE_LABEL[id]+'：'+value+'。主控'+(known?'已得知':'尚未得知')+'。'+
    (asks?'玩家若在打听此项，这是普通喜好，日常交谈可直接答；若当下敌对或不便才明说不答。愿透露就用本人 say 自然说一句肯定句，自然说明是自己的长期喜好，保留给定名目或明确同义说法，不以反问代答。':
      '只有当前实物或闲聊确实接得上才偶尔顺势透露；不打断别的事、不罗列属性。透露时由本人以 say 说清是自己的喜好，用给定名目或明确同义说法，不换成另一项。')+
    (sameFood?(known?'这次拿出的吃食正合口味；若实际请尝或赠予，可让本人自然认出主控记得这口，不把展示当收下。':'这次拿出的吃食正合口味；若实际尝到可自然回应，不得说主控早知道。'):'')+
    '不改写这项喜好，不代替该人发言，不凭喜好自动决定收礼或加数值。';
}

function canonicalSceneWho(who){ // 对话中换人守卫：只认档案在册的人物并归一到称谓 id；认不出返回 ''
  const w=String(who||'').trim();
  if(isPlaceholderWho(w))return '';
  const npcs=(state&&state.npcs)||{};
  if(npcs[w])return w;
  for(const id in npcs){const x=npcs[id];if(x&&(x.name===w||x.realName===w||((x.lifeArc?.rankChanged||state.courtTable)&&npcLifeName(id)===w)))return id}
  if(typeof UI!=='undefined'&&UI.isEmperorId(w)){ // 皇上/陛下/圣上等称谓：归一到帝的存档键，标题、头像、关系才找得到人
    return Object.keys(npcs).find(id=>UI.isEmperorId(id))||Object.keys((state&&state.relationships)||{}).find(id=>UI.isEmperorId(id))||'皇帝';
  }
  return '';
}

/* ============================================================ 墨妙斋（书画）
   写字作画：前端自结，不走模型。宫中每旬供给份例纸墨两幅，不费银两；
   份额用尽后仍要动笔，须自备佳纸、澄心堂纸，按幅扣银。
   作品按手作成品入行囊（crafted），可赠人、陈设、典卖。 */
const STUDIO_QUOTA=2;              // 每旬份例纸墨：两幅
const STUDIO_ENERGIES=[10,20,30];  // 用心程度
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
function studioState(s){ // 墨妙斋账目：幂等建账，份例按旬归零
  s=s||state;if(!s)return null;
  const st=(s.studio&&typeof s.studio==='object'&&!Array.isArray(s.studio))?s.studio:{};
  s.studio=st;
  if(typeof st.turn!=='number')st.turn=-1;
  if(st.turn!==s.turn){st.turn=s.turn;st.made=0}
  if(typeof st.made!=='number'||st.made<0)st.made=0;
  if(!Array.isArray(st.works))st.works=[];
  st.lastItem=st.lastItem&&typeof st.lastItem==='object'?st.lastItem:null;
  return st;
}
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
function studioInscriptionOf(item){
  if(!item||!(item.src==='墨妙斋'||item.workType==='字'||item.workType==='画'))return '';
  if(typeof item.inscription==='string')return item.inscription.trim();
  // 旧档没独立存题款；按当时写入描述的固定首尾找回原文，正文即使带引号也保留。
  const desc=String(item.description||''),start=desc.indexOf('题款：「'),end=desc.lastIndexOf('」。用的是');
  return start>=0&&end>start?desc.slice(start+'题款：「'.length,end).trim():'';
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
  let f=lines[type][quality][Math.floor(Math.random()*lines[type][quality].length)];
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
  const score=Math.max(0,skill.value*0.55+energy*1.1+paper.bonus+talent*0.18+Math.random()*10-8);
  const quality=studioQualityOf(score,skill.value);
  const used=new Set((s.inventory||[]).filter(x=>x&&x.workType===type&&x.subject).map(x=>x.subject));
  const pool=STUDIO_SUBJECTS[type].filter(x=>!used.has(x));
  const list=pool.length?pool:STUDIO_SUBJECTS[type];
  const subject=list[Math.floor(Math.random()*list.length)];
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
let studioSel={type:'字',form:'kai',paper:'li',energy:20,title:''};
let studioResult=null;

/* ============================================================ 市集采买
   顶栏「银两」入口：宫人每月出宫采买一单货色。货单由模型按月生成（首次点开该月时），
   前端只收 name/kind/tier/desc 等词条，价码与存货按品相带宽本地定死，经济与节奏不失衡；
   请求失败时退回内置兜底货单，保证每月都有市可逛。净材料（香料/药品）收入手作料。 */
const MARKET_VERSION=2;
// 只在已开放梳妆的版本出首饰。货单、节宴和礼约共用普通首饰目录。
function dressingOrnaments(){
  return typeof Fitting!=='undefined'&&Fitting.dressingEnabled&&typeof Dressing!=='undefined'?Dressing.ornaments:[];
}
function marketOrnaments(ym){
  const all=dressingOrnaments();
  if(!all.length)return [];
  const [year,month]=String(ym).split('-').map(Number);
  if(!Number.isInteger(year)||year<1||!Number.isInteger(month)||month<1||month>12)return [];
  // 连续三个月轮遍全款，跨年也从上月末尾接着排。
  const count=Math.ceil(all.length/3),offset=((year-1)*12+month-1)*count;
  return Array.from({length:count},(_,i)=>{
    const {name,price,tier,desc}=all[(offset+i)%all.length];
    return {name,kind:'首饰',origin:'ornament',price,tier,desc,usable:false,stock:2};
  });
}
function feastOrnament(s,tier){
  if(tier!=='good'&&tier!=='great')return;
  const pool=dressingOrnaments().filter(o=>tier==='great'||o.tier!=='珍罕');
  if(!pool.length)return;
  const owned=new Set((s.inventory||[]).filter(dressingAllowed).map(it=>it.name));
  for(const key of ['hair','makeup'])owned.add(Dressing.active(s,key)?.item.name);
  const missing=pool.filter(o=>!owned.has(o.name));
  return wlPick(missing.length?missing:pool);
}
// 只给送礼相关的场景提示当月的首饰名称，不替人物作出赠送决定。
function ornamentGiftGuide(){
  const names=marketOrnaments(marketKey()).map(it=>it.name);
  if(!names.length)return '';
  return '\n若本来合乎身份、交情和情境，赏赐或回礼可从'+names.join('、')+'中选一件，只写饰品原名，不附发型或妆容名。无需特意送礼。只许诺日后送的，在话里说清品名和时日，未送到不入囊。确已当场送到才在 statePatch 的 inventory.add 写一件，kind 为首饰，写明来历，御赐的 src 写御赐。\n';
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
const MARKET_SYSTEM=[
'你是架空盛唐宫廷游戏的市集开单人。只为本月生成五样新鲜市货，不叙述剧情，不结算数值。',
'恰好五样：两到三样可直接吃的时令吃食，其余是可把玩或摆设的小物。不要给生食材、药、香、绣料或任何具有特殊效用的系统道具；材料由游戏另列。',
'kind 只能是「食物」或「玩意儿」；tier 为「寻常」「精巧」「珍罕」，珍罕至多一件。',
'name 为 2 至 8 个汉字，五件各有不同名字；desc 一句写色泽、口感或小物做工，不写数字或效果；usable 只表示可否直接吃或把玩。',
'若是食物，tasteTags 从「甜口、咸鲜、清淡、酸甜、茶香、酥脆」选与实际食物相符的一至两项，无合适项或小玩意儿用空数组。',
'场景为古风市井。只回 JSON：{"items":[{"name":"名称","kind":"食物","tier":"寻常","desc":"一句形貌","usable":true,"tasteTags":["甜口"]}]}'
].join('\n');
function marketKey(){const t=state.time||{};return (Number(t.year)||1)+'-'+(Number(t.month)||1)}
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
function marketMaterials(ym,scope=''){
  const restricted=new Set(HIDDEN_FORMULAS.map(f=>f.material));
  const eligible=Object.entries(CRAFT_MATERIALS).filter(([name,m])=>Object.hasOwn(MARKET_MAT_DISPLAY,m.kind)&&
    !restricted.has(name)&&m.tier<4&&!/(?:毒|禁物|御赐|不可轻动)/.test((m.tags||[]).join(' ')));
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
function marketCarryStock(rows,previous){
  if(!Array.isArray(previous))return rows;
  const byName=new Map(previous.map(row=>[row?.name,row]));
  return rows.map(row=>{
    const old=byName.get(row.name);
    if(!old||!Number.isFinite(old.stock))return row;
    return {...row,stock:Math.min(row.stock,Math.max(0,old.stock)),
      price:Number.isFinite(old.price)?old.price:row.price};
  });
}
async function marketGenerate(ym){
  if(abortCtrl)throw new Error('已有请求正在进行，稍候再采买');
  const s=state,t=s.time||{};
  const input={time:fmtTime(t),season:marketSeason(t.month)};
  const msg='请只生成本月五件吃食与小玩意。输入：'+JSON.stringify(input);
  const raw=await callModel(msg,{messages:[{role:'system',content:MARKET_SYSTEM},{role:'user',content:msg}],
    maxTokens:800,noRetry:true,expect:'market'});
  if(state!==s||marketKey()!==ym)throw new Error('采买期间存档或月份改变，货单未落地');
  const {p}=parseModelObject(raw);
  return marketNormalize(p.items,ym,s.protagonist?.name||'');
}

/* ============================================================ 出宫门禁 */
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
  return goods.length?[...stalls,{label:'首饰铺',goods}]:stalls;
}
function cityMarketStock(s,key,good){
  const month=s?.cityMarket?.ym===marketKey()?s.cityMarket.sold:null;
  const n=Number(month?.[key]?.[good[0]])||0;
  return Math.max(0,good[2]-Math.max(0,Math.trunc(n)));
}
const CITY_GATE_COST=15;
const PALACE_OUTSIDE='京城·宫外';
function hasPalacePass(){
  return (state?.inventory||[]).some(it=>it?.name==='出宫腰牌'&&
    (it.src==='御赐'||/^御赐/.test(it.note||''))&&(Number(it.count)||0)>0);
}
function cityTripActive(s){return s?.outsidePalace==='pass'||s?.outsidePalace==='paid'}
function disguiseActive(){return null} // 易容已移除：保留查询兼容旧剧情和存档历史，永不再启用
const TEAHOUSE_ENERGY=15, TEAHOUSE_FEE=5;
const OUTINGS={
  market:{label:'东市西市',cost:10,desc:'逛市、还价、听市井闲话'},
  eastMarket:{label:'东市',cost:10},
  westMarket:{label:'西市',cost:10},
  teahouse:{label:'茶楼听书',cost:TEAHOUSE_ENERGY,desc:'每月一次，五两茶钱，听书长慧心'},
  temple:{label:'寺观上香',cost:10,desc:'上香、求签、听梵音'},
  family:{label:'回府探亲',cost:20,desc:'回娘家坐半日，看看家里近况'}
};
/* 宫城图各处的场景页：进门先看景，再择行事。底图在 assets/scenes/ */
const PLACES={
  yangxin:{name:'养心殿',keys:['养心殿','御案','御书房'],bg:'assets/scenes/yangxin.jpg',acts:[
    {label:'求见',go:'visitNpc',arg:'皇帝',cost:20},
    {label:'请赐封号',go:'askEpithet',cost:20},
    {label:'求出宫腰牌',go:'askPalacePass',cost:20,show:()=>chamberFavor()>50&&!hasPalacePass()}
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
    {label:'逛铺子',go:'openCityMarket'}, {label:'听市井闲话',go:'outing',arg:'eastMarket',cost:10}
  ]},
  westMarket:{name:'西市',keys:['西市'],bg:'assets/scenes/market.jpg',back:'city',acts:[
    {label:'逛铺子',go:'openCityMarket'}, {label:'听市井闲话',go:'outing',arg:'westMarket',cost:10}
  ]},
  market:{name:'东市西市',keys:['市集','街市','市井'],bg:'assets/scenes/market.jpg',back:'city',acts:[
    {label:'逛市',go:'outing',arg:'market',cost:10}
  ]},
  teahouse:{name:'茶楼',keys:['茶楼','茶馆','茶肆'],bg:'assets/scenes/teahouse.jpg',back:'city',acts:[
    {label:'听书',go:'outing',arg:'teahouse',cost:TEAHOUSE_ENERGY}
  ]},
  temple:{name:'寺观',keys:['寺观','寺庙','道观','佛寺','山门','香火'],bg:'assets/scenes/temple.jpg',back:'city',acts:[
    {label:'上香',go:'outing',arg:'temple',cost:10}
  ]},
  family:{name:'回府',keys:['回府','娘家','府中','家宅','祖宅'],bg:'assets/scenes/family.jpg',back:'city',acts:[
    {label:'回府探亲',go:'outing',arg:'family',cost:20}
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
const PLACE_BY_NAME=Object.keys(PLACES).reduce((o,k)=>{o[PLACES[k].name]=k;return o},{});

/* 场景底图的归属：去处 → 本宫住处（留白，用装潢图）→ 别人的宫室 → 园子 */
const CHAMBER_BG='assets/scenes/hall.jpg';   // 妃嫔宫室（他宫殿堂）
const NURSERY_BG='assets/scenes/nursery.jpg'; // 子女的房间
function placeKeyOfWhere(where){ // 认点得到的去处；「六宫·咸福宫侧殿」写明具体宫室时，不当作宫道
  const w=String(where||'').trim();if(!w)return '';
  const key=Object.keys(PLACES).find(k=>PLACES[k].keys.some(x=>w.includes(x)))||'';
  if(key==='liugong'){
    const specific=w.replace(/六宫|宫道|宫墙|长街|夹道/g,'');
    if(/[\u4e00-\u9fa5]{1,4}(?:宫|殿|阁|轩|堂|斋|楼)/.test(specific))return '';
  }
  return key;
}
function isChamberWho(who){ // 妃嫔、太后、皇后：她的居处用妃嫔宫室图
  if(!who)return false;
  if(typeof UI!=='undefined'&&UI.isEmperorId(who))return false;
  const n=(state&&state.npcs&&state.npcs[who])||{};
  const rank=String(n.rank||'')||rankTitleOf(who);
  if(/皇嗣/.test(rank))return false;
  if(/太后|皇后/.test(rank))return true;
  return !!rankTitleOf(rank);
}
function isHeirWho(who){
  if(!who)return false;
  const n=(state&&state.npcs&&state.npcs[who])||{};
  return /皇嗣/.test(String(n.rank||''));
}
function sceneBgFileOf(where,home){ // 只认去处本身：认不出时留空，由调用方再按在场之人兜底
  const w=String(where||'').trim();
  const key=placeKeyOfWhere(w);
  if(key)return PLACES[key].bg;
  if(w&&home&&w.includes(home))return /正殿|主殿|中殿|殿中|正厅/.test(w)?CHAMBER_BG:''; // 侧殿就是自己屋里
  if(/你的屋子|自己屋里|本宫住处|本宫的住处|我的住处/.test(w))return '';
  if(/住处|宫室|寝殿|暖阁|厢房|侧殿|配殿/.test(w))return CHAMBER_BG;
  if(/殿|宫|阁|轩|堂|斋|楼|寝/.test(w))return CHAMBER_BG;
  if(/园|苑|梅林|菊山|亭|池|廊|桥|石径|假山|山石|水边|院中|后院|庭院/.test(w))return 'assets/scenes/garden.jpg';
  return '';
}

/* 宫权。核查仍只认 palaceOffice，宴差以赴宴所用的旬号为准。 */
function officeUnderReview(s=state){
  const legacy=s.mainLine?.fanScroll?.chapters?.[4],current=s.mainLine?.destinyBook?.chapters?.[4];
  return s.mainLine?.id==='fan'&&s.mainLine.stage===4&&
    (legacy?.terms==='heard'&&!legacy.done||current?.officeHeard&&!current.done);
}
function auditAuthority(s=state){
  const office=s.palaceOffice;
  if(!office||office.suspended||courtInExile(s))return '';
  return office.staffing||(office.delegated?'御前裁定':'自行裁定');
}
function officeEvidenceActions(sc){
  const mode=auditAuthority(),c=sc?.supply;
  if(!mode||!c||c.disposition||!officeSupplyCases().includes(sc)||disguiseActive(state)||courtDetained(state))return {};
  if(!c.ledger)return {summonBook:'凭核查权调本案副册'};
  if(!c.witness)return {summonClerk:'传本案经手人核押'};
  if(!c.order||!supplyCaseProgress(sc,xunSerial(state.time)).hearing)return {};
  const actions={submitCase:'三证呈御前裁定'};
  if(mode==='自行裁定')actions.openCase='公开复核 · 撤经手人';
  if(mode==='盟友分担'){
    const ally=state.mainLine?.destinyBook?.chapters?.[3]?.facts?.assignment?.who;
    if(state.mainLine?.destinyBook?.chapters?.[3]?.roles&&
      (layoutRelation(state,ally).value<BOND_GATE.destinyAlly||rankScoreOf(state.npcs?.[ally]?.rank)<rankScoreOf('才人')))return actions;
    if(ally&&state.npcs?.[ally]&&mlFanActiveOf(state,ally,state.npcs[ally])&&
       mlFanOwnFactions(state).some(f=>f.leader===ally||f.members?.includes(ally)))
      actions.jointCase='会同'+dispName(ally)+'复核 · 联署撤差';
  }
  return actions;
}
const FEAST_RULES={候选位份:'才人',留任位份:'妃',交情:30,棋艺:40,委托概率:30};
const FEAST_CLERK='尚仪局掌席女史',FEAST_OFFICE='尚仪局',FEAST_ME='主控';
// 掌宴人退场当时即交还宴差，不能等下一次节宴才补收。已散的席面仍保留当时的结果。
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
function feastAvailable(id){
  const n=state.npcs?.[id];
  return !!n&&!n.courtOfficeBar&&!npcLifeRestricted(n)&&!courtIntelRows().some(r=>r.suspect===id&&r.seatRuling)&&mlFanActiveOf(state,id,n)&&!/(禁足|抱病|卧病|离宫)/.test(n.status||'')&&
    rankScoreOf(n.rank)>=rankScoreOf(FEAST_RULES.候选位份)&&!/皇后|太后/.test(n.rank);
}
function feastName(id){
  return id===FEAST_ME?state.protagonist.name:id===FEAST_OFFICE||id===FEAST_CLERK?id:dispName(id);
}
function feastQualified(id){
  if(id===FEAST_ME&&courtInExile())return false;
  return rankScoreOf((id===FEAST_ME?state.protagonist:state.npcs?.[id])?.rank)>=rankScoreOf(FEAST_RULES.留任位份);
}
function feastCandidates(){
  const own=protagonistFactionOf(state);
  return palaceConsortIds(state).filter(feastAvailable).map(id=>{
    const ally=!!own&&(own.leader===id||own.members?.includes(id));
    const skilled=npcSkillValue(id,'棋')>=FEAST_RULES.棋艺||!!state.feastOffice?.experienced?.includes(id);
    // 原班熟手若隶属对头，她肯依旧例核签，并不因此投到主控一系。
    const patron=skilled&&fanHostileFactions(state).find(f=>f.members?.includes(id)&&f.leader!==id)?.leader;
    const trusted=!relIsHatred(id)&&(ally||relNumOf(id)>=FEAST_RULES.交情);
    return {id,ally,trusted,skilled,patron};
  });
}
function feastHolder(){
  const id=state.feastOffice?.holder;
  return id&&feastQualified(id)&&(id===FEAST_ME||feastAvailable(id))?id:FEAST_OFFICE;
}
function feastDelegationOffered(s=state){
  if(!festivalOf(s.time))return false;
  // 同一存档、同一场节宴固定取样，打开菜单或读档不会重新抽。
  const key=JSON.stringify(['feast-delegation',s.protagonist?.name,s.world?.emperor?.name,xunSerial(s.time)]);
  return hashStr(key)%100<FEAST_RULES.委托概率;
}
function feastJob(){
  const j=state.feastOffice?.job;
  return j&&j.serial===xunSerial(state.time)?j:null;
}
function feastDutyPending(item){return item?.id?.startsWith?.('feast-duty-')}
function feastPromises(j){
  state.pending=(state.pending||[]).filter(x=>!feastDutyPending(x));
  if(!j)return;
  for(const [role,task] of [['lead','核对席签、引客入席'],['second','守侧席，漏签时补位']]){
    if(!j[role])continue;
    state.pending.push({id:'feast-duty-'+j.serial+'-'+role,t:j.name+' · '+feastName(j[role])+'已应承'+task,
      touch:state.turn,work:{note:'当席验收',next:'宫务 → 宴席',due:null}});
  }
}
function feastPublish(j,key,text){
  npcLifeIssue(feastName(j.host),'宫权/'+j.serial+'/'+key,j.name+' · '+text);
}
function feastDecide(serial,action,id){
  const fest=festivalOf(state.time);
  if(!fest||serial!==xunSerial(state.time)||phase!=='FOCUS_SELECT'||courtDetained(state)||disguiseActive(state))return false;
  let j=feastJob();
  const office=state.feastOffice,last=office?.last;
  if(action==='keep'||action==='return'){
    if(!last?.offer||last.serial!==serial||last.host!==FEAST_ME||action==='keep'&&!feastQualified(FEAST_ME))return false;
    last.offer=false;
    last.owner=office.holder=action==='keep'?FEAST_ME:FEAST_OFFICE;
    feastPublish(last,'归属',feastName(last.owner)+'接掌往后节宴。');
    return true;
  }
  if(state.lastFestSerial===serial)return false;
  if(!j){
    const holder=feastHolder();
    if(!['take','pass'].includes(action)||(holder!==FEAST_ME&&(holder!==FEAST_OFFICE||!feastDelegationOffered())))return false;
    const deputy=feastCandidates().find(c=>feastQualified(c.id)&&!relIsHatred(c.id)&&(c.skilled||c.trusted));
    const host=action==='take'?FEAST_ME:deputy?.id||FEAST_OFFICE;
    const book=state.feastOffice??={};
    j=book.job={serial,name:fest.name,host,temporary:host!==book.holder,lead:'',second:'',seats:'依原席单',refused:[]};
    if(host!==FEAST_ME){
      j.lead=host===FEAST_OFFICE||deputy.skilled?FEAST_CLERK:host;
    }
    if(j.temporary)feastPublish(j,'承办',feastName(host)+'应承本席，负责排席用人。');
    if(host!==FEAST_ME)book.holder=FEAST_OFFICE;
  }else{
    if(j.host!==FEAST_ME)return false;
    if(action==='reserve')j.seats='另备侧席';
    else if(action==='standard')j.seats='依原席单';
    else if(action==='dismiss')j.second='';
    else if(action==='lead'||action==='second'){
      if(id===j.lead||id===j.second||j.refused.includes(id)||action==='second'&&!j.lead)return false;
      if(id!==FEAST_CLERK){
        const c=feastCandidates().find(c=>c.id===id);
        if(!c)return false;
        if(!c.trusted&&!(c.patron&&action==='lead'&&!relIsHatred(id))){
          j.refused.push(id);
          j.reply=feastName(id)+'辞了这份差事，原议不变。';
          return true;
        }
      }
      j[action]=id;
      j.reply=feastName(id)+'已应下'+(action==='lead'?'主事，核签引座。':'副手，守侧席补位。');
    }else return false;
  }
  feastPromises(j);
  return true;
}
function feastOutcome(j){
  const people=feastCandidates();
  const ready=id=>id===FEAST_CLERK||people.some(c=>c.id===id);
  const expert=id=>id===FEAST_CLERK||people.some(c=>c.id===id&&c.skilled);
  const hostReady=j.host===FEAST_ME?!courtDetained(state):j.host===FEAST_OFFICE||feastAvailable(j.host);
  const direct=hostReady&&ready(j.lead)&&expert(j.lead);
  const rescue=hostReady&&!direct&&ready(j.second)&&j.seats==='另备侧席';
  const credit=direct?[j.lead]:rescue?[j.second]:[];
  const blame=credit.length?[]:[...new Set([j.host,...(ready(j.lead)?[j.lead]:[])])];
  const result=direct?'两张同姓席签被及时分开，满殿听见宣功，记在'+feastName(j.lead)+'名下。':
    rescue?'正席漏了一签，'+feastName(j.second)+'引客至侧席救场，当众领功。':
    '客人持签无座，尚仪局临时补席。'+blame.map(feastName).join('、')+'因失察受责，交还宴差。';
  return {credit,blame,result};
}
function settleFeast(){
  const office=state.feastOffice,j=feastJob();
  if(!j)return '';
  const outcome=feastOutcome(j);
  const earned=outcome.credit.length&&feastQualified(j.host)&&j.host!==FEAST_OFFICE;
  const offer=!!earned&&j.host===FEAST_ME&&office.holder!==FEAST_ME;
  const owner=earned&&!offer?j.host:FEAST_OFFICE;
  office.holder=owner;
  office.experienced=[...new Set([...(office.experienced||[]),...outcome.credit.filter(id=>id!==FEAST_CLERK)])];
  const {reply,refused,...record}=j;
  office.last={...record,...outcome,offer,owner};
  delete office.job;
  feastPromises(null);
  chronicleAdd(j.name+' · '+outcome.result);
  if(!offer&&(owner!==j.host||j.temporary&&owner!==FEAST_OFFICE))feastPublish(j,'归属',feastName(owner)+'接掌往后节宴。');
  return outcome.result+(offer?' 散席后可在宫务 · 宴席决定留任，过旬交还。':' 往后由'+feastName(owner)+'掌宴。');
}
function prepareFeast(){
  const book=state.feastOffice;
  if(!book||!festivalOf(state.time))return;
  const serial=xunSerial(state.time);
  if(state.lastFestSerial===serial)return;
  if(!book.job&&book.holder&&book.holder!==FEAST_OFFICE){
    const host=feastHolder();
    if(host===FEAST_OFFICE){
      book.holder=host;
      npcLifeIssue(host,'宫权/'+serial+'/交还','掌宴原任已不能当差，尚仪局收回宴差。');
      return;
    }
    book.job={serial,name:festivalOf(state.time).name,host,lead:FEAST_CLERK,second:'',seats:'依原席单',refused:[]};
  }
  const j=feastJob();
  if(!j)return;
  if(j.host!==FEAST_ME&&j.host!==FEAST_OFFICE&&!feastAvailable(j.host)){
    j.host=FEAST_OFFICE;
    feastPublish(j,'代办','原承办人不能到场，尚仪局接办。');
  }
  for(const role of ['lead','second']){
    if(j[role]&&j[role]!==FEAST_CLERK&&!feastAvailable(j[role]))j[role]='';
  }
  feastPromises(j);
}
function feastBrief(){
  const j=feastJob(),last=state.feastOffice?.last;
  if(!j&&!last)return '';
  const facts=j?j.name+'由'+feastName(j.host)+'承办，'+j.seats+'。主事核签：'+(j.lead?feastName(j.lead):'尚未定人')+
    '，副手补位：'+(j.second?feastName(j.second):'未设')+'。'+(state.lastFestSerial===j.serial?'散席时照此结果演出：'+feastOutcome(j).result:''):'';
  return '宫权由前端独立裁定。只演在场人所知的言行，不代接差、改席、任免、奖惩或写待办。'+facts+
    (last?'此前'+last.name+'已散席，勿重演。'+last.result+'现由'+feastName(feastHolder())+'掌宴。':'');
}
// 只受理原有眼线案中有原册及引座人口供的那一件，伪造把柄不算。
function verifiedSeatCase(row){
  const original=COURT_INTEL_TRIVIAL.find(x=>x.kind==='宴席');
  return row?.source==='spy'&&row.closed&&row.awarded&&!row.seatRuling&&row.report?.startsWith(original.report)&&
    row.steps.some(s=>s.id==='answer'&&s.quote===original.quote&&row.found.includes(s.id))&&
    feastAvailable(row.suspect);
}
function canReviewSeats(row){
  const j=feastJob();
  return verifiedSeatCase(row)&&!courtDetained(state)&&
    (j?j.host:feastHolder())===FEAST_ME&&state.lastFestSerial!==xunSerial(state.time);
}
function reviewSeats(row){
  if(phase!=='FOCUS_SELECT'||!canReviewSeats(row))return false;
  const j=feastJob(),who=row.suspect;
  row.seatRuling=dispName(who)+'擅改座次，原席恢复，撤去经手席签的资格。';
  if(j){
    for(const role of ['lead','second'])if(j[role]===who)j[role]='';
    feastPromises(j);
  }
  chronicleAdd(row.seatRuling);
  return true;
}
// 私下明确辞差只撤本人，不从提议或模型给出的名单补任。
function recordFeastRefusals(lines){
  const j=feastJob();
  if(!j||j.host!==FEAST_ME||state.lastFestSerial===j.serial)return;
  for(const l of lines||[]){
    if(l.who!=='npc'||l.rumor||!l.name)continue;
    const speech=String(l.text||'').replace(/（[^）]*）/g,'');
    if(/[「」“”若倘假？?]/.test(speech)||!/(?:我|妾身|臣妾|嫔妾|本宫)(?:实在|恕)?(?:不愿|不能|不肯|不敢|不接|不领|辞去|辞了).{0,10}(?:掌宴|宴差|引座|核签|补位|主事|副手)|(?:这席|这场宴|宴差|引座|核签|补位).{0,8}(?:我|妾身|臣妾|本宫)不(?:接|领|做|干)/.test(speech))continue;
    const id=canonicalSceneWho(l.name);
    if(!feastAvailable(id)||j.refused.includes(id))continue;
    j.refused.push(id);
    for(const role of ['lead','second'])if(j[role]===id)j[role]='';
    j.reply=feastName(id)+'已经当面辞差。';
    feastPromises(j);
  }
}
