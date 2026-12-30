import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';

const extra='Archive,affinity,word,meetingPlace,recentVisitWords,Profiles,SECOND_MEETING,SECOND_AUDIENCE,Yearbooks,annualConsortIntake,meetingWords';
const roles=['queen','herbs','ferry','rider','loom','opera','plum','ink'];
function meeting(g,id,first=false,atStart){
  const {s,api:t,d,play,go}=g;
  go(t.meetingPlace(id));
  const tale=first&&t.candidates('visit',id).find(x=>x.id==='court.'+s.npcs[id].part+'.1');
  if(tale)d('visit',id,tale.id);else d('visit',id);
  const lines=s.scene.lines.map(x=>x.text);atStart?.();
  play(null,()=>true);
  return lines;
}
function reject(g,...args){
  const before=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform('keepDate',args,g.s.rev));
  assert.equal(JSON.stringify(g.api.s),before);
}
// 真实首访、递帖、下旬赶到、应对、再过一旬听她提起此事。只在需要验收时导出中间档。
export function appointmentPath(role='ink',place='home',choice=0,seed=1,exporting=false){
  const emperor=typeof role==='number',key='meet.'+(emperor?'court'+role+'.day':role+'.'+place);
  const g=driver(seed,{emperor:emperor?role:0},extra),{api:t,s,d,play,go,next,income}=g;
  const id=emperor?'皇帝':t.consorts().find(k=>s.npcs[k].part===role);
  const home=()=>go('home'),story=t.Stories.get(key);
  assert(story);
  play();
  let invited;
  for(let cycle=0;cycle<14;cycle++){
    income();
    if(t.meetingPlace(id)&&(s.recent['askDate/'+id]??-2)<=s.turn-2){
      if(exporting)invited=saveText(g);
      meeting(g,id,cycle===0);
      d('interact','invite',place);play();
      home();
      if(s.appointments[0]?.status==='booked')reject(g,id);
    }
    next();
    const note=s.appointments[0];
    if(note?.due!==s.turn||note.status!=='booked')continue;
    const arrival=exporting?saveText(g):'';
    go(place==='home'?'garden':'home');reject(g,id);
    go(place);
    reject(g,t.consorts().find(x=>x!==id));
    assert(!t.candidates('date',id).length);
    const energy=s.energy;
    d('keepDate',id);
    assert.equal(s.energy,energy-10);
    if(s.scene.story!==key){
      assert(emperor&&s.scene.story==='audience.favor');play();next();continue;
    }
    const k=s.turn;
    assert.equal(note.story,key);
    assert(!note.noticed);
    while(s.scene.step==='reading')d('page');
    assert.equal(s.scene.step,'pick');
    const atChoice=exporting?saveText(g):'';
    d('choose',choice);play();
    const echo=t.word(story.echoes[choice],id);
    reject(g,id);
    next();
    if(!t.meetingPlace(id))next();
    const later=exporting?saveText(g):'';
    let seen='';
    const lines=meeting(g,id,false,exporting?()=>{seen=saveText(g)}:null);
    assert.equal(lines[0],echo);
    assert(note.noticed);assert(!t.recentVisitWords(id));

    if(exporting){
      const restored=t.Archive.rebuilt(seen).session;
      assert.equal(restored.scene.lines[0].text,echo);
      assert(restored.appointments[0].noticed);
    }
    play();
    return {id,role,place,name:t.actorName(id),k,key,echo,invited,arrival,atChoice,later,seen};
  }
  assert.fail([seed,key,id,s.turn,s.appointments[0]?.status]);
}


function presentTest(seed){
  const g=driver(seed,{},extra),{s,api,d,play,next}=g;
  play();
  const id=api.consorts().at(-2),item=s.inventory.find(it=>it.uid==='w2'),count=item.count;
  meeting(g,id,true);
  d('interact','offer',item.uid);play();next();
  const got=!!s.lastGift?.[id];
  assert.equal(item.count,count-Number(got));
  const text=meeting(g,id).join('');
  assert.equal(text.includes(item.name),got);
  assert.equal(api.recentVisitWords(id),'');
  if(got)assert(s.lastGift[id].noticed);
  return got;
}
function absent(seed){
  const g=driver(seed,{},extra),{s,d,api,play,next}=g;play();
  const id=api.consorts()[0];
  meeting(g,id,true);
  d('interact','invite','qushui');play();
  const a=s.appointments[0];
  if(!a)return 'declined';
  next();next();
  assert(['broken','missed'].includes(a.status));
  if(!api.meetingPlace(id))return 'away';
  const words=api.word(api.SECOND_MEETING.queen[a.status==='broken'?0:1],id);
  assert.equal(meeting(g,id)[0],words);
  assert(a.noticed);assert.equal(api.recentVisitWords(id),'');
  return a.status;
}
export function meetingTest(dir){
  const cases=[];
  const venues=['home','garden','qushui'];
  for(const r of roles)for(const v of venues)for(const k of [0,1])cases.push([r,v,k]);
  for(let r=0;r<10;r++)for(const k of [0,1])cases.push([r,venues[(r+k)%3],k]);
  const echoes=new Set();
  let last=0;
  for(const args of cases){
    const {echo,k}=appointmentPath(...args);
    assert(!echoes.has(echo)&&!/[{}]/.test(echo));
    echoes.add(echo);last=Math.max(last,k);
  }
  const stopped={};
  for(let i=0;i<55;i++){
    const z=absent(i+1);stopped[z]=(stopped[z]||0)+1;
    if(stopped.missed&&stopped.declined&&stopped.broken)break;
  }
  assert(stopped.missed&&stopped.broken&&stopped.declined);
  const gifts={};
  for(let i=1;i<=16;i++){
    const key=presentTest(i)?'taken':'refused';gifts[key]=(gifts[key]||0)+1;
  }
  assert(gifts.taken&&gifts.refused);
  for(const [role,v] of [['loom','qushui'],['ink','home'],[2,'garden']]){
    const item=appointmentPath(role,v,1,1,true);
    if(dir){
      mkdirSync(dir,{recursive:true});
      for(const step of ['arrival','atChoice','later','seen'])writeFileSync(join(dir,'invitation-'+role+'-'+step+'.json'),item[step]);
    }
  }
  return {echoes:echoes.size,last,stopped,gifts};
}
if(direct(import.meta.url))console.log(meetingTest(process.argv[2]));
