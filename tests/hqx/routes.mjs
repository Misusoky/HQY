// 走到落幕只能经公开命令。每一步都检查体力、库存和选择时机，导出前后分别冷读。
import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {driver} from './driver.mjs';
import {familyTest} from './family.mjs';
import {loveTest} from './romance.mjs';
import {splitCase} from './cases.mjs';
import {saveText} from './fixtures.mjs';
import {growthExtras,checkRoster,healthcare} from './lifespan.mjs';
const extra=growthExtras+',affinity,meetingPlace,meetingCost,practicePlan,skillNumber,hospitalCare,nightSummonAllowed,nightIntentStatus,heirMine,occupyingQueen,festivalOf,officeRestrictions,residenceOptions,LAYOUT_RULES,commandDate:xunSerial,pendingVisitor';
export function start(seed,profile={},fast=false){
  const g=driver(seed,profile,extra);
  g.play();
  if(fast)g.d('pace',true);
  return g;
}
export function atMenu(g){g.play(null,()=>true)}
function remain(g,id,n){
  assert(!g.s.butterflyEnd&&g.s.turn<n,'未达成 '+id+' '+g.s.turn+' '+JSON.stringify(g.api.LifeEndings.available(g.s)));
}
function aim(g,id){return g.api.LifeEndings.available(g.s).includes(id)}
function care(g,cut=8){
  const {s,api:t,go,d,play}=g;
  if(t.hospitalCare().gain>=Math.min(6,cut)&&s.protagonist.silver>=4&&!t.courtInExile(s)){
    go('hospital');d('health','examine');play();d('health','treat');go('home');
  }
}
function social(g,id,kind,after){
  const {s,api:t,d,go,play}=g;
  if(!t.meetingPlace(id)||s.energy<t.meetingCost(id)+10||s.recent['meet/'+id]===s.turn)return;
  go(t.meetingPlace(id));
  const story=t.candidates('visit',id).find(x=>x.chain&&(!kind||x.id.startsWith(kind)))?.id;
  if(story)d('visit',id,story);else d('visit',id);
  atMenu(g);
  if(after)after();
  play();go('home');
  return story;
}
function date(g,id){
  const {s,go,d,api:t,play}=g;
  const a=s.appointments.find(x=>x.actor===id&&x.status==='booked'&&x.due===s.turn);
  if(!a||!t.meetingPlace(id)||s.energy<10)return;
  go(a.place);d('keepDate',id);play();go('home');
}
function maybeBook(g,id){
  const {s,d}=g;
  if(s.energy>=5&&(s.recent['askDate/'+id]??-2)<=s.turn-2&&!s.appointments.some(b=>b.actor===id&&b.status==='booked')){
    d('interact','invite','home');atMenu(g);
  }
}
function visitor(g,id){
  const v=g.api.pendingVisitor();
  if(v&&v.id===id){g.go('home');g.d('caller','admit');g.play();return true}
}
export function friendRoute(seed=741,fast=false){
  const g=start(seed,{family:2,aim:'an'},fast);
  const {s,api:t,d,next,income}=g;
  const id=t.consorts().find(k=>s.npcs[k].part==='herbs'),n=s.npcs[id];
  while(!aim(g,'friends')){
    remain(g,'friends',75);income();care(g);
    if(!n.keptDate)date(g,id);
    if(!n.storyFinished||t.affinity(id)<50||n.trust<18||!n.allied||!n.keptDate){
      social(g,id,'court.herbs',()=>{
        if(!n.allied&&t.affinity(id)>=35&&n.trust>=8){d('interact','stance','join');atMenu(g)}
        if(!n.keptDate&&t.affinity(id)+n.trust>=30)maybeBook(g,id);
      });
    }
    if(!aim(g,'friends'))next();
  }
  assert(n.allied&&n.keptDate&&n.storyFinished==='court.herbs.5');
  assert(n.trust>=18&&t.affinity(id)>=50);
  return g;
}
export function artistRoute(seed=714,fast=false){
  const g=start(seed,{family:0,aim:'tong',skills:{琴:20,画:20}},fast);
  const {s,api:t,d,next,income}=g;
  while(!aim(g,'artist')){
    remain(g,'artist',70);income();care(g);
    for(const k of ['琴','画']){
      if(!t.practicePlan(s,k,'solo').error&&t.skillNumber(k)<60){
        d('train',k);d('settleMini',s.mini.id,0);
      }
    }
    if(!aim(g,'artist'))next();
  }
  assert(s.worksFinished>=4&&t.skillNumber('画')>=60&&t.skillNumber('琴')>=60);
  return g;
}
export function peaceful(id='quiet',seed=57,fast=true){
  const g=start(seed,{family:3,aim:'an',attributes:[60,60,70]},fast),{s,api:t,next,income}=g;
  while(id==='passed'?!s.butterflyEnd:!aim(g,id)){
    remain(g,id,1280);income();
    if(id==='passed'&&s.frail===2)g.prior=saveText(g);
    if(id!=='passed')healthcare(g);
    next();
  }
  if(id==='age')checkRoster(s,t);
  if(id==='passed')assert(s.frail>=3&&g.prior);
  return g;
}
export function royal(id='phoenix',seed=831,fast=true,verbose=false){
  const g=start(seed,{family:4,emperor:0,aim:'tong'},fast);
  const {s,api:t,go,play,next,d,rank,income}=g;
  const queen=t.occupyingQueen(s),n=s.npcs[queen],p=s.protagonist;
  const progress=g.progress=[];
  const log=(...args)=>{if(verbose)console.log(s.turn,...args)};
  while(!aim(g,id)){
    remain(g,id,250);income();care(g);
    const old=p.rank;
    const L=t.rankLadder(s);
    if(L.canPush&&id==='phoenix')rank();
    if(old!==p.rank){
      progress.push([s.turn,p.rank]);
      log('册',p.rank,s.world.residence);
      checkRoster(s,t);
    }
    if(aim(g,id))break;
    if(id==='phoenix'&&t.occupyingQueen(s)&&!n.retireAt){
      const chapter=t.candidates('visit',queen).some(d=>d.chain);
      if(!s.events['court.queen.5']||t.affinity(queen)<35||n.trust<15||chapter){
        const story=social(g,queen);
        if(story)log('章',story,t.affinity(queen),n.trust);
      }
    }
    date(g,'皇帝');
    const seen=visitor(g,'皇帝');
    if(!seen&&(t.mlFavor(s)<80||id==='together'&&t.mlIntimacy(s)<70)){
      social(g,'皇帝','',()=>{
        if(t.mlFavor(s)<52&&s.energy>=20)d('interact','perform','琴');
        else if(id==='together')maybeBook(g,'皇帝');
      });
    }
    go('home');
    if(s.energy>=25&&t.nightSummonAllowed(s)&&!t.nightIntentStatus().strive&&t.mlFavor(s)<68)d('intent','strive');
    if(!aim(g,id))next();
    if(s.turn%12===0)log(p.rank,s.time.xun,t.mlFavor(s),t.mlIntimacy(s),t.occupyingQueen(s));
    if(s.turn%24===0)checkRoster(s,t);
  }
  go('home');
  if(id==='phoenix'){
    assert(n.status==='离宫'&&!t.occupyingQueen(s)&&s.topGrant.office==='中宫'&&s.events['court.departure.3']);
    assert(n.retireAt<=s.turn&&!n.lifeArc.pregnancy&&progress.length>1);
  }else assert(t.mlIntimacy(s)>=70&&t.mlFavor(s)>=60);
  return g;
}
export function stewardRoute(){
  const {seed,archive,due,id}=splitCase();
  const g=driver(seed,{},extra),{api:t,s,d,play,next,go,income}=g;
  for(const move of archive)d(...move);
  go('palaceOffice');d('respond',id,'submitted');
  while(s.turn<due)next();
  assert(s.provedForgery&&s.honors.clear&&!t.auditAuthority());
  social(g,'皇帝','',()=>d('interact','office'));
  assert(t.auditAuthority()&&s.honors.seal);
  while(!aim(g,'steward')){
    remain(g,'steward',100);income();care(g);
    if((s.recent.manage??-3)+2<=s.turn&&s.energy>=15){
      go('palaceOffice');d('office','count');go('home');
    }
    if(!aim(g,'steward'))next();
  }
  assert(s.officeChecks>=6&&t.auditAuthority());
  return g;
}
function risk(g,plan){
  const {s,d,go,api:t}=g;
  if(s.energy<35)return;
  const places={book:'palaceOffice',copy:t.OFFENCES[plan.topic].place,witness:'liugong'};
  for(const part of ['book','copy']){
    if(!plan.proof.includes(part)){
      go(places[part]);d('prepare',plan.id,part);
      if(!plan.proof.includes(part))return;
    }
  }
  if(plan.turn===s.turn)return;
  go('palaceOffice');d('launch',plan.id,'send');
}
export function coldRoute(seed=421,verbose=false){
  const g=start(seed,{family:4,aim:'tong'}),{api:t,s,d,go,next,income}=g;
  let rejected=0;
  while(!aim(g,'cold')){
    remain(g,'cold',180);income();care(g);
    const last=s.plans[0];
    if(last?.status==='draft')risk(g,last);
    else if(last?.status!=='pending'){
      const intel=()=>s.intel.find(x=>!x.spent&&t.consorts().includes(x.target));
      if(!intel()){
        go('liugong');
        for(const id of t.consorts()){
          if(s.energy<45||intel())break;
          d('inquire',id);
        }
      }
      go('home');
      const clue=intel();
      if(clue&&s.energy>=5){
        if(!g.firstSource)g.firstSource=saveText(g);
        d('plan','report',clue.key);
        const plan=s.plans[0];
        assert(plan.status==='draft');
        assert.throws(()=>t.perform('launch',[plan.id,'send'],s.rev));
        risk(g,plan);
      }
    }
    if(s.strikes===2&&s.plans[0]?.status==='pending')g.lastMistake=saveText(g);
    const before=s.strikes;next();
    if(s.strikes>before){rejected++;if(verbose)console.log(s.turn,s.protagonist.rank,s.strikes)}
  }
  assert(rejected===3&&s.strikes===3&&t.courtInExile(s)&&!t.auditAuthority(s)&&s.world.residence==='冷宫');
  assert(!t.nightSummonAllowed(s));
  assert.throws(()=>t.perform('go',['map'],s.rev));
  assert.throws(()=>t.perform('intent',['strive'],s.rev));
  assert.throws(()=>t.perform('promote',['皇后'],s.rev));
  assert.equal(s.at,'home');assert.deepEqual(t.LifeEndings.available(s),['cold']);
  return g;
}
export const endings={
  phoenix:()=>royal('phoenix'),together:()=>royal('together'),friends:friendRoute,artist:artistRoute,quiet:()=>peaceful(),
  mother:()=>familyTest(true),steward:stewardRoute,cold:coldRoute,passed:()=>peaceful('passed'),age:()=>peaceful('age'),
  kindred:()=>loveTest(4,'kindred',true),farewell:()=>loveTest(0,'farewell',true),vow:()=>loveTest(3,'vow',true)
};
export function finishRoute(id,g,dir){
  const {api:t,d,go,s}=g;
  const auto=id==='passed';
  if(!auto){
    go('home');assert(!s.scene&&!s.mini&&aim(g,id));
    assert.throws(()=>t.perform('ending',['passed'],s.rev));
  }
  const name=t.LifeEndings.routes[id].label;
  const playable=auto?g.prior:saveText(g);
  assert(playable);
  const entry=t.Archive.rebuilt(playable).session;
  if(!auto){
    assert.deepEqual(t.LifeEndings.available(entry),t.LifeEndings.available(s));
    d('ending',id);
  }
  assert(s.butterflyEnd?.id===id&&s.butterflyEnd.name===name);
  const card=s.butterflyEnd.card;
  assert.equal(card.title,name);assert.equal(card.name,s.protagonist.name);
  assert(!/undefined|NaN|null|[{}]/.test(card.biography));
  const end=saveText(g);
  const back=t.Archive.rebuilt(end).session;
  assert.deepEqual(back.butterflyEnd,s.butterflyEnd);assert.deepEqual(back.honors,s.honors);
  const rev=s.rev;
  assert.throws(()=>t.perform('ending',[id],rev));assert.throws(()=>t.perform('rest',[],rev));
  assert.equal(s.rev,rev);
  if(dir){
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,id+'.json'),playable);writeFileSync(join(dir,id+'-end.json'),end);
    if(g.firstSource)writeFileSync(join(dir,'first-clue.json'),g.firstSource);
    if(g.lastMistake)writeFileSync(join(dir,'last-mistake.json'),g.lastMistake);
  }
  return {id,name,seed:s.seed,turn:s.turn,fast:!!s.fastPace,steps:s.rev,rank:card.rank,tenure:card.tenure,honors:Object.keys(s.honors).length,ready:t.LifeEndings.available(entry)};
}
export function routeTests(dir){
  assert.deepEqual(Object.keys(endings).sort(),Object.keys(start(1).api.LifeEndings.routes).sort());
  const results=[];
  for(const [id,make] of Object.entries(endings)){
    const row=finishRoute(id,make(),dir);
    results.push(row);console.log(row.name,row.seed,row.turn,row.rank,row.steps,row.tenure);
  }
  if(dir)writeFileSync(join(dir,'routes.json'),JSON.stringify(results,null,2)+'\n');
  return results;
}
if(direct(import.meta.url))routeTests(process.argv[2]);
