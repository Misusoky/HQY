// This is a play-policy comparison, not a prediction of real player behavior.
// It uses normal commands and a separate deterministic chooser; it never edits game state.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {driver} from './driver.mjs';
import {growthExtras,healthcare,checkRoster} from './lifespan.mjs';
const extras=growthExtras+',meetingPlace,meetingCost,affinity,courtDetained,mealMenu,mealLeft,practicePlan,craftMaterialsInBag,craftValidate,pawnPrice,giftAllowed,bazaar,Wardrobe,skillNumber,exploreCost,monthlySalaryFor';
const policies=['quiet','royal','social','rival','craft','explore'];
const places=['garden','polo','qushui','library','hospital','palaceOffice','courtyard','studio','liugong','kitchen','home'];
const initial=(n=0)=>({n,unique:new Set(),repeated:0,adjacent:0,shortGap:0,minGap:null,previous:'',last:new Map(),ids:new Map(),greetings:0});
function tally(b,key,turn){
  b.n++;
  if(b.unique.has(key))b.repeated++;else b.unique.add(key);
  if(b.previous===key)b.adjacent++;
  const prior=b.last.get(key);
  if(prior!==undefined){
    const gap=turn-prior;
    if(gap<=3)b.shortGap++;
    b.minGap=b.minGap===null?gap:Math.min(b.minGap,gap);
  }
  b.previous=key;b.last.set(key,turn);b.ids.set(key,(b.ids.get(key)||0)+1);
}
function summary(b){return {n:b.n,unique:b.unique.size,repeated:b.repeated,adjacent:b.adjacent,shortGap:b.shortGap,minGap:b.minGap,greetings:b.greetings,
  top:[...b.ids].sort((a,b)=>b[1]-a[1]).slice(0,8)}}
