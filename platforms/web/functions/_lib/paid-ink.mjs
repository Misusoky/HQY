const enc=new TextEncoder();
export const normalizeInkCode=value=>{
  if(typeof value!=='string'||value.length>60)return null;
  const form=value.trim().toUpperCase().replaceAll('-','').replace(/[\t\r\n ]/g,'');
  if(/^HQY[A-F0-9]{32}$/.test(form))return form;
  const alphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  if(form.length!==26)return null;
  let out='',carry=0,bits=0;
  for(const ch of form){
    const value=alphabet.indexOf(ch);
    if(value<0)return null;
    carry=(carry<<5)|value;bits+=5;
    if(bits>=8){
      bits-=8;out+=(carry>>bits).toString(16).padStart(2,'0');
      carry&=(1<<bits)-1;
    }
  }
  return out.length===32&&carry===0?'HQY'+out.toUpperCase():null;
};
export const digestInkCode=async normalized=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('hqy-paid-v1:'+normalized))),v=>v.toString(16).padStart(2,'0')).join('');
export const paidBalanceSql=pass=>`MAX(0,COALESCE((SELECT SUM(amount) FROM trial_paid_ink_codes WHERE pass_id=${pass}),0)
  -COALESCE((SELECT SUM(r.quote) FROM trial_paid_ink_calls p JOIN trial_ink_receipts r ON r.call_id=p.call_id
    WHERE p.pass_id=${pass} AND r.settled=1),0))`;
export const paidHoldSql=`COALESCE((SELECT SUM(r.hold) FROM trial_paid_ink_calls p JOIN trial_ink_receipts r ON r.call_id=p.call_id),0)`;
export async function paidInkConfig(db){
  try{return await db.prepare('SELECT enabled,provider_cap FROM trial_paid_ink_config WHERE id=1').first()??null}
  catch{return null}
}
export async function redeemPaidInk(db,pass,code,now,newPass=false){
  const normalized=normalizeInkCode(code);
  if(!normalized)return null;
  const digest=await digestInkCode(normalized);
  const eligible=`EXISTS(SELECT 1 FROM trial_paid_ink_codes WHERE digest=? AND revoked=0 AND pass_id IS NULL)
    AND EXISTS(SELECT 1 FROM trial_paid_ink_config WHERE id=1 AND enabled=1 AND provider_cap>0)`;
  const update=db.prepare(`UPDATE trial_paid_ink_codes SET redeemed_at=?,pass_id=?
    WHERE digest=? AND revoked=0 AND pass_id IS NULL
      AND EXISTS(SELECT 1 FROM trial_passes WHERE id=? AND expires_at>?)
      AND EXISTS(SELECT 1 FROM trial_paid_ink_config WHERE id=1 AND enabled=1 AND provider_cap>0)
    RETURNING amount`).bind(now,pass,digest,pass,now);
  if(!newPass)return update.first();
  const create=db.prepare(`INSERT INTO trial_passes(id,created_at,expires_at) SELECT ?,?,? WHERE ${eligible}`)
    .bind(pass,now,now+30*86400000,digest);
  const tag=db.prepare('INSERT INTO trial_paid_ink_only_passes(pass_id) SELECT id FROM trial_passes WHERE id=?').bind(pass);
  const [, , receipt]=await db.batch([create,tag,update]);
  return receipt?.results?.[0]??null;
}

const recoveryDigest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('hqy-ink-recovery-v1:'+value))),x=>x.toString(16).padStart(2,'0')).join('');
export async function issueInkRecovery(db,pass,now){
  const key='HQYR'+Array.from(crypto.getRandomValues(new Uint8Array(20)),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();
  const stored=await db.prepare(`INSERT INTO trial_paid_ink_recoveries(pass_id,digest)
    SELECT p.id,? FROM trial_passes p WHERE p.id=? AND p.expires_at>? AND ${paidBalanceSql('p.id')}>0
    ON CONFLICT(pass_id) DO UPDATE SET digest=excluded.digest RETURNING pass_id`)
    .bind(await recoveryDigest(key),pass,now).first();
  return stored?key.match(/.{4}/g).join('-'):null;
}
export async function recoverInk(db,pass,code,now,newPass){
  const key=typeof code==='string'&&code.length<=65?code.trim().toUpperCase().replaceAll('-','').replace(/[\t\r\n ]/g,''):'';
  if(!/^HQYR[A-F0-9]{40}$/.test(key))return false;
  const hash=await recoveryDigest(key);
  // The condition is stable across both accounting moves: check pending calls by
  // the original immutable receipt owner, not by the movable paid wallet owner.
  const eligible=`(SELECT x.pass_id FROM trial_paid_ink_recoveries x WHERE x.digest=? AND x.pass_id<>?
    AND NOT EXISTS(SELECT 1 FROM trial_ink_receipts r JOIN trial_paid_ink_calls c ON c.call_id=r.call_id
      WHERE r.pass_id=x.pass_id AND r.settled=0 AND r.created_at>=? AND (r.quote>0 OR r.attempts='[]')
      AND NOT EXISTS(SELECT 1 FROM trial_ink_receipts d WHERE d.pass_id=r.pass_id AND d.action_id=r.action_id AND d.settled=1)))`;
  const auth=[hash,pass,now-600_000];
  const st=[];
  if(newPass){
    st.push(db.prepare(`INSERT INTO trial_passes(id,created_at,expires_at) SELECT ?,?,?
      WHERE ${eligible} IS NOT NULL`).bind(pass,now,now+30*86400000,...auth));
    st.push(db.prepare('INSERT INTO trial_paid_ink_only_passes(pass_id) SELECT id FROM trial_passes WHERE id=?').bind(pass));
  }
  const active=' AND EXISTS(SELECT 1 FROM trial_passes WHERE id=? AND expires_at>?)';
  st.push(db.prepare(`UPDATE trial_paid_ink_codes SET pass_id=? WHERE pass_id=${eligible}${active}`).bind(pass,...auth,pass,now));
  st.push(db.prepare(`UPDATE trial_paid_ink_calls SET pass_id=? WHERE pass_id=${eligible}${active}`).bind(pass,...auth,pass,now));
  st.push(db.prepare(`DELETE FROM trial_paid_ink_recoveries WHERE pass_id=${eligible}${active} RETURNING digest`).bind(...auth,pass,now));
  const result=await db.batch(st);
  return !!result.at(-1)?.results?.length;
}
