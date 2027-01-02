// 长档资料超限：人物对话/求见/每旬铺陈三条路超限时自动精简重发，不卡死；
// 增长项副本设上限；一档仍超叠二档。fetch 按小红书 12000 字硬闸模拟，超限抛 capacity 且不发送。
import test from 'node:test';
import assert from 'node:assert/strict';
import {world,BASE_SETUP} from './prompt-audit/harness.mjs';

const LIMIT=12000;
const size=msgs=>msgs.reduce((n,m)=>n+String(m.content).length,0);

function setupLong(){
  const w=world();
  w.run(BASE_SETUP);
  w.run(`
    saveSettings({...loadSettings(),apiKey:'sk-test',baseUrl:'https://mock.local/v1',model:'mock',stream:false});
    state.turn=82;state.time={year:3,month:4,xun:'下旬'};
    state.protagonist.silver=64;state.protagonist.points=102;
    state.relationships={...state.relationships,方嫔:{type:'好感',value:44},皇帝:{type:'宠爱',value:50}};
    // 第82旬量级：剧情账、待办、已确认事实、把柄都堆满
    state.plots=Array.from({length:40},(_,i)=>({id:'pl'+i,title:'长档剧情账第'+i+'件',stage:'进行中',
      who:i%3?'沈美人':'方嫔',line:'支线',latest:200+i*3,
      note:'前情细节'.repeat(30)+'第'+i+'件的来龙去脉与各方说法都要记清。',
      next:'下一步安排'.repeat(10)+'第'+i+'件',tie:'所系之人第'+i+'位'}));
    state.plots.push({id:'pl-due',title:'临期要兑现的约定',stage:'进行中',who:'方嫔',line:'支线',
      latest:xunSerial(state.time)+1,note:'临期全文必须保留。',next:'当面兑现',tie:'方嫔'});
    state.pending=[
      ...Array.from({length:30},(_,i)=>({id:'pd'+i,text:'在办待办第'+i+'件',who:'方嫔',
        work:{who:'抱琴',note:'进展记录'.repeat(20)+'第'+i+'件',next:'等回话'.repeat(10),due:120+i}})),
      {id:'pd-far',text:'远期许诺送玉簪',who:'沈美人',dialogueGift:{npc:'沈美人',direction:'give',item:'玉簪'},
        work:{who:'沈美人',note:'远期',next:'到期再送',due:200}},
      {id:'pd-due',text:'临期许诺送香囊',who:'方嫔',dialogueGift:{npc:'方嫔',direction:'give',item:'香囊'},
        work:{who:'方嫔',note:'临期',next:'当面送到',due:83}},
    ];
    state.recentConfirmedFacts=Array.from({length:30},(_,i)=>'已确认事实第'+i+'条：某旬发生的事，细节'.repeat(3));
    state.secrets=Array.from({length:20},(_,i)=>({id:'sec'+i,who:'方嫔',kind:'旧事',
      text:'把柄原文第'+i+'条'.repeat(8),learned:true,used:false}));
    state.chronicle=Array.from({length:40},(_,i)=>({time:'第'+(40+i)+'旬',text:'大事记第'+i+'条，晋位与往来。'.repeat(4)}));
    for(let i=0;i<30;i++)state.npcs['妃嫔'+i]={name:'妃嫔'+i,rank:'美人',known:true,
      profile:{traits:['谨慎'],biography:['生平细节'.repeat(20)],recent:['近况'.repeat(20)]},memories:[]};
    history=Array.from({length:60},(_,i)=>({turn:i+20,focus:'往来',choice:'应对',
      log:'第'+(i+20)+'旬记录'.repeat(10),narrative:'叙述'.repeat(60)}));
    sceneCtx=null;phase='FOCUS_SELECT';
  `);
  return w;
}

function installGate(ctx,sent){
  ctx.fetch=async(_url,init)=>{
    const body=JSON.parse(init.body);
    sent.push(body.messages);
    if(body.messages.length>40||size(body.messages)>LIMIT)
      throw Object.assign(new Error('存档里的剧情和待办账目太厚，这一轮资料自动精简后还是超过小红书 AI 的上限，没能发出去。请先备份存档，再把这个情况反馈给作者。'),{capacity:true});
    return {ok:true,status:200,headers:{get:()=>'application/json'},
      text:async()=>JSON.stringify({choices:[{message:{content:JSON.stringify(
        {narrative:'本旬平静。',hasEvent:false,options:[],changes:[],statePatch:{}})},finish_reason:'stop'}]})};
  };
}

