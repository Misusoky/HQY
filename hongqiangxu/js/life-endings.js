/* 落幕只读这份存档已经发生的事情。志向、人物台词、推荐选项都不是达成凭据。
   终章与卡片在同一时刻定稿，后来读档、重绘、保存图片不再抽取或改写经历。 */
const LifeEndings=(()=>{
  const routes={
    kindred:{label:'山水知音',text:'你翻过旧日的几页字，忽然想起还有件趣事未曾告诉他。来日相见，你有的是话说。'},
    vow:{label:'灯下有约',text:'你记得那些匆匆的照面，也记得他如约而来时，停在廊下等你走近的模样。往后要走的路，你们仍愿一道商量。'},
    farewell:{label:'各自珍重',text:'你曾把心意托付给一个人，也曾与他告别。你没有忘记那些日子。如今再走过旧地，你已经能安静地看一会儿花了。'},
    phoenix:{label:'凤仪天下',text:'六宫朝见的脚步渐远。你回身望了一眼那张曾经遥不可及的座椅，伸手扶正了自己的凤冠。'},
    together:{label:'白首同心',text:'帘外有人候着传话，他却把手里的事放了一放。两个人坐在窗下，连岁月过去也没有听见。'},
    mother:{label:'母凭子贵',text:'旧日殿前，人们先问你的位号。如今提起孩子的名字，便有人抬头望向你。'},
    quiet:{label:'深宫自守',text:'你替自己留住了一方清静。日影移过窗棂，宫墙外又是一春，门内仍有一盏为自己留的灯。'},
    cold:{label:'失势冷宫',text:'旧牌已折，殿前无人唱名。你亲手掩上了那扇门，把外头的脚步声关在了风里。'},
    passed:{label:'红颜早逝',text:'帘前的光从白移到昏黄，再没有人起来挑灯。后来翻过这一页的人，只知道有人曾在这里住过。'},
    poison:{label:'红颜早逝',text:'门只开了一条缝。一碗汤递了进来，没有食单，也没人试味。你尝到一丝苦，想敲碗唤人，手却已抬不起来。翌日，起居簿只添了一个「薨」字。那碗毒汤是谁送的，始终无人提起。'},
    friends:{label:'隔墙知己',text:'你们约好，谁先得了一旬的空，就把帖子送到对方宫里。门房早认得那一笔字，看见信来，总要多备一副碗筷。'},
    steward:{label:'一印六宫',text:'执印的最后一日，你把原簿和副本分交两个人保管。新任女官问起缘由，你翻出当年亲自查过的一桩案子。'},
    artist:{label:'宫中有集',text:'你把这些年的功课按日子排好，最生疏的一件也没舍得丢。来学手艺的新人翻开第一页，先认出了你的名字。'},
    age:{label:'岁晚长安',text:'宫里的旧树又添了一圈年轮。你让人把小几搬到日头底下，慢慢翻过这些年记下的日子。'},
    // 旧案终章辞。
    tong:{label:'白首同心',text:'临去，他握住你的手，像很多年前在帘后那样。你想还有一句话没告诉他，才开口，先松开的却是你自己的手。'},
    an:{label:'长乐岁安',text:'院里有人把早饭搁在窗下。你听着瓷盏碰在木案上的轻响，心想今日不必赶着去见谁，便又闭了会儿眼。'},
    fan:{label:'翻手为云',text:'各宫递来的文书齐整地搁在案上。你最后一次拿起那方印，没有落下。窗外天色尚早，你忽然想出去走走。'},
    regicide:{label:'弑君',text:'丧钟在宫墙之间回荡。你以为还会响第三声，等了很久，却只听见有人在窗外扫落花。'}
  };
  const voluntary=['phoenix','together','mother','quiet','cold','kindred','vow','farewell','friends','steward','artist','age'];
  const duration=s=>Math.max(0,s.time?paceElapsedSince(s,0):Number(s.turn)||0);
  function tenure(s){
    const turns=duration(s),years=Math.floor(turns/24),months=Math.floor(turns%24/2);
    return (years?years+'年':'')+(months?months+'个月':'')+(turns%2?'1旬':'')||'未满一旬';
  }
  function crowned(s){
    return rankTitleOf(s.protagonist.rank)==='皇后'&&(!s.courtTable||s.topGrant?.office==='中宫');
  }
  const children=s=>heirMine(s);
  const closeChild=h=>Number(h.growth?.parentVisits)>=3&&Number(h.依赖)>=60;
  const strength=(s,h)=>heirAgeOf(h,s.turn,s)>=3&&['学识','礼仪','体魄'].find(k=>Number(h[k])>=60);
  const grownClose=(s,h)=>closeChild(h)&&strength(s,h);
  function available(s){
    if(!s?.protagonist||s.tutorialOpening||s.butterflyEnd||s.heqinFinale||s.protagonist.dead===true||
      s.protagonist.alive===false||mlAttr(s,'忌惮')<0)return [];
    if(courtInExile(s))return ['cold'];
    if(mlFavor(s)< -10)return [];
    const ids=[],elapsed=duration(s);
    if(typeof Romance!=='undefined')ids.push(...Object.keys(Romance.endings(s)));
    if(crowned(s))ids.push('phoenix');
    if(elapsed>=24&&consorts(s).some(id=>s.npcs[id].allied&&affinity(id,s)>=50&&s.npcs[id].trust>=18&&
      s.npcs[id].keptDate&&s.npcs[id].storyFinished))ids.push('friends');
    if(elapsed>=48&&auditAuthority(s)&&(s.officeChecks||0)>=6&&(s.provedForgery||s.heardTruth))ids.push('steward');
    if(elapsed>=36&&(s.worksFinished||0)>=4&&Object.values(s.protagonist.skills).filter(v=>v>=60).length>=2)ids.push('artist');
    if(s.protagonist.age>=50)ids.push('age');
    if(elapsed>=48&&mlFavor(s)>=60&&mlIntimacy(s)>=70&&activeEmperor(s))ids.push('together');
    const kids=children(s);
    if(kids.length&&(heirAidSpent(s.rankProg)||kids.some(h=>grownClose(s,h))))ids.push('mother');
    if(elapsed>=72&&!crowned(s)&&!s.palaceOffice&&!courtDetained(s)&&s.feastOffice?.holder!==FEAST_ME)ids.push('quiet');
    return ids;
  }
  function eligible(s,id){
    if(!s||s.butterflyEnd)return false;
    if(id==='regicide')return s.heqinFinale?.id==='regicide';
    return available(s).includes(id);
  }
  // 继续游玩不消耗结局。条件消失后再次成立，将重新提示。
  function sync(s){
    if(!s)return;
    if(!Array.isArray(s.endingSeen))s.endingSeen=Array.isArray(s.lifeScroll?.seenEndings)?s.lifeScroll.seenEndings.slice():[];
    const ready=available(s);
    s.endingSeen=[...new Set(s.endingSeen.filter(id=>ready.includes(id)))];
  }
  function unread(s){return available(s).some(id=>!s.endingSeen?.includes(id))}
  function read(s){if(s)s.endingSeen=available(s)}
  function rank(s){
    const parts=protagonistRankParts(s),label=String(courtLabel(parts.rank,'',s)||'位份未载');
    return parts.epithet&&!label.includes(parts.epithet)?parts.epithet+' · '+label:label;
  }
  function cardFacts(s,id){
    const p=s.protagonist,name=p.name||'无名氏',title=rank(s),time=tenure(s);
    const kids=children(s),kid=kids.find(h=>grownClose(s,h))||kids.find(closeChild)||kids[0];
    const skill=Object.entries(p.skills||{}).filter(([,v])=>Number(v)>=50).sort((a,b)=>b[1]-a[1])[0];
    const achievements=[];
    const companion=typeof Romance!=='undefined'&&Romance.endings({...s,butterflyEnd:null})[id];
    if(crowned(s))achievements.push('册立中宫');
    if(id==='together'||id==='tong')achievements.push('与帝同心');
    if(kids.length)achievements.push('膝下子女 '+kids.length+' 人');
    if(heirAidSpent(s.rankProg))achievements.push('曾以子嗣晋位');
    if(kid&&grownClose(s,kid))achievements.push(kid.name+' · '+strength(s,kid)+'有成');
    if(auditAuthority(s))achievements.push('执掌份例核查');
    if(s.feastOffice?.holder===FEAST_ME)achievements.push('掌宴');
    if(skill)achievements.push(skill[0]+'有成');
    const merit=Number(s.rankProg?.merit);
    if(merit>0)achievements.push('功绩 '+merit);
    if(!achievements.length)achievements.push('入宫'+time);
    const life=['你入宫'+time+'，如今位居'+title+'。'];
    if(companion)life.push('你与'+Romance.label(s,companion)+'的往来，始于'+Romance.places[Romance.person(s,companion).first.place]+'。');
    if(kid){
      const raised=kid.mother===name?'亲生':'亲自抚养';
      const gift=strength(s,kid);
      life.push('你'+raised+'的孩子'+kid.name+(closeChild(kid)?'与你十分亲近':'，亦记在宫中玉牒上')+
        (gift?'，'+({学识:'读书渐露才华',礼仪:'应对已见仪度',体魄:'体魄日渐强健'})[gift]:'')+'。');
    }
    if(skill)life.push('在宫中潜心研习'+skill[0]+'，渐有所成。');
    else if(s.feastOffice?.last?.host===FEAST_ME)life.push('你曾亲掌'+(s.feastOffice.last.name||'宫宴')+'。');
    else if(id==='together'&&s.bedchamber?.log?.some(x=>x.kind==='me'))life.push('起居簿上，留过天子召你相伴的日子。');
    else if(!kid&&s.mainLine&&!s.mainLine.switched&&Object.hasOwn(MAIN_LINES,s.mainLine.id))life.push('初入朱门，曾许下「'+MAIN_LINES[s.mainLine.id].name+'」之愿。');
    if(id==='friends'){
      const friend=consorts(s).find(k=>s.npcs[k].allied&&s.npcs[k].storyFinished&&affinity(k,s)>=50&&s.npcs[k].trust>=18&&s.npcs[k].keptDate);
      if(friend)life.push('你和'+actorName(friend,s)+'相知相守。');
    }
    const last={
      phoenix:'一朝受册，正位中宫，六宫自此奉你为主。',
      together:'数度春秋，终得帝心相知，以此相守。',
      mother:heirAidSpent(s.rankProg)?'你曾因子嗣得晋位份，母子之缘，自此写入册命。':'宫里再说起你来，常连着孩子的名字一同提起。',
      quiet:'如今无印在手，你把余日留给了自己。',cold:'后来牌子被撤，迁居冷宫，门前渐无人问。',
      poison:'一碗毒汤，断了余生。',passed:'芳年遽逝，宫中旧事至此停笔。',
      regicide:'一朝丧钟起，你的和亲旧梦也由此醒来。'
    };
    life.push(last[id]||'此生至此，以「'+routes[id].label+'」收笔。');
    return {name,rank:title,tenure:time,years:Math.floor(duration(s)/24),date:s.time?fmtTime(s.time):'',
      title:routes[id].label,achievements,biography:life.join('')};
  }
  function sealCard(s){
    const end=s?.butterflyEnd;
    if(!end||!Object.hasOwn(routes,end.id))return null;
    return end.card??=cardFacts(s,end.id);
  }
  return {children,crowned,routes,voluntary,available,eligible,sync,unread,read,rank,tenure,sealCard};
})();
