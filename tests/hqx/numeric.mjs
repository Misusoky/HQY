import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {firstPlan,collect,carry} from './schemes.mjs';
import {saveText} from './fixtures.mjs';
const extras='Archive,changeRelation,planFinding,planSigners,VisitTalk,link,affinity,growSkill,skillNumber';
function guest(){
 const g=driver(56,{},extras);
 g.play();g.go('liugong');
 const [a,b,c]=g.api.consorts();
 g.d('visit',a);g.play();g.d('visit',b);g.d('page');
 return {...g,a,b,c};
}
const menu=()=>true;
for(const k of ['闲聊','示好','拉拢','试探','讨论','打压']){
 const {api:t,s,a,b,c,d,play,history}=guest();
 assert.deepEqual(t.VisitTalk.peers(b),[a]);
 for(const id of [c,b,'player'])assert.throws(()=>t.perform('interact',['talk','讨论',id],s.rev));
 const talk=()=>d('interact','talk',k,...(k==='讨论'?[a]:[]));
 talk();
 const line=s.scene.lines[0].text;
 assert.equal(s.scene.lines[0].who,'me');assert.equal(s.scene.lines[1].who,b);
 assert(!line.includes('{'));
 saveText({api:t,s,history});
 play(null,menu);
 const before=t.affinity(b),energy=s.energy;
 talk();assert.notEqual(s.scene.lines[0].text,line);
 assert.equal(s.energy,energy-2);assert(t.affinity(b)<=before);
 assert(!s.npcs[b].allied&&!s.cases.length);
 saveText({api:t,s,history});
 if(k==='打压'){
   const trust=s.npcs[b].trust;
   t.changeRelation(b,2,1);assert.equal(s.npcs[b].trust,trust);
   t.changeRelation(b,5,4,true);assert.equal(s.npcs[b].trust,trust+4);
 }
 console.log(k,line);
}
for(const like of [-50,80]){
 const {api:t,s,b,d}=guest();
 s.relationships[b].value=like;s.npcs[b].trust=like;
 d('interact','talk','拉拢');
 assert.equal(s.npcs[b].trust,like+(like>0?2:-2));
 assert(!s.npcs[b].allied);
 console.log(like,s.scene.lines[1].text);
}
{
 const {api:t,s,a,b}=guest();
 const target=t.consorts()[3],n=s.npcs[target];
 const p={topic:'cloth',route:'report',truth:true,proof:['book','copy'],target,turn:s.turn,numeric:1,aides:[b]};
 const check=(diff={})=>t.planFinding(s,{...p,...diff},[]);
 const r=s.random;
 assert.equal(check(),'搁置');
 assert.equal(check({target:a,proof:[...p.proof,'witness']}),'得手');
 s.protagonist.attributes.才华=999;
 assert.equal(check(),'得手');assert.equal(check({target:a}),'搁置');
 assert.equal(check({truth:false}),'落空');
 assert.equal(check({route:'bargain'}),'让步');
 n.trust=-20;assert.equal(check({route:'bargain'}),'拒绝');
 assert.equal(s.random,r);
 s.relationships[b].value=90;s.npcs[b].trust=70;
 assert.deepEqual(t.planSigners(p),[b]);
 t.link(b,target,'相助','应急');s.turn++;t.link(b,target,'结盟','互保');assert.deepEqual(t.planSigners(p),[]);
 s.protagonist.attributes.忌惮=100;s.protagonist.rank=s.npcs[a].rank;
 s.protagonist.skills.书=160;t.growSkill('书',6);assert.equal(t.skillNumber('书'),163);
 assert.equal(check({route:'frame',forged:true}),'退件');
}
for(const route of ['report','bargain','frame']){
 let done=0;
 for(let i=1;i<=80&&done<5;i++){
   const g=firstPlan(i,route);
   if(!g)continue;
   collect(g,true);if(g.plan.status!=='draft')continue;
   carry(g,true);done++;
   assert(g.plan.numeric);
   if(route==='frame')assert(['退件','反噬'].includes(g.plan.status));
   if(!g.plan.truth)assert.notEqual(g.plan.status,'得手');
   console.log(i,route,g.plan.status);
 }
 assert.equal(done,5);
}
// 正式命令取齐三证，真案无须再抽签。
for(const seed of [16,18,20,33]){
 const g=firstPlan(seed);
 if(!g?.plan.truth)continue;
 collect(g,true);
 const {go,d,plan:p,next,play}=g;
 for(let j=0;j<2&&p.status==='draft'&&!p.proof.includes('witness');j++){
   go('liugong');d('prepare',p.id,'witness');play();
   if(!p.proof.includes('witness'))next();
 }
 carry(g,true);
 assert.equal(p.status,'得手');
 console.log(seed,p.result);
}
