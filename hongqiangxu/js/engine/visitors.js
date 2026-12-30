'use strict';
// 门房只在动作结算时收帖。来访另记随机位置，省得开关待办或翻阅拜帖改变本旬的召见与案情。
const GUEST_RULES={dawn:.34,after:.60,imperialMid:.55,midBase:.14,midSpent:.008,midCap:.68,repeat:.08};
hooks.init.push(s=>{
  s.gates={turn:-1,random:(s.seed^0x5A7621B3)>>>0,received:{},draws:0};
});
function emperorVisitChance(favor){
  return within(.06+favor*.0035,.05,.45);
}
function entitledVisitor(s,id){
  return !!meetingPlace(id,s)&&(id==='皇帝'||inCourt(id,s)&&affinity(id,s)>-20&&
    !residenceIsQueen(s.npcs[id].rank))&&!courtDetained(s)&&!s.lastPage;
}
function openingVisitor(s){
  return s.caller&&!s.openingWoo?.done&&xunSerial(s.time)<=s.openingWoo?.until&&entitledVisitor(s,s.caller)?s.caller:'';
}
function pendingVisitor(s=state){
  const id=openingVisitor(s);
  if(id)return {id,title:'初来问候',first:true,reason:'有桩领份例的小事，想同你商量。'};
  const g=s.gates,p=g?.post;
  return p&&g.turn===s.turn&&!p.answer&&entitledVisitor(s,p.id)&&eligible(Stories.get(p.story),s,p.id)?p:null;
}
function proposedVisit(s,late){
  const g=s.gates,j=GUEST_RULES,next=()=>drawNumber(g);
  const free=id=>entitledVisitor(s,id)&&s.recent['meet/'+id]!==s.turn&&
    !s.appointments.some(r=>r.actor===id&&r.status==='booked');
  const pick=(id,reason)=>{
    const stories=candidates('door',id,s);
    const fresh=stories.filter(d=>!s.events[d.id]);
    const tale=weighted(fresh.length?fresh:stories,d=>d.weight,next);
    if(tale)return {id,reason,title:tale.title,story:tale.id};
  };
  const favor=mlFavor(s),gap=xunSerial(s.time)-s.emperor.lastContact;
  const win=favor>=60?2:favor>=40&&(rankScoreOf(s.protagonist.rank)>=rankScoreOf('妃')||mlIntimacy(s)>=35)?3:4;
  if(free('皇帝')&&favor>=(late?35:40)&&gap>=1&&
      (!late&&gap>=win||next()<emperorVisitChance(favor)*(late?j.imperialMid:1))){
    const royal=pick('皇帝','御前来人先问你是否方便。');
    if(royal)return royal;
  }
  if(next()>=(late?j.after:j.dawn))return;
  const rows=[];
  const targets=new Set(currentViews(s).filter(v=>!v.finish).flatMap(v=>[v.target,v.by]).filter(Boolean));
  for(const id of consorts(s)){
    if(!free(id)||s.turn-(g.received[id]??-4)<3)continue;
    const n=s.npcs[id],bond=affinity(id,s),stake=targets.has(id);
    const gap=courtStanding(n.rank)-courtStanding(s.protagonist.rank);
    if(gap>=5&&!stake)continue;
    let weight=stake?1.2:n.allied||bond>=40?1:bond>=15?.85:.55;
    weight*=(.4+Math.max(0,bond)/140)*(gap>=3?.35:gap<=0?1.3:1);
    if(sharedResidencePalace(s,id,'player'))weight*=1.35;
    if(!candidates('door',id,s).length)continue;
    rows.push({id,weight,reason:!n.met?'她想登门认一认路。':bond>=15?'她想和你坐坐，说些家常。':'她想当面问声好。'});
  }
  const guest=weighted(rows,r=>r.weight,next);
  if(guest)return pick(guest.id,guest.reason);
}
function callAtDoor(s,late=false){
  const g=s.gates;
  if(!late){
    if(g.turn===s.turn)return;
    g.turn=s.turn;g.draws=0;g.blocked=false;
    delete g.post;
    if(s.caller&&!openingVisitor(s))delete s.caller;
    if(openingVisitor(s)){g.blocked=true;return}
    // 查案的关键时日和必须亲自答复的事优先。
    g.blocked=!!(s.lastPage||courtDetained(s)||s.cases.some(c=>c.view&&(c.target==='player'||c.view.due<=s.turn+1))||
      candidates('dawn',s.maid,s).some(d=>d.urgent));
  }
  if(g.blocked||g.post||courtDetained(s)||s.lastPage)return;
  if(late){
    const r=GUEST_RULES;
    const chance=Math.min(r.midCap,r.midBase+(100-s.energy)*r.midSpent)+(g.draws++?r.repeat:0);
    if(drawNumber(g)>=chance)return;
  }
  const post=proposedVisit(s,late);
  if(!post)return;
  g.post={...post,late};
  const text=post.id==='皇帝'?'御前派人递话，帝想过来坐一会儿。':actorName(post.id)+'来递拜帖。';
  if(late)note(text+'在住处可回话。');else brief(text,post.id,'来客');
}
hooks.action.push((s,command,before)=>{
  const g=s.gates;
  if(g.turn!==s.turn||s.butterflyEnd)return;
  if(!g.post?.answer&&g.post&&s.scene?.actor===g.post.id&&s.scene.mode==='visit'){
    g.post.answer='met';note('来帖的人已经与你见了面。');
  }
  if(g.blocked||g.post)return;
  if(s.scene&&s.scene.mode!=='report'&&s.scene.step!=='menu'){g.blocked=true;return}
  if(s.energy>0&&s.energy<before&&!s.scene&&!s.mini&&command!=='rest')callAtDoor(s,true);
});
commands.caller=(action='admit')=>{
  const s=state,g=s.gates,post=pendingVisitor();
  atPlace('home');requireGame(post&&['admit','decline'].includes(action),'客人已经回去了。');
  const id=post.id;
  g.blocked=true;g.received[id]=s.turn;
  if(post.first){s.openingWoo.done=true;delete s.caller}
  else post.answer=action;
  if(action==='decline'){
    note(id==='皇帝'?'你托人回话，今日不便请帝过来。':'你请人回了帖子，改日再见。');
    return;
  }
  unlockNpc(id);
  const r=s.visits[id]??={count:0};r.count++;r.last=s.turn;
  if(id==='皇帝')noteImperialContact(s);
  present(Stories.get(post.first?'caller':post.story),'visit',id,{incoming:true});
  scentAtHome(id);commentAttire(s,id);
};
