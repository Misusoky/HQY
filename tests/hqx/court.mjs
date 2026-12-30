import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {dir} from './phone.mjs';
import {offlinePhone} from './device.mjs';
import {saveText} from './fixtures.mjs';
import {chiefOffer,chiefVisit,ready} from './intercept.mjs';
import {driver} from './driver.mjs';
const same=async(page,g)=>{
  const actual=await page.evaluate(()=>Archive.exportText()),expected=saveText(g);
  if(actual!==expected){
    const a=JSON.parse(actual),b=JSON.parse(expected);
    const index=b.moves.findIndex((v,i)=>JSON.stringify(v)!==JSON.stringify(a.moves[i]));
    throw Error('界面与回放不符 '+JSON.stringify({index,actual:a.moves[index],expected:b.moves[index],a:a.summary,b:b.summary}));
  }
};
const menu=q=>q.step==='menu'?'stop':null;
async function messages(f){
  const {save,page,act,read,choose,shot,find,clickRow,tap,hit}=f;
  const results=[];
  for(const seed of [1,2]){
    const g=chiefVisit(seed);
    await save(saveText(g));
    await clickRow('御前内侍');await act('visit');await read(menu);await act('open-相见');await act('open-御前赏银');
    await choose('赏二十两');const reply=chiefOffer(g);
    await shot('御前赏银-'+reply);await read();await same(page,g);
    results.push({seed,reply,silver:g.s.protagonist.silver});
  }
  for(const [seed,op] of [[1,'passNote'],[1,'intercept'],[3,'intercept']]){
    const {g}=ready(seed);
    await save(saveText(g));await tap('#hsRest');await shot('御前消息');
    assert((await find('#sheetBody').innerText()).includes('原定今夜'));
    await act(op);g.d(op);
    await same(page,g);
    assert(!await find('button[data-do="intercept"]:visible').count());
    const changed=!!g.api.chamberIntelCurrent().win;
    await page.reload();await tap('#btnContinue');await same(page,g);
    await tap('#hsRest');await act('rest');g.d('rest');
    if(changed){
      await read(menu);await hit('婉辞，今夜不见');g.play(null,()=>true);g.d('nightDecision','declined');
    }
    await shot('递帖-'+(op==='passNote'?'照旧':changed?'改口':'未成'));
    await read();g.play();await same(page,g);
    results.push({seed,op,changed,kind:g.s.bedchamber.last.kind});
  }
  return results;
}
async function slots(f){
  const {page,save,act,tap,choose,shot,close,find,exportFile}=f;
  const settings=()=>tap('[data-local="settings"]:visible');
  const confirm=()=>tap('#confirm [data-local=confirm]');
  const saved=[];
  for(let i=1;i<=6;i++){
    const g=driver(i+15,{family:i-1},'Archive');g.play();
    for(let n=1;n<i;n++)g.next();
    const raw=saveText(g);saved.push(raw);
    await save(raw);await settings();await act('save-'+i);
    assert.equal(await page.evaluate(i=>Archive.exportText(i),i),raw);
    await close();
  }
  await settings();await shot('六个手动档');
  await act('save-1');await tap('#confirm [data-local=decline]');
  assert.equal(await page.evaluate(()=>Archive.exportText(1)),saved[0]);
  for(const i of [6,5,4,3,1,2]){
    const name=join(dir,'手动档'+i+'.json'),file=page.waitForEvent('download');
    await act('export-'+i);await (await file).saveAs(name);
    assert.equal(readFileSync(name,'utf8'),saved[i-1]);
    await act('load-'+i);await confirm();assert.equal(await page.evaluate(()=>Archive.exportText()),saved[i-1]);
    await settings();
  }
  await act('save-6');await confirm();
  assert.equal(await page.evaluate(()=>Archive.exportText(6)),saved[1]);
  await exportFile('第二局存档');
  const data=readFileSync(join(dir,'第二局存档.json'),'utf8');
  assert.equal(data,saved[1]);
  for(const broken of ['{"game":"红墙引"}',data.replace('"seed":17','"seed":777'),'{']){
    await find('#loadFile').setInputFiles({name:'损坏.json',mimeType:'application/json',buffer:Buffer.from(broken)});
    await page.waitForTimeout(250);
    assert(!await find('#confirm').isVisible());
    assert.equal(await page.evaluate(()=>Archive.exportText()),data);
  }
  await choose('阅读');await choose('放大正文');await choose('减弱动效');await close();
  await page.reload();await tap('#btnContinue');
  assert.deepEqual(await page.evaluate(()=>[options.large,options.reduce]),[true,true]);
  assert.equal(await page.evaluate(()=>Archive.exportText()),data);
  await save(saved[4]);await settings();
  const entries=await page.evaluate(()=>[0,1,2,3,4,5,6].map(i=>Archive.slot(i).turn));
  assert.deepEqual(entries,[4,0,1,2,3,4,1]);
  await shot('导入后手动档');await close();
  return {entries,wrongFiles:3,download:JSON.parse(data).summary};
}
const runs={messages,slots};
const names=process.argv.slice(2);
await offlinePhone('court',async f=>{
  const outcome={};
  for(const name of names.length?names:Object.keys(runs)){
    console.log(name);
    outcome[name]=await runs[name](f);
    console.log(outcome[name]);
  }
  return outcome;
});
