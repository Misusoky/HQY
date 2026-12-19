/* 安装 Playwright 和 Chromium 后运行 node tools/check-fitting.mjs。
   内测域名只用来触发页面分支，所有请求均由本地文件应答，不接触线上服务器或真实存档。 */
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const origin='https://dev.hongqiangyin-preview.pages.dev';
// 走实际的消息组装、网关解析和扣还流程。只有本地模拟网关提供款式编号。
let replyId='yuepo';
const requests=[];
async function applyStyle(page,id){
  replyId=id;
  await page.click('#fitItems [data-ornament="0"]');
  await page.click('#fitAsk');
  await page.waitForSelector('.fit-result canvas');
  const part=await page.getAttribute('[data-fit-head][aria-pressed=true]','data-fit-head');
  assert.equal(await page.evaluate(key=>Dressing.active(state,key)&&state.dressLayers[key],part),id);
}
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    reducedMotion:'reduce',colorScheme:'dark',serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname==='maid.invalid'&&url.pathname==='/v1/chat/completions'){
      requests.push(route.request().postDataJSON());
      return route.fulfill({json:{choices:[{message:{content:JSON.stringify({id:replyId})}}]}});
    }
    const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==origin||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(origin);
  await checkWindow(page);
  await checkAvatar(page);
  await checkBag(page);
  await checkMarketDressing(page);
  const {counts,handPixels}=await page.evaluate(checkLayers);
  assert.deepEqual(counts,{heads:18*18,full:25,separates:616});
  assert.deepEqual(errors,[]);
  console.log('外观预览、保存及合成检查通过',counts,'每套手形对照像素',handPixels);
}finally{await browser.close()}

