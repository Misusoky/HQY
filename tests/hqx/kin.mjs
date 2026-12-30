import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';

const extra='Archive,TEAHOUSE_ENERGY,TEAHOUSE_FEE,OLD_FRIENDS,kinReady,promotionReady,familyContactBook,familyAid,marketKey,wisdomOf';
function run(seed,family){
  const g=driver(seed,{family},extra,{transaction:true});
  g.play();g.income();
  return g;
}
export function kinTest(){
  let visits=0,letters=0,aid=0,found=0;
  for(let i=0;i<6;i++){
    const g=run(313,i);
    const {api,d,next,income,go,play}=g,h=()=>g.s.familyHouse;
    assert.throws(()=>d('contact',0,'aid'));
    d('familyStory');play();assert.throws(()=>d('familyStory'));
    for(let j=0;j<h().people.length;j++){
      d('contact',j,'chat');assert.throws(()=>d('contact',j,'chat'));
    }
    next();next();income();
    for(const p of h().people){
      assert.equal(p.letters,1);assert(h().mail.find(m=>m.sender===p.role));letters++;
    }
    go('family');d('familyStory');play();
    assert(api.kinReady());
    for(let j=0;j<h().people.length;j++){
      d('contact',j,'chat');assert(g.s.scene.lines[0].who===h().people[j].role);play();visits++;
    }
    d('contact',0,'aid');
    const first=h().request.aid,coin=g.s.protagonist.silver;
    assert.throws(()=>d('contact',0,'aid'));next();
    if(first.silver)assert.equal(g.s.protagonist.silver,coin+first.silver);
    if(first.book)assert(g.s.library.owned.includes(first.book));
    if(first.gift)assert(g.s.inventory.some(x=>x.name===first.gift&&!x.mat));
    if(first.lead)assert(h().lead);
    assert(!h().request);aid++;
    for(let gap=0;gap<6;gap++){
      assert.throws(()=>d('contact',0,'aid'));next();income();
    }
    const book=api.familyContactBook(0);
    assert(book);
    const before=g.s.protagonist.silver;
    d('contact',0,'book');
    assert.equal(before,g.s.protagonist.silver);
    next();assert.equal(g.s.protagonist.silver,before-book.copy);
    assert(!api.familyContactBook(0));assert(g.s.library.owned.includes(book.id));found++;
    saveText(g);
  }
  const g=run(7,4),{api,d,next,play,go,income}=g;
  for(let stage=1;stage<=3;stage++){
    for(const k of Object.keys(api.OLD_FRIENDS)){
      go(k);d('friend',k);play();
      const f=g.s.familyHouse.friends[k];
      assert.equal(f.stage,stage);
      assert.throws(()=>d('friend',k));
      if(k==='teahouse'){
        const before=g.s.energy,money=g.s.protagonist.silver,level=api.wisdomOf(g.s);
        if(api.marketKey()!==g.s.lastTeahouseMonth){
          d('explore');
          assert.equal(g.s.energy,before-api.TEAHOUSE_ENERGY);
          assert.equal(g.s.protagonist.silver,money-api.TEAHOUSE_FEE);
          assert.equal(api.wisdomOf(g.s),level+1);
          play();
        }
        assert.throws(()=>d('explore'));
      }
    }
    next();income();
  }
  for(const k of Object.keys(api.OLD_FRIENDS)){
    d('contactFriend',k);assert.throws(()=>d('contactFriend',k));
  }
  assert(!g.s.inventory.some(x=>x.src==='吴巧娘'||x.src==='桑宜'));
  next();assert.equal(g.s.inventory.filter(x=>x.src==='吴巧娘'||x.src==='桑宜').length,2);
  assert.throws(()=>d('contactFriend','temple'));
  saveText(g);
  return {visits,letters,aid,found,city:Object.keys(g.s.familyHouse.friends).length};
}
if(direct(import.meta.url))console.log(kinTest());
