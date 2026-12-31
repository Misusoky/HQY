const assert=require('node:assert/strict'),fs=require('fs'),p=require('path'),{chromium}=require('playwright-core');
const root=p.resolve(__dirname,'..'),host='https://dev.hongqiangyin-preview.pages.dev';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{for(const [width,height,hidden] of [[320,640,true],[390,844,false]]){
 const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',isMobile:true,hasTouch:true,locale:'zh-CN',reducedMotion:'reduce'});
 await page.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin!==host)return route.abort();const f=p.resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));return f.startsWith(root+p.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.abort()});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(host);
 await page.evaluate(hidden=>{state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));state.familyHouse={...(state.familyHouse||{}),backgroundOnly:hidden};state.outsidePalace='pass';state.energy=100;phase='FOCUS_SELECT';history=[];localStorage.setItem('hqy.guide.cityview','1');document.querySelectorAll('.screen.active').forEach(e=>e.classList.remove('active'));document.querySelector('#screen-main').classList.add('active');Game.openCity()},hidden);
 const labels=['东市','西市','茶楼','寺观',...(!hidden?['回府']:[]),'黑市','回宫'];
 for(const [i,label] of labels.entries()){
   await page.waitForSelector('.guide-layer[style*="visible"] .panel-guide');await page.waitForTimeout(180);
   const info=await page.evaluate(()=>{const ring=document.querySelector('.guide-ring').getBoundingClientRect(),tip=document.querySelector('.panel-guide').getBoundingClientRect(),copy=document.querySelector('.guide-copy');const hit=document.elementFromPoint((ring.left+ring.right)/2,(ring.top+ring.bottom)/2)?.closest('button');return {target:hit?.innerText,clear:tip.bottom<=ring.top||tip.top>=ring.bottom,clipped:copy.scrollHeight-copy.clientHeight}});
   assert.ok(info.target?.includes(label),JSON.stringify({label,info}));assert.ok(info.clear&&info.clipped<=1,JSON.stringify(info));
   if(i<labels.length-1)await page.locator('.guide-advance').tap();
 }
 assert.equal(await page.evaluate(()=>state.energy),100);assert.equal(await page.evaluate(()=>localStorage.getItem('hqy.guide.cityview.v2')),'1');assert.deepEqual(errors,[]);
 console.log(width+'x'+height+': '+labels.length+' available city destinations, including conditional residence; previous guide state migrated without changing energy.');await page.close();
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});