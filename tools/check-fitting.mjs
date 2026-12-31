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
const otherOrigin='https://preview.hongqiangyin-preview.pages.dev';
// 手选发妆不发请求。从行囊请侍女推荐时，只有本地模拟网关提供款式编号。
let replyId='yuepo';
const requests=[];
async function applyStyle(page,id){
  await page.click('#fitItems [data-id="'+id+'"]');
  await page.waitForSelector('#fitClothes .btn-paper:enabled');
  assert.equal(await page.getAttribute('#fitItems [aria-pressed=true]','data-id'),id);
}
// 行囊与采买分别验证按部位选款。规则回归复用完整的逐像素与状态栏检查。
export {checkLayers,checkTop};
if(import.meta.main??(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))){
  await checkFitting();
}
async function checkFitting(){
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
    if(![origin,otherOrigin].includes(url.origin)||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(otherOrigin);
  if(await page.locator('#updateNotice.on button').count())await page.locator('#updateNotice.on button').click();
  assert.ok(await page.evaluate(()=>{
    const s=buildHeqinOpening(),item=s.inventory.shift();
    s.inventory=s.inventory.filter(it=>!rankGiftOf(it));
    s.dressLayers={hair:'wanji',ornament:{part:'hair',item,index:0,before:'original'}};
    restoreSave({state:s,history:[]});
    Fitting.open();Fitting.tab('hair');
    return !Fitting.freeLooks&&document.querySelectorAll('[data-fit-head]:disabled').length===2&&
      !document.querySelector('.fit-looks')&&!!Dressing.active(state,'hair')&&!state.inventory.some(i=>i.name===item.name);
  }),'非内测站不免费开放普通发妆，不改动旧档借用记录');
  await page.goto(origin);
  if(await page.locator('#updateNotice.on button').count())await page.locator('#updateNotice.on button').click();
  await checkWindow(page);
  await checkAvatar(page);
  await checkCatalog(page);
  await checkBag(page);
  await checkMarketDressing(page);
  const {counts,handPixels}=await page.evaluate(checkLayers);
  assert.deepEqual(counts,{heads:21*21,full:25,separates:616});
  await checkTop(page);
  assert.deepEqual(errors,[]);
  console.log('外观预览、保存及合成检查通过',counts,'每套手形对照像素',handPixels);
}finally{await browser.close()}
}

// 分别检查住处的深色信息栏和外观页的纸色。原生状态栏需真机验收。
async function checkStatusEdge(page,sat,mode,home=false){
  const {width}=page.viewportSize();
  const png=await page.screenshot({clip:{x:0,y:0,width,height:sat+42},scale:'css'});
  const mismatch=await page.evaluate(async ({src,sat,mode,home})=>{
    const image=new Image();
    image.src=src;
    await image.decode();
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.canvas.width=image.width;
    ctx.canvas.height=image.height;
    ctx.fillStyle=home?'#292521':mode==='light'?'#f4eee4':'#201b18';
    ctx.fillRect(0,0,1,1);
    const paper=ctx.getImageData(0,0,1,1).data;
    ctx.drawImage(image,0,0);
    const pixels=ctx.getImageData(0,0,image.width,image.height).data;
    for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){
      if((home?y>=sat:y>sat)&&x>=5&&x<image.width-5)continue; // 略过顶栏分隔线、花枝与文字
      const i=(y*image.width+x)*4;
      if(paper.some((v,k)=>Math.abs(v-pixels[i+k])>1))return {x,y,rgb:[...pixels.slice(i,i+3)]};
    }
    return null;
  },{src:'data:image/png;base64,'+png.toString('base64'),sat,mode,home});
  assert.equal(mismatch,null,home?'住处信息栏保留原深色':'外观页的安全区与'+mode+'纸色一致');
}

async function checkHomeBar(page,sat){
  await page.waitForFunction(()=>document.querySelector('meta[name=theme-color]').content==='#292521');
  assert.ok(await page.evaluate(()=>{
    const style=s=>getComputedStyle(document.querySelector(s));
    return ['html','body','#globalbar'].every(s=>style(s).backgroundColor==='rgb(41, 37, 33)')&&
      style('#globalbar .gb-time').color==='rgb(251, 241, 223)'&&
      style('#globalbar .tstat label').color==='rgb(209, 192, 171)'&&
      style('#globalbar .gb-settings').borderLeftColor==='rgb(94, 81, 68)';
  }),'信息栏保留深色底、浅色文字和原分隔线');
  await checkStatusEdge(page,sat,null,true);
}

