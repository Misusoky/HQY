// 完整寿程和册命进度分开跑。只改开局与行动次序，不直接改位份、好感或故事阶段。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {lifespan,checkRoster} from './lifespan.mjs';
import {royal} from './routes.mjs';
export function survey(mode,count){
  assert(['rank','life'].includes(mode));
  const rows=[];
  for(let i=0;i<count;i++){
    if(mode==='life'){
      // 同一身世、同一种子各走两种历法，包含至少一个完整六身世轮次。
      const seed=[57,96,109,224,46,89][Math.floor(i/2)%6]+Math.floor(i/12)*60;
      const row=lifespan(seed,i%2===0);
      assert.equal(row.entered,52);
      rows.push(row);
    }else{
      const seed=811+i,fast=seed%2===0,g=royal('phoenix',seed,fast);
      const {s,api}=g;
      const roster=checkRoster(s,api);
      assert(api.LifeEndings.available(s).includes('phoenix'));
      rows.push({seed,fast,turn:s.turn,ranks:g.progress,final:s.protagonist.rank,
        silver:s.protagonist.silver,hp:s.protagonist.attributes.体质,roster});
    }
    console.log(mode,rows.at(-1).seed,rows.at(-1).fast,rows.at(-1).turn,rows.at(-1).ending||rows.at(-1).final);
  }
  const summarize=fast=>{
    const list=rows.filter(w=>w.fast===fast);
    const vals=list.map(w=>w.turn).sort((a,b)=>a-b);
    return {n:list.length,min:vals[0],median:vals[Math.floor((vals.length-1)/2)],max:vals.at(-1)};
  };
  return {mode,normal:summarize(false),fast:summarize(true),rows};
}
if(direct(import.meta.url)){
  const [mode='rank',file,count]=process.argv.slice(2);
  const r=survey(mode,+(count||(mode==='rank'?48:12)));
  if(file)writeFileSync(file,JSON.stringify(r,null,2)+'\n');
  console.log(r.normal,r.fast);
}
