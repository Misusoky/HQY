import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
export function socialTests(){
  let refused=0,accepted=0,broken=0,missed=0,paid=0,noPay=0;
  for(let seed=90;seed<125;seed++){
    const g=driver(seed,{},'goods,affinity,meetingPlace',{transaction:true});
    const {api,d,go,play,next}=g;
    const menu=()=>play(undefined,()=>true);
    play();
    const maid=g.s.maid,other=api.consorts().at(-1);
    d('visit',maid);menu();
    const money=g.s.protagonist.silver,rev=g.s.rev;
    d('interact','silver',5);
    assert.equal(g.s.protagonist.silver,money-5);
    const first=JSON.stringify(g.s);
    assert.throws(()=>api.perform('interact',['silver',5],rev));
    assert.equal(first,JSON.stringify(g.s));
    menu();
    assert.throws(()=>d('interact','silver',5));
    assert.equal(g.s.protagonist.silver,money-5);
    d('interact','job',other);menu();
    assert.equal(g.s.protagonist.silver,money-5);
    d('leave');
    go('liugong');d('visit',other);menu();
    const name=api.goods('w2').name;
    const n=()=>g.s.npcs[other].inventory?.filter(x=>x.name===name).length||0;
    const old=n();
    d('interact','offer','w2');menu();
    assert.throws(()=>d('interact','offer','w2'));
    const given=n()-old;
    assert.equal(given+api.goods('w2').count,2);
    given?accepted++:refused++;
    d('leave');
    go('yangxin');d('visit','皇帝');menu();
    d('interact','invite','garden');menu();d('leave');
    const before=g.s.protagonist.silver;
    next();
    const done=g.s.jobs[0].status==='done';
    done?paid++:noPay++;
    assert.equal(g.s.protagonist.silver,before-(done?2:0));
    const date=g.s.appointments[0];
    if(date?.status==='broken')broken++;
    if(date?.status==='booked'){
      next();assert.equal(g.s.appointments[0].status,'missed');missed++;
    }
    if(refused&&accepted&&broken&&missed&&paid&&noPay)break;
  }
  assert(refused&&accepted&&broken&&missed&&paid&&noPay);
  return {refused,accepted,broken,missed,paid,noPay};
}
if(direct(import.meta.url))console.log(socialTests());
