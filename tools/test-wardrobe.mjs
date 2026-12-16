import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync('js/wardrobe.js','utf8'),context);
const w=vm.runInContext('Wardrobe',context);
test('衣橱 75 件都有规定的三标签，不共用配方，短评不超过 20 字',()=>{
 const keys=new Set();
 assert.equal(w.catalog.length,75);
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

test('已接入内测的新衣各归全身、上装、下装；原存档解锁不受影响',()=>{
  for(const [id,part] of [['wardrobe-033','full'],['wardrobe-034','top'],['wardrobe-036','skirt'],['wardrobe-035','full'],['wardrobe-037','top'],['wardrobe-041','skirt'],['wardrobe-038','full'],['wardrobe-039','full'],['wardrobe-040','top'],['wardrobe-044','skirt'],['wardrobe-042','full'],['wardrobe-043','top'],['wardrobe-045','top'],['wardrobe-046','full'],['wardrobe-001','top'],['wardrobe-002','skirt'],['wardrobe-003','full'],['wardrobe-047','full'],['wardrobe-004','full'],['wardrobe-005','top'],['wardrobe-006','full'],['wardrobe-007','top'],['wardrobe-008','skirt'],['wardrobe-009','full'],['wardrobe-010','full'],['wardrobe-011','top'],['wardrobe-012','top'],['wardrobe-013','skirt'],['wardrobe-016','full'],['wardrobe-017','top'],['wardrobe-018','full'],['wardrobe-019','top'],['wardrobe-020','skirt'],['wardrobe-021','full'],['wardrobe-022','top'],['wardrobe-023','skirt'],['wardrobe-024','full'],['wardrobe-025','top'],['wardrobe-026','full'],['wardrobe-027','full'],['wardrobe-028','top'],['wardrobe-029','skirt'],['wardrobe-014','top'],['wardrobe-015','skirt'],['wardrobe-030','full'],['wardrobe-031','top'],['wardrobe-032','skirt']]){
    assert.equal(w.byId.get(id)?.part,part);
    const img=readFileSync('assets/appearance/'+id+'.webp');
    assert.equal(img.toString('ascii',8,12),'WEBP');
    assert.equal(img.toString('ascii',12,16),'VP8X');
    assert.ok(img[20]&16,id+' 应保留透明层');
    assert.equal(img.readUIntLE(24,3)+1,1024);
    assert.equal(img.readUIntLE(27,3)+1,1536);
    assert.equal(w.owned({}).has(id),false);
  }
  assert.equal(w.owned({dressLayers:{full:'xingxue'}}).has('xingxue'),true);
});

test('内测衣装覆盖全部颜色和风格，分类和数量保持一致',()=>{
 const pairs=new Set(w.catalog.map(g=>g.color+'|'+g.style));
 assert.equal(w.colors.length*w.styles.length,72);
 for(const color of w.colors)for(const style of w.styles)
   assert.ok(pairs.has(color+'|'+style),color+' × '+style);
 assert.equal(w.catalog.filter(g=>g.part==='top').length,28);
 assert.equal(w.catalog.filter(g=>g.part==='skirt').length,22);
 assert.equal(w.catalog.filter(g=>g.part==='full').length,25);
});
