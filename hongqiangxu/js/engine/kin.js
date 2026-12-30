'use strict';
// v522 的家资、书价、初次晋封贺礼及六旬间隔。每一局从人物档案建立真实亲眷。
const FAMILY_AID={
  平民:{label:'请亲眷捎些盘缠',silver:5},
  商贾:{label:'请家里筹银 · 30 两',silver:30},
  小吏:{label:'请熟识的书吏指点份例簿',lead:true,repeat:{label:'请家里捎些用银 · 8 两',silver:8}},
  官员:{label:'请家里寄来旧藏字帖',book:'s3',repeat:{label:'请家里捎些用银 · 15 两',silver:15}},
  勋贵:{label:'请家里捎些银两',silver:12},
  宗室:{label:'请族亲送一件礼物 · 白玉如意',gift:'白玉如意'},
  旧档:{label:'请家里捎些用银 · 10 两',silver:10}
};
// 同一出身的亲眷各有门路。空位表示该亲眷没有可托寻的谱册。
const FAMILY_BOOK_CONTACTS=[
  ['n1','s1'],
  ['n3',null,'s1'],
  ['y1','n1'],
  ['s1','n1'],
  ['q2','n1','s3'],
  ['s1',null,'z1'],
  ['n1','h1']
];
const FAMILY_PROMOTION_GIFTS={
  平民:{silver:5},
  商贾:{silver:25},
  小吏:{gift:'青竹笔筒'},
  官员:{silver:8},
  勋贵:{gift:'雕花银香盒'},
  宗室:{gift:'白玉双鱼佩'},
  旧档:{silver:12}
};
const FAMILY_LETTER_COST=5;
const FAMILY_AID_GAP=6;
function familyAidText(aid){
  if(aid.silver)return aid.silver+' 两银';
  if(aid.book)return libBook(aid.book).name;
  if(aid.gift)return aid.gift;
  return '份例簿的线索';
}
function deliverFamilyAid(aid,house){
  if(aid.silver)state.protagonist.silver=(Number(state.protagonist.silver)||0)+aid.silver;
  if(aid.book){
    const L=libState(state);
    if(!L.owned.includes(aid.book))L.owned.push(aid.book);
    if(!L.revealed.includes(aid.book))L.revealed.push(aid.book);
  }
  if(aid.gift)addToInventory([{name:aid.gift,src:'家里捎来',note:'亲眷相赠',usable:false,pawnable:true}]);
  if(aid.lead)house.lead=true;
  return familyAidText(aid);
}
function familyAid(h=state.familyHouse){
  const aid=FAMILY_AID[h.house]||FAMILY_AID.旧档;
  if(aid.lead&&h.lead)return aid.repeat;
  if(aid.book&&state.library?.owned?.includes(aid.book))return aid.repeat;
  return aid;
}

