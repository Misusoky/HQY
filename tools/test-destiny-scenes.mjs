import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('同宫实录按分支改变关系并进入记忆，重开不重复；迁居、换人或退场后失效',()=>{
  const {s,D,peer,offer,perform}=fixture();peer();
  const r=offer('gate');
  assert.ok(D.unread(s));D.read(s);assert.ok(!D.unread(s));
  const d=D.open(s,r);assert.equal(D.open(s,r).c,d.c);
  assert.equal(perform(r,1).done,false);assert.equal(r.node,'stand');
  assert.equal(perform(r,1).done,true);
  assert.equal(s.relationships.赵妃.value,-4);
  assert.equal(s.npcs.赵妃.memories.length,2);
  assert.equal(s.chronicle.length,2);
  assert.equal(D.open(s,r),null);
  for(const change of [{residence:''},{dead:true},{realName:'赵婉'},{known:false},{status:'冷宫'}]){
    const f=fixture(),n=f.peer(),a=f.offer('gate'),before=f.D.open(f.s,a);
    Object.assign(n,change);
    assert.equal(f.D.decide(f.s,before,0),null);
    f.D.refresh(f.s);
    assert.equal(a.status,'closed');
    assert.equal(f.s.relationships.赵妃.value,4);
  }
});

test('间隔三旬排新卷，未开始可过期，已开篇保留；无玩家参与不改数值',()=>{
  const {s,D,maid,peer,child,advance,offer}=fixture();
  maid();peer();child(1);
  const r=offer('first');
  D.open(s,r);advance(2);D.refresh(s);
  assert.equal(D.stories(s).length,1);
  advance(1);const q=offer('gate');advance(3);offer('quarters');
  advance(6);D.refresh(s);
  assert.equal(r.status,'playing');assert.equal(q.status,'closed');
  assert.equal(s.protagonist.points,47);assert.equal(s.relationships.赵妃.value,4);
  assert.equal(s.chronicle.length,0);
});

test('当面立约才有帝王后话，和解必须指向仍未解的那一条记忆',()=>{
  for(const choice of [0,1]){
    const {s,D,advance,offer,perform}=fixture();
    s.relationships.皇帝.value=45;s.emperor.intimacy=32;
    s.emperor.memories.push({type:'共历',xun:'三月',text:'同赏杏花'});
    const r=offer('heart');perform(r);perform(r);perform(r,choice);
    assert.equal(r.status,'done');
    assert.ok(s.emperor.memories.some(m=>m.text===r.scenes.at(-1).result));
    advance(3);offer(choice?undefined:'vow');
    advance(3);
    const m={type:'误会',xun:'四月',text:'误会旧约的意思',open:true};s.emperor.memories.push(m);
    const q=offer('quarrel');perform(q);perform(q);
    assert.equal(m.open,false);
    assert.equal(s.emperor.memories.at(-1).type,'和解');
    assert.equal(D.current(s,{r:q,c:{node:'start'}}),false);
  }
});

test('母子相伴采用存档年龄、监护与失约记录，亲子来往每篇只计一次',()=>{
  const {s,D,child,offer,advance,perform}=fixture();
  const h=child(0);const r=offer('first');
  assert.equal(D.open(s,r).c.lines.some(x=>x.who==='npc'),false);
  perform(r);perform(r);assert.equal(h.growth.parentVisits,1);
  assert.equal(h.growth.family.memories.length,2);
  h.age=4;h.raisedBy='赵妃';advance(4);offer(undefined);
  h.raisedBy=s.protagonist.name;
  const q=offer('child');perform(q);
  h.raisedBy='赵妃';D.refresh(s);assert.equal(q.status,'closed');
  h.raisedBy=s.protagonist.name;h.growth.family.missed='play';h.growth.family.missedAt=s.turn;
  advance(4);const missed=offer('missed');perform(missed);perform(missed);
  assert.equal(h.growth.family.missed,undefined);assert.equal(h.growth.parentVisits,3);
  h.age=13;advance(3);offer('parting');
  h.dead=true;D.refresh(s);assert.equal(D.available(s).length,0);
});

test('病中暂搁，病愈后接回本场；身份未换的晋位沿用存档当前称谓',()=>{
  const {D,s,child,offer,perform}=fixture();
  const h=child(),r=offer('child'),d=D.open(s,r);
  h.health='卧床';D.refresh(s);
  assert.equal(D.playable(s,r),false);assert.equal(D.decide(s,d,0),null);
  h.health='康健';D.refresh(s);
  assert.equal(D.open(s,r).c,d.c);perform(r);
  s.npcs[h.name].lifeArc={dead:true};D.refresh(s);
  assert.equal(r.status,'closed');assert.equal(D.children(s).length,0);
  const f=fixture(),n=f.peer(),q=f.offer('gate');
  f.perform(q);
  n.rank='贵妃';assert.ok(f.D.playable(f.s,q));
  f.perform(q);
  assert.equal(q.scenes[1].speaker,f.env.npcLifeName('赵妃',f.s));
  assert.equal(q.scenes[0].speaker,'赵妃');
});
