import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const env=vm.createContext({console,window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){}},
  location:{search:''},navigator:{},localStorage:{getItem(){}},setTimeout(){},clearTimeout(){}});
for(const f of ['content','rules','storage','model','game'])vm.runInContext(readFileSync('js/'+f+'.js','utf8'),env);
const run=s=>vm.runInContext(s,env);
const plea=['领用簿多记了我没领的绸缎，副册押记与原簿不合。请核销错账并解除暂扣。','经手人核过副册并签字，存根签押与证词相符，指明皇后授意。请查办。'];
const verdict=(action,lines,findings,extra={})=>{
  const v={caseId:'A',action,findings,...extra};
  const h={id:'A',action};
  const report=env.supplyStatementVerdict(v,lines,h);
  return env.supplyHearingVerdict(report,lines,h);
};
const use=(kind,i=0)=>({kind,line:'L'+(i+1),quote:plea[i],status:'applied'});
const clear=[use('ledger'),use('request')];
const exposed=[use('ledger'),use('witness',1),use('order',1),use('request',1)];
test('按本卷路线从主控实录核验，核销错账可自辩，三证分轮指认可以追究',()=>{
  assert.equal(verdict('clear',plea.slice(0,1),clear).success,true);
  assert.equal(verdict('expose',plea,exposed).success,true);
  assert.equal(verdict('peace',plea,exposed),null);
  assert.equal(verdict('expose',plea,clear),null);
  assert.equal(verdict('clear',plea,clear,{caseId:'B'}),null);
  assert.equal(verdict('expose',plea,exposed,{rumor:true}),null);
  assert.equal(verdict('clear',[],clear),null);
});
test('无效判词不能锁旬，缺项或明确撤回不能结案，旧引用不得替代原话',()=>{
  for(const row of [{kind:'fourth',status:'missing'},{kind:'consent',status:'missing'},use('ledger'),
    {...use('request'),quote:'未曾说过'}, {...use('request'),line:'L2'}, {...use('request'),verified:false}]){
    assert.equal(verdict('clear',plea,[clear[0],row]),null);
  }
  assert.equal(verdict('clear',plea,undefined,{stage:'failed',success:false,reason:'尚需告发方同意'}),null);
  assert.equal(verdict('expose',plea,[...exposed.slice(0,3),{kind:'request',status:'missing'}]).success,false);
  const withdrawal='我改了主意，不再追究。';
  assert.equal(verdict('expose',[...plea,withdrawal],[...exposed.slice(0,3),
    {kind:'request',status:'withdrawn',line:'L3',quote:withdrawal}]).success,false);
});
test('清点合并同名库存，不把待办当存货，不给旁人看私账，不把吩咐或假设截成报数',()=>{
  const s={servantIds:['采薇'],npcs:{采薇:{servant:{role:'maid'}},宋良妃:{}},inventory:[{name:'鸡脯',count:1},{name:'鸡脯',count:3}],
    pending:[{t:'红参炖鸡汤'}]};
  const ask='现有鸡脯和红参各有多少？没有的照实回禀，不必买，也不必托人';
  const copy=JSON.stringify(s);
  assert.deepEqual({...env.sceneStock(s,'采薇',ask).counts},{鸡脯:4,红参:0});
  assert.equal(env.sceneStock(s,'宋良妃',ask),undefined);
  for(const words of ['鸡脯有多少？买一份回来。','若鸡脯有两块就开火。','拿鸡脯去炖汤。'])
    assert.equal(env.sceneStock(s,'采薇',words).direct,false);
  assert.equal(JSON.stringify(s),copy);
});
test('时辰可保留，开场不改旬次；收场保留新进展和另一人的原话',()=>{
  assert.equal(env.sceneWhen({era:'熙宁',year:6,month:11,xun:'下旬'},'十一月上旬·上午'),'熙宁六年·冬月下旬·上午');
  const text='园子里的梅花正好，你要同我去看看吗？';
  const lines=[{who:'npc',name:'宋良妃',text}];
  assert.equal(env.sceneClosingText('“'+text+'”她送你出门。',lines,'宋良妃'),'她送你出门。');
  assert.equal(env.sceneClosingText(text,lines,'沈嫔'),text);
  assert.equal(env.sceneWithoutEcho('她放下手里的书，起身让座。你走了进去。',['她放下手里的书，起身让座。']),'你走了进去。');
  assert.equal(env.sceneWithoutEcho('可是急事？',['可是急事？']),'可是急事？');
});
test('小红书无摘要调用，超限未发、取消可恢复，未知协议不裁剪，最终输出最多2048',async()=>{
  const calls=[];
  env.window.xhs={AI:{createModel:()=>({generateText:async spec=>{calls.push(spec);return {choices:[{finish_reason:'stop',message:{content:'{}'}}]}}})}};
  run(readFileSync('platforms/xhs/adapter/xhs-runtime.js','utf8'));
  const runtime=env.XhsRuntime;
  const input=content=>[{role:'system',content},{role:'user',content:'{"要点":"请核验L1"}'}];
  const protectedText='\n事实：鸡脯1、红参0，证据L1。协议 {"id":"A"}';
  const msgs=input(run("buildStaticSystem('event')")+protectedText+'案'.repeat(4600));
  const copy=JSON.stringify(msgs);
  await assert.rejects(runtime.fit(msgs,{aborted:true}),{name:'AbortError'});
  await assert.rejects(runtime.request({messages:input('事实'.repeat(6500))}),/尚未发送/);
  assert.equal(calls.length,0);
  await runtime.request({messages:msgs,max_tokens:4096});
  assert.equal(calls.length,1);
  assert.equal(calls[0].max_output_tokens,2048);
  const out=calls[0].messages;
  assert.ok(out[0].content.includes(protectedText+'案'.repeat(4600)));
  assert.ok(out[0].content.includes(run('TURN_CORE')));
  assert.match(out[0].content,/"scene".*"parts"/);
  assert.ok(out[1].content.startsWith(msgs[1].content));
  assert.ok(out.reduce((n,m)=>n+m.content.length,0)<=12000);
  assert.equal(JSON.stringify(msgs),copy);
  await runtime.request({messages:input('普通短请求')});
  assert.equal(calls.length,2);
});

