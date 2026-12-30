'use strict';
const FORMS={绣:['荷包','扇套','帕'],香:['香饼','香丸','香片'],药:['丸','散'],食:['蒸','煨','煎','煮']};
const HANDWORK={绣:'走针',香:'调香',药:'制丸',食:'配菜'};
function workPlan(kind,names,energy,form,maid){
  requireGame(['cook','craft'].includes(kind)&&Array.isArray(names)&&names.length>0&&names.length<=6&&
    names.every(k=>typeof k==='string'&&k.length<=20)&&Number.isSafeInteger(energy)&&typeof maid==='string');
  const kitchen=kind==='cook';
  atPlace(kitchen?'kitchen':'home');
  const input={materials:names,energy,mode:maid?'maid':'self',maidId:maid,inspiration:form};
  const row=kitchen?cookValidate(input):craftValidate(input);
  requireGame(row.ok,row.errors[0]);
  const key=row.data.materials[0].kind;
  requireGame(FORMS[key]?.includes(form)&&(kitchen||!maid));
  return row.data;
}
commands.make=(kind,names,energy,form,maid='')=>{
  const data=workPlan(kind,names,energy,form,maid);
  if(data.cook){
    once('askCook');
    if(affinity(data.cook.id)<10&&dice()<.5){
      note(actorName(data.cook.id)+'说灶上还有差事，没能接下这道菜。食材都在。');return;
    }
    return finishDish(data,form);
  }
  miniSession(kind,data.materials[0].kind,{names,energy,form,maid});
};
function settleWorkshop(m,grade){
  const {names,energy,form,maid}=m.plan;
  const data=workPlan(m.kind,names,energy,form,maid);
  requireGame(m.key===data.materials[0].kind);
  if(m.kind==='cook'){
    requireGame(grade===1,'食材还没配齐。');
    return finishDish(data,form);
  }
  const cat=m.key;
  requireGame(cat==='绣'||grade===1,'尚未完成这道工序。');
  const q=embroideryQuality(data,{penalty:grade?0:1},craftSkillValue(cat));
  const detail=CRAFT_DETAIL[form][grade?1:0];
  const parsed=craftAssignOutcome({form,category:cat,quality:q,pawnable:true,stitchPenalty:cat==='绣'&&!grade,
    traits:[HANDWORK[cat],form],description:detail},state,dice,dice,data.materials,names);
  const it=craftCommit(data,parsed,state);
  requireGame(it);
  note(it.name+' · '+q+'。'+detail+craftEffectDescription(it));
};
function dishDetails(names,form){
  const any=list=>list.some(k=>names.includes(k));
  const condiments=['姜','椒','盐','酱','醋','蜂蜜','黄酒'];
  const main=names.filter(n=>!condiments.includes(n));
  const season=names.filter(n=>condiments.includes(n));
  const sweet=any(['蜂蜜','红枣','栗子','柿子','石榴']),sour=any(['醋','石榴']);
  const taste=sweet?(sour?'酸甜':'甜口'):any(['盐','酱','鸡脯','鲜鱼','羊肉','乳鸽'])?'咸鲜':
    any(['干桂花','干茉莉','白菊','忍冬'])?'茶香':'清淡';
  let name;
  if(!main.length)name=season.slice(0,2).join('')+'调汁';
  else if(main.length>=3)name='什锦'+form+main[0];
  else if(main.length===2)name=main[1]+form+main[0];
  else name=(season[0]||'清')+form+main[0];
  return {name,taste,crisp:form==='煎'&&any(['白面','鲜藕','栗子','鸡蛋'])};
}
function finishDish(data,form){
  const names=data.materials.map(m=>m.name),parts=dishDetails(names,form);
  const v=data.cook?.skill??cookSkillValue();
  const q=embroideryQuality({...data,energy:data.cook?25:data.energy},null,v);
  const failRate=Math.max(0,.17-v*.004-data.energy*.002);
  const dark=dice()<failRate;
  const quality=dark?'粗陋':cookCapQuality(q,v,data.cook?.specialist?1:0);
  const traits=dark?['过火']:[parts.taste,...(parts.crisp?['酥脆']:[])];
  const description=dark?'起锅晚了，底下粘了一层焦壳。':FOOD_DETAIL[form]+(parts.crisp?'边缘煎得酥脆。':'');
  const item=cookCommit(data,{name:parts.name,quality,traits,tasteTags:traits,description,dark,effect:dark?'这道菜的味道有些不对。':'用后能恢复精力。'},state);
  requireGame(item);
  note((data.cook?data.cook.name+'做成了':'')+item.name+' · '+quality+'。'+item.description);
}
commands.plant=(action,i,id)=>{
  const g=CourtyardPlanting,s=state;
  let r;
  if(action==='buy'){atPlace('eastMarket','westMarket');r=g.buy(s,s.at,id,marketKey())}
  else{
    atPlace('courtyard');
    r=action==='request'?g.request(s,id):g.change(s,action,i,id);
  }
  requireGame(r.ok,r.message);if(action==='harvest')s.harvests=(s.harvests||0)+1;note(r.message);
};
commands.tailor=(uid,style)=>{
  atPlace('home','palaceOffice');
  const it=goods(uid);
  requireGame(it?.bag==='fabric'&&transferableStock(it)&&!it.pieceId&&Wardrobe.styles.includes(style));
  const result=Wardrobe.settle(state,goods(uid),style,()=>true);
  requireGame(result.code==='ok',result.message);note('司衣坊已收下料子和工钱，衣裳下旬送到。');
};
function bazaar(s=state){
  const month=marketKey(s),sold=s.bazaar?.month===month?s.bazaar.sold:{};
  return marketFallback(month).map(m=>({...m,left:m.stock-(sold[m.name]||0)}));
}
commands.purchase=(name,count=1)=>{
  const s=state,month=marketKey();
  bounded(count,11);requireGame(count>0);
  let obj,price;
  if(s.at==='home'||s.at==='palaceOffice'){
    const item=bazaar().find(m=>m.name===name);
    requireGame(item&&item.left>=count,'货架上的存量不够。');
    price=item.price;
    if(s.bazaar?.month!==month)s.bazaar={month,sold:{}};
    const b=s.bazaar.sold;
    b[name]=(b[name]||0)+count;
    obj=item.origin==='ornament'?Dressing.stock(name):{name,kind:item.kind,quality:item.tier,
      description:item.desc,usable:item.kind==='玩意儿'?false:item.usable,tasteTags:item.tasteTags,mat:item.mat,matKind:item.matKind,
      matTier:item.matTier,matTags:item.matTags};
  }else{
    atPlace('eastMarket','westMarket');
    const place=s.at;
    const row=cityMarketStalls(place).flatMap(x=>x.goods).find(x=>x[0]===name);
    requireGame(row&&cityMarketStock(s,place,row)>=count,'这个月的货已卖完。');
    price=row[1];
    if(s.cityMarket?.ym!==month)s.cityMarket={ym:month,sold:{}};
    const sold=s.cityMarket.sold[place]??={};sold[name]=(sold[name]||0)+count;
    const meta=CRAFT_MATERIALS[name];
    obj=row[3]==='ornament'?Dressing.stock(name):meta?{name,mat:true,matKind:meta.kind,matTier:meta.tier,matTags:meta.tags,usable:false}:
      row[3]==='curio'?{name,kind:'玩意儿',usable:false}:{name,kind:'食物',usable:true,quality:row[3]==='fine'?'精巧':'寻常',
      tasteTags:FOOD_TASTE_PRESET[name]};
  }
  spend(0,price*count);
  addToInventory([{...obj,src:'市集',count,pawnable:true,pricePaid:price}]);
  note(name+' ×'+count+' 已收入行囊。');
};
commands.pawn=(uid,count=1)=>{
  atPlace('home','blackMarket');
  const it=goods(uid);
  requireGame(it?.pawnable&&transferableStock(it)&&!it.pieceId&&it.count>=count,'这件东西不能典卖。');
  const price=pawnPrice(it);
  requireGame(price>0&&consumeInventoryRef(it,count));
  state.protagonist.silver+=price*count;
  note('已典卖'+it.name+' ×'+count+'。');
};
function canDisplay(it){
  return !!it&&!it.mat&&!it.usable&&!it.pieceId&&!it.equipped&&!stockRestriction(it)&&it.bag!=='fabric'&&!it.durable;
}
commands.display=uid=>{
  atPlace('home');
  const it=goods(uid);
  requireGame(canDisplay(it));
  if(!it.displayed)requireGame(state.inventory.filter(x=>x.displayed).length<4,'屋里最多陈设四样。');
  it.displayed=!it.displayed;note((it.displayed?'摆好了':'收起了')+it.name+'。');
};
function eat(it){
  const s=state,p=s.protagonist,a=p.attributes;
  requireGame(s.energy<100,'精力已满。');
  let energy=foodRestoreOf(it);
  if(it.dark){
    if(dice()<.55){
      const roll=wlInt(0,2);
      if(!roll)energy+=15;
      else if(roll===1&&a.体质<vitalityCap(p))healthChange(3);
      else if(roll===2&&a.外貌<100)a.外貌++;
      else energy+=10;
    }else{a.体质=Math.max(1,a.体质-5);p.health='肠胃不适';note('这菜吃得你肚子不舒服。')}
  }else{
    if(it.cookQi)healthChange(1);
    if(it.cookGlow&&s.cookGlowTurn!==s.turn&&a.外貌<100){a.外貌++;s.cookGlowTurn=s.turn}
  }
  requireGame(consumeInventoryRef(it));
  s.energy=within(s.energy+energy);note('用过'+it.name+'。');
}
commands.use=uid=>{
  const it=goods(uid);
  requireGame(it&&it.usable&&!it.displayed&&!it.equipped&&!it.mat&&!it.pieceId);
  if(it.crafted&&it.category==='香'){
    const row=lightCraftScent(it);requireGame(row?.used,row?.note);note(row.note);return;
  }
  if(it.bag==='food'||it.cook)return eat(it);
  useProp(it);
};

