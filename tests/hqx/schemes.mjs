// 从正常选秀开始，每个分支都能在原始进度重放。测试不向游戏注入银钱、案卷、资质或证人。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {driver} from './driver.mjs';
import {splitCase} from './cases.mjs';
import {saveText} from './fixtures.mjs';
const extra='Archive,cityAccess,schemeSources,meetingPlace,affinity,planSigners,LAYOUT_RULES';
function refused(g,cmd,...args){
  const now=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(cmd,args,g.s.rev));
  assert.equal(JSON.stringify(g.s),now);
}
function same(g){
  const rebuilt=g.api.Archive.rebuilt(saveText(g)).session;
  const fields=x=>JSON.stringify([x.currentStats,x.cases,x.caseArchive,x.intel,x.evidence,x.plans,x.strikes,x.protagonist,x.rankProg,x.honors]);
  assert.equal(fields(rebuilt),fields(g.s));
}
export function firstPlan(seed,route='report'){
  const g=driver(seed,{family:4},extra),{api:t,s,d,play,income,next,go}=g;
  play();income();
  for(let i=0;i<14;i++){
    if(s.disputes.length)break;
    next();income();
  }
  const x=s.disputes[0];
  if(!x||x.b==='player'||route==='frame'&&t.cityAccess().reason)return;
  go('liugong');d('inquire',x.b);go('home');
  const clue=t.schemeSources().find(v=>v.key===x.key);
  if(!clue)return;
  assert.equal(Object.hasOwn(clue,'truth'),false);
  g.beforePlan=g.history.length;
  d('plan',route,x.key);
  const p=s.plans[0];
  assert(!t.schemeSources().some(v=>v.key===p.source));
  g.plan=p;g.x=x;
  return g;
}
export function collect(g,save=false){
  const {api:t,s,d,go,next,plan:p}=g;
  const parts=p.route==='frame'?['forge']:['book','copy'];
  const where={book:'palaceOffice',copy:t.OFFENCES[p.topic].place,forge:'blackMarket'};
  for(const piece of parts){
    if(p.status!=='draft')return;
    go(where[piece]);d('prepare',p.id,piece);
    if(p.delays?.[piece]!=null){
      if(save)refused(g,'prepare',p.id,piece);
      next();if(p.status!=='draft')return;
      go(where[piece]);d('prepare',p.id,piece);
    }
    assert(p.proof.includes(piece)||piece==='forge'&&p.forged);
    if(save)refused(g,'prepare',p.id,piece);
  }
  go('home');
  if(p.turn===s.turn){
    if(save)refused(g,'launch',p.id,'send');
    next();
  }
}
export function carry(g,save=false){
  const {api:t,s,d,go,next,plan:p}=g;
  if(p.status!=='draft')return;
  go(p.route==='bargain'?'liugong':'palaceOffice');
  if(save)g.beforeSend=saveText(g);
  d('launch',p.id,'send');
  assert(p.due>s.turn);
  if(save){refused(g,'launch',p.id,'send');refused(g,'launch',p.id,'drop');same(g)}
  while(s.turn<p.due){next();if(s.turn<p.due)assert.equal(p.received,undefined)}
  if(save){
    assert(!['pending','draft'].includes(p.status));
    refused(g,'plan',p.route,p.source);
    refused(g,'launch',p.id,'send');
    same(g);
    assert(!t.schemeSources().some(x=>x.key===p.source));
  }
}
export function counsel(){
  const found=splitCase();
  const g=driver(found.seed,{},extra);
  for(const move of found.archive)g.d(...move);
  g.found=found;
  return g;
}
export function authority(){
  const g=counsel(),{d,go,next,api:t,s,found,play}=g;
  go('palaceOffice');d('respond',found.id,'submitted');
  while(s.turn<found.due)next();
  assert(s.provedForgery&&!t.auditAuthority());
  go(t.meetingPlace('皇帝'));d('visit','皇帝');play(null,()=>true);
  d('interact','office');play();go('home');
  assert(t.auditAuthority());
  for(let i=0;i<100;i++){
    const c=s.cases.find(v=>v.filed&&!v.closed&&v.target!=='player');
    if(c){
      go('palaceOffice');g.hearing=c;return g;
    }
    g.income();next();
  }
  assert.fail('掌印后未找到可由自己审理的案子');
}


