'use strict';
// 复用 PalaceBonds 的当事人、实际约定与前情。是否有话可问只由已见事件决定。
const Counsel={cost:6,interval:3,limit:32,other:(row,id)=>row.a===id?row.b:row.a};
function counselOptions(id,peer,s=state){
  const pair=PalaceBonds.known(s,id).find(v=>Counsel.other(v,id)===peer);
  if(!pair)return [];
  const uneasy=['盟友有隙','有隙','反目'].includes(pair.tag);
  return uneasy?['劝和','拉拢']:['拉拢','离间'];
}
function askCounsel(q,key,peer){
  const a=q.actor,s=state,n=s.npcs[a],t=n.motive;
  requireGame(inCourt(a)&&counselOptions(a,peer,s).includes(key),'先得知道两人有过什么来往。');
  once('counsel/'+a,Counsel.interval);spend(Counsel.cost);
  const b=PalaceBonds.pair(s,a,peer),order=s.dialogueReceipts??=[];
  const pull=PalaceBonds.leaning(s,a,peer),closeness=affinity(a)+n.trust;
  const will=key==='离间'?t.cold*4-t.honor*2-pull:key==='拉拢'?t.mercy*2+pull:t.mercy*4+t.honor+Math.min(0,pull);
  const chance=within(30+will+closeness*.65,5,94),yes=closeness>=0&&dice()*100<chance;
  const latest=b.events.findLast(v=>!PalaceBonds.secret.includes(v.kind)||v.by===a);
  const r={kind:'bond',action:key,stage:yes?'promised':'declined',turn:s.turn,npc:a,target:peer,
    actorName:PalaceBonds.identity(s,a),peerName:PalaceBonds.identity(s,peer),after:latest?.ref||'',due:s.turn+Flow.privateDelay};
  order.push(r);
  if(order.length>Counsel.limit)order.shift();
  npcMemoryAdd(a,'你谈到'+actorName(peer)+'，'+PETITION_TALK[key].offer+'。她'+(yes?'说要考虑这件事。':'没有答应。'));
  if(!yes&&key==='离间')changeRelation(a,-2,-2);
  sayBack(q,'*你提起'+actorName(peer)+'。|>'+petitionSpeech(key,a,'ask')+'|'+petitionSpeech(key,a,yes?'accept':'refuse'));
}
function pendingCounsel(r){return r.kind==='bond'&&r.stage==='promised'&&!r.closed}
function clearCounsel(s){
  for(const r of s.dialogueReceipts||[])if(pendingCounsel(r)&&(!inCourt(r.npc)||!inCourt(r.target))){
    r.stage='withdrawn';r.closed=s.turn;
    brief('你托'+actorName(r.npc)+'与'+actorName(r.target)+'商量的事，因有人离宫，已撤下。');
  }
}
// 在常规自主行动之前决定是否履约，占用这名妃嫔本旬的行动，直接使用新情势。
function keepCounsel(s,ids,resumed){
  for(const r of s.dialogueReceipts||[]){
    if(!pendingCounsel(r)||s.turn<=r.turn)continue;
    const a=r.npc,b=r.target,n=s.npcs[a],m=s.npcs[b],key=r.action;
    const fit=PalaceBonds.promise(s,a,b)===r&&!resumed.has(a)&&ids.includes(a)&&ids.includes(b)&&
      !npcLifeRestricted(n,s)&&!npcLifeRestricted(m,s);
    const willing=fit&&affinity(a)>=0&&n.trust>=0&&
      (key!=='劝和'||PalaceBonds.admissible(s,a,b,'修好',s.turn))&&(key!=='拉拢'||n.silver>=3);
    const score=fit?PalaceBonds.leaning(s,a,b):0;
    const choice=willing?weighted([
      {kind:'履约',weight:18+Math.min(35,affinity(a)*.6)+n.motive.honor*5+(key==='离间'?-score:score)},
      {kind:'改口',weight:6+n.motive.cold*3+(key==='离间'?n.motive.mercy*2:0)},
      {kind:'等候',weight:s.turn<r.due?n.motive.caution*6:0}
    ]).kind:'改口';
    if(choice==='等候')continue;
    if(!willing&&s.turn<r.due&&!r.used)continue;
    if(choice==='履约'){
      let e;
      if(key==='拉拢'){
        const owed=PalaceBonds.admissible(s,a,b,'还情',s.turn);
        n.silver-=3;m.repute=within(m.repute+1);
        e=link(a,b,owed?'还情':'相助','出三两银子替对方付了脚钱',false);
      }else if(key==='劝和')e=link(a,b,'修好','递帖赔礼',false);
      else{
        const rupture=PalaceBonds.admissible(s,a,b,'背弃',s.turn);
        e=link(a,b,rupture?'背弃':'离间','当面提出往后分开办差',false);
        if(rupture)n.brokeWord=b;
      }
      requireGame(e);
      // 本人交代的这件事可记。即使背后撤过密约，信里仍只提这回分开办差。
      if(key!=='离间')PalaceBonds.reveal(s,a,b,e.ref,'亲述');
      resumed.add(a);n.lastAction=s.turn;summaryCount('pledge.'+key);
      r.stage='kept';
    }else r.stage='withdrawn';
    r.closed=s.turn;
    if(!inCourt(a)||!inCourt(b))continue;
    const content=word(petitionSpeech(key,a,r.stage==='kept'?'kept':'failure'),a);
    s.mail.unshift({from:a,title:actorName(b)+'的事',time:fmtTime(),text:content});
    brief(actorName(a)+'来信，回了你上次谈起'+actorName(b)+'的事。',a,'书信');
    npcMemoryAdd(a,'谈到'+actorName(b)+'，她回信说「'+content+'」');
  }
}

