import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=process.env.HQY_TEST_ROOT||fileURLToPath(new URL('../',import.meta.url));
const out=process.env.HQY_CARD_EVIDENCE;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const host='https://dev.hongqiangyin-preview.pages.dev';
const errors=[];
try{
 for(const [width,height] of [[320,568],[360,720],[390,844],[430,932],[1366,768]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<500,isMobile:width<500,locale:'zh-CN',serviceWorkers:'block',acceptDownloads:true});
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url()),file=resolve(root,url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1)));
    if(url.origin!==host||!file.startsWith(resolve(root)+sep)||!existsSync(file))return route.abort();
    return route.fulfill({path:file});
  });
  await page.goto(host);
  await page.evaluate(()=>document.fonts.ready);
  for(const id of ['phoenix','poison']){
    const snapshot={title:id==='phoenix'?'凤仪天下':'赐毒身亡',name:'闻人令仪',rank:'皇后',tenure:'十二年三个月',date:'承安十二年三月下旬',achievements:id==='phoenix'?['册立中宫','与帝同心','膝下子女 3 人','曾以子嗣晋位','昭儿 · 学识有成','执掌份例核查','掌宴','琴艺有成','功绩 24']:['入宫十二年三个月'],biography:id==='phoenix'?'你入宫十二年三个月，如今位居皇后。你亲生的孩子昭儿与你十分亲近，读书渐露才华。在宫中潜心研习琴艺，渐有所成。一朝受册，正位中宫，六宫自此奉你为主。':'你入宫十二年三个月，如今位居答应。一碗毒汤，断了余生。'};
    await page.evaluate(({id,snapshot})=>{
      const dlg=document.getElementById('butterflyEnding');if(dlg.open)dlg.close();
      state={butterflyEnd:{id,awake:true,card:snapshot},protagonist:{name:snapshot.name,rank:snapshot.rank},time:{year:12,month:3,xun:2}};
      phase='DREAM_END';ButterflyChronicle.showEnding();
    },{id,snapshot});
    await page.waitForFunction(()=>document.querySelector('#lifeCardImage')?.naturalWidth===1080);
    await page.waitForTimeout(300);
    const geometry=await page.evaluate(()=>{
      const dialog=document.getElementById('butterflyEnding'),card=dialog.querySelector('.rm-card'),image=document.getElementById('lifeCardImage');
      const crop=image.getBoundingClientRect(),scale=Math.min(crop.width/image.naturalWidth,crop.height/image.naturalHeight);
      const vis=id=>{const b=document.getElementById(id),r=b.getBoundingClientRect();return !b.hidden&&r.width>0&&r.height>=40&&r.bottom<=innerHeight&&r.top>=0&&r.right<=innerWidth};
      return {view:dialog.classList.contains('card-view'),height:card.clientHeight,scroll:card.scrollHeight,bodyScroll:dialog.querySelector('.rm-body').scrollHeight,bodyHeight:dialog.querySelector('.rm-body').clientHeight,scale,inside:crop.top>=0&&crop.bottom<=innerHeight,save:vis('lifeSave'),exit:vis('butterflyWakeExit'),alt:image.alt,card:JSON.stringify(state.butterflyEnd.card)};
    });
    assert.ok(geometry.view&&geometry.inside&&geometry.save&&geometry.exit,JSON.stringify(geometry));
    assert.ok(geometry.scroll<=geometry.height+1&&geometry.bodyScroll<=geometry.bodyHeight+1,JSON.stringify(geometry));
    assert.ok(geometry.scale>.19,JSON.stringify(geometry));
    assert.equal(await page.locator('.guide-layer[style*="visible"]').count(),0,'结局卡不应被引导遮挡');
    assert.ok(geometry.alt.includes(snapshot.biography)&&geometry.alt.includes(snapshot.date));
    for(const item of snapshot.achievements)assert.ok(geometry.alt.includes(item),item);
    assert.equal(geometry.card,JSON.stringify(snapshot));
    assert.match(geometry.alt,id==='poison'?/汤|御前/:/黄粱|蝶粉/);
    if(out)await page.screenshot({path:resolve(out,width+'-'+id+'.png')});
    if(width===390&&id==='phoenix'&&!process.env.HQY_TEST_ROOT){
      const dl=page.waitForEvent('download');await page.locator('#lifeSave').click();const got=await dl;
      assert.match(got.suggestedFilename(),/红墙引-闻人令仪-凤仪天下\.png/);
      if(out)await got.saveAs(resolve(out,'card-export.png'));
    }
    console.log(width,height,id,geometry.scale.toFixed(2),'完整卡、保存与退出可见，无滚动');
    await page.evaluate(()=>{document.getElementById('butterflyEnding').close();LifeCard.reset()});
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}