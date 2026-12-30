import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const extra='Archive,chamberIntelCurrent,chamberIntelCanAct,CHAMBER_INTEL,affinity';
function rejects(g,cmd,...args){
  const prev=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(cmd,args,g.s.rev));
  assert.equal(JSON.stringify(g.s),prev);
}
export function chiefVisit(seed){
  const g=driver(seed,{},extra);
  g.play();g.income();g.go('palaceOffice');
  return g;
}
export function chiefOffer(g,cost=20){
  const {d,play,s}=g,chief=s.chief,n=s.npcs[chief];
  d('visit',chief);play(null,()=>true);
  const before=s.protagonist.silver,hand=n.silver||0;
  rejects(g,'interact','job',g.api.consorts()[0]);
  rejects(g,'interact','silver',7);
  if(before<cost){
    rejects(g,'interact','silver',cost);play();return '';
  }
  d('interact','silver',cost);
  const taken=s.protagonist.silver<before;
  assert.equal(s.protagonist.silver,before-(taken?cost:0));
  assert.equal(n.silver||0,hand+(taken?cost:0));
  play(null,()=>true);
  rejects(g,'interact','silver',5);play();
  return taken?'收下':'推辞';
}
export function ready(seed){
  const g=chiefVisit(seed),{api:t,s,income,go,next}=g;
  const replied=[];
  for(let turn=0;turn<48;turn++){
    if(s.pregnancy?.confirmed)rejects(g,'intercept');
    if(t.chamberIntelCanAct())return {g,replied};
    if(t.affinity(s.chief)<t.CHAMBER_INTEL.chiefBond){
      income();go('palaceOffice');
      replied.push(chiefOffer(g,s.protagonist.silver>=20?20:5));
    }
    next();
  }
  throw Error('未收到御前递话 '+seed);
}
export function runChief(seed){
  const {g,replied}=ready(seed),{api:t,s,d,play}=g,info=t.chamberIntelCurrent();
  const energy=s.energy,friend=t.affinity(info.target),when=s.turn,raw=saveText(g);
  assert(s.reports[0].entries.some(row=>row.source.endsWith('翻牌')));
  assert(!s.chronicle.some(row=>row.text.includes('私下递来话')));
  d('intercept');rejects(g,'intercept');rejects(g,'passNote');rejects(g,'intent','avoid');
  const sent=saveText(g);
  const rebuilt=t.Archive.rebuilt(sent).session;
  assert.deepEqual(rebuilt.chamberIntel,s.chamberIntel);
  assert.equal(s.energy,energy-t.CHAMBER_INTEL.cost);
  assert.equal(t.affinity(info.target),friend-t.CHAMBER_INTEL.bondLoss);
  const win=info.win;
  d('rest');
  if(win){
    assert.equal(s.scene.mode,'summon');play(null,()=>true);
    assert.equal(t.affinity(info.target),friend-t.CHAMBER_INTEL.bondLoss-t.CHAMBER_INTEL.successLoss);
    d('nightDecision','declined');
    assert(!s.pregnancy);
  }else assert.equal(s.bedchamber.last.who,info.target);
  play();
  assert.equal(s.turn,when+1);
  const row=s.reports[0].entries.filter(r=>r.source==='御前私信');
  assert.equal(row.length,1);assert.equal(row[0].text.includes('传了你'),win);
  const restored=t.Archive.rebuilt(saveText(g)).session;
  assert.deepEqual(restored.reports,s.reports);
  const {g:other}=ready(seed);
  assert.equal(saveText(other),raw);
  other.d('passNote');rejects(other,'intercept');rejects(other,'passNote');
  assert.equal(other.s.energy,energy);assert.equal(other.api.affinity(info.target),friend);
  other.next();assert.equal(other.s.bedchamber.last.who,info.target);
  assert(!other.s.reports[0].entries.some(m=>m.source==='御前私信'));
  return {seed,chief:s.chief,win,refused:replied.includes('推辞'),turn:when,raw,sent};
}
if(direct(import.meta.url)){
  const {toCN}=driver(100,{},'toCN').api;
  assert.deepEqual([1,10,11,20,21,29,30,50,52].map(toCN),['一','十','十一','二十','二十一','二十九','三十','五十','五十二']);
  const dir=process.argv[2];
  if(dir)mkdirSync(dir,{recursive:true});
  const report=[],names=new Set(),seen=new Set();
  for(let i=1;i<=28;i++){
    const {raw,sent,...v}=runChief(i);report.push(v);
    names.add(v.chief);seen.add(v.refused);
    const file=v.win?'change':'keep';
    if(dir&&!report.slice(0,-1).some(z=>z.win===v.win)){
      writeFileSync(join(dir,'chief-'+file+'.json'),raw);
      writeFileSync(join(dir,'chief-'+file+'-sent.json'),sent);
    }
    if(i>=10&&names.size===5&&report.some(v=>v.win)&&report.some(v=>!v.win))break;
  }
  assert.equal(names.size,5);assert.equal(seen.size,2);assert.equal(new Set(report.map(v=>v.win)).size,2);
  console.log(report);
}
