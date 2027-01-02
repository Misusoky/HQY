/* 设置、音乐、存档与旧档兼容 */

/* ============================================================ 设置 */
const SET_KEY='sgd_settings';
const DEFAULT_SETTINGS={apiKey:'',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat',otherModel:'',storyApiProfile:'',otherApiProfile:null,theme:'auto',stream:true,bgm:true,bgmTrack:1,apiProfiles:[],sfx:true};
function loadSettings(){
  try{return Object.assign({},DEFAULT_SETTINGS,JSON.parse(localStorage.getItem(SET_KEY)||'{}'))}
  catch(e){return Object.assign({},DEFAULT_SETTINGS)}
}
function saveSettings(s){localStorage.setItem(SET_KEY,JSON.stringify(s));applyTheme()}
function selectedApiProfile(s,lane){
  if(lane==='other')return s.otherApiProfile??(String(s.otherModel||'').trim()?'@legacy':'');
  return s.storyApiProfile||'';
}
function configuredApi(s,lane='story'){
  const id=selectedApiProfile(s,lane);
  if(lane==='other'&&!id)return configuredApi(s,'story');
  if(['@ink','@ink-hui','@ink-songyan'].includes(id))return {apiKey:'',baseUrl:'',model:id==='@ink-songyan'?'claude-haiku-5-5':'deepseek-flash',stream:false,profileId:id};
  const profile=id&&id!=='@legacy'&&id!=='@current'?apiProfilesIn(s).find(p=>p.id===id):s;
  if(!profile)return {apiKey:'',model:'',baseUrl:'',missing:true,profileId:id};
  return {apiKey:String(profile.apiKey||'').trim(),baseUrl:String(profile.baseUrl||DEFAULT_SETTINGS.baseUrl).trim(),
    model:String(id==='@legacy'?s.otherModel:profile.model||'').trim()||DEFAULT_SETTINGS.model,
    stream:profile.stream!==false,profileId:id};
}
function currentApiSettings(s){return configuredApi({...s,storyApiProfile:''},'story')}
function configuredModel(s,lane='story'){return configuredApi(s,lane).model}
function applyTheme(){const t=loadSettings().theme;document.documentElement.dataset.theme=t==='auto'?'':t}
applyTheme();
/* 常用接口快照（地址＋模型＋Key＋流式）。切换只写回本机设置，不动存档。
   去重按「地址＋模型＋Key」三样全同；同一份再存一次即覆盖。 */
const API_PROFILES_MAX=5;
function apiHostOf(u){
  const raw=String(u||'').trim();
  try{return new URL(raw).host||raw}
  catch(e){return raw.replace(/^https?:\/\//,'').replace(/\/.*$/,'')||'自定义接口'}
}
function apiProfilesIn(s){
  const list=Array.isArray(s?.apiProfiles)?s.apiProfiles:[];
  return list.map((p,i)=>p?.baseUrl?{...p,id:p.id||'legacy-'+i}:null).filter(Boolean).slice(0,API_PROFILES_MAX);
}
function readApiProfiles(){return apiProfilesIn(loadSettings())}
function writeApiProfiles(list){
  const s=loadSettings();s.apiProfiles=list.slice(0,API_PROFILES_MAX);saveSettings(s);
}
function apiProfileActive(p,s){
  return !!p&&p.baseUrl===s.baseUrl&&(p.model||'deepseek-chat')===(s.model||'deepseek-chat')
    &&(p.apiKey||'')===(s.apiKey||'')&&(p.stream!==false)===(s.stream!==false)
    &&(p.otherModel||'')===(s.otherModel||'');
}

/* ============================================================ BGM
   曲目按加入顺序命名：一、二、三……；新增曲目只需在 BGM_TRACKS 末尾追加一项。
   默认开启，受浏览器自动播放限制，首次点击页面后启动；设置里可随时切换曲目与开关。 */
const BGM_TRACKS=[
  {id:1,name:'一',src:'assets/audio/bgm.m4a'},
  {id:2,name:'二',src:'assets/audio/bgm2-aac.m4a'},
  {id:3,name:'三',src:'assets/audio/bgm3.mp3'},
  {id:4,name:'四',src:'assets/audio/bgm4.m4a'},
  {id:5,name:'五',src:'assets/audio/bgm5.m4a'},
  {id:6,name:'六',src:'assets/audio/bgm6.m4a'},
  {id:7,name:'七',src:'assets/audio/bgm7.m4a'}
];
const BGM=(()=>{
  const FADE_MS=800,VOL=0.6;
  let audio=null,timer=null,playing=false,track=1,playId=0;
  function meta(id){return BGM_TRACKS.find(t=>t.id===id)||BGM_TRACKS[0]}
  function ensure(id){ // 始终复用同一个 audio 元素：iOS 切曲时新建元素容易被拦成"无声"
    const m=meta(id||track);
    if(!audio){
      // 沙盒 iframe 的媒体策略可能让 Audio 构造/设源同步抛错；音乐起不来不能拖垮页面
      try{audio=new Audio()}catch(e){return false}
      audio.loop=true;audio.preload='auto';
      try{audio.volume=0}catch(e){}
      try{audio.setAttribute('playsinline','');audio.style.display='none';document.body.appendChild(audio)}catch(e){} // 挂进 DOM：iOS 对游离的 audio 切源更挑剔
    }
    if(audio.dataset.track!==String(m.id)){
      try{audio.pause()}catch(e){}
      try{audio.src=m.src}catch(e){return false}
      audio.dataset.track=String(m.id);
      try{audio.load()}catch(e){}
    }
    track=m.id;
    return true;
  }
  function stop(){
    if(!playing)return;
    playing=false;playId++;
    clearInterval(timer);
    if(!audio||document.hidden||audio.paused){try{audio?.pause()}catch(e){}return}
    // 有些手机的音量只读。按步数结束淡出，不依赖读回的音量能否变为零。
    const start=audio.volume,steps=Math.ceil(FADE_MS/100);
    let step=0;
    timer=setInterval(()=>{
      step++;
      try{audio.volume=Math.max(0,start*(1-step/steps))}catch(e){step=steps}
      if(step>=steps||audio.volume>=start||document.hidden){
        clearInterval(timer);try{audio.pause()}catch(e){}
      }
    },100);
  }
  function playNow(){
    if(!ensure(track)||!audio){playing=false;return}
    playing=true;
    const id=++playId;
    clearInterval(timer);
    if(document.hidden)return;
    try{audio.volume=VOL}catch(e){} // 直接给足音量：不把出声与否押在 play() 的 promise 上
    // play() 在沙盒媒体策略下可能同步抛（不只是 promise 拒绝），首点不能因此弹页面异常
    let p;try{p=audio.play()}catch(err){playing=false;return}
    if(p&&p.catch)p.catch(err=>{
      if(id!==playId||!playing)return;
      playing=false;
      const nm=(err&&(err.name||err.message))||'未知';
      toast(err&&err.name==='NotAllowedError'?'浏览器拦住了播放：点一下页面再试':'背景音乐播放失败：'+nm);
    });
  }
  function start(){if(playing)return;playNow()}
  function setTrack(id,play){ // play=undefined 只换曲；true 立即播放；false 只记曲目不播
    id=Number(id)||1;
    if(!BGM_TRACKS.some(t=>t.id===id))id=BGM_TRACKS[0].id;
    const wasPlaying=playing;
    clearInterval(timer);
    ensure(id);
    if(play===false||(!wasPlaying&&play!==true)){playing=false;try{audio.pause()}catch(e){}return}
    playNow();
  }
  document.addEventListener('visibilitychange',()=>{ // 切后台暂停，回来自动续
    if(!audio)return;
    if(document.hidden){clearInterval(timer);playId++;audio.pause()}
    else if(playing)playNow();
  });
  return{start,stop,setTrack,
    get playing(){return playing},
    get track(){return track},
    get current(){return meta(track)}};
})();
function applyBgm(){
  const s=loadSettings();
  if(s.bgm!==false){BGM.setTrack(s.bgmTrack||1,false);BGM.start()}
  else BGM.stop();
}
document.addEventListener('pointerdown',()=>applyBgm(),{once:true}); // 首次点击后按设置启动（绕开自动播放限制）

/* ============================================================ 存档 */
const SV={cur:'sgd_current',auto:'sgd_slot_auto',manual:i=>'sgd_slot_'+i};
function syncActionState(autosave=true){
  if(!state)return;
  if(Number.isFinite(state.protagonist?.silver))state.protagonist.silver=roundSilver(state.protagonist.silver);
  if(typeof checkCourtStanding==='function')checkCourtStanding(state);
  if(typeof LifeEndings!=='undefined')LifeEndings.sync(state);
  removeCompletedPlotItems(state);
  syncPregRate(state.protagonist?.attributes);
  if(typeof checkShortChance==='function')checkShortChance();
  if(typeof chamberIntelUpdate==='function')chamberIntelUpdate();
  if(typeof Game!=='undefined')schedulePalaceNotices();
  if(autosave)queueActionAutosave();
}
let queuedActionState=null, actionAutosaveWarned=false;
// 结算的一串同步更新只存一次；对话加载中和未确认步骤不覆盖自动档。
function queueActionAutosave(){
  const owner=state;
  if(!owner||queuedActionState===owner)return;
  queuedActionState=owner;
  Promise.resolve().then(()=>{
    if(queuedActionState!==owner)return;
    queuedActionState=null;
    if(state!==owner)return;
    // 毒汤已经结案。即使在收场对白上刷新，也不能用旧自动档抹去这次败局。
    if(owner.butterflyEnd)saveActionProgress(true);
    else if(typeof phase!=='undefined'&&phase==='FOCUS_SELECT')saveActionProgress();
  });
}
function currentXunCheckpoint(s=state,start=typeof safePoint==='undefined'?null:safePoint){
  if(!start?.state||!s||s.butterflyEnd||start.state.turn!==s.turn)return;
  if(!sameSaveRun(s,start.state))return;
  return start;
}
function saveActionProgress(atStart=false,confirmedAid=false,acceptCurrentOnly=false){
  if(!state?.protagonist)return false;
  if(!atStart){
    if(typeof phase==='undefined')return false;
    const confirmed=phase==='COLLAPSED'&&collapsePending(state)||confirmedAid===true&&phase==='EVENT_CHOICE'||confirmedAid==='dialogueClosed'&&phase==='RESOLVING'||
      confirmedAid==='chamber'&&chamberCurrent()&&['CHAMBER','EVENT_CHOICE','RESOLVING'].includes(phase);
    if(phase!=='FOCUS_SELECT'&&!confirmed)return false;
  }
  // 旬首的当前进度本身就是回退点。此后第一次操作再把独立的旬首快照一起保存。
  const checkpoint=atStart?undefined:currentXunCheckpoint();
  let currentWritten=false;
  try{
    const log=state.lastNode||(history.length&&history[history.length-1].log)||'';
    let saved;
    writeCurrentProgress(()=>{
      saved=JSON.stringify({savedAt:Date.now(),turn:state.turn,log,state,history,xunStart:checkpoint});
      localStorage.setItem(SV.cur,saved);
    });
    currentWritten=true;
    localStorage.setItem(SV.auto,saved);
    if(queuedActionState===state)queuedActionState=null; // 刚才同步的改动已写入两份，无需再排一次
    actionAutosaveWarned=false;
    return true;
  }catch{
    if(!actionAutosaveWarned&&typeof toast==='function')toast('自动存档失败，请手动备份',4200);
    actionAutosaveWarned=true;
    // 当前档已封存或私下往来已落盘时，自动档副本超额不能令本次结算重放。
    return currentWritten&&(acceptCurrentOnly||!!state.butterflyEnd);
  }
}
// 提醒已读单独保存在浏览器，不写入本旬游戏进度。
function palaceNoticeStorageKey(s){
  const legacy=JSON.stringify([s?.openingRoute?.id||'normal',s?.protagonist?.name||'',s?.world?.dynasty||'']);
  return 'hqy_palace_notices_v2:'+(s?.noticeRunId||legacy);
}
function butterflyGreetingEligible(s){
  if(!s?.protagonist||s.butterflyGreetingHandled||s.butterflyKnown||s.tutorialOpening||s.butterflyEnd||s.heqinFinale)return false;
  try{return localStorage.getItem('hqy_butterfly_greet:'+palaceNoticeStorageKey(s))!=='1'}
  catch(e){return true}
}
function rememberButterflyGreeting(s){
  s.butterflyGreetingHandled=true;
  // 与存档空间分开，回滚或重读旧备份也不会再次播放。不落盘其他游戏变动。
  try{localStorage.setItem('hqy_butterfly_greet:'+palaceNoticeStorageKey(s),'1')}catch(e){}
}
function palaceNoticeReceipts(s){
  if(!s)return [];
  try{
    const saved=JSON.parse(localStorage.getItem(palaceNoticeStorageKey(s))||'[]');
    return Array.isArray(saved)?saved:[];
  }catch(e){return []}
}
function palaceNoticeAcknowledge(s,id){
  if(!s||!id)return;
  try{
    const ids=palaceNoticeReceipts(s).filter(k=>k!==id);
    localStorage.setItem(palaceNoticeStorageKey(s),JSON.stringify([...ids,id].slice(-400)));
  }catch(e){} // 禁用浏览器存储时仍可在当前档内记已读。
}
function initPalaceNotices(s){
  const meta=s.plotMeta||(s.plotMeta={});
  if(meta.palaceNoticeV2)return;
  meta.palaceNoticeV2=true;
  const prior=(s.plots||[]).filter(p=>p?.id).map(p=>p.id);
  meta.seenMain=[...new Set([...(meta.seenMain||[]),...prior])];
  meta.palaceNoticeSeen=palaceExtraNotices(s,{baseline:true}).map(q=>q.id);
}
function writeCurrentProgress(write){
  if(typeof Achievements==='undefined')return write();
  return Achievements.save(write);
}
function persistCurrent(){
  try{writeCurrentProgress(()=>localStorage.setItem(SV.cur,JSON.stringify({savedAt:Date.now(),state,history,xunStart:currentXunCheckpoint()})));return true}
  catch(e){toast('当前进度写入失败，请手动备份');return false}
}
function saveHistoryValid(records){
  return Array.isArray(records)&&records.every(h=>h&&typeof h==='object'&&!Array.isArray(h));
}
// v381 合成档可能只有月俸说明，没有现银。旧积分只在本人没有余额时接手一次。
function savedBalances(s){
  const amount=raw=>{
    if(raw==null||raw==='')return 0;
    if(typeof raw==='number')return raw;
    if(typeof raw==='string'&&/^\d+(?:\.\d+)?$/.test(raw.trim()))return Number(raw);
    return NaN;
  };
  const p=s?.protagonist;
  const points=amount(p?.points??s?.system?.points);
  const silver=amount(p?.silver);
  if(!Number.isSafeInteger(points)||points<0||silver<0||!Number.isSafeInteger(Math.round(silver*100)))return null;
  return {points,silver};
}
function restoreBalances(s){
  const balances=savedBalances(s);
  if(!balances)throw Error('存档银两或积分异常，未载入');
  s.protagonist.silver=roundSilver(balances.silver);
  s.protagonist.points=balances.points;
  if(s.system&&typeof s.system==='object')delete s.system.points;
}
function readSave(data,allowBare=false){
  if(data?.format==='hqy-court-1'||data?.format==='hqy-court-2'){
    if(!data.courtSave?.state?.courtTable)throw Error('自定义位份表缺失');
    data=data.courtSave;
  }
  const s=data?.state??(allowBare?data:null);
  if(!s?.protagonist||typeof s.protagonist!=='object'||Array.isArray(s.protagonist))throw new Error('不是有效的存档');
  if(!savedBalances(s))throw Error('存档银两或积分异常，未载入');
  const records=data.history??[];
  if(!saveHistoryValid(records))throw new Error('存档历史格式异常');
  const start=data.xunStart;
  if(s.courtTable||start?.state?.courtTable){
    validateCourtSave(s);
    if(start?.state){
      validateCourtSave(start.state);
      if(JSON.stringify(start.state.courtTable)!==JSON.stringify(s.courtTable))throw Error('旬首位份表不一致');
    }
  }
  return {state:s,history:records,xunStart:start?.state?.turn===s.turn&&start?.state?.protagonist&&
    typeof start.state.protagonist==='object'&&!Array.isArray(start.state.protagonist)&&
    sameSaveRun(s,start.state)&&savedBalances(start.state)&&saveHistoryValid(start.history)?{state:start.state,history:start.history}:null};
}
function releaseFittingItems(s){
  if(typeof Wardrobe!=='undefined')Wardrobe.restore(s);
  if(typeof Fitting!=='undefined'&&Fitting.freeLooks)Dressing.releaseHeld(s);
}
function loadCurrent(){
  try{
    const current=readSave(JSON.parse(localStorage.getItem(SV.cur)));
    releaseFittingItems(current.xunStart?.state);
    return current;
  }catch(e){return null}
}
function restoreSave(p,writeCurrent=true){
  const next=normalizeState(p.state);
  // 没有精力字段的旧档会换算旬号。两份各换算一次，迁移后仍须同局同旬。
  const start=p.xunStart;
  if(start?.state&&!Object.hasOwn(start.state,'energy'))normalizeState(start.state);
  else if(start?.state)restoreBalances(start.state);
  const checkpoint=currentXunCheckpoint(next,start||null);
  releaseFittingItems(checkpoint?.state);
  removeCompletedPlotItems(next);
  syncPregRate(next.protagonist.attributes);
  // 封面继续只读已有进度。手动读档和导入必须先成功写入，失败则保留原档和原界面。
  if(writeCurrent)localStorage.setItem(SV.cur,JSON.stringify({savedAt:Date.now(),state:next,history:p.history,xunStart:checkpoint}));
  cancelInFlight();
  actionAutosaveWarned=false;
  state=next;
  history=p.history;
  if(typeof Fitting!=='undefined')Fitting.refreshAvatars();
  safePoint=checkpoint||cloneGameData({state,history});
}
function saveToSlot(i,auto){
  if(!state)return false;
  const log=(history.length&&history[history.length-1].log)||state.lastNode||'';
  try{localStorage.setItem(auto?SV.auto:SV.manual(i),JSON.stringify({savedAt:Date.now(),turn:state.turn,log,state,history,xunStart:auto?undefined:currentXunCheckpoint()}));return true}
  catch(e){return false}
}
function copyCurrentToSlot(key){ // 未进入对局时（state 为空），把本机当前进度复制进手动档
  try{
    const p=loadCurrent();
    if(!p||!p.state)return false;
    const log=(p.history&&p.history.length&&p.history[p.history.length-1].log)||p.state.lastNode||'';
    localStorage.setItem(key,JSON.stringify({savedAt:Date.now(),turn:p.state.turn,log,...p}));
    return true;
  }catch(e){return false}
}
function loadFromSlot(key){
  try{restoreSave(readSave(JSON.parse(localStorage.getItem(key))));return true}catch(e){return false}
}
function npcRealName(n,used){ // 旧档「姓+位份」共用现称识别，保留复姓及未登记为妃嫔的人名。
  const raw=String(n?.name||'').trim();
  if(!raw||!isConsortNpc(raw,n))return raw;
  const title=recordedConsortTitle(raw);
  if(!title)return raw;
  const surname=raw.match(/^皇后(\p{Script=Han}{1,2})氏$/u)?.[1]||raw.slice(0,-title.length);
  const pool=(typeof WORLD_LIB!=='undefined'&&Array.isArray(WORLD_LIB.givenNames))?WORLD_LIB.givenNames:[];
  if(!surname||!pool.length)return raw;
  const start=hashStr('npc:'+raw)%pool.length;
  for(let k=0;k<pool.length;k++){
    const cand=surname+pool[(start+k)%pool.length];
    if(!used.has(cand)){used.add(cand);return cand}
  }
  return raw;
}
function ensureNpcRealNames(s){ // 幂等：已有本名不动，缺的按名讳哈希稳定补齐
  const npcs=(s&&s.npcs)||{};
  const used=new Set();
  for(const id in npcs){const n=npcs[id];if(!n)continue;if(n.name)used.add(n.name);if(n.realName)used.add(n.realName)}
  const emperorName=s.world&&s.world.emperor&&s.world.emperor.name;
  for(const id in npcs){
    const n=npcs[id];if(!n||typeof n!=='object'||n.realName)continue;
    if(emperorName&&(n.name==='皇帝'||id==='皇帝')){n.realName=emperorName;continue}
    n.realName=npcRealName(n,used)||n.name||id;
  }
}
function sameSaveRun(a,b){ // 有局号用局号。无局号的旧档沿用主角、帝名与朝代。
  const ap=a&&a.protagonist||{},bp=b&&b.protagonist||{},aw=a&&a.world||{},bw=b&&b.world||{};
  if(!a||!b||ap.name!==bp.name)return false;
  if(a.noticeRunId||b.noticeRunId)return !!a.noticeRunId&&a.noticeRunId===b.noticeRunId;
  const ae=aw.emperor&&aw.emperor.name,be=bw.emperor&&bw.emperor.name;
  return (!ae||!be||ae===be)&&(!aw.dynasty||!bw.dynasty||aw.dynasty===bw.dynasty);
}
function sameNpcArchive(a,b){return !!a?.protagonist?.name&&sameSaveRun(a,b)}
function recoveredNpcShell(name,rank,known){
  return {known:known!==false,metAt:'旧档恢复',name,realName:'',rank:rank||'',faction:'',age:null,
    profile:{traits:[],biography:[],impressions:{},recent:[],depth:'听说'},hidden:{}};
}
function repairNpcRegistry(s){ // 旧档被模型的 npcs:[] 冲掉时：先回捞同局快照，再按世界账本补最小档案
  let best=null,bestN=0,bestTurn=-1;
  for(const key of [SV.auto,SV.manual(1),SV.manual(2),SV.manual(3)]){
    try{
      const raw=JSON.parse(localStorage.getItem(key)||'null'),cs=raw&&raw.state,cn=cs&&cs.npcs;
      if(!sameNpcArchive(s,cs)||!cn||typeof cn!=='object'||Array.isArray(cn))continue;
      const turn=Number.isInteger(cs.turn)?cs.turn:0,n=Object.keys(cn).length;
      if(turn>(s.turn||0)||!n)continue; // 后续旬的生死、身份和见闻不能倒灌进旧进度
      if(turn>bestTurn||turn===bestTurn&&n>bestN){best=cn;bestN=n;bestTurn=turn}
    }catch(e){console.warn('[人物档案] 回捞快照失败',key,e)}
  }
  if(bestN){s.npcs=JSON.parse(JSON.stringify(best));return bestN}
  const npcs=s.npcs||(s.npcs={}),world=s.world||{},rels=(s.relationships&&typeof s.relationships==='object'&&!Array.isArray(s.relationships))?s.relationships:{};
  const add=(name,rank,known=true)=>{name=String(name||'').trim();if(name&&!npcs[name])npcs[name]=recoveredNpcShell(name,rank,known)};
  const rankOf=recordedConsortTitle;
  add('皇帝','皇帝');
  if(world.dowager)add('太后','太后');
  const heirs=Array.isArray(s.heirs)?s.heirs:[];
  for(const h of heirs)add(h&&h.name,(h&&h.gender)||'皇嗣',false);
  for(const m of ((s.protagonist&&s.protagonist.maids)||[]))add(m,'宫女');
  const servantRanks=['太监总管','侍卫总领','掌事姑姑','太医'];
  (Array.isArray(world.keyServants)?world.keyServants:[]).forEach((n,i)=>add(n,servantRanks[i]||'宫人',false));
  add(world.mainConsort,rankOf(world.mainConsort));
  for(const f of (Array.isArray(world.factionLeaders)?world.factionLeaders:[])){add(f&&f.leader,rankOf(f&&f.leader));if(f&&f.leader&&npcs[f.leader])npcs[f.leader].faction=f.name||''}
  for(const f of (Array.isArray(s.factions)?s.factions:[])){
    if(factionLeaderKey(s,f)!=='player')add(f?.leader,rankOf(f?.leader));
    for(const m of (Array.isArray(f?.members)?f.members:[]))if(factionMemberKey(s,m)!=='player')add(m,rankOf(m));
  }
  for(const x of (Array.isArray(s.secrets)?s.secrets:[]))add(x&&x.who,rankOf(x&&x.who)); // 隐秘账保留了原人物名单，可多找回未入关系簿的姆嫔
  for(const name in ((s.npcGoalCards&&typeof s.npcGoalCards==='object')?s.npcGoalCards:{}))add(name,rankOf(name));
  for(const sc of (Array.isArray(s.schemes)?s.schemes:[]))add(sc&&sc.who,rankOf(sc&&sc.who));
  for(const name in rels){
    let rank='';
    if(/^(\u7687\u5e1d|\u7687\u4e0a|\u965b\u4e0b|\u5723\u4e0a)$/.test(name))rank='皇帝';
    else if(/\u592a\u540e/.test(name))rank='太后';
    else rank=rankOf(name);
    add(name,rank);
  }
  return Object.keys(npcs).length;
}
// 旧档只有数值的亲疏继续有效。不重演案卷，也不从印象、传闻、同派或同宫补造盟约。
function normalizePalaceBonds(s){
  const registered=id=>typeof id==='string'&&Object.hasOwn(s.npcs,id)&&isConsortNpc(id,s.npcs[id]);
  const validTurn=n=>Number.isSafeInteger(n)&&n>=0&&n<=(s.turn||0);
  const short=t=>typeof t==='string'&&t.length>0&&t.length<=160;
  for(const [id,n] of Object.entries(s.npcs)){
    const arc=n?.lifeArc;
    if(!arc?.ties)continue;
    arc.ties=Object.fromEntries(Object.entries(arc.ties).filter(([other,value])=>
      id!==other&&registered(other)&&['number','string'].includes(typeof value)&&Number.isFinite(Number(value)))
      .map(([other,value])=>[other,Math.max(-40,Math.min(40,Number(value)))]));
  }
  // 同一场对白的承诺与回绝都沿用原回执。补名时认领旧键，换人后不转移承诺或知情权。
  s.dialogueReceipts=(Array.isArray(s.dialogueReceipts)?s.dialogueReceipts:[]).filter(r=>{
    if(!r||typeof r!=='object')return false;
    if(r.kind!=='bond')return true;
    if(!registered(r.npc)||r.npc===r.target||!(r.target==='player'?r.action==='拉拢':registered(r.target))||
       !['拉拢','劝和','离间','试探','合谋'].includes(r.action)||!['promised','refused','withdrawn','done'].includes(r.stage)||
       (r.action==='试探'?!['done','refused'].includes(r.stage):r.stage==='done')||
       !validTurn(r.turn)||!Number.isSafeInteger(r.scene)||r.scene<1||!Number.isSafeInteger(r.basis)||r.basis<0||
       !Number.isSafeInteger(r.line)||r.line<=r.basis||r.action==='合谋'&&r.stage==='promised'&&!short(r.ref))return false;
    if(r.actorName===null)r.actorName=PalaceBonds.identity(s,r.npc);
    if(r.target!=='player'&&r.peerName===null)r.peerName=PalaceBonds.identity(s,r.target);
    return r.actorName===PalaceBonds.identity(s,r.npc)&&(r.target==='player'||r.peerName===PalaceBonds.identity(s,r.target));
  });
  const map=s.npcLife?.bonds;
  if(!map)return;
  const clean={};
  for(const [key,p] of Object.entries(map)){
    if(!Array.isArray(p?.ids)||p.ids.length!==2||!p.ids.every(registered))continue;
    const [a,b]=p.ids;
    if(a>=b||key!==PalaceBonds.key(a,b)||!Array.isArray(p.names)||p.names.length!==2)continue;
    const names=p.ids.map(id=>s.npcs[id].realName||null);
    if(names.some((name,i)=>p.names[i]!==name&&p.names[i]!==null)){
      // 同位号换了人，不能把前人的旧债转给她。
      delete s.npcs[a].lifeArc?.ties?.[b];
      delete s.npcs[b].lifeArc?.ties?.[a];
      continue;
    }
    function events(rows,seen){
      const used=new Set(),out=[];
      for(const e of Array.isArray(rows)?rows:[]){
        if(!short(e?.ref)||used.has(e.ref)||!validTurn(e.turn)||!p.ids.includes(e.by)||
          typeof e.kind!=='string'||!Object.hasOwn(PalaceBonds.changes,e.kind))continue;
        const open=e.open===true&&!PalaceBonds.secret.includes(e.kind);
        if(seen&&(!open||!PalaceBonds.sources.includes(e.source)))continue;
        const event={ref:e.ref,by:e.by,kind:e.kind,turn:e.turn};
        if(short(e.subject))event.subject=e.subject.slice(0,96);
        if(open)event.open=true;
        if(e.direct===true&&(e.ref==='journal/'+e.turn+'/'+e.by||e.ref==='life/'+e.turn)&&PalaceBonds.tellable.includes(e.kind))event.direct=true;
        if(['拉拢','劝和','离间'].includes(e.talk))event.talk=e.talk;
        if(seen)event.source=e.source;
        out.push(event);used.add(e.ref);
      }
      return out.sort((x,y)=>x.turn-y.turn).slice(seen?-4:-8);
    }
    const values=(v,min,max)=>[0,1].map(i=>Array.isArray(v)&&Number.isInteger(v[i])?
      Math.max(min,Math.min(max,v[i])):0);
    const history=events(p.events,false);
    const seen=events(p.seen,true).filter(e=>{
      // 公开记录可能比八条近事更早。原条目仍在时，双方、来源和发生时间必须对得上。
      const prior=history.find(x=>x.ref===e.ref);
      if(!prior)return history.length===8&&e.turn<=history[0].turn;
      return prior.turn===e.turn&&prior.kind===e.kind&&prior.by===e.by&&
        (prior.open||e.source==='亲述'&&prior.direct);
    });
    if(!history.length&&!seen.length)continue;
    const row=clean[key]={ids:[a,b],names,trust:values(p.trust,-24,24),owed:values(p.owed,0,3),
      ally:p.ally===true&&history.length>0,events:history,seen};
    if(validTurn(p.truce))row.truce=p.truce;
  }
  s.npcLife.bonds=clean;
}
// 续写只存已核收的句子。请求、原始回包和笔墨凭单都不进档，读档也不重算人物交情。
// 部分通知的署名是本人、家人或经办处。它们从来不是可拜访的 NPC。
function storedNpcNotice(s,row){
  if(typeof row?.who!=='string'||!row.who||row.kind!=null&&typeof row.kind!=='string'||typeof row.text!=='string'||
     !row.text||!Number.isSafeInteger(row.release)||row.release<0)return false;
  return Object.hasOwn(s.npcs,row.who)||row.who==='本宫'||row.kind?.startsWith('宫权/')||
    row.who==='兄长'&&row.kind==='家族/密信'||row.who==='司衣坊'&&row.kind?.startsWith('制衣/')||
    row.kind?.startsWith('约定/子女/')&&Array.isArray(s.heirs)&&s.heirs.some(h=>h?.name===row.who);
}
function normalizeNpcJournals(s,book){
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const turn=s.turn||0;
  if(book.counsels!=null){
    // 未读回音按序号指回原话。清理坏项时也要同步索引，绝不把别人的答复挪给她。
    const index=new Map(),safe=[];
    for(const [i,r] of (Array.isArray(book.counsels)?book.counsels:[]).entries()){
      if(!valid(r?.turn)||r.turn>turn||typeof r.who!=='string'||!Object.hasOwn(s.npcs,r.who)||
         ![0,1,2].includes(r.level)||typeof r.input!=='string'||r.input.length>180||!r.input||
         typeof r.report!=='string'||!r.report||r.report.length>480||typeof r.kind!=='string'||r.kind.length>10)continue;
      if(!r.applied&&(!Number.isFinite(r.favor)||!Number.isFinite(r.fear)||!COURT_COUNSEL_KINDS.includes(r.kind)))continue;
      if(r.rival&&!Object.hasOwn(s.npcs,r.rival))delete r.rival;
      if(r.edge!=null&&![1,2].includes(r.edge))delete r.edge;
      if(r.tie!=null&&(!Number.isFinite(r.tie)||Math.abs(r.tie)>8))delete r.tie;
      if(r.answer!=null&&(typeof r.answer!=='string'||r.answer.length>50))delete r.answer;
      if(r.later!=null&&(typeof r.later!=='string'||r.later.length>36||r.failed||r.applied||r.superseded))delete r.later;
      index.set(i,safe.length);
      safe.push(r);
    }
    book.counsels=safe;
    book.news=book.news.filter(row=>{
      // 御前提点、翻牌等同属递话，只有按序号产生的劝说回音才指向 counsels。
      if(!/^递话\/\d+$/.test(row.kind))return true;
      const target=index.get(row.counsel);
      if(target==null||safe[target].who!==row.who)return false;
      row.counsel=target;
      return true;
    });
  }
  const pages=[],seen=new Set();
  for(const page of Array.isArray(book.journals)?book.journals:[]){
    if(!valid(page?.turn)||page.turn>=turn||seen.has(page.turn)||!Array.isArray(page.rows))continue;
    seen.add(page.turn);
    const used=new Set(),rows=[];
    const person=id=>typeof id==='string'&&Object.hasOwn(s.npcs,id)&&!used.has(id);
    const sentence=t=>typeof t==='string'&&t.length<=120;
    for(const r of page.rows){
      if(!person(r?.who)||!sentence(r.why)||!sentence(r.text)||!r.text||
        r.partner&&(!person(r.partner)||r.who===r.partner||!sentence(r.motive)))continue;
      const clean={who:r.who,why:r.why,text:r.text};
      if(Object.hasOwn(r,'sceneScope'))clean.sceneScope=['当众','当面'].includes(r.sceneScope)?r.sceneScope:'私下';
      if(r.partner){clean.partner=r.partner;clean.motive=r.motive}
      if(Array.isArray(r.guests)){
        const ids=r.guests.filter(id=>typeof id==='string'&&Object.hasOwn(s.npcs,id)&&id!==r.who&&id!==r.partner);
        if(ids.length)clean.guests=[...new Set(ids)].slice(0,3);
      }
      if(['交好','结怨'].includes(r.tie)){
        if(!clean.partner&&r.tieWith&&clean.guests?.includes(r.tieWith)){
          clean.tieWith=r.tieWith;clean.tie=r.tie;
        }else if(!r.tieWith&&(clean.partner||clean.guests?.length===1))clean.tie=r.tie;
        if(clean.tie&&NPC_LIFE_CONTACTS.includes(r.bond)){
          clean.bond=r.bond;
          if(r.publicBond===true&&(!clean.sceneScope||clean.sceneScope==='当众'))clean.publicBond=true;
        }
      }
      rows.push(clean);
      used.add(r.who);
      if(r.partner)used.add(r.partner);
    }
    const date=typeof page.date==='string'?page.date.slice(0,28):'';
    const saved={turn:page.turn,date,rows,size:valid(page.size)?Math.max(page.size,used.size):used.size};
    if(page.names&&typeof page.names==='object'){
      const ids=new Set(rows.flatMap(r=>[r.who,r.partner,...(r.guests||[])].filter(Boolean)));
      const names=Object.entries(page.names).filter(([id,t])=>ids.has(id)&&typeof t==='string'&&t.length>1&&t.length<=32);
      if(names.length)saved.names=Object.fromEntries(names);
    }
    pages.push(saved);
  }
  if(book.journals!=null)book.journals=pages.sort((a,b)=>a.turn-b.turn);
  if(book.journalTurn!==turn)delete book.journalTurn;
  const pending=book.journalPending;
  if(pending&&book.journalTurn===turn&&pending.turn===turn-1&&valid(pending.size)&&!seen.has(pending.turn))
    book.journalPending={turn:pending.turn,size:pending.size};
  else delete book.journalPending;
  const q=book.journalStat;
  if(!q||!valid(q.turn)||q.turn>=turn||!valid(q.count)||!valid(q.size)||q.count>q.size)delete book.journalStat;
  else{
    const stat={turn:q.turn,count:q.count,size:q.size};
    if(valid(q.answers)&&q.answers>0&&q.answers<=q.size)stat.answers=q.answers;
    for(const k of ['input','output','cached','ink','seconds'])if(Number.isFinite(q[k])&&q[k]>=0)stat[k]=q[k];
    if(typeof q.missed==='string')stat.missed=q.missed.slice(0,24);
    if(q.reasons&&typeof q.reasons==='object')stat.reasons=Object.fromEntries(Object.entries(q.reasons)
      .filter(([k,v])=>k.length<18&&valid(v)&&v>0&&v<=stat.size-stat.count).slice(0,8));
    book.journalStat=stat;
  }
}
// 旧案保留原来的流程。读档只整理结构，不重新谋划、补证、发公报或执行待定的行动。
function normalizeCourtBook(s,book){
  if(book.currents!=null){
    const cases=Array.isArray(book.currents)?book.currents:[];
    book.currents=cases.filter(c=>{
      if(!c?.id||!Array.isArray(c.trail)||!c.trail.length||!c.trail.every(r=>r&&typeof r.fact==='string'))return false;
      if(!c.moves||typeof c.moves!=='object')c.moves={};
      for(const r of c.trail){
        if(!Array.isArray(r.about))r.about=[];
        if(r.tip&&(!r.tip.line||!Array.isArray(r.tip.about)))delete r.tip;
      }
      if(c.kind!=='free')return true;
      if(!c.actor||!c.victim||!c.item||!c.stake)return false;
      if(!Array.isArray(c.edge)||c.edge.length!==2||!c.edge.every(Number.isFinite))c.edge=[0,0];
      if(!Number.isInteger(c.limit))c.limit=c.started+5;
      const traces=Array.isArray(c.traces)?c.traces:[];
      c.traces=traces.filter(t=>courtTraceOrigin(c,t));
      // 缺了原来那一步的存档仍能翻旧卷，但不能拿残缺凭据定罪或再触发身故。
      if(c.closed==null&&!courtCaseReferences(c)){
        c.closed=s.turn;c.next=null;c.due=null;
      }
      if(c.reply&&(c.closed!=null||c.reply.turn!==c.due||c.reply.revision!==c.trail.length))delete c.reply;
      return true;
    });
  }
  // 早期稿把「经手」误写成共同委托。只订正排队待看的原句，不改已读记录或重掷结果。
  for(const entry of book.news||[]){
    if(!entry.current||entry.beat!==0||!entry.text?.includes('两宫请'))continue;
    const c=book.currents?.find(c=>c.id===entry.current&&c.kind==='free');
    const r=c?.trail[0];
    if(!r?.by||r.report||r.heard!=null||!c.witness||!r.impact||r.notice!==entry.text)continue;
    const a=npcLifeName(r.by,s),b=npcLifeName(r.against,s),w=npcLifeName(c.witness,s);
    const start=a+'与'+b+'争的是「'+c.stake+'」。两宫请'+w+'经手'+c.item+'。';
    if(!entry.text.startsWith(start))continue;
    const lead=courtPublicOpening(c,r.title,a,b,w);
    let end=entry.text.slice(start.length);
    if(r.title==='结盟'&&typeof r.success==='boolean'){
      const impact=courtBondResult(a,b,w,r.title,r.success);
      if(r.fact.endsWith(r.impact))r.fact=r.fact.slice(0,-r.impact.length)+impact;
      r.impact=end=impact;
    }
    updateCourtBulletin(s,entry,r,lead+end,'据实简述',lead.length);
  }
  const d=book.deliberation;
  if(d&&(d.turn!==s.turn||book.resolved===s.turn||!Array.isArray(d.cast)||!Array.isArray(d.pairs)||
    !d.pairs.every(p=>p?.a&&p.b&&p.a!==p.b&&Array.isArray(p.moves))||!Number.isInteger(d.roll)))delete book.deliberation;
}
// 曾经的命途考只供本地回看。未演完的旧考不应在下一旬自动判负，也不算一次真实敌对行动。
function archiveDestinyCases(s){
  const prior=Array.isArray(s.archivedDestinyCases)?s.archivedDestinyCases:[];
  const ids=new Set(prior.map(x=>x?.id).filter(Boolean));
  s.schemes=s.schemes.filter(sc=>{
    if(!sc?.mainLine||sc.supply)return true;
    if(sc.response){
      // 带实际应对案卷的合并旧档，按案卷原有的进度接手。
      delete sc.mainLine;
      return true;
    }
    if(sc.id)ids.add(sc.id);
    if(sc.done||sc.stage==='已了'||sc.receipt){sc.done=true;return true}
    if(!sc.id||!prior.some(old=>old?.id===sc.id))prior.push(sc);
    return false;
  });
  if(prior.length)s.archivedDestinyCases=prior;
  else delete s.archivedDestinyCases;
  for(const sc of s.schemes)if(sc?.supply||sc?.response)ids.delete(sc.id);
  for(const p of Array.isArray(s.plots)?s.plots:[]){
    if(!p||!retiredDestinyId(p.id)&&!ids.has(p.schemeId||p.id))continue;
    if(p.stage==='进行中')p.stage='已归档';
    if(p.stage==='已归档'||retiredDestinyId(p.id)){p.latest=null;p.dueText=''}
  }
}
function normalizeLayoutBook(s){
  const seen=new Set();
  const textRows=rows=>Array.isArray(rows)?rows.filter(t=>typeof t==='string'&&t.trim()):[];
  for(const result of layoutResultRows(s)){
    result.evidence=textRows(result.evidence);
    seen.add(result.id);
  }
  let active=false;
  // 合并过的旧备份中可能同时有同一案的待办副本和回执，优先保留回执。
  const closedIds=new Set(s.schemes.filter(sc=>sc?.response&&sc.receipt?.id===sc.id).map(sc=>sc.id));
  s.schemes=s.schemes.filter(sc=>{
    if(!sc||typeof sc!=='object')return false;
    if(!ordinaryScheme(sc)||!sc.response)return true;
    const r=sc.response;
    if(!Object.hasOwn(RESPONSE_CASES,r.kind)||!sc.id||seen.has(sc.id))return false;
    if(closedIds.has(sc.id)&&sc.receipt?.id!==sc.id)return false;
    seen.add(sc.id);
    sc.severity=layoutLevel(sc.severity);
    if(!Number.isInteger(sc.firedTurn))sc.firedTurn=s.turn;
    r.evidence=leverageEvidenceRows(r);
    r.aid=Array.isArray(r.aid)?responseAidRows(sc,s):[];
    r.checked=Array.isArray(r.checked)?[...new Set(r.checked.filter(i=>[0,1,2].includes(i)))]:[];
    if(sc.receipt){
      sc.done=true;sc.stage='已了';
      sc.receipt.evidence=textRows(sc.receipt.evidence);
      sc.receipt.aid=textRows(sc.receipt.aid);
    }
    else if(!sc.done){
      if(active)return false;
      // 旧档待办按原案由补目的，沿用当时锁定的人。已结回执永不按新表重算。
      if(!Object.hasOwn(RESPONSE_PURPOSES,r.purpose))r.purpose=RESPONSE_CASES[r.kind].purpose;
      sc.stage='发难';
      active=true;
    }
    return true;
  });
  const reveal=s.layoutReveal;
  if(reveal){
    const receipt=layoutReceipt(s,reveal.id);
    if(!receipt||receipt.turn!==s.turn||reveal.turn!==s.turn)delete s.layoutReveal;
    else reveal.advance=s.schemes.some(sc=>sc.receipt===receipt);
  }
}

// 旧 xunDawn 在上一版已经结过夜账，保留为只读通知，绝不合成同意或补掷孕育。
function normalizeChamberNight(s){
  const b=s.bedchamber;
  if(b.report?.turn!==s.turn)delete b.report;
  const done=b.log.findLast(r=>r&&r.turn===s.turn);
  if(done)b.last=done;
  const n=chamberCurrent(s);
  const cancel=()=>{
    delete b.active;
    // 残缺档不能凭传召重新抽人、补演动作或推进孕月。
    if(!done&&b.last?.turn===s.turn&&b.last.kind==='summoned'){
      b.last={turn:s.turn,time:b.last.time,kind:'none',who:'',note:'当夜传召中止'};
      b.report={...b.last,reason:'临时改变安排'};
    }
  };
  if(!n||!chamberAdults(s)||!activeEmperor(s)||!chamberPlaceValid(n,s)||
     typeof n.source!=='string'||!Object.hasOwn(CHAMBER_REASONS,n.source)||
     !Number.isSafeInteger(n.step)||n.step<0||!Array.isArray(n.lines)||!Array.isArray(n.events)||
     !['summons','together','rest','morning'].includes(n.phase))return cancel();
  if(done){
    // 同一旬已有正式夜账，恢复时以账为准，不再开放选择或计奖。
    if(!['me','company'].includes(done.kind)||done.who!==n.who)return cancel();
    n.outcome=done.kind==='me'?'shared':'separate';
    if(n.phase!=='morning')n.phase='rest';
  }else if(!chamberAvailable(n,s)||n.outcome||n.phase==='summons'&&n.step!==0||n.phase==='together'&&!n.step)return cancel();
  delete s.xunDawn;
  n.paused=n.phase==='together'&&n.paused===true;
  n.events=n.events.filter(v=>v&&Number.isSafeInteger(v.step)&&v.step>0&&v.step<=n.step&&
    (v.action==='none'||Object.hasOwn(CHAMBER_ACTS,v.action))&&
    (v.result==='mutual'?v.by==='both'&&v.action!=='none'&&(v.action!=='share'||done?.kind==='me'):
      ['decline','hesitate','withdraw'].includes(v.result)&&['player','emperor'].includes(v.by)));
  n.lines=n.lines.filter(l=>l&&['me','npc','sys','narr'].includes(l.who)&&typeof l.text==='string'&&
    (l.who!=='npc'||isEmperorInSave(s,l.name)&&Array.isArray(l.evidence)&&l.evidence.every(x=>
      ['act','say'].includes(x?.type)&&typeof x.text==='string'&&!x.unverified&&
      (!x.to||scenePlayerAliases(s).has(x.to))&&(!x.who||isEmperorInSave(s,x.who)))));
  n.ledger=Array.isArray(n.ledger)?n.ledger.filter(l=>typeof l==='string').slice(-12):[];
  if(n.phase==='together'&&!n.lines.some(l=>l.who==='npc'))return cancel();
  n.gifts=Array.isArray(n.gifts)?n.gifts.filter(x=>x&&typeof x.name==='string'):[];
  n.itemRefs=Array.isArray(n.itemRefs)?n.itemRefs.map(x=>Number.isInteger(x?.index)?x:{index:-1}):[];
  n.selections=Array.isArray(n.selections)?n.selections.filter(v=>Number.isInteger(v?.basis)&&isEmperorInSave(s,v.who)):[];
  n.stopped=Array.isArray(n.stopped)?n.stopped.filter(v=>v&&typeof v.kind==='string'):[];
  if(!Number.isInteger(n.paymentScene))delete n.paymentScene;
  if(!['player','emperor','both'].includes(n.distance))delete n.distance;
  n.actions=n.phase==='together'?chamberChoices(n,s):[];
  const last=n.lines.findLast(l=>l.who!=='sys');
  if(!chamberOffer(n,s)||last?.who!=='npc'||!last.evidence.some(e=>e.type==='say'&&e.text.trim()&&last.text.includes(e.text)))delete n.offer;
}
function normalizeState(s){
  s.protagonist=s.protagonist||{};
  restoreBalances(s);
  normalizeLayoutResults(s);
  normalizeTopGrant(s);
  normalizeCourtRankChoice(s);
  normalizeProtagonistRank(s);
  if(Object.hasOwn(s.protagonist||{},'familyBackstory')){
    const story=s.openingRoute?.id==='heqin'?'':normalizeFamilyBackstory(s.protagonist.familyBackstory);
    if(story)s.protagonist.familyBackstory=story;
    else delete s.protagonist.familyBackstory;
  }
  if(!hasOriginalArchive(s))delete s.chronicleLegacy;
  else if(!Array.isArray(s.chronicle))s.chronicleLegacy=true;
  migrateDowagerRecord(s);
  const npcRegistryOk=s.npcs&&typeof s.npcs==='object'&&!Array.isArray(s.npcs)&&Object.keys(s.npcs).length;
  s.npcs=npcRegistryOk?s.npcs:{};
  if(!npcRegistryOk)repairNpcRegistry(s);
  repairOccupiedQueenRank(s);
  ensureDecor(s); // 装潢：旧档/新档补默认房间
  s.items=(s.items&&typeof s.items==='object')?s.items:{};
  s.relationships=(s.relationships&&typeof s.relationships==='object'&&!Array.isArray(s.relationships))?s.relationships:{};
  if(!Number(s.lastConsortYear))s.lastConsortYear=Number((s.time&&s.time.year)||0); // 每年新人：旧档从当前年起算，不补发往年的秀女
  if(s.npcLife){
    const book=s.npcLife;
    if(typeof book!=='object'||Array.isArray(book))delete s.npcLife;
    else{
      // 先关联旧档尚未签收的纪事，再清退坏通知。原卷或收信人遗失不等于玩家读过。
      if(Array.isArray(book.news))for(const row of book.news){
        if(typeof row?.id!=='string'||!row.id||row.logged!=null)continue;
        const log=unreadChronicleRow(s,row);
        if(log&&typeof log==='object'){log.pendingBulletin=row.id;row.logged=true}
      }
      book.news=Array.isArray(book.news)?book.news.filter(row=>storedNpcNotice(s,row)):[];
      book.slots=Array.isArray(book.slots)?book.slots.filter(id=>s.npcs[id]):[];
      normalizeCourtBook(s,book);
      normalizeNpcJournals(s,book);
    }
  }
  ensureNpcMeets(s); // 会面账：旧档按既有好感折回次数，新档从零计
  if(typeof pruneInventedConsorts==='function')pruneInventedConsorts(s); // 名册外的妃嫔（模型临时编的赵贵妃之类）读档即清；无品级但确有帝宠的补品级保留
  s.system=(s.system&&typeof s.system==='object')?s.system:{shop:[]};
  if(!Array.isArray(s.system.shop))s.system.shop=[];
  if(!Array.isArray(s.secrets)){ // 旧档补隐秘账：在册人物各发一两条，只发一次
    s.secrets=[];s.secretSeq=0;
    for(const id in s.npcs){const n=s.npcs[id];if(n&&n.rank)secretAssignS(s,id,((n.profile||{}).traits)||[])}
  }
  s.secrets=s.secrets.filter(x=>x&&typeof x==='object'&&!Array.isArray(x));
  { // 旧档把妃嫔池秘密错发给帝的，换发帝专用池：只换未掌握的（玩家已见过的留在账上，不改口）
    const empKeys=[...new Set([...Object.keys(s.npcs||{}),...Object.keys(s.relationships||{})])]
      .filter(k=>isEmperorInSave(s,k));
    for(const k of empKeys){
      const foreign=(s.secrets||[]).filter(x=>x.who===k&&!x.learned&&!x.used&&playerOwnSecret(x,s)&&!x.source&&SECRET_POOL.some(p=>p.text.split('{w}').join(k)===x.text)&&!SECRET_POOL_EMPEROR.some(p=>p.text.split('{w}').join(k)===x.text));
      if(!foreign.length)continue;
      s.secrets=s.secrets.filter(x=>!foreign.includes(x));
      secretAssignS(s,k,(((s.npcs||{})[k]||{}).profile||{}).traits||[],true);
    }
  }
  s.time=s.time||{era:'元朔',year:1,month:3,xun:'上旬'};
  if(!s.plotLedgerV1){migratePlotLedger(s);s.plotLedgerV1=true} // 一次性迁移须先于 pending 归一：此时剧情类条目还是字符串，模式才匹配得上；归一后再迁永远命中不了
  if(!Array.isArray(s.schemes))s.schemes=[];
  archiveDestinyCases(s);
  normalizeLayoutBook(s);
  repairCourtIntel(s);
  migrateSpyLeverages(s);
  s.pending=normalizePending(s.pending,s.turn);
  pruneSettledResponseAidTasks(s);
  s.dialogueReceipts=recentDialogueReceipts(s.dialogueReceipts,s.turn);
  // 旧档可能在写入终态回执后仍留有待办。只有原单、双方与数量全同才清理，绝不从回话文字推断。
  s.dialogueTaskClosed=Array.isArray(s.dialogueTaskClosed)?s.dialogueTaskClosed.filter(row=>row&&typeof row==='object'&&Number.isSafeInteger(row.turn)&&row.turn<=s.turn):[];
  s.pending=s.pending.filter(row=>!dialogueProxyClosed(s,row)&&!dialogueOrderClosed(s,row));
  for(const key of DIALOGUE_PROPOSAL_FIELDS)delete s[key]; // 旧回包中的提议不能在读档时执行
  dedupePending(s);
  for(const key of ['lastFestSerial','lastFestPerfSerial']){
    if(typeof s[key]==='string'&&/^\d+$/.test(s[key])&&Number.isSafeInteger(Number(s[key])))s[key]=Number(s[key]);
  }
  if(s.time.fastMonth===true){
    const old=xunSerial(s.time);
    s.time.xun='下旬';
    const now=xunSerial(s.time);
    if(old!==now){
      // 老档按上旬标整月。改日期时保留同一次节宴、当旬次数和已领的增益。
      if(s.longBuff?.xun===old)s.longBuff.xun=now;
      for(const key of ['lastFestSerial','lastFestPerfSerial'])if(s[key]===old)s[key]=now;
      for(const row of [s.wardrobeFeastAttire,s.feastOffice?.job])if(row?.serial===old)row.serial=now;
      for(const item of s.pending)for(const role of ['lead','second']){
        if(item?.id==='feast-duty-'+old+'-'+role)item.id='feast-duty-'+now+'-'+role;
      }
    }
    if(s.fastPace==null)s.fastPace=true;
  }
  if(!Array.isArray(s.paceTrail))delete s.paceTrail;
  else s.paceTrail=s.paceTrail.filter(a=>a&&Number.isSafeInteger(a.turn)&&a.turn<=s.turn&&
    Number.isSafeInteger(a.serial)&&a.serial<=xunSerial(s.time)&&(a.step===1||a.step===2)).sort((a,b)=>a.turn-b.turn);
  if(s.time.xun==='中旬')s.time.xun='下旬'; // 旧三旬制存档归入两旬制
  if(!Object.hasOwn(s,'energy')){ // 无精力字段的早期版本才做一次旧旬号换算
    s.energy=ENERGY_MAX;
    s.turn=(typeof s.turn==='number'?s.turn:0)+1;
  }
  const energy=Number(s.energy);
  s.energy=!Number.isFinite(energy)?0:energy<0?energy:Math.min(ENERGY_MAX,Math.round(energy));
  if(s.collapseAt!==(s.turn||0)||s.energy>0){delete s.collapseAt;delete s.collapseKind;}
  if(typeof s.mealCount!=='number'||!(s.mealCount>=0))s.mealCount=0; // 本旬已传膳次数（每旬至多三次）
  libState(s); // 藏书阁账目：旧档首次编目上架，缺项补齐
  studioState(s); // 墨妙斋账目：旧档/新档补份例纸墨与作品记录
  s.repertoire=Array.isArray(s.repertoire)?s.repertoire:[]; // 歌舞医的成品：曲目／舞段／医案
  migratePieceItems(s); // 旧版功课成品若还在行囊，移入才艺面板
  for(const id in s.npcs){ // 人物档案补全：旧档或模型新建的人物缺字段时人物谱会直接报错
    const n=s.npcs[id];if(!n||typeof n!=='object')continue;
    if(n.lifeArc&&(typeof n.lifeArc!=='object'||Array.isArray(n.lifeArc)))delete n.lifeArc;
    if(n.rumors!=null)n.rumors=normalizeNpcRumors(n.rumors);
    if(n.spy&&typeof n.spy==='object'&&!Array.isArray(n.spy)){
      n.spy.active=n.spy.active===true;
      n.spy.risk=Math.max(1,Math.min(95,Number(n.spy.risk)||6));
      n.spy.since=Math.max(0,Number(n.spy.since)||0);
    }else delete n.spy;
    // 只迁移旧版默认值；有其他已记数值的档案原样保留。
    if(!s.royalFearDefaultV1&&isRoyalFearNpc(n,id)&&Number(n.fear)===legacyNpcFearDefault(n,id))n.fear=100;
    const staffFear=palaceStaffFearDefault(n);
    if(!s.staffFearDefaultV1&&staffFear!=null&&n.fear!=null&&n.fear!==''&&Number(n.fear)===legacyNpcFearDefault(n,id))n.fear=staffFear;
    n.fear=npcFearOf(n,id);
    ensureNpcSkills(n,id); // 补才艺：求师名单据此生成
    if(n.skillIntel!=null&&(typeof n.skillIntel!=='object'||Array.isArray(n.skillIntel)))n.skillIntel={}; // 已知才艺见闻
    const pr=n.profile=n.profile&&typeof n.profile==='object'?n.profile:{};
    pr.traits=normalizePersona(Array.isArray(pr.traits)?pr.traits:[]);
    const biography=Array.isArray(pr.biography)?pr.biography:[];
    pr.biography=[];
    for(const entry of biography)if(entry)addBiographyEntry(pr.biography,entry);
    pr.impressions=pr.impressions&&typeof pr.impressions==='object'?pr.impressions:{};
    for(const who in pr.impressions)if(typeof pr.impressions[who]==='string')pr.impressions[who]={note:pr.impressions[who]};
    pr.recent=Array.isArray(pr.recent)?pr.recent:[];
    pr.depth=pr.depth||'初识';
    const rk=String(n.rank||'');
    if(!/皇帝|太后|皇嗣|皇子|皇女|宫女|太监|管事|姑姑|嬷嬷|太医|院判|医官|侍卫|总领|首领/.test(rk)&&/皇后|妃|嫔|昭仪|昭容|昭媛|修仪|修容|修媛|充仪|充容|充媛|贵嫔|贵人|才人|美人|宝林|常在|答应|选侍|更衣|采女|官女子/.test(rk)){
      if(n.favor==null)n.favor=clamp01_100(8+rankScoreOf(rk)*2+(hashStr(n.name||id)%18)); // 旧档补帝宠
      if(n.emperorStory==null)n.emperorStory='';
      if(n.arc==null)n.arc='';
      if(n.child==null)n.child=false;
    }
  }
  s.royalFearDefaultV1=true;
  s.staffFearDefaultV1=true;
  ensureNpcRealNames(s); // 旧档人物补本名；已有本名不覆盖
  normalizePalaceBonds(s);
  for(const [id,n] of Object.entries(s.npcs))ensureConsortVitality(id,n);
  s.protagonist.attributes=s.protagonist.attributes||{};s.protagonist.skills=s.protagonist.skills||{};
  s.world=(s.world&&typeof s.world==='object')?s.world:{};
  if(s.world.emperor!=null&&typeof s.world.emperor!=='object')delete s.world.emperor; // 旧档脏数据兜底
  if(s.world.emperor&&s.world.emperor.persona!=null){ // 帝设（玩家亲撰）：统一截断一千字
    const ps=String(s.world.emperor.persona).slice(0,1000);
    if(ps)s.world.emperor.persona=ps;else delete s.world.emperor.persona;
  }
  if(s.world.emperor&&s.world.emperor.persona)s.world.emperor.traits=''; // 帝设在档：随机性情清空——旧档里的「温和持重」之类会与帝设唱对台戏
  if(typeof s.protagonist.maids==='string')s.protagonist.maids=s.protagonist.maids.split(/[、,，\s]+/).filter(Boolean);
  if(!Array.isArray(s.protagonist.maids))s.protagonist.maids=[];
  try{ensureServants(s)}catch(e){console.warn('[宫人] 归一失败',e)} // 旧档：配属宫女与掌事迁进宫人账；新档：补齐缺项
  if(s.protagonist.emperorPersona&&!s.world?.emperor?.persona&&s.world?.emperor)
    s.world.emperor.persona=String(s.protagonist.emperorPersona).slice(0,1000);
  delete s.protagonist.emperorPersona;
  delete s.protagonist.personality; // 主控性情已撤：选项口吻按当场言行，不再预置词条
  delete s.protagonist.look; // 主控外貌描述已撤：外貌只留属性数值
  s.protagonist.salary=`每月${monthlySalaryFor(s.protagonist.rank)}两，月初份例领取`; // 旧档月俸口径统一到位份俸额
  if(!s.rankProg||typeof s.rankProg!=='object')s.rankProg={merit:0,denied:0};
  // 旧档可能留有已取消的资历驳回，保留剧情另记的阻力。
  if(/^晋位之资未足：.*资历 \d+／\d+ 旬$/.test(s.rankProg.block||''))delete s.rankProg.block;
  const at=s.protagonist.attributes,sk=s.protagonist.skills;
  if(sk['医术·药理']&&!sk['医术']){sk['医术']=sk['医术·药理'];delete sk['医术·药理']} // 旧档才艺名归一
  if(at['才华']==null)at['才华']=50+Math.floor(Math.random()*21); // 识字读书人人有之：才华开局随机，与才艺修习无关
  if(at['体质']==null)at['体质']=50+Math.floor(Math.random()*21);
  if(s.protagonist.constitutionBase==null){ // 旧档补设体质根基（先天禀赋）：不高于70，高出的气血逐旬回落
    s.protagonist.constitutionBase=Math.max(50,Math.min(70,Math.round(Number(at['体质'])||50)));
  }
  if(at['忌惮']==null){ // 心机+野心合并为「忌惮」：宫中众人对主控的忌惮程度
    const a=Number(at['心机']),b=Number(at['野心']);
    at['忌惮']=clamp01_100((a>0&&b>0)?(a+b)/2:((a>0?a:(b>0?b:0))));
  }
  delete at['心机'];delete at['野心'];
  if(s.energy<0)settleCollapse(s);
  sanitizeAttrs(at); // 交际／手段撤除，威望并入忌惮，孕率＝体质一半
  ensureFactions(s); // 等主控忌惮归一后，再按成员数值重算派系实力
  // 行囊迁移：旧分类 items → 统一 inventory（名/件数/备注/可否典卖）
  if(!Array.isArray(s.inventory)){
    s.inventory=[];
    const cats=[['systemItems','系统'],['medical','医药'],['empressDowager','太后所赐'],['emperor','御赐'],['others','其他'],['misc','杂物'],['plants','花草']];
    for(const [k,label] of cats){
      const raw=(s.items||{})[k];if(!raw)continue;
      for(const x of (Array.isArray(raw)?raw:[raw])){
        const it=parseLegacyItem(x,label);
        if(it)s.inventory.push(it);
      }
    }
  }
  releaseFittingItems(s);
  s.inventory=s.inventory.filter(it=>it&&it.name!=='易容膏'&&it.name&&!retiredPawnSlip(it)&&(!isRemovedFabric(it)||typeof Wardrobe!=='undefined'));
  if(Array.isArray(s.market?.items))s.market.items=s.market.items.filter(it=>it&&it.name!=='易容膏'&&it.name!=='出宫腰牌'&&!isRemovedFabric(it));
  delete s.items; // 旧分类行囊已并入 inventory
  if(!s.pawnFix1){for(const it of s.inventory)if(typeof it.pawnable!=='boolean')it.pawnable=guessPawnable(it.name,it.note);s.pawnFix1=true}
  if(!s.itemFlagV1){for(const it of s.inventory)if(typeof it.usable!=='boolean')it.usable=guessUsable(it.name,it.note);s.itemFlagV1=true}
  s.inventory=s.inventory.filter(it=>!isStudioInventoryEcho(it,s)); // 只清带旧版复发标记的模型副本，不按名字删物
  for(const it of s.inventory){
    // 旧版当面与依约来礼用赠主姓名作来源，不能凭其他人的描述追加御赐身份。
    if(typeof it.src==='string'&&it.src.endsWith('赠')&&
       [it.src+' · 依约送来',it.src+' · 当面收下'].includes(it.note)&&
       isEmperorInSave(s,it.src.slice(0,-1)))it.royalGift=true;
    itemFlags(it);
  }
  for(const it of s.inventory)if(it.crafted&&it.matValue==null)revalueCraftItem(it); // 旧档手作按「料钱＋工钱」重估
  for(const it of s.inventory)if(it.cook&&it.matValue==null)revalueCookItem(it); // 旧档菜式同款重估：价钱与回补都按品质、精力、食材算
  ensureCraftState(s); // 手作：补 craft 状态；旧档首次接入补一份入门材料
  ensureKitchenState(s); // 小厨房与月份例账：旧档补空账，不追发往月
  migrateEmperor(s); // 恩宠账：旧档补知心/上次接触/共同经历（内部一次性守卫）
  if(s.emperor){
    s.emperor.memories=dedupeEmperorMemories(s.emperor.memories);
    s.emperor.rumors=normalizeNpcRumors(s.emperor.rumors);
  }
  for(const n of Object.values(s.npcs))migrateNpcActivity(n);
  repairCrabappleStory(s);
  migrateNpcActivity(s.emperor);
  migrateChamber(s); // 承宠账/孕事/皇嗣册：旧档补字段并从 world.heirs 文本尽量建档
  revivePregnancy(s);normalizeShopMedicine(s);refreshHeirAges(s);migrateHeirOrders(s);
  normalizeChamberNight(s);
  healHeirRites(s); // 只修有确切皇嗣档或误结案凭据的礼仪待办。
  if(!Array.isArray(s.plots))s.plots=[];
  recallCourtScenes(s);
  dedupePlots(s); // 同号记录只保留一个终态。
  repairPlotTimes(s);
  for(const f of s.factions||[])if(f?.stepPlotId&&!s.plots.some(p=>p.id===f.stepPlotId&&
    p.stage==='进行中'&&(!p.factionId||p.factionId===f.name)))factionClearStep(f); // 旧档失联的派系动向只清排期，不补判输赢。
  if(!s.plotItemLinksV1){linkLegacyPlotItems(s);s.plotItemLinksV1=true}
  removeCompletedPlotItems(s);
  // 既存志向（包括已改道的旧档）不补发开局奖励，不按当前目录重算章节或功绩。
  // 极早的入梦存档可能只写入了空壳。保留一切带奖励或章节的记录。
  if(s.tutorialOpening&&s.mainLine&&typeof s.mainLine==='object'&&!Object.keys(s.mainLine).length)delete s.mainLine;
  const ml=s.mainLine;
  if(ml?.id==='dan')ml.id='fan';
  if(ml&&typeof ml==='object'){
    ml.openingSettled=true;
    if(MAIN_LINE_IDS.includes(ml.id)){
      const sys=s.system??={};
      if(/^命途|^入梦/.test(sys.mainQuests||''))sys.mainQuests='入宫志向 · '+MAIN_LINES[ml.id].name;
      if(/^(?:白首同心|长乐岁安|翻手为云|入梦定途)/.test(sys.activeQuest||''))sys.activeQuest='';
    }
  }
  s.plotMeta=s.plotMeta&&typeof s.plotMeta==='object'?s.plotMeta:{lastEventTurn:-99,lastBigTurn:-99};
  if(!Array.isArray(s.plotMeta.seenMain))s.plotMeta.seenMain=activePlots(s).filter(p=>p.line==='主线').map(p=>p.id); // 首接：现有主线不补报；之后新发布的主线才弹窗
  if(!s.plotMeta.plotNoticeV1){ // 首接：现有支线也不补报，此后新立／了结的任务才弹任务卡提示
    s.plotMeta.plotNoticeV1=true;
    const vis=s.plots.filter(p=>p&&!retiredDestinyId(p.id)&&!p.schemeId);
    s.plotMeta.seenMain=vis.filter(p=>p.stage==='进行中').map(p=>p.id);
    s.plotMeta.ackedMain=vis.filter(p=>p.stage!=='进行中').map(p=>p.id);
  }
  s.schemeMeta=(s.schemeMeta&&typeof s.schemeMeta==='object')?s.schemeMeta:{lastSpawn:-99,tickTurn:-1};
  delete s.interludeMeta; // 清理旧档的插曲抽牌记录
  delete s.disguise; // 已撤下易容，只保留过去真实发生的纪事，不回扣旧效果
  restoreLegacyResidence(s);
  if(cityTripActive(s))s.location=PALACE_OUTSIDE;
  else{
    delete s.outsidePalace;
    if(s.location===PALACE_OUTSIDE)s.location=residenceOf(s,'player')||'';
  }
  if(!s.readMindV1)s.readMindV1=true; // 读心笺已入常备货架，由 refreshShop 统一上架
  refreshShop(s); // 商城货色按旬轮换：旧档读入即对齐到当前轮次与新版价目
  if(!s.meetCardV1)s.meetCardV1=true; // 邂逅笺已入轮换珍品池，不必再单独补一件
  for(const key of ['appearance','wardrobe','wardrobeFabrics'])delete s.protagonist[key];
  delete s.protagonist.avatar; // 主角头像只从本档已穿戴的立绘生成。
  initFamilyHouse(s);
  if(typeof OutsidePalace!=='undefined')OutsidePalace.normalize(s);
  initPalaceNotices(s);
  syncFamilySisterFaction(s);
  normalizeDisplays(s);
  syncPregnancyCare(s);
  backfillAvatars(s);
  initNpcTastes(s); // 旧档补稳定的底本，既有好感不能自动解锁喜好。
  syncSkillIntel(s); // 旧档里已经交好的人：按好感补上“知其才艺”
  checkCourtStanding(s);
  if(typeof Bargain!=='undefined')Bargain.normalize(s);
  if(typeof normalizeChance==='function')normalizeChance(s);
  if(typeof normalizeDecisions==='function')normalizeDecisions(s);
  if(typeof SocialVisits!=='undefined')SocialVisits.normalize(s);
  syncPalaceRoster(s);
  if(typeof Romance!=='undefined')Romance.normalize(s);
  if(typeof LifeEndings!=='undefined'){
    LifeEndings.sync(s);
    if(s.butterflyEnd)LifeEndings.sealCard(s);
  }
  return s;
}
function parseLegacyItem(x,src){ // 旧档条目解析：剥离「×N」与（备注），按词条推断可否典卖
  if(x==null)return null;
  if(typeof x==='object'){
    const o=Object.assign({count:1,note:'',pawnable:null,usable:null},x);
    o.src=o.src||src;return itemFlags(o);
  }
  let s=String(x),count=1,note='';
  const m=s.match(/×\s*(\d+)/);if(m){count=+m[1];s=s.replace(/×\s*\d+/,'')}
  const pi=s.indexOf('（');
  if(pi>=0){const pe=s.lastIndexOf('）');if(pe>pi){note=s.slice(pi+1,pe);s=s.slice(0,pi)}}
  s=s.replace(/[：:]\s*$/,'').trim();
  if(!s)return null;
  return itemFlags({name:s,count,note,pawnable:null,usable:null,src});
}
const USABLE_RE=/药|丸|散|膏|丹|汤|茶|香|露|酒|糖|羹|粥|饼|酥|糕|点心|蜜饯|果脯|藕粉|月饼|元宵|粽|汤圆|馄饨|饺|包子|馒头|汤面|面条|酪|果|符|珠|笺|玉容|益气|静心|驻颜|子嗣|免罪|藏锋|传声/;
function retiredPawnSlip(it){
  return !!it&&!it.plotId&&!it.pieceId&&!it.crafted&&!it.keepsake&&/^当票[：:]/.test(it.name)&&
    (it.src==='当铺'||it.pawned===true||Number(it.count)===0);
}
// 老物件可能只留「御赐 · …」、当铺票据或类别词条。只读这些旧格式，不在物品叙述里搜字。
function oldStockMark(it){
  const note=typeof it.note==='string'?it.note.trim():'',name=String(it.name||'');
  if(/^当票(?:$|[：:])/.test(name))return '当票';
  if(/^(?:御赐|皇帝赠|御前所赐)(?:$|[· ：:])/.test(note)||['皇帝赠','御前所赐'].includes(it.src)||
     (!it.src||it.src==='行囊')&&name.startsWith('御赐'))return '御赐';
  if(['黑市禁物','家中夹带入宫的违禁物','兄长私递的违禁物'].includes(note))return '禁物';
  return /^(?:禁物|剧毒|毒物|信物|查案物证|物证|证物|任务物品|剧情道具|密信|线索)(?:$|[· ：:])/.test(note)?
    note.split(/[· ：:]/,1)[0]:'';
}
const SPECIAL_STOCK_TAGS=new Set(['信物','禁物','违禁物','有毒','剧毒','毒物','当票','不可轻动','不可转赠']);
const CASE_STOCK_TAGS=new Set(['剧情道具','任务道具','任务物品','查案物证','物证','证物','密信','线索']);
// 原物编号只用来验持有人；有赠主的普通首饰仍可移交。御赐可以自用，不能再次交割或折银。
function stockRestriction(it,ownPlot=''){
  if(!it?.name)return '无物';
  if(it.plotId&&it.plotId!==ownPlot)return '案物';
  if(it.keepsake||it.heqinRelic||it.hiddenFormula||it.name===HEQIN_SECRET_ITEM||it.name==='易容膏')return '专物';
  if(it.rankGift||it.name==='出宫腰牌')return '御赐';
  const tags=[it.kind,it.category,it.src,oldStockMark(it),...(Array.isArray(it.traits)?it.traits:[])];
  // 确认是原料才查材料表，不把同名的菜肴、作品或摆件当成药材。
  if(craftIsMaterialItem(it)){
    if(Array.isArray(it.matTags))tags.push(...it.matTags);
    if(Object.hasOwn(CRAFT_MATERIALS,it.name))tags.push(...(CRAFT_MATERIALS[it.name].tags||[]));
  }
  if(tags.some(t=>CASE_STOCK_TAGS.has(t)))return '案物';
  if(it.royalGift||tags.includes('御赐'))return '御赐';
  return tags.some(t=>SPECIAL_STOCK_TAGS.has(t))?'专物':'';
}
function transferableStock(it){
  return !!it?.name&&!it.displayed&&!it.pawned&&!it.durable&&!it.equipped&&!SHOP_SYSTEM.has(it.name)&&
    Number.isSafeInteger(Number(it.count))&&Number(it.count)>0&&(!it.pieceId||it.count===1)&&
    !stockRestriction(it)&&!Object.values(RANK_GIFTS).some(g=>g.name===it.name);
}
function guessUsable(name,note){ // 只有能实际消耗/生效的东西才可"使用"；信物、文书、衣饰、摆件只能收藏或转赠
  return USABLE_RE.test(String(name||'')+String(note||''));
}
function guessPawnable(name,note){ // 御赐/御前之物、有情感羁绊或违禁之物不可典卖
  return !/御赐|御前|太后|先皇后|自书|自抄|密信|七夕诗|地藏经|药|谱|抄本|避毒|藏锋|旧函|手串|当票|私藏|风险|不当|帕|纸|笺|帖/.test(String(name||'')+String(note||''));
}
function applyShopCatalog(it){ // 商城词条落地：usable=false 写死者（读心笺）走人物谱消耗；长期之物标记 durable（不耗件数、不可典卖、入手即启用）
  if(!it)return it;
  const cat=SHOP_CATALOG[it.name];
  if(!cat)return it;
  if(cat.usable===false||cat.mode==='guard')it.usable=false;
  else if(cat.kind==='consumable'&&shopModeOf(it.name)!=='guard')it.usable=true; // 商城消耗品都能在行囊里点用；自动触发的护身物除外
  if(cat.kind!=='durable')return it;
  it.durable=true;it.usable=false;it.pawnable=false;
  if(typeof it.equipped!=='boolean')it.equipped=true;
  return it;
}
const ITEM_TABS=[['work','作品'],['gift','饰物'],['story','剧情'],['prop','道具'],['food','食品'],['embroidery','绣物'],['fabric','衣料'],['incense','香料'],['medicine','药材'],['flower','花料'],['ingredient','食材']]; // 作品、剧情、道具、食品与五类材料
const MAT_TABS=new Set(['embroidery','incense','medicine','flower','ingredient']);
const ITEM_FOOD_RE=/糕|饼|酥|糖|藕|粥|羹|点心|蜜饯|果脯|葡萄干|月饼|元宵|腊八|食盒|攒盒|茶|酒|酪|粽|汤圆|馄饨|饺|包子|馒头|面食|枣泥|莲蓉|豆沙/;
function isRemovedFabric(it){
  if(!it||it.crafted||it.plotId||it.cook)return false;
  if(it.matKind==='衣料'||it.bag==='fabric'||it.kind==='布料'||it.matTags?.includes('整匹'))return true;
  return craftInferMat(it.name,it.note)?.kind==='衣料'||/衣料份例/.test(it.note||'')||
    (it.unit==='匹'&&/布|绢|缎|绫|绸|帛|纱|罗|锦/.test(it.name||''));
}
function materialBagOf(it){ // 小块布与绣线归绣物
  const kind=normalizeMatKind(it&&it.matKind)||'杂';
  if(kind==='绣')return 'embroidery';
  if(kind==='香')return 'incense';
  if(kind==='药')return 'medicine';
  if(kind==='花')return 'flower';
  if(kind==='食')return 'ingredient';
  const meta=craftInferMat(it&&it.name,it&&it.note);
  if(meta)return materialBagOf({name:it.name,matKind:meta.kind,matTags:meta.tags});
  return 'embroidery'; // 认不出细类的杂料归绣物，也有归处
}
function isPointShopProp(it){
  return !!it&&!it.crafted&&!it.mat&&!it.cook&&!it.plotId&&!it.keepsake&&!it.pieceId&&!it.heqinRelic&&!it.hiddenFormula&&!it.rankGift&&
    (it.src==='商城购入'||Object.hasOwn(SHOP_CATALOG,it.name));
}
// 「饰物」里也有摆件、纸鸢等。梳妆只取首饰，御赐等不可送人的首饰仍能自用。
function isOrnament(it){
  const name=String(it?.name||'').trim();
  return /^(?:首饰|饰品|头饰|发饰|耳饰|佩饰)$/.test(String(it?.kind||it?.category||'').trim())||
    /(?:簪子?|钗|钏|镯子?|环佩|耳坠子?|耳珰|耳环|耳饰|步摇|珠花|绢花|绒花|宫花|头花|簪花|花钿|额钿|抹额|戒指|指环|扳指|璎珞|发梳|篦梳|发箍|发带|发冠|凤冠|花冠|项链|项圈|坠子|手链|手串|玉佩|佩玉|珠串|禁步)(?:一[匣对双副支枚])?$/.test(name);
}
function dressingAllowed(it,part,s=typeof state==='undefined'?null:state){
  if(it?.pieceId&&(!s?.inventory?.includes(it)||!Keepsakes.canMove(s,it)))return false;
  if(!it?.name||!Number.isSafeInteger(Number(it.count))||Number(it.count)<1||it.displayed||it.pawned||it.equipped||it.keepsake||
    it.plotId||it.hiddenFormula||it.heqinRelic||it.durable||it.mat||it.cook||CRAFT_MATERIALS[it.name]||isPointShopProp(it))return false;
  const gift=rankGiftOf(it);
  const target=typeof Dressing!=='undefined'?Dressing.partOf(it):null;
  const restricted=part==='hair'||part==='makeup';
  if(gift)return (!restricted||part==='hair')&&target==='hair'&&Dressing.heads.hair[gift.hair]===gift.style;
  const lock=stockRestriction(it);
  return !!target&&(!restricted||part===target)&&!isRemovedFabric(it)&&(!lock||lock==='御赐');
}
function fittingItemAllowed(it,s=typeof state==='undefined'?null:state){
  return !!s?.inventory?.includes(it)&&!!(rankGiftOf(it)||(typeof Fitting!=='undefined'&&Fitting.dressingEnabled))&&dressingAllowed(it,undefined,s);
}
function itemBagOf(it){ // 按词条与来源重算，旧档不依赖原有 bag
  let bag='story';
  if(!it)return bag;
  if(typeof Wardrobe!=='undefined'&&isRemovedFabric(it))bag='fabric';
  else if(isPointShopProp(it))bag='prop';
  else if(it.crafted)bag='work';
  else if(it.mat)bag=materialBagOf(it);
  else if(it.cook||/食物|吃食/.test(String(it.kind||it.category||'')))bag='food';
  else if(!isOrnament(it)&&!/茶具|茶盏|茶壶|茶盘|茶炉|酒器|酒盏|酒壶/.test(String(it.name||''))&&ITEM_FOOD_RE.test(String(it.name||'')))bag='food';
  it.bag=bag;
  return bag;
}
function itemKindOf(it){return itemBagOf(it)}
// 「礼物」是行囊展示分类，不改存档里的剧情归类、赠送资格或用途。
function itemDisplayCategory(it){
  const base=itemBagOf(it);
  if(rankGiftOf(it))return 'gift';
  // 御赐首饰同样列在「饰物」，只开放自用，转赠仍由 giftAllowed 判定。
  if(base==='story'&&dressingOrnaments().length&&dressingAllowed(it))return 'gift';
  const kind=String(it?.kind||it?.category||'').trim();
  const tagged=/^(?:礼物|首饰|饰品|摆件|玩意(?:儿)?|小玩意(?:儿)?)$/.test(kind);
  if((base!=='story'&&!(tagged&&base==='food'&&!it.cook))||!giftAllowed(it))return base;
  const name=String(it.name||'').trim();
  const curio=/^(?:木雕|竹雕)[^匣盒]*$|(?:九连环|走马灯|陀螺|拨浪鼓|泥偶|绒偶|泥哨|绣球|纸鸢|风筝|摆件)$/.test(name);
  return tagged||isOrnament(it)||curio?'gift':base;
}
function itemFlags(it){ // 补齐物品词条：可使用 / 可典当；认出别人送的净材料；自动归类
  if(!it)return it;
  if(it.keepsake){
    it.usable=false;it.pawnable=false;it.mat=false;it.bag='story';
    return it;
  }
  if(stockRestriction(it))it.pawnable=false;
  if(it.name==='出宫腰牌'||rankGiftOf(it)||it.plotId||it.heqinRelic){it.usable=false;it.pawnable=false}
  // 旧档的桂花簪、桃枝绢花可能按名字误猜成花料或布片。只修复符合旧推断的成品。
  const ornament=(isOrnament(it)||(typeof Dressing!=='undefined'&&Dressing.partOf(it)==='makeup'))&&!CRAFT_MATERIALS[it.name];
  if(ornament&&!it.description&&typeof Dressing!=='undefined'){
    const piece=Dressing.match(it);
    if(piece)it.description=piece.desc;
  }
  if(ornament&&it.mat&&it.matKind&&it.matKind===craftInferMat(it.name,it.note)?.kind){
    delete it.mat;delete it.matKind;delete it.matTags;delete it.matTier;
  }
  if(typeof Wardrobe!=='undefined'&&isRemovedFabric(it)){
    const tags=Wardrobe.tagsOf(it);
    it.bag='fabric';it.kind='布料';it.matKind='衣料';it.mat=false;it.usable=false;
    delete it.matTags;delete it.matTier;
    if(tags){it.fabricColor=tags.color;if(tags.fabric)it.fabricTexture=tags.fabric;}
    if(typeof it.pawnable!=='boolean')it.pawnable=guessPawnable(it.name,it.note);
    return it;
  }
  if(it.cook){ // 小厨房菜式：入食品栏，可吃可赠可典当；词条由下厨接口生成，不再按名字猜
    if(typeof it.usable!=='boolean')it.usable=true;
    if(typeof it.pawnable!=='boolean')it.pawnable=true;
  }else{
    if(!it.crafted&&!it.mat&&!isPointShopProp(it)&&!(it.src==='市集'&&['食物','玩意儿'].includes(it.kind))){ // 已验证的市货成品不再按名字误判原材料
      const cat=CRAFT_MATERIALS[it.name];
      if(cat){it.mat=true;it.matKind=cat.kind;it.matTier=cat.tier;it.matTags=(cat.tags||[]).slice()}
      else if(!ornament){
        const meta=craftInferMat(it.name,it.note);
        if(meta){it.mat=true;it.matKind=meta.kind;it.matTier=meta.tier;it.matTags=meta.tags}
      }
    }
    if(it.mat){ // 手作材料：只能当料，不能直接使用
      normalizeMaterialItem(it);
      it.usable=false;
      if(stockRestriction(it))it.pawnable=false;
      else if(typeof it.pawnable!=='boolean')it.pawnable=true;
    }else if(it.crafted){ // 手作成品：词条由手作接口生成，不再按名字猜
      if(typeof it.usable!=='boolean')it.usable=true;
      if(typeof it.pawnable!=='boolean')it.pawnable=!it.traits?.includes?.('僭越');
    }else{
      if(typeof it.usable!=='boolean')it.usable=guessUsable(it.name,it.note);
      if(typeof it.pawnable!=='boolean')it.pawnable=guessPawnable(it.name,it.note);
      if(isPointShopProp(it))applyShopCatalog(it);
    }
  }
  it.bag=itemBagOf(it);
  return it;
}
let acquiredThisTurn=[]; // 新得之物：入库即显示名称，不攒到下一旬
let _acqTimer=null,_acqNotice=null;
function clearAcquired(){
  if(_acqTimer!=null)clearTimeout(_acqTimer);
  _acqTimer=_acqNotice=null;
  acquiredThisTurn=[];
}
function flushAcquired(){ // 本地得到的画、手作、买的东西当场报，别等下一次模型结算才冒出来
  const items=acquiredThisTurn,notice=_acqNotice;
  clearAcquired();
  if(notice&&notice.owner!==state||!Array.isArray(items)||!items.length)return;
  const list=items.slice(0,3).map(x=>`「${x.name}」`).join('、');
  toast('获得'+list+(items.length>3?' 等':''),4200);
  toastHoldUntil=Date.now()+4300;
}
function plotItemEligible(it){
  return it&&it.bag==='story'&&!it.durable&&!it.usable&&!SHOP_CATALOG[it.name];
}
function linkLegacyPlotItems(s){
  const plots=s.plots||[];
  for(const it of s.inventory||[]){
    if(it.pieceId||it.plotId||!plotItemEligible(it)||it.pawnable||String(it.name).length<4)continue;
    if(/御赐|赏赐|所赐|太后|所赠|回礼|收藏|留念/.test([it.name,it.src,it.note].join(' ')))continue;
    const quotes=[`「${it.name}」`,`『${it.name}』`,`《${it.name}》`,`“${it.name}”`];
    const matches=plots.filter(p=>p&&p.id&&!retiredDestinyId(p.id)&&['进行中','已兑现'].includes(p.stage)
      &&[p.goal,p.win,p.next].some(text=>quotes.some(name=>String(text||'').includes(name))));
    if(matches.length===1)it.plotId=String(matches[0].id);
  }
}
function removeCompletedPlotItems(s){
  const done=new Set((s.plots||[]).filter(p=>p&&p.stage==='已兑现'&&!retiredDestinyId(p.id)).map(p=>String(p.id)));
  if(!done.size||!Array.isArray(s.inventory))return;
  const removed=new Set(s.inventory.filter(it=>plotItemEligible(it)&&it.plotId&&done.has(it.plotId)));
  if(!removed.size)return;
  s.inventory=s.inventory.filter(it=>!removed.has(it));
  if(s===state)acquiredThisTurn=acquiredThisTurn.filter(it=>!removed.has(it));
}
function isStudioInventoryEcho(it,s,fromModel=false){
  if(!it?.name||!s||!(Number(it.count??1)>0)||it.plotId||it.crafted||it.mat||it.cook||
      it.workType||it.inscription||it.description||it.effect||it.maker||it.materials?.length||
      it.traits?.length||it.displayed)return false;
  // 剧情里另获的同名实物保留。这里只认无独立来源的复发条目。
  if(it.src&&!['剧情','行囊','墨妙斋','其他','杂物'].includes(it.src))return false;
  const note=String(it.note||'').trim().replace(/[。！!]+$/,'');
  const old=note.match(/^墨妙斋新成(?:[，, ·：:（(]*(粗陋|寻常|精巧|珍品|绝品)[）)]?)?$/u);
  const rows=[...(Array.isArray(s.studio?.works)?s.studio.works:[]),s.studio?.lastItem,
    ...(s.inventory||[]).filter(x=>x?.crafted&&x.src==='墨妙斋'&&['字','画'].includes(x.workType))];
  const matches=rows.filter(x=>x?.name===it.name);
  if(!matches.length)return false;
  if(old)return !(old[1]||it.quality)||matches.some(x=>x.quality===(old[1]||it.quality));
  if(!fromModel)return false;
  // 新回包也拦下自称来自墨妙斋的无细节条目，以及换了措辞的「方才写成」回声。
  return (it.src==='墨妙斋'&&!note)||/^(?:主控|你)?(?:于|在)?墨妙斋(?:新作|所作|自制|书成|画成|写成|作成|新近完成)(?:[，, ·：:（(]*(?:粗陋|寻常|精巧|珍品|绝品)[）)]?)?$/u.test(note);
}
// 通用剧情只提交物名、件数和可见的物品说明。功效、订制、实物编号及专属物件由各自入口生成。
function storyStock(raw){
  if(!raw||typeof raw.name!=='string'||!raw.name.trim()||Array.isArray(raw))return null;
  const name=raw.name.trim(),count=raw.count??raw.quantity??raw.qty??1;
  if(raw.count===null||!Number.isSafeInteger(count)||!count||raw.quantity!==undefined&&raw.quantity!==count||
    raw.qty!==undefined&&raw.qty!==count||Object.hasOwn(SHOP_CATALOG,name)||raw.src==='商城购入'||raw.rankGift||raw.pieceId||
    raw.keepsake||raw.heqinRelic||raw.hiddenFormula||raw.crafted||raw.cook||raw.durable||raw.displayed||raw.equipped||
    ['__proto__','prototype','constructor'].includes(name))return null;
  if(Object.values(RANK_GIFTS).some(g=>g.name===name||raw.note==='晋位 · '+g.grade))return null;
  if(name===HEQIN_SECRET_ITEM)return null;
  const it={name,count};
  for(const k of ['note','src','kind','category','plotId']){
    if(raw[k]!=null&&typeof raw[k]!=='string')return null;
    if(raw[k]?.trim())it[k]=raw[k].trim();
  }
  // 现行领料只按本地料表给用途。无原案的旧补丁至多收紧标记，不凭布尔值自造功效或材料。
  for(const k of ['usable','pawnable'])if(raw[k]===false)it[k]=false;
  const meta=Object.hasOwn(CRAFT_MATERIALS,name)?CRAFT_MATERIALS[name]:kitchenMetaOf(name);
  if(!it.plotId&&raw.mat===true&&meta){
    it.mat=true;it.matKind=meta.kind;it.matTags=[...(meta.tags||[])];it.matTier=meta.tier;it.usable=false;
  }
  if(it.plotId){
    if(!activePlots(state).some(x=>x.id===it.plotId))return null;
    it.usable=it.pawnable=false;
  }
  if(it.src==='御赐')it.pawnable=false;
  return isStudioInventoryEcho(it,state,true)?null:it;
}
// 消耗必须命中唯一原件。同名但来源、备注或案号不同不能代扣，数量不足也不拆账。
function storyStockRef(s,it){
  const matches=s.inventory.filter(o=>o?.name===it.name&&(o.plotId||'')===(it.plotId||'')&&
    (!it.note||o.note===it.note)&&(!it.src||o.src===it.src));
  const item=matches.length===1&&matches[0];
  if(!item||item.displayed||item.equipped||item.pawned||item.pieceId||item.keepsake||
     item.rankGift||item.heqinRelic||item.hiddenFormula||item.durable||stockRestriction(item,it.plotId)||
     isPointShopProp(item)||!heldItemVisible(s,item)||item.count < -it.count)return null;
  return item;
}
function consumeStoryStock(it){
  const item=storyStockRef(state,it);
  return !!item&&consumeInventoryRef(item,-it.count);
}
function sameStock(a,b){
  if(a.name!==b.name||(a.note||'')!==(b.note||'')||a.plotId!==b.plotId||
    a.pawned||b.pawned||a.pieceId||b.pieceId||a.displayed||b.displayed||a.crafted||b.crafted||
    a.cook||b.cook||a.keepsake||b.keepsake||a.equipped||b.equipped||a.rankGift||b.rankGift||
    a.heqinRelic||b.heqinRelic||stockRestriction(a)!==stockRestriction(b))return false;
  // 早期赠物只在备注内保存来源。仅凭完整同一备注兼容，并且不能有相互冲突的实物字段。
  const legacy=!a.src&&b.src&&typeof a.note==='string'&&a.note.startsWith(b.src+' · ');
  if(!legacy&&a.src!==b.src)return false;
  return ['quality','kind','category','unit','description','traits','mat','matKind','matTier','effect','hiddenFormula',
    'pawnable','usable','durable','equipped','royalGift','fabricColor','fabricTexture','tasteTags','matTags'].every(k=>
      legacy&&a[k]==null||JSON.stringify(a[k])===JSON.stringify(b[k]));
}
function addToInventory(list,{blackMarket=false,palacePass=false,fromModel=false,announced=false,added=null,receipt=null}={}){ // 入库：按 名+备注+任务 合并件数，件数归零即除名
  if(!Array.isArray(list)||!state||!Array.isArray(state.inventory))return;
  if(_acqNotice&&_acqNotice.owner!==state)clearAcquired();
  const seen=new Set();
  for(const raw0 of list){
    const entry=typeof raw0==='string'?parseLegacyItem(raw0,'行囊'):raw0;
    const raw=fromModel?storyStock(entry):entry; // 兼容模型把物品写成字符串
    if(!raw||!raw.name||(typeof Wardrobe==='undefined'&&isRemovedFabric(raw)))continue;
    if(fromModel){
      const id=JSON.stringify([raw.name,raw.note,raw.src,raw.plotId,Math.sign(raw.count)]);
      if(seen.has(id))continue;
      seen.add(id);
    }
    if(raw.name==='易容膏'||(raw.name==='出宫腰牌'&&!palacePass))continue;
    if(!blackMarket&&(raw.hiddenFormula||HIDDEN_FORMULAS.some(f=>f.material===raw.name||f.products.some(p=>p.name===raw.name))))continue;
    if(raw.count<0){if(Number.isSafeInteger(raw.count))consumeStoryStock(raw);continue}
    if(raw.count!==undefined&&(!Number.isSafeInteger(raw.count)||raw.count<=0))continue;
    const jewelry=fromModel&&dressingOrnaments().length&&Dressing.match(raw)&&dressingAllowed({count:1,...raw});
    const it=itemFlags(jewelry?{...raw,...Dressing.stock(raw.name),count:1,note:[raw.src,raw.note].filter(Boolean).join(' · ')||'赠礼'}:
      Object.assign({count:1,note:''},raw));
    delete it.displayed;
    delete it.pieceId;
    if(it.plotId&&!plotItemEligible(it))continue;
    it.plotId=typeof it.plotId==='string'?it.plotId.trim():'';
    if(!it.plotId)delete it.plotId;
    const rankGift=rankGiftOf(it);
    if(rankGift&&(it.count!==1||holdsRankGift(state,rankGift)))continue;
    if(!fromModel&&receipt&&Keepsakes.eligible(it,receipt)){
      // 逐件展开独立编号，拒绝异常回包造成巨量分配。普通堆叠物无需展开。
      if(it.count>1024)continue;
      for(let i=0;i<it.count;i++){
        const piece={...it,count:1};Keepsakes.receive(state,piece,receipt);
        state.inventory.push(piece);if(added)added.push(piece);if(!announced)acquiredThisTurn.push(piece);
      }
      continue;
    }
    const candidates=it.name==='出宫腰牌'?[]:state.inventory.filter(o=>sameStock(o,it));
    const existing=candidates.length===1?candidates[0]:null;
    if(existing){
      const count=Number(existing.count);
      if(rankGiftOf(existing)||!Number.isSafeInteger(count)||count<0||!Number.isSafeInteger(count+it.count))continue;
      if(!existing.src&&it.src)Object.assign(existing,it);
      existing.count=count+it.count;
    }else state.inventory.push(it);
    const received=existing||it;
    if(added)added.push(received);
    if(!announced)acquiredThisTurn.push(received);
  }
  if(acquiredThisTurn.length){ // 同一批入库合并成一条提示（模型一次给几件时不刷屏）
    if(_acqTimer)clearTimeout(_acqTimer);
    const notice=_acqNotice={owner:state};
    _acqTimer=setTimeout(()=>{if(_acqNotice===notice)flushAcquired()},350);
  }
}
// 同步购入只扣一件对应的价款。先核余额，再核实这一件确实进了当前行囊。
function purchaseStock(item,amount,currency='silver',options={}){
  const p=state?.protagonist;
  if(!p||!['silver','points'].includes(currency)||!Number.isSafeInteger(amount)||amount<=0||item?.count!==1)return false;
  const before=Number(p[currency]);
  if(!Number.isFinite(before)||currency==='points'&&!Number.isSafeInteger(before)||
    currency==='silver'&&!silverAmountValid(before)||before<amount)return false;
  const added=[];
  addToInventory([item],{...options,added});
  if(added.length!==1||!state.inventory.includes(added[0]))return false;
  p[currency]=currency==='silver'?roundSilver(before-amount):before-amount;
  return true;
}
function pawnAllowed(it){return it?.pawnable===true&&transferableStock(it)}
function giftAllowed(it){return transferableStock(it)}
function consumeInventoryRef(ref,count=1){ // 按对象引用整笔扣取；不足不动
  if(!state||!Array.isArray(state.inventory)||!ref)return false;
  const idx=state.inventory.indexOf(ref);
  if(idx<0)return false;
  const it=state.inventory[idx];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(Number(it.count))||Number(it.count)<count)return false;
  it.count=Number(it.count)-count;
  if(it.count<=0)state.inventory.splice(idx,1);
  return true;
}
function pawnPrice(it){ // 典卖估价：手作与小厨房菜式按「料钱＋工钱」，其余按质地分档（本地即时结算，通报主持人）
  if(it&&(it.crafted||it.cook)){ // 成品：按生成时记下的估价；旧档未记则只算工钱
    const v=Number(it.craftValue);
    if(Number.isFinite(v)&&v>0)return Math.max(1,Math.round(v));
    return Math.max(2,(it.cook?COOK_LABOR:CRAFT_QUALITY_VALUE)[it.quality]||0);
  }
  // 旧档未记来源、类别时，质地可能在旧备注里。新物按实物名估价，赠者姓名和说明不抬价。
  const s=String(it.name||'')+(!it.src&&!it.kind&&!it.category&&!it.mat?String(it.note||''):'');
  if(/赤金|金错|东珠|红宝石|白玉|翡翠|玛瑙/.test(s))return 20;
  if(/云锦|锦缎|织金|缂丝|裘/.test(s))return 12;
  if(/镇纸|错金|刀|墨|砚|笔|香露|香膏|灯|羹|冬衣|簪|珠|扇|镜/.test(s))return 6;
  return 3;
}

// 单件跟随原物进出行囊、梳妆栏和代送待办。账本只在交割成功后写入，不从旧备注反推。
const Keepsakes=(()=>{
  function lookup(s,it){
    if(!it?.pieceId||!Array.isArray(s?.keepsakeBook?.records))return;
    const found=s.keepsakeBook.records.filter(r=>r?.id===it.pieceId);
    if(found.length===1&&found[0].item?.name===it.name)return found[0];
  }
  const date=s=>s.time?fmtTime(s.time):'第'+(s.turn||0)+'旬';
  function eligible(it,receipt){
    return !!receipt?.npc&&!it.pieceId&&!it.mat&&!it.cook&&!it.usable&&!it.plotId&&it.kind!=='妆品'&&it.kind!=='食物'&&it.bag!=='fabric'&&Number.isSafeInteger(it.count)&&it.count>0&&
      (it.kind==='首饰'||['衣物','佩饰','首饰'].includes(receipt.category));
  }
  function receive(s,it,receipt){
    if(!eligible(it,receipt)||it.count!==1)return;
    const book=s.keepsakeBook??={records:[]};
    // 旧档可能保留实物而缺少对应的原账。编号不得挪给新件，也不能改变旧件的归属。
    let n=book.records.length+1;
    while(book.records.some(r=>r?.id==='K'+n)||s.inventory?.some(x=>x?.pieceId==='K'+n)||inOtherBag(s,'K'+n,'player'))n++;
    const id='K'+n;
    it.pieceId=id;
    const {npc,reason,proof,witnesses=[]}=receipt;
    const origin={npc,name:npcLifeName(npc,s),turn:s.turn,date:date(s),reason,proof};
    book.records.push({id,item:{...it},origin,known:[...new Set([npc,...witnesses])],owner:'player',events:[]});
  }
  function inOtherBag(s,id,from){
    return Object.entries(s.npcs||{}).some(([who,n])=>who!==from&&Array.isArray(n?.inventory)&&
      n.inventory.some(x=>x?.pieceId===id));
  }
  function returnable(s,it){
    const id=it.pieceId,records=s.keepsakeBook?.records;
    if(s.inventory?.some(x=>x?.pieceId===id)||inOtherBag(s,id,'player'))return false;
    // 没有原账的早期存档只还实物，不补赠者。已有原账须唯一且仍归本人。
    return records==null||Array.isArray(records)&&(!records.some(r=>r?.id===id)||canMove(s,it));
  }
  function canMove(s,it,from='player'){
    if(!it?.pieceId)return true;
    const record=lookup(s,it);
    if(record?.owner!==from||!Array.isArray(record.events))return false;
    const held=(s.inventory||[]).filter(x=>x?.pieceId===it.pieceId);
    if(inOtherBag(s,it.pieceId,from))return false;
    return from==='player'?held.length<=1&&(!held.length||held[0].count===1):!held.length;
  }
  // 重回行囊沿用原件、原赠者和已知范围。没有原账或出现两个持有人时，任何一方都不动。
  function takeBack(s,it,from,kind,proof){
    if(!it?.pieceId||it.count!==1||!canMove(s,it,from))return;
    const record=lookup(s,it),bag=s.npcs?.[from]?.inventory;
    const held=Array.isArray(bag)?bag.filter(x=>x.pieceId===it.pieceId):[];
    if(held.length>1||held.length&&(held[0].name!==it.name||held[0].count!==1))return;
    const original=itemFlags({...record.item,pieceId:record.id,count:1,displayed:false});
    if(!move(s,original,'player',kind,proof,from))return;
    if(held.length)bag.splice(bag.indexOf(held[0]),1);
    s.inventory.push(original);
    return original;
  }
  function move(s,it,to,kind,proof,from='player'){
    const r=lookup(s,it);
    if(!r)return !it?.pieceId;
    if(!to||from===to||!canMove(s,it,from))return false;
    r.events.push({from,to,kind,turn:s.turn,date:date(s),proof});
    if(s.dressLayers?.hairPiece===r.id)delete s.dressLayers.hairPiece;
    r.owner=to;
    if(typeof RomanceRisk!=='undefined'&&kind==='交付')RomanceRisk.keepsake(s,r,to,'custody');
    return true;
  }
  function line(s,it){
    const r=lookup(s,it);
    if(!r)return '';
    const o=r.origin;
    if(o.npc==='player')return o.date+'，你曾亲手赠出这件'+it.name+'。';
    return o.date+'，'+o.name+(it.src==='御赐'?'赐下了这件'+it.name:'将这件'+it.name+'赠给了你')+(o.reason?'（'+o.reason+'）':'')+'。';
  }
  // 内测自由梳妆只存引用，物品仍在行囊。回退点也须实际持有才能绑定。
  function bindHair(s,id){
    delete s.dressLayers.hairPiece;
    if(!id||!s.dressLayers.hair||s.dressLayers.hair==='original'||Dressing.exclusive.has(s.dressLayers.hair))return;
    const it=s.inventory?.find(x=>x.pieceId===id);
    if(it&&lookup(s,it)?.owner==='player'&&dressingAllowed(it,'hair',s))s.dressLayers.hairPiece=id;
  }
  function learn(s,it,who,proof){
    const r=lookup(s,it);
    if(!r||r.owner!=='player'||r.origin.npc!==proof.giver||!who||r.known.includes(who))return false;
    r.known.push(who);
    (r.reports??=[]).push({who,turn:s.turn,proof});
    if(typeof RomanceRisk!=='undefined')RomanceRisk.keepsake(s,r,who,'origin');
    return true;
  }
  function context(s,people){
    if(!s.keepsakeBook||typeof Dressing==='undefined')return;
    const worn=Object.keys(Dressing.heads).map(part=>Dressing.active(s,part)?.item);
    for(const it of s.inventory||[]){
      if(!it.pieceId||!(it.count>0))continue;
      const gift=rankGiftOf(it),layers=s.dressLayers;
      const selected=it.pieceId===layers?.hairPiece&&dressingAllowed(it,'hair',s)&&
        layers.hair!=='original'&&Object.hasOwn(Dressing.heads.hair,layers.hair);
      const exclusive=gift&&gift.hair===layers?.hair&&!Dressing.active(s,'hair');
      if(selected||exclusive||it.durable&&it.equipped===true)worn.push(it);
    }
    const visible=[];
    for(const it of new Set(worn)){
      const r=lookup(s,it);
      if(!r?.origin||!Array.isArray(r.known)||!canMove(s,it))continue;
      const known=[];
      for(const who of new Set(people.filter(Boolean))){
        const id=canonicalSceneWho(who)||who;
        // 私赠信物不把旁听者的旧见闻带入群戏，也不让换人后的同名人物继承来历。
        if(typeof RomanceRisk!=='undefined'&&Romance.isId(r.origin.npc)&&
          (people.some(p=>p&&(canonicalSceneWho(p)||p)!==id)||!RomanceRisk.knowsOrigin(s,r,id)))continue;
        if(r.known.includes(id)||isEmperorInSave(s,id)&&isEmperorInSave(s,r.origin.npc)){
          const {name,date,reason}=r.origin;
          known.push({人物:id,赠者:name,收下时:r.reports?.some(x=>x.who===id)?undefined:date,缘由:id===r.origin.npc?reason:undefined});
        }
      }
      visible.push({物件:it.name,知情:known});
    }
    if(visible.length)return {穿戴:visible,分寸:'只见此刻穿戴。知情名单只有明确列出的人知道来历。名单没有该人物时，他此前从未被证实知道此件来历；若被问起，应坦言不知或仅就外观回应，不能假装眼熟、暗示旧日见过或构造旧人旧事。不得推知行囊、交易、赠者。是否认出、提及及情绪与关系变化由人设、交情和语境决定，可略过，沿用本场结算。'};
  }
  function returns(s,people){
    return s.keepsakeBook?.records.filter(r=>people.includes(r.owner)&&r.events.at(-1)?.kind==='交付')
      .map(r=>({id:r.id,item:r.item.name,holder:r.owner}));
  }
  return {eligible,receive,canMove,returnable,move,takeBack,line,context,returns,lookup,bindHair,learn};
})();
