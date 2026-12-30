// 直接打开验收包中的离线手册，检查相对链接、查找、相册、原图及手机宽度。
import assert from 'node:assert/strict';
import {join,resolve} from 'node:path';
import {statSync,readFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const puppeteer=createRequire(import.meta.url)('puppeteer-core');
assert(process.env.HQX_FIREFOX&&process.argv[2],'请指定 HQX_FIREFOX 和解压后的文件夹');
const home=resolve(process.argv[2]),book=pathToFileURL(join(home,'验收手册.html'));
const tests=JSON.parse(readFileSync(join(home,'docs/红墙序验收数据/samples.json')));
const gallery=process.env.HQX_RESULTS;
const browser=await puppeteer.launch({browser:'firefox',executablePath:resolve(process.env.HQX_FIREFOX),headless:true,timeout:60000});
try{
  const page=await browser.newPage(),errors=[],outside=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url()))outside.push(r.url())});
  if(gallery)mkdirSync(gallery,{recursive:true});
  const photo=async key=>{if(gallery)await page.screenshot({path:join(gallery,key+'.png')})};
  await page.setViewport({width:390,height:844});
  await page.goto(book.href);
  const refs=await page.evaluate(()=>Array.from(document.querySelectorAll('a[href],img[src]'),p=>p.href||p.src));
  for(const ref of refs){
    const link=new URL(ref);
    assert.equal(link.protocol,'file:');
    assert(statSync(fileURLToPath(link)).size>0,link.href);
  }
  const navigate=async k=>{
    await page.evaluate(k=>document.querySelector('nav [href="#'+k+'"]').click(),k);
    await page.waitForFunction(k=>document.getElementById(k).hidden===false,{},k);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k+' 超过视口');
  };
  await navigate('checklist');await photo('01-验收');
  const set=async(k,query)=>{
    await page.evaluate((k,v)=>{
      const f=document.querySelector('#'+k+' input');
      f.value=v;f.dispatchEvent(new Event('input'));
    },k,query);
    return page.evaluate(k=>document.querySelectorAll('#'+k+' tbody tr:not([hidden])').length,k);
  };
  await navigate('saves');
  assert.equal(await set('saves',''),tests.paths.length);
  assert.equal(await set('saves','交证或旁观'),1);
  assert.equal(await page.$$eval('#saves a[download]',a=>a.length),tests.paths.length);
  await photo('02-存档');
  await navigate('stories');assert.equal(await set('stories',''),426);
  assert.equal(await set('stories','audience.0'),1);
  await photo('03-事件');
  await navigate('photos');
  await page.select('#pick','royal');
  const pics=await page.$$eval('section:not([hidden])[data-gallery] img',a=>a.length);
  assert.equal(pics,6);
  await page.click('[data-gallery=royal] button');
  await page.waitForFunction(()=>document.querySelector('dialog[open] img')?.naturalWidth>0);
  const first=await page.$eval('dialog img',img=>img.src);
  await page.click('#next');await page.waitForFunction(v=>{const img=document.querySelector('dialog img');return img.src!==v&&img.naturalWidth>0},{},first);
  await photo('04-画面');await page.click('#close');
  for(const width of [320,412,1280]){
    await page.setViewport({width,height:800});
    for(const k of ['checklist','play','tests','audit','saves','stories','photos'])await navigate(k);
  }
  await photo('05-图册');
  assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  console.log('手册正常，相对链接与图像',refs.length,'项，存档',tests.paths.length,'份，事件 426 条，四种宽度通过');
}finally{await browser.close()}
