import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const nodes=new Map();
  function get(id){if(!nodes.has(id))nodes.set(id,{innerHTML:'',scrollHeight:0,classList:{add(){},remove(){}}});return nodes.get(id);}
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},
    setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    vm.runInContext(readFileSync('js/'+name+'.js','utf8'),c,{filename:name});
  }
  const run=code=>vm.runInContext(code,c);
  run(`state={turn:13,energy:100,openingRoute:{id:'heqin',reply:'terms'},nextStep:'拟一条雁国家书的递送章程，再择机呈给皇帝',
    pending:[],plots:[],inventory:[],chronicle:[],protagonist:{},npcs:{皇帝:{name:'皇帝'}},relationships:{皇帝:{type:'宠爱',value:30}}};
    const logs=[],seen=[];chronicleAdd=t=>logs.push(t);syncActionState=()=>{};Game.bubble=(_w,_n,t)=>seen.push(t);
    addPending({title:HEQIN_LETTER_TITLE,next:state.nextStep});
  `);
  return {c,run};
}

test('呈交被皇帝确认后，永久记在路线里；待办不因重提或跨旬再开',()=>{
  const {run}=fixture();
  run(`var proof=heqinObserveCharter(state,'',[{who:'npc',name:'皇帝',text:'雁国家书的递送章程，朕已经收下了。'}]);
    heqinClearSubmittedCharter(state);state=JSON.parse(JSON.stringify(state));state.turn=80;
  `);
  assert.match(run('proof'),/朕已经收下/);
  assert.equal(run('state.openingRoute.letterRulesSubmitted.turn'),13);
  assert.equal(run('state.nextStep'),undefined);
  assert.equal(run('state.pending.length'),0);
  assert.equal(run("addPending('重新拟一条雁国家书的递送章程交给皇帝')"),false);
  assert.equal(run("addPending('给母家寄平安信')"),true);
  assert.match(run('heqinRouteBrief(state)'),/不可重发.*章程已经呈交/);
  assert.doesNotMatch(run('heqinRouteBrief(state)'),/你若有章程，写来给朕看/);
});

test('待办更新和通用对话审查不再重复新建章程；正常路线不受影响',()=>{
  const {run}=fixture();
  run(`heqinRecordCharter(state,'雁国家书递送章程已经送达御前。');heqinClearSubmittedCharter(state);
    applyPendingPatch({add:['另写雁国家书章程交给皇帝','回信给雁国王后']});
    var events=settleDialogueTasks(state,{taskUpdates:[{op:'add',topic:'撰写家书章程',npc:'皇帝',actor:'player',next:'把雁国家书章程呈上',
      source:'say',speaker:'皇帝',quote:'宁妃，你来写一份家书章程。'}]},[],
      [{type:'say',who:'皇帝',text:'宁妃，你来写一份家书章程。'}],{who:'皇帝'});
  `);
  assert.equal(run('events.length'),0);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run('pendText(state.pending[0])'),'回信给雁国王后');
  run("state.openingRoute={id:'normal'};");
  assert.equal(run("addPending('拟写家书章程')"),true);
});

test('旧档有明确御前收讫记录时合并旧重复项；只有打算呈送时不补办结',()=>{
  const {run}=fixture();
  run(`state.pending[0].work={note:'章程已经写好了，择机呈给皇帝。',due:14};dedupePending(state);`);
  assert.equal(run('state.openingRoute.letterRulesSubmitted'),undefined);
  assert.equal(run('state.pending.length'),1);
  run(`state.chronicle=[{text:'「雁国家书递送章程」办结。雁国家书的章程已呈交御前，皇上收下了。'}];
    state.pending.push({id:'regular',t:'寄给娘亲的家书'});
    dedupePending(state);dedupePending(state);
  `);
  assert.equal(run('state.pending.length'),1);
  assert.equal(run("state.pending[0].id"),'regular');
  assert.ok(run('state.openingRoute.letterRulesSubmitted'));
});

test('不凭写完、答应、猜测或转述冒认呈交',()=>{
  const {run}=fixture();
  for(const line of [
    '雁国家书章程已写好，明日再呈交御前。',
    '雁国家书章程还未呈交御前，等有了答复再说。',
    '雁国家书章程，朕已经收下了？',
    '听说雁国家书章程已经呈交御前。',
    '雁国家书章程已经交给高公公拿着，尚待呈送。',
  ]){
    const q=JSON.stringify(line);
    assert.equal(run(`heqinObserveCharter(state,'',[{who:'npc',name:'皇帝',text:${q}}])`),'');
  }
  assert.equal(run(`heqinObserveCharter(state,'',[{who:'quote',name:'皇帝',text:'这份家书章程朕已经收下了。'}])`),'');
});

test('呈交和准行各记一条；隔年仍了解，不再凭空说没点头',()=>{
  const {run}=fixture();
  run(`heqinObserveCharter(state,'',[{who:'npc',name:'皇帝',text:'雁国家书递送章程，朕已经收下了。'}]);
    heqinObserveCharter(state,'',[{who:'npc',name:'皇帝',text:'朕还在看，改日再议。'}]);`);
  assert.equal(run('state.openingRoute.letterRulesApproved'),undefined);
  run(`heqinObserveCharter(state,'',[{who:'npc',name:'皇帝',text:'雁国家书递送章程，朕准了。照此办理。'}]);
    repairHeqinPending(state);repairHeqinPending(state);state.turn=81;`);
  assert.equal(run("state.chronicle.filter(e=>e.id?.startsWith('heqin-letter-rules')).length"),2);
  assert.match(run('heqinRouteBrief(state)'),/皇帝已准行/);
  assert.match(run("chronicleContinuity(state,'雁国家书')"),/获准施行/);
});

test('大事记提取更早的相关结果，不翻近期杂事；新话题没有必要提旧章程',()=>{
  const {run}=fixture();
  run(`state.chronicle=[{time:'早前',text:'「入系邀请」办结。沈贵人已入系。'},...Array.from({length:25},(_,i)=>({text:'小厨房做了一份点心'+i}))];`);
  assert.match(run("chronicleContinuity(state,'来问沈贵人入系','沈贵人')"),/早前：.*已入系/);
  assert.doesNotMatch(run("chronicleContinuity(state,'来问沈贵人入系','沈贵人')"),/小厨房/);
  assert.equal(run("chronicleContinuity(state,'赏花')"),'');
  assert.match(run("SCENE_RULES"),/只一句.*是……，还是…….*不是……，而是……/);
});
