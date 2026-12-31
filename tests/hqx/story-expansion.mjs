import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox,example} from './harness.mjs';
import {driver} from './driver.mjs';

const t=sandbox('Archive,Stories,candidates,shownOptions,eligible,marketHash,consortHonorific');
const ids=[...t.Stories.values()].filter(d=>d.pack===2);
assert.equal(ids.length,120);
assert.equal(ids.reduce((n,d)=>n+d.choices.length,0),240);
const expected={visit:71,night:15,morning:5,garden:5,library:5,kitchen:4,polo:4,hospital:4,qushui:2,palaceOffice:2,studio:1,liugong:2};
const actual=Object.fromEntries([...new Set(ids.map(d=>d.place))].map(k=>[k,ids.filter(d=>d.place===k).length]));
assert.deepEqual(actual,expected);

for(let persona=0;persona<10;persona++){
  const s=t.beginRun(4000+persona,{...example,emperor:persona});
  for(const [affinity,heart,tier] of [[0,0,'early'],[60,50,'close']]){
    s.relationships['皇帝'].value=affinity;s.emperor.intimacy=heart;
    assert(t.candidates('visit','皇帝',s).some(d=>d.pack===2&&d.persona===persona),persona+' '+tier+' 未有新增御前剧情');
    assert(t.candidates('night','皇帝',s).some(d=>d.pack===2&&d.persona===persona),persona+' '+tier+' 未有新增夜话');
    assert(!t.candidates('night','皇帝',s).some(d=>d.id.startsWith('nightx.morning')));
  }
  for(const loc of ['garden','library','kitchen','polo','hospital','qushui','palaceOffice','studio','liugong']){
    // Exploring passes the current maid as cast; use every month to cover seasonally restricted entries.
    let found=false;
    for(let month=1;month<=12;month++){s.time.month=month;s.at=loc;if(t.candidates(loc,s.maid,s).some(d=>d.id.startsWith('placex.')))found=true}
    assert(found,'地点没有可用剧情：'+loc);
  }
  s.storyPackAt=s.rev+1;
  assert(!t.candidates('visit','皇帝',s).some(d=>d.pack===2));
  assert(!t.candidates('morning','皇帝',s).some(d=>d.pack===2));
}

// Existing replay arrives at precisely the original open choice, and subsequent export
// records the activation boundary without altering the historical action list.
const legacy=readFileSync(new URL('./fixtures/attire-crossing-loom.json',import.meta.url),'utf8');
const old=JSON.parse(legacy);
t.Archive.resume(legacy);
const q=structuredClone(t.s.scene),before=t.Archive.parse(t.Archive.exportText());
assert.equal(t.s.storyPackAt,old.moves.length);
assert.equal(t.Archive.exportText(),legacy);
assert.deepEqual(before.moves,old.moves);
assert.equal(q.story,old.summary.story);
t.Archive.play('choose',[0]);
const extended=t.Archive.exportText(),snapshot=structuredClone(t.s);
assert.equal(t.Archive.parse(extended).storyPackAt,old.moves.length);
t.Archive.resume(extended);
assert.deepEqual(t.s,snapshot);

// A naturally reached post-rest choice is saved before clicking, reloaded, played,
// and replayed again. No second night or duplicate turn may be settled.
let reached=0,midSave;
for(let seed=4100;seed<4130&&!midSave;seed++){
 const g=driver(seed,{emperor:seed%10},'Archive,meetingPlace,meetingCost,courtDetained,affinity,nightSummonAllowed',{
   after(s){if(!midSave&&s.scene?.mode==='morning'&&s.scene.step==='pick'&&s.scene.story?.startsWith('nightx.morning')){
      midSave=g.api.Archive.encode(s,g.history);reached++;
   }}
 });
 g.play();
 for(let n=0;n<90&&!midSave&&!g.s.butterflyEnd;n++){
    const {s,api,d,go,play}=g;g.income();
    if(api.meetingPlace('皇帝')&&!api.courtDetained(s)&&s.energy>=api.meetingCost('皇帝')+5){go('yangxin');d('visit','皇帝');play()}
    go('home');if(api.nightSummonAllowed(s))d('intent','strive');
    d('rest');play();
 }
}
assert(midSave,'没有实际走到新增次晨剧情');
t.Archive.resume(midSave);assert.equal(t.s.scene.mode,'morning');assert.equal(t.s.scene.step,'pick');
assert.equal(t.s.bedchamber.last.kind,'me');
const turn=t.s.turn,story=t.s.scene.story,history=t.s.bedchamber.log.length;
t.Archive.play('choose',[0]);assert.equal(t.s.events[story].choice,0);
let snap=t.Archive.exportText();t.Archive.resume(snap);
assert.equal(t.s.bedchamber.log.length,history);
while(t.s.scene&&t.s.turn===turn)t.Archive.play('page');
assert.equal(t.s.turn,turn+1);assert.equal(t.s.events[story].count,1);
const completed=t.Archive.exportText();t.Archive.resume(completed);assert.equal(t.s.events[story].count,1);
if(process.env.HQX_MORNING_SAVE){
 const {writeFileSync}=await import('node:fs');writeFileSync(process.env.HQX_MORNING_SAVE,midSave);
}
console.log('120剧情，240选项；10帝设两阶段与9地点；旧档中途选择及真实次晨回放通过',reached);