hooks.init.push(s=>{
  const family=s.familyId;
  s.familyHouse={house:CR_FAMILIES[family].k,people:HOUSEHOLD[family].map(([role,bio],i)=>
    ({role,bio,book:FAMILY_BOOK_CONTACTS[family][i],affection:30})),friends:{},mail:[],aidAt:0};
});
function kinMail(sender,text,source='家书'){
  const s=state,h=s.familyHouse;
  const row={sender,text,time:fmtTime(),turn:s.turn,source};
  h.mail.unshift(row);h.mail.length=Math.min(h.mail.length,30);
  return row;
}
function kinReady(s=state){return !!s.events['home.'+s.familyId+'.2']}
function familyAidCost(h){return h.aidCredit?0:FAMILY_LETTER_COST}
function familyContactBook(who,s=state){
  const person=Number.isInteger(who)&&s.familyHouse.people[who];
  return person?.book&&!s.library.owned.includes(person.book)?libBook(person.book):null;
}
function canContactHome(s=state){
  return !s.scene&&!s.mini&&!courtDetained(s)&&['home','family'].includes(s.at);
}
function kinCost(s=state){return s.at==='family'?OUTINGS.family.cost:10}
commands.familyStory=()=>{
  const s=state;
  requireGame(canContactHome());
  if(s.at==='home')return commands.idle('parents');
  const event=selectTale('parents',s.maid);
  requireGame(event);once('parents',2);spend(kinCost());
  present(event,'event',s.maid);
};
commands.contact=(index,action)=>{
  const s=state,h=s.familyHouse,person=entry(h.people,index);
  requireGame(canContactHome()&&['chat','aid','book'].includes(action));
  if(action==='chat'){
    once('homeChat/'+index,2);
    if(s.at==='family'){
      spend(OUTINGS.family.cost);
      const text=KIN_VISIT[s.familyId][index][(person.visits||0)%2];
      person.visits=(person.visits||0)+1;
      person.affection=within(person.affection+5);
      kinMail(person.role,text,'回府');setScene('event','回府探亲',person.role,text);
    }else{
      requireGame(!person.pending);spend(FAMILY_LETTER_COST);
      person.pending=s.turn+1;note('你把问候'+person.role+'的信送出去了。');
    }
    return;
  }
  requireGame(kinReady()&&!h.request&&s.turn>=h.aidAt,'请先看家里回话。');
  const book=action==='book'?familyContactBook(index):null;
  requireGame(action==='aid'?index===0:book&&s.protagonist.silver>=book.copy);
  const aid=book?{book:book.id}:familyAid(h);
  spend(familyAidCost(h));
  h.request={index,role:person.role,aid,due:s.turn+1,fee:book?.copy||0};
  h.aidCredit=false;
  note('已经托'+person.role+'捎来'+familyAidText(aid)+'。');
};
function settleOrder(s,h){
  const {index,role,aid,fee}=h.request,person=h.people[index],book=aid.book&&libBook(aid.book);
  let text='';
  delete h.request;
  if(!person||person.role!==role||fee&&person.book!==book?.id)text='没能联系上本人，未动用银两。';
  else if(book&&s.library.owned.includes(book.id))text='你手头已有'+book.name+'，不必再付抄书钱。';
  else if(s.protagonist.silver<fee)text='这回银子不够，书已退回。';
  else{
    spend(0,fee);const item=deliverFamilyAid(aid,h);
    h.aidAt=s.turn+FAMILY_AID_GAP;
    text=role+'捎来'+item+'。'+(fee?'已付抄书钱 '+fee+' 两。':'');
    chronicleAdd(text);
  }
  kinMail(role,text);brief(text,'','家书');
}
commands.congratulate=accept=>{
  const s=state,h=s.familyHouse,p=h.promotion,sender=h.people[0];
  requireGame(canContactHome()&&p&&!p.done&&!p.await&&p.due<=s.turn&&typeof accept==='boolean');
  const gift=FAMILY_PROMOTION_GIFTS[h.house];
  if(accept){
    p.await=s.turn+1;note('已托人回话，等下旬送到。');
  }else{
    p.done=true;h.aidCredit=true;
    kinMail(sender.role,'你让家里把'+familyAidText(gift)+'留下自用。下回托办事情，家里有人替你跑腿。');
    note('你谢过了家里的心意，下回请托不消耗精力。');
  }
};
function promotionReady(s=state){
  const x=s.familyHouse.promotion;
  return x&&!x.done&&!x.await&&x.due<=s.turn?x:null;
}
hooks.action.push((s,c)=>{
  const h=s.familyHouse;
  if(c==='promote'&&!h.promotion)h.promotion={rank:rankWithoutGrade(courtLabel(s.protagonist.rank)),due:s.turn+1};
  const q=s.scene,d=q&&Stories.get(q.story);
  if(c==='choose'&&d?.place==='parents'){
    const p=h.people[0];p.affection=within(p.affection+3);
    kinMail(p.role,d.title+' · '+word(d.choices[q.choice][0],q.actor)+'。'+q.lines.map(v=>v.text).join(' '));
  }
  if(c==='choose'&&q?.mode==='outside'){
    const a=h.friends[q.at];
    a.affection=within(a.affection+(d.choices[q.choice][2].points>0?6:5));
    a.last=q.story;a.stage=d.stage;
    kinMail(a.name,d.title+' · '+word(d.choices[q.choice][0],q.actor)+'。'+q.lines.map(v=>v.text).join(' '),'宫外');
  }
});
hooks.turn.push(s=>{
  const h=s.familyHouse,p=h.promotion,sender=h.people[0].role;
  if(p&&p.due===s.turn){
    const msg=sender+'听说你晋了'+p.rank+'，想送'+familyAidText(FAMILY_PROMOTION_GIFTS[h.house])+'。';
    kinMail(sender,msg);brief(msg+'可去家书里回话。','','家书');
  }
  if(p?.await&&p.await<=s.turn&&!p.done){
    const msg=sender+'把贺礼送到了。你收下'+deliverFamilyAid(FAMILY_PROMOTION_GIFTS[h.house],h)+'。';
    p.done=true;kinMail(sender,msg);brief(msg,'','家书');
  }
  if(h.request&&h.request.due<=s.turn)settleOrder(s,h);
  for(const [i,person] of h.people.entries())if(person.pending<=s.turn){
    delete person.pending;person.affection=within(person.affection+2);
    const reply=KIN_REPLIES[s.familyId][i][(person.letters||0)%2];
    person.letters=(person.letters||0)+1;
    kinMail(person.role,reply);
    brief(person.role+'有回信，已收入家书。','','家书');
  }
  for(const [at,a] of Object.entries(h.friends)){
    if(!(a.pending<=s.turn))continue;
    delete a.pending;
    const p=OLD_FRIENDS[at];
    const fulfilled=a.affection>=20&&a.stage>=3;
    if(fulfilled){
      a.aidAt=s.turn+FAMILY_AID_GAP;
      if(p.material){
        const mat=CRAFT_MATERIALS[p.material];requireGame(mat);
        addToInventory([{name:p.material,count:1,mat:true,src:a.name,matTier:mat.tier,matKind:mat.kind,matTags:mat.tags,usable:false,pawnable:true}]);
      }else if(p.silver)s.protagonist.silver+=p.silver;
      else addWisdom(s,1);
    }
    const text=fulfilled?p.mail:p.wait;
    kinMail(a.name,text,'宫外');a.affection=within(a.affection+2);
    brief(a.name+'的信到了。'+text,'','宫外');
  }
});
commands.friend=(at)=>{
  const s=state,h=s.familyHouse;
  requireGame(owns(OLD_FRIENDS,at));
  atPlace(at);
  const p=OLD_FRIENDS[at],d=selectTale('city.'+at,p.name);
  requireGame(d);once('cityMeet/'+at);spend(10);
  h.friends[at]??={name:p.name,affection:8,stage:0,aidAt:0};
  present(d,'outside',p.name);
};
commands.contactFriend=at=>{
  const s=state,h=s.familyHouse,a=h.friends[at];
  atPlace('home');
  requireGame(owns(OLD_FRIENDS,at)&&a&&!courtDetained()&&!a.pending&&s.turn>=a.aidAt);
  once('cityMail/'+at,2);spend(FAMILY_LETTER_COST);
  a.pending=s.turn+1;note('给'+a.name+'的信已经送出。');
};
commands.familyTrace=id=>{
  atPlace('palaceOffice');
  const c=knownCase(id),v=c.view,h=state.familyHouse;
  requireGame(h.lead&&v.topic==='cloth'&&!v.proof.includes('copy'));
  h.lead=false;
  learn(c,'家书与存根','循书吏指点，你找到库房存根。上面写明，'+actorName(c.target)+OFFENCES.cloth[c.truth?'harm':'innocent']+'。',false,'copy',false);
};
