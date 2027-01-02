import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {resolve,sep} from 'node:path';
import {existsSync} from 'node:fs';

const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=fileURLToPath(new URL('../',import.meta.url));
const host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try{
  for(const width of [320,390]){
    const page=await browser.newPage({viewport:{width,height:720},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const path=resolve(root,decodeURIComponent(url.pathname.slice(1)));
      if(url.origin!==host||!path.startsWith(resolve(root)+sep)||!existsSync(path))return route.abort();
      return route.fulfill({path});
    });
    async function check(selector,visible){
      const target=page.locator(selector);
      await target.waitFor({state:'visible'});
      const state=await target.evaluate(el=>{
        const css=getComputedStyle(el);
        return {focused:document.activeElement===el,style:css.outlineStyle,width:parseFloat(css.outlineWidth),color:css.outlineColor};
      });
      if(process.env.FOCUS_SCREENSHOTS)await page.screenshot({path:process.env.FOCUS_SCREENSHOTS+'/'+width+'-'+selector+'-'+visible+'.png',animations:'disabled'});
      const label=width+' '+selector+' '+JSON.stringify(state);
      assert.ok(state.focused,label);
      assert.equal(state.style!=='none'&&state.width>0,visible,label);
      if(visible)assert.notEqual(state.color,'rgba(0, 0, 0, 0)',label);
    }
    await page.goto(host+'/index.html');
    await check('#updateNoticeTitle',false);
    await page.keyboard.press('Tab');
    await check('#updateNotice button',true);
    await page.locator('#updateNotice button').tap();
    await page.locator('#updateNotice.on').waitFor({state:'detached'});
    await page.evaluate(()=>{
      const dialog=document.querySelector('#cityPurchaseConfirm');
      // 保持窗口打开，以便读取点击后的实际焦点样式。
      dialog.addEventListener('submit',e=>e.preventDefault(),true);
      UI.openNativePopup(dialog);
    });
    const cancel='#cityPurchaseConfirm [autofocus]',buy='#cityPurchaseConfirm [value="buy"]';
    await check(cancel,false);
    await page.keyboard.press('Tab');
    await check(buy,true);
    await page.locator(buy).tap();
    await check(buy,false);
    await page.keyboard.press('Shift+Tab');
    await check(cancel,true);
    await page.locator(buy).click();
    await check(buy,false);
    await page.evaluate(()=>{document.querySelector("#cityPurchaseConfirm").close();AskConfirm.ask("确认购买")});
    await check("#askConfirmYes",false);
    await page.keyboard.press("Shift+Tab");
    await check("#askConfirmNo",true);
    await page.close();
    console.log(width+'px 更新公告、原生购买弹窗焦点检查通过');
  }
}finally{await browser.close()}
