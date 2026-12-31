import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(readFileSync('js/wardrobe.js','utf8'),context);
const w=vm.runInContext('Wardrobe',context);
test('衣橱 75 件标签有效，旧质地资料保留，短评不超过 20 字',()=>{
 const keys=new Set();
 assert.equal(w.catalog.length,75);
 for(const g of w.catalog){
  assert.ok(w.colors.includes(g.color)&&w.fabrics.includes(g.fabric)&&w.historicalStyles.includes(g.style),g.id);
  assert.ok(g.description.length>0&&Array.from(g.description).length<=20,g.id);
  const recipe=[g.color,g.fabric,g.style].join('/');
  assert.ok(!keys.has(recipe),recipe);keys.add(recipe);
 }
});
test('下单扣料和二十两，跨旬后才收入衣橱；读档与重复结算不重发',()=>{
 const item={name:'松绿罗一匹',count:2};
 const s={turn:5,inventory:[item],protagonist:{silver:40},dressLayers:{full:'xingxue'}};
 assert.equal(w.owned(s).has('xingxue'),true);
 assert.equal(w.settle(s,{count:1},'端庄',()=>assert.fail()).code,'stale');
 assert.equal(w.match(s,{name:'不知颜色的罗一匹'},'端庄').code,'no');
 assert.equal(w.settle(s,item,'华丽',()=>false).code,'save');
 assert.equal(s.inventory[0],item);assert.equal(s.protagonist.silver,40);assert.equal(s.wardrobeOrders,undefined);
 const made=w.settle(s,item,'华丽',()=>true);
 assert.equal(made.recipe.id,'qiushui');assert.equal(s.inventory[0].count,1);
 assert.equal(s.protagonist.silver,20);assert.equal(w.owned(s).has('qiushui'),false);
 assert.equal(w.deliver(s).length,0);
 assert.equal(w.settle(s,s.inventory[0],'华丽',()=>assert.fail()).code,'pending');
 const resumed=JSON.parse(JSON.stringify(s));resumed.turn++;
 assert.equal(w.deliver(resumed)[0].id,'qiushui');assert.equal(w.owned(resumed).has('qiushui'),true);
 assert.equal(w.deliver(resumed).length,0);
 assert.equal(w.settle(resumed,resumed.inventory[0],'华丽',()=>assert.fail()).code,'owned');
 assert.equal(resumed.inventory[0].count,1);assert.equal(resumed.protagonist.silver,20);
});
test('余额不足不扣料，也不建衣单',()=>{
 const item={name:'松绿罗一匹',count:1};
 const s={inventory:[item],protagonist:{silver:19}};
 assert.equal(w.settle(s,item,'华丽',()=>assert.fail()).code,'silver');
 assert.equal(s.inventory[0],item);assert.equal(s.protagonist.silver,19);assert.equal(s.wardrobeOrders,undefined);
});
test('月份例仍配未解锁衣料；颜色能从旧名或原标签识别',()=>{
 const s={inventory:[],time:{year:1,month:1}};
 const cloth=w.allowance(s),tags=w.tagsOf(cloth);
 assert.equal(cloth.unit,'匹');assert.ok(!Object.hasOwn(cloth,'style'));
 assert.ok(w.styles.some(style=>w.match(s,cloth,style).code==='ok'));
 assert.equal(w.tagsOf({name:'松绿罗一匹'}).fabric,'罗');
 assert.equal(w.tagsOf({name:'上等锦缎一匹'}),null);
 assert.equal(w.match(s,{name:'上等锦缎一匹'},'华丽').code,'no');
});

test('同色不同质地给同款；同配方另一款未拥有时可继续制，已满不扣',()=>{
 const wSave={inventory:[{name:'青瓷棉布一匹',count:3}],wardrobeOwned:[],protagonist:{silver:60}};
 const b={name:'青瓷缎一匹',count:1};
 const a=wSave.inventory[0];
 assert.equal(w.match(wSave,a,'婉约').recipe.id,w.match(wSave,b,'婉约').recipe.id);
 assert.equal(w.match(wSave,{fabricColor:'青瓷'},'婉约').recipe.id,'yanshui');
 assert.equal(w.settle(wSave,a,'婉约',()=>true).recipe.id,'yanshui');
 assert.equal(w.settle(wSave,wSave.inventory[0],'婉约',()=>true).recipe.id,'fuqu-skirt');
 assert.equal(w.settle(wSave,wSave.inventory[0],'婉约',()=>assert.fail()).code,'pending');
 assert.equal(wSave.inventory[0].count,1);
 const no={inventory:[{name:'颜色未明的锦缎一匹',count:2}]};
 assert.equal(w.settle(no,no.inventory[0],'华丽',()=>assert.fail()).code,'no');
 assert.equal(no.inventory[0].count,2);
});

