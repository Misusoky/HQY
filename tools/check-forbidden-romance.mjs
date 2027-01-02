// node tools/check-forbidden-romance.mjs。浏览器所有请求都在本地拦截，不访问站点或真实模型。
import assert from 'node:assert/strict';
import {existsSync,readdirSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
// 跨旬读档和三个视口均使用同一批脚本。
const scripts=new Map(readdirSync(resolve(root,'js')).filter(name=>name.endsWith('.js')).map(name=>{
  const file=resolve(root,'js',name);
  return [file,readFileSync(file)];
}));
const host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
async function run(width,height){
  const mobile=width<600;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    serviceWorkers:'block',locale:'zh-CN',reducedMotion:'reduce'});
  page.setDefaultTimeout(10000);
  page.setDefaultNavigationTimeout(30000);
  const errors=[],calls=[],journals=[],replies=[],screens=process.env.HQY_SHOTS;
  const shot=async name=>{if(screens)await page.screenshot({path:resolve(screens,width+'-'+name+'.png')})};
  page.on('pageerror',e=>errors.push(String(e.stack)));
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin==='https://model.invalid'){
      const text=route.request().postDataJSON().messages.at(-1).content;
      // 同旬另有独立的六宫近况请求。留下它的上下文以检查私信隔离，不替六宫编写日记。
      let input;
      try{input=JSON.parse(text)}catch{
        if(!text.includes('【本期群像】'))errors.push('意外的非结构化请求 '+text.slice(0,40));
        journals.push(text);
      }
      if(input)calls.push(input);
      const reply=!input?{statePatch:{npcLife:{}}}:input.proposal?{...input.format,verdict:'confirmed'}:
        input.format?.id?.startsWith('opening-')?{...input.format,narrative:`你看见${input.profile.name}在${input.scene.where}停步。${input.scene.duty||''}${input.near.map(w=>w.name).join('、')}` ,say:input.firstMeeting?`见过${input.player.address}。今日也来此处走走？`:'你来了，可还记得我们上次所谈之事？'}:await replies.shift()?.(input);
      if(!reply)errors.push('意外请求 '+Object.keys(input||{}));
      return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[{
        finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(reply||{})}}]}});
    }
    const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==host||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
    if(scripts.has(file))return route.fulfill({contentType:'application/javascript',body:scripts.get(file)});
    await route.fulfill({path:file});
  });
  await page.addInitScript(()=>{
    let seed=239;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  });
  const $=sel=>page.locator(sel).first();
  const pause=()=>page.waitForTimeout(290);
  const tap=async sel=>{
    if(mobile)await $(sel).tap();else await $(sel).click();
    await pause();
    assert.deepEqual(errors,[]);
  };
  const dismiss=async()=>{
    await pause();
    for(let i=0;i<6;i++){
      // 等待 MutationObserver 挂载引导、完成定位；即便在低帧率下也不用强制穿透点击。
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
      const el=await $('.guide-close:visible').isVisible()?'.guide-close:visible':'#palaceNewsModal.on #palaceNewsClose:visible,#questModal.on button:visible,#promoteModal.on .rm-ops button:visible';
      if(!await $(el).isVisible())return;
      await tap(el);
    }
  };
  const seen=[];
  const guide=async(expected,count)=>{
    for(let i=0;i<count;i++){
      await $('.guide-layer[style*="visible"] .panel-guide').waitFor();
      await page.waitForTimeout(200);
      const step=await page.evaluate(()=>{
        const rect=sel=>document.querySelector(sel).getBoundingClientRect();
        const ring=rect('.guide-ring'),tip=rect('.panel-guide'),copy=document.querySelector('.guide-copy');
        const hit=document.elementFromPoint(ring.left+ring.width/2,ring.top+ring.height/2);
        return {name:document.querySelector('.guide-head strong').textContent,text:copy.innerText,
          fits:tip.left>=0&&tip.right<=innerWidth+1&&tip.top>=0&&tip.bottom<=innerHeight+1&&
            (tip.top>=ring.bottom||tip.bottom<=ring.top)&&copy.scrollHeight<=copy.clientHeight+1,
          reachable:!!hit&&!hit.closest('.panel-guide')};
      });
      assert.ok(step.fits&&step.reachable,JSON.stringify(step));
      seen.push(step.name);
      if(i===0)assert.match(step.name+step.text,expected);
      if(i<count-1)await tap('.guide-advance');
    }
    await tap('.guide-close');
  };
  const portrait=async()=>{
    const {key,src,surname}=await page.evaluate(()=>{
      const id=sceneCtx.who;
      return {key:Romance.cast[id].portrait,src:avatarOf(id),surname:Romance.label(state,id)[0]};
    });
    const url='assets/avatars/'+key+'.jpg',present=existsSync(resolve(root,url));
    assert.equal(src,present?url:'');
    if(!present)assert.equal(await $('#chatAva .av-fb').innerText(),surname);
    else assert.deepEqual(await $('#chatAva img').evaluate(async img=>{
      await img.decode();
      return [img.getAttribute('src'),img.naturalWidth,img.naturalHeight];
    }),[url,384,384]);
  };
  const end=async()=>{
    const meeting=await page.evaluate(()=>!!sceneCtx?.romance?.session);
    await tap('#chatEnd');await tap('#chatEnd');
    if(meeting||await page.evaluate(()=>!!sceneCtx?.romance?.settlementShown)){
      assert.match(await $('#chatBody').innerText(),meeting?/当前关系：/:/本次说明已记入/);
      assert.equal(await page.evaluate(()=>$('#chatOpts').innerHTML===Game.dialogueContinue()),true);
      await tap('#chatOpts .btn-primary');
    }
    assert.equal(await $('#chatview').isVisible()&&await page.evaluate(()=>$('#chatview').classList.contains('on')),false);
    await dismiss();
  };
  const plan=over=>replies.push(c=>{
    const say=over.say||'我也愿意。';
    if(c.choices&&Object.hasOwn(c.format,'decision')){
      const decision=over.visit||over.gift;
      assert.ok(c.choices.includes(decision),'实际选择须由本次物件或邀帖许可');
      return {...c.format,decision,basis:c.words,say,...(over.gift?{act:'他伸手接过荷包。'}:{})};
    }
    return {...c.format,act:c.duty?'他向你点头。':'',you:'yes',he:'yes',basis:c.words,reply:say,say,...over};
  });
  const speak=async(words,over)=>{
    plan(over);
    await $('#chatInput').fill(words);
    await tap('#chatDraft .go');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE');
    assert.equal(await $('.chat-warn').count(),0,await $('#chatOpts').innerText());
    assert.ok((await $('#chatBody').innerText()).includes(over.say||'我也愿意。'));
  };
  const giveBag=async()=>{
    await tap('#chatInterTrigger');await tap('#chatInter button:text-is("物品")');await dismiss();
    await tap('#sheet button:has-text("绣梅荷包")');
    assert.match(await $('#actChip').innerText(),/绣梅荷包/);
    await speak('这一只荷包，请你收下。',{gift:'give',say:'多谢，我收下了。'});
    const gift=calls.at(-1);
    assert.equal(gift.proposal.gift,'give');
    assert.equal(gift.context.item,'绣梅荷包');
    assert.equal(gift.proposal.you,'yes');assert.equal(gift.proposal.he,'yes');
    return page.evaluate(()=>sceneCtx.romance.session.p.memories.at(-1).piece);
  };
  const waitGift=async()=>{
    const token=await page.evaluate(()=>Romance.cast[sceneCtx.who].keepsake);
    await speak('那一件是你常带着的吗？',{gift:'offer',you:'unclear',he:'yes',act:'',say:'你愿意收下这件'+token+'吗？'});
    const source=calls.at(-1).proposal.id;
    assert.equal(await page.evaluate(()=>sceneCtx.romance.session.p.offered),source);
    await speak('我愿收，晚些时候再交给我。',{say:'我先收好，等你方便。',act:''});
    assert.deepEqual(await page.evaluate(name=>[sceneCtx.romance.session.p.offered,state.inventory.filter(x=>x.name===name).length],token),[source,0]);
    return {source,token};
  };
  const exchange=async({source,token},piece)=>{
    await speak('现在我可以收下了。',{gift:'accept',act:'他把'+token+'交到你手里。',say:'给你。'});
    assert.equal(calls.at(-1).context.pendingGift.source,source);
    assert.equal(await page.evaluate(name=>state.inventory.filter(x=>x.name===name&&x.pieceId===sceneCtx.romance.session.p.token).length,token),1);
    await speak('请把我先前送的荷包还给我。',{gift:'return',act:'他把原来那只绣梅荷包还给你。',say:'这就是你送我的那只。'});
    assert.equal(calls.at(-1).context.returning,'绣梅荷包');
    assert.deepEqual(await page.evaluate(piece=>{
      const rec=state.keepsakeBook.records.find(x=>x.id===piece);
      return [rec.owner,rec.events.map(e=>e.kind),state.inventory.filter(it=>it.pieceId===piece).length];
    },piece),['player',['交付','退回'],1]);
  };
  const go=async name=>{
    await page.evaluate(k=>Game.enterPlace(k),name);
    await $(['garden','qushui'].includes(name)?'#placeActs button:has-text("闲逛")':'[data-romance-meet="'+name+'"]').waitFor();
    await pause();
  };
  const walk=async()=>{
    assert.equal(await $('#placeActs [data-romance-meet]').count(),0);
    // 只固定此次闲逛同步抽选，开场请求发出前后不改其他测试的随机数。
    await page.evaluate(()=>{
      const walk=Game.gardenWalk;
      Game.gardenWalk=function(){
        Game.gardenWalk=walk;
        const random=Math.random;
        try{Math.random=()=>0.43;return walk.call(this)}
        finally{Math.random=random}
      };
    });
    await tap('#placeActs button:has-text("闲逛")');
  };
  const reload=async()=>{
    const current=await page.evaluate(()=>state.turn);
    await page.reload();
    // 封面稍后才将“继续本机进度”改为档内旬数，两种文案对应同一个按钮。
    await page.waitForFunction(t=>document.querySelector('#btnContinue').textContent.includes('第'+xunNoOf(t)+'旬'),current);
    await tap('#btnContinue');
    await page.waitForFunction(t=>phase==='FOCUS_SELECT'&&state?.turn===t,current);
    await page.waitForTimeout(900);await dismiss();
  };
  const setup=async()=>{
    await page.goto(host);
    await tap('#updateNotice.on button');
    await page.evaluate(()=>{
      saveSettings({...loadSettings(),apiKey:'offline',baseUrl:'https://model.invalid/v1',model:'offline',stream:false,bgm:false});
      const player={name:'许安',adult:true,silver:60,rank:'答应',family:'官员',attributes:{体质:60,忌惮:10}};
      const save=buildOpeningWorld(player).state;
      state=normalizeState(save);history=[];phase='FOCUS_SELECT';
      state.energy=100;state.inventory=[{name:'绣梅荷包',count:2,kind:'礼物',crafted:true,usable:false}];
      const maid=activePersonalMaids(state)[0].id;
      setServantAffinity(maid,70,state);
      saveActionProgress(true);
      Game.continueGame();
    });
    await page.waitForTimeout(800);await dismiss();
  };
  try{
    await setup();
    await go('garden');
    await guide(/御花园闲逛花 10 点精力「闲逛」/,2);
    assert.match(seen.at(-1),/园中偶遇/);
    await page.waitForSelector('#toast.on',{state:'hidden'});
    await shot('garden');
    const openingBefore=calls.length;
    await walk();
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!!sceneCtx?.romance?.session);
    assert.deepEqual(await page.evaluate(()=>[state.energy,state.walkCount]),[90,1]);
    assert.equal(calls.length,openingBefore+1);
    assert.equal(calls.at(-1).firstMeeting,true);
    assert.match(await $('#chatBody').innerText(),/见过/);
    await guide(/自由说话/,3);
    const id=await page.evaluate(()=>sceneCtx.who);
    assert.equal(await page.evaluate(()=>Romance.cast[sceneCtx.who].role),'prince');
    await portrait();
    await shot('chat');
    await tap('#chatInterTrigger');await dismiss();
    await tap('#chatInter button:text-is("试探心意")');
    assert.match(await $('#chatInput').inputValue(),/情分/);
    await speak('你谈的事很有意思。以后可以托人递信问你吗？',{step:'friend',mail:'open',say:'我很愿与你交个朋友，日后也可托人捎信。'});
    const princeBag=await giveBag(),princeOffer=await waitGift();
    assert.equal(await page.evaluate(()=>state.inventory[0].count),1);
    await end();
    await page.evaluate(()=>UI.openSheet('宫谱'));
    await guide(/想了解一个人/,3);
    assert.match(seen.at(-1),/在哪里遇见/);
    await tap('[data-romance-id="'+id+'"]');
    await guide(/如今的关系/,3);
    await page.evaluate(()=>{$('#sheetBody').scrollTop=0;$('.npcbody').scrollTop=0});
    await pause();
    assert.equal(await $('#sheet .npc-portrait .nd-nm').innerText(),await page.evaluate(id=>Romance.label(state,id),id));
    assert.match(await $('#sheet .portrait-bond').innerText(),/相熟/);
    await shot('detail');
    await tap('[data-private="invite"]');
    await guide(/改写邀帖/,1);
    await shot('invite');
    const draft=await $('#familyCompose textarea').inputValue();
    const beforeInvite=await page.evaluate(()=>[state.energy,state.inviteTurn,state.romance.seq]);
    await $('#familyCompose textarea').fill('先前说本旬相见，还是改日再议吧。');
    replies.push(c=>{assert.ok(c.choices.includes('none'));return {...c.format,decision:'none',basis:c.words}});
    await tap('#familyComposeSend');
    assert.match(await $('#familyComposeStatus').innerText(),/未递出/);
    assert.deepEqual(await page.evaluate(()=>[state.energy,state.inviteTurn,state.romance.seq]),beforeInvite);
    await $('#familyCompose textarea').fill(draft);
    plan({visit:'agree',say:'就依约在此等你。'});
    await tap('#familyComposeSend');
    await dismiss();
    await tap('#actModal button:visible');
    await page.evaluate(()=>UI.openSheet('宫务'));
    await dismiss();
    await tap('#sheetBody [onclick*="待办详情"]:has-text("赴约")');
    await guide(/这张帖/,1);
    const appointmentBefore=calls.length;
    await tap('#sheetBody button:text-is("赴约")');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&!!sceneCtx?.romance?.session);
    assert.equal(calls.length,appointmentBefore+1);
    assert.equal(calls.at(-1).firstMeeting,false);
    assert.ok(calls.at(-1).appointment);
    assert.match(await $('#chatBody').innerText(),/你来了/);
    assert.equal(await page.evaluate(()=>sceneCtx?.romance?.session.visit.status),'attended');
    await speak('你最近在忙些什么？',{say:'我来这里走一走。'});
    await end();
    await page.evaluate(k=>UI.openSheet('NPC详情',null,k),id);
    await dismiss();
    await tap('[data-private="letter"]');
    await guide(/递什么话/,1);
    await $('#familyCompose textarea').fill('上次说的事情，后来可有进展？');
    let late;
    replies.push(c=>new Promise(resolve=>{late=()=>resolve({...c.format,say:'旧回话。'})}));
    await tap('#familyComposeSend');
    assert.equal(await $('#familyComposeCancel').innerText(),'取消发送');
    assert.equal(await $('#familyCompose textarea').isDisabled(),true);
    await tap('#familyComposeCancel');
    late();
    await pause();
    assert.equal(await $('#familyCompose textarea').inputValue(),'上次说的事情，后来可有进展？');
    assert.equal(await $('#familyCompose textarea').isDisabled(),false);
    assert.equal(await page.evaluate(()=>state.familyHouse.mail.filter(m=>m.romance).length),0);
    plan({say:'你问的事，已有些眉目。'});
    await tap('#familyComposeSend');
    await dismiss();
    assert.equal(await page.evaluate(()=>state.familyHouse.mail.filter(m=>m.romance).length),1);
    assert.doesNotMatch(await $('#sheetBody').innerText(),/已有些眉目/);
    await tap('#sheet .sheet-close');
    replies.push(c=>({receipt:c.receipt,who:c.who,action:'question',to:'',say:'递信的事，你可还有什么要嘱咐？'}));
    const turn=await page.evaluate(()=>state.turn);
    await page.evaluate(()=>Game.nextTurn());
    await page.waitForFunction(turn=>state.turn===turn+1&&JSON.parse(localStorage.getItem(SV.cur)).turn===state.turn,turn);
    assert.equal(await page.evaluate(()=>state.romance.traces[0]?.status),'question');
    assert.doesNotMatch(journals.join(''),/上次说的事情|已有些眉目|托人递信|相约|秘密恋人/);
    assert.doesNotMatch(JSON.stringify(calls.at(-1)),/明日可有空|上次说的事情|已有些眉目|相熟|恋人/);
    await reload();
    assert.equal(await page.evaluate(k=>Romance.person(state,k).stage,id),'friend');
    assert.equal(await page.evaluate(()=>state.familyHouse.mail.find(m=>m.romance).stage),'reply');
    assert.deepEqual(await page.evaluate(()=>state.romance.traces.map(t=>t.status)),['question']);
    await page.evaluate(()=>UI.openSheet('宫务'));
    await dismiss();
    await tap('[onclick*="readFamilyMail"]');
    await dismiss();
    assert.match(await $('#sheetBody').innerText(),/已有些眉目/);
    await tap('#sheet .sheet-close');
    await page.evaluate(()=>UI.openSheet('布局'));await dismiss();
    await tap('#sheet button:text-is("暗流账")');
    await dismiss();await shot('ledger');
    await tap('[data-romance-question]');
    await guide(/愿意如何回应/,1);
    assert.match(await $('#chatBody').innerText(),/递信的事/);
    replies.push(c=>({receipt:c.receipt,who:c.who,action:'protect',to:'',say:'你放心，这件事我会守口。'}));
    await $('#chatInput').fill('只是一封寻常的书信，请你为我保密。');
    await tap('#chatDraft .go');
    assert.match(await $('#chatBody').innerText(),/会守口/);
    await end();
    assert.equal(await page.evaluate(()=>state.romance.traces[0].status),'protect');
    await page.evaluate(()=>Game.mapGo('出宫'));
    await guide(/腰牌/,2);
    assert.match(seen.at(-1),/过客/);
    await tap('[data-romance-meet="gate"]');
    assert.equal(await page.evaluate(()=>Romance.cast[sceneCtx.who].role),'guard');
    await portrait();
    await speak('你们什么时候换班？',{say:'你慢行，再过半个时辰才换。'});
    const guard=await page.evaluate(()=>sceneCtx.who);
    await speak('我愿交你这个朋友。',{step:'friend',say:'往后便是朋友。'});
    const guardBag=await giveBag();
    assert.notEqual(guardBag,princeBag);
    await exchange(await waitGift(),guardBag);
    assert.equal(await page.evaluate(()=>sceneCtx.romance.session.p.stage),'friend');
    await end();
    assert.equal(await $('#sheetTitle').textContent(),'出宫');
    await tap('#sheet .sheet-close');
    // 推进到次班，持牌者仍能在宫门停下，也可直接通过门禁，在护送的那一市见到本人。
    const market=await page.evaluate(()=>{
      state.time=advanceTime(state.time,false);state.turn++;state.energy=100;
      state.inventory.push({name:'出宫腰牌',src:'御赐',count:1});
      Game.mapGo('出宫');
      return ['eastMarket','westMarket'].find(place=>Romance.ids.some(id=>Romance.assignment({...state,outsidePalace:'pass'},id,place)));
    });
    await dismiss();
    assert.equal(await $('[data-romance-meet="gate"]').count(),1);
    assert.ok(['eastMarket','westMarket'].includes(market));
    const destination=market==='eastMarket'?'东市':'西市';
    assert.ok((await $('#sheet').innerText()).includes('当班侍卫会护送至'+destination+'，可在宫门或抵达后交谈（本旬一次）'));
    await tap('#sheet button:has-text("持腰牌出宫")');
    await dismiss();
    assert.equal(await page.evaluate(()=>state.outsidePalace),'pass');
    await tap('#cityview button[onclick*="'+market+'"]');await dismiss();
    await tap('[data-romance-meet="'+market+'"]');
    await dismiss();
    assert.match(await $('#chatBody').innerText(),/护送/);
    await portrait();
    await speak('多谢你一路相送。',{say:'你且慢行，回宫时记得带好腰牌。'});
    await end();
    assert.equal(await page.evaluate(()=>state.outsidePalace),'pass');
    await tap('#cityview button:has-text("回宫")');await dismiss();
    assert.equal(await page.evaluate(()=>cityTripActive(state)),false);
    // 接入实际的节宴收场。散席按钮不代为见面，也不让普通席客读到席外的往来。
    const queen=await page.evaluate(()=>{
      for(let i=0;i<24&&!festivalOf(state.time);i++){state.time=advanceTime(state.time,false);state.turn++}
      state.lastFestSerial=xunSerial(state.time);state.energy=100;
      const who=Object.keys(state.npcs).find(w=>rankTitleOf(state.npcs[w]?.rank)==='皇后');
      const p={_fest:festivalOf(state.time),hasEvent:true,scene:{state:'ongoing',who,where:'殿中',
        parts:[{type:'say',who,text:'大家散了吧。'}]},statePatch:{},changes:[]};
      Game.openScene(p);
      Game._sceneResolve({hasEvent:false,narrative:'你随众人起身。',changes:[],statePatch:{},scene:{state:'resolve',parts:[]}});
      return who;
    });
    await dismiss();
    await tap('[data-romance-meet="feast"]');
    await dismiss();
    assert.equal(await page.evaluate(()=>sceneCtx.romance.session.near[0]),queen);
    assert.equal(await page.evaluate(()=>state.energy),100);
    await portrait();
    await speak('方才席上的事，你怎么看？',{say:'我只顾听曲子了。'});
    await end();
    assert.equal(await page.evaluate(()=>phase),'FOCUS_SELECT');
    // 再遇同一人。真实页面只把建议填入草稿，按次确认后才能亲近，收回心意也能跨档。
    const where=await page.evaluate(id=>{
      for(let i=0;i<8;i++){
        SocialVisits.expire(state);state.turn++;state.time=advanceTime(state.time,false);state.energy=100;
        const place=['garden','qushui'].find(k=>!Romance.meetingReason(state,id,k));
        if(place)return place;
      }
    },id);
    assert.ok(where);
    await go(where);await dismiss();
    if(where==='garden')await walk();
    else{
      // 本用例验收已相识王爷再会，固定在宗室份额中命中；不再通过已取消的见礼按钮。
      await page.evaluate(()=>{const stroll=Game.poetryStroll;Game.poetryStroll=function(){
        Game.poetryStroll=stroll;const random=Math.random;
        try{Math.random=()=>.43;return stroll.call(this)}finally{Math.random=random}
      }});
      await tap('#placeActs button:has-text("闲逛")');
    }
    await dismiss();
    assert.equal(await page.evaluate(()=>sceneCtx.who),id);
    await exchange(princeOffer,princeBag);
    await speak('我确实喜欢你，你可也有意？',{step:'mutual',say:'与你几次相见，我也动了心。'});
    await speak('你若也愿意，我们便悄悄相恋。',{step:'secret',say:'我愿意，先只你我知道。'});
    assert.match(await $('#chatBody').innerText(),/秘密恋人/);
    await tap('#chatInterTrigger');await dismiss();
    await tap('#chatInter button:text-is("亲近")');
    assert.match(await $('#chatInput').inputValue(),/牵/);
    assert.equal(await page.evaluate(()=>sceneCtx.romance.session.p.memories.filter(x=>x.step==='touch').length),0);
    await speak('我愿意牵你的手。',{step:'touch',act:'他轻轻牵起你的手。'});
    assert.match(await $('#chatBody').innerText(),/轻轻牵起你的手/);
    await speak('我想收回心意，退回朋友。',{step:'withdraw',you:'no',he:'unclear',say:'好，我尊重你的意思。'});
    assert.equal(await $('#chatInter button:text-is("亲近")').count(),0);
    assert.equal(await $('#chatInter button:text-is("缓和")').count(),1);
    await end();
    await reload();
    assert.deepEqual(await page.evaluate(id=>{
      const p=Romance.person(state,id);
      return [p.stage,p.boundary?.by,p.memories.filter(x=>x.step==='touch').length,state.romance.traces.length];
    },id),['friend','you',1,1]);
    for(const [who,piece] of [[id,princeBag],[guard,guardBag]]){
      const proof=await page.evaluate(({who,piece})=>{
        const p=Romance.person(state,who);
        const held=id=>state.inventory.filter(it=>it.pieceId===id).length;
        return [held(piece),held(p.token),p.memories.filter(m=>m.gift!=='none').map(m=>m.gift),!!p.offered];
      },{who,piece});
      assert.deepEqual(proof,[1,1,['give','offer','accept','return'],false]);
    }
    assert.equal(replies.length,0);assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'本地模拟',calls.length,'次，引导',seen.length,'步，通过');
  }catch(e){
    await shot('error');
    console.error(await page.evaluate(()=>({phase,screen:document.querySelector('.screen.active')?.id,
      modal:[...document.querySelectorAll('dialog[open],.restmodal.on,.sheet.on,.chatview.on')].map(el=>el.id),
      sheet:$('#sheetTitle')?.textContent,chat:$('#chatOpts')?.innerText,tip:$('.guide-copy')?.textContent,
      queue:$('#familyComposeStatus')?.innerText})),errors);
    throw e;
  }finally{await page.close()}
}
try{for(const [width,height] of [[320,640],[360,720],[390,844],[1280,800]])await run(width,height)}
finally{await browser.close()}
