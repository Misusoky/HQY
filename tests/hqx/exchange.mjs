import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {driver} from './driver.mjs';
import {growthExtras,healthcare} from './lifespan.mjs';
import {saveText} from './fixtures.mjs';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

const extras=growthExtras+',SHOP_CATALOG,POINT_EFFECT,guardOn,skillNumber,nightCharmActive,conceptionChance,kitchenMaterialsInBag,fastPace,giftAllowed,goods';
export function startShop(seed=80,name='',profile={}){
  const g=driver(seed,profile,extras);
  g.play();g.income();
  if(name)buy(g,name);
  return g;
}
function blocked(g,...args){
  const before=JSON.stringify(g.s);
  assert.throws(()=>g.api.perform(args[0],args.slice(1),g.s.rev));
  assert.equal(JSON.stringify(g.s),before);
}
function buy(g,name){
  const {s,d,api:t}=g,points=s.protagonist.points,row=t.SHOP_CATALOG[name];
  d('redeem',name);
  const it=s.inventory.find(x=>x.name===name);
  assert.equal(s.protagonist.points,points-row.cost);
  assert(it&&!it.pawnable&&!t.giftAllowed(it)&&it.bag==='prop'&&it.count>0,name);
  blocked(g,'display',it.uid);blocked(g,'pawn',it.uid);
  if(row.mode==='guard'){
    assert(t.guardOn(name));blocked(g,'redeem',name);blocked(g,'use',it.uid);
    if(name!=='替身纸人'){
      d('guard',it.uid);assert(!t.guardOn(name));d('guard',it.uid);assert(t.guardOn(name));
    }else blocked(g,'guard',it.uid);
  }
  return it.uid;
}
export const guards={bell:'耳报铃',quiet:'敛息佩',box:'藏锋匣',gold:'免罪金牌（小）',paper:'替身纸人',stowed:'藏锋匣',normal:''};
export function wrongCharge(key){
  const name=guards[key],g=startShop(80,name),{s,api:t,d,next,income}=g;
  if(key==='stowed')d('guard',s.inventory.find(x=>x.name===name).uid);
  const a=()=>s.cases.find(c=>c.id==='a8'&&c.target==='player');
  let before,opening,submitted,end,c;
  while(s.turn<16){
    income();healthcare(g);
    if(s.turn===10)before=saveText(g);
    if(s.turn===11){
      c=a();
      if(key==='quiet'){assert(!c&&!t.guardOn(name));break}
      assert(c&&!c.truth&&c.topic==='feast');
      if(key==='bell')assert(c.view.by===c.by&&!t.guardOn(name));else assert(!c.view.by);
      opening=saveText(g);
    }
    if(s.turn===15){
      assert(c.filed&&!c.closed);submitted=saveText(g);
    }
    next();
  }
  const actual=s.protagonist.silver;
  if(key!=='quiet'){
    assert.equal(c.closed,16);
    if(key==='box'){
      assert.equal(c.result,'反制');
      assert(c.view.notes.some(x=>x.source==='护身'));
      assert(!c.view.proof.length);assert(!s.rulings?.[c.id]);
    }else{
      assert.equal(c.result,'得手');
      assert.equal(c.view.fine,['gold','paper'].includes(key)?0:8);
    }
    assert.equal(!!s.inventory.find(x=>x.name===name),key==='stowed');
  }
  end=saveText(g);
  const b=t.Archive.rebuilt(end).session;
  assert.equal(b.protagonist.silver,actual);
  assert.deepEqual(b.inventory,s.inventory);assert.deepEqual(b.caseArchive,s.caseArchive);
  return {key,before,opening,submitted,end,actual};
}
export function burnt(seed=17,name='玉髓杯'){
  const g=startShop(seed,name),{s,d,go,api:t}=g;
  go('kitchen');
  const names=t.kitchenMaterialsInBag().slice(0,2).map(x=>x.name);
  d('make','cook',names,20,'蒸');d('settleMini',s.mini.id,1);
  const dish=s.inventory.at(-1);assert(dish.dark);
  const before=saveText(g),qi=s.protagonist.attributes.体质;
  d('use',dish.uid);blocked(g,'use',dish.uid);
  assert.equal(s.protagonist.attributes.体质,qi-(!name&&seed===17?5:0));
  assert.equal(!!t.guardOn(name),!!name&&seed===20);
  return {before,after:saveText(g),dish:dish.name};
}
function itemUse(){
  const g=startShop(),{s,d,api:t}=g,v=t.conceptionChance(),id=buy(g,'子嗣缘符');
  assert(t.nightCharmActive()&&Math.abs(t.conceptionChance()-v-.14)<1e-8);
  d('guard',id);assert(!t.nightCharmActive());assert.equal(t.conceptionChance(),v);
  d('guard',id);g.next();assert(t.guardOn('子嗣缘符'));
  blocked(g,'redeem','驻颜膏');blocked(g,'redeem','toString');
  for(const key of ['壮骨膏','《青囊残方》','坐胎药','静心香篆','明目露']){
    for(const fast of [false,true]){
      const g=startShop(17,key),{s,d,api:t,next,play}=g,p=s.protagonist;
      if(fast){d('pace',true);while(!t.fastPace(s)&&s.turn<6)next();assert(t.fastPace(s))}
      const uid=s.inventory.find(x=>x.name===key).uid;
      const old=[p.constitutionBase,p.attributes.体质,t.skillNumber('医术'),t.conceptionChance(),s.energy];
      d('use',uid);assert(s.scene.lines.length>0);
      assert(s.scene.lines.every(x=>!/[|{}&]/.test(x.text)));
      play();blocked(g,'use',uid);
      assert.equal(s.energy,old[4]-5);
      if(key==='壮骨膏'){
        assert.equal(p.constitutionBase,old[0]+(fast?2:1));
        assert.equal(p.attributes.体质,old[1]+(fast?2:1));
      }
      if(key==='《青囊残方》')assert.equal(t.skillNumber('医术'),old[2]+(fast?4:2));
      if(key==='坐胎药'){
        assert(Math.abs(t.conceptionChance()-old[3]-.08)<1e-8);
        const last=s.blessingUntil;assert.equal(last,s.turn+2);next();next();next();assert(s.turn>last);
      }
      if(key==='静心香篆')assert.equal(s.calmUntil,s.turn+2);
      if(key==='明目露')assert.equal(s.bright,s.turn);
      const after=t.Archive.rebuilt(saveText(g)).session;
      assert.deepEqual(after.protagonist,p);
    }
  }
  const m=startShop(20,'迷魂香');
  const uid=m.s.inventory.find(x=>x.name==='迷魂香').uid;
  blocked(m,'use',uid);
  m.go('liugong');m.d('visit',m.api.consorts()[1]);m.play(null,()=>true);
  m.d('interact','mist',uid,'taste');m.play(null,()=>true);
  assert(!m.api.goods(uid));blocked(m,'interact','mist',uid,'taste');
  m.play();saveText(m);
  console.log('兑换类型',Object.keys(t.SHOP_CATALOG).length,'护符、香药、残卷、快进与拜访');
}
if(direct(import.meta.url)){
  const dir=process.argv[2];if(dir)mkdirSync(dir,{recursive:true});
  itemUse();
  for(const name of ['玉髓杯','避毒珠','替身纸人','']){
    burnt(17,name);burnt(20,name);
  }
  console.log('过火菜肴 8 例');
  const cash={};
  for(const k in guards){
    const {key,actual,...raw}=wrongCharge(k);
    cash[key]=actual;
    if(dir)for(const [phase,v] of Object.entries(raw))if(v)writeFileSync(join(dir,key+'-'+phase+'.json'),v);
  }
  console.log(cash);
  for(const k of ['box','gold','paper'])assert.equal(cash[k],cash.normal+8);
  for(const k of ['bell','stowed'])assert.equal(cash[k],cash.normal);
}
