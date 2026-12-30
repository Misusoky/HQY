'use strict';
// 宫谱的三种来源分别是当面认识、亲闻的往来和公开名册。宫人私下的记事簿不在这里读取。
function speechHead(id,sub=''){
  const n=state.npcs[id],who=actorName(id);
  let name=who;
  if(n?.realName&&n.realName!==name&&(n.met||id==='皇帝'))name+='　'+n.realName;
  return entryRow(name,sub||[n?.rank,n?.residence].filter(Boolean).join(' · '),null,'',faceMark(id,'close-face'));
}
function personBond(id){
  const n=state.npcs[id];
  if(id==='皇帝')return '宠爱 '+mlFavor(state)+'　知心 '+mlIntimacy(state);
  return n?.met||affinity(id)?'好感 '+affinity(id)+'　信任 '+(n?.trust||0):'未曾相识';
}
function peopleList(ids,visit=false){
  return ids.map(id=>{
    const n=state.npcs[id],here=meetingPlace(id);
    const tip=visit?(hereToday('meet/'+id)?'已见':!here?'谢客':effort(meetingCost(id))):n.allied?'盟友':n.servant?n.servant.job:'›';
    return entryRow(actorName(id),[(n.residence||n.rank),personBond(id)].join('\n'),
      ()=>UI.openSheet(visit?'拜访':'人物',id),tip,faceMark(id),{tag:visit?'see-npc':'npc'});
  }).join('');
}
function courtList(){
  return consorts().sort((a,b)=>rankScoreOf(state.npcs[b].rank)-rankScoreOf(state.npcs[a].rank));
}
panes['六宫']=()=>{
  UI.label('往各宫拜访');
  const main=state.world.mainConsort;
  return (main&&inCourt(main)?para('你住在'+state.world.residence+'，主位是'+actorName(main)+'。','note'):'')+
    peopleList(courtList(),true);
};
panes['拜访']=id=>{
  const s=state,n=s.npcs[id],place=meetingPlace(id),cost=meetingCost(id),met=hereToday('meet/'+id);
  const stories=candidates('visit',id).filter(d=>d.chain);
  UI.label(n.met?'拜访':'递帖求见');
  return speechHead(id)+para(personBond(id),'note')+
    (!place?para('眼下不见客。'):met?para('这一旬已经见过了，下旬再来。'):
      s.at!==place?para('可往'+moveLabel(place)+'求见。'):
      stack(cmd(id==='皇帝'||id==='太后'?'上前请安':n.servant?'唤到近前':'先问声好','visit',[id],effort(cost),{cls:'ink-act accent'}),
        stories.map(d=>cmd(d.title,'visit',[id,d.id],effort(cost)))))+
    (n.known?openPane('查看宫谱','人物',[id]):'')+teacherOptions(id);
};
function canPerform(q){
  return !hereToday(q.mode==='feast'?'festTalent':'perform/'+q.actor)&&ART_SKILLS.some(k=>skillNumber(k)>0&&!skillRestriction(state,k));
}
const converse=(text,act,...args)=>cmd(text,'interact',[act,...args]);
function onVisit(text,key,verb,hint='',wait=1,args=[]){
  const taken=hereToday(key,wait);
  return cmd(text,'interact',[verb,...args],taken?(wait===1?'本旬已办':'过些时日再说'):hint,{disabled:taken});
}
panes['相见']=()=>{
  const s=state,q=s.scene,id=q.actor,n=s.npcs[id],chief=n.part==='queen'||id==='皇帝';
  const offer=hereToday('gift/'+id),canAsk=inCourt(id)||id==='皇帝';
  UI.label('与'+actorName(id)+'说话');
  return speechHead(id,personBond(id))+
    group(onVisit('留心喜好','see/'+id,'observe',effort(5)),
      openPane('拿出礼物','赠礼',[],offer?'本旬已送':''),
      canPerform(q)&&openPane('献艺','献艺',[],effort(focusEnergyCost('献艺'))),
      !hereToday('chess/'+id)&&openPane('对弈','对弈',[],effort(focusEnergyCost('对弈'))),
      canAsk&&!s.appointments.some(r=>r.actor===id&&r.status==='booked')&&openPane('约在下旬','相邀',[],effort(SOCIAL.invite),{disabled:hereToday('askDate/'+id,2)}),
      chief&&!auditAuthority()&&!courtDetained(s)&&onVisit('请领核查之权','askOffice','office','',3),
      id==='皇帝'&&!hasPalacePass(s)&&cmd('求赐出宫腰牌','interact',['pass'],mlFavor(s)<=50?'宠爱须过五十':'',{disabled:!palacePetition(s).eligible}),
      n.servant&&openPane('赏银与委托','托付',[id]),
      id===s.chief&&openPane('赏银','御前赏银'),
      inCourt(id)&&openPane('谈彼此的立场','表态',[id]),
      inCourt(id)&&openPane('请她相助','请援',[id]),
      inCourt(id)&&openPane('替人说项','说项',[id]),
      inCourt(id)&&(q.mist?q.mist.length<3:s.inventory.some(it=>it.name==='迷魂香')&&!hereToday('mist/'+id))&&openPane(q.mist?'接着问话':'取出迷魂香','问话'),
      openPane('翻看往来','人物',[id,'往来']))+
    cmd('告辞','leave');
};
panes['赠礼']=()=>{
  const s=state,id=s.scene.actor,n=s.npcs[id],gift=hereToday('gift/'+id),recover=hereToday('recover/'+id);
  const items=s.inventory.filter(it=>giftAllowed(it)&&Keepsakes.canMove(s,it)),knot=s.inventory.find(g=>g.name==='同心结'&&g.src==='商城购入');
  const held=n.inventory?.filter(it=>it.pieceId&&Keepsakes.canMove(s,it,id))||[];
  return para('当面只送一份。对方推辞，原物就带回来。','note')+
    (knot&&!hereToday('instant')&&affinity(id)<100?converse('赠同心结','knot',knot.uid):'')+
    (gift?empty('这回已经递过一份礼了。'):items.length?stack(items.map(it=>{
      const giver=Keepsakes.lookup(s,it)?.origin?.npc,from=giver===id?'原物奉还':it.quality||it.src||'';
      return cmd(it.name,'interact',['offer',it.uid],from);
    })):empty('行囊里没有可赠的物件。'))+
    (held.length&&!recover?cap('请对方交还信物')+group(held.map(it=>converse(it.name,'recover',it.pieceId))):'');
};
function silverChoices(id){
  const s=state,n=s.npcs[id],taken=(n.servant||n).lastRewardTurn===s.turn||affinity(id)>=100;
  return cap('赏银','现有 '+s.protagonist.silver+' 两')+
    group([...TIP_SILVER.keys()].map(coin=>cmd('赏'+toCN(coin)+'两','interact',['silver',coin],'',{disabled:taken||s.protagonist.silver<coin})));
}
panes['御前赏银']=()=>speechHead(state.chief,personBond(state.chief))+silverChoices(state.chief);
panes['托付']=id=>{
  const s=state;
  return silverChoices(id)+
    cap('打听近况')+(s.jobs.some(j=>j.helper===id&&j.status==='pending')||hereToday('job/'+id)?
      para('等这趟差事有了回音再问。'):para('下旬带回新消息才付二两。','note')+
      group(courtList().map(key=>cmd(actorName(key),'interact',['job',key],effort(SOCIAL.duty)))));
};
panes['相邀']=()=>stack(Object.entries(MEETING_PLACES).map(([k,where])=>cmd('约在'+(k==='home'?'我的住处':where),'interact',['invite',k],effort(SOCIAL.invite))));
panes['表态']=id=>{
  const n=state.npcs[id],side='side/'+id;
  const act=(text,t)=>onVisit(text,side,'stance',effort(5),1,[t]);
  return speechHead(id,personBond(id))+stack(n.allied?act('从今往后，各自照料各自的事','break'):act('若遇人诬攀，咱们替彼此作证','join'),
    (affinity(id)<0||n.trust<0)&&act('前些日子得罪了你，今日来赔个不是','apology'),
    ...Object.entries(OFFENCES).map(([k,t])=>onVisit('责问她为何独占'+t.resource,side,'stance',effort(5),1,['offend',k])));
};
panes['说项']=(id,peer)=>{
  const rows=PalaceBonds.known(state).filter(x=>x.a===id||x.b===id);
  const busy=hereToday('counsel/'+id,Counsel.interval);
  const head=para('从亲见或听说的事谈起。她也许当面推辞，或答应后又改了主意。若肯考虑，两旬内到书匣看回音。','note');
  if(!peer)return head+(rows.map(r=>{
    const other=Counsel.other(r,id);
    return entryRow(actorName(other),r.tag+' · '+r.events[0].text,()=>UI.openSheet('说项',id,other),'›',faceMark(other));
  }).join('')||empty('你还没听说她与谁有来往。可向当值的人查探，或等到听说一件事再开口。'));
  const pair=rows.find(r=>Counsel.other(r,id)===peer);
  if(!pair)return empty('眼下不宜谈这件事。');
  return cap('谈起'+actorName(peer))+para(pair.events[0].text)+head+
    stack(counselOptions(id,peer).map(k=>cmd(PETITION_TALK[k].offer,'interact',['counsel',k,peer],
      busy?'过几旬再说':effort(Counsel.cost),{disabled:busy})));
};
panes['请援']=id=>{
  const files=[...currentViews().filter(v=>!v.finish),...state.plans.filter(v=>v.status==='draft')].filter(v=>v.target!==id&&v.by!==id);
  return para('请她具名复核原件。若有顾虑，她也可中途撤回。','note')+
    (files.length?stack(files.map(v=>{
      const signed=v.aides.includes(id);
      return cmd(actorName(v.target)+'的'+OFFENCES[v.topic].book,'interact',['sign',v.id],signed?'已应允':effort(SOCIAL.aid),
        {disabled:signed||hereToday('pledge/'+v.id+'/'+id,3)});
    })):empty('还没有需要她出面的事。'));
};
panes['献艺']=()=>{
  const pieces=state.repertoire?.filter(x=>['琴','歌','舞'].includes(x.skill)&&skillNumber(x.skill)>0&&!skillRestriction(state,x.skill))||[];
  return cap('即席献艺',effort(focusEnergyCost('献艺')))+group(ART_SKILLS.filter(k=>skillNumber(k)>0&&!skillRestriction(state,k)).map(k=>
    cmd(CR_SKILLNAME[k]||k,'interact',['perform',k],'造诣 '+skillNumber(k))))+
    (pieces.length?cap('平日所习')+stack(pieces.map(x=>cmd(x.name,'interact',['perform',x.skill,x.id],x.quality+' · 熟习 '+x.mastery))):'');
};
panes['对弈']=()=>cap('请对方下盘棋',effort(focusEnergyCost('对弈')))+
  stack(converse('随手落子','chess'),(state.repertoire||[]).filter(x=>x.skill==='棋').map(x=>cmd(x.name,'interact',['chess',x.id],x.quality+' · 熟习 '+x.mastery)));


