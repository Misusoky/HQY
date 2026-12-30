// 按最终索引逐个导入。每次重载回到标题，覆盖读档时的对白、小游戏、地图、结局卡等不同界面。
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {offlinePhone} from './device.mjs';
const folder=resolve(process.argv[2]||'验收存档');
const paths=readdirSync(folder,{recursive:true}).filter(f=>f.endsWith('.json')).sort();
const document=readFileSync(join(folder,'README.md'),'utf8');
assert.deepEqual([...document.matchAll(/\]\(([^()\n]+\.json)\)/g)].map(m=>m[1]).sort(),paths);
assert(paths.length>0);
await offlinePhone('handover',async f=>{
  const {page,save,tap}=f;
  const data=[];
  for(const path of paths){
    const text=readFileSync(join(folder,path),'utf8');
    try{
      if(data.length){
        await page.reload();await tap('#screen-start [data-local="settings"]');
      }
      const ms=await save(text,path.split('/').at(-1));
      const {summary}=JSON.parse(text);
      if(summary.end)await page.waitForFunction(()=>document.querySelector('#lifeCardImage')?.naturalWidth>0);
      const mode=await page.evaluate(()=>{
        const seen=k=>document.querySelector(k)?.getBoundingClientRect().width>0;
        if(state.butterflyEnd)return seen('#endScreen')&&'end';
        if(state.scene)return seen('#reading')&&'read';
        if(state.mini)return UI.runningMini?.m===state.mini&&!!UI.runningMini.board&&'board';
        if(state.at==='home')return seen('#screen-main.active')&&'home';
        return seen('#placeview.on,#mapview.on,#cityview.on')&&'place';
      });
      assert(mode,'未显示预期场景');
      const expected=summary.end?'end':summary.board?'board':summary.step?'read':summary.at==='home'?'home':'place';
      assert.equal(mode,expected);
      assert.equal(await page.evaluate(()=>localStorage.getItem(Archive.prefix+'auto')),text);
      data.push({path,ms,mode,rev:summary.rev});
      console.log(data.length,mode,ms+'ms',path);
    }catch(e){
      console.error('导入异常',path);throw e;
    }
  }
  return data;
});
