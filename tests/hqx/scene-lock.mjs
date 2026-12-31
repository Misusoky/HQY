// Natural play records from two distinct openings, stopped after the attire
// bonus moved the relationship from 29 to 30. Neither contains an invalid move.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sandbox} from './harness.mjs';
import {drive} from './driver.mjs';

for(const [file,story] of [['attire-crossing-loom','visit.loom.early'],['attire-crossing-opera','visit.opera.early']]){
  const text=readFileSync(new URL('./fixtures/'+file+'.json',import.meta.url),'utf8');
  for(const i of [0,1]){
    const t=sandbox('Archive,Stories,eligible,shownOptions,affinity,present');
    t.Archive.resume(text);
    const s=t.s,q=s.scene,id=q.actor,def=t.Stories.get(story);
    assert.equal(q.story,story);assert.equal(q.step,'pick');assert.equal(s.turn,26);
    assert.equal(t.affinity(id),30);assert.equal(s.recent['dress/'+id],s.turn);
    assert(!t.eligible(def,s,id),'未来同类场景仍不得再以旧关系开场');
    assert.throws(()=>t.present(def,'visit',id),'不允许新开启已经不满足条件的场景');
    const before=t.Archive.exportText(),rev=t.s.rev;
    assert.throws(()=>t.Archive.play('choose',[99],rev));
    assert.equal(t.Archive.exportText(),before);assert.equal(t.s.rev,rev);
    assert(t.shownOptions().some(o=>o.i===i));
    t.Archive.play('choose',[i],rev);
    const completed=t.s;
    assert.equal(completed.events[story].choice,i);assert.equal(completed.events[story].count,1);
    assert.equal(completed.scene.step,'reply');
    const saved=t.Archive.exportText();
    assert.throws(()=>t.Archive.play('choose',[i],completed.rev));
    assert.equal(t.Archive.exportText(),saved);
    assert.deepEqual(t.Archive.rebuilt(saved).session.events,completed.events);
    t.Archive.resume(saved);
    while(t.s.scene&&t.s.scene.step!=='menu')t.Archive.play('page',[],t.s.rev);
    assert.equal(t.s.scene.step,'menu');
    t.Archive.play('leave',[],t.s.rev);
    assert(!t.s.scene);assert.equal(t.s.events[story].count,1);
    t.Archive.resume(t.Archive.exportText());assert.equal(t.s.events[story].count,1);
    console.log(file, '选项'+i,'可结算、重放及退出，原有开场条件仍有效');
  }
}
