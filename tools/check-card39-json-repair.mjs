import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const ctx=vm.createContext({window:{addEventListener(){}},document:{addEventListener(){},querySelector:()=>null},
  navigator:{},location:{search:'',protocol:'file:'},localStorage:{getItem:()=>null},
  UI:{markHtml:s=>s,isEmperorId:()=>false},setTimeout,console,AbortController});
for(const f of ['js/content.js','js/rules.js','js/model.js'])
  vm.runInContext(readFileSync(f,'utf8'),ctx);
const parse=raw=>{ctx.__v=raw;return JSON.parse(vm.runInContext('JSON.stringify(parsePayload(__v))',ctx));};

// 多一个符号、漏逗号、全角标点、弯/单引号、键没引号、注释、NaN、少收尾括号：
// 内容不丢，结算字段原样保留。
const bad=[
  '{"narrative":"她来了。","changes":["好感+1"]}}',
  '{"narrative":"她来了。","changes":["好感+1"]]}',
  '{"narrative":"她来了。",,"changes":["好感+1"]}',
  '{"narrative":"她来了。" "changes":["好感+1"]}',
  '{"narrative"："她来了。"，"changes":["好感+1"]}',
  "{'narrative':'她来了。','changes':['好感+1']}",
  '{“narrative”:“她来了。”,“changes”:[“好感+1”]}',
  '{narrative:"她来了。","changes":["好感+1"]}',
  '{"narrative":"她来了。",/*注*/"changes":["好感+1"]}',
  '{"narrative":"她来了。","changes":["好感+1"],"x":NaN}',
  '{"narrative":"她来了。","changes":["好感+1"]',
  '{"narrative":"她来了。","statePatch":{"silver":3}',
  '```json\n{"narrative":"她来了。","changes":["好感+1"]}\n```',
  '好的：{"narrative":"她来了。","changes":["好感+1"]} 以上。',
];
for(const raw of bad){
  const p=parse(raw);
  assert.equal(p.narrative,'她来了。',raw);
  if(raw.includes('changes'))assert.deepEqual(p.changes,['好感+1'],raw);
  if(raw.includes('statePatch'))assert.equal(p.statePatch.silver,3,raw);
  // 同一份回包解析两次结果一致，不会因为修复重复结算。
  assert.deepEqual(parse(raw),p,raw);
}
// 台词里的裸双引号仍按原有口径保留。
assert.equal(parse('{"narrative":"她说"走吧"了。","changes":[]}').narrative,'她说"走吧"了。');
// 截在字符串或值中间不猜补，仍报截断走重试，弹窗可重试/回住处，不卡死。
for(const raw of ['{"narrative":"她来','{"narrative":"她来了。","statePatch":{"silver":']){
  ctx.__v=raw;
  assert.throws(()=>vm.runInContext('parsePayload(__v)',ctx),e=>e.truncated===true,raw);
}
// 设置页版本标识是三段式。
assert.match(vm.runInContext('BUILD',ctx),/^\d+\.\d+\.\d+$/);
console.log('card39 json repair ok:',bad.length+3,'cases, BUILD',vm.runInContext('BUILD',ctx));
