import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offlinePhone} from './device.mjs';
const raw=readFileSync(new URL('./fixtures/expansion-morning.json',import.meta.url),'utf8');
for(const viewport of [{width:320,height:568},{width:390,height:844}]){
  await offlinePhone('story-expansion-'+viewport.width,async f=>{
    const {page,tap,act,save,read,shot}=f;
    for(const i of [0,1]){
      if(i){await page.reload({waitUntil:"domcontentloaded",timeout:40000});await tap('#screen-start [data-local="settings"]')}
      await save(raw,'expansion-morning.json');
      const before=await page.evaluate(()=>({story:state.scene.story,turn:state.turn,step:state.scene.step,kind:state.bedchamber.last.kind,rev:state.rev}));
      assert(before.story.startsWith('nightx.morning.'));assert.equal(before.kind,'me');assert.equal(before.step,'pick');
      assert.equal(await page.locator('#readChoices button[data-do=choose]:visible:enabled').count(),2);
      assert.equal(await page.locator('#shownDelta').innerText(),'');
      assert.equal(await page.locator('#readChoices button[data-do=choose] small:visible').count(),0);
      await shot('morning-'+viewport.width+'-pick-'+i);
      await act('choose',i);
      const qualitative=await page.locator('#shownDelta').innerText();
      assert(qualitative.includes('发生了变化'),qualitative);assert(!/[+-]\d|\d+点/.test(qualitative),qualitative);
      assert((await page.locator('#shownDelta').evaluate(e=>getComputedStyle(e).backgroundColor))!=='rgba(0, 0, 0, 0)');
      await shot('morning-'+viewport.width+'-feedback-'+i);
      assert.equal(await page.evaluate(id=>state.events[id].choice,before.story),i);
      const saved=await page.evaluate(()=>Archive.exportText());
      await page.reload({waitUntil:"domcontentloaded",timeout:40000});await tap('#btnContinue');
      assert.equal(await page.evaluate(()=>Archive.exportText()),saved);
      await read();
      assert.equal(await page.evaluate(()=>state.turn),before.turn+1);
      assert.equal(await page.evaluate(id=>state.events[id].count,before.story),1);
      console.log(viewport.width,i,'次晨剧情触屏、刷新、过旬通过');
    }
  },{viewport});
}