async function checkWindow(page){
  const view=page.locator('.fit-stage canvas'),save=page.locator('#fitClothes .btn-paper');
  const pixels=()=>view.evaluate(canvas=>canvas.toDataURL());
  const stageHeight=()=>view.evaluate(c=>c.clientHeight);
  const missingHands='**/appearance/wardrobe-028.webp*';
  await page.route(missingHands,route=>route.abort());
  await page.evaluate(()=>{
    document.documentElement.dataset.theme='';
    localStorage.setItem(SET_KEY,JSON.stringify({baseUrl:'https://maid.invalid/v1',apiKey:'placeholder',model:'story',otherModel:'matching',sfx:false,bgm:false}));
    state=normalizeState(buildHeqinOpening());
    state.dressLayers={full:'feideng',hair:'wanji'};
    state.protagonist.familyBackstory='不应发送的开局资料';
    state.inventory.push(itemFlags({name:'长命银锁',kind:'首饰',count:3,note:'不应发送的另一件'}));
    phase='FOCUS_SELECT';captureXunStart();
    Fitting.open();
  });
  await page.waitForFunction(()=>document.querySelector('#fitState').textContent==='预览失败');
  assert.ok(await view.isHidden()&&await save.isDisabled(),'共用手形未加载时不应显示带原手势的衣片');
  await page.unroute(missingHands);
  await page.evaluate(()=>Fitting.reset());
  await view.waitFor({state:'visible'});
  const height=await stageHeight();
  const missing='**/appearance/portraits/yuepo.webp*';
  await page.route(missing,route=>route.abort());
  await page.click('[data-fit-head="hair"]');
  const before=await pixels();
  assert.equal(await page.locator('#fitItems [data-ornament]').count(),3);
  assert.equal(await stageHeight(),height);
  assert.ok(await page.isDisabled('#fitAsk'));
  await page.evaluate(()=>{Fitting.choose('yunji');Fitting.confirm()});
  assert.ok(await pixels()===before,'不能绕过饰品直接换发');
  await page.click('[data-ornament="0"]');
  const maidName=(await page.textContent('#fitAsk')).slice(1,-2);
  await page.click('#fitAsk');
  await page.waitForFunction(()=>document.querySelector('#fitDressNote').textContent.includes('立绘未载入'));
  assert.equal(requests.length,1);
  const body=requests[0],payload=JSON.parse(body.messages[1].content);
  assert.equal(body.model,'matching');
  assert.equal(payload.maid,maidName);
  assert.equal(payload.part,'发型');
  assert.equal(payload.accessory.name,'家传玉佩');
  assert.doesNotMatch(JSON.stringify(body),/不应发送|宫花一匣|长命银锁/);
  assert.equal(payload.choices.length,16);
  assert.match(payload.choices.find(c=>c.name==='竹叶辫髻').keywords,/银叶簪/);
  assert.ok(await pixels()===before&&await page.evaluate(()=>!Dressing.active(state,'hair')&&state.inventory[0].name==='家传玉佩'),'缺图不换发、不移物');
  await page.unroute(missing);
  await page.click('#fitAsk');
  await page.waitForSelector('.fit-result canvas');
  assert.ok(await pixels()!==before,'换发式应更新主图');
  assert.equal(await stageHeight(),height);
  assert.ok(await page.isHidden('#fitAsk')&&await page.isVisible('#fitCancel'));
  await page.evaluate(()=>{Fitting.selectOrnament(1);Fitting.dress();Fitting.reset()});
  assert.equal(requests.length,2);
  assert.ok(await page.evaluate(()=>!state.inventory.some(it=>it.name==='家传玉佩')&&state.dressLayers.hair==='yuepo'));
  const hairOnly=await pixels();
  await page.click('[data-fit-head="makeup"]');
  assert.ok(await page.isVisible('#fitAsk')&&await page.isHidden('#fitCancel'));
  assert.doesNotMatch(await page.textContent('#fitItems'),/家传玉佩|发型/);
  await applyStyle(page,'dianjiang');
  assert.ok(await pixels()!==hairOnly,'妆容应即时更新');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/珠桂髻、点绛$/);
  assert.match(await page.textContent('.fit-result'),/妆容 · 点绛.*宫花一匣/);
  await page.click('#fitCancel');
  await page.waitForFunction(img=>document.querySelector('.fit-stage canvas').toDataURL()===img,hairOnly);
  assert.ok(await page.evaluate(()=>!state.inventory.some(it=>it.name==='家传玉佩')&&state.inventory.some(it=>it.name==='宫花一匣')));
  await page.click('[data-fit-head="hair"]');
  assert.match(await page.textContent('.fit-result'),/发型 · 珠桂髻.*家传玉佩/);
  await page.click('#fitCancel');
  await page.waitForFunction(img=>document.querySelector('.fit-stage canvas').toDataURL()===img,before);
  assert.ok(await page.evaluate(()=>state.inventory[0].name==='家传玉佩'&&state.inventory[0].count===1));
  await page.click('[data-fit-head="makeup"]');
  await page.evaluate(async()=>{
    const real=requestDressing;
    let finish;
    try{
      requestDressing=()=>new Promise(r=>finish=r);
      Fitting.selectOrnament(0);
      const first=Fitting.dress();
      Fitting.dress();Fitting.tab('top');
      if(!document.querySelector('#fitCancel:not([hidden])'))throw Error('梳妆时必须能取消');
      Fitting.cancelDressing();
      finish('shuying');await first;
      Fitting.selectOrnament(0);
      const late=Fitting.dress();
      Fitting.close();
      finish('tinglan');await late;
    }finally{requestDressing=real}
  });
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.ok(await page.evaluate(()=>!state.dressLayers.ornaments&&state.inventory[0].count===1),'取消和退出后迟到的回包不能生效');
  await page.evaluate(()=>Fitting.open());
  await view.waitFor({state:'visible'});
  await page.evaluate(()=>Fitting.tab('top'));
  assert.equal(await page.locator('#fitItems [aria-pressed="true"]').count(),0,'整套衣服不能同时选中上装');
  await page.evaluate(()=>Fitting.choose('wardrobe-043'));
  const readable=await page.evaluate(()=>{
    const luma=color=>{
      const [r,g,b]=color.match(/[\d.]+/g).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
      return .2126*r+.7152*g+.0722*b;
    };
    return ['#fitItems button','.fit-info:not([hidden])'].every(sel=>{
      const el=document.querySelector(sel),style=getComputedStyle(el);
      return (luma(style.color)+.05)/(luma(style.backgroundColor)+.05)>=4.5&&el.scrollHeight<=el.clientHeight;
    });
  });
  assert.ok(readable,'跟随系统深色时衣名与短评应清晰且完整');
  const outfit=await pixels();
  const tryOn=()=>page.evaluate(()=>{Fitting.choose('wardrobe-005');Fitting.choose('wardrobe-005')});
  const broken='**/appearance/brocade.webp';
  await page.route(broken,route=>route.abort());
  await tryOn();
  await page.waitForFunction(()=>document.querySelector('#fitState').textContent==='预览失败');
  assert.ok(await save.isDisabled()&&await pixels()===outfit,'缺图要保留上一套完整预览并阻止误存');
  await page.unroute(broken);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await tryOn();
  await page.waitForSelector('#fitClothes .btn-paper:enabled');
  await page.click('[data-fit-head="hair"]');
  await applyStyle(page,'yunji');
  await page.emulateMedia({reducedMotion:'reduce'});
  for(const [width,height] of [[844,390],[320,568],[568,320],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const c=document.querySelector('.fit-stage canvas');
      const scale=Math.min(devicePixelRatio,3,Math.sqrt(2500000/(c.clientWidth*c.clientHeight)));
      return c.width===Math.round(c.clientWidth*scale)&&c.height===Math.round(c.clientHeight*scale);
    });
    assert.ok(await view.evaluate(c=>{
      const g=c.getContext('2d'),{width:w,height:h}=c;
      const top=g.getImageData(0,0,w,1).data;
      return !top.some((v,i)=>i%4===3&&v>20)&&g.getImageData(w/2,h*.4,1,1).data[3]>240;
    }),'最高发髻未被裁切且面部仍在取景框内');
  }
  // 梳妆不顺带保存未确认的衣服，确认换装也不能覆盖本次饰品记录或旬首库存。
  assert.ok(await page.evaluate(()=>state.dressLayers.full==='feideng'&&!safePoint.state.dressLayers.ornaments));
  await page.click('nav button[onclick*="top"]');
  await save.click();
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(SV.cur)).state.dressLayers);
  const {ornaments,...outfitSaved}=saved;
  assert.deepEqual(outfitSaved,{full:null,skirt:'brocade',top:'wardrobe-005',hair:'yunji',makeup:'original'});
  assert.equal(ornaments.hair.item.name,'家传玉佩');
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    // 模拟上一版只保存一件饰品的档。在妆容页直接使用第二件。
    const old=loadCurrent();
    const dress=old.state.dressLayers;
    dress.ornament=dress.ornaments.hair;delete dress.ornaments;
    restoreSave(old);Fitting.open();
  });
  await view.waitFor({state:'visible'});
  await page.click('[data-fit-head="hair"]');
  assert.match(await page.textContent('.fit-result'),/发型 · 叠云髻.*家传玉佩/);
  await page.click('[data-fit-head="makeup"]');
  await applyStyle(page,'zhaodian');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/叠云髻、照殿$/);
  const mixed=await pixels();
  await page.evaluate(()=>{Fitting.close();saveToSlot(1,false)});
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  await page.evaluate(()=>{
    if(!loadFromSlot(SV.manual(1)))throw Error('梳妆后手动存档无法恢复');
    Fitting.open();
  });
  await view.waitFor({state:'visible'});
  await page.click('[data-fit-head="makeup"]');
  assert.ok(await pixels()===mixed,'读档后应恢复同一套衣装、发式和妆容');
  assert.equal(await page.locator('#fitItems [data-ornament]').count(),0);
  assert.ok(await page.evaluate(()=>{
    const auto=JSON.parse(localStorage.getItem(SV.auto));
    return [state,auto.state].every(s=>!s.dressLayers.ornament&&s.dressLayers.ornaments.hair.item.name==='家传玉佩'&&
      s.dressLayers.ornaments.makeup.item.name==='宫花一匣'&&!s.inventory.some(it=>['家传玉佩','宫花一匣'].includes(it.name)))&&
      !safePoint.state.dressLayers.ornaments&&safePoint.state.inventory[0].name==='家传玉佩';
  }));
  await page.evaluate(()=>{state.servantIds=[];localStorage.removeItem(SET_KEY)});
  await page.click('[data-fit-head="hair"]');
  await page.click('#fitCancel');
  assert.match(await page.textContent('#fitDressNote'),/已归还/);
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/低盘髻、照殿$/);
  assert.ok(await page.isDisabled('#fitAsk')&&await page.evaluate(()=>state.inventory.filter(it=>it.name==='家传玉佩').length===1));
  await page.click('[data-fit-head="makeup"]');
  assert.match(await page.textContent('.fit-result'),/妆容 · 照殿.*宫花一匣/);
  await page.click('#fitCancel');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/低盘髻、原妆$/);
  await page.click('[data-fit-head="hair"]');
  assert.match(await page.textContent('#fitDressNote'),/暂无贴身侍女/);
  await page.evaluate(()=>{state.inventory=[];Fitting.tab('makeup')});
  assert.match(await page.textContent('#fitItems'),/暂无可用饰品/);
  assert.equal(await stageHeight(),height);
  await page.evaluate(()=>Fitting.close());
  await page.waitForSelector('#fitting[open]',{state:'detached'});
}


