// 本地移动端冒烟：实际面板、表单、入口；不访问真人存档或模型。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.'), origin='https://hqy-leverage.test';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
  for(const width of [360,390]){
    const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,serviceWorkers:'block',locale:'zh-CN'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
      return url.origin===origin&&file.startsWith(root+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      state=normalizeState(buildHeqinOpening());
      const npc=Object.keys(state.npcs).find(id=>npcLifeEligible(id,state.npcs[id]));
      const item={id:'goal-mobile',t:'值房旧信',createdTurn:state.turn,discoverySource:'读心笺',
        spyLeverage:{npc,level:1,goal:'让她在这件事上让一步',fact:'何贵人私递御前的信，信封还留在值房。'},
        evidence:[{title:'值房登记',text:'御前的信在值房验过'}]};
      state.spyLeverages=[item];phase='FOCUS_SELECT';
      UI.goSheet('把柄详情',pendingKey(item));
    });
    const form=page.locator('[data-leverage-goals]'),chance=page.locator('#intrigueChance');
    await form.waitFor({state:'visible'});
    const overlay=page.locator('.guide-layer .guide-close');
    if(await overlay.isVisible())await overlay.tap();
    assert.ok((await chance.innerText()).endsWith('%'));
    assert.equal(await page.locator('#intrigueChance').count(),1);
    assert.equal(await page.locator('[data-leverage-goals]').evaluate(e=>{
      const other=[...document.querySelectorAll('.sec-cap')].find(x=>x.textContent.startsWith('证据 '));
      return !!other&&!!(e.compareDocumentPosition(other)&Node.DOCUMENT_POSITION_FOLLOWING);
    }),true);
    await page.getByLabel('选布局目的').selectOption('favor');
    const favor=await chance.innerText();
    await page.getByLabel('选布局目的').selectOption('fear');
    assert.notEqual(await chance.innerText(),favor);
    await page.getByLabel('选布局目的').selectOption('help');
    const input=page.getByRole('textbox',{name:'写明布局目的'});
    assert.ok(await input.isVisible());
    assert.match(await chance.innerText(),/定好目的/);
    await input.fill('取回御前的信');
    assert.match(await chance.innerText(),/%/);
    await page.evaluate(()=>{window.mobileOpening=null;Game.pendingIntrigue=(key,spec)=>{window.mobileOpening={key,spec}}});
    await page.getByRole('button',{name:'布局',exact:true}).last().click();
    assert.deepEqual((await page.evaluate(()=>window.mobileOpening)).spec,{id:'help',text:'取回御前的信'});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log(width+'px：旧目标可改，成算同步，提交取得具体目的');
    await page.close();
  }
}finally{await browser.close()}
