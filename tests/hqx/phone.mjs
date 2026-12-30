import {direct} from './main.mjs';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
export const dir=process.env.HQX_RESULTS||'/tmp/hongqiangxu-phone';
export const base=process.env.HQX_BASE||'http://127.0.0.1:8623/';
export const opts={viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,locale:'zh-CN',reducedMotion:'reduce'};
export async function phone(set={},origin=base){
  mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.HQX_CHROME||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
  const context=await browser.newContext({...opts,...set});
  const page=await context.newPage(),errors=[],outside=[],requests=[];
  page.setDefaultTimeout(7000);
  page.on('pageerror',e=>errors.push(e.stack||e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))});
  context.on('request',r=>{
    if(!r.url().startsWith('http'))return;
    requests.push(r.url());if(!r.url().startsWith(origin))outside.push(r.url());
  });
  const shot=async(name,ms=260)=>{
    if(ms)await page.waitForTimeout(ms);
    await page.screenshot({path:join(dir,name+'.png')});
  };
  const find=css=>page.locator(css);
  const tap=css=>find(css).first().tap();
  const act=(tag,i=0)=>find('button[data-do="'+tag+'"]:visible:enabled').nth(i).tap();
  const hit=name=>page.getByRole('button',{name,exact:true}).first().tap();
  const choose=async(name,i=0)=>find('#sheetBody button:visible:enabled').filter({hasText:name}).nth(i).tap();
  async function start(name='沈明月'){
    await tap('#btnNew');await page.fill('#givenName',name);
    for(let i=0;i<5;i++)await tap('#creationNext');
    await page.waitForSelector('#reading:visible');
  }
  async function read(fn=()=>null){
    for(let i=0;i<150;i++){
      const status=await page.evaluate(()=>state.scene&&{step:state.scene.step,mode:state.scene.mode,story:state.scene.story,actor:state.scene.actor,rev:state.rev});
      if(!status)return;
      const selection=await fn(status);
      if(selection==='stop')return;
      if(status.step==='menu'){
        if(['night','summon'].includes(status.mode))await act('nightDecision',selection||0);
        else await act('leave');
      }else if(status.step==='pick')await act('choose',selection||0);
      else await tap('#stepLabel');
    }
    throw Error('未能退出对白');
  }
  const next=async callback=>{await tap('#hsRest');await act('rest');await read(callback)};
  async function home(){
    const at=await page.evaluate(()=>state.at);
    if(at==='home')return;
    if(at!=='map')await find('#placeActs [data-do=go]').filter({hasText:'返回'}).tap();
    await tap('#mapview [data-local="mapBack"]');
  }
  const go=async label=>{await tap('#hsOut');await tap('#mapview [data-key="'+label+'"]')};
  const exportFile=async name=>{
    const captured=page.waitForEvent('download');
    await act('export');await (await captured).saveAs(join(dir,name+'.json'));
  };
  const done=()=>{assert.deepEqual(outside,[]);assert.deepEqual(errors,[])};
  return {browser,context,page,shot,tap,find,hit,choose,act,start,read,next,home,go,exportFile,done,errors,outside,requests};
}
export async function withPhone(test,set,url=base+"index.html"){
  const f=await phone(set,new URL(".",url).href);
  try{
    await f.page.goto(url);
    await test(f);f.done();
    console.log(f.browser.version(),f.requests.length+' local requests, zero external requests, zero console errors.');
  }catch(e){
    console.error('页面异常',f.errors,'外部资源',f.outside);
    try{
      await f.shot('failure');
      console.log(await f.page.evaluate(()=>[state?.at,state?.turn,state?.scene?.step,UI?.pane?.key,document.querySelector('#toast')?.textContent]));
    }catch{}
    throw e;
  }finally{await f.browser.close()}
}
export async function fromBeginning(f){
  const {page,shot,tap,act,start,read,next,go,home,find}=f;
  async function centered(){
    await page.waitForFunction(()=>{
      const p=document.querySelector('#homePan[data-room-ready]');
      return p&&p.scrollWidth>p.clientWidth&&Math.abs(2*p.scrollLeft+p.clientWidth-p.scrollWidth)<=2;
    });
  }
  await shot('01-cover');await start();await shot('02-arrival');await read();await centered();await shot('03-residence');
  await tap('#hsAllowance');
  await go('六宫');await act('open-六宫');await shot('04-list');
  await act('see-npc');await act('visit');await shot('05-visit');
  await read(q=>q.step==='menu'?'stop':0);
  await act('open-相见');await shot('06-talk');await act('interact');await read();await home();await centered();
  const id='fr-shen';
  for(let i=0;i<15;i++){
    const place=await page.evaluate(id=>['gate','polo','garden'].find(k=>dutyHere(state,id,k)),id);
    if(place){
      await go({gate:'出宫',polo:'马球场',garden:'御花园'}[place]);await act('open-遇见');
      await act('romance');
      const story=await page.evaluate(()=>state.scene.story);
      console.log('相见',i,place,story);
      if(story.endsWith('.1'))await shot('07-encounter');
      await read(q=>q.story?.endsWith('.4')?1:0);await home();
      if(await page.evaluate(()=>LifeEndings.available(state).includes('kindred')))break;
    }
    await next(q=>q.mode==='summon'?1:0);
  }
  await tap('#hsScroll');await shot('08-scroll');
  await act('ending-kindred');await tap('[data-local=confirm]');
  await page.waitForSelector('#lifeCardImage:visible');await shot('09-ending',850);
  assert.equal(await page.evaluate(()=>state.butterflyEnd.id),'kindred');
  const png=page.waitForEvent('download');await tap('#lifeSave');await (await png).saveAs(join(dir,'山水知音.png'));
  await act('open-设置');await f.exportFile('山水知音');
  const summary=await page.evaluate(()=>({seed:state.seed,turn:state.turn,rev:state.rev,route:state.butterflyEnd.name}));
  console.log('结局',summary);
  await page.reload();await tap('#btnContinue');await page.waitForSelector('#lifeCardImage:visible');
  assert.deepEqual(await page.evaluate(()=>({seed:state.seed,turn:state.turn,rev:state.rev,route:state.butterflyEnd.name})),summary);
  writeFileSync(join(dir,'result.json'),JSON.stringify(summary,null,2));
}
if(direct(import.meta.url))await withPhone(fromBeginning);
