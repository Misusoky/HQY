// 用触屏走完领取种子、制衣交料、换装、借读、家书、宫外、当值和亲子等路径。
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {offlinePhone} from './device.mjs';
import {dir} from './phone.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {leafTest} from './family.mjs';
import {confrontation} from './challenges.mjs';
function seed(index=1,family=4){
  const g=driver(index,{family},'Archive,kitchenMaidCooks,Wardrobe');
  g.play();g.income();return g;
}
async function capture(f,name,reload=true){
  const raw=await f.page.evaluate(()=>Archive.exportText());
  if(name)writeFileSync(join(dir,name+'.json'),raw);
  if(reload){
    await f.page.reload();await f.tap('#btnContinue');
    assert.equal(await f.page.evaluate(()=>Archive.exportText()),raw);
  }
  return raw;
}
const prior=f=>f.find('#placeActs button:visible').filter({hasText:'返回'}).tap();
const inside=async(f,button)=>{await f.tap('#hsCourtyard');if(button)await f.act('open-'+button)};
const journeys={};
journeys.sewing=async f=>{
  const {page,tap,act,save,shot,choose,next,close}=f;
  const g=seed(),item=g.s.inventory.find(x=>x.bag==='fabric');
  const {recipe}=g.api.Wardrobe.match(g.s,item,'清雅');
  const before=saveText(g);
  await save(before);
  await tap('[data-tab=行囊]');await choose('衣饰');await choose('司衣坊');await act('fabric');
  await choose('清雅');await tap('#confirm [data-local=decline]');
  assert.equal(await page.evaluate(()=>Archive.exportText()),before);
  await choose('清雅');await shot('送交司衣坊');await tap('#confirm [data-local=confirm]');
  g.d('tailor',item.uid,'清雅');
  assert.equal(await capture(f,'裁衣待取'),saveText(g));
  await next();g.next();
  assert(await page.evaluate(v=>Wardrobe.owned(state).has(v),recipe.id));
  await tap('#hsDressing');await tap('#fitting button[data-key="'+recipe.part+'"]');
  const button='#fitItems [data-id="'+recipe.id+'"]';
  await tap(button);assert((await f.find(button).innerText()).includes('再点试穿'));
  await shot('衣料详情');await tap(button);
  assert.equal(await f.find(button).getAttribute('aria-pressed'),'true');
  await f.find('#fitting [data-local=wear]:enabled').waitFor();await shot('新裙上身');
  await tap('#fitting [data-key=hair]');await tap('#fitItems [data-id=taoniang]');
  await tap('#fitting [data-key=makeup]');await tap('#fitItems [data-id=qinghe]');
  await f.find('#fitting [data-local=wear]:enabled').waitFor();
  await shot('试穿新衣');await tap('#fitting [data-local=wear]');
  await capture(f,'换装');
  const layers=await page.evaluate(()=>state.dressLayers);
  assert.equal(layers[recipe.part],recipe.id);assert.equal(layers.hair,'taoniang');assert.equal(layers.makeup,'qinghe');
  await tap('#hsDressing');await shot('重读换装');
  await tap('#fitting [data-local=undress]');
  await tap('[data-tab=行囊]');await choose('衣饰');await close();
  return {garment:recipe.name,layers};
};
journeys.plant=async f=>{
  const {page,save,shot,act,choose,close,next}=f;
  const g=seed(),id=g.api.kitchenMaidCooks()[0].id;
  await save(saveText(g));
  await inside(f,'内侍与宫女');await choose(id);await choose('闲差');
  assert(await page.evaluate(()=>!kitchenMaidCooks().length));
  await choose('膳食');assert.equal(await page.evaluate(()=>kitchenMaidCooks()[0].id),id);
  await shot('安排差事');await close();
  await act('open-种植');await choose('取种');await choose('青菜');
  await shot('取种');await close();await prior(f);await next();
  await inside(f,'种植');await choose('挑种播下');await choose('青菜');await choose('松土浇水');
  await shot('头次照料');await close();
  await capture(f,'明日摘菜');await prior(f);await next();
  await inside(f,'种植');await choose('松土浇水');await shot('可以收菜');
  await choose('采收青菜');await close();
  assert.equal(await page.evaluate(()=>state.harvests),1);
  const stock=await page.evaluate(()=>state.inventory.find(v=>v.src==='庭院种植'));
  assert.equal(stock.count,2);
  await f.find('#placeActs [data-do=go]').filter({hasText:'小厨房'}).tap();
  await act('open-行囊');await shot('入厨查料');
  await close();await capture(f,'庭院收成');
  return {id,harvest:stock.name,count:stock.count};
};
journeys.reading=async f=>{
  const {page,go,home,save,shot,act,choose,close}=f;
  const g=seed();await save(saveText(g));
  await go('藏书阁');await act('open-藏书阁');await choose('寻书');await choose('庖厨初习');
  await choose('借到旬末');await shot('借阅食谱');await choose('抄录一册');await choose('在阁内研读');
  await shot('书阁学艺');await close();await home();
  g.go('library');g.d('book','seek');
  for(const k of ['borrow','copy','read'])g.d('book',k,'cooking-basic');
  g.go('home');
  assert.equal(await capture(f,'抄录食谱'),saveText(g));
  const result=await page.evaluate(()=>[skillNumber('烹饪'),state.library.owned,state.protagonist.silver]);
  assert(result[0]>0&&result[1].includes('cooking-basic'));return result;
};
journeys.town=async f=>{
  const {page,go,tap,save,shot,act,choose,close,read}=f;
  const g=seed(7);await save(saveText(g));
  await go('出宫');await act('city');await shot('京城');
  const stop=k=>tap('#cityview [data-key="'+k+'"]');
  for(const k of ['eastMarket','westMarket','teahouse','temple']){
    await stop(k);
    if(k==='eastMarket'||k==='westMarket'){
      await act('open-采买');await act('purchase');await choose('种子');await act('seed');await shot('买种-'+k);await close();
    }else await act('open-'+(k==='temple'?'出游':'茶楼'));
    await act('friend');await shot('故交-'+k);await read();await prior(f);
  }
  await stop('family');await act('open-出游');await choose('看望亲眷');await shot('回府');
  await act('familyStory');await read();
  await prior(f);await stop('回宫');await tap('#mapview [data-local=mapBack]');
  await capture(f,'重返宫中');
  const stages=await page.evaluate(()=>Object.values(state.familyHouse.friends).map(v=>v.stage));
  assert.deepEqual(stages,[1,1,1,1]);return stages;
};
journeys.letter=async f=>{
  const {page,tap,save,shot,act,choose,close,read,next}=f;
  const g=seed(313,0);await save(saveText(g));
  const kin=async()=>{await tap('[data-tab=宫务]');await choose('家书')};
  await kin();await act('familyStory');await read();
  await kin();await choose('去信问候');await close();await next();await next();
  await kin();await choose('存信');await shot('亲人回信');
  assert((await page.evaluate(()=>state.familyHouse.people[0].letters))>=1);
  await close();await capture(f,'亲人回信');
  return page.evaluate(()=>state.familyHouse.mail.map(m=>m.sender));
};
journeys.leaf=async f=>{
  const {page,save,shot,act,choose,close,next,tap}=f;
  const {child,who,before,result}=leafTest();
  await save(before);writeFileSync(join(dir,'孩子的请求.json'),before);
  const family=async()=>{await act('open-皇嗣');await act('child')};
  await family();await choose('功课');await shot('教养功课');
  await choose('探望');await shot('孩子的来客');
  await choose('陪伴');await shot('约人装订');await choose('请她来');await close();
  await capture(f,'叶谱待装订');
  await prior(f);await prior(f);await next();await tap('#hsCourtyard');
  await f.find('#placeActs [data-do=go]').filter({hasText:'皇嗣居所'}).tap();
  await family();await choose('帮孩子把叶谱装订好');await shot('装订成册');
  assert(await page.evaluate(()=>heirMine()[0]?.growth.leaf?.done));
  const notice=await f.find('#toast').innerText();
  assert.equal(notice.match(/学识/g)?.length,1);assert.equal(notice.match(/积分/g)?.length,1);
  assert((await f.find('#sheetBody').innerText()).includes('装订好了'));
  await close();assert.equal(await capture(f,'叶谱完成'),result);
  return {child,who};
};
journeys.challenge=async f=>{
  const {page,save,shot,act,choose,read}=f;
  const g=confrontation(),raw=saveText(g),name=g.api.actorName(g.id);
  const rows=[];
  for(const i of [0,1]){
    await save(raw);await act('open-六宫');await choose(name);await act('visit');await shot('重提争执');
    await read(q=>q.step==='pick'?'stop':0);
    await capture(f,'收回还是坚持');await shot('面陈原由');
    await act('choose',i);await read();
    const row=await page.evaluate(key=>state.disputes.find(d=>d.key===key).answer,g.x.key);
    rows.push(row);await capture(f,'处置-'+row,false);
  }
  assert.deepEqual(rows,['withdraw','press']);return rows;
};
const list=process.argv.slice(2);
await offlinePhone('living',async f=>{
  const results={};
  for(const k of list.length?list:Object.keys(journeys)){
    console.log('进入',k);
    results[k]=await journeys[k](f);
    console.log('核对',k,results[k]);
  }
  return results;
});
