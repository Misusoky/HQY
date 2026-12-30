import {demoCodeSet} from './dev-ink-code-list.mjs';
const checks=new WeakMap();
const DEMO_TTL=3*86400000;
// Grant policy begins at 2027-01-01 Beijing time. A claim expires at the next
// Beijing midnight; prior automatic daily credit expires the same way.
export const REWARD_START=Date.parse('2027-01-01T00:00:00+08:00');
export const REWARD_AMOUNT=200_000, LEGACY_DAILY=1_000_000;
export const dailyGrantSql=(id,day)=>`CASE WHEN (${day})<${REWARD_START} THEN ${LEGACY_DAILY}
 ELSE COALESCE((SELECT amount FROM dev_ink_daily_claims WHERE pass_id=${id} AND day=${day}),0) END`;
export const freeSpentSql=(id,day)=>`COALESCE((SELECT SUM(c.charge-COALESCE(d.amount,0))
 FROM dev_ink_calls c LEFT JOIN dev_ink_code_debits d ON d.bill_id=c.id
 WHERE c.pass_id=${id} AND c.created_at>=${day} AND c.created_at<(${day})+86400000
 AND c.outcome IN ('billed','generated')),0)`;
export const freeBalanceSql=(id,day)=>`MAX(0,(${dailyGrantSql(id,day)})-${freeSpentSql(id,day)})`;

const schema=[
 `CREATE TABLE IF NOT EXISTS dev_ink_redemption_sessions(pass_id TEXT PRIMARY KEY NOT NULL REFERENCES dev_ink_passes(id))`,
 `CREATE TABLE IF NOT EXISTS dev_ink_code_redemptions(
   digest TEXT PRIMARY KEY NOT NULL,pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),
   redeemed_at INTEGER NOT NULL,amount INTEGER NOT NULL CHECK(amount=1000000))`,
 `CREATE INDEX IF NOT EXISTS dev_ink_code_redemptions_pass ON dev_ink_code_redemptions(pass_id)`,
 `CREATE TABLE IF NOT EXISTS dev_ink_code_debits(
   bill_id TEXT PRIMARY KEY NOT NULL REFERENCES dev_ink_calls(id),
   pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),amount INTEGER NOT NULL CHECK(amount>0))`,
 `CREATE INDEX IF NOT EXISTS dev_ink_code_debits_pass ON dev_ink_code_debits(pass_id)`,
 `CREATE TABLE IF NOT EXISTS dev_ink_daily_claims(
   pass_id TEXT NOT NULL REFERENCES dev_ink_passes(id),day INTEGER NOT NULL,
   amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 200000),
   PRIMARY KEY(pass_id,day))`,
];
const legacyTrigger=`CREATE TRIGGER IF NOT EXISTS dev_ink_code_debit_after_bill AFTER INSERT ON dev_ink_calls WHEN NEW.outcome='billed'
   AND EXISTS(SELECT 1 FROM dev_ink_code_redemptions WHERE pass_id=NEW.pass_id)
   BEGIN INSERT INTO dev_ink_code_debits(bill_id,pass_id,amount)
     SELECT NEW.id,NEW.pass_id,amt FROM (SELECT MAX(0,NEW.charge-MAX(0,1000000-COALESCE(
       (SELECT SUM(c.charge-COALESCE(d.amount,0)) FROM dev_ink_calls c
        LEFT JOIN dev_ink_code_debits d ON d.bill_id=c.id
        WHERE c.id<>NEW.id AND c.pass_id=NEW.pass_id AND c.outcome IN('billed','generated')
        AND c.created_at>=NEW.created_at-((NEW.created_at+28800000)%86400000)),0))) AS amt)
     WHERE amt>0; END`;
