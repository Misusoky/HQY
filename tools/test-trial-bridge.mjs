import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bridgeRequest,FORMAL} from '../functions/_lib/ink-bridge.mjs';
import {handleTrial} from '../functions/api/trial/[[path]].js';
const TRIAL='https://hongqiangyin-preview.pages.dev';
const NOW=Date.parse('2026-12-20T18:00:00+08:00');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const content=()=>Response.json({choices:[{message:{content:'今日用酸梅汤。'}}],usage:{prompt_tokens:4000,completion_tokens:100}});
const sha=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const verifier='a'.repeat(64);
const challenge=(await sha(verifier)).toString('base64url');
const setup=()=>{
 const db=new DatabaseSync(':memory:');
 for(const p of ['../docs/trial-schema.sql','./trial-pool-totals.sql','./trial-call-billing.sql','./trial-pool-reconcile.sql','./trial-ink-migration.sql','./trial-ink-rollout.sql','./trial-ink-bridge.sql'])db.exec(read(p));
 db.exec('UPDATE trial_ink_rollout SET enabled=1');
 const env={TRIAL_ENABLED:'1',DEEPSEEK_API_KEY:'test-ds-key',DDTOKENS_API_KEY:'test-relay-key',TRIAL_DB:{
  prepare(sql){return {bind(...a){return{first:async()=>db.prepare(sql).get(...a),run:async()=>db.prepare(sql).run(...a),go:()=>({results:db.prepare(sql).all(...a)})}},first:async()=>db.prepare(sql).get()}},
  async batch(arr){db.exec('BEGIN');try{const res=arr.map(x=>x.go());db.exec('COMMIT');return res}catch(e){db.exec('ROLLBACK');throw e}}
 }};
 const send=(action,{body,headers={},method=body?'POST':'GET',origin=TRIAL}={})=>{
  const request=new Request(TRIAL+'/api/trial/'+action,{method,headers:{origin,
    ...(body?{'content-type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{})});
  return bridgeRequest({request,env},ctx=>handleTrial(ctx,async()=>content(),()=>NOW),NOW);
 };
 const start=async()=>{const r=await send('start',{body:{}});return r.headers.get('set-cookie').split(';')[0]};
 const enable=()=>db.exec('UPDATE trial_ink_bridge SET enabled=1');
 const codeFor=async (cookie)=>{
   const r=await send('bridge-authorize',{headers:{cookie},body:{challenge}});
   assert.equal(r.status,200,await r.clone().text());return (await r.json()).code;
 };
 return {db,send,start,enable,codeFor};
};
test('formal linking fails closed when disabled and never permits cross-site enrollment',async()=>{
 const f=setup(),cookie=await f.start();
 assert.equal((await f.send('bridge-authorize',{headers:{cookie},body:{challenge}})).status,503);
 assert.equal((await f.send('status',{origin:FORMAL})).status,503);
 f.enable();
 assert.equal((await f.send('start',{origin:FORMAL,body:{}})).status,403);
 const status=await f.send('status',{origin:FORMAL});
 assert.equal(status.headers.get('access-control-allow-origin'),FORMAL);
 assert.equal((await status.json()).needsLink,true);
 assert.equal((await f.send('bridge-authorize',{origin:'https://evil.invalid',headers:{cookie},body:{challenge}})).status,403);
 const cors=await f.send('chat',{origin:FORMAL,method:'OPTIONS'});
 assert.equal(cors.status,204);assert.match(cors.headers.get('access-control-allow-headers'),/authorization/);
 const stranger=await f.send('chat',{origin:'https://evil.invalid',method:'OPTIONS'});
 assert.equal(stranger.headers.get('access-control-allow-origin'),null);
});
test('one-use code is verifier-bound; formal and trial share spent ink and survey credit with no second pass',async()=>{
 const f=setup();f.enable();const cookie=await f.start(),code=await f.codeFor(cookie);
 const wrong=await f.send('bridge-exchange',{origin:FORMAL,body:{code,verifier:'b'.repeat(64)}});assert.equal(wrong.status,409);
 const tries=await Promise.all([0,1].map(()=>f.send('bridge-exchange',{origin:FORMAL,body:{code,verifier}})));
 assert.deepEqual(tries.map(x=>x.status).sort(),[200,409]);
 const {token}=await tries.find(x=>x.ok).json();assert.match(token,/^[a-f0-9]{64}$/);
 assert.equal(f.db.prepare('select count(*) n from trial_passes').get().n,1);
 const headers={Authorization:'Bearer '+token};
 const formal=(action,body)=>f.send(action,{origin:FORMAL,headers,body});
 const trial=(action,body)=>f.send(action,{headers:{cookie},body});
 const winners=await Promise.all([formal('notice',{}),trial('notice',{})]);
 assert.deepEqual((await Promise.all(winners.map(r=>r.json()))).map(r=>r.show).sort(),[false,true]);
 const survey={stars:5,turn:4,improve:'无',wish:''};
 assert.equal((await (await formal('survey',survey)).json()).reward,1000);
 assert.equal((await (await trial('survey',survey)).json()).reward,0);
 const actionId=crypto.randomUUID();
 const chat=await formal('chat',{actionId,inkType:'songyan',messages:[{role:'user',content:'请讲一个场景。'}],max_tokens:150});
 assert.equal(chat.status,200,await chat.clone().text());
 const {inkReceipt,inkCharge}=await chat.json();assert.equal(inkCharge,2.3);
 assert.equal((await (await trial('status')).json()).remaining,2000000);
 const settle=await formal('settle',{actionId,inkReceipt});assert.equal(settle.status,200,await settle.clone().text());
 assert.equal((await (await formal('status')).json()).remaining,1997700);
 assert.equal((await (await trial('status')).json()).remaining,1997700);
 const notFormal=await f.send('chat',{origin:'https://other.invalid',headers,body:{messages:[{role:'user',content:'x'}]}});
 assert.equal(notFormal.status,403);assert.equal(notFormal.headers.get('access-control-allow-origin'),null);
});
test('formal can compare the two inks while public trial remains on the original DeepSeek rate and no announcement appears',async()=>{
 const f=setup();f.enable();f.db.exec('UPDATE trial_ink_rollout SET enabled=0,pilot=NULL');
 const cookie=await f.start(),code=await f.codeFor(cookie);
 const exchanged=await f.send('bridge-exchange',{origin:FORMAL,body:{code,verifier}});
 const {token}=await exchanged.json();const header={Authorization:'Bearer '+token};
 const form=(action,body)=>f.send(action,{origin:FORMAL,headers:header,body});
 assert.equal((await (await form('status')).json()).inkV2,true);
 assert.equal((await (await f.send('status',{headers:{cookie}})).json()).inkV2,false);
 const body={actionId:crypto.randomUUID(),messages:[{role:'user',content:'短手作'}],max_tokens:150};
 const hui=await (await form('chat',{...body,inkType:'hui'})).json();
 const song=await (await form('chat',{...body,actionId:crypto.randomUUID(),inkType:'songyan'})).json();
 assert.equal(hui.inkCharge,2.875);assert.equal(song.inkCharge,2.3);
 assert.equal((await (await form('notice',{})).json()).show,false);
});
