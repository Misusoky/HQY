import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src('js/studio-practice.js'),ctx);
const studio=vm.runInContext('StudioPractice',ctx);
test('新六艺都有入口，琴书与厨房不改',()=>{
  for(const skill of ['画','舞','莳花','歌','医术','骑射']) assert.equal(studio.has(skill),true);
  for(const skill of ['琴','书','棋','香道','女红','烹饪']) assert.equal(studio.has(skill),false);
  const version=src('index.html').match(/studio-practice\.js\?v=(\d+)/)?.[1];assert.ok(version);
  assert.ok(src('sw.js').includes('./js/studio-practice.js?v='+version+"'"));
  assert.match(src('js/game.js'),/StudioPractice\.open\('骑射'/);
});
test('舞艺容许错过两拍',()=>{
  assert.equal(studio.danceWins(3),false);
  assert.equal(studio.danceWins(4),true);
  assert.equal(studio.danceWins(6),true);
});
test('歌艺的三个尾音选项都不同，每句只接原曲最后三声',()=>{
  for(const rotation of [0,1,2]){
    const opts=studio.tails([0,1,2,1,0],rotation);
    assert.equal(opts.length,3);
    assert.equal(new Set(Array.from(opts,x=>x.join(','))).size,3);
    assert.equal(opts.filter(x=>studio.sameTune(x,[2,1,0])).length,1);
  }
  assert.equal(studio.sameTune([2,1,0],[2,0,1]),false);
  assert.equal(studio.sameTune([2,1,0],[2,1]),false);
});
test('画艺的画片可两两换位，初局至少错四片，六片都归位才过关',()=>{
  const start=studio.shuffleScroll();
  assert.deepEqual([...start].sort(),[0,1,2,3,4,5]);
  assert.ok(start.filter((v,i)=>v!==i).length>=4);
  assert.equal(studio.solvedScroll(start),false);
  let current=start;
  for(let i=0;i<6;i++)if(current[i]!==i)current=studio.swap(current,i,current.indexOf(i));
  assert.equal(studio.solvedScroll(current),true);
  assert.equal(studio.solvedScroll([0,1,2]),false);
});
test('过关奖励限正确才艺；加速翻倍；跳过取消无额外奖励',()=>{
  assert.equal(studio.bonus('骑射',{arts:'骑射',solved:true}),1);
  assert.equal(studio.bonus('骑射',{arts:'骑射',solved:true},2),2);
  assert.equal(studio.bonus('骑射',{arts:'歌',solved:true},2),0);
  assert.equal(studio.bonus('歌',{arts:'歌',solved:false},2),0);
  assert.equal(studio.bonus('画',null),0);
});

function fakePractice(){
  class Element {
    constructor(){this.children=[];this.events={};this.attrs={};this.dataset={};this.style={setProperty(k,v){this[k]=v}};this.classList={add(){},remove(){},toggle(){}};this.disabled=false;this.textContent='';}
    addEventListener(k,cb){this.events[k]=cb}
    setAttribute(k,v){this.attrs[k]=String(v)}
    removeAttribute(k){delete this.attrs[k]}
    append(...children){this.children.push(...children)}
    replaceChildren(...children){this.children=children}
    insertBefore(el,before){this.children.splice(this.children.indexOf(before),0,el)}
    querySelectorAll(){return this.children.flatMap(v=>[v,...v.querySelectorAll()])}
    querySelector(){return null}
    contains(v){return this.querySelectorAll().includes(v)}
    focus(){}
    click(){if(!this.disabled)this.events.click?.()}
  }
  const ids=new Map(), get=id=>{if(!ids.has(id))ids.set(id,new Element());return ids.get(id)};
  const doc=new Element(), win=new Element();
  doc.getElementById=get;doc.createElement=()=>new Element();
  doc.activeElement=new Element();doc.activeElement.getClientRects=()=>[];
  const jobs=new Map();let timer=0;
  const c=vm.createContext({document:doc,window:win,AbortController,matchMedia:()=>({matches:true}),setInterval:()=>0,clearInterval(){},setTimeout(cb){jobs.set(++timer,cb);return timer},clearTimeout(id){jobs.delete(id)}});
  vm.runInContext(src('js/studio-practice.js')+'\nMath.random=()=>0;',c);
  const tick=()=>{if(jobs.size){const [id,cb]=jobs.entries().next().value;jobs.delete(id);cb()}};
  const flush=()=>{while(jobs.size)tick()};
  const button=name=>get('artsBoard').querySelectorAll().find(x=>x.textContent===name);
  return {get,tick,flush,button,open:kind=>vm.runInContext('StudioPractice.open('+JSON.stringify(kind)+')',c)};
}
test('歌艺弹窗：静音可看示范，错后重试，正确接两句，播放中取消',async()=>{
  const {open,get,flush,button}=fakePractice();
  const session=open('歌');
  assert.equal(button('确认接唱').disabled,true);
  button('听示范').click();flush();
  button('高 · 高 · 低').click();flush();button('确认接唱').click();
  assert.match(get('artsStatus').textContent,/高、中、低/);
  get('artsRetry').click();
  for(const right of ['高 · 中 · 低','中 · 高 · 中']){
    button('听示范').click();flush();button(right).click();flush();button('确认接唱').click();
  }
  flush();assert.equal((await session.result).solved,true);session.close();
  const second=open('歌');button('听示范').click();get('artsCancel').click();flush();
  assert.equal(await second.result,null);second.close();
});
test('画艺弹窗：能看小样、选中并撤销、交换后自动过关',async()=>{
  const {open,get,flush,button}=fakePractice();
  const session=open('画');
  const board=get('artsBoard');
  button('看原画小样').click();
  assert.ok(board.querySelectorAll().some(x=>x.className==='studio-paint-sample'));
  const tile=i=>board.querySelectorAll().find(x=>x.attrs['data-studio-cell']===String(i));
  tile(0).click();assert.equal(tile(0).attrs['aria-pressed'],'true');
  tile(0).click();assert.equal(tile(0).attrs['aria-pressed'],'false');
  const pos=Array.from({length:6},(_,i)=>{const [x,y]=tile(i).style.backgroundPosition.split(' ').map(parseFloat);return x/50+3*y/100});
  for(let i=0;i<6;i++)if(pos[i]!==i){const j=pos.indexOf(i);tile(i).click();tile(j).click();[pos[i],pos[j]]=[pos[j],pos[i]]}
  flush();assert.equal((await session.result).solved,true);session.close();
});

test('画艺手机拼图有独立的三列布局，页面与离线缓存指向新样式',()=>{
  assert.match(src('css/game.css'),/\.studio-paint\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
  const version=src('index.html').match(/css\/game\.css\?v=(\d+)/)?.[1];
  assert.ok(version);
  assert.ok(src('sw.js').includes('./css/game.css?v='+version+"'"));
});


test('舞艺弹窗：不开局不计时，早按和重复按不计分，四拍即过',async()=>{
  const {open,get,tick,flush,button}=fakePractice();
  const session=open('舞');
  flush();assert.equal(button('等拍子').disabled,true);
  assert.match(get('artsRules').textContent,/现在踏步/);
  button('开始').click();
  button('等拍子').click();
  for(let i=0;i<6;i++){
    tick();
    const hit=button('现在踏步');assert.ok(hit);
    if(i<4){hit.click();hit.click()}else tick();
    tick();
  }
  assert.match(get('artsStatus').textContent,/4／6/);
  flush();assert.equal((await session.result).solved,true);session.close();
});
test('漏拍给提示并可重试，跳过和取消不结算额外奖励',async()=>{
  const {open,get,flush,button}=fakePractice();
  const s=open('舞');button('开始').click();flush();
  assert.match(get('artsStatus').textContent,/0／6/);
  assert.equal(get('artsRetry').hidden,false);
  get('artsRetry').click();assert.equal(button('等拍子').disabled,true);
  button('开始').click();get('artsSkip').click();flush();
  assert.equal((await s.result).solved,false);s.close();
  const next=open('舞');button('开始').click();get('artsCancel').click();flush();
  assert.equal(await next.result,null);next.close();
});

test('三份花圃都有解；不可斜移、穿石或叠放花盆',()=>{
  const start=[0,2,8];
  for(const to of [4,2,6])assert.equal(studio.moveFlower(start,0,to,4),null);
  assert.deepEqual([...studio.moveFlower(start,0,1,4)],[1,2,8]);
  for(const {start,goal,stone} of studio.flowerBeds){
    let positions=start,steps=0;
    const solved=p=>p.join()===goal.join();
    const move=(p,a,b)=>studio.moveFlower(p,a,b,stone);
    while(!solved(positions)){
      assert.ok(++steps<=20);
      const next=studio.firstMove(positions,9,solved,move);
      assert.ok(next);
      positions=move(positions,...next);
    }
    assert.ok(steps>=4);
  }
});
test('移动花盆可提示，撤回后可以重新完成',async()=>{
  const {open,get,flush,button}=fakePractice();
  const s=open('莳花'),b=get('artsBoard'),sample=studio.flowerBeds[0];
  const cell=i=>b.querySelectorAll().find(el=>el.attrs['data-puzzle-cell']===String(i));
  const done=v=>v.join()===sample.goal.join();
  const move=(v,a,b)=>studio.moveFlower(v,a,b,sample.stone);
  assert.equal(button('撤一步').disabled,true);
  button('提示').click();
  const first=studio.firstMove(sample.start,9,done,move);
  assert.equal(cell(first[0]).attrs['aria-pressed'],'true');cell(first[1]).click();
  assert.equal(button('撤一步').disabled,false);
  button('撤一步').click();assert.equal(button('撤一步').disabled,true);
  let values=sample.start;
  while(!done(values)){
    const next=studio.firstMove(values,9,done,move);
    cell(next[0]).click();cell(next[1]).click();values=move(values,...next);
  }
  flush();assert.equal((await s.result).solved,true);s.close();
});
test('筛面每轮四块碎石，点错不扣分，最后一块才算完成',async()=>{
  for(const layout of studio.siftLayouts){
    assert.equal(layout.length,12);assert.equal([...layout].filter(x=>x==='石').length,4);
  }
  const {open,get,flush}=fakePractice(),session=open('医术');
  const cells=token=>get('artsBoard').querySelectorAll().filter(el=>el.attrs['data-sift-token']===token);
  cells('叶')[0].click();cells('珠')[0].click();
  assert.equal(get('artsBoard').children[0].textContent,'已拣 0／4 块');
  cells('石').forEach((c,i)=>{
    c.click();c.click();
    assert.equal(get('artsBoard').children[0].textContent,'已拣 '+(i+1)+'／4 块');
  });
  flush();assert.equal((await session.result).solved,true);session.close();
  const skipped=open('医术');get('artsSkip').click();
  assert.equal((await skipped.result).solved,false);skipped.close();
  const canceled=open('医术');get('artsCancel').click();
  assert.equal(await canceled.result,null);canceled.close();
});


test('画卷是独立构图，八幅轮完才重现；连续两次及跨轮换袋不重复',()=>{
  const names=Array.from(studio.layouts,x=>x[0]);assert.equal(names.length,8);assert.equal(new Set(names).size,8);
  const pictures=Array.from(studio.layouts,x=>studio.scrollArt(x));assert.equal(new Set(pictures).size,8);
  // 固定随机数仍应完整遍历，不靠重新掷出不同项。
  const c=vm.createContext({});vm.runInContext(src('js/studio-practice.js')+'\nMath.random=()=>0;',c);const r=vm.runInContext('StudioPractice',c);
  const picked=Array.from({length:16},()=>r.nextScroll()[0]);assert.equal(new Set(picked.slice(0,8)).size,8);assert.equal(new Set(picked.slice(8)).size,8);assert.notEqual(picked[7],picked[8]);
});

test('画艺真实弹窗入口：每轮不同原画，小样和六片使用同一原画',async()=>{
  const {open,get,button}=fakePractice();const seen=[];
  for(let i=0;i<8;i++){const session=open('画');let board=get('artsBoard');
    const tiles=()=>board.querySelectorAll().filter(x=>Object.hasOwn(x.attrs||{},'data-studio-cell'));
    assert.equal(tiles().length,6);const picture=tiles()[0].style.backgroundImage;assert.ok(tiles().every(x=>x.style.backgroundImage===picture));
    button('看原画小样').click();const sample=board.querySelectorAll().find(x=>x.className==='studio-paint-sample');assert.equal(sample.style.backgroundImage,picture);seen.push(picture);
    get('artsCancel').click();assert.equal(await session.result,null);session.close();
  }assert.equal(new Set(seen).size,8);
});
