// 真实游戏界面的手机回归，使用合成存档与受控模型。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=resolve('.'),origin='https://hqy-social.test';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 for(const width of [360,390]){
  const page=await browser.newPage({viewport:{width,height:780},isMobile:true,hasTouch:true,serviceWorkers:'block',locale:'zh-CN',reducedMotion:'reduce'});
  page.setDefaultTimeout(8500);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
   return url.origin===origin&&file.startsWith(root+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  await page.goto(origin,{waitUntil:'domcontentloaded'});
  const who=await page.evaluate(()=>{
   for(const k of ['screen-main','宫务','宫务/行事'])localStorage.setItem('hqy.guide.'+k,'1');
   state=normalizeState(buildHeqinOpening());state.energy=100;
   const id=palaceConsortIds(state).find(id=>!npcStoryExit(state,id)&&!/皇后/.test(id));
   state.npcs[id].known=true;state.relationships[id]={type:'好感',value:90};
   state.inventory=[...state.inventory,...['松子酥','桂花糕','栗子羹','杏仁饼','绿豆糕'].map(name=>({name,kind:'食物',count:1,src:'测试'}))];
   phase='FOCUS_SELECT';Game.enterMain(true);
   state.plotMeta.visitThisTurn=state.turn;Math.random=()=>.01;
   saveSettings({...loadSettings(),apiKey:'local',baseUrl:'https://model.invalid/v1',model:'local',stream:false,bgm:false});
   routedModelReady=()=>true;
   callModel=async(msg)=>{
     if(!/赴约|剧情对话|相见|收尾/.test(msg))return JSON.stringify({hasEvent:false,narrative:'',statePatch:{}});
     return JSON.stringify({hasEvent:true,narrative:'她如约踏进殿门。',scene:{state:'ongoing',who:id,where:Game.homeLocation(),parts:[{type:'say',who:id,text:'这一回总算有闲坐下来尝尝点心了。'}]},statePatch:{},changes:[]});
   };
   return id;
  });
  const tap=async loc=>{await loc.click();await page.waitForTimeout(250)};
  const dismiss=async()=>{const b=page.locator('.guide-close');if(await b.isVisible())await tap(b)};
  await page.evaluate(()=>{const original=pendingResponse;pendingResponse=()=>({});UI.syncFestivalBadge();pendingResponse=original});
  assert.equal(await page.locator('#screen-main [data-tab="宫务"] .festival-tab-dot').isVisible(),true);
  await page.evaluate(()=>UI.syncFestivalBadge());
  await tap(page.locator('#screen-main [data-tab="宫务"]'));await dismiss();
  await tap(page.getByRole('button',{name:'邀请',exact:true}));await dismiss();
  assert.equal(await page.locator('.social-kinds').isVisible(),true);
  if(process.env.SOCIAL_SCREEN)await page.screenshot({path:process.env.SOCIAL_SCREEN+'-invite-'+width+'.png'});
  await tap(page.getByRole('button',{name:'小聚',exact:true}));
  await tap(page.locator('.npcrow[data-id]').filter({hasText:await page.evaluate(id=>dispName(id),who)}).first());
  await page.locator('#actModal.on').waitFor();
  assert.match(await page.locator('#actModal').innerText(),/愿与你小聚/);
  await tap(page.locator('#actModal button').first());
  await tap(page.locator('#screen-main [data-tab="宫务"]'));await dismiss();
  await tap(page.getByRole('button',{name:'行事',exact:true}));await dismiss();
  await tap(page.locator('[data-social-id]'));await dismiss();
  assert.match(await page.locator('#sheetBody').innerText(),/与.*之约/);
  assert.match(await page.locator('#sheetBody').innerText(),/备食 · 0\/4/);
  for(const food of ['松子酥','桂花糕','栗子羹','杏仁饼','绿豆糕']){
   await tap(page.locator('#sheetBody .itemrow').filter({hasText:food}).last());
  }
  assert.match(await page.locator('#sheetBody').innerText(),/备食 · 4\/4/);
  if(process.env.SOCIAL_SCREEN)await page.screenshot({path:process.env.SOCIAL_SCREEN+'-food-'+width+'.png'});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await tap(page.locator('#sheetBody').getByRole('button',{name:'梳妆',exact:true}));
  await page.locator('#fitting[open]').waitFor();await dismiss();
  await tap(page.locator('#fitting header button').first());
  await page.locator('#fitting[open]').waitFor({state:'hidden'});
  await tap(page.locator('#screen-main [data-tab="宫务"]'));await dismiss();
  await tap(page.getByRole('button',{name:'行事',exact:true}));await dismiss();
  await tap(page.locator('[data-social-id]'));await dismiss();
  assert.match(await page.locator('#sheetBody').innerText(),/备食 · 4\/4/);
  await page.evaluate(()=>{state=normalizeState(JSON.parse(JSON.stringify(state)));});
  await tap(page.getByRole('button',{name:'赴约',exact:true}));
  await page.locator('#incidentModal.on').waitFor();
  assert.match(await page.locator('#incidentModal').innerText(),/如约|点心/);
  const result=await page.evaluate(()=>state.socialVisits[0]);
  assert.equal(result.status,'attended');assert.equal(result.served.length,4);
  assert.equal(await page.evaluate(()=>state.inventory.filter(x=>x.src==='测试').length),1);
  await tap(page.locator('#incidentModal button').first());
  await page.locator('#chatview.on').waitFor();await dismiss();
  assert.match(await page.locator('#chatBody').innerText(),/点心/);
  // 独立下一旬合成状态，沿用真正的门房弹窗及宫务入口。
  await page.evaluate(id=>{
    $('#chatview').classList.remove('on');sceneCtx=null;currentEvent=null;phase='FOCUS_SELECT';state.turn++;
    Game._visitGate=null;Game._pendingXunPop=false;UI.goHome();
    const ok=SocialVisits.offer({id,kind:'consort',reasonKind:'familiar'},()=>{});
    if(!ok)throw Error('未出现邀帖');
  },who);
  await page.locator('#visitGateModal.on').waitFor();
  assert.match(await page.locator('#visitGateModal').innerText(),/有帖相邀/);
  await tap(page.getByRole('button',{name:'应约',exact:true}));
  await tap(page.locator('#screen-main [data-tab="宫务"]'));await dismiss();
  await tap(page.getByRole('button',{name:'行事',exact:true}));await dismiss();
  await tap(page.locator('[data-social-id]'));await dismiss();
  assert.match(await page.locator('#sheetBody').innerText(),/赴约/);
  assert.doesNotMatch(await page.locator('#sheetBody').innerText(),/备食/);
  const before=await page.evaluate(id=>relNumOf(id),who);
  await page.evaluate(()=>{SocialVisits.expire(state);SocialVisits.expire(state)});
  assert.ok(await page.evaluate(id=>relNumOf(id),who)<before);
  assert.deepEqual(errors,[]);
  console.log(width+'px：双向邀约、梳妆返回、备食、读档与自由对话入口通过。');
  await page.close();
 }
}finally{await browser.close()}
