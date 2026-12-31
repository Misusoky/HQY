import assert from 'node:assert/strict';
import {offlinePhone} from './device.mjs';
import {saveText} from './fixtures.mjs';
import {driver} from './driver.mjs';

await offlinePhone('home',async f=>{
  const {tap,page,save,shot}=f,rows=[],sizes=[[390,844],[320,568],[375,812],[360,800],[412,915],[430,932],[568,320],[844,390],[768,1024],[1280,800]];
  const center=()=>page.waitForFunction(()=>{
    const p=document.querySelector('#homePan[data-room-ready]');
    return p?.clientWidth&&Math.abs(2*p.scrollLeft+p.clientWidth-p.scrollWidth)<=2;
  });
  const g=driver(4,{},'Archive');g.play();const raw=saveText(g);
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    await save(raw);
    await center();
    await shot('room-'+width);
    const row=await page.evaluate(()=>{
      const p=document.querySelector('#homePan'),box=p.getBoundingClientRect();
      const labels=Array.from(p.querySelectorAll('.hs:not([hidden])>span'),el=>{
        const {top,bottom,left,right}=el.getBoundingClientRect();
        return {id:el.parentElement.id,top,bottom,left:left-box.left,right:right-box.left};
      });
      const overlap=[];
      for(let i=0;i<labels.length;i++)for(const b of labels.slice(i+1)){
        const a=labels[i];
        if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top)overlap.push([a.id,b.id]);
      }
      return {width:box.width,height:box.height,overlap,
        partial:labels.filter(e=>e.left<box.width&&e.right>0&&(e.left<0||e.right>box.width)).map(e=>e.id),
        seen:labels.filter(e=>e.left>=0&&e.right<=box.width).map(e=>e.id)};
    });
    console.log(width,height,'裁边',row.partial,'重叠',row.overlap);rows.push(row);
    assert(row.seen.includes('hsSkills')&&row.seen.includes('hsOut')&&row.seen.includes('hsMeal'));
    if(width===390){
      // 仍在同一间屋里。模拟横景排版晚一拍，先自动居中，再验证手动改过视点后不会跳回去。
      const resize=async height=>{
        await page.setViewportSize({width,height});
        await page.waitForFunction(h=>innerHeight===h,height);
        await page.waitForTimeout(220);
      };
      await resize(812);await center();await resize(844);await center();
      assert.equal(await page.locator('.home-distance').count(),0);
      const pan=await page.locator('#homePan').boundingBox(),session=await page.context().newCDPSession(page);
      const swipe=async dir=>{
        const y=pan.y+pan.height*.40,x=dir<0?pan.x+50:pan.x+pan.width-50,end=dir<0?pan.x+pan.width-40:pan.x+40;
        await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
        for(let i=1;i<=12;i++){await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(end-x)*i/12,y}]});await page.waitForTimeout(22)}
        await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        await page.waitForTimeout(180);
      };
      for(let i=0;i<5;i++)await swipe(-1);
      await tap('#hsAllowance');await shot('received');
      const left=()=>page.locator('#homePan').evaluate(p=>p.scrollLeft);
      assert(await left()<5);await resize(816);assert(await left()<5);await resize(844);assert(await left()<5);
      for(let i=0;i<5;i++)await swipe(1);await shot('bed');
      assert(await left()>0);for(let i=0;i<5;i++)await swipe(-1);await shot('desk');
      await page.reload({waitUntil:'domcontentloaded',timeout:30000});await tap('#btnContinue');await center();
    }
  }
  assert.deepEqual(rows.flatMap(r=>r.overlap),[]);
  assert.deepEqual(rows.filter(r=>r.width<=440&&r.height>=568).flatMap(r=>r.partial),[]);
  return rows;
});
