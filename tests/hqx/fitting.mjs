import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {join} from 'node:path';
import {writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';

const extra='Archive,Wardrobe,Dressing,FitPortraits,npcTasteOf,knownNpcTastes,affinity,festivalOf,xunSerial';
function start(transaction=false){
  const g=driver(1,{family:4},extra,{transaction});
  g.play();g.income();return g;
}
export function sewAll(){
  const g=start(),{api:{Wardrobe:w},s,d,income,next}=g;
  const suits=()=>w.owned(s).size;
  for(let t=0;t<260&&suits()<w.catalog.length;t++){
    income();
    const item=s.inventory.find(it=>it.bag==='fabric'&&it.count);
    if(item){
      const style=w.styles.find(v=>w.match(s,item,v).code==='ok');
      assert(style);
      if(s.protagonist.silver>=20){
        const size=suits();
        d('tailor',item.uid,style);
        assert.equal(suits(),size);
        next();assert.equal(suits(),size+1);
        continue;
      }
    }
    next();
  }
  assert.equal(suits(),w.catalog.length);
  return g;
}
export function fittingTest(out){
  const g=start(true),{api,d,go,play,next}=g;
  const {Wardrobe:w,Dressing:a}=api;
  const allowed=['haitang','brocade','','taoniang','qinghe',''];
  for(const clothes of [['wardrobe-001'],['brocade'],['haitang','jinXia'],['haitang','brocade','feideng'],
    ['haitang','brocade','',[...a.exclusive.keys()][0]],['haitang','brocade','','taoniang','qinghe','无主之物']]){
    const before=JSON.stringify(g.s);
    assert.throws(()=>d('outfit',...clothes,...allowed.slice(clothes.length)));
    assert.equal(JSON.stringify(g.s),before);
  }
  const rand=g.s.random;
  for(const x of a.ornaments){
    const id=a.recommend(x.part,a.stock(x.name),g.s.maid);
    assert(id&&a.heads[x.part][id]&&!a.exclusive.has(id));
  }
  d('outfit',...allowed);
  assert.throws(()=>d('outfit',...allowed));
  assert.equal(g.s.random,rand);
  saveText(g);
  const id=api.consorts().find(id=>w.visitLook(g.s,api.npcTasteOf(g.s,id)?.values));
  assert(id);
  go('liugong');const before=api.affinity(id);
  d('visit',id);
  assert(api.knownNpcTastes(g.s,id).length>=1&&api.affinity(id)>before);
  assert.throws(()=>d('outfit',...allowed));
  play();
  while(!api.festivalOf(g.s.time))next();
  d('feast');assert(g.s.wardrobeFeastAttire);
  play(undefined,()=>true);
  const fear=()=>g.s.protagonist.attributes.忌惮,f=fear();
  d('leave');assert.equal(fear(),Math.min(100,f+1));assert.throws(()=>d('leave'));assert(!g.s.wardrobeFeastAttire);
  saveText(g);
  const all=sewAll(),s=all.s;
  const asset=key=>assert(existsSync(new URL('../../hongqiangxu/assets/appearance/'+key+'.webp',import.meta.url)),key);
  for(const id of w.owned(s))asset(id);
  for(const id of Object.keys(a.heads.hair))asset('portraits/'+api.FitPortraits.hairSource(id));
  for(const id of Object.keys(a.heads.makeup))asset('portraits/'+id);
  const data=saveText(all);
  if(out){mkdirSync(out,{recursive:true});writeFileSync(join(out,'wardrobe.json'),data)}
  return {garments:w.catalog.length,dyes:Object.keys(w.dyes).length,turn:s.turn,ornaments:a.ornaments.length,
    makeup:Object.keys(a.heads.makeup).length,hair:Object.keys(a.heads.hair).length,recipient:id};
}
if(direct(import.meta.url))console.log(fittingTest(process.argv[2]));
