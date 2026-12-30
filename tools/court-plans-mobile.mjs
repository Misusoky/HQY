// node tools/check-court-currents.mjs --plans。用浏览器拦截模型回包，游戏本身不加载测试案。
import assert from 'node:assert/strict';
export async function checkCourtPlans({page,click,$,snapshot,restore,tour,firstVisit,advance,notices,
  api,requests,replies,ask,shot,checkSize,order,residents}){
  // 旬报共用首次说明。手动复看时，每个案子都须指向本旬可执行的例句。
  const reviewNews=async(title='想插手这件事？')=>{
    await tour('新旬报',[]);
    await click('#palaceNewsModal .guide-open');
    await tour('旬报复看',[title],true);
  };
  await advance(1);
  // 本档安排几位经手候选都与玩家熟悉，避免测到未达私访门槛的分支。
  await page.evaluate(()=>{
    state.emperor.absence={reason:'春猎在外，暂停翻牌',since:xunSerial(state.time)};
    for(const id of courtContenders()){
      state.relationships[id]={type:'好感',value:75};state.npcMeets[id]=7;
      state.npcs[id].fear=36;
    }
    state.npcLife.lastCourtSolo=-4;
    // 只固定本次成功掷值，让未核实的证物能留到下旬。名单与结算都走游戏本身。
    const prepare=npcLifePrepare;
    npcLifePrepare=function(...args){
      const b=prepare(...args);
      if(b.deliberation?.turn===2)b.deliberation.roll=0;
      npcLifePrepare=prepare;
      return b;
    };
  });
  const act={pair:1,move:'设局',step:{stage:'出手',via:'构陷对手',itemKind:'文书',stakeKind:'其他',mark:'实痕',nextMove:'争取'},stake:'北军遗孤能否免于连坐',item:'朱绫保结',
    news:'裴贵嫔想凭朱绫保结替北军遗孤求情，免他们跟着父辈受罚。冯贵嫔要先逐个核清孩子的姓名，怕有人混进名册。',
    why:'军中旧部只认能替遗孤担保的人',act:'裴贵嫔仿冯贵嫔笔迹，在朱绫保结末页补上了逃将的名字',
    seen:'朱绫保结被退了回来，兵部请两宫各交一份原册',sign:'朱绫边有三排针眼，落款却压在最里一排',next:'让对手自己撤回担保'};
  await api(true);
  replies.push({narrative:'',statePatch:{courtPlan:act}});
  await advance(2,true);
  await page.waitForSelector('#palaceNewsModal.on');
  assert.equal(requests.length,1);
  assert.match(requests.at(-1),/六宫谋划/);
  assert.doesNotMatch(requests.at(-1),/朱绫保结|北军遗孤/);
  assert.equal(await page.evaluate(()=>courtCurrents().length),1);
  const story=()=>page.evaluate(()=>courtCurrents().at(-1));
  const initial=await story(),{actor,victim,witness:w}=initial;
  assert.equal(initial.kind,'free');
  assert.equal(initial.trail[0].source,'谋划',JSON.stringify(initial.trail[0]));
  const proof=initial.traces[0].checked;
  const fact=async()=>page.evaluate(id=>Object.values(state.npcs[id].activityByXun||{}).flat().filter(row=>row.storyKey?.endsWith('/trace-0')),actor);
  assert.ok(!proof,'测试档须先有传闻');
  const news=await $('#palaceNewsBody .court-free').innerText();
  assert.match(news,/朱绫保结/);assert.match(news,/北军遗孤/);
  assert.match(news,/跟着父辈受罚.*逐个核清孩子的姓名/s);
  assert.doesNotMatch(news,/针眼|逃将|军中旧部/);
  await tour('新旬报',['想插手这件事？']);
  await checkSize();await shot('自由暗流-第一旬');
  const first=await snapshot('自由暗流-未读');
  assert.equal((await fact()).length,0);
  await notices();
  await page.evaluate(()=>UI.openSheet('设置'));
  await click('.sheet-snav button:text-is("通用")');
  await click('button:text-is("查看暗流账")');
  const ledger=['合写花了多少？','从哪一旬读起？','她们怎么碰到一起的？','想看得更细？'];
  await tour('人物经历',ledger);
  await click('.journal-more:has(.court-trace) > summary');
  const help=['这一步是谁想的？','这段旬报是谁写的？','她留下了什么破绽？','谁知道这句话？'];
  await tour('谋划',help);
  await click('#sheet .guide-open');await tour('谋划',['这本账有剧透','先挑一个人',...ledger,...help],true);
  assert.match(await $('.court-book').innerText(),/模型谋划/);
  assert.match(await $('.court-trace').innerText(),/尚待复核[\s\S]*留痕[\s\S]*三排针眼/);
  await $('.court-caption').evaluate(el=>el.closest('#sheetBody').scrollTop=0);
  await checkSize();await shot('自由暗流-整卷');
  await click('#sheet .sheet-close');
  assert.equal((await fact()).length,0);
  console.log('新案未读、翻账不入档与首次谋划说明已验',actor,victim,w);
  const tip=initial.trail[0].tip;
  const draftCheck=sealed=>async()=>{
    const before=await page.evaluate(()=>JSON.stringify(state)),count=requests.length;
    await $('#chatInput').fill('她会撕掉朱绫保结吗');
    const available=await $('#courtReplyPreview').innerText();
    assert.match(available,/只打听不会动手/);
    await $('#chatInput').fill('请你把朱绫保结撕掉');
    assert.equal(await $('#courtReplyPreview').innerText(),available);
    assert.match(available,sealed?/已有封条，动手毁证会露馅/:/毁去凭据/);
    await checkSize();await shot(sealed?'拜访-封条':'拜访-出手');
    await $('#chatInput').fill('今天天气不错');
    assert.equal(await $('#courtReplyPreview').innerText(),available);
    await $('#chatInput').fill('');
    assert.ok(await $('#courtReplyPreview').isHidden());
    assert.equal(await page.evaluate(()=>JSON.stringify(state)),before);
    assert.equal(requests.length,count);
  };
  await ask(w,'你经手的朱绫保结，有哪处不对？',tip.line+'。',false,draftCheck(false));
  assert.equal((await fact())[0].proof,false);
  await api(true);
  await click('#screen-main [data-tab="宫务"]');
  const guide=['在这里写你想做的事','确认后再安排'];
  await tour('行事',firstVisit?
    ['宫里的事从哪儿办起？','先看看谁在等你',...guide,'写好了怎么交代？','这一回替谁说话？','不登门也能劝她']:
    ['这一回替谁说话？',...guide,'不登门也能劝她']);
  const before=await story();
  const energy=()=>page.evaluate(()=>state.energy);
  const budget=await energy();
  await $('#focusText').fill('我想烧掉朱绫保结');
  const possible=await $('#focusCost').innerText();
  assert.match(possible,/朱绫保结可办.*毁去凭据/);
  await $('#focusText').fill('撕掉朱绫保结');
  assert.equal(await $('#focusCost').innerText(),possible);
  const example=await $('#focusText').getAttribute('placeholder');
  assert.match(example,/封存/);
  await $('#focusText').fill('把朱绫保结封好，别让人动了手脚');
  assert.match(await $('#focusCost').innerText(),/封存凭据/);
  assert.deepEqual(await story(),before);
  assert.equal(await energy(),budget);
  await shot('自由暗流-出手前');
  // 旧版独立短行动仍可离线回放。保留它的体积与信息边界校验，现役页面另验案卷编号、交割回执和应变。
  const legacy=await page.evaluate(()=>{
    const move=planCourtMove(document.querySelector('#focusText').value);
    const draft=courtReplyDraft(move);
    return courtActionRequest(move,draft.prompt,{freeAction:true}).messages.map(m=>m.content).join('\n');
  });
  assert.match(legacy,/本轮行动已判/);
  assert.match(legacy,/六宫谋划·后台/);
  assert.match(legacy,/写主控这一次行事/);
  assert.doesNotMatch(legacy,/【当面详演】|当前存档（|【本轮待办】/);
  assert.ok(legacy.length<3200);
  assert.deepEqual(await story(),before);
  const actionRequest=requests.length;
  const plan={who:victim,target:actor,move:'取证',why:'怕遗孤因一笔错字被连坐',
    act:'冯贵嫔取出朱绫保结的存样，对着日光验过朱绫和落款的位置',seen:'当值人举着朱绫保结，到窗边验看',next:'请查当日收件记录',
    step:{stage:'出手',via:'核对原件',trace:initial.id+'/trace-0',nextMove:'告发'}};
  await order('protect','你让当值的人关上门，一起对着灯落了押，将朱绫保结原件与副本分开封存。',{courtPlan:plan});
  await click('button:text-is("安排下去")');
  await page.locator('#actModal.on #actBody').filter({hasText:/\S/}).waitFor();
  await tour('回音',['这一步办成了吗？']);
  assert.equal(requests.length-actionRequest,1);
  assert.match(requests.at(-1),/已读案卷与传话.*courtOrders/);
  assert.match(requests.at(-1),/六宫谋划·后台/);
  assert.match(requests.at(-1),/核对原件/);
  assert.doesNotMatch(requests.at(-1),/本轮行动已判|对着日光验过/);
  assert.equal((await fact())[0].proof,false,'已听传闻不能替代查验');
  assert.equal((await story()).moves.protect,true);
  assert.match(await $('#actBody').innerText(),/分开封存/);assert.doesNotMatch(await $('#actBody').innerText(),/存样|验过/);
  assert.equal((await story()).reply?.proposal?.act,plan.act);
  await api(false);await click('#actModal .rm-ops button');await notices();
  assert.ok(await energy()<budget);
  const sealed=await story(),remaining=await energy();
  await click('#screen-main [data-tab="宫务"]');
  await tour('封条',['动手前先看封条']);
  await $('#focusText').fill('她会撕掉朱绫保结吗');
  assert.doesNotMatch(await $('#focusCost').innerText(),/露馅|忌惮|→/);
  const risk=await $('#focusRisks').innerText();
  const [favor,fear]=await page.evaluate(()=>[mlFavor(state),mlAttr(state,'忌惮')]);
  assert.ok(risk.includes(`朱绫保结已有封条，动手毁证会露馅。宠爱 ${favor} → ${favor-8}，忌惮 ${fear} → ${fear-5}`),risk);
  await $('#focusText').fill('撕掉朱绫保结');
  assert.ok((await $('#focusCost').innerText()).includes(risk));
  assert.equal(await $('#focusRisks').textContent(),'');
  await $('#focusCost').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await checkSize();await shot('自由暗流-封条预警');
  await $('#focusText').fill('');
  await click('#sheet .sheet-close');
  assert.deepEqual(await story(),sealed);assert.equal(await energy(),remaining);
  assert.equal(requests.length-actionRequest,1);
  await advance(3,true,true);
  assert.match(await $('#palaceNewsBody').innerText(),/朱绫保结/);
  assert.match(await $('#palaceNewsBody').innerText(),/上回/);
  assert.match(await $('#palaceNewsBody').innerText(),/你封存的副本/);
  assert.equal((await story()).trail.at(-1).channel,'应变');
  assert.equal((await story()).trail.at(-1).source,'谋划');
  assert.equal((await story()).trail.at(-1).act,plan.act.slice('冯贵嫔'.length));
  await shot('自由暗流-应变');await notices();
  assert.equal((await fact())[0].proof,false);
  await ask(w,'上回说的朱绫保结，查清了吗？',(await story()).trail.at(-1).tip.line+'。',false,draftCheck(true));
  assert.match(requests.at(-4),/上次本人已对主控说过/);
  assert.equal((await fact()).length,1);assert.ok((await fact())[0].corrected);
  console.log('私访、预览不扣精力、出手、应变与原传闻订正通过');
  await click('#screen-main [data-tab="宫谱"]');
  await click('#sheetBody [onclick*="'+actor+'"]');
  await tour('人物',firstVisit?['对方擅长什么？','怎么找个话头？','这件事听谁说的？']:['这件事听谁说的？']);
  await click('[data-section="activity"] summary');
  await tour('串案',['这一条接的是哪件事？','上回那句话有下文了']);
  await $('.npc-correction').evaluate(el=>el.scrollIntoView({block:'center'}));
  await checkSize();await shot('自由暗流-订正');
  await click('#sheet .sheet-close');
  await restore(first);await notices();
  assert.equal((await fact()).length,0);
  let appeal;
  for(let t=3;t<=8&&(await story()).closed==null;t++){
    await advance(t,true);
    if((await story()).claim&&(await story()).closed==null)appeal=JSON.parse(await snapshot('自由暗流-对质前'));
    await notices();
  }
  const c=await story();
  assert.ok(c.closed);assert.ok(!c.trail.some(r=>r.input));
  assert.equal(c.trail.at(-1).title,'失势');
  await page.evaluate(()=>UI.openSheet('查看暗流账'));
  await click('.journal-more:has(.court-judgment)>summary');
  await tour('裁断',['这一案凭什么定的？']);
  assert.match(await $('.court-judgment').innerText(),/人证[\s\S]*裁断[\s\S]*处分[\s\S]*宠爱[\s\S]*忌惮/);
  await $('.court-judgment').evaluate(el=>el.scrollIntoView({block:'center'}));
  await checkSize();await shot('自由暗流-裁断');
  await click('#sheet .sheet-close');
  assert.ok(!replies.length);
  assert.equal(requests.length,12);
  console.log('同档旁观走向',c.trail.map(r=>r.title).join(' → '),'完成');

  // 只改变证人与被告的关系。经手人先拒绝出面，玩家读到封卷后才可重新劝她。
  const prior=appeal.state.npcLife.currents.at(-1);
  const accused=prior.claim.against,person=appeal.state.npcs[w];
  person.faction=appeal.state.npcs[accused].faction||'西院';
  appeal.state.npcs[accused].faction=person.faction;
  appeal.state.npcs[prior.claim.by].faction='东院';
  (person.lifeArc??={}).ties={[accused]:11};
  await restore(JSON.stringify(appeal));await notices();
  await advance(appeal.state.turn+1,true,true);
  assert.ok(await $('.court-account[data-court-example]').isVisible());
  await reviewNews();
  assert.match(await $('.court-review').innerText(),/可补证重审/);
  assert.equal((await story()).trail.at(-1).title,'悬案');
  assert.ok(!await page.evaluate(()=>openCourtLead()));
  await shot('悬案-旧卷');await notices();
  await api(true);
  await click('#screen-main [data-tab="宫务"]');
  await tour('补证',['怎样让旧案重审？']);
  const sentence=(await $('#focusText').getAttribute('placeholder')).replace(/^例如\s*/,'');
  assert.match(sentence,/朱绫保结.*补证/);
  await $('#focusText').fill(sentence);
  assert.match(await $('#focusCost').innerText(),/补证重审/);
  await shot('悬案-请人');
  await order('review','她抚平纸上的皱褶，向你借了一支笔，补上了证词。',{},w);
  await click('button:text-is("安排下去")');await page.locator('#actModal.on #actBody').filter({hasText:/\S/}).waitFor();
  assert.match(await $('#actBody').innerText(),/重审/);assert.doesNotMatch(requests.at(-1),/六宫谋划/);
  await api(false);await click('#actModal .rm-ops button');await notices();
  await advance(appeal.state.turn+2,true,true);
  assert.equal((await story()).id,prior.id);assert.equal((await story()).guilty,accused);
  assert.match(await $('#palaceNewsBody').innerText(),/应你所请/);
  await shot('悬案-重审');await notices();
  assert.equal(requests.length,13);assert.equal(replies.length,0);
  console.log('原案补证、重审和首次说明通过');

  // 重读未插手的档，以两次提案走到病危。固定此次成算，过旬时仍由游戏决定能否救回。
  await restore(first);await notices();
  const danger=await page.evaluate(({actor,victim})=>{
    const next=p=>{
      const past=xunSerial(state.time);
      state.turn++;state.time=advanceTime(state.time,fastPace(state));paceRememberDate(state,past);
      tickCourtRivalCase();npcLifePrepare();
      state.npcLife.deliberation.roll=0;
      courtPlanRequest('旬首');npcLifeStage([],p);npcLifeResolve();
    };
    state.npcs[actor].fear=75;changeCourtTie(actor,victim,-32);
    next({who:victim,target:actor,why:'要保住受牵连的遗孤',move:'取证',act:'调出原件查验落款，拓下针眼'});
    npcLifeReadNews(npcLifeReadyNews());
    next({who:actor,target:victim,why:'若让她呈上留底，自己的落款就藏不住了',move:'逼险',act:'假传问话，逼对手冒雪在殿外长跪对质'});
    return JSON.stringify({game:'带着系统去宫斗',saveVersion:'web-1',state,history});
  },{actor,victim});
  await restore(danger);
  assert.equal((await story()).hazard?.victim,victim);
  assert.ok(await $('.court-rescue').isVisible());
  await reviewNews('想救她？');
  await shot('自由暗流-病危');await notices();
  await residents(victim,false);
  await tour('谢客',['她为什么谢客？']);
  const patient=await $('[data-court-ill]').getAttribute('onclick');
  assert.ok(patient.includes(victim));
  assert.ok(await $('[data-court-ill]').isDisabled());
  assert.match(await $('[data-court-ill]').innerText(),/病危谢客/);
  await shot('自由暗流-谢客');await checkSize();
  assert.equal(requests.length,13);
  console.log('病危施救指引和谢客名单通过');
  await click('#sheet .sheet-close');
  const object=first.replaceAll('朱绫保结','朱漆玉匣').replaceAll('"itemKind": "文书"','"itemKind": "实物"');
  await restore(object);await notices();
  await click('#screen-main [data-tab="宫务"]');
  await tour('留样',['原物怎么留底？']);
  const draw=(await $('#focusText').getAttribute('placeholder')).replace(/^例如\s*/,'');
  assert.match(draw,/朱漆玉匣.*画样封存/);
  await $('#focusText').fill(draw);
  assert.match(await $('#focusCost').innerText(),/封存凭据/);
  await shot('自由暗流-器物留样');
  assert.ok(!(await story()).moves.protect);
  assert.equal(requests.length,13);
  console.log('器物留证说明与行动预览通过');
  await click('#sheet .sheet-close');
  // 已看过普通旬报的玩家，只在实见联名邀约时补一次说明。仍通过存档导入与旬报确认。
  const petition=(privatePlea,roll=0)=>page.evaluate(({privatePlea,roll})=>{
    const [a,w,...others]=courtContenders().sort((x,y)=>rankScoreOf(state.npcs[x].rank)-rankScoreOf(state.npcs[y].rank));
    const b=others.at(-1);
    const book=npcLifeBook();
    book.currents=[];book.news=[];delete book.finished;delete book.briefingReadTurn;
    const d={cast:[a,b,w],pairs:[{a,b,w,moves:['试探','争取'],reason:npcLifeName(a)+'想请'+npcLifeName(b)+'一道出面。'}]};
    const p=checkCourtPlan({pair:1,move:privatePlea?'争取':'试探',why:'怕故人的遗孤跟着受牵连',stake:'旧部遗孤能否入学',
      act:'将保结递给'+npcLifeName(b)+(privatePlea?'，请她代为查核这批孤儿的名字':'，请她联名呈上'),item:'云纹保结'},d);
    if(p.reject)throw Error(p.reject);
    courtMoveOutcome(courtOpenPlan(d,p),p,roll);
    book.finished=state.turn;
    return JSON.stringify({game:'带着系统去宫斗',saveVersion:'web-1',state,history});
  },{privatePlea,roll});
  const offer=await petition(false);
  await restore(offer);
  assert.ok(await $('.court-offer').isVisible());
  await reviewNews();
  assert.match(await $('#palaceNewsModal').innerText(),/下旬才肯给准话/);
  await shot('自由暗流-试探');await notices();
  await restore(offer);
  assert.ok(await $('.court-offer').isVisible());
  await reviewNews();
  await notices();
  assert.equal(requests.length,13);
  await api(true);
  await click('#screen-main [data-tab="宫务"]');
  const warning=(await $('#focusText').getAttribute('placeholder')).replace(/^例如\s*/,'');
  assert.match(warning,/先别签云纹保结/);
  await $('#focusText').fill(warning);
  assert.match(await $('#focusCost').innerText(),/递话示警/);
  await shot('自由暗流-劝缓签');
  const names=await page.evaluate(()=>{
    const {actor,victim}=courtCurrents().at(-1);
    return {actor,victim,a:npcLifeName(actor),b:npcLifeName(victim)};
  });
  await order('warn','你遣人将暂缓签字的话递到她耳边。',{
    courtPlan:{who:names.victim,target:names.actor,move:'议和',why:'还想要一份联名的助力',
      act:names.b+'亲手署名，和'+names.a+'同呈云纹保结',step:{stage:'出手',via:'接受联署'}}},names.victim);
  await click('button:text-is("安排下去")');
  await page.locator('#actModal.on #actBody').filter({hasText:/\S/}).waitFor();
  assert.match(await $('#actBody').innerText(),/笔搁下/);
  assert.equal(requests.length,14);
  assert.match(requests.at(-1),/已读案卷与传话.*递话示警/);
  assert.equal((await story()).moves.warn,names.victim);
  await api(false);await click('#actModal .rm-ops button');await notices();
  await advance(3,true,true);
  assert.match(await $('#palaceNewsBody').innerText(),/警信赶在落笔前送到/);
  assert.ok((await story()).warnUsed);
  assert.equal(requests.length,14);
  await shot('自由暗流-缓签后续');await notices();
  console.log('联名试探复看本案说明，警信阻止了下一旬联名');
  const privatePlea=await petition(true);
  await restore(privatePlea);
  assert.ok(await $('.court-plea').isVisible());
  await reviewNews();
  assert.match(await $('#palaceNewsBody').innerText(),/还没递到御前/);
  assert.doesNotMatch(await $('#palaceNewsBody').innerText(),/查核这批孤儿/);
  await shot('自由暗流-私请');await notices();
  await click('#screen-main [data-tab="宫务"]');
  const advice=(await $('#focusText').getAttribute('placeholder')).replace(/^例如\s*/,'');
  assert.match(advice,/先别答应/);
  await $('#focusText').fill(advice);
  assert.match(await $('#focusCost').innerText(),/递话示警/);
  assert.equal(requests.length,14);await checkSize();
  console.log('私请复看本案说明，未把私下的要求写进公报');
  await click('#sheet .sheet-close');
  const refused=await petition(true,99);
  await restore(refused);
  assert.ok(await $('.court-return').isVisible());
  await reviewNews();
  assert.match(await $('#palaceNewsBody').innerText(),/退了回来[\s\S]*可留底/);
  assert.equal(await $('.court-plea,.court-offer').count(),0);
  await shot('自由暗流-退回');await notices();
  await click('#screen-main [data-tab="宫务"]');
  assert.match(await $('#focusText').getAttribute('placeholder'),/云纹保结.*封存/);
  assert.equal(requests.length,14);await checkSize();
  console.log('私请被当场退回只提示留底，不再劝人去拦签');
}

