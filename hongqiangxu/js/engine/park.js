'use strict';
// 散步和约会是两件事。碰见也要算这旬的一次会面，不能据此销掉另外的约帖。
const STROLL=Object.freeze({chance:.46,base:10,samePalace:4,disliked:3,close:3,child:'child:'});
function parkContacts(s=state){
  if(courtDetained(s))return [];
  const list=[];
  for(const id of ['皇帝','太后',...consorts(s),...s.servantIds]){
    const n=s.npcs[id];
    if(!n||!meetingPlace(id,s)||!n.known&&id!=='皇帝'&&id!=='太后'&&!n.servant)continue;
    list.push({id,name:actorName(id,s),cost:exploreCost('garden'),seen:s.recent['meet/'+id]===s.turn});
  }
  for(const h of heirMine(s)){
    if(!heirFamilyAccess(h,'garden'))list.push({id:STROLL.child+h.id,name:h.name,cost:HEIR_FAMILY_ACTS.garden.cost,
      seen:heirFamilyOf(h).used?.garden===s.turn,child:h.id});
  }
  return list;
}
function parkGuest(s=state){
  const x=s.parkPass;
  if(!x||s.recent.stroll===s.turn)return null;
  const g=parkContacts(s).find(z=>z.id===x.id);
  return g&&!g.seen?g:null;
}
function parkSetting(s=state){
  const x=s.parkPass;
  if(!x)return '';
  if(x.id.startsWith(STROLL.child))return heirMine(s).find(h=>STROLL.child+h.id===x.id)?.name||'';
  return s.npcs[x.id]&&!npcStoryExit(s,x.id,s.npcs[x.id])?actorName(x.id,s):'';
}
function releasePass(s){
  if(s.parkPass&&!parkSetting(s)){
    delete s.parkPass;brief('笺上约的人已经不能赴会了。邂逅笺还在行囊中。');
  }
}
commands.parkPass=(uid,id)=>{
  atPlace('home');
  const s=state,it=goods(uid);
  requireGame(it?.src==='商城购入'&&it.name==='邂逅笺'&&!it.displayed&&!it.mat);
  if(id===''){
    requireGame(s.parkPass?.uid===uid);
    delete s.parkPass;note('收起了邂逅笺。');return;
  }
  const guest=parkContacts().find(x=>x.id===id);
  requireGame(guest&&s.parkPass?.id!==id);
  s.parkPass={uid,id};note('下次到御花园走走，去找'+guest.name+'。');
};
function parkChance(s=state){
  if(s.at!=='garden'||courtDetained(s)||s.recent.stroll===s.turn)return [];
  const pool=[];
  for(const id of ['皇帝','太后',...consorts(s),s.maid]){
    if(!meetingPlace(id,s)||s.recent['meet/'+id]===s.turn||!candidates('stroll',id,s).length)continue;
    const score=affinity(id,s),neighbor=inCourt(id,s)&&sharedResidencePalace(s,'player',id);
    const weight=STROLL.base+(score>=20?STROLL.close:score<0?-STROLL.disliked:0)+(neighbor?STROLL.samePalace:0);
    pool.push({id,weight});
  }
  return pool;
}
function meetInGarden(s){
  const guest=parkGuest(s),pool=parkChance(s),ordinary=candidates('garden',s.maid,s).length;
  if(!guest&&(!pool.length||ordinary&&dice()>=STROLL.chance))return false;
  const {id,child}=guest||weighted(pool);
  once('stroll');
  if(guest){
    const it=goods(s.parkPass.uid);
    requireGame(it?.name==='邂逅笺'&&it.src==='商城购入'&&consumeInventoryRef(it));
    delete s.parkPass;
  }
  if(child!=null)spendFamilyTime(child,'garden');
  else{
    spend(exploreCost('garden'));once('meet/'+id);
    beginVisit(id,'','stroll');
  }
  return true;
}
