import {direct} from './main.mjs';
import {strict as assert} from 'node:assert';
import {sandbox,example} from './harness.mjs';
import {familyTest} from './family.mjs';
import {loveTest} from './romance.mjs';
import {splitCase} from './cases.mjs';
export function archiveTest(){
 const records=new Map([['hqy.saves','请保持原样']]),touched=new Set();
 let fail=false;
 const localStorage={
  setItem(k,v){touched.add(k);if(fail)throw Error('not enough space');records.set(k,v)},
  getItem(k){touched.add(k);return records.get(k)??null}
 };
 const t=sandbox('Archive,epoch:()=>runEpoch,shownOptions,LifeEndings,miniCard,marketHash',{localStorage}),a=t.Archive;
 const d=(command,...args)=>a.play(command,args);
 a.start(5,example);
 const midnight=a.exportText();d('page');a.save(1);d('page');assert(t.s.scene.step==='pick');
 d('choose',0);assert(t.s.scene.step==='reply');
 const choice=a.exportText(),n=t.s.random;
 a.home();a.load(0);
 assert(t.s.scene.step==='reply');assert.equal(a.exportText(),choice);
 assert.throws(()=>d('choose',0));assert.equal(t.s.random,n);
 assert.equal(a.exportText(),choice);
 a.load(1);assert.equal(t.s.scene.cursor,1);d('page');d('choose',0);d('page');
 const before=t.s,expected=a.exportText();fail=true;
 assert.throws(()=>d('allowance'));assert.equal(t.s,before);assert.equal(a.exportText(),expected);
 assert.throws(()=>a.save(1));assert.equal(a.slot(1).cursor,1);
 fail=false;d('allowance');const silver=t.s.protagonist.silver;
 assert.throws(()=>d('allowance'));assert.equal(t.s.protagonist.silver,silver);
 d('train','书');
 const board=a.exportText(),card=t.miniCard('书',['a','b','c']),rev=t.s.rev,key=t.s.mini.id;
 d('settleMini',key,1);const study=a.exportText();
 a.resume(board);
 assert.equal(t.miniCard('书',['a','b','c']),card);assert.equal(t.s.rev,rev);
 d('settleMini',key,1);assert.equal(a.exportText(),study);
 assert.throws(()=>d('settleMini',key,1));
 assert.throws(()=>a.resume('{"game":"红墙引"}'));assert.equal(study,a.exportText());
 assert.throws(()=>a.resume(board.slice(0,-5)));
 // 即使文件完整性标记被重新生成，仍不能跳过领用、同意和资格判断。
 for(const [idx,row] of [[1,['ending','phoenix']],[2,['nightDecision','shared']],[5,['allowance']],[4,['choose',1]],[1,['__proto__']],[1,['go','constructor']],[1,['other',{silver:999}]]]){
   const body=a.parse(board);body.moves[idx]=row;
   assert.throws(()=>a.resume(JSON.stringify({...body,checksum:t.marketHash(JSON.stringify(body))})));
   assert.equal(a.exportText(),study);
 }
 const epoch=t.epoch();
 a.resume(midnight);assert.throws(()=>a.play('page',[],0,epoch));
 const auto=records.get(a.prefix+'auto');
 records.set(a.prefix+'auto',choice);
 assert.throws(()=>d('page'));assert.equal(records.get(a.prefix+'auto'),choice);records.set(a.prefix+'auto',auto);
 const g=familyTest(true);
 const test=a.encode(g.s,g.history);
 const started=Date.now();
 a.resume(test);const elapsed=Date.now()-started;
 assert.equal(t.s.random,g.s.random);assert.deepEqual(t.s.heirs,g.s.heirs);
 assert.deepEqual(t.s.cases,g.s.cases);assert.deepEqual(t.s.npcLife.bonds,g.s.npcLife.bonds);
 assert.deepEqual(t.s.inventory,g.s.inventory);assert.deepEqual(t.s.events,g.s.events);
 const lover=loveTest(5,'vow',true);
 a.resume(a.encode(lover.s,lover.history));assert(t.LifeEndings.available(t.s).includes('vow'));
 d('ending','vow');const ending=structuredClone(t.s.butterflyEnd.card);a.save(3);a.home();a.load(3);
 assert.deepEqual(t.s.butterflyEnd.card,ending);assert.throws(()=>d('rest'));assert(a.catalog().ends.includes('vow'));
 const c=splitCase();a.start(c.seed,example);
 for(const row of c.archive)d(...row);
 assert.equal(t.s.turn,c.at);
 const caseText=a.exportText(),waiting=structuredClone(t.s.cases);
 a.home();a.resume(caseText);assert.deepEqual(t.s.cases,waiting);
 assert([...touched].every(k=>k.startsWith(a.prefix)));assert.equal(records.get('hqy.saves'),'请保持原样');
 return {replayed:g.s.turn,moves:g.history.length,characters:test.length,elapsed,used:[...touched]};
}
if(direct(import.meta.url))console.log(archiveTest());
