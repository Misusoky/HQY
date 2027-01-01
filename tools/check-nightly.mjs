// 使用独立页面，不连接模型、共享笔墨或玩家存档。可选参数为独立 QA 导出档。
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {checkMobile} from './rules-browser-fixture.mjs';
const save=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')).state:null;
const echo='谢恩一句，朕记下了。令徽安好便好。既来了，坐片刻再走——朕这几页字，正缺个看的人。';
await checkMobile(async({page,tap,inside,width})=>{
  page.setDefaultTimeout(20000);
  await page.addScriptTag({path:'platforms/xhs/adapter/xhs-runtime.js'});
  await page.evaluate(({save,echo})=>{
    for(const key of ['screen-main','chatview','chatview/对证','chatview/交割','chatview/锦囊','chatview/chatInter','chatview/言行'])
      localStorage.setItem('hqy.guide.'+key,'1');
    window.boot=()=>{
      state=normalizeState(save?structuredClone(save):buildHeqinOpening());
      history=[];sceneCtx=null;phase='FOCUS_SELECT';UI.show('#screen-main');
      state.time={era:'熙宁',year:6,month:11,xun:'下旬'};
      state.energy=100;
    };
    boot();
    window.night={echo,requests:[],posted:[]};
    const finish=finishSupplyCase;
    finishSupplyCase=(sc,action)=>{night.posted.push(action);return finish(sc,action)};
    routedModelReady=()=>true;
    Game.handleCallErr=e=>{throw e};
    const reply=async(msg,opts)=>{
      if(night.reception&&!sceneCtx){
        const who=emperorKey(),met=night.reception==='met',text='你来了，坐下说说话吧。';
        return JSON.stringify({hasEvent:met,visitReception:night.reception,narrative:met?'“'+text+'”':'内侍通传后，你候在廊下。',
          scene:met?{state:'ongoing',who,where:npcVisitRoom(state,who),when:'十一月上旬·上午',
            parts:[{type:'say',who,to:'player',text}]}:undefined,changes:[],statePatch:{}});
      }
      const who=sceneCtx?.who;
      const role=sceneCtx?.supplyHearing;
      if(opts.expect==='dialogueReview'){return JSON.stringify({dialogueFacts:[],taskUpdates:[],dialogueGifts:[],sceneItemTransfers:[],residenceMove:null})}
      if(role&&JSON.parse(msg).整场对证){
        const line=supplyHearingPlayerLines(sceneCtx.lines)[0];
        const findings=[...supplyHearingEvidence(role.action),'request'].map(kind=>({kind,line:'L1',quote:line,status:'applied'}));
        return JSON.stringify({narrative:'',supplyVerdict:{action:role.action,caseId:role.id,findings}});
      }
      if(opts.storyAction==='close')return JSON.stringify({scene:{state:'resolve',who,parts:[{type:'say',to:'player',who,text:echo}]},
        narrative:'“'+echo+'”你行礼退下。',statePatch:{},changes:[]});
      const text=role?'这几处押记都已核过。':isEmperorInSave(state,who)?echo:'鸡脯两块，晒透的红参片只有三片，再没多的了。';
      return JSON.stringify({narrative:'',dialogueCheck:'none',scene:{state:'ongoing',who,parts:[{type:'say',who,to:'player',text}]}});
    };
    // Capture the final request after callModel adds narrative, exit and style guards.
    // The outer browser route rejects all network access as a second safeguard.
    const original=callModel;
    configuredApi=()=>({apiKey:'offline',baseUrl:'https://local-rules.test',model:'offline',stream:false});
    let response;
    window.fetch=async(url,opts)=>{
      if(url!=='https://local-rules.test/chat/completions')throw Error('非测试请求');
      night.requests.push(JSON.parse(opts.body).messages);
      return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:response}}]}),{headers:{'Content-Type':'application/json'}});
    };
    callModel=async(msg,opts)=>{
      response=await reply(msg,opts);
      if(!opts.messages)return response;
      return original(msg,{...opts,noRetry:true,noStream:true});
    };
  },{save,echo});
  const dismiss=async()=>{
    const overlay=page.locator('#palaceNewsModal.on #palaceNewsClose,#questModal.on button:visible,#promoteModal.on .rm-ops button:visible').first();
    for(let i=0;i<5&&await overlay.isVisible();i++)await overlay.tap();
  };
  const say=async text=>{
    await dismiss();
    await inside('#chatInput');
    await page.locator('#chatInput').fill(text);await tap('#chatDraft .go');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!lastRequest?.busy);
  };
  const end=async()=>{await tap('#chatEnd');await tap('#chatEnd');await page.locator('#chatOpts button:text-is("继续")').waitFor()};
  const before=await page.evaluate(()=>{
    const who=state.servantIds.includes('采薇')?'采薇':state.servantIds[0];
    if(!state.inventory.some(x=>x.name==='鸡脯'))state.inventory.push({name:'鸡脯',count:1});
    Game.maidTalk(who);
    return JSON.stringify([state.inventory,state.protagonist.silver]);
  });
  await say('现有鸡脯和红参各有多少？没有的照实回禀，不必买，也不必托人');
  const body=page.locator('#chatBody');
  assert.match(await body.innerText(),/鸡脯还剩一份，红参没有存货/);
  assert.doesNotMatch(await body.innerText(),/两块|三片/);
  assert.match(await page.evaluate(()=>night.requests[0][0].content),/"鸡脯":1,"红参":0/);
  assert.equal(await page.evaluate(()=>JSON.stringify([state.inventory,state.protagonist.silver])),before);
  for(const [action,words] of [['clear','领用簿多记了未领绸缎，与副册押记不符。请核销我名下的不实记录，解除暂扣。'],
    ['expose','副册押记与领用簿不符，我并未领绸缎。经手人已签证，存根签押与证词相合，指明皇后授意。请为我昭雪、查办。']]){
    await page.evaluate(action=>{
      boot();const now=xunSerial(state.time),who=palaceConsortIds(state).find(id=>state.npcs[id].rank==='皇后')||palaceConsortIds(state)[0];
      state.schemes=[{id:'night',who,fireAt:now,clueAt:now,stage:'发难',supply:{ledger:true,witness:true,order:true,orderDue:now}}];
      if(action==='expose'){
        const sc=state.schemes[0],count=night.requests.length;
        sc.supply.order=false;
        Game.supplyCaseAction(action,'night');
        if(sceneCtx||sc.done||night.requests.length!==count)throw Error('缺传令存根仍然开审');
        sc.supply.order=true;
      }
      Game.supplyCaseAction(action,'night');
    },action);
    await say(words);await end();
    assert.deepEqual(await page.evaluate(()=>[state.schemes[0].supply.disposition,!!state.schemes[0].done]),[action,true]);
    assert.equal(await page.evaluate(action=>{
      const balance=JSON.stringify([state.protagonist.silver,state.protagonist.points,state.time]);
      lastRequest?.run?.();
      return phase!=='NARRATING'&&night.posted.filter(v=>v===action).length===1&&
        JSON.stringify([state.protagonist.silver,state.protagonist.points,state.time])===balance;
    },action),true);
    await tap('#chatOpts .btn-primary');
    await dismiss();
  }
  for(const reception of ['waiting','refused','away','met']){
    await page.evaluate(reception=>{
      boot();night.reception=reception;Game.enterPlace('yangxin');
    },reception);
    await dismiss();
    const close=page.locator('.guide-close:visible').first();
    if(await close.isVisible())await close.tap();
    await tap('#placeActs button:has-text("求见")');
    if(reception==='met'){
      await tap('#incidentModal.on button:has-text("前往应对")');
      break;
    }
    await page.locator('#actModal.on').waitFor();
    assert.match(await page.locator('#actBody').innerText(),{waiting:/没等到传见/,refused:/没有准你入见/,away:/未能相见/}[reception]);
    assert.deepEqual(await page.evaluate(()=>[state.energy,!!sceneCtx]),[80,false]);
    await tap('#actModal button');await dismiss();
  }
  assert.match(await body.innerText(),/冬月下旬/);
  assert.equal((await body.innerText()).split('坐下说说话吧').length,2);
  await say('臣妾此番是来谢恩的，令徽今日安好，陛下不必挂心。');
  assert.ok((await body.innerText()).includes(echo));
  await end();
  assert.equal((await body.innerText()).split('谢恩一句').length,2);
  assert.match(await body.innerText(),/你行礼退下/);
  await tap('#chatOpts .btn-primary');
  await dismiss();
  const sizes=await page.evaluate(async()=>{
    boot();const out={};
    const actual=[];
    for(const req of night.requests){
      const fitted=await XhsRuntime.fit(req);
      actual.push(fitted.reduce((a,b)=>a+b.content.length,0));
      if(req[0].content.startsWith('只做事实复核，不写剧情。')){
        const original=JSON.parse(req.at(-1).content),after=JSON.parse(fitted.at(-1).content.split('\n【平台输出限制】')[0]);
        if(after.items?.列){
          const {列,行}=after.items;
          after.items=行.map(values=>Object.fromEntries(列.map((key,i)=>[key,values[i]])));
        }
        if(after.items?.按列读取){
          const items=[];
          for(const group of after.items.按列读取)for(const [id,...values] of group.行)
            items[id]=Object.fromEntries(values.map((v,i)=>[group.列[i+1],v]));
          after.items=items;
        }
        const packed=after.residence?.match(/住户为\[身份,人,殿\]：(\[.*?\])。每宫/);
        if(packed){
          const rows=JSON.parse(packed[1]).map(([宫室,list])=>({宫室,住户:list.map(([身份,人,殿])=>({身份,人,殿})),已定迁居:[]}));
          after.residence=after.residence.replace(/各宫均无已定迁居。.*?。每宫/,()=> '各宫实际住户和已定迁居：'+JSON.stringify(rows)+'。每宫');
        }
        if(JSON.stringify(original)!==JSON.stringify(after))throw Error('复核实录、物品或迁居记录有损');
        const busy=structuredClone(req);
        original.proposals=[{id:'P1',text:'尚待核准'}];
        busy.at(-1).content=JSON.stringify(original);
        if(busy.reduce((n,m)=>n+m.content.length,0)>12000){
          let blocked=false;
          try{await XhsRuntime.fit(busy)}catch(e){blocked=e.message.includes('尚未发送')}
          if(!blocked)throw Error('有提议时禁止套用空提议规则');
        }
      }
    }
    out.actual=actual;
    for(const kind of ['routine','appointment','event','settle']){
      const msgs=kind==='settle'?buildSettleMessages('结束'):buildMessages('问候',{kind});
      const original=msgs[0].content,raw=t=>t.split('动态进度的唯一依据').at(-1).split('\n')[2];
      try{
        const fit=await XhsRuntime.fit(msgs);
        out[kind]=[original.length,fit.reduce((a,b)=>a+b.content.length,0),(()=> {
          const decoded=JSON.parse(raw(fit[0].content));
          for(const [key,item] of Object.entries(decoded)){
            if(!item?.按列读取)continue;
            const rows=decoded[key]=item.原类型==='数组'?[]:{};
            for(const group of item.按列读取)for(const [id,...values] of group.行)
              rows[id]=Object.fromEntries(values.map((v,i)=>[group.列[i+1],v]));
          }
          // Object field order is immaterial. Array order and all values must round-trip.
          const canonical=x=>JSON.stringify(x,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
            Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
          return canonical(decoded)===canonical(JSON.parse(raw(original)));
        })()];
      }catch(e){out[kind]=[original.length,e.message]}
    }
    return out;
  });
  console.log(width,'行囊、份例案两路、开场和帝收尾通过，小红书样本',sizes);
  assert.ok(sizes.actual.length>=8&&sizes.actual.every(n=>Number.isInteger(n)&&n<=12000),JSON.stringify(sizes.actual));
  delete sizes.actual;for(const result of Object.values(sizes))assert.ok(result[1]<=12000&&result[2],JSON.stringify(sizes));
});
