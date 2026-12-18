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
const save=()=>({protagonist:{silver:10},turn:4,energy:8,inventory:[]});
test('旧档空地、播种扣银、重种不重复扣银',()=>{
 const s=save();
 assert.equal(G.plot(s,0),null);
 assert.equal(G.change(s,'sow',0,'huangqi').ok,true);
 assert.equal(G.change(s,'sow',0,'gourd').ok,false);
 assert.equal(G.change(s,'sow',-1,'plum').ok,false);
 assert.equal(G.change(s,'sow',3,'plum').ok,false);
 assert.equal(G.change(s,'sow',1,'toString').ok,false);
 assert.equal(s.protagonist.silver,7);
});
test('照料一次增产；收获一次，读档后不能重复采收',()=>{
 let s=save();G.change(s,'sow',1,'bean');
 assert.equal(G.change(s,'harvest',1).ok,false);
 assert.equal(G.change(s,'tend',1).ok,true);
 assert.equal(G.change(s,'tend',1).ok,false);
 assert.equal(s.energy,6);
 s.turn+=2;
 assert.equal(G.due(s).length,1);
 s=JSON.parse(JSON.stringify(s));
 assert.equal(G.change(s,'harvest',1).ok,true);
 assert.equal(s.inventory[0].count,2);
 assert.equal(s.inventory[0].matKind,'食');
 assert.equal(G.change(s,'harvest',1).ok,false);
});
test('不照料也成熟，逾期仍可收；余额或精力不足不扣',()=>{
 const s=save();s.protagonist.silver=3;s.energy=1;
 assert.equal(G.change(s,'sow',2,'baishao').ok,false);
 assert.equal(s.protagonist.silver,3);
 G.change(s,'sow',2,'huangqi');
 assert.equal(G.change(s,'tend',2).ok,false);
 assert.equal(s.energy,1);
 s.turn+=4;
 assert.equal(G.due(s).length,0);
 assert.equal(G.change(s,'harvest',2).ok,true);
 assert.equal(s.inventory[0].count,1);
 assert.equal(s.inventory[0].matKind,'药');
});
