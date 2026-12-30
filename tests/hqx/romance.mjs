import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {strict as assert} from 'node:assert';
const extra='Archive,Romance,privateStory,privateAppointment,nextPrivateDate,dutyHere,hospitalCare';
export function loveTest(index,route='vow',keep=false,fast=false){
 const g=driver(401+index,{family:index,emperor:index},extra);
 const {s,d,go,next,income,play,api}=g;
 const id=api.Romance.ids[index],p=api.Romance.person(s,id),meet=[];
 const pick=q=>{
  if(q.mode!=='romance')return;
  if(q.story.endsWith('.4')&&route==='kindred')return 1;
  if(q.story.endsWith('.5')&&route==='return')return 1;
  if(q.story.endsWith('.6')&&route==='farewell')return 1;
  return 0;
 };
 play();
 if(fast)d('pace',true);
 for(let t=0;t<100;t++){
   income();
   if(api.hospitalCare().gain>=4&&s.protagonist.silver>=4){
    go('hospital');d('health','examine');play();d('health','treat');go('home');
   }
   for(const x of s.romance.traces.filter(t=>t.status==='question')){
     go('palaceOffice');d('explain',x.id,'record');go('home');
   }
   if(p.hurt&&!p.letter&&!api.Romance.contactReason(s,id))d('privatePost',id,'letter');
   const b=api.privateAppointment(s,id),at=b?.place||['garden','qushui','polo','gate'].find(v=>api.dutyHere(s,id,v));
   const wantsDate=['mutual','secret'].includes(p.stage);
   if(at&&(!wantsDate||b)&&!p.hurt){
     go(at);d('romance',id);
     meet.push([s.turn,s.scene.story,s.at]);
     play(pick);
     const available=api.LifeEndings.available(s);
     if(available.includes(route==='return'?'kindred':route)){
       if(route==='return')assert(p.platonic&&p.memories.at(-1).appointment&&meet.at(-1)[1].endsWith('.5'));
       assert.equal(p.stage,{vow:'secret',kindred:'confidant',return:'confidant',farewell:'apart'}[route]);
       assert.equal(new Set(meet.map(v=>v[0])).size,meet.length);
       assert.equal(p.visits,meet.length);assert(p.first);
       if(route==='vow')assert(p.memories.at(-1).appointment&&p.vowed);
       go('home');
       return keep?g:{id,turn:s.turn,route,visits:meet.length,traces:s.romance.traces.length};
     }
     go('home');
   }
   if(['mutual','secret'].includes(p.stage)&&!p.hurt&&!api.Romance.contactReason(s,id)&&p.date?.status!=='booked'){
     d('privatePost',id,'invite');
   }
   next();
 }
 throw new Error('未达 '+id+route+' '+JSON.stringify([meet,p.date,p.stage]));
}
if(direct(import.meta.url)){
 for(let i=0;i<6;i++)for(const goal of ['vow','kindred','farewell','return'])console.log(loveTest(i,goal,false,goal==='farewell'));
}
