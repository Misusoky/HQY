// 仅靠正常推进取得同一案件的具名、答辩、覆核三个节点，案主独立消费，不占玩家的证物栏。
import {strict as assert} from 'node:assert';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {growthExtras,healthcare} from './lifespan.mjs';
import {saveText} from './fixtures.mjs';

export const trials={
  wait:[1,6,'a4','等候'],contest:[1,56,'a58','请和'],office:[1,87,'a102','调据'],
  self:[3,21,'a24','调据'],help:[3,51,'a45','托人'],refuse:[4,58,'a55','托人'],refund:[5,31,'a33','请和']
};
export function defenceTrial(key){
  const [seed,turn,id,act]=trials[key];
  const g=driver(seed,{},growthExtras+',answerCharge,Flow'),{s,api:t,play,next,income}=g;
  play();
  while(s.turn<turn){income();healthcare(g);next()}
  income();healthcare(g);
  const c=s.cases.find(x=>x.id===id);
  assert(c?.filed===turn&&c.step===3&&!c.answer&&!c.view.proof.length);
  const title=t.OFFENCES[c.topic],target=t.actorName(c.target),by=t.actorName(c.by),before=saveText(g);
  const visible=()=>t.currentViews().find(v=>v.id===id);
  const proof=()=>{assert(!s.evidence.some(x=>x.id===id));assert.deepEqual(visible().proof,[])};
  const replay=()=>{
    const raw=saveText(g),b=t.Archive.rebuilt(raw).session;
    for(const k of ['npcs','cases','caseArchive','random','currentStats','evidence'])assert.deepEqual(b[k],s[k],k);
    return raw;
  };
  const idle=JSON.stringify(s);t.answerCharge(c);assert.equal(JSON.stringify(s),idle);
  next();assert.equal(c.answer?.action,act);proof();
  const a=c.answer,now=JSON.stringify(s);
  t.answerCharge(c);assert.equal(JSON.stringify(s),now,'本旬已答过，不可再收银');
  const witness=visible().notes.find(r=>r.source==='当堂递交');
  if(['office','self','help'].includes(key)){
    assert(!c.truth&&a.lodged&&witness);
    assert.equal(a.cost,key==='office'?0:t.Flow.reply.copyCost);
    assert.equal(a.who,key==='help'?a.asked:c.target);
    assert(witness.text.includes(t.actorName(a.who))&&witness.text.includes(title.counter));
    assert(s.npcs[a.who].ledger.some(x=>x.kind==='调据'&&x.turn===a.turn));
  }else{
    assert(!a.lodged&&!witness);
    if(key==='refuse'){
      assert(a.asked&&!a.who);
      assert(!JSON.stringify(visible()).includes(a.asked),'私下拒绝作证，不应写进玩家的案卷');
      assert(!s.npcs[a.asked].ledger.some(x=>x.kind==='调据'&&x.turn===a.turn));
    }
  }
  const middle=replay();
  if(key==='refund'){
    assert(c.truth&&a.refund===title.value&&c.closed===turn+1);
    assert.equal(c.result,'议和');
  }else{
    assert(!a.refund&&!c.closed);
    if(key==='contest')assert(c.truth);
    next();proof();
    if(a.lodged)assert.equal(c.result,'反制');
    if(key==='contest')assert.equal(c.result,'得手');
    assert.equal(c.closed,turn+2);
  }
  const last=replay();
  return {key,id,seed,turn,by,target,action:a.action,asked:a.asked,who:a.who,cost:a.cost,refund:a.refund,
    result:c.result,topic:title.title,before,middle,last};
}
// 和帖要得两边同意。即使玩家已取齐三份书证，递出帖子也不代表对方答允。
export const petitions={paid:[13,8,'a6',true,true],refused:[11,90,'a73',true,false],
  objection:[44,6,'a3',false,true],both:[54,75,'a53',true,true],player:[24,63,'a43',true,true]};
export function mediation(key,empty=false){
  const [seed,turn,id,first,second]=petitions[key];
  const g=driver(seed,{},growthExtras+',settlePetition'),{s,api:t,play,next,income,d,go}=g;
  play();
  while(s.turn<turn){income();healthcare(g);next()}
  income();healthcare(g);
  const c=s.cases.find(c=>c.id===id);
  assert(c?.view&&c.step===2&&!c.closed&&!c.filed);
  const row=t.OFFENCES[c.topic];
  for(const way of ['book','copy','witness']){
    go({book:'palaceOffice',copy:row.place,witness:'liugong'}[way]);
    d('trace',id,way);play();
  }
  assert(c.view.by===c.by&&c.view.proof.length===3);
  const before=saveText(g),energy=s.energy,purse=s.npcs[c.target]?.silver;
  d('respond',id,'peace');assert.equal(s.energy,energy-10);
  assert.throws(()=>d('respond',id,'peace'));assert.equal(s.energy,energy-10);
  assert(!c.mediation&&!c.closed);assert.equal(s.npcs[c.target]?.silver,purse);
  if(empty){
    // 在隔离局中只改动余钱，不导出该进度。
    assert(c.truth);s.npcs[c.target].silver=row.value-1;
    assert(!t.settlePetition(c)&&!c.mediation.respondent&&!c.closed);
    assert.equal(s.npcs[c.target].silver,row.value-1);return;
  }
  go('home');const pending=saveText(g);
  next();
  assert.equal(c.mediation.plaintiff,first);assert.equal(c.mediation.respondent,second);
  if(first&&second){
    assert.equal(c.result,'议和');assert.equal(c.mediation.returned,c.truth?row.value:0);
    if(key==='paid')assert.equal(s.npcs[c.target].silver,purse-row.value);
  }else assert(c.filed&&!c.closed&&c.mediation.returned===undefined&&c.view.notes.some(x=>x.text.includes('没能谈拢')));
  const after=JSON.stringify(s);
  assert(!t.settlePetition(c));assert.equal(after,JSON.stringify(s));
  const last=saveText(g),re=t.Archive.rebuilt(last).session;
  assert.deepEqual(re.npcs,s.npcs);assert.deepEqual(re.caseArchive,s.caseArchive);
  return {key,seed,turn,id,before,pending,last,paid:c.mediation.returned,agreed:!!c.closed};
}
if(direct(import.meta.url)){
  const out=process.argv[2];
  if(out)mkdirSync(out,{recursive:true});
  mediation('paid',true);
  for(const k in petitions){
    const {before,pending,last,...row}=mediation(k);
    console.log(JSON.stringify(row));
    if(out)for(const [phase,data] of Object.entries({before,pending,last}))
      writeFileSync(join(out,'mediate-'+k+'-'+phase+'.json'),data);
  }
  for(const k in trials){
    const {before,middle,last,...row}=defenceTrial(k);
    console.log(JSON.stringify(row));
    if(out)for(const [phase,data] of Object.entries({before,middle,last}))
      writeFileSync(join(out,'answer-'+k+'-'+phase+'.json'),data);
  }
}
