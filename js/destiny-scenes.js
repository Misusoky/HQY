/* 命途：每章只认这份剧本的关目。模型写临场戏，存档记录演员、原文与已演的关目。 */
const DestinyScenes=(()=>{
  const chapter=(title,where,opening,beats)=>({title,where,opening,beats});
  const beat=(role,action)=>({role,action});
  const scripts={
    fan:[
      chapter('留席','中宫','六宫还未入席。近门的一张座签被翻了过去，管座次的人正等上首示意。',[
        beat('low','她亲口交代自己被挪出席位，以及她为什么宁可站着也不敢先坐。她担心的是从此在六宫没了说话的位置。'),
        beat('judge','当着席上人的面，定下这张席到底怎么留。承接玩家的做法；可以承认主控为她争来的座，也可同意换成旁边一席或保留她今后的席位。结尾须有人真的按裁定动了座签。')]),
      chapter('撤荐','养心殿','一道更换六宫当值女官的荐帖已递到御前，帖子上被抹去的人今天仍在当差。',[
        beat('high','她亲口说出为何这道荐帖一准，原来敢为她或主控传话的人便都要从殿前撤走；她手上有一个可以保住旧人、却会连累自己的法子。'),
        beat('opponent','若有对手，令她当面交代所求，须是能从已有派系、职掌或恩怨讲得通的具体利益。若没有合适对手，由皇帝说清谁将承担荐用出错的责任，不能临时发明仇家。'),
        beat('ruler','皇帝听过玩家的应对，明确收回争议荐帖，把该差事留给原经手人或交御前另择，此后对手不能再借这道荐用施压。必须写成已裁定，不能说改日再议。')]),
      chapter('谁肯坐过来','中宫','引座的宫人看了一眼你的名签，没有立刻把它放下。',[
        beat('high','她说明自己肯在什么界限内与你站在一起；她需要想清楚的是旧交会如何看待她，不能只用好感高作答。'),
        beat('judge','当众认下这份由现有盟友或派系实际参与的安排。玩家若不愿盟友被点名，可改为由自己具名、盟友认领一项实差；必须明确谁今后担什么。')]),
      chapter('换了座次','中宫','御前来人时，原先摆在你面前的钥匙已收进匣里，旁边还留着一处空白待签。',[
        beat('judge','当面说明核查权为何暂停或为何尚未交定，提出一个真会改变主控权力的条件，不要拿虚构的供词作条件。已有交情或可核实的旧约，能帮助争取更宽的条件。'),
        beat('ruler','实际裁定份例核查交还或交付主控，说明是否要有另一个人共同担责，以及谁能动用钥匙。若玩家拒绝接任，照实写拒绝，不得申报本章完成。')]),
      chapter('你来定','养心殿','这次六宫等在御前，等的不是谁升了位，是往后出了事该先找谁。',[
        beat('judge','当场把长期要承担的麻烦摆到玩家面前，尤其是谁可以荐人、出了错算谁的；称呼和姿态从现在地位出发。'),
        beat('ruler','定下实际的宫务分工。由玩家的原话决定 answer 为 own（主控裁定）、share（在册盟友分担）或 court（御前裁定）。裁定须当六宫宣明；已有关系、停争与核查权照旧，不凭空改位份和家世。')])
    ],
    tong:[
      chapter('夹在折子里','养心殿','几本折子摊在御案上，案角却压着一张不该送到这里的纸。',[
        beat('low','她说明为何带主控到御前：有一句话若让宫人转述便会变味。不要替玩家在纸上写下她没有说过的话。'),
        beat('ruler','当面记下一件玩家亲自说过的小事，并在场中后段主动提起它，说明自己为什么留心。这件事不能是位份、赏赐或想侍寝。')]),
      chapter('灯下不见客','养心殿','外间的灯换过一次，来传话的人没有将它送进内室。',[
        beat('high','她亲口来通知主控，御前肯留一会儿话，却有人盯着门口；她肯把闲人调开，但不替两人传话。'),
        beat('ruler','相处时他讲清一桩自己迟迟不能处置、又不便对臣子开口的私事；对玩家的回答作具体回应。不能拿赏赐、请安、先帝遗命或虚构故人敷衍。')]),
      chapter('不替他说话','养心殿','内侍送上已经拟好的答复。皇帝压着纸角，偏没有把它交出去。',[
        beat('ruler','他把前一章私事变成一道此刻要定的决定，先说清自己原打算怎么做及其代价，给玩家真实反对的机会。'),
        beat('ruler','听到玩家确实提出异议后，他要回应那条异议：可以不全听，却须当面留下，允许她说完，并明确改动一处做法。不曾提出不同意见，就不申报此关目。')]),
      chapter('撤回朱批','养心殿','那份原拟发下去的批答，今日原封不动地送回了御案。',[
        beat('judge','指出前章的决定为什么会被宫里的人解读成偏爱；由在场掌权者说出谁会因这件事受损，以及已经有什么人要求撤回。'),
        beat('ruler','他确实破一项与本案有关的成例，并亲自留下批示或撤回原裁定，让代价落在自己身上。若玩家不接受，可以换成较小却真实的破例；不能替她答应。')]),
      chapter('经年旧纸','养心殿','人都散尽了，他从今日的折子里抽出一张早已折软的旧纸。',[
        beat('ruler','提起本档第一章或第二章实际演过的一桩细事，用它问清眼下两人之间还没有说透的事，不复述旧章。'),
        beat('ruler','当玩家确实说出希望彼此一心的意思，他给一个清楚而有分寸的回答，并说以后在真实处境里愿改哪一件事。不要求说固定台词；若玩家没许诺，两人不能稀里糊涂定终身。')])
    ],
    an:[
      chapter('一夜檐雨','住处','后窗下接了个盆，夜里起风，守门的人把内门也合上了。',[
        beat('low','她见主控住处门禁与差事没人说得清，亲口交代别宫曾有人被擅闯搜屋之后连出入都管不住；说清此时哪一处不妥。'),
        beat('low','她见证玩家安排出入或清点住处的一项具体办法，最后亲口确认怎样施行。若玩家另有更妥办法按她的来，不能替玩家指派不在本宫的宫人。')]),
      chapter('你听谁说的','御花园','约见设在临水的廊里。远远有人走过去，转弯时却往廊下看了一眼。',[
        beat('high','她告诉主控自己一直误以为主控有意撇下她，误会须从前章已演过的安排、玩家实际关系或双方未说透的分歧里生出来，不能凭空加罪。'),
        beat('high','她听过玩家的解释或退让，把自己此前对谁说过的话理清，并明确愿收回哪一句或怎样停止往外传。若玩家不肯讲和，让相处冷下来，此关可以以后再续。')]),
      chapter('留在席间','中宫','有人临时离席，宫人站在帘边，没有撤去原本为那人备下的东西。',[
        beat('judge','本该接下仪节的人不能上场，召集者原打算取消那一节；根据玩家确有的才艺问她愿不愿意以自己的办法留住这场礼。'),
        beat('judge','只认玩家确实提出或亲自做的一项合乎存档的技艺，收下其中有用的部分，宣布礼得以继续。不要写成赢了谁，也不许临场替主控发明一门才艺。')]),
      chapter('灯尽前','中宫','原本请你来的人今日没露面，帘里却另有一位等着。',[
        beat('opponent','留难者拿主控此前在宫中立下的安排或当众的行止来做文章，提出一项具体处置，如限往来或换值守。没人真有敌意就由掌权者出于避嫌发问，不虚构早有罪证。'),
        beat('judge','按玩家拿出的真实人情、存档情况或当场说理，落下一道真正能执行的折中：撤限制、收束到更窄的处置，或由出面者各担一半。若未能替自己解围，不报成功；不凭一句谢恩就推翻处置。')]),
      chapter('岁岁无惊','养心殿','封殿的口谕已经传出，登记册上却留着一行未写明的去处。',[
        beat('judge','前一场让步未能让局势安稳：宫里重新安排出入，主控可能失去熟识的人或住处的自主权。说明这次凭什么动她，不凭空翻出一件旧罪。'),
        beat('high','若前章关系仍可信，她说出自己亲眼能担保的实情；不敢担时明说边界，若她已退场不再派她回来，改由皇帝把现有证据提给玩家。'),
        beat('ruler','玩家靠自己留过的情分、亲口作出的选择或当场明说的让步，取得确定的处置：原宫照住，出入与差事恢复定例，不再留待次旬办。没有做出能让处置改变的选择时可以留此关未完。')])
    ]
  };

  const enabled=s=>!!scripts[s?.mainLine?.id]&&(!s.openingRoute?.id||['normal','xiunv'].includes(s.openingRoute.id));
  const threshold=30;
  const card=(s,k)=>enabled(s)?scripts[s.mainLine.id][k-1]:null;
  const book=s=>s.mainLine.destinyBook??={contacts:{},chapters:{},rival:''};
  const active=(s,id)=>!!s.npcs?.[id]&&mlFanActiveOf(s,id,s.npcs[id]);
  const favour=(s,id)=>{const r=s.relationships?.[id];return (r?.type==='仇恨'?-1:1)*(Number(r?.value??r)||0)};
  const rank=(s,id)=>rankScoreOf(s.npcs?.[id]?.rank);
  const name=(s,id)=>id?npcLifeName(id,s):'';
  const consorts=s=>palaceConsortIds(s).filter(id=>active(s,id));
  const high=(s,id)=>rank(s,id)>=rankScoreOf('嫔');
  const eligible=(s,isHigh)=>consorts(s).filter(id=>high(s,id)===isHigh&&favour(s,id)>=threshold);
  function noteContacts(s){
    if(!enabled(s)||s.mainLine.finished)return;
    const b=book(s);
    for(const [slot,n,wantHigh] of [['low',1,false],['high',2,true]]){
      const prior=b.contacts[slot];
      if(prior&&(active(s,prior)||b.chapters[n]?.begun))continue;
      b.contacts[slot]=eligible(s,wantHigh)[0]||'';
    }
  }
  function reqOverride(s,k,reqs){
    if(!enabled(s))return reqs;
    if(k<=2){
      const isHigh=k===2,slot=isHigh?'high':'low',kind=isHigh?'嫔及以上':'贵人及以下';
      const b=s.mainLine.destinyBook,id=b?.contacts?.[slot];
      const ok=!!(id&&(active(s,id)||b.chapters[k]?.begun)||eligible(s,isHigh).length);
      return [{label:isHigh?'高位妃嫔交好':'低位妃嫔交好',have:Number(ok),need:1,ok,dir:'high',text:'任一'+kind+'的妃嫔好感达到 30'+(ok?' ✓':'')}];
    }
    return s.mainLine.id==='fan'&&k===4?reqs.filter(x=>x.label!=='份例核查权'||s.mainLine.beats?.cull!=null):reqs;
  }
  function view(s,k){
    const d=card(s,k);if(!d)return null;
    const ml=s.mainLine,c=ml.destinyBook?.chapters?.[k];
    const completed=ml.finished||k<ml.stage;
    const check=mlStageCheck(s,{...ml,stage:k});
    const reasons=[...(k>ml.stage&&!ml.finished?['先演完前一章。']:[]),...check.reqs.filter(r=>!r.ok).map(r=>r.text)];
    return {heading:d.title,available:!completed&&k===ml.stage&&!reasons.length,completed,started:!!c?.begun,reasons,lines:c?.lines||[]};
  }
  function rivalCandidates(s,b){
    const friends=Object.values(b.contacts);
    return consorts(s).filter(id=>!friends.includes(id)&&!mlFanOwnSet(s).has(id))
      .sort((a,z)=>favour(s,a)-favour(s,z)||rank(s,z)-rank(s,a)).slice(0,4);
  }
  function opener(s,k,ruler){
    const v=view(s,k);if(!v?.available)return null;
    noteContacts(s);
    const b=book(s),d=card(s,k);
    const c=b.chapters[k]??={begun:true,lines:[],proof:[]};
    const judge=consorts(s).find(id=>rank(s,id)===rankScoreOf('皇后'))||ruler;
    const needsOpponent=d.beats.some(x=>x.role==='opponent');
    if(needsOpponent&&(!b.rival||!active(s,b.rival))){
      const pool=rivalCandidates(s,b);
      const hostile=pool.filter(id=>favour(s,id)<0);
      const faction=fanHostileFactions(s).find(f=>hostile.includes(f.leader));
      if(b.rival)c.absentRival=b.rival;
      b.rival=faction?.leader||hostile.find(id=>high(s,id))||hostile[0]||'';
    }
    const first={low:b.contacts.low||ruler,high:b.contacts.high||ruler,judge,ruler,opponent:b.rival||(s.mainLine.id==='an'?judge:ruler)};
    const replacement={low:ruler,high:ruler,judge,ruler,opponent:s.mainLine.id==='an'?judge:ruler};
    c.cast??=first;
    const cast=Object.fromEntries(Object.entries(c.cast).map(([role,id])=>[role,id===ruler||active(s,id)?id:role==='opponent'&&b.rival||replacement[role]]));
    return {route:s.mainLine.id,k,title:d.title,where:d.where,opening:d.opening,beats:d.beats,c,cast,who:cast[d.beats[c.proof.length]?.role]||ruler};
  }
  function people(s){
    const b=s.mainLine.destinyBook;
    return [...new Set([...Object.values(b?.contacts||{}),b?.rival])].filter(id=>active(s,id)).map(id=>({id,name:name(s,id)}));
  }
  function prompt(s,ctx,end,opening){
    const {c,beats,k,cast,title,where}=ctx;
    const story=s.mainLine.destinyBook;
    const seen=Object.entries(story.chapters).filter(([n])=>Number(n)<k).flatMap(([n,row])=>row.proof.map(p=>({章:n,谁:p.who,原话:p.quote,安排:p.answer||undefined})));
    const playedInChapter=c.lines.slice(-18).map(l=>({谁:l.who==='me'?'玩家':l.name||'旁白',原话:l.text}));
    const ordered=beats.map((x,i)=>({关目:i+1,由:cast[x.role],必须演:x.action,已演:i<c.proof.length}));
    const next=ordered[c.proof.length];
    const people=Object.values(cast).filter((id,i,all)=>id&&all.indexOf(id)===i).map(id=>({id,称谓:name(s,id)||id,好感:favour(s,id),位份:s.npcs?.[id]?.rank||'皇帝',性情:s.npcs?.[id]?.profile?.traits||[],曾用称谓:s.npcs?.[id]?.name||''}));
    const ties=Object.entries(story.contacts).map(([role,id])=>({role,id,当前可出演:cast[role]===id}));
    const presentPlayer={位份:s.protagonist.rank,宠爱:mlFavor(s),知心:mlIntimacy(s),忌惮:mlAttr(s,'忌惮'),擅长:Object.entries(s.protagonist.skills||{}).filter(([,v])=>Number(v)>=40).map(([n])=>n),掌核查:!!s.palaceOffice&&!s.palaceOffice.suspended};
    const memory=(Array.isArray(s.chronicle)?s.chronicle:[]).map(x=>typeof x==='string'?x:x?.text).filter(x=>typeof x==='string'&&people.some(p=>p.称谓&&x.includes(p.称谓))).slice(-5);
    const relations=people.map(p=>({谁:p.id,所处派系:(s.factions||[]).filter(f=>!f.defunct&&(f.leader===p.id||f.members?.includes(p.id))).map(f=>({名称:f.name,立场:f.attitude,领袖:f.leader})),近来实录:(s.npcs?.[p.id]?.memories||[]).slice(-3).map(m=>String(m?.text||m||'').slice(0,120))}));
    const knownPromises=(s.pending||[]).map(row=>({原话:pendText(row),近况:String(row?.work?.note||row?.note||'')})).filter(row=>people.some(p=>p.称谓&&(row.原话+row.近况).includes(p.称谓))).slice(-5);
    return '\n【绘卷专场·优先于日常铺排】第 '+k+' 章「'+title+'」，地点 '+where+'。不要推进旬数、触发临时支线或另起事件，不改身份、位份、技能、物品、规则与存档数值。不得替玩家说话、动手、同意或拒绝。写两三处能看到的动作和切题的对白，话音随人物与地位走。禁止「只一句」「是……还是……」「不是……而是……」式训诫，不重复之前的动作或问句。\n'+
      '各角色实际身份：'+JSON.stringify(people)+'；角色分工：'+JSON.stringify(cast)+'；前两段交情：'+JSON.stringify(ties)+'；本章近况：'+JSON.stringify(playedInChapter)+'；旧章实录：'+JSON.stringify(seen)+'；可参照的旧事：'+JSON.stringify(memory)+'；目前局面：'+JSON.stringify(presentPlayer)+'；在场人实际派系与经历：'+JSON.stringify(relations)+'；可沿用的待办与约定（未兑现的仍是约定）：'+JSON.stringify(knownPromises)+
      '\n本章按顺序：'+JSON.stringify(ordered)+
      (c.absentRival?'\n旧对手已退场，后来的人只管自己的事，不能冒认早先做过的事。':'')+
      '\n能认的场内事实以实际对话为准；旧章没有保存的细节，新章不能编成已经发生。仅允许上述 id 的 NPC 以标明 who 的 act／say 出现，旁人只作环境，不替任何人宣布结果。若原角色退场，按本场名单中的接手人写，不得把旧人的记忆、家人或承诺移给接手人。'+
      (end?'\n玩家主动告退。结束演绎，不许在结算轮补演关目或更改已有结果。只核查确实发生过的待办及物品，不写新数值。':
        !next?'\n本章必要场面都已演完。现在自然回应玩家的这句话，不重复宣布，也不再架新戏。':
        '\n本轮只处理第 '+next.关目+' 项，先回应玩家；有条件就让事情有实际变化，不止写等候、点头、反问。'+(opening?'刚开场时不能假定玩家已经作了决定。':'')+
        '仅当这一项真的演到，才在顶层附 chapterBeat:{"step":'+next.关目+',"who":"'+next.由+'","quote":"从指定人物本轮实际 say 中逐字摘录能证明事情已发生的连续一句","answer":"own|share|court 或留空"}。需要玩家表态而她还没表态，不报。NPC 约定以后再做不算已经做过。返回 scene.state="ongoing" 和 options:[]。');
  }
  function limitPayload(p,ctx){
    const allowed=new Set(Object.values(ctx.cast));
    const sc=p.scene&&typeof p.scene==='object'?p.scene:{};
    const actor=who=>{
      if(typeof who!=='string'||!who.trim())return '';
      if(allowed.has(who))return who;
      const key=canonicalSceneWho(who);
      return allowed.has(key)?key:'';
    };
    sc.who=actor(sc.who)||ctx.who;
    sc.where=ctx.where;
    if(Array.isArray(sc.parts)){
      sc.parts=sc.parts.flatMap(part=>{
        if(!part||typeof part.text!=='string')return [];
        if(part.type==='narr')return [{type:'narr',text:part.text}];
        if(!['act','say'].includes(part.type))return [];
        const who=actor(part.who);
        return who?[{type:part.type,who,text:part.text}]:[];
      });
    }else sc.parts=[];
    delete sc.line;
    delete sc.ledger;
    sc.speakers=[...new Set(sc.parts.map(x=>x.who).filter(Boolean))];
    delete sc.skillTest;
    delete sc.npcActivity;
    p.scene=sc;
    p.statePatch={};p.changes=[];p.options=[];p.todo=[];
    delete p.mainBeat;delete p.dossier;
  }
  function observe(ctx,report,rows){
    const {c,beats,cast}=ctx,i=c.proof.length,def=beats[i];
    if(!def||report?.step!==i+1||report.who!==cast[def.role]||typeof report.quote!=='string')return false;
    const q=report.quote.trim();
    const played=rows.some(l=>l.who==='npc'&&l.name===report.who&&String(l.text).includes(q));
    if(q.length<6||q.length>180||!played)return false;
    if(i===beats.length-1&&ctx.k===5&&ctx.route==='fan'&&!['own','share','court'].includes(report.answer))return false;
    c.proof.push({who:report.who,quote:q,answer:['own','share','court'].includes(report.answer)?report.answer:''});
    return true;
  }
  function finish(s,ctx){
    const {c,beats,k,route,cast}=ctx,ml=s.mainLine;
    if(!enabled(s)||ml.id!==route||ml.stage!==k||ml.finished||c.done||c.proof.length!==beats.length)return false;
    const ck=mlStageCheck(s,ml);if(!ck?.all)return false;
    if(route==='fan'&&k===2){
      const f=(s.factions||[]).find(x=>!x.player&&!x.defunct&&x.leader===cast.opponent&&!mlFanOwnFactions(s).includes(x));
      if(f)f.supplyChannelLost=true;
      (ml.fanScroll??={}).facts??={};
      ml.fanScroll.facts.removedChannel=true;
      ml.fanScroll.facts.storyPurge=true;
    }
    if(route==='fan'&&k===4)s.palaceOffice={...(s.palaceOffice||{}),name:'份例核查',suspended:false};
    if(route==='fan'&&k===5){
      if(!s.palaceOffice||s.palaceOffice.suspended)return false;
      const mode=c.proof.at(-1)?.answer;
      if(mode==='share'&&!mlFanOwnFactions(s).length)return false;
      s.palaceOffice.staffing={own:'自行裁定',share:'盟友分担',court:'御前裁定'}[mode];
      s.palaceOffice.delegated=mode!=='own';
    }
    c.done=true;
    const result=c.proof.at(-1);
    chronicleAdd('绘卷「'+ctx.title+'」：'+(name(s,result.who)||result.who)+'道：「'+result.quote.replace(/[「」]/g,'')+'」');
    (ml.beats??={})[ck.st.beat.id]=Number(s.turn)||0;
    return true;
  }
  return {enabled,card,view,people,noteContacts,reqOverride,opener,prompt,limitPayload,observe,finish};
})();
