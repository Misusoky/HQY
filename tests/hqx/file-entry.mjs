// 可选的第二浏览器验证。先生成整包，再从磁盘打开，不访问测试服务器。
// 参数为回归结果目录，可通过第二个参数改用解压后的目录。
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const puppeteer=createRequire(import.meta.url)('puppeteer-core');
assert(process.env.HQX_FIREFOX&&process.argv[2],'请指定 HQX_FIREFOX 路径和回归结果目录');
const root=resolve(process.argv[2]),build=resolve(process.argv[3]||join(root,'build'));
const savePath=k=>join(root,'saves',k+'.json');
const out=join(root,'browser','firefox');mkdirSync(out,{recursive:true});
const browser=await puppeteer.launch({browser:'firefox',executablePath:resolve(process.env.HQX_FIREFOX),headless:true,timeout:60000});
const review=[];
try{
  for(const [label,entry] of [['目录','hongqiangxu/index.html'],['单文件','hongqiangxu.html']]){
    const start=Date.now(),page=await browser.newPage(),url=pathToFileURL(join(build,entry)).href;
    const errors=[],external=[],files=new Set();
    page.setDefaultTimeout(25000);await page.setViewport({width:390,height:844});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{
      if(/^https?:/.test(r.url()))external.push(r.url());
      if(r.url().startsWith('file:'))files.add(r.url());
    });
    // Firefox BiDi 不一定报告 file: 导航。另核 location、资源时序和当前入树的资源路径。
    const inspect=async ()=>{
      assert.equal(page.url(),url);
      const refs=await page.evaluate(()=>[location.href,...performance.getEntriesByType('resource').map(x=>x.name),
        ...[...document.querySelectorAll('img[src],script[src],source[src],audio[src],link[href]')].map(el=>el.src||el.href)]
        .filter(x=>x&&/^(file|https?):/.test(x)));
      for(const ref of refs){if(ref.startsWith('file:'))files.add(ref);else external.push(ref)}
    };
    const shot=async n=>{await inspect();await page.screenshot({path:join(out,label+'-'+n+'.png')})};
    const show=async sel=>await page.waitForSelector(sel,{visible:true});
    const click=async sel=>{await show(sel);await page.click(sel)};
    const same=async k=>assert.equal(await page.evaluate(()=>Archive.exportText()),readFileSync(savePath(k),'utf8'));
    async function load(k){
      await click('#screen-start [data-local=settings]');
      await show('#sheet.on');
      const input=await page.$('#loadFile');
      await input.uploadFile(savePath(k));
      await click('#confirm[open] [data-local=confirm]');
      await page.waitForFunction(()=>!!state&&!document.querySelector('#confirm').open);
      await same(k);
    }
    try{
      await page.goto(url,{timeout:90000});await show('#btnNew');
      assert.equal(await page.title(),'红墙序');
      const status=await page.evaluate(()=>packageStatus);
      assert(status.startsWith(label+'版'));
      await shot('开卷');
      await load('fixtures/early');
      await show('#screen-main.active');
      await page.reload();await click('#btnContinue:enabled');await same('fixtures/early');
      await click('#hsDressing');await show('#fitting[open] .fit-stage canvas');
      await page.waitForFunction(()=>!document.querySelector('.fit-stage canvas').hidden&&document.querySelector('.fit-stage canvas').width>0);
      await shot('试衣');const fitting=await page.$eval('#fitState',el=>el.textContent);
      await click('#fitting button[data-local=undress]');
      await page.reload();await load('garden/park-0-scene');
      await show('#reading');await shot('御花园');
      for(let i=0;i<18;i++){
        const stage=await page.evaluate(()=>state.scene?.step);
        if(stage==='pick')break;
        assert.equal(stage,'reading');await click('#stepLabel');
      }
      await click('#reading [data-do=choose]');
      assert.equal(await page.evaluate(()=>state.events['park.ink']?.choice),0);
      const updated=await page.evaluate(()=>Archive.exportText());
      await page.reload();await click('#btnContinue:enabled');
      assert.equal(await page.evaluate(()=>Archive.exportText()),updated);
      let lifespan=null;
      if(existsSync(savePath('yearbook/at-seventy'))){
        // 用另一套 JS 引擎重演同一份七十岁普通档，不能用首尾摘要替代中间行动。
        const key='yearbook/at-seventy';
        await page.reload();page.setDefaultTimeout(120000);
        const then=Date.now();
        await load(key);
        await page.waitForFunction(()=>document.querySelector('#lifeCardImage')?.naturalWidth>0);
        lifespan=await page.evaluate(()=>({age:state.protagonist.age,people:state.roster.length,
          ending:state.butterflyEnd.id,rev:state.rev,turn:state.turn,width:document.querySelector('#lifeCardImage').naturalWidth}));
        assert.equal(lifespan.age,70);assert.equal(lifespan.people,60);assert.equal(lifespan.ending,'age');
        assert.equal(lifespan.rev,JSON.parse(readFileSync(savePath(key),'utf8')).moves.length);
        lifespan.ms=Date.now()-then;await shot('七十岁收卷');
      }
      await inspect();assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      if(label==='单文件')assert.deepEqual([...files],[url]);
      const row={label,version:await browser.version(),viewport:page.viewport(),status,protocol:'file:',fitting,
        physicalResources:files.size,lifespan,external,errors,ms:Date.now()-start};
      review.push(row);console.log(JSON.stringify(row));
    }catch(e){
      await page.screenshot({path:join(out,label+'-问题.png')});
      console.error(errors,external,await page.evaluate(()=>[document.title,document.querySelector('#toast')?.textContent,
        document.querySelector('#sheet.on')?.dataset.pane,document.querySelector('#reading:not([hidden])')?.innerText.slice(0,120)]));throw e;
    }finally{await page.close()}
  }
  writeFileSync(join(out,'file-review.json'),JSON.stringify(review,null,2)+'\n');
}finally{await browser.close()}
