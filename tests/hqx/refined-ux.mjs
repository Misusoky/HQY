import assert from 'node:assert/strict';
import {offlinePhone} from './device.mjs';
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
const g=driver(43,{},'Archive,meetingPlace,mlFavor,residenceOptions');
const opening=saveText(g);g.play();g.income();const ready=saveText(g);
// Prepare a genuine save with permission to move home, using normal royal visits.
for(let i=0;i<26&&g.api.mlFavor(g.s)<30;i++){
 if(g.api.meetingPlace('皇帝')&&g.s.energy>=25){g.go('yangxin');g.d('visit','皇帝');g.play((q,a)=>a.shownOptions().sort((x,y)=>(a.Stories.get(q.story).choices[y.i][2]?.favor||0)-(a.Stories.get(q.story).choices[x.i][2]?.favor||0))[0]?.i)}
 if(g.api.mlFavor(g.s)<30)g.next();
 g.income();
}
assert(g.api.mlFavor(g.s)>=30);
g.go('palaceOffice');const moving=saveText(g);
for(const width of [320,390])await offlinePhone('refined-ux-'+width,async f=>{
 const {page,save,tap,find,clickRow,choose,close,step,shot}=f;
 await save(opening);
 const sizes=[],parts=[];
 for(let i=0;i<50;i++){
  const q=await page.evaluate(()=>state.scene?{step:state.scene.step,rev:state.rev,text:state.scene.lines[state.scene.cursor]?.text}:null);
  if(!q)break;
  sizes.push(await find('#readingPanel').evaluate(e=>e.getBoundingClientRect().height));
  const read=await page.evaluate(()=>({whole:displayPage.parts.join(''),parts:displayPage.parts.slice(),index:displayPage.index,ok:document.querySelector('#spoken').scrollHeight<=document.querySelector('#spoken').clientHeight+1}));
  assert.equal(read.whole,q.text);assert(read.ok);
  if(read.parts.length>1)parts.push(read.parts.length);
  if(q.step==='pick')await find('#readChoices button:enabled').first().tap();
  else if(q.step==='menu')break;
  else await step();
 }
 assert(Math.max(...sizes)-Math.min(...sizes)<1,'对话框变高');
 await save(ready);
 assert.equal(await find('.home-distance,#roomStep').count(),0);
 await tap('[data-tab="状态"]');await choose('才艺');
 const tip=find('#sheetTips'),light=find('.hqx-guide-light'),target=find('#sheetBody [data-guide-target]');
 await tip.waitFor();await light.waitFor();
 assert.equal(await target.count(),1);assert.equal(await find('.guided-control').count(),0);
 const a=await light.boundingBox(),b=await target.boundingBox(),c=await tip.boundingBox();
 assert(a&&b&&c);assert(a.x<=b.x&&a.x+a.width>=b.x+b.width-2);
 assert(c.y+c.height<=b.y+1||c.y>=b.y+b.height-1,'引导挡住目标');
 await shot('spotlight-'+width);
 await tip.locator('.guide-dismiss').tap();
 assert.equal(await find('.hqx-guide-light').count(),0);assert.equal(await find('[data-guide-target]').count(),0);
 await close();
 const room=await page.evaluate(()=>residenceParts(state,state.world.residence)?.palace);
 await f.go('六宫');
 assert.equal(await find('#placeActs button').filter({hasText:'查探与请援'}).count(),0);
 assert.equal(await find('#placeActs button').filter({hasText:'关系网'}).count(),0);
 await clickRow('拜访妃嫔');
 const palace=await page.evaluate(()=>residenceParts(state,state.npcs[consorts()[0]].residence).palace);
 await clickRow(palace);
 const ids=await page.evaluate(()=>residenceResidents(state,UI.pane.args[0]).filter(r=>r.id!=='player'&&consorts().includes(r.id)).map(r=>actorName(r.id)));
 assert(ids.length);
 for(const who of ids)assert((await find('#sheetBody').innerText()).includes(who));
 await shot('palaces-'+width);
 await clickRow(ids[0]);assert(await find('#sheetBody').innerText());
 await close();await f.home();
 await tap('[data-tab="宫谱"]');await choose('关系网');
 assert(await find('#sheetBody button').filter({hasText:'查探与请援'}).count());
 await close();
 await save(moving);
 await clickRow('宫务与迁宫');await choose('迁宫');
 const before=await page.evaluate(()=>state.world.residence),dest=await page.evaluate(()=>residenceOptions(state,'player')[0]);
 assert(dest);
 await clickRow(dest);
 const after=await page.evaluate(()=>state.world.residence);
 assert.notEqual(before,after);assert(after.startsWith(dest));
 assert.equal(await find('#placeActs [data-guide-target]').count(),0);
 assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.hqx-guide-light')].length),0);
 await shot('move-'+width);
 return {sizes,parts,palace,ids,room,before,after};
},{viewport:{width,height:width===320?568:844}});
