import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('未查明递状人不排戏，回执、份例与主动布局同一案号最多带出一份余波',()=>{
  const {s,D,peer,advance,offer,perform}=fixture();
  const n=peer();delete n.residence;
  const response={id:'案17',who:'赵妃',done:true,response:{identified:false},receipt:{id:'案17',title:'反制成功',status:'success',roll:72}};
  s.schemes.push(response);
  D.refresh(s);assert.equal(D.available(s).length,0);
  response.response.identified=true;
  const r=offer('aftermath');
  assert.match(r.cause,/赵妃/);
  const original=JSON.stringify(response);
  perform(r);perform(r);
  assert.equal(JSON.stringify(s.schemes[0]),original);
  s.layoutResults=[{id:'案17',target:'赵妃',status:'success',turn:s.turn,summary:'旧案'}];
  s.schemes.push({id:'案17',who:'赵妃',done:true,supply:{disposition:'peace'}});
  advance(10);D.refresh(s);
  assert.equal(D.stories(s).length,1);assert.equal(s.protagonist.points,47);
});

test('只用已经听到且点名当事人的六宫公报，未公开案情、隐匿身份和重审不能入戏',()=>{
  const {s,D,peer,offer}=fixture();delete peer().residence;
  const last={notice:'印已交还，赵妃不再经手。',about:['赵妃'],fact:'背后有人动过手脚。'};
  const stream={id:'free-1',actor:'暗中人',victim:'赵妃',trail:[last],closed:1};
  s.npcLife={currents:[stream]};
  D.refresh(s);assert.equal(D.available(s).length,0);
  last.heard=0;const r=offer('witness');
  assert.ok(r.cause.includes('印已交还'));assert.doesNotMatch(JSON.stringify(r),/暗中人|手脚/);
  const d=D.open(s,r);stream.reopened=true;
  assert.equal(D.decide(s,d,0),null);
});

test('回应案拥有独立案号时也沿原布局去重，借势不泄露幕后人',()=>{
  for(const previous of [false,true]){
    const {s,D,peer,offer,perform,advance}=fixture();delete peer().residence;
    s.layoutResults=[{id:'original',target:'赵妃',status:'success',turn:2,backer:'隐名宫人'}];
    if(previous){const r=offer('aftermath');perform(r);perform(r);advance(10)}
    const sc={id:'counter',who:'赵妃',done:true,receipt:{title:'已裁决',status:'failure'},
      response:{identified:false,source:{id:'original',ref:'layout:original',type:'借势',origin:'隐名宫人'}}};
    s.schemes.push(sc);
    D.refresh(s);assert.equal(D.available(s).length,0);
    sc.response.identified=true;D.refresh(s);
    assert.equal(D.stories(s).length,1);
    assert.ok(!JSON.stringify(D.stories(s)).includes('隐名宫人'));
    assert.ok(s.lifeScroll.used.includes(JSON.stringify(['case','original'])));
    if(!previous){
      const a=D.available(s)[0];
      assert.equal(a.caseId,'counter');perform(a);perform(a);
      s.schemes=[];advance(12);D.normalize(s);D.refresh(s);assert.equal(D.stories(s).length,1);
    }
  }
});

test('排入目录后撤状、重开旧案或撤销辨认，续读前再次核对原案',()=>{
  for(const change of [x=>x.receipt.status='withdrawn',x=>x.response.identified=false,x=>x.done=false]){
    const {s,D,peer,offer}=fixture();delete peer().residence;
    const sc={id:'状1',who:'赵妃',done:true,response:{identified:true},receipt:{status:'failure'}};
    s.schemes.push(sc);
    const r=offer('aftermath'),d=D.open(s,r);
    change(sc);
    assert.equal(D.decide(s,d,1),null);
    D.refresh(s);assert.equal(r.status,'closed');assert.equal(D.available(s).length,0);
    assert.equal(s.chronicle.length,0);assert.equal(s.relationships.赵妃.value,4);
  }
});
