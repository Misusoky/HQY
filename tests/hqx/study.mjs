import {direct} from './main.mjs';
import {driver} from './driver.mjs';
import {strict as assert} from 'node:assert';
const extra='skillNumber,miniCard,craftMaterialsInBag,kitchenMaterialsInBag,FORMS,bazaar,completeGrade,libBook,libHeldBook,CourtyardPlanting,Wardrobe';
export function studyTests(){
  const practised={},products=[];
  for(const skill of ['琴','棋','书','画','歌','舞','女红','医术','香道','莳花','骑射']){
    const g=driver(1,{skills:skill==='骑射'?{}:{[skill]:40}},extra,{transaction:true});
    const {api,play,go,d,income,next}=g;
    play();income();
    const before=g.s.energy;
    if(skill==='骑射')go('polo');
    d('train',skill);
    const seed=g.s.mini.seed,first=g.s.mini.id;
    d('dropMini',first);
    assert.equal(g.s.energy,before);
    d('train',skill);assert.equal(g.s.mini.seed,seed);
    assert.throws(()=>d('settleMini',first,1));
    assert.throws(()=>d('rest'));
    const id=g.s.mini.id;
    assert.throws(()=>d('settleMini',id,2));
    d('settleMini',id,1);
    assert.throws(()=>d('settleMini',id,1));
    const samples=[];
    for(let j=0;j<3;j++){
      samples.push(api.miniCard(skill,['a','b','c','d']));
      d('train',skill);d('settleMini',g.s.mini.id,Number(!j));
    }
    assert.equal(new Set(samples).size,3);
    practised[skill]=api.skillNumber(skill);
    assert(api.skillNumber(skill)>(skill==='骑射'?0:40));
    if(skill!=='骑射')assert(g.s.repertoire?.length||g.s.inventory.some(it=>it.src==='功课'));
    const kind=({女红:'绣',医术:'药',香道:'香'})[skill];
    if(kind){
      const mat=api.craftMaterialsInBag().find(m=>m.kind===kind);
      const args=['craft',[mat.name],20,api.FORMS[kind][0]];
      const money=g.s.protagonist.silver,bag=JSON.stringify(g.s.inventory);
      d('make',...args);d('dropMini',g.s.mini.id);
      assert.equal(JSON.stringify(g.s.inventory),bag);
      d('make',...args);d('settleMini',g.s.mini.id,1);
      const made=g.s.inventory.at(-1);assert.equal(made.category,kind);
      products.push(made.name);assert.equal(g.s.protagonist.silver,money);
    }
    if(skill==='书'){
      go('studio');d('studio','字','kai','li',10,'白云');assert.equal(g.s.inventory.at(-1).inscription,'白云');
    }
    if(skill==='画'){
      next();go('kitchen');
      const names=api.kitchenMaterialsInBag().slice(0,2).map(x=>x.name);
      d('make','cook',names,20,'蒸');const drawer=g.s.mini.id;
      assert.throws(()=>d('settleMini',drawer,0));d('settleMini',drawer,1);
      const dish=g.s.inventory.at(-1);
      assert(dish.cook);d('use',dish.uid);assert.throws(()=>d('use',dish.uid));products.push(dish.name);
      go('library');d('book','seek');assert.throws(()=>d('book','seek'));
      const q=g.s.library.revealed[0];if(q&&api.libBook(q).tier<3){d('book','borrow',q);next();assert.equal(g.s.library.borrowed,null)}
    }
  }
  return {practised,products};
}
if(direct(import.meta.url))console.log(studyTests());
