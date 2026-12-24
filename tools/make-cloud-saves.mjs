// 本地离线生成。仅在新浏览器上下文运行，不读现有设置或玩家档。
import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import {resolve,sep} from 'node:path';
import {mkdirSync,existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=resolve('.'),dest=resolve(process.argv[2]||'/tmp/cloud-saves');
const appeals=process.argv.includes("--appeals");
mkdirSync(dest,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium'});
const host='https://dev.hongqiangyin-preview.pages.dev';
try{
 const page=await browser.newPage({serviceWorkers:'block'});
 page.on('pageerror',e=>{throw e});
 page.on('dialog',d=>d.accept());
 await page.route('**/*',route=>{
   const u=new URL(route.request().url()),file=resolve(base,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
   return u.origin===host&&file.startsWith(base+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
 });
 await page.addInitScript(()=>{let seed=1549;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)});
 await page.goto(host);
 await page.evaluate(()=>{
   crRollAll();
   const proto={name:'沈云岫',age:20,rank:'答应',attributes:cr.attrs,skills:{琴:20,棋:20},family:'官员',origin:'秀女'};
   state=normalizeState(buildOpeningWorld(proto).state);
   state.protagonist.rank='正三品 妃';state.protagonist.attributes.忌惮=85;
   const ids=palaceConsortIds(state);
   const low=ids.find(id=>rankScoreOf(state.npcs[id].rank)<rankScoreOf('嫔'));
   const ally=ids.find(id=>rankTitleOf(state.npcs[id].rank)==='嫔')||ids.find(id=>rankTitleOf(state.npcs[id].rank)==='妃');
   if(!low||!ally)throw Error(JSON.stringify(ids.map(id=>[id,state.npcs[id].rank])));
   for(const id of [low,ally]){
     unlockNpc(id,'初识');state.relationships[id]={type:'好感',value:id===ally?92:40};
   }
   for(const f of state.factions){
     f.members=f.members.filter(id=>id!==ally&&id!==state.protagonist.name);
     if(f.leader===ally)f.defunct=true;
     f.attitude='观望';
   }
   state.npcs[ally].faction='';
   if(!foundAutoFaction(ally).ok)throw Error('派系未建立');
   history=[];safePoint=null;
   startMainLine('fan',true);DestinyScenes.noteContacts(state);mainLineSync();
 });
 if(appeals)await page.evaluate(()=>{state.turn=45;state.time.year+=2;state.time.month=1;state.time.xun='下旬'});
 async function exportCheck(k,title){
   const download=page.waitForEvent('download');
   await page.evaluate(()=>Game.exportSave());
   const path=resolve(dest,'执柄-'+String(k).padStart(2,'0')+'-'+title+'.json');
   await (await download).saveAs(path);
   const text=readFileSync(path,'utf8');
   assert.doesNotMatch(text,/apiKey|apiProfiles|Bearer |inkReceipt|storyApiProfile|baseUrl/i);
   await page.evaluate(()=>{UI.renderSheet('设置');state=null});
   await page.locator('#importFile').setInputFiles(path);
   await page.waitForFunction(n=>state?.mainLine?.stage===n&&DestinyScenes.view(state,n).available,k,{timeout:5000});
   console.log('导出并导入通过',path);
 }
 for(let k=1;k<=10;k++){
   const title=await page.evaluate(k=>{
     const v=DestinyScenes.view(state,k);
     if(!v.available)throw Error(k+JSON.stringify(v.reasons));
     return v.heading;
   },k);
   if(appeals&&k===4){
     const base=await page.evaluate(()=>{
       const chapters=state.mainLine.destinyBook.chapters;
       if(chapters[1].facts.seat!=='原席'||!chapters[2].facts.register||chapters[3].facts.pledge!=='递保书')throw Error('前情不符');
       return JSON.stringify(state);
     });
     const pending=await page.evaluate(()=>{
       const actor=palaceConsortIds(state).find(id=>rankTitleOf(state.npcs[id].rank)==='贵妃');
       const d=RESPONSE_CASES.duty;
       const sc=spawnScheme(state,actor,{id:'duty',name:d.title,target:d.target,clues:[]});
       if(!openResponse(sc))throw Error('没有待办案');
       return JSON.stringify(state);
     });
     for(const [label,expect] of [['待应对',[]],['已裁决',['receipt']],['缺卷',['lost']],['无案',['explain','yield']]]){
       await page.evaluate(([src,label])=>{
         state=JSON.parse(src);safePoint=null;history=[];
         if(label==='已裁决'){
           const sc=pendingResponse();
           collectLayoutEvidence(state,sc,0);
           resolveResponse(sc);
         }
         if(label==='缺卷'){
           const ctx=DestinyScenes.opener(state,4,emperorSceneId());
           if(!ctx.c.caseId)throw Error('未锁卷');
           state.schemes=[];
         }
         mainLineSync();
       },[label==='无案'?base:pending,label]);
       await exportCheck(4,title+'-'+label);
       const info=await page.evaluate(()=>{
         const v=DestinyScenes.view(state,4);
         const ctx=DestinyScenes.opener(state,4,emperorSceneId());
         const g=DestinyScenes.guide(state,ctx);
         return {goal:v.goal,tip:v.direction,options:g.options.map(x=>x.id),count:state.schemes.length,
           live:!!pendingResponse(),ui:UI.responseHtml().includes('待应对')};
       });
       assert.deepEqual(info.options,expect);
       assert.equal(info.live,label==='待应对');
       assert.equal(info.ui,info.live);
       assert.equal(info.count,['缺卷','无案'].includes(label)?0:1);
       console.log(label,info);
     }
     break;
   }
   if(!appeals&&k>=3)await exportCheck(k,title);
   if(k===10)break;
   await page.evaluate(([k,appeals])=>{
      const ctx=DestinyScenes.opener(state,k,emperorSceneId());
      const action=appeals?['press','book','once'][k-1]:['judge','list','join','explain','joint','check','verify','send','bear'][k-1];
      const plan=DestinyScenes.cloudPlan(state,ctx,action);
      if(!plan)throw Error(k+JSON.stringify(DestinyScenes.guide(state,ctx)));
      ctx.c.lines=[{who:'narr',text:ctx.opening},...plan.local];
      if(!DestinyScenes.decide(state,ctx,action))throw Error('未办成第'+k+'章');
      mainLineAfterSettle(ctx);safePoint=null;
   },[k,appeals]);
 }
}finally{await browser.close()}
