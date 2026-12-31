// node tools/check-chamber-romance.mjs。在本地 Chromium 点通夜话。所有请求都在浏览器内拦截。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const host='https://chamber.invalid';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
const errors=[];
async function run(width,height,visit){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block',
    colorScheme:visit?'dark':'light',reducedMotion:'reduce',locale:'zh-CN'});
  page.setDefaultTimeout(4000);
  page.setDefaultNavigationTimeout(30000);
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('console',msg=>{if(msg.type()==='error'&&!msg.text().startsWith('Failed to load resource'))errors.push(msg.text())});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    const path=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==host||!path.startsWith(root+sep)||!existsSync(path))return route.abort();
    return route.fulfill({path});
  });
  const $=s=>page.locator(s).first();
  const tap=s=>$(s).tap();
  const check=fn=>page.evaluate(fn);
  const shot=async name=>{if(process.env.CHAMBER_SHOTS)await page.screenshot({path:resolve(process.env.CHAMBER_SHOTS,width+'-'+name+'.png')})};
  const prepare=()=>check(()=>{
    routedModelReady=()=>false;
    globalThis.replies=[];globalThis.calls=[];
    callModel=async(msg,o)=>{
      calls.push(o.messages?.[0]?.content||msg);
      if(!replies.length)throw Error('意外请求');
      const reply=replies.shift();
      if(reply==='hold')return new Promise(()=>{});
      return JSON.stringify(reply);
    };
  });
  const reply=(text,fields={},extra={})=>page.evaluate(({text,fields,extra})=>{
    const chamber={phase:'together',action:'none',player:'none',emperor:'none',mood:'愿意多谈两句',
      actions:fields.phase==='morning'?[]:['hand','hug','kiss','share'],...fields};
    replies.push({narrative:'',scene:{chamber,who:'皇帝',state:chamber.phase==='morning'?'resolve':'ongoing',
      parts:[{who:'皇帝',type:'say',text}]},...extra});
  },{text,fields,extra});
  const reload=async()=>{
    await page.reload();await prepare();await tap('#btnContinue');
  };
  async function guide(expected,count=1){
    for(let i=0;i<count;i++){
      await page.waitForSelector('.guide-layer[style*="visible"] .panel-guide');
      const info=await check(()=>{
        const ring=document.querySelector('.guide-ring').getBoundingClientRect();
        const tip=document.querySelector('.panel-guide').getBoundingClientRect();
        const copy=document.querySelector('.guide-copy');
        return {title:document.querySelector('.guide-head strong').innerText,
          readable:copy.scrollHeight<=copy.clientHeight+1&&tip.top>=0&&tip.bottom<=innerHeight+1&&
            tip.left>=0&&tip.right<=innerWidth+1&&(tip.bottom<=ring.top||tip.top>=ring.bottom)};
      });
      if(i===0)assert.equal(info.title,expected);
      assert.equal(info.readable,true,JSON.stringify(info));
      await tap(i<count-1?'.guide-advance':'.guide-close');
    }
  }
  async function fits(){
    assert.equal(await check(()=>{
      const title=document.querySelector('#chatTitle');
      return title.innerText===chamberCurrent().where&&title.scrollWidth<=title.clientWidth+1;
    }),true,'当前寝殿宫名未完整显示');
    const clipped=await check(()=>[...document.querySelectorAll('#chatOpts button,#chatInput')].filter(b=>{
      const r=b.getBoundingClientRect();
      return r.width&&(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||
        r.top<0||b.scrollWidth>b.clientWidth+1||r.bottom>document.querySelector('#chatTabbar').getBoundingClientRect().top+1);
    }).map(b=>b.id||b.innerText));
    assert.deepEqual(clipped,[]);
  }
  const send=async text=>{
    if(text)await $('#chatInput').fill(text);
    await tap('#chatDraft .go');
  };
  const invite=async(action,label)=>{
    if(action==='share'){
      assert.equal(await $('#chatShare').isVisible(),true);
      assert.equal(await $('#chatEnd').isVisible(),true);
      assert.equal(await page.locator('#chatInter button:text-is("共寝")').count(),0);
      await tap('#chatShare');
    }else{await tap('#chatInterTrigger');await tap('#chatInter button:text-is("'+label+'")')}
    assert.match(await $('#actChip').innerText(),/问他/);
    await reply('朕也愿意。',{action,player:'request',emperor:'accept'});
    await send();
    await page.waitForSelector('.night-choice');
  };
  try{
    await page.goto(host);await prepare();
    await page.evaluate(visit=>{
      let seed=1549;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      state=normalizeState(buildOpeningWorld({name:'秦云',age:19,rank:'正九品采女',family:'官宦之家',origin:'京师',
        attributes:{体质:60,忌惮:12},skills:{琴:20},silver:60,emperorPersona:EMP_PRESETS[1].text}).state);
      delete state.tutorialOpening;
      state.turn=9;state.nightForce=9;state.relationships[emperorKey()].value=60;state.emperor.intimacy=48;
      history=[];Game.enterMain(true);saveXunStart();
      const roll=Math.random;
      Math.random=()=>visit?0.81:0.23;
      Game.advanceXun();Math.random=roll;
    },visit);
    assert.equal(await check(()=>chamberCurrent()?.visit),visit);
    assert.equal(await check(()=>state.turn),9);
    await shot('summons');
    await reload();
    await reply('夜深了，还想听朕讲那盘棋吗？');
    await tap('#dawnOps .btn-primary');
    await guide('今夜想说什么？',3);
    assert.equal(await check(()=>document.querySelector('#chatBg').matches('.on.chamber-night')),true);
    if(visit)assert.match(await $('#chatBg').getAttribute('style'),/assets\/rooms\//);
    assert.match(await $('#chatBody').innerText(),/那盘棋/);
    await tap('#chatInterTrigger');await guide('先问他的心意');
    await fits();await shot('menu');
    assert.equal(await page.locator('#chatInter button').count(),5);
    assert.equal(await page.locator('#chatInter button:text-is("共寝")').count(),0);
    assert.equal(await $('#chatShare').isVisible(),true);
    await tap('#chatInter button:text-is("亲吻")');await tap('#actChip');
    assert.equal(await check(()=>calls.length),1);
    await invite('hand','牵手');
    await guide('这一次由你决定');await fits();await shot('offer');
    assert.equal(await check(()=>chamberCurrent().events.length),0);
    await tap('.night-choice button:text-is("再等等")');
    assert.equal(await check(()=>chamberCurrent().events.at(-1).result),'hesitate');
    await invite('hug','拥抱');
    await tap('.night-choice button:text-is("确认拥抱")');
    await fits();await shot('hug');await tap('.night-stop');
    await tap('#chatview .chat-head button');
    await reload();await tap('#dawnOps .btn-primary');
    assert.deepEqual(await check(()=>chamberCurrent().events.map(e=>e.result)),['hesitate','mutual','withdraw']);
    await reply('那时朕也想说句对不起。');
    await send('那晚我等了你很久。');
    await $('#chatBody').getByText('那时朕也想说句对不起。',{exact:false}).first().waitFor();
    await invite('share','共寝');
    assert.match(await $('#nightAsk').innerText(),/有孕/);
    assert.equal(await page.locator('#chatShare').count(),0);
    assert.equal(await $('#chatEnd').isVisible(),true);
    await $('#chatInput').fill('等等。');
    await tap('.night-choice button:text-is("确认共寝")');
    assert.equal(await check(()=>state.bedchamber.log.length),0);
    await $('#chatInput').fill('');
    if(visit){
      await tap('.night-choice button:text-is("婉拒")');
      await reply('昨夜的话，朕听进去了。',{phase:'morning',outcome:'separate',
        bond:{kind:'understanding',player:'那晚我等了你很久。',emperor:'那时朕也想说句对不起。'}});
      await tap('#chatEnd');assert.equal(await $('#chatEnd').innerText(),'确定分寝');await tap('#chatEnd');
      await page.waitForSelector('#chatOpts button:text-is("送驾")');
      assert.match(await $('#chatBody').innerText(),/听进去了/);
      assert.equal(await check(()=>mlIntimacy(state)),49);
    }else{
      await check(()=>{conceptionChance=()=>1;replies.push('hold')});
      await tap('.night-choice button:text-is("确认共寝")');
      await page.waitForSelector('#chatOpts button:text-is("略过晨话")');
      assert.equal(await check(()=>chamberCurrent().phase),'rest');
      assert.deepEqual(await check(()=>[state.pregnancy.startTurn,state.pregnancy.confirmTurn,state.pregnancy.confirmed]),[9,10,false]);
    }
    const before=await check(()=>[mlFavor(state),mlIntimacy(state),JSON.stringify(state.pregnancy)]);
    await reload();
    await page.waitForSelector('#chatOpts .btn-primary');
    assert.deepEqual(await check(()=>[mlFavor(state),mlIntimacy(state),JSON.stringify(state.pregnancy)]),before);
    assert.equal(await check(()=>chamberCurrent().phase),'morning');
    assert.equal(await check(()=>document.querySelector('#chatBg').matches('.on:not(.chamber-night)')),true);
    assert.equal(await check(()=>calls.length),0);
    await fits();
    await page.waitForFunction(()=>!document.querySelector('#toast')?.classList.contains('on'));
    await shot('morning');
    await tap('#chatOpts .btn-primary');
    await page.waitForFunction(()=>state.turn===10);
    assert.equal(await check(()=>state.bedchamber.log.length),1);
    assert.equal(await check(()=>state.bedchamber.last.kind),visit?'company':'me');
    assert.equal(await check(()=>chamberCurrent()),null);
    assert.equal(await check(()=>loadCurrent().state.turn),10);
    if(visit)assert.equal(await check(()=>!!state.pregnancy),false);
    else{
      assert.deepEqual(await check(()=>[state.pregnancy.startTurn,state.pregnancy.dueTurn,loadCurrent().state.pregnancy.startTurn]),[9,29,9]);
      for(let i=0;i<6&&await $('#questModal.on').count();i++)await tap('#questBtn');
      await page.waitForSelector('#pregModal.on');
      assert.deepEqual(await check(()=>[state.pregnancy.month,loadCurrent().state.pregnancy.confirmed]),[1,true]);
      const confirmed=await check(()=>JSON.stringify([state.pregnancy,state.chronicle.length,state.bedchamber.seq]));
      await reload();
      assert.equal(await check(()=>JSON.stringify([state.pregnancy,state.chronicle.length,state.bedchamber.seq])),confirmed);
      assert.equal(await $('#pregModal.on').count(),0);
    }
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,visit?'迎驾、分寝、送驾':'赴召、共寝、晨间恢复、辞别回宫','通过');
  }catch(e){
    console.error(errors,await check(()=>[phase,sceneCtx?.night?.phase,document.querySelector('#chatBody')?.innerText,
      document.querySelector('#chatOpts')?.innerText,document.querySelector('.guide-copy')?.innerText]).catch(()=>[]));
    await shot('failure');throw e;
  }finally{await page.close()}
}
try{await run(320,568,false);await run(390,844,true)}
finally{await browser.close()}
