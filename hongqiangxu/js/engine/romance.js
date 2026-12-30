'use strict';
// 相识以班次为准。关系的凭证来自双方谈妥的事情，信任本身不能越过任何一步。
const PRIVATE_RULES={cost:10,letter:5,invite:5,limit:14,maxWait:12,evidence:2,warning:2,exposure:.25};
function partner(id,s=state){
  const p=Romance.person(s,id),reason=Romance.contactReason(s,id);
  requireGame(p&&!reason&&!p.boundary&&!['ended','apart'].includes(p.stage),reason||'这段往来已经结束。');
  return p;
}
function privateAppointment(s,id){
  const b=Romance.person(s,id)?.date;
  return b?.status==='booked'&&b.serial===xunSerial(s.time)?b:null;
}
function dutyHere(s,id,place=s.at){
  if(!Romance.isId(id)||Romance.contactReason(s,id))return '';
  const p=Romance.person(s,id);
  if(p.boundary||['ended','apart'].includes(p.stage)||p.lastTurn===s.turn)return '';
  const b=privateAppointment(s,id);
  if(!b&&(p.hurt||!privateStory(s,id,place))&&s.turn-(s.events['old.'+id]?.turn??-20)<2)return '';
  if(b)return b.place===place?'应约相见':'';
  return Romance.assignment(s,id,place);
}
function nextPrivateDate(id,s=state){
  let calendar=s.time;
  for(let i=1;i<=PRIVATE_RULES.maxWait;i++){
    calendar=advanceTime(calendar,requestedFastPace(s));
    const serial=xunSerial(calendar),venue=Romance.venueAt(s,id,serial);
    if(venue)return {turn:s.turn+i,serial,time:fmtTime(calendar),place:Romance.placeOf(venue)};
  }
  return null;
}
function privateReady(id,s=state){
  const p=Romance.person(s,id);
  return p.first&&p.stage!=='known'&&!p.boundary&&p.date?.status!=='booked'&&!Romance.contactReason(s,id);
}
function romanceNote(s,p,title,text){
  s.mail.unshift({from:p.id,title,text,time:fmtTime()});
  s.mail=s.mail.slice(0,36);
}
commands.privatePost=(id,kind)=>{
  atPlace('home');
  const s=state,p=partner(id),a=Romance.cast[id];
  requireGame(p.first&&['invite','letter','rescind'].includes(kind));
  if(kind==='rescind'){
    requireGame(p.date?.status==='booked');
    p.date.status='cancelled';p.rev++;note('约帖已撤回。');return;
  }
  if(kind==='invite'){
    requireGame(privateReady(id),'相熟之后才便私下相邀。');
    const date=nextPrivateDate(id);
    requireGame(date,'这几旬轮值未定。');
    once('privateInvite/'+id);spend(PRIVATE_RULES.invite);
    if(p.hurt||(p.trust||0)<0){
      p.inviteDeclined=s.turn;note(a.role==='guard'?'他托人回话，不敢因私事离开值所。':'他回帖辞谢，不愿在此时私下见面。');
      return;
    }
    p.date={...date,status:'booked',requested:s.turn,stage:p.stage};
    note('回帖约在'+date.time+'，'+Romance.places[date.place]+'相见。');
  }else{
    requireGame(!p.letter,'还在等上一封信的回音。');
    once('privateMail/'+id,2);spend(PRIVATE_RULES.letter);
    p.letter={turn:s.turn,due:s.turn+1,repair:!!p.hurt,stage:p.stage};
    note(p.hurt?'你在信里提起失约的事，向他道了歉。':'信已托人送出，尚无回音。');
  }
  p.rev++;
};
function privateStory(s,id,place=s.at){
  const p=Romance.person(s,id);
  return candidates('private',id,s).find(d=>(!d.date||privateAppointment(s,id)?.place===place)&&(!d.stageIn||d.stageIn.includes(p.stage)));
}
commands.romance=(id,choice='talk')=>{
  const s=state,p=partner(id),duty=dutyHere(s,id),slot=privateAppointment(s,id);
  requireGame(!!duty,'此时他不在这里。');
  const a=Romance.cast[id];
  const d=p.hurt?null:privateStory(s,id);
  requireGame(['talk','farewell'].includes(choice));
  if(choice==='farewell'){
    requireGame(['mutual','secret','confidant'].includes(p.stage));
    spend(Romance.cost(s,id));
    p.stage='ended';p.boundary={turn:s.turn,kind:'end'};p.lastTurn=s.turn;
    p.memories.push({place:s.at,step:'end',action:'当面告别',reply:PARTING[id],turn:s.turn});
    if(p.date)p.date.status='cancelled';delete p.letter;p.rev++;
    setScene('event','作别',id,'>往后不必再为我留出时辰了。|'+PARTING[id]);return;
  }
  spend(Romance.cost(s,id));
  const q=d?d:Stories.get('old.'+id);
  requireGame(q&&eligible(q,s,id),'这句话已经说过了。');
  const first=!p.first;
  if(first){p.first={turn:s.turn,place:s.at,duty,time:fmtTime()};p.known=['origin'];p.trust=0}
  p.visits++;p.rev++;p.lastTurn=s.turn;
  if(slot){slot.status='kept';p.kept=(p.kept||0)+1}
  p.meetings.push({turn:s.turn,place:s.at,duty,appointment:!!slot,time:fmtTime()});
  present(q,'romance',id,{appointment:!!slot});
  if(first)s.scene.lines.unshift({who:'',text:'你在'+Romance.places[s.at]+'见到'+a.rank+p.name+'。他今日在这里'+duty+'。'});
};
function recordPrivateChoice(q,action,lines,fx){
  const s=state,p=partner(q.actor),id=p.id,step=fx.step||'talk';
  const before=p.stage;
  const when={
    friend:['known','friend'],confidant:['friend','confidant','mutual'],mutual:['confidant'],secret:['mutual'],
    part:['secret','mutual'],vow:['secret'],end:['known','friend','confidant','mutual','secret']
  };
  if(when[step])requireGame(when[step].includes(before));
  if(['friend','confidant','mutual','secret'].includes(step))p.stage=step;
  if(step==='part'||step==='end'){
    p.stage=step==='part'?'apart':'ended';p.boundary={turn:s.turn,kind:step};delete p.letter;
    if(p.date?.status==='booked')p.date.status='cancelled';
  }
  if(step==='vow'){requireGame(q.appointment);p.vowed=true}
  if(fx.platonic)p.platonic=true;
  p.trust=within((p.trust||0)+(fx.confide||0),-20,40);
  if(fx.discover&&!p.known.includes(fx.discover))p.known.push(fx.discover);
  const row={place:s.at,step:step==='vow'?'talk':step,action,reply:lines.map(x=>x.text).join(''),turn:s.turn,time:fmtTime(),story:q.story,appointment:q.appointment};
  p.memories.push(row);p.rev++;
  if(step==='secret'||step==='mutual'||q.appointment&&p.stage==='secret')privateTrace(s,id,row,'会面');
  if(p.stage!==before)note(Romance.labels[p.stage]+' · '+p.name);
}
function privateTrace(s,id,row,type){
  const p=Romance.person(s,id),a=Romance.cast[id];
  if(!p.first||p.boundary)return;
  const risk=PRIVATE_RULES.exposure+(a.role==='guard'?.1:0)+(row.appointment?.15:0)+(s.protagonist.attributes.忌惮>60?.1:0);
  const seen=dice()<risk;
  if(!seen)return;
  const t={person:id,id:'r'+(++s.issueSeq),place:row.place,turn:s.turn,type,status:'seen',source:row.story};
  s.romance.traces.push(t);
  const open=s.romance.traces.filter(r=>r.person===id&&r.status==='seen');
  if(open.length>=PRIVATE_RULES.evidence){
    t.status='question';t.due=s.turn+PRIVATE_RULES.warning;
    for(const old of open.slice(0,-1))old.status='filed';
    note('有人把两次私下来往报了上去。两旬内可往内务府说明。');
  }else note(type==='会面'?'来往时有宫人路过，看到了你们。':'送信人回话，有人看见了信封上的名字。');
}
commands.explain=(key,way)=>{
  atPlace('palaceOffice');
  const s=state,t=s.romance.traces.find(t=>t.id===key&&t.status==='question');
  requireGame(t&&t.due>s.turn&&['record','admit'].includes(way));
  const p=Romance.person(s,t.person);
  if(way==='record'){
    requireGame(p.meetings.some(x=>!x.appointment),'没有可核对的值事记录。');
    spend(12);t.status='answered';t.fact=p.meetings.find(x=>!x.appointment).duty;
    note('你交上了他当差的记录。内务府只确认了值勤的那次见面，嘱咐你们避嫌。');
    p.suspendedUntil=s.turn+2;
    if(p.date?.status==='booked'&&p.date.serial<=xunSerial(s.time)+2){p.date.status='cancelled';note('为避嫌，近两旬的约帖已撤回。')}
  }else{
    spend(5);changeRelation('皇帝',-3);
    t.status='admitted';note('你承认曾在当差之外有来往，请求免究传话的人。');
  }
};
hooks.turn.push(s=>{
  if(!s.romance)return;
  for(const id of Romance.directory(s)){
    const p=Romance.person(s,id),date=p.date,letter=p.letter;
    if(date?.status==='booked'){
      if(date.serial<xunSerial(s.time)){
        date.status='missed';p.hurt=true;p.trust-=2;
        brief('错过了与'+p.name+'的约定。','','私帖');
      }else if(date.serial===xunSerial(s.time)){
        if(Romance.contactReason(s,id)||p.boundary||p.trust<0||!p.lastCancellation&&dice()<.08){
          date.status='broken';p.lastCancellation=s.turn;
          brief(p.name+'不能赴约，来帖请你不必等候。','','私帖');
        }else brief('你与'+p.name+'约在'+Romance.places[date.place]+'，本旬可往。','','私帖');
      }
    }
    if(letter?.due<=s.turn){
      delete p.letter;
      if(Romance.contactReason(s,id)||p.boundary){brief('寄给'+p.name+'的信未能送达。');continue}
      const text=letter.repair?REPAIR_LETTERS[id]:PRIVATE_LETTERS[id][p.stage==='secret'?1:0];
      if(letter.repair){p.hurt=false;p.trust=Math.max(0,p.trust+2)}
      romanceNote(s,p,'私信',text);
      p.memories.push({place:'letter',step:'talk',turn:s.turn,action:letter.repair?'解释失约':'问候',reply:text,time:fmtTime()});
      brief(p.name+'有回信，已收在书匣。','','私信');
    }
  }
  for(const t of s.romance.traces.filter(t=>t.status==='question'&&t.due<=s.turn)){
    t.status='sanction';
    const p=Romance.person(s,t.person);p.suspendedUntil=s.turn+5;
    changeRelation('皇帝',-12);
    s.courtCrisis={effect:{kind:'charge',until:s.turn+2}};
    if(p.date?.status==='booked')p.date.status='cancelled';
    brief('私下来往未曾说明，你被禁足两旬。'+p.name+'五旬内不得相见。');
    s.at='home';
  }
});
