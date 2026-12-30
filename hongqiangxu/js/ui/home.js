'use strict';
function feastPending(s=state){
  return !!festivalOf(s.time)&&s.lastFestSerial!==xunSerial(s.time)&&!courtDetained(s);
}
function openRoomDoor(){
  const p=$('#homePan'),limit=p.scrollWidth-p.clientWidth;
  $('.home-distance').hidden=limit<10;
  $('#findAllowance').hidden=$('#hsAllowance').hidden||p.scrollLeft<134;
  $('[data-local="left"]').disabled=p.scrollLeft<4;
  $('[data-local="right"]').disabled=p.scrollLeft>limit-4;
  $('#roomStep').textContent=p.scrollLeft<limit*.30?'去宫门':p.scrollLeft<limit*.8?'去床榻':'回书案';
}
UI.home=()=>{
  const s=state;
  $('#homeName').textContent=s.world.residence;
  $('.homebg').style.backgroundImage='url("'+placeImage('home')+'")';
  $('#hsAllowance').hidden=!allowanceDue();
  $('#hsOut').disabled=!!courtDetained(s);
  $('#hsCaller').hidden=!pendingVisitor(s);
  $('#hsScroll').toggleAttribute('data-scroll-unread',LifeEndings.available(s).some(id=>!UI.seenEndings?.has(id)));
  const dot=$('.festival-tab-dot');
  dot.hidden=!(feastPending(s)||feastRenewal(s)||hasBusiness(s)||kinNotice(s)||childNotices(s).length||s.appointments.some(r=>r.status==='booked'&&r.due===s.turn));
  dot.style.display=dot.hidden?'none':'block';
  RoomPan.sync(s.decor.current);
  openRoomDoor();
};
const room=$('#homePan');
room.addEventListener('scroll',openRoomDoor,{passive:true});
new ResizeObserver(()=>openRoomDoor()).observe($('#homeRoomCanvas'));
function shiftView(n){
  RoomPan.takeControl();
  room.scrollBy({left:n*room.clientWidth*.74,behavior:options.reduce||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
}
Object.assign(clicks,{
  allowance:()=>UI.run('allowance'),map:()=>to('map'),courtyard:()=>to('courtyard'),meal:()=>UI.openSheet('传膳'),
  caller:()=>UI.openSheet('来客'),rest:()=>UI.openSheet('歇下'),craft:()=>UI.openSheet('备料','craft'),study:()=>UI.openSheet('才艺修习'),
  market:()=>UI.openSheet('采买'),exchange:()=>UI.openSheet('积分兑换'),endings:()=>UI.openSheet('绘卷'),dress:()=>Fitting.open(),
  purse:()=>RoomPan.revealHotspot('#hsAllowance'),left:()=>shiftView(-1),right:()=>shiftView(1),jump:()=>{
    const progress=room.scrollLeft/Math.max(1,room.scrollWidth-room.clientWidth);
    RoomPan.revealHotspot(progress>=.8?'#hsIntrigue':progress<.30?'#hsOut':'#hsRest');
  }
});
panes['来客']=()=>{
  const guest=pendingVisitor();
  if(!guest)return empty('门外没有人在等。');
  return speechHead(guest.id,guest.reason)+para('本旬可在住处相见。若不便待客，也可以回绝。','note')+
    group(cmd('请进来','caller',['admit'],'',{cls:'ink-act accent'}),cmd('回话，今日不便','caller',['decline'],'',{close:true}));
};
panes['传膳']=()=>{
  const menu=mealMenu();
  return cap(menu.theme,'本旬余 '+mealLeft()+' 餐')+stack(menu.dishes.map((d,i)=>
    cmd(d.name,'meal',[i],d.cost+' 两 · 精力 '+Math.min(100-state.energy,paceDelta(mealGainOf(d,i))),
    {disabled:!mealLeft()||state.energy>=100||state.protagonist.silver<d.cost})));
};
function nightMessage(s){
  const p=chamberIntelCurrent(s),chief=chamberChief(s);
  if(!chief)return '';
  if(!p)return s.chamberIntel?.told?cap('御前消息',actorName(chief))+
    para('可往内务府拜访。好感 '+affinity(chief)+' / '+CHAMBER_INTEL.chiefBond,'note'):'';
  const message=p.kind==='npc'?'帝原定今夜召'+actorName(p.target)+'。':p.kind==='me'?'帝原定今夜召你。':'帝今夜暂不召人。';
  const intro=cap('御前消息',actorName(chief))+para(message);
  if(p.status==='attempted')return intro+para('帖子已托人捎去，等今晚的消息。','note');
  if(p.status==='passed')return intro+para('你已回话，这一旬照旧。','note');
  if(p.kind!=='npc')return intro;
  const fee=CHAMBER_INTEL.cost;
  return intro+group(chamberIntelCanAct(s)&&cmd('托人改递自己的帖子','intercept',[],effort(fee),{disabled:s.energy<fee}),
    cmd('照旧，不必递话','passNote'));
}
function nightPlan(){
  const s=state,n=nightIntentStatus(),intent=n.mode||'wait',fee=NIGHT_PETITION_COST;
  const access=s.protagonist.silver>=fee.silver;
  const pick=(mode,label,hint,off)=>cmd(label,'intent',[mode],hint,{disabled:!!off||intent===mode,pressed:intent===mode});
  return cap('今夜打算',n.incense?'已点承恩香':n.submitted?(n.paid?'已打点':'已递帖'):'')+
    stack(pick('strive','争宠',n.submitted?'已递帖':effort(fee.energy,access?fee.silver:0),n.strive),pick('wait','候着','',n.issue),pick('avoid','避宠','',n.issue))+
    ((n.issue||n.strive)?para(n.issue||n.strive,'note'):'')+
    nightMessage(s);
}
panes['歇下']=()=>{
  const s=state,reminders=[];
  if(pendingVisitor(s))reminders.push(actorName(pendingVisitor(s).id)+'的来帖尚未答复，入夜便会撤回。');
  if(xunVitalityEnergyPenalty(s)>=40&&s.hospital.treated!==s.turn)reminders.push(restAdvice(s));
  for(const {text} of childNotices(s))reminders.push(text);
  if(allowanceDue())reminders.push('本月还未领份例');
  if(feastPending())reminders.push(festivalOf(s.time).name+'尚未出席'+(feastJob()?.host===FEAST_ME?'，这次由你承办':''));
  if(feastRenewal())reminders.push('若想留任掌宴，歇下前须在宫务答复。');
  for(const x of s.appointments)if(x.status==='booked'&&x.due===s.turn)reminders.push('与'+actorName(x.actor)+'约在'+moveLabel(x.place));
  for(const id of Romance.directory(s))if(privateAppointment(s,id))reminders.push('今日与'+actorName(id)+'有约');
  for(const v of currentViews(s))if(v.due===s.turn+1&&!v.finish)reminders.push(OFFENCES[v.topic].title+'即将审结');
  return cap('入夜前',fmtTime())+reminders.map(t=>para(t,'note')).join('')+
    group(allowanceDue()&&cmd('领取份例','allowance'),feastPending()&&cmd('入席','feast'))+
    nightPlan()+cmd('歇下 · '+fmtTime(advanceTime(s.time,requestedFastPace(s))),'rest',[],'',{cls:'ink-act accent'});
};
panes['大事记']=(active='近来')=>{
  const s=state;
  return sections('大事记',['近来','旬报','曾经说过的话'],active)+(active==='旬报'?(s.reports.map(r=>
    cap(r.time)+r.entries.map(x=>tag(x.source)+para(x.text)).join('')).join('')||empty('尚无旬报。')):
    active==='近来'?[...s.chronicle].reverse().map(x=>entryRow(x.text,x.time,null,'')).join(''):
    [...s.emperor.memories].reverse().map(m=>entryRow(m.text,m.xun||'',null,m.open?'待续':m.type)).join('')||empty('尚未说过话。'));
};