test('布局正文重复已核末句时仅保留一次，保留有意义的其他句与引语',()=>{
  const ending='乐署收起问帖，御前不再过问改腔的出处。';
  const body='经手人将问帖合上，不再追问改腔的出处。';
  assert.equal(env.withoutRepeatedLayoutEnding(body+' '+ending,ending),body);
  assert.equal(env.withoutRepeatedLayoutEnding(ending,ending),'');
  assert.equal(env.withoutRepeatedLayoutEnding('他说：“'+ending+'”',ending),'他说：“'+ending+'”');
  assert.equal(env.withoutRepeatedLayoutEnding('前提不同，'+ending,ending),'前提不同，'+ending);
});

test('不存在的中旬只在明确开场到场题头中移除；真实历史日期、时序和引语不改',()=>{
  const t={era:'熙宁',year:7,month:5,xun:'下旬'};
  const opening='裴更衣独至棠梨宫侧殿门前，先向唐贵人见礼。';
  assert.equal(env.sceneOpeningNarrative(t,'五月中旬，'+opening),opening);
  assert.equal(env.sceneCalendarDate('五月中旬·午后').period,'中旬');
  for(const text of ['五月下旬，'+opening,'五月上旬，'+opening,'四月中旬，'+opening,'去年五月中旬，'+opening,'五月中旬，裴更衣曾至此，今日又来。','五月中旬，她还记得当时那封信。','五月中旬，裴更衣说：“我从前来过。”','五月中旬，裴更衣打算来请安。']){
    assert.equal(env.sceneOpeningNarrative(t,text),text);
  }
});
test('收场只略去同一人物已经做过的离场礼节；保留玩家离场、新动作、否定和他人行为',()=>{
  const pei=[{who:'npc',name:'裴更衣',text:'（敛衽一礼，退至门边）贵人既有事，嫔妾不多搅扰。',evidence:[{type:'act',text:'敛衽一礼，退至门边'},{type:'say',text:'贵人既有事，嫔妾不多搅扰。'}]},{who:'me',text:'（结束对话）'}];
  const gao=[{who:'npc',name:'高答应',text:'（起身送到门边，行了个平礼，没有多留）贵人慢走。',evidence:[{type:'act',text:'起身送到门边，行了个平礼，没有多留'}]}];
  assert.equal(env.sceneClosingNarrative('裴更衣敛衽退至门边，唐贵人未再留客。',pei),'唐贵人未再留客。');
  assert.equal(env.sceneClosingNarrative('高答应送到门边行平礼，你转身出院。',gao),'你转身出院。');
  for(const text of ['高答应送到门边取来一封信，你转身出院。','裴更衣送到门边行平礼，你转身出院。','高答应没有送到门边，你转身出院。','高答应送到廊外，你转身出院。','她送到门边行平礼，你转身出院。']){
    assert.equal(env.sceneClosingNarrative(text,gao),text);
  }
  const uncertain=[{who:'npc',name:'高答应',text:'她欲行礼',evidence:[{type:'act',text:'欲送到门边行平礼'}]}];
  assert.equal(env.sceneClosingNarrative('高答应送到门边行平礼，你转身出院。',uncertain),'高答应送到门边行平礼，你转身出院。');
});

