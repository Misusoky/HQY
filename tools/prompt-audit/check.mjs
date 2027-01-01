// AGY 625b432 的 36 份原始输入逐一走本版客户端。只量请求，平台返回离线占位符。
import {world,BASE_SETUP,LONG_SETUP} from './harness.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const cases=JSON.parse(readFileSync(new URL('./cases.json',import.meta.url)));
assert.equal(new Set(cases.map(c=>c.id)).size,36);
const adapter=readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8');
const size=ms=>ms.reduce((n,x)=>n+x.content.length,0);
const extra=[
  ['E2','base','御花园偶遇',`Game.round1('午后在御花园散步，偶遇方嫔。','外出·御花园散步',10,{skipDice:true,meetWho:'方嫔',whoHint:'方嫔',gardenWalk:true});`],
  ['E3','long','长档自拟行事',`Game.round1('命抱琴去内务府查问本月炭火与纸墨份例短少之事，并递话约方嫔一叙。','吩咐·查份例',10,{allowScene:true,freeAction:true,mode:{kind:'act',text:'查问本月炭火与纸墨份例短少之事，并约方嫔一叙',who:'',ctx:['内务府','份例','方嫔']}});`],
  ['E4','long','宫务行事原始入口',`document.getElementById=()=>({value:'命抱琴去内务府查问本月炭火与纸墨份例短少之事，并递话约方嫔一叙。'});UI.closeSheet=()=>{};Game.customFocus();`],
  ['E34','long','通用后备',`callModel('本旬巡查各宫份例并与方嫔议事。',{kind:'full'});`]
].map(([id,setup,title,code])=>({id,setup,title,code}));
for(const {id,setup,code,title} of [...cases,...extra]){
  const w=world();
  w.run(setup==='long'?LONG_SETUP:BASE_SETUP);
  const {bodies,error}=await w.capture(code);
  assert.equal(bodies.length,1,id+' '+(error||''));
  const body=bodies[0],m=body.messages,before=JSON.stringify(m);
  if(id==='E4'){
    for(let i=0;i<6;i++)assert.ok(before.includes('旧案'+i));
    for(let i=0;i<8;i++)assert.ok(before.includes('在办事项'+i));
  }
  w.run(adapter);
  const calls=[];
  w.ctx.window.xhs={AI:{createModel:()=>({generateText:async spec=>{calls.push(spec);return {choices:[]}}})}};
  await w.ctx.XhsRuntime.request(body);
  assert.equal(calls.length,1,id);
  const {messages,max_output_tokens}=calls[0];
  assert.ok(size(messages)<=12000&&messages.length<=40&&max_output_tokens<=2048,id);
  assert.equal(JSON.stringify(m),before,id);
  assert.equal(JSON.stringify(messages),JSON.stringify(await w.ctx.XhsRuntime.fit(m)),id);
  assert.equal(messages.length,m.length,id);
  console.log(id,size(m),m[0].content.length,m.at(-1).content.length,size(messages),title);
}