export function afterAppeal(answer=true,keep=false){
  const g=counsel(),{d,go,s,api:t,next,found:c}=g;
  const choice=()=>t.schemeSources().some(x=>x.key===c.id);
  assert(!choice());
  go('palaceOffice');
  if(answer)d('respond',c.id,'submitted');
  while(s.turn<c.due)next();
  const original=()=>t.currentViews().find(v=>v.id===c.id);
  assert(!s.cases.some(row=>row.id===c.id));
  assert.equal(choice(),!answer);
  go('home');
  if(answer){
    refused(g,'plan','report',c.id);
    assert(original().reprimanded);
    return original().notes.at(-1).text;
  }
  assert.equal(original().fine,6);
  if(keep)g.lost=saveText(g);
  d('plan','report',c.id);
  g.plan=s.plans[0];collect(g,true);
  assert(g.plan.fromCase&&g.plan.proof.length===3);
  carry(g,true);
  assert.equal(g.plan.status,'得手');assert(original().reprimanded&&g.plan.appeal.done);
  assert.equal(original().notes.filter(x=>x.source==='复查').length,1);
  assert.equal(g.plan.appeal.paid,6);
  const r=s.rulings[c.id];
  assert.equal(r.reversed,g.plan.appeal.done);
  assert.equal(r.id,c.target);
  assert.deepEqual([r.loss.repute,r.loss.silver,r.loss.favor,r.loss.fear],[10,6,6,3]);
  assert(s.provedForgery);
  assert(!choice());refused(g,'plan','report',c.id);
  const n=original().notes.length;
  next();assert.equal(original().notes.length,n);same(g);
  return keep?g:g.plan.result;
}
export function judge(decision,keep=false,submit=false){
  const g=authority(),{s,api:t,hearing:c,d,go,next,play}=g;
  assert(t.auditAuthority());
  const id=c.id;
  refused(g,'hearing',id,decision);
  if(keep)g.summon=saveText(g);
  d('hearing',id,'summon');play();refused(g,'hearing',id,'summon');
  refused(g,'hearing',id,'verify');
  go(t.OFFENCES[c.topic].place);d('trace',id,'copy');
  go('palaceOffice');
  if(submit)d('respond',id,'submitted');
  if(keep)g.beforeRule=saveText(g);
  d('hearing',id,decision);
  refused(g,'hearing',id,'wait');
  while(s.turn<c.next)next();
  const v=t.currentViews().find(v=>v.id===id);
  assert.equal(v.status,'已结');
  assert.equal(v.judge,decision);
  if(decision==='verify')assert(t.auditAuthority()&&s.heardTruth);
  if(decision==='wait')assert(t.auditAuthority()&&!s.heardTruth);
  if(decision==='bury')assert(!t.auditAuthority()&&v.notes.some(x=>x.source==='覆核')||c.result==='搁置');
  refused(g,'hearing',id,'summon');same(g);
  return keep?g:{id:v.id,decision,result:c.result,office:!!t.auditAuthority(),truth:!!s.heardTruth};
}
export function consolidate(seed){
  const g=firstPlan(seed),{s,api:t,d,plan:p,next,go}=g;
  collect(g,true);
  if(seed===3){
    for(let i=0;i<12&&p.status==='draft';i++)next();
    assert.equal(p.status,'并案');
    const c=s.cases.find(c=>c.id===p.caseId);
    assert(c.filed&&c.cause===p.source);
    assert.deepEqual(Array.from(c.view.proof),['book','copy']);
    go('palaceOffice');refused(g,'launch',p.id,'send');
    d('respond',c.id,'submitted');refused(g,'respond',c.id,'submitted');
    while(s.turn<c.next)next();
    assert.equal(t.currentViews().filter(v=>v.id===c.id).length,1);
  }else{
    const c=s.cases.find(c=>c.cause===p.source);
    assert(c&&!c.view&&!c.filed);carry(g,true);
    assert.equal(c.result,'并案');
    assert(!t.currentViews().find(v=>v.id===c.id),'幕后人物没有公开，不能列入案卷');
  }
  assert(!t.schemeSources().some(x=>x.key===p.source));
  refused(g,'plan','report',p.source);
  same(g);return p.result;
}
export function schemeTests(dir){
  const results={};
  function store(name,text){
    if(dir){mkdirSync(dir,{recursive:true});writeFileSync(join(dir,name+'.json'),text)}
  }
  for(const [seed,route,status,strikes] of [[1,'report','得手',0],[1,'bargain','得手',0],[2,'frame','得手',0],
    [11,'report','未成',1],[11,'bargain','未成',0],[11,'frame','未成',1]]){
    const g=firstPlan(seed,route),{s,plan:p,d,go,next}=g;
    refused(g,'prepare',p.id,'copy');
    refused(g,'plan',route,p.source);
    collect(g,true);carry(g,true);
    assert.equal(p.status,status);
    assert.equal(s.strikes,strikes);
    assert.equal(p.received||0,(route==='bargain'&&status==='得手')?6:0);
    if(status==='得手')store('scheme-'+route,g.beforeSend);
    results[seed+'-'+route]=p.result;
  }
  const g=firstPlan(1);
  g.d('launch',g.plan.id,'drop');
  refused(g,'plan','report',g.plan.source);refused(g,'launch',g.plan.id,'drop');same(g);
  results.priority=consolidate(41);results.join=consolidate(3);
  results.once=afterAppeal(true);
  const a=afterAppeal(false,true);
  results.appeal=a.plan.result;store('appeal-clue',a.lost);store('appeal-file',a.beforeSend);
  const j=judge('verify',true);
  store('tribunal',j.summon);store('seal',j.beforeRule);
  results.judgment=['wait','bury'].map(x=>judge(x));
  results.override=judge('bury',false,true);
  assert(!results.override.office);
  return results;
}
if(direct(import.meta.url))console.log(schemeTests(process.argv[2]));
