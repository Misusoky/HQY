import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import assert from 'node:assert/strict';

export function poetryTest(){
  const seen=new Set(),wins=[];
  for(let seed=1;seed<=160;seed++){
    const g=driver(seed,{},'PoetryMeet,Verses,Archive');
    const {s,api,go,next,d}=g,{Verses,PoetryMeet}=api;
    if(seed===1){
      const set=new Set();
      for(const [key,rows] of Object.entries(Verses)){
        for(const [a,b,source] of rows){
          assert.equal(a.length,b.length);assert((a+b).includes(key));assert(!set.has(a+b)&&source.includes('《'));
          set.add(a+b);
        }
      }
      assert.equal(set.size,60);
    }
    g.play();go('qushui');
    assert.throws(()=>api.perform('poem',['start',PoetryMeet.date(s)],s.rev));
    while(!PoetryMeet.held(s))next();
    go('qushui');const date=PoetryMeet.date(s);d('poem','start',date);
    const m=s.poetryMeet;
    assert.equal(new Set(m.tasks.map(x=>x.word)).size,3);
    const before=s.inventory.length;
    for(const [index,r] of m.tasks.entries()){
      const lines=Verses[r.word],right=r.choices.findIndex(x=>x[0]===r.answer);
      seen.add(r.word+r.answer);
      assert(right>=0);
      assert.equal(new Set(r.choices.map(([i,k])=>lines[i][k])).size,3);
      assert(r.choices.every(([i,k])=>lines[i][k].includes(r.word)));
      const args=index<seed%4?['answer',date,index,right]:['pass',date,index];
      d('poem',...args);
      assert.throws(()=>api.perform('poem',args,s.rev));
    }
    assert.equal(m.result.count,seed%4);
    assert.equal(!!s.honors.poem,m.result.count===3);
    assert.equal(s.inventory.length,before+Number(m.result.count>=2));
    assert.throws(()=>api.perform('poem',['start',date],s.rev));
    if(seed<=4){
      const {session}=api.Archive.rebuilt(api.Archive.encode(s,g.history));
      assert.deepEqual(session.poetryMeet,m);
      wins.push(m.result);
    }
  }
  return {wins,seen:seen.size};
}
if(direct(import.meta.url))console.log(poetryTest());
