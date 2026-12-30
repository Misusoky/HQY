// 自然长局检查册命窗口与封册，另以隔离副本测满额、连案、免罚和平反边界。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {growthExtras,checkRoster,healthcare} from './lifespan.mjs';
const more=growthExtras+',rankWindowAt,xunSerial,npcLifeRankReview,npcAdvancement,courtStanding,courtVacant,rankPromotionRungs,penalty,recordRuling,rulingSnapshot,remedy';
export function followCourt(seed,fast){
  const g=driver(seed,{emperor:seed%10,family:seed%6},more),{s,api:t,next,income,play,d}=g;
  play();if(fast)d('pace',true);
  let promotions=0,demotions=0,blocked=0;
  const months=new Set(),win=new Set();
  for(let i=0;i<123&&!s.butterflyEnd;i++){
    income();healthcare(g);
    const previous=Object.fromEntries(t.consorts().map(id=>[id,s.npcs[id].rank]));
    next();
    const w=t.rankWindowAt(t.xunSerial(s.time));
    for(const id of t.consorts()){
      const n=s.npcs[id],a=n.lifeArc;
      if(!previous[id]||previous[id]===n.rank)continue;
      assert.equal(a.rankTurn,s.turn);
      if(t.courtStanding(previous[id])>t.courtStanding(n.rank)){
        assert.equal(a.lastCensure,s.turn);
        demotions++;continue;
      }
      assert(w.open&&[3,6,9,12].includes(w.month)&&!win.has(s.turn));
      win.add(s.turn);months.add(w.month);promotions++;
      assert.equal(a.previousTitle.length>0,true);
      assert.equal(s.turn-(a.lastCensure??-99)>=6,true);
      assert.equal(a.fearAfterPromotion,n.fear);
      assert(!s.cases.some(c=>!c.closed&&(c.by===id||c.target===id)));
    }
    for(const c of s.cases)for(const id of [c.by,c.target]){
      if(id==='player'||c.closed)continue;
      assert(!t.npcAdvancement(s,id));blocked++;
    }
    if(w.open){
      const snap=JSON.stringify(s);
      t.npcLifeRankReview();assert.equal(JSON.stringify(s),snap);
      checkRoster(s,t);
    }
  }
  saveText(g);
  return {seed,fast,promotions,demotions,blocked,months:[...months].sort((a,b)=>a-b)};
}
export function boundary(){
  // 晋位时，满一阶依然耗用足额的实绩。未决的宫务和同一旬的功绩均不得充数。
  const g=driver(1,{},more),{s,api:t}=g;g.play();
  const id=t.consorts().find(id=>t.rankTitleOf(s.npcs[id].rank)==='常在');
  const n=s.npcs[id],a=n.lifeArc;
  s.turn=30;n.fear=0;n.favor=0;n.child=false;
  assert(!t.npcAdvancement(s,id));
  a.credits=[{turn:s.turn,reason:'试验',arc:'r'}];
  assert(!t.npcAdvancement(s,id));
  s.turn++;assert.equal(t.npcAdvancement(s,id).score,1);
  const cap=s.courtTable.从六品.cap;
  s.courtTable.从六品.cap=t.courtCount(s,'从六品')||1;
  const other=t.consorts().find(x=>x!==id&&t.rankTitleOf(s.npcs[x].rank)==='答应');
  const x=s.npcs[other],old=x.rank;
  if(t.courtVacant(s,'宝林'))x.rank='从六品 宝林';
  assert(!t.courtVacant(s,'宝林'));
  assert(!t.npcAdvancement(s,id));
  n.favor=100;
  assert.equal(t.npcAdvancement(s,id).dest,'美人');
  s.courtTable.从六品.cap=cap;x.rank=old;
  s.plans.push({target:id,status:'pending',route:'report'});
  assert(!t.npcAdvancement(s,id));s.plans.pop();
  s.time.month=4;
  const fine=ref=>{t.penalty(id,'actual',1,'查实',ref);t.npcLifeRankReview()};
  const held=n.rank;fine('test-1');assert.equal(n.rank,held);
  s.turn+=1;fine('test-2');assert.equal(n.rank,held);
  s.turn+=13;fine('test-3');assert.equal(n.rank,held);
  s.turn+=3;fine('test-4');assert(t.courtStanding(n.rank)<t.courtStanding(held));
  assert.equal(a.censures.length,0);assert.equal(a.credits.length,0);
  return {from:held,to:n.rank};
}
export function redress(victim){
  const g=driver(1,{},more),{s,api:t}=g;g.play();s.turn=8;
  const id=victim==='player'?victim:t.consorts().at(-1);
  const v=id==='player'?s.protagonist:s.npcs[id];
  v.silver=2;
  if(id==='player'){v.attributes.忌惮=1;s.relationships.皇帝.value=-98}
  else{v.fear=1;v.favor=2;v.repute=3}
  const before=t.rulingSnapshot(s,id);
  const by=t.consorts()[1],c={id:'sample',target:id,by,view:{}};
  t.penalty(id,'unproven',6,'误判',c.id);t.recordRuling(s,c,before);
  assert.equal(v.silver,0);assert.equal(c.view.fine,2);
  const p={source:c.id,target:by,fromCase:true,route:'report',truth:true,appeal:{claim:c.id,owner:id,paid:2}};
  s.turn++;
  const after=t.remedy(s,p);
  assert(after.includes('2两'));assert.deepEqual(t.rulingSnapshot(s,id),before);
  const prev=JSON.stringify(s);t.remedy(s,p);assert.equal(JSON.stringify(s),prev);
  return before;
}
if(direct(import.meta.url)){
  console.log(boundary(),redress('player'),redress('consort'));
  const sample=[1,57,682,1412].map((v,i)=>followCourt(v,i%2===0));
  console.log(sample);assert.deepEqual(new Set(sample.flatMap(r=>r.months)),new Set([3,6,9,12]));
}
