import {direct} from './main.mjs';
import {offlinePhone} from './device.mjs';
import {dir} from './phone.mjs';
import {routeTests} from './routes.mjs';
import {resolve,join} from 'node:path';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
export async function finals(games){
  const rows=JSON.parse(readFileSync(join(games,'routes.json')));
  return await offlinePhone('endings',async f=>{
    const {page,act,tap,next,importPath,shot,find,exportFile}=f;
    const records=[];
    for(const row of rows){
      const {name,id}=row;
      const expected=readFileSync(join(games,id+'-end.json'),'utf8');
      const ms=await importPath(join(games,id+'.json'));
      if(id==='passed'){
        assert.equal(await page.evaluate(()=>state.frail),2);
        await next();
      }else{
        assert(await find('#hsScroll[data-scroll-unread]').count());
        await tap('#hsScroll');
        assert(!await find('#hsScroll[data-scroll-unread]').count());
        if(id==='phoenix')await shot('册后-收卷前');
        await act('ending-'+id);await tap('#confirm [data-local=confirm]');
      }
      await page.waitForSelector('#lifeCardImage:visible');
      await page.waitForFunction(()=>document.querySelector('#lifeCardImage')?.naturalWidth>0);
      const data=await page.evaluate(()=>{
        const b=state.butterflyEnd,c=document.querySelector('#lifeCardImage');
        return {id:b.id,turn:b.turn,seed:state.seed,caption:document.querySelector('#endScreen h1').textContent,
          card:b.card.title,width:c.naturalWidth,height:c.naturalHeight};
      });
      assert.equal(data.turn,row.turn);assert.equal(data.seed,row.seed);
      assert.equal(data.id,id);assert.equal(data.card,name);assert.equal(data.caption,name);
      assert(data.width>=600&&data.height>data.width);
      const actual=await page.evaluate(()=>Archive.exportText());
      assert.equal(actual,expected,'结局操作记录不同');
      await shot('结局-'+name);
      const png=page.waitForEvent('download');await tap('#lifeSave');await (await png).saveAs(join(dir,'卡-'+name+'.png'));
      await act('open-设置');await exportFile('终卷-'+name);
      assert.equal(readFileSync(join(dir,'终卷-'+name+'.json'),'utf8'),expected);
      assert.deepEqual(await page.evaluate(()=>Archive.catalog().ends.sort()),[id,...records.map(r=>r.id)].sort());
      records.push({...data,ms});console.log('导入、落幕、存卡并导出',name,ms);
    }
    assert.equal(records.length,13);
    await page.reload();await tap('#btnContinue');
    await page.waitForSelector('#lifeCardImage:visible');
    assert.equal(await page.evaluate(()=>Archive.catalog().ends.length),13);
    await act('open-藏卷');await shot('全结局图鉴');
    return records;
  });
}
if(direct(import.meta.url)){
  const games=process.argv[2]?resolve(process.argv[2]):join(dir,'routes');
  if(!process.argv[2])routeTests(games);
  await finals(games);
}
