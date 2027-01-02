// 无参数复核当前合成档。指定目录时另复核该目录内的 v513 和亲专档。
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {samples,validateSample} from './rules-samples.mjs';
import {checkMobile} from './rules-browser-fixture.mjs';

const dir=process.argv[2];
const list=dir?readdirSync(dir).filter(name=>/^\d\d-.*\.json$/.test(name)).sort()
  .map(name=>({name,data:JSON.parse(readFileSync(resolve(dir,name),'utf8'))})):samples();
if(dir)assert.deepEqual(list.map(x=>+x.name.slice(0,2)),[1,2,3,4,5,6,7,8,9,10]);
for(const row of list)validateSample(row);

await checkMobile(async({page,width,height,inside,tap})=>{
  const reset=async()=>{
    await page.reload({waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      for(const k of ['screen-main','设置','设置/存档','设置/API设置','位份','位份表','宫务','宫务/行事','状态',
        '状态/孕事','子女','六宫','mapview','绘卷','fanScrollDialog','成就','进度'])localStorage.setItem('hqy.guide.'+k,'1');
      callModel=()=>{throw Error('验收档应可直接读入，无须生成')};
    });
  };
  const snapshot=()=>page.evaluate(()=>[
    state.noticeRunId,phase,state.tutorialOpening?.phase??null,state.protagonist.name,
    courtLabel(state.protagonist.rank),state.protagonist.silver,state.protagonist.points,state.turn,
    state.pending?.map(k=>[k.id??null,k.t])||[],history.length,state.npcLife?.news?.length||0,
    state.heirs?.map(k=>[k.name,heirAgeOf(k)])||[],state.inventory?.map(it=>[it.name,it.count])||[],
    LifeEndings.available(state)
  ]);
  const sheet=()=>page.locator('#sheetBody').innerText();
  // 引导先识别当前面板，下一帧才挂载按钮。遇到附加提示，等过场结束后点正常的关闭键。
  const settled=()=>page.evaluate(async()=>{
    for(let i=0;i<3;i++)await new Promise(resolve=>requestAnimationFrame(resolve));
  });
  const guide=async()=>{
    await settled();
    if(await page.locator('#panelGuide').count())await tap('#panelGuide .guide-close:visible');
  };
  const firstScrollGuide=async (name,expected)=>{
    const tip=page.locator('#fanScrollDialog #panelGuide .guide-copy:visible');
    assert.match(await tip.innerText(),expected);
    await tap('#fanScrollDialog #panelGuide .guide-close');
    await tip.waitFor({state:'hidden'});
    assert.equal(await page.evaluate(k=>localStorage.getItem('hqy.guide.fanScrollDialog/'+k),name),'1');
  };
  const go=async text=>{
    await tap('button.tab[data-tab="'+text+'"]:visible');
    await guide();
  };
  let claimed;
  for(const {name,data} of list){
    const id=+name.slice(0,2),opening=id===2||id===3;
    await reset();
    await tap('#screen-start button:text-is("设置")');
    await tap('#sheetBody .sheet-snav button:text-is("存档")');
    const choose=async()=>{
      const chooser=page.waitForEvent('filechooser');
      await tap('#sheetBody button:text-is("导入 JSON")');
      const dialog=page.waitForEvent('dialog');
      await (await chooser).setFiles({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
      const prompt=await dialog;
      assert.match(prompt.message(),/导入将覆盖当前进度/);
      return prompt;
    };
    const stored=()=>page.evaluate(()=>[SV.cur,SV.auto].map(k=>localStorage.getItem(k)));
    const untouched=await stored();
    await (await choose()).dismiss();
    await page.waitForFunction(()=>Game._saveImport===null);
    assert.deepEqual(await stored(),untouched,name+' 取消覆盖');
    const prompt=await choose();
    await prompt.accept();
    await page.waitForFunction(()=>Game._saveImport===null);
    const panel=opening?'#dreamModal.on #dreamTitle':'#globalbar';
    await page.locator(panel).waitFor();
    const before=await snapshot();
    assert.equal(before[0],'hqy-audit-'+name.slice(0,2));
    assert.equal(before[1],opening?'PROFILE':'FOCUS_SELECT');
    assert.equal(before[2],id===2?'heqin':id===3?'story':null);
    await inside(panel);
    await reset();
    await tap('#btnContinue');
    await page.locator(panel).waitFor();
    assert.deepEqual(await snapshot(),before,name+' 续读');
    for(let i=0;i<8&&await page.locator('#questModal.on').count();i++){
      assert.match(await page.locator('#questBtn').innerText(),/^(记下了|知道了)$/);
      await tap('#questBtn');
    }
    assert.equal(await page.locator('#questModal.on').count(),0);
    if(id!==5&&await page.locator('#palaceNewsModal.on').count()){
      await guide();
      assert.ok((await page.locator('#palaceNewsBody').innerText()).trim().length);
      await tap('#palaceNewsClose');
    }
    if(id===1){
      assert.equal(await page.locator('#tbRank').textContent(),'司花');
      await tap('#globalbar .tstat.rank');
      await guide();await tap('#sheetBody button:has-text("位份表")');
      const table=await sheet();
      assert.match(table,/司花、采女、掌芳/);
      assert.match(table,/正九品\s*美人/);
    }else if(opening){
      if(id===2)assert.match(await page.locator(panel).textContent(),/大婚夜/);
      const pages=id===2?1:await page.evaluate(()=>state.tutorialOpening.pages.length);
      for(let i=0;i<pages;i++)await tap('#dreamOps .btn-primary');
      assert.equal(await page.locator(panel).textContent(),'入宫之志');
      await tap('#dreamOps [data-destiny="fan"]');
      await tap('#dreamConfirm');
      await page.waitForFunction(()=>phase==='FOCUS_SELECT');
      const check=()=>page.evaluate(()=>[state.mainLine.id,!!state.mainLine.openingBuff&&state.mainLine.openingBuff!==HEQIN_WISH_RECEIPT,
        history.filter(h=>h.focus==='大婚夜').length,state.protagonist.points,state.protagonist.attributes.忌惮]);
      const picked=await check();
      assert.deepEqual(picked.slice(0,3),['fan',id===3,id===2?1:0]);
      // 旧专档有一条明确写着无额外赏赐的回执。回执存在与实际入账分开验。
      assert.deepEqual(picked.slice(3),id===3?[200,43]:[100,50]);
      assert.equal(await page.evaluate(()=>state.mainLine.openingBuff===HEQIN_WISH_RECEIPT),id===2);
      await reset();await tap('#btnContinue');
      await page.waitForFunction(()=>phase==='FOCUS_SELECT');
      assert.deepEqual(await check(),picked);
    }else if(id===4){
      await go('宫务');
      assert.match(await sheet(),/菖蒲香囊/);
      assert.match(await sheet(),/含烟/);
      assert.equal(await page.locator('#tbSilver').textContent(),'27');
    }else if(id===5){
      assert.ok(await page.evaluate(()=>state.npcLife.news.length===1&&!state.npcLife.news[0].read));
      await page.locator('#palaceNewsModal.on').waitFor();
      await guide();
      assert.match(await page.locator('#palaceNewsBody').innerText(),/女学花名册/);
      await tap('#palaceNewsClose');
      await tap('#globalbar .gb-time');
      assert.match(await sheet(),/女学花名册/);
    }else if(id===6||id===10){
      assert.equal(before[4],'正七品常在');
      const rank='#globalbar .tstat.rank',claim='#sheetBody button:text-is("争取晋位")';
      const later='#promoteModal.on button:text-is("稍后再选")';
      if(id===10){
        await tap(rank);
        await inside(claim);
        assert.match(await sheet(),/本旬开/);
        await tap(claim);await tap(later);
        assert.deepEqual(await snapshot(),before);
        await tap(rank);await tap(claim);
        await tap('#promoteModal.on button:has-text("掌芳")');
      }
      await page.locator('#promoteModal.on .promote-gifts').waitFor();
      assert.match(await page.locator('#promoteBody').innerText(),id===6?/美人/:/掌芳/);
      const reward=(await page.locator('#promoteModal.on .promote-gifts').innerText()).match(/白银(\d+)两/);
      assert.ok(reward);
      await tap('#promoteModal.on button:text-is("谢恩")');
      const promoted=await snapshot();
      assert.ok(promoted[5]>before[5]);
      assert.equal(promoted[5]-before[5],Number(reward[1]));
      assert.equal(promoted[4],id===6?'正六品美人':'正六品掌芳');
      await reset();await tap('#btnContinue');
      await page.waitForFunction(()=>phase==='FOCUS_SELECT');
      assert.deepEqual(await snapshot(),promoted);
      assert.equal(await page.locator('#promoteModal.on').count(),0);
      await tap(rank);
      assert.equal(await page.locator(claim).count(),0);
    }else if(id===7){
      await go('状态');
      await tap('#sheetBody button[data-pane="孕事"]');
      await guide();await tap('#sheetBody button:text-is("庭院 · 子女")');
      for(const name of ['雨桐','承玉'])assert.ok((await sheet()).includes(name));
    }else if(id===8){
      assert.equal(before.at(-1).length,2);
      assert.equal(await page.locator('#hsScroll[data-scroll-unread]').count(),1);
      await go('宫务');
      await page.evaluate(()=>{
        for(const tab of ['进度','成就'])localStorage.removeItem('hqy.guide.fanScrollDialog/'+tab);
      });
      assert.equal(await page.locator('#sheetBody button:has-text("可达成结局")').count(),0);
      assert.equal(await page.locator('.tab[data-tab="宫务"][data-scroll-unread]').count(),0);
      await tap('#sheet .sheet-close');
      await tap('#hsScroll');
      await firstScrollGuide('进度',/查看入宫心愿与已达成的结局/);
      assert.equal(await page.locator('#fanScrollBody button:text-is("选择此结局")').count(),2);
      assert.equal(await page.locator('#hsScroll[data-scroll-unread]').count(),0);
      await tap('#fanScrollBody button:text-is("成就")');
      await firstScrollGuide('成就',/在本浏览器各档共享/);
      const claim='#fanScrollBody article:has-text("一心人") .scroll-claim';
      await inside(claim);
      const points=Number((await page.locator(claim).innerText()).match(/[0-9]+/)[0]);
      await tap(claim);
      await page.waitForFunction(v=>state.protagonist.points===v,before[6]+points);
      claimed=await page.evaluate(()=>Achievements.list().find(a=>a.id==='heart'));
      assert.ok(claimed&&!claimed.pending);
      for(const tab of ['进度','成就']){
        await tap('#fanScrollBody button:text-is("'+tab+'")');
        await settled();
        await page.locator('#fanScrollDialog .guide-open:visible').waitFor();
        assert.equal(await page.locator('#panelGuide').count(),0);
      }
      assert.equal(await page.locator(claim).count(),0);
      assert.equal(await page.evaluate(()=>state.protagonist.points),before[6]+points);
    }else if(id===9){
      if(claimed)assert.deepEqual(await page.evaluate(()=>Achievements.list().find(a=>a.id==='heart')),claimed);
      const key='hqy.guide.place/liugong';
      await page.evaluate(k=>localStorage.removeItem(k),key);
      await tap('#hsOut');
      await guide();await tap('button.hs[onclick*="六宫"]');
      // 说明要等过场结束、目标进入画面后才记已读。覆盖先读说明再拜访的真实触摸顺序。
      const tip=page.locator('#panelGuide .guide-copy:visible');
      assert.match(await tip.innerText(),/点宫殿名/);
      await tap('#panelGuide .guide-close');
      await tip.waitFor({state:'hidden'});
      assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),'1');
      await tap('#placeActs .palace-back');
      await tap('button.hs[onclick*="六宫"]');
      await page.locator('#placeview.on .guide-open:visible').waitFor();
      assert.equal(await page.locator('#panelGuide').count(),0);
      await tap('#placeActs [data-palace="长信宫"]');
      assert.match(await sheet(),/你的住处/);
      assert.equal(await page.locator('#sheetBody [data-visit-cost="5"]').count(),2);
      assert.deepEqual(await page.evaluate(()=>[state.energy,state.protagonist.silver]),[100,30]);
    }
    console.log(width+'×'+height,name,'取消、导入、刷新、继续与本档操作通过');
  }
});
