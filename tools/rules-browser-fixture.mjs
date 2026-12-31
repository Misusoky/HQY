// 验收使用独立的本地页面。只准读取本站文件，每次新建浏览器上下文，所有外部请求均拦截。
import assert from 'node:assert/strict';
import {existsSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.'),base='https://local-rules.test';

export async function checkMobile(check,sizes=[[320,640],[390,844]]){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
  try{
    for(const [width,height] of sizes){
      const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',hasTouch:true,
        isMobile:true,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',e=>errors.push(e.stack));
      page.setDefaultTimeout(8000);page.setDefaultNavigationTimeout(30000);
      await page.route('**/*',r=>{
        const req=r.request(),u=new URL(req.url());
        const path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
        if(req.method()==='GET'&&u.origin===base&&path.startsWith(root+sep)&&existsSync(path)&&statSync(path).isFile())return r.fulfill({path});
        if(['fetch','xhr'].includes(req.resourceType()))errors.push(req.method()+' '+u.origin+u.pathname);
        return r.abort();
      });
      const tap=async sel=>{await page.locator(sel).tap();assert.deepEqual(errors,[])};
      const inside=async sel=>{
        const element=page.locator(sel);
        await element.scrollIntoViewIfNeeded();
        const bounds=await element.evaluate(el=>{
          const box=el.getBoundingClientRect();
          return [box.x,box.width,box.height,innerWidth,el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth];
        });
        const [x,w,h,view,overflow,body]=bounds;
        assert.ok(w>0&&h>0&&x>=-1&&x+w<=view+1&&overflow<=1&&body<=1,sel+' 横向越界或不可见 '+JSON.stringify(bounds));
      };
      try{
        await page.goto(base,{waitUntil:'domcontentloaded'});
        if(await page.locator('#updateNotice.on button').count())await tap('#updateNotice.on button');
        await check({width,height,page,tap,inside,base});
        assert.deepEqual(errors,[]);
      }finally{await page.close()}
    }
  }finally{await browser.close()}
}

// 页面可能尚未跑到游戏脚本。先保留原异常。二次采集也失败时，两个堆栈都交给调用者。
export async function reportMobileFailure(error,{page,width,height,errors},inspect,shot){
  console.error({width,height,errors,error});
  try{
    console.error({debug:await page.evaluate(inspect)});
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-'+shot)});
  }catch(diagnostic){
    throw new AggregateError([error,diagnostic],'浏览器验收与现场记录均失败',{cause:error});
  }
  throw error;
}
