import {readFileSync} from 'node:fs';
import {sandbox} from './harness.mjs';
import {drive} from './driver.mjs';
import assert from 'node:assert/strict';
for(const file of ['07-私下交涉','08-伪造凭据','09-具名告发']){
 const text=readFileSync(new URL('../../验收存档/04-暗流与审案/'+file+'.json',import.meta.url),'utf8');
 const t=sandbox('Archive,shownOptions,Stories,marketHash,allowanceDue,chamberCurrent,chamberOffer'),a=t.Archive;
 a.resume(text);
 const start=t.s.rev,id=t.s.plans[0].id;
 assert.equal(t.s.numericAt,start);
 const g=drive(t),p=t.s.plans[0];
 assert(!p.numeric);
 g.d('launch',id,'send');
 while(g.s.turn<p.due)g.next();
 const saved=a.encode(t.s,[...JSON.parse(text).moves,...g.history]);
 const b=JSON.parse(saved);
 assert.equal(b.numericAt,start);
 const rebuilt=a.rebuilt(saved).session;
 assert.equal(rebuilt.random,t.s.random);
 assert.deepEqual(rebuilt.plans,t.s.plans);
 assert.equal(rebuilt.plans[0].status,'得手');
 console.log(file,start,rebuilt.plans[0].result);
 delete b.checksum;b.numericAt=b.moves.length+1;
 assert.throws(()=>a.rebuilt(JSON.stringify({...b,checksum:t.marketHash(JSON.stringify(b))})),/启用记录/);
}