async function checkTop(page){
  await page.setViewportSize({width:402,height:874});
  await page.addInitScript(()=>{
    if(location.hash!=='#browser')Object.defineProperty(navigator,'standalone',{value:location.hash==='#standalone'});
  });
  for(const [entry,sat] of [['browser',0],['browser',62],['safari',0],['standalone',0],['standalone',62]]){
    await page.emulateMedia({colorScheme:'light'});
    await page.goto(origin+'/?top='+entry+sat+'#'+entry);
    const initial=await page.locator('meta[name=theme-color]').getAttribute('content');
    assert.equal(await page.locator('meta[name=apple-mobile-web-app-status-bar-style]').getAttribute('content'),'default');
    await page.evaluate(sat=>{
      localStorage.setItem(SET_KEY,JSON.stringify({theme:'auto',sfx:false,bgm:false}));applyTheme();
      document.documentElement.style.setProperty('--sat',sat+'px');
      localStorage.setItem('hqy.guide.fitting','1');
      localStorage.setItem('hqy.guide.fitting/top','1');
      state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';
      UI.show('#screen-main');UI.updateHomebar();
    },sat);
    await page.waitForSelector('#globalbar .gb-time:visible');
    if(entry==='standalone')await checkHomeBar(page,sat);
    else assert.equal(await page.locator('#globalbar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(41, 37, 33)','浏览器保留原顶栏');
    assert.ok(await page.evaluate(()=>{
      document.querySelector('#hsDressing').click();
      const paper=getComputedStyle(document.querySelector('#fitting .rm-card')).backgroundColor;
      return ['html','body','#fitting'].every(s=>getComputedStyle(document.querySelector(s)).backgroundColor===paper)&&
        getComputedStyle(document.querySelector('#globalbar .gb-time')).visibility==='hidden';
    }),'外观打开首帧即隐藏常驻顶栏的内容');
    await page.waitForSelector('#fitting .guide-open:visible');
    for(const mode of ['light','dark']){
      await page.emulateMedia({colorScheme:mode});
      await page.waitForFunction(mode=>document.querySelector('meta[name=theme-color]').content===
        (mode==='light'?'#f4eee4':'#201b18'),mode);
      assert.ok(await page.evaluate(({mode,sat})=>{
        const norm=document.createElement('div');
        norm.style.color=document.querySelector('meta[name=theme-color]').content;
        const title=document.querySelector('#fitTitle').getBoundingClientRect();
        return getComputedStyle(document.documentElement).colorScheme===mode&&
          (!navigator.standalone||getComputedStyle(document.querySelector('#globalbar')).backgroundColor===norm.style.color)&&
          ['html','body','#fitting','#fitting .rm-card'].every(s=>getComputedStyle(document.querySelector(s)).backgroundColor===norm.style.color)&&
          title.top>=sat&&Math.abs(title.left+title.right-innerWidth)<2&&
          getComputedStyle(document.querySelector('#globalbar .gb-time')).visibility==='hidden';
      },{mode,sat}),'视口、外观和系统取色一致，标题在安全区下方居中');
      await checkStatusEdge(page,sat,mode);
    }
    if(entry==='standalone'&&!sat){
      await page.emulateMedia({colorScheme:'light'});
      await page.setViewportSize({width:874,height:402});
      await page.waitForFunction(()=>document.querySelector('meta[name=theme-color]').content==='#f4eee4');
      await checkStatusEdge(page,0,'light');
      await page.setViewportSize({width:402,height:874});
      await checkStatusEdge(page,0,'light');
    }
    await page.click('#fitting header button:first-child');
    await page.waitForSelector('#fitting[open]',{state:'detached'});
    await page.waitForSelector('#globalbar .gb-time:visible');
    if(entry==='standalone'){
      await page.emulateMedia({colorScheme:'dark'});
      await checkHomeBar(page,sat);
      await page.evaluate(()=>saveSettings({...loadSettings(),theme:'light'}));
      await checkHomeBar(page,sat);
    }else await page.waitForFunction(initial=>document.querySelector('meta[name=theme-color]').content===initial,initial);
  }
}

async function checkWindow(page){
  const view=page.locator('.fit-stage canvas'),save=page.locator('#fitClothes .btn-paper');
  const pixels=()=>view.evaluate(canvas=>canvas.toDataURL());
  const stageHeight=()=>view.evaluate(c=>c.clientHeight);
  const missingHands='**/appearance/wardrobe-028.webp*';
  await page.route(missingHands,route=>route.abort());
  await page.evaluate(()=>{
    document.documentElement.dataset.theme='';
    localStorage.removeItem(SET_KEY);
    state=normalizeState(buildHeqinOpening());
    state.dressLayers={full:'feideng',hair:'guiyan'};
    state.inventory=[];state.servantIds=[];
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
  const allStyles=async part=>{
    const rows=await page.locator('#fitItems [data-id]').evaluateAll(items=>items.map(it=>it.dataset.id));
    assert.deepEqual(rows,await page.evaluate(key=>Object.keys(FitPortraits.names(key)),part));
    assert.equal(rows.length,21);
    assert.equal(await page.locator('#fitAsk').count(),0);
    assert.equal(await stageHeight(),height);
  };
  await allStyles('hair');
  assert.equal(await page.getAttribute('#fitItems [aria-pressed=true]','data-id'),'guiyan');
  await page.evaluate(()=>{Fitting.choose('xingxia');Fitting.confirm()});
  assert.ok(await save.isDisabled()&&await pixels()===before,'发型页忽略旧款编号');
  await page.click('#fitItems [data-id="yuepo"]');
  await page.waitForFunction(()=>document.querySelector('#fitState').textContent==='预览失败');
  assert.ok(await save.isDisabled()&&await pixels()===before,'缺图不存，保留上一张预览');
  await page.unroute(missing);
  await applyStyle(page,'yuepo');
  await page.waitForSelector('#fitItems [data-id="yuepo"] canvas');
  const hairOnly=await pixels();
  assert.ok(hairOnly!==before,'单点直接试发');
  await page.click('[data-fit-head="makeup"]');
  await allStyles('makeup');
  await page.click('#fitting .guide-close'); // 首次试妆的说明卡会挡住下方款式
  await applyStyle(page,'chunxing');
  await applyStyle(page,'dansha');
  assert.ok(await pixels()!==hairOnly,'妆容应即时更新');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/珠桂髻、丹砂$/);
  assert.ok(await page.evaluate(()=>state.dressLayers.hair==='guiyan'&&!state.dressLayers.makeup));
  await page.click('#fitClothes button:first-child');
  await page.waitForFunction(img=>document.querySelector('.fit-stage canvas').toDataURL()===img,before);
  assert.ok(await save.isDisabled());
  await applyStyle(page,'tinglan');
  await page.click('#fitting header button');
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.equal(requests.length,0);
  assert.ok(await page.evaluate(()=>!state.dressLayers.makeup&&state.inventory.length===0));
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
  await applyStyle(page,'biyi');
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
  assert.ok(await page.evaluate(()=>state.dressLayers.full==='feideng'&&safePoint.state.dressLayers.hair==='guiyan'));
  await page.setViewportSize({width:390,height:844});
  await page.click('[data-fit-head="makeup"]');
  await applyStyle(page,'hongmei');
  const mixed=await pixels();
  await save.click();
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  const expected={full:null,skirt:'brocade',top:'wardrobe-005',hair:'biyi',makeup:'hongmei'};
  const saves=await page.evaluate(()=>[loadCurrent(),JSON.parse(localStorage.getItem(SV.auto))].map(p=>({
    layers:p.state.dressLayers,count:p.state.inventory.length,
    hair:p.xunStart.state.dressLayers.hair,makeup:p.xunStart.state.dressLayers.makeup
  })));
  for(const saved of saves)assert.deepEqual(saved,{layers:expected,count:0,hair:'biyi',makeup:'hongmei'});
  await page.evaluate(()=>{
    if(!saveToSlot(1,false)||!loadFromSlot(SV.manual(1)))throw Error('换装后手动存档无法恢复');
    Fitting.open();
  });
  await view.waitFor({state:'visible'});
  await page.click('[data-fit-head="makeup"]');
  assert.ok(await pixels()===mixed,'读档后应恢复同一套衣装、发式和妆容');
  await page.evaluate(()=>Fitting.close());
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.ok(await page.evaluate(()=>{
    const old=normalizeState(buildHeqinOpening());
    const bag=JSON.stringify(old.inventory);
    const [b]=old.inventory.splice(2,1),[a]=old.inventory.splice(0,1);
    old.dressLayers={hair:'yunji',makeup:'hongmei',ornaments:{
      hair:{part:'hair',item:a,index:0,before:'wanji'},makeup:{part:'makeup',item:b,index:2,before:'original'}
    }};
    restoreSave({state:old,history:[],xunStart:{state:cloneGameData(old),history:[]}});
    restoreSave(loadCurrent());
    return [state,safePoint.state].every(s=>!s.dressLayers.ornaments&&s.dressLayers.hair==='original'&&
      s.dressLayers.makeup==='hongmei'&&JSON.stringify(s.inventory)===bag);
  }),'旧档与旬首各退还原物一次，下架发型恢复原发式，妆容保留');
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
  await page.evaluate(()=>{Fitting.open();Fitting.tab('hair');Fitting.choose('shuying')});
  await waitForSave();
  assert.ok(await saved()===base,'试穿期间头像不能变化');
  await page.evaluate(()=>Fitting.close());
  await closed();
  assert.ok(await saved()===base,'未确认直接返回不保存');
  const wear=async (part,id)=>{
    await page.evaluate(([part,id])=>{
      Fitting.open();Fitting.tab(part);Fitting.choose(id);Fitting.choose(id);
    },[part,id]);
    await waitForSave();
    await page.evaluate(()=>Fitting.confirm());
    await closed();
    return saved();
  };
  const hair=await wear('hair','shuying');
  const both=await wear('makeup','yuepo');
  assert.ok(both!==hair&&both!==base,'同一头像同时显示选中的发型和妆容');
  assert.ok(await wear('makeup','original')===hair,'原妆不改变发型');
  assert.ok(await wear('hair','original')===base,'恢复原发式后应逐像素还原');
  const loops=await wear('hair','diemeng');
  const mixed=await wear('makeup','hongmei');
  assert.equal(new Set([base,loops,mixed]).size,3,'新发髻和不同原画的梅花面饰都应更新头像');
  assert.ok(await wear('makeup','original')===loops,'去掉梅花面饰后保留银蝶发髻');
  assert.ok(await wear('hair','original')===base);
  const makeup=await wear('makeup','yuepo');
  assert.equal(requests.length,0,'配置接口后手选发妆也不调用模型');
  const collar=await wear('top','wardrobe-005');
  const full=await wear('full','feideng');
  assert.equal(new Set([base,hair,makeup,collar,full]).size,5,'发型、妆容、上装与全身装都从立绘更新到头像');
  assert.ok(await pixels('#portrait-test .nd-av')===full&&await pixels('.cr-player-avatar')===base,'已显示的主角档案同步更新，新档预览仍为默认搭配');
  await page.evaluate(()=>{
    Fitting.open();Fitting.tab('top');Fitting.choose('haitang');Fitting.choose('haitang');
    Fitting.tab('makeup');Fitting.choose('tinglan');
  });
  await waitForSave();
  await page.evaluate(()=>{
    const persist=persistCurrent;
    try{persistCurrent=()=>false;Fitting.confirm()}finally{persistCurrent=persist}
    if(document.querySelector('#fitState').textContent!=='保存失败')throw Error('保存失败须在试衣窗口提示');
    Fitting.close();
  });
  await closed();
  assert.ok(await saved()===full,'写入失败不更换头像');
  assert.ok(await page.evaluate(()=>state.dressLayers.makeup==='yuepo'&&state.dressLayers.full==='feideng'));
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

async function checkCatalog(page){
  await page.evaluate(()=>{
    state=normalizeState(buildHeqinOpening());
    state.inventory=[];state.servantIds=[];
    Fitting.open();
  });
  for(const part of ['hair','makeup']){
    await page.click('[data-fit-head="'+part+'"]');
    const ids=await page.evaluate(key=>Object.keys(FitPortraits.names(key)),part);
    for(const id of ids){
      const button=page.locator('#fitItems [data-id="'+id+'"]');
      await button.click();
      await button.locator('canvas').waitFor();
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      if(id!=='original')await page.waitForSelector('#fitClothes .btn-paper:enabled');
    }
  }
  assert.equal(requests.length,0);
  await page.click('#fitting header button');
  await page.waitForSelector('#fitting[open]',{state:'detached'});
}

async function checkBag(page){
  await page.evaluate(()=>{
    localStorage.setItem(SET_KEY,JSON.stringify({baseUrl:'https://maid.invalid/v1',apiKey:'placeholder',model:'story',otherModel:'matching',sfx:false,bgm:false}));
    restoreSave({state:buildHeqinOpening(),history:[]});
    state.protagonist.familyBackstory='不应发送的开局资料';
    state.inventory.push(itemFlags({...Dressing.stock('桃花胭脂'),count:1}),itemFlags({name:'长命银锁',kind:'首饰',count:3,note:'不应发送的另一件'}));
    phase='FOCUS_SELECT';
    UI.openSheet('行囊');UI.setBagPane('gift');
  });
  const inventory=()=>page.evaluate(()=>JSON.stringify(state.inventory));
  const before=await inventory();
  // 行囊与详情各有首次说明。等真正在前台出现后再关闭，避免点在说明卡下面。
  await page.click('#panelGuide .guide-close');
  await page.locator('#sheetBody button.npcrow').filter({hasText:'桃花胭脂'}).click();
  await page.click('#panelGuide .guide-close');
  assert.equal(await page.locator('#sheetBody button:has-text("不可使用")').count(),0);
  await page.click('#sheetBody button[onclick*="dressFromBag"]');
  await page.click('[data-fit-head="hair"]');
  assert.equal(await page.locator('#fitAsk').count(),0,'妆品不能请人选发型');
  await page.click('[data-fit-head="makeup"]');
  await page.waitForSelector('#fitAsk:enabled');
  assert.equal(requests.length,0);
  const maidName=(await page.textContent('#fitAsk span')).slice(1,-2);
  replyId='shuanghuan';
  await page.evaluate(()=>Fitting.dress());
  assert.match(await page.textContent('#fitAsk small'),/款式不符/);
  assert.ok(await page.isDisabled('#fitClothes .btn-paper'));
  assert.equal(await inventory(),before);
  replyId='taoniang';
  await page.click('#fitAsk');
  await page.waitForSelector('#fitClothes .btn-paper:enabled');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/原发式、桃酿$/);
  const body=requests.at(-1),payload=JSON.parse(body.messages[1].content);
  assert.equal(body.model,'matching');
  assert.equal(payload.maid,maidName);
  assert.equal(payload.part,'妆容');
  assert.equal(payload.accessory.name,'桃花胭脂');
  assert.doesNotMatch(JSON.stringify(body),/不应发送|家传玉佩|长命银锁|宫花一匣/);
  assert.equal(payload.choices.length,20);
  await page.click('#fitClothes .btn-paper');
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.equal(await inventory(),before);
  await page.click('#sheetBody button[onclick*="sheetBack"]');
  await page.locator('#sheetBody button.npcrow').filter({hasText:'宫花一匣'}).click();
  await page.click('#sheetBody button[onclick*="dressFromBag"]');
  await page.waitForSelector('#fitAsk:enabled');
  assert.equal(await page.textContent('#fitAsk small'),'宫花一匣');
  assert.equal(await page.locator('#fitItems [data-id]').count(),21);
  await page.evaluate(async()=>{
    const real=requestDressing;
    let finish;
    try{
      requestDressing=()=>new Promise(r=>finish=r);
      const first=Fitting.dress();
      await Fitting.dress();
      finish('shuying');await first;
      if(document.querySelector('#fitItems [aria-pressed=true]').dataset.id!=='original')throw Error('取消梳妆仍换发');
      const late=Fitting.dress();
      Fitting.choose('zhuyu');
      finish('tinglan');await late;
    }finally{requestDressing=real}
  });
  await page.waitForSelector('#fitClothes .btn-paper:enabled');
  assert.match(await page.getAttribute('.fit-stage','aria-label'),/竹叶辫髻、桃酿$/);
  await page.click('#fitClothes .btn-paper');
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.equal(await inventory(),before,'手选和侍女推荐均不占用饰品');
  assert.ok(await page.evaluate(()=>state.dressLayers.hair==='zhuyu'&&state.dressLayers.makeup==='taoniang'&&!state.dressLayers.ornaments));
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
  await page.click('.guide-close');
  await page.click('#sheetBody button:text-is("梳妆用品")');
  const pins=page.locator('#marketOrnaments button');
  assert.equal(await pins.count(),9);
  assert.deepEqual(await page.evaluate(()=>['hair','makeup'].map(k=>
    state.market.items.filter(it=>it.origin==='ornament'&&Dressing.partOf(it)===k).length)),[7,2]);
  assert.doesNotMatch(await page.textContent('#marketOrnaments'),/金铃双髻|流火|发型 · 妆容/);
  assert.ok(await pins.evaluateAll(rows=>rows.every(row=>{
    const desc=row.querySelector('.nr-role');
    return desc.clientWidth>=desc.scrollWidth&&desc.clientHeight>=desc.scrollHeight;
  })));
  await pins.filter({hasText:'松石金铃钗'}).click();
  assert.match(await page.textContent('#sheetBody'),/绿松石下悬一对金铃/);
  assert.doesNotMatch(await page.textContent('#sheetBody'),/金铃双髻|流火|发型 · 妆容/);
  assert.match(await page.textContent('#sheetBody'),/可请贴身侍女按用品的类别搭配发型或妆容/);
  assert.equal(await page.locator('.guide-close:visible').count(),0,'采买详情已列明单价和库存');
  await page.click('#sheetBody button[onclick*="buyMarketItem"]');
  await page.click('#sheetBody button[onclick*="sheetBack"]');
  await pins.filter({hasText:'桃花胭脂'}).click();
  await page.click('#sheetBody button[onclick*="buyMarketItem"]');
  assert.equal(await page.evaluate(()=>state.protagonist.silver),179);
  await page.evaluate(()=>{UI.closeSheet();Fitting.open(state.inventory.find(it=>it.name==='松石金铃钗'))});
  assert.equal(await page.textContent('#fitAsk small'),'松石金铃钗');
  // 同一发饰可推荐不同发型。请人挑妆另用妆品，手选仍不需要任何用品。
  for(const [part,id,total] of [['hair','jinling',20],['hair','zhuyu',19],['makeup','yuepo',20]]){
    replyId=id;
    if(part==='makeup'){
      await page.click('[data-fit-head="makeup"]');
      assert.equal(await page.locator('#fitAsk').count(),0,'不能借发饰选妆');
      await page.click('#fitClothes .btn-paper');
      await page.waitForSelector('#fitting[open]',{state:'detached'});
      await page.evaluate(()=>Fitting.open(state.inventory.find(it=>it.name==='桃花胭脂')));
    }
    await page.click('[data-fit-head="'+part+'"]');
    await page.click('#fitAsk');
    await page.waitForSelector('#fitItems [data-id="'+id+'"][aria-pressed=true]');
    await page.waitForSelector('#fitClothes .btn-paper:enabled');
    const payload=JSON.parse(requests.at(-1).messages[1].content);
    assert.equal(payload.choices.length,total);
    const hair=part==='hair',name=hair?'松石金铃钗':'桃花胭脂';
    assert.equal(payload.part,hair?'发型':'妆容');
    assert.equal(payload.accessory.name,name);
    assert.match(payload.accessory.description,hair?/绿松石/:/两颊/);
    assert.ok(!payload.choices.some(c=>c.id==='huating'||c.id==='shuangzhi'));
    assert.equal(await page.textContent('#fitAsk small'),name);
    assert.ok(await page.isEnabled('#fitAsk'));
  }
  await page.click('#fitClothes .btn-paper');
  await page.waitForSelector('#fitting[open]',{state:'detached'});
  assert.ok(await page.evaluate(()=>state.inventory.find(it=>it.name==='松石金铃钗').count===1&&
    state.inventory.find(it=>it.name==='桃花胭脂').count===1&&
    state.dressLayers.hair==='zhuyu'&&state.dressLayers.makeup==='yuepo'));
}

async function checkLayers(){
  const load=async id=>{
    const img=new Image();
    img.src='assets/appearance/'+id+'.webp';
    await img.decode();
    return img;
  };
  const portrait=await load('portrait'),hands=await load(FitPose.source);
  const count={heads:0,full:0,separates:0},lips=new Set();
  const ids=Object.keys(FitPortraits.names('hair'));
  const collection=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await load('portraits/'+id)])));
  const styles={...collection},colors={...collection};
  for(const id of ids)if(FitPortraits.hairSource(id)!==id)styles[id]=await load('portraits/'+FitPortraits.hairSource(id));
  let head;
  const crowns=new Map(),temples=new Map();
  for(const [makeup,color] of Object.entries(colors)){
    let eyes,forehead,cheeks;
    for(const [style,hair] of Object.entries(styles)){
      const layer=FitSeams.headLayer(portrait,hair,style,color,makeup);
      if(layer.width!==780)throw Error(style+' / '+makeup+' 高清图被降采样');
      const ctx=layer.getContext('2d',{willReadFrequently:true});
      const pixels=(x,y,w,h)=>ctx.getImageData((x-388)*3,y*3,w*3,h*3).data;
      const paint=pixels(489,174,58,69);
      eyes??=paint;
      if(!paint.every((v,i)=>v===eyes[i]))throw Error(style+' 改动了 '+makeup+' 的眉眼');
      const flower=pixels(508,155,20,17),details=pixels(475,189,86,23);
      forehead??=flower;cheeks??=details;
      if(!flower.every((v,i)=>v===forehead[i])||!details.every((v,i)=>v===cheeks[i]))
        throw Error(style+' 改动了 '+makeup+' 的眉心、眼尾或面饰');
      // 额角在眉弓之上，内侧让开花钿。换妆不能带进原稿的碎发。
      for(const x of [483,546]){
        const key=style+x,edge=pixels(x,151,7,14);
        if(!temples.has(key))temples.set(key,edge);
        const source=temples.get(key);
        if(!edge.every((v,i)=>v===source[i]))throw Error(makeup+' 改动了 '+style+' 的额角');
      }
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
      if(style==='chunmian'&&[451,581].some(x=>pixels(x,108,3,2).some((v,i)=>i%4===3&&v>30)))
        throw Error('海棠环髻双环内残留绢底');
      if(style==='biyi'&&pixels(498,87,39,8).some((v,i)=>i%4===3&&v<245))
        throw Error('双鱼碧玉梳透底');
      if(style==='guiyan'&&pixels(440,112,6,4).some((v,i)=>i%4===3&&v<245))
        throw Error('银燕透底');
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
    // 原图对中后的颈缘。只查连通外轮廓，不能用固定宽度的颈条截掉衣角。
    const dx={'wardrobe-001':4,'wardrobe-003':4,'wardrobe-033':5,'wardrobe-034':6,
      'wardrobe-042':6,'wardrobe-043':4,'wardrobe-045':4,'wardrobe-046':5,'wardrobe-047':4}[id];
    // 001、003 已换原画并取消领角位移。核对颈根和原稿对中后每行的实际外缘，045 仍按校准后的轮廓。
    const samples={
      'wardrobe-001':[[281,485,551],[284,485,551],[290,484,553]],
      'wardrobe-003':[[281,485,551],[288,485,552],[298,480,557],[305,477,559],[310,474,562]],
      'wardrobe-045':[[281,485,551],[287,482,554],[293,478,558]]
    }[id];
    if(samples){
      if(id==='wardrobe-001'||id==='wardrobe-003'){
        const raw=empty.getContext('2d');
        raw.clearRect(0,0,1024,1536);
        raw.drawImage(layers.full||layers.top,dx,0);
        const ref=raw.getImageData(450,281,136,30).data;
        for(let row=0;row<30;row++){
          const xs=[];
          for(let x=0;x<136;x++)if(ref[(row*136+x)*4+3]>=128)xs.push(450+x);
          if(!xs.length)throw Error(id+' 原图缺少领角 @ '+(281+row));
          samples.push([281+row,xs[0],xs.at(-1)+1]);
        }
        raw.clearRect(0,0,1024,1536);
      }
      for(const [y,left,right] of samples){
        const pixels=ctx.getImageData(450,y,136,1).data;
        const solid=[];
        for(let i=3;i<pixels.length;i+=4)if(pixels[i]>=128)solid.push(450+(i>>2));
        if(!solid.length||Math.abs(solid[0]-left)>1||Math.abs(solid[solid.length-1]+1-right)>1)
          throw Error(id+' 领角位置异常 @ '+[y,solid[0],solid[solid.length-1]]);
      }
    }else if(dx!==undefined){
      const raw=empty.getContext('2d');
      raw.clearRect(0,0,1024,400);
      raw.drawImage(layers.full||layers.top,dx,0);
      const ref=raw.getImageData(450,282,136,10).data,actual=ctx.getImageData(450,282,136,10).data;
      raw.clearRect(0,0,1024,1536);
      for(let i=3;i<ref.length;i+=4){
        const x=450+(i>>2)%136;
        if(x>=487&&x<549)continue;
        if(Math.abs(actual[i]-ref[i])>2)throw Error(id+' 颈缘与衣片不符 @ '+[x,282+Math.floor(i/544)]);
      }
    }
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
