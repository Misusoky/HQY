'use strict';
const Locations={
  home:['住处','hall'],map:['宫城','liugong'],residence:['宫室','hall'],city:['京城','market'],gate:['宫门','liugong'],feast:['宫宴','hall'],
  courtyard:['庭院','courtyard'],kitchen:['小厨房','kitchen'],nursery:['皇嗣居所','nursery'],liugong:['六宫','liugong'],yangxin:['养心殿','yangxin'],
  studio:['墨妙斋','studio'],garden:['御花园','garden'],polo:['马球场','polo'],qushui:['曲水亭','qushui'],library:['藏书阁','library'],
  hospital:['太医院','hospital'],palaceOffice:['内务府','palace-office'],family:['回府','family'],temple:['寺观','temple'],
  eastMarket:['东市','market'],westMarket:['西市','market'],blackMarket:['黑市','market'],teahouse:['茶楼','teahouse']
};
function placeImage(at){
  if(at==='home')return assetURL(DECOR_ROOMS.find(r=>r.id===state.decor.current).file);
  return assetURL('assets/scenes/'+(Locations[at]?.[1]||'hall')+(at==='qushui'?'.webp':'.jpg'));
}
function hereToday(name,interval=1,s=state){return (s.recent[name]??-999)+interval>s.turn}
function placeButton(name,fn,hint='',key='',disabled=false){
  return action(name,fn,{cls:'place-act',hint,tag:key,disabled});
}
function to(key){UI.run('go',[key])}
function placeTap(label,command,args=[],hint='',off=false){
  return placeButton(label,()=>UI.run(command,args),hint,command,off);
}
function choiceAt(place,key,args=[],label=key,hint=''){
  return placeButton(label,()=>UI.openSheet(key,...args),hint,'open-'+key);
}
function hasBusiness(s){
  return !!pendingVisitor(s)||currentViews(s).some(v=>!v.finish)||s.plans.some(p=>p.status==='draft'||p.status==='pending')||
    s.romance.traces.some(r=>r.status==='question')||s.intel.some(i=>!i.spent);
}
function exploration(at){
  if(!candidates(at,state.maid).length)return '';
  return cmd('四处走走','explore',[],effort(exploreCost(at),at==='teahouse'?5:0));
}
function locationActions(at){
  const s=state,list=[];
  const show=(sheet,label=sheet,args=[],cost='')=>list.push(choiceAt(at,sheet,args,label,cost));
  const doIt=(...args)=>list.push(placeTap(...args));
  const go=k=>doIt(moveLabel(k),'go',[k]);
  const greet=id=>{
    if(meetingPlace(id)!==at)return;
    const n=s.npcs[id],name=id==='皇帝'?'向帝请安':id==='太后'?'向太后请安':id===s.chief?'御前内侍':n.rank==='太医'?'拜访'+n.name:'拜见'+n.rank;
    show('拜访',name,[id],hereToday('meet/'+id)?'已见':effort(meetingCost(id)));
  };
  for(const m of s.appointments.filter(r=>r.due===s.turn&&r.place===at&&r.status==='booked'))
    doIt('赴约 · '+actorName(m.actor),'keepDate',[m.actor],effort(SOCIAL.company));
  for(const id of Romance.ids){
    if(!dutyHere(s,id,at))continue;
    const p=Romance.person(s,id),who=p.first?actorName(id):p.rank;
    show('遇见',who,[id],privateAppointment(s,id)?'应约':'相见');
  }
  if(at==='liugong'){
    show('六宫','拜访妃嫔');
    greet('太后');show('暗流账','查探与请援');show('关系网');
  }
  if(at==='yangxin')greet('皇帝');
  if(at==='palaceOffice'){
    if(s.allowance?.shortfall?.status==='pending')doIt('核对短发','review',[],effort(ALLOWANCE_REVIEW_COST));
    show('暗流账','调卷与审案');show('理事','宫务与迁宫');show('采买');show('制衣','司衣坊');
    greet(s.chief);
  }
  if(at==='courtyard'){
    show('种植');go('kitchen');go('nursery');
    show('内侍与宫女','当值簿');doIt('小憩','idle',['nap'],'',hereToday('nap')||s.energy===100);
  }
  if(at==='kitchen'){show('备料','生火下厨',['cook']);show('行囊','食材与菜肴',['膳食'])}
  if(at==='nursery')show('皇嗣','教养与陪伴');
  if(at==='library')show('藏书阁','查阅藏书');
  if(at==='studio')show('墨妙斋','铺纸研墨');
  if(at==='garden')show('种植','看自家花圃');
  if(at==='hospital'){
    show('诊治','请脉与调养');
    Object.keys(s.npcs).filter(id=>s.npcs[id].rank==='太医').forEach(greet);
  }
  if(at==='polo')doIt('练习骑射','train',['骑射'],effort(HORSE_TRAIN_COST));
  if(at==='qushui')show('诗会','飞花令');
  if(at==='gate'){
    const q=cityAccess();
    doIt('出宫','city',[],q.reason||(q.pass?'出示腰牌':effort(0,CITY_GATE_COST)),!!q.reason||!q.pass&&!q.canPay);
    Object.keys(s.npcs).filter(id=>s.npcs[id].rank==='侍卫总领').forEach(greet);
  }
  if(['eastMarket','westMarket','blackMarket'].includes(at))show('采买','逛市集');
  if(at==='eastMarket'||at==='westMarket'){
    const x=OLD_FRIENDS[at],v=s.familyHouse.friends[at],name=v?.name||x.role;
    if(candidates('city.'+at,x.name).length)doIt('拜会'+name,'friend',[at],effort(10),s.energy<10);
    else show('宫外故交',name);
  }
  if(at==='teahouse')show('茶楼','坐下喝茶');
  if(at==='family'||at==='temple')show('出游',at==='family'?'看望家人':'上香祈福');
  if(Object.values(OFFENCES).some(x=>x.place===at))show('经手人','询问经手人');
  if(hasBusiness(s)&&['gate','kitchen','blackMarket'].includes(at))show('暗流账','核对线索');
  const wanted=at==='garden'&&parkGuest(s);
  if(wanted||at==='garden'&&parkChance(s).length||!['teahouse','temple','family'].includes(at)&&candidates(at,s.maid).length)
    doIt('四处走走'+(wanted?' · '+wanted.name:''),'explore',[],effort(wanted?.cost||exploreCost(at),at==='teahouse'?5:0));
  doIt('返回','go',[placesBack(at)]);
  return list.join('');
}
UI.place=at=>{
  $('#placeBg').style.backgroundImage='url("'+placeImage(at)+'")';
  const pane=$('#placeActs');
  draw(pane,()=>locationActions(at));
  pane.classList.toggle('double',pane.childElementCount>7);
  PanelGuides.place(at);
  if(pane.dataset.was!==at)pane.parentElement.scrollTop=0;
  pane.dataset.was=at;
};
const palaceMap={'养心殿':'yangxin','六宫':'liugong','藏书阁':'library','墨妙斋':'studio','太医院':'hospital','内务府':'palaceOffice','御花园':'garden','马球场':'polo','曲水亭':'qushui','出宫':'gate'};
Object.assign(clicks,{mapGo:k=>to(palaceMap[k]),mapBack:()=>to('home'),cityGo:k=>to(k==='回宫'?'map':k)});
