import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {familyTest} from './family.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const extra='Archive,parkContacts,parkGuest,parkChance,meetingPlace,goods,word,heirMine,heirFamilyOf,exitCourt,releasePass';
export function guest(seed=7,profile={}){
  const g=driver(seed,profile,extra);
  g.play();g.income();return g;
}
function stop(g,command,...args){
  const before=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(command,args,g.s.rev));
  assert.equal(JSON.stringify(g.s),before);
}
export function walkStory(i=0){
  const g=guest(),{api:t,s,play,d,go,next}=g;
  const id=t.consorts().find(x=>s.npcs[x].part==='ink'),name=t.actorName(id);
  const start=saveText(g);d('redeem','邂逅笺');const uid=s.inventory.at(-1).uid;
  stop(g,'parkPass',uid,'散人');stop(g,'use',uid);
  d('parkPass',uid,'太后');d('parkPass',uid,'');assert(!s.parkPass&&t.goods(uid));
  d('parkPass',uid,id);stop(g,'parkPass',uid,id);
  const picked=saveText(g);
  go('garden');const ready=saveText(g);
  const last=s.energy;
  d('explore');
  assert.equal(s.energy,last-10);
  assert(!t.goods(uid)&&!s.parkPass);
  assert.equal(s.scene.story,'park.ink');
  assert.equal(s.scene.actor,id);
  assert.equal(s.scene.at,'garden');
  const scene=saveText(g);
  play(()=>i);
  const then=s.turn;
  assert.equal(s.events['park.ink'].choice,i);
  assert(!t.parkChance(s).length);
  go('liugong');stop(g,'visit',id);
  go('home');const resting=saveText(g);
  next();go('liugong');const visit=saveText(g);
  d('visit',id);
  const echo=t.word(t.Stories.get('park.ink').echoes[i],id);
  assert.equal(s.scene.lines[0].text,echo);
  assert.equal(s.events['park.ink'].turn,then);assert(!s.npcs[id].parkReply);
  const again=saveText(g);
  play();next();go('liugong');d('visit',id);
  assert(!s.scene.lines.some(x=>x.text===echo));play();
  return {id,name,echo,files:{start,picked,ready,scene,resting,visit,again}};
}
export function postTest(seed=2,name='传声鹤'){
  const g=guest(seed),{api:t,s,play,d,go,next}=g;
  const id=t.consorts()[1],label=t.actorName(id);
  d('redeem',name);const uid=s.inventory.at(-1).uid;
  go('liugong');d('visit',id);play();go('home');const start=saveText(g);
  const left=s.energy;
  stop(g,'letter',id,'ordinary','w00001');
  stop(g,'use',uid);
  d('letter',id,'ordinary',uid);
  const x=s.letters[0];
  assert.equal(s.energy,left-5);assert(!t.goods(uid));
  if(name==='双鲤笺'){
    assert(!x.burnt&&x.status==='pending');
    stop(g,'letter',id,'ordinary');next();
    assert(x.burnt&&!x.text.includes('问起居'));
  }else{
    assert.equal(x.due,s.turn);
    assert.equal(x.status,seed===1?'unanswered':'replied');
    play();stop(g,'letter',id,'ordinary');
  }
  const final=saveText(g);
  assert.deepEqual(t.Archive.rebuilt(final).session.letters,s.letters);
  const sent=JSON.stringify(x);next();
  assert.equal(JSON.stringify(x),sent);
  return {id,label,status:x.status,start,final};
}
function actualChance(){
  const seen={};
  for(const seed of [1,6,8,11,14,16,17,20,25,37,40]){
    const g=guest(seed),{api:t,s,go,play,d}=g;
    go('garden');
    const available=t.parkChance(s),random=s.random;
    assert.deepEqual(t.parkChance(s),available);
    assert.equal(s.random,random);
    d('explore');const q=s.scene;
    seen[q.story]=seed;
    if(q.story.startsWith('park.')){
      assert(available.some(x=>x.id===q.actor)&&s.visits[q.actor].last===s.turn);
      assert(!s.appointments.some(a=>a.actor===q.actor));
    }
    play();saveText(g);
  }
  assert(Object.keys(seen).length>=10);return seen;
}
function availability(){
  const g=guest(3),{s,api:t,d,play,go,next}=g;assert(!s.world.dowager);
  const id=t.consorts()[2];
  d('redeem','邂逅笺');const uid=s.inventory.at(-1).uid;
  stop(g,'parkPass',uid,'太后');d('parkPass',uid,id);
  go('liugong');d('visit',id);play();go('garden');
  assert(!t.parkGuest());assert(t.goods(uid));d('explore');
  assert.notEqual(s.scene.actor,id);play();assert(t.goods(uid));next();
  // 隔离测试中模拟退场，不写入验收档。
  assert.equal(t.parkGuest().id,id);
  t.exitCourt(id,'已故');t.releasePass(s);
  assert(t.goods(uid)&&!s.parkPass);
}
export function outing(){
  const run=familyTest(true),g=driver(run.s.seed,{family:4},extra),{d,api:t,s,go,play}=g;
  for(const step of run.history)d(...step);
  go('home');const h=t.heirMine()[0];
  if(s.protagonist.points<45||s.energy<15){g.next();g.income()}
  d('redeem','邂逅笺');const uid=s.inventory.at(-1).uid;
  const row=t.parkContacts().find(x=>x.child===h.id);assert(row);
  d('parkPass',uid,row.id);go('garden');const start=saveText(g),before=s.energy;
  d('explore');assert.equal(before-s.energy,15);assert(!t.goods(uid));
  assert.equal(t.heirFamilyOf(h).used.garden,s.turn);
  play();go('nursery');stop(g,'familyTime',h.id,'garden');
  const end=saveText(g);return {start,end};
}
if(direct(import.meta.url)){
  const dir=process.argv[2];if(dir)mkdirSync(dir,{recursive:true});
  const write=(name,b)=>{if(dir)writeFileSync(join(dir,name+'.json'),b)};
  for(const i of [0,1]){
    const {id,echo,files}=walkStory(i);
    for(const [n,b] of Object.entries(files))write('park-'+i+'-'+n,b);
    console.log(id,echo);
  }
  for(const name of ['传声鹤','双鲤笺'])for(const seed of [1,2]){
    const r=postTest(seed,name);console.log(name,seed,r.status);write(name+'-'+seed,r.start);
  }
  console.log(actualChance());availability();
  const child=outing();write('parent',child.start);write('parent-end',child.end);
}
