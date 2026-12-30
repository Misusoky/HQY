'use strict';
commands.redeem=name=>{
  atPlace('home');requireGame(owns(SHOP_CATALOG,name));
  const row=SHOP_CATALOG[name];
  requireGame(row.mode!=='guard'||!state.inventory.some(it=>it.name===name),'行囊里已有一件。');
  spend(0,0,row.cost);
  addToInventory([{name,src:'商城购入',kind:'物件',usable:row.mode!=='guard',pawnable:false,effect:row.fx,count:1}]);
  note('换得'+name+'。');
};
commands.guard=uid=>{
  const it=goods(uid);
  requireGame(it?.durable&&SHOP_GUARD_SET.has(it.name));it.equipped=!it.equipped;
  note(it.name+(it.equipped?'已启用。':'已收好。'));
};
function spendGuard(name){
  const it=guardItem(name);
  if(!it||!consumeInventoryRef(it))return false;
  if(name==='耳报铃')Achievements.grant(state,'guard');
  return true;
}
function guardAgainstFood(){
  for(const name of ['玉髓杯','避毒珠','替身纸人']){
    if(!spendGuard(name))continue;
    note(name+'替你挡了一回，肠胃并无不适。');return true;
  }
  return false;
}
const PROP_SCENES={
  '明目露':'*你用过眼露，先把窗下的绣线理清。|~{你}，要练字还是做针线？奴婢先摆好灯。',
  '安神香':'*你点了一支香，吩咐门口不要传人。这一觉睡到香快燃尽。',
  '《青囊残方》':'*有一页纸缺了个角，你对着前后两张脉案，把缺的几行抄了出来。|~原来是同一位病人。前一页还说夜里怕冷，到了这里，已经能出门了。',
  '壮骨膏':'*医官把膏药交给宫女，嘱咐她替你敷在酸痛的地方。|~奴婢去换盆热水。您试着伸伸腿，还酸不酸？',
  '坐胎药':'*你请太医看过新送来的药，依嘱收好剩下的几包。|~奴婢在簿子上记下日子了。御前若来问话，还照您的意思回。',
  '静心香篆':'*库房又送了几张领用的单子。|~外边正为了先后吵呢。|>把我用惯的留出来，余下的让她们先挑。'
};
function useProp(it){
  atPlace('home');
  const s=state,p=s.protagonist,a=p.attributes;
  const info=SHOP_CATALOG[it.name];
  requireGame(info&&it.src==='商城购入'&&it.name!=='同心结','同心结要在拜访时亲手交给对方。');
  if(info.mode==='instant')once('instant');
  if(info.mode==='scene'){once('prop/'+it.name);spend(5)}
  switch(it.name){
    case '玉容散':case '驻颜膏':
      requireGame(a.外貌<100,'外貌已经满了。');
      a.外貌=within(a.外貌+(it.name==='驻颜膏'?2:1));break;
    case '小还丹':
      requireGame(a.体质<30,'气血尚足。');healthChange(30-a.体质);break;
    case '安神香':case '益气丸':
      requireGame(a.体质<vitalityCap(p),'气血已满。');healthChange(it.name==='安神香'?2:5);break;
    case '明目露':s.bright=s.turn;break;
    case '《青囊残方》':growSkill('医术',paceDelta(POINT_EFFECT.study));break;
    case '壮骨膏':{
      requireGame(p.constitutionBase<100,'气血根基已经足了。');
      const gain=paceDelta(1);p.constitutionBase=within(p.constitutionBase+gain);healthChange(gain);break;
    }
    case '坐胎药':
      requireGame(nightSummonAllowed(s)&&!(s.blessingUntil>=s.turn),'眼下不宜用药，或前一服药效未过。');
      s.blessingUntil=s.turn+POINT_EFFECT.blessingTurns-1;break;
    case '静心香篆':
      requireGame(!(s.calmUntil>s.turn),'上一炉香还有效。');
      s.calmUntil=s.turn+POINT_EFFECT.fumeTurns;break;
    case '承恩香':{
      const issue=nightSummonIssue(s);
      requireGame(!issue&&s.nightForce!==s.turn&&s.xunIntent?.mode!=='avoid'&&
        !chamberIntelCurrent(s),'避召、已有御前消息或不便承宠时，不能点香。'+issue);
      s.nightForce=s.turn;break;
    }
    default:requireGame(false);
  }
  requireGame(consumeInventoryRef(it));
  if(info.mode==='scene')setScene('event',it.name,s.maid,PROP_SCENES[it.name]);
  else note('已用'+it.name+'。');
}
function knot(q,uid){
  const it=goods(uid),id=q.actor;
  requireGame(it?.name==='同心结'&&it.src==='商城购入'&&affinity(id)<100);
  once('instant');
  requireGame(consumeInventoryRef(it));
  changeRelation(id,id==='皇帝'?1:2);
  (state.npcs[id].inventory??=[]).push({name:it.name,count:1,src:state.protagonist.name});
  npcMemoryAdd(id,'你当面送过一个同心结。');sayBack(q,'*'+actorName(id)+'收下了你赠的同心结。');
}
function scentAtHome(id){
  const s=state,fx=s.craft?.guestScent;
  if(!fx||s.at!=='home')return;
  delete s.craft.guestScent;
  const preference=marketHash(id+s.seed)%3,pleasant=preference===fx.tone;
  if(pleasant)changeRelation(id,1,1);
  s.scene.lines.unshift({who:'',text:actorName(id)+(pleasant?'问起了'+fx.name+'的配方。':'嫌屋里气味浓，请人开了窗。')});
}
function dutyRoom(id,job,s=state){
  const sv=servingHere(id,s);
  if(!sv||!owns(SERVANT_JOBS,job))return '没有这份差事。';
  if(job===sv.job)return '已经领了这份差事。';
  if(job==='贴身'&&sv.role!=='maid')return '贴身须指派宫女。';
  if(id===s.maid&&job!=='贴身')return '须保留一名贴身宫女，可先另定人选。';
  if(job!=='闲差'&&servantRows(s).filter(x=>x.id!==id&&servantHasJob(x.sv,job)).length>=SERVANT_JOBS[job].cap)return '这份差事的人已满。';
  return '';
}
commands.duty=(id,job)=>{
  atPlace('home','courtyard');
  const n=state.npcs[id],s=state;
  if(job==='lead'){
    requireGame(servingHere(id)&&servantHasJob(n.servant,'贴身')&&n.servant.role==='maid'&&id!==s.maid);
    s.maid=id;note('日后由'+actorName(id)+'在身边传话。');return;
  }
  const issue=dutyRoom(id,job);requireGame(!issue,issue);
  n.servant.job=job;delete n.servant.extraJobs;
  s.protagonist.maids=activePersonalMaids(s).map(r=>r.id);
  note(actorName(id)+'改领'+job+'的差事。');
};
commands.staff=role=>{
  atPlace('palaceOffice');
  const s=state,people=servantRows(s);
  requireGame(people.length<servantQuota(s.protagonist.rank),'随侍人数已足。');
  requireGame(['maid','eunuch','matron'].includes(role));
  once('staff');
  const used=new Set([s.protagonist.name,...Object.keys(s.npcs)]),pools=new Set(people.map(r=>r.sv.poolId));
  const row=servantDrawEntry(role,used,pools);
  requireGame(row&&!used.has(row.name)&&!pools.has(row.id),'本旬没有可选的人。');
  const id=row.name,rank={maid:'宫女',eunuch:'太监',matron:'嬷嬷'}[role];
  const n=s.npcs[id]={name:id,realName:id,rank,known:true,age:Math.max(18,wlInt(...row.age)),trust:0,
    servant:servantRecord(row,{since:s.turn}),profile:{traits:row.traits,biography:[]},avatar:giveAvatar(s,id,rank,row.traits,20)};
  s.servantIds.push(id);s.relationships[id]={type:'好感',value:servantStartingAffinity(n.servant)};
  ensureNpcSkills(n,id);note('新拨来的'+rank+id+'已到住处候差。');
};
commands.idle=what=>{
  atPlace('home','courtyard');
  if(what==='nap'){
    once('nap');requireGame(state.energy<100,'精力已满。');
    state.energy=within(state.energy+10);note('你歇了一会儿。');
  }else if(what==='copy'){
    once('copy');spend(10);state.protagonist.points+=2;
    note('你抄完了一页经文，夹进书匣。');
  }else{
    requireGame(what==='parents'&&!courtDetained());once('parents',2);spend(10);
    const d=selectTale('parents',state.maid);
    requireGame(d,'给家里的信刚寄出，等回信到了再写吧。');
    present(d,'event',state.maid);
  }
};
