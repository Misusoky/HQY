// 全部资源来自工作树，所有剧情、妙言和复核回包由测试提供。禁止访问外网和真实存档。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';

const {chromium}=createRequire(import.meta.url)('playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const root=resolve('.'),base='https://rules-chat.test';
async function check(width,height){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block',locale:'zh-CN',
    hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e.stack)));
  page.setDefaultTimeout(5000);
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const path=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin===base&&path.startsWith(root+sep)&&existsSync(path))return route.fulfill({path});
    if(route.request().resourceType()==='fetch')errors.push(url.origin);
    return route.abort();
  });
  const text=page.locator('#chatInput');
  const tap=async sel=>{
    await page.locator(sel).tap();
    assert.deepEqual(errors,[]);
  };
  const openDraft=async()=>{
    await tap('#chatMiaoTrigger');
    await page.locator('#chatMiaoMenu').waitFor({state:'visible'});
    const box=await page.locator('#chatMiaoMenu').boundingBox();
    const bar=await page.locator('#globalbar').boundingBox();
    assert.ok(box.x>=0&&box.y>=(bar?bar.y+bar.height-1:0)&&box.width+box.x<=width+1&&box.y+box.height<=height+1,JSON.stringify(box));
    assert.ok(await page.evaluate(()=>!['#chatOpts','#chatMiaoMenu','.chat-compose'].some(sel=>{
      const el=document.querySelector(sel);
      return el.scrollWidth>el.clientWidth+1;
    })));
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','chatview','chatview/chatMiaoMenu','chatview/chatInter'])localStorage.setItem('hqy.guide.'+k,'1');
      state=normalizeState(buildHeqinOpening());
      phase='FOCUS_SELECT';
      UI.show('#screen-main');
      const who=Object.keys(state.npcs).find(id=>npcLifeEligible(id,state.npcs[id]));
      state.npcs[who].known=true;
      const begin='窗前的竹子发了新笋，你也来瞧瞧。';
      window.testChat={who,drafts:[],actions:[],wait:false};
      callModel=async(msg,o)=>{
        const t=window.testChat;
        if(o.expect==='miaoyan'){
          t.drafts.push(JSON.parse(msg));
          if(t.wait){
            t.signal=o.signal;
            return new Promise(resolve=>{t.respond=()=>resolve(JSON.stringify({reply:'这是迟来的旧回复。'}))});
          }
          return JSON.stringify({reply:'我也想看看新笋。'+t.drafts.length});
        }
        t.actions.push(msg);
        return JSON.stringify(t.end?{scene:{state:'resolve'},narrative:'你们互相道别。',changes:[],statePatch:{}}:
          {hasEvent:true,scene:{who,state:'ongoing',listeners:[who],parts:[
            {who,type:'say',to:'player',text:'你看，石阶旁那一棵已经长到半尺了。'}]},narrative:'',changes:[],statePatch:{}});
      };
      reviewDialogueRecord=async(s,ctx,rows,entries,items,fields)=>({result:Object.fromEntries(fields.map(k=>[k,[]]))});
      Game.openScene({hasEvent:true,narrative:'',_ordinaryVisit:true,
        scene:{who,state:'ongoing',when:fmtTime(),where:'御花园',parts:[{who,type:'say',text:begin,to:'player'}]}});
      UI.syncGlobalBar();
    });
    await page.locator('#chatMiaoTrigger').waitFor();
    assert.deepEqual(errors,[]);
    await openDraft();
    assert.equal(await page.locator('#chatMiaoMenu [aria-pressed="true"]').count(),0);
    await tap('#chatMiaoMenu .miao-highlight');
    assert.equal(await text.inputValue(),'我也想看看新笋。1');
    await tap('#chatMiaoRetry');
    assert.equal(await text.inputValue(),'我也想看看新笋。2');
    await text.fill('刚才那一棵。');
    await openDraft();
    await tap('#chatMiaoMenu .miao-actions button:first-child');
    assert.equal(await text.inputValue(),'我也想看看新笋。3');
    assert.equal(await page.evaluate(()=>testChat.drafts[2].原草稿),'刚才那一棵。');
    await page.evaluate(()=>{testChat.wait=true});
    await tap('#chatMiaoRetry');
    const message='我亲自来写，看看石阶边的竹笋。';
    await text.fill(message);
    assert.equal(await page.evaluate(()=>testChat.signal.aborted),true);
    await page.evaluate(()=>testChat.respond());
    await page.waitForFunction(()=>!sceneCtx.miaoyan.busy);
    await page.evaluate(()=>Game.renderSceneOpts([]));
    assert.equal(await text.inputValue(),message);
    assert.deepEqual(await page.evaluate(()=>[testChat.actions.length,sceneCtx.lines.filter(x=>x.who==='me').length]),[0,0]);
    await tap('#chatDraft .go');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&sceneCtx.lines.some(x=>x.text.includes('半尺')));
    assert.deepEqual(await page.evaluate(()=>[testChat.actions.length,sceneCtx.lines.filter(x=>x.who==='me').map(x=>x.text)]),[1,[message]]);
    assert.equal(await text.inputValue(),'');
    await tap('#chatEnd');
    assert.equal(await page.locator('#chatEnd').innerText(),'确定结束');
    await tap('#chatInterTrigger');
    assert.equal(await page.locator('#chatEnd').innerText(),'结束对话');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#chatInter').getAttribute('hidden')!==null,true);
    await page.evaluate(()=>{testChat.end=true});
    await tap('#chatEnd');await tap('#chatEnd');
    await page.waitForFunction(()=>testChat.actions.length===2);
    await page.locator('#chatOpts button').filter({hasText:'继续'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' 拟稿、润色、重试、慢回包、编辑、发送、取消和收场通过');
  }catch(error){
    console.error({width,height,errors,debug:await page.evaluate(()=>({phase,errors:document.querySelector('#errModal.on')?.innerText,
      actions:window.testChat?.actions.length,drafts:window.testChat?.drafts.length,
      panel:document.querySelector('#chatOpts')?.innerText.slice(-160)}))});
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-chat-failure.png')});
    throw error;
  }finally{await page.close()}
}
try{
  for(const [w,h] of [[320,568],[360,780],[375,667],[390,844],[740,360]])await check(w,h);
}finally{await browser.close()}
