// 本地模拟慢回包和失败重试；不接触真实账号、存档或模型。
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
  for(const width of [375,430]){
    const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),file=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
      if(u.origin===host&&file.startsWith(root+sep)&&existsSync(file))return route.fulfill({path:file});
      return route.abort();
    });
    await page.goto(host);
    await page.evaluate(()=>{
      const initial=JSON.parse(JSON.stringify(DEFAULT_SAVE));initial.protagonist.age=19;
      state=normalizeState(initial);
      state.protagonist.name='岑清妍';state.protagonist.rank='官女子';state.protagonist.adult=true;
      state.energy=100;phase='FOCUS_SELECT';history=[];
      let id,session;
      for(let i=0;i<26&&!session;i++){
        id=Romance.ids.find(k=>Romance.cast[k].role==='prince'&&Romance.assignment(state,k,'garden'));
        if(id)session=Romance.open(state,id,'garden');
        if(!session){state.turn++;state.time=advanceTime(state.time,false);state.energy=100;Romance.tick(state)}
      }
      if(!session)throw Error('没有找到可相见的王爷');
      document.querySelectorAll('.screen.active').forEach(el=>el.classList.remove('active'));
      $('#screen-court').classList.add('active');
      const x={owner:state,turn:state.turn,epoch:runEpoch,session};
      sceneCtx={romance:x,standalone:true,logged:true,who:id,cast:[id],lines:[],meta:{where:'御花园'}};
      phase='EVENT_CHOICE';$('#chatBody').innerHTML='';
      Game.setChatSpeaker(id);Game.bubble('npc',id,'这儿倒清静。');
      $('#chatview').classList.add('on');Game.renderSceneOpts([]);UI.flashDeltas=()=>{};
      globalThis.testDelivery={calls:0,fail:true,id,seq:state.romance.seq,release:null};
      storyInk=()=>null;
      callModel=async(_,opts)=>{
        const t=globalThis.testDelivery;t.calls++;
        const d=JSON.parse(opts.messages.at(-1).content);
        if(t.calls===1)await new Promise(r=>t.release=r);
        if(t.fail)return '{}';
        return JSON.stringify({...d.format,say:'难得清闲，不妨在此多坐一会儿。',act:'',step:'talk',you:'unclear',he:'unclear'});
      };
    });
    await page.locator('#chatInput').fill('王爷，我也喜欢这里。');
    await page.locator('#chatOpts button.go').tap();
    await page.waitForFunction(()=>globalThis.testDelivery.calls===1);
    assert.equal(await page.locator('#chatBody .msg.me').count(),1);
    assert.match(await page.locator('#chatBody .msg.me').innerText(),/王爷，我也喜欢这里。/);
    assert.equal(await page.locator('.msg-send-status').innerText(),'等待回复…');
    assert.equal(await page.evaluate(()=>sceneCtx.lines.length),0);
    if(process.env.HQY_SHOTS)await page.screenshot({path:resolve(process.env.HQY_SHOTS,width+'-waiting.png')});
    await page.evaluate(()=>globalThis.testDelivery.release());
    await page.waitForFunction(()=>phase==='EVENT_CHOICE');
    assert.equal(await page.locator('.msg-send-status').innerText(),'未得到回复，可重试');
    assert.equal(await page.locator('#chatInput').inputValue(),'王爷，我也喜欢这里。');
    assert.equal(await page.evaluate(()=>state.romance.seq),await page.evaluate(()=>testDelivery.seq));
    await page.evaluate(()=>testDelivery.fail=false);
    await page.locator('#chatOpts button.go').tap();
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&sceneCtx.lines.length===2);
    assert.equal(await page.locator('#chatBody .msg.me').count(),1);
    assert.equal(await page.locator('.msg-send-status').count(),0);
    assert.equal(await page.evaluate(()=>state.romance.seq-testDelivery.seq),1);
    assert.equal(await page.locator('#chatInput').inputValue(),'');
    assert.deepEqual(errors,[]);
    console.log(width,'发送先回显；失败保留草稿；重试仅一条用户气泡及一次结算');
    await page.close();
  }
}finally{await browser.close()}
