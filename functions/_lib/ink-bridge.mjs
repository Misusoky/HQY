const FORMAL='https://misusoky.github.io';
const TRIAL='https://hongqiangyin-preview.pages.dev';
const enc=new TextEncoder();
const hex=/^[a-f0-9]{64}$/;
const b64url=/^[A-Za-z0-9_-]{43}$/;
const token=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');
const bytes=async value=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(value)));
const digest=async value=>Array.from(await bytes(value),x=>x.toString(16).padStart(2,'0')).join('');
const challengeOf=async value=>btoa(String.fromCharCode(...await bytes(value))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const cookie=r=>r.headers.get('cookie')?.match(/(?:^|;\s*)__Host-hqy_trial=([a-f0-9]{64})(?:;|$)/)?.[1];
const routes=new Set(['status','chat','settle','survey','notice','bridge-exchange']);
const cors={'Access-Control-Allow-Origin':FORMAL,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'authorization, content-type','Vary':'Origin'};
const json=(body,status=200)=>Response.json(body,{status,headers:{'cache-control':'no-store'}});
const withCors=r=>new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...cors}});
async function smallJson(r){
  if(!r.headers.get('content-type')?.startsWith('application/json'))return null;
  const reader=r.body?.getReader();if(!reader)return null;
  const d=new TextDecoder('utf-8',{fatal:true});let n=0,t='';
  try{for(;;){const c=await reader.read();if(c.done)break;n+=c.value.length;
    if(n>512){await reader.cancel();return null}t+=d.decode(c.value,{stream:true})}
    return JSON.parse(t+d.decode());
  }catch{return null}
}
async function gate(db){
  try{return (await db.prepare('SELECT enabled,pilot FROM trial_ink_bridge WHERE id=1').first())??null}catch{return null}
}
async function passFor(db,id,now){
  if(!id)return null;
  return db.prepare('SELECT id,expires_at FROM trial_passes WHERE id=? AND expires_at>?').bind(id,now).first();
}
async function authorize(request,db,now){
  if(request.method!=='POST'||request.headers.get('origin')!==TRIAL)return json({message:'请求无效'},403);
  const packet=await smallJson(request);
  if(!b64url.test(packet?.challenge??''))return json({message:'连接请求失效，请返回正式站重试。'},400);
  const c=cookie(request), pass=c?await passFor(db,await digest(c),now):null;
  if(!pass)return json({message:'请先领取或恢复试玩笔墨。'},401);
  const grant=token();
  const row=await db.prepare(`INSERT INTO trial_ink_bridge_codes(id,pass_id,challenge,expires_at)
    SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM trial_ink_bridge_codes WHERE pass_id=? AND expires_at>?)<5 RETURNING id`)
    .bind(await digest(grant),pass.id,packet.challenge,Math.min(now+120_000,pass.expires_at),pass.id,now).first();
  return row?json({code:grant}):json({message:'连接请求太多，请两分钟后再试。'},429);
}
async function exchange(request,db,now){
  if(request.method!=='POST')return json({message:'请求无效'},405);
  const packet=await smallJson(request);
  if(!hex.test(packet?.code??'')||!hex.test(packet?.verifier??''))return json({message:'连接请求已失效。'},400);
  const hashed=await digest(packet.code),challenge=await challengeOf(packet.verifier);
  const next=token(), candidate=await digest(next);
  // Atomic code consumption and token issuance. Concurrent exchanges cannot reuse a code.
  const ins=db.prepare(`INSERT INTO trial_ink_bridge_tokens(id,pass_id,expires_at)
    SELECT ?,p.id,p.expires_at FROM trial_ink_bridge_codes c
    JOIN trial_passes p ON p.id=c.pass_id
    WHERE c.id=? AND c.challenge=? AND c.expires_at>? AND p.expires_at>? RETURNING id`)
    .bind(candidate,hashed,challenge,now,now);
  const del=db.prepare(`DELETE FROM trial_ink_bridge_codes WHERE id=? AND challenge=?
    AND EXISTS(SELECT 1 FROM trial_ink_bridge_tokens WHERE id=?)`).bind(hashed,challenge,candidate);
  const [receipt]=await db.batch([ins,del]);
  return receipt?.results?.length?json({token:next}):json({message:'连接已过期或已经使用，请重新连接。'},409);
}
export async function bridgeRequest(ctx,worker,now=Date.now()){
  const {request,env}=ctx,u=new URL(request.url),origin=request.headers.get('origin');
  if(u.origin!==TRIAL)return worker(ctx);
  const action=u.pathname.split('/').at(-1);
  const cross=origin===FORMAL;
  if(action==='bridge-authorize'&&!cross){
    if(!env.TRIAL_DB)return json({message:'正式站的共享笔墨还未开放。'},503);
    const g=await gate(env.TRIAL_DB), c=cookie(request);
    if(!g?.enabled&&(!g?.pilot||!c||await digest(c)!==g.pilot))return json({message:'正式站的共享笔墨还未开放。'},503);
    return authorize(request,env.TRIAL_DB,now);
  }
  if(!cross)return worker(ctx);
  if(!routes.has(action))return withCors(json({message:'请求无效'},403));
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  try{
    const g=env.TRIAL_DB?await gate(env.TRIAL_DB):null;
    if(!g||(!g.enabled&&!g.pilot))return withCors(json({available:false},503));
    if(action==='bridge-exchange')return withCors(await exchange(request,env.TRIAL_DB,now));
    const bearer=request.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    const pass=bearer?await env.TRIAL_DB.prepare(`SELECT p.id FROM trial_ink_bridge_tokens t
      JOIN trial_passes p ON p.id=t.pass_id WHERE t.id=? AND t.expires_at>? AND p.expires_at>?`)
      .bind(await digest(bearer),now,now).first():null;
    if(!g.enabled&&(!pass||pass.id!==g.pilot))return withCors(json({available:false},503));
    if(!pass)return withCors(json({available:true,needsLink:true,message:'请先连接共享笔墨。'},action==='status'?200:401));
    return withCors(await worker({...ctx,linkedFormalPass:pass.id}));
  }catch{return withCors(json({available:false,message:'共享笔墨暂时不可用。'},503))}
}
export {FORMAL};
