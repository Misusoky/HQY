import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {strict as assert} from 'node:assert';
export function familyTest(keep=false){
 for(const seed of [613,916,21,882]){
  const g=driver(seed,{family:4},'Archive,heirMine,heirAgeOf,heirVisitor,heirFamilyRequest,heirContacts,heirLeafReady,heirLeafAvailable,affinity,heirFamilyActList,heirFamilyStatus,nightSummonAllowed,heirFamilyOf,hospitalCare,meetingPlace,activePersonalMaids,nightIntentStatus');
  const {s,api,play,d,go,rank,next,income}=g;
  play();
  go('hospital');d('health','examine');play();d('health','archive');next();go('hospital');d('health','closeCase');go('home');
  d('redeem','承恩香');d('use',s.inventory.at(-1).uid);assert.equal(s.nightForce,s.turn);
  let remedies=0;
  for(let i=0;i<225;i++){
   income();rank();
   if(api.hospitalCare().gain>=4&&s.protagonist.silver>=4){
     go('hospital');d('health','examine');play();d('health','treat');remedies++;go('home');
   }
   const h=api.heirMine(s)[0];
   if(!h&&api.nightSummonAllowed(s)&&!api.nightIntentStatus().strive)d('intent','strive');
   if(h){
    go('nursery');
    if(h.依赖<100)for(const [k] of api.heirFamilyActList(h))if(k!=='talk'&&!api.heirFamilyStatus(h,k)){d('familyTime',h.id,k);play()}
    if(h.依赖<100&&s.energy>=10)d('upbring',h.id,'bond');
    if(api.heirAgeOf(h,s.turn)>=3){
      if(!h.teacher&&s.protagonist.silver>=30)d('tutor',h.id,'scholar');
      if(h.学识<100&&s.energy>=20)d('upbring',h.id,'study');
    }
    if(h.学识>=60&&h.依赖>=60){
     assert(api.LifeEndings.available(s).includes('mother'));assert(h.growth.parentVisits>=3);assert(h.teacher);
     return keep?g:{seed,turn:s.turn,born:h.birthTurn,age:h.age,study:h.学识,affection:h.依赖,remedies,route:api.LifeEndings.available(s)};
    }
   }
   next();
  }
 }
 assert.fail('育儿路线未能完成');
}
if(direct(import.meta.url)){const {turn,who,child}=leafTest();console.log({turn,who,child})}

export function leafTest(){
  const g=familyTest(true),{s,api:t,play,d,next,income,go}=g,h=t.heirMine()[0],menu=()=>play(undefined,()=>true);
  const save=()=>t.Archive.encode(s,g.history),young=save();
  let who;
  for(let i=0;i<150&&!t.heirLeafReady(h);i++){
    income();
    if(t.hospitalCare().gain>=4&&s.protagonist.silver>=4){
      go('hospital');d('health','examine');play();d('health','treat');go('home');
    }
    who=t.heirVisitor(h)||t.heirContacts(h).filter(id=>t.meetingPlace(id)).sort((a,b)=>t.affinity(b)-t.affinity(a))[0];
    if(!who){next();continue}
    if(t.affinity(who)<20){
      const gift=s.inventory.find(x=>x.mat&&!x.crafted);
      if(s.energy<40||!t.meetingPlace(who)){next();continue}
      go(t.meetingPlace(who));d('visit',who);menu();
      if(gift){d('interact','offer',gift.uid);menu()}
      d('leave');
    }
    go('nursery');
    if(t.affinity(who)>=20&&h.growth.visitor!==who)d('childVisitor',h.id,who);
    if(t.heirVisitor(h)&&!h.growth.visits?.some(v=>v.who===who&&v.drawings>=2)){
      d('childVisitor',h.id,'visit');play();assert.throws(()=>d('childVisitor',h.id,'visit'));
    }
    if(!t.heirFamilyStatus(h,'talk')){d('familyTime',h.id,'talk');play()}
    next();
  }
  assert(t.heirLeafReady(h)&&t.heirAgeOf(h,s.turn)>=6);
  assert(h.growth.family.memories.every(x=>!/[{}|]/.test(x.text)));
  go('nursery');
  const before=save();
  d('leaves',h.id,'yes');
  assert(!t.heirLeafAvailable(h));
  next();go('nursery');d('leaves',h.id,'finish');
  const result=save(),end=t.Archive.rebuilt(result).session;
  assert(end.heirs.find(x=>x.id===h.id).growth.leaf.done);
  assert.equal(end.random,s.random);
  assert.throws(()=>d('leaves',h.id,'finish'));
  return {young,before,result,turn:s.turn,who:who,child:h.name};
}
