/* 宗室、宿卫。名册与真实往来分存，不注册为六宫来客，也不让通用补丁写这本私账。 */
const Romance=(()=>{
  const cast={
    'fr-yun':{role:'prince',portrait:72,rank:'宁郡王',age:26,names:['允澄','允和','允衡'],home:'京中宁王府',
      duty:'奉命校理宗室藏书，入苑只为交还借阅的旧卷',
      traits:'沉静，记性极好。说话留白，遇到失信的事会直问到底。',
      origin:'幼年寄居江南外祖家，回京后仍在搜寻散落的乡志',
      stance:'不肯替宗亲传朝堂的话，珍惜能坦然指出他错处的人',
      goal:'赶在春汛前替沿江三县补齐水道图',ties:'与宗正寺的老校书来往多年，须避储位之争',
      keepsake:'竹节书签'},
    'fr-jing':{role:'prince',portrait:71,rank:'靖亲王',age:31,names:['景行','景晖','景川'],home:'京中靖王府',
      duty:'奉旨开仓济民，逢召进宫，在寺观和茶楼走访灾户',
      traits:'健谈而有戒心，不爱奉承。越是要紧的话，越会先问来由。',
      origin:'随母亲在北地长大，亲历过断粮的冬天',
      stance:'顾全府中人的安危，不愿与有家室的人许终身',
      goal:'替城外收容的孤老添置过冬的衣物',ties:'与京郊义仓的管事有旧，不愿欠内廷人情',
      keepsake:'青石棋子'},
    'fr-su':{role:'prince',portrait:73,rank:'肃亲王',age:30,names:['怀峥','怀川','怀远'],home:'京中肃王府',
      duty:'奉旨整饬京营马政，进宫交验马册，出宫访察受伤军士',
      traits:'寡言，处事一板一眼。肯把难处明说，反感有人替他拿主意。',
      origin:'少年随军在西关度过三冬，如今走远路左膝仍会作疼',
      stance:'绝不以军情作谈资，若会连累部属，宁可亲口辞别',
      goal:'查清一批军马接连染病的缘故',ties:'两名昔日亲兵在城南养伤，与经办马料的宗亲不睦',
      keepsake:'素银鞍扣'},
    'fr-ke':{role:'prince',portrait:74,rank:'恪郡王',age:29,names:['承砚','承晏','承礼'],home:'京中恪王府',
      duty:'承办宗庙礼乐，奉召入苑候旨，出宫访寻能修古乐器的匠人',
      traits:'端方，重诺，不轻易答应旁人。对有不同见解的人格外耐心。',
      origin:'母亲早逝，由守礼的姑母抚育，年少时跟府中的匠人学过制琴',
      stance:'在意礼法，宁愿止于知己，也不肯借一纸虚诺留人',
      goal:'赶在冬祭前修复一架断了弦柱的旧瑟',ties:'与太常寺的乐正常有争论，敬重教过他的老琴工',
      keepsake:'桐木琴坠'},
    'fr-luo':{role:'guard',portrait:69,rank:'羽林侍卫',age:23,names:['罗闻舟','罗远川','罗川'],home:'东值房',
      duty:'验看宫门腰牌，轮值内苑，奉派随行时护送至交接处',
      traits:'直率，心软，遇险先护人。公事一句一答，熟了才愿意玩笑。',
      origin:'出身船户，入营前靠撑渡养活弟妹',
      stance:'重同袍情义，不肯放人越禁或挪动值簿',
      goal:'攒够银子给家里换一条新船',ties:'与守东门的老校尉有师徒之谊，最怕连累同班',
      keepsake:'旧铜鱼坠'},
    'fr-shen':{role:'guard',portrait:70,rank:'禁军侍卫',age:28,names:['沈怀朔','沈松筠','沈青岩'],home:'西值房',
      duty:'核对巡更时刻，巡守球场与园门，按值簿接护出行',
      traits:'克制谨慎，答话简短。看重言行一致，受逼迫便后退。',
      origin:'曾在驿路上当差，右肩留着一次落马的伤',
      stance:'以守职为先，不愿凭一时心动许诺，更不能以职权换私情',
      goal:'为受伤的老马寻一处安稳去处',ties:'与马厩的老马夫交好，敬重照料伤兵的军医',
      keepsake:'乌木马哨'}
  };
  const ids=Object.keys(cast);
  const isId=id=>typeof id==='string'&&Object.hasOwn(cast,id);
  const person=(s,id)=>isId(id)?s?.romance?.people?.[id]:null;
  const label=(s,id)=>person(s,id)?.name||cast[id]?.rank||'故人';
  function reserved(s,who){
    if(!s?.romance||typeof who!=='string')return false;
    const key=who.trim();
    return isId(key)||ids.some(id=>{
      const p=person(s,id);
      return !!p&&(key===p.name||key===p.rank||key===p.rank+p.name);
    });
  }
  const labels={known:'初识',friend:'相熟',confidant:'知己',you:'你有意',him:'他有意',mutual:'互有情意',secret:'秘密恋人',apart:'暂别',ended:'已作别'};
  const steps={talk:'叙话',probe:'试探',friend:'相熟',confidant:'知己',you:'你表明心意',him:'他表明心意',
    mutual:'互明心意',secret:'约定相恋',touch:'你们自愿亲近',refuse:'婉拒',withdraw:'收回心意',part:'暂别',end:'作别',ease:'重归平和'};
  const places={garden:'御花园',qushui:'曲水亭',polo:'马球场',gate:'宫门',feast:'宫宴散席处',
    temple:'寺观',teahouse:'茶楼',eastMarket:'东市',westMarket:'西市',letter:'私信',invite:'邀帖'};
  const profileKeys=['origin','traits','stance','goal','ties'];
  const validText=(v,max)=>typeof v==='string'&&!!v.trim()&&v.length<=max;
  const natural=v=>Number.isSafeInteger(v)&&v>=0;
  const time=s=>s.turn??0;
  // 王爷与侍卫的 age 是开局年龄。主角沿用全局明确成年规则，不给新档编造岁数。
  function age(s,p,turn=time(s)){
    const start=chamberAgeYears(p?.age);
    if(!start||!natural(time(s)))return 0;
    const elapsed=s.time?paceSerialAtTurn(s,turn)-paceSerialAtTurn(s,0):turn;
    return natural(elapsed)?start+Math.floor(elapsed/24):0;
  }
  function adult(s){
    const p=s?.protagonist;
    return protagonistAdult(s)&&!p.dead&&p.alive!==false&&!s.butterflyEnd&&!s.heqinFinale;
  }
  function create(s,id,used){
    const a=cast[id],surname=s.world?.surname||Array.from(s.world?.emperor?.name||'萧')[0];
    const names=a.names.map(x=>(a.role==='prince'?surname:'')+x);
    let name=names.find(x=>!used.has(x));
    for(let i=0;!name;i++){
      const alternate=names[0]+WORLD_LIB.givenNames[i%WORLD_LIB.givenNames.length]+(i>=WORLD_LIB.givenNames.length?i:'');
      if(!used.has(alternate))name=alternate;
    }
    return {id,name,identity:JSON.stringify([id,name,a.age]),role:a.role,rank:a.rank,age:a.age,residence:a.home,status:'在京',stage:'known',
      meetings:[],memories:[],known:[],visits:0,rev:0};
  }
  const dead=(s,id,p=person(s,id))=>!!p&&(npcStoryExit(s,id,p)==='已故'||p.dead||p.alive===false||p.lifeArc?.dead);
  function contactReason(s,id){
    const p=person(s,id),a=cast[id];
    if(!p||p.id!==id||!a||p.invalid||p.identity!==JSON.stringify([id,p.name,a.age])||
      p.role!==a.role||p.rank!==a.rank||!p.residence)return '你暂时无法核实他的身份与去处。';
    if(!adult(s)||p.age!==a.age||p.age<18||age(s,p)<18)return '你们双方明确成年后方可往来。';
    if(dead(s,id,p))return '他已故去，你只能翻看旧事。';
    if(npcStoryExit(s,id,p)||p.status!=='在京'||p.away||p.left||p.suspendedUntil>time(s)||
      p.lifeArc?.penaltyUntil>time(s)||p.residence!==a.home)
      return '他的差事或住处有变，你暂时联系不上他。';
    if(s.tutorialOpening||chamberCurrent(s)||courtDetained(s)||disguiseActive(s))return '你眼下不便与他往来。';
    return '';
  }
  const postKey=(s,p)=>JSON.stringify([p.id,p.name,p.age,p.role,p.rank,p.residence,p.status,
    s.protagonist.name,s.protagonist.age,s.protagonist.adult,s.protagonist.rank,s.world?.residence||'',s.protagonist.residence||'']);
  const binding=(s,p)=>JSON.stringify([postKey(s,p),p.rev,p.stage,p.boundary?.turn]);
  const met=(s,id)=>!!person(s,id)?.first;
  const directory=s=>ids.filter(id=>met(s,id));
  const placeOf=kind=>kind==='garden'?'garden':kind==='tea'?'qushui':'';
  // 轮班表用固定人物键。增补名册不挤掉原有班次，正常和整月快进都能轮到每个人。
  const gardenDuty=serial=>['fr-yun','fr-luo','fr-jing','fr-ke','fr-shen','fr-su'][(Math.floor(serial/2)+serial%2*3)%6];
  const summoned=k=>['fr-su','fr-jing','fr-yun','fr-ke'][k];
  const watch=k=>k%2?'fr-shen':'fr-luo';
  const guest=t=>({1:'fr-ke',5:'fr-su',7:'fr-yun',8:'fr-jing',12:'fr-ke'})[t.month];
  function shift(serial){
    // 轮值随日历改变；整月快进也能在不同月份见到两班人。
    return (serial+Math.floor(serial/2))%4;
  }
  function assignment(s,id,place){
    const serial=xunSerial(s.time),k=shift(serial),prince=summoned(k),guard=watch(k),relief=watch(k+1);
    switch(place){
      case 'garden':return id===gardenDuty(serial)?(cast[id].role==='guard'?'巡查园门':'奉召入苑'):'';
      case 'qushui':return id===prince?'奉召候见':'';
      case 'feast':return id===guest(s.time)&&festivalOf(s.time)&&s.lastFestSerial===xunSerial(s.time)?'赴宗亲席':'';
      case 'polo':return id===relief?'球场值守':'';
      case 'gate':return id===guard?'当值验牌':'';
      case 'temple':return k===3&&id==='fr-ke'?'校核祭乐':k!==3&&id==='fr-jing'?'巡视施粥棚':'';
      case 'teahouse':return id===prince?({
        'fr-yun':'访求乡志','fr-jing':'走访灾户','fr-su':'探问马料行市','fr-ke':'寻访琴工'
      })[id]:'';
      case 'eastMarket':case 'westMarket':return id===guard&&s.outsidePalace==='pass'&&
        place===(k%2?'westMarket':'eastMarket')?'奉派护送':'';
      default:return '';
    }
  }
  function venue(s,id){
    if(!isId(id)||contactReason(s,id)||cityTripActive(s))return '';
    return venueAt(s,id);
  }
  function venueAt(s,id,serial=xunSerial(s.time)){
    const k=shift(serial);
    // 宗室有入苑许可才可留步，宿卫只在交班后到园门外廊，不赴内殿。
    if(cast[id].role==='prince')return id===summoned(k)?'tea':gardenDuty(serial)===id?'garden':'';
    return id===watch(k+1)?'garden':'';
  }
  function meetingReason(s,id,place,visit,continuing=false){
    const p=person(s,id),why=contactReason(s,id);
    if(why)return why;
    if(unread(s,id))return '你可以先在宫谱拆阅他的回信。';
    const outside=['teahouse','temple','eastMarket','westMarket'].includes(place);
    if(outside!==cityTripActive(s)||outside&&s.outsidePalace==='pass'&&!hasPalacePass(s)||(outside||place==='gate')&&s.pregnancy)return '你眼下不能在这里与他相见。';
    if(visit){
      if(!met(s,id)||visit.who!==id||!visit.private||visit.turn!==time(s)||!venue(s,id)||venue(s,id)!==visit.kind||
        visit.status!==(continuing?'attended':'booked')||place!==placeOf(visit.kind)||
        !validPost(s,visit)||SocialVisits.get(s,visit.id)!==visit)return '你们的约定或当值地点已经变了。';
    }else{
      if(!assignment(s,id,place))return '你在此处见不到他。';
      if(!continuing&&p.lastMeeting===time(s))return '你本旬已与他见过。';
      if(!continuing&&!(s.energy>=cost(place)))return '你的精力不足。';
    }
    return '';
  }
  // 交游簿只留近三十旬。另在发帖的原回执上记应约、赴约或失约，旧档重放时不用空口的近况。
  function markVisit(s,v,status){
    v.status=status;
    const p=person(s,v.who),row=p?.memories.find(m=>m.key===v.source&&m.post===v.id&&m.turn===v.turn);
    if(!row)return;
    row.postStatus=status;
    p.lastAppointment={turn:row.turn,status};
  }
  function validPost(s,v){
    const p=person(s,v?.who);
    if(!p||v.private!==true||!placeOf(v.kind)||v.binding!==postKey(s,p)||!v.source)return false;
    const row=p.memories.find(m=>m.key===v.source);
    if(!row||row.turn!==v.turn||row.post!==v.id||row.venue!==v.kind||row.postStatus&&row.postStatus!==v.status)return false;
    if(v.from==='npc')return row.visit==='offer'&&(v.status==='offered'||v.accepted===true&&row.postStatus===v.status);
    return v.from==='player'&&row.visit==='agree'&&v.status!=='offered';
  }
  const cost=place=>place==='feast'?0:10;
  function visitReason(s,id,from='player'){
    const p=person(s,id);
    if(unread(s,id))return '你可先拆阅他的回信。';
    if(!met(s,id)||p.boundary||!venue(s,id)||['apart','ended'].includes(p.stage))return '你们眼下不便私约。';
    if(SocialVisits.pending(s).some(r=>r.who===id)||s.socialVisits?.some(r=>r.turn===time(s)&&r.who===id&&r.from===from))return '你们本旬已有过约帖。';
    if(from==='player'){
      if(s.inviteTurn===time(s))return '你本旬已经递过帖子。';
      if(!(s.energy>=INVITE_ENERGY))return '你的精力不足。';
    }
    return '';
  }
  function mailReason(s,id){
    const p=person(s,id),h=s.familyHouse;
    if(!met(s,id)||!h||!p.mailAllowed||p.stage==='ended')return '你尚未得到他的通书应允。';
    const why=contactReason(s,id);
    if(why)return why;
    if(cityTripActive(s))return '你回宫后才可递信。';
    if(!RomanceRisk.live(s,OutsidePalace.privateRoute(h,id)?.maid))return '你须有忠诚至少 '+SERVANT_BOND.privateMail+' 的贴身侍女代递。';
    if(h.mail.some(m=>m.sent===time(s)&&!m.rejected&&m.via!=='face'))return '你本旬已经递过一封信。';
    if(h.mail.some(m=>m.contact===id&&OutsidePalace.ongoing(m)))return '你还在等上封信的回音。';
    return '';
  }
  function witnesses(s,place,visit,guests=[]){
    if(visit)return [];
    // 只从确实同行的贴身宫女，或散席前亲自发言的有名宾客中取人。先在场景里注明。
    const present=place==='feast'?guests.find(w=>isConsortNpc(w,s.npcs?.[w])&&RomanceRisk.live(s,w)):null;
    const maid=activePersonalMaids(s).find(({id})=>RomanceRisk.live(s,id));
    return present?[present]:maid?[maid.id]:[];
  }
  // 开场请求只读取当时的会面条件。成功绘出后才正式入册、扣精力或标记赴约。
  function openingContext(s,id,place,visit,guests){
    if(meetingReason(s,id,place,visit))return null;
    const p=person(s,id),near=witnesses(s,place,visit,guests);
    return {s,id,place,visit,p,near,duty:visit?'如约相见':assignment(s,id,place),
      date:fmtTime(s.time),turn:time(s),binding:binding(s,p),first:!p.first};
  }
  function openingCurrent(c,guests){
    if(!c||c.s.turn!==c.turn||person(c.s,c.id)!==c.p||binding(c.s,c.p)!==c.binding)return false;
    const now=openingContext(c.s,c.id,c.place,c.visit,guests);
    return !!now&&now.duty===c.duty&&now.date===c.date&&JSON.stringify(now.near)===JSON.stringify(c.near);
  }
  function open(s,id,place,visit,guests,opening){
    const c=openingContext(s,id,place,visit,guests);
    if(!c)return null;
    const {p,near,duty}=c;
    if(visit)markVisit(s,visit,'attended');
    else s.energy-=cost(place);
    const meeting={turn:time(s),place,duty,near,appointment:visit?.id,
      date:{era:s.time.era,year:Number(s.time.year),month:Number(s.time.month),xun:s.time.xun,fastMonth:s.time.fastMonth||undefined},
      observer:near.length?RomanceRisk.identity(s,near[0]):undefined,
      escort:s.outsidePalace==='pass',greeting:opening?.say,narrative:opening?.narrative};
    p.meetings.push(meeting);
    p.first??=meeting;
    p.lastMeeting=time(s);
    p.visits=p.meetings.length;p.rev++;
    return {id,place,duty,near,visit,meeting,p,owner:s,turn:time(s),binding:binding(s,p)};
  }
  function ongoing(s,session){
    const p=person(s,session?.id);
    return !!session&&!!p&&s===session.owner&&session.turn===time(s)&&session.p===p&&session.binding===binding(s,p)&&
      session.meeting===p.meetings.at(-1)&&session.meeting.place===session.place&&
      !meetingReason(s,p.id,session.place,session.visit,true);
  }

  // 不按好感阈值或玩家措辞判定心意。前端只限定哪些变化有既往事实支撑，双方的意愿由当轮语义核收。
  function possible(p,face,turn){
    const result=['talk','refuse'];
    if(p.stage!=='ended')result.push('end');
    if(['you','him','mutual','secret'].includes(p.stage))result.push('withdraw');
    if(p.stage==='apart'||p.stage==='ended'||p.boundary){
      if(turn>(p.boundary?.turn??-1))result.push('ease');
      return result;
    }
    result.push('probe');
    if(p.stage==='known')result.push('friend');
    if(p.stage==='friend')result.push('confidant');
    if(['friend','confidant','you','him'].includes(p.stage))result.push('you');
    if(turn>p.first.turn&&['friend','confidant','you','him'].includes(p.stage))result.push('him','mutual');
    if(p.stage==='mutual')result.push('secret');
    if(['mutual','secret','confidant'].includes(p.stage))result.push('part');
    if(face&&p.stage==='secret')result.push('touch');
    return result;
  }
  function outcome(stage,step){
    if(['friend','confidant','you','him','mutual','secret'].includes(step))return step;
    if(step==='part')return 'apart';
    if(step==='end')return 'ended';
    if(step==='ease'||step==='withdraw')return stage==='known'?'known':'friend';
    return stage;
  }
  // 退回只认这人确实接过、仍由本人持有的那一件。同名物和旧称不能充当凭据。
  function originalTransfer(p,rec,event){
    const proof=event?.proof;
    if(event?.kind!=='交付'||event.from!=='player'||event.to!==p.id||!proof?.receipt)return false;
    return p.memories.some(m=>m.key===proof.receipt&&m.turn===event.turn&&m.gift==='give'&&m.piece===rec.id&&
      m.name===rec.item.name&&m.basis===proof.player&&m.reply===proof.reply);
  }
  function returned(s,p){
    return s.keepsakeBook?.records?.findLast(rec=>rec?.owner===p.id&&rec.item?.pieceId===rec.id&&
      Array.isArray(rec.events)&&Keepsakes.canMove(s,rec.item,p.id)&&originalTransfer(p,rec,rec.events.at(-1)));
  }
  const selectedItem=(s,it)=>!!it&&s.inventory.includes(it)&&Number.isSafeInteger(Number(it.count))&&it.count>0&&
    (!it.pieceId||it.count===1)&&!it.displayed&&Keepsakes.canMove(s,it);
  function context(s,id,words,channel,session=null,item=null){
    const p=person(s,id),face=channel==='face',letter=channel==='letter';
    if(!p||!met(s,id)||!seqOf('fr-'+(s.romance.seq+1))||!validText(words,face?500:800)||!['face','letter','invite'].includes(channel))return;
    if(!face&&unread(s,id))return;
    if(face?!ongoing(s,session)||session.id!==id:letter?mailReason(s,id):visitReason(s,id))return;
    if(item&&(!face||!selectedItem(s,item)))return;
    const place=face?session.place:channel;
    const near=face?session.near.filter(w=>RomanceRisk.live(s,w)&&session.meeting.observer===RomanceRisk.identity(s,w)&&
      (place==='feast'&&isConsortNpc(w,s.npcs[w])||activePersonalMaids(s).some(x=>x.id===w))):[];
    const route=letter?OutsidePalace.privateRoute(s.familyHouse,id):null;
    if(route)route.identity=RomanceRisk.identity(s,route.maid);
    const offer=p.offered&&p.memories.findLast(m=>['offer','accept','decline','retract'].includes(m.gift));
    if(p.offered&&(!offer||offer.key!==p.offered||offer.gift!=='offer'||offer.he!=='yes'||offer.review?.who!==id))return;
    const back=face&&!item?returned(s,p):null;
    const gifts=['none'];
    if(item){
      gifts.push('show','refuse');
      if(!p.boundary&&dialogueTransferable(item))gifts.push('give');
    }else if(face){
      if(!p.boundary&&!p.token)gifts.push(p.offered?'accept':'offer');
      if(back)gifts.push('return');
      if(p.offered)gifts.push('decline','retract');
    }
    const visits=channel==='invite'?['agree','decline']:['none'];
    const where=letter?venueAt({time:advanceTime(s.time,requestedFastPace(s))},id):venue(s,id);
    if(face&&!session.visit){
      if(!visitReason(s,id,'npc'))visits.push('offer');
      if(!visitReason(s,id))visits.push('agree','decline');
    }
    // 可在回信内另附一张下旬邀帖，须到信时仍能赴约，且玩家另行答复。
    if(letter&&where&&!p.boundary)visits.push('offer');
    return {s,id,p,channel,face,letter,place,words,session,item,offer,back,near,route,gifts,visits,
      // 核收前对象可能原地变化，保留送审时的提议、证物与当场身份。
      record:JSON.stringify([words,p.offered,offer,p.token,back,item?.pieceId&&Keepsakes.lookup(s,item),
        p.boundary,p.mailAllowed,session?.meeting,p.memories.length,p.memories.at(-1)]),
      venue:where,turn:time(s),binding:binding(s,p),key:'fr-'+(s.romance.seq+1),
      itemKey:item&&JSON.stringify([s.inventory.indexOf(item),item]),
      allowed:channel==='invite'?['talk']:possible(p,face,time(s))};
  }
  const consent=['yes','no','unclear'];
  const fields=['id','who','say','act','step','you','he','basis','reply','visit','gift','mail','reveal','witness'];
  const audited=['id','who','step','you','he','visit','gift','mail','reveal','witness'];
  const consequential=r=>!['talk','probe'].includes(r.step)||r.gift!=='none'||r.visit!=='none'||r.mail!=='none'||!!r.witness;
  const material=r=>consequential(r)||!!r.reveal;
  function validate(c,r){
    if(!c||!r||typeof r!=='object'||fields.some(k=>typeof r[k]!=='string')||
      Object.keys(r).some(k=>!fields.includes(k))||r.who!==c.id||r.id!==c.key||
      !validText(r.say,c.face?180:300)||r.act.length>90||r.basis.length>120||r.reply.length>120||!c.face&&r.act||
      !c.allowed.includes(r.step)||!consent.includes(r.you)||!consent.includes(r.he)||
      !c.visits.includes(r.visit)||!c.gifts.includes(r.gift)||!['none','open','close'].includes(r.mail)||
      r.reveal&&!profileKeys.includes(r.reveal))return false;
    if((consequential(r)||r.basis)&&(!validText(r.basis,120)||!c.words.includes(r.basis)))return false;
    if((material(r)||r.reply)&&(!validText(r.reply,120)||![r.say,r.act].some(line=>line.includes(r.reply))))return false;
    const both=r.you==='yes'&&r.he==='yes',no=r.you==='no'||r.he==='no';
    if((['friend','confidant','mutual','secret','touch','ease'].includes(r.step)||r.mail==='open'||
      ['give','accept','return'].includes(r.gift)||r.visit==='agree')&&!both)return false;
    if(r.step==='you'&&(r.you!=='yes'||r.he!=='unclear')||r.step==='him'&&(r.he!=='yes'||r.you!=='unclear'))return false;
    if((['refuse','withdraw','part','end'].includes(r.step)||r.mail==='close'||r.visit==='decline'||
      ['refuse','decline'].includes(r.gift))&&!no)return false;
    if((r.visit==='decline'||r.gift==='refuse')&&(r.you!=='yes'||r.he!=='no')||
      r.gift==='decline'&&r.you!=='no'||r.gift==='retract'&&r.he!=='no'||r.visit!=='none'&&r.gift!=='none')return false;
    if(r.step==='end'&&c.p.stage==='ended'||r.visit==='offer'&&(r.he!=='yes'||no)||r.gift==='offer'&&(r.he!=='yes'||no))return false;
    if(c.channel==='invite'&&(r.step!=='talk'||r.mail!=='none'||r.reveal)||c.letter&&r.mail==='open')return false;
    if(r.mail==='open'&&c.p.mailAllowed||r.mail==='close'&&!c.p.mailAllowed)return false;
    if((r.witness||r.step==='touch'||['give','accept','return'].includes(r.gift))&&!r.act.trim())return false;
    if(['refuse','withdraw','part','end'].includes(r.step)&&
      (r.mail==='open'||['offer','agree'].includes(r.visit)||['give','offer','accept'].includes(r.gift)))return false;
    if((c.p.boundary||['apart','ended'].includes(c.p.stage))&&(r.mail==='open'||!['none','show','decline','return','refuse'].includes(r.gift)))return false;
    if(r.witness){
      const seen=['give','accept','return'].includes(r.gift)||r.step==='touch';
      const heard=['mutual','secret','you','him'].includes(r.step)&&r.say.includes(r.reply);
      if(!c.near.includes(r.witness)||!seen&&!heard)return false;
    }
    return true;
  }
  // 独立复核只确认刚送审的一份。原话与实际动作分开保存，不能拿同一决定套另一段话。
  function receipt(c,r){
    const ref=['accept','decline','retract'].includes(r.gift)?c.p.offered:
      r.gift==='return'?c.back?.id:r.gift==='give'?c.item?.name:'';
    // 未编号的同名物也须核对本次选中的原物。交割成功后改由原件账作证，不把行囊快照写入存档。
    return {...r,words:c.words,ref,verdict:'confirmed',...(c.itemKey?{selection:c.itemKey}:{})};
  }
  function confirmed(c,r,review,restoring=false){
    if(!validate(c,r))return false;
    if(!material(r)&&review==null)return true;
    if(review?.verdict!=='confirmed')return false;
    // v519 及以前的旧档、在途原信只有行动字段。绝不把残缺的新复核降为旧格式。
    if(restoring&&r.gift!=='retract'&&Object.keys(review).every(k=>k==='verdict'||audited.includes(k)))
      return audited.every(k=>review[k]===r[k]);
    const expected=receipt(c,r);
    return Object.keys(review).length===Object.keys(expected).length&&Object.keys(expected).every(k=>review[k]===expected[k]);
  }
  function current(c){
    if(!c||c.s!==state||c.turn!==time(state)||c.p!==person(state,c.id)||c.binding!==binding(state,c.p))return;
    const fresh=context(state,c.id,c.words,c.channel,c.session,c.item);
    if(!fresh||c.key!==fresh.key||c.record!==fresh.record||fresh.offer!==c.offer||fresh.back!==c.back||fresh.itemKey!==c.itemKey||c.venue!==fresh.venue||
      fresh.route?.identity!==c.route?.identity||fresh.near[0]!==c.near[0])return;
    return fresh;
  }
  function exchange(c,r){
    const {s,id,item,back}=c,proof={receipt:c.key,player:r.basis,reply:r.reply};
    if(r.gift==='give'){
      // 拆出一件交割，原堆叠不挂编号。旧信物保留原赠主和已知范围。
      const single={...item,count:1};
      if(!consumeInventoryRef(item))return null;
      if(!single.pieceId)Keepsakes.receive(s,single,{npc:'player',category:'佩饰',reason:'你亲手相赠',proof});
      if(!Keepsakes.move(s,single,id,'交付',proof))return null;
      return {name:single.name,piece:single.pieceId};
    }
    if(r.gift==='accept'){
      const gift=itemFlags({name:cast[id].keepsake,count:1,kind:'礼物',src:'亲赠',keepsake:true,usable:false,pawnable:false});
      Keepsakes.receive(s,gift,{npc:id,category:'佩饰',reason:'你当面收下',proof,witnesses:r.witness?[r.witness]:[]});
      if(!gift.pieceId)return null;
      s.inventory.push(gift);
      return {name:gift.name,piece:gift.pieceId};
    }
    if(r.gift==='return'){
      if(!Keepsakes.takeBack(s,back.item,id,'退回',proof))return null;
      return {name:back.item.name,piece:back.id};
    }
    return {};
  }
  // 现场结算与读档重放共用这条路径。原话、应邀和物件的凭据随当回记录保存。
  function applyMemory(p,row){
    p.memories.push(row);p.stage=row.after;
    if(row.reveal&&!p.known.includes(row.reveal))p.known.push(row.reveal);
    if(row.mail==='open')p.mailAllowed=true;
    if(row.mail==='close'||['part','end'].includes(row.step))p.mailAllowed=false;
    if(row.gift==='offer')p.offered=row.key;
    if(['accept','decline','retract'].includes(row.gift))delete p.offered;
    if(row.gift==='accept')p.token=row.piece;
    if(['refuse','withdraw','part','end'].includes(row.step)){
      p.boundary={turn:row.turn,by:row.you==='no'?(row.he==='no'?'both':'you'):'him',step:row.step};
      delete p.offered;
    }
    if(row.step==='ease')delete p.boundary;
    if(row.postStatus)p.lastAppointment={turn:row.turn,status:row.postStatus};
  }
  function remember(p,turn,c,r,review,goods={}){
    const {id:key,who,...action}=r;
    const {selection,...proof}=review||{};
    applyMemory(p,{key,turn,place:c.place,words:c.words,...action,...goods,
      before:p.stage,after:outcome(p.stage,r.step),meeting:c.face?p.visits:undefined,
      appointment:c.session?.visit?.id,post:c.post,venue:c.post?c.venue:undefined,
      review:material(r)?proof:undefined});
    p.rev++;
  }
  // 重读在途信时仍须与寄出时的信纸、递信人和到信旬一致。
  const seal=m=>JSON.stringify([m.id,m.contact,m.sent,m.due,m.text,m.route?.maid,m.route?.identity,m.venue,
    m.bind,m.plan?.r,m.plan?.review]);
  function privateMail(m){
    return m?.romance===true&&m.outside===1&&m.via==='secret'&&m.request==='letter'&&isId(m.contact)&&
      seqOf(m.id)&&natural(m.sent)&&m.due===m.sent+1&&validText(m.text,800)&&validText(m.route?.maid,80)&&
      validText(m.route.identity,320)&&!m.route.kin&&!m.rejected;
  }
  function commit(c,r,review){
    c=current(c);
    if(!c||!confirmed(c,r,review))return false;
    const {s,p,id,session,turn,key,words}=c;
    if(c.letter){
      // 寄出只占用本旬的信路。回话与心意均在原信投妥、复核双方及递信人之后才生效。
      const m={id:key,outside:1,romance:true,contact:id,bind:c.binding,via:'secret',request:'letter',
        sent:turn,due:turn+1,text:words,route:{...c.route},venue:c.venue};
      m.plan={r:{...r},review:review&&{...review}};
      m.plan.seal=seal(m);
      s.familyHouse.mail.push(m);
      RomanceRisk.record(s,{kind:'letter',holder:c.route.maid,person:id,source:key});
    }else{
      if(r.visit!=='none'){
        const from=r.visit==='offer'?'npc':'player';
        const status=({offer:'offered',agree:'booked',decline:'declined'})[r.visit];
        const post=SocialVisits.privatePost(s,id,from,c.venue,status,c.key);
        if(!post)return false;
        c.post=post.id;
        if(from==='player'){s.energy-=INVITE_ENERGY;s.inviteTurn=turn}
      }
      const goods=exchange(c,r);
      if(!goods)return false;
      remember(p,turn,c,r,review,goods);
      if(r.witness){
        const kind=goods.name?'transfer':r.step==='touch'?'touch':'words';
        RomanceRisk.record(s,{kind,holder:r.witness,person:id,source:key,item:goods.name,piece:goods.piece});
      }
      if(p.boundary)cancelVisits(s,id);
      if(session)session.binding=binding(s,p);
    }
    s.romance.seq++;
    return true;
  }
  function cancelVisits(s,id){
    for(const x of s.socialVisits||[])if(x.private&&x.who===id&&['offered','booked'].includes(x.status))markVisit(s,x,'cancelled');
  }
  const undelivered='你等来的只有递信人的回话。这封信未能送到本人手中。';
  function deliver(s,m){
    if(!m?.romance||!s.familyHouse.mail.includes(m)||m.arrived||time(s)<m.due)return;
    const id=m.contact,p=person(s,id),r=m.plan?.r,review=m.plan?.review;
    const c=p&&{p,id,letter:true,place:'letter',channel:'letter',key:m.id,words:m.text,venue:m.venue,
      allowed:possible(p,false,m.sent),gifts:['none'],visits:m.venue?['none','offer']:['none'],near:[]};
    const ok=p&&time(s)===m.due&&privateMail(m)&&m.plan?.seal===seal(m)&&met(s,id)&&!contactReason(s,id)&&p.mailAllowed&&m.bind===binding(s,p)&&
      m.route.identity===RomanceRisk.identity(s,m.route.maid)&&RomanceRisk.live(s,m.route.maid)&&
      OutsidePalace.courierValid(s.familyHouse,id,m.route)&&
      !p.memories.some(x=>x.key===m.id)&&confirmed(c,r,review,true);
    m.arrived=true;m.received=time(s);delete m.plan;
    if(ok&&r.visit==='offer')c.post=SocialVisits.privatePost(s,id,'npc',m.venue,'offered',m.id)?.id;
    if(!ok||r.visit==='offer'&&!c.post){
      m.stage='undelivered';m.reply=undelivered;return;
    }
    m.stage='reply';m.reply=r.say;
    remember(p,time(s),c,r,review);
    if(p.boundary)cancelVisits(s,id);
  }
  function tick(s){
    if(!s.romance)return;
    for(const m of s.familyHouse?.mail||[])if(m.romance)deliver(s,m);
    for(const id of directory(s))if(contactReason(s,id))cancelVisits(s,id);
  }

  const seqOf=k=>{
    if(typeof k!=='string'||!k.startsWith('fr-'))return 0;
    const n=Number(k.slice(3));
    return natural(n)&&n<Number.MAX_SAFE_INTEGER&&k==='fr-'+n?n:0;
  };
  // 一场会面的日历、当值和在场人独立于对白。先核会面，再用已核的帖子及原信逐条回放。
  function readMeetings(s,id,rows){
    const result=[],seen=new Set();
    for(const m of Array.isArray(rows)?rows:[]){
      if(!natural(m?.turn)||m.turn>time(s)||m.turn<(result.at(-1)?.turn??0)||!m.date||m.duty==='如约相见'&&!m.appointment||
        !Array.isArray(m.near)||m.near.length>1||m.near.some(w=>!validText(w,80)))continue;
      const key=JSON.stringify([m.turn,m.appointment]);
      const era=s.time?.era;
      if(seen.has(key)||m.date.era!==era||!protagonistAdult({world:s.world,protagonist:s.protagonist,time:m.date,turn:m.turn})||
        !['上旬','下旬'].includes(m.date.xun)||
        !natural(m.date.year)||!m.date.year||!natural(m.date.month)||!m.date.month||m.date.month>12||
        xunSerial(m.date)!==paceSerialAtTurn(s,m.turn))continue;
      const at={time:m.date,outsidePalace:m.escort?'pass':'',lastFestSerial:xunSerial(m.date)};
      const duty=m.appointment?'如约相见':assignment(at,id,m.place);
      if(!duty||duty!==m.duty||m.appointment&&(!result.length||m.near.length||m.place!==placeOf(venueAt(at,id))))continue;
      const {greeting,narrative,...saved}=m;
      if(validText(greeting,180))saved.greeting=greeting;
      if(validText(narrative,200))saved.narrative=narrative;
      result.push(saved);seen.add(key);
    }
    return result;
  }
  function replay(s,p,row){
    const id=p.id,turn=row.turn,letter=row.place==='letter',invite=row.place==='invite',face=!letter&&!invite;
    if(!natural(turn)||turn<(p.memories.at(-1)?.turn??p.first.turn)||turn>time(s)||!validText(row.words,face?500:800)||
      row.before!==p.stage||row.after!==outcome(p.stage,row.step))return false;
    const meeting=face&&p.meetings[row.meeting-1];
    if(face&&(!meeting||meeting.turn!==turn||meeting.place!==row.place||meeting.appointment!==row.appointment)||
      !face&&(row.meeting||row.appointment))return false;
    if(row.appointment&&!p.memories.some(m=>m.post===row.appointment&&m.turn===turn&&
      placeOf(m.venue)===row.place&&m.postStatus==='attended'&&['offer','agree'].includes(m.visit)))return false;
    const mail=letter&&s.familyHouse?.mail?.find(m=>m.romance&&m.id===row.key&&m.contact===id);
    if(letter&&(!p.mailAllowed||!privateMail(mail)||mail.arrived!==true||mail.stage!=='reply'||mail.received!==turn||
      mail.text!==row.words||mail.sent<p.first.turn||mail.sent>=turn))return false;
    const gifts=['none'],visits=invite?['agree','decline']:['none'];
    if(face){
      gifts.push('show','refuse','give','return');
      if(!p.token)gifts.push(p.offered?'accept':'offer');
      if(p.offered)gifts.push('decline','retract');
      if(!row.appointment&&!p.boundary)visits.push('offer','agree','decline');
    }else if(letter&&!p.boundary)visits.push('offer');
    if(['give','accept','return'].includes(row.gift)){
      if(!validText(row.name,160))return false;
      const rec=row.piece&&s.keepsakeBook?.records.find(r=>r.id===row.piece&&r.item?.name===row.name);
      if(row.piece&&(!rec||rec.item.pieceId!==rec.id||!Array.isArray(rec.events)))return false;
      const matches=proof=>proof?.receipt===row.key&&proof.player===row.basis&&proof.reply===row.reply;
      if(row.gift==='accept'&&(row.name!==cast[id].keepsake||!rec||rec.origin.npc!==id||rec.origin.turn!==turn||!matches(rec.origin.proof)))return false;
      if(row.gift==='return'&&!rec)return false;
      // 非信物的消耗品没有编号。已编号的原件不能删掉编号后按普通礼物重放。
      if(!row.piece&&s.keepsakeBook?.records.some(r=>Array.isArray(r.events)&&r.events.some(e=>e?.proof?.receipt===row.key)))return false;
      if(row.gift!=='accept'&&row.piece){
        const index=rec.events.findIndex(e=>matches(e?.proof)&&e.turn===turn&&
          (row.gift==='give'?e.kind==='交付'&&e.to===id&&e.from==='player':e.kind==='退回'&&e.to==='player'&&e.from===id));
        if(index<0||row.gift==='return'&&!originalTransfer(p,rec,rec.events[index-1]))return false;
      }
    }else if(row.name||row.piece)return false;
    if(row.visit!=='none'){
      const from=row.visit==='offer'?'npc':'player';
      if(!placeOf(row.venue)||venueAt(s,id,paceSerialAtTurn(s,turn))!==row.venue||row.post!==SocialVisits.id({turn},id,from)||p.memories.some(m=>m.post===row.post))return false;
      if(row.postStatus&&(!['booked','declined','cancelled','attended','missed'].includes(row.postStatus)||
        row.visit==='decline'||['booked','declined'].includes(row.postStatus)&&row.visit!=='offer'||
        row.postStatus==='attended'&&!p.meetings.some(m=>m.appointment===row.post&&m.turn===turn)))return false;
    }else if(row.post||row.venue||row.postStatus)return false;
    const c={p,id,key:row.key,words:row.words,channel:face?'face':row.place,face,letter,
      allowed:possible(p,face,letter?mail.sent:turn),gifts,visits,near:meeting?.near||[]};
    const action=Object.fromEntries(fields.map(k=>[k,row[k]]));
    c.item={name:row.name};
    c.back={id:row.piece};
    return confirmed(c,{...action,id:row.key,who:id},row.review,true);
  }
  function normalizeItems(s){
    const records=s.keepsakeBook?.records;
    if(!Array.isArray(records)){
      if(s.keepsakeBook)s.keepsakeBook={records:[]};
      return;
    }
    const privatePieces=new Map();
    s.keepsakeBook.records=records.filter(r=>{
      if(!r?.item||!r.origin||!r.id)return false;
      if(!isId(r.origin.npc)&&!(Array.isArray(r.events)&&r.events.some(e=>isId(e?.from)||isId(e?.to))))return true;
      if(privatePieces.has(r.id)||!Array.isArray(r.events)||!Array.isArray(r.known))return false;
      r.events=r.events.filter(e=>e&&typeof e==='object');
      if(r.reports)r.reports=Array.isArray(r.reports)?r.reports.filter(x=>x&&typeof x==='object'):[];
      privatePieces.set(r.id,r);
      return true;
    });
    if(!privatePieces.size)return;
    const seen=new Set();
    s.inventory=(s.inventory||[]).filter(it=>{
      const r=privatePieces.get(it?.pieceId);
      if(!r)return true;
      if(seen.has(r.id)||r.owner!=='player'||it.name!==r.item.name||!(it.count>0))return false;
      it.count=1;seen.add(r.id);return true;
    });
  }
  function normalize(s){
    const old=s.romance,book=s.romance={seq:0,people:{},traces:[]};
    const used=new Set([s.protagonist.name,s.world?.emperor?.name,...Object.keys(s.npcs||{}),
      ...Object.values(s.heirs||s.world?.heirs||{}).map(n=>n?.name),...Object.values(s.familyHouse?.friends||{}).map(n=>n?.name),
      ...Object.values(s.npcs||{}).flatMap(n=>[n?.name,n?.realName]),...(s.familyHouse?.people||[]).map(n=>n?.name)]);
    const seen=new Set(),assigned=new Set();
    if(old){
      normalizeItems(s);
      // 被退回的信或缺证记录仍然占过回执号，不能把它们的旧答复收进下一轮。
      book.seq=seqOf('fr-'+old.seq);
    }
    for(const id of ids){
      const p=old?.people?.[id],seed=create(s,id,used),a=cast[id];
      if(!p){book.people[id]=seed;used.add(seed.name);assigned.add(seed.name);continue}
      // 后来才出生的同名皇嗣不改变已经入册的身份。
      const invalid=p.invalid||p.id!==id||!validText(p.name,20)||assigned.has(p.name)||p.age!==a.age||
        p.identity!==JSON.stringify([id,p.name,a.age]);
      const n=book.people[id]={...seed,...p,id,invalid:!!invalid,rev:natural(p.rev)?p.rev:0};
      used.add(n.name);assigned.add(n.name);
      n.known=[];n.memories=[];n.stage='known';n.mailAllowed=false;
      delete n.boundary;delete n.offered;delete n.token;delete n.lastAppointment;
      n.meetings=n.invalid?[]:readMeetings(s,id,p.meetings);
      n.first=n.meetings[0];n.lastMeeting=n.meetings.at(-1)?.turn;n.visits=n.meetings.length;
      if(!n.first)continue;
      // 资料、行囊备注和旧好感都不能补共同经历。每个回执只能在一个人的记录中出现一次。
      for(const row of Array.isArray(p.memories)?p.memories:[]){
        const seq=seqOf(row?.key);
        if(!seq||seen.has(row.key)||!replay(s,n,row))continue;
        seen.add(row.key);book.seq=Math.max(book.seq,seq);
        applyMemory(n,row);
      }
      n.token??=s.keepsakeBook?.records?.find(r=>r.origin?.npc===id)?.id;
      n.rev=Math.max(n.rev,n.visits+n.memories.length);
    }
    const mailKeys=new Set();
    if(s.familyHouse)s.familyHouse.mail=(s.familyHouse.mail||[]).filter(m=>{
      if(!m?.romance&&!isId(m?.contact))return true;
      if(!privateMail(m)||!met(s,m.contact)||mailKeys.has(m.id)||m.sent>time(s)||!m.arrived&&seen.has(m.id))return false;
      // 宫外请托、银钱与转介不是私信的一部分，不能借一封旧信挂入行事。
      for(const k of ['ask','replyTo','progress','notes','link','agreed','finish'])delete m[k];
      if(m.arrived){
        delete m.plan;
        const confirmed=person(s,m.contact).memories.find(r=>r.key===m.id&&r.place==='letter'&&r.words===m.text);
        if(m.arrived!==true||!natural(m.received)||m.received<m.due||m.received>time(s)||
          !confirmed&&(m.stage!=='undelivered'||seen.has(m.id)))return false;
        m.read=m.read===true;
        m.notified=m.notified===true;
        m.reply=confirmed?confirmed.say:undelivered;
      }else{
        delete m.reply;delete m.read;delete m.notified;delete m.received;delete m.stage;
        if(m.plan?.seal!==seal(m))delete m.plan;
      }
      book.seq=Math.max(book.seq,seqOf(m.id));mailKeys.add(m.id);return true;
    });
    for(const v of s.socialVisits||[])if(v.private||isId(v.who)){
      const p=person(s,v.who);
      if(['offered','booked'].includes(v.status)&&(!p?.first||v.turn!==time(s)||!validPost(s,v)||
        contactReason(s,v.who)||p.boundary||v.kind!==venueAt(s,p.id))){
        if(validPost(s,v))markVisit(s,v,'cancelled');
        else v.status='cancelled';
      }
    }
    RomanceRisk.normalize(s,old?.traces);
    return book;
  }
  function unread(s,id){
    return s.familyHouse?.mail?.findLast(m=>m.romance&&m.contact===id&&m.arrived&&!m.read&&m.stage==='reply');
  }
  function sealedPost(s,v){
    return v?.private&&v.from==='npc'&&!!v.source&&unread(s,v.who)?.id===v.source;
  }
  function endings(s){
    const reached={};
    if(!adult(s))return reached;
    for(const id of directory(s)){
      const p=person(s,id),rows=p.memories.filter(m=>m.place!=='invite');
      if(unread(s,id))continue;
      const lived=new Set(rows.map(m=>m.turn)).size;
      if(lived<2)continue;
      const loved=rows.findLast(m=>m.step==='secret');
      if(loved&&['apart','ended'].includes(p.stage)&&rows.some(m=>['part','end'].includes(m.step)&&m.turn>loved.turn))
        reached.farewell??=id;
      if(contactReason(s,id)||p.boundary)continue;
      if(p.stage==='confidant'&&lived>=3&&rows.some(m=>m.step==='confidant'&&m.turn<rows.at(-1).turn))reached.kindred??=id;
      if(p.stage==='secret'&&loved&&lived>=3&&rows.some(m=>m.turn>loved.turn&&m.appointment)&&
        !s.romance.traces.some(t=>t.person===id&&t.status==='sanction'))reached.vow??=id;
    }
    return reached;
  }
  return {cast,ids,isId,person,label,reserved,labels,places,steps,profileKeys,age,adult,dead,contactReason,met,directory,markVisit,validPost,
    cost,assignment,venue,placeOf,postKey,meetingReason,visitReason,mailReason,openingContext,openingCurrent,open,ongoing,context,confirmed,
    validate,material,receipt,current,commit,deliver,tick,cancelVisits,normalize,unread,sealedPost,endings};
})();