async function checkAvatar(page){
  const canvas=sel=>page.locator(sel+' canvas').first();
  const pixels=sel=>canvas(sel).evaluate(c=>c.toDataURL());
  const saved=()=>pixels('#portrait-test .status-avatar');
  const waitForSave=()=>page.waitForSelector('#fitClothes .btn-paper:enabled');
  const closed=()=>page.waitForSelector('#fitting[open]',{state:'detached'});
  await page.evaluate(()=>{
    localStorage.setItem(SET_KEY,JSON.stringify({apiKey:'placeholder',baseUrl:'https://maid.invalid/v1'}));
    Game.openCreator();
    const old=buildHeqinOpening();
    old.openingRoute={id:'heqin'};
    old.protagonist.avatar=AV(7);
    old.avatarMap={[old.protagonist.name]:AV(4)};
    delete old.dressLayers;
    restoreSave({state:old,history:[]});
    const target=document.createElement('div');
    target.id='portrait-test';
    target.innerHTML=UI.sheetStatus()+UI.profileCard();
    document.body.append(target);
  });
  assert.equal(await page.locator('#screen-create button:has-text("随机换一张")').count(),0);
  const base=await pixels('.cr-player-avatar');
  assert.ok(await saved()===base&&await pixels('#portrait-test .nd-av')===base,'主角各处统一取像，和亲档也按本档穿戴');
  assert.ok(await page.evaluate(()=>!state.protagonist.avatar&&!state.avatarMap[state.protagonist.name]));
  assert.equal(await canvas('.cr-player-avatar').evaluate(c=>c.width===384&&c.clientWidth>48&&c.clientWidth===c.clientHeight),true);
  await page.evaluate(()=>{Fitting.open();Fitting.tab('hair');Fitting.selectOrnament(0)});
  await page.waitForSelector('#fitAsk:enabled');
  assert.ok(await saved()===base,'选饰品期间头像不能变化');
  await page.evaluate(()=>Fitting.close());
  await closed();
  assert.ok(await saved()===base,'未请侍女梳妆直接返回不保存');
  const wear=async (part,id)=>{
    await page.evaluate(([part,id])=>{
      Fitting.open();Fitting.tab(part);Fitting.choose(id);Fitting.choose(id);
    },[part,id]);
    await waitForSave();
    await page.evaluate(()=>Fitting.confirm());
    await closed();
    return saved();
  };
  await page.evaluate(()=>{Fitting.open();Fitting.tab('hair')});
  await applyStyle(page,'shuying');
  const hair=await saved();
  await page.click('[data-fit-head="makeup"]');
  await applyStyle(page,'yuepo');
  const both=await saved();
  assert.ok(both!==hair&&both!==base,'同一头像同时显示选中的发型和妆容');
  await page.click('#fitCancel');
  assert.ok(await saved()===hair,'卸妆后头像应逐像素还原到仅梳发时');
  await page.click('[data-fit-head="hair"]');
  await page.click('#fitCancel');
  assert.ok(await saved()===base,'取消梳妆后恢复原头像');
  await applyStyle(page,'diemeng');
  const loops=await saved();
  await page.click('[data-fit-head="makeup"]');
  await applyStyle(page,'hongmei');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/银蝶飞仙髻、绛雪$/);
  assert.equal(new Set([base,loops,await saved()]).size,3,'新发髻和不同原画的梅花面饰都应更新头像');
  await page.click('#fitCancel');
  assert.ok(await saved()===loops,'去掉梅花面饰后保留银蝶发髻');
  await page.click('[data-fit-head="hair"]');
  await page.click('#fitCancel');
  assert.ok(await saved()===base);
  await page.click('[data-fit-head="makeup"]');
  await applyStyle(page,'yuepo');
  const makeup=await saved();
  await page.evaluate(()=>Fitting.close());
  await closed();
  const collar=await wear('top','wardrobe-005');
  const full=await wear('full','feideng');
  assert.equal(new Set([base,hair,makeup,collar,full]).size,5,'发型、妆容、上装与全身装都从立绘更新到头像');
  assert.ok(await pixels('#portrait-test .nd-av')===full&&await pixels('.cr-player-avatar')===base,'已显示的主角档案同步更新，新档预览仍为默认搭配');
  await page.evaluate(()=>{
    Fitting.open();Fitting.tab('top');Fitting.choose('haitang');Fitting.choose('haitang');
  });
  await waitForSave();
  await page.evaluate(()=>{
    const persist=persistCurrent;
    try{persistCurrent=()=>false;Fitting.confirm()}finally{persistCurrent=persist}
    Fitting.close();
  });
  await closed();
  assert.ok(await saved()===full,'写入失败不更换头像');
  const data=await page.evaluate(()=>localStorage.getItem(SV.cur));
  assert.ok(!data.includes('data:image/'),'不把截图写进存档');
  await page.evaluate(data=>{
    const current=JSON.parse(data),older=JSON.parse(data);
    older.state.dressLayers.full=null;
    restoreSave(older);
    restoreSave(current);
  },data);
  assert.ok(await saved()===full,'换档后重新合成的头像应与确认时逐像素一致');
  await page.evaluate(data=>{
    const older=JSON.parse(data);
    older.state.dressLayers.full=null;
    restoreSave(older);
  },data);
  assert.ok(await saved()===collar,'切回上装存档应还原该档的衣领');
  await page.evaluate(()=>document.querySelector('#portrait-test').remove());
}

