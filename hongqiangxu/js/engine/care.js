'use strict';
// 继承 v522 的请脉、亲情、课业和叶谱规则。
function hospitalCaseVerified(c){
  return !!c&&['checking','closed'].includes(c.stage)&&typeof c.route==='string'&&
    Object.hasOwn(HOSPITAL_CASE.routes,c.route)&&hospitalTurn(c.due)!=null;
}
function restAdvice(s=state){
  if(!xunVitalityEnergyPenalty(s))return '';
  if(courtDetained(s))return '无法外出时，可在住处传膳。行囊里的益气丸、安神香也能调养气血。';
  return '气血不足会少些精力。太医院请脉不花精力，领药一次需'+toCN(HOSPITAL_TREATMENT.silver)+'两，可恢复至多'+toCN(HOSPITAL_TREATMENT.gain)+'点体质。传膳能补本旬精力。';
}
function hospitalCare(){
  const p=state.protagonist;
  const qi=Number(p.attributes['体质'])||0;
  const cap=vitalityCap(p);
  const gain=Math.max(0,Math.min(HOSPITAL_TREATMENT.gain,cap-qi));
  const advice=state.pregnancy?.confirmed?'忌骑射、习舞和远行，静养为宜。':
    Number(state.postpartumUntil)>(state.turn||0)?'产后静养，调养期满前不宜承宠。':
    qi<20?'气血太虚，本旬不宜骑射。':gain?'气血未复，可以领药调养。':'气血已足，无须进补。';
  return {qi,cap,gain,advice};
}
function hospitalCaseOptions(){
  const sk=state.protagonist.skills||{};
  const trained=Number(sk[skillKeyIn(sk,'医术')])>=20;
  const physician=hospitalPhysicians().find(id=>layoutRelation(state,id).value>=BOND_GATE.trustedPhysician);
  return {
    archive:{...HOSPITAL_CASE.routes.archive,wait:trained?0:1},
    witness:{...HOSPITAL_CASE.routes.witness,wait:physician?0:1,physician}
  };
}
const HEIR_FAMILY_ACTS={
  hold:{label:'抱哄',min:0,max:2,cost:8},
  play:{label:'陪玩',min:1,max:12,cost:10},
  talk:{label:'聊天',min:2,cost:10},
  garden:{label:'同游御花园',min:2,cost:15}
};
function heirMotherAddress(){return rankTitleOf(state.protagonist.rank)==='皇后'&&(!state.courtTable||state.topGrant?.office==='中宫')?'母后':'母妃'}
function heirFamilyOf(h,create=false){
  if(!h)return {};
  if(create){h.growth??={};h.growth.family??={};return h.growth.family}
  return h.growth?.family||{};
}
function heirFamilyAccess(h,kind){
  const a=HEIR_FAMILY_ACTS[kind];
  if(!Object.hasOwn(HEIR_FAMILY_ACTS,kind)||!heirCanLearn(h))return '眼下不能相见';
  const block=heirPersonalVisitBlock(h);if(block)return block;
  const age=heirAgeOf(h,state.turn);
  if(age<a.min||a.max!=null&&age>a.max)return '年龄未到';
  if(kind==='garden'&&(courtDetained()||h.health==='病重'||h.health==='卧床'))return '眼下不宜出门';
  return '';
}
function heirFamilyStatus(h,kind){
  const a=HEIR_FAMILY_ACTS[kind],why=heirFamilyAccess(h,kind);
  if(why)return why;
  if(heirFamilyOf(h).used?.[kind]===state.turn)return '本旬已完成';
  if(!(Number(state.energy)>=a.cost))return '精力不足';
  return '';
}
function heirFamilyActList(h){
  const age=heirAgeOf(h,state.turn);
  return Object.entries(HEIR_FAMILY_ACTS).filter(([,a])=>age>=a.min&&(a.max==null||age<=a.max));
}
function heirFamilyRequest(h){
  const r=heirFamilyOf(h).request;
  return r&&r.turn===state.turn&&!r.done&&!heirFamilyAccess(h,r.kind)?r:null;
}
function tickHeirFamily(){
  const now=state.turn;
  let queued=heirMine(state).some(h=>heirFamilyOf(h).request?.turn===now);
  for(const h of heirMine(state)){
    const f=heirFamilyOf(h);
    if(f.request&&f.request.turn<now&&!f.request.done){
      f.missed=f.request.kind;f.missedAt=f.request.turn;f.request.done='expired';
    }
    if(queued||heirAgeOf(h,now)<2||!heirCanLearn(h)||f.request?.turn===now)continue;
    const age=heirAgeOf(h,now),kind=age<=12?(hashStr(h.name+now+'kind')%2?'play':'garden'):'talk';
    if(heirFamilyAccess(h,kind))continue;
    const close=Math.max(0,Number(h.依赖)||0);
    const chance=close>=75?26:close>=40?18:12;
    if(hashStr(h.name+'亲子'+now)%100>=chance)continue;
    const next=heirFamilyOf(h,true);
    const line=kind==='play'?h.name+'遣人来问，今天能不能陪着玩一会儿？':kind==='garden'?h.name+'想跟你去御花园走走，特地托人来问。':h.name+'遣人来问你是否有空，想跟你说说心里话。';
    next.request={turn:now,kind,text:line.replaceAll('母妃',heirMotherAddress())};
    // 旬报私下通知，对应孩子详情中实际可办理的邀约。
    npcLifeIssue(h.name,'约定/子女/'+kind,next.request.text+'（庭院·皇嗣居所）');
    queued=true;
  }
}
function heirFamilyScene(h,kind){
  const age=heirAgeOf(h,state.turn),f=heirFamilyOf(h),tag=Array.isArray(h.traits)?h.traits.join(' '):String(h.traits||'');
  const high=(Number(h.依赖)||0)>=70,shy=/沉静|羞怯|胆小|内向/.test(tag),lively=/好动|活泼|顽皮|俏皮/.test(tag),stubborn=/倔强|好胜/.test(tag),bright=/早慧|爱读书|懂事/.test(tag);
  const seed=hashStr(h.name+'|'+kind+'|'+state.turn),pick=(...xs)=>xs[seed%xs.length];
  const prior=f.memories?.findLast(x=>x.kind===kind);
  const missed=f.missed;
  let text='',memory='',extra=0;
  if(kind==='hold'){
    text=age<1?pick('你将孩子抱到窗下，轻轻拍背。'+h.name+'原本哼唧了几声，听着你的声音渐渐睡着。',
      h.name+'伸手攥住你的指头。乳母把软毯递过来，你就这样抱了一会儿。'):
      pick(h.name+'哭得鼻尖发红，你蹲下来张开手。孩子犹豫片刻，扑进你怀里，把脸埋在你肩头。',
      '你坐到榻边，轻哼一支小曲。'+h.name+'伏在你膝前，不一会儿便不闹了。');
    memory='母妃抱哄';extra=high?1:0;
  }else if(kind==='play'){
    if(age<2){text=h.name+'把布球推到你脚边。你推还给孩子，'+(lively?'小脚一蹬，又追了过去。':'孩子抿着嘴笑，又小心地推了一回。');memory='一起滚布球'}
    else if(stubborn){text=h.name+'将积木搭成小楼，倒了两次也不肯让你替搭。「我自己来！」等最上一块放稳，'+(high?'孩子立刻转身给你看。':'孩子方才小声问你像不像宫里的楼。');memory='一起搭积木'}
    else if(bright){text='你陪'+h.name+'把纸叠成小船，孩子非要把船头折得一样齐。'+(age>=6?'「母妃，下回造一艘能浮在水上的吧。」':'「这只最像！」');memory='一起折纸船'}
    else if(shy){text=h.name+'把画纸往你面前推了推，等你拿起笔，才慢慢在旁边添了一只小雀。画成后，孩子将纸藏到枕下。';memory='一起画小雀'}
    else{text=pick('你与'+h.name+'在廊下踢毽子。孩子接不到索性笑着追，跑累了才坐回你身旁。',
      h.name+'把几枚木玩意儿摆成一队，指着最大的那枚：「你看，这个便是我！」你陪着孩子玩到日影斜了。');memory='一起在廊下玩耍'}
  }else if(kind==='garden'){
    const sibling=(state.heirs||[]).filter(x=>x?.name&&x!==h&&!heirExit(state,x)&&!['病重','卧床'].includes(x.health)&&heirAgeOf(x,state.turn)>=3&&Math.abs(heirAgeOf(x,state.turn)-age)<=4);
    const peer=seed%4===0&&sibling.length?sibling[seed%sibling.length]:null;
    const visitor=heirVisitor(h);
    if(visitor&&seed%4===1){text=h.name+'在御花园认出了'+dispName(visitor)+'，欢欢喜喜上前见礼。'+(age>=3&&h.growth?.visits?.some(v=>v.who===visitor&&v.drawings>0)?'还同她说起从前描过的叶子。':'孩子紧紧拉着你的手，不时朝她笑。');memory='在御花园遇见'+dispName(visitor)}
    else if(peer){text=h.name+'在御花园碰见'+peer.name+'，两人一同去看池边的锦鲤。'+(stubborn?h.name+'坚持自己数清了几尾，才把位置让给对方。': '孩子把手中的草叶分了一半，请对方一块儿看鱼。');memory='同'+peer.name+'在御花园看鱼'}
    else if(age>=13){text='你与'+h.name+'沿御花园长廊散步。'+(bright?'孩子谈起近来读书所得，又停下问你从前的见闻。':stubborn?'孩子说自己已长大，不想事事劳你照看，却仍问你能否常来走走。':'孩子说起近些日子的心事，等你听完，便陪着你在亭边坐了一会儿。');memory='在御花园谈心'}
    else if(lively){text=h.name+'在御花园追着风动的叶子跑，见你走慢了，又跑回来拉你的手。「母妃，快看那边！」';memory='在御花园追落叶'}
    else if(bright){text='你与'+h.name+'沿御花园小径辨认花木。孩子一连问了好些问题，临回去还拾了片叶子夹在书里。';memory='在御花园识花木'}
    else{text=pick('御花园池水微漾，'+h.name+'紧挨着你看鱼，低低数着游过的红尾巴。','你与'+h.name+'坐在御花园亭边，风吹过花枝，孩子将一片落花轻轻放在你手心。');memory='在御花园赏景'}
    extra=1;
  }
  if(missed===kind&&age>=2)text=h.name+'还记着上次没等到你，起初有些闷闷不乐；见你这回真的来了，才慢慢靠过来。\n'+text;
  else if(prior&&age>=3&&prior.memory===memory)text=h.name+'还记得上回'+prior.memory+'的事。\n'+text;
  const request=heirFamilyRequest(h);
  if(request?.kind===kind)extra++;
  text=text.replaceAll('母妃',heirMotherAddress());memory=memory.replaceAll('母妃',heirMotherAddress());
  return {text,memory,extra};
}
function heirFamilyRecord(h,kind,text,memory,gain=0){
  const f=heirFamilyOf(h,true);
  f.used??={};f.used[kind]=state.turn;
  if(typeof Achievements!=='undefined')Achievements.record(state,'family',{
    request:f.request?.turn===state.turn&&f.request.kind===kind&&!f.request.done,
    late:f.missed===kind,garden:kind==='garden'&&Number.isInteger(f.used.hold)&&f.used.hold<state.turn
  });
  f.lastTurn=state.turn;
  if(f.request?.turn===state.turn&&f.request.kind===kind)f.request.done=true;
  if(f.missed===kind){delete f.missed;delete f.missedAt}
  (f.memories??=[]).push({turn:state.turn,kind,memory:String(memory||HEIR_FAMILY_ACTS[kind].label).slice(0,80),text:String(text).slice(0,300)});
  f.memories=f.memories.slice(-8);
  h.growth.parentVisits=(h.growth.parentVisits||0)+1;
  heirRecord(h,HEIR_FAMILY_ACTS[kind].label+' · '+memory);
  chronicleAdd(h.name+" · "+memory,[h.name]);
}
function heirTeacherAge(t){
  return HEIR_ACTIONS.find(a=>a.k===t?.subject)?.min??Infinity;
}
function heirContacts(h){
  if(courtDetained())return [];
  const roster=new Set(palaceConsortIds(state));
  return consorts().filter(id=>{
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
  return !heirPersonalVisitBlock(h)&&!h.growth?.leaf&&heirAgeOf(h,state.turn)>=6&&h.teacher?.kind==='scholar'&&
    h.growth?.lessons>0&&heirVisitor(h)&&h.growth.visits?.some(v=>v.who===h.growth.visitor&&
      v.realName===h.growth.realName&&v.drawings>=2);
}
function decideHeirLeaf(h,allow){
  const g=h.growth,who=g.visitor,title=actorName(who);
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
  const plan={visitor:title+'陪绘叶脉',teacher:'老翰林教写树名',parent:'等你陪贴落叶',alone:'独自压叶'}[role];
  const summary=allow?'你准许'+title+'陪做叶谱。':'你没有准'+title+'陪做叶谱。孩子的打算是'+plan+'。';
  g.leaf={turn:state.turn,by:state.protagonist.name,allow,who,realName:g.realName,teacher:h.teacher.name,role,companion,plan,summary,reply};
  chronicleAdd(h.name+' · '+summary,[h.name]);
  return reply+'\n'+summary;
}
function heirLeafGain(l){return {alone:1,teacher:3,parent:2,visitor:2}[l.role]}
function heirLeafAvailable(h){
  const l=h.growth?.leaf;
  if(!l||l.done||state.turn<=l.turn||heirAgeOf(h,state.turn)<6)return false;
  if(l.role==='teacher')return h.teacher?.kind==='scholar';
  if(l.role==='visitor')return heirVisitor(h)===l.who&&h.growth.realName===l.realName;
  return l.role==='alone'||(l.role==='parent'&&state.protagonist.name===l.companion&&!heirPersonalVisitBlock(h));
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
function applyCraftRecovery(id,s=state){
  if(!craftRecoveryEligible(id,s))return 0;
  const n=s.npcs[id];
  ensureConsortVitality(id,n);
  const before=hiddenFormulaVitality(n,id),after=Math.min(consortVitalityCap(n,id),before+10);
  n.formulaVitality=after;
  return after-before;
}

hooks.init.push(s=>hospitalState(s));
hooks.turn.push(s=>{
  tickHeirFamily();
  const h=hospitalState(s);
  h.records=h.records.slice(0,32);
  if(h.case?.stage==='checking'&&h.case.due===s.turn)brief('药房错旬簿已有回话，可以去太医院交更正条。');
  if(h.review&&!h.review.done&&h.review.due===s.turn)brief('到了'+h.review.title+'的日子，太医院留了脉案。');
  for(const id of consorts()){
    const n=s.npcs[id];
    n.children=s.heirs.filter(x=>x.mother===id&&!heirExit(s,x)).map(x=>x.id);
    ensureConsortVitality(id,n);
    if(n.convalescing&&n.convalescing.until<=s.turn){
      n.health=n.convalescing.prior;
      n.formulaVitality=Math.min(n.formulaVitalityMax,n.formulaVitality+8);delete n.convalescing;
    }
    if(!n.convalescing&&s.turn>3&&!n.lifeArc.pregnancy&&dice()<.012){
      const amount=wlInt(6,12);
      n.formulaVitality=Math.max(1,n.formulaVitality-amount);
      n.convalescing={until:s.turn+3,prior:n.health||'康健'};
      n.health='养病';
      if(affinity(id)>=15||observed(id))brief(actorName(id)+'在养病，这几日歇下了差事。',id,'近况');
    }
  }
});
commands.health=(action,id)=>{
  const s=state;
  atPlace('hospital');
  const c=hospitalCare(),h=hospitalState(),doctor=hospitalPhysician(s,s.pregnancy?.doctor),name=physicianLabel(s,doctor);
  if(action==='examine'||action==='review'){
    const follow=action==='review';
    if(follow){requireGame(h.review&&!h.review.done&&s.turn>=h.review.due);h.review.done=true}
    else{requireGame(h.examined!==s.turn,'本旬已请过脉。');h.examined=s.turn}
    unlockNpc(doctor);
    const title=follow?h.review.title:'请脉',text='气血 '+c.qi+'／'+c.cap+'。'+c.advice;
    hospitalRecord(title,text,name);
    const start=!h.case&&!follow;
    if(start)h.case={stage:'clue'};
    setScene('event',title,doctor,c.advice+(start?'|*药房送来两份簿子。同一笔领药记录，一本写着上旬，一本写着本旬。|往后若按错的日子发药，容易重复。烦请您查查，错的是哪一本。':''));
  }else if(action==='treat'){
    requireGame(h.examined===s.turn&&h.treated!==s.turn&&c.gain,'须先请脉，气血未复才能领药。');
    spend(0,HOSPITAL_TREATMENT.silver);healthChange(c.gain);
    h.treated=s.turn;hospitalRecord('领药调养','气血回升至 '+(c.qi+c.gain)+'／'+c.cap+'。',name);note('太医院已发药。');
  }else if(action==='pulse'){
    here(id);once('pulse/'+id);spend(0,HOSPITAL_PULSE_FEE);
    const n=s.npcs[id];const text=actorName(id)+' · 气血 '+hiddenFormulaVitality(n,id)+'／'+consortVitalityCap(n,id)+'。';
    n.pulse={turn:s.turn,text};hospitalRecord('翻阅脉案',text,name);note(text);
  }else if(action==='closeCase'){
    requireGame(h.case?.stage==='checking'&&hospitalCaseVerified(h.case)&&s.turn>=h.case.due);
    h.case.stage='closed';s.protagonist.silver+=HOSPITAL_CASE.reward;
    const text=HOSPITAL_CASE.routes[h.case.route].proof+'院判已在抄本上更正，赏银六两。';
    chronicleAdd(text);note(text);
  }else{
    const route=hospitalCaseOptions()[action];requireGame(h.case?.stage==='clue'&&owns(HOSPITAL_CASE.routes,action));
    spend(route.cost);h.case={stage:'checking',route:action,due:s.turn+route.wait,physician:route.physician};
    note(route.wait?'明细要到下旬才能查清。':route.proof);
  }
};
commands.careGift=(id,uid)=>{
  atPlace('home','hospital');here(id);
  const n=state.npcs[id],it=goods(uid);
  requireGame(it?.crafted&&it.category==='药'&&it.craftFx==='recovery'&&giftAllowed(it)&&
    (n.pulse?.turn===state.turn||n.sightings?.some(x=>x.source==='近况'&&state.turn-x.turn<3)),'须先得知对方正在养病。');
  requireGame(craftRecoveryEligible(id),'对方已经康复。');
  once('aidItem/'+id);
  if(affinity(id)<15&&dice()>.5){
    note(actorName(id)+'只肯用太医院送来的药，原物已送回。');return;
  }
  const gain=applyCraftRecovery(id);
  requireGame(gain>0&&consumeInventoryRef(it));
  changeRelation(id,3,4);
  const text=actorName(id)+'收下并服用了'+it.name+'，气血恢复 '+gain+' 点。';
  n.pulse={turn:state.turn,text};
  note(text);npcMemoryAdd(id,text);
};
function myChild(child,s=state){
  const h=heirMine(s).find(x=>x.id===child);
  requireGame(h&&!heirPersonalVisitBlock(h,s),'这时不能单独探望孩子。');
  return h;
}
commands.upbring=(child,kind)=>{
  atPlace('nursery');
  const h=myChild(child);
  const act=HEIR_ACTIONS.find(x=>x.k===kind),{before,cost,why}=heirLessonStatus(h,act);
  requireGame(!why,why);
  spend(cost);
  const gain=paceDelta(heirGain(h,kind));
  h[act.cap]=within(before+gain+(kind==='bond'&&dice()<.5?1:0));
  heirLesson(h,kind);

};
commands.tutor=(child,kind)=>{
  atPlace('nursery');
  const h=myChild(child),t=HEIR_TEACHERS[kind];
  requireGame(owns(HEIR_TEACHERS,kind)&&h.teacher?.kind!==kind&&heirAgeOf(h,state.turn)>=heirTeacherAge(t));
  spend(0,t.silver);
  heirRecord(h,'你请了'+t.name+'教'+t.label+'。');
  h.growth.lessons=0;h.teacher={kind,name:t.name,subject:t.subject,label:t.label,since:state.turn};note(t.name+'已应下。');
};
commands.familyTime=(child,kind)=>{
  atPlace('nursery');
  spendFamilyTime(child,kind);
};
function spendFamilyTime(child,kind){
  const h=myChild(child);
  const a=HEIR_FAMILY_ACTS[kind],why=heirFamilyStatus(h,kind);
  requireGame(!why,why);spend(a.cost);
  if(kind==='talk'){
    const d=selectTale('child',h.name);
    if(d){present(d,'family',h.name,{child});return}
    const line=linesOf(childConversation(h),h.name);
    heirFamilyRecord(h,kind,line.map(x=>x.text).join(' '),'与你闲谈');
    h.依赖=within((h.依赖||0)+paceDelta(1));
    setScene('event',h.name,h.name,line);
  }else{
    if(kind==='garden')requireGame(!courtDetained());
    const scene=heirFamilyScene(h,kind),before=within(h.依赖||0),gain=Math.min(100-before,Math.max(1,paceDelta(1+scene.extra)));
    h.依赖=before+gain;heirFamilyRecord(h,kind,scene.text,scene.memory,gain);
    setScene('event',a.label,h.name,'*'+scene.text,{at:kind==='garden'?'garden':'nursery'});
  }
}
function recordFamilyChoice(q,text,lines){
  const h=myChild(q.child),amount=heirFamilyRequest(h)?.kind==='talk'?2:1;
  h.依赖=within((h.依赖||0)+paceDelta(amount));
  heirFamilyRecord(h,'talk',text+'。'+lines.map(x=>x.text).join(' '),text);
}
commands.childVisitor=(child,id)=>{
  atPlace('nursery');
  const h=myChild(child),s=state,g=h.growth??={};
  if(id!=='visit'){
    requireGame(id?heirContacts(h).includes(id)&&affinity(id)>=20&&g.visitor!==id:!!g.visitor);
    g.visitor=id;g.realName=id?s.npcs[id].realName||'':'';
    const t=id?'准许'+actorName(id)+'常来探望。':'你已收回探望的许可。';heirRecord(h,t);note(t);
    return;
  }
  const who=heirVisitor(h);
  requireGame(who&&g.lastVisit!==s.turn);
  g.lastVisit=s.turn;
  if(affinity(who)<0||!meetingPlace(who)){note(actorName(who)+'没能前来。');return}
  const visits=g.visits??=[];
  let v=visits.find(x=>x.who===who&&x.realName===g.realName);
  if(!v){v={who,realName:g.realName,count:0};visits.push(v)}
  v.count++;const age=heirAgeOf(h,s.turn);
  if(age>=3)v.drawings=(v.drawings||0)+1;
  const visit=heirVisitScene(h,v,age);
  heirRecord(h,actorName(who)+'来探望。'+visit.note);
  setScene('event','探望'+h.name,who,visit.lines.flatMap(x=>[
    ...(x.act?[{who:'',text:h.name+x.act+'。'}]:[]),...(x.text?[{who:x.who,text:x.text}]:[]) ]));
};
commands.leaves=(child,act)=>{
  atPlace('nursery');
  const h=myChild(child);
  if(act==='takeOver'){
    const leaf=h.growth?.leaf;
    requireGame(leaf&&!leaf.done&&leaf.turn<state.turn&&!heirLeafAvailable(h)&&leaf.role!=='parent');
    spend(10);leaf.role='parent';leaf.companion=state.protagonist.name;leaf.turn=state.turn;
    leaf.plan='等你陪贴落叶';leaf.reply='「那这两页我留给您。」';leaf.summary='原先约好的人没有来，你答应亲自陪孩子贴落叶。';
    heirRecord(h,leaf.summary);note(leaf.reply);return;
  }
  if(act==='finish'){
    requireGame(heirLeafAvailable(h));
    const leaf=h.growth.leaf;leaf.done=true;
    const add=heirLeafGain(leaf),before=h.学识;h.学识=within(before+add);
    const detail={visitor:actorName(leaf.who)+'陪'+h.name+'描完了最后一片叶子的细纹。',
      teacher:h.teacher?.name+'教'+h.name+'把树名写在叶子旁边。',parent:'你陪'+h.name+'贴好了最后两页。',
      alone:h.name+'自己把压好的叶子一片片贴在纸上。'}[leaf.role];
    leaf.finished=detail+'你把这本叶谱装订好了。';
    heirRecord(h,leaf.finished+(h.学识>before?'学识 +'+(h.学识-before)+'。':''));
    note(leaf.finished);return;
  }
  requireGame(heirLeafReady(h)&&['yes','no'].includes(act));
  note(decideHeirLeaf(h,act==='yes'));
};
