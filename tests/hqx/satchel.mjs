// 标准动效下的触屏往来，包括换物、收起、重选、烧坏的菜、送信与游园。
// 动画只记开始和结束，不用脚本替玩家点按钮，不给角色预置物品。
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {dir} from './phone.mjs';
import {offlinePhone} from './device.mjs';
import {saveText} from './fixtures.mjs';
import {walkStory,postTest,outing} from './garden.mjs';
import {startShop,wrongCharge,burnt} from './exchange.mjs';

await offlinePhone('satchel',async f=>{
  const {tap,save,page,choose,act,find,shot,close,read,next,go}=f;
  async function same(expected){
    const val=await page.evaluate(()=>Archive.exportText());
    if(val!==expected){
      const a=JSON.parse(val),b=JSON.parse(expected);
      const n=b.moves.findIndex((m,i)=>JSON.stringify(m)!==JSON.stringify(a.moves[i]));
      throw Error(JSON.stringify({n,actual:a.moves[n]||a.moves.at(-1),expected:b.moves[n]||b.moves.at(-1),turn:a.summary.turn}));
    }
    return val;
  }
  const bag=()=>tap('[data-tab="行囊"]');
  const capture=async (name,expected)=>{
    const raw=await same(expected);
    writeFileSync(join(dir,name+'.json'),raw);
  };
  const exchange=async name=>{
    await find('#sheetBody [data-do=redeem] .ink-main b').filter({hasText:name}).first().tap();
    assert.equal(await find('#confirmTitle').innerText(),'换取'+name);
  };
  const press=async label=>find('#sheetBody button[data-do="item"]').filter({hasText:label}).first().tap();
  const confirm=async key=>tap('#confirm [data-local="'+key+'"]');
  const result=[];
  const g=startShop(4),raw=saveText(g);await save(raw);
  await bag();await act('open-积分兑换');await shot('积分货架');
  await exchange('子嗣缘符');await confirm('decline');await same(raw);
  await exchange('子嗣缘符');await confirm('confirm');g.d('redeem','子嗣缘符');
  await same(saveText(g));await close();
  await bag();await press('子嗣缘符');await shot('佩戴');
  const uid=g.s.inventory.find(x=>x.name==='子嗣缘符').uid;
  for(const key of ['收好','启用']){
    await choose(key);g.d('guard',uid);await same(saveText(g));
    assert.equal(await page.evaluate(()=>nightCharmActive()),key==='启用');
  }
  await close();console.log('缘符、取消、启停');
  for(const k of ['box','stowed']){
    const a=wrongCharge(k);await save(a.submitted);
    await next();await capture(k==='box'?'匣中收条':'收好未用',a.end);
    result.push([k,a.actual]);console.log(k,a.actual);
  }
  const dish=burnt();
  await save(dish.before);await act('open-行囊');await press(dish.dish);await shot('过火');
  await choose('尝一尝');await capture('玉髓杯',dish.after);await close();
  console.log('食用',dish.dish);
  const echoes=[];
  for(const i of [0,1]){
    const {name,echo,files:r}=walkStory(i);
    if(i===0){
      await save(r.start);await bag();await act('open-积分兑换');await exchange('邂逅笺');await confirm('confirm');
      await close();await bag();await press('邂逅笺');
      await choose('太后');await choose('收回邂逅笺');await choose(name);
      await shot('笺上有约');await close();await same(r.picked);
      await page.evaluate(()=>{
        window.effectsSeen=[];
        for(const event of ['animationstart','animationend'])document.addEventListener(event,e=>{
          if(e.target.matches?.('.scene-motion'))window.effectsSeen.push([e.type,e.animationName,e.target.className]);
        });
      });
      await go('御花园');await same(r.ready);
      await page.waitForFunction(()=>window.effectsSeen.some(r=>r[0]==='animationend'));
      assert(!await find('.scene-motion').count());
      result.push(await page.evaluate(()=>window.effectsSeen));
      await shot('御花园');await act('explore');await capture('写生遇裴常在',r.scene);
      assert((await page.evaluate(()=>state.scene.at))==='garden');
      await shot('写生');
    }else await save(r.scene);
    await read(q=>q.step==='pick'?i:0);
    assert.equal(await page.evaluate(()=>state.events['park.ink'].choice),i);
    await save(r.visit);await act('open-六宫');await choose(name);await act('visit');
    await capture('再见-'+i,r.again);
    const text=await page.evaluate(()=>state.scene.lines[0].text);assert.equal(text,echo);
    await shot('再见-'+i);echoes.push(text);await read();console.log('写生',i,text);
  }
  assert.notEqual(...echoes);
  for(const [seed,item] of [[1,'传声鹤'],[2,'传声鹤'],[2,'双鲤笺']]){
    const r=postTest(seed,item);await save(r.start);
    await bag();await press(item);await choose('去写信');await choose(r.label);
    await shot('写信-'+item);await act('letter',1);
    if(item==='双鲤笺'){await close();await next()}else await read();
    if(await find('#sheet.on').count())await close();
    await capture(item+'-'+r.status,r.final);
    console.log(seed,item,r.status);
  }
  const child=outing();await save(child.start);await act('explore');await shot('携子同游');await read();
  await tap('#placeActs [data-do=go]:last-child');await tap('#mapview [data-local="mapBack"]');await tap('#hsCourtyard');
  await find('#placeActs [data-do=go]').filter({hasText:'皇嗣居所'}).tap();
  await capture('同游回宫',child.end);
  return {result,echoes};
},{viewport:{width:375,height:740},reducedMotion:'no-preference'});
