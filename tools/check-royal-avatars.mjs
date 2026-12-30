import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {resolve,sep} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require('playwright'))}catch{({chromium}=require('playwright-core'))}
const root=resolve('.'),host='https://dev.hongqiangyin-preview.pages.dev';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined});
try {
  assert.match(readFileSync('sw.js','utf8'),/Array\.from\(\{length:74\}/);
  for(const width of [375,430]){
    const page=await browser.newPage({viewport:{width,height:800},isMobile:true,hasTouch:true,serviceWorkers:'block'});
    await page.route('**/*',route=>{
      const u=new URL(route.request().url()),file=resolve(root,u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1)));
      if(u.origin===host&&file.startsWith(root+sep)&&existsSync(file))return route.fulfill({path:file});
      return route.abort();
    });
    await page.goto(host);
    const result=await page.evaluate(async()=>{
      state=normalizeState(JSON.parse(JSON.stringify(DEFAULT_SAVE)));
      const rows=[];
      for(const [id,no] of Object.entries({'fr-jing':71,'fr-yun':72,'fr-su':73,'fr-ke':74})){
        state.avatarMap??={};state.avatarMap[id]=AV(1);
        const box=document.createElement('div');box.innerHTML=avatarHtml(id,'chat-av');document.body.append(box);
        const img=box.querySelector('img');await img.decode();
        rows.push([id,img.getAttribute('src'),img.naturalWidth,img.naturalHeight,avatarOf(id)]);
        box.remove();
      }
      return rows;
    });
    for(const [index,row] of result.entries()){
      const src='assets/avatars/'+(71+index)+'.jpg';
      assert.deepEqual(row.slice(1),[src,384,384,src]);
    }
    console.log(width,result);
    await page.close();
  }
} finally { await browser.close(); }