// 同一份回包测试签和不签，另测缺稿与只肯帮腔。旧玩家只补实际见到的新说明。
export async function checkCourtDispatch({page,click,$,tour,notices,api,requests,replies,shot,checkSize}){
  const plan={pair:1,move:'结盟',step:{stage:'出手',via:'请经手人作保',itemKind:'文书',stakeKind:'其他'},stake:'何贵人的织户出身能否瞒住满宫人',item:'旧织户名簿',
    why:'怕连累正在求官的兄长',act:'何贵人拿着旧织户名簿登门请李更衣替自己作保，答应替她母亲求医',sign:'名簿末页有三道细小的折痕',
    news:'唐贵妃要查旧织户名簿，问上头的织户是不是何贵人的父亲。何贵人不愿让人知道自己的出身，坚称只是同名，两人争执不下。',
    ifSigned:'李更衣签字为何贵人作保。若查出簿上写的正是何父，李更衣也得出面解释。',
    ifRefused:'李更衣怕被牵连，拒绝替何贵人担保。何贵人只好另找人帮忙。'};
  await page.evaluate(()=>{
    for(const key of ['palaceNewsModal/自主暗流','palaceNewsModal/可出手','查看暗流账/谋划','查看暗流账/私话'])
      localStorage.setItem('hqy.guide.'+key,'1');
  });
  const start=await page.evaluate(()=>JSON.stringify(state));
  for(const branch of ['作保','拒绝','缺稿','声援']){
    const count=requests.length;
    await api(true);
    const voice=branch==='声援';
    const draft=voice?{...plan,step:{...plan.step,via:'请经手人声援'},act:'何贵人带旧织户名簿请李更衣替自己说话，私下许她日后同掌藏书楼',
      news:'唐贵妃说旧织户名簿上写的是何贵人的父亲。何贵人说是同名，两人争执不下。'}:
      branch==='缺稿'?{...plan,news:'',ifSigned:''}:plan;
    replies.push({narrative:'',statePatch:{courtPlan:draft}});
    await page.evaluate(({start,branch})=>{
      state=JSON.parse(start);state.turn=2;
      const [a,b,w]=courtContenders();
      for(const [id,name] of [[a,'何贵人'],[b,'唐贵妃'],[w,'李更衣']]){
        state.npcs[id].name=name;
        state.npcs[id].lifeArc={rankTurn:1};
      }
      for(const id of courtContenders())(state.npcs[id].lifeArc??={}).rankTurn=1;
      state.npcLife={turn:2,news:[],slots:[],deliberation:{turn:2,roll:branch==='拒绝'?99:0,cast:[a,b,w],
        pairs:[{a,b,w,score:30,moves:['结盟'],reason:'唐贵妃要核对何贵人的出身。'}]}};
      Game._runNpcLife();
    },{start,branch});
    await page.waitForSelector('#palaceNewsModal.on');
    await page.waitForTimeout(240);
    assert.equal(requests.length,count+1);
    assert.match(requests.at(-1),/请经手人作保\/请经手人声援/);
    assert.match(requests.at(-1),/"news"/);
    assert.doesNotMatch(requests.at(-1),/ifSigned|ifRefused/);
    assert.doesNotMatch(requests.at(-1),/同名|折痕|母亲求医/);
    await tour('名簿',['想插手这件事？']);
    const account=$('#palaceNewsModal .court-account');
    const text=await account.textContent();
    assert.doesNotMatch(text,/两宫请|名下押|兄长|求医|折痕/);
    if(voice){
      assert.match(text,/同名.*李更衣当众替何贵人说了话，却没有签字担保/);
      assert.doesNotMatch(text,/同掌|藏书楼|出面解释|签字为何贵人/);
      assert.equal(await $('#palaceNewsModal .court-guarantee').count(),0);
    }else{
      const lead=branch==='缺稿'?'何贵人与唐贵妃对「何贵人的出身能否瞒住满宫人」各有主张。':plan.news;
      const outcome=branch==='拒绝'?'李更衣怕被牵连，拒绝替何贵人担保。唐贵妃趁这工夫备好了自己的呈词。':
        '李更衣签了字，愿意为何贵人的说法作保。日后若查出何贵人说了假话，李更衣也得出面解释。';
      assert.equal(text,lead+'旧织户名簿由李更衣经手。何贵人请李更衣担保自己所报的家世属实。'+outcome);
    }
    assert.deepEqual(await page.evaluate(()=>{
      const r=courtCurrents()[0].trail[0];return [r.source,r.success,r.step.via];
    }),['谋划',branch!=='拒绝',voice?'请经手人声援':'请经手人作保']);
    assert.equal(await account.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
    assert.ok(await page.evaluate(()=>courtCurrents()[0].trail[0].heard==null));
    await shot('名簿-'+branch);
    await click('#palaceNewsClose');
    await notices();
    assert.deepEqual(await page.evaluate(()=>{
      const c=courtCurrents()[0],key=c.id+'/0';
      return [c.actor,c.victim,c.witness].map(id=>Object.values(state.npcs[id].activityByXun).flat().filter(t=>t.storyKey===key).map(t=>t.text));
    }),[[text],[text],[text]]);
    await page.evaluate(()=>UI.openSheet('查看暗流账'));
    await page.waitForTimeout(220);
    await tour('人物经历',['从哪一旬读起？','她们怎么碰到一起的？','想看得更细？']);
    await click('.journal-more:has(.court-news-source)>summary');
    await tour('公报稿源',['这段旬报是谁写的？']);
    assert.match(await $('.court-news-source').innerText(),branch==='缺稿'?/据实简述/:/模型写来由/);
    assert.equal(requests.length,count+1);
    await checkSize();
    await click('#sheet .sheet-close');
    console.log(branch,'一次请求，公报和三人近来一致');
  }
}
