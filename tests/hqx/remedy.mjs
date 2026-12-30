import assert from 'node:assert/strict';
import {offlinePhone} from './device.mjs';
import {defenceTrial,mediation} from './defence.mjs';

await offlinePhone('remedy',async f=>{
  const {page,save,act,next,tap,shot,find,choose,close}=f;
  const same=async expected=>assert.equal(await page.evaluate(()=>Archive.exportText()),expected);
  const series=[];
  for(const key of ['paid','objection']){
    const {before,pending,last,...row}=mediation(key);
    await save(before);await act('open-暗流账');await act('case-file');await choose('递帖说和');
    assert((await find('#sheetBody').innerText()).includes('已递和帖'));
    await shot('等候回帖-'+key);await close();await f.home();await same(pending);
    await next();await same(last);await tap('[data-tab="宫务"]');await act('open-暗流账');
    if(row.agreed)await choose('旧案');
    await act('case-file');await shot('两边答复-'+key);
    assert((await find('#sheetBody').innerText()).includes(row.agreed?'折作6两银子':'没能谈拢'));
    await close();await same(last);series.push(row);console.log(key,row.turn,row.agreed);
  }
  for(const key of ['help','refuse','refund','self','contest','office','wait']){
    const {before,middle,last,...row}=defenceTrial(key);
    const show=async (old=false)=>{
      await tap('[data-tab="宫务"]');await act('open-暗流账');
      if(old)await choose('旧案');
      await find('button[data-do=case-file]').filter({hasText:row.target+' · '+row.topic}).first().tap();
      const text=await find('#sheetBody').innerText();
      await shot(key+(old?'-结案':'-覆核'));await close();
      return text;
    };
    await save(before);await next();await same(middle);
    if(row.refund){
      assert((await show(true)).includes('折作'+row.refund+'两银子缴回'));
    }else{
      const msg=await show();
      assert.equal(msg.includes('当堂递交'),!!row.who);
      if(key==='refuse')assert(!msg.includes(row.asked));
      if(row.who)assert(msg.includes(row.cost?'付了'+row.cost+'两':'凭职分调卷'));
      if(key==='help'){
        await page.reload();await tap('#btnContinue');await same(middle);
      }
      await next();await same(last);
      const result=await show(true);
      assert(result.includes('已结')&&result.includes('公报'));
      if(row.who)assert(result.includes('嫌疑已清'));
      if(key==='contest')assert(result.includes('经核'));
    }
    await same(last);series.push(row);
    console.log(key,row.turn,row.target,row.action,row.result);
  }
  return series;
},{viewport:{width:320,height:568}});
