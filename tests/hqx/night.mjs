import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const extras='Archive,goods,touchChoices,nightSummonAllowed,chamberAdults,canShareEvening,xunSerial';
function saved(g,dir,name){
  const b=saveText(g);
  if(dir){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,name+'.json'),b)}
}
function stops(g,cmd,...args){
  const {api}=g,prev=JSON.stringify(api.s);
  assert.throws(()=>api.perform(cmd,args,api.s.rev));
  assert.equal(prev,JSON.stringify(api.s));
}
export function evening(seed,persona=0){
  const g=driver(seed,{emperor:persona},extras);
  g.play();
  const {s,d,play}=g;
  for(let i=0;i<12;i++){
    g.income();
    if(g.api.nightSummonAllowed(s))d('intent','strive');
    d('rest');play(null,()=>true);
    if(s.scene?.mode==='summon')return g;
  }
  return null;
}
export function nightCheck(dir){
  const proof={},types=new Set();
  for(let k=0;k<120;k++){
    const g=evening(k+3,k%10);
    if(!g)continue;
    const {s,d,play,api:t}=g;
    const menu=()=>play(null,()=>true);
    const night=()=>t.chamberCurrent();
    const start=s.turn;
    assert(s.world.emperor.age>=18&&s.protagonist.age>=18);
    stops(g,'nightDecision','shared');
    stops(g,'interact','offer','w2');
    if(!proof.refuse){
      saved(g,dir,'invite');
      d('nightDecision','declined');
      assert.equal(s.turn,start+1);assert.equal(s.bedchamber.last.kind,'declined');assert(!s.pregnancy);play();
      proof.refuse=k+3;continue;
    }
    d('nightDecision','meet');menu();
    types.add(s.emperorType);
    assert(s.scene.mode==='night'&&s.scene.step==='menu');
    assert(!s.pregnancy);
    if(!t.canShareEvening(s.scene)){
      stops(g,'nightDecision','shared');stops(g,'interact','offer','w2');
      stops(g,'nightDecision','hand');
      proof.imperial=k+3;
      d('nightDecision','separate');assert(!s.pregnancy);play();
      continue;
    }
    if(!proof.perform){
      saved(g,dir,'evening');
      stops(g,'interact','invite','garden');stops(g,'interact','chess');
      stops(g,'interact','office');stops(g,'interact','stance','join');stops(g,'interact','pass');
      const energy=s.energy;
      d('interact','perform','琴');menu();
      assert(s.energy<energy);
      stops(g,'interact','perform','书');
      d('interact','offer','w2');menu();
      const gift=t.goods('w2').count===1;
      stops(g,'interact','offer','w2');
      assert.equal(gift,!!s.lastGift?.皇帝);
      assert.equal(gift,!!s.npcs.皇帝.inventory?.find(it=>it.name==='素缎帕子'));
      proof.perform=k+3;
    }
    let prior=t.mlFavor(s),priorBuff=0;
    const rest=verb=>{prior=t.mlFavor(s);priorBuff=s.longBuff?.xun===t.xunSerial(s.time)?s.longBuff.tong:0;d('nightDecision',verb)};
    stops(g,'nightDecision','accept');
    stops(g,'nightDecision','kiss');
    if(!proof.pause){
      d('nightDecision','hesitate');menu();proof.pause=k+3;
      stops(g,'nightDecision','shared');stops(g,'nightDecision','hand');stops(g,'interact','offer','w2');
      rest('separate');
    }else if(!proof.touch||!proof.declineTouch){
      d('nightDecision','hand');menu();
      stops(g,'nightDecision','shared');
      if(t.chamberOffer(night())){
        d('nightDecision','accept');menu();
        stops(g,'nightDecision','accept');stops(g,'nightDecision','hand');
        assert.equal(night().events[0].result,'mutual');
        rest('shared');proof.touch=k+3;
      }else{
        stops(g,'nightDecision','accept');stops(g,'nightDecision','hug');
        rest('separate');proof.declineTouch=k+3;
      }
    }else rest('shared');
    const last=s.bedchamber.last;
    assert.equal(s.bedchamber.log.filter(x=>x.turn===start).length,1);
    if(last.kind==='me'){
      assert(s.mainLine.id==='tong'&&s.longBuff.xun===t.xunSerial(s.time));
      const added=s.longBuff.tong-priorBuff;
      assert(added===0||added===1);assert(s.longBuff.tong<=5);
      assert([2,3].includes(last.favor-added)||t.mlFavor(s)>=100);
      assert.equal(t.mlFavor(s),prior+last.favor);
      assert(s.honors.firstNight);
    }else{
      assert.equal(last.kind,'company');assert(!s.pregnancy);
      assert.equal(t.mlFavor(s),prior);
    }
    stops(g,'nightDecision','shared');stops(g,'rest');
    const replay=t.Archive.rebuilt(saveText(g)).session;
    assert.deepEqual(replay.bedchamber,s.bedchamber);
    play();
    assert.equal(s.turn,start+1);
    if(types.size===10&&proof.touch&&proof.declineTouch&&proof.imperial)break;
  }
  const g=evening(4);
  assert(g);
  const {s,api:t}=g;
  for(const x of [s.protagonist,s.world.emperor,s.npcs.皇帝]){
    const a=x.age;x.age=17;
    assert(!t.chamberAdults(s)&&!t.nightSummonAllowed(s));stops(g,'nightDecision','meet');
    x.age=a;
  }
  assert(types.size===10&&proof.touch&&proof.declineTouch&&proof.imperial);
  return {personalities:types.size,...proof};
}
if(direct(import.meta.url))console.log(nightCheck(process.argv[2]));
