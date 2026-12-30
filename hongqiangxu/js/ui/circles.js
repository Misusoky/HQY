'use strict';
// 只展示对方说过的话，以及玩家自己这一系现有的正式名册。说过的话保留当时日期。
function heardCircle(v){
  if(!v)return '尚未向本人问过。';
  return v.time+' · '+v.source+'\n'+(!v.circle?'当时未入系':v.leader===v.id?'当时领着'+v.circle:'当时在'+v.circle+'办事');
}
function circleNotice(){
  const s=state,b=s.circles,r=b.invitation||b.pending;
  if(!r)return '';
  return openPane((b.invitation?'答复帖子 · ':'候回信 · ')+actorName(r.id),'宫谱',['派系'],
    b.invitation?r.until===s.turn?'本旬为限':'余 '+(r.until-s.turn)+' 旬':relativeTurn(r.due)+'回信');
}
function circleMail(){
  const s=state,b=s.circles,r=b.invitation||b.pending;
  if(!r)return '';
  const id=r.id,name=actorName(id),mine=CourtCircles.own(s);
  if(!b.invitation)return cap('等她回话',relativeTurn(r.due))+para('你向'+name+'提议'+(r.key==='found'?'一起自立一系':circleSubject(r))+'。');
  const subject=r.key==='join'?name+'邀你加入'+r.from+'。':r.key==='found'?name+'愿意与你自立一系，由'+(r.lead==='player'?'你':name)+'领头。':
    name+'想来'+(mine?.name||r.into)+'办事。';
  return cap('等你答复',s.turn===r.until?'本旬为限':'余 '+(r.until-s.turn)+' 旬')+
    speechHead(id,personBond(id))+para(subject)+(s.at==='home'&&!s.scene?
      group(cmd('应下这桩事','circleReply',['accept',r.no]),cmd('写信婉辞','circleReply',['decline',r.no])):
      para('回住处后，在宫谱里答复。','note'));
}
function circleRoll(){
  const s=state,b=s.circles,f=CourtCircles.own(s),own=f?CourtCircles.seats(s,f).filter(id=>id!=='player'):[];
  const noted=Object.values(b.heard).filter(v=>!own.includes(v.id)&&inCourt(v.id,s)).sort((a,b)=>b.turn-a.turn);
  const log=b.log.slice(0,10);
  let out=circleMail();
  if(f){
    const leave=f.player?'解散这一系':'辞去本系差事';
    out+=cap(f.name,f.player?'由你领头':actorName(CourtCircles.head(s,f))+'领头')+
      facts(['实力',factionPowerOf(f,s)],['人数',own.length+1],['空席',CIRCLE_RULE.seats-f.members.length])+
      para('实力按同系各人的忌惮合计。若低于五十，或领头的人降至嫔以下，这一系便会散去。','note')+
      peopleList(own)+(s.at==='home'&&!s.scene?action(leave,()=>confirmBox(leave,
        '同系的照应和未办妥的引荐会结束。私下与人约定的互保仍然算数。',()=>UI.run('leaveCircle',[f.name]),'落款'),{tag:'resign-circle'}):'');
  }else{
    out+=cap('各宫往来')+para('还未入系。拜访妃嫔时可以问起各宫的差事，若与领头的人相熟，也可以托她引见。');
  }
  if(b.audience)out+=cap('御前引荐',relativeTurn(b.audience.due))+para('帝答应见'+actorName(b.audience.id)+'。');
  if(noted.length)out+=cap('往来旧录')+noted.map(v=>entryRow(actorName(v.id),heardCircle(v),
    ()=>UI.openSheet('人物',v.id),'›',faceMark(v.id),{tag:'circle-person'})).join('');
  if(log.length)out+=cap('近日往来')+log.map(v=>para(v.time+'　'+v.text)).join('');
  return out;
}
panes['各宫往来']=id=>{
  const s=state,c=CourtCircles,r=CIRCLE_RULE,n=c.describe(s,id),route=c.entry(s,id);
  const ask=c.issue(s,id,'ask');
  let out=speechHead(id,personBond(id))+para(heardCircle(n))+
    cmd('问她平日跟哪一宫办差','interact',['circle','ask'],ask||effort(r.ask),{disabled:!!ask});
  if(!route)return out+circleMail();
  const block=c.issue(s,id,route.key);
  out+=cap('商量今后的事')+cmd(route.label,'interact',['circle',route.key],block||effort(r.offer),{disabled:!!block});
  if(route.key==='join')out+=para('位份不能高过领头的人。她与你的交情占六成，相识的同系人占四成。合计至少四十，信任至少八。','note');
  else if(route.key==='found')out+=para('自立须有一人位至嫔。你的忌惮须超过五十，对方的好感至少四十，信任至少八。','note');
  else out+=para('邀人共事须有空席。若她另有承诺，未必肯走。','note');
  return out+circleMail();
};
panes['御前引荐']=()=>{
  const s=state,b=s.circles,ids=CourtCircles.names(s);
  if(b.audience)return para('已约好下旬见'+actorName(b.audience.id)+'。');
  if(b.nextIntro>s.turn)return para(relativeTurn(b.nextIntro)+'再向帝提起。');
  if(!ids.length)return empty('暂时没有合适的人选。');
  return cap('今日愿意为谁说话')+stack(ids.map(id=>cmd('请帝见一见'+actorName(id),'interact',['introduce',id],
    '宠爱 '+s.npcs[id].favor+'　忌惮 '+s.npcs[id].fear)));
};
