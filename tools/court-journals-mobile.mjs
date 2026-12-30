// node tools/check-court-currents.mjs --journals。回包只在浏览器拦截器中使用。
import assert from 'node:assert/strict';
export async function checkCourtJournals({page,click,$,snapshot,tour,firstVisit,notices,api,requests,replies,shot,checkSize,visit,residents,order,v,w}){
  const {a,b,names}=await page.evaluate(({v,w})=>{
    localStorage.setItem('hqy.guide.查看暗流账/同旬','1'); // 读过旧版交集说明的存档
    localStorage.setItem('hqy.guide.查看暗流账/缺稿','1');
    localStorage.setItem('hqy.guide.palaceNewsModal/言行回音','1');
    state.emperor.absence={reason:'巡幸在外',since:xunSerial(state.time)};
    state.protagonist.attributes.忌惮=2;
    state.relationships[v].value=15;
    const names=Object.keys(state.npcs).filter(id=>npcLifeEligible(id)).map(id=>npcLifeName(id));
    return {a:npcLifeName(w),b:npcLifeName(v),names};
  },{v,w});
  await api(true);
  const go=async(who,line,answer)=>{
    await visit(who,line,answer,'counsel',w);
    await residents(who);
    await click('#sheetBody [onclick*="'+who+'"]');
    await click('#incidentModal button:has-text("前往应对")');
    await tour('言行',firstVisit?['轮到你接话','发话与打听喜好','聊完点这里收场','你说的话也算数','说了几件事，怎么核对？']:['你说的话也算数','说了几件事，怎么核对？']);
    const before=await page.evaluate(()=>JSON.stringify(state)),size=requests.length;
    await $('#chatInput').fill(line);
    assert.match(await $('#courtReplyPreview').innerText(),/劝说分量取决于交情与忌惮，听其本人回应/);
    await shot('当面劝解-送出前');
    assert.equal(before,await page.evaluate(()=>JSON.stringify(state)));
    await click('#chatDraft .go');
    await page.waitForFunction(()=>phase==='EVENT_CHOICE'&&sceneCtx.round>=2);
    assert.equal(requests.length,size+3);
    assert.match(requests[size],/【本轮公开案情与劝说】/);
    assert.match(requests[size+1],/只做事实复核/);
    assert.match(requests[size+2],/counselActions/);
    assert.deepEqual(await page.evaluate(()=>state.npcLife.counsels.map(r=>[r.kind,r.level,r.who,r.rival])),[['劝和',0,who,w]]);
    assert.match(await $('#chatBody').innerText(),/没听进去/);
    await shot('当面劝解-不听');
    await click('#chatEnd');await click('#chatEnd');await click('#chatview button:text-is("继续")');
    await notices();
    assert.equal(requests.length,size+5);
    assert.equal(await page.evaluate(()=>state.npcLife.counsels.length),1);
  };
  await go(v,'与'+a+'各退一步吧，两家都还有转圜的余地。','我兄长为等这门亲事，连旧约都退了。我不能叫他白等。');
  await click('#screen-main [data-tab="宫务"]');
  await tour('捎话',firstVisit?['宫里的事从哪儿办起？','先看看谁在等你','想办的事找不到按钮？','写好了怎么交代？','不登门也能劝她']:['不登门也能劝她']);
  await $('#focusText').fill('给'+a+'递话，若有人再逼你妹妹出嫁，我给你撑腰。');
  assert.match(await $('#focusCost').innerText(),/可劝和、相助或示警.*听其本人回应/);
  await order('相助','话送到了。'+a+'听完，托来人带回一句「有你这句话，我就敢去退亲了」。',{},w);
  await click('button:text-is("安排下去")');
  await page.locator('#actModal.on #actBody').filter({hasText:/\S/}).waitFor();
  await tour('听话',['她肯听你的吗？']);
  assert.match(await $('#actBody').innerText(),/有你撑腰/);
  await shot('背后撑腰-听进去了');
  await click('#actModal .rm-ops button');
  await notices();
  const count=requests.length;
  const rest=async()=>{await click('#hsRest');await page.waitForSelector('#restModal.on')};
  let release;
  const late=new Promise(r=>release=r);
  replies.push(async route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:await late}));
  await click('#hsRest');
  await page.waitForFunction(()=>npcJournalJobs.size===1);
  assert.equal(await $('#restModal.on').count(),0,'应先预写，后显示确认框');
  await page.waitForSelector('#restModal.on');
  await tour('歇下',['确认进入下一旬','这时就开始续写了？']);
  assert.equal(requests.length,count+1);
  assert.match(requests.at(-1),/npcLife/);
  assert.match(requests.at(-1),/劝和/);
  assert.match(requests.at(-1),/相助/);
  await shot('歇下-一回合写');
  await click('#restModal button:text-is("再撑一撑")');
  assert.equal(await page.evaluate(()=>state.npcLife.journals?.length||0),0);
  await rest();await tour('歇下',[]);
  await click('#restModal button:text-is("确认歇下")');
  await page.waitForFunction(()=>state.turn===1&&phase==='FOCUS_SELECT');
  assert.equal(requests.length,count+1);
  assert.equal(await $('#busyModal.on').count(),0);
  assert.equal(await page.evaluate(()=>state.npcLife.journalPending?.turn),0);
  await page.evaluate(()=>UI.openSheet('查看暗流账',null,{id:'@me'}));
  await tour('待稿',['上旬还没写完','从哪一旬读起？','她们怎么碰到一起的？','这句话有多少分量？']);
  await shot('暗流账-可以先行动');
  await click('.journal-counsel>summary');
  assert.match(await $('.journal-counsel[open]').innerText(),/好感.*忌惮/);
  const shared=a+'当众退回定亲的庚帖，'+b+'不肯收，要听姑娘亲口说一句不嫁。';
  const npcLife={
    [a]:{私心:'父亲要拿妹妹的婚事换官职，她不肯',经过:shared,回话:'有你撑腰，我不拿妹妹的一辈子换前程'},
    [b]:{私心:'兄长为这门亲事退了旧约，她怕他两头落空',经过:shared,回话:'不劳你再劝，我们家丢不起这个脸'}
  };
  const notes=[
    ['她怕母家靠赈灾邀功，反倒惹祸','当众划掉荐状上兄长的名字，让出领赈的机会。'],
    ['父亲想送她的旧识远嫁，她舍不得','把十年未还的家书寄回故乡，托嫂嫂接人回家。'],
    ['她要还姑母当年相救的恩情','将自己陪嫁的田产交还姑母，母家当天退回了她的信。'],
    ['长姐要把逐出家门的堂兄写回族谱','拒绝在族谱上签字，长姐只好自己出面。'],
    ['她不想弟弟再靠裙带入仕','撤下给弟弟的举荐信，改为替他报名应试。'],
    ['有人用她的字画替族里募捐','当面揭出落款的错处，拦下了那批画。'],
    ['姨母劝她替侄儿求恩荫','回信拒绝请托，连年节的贺帖也被退了回来。'],
    ['族里不肯认她的生母','把母亲留下的旧契送还族老，要他们还她一个名分。']
  ];
  for(const [i,n] of names.filter(n=>n!==a&&n!==b).entries()){
    const [why,did]=notes[i%notes.length];
    npcLife[n]=[why,n+did];
  }
  release({choices:[{finish_reason:'stop',message:{role:'assistant',content:JSON.stringify({statePatch:{npcLife}})}}],
    usage:{prompt_tokens:1203,completion_tokens:516}});
  await page.waitForSelector('.journal-usage');
  await tour('合写用量',['合写花了多少？']);
  assert.ok(await $('.journal-counsel[open]').count());
  await click('.journal-usage>summary');
  assert.match(await $('.journal-usage').innerText(),/输入 1203.*输出 516/);
  await checkSize();await shot('暗流账-你的处境');
  await click('.journal-jump[data-id="'+w+'"]');
  await click('#journalPerson + button');await $('#journalPerson').selectOption(w);
  assert.match(await $('.journal-content').innerText(),/婚事换官职/);
  assert.doesNotMatch(await $('.journal-content').innerText(),/两头落空/);
  await checkSize();await shot('暗流账-她近来');
  await click('.journal-jump[data-id="'+v+'"]');
  assert.match(await $('.journal-day.is-linked').innerText(),/两头落空/);
  assert.equal(await $('#journalPerson').inputValue(),v);
  await checkSize();await shot('暗流账-同旬交集');
  assert.equal(await page.evaluate(()=>state.npcLife.counsels.some(r=>r.heard!=null)),false);
  await click('#sheet .sheet-close');
  await page.waitForSelector('#palaceNewsModal.on');
  await tour('上旬回音',['上旬的话管用了吗？','当众发生了什么？']);
  assert.equal(await page.locator('.court-echo').count(),2);
  assert.match(await $('.journal-public').innerText(),/划掉荐状/);
  const echo=await $('#palaceNewsBody').innerText();
  assert.match(echo,/没听进去.*不劳你再劝.*当众退回定亲的庚帖/);
  assert.match(echo,/有你撑腰，我不拿妹妹的一辈子换前程/);
  assert.equal(echo.split('当众退回定亲的庚帖').length,2);
  assert.doesNotMatch(await $('#palaceNewsBody').innerText(),/婚事换官职|两头落空/);
  await shot('本旬新鲜事-言行回音');
  await snapshot('言行回音-读报前');
  await notices();
  assert.equal(await page.evaluate(()=>state.npcLife.counsels.filter(r=>r.heard===1).length),2);
  assert.equal(requests.length,count+1);
  assert.equal(replies.length,0);
  const coverage=await page.evaluate(()=>state.npcLife.journalStat);
  assert.equal(coverage.count,names.length);
  await page.evaluate(id=>UI.openSheet('NPC详情',null,id),v);
  await tour('档案',firstVisit?['对方擅长什么？','怎么找个话头？','这件事听谁说的？']:['这件事听谁说的？']);
  await click('[data-section="activity"]>summary');
  await $('[data-section="activity"]').evaluate(el=>el.scrollIntoView({block:'start'}));
  await checkSize();await shot('近来-收进回音');
  assert.match(await $('[data-section="activity"]').innerText(),/没听进去/);
  await click('#sheet .sheet-close');
  await snapshot('言行回音-读报后');
  // 第二次真实点歇下，模拟上游写到一半截断。前台不重试，局势仍向前，缺稿说明在实际展开后出现。
  replies.push(route=>route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{choices:[{finish_reason:'length',
    message:{content:'{"statePatch":{"npcLife":{'}}],usage:{prompt_tokens:1511,completion_tokens:1740}}}));
  await rest();await click('#restModal button:text-is("确认歇下")');
  await page.waitForFunction(()=>state.turn===2&&state.npcLife.journalStat?.turn===1);
  await page.waitForTimeout(440);await notices();
  assert.equal(requests.length,count+2);
  assert.equal(await page.evaluate(()=>state.npcLife.journalStat.missed),'截断');
  assert.ok(await page.evaluate(()=>state.npcLife.currents?.some(c=>c.trail.length>0)));
  await page.evaluate(()=>UI.openSheet('查看暗流账',null,{id:'@me'}));
  await page.waitForSelector('.journal-usage');
  assert.match(await $('.journal-usage>summary').innerText(),/回话没写完/);
  await click('.journal-usage>summary');
  await tour('缺稿',['怎么少了几个人？']);
  await checkSize();await shot('暗流账-缺稿仍推进');
  await click('.journal-usage>summary');await click('.journal-usage>summary');
  await tour('缺稿',[]);
  await click('#sheet .sheet-close');
  console.log('预取只发一次，确认后行动、异步回写、交叉翻阅、回音与人物近来、截断后仍然推进通过',coverage);
}
