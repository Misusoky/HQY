import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {sandbox} from './harness.mjs';
import {writeFileSync} from 'node:fs';
const catalogue=sandbox('Stories').Stories;
const sequels=[...catalogue.values()].filter(d=>d.id.startsWith('life2.echo.'));
const extra='Archive,meetingPlace,meetingCost,courtDetained,cityAccess,marketKey,TEAHOUSE_FEE,exploreCost,hospitalCare';
const outer=new Set(['eastMarket','westMarket','temple','teahouse','blackMarket','family']);
const out=[],failed=[];
for(const [j,nextDef] of sequels.entries()){
 const start=catalogue.get(nextDef.after),choice=nextDef.follow??0;
 let done=false,reason;
 for(let attempt=0;attempt<3&&!done;attempt++){
  try{
   const g=driver(4770+j+attempt*83,{family:attempt===0?4:5,emperor:j%10},extra);
   const {s,api:t,d,go,play}=g;
   const pick=(q,a)=>{
    const choices=a.shownOptions(),can=i=>{const e=a.Stories.get(q.story).choices[i][2]||{};return (e.energy||0)>=-s.energy&&(e.silver||0)>=-s.protagonist.silver&&(e.points||0)>=-s.protagonist.points};
    if(q.story===start.id&&choices.some(x=>x.i===choice)&&can(choice))return choice;
    return choices.find(x=>can(x.i))?.i;
   };
   const read=()=>{play(pick,q=>!!q.talk&&!q.talk.count&&!q.story);if(s.scene?.step==='menu'&&s.scene.talk&&!s.scene.talk.count){d('interact','talk','闲聊');play(pick)}};
   const rest=()=>{go('home');d('rest');play(pick,q=>{if(q.mode==='summon'){d('nightDecision','declined');return true}});read()};
   read(); 
   function actorFor(def){
     if(def.cast==='maid')return s.maid;
     if(def.cast==='皇帝')return '皇帝';
     if(def.same&&s.events[def.after]?.actor)return s.events[def.after].actor;
     if(def.cast==='consort'){
       const roles=t.consorts().filter(id=>t.meetingPlace(id)&&(!def.temper||s.npcs[id].motive?.[def.temper[0]]>=def.temper[1]));
       return roles.find(id=>t.candidates('visit',id,s).some(x=>x.id===def.id))||roles[0];
     }
     return t.consorts().find(id=>s.npcs[id]?.part===def.cast&&t.meetingPlace(id));
   }
   function actual(def){
    const actor=actorFor(def);
    if(!actor||t.courtDetained(s))return false;
    if(def.place==='visit'){
      if(!t.meetingPlace(actor)||s.recent['meet/'+actor]===s.turn||s.energy<t.meetingCost(actor)+12)return false;
      const available=t.candidates('visit',actor,s).some(x=>x.id===def.id);
      if(available||def.id===start.id&&def.bond!=null){
        go(t.meetingPlace(actor));
        if(available&&def.chain)d('visit',actor,def.id);else d('visit',actor);read();
      }
    }else{
      if(!t.candidates(def.place,s.maid,s).some(x=>x.id===def.id)||s.energy<t.exploreCost(def.place)+9)return false;
      if(outer.has(def.place)){
        const a=t.cityAccess();if(a.reason||!a.pass&&!a.canPay)return false;
        if(def.place==='teahouse'&&(s.lastTeahouseMonth===t.marketKey()||s.protagonist.silver<t.TEAHOUSE_FEE+8))return false;
      }
      go(def.place);d('explore');read();
    }
    return !!s.events[def.id];
   }
   for(let i=0;i<250&&!s.butterflyEnd&&!s.events[nextDef.id];i++){
    g.income();
    if(t.hospitalCare().gain>=6&&s.protagonist.silver>=4&&!t.courtDetained()){go('hospital');d('health','examine');read();d('health','treat');go('home')}
    if(!s.events[start.id])actual(start);
    else{
      if(s.events[start.id].choice!==choice)break;
      actual(nextDef);
    }
    if(s.events[nextDef.id])break;
    rest();
   }
   assert(s.events[start.id]?.choice===choice,'未碰到指定的前置选择');
   assert(s.events[nextDef.id],'未走到续篇');
   const a=s.events[start.id],b=s.events[nextDef.id];assert(b.turn-a.turn>=nextDef.delay);
   if(nextDef.same)assert.equal(b.actor,a.actor);
   const before=t.Archive.encode(s,g.history);assert.deepEqual(t.Archive.rebuilt(before).session.events,s.events);
   out.push({id:nextDef.id,seed:s.seed,root:start.id,choice,start:a.turn,next:b.turn});
   console.log(nextDef.id,'passed',a.turn,b.turn);
   done=true;
  }catch(e){reason=e.message}
 }
 if(!done){failed.push({id:nextDef.id,reason});console.error(nextDef.id,reason)}
}
if(process.env.HQX_BATCH2_RESULTS)writeFileSync(process.env.HQX_BATCH2_RESULTS+'/chains.json',JSON.stringify({out,failed},null,2));
console.log('chain coverage',out.length,'of',sequels.length, 'fail',failed.length);
if(failed.length)process.exitCode=1;
