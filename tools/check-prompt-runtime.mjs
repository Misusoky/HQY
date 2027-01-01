import assert from 'node:assert/strict';
import {checkMobile} from './rules-browser-fixture.mjs';
await checkMobile(async({page,width,tap})=>{
  await page.addScriptTag({path:'platforms/xhs/adapter/xhs-runtime.js'});
  const before=await page.evaluate(()=>{
    for(const key of ['screen-main','chatview','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行'])
      localStorage.setItem('hqy.guide.'+key,'1');
    state=normalizeState(buildHeqinOpening());history=[];sceneCtx=null;phase='FOCUS_SELECT';UI.show('#screen-main');
    state.energy=100;
    routedModelReady=()=>true;
    configuredApi=()=>({apiKey:'offline',baseUrl:'https://local-rules.test',model:'offline',stream:false});
    window.calls=[];
    window.xhs={AI:{createModel:()=>({generateText:async spec=>{
      calls.push(spec);
      if(calls.length===1)throw Object.assign(Error('模拟额度用尽'),{code:'AI_QUOTA_EXCEEDED'});
      const who=sceneCtx.who;
      const payload={narrative:'',dialogueCheck:'none',scene:{state:'ongoing',who,
        parts:[{who,type:'say',to:'player',text:'昨夜下了一阵雨，廊下还有些积水。'}]}};
      return {choices:[{finish_reason:'stop',message:{content:JSON.stringify(payload)}}]};
    }})}};
    window.fetch=(url,opts)=>XhsRuntime.request(JSON.parse(opts.body),opts.signal);
    Game.maidTalk(state.servantIds[0]);
    const who=sceneCtx.who;
    for(let i=0;i<34;i++)sceneCtx.lines.push({who:'me',listener:who,text:i===15?'那封信由我亲自收着，再别送出去。':'闲话第'+i+'句。'},
      {who:'npc',name:who,text:'奴婢听明白了。'});
    window.snapshot=()=>JSON.stringify([state.time,state.inventory,state.energy,state.protagonist.silver]);
    return [snapshot(),sceneCtx.lines.length,sceneCtx.round];
  });
  const input=page.locator('#chatInput'),long='原稿之首'+ '家'.repeat(13000)+'原稿之尾';
  await input.fill(long);await tap('#chatDraft .go');
  await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!lastRequest?.busy);
  assert.equal((await input.inputValue()).length,long.length);
  assert.equal(await input.inputValue(),long);
  assert.equal(await page.locator('#chatBody .msg.me').count(),0);
  assert.deepEqual(await page.evaluate(()=>[snapshot(),sceneCtx.lines.length,sceneCtx.round,calls.length]),[...before,0]);
  const question='昨夜下雨了么？';
  await input.fill(question);await tap('#chatDraft .go');
  await page.locator('#errModal.on').waitFor();
  await tap('#errModal .btn-primary');
  await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!lastRequest?.busy&&calls.length>=2);
  assert.equal(await page.locator('#chatBody .msg.me').count(),1);
  const after=await page.evaluate(question=>[snapshot(),sceneCtx.lines.filter(r=>r.text===question).length,
    calls.map(c=>[c.messages.reduce((n,m)=>n+m.content.length,0),c.max_output_tokens,
      JSON.stringify(c.messages).includes('那封信由我亲自收着，再别送出去。')]),
    sceneCtx.lines.at(-1).text],question);
  assert.equal(after[0],before[0]);assert.equal(after[1],1);
  assert.equal(after[2].length,2);
  assert.ok(after[2].every(([size,max,heard])=>size<=12000&&max<=2048&&heard));
  assert.match(after[3],/积水/);
  await page.evaluate(()=>{
    Game.errBackHome();
    for(const key of ['宫务','宫务/行事'])localStorage.setItem('hqy.guide.'+key,'1');
    state.pending=Array.from({length:6},(_,i)=>({id:'p-'+i,text:'旧账'+i,work:{who:state.servantIds[0],note:'原始记录'.repeat(600),next:'等答复',due:state.turn+1}}));
    gongPane='行事';UI.openSheet('宫务');
  });
  const focus=page.locator('#focusText'),action='去内务府核对旧账。';
  await focus.fill(action);
  await page.locator('button[onclick="Game.customFocus()"]').tap();
  await page.waitForFunction(()=>phase==='FOCUS_SELECT'&&UI._focusDraft?.owner===state&&lastRequest===null);
  assert.equal(await focus.inputValue(),action);
  assert.deepEqual(await page.evaluate(()=>[snapshot(),calls.length]),[before[0],2]);
  console.log(width,'超长原稿退回、额度失败重试、中段拒绝和单次入账',after[2]);
});
