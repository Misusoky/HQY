// 自绘确认弹窗：模拟沙盒拦截原生 confirm（一律当取消）时，开新档仍能确认/取消，旧档不动。
import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';

await checkMobile(async({page,width,tap})=>{
  await page.addInitScript(()=>{window.__nativeConfirm=0;window.confirm=()=>{window.__nativeConfirm++;return false};window.alert=()=>{}});
  // 造一份能被 loadCurrent 认的当前档（只借旬号与时间，内容不进对局）
  await page.evaluate(()=>{
    const s={turn:9,time:{era:'建武',year:3},protagonist:{name:'旧档',rank:'官女子',attributes:{},silver:64},energy:50};
    localStorage.setItem('sgd_current',JSON.stringify({state:s,history:[]}));
    localStorage.setItem('sgd_slot_1',JSON.stringify({state:s,history:[]}));
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForTimeout(1200);
  if(await page.locator('#updateNotice.on button').count())await tap('#updateNotice.on button');
  assert.equal(await page.locator('#screen-start.active').count(),1,width+' 刷新停标题页');
  assert.match(await page.locator('#btnContinue').textContent(),/继续/);
  const before=await page.evaluate(()=>localStorage.getItem('sgd_current'));
  await tap('#screen-start button:text-is("开新档")');
  await page.waitForSelector('#askConfirmModal.on');
  await page.waitForTimeout(450);
  assert.match(await page.locator('#askConfirmText').textContent(),/开新档会覆盖/);
  const box=await page.locator('#askConfirmYes').boundingBox();
  assert.ok(box.height>=44&&box.x+box.width<=width+1,'确认按钮尺寸 '+JSON.stringify(box));
  await tap('#askConfirmNo');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#screen-start.active').count(),1,width+' 取消回标题页');
  assert.equal(await page.evaluate(()=>localStorage.getItem('sgd_current')),before,width+' 取消旧档不动');
  await tap('#screen-start button:text-is("开新档")');
  await page.waitForSelector('#askConfirmModal.on');
  await tap('#askConfirmYes');
  await page.waitForSelector('#screen-create.active',{timeout:5000});
  // 通用接管：点击触发的 confirm（删档）也走自绘窗
  await page.evaluate(()=>{const b=document.createElement('button');b.id='tmpDel';b.textContent='删档测试';b.onclick=()=>Game.deleteSlot('sgd_slot_1');document.body.appendChild(b)});
  await tap('#tmpDel');
  await page.waitForSelector('#askConfirmModal.on');
  await tap('#askConfirmNo');
  await page.waitForTimeout(200);
  assert.ok(await page.evaluate(()=>localStorage.getItem('sgd_slot_1')),width+' 删档取消保留');
  await tap('#tmpDel');
  await page.waitForSelector('#askConfirmModal.on');
  await tap('#askConfirmYes');
  await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>localStorage.getItem('sgd_slot_1')),null,width+' 删档确认删除');
  assert.equal(await page.evaluate(()=>window.__nativeConfirm),0,width+' 原生 confirm 未被调用');
});
console.log('check-ask-confirm OK');
