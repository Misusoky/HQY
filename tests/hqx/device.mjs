// 独立 Chromium 上下文，真实本机静态文件。载好专属缓存后关闭服务、断网并刷新。
// 进度只从「设置」的正式入口导入，测试读取页面状态作断言，手势和按键交给浏览器。
import {phone,dir} from './phone.mjs';
import {serve,game} from '../../tools/hqx/serve.mjs';
import {worker} from '../../tools/hqx/pack.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
export function controls(f){
  const {page,tap,find,choose}=f;
  const save=async (raw,name='验收存档.json')=>{
    const url=page.url();
    const input=find('#loadFile');
    if(!await find('#sheet.on[data-pane="设置"]').count()){
      const entrance=find('[data-local="settings"]:visible, [data-do="open-设置"]:visible').first();
      if(!await entrance.count()){
        await page.reload();await tap('#screen-start [data-local="settings"]');
      }else await entrance.tap();
    }
    const expected=JSON.parse(raw).summary;
    await input.setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(raw)});
    const ok=find('#confirm [data-local=confirm]');
    await ok.waitFor();const at=performance.now();
    await ok.tap({timeout:40000});
    await page.waitForFunction(e=>state&&state.rev===e.rev&&state.turn===e.turn&&state.random===e.random&&
      !document.querySelector('#confirm').open&&!document.querySelector('#sheet').classList.contains('on'),expected,{timeout:40000});
    const restored=Math.round(performance.now()-at);
    assert.equal(page.url(),url);
    assert.equal(await page.evaluate(()=>Archive.exportText()),raw);
    return restored;
  };
  async function report(){
    return page.evaluate(()=>({seed:state?.seed,turn:state?.turn,stage:state?.scene?.step,story:state?.scene?.story,mode:state?.scene?.mode,
      location:state?.at,rev:state?.rev,entry:UI.pane?.key,body:document.querySelector('#sheet.on #sheetBody')?.innerText.slice(0,350),
      toast:document.querySelector('#toast')?.textContent.slice(0,130),end:state?.butterflyEnd?.id,energy:state?.energy,mini:state?.mini?.key}));
  }
  const importPath=path=>save(readFileSync(resolve(path),'utf8'));
  const close=()=>tap('#sheet.on [data-local=close]');
  const clickRow=async label=>find('button:visible:enabled').filter({hasText:label}).first().tap();
  const back=async()=>tap('#sheet.on .hqx-back');
  const step=async()=>{
    await tap('#stepLabel');if(await page.evaluate(()=>!!pageAnimation))await tap('#stepLabel');
  };
  const uiSetting=async()=>{
    await tap('#screen-start [data-local="settings"]');await choose('阅读');await choose('整句显示');await choose('存档');
  };
  return Object.assign(f,{report,save,importPath,close,clickRow,back,step,uiSetting});
}
export async function offlinePhone(label,test,set={}){
  assert.equal(worker(),readFileSync(join(game,'sw.js'),'utf8'),'文件有变，须重生成本作缓存清单');
  const seen=[],host=await serve(0,game,seen);
  const f=controls(await phone(set,host.base)),{page,context}=f;
  try{
    page.setDefaultTimeout(10000);
    await page.goto(host.base,{waitUntil:"domcontentloaded",timeout:40000});
    await page.waitForFunction(()=>packageStatus.includes('就绪')&&navigator.serviceWorker.controller,null,{timeout:90000});
    const before=seen.length;
    await host.close();await context.setOffline(true);
    await page.reload({waitUntil:"domcontentloaded",timeout:40000});
    await page.waitForSelector("#screen-start:visible");
    const at=performance.now();
    await f.uiSetting();
    const data=await test(f);
    const record={label,version:f.browser.version(),viewport:page.viewportSize(),offline:true,ms:Math.round(performance.now()-at),
      outside:f.outside,errors:f.errors,hostAfterClose:seen.length-before,data};
    assert.equal(seen.length,before);f.done();
    writeFileSync(join(dir,label+'-review.json'),JSON.stringify(record,null,2)+'\n');
    console.log(label,record.version,record.ms+'ms，断网刷新，外部请求 0，控制台错误 0');
    return record;
  }catch(e){
    console.error(f.errors,f.outside);
    try{console.error(await f.report());await f.shot(label+'-failure')}catch{}
    throw e;
  }finally{
    if(host.server.listening)await host.close();
    await f.browser.close();
  }
}