// 先验证整套衣裳。试穿只在梳妆台草稿中，确认后才会产生一条操作。
commands.outfit=(top,skirt,full,hair,makeup,hairPiece='')=>{
  atPlace('home');
  const s=state,owned=Wardrobe.owned(s);
  for(const [part,id] of Object.entries({top,skirt,full})){
    if(part==='full'&&id==='')continue;
    requireGame(Wardrobe.byId.get(id)?.part===part&&(owned.has(id)||Wardrobe.unlocked(id)),'这件衣裳还未入橱。');
  }
  requireGame(owns(Dressing.heads.hair,hair)&&Dressing.available(s,hair)&&owns(Dressing.heads.makeup,makeup)&&typeof hairPiece==='string');
  const before={...Wardrobe.layers(s),hair:s.dressLayers.hair,makeup:s.dressLayers.makeup,hairPiece:s.dressLayers.hairPiece||''};
  const after={top,skirt,full:full||null,hair,makeup};
  requireGame(Object.keys(after).some(k=>after[k]!==before[k])||before.hairPiece!==hairPiece,'这一身已穿好了。');
  s.wardrobeOwned=[...owned];s.dressLayers=after;Keepsakes.bindHair(s,hairPiece);
  requireGame((s.dressLayers.hairPiece||'')===hairPiece,'这件信物已经不在手上了。');
};
function commentAttire(s,id,feast=false){
  const q=s.scene,n=s.npcs[id],r=s.relationships[id];
  if(!r||!q||!n||n.servant||npcStoryExit(s,id,n)||!(inCourt(id,s)||['皇帝','太后'].includes(id)))return;
  const match=feast?Wardrobe.feastLookPending(s,xunSerial(s.time)):Wardrobe.visitLook(s,npcTasteOf(s,id)?.values);
  const key=feast?'feast':'dress/'+id;
  if(!match||s.recent[key]===s.turn)return;
  s.recent[key]=s.turn;
  if(!feast)revealMatchedNpcTaste(s,id,match.preference);
  const item=feast?null:Wardrobe.worn(s).find(x=>x.part===match.part);
  const who=id==='皇帝'?'朕':id==='太后'?'哀家':word('{我}',id);
  const elder=!feast&&inCourt(id,s)&&courtStanding(n.rank)<courtStanding(s.protagonist.rank);
  const subject=elder?consortHonorific(s.protagonist.rank):'你';
  const preference=feast?'':match.preference.id==='color'?item.color+'正是'+who+'喜欢的颜色。':who+'喜欢这样'+match.preference.value+'的式样。';
  const line=feast?'你今日这身，穿来赴宴正合宜。':subject+'今日穿的这'+({skirt:'条裙子',top:'件上衣',full:'身衣裳'})[item.part]+'好看。'+preference;
  // 只在真正相见时说出，按 v522 至多加一，和快进倍数无关。
  q.lines.unshift({who:id,text:line});
  if(r.value<100)r.value++;
}
