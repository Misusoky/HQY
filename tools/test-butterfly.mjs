import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function env(){
  const dom=new Map();
  const node=id=>{if(!dom.has(id))dom.set(id,{value:'',hidden:false,open:false,focus(){}});return dom.get(id)};
  const calls=[];const saves=[];
  const ctx=vm.createContext({
    AbortController,
    document:{getElementById:node,querySelector:()=>null},
    HIDDEN_FORMULAS:[{skill:'药',threshold:80,title:'《隐脉遗抄》'}],MAIN_LINE_IDS:['a'],MAIN_LINES:{a:{name:'岁安'}},
    loadSettings:()=>({apiKey:ctx.key}),
    persistCurrent:()=>{if(ctx.failSave)return false;saves.push({points:ctx.state.protagonist.points,known:ctx.state.butterflyKnown});return true},
    UI:{openNativePopup:d=>d.open=true,closeNativePopup:d=>d.open=false,updateStatusbar(){}},
    callModel:(q,opts)=>{calls.push({q,opts});return ctx.response(q,opts)},
    state:{protagonist:{points:4,name:'不发送的名字'},hidden:'不发送的值'},phase:'FOCUS_SELECT',runEpoch:1,key:true
  });
  vm.runInContext(readFileSync('js/butterfly.js','utf8'),ctx);
  return {ctx,node,calls,saves,run:src=>vm.runInContext('ButterflyGuide.'+src,ctx)};
}
function begin(x){
  x.run('open()');x.run('discover()');x.node('butterflyQuestion').value='医术到了 80 怎么翻藏书夹页？';x.run('update()');
}

test('找见蝴蝶只解锁一次；完整答复扣两分，不读取本档资料也不应用模型回写',async()=>{
  const x=env();
  x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"须超过 80。","statePatch":{"protagonist.points":999}}');
  begin(x);x.run('discover()');
  assert.deepEqual(x.saves,[{points:4,known:true}]);
  await x.run('ask()');
  assert.equal(x.node('butterflyAnswer').textContent,'须超过 80。');
  assert.deepEqual(x.saves.at(-1),{points:2,known:true});
  assert.equal(x.calls[0].opts.noRetry,true);
  const prompt=JSON.stringify(x.calls[0].opts.messages);
  assert.match(prompt,/81 才够/);
  assert.doesNotMatch(prompt,/不发送的名字|不发送的值/);
});

test('接口未设置、积分不足、答不出、格式错误、接口失败、存档失败均不扣积分',async()=>{
  const x=env();begin(x);
  x.ctx.key=false;await x.run('ask()');
  x.ctx.key=true;x.ctx.state.protagonist.points=1;await x.run('ask()');
  assert.equal(x.calls.length,0);
  x.ctx.state.protagonist.points=4;
  for(const reply of [()=>Promise.resolve('{"status":"unknown"}'),()=>Promise.resolve('{"status":"answer","answer":""}'),()=>Promise.reject(new Error('timeout'))]){
    x.ctx.response=reply;await x.run('ask()');assert.equal(x.ctx.state.protagonist.points,4);
  }
  x.ctx.failSave=true;x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"去藏书阁。"}');
  await x.run('ask()');
  assert.equal(x.ctx.state.protagonist.points,4);
  assert.equal(x.node('butterflyAnswer').hidden,true);
});

test('连点只发一问，关窗会中止，旧档迟到的答复不扣分',async()=>{
  const x=env();begin(x);
  let release;
  x.ctx.response=()=>new Promise(r=>release=r);
  const old=x.run('ask()');
  await x.run('ask()');assert.equal(x.calls.length,1);
  x.run('close()');assert.equal(x.calls[0].opts.signal.aborted,true);
  release('{"status":"answer","answer":"去藏书阁。"}');await old;
  assert.equal(x.ctx.state.protagonist.points,4);
  x.run('open()');x.node('butterflyQuestion').value='什么时候能晋位';
  const prev=x.run('ask()');x.ctx.runEpoch++;
  release('{"status":"answer","answer":"点位份查看。"}');await prev;
  assert.equal(x.ctx.state.protagonist.points,4);
});