test('存档出错时不扣衣料、不解锁服装',()=>{
 const item={name:'松绿棉布一匹',count:1},s={inventory:[item],protagonist:{silver:20}};
 assert.equal(w.settle(s,item,'华丽',()=>{throw Error('storage quota')}).code,'save');
 assert.equal(s.inventory[0],item);
 assert.equal(w.owned(s).has('qiushui'),false);
});

test('已接入内测的新衣各归全身、上装、下装；原存档解锁不受影响',()=>{
  for(const [id,part] of [['wardrobe-033','full'],['wardrobe-034','top'],['wardrobe-036','skirt'],['wardrobe-035','full'],['wardrobe-037','top'],['wardrobe-041','skirt'],['wardrobe-038','full'],['wardrobe-039','full'],['wardrobe-040','top'],['wardrobe-044','skirt'],['wardrobe-042','full'],['wardrobe-043','top'],['wardrobe-045','top'],['wardrobe-046','full'],['wardrobe-001','top'],['wardrobe-002','skirt'],['wardrobe-003','full'],['wardrobe-047','full'],['wardrobe-004','full'],['wardrobe-005','top'],['wardrobe-006','full'],['wardrobe-007','top'],['wardrobe-008','skirt'],['wardrobe-009','full'],['wardrobe-010','full'],['wardrobe-011','top'],['wardrobe-012','top'],['wardrobe-013','skirt'],['wardrobe-016','full'],['wardrobe-017','top'],['wardrobe-018','full'],['wardrobe-019','top'],['wardrobe-020','skirt'],['wardrobe-021','full'],['wardrobe-022','top'],['wardrobe-023','skirt'],['wardrobe-024','full'],['wardrobe-025','top'],['wardrobe-026','full'],['wardrobe-027','full'],['wardrobe-028','top'],['wardrobe-029','skirt'],['wardrobe-014','top'],['wardrobe-015','skirt'],['wardrobe-030','full'],['wardrobe-031','top'],['wardrobe-032','skirt']]){
    assert.equal(w.byId.get(id)?.part,part);
    const img=readFileSync('assets/appearance/'+id+'.webp');
    assert.equal(img.toString('ascii',0,4),'RIFF');
    assert.equal(img.readUInt32LE(4)+8,img.length,id);
    assert.equal(img.toString('ascii',8,12),'WEBP');
    const tag=img.toString('ascii',12,16);
    if(tag==='VP8L'){
      // 无损位流在签名后以 14/14/1/3 位存宽、高、透明标识及版本。
      assert.equal(img[20],0x2f,id);
      const bits=img.readUInt32LE(21);
      assert.equal(bits>>>29,0,id);
      assert.ok(bits&(1<<28),id+' 应保留透明层');
      assert.equal((bits&0x3fff)+1,1024,id);
      assert.equal(((bits>>>14)&0x3fff)+1,1536,id);
    }else{
      assert.equal(tag,'VP8X',id);
      assert.equal(img.readUInt32LE(16),10,id);
      assert.ok(img[20]&16,id+' 应保留透明层');
      assert.equal(img.readUIntLE(24,3)+1,1024);
      assert.equal(img.readUIntLE(27,3)+1,1536);
    }
    assert.equal(w.owned({}).has(id),false);
  }
  assert.equal(w.owned({dressLayers:{full:'xingxue'}}).has('xingxue'),true);
});

test('内测衣装覆盖全部颜色和风格，分类和数量保持一致',()=>{
 const pairs=new Set(w.catalog.map(g=>g.color+'|'+g.style));
 assert.deepEqual(Array.from(w.styles),['朴素','婉约','华丽']);
 assert.equal(w.colors.length*w.styles.length,36);
 assert.equal(w.availableCatalog.length,38);
 for(const color of w.colors)for(const style of w.styles)
   assert.ok(pairs.has(color+'|'+style),color+' × '+style);
 assert.equal(w.catalog.filter(g=>g.part==='top').length,28);
 assert.equal(w.catalog.filter(g=>g.part==='skirt').length,22);
 assert.equal(w.catalog.filter(g=>g.part==='full').length,25);
});

 test('旧衣和已付款旧单保留原 ID、色彩、效果与所有权；不再提供旧款下单',()=>{
 for(const g of w.catalog){const s={turn:5,dressLayers:{[g.part]:g.id},wardrobeOwned:[g.id]};w.restore(s);assert.equal(w.layers(s)[g.part],g.id);assert.ok(w.owned(s).has(g.id));assert.equal(w.byId.get(g.id).style,g.style);if(!w.styles.includes(g.style)){assert.equal(w.match(s,{fabricColor:g.color},g.style).code,'no');if(g.id!=='haitang'&&g.id!=='brocade'){const q={turn:5,wardrobeOrders:[{id:g.id,due:5}]};assert.equal(w.deliver(q)[0].id,g.id);assert.equal(w.deliver(q).length,0);}}}
 const s={wardrobeOwned:w.availableCatalog.map(x=>x.id)};assert.equal(w.allowance(s),null);
 });
