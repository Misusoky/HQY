// 测试专用源只从本工作树供应静态文件，不接入真实接口或玩家存档。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const root=resolve('.'),base='https://rules-workshop.test';
async function testSize(width,height){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',
    hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.setDefaultTimeout(4000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    const path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
    if(u.origin===base&&path.startsWith(root+sep)&&existsSync(path))return r.fulfill({path});
    if(r.request().resourceType()==='fetch')errors.push(u.origin);
    return r.abort();
  });
  const tap=async sel=>{await page.locator(sel).tap();assert.deepEqual(errors,[])};
  const cancel=async id=>{
    const btn=page.locator('#'+id);
    await btn.scrollIntoViewIfNeeded();
    assert.ok(await btn.evaluate(b=>{
      const rect=b.getBoundingClientRect();
      return rect.width>0&&rect.height>0&&rect.x>=-1&&rect.right<=innerWidth+1&&
        b.clientWidth>=b.scrollWidth-1&&b.closest('.rm-card').scrollWidth<=b.closest('.rm-card').clientWidth+1;
    }),id+' 控件横向溢出');
    await tap('#'+id);
    await page.waitForFunction(()=>phase==='FOCUS_SELECT'&&!Game._workshopJob&&!Game._practiceJob);
    assert.equal(await page.evaluate(()=>state.energy),80);
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','手作','手作/绣','手作/药','手作/香','才艺修习','修习练法','小厨房','小厨房/self','马球场'])
        localStorage.setItem('hqy.guide.'+k,'1');
      state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';UI.show('#screen-main');
      state.energy=80;state.pregnancy=null;state.protagonist.attributes.体质=62;
      state.protagonist.skills=Object.fromEntries(SKILL_POOL.map(k=>[CR_SKILLNAME[k],55]));
      state.inventory=[['素绢','绣'],['青竹香末','香'],['素云根','药'],['粳米','食']].map(([name,matKind])=>({name,count:2,mat:true,matKind}));
      window.probes=[];callModel=(msg,o)=>new Promise(resolve=>{
        if(o.expect!=='craft')throw Error('意外请求 '+o.expect);
        window.probes.push({signal:o.signal,reply:()=>resolve(JSON.stringify({name:'小物',quality:'寻常'}))});
      });
      Game.openCraft();
    });
    for(const [name,label,id] of [['素绢','绣作','embroideryPracticeCancel'],['青竹香末','合香','incenseCancel'],['素云根','丸散','pillCancel']]){
      await tap('.workbench-tabs button:has-text("'+label+'")');
      await tap('[data-craft-material="'+name+'"]');
      await tap('#craftGo');
      if(name==='素绢'){
        const board=page.locator('.stitch-frame svg');
        await board.scrollIntoViewIfNeeded();
        const rect=await board.boundingBox();
        const x=rect.x+rect.width*.5,y=rect.y+rect.height*.5;
        await page.mouse.move(x-45,y);await page.mouse.down();await page.mouse.move(x+35,y+20,{steps:8});await page.mouse.up();
        await tap('#embroideryDone');
        if(await page.locator('#embroideryWarning.on').count())await tap('#embroideryAccept');
        assert.match(await page.locator('#embroideryStatus').innerText(),/已收针/);
      }
      await cancel(id);
      await page.waitForSelector('#sheet.on');
      assert.equal(await page.evaluate(()=>window.probes.at(-1).signal.aborted),true);
      await page.evaluate(()=>window.probes.at(-1).reply());
      assert.equal(await page.locator('#sheetTitle').innerText(),'手作');
    }
    await page.evaluate(()=>{Game._place='kitchen';Game.openKitchen()});
    await tap('[data-craft-material="粳米"]');await tap('#kitGo');await cancel('catchCancel');
    await page.evaluate(()=>window.probes.at(-1).reply());
    assert.deepEqual(await page.evaluate(()=>state.inventory.map(i=>i.count)),[2,2,2,2]);
    assert.equal(await page.evaluate(()=>window.probes.length),4);
    for(const [k,id] of [['棋','goCancel'],['女红','embroideryPracticeCancel'],['香道','incenseCancel'],['琴','artsCancel'],['舞','artsCancel'],['骑射','artsCancel']]){
      await page.evaluate(()=>Game.openSkills());
      await tap('.skillcell:has(.sk-name:text-is("'+k+'"))');
      if(k==='骑射'){
        await tap('#sheetBody button:has-text("往马球场")');
        await tap('#sheetBody button:has-text("下场学骑射")');
      }else await tap('#sheetBody button:has-text("独自苦练")');
      await cancel(id);
    }
    await page.evaluate(()=>Game.openSkills());
    await tap('.skillcell:has(.sk-name:text-is("棋"))');
    await tap('#sheetBody button:has-text("独自苦练")');
    await page.waitForFunction(()=>document.querySelector('#goPuzzle.on')?.contains(document.activeElement));
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>phase==='FOCUS_SELECT');
    assert.equal(await page.evaluate(()=>state.energy),80);
    assert.equal(await page.evaluate(()=>document.activeElement.textContent),'独自苦练');
    await tap('#sheetBody button:has-text("独自苦练")');
    await tap('#goSkip');
    await page.waitForSelector('#actModal.on');
    assert.equal(await page.evaluate(()=>state.energy),65);
    await page.locator('#actBody .delta:has-text("跳过棋局")').waitFor({state:'visible'});
    assert.match(await page.locator('#actBody').innerText(),/跳过棋局/);
    const styles=await page.evaluate(()=>{
      const receipt=window.getComputedStyle(document.querySelector('#actBody .deltas'));
      UI.flashDeltas(['棋艺 +1']);
      const flash=window.getComputedStyle(document.getElementById('deltas'));
      return [receipt.position,receipt.opacity,flash.position,Number(flash.opacity)>0,
        document.querySelector('#actBody').scrollWidth<=document.querySelector('#actBody').clientWidth+1];
    });
    assert.deepEqual(styles,['static','1','fixed',true,true]);
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 收针后撤回、合香、制药、厨房、六类修习取消与跳过均通过');
  }catch(error){
    console.error({width,height,errors,debug:await page.evaluate(()=>({phase,focus:document.activeElement?.outerHTML?.slice(0,110),panes:[...document.querySelectorAll('.restmodal.on,#sheet.on,#panelGuide')].map(el=>el.id),text:document.querySelector('#sheetTitle')?.innerText}))});
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-workshop.png')});
    throw error;
  }finally{await page.close()}
}
try{
  for(const size of [[320,568],[360,780],[390,844],[740,360]])await testSize(...size);
}finally{await browser.close()}
