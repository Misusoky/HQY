/* 翻手为云·绘卷。关目由玩家主动展开；历史演员只按存档 ID 续写。 */
const FanScroll=(()=>{
  const NAMES=['立威','剪羽','立系','清宫','独掌'];
  const TITLES=['留一炷香','领不走的人','谁肯坐过来','换了座次','你来定'];
  const BEATS=['awe','purge','banner','cull','cloud'];
  const PREVIEW=[
    '中宫留了一席。有人已经到了门外，还得看殿里的人肯不肯让她进去。',
    '有人正打算换掉旧人。一旦她这回得手，以后谁想过那道门，都得经过她。',
    '头一次有人替你说话，未必就肯一直站着。这回六宫都在，座次倒比从前松动了。',
    '案旁放着一张单子。你来之前，已有旁人在这里等了一道恩旨。',
    '皇上没有叫中宫先说。满殿的人都等你开口。'
  ];
  const room=s=>s?.mainLine?.fanScroll;
  function create(s){
    const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
    if(!record(s.mainLine.fanScroll))s.mainLine.fanScroll={v:1};
    const b=s.mainLine.fanScroll;
    if(!record(b.cast))b.cast={};
    if(!record(b.chapters))b.chapters={};
    return b;
  }
  const yes=(id,label)=>({id,label});
  const bad=reason=>({ok:false,reason});
  const person=(s,id)=>id&&Object.hasOwn(s?.npcs||{},id)?s.npcs[id]:null;
  const aliases=(s,id)=>[id,person(s,id)?.name,person(s,id)?.realName].filter(Boolean);
  const isSame=(s,who,id)=>!!who&&aliases(s,id).includes(who);
  const label=(s,id,fallback)=>id?((typeof npcLifeName==='function'?npcLifeName(id,s):person(s,id)?.name)||id):fallback;
  const rank=(s,id)=>rankScoreOf(person(s,id)?.rank||'');
  const regent=s=>Object.keys(s.npcs||{}).find(id=>active(s,id)&&rank(s,id)===rankScoreOf('皇后'))||'';
  function active(s,id){
    const n=person(s,id);
    return !!n&&mlFanActiveOf(s,id,n,aliases(s,id));
  }
  function favour(s,id){
    const r=s.relationships?.[id];
    return r?.type==='仇恨'?-Math.max(1,Number(r.value)||0):Number(r?.value??r)||0;
  }
  function adjust(s,id,n){
    if(!id)return;
    s.relationships??={};
    const emperor=id==='皇帝';
    const key=emperor?emperorRelKeyIn(s):id;
    const r=s.relationships[key];
    const cap=emperor?Math.max(100,favour(s,key)):100;
    // A mere reduction of favour cannot mutate the ruler's relationship into hatred.
    const val=Math.max(emperor?0:-100,Math.min(cap,favour(s,key)+n));
    const type=emperor?'宠爱':val<0?'仇恨':'好感';
    if(r&&typeof r==='object'){r.value=Math.abs(val);r.type=type}
    else s.relationships[key]={type,value:Math.abs(val)};
  }
  const consorts=s=>palaceConsortIds(s).filter(id=>person(s,id)&&active(s,id)&&!isSame(s,s.protagonist?.name,id));
  const idFor=(s,name)=>Object.keys(s.npcs||{}).find(id=>isSame(s,name,id))||'';
  const heirId=h=>String(h?.id||h?.name||'');
  const heirBy=(s,id)=>id?(s.heirs||[]).find(h=>h&&heirId(h)===id):null;
  function liveHeir(s,h){
    return !!h?.name&&h.alive!==false&&!h.dead&&!npcStoryExit(s,h.name,person(s,h.name)||h);
  }
  function separatedDaughter(s,id,queen){
    if(!queen||!active(s,queen))return null;
    const dowager=active(s,'太后');
    return (s.heirs||[]).find(h=>liveHeir(s,h)&&/皇女|女/.test(h.gender)&&isSame(s,h.mother,id)&&
      !isSame(s,h.raisedBy,id)&&(isSame(s,h.raisedBy,queen)||(dowager&&h.raisedBy==='太后')))||null;
  }
  function princeFor(s,rival,queen){
    if(!rival||!queen)return null;
    return (s.heirs||[]).filter(h=>liveHeir(s,h)&&/皇子|男/.test(h.gender)&&
      heirAgeOf(h,s.turn,s)>=3&&heirAgeOf(h,s.turn,s)<=7&&
      !isSame(s,h.raisedBy||h.mother,rival)&&h.mother!==s.protagonist?.name&&h.raisedBy!==s.protagonist?.name&&
      (!!idFor(s,h.mother)&&npcStoryExit(s,idFor(s,h.mother))==='已故'||isSame(s,h.raisedBy,queen)||(!h.raisedBy&&isSame(s,h.mother,queen))))
      .sort((a,b)=>heirAgeOf(b,s.turn,s)-heirAgeOf(a,s.turn,s)||heirId(a).localeCompare(heirId(b)))[0]||null;
  }
  const hasOffice=s=>!!s.palaceOffice&&!s.palaceOffice.suspended;
  const factionFor=(s,id)=>id&&(s.factions||[]).find(f=>!f.defunct&&!f.player&&isSame(s,f.leader,id));
  const factionMates=(s,f)=>(f?.members||[]).map(name=>idFor(s,name)).filter(id=>active(s,id)&&!isSame(s,f.leader,id));
  const ownAllies=s=>consorts(s).filter(id=>[...mlFanOwnSet(s)].some(name=>isSame(s,name,id)));
  const loyal=(s,id)=>ownAllies(s).includes(id)||favour(s,id)>=Math.max(BOND_GATE.destinyAlly+10,60);
  function seed(s){
    if(!fanScrollEnabled(s)||typeof FanChapterData==='undefined')return false;
    const b=create(s);
    if(b.castSeeded)return false;
    const cast=FanChapterData.cast(s);
    for(const key of ['queen','firstRival','beneficiary','witness']){
      if(!Object.hasOwn(b.cast,key))b.cast[key]=cast[key]||'';
    }
    if(!Object.hasOwn(b.cast,'prince'))b.cast.prince=heirId(princeFor(s,b.cast.firstRival,b.cast.queen));
    if(!Object.hasOwn(b.cast,'daughter'))b.cast.daughter=heirId(separatedDaughter(s,b.cast.beneficiary,b.cast.queen));
    b.castSeeded=true;
    return true;
  }
  const chapterMode=b=>typeof FanChapterData!=='undefined'&&b?.castSeeded;
  function people(s){
    const b=room(s);
    return [...new Set([b?.cast?.beneficiary,b?.cast?.witness,b?.cast?.firstRival,b?.cast?.queen])].filter(id=>active(s,id)).map(id=>({id,name:label(s,id)}));
  }
  function choicesForFirst(s,b){
    if(chapterMode(b))return active(s,b.cast.beneficiary)?[b.cast.beneficiary]:[];
    return consorts(s).filter(id=>id!==b.cast.firstRival&&id!==b.cast.queen&&rank(s,id)<=mlRankNow(s));
  }
  function selectOpponent(s){
    const rivals=mlFanRivals(s).filter(id=>active(s,id)&&id!==regent(s));
    const leading=rivals.find(id=>{
      const f=factionFor(s,id);
      return f&&!f.supplyChannelLost&&factionMates(s,f).length&&rank(s,id)>=rankScoreOf('嫔');
    });
    return leading||rivals.find(id=>rank(s,id)>=mlRankNow(s))||'';
  }
  function usableRival(s,id){
    const faction=factionFor(s,id);
    return id!==regent(s)&&active(s,id)&&faction&&!mlFanOwnFactions(s).includes(faction)&&!faction.supplyChannelLost&&factionMates(s,faction).length>0;
  }
  function cullTarget(s,b){
    const initial=b?.cast?.firstRival;
    const recent=b?.chapters?.[2]?.target;
    if(usableRival(s,recent))return recent;
    if(usableRival(s,initial))return initial;
    return mlFanRivals(s).find(id=>id!==regent(s)&&usableRival(s,id))||'';
  }
  const allyAtRank=(s,id)=>rank(s,id)>=rankScoreOf('才人')&&favour(s,id)>=BOND_GATE.destinyAlly;
  function witnesses(s,b){
    const own=ownAllies(s).filter(id=>allyAtRank(s,id));
    const fixed=b?.cast?.witness;
    if(!fixed)return own;
    if(active(s,fixed))return own.includes(fixed)?[fixed]:[];
    return chapterMode(b)?own.slice(0,1):[];
  }
  function unlockGap(s,k,b){
    const ck=mlStageCheck(s,k===s.mainLine.stage?s.mainLine:{...s.mainLine,stage:k});
    if(!ck)return '当前存档没有可展开的关目。';
    const unresolved=ck.reqs.filter(x=>!x.ok&&!(k===2&&x.label==='拆去对手助力')&&!(k===4&&x.label==='份例核查权'));
    const missing=unresolved.map(x=>x.text);
    if(missing.length&&k!==3)return missing.join('；');
    if(k===1&&!chapterMode(b)&&!choicesForFirst(s,b||{cast:{firstRival:selectOpponent(s),queen:regent(s)}}).length)return '尚无可以当众替她留座的在世妃嫔。';
    if(k===2&&!ck.reqs[0]?.ok&&!cullTarget(s,b))
      return '眼下没有哪一系还握着一道可拆的荐用门路。若旧敌已经退下，可等这件战果在存档里落定再来。';
    if(k===3){
      const w=b?.cast?.witness;
      if(chapterMode(b)&&active(s,w)){
        const gaps=missing.slice();
        if(favour(s,w)<BOND_GATE.destinyAlly)gaps.push('与'+label(s,w)+'的好感达到 '+BOND_GATE.destinyAlly+'（当前 '+Math.max(0,favour(s,w))+'）');
        if(rank(s,w)<rankScoreOf('才人'))gaps.push(label(s,w)+'位份达到从五品');
        if(!ownAllies(s).includes(w))gaps.push('与'+label(s,w)+'加入同一方阵营');
        if(gaps.length)return gaps.join('；');
      }
      if(!witnesses(s,b).length)return [...missing,'须有一位实际与你同系、好感达到 '+BOND_GATE.destinyAlly+' 且位份从五品及以上的在世妃嫔。'].join('；');
      if(missing.length)return missing.join('；');
    }
    return '';
  }
  function currentQueen(s,b){
    const id=regent(s);
    if(!Object.hasOwn(b.cast,'queen')||!b.cast.queen)return id?'皇后':'御前';
    return active(s,b.cast.queen)&&id===b.cast.queen?'皇后':'御前';
  }
  function present(s,b,k){
    const c=b.chapters[k];
    if(!c?.started)return {body:PREVIEW[k-1],choices:[]};
    const a=b.cast.beneficiary;
    const an=label(s,a,'那位妃嫔');
    const old=b.cast.firstRival;
    const rn=label(s,old,'席上主事的人');
    const Q=currentQueen(s,b);
    const queen=Q==='皇后';
    const actor=queen?'皇后':'皇上';
    const prince=heirBy(s,b.cast.prince);
    const caretaker=!!b.facts?.watchPrince&&liveHeir(s,prince)&&heirAgeOf(prince,s.turn,s)<=8;
    if(k===1){
      const candidates=choicesForFirst(s,b);
      const choices=candidates.flatMap(id=>[yes('support:'+id,'替'+label(s,id)+'留座'),
        ...(chapterMode(b)?[yes('private:'+id,'私下请人留位')]:[])]);
      if(chapterMode(b)&&!candidates.length){
        choices.push(yes('support:vacant','当众留下空席'),yes('private:vacant','请留空席'));
      }
      const chair=active(s,old)?rn+'叫人把窗边那把椅子撤了，几个已经进门的妃嫔谁也没出声。':'值事的人捧着座签转了一圈，把窗边那把椅子撤了；几个已在席上的人都看见了。';
      return {body:'雨下到半晌才停，进殿的人都绕着门槛前那一摊水走。'+chair+
        (chapterMode(b)&&active(s,a)?' '+an+'到了廊下，瞧见有人拿着自己的座签出去，便停在帘前。':'')+'\n\n你挨着炭盆坐，裙边还没烘干。她们便是叫你让出这个位置，也没有话来指你不肯让。',choices};
    }
    if(k===2){
      const target=cullTarget(s,b);
      const fresh=!!target;
      const targetName=label(s,target);
      const shifted=target!==old;
      const latestTarget=target&&target!==c.target;
      const proofBefore=!!mlStageCheck(s,s.mainLine)?.reqs.find(r=>r.label==='拆去对手助力')?.ok;
      const canWatch=!latestTarget&&(caretaker||liveHeir(s,prince)&&heirAgeOf(prince,s.turn,s)<=7&&!isSame(s,prince.raisedBy||prince.mother,target)&&(!b.facts?.protectPrince));
      const lead=shifted?'这回出面的是'+targetName+'。荐人的是她，旧席上那一争不必再提。':rn+'手里还有一道荐人的差事。';
      let body=fresh?lead+'她已领着自己荐来的人进殿，连请见的名帖都搁在了案上。':
        '今日没有人来续原先那道荐同党领差的成例。御前收起旧帖，问你往后打算让谁经手。';
      body+=liveHeir(s,prince)?'\n\n'+prince.name+'隔着帘子听了半天，只问原先照看他的人要到哪儿去。':'\n\n门外的人没有散。上回进来禀事还得有人举荐，从今日起，谁领差、谁担责，都要在御前自己开口。';
      return {body,choices:fresh||proofBefore?[yes('guard','请御前留下原来当差的人'),...(chapterMode(b)?[yes('bond','以自己名义担保')]:[]),...(canWatch?[yes('watch','留下旧人，暂由我照看'+prince.name)]:[])]:[]};
    }
    if(k===3){
      const own=witnesses(s,b);
      return {body:(b.facts?.seatManner==='public'&&b.facts?.savedSeat?'前次议事挨着你坐的人，今日有几个换了地方。她们把茶碗端过去，连座签也没拿，下首一时坐得满满当当。':'殿里陆续有人入座。有人端着茶去坐下首，那一边都快坐满了，你近旁还空着。')+'\n\n'+(a&&active(s,a)?an+'进来后先看了你一眼，欠了欠身，还没有坐。':'剩下一把椅子没人动。你看得见有人朝这里望了几次，见座次未定，仍站在帘前。'),
        choices:own.flatMap(id=>[yes('stand:'+id,'留座，请'+label(s,id)+'当众作答'),...(chapterMode(b)?[yes('soft:'+id,'请她亲自递一封折子')]:[])])};
    }
    if(k===4){
      if(c.terms==='heard'){
        const witness=b.facts?.stoodWith||b.cast.witness;
        const hasWitness=active(s,witness)&&loyal(s,witness)&&(b.facts?.witnessManner!=='petition'||favour(s,witness)>=65);
        const pledge=liveHeir(s,heirBy(s,c.daughter))&&c.daughterReturn&&active(s,a);
        const noSeat=c.lostOffice?'你的座还在，案上的钥匙已经收了。':'案上的钥匙还没交给任何人。';
        const body=(caretaker?prince.name+'那声「母妃」一出口，皇上便叫人把他领了出去。那孩子还抓着你的袖口，跟到帘子边才松手。\n\n':'')+noSeat+'\n\n'+(pledge?(an+'出来时把单子折在手心里。纸很薄，她攥得紧，你从背面仍看见了'+heirBy(s,c.daughter).name+'几个字。'):('出来时外头已经掌灯，夹道口还有几个人等着。她们没有问殿里说了什么，只问明早该把东西往哪儿送。'))+
          (caretaker?'\n\n'+actor+'说，往后你若不再单见'+prince.name+'，宫务仍可交你经手。':'\n\n'+actor+'肯把差事交给你，条件是别再为这回撤换的人留旧座。');
        return {body,choices:[yes('concede',caretaker?'应下不再单独见他，接掌宫务':'应下重新用人，接掌宫务'),...(hasWitness?[yes('appeal','请'+label(s,witness)+'与你一同在御前担保')]:[])]};
      }
      return {body:'进殿时，你原先的座没有动。'+(a&&active(s,a)?an+'站在案边，手底下压了张单子。听见你来，她先把手收开了。':'你没有见到原先那几个人。案边只添了一盏茶，盏盖还没揭。')+
        (caretaker?'\n\n'+prince.name+'听出是你，从帘后探了探头。皇上也在，你隔着帘子，看见他的手还按在孩子肩上。':'\n\n'+actor+'翻完案上几张各宫递来的名帖，往旁边一推：“那么多人等你一句话。也该让旁人办一回了。”'),
        choices:[yes('hear','听完'+(queen?'中宫':'御前')+'的安排'),...(chapterMode(b)?[yes('challenge','当面为自己辩一句')]:[])]};
    }
    const canRequestCustody=caretaker&&!!s.protagonist?.name;
    return {body:'这回六宫都到了，' + actor + '没先问别人的意思，只让你把案上的东西拿过来。\n\n' +
      (caretaker?prince.name+'等在帘边。他把袖口卷上去一截，又抻平，像是刚才已经被人教过该站在哪儿。':
        '往后每宫的差事要递给谁，谁又能更换下面的人，合该在今日定下来。你翻到空着的那一页，吩咐人磨墨。'),
      choices:[yes('rules',caretaker?'定下探视与用人安排':'定下用人办法，各宫依例办理'),
        ...(canRequestCustody?[yes('take','为'+prince.name+'请养，交还一部分用人权')]:[]),
        ...(chapterMode(b)&&!caretaker?[yes('imperial','请御前裁定日常差事')]:[]),
        ...(!caretaker&&ownAllies(s).length?[yes('share','让自己这一系分担宫务，核查仍由你掌')]:[])]};
  }
  function valid(s,k){
    return Number.isInteger(k)&&k>=1&&k<=5&&fanScrollEnabled(s);
  }
  function inspect(s,k){
    if(!valid(s,k))return {stage:k,title:NAMES[k-1]||'绘卷',body:'此卷供秀女命途「翻手为云」展开。',choices:[],available:false,started:false,completed:false};
    const b=room(s);
    const c=b?.chapters?.[k];
    const ml=s.mainLine;
    const out={stage:k,title:NAMES[k-1],heading:TITLES[k-1],started:!!c?.started,completed:!!c?.done,choices:[],body:PREVIEW[k-1],available:false,reason:''};
    if(c?.done){out.body=c.recap;return out}
    if(ml.finished||k<ml.stage){out.body='旧档已过这一折，未留下本场实录。';return out}
    if(k!==ml.stage){out.reason='前一折尚未写完。';return out}
    if(!c?.started){out.reason=unlockGap(s,k,b);out.available=!out.reason;return out}
    const v=present(s,b,k);
    const reason=unlockGap(s,k,b);
    return {...out,...v,choices:reason?[]:v.choices,reason:reason||(!v.choices.length?'眼下没人能接下一步，先回宫中另寻转机。':''),available:!reason&&v.choices.length>0};
  }
  function chapter(s,k){
    const v=inspect(s,k),ml=s?.mainLine;
    if(!valid(s,k))return {...v,reasons:['该章节尚未开放。']};
    const completed=!!v.completed||!!ml.finished||k<ml.stage;
    const reasons=[];
    if(!completed&&!v.available){
      if(k>ml.stage)reasons.push('完成第 '+(k-1)+' 章');
      const detail=k===ml.stage?v.reason:unlockGap(s,k,room(s));
      if(detail)reasons.push(...detail.split('；'));
    }
    return {...v,completed,reasons};
  }
  function begin(s,k){
    seed(s);
    const view=inspect(s,k);
    if(!view.available||view.completed)return bad(view.reason||'这一折尚不可展开。');
    if(view.started)return {ok:true,view};
    const b=create(s);
    if(!Object.hasOwn(b.cast,'queen'))b.cast.queen=regent(s);
    if(!Object.hasOwn(b.cast,'firstRival'))b.cast.firstRival=selectOpponent(s);
    const currentTarget=k===2?cullTarget(s,b):'';
    if(k===2&&!Object.hasOwn(b.cast,'prince'))b.cast.prince=heirId(princeFor(s,currentTarget,b.cast.queen));
    b.chapters[k]={started:true,startTurn:Number(s.turn)||0,...(k===2?{target:currentTarget}: {})};
    const dp=inspect(s,k);
    if(chapterMode(b))b.chapters[k].opening=dp.body;
    return {ok:true,view:dp};
  }
  function writeChronicle(s,k,recap,kind='close'){
    const key='fan-scroll-'+k+'-'+kind;
    if(!Array.isArray(s.chronicle)){s.chronicle=[];s.chronicleLegacy=true}
    if(!s.chronicle.some(x=>x?.fanScrollKey===key)){
      const time=s.time&&typeof fmtTime==='function'?fmtTime(s.time):'';
      s.chronicle.push({time,text:'绘卷·'+NAMES[k-1]+'：'+recap,fanScrollKey:key});
      if(s.chronicle.length>160)s.chronicle=s.chronicle.slice(-160);
    }
  }
  function recordLine(c,choice,line,narr){
    if(!line)return;
    c.dialogue=Array.isArray(c.dialogue)?c.dialogue:[];
    c.dialogue.push({choice,player:line.label,speaker:line.speaker,reply:line.reply,narr});
  }
  function resolve(s,k,choiceId){
    const view=inspect(s,k);
    if(!view.started||view.completed||!view.available||!view.choices.some(c=>c.id===choiceId))return bad(view.reason||'这个选择已经不能再办。');
    const b=room(s),c=b.chapters[k],f=b.facts??={};
    const a=b.cast.beneficiary,r=b.cast.firstRival,w=f.stoodWith||b.cast.witness,queen=b.cast.queen;
    const line=chapterMode(b)?FanChapterData.line(s,k,choiceId,b):null;
    if(chapterMode(b)&&!line)return bad('这句尚未写好。');
    if(line&&!c.opening)c.opening=view.body;
    const al=label(s,a),wl=label(s,w);
    const h=heirBy(s,b.cast.prince);
    let recap;
    if(k===1){
      const id=choiceId.slice(choiceId.indexOf(':')+1),soft=choiceId.startsWith('private:'),name=label(s,id);
      if(id==='vacant'){
        f.seatManner=soft?'quiet':'public';
        if(!soft&&r&&active(s,r))adjust(s,r,-2);
        recap=soft?'宫人把那枚座签翻了个面，空席照旧留到散席。':'值事的人本要把椅子抬走，听你说完，又原样放了回去。这回没人再催他。';
      }else{
        if(!chapterMode(b))b.cast.beneficiary=id;
        const possibleChild=separatedDaughter(s,id,queen);
        const child=chapterMode(b)&&heirId(possibleChild)!==b.cast.daughter?null:possibleChild;
        if(child&&!chapterMode(b))b.cast.daughter=heirId(child);
        f.savedSeat=true;
        f.seatManner=soft?'quiet':'public';
        f.supportAt=Number(s.turn)||0;
        c.actors={beneficiary:id,opponent:r||'',queen:queen||''};
        adjust(s,id,soft?3:5);
        if(!soft&&r&&active(s,r))adjust(s,r,-4);
        recap=soft?(name+'从侧门进来，坐在你让出的半席上。散时她替你把茶盏往里一挪，免得宫人收桌时碰落。'):
          child?('你把座让给'+name+'。她在众人面前坐了片刻，等来女儿隔帘喊她。散席后她从袖里摸出一根打歪了的穗子，问你肯不肯系在钥匙上。'):
          ('你把座让给'+name+'。值事的人望向上首，等了一会儿，终于将那盏撤下去的茶又端了回来。散席时'+name+'走在你身后，直到没人了，才说方才那一席她记下了。');
      }
    }else if(k===2){
      const target=cullTarget(s,b);
      const foe=factionFor(s,target);
      const targetName=label(s,target);
      const existing=mlStageCheck(s,s.mainLine)?.reqs.find(x=>x.label==='拆去对手助力')?.ok;
      if(target&&foe){
        foe.supplyChannelLost=true; // 沿用既有派系禁用份例发难权限；不改人名、派系归属或冷宫状态。
        f.removedChannel=true;
        f.removedFaction=foe.name;
      }else if(!existing)return bad('对手这条荐用的门路已经变了，需要先确认旧局的结果。');
      if(liveHeir(s,h)){
        f.protectPrince=heirId(h);
        if(choiceId==='watch'){f.watchPrince=heirId(h);f.careStartedTurn=Number(s.turn)||0;}
      }
      if(choiceId==='bond'){adjust(s,'皇帝',-3);f.pledgedStaff=true;}
      c.actors={opponent:target||'',prince:liveHeir(s,h)&&target===c.target?heirId(h):''};
      recap=choiceId==='watch'?('你将'+h.name+'留在跟前照看，夜里等他睡沉了才回去。御前撤了原来的荐帖。'+(target?targetName+'那一系从此不能再借内务府插手份例。':'旧人留任，先前收回的门路没有重开。')):
        ((choiceId==='bond'?'御前在名帖末尾添了你的名字，旧人领着差事走了。':'御前撤去那道荐用，旧人仍旧当差。')+(f.removedChannel&&target?targetName+'那一系不能再借原来的门路插手份例。':'先前收回的门路没有重开。'));
    }else if(k===3){
      const id=choiceId.slice(choiceId.indexOf(':')+1),name=label(s,id),soft=choiceId.startsWith('soft:');
      if(!chapterMode(b))b.cast.witness=id;
      c.actors={witness:id,beneficiary:a||''};
      f.stoodWith=id;
      f.witnessManner=soft?'petition':'public';
      adjust(s,id,soft?1:3);
      if(soft)adjust(s,'皇帝',2);
      recap=soft?(name+'没有起身。她把自己的名签夹进折子，让你当面递了上去；御前收折时，特地翻回来认了一遍她的名字。'):
        name+'把茶端了过来，挨着你坐下。当着满殿的人，有人问她往后找谁拿主意，她先看向你，等你把话说完才问自己该做什么。';
    }else if(k===4){
      if(choiceId==='hear'||choiceId==='challenge'){
        if(choiceId==='challenge'){adjust(s,'皇帝',-2);f.challengedOffice=true;}
        c.terms='heard';
        c.lostOffice=hasOffice(s);
        if(c.lostOffice)s.palaceOffice.suspended=true;
        c.queen=currentQueen(s,b)==='皇后'?queen:'';
        c.requireNoVisit=!!f.watchPrince&&liveHeir(s,h)&&heirAgeOf(h,s.turn,s)<=8;
        c.daughter=b.cast.daughter||'';
        const child=heirBy(s,c.daughter);
        c.daughterReturn=!!(a&&active(s,a)&&!loyal(s,a)&&child&&separatedDaughter(s,a,c.queen)===child);
        if(c.daughterReturn){child.raisedBy=a;if(s.world)s.world.heirs=heirSummary(s);}
        c.actors={queen:c.queen,beneficiary:a||'',witness:w||'',prince:c.requireNoVisit?heirId(h):''};
        const part=c.requireNoVisit?h.name+'当着皇上唤你母妃。':'御前重新过问六宫的差事。';
        writeChronicle(s,k,part+(c.lostOffice?'你手里的份例核查权暂扣。':'核查差事仍未交定。')+
          (c.daughterReturn?al+'接'+child.name+'回宫抚养。':''),'terms');
        const after=inspect(s,k);
        recordLine(c,choiceId,line,after.body);
        return {ok:true,view:after};
      }
      s.palaceOffice={...(s.palaceOffice||{}),name:'份例核查',suspended:false};
      const won=choiceId==='appeal';
      const noVisit=!!(c.requireNoVisit&&liveHeir(s,h)&&heirAgeOf(h,s.turn,s)<=8);
      if(!won&&noVisit)f.noPrivateVisit=heirId(h);
      if(won)adjust(s,w,2);
      if(!won&&c.daughterReturn&&active(s,a))adjust(s,a,-4);
      if(won&&noVisit)adjust(s,'皇帝',-3);
      recap=won?('你等到'+wl+'进来，才把原先那把钥匙放回案上。她没有替你说什么清白，只肯和你一同签字担责。'+(c.lostOffice?'核查权归还。':'份例核查从此交你掌管。')):
        ('你接下那把钥匙。'+(c.lostOffice?'核查权归还。':'份例核查从此交你掌管。')+(noVisit?'值守的人依旨记下：往后不得单见'+h.name+'。':'原调换的人照旧，不复原差。'));
    }else{
      const child=liveHeir(s,h)&&f.watchPrince&&heirAgeOf(h,s.turn,s)<=8;
      c.actors={queen:currentQueen(s,b)==='皇后'?queen:'',prince:child?heirId(h):'',witness:active(s,w)?w:''};
      if(choiceId==='take'&&child){
        h.raisedBy=s.protagonist.name;
        if(s.world)s.world.heirs=heirSummary(s);
        f.noPrivateVisit='';
        s.palaceOffice.delegated=true;
        s.palaceOffice.staffing='御前裁定';
        adjust(s,'皇帝',-5);
        recap='你领'+h.name+'回宫抚养，仍掌份例核查，日常差事则交还御前裁定。皇上把名帖收了回去，叫人明日把孩子的书搬来。';
      }else if(choiceId==='imperial'){
        s.palaceOffice.delegated=true;
        s.palaceOffice.staffing='御前裁定';
        adjust(s,'皇帝',3);
        recap='你留下核查的钥匙，举荐人选的帖子仍往御前递。皇上把奏册合上，叫六宫照此办理。';
      }else if(choiceId==='share'){
        s.palaceOffice.staffing='盟友分担';
        for(const id of ownAllies(s))adjust(s,id,2);
        s.palaceOffice.delegated=true;
        recap='你留下核查的钥匙，让自己这一系各领一摊日常差事。众人当着皇上的面认下了各自的职责。';
      }else{
        s.palaceOffice.delegated=false;
        s.palaceOffice.staffing='自行裁定';
        if(child)f.noPrivateVisit='';
        recap='今后六宫照你议定的章程用人，核查仍由你掌。'+(child?h.name+'仍在原处，探视有了定例，不再由当差的人临时作主。':'宫门落锁前，各宫已拿到了新安排。');
      }
    }
    recordLine(c,choiceId,line,recap);
    c.done=true;
    c.choice=choiceId;
    c.recap=recap;
    c.endTurn=Number(s.turn)||0;
    s.mainLine.beats??={};
    s.mainLine.beats[BEATS[k-1]]=Number(s.turn)||0;
    writeChronicle(s,k,recap);
    return {ok:true,recap,proof:true,view:inspect(s,k)};
  }
  function proof(s,k){return !!room(s)?.chapters?.[k]?.done;}
  return Object.freeze({inspect,chapter,begin,resolve,proof,seed,people});
})();
const FanStory=FanScroll;
