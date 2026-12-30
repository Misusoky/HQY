import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=resolve('.'),host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try{
  for(const width of [320,390,430]){
    const page=await browser.newPage({viewport:{width,height:820},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),file=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
      if(u.origin===host&&file.startsWith(root+sep)&&existsSync(file))return route.fulfill({path:file});
      return route.abort();
    });
    await page.goto(host);
    await page.evaluate(()=>{
      state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
      state.decor={current:'suju',unlocked:['suju','qingling']};state.tutorialDone=true;delete state.tutorialOpening;state.butterflyGreetingHandled=true;phase='FOCUS_SELECT';
      UI.show('#screen-main');UI.goHome();
    });
    const mid=()=>page.waitForFunction(()=>{const v=$('#homePan');return v.hasAttribute('data-room-ready')&&v.scrollWidth>v.clientWidth&&Math.abs(v.scrollLeft-(v.scrollWidth-v.clientWidth)/2)<=1});
    try{await mid()}catch(e){console.error(await page.evaluate(()=>{const v=$('#homePan');return {ready:v.hasAttribute('data-room-ready'),w:v.clientWidth,h:v.clientHeight,sw:v.scrollWidth,left:v.scrollLeft,image:$('#homeRoomPanorama').style.backgroundImage,room:state.decor?.current}}));throw e}
    await page.evaluate(()=>$('#homePan').scrollLeft=0);
    await page.evaluate(()=>UI.updateStatusbar());
    assert.equal(await page.evaluate(()=>$('#homePan').scrollLeft),0,'常规数值刷新不能强制回中');
    await page.evaluate(()=>{Game.hsGoOut();Game.mapBack()});
    await mid();
    await page.evaluate(()=>{state.decor.current='qingling';RoomPan.sync('qingling')});
    await page.waitForFunction(()=>getComputedStyle($('#homeRoomPanorama')).backgroundImage.includes('qingling'));
    await mid();
    await page.evaluate(()=>{$('#homePan').scrollLeft=0;UI.goHome()});await mid();
    await page.evaluate(()=>{state.butterflyGreetingHandled=true;persistCurrent();$('#homePan').scrollLeft=0});
    await page.reload();await page.evaluate(()=>Game.continueGame());await mid();
    const shared=await page.evaluate(()=>{
      state.protagonist.adult=true;state.protagonist.age=19;
      let id,session;
      for(let i=0;i<26&&!session;i++){
        id=Romance.ids.find(k=>Romance.cast[k].role==='prince'&&Romance.assignment(state,k,'garden'));
        if(id)session=Romance.open(state,id,'garden');
        if(!session){state.turn++;state.time=advanceTime(state.time,false);state.energy=100;Romance.tick(state)}
      }
      if(!session)throw Error('未遇王爷');
      const shape=()=>Array.from($('#chatOpts').querySelectorAll('#chatInput,#chatEnd,#chatMiaoRetry,#chatInterTrigger,.chat-tools,.chat-compose,.go')).map(e=>[e.tagName,e.id,e.className]);
      sceneCtx={who:id,cast:[id],lines:[],meta:{where:'御花园'},romance:{owner:state,turn:state.turn,epoch:runEpoch,session}};
      Game.renderSceneOpts([]);const royal=shape();
      const div=document.createElement('div');div.innerHTML=UI.sheetNpcDetail(id);
      const royalSections=[...div.querySelectorAll('.npc-section')].map(e=>e.dataset.section);
      const emp=emperorKey();sceneCtx={who:emp,cast:[emp],lines:[],meta:{where:'养心殿'}};Game.renderSceneOpts([]);
      const regular=shape();div.innerHTML=UI.sheetNpcDetail(emp);
      const emperorSections=[...div.querySelectorAll('.npc-section')].map(e=>e.dataset.section);
      return {royal,regular,royalSections,emperorSections};
    });
    assert.deepEqual(shared.royal,shared.regular);
    assert.deepEqual(shared.royalSections,['overview','tastes','activity','mind']);
    assert.deepEqual(shared.royalSections,shared.emperorSections);
    console.log(width,'住处居中、换装居中、常规刷新不移动、地图返回、刷新继续、共用对白与帝详情结构通过');
    await page.close();
  }
}finally{await browser.close()}
