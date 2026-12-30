// 用页面给出的题面解题。浏览器中不写状态、不改时钟，不点「跳过」冒充完成。
import {driver} from './driver.mjs';
import {saveText} from './fixtures.mjs';
import {offlinePhone} from './device.mjs';
import assert from 'node:assert/strict';
import {dir} from './phone.mjs';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

const extra='Archive,skillNumber,FORMS,craftMaterialsInBag,kitchenMaterialsInBag';
const games=['书','棋','琴','画','莳花','医术','骑射','舞','歌','香道','女红','合香','绣作','压丸','下厨'];
const list=process.argv.length>2?process.argv.slice(2):games;

async function music({page,tap,find}){
  for(let i=0;i<2;i++){
    const phrase=page.evaluate(()=>new Promise(resolve=>{
      const el=document.querySelector('#artsStatus'),notes=[];
      const o=new MutationObserver(()=>{
        if(el.innerText.includes('示范'))notes.push(el.innerText.match(/[宫商角徵羽]/)?.[0]);
        if(el.innerText.includes('轮到你')){o.disconnect();resolve(notes)}
      });
      o.observe(el,{childList:true});
      setTimeout(()=>{o.disconnect();resolve([])},9500);
    }));
    await tap('#artsPlay');
    const notes=await phrase;
    assert(notes.length>=2);
    for(const note of notes)await find('#artsBoard button').filter({hasText:note}).tap();
  }
}
async function brush({page,tap,find}){
  for(let i=0;i<20;i++){
    const step=await find('#artsBoard path.inked').count();
    if(!await find('#artsChoices button:enabled').count())break;
    await tap('#artsChoices button:has(path.marked:nth-child('+(step+1)+'))');
    if(!await page.evaluate(()=>!!state.mini))break;
  }
}
async function painting({find,tap}){
  const cells=await find('[data-studio-cell]').evaluateAll(tiles=>tiles.map(b=>{
    const [x,y]=b.style.backgroundPosition.split(' ').map(n=>parseFloat(n));
    return x/50+y*3/100;
  }));
  assert.equal(cells.length,6);
  for(let i=0;i<6;i++){
    const j=cells.indexOf(i);
    if(j===i)continue;
    await tap('[data-studio-cell="'+i+'"]');await tap('[data-studio-cell="'+j+'"]');
    [cells[i],cells[j]]=[cells[j],cells[i]];
  }
}
async function dance({hit,tap,find,page}){
  await find('#artsBoard button').filter({hasText:'开始'}).first().tap();
  for(let i=0;i<6;i++){
    const pulse=find('#artsBoard button.is-lit');
    await pulse.waitFor({timeout:3000});
    const b=await pulse.boundingBox();
    await page.touchscreen.tap(b.x+b.width*.5,b.y+b.height*.5);
    await pulse.waitFor({state:'hidden'});
  }
}
async function bow({find,hit}){
  if(await find('button:visible').filter({hasText:'用逐格瞄准'}).count())await hit('用逐格瞄准');
  for(let i=0;i<2;i++){
    const target=await find('.studio-track span').evaluateAll(nodes=>nodes.findIndex(n=>n.innerText==='靶'));
    assert(target>=0);await hit('开始瞄准');
    for(let j=0;j<target;j++)await hit('移一格');
    await hit('击靶');
  }
}
async function sing({find,hit}){
  for(let i=0;i<2;i++){
    await hit('听示范');await find('[data-song-choice="0"]:enabled').waitFor();
    const notes=await find('.studio-song-track span').evaluateAll(dots=>dots.slice(-3).map(el=>['低','中','高'][Number(el.dataset.pitch)]).join(' · '));
    await find('[data-song-choice]').filter({hasText:notes}).tap();
    await find('[data-song-choice="0"]:enabled').waitFor();await hit('确认接唱');
  }
}
async function sow({tap,find}){
  const hint='[data-puzzle-control="hint"]';
  for(let i=0;i<30;i++){
    if(!await find(hint+':enabled:visible').count())return;
    await tap(hint);await tap('[data-puzzle-cell].is-next');
  }
  assert.fail('未把三盆花都送到位');
}
async function weiqi({find,tap}){
  if(!await find('#goBoard .go-hint').count())await tap('#goBoard button:enabled');
  if(await find('#goBoard .go-hint').count())await tap('#goBoard .go-hint');
}

async function stitch({find,page,tap}){
  const points=await find('#embroideryGuide').evaluate(path=>{
    const matrix=path.getScreenCTM(),len=path.getTotalLength(),n=Math.ceil(len/4);
    return Array.from({length:n+1},(_,i)=>{
      const p=path.getPointAtLength(len*i/n).matrixTransform(matrix);
      return {x:p.x,y:p.y};
    });
  });
  const first=points.shift();
  await page.mouse.move(first.x,first.y);await page.mouse.down();
  for(const {x,y} of points)await page.mouse.move(x,y);
  await page.mouse.up();await tap('#embroideryDone');
}

