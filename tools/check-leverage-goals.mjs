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
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
      return url.origin===origin&&file.startsWith(root+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
    });
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','把柄详情','把柄详情/派宫人查证'])localStorage.setItem('hqy.guide.'+k,'1');
      state=normalizeState(buildHeqinOpening());
      const npc=Object.keys(state.npcs).find(id=>npcLifeEligible(id,state.npcs[id]));
      const item={id:'goal-mobile',t:'值房旧信',createdTurn:state.turn,discoverySource:'读心笺',
        spyLeverage:{npc,level:1,goal:'让她在这件事上让一步',fact:'何贵人私递御前的信，信封还留在值房。'},
        evidence:[{title:'值房登记',text:'御前的信在值房验过'}]};
      Object.assign(state.npcs[npc],{known:true,fear:45,favor:40});
      state.spyLeverages=[item];phase='FOCUS_SELECT';Game.enterMain(true);
      routedModelReady=()=>false;
      UI.openSheet('把柄详情',null,pendingKey(item));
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
    const select=page.getByLabel('选布局目的'),preview=page.locator('#layoutPreview');
    // 同一份把柄切换目的只变后果，成算取决于证据和双方情况。
    const odds=await chance.innerText();
    for(const [purpose,loss] of [['favor',/宠爱 −2/],['fear',/忌惮 −2/],['silver',/银两 −4/],['health',/体质 −2/]]){
      await select.selectOption(purpose);
      assert.equal(await chance.innerText(),odds);
      assert.match(await preview.innerText(),loss);
      assert.equal((await preview.innerText()).match(/−/g)?.length,1);
    }
    await select.selectOption('custom');
    const custom=page.getByLabel('自定义得手效果');
    await page.getByRole('textbox',{name:'写明布局目的'}).fill('听说有人要追缴她的份银，请她澄清');
    assert.equal(await custom.inputValue(),'story');
    assert.match(await preview.innerText(),/不扣对方属性/);
    await custom.selectOption('fear');
    assert.match(await preview.innerText(),/忌惮 −2/);
    assert.equal(await chance.innerText(),odds);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await select.selectOption('help');
    assert.equal(await custom.isVisible(),false);
    assert.equal(await custom.inputValue(),'story');
    await page.getByRole('textbox',{name:'写明布局目的'}).fill('');
    const input=page.getByRole('textbox',{name:'写明布局目的'});
    assert.ok(await input.isVisible());
    assert.match(await preview.innerText(),/写下想办成的事/);
    await input.fill('取回御前的信');
    assert.match(await preview.innerText(),/不扣对方属性/);
    assert.equal(await chance.innerText(),odds);
    await page.getByRole('button',{name:'布局',exact:true}).last().click();
    await page.locator('#layoutResultDialog[open]').waitFor();
    assert.equal(await page.locator('#layoutResultDone').isVisible(),true);
    const result=await page.evaluate(()=>state.layoutResults.at(-1));
    assert.equal(result.goal,'请她办事：取回御前的信');
    assert.equal(result.purpose,'story');
    assert.equal(result.chance+'%',odds);
    assert.doesNotMatch(result.effect,/宠爱|银两|体质/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log(width+'px：旧目标可改，同一把柄切换目的只变一项预告，请托按原目的结案');
    await page.close();
  }
}finally{await browser.close()}
