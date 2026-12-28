// 仅用本地资源和本地模拟响应。旧版通用首饰验收保留在 check-fitting.mjs。
import assert from 'node:assert/strict';
import test, {after,before} from 'node:test';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkLayers,checkTop} from './check-fitting.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve(process.env.HQY_CHECK_ROOT||fileURLToPath(new URL('../',import.meta.url)));
const origin='https://dev.hongqiangyin-preview.pages.dev';
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'})});
after(async()=>browser?.close());
async function local(t,width=390,height=844){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,
    serviceWorkers:'block',deviceScaleFactor:2,reducedMotion:'reduce',colorScheme:'dark',locale:'zh-CN'});
  const errors=[],requests=[],replies=[];
  page.on('pageerror',e=>errors.push(String(e.stack)));
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url());
    if(url.origin==='https://maid.invalid'&&url.pathname==='/v1/chat/completions'){
      const data=r.request().postDataJSON();
      requests.push(data);
      const response=replies.shift();
      if(!response){errors.push('未安排的请求');return r.abort()}
      return r.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[
        {finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(await response(data))}}]}});
    }
    const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==origin||!file.startsWith(root+sep)||!existsSync(file))return r.abort();
    return r.fulfill({path:file});
  });
  t.after(async()=>{await page.close();assert.deepEqual(errors,[]);assert.equal(replies.length,0)});
  await page.goto(origin);
  return {page,requests,replies};
}
test('梳妆实图叠层，逐像素检查发妆、颈部、袖口、手势与裙摆',async t=>{
  const {page,requests}=await local(t);
  const {counts,handPixels}=await page.evaluate(checkLayers);
  assert.deepEqual(counts,{heads:21*21,full:25,separates:616});
  assert.equal(requests.length,0);
  t.diagnostic(JSON.stringify({counts,handPixels}));
});
test('梳妆顶部状态栏，浏览器与主屏幕、明暗主题和安全区',async t=>{
  const {page,requests}=await local(t);
  await checkTop(page);
  assert.equal(requests.length,0);
});

async function wardrobe(t,width){
  const f=await local(t,width,width===320?568:844),{page}=f;
  page.setDefaultTimeout(10000);
  await page.evaluate(()=>{
    localStorage.setItem(SET_KEY,JSON.stringify({baseUrl:'https://maid.invalid/v1',apiKey:'placeholder',
      model:'story',otherModel:'matching',sfx:false,bgm:false}));
    restoreSave({state:buildHeqinOpening(),history:[]});
    phase='FOCUS_SELECT';
    state.protagonist.familyBackstory='不得带入推荐请求的身世';
    state.protagonist.silver=300;
    state.inventory.push(itemFlags({...Dressing.stock('桃花胭脂'),count:2}),itemFlags({name:'长命银锁',kind:'首饰',count:3}));
  });
  const tap=async sel=>{await page.locator(sel).first().tap();await page.waitForTimeout(180)};
  const dismiss=async()=>{
    await page.waitForTimeout(250);
    if(await page.locator('.guide-close:visible').count())await tap('.guide-close:visible');
  };
  const bag=async name=>{
    await page.evaluate(()=>{UI.openSheet('行囊');UI.setBagPane('gift')});
    await dismiss();
    await tap('#sheetBody button.npcrow:has-text("'+name+'")');
    await dismiss();
    await tap('#sheetBody button[onclick*="dressFromBag"]');
    await dismiss();
  };
  return {...f,tap,dismiss,bag};
}

