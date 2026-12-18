/* 安装 Playwright 和 Chromium 后运行 node tools/check-fitting.mjs。
   内测域名只用来触发页面分支，所有请求均由本地文件应答，不接触线上服务器或真实存档。 */
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const origin='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    reducedMotion:'reduce',colorScheme:'dark',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==origin||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(origin);
  await checkWindow(page);
  const counts=await page.evaluate(checkLayers);
  assert.deepEqual(counts,{heads:16,full:25,separates:616});
  assert.deepEqual(errors,[]);
  console.log('外观预览、保存及合成检查通过',counts);
}finally{await browser.close()}

async function checkWindow(page){
  const view=page.locator('.fit-stage canvas'),save=page.locator('#fitting footer .btn-paper');
  const pixels=()=>view.evaluate(canvas=>canvas.toDataURL());
  await page.evaluate(()=>{
    document.documentElement.dataset.theme='';
    state={turn:5,protagonist:{},dressLayers:{full:'feideng',hair:'wanji'}};
    Fitting.open();
  });
  await view.waitFor({state:'visible'});
  await page.click('[data-fit-head="hair"]');
  await page.waitForFunction(()=>document.querySelectorAll('.fit-head-swatch canvas').length===4);
  const before=await pixels();
  await page.click('#fitItems [data-id="yunji"]');
  await page.waitForSelector('#fitting footer .btn-paper:enabled');
  assert.ok(await pixels()!==before,'换发式应更新主图');
  await page.evaluate(()=>{
    for(const id of ['shuanghuan','original','wanji'])Fitting.choose(id);
  });
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
  assert.ok(await pixels()===before,'连点后旧发式不得覆盖最后一次选择');
  await page.click('[data-fit-head="makeup"]');
  await page.click('#fitItems [data-id="dianjiang"]');
  await page.waitForSelector('#fitting footer .btn-paper:enabled');
  assert.ok(await pixels()!==before,'妆容应即时更新');
  await page.click('#fitting footer button:first-child');
  await page.waitForFunction(img=>document.querySelector('.fit-stage canvas').toDataURL()===img,before);

  await page.evaluate(()=>Fitting.tab('top'));
  assert.equal(await page.locator('#fitItems [aria-pressed="true"]').count(),0,'整套衣服不能同时选中上装');
  await page.evaluate(()=>Fitting.choose('wardrobe-043'));
  const readable=await page.evaluate(()=>{
    const luma=color=>{
      const [r,g,b]=color.match(/[\d.]+/g).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    };
    return ['#fitItems button','.fit-info:not([hidden])'].every(sel=>{
      const el=document.querySelector(sel),style=getComputedStyle(el);
      return (luma(style.color)+.05)/(luma(style.backgroundColor)+.05)>=4.5&&el.scrollHeight<=el.clientHeight;
    });
  });
  assert.ok(readable,'跟随系统深色时衣名与短评应清晰且完整');
  const outfit=await pixels();
  const tryOn=()=>page.evaluate(()=>{Fitting.choose('wardrobe-005');Fitting.choose('wardrobe-005')});
  const broken='**/appearance/brocade.webp';
  await page.route(broken,route=>route.abort());
  await tryOn();
  await page.waitForFunction(()=>document.querySelector('#fitState').textContent==='预览失败');
  assert.ok(await save.isDisabled()&&await pixels()===outfit,'缺图要保留上一套完整预览并阻止误存');
  await page.unroute(broken);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await tryOn();
  await page.waitForSelector('#fitting footer .btn-paper:enabled');
  await page.evaluate(()=>{Fitting.tab('hair');Fitting.choose('yunji')});
  await page.waitForSelector('#fitting footer .btn-paper:enabled');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height] of [[844,390],[320,568],[568,320],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const c=document.querySelector('.fit-stage canvas');
      const scale=Math.min(devicePixelRatio,3,Math.sqrt(2500000/(c.clientWidth*c.clientHeight)));
      return c.width===Math.round(c.clientWidth*scale)&&c.height===Math.round(c.clientHeight*scale);
    });
    assert.ok(await view.evaluate(c=>{
      const g=c.getContext('2d'),{width:w,height:h}=c;
      const top=g.getImageData(0,0,w,1).data;
      return !top.some((v,i)=>i%4===3&&v>20)&&g.getImageData(w/2,h*.4,1,1).data[3]>240;
    }),'最高发髻未被裁切且面部仍在取景框内');
  }
  await save.click();
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(SV.cur)).state.dressLayers);
  assert.deepEqual(saved,{full:null,skirt:'brocade',top:'wardrobe-005',hair:'yunji',makeup:'original'});
}

async function checkLayers(){
  const load=async id=>{
    const img=new Image();
    img.src='assets/appearance/'+id+(id.startsWith('makeup-')?'.svg':'.webp');
    await img.decode();
    return img;
  };
  const portrait=await load('portrait');
  const count={heads:0,full:0,separates:0},lips=new Set();
  let head;
  for(const makeup of ['original','xingxia','haitang','dianjiang']){
    const color=makeup==='original'?null:await load('makeup-'+makeup);
    let reference;
    for(const style of ['original','wanji','shuanghuan','yunji']){
      const hair=style==='original'?null:await load('hair-'+style);
      head=FitSeams.headLayer(portrait,hair,style,color);
      const ctx=head.getContext('2d');
      const face=ctx.getImageData(486-400,195,64,82).data;
      reference??=face;
      if(!face.every((v,i)=>v===reference[i]))throw Error(style+' 改动了脸或颈部');
      const extra=ctx.getImageData(576-400,267,6,10).data;
      if(extra.some((v,i)=>i%4===3&&v>90))throw Error(style+' 右耳外有重影');
      lips.add(ctx.getImageData(512-400,242,14,7).data.join());
      count.heads++;
    }
  }
  if(lips.size!==4)throw Error('四款唇色未分别渲染');
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=1536;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const parts=part=>Wardrobe.catalog.filter(g=>g.part===part).map(g=>g.id);
  function check(id,layers){
    const name=[id,layers.skirtId].filter(Boolean).join('/');
    if(!FitSeams.paint(canvas,{id,portrait,head,...layers}))throw Error(name+' 合成失败');
    function solid(x,y,w,h,threshold=160){
      const pixels=ctx.getImageData(x,y,w,h).data;
      for(let i=3;i<pixels.length;i+=4){
        if(pixels[i]<threshold)throw Error(name+' 透底 @ '+[x+(i>>2)%w,y+Math.floor(i/4/w)]);
      }
    }
    solid(488,270,60,60);
    if(id==='feideng')solid(486,276,65,14);
    solid(465,570,95,840);
    if(id==='wardrobe-001')solid(419,709,196,4);
    if(id==='wardrobe-005')solid(444,623,142,4);
    if(id==='fuqu'){solid(285,775,2,1,110);solid(738,775,2,1,110)}
  }
  for(const id of parts('full')){check(id,{full:await load(id)});count.full++}
  const tops=await Promise.all(parts('top').map(async id=>[id,await load(id)]));
  for(const skirtId of parts('skirt')){
    const skirt=await load(skirtId);
    for(const [id,top] of tops){check(id,{top,skirt,skirtId});count.separates++}
  }
  return count;
}