async function checkBag(page){
  await page.evaluate(()=>{
    restoreSave({state:buildHeqinOpening(),history:[]});
    phase='FOCUS_SELECT';
    UI.openSheet('行囊');UI.setBagPane('gift');
  });
  await page.locator('#sheetBody button.npcrow').filter({hasText:'宫花一匣'}).click();
  assert.equal(await page.locator('#sheetBody button:has-text("不可使用")').count(),0);
  await page.click('#sheetBody button[onclick*="dressFromBag"]');
  await page.click('[data-fit-head="makeup"]');
  assert.match(await page.textContent('#fitItems [aria-pressed=true]'),/宫花一匣/);
  await page.waitForSelector('#fitAsk:enabled');
  replyId='shuanghuan';
  await page.click('#fitAsk');
  await page.waitForFunction(()=>document.querySelector('#fitDressNote').textContent.includes('款式不符'));
  assert.ok(await page.evaluate(()=>!Dressing.active(state,'makeup')&&state.inventory.some(it=>it.name==='宫花一匣')));
  replyId='taoniang';
  await page.evaluate(async()=>{
    const save=persistCurrent;
    try{persistCurrent=()=>false;await Fitting.dress()}finally{persistCurrent=save}
  });
  assert.match(await page.textContent('#fitDressNote'),/保存失败/);
  await page.click('#fitAsk');
  await page.waitForSelector('.fit-result canvas');
  assert.match(await page.textContent('.fit-result'),/桃酿.*宫花一匣/);
  await page.click('#fitting header button');
  await page.waitForFunction(()=>document.querySelector('#sheetTitle').textContent==='行囊');
  assert.doesNotMatch(await page.textContent('#sheetBody'),/宫花一匣/);
  await page.locator('#sheetBody button.npcrow').filter({hasText:'家传玉佩'}).click();
  await page.click('#sheetBody button[onclick*="dressFromBag"]');
  assert.equal(await page.getAttribute('[data-fit-head][aria-pressed=true]','data-fit-head'),'hair');
  assert.match(await page.textContent('#fitItems [aria-pressed=true]'),/家传玉佩/);
  replyId='tinglan';
  await page.click('#fitAsk');
  await page.waitForSelector('.fit-result canvas');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/玉兰髻、桃酿$/);
  await page.click('[data-fit-head="makeup"]');
  assert.match(await page.textContent('.fit-result'),/妆容 · 桃酿.*宫花一匣/);
  await page.click('#fitCancel');
  await page.click('#fitting header button');
  await page.waitForFunction(()=>document.querySelector('#sheetTitle').textContent==='行囊');
  await page.locator('#sheetBody button.npcrow').filter({hasText:'宫花一匣'}).click();
  await page.click('#sheetBody button[onclick*="dressFromBag"]');
  assert.equal(await page.getAttribute('[data-fit-head][aria-pressed=true]','data-fit-head'),'makeup');
  assert.match(await page.textContent('#fitItems [aria-pressed=true]'),/宫花一匣/);
  await page.click('[data-fit-head="hair"]');
  await page.click('#fitCancel');
  await page.click('#fitting header button');
  await page.waitForFunction(()=>document.querySelector('#sheetTitle').textContent==='行囊');
  assert.equal(await page.locator('#sheetBody button.npcrow').filter({hasText:'宫花一匣'}).count(),1);
  await page.evaluate(()=>UI.closeSheet());
}

