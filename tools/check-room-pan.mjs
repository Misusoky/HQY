// 本地模拟的独立浏览器，只加载当前工作树静态文件，不访问线上页面或真实游戏模型。
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,statSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const host='https://room-pan.test',root=resolve('.');
const screenshots=process.env.HQY_SHOTS;
if(screenshots)mkdirSync(screenshots,{recursive:true});
const rooms=['suju','qingling','zixiao','xuanlu','zhuwei','bisha'];
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
try{
  const sizes=[[320,568,true],[390,844,true],[1280,900,false],[844,390,true]];
  for(const [width,height,mobile] of sizes.filter(([w])=>!process.env.HQY_WIDTH||Number(process.env.HQY_WIDTH)===w)){
    const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
      deviceScaleFactor:mobile?2:1,serviceWorkers:'block',locale:'zh-CN',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',err=>errors.push(String(err.stack)));
    await page.route('**/*',r=>{
      const req=r.request(),u=new URL(req.url()),path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
      if(req.method()==='GET'&&u.origin===host&&path.startsWith(root+sep)&&existsSync(path)&&statSync(path).isFile())return r.fulfill({path});
      if(['fetch','xhr'].includes(req.resourceType()))errors.push(req.method()+' '+u.origin+u.pathname);
      return r.abort();
    });
    const closeSheet=()=>page.locator('#sheet .sheet-close').click();
    const dismissGuide=async()=>{if(await page.locator('.guide-close:visible').count())await page.locator('.guide-close:visible').click()};
    async function tap(sel){await page.locator(sel).first().click();await page.waitForTimeout(200);await dismissGuide()}
    const ready=room=>page.waitForFunction(room=>document.querySelector('#homePan').hasAttribute('data-room-ready')&&
      document.querySelector('#homeRoomPanorama').style.backgroundImage.includes(room+'-meal-table.webp'),room);
    await page.goto(host);
    await page.evaluate(()=>{
      state=normalizeState(buildHeqinOpening());state.tutorialOpening=null;state.butterflyGreetingHandled=true;
      state.energy=80;phase='FOCUS_SELECT';UI.show('#screen-main');UI.syncGlobalBar();UI.goHome();
      state.allowance={month:null};
      UI.updateStatusbar();
    });
    await page.evaluate(()=>{ensureDecor(state).unlocked=['suju','qingling','zixiao','xuanlu','zhuwei','bisha'];UI.updateStatusbar()});
    for(const room of rooms){
      await tap('#screen-main [data-tab="宫务"]');
      if(!await page.locator('.sheet-snav button.on').textContent().then(t=>t==='装潢'))await tap('.sheet-snav button:text-is("装潢")');
      const cards=await page.locator('.dc-thumb').evaluateAll(els=>els.map(el=>[el.style.backgroundImage,getComputedStyle(el).aspectRatio,el.getBoundingClientRect().width,el.getBoundingClientRect().height]));
      assert.equal(cards.length,6);
      assert.ok(cards.every(([bg,r,w,h])=>bg.includes('v=517')&&r==='16 / 9'&&Math.abs(w/h-16/9)<.03));
      await tap(`.decorcard[onclick="Game.pickDecor('${room}')"]`);
      await closeSheet();
      await ready(room);
      await page.waitForTimeout(100);
      const layout=await page.evaluate(()=>{
        const pan=document.querySelector('#homePan'),canvas=document.querySelector('#homeRoomCanvas'),art=document.querySelector('#homeRoomPanorama');
        const spots=Array.from(document.querySelectorAll('#hotspots>.hs')).filter(el=>el.offsetWidth&&el.offsetHeight).map(el=>{
          const r=el.getBoundingClientRect();return {id:el.id,x:el.offsetLeft,y:el.offsetTop,width:r.width,height:r.height};
        });
        return {W:canvas.clientWidth,H:canvas.clientHeight,view:pan.clientWidth,limit:pan.scrollWidth-pan.clientWidth,spots,
          ratio:Number(canvas.style.getPropertyValue('--home-picture-ratio')),size:getComputedStyle(art).backgroundSize,
          nav:document.querySelector('#screen-main .tabbar').getBoundingClientRect().top,top:document.querySelector('#globalbar').getBoundingClientRect().bottom,plant:!!art.querySelector('img')};
      });
      assert.equal(layout.ratio,16/9);
      assert.equal(layout.size,'auto 100%');
      assert.ok(Math.abs(layout.W-layout.H*16/9)<2,JSON.stringify(layout));
      assert.equal(layout.plant,false);
      assert.equal(layout.spots.length,11);
      for(const spot of layout.spots){
        assert.ok(spot.x-spot.width/2>=0&&spot.x+spot.width/2<=layout.W,JSON.stringify({room,width,height,spot}));
        assert.ok(spot.y-spot.height/2>=layout.top-1&&spot.y+spot.height/2<=layout.nav+1,JSON.stringify({room,width,height,spot,layout}));
      }
      for(let i=0;i<layout.spots.length;i++)for(let j=i+1;j<layout.spots.length;j++){
        const a=layout.spots[i],b=layout.spots[j];
        assert.ok(Math.abs(a.x-b.x)>=(a.width+b.width)/2||Math.abs(a.y-b.y)>=(a.height+b.height)/2,
          JSON.stringify({room,width,height,overlap:[a,b]}));
      }
      for(const spot of layout.spots){
        const hit=await page.evaluate(id=>{
          const pan=document.querySelector('#homePan'),target=document.getElementById(id);
          pan.scrollLeft=Math.max(0,target.offsetLeft-pan.clientWidth/2);
          const r=target.getBoundingClientRect(),v=pan.getBoundingClientRect();
          const h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return [h?.closest('.hs')?.id,r.left>=v.left-1&&r.right<=v.right+1];
        },spot.id);
        assert.deepEqual(hit,[spot.id,true],JSON.stringify({room,width,height,spot}));
      }
      if(screenshots&&((width===390)||room==='suju')){
        for(const [side,f] of [['left',0],['middle',.5],['right',1]]){
          await page.evaluate(f=>{const p=document.querySelector('#homePan');p.scrollLeft=(p.scrollWidth-p.clientWidth)*f},f);
          await page.waitForTimeout(100);
          await page.screenshot({path:resolve(screenshots,`${width}x${height}-${room}-${side}.png`)});
        }
      }
      console.log(`${width}x${height} ${room}: ${layout.spots.length} hotspots visible/hittable, ${layout.W}×${layout.H}`);
    }
    // 在实际 UI 打开每个功能；不确认过旬、不购买、不调用模型。
    const clickSpot=async id=>{
      await page.evaluate(id=>{const p=document.querySelector('#homePan');const el=document.getElementById(id);p.scrollLeft=Math.max(0,el.offsetLeft-p.clientWidth/2)},id);
      await tap('#'+id);
    };
    const panels=[['hsIntrigue','布局'],['hsCraft','手作'],['hsSkills','才艺修习'],['hsMeal','传膳']];
    for(const [id,title] of panels){await clickSpot(id);assert.equal(await page.locator('#sheetTitle').innerText(),title);await closeSheet()}
    for(const [id,dialog] of [['hsDressing','fitting'],['hsScroll','fanScrollDialog'],['hsButterfly','butterflyDialog']]){
      await clickSpot(id);await page.waitForSelector('#'+dialog+'[open]');
      await page.evaluate(id=>{if(id==='fitting')Fitting.close();else if(id==='fanScrollDialog')LifeEndingUI.close();else ButterflyGuide.close()},dialog);
      await page.waitForFunction(id=>!document.getElementById(id).open,dialog);
    }
    await clickSpot('hsOut');await page.waitForSelector('#mapview.on');
    await page.evaluate(()=>{document.querySelector('#mapview').classList.remove('on');UI.goHome()});
    await clickSpot('hsCourtyard');await page.waitForSelector('#placeview.on');
    await page.evaluate(()=>Game.placeBack());await page.waitForFunction(()=>!document.querySelector('#placeview').classList.contains('on'));
    await clickSpot('hsRest');await page.waitForSelector('#restModal.on');
    await tap('#restModal button:text-is("再撑一撑")');
    await page.waitForFunction(()=>!document.querySelector('#restModal').classList.contains('on'));
    await clickSpot('hsAllowance');await page.waitForSelector('#actModal.on');
    assert.ok(await page.evaluate(()=>!allowanceDue()));
    assert.deepEqual(errors,[]);
    console.log(`${width}x${height}: 11 actual UI destinations passed; no model calls`);
    await page.close();
  }
}finally{await browser.close()}
