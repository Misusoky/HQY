import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const extra='Archive,meetingPlace,affinity,contactRows,link,npcSpyTerms,counselOptions,exitCourt,canTalkOfPact,Inquiry';
function withheld(){
  const g=driver(56,{},extra),{api:t,s}=g;g.play();
  const [a,b,c]=t.consorts(),P=t.PalaceBonds;
  const see=()=>JSON.stringify(t.contactRows(s));
  assert.equal(see(),'[]');
  t.link(a,b,'相助','给过三两银',true);s.turn++;
  const before=see(),o=t.link(b,a,'结盟','私下说好有事先告诉对方');
  assert(o&&P.pair(s,a,b).ally);
  assert.equal(see(),before);
  assert(!P.reveal(s,b,a,o.ref,'查探'));
  assert(!P.reveal(s,b,a,o.ref,'亲述'));
  assert(!P.reveal(s,b,a,o.ref,'公报'));
  assert(!P.canTell(o,b));
  const forged=t.link(b,c,'构陷','私事');
  assert(!P.reveal(s,b,c,forged.ref,'本人证实'));
  assert.equal(see(),before);
  assert(!t.counselOptions(b,c).length);
  t.exitCourt(b,'离宫');
  assert.equal(see(),'[]');assert(!P.pair(s,b,a).agreement);
  return true;
}
function blocked(g,who){
  const prior=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform('interact',['askTie',who],g.s.rev));
  assert.equal(JSON.stringify(g.s),prior);
}
export function spyNews(seed,goal='alliance'){
  const g=driver(seed,{family:4},extra),{api:t,play,s,d,go,next,income}=g;
  const menu=()=>play(null,()=>true),P=t.PalaceBonds;
  play();
  let ta,tb;
  for(let i=0;i<94;i++){
    income();
    if(goal==='clue'){
      const row=t.contactRows(s).find(r=>!r.events.length&&r.clues.length&&t.meetingPlace(r.a)&&t.meetingPlace(r.b));
      if(row){
        const {a,b}=row;
        assert(!t.counselOptions(a,b).length);
        const b4=saveText(g);
        go('liugong');d('visit',a);menu();
        if(!s.scene)continue;
        const foreign=t.consorts().find(x=>x!==a&&!t.contactRows(s,a).some(v=>v.a===x||v.b===x));
        if(foreign)blocked(g,foreign);
        d('interact','askTie',b);menu();blocked(g,b);
        const after=t.contactRows(s,a).find(r=>r.a===a&&r.b===b);
        return {a,b,raw:b4,seed,g,resolved:!!after.events.length,when:s.turn};
      }
      for(const x of t.consorts().slice(-3)){
        if(!s.npcs[x].spy?.active&&s.protagonist.silver>t.npcSpyTerms(x).cost)d('spy',x,'hire');
      }
    }else{
      const links=t.contactRows(s);
      if(!ta||!P.pair(s,ta,tb)?.ally){
        const r=links.find(r=>P.pair(s,r.a,r.b).ally&&!r.ally);
        if(r){ta=r.a;tb=r.b}
      }
      if(ta&&P.pair(s,ta,tb)?.ally&&t.meetingPlace(ta)&&s.energy>=40){
        const eligible=t.canTalkOfPact(ta);
        const raw=eligible?saveText(g):null;
        go('liugong');d('visit',ta);menu();
        if(s.scene?.step==='menu'){
          if(eligible){
            const choices=links.find(r=>r.a===ta&&r.b===tb);
            assert(choices&&!choices.ally);
            const p=P.pair(s,ta,tb);
            const prior={trust:p.trust.slice(),owed:p.owed.slice(),ally:p.ally,energy:s.energy};
            d('interact','askTie',tb);menu();blocked(g,tb);
            assert.deepEqual(prior.trust,p.trust);assert.deepEqual(prior.owed,p.owed);
            assert.equal(prior.ally,p.ally);assert.equal(s.energy,prior.energy-t.Inquiry.effort);
            if(s.honors.confidence){
              const row=t.contactRows(s).find(v=>v.a===ta&&v.b===tb);
              assert(row.ally&&row.events.some(v=>v.source==='本人证实'));
              assert(!p.agreement.open);
              assert.deepEqual(t.Archive.rebuilt(saveText(g)).session.honors,s.honors);
              return {a:ta,b:tb,raw,seed,g,when:s.turn};
            }
            play();next();
          }else{
            if(s.energy>=18){d('interact','chess','');menu()}
            play();
          }
        }
      }
    }
    next();
  }
}
// 真实盯梢逐旬累积到同一人有五位以上往来，以便验证宫谱翻页。
export function crowdedCourt(seed=1){
  const g=driver(seed,{family:4},extra);
  const {api:t,s,d,play,income,next}=g;
  play();
  while(s.turn<125){
    income();
    const ids=t.consorts(),links=ids.map(x=>t.contactRows(s,x).length),count=Math.max(...links);
    if(count>4)return {raw:saveText(g),name:t.actorName(ids[links.indexOf(count)]),count,turn:s.turn};
    for(const x of ids.slice(0,6))if(!s.npcs[x].spy?.active&&s.protagonist.silver>t.npcSpyTerms(x).cost+15)d('spy',x,'hire');
    next();
  }
  assert.fail('未找到五人往来');
}
export function sample(goal,start=1){
  for(let i=start;i<start+30;i++){
    const g=spyNews(i,goal);
    if(g)return g;
  }
  assert.fail('缺少可复现的来往 '+goal);
}
if(direct(import.meta.url)){
  assert(withheld());
  const dir=process.argv[2];
  for(const goal of ['clue','alliance']){
    const {raw,g,a,b,...stat}=sample(goal);
    console.log(goal,stat,g.api.actorName(a),g.api.actorName(b));
    if(dir){
      mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'contacts-'+goal+'.json'),raw);
      writeFileSync(join(dir,'contacts-'+goal+'-after.json'),saveText(g));
    }
  }
}
