import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './life-scroll-fixture.mjs';

test('所有可选分支都在 2–4 场内独立闭合，落账参数只在本地',()=>{
  const {stories}=fixture();
  for(const [key,graph] of Object.entries(stories)){
    const visited=new Set();
    function walk(node,depth){
      assert.ok(depth<=4,key);
      const scene=graph.nodes[node];
      assert.ok(scene?.opening,key+' '+node);
      assert.ok(scene.choices.length>=2);
      visited.add(node);
      for(const option of scene.choices){
        assert.ok(option.label&&option.result&&Object.keys(option.effects).length);
        if(option.next)walk(option.next,depth+1);
        else assert.ok(depth>=2,key);
      }
    }
    walk('start',1);
    assert.equal(visited.size,Object.keys(graph.nodes).length,key);
  }
});

test('走遍每篇故事的全部选择组合，每场跨存档仍然只记一次真实结果',t=>{
  const {env,D,s,peer,maid,child,me,stories,advance,offer,perform}=fixture();
  maid();
  const quiet=JSON.stringify(s),pool=new Map();
  // 用各自发生过的事件排出每一篇。时令小事从连续四年安静宫历中采样。
  for(let i=0;i<32;i++){
    D.refresh(s);
    const r=D.available(s).at(-1);
    assert.ok(r,'旬号 '+s.turn);
    assert.equal(r.issued,s.turn);
    if(!pool.has(r.kind))pool.set(r.kind,JSON.stringify(s));
    while(r.status!=='done')perform(r);
    advance(3);
  }
  assert.equal(new Set(D.stories(s).map(r=>r.source)).size,32);
  function prepare(k){
    if(pool.has(k))return;
    for(const prop of Object.keys(s))delete s[prop];
    Object.assign(s,JSON.parse(quiet));
    switch(k){
      case 'gate':peer();break;
      case 'shelter':peer(30);break;
      case 'split':peer(68);break;
      case 'aftermath':
        peer();s.layoutResults=[{id:'layout-1',status:'failure',target:'赵妃',turn:s.turn}];break;
      case 'witness':
        peer();s.npcLife={currents:[{id:'c1',actor:'赵妃',closed:1,trail:[{heard:2,notice:'赵妃交印。',about:['赵妃']}]}]};break;
      case 'joint':
        peer(50).fear=90;s.protagonist.attributes.忌惮=60;
        s.factions=[{name:'东篱',leader:s.protagonist.name,player:true,members:['赵妃']}];
        s.palaceOffice={name:'份例核查',staffing:'自行裁定'};break;
      case 'office':s.palaceOffice={name:'份例核查'};break;
      case 'feast':
        peer();s.feastOffice={holder:me,last:{name:'中秋宴',host:me,lead:'赵妃',serial:120,credit:['赵妃']}};break;
      case 'heart':
      case 'vow':{
        s.bedchamber={log:[{kind:'me'}]};s.relationships.皇帝.value=35;
        if(k==='vow'){
          const r=offer('heart');perform(r);perform(r);perform(r);advance(3);
        }
        break;
      }
      case 'quarrel':s.emperor.memories=[{xun:'去年',text:'未赴约',type:'分歧',open:true}];break;
      case 'child':child();break;
      case 'first':child(1);break;
      case 'parting':child(13);break;
      case 'missed':child(5).growth={family:{missed:'talk',missedAt:1}};break;
      case 'receipt':peer();s.dialogueReceipts=[{npc:'赵妃',kind:'gift',stage:'done',text:'收到锦囊',turn:2}];break;
      case 'art':s.protagonist.skills.画=49;break;
      case 'rank':D.normalize(s);s.protagonist.rank='贵人';break;
      default:assert.fail('没有真实触发来源 '+k);
    }
    offer(k);pool.set(k,JSON.stringify(s));
  }
  let total=0;
  for(const [k,story] of Object.entries(stories)){
    prepare(k);
    function check(node,save){
      for(const [i,branch] of story.nodes[node].choices.entries()){
        let a=env.state=JSON.parse(save);
        D.normalize(a);D.refresh(a);
        const r=D.stories(a).at(-1);
        assert.equal(r.kind,k);
        assert.equal(r.node,node);
        const start=JSON.stringify([a.protagonist.points,a.rankProg,a.schemes,a.inventory]);
        const d=D.open(a,r);
        assert.ok(d,k+' '+node);
        if(k==='first')assert.equal(d.c.lines.some(x=>x.who==='npc'),false);
        const winner=D.decide(a,d,i);
        assert.ok(winner,k+' '+node+' '+i);
        assert.ok(a.npcs[r.who].memories.some(m=>m.text===winner.result));
        assert.equal(JSON.stringify([a.protagonist.points,a.rankProg,a.schemes,a.inventory]),start);
        const settled=JSON.stringify(a);
        assert.equal(D.decide(a,d,i),null);assert.equal(JSON.stringify(a),settled);
        if(branch.next)check(branch.next,settled);
        else{
          assert.equal(r.status,'done');assert.equal(D.open(a,r),null);
          total++;
        }
      }
    }
    check('start',pool.get(k));
    env.state=s;
  }
  t.diagnostic(pool.size+' 篇，共 '+total+' 条完整的分支路径');
});
