import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {driver} from './driver.mjs';
const extra='Archive,knownFormulas,Wardrobe,bazaar,pawnPrice,appraiseGoods,goods,kitchenMaidCooks,kitchenMaterialsInBag,CourtyardPlanting,cityMarketStalls,skillNumber,spyAvailable,meetingPlace';
function fresh(){
  const g=driver(1,{family:4,skills:{医术:40}},extra,{transaction:true});
  g.play();g.income();
  return g;
}
function unchanged(g,...args){
  const before=JSON.stringify(g.s);
  assert.throws(()=>g.d(...args));
  assert.equal(JSON.stringify(g.s),before);
}
function exiting(){
  const g=fresh(),{api,d,next,go,play,income}=g;
  const menu=()=>play(undefined,()=>true);
  go('library');unchanged(g,'pages');go('home');
  while(api.skillNumber('医术')<=80&&g.s.turn<10){
    while(g.s.energy>=15){
      d('train','医术');d('settleMini',g.s.mini.id,1);
      if(api.skillNumber('医术')>80)break;
    }
    next();income();
  }
  assert(api.skillNumber('医术')>80);
  go('library');d('pages');unchanged(g,'pages');
  assert.equal(api.knownFormulas()[0].id,'medicine');
  go('blackMarket');d('shadow','medicine');go('home');
  d('recipe','medicineDeath');unchanged(g,'recipe','medicineDeath');
  const uid=g.s.inventory.at(-1).uid;
  unchanged(g,'use',uid);unchanged(g,'pawn',uid);unchanged(g,'display',uid);
  let id;
  for(id of api.consorts().reverse()){
    unchanged(g,'secret',uid,id);
    d('spy',id,'hire');
    if(api.spyAvailable(id))break;
  }
  assert(api.spyAvailable(id));
  d('visit',g.s.maid);menu();d('interact','job',id);menu();d('leave');
  go('liugong');d('visit',id);menu();d('interact','invite','garden');menu();d('leave');
  go('home');d('letter',id,'ordinary');
  d('secret',uid,id);unchanged(g,'secret',uid,id);
  const booked=()=>[g.s.jobs[0]?.status,g.s.appointments[0]?.status,g.s.letters[0]?.status];
  assert.deepEqual(booked(),['pending','booked','pending']);
  assert(!g.s.npcs[id].dead);
  next();
  assert(g.s.npcs[id].dead);
  assert.deepEqual(booked(),['cancelled','cancelled','cancelled']);
  assert(!api.spyAvailable(id)&&!api.meetingPlace(id)&&!api.consorts().includes(id));
  assert(!g.s.cases.some(x=>x.target===id||x.by===id||x.aides.includes(id)));
  assert(Object.values(g.s.npcLife.bonds).every(x=>!x.ids.includes(id)||!x.ally&&x.retired));
  unchanged(g,'spy',id,'hire');unchanged(g,'keepDate',id);unchanged(g,'letter',id,'ordinary');
  go('liugong');unchanged(g,'visit',id);next();
  assert(!g.s.npcs[id].spy.active);
  return {exit:id,cancelled:booked().length};
}
export function commerceTests(){
  const g=fresh(),{api,d,next,go,income}=g;
  const silver=()=>g.s.protagonist.silver;
  unchanged(g,'allowance');
  d('redeem','耳报铃');unchanged(g,'redeem','耳报铃');
  const bell=g.s.inventory.at(-1).uid;
  assert(api.goods(bell).equipped);
  d('guard',bell);assert(!api.goods(bell).equipped);
  unchanged(g,'pawn',bell);unchanged(g,'display',bell);
  d('guard',bell);assert.equal(g.s.protagonist.points,25);
  const silk=g.s.inventory.find(v=>v.bag==='fabric'),style='清雅';
  const garment=api.Wardrobe.match(g.s,silk,style).recipe;
  const before=silver();
  d('tailor',silk.uid,style);
  assert(!api.Wardrobe.owned(g.s).has(garment.id)&&!api.goods(silk.uid));
  assert.equal(silver(),before-20);unchanged(g,'tailor',silk.uid,style);
  const good=api.bazaar().find(v=>v.name==='九连环');
  d('purchase',good.name,good.left);
  unchanged(g,'purchase',good.name,1);
  assert.equal(silver(),before-20-good.price*good.left);
  const uid=g.s.inventory.find(v=>v.name===good.name).uid;
  const amount=api.pawnPrice(api.goods(uid));
  d('display',uid);unchanged(g,'pawn',uid);d('display',uid);
  for(const k of [0,-1,1.1,'1',good.left+1])unchanged(g,'pawn',uid,k);
  d('pawn',uid,good.left);unchanged(g,'pawn',uid);
  assert.equal(silver(),before-20-(good.price-amount)*good.left);
  const maid=g.s.maid,chef=api.kitchenMaidCooks()[0].id;
  unchanged(g,'duty',maid,'闲差');
  d('duty',chef,'闲差');assert(!api.kitchenMaidCooks().length);
  d('duty',chef,'膳食');
  go('kitchen');
  const foods=api.kitchenMaterialsInBag().map(f=>f.name);
  const start=g.s.energy;
  unchanged(g,'make','cook',[foods[0]],0,'煨',maid);
  d('make','cook',[foods[0]],0,'煨',chef);
  assert.equal(g.s.energy,start);
  assert(g.s.inventory.at(-1).cook);
  unchanged(g,'make','cook',[foods[1]],0,'煨',chef);
  go('courtyard');d('plant','request',0,'greens');
  unchanged(g,'plant','request',0,'greens');unchanged(g,'plant','sow',0,'greens');
  next();go('courtyard');
  assert(api.Wardrobe.owned(g.s).has(garment.id)&&!g.s.wardrobeOrders);
  d('plant','sow',0,'greens');d('plant','tend',0);unchanged(g,'plant','tend',0);
  unchanged(g,'plant','harvest',0);next();go('courtyard');d('plant','tend',0);d('plant','harvest',0);
  unchanged(g,'plant','harvest',0);
  assert.equal(g.s.inventory.find(v=>v.src==='庭院种植').count,2);
  go('palaceOffice');unchanged(g,'staff','maid');
  income();go('eastMarket');
  const row=api.cityMarketStalls('eastMarket')[0].goods[0],money=silver();
  d('purchase',row[0],row[2]);assert.equal(silver(),money-row[1]*row[2]);
  unchanged(g,'purchase',row[0],1);
  const crop=Object.keys(api.CourtyardPlanting.crops).find(k=>api.CourtyardPlanting.crops[k].shop==='eastMarket');
  d('plant','buy',0,crop);d('plant','buy',0,crop);unchanged(g,'plant','buy',0,crop);
  next();go('courtyard');
  d('plant','sow',1,crop);next();
  assert.equal(api.CourtyardPlanting.garden(g.s).plots[1],null);
  const low=new Set();
  const other=driver(1,{},extra);other.play();other.income();
  for(let i=0;i<72;i++){
    for(const v of other.api.bazaar()){
      if(other.api.appraiseGoods(v)>v.price)low.add(v.name);
      assert(other.api.pawnPrice({...v,pricePaid:v.price})<=v.price);
    }
    other.next();
  }
  assert(low.size);
  return {garment:garment.name,harvest:g.s.harvests,cheap:low.size,...exiting()};
}
if(direct(import.meta.url))console.log(commerceTests());
