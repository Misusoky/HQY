// 经过随本局回退。浏览器只记已发的奖励，不把旧进度并到另一个存档。
const Achievements=(()=>{
  const key='hqy.scroll.awards.v1';
  const rows=[
    ['return','凤还巢','你在降位后重新晋升。'],
    ['friend','敌手成知己','你与昔日结怨之人结为知己。'],
    ['case','借刀成局','你集齐三证，当众查实了冒领之事。'],
    ['seal','六宫执印','你同时掌管份例核查与宫宴。','锦霞牡丹裙'],
    ['night','今夜留人','你三次递话，留住了原要去别宫的他。'],
    ['heart','一心人','你的宠爱与知心都已圆满。'],
    ['family','满庭芳','你与三个孩子的亲密度都已圆满。'],
    ['queen','红墙独立','你自低位一路走到中宫。','碧水玉兰裙'],
    ['gifts','霓裳满柜','你已收得五种晋位首饰。']
  ];
  // 新篇只收游戏刚结算的回执。待发记录与当前对象同寿，不序列化，也不重放导入档的历史。
  const stories=[
    ['demotion','fall','绣鞋踏空','你从嫔位或以上跌回了低位。',r=>r],
    ['promotion','stairs','连跨两阶','你一道册命连晋了至少两阶。',r=>r.steps>=2],
    ['promotion','borrow','小小靠山','你凭子嗣之助得了晋封。',r=>r.aid],
    ['promotion','aloneUp','没借东风','你在宠爱不足二十时仍得晋封。',r=>r.favor<20],
    ['promotion','threshold','改口叫娘娘','你从低位晋到了嫔位或以上。',r=>r.high],
    ['promotion','comeback','重登高枝','你受过降位，后来又晋至妃位或以上。',r=>r.back],
    ['night','emptyPurse','一毛不拔','你没花银子打点，递了牌子也得了召幸。',r=>r.kind==='me'&&r.intent==='strive'&&!r.paid],
    ['night','lostBet','十两买月光','你打点了敬事房，他却去了别宫。',r=>r.paid&&r.kind==='npc'],
    ['night','three','灯芯换了三回','你连续三旬都得了召幸。',(r,s)=>{
      const log=s.bedchamber.log.slice(-3);
      return log.length===3&&log.every((x,i)=>x.kind==='me'&&x.turn===r.turn-2+i);
    }],
    ['night','fullMoon','再添一分也是满','你宠爱已满，又得了一夜相伴。',(r,s)=>r.kind==='me'&&r.favor===0&&mlFavor(s)>=heqinFavorCap(s)],
    ['visit','host','主人去哪了','你亲自递了帖子，自己却没赴约。',r=>r.from==='player'&&r.status==='missed'],
    ['visit','feast','四碟春光','你在住处设小聚，摆出了四样吃食。',r=>r.status==='attended'&&r.kind==='home'&&r.from==='player'&&r.served?.length===4],
    ['visit','reciprocal','礼尚往来','你与同一人互递过帖子，两次都赴了约。',(r,s)=>r.status==='attended'&&s.socialVisits.some(x=>x.who===r.who&&x.from!==r.from&&x.status==='attended')],
    ['visit','busy','宫里最忙的人','你在同一旬赴了两个人的约。',(r,s)=>r.status==='attended'&&s.socialVisits.some(x=>x.turn===r.turn&&x.who!==r.who&&x.status==='attended')],
    ['birth','pair','好字成双','你亲生的孩子里，皇子皇女都有了。',(_,s)=>['皇子','皇女'].every(g=>LifeEndings.children(s).some(h=>h.mother===s.protagonist.name&&h.gender===g))],
    ['family','wish','小小的圣旨','你在孩子开口相求的当旬如了孩子的愿。',r=>r.request],
    ['family','late','迟来的约定','你补上了先前错过的亲子时光。',r=>r.late],
    ['family','growing','从襁褓到花间','你曾抱哄同一个孩子，后来又陪孩子同游御花园。',r=>r.garden],
    ['lesson','scholar','文武双全','你教养的孩子学识和体魄都到了六十。',h=>h.both],
    ['lesson','perfect','小先生','你把孩子的一门功课教到了满分。',h=>h.master],
    ['audit','reply','账上问到底','你先发问再听回话，办结了一桩核查。',r=>r.due!=null],
    ['audit','correct','朱笔一勾','你当场纠正了内务府的账目。',r=>r.due==null],
    ['case','peace','袖中藏锋','你让对方撤了告，又留下了把柄。',r=>r==='peace'],
    ['attack','proof','纸上有刀','你带着证据布局得手。',r=>r.status==='success'&&r.evidenceCount>0],
    ['attack','caught','墨还没干','你的伪件被当场识破。',r=>r.status==='exposed'],
    ['attack','sever','拆桥高手','你成功离间了对方的盟友。',r=>r.status==='success'&&r.purpose==='bond'&&r.loss>0],
    ['defend','help','堂上有人','你得人相助，成功反制了一场发难。',r=>r.status==='success'&&r.aid.length>0],
    ['defend','solo','单刀赴会','你没有请人援手，独自凭证据反制成功。',r=>r.status==='success'&&!r.aid.length&&r.evidence.length>0],
    ['defend','withdraw','状纸收回去','你等到了对方撤回指控。',r=>r.status==='withdrawn'],
    ['spy','truth','隔墙有耳','你顺着眼线带来的消息查到了把柄。',r=>r==='leverage'],
    ['spy','dust','查了个寂寞','你的眼线消息追查到最后仍无实证。',r=>r==='unproven'],
    ['exposure','leak','隔墙也有眼','你安插的眼线败露了。',()=>true],
    ['reward','fifty','手比库门宽','你一次赏了宫人五十两。',r=>r.cost===50],
    ['reward','last','主子比我穷','你把手头最后的银子赏给了宫人。',r=>r.left===0],
    ['reward','loyal','银子暖人心','你的一笔赏银让宫人的好感达到八十或以上。',r=>r.bond>=80],
    ['gift','taste','一口就对了','你送出的吃食正合收礼人的口味。',r=>r>0],
    ['practice','self','师父没空','你求师未成，靠独练仍有进益。',r=>r.self],
    ['practice','master','百尺竿头','你把一门才艺从不足一百练到了一百或以上。',r=>r.master],
    ['test','luck','差一点就露馅','你在当众考较中以低于门槛的修为过了关。',r=>r.win&&r.val<r.dc],
    ['test','slip','熟手也打滑','你的修为超过门槛，却在当众考较时失了手。',r=>!r.win&&r.val>r.dc],
    ['market','rich','千金压袖','你在市集买过东西，手里还留着千两银子。',r=>r.silver>=1000],
    ['shop','zero','一分不剩','你在商城一笔花光了剩余积分。',r=>r===0],
    ['tailor','suit','上下齐整','你收到了司衣坊的新衣，衣橱里已有初装之外的上装和下装。',r=>r.parts.has('top')&&r.parts.has('skirt')],
    ['tailor','gala','盛装赴会','你从司衣坊收到了礼服风格的衣裳。',r=>r.gala],
    ['rival','rival','谁说她是我的死对头','你把一份礼物送到了与你结怨的人手里。',()=>true],
    ['ending','endPhoenix','凤印归匣','你以中宫之身选择落幕。',id=>id==='phoenix'],
    ['ending','endQuiet','关门过自己的日子','你选择以深宫自守落幕。',id=>id==='quiet'],
    ['ending','endTogether','与君同卷','你选择与他白首同心，合上了这一卷。',id=>id==='together'],
    ['ending','endMother','儿女自有春风','你选择以母凭子贵落幕。',id=>id==='mother'],
    ['ending','endCold','冷月照归途','你在冷宫里选择了落幕。',id=>id==='cold']
  ];
  const events=new Map(),pending=new WeakMap(),extra=new Map();
  for(const [kind,id,name,line,test] of stories){
    rows.push([id,name,line]);
    extra.set(id,kind);
    if(!events.has(kind))events.set(kind,[]);
    events.get(kind).push({id,test});
  }
  function record(s,kind,result){
    if(!s?.protagonist||s.tutorialOpening||s.butterflyEnd||s.heqinFinale)return;
    const set=pending.get(s)||new Set();
    for(const {id,test} of events.get(kind)||[])if(test(result,s))set.add(id);
    if(set.size)pending.set(s,set);
  }
  // 解锁与领取分别写在同一本浏览器图鉴。旧版数字代表已经发放的积分。
  function reward(id,dress,s){
    if(dress)return dress;
    if(extra.get(id)==='ending')return 0;
    return {points:extra.has(id)?2:paceDelta(QUEST_POINTS,s),claimed:false};
  }
  function pendingPoints(value){
    return value&&typeof value==='object'&&value.claimed===false&&
      Number.isInteger(value.points)&&value.points>0?value.points:0;
  }
  function claim(id){
    const s=state;
    if(!s?.protagonist||s.butterflyEnd||s.heqinFinale||s.tutorialOpening||
       typeof phase==='undefined'||phase!=='FOCUS_SELECT'||!rows.some(row=>row[0]===id))return false;
    let book,before,amount;
    try{
      book=read();amount=pendingPoints(book[id]);if(!amount)return false;
      before=JSON.stringify(book);book[id]=amount;
      localStorage.setItem(key,JSON.stringify(book));
    }catch{return false}
    const points=s.protagonist.points;
    s.protagonist.points=(Number(points)||0)+amount;
    if(!saveActionProgress()){
      // 当前档已成功、自动档副本失败时仍视作领取成功，避免重复增加。
      let persisted=false;
      try{persisted=JSON.stringify(JSON.parse(localStorage.getItem(SV.cur)||'null')?.state)===JSON.stringify(s)}catch{}
      if(!persisted){
        s.protagonist.points=points;
        try{localStorage.setItem(key,before)}catch{}
        return false;
      }
    }
    if(typeof UI!=='undefined')UI.updateStatusbar();
    return true;
  }
  let notices=[],noticeTimer=null;
  function clearNotice(){
    if(noticeTimer!==null)clearTimeout(noticeTimer);noticeTimer=null;notices=[];
    if(typeof document!=='undefined')document.getElementById('achievementNotice')?.classList?.remove('on');
  }
  function nextNotice(){
    const el=typeof document!=='undefined'&&document.getElementById('achievementNotice');
    if(!el?.classList||!notices.length){noticeTimer=null;return}
    if(!state?.protagonist||state.butterflyEnd||state.heqinFinale){clearNotice();return}
    if(typeof phase==='undefined'||phase!=='FOCUS_SELECT'||document.querySelector?.('dialog[open]')?.open){
      noticeTimer=setTimeout(nextNotice,400);return;
    }
    const title=document.getElementById('achievementNoticeTitle');
    if(!title){clearNotice();return}
    title.textContent='达成成就：'+notices.shift();
    el.classList.add('on');
    noticeTimer=setTimeout(()=>{
      el.classList.remove('on');
      noticeTimer=setTimeout(nextNotice,250);
    },7000);
  }
  function notify(fresh){
    if(typeof document==='undefined'||!document.getElementById('achievementNotice')?.classList)return;
    notices.push(...fresh.map(row=>row[1]));
    if(noticeTimer===null)nextNotice();
  }
  function view(){
    if(typeof LifeEndingUI!=='undefined'&&LifeEndingUI.open(true))clearNotice();
  }
  function read(){return JSON.parse(localStorage.getItem(key)||'{}')}
  function earned(){
    try{const book=read();return rows.filter(([id])=>Object.hasOwn(book,id))}
    catch{return []}
  }
  function check(s){
    const p=s.scrollProgress??={};
    const old=new Set(p.feuds||[]);
    let reconciled=false;
    for(const id of Object.keys(s.relationships||{})){
      if(!s.npcs?.[id]||!isConsortNpc(id,s.npcs[id]))continue;
      const tier=relTier(id).key;
      if(tier==='feud')old.add(id);
      if(tier==='ally'&&old.has(id))reconciled=true;
    }
    p.feuds=[...old];
    const gifts=new Set((s.inventory||[]).filter(it=>it.count>0&&it.rankGift!=='从九品')
      .map(rankGiftOf).filter(Boolean).map(g=>g.grade));
    return {
      return:p.restored,friend:reconciled,case:p.exposed,
      seal:auditAuthority(s)&&feastHolder()===FEAST_ME,
      night:p.nights>=3,heart:mlFavor(s)>=100&&mlIntimacy(s)>=100,
      family:LifeEndings.children(s).filter(h=>Number(h.依赖)>=100).length>=3,
      queen:p.lowStart&&LifeEndings.crowned(s),gifts:gifts.size>=5
    };
  }
  // 和当前档同步写入。当前档写失败时撤回新解锁记录。
  function save(write){
    const s=state;
    if(!s?.protagonist||s.tutorialOpening||s.heqinFinale||s.butterflyEnd&&!pending.has(s))return write();
    let before,book,fresh=[];
    try{
      book=read();
      const met=s.butterflyEnd?{}:check(s);
      for(const id of pending.get(s)||[]){
        const eligible=s.butterflyEnd
          ?events.get('ending').some(e=>e.id===id&&e.test(s.butterflyEnd.id))
          :extra.get(id)!=='ending';
        if(eligible)met[id]=true;
      }
      fresh=rows.filter(([id])=>met[id]&&!Object.hasOwn(book,id));
      if(fresh.length){
        before=JSON.stringify(book);
        for(const [id,,,dress] of fresh)book[id]=reward(id,dress,s);
        localStorage.setItem(key,JSON.stringify(book));
      }
    }catch{
      return write();
    }
    try{write()}catch(error){
      if(fresh.length){
        localStorage.setItem(key,before);
      }
      throw error;
    }
    pending.delete(s);
    if(fresh.length&&!s.butterflyEnd)notify(fresh);
  }
  function list(){
    const book=read();
    return rows.filter(([id])=>Object.hasOwn(book,id)).map(([id,name,line,dress])=>
      ({id,name,line,pending:pendingPoints(book[id]),reward:dress?'下装 · '+dress:
        book[id]===0?'落幕留念':pendingPoints(book[id])?'积分 +'+pendingPoints(book[id]):'积分 +'+Number(book[id])+' · 已领取'}));
  }
  return {record,save,earned,list,claim,view,clearNotice};
})();
