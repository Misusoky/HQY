/* 绘卷的排期与落账。旧章只供回看，不迁成新案、待办或可领取的奖励。
   共用原始案号，一案最多引出一篇余波。生成目录、重温、续读均不掷骰。 */
const DestinyScenes=(()=>{
  const gap=3,windowTurns=9;
  const childKinds=new Set(['first','child','missed','parting']);
  const emperorKinds=new Set(['office','heart','quarrel','vow']);
  const seasons=[['lamp','rain'],['silk','storm'],['moon','letter'],['coat','ledger']];
  const maidKinds=new Set(['art','rank','quarters',...seasons.flat()]);
  const definition=r=>r&&Object.hasOwn(ScrollStories,r.kind)?ScrollStories[r.kind]:null;
  const currentNode=r=>{
    const nodes=definition(r)?.nodes;
    return nodes&&Object.hasOwn(nodes,r.node)?nodes[r.node]:null;
  };
  const unfinished=r=>r.status==='offered'||r.status==='playing';
  const stories=s=>s?.lifeScroll?.stories||[];
  const living=(s,id)=>{
    const n=s?.npcs?.[id];
    // 临时禁足、病休等由 suspended 控制。死亡、逐出与幽居冷宫才封存旧卷。
    return !!n&&!n.lifeArc?.dead&&!npcStoryExit(s,id,n)&&!n.secretFormulaEffects?.death&&
      !/已死|身死|亡故|已遣出|逐出|已出宫|出家|废为庶人/.test([n.life,n.status,n.state,n.health].join(' '));
  };
  function children(s){
    return heirMine(s).filter(h=>!h.dead&&h.alive!==false&&!npcStoryExit(s,h.name,h)&&
      !npcStoryExit(s,h.name)&&!s.npcs?.[h.name]?.lifeArc?.dead&&!s.npcs?.[h.name]?.secretFormulaEffects?.death);
  }
  function childOf(s,r){
    return children(s).find(h=>h.name===r.who&&(h.id||h.name)===r.child);
  }
  function canMeetChild(s,h){
    const ban=s.mainLine?.fanScroll?.facts?.noPrivateVisit;
    return (!h.raisedBy||h.raisedBy===s.protagonist.name)&&(!ban||ban!==h.id&&ban!==h.name);
  }
  function ruler(s){
    const id=Object.keys(s.npcs||{}).find(id=>isEmperorInSave(s,id));
    return id&&living(s,id)&&!npcStoryExit(s,id,s.world?.emperor)&&!npcStoryExit(s,id,s.emperor)?id:'';
  }
  function identity(s,id){
    const n=s.npcs?.[id];
    return isEmperorInSave(s,id)?s.world?.emperor?.name||n?.realName||id:n?.realName||n?.name||id;
  }
  // 起居簿与帝王近事按容量滚动。已见面落过笔的御前故事仍是这位天子的共历。
  function imperialShared(s,king=ruler(s)){
    if(!king)return false;
    return (s.bedchamber?.log||[]).some(x=>x.kind==='me')||
      (s.emperor?.memories||[]).some(m=>m.text&&['共历','和解','信物'].includes(m.type))||
      stories(s).some(r=>emperorKinds.has(r.kind)&&r.who===king&&r.identity===identity(s,king)&&
        r.scenes?.some(c=>c.decision&&c.result));
  }
  function sameFaction(s,id){
    const f=protagonistFactionOf(s);
    return f&&(factionNpcKey(s,f.leader)===id||talkFactionMember(s,f,id))?f:null;
  }
  function unavailable(s,r){
    if(!currentNode(r)||!living(s,r.who)||identity(s,r.who)!==r.identity)return '故人已不在此处';
    const {kind,who}=r,n=s.npcs[who];
    if(emperorKinds.has(kind)){
      if(ruler(s)!==who)return '御前情形已变';
      if(kind==='office'&&!(r.returnOffice?officeUnderReview(s):auditAuthority(s)))return '核查职掌已变';
      if(kind==='quarrel'&&!conflict(s,r))return '旧日分歧已过';
    }else if(childKinds.has(kind)){
      const h=childOf(s,r);
      if(!h||!canMeetChild(s,h)||!/皇嗣|皇子|皇女|公主|阿哥/.test(n.rank||h.gender||''))return '眼下不能单独相见';
      const age=heirAgeOf(h,s.turn,s);
      if(kind==='first'?age>=2:age<2)return '孩子年岁已变';
      if(kind==='child'&&(age<3||age>=13)||kind==='parting'&&age<13)return '孩子年岁已变';
      const f=heirFamilyOf(h);
      if(kind==='missed'&&(f.missed!==r.missed||f.missedAt!==r.missedAt))return '孩子等候的事已有变化';
    }else if(maidKinds.has(kind)){
      if(!servantRows(s).some(x=>x.id===who&&x.sv.role==='maid'))return '宫人已调离';
      if(kind==='rank'&&r.rank!==s.protagonist.rank)return '位份已变';
      if(kind==='art'&&!Object.hasOwn(s.protagonist.skills||{},r.art))return '这门功课已停';
    }else{
      if(!n.known||!isConsortNpc(who,n)||rankTitleOf(n.rank)==='皇后')return '身份已变';
      if(['gate','shelter'].includes(kind)&&sharedResidencePalace(s,'player',who)!==r.palace)return '已不同宫';
      if(kind==='joint'&&(auditAuthority(s)!=='自行裁定'||!officePartnerEligible(s,who)))return '协办资格已变';
      if(kind==='feast'&&s.feastOffice?.holder!==FEAST_ME)return '宴差已经交还';
      if(kind==='aftermath'){
        const sc=s.schemes?.find(x=>x.id===r.caseId),layout=layoutResultRows(s).find(x=>x.id===r.caseId);
        // 已从滚动账册淘汰的历史只保留开卷时的已知事实。仍在册时须服从最新处置。
        if(sc&&(!sc.done||sc.receipt?.status==='withdrawn'||
          sc.response&&(!sc.response.identified||!sc.receipt)||
          sc.supply&&!['expose','peace'].includes(supplyDisposition(sc))))return '原案已有变化';
        if(layout&&(!['success','failure','exposed'].includes(layout.status)||
          r.status==='offered'&&layoutReconciled(s,who,layout)))return '先前的交锋已有变化';
      }
      if(kind==='witness'){
        const stream=courtCurrents(s).find(x=>x.id===r.caseId);
        if(stream&&(stream.closed==null||stream.reopened!=null&&stream.reopened!==false))return '原案已重启';
      }
      if(['aftermath','witness'].includes(kind)&&(
        s.schemes?.some(x=>caseOrigin(x)===r.caseId)||
        layoutResultRows(s).some(x=>x.id===r.caseId&&x.usedAgainstPlayer)))return '旧事已有新的处置';
    }
    return '';
  }
  function suspended(s,r){
    if(s.butterflyEnd||s.heqinFinale||s.protagonist.dead||s.protagonist.alive===false)return '此生已落幕';
    if(s.layoutReveal||courtDetained(s)||cityTripActive(s)||disguiseActive(s))return '此刻不便相见';
    const n=s.npcs?.[r.who];
    if(!n)return '故人已不在此处';
    if(courtInPeril(r.who,s)||n.lifeArc?.penaltyUntil>s.turn||!mlFanActiveOf(s,r.who,n)||
      /卧床|病重|离宫|幽禁|禁足|待罪/.test([n.status,n.health,n.state].join(' ')))return '对方暂不能相见';
    if(childKinds.has(r.kind)&&['病重','卧床'].includes(childOf(s,r)?.health))return '孩子病中，待静养后再相见';
    if(emperorKinds.has(r.kind)&&s.emperor?.absence?.reason)return '眼下圣驾不便相见';
    if(['office','joint'].includes(r.kind)&&(s.officeAudit?.status==='waiting'||s.schemes?.some(x=>x.supply&&!x.done)))return '请先办完手头的原案';
    if(r.kind==='feast'&&s.feastOffice?.job)return '本场宴差尚未散席';
    return '';
  }
  function conflict(s,r){
    return (s.emperor?.memories||[]).find(m=>m.open&&m.xun===r.xun&&m.text===r.dispute&&['分歧','误会'].includes(m.type));
  }
  function ally(s,id){
    const f=sameFaction(s,id);
    return !!f||layoutRelation(s,id).value>=BOND_GATE.factionAlliance||
      (s.factions||[]).some(f=>!f.defunct&&f.attitude==='盟友'&&factionNpcKey(s,f.leader)===id);
  }
  const episodeKey=(type,...parts)=>JSON.stringify([type,...parts]);
  // 反击、借势等另有处置案号。原布局或六宫案卷只用来认重，不能借此揭开幕后人物。
  function caseOrigin(sc){
    const link=sc?.response?.source;
    return link?.id&&(/^(?:layout|sponsor|move|court):/.test(link.ref)||
      ['伪件','还击','借势','牵连','插手'].includes(link.type))?link.id:null;
  }
  function candidates(s,b){
    const list=[],turn=s.turn||0,npcs=s.npcs||{},past=b.stories;
    const add=(priority,kind,who,source,cause,extra={})=>{
      if(!who||!npcs[who]||b.used.includes(source))return;
      const last=past.findLast(r=>r.kind===kind);
      if(last&&(unfinished(last)||turn-last.issued<windowTurns))return;
      const r={kind,source,who,identity:identity(s,who),cause,node:'start',...extra};
      if(!unavailable(s,r)&&!suspended(s,r))list.push({priority,r});
    };
    const linked=new Set((s.schemes||[]).map(caseOrigin).filter(Boolean));
    const king=ruler(s),peer=id=>npcs[id]?.known&&isConsortNpc(id,npcs[id])&&rankTitleOf(npcs[id].rank)!=='皇后';
    const name=id=>npcLifeName(id,s);
    const ownMaid=servantRows(s).filter(x=>x.sv.role==='maid'&&living(s,x.id));
    const maid=ownMaid.find(x=>servantHasJob(x.sv,'贴身'))?.id||ownMaid[0]?.id;
    if(officeUnderReview(s))add(150,'office',king,'office:legacy','御前暂收的核查钥匙尚未交还。',{returnOffice:true});
    const audit=s.officeAudit;
    if(auditAuthority(s)){
      const ruling=s.schemes?.findLast(x=>x.id&&supplyDisposition(x)==='expose');
      if(audit?.status==='done')add(95,'office',king,episodeKey('audit',audit.month,audit.key),
        '你已办结「'+(OFFICE_AUDITS[audit.key]?.title||'本月份例核查')+'」，御前再议今后的裁定权。');
      else add(98,'office',king,ruling?episodeKey('case',ruling.id):'office:held','你手握份例核查权，御前问起往后的分工。');
    }
    const banquet=s.feastOffice?.last;
    if(banquet?.host===FEAST_ME&&s.feastOffice.holder===FEAST_ME){
      const colleague=[banquet.lead,banquet.second].find(peer);
      add(96,'feast',colleague,episodeKey('feast',banquet.serial),'你掌过的「'+banquet.name+'」已经散席。');
    }
    // 暗流账只读已核实、已收场的原卷，不把匿名指控、暗中反应或中间证物交给演员。
    for(const sc of [...(s.schemes||[])].reverse()){
      if(!sc.done||!sc.id||!peer(sc.who))continue;
      const origin=caseOrigin(sc);
      if(origin&&b.used.includes(episodeKey('case',origin)))continue;
      if(sc.response?.identified&&sc.receipt&&sc.receipt.status!=='withdrawn'){
        add(106,'aftermath',sc.who,episodeKey('case',sc.id),
          name(sc.who)+'递状的事已经查明，'+(sc.receipt.title||'案卷已结')+'。',{caseId:sc.id});
      }else if(sc.supply&&['expose','peace'].includes(supplyDisposition(sc))){
        add(91,'aftermath',sc.who,episodeKey('case',sc.id),supplyDisposition(sc)==='expose'?
          '冒领一案已当众查实授意之人。':'份例案已私下撤告。',{caseId:sc.id});
      }
    }
    for(const x of [...layoutResultRows(s)].reverse()){
      const who=x.judge||x.target;
      if(!x.id||linked.has(x.id)||!peer(who)||!['success','failure','exposed'].includes(x.status)||x.usedAgainstPlayer||
        layoutReconciled(s,who,x)||s.layoutReveal?.id===x.id)continue;
      add(100,'aftermath',who,episodeKey('case',x.id),'你与'+name(who)+'有过一次交锋，'+
        ({success:'你得了手',failure:'你未能如愿',exposed:'伪件被识破'})[x.status]+'。',{caseId:x.id});
    }
    // 六宫暗流的 fact、actor、traces 中可能有幕后原委。只用收到过的末条公报及其中点名的当事人。
    for(const stream of [...courtCurrents(s)].reverse()){
      const last=stream.trail?.at(-1);
      if(!stream.id||linked.has(stream.id)||stream.closed==null||stream.reopened!=null&&stream.reopened!==false||last?.heard==null||!last.notice)continue;
      const who=last.about?.find(id=>peer(id)&&[stream.actor,stream.victim,stream.witness].includes(id)&&
        [id,name(id),npcs[id].realName].some(label=>label&&last.notice.includes(label)));
      if(who)add(93,'witness',who,episodeKey('case',stream.id),'你已听说与'+name(who)+'有关的消息。'+
        last.notice.slice(0,88),{caseId:stream.id});
    }
    for(const h of children(s)){
      const id=h.name,age=heirAgeOf(h,turn,s),child=h.id||id,missed=heirFamilyOf(h).missed;
      if(!canMeetChild(s,h))continue;
      const missedAt=heirFamilyOf(h).missedAt;
      if(missed&&age>=2)add(105,'missed',id,episodeKey('missed',child,missed,missedAt),'你曾错过'+id+'的邀约。',{child,missed,missedAt});
      if(age<2)add(90,'first',id,episodeKey('first',child),id+'还不满两岁。',{child});
      if(age>=13)add(90,'parting',id,episodeKey('parting',child),id+'已满十三，渐渐有了自己的主意。',{child});
      if(age>=3&&age<13)add(88,'child',id,episodeKey('child',child),id+'已到可以启蒙的年岁。',{child});
    }
    const quarrel=s.emperor?.memories?.findLast(m=>m.open&&['分歧','误会'].includes(m.type)&&m.text);
    if(quarrel)add(104,'quarrel',king,episodeKey('imperial',quarrel.xun,quarrel.text),'你和皇帝还有一场未解的'+quarrel.type+'。',{dispute:quarrel.text,xun:quarrel.xun});
    if(imperialShared(s,king)){
      if(mlFavor(s)>=25||mlIntimacy(s)>=20)add(79,'heart',king,'heart:shared','御前有过一段相处，帝又与你单独相见。');
    }
    const vow=past.find(r=>r.kind==='heart'&&r.status==='done'&&r.who===king&&r.identity===identity(s,king)&&r.vowed);
    if(vow&&turn-vow.closed>=gap)add(96,'vow',king,episodeKey('vow',vow.id),'你和皇帝曾在一页词上按印，相约有事当面说。');
    for(const id of Object.keys(npcs).filter(peer)){
      const who=identity(s,id),relation=layoutRelation(s,id).value;
      if(auditAuthority(s)==='自行裁定'&&officePartnerEligible(s,id))
        add(99,'joint',id,episodeKey('joint',id,who),'你掌份例核查，'+name(id)+'与你交好，愿议联署之事。');
      const former=b.allies.find(x=>x.id===id&&x.identity===who);
      if(former&&relation<=former.bond-8)add(109,'split',id,episodeKey('ally',id,who),'曾与你交好的'+name(id)+'，近来与你渐渐生分。');
      else if(sameFaction(s,id)||ally(s,id))add(76,'split',id,episodeKey('ally',id,who),name(id)+'与你素有交情，如今却要与你分清彼此。');
      const palace=sharedResidencePalace(s,'player',id);
      if(palace){
        const extra={palace};
        if(relation>=20)add(68,'shelter',id,episodeKey('shelter',id,palace),'你与'+name(id)+'同住'+palace+'，平素来往亲近。',extra);
        add(relation<0?82:52,'gate',id,episodeKey('gate',id,palace),'你和'+name(id)+'同住'+palace+'。',extra);
      }
    }
    for(const x of [...(s.dialogueReceipts||[])].reverse()){
      if(!peer(x.npc)||x.stage!=='done'||!['gift','silver','matter'].includes(x.kind)||!x.text||x.carrier)continue;
      add(78,'receipt',x.npc,episodeKey('dialogue',x.turn,x.npc,x.kind,x.text),
        '你与'+name(x.npc)+'之间已有一笔'+({gift:'赠礼',silver:'银钱往来',matter:'约定'})[x.kind]+'落了实。',{receipt:x.text.slice(0,90)});
    }
    for(const task of [...(s.dialogueTaskClosed||[])].reverse()){
      if(!task.id||!peer(task.npc)||task.stage!=='done'||task.success!==true||!task.topic)continue;
      add(78,'receipt',task.npc,episodeKey('task',task.id),
        name(task.npc)+'已办妥「'+task.topic+'」。',{receipt:task.note});
    }
    if(b.rankChange&&s.protagonist.rank===b.rankChange.rank)
      add(89,'rank',maid,episodeKey('rank',b.rankChange.turn,b.rankChange.rank),'你如今是'+courtLabel(s.protagonist.rank,'',s)+'。',{rank:b.rankChange.rank});
    for(const [art,value] of Object.entries(s.protagonist.skills||{})){
      if(value>=35&&ART_SKILLS.includes(skillPoolKeyOf(art)))add(47,'art',maid,episodeKey('art',art),'你在'+art+'上已有些功夫。',{art});
    }
    for(const {id} of ownMaid)add(32,'quarters',id,episodeKey('maid',identity(s,id)),name(id)+'在你宫中当差。');
    // 宫中暂时太平时才取时令小事。每季两篇，按宫历年与篇名去重。
    const season=Math.floor((s.time.month-1)/3);
    if(maid&&!list.length)for(const kind of seasons[season]||[]){
      const last=past.findLast(r=>r.kind===kind&&r.who===maid&&r.identity===identity(s,maid));
      const reason=fmtTime(s.time)+'，'+name(maid)+'在你身边当差。';
      add(22,kind,maid,episodeKey('season',s.time.year,kind),reason,{season,previous:last?.scenes.at(-1)?.result});
    }
    // 多个原卷同时可接时，先让久未出现的一类人物出面。
    const prior=past.at(-1);
    const score=x=>x.priority-(prior?.who===x.r.who?18:0);
    return list.sort((a,b)=>score(b)-score(a))[0]?.r;
  }
  function normalize(s){
    if(!s?.protagonist)return;
    if(!s.lifeScroll||typeof s.lifeScroll!=='object'||Array.isArray(s.lifeScroll))s.lifeScroll={};
    const b=s.lifeScroll;
    const array=x=>Array.isArray(x)?x:[];
    b.stories=array(b.stories).filter(r=>r&&typeof r==='object');
    b.allies=array(b.allies).filter(a=>a?.id&&a.identity);
    b.seenEndings=array(b.seenEndings);
    b.rank??=s.protagonist.rank;
    const sources=new Set(array(b.used).filter(x=>typeof x==='string'));
    // 旧版章节可能同时存有快照、事实与原案链接。只迁移案号，不重新执行任何一项效果。
    for(const old of [s.mainLine?.fanScroll,s.mainLine?.destinyBook]){
      for(const chapter of Object.values(old?.chapters||{})){
        if(!chapter?.done&&!chapter?.facts?.result)continue;
        for(const id of [chapter.caseId,chapter.snapshot?.id,chapter.facts?.caseId,chapter.facts?.file?.id]){
          if(id)sources.add(episodeKey('case',id));
        }
      }
    }
    const seen=new Set();
    for(const [i,r] of b.stories.entries()){
      r.id??=i+1;
      r.scenes=array(r.scenes).filter(x=>x&&typeof x==='object');
      if(r.current){
        const c=r.current;
        c.lines=array(c.lines).filter(x=>x&&typeof x.text==='string');
        // 旧实录没有核账游标时按已核处理，不让旧对白变成二次支付的凭据。
        if(!Number.isSafeInteger(c.reviewed)||c.reviewed<0||c.reviewed>c.lines.length)c.reviewed=c.lines.length;
      }
      if(unfinished(r)&&(!r.source||seen.has(r.source)||!currentNode(r)||r.current&&r.current.node!==r.node)){
        r.status='closed';r.reason='旧事留存';
      }
      if(r.source){sources.add(r.source);seen.add(r.source)}
      if(Number.isInteger(r.issued))b.last=Math.max(b.last??-gap,r.issued);
    }
    for(const sc of s.schemes||[]){
      const origin=caseOrigin(sc);
      if(origin&&sources.has(episodeKey('case',sc.id)))sources.add(episodeKey('case',origin));
    }
    b.used=[...sources];
    b.version=1;
    return b;
  }
  function refresh(s){
    if(!s?.time||!s.protagonist||s.tutorialOpening||s.butterflyEnd||s.heqinFinale||s.protagonist.dead||s.protagonist.alive===false)return;
    const b=s.lifeScroll?.version===1?s.lifeScroll:normalize(s);
    const turn=s.turn||0;
    if(b.rank!==s.protagonist.rank){
      b.rank=s.protagonist.rank;b.rankChange={rank:b.rank,turn};
    }
    for(const id of Object.keys(s.npcs||{})){
      const n=s.npcs[id];
      if(!n?.known||!isConsortNpc(id,n)||!ally(s,id))continue;
      const key=identity(s,id),bond=layoutRelation(s,id).value;
      const old=b.allies.find(x=>x.id===id&&x.identity===key);
      if(old)old.bond=Math.max(old.bond,bond);
      else b.allies.push({id,identity:key,bond});
    }
    for(const r of b.stories.filter(unfinished)){
      const reason=unavailable(s,r);
      if(!reason&&!(r.status==='offered'&&turn-r.issued>=windowTurns&&!r.returnOffice))continue;
      r.status='closed';r.reason=reason||'缘分已过';r.closed=turn;
    }
    if(turn<2&&!officeUnderReview(s)||turn-(b.last??-gap)<gap||b.stories.filter(r=>r.status==='offered').length>=3)return;
    const r=candidates(s,b);
    if(!r)return;
    b.last=turn;b.used.push(r.source);
    if(r.caseId){
      const original=caseOrigin(s.schemes?.find(x=>x.id===r.caseId));
      if(original)b.used.push(episodeKey('case',original));
    }
    b.stories.push({...r,id:b.stories.length+1,issued:turn,scenes:[],status:'offered',unread:true});
  }
  function playable(s,r){
    return !!r&&stories(s).includes(r)&&unfinished(r)&&!unavailable(s,r)&&!suspended(s,r);
  }
  function open(s,r){
    if(!playable(s,r))return null;
    const def=definition(r),node=currentNode(r);
    r.status='playing';r.unread=false;
    const who=r.who;
    let c=r.current;
    if(!c){
      const recap=r.node==='start'&&r.previous?'还记得前一回。'+r.previous+'\n':'';
      const lines=[{who:'narr',text:recap+node.opening}];
      if(node.line){
        const self=npcSelfToPlayer(s,who);
        const line=!r.child&&self?node.line.replaceAll('我',self):node.line;
        lines.push({who:'npc',name:who,display:npcLifeName(who,s),text:line});
      }
      c=r.current={node:r.node,turn:s.turn,lines,reviewed:lines.length};
    }
    return {r,c,who,reviewFailed:!!c.awaitingReview,title:def.title+' · 第'+(r.scenes.length+1)+'场',where:def.place,cast:{actor:who}};
  }
  function current(s,d){
    return !!d&&d.who===d.r.who&&d.r.current===d.c&&d.r.node===d.c.node&&playable(s,d.r);
  }
  // 已收场的直接点选只在末尾追加一行主控动作。前面有玩家与对手的问答，才需承接实录。
  function spoken(c){
    return Array.isArray(c.lines)&&c.lines.some((l,i)=>l?.who==='me'&&c.lines[i+1]?.who==='npc');
  }
  function contextKey(s,d){
    const {r,who}=d;
    return JSON.stringify([r.id,r.kind,r.node,who,r.identity,npcLifeName(who,s),s.protagonist.rank,
      s.npcs[who].rank,r.child?heirDialogueAge(s,who):null,choices(r).map(x=>x.label)]);
  }
  function dialogueRows(lines,tail=24){
    if(!Array.isArray(lines))return [];
    // 保留开场与最近的原话，行号仍指向未截取的实录，确认时可回溯到原句。
    const out=[];
    lines.forEach((l,i)=>{
      if(l&&(i<2||i>=lines.length-tail||l.reunion))out.push({id:i+1,role:l.who,text:l.text,meeting:l.reunion||undefined});
    });
    return out;
  }
  // 模型只判断同场与行动语义。逐项绑定本地分支，绝不接受它提供的效果、结果或后继节点。
  function continuation(s,d,lines,reply){
    const number=v=>typeof v==='string'&&/^\d+$/.test(v.trim())?Number(v):v;
    const id=reply?.actor?.id??reply?.actor,through=number(reply?.through);
    const actor=typeof id==='string'&&(id===d?.who||canonicalSceneWho(id)===d?.who)?d.who:null;
    if(!current(s,d)||actor!==d.who||through!==lines.length)return null;
    const {presence}=reply,options=[],key=contextKey(s,d);
    if(presence==='apart')return {key,actor,through,presence,options};
    if(presence!=='together')return null;
    const local=choices(d.r),exits=storyExitAliases(s);
    const entries=Array.isArray(reply.options)?reply.options:[];
    const latest=lines.findLastIndex(l=>l.who==='me')+1;
    const confirmations=entries.filter(x=>x?.mode==='confirm'&&number(x.basis)===latest);
    for(const [index,branch] of local.entries()){
      const matches=entries.filter(x=>number(x?.index)===index);
      const wasBlocked=d.c.followup?.key===key&&Array.isArray(d.c.followup.options)&&
        d.c.followup.options.some(x=>x?.index===index&&x.mode==='blocked');
      if(matches.some(x=>x.mode==='blocked')||wasBlocked&&!matches.length){options.push({index,mode:'blocked'});continue}
      const item=matches.length===1?matches[0]:null;
      const mode=item?.mode,basis=number(item?.basis);
      const label=typeof item?.label==='string'?item.label.trim():'';
      const usable=label&&label.length<=40&&!/[<>\n\r{}]|statePatch|scrollIntent/i.test(label)&&
        !storyExitText(label,exits)&&!options.some(x=>x.label===label);
      if(mode==='confirm'&&latest>0&&basis===latest&&confirmations.length===1&&
         lines[basis-1].listener===actor&&lines[basis]?.who==='npc'&&lines[basis].name===actor&&
         !lines.slice(basis).some(l=>l.reunion)){
        options.push({index,mode,label:usable?label:branch.label,basis});
      }else if(mode==='act'&&usable)options.push({index,mode,label});
      // 在场已核实，选项缺失或依据不明确时只展示本地分支，等待玩家亲自选择。
      else options.push({index,mode:'choose',label:branch.label});
    }
    return {key,actor,through,presence,options};
  }
  function actionPlan(s,d){
    if(!current(s,d))return null;
    const {r,c}=d;
    if(!c.lines.some(l=>l.who==='me'||l.reunion)&&!r.scenes.some(spoken)){
      return {presence:'together',options:choices(r).map(({label},index)=>({index,label,mode:'act'}))};
    }
    // 旧档或已换情境的场次先核对原话。不能在等待期间退回固定选项。
    if(c.followup?.key!==contextKey(s,d))return null;
    const plan=continuation(s,d,c.lines,c.followup);
    if(!plan)return null;
    return {presence:plan.presence,options:plan.options.filter(x=>x.mode!=='blocked')};
  }
  // 新的得失仅针对这一次选择。案卷、原单和宴席的赏罚已经由它们自己的结算入口记过。
  function effects(s,r,fx,text){
    const who=r.who,extra=[],child=r.child?childOf(s,r):null,gain=n=>paceDelta(n,s);
    const relKey=emperorKinds.has(r.kind)?emperorRelKeyIn(s):layoutRelation(s,who).key;
    const original=maidKinds.has(r.kind)?servantAffinity(who,s):
      emperorKinds.has(r.kind)?mlFavor(s):layoutRelation(s,who).value;
    const record=(label,delta)=>{if(delta)extra.push(label+' '+(delta>0?'+':'')+delta)};
    if(fx.fear)record('忌惮',changeIntrigueFear(s,'player',gain(fx.fear)));
    if(fx.bond){
      if(maidKinds.has(r.kind)){
        setServantAffinity(who,servantAffinity(who,s)+gain(fx.bond),s);
        s.npcs[who].servant.lastTouch=s.turn;
      }
      else{
        const before=layoutRelation(s,who).value;
        layoutRelationChange(s,who,gain(fx.bond));
        // 原案已有暗流起因。其他故事里新结下的怨仍可自然引出后续发难。
        if(['aftermath','witness'].includes(r.kind))layoutIncidentalLoss(s,who,before,layoutRelation(s,who).value);
      }
    }
    if(fx.part){
      const group=sameFaction(s,who);
      // 只有自己领的一系，且本人确是普通成员时，才可当面分道。不能替第三方改名册。
      if(group?.player&&talkFactionMember(s,group,who)&&!s.pending?.some(x=>x.factionTalk?.npc===who)){
        group.members=group.members.filter(id=>factionNpcKey(s,id)!==who);
        s.npcs[who].faction='';s.npcs[who].factionTalkSettled=true;
        extra.push(npcLifeName(who,s)+'退出'+group.name);
      }
    }
    if(fx.office){
      if(r.returnOffice)s.lifeScroll.officeReturned=true;
      delete s.palaceOffice.partner;
      Object.assign(s.palaceOffice,{suspended:false,staffing:fx.office,delegated:fx.office!=='自行裁定'});
      extra.push('份例核查 · '+fx.office);
    }
    if(fx.joint){
      Object.assign(s.palaceOffice,{staffing:'盟友分担',delegated:true,partner:{id:who,identity:r.identity}});
      extra.push('联署人 · '+npcLifeName(who,s));
    }
    if(fx.leaveFeast){
      giveUpCourtFeast(s,FEAST_ME);
      extra.push('交还掌宴');
    }
    if(fx.art){
      const skills=s.protagonist.skills,before=Number(skills[r.art])||0;
      skills[r.art]=before+gain(fx.art);
      recordWisdomPractice(s,r.art,before,skills[r.art]);
      extra.push(r.art+' +'+gain(fx.art));
    }
    if(child){
      for(const [field,key] of [['依赖','family'],['学识','learn'],['礼仪','rites'],['体魄','health']]){
        if(!fx[key])continue;
        const before=Number(child[field])||0;
        child[field]=clamp01_100(before+gain(fx[key]));
        const change=child[field]-before;
        record(key==='family'?'亲密度':field,change);
      }
      const f=heirFamilyOf(child,true);
      f.lastTurn=s.turn;
      if(fx.comfort&&f.missed===r.missed){delete f.missed;delete f.missedAt}
      (f.memories??=[]).push({turn:s.turn,kind:'scroll',text,memory:text});
      f.memories=f.memories.slice(-8);
      heirRecord(child,text);
      if(!r.scenes.length)child.growth.parentVisits=(child.growth.parentVisits||0)+1;
    }
    if(emperorKinds.has(r.kind)){
      if(fx.vow)r.vowed=true;
      const key=emperorRelKeyIn(s),rels=s.relationships??={},old=rels[key];
      const e=s.emperor??={},before=mlIntimacy(s);
      if(fx.favor)rels[key]={...(typeof old==='object'?old:{}),type:'宠爱',value:Math.min(heqinFavorCap(s),mlFavor(s)+gain(fx.favor))};
      if(fx.intimacy)e.intimacy=clamp01_100(before+gain(fx.intimacy));
      if(fx.reconcile)conflict(s,r).open=false;
      e.lastContact=xunSerial(s.time);
      addEmperorMemory(e.memories??=[],{xun:fmtTime(s.time),text,type:fx.reconcile?'和解':'共历',open:false});
      trimEmperorMemories(e);
    }
    const value=()=>fx.favor?mlFavor(s):layoutRelation(s,relKey).value;
    if((fx.bond>0||fx.favor>0)&&value()>original&&value()<(fx.favor?heqinFavorCap(s):100))longBuffOneGain(relKey);
    if(fx.bond||fx.favor)record(fx.favor?'宠爱':'好感',value()-original);
    npcMemoryAdd(who,text);
    recordNpcActivity(who,text,'亲见');
    if(!r.scenes.length&&!emperorKinds.has(r.kind)&&!child)(s.npcMeets??={})[who]=(s.npcMeets[who]||0)+1;
    if(fx.bond||fx.fear||fx.part){
      recalcFactionPower(s);
      for(const group of s.factions||[])recalcFactionAttitude(group);
    }
    return extra;
  }
  function decide(s,d,index){
    if(s!==state||!current(s,d)||!Number.isInteger(index))return null;
    const {r,c}=d,option=currentNode(r).choices[index];
    if(c.awaitingReview||c.reviewed!==c.lines.length)return null;
    if(!option||option.next&&!Object.hasOwn(definition(r).nodes,option.next))return null;
    const action=actionPlan(s,d)?.options.find(x=>x.index===index);
    if(!action)return null;
    const quote=action.mode==='confirm'?c.lines[action.basis-1].text:'';
    if(!quote)c.lines.push({who:'me',listener:r.who,text:'（'+action.label+'）'});
    const memory=option.result;
    const order=s.lifeScroll.order=(s.lifeScroll.order||0)+1;
    const extra=effects(s,r,option.effects,memory);
    Object.assign(c,{order,branch:index,decision:action.label,quote,result:memory,extra,settled:s.turn,date:fmtTime(s.time),speaker:npcLifeName(r.who,s)});
    delete c.intent;delete c.followup;
    r.scenes.push(c);
    delete r.current;
    r.node=option.next;
    if(!option.next){r.status='done';r.closed=s.turn}
    const log='绘卷「'+definition(r).title+'」 · '+c.speaker+' · '+memory+(extra.length?'（'+extra.join('，')+'）':'');
    chronicleAdd(log);
    checkCourtStanding(s);
    return {done:r.status==='done',log,result:memory,extra};
  }
  function skip(s,r){
    if(!r||s.butterflyEnd||!stories(s).includes(r)||!unfinished(r)||r.returnOffice)return false;
    r.status='closed';r.reason='止于此处';r.closed=s.turn;r.unread=false;
    return true;
  }
  function choices(r){return currentNode(r)?.choices||[]}
  function available(s){return stories(s).filter(unfinished)}
  function remaining(s,r){
    return r.status==='offered'&&!r.returnOffice?Math.max(0,windowTurns-(s.turn-r.issued)):null;
  }
  function read(s){
    for(const r of available(s))if(playable(s,r))r.unread=false;
  }
  function unread(s){return !!s&&available(s).some(r=>r.unread&&playable(s,r))}
  return {normalize,refresh,open,current,decide,available,remaining,choices,actionPlan,continuation,contextKey,dialogueRows,suspended,skip,definition,stories,read,unread,children,ruler,imperialShared,playable};
})();