export function run(seed,policy,turnLimit,opening,fast=false){
  const by={},income={},expense={},seenCases=new Set(),offences={},attackActors=new Set(),reached=new Set(),months=[];
  let random=seed^0x4f3943a3,prevSilver,visitCount=0,provocations=0,gifts=0,crafted=0,promotions=0,health=0,exploreCount=0,skips=0;
  const rng=()=>((random=(Math.imul(random,1664525)+1013904223)>>>0)/4294967296);
  const add=(o,k,v)=>o[k]=(o[k]||0)+v;
  const g=driver(seed,{...opening,skills:{女红:25,琴:15}},extras,{after(s,cmd){
    const delta=prevSilver===undefined?0:s.protagonist.silver-prevSilver;prevSilver=s.protagonist.silver;
    if(delta>0)add(income,cmd,delta);if(delta<0)add(expense,cmd,-delta);
    const q=s.scene;
    if(cmd==='choose'&&q?.story){
      const def=g.api.Stories.get(q.story),p=def.place;
      const b=by[p]??=initial();tally(b,q.story,s.turn);reached.add(q.story);
    }else if(cmd==='visit'&&q?.mode==='visit'&&!q.story){
      const b=by.greeting??=initial(),key=q.actor+'|'+q.lines.map(l=>l.text).join('|');
      b.greetings++;tally(b,key,s.turn);
    }
    for(const c of s.cases)if(!seenCases.has(c.id)){
      seenCases.add(c.id);add(offences,c.topic,1);attackActors.add(c.by);
      add(offences,c.target==='player'?'player':'npc',1);
    }
  }});
  const {s,api:t,d,go}=g,p=s.protagonist;
  prevSilver=p.silver;const startSilver=p.silver;
  const pick=(q,api)=>{
    const def=api.Stories.get(q.story);
    const allowed=api.shownOptions().filter(v=>{
      const e=def.choices[v.i][2]||{};
      return (e.silver||0)>=-s.protagonist.silver&&(e.energy||0)>=-s.energy&&(e.points||0)>=-s.protagonist.points;
    });
    assert(allowed.length,'没有付得起的剧情回答 '+q.story);
    if(process.env.HQX_TRACE==='1'&&q.story.startsWith('visit.')&&def.below!=null&&t.affinity(q.actor)>=def.below){console.error(JSON.stringify({story:q.story,actor:q.actor,turn:s.turn,affinity:t.affinity(q.actor),below:def.below,attire:s.recent['dress/'+q.actor],choiceCount:allowed.length}));if(process.env.HQX_REPRO)writeFileSync(process.env.HQX_REPRO,t.Archive.encode(s,g.history))}
    if(policy==='royal'&&q.actor==='皇帝')return allowed.sort((a,b)=>{
      const score=v=>{const e=def.choices[v.i][2]||{};return (e.heart||0)+(e.favor||0)+(e.bond==='understanding'?4:0)-(e.bond==='dispute'?5:0)};
      return score(b)-score(a)
    })[0].i;
    return allowed[Math.floor(rng()*allowed.length)].i;
  };
  const play=(menu=false)=>g.play(pick,()=>menu);
  play();if(fast)d('pace',true);
  const visit=id=>{
    const where=t.meetingPlace(id);
    if(!where||s.recent['meet/'+id]===s.turn||s.energy<t.meetingCost(id)+5||t.courtDetained(s))return false;
    go(where);d('visit',id);play(true);visitCount++;return s.scene?.step==='menu';
  };
  const meal=()=>{
    go('home');
    const dish=t.mealMenu().dishes[0];
    if(t.mealLeft()&&s.energy<80&&p.silver>=dish.cost+8)d('meal',0);
  };
  let currentMonth='';
  while(s.turn<turnLimit&&!s.butterflyEnd){
    g.income();if(healthcare(g))health++;
    if(s.butterflyEnd)break;
    const key=s.time.year+'-'+s.time.month;
    const monthly=key!==currentMonth;
    if(monthly){currentMonth=key;months.push({turn:s.turn,silver:p.silver,rank:p.rank})}
    if(!t.courtDetained(s)){
      if(policy==='royal'){
        if(s.turn%2===0&&visit('皇帝'))play();
        if(t.rankLadder(s).canPush){g.rank();promotions++;play()}
        if(monthly)meal();
      }else if(policy==='social'||policy==='rival'){
        const ids=t.consorts().filter(id=>t.meetingPlace(id));
        if(ids.length&&s.energy>35){
          const id=policy==='rival'?ids.filter(id=>!s.npcs[id].allied).sort((a,b)=>t.affinity(a)-t.affinity(b))[0]||ids[0]:ids[(s.turn>>1)%Math.min(ids.length,5)];
          if(visit(id)){
            if(s.scene?.talk){d('interact','talk',policy==='rival'?(s.turn%2?'打压':'试探'):(s.turn%2?'示好':'闲聊'));play(true)}
            if(policy==='rival'&&s.energy>=5){d('interact','stance','offend',['cloth','rota','feast'][s.turn%3]);provocations++;play(true)}
            else if(policy==='social'){
              const it=s.inventory.find(x=>x.count>0&&t.giftAllowed(x)&&x.src==='内务府'&&x.mat!==true);
              if(it&&s.energy>=4&&s.turn%2===0){d('interact','offer',it.uid);gifts++;play(true)}
              if(!s.npcs[id].allied&&s.energy>=5&&t.affinity(id)>=35&&s.npcs[id].trust>=8){d('interact','stance','join');play(true)}
            }
            play();
          }
        }
        if(monthly)meal();
      }else if(policy==='craft'&&monthly){
        go('home');
        const plan=t.practicePlan(s,'女红','solo');
        if(!plan.error&&s.energy>=plan.cost){d('train','女红');d('settleMini',s.mini.id,1)}
        const material=t.craftMaterialsInBag().find(x=>x.kind==='绣');
        if(material&&t.craftValidate({materials:[material.name],energy:20,mode:'self',inspiration:'荷包'}).ok){
          d('make','craft',[material.name],20,'荷包');d('settleMini',s.mini.id,1);
          const it=s.inventory.at(-1);if(it.crafted&&it.pawnable){d('pawn',it.uid,1);crafted++}
        }
        meal();
        if(p.silver>=28&&months.length%3===0){
          for(const it of s.inventory.filter(x=>x.bag==='fabric')){
            const style=t.Wardrobe.styles.find(name=>t.Wardrobe.match(s,it,name).code==='ok');
            if(style){d('tailor',it.uid,style);break}
          }
        }
      }else if(policy==='explore'){
        const at=places[(s.turn+seed)%places.length];
        if(s.energy>=t.exploreCost(at)+5&&t.candidates(at,s.maid).length){
          go(at);d('explore');play();exploreCount++;
        }else skips++;
      }
    }
    go('home');d('rest');play();
    if(s.turn%48===0||s.butterflyEnd)checkRoster(s,t);
  }
  const total=Object.values(income).reduce((a,b)=>a+b,0)-Object.values(expense).reduce((a,b)=>a+b,0);
  assert.equal(p.silver,startSilver+total,'银两未对账');
  assert(p.silver>=0&&s.energy>=0&&s.energy<=100);
  return {seed,policy,fast,turn:s.turn,family:s.familyId,emperor:s.emperorType,rank:p.rank,hp:p.attributes.体质,
    final:p.silver,initial:startSilver,income,expense,months:months.length,ending:s.butterflyEnd?.id||'',favor:t.mlFavor(s),
    heart:t.mlIntimacy(s),visitCount,provocations,gifts,crafted,promotions,health,exploreCount,skips,cases:seenCases.size,offences,
    attackers:attackActors.size,stats:{...s.currentStats},stories:reached.size,storyIds:[...reached],places:Object.fromEntries(Object.entries(by).map(([k,b])=>[k,summary(b)]))};
}
const [n='12',turns='180',out='long-audit.json']=process.argv.slice(2);
const rows=[],fail=[];
for(const policy of policies){
  for(let i=0;i<+n;i++){
    const seed=4000+i;
    if(process.env.HQX_POLICY&&policy!==process.env.HQX_POLICY||process.env.HQX_SEED&&seed!==+process.env.HQX_SEED)continue;
    try{rows.push(run(seed,policy,+turns,{family:i%6,emperor:(Math.floor(i/6)+i%6)%10},Math.floor(i/6)%2===1))}
    catch(e){fail.push({seed,policy,error:e.message});console.error(policy,seed,e.message)}
  }
  console.log(policy,rows.filter(x=>x.policy===policy).length,'complete',fail.length,'failures');
  writeFileSync(out,JSON.stringify({n:+n,turns:+turns,rows,fail},null,2)+'\n');
}
if(fail.length)process.exitCode=1;
