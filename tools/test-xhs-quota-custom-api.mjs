import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');

// 小红书小工具容器禁止网页网络请求（fetch/XHR 等），自配接口无法在小工具内直连。
// 替代形态：额度用完时明确引导导出存档，去网页版填自配接口继续，再导回来。
test('quota error is tagged and guides to export + web custom API',async()=>{
  const ctx=vm.createContext({console,Blob,Promise,Map,Set,JSON,Object,Array,String,Number,Error,encodeURIComponent,decodeURIComponent});
  ctx.window={xhs:{AI:{createModel:()=>({generateText:async()=>{const e=new Error('quota');e.code='AI_QUOTA_EXCEEDED';throw e}})}}};
  vm.runInContext(read('platforms/xhs/adapter/xhs-runtime.js'),ctx);
  await assert.rejects(
    vm.runInContext("XhsRuntime.request({messages:[{role:'user',content:'你好'}],max_tokens:16,temperature:0.7})",ctx),
    e=>{assert.equal(e.quota,true);assert.match(e.message,/额度已用完/);assert.match(e.message,/导出存档/);assert.match(e.message,/自己的接口/);return true});
});

test('quota error card offers settings entry without same-request retry',()=>{
  const game=read('js/game.js'),ui=read('js/ui.js'),html=read('index.html');
  assert.match(game,/e\.quota\)\{UI\.errCard\(e\.message,null,\{noRetry:true\}\)/);
  assert.match(ui,/errCard\(msg,raw,opts\)/);
  assert.match(ui,/errRetryBtn[\s\S]{0,80}noRetry/);
  assert.match(html,/id="errRetryBtn"[^>]*onclick="Game\.errRetry\(\)"/);
  assert.match(html,/Game\.openSettings\('API'\)/);
});

test('xhs settings pane explains quota fallback with export/import entries',()=>{
  const compile=read('platforms/xhs/compile.cjs');
  assert.match(compile,/额度用完还想继续玩/);
  assert.match(compile,/hongqiangyin-preview\.pages\.dev/);
  assert.match(compile,/Game\.exportSave\(\)/);
  assert.match(compile,/Game\.importSave\(\)/);
  assert.match(compile,/密钥只存在自己的设备里/);
  // 不得为自配接口在小工具里引入外联请求
  const runtime=read('platforms/xhs/adapter/xhs-runtime.js');
  assert.doesNotMatch(runtime,/\bfetch\s*\(|XMLHttpRequest|new WebSocket/);
});

test('exported save carries no api key or settings',()=>{
  const compile=read('platforms/xhs/compile.cjs');
  const exportBody=compile.slice(compile.indexOf("patchBody(s,'exportSave'"),compile.indexOf("patchBody(s,'importSave'"));
  assert.doesNotMatch(exportBody,/apiKey|loadSettings|settings/);
  assert.match(exportBody,/state,history/);
});
