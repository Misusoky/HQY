import {offlinePhone} from './device.mjs';
import {saveText} from './fixtures.mjs';
import {driver} from './driver.mjs';
import assert from 'node:assert/strict';
import {dir} from './phone.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

await offlinePhone('portraits',async f=>{
  const {page,save,read,shot,act}=f;
  const rows=[];
  for(const [id,number] of Object.entries({'fr-yun':72,'fr-jing':71,'fr-ke':74,'fr-su':73,'fr-luo':69,'fr-shen':70})){
    const g=driver(92+number,{},'Archive,dutyHere');
    g.play();g.income();
    let at;
    for(let i=0;i<12&&!at;i++){
      at=['qushui','garden','polo','gate'].find(k=>g.api.dutyHere(g.s,id,k));
      if(!at)g.next();
    }
    assert(at);g.go(at);
    await save(saveText(g));await act('open-遇见');await act('romance');
    writeFileSync(join(dir,'初见-'+id+'.json'),await page.evaluate(()=>Archive.exportText()));
    await read(()=> 'stop');
    const info=await page.evaluate(async()=>{
      const image=document.querySelector('#castFrame img');
      await image.decode();
      return {key:state.scene.actor,src:image.getAttribute('src'),width:image.naturalWidth,height:image.naturalHeight,story:state.scene.story};
    });
    assert.equal(info.key,id);
    assert.equal(info.src,'assets/avatars/'+number+'.jpg');
    assert.deepEqual([info.width,info.height],[384,384]);
    rows.push(info);await shot('meet-'+id);
    await read();
    console.log(info.key,info.story,info.src);
  }
  return rows;
});
