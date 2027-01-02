/* 每个知情人只持有一件有出处的见闻。转述要沿原件逐人核对，不把私账或回信交给旁听人。 */
const RomanceRisk=(()=>{
  const R=Romance;
  const kinds={letter:'递信',transfer:'交物',touch:'目击',words:'听见私话',origin:'告知来历',custody:'信物流转'};
  const statuses={pending:'尚无下文',quiet:'未再追问',warn:'提醒',question:'等你说明',doubt:'存疑',
    protect:'替你遮掩',tell:'转述',report:'上呈',sanction:'受责',closed:'已止'};
  const key=(s,id)=>isEmperorInSave(s,id)?emperorRelKeyIn(s):id;
  const identity=(s,id)=>JSON.stringify([id,s.npcs?.[id]?.realName||s.npcs?.[id]?.name||'',s.npcs?.[id]?.servant?.poolId||'',
    isEmperorInSave(s,id)?s.world?.emperor?.name||'':'']);
  function live(s,id){
    if(!id||!Object.hasOwn(s.npcs||{},id))return false;
    const n=s.npcs[id];
    if(!n||npcStoryExit(s,id,n)||courtInPeril(id,s)||n.lifeArc?.dead||n.servant?.status==='已遣出'||
      n.left||n.away||['离宫','已离宫','离宫为尼','出宫','离京','外派','幽禁','禁足'].includes(n.status)||n.lifeArc?.penaltyUntil>s.turn)return false;
    return !isEmperorInSave(s,id)||!s.emperor?.absence&&!s.emperor?.dead&&s.emperor?.alive!==false&&
      !npcStoryExit(s,id,s.world?.emperor);
  }
  const all=s=>s?.romance?.traces||[];
  const find=(s,id)=>all(s).find(t=>t.id===id);
  const event=(s,t)=>R.person(s,t.person)?.memories.find(m=>m.key===t.source);
  const piece=(s,t)=>s.keepsakeBook?.records?.find(r=>r.id===t.piece&&r.origin?.npc===t.person);
  const mail=(s,t)=>s.familyHouse?.mail?.find(m=>m.id===t.source&&m.romance&&m.contact===t.person);
  const idFor=t=>JSON.stringify([t.source,t.kind,t.holder]);
  function audience(s,id){
    if(isDowagerOf(s,id))return 'dowager';
    if(!isConsortNpc(id,s.npcs?.[id]))return '';
    return rankTitleOf(s.npcs[id].rank)==='皇后'?'queen':s.palaceOffice?.holder===id?'office':'';
  }
  // 只承认当时写在原单上的同一人、同一物。后来的转述永远不能变成亲见。
  function backed(s,t,earlier){
    if(!R.met(s,t.person)||!Object.hasOwn(kinds,t.kind)||typeof t.holder!=='string'||!t.holder||t.id!==idFor(t)||
       !Number.isInteger(t.turn)||t.turn<0||t.turn>s.turn||!Object.hasOwn(statuses,t.status))return false;
    if(t.status!=='pending'&&(!Number.isInteger(t.resolved)||t.resolved<t.turn||t.resolved>s.turn||
      typeof t.say!=='string'||!t.say.trim()||t.say.length>160))return false;
    if(t.status==='pending'&&(t.resolved!=null||t.say||t.answer))return false;
    if(t.autoAt!=null&&(!Number.isInteger(t.autoAt)||t.autoAt<t.turn||t.autoAt>t.resolved||t.status==='pending'))return false;
    if(t.asked&&(!t.answer||typeof t.asked!=='string'||!t.asked.trim()||t.asked.length>160))return false;
    if(t.answer&&(typeof t.answer!=='string'||!t.answer.trim()||t.answer.length>500))return false;
    if(['report','tell'].includes(t.status)){
      if(!t.to||typeof t.to!=='string'||t.to===t.holder||typeof t.recipient!=='string'||
        (t.status==='report')!==isEmperorInSave(s,t.to))return false;
      if(t.status==='report'&&!['queen','dowager','office'].includes(t.authority))return false;
      if(t.status==='tell'&&t.via)return false;
    }else if(t.to||t.recipient||t.authority)return false;
    if(t.status==='sanction'&&(!isEmperorInSave(s,t.holder)||!t.answer||!['touch','words'].includes(t.kind)))return false;
    if(t.via){
      const parent=earlier.find(x=>x.id===t.via);
      return !!parent&&parent.holder!==t.holder&&['tell','report'].includes(parent.status)&&parent.to===t.holder&&
        parent.resolved===t.turn&&parent.recipient===t.binding&&parent.source===t.source&&parent.person===t.person&&
        parent.kind===t.kind&&t.piece===parent.piece&&(parent.status==='report')===isEmperorInSave(s,t.holder)&&
        (!parent.via||parent.status==='report'&&t.status!=='sanction')&&
        backed(s,parent,earlier.slice(0,earlier.indexOf(parent)));
    }
    if(t.kind==='letter'){
      const m=mail(s,t);
      return m?.route?.maid===t.holder&&m.route.identity===t.binding&&m.sent===t.turn&&m.via==='secret';
    }
    if(['origin','custody'].includes(t.kind)){
      const rec=piece(s,t);
      if(!rec||t.source!==rec.id||!R.person(s,t.person).memories.some(m=>m.gift==='accept'&&m.piece===rec.id))return false;
      return t.kind==='origin'?rec.known.includes(t.holder)&&rec.reports?.some(x=>x.who===t.holder&&x.recipient===t.binding&&x.turn===t.turn&&x.proof?.giver===t.person&&x.proof.said&&x.proof.reply):
        rec.events.some(x=>x.to===t.holder&&x.recipient===t.binding&&x.turn===t.turn&&x.kind==='交付');
    }
    const row=event(s,t);
    const meeting=row&&R.person(s,t.person).meetings[row.meeting-1];
    if(!row||row.witness!==t.holder||row.turn!==t.turn||!meeting?.near.includes(t.holder)||meeting.observer!==t.binding||
      ['letter','invite'].includes(row.place)||row.appointment)return false;
    if(t.kind==='touch')return !row.name&&row.step==='touch';
    if(t.kind==='words')return !row.name&&['mutual','secret','you','him'].includes(row.step);
    return ['give','accept','return'].includes(row.gift)&&!!row.name&&row.piece===t.piece;
  }
  function normalize(s,raw){
    const rows=all(s);
    for(const t of Array.isArray(raw)?raw:[]){
      if(!t||typeof t!=='object'||rows.some(x=>x.id===t.id)||!backed(s,t,rows)||typeof t.binding!=='string')continue;
      rows.push(t);
    }
  }
  function record(s,data){
    const rows=all(s),t={turn:s.turn,status:'pending',...data,binding:identity(s,data.holder)};
    t.id=idFor(t);
    if(!s.romance||find(s,t.id)||!live(s,t.holder)||!backed(s,t,rows))return;
    t.display=npcLifeName(t.holder,s);
    rows.push(t);
    return t;
  }
  function keepsake(s,r,holder,kind){
    if(!R.isId(r?.origin?.npc)||!R.met(s,r.origin.npc)||!live(s,holder))return;
    const receipt=kind==='origin'?r.reports?.at(-1):r.events.at(-1);
    if(!receipt)return;
    receipt.recipient=identity(s,holder);
    record(s,{kind,holder,person:r.origin.npc,source:r.id,piece:r.id});
  }
  // 确实听到赠主，或亲见他将这一件交给你，才可认出来历。仅经手同一件不够。
  function knowsOrigin(s,rec,holder){
    return all(s).some(t=>!t.via&&t.holder===holder&&t.piece===rec.id&&active(s,t)&&
      (t.kind==='origin'||t.kind==='transfer'&&event(s,t)?.gift==='accept'));
  }
  const display=(s,t)=>t.display||npcLifeName(t.holder,s);
  function fact(s,t){
    if(t.via)t=all(s).find(x=>x.source===t.source&&x.kind===t.kind&&!x.via)||t;
    const p=R.label(s,t.person),row=event(s,t),it=piece(s,t);
    switch(t.kind){
      case 'letter':return '你曾托人给'+p+'递过一封封好的信。递信人只见封皮，不知信中内容。';
      case 'origin':return '你亲口说明「'+it.item.name+'」由'+p+'所赠。';
      case 'custody':return '你经手的「'+it.item.name+'」已交到'+display(s,t)+'手上。此事不证明原赠主是谁。';
      case 'transfer':return '你与'+p+'在'+R.places[row.place]+'交接过「'+row.name+'」。';
      case 'touch':return '你与'+p+'在'+R.places[row.place]+'有过一次亲近的举动。';
      case 'words':return '你在'+R.places[row.place]+'与'+p+'说话时，有人听见他答「'+row.reply+'」。';
    }
  }
  function visible(s,t){
    return !t.via||['warn','question','sanction','protect'].includes(t.status)||!!t.answer;
  }
  const active=(s,t)=>!!t&&find(s,t.id)===t&&t.binding===identity(s,t.holder)&&live(s,t.holder)&&
    backed(s,t,all(s))&&R.adult(s);
  function knowledge(s,who){
    const holder=key(s,who);
    const known=all(s).filter(t=>t.holder===holder&&active(s,t)).slice(-4);
    if(!known.length)return;
    return {holder,scope:'仅这位听者知道下列事实。「你」是玩家。转述不等于亲见，不得推断关系、信中内容或其他人的私事。不得自行传播或追加处罚。',
      facts:known.map(t=>({source:t.via?'听'+display(s,find(s,t.via))+'转述':'亲历',fact:fact(s,t),
        // 玩家只对这一位听者说过的话不随原见闻流转。
        explanation:t.answer?{asked:t.asked,player:t.answer,reply:t.say}:undefined}))};
  }
  function candidates(s,t){
    const id=t.holder,n=s.npcs[id],out={};
    if(isEmperorInSave(s,id))return out;
    const add=(who,why)=>{
      if(who&&who!==id&&!isEmperorInSave(s,who)&&live(s,who)&&!all(s).some(x=>x.source===t.source&&x.holder===who))
        out[who]=why;
    };
    if(!t.via){
      const patron=servantMoleActive(id,s)&&n.servant?.mole?.who;
      if(patron)add(patron,'原先收买自己的人');
      const leader=factionLeaderKey(s,s.factions?.find(f=>!f.defunct&&talkFactionMember(s,f,id)));
      if(leader&&leader!=='player')add(leader,'本派领袖');
      const queen=occupyingQueen(s);
      if(n.servant||isConsortNpc(id,n))add(queen,'掌理宫规的中宫');
      // 只有本人确实仍有盟约才有这条传话路。亲疏和欠情只供她自己权衡。
      if(PalaceBonds.active(s,id))for(const other of Object.keys(s.npcs)){
        if(PalaceBonds.active(s,other)&&PalaceBonds.pair(s,id,other)?.ally)add(other,'亲自约定相助的盟友');
      }
    }
    if(!t.via||find(s,t.via)?.via==null){
      const emp=emperorRelKeyIn(s);
      if(audience(s,id)&&live(s,emp)&&!all(s).some(x=>x.source===t.source&&x.holder===emp))out[emp]='可循礼面呈御前';
    }
    return out;
  }
  function context(s,t,words=''){
    if(chamberCurrent(s)||!active(s,t)||!['pending','question'].includes(t.status)||t.status==='question'&&!words||words&&
      (t.via&&t.status!=='question'||typeof words!=='string'||!words.trim()||words.length>500||
       courtDetained(s)||cityTripActive(s)||disguiseActive(s)))return;
    const who=t.holder,n=s.npcs[who],emp=isEmperorInSave(s,who),targets=candidates(s,t);
    const choices=['quiet','warn','protect','doubt'];
    if(t.status==='pending'&&!words)choices.push('question');
    if(Object.keys(targets).some(id=>!isEmperorInSave(s,id)))choices.push('tell');
    if(Object.keys(targets).some(id=>isEmperorInSave(s,id)))choices.push('report');
    // 仅御前实际听了当事证词、给过说明机会后可问责。不以信封、物件或流言坐实私情。
    if(emp&&words&&t.status==='question'&&['touch','words'].includes(t.kind)&&
      (!t.via||!find(s,t.via)?.via)&&!R.contactReason(s,t.person))choices.push('sanction');
    const facts=knowledge(s,who).facts;
    const peers=Object.keys(targets);
    if(t.via)peers.push(find(s,t.via).holder);
    const ties=PalaceBonds.brief(s,who,peers,true);
    const receipt='见闻-'+(all(s).indexOf(t)+1)+'-'+s.turn+'-'+t.status;
    const address=sceneAddress(who,{s,currentRankOnly:true});
    const playerName=s.protagonist.name,speakerName=npcLifeName(who,s);
    const issueParticipant=t.via?'转述的听者':t.kind==='letter'?speakerName+'本人奉'+playerName+'之命亲手递封好的信给'+R.label(s,t.person)+'；知道谁吩咐、亲自经手和收信人；不知道封内原文。':speakerName+'本人亲历这件事，不是听旁人转述。';
    const data={receipt,who,name:speakerName,role:n.rank,job:n.servant?.job,
      playerIdentity:{name:playerName,rank:courtLabel(s.protagonist.rank,'',s),address:address?.callMe},
      speakerSelf:emp?'朕':address?.对方自称,issueParticipant,
      traits:n.hidden?.真实性情||n.profile?.traits,position:n.faction,goal:npcCurrentAim(s,who)||n.servant?.want||n.goal,
      concern:n.servant?.fear,voice:n.servant?.voice,attitude:n.hidden?.对主控,ties:ties||undefined,relation:s.relationships?.[who]?.value,
      loyalty:n.servant?servantEffectiveLoyalty(who,s):undefined,emperor:emp?emperorPersonaText(s):undefined,
      facts,issue:fact(s,t),source:t.via?'经'+display(s,find(s,t.via))+'转述':'本人亲历',
      question:t.status==='question'?t.say:undefined,player:words||undefined,choices,targets};
    // 复核期间改封、换人或迁居，不把前一人的选择结算到同一称谓的新住客头上。
    const parties=[who,...peers].map(id=>[identity(s,id),s.npcs[id]?.rank,s.npcs[id]?.residence]);
    const check=JSON.stringify([data,parties,s.world?.residence,s.protagonist.rank,R.postKey(s,R.person(s,t.person))]);
    return {s,t,turn:s.turn,status:t.status,words,choices,targets,data,check};
  }
  function resolve(c,r){
    if(!c||c.s!==state||c.turn!==state.turn||c.status!==c.t.status||r?.who!==c.t.holder||r.receipt!==c.data.receipt||
      typeof r.say!=='string'||!r.say.trim()||r.say.length>160||typeof r.to!=='string'||
      Object.keys(r).some(k=>!['receipt','who','say','action','to'].includes(k)))return false;
    const {s,t,words}=c,now=context(s,t,words),action=r.action;
    if(!now||now.check!==c.check||!c.choices.includes(action)||!now.choices.includes(action))return false;
    if(['tell','report'].includes(action)){
      if(!Object.hasOwn(c.targets,r.to)||!Object.hasOwn(now.targets,r.to)||
        isEmperorInSave(s,r.to)!==(action==='report'))return false;
      const previous={...t};
      t.status=action;t.to=r.to;t.resolved=s.turn;t.say=r.say;t.recipient=identity(s,r.to);
      if(action==='report')t.authority=audience(s,t.holder);
      if(!record(s,{kind:t.kind,person:t.person,source:t.source,piece:t.piece,holder:r.to,via:t.id})){
        delete t.to;delete t.authority;delete t.recipient;delete t.resolved;delete t.say;Object.assign(t,previous);return false;
      }
    }else if(r.to)return false;
    if(action==='sanction'){
      const who=emperorRelKeyIn(s),p=R.person(s,t.person);
      const before=mlFavor(s);
      relSetNum(who,Math.max(-100,before-3));
      p.suspendedUntil=Math.max(p.suspendedUntil||0,s.turn+3);p.rev++;R.cancelVisits(s,t.person);
      t.penalty=before-mlFavor(s);
    }
    if(words){
      if(c.status==='question')t.asked=c.data.question;
      t.answer=words;
    }else t.autoAt=s.turn;
    t.status=action;t.resolved=s.turn;t.say=r.say;
    return true;
  }
  function next(s){
    if(!s?.romance||!R.adult(s))return;
    return all(s).find(t=>t.status==='pending'&&active(s,t));
  }
  // 旬末另有待结的暗流或夜召时可能重入，沿用已入档的本旬处置，不让一则消息当夜层层上递。
  function forRest(s){
    if(!all(s).some(t=>t.autoAt===s.turn))return next(s);
  }
  return {kinds,statuses,forRest,normalize,record,keepsake,knowsOrigin,display,identity,live,active,knowledge,visible,context,resolve,next,find,fact};
})();
