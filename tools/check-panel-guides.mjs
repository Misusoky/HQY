// node tools/check-panel-guides.mjs 需要 Playwright 和 Chromium。内测域名和模型回复均由本地拦截。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=fileURLToPath(new URL('../',import.meta.url));
const host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
const errors=[];
const scene=(who,line,where)=>({hasEvent:true,visitReception:'met',narrative:'',scene:{
  state:'ongoing',who,where,parts:[{type:'say',who,text:line}]},statePatch:{},changes:[]});
const end=()=>({hasEvent:false,narrative:'你告辞回了住处。',changes:[],statePatch:{},scene:{state:'resolve',parts:[]}});
const replies=[];
async function routeRequest(route){
  const url=new URL(route.request().url());
  if(url.origin==='https://model.invalid'){
    const reply=replies.shift();
    if(!reply)errors.push('意外的模型调用');
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[{
      finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(reply||end())}}]}});
  }
  const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
  if(url.origin!==host||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
  return route.fulfill({path:file});
}

async function run(save){
  const page=await browser.newPage({viewport:save?{width:360,height:720}:{width:390,height:844},
    deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'zh-CN',serviceWorkers:'block',reducedMotion:save?'reduce':'no-preference'});
  // 固定只用于回归的随机序列，避免偶发来访、开局人选变化挤掉预定操作。
  await page.addInitScript(()=>{
    let seed=1549;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',routeRequest);
  page.setDefaultTimeout(18000);
  page.setDefaultNavigationTimeout(30000);
  const $=s=>page.locator(s).first();
  const tap=async s=>{await $(s).tap();await page.waitForTimeout(360)};
  const close=()=>tap('.guide-close'),again=()=>tap('.guide-open'),dismiss=async()=>{if(await $('.guide-close').count())await close()};
  const silent=async()=>{await page.waitForTimeout(180);assert.equal(await $('.guide-layer').count(),0)};
  const keys=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('hqy.guide.')).sort());
  const energy=()=>page.evaluate(()=>state.energy);
  // 直接从金框中央命中目标，检查高度、可读性和文案。点下一步绝不能代为执行行动。
  async function check(name,expected){
    await page.waitForSelector('.guide-layer[style*="visible"] .panel-guide');
    await page.waitForTimeout(185);
    const info=await page.evaluate(()=>{
      const ring=document.querySelector('.guide-ring').getBoundingClientRect();
      const tip=document.querySelector('.panel-guide').getBoundingClientRect();
      const copy=document.querySelector('.guide-copy');
      const vv=window.visualViewport;
      const left=vv?.offsetLeft??0,top=vv?.offsetTop??0;
      const right=left+(vv?.width??innerWidth),bottom=top+(vv?.height??innerHeight);
      const hit=document.elementFromPoint((ring.left+ring.right)/2,(ring.top+ring.bottom)/2);
      const item=hit?.closest('button,summary,input,textarea,select,.itemrow')||hit;
      return {title:document.querySelector('.guide-head strong').innerText,text:copy.innerText,
        target:item?.id+' '+item?.innerText,clipped:copy.scrollHeight-copy.clientHeight,
        clear:(tip.bottom<=ring.top||tip.top>=ring.bottom)&&tip.left>=left&&tip.right<=right&&tip.top>=top&&tip.bottom<=bottom};
    });
    assert.ok(info.clear&&info.clipped<=1,name+JSON.stringify(info));
    if(expected)assert.match(info.target,expected,name);
    console.log(save?'旧档':'新档',name,info.title);
  }
  async function tour(name,n=1){
    const before=await energy();
    for(let i=1;i<=n;i++){
      await check(name+'-'+i);
      if(i<n)await tap('.guide-advance');
    }
    assert.equal(await energy(),before);
  }
  async function notices(){
    for(let i=0;i<5;i++){
      const button=$('#palaceNewsModal.on #palaceNewsClose,#questModal.on #questBtn,#promoteModal.on .rm-ops button');
      if(!await button.isVisible())break;
      await button.tap();await page.waitForTimeout(420);
    }
  }
  const resume=async()=>{
    await tap('button:text-is("继续本机进度")');
    await page.waitForTimeout(1800);await notices();
  };
  const power=async()=>{
    await tap('#screen-main [data-tab="宫务"]');
    await dismiss();
    if(await $('.sheet-snav button.on').innerText()!=='宫权')await tap('.sheet-snav button:text-is("宫权")');
  };
  const finishChat=async()=>{
    await tap('#chatEnd');
    assert.equal(await $('#chatEnd').innerText(),'确定结束');
    await tap('#chatEnd');
    await tap('#chatview button:text-is("继续")');
    await page.waitForTimeout(380);
    await notices();
  };
  try{
    await page.goto(host);
    if(await page.locator('#updateNotice.on button').count())await tap('#updateNotice.on button');
    if(save){
      await page.evaluate(v=>{localStorage.setItem('sgd_current',v);localStorage.setItem('sgd_slot_auto',v)},save);
      await page.reload();
      await resume();
    }else{
      for(const s of ['button:text-is("开新档")','button:text-is("下一步")','button:text-is("以此档案入宫")',
        'button:text-is("继续"):visible','button:text-is("继续"):visible','button:text-is("入梦")',
        'button:has-text("翻手为云")','#dreamConfirm']){
        await tap(s);
        await silent();
      }
      await page.waitForTimeout(1700);
    }
    await silent();
    assert.deepEqual(await keys(),[]);
    const baseline=await page.evaluate(()=>localStorage.getItem('sgd_current'));
    assert.ok(baseline);
    await again();
    await check('01-home-1',/hsAllowance/);
    for(const [i,id] of ['宫务','hsOut','hsScroll','hsRest'].entries()){
      await tap('.guide-advance');await check('01-home-'+(i+2),new RegExp(id));
    }
    await tap('.guide-prev');await close();await silent();
    // 状态会记住左栏的选择。只查阅孕事时不自动弹，重看也不能串到父页。
    await tap('#screen-main [data-tab="状态"]');
    await check('状态',/属性/);await close();
    await tap('.sheet-snav [data-pane="孕事"]');await silent();
    await again();await check('孕事重看',/尚无身孕/);
    assert.doesNotMatch(await $('.guide-copy').innerText(),/气血|才艺/);
    await tap('.guide-advance');await tap('#sheet .sheet-close');
    assert.ok(!(await keys()).includes('hqy.guide.状态/孕事'));
    await tap('#hsAllowance');await tap('#actModal button');
    assert.equal(await energy(),100);
    if(save)await page.evaluate(()=>localStorage.setItem('hqy.guide.mapview','1'));
    await tap('#hsOut');
    const mapLabels=['六宫','御花园','藏书阁','养心殿','墨妙斋','太医院','内务府','马球场','曲水亭','出宫'];
    const mapEnergy=await energy();
    for(const [i,label] of mapLabels.entries()){
      await check('02-map-'+(i+1),new RegExp(label));
      if(i<mapLabels.length-1)await tap('.guide-advance');
    }
    assert.equal(await energy(),mapEnergy);
    assert.ok((await keys()).includes('hqy.guide.mapview.v2'));
    for(let i=1;i<mapLabels.length;i++)await tap('.guide-prev');
    await tap('#mapview button:has-text("六宫")');
    await check('03-palace',/宫|殿|阁|轩/);
    await page.evaluate(()=>saveSettings({...loadSettings(),apiKey:'local',baseUrl:'https://model.invalid/v1',model:'local',stream:false,bgm:false}));
    // 此处检验的是跨宫登门。开局名册重排后第一座可访宫殿也可能是本宫。
    await close();
    const home=await page.evaluate(()=>residenceParts(state,residenceOf(state,'player')).palace);
    await tap('#placeActs .palace-act[data-visitable="yes"]:not([data-palace="'+home+'"])');
    await check('04-visit',/品/);
    const who=await page.evaluate(()=>{
      const r=document.querySelector('.guide-ring').getBoundingClientRect();
      const row=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('button');
      return row.getAttribute('onclick').split("'")[1];
    });
    assert.equal(await page.evaluate(id=>samePalacePeer(state,id),who),false);
    const name=await page.evaluate(id=>dispName(id),who);
    const where=await page.evaluate(id=>residenceOf(state,id),who);
    assert.ok(where);
    replies.push(scene(name,'你来了，坐下说说话吧。',where),scene(name,'我喜欢甜口的桂花糕。',where));
    await tap('#sheetBody [onclick*="'+who+'"]');
    await tap('#incidentModal button:has-text("前往应对")');
    await tour('05-chat',3);
    await close();
    assert.equal(await $('#chatEnd').innerText(),'结束对话');
    assert.equal(await page.evaluate(()=>!!sceneCtx.night||!!document.querySelector('.night-choice,.chamber-night')),false);
    assert.doesNotMatch(await $('#chatInter').textContent(),/牵手|拥抱|亲吻|共寝/);
    await tap('#chatTabbar [data-tab="状态"]');await silent();
    assert.equal(await $('.sheet-snav button.on').innerText(),'孕事');
    await again();await check('对话里重看孕事',/尚无身孕/);await close();
    await tap('#sheet .sheet-close');await silent();
    await $('#chatInput').fill('平日爱吃什么点心？');
    await tap('#chatDraft .go');
    await page.waitForFunction(()=>document.querySelector('#chatBody').innerText.includes('桂花糕'));
    // 普通拜访仍走独立的收场复核。喜好须由当事人本轮披露，不能只靠气泡中的词入档。
    const line=await page.evaluate(()=>1+Game.sceneItemReviewRows(sceneCtx).findLastIndex(r=>r.type==='say'));
    replies.push(end(),{dialogueFacts:[{kind:'taste',topic:'food',value:'甜口',npc:who,target:who,
      stage:'done',effective:true,disclosed:true,line:'L'+line}],taskUpdates:[],dialogueGifts:[],residenceMove:null});
    await finishChat();
    assert.equal(await energy(),80);
    assert.ok(await page.evaluate(id=>npcVisitedThisXun(id)&&state.npcTastes[id]?.discovered.includes('food'),who));
    await tap('#screen-main [data-tab="宫务"]');
    await tour('06-work',4);
    await close();
    // 只显示一个待办列表，查看与指引不代为办理。
    const pendingEnergy=await energy();
    await page.evaluate(()=>{state.pending.push({id:'guide-copy-fixture',t:'核对茶具数量',next:'问管事茶具有几套',touch:state.turn});UI.renderSheet('宫务')});
    const ledger=()=>page.locator('.focus-group').filter({has:page.locator('.focus-group-title:text-is("待办")')});
    assert.equal(await ledger().count(),1);
    assert.match(await ledger().innerText(),/核对茶具数量[^]*待办理/);
    await tap('#sheetBody button.itemrow:has-text("核对茶具数量")');
    await check('06-pending-1',/去办/);
    assert.doesNotMatch(await $('.guide-copy').innerText(),/移入正在办/);
    assert.equal(await $('#sheetBody button:text-is("去办")').count(),1);
    assert.equal(await page.evaluate(()=>!!state.pending.find(p=>p.id==='guide-copy-fixture').work),false);
    await close();
    await tap('#sheetBody .backbtn');
    assert.equal(await ledger().count(),1);
    assert.match(await ledger().innerText(),/核对茶具数量[^]*待办理/);
    assert.equal(await energy(),pendingEnergy);
    await page.evaluate(()=>{state.pending=state.pending.filter(p=>p.id!=='guide-copy-fixture');UI.renderSheet('宫务')});
    await tap('.sheet-snav button:text-is("宫权")');
    await tour('07-power',2);assert.equal(await $('.guide-advance').innerText(),'知道了');await close();
    await tap('#sheet .sheet-close');
    // 模拟手机浏览器工具栏占去屏幕底部：底部按钮仍露出，但说明卡不能画进工具栏。
    await page.evaluate(()=>{
      Object.defineProperty(window,'visualViewport',{configurable:true,value:Object.assign(new EventTarget(),{
        offsetLeft:0,offsetTop:0,width:innerWidth,height:innerHeight-24
      })});
    });
    // 原生底部弹层过渡时可能成为固定定位的包含块，校验同一坐标系。
    await page.addStyleTag({content:'#fanScrollDialog[open]{transform:translateZ(0)!important}'});
    await tap('#hsScroll');await tour('08-endings',1);
    await close();
    assert.match(await $('#fanScrollBody').innerText(),/人生结局/);
    assert.equal(await $('dialog[open]').count(),1);
    await tap('#fanScrollDialog .sheet-close');
    await page.evaluate(()=>{delete window.visualViewport;window.dispatchEvent(new Event('resize'))});
    await page.evaluate(()=>{state.palaceOffice={name:'份例核查',staffing:'自行裁定'}});
    await power();
    // 宫权入门、取得查账权后的指引分开记。已有记录时手动重看。
    if(!await $('.guide-close').count())await again();
    await tour('12-authority',2);assert.equal(await $('.guide-advance').innerText(),'知道了');await close();
    await tap('button:has-text("去内务府选一笔账")');
    await check('13-audit',/绢料发放/);
    assert.ok(!(await keys()).includes('hqy.guide.place/palaceOffice'));
    await tap('#sheetBody button:has-text("绢料发放")');
    await tour('14-silk',2);
    if(!save)await tap('.guide-prev');
    const before=await energy(),[merit,rank]=await page.evaluate(()=>[state.rankProg.merit,rankScoreOf(state.protagonist.rank)]);
    await tap(save?'button:has-text("先问经手人")':'button:has-text("照册纠正")');
    assert.equal(await energy(),before-(save?5:10));
    await tap('#actModal button');
    if(save){
      assert.equal(await page.evaluate(()=>state.officeAudit.status),'waiting');
      assert.equal(await page.evaluate(()=>state.rankProg.merit),merit);
      await page.evaluate(()=>{state.time.xun='下旬';state.turn++;UI.updateStatusbar()});
      await tap('#sheet .sheet-close');await notices();await dismiss();
      await tap('#placeActs button:has-text("核查宫务")');await silent();
      await tap('button:has-text("听经手人回话")');await tap('#actModal button');
    }
    // 当旬恰逢晋位可能立即抵扣一件功绩，检查实际入账记录和晋位后的余额。
    const audit=await page.evaluate(()=>[state.officeAudit.status,state.rankProg.meritLog.at(-1).d,
      state.rankProg.merit,rankScoreOf(state.protagonist.rank)]);
    assert.deepEqual(audit.slice(0,3),['done',1,merit+1-Number(audit[3]>rank)]);
    await notices();
    const seen=await keys();
    await page.reload();await resume();await silent();
    assert.deepEqual(await keys(),seen);
    await tap('#hsOut');await silent();
    await tap('#mapview button:has-text("六宫")');await silent();
    await tap('#placeActs .palace-act[data-visitable="yes"]');await silent();
    await again();await check('15-replay',/品/);await close();
    await tap('#sheet .sheet-close');await tap('#placeActs button:last-child');await tap('#mapview .map-back');
    await page.evaluate(v=>localStorage.setItem('sgd_slot_1',v),baseline);
    await tap('#globalbar .gb-settings');await dismiss();
    await tap('.sheet-snav button:text-is("存档")');await dismiss();
    await tap('button[onclick*="loadSlot"][onclick*="slot_1"]');
    await page.waitForTimeout(800);
    // 切换到第一次有机会的存档时，只允许新增实际出现的说明。
    await tap('#screen-main [data-tab="宫务"]');
    const firstChance=await $('#sheet [data-chance]:enabled').isVisible()&&!seen.includes('hqy.guide.宫务/机会');
    if(await $('#sheet [data-choice="xun-terms"]:enabled').isVisible()&&!seen.includes('hqy.guide.宫务/说项')){
      await check('妃嫔来帖首次出现',/谈笔交易/);
      assert.equal(await page.evaluate(()=>state.bargain.stage),'offer');
      seen.push('hqy.guide.宫务/说项');seen.sort();
      if(firstChance)await tap('.guide-advance');else await close();
    }
    if(firstChance){
      await check('三旬机会首次出现',/机会/);
      assert.equal(await page.evaluate(()=>state.shortChance.status),'open');
      seen.push('hqy.guide.宫务/机会');seen.sort();await close();
    }
    if(await $('.sheet-snav button.on').innerText()!=='宫权')await tap('.sheet-snav button:text-is("宫权")');
    await silent();
    await tap('#sheet .sheet-close');await tap('#hsScroll');await silent();await silent();
    assert.deepEqual((await keys()).filter(k=>!k.startsWith('hqy.guide.设置')),seen);
    assert.equal(await energy(),100);
    await tap('#fanScrollDialog .sheet-close');
    await page.evaluate(()=>{
      state.heirs=[{name:'承安',gender:'皇子',age:1,raisedBy:state.protagonist.name,依赖:20}];
    });
    await tap('#screen-main [data-tab="状态"]');
    if(await $('.sheet-snav button.on').innerText()!=='孕事')await tap('.sheet-snav [data-pane="孕事"]');
    await check('有子女后首次引导',/承安/);
    await tap('.sheet-pane.on button.itemrow');await check('子女',/抱哄/);
    await tap('button.npcrow:has-text("抱哄")');
    assert.equal(await energy(),92);
    assert.ok(await page.evaluate(()=>state.heirs[0].依赖>20));
    assert.equal(replies.length,0);assert.deepEqual(errors,[]);
    return baseline;
  }catch(e){
    console.error(await page.evaluate(()=>[phase,document.querySelector('dialog[open],.restmodal.on')?.id,document.querySelector('.panel-guide')?.innerText,document.querySelector('#sheet.on #sheetTitle')?.innerText]).catch(()=>[]),errors);
    throw e;
  }finally{await page.close()}
}
try{
  const save=await run();
  await run(save);
  console.log('手机新档、已有存档和换档验证通过');
}finally{await browser.close()}
