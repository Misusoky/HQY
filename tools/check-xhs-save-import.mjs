// 小红书存档导入：大存档粘贴不回显全文（只记字数），确认后能解析进档；导出一键复制。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMobile} from './rules-browser-fixture.mjs';

const longSave=readFileSync(process.env.HQY_LONG_SAVE,'utf8');
const runtime=readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8');
assert.match(readFileSync('platforms/xhs/compile.cjs','utf8'),/AskConfirm\.ask\('导入将覆盖当前进度/,'覆盖确认走自绘弹窗');

await checkMobile(async({page,width,tap})=>{
  await page.addScriptTag({content:runtime});
  await page.evaluate(raw=>{
    window.__got=null;
    XhsRuntime.textBox('导入 JSON','',text=>{
      const save=readSave(JSON.parse(text),true);
      window.__got={len:text.length,turn:save.state.turn};
      return true;
    });
    const body=document.querySelector('[data-xhs-textbox] textarea');
    const ev=new Event('paste',{bubbles:true,cancelable:true});
    ev.clipboardData={getData:()=>raw};
    body.dispatchEvent(ev);
  },longSave);
  const box=page.locator('[data-xhs-textbox]');
  assert.equal(await box.locator('textarea').inputValue(),'','粘贴后不回显全文');
  assert.match(await box.locator('.sheet-note').textContent(),new RegExp('已粘贴 '+longSave.length+' 字'));
  const t0=Date.now();
  await tap('[data-xhs-textbox] button:text-is("确认导入")');
  await page.waitForFunction(()=>window.__got);
  const got=await page.evaluate(()=>window.__got);
  assert.equal(got.len,longSave.length);
  assert.ok(got.turn>=82,'长档旬号 '+got.turn);
  assert.ok(Date.now()-t0<3000,'导入不卡');
  // 导出：不回显全文，一键复制拿到完整存档
  await page.evaluate(raw=>{
    window.__copied=null;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:t=>{window.__copied=t;return Promise.resolve()}}});
    XhsRuntime.textBox('导出当前档',raw);
  },longSave);
  assert.equal(await box.locator('textarea').inputValue(),'','导出不回显全文');
  await tap('[data-xhs-textbox] button:text-is("复制存档")');
  await page.waitForFunction(()=>window.__copied);
  assert.equal(await page.evaluate(()=>window.__copied.length),longSave.length);
  assert.match(await box.locator('.sheet-note').textContent(),/已复制/);
  await tap('[data-xhs-textbox] button:text-is("关闭")');
  await page.evaluate(()=>{
    window.__small=null;
    XhsRuntime.textBox('导入 JSON','',text=>{window.__small=text;return true});
    const body=document.querySelector('[data-xhs-textbox] textarea');
    const ev=new Event('paste',{bubbles:true,cancelable:true});
    ev.clipboardData={getData:()=>'{"a":1}'};
    body.dispatchEvent(ev);
  });
  await tap('[data-xhs-textbox] button:text-is("确认导入")');
  await page.waitForFunction(()=>window.__small);
  assert.equal(await page.evaluate(()=>window.__small),'{"a":1}');
  await page.screenshot({path:'/tmp/xhs-save-import-'+width+'.png'});
});
console.log('check-xhs-save-import OK');
