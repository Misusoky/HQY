'use strict';
// 所有改变本局的命令经 perform 验证。浏览、音效和动画不推进随机序列。
let state=null, phase='START', runEpoch=0;
// 存档始终只存相对路径。独立单页只在显示或播放时取出内嵌原件。
function assetURL(path){
  return !path||typeof embeddedFile!=='function'?path:embeddedFile(path.split('?')[0]);
}
const commands=Object.create(null);
const hooks={init:[],turn:[],action:[]};
const requireGame=(ok,message='情形已有变化，请重新查看。')=>{
  if(!ok)throw new RuleError(message);
};
class RuleError extends Error {}
const within=(n,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
const owns=(o,k)=>o!=null&&typeof k==='string'&&Object.hasOwn(o,k);
function bounded(n,limit){requireGame(Number.isSafeInteger(n)&&n>=0&&n<limit);return n}
function entry(list,i){return list[bounded(i,list.length)]}
function dice(){return drawNumber(state)}
function drawNumber(cursor){
  let t=cursor.random=(cursor.random+0x6D2B79F5)>>>0;
  t=Math.imul(t^(t>>>15),t|1);
  t^=t+Math.imul(t^(t>>>7),t|61);
  return ((t^(t>>>14))>>>0)/4294967296;
}
function weighted(rows,weight=r=>r.weight,random=dice){
  const a=rows.map(r=>Math.max(0,weight(r)));
  const sum=a.reduce((v,w)=>v+w,0);
  if(!sum)return null;
  let threshold=random()*sum;
  return rows.find((r,i)=>(threshold-=a[i])<0)||rows.at(-1);
}
function atPlace(...places){
  requireGame(places.includes(state.at),'先到相应的地方。');
}
function spend(energy=0,silver=0,points=0){
  const p=state.protagonist;
  for(const n of [energy,silver,points])requireGame(Number.isSafeInteger(n)&&n>=0);
  requireGame(state.energy>=energy,'精力不足，还需 '+(energy-state.energy)+' 点。');
  requireGame(p.silver>=silver,'银两不足，还差 '+(silver-p.silver)+' 两。');
  requireGame(p.points>=points,'积分不足。');
  state.energy-=energy;p.silver-=silver;p.points-=points;
}
function once(key,interval=1){
  requireGame((state.recent[key]??-999)+interval<=state.turn,'这件事刚办过，过些日子再来。');
  state.recent[key]=state.turn;
}
function chronicleAdd(text,knownTo=[],id=''){
  const c=state.chronicle;
  if(!text||id&&c.some(e=>e.id===id))return false;
  c.push({turn:state.turn,time:fmtTime(),text,knownTo:knownTo||[],id});
  if(c.length>160)c.shift();
  return true;
}
function note(text){if(text)state.receipts.push(text)}
function unlockNpc(id,level='初识'){
  const n=state.npcs[id];if(!n)return;
  n.known=true;
  if(level!=='听说')n.met=true;
}
function inCourt(id,s=state){return !!id&&PalaceBonds.active(s,id)}
function consorts(s=state){return (s.roster||Object.keys(s.npcs)).filter(id=>inCourt(id,s))}
function actorName(id,s=state){
  if(id==='me'||id==='player')return '你';
  if(id==='皇帝')return '帝';
  if(Romance.isId(id))return Romance.label(s,id);
  return s.npcs[id]?npcLifeName(id,s):id||'';
}
function affinity(id,s=state){return Number(s.relationships[id]?.value)||0}
function changeRelation(id,amount,trust=0,repair=false){
  const n=state.npcs[id];
  requireGame(n&&!npcStoryExit(state,id,n));
  const rel=state.relationships[id]??={type:id==='皇帝'?'宠爱':'好感',value:0};
  const old=rel.value;
  let delta=paceDelta(amount);
  // 只记明显失信。短期好感仍可回升，反复冒犯后须有实际补救，或等旧怨淡去。
  if(numericRules()&&n.part){
    if(trust<=-4){
      n.grievances=(n.grievances||[]).filter(t=>state.turn-t<18).slice(-2);
      n.grievances.push(state.turn);
    }
    const hurts=n.grievances?.filter(t=>state.turn-t<18);
    if(hurts?.length){
      if(repair&&trust>0){
        hurts.shift();n.grievances=hurts;
      }else{
        if(delta>0)delta=Math.floor(delta/(1+hurts.length));
        if(trust>0)trust=Math.floor(trust/(1+hurts.length));
      }
    }
  }
  rel.value=within(old+delta,-100);
  if(rel.value>old)longBuffOneGain(id);
  if(id!=='皇帝'){
    n.trust=within((n.trust||0)+trust,-100);
    if(rel.value<0)n.onceHostile=true;
  }
}
function healthChange(amount){
  const p=state.protagonist;
  p.attributes.体质=within(p.attributes.体质+amount,0,Math.min(100,p.constitutionBase));
  syncPregRate(p.attributes);
}
function awardMerit(reason,n=1){
  addCourtMerit(state,reason,n);
  state.protagonist.points+=5+(state.mainLine.id==='fan'?10:0);
}
function addToInventory(items,options={}){
  for(const raw of items){
    if(!raw)continue;
    const it=itemFlags({...raw,count:raw.count||1});
    requireGame(Number.isSafeInteger(it.count)&&it.count>0);
    const old=state.inventory.find(x=>sameStock(x,it)&&!x.pieceId&&!it.pieceId&&!it.token);
    if(old)old.count+=it.count;
    else {state.inventory.push(it);if(options.receipt)Keepsakes.receive(state,it,options.receipt)}
  }
}
function goods(key){return state.inventory.find(v=>v.uid===key&&v.count>0)}
function numberGoods(){
  for(const it of state.inventory)if(!it.uid)it.uid='w'+(++state.itemSeq);
}
function seeStats(s=state){
  const p=s.protagonist;
  return {精力:s.energy,银两:p.silver,积分:p.points,体质:p.attributes.体质,根基:p.constitutionBase,才华:p.attributes.才华,外貌:p.attributes.外貌,
    忌惮:p.attributes.忌惮,宠爱:mlFavor(s),知心:mlIntimacy(s),功绩:s.rankProg?.merit||0,...p.skills,
    ...Object.fromEntries(Romance.directory(s).map(id=>['@'+id+'/信任',Romance.person(s,id).trust||0])),
    ...Object.fromEntries(heirMine(s).flatMap(h=>['学识','礼仪','体魄','依赖'].map(k=>[h.name+k,h[k]||0]))),
    ...Object.fromEntries(Object.entries(s.relationships).filter(([id])=>id!=='皇帝'&&s.npcs[id]?.known)
      .flatMap(([id,r])=>[['@'+id+'/好感',r.value],['@'+id+'/信任',s.npcs[id].trust||0]]))};
}
function statChanges(before){
  return Object.entries(seeStats()).flatMap(([k,v])=>{
    const d=+(v-(before[k]||0)).toFixed(2);
    if(!d)return [];
    // 同一个人册封改称不能造成一次凭空的好感变化。
    const [id,key]=k.startsWith('@')?k.slice(1).split('/'):[];
    const label=id?actorName(id)+key:k;
    return [label+' '+(d>0?'+':'')+d];
  });
}
const START_FACES=['original','tinglan','taoniang','shuying','yuepo','zhuyu','hongmei','qinghe','jinling','xinghe'];
const OPENING_TRAITS=['寡言念旧','清冷自持','热烈多疑','沉稳护短','务实好奇','风趣敏锐','温和多虑','正直急躁','聪明好胜','耐心重诺'];
function beginRun(seed,profile,storyPackAt=0,storyPack3At=storyPackAt){
  requireGame(Number.isSafeInteger(storyPackAt)&&storyPackAt>=0&&Number.isSafeInteger(storyPack3At)&&storyPack3At>=storyPackAt);
  bounded(seed,4294967296);
  requireGame(profile&&typeof profile==='object');
  const {name,family,face,aim,emperor,attributes,skills}=profile;
  requireGame(typeof name==='string'&&/^[\p{Script=Han}]{2,6}$/u.test(name)&&!['皇帝','皇后','太后','主控','玩家','未明'].includes(name),'姓名请填二至六个汉字。');
  const fam=entry(CR_FAMILIES,family);
  const persona=entry(EMP_PRESETS,emperor);
  requireGame(MAIN_LINE_IDS.includes(aim));
  const look=entry(START_FACES,face);
  requireGame(Array.isArray(attributes)&&attributes.length===3&&attributes.every(x=>Number.isInteger(x)&&x>=CR_ATTR_BASE&&x<=CR_ATTR_BASE+CR_ATTR_POINTS)&&
    attributes.reduce((a,b)=>a+b,0)<=CR_ATTR_BASE*3+CR_ATTR_POINTS,'三项各从六十起，共可另加十点。');
  requireGame(skills&&Object.keys(skills).length<=CR_SKILL_MAX&&Object.entries(skills).every(([k,v])=>ART_SKILLS.includes(k)&&
    Number.isInteger(v)&&v>0&&v%CR_SKILL_STEP===0)&&Object.values(skills).reduce((a,b)=>a+b,0)<=CR_SKILL_POINTS,'才艺至多两门，共四十点。');
  state={random:seed};
  const [体质,才华,外貌]=attributes;
  const base=buildOpeningWorld({name,age:18,adult:true,family:fam.k+'：'+fam.d,origin:fam.d,rank:fam.rank,
    silver:fam.silver,points:100,health:'康健',constitutionBase:体质,attributes:{体质,才华,外貌},
    skills:{...skills},emperorPersona:persona.text},defaultCourtTable()).state;
  requireGame(!base.npcs[name]&&name!==base.world.emperor.name,'名字与本局在册人物相同，请另取一个。');
  state=Object.assign(base,{game:'红墙序',saveVersion:'hqx-1',seed,random:state.random,profile:structuredClone(profile),rev:0,storyPackAt,storyPack3At,
    emperor:{intimacy:0,lastContact:xunSerial(base.time),memories:[]},at:'home',itemSeq:0,
    receipts:[],recent:{},flags:{},events:{},scene:null,mail:[],letters:[],appointments:[],jobs:[],reports:[],dawn:[],
    visits:{},actions:[],honors:{},gallery:[],dressLayers:{hair:'original',makeup:look},familyId:family,
    emperorType:emperor,issueSeq:0,chronicle:[],pending:[],npcLife:{news:[]},cases:[],plans:[],evidence:[],watch:{},personals:{}});
  state.numericAt=0;
  state.world.emperor.traits=OPENING_TRAITS[emperor];
  syncPregRate(state.protagonist.attributes);
  for(const [id,n] of Object.entries(state.npcs)){
    n.trust=0;
    if(inCourt(id))n.age=Math.max(18,n.age);
    if(n.servant||id==='皇帝'||id==='太后'||inCourt(id)){
      state.relationships[id]??={type:'好感',value:0};
      ensureNpcSkills(n,id);
    }
  }
  state.inventory=state.inventory.map(x=>itemFlags(x));
  state.recentConfirmedFacts=[];
  rankProgOf(state);ensureDecor(state);ensureFactions(state);libState(state);Romance.init(state);
  chronicleAdd('你以'+fam.k+'出身入宫，初封'+courtLabel(fam.rank)+'，住在'+state.world.residence+'。');
  startMainLine(aim);applyOpeningBuff(aim);
  for(const f of hooks.init)f(state);
  state.roster=consorts(state);
  numberGoods();
  phase='FOCUS_SELECT';
  return state;
}
const journey={
  home:['map','courtyard'],map:['home','liugong','yangxin','library','studio','garden','palaceOffice','hospital','polo','qushui','gate'],
  courtyard:['home','kitchen','nursery'], kitchen:['courtyard'],nursery:['courtyard'],gate:['map'],
  city:['eastMarket','westMarket','temple','teahouse','family','blackMarket','map']
};
const outerPlaces=journey.city.slice(0,-1);
for(const key of journey.map.slice(1))journey[key]??=['map'];
for(const key of outerPlaces)journey[key]=['city'];
commands.go=to=>{
  requireGame(journey[state.at].includes(to),'此处不能直达。');
  if(to==='map'){
    requireGame(!courtDetained(state),'禁足期间不能外出。');
    delete state.outsidePalace;
  }
  state.at=to;
};
commands.city=()=>{
  atPlace('gate');
  const a=cityAccess();
  requireGame(!a.reason,a.reason);
  if(!a.pass)spend(0,CITY_GATE_COST);
  state.outsidePalace=a.pass?'pass':'paid';
  state.at='city';
};
commands.pace=fast=>{requireGame(typeof fast==='boolean');
  requireGame(!Romance.directory(state).some(id=>Romance.person(state,id).date?.status==='booked'),'尚有按日历约定的私帖。请先赴约或撤回。');state.fastPace=fast;note(paceStatusText(state))};
commands.decor=id=>{
  atPlace('home');
  const room=DECOR_ROOMS.find(r=>r.id===id),d=ensureDecor();
  requireGame(room&&d.current!==id);
  if(!d.unlocked.includes(id)){spend(0,room.cost);d.unlocked.push(id)}
  d.current=id;
};
commands.allowance=()=>{
  atPlace('home');
  requireGame(allowanceDue(),'本月份例已经领过了。');
  const p=state.protagonist,silver=monthlySalaryFor(p.rank);
  const mats=rollAllowanceMaterials(allowanceMaterialBudgetFor(p.rank)),foods=rollAllowanceFood();
  const short=rollAllowanceShortfall(mats),materials=mats.filter(m=>m.count);
  p.silver+=silver;
  for(const m of [...materials,...foods]){
    const meta=CRAFT_MATERIALS[m.name]||KITCHEN_MATERIALS[m.name];
    craftPushItemTo(state,{...m,note:'本月份例',usable:false,pawnable:true,src:'内务府',mat:true,
      matKind:meta.kind||'食',matTier:meta.tier,matTags:meta.tags||[]});
  }
  const cloth=Wardrobe.allowance(state);
  if(cloth)craftPushItemTo(state,cloth);
  state.allowance={...state.allowance,month:allowanceMonthKey(),turn:state.turn,silver,materials,food:foods,...(short?{shortfall:short}:{})};
  note('领到月俸 '+silver+' 两。'+[...materials,...foods,cloth].filter(Boolean).map(x=>x.name+' ×'+x.count).join('、')+'。');
  if(short)note('送来的'+short.name+'比单子上少了一份，可往内务府复核。');
};
commands.meal=i=>{
  atPlace('home');
  requireGame(mealLeft()&&state.energy<100,'本旬已用足三餐，或精力已满。');
  const meal=entry(mealMenu().dishes,i);
  spend(0,meal.cost);
  state.mealCount++;
  state.energy=within(state.energy+paceDelta(mealGainOf(meal,i)));
  if(meal.attr==='体质')healthChange(1);
  else if(meal.attr)state.protagonist.attributes[meal.attr]=within((state.protagonist.attributes[meal.attr]||0)+1);
  note('传了'+meal.name+'。');
};
commands.intent=mode=>{
  const q=nightIntentStatus();
  requireGame(['strive','wait','avoid'].includes(mode)&&q.mode!==mode);
  const issue=mode==='strive'?q.strive:q.issue;
  requireGame(!issue,issue);
  let paid=q.paid;
  if(mode==='strive'&&!q.submitted){
    paid=state.protagonist.silver>=NIGHT_PETITION_COST.silver;
    spend(NIGHT_PETITION_COST.energy,paid?NIGHT_PETITION_COST.silver:0);
  }
  state.xunIntent={mode,turn:state.turn,submitted:mode==='strive'||q.submitted,paid};
};
commands.promote=title=>{
  atPlace('home');
  const p=state.protagonist,L=rankLadder(state),target=promotionResult(L),prog=rankProgOf(state);
  requireGame(L.canPush&&target&&courtPromotionOptions(state,target).includes(title),'尚未到晋位的时候，或所请位号已满。');
  const aid=L.items[2].ok&&rankScoreOf(target)>rankScoreOf(promotionResult(rankLadder(state,{ignoreHeir:true})));
  const old=p.rank;
  if(target===TOP_PEER){
    requireGame(title!=='皇后'||!occupyingQueen(state));
    p.rank=title==='皇后'?rankWithGrade(title):TOP_PEER;
    state.topGrant={name:title,office:title==='皇后'?'中宫':''};
  }else{
    p.rank=rankWithGrade(target);
    state.courtRankChoice={grade:RANK_GRADE[target],name:title};
  }
  if(aid)prog.heirAidSpent=heirAidSpent(prog)+1;
  if(L.windowOpen)prog.usedWindow=L.windowSerial;
  delete prog.deferredWindow;
  p.attributes.忌惮=within(p.attributes.忌惮+(rankScoreOf(p.rank)>=12?3:2));
  Object.assign(prog,{break:0,rankChangedTurn:state.turn,lastPush:state.turn,merit:Math.max(0,prog.merit-1),fearAfterPromotion:p.attributes.忌惮});
  p.salary='每月'+monthlySalaryFor(p.rank)+'两，月初份例领取';
  grantPromotionGifts(p.rank,{});
  syncPalaceRoster(state,'player');
  const text='你由'+courtLabel(old)+'晋为'+courtLabel(p.rank)+'，现居'+state.world.residence+'。';
  state.lastPromotion=state.turn;note(text);chronicleAdd(text);
};
commands.move=palace=>{
  atPlace('palaceOffice');
  requireGame(!courtDetained(state)&&residenceOptions(state,'player').includes(palace));
  requireGame(!!state.palaceOffice||mlFavor(state)>=30||addressIsHighRank(state.protagonist.rank),'还需掌宫务、位至嫔或宠爱三十。');
  once('move',6);
  const text=residenceApply(state,'player',palace);
  requireGame(text);state.moves=(state.moves||0)+1;note(text);
};
function invariant(){
  const s=state,p=s.protagonist;
  requireGame(s.game==='红墙序'&&owns(journey,s.at)&&Number.isSafeInteger(s.turn)&&s.turn>=0);
  requireGame([p.silver,s.energy,p.points,...Object.values(p.skills),...Object.values(p.attributes)].every(v=>Number.isFinite(v)&&v>=0)&&s.energy<=100,'账目有误，已撤回这次行动。');
  const ids=new Set();
  for(const it of s.inventory){
    requireGame(it.uid&&!ids.has(it.uid)&&Number.isSafeInteger(it.count)&&it.count>0,'行囊记录有误。');
    ids.add(it.uid);
  }
  requireGame(!s.scene||s.scene.turn===s.turn);
}
const sceneCommands=new Set(['page','choose','leave','interact','nightDecision']);
function dispatch(command,args,expected=state?.rev){
  requireGame(state&&state.rev===expected&&owns(commands,command)&&!state.butterflyEnd,'这次操作已经结束。');
  requireGame(Array.isArray(args)&&args.length<=7);
  requireGame(!!state.mini===(command==='settleMini'||command==='dropMini'),'请先结束这次练习。');
  requireGame(!!state.scene===sceneCommands.has(command),'请先看完眼前的事。');
  const before=state.energy;
  state.receipts=[];
  commands[command](...args);
  syncPregRate(state.protagonist.attributes);
  numberGoods();
  for(const fn of hooks.action)fn(state,command,before);
  state.rev++;
  invariant();
}
// 浏览器使用事务副本，失败时连随机位置一同恢复。重放只在隔离出的新档上执行。
function perform(command,args,rev,commit){
  const previous=state;
  try{
    state=structuredClone(previous);
    const before=seeStats();
    dispatch(command,args,rev);
    const deltas=statChanges(before);
    if(state.scene&&deltas.length)state.scene.deltas=deltas;
    if(commit)commit(state);
    return deltas;
  }catch(err){state=previous;throw err}
}

// 操作序号从零起。旧卷使用自己的标记，不随读档或推进换版。
function numericRules(s=state){return s.rev>=s.numericAt}