async function checkMarketDressing(page){
  await page.setViewportSize({width:320,height:568});
  await page.evaluate(async()=>{
    const s=buildHeqinOpening();
    s.protagonist.silver=200;s.inventory=[];s.time={...s.time,year:1,month:1};
    restoreSave({state:s,history:[]});phase='FOCUS_SELECT';
    state.market={ym:marketKey(),version:MARKET_VERSION,items:marketFallback(marketKey()).slice(0,20)};
    await Game.openMarket();
  });
  await page.click('.market-nav button:has-text("首饰")');
  const pins=page.locator('#marketOrnaments button');
  assert.equal(await pins.count(),6);
  assert.ok(await pins.evaluateAll(rows=>rows.every(row=>{
    const desc=row.querySelector('.nr-role');
    return desc.clientWidth>=desc.scrollWidth&&desc.clientHeight>=desc.scrollHeight;
  })));
  await pins.filter({hasText:'松石金铃钗'}).click();
  assert.match(await page.textContent('#sheetBody'),/金铃双髻 · 流火/);
  for(let i=0;i<2;i++)await page.click('#sheetBody button[onclick*="buyMarketItem"]');
  await page.evaluate(()=>{UI.closeSheet();Fitting.open();Fitting.tab('hair')});
  assert.match(await page.textContent('#fitItems'),/金铃双髻 · 宫市/);
  replyId='zhuyu';
  await page.click('[data-ornament="0"]');
  await page.click('#fitAsk');
  await page.waitForFunction(()=>document.querySelector('#fitDressNote').textContent.includes('款式不符'));
  assert.equal(await page.evaluate(()=>state.inventory.find(it=>it.name==='松石金铃钗').count),2);
  for(const part of ['hair','makeup']){
    await page.click('[data-fit-head="'+part+'"]');
    await applyStyle(page,'jinling');
    const payload=JSON.parse(requests.at(-1).messages[1].content);
    assert.deepEqual(payload.choices.map(c=>c.name),[part==='hair'?'金铃双髻':'流火']);
  }
  assert.ok(await page.evaluate(()=>!state.inventory.some(i=>i.name==='松石金铃钗')));
  await page.click('#fitCancel');
  await page.click('[data-fit-head="hair"]');
  await page.click('#fitCancel');
  assert.equal(await page.evaluate(()=>state.inventory.find(it=>it.name==='松石金铃钗').count),2);
  await page.click('#fitting header button');
}

