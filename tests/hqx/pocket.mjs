// 轻量手册只载入一个 HTML，关掉服务和网络后仍可取到与正式交接一致的进度。
import {readFileSync} from 'node:fs';
import {resolve,join,dirname,basename} from 'node:path';
import assert from 'node:assert/strict';
import {phone} from './phone.mjs';
import {serve} from '../../tools/hqx/serve.mjs';
assert(process.argv[2],'用法 node tests/hqx/pocket.mjs <单文件手册路径>');
const guide=resolve(process.argv[2]),seen=[];
const host=await serve(0,dirname(guide),seen);
const f=await phone({},host.base),{page,shot,find,tap,context}=f;
try{
  page.on('requestfailed',r=>console.error('未能加载',r.url().slice(0,125)));
  page.on('console',m=>{if(m.type()==='error')console.error(m.location().url?.slice(0,135),m.text().slice(0,150))});
  await page.goto(host.base+encodeURIComponent(basename(guide)));
  await host.close();await context.setOffline(true);
  const go=async k=>{
    await tap('nav a[href="#'+k+'"]');
    await find('article#'+k+':visible').waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),k);
  };
  await shot('手册');
  await tap('#checklist input');assert(await find('#checklist input').first().isChecked());
  await go('saves');
  const links=await find('#saves a[download]').evaluateAll(links=>links.map(link=>({
    name:link.download,folder:link.closest('.table').previousElementSibling.previousElementSibling.textContent.split('　')[0],
    body:link.href
  })));
  assert.equal(links.length,110);
  for(const {name,folder,body} of links){
    assert(body.startsWith('data:application/json;base64,'));
    assert(Buffer.from(body.split(',')[1],'base64').equals(readFileSync(join('验收存档',folder,name))),name);
  }
  await find('#saves input').fill('交证或旁观');
  assert.equal(await find('#saves h2:visible').count(),1);
  assert.equal(await find('#saves tbody tr:visible').count(),1);await shot('抽取进度');
  const receive=page.waitForEvent('download');
  await tap('#saves a[download]:visible');
  const file=await receive;
  assert.equal(file.suggestedFilename(),'02-交证或旁观.json');
  assert(readFileSync(await file.path()).equals(readFileSync(join('验收存档','04-暗流与审案',file.suggestedFilename()))));
  await go('stories');
  assert.equal(await find('#stories tbody tr').count(),426);
  await find('#stories input').fill('audience.0');
  assert.equal(await find('#stories tbody tr:visible').count(),1);await shot('选故事');
  await page.setViewportSize({width:320,height:568});
  for(const k of ['tests','audit','checklist','play','saves','stories'])await go(k);
  assert.equal(seen.length,1);
  f.done();console.log('轻量手册断网可查，110 份存档逐一对照，表中下载结果一致');
}finally{
  if(host.server.listening)await host.close();
  await f.browser.close();
}
