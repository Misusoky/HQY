import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('三种开局赏赐保留且只能领一次，所有志向可得相同结局',()=>{
  for(const id of ['fan','an','tong']){
    const {s,env,E,child,advance}=fixture();
    assert.equal(env.startMainLine(id),true);
    assert.ok(env.applyOpeningBuff(id));
    if(id==='fan'){assert.equal(s.protagonist.points,147);assert.equal(s.protagonist.attributes.忌惮,27)}
    if(id==='an')assert.equal(s.openingWoo.until,env.xunSerial(s.time)+2);
    if(id==='tong'){assert.equal(s.relationships.皇帝.value,30);assert.equal(s.emperor.intimacy,13)}
    const before=JSON.stringify(s);
    assert.equal(env.startMainLine('an'),false);
    assert.equal(env.applyOpeningBuff(id),'');
    assert.equal(JSON.stringify(s),before);
    assert.equal(E.available(s).length,0);
    advance(70);child();
    s.rankProg.heirAidSpent=1;
    s.relationships.皇帝.value=73;s.emperor.intimacy=70;
    s.bedchamber={log:[{kind:'me'}]};
    assert.deepEqual([...E.available(s)],['together','mother','quiet']);
    s.protagonist.rank='正一品皇后';
    assert.deepEqual([...E.available(s)],['phoenix','together','mother']);
    s.relationships.皇帝.value=-11;env.checkCourtStanding(s);
    assert.deepEqual([...E.available(s)],['cold']);assert.ok(!s.butterflyEnd);
    s.protagonist.attributes.忌惮=-1;env.checkCourtStanding(s);
    assert.equal(s.butterflyEnd.id,'poison');
    assert.equal(E.sealCard(s).title,'红颜早逝');
    assert.equal(E.available(s).length,0);
  }
});
