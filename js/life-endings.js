/* 落幕只读这份存档已经发生的事情。志向、人物台词、推荐选项都不是达成凭据。
   终章与卡片在同一时刻定稿，后来读档、重绘、保存图片不再抽取或改写经历。 */
const LifeEndings=(()=>{
  const routes={
    phoenix:{label:'凤仪天下',hint:'正式册立，入主中宫',text:'六宫朝见的脚步渐远。你回身望了一眼那张曾经遥不可及的座椅，伸手扶正了自己的凤冠。'},
    together:{label:'白首同心',hint:'入宫满两年，宠爱达 60，知心达「亲近」，与帝有共历且无未解的分歧',text:'帘外有人候着传话，他却把手里的事放了一放。两个人坐在窗下，连岁月过去也没有听见。'},
    mother:{label:'母凭子贵',hint:'有在世子女且曾凭子嗣晋位，或与同一在世子女来往至少三次，孩子满三岁、亲密度达 60 且学识、礼仪、体魄中至少一项达 60',text:'旧日殿前，人们先问你的位号。如今提起孩子的名字，便有人抬头望向你。'},
    quiet:{label:'深宫自守',hint:'安居满三年，未居中宫，未掌核查、宴差，眼下未遭禁足',text:'你替自己留住了一方清静。日影移过窗棂，宫墙外又是一春，门内仍有一盏为自己留的灯。'},
    cold:{label:'失势冷宫',hint:'已被迁入冷宫',text:'旧牌已折，殿前无人唱名。你亲手掩上了那扇门，把外头的脚步声关在了风里。'},
    passed:{label:'红颜早逝',text:'帘前的光从白移到昏黄，再没有人起来挑灯。后来翻过这一页的人，只知道有人曾在这里住过。'},
    poison:{label:'红颜早逝',text:'门只开了一条缝。一碗汤递了进来，没有食单，也没人试味。你尝到一丝苦，想敲碗唤人，手却已抬不起来。翌日，起居簿只添了一个「薨」字。那碗毒汤是谁送的，始终无人提起。'},
    // 已封的旧档和和亲秘终沿用原来的标记，旧志向不再作为新档的终章入口。
    tong:{label:'白首同心',text:'临去，他握住你的手，像很多年前在帘后那样。你想还有一句话没告诉他，才开口，先松开的却是你自己的手。'},
    an:{label:'长乐岁安',text:'院里有人把早饭搁在窗下。你听着瓷盏碰在木案上的轻响，心想今日不必赶着去见谁，便又闭了会儿眼。'},
    fan:{label:'翻手为云',text:'各宫递来的文书齐整地搁在案上。你最后一次拿起那方印，没有落下。窗外天色尚早，你忽然想出去走走。'},
    regicide:{label:'弑君',text:'丧钟在宫墙之间回荡。你以为还会响第三声，等了很久，却只听见有人在窗外扫落花。'}
  };
  const voluntary=['phoenix','together','mother','quiet','cold'];
  const duration=s=>Math.max(0,s.time?paceElapsedSince(s,0):Number(s.turn)||0);
  function tenure(s){
    const turns=duration(s),years=Math.floor(turns/24),months=Math.floor(turns%24/2);
    return (years?years+'年':'')+(months?months+'个月':'')+(turns%2?'1旬':'')||'未满一旬';
  }
  function crowned(s){
    return rankTitleOf(s.protagonist.rank)==='皇后'&&(!s.courtTable||s.topGrant?.office==='中宫');
  }
  const closeChild=h=>Number(h.growth?.parentVisits)>=3&&Number(h.依赖)>=60;
  const strength=(s,h)=>heirAgeOf(h,s.turn,s)>=3&&['学识','礼仪','体魄'].find(k=>Number(h[k])>=60);
  const grownClose=(s,h)=>closeChild(h)&&strength(s,h);
  function available(s){
    if(!s?.protagonist||s.tutorialOpening||s.butterflyEnd||s.heqinFinale||s.protagonist.dead===true||
      s.protagonist.alive===false||mlAttr(s,'忌惮')<0)return [];
    if(courtInExile(s))return ['cold'];
    if(mlFavor(s)< -10)return [];
    const ids=[],elapsed=duration(s);
    if(crowned(s))ids.push('phoenix');
    if(elapsed>=48&&mlFavor(s)>=60&&mlIntimacy(s)>=70&&DestinyScenes.imperialShared(s)&&
      !(s.emperor?.memories||[]).some(m=>m.open&&['分歧','误会'].includes(m.type)))ids.push('together');
    const kids=DestinyScenes.children(s);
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
    const b=s?.lifeScroll;
    if(!b||!b.seenEndings?.length)return;
    const ids=available(s);
    b.seenEndings=b.seenEndings.filter(id=>ids.includes(id));
  }
  function unread(s){return available(s).some(id=>!s.lifeScroll?.seenEndings?.includes(id))}
  function read(s){if(s?.lifeScroll)s.lifeScroll.seenEndings=available(s)}
  function rank(s){
    const parts=protagonistRankParts(s),label=String(courtLabel(parts.rank,'',s)||'位份未载');
    return parts.epithet&&!label.includes(parts.epithet)?parts.epithet+' · '+label:label;
  }
  function cardFacts(s,id){
    const p=s.protagonist,name=p.name||'无名氏',title=rank(s),time=tenure(s);
    const kids=DestinyScenes.children(s),kid=kids.find(h=>grownClose(s,h))||kids.find(closeChild)||kids[0];
    const personal=DestinyScenes.stories(s).filter(x=>x.scenes?.length);
    const done=personal.filter(r=>r.status==='done');
    // 跨旬搁下的旧卷可能比新卷更晚落笔。引用当日称谓与已经选定的结果，绝不摘取自由对白。
    const wanted={mother:['first','child','missed','parting'],phoenix:['feast','office','joint','rank'],together:['heart','quarrel','vow'],
      cold:['aftermath','split','gate'],quiet:['quarters','art','shelter']}[id];
    const moments=personal.map(r=>({r,c:r.scenes.at(-1)})).filter(({c})=>c?.result)
      .sort((a,b)=>b.c.settled-a.c.settled||b.c.order-a.c.order);
    const event=moments.find(({r})=>wanted?.includes(r.kind)&&(id!=='mother'||r.who===kid?.name))||moments[0];
    const legacy=new Set();
    for(const book of [s.mainLine?.destinyBook,s.mainLine?.fanScroll]){
      for(const [n,c] of Object.entries(book?.chapters||{}))if(c?.done)legacy.add(n);
    }
    const skill=Object.entries(p.skills||{}).filter(([,v])=>Number(v)>=50).sort((a,b)=>b[1]-a[1])[0];
    const achievements=[];
    if(crowned(s))achievements.push('册立中宫');
    if(id==='together'||id==='tong')achievements.push('与帝同心');
    if(kids.length)achievements.push('膝下子女 '+kids.length+' 人');
    if(heirAidSpent(s.rankProg))achievements.push('曾以子嗣晋位');
    if(kid&&grownClose(s,kid))achievements.push(kid.name+' · '+strength(s,kid)+'有成');
    if(auditAuthority(s))achievements.push('执掌份例核查');
    if(s.feastOffice?.holder===FEAST_ME)achievements.push('掌宴');
    if(skill)achievements.push(skill[0]+'有成');
    if(done.length)achievements.push('写就绘卷 '+done.length+' 篇');
    if(legacy.size)achievements.push('旧章 '+legacy.size+' 折');
    if(s.mainLine?.finished||s.mainLine?.legacyFinished)achievements.push('旧愿圆满');
    const merit=Number(s.rankProg?.merit);
    if(merit>0)achievements.push('功绩 '+merit);
    if(!achievements.length)achievements.push(event?'绘卷留痕 · '+(event.c.speaker||event.r.who):'入宫'+time);
    const life=[name+'入宫'+time+'，时为'+title+'。'];
    if(kid&&(id==='mother'||!event)){
      const raised=kid.mother===name?'亲生':'亲自抚养';
      const gift=strength(s,kid);
      life.push(raised+'的孩子'+kid.name+(closeChild(kid)?'与她十分亲近':'，亦记在宫中玉牒上')+
        (gift?'，'+({学识:'读书渐露才华',礼仪:'应对已见仪度',体魄:'体魄日渐强健'})[gift]:'')+'。');
    }
    if(event){
      const {r,c}=event,actor=c.speaker||r.who;
      const book=DestinyScenes.definition(r)?.title;
      life.push((c.date||'旧日')+'，她与'+actor+'相见。'+(book?'《'+book+'》':'卷中')+'记着「'+c.result+'」');
    }else if(skill)life.push('在宫中潜心研习'+skill[0]+'，渐有所成。');
    else if(s.feastOffice?.last?.host===FEAST_ME)life.push('她曾亲掌'+(s.feastOffice.last.name||'宫宴')+'。');
    else if(id==='together'&&s.bedchamber?.log?.some(x=>x.kind==='me'))life.push('起居簿上，留过天子召她相伴的日子。');
    else if(!kid&&s.mainLine&&!s.mainLine.switched&&Object.hasOwn(MAIN_LINES,s.mainLine.id))life.push('初入朱门，曾许下「'+MAIN_LINES[s.mainLine.id].name+'」之愿。');
    const last={
      phoenix:'一朝受册，正位中宫，六宫自此奉她为主。',
      together:'数度春秋，终得帝心相知，以此相守。',
      mother:heirAidSpent(s.rankProg)?'她曾因子嗣得晋位份，母子之缘，自此写入册命。':'宫里再说起她来，常连着孩子的名字一同提起。',
      quiet:'如今无印在手，她把余日留给了自己。',cold:'后来牌子被撤，迁居冷宫，门前渐无人问。',
      poison:'一碗毒汤，断了余生。',passed:'芳年遽逝，宫中旧事至此停笔。',
      regicide:'一朝丧钟起，她的和亲旧梦也由此醒来。'
    };
    life.push(last[id]||'旧卷至此，以「'+routes[id].label+'」收笔。');
    return {name,rank:title,tenure:time,years:Math.floor(duration(s)/24),date:s.time?fmtTime(s.time):'',
      title:routes[id].label,achievements,biography:life.join('')};
  }
  function sealCard(s){
    const end=s?.butterflyEnd;
    if(!end||!Object.hasOwn(routes,end.id))return null;
    return end.card??=cardFacts(s,end.id);
  }
  return {routes,voluntary,available,eligible,sync,unread,read,rank,tenure,sealCard};
})();