test('同一说话人未经请求逐字重复旧话或旧问句时拦截重试，请求重述或新进展放行',()=>{
  const prev=run('state');
  run("state={npcs:{宋良妃:{name:'宋良妃'}}}");
  try{
  const ctx={who:'宋良妃',lines:[
    {who:'me',text:'我去查过了。'},
    {who:'npc',name:'宋良妃',text:'这方帕子，你究竟是从哪一处得来的？',evidence:[{type:'say',text:'这方帕子，你究竟是从哪一处得来的？'}]}
  ]};
  const make=text=>({scene:{who:'宋良妃',parts:[{type:'say',who:'宋良妃',text}]},dialogueCheck:'none',statePatch:{}});
  const parts=text=>[{type:'say',who:'宋良妃',text}];
  assert.match(env.scenePaceIssue(ctx,make('这方帕子，你究竟是从哪一处得来的？'),parts('这方帕子，你究竟是从哪一处得来的？'),'只是在廊下拾的。'),/重复/);
  assert.equal(env.scenePaceIssue(ctx,make('这方帕子，你究竟是从哪一处得来的？'),parts('这方帕子，你究竟是从哪一处得来的？'),'我没听清，你再说一遍。'),'');
  assert.equal(env.scenePaceIssue(ctx,make('知道了，既是在廊下拾的，那便作罢。'),parts('知道了，既是在廊下拾的，那便作罢。'),'只是在廊下拾的。'),'');
  assert.equal(env.scenePaceIssue(ctx,{...make('这方帕子，你究竟是从哪一处得来的？'),dialogueCheck:'action'},parts('这方帕子，你究竟是从哪一处得来的？'),'只是在廊下拾的。'),'');
  }finally{env.state=prev;}
});

test('份例案自辩和私下对质不再误催授意者；判词行号大小写与引号首尾空白兼容但仍严格核对原文',()=>{
  const sc={id:'case-clear',who:'皇后',clueAt:0,fireAt:0,supply:{ledger:true,witness:false,order:false}};
  const s={turn:2,time:{era:'熙宁',year:1,month:1,xun:'上旬'},schemes:[sc],npcs:{皇后:{name:'皇后'},内务府管事:{name:'内务府管事'}}};
  const h={id:'case-clear',action:'clear',host:'内务府管事'};
  const ctx={who:'内务府管事',supplyHearing:h,lines:[]};
  const clearView=env.supplyHearingView(s,ctx);
  assert.match(clearView.证据范围,/不要求指认授意者/);
  const peaceH={id:'case-clear',action:'peace',host:'内务府管事'};
  sc.supply.witness=true;
  const peaceView=env.supplyHearingView(s,{who:'内务府管事',supplyHearing:peaceH,lines:[]});
  assert.match(peaceView.证据范围,/不要求先指认授意者/);
  const spaced=env.supplyStatementVerdict({caseId:'A',action:'clear',findings:[
    {kind:'ledger',line:' l1 ',quote:' 副册押记与原簿不合 ',status:'applied'},
    {kind:'request',line:'L1',quote:'请核销错账并解除暂扣。',status:'applied'}
  ]},plea.slice(0,1),{id:'A',action:'clear'});
  assert.equal(env.supplyHearingVerdict(spaced,plea.slice(0,1),{id:'A',action:'clear'}).success,true);
});