for(const [accessory,part,other] of [['宫花一匣','hair','makeup'],['桃花胭脂','makeup','hair']]){
  test('行囊梳妆只请原侍女按原件选同部位，手选和切页优先，确认不扣件 · '+accessory,async t=>{
    const {page,requests,replies,tap,bag}=await wardrobe(t,390);
    const resources=()=>page.evaluate(()=>[state.energy,state.turn,state.protagonist.silver,state.inventory.map(it=>[it.name,it.count])]);
    const before=await resources();
    await bag(accessory);
    const ask=page.locator('#fitAsk');
    await ask.waitFor();
    assert.equal(await ask.locator('small').textContent(),accessory);
    await tap('[data-fit-head="'+other+'"]');
    assert.equal(await ask.count(),0);
    await tap('[data-fit-head="'+part+'"]');
    await ask.waitFor();
    assert.equal(requests.length,0);
    const original=await page.evaluate(part=>state.dressLayers?.[part]||'original',part);
    replies.push(()=>({id:'not-a-style'}));
    await tap('#fitAsk');
    await page.waitForFunction(()=>document.querySelector('#fitAsk small').textContent.includes('款式不符'));
    assert.equal(await page.isEnabled('#fitClothes .btn-paper'),false);
    const data=requests[0],prompt=JSON.parse(data.messages.at(-1).content);
    assert.equal(data.model,'matching');
    assert.equal(prompt.accessory.name,accessory);
    assert.equal(prompt.part,part==='hair'?'发型':'妆容');
    assert.equal(prompt.choices.length,20);
    assert.doesNotMatch(JSON.stringify(data),/不得带入推荐|长命银锁|家传玉佩/);
    const [picked,manual]=prompt.choices;
    await page.evaluate(async({picked,manual,original})=>{
      const real=requestDressing;
      let finish;
      try{
        requestDressing=()=>new Promise(resolve=>finish=resolve);
        const a=Fitting.dress();await Fitting.dress();finish(picked);await a;
        if(document.querySelector('#fitItems [aria-pressed=true]').dataset.id!==original)throw Error('取消后换款');
        const b=Fitting.dress();Fitting.choose(manual);finish(picked);await b;
        if(document.querySelector('#fitItems [aria-pressed=true]').dataset.id!==manual)throw Error('晚答覆盖手选');
        Fitting.reset();
        const c=Fitting.dress();
        const saved=state.npcs;state.npcs=JSON.parse(JSON.stringify(state.npcs));
        finish(picked);await c;
        if(document.querySelector('#fitItems [aria-pressed=true]').dataset.id!==original)throw Error('新换侍女接手旧推荐');
        state.npcs=saved;
      }finally{requestDressing=real}
    },{picked:picked.id,manual:manual.id,original});
    replies.push(()=>({id:picked.id}));
    await tap('#fitAsk');
    await page.locator('#fitClothes .btn-paper:enabled').waitFor();
    await tap('#fitClothes .btn-paper');
    await page.locator('#fitting').waitFor({state:'hidden'});
    assert.equal(await page.evaluate(k=>state.dressLayers[k],part),picked.id);
    assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(SV.cur)).state.dressLayers[k],part),picked.id);
    assert.deepEqual(await resources(),before);
    assert.equal(requests.length,2);
  });
}

test('小屏宫市补齐两类用品，跨年三个月轮遍，既有售价和库存不重置',async t=>{
  const {page,tap,dismiss}=await wardrobe(t,320);
  const summary=await page.evaluate(async()=>{
    state.time={...state.time,year:1,month:12};
    const ym=marketKey(),all=marketFallback(ym);
    const old=all.filter(it=>it.origin!=='ornament'||Dressing.partOf(it)==='hair');
    const sold=old.find(it=>it.origin==='ornament');
    sold.stock=0;sold.price=11;
    state.market={ym,version:MARKET_VERSION,items:old};
    await Game.openMarket();
    return [Dressing.ornaments.length,new Set(['1-12','2-1','2-2'].flatMap(ym=>marketOrnaments(ym).map(o=>o.name))).size,
      sold.stock,sold.price,...['hair','makeup'].map(part=>state.market.items.filter(it=>it.origin==='ornament'&&Dressing.partOf(it)===part).length)];
  });
  assert.deepEqual(summary,[24,24,0,11,7,2]);
  await dismiss();
  await tap('#sheetBody button:has-text("梳妆用品")');
  const products=page.locator('#marketOrnaments button');
  assert.equal(await products.count(),9);
  assert.ok(await products.evaluateAll(rows=>rows.every(row=>{
    const rect=row.getBoundingClientRect();
    return rect.left>=0&&rect.right<=innerWidth+1&&row.scrollWidth<=row.clientWidth+1;
  })));
  await products.last().tap();await dismiss();
  await tap('#sheetBody button[onclick*="buyMarketItem"]');
  const receipt=await page.evaluate(async()=>{
    const last=state.market.items.at(-1);
    const count=()=>state.inventory.filter(x=>x.name===last.name).reduce((n,x)=>n+x.count,0);
    const before=count();
    Game.buyMarketItem(state.market.items.length-1);Game.buyMarketItem(state.market.items.length-1);
    await Game.openMarket();
    return [count()-before,last.stock,state.protagonist.silver===300-last.price*2,state.market.items.length];
  });
  assert.deepEqual(receipt,[1,0,true,29]);
});

