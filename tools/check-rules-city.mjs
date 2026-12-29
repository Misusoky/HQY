// 测试专用源只从本工作树供应静态文件，不接入真实接口或玩家存档。
import assert from 'node:assert/strict';
import {reportMobileFailure} from './rules-browser-fixture.mjs';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const root=resolve('.'),base='https://rules-city.test';
async function testSize(width,height){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',
    hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.setDefaultTimeout(4000);
  await page.route('**/*',r=>{
    const u=new URL(r.request().url());
    const path=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
    if(u.origin===base&&path.startsWith(root+sep)&&existsSync(path))return r.fulfill({path});
    if(r.request().resourceType()==='fetch')errors.push(u.origin);
    return r.abort();
  });
  const q=sel=>page.locator(sel).first();
  const tap=async sel=>{
    const btn=q(sel);
    await btn.scrollIntoViewIfNeeded();
    const size=await btn.evaluate(b=>{
      const box=b.getBoundingClientRect();
      const label=b.querySelector('span')?.getBoundingClientRect()||box;
      const overflow=b.classList.contains('hs')?0:b.scrollWidth-b.clientWidth;
      return [Math.min(box.left,label.left),Math.max(box.right,label.right),innerWidth,overflow,box.height];
    });
    assert.ok(size[0]>=-1&&size[1]<=size[2]+1&&size[3]<3&&size[4]>10,sel+' 横向遮挡或点击区过小 '+size);
    await btn.tap();
    assert.deepEqual(errors,[]);
  };
  const gate='#mapview button:has-text("出宫")',tea='#cityview button:has-text("茶楼")';
  const goBack='#cityview button:has-text("回宫")',leave='#placeActs button:last-child',done='#actModal.on button';
  const balance=()=>page.evaluate(()=>[state.energy,state.protagonist.silver,state.outsidePalace||'',hasPalacePass(),window.calls]);
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','mapview','cityview','出宫','出宫/相识','place/yangxin','place/eastMarket','place/teahouse',
        '东市','铺子','actModal','cityPurchaseConfirm'])localStorage.setItem('hqy.guide.'+k,'1');
      state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';UI.show('#screen-main');
      state.energy=100;state.protagonist.silver=80;state.pregnancy=null;
      state.relationships[emperorRelKeyIn(state)]={type:'宠爱',value:53};
      state.turn=1;state.plots=[];state.pending=[];state.emperor.absence=null;
      state.npcLife={turn:state.turn,news:[],finished:state.turn};
      window.calls=0;
      callModel=async(msg,opts)=>{
        window.calls++;
        if(msg.includes('palacePass')){
          const quote='他解下腰牌，亲自递给了你。';
          const r={hasEvent:false,narrative:quote,statePatch:{},palacePass:{
            quote,from:emperorSceneId(),where:'养心殿',to:'player',stage:'done',effective:true,item:'出宫腰牌'}};
          if(opts.review(r))throw Error('御前回包未核实');
          return JSON.stringify(r);
        }
        if(!msg.includes('玩家已经在宫外'))throw Error('未安排请求 '+opts.kind);
        return JSON.stringify({narrative:'醒木一响，隔座递来一小碟瓜子。',hasEvent:false,
          statePatch:{'protagonist.silver':0,'inventory.add':[{name:'枇杷',count:11}]}});
      };
      UI.updateStatusbar();UI.goHome();UI.syncGlobalBar();
    });
    await tap('#hsOut');await tap(gate);
    await tap('#sheetBody button:has-text("打点出宫")');
    assert.deepEqual(await balance(),[100,65,'paid',false,0]);
    await tap('#cityview button:has-text("东市")');await tap('#placeActs button:has-text("逛铺子")');
    await tap('#sheetBody .city-stall-entry');await tap('#sheetBody .market-row');
    await tap('#cityPurchaseConfirm button[value="cancel"]');
    assert.deepEqual(await balance(),[100,65,'paid',false,0]);
    await tap('#sheetBody .market-row');
    const price=await page.evaluate(()=>cityMarketStalls('eastMarket')[0].goods[0][1]);
    await tap('#cityPurchaseConfirm button[value="buy"]');
    await page.waitForFunction(s=>state.protagonist.silver===s,65-price);
    await tap('#sheet .sheet-close');await tap(leave);
    await tap(tea);await tap('#placeActs button:has-text("听书")');await tap(done);
    await tap(tea);assert.equal(await q('#placeActs button:has-text("听书")').isDisabled(),true);
    await tap(leave);await tap(goBack);
    assert.deepEqual(await balance(),[85,60-price,'',false,1]);
    await tap('#mapview button:has-text("养心殿")');
    await tap('#placeActs button:has-text("求出宫腰牌")');
    await tap(done);
    assert.deepEqual(await balance(),[65,60-price,'',true,2]);
    await tap('#hsOut');await tap(gate);
    if(await q('#sheet.on button:has-text("持腰牌出宫")').count())await tap('#sheet.on button:has-text("持腰牌出宫")');
    await tap(goBack);
    assert.deepEqual(await balance(),[65,60-price,'',true,2]);
    assert.equal(await page.evaluate(()=>state.location===state.world.residence&&
      state.inventory.filter(x=>x.name==='出宫腰牌').length===1),true);
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 过门、取消、购买、听书、回宫、授牌和再出宫通过');
  }catch(error){
    await reportMobileFailure(error,{page,width,height,errors},()=>({phase:typeof phase==='undefined'?null:phase,place:typeof Game==='undefined'?null:Game._place,
      focus:document.activeElement?.outerHTML?.slice(0,95),dialogs:[...document.querySelectorAll('.on[id],dialog[open]')].map(x=>x.id),
      guide:document.querySelector('.guide-head')?.textContent,info:document.querySelector('#errModal.on')?.textContent?.slice(0,140)}),'city.png');
  }finally{await page.close()}
}
try{
  for(const size of [[320,568],[360,780],[390,844],[740,360]])await testSize(...size);
}finally{await browser.close()}
