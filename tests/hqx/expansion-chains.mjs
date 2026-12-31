import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
const names=['charcoal','jade','score','letter','ally'];
const covered=[];
for(const [j,name] of names.entries()){
 for(const chosen of [0,1]){
  const g=driver(4270+j,{emperor:j},'Archive,meetingPlace,meetingCost,courtDetained,exploreCost,affinity,nightSummonAllowed');
  const {api:t,d,go,play}=g;g.play();
  const person=()=>t.consorts().find(id=>t.meetingPlace(id)&&g.s.npcs[id].part==='opera')||t.consorts().find(id=>t.meetingPlace(id)&&g.s.npcs[id].part!=='queen');
  const choose=(q,a)=>{
    if(q.story?.startsWith('chainx.'+name+'.')&&t.shownOptions(q).some(x=>x.i===chosen)){
      const fx=t.Stories.get(q.story).choices[chosen][2];
      if((fx.energy||0)>=-g.s.energy)return chosen;
    }
  };
  const read=()=>{play(choose,q=>!!q.talk&&!q.talk.count&&!q.story);if(g.s.scene?.step==='menu'&&g.s.scene.talk&&!g.s.scene.talk.count){d('interact','talk','闲聊');play(choose)}};
  for(let stage=1;stage<=3;stage++){
    const key='chainx.'+name+'.'+stage,def=t.Stories.get(key);
    for(let n=0;n<110&&!g.s.events[key]&&!g.s.butterflyEnd;n++){
      const s=g.s;g.income();
      if(!t.courtDetained(s)){
        if(def.place==='visit'){
          const actor=def.cast==='皇帝'?'皇帝':def.same?s.events[def.after]?.actor:def.cast==='opera'?t.consorts().find(id=>s.npcs[id].part==='opera'):person();
          if(actor&&t.meetingPlace(actor)&&s.energy>=t.meetingCost(actor)+6&&s.recent['meet/'+actor]!==s.turn){
            const eligible=t.candidates('visit',actor,s).some(x=>x.id===key);
            if(eligible){
              if(def.same)for(const id of t.consorts().filter(id=>id!==actor))assert(!t.candidates('visit',id,s).some(x=>x.id===key),'串人');
              go(t.meetingPlace(actor));d('visit',actor,key);read();
            }else if(stage===1||def.bond!=null){go(t.meetingPlace(actor));d('visit',actor);read()}
          }
        }else if(t.candidates(def.place,s.maid,s).some(x=>x.id===key)&&s.energy>=t.exploreCost(def.place)+5){
          go(def.place);d('explore');read();
        }
      }
      if(!s.events[key])g.next();
    }
    assert(g.s.events[key],key+' branch '+chosen+' through normal play');
    assert.equal(g.s.events[key].choice,chosen);
    if(stage>1)assert(g.s.events[key].turn-g.s.events[def.after].turn>=def.delay);
    const saved=t.Archive.encode(g.s,g.history),replayed=t.Archive.rebuilt(saved);
    assert.deepEqual(replayed.session.events,g.s.events);
    covered.push([key,chosen,g.s.events[key].turn]);
  }
 }
}
console.log('五条新增链每条两种路线，真实出行及指定续篇',covered);
