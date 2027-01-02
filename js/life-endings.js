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
    // 兼容已封存的旧结局卡。
    tong:{label:'白首同心',text:'临去，他握住你的手，像很多年前在帘后那样。你想还有一句话没告诉他，才开口，先松开的却是你自己的手。'},
    an:{label:'长乐岁安',text:'院里有人把早饭搁在窗下。你听着瓷盏碰在木案上的轻响，心想今日不必赶着去见谁，便又闭了会儿眼。'},
    fan:{label:'翻手为云',text:'各宫递来的文书齐整地搁在案上。你最后一次拿起那方印，没有落下。窗外天色尚早，你忽然想出去走走。'},
    regicide:{label:'弑君',text:'丧钟在宫墙之间回荡。你以为还会响第三声，等了很久，却只听见有人在窗外扫落花。'}
  };
  const voluntary=['phoenix','together','mother','quiet','cold','kindred','vow','farewell'];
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
    if(elapsed>=48&&mlFavor(s)>=60&&mlIntimacy(s)>=70&&activeEmperor(s))ids.push('together');
    const kids=children(s);
    if(kids.length&&(heirAidSpent(s.rankProg)||kids.some(h=>grownClose(s,h))))ids.push('mother');
    if(elapsed>=72&&!crowned(s)&&!s.palaceOffice&&!courtDetained(s)&&s.feastOffice?.holder!==FEAST_ME)ids.push('quiet');
    return ids;
  }
  // 绘卷里给玩家看的达成条件：与 available 同一套判据，写清现差什么。
  // 特殊结局（早逝、弑君、旧卡兼容）不提前列出；失势冷宫只在已经身处其中时出现。
  function conditions(s){
    if(!s?.protagonist)return [];
    const ready=available(s),elapsed=duration(s),line=(t,ok)=>({t,ok:!!ok});
    const years=n=>line('入宫满'+n+'年（现'+tenure(s)+'）',elapsed>=n*24);
    if(courtInExile(s))return [{id:'cold',done:true,lines:[line('已被迁入冷宫',true)]}];
    const kids=children(s),aid=heirAidSpent(s.rankProg);
    const kid=kids.slice().sort((a,b)=>
      (Number(b.依赖)||0)+(Number(b.growth?.parentVisits)||0)*10-((Number(a.依赖)||0)+(Number(a.growth?.parentVisits)||0)*10))[0];
    const kidBest=kid?Math.max(...['学识','礼仪','体魄'].map(k=>Number(kid[k])||0)):0;
    const romance=id=>{
      const empty={kindred:[line('与宫外一人成为知己'),line('与同一人来往满3旬'),line('成为知己后又来往过')],
        vow:[line('与宫外一人约定相恋'),line('与同一人来往满3旬'),line('相恋后又赴约来往'),line('没有因此受罚',true)],
        farewell:[line('曾与宫外一人约定相恋'),line('后来与他暂别或作别')]}[id];
      if(typeof Romance==='undefined'||!Romance.adult(s))return empty;
      let best=null;
      for(const pid of Romance.directory(s)){
        const p=Romance.person(s,pid),rows=(p.memories||[]).filter(m=>m.place!=='invite');
        if(!rows.length)continue;
        const lived=new Set(rows.map(m=>m.turn)).size,loved=rows.findLast(m=>m.step==='secret');
        const lines={
          kindred:[line('与宫外一人成为知己',p.stage==='confidant'),line('与同一人来往满3旬（现'+lived+'旬）',lived>=3),
            line('成为知己后又来往过',rows.some(m=>m.step==='confidant'&&m.turn<rows.at(-1).turn))],
          vow:[line('与宫外一人约定相恋',p.stage==='secret'&&loved),line('与同一人来往满3旬（现'+lived+'旬）',lived>=3),
            line('相恋后又赴约来往',loved&&rows.some(m=>m.turn>loved.turn&&m.appointment)),
            line('没有因此受罚',!s.romance?.traces?.some(t=>t.person===pid&&t.status==='sanction'))],
          farewell:[line('曾与宫外一人约定相恋',loved),
            line('后来与他暂别或作别',loved&&['apart','ended'].includes(p.stage)&&rows.some(m=>['part','end'].includes(m.step)&&m.turn>loved.turn))]
        }[id];
        if(id!=='farewell'&&(p.boundary||Romance.contactReason(s,pid)))lines.push(line('眼下与他断了来往，先恢复往来'));
        if(Romance.unread(s,pid))lines.push(line('先读完他的回信'));
        const score=lines.filter(l=>l.ok).length;
        if(!best||score>best.score)best={lines,score};
      }
      return best?best.lines:empty;
    };
    const list=[
      {id:'phoenix',lines:[line('位份到皇后，执掌中宫（现'+(rankTitleOf(s.protagonist.rank)||'未定')+'）',crowned(s))]},
      {id:'together',lines:[years(2),line('帝的宠爱到60（现'+mlFavor(s)+'）',mlFavor(s)>=60),
        line('与帝的知心到70（现'+mlIntimacy(s)+'）',mlIntimacy(s)>=70),
        ...(activeEmperor(s)?[]:[line('帝已不在世，此路已断')])]},
      {id:'mother',lines:[line('有在世的孩子'+(kids.length?'（现'+kids.length+'人）':'（还没有）'),kids.length),
        line('曾因孩子晋位，或把一个孩子养到3岁、亲密度60、常陪伴、学识／礼仪／体魄一项到60',
          aid||kids.some(h=>grownClose(s,h))),
        ...(kid&&!aid&&!kids.some(h=>grownClose(s,h))?
          [line('现：'+kid.name+' '+heirAgeOf(kid,s.turn,s)+'岁、亲密度'+(Number(kid.依赖)||0)+'、陪伴'+(Number(kid.growth?.parentVisits)||0)+'次、三项最高'+kidBest)]:[])]},
      {id:'quiet',lines:[years(3),line('未做皇后',!crowned(s)),
        line(s.palaceOffice?'现掌着宫务差事，放下后才行':courtDetained(s)?'现被禁足，解除后才行':
          s.feastOffice?.holder===FEAST_ME?'现掌着宫宴，放下后才行':'手里没有宫务差事，未被禁足',
          !s.palaceOffice&&!courtDetained(s)&&s.feastOffice?.holder!==FEAST_ME)]},
      {id:'kindred',lines:romance('kindred')},
      {id:'vow',lines:romance('vow')},
      {id:'farewell',lines:romance('farewell')}
    ];
    if(mlFavor(s)<-10)for(const e of list)e.lines.push(line('帝对你已十分不满，先把局面稳住'));
    return list.map(e=>({...e,done:ready.includes(e.id)}))
      .sort((a,b)=>(b.done-a.done));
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
  return {children,crowned,routes,voluntary,available,conditions,eligible,sync,unread,read,rank,tenure,sealCard};
})();