async function checkLayers(){
  const load=async id=>{
    const img=new Image();
    img.src='assets/appearance/'+id+(id.startsWith('makeup-')?'.svg':'.webp');
    await img.decode();
    return img;
  };
  const portrait=await load('portrait'),hands=await load(FitPose.source);
  const count={heads:0,full:0,separates:0},lips=new Set();
  const ids=Object.keys(FitPortraits.names('hair'));
  const collection=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await load('portraits/'+id)])));
  const styles={...collection},colors={...collection};
  for(const id of ids)if(FitPortraits.hairSource(id)!==id)styles[id]=await load('portraits/'+FitPortraits.hairSource(id));
  for(const id of Object.keys(Dressing.heads.hair))if(!styles[id])styles[id]=await load('hair-'+id);
  for(const id of Object.keys(Dressing.heads.makeup))if(!colors[id])colors[id]=await load('makeup-'+id);
  let head;
  const crowns=new Map();
  for(const [makeup,color] of Object.entries(colors)){
    let reference,eyes,forehead,cheeks;
    for(const [style,hair] of Object.entries(styles)){
      const overlay=!ids.includes(makeup);
      const layer=overlay?FitSeams.headLayer(portrait,hair,style,collection.original,'original',color):
        FitSeams.headLayer(portrait,hair,style,color,makeup);
      if(layer.width!==780)throw Error(style+' / '+makeup+' 高清图被降采样');
      const ctx=layer.getContext('2d',{willReadFrequently:true});
      const pixels=(x,y,w,h)=>ctx.getImageData((x-388)*3,y*3,w*3,h*3).data;
      if(!ids.includes(style)){
        // 三倍插值时，最外侧一个像素会采到脸旁的发丝。
        const face=pixels(487,195,62,82);
        reference??=face;
        if(!face.every((v,i)=>v===reference[i]))throw Error(style+' 改动了脸或颈部');
        const extra=pixels(576,267,6,10);
        if(extra.some((v,i)=>i%4===3&&v>90))throw Error(style+' 右耳外有重影');
      }
      const paint=pixels(489,174,58,69);
      eyes??=paint;
      if(!paint.every((v,i)=>v===eyes[i]))throw Error(style+' 改动了 '+makeup+' 的眉眼');
      const flower=pixels(508,155,20,17),details=pixels(475,189,86,23);
      forehead??=flower;cheeks??=details;
      if(!flower.every((v,i)=>v===forehead[i])||!details.every((v,i)=>v===cheeks[i]))
        throw Error(style+' 改动了 '+makeup+' 的眉心、眼尾或面饰');
      const crown=pixels(434,71,168,58);
      if(!crowns.has(style))crowns.set(style,crown);
      const prior=crowns.get(style);
      if(!crown.every((v,i)=>v===prior[i]))throw Error(makeup+' 改动了 '+style+' 的发髻');
      if(pixels(489,268,58,11).some((v,i)=>i%4===3&&v<245))throw Error(style+' 颈部透底');
      if(pixels(390,43,20,38).some((v,i)=>i%4===3&&v>30))throw Error(style+' 左上角残留绢底');
      if(style==='jinling'&&pixels(391,48,254,22).some((v,i)=>i%4===3&&v>15))
        throw Error('金铃双髻发顶残留绢底');
      for(const x of [390,628]){
        if(pixels(x,310,18,31).some((v,i)=>i%4===3&&v>30))throw Error(style+' 肩外残留原衣料');
      }
      if(style==='taoniang'||style==='qinghe'){
        for(const x of [471,557])if(pixels(x,287,8,32).some((v,i)=>i%4===3&&v<245))
          throw Error(style+' 披发在衣领上方断开');
      }
      if(style==='qinghe'&&pixels(502,82,32,12).some((v,i)=>i%4===3&&v<245))
        throw Error('白玉莲冠透底');
      if(style==='diemeng'&&[454,572].some(x=>pixels(x,82,8,8).some((v,i)=>i%4===3&&v>30)))
        throw Error('银蝶飞仙髻双环内残留绢底');
      if(style==='fengshou'&&pixels(582,300,60,50).some((v,i)=>i%4===3&&v>30))
        throw Error('束锦辫发带下残留原衣料');
      if(style==='original')lips.add(pixels(512,242,14,7).join());
      if(style==='taoniang'&&makeup==='shuying')head=layer;
      else layer.width=0;
      count.heads++;
    }
  }
  if(lips.size!==Object.keys(colors).length)throw Error('不同妆容未分别渲染唇色');
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=1536;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const empty=document.createElement('canvas');
  empty.width=canvas.width;empty.height=canvas.height;
  const bust=document.createElement('canvas');
  bust.width=1024;bust.height=400;
  const collar=bust.getContext('2d',{willReadFrequently:true});
  const parts=part=>Wardrobe.catalog.filter(g=>g.part===part).map(g=>g.id);
  // 像试衣窗口一样分别缩放头像和衣片。先合成整图再放大会漏掉插值造成的亮线。
  const zoom=document.createElement('canvas');
  zoom.width=154;zoom.height=14;
  const g=zoom.getContext('2d',{willReadFrequently:true}),checked=new Set();
  function checkJoints(id,layers){
    if(checked.has(id))return;
    checked.add(id);
    const hem=()=>ctx.getImageData(335,850,360,40).data;
    FitSeams.paint(canvas,{id,portrait,head:null,full:layers.full||layers.top});
    const before=hem();
    // 单看衣袖，下面的裙子会遮住袖口和手腕之间的缺口。
    FitSeams.paint(canvas,{id,portrait,hands,head:null,full:layers.full||layers.top});
    FitSeams.paint(bust,{id,portrait,head:null,top:layers.full||layers.top,collarOnly:true});
    const fromSave=collar.getImageData(330,270,376,110).data;
    if(!ctx.getImageData(330,270,376,110).data.every((v,i)=>fromSave[i]===v))
      throw Error(id+' 读档头像与立绘的衣领不一致');
    if(!hem().every((v,i)=>v===before[i]))throw Error(id+' 校准手臂改动了衣摆');
    for(const [x,y] of [[366,565],[660,565],[414,616],[614,620],[465,661],[570,675]]){
      const square=ctx.getImageData(x-4,y-4,9,9).data;
      if(square.some((v,i)=>i%4===3&&v<180))throw Error(id+' 肘腕处透底 @ '+[x,y]);
    }
    // 这两款旧图的掌根与反搭的指尖分别伸出新手形。露出的应是藕紫、黛色衣料。
    if(id==='jiangxue'||id==='daishu'){
      const [x,y]=id==='jiangxue'?[495,710]:[535,756];
      const edge=ctx.getImageData(x,y,3,3).data;
      for(let i=0;i<edge.length;i+=4){
        if(edge[i]-edge[i+2]>(id==='jiangxue'?36:12))throw Error(id+' 掌缘残留旧手势');
      }
    }
    g.clearRect(0,0,zoom.width,zoom.height);
    g.imageSmoothingQuality='high';
    const scale=3.5,x=-496*scale,y=-277*scale;
    FitPortraits.draw(g,head,x,y,scale);
    g.drawImage(canvas,x,y,1024*scale,1536*scale);
    const px=g.getImageData(0,0,zoom.width,zoom.height).data;
    for(let i=zoom.width*4;i<px.length;i+=4){
      if(px[i+3]<250)throw Error(id+' 下颌接缝处透底');
      for(let n=0;n<3;n++)if(Math.abs(px[i+n]-px[i+n-zoom.width*4])>3)
        throw Error(id+' 颈部出现横线 @ '+[i/4%zoom.width,Math.floor(i/4/zoom.width)]);
    }
  }
  // 直接量合成像素。连着一整片仍可能是肩膀过宽、手腕下坠或裙子被拉窄。
  function outline(pixels,start,width){
    let l=0,r=width-1;
    while(l<r&&pixels[start+l*4+3]<125)l++;
    while(r>l&&pixels[start+r*4+3]<125)r--;
    return [l,r,r-l+1];
  }
  function checkUpper(id){
    const [l,r,w]=outline(ctx.getImageData(0,390,1024,1).data,0,1024);
    // 晚岫两侧还有一层外翻披肩。
    if(Math.abs((l+r)/2-515)>6||Math.abs(w-(id==='jiangxiu'?327:300))>10)
      throw Error(id+' 肩线异常 '+[l,r,w]);
    const hand=ctx.getImageData(466,680,96,40).data;
    let skin=0;
    for(let i=0;i<hand.length;i+=4){
      const r=hand[i],g=hand[i+1],b=hand[i+2];
      if(hand[i+3]>224&&r>208&&g>=145&&g<211&&r-g>=23&&r-g<=54&&g-b>4&&g-b<27)skin++;
    }
    if(skin<1200)throw Error(id+' 双手移出腰前 '+skin);
  }
  const centerPleats=()=>new Uint32Array(ctx.getImageData(480,1010,64,400).data.buffer);
  function checkSkirt(skirtId,skirt){
    // 用透明上装单独看裙腰，排除长袄遮挡；鞋尖与原稿逐像素对照。
    ctx.clearRect(0,0,1024,1536);
    ctx.drawImage(skirt,0,0);
    const shoes=ctx.getImageData(0,1450,1024,86).data;
    FitSeams.paint(canvas,{portrait,head:null,id:'wardrobe-001',top:empty,skirt,skirtId});
    const after=ctx.getImageData(0,1450,1024,86).data;
    if(!shoes.every((v,i)=>v===after[i]))throw Error(skirtId+' 裙脚或鞋位改变');
    const pixels=ctx.getImageData(0,610,1024,791).data;
    let last=0;
    for(let y=610;y<=1400;y+=10){
      const [l,r,w]=outline(pixels,(y-610)*4096,1024);
      if(y<=750&&(Math.abs((l+r)/2-512)>5||Math.abs(w-(182+.4*(y-600)))>14))
        throw Error(skirtId+' 裙腰宽度或中线异常 '+[y,l,r]);
      if(last&&(w<last-1||w>last+12))throw Error(skirtId+' 裙褶突变 '+[y,last,w]);
      last=w;
    }
    return centerPleats();
  }
  // 空白衣片只留下共用的手。透明边缘和投影随衣料混色，只比较手形内的实色像素。
  const palms=()=>ctx.getImageData(448,648,144,136).data;
  FitSeams.paint(canvas,{id:FitPose.source,full:empty,portrait,hands,head:null});
  const reference=palms(),inside=[];
  for(let i=0;i<reference.length;i+=4)if(reference[i+3]===255)inside.push(i);
  if(inside.length<7000)throw Error('共用手形缺失 '+inside.length);
  for(const [x,y] of [[461,679],[573,695],[517,707],[491,755],[497,768],[506,771],[521,765]]){
    if(reference[((y-648)*144+x-448)*4+3]!==255)throw Error('腕部或指尖移位 @ '+[x,y]);
  }
  function check(id,layers,pleats){
    const name=[id,layers.skirtId].filter(Boolean).join('/');
    checkJoints(id,layers);
    if(!FitSeams.paint(canvas,{id,portrait,hands,head,...layers}))throw Error(name+' 合成失败');
    function solid(x,y,w,h,threshold=160){
      const pixels=ctx.getImageData(x,y,w,h).data;
      for(let i=3;i<pixels.length;i+=4){
        if(pixels[i]<threshold)throw Error(name+' 透底 @ '+[x+(i>>2)%w,y+Math.floor(i/4/w)]);
      }
    }
    const hand=palms();
    for(const i of inside){
      for(let c=0;c<4;c++)if(hand[i+c]!==reference[i+c])
        throw Error(name+' 换装改变手势 @ '+[448+i/4%144,648+Math.floor(i/576)]);
    }
    solid(488,270,60,60);
    if(id==='feideng')solid(486,276,65,14);
    solid(465,570,95,840);
    if(pleats){
      checkUpper(id);
      solid(425,610,174,40);
      solid(416,650,192,165);
      if(!centerPleats().every((v,i)=>v===pleats[i]))throw Error(name+' 换衫改变裙褶');
      if(id==='wardrobe-005'&&ctx.getImageData(423,600,1,1).data[3]>50)
        throw Error(name+' 左侧系带后露出裙腰');
      if(id==='fuqu'){solid(290,740,3,4,210);solid(734,740,3,4,210)}
    }
  }
  for(const id of parts('full')){check(id,{full:await load(id)});count.full++}
  const tops=await Promise.all(parts('top').map(async id=>[id,await load(id)]));
  for(const skirtId of parts('skirt')){
    const skirt=await load(skirtId);
    const pleats=checkSkirt(skirtId,skirt);
    for(const [id,top] of tops){check(id,{top,skirt,skirtId},pleats);count.separates++}
  }
  return {counts:count,handPixels:inside.length};
}