const rewardSchema=[
 // Replace the old automatic-1000 trigger in one D1 transaction. The
 // :p bill suffix denotes a paid-only debit (free provider fund unavailable).
 'DROP TRIGGER IF EXISTS dev_ink_code_debit_after_bill',
 `CREATE TRIGGER IF NOT EXISTS dev_ink_code_debit_after_bill AFTER INSERT ON dev_ink_calls WHEN NEW.outcome='billed'
   AND EXISTS(SELECT 1 FROM dev_ink_code_redemptions WHERE pass_id=NEW.pass_id)
   BEGIN INSERT INTO dev_ink_code_debits(bill_id,pass_id,amount)
     SELECT NEW.id,NEW.pass_id,amt FROM (
       SELECT CASE WHEN NEW.id GLOB 'bill:*:p' THEN NEW.charge ELSE
         MAX(0,NEW.charge-MAX(0,(${dailyGrantSql('NEW.pass_id','NEW.created_at-((NEW.created_at+28800000)%86400000)')})-COALESCE(
           (SELECT SUM(c.charge-COALESCE(d.amount,0)) FROM dev_ink_calls c
            LEFT JOIN dev_ink_code_debits d ON d.bill_id=c.id
            WHERE c.id<>NEW.id AND c.pass_id=NEW.pass_id AND c.outcome IN('billed','generated')
            AND c.created_at>=NEW.created_at-((NEW.created_at+28800000)%86400000)
            AND c.created_at<NEW.created_at-((NEW.created_at+28800000)%86400000)+86400000),0))) END AS amt)
     WHERE amt>0; END`
];
export function ensureDevInkCodes(db,rewardPolicy=false){
  // Before midnight only create missing tables and the existing legacy
  // trigger. The first post-cutover request atomically replaces the trigger.
  let byPolicy=checks.get(db);
  if(!byPolicy){byPolicy=new Map();checks.set(db,byPolicy)}
  if(byPolicy.has(rewardPolicy))return byPolicy.get(rewardPolicy);
  const statements=[...schema,...(rewardPolicy?rewardSchema:[legacyTrigger])];
  const result=(async()=>{try{
    // D1 batch is transactional. Sequential mode is used only by the
    // repository's isolated single-connection SQLite fixtures.
    if(db.batch)await db.batch(statements.map(sql=>db.prepare(sql).bind()));
    else for(const sql of statements)await db.prepare(sql).bind().run();
    return true;
  }catch{byPolicy.delete(rewardPolicy);return false}})();
  byPolicy.set(rewardPolicy,result);return result;
}
export const demoBalanceSql=id=>`MAX(0,COALESCE((SELECT SUM(amount) FROM dev_ink_code_redemptions WHERE pass_id=${id}),0)
  -COALESCE((SELECT SUM(amount) FROM dev_ink_code_debits WHERE pass_id=${id}),0))`;
const shortAlphabet='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
function canonicalDevInk(input){
 const code=typeof input==='string'&&input.length<=60?input.trim().toUpperCase().replaceAll('-',''):'';
 if(/^HQYDEV[A-F0-9]{32}$/.test(code))return code;
 if(code.length!==26)return '';
 let out='',carry=0,bits=0;
 for(const char of code){
   const value=shortAlphabet.indexOf(char);
   if(value<0)return '';
   carry=(carry<<5)|value;
   bits+=5;
   if(bits>=8){
     bits-=8;
     out+=(carry>>bits).toString(16).padStart(2,'0');
     carry&=(1<<bits)-1;
   }
 }
 return out.length===32&&carry===0?'HQYDEV'+out.toUpperCase():'';
}
export async function redeemDevInk(db,id,input,now){
 const code=canonicalDevInk(input);
 if(!code)return {invalid:true};
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hqy-dev-redeem-v1:'+code)));
 const hash=Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
 if(!demoCodeSet.has(hash))return {invalid:true};
 const pass=id?await db.prepare('SELECT id FROM dev_ink_passes WHERE id=? AND expires_at>?').bind(id,now).first():null;
 const token=pass?null:(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
 const target=pass?.id??Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),v=>v.toString(16).padStart(2,'0')).join('');
 const apply=db.prepare(`INSERT INTO dev_ink_code_redemptions(digest,pass_id,redeemed_at,amount)
   SELECT ?,id,?,1000000 FROM dev_ink_passes WHERE id=? AND expires_at>?
   ON CONFLICT(digest) DO NOTHING RETURNING amount`).bind(hash,now,target,now);
 if(token){
   const session=db.prepare(`INSERT INTO dev_ink_passes(id,expires_at) SELECT ?,?
     WHERE NOT EXISTS(SELECT 1 FROM dev_ink_code_redemptions WHERE digest=?)`).bind(target,now+DEMO_TTL,hash);
   const isolate=db.prepare('INSERT INTO dev_ink_redemption_sessions(pass_id) SELECT id FROM dev_ink_passes WHERE id=?').bind(target);
   const [,,receipt]=await db.batch([session,isolate,apply]);
   if(receipt?.results?.[0])return {amount:receipt.results[0].amount,token};
 }else{
   const changed=await apply.first();if(changed)return {amount:changed.amount};
 }
 return {used:true};
}