async function dial({find},steps){
  const rotations=await find('[data-incense-ring]').evaluateAll(rings=>rings.map(e=>[Number(e.dataset.incenseRing),Number(e.style.transform.match(/-?\d+/)[0])]));
  const deg=Object.fromEntries(rotations);
  assert.equal(rotations.length,3);
  for(let i=0;i<2;i++){
    const n=(Math.round((deg[2]-deg[i])/(360/steps))%steps+steps)%steps;
    const b=find('.incense-ring-control').nth(i).locator('button');
    for(let j=0;j<Math.min(n,steps-n);j++)await b.nth(n>steps/2?0:1).tap();
  }
}
async function press({page,find}){
  const hold=find('#pillHold');
  for(let i=0;i<2;i++){
    await page.waitForFunction(()=>!document.querySelector('#pillHold').disabled);
    const low=await find('#pillModal').evaluate(el=>parseFloat(el.style.getPropertyValue('--pill-low')));
    const b=await hold.boundingBox();
    await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
    await page.mouse.down();
    await page.waitForTimeout((low+12)*16);
    await page.mouse.up();
  }
}
const actions={
  书:brush,棋:weiqi,琴:music,画:painting,莳花:sow,医术:async({tap})=>{
    for(let i=0;i<4;i++)await tap('[data-sift-token="石"]:enabled');
  },骑射:bow,舞:dance,歌:sing,香道:f=>dial(f,6),女红:stitch,合香:f=>dial(f,12),绣作:stitch,压丸:press,下厨:cook
};


async function cook({page,find}){
  // 只记住已经翻开的牌。错配后等它自己翻回去。
  const known=new Map(),cards=find('#catchGrid .catch-card-button');
  let seen=0;
  async function flip(i){
    await cards.nth(i).tap();
    const name=(await cards.nth(i).getAttribute('aria-label')).split('，')[0];
    known.set(i,name);
    return name;
  }
  for(let i=0;i<16;i++){
    await page.waitForFunction(()=>!state.mini||document.querySelector('#catchGrid button[aria-disabled=false]'));
    if(!await page.evaluate(()=>!!state.mini))break;
    const table=await cards.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('aria-disabled')==='false'));
    const open=Array.from(known.keys()).filter(j=>table[j]);
    const first=open.find(j=>open.some(k=>k!==j&&known.get(k)===known.get(j)))??seen++;
    assert(first<16);
    const seek=await flip(first);
    const second=open.find(j=>j!==first&&known.get(j)===seek)??seen++;
    assert(second<16);
    await flip(second);
    if(await page.evaluate(()=>state?.mini&&!Array.from(document.querySelectorAll('#catchRecipe [aria-label]')).some(el=>el.getAttribute('aria-label').includes('未配齐'))))break;
  }
}

function scenario(key){
  const kind=({合香:'香',绣作:'绣',压丸:'药',下厨:'食'})[key];
  const skill=({香:'香道',绣:'女红',药:'医术',食:'画'})[kind]||key;
  const g=driver(1,skill==='骑射'?{}:{skills:{[skill]:40}},extra);
  g.play();g.income();
  if(kind&&kind!=='食'){
    for(let i=0;i<4;i++){g.d('train',skill);g.d('settleMini',g.s.mini.id,1)}
  }
  if(skill==='骑射')g.go('polo');
  if(key==='下厨')g.go('kitchen');
  return {g,kind,skill};
}
async function open(f,key,sc){
  const {tap,act,choose,find,save,page}=f,{g,kind,skill}=sc;
  await save(saveText(g));
  if(kind){
    if(kind==='食')await act('open-备料');
    else await tap('#hsCraft');
    await act('mat');
    if(kind==='食')await act('mat',1);
    await act('make');
  }else{
    if(skill!=='骑射'){
      await tap('#hsSkills');
      await act('open-修习');
    }
    await act('train');
  }
  const m=await page.evaluate(()=>state.mini);
  assert(m);assert.equal(m.key,kind||skill);
  if(kind)g.d('make',m.kind,m.plan.names,m.plan.energy,m.plan.form,m.plan.maid);
  else if(skill==='骑射')g.d('train',skill);
  else g.d('train',skill,'solo');
  assert.deepEqual(m,JSON.parse(JSON.stringify(g.s.mini)));return m;
}

await offlinePhone(process.env.HQX_LABEL||'boards',async f=>{
  const {page,shot,tap,find}=f;
  const rows=[];
  for(const key of list){
    const sc=scenario(key),{g,kind}=sc;
    console.log('开局',key);
    const start=performance.now(),m=await open(f,key,sc);
    const before=g.s.energy;
    writeFileSync(join(dir,'待玩-'+key+'.json'),await page.evaluate(()=>Archive.exportText()));
    await shot('play-'+key);
    if(key==='画'){
      const pieces=()=>find('[data-studio-cell]').evaluateAll(tiles=>tiles.map(b=>b.style.backgroundPosition));
      const a=await pieces();
      await page.reload();await tap('#btnContinue');
      await page.waitForSelector('[data-studio-cell]');
      assert.deepEqual(await pieces(),a);
      assert.deepEqual(await page.evaluate(()=>state.mini),m);
    }
    await actions[key](f);
    await page.waitForFunction(()=>!state.mini,null,{timeout:3300});
    const result=await page.evaluate(key=>({energy:state.energy,success:state.solved?.[key],n:state.miniCounts?.[key],
      name:state.inventory.at(-1)?.name,rev:state.rev,random:state.random,events:state.events}),m.key);
    g.d('settleMini',m.id,1);
    assert.equal(result.energy,g.s.energy);
    assert(result.energy<before&&result.success&&result.n);
    assert.equal(result.rev,g.s.rev);
    assert.equal(result.random,g.s.random);
    assert.deepEqual(result.events,JSON.parse(JSON.stringify(g.s.events)));
    if(kind)assert.equal(result.name,g.s.inventory.at(-1).name);
    const row={key,id:m.id,expectedSkill:kind?undefined:g.api.skillNumber(key),energy:result.energy-before,product:kind?result.name:undefined,
      solved:result.success,ms:Math.round(performance.now()-start)};
    console.log('结算',key,row.energy,row.product||row.expectedSkill,row.ms+'ms');
    rows.push(row);
    await shot('complete-'+key);
  }
  return rows;
});