panes['宫谱']=(tab='内廷')=>{
  const s=state,buttons=sections('宫谱',['内廷','宫人','故交','关系网'],tab);
  if(tab==='关系网')return buttons+panes['关系网']();
  if(tab==='故交'){
    const friends=Romance.directory(s);
    return buttons+(friends.length?friends.map(id=>{
      const a=Romance.person(s,id);
      return entryRow(a.name,a.rank+' · '+Romance.labels[a.stage],()=>UI.openSheet('故交',id),
        privateAppointment(s,id)?'今日有约':'›',faceMark(id));
    }).join(''):empty('御花园、曲水亭常有宗室奉召入苑，马球场和宫门也有宿卫轮值。'));
  }
  const known=Object.keys(s.npcs).filter(id=>s.npcs[id].known);
  if(tab==='宫人'){
    const staff=known.filter(id=>!['皇帝','太后'].includes(id)&&!s.npcs[id].part&&s.npcs[id].rank!=='皇嗣');
    return buttons+peopleList(staff)+group(openPane('当值簿','内侍与宫女'));
  }
  const former=known.filter(id=>s.npcs[id].part&&!inCourt(id));
  return buttons+peopleList(known.filter(id=>id==='皇帝'||id==='太后'))+
    cap('六宫',consorts().length+' 人')+peopleList(courtList())+
    (former.length?cap('旧录')+peopleList(former):'')+group(openPane('查看皇嗣','皇嗣'),openPane('书匣','书信'),openPane('家书','家书'),openPane('宫外故交','宫外故交'));
};
panes['人物']=(id,tab='小传')=>{
  const s=state,n=s.npcs[id],exit=npcStoryExit(s,id),met=n.met;
  UI.label(actorName(id));
  const tabs=sections('人物',['小传','往来','见闻'],tab,[id]);
  let content=speechHead(id,personBond(id))+tabs;
  if(tab==='往来'){
    const m=[...(n.memories||[])].reverse();
    return content+(m.map(r=>entryRow(r.text,r.xun,null,'')).join('')||empty('还没有记下往来。'))+
      cap('交情')+tag(n.allied?'盟约尚在':affinity(id)<0?'有隙':affinity(id)>=40?'亲近':met?'相识':'听说')+
      (n.favorsOwed?tag('欠陪练人情 '+n.favorsOwed):'')+(n.keptDate?tag('曾经赴约','good'):'')+
      (s.at==='home'&&!s.scene&&met&&meetingPlace(id)?group(openPane('寄信','写信',[id])):'');
  }
  if(tab==='见闻'){
    const a=PalaceBonds.known(s,id),saw=[...(n.sightings||[])].reverse();
    return content+(a.length?a.map(r=>entryRow(actorName(r.a===id?r.b:r.a),r.tag,()=>UI.openSheet('两人往来',r.a,r.b))).join(''):'')+
      (saw.map(r=>entryRow(r.text,r.source+' · '+r.time,null,'')).join('')||empty('暂无新消息。'));
  }
  const known=knownNpcTastes(s,id),friends=s.heirs.filter(h=>h.mother===id),sv=n.servant;
  const detail=exit||n.residence||(meetingPlace(id)?moveLabel(meetingPlace(id)):'');
  const pos=n.rank+(n.part&&n.authority>0?' · 主位':'');
  const traits=id==='皇帝'?s.world.emperor.traits:n.profile?.traits?.join('、');
  content+=facts(['年纪',n.age&&n.age+'岁'],['身份',pos],['住处',detail],sv&&['当值',sv.job],
    n.part&&['宠爱',n.favor],n.part&&['忌惮',n.fear],n.part&&['声望',n.repute],n.part&&['宫权',n.authority],
    sv&&['专长',sv.skill],['子女',friends.map(h=>h.name).join('、')])+
    (traits?tag(traits):'')+(n.allied?tag('盟友','good'):'')+(exit?tag(exit,'warn'):'');
  const origin=n.house||sv?.origin||id==='太后'&&s.world.dowager?.family;
  if(origin)content+=para(origin);
  if(met){
    const bio=n.bio||sv?.story;
    if(bio)content+=para(bio);
    if(n.goal&&(affinity(id)>=20||n.storyFinished))content+=cap('心愿')+para(n.goal);
    if(n.skills)content+=cap('所长')+Object.entries(n.skills).map(([k,v])=>tag(k+' '+v)).join('');
  }
  content+=cap('喜好')+(known.length?known.map(z=>tag(z.label+' · '+z.value,'good')).join(''):para('还未打听到。相见时可以留心。','note'));
  if(!s.scene&&meetingPlace(id)){
    const here=meetingPlace(id);
    content+=group(here===s.at?openPane('拜访','拜访',[id],effort(meetingCost(id))):null,
      met&&s.at==='home'&&openPane('写信','写信',[id]),inCourt(id)&&openPane('查看线索','查探',[id]));
    content+=teacherOptions(id)+medicineOptions(id);
    if(here!==s.at)content+=para('可在'+moveLabel(here)+'拜访。','note');
  }
  return content;
};
panes['关系网']=()=>{
  const s=state,own=consorts().filter(id=>s.npcs[id].allied),seen=PalaceBonds.known(s);
  return (own.length?cap('与你有约')+peopleList(own):'')+
    cap('亲见与听闻')+para('只记下自己听到或看见的事。旁人传的话未必当真。','note')+
    (seen.length?seen.map(r=>entryRow(actorName(r.a)+'、'+actorName(r.b),r.events[0].source+' · '+r.tag,
      ()=>UI.openSheet('两人往来',r.a,r.b),'›',faceMark(r.a))).join(''):empty('暂未听说各宫的往来。'));
};
panes['两人往来']=(a,b)=>{
  const r=PalaceBonds.known(state).find(r=>r.a===a&&r.b===b);
  return cap(actorName(a)+'、'+actorName(b),r?.tag)+
    (r?.events.map(e=>entryRow(e.text,e.source+' · '+relativeTurn(e.turn),null,'')).join('')||empty('这页已经收入旧档。'));
};
function relativeTurn(turn){
  const gap=state.turn-turn;
  return gap===0?'本旬':gap===1?'上旬':gap>0?gap+'旬前':gap===-1?'下旬':'还有'+(-gap)+'旬';
}
function socialCalendar(){
  const s=state,booked=s.appointments.filter(b=>b.status==='booked'),todo=s.jobs.filter(j=>j.status==='pending');
  const priv=Romance.directory(s).map(id=>Romance.person(s,id)).filter(p=>p.date?.status==='booked');
  return booked.map(b=>entryRow(actorName(b.actor)+' · '+moveLabel(b.place),relativeTurn(b.due),
    b.due===s.turn&&s.at===b.place?()=>UI.run('keepDate',[b.actor]):null,(s.at===b.place&&b.due===s.turn?'赴约\n'+effort(SOCIAL.company):'待赴约'),faceMark(b.actor))).join('')+
    priv.map(p=>entryRow(p.name+' · '+moveLabel(p.date.place),p.date.time,()=>UI.openSheet('故交',p.id),'私帖',faceMark(p.id))).join('')+
    (s.dialogueReceipts||[]).filter(pendingCounsel).map(r=>entryRow(actorName(r.npc)+' · '+r.action+' · '+actorName(r.target),relativeTurn(r.due)+'前回话',null,'待回信')).join('')+
    todo.map(j=>entryRow(actorName(j.helper)+'打听'+actorName(j.target)+'的近况',relativeTurn(j.due)+'交差，办妥后付二两。',null,'已托付')).join('');
}
panes['书信']=(tab='来信')=>{
  const s=state,head=sections('书信',['来信','寄信','邀约','去信'],tab);
  if(tab==='来信')return head+(s.mail.map(x=>cap(actorName(x.from)+' · '+x.title,x.time)+para(x.text)).join('')||empty('书匣里还没有来信。'));
  if(tab==='邀约')return head+(socialCalendar()||empty('眼下没有需要赴的约。'))+
    cap('往来记录')+s.appointments.filter(b=>b.status!=='booked').map(b=>entryRow(actorName(b.actor),moveLabel(b.place)+' · '+relativeTurn(b.due),null,
      ({missed:'失约',broken:'对方未至',kept:'赴约',cancelled:'已撤回'})[b.status]||'取消')).join('')+
    s.jobs.filter(j=>j.status!=='pending').map(j=>entryRow(actorName(j.helper)+' · '+j.title,actorName(j.target),null,j.status==='done'?'已办妥':'未办成')).join('');
  if(tab==='去信')return head+(s.letters.map(x=>entryRow('致'+actorName(x.actor),x.text,null,({unanswered:'未有回音',replied:'已回信',pending:'在途'})[x.status])).join('')||empty('尚无去信。'));
  const ids=Object.keys(s.npcs).filter(id=>s.npcs[id].met&&meetingPlace(id));
  return head+(s.at!=='home'?empty('回到住处再写信。'):
    ids.map(id=>entryRow(actorName(id),personBond(id),()=>UI.openSheet('写信',id),hereToday('letter/'+id,2)?'已寄':'›',faceMark(id))).join('')+
    Romance.directory(s).map(id=>entryRow(actorName(id),'私信与约帖',()=>UI.openSheet('故交',id),'›',faceMark(id))).join('')||empty('先结识几个人吧。'));
};
panes['写信']=id=>{
  const s=state,off=hereToday('letter/'+id,2);
  return speechHead(id,personBond(id))+(off?para('上一封刚发出去不久，过些日子再写。'):
    cap('写些什么',effort(SOCIAL.letter))+stack(Object.entries(LETTER_TOPICS).filter(([k])=>
      k==='ordinary'||k==='sorry'&&(affinity(id)<0||s.npcs[id].trust<0)||k==='gift'&&s.lastGift?.[id]).map(([k,text])=>
      cmd(word(text,id),'letter',[id,k]))));
};
function privateMeetButton(id){
  const s=state,p=Romance.person(s,id),cost=effort(Romance.cost(s,id));
  return group(cmd(privateAppointment(s,id)?'依约见面':p.first?'过去说话':'上前问候','romance',[id],cost,{cls:'ink-act accent'}),
    ['mutual','secret','confidant'].includes(p.stage)&&action('当面作别',()=>confirmBox('与'+p.name+'告别','以后不再私下来往，也无法重订旧约。',()=>UI.run('romance',[id,'farewell']),'就此作别'),{hint:cost}));
}
panes['遇见']=id=>{
  const s=state,p=Romance.person(s,id);
  UI.label(p.rank);
  return entryRow(p.first?p.name:p.rank,dutyHere(s,id),null,p.first?Romance.labels[p.stage]:'',faceMark(id,'close-face'))+
    privateMeetButton(id)+(p.first?openPane('看往来','故交',[id]):'');
};
panes['故交']=id=>{
  const s=state,p=Romance.person(s,id),v=Romance.cast[id],end=!!p.boundary,date=p.date?.status==='booked'?p.date:null,reason=Romance.contactReason(s,id);
  const places=['gate','garden','qushui','polo','temple','teahouse'].filter(k=>dutyHere(s,id,k));
  const next=!end&&privateReady(id)?nextPrivateDate(id):null;
  const title={origin:'来历',traits:'性情',goal:'心愿',ties:'故旧',stance:'顾虑'};
  UI.label(p.rank);
  return entryRow(p.name,Romance.age(s,p)+'岁 · '+p.residence,null,Romance.labels[p.stage],faceMark(id,'close-face'))+
    para('初见于'+p.first.time+'的'+moveLabel(p.first.place)+'。'+(end?'':p.hurt?'前次失约，还没来得及解释。':''),'note')+
    (date?cap('约帖')+para(date.time+'，'+moveLabel(date.place)+'。'):'')+
    (!end&&s.at==='home'&&!reason?group(date&&cmd('撤回约帖','privatePost',[id,'rescind']),
      next&&!hereToday('privateInvite/'+id)&&cmd('约在'+moveLabel(next.place),'privatePost',[id,'invite'],next.time+' · '+effort(PRIVATE_RULES.invite)),
      !p.letter&&!hereToday('privateMail/'+id,2)&&cmd(p.hurt?'致信致歉':'寄一封私信','privatePost',[id,'letter'],effort(PRIVATE_RULES.letter))):'')+
    (reason&&!end?para(reason,'note'):'')+(p.letter?tag('信在途中'):'')+
    (places.length?para('今日可在'+places.map(moveLabel).join('、')+'见他。','note'):'')+
    (dutyHere(s,id)?privateMeetButton(id):'')+
    p.known.filter(k=>title[k]&&v[k]).map(k=>cap(title[k])+para(v[k])).join('')+
    cap('说过的话','信任 '+p.trust)+[...p.memories].reverse().map(r=>entryRow(r.action,r.reply,null,r.time||relativeTurn(r.turn))).join('');
};
