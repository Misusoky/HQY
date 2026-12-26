import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('结局确认前重算，身孕、同阶、失去共历、帝已故或冷宫状态均不误判',()=>{
  const {s,D,E,child,top,advance,env}=fixture();
  advance(70);D.refresh(s);s.pregnancy={confirmed:true};s.rankProg.heirAidSpent=1;
  s.protagonist.rank=top;s.topGrant={name:'宸贵妃',office:''};s.courtTable={};
  s.relationships.皇帝.value=90;s.emperor.intimacy=70;
  assert.deepEqual([...E.available(s)],['quiet']);
  s.protagonist.rank='皇后';assert.ok(!E.eligible(s,'phoenix'));
  s.topGrant.office='中宫';s.bedchamber={log:[{kind:'me'}]};
  assert.ok(E.eligible(s,'phoenix'));assert.ok(E.eligible(s,'together'));
  E.read(s);assert.ok(!E.unread(s));
  s.emperor.memories.push({type:'误会',text:'旧约',open:true});
  E.sync(s);assert.ok(!E.eligible(s,'together'));
  s.emperor.memories[0].open=false;assert.ok(E.unread(s));
  s.npcs.皇帝.alive=false;assert.ok(!E.eligible(s,'together'));
  const h=child();assert.ok(E.eligible(s,'mother'));
  h.alive=false;assert.ok(!E.eligible(s,'mother'));
  s.protagonist.alive=false;env.checkCourtStanding(s);
  assert.equal(s.butterflyEnd.id,'passed');assert.ok(!E.eligible(s,'phoenix'));
});

test('快进和非元年入宫按实历记年，落幕卡只引用已演出的结果并在读档后固定',()=>{
  const {s,E,peer,perform,offer,env}=fixture();peer();
  const r=offer('gate');perform(r);perform(r);
  s.turn=36;s.time={year:11,era:'嘉平',month:4,xun:'下旬',fastMonth:true};
  s.paceTrail=[{turn:1,serial:env.xunSerial(s.time)-70,step:2}];
  assert.equal(E.tenure(s),'3年');
  assert.equal(E.eligible(s,'quiet'),true);
  s.butterflyEnd={id:'quiet',turn:36};
  const card=E.sealCard(s);
  assert.equal(card.name,'陆青蘅');assert.equal(card.rank,'答应');assert.equal(card.years,3);
  assert.ok(card.biography.includes(r.scenes.at(-1).result));assert.ok(card.biography.includes('赵妃'));
  assert.ok(card.achievements.some(x=>x.includes('绘卷')));
  const saved=JSON.parse(JSON.stringify(s));saved.protagonist.name='后改姓名';
  assert.equal(JSON.stringify(E.sealCard(saved)),JSON.stringify(card));
});

test('孩子的成长、来往与亲密度取同一人，夭折与幼年不误记为教养有成',()=>{
  const {s,E,child}=fixture();
  const h=child(2);
  h.growth={parentVisits:3};h.依赖=60;h.学识=65;
  assert.equal(E.eligible(s,'mother'),false);
  h.age=3;h.学识=59;
  const other={...h,name:'昭儿',id:'h2',学识:87,依赖:50};
  s.heirs.push(other);
  assert.equal(E.eligible(s,'mother'),false);
  other.依赖=60;other.growth={parentVisits:2};
  assert.equal(E.eligible(s,'mother'),false);
  other.growth.parentVisits++;
  assert.equal(E.eligible(s,'mother'),true);
  other.dead=true;
  assert.equal(E.eligible(s,'mother'),false);
  h.礼仪=60;
  assert.equal(E.eligible(s,'mother'),true);
  s.butterflyEnd={id:'mother'};
  const card=E.sealCard(s);
  assert.match(card.biography,/琬儿.*仪度/);assert.doesNotMatch(card.biography,/昭儿/);
  assert.ok(card.achievements.some(x=>x.includes('礼仪有成')));
});

test('结局实历与数值都在临界值当旬开放，旧志向圆满不改变判定',()=>{
  const {s,E,advance,me}=fixture();
  s.mainLine={id:'an',finished:true};
  s.relationships.皇帝.value=60;s.emperor.intimacy=70;
  s.emperor.memories=[{type:'共历',text:'同游'}];
  advance(45);
  assert.deepEqual([...E.available(s)],[]);
  advance(1);assert.deepEqual([...E.available(s)],['together']);
  s.relationships.皇帝.value=59;assert.equal(E.eligible(s,'together'),false);
  s.relationships.皇帝.value=60;s.emperor.intimacy=69;
  advance(23);assert.deepEqual([...E.available(s)],[]);
  advance(1);assert.deepEqual([...E.available(s)],['quiet']);
  s.feastOffice={holder:me};assert.equal(E.eligible(s,'quiet'),false);
  delete s.feastOffice;s.palaceOffice={name:'核查'};assert.equal(E.eligible(s,'quiet'),false);
});

test('起居簿和近事滚动后，已定稿的相处仍能作证，换人后不能继承',()=>{
  const {s,E,advance,offer,perform}=fixture();
  advance(50);s.relationships.皇帝.value=70;s.emperor.intimacy=80;
  s.bedchamber={log:[{kind:'me'}]};
  const r=offer('heart');perform(r,1);perform(r);
  s.bedchamber.log=[];s.emperor.memories=[];
  assert.equal(E.eligible(s,'together'),true);
  s.world.emperor.name='新君';s.npcs.皇帝.realName='新君';
  assert.equal(E.eligible(s,'together'),false);
});

test('旧档已经落幕的终章仍能制卡，保存后不按新规则另选结局',()=>{
  for(const [id,label] of Object.entries({an:'长乐岁安',fan:'翻手为云',tong:'白首同心',regicide:'弑君',poison:'红颜早逝'})){
    const {s,E}=fixture();
    s.mainLine={id:'fan',finished:true};s.butterflyEnd={id,awake:true};
    const card=E.sealCard(s);
    assert.equal(card.title,label);
    assert.ok(card.achievements.includes('旧愿圆满'));
    assert.equal(E.available(s).length,0);
    assert.equal(s.butterflyEnd.id,id);
    assert.equal(E.sealCard(s),card);
  }
});
