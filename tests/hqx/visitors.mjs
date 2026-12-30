import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const extra='Archive,pendingVisitor,callAtDoor,entitledVisitor,affinity,nightSummonAllowed,nightIntentStatus';
export function visitTests(dir){
  const found={},stories=new Set(),emperors=new Set();
  for(let i=0;i<12;i++){
    const g=driver(i+40,{emperor:i%10,family:i%6,aim:i<2?'an':'tong'},extra);
    const {s,d,api:t,next,play,go,income}=g;
    play();
    if(i%2)d('pace',true);
    for(let k=0;k<65;k++){
      income();next();
      const pos=s.random,roll=s.gates.random;
      t.callAtDoor(s);
      let guest=t.pendingVisitor();
      assert.equal(s.random,pos);assert.equal(s.gates.random,roll);
      if(!guest&&s.energy>=30&&t.nightSummonAllowed(s)&&!t.nightIntentStatus().strive){
        d('intent','strive');guest=t.pendingVisitor();
      }
      if(!guest&&s.energy>=20&&t.mlFavor(s)<55){go('yangxin');d('visit','皇帝');play();go('home')}
      if(!guest)continue;
      const id=guest.id,w=s.npcs[id],kind=guest.first?'邻帖':id==='皇帝'?'帝至':guest.late?'旬中':'旬首';
      assert(t.entitledVisitor(s,id)&&w.part!=='queen'&&t.affinity(id)>-20);
      const old=JSON.stringify(guest),p=s.random,q=s.gates.random,rel=t.affinity(id);
      for(let j=0;j<3;j++){
        assert.equal(old,JSON.stringify(t.pendingVisitor()));assert.equal(s.random,p);assert.equal(s.gates.random,q);
      }
      const first=!found[kind];
      if(first){
        const txt=saveText(g);
        const copy=driver(i+40,{family:i%6,emperor:i%10,aim:i<2?'an':'tong'},extra);
        for(const row of g.history)copy.d(...row);
        assert.deepEqual(copy.api.pendingVisitor(),guest);
        copy.d('caller','decline');
        assert(!copy.api.pendingVisitor()&&!copy.s.scene);
        assert.equal(rel,copy.api.affinity(id));
        assert.throws(()=>copy.api.perform('caller',[],copy.s.rev));
        assert.equal(copy.s.random,p);assert.equal(copy.s.gates.random,q);
        if(dir){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,'来客-'+kind+'.json'),txt)}
        found[kind]=[s.seed,s.turn,id];
      }
      d('caller','admit');
      assert(!t.pendingVisitor()&&s.scene.incoming&&s.scene.actor===id&&s.scene.at==='home');
      if(id==='皇帝')emperors.add(s.emperorType);
      stories.add(s.scene.story);
      play();assert(!t.pendingVisitor());
      assert.throws(()=>t.perform('caller',[],s.rev));
      if(first)saveText(g);
    }
  }
  assert(found.旬中&&found.旬首&&found.帝至&&found.邻帖);
  assert.equal(emperors.size,10);assert(stories.size>=18);
  return {found,personas:emperors.size,stories:stories.size};
}
if(direct(import.meta.url))console.log(visitTests(process.argv[2]));
