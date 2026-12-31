// 使用全新浏览器上下文和本地合成档。以真实表单、文件读取、确认框和触摸操作检查恢复路径。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const root=resolve('.'),base='https://rules-saves.test';

async function check(width,height){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',hasTouch:true,
    isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.setDefaultTimeout(6000);page.setDefaultNavigationTimeout(30000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    const path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
    if(r.request().method()==='GET'&&u.origin===base&&path.startsWith(root+sep)&&existsSync(path))return r.fulfill({path});
    if(['fetch','xhr'].includes(r.request().resourceType()))errors.push(u.origin+u.pathname);
    return r.abort();
  });
  const tap=async sel=>{await page.locator(sel).tap();assert.deepEqual(errors,[])};
  const inside=async sel=>{
    const element=page.locator(sel);
    await element.scrollIntoViewIfNeeded();
    assert.ok(await element.evaluate(el=>{
      const box=el.getBoundingClientRect();
      return box.width>0&&box.height>0&&box.left>=-1&&box.right<=innerWidth+1&&
        el.scrollWidth<=el.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth+1;
    }),sel+' 横向溢出');
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await tap('#updateNotice.on button');
    const file=await page.evaluate(()=>{
      for(const k of ['screen-main','设置','设置/存档','设置/API设置','布局','布局/把柄','伪造把柄','布局/眼线'])
        localStorage.setItem('hqy.guide.'+k,'1');
      callModel=()=>{throw Error('禁止生成')};
      const fresh=buildHeqinOpening(),other=buildHeqinOpening();
      fresh.noticeRunId='import';other.noticeRunId='manual';
      other.protagonist.silver=29;
      localStorage.setItem(SV.manual(1),JSON.stringify({state:other,history:[]}));
      localStorage.setItem(SV.manual(2),'{');
      return JSON.stringify({state:fresh,history:[]});
    });
    await tap('#screen-start button:text-is("设置")');
    await tap('#sheetBody .sheet-snav button:text-is("存档")');
    assert.equal(await page.locator('#sheetBody .sl-log:has-text("无法读取")').count(),1);
    await inside('#sheetBody button:text-is("导入 JSON")');
    const upload=async ok=>{
      const chooser=page.waitForEvent('filechooser');
      await tap('#sheetBody button:text-is("导入 JSON")');
      const dialogue=page.waitForEvent('dialog');
      await (await chooser).setFiles({name:'和亲.json',mimeType:'application/json',buffer:Buffer.from(file)});
      const prompt=await dialogue;
      assert.match(prompt.message(),/导入将覆盖当前进度/);
      await (ok?prompt.accept():prompt.dismiss());
      await page.waitForFunction(()=>Game._saveImport===null);
    };
    await upload(false);
    assert.equal(await page.evaluate(()=>loadCurrent()),null);
    await upload(true);
    await page.locator('#dreamModal.on #dreamTitle').waitFor();
    assert.deepEqual(await page.evaluate(()=>[state.noticeRunId,state.protagonist.silver,phase]),['import',80,'PROFILE']);
    await tap('#dreamOps button');
    assert.equal(await page.locator('#dreamTitle').textContent(),'入宫之志');
    await page.reload({waitUntil:'domcontentloaded'});
    await tap('#btnContinue');
    await page.locator('#dreamModal.on #dreamTitle').waitFor();
    assert.equal(await page.locator('#dreamTitle').textContent(),'入宫之志');
    assert.equal(await page.evaluate(()=>history.filter(h=>h.focus==='大婚夜').length),1);
    await page.reload({waitUntil:'domcontentloaded'});
    await tap('#screen-start button:text-is("设置")');
    await tap('#sheetBody .sheet-snav button:text-is("存档")');
    await tap('#sheetBody button:text-is("读取")[onclick*="sgd_slot_1"]');
    await page.locator('#dreamModal.on #dreamTitle').waitFor();
    assert.deepEqual(await page.evaluate(()=>[state.noticeRunId,state.protagonist.silver,phase]),['manual',29,'PROFILE']);
    assert.match(await page.locator('#dreamTitle').textContent(),/大婚夜/);
    await tap('#dreamOps button');
    await page.locator('#dreamOps [data-destiny]').first().tap();
    await tap('#dreamConfirm');
    await page.waitForFunction(()=>phase==='FOCUS_SELECT');
    const id=await page.evaluate(()=>{
      state.protagonist.attributes.才华=75;
      state.energy=65;
      const [a,b]=palaceConsortIds(state).filter(k=>!npcStoryExit(state,k)&&rankTitleOf(state.npcs[k].rank)!=='皇后');
      state.npcs[a].known=true;
      state.npcs[b]={...state.npcs[a]};
      window.calls=[];
      routedModelReady=()=>true;
      callModel=(_,o)=>new Promise(resolve=>{
        if(o.expect!=='miaoyan')throw Error('离线测试不支持 '+o.expect);
        calls.push({signal:o.signal,finish:()=>resolve(JSON.stringify({reply:'一张旧花签，声称有人反着写了名次。'}))});
      });
      intriguePane='把柄';UI.openSheet('布局');
      return b;
    });
    const open=async()=>{
      await tap('#sheetBody button:text-is("伪造把柄")');
      await page.locator('#forgeTarget').selectOption(id);
      await tap('#forgeLeverageForm [name="forgeTier"][value="2"]');
      await inside('#forgeDraftSuggest');
      await inside('#forgeLeverageForm button[type="submit"]');
    };
    await open();
    const names=await page.locator('#forgeTarget option').allTextContents();
    assert.equal(new Set(names).size,names.length);
    await tap('#forgeDraftSuggest');
    await tap('#sheet .sheet-close');
    assert.ok(await page.evaluate(()=>calls[0].signal.aborted));
    await page.evaluate(()=>{UI.openSheet('布局');calls[0].finish()});
    await open();
    assert.equal(await page.locator('#forgeText').inputValue(),'');
    await tap('#forgeDraftSuggest');
    await page.evaluate(()=>calls[1].finish());
    await page.waitForFunction(()=>document.querySelector('#forgeText').value.includes('旧花签'));
    assert.equal(await page.evaluate(()=>state.energy),65);
    await page.locator('#forgeText').fill('一张回条，声称有人席前改了座次。');
    await tap('#forgeLeverageForm button[type="submit"]');
    await page.waitForFunction(()=>state.energy===45&&loadCurrent().state.energy===45);
    const posted=await page.evaluate(()=>spyLeverageRows().map(row=>[row.spyLeverage.npc,row.spyLeverage.forgery?.text]));
    assert.deepEqual(posted,[[id,'一张回条，声称有人席前改了座次。']]);
    await tap('#sheetBody button:text-is("伪造把柄")');
    assert.ok(await page.locator('#forgeLeverageForm [type="submit"]').isDisabled());
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 导入取消与确认、续读、手动档、同名对象、改稿和单次提交通过');
  }finally{await page.close()}
}
try{for(const [w,h] of [[320,640],[390,844]])await check(w,h)}
finally{await browser.close()}
