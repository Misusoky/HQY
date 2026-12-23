import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const file=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('tariff migration preserves historical receipts, player and provider balances, and supports larger quotes',()=>{
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON;');
 for(const p of ['../docs/trial-schema.sql','./trial-pool-totals.sql','./trial-call-billing.sql','./trial-pool-reconcile.sql'])db.exec(file(p));
 db.exec(file('./trial-ink-migration.sql').replace('quote>=0','quote BETWEEN 0 AND 24000').replace(",\n  reserved INTEGER NOT NULL DEFAULT 24000 CHECK (reserved>=0)",''));
 db.exec(file('./trial-balance-index.sql'));
 db.exec(file('./trial-paid-ink.sql').replace('reserved>0','reserved BETWEEN 1 AND 24000'));
 db.exec("INSERT INTO trial_passes VALUES('p',0,1000000)");
 const insert=db.prepare('INSERT INTO trial_calls VALUES(?,?,?,?)');
 const receipt=db.prepare('INSERT INTO trial_ink_receipts VALUES(?,?,?,?,?,?,?,?)');
 for(const [id,quote,hold,settled,attempts] of [['old',1000,700,1,'[{}]'],['pending',2000,4000,0,'[{}]'],['active',0,15000,0,'[]']]){
   insert.run(id,'p',settled?quote:0,20);receipt.run(id,'p',id,20,quote,hold,settled,attempts);
 }
 db.prepare("INSERT INTO trial_paid_ink_calls VALUES('old','p',24000)").run();
 const cols='rowid,call_id,pass_id,action_id,created_at,quote,hold,settled,attempts';
 const snap=()=>({rows:db.prepare('SELECT '+cols+' FROM trial_ink_receipts ORDER BY rowid').all(),paid:db.prepare('SELECT * FROM trial_paid_ink_calls').all(),calls:db.prepare('SELECT * FROM trial_calls').all(),adjustment:db.prepare('SELECT adjustment FROM trial_ink_pool').get(),pool:db.prepare('SELECT cost FROM trial_pool_totals').get()});
 const before=snap();
 db.exec('BEGIN');db.exec(file('./trial-ink-tariff-v5.sql'));db.exec('COMMIT');
 assert.deepEqual(snap(),before);assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
 assert.equal(db.prepare("SELECT reserved FROM trial_ink_receipts WHERE call_id='active'").get().reserved,24000);
 assert.equal(db.prepare("SELECT reserved FROM trial_ink_receipts WHERE call_id='pending'").get().reserved,2000);
 const indexNames=db.prepare("SELECT name FROM sqlite_schema WHERE type='index' AND tbl_name='trial_ink_receipts'").all().map(r=>r.name);
 for(const name of ['trial_ink_pending_by_pass_date','trial_ink_settled_action','trial_ink_interrupted','trial_ink_action'])assert.ok(indexNames.includes(name));
 insert.run('new','p',0,21);
 db.prepare("INSERT INTO trial_paid_ink_calls VALUES('new','p',100000)").run();
 db.prepare("INSERT INTO trial_ink_receipts(call_id,pass_id,action_id,created_at,quote,hold,settled,attempts,reserved) VALUES('new','p','new',21,90000,50000,0,'[{}]',90000)").run();
 db.prepare("UPDATE trial_ink_receipts SET settled=1 WHERE call_id='new'").run();
 assert.equal(db.prepare("SELECT cost FROM trial_calls WHERE id='new'").get().cost,90000);
 const after=snap();assert.equal(after.adjustment.adjustment+after.pool.cost,before.adjustment.adjustment+before.pool.cost+50000);
});