test('增长项副本设上限：非临期非本场剧情账只留标题下一步，远期许诺不进副本，事实只留近8条',()=>{
  const {run}=setupLong();
  const compact=JSON.parse(run(`JSON.stringify(compactState(state,'求见方嫔',null,'方嫔'))`));
  const far=compact.plots.find(p=>p.id==='pl1'); // 沈美人、非临期
  assert.ok(far&&far.title&&far.next&&!far.note,'非临期非本场只留标题和下一步');
  const due=compact.plots.find(p=>p.id==='pl-due');
  assert.match(due.note,/临期全文必须保留/,'临期带全文');
  assert.ok(compact.pending.length<=24,'待办副本封顶24');
  assert.ok(compact.pending.some(p=>p.id==='pd-due'),'临期许诺在副本里');
  assert.equal(compact.recentConfirmedFacts.length,8,'已确认事实只留近8条');
  assert.equal(run('state.plots.length'),41,'存档本身不动');
  assert.equal(run('state.pending.length'),32,'存档待办一条不丢');
});

for(const [name,code] of [
  ['求见',`callModel('求见方嫔，问安并说起临期约定。',{kind:'appointment',openingWho:'方嫔'})`],
  ['每旬铺陈',`callModel('本旬照常请安、修习，宫中各处走动。',{kind:'full'})`],
  ['人物对话开场',`callModel('去长春宫拜访方嫔。',{kind:'event',openingWho:'方嫔'})`],
]){
  test(name+'：长档超限自动精简后发得出去，关键数值不丢',async()=>{
    const {run,ctx}=setupLong();
    const sent=[];installGate(ctx,sent);
    const raw=await run(code);
    assert.ok(raw,'最终拿到回包');
    const sizes=sent.map(size);
    console.log(name,'各次字数',sizes.join(' -> '));
    assert.ok(sizes.at(-1)<=LIMIT,'最后一发在限内');
    const last=JSON.stringify(sent.at(-1));
    assert.match(last,/临期要兑现的约定|临期许诺送香囊/,'临期账目保留');
    if(sizes.length>1){
      assert.ok(sizes[0]>LIMIT,'首发确实超限才降级');
      assert.match(last,/64/,'银两保留');
      assert.match(last,/44/,'关系数值保留');
    }
  });
}

test('一档精简仍超限时叠二档：只留临期与本场账目',async()=>{
  const {run,ctx}=setupLong();
  // 剧情账标题堆到一档（只留标题）也超限，二档只留临期/本场才发得出去
  run(`state.plots=Array.from({length:320},(_,i)=>({id:'px'+i,title:'堆满的剧情账标题第'+i+'件，字数拉长一些凑满一档',
    stage:'进行中',who:'沈美人',line:'支线',latest:300+i,note:'前情'.repeat(20),next:'下一步'.repeat(10)}));
    state.plots.push({id:'pl-due',title:'临期要兑现的约定',stage:'进行中',who:'方嫔',line:'支线',
      latest:xunSerial(state.time)+1,note:'临期全文。',next:'当面兑现'});`);
  const sent=[];installGate(ctx,sent);
  const raw=await run(`callModel('求见方嫔，问安。',{kind:'appointment',openingWho:'方嫔'})`);
  assert.ok(raw);
  const sizes=sent.map(size);
  console.log('二档各次字数',sizes.join(' -> '));
  assert.ok(sizes.length>=3,'首发、一档、二档共三次');
  assert.ok(sizes[0]>LIMIT&&sizes[1]>LIMIT,'首发与一档都超限');
  assert.ok(sizes.at(-1)<=LIMIT,'二档在限内');
  assert.match(JSON.stringify(sent.at(-1)),/临期要兑现的约定/,'二档保留临期账目');
  assert.doesNotMatch(JSON.stringify(sent.at(-1)),/堆满的剧情账标题第300件/,'二档去掉非临期非本场账目');
});
