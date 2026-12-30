import {strict as assert} from 'node:assert';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {direct} from './main.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const houses={wang:18,cui:1,xie:5,song:47,zhou:22,gu:4,lu:6,zhao:8};
const plus='Archive,DowagerVoices,meetingPlace,elderCare,npcStoryExit,parkContacts,seniorWords,COURT_OLD_AGE';
export function elderRoute(key='lu',choice=0){
  const g=driver(houses[key],{},plus),{s,api:t,go,d,next,play,income}=g;
  const title=s.world.dowager.title;
  play();income();go('liugong');const start=saveText(g);
  const prefix='senior.'+key+'.';
  assert.deepEqual(t.candidates('visit','太后').map(x=>x.id),[prefix+'1']);
  d('visit','太后');assert.equal(s.scene.story,prefix+'1');
  play(()=>choice);
  const text=t.seniorWords(0);
  next();assert(!t.candidates('visit','太后').length);
  next();go('liugong');const later=saveText(g);
  d('visit','太后');
  assert.equal(s.scene.story,prefix+'2');
  const words=s.scene.lines[0].text,during=saveText(g);
  const fx=t.Stories.get(s.scene.story).choices[choice][2];
  play(()=>choice);
  assert.equal(s.events[prefix+'2'].choice,choice);
  const last=saveText(g),memory=t.Archive.rebuilt(last).session;
  assert.deepEqual(memory.events,s.events);
  if(fx.token)assert(memory.inventory.some(x=>x.name===fx.token&&x.token==='太后'&&x.pieceId));
  // 不把人为改变年龄的边界局写入交付存档。
  const old=s.npcs.太后;old.age=t.COURT_OLD_AGE.years;t.elderCare(s);
  assert(!t.meetingPlace('太后')&&!t.parkContacts(s).some(x=>x.id==='太后'));
  for(let i=0;i<t.COURT_OLD_AGE.quiet;i++)next();
  assert.equal(t.npcStoryExit(s,'太后'),'已故');assert.equal(s.dowagerObituary.title,title);
  go('liugong');assert.throws(()=>d('visit','太后'));
  return {title,words,text,start,later,during,last};
}
if(direct(import.meta.url)){
  const out=process.argv[2];if(out)mkdirSync(out,{recursive:true});
  const voices=new Set();
  for(const key in houses){
    const [a,b]=[0,1].map(i=>elderRoute(key,i));
    assert.notEqual(a.words,b.words);assert.equal(a.text,b.text);
    voices.add(a.text);console.log(key,a.title,a.words,b.words);
    if(out)for(const i of [0,1])for(const k of ['start','later','during','last'])
      writeFileSync(join(out,'visit-'+key+'-'+i+'-'+k+'.json'),[a,b][i][k]);
  }
  assert.equal(voices.size,8);
  const g=driver(3,{},plus);g.play();g.go('liugong');
  assert(!g.s.world.dowager&&!g.api.candidates('visit','太后').length);
  assert.throws(()=>g.d('visit','太后'));
}
