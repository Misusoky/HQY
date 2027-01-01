const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),{chromium}=require('playwright-core');
const root=path.resolve(process.argv[2]),origin='https://hongqiangyin-preview.pages.dev';
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{for(const [width,height] of [[320,640],[390,844]]){const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,locale:'zh-CN',deviceScaleFactor:2,serviceWorkers:'block',reducedMotion:'reduce'});let active=false,mode="ok",personalCalls=0;const errors=[],missing=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',route=>{const req=route.request(),u=new URL(req.url());
 if(u.origin==='https://personal.invalid'){personalCalls++;assert.equal(req.headers().authorization,'Bearer fixture-only');return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({choices:[{message:{content:JSON.stringify({ok:true})},finish_reason:'stop'}],usage:{prompt_tokens:8,completion_tokens:2}})});} if(u.origin!==origin){missing.push(req.method()+' '+u.origin);return route.abort()}
 if(u.pathname.startsWith('/api/trial/')){const name=u.pathname.split('/').at(-1);let body=null;try{body=req.postDataJSON()}catch{};requests.push({name,body,headers:req.headers()});let json;
 if(name==='start')active=true; if(name==='chat'&&mode!=='ok')return route.fulfill({status:mode==='empty'?429:502,contentType:'application/json',body:JSON.stringify({message:'fixture denial',code:mode==='empty'?'ink_unavailable':'ink_gateway'})});
 if(name==='chat')json={choices:[{message:{content:'{"ok":true}'},finish_reason:'stop'}],usage:{prompt_tokens:8,completion_tokens:2},inkReceipt:'11111111-1111-4111-8111-111111111111',inkCharge:1};
 else if(name==='settle')json={ok:true,ink:999,charged:1};
 else if(name==='notice')json={show:false};
 else json={available:true,active,eligible:!active,inkV2:true,ink:1000,inkLimit:1000,remaining:1000000,replenishes:true,nextRefillAt:Date.now()+60000,redemptionOpen:true,recoveryAvailable:true,purchasedInk:50,surveyAnswered:false};
 return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(json)});
 }
 const f=path.resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
 if(f.startsWith(root+path.sep)&&fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({path:f});
 missing.push(u.pathname);return route.abort();
});
await page.goto(origin);await page.locator('#updateNotice.on button').tap();await page.locator('#screen-start button:text-is("开新档")').waitFor();
await page.waitForFunction(()=>typeof Trial==='object'&&typeof Game==='object');
assert.equal(await page.evaluate(()=>Trial.scope),true);
assert.equal(await page.evaluate(()=>DevNumbers.supported?.()??location.hostname==='dev.hongqiangyin-preview.pages.dev'),false);
assert.deepEqual(await page.evaluate(()=>BGM_TRACKS.map(t=>[t.id,t.name])),[[2,'一'],[4,'二'],[6,'三']]);
await page.locator('#screen-start button:text-is("开新档")').tap();await page.locator('#screen-create.active').waitFor();
assert.equal(requests.filter(x=>x.name==='start').length,1);assert.equal(await page.evaluate(()=>Trial.usesInk(loadSettings(),'story')),true);
await page.waitForFunction(()=>Trial.enabled('hui'));
const result=await page.evaluate(async()=>{
 state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));state.protagonist.name='验收';history=[];
 return callModel('校验',{expect:'dialogueReview',messages:[{role:'system',content:'测试系统'},{role:'user',content:'测试'}],modelLane:'story',noRetry:true,maxTokens:100});
});
assert.match(result,/"ok":true/);
await page.waitForFunction(()=>true);await new Promise(r=>setTimeout(r,300));
const chats=requests.filter(x=>x.name==='chat'),settles=requests.filter(x=>x.name==='settle');assert.equal(chats.length,1);assert.equal(settles.length,1);
assert.equal(chats[0].body.inkType,'hui');assert.equal(chats[0].headers.authorization,undefined);assert.equal(chats[0].body.actionId,settles[0].body.actionId);
assert.deepEqual(chats[0].body.messages,[{role:'system',content:'测试系统'},{role:'user',content:'测试'}]);
const pane=await page.evaluate(()=>Trial.pane(UI.inkApiRoutingPane()));assert.match(pane,/模型分工/);assert.match(pane,/兑换/);
await page.evaluate(async()=>{saveSettings({...loadSettings(),apiKey:'fixture-only',baseUrl:'https://personal.invalid/v1',model:'fixture-personal',stream:false});await Trial.setPriority({checked:true});});
const ask=()=>page.evaluate(()=>callModel('校验',{expect:'dialogueReview',messages:[{role:'system',content:'测试系统'},{role:'user',content:'测试'}],modelLane:'story',noRetry:true,maxTokens:100}));
mode='empty';assert.match(await ask(),/ok/);assert.equal(personalCalls,1,'explicit zero-cost denial must fall back only after opt-in');
mode='upstream-error';await assert.rejects(ask(),/fixture denial/);assert.equal(personalCalls,1,'upstream failure must not switch to personal API');
mode='ok';await page.evaluate(()=>{state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));state.protagonist.name='旧档验收';state.protagonist.silver=123;state.protagonist.points=45;history=[];localStorage.setItem(SV.cur,JSON.stringify({state,history,savedAt:Date.now()}));});
await page.reload();await page.locator('#screen-start button:text-is("开新档")').waitFor();assert.equal(await page.evaluate(()=>Trial.usesInk(loadSettings(),'story')),true);
assert.deepEqual(await page.evaluate(()=>{const s=loadCurrent().state;return [s.protagonist.name,s.protagonist.silver,s.protagonist.points]}),['旧档验收',123,45]); await page.locator('#btnContinue').tap(); await page.waitForFunction(()=>state?.protagonist?.name==='旧档验收'); assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
console.log(width+'x'+height+': startup, web credit acquire, model request, receipt settlement, persistent selection, routing, music and assets passed');await page.close();}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});