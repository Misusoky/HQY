import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const ctx=vm.createContext({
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
