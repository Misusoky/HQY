import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function env(){
  const dom=new Map();
  const node=id=>{if(!dom.has(id))dom.set(id,{value:'',hidden:false,open:false,focus(){}});return dom.get(id)};
  const calls=[];const saves=[];
  const ctx=vm.createContext({
    AbortController,setTimeout,clearTimeout,URL,
    fetch:async()=>({ok:true,text:async()=>readFileSync('docs/butterfly-manual.md','utf8')}),
    ButterflyCatalog:{catalog:()=>({藏书夹页:81})},
    document:{getElementById:node,querySelector:()=>null},
    HIDDEN_FORMULAS:[{skill:'药',threshold:80,title:'《隐脉遗抄》'}],MAIN_LINE_IDS:['a'],MAIN_LINES:{a:{name:'岁安'}},
    loadSettings:()=>({apiKey:ctx.key,baseUrl:ctx.base||'https://fixture.example/v1',model:'test-model',otherModel:ctx.otherModel}),
    configuredApi:(s,lane)=>lane==='other'&&ctx.otherConfig?ctx.otherConfig:{...s,model:lane==='other'&&(s.otherModel||'').trim()||s.model},
    fmtTime:()=>'三月上旬',wisdomOf:()=>63,mlFavor:()=>52,courtDetained:()=>false,cityTripActive:()=>false,hasPalacePass:()=>false,
    stalePending:()=>[],pendingNeedsAction:()=>false,activePlots:()=>[],heirMine:()=>[],
    persistCurrent:()=>{if(ctx.failSave)return false;saves.push({points:ctx.state.protagonist.points,known:ctx.state.butterflyKnown});return true},
    UI:{openNativePopup:d=>d.open=true,closeNativePopup:d=>d.open=false,updateStatusbar(){}},
    callModel:(q,opts)=>{calls.push({q,opts});return ctx.response(q,opts)},
    state:{protagonist:{points:4,name:'当前主控'},hidden:'不发送的值'},phase:'FOCUS_SELECT',runEpoch:1,key:true
  });
  vm.runInContext(readFileSync('js/butterfly-save-consent.js','utf8'),ctx);
  vm.runInContext(readFileSync('js/butterfly.js','utf8'),ctx);
  return {ctx,node,calls,saves,run:src=>vm.runInContext('ButterflyGuide.'+src,ctx)};
}
function begin(x){
  x.run('open()');x.run('discover()');x.node('butterflyQuestion').value='医术到了 80 怎么翻藏书夹页？';x.run('update()');
}

test('找见蝴蝶只解锁一次；完整答复扣两分，只传公开手册和问题，不应用模型回写',async()=>{
  const x=env();
  x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"须超过 80。","statePatch":{"protagonist.points":999}}');
  begin(x);x.run('discover()');
  assert.deepEqual(x.saves,[{points:4,known:true}]);
  await x.run('ask()');
  assert.equal(x.node('butterflyAnswer').textContent,'须超过 80。');
  assert.deepEqual(x.saves.at(-1),{points:2,known:true});
  assert.equal(x.calls[0].opts.noRetry,true);
  const prompt=JSON.stringify(x.calls[0].opts.messages);
  assert.match(prompt,/宫城图下方点「出宫」/);
  assert.equal(x.calls[0].opts.messages[1].content,'医术到了 80 怎么翻藏书夹页？');
  assert.doesNotMatch(prompt,/不发送的值|当前主控/);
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
  await x.run('ask()');await new Promise(r=>setImmediate(r));assert.equal(x.calls.length,1);
  x.run('close()');assert.equal(x.calls[0].opts.signal.aborted,true);
  release('{"status":"answer","answer":"去藏书阁。"}');await old;
  assert.equal(x.ctx.state.protagonist.points,4);
  x.run('open()');x.node('butterflyQuestion').value='什么时候能晋位';
  const prev=x.run('ask()');await new Promise(r=>setImmediate(r));x.ctx.runEpoch++;
  release('{"status":"answer","answer":"点位份查看。"}');await prev;
  assert.equal(x.ctx.state.protagonist.points,4);
});

test('手册请求失败不调用API、不扣分，下一次可重新载入',async()=>{
  const x=env();begin(x);
  const original=x.ctx.fetch;
  x.ctx.fetch=async()=>({ok:false});x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"去藏书阁。"}');
  await x.run('ask()');assert.equal(x.calls.length,0);assert.equal(x.ctx.state.protagonist.points,4);
  x.ctx.fetch=original;await x.run('ask()');
  assert.equal(x.calls.length,1);assert.equal(x.ctx.state.protagonist.points,2);
});

test('逐次确认精确的资料与地址，切换接口、改资料或关闭窗口均无法复用',async()=>{
  const x=env();
  x.ctx.state.protagonist.silver=12;
  x.ctx.state.apiKey='隐藏密钥';
  x.ctx.state.familyHouse={mail:[{text:'隐藏信件'}]};
  x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"还差三两。"}');
  begin(x);x.node('butterflyQuestion').value='够出宫吗';
  x.node('butterflyUseSave').checked=true;
  x.run('ask()');
  assert.equal(x.calls.length,0);
  assert.match(x.node('butterflyReviewDestination').textContent,/https:\/\/fixture.example\/v1\/chat\/completions/);
  assert.match(x.node('butterflyReviewPayload').textContent,/"银两": 12/);
  assert.deepEqual(Object.keys(JSON.parse(x.node('butterflyReviewPayload').textContent).游戏信息),['状态与资源','行囊','待办和命途','才艺与功课','宫谱和子女']);
  const old=x.node('butterflyReviewPayload').textContent;
  x.ctx.base='https://other.example/v1';
  await x.run('confirmSend()');assert.equal(x.calls.length,0);
  x.run('ask()');x.ctx.state.protagonist.silver=13;
  await x.run('confirmSend()');assert.equal(x.calls.length,0);
  x.run('ask()');const body=x.node('butterflyReviewPayload').textContent;
  assert.notEqual(body,old);
  await x.run('confirmSend()');assert.equal(x.calls.length,1);
  assert.equal(x.calls[0].opts.approvedEndpoint,'https://other.example/v1/chat/completions');
  assert.equal(x.calls[0].opts.messages[1].content,body);
  assert.doesNotMatch(body,/隐藏|当前主控/);
  assert.equal(x.ctx.state.protagonist.points,2);
  await x.run('confirmSend()');assert.equal(x.calls.length,1);
  x.run('ask()');x.run('close()');await x.run('confirmSend()');assert.equal(x.calls.length,1);
});

