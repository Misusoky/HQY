import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {driver} from './driver.mjs';

export function splitCase(){
  for(let seed=682;seed<982;seed++){
    const game=driver(seed),{s,api,d,go,next,income}=game,early=new Set();game.play();
    for(let t=0;t<17&&!s.butterflyEnd;t++){
      income();
      for(const c of s.cases.filter(c=>c.view&&!c.closed)){
        const v=c.view;
        if(!v.by&&c.target!=='player')early.add(c.id);
        for(const way of ['book','copy','witness']){
          if(v.proof.includes(way)||way==='witness'&&c.step<1||s.energy<25)continue;
          go({book:'palaceOffice',copy:api.OFFENCES[c.topic].place,witness:'liugong'}[way]);
          d('trace',v.id,way);game.play();
        }
        if(!early.has(c.id)||!v.filed||!c.forged||v.proof.length!==3||s.energy<10)continue;
        assert(v.notes.some(x=>x.tampered));
        const branch=driver(seed);
        for(const move of game.history)branch.d(...move);
        assert.deepEqual(s,branch.s);
        const at=s.turn,due=v.due,archive=[...game.history];
        const {target,by,id}=c;
        const getRow=g=>g.api.currentViews().find(x=>x.id===id);
        for(const g of [game,branch])g.go('palaceOffice');
        branch.d('respond',id,'submitted');
        for(const g of [game,branch])while(g.s.turn<due)g.next();
        assert(getRow(branch).status==='已结'&&branch.s.provedForgery);
        const unopposed=getRow(game).notes.at(-1).text;
        const opposed=getRow(branch).notes.at(-1).text;
        if(!unopposed.includes('照状作了处分'))break;
        assert(opposed.includes('嫌疑已清'));
        assert(s.npcs[by].silver>branch.s.npcs[by].silver);
        return {seed,at,due,id,by,target,opposed,unopposed,archive};
      }
      next();
    }
  }
  assert.fail('没有找到对证的分歧');
}
if(direct(import.meta.url)){
  const {archive,...result}=splitCase();console.log(result);
}
