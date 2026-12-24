// node tools/check-destiny-mobile.mjs 需要 Playwright 和 Chromium。内测域名和模型回复均由本地拦截。
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../',import.meta.url));
const host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
});
const errors=[];
const scene=(who,line)=>({hasEvent:true,visitReception:'met',narrative:'',scene:{
  state:'ongoing',who,where:'中宫',parts:[{type:'say',who,text:line}]},statePatch:{},changes:[]});
const end=()=>({hasEvent:false,narrative:'你告辞回了住处。',changes:[],statePatch:{},scene:{state:'resolve',parts:[]}});
const replies=[];
const useInk=!!process.env.INK_SCROLL;
const inkRequests=new Set(),settled=new Set();
async function routeRequest(route){
  const url=new URL(route.request().url());
  const ink=url.origin===host&&url.pathname==='/api/trial/chat';
  if(useInk&&url.origin===host&&url.pathname==='/api/trial/status')
    return route.fulfill({json:{active:true,available:true,enabledInkTypes:['songyan','hui'],ink:1898,remaining:1898324}});
  if(useInk&&url.origin===host&&url.pathname==='/api/trial/settle'){
    const {actionId,inkReceipt}=route.request().postDataJSON();
    if(!inkRequests.has(actionId)||inkReceipt!=='mock-'+actionId||settled.has(actionId))errors.push('回执不匹配');
    settled.add(actionId);
    return route.fulfill({json:{ok:true}});
  }
  if(ink||url.origin==='https://model.invalid'){
    const body=route.request().postDataJSON();
    if(ink!==useInk)errors.push('剧情走错接口');
    if(ink){
      if(body.inkType!=='songyan'||!body.actionId||route.request().headers().authorization)errors.push('松烟墨路由错误');
      inkRequests.add(body.actionId);
    }

    const content=route.request().postDataJSON().messages.at(-1).content;
    const data=JSON.parse(content.slice(content.indexOf('{"可出场"')).split('\n')[0]);
    const cast=data.分工||{},decision=data.已定行动;
    if(!body.messages.some(m=>m.role==='system'&&m.content.includes('"现称"')))errors.push('缺主控现称');
    if(data.可出场.some(x=>!x.当面称主控||!x.宫中身份||!x.位份||!x.交情))errors.push('缺人物礼数 '+data.章);
    const item=decision?{role:'narr',line:'案前静了片刻，纸角微微卷起。'}:replies.shift();
    const reply=item&&scene(cast[item.role],item.line);
    if(item?.role==='narr')reply.scene.parts=[{type:'narr',text:item.line}];
    if(decision)reply.scene.parts.push(decision.回应人?{type:'say',who:decision.回应人,text:'这一节可要看仔细了。'}:{type:'narr',text:'捧着册子的手往前送了送。'});
    if(item?.extra)reply.scene.parts.push(...item.extra);
    if(item?.lead)reply.scene.parts.unshift({type:'say',who:cast.high,text:item.lead});
    if(!reply)errors.push('意外的模型调用');
    if(reply&&data.章==='空席'&&!item.extra){
      if(decision){delete reply.scene;Object.assign(reply,{who:decision.回应人,say:'原席还空着，谁能为这张签作证？'});}
      else reply.scene.parts=JSON.stringify([{role:'对白',name:cast[item.role],utterance:item.line}]);
    }
    return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{...(ink?{inkReceipt:'mock-'+body.actionId}:{}),choices:[{
      finish_reason:'stop',message:{role:'assistant',content:JSON.stringify(reply||end())}}]}});
  }
  const file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
  if(url.origin!==host||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
  return route.fulfill({path:file});
}

