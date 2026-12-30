// 固定种子的长跑。玩家领取月例、请脉，在召见与晨间选择第一个可负担的答复，不替妃嫔安排任何行动。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';
import {healthcare,checkRoster,growthExtras} from './lifespan.mjs';
import {writeFileSync} from 'node:fs';
const sum=(r,field)=>r.reduce((n,w)=>n+w[field],0);
const bins=(r,field)=>[0,.1,.5,.9,1].map(p=>r.map(w=>w[field]).sort((a,b)=>a-b)[Math.floor(p*(r.length-1))]);
export function run(seed,turns,fast,opening={family:seed%6,emperor:seed%10}){
  const g=driver(seed,opening,growthExtras);
  const {s,api:t,play,d,income,next}=g,p=s.protagonist;
  play();if(fast)d('pace',true);
  const seen=new Set(),pairs=new Set(),holders=new Set(),open=new Map(),first=[];
  let still=0,length=0,exposed=0,hidden=0,nb=0,rivals=0,help=0,ally=0,breach=0,returnFavor=0,solo=0,quiet=0,active=0,openNpc=0,openPlayer=0;
  let live=0,people=0,allies=0,activePairs=0,adults=0,med=0,ready=0;
  while(s.turn<turns&&!s.butterflyEnd){
    income();if(healthcare(g))med++;
    const prev=s.turn;
    next();assert.equal(prev+1,s.turn);
    if(t.rankLadder(s).canPush)ready++;
    const ids=t.consorts();
    const engaged=ids.filter(id=>s.npcs[id].lastAction===s.turn);
    active+=engaged.length;
    if(!engaged.length)still++;
    people+=ids.length;
    const battles=s.cases.filter(c=>c.started===s.turn);
    for(const c of battles){
      assert(c.by!==c.target&&c.trail.length===0&&c.knows.includes(c.by));
      const cause=s.disputes.find(x=>x.key===c.cause);
      assert(cause?.used&&cause.a===c.by&&cause.b===c.target&&cause.turn<s.turn);
      open.set(c.id,{cause,by:c.by});
      if(c.target==='player')openPlayer++;else openNpc++;
      if(c.view)exposed++;else hidden++;
      holders.add(c.by);
      if(!first.length)first.push(s.turn);
    }
    length+=s.cases.length;
    if(!s.cases.length)quiet++;
    for(const c of s.cases){
      assert(open.has(c.id));
      if(c.view)assert(!(c.view.truth||c.view.result||c.view.forged||c.view.knows));
      if(c.step===3)assert(c.view?.by&&c.next===c.view.due&&c.filed);
      if(c.target==='player')solo++;
      if(!c.view?.by)assert(!c.view?.filed);
    }
    const list=Object.values(s.npcLife.bonds||{});
    for(const pair of list){
      for(const e of pair.events){
        if(e.turn!==s.turn||seen.has(e.ref))continue;
        seen.add(e.ref);pairs.add(pair.ids.join('/'));
        if(e.kind==='结盟')ally++;
        if(e.kind==='背弃')breach++;
        if(e.kind==='还情')returnFavor++;
        if(e.kind==='相助')help++;
        if(e.kind==='相争')rivals++;
        if(!e.open&&!pair.seen.some(x=>x.ref===e.ref))nb++;
      }
    }
    if(s.time.month===1&&s.time.xun==='上旬'||s.turn===turns||s.butterflyEnd){
      const row=checkRoster(s,t);
      live=Math.max(row.alive,live);
      allies=list.filter(b=>b.ally).length;
      activePairs=list.filter(b=>!b.retired&&b.events.length).length;
      adults=ids.filter(id=>s.npcs[id].age>=18).length;
      assert.equal(adults,row.alive);
    }
  }
  const stats={...s.currentStats};
  return {seed,family:s.familyId,emperor:s.emperorType,fast,turn:s.turn,still,live,people,active,activePairs,length,exposed,hidden,
    openNpc,openPlayer,first:first[0]??s.turn+1,holders:holders.size,solo,quiet,ally,breach,returnFavor,help,rivals,bonds:seen.size,
    pairs:pairs.size,nb,allies,children:t.heirMine(s).length,med,ready,hp:p.attributes.体质,silver:p.silver,
    favor:t.mlFavor(s),ending:s.butterflyEnd?.id||'',stats};
}
export function report(n=24,turns=120,start=2050){
  // 每 120 局覆盖 6 种身世、10 种帝王性情和两种历法的全部组合。不要让相同性情只分配给某几种身世。
  const rows=Array.from({length:n},(_,i)=>run(start+i,turns,Math.floor(i/6)%2===1,
    {family:i%6,emperor:(Math.floor(i/12)+i%6)%10}));
  if(n>=120)assert.equal(new Set(rows.map(r=>[r.family,r.emperor,r.fast].join('/'))).size,120);
  const stats={};
  for(const r of rows)for(const [k,v] of Object.entries(r.stats))stats[k]=(stats[k]||0)+v;
  const fields=['turn','still','people','active','exposed','hidden','openNpc','openPlayer','solo','quiet','ally','breach','returnFavor','help','rivals','bonds','nb','children','med','ready'];
  const totals=Object.fromEntries(fields.map(k=>[k,sum(rows,k)]));
  const distribution=Object.fromEntries(['turn','first','holders','live','pairs','activePairs','openNpc','openPlayer','ally','allies','children','hp','silver','favor','med','ready'].map(k=>[k,bins(rows,k)]));
  return {n,turns,start,totals,stats,distribution,rows};
}
if(direct(import.meta.url)){
  const [, ,n,t,a,file]=process.argv;
  const r=report(n?+n:undefined,t?+t:undefined,a?+a:undefined);
  if(file)writeFileSync(file,JSON.stringify(r,null,2)+'\n');
  const {rows,...summary}=r;console.log(JSON.stringify(summary,null,2));
}