// 宫谱的输入只有见过的记录和未核线索。后者连事情的种类都不存，不能拿来请人劝和或离间。
const Inquiry={effort:5,cooldown:2,minimum:12,trust:5,confide:40,close:15};
function contactRows(s=state,member=''){
  const rows=new Map();
  for(const v of PalaceBonds.known(s))rows.set(PalaceBonds.key(v.a,v.b),{...v,clues:[]});
  for(const {a,b,turn,text} of s.glimpses||[]){
    if(!inCourt(a,s)||!inCourt(b,s))continue;
    const k=PalaceBonds.key(a,b);
    if(!rows.has(k))rows.set(k,{a,b,turn,tag:'未核',events:[],clues:[]});
    const row=rows.get(k);
    row.clues.push({turn,text,source:'眼线 · 未核'});
    row.turn=Math.max(row.turn,turn);
  }
  return Array.from(rows.values()).filter(r=>!member||r.a===member||r.b===member).sort((a,b)=>b.turn-a.turn);
}
function canTalkOfPact(a,s=state){
  const n=s.npcs[a];
  return inCourt(a,s)&&affinity(a,s)>=Inquiry.minimum&&n.trust>=Inquiry.trust;
}
function askWitness(q,peer){
  const s=state,id=q.actor,n=s.npcs[id],a=n.motive;
  const row=contactRows(s,id).find(r=>Counsel.other(r,id)===peer);
  requireGame(inCourt(id)&&row&&meetingPlace(id),'先听到两人的往来，才好开口。');
  once('askTie/'+id+'/'+peer,Inquiry.cooldown);spend(Inquiry.effort);
  const p=PalaceBonds.pair(s,id,peer);
  const unspoken=e=>e?.direct&&!p.seen.some(r=>r.ref===e.ref);
  const willing=canTalkOfPact(id)&&(n.allied||affinity(id)>=Inquiry.confide&&n.trust>=Inquiry.close||
    dice()*100<within(25+affinity(id)+2*n.trust+3*a.mercy-5*a.caution,10,94));
  // 只有当事人才可能向玩家说明相互许过什么。拒绝的回答不会因幕后是否有约而改口。
  let e=willing&&p.ally&&unspoken(p.agreement)?p.agreement:null;
  if(!e&&willing&&!p.ally)e=p.events.findLast(x=>x.kind==='背弃'&&unspoken(x));
  if(!e&&affinity(id)>=0)e=p.events.findLast(x=>unspoken(x)&&PalaceBonds.tellable.includes(x.kind)&&
    (willing||x.by===id&&x.witnessed));
  const start=row.clues.length?'*你问起她和'+actorName(peer)+'在廊下说话的事。':'*你们谈起'+actorName(peer)+'。';
  const answer=(kind,detail='')=>sayBack(q,start+'|'+tieSpeech(id,peer,kind)+(detail?'|*'+detail:''));
  if(!e||!PalaceBonds.reveal(s,id,peer,e.ref,'本人证实')){
    npcMemoryAdd(id,'你问起'+actorName(peer)+'，她没有多谈。');
    return answer('decline');
  }
  const fact=PalaceBonds.describe(s,p,e)+'。';
  const pact=e===p.agreement;
  const pledge=e.kind==='背弃';
  if(pact)Achievements.grant(s,'confidence');
  npcMemoryAdd(id,'她亲口对你讲起与'+actorName(peer)+'的往来。'+fact);
  answer(pact?'agreement':pledge?'broken':'ordinary',fact);
}
