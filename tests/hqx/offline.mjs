import {withPhone,fromBeginning,phone} from './phone.mjs';
import {game,mount,serve,span} from '../../tools/hqx/serve.mjs';
import {files,worker} from '../../tools/hqx/pack.mjs';
import {join,resolve} from 'node:path';
import {readFileSync} from 'node:fs';
import {strict as assert} from 'node:assert';

async function records(f){
  const {page,tap,act,choose,shot}=f;
  await act('open-设置');await act('save-1');
  const stored=await page.evaluate(()=>Archive.exportText(1));
  assert.equal(stored,await page.evaluate(()=>Archive.exportText()));
  await choose('音乐');
  const tracks=await page.evaluate(()=>BGM_TRACKS.map(({id,name})=>({id,name})));
  for(const {id,name} of tracks){
    await choose('曲目 · '+name);
    await page.waitForFunction(id=>{
      const a=document.querySelector('audio');
      return a?.dataset.track===String(id)&&!a.paused&&a.currentTime>0&&Number.isFinite(a.duration);
    },id,{timeout:12000});
  }
  assert.equal(tracks.length,7);console.log('逐曲起播通过',tracks.length);
  await choose('背景音乐');await choose('阅读');await shot('00-offline');await choose('存档');
  await act('load-1');await tap('[data-local=confirm]');
  assert.equal(stored,await page.evaluate(()=>Archive.exportText()));
  await act('open-设置');
  await page.setInputFiles('#loadFile',{name:'验收.json',mimeType:'application/json',buffer:Buffer.from(stored)});
  await page.waitForSelector('#confirmBox.on, [data-local=confirm]:visible');await tap('[data-local=confirm]');
  assert.equal(stored,await page.evaluate(()=>Archive.exportText()));
  assert.equal(stored,await page.evaluate(()=>Archive.exportText(1)));
}
async function allFiles(page){
  const result=await page.evaluate(async()=>{
    const keys=await caches.keys();
    const ours=keys.filter(x=>x.startsWith('hqx.static.'));
    const cache=await caches.open(ours[0]);
    const complete=(await cache.keys()).map(r=>decodeURIComponent(r.url.slice(new URL('./',location.href).href.length))).sort();
    const failed=[];
    for(const path of complete.filter(p=>/\.(?:webp|png|jpg|svg)$/.test(p))){
      const img=new Image();img.src=assetURL(path);
      try{await img.decode();if(!img.naturalWidth)failed.push(path)}catch{failed.push(path)}
    }
    const ranges=[];
    for(const range of ['bytes=5-50','bytes=-2']){
      const r=await fetch('assets/audio/bgm.m4a',{headers:{Range:range}});
      ranges.push([r.status,(await r.arrayBuffer()).byteLength]);
    }
    const regs=(await navigator.serviceWorker.getRegistrations()).map(x=>x.scope);
    return {complete,failed,ranges,ours,other:keys.includes('sentinel.test'),regs,scope:location.origin+'/hongqiangxu/'};
  });
  assert.deepEqual(result.complete,files);assert.deepEqual(result.failed,[]);
  assert.deepEqual(result.ranges,[[206,46],[206,2]]);
  assert.deepEqual(result.regs,[result.scope]);assert.equal(result.ours.length,1);assert(result.other);
  console.log('已关闭本机服务',files.length,'项匹配，全部图片可解码，音轨范围请求有效，其他缓存未变。');
}
async function directory(){
  assert.equal(worker(),readFileSync(join(game,'sw.js'),'utf8'),'清单需先更新');
  const seen=[],host=await serve(0,game,seen);
  const f=await phone({},host.base),{page,context}=f;
  try{
    page.setDefaultTimeout(15000);
    // 同源的其他路径只放一个本次测试自建的标记。
    await context.addInitScript(()=>{
      if(!sessionStorage['created']){
        caches.open('sentinel.test');localStorage.setItem('sentinel.test','保持原样');sessionStorage['created']='1';
      }
      for(const fn of ['key','getItem','setItem','removeItem','clear']){
        const original=Storage.prototype[fn];
        Storage.prototype[fn]=function(key,...rest){
          if(!String(key).startsWith('hqx.offline.1.'))console.error('触及其他数据',fn,key);
          return original.call(this,key,...rest);
        };
      }
    });
    await page.goto(host.base);
    await page.waitForFunction(()=>packageStatus.includes('就绪')&&navigator.serviceWorker.controller,null,{timeout:90000});
    const before=seen.length;
    await host.close();await context.setOffline(true);
    await page.reload();
    await allFiles(page);
    await fromBeginning(f);await records(f);
    assert.equal(await page.evaluate(()=>localStorage['sentinel.test']),'保持原样');
    assert.equal(seen.length,before);f.done();
    console.log('目录版',f.browser.version(),'断网开局、拜访、落幕、卡片、自动档、手动档、导入导出与音乐均通过，外部请求为零。');
  }catch(e){console.error(f.errors,f.outside);await f.shot('offline-failure');throw e}
  finally{if(host.server.listening)await host.close();await f.browser.close()}
}
async function portable(root){
  const seen=[],host=await serve(0,resolve(root),seen);
  try{
    const url=host.base+'hongqiangxu.html';
    await withPhone(async f=>{
      assert.match(await f.page.evaluate(()=>packageStatus),/单文件/);
      assert.equal(await f.page.evaluate(async()=>(await navigator.serviceWorker.getRegistrations()).length),0);
      const pics=files.filter(name=>/^assets\/(?:rooms|appearance|avatars|scenes)\/.*\.(?:webp|png|jpg|svg)$/.test(name));
      const photos=await f.page.evaluate(async paths=>{
        for(const path of paths){
          const img=new Image();
          img.src=assetURL(path);
          if(!img.src.startsWith('blob:'))return path;
          await img.decode();
          if(!img.naturalWidth||img.src!==assetURL(path))return path;
        }
        return paths.length;
      },pics);
      assert.equal(photos,pics.length);
      console.log('单页内嵌场景与人物图逐张解码',photos);
      await fromBeginning(f);await records(f);
      assert.deepEqual([...new Set(f.requests)],[url]);
      assert.deepEqual([...new Set(seen.map(x=>x.name))],[mount+'hongqiangxu.html']);
    },{},url);
  }finally{await host.close()}
}
assert.deepEqual(span('bytes=-4',8),{start:4,end:7});
assert.equal(span('bytes=1-0',8),undefined);
assert.equal(span('bytes=999999999-',622577),undefined);
if(process.argv[2])await portable(process.argv[2]);else await directory();
