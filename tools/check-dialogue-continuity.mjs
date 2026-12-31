// 本地浏览器真实点按。独立页面拦下外网，在模型边界注入确定性回包。
import assert from 'node:assert/strict';
import {checkMobile,reportMobileFailure} from './rules-browser-fixture.mjs';

async function check({page,width,height,inside,tap}){
  const input=page.locator('#chatInput');
  const send=async words=>{
    await input.fill(words);await tap('#chatDraft .go');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!lastRequest?.busy);
  };
  const strategy=async()=>{
    await tap('#chatInterTrigger');await inside('#chatStrategyTrigger');
    await tap('#chatStrategyTrigger');await tap('#chatStrategyMenu .strategy-list button:first-child');
  };
  try{
    await page.evaluate(()=>{
      for(const key of ['screen-main','chatview','chatview/对证','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/chatStrategyMenu','chatview/言行'])
        localStorage.setItem('hqy.guide.'+key,'1');
      state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';UI.show('#screen-main');
      const who=palaceConsortIds(state).find(id=>npcLifeEligible(id));
      unlockNpc(who);
      const now=xunSerial(state.time);
      const npc=state.npcs[who];
      npc.profile??={};
      npc.profile.recent=['愿有朝一日能重游江南。'];
      npc.activityByXun={[now]:[{source:'亲见',text:'传来竹笋抽芽的消息。'},{source:'传闻',text:'据传在江南泛舟。'}],
        [now+1]:[{source:'亲见',text:'下旬才来的家信。'}]};
      window.audit={who,stories:[],drafts:[],hearings:[],verdicts:[]};
      const onError=Game.handleCallErr;
      Game.handleCallErr=function(e){audit.error=e.stack;return onError.call(this,e)};
      routedModelReady=()=>true;
      callModel=async(msg,opts)=>{
        if(opts.expect==='miaoyan'){
          audit.drafts.push(JSON.parse(msg));
          if(audit.delay)return new Promise(resolve=>{audit.release=()=>resolve('{"reply":"这一份已过时。"}')});
          return JSON.stringify({reply:'请先对验两本册子。'});
        }
        if(opts.expect==='dialogueReview')throw Error('闲谈或对证误入通用交割核收');
        const host=sceneCtx.supplyHearing?.host;
        if(host){
          const [body,...correction]=opts.messages[1].content.split('\n');
          const input=JSON.parse(body);
          if(opts.noRetry)audit.correction=correction.join('\n');
          if(input.整场对证){
            audit.verdicts.push(input);
            return JSON.stringify({narrative:'',supplyVerdict:{caseId:input.案号,action:'peace',stage:'done',success:true,effective:true,
              reason:'已说明两册的押记和经手一节，并提出保全签证、交还凭据的条件。',
              findings:['ledger','witness','request'].map(kind=>{
                const line=kind==='ledger'?'L1':'L2';
                return {kind,status:'applied',line,quote:input.整场对证.find(r=>r.line===line).text};
              }),
              evidence:[{kind:'ledger',line:'L1',applied:true},{kind:'witness',line:'L2',applied:true}]},
              statePatch:{palaceOffice:{name:'冒领'}}});
          }
          audit.hearings.push(input);
          const actor=audit.hearings.length===1?audit.who:host;
          const line=actor!==host?'我替他撤告。':audit.hearings.length===2?'两册的押记确有出入，签证怎么安置？':'条件记下了，等对方本人答复。';
          return JSON.stringify({narrative:'',scene:{state:'ongoing',who:actor,parts:[{who:actor,type:'say',text:line}]}});
        }
        audit.stories.push({msg,system:opts.messages[0].content,retry:!!opts.noRetry});
        const choice=sceneCtx.lines.at(-1).text,turn=audit.stories.length;
        const text=opts.noRetry?(turn===2?'那我独自去看，回来再与你说。':'我打算沿溪走到曲水亭。'):choice;
        const pace=opts.noRetry?undefined:{kind:'echo',who,basisQuote:choice,quote:text};
        return JSON.stringify({narrative:'',scene:{who,pace,state:'ongoing',parts:[{type:'say',who,to:'player',text}]},
          options:[],dialogueCheck:'none'});
      };
      Game.openScene({hasEvent:true,_ordinaryVisit:true,scene:{who,state:'ongoing',where:'御花园',when:fmtTime(),
        parts:[{type:'say',who,to:'player',text:'园中添了几株新竹，要同去瞧瞧么？'}]}});
    });
    const requests=['我这会儿不想去了，你自己去吧。','那你打算往哪里走？'];
    for(const q of requests)await send(q);
    const ordinary=await page.evaluate(()=>({stories:audit.stories,spoken:sceneCtx.lines.filter(x=>x.who==='me'||x.who==='npc').map(x=>x.text)}));
    assert.deepEqual(ordinary.stories.map(x=>x.retry),[false,true,false,true]);
    assert.deepEqual(ordinary.spoken.slice(-4),[requests[0],'那我独自去看，回来再与你说。',requests[1],'我打算沿溪走到曲水亭。']);
    for(const [i,req] of ordinary.stories.entries()){
      assert.equal(req.msg.split(requests[Math.floor(i/2)]).length,2);
      assert.doesNotMatch(req.system+req.msg,/下旬才来的家信|据传在江南泛舟/);
      assert.match(req.system+req.msg,/竹笋抽芽/);
    }
    await page.evaluate(()=>{
      // 隔离两次现场，不用普通来访的账充当本案原卷。
      sceneCtx=null;phase='FOCUS_SELECT';
      const now=xunSerial(state.time);
      state.schemes=[{id:'case-test',who:audit.who,fireAt:now,clueAt:now,stage:'发难',
        insider:'未揭内应',note:'未公开案底',supply:{ledger:true,witness:true,orderDue:now}}];
      Game.supplyCaseAction('peace','case-test');
    });
    await inside('#chatDraft');await strategy();
    assert.equal(await input.inputValue(),'请先对验两本册子。');
    const start=await page.evaluate(()=>({draft:audit.drafts[0],host:sceneCtx.who,accuser:audit.who,
      posted:sceneCtx.lines.filter(l=>l.who==='me').length,done:!!state.schemes[0].done}));
    assert.notEqual(start.host,start.accuser);
    assert.equal(start.draft.当前局面.主持人,start.host);
    assert.match(start.draft.当前局面.证人,/签/);
    assert.equal(start.posted,0);assert.equal(start.done,false);
    await input.fill('手写的陈述。');
    await page.evaluate(()=>{audit.delay=true});
    await tap('#chatMiaoRetry');
    await page.waitForFunction(()=>!!audit.release);
    await page.evaluate(()=>{state.schemes[0].supply.order=true;audit.release()});
    await page.waitForFunction(()=>!sceneCtx.miaoyan.busy);
    assert.equal(await input.inputValue(),'手写的陈述。');
    await page.evaluate(()=>{delete state.schemes[0].supply.order});
    const plea=['库房副册与领用簿押记不同，请对验此笔。','请保全经手人的签证。若对方交还凭据并当面撤告，我愿守口。'];
    for(const q of plea)await send(q);
    const check=await page.evaluate(()=>({heard:audit.hearings,host:sceneCtx.who,
      me:supplyHearingPlayerLines(sceneCtx.lines),done:!!state.schemes[0].done}));
    assert.equal(check.host,start.host);assert.equal(check.done,false);
    assert.equal(check.heard.length,3);
    assert.match(await page.evaluate(()=>audit.correction),/本案主持人/);
    assert.deepEqual(check.me,plea);
    assert.deepEqual(check.heard.map(h=>h.主控本轮),[plea[0],...plea]);
    assert.doesNotMatch(await page.locator('#chatBody').innerText(),/我替他撤告/);
    assert.match(await page.locator('#chatBody').innerText(),/等对方本人答复/);
    await tap('#chatEnd');await tap('#chatEnd');
    await page.waitForFunction(()=>audit.error||document.querySelector('#chatOpts button')?.textContent.includes('继续'));
    assert.equal(await page.evaluate(()=>audit.error),undefined);
    await page.locator('#chatOpts button').filter({hasText:'继续'}).waitFor();
    const end=await page.evaluate(()=>({verdicts:audit.verdicts,outcome:state.schemes[0].supply.disposition,
      closed:state.schemes[0].done,office:state.palaceOffice?.name||''}));
    assert.equal(end.verdicts.length,1);
    assert.deepEqual(end.verdicts[0].整场对证.filter(r=>r.line).map(r=>r.text),plea);
    assert.equal(end.outcome,'peace');assert.equal(end.closed,true);assert.equal(end.office,'');
    assert.doesNotMatch(JSON.stringify([start.draft,check.heard,end.verdicts]),/未公开案底|未揭内应|我替他撤告|这一份已过时/);
    for(const view of [...check.heard,end.verdicts[0]])assert.deepEqual(view.当前局面,start.draft.当前局面);
    console.log(width+'×'+height+' 两轮复述各纠偏一次、实际近况、锦囊改稿、慢回包、冒名与分轮撤告通过');
  }catch(error){
    await reportMobileFailure(error,{width,height,page,errors:[]},()=>({phase,error:audit.error,guide:document.querySelector('.panel-guide')?.innerText,
      chat:document.querySelector('#chatBody')?.innerText.slice(-200),opts:document.querySelector('#chatOpts')?.innerText.slice(-140),
      counts:[audit.stories.length,audit.drafts.length,audit.hearings.length,audit.verdicts.length]}),'dialogue-continuity.png');
  }
}
await checkMobile(check,[[320,640],[390,844],[740,360]]);
