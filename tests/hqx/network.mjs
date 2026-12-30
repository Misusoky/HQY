import assert from 'node:assert/strict';
import {crowdedCourt,sample} from './contacts.mjs';
import {saveText} from './fixtures.mjs';
import {offlinePhone} from './device.mjs';

await offlinePhone('network',async f=>{
  const {page,save,act,go,shot,choose,tap,read,close,home,back,find}=f;
  const rows=[];
  const text=()=>find('#sheetBody').innerText();
  const stop=q=>q.step==='menu'?'stop':0;
  const graph=async()=>{await tap('[data-tab="宫谱"]');await choose('关系网')};
  const hidden=async()=>{
    const known=await text();
    assert(!known.includes('盟友')&&!known.includes('私约'));
  };
  // 人脉最多的人居中，案卷变化也会改变排序。按名字换人并翻页，不能假定其中一方总在首屏。
  async function openPair(a,b){
    const names=new Set();
    for(;;){
      const who=await find('[data-do=tie-center] span').innerText();
      if(who===a)break;
      assert(!names.has(who),'宫谱找不到'+a);
      names.add(who);await act('tie-rotate',1);
    }
    const pages=new Set();
    for(;;){
      const edge=find('button[data-do=tie-edge]').filter({hasText:b}).first();
      if(await edge.count()){await edge.tap();return}
      const nav=find('[data-do=tie-more]');
      assert(await nav.count(),'关系网找不到'+a+'与'+b);
      const label=await nav.innerText();
      assert(!pages.has(label),'关系网翻页后仍找不到'+b);
      pages.add(label);await nav.tap();
    }
  }
  const within=()=>page.evaluate(()=>{
    const boxes=[...document.querySelectorAll('.thread-pin button')].map(el=>el.getBoundingClientRect());
    const box=document.querySelector('.thread-sheet').getBoundingClientRect();
    if(!boxes.length||boxes.some(b=>b.left<box.left||b.right>box.right||b.width<44||b.height<44))return false;
    return !boxes.some((a,i)=>boxes.some((b,j)=>i!==j&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top));
  });
  for(const goal of ['clue','alliance']){
    const {seed,raw,g,a,b,when}=sample(goal);
    const A=g.api.actorName(a),B=g.api.actorName(b);
    await save(raw);await graph();await hidden();
    assert(await within());await shot('宫谱-'+goal);
    const start=await text();
    await act('tie-rotate',1);assert(await within());await act('tie-rotate',0);
    assert.equal(await text(),start);
    await openPair(A,B);
    await hidden();await shot('来往-'+goal);
    assert.equal((await text()).includes('未核'),goal==='clue');
    await find('[data-do=tie-focus]').filter({hasText:B}).tap();assert((await text()).includes(B+'的往来'));
    await page.setViewportSize({width:320,height:568});assert(await within());await shot('窄屏-'+goal);
    await page.setViewportSize({width:390,height:844});await close();
    assert.equal(await page.evaluate(()=>Archive.exportText()),raw);
    await go('六宫');await act('open-六宫');
    await find('[data-do="see-npc"]').filter({hasText:A}).first().tap();
    await act('visit');await read(stop);await act('open-相见');await act('open-说项');
    await find('[data-do=tie-subject]').filter({hasText:B}).first().tap();
    if(goal==='clue')assert.equal(await find('#sheetBody [data-do=interact]').count(),0);
    await shot('问起-'+goal);await act('ask-witness');await tap('#stepLabel');await shot('对答-'+goal);
    await read(stop);assert.equal(await page.evaluate(()=>Archive.exportText()),saveText(g));
    await read();await home();await graph();
    if(goal==='alliance'){
      assert((await text()).includes('盟友'));
      await shot('私约');await openPair(A,B);
      assert((await text()).includes('本人证实'));await shot('当事人证实');
      await back();assert((await text()).includes('盟友'));
    }else await hidden();
    await close();rows.push({seed,goal,A,B,when});
  }
  const {raw,...stat}=crowdedCourt();
  await save(raw);await graph();
  const names=()=>find('[data-do=tie-edge] span').allTextContents();
  const first=await names();
  assert.equal(first.length,4);
  assert(await within());await shot('五人往来');
  await page.setViewportSize({width:320,height:568});assert(await within());await shot('五人往来窄屏');
  assert(await page.evaluate(()=>['#tbEra','#tbXun','#tbSilver','#tbPoints'].every(k=>{
    const el=document.querySelector(k);
    return el.clientWidth>=el.scrollWidth;
  })));
  await act('tie-more');assert(await within());await shot('往来次页');
  const rest=await names();
  assert.equal(new Set([...first,...rest]).size,stat.count);
  await act('tie-more');assert.deepEqual(await names(),first);
  await close();
  assert.equal(await page.evaluate(()=>Archive.exportText()),raw);
  rows.push({goal:'five',...stat});
  console.log(rows);
  return rows;
});
