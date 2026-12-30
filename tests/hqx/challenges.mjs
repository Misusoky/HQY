import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
const extra='Archive,latestChallenge,affinity,relationTier,meetingPlace,OFFENCES,Wardrobe,npcTasteOf';
export function confrontation(part='rider',topic='cloth',seed=3380){
  const g=driver(seed,{aim:'an'},extra);
  const {s,go,play,d,next,income,api:t}=g;
  play();income();
  const id=t.consorts().find(id=>s.npcs[id].part===part);
  const menu=()=>play(null,()=>true);
  const question=()=>{
    go('liugong');d('visit',id);menu();
    d('interact','stance','offend',topic);menu();
    assert(!t.latestChallenge(s,id));d('leave');
  };
  question();
  const x=s.disputes.at(-1);
  assert.equal(x.a,id);assert.equal(x.topic,topic);
  next();go('liugong');
  assert.equal(t.latestChallenge(s,id),x);
  assert(!t.consorts().some(a=>a!==id&&t.latestChallenge(s,a)));
  return Object.assign(g,{id,menu,x,question});
}
export function testChallenge(out){
  let replied=0,repair=0,protest=0;
  const responses=[];
  for(const part of ['queen','ferry','opera','loom','herbs','rider','ink','plum']){
    for(const topic of ['cloth','rota','feast']){
      for(const last of [false,true]){
        const g=confrontation(part,topic),{id,x,s,api:t,d,menu}=g;
        if(out&&part==='rider'&&topic==='cloth'&&!last){
          mkdirSync(out,{recursive:true});
          writeFileSync(join(out,'challenge.json'),saveText(g));
        }
        d('visit',id);
        const q=s.scene;
        assert.equal(q.story,'challenge.'+part);
        assert(q.lines.some(l=>l.text.includes(t.OFFENCES[topic].resource)));
        while(q.step==='reading')d('page');
        assert.equal(q.step,'pick');
        const rel=t.affinity(id);
        const i=last?t.shownOptions().at(-1).i:0;
        d('choose',i);menu();
        assert.equal(x.answer,last?'press':'withdraw');
        if(!last){
          assert(x.used&&t.affinity(id)>rel);repair++;
        }else{
          assert(t.affinity(id)<=rel);protest++;
        }
        assert(!t.latestChallenge(s,id));replied++;
        if(part==='rider'&&last){
          d('interact','stance','offend',topic);menu();d('leave');
          assert(t.relationTier(id)===3);
          g.next();g.go('liugong');d('visit',id);
          responses.push(s.scene.story);assert.equal(s.scene.story,'challenge.'+topic);
          menu();d('leave');
          const data=saveText(g),r=t.Archive.rebuilt(data).session;
          assert.deepEqual(r.disputes,s.disputes);
          assert.deepEqual(r.relationships,s.relationships);
        }
      }
    }
  }
  // 连续责问后，不能靠敲门抵消旧怨。同一件闲谈不应隔几旬重复。
  const g=confrontation(),{s,api:t,id,menu,d,next,go}=g,topics=new Set();
  for(let j=0;j<9;j++){
    for(let k=0;k<8&&!t.meetingPlace(id);k++)next();
    go('liugong');const old=t.affinity(id),trust=s.npcs[id].trust;
    const wardrobe=t.Wardrobe.visitLook(s,t.npcTasteOf(s,id)?.values);
    d('visit',id);
    const q=s.scene;
    if(q.story){
      assert(!topics.has(q.story));topics.add(q.story);
      g.play(()=>t.shownOptions().at(-1).i,()=>true);
    }else{
      // 喜好相合的衣裳照旧另计一点，打过照面不增加信任。
      assert.equal(old+(wardrobe?1:0),t.affinity(id));assert.equal(trust,s.npcs[id].trust);menu();
    }
    d('interact','stance','offend','cloth');menu();d('leave');
    for(let k=0;k<4;k++)next();
  }
  assert(t.affinity(id)<-45&&s.npcs[id].trust<-45);
  return {replied,repair,protest,responses,topics:[...topics],final:t.affinity(id),trust:s.npcs[id].trust};
}
if(direct(import.meta.url))console.log(testChallenge(process.argv[2]));
