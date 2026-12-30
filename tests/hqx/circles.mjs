import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {driver} from './driver.mjs';
import {royal} from './routes.mjs';
import {saveText} from './fixtures.mjs';
const extra='Archive,CourtCircles,CIRCLE_RULE,syncPalaceRoster,affinity,meetingPlace,courtDetained,situation,factionHasNpc,exitCourt,demote,factionPowerOf,rankScoreOf,INTRODUCTION,Profiles,circleWords,word,courtStanding,addressIsHighRank';
const start=(seed=831,profile={family:4})=>driver(seed,profile,extra);
function reject(g,k,...args){
  const prev=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(k,args,g.s.rev));assert.equal(JSON.stringify(g.s),prev);
}
function meeting(g,id){
  const {go,api:t,d,play}=g;
  if(!t.meetingPlace(id)||t.courtDetained())return false;
  go(t.meetingPlace(id));d('visit',id);play(null,()=>true);return true;
}
function waiting(g){g.play(null,()=>true)}
function checked(g){
  const raw=saveText(g),s=g.api.Archive.rebuilt(raw).session;
  for(const key of ['factions','circles','mail','npcLife','npcs','protagonist','energy'])assert.deepEqual(s[key],g.s[key],key);
  return raw;
}
export function peerIntro(keep=false,action='accept'){
  const g=start(),{s,api:t,d,next,income,go,play}=g,C=t.CourtCircles;
  play();income();const id=t.consorts()[2];
  assert.equal(C.own(s),null);assert(!C.describe(s,id));
  const r={};
  for(let j=0;j<12&&!(s.circles.invitation);j++){
    assert(meeting(g,id));
    if(j===2){
      if(keep)r.ask=checked(g);
      d('interact','circle','ask');waiting(g);
      assert.equal(C.describe(s,id).leader,id);
      reject(g,'interact','circle','ask');
    }
    play();next();
  }
  const offer=s.circles.invitation;
  assert.equal(offer?.id,id);
  if(keep)r.invite=checked(g);
  reject(g,'circleReply','accept',offer.no-1);
  if(action==='expire'){
    for(let i=0;i<=t.CIRCLE_RULE.turns;i++)next();
    reject(g,'circleReply','accept',offer.no);assert(!C.own(s));
    assert(!s.circles.invitation);return {g,id,r};
  }
  d('circleReply',action==='decline'?'decline':'accept',offer.no);
  reject(g,'circleReply','accept',offer.no);
  if(action==='decline'){assert(!C.own(s));return {g,id,r}}
  const f=C.own(s);
  assert(f&&f.name===offer.from&&t.situation(id,'player').aligned&&!s.npcs[id].allied);
  assert(f.members.includes('player')&&C.names(s).includes(id));
  if(keep)r.joined=checked(g);
  const member=C.names(s).find(k=>k!==id);
  assert(member&&C.describe(s,member).circle===f.name);
  assert(meeting(g,'皇帝'));
  const favor=s.npcs[id].favor,fear=s.npcs[id].fear;
  d('interact','introduce',id);waiting(g);
  assert(s.circles.audience);
  assert.equal(s.npcs[id].favor,favor);assert.equal(s.npcs[id].fear,fear);
  reject(g,'interact','introduce',member);
  play();go('home');
  if(keep)r.booked=checked(g);
  if(action==='withdraw'){
    d('leaveCircle',f.name);
    assert(!C.own(s)&&!s.circles.audience&&!t.situation(id,'player').aligned);
    reject(g,'leaveCircle',f.name);
    assert.equal(s.npcs[id].favor,favor);assert.equal(s.npcs[id].fear,fear);
    return {g,id,r};
  }
  if(action==='exit'){t.exitCourt(id,'离宫');assert(!C.own(s)&&!s.circles.audience);return {g,id,r}}
  next();assert(!s.circles.audience);
  const text=s.circles.log[0].text;
  assert(text.startsWith('帝如约见了'+t.actorName(id)),text);
  assert(text.includes('宠爱 +4')&&text.includes('忌惮 +2'));
  assert.equal(s.npcs[id].ledger.filter(v=>v.kind==='引荐').length,1);
  if(keep)r.audience=checked(g);
  return {g,id,r};
}
export function createCircle(keep=false,interruption=true){
  const seed=interruption?834:831;
  const g=start(seed),{s,api:t,play,d,go,next,income}=g,C=t.CourtCircles;
  const king=royal('phoenix',seed);
  for(const step of king.history)d(...step);
  assert(!C.own(s)&&s.protagonist.attributes.忌惮>50);
  if(interruption)while(s.turn<59){income();next()}
  const id=interruption?'孙美人':t.consorts().find(id=>!C.group(s,id)&&t.affinity(id)>=0);
  const r={};let last;
  for(let i=0;i<30&&!s.circles.pending;i++){
    income();
    if(meeting(g,id)){
      last=t.affinity(id);
      if(interruption||last>=40&&s.npcs[id].trust>=8){
        d('interact','circle','ask');waiting(g);assert(C.describe(s,id));
        if(keep)r.speak=checked(g);
        assert.equal(C.issue(s,id,'found'),'');
        d('interact','circle','found');waiting(g);reject(g,'interact','circle','found');
      }
      play();
    }
    if(!s.circles.pending)next();
  }
  assert(s.circles.pending,'未达自立条件 '+id+' '+s.turn+' '+last);
  go('home');assert(!C.own(s)&&!s.npcs[id].faction);
  if(keep)r.pending=checked(g);
  let no=s.circles.pending.no;
  next();assert(!C.own(s)&&!s.circles.invitation);
  reject(g,'circleReply','accept',no);
  if(interruption){
    // 孙美人卷入的案子已有裁决，原答复无效。等她恢复见客、彼此有了交情，再当面提议。
    assert(!s.circles.pending&&!t.meetingPlace(id)&&s.npcs[id].lifeArc.penaltyUntil>s.turn);
    if(keep)r.interrupted=checked(g);
    for(let i=0;i<12&&!s.circles.pending;i++){
      income();
      if(meeting(g,id)){
        if(!C.issue(s,id,'found')&&t.affinity(id)>=40&&s.npcs[id].trust>=8)d('interact','circle','found');
        play();go('home');
      }
      if(!s.circles.pending)next();
    }
    assert(s.circles.pending.no>no);
    no=s.circles.pending.no;
    if(keep)r.again=checked(g);
    next();assert(!C.own(s)&&!s.circles.invitation);
  }
  next();
  assert.equal(s.circles.invitation?.no,no,JSON.stringify([s.circles.log.slice(0,2),t.affinity(id),s.npcs[id].trust,s.turn]));
  if(keep)r.reply=checked(g);
  d('circleReply','accept',no);
  const f=C.own(s);
  assert(f?.player&&t.factionHasNpc(s,f,id)&&s.npcs[id].faction===f.name);
  assert.equal(f.power,t.factionPowerOf(f,s));assert(!s.npcs[id].allied);
  if(keep)r.open=checked(g);
  return {g,id,r};
}
export function recruit(keep=false){
  const {g,r}=createCircle(false,false),{s,api:t,d,next,play,go}=g,C=t.CourtCircles,own=C.own(s);
  const id='谢选侍',previous=C.group(s,id),old=C.head(s,previous);
  assert(previous!==own);
  for(let i=0;i<12;i++){
    assert(meeting(g,id));
    if(i===4){
      d('interact','circle','ask');waiting(g);
      assert.equal(C.describe(s,id).leader,old);
    }
    play();next();
  }
  const offered=s.circles.invitation;
  assert.equal(offered.key,'seek');assert(!C.group(s,offered.id));
  if(keep)r.seek=checked(g);
  d('circleReply','accept',offered.no);
  assert.equal(own.members.filter(x=>x===offered.id).length,1);
  assert(meeting(g,id));
  if(keep)r.bring=checked(g);
  d('interact','circle','bring');play();go('home');
  assert(previous.members.includes(id)&&!own.members.includes(id));
  const serial=s.circles.pending.no;
  reject(g,'circleReply','accept',serial);next();
  assert(previous.members.includes(id)&&!own.members.includes(id));next();
  assert.equal(s.circles.invitation?.key,'bring');
  assert(previous.members.includes(id)&&!own.members.includes(id));
  if(keep)r.transfer=checked(g);
  d('circleReply','accept',serial);
  assert(!previous.members.includes(id)&&own.members.includes(id));
  assert.equal(s.npcs[id].faction,own.name);
  assert.equal(s.npcs[id].ledger.at(-1)?.kind,'辞差');
  assert(!s.npcs[id].allied);
  reject(g,'circleReply','accept',serial);
  if(keep)r.transferred=checked(g);
  // 内部边界测试。失去领头资格，成员不再占席，也不应拿到仍在等待的引荐。
  t.demote('答应');assert(!C.own(s)&&own.defunct&&!s.circles.name);
  assert(!own.members.some(x=>s.npcs[x].faction===own.name));
  return {g,id,r};
}
export function requestJoin(mode){
  const g=start(),{s,api:t,d,next,income,play}=g,C=t.CourtCircles;
  play();income();const id=t.consorts()[2];
  const limit=mode==='refuse'?3:7;
  for(let j=0;j<limit;j++){
    assert(meeting(g,id));
    if(j===0){
      d('interact','circle','ask');waiting(g);
      assert(!C.describe(s,id),'低交情打听不该抄到对方的名册');
      reject(g,'interact','circle','join');
    }
    if(j===2){
      d('interact','circle','ask');waiting(g);
      assert.equal(C.entry(s,id).key,'join');
    }
    if(j===limit-1)d('interact','circle','join');
    play();next();
  }
  const r=s.circles.pending;
  assert(!s.circles.invitation&&r?.key==='join');
  next();assert(!s.circles.pending);
  if(mode==='refuse'){
    assert(!s.circles.invitation&&!C.own(s));
    assert(s.mail.some(m=>m.from===id&&m.title==='婉辞了你的提议'));
  }else if(mode==='promote'){
    assert(s.circles.invitation);
    d('circleReply','accept',r.no);
    const f=C.own(s);
    assert(f.members.includes('player'));
    // 隔离的册封边界，避免把名册同步误验成关系变化。
    s.protagonist.rank='正二品 贵妃';t.syncPalaceRoster(s,'player');C.sync(s);
    assert(!f.members.includes('player')&&!C.own(s)&&!s.circles.name);
  }else{
    assert(s.circles.invitation);
    s.npcs[id].trust=-1;
    C.sync(s);reject(g,'circleReply','accept',r.no);
    assert(!s.circles.invitation&&!C.own(s));
  }
  return {g,id,r:{}};
}
if(direct(import.meta.url)){
  const dir=process.argv[2];
  if(dir)mkdirSync(dir,{recursive:true});
  for(const name of ['decline','expire','withdraw','exit','accept','found','recruit','refuse','promote','regret']){
    const {g,id,r}=name==='found'?createCircle(true):name==='recruit'?recruit(true):['refuse','promote','regret'].includes(name)?requestJoin(name):peerIntro(name==='accept',name);
    if(dir)for(const [key,v] of Object.entries(r))writeFileSync(join(dir,'circle-'+key+'.json'),v);
    console.log(name,g.s.turn,id,g.s.circles.name,g.s.circles.log[0]?.text);
  }
}
