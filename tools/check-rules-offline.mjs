// 在回环地址安装真实 Service Worker。浏览器使用空白配置，不访问真实接口或正式存档。
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
import {once} from 'node:events';
import vm from 'node:vm';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.');
const worker=await readFile('sw.js','utf8');
const {files,current}=vm.runInNewContext(worker+'\n;({files:ASSETS,current:ASSET_CACHE})',{self:{addEventListener(){}}});
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.md':'text/markdown','.svg':'image/svg+xml',
  '.webp':'image/webp','.wav':'audio/wav','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2',
  '.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const unexpected=[];
const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://127.0.0.1/').pathname;
  if(req.method!=='GET'||path.startsWith('/home/api/')){
    unexpected.push(req.method+' '+path);res.writeHead(405);res.end();return;
  }
  if(path==='/home/index.html'){
    res.writeHead(308,{Location:'/home/'});res.end();return;
  }
  const name=path==='/home/'?'index.html':decodeURIComponent(path.slice(6));
  const file=resolve(root,name);
  if(!path.startsWith('/home/')||!file.startsWith(root+sep)||!mime[extname(file)]){
    res.writeHead(404);res.end();return;
  }
  try{
    const body=await readFile(file);
    res.writeHead(200,{'Content-Type':mime[extname(file)],'Cache-Control':'no-store'});res.end(body);
  }catch(err){
    unexpected.push(path+' '+err.message);res.writeHead(404);res.end();
  }
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const base='http://127.0.0.1:'+server.address().port+'/home/';
let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const ctx=await browser.newContext({viewport:{width:375,height:720},isMobile:true,hasTouch:true,locale:'zh-CN',serviceWorkers:'allow'});
  ctx.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))unexpected.push(r.url())});
  const page=await ctx.newPage();
  page.on('pageerror',err=>unexpected.push(err.stack));
  page.setDefaultTimeout(18000);
  await page.goto(base);
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await page.evaluate(async({current,files})=>{
    const c=await caches.open(current),timeout=performance.now()+18000;
    for(;;){
      const list=new Set((await c.keys()).map(k=>k.url));
      const missing=files.filter(path=>!list.has(new URL(path,location.href).href));
      if(!missing.length)return;
      if(performance.now()>timeout)throw Error('预缓存缺项 '+missing.join(' '));
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  },{current,files:[...files]});
  const report=await page.evaluate(async current=>{
    callModel=()=>{throw Error('禁止生成')};
    for(const id of ['screen-main','butterflyDialog','butterflyDialog/初遇','butterflyDialog/问答','butterflyDialog/手册','butterflyDialog/附档'])
      localStorage.setItem('hqy.guide.'+id,'1');
    state=normalizeState(buildHeqinOpening());history=[];
    state.protagonist.points=117;
    state.protagonist.silver=27.25;
    state.inventory=[itemFlags({name:'宫花一匣',count:2,kind:'首饰'})];
    delete state.tutorialOpening;
    if(!persistCurrent())throw Error('未写出离线演练档');
    const active=await caches.open(current);
    const html=await (await active.match('./index.html')).text();
    const game=[...document.scripts].find(s=>s.src.includes('/js/game.js?')).src;
    // 制造一份有独立 URL 的完整旧入口。复用真实脚本，切换只验证缓存，不伪造版本间的玩法差异。
    const old=await caches.open('hqy-71·assets');
    const before=new URL(game);before.search='?v=71';
    const previousHtml=html.replace('js/game.js'+new URL(game).search,'js/game.js?v=71');
    await old.put('./index.html',new Response(previousHtml,{headers:{'Content-Type':'text/html'}}));
    const hit=await active.match(game);
    if(!hit)throw Error('未命中脚本 '+game+'，已存 '+(await active.keys()).filter(r=>r.url.includes('game.js')).map(r=>r.url));
    await old.put(before.href,hit.clone());
    await old.put('./fixture-backup',hit);
    return {name:state.protagonist.name,serial:state.turn,game};
  },current);
  await ctx.setOffline(true);
  await page.evaluate(async({current,game})=>{
    if(!await (await caches.open(current)).delete(game))throw Error('未能模拟升级未完成');
  },{current,game:report.game});
  async function reload(expect){
    const response=await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(response.status(),200);
    assert.ok(response.fromServiceWorker());
    assert.equal(await page.evaluate(()=>[...document.scripts].find(s=>s.src.includes('/game.js?')).src),expect);
    const visible=await page.evaluate(async()=>{
      callModel=()=>{throw Error('禁止生成')};
      const doc=await (await fetch(document.querySelector('script[src*="butterfly.js?"]').src)).text();
      const url=doc.match(/\.\/docs\/butterfly-manual\.md\?v=\d+/)[0];
      const text=await (await fetch(url)).text();
      Game.continueGame();
      return {guide:text.startsWith('# 《红墙引》玩家手册'),name:state.protagonist.name,serial:state.turn,
        points:state.protagonist.points,silver:state.protagonist.silver,items:state.inventory.map(it=>[it.name,it.count])};
    });
    assert.deepEqual(visible,{guide:true,name:report.name,serial:report.serial,points:117,silver:27.25,items:[['宫花一匣',2]]});
    assert.deepEqual(unexpected,[]);
  }
  await reload(new URL('js/game.js?v=71',base).href);
  await page.evaluate(async({current,game})=>{
    const backup=await (await caches.open('hqy-71·assets')).match('./fixture-backup');
    await (await caches.open(current)).put(game,backup);
  },{current,game:report.game});
  await reload(report.game);
  await page.evaluate(async()=>{
    const timeout=performance.now()+12000;
    while(await caches.has('hqy-71·assets')){
      if(performance.now()>timeout)throw Error('资源补齐后没有清理上版');
      await new Promise(resolve=>requestAnimationFrame(resolve));
    }
  });
  assert.deepEqual(unexpected,[]);
  // 断网状态下用已缓存手册走授权、改动重审及只扣一次的触屏路径，接口本身只用内存回包。
  await page.evaluate(()=>{
    localStorage.setItem(SET_KEY,JSON.stringify({apiKey:'模拟密钥',baseUrl:'https://guide.invalid/v1',model:'演练'}));
    window.guideCalls=[];
    callModel=async(question,opts)=>{
      guideCalls.push({question,messages:opts.messages,endpoint:opts.approvedEndpoint});
      return JSON.stringify({status:'answer',answer:'请核对待办中的收礼记录。'});
    };
  });
  const tap=selector=>page.locator(selector).tap({timeout:4500});
  await tap('#hsButterfly');await tap('#butterflyMeet button');
  await tap('#butterflyManual > summary');
  await page.locator('#butterflyManualBody details').first().waitFor({state:'visible'});
  await tap('#butterflyManual > summary');
  await page.fill('#butterflyQuestion','礼物送到了吗？');
  await tap('#butterflyUseSave');
  assert.equal(await page.locator('#butterflyDialog input[type=checkbox]:visible').count(),1);
  assert.equal(await page.textContent('#butterflyAsk'),'预览本次发送');
  await tap('#butterflyAsk');
  const preview=()=>page.textContent('#butterflyReviewPayload');
  assert.equal(JSON.parse(await preview()).游戏信息.行囊[0].件数,2);
  await page.evaluate(()=>state.inventory[0].count--);
  await tap('#butterflySendApproved');
  assert.equal(await page.evaluate(()=>guideCalls.length),0);
  assert.match(await page.textContent('#butterflyStatus'),/重新预览/);
  await tap('#butterflyAsk');
  const shown=await preview();
  assert.equal(JSON.parse(shown).游戏信息.行囊[0].件数,1);
  assert.deepEqual(Object.keys(JSON.parse(shown).游戏信息),['状态与资源','行囊','待办和命途','才艺与功课','宫谱和子女']);
  await tap('#butterflySendApproved');
  await page.locator('#butterflyAnswer').waitFor({state:'visible'});
  const results=await page.evaluate(()=>({calls:guideCalls,points:state.protagonist.points,
    saved:JSON.parse(localStorage.getItem(SV.cur)).state.protagonist.points,
    overflow:[...document.querySelectorAll('#butterflyForm,.butterfly-sheet-body,#butterflyAnswer')].some(x=>x.scrollWidth>x.clientWidth+1)}));
  assert.equal(results.calls.length,1);assert.equal(results.points,115);assert.equal(results.saved,115);assert.equal(results.overflow,false);
  assert.equal(results.calls[0].endpoint,'https://guide.invalid/v1/chat/completions');
  assert.equal(results.calls[0].messages.at(-1).content,shown);
  assert.ok(results.calls[0].messages[0].content.includes(await readFile('docs/butterfly-manual.md','utf8')));
  assert.doesNotMatch(JSON.stringify(results.calls),/模拟密钥/);
  await tap('#butterflyDialog .sheet-close');
  assert.deepEqual(unexpected,[]);
  console.log('触屏迷糊蝶使用缓存手册，物品变动后要求重新预览，单次确认原文与离线模拟请求一致，实扣 2 积分');
  console.log('375×720，子目录预缓存 '+files.length+' 件，断更回退与补齐后离线重开两次，角色、旬次、银两、积分、物件、手册一致');
}finally{
  await browser?.close();
  server.close();server.closeAllConnections();
}