test('现行全部衣装与上下装混搭可以合成，领口和手形中心无断层',async t=>{
  const {page,requests}=await local(t);
  const counts=await page.evaluate(async()=>{
    const load=async id=>{
      const img=new Image();
      img.src='assets/appearance/'+id+'.webp';
      await img.decode();
      return img;
    };
    const portrait=await load('portrait'),hands=await load(FitPose.source);
    // 领缘在透明的衣片上有三行渐入，须像实际立绘一样合入头像再查衔接。
    const original=await load('portraits/original');
    const head=FitSeams.headLayer(portrait,original,'original',original,'original');
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1536;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    const ids=part=>Wardrobe.catalog.filter(g=>g.part===part).map(g=>g.id);
    const reference=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const paint=ctx.drawImage.bind(ctx);
    let draped;
    ctx.drawImage=(layer,...args)=>{
      if(args.length===8&&args[0]===0&&args[1]===610&&args[2]===1024){
        draped=layer.getContext('2d').getImageData(512,1250,1,1).data;
      }
      return paint(layer,...args);
    };
    const check=layers=>{
      draped=null;
      if(!FitSeams.paint(canvas,{...layers,hands,portrait,head}))throw Error('合成未完成 '+layers.id);
      const neck=ctx.getImageData(514,278,8,26).data;
      for(let i=3;i<neck.length;i+=4)if(neck[i]<250)throw Error('颈部断层 '+layers.id+' '+i+'，alpha '+neck[i]);
      const hand=ctx.getImageData(450,674,131,101).data;
      for(const [x,y] of [[461,679],[573,695],[517,707],[491,755],[497,768],[506,771],[521,765]]){
        if(hand[((y-674)*131+x-450)*4+3]!==255)throw Error('手形中心缺失 '+layers.id+' '+[x,y]);
      }
      if(layers.skirt){
        // 1250 行仍在垂褶变形区，中心颜色和透明度应与垂褶图层一致。1460 行起按原稿核对。
        const mid=ctx.getImageData(512,1250,1,1).data;
        if(!draped||!draped[3]||mid.some((v,i)=>v!==draped[i]))throw Error('裙心覆盖不符 '+[layers.id,layers.skirtId,draped,mid]);
        reference.clearRect(0,0,1,1);
        reference.drawImage(layers.skirt,512,1460,1,1,0,0,1,1);
        const raw=reference.getImageData(0,0,1,1).data,actual=ctx.getImageData(512,1460,1,1).data;
        if(!raw[3]||actual.some((v,i)=>v!==raw[i]))throw Error('裙边覆盖不符 '+[layers.skirtId,raw,actual]);
      }
    };
    let full=0,separates=0;
    for(const id of ids('full')){check({full:await load(id),id});full++}
    const tops=await Promise.all(ids('top').map(async id=>[id,await load(id)]));
    for(const skirtId of ids('skirt')){
      const skirt=await load(skirtId);
      for(const [id,top] of tops){check({id,top,skirt,skirtId});separates++}
    }
    return {full,separates};
  });
  assert.deepEqual(counts,{full:25,separates:616});
  assert.equal(requests.length,0);
});