test('无可核 HTTPS 地址不发送存档，普通攻略仍可使用',async()=>{
  const x=env();begin(x);
  x.ctx.base='http://fixture.example/v1';
  x.ctx.response=()=>Promise.resolve('{"status":"answer","answer":"去藏书阁。"}');
  x.node('butterflyUseSave').checked=true;
  await x.run('ask()');assert.equal(x.calls.length,0);
  assert.match(x.node('butterflyStatus').textContent,/HTTPS/);
  x.node('butterflyUseSave').checked=false;
  await x.run('ask()');assert.equal(x.calls.length,1);
  assert.equal(x.calls[0].opts.approvedEndpoint,undefined);
});

test('修改提问后仍显示缺接口或积分原因，旧回答不与新问题同屏',async()=>{
  const x=env();begin(x);
  x.ctx.key=false;x.run('change()');
  assert.match(x.node('butterflyStatus').textContent,/接口/);
  x.ctx.key=true;x.ctx.state.protagonist.points=1;x.run('change()');
  assert.match(x.node('butterflyStatus').textContent,/积分不足/);
  x.ctx.state.protagonist.points=2;x.ctx.response=async()=>'{"status":"answer","answer":"看手册。"}';
  await x.run('ask()');
  assert.equal(x.node('butterflyAnswer').hidden,false);
  x.node('butterflyQuestion').value='换一问';x.run('change()');
  assert.equal(x.node('butterflyAnswer').hidden,true);
  assert.equal(x.node('butterflyAsk').disabled,true);
});

test('保存档案预览展示辅助接口；同地址同模型换密钥也需重新确认',async()=>{
 const x=env();begin(x);
 x.ctx.otherConfig={apiKey:'aux-1',baseUrl:'https://aux.example/v1',model:'aux-mode'};
 x.node('butterflyUseSave').checked=true;
 x.node('butterflyQuestion').value='怎么选命途？';
 x.run('ask()');
 assert.match(x.node('butterflyReviewDestination').textContent,/aux\.example.*aux-mode/);
 x.ctx.otherConfig={...x.ctx.otherConfig,apiKey:'aux-2'};
 await x.run('confirmSend()');
 assert.match(x.node('butterflyStatus').textContent,/重新预览/);
 assert.equal(x.calls.length,0);
});

test('单一勾选直接预览所有公开栏位，不发送未确认数据，取消或重新打开默认不附档',async()=>{
  const x=env();begin(x);
  x.ctx.state.inventory=[{name:'玉佩',count:2,note:'原物私注'}];
  x.ctx.state.protagonist.skills={琴:20};
  x.ctx.state.familyHouse={mail:[{text:'家书私文'}]};
  x.ctx.response=async()=> '{"status":"answer","answer":"行囊有玉佩。"}';
  x.node('butterflyUseSave').checked=true;x.run('change()');
  assert.equal(x.node('butterflyAsk').disabled,false);
  assert.equal(x.node('butterflyAsk').textContent,'预览本次发送');
  x.run('ask()');
  const raw=x.node('butterflyReviewPayload').textContent;
  const data=JSON.parse(raw).游戏信息;
  assert.deepEqual(Object.keys(data),['状态与资源','行囊','待办和命途','才艺与功课','宫谱和子女']);
  assert.deepEqual(data.行囊,[{名称:'玉佩',件数:2}]);
  assert.deepEqual(data.才艺与功课.才艺,[{名称:'琴',数值:20}]);
  assert.doesNotMatch(raw,/私注|私文|不发送的值/);
  assert.equal(x.calls.length,0);
  x.node('butterflyUseSave').checked=false;x.run('change()');
  await x.run('confirmSend()');assert.equal(x.calls.length,0);
  await x.run('ask()');assert.equal(x.calls[0].opts.messages.at(-1).content,x.node('butterflyQuestion').value);
  x.run('close()');x.run('open()');assert.equal(x.node('butterflyUseSave').checked,false);
});
test('附档超过原有大小限额时不发送、不扣积分、不要求挑选已经删除的栏目',async()=>{
  const x=env();begin(x);
  x.ctx.state.inventory=Array.from({length:400},(_,i)=>({name:'物件'+i+'长标题'.repeat(20),count:1}));
  x.node('butterflyUseSave').checked=true;x.run('change()');x.run('ask()');
  assert.match(x.node('butterflyStatus').textContent,/本档资料过多，未发送/);
  assert.equal(x.node('butterflyReview').hidden,true);
  assert.equal(x.calls.length,0);
  assert.equal(x.ctx.state.protagonist.points,4);
  x.node('butterflyUseSave').checked=false;x.run('change()');
  x.ctx.response=async()=> '{"status":"answer","answer":"看行囊。"}';
  await x.run('ask()');assert.equal(x.calls.length,1);
  assert.equal(x.ctx.state.protagonist.points,2);
});
