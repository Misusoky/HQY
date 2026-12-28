// 只在内存中模拟同源 CacheStorage、失败响应和版本更替，不连接站点。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync('sw.js','utf8');
const entry=readFileSync('index.html','utf8');
const base='https://offline.invalid/home/sw.js',home='./index.html';
const href=p=>new URL(typeof p==='string'?p:p.url,base).href;
const deps=html=>[...html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)].map(x=>'./'+x[1]);
const oldPage=entry.replaceAll(/([.]js|[.]css)\?v=\d+/g,'$1?v=71');
const kind=p=>/[.]html/.test(p)?'text/html':/[.]js\?/.test(p)?'application/javascript':'text/css';
const respond=(p,body=p,code=200,type=kind(p))=>new Response(body,{status:code,headers:{'content-type':type}});
function house(){
  const handlers={},db=new Map(),network={fetch:async()=>{throw Error('断网')}};
  const store=name=>{
    if(!db.has(name))db.set(name,new Map());
    const rows=db.get(name);
    return {
      match:async path=>rows.get(href(path))?.clone(),
      put:async(path,value)=>rows.set(href(path),value.clone()),
      add:async req=>{const r=await network.fetch(req);if(!r.ok)throw Error('下载失败');rows.set(req.url,r)},
      delete:async path=>rows.delete(href(path)),keys:async()=>Array.from(rows.keys(),url=>new Request(url)),
      set:(path,value)=>rows.set(href(path),value),has:path=>rows.has(href(path))
    };
  };
  const ctx=vm.createContext({
    Request,Response,URL,setTimeout,clearTimeout,console,
    self:{location:new URL(base),registration:{scope:href('./')},addEventListener:(id,fn)=>handlers[id]=fn},
    caches:{open:async name=>store(name),keys:async()=>[...db.keys()],delete:async name=>db.delete(name),
      match:async(path,{cacheName})=>store(cacheName).match(path)},
    fetch:(...args)=>network.fetch(...args)
  });
  const {current,assets}=vm.runInContext(source+'\n;({current:ASSET_CACHE,assets:ASSETS})',ctx);
  const serve=(path='./',data={})=>{
    let response;
    handlers.fetch({request:{method:'GET',mode:'navigate',destination:'document',url:href(path),...data},
      respondWith(v){response=Promise.resolve(v)}});
    return response;
  };
  const warm=()=>{let ready;handlers.message({data:{type:'precache'},waitUntil(v){ready=v}});return ready};
  const seed=(name,html)=>{
    const dir=store(name);
    dir.set(home,respond(home,html));
    for(const path of deps(html))dir.set(path,respond(path));
    return dir;
  };
  return {serve,store,db,network,assets,current,seed,warm,cacheAPI:ctx.caches};
}
const old='hqy-71·assets',other='other-app';
test('首页引用与预缓存逐个一致，脚本、样式和手册均按带版本的原地址获取',()=>{
  const {assets}=house(),files=deps(entry);
  assert.ok(files.length>36);
  assert.equal(new Set(assets).size,assets.length);
  assert.deepEqual(assets.filter(x=>/^\.\/(?:js|css)\//.test(x)).sort().join(),files.sort().join());
  const doc=readFileSync('js/butterfly.js','utf8').match(/\.\/docs\/butterfly-manual\.md\?v=\d+/)[0];
  assert.ok(assets.includes(doc));
  assert.ok(files.every(x=>/\?v=\d+$/.test(x)));
});
test('新版首页已到、脚本没下完时仍可离线打开上一份完整首页。缺图不影响启用已齐的脚本',async()=>{
  const {serve,current,seed,db}=house();
  const before=seed(old,oldPage),latest=seed(current,entry),missing=deps(entry).find(p=>p.includes('/game.js'));
  await latest.delete(missing);
  assert.equal((await serve()).status,200);
  const chosen=await (await serve()).text();
  assert.equal(chosen===oldPage,true,'不应返回缺脚本的首页');
  for(const p of deps(chosen)){
    const r=await serve(p,{mode:'no-cors',destination:p.includes('.js')?'script':'style'});
    assert.equal(await r.text(),p);
  }
  assert.ok(db.has(old)&&before.has(home));
  latest.set(missing,respond(missing));
  assert.equal(await (await serve()).text()===entry,true);
});
test('多次断更只取本游戏版本齐备的页面。无可用页面给出离线说明，别的应用及将来版本不能顶替',async()=>{
  const {serve,current,seed}=house();
  const stale=seed(old,oldPage),fresh=seed(current,entry);
  seed(other,entry);seed('hqy-999999·assets',entry);
  await stale.delete(deps(oldPage)[0]);await fresh.delete(deps(entry)[3]);
  const r=await serve();
  assert.equal(r.status,503);assert.match(await r.text(),/离线/);
});
test('更新期间网络临时不可用时退回本机。其他页面的 HTML 不覆盖游戏入口，试用余额和别站资源不缓存',async()=>{
  const {serve,current,seed,network}=house();
  const dir=seed(current,entry),js=deps(entry).find(p=>p.includes('/rules.js'));
  network.fetch=async req=>respond(req.url,'上游暂不可用',503);
  assert.equal(await (await serve('index.html?from=home')).text()===entry,true);
  assert.equal(await (await serve(js,{mode:'no-cors',destination:'script'})).text(),js);
  network.fetch=async req=>respond(req.url,'另一份文件',200,'text/html');
  const file=serve('./docs/readme.html');if(file)await file;
  assert.equal(await (await dir.match(home)).text()===entry,true);
  for(const path of ['./api/trial/status','/api/trial/status','./api/trial/claim','https://other.invalid/i.png']){
    assert.equal(serve(path,{mode:'cors',destination:''}),undefined,path);
  }
  assert.equal(serve('./api/trial/chat',{method:'POST',mode:'cors',destination:''}),undefined);
});
test('旧工作线程收到后续版首页可在线显示，但不破坏离线入口。服务器误把 HTML 当脚本也不能写坏原缓存',async()=>{
  const {serve,current,network,seed}=house();
  const dir=seed(current,entry),js=deps(entry).find(p=>p.includes('/ui.js'));
  const future=entry.replaceAll(/\.js\?v=\d+/g,'.js?v=9901');
  network.fetch=async()=>respond(home,future);
  assert.equal(await (await serve()).text()===future,true);
  assert.equal(await (await dir.match(home)).text()===entry,true);
  const r=await serve(js,{mode:'no-cors',destination:'script'});
  assert.equal(await r.text(),js);
  assert.equal(await (await dir.match(js)).text(),js);
});
test('并行预缓存遇到错误页面时保留旧版，恢复后只补失败的条目并清理本游戏的旧缓存',async()=>{
  const {warm,current,network,seed,db,store}=house();
  seed(old,oldPage);seed(other,entry);
  let mismatch=true;
  const urls=[];
  network.fetch=async req=>{
    const p='./'+req.url.split('/home/').at(-1);urls.push(p);
    if(p===home)return respond(home,mismatch?oldPage:entry);
    if(mismatch&&p.includes('/game.js'))return respond(home,'<html>暂未同步</html>');
    return respond(p);
  };
  await warm();
  assert.ok(db.has(old)&&db.has(other));
  assert.equal(store(current).has(home),false);
  urls.length=0;mismatch=false;await warm();
  assert.deepEqual(urls.sort(),[home,deps(entry).find(p=>p.includes('/game.js'))]);
  assert.equal(db.has(old),false);assert.equal(db.has(other),true);
});

test('手册和图片收到站点兜底页时不会覆盖旧资源。同源动态查询不参与缓存',async()=>{
  const {serve,current,assets,store,network,seed,warm,db}=house();
  const guide=assets.find(p=>p.includes('butterfly-manual')),dir=seed(old,oldPage);
  dir.set(guide,respond(guide,'旧手册',200,'text/markdown'));
  const options={mode:'cors',destination:''};
  assert.equal(serve('./account/balance',options),undefined);
  network.fetch=async req=>{
    const p='./'+req.url.split('/home/').at(-1);
    if(p===home)return respond(home,entry);
    return p===guide||p.includes('/assets/')?respond(home,'网页兜底'):respond(p);
  };
  await warm();
  assert.equal(store(current).has(guide),false);assert.equal(db.has(old),true);
  assert.equal(await (await serve(guide,options)).text(),'旧手册');
  assert.equal((await serve('./assets/missing.webp',{...options,destination:'image'})).ok,false);
  assert.equal(store(current).has('./assets/missing.webp'),false);
});
test('浏览器禁用 CacheStorage 仍可在线进游戏，资源仅请求一次',async t=>{
  const {serve,cacheAPI,network,assets}=house();
  const guide=assets.find(p=>p.includes('butterfly-manual')),game=deps(entry).find(p=>p.includes('game.js'));
  const calls=[],warnings=[];
  t.mock.method(console,'warn',(...args)=>warnings.push(args));
  cacheAPI.open=async()=>{throw Error('存储不可用')};
  network.fetch=async req=>{calls.push(req.url);return respond(req.url,'在线内容')};
  for(const [path,options] of [['./',{}],[guide,{mode:'cors',destination:''}],[game,{mode:'no-cors',destination:'script'}]]){
    assert.equal(await (await serve(path,options)).text(),'在线内容');
  }
  assert.deepEqual(calls,['./',guide,game].map(href));
  assert.ok(warnings.some(row=>row.some(msg=>String(msg).includes('存储不可用'))));
});
