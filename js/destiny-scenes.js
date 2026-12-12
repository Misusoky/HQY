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

  const legacyTong=scripts.tong;
  const ROMANCE={
    keep:{
      premise:'他怕人离开，便惯于先替人决定，把照料当成一种占有。玩家有拒绝和离开的自由；不把控制写成甜蜜的奖赏。',
      turns:[
        '他记得她的偏好，却已露出替她作主的苗头；只能从一件小事写出来。',
        '他把一句喜欢清净听成愿意久留，吩咐人把她原来的访约推了，或替她选定以后只许在哪儿见他。写清是哪一道吩咐，让玩家能指出哪件事被他代替决定。',
        '他以为备好一切她自会来。她确实指出哪里越了界，或当面拒绝以后，他才说出原以为她不会走的那点自负。不能一开口就彻底改好。',
        '到照旧该传她的时候，他把人叫回去，自己改掉那道越过主控意愿的指令。撤的是第二章那件具体安排，不能拿口头认错替代。',
        '让她亲口决定何时见、去哪儿、原来的交往留不留；他给的答复须兑现前章实际撤回的管束。'
      ]
    },
    distance:{
      premise:'他把冷淡当成护人的办法，也怕直接说出在意。玩家可能把疏远看成厌倦。避嫌有真实代价，两人不能一见面就懂对方的心意。',
      turns:[
        '在没人盯着时他记住一个细节，人一走近便收起那点亲近，落差轻一点。',
        '两人刚私下相处得好，转到有人看得见的场合，他却撤了亲自留给她的邀约，照常客客气气地称她位份。自己避嫌的顾虑留到当事人真正追问，不插入无来由的政敌。',
        '接住玩家真实的怀疑。他须说出当初瞒下的具体顾虑，并承认未问她愿不愿被这样保护；不能把她的不快归咎于不知好歹。',
        '旁人一在，他差点又照旧遣人替她推辞。这次当面收回吩咐，把利害说清，让她自己定来不来。不能拿另一回冷落冒充克制。',
        '若第三章没说透，补清当初实际瞒下的事；以后若要避嫌，他肯先把缘由告诉她，不替她答应。'
      ]
    },
    test:{
      premise:'他想听她说在乎，却偏爱激她吃醋来试。参与的妃嫔也是一个有立场的人，不是用完就扔的道具；她不能被诬陷或替他的试探担错。',
      turns:[
        '他记住她说过的小事，却想从她脸上再讨一个反应；刚见面时别一味挑衅。',
        '他明知玩家在场，仍请在册的高位妃嫔留坐，把原先只为玩家留的那一席当作寻常客座。接下来由他亲口试探，但不能断言玩家吃醋。',
        '她若说破或拒绝被比较，他必须自己认下拿旁人试她的事。说清想确认什么，也听清这件事哪里冒犯了她。',
        '他本想故技重施，让人传一句会引她猜疑的话，话未传到时亲自叫停，改为直说自己的所求。不把另一位妃嫔写成坏人。',
        '他终于能把前面借别人试探的那句话用自己的口问出来；答不答在她，不能替她吃醋或承认爱意。'
      ]
    }
  };
  scripts.tong=[
    chapter('偷闲','御花园','廊外下过一阵雨，擦过的石凳还泛着潮气。宫人端了两盏茶来，没有照例报谁的名号。',[
      beat('low','交好的妃嫔带主控来这处清静地，遇到帝在廊下小坐。她识趣退到可通传的位置，由帝接过话头；若她已退场，由帝自己开口。'),
      beat('ruler','换过茶或有人来回话以后，他主动记起玩家亲口说的一件寻常偏好，随手做了件小事让她察觉他记住了。只能用她确实说过的原话；不要凭空设她爱什么。')]),
    chapter('偏心','养心殿','门还开着，外头有人等一道回话。方才离你很近的那把椅子，如今让值事的人挪开了。',[
      beat('high','交好的高位妃嫔按本档关系说清她亲眼看到的一件邀请、座位或差使变动，不擅自替帝解释。若戏从试探起，她可以不高兴被利用。'),
      beat('ruler','把该性情线中先近后远的落差写成一件有形的事，由帝定下一道具体安排或当面试探，实在改变了此前两人相处的方式。关系里的误会留给玩家自己想，不替她写，也不急着和好。')]),
    chapter('当真','养心殿','案旁多放了一盏茶，谁也没有去碰。等当值的人掩了门，他才让人把茶端下去。',[
      beat('ruler','先让旧安排碰壁：他为一个不确定还会不会赴的约多留了一会儿。只在玩家已明确不赴时才能写她爽约；否则写他等不到她的答话。随后由他亲口提起第二章确实发生的那件事。'),
      beat('ruler','回应玩家确实说出口的质疑、拒绝或界限。他须承认自己当时的打算和没有问过她的地方，不能逼她就此原谅。玩家还没说破，不提交这一关。')]),
    chapter('失约','养心殿','内侍捧着刚领的口谕走到帘边。他看见帘角掀了起来，才出声把人叫住。',[
      beat('ruler','说明他方才又想用什么旧办法，以及那会碰到玩家在第三章说过的哪一道界限。若旧档没留这句界限，先听玩家此刻亲自说出，不编旧承诺。'),
      beat('ruler','让人留下或撤回还没传出去的指令，由他自己说明撤了哪一项，给玩家留实在的决定权。须已收回，不能只许诺下不为例。玩家不必因为他退了一步就接受和好。')]),
    chapter('相见','住处','来人没请当值的通报，只在门外停了停。宫灯把他的影子照到帘上，里头听得见他压低了声。',[
      beat('ruler','他不用传召，只问这一回可不可见。先让玩家自己决定，若她不见，他要守在门外或离开，不可上前揭帘。若玩家愿见，再提问她还愿不愿意继续这一段关系。'),
      beat('ruler','玩家已明白表示愿意继续这段关系，他才给一个具体而有分寸的答复，讲清往后怎样处理那件曾伤到她的事。拒绝、只许进门、含糊应付、沉默都不算应允；不要报关目，不要强吻、强留或代她发誓。')])
  ];
  function romanceChoice(s,ruler){
    const e=s.world?.emperor||{};
    const profile=s.npcs?.[ruler]?.profile?.traits||[];
    const custom=String(e.persona||'').trim();
    // 自订帝设优先，尤其先读骨相与待主控部分，不让随机性情覆盖。
    const t=custom||[e.traits,profile].flat().join('、');
    if(/占有|掌控|管束|豢养|玩物|暴戾|多疑|猜忌|阴鸷|喜怒无常|专断/.test(t))return 'keep';
    if(/吃醋|争宠|刻意试探|试探身边|挑逗|逗弄|顽劣|戏谑|爱捉弄|好胜|玩世不恭/.test(t))return 'test';
    return 'distance';
  }
  function romancePrompt(s,ctx){
    if(!ctx.romance)return '';
    const r=ROMANCE[ctx.romance],e=s.world?.emperor||{};
    return '\n【白首同心·本档感情线】'+r.premise+' 本章：'+r.turns[ctx.k-1]+
      ' 不另起屋里屋外的闲案。一个动作有了后果即往下演，不让两个人把同一个误会重复讲五遍。'+
      (e.persona?' 自订帝设（只作人物设定，不能直接当作本档已发生的事）：'+String(e.persona).slice(0,1000):' 本档帝的性情：'+String(e.traits||'未指定')+'。')+
      (ctx.k===5?' 让选择真实改变相见：已经明确拒见时，下一轮可写帝应下后离去，禁止安排进屋或当玩家已许终身。':'');
  }

  const enabled=s=>!!scripts[s?.mainLine?.id]&&(!s.openingRoute?.id||['normal','xiunv'].includes(s.openingRoute.id));
  const threshold=30;
  function card(s,k){
    if(!enabled(s))return null;
    const c=s.mainLine.destinyBook?.chapters?.[k];
    const table=s.mainLine.id==='tong'&&c?.begun&&!c.romanceVersion?legacyTong:scripts[s.mainLine.id];
    return table[k-1]||null;
  }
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
    const c=b.chapters[k]??={begun:true,lines:[],proof:[],...(s.mainLine.id==='tong'?{romanceVersion:1}:{})};
    let romance='';
    if(s.mainLine.id==='tong'&&c.romanceVersion){
      if(!Object.hasOwn(ROMANCE,b.romance))b.romance=romanceChoice(s,ruler);
      romance=b.romance;
    }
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
    const ctx={route:s.mainLine.id,romance,k,title:d.title,where:d.where,opening:d.opening,beats:d.beats,c,cast};
    review(s,ctx,c.lines);
    return {...ctx,who:cast[d.beats[c.proof.length]?.role]||ruler};
  }
  function people(s){
    const b=s.mainLine.destinyBook;
    return [...new Set([...Object.values(b?.contacts||{}),b?.rival])].filter(id=>active(s,id)).map(id=>({id,name:name(s,id)}));
  }
  function prompt(s,ctx,end,opening){
    const {c,beats,k,cast,title,where}=ctx;
    const story=s.mainLine.destinyBook;
    const seen=Object.entries(story.chapters).filter(([n])=>Number(n)<k).flatMap(([n,row])=>row.proof.map(p=>({章:n,谁:p.who,原话:p.quote,玩家原话:p.playerQuote||undefined,安排:p.answer||undefined})));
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
      romancePrompt(s,ctx)+'\n本章按顺序：'+JSON.stringify(ordered)+
      (c.absentRival?'\n旧对手已退场，后来的人只管自己的事，不能冒认早先做过的事。':'')+
      '\n能认的场内事实以实际对话为准；旧章没有保存的细节，新章不能编成已经发生。仅允许上述 id 的 NPC 以标明 who 的 act／say 出现，旁人只作环境，不替任何人宣布结果。若原角色退场，按本场名单中的接手人写，不得把旧人的记忆、家人或承诺移给接手人。'+
      (end?'\n玩家主动告退。结束演绎，不许在结算轮补演关目或更改已有结果。只核查确实发生过的待办及物品，不写新数值。':
        !next?'\n本章必要场面已有凭据。自然回应玩家，允许她改变决定。':
        '\n下一项待核：'+next.关目+'。先回应玩家当轮话。只在时机合适时演该项的具体结果，让负责的人说清，已发生的动作写在 act 或 narr。'+
        (opening?'刚开场时不能假定玩家已经作了决定。':'')+
        (decisionRules[ctx.route+k]?'涉及玩家的决定，保留拒绝、犹豫、只答应一部分以及事后撤回。已有明确答复就承接；只有决定仍不明确才简短确认这一件。':'')+
        ' 已显出的台词和动作由游戏核对，不用报 chapterBeat。返回 scene.state="ongoing" 和 options:[]。');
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
    delete p.mainBeat;delete p.chapterBeat;delete p.dossier;
  }
  // Evidence is reconstructed from rendered lines. Neither a model marker nor its
  // excerpt is authoritative, and a later turn can change an earlier decision.
  const outcomes={
    fan:[
      [/座签|席位|座次|挪出/,/留座|留席|照.{0,8}(?:一席|座次)|(?:翻|放|摆|搁).{0,9}座签.{0,5}(?:回来|回去|回原处)|座签.{0,6}(?:放回|翻回)|换.{0,6}一席/],
      [/荐帖|荐用|传话|撤走|旧人/,/荐|差事|当值|担责|问责/,/(?:撤|收回|驳回).{0,10}(?:荐帖|荐用)|(?:旧人|原来.{0,6}人|原经手人|原来.{0,6}女官).{0,8}(?:留任|留下|照旧当差)/],
      [/认下|算我一份|愿担|联名|署名|具名|同办/,/(?:具名|署名|联名|认领|共同担责|分工|各领|同办)/],
      [/核查|钥匙|共同署名|共同担责/,/(?:交|还|给|领|接).{0,12}(?:钥匙|核查)|(?:钥匙|核查).{0,14}(?:交|还|给|归)/],
      [/问责|荐人|用人|出了错|担责/,/裁定|裁决|分担|定夺|领差|用人|荐人/]
    ],
    tong:[
      [/廊|候|引|御前|陛下/,/记得|记着|你说|你爱|你喜|依你/],
      [/请帖|邀|座|差|请安|门/,/撤|留坐|客座|照旧|照例|改|邀|请安/],
      [/请帖|邀|约|试探|替你|座|吩咐|避嫌/,/原想|原怕|原以为|当时|没问|未问|试探|避嫌|有意/],
      [/替你|界限|越界|旧例|吩咐|口谕|试探/,/收回|撤回|撤下|撤了|叫回|别传|不用传|已改/],
      [/可愿|肯见|愿见|门外|可否|能否|可让|求见/,/以后|往后|从今|下次|再有|愿同你|愿与你/]
    ],
    an:[
      [/门|钥匙|搜屋|出入|清点/,/出入|钥匙|值守|清点|留名|登记|门禁/],
      [/误|以为|听说|撇下|疏远/,/收回|收口|澄清|说清|不再传|不往外传/],
      [/礼|仪|补台|代奏|接这一段/,/礼.{0,8}(?:继续|照常|照此)|(?:继续|接着|照常).{0,8}(?:礼|奏)|序乐照此继续/],
      [/限制|限你|值守|避嫌|处置|出入|门禁|往来/,/撤|照旧|照例|改为|只许|只限|只守|各担|各管/],
      [/封殿|清点|出入|更换|换人|住处|去处/,/担保|作证|亲眼|名册|存证|证据|可查/,/原宫.{0,8}(?:照住|照旧)|住处.{0,8}(?:照旧|不变)|仍住|恢复定例/]
    ]
  };
  const legacyOutcomes=[
    [/御前|传话|带你/,outcomes.tong[0][1]],
    [/调开|御前|门口/,/私事|迟迟|难处|一直|顾虑/],
    [/原打算|原想|要定|代价/,/改|收回|另办|重新/],
    [/偏爱|撤回|受损|成例/,/改|批示|破例|收回|撤回/],
    [/旧纸|记得|上回|那日/,/愿|以后|往后|下一回/]
  ];
  const hedged=/^(?:要是|倘|若|如果|假如)|(?:改日|明日|来日|等.{0,12}再|待.{0,12}再)|(?:据说|听闻|传话说)|(?:只是|不过是).{0,8}(?:问|打算|商量)/;
  const tentative=/[？?]|(?:还没|尚未|并未|不曾|没有|未曾|不准|不必|不肯|不愿|不接|不收|不会|不能|拒绝|作罢|取消|待议|再议)/;
  const hardReject=/不肯|不愿|不想|不接|不要|不必|不归|不由|不掌|拒绝|作罢|取消|不(?:弹|奏|抚琴|唱|绣|跳|领|收|见|继续|相守|和好)|收回.{0,8}(?:话|答应|答复)|各自安好|到此为止|以后别来|请.{0,5}回吧/;
  const conditional=/(?:若|如果|除非|前提|只要|要是|倘|否则|还要看|得看|再议|再说|尚未决定)/;
  const decisionRules={
    fan4:[['accept',/(?:我|本宫|臣妾|嫔妾)(?:愿(?:意)?|肯|来|便|就|这就)?(?:接|领|收|掌|接手).{0,8}(?:核查|差事|钥匙)|(?:钥匙|核查).{0,6}(?:我|本宫|臣妾|嫔妾)(?:来|愿|便|就)?(?:领|接|掌)|(?:我|本宫|臣妾|嫔妾)(?:愿意|愿).{0,6}担.{0,6}核查/]],
    fan5:[
      ['court',/(?:请|交|归|由|让)(?:御前|陛下|皇上|皇帝).{0,8}(?:裁定|定夺|做主|决定|分派|掌管|安排|来定|经手)|(?:日常用人|人事).{0,7}(?:归|交|由)(?:御前|陛下|皇上|皇帝)/],
      ['share',/(?:请|交|归|由|让)(?:盟友|本系|我这一系|自己这一系).{0,8}(?:分担|各管|各领|共管|领|办)|(?:盟友|本系|我这一系).{0,5}(?:分担|共担)/],
      ['own',/(?:用人|荐人|人事|宫务).{0,8}(?:由|归)?(?:我|本宫|臣妾|嫔妾).{0,4}(?:裁|定|经手|分派|打理|做主)|(?:我|本宫|臣妾|嫔妾)(?:来|自行|亲自).{0,6}(?:裁定|定夺|掌管|分派|定|管)/]
    ],
    tong5:[['willing',/(?:我|臣妾|嫔妾)?(?:愿意|愿|想|肯|盼).{0,10}(?:继续.{0,8}(?:关系|情分|往来|走)|再续.{0,7}(?:情分|旧情|这段)|从头来过|重新开始|重新来过|重新来|重归于好|和好|相守|一心|共度|在一起|走下去|往下走|好好相处)/]],
    an3:[['perform',/(?:我|本宫|臣妾|嫔妾)(?:愿|来|便|就|这就|可|能)?(?:替.{0,8})?(?:代弹|补奏|补台|献艺|弹|奏|抚琴|歌|唱|跳|舞|写|画|绣)|愿.{0,9}(?:弹|奏|抚琴|歌|舞|补台)/]]
  };
  const decisionTopics={
    fan4:/核查|钥匙|接任|领差|接这|接手/,
    fan5:/御前|盟友|裁定|定夺|用人|分担|人事|自己来/,
    tong5:/继续|相守|和好|情分|旧情|关系|再见|见你|见陛下|别进|不见|重新|从头|往下走/,
    an3:/献艺|代弹|奏|弹|抚琴|补台|这节礼|这一节|唱|绣|跳|写|画/
  };
  const isQuoted=text=>/(?:听说|转述|你说过|我.{0,4}(?:没说|未说)|说过.{0,2}[「『“"])/.test(text);
  const sentences=text=>String(text||'').split(/(?<=[。！？!?；\n])/u).map(t=>t.trim()).filter(Boolean);
  function speaker(who){
    return canonicalSceneWho(who)||String(who||'').trim();
  }
  function visibleRows(lines){
    return lines.flatMap((line,index)=>{
      if(line.who==='me'){
        if(line.text==='（结束对话）')return [];
        const parts=Game.playerSegs(line.text)||[];
        return parts.map(p=>({type:p.act?'playerAct':'player',text:p.act||p.text,who:'me',index,full:line.text}));
      }
      if(line.who==='npc'){
        const parts=line.segments||((line.text.match(/（[^（）]*）|[^（）]+/g)||[]).map(text=>
          text.startsWith('（')?{act:text.slice(1,-1)}:{text}));
        return parts.map(p=>({type:p.act?'act':'say',text:p.act||p.text,who:speaker(line.name),index}));
      }
      return line.who==='narr'?[{type:'narr',text:line.text,who:'',index}]:[];
    });
  }
  function lastDecision(rows,key){
    const topics=decisionTopics[key],rules=decisionRules[key];
    if(!rules)return null;
    let decision=null;
    for(const row of rows.filter(r=>r.type==='player'||key==='an3'&&r.type==='playerAct'&&!/心想|想起|想要|打算|正要|作势/.test(r.text))){
      const full=row.full||row.text;
      for(const sentence of sentences(row.text)){
        const clauses=sentence.split(/[，,；。]/).filter(Boolean);
        const modes=clauses.flatMap(c=>hardReject.test(c)?[]:rules.filter(([,match])=>match.test(c)).map(([mode])=>mode));
        const scoped=topics.test(sentence);
        const refusal=hardReject.test(sentence)||(key==='tong5'&&/只.{0,5}(?:许|准|让).{0,7}(?:进|避雨)|(?:今日|今夜)?不见|别进来/.test(sentence));
        const reverse=/收回.{0,8}(?:方才|刚才|适才|先前|答应|那话|的话)|改主意|方才.{0,8}(?:作罢|不算)/.test(sentence);
        if(!modes.length&&!scoped&&!reverse&&!(refusal&&key==='tong5'))continue;
        const positive=modes.length>0&&!conditional.test(full)&&!isQuoted(full)&&!/[？?]/.test(sentence);
        const vague=clauses.some(c=>/我(?:还|仍)?(?:没想好|拿不定)|先别|只是问问|等等/.test(c));
        if(positive&&!vague&&new Set(modes).size===1&&(!refusal||key==='fan5'&&!clauses.some(c=>rules.some(([,match])=>match.test(c))&&hardReject.test(c))))decision={mode:modes[0],quote:full,index:row.index};
        else if(refusal||reverse||modes.length||conditional.test(full)||vague)decision={mode:refusal||reverse?'refused':'unclear',quote:full,index:row.index};
      }
    }
    return decision;
  }
  function utterance(row,pattern,allowQuestion=false){
    return sentences(row.text).some(text=>pattern.test(text)&&!hedged.test(text)&&
      (allowQuestion||!tentative.test(text)));
  }
  function proofFor(s,ctx,lines){
    const rows=visibleRows(lines);
    const key=ctx.route+ctx.k;
    const patterns=(ctx.route==='tong'&&!ctx.romance?legacyOutcomes:outcomes[ctx.route])[ctx.k-1];
    const decision=lastDecision(rows,key);
    const proof=[];
    let from=-1;
    const actionEnding=['fan2','fan4','tong4','an3'];
    for(const [i,beat] of ctx.beats.entries()){
      const final=i===ctx.beats.length-1;
      const id=ctx.cast[beat.role];
      const options=rows.filter(r=>r.index>from&&r.who===id&&(r.type==='say'||final&&r.type==='act'&&actionEnding.includes(key))&&
        (!final||!decisionRules[key]||decision&&r.index>decision.index));
      const staffing=final&&key==='fan5'?{
        court:/(?:归|由|交给|交由|请)御前|朕(?:来|亲自).{0,8}(?:裁|定|安排)|(?:裁定|用人|决定).{0,7}(?:照旧|归御前)/,
        share:/分担|各领|共同/,
        own:/自行|由你|你来|交你|(?:用人|荐人).{0,8}(?:由|归).{1,8}裁定/
      }[decision?.mode]:null;
      const row=options.find(r=>utterance(r,patterns[i],!final)&&(!staffing||utterance(r,staffing)));
      if(!row)break;
      let playerQuote='',answer='',evidence=[];
      if(final&&decisionRules[key]){
        if(!decision||['refused','unclear'].includes(decision.mode)||decision.index>=row.index)break;
        playerQuote=decision.quote;
        answer=decision.mode;
        if(key==='an3'){
          const arts={琴:/弹|琴/,歌:/歌|唱/,舞:/舞|跳/,书:/书|写|字/,画:/画/,女红:/绣|针线/,香道:/焚香|调香/,棋:/棋/,医术:/医|诊/,莳花:/花/};
          if(!Object.entries(arts).some(([skill,verb])=>Number(s.protagonist.skills?.[skill])>=40&&verb.test(playerQuote)))break;
        }
        if(key==='fan5'&&answer==='share'&&!mlFanOwnFactions(s).length)break;
      }
      if(final&&key==='fan1'){
        const seat=/座签.{0,8}(?:翻回|摆回|放回|归位|摆定)|(?:翻回|摆回|放回|摆好|换上|重新摆).{0,12}座签|(?:留|添|换).{0,8}(?:一席|座签)/;
        const moved=rows.find(r=>r.index>from&&((r.type==='act'||r.type==='narr')&&utterance(r,seat)));
        if(!moved)break;
        evidence=[{type:moved.type,who:moved.who,text:moved.text}];
      }
      if(final&&ctx.romance&&key==='tong1'){
        const recollected=rows.filter(r=>r.type==='player'&&r.index<row.index).find(r=>{
          const what=r.text.match(/(?:爱|喜欢|偏爱|惯喝|惯用|偏好|常喝|素来用)([^。，！？；]{2,16})/)?.[1];
          return what&&!hardReject.test(r.text)&&!isQuoted(r.text)&&!/[？?]/.test(r.text)&&row.text.includes(what);
        });
        if(!recollected)break;
        playerQuote=recollected.full;
      }
      if(final&&ctx.romance&&key==='tong3'){
        const dissent=rows.find(r=>r.type==='player'&&r.index<row.index&&
          /不该|不必|不要|不能|不肯|不愿|不想|不成|不许|不接受|(?:凭什么|何必).{0,10}替我|(?:莫|别).{0,6}替我/.test(r.text)&&!isQuoted(r.text));
        if(!dissent)break;
        playerQuote=dissent.full;
      }
      proof.push({who:id,quote:row.text,type:row.type,playerQuote,answer,evidence});
      from=row.index;
    }
    return proof;
  }
  function review(s,ctx,lines){
    if(!enabled(s)||s.mainLine.id!==ctx.route||s.mainLine.stage!==ctx.k||
      s.mainLine.destinyBook?.chapters?.[ctx.k]!==ctx.c||ctx.c.done)return [];
    ctx.c.proof=proofFor(s,ctx,lines);
    return ctx.c.proof;
  }
  function finish(s,ctx,lines=ctx.c.lines){
    const {c,beats,k,route,cast}=ctx,ml=s.mainLine;
    if(review(s,ctx,lines).length!==beats.length)return false;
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
  return {enabled,card,view,people,noteContacts,reqOverride,opener,prompt,limitPayload,review,finish};
})();
