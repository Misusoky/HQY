import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {royal} from './routes.mjs';
import {saveText} from './fixtures.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const extra='Archive,feastCandidates,feastQualified,feastDelegationOffered,feastName,feastJob,feastHolder,feastRenewal,canPlanBanquet,FEAST_ME,FEAST_CLERK,FEAST_OFFICE,affinity,meetingPlace,mlFavor,demote,exitCourt,xunSerial,longBuffState';
function reject(g,cmd,...args){
  const before=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(cmd,args,g.s.rev));
  assert.equal(JSON.stringify(g.api.s),before);
}
function checked(g){
  const raw=saveText(g),r=g.api.Archive.rebuilt(raw).session;
  for(const k of ['feastOffice','rankProg','protagonist','palaceOffice','lastFestSerial','energy','relationships'])
    assert.deepEqual(r[k],g.s[k],k);
  return raw;
}
export function banquetStart(close=true){
  const g=driver(1,{},extra),{s,api:t,go,play,next,d,income}=g;
  play();const [queen,a,b]=t.consorts();
  while(s.turn<10){
    income();
    if(close)for(const v of [queen,a,b]){
      if(!t.meetingPlace(v)||s.energy<28)continue;
      go('liugong');
      const c=t.candidates('visit',v).find(x=>x.id.startsWith('court.'+s.npcs[v].part+'.'));
      if(c)d('visit',v,c.id);else d('visit',v);play();
    }
    next();
  }
  assert(t.feastDelegationOffered()&&t.canPlanBanquet());
  const serial=t.xunSerial(s.time);
  assert.equal(!!t.auditAuthority(),close);
  go('palaceOffice');
  return Object.assign(g,{a,b,serial});
}
export function banquetSenior(){
  const g=royal(),r=driver(g.s.seed,g.s.profile,extra);
  for(const m of g.history){
    r.d(...m);
    if(!r.s.scene&&r.api.feastQualified(r.api.FEAST_ME)&&r.api.canPlanBanquet()){
      r.go('palaceOffice');
      return Object.assign(r,{serial:r.api.xunSerial(r.s.time)});
    }
  }
  assert.fail('未达留任门槛');
}
export function banquetPath(mode='rescue',keep=false){
  const senior=['keep','return','delay','demote'].includes(mode);
  const g=senior?banquetSenior():banquetStart(mode!=='refuse');
  const {api:t,s,d,serial,a,b,play,next,go}=g;
  const raw=keep?checked(g):null;
  const money=s.protagonist.silver,merit=s.rankProg.merit,random=s.random;
  for(let i=0;i<5;i++){assert(t.canPlanBanquet());t.feastCandidates();t.feastDelegationOffered()}
  assert.equal(s.random,random);
  reject(g,'feastDuty',serial-1,'lead',a);reject(g,'feastDuty',serial,'keep');
  const style=['resign','direct'].includes(mode)?'music':senior?'thrift':'seats';
  if(mode==='pass')d('feastDuty',serial,'pass');
  else d('feastPlan',style);
  assert.equal(s.protagonist.silver,money-(style==='music'?6:0));
  reject(g,'feastPlan','music');
  const duty=(k,id)=>id?d('feastDuty',serial,k,id):d('feastDuty',serial,k);
  const j=t.feastJob();
  if(mode==='pass')assert.equal(j.host,a);
  if(!senior&&mode!=='pass'&&mode!=='direct'){
    duty('lead',a);reject(g,'feastDuty',serial,'second',a);
    if(mode==='refuse'){
      assert(j.refused.includes(a));assert.equal(j.lead,t.FEAST_CLERK);
      reject(g,'feastDuty',serial,'lead',a);
    }else{
      assert.equal(j.lead,a);
      duty('second',b);assert.equal(j.second,b);
      if(mode==='noSeat')duty('standard');
      if(mode==='noHelp')duty('dismiss');
      if(mode==='exit')t.exitCourt(b,'离宫');
      if(mode==='resign'){
        d('office','resign');assert.equal(j.host,t.FEAST_OFFICE);assert(!t.auditAuthority());
        assert(!j.second&&j.lead===t.FEAST_CLERK);
        reject(g,'feastDuty',serial,'lead',a);
      }
    }
  }
  if(mode==='demote'){
    assert(t.auditAuthority());
    t.demote('答应');
    assert.equal(j.host,t.FEAST_OFFICE);
  }
  const before=keep?checked(g):null;
  const charge=t.mlFavor(s),buff=t.longBuffState().tong||0;
  go('home');
  const enter=keep?checked(g):null;
  if(mode==='miss')next();
  else d('feast');
  const last=s.feastOffice.last;
  const result=last.result;
  assert(!t.feastJob());
  if(['noSeat','noHelp','exit'].includes(mode)){
    assert(!last.credit.length);
    assert(last.blame.includes(a)&&last.blame.includes(t.FEAST_ME));
    assert.equal(t.mlFavor(s),charge-2);
  }else if(mode==='rescue'){
    assert(last.rescued);assert.deepEqual(last.credit,[b]);
    assert(t.PalaceBonds.pair(s,a,b).events.some(e=>e.kind==='补位'&&e.by===b));
    assert(s.npcs[b].lifeArc.credits.some(e=>e.arc==='banquet/'+serial));
  }else if(mode==='miss'){
    assert(last.missed&&s.reports[0].entries.some(x=>x.text.includes('代为收拾')));
  }else if(mode==='direct')assert.equal(t.mlFavor(s),charge+2+Number(buff<5));
  if(mode==='resign')assert.equal(t.mlFavor(s),charge);
  if(mode==='pass')assert(!last.credit.length&&last.blame.includes(a));
  const gained=last.credit.length&&last.host===t.FEAST_ME?1:0;
  assert.equal(s.rankProg.merit,merit+gained,mode);
  play();
  reject(g,'feast');
  if(keep)g.finished=checked(g);
  if(senior&&mode!=='demote'){
    assert(t.feastRenewal());
    if(mode!=='delay'){
      duty(mode);assert(!t.feastRenewal());
      assert.equal(t.feastHolder(),mode==='keep'?t.FEAST_ME:t.FEAST_OFFICE);
      reject(g,'feastDuty',serial,'keep');
    }
    next();assert(!last.offer);
    if(mode==='keep'){
      for(let i=0;i<20&&!t.feastJob();i++)next();
      assert.equal(t.feastJob()?.host,t.FEAST_ME);
    }
  }
  if(!['exit','demote'].includes(mode))checked(g);
  reject(g,'feastDuty',serial,'second',b);
  return {g,raw,before,enter,result,gained};
}
export function banquetTests(dir){
  const modes=['refuse','pass','direct','rescue','noSeat','noHelp','exit','resign','miss','demote','keep','delay','return'];
  const results={};
  for(const mode of modes){
    const exp=dir&&['rescue','resign','noSeat','keep'].includes(mode);
    const {g,raw,before,enter,result,gained}=banquetPath(mode,exp);
    results[mode]={gained,result};
    if(exp){
      mkdirSync(dir,{recursive:true});
      for(const [key,data] of Object.entries({raw,before,enter,after:g.finished}))writeFileSync(join(dir,'banquet-'+mode+'-'+key+'.json'),data);
    }
  }
  return results;
}
if(direct(import.meta.url))console.log(banquetTests(process.argv[2]));
