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
      if(p.stage==='secret'&&p.vowed&&loved&&lived>=3&&rows.some(m=>m.turn>loved.turn&&m.appointment)&&
        !s.romance.traces.some(t=>t.person===id&&t.status==='sanction'))reached.vow??=id;
    }
    return reached;
  }
  function init(s){
    const used=new Set([s.protagonist.name,s.world.emperor.name,...Object.values(s.npcs).flatMap(n=>[n.realName,n.name])]);
    const people={};
    for(const id of ids){
      const p=people[id]=create(s,id,used);
      used.add(p.name);
      p.stage='known';
    }
    s.romance={people,traces:[]};
  }
  function unread(s,id){return s.letters?.some(v=>v.actor===id&&!v.read&&v.received)}
  const cost=()=>10;
  return {cast,ids,isId,person,label,reserved,labels,places,steps,age,adult,dead,contactReason,met,directory,
    cost,assignment,venue,venueAt,placeOf,postKey,endings,init,unread};
})();
