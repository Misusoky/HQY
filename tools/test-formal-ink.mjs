import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../js/formal-ink.js',import.meta.url),'utf8');
const t='a'.repeat(64),c='b'.repeat(64),v='c'.repeat(64),s='d'.repeat(64);
const store=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,x)=>data.set(k,x),removeItem:k=>data.delete(k)}};
function app({hash='',settings={},linked=false}={}){
 let launch,opened=0,claimed=false,selectedUrl,noticeWon=false;
 const localStorage=store(),sessionStorage=store(),sent=[],alerts=[];
 const menu={hidden:true},notice={open:false,showModal(){this.open=true;opened++}};
 if(linked)localStorage.setItem('hqy_formal_ink_token_v1',t);
 sessionStorage.setItem('hqy_formal_ink_link_v1',JSON.stringify({state:s,verifier:v,at:Date.now()}));
 const location={hash,pathname:'/HQY/',search:'',assign:url=>{selectedUrl=url}};
 const ctx=vm.createContext({URL,URLSearchParams,crypto,TextEncoder,AbortController,setTimeout,clearTimeout,btoa,location,
   window:{history:{replaceState(){location.hash=''}}},localStorage,sessionStorage,
   document:{addEventListener(_,cb){launch=cb},getElementById:id=>id==='btnFormalInk'?menu:id==='trialInkNotice'?notice:null},
   loadSettings:()=>settings,configuredApi:(s,lane)=>({profileId:s[lane]||''}),toast:m=>alerts.push(m),
   fetch:async(url,opts)=>{
     const route=url.pathname.split('/').at(-1);sent.push({route,opts});
     if(route==='bridge-exchange'){claimed=true;return Response.json({token:t})}
     if(route==='notice'){const show=!noticeWon;noticeWon=true;return Response.json({show})}
     const on=linked||claimed;
     return Response.json({available:true,active:on,inkV2:on,needsLink:!on,ink:975});
   }});
 const run=code=>vm.runInContext(code,ctx);
 run(source);
 return {run,launch:()=>launch(),menu,sent,alerts,location,sessionStorage,opened:()=>opened,selected:()=>selectedUrl};
}
test('explicit formal link uses same-origin app state and is inert for personal interface choices',async()=>{
 const f=app({hash:'#ink_code='+c+'&ink_state='+s,settings:{apiKey:'local-key'}});
 await f.launch();await new Promise(r=>setImmediate(r));
 assert.equal(f.location.hash,'');assert.equal(f.opened(),1);assert.equal(f.run('Trial.active()'),false);
 const exchange=f.sent.find(x=>x.route==='bridge-exchange');assert.deepEqual(JSON.parse(exchange.opts.body),{code:c,verifier:v});
 assert.equal(exchange.opts.headers.Authorization,undefined);
 assert.equal(f.sent.find(x=>x.route==='status').opts.headers.Authorization,'Bearer '+t);
 assert.equal(f.run("Trial.usesInk({story:'own-interface'},'story')"),false);
 assert.equal(f.run("Trial.usesInk({story:'@ink'},'story')"),true);
});
test('mismatched state does not redeem another browser’s link; new link uses a verifier challenge',async()=>{
 const f=app({hash:'#ink_code='+c+'&ink_state='+v});
 await f.launch();
 assert.ok(f.sent.every(x=>x.route!=='bridge-exchange'));
 assert.equal(f.menu.hidden,false);
 await f.run('Trial.startLink()');
 const where=new URL(f.selected());
 assert.equal(where.origin,'https://hongqiangyin-preview.pages.dev');
 assert.match(where.searchParams.get('challenge'),/^[A-Za-z0-9_-]{43}$/);
 assert.ok(!where.searchParams.has('verifier'));
});
