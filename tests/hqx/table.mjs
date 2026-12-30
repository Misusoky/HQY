import {offlinePhone} from './device.mjs';
import {banquetPath} from './banquet.mjs';
import assert from 'node:assert/strict';

await offlinePhone('table',async f=>{
  const {page,save,home,tap,choose,act,shot,read,close,find}=f;
  const rows=[];
  const compare=async raw=>{
    const copy=await page.evaluate(()=>Archive.exportText());
    assert.deepEqual(JSON.parse(copy).moves.slice(-18),JSON.parse(raw).moves.slice(-18));
    assert.equal(copy,raw);
  };
  const office=async()=>{await act('open-理事');await choose('掌宴')};
  const palace=()=>tap('[data-tab="宫务"]');
  for(const mode of ['rescue','noSeat','resign','keep']){
    const {g,raw,before,enter,result,gained}=banquetPath(mode,true);
    await save(raw);await office();await shot('领宴-'+mode);
    await choose(mode==='resign'?'请乐工加演':mode==='keep'?'裁减席面':'另备侧席');
    if(mode!=='keep'){
      await choose('请来核签');
      await choose('请作副手',1);
      const names=await page.evaluate(()=>[feastJob()?.lead,feastJob()?.second]);
      assert.deepEqual(names,[g.a,g.b]);await shot('副手-'+mode);
      if(mode==='noSeat')await choose('撤下侧席');
      if(mode==='resign'){
        await choose('领差');await choose('交回宫印');await tap('#confirm [data-local=confirm]');await choose('掌宴');
        await shot('交印');
        assert(!(await find('#sheetBody').innerText()).includes('请来核签'));
      }
    }
    await compare(before);
    await close();await home();await compare(enter);
    await page.reload();await tap('#btnContinue');await compare(enter);
    await palace();await act('feast');
    const content=await page.evaluate(()=>state.scene.lines.map(l=>l.text));
    assert(content.some(x=>x.includes(result)));
    await read(async q=>{
      if((await find('#spoken').innerText()).includes(result))await shot('席上-'+mode);
      return q.step==='menu'?'stop':0;
    });
    await read();
    await compare(g.finished);
    await palace();
    assert.equal(await find('[data-do=feast]:visible').count(),0);
    if(mode==='keep'){
      await shot('是否留任');await choose('接下席册');
      assert(await page.evaluate(()=>feastHolder()===FEAST_ME&&!feastRenewal()));
      assert.equal(await find('[data-do=feastDuty]:visible').count(),0);
    }
    await close();rows.push({mode,result,gained});console.log(mode,gained);
  }
  return rows;
});
