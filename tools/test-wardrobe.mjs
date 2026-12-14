import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync('js/wardrobe.js','utf8'),context);
const w=vm.runInContext('Wardrobe',context);
test('衣橱 28 件都有规定的三标签，不共用配方，短评不超过 20 字',()=>{
 const keys=new Set();
 assert.equal(w.catalog.length,28);
 for(const g of w.catalog){
  assert.ok(w.colors.includes(g.color)&&w.fabrics.includes(g.fabric)&&w.styles.includes(g.style),g.id);
  assert.ok(g.description.length>0&&Array.from(g.description).length<=20,g.id);
  const recipe=[g.color,g.fabric,g.style].join('/');
  assert.ok(!keys.has(recipe),recipe);keys.add(recipe);
 }
});
test('司衣坊只做完全符合的一件，失败和重复不扣，旧档在穿照常',()=>{
 const item={name:'松绿罗一匹',count:2};
 const s={inventory:[item],dressLayers:{full:'xingxue'}};
 assert.equal(w.owned(s).has('xingxue'),true);
 assert.equal(w.settle(s,item,'端庄',()=>assert.fail()).message,'这样的衣服暂时还制不出来');
 const rolled=w.settle(s,item,'华丽',()=>false);
 assert.equal(rolled.code,'save');assert.equal(s.inventory[0],item);assert.equal(s.wardrobeOwned,undefined);
 const made=w.settle(s,item,'华丽',()=>true);
 assert.equal(made.recipe.id,'qiushui');assert.equal(s.inventory[0].count,1);
 assert.equal(w.owned(s).has('qiushui'),true);
 const duplicate=w.settle(s,s.inventory[0],'华丽',()=>assert.fail());
 assert.equal(duplicate.message,'小主已经制过这样的衣裳了，宫中不尚奢靡，小主还是另择样式吧');
 assert.equal(s.inventory[0].count,1);
 assert.equal(w.settle(s,item,'华丽',()=>assert.fail()).code,'stale');
});
test('月份例衣料只带颜色质地且对应未解锁款；已有衣料名称可识别',()=>{
 const s={inventory:[],time:{year:1,month:1}};
 const cloth=w.allowance(s),tags=w.tagsOf(cloth);
 assert.equal(cloth.unit,'匹');assert.ok(!Object.hasOwn(cloth,'style'));
 assert.ok(w.styles.some(style=>w.match(s,cloth,style).code==='ok'));
 assert.equal(w.tagsOf({name:'松绿罗一匹'}).fabric,'罗');
 assert.equal(w.tagsOf({name:'上等锦缎一匹'}),null);
 assert.equal(w.match(s,{name:'上等锦缎一匹'},'华丽').code,'no');
});
