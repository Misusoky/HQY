// 仓库自带的 v381 原档完整导入，按当前实际入口查看。旧关目脚本保留、单独运行。
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {checkMobile} from './rules-browser-fixture.mjs';

const load=kind=>execFileSync('unzip',['-p','tools/HQY-v381-ch04.zip','*'+kind+'.json']);
await checkMobile(async({page,width,height,tap,inside})=>{
  const ready=async()=>{
    await page.waitForFunction(()=>state?.mainLine?.stage===4&&phase==='FOCUS_SELECT');
    const clear='.guide-close:visible,#palaceNewsModal.on #palaceNewsClose,#questModal.on button';
    for(let i=0;i<8&&await page.locator(clear).count();i++)await page.locator(clear).first().tap();
    assert.equal(await page.locator(clear).count(),0);
    assert.equal(await page.locator('#tbSilver').textContent(),'0');
    assert.equal(await page.locator('#tbPoints').textContent(),'0');
  };
  const reset=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','设置','设置/存档','设置/API设置','绘卷','进度','fanScrollDialog',
        '布局','布局/暗流账','布局/眼线','宫务','宫务/行事'])localStorage.setItem('hqy.guide.'+k,'1');
      callModel=()=>{throw Error('查看已有案卷不需要请求模型')};
    });
  };
  const guide=async()=>{
    if(await page.locator('.guide-close:visible').count())await tap('.guide-close:visible');
  };
  const snapshot=()=>page.evaluate(()=>JSON.stringify([state.mainLine,state.schemes,state.turn,state.energy,
    state.protagonist.silver,state.protagonist.points,history.length,state.inventory?.map(x=>[x.name,x.count])]));
  const body=()=>page.locator('#sheetBody').innerText();
  for(const kind of ['无案','缺卷','已裁决','待应对']){
    await reset();
    await tap('#screen-start button:text-is("设置")');
    await tap('#sheetBody .sheet-snav button:text-is("存档")');
    const dialog=page.waitForEvent('dialog');
    await page.locator('#importFile').setInputFiles({name:kind+'.json',mimeType:'application/json',buffer:load(kind)});
    const confirm=await dialog;
    assert.match(confirm.message(),/覆盖当前进度/);
    await confirm.accept();await ready();
    const active=kind==='待应对',done=kind==='已裁决';
    assert.deepEqual(await page.evaluate(()=>[state.turn,state.energy,state.schemes.length,!!pendingResponse(),
      state.schemes.filter(x=>x.receipt).length,activePlots().some(p=>retiredDestinyId(p.id))]),[45,done?92:100,active||done?1:0,active,done?1:0,false]);
    const initial=await snapshot();
    await tap('#hsScroll');await guide();
    assert.equal(await page.locator('#fanScrollDialog [data-chapter]').count(),0);
    assert.doesNotMatch(await page.locator('#fanScrollBody').innerText(),/第四章|董贵妃|私换当值|缺卷|NaN/);
    await tap('#fanScrollDialog .sheet-close');
    await tap('#hsIntrigue');await guide();
    await tap('#sheetBody .sheet-snav button:text-is("暗流账")');await guide();
    if(done){
      const summary='#sheetBody .case-record summary';
      await inside(summary);
      await tap(summary);
      await page.locator('#sheetBody .case-record[open]').waitFor();
      assert.match(await body(),/交班牌/);
    }
    const journal=await body();
    assert.doesNotMatch(journal,/董贵妃|NaN|undefined/);
    if(active)assert.match(journal,/本旬待应对[\s\S]*幕后人 · 未明/);
    else if(done)assert.match(journal,/反制未成 · 私换当值[\s\S]*证据 1/);
    else assert.match(journal,/尚无结案记录/);
    await tap('#sheet .sheet-close');
    await tap('button.tab[data-tab="宫务"]:visible');await guide();
    assert.equal(await page.locator('#sheetBody .layout-case:has-text("待应对")').count(),active?1:0);
    assert.doesNotMatch(await body(),/董贵妃|NaN|undefined/);
    assert.equal(await snapshot(),initial);
    if(active){
      const search='#sheetBody .layout-case button[onclick*="checkLayoutEvidence"][onclick*=",0)"]';
      await inside(search);
      const fee=await page.evaluate(()=>LAYOUT_RULES.searchCost);
      await tap(search);await guide();
      assert.equal(await page.locator(search).count(),0);
      assert.deepEqual(await page.evaluate(()=>[state.energy,pendingResponse().response.checked]),[100-fee,[0]]);
      assert.match(await body(),/查得|未能核实/);
      assert.doesNotMatch(await body(),/董贵妃/);
    }
    const after=await snapshot();
    await reset();await tap('#btnContinue');await ready();
    assert.equal(await snapshot(),after);
    console.log(width+'×'+height,'v381',kind,'绘卷、暗流账、行事及刷新续读通过');
  }
});
