// 无参数复核当前合成档。指定目录时另复核该目录内的 v513 和亲专档。
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {samples,validateSample} from './rules-samples.mjs';
import {checkMobile} from './rules-browser-fixture.mjs';

const dir=process.argv[2];
const list=dir?readdirSync(dir).filter(name=>/^\d\d-.*\.json$/.test(name)).sort()
  .map(name=>({name,data:JSON.parse(readFileSync(resolve(dir,name),'utf8'))})):samples();
if(dir)assert.deepEqual(list.map(x=>+x.name.slice(0,2)),[1,2,3,4,5,6,7,8,9]);
for(const row of list)validateSample(row);

await checkMobile(async({page,width,height,inside,tap})=>{
  const reset=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','设置','设置/存档','设置/API设置'])localStorage.setItem('hqy.guide.'+k,'1');
      callModel=()=>{throw Error('验收档应可直接读入，无须生成')};
    });
  };
  const snapshot=()=>page.evaluate(()=>[
    state.noticeRunId,phase,state.tutorialOpening?.phase??null,state.protagonist.name,
    courtLabel(state.protagonist.rank),state.protagonist.silver,state.protagonist.points,state.turn,
    state.pending?.map(k=>[k.id??null,k.t])||[],history.length,state.npcLife?.news?.length||0,
    state.heirs?.map(k=>[k.name,heirAgeOf(k)])||[],state.inventory?.map(it=>[it.name,it.count])||[],
    LifeEndings.available(state)
  ]);
  for(const {name,data} of list){
    const id=+name.slice(0,2),opening=id===2||id===3;
    await reset();
    await tap('#screen-start button:text-is("设置")');
    await tap('#sheetBody .sheet-snav button:text-is("存档")');
    const chooser=page.waitForEvent('filechooser');
    await tap('#sheetBody button:text-is("导入 JSON")');
    const dialog=page.waitForEvent('dialog');
    await (await chooser).setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    const prompt=await dialog;
    assert.match(prompt.message(),/导入将覆盖当前进度/);
    await prompt.accept();
    await page.waitForFunction(()=>Game._saveImport===null);
    const panel=opening?'#dreamModal.on #dreamTitle':'#globalbar';
    await page.locator(panel).waitFor();
    const before=await snapshot();
    assert.equal(before[0],'hqy-audit-'+name.slice(0,2));
    assert.equal(before[1],opening?'PROFILE':'FOCUS_SELECT');
    assert.equal(before[2],id===2?'heqin':id===3?'story':null);
    await inside(panel);
    await reset();
    await tap('#btnContinue');
    await page.locator(panel).waitFor();
    assert.deepEqual(await snapshot(),before,name+' 续读');
    if(id===2)assert.match(await page.locator(panel).textContent(),/大婚夜/);
    if(id===5)assert.ok(await page.evaluate(()=>state.npcLife.news.length===1&&!state.npcLife.news[0].read));
    if(id===8)assert.equal(before.at(-1).length,2);
    console.log(width+'×'+height,name,'导入、刷新、继续均一致');
  }
});
