import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {driver} from './driver.mjs';
const newIds=new Set(),checks={child:new Set(),feast:new Set(),city:new Set(),maid:new Set()},samples={};
const extra='Archive,meetingPlace,meetingCost,courtDetained,cityAccess,marketKey,TEAHOUSE_FEE,exploreCost,festivalOf,xunSerial,heirMine,heirAgeOf,heirFamilyStatus,heirPersonalVisitBlock,hospitalCare,nightSummonAllowed';
function record(g,cmd){
 const q=g.s.scene;
 if(cmd==='choose'&&q?.story?.startsWith('life2.')){
  newIds.add(q.story);const d=g.api.Stories.get(q.story);
  if(d.place==='child')checks.child.add(d.id);
  else if(d.place==='feast')checks.feast.add(d.id);
  else if(['eastMarket','westMarket','temple','teahouse','blackMarket','family'].includes(d.place))checks.city.add(d.id);
  else if(d.cast==='maid')checks.maid.add(d.id);
 }
 if(cmd==='page'&&q?.step==='pick'&&q.story?.startsWith('life2.')){
  const d=g.api.Stories.get(q.story);
  const key=d.place==='child'?'child':d.place==='feast'?'feast':d.cast==='maid'?'maid':'visit';
  if(!samples[key])samples[key]=g.api.Archive.encode(g.s,g.history);
 }
}
const make=(seed,profile={},options={})=>{let g;g=driver(seed,profile,extra,{...options,after:(s,cmd)=>record(g,cmd)});return g};
const choose=(q,a)=>{
 const choices=a.shownOptions();return choices.find(c=>{const e=a.Stories.get(q.story).choices[c.i][2]||{};return (e.silver||0)>=-a.s.protagonist.silver&&(e.energy||0)>=-a.s.energy&&(e.points||0)>=-a.s.protagonist.points})?.i
};
function rest(g){
 const {s,d,go,play}=g;
 go('home');d('rest');play(choose,(q)=>{if(q.mode==='summon'){d('nightDecision','declined');return true}});
 play(choose);
}
for(let k=0;k<(process.env.HQX_CHILD_ONLY?0:16);k++){
 const g=make(4620+k,{family:k%6,emperor:k%10}),{api:t,go,d,play,s}=g;
 play(choose);
 const places=['home','courtyard','kitchen','garden','library','hospital','palaceOffice','polo','qushui','studio','liugong'];
 const outer=['eastMarket','westMarket','temple','teahouse','family','blackMarket'];
 for(let n=0;n<160&&!s.butterflyEnd;n++){
  g.income();
  if(t.festivalOf(s.time)&&s.lastFestSerial!==t.xunSerial(s.time)&&!t.courtDetained()){d('feast');play(choose)}
  if(!t.courtDetained()){
   const local=places[(n+k)%places.length];
   if(t.candidates(local,s.maid).length&&s.energy>=t.exploreCost(local)+4){go(local);d('explore');play(choose)}
   if(n%3===0&&!t.cityAccess().reason&&(t.cityAccess().pass||t.cityAccess().canPay)){
    go('gate');const access=t.cityAccess();
    if(!access.reason&&(access.pass||access.canPay)){d('city');
     const p=outer[(Math.floor(n/3)+k)%outer.length];
     if(t.candidates(p,s.maid).length&&s.energy>=t.exploreCost(p)+7&&!(p==='teahouse'&&(s.lastTeahouseMonth===t.marketKey()||s.protagonist.silver<t.TEAHOUSE_FEE))){
      go(p);d('explore');play(choose)
     }
    }
   }
  }
  rest(g);
 }
 // Replay a real completed route, proving all encountered story effects are reproducible.
 g.api.Archive.rebuilt(g.api.Archive.encode(s,g.history));
 console.log(k,[...Object.entries(checks).map(([k,v])=>k+':'+v.size)].join(' '));
}
// Replay an authenticated in-game v3 family route, then migrate at the first naturally reached age 3.
if(process.argv[2]){
 const body=JSON.parse(readFileSync(process.argv[2],'utf8'));
 for(let alt=0;alt<3;alt++){
  const g=make(body.seed,body.profile,{storyPackAt:body.storyPackAt??body.moves.length,storyPack3At:body.moves.length});
  const {api:t,d,go,play,s}=g;
  for(const m of body.moves){d(...m);const h=t.heirMine()[0];if(h&&t.heirAgeOf(h,s.turn)>=3&&!s.scene)break}
  assert(t.heirMine().length);
  // This is the import boundary of a real, truncated pre-expansion history.
  s.storyPack3At=s.rev;
  go('home');if(!s.fastPace)d('pace',true);
  let highest=0;
  for(let i=0;i<410&&!s.butterflyEnd;i++){
   g.income();let h=t.heirMine()[0];if(!h||t.heirAgeOf(h,s.turn)>16)break;
   highest=Math.max(highest,t.heirAgeOf(h,s.turn));
   if(!t.courtDetained(s)&&t.hospitalCare().gain>=4&&s.protagonist.silver>=4){go('hospital');d('health','examine');play(choose);d('health','treat');go('home')}
   go('nursery');
   if(!t.heirPersonalVisitBlock(h,s)){
    if(!h.teacher&&t.heirAgeOf(h,s.turn)>=3&&s.protagonist.silver>=30)d('tutor',h.id,'scholar');
    if(!t.heirFamilyStatus(h,'talk')){d('familyTime',h.id,'talk');play((q,a)=>{let i=alt%2;const x=a.Stories.get(q.story)?.choices[i]?.[2]||{};return (x.energy||0)>=-s.energy&&(x.silver||0)>=-s.protagonist.silver&&(x.points||0)>=-s.protagonist.points?i:choose(q,a)})}
   }
   rest(g);
  }
  g.api.Archive.rebuilt(g.api.Archive.encode(s,g.history));
  console.log('child route',alt,'max age',highest,'ending',s.butterflyEnd?.id||'none','stories',checks.child.size);
 }
}
const stats={count:newIds.size,ids:[...newIds],groups:Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,[...v]]))};
console.log('NATURAL',stats.count,Object.fromEntries(Object.entries(checks).map(([k,v])=>[k,v.size])));
assert(checks.child.size>0);if(!process.env.HQX_CHILD_ONLY)assert(checks.feast.size>0&&checks.city.size>0&&checks.maid.size>0);
if(process.env.HQX_BATCH2_RESULTS){
 for(const [name,raw] of Object.entries(samples))writeFileSync(process.env.HQX_BATCH2_RESULTS+'/'+name+'.json',raw);
 writeFileSync(process.env.HQX_BATCH2_RESULTS+'/routes.json',JSON.stringify(stats,null,2));
}
