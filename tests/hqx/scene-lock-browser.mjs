import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offlinePhone} from './device.mjs';

for(const viewport of [{width:320,height:568},{width:390,height:844}]){
  await offlinePhone('scene-lock-'+viewport.width,async f=>{
    const {page,tap,act,save,read,shot}=f;
    const result=[];
    for(const file of ['attire-crossing-loom','attire-crossing-opera']){
      const raw=readFileSync(new URL('./fixtures/'+file+'.json',import.meta.url),'utf8');
      for(const i of [0,1]){
        if(result.length){await page.reload({waitUntil:"domcontentloaded",timeout:40000});await tap('#screen-start [data-local="settings"]')}
        await save(raw,file+'.json');
        const before=await page.evaluate(()=>({story:state.scene.story,who:state.scene.actor,turn:state.turn,affinity:affinity(state.scene.actor),step:state.scene.step}));
        assert.equal(before.affinity,30);assert.equal(before.turn,26);assert.equal(before.step,'pick');
        assert.equal(await page.locator('#readChoices button[data-do=choose]:visible:enabled').count(),2);
        await shot(file+'-'+viewport.width+'-before-'+i);
        await act('choose',i);
        const chosen=await page.evaluate(id=>({step:state.scene.step,choice:state.events[id].choice,count:state.events[id].count}),before.story);
        assert.deepEqual(chosen,{step:'reply',choice:i,count:1});
        const saved=await page.evaluate(()=>Archive.exportText());
        await page.reload({waitUntil:"domcontentloaded",timeout:40000});await tap('#btnContinue');
        assert.equal(await page.evaluate(()=>Archive.exportText()),saved);
        await read();
        const final=await page.evaluate(id=>({scene:state.scene,event:state.events[id]}),before.story);
        assert.equal(final.scene,null);assert.equal(final.event.count,1);assert.equal(final.event.choice,i);
        result.push({file,i,who:before.who,saved:true});
        console.log(viewport.width,file,i,'触屏结算、刷新、退出通过');
      }
    }
    return result;
  },{viewport});
}
