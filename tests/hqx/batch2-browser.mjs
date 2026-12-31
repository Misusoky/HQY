import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {offlinePhone} from './device.mjs';
for(const viewport of [{width:320,height:568},{width:390,height:844}]){
 await offlinePhone('batch2-'+viewport.width,async f=>{
  const {page,tap,act,save,read,shot}=f;
  for(const [i,file] of ['batch2-child','batch2-feast','batch2-maid','expansion-morning'].entries()){
   if(i){await page.reload({waitUntil:'domcontentloaded',timeout:40000});await tap('#screen-start [data-local="settings"]')}
   const raw=readFileSync(new URL('./fixtures/'+file+'.json',import.meta.url),'utf8');
   await save(raw,file+'.json');
   const before=await page.evaluate(()=>({story:state.scene.story,mode:state.scene.mode,step:state.scene.step,turn:state.turn,rev:state.rev}));
   assert.equal(before.step,'pick');if(file.startsWith('batch2'))assert(before.story.startsWith('life2.'));
   const buttons=page.locator('#readChoices button[data-do=choose]:visible:enabled');assert(await buttons.count()>0);
   assert.equal(await page.locator('#shownDelta').innerText(),'');
   await shot(file+'-'+viewport.width+'-before');
   await act('choose',0);
   const count=await page.evaluate(id=>state.events[id].count,before.story);assert(count>=1);
   const text=await page.locator('#shownDelta').innerText();
   assert(!/[+-]\\d|\\d+点/.test(text));if(text)assert(text.includes('发生了变化'));
   await shot(file+'-'+viewport.width+'-after');
   const raw2=await page.evaluate(()=>Archive.exportText());
   await page.reload({waitUntil:'domcontentloaded',timeout:40000});await tap('#btnContinue');
   assert.equal(await page.evaluate(()=>Archive.exportText()),raw2);
   await read();
   assert.equal(await page.evaluate(id=>state.events[id].count,before.story),count);
   console.log(viewport.width,file,'导入、选择、反馈、刷新、退出通过');
  }
 },{viewport});
}
