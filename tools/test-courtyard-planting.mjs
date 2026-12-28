import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
// 纯种植用例也使用游戏的月份与银两精度规则。
const common=vm.createContext({});
for(const file of ['content','rules'])vm.runInContext(fs.readFileSync(new URL('../js/'+file+'.js',import.meta.url),'utf8'),common);
const ctx=vm.createContext({
  ...vm.runInContext('({marketKey,silverAmountValid,roundSilver})',common),
  kitchenMetaOf:()=>({tier:1,tags:['食']}),CRAFT_MATERIALS:{'黄芪':{tier:1,tags:['药']}},
  craftPushItemTo(s,item){s.inventory.push(item);return item}
});
vm.runInContext(fs.readFileSync(new URL('../js/courtyard-planting.js',import.meta.url),'utf8')+'\nthis.garden=CourtyardPlanting;',ctx);
const G=ctx.garden;
const save=()=>({protagonist:{silver:12},turn:4,energy:55,inventory:[]});
const next=s=>{s.turn++;return G.tick(s,s.turn-1)};
test('内务府须手动传话，下旬到货；宫外品种不能领',()=>{
 const s=save();
 assert.equal(next(s).length,0);
 assert.equal(G.change(s,'sow',0,'bean').ok,false);
 assert.equal(G.request(s,'hibiscus').ok,false);
 assert.equal(G.request(s,'bean').ok,true);
 assert.equal(G.request(s,'gourd').ok,false);
 assert.equal(G.garden(s).seeds.bean,undefined);
 assert.equal(next(s)[0].id,'seed');
 assert.equal(G.tick(s,s.turn-1).length,0);
 assert.equal(G.garden(s).seeds.bean,1);
 assert.equal(s.protagonist.silver,12);
});
test('每旬每畦照料只花一次 10 精力，成长到满可收',()=>{
 let s=save();G.request(s,'bean');next(s);G.change(s,'sow',1,'bean');
 assert.equal(G.change(s,'sow',0,'bean').ok,false);
 assert.equal(G.change(s,'harvest',1).ok,false);
 assert.equal(G.change(s,'tend',1).ok,true);
 assert.equal(G.change(s,'tend',1).ok,false);
 assert.equal(s.energy,45);
 next(s);s=JSON.parse(JSON.stringify(s));
 assert.equal(G.garden(s).plots[1].progress,1);
 assert.equal(G.change(s,'tend',1).ok,true);
 assert.equal(s.energy,35);next(s);next(s);
 assert.equal(G.change(s,'harvest',1).ok,true);
 assert.equal(s.inventory[0].count,2);
 assert.equal(s.inventory[0].matKind,'食');
 assert.equal(G.change(s,'harvest',1).ok,false);
});
test('漏照料减一，零仍活，再过一旬变负枯萎',()=>{
 const s=save();G.request(s,'huangqi');next(s);G.change(s,'sow',2,'huangqi');
 G.change(s,'tend',2);next(s);
 assert.equal(next(s).length,0);
 assert.equal(G.garden(s).plots[2].progress,0);
 assert.equal(next(s)[0].id,'wilt-2');
 assert.equal(G.garden(s).plots[2],null);
 assert.equal(G.request(s,'gourd').ok,true);next(s);
 G.change(s,'sow',0,'gourd');s.energy=9;
 assert.equal(G.change(s,'tend',0).ok,false);assert.equal(s.energy,9);
 assert.equal(next(s)[0].id,'wilt-0');
});
test('从指定宫外铺子买，扣银、限量；旧版已成熟保留',()=>{
 const s=save();
 assert.equal(G.buy(s,'westMarket','hibiscus','1-1').ok,false);
 assert.equal(G.buy(s,'eastMarket','hibiscus','1-1').ok,true);
 assert.equal(G.buy(s,'eastMarket','hibiscus','1-1').ok,true);
 assert.equal(G.buy(s,'eastMarket','hibiscus','1-1').ok,false);
 assert.equal(s.protagonist.silver,2);
 assert.equal(G.garden(s).seeds.hibiscus,2);
 s.courtyardPlanting={plots:[{crop:'bean',sown:1,tended:false}]};
 next(s);
 assert.equal(G.change(s,'harvest',0).ok,true);
});

test('按领种和两市实际列表逐种播种，读档采收后均可用于标明的用途',()=>{
  const c=vm.createContext({
    document:{documentElement:{dataset:{}},addEventListener(){},querySelector(){return null}},
    window:{addEventListener(){}},location:{search:''},localStorage:{getItem(){return null}},navigator:{}
  });
  for(const name of ['content','rules','storage','courtyard-planting']){
    vm.runInContext(fs.readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8'),c);
  }
  const run=code=>vm.runInContext(code,c);
  run(`const state={turn:4,energy:100,inventory:[],protagonist:{silver:50}},phase='FOCUS_SELECT',
    Game={_place:'courtyard'},UI={renderSheet(){}};CourtyardPlanting.selectRequest();`);
  const garden=run('CourtyardPlanting');
  const sources=[
    ['',Array.from(garden.view().matchAll(/sendRequest\('([^']+)'/g),m=>m[1])],
    ...['eastMarket','westMarket'].map(key=>[key,Array.from(garden.marketView(key).matchAll(/buySeed\('[^']+','([^']+)'/g),m=>m[1])])
  ];
  assert.deepEqual(sources.map(([,ids])=>ids.length),[12,6,6]);
  assert.equal(new Set(sources.flatMap(([,ids])=>ids)).size,24);
  const harvests=new Set(),flowers=[],edible=[];
  for(const [key,ids] of sources)for(const id of ids){
    let s=save();
    if(key){
      assert.equal(garden.request(s,id).ok,false,id);
      assert.ok(garden.buy(s,key,id,'1-1').ok,id);
    }else{
      assert.ok(garden.request(s,id).ok,id);
      s.turn++;garden.tick(s,s.turn-1);
    }
    assert.ok(garden.change(s,'sow',1,id).ok,id);
    let turns=0;
    do{
      assert.ok(garden.change(s,'tend',1).ok,id);
      turns++;s.turn++;garden.tick(s,s.turn-1);
      s=JSON.parse(JSON.stringify(s));
    }while(!garden.change(s,'harvest',1).ok);
    const [item]=s.inventory;
    assert.equal(item.count,2,id);
    assert.equal(item.bag,({花:'flower',药:'medicine',香:'incense',食:'ingredient'})[item.matKind],id);
    assert.ok(run(`kitchenMetaOf('${item.name}')||CRAFT_MATERIALS['${item.name}']`),id);
    const info=garden.catalog().find(row=>row.收成===item.name);
    assert.equal(info.照料次数,turns,id);
    assert.equal(info.银两||0,12-s.protagonist.silver,id);
    harvests.add(item.name);
    c.item=item;
    run('state.inventory=[item]');
    if(item.matKind==='花'){
      flowers.push(item.name);
      assert.ok(run('giftAllowed(item)'),id);
      if(run('kitchenMaterialsInBag().length'))edible.push(item.name);
    }
    assert.equal(run('kitchenMaterialsInBag().length===1'),/入菜|下厨/.test(info.用途),id);
    assert.equal(run('craftMaterialsInBag().length===1'),/合香|制药/.test(info.用途),id);
  }
  assert.equal(harvests.size,24);
  assert.equal(flowers.length,12);
  assert.deepEqual(edible.sort(),['白菊','干桂花','荷花瓣','干茉莉','忍冬'].sort());
});