async function run(id,alt){
  const page=await browser.newPage({viewport:alt?{width:360,height:720}:{width:390,height:844},
    deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'zh-CN',serviceWorkers:'block',reducedMotion:alt?'reduce':'no-preference'});
  // 固定只用于回归的随机序列，避免偶发来访、开局人选变化挤掉预定操作。
  await page.addInitScript(()=>{
    let seed=1549;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  });
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',routeRequest);
  page.setDefaultTimeout(10000);
  const $=s=>page.locator(s).first();
  const tap=async s=>{await $(s).tap();await page.waitForTimeout(360)};
  const close=()=>tap('.guide-close'),dismiss=async()=>{if(await $('.guide-close').count())await close()};
  const silent=async()=>{await page.waitForTimeout(180);assert.equal(await $('.guide-layer').count(),0)};
  const keys=()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('hqy.guide.')).sort());
  async function notices(){
    for(let i=0;i<5;i++){
      const button=$('#palaceNewsModal.on #palaceNewsClose,#questModal.on button,#promoteModal.on .rm-ops button');
      if(!await button.isVisible())break;
      if(await $('#questModal.on').count()&&await page.evaluate(()=>scrollNoticeStage(Game._questNotice))){
        const label=await $('#questTitle').innerText(),tip=await $('#questBody').innerText();
        assert.match(label,/绘卷/);assert.match(tip,/绘卷/);assert.doesNotMatch(tip,/宫务 · 行事/);
        console.log('章节提醒',tip.split('\n')[0]);
      }
      await button.tap();await page.waitForTimeout(420);
    }
  }
  const resume=async()=>{
    await tap('button:text-is("继续本机进度")');
    await page.waitForTimeout(1800);await notices();
  };
  try{
    await page.goto(host);
    for(const s of ['button:text-is("开新档")','button:text-is("下一步")','button:text-is("以此档案入宫")',
        'button:text-is("继续"):visible','button:text-is("继续"):visible','button:text-is("入梦")',
        'button:has-text("'+({fan:'翻手为云',tong:'白首同心',an:'长乐岁安'})[id]+'")','#dreamConfirm']){
        await tap(s);
        await silent();
      }
    await page.waitForTimeout(1700);
    await silent();
    assert.deepEqual(await keys(),[]);

    await page.evaluate(()=>{
      saveSettings({...loadSettings(),apiKey:'local',baseUrl:'https://model.invalid/v1',model:'local',stream:false,bgm:false});
      for(const who of palaceConsortIds(state)){unlockNpc(who,'初识');state.relationships[who]={type:'好感',value:65}}
      DestinyScenes.noteContacts(state);persistCurrent();
    });
    if(useInk)await page.evaluate(()=>{
      saveSettings({...loadSettings(),apiKey:'',storyApiProfile:'@ink-songyan',otherApiProfile:''});
      state.turn=45;persistCurrent();
    });
    const send=async text=>{
      await $('#chatInput').fill(text);await tap('#chatDraft .go');
      await page.waitForFunction(()=>!document.querySelector('#chatOpts .typing'));
    };
    const open=async(k,role,line)=>{
      await notices();
      await tap('#hsScroll');await dismiss();
      if(k===1&&id==='fan'&&line){
        assert.equal(await page.locator('dialog[open]').count(),1);
        const original=await $('#fanScrollBody').innerText();
        await page.screenshot({path:'/tmp/scroll-'+alt+'.png'});
        await tap('#fanScrollDialog .sheet-close');
        await page.evaluate(()=>UI.openSheet('命途'));await page.waitForTimeout(400);
        assert.equal(await $('#fanScrollBody').innerText(),original);
        assert.equal(await $('#sheet.on').count(),0);
      }
      if(line)replies.push({role,line});
      await tap('[data-chapter="'+k+'"]');await page.waitForSelector('#chatInput');await dismiss();
      assert.equal(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),true);
    };
    const reload=async()=>{await page.reload();await resume()};
    const done=async k=>{
      await page.waitForSelector('#chatOpts button:text-is("继续")');
      const snapshot=()=>page.evaluate(()=>[state.mainLine.stage,state.chronicle.length,state.protagonist.points,state.mainLine.destinyBook.chapters[state.mainLine.stage-1]?.memory]);
      const before=await snapshot();
      assert.equal(before[0],k+1);
      assert.ok(before[3].result);
      await page.evaluate(()=>{Game.finishDestinyScene();Game.sceneEnd()});
      if(k===1&&alt)await reload();
      else await tap('#chatOpts button:text-is("继续")');
      assert.deepEqual(await snapshot(),before);
    };
    const [intro,choice,reply,second,answer,verdict]={
      fan:['我的座签教人挪到柱后了。',alt?'让她坐东首，离记事的人近些。':'我先听听。',alt?'给她换一席，东首第三位。':'照原座次留席。','荐帖一准，替我传话的旧人便要撤走。','留下旧人，两班轮值。','撤了这道荐帖，原经手人照旧当差。'],
      tong:['陛下在廊下喝茶，我去外头候着。','我喜欢'+(alt?'甜杏仁':'淡茶')+'。',alt?'朕记得你喜欢甜杏仁。尝尝这碟。':'你说喜欢淡茶，朕叫人换了一盏。','御前的请帖撤了，我只见他们抬走了椅子。','若想见我，何不亲自来问？','以后照例请安，私下朕亲自来邀。'],
      an:['门口没人问来处，连钥匙也留在锁上。',alt?'请来客先留名。':'天黑后只从侧门递帖。',alt?'往后来客先留名，我头一个写。':'入夜只走侧门，先递帖再开门。','我误以为你连我也不愿见了。','我怕有人冒名，你自管来。','我收回你有意疏远我的话，明日亲自澄清。']
    }[id];
    await open(1,'low',intro);
    if(id==='fan'&&!alt){
      replies.push({role:'judge',line:'签背面有两行墨，后添的那行还没干。'});
      await send(choice);
      await tap('#chatEnd');await tap('#chatEnd');await tap('#chatOpts button:text-is("继续")');
      await open(1);
      assert.ok((await $('#chatBody').innerText()).includes('墨'));
      replies.push({role:'low',line:intro});
      await send('（静候下文）');
    }else{
      replies.push({role:({fan:'judge',an:'low',tong:'ruler'})[id],line:reply,
        extra:id==='fan'?[{type:'narr',text:'宫人换上一张座签，引她坐到东首。'}]:[]});
      await send(choice);
    }
    if(id==='fan'){
      assert.doesNotMatch(await $('#chatBody').innerText(),/引她坐到东首/);
      if(alt){
        await page.waitForSelector('#retryCloudReply');
        const before=await page.evaluate(()=>sceneCtx.lines.filter(l=>l.who==='me').length);
        replies.push({role:'low',line:'妾身并未亲眼看见。只瞧见托盘里的签。（望向门前。你可知是谁让撤的？）'});
        await tap('#retryCloudReply');
        await page.waitForFunction(()=>document.querySelector('#chatBody').innerText.includes('只瞧见托盘里的签'));
        assert.equal(await page.evaluate(()=>sceneCtx.lines.filter(l=>l.who==='me').length),before);
        assert.ok(await page.evaluate(()=>sceneCtx.lines.at(-1).segments.some(row=>row.text?.includes('你可知是谁让撤的？'))));
        assert.ok(await page.evaluate(()=>sceneCtx.lines.at(-1).segments.every(row=>!row.act?.includes('？'))));
        console.log('未采纳后重试本人回话，不重复记录玩家问题');
      }
      const requests=inkRequests.size;
      if(useInk)assert.equal(settled.size,requests-(alt?1:0),'开场与交涉回执');
      await tap('.cloud-actions button:'+(alt?'last':'first')+'-child');
      assert.match(await $('#chatOpts').innerText(),/再问清利害/);
      assert.equal(await page.evaluate(()=>state.mainLine.stage),1);
      await page.screenshot({path:'/tmp/inquiry-'+alt+'.png'});
      await tap('#chatEnd');await tap('#chatEnd');await tap('#chatOpts button:text-is("继续")');
      await reload();await open(1);
      assert.match(await $('#chatOpts').innerText(),/再问清利害/);
      await tap('.cloud-actions button:first-child');
      assert.equal(inkRequests.size,requests);
      assert.match(await $('#chatOpts').innerText(),/落定本章/);
      assert.equal(await page.evaluate(()=>state.mainLine.stage),1);
      console.log('第一章读档后',await $('.cloud-actions').innerText());
      await tap('.cloud-actions button:text-is("当面争回原席")');
      await page.waitForSelector('#chatOpts button:text-is("继续")');
      assert.match(await $('#chatBody').innerText(),/谁能为这张签作证/);
      await done(1);
      await notices();await tap('#hsScroll');await dismiss();
      const count=inkRequests.size;
      await tap('#fanScrollBody summary:text-is("往章回看")');
      await tap('[data-chapter="1"]');
      assert.match(await $('#fanScrollBody').innerText(),/原处/);
      await tap('#fanScrollBack');
      assert.equal(await $('#fanScrollBody [aria-current]').getAttribute('data-chapter'),'2');
      assert.equal(inkRequests.size,count);
      await tap('#fanScrollDialog .sheet-close');
      console.log('往章回看返回第二章，不调用模型');
      await page.evaluate(()=>{
        state.protagonist.rank='妃';state.protagonist.attributes.忌惮=90;
        state.factions=[{player:true,leader:state.protagonist.name,members:palaceConsortIds(state),attitude:'盟友'}];
        persistCurrent();
      });
      const choices=['改走交接簿','互保两班','撤回干预','具结逐笔呈报','核押查库','独验纸缝','凭证重发','自担错漏',alt?'主动归权':'独掌复核'];
      for(const [i,label] of choices.entries()){
        const k=i+2;
        await open(k,'narr','案头的单据摊了开来。');
        for(let j=0;j<2;j++){await tap(".cloud-actions button:first-child");assert.equal(await page.evaluate(()=>state.mainLine.stage),Number(await page.evaluate(()=>sceneCtx.destiny.k)));}
        await tap('.cloud-actions button:text-is("'+label+'")');
        await page.waitForSelector('#chatOpts button:text-is("继续")');
        assert.match(await $("#chatBody").innerText(),/这一节可要看仔细了|捧着册子的手往前送了送/);
        if(k<10)await done(k);
        else {
          await reload();
          assert.equal(await page.evaluate(()=>state.mainLine.finished),true);
        }
      }
      if(useInk)assert.ok(settled.size>=20&&settled.size===inkRequests.size-(alt?1:0),settled.size+'/'+inkRequests.size);
      console.log('执柄十章与读档通过',alt);
      assert.deepEqual(errors,[]);assert.deepEqual(replies,[]);
      return;
    }
    console.log(id,alt,await $('#chatBody').innerText());
    await done(1);
    await open(2,'high',second);
    const body=await $('#chatBody').innerText();
    assert.ok(body.includes(reply),body);
    replies.push({role:id==='an'?'high':'ruler',line:verdict});
    await send(answer);
    console.log(await $('#chatBody').innerText());
    await done(2);
    if(id==='an'&&alt){
      // 合成旧档，保留刚才演出的头两章，移除新版记忆。后段从旧对白凭据续入。
      await notices();
      await page.evaluate(()=>{
        const ml=state.mainLine;
        for(const c of Object.values(ml.destinyBook.chapters))delete c.memory;
        ml.stage=8;mainLineSync();persistCurrent();
      });
      await reload();
      for(const [k,role,line] of [[8,'low','墙根积水到脚面，能借路么？'],[9,'high','我一登门，倒累你费心答礼。'],[10,'low','换班时，旧人说的规矩谁记得？']]){
        await open(k,role,line);
        const shown=await $('#chatBody').innerText();
        if(k===9)assert.ok(shown.includes('路标'),shown);
        if(k===10)assert.ok(shown.includes(reply)&&shown.includes('拜帖'),shown);
        replies.push({role,line});
        await send('（静听）');
        await page.waitForSelector('#chatOpts button:text-is("继续")');
        const played=await $('#chatBody').innerText();
        if(k===10)assert.ok(played.includes('今日也说给新班听'),played);
        console.log(k,played);
        if(k<10)await done(k);
        else {
          await reload();
          assert.equal(await page.evaluate(()=>state.mainLine.finished&&state.mainLine.stage===10),true);
        }
      }
    }
    assert.deepEqual(errors,[]);assert.deepEqual(replies,[]);
  }finally{await page.close()}
}
try{for(const id of process.argv.length>2?process.argv.slice(2):['fan','tong','an'])for(const alt of process.env.ALT_ONLY?[true]:[false,true])await run(id,alt)}finally{await browser.close()}
