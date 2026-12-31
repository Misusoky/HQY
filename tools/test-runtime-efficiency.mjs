// 本地模拟手机浏览器，不创建真实的音频、存档或网络连接。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

function runtime(extras={}){
  const events={},intervals=new Set(),timeouts=new Set(),writes=[];
  const document={
    hidden:false,documentElement:{dataset:{}},body:{appendChild(){}},
    addEventListener(type,fn){(events[type]??=[]).push(fn)}
  };
  const ctx=vm.createContext({
    console,document,navigator:{},location:{search:''},window:{addEventListener(){}},
    localStorage:{getItem(){return null},setItem(k,v){writes.push([k,v])}},
    setInterval(fn){intervals.add(fn);return fn},clearInterval:fn=>intervals.delete(fn),
    setTimeout(fn){timeouts.add(fn);return fn},clearTimeout:fn=>timeouts.delete(fn),
    ...extras
  });
  const run=code=>vm.runInContext(code,ctx);
  const load=(...files)=>files.forEach(file=>run(readFileSync('js/'+file+'.js','utf8')));
  const hide=hidden=>{document.hidden=hidden;for(const fn of events.visibilitychange)fn()};
  return {run,load,hide,document,intervals,timeouts,writes};
}

test('旬首只写当前和自动档各一次，操作后仍有独立可用的回退点',async()=>{
  const {run,load,writes}=runtime();
  load('content','rules','storage','game');
  run(`schedulePalaceNotices=()=>{};phase='FOCUS_SELECT';
    state={turn:5,protagonist:{name:'素心',attributes:{体质:63},silver:80},inventory:[]};
    syncActionState();saveXunStart();`);
  await Promise.resolve();
  assert.deepEqual(writes.map(([key])=>key),['sgd_current','sgd_slot_auto']);
  assert.equal(writes[0][1],writes[1][1]);
  assert.equal(JSON.parse(writes[0][1]).state.protagonist.silver,80);
  run("state.protagonist.silver=62;syncActionState();syncActionState()");
  await Promise.resolve();
  assert.equal(writes.length,4);
  const saved=JSON.parse(writes.at(-1)[1]);
  assert.equal(saved.state.protagonist.silver,62);
  assert.equal(saved.xunStart.state.protagonist.silver,80);
});

test('同轮多条气泡只量一次高度；同数量物品换名也刷新标记',async()=>{
  const {load,run,document}=runtime();
  let reads=0;
  const body={get scrollHeight(){reads++;return 1812},scrollTop:0};
  document.querySelector=()=>body;
  load('content','rules','ui','game');
  run(`state={inventory:[{name:'梅花帕'}]};
    const old=UI.nameTerms();
    for(let i=0;i<100;i++)Game.scrollChatEnd();`);
  await Promise.resolve();
  assert.equal(reads,1);
  assert.equal(body.scrollTop,1812);
  assert.ok(run('UI.nameTerms()===old'));
  assert.equal(run("state.inventory[0].name='红豆簪';UI.nameTerms()[0]"),'红豆簪');
  assert.equal(run("UI._termPattern.test('梅花帕')"),false);
  run('Game.scrollChatEnd()');await Promise.resolve();
  assert.equal(reads,2);
});

test('只读音量的手机也能停止音乐与计时器，切到后台时立即暂停',()=>{
  let track;
  class Audio{
    constructor(){track=this;this.dataset={};this.style={}}
    get volume(){return 1}
    set volume(v){}
    setAttribute(){} load(){}
    play(){this.paused=false;return Promise.resolve()}
    pause(){this.paused=true}
  }
  const {load,run,intervals,hide}=runtime({Audio});
  load('storage');
  run('BGM.start();BGM.stop()');
  for(let i=0;i<10;i++)for(const cb of intervals)cb();
  assert.equal(intervals.size,0);assert.equal(track.paused,true);
  run('BGM.start()');
  hide(true);assert.equal(track.paused,true);
  hide(false);assert.equal(track.paused,false);
  run('BGM.stop()');hide(true);hide(false);
  assert.equal(track.paused,true);assert.equal(intervals.size,0);
});

test('静音不启动音频，开启后连点只响一次，空闲与后台都会暂停',async()=>{
  let ctx,sounds=0,time=1000;
  class AudioContext{
    constructor(){ctx=this;this.state='running'}
    decodeAudioData(_,ok){ok({})}
    createGain(){return {gain:{},connect(){}}}
    createBufferSource(){return {connect(){},start(){sounds++}}}
    async suspend(){this.state='suspended'}
    async resume(){this.state='running'}
  }
  const {load,run,hide,timeouts}=runtime({window:{AudioContext},Date:{now:()=>time},
    loadSettings:()=>({sfx:false}),fetch:async()=>new Response('音效')});
  load('sfx');run('Sfx.play()');
  assert.equal(ctx,undefined);
  run('Sfx.setEnabled(true)');await new Promise(r=>setImmediate(r));
  run('Sfx.play();Sfx.play()');
  assert.equal(sounds,1);
  assert.equal(timeouts.size,1);
  for(const stop of timeouts)stop();
  assert.equal(ctx.state,'suspended');
  time+=2000;run('Sfx.play()');await new Promise(r=>setImmediate(r));
  assert.equal(sounds,2);
  hide(true);assert.equal(ctx.state,'suspended');
  hide(false);assert.equal(ctx.state,'suspended');
});

test('住处和隐藏等待提示不再循环闪动，光圈和红点仍有样式',()=>{
  const css=readFileSync('css/game.css','utf8');
  assert.doesNotMatch(css,/hsBreathe|hsDotPulse/);
  assert.match(css,/\.hs-dot\{[^}]*background:/);
  assert.match(css,/:where\(#busyModal\.on,#chatview\.on\) \.busy-dots i\{animation:bdot/);
});

test('住处刷新复用在途全景，失败可以再载入，切换房间后旧回调不抢画面',()=>{
  const loaded=[];
  const {run,load,document}=runtime({
    DECOR_ROOMS:[{id:'suju'},{id:'bisha'}],
    Image:class {constructor(){loaded.push(this);this.naturalWidth=3000;this.naturalHeight=2000}}
  });
  const viewport={addEventListener(){},toggleAttribute(k,on){this.ready=on}};
  const nodes={homePan:viewport,homeRoomCanvas:{style:{setProperty(){}},querySelector(){}},homeRoomPanorama:{style:{}}};
  document.getElementById=id=>nodes[id];
  load('room-pan');
  run("RoomPan.sync('suju');RoomPan.sync('suju')");
  assert.equal(loaded.length,1);
  loaded[0].onerror();
  run("RoomPan.sync('suju');RoomPan.sync('bisha')");
  assert.equal(loaded.length,3);
  loaded[2].onload();loaded[1].onload();
  assert.equal(viewport.ready,true);
  assert.match(nodes.homeRoomPanorama.style.backgroundImage,/bisha/);
  run("RoomPan.main();RoomPan.sync('bisha')");
  assert.equal(viewport.ready,true);
  assert.equal(loaded.length,3);
});

test('离线预存合并并行通知，至多四个下载；失败的单件下次可补',async()=>{
  const events={},stored=new Set(),attempts=[],removed=[],lookups=[];
  let active=0,peak=0,failOnce=true;
  const base='https://invalid.example/game/';
  const cache={
    async match(path){return stored.has(new URL(path,base).href)},
    async add(request){
      active++;peak=Math.max(peak,active);
      attempts.push(request.url);
      await new Promise(r=>setImmediate(r));
      active--;
      if(failOnce){failOnce=false;throw Error('单件失败')}
      stored.add(request.url);
    }
  };
  const ctx=vm.createContext({Request,Response,URL,self:{location:{href:base},addEventListener:(key,fn)=>events[key]=fn},
    caches:{
      open:async()=>cache,
      keys:async()=>['hqy-212·shell','hqy-214·assets','hqy-999·assets','other'],
      delete:async key=>removed.push(key),
      match:async(path,{cacheName})=>{
        lookups.push(cacheName);
        if(path==='./index.html'&&cacheName==='hqy-214·assets')return new Response('旧版入口');
      }
    },
    fetch(){throw Error('离线')}
  });
  const assets=vm.runInContext(readFileSync('sw.js','utf8')+'\nASSETS',ctx);
  const warm=()=>{
    let result;
    events.message({data:{type:'precache'},waitUntil:p=>{result=p}});
    return result;
  };
  const first=warm();
  assert.equal(first,warm());await first;
  assert.ok(peak>0&&peak<=4);
  assert.equal(attempts.length,assets.length);
  assert.equal(stored.size,assets.length-1);
  assert.deepEqual(removed,[]);
  const offline=await vm.runInContext("navigate({mode:'navigate'})",ctx);
  assert.equal(await offline.text(),'旧版入口');
  assert.deepEqual(lookups,['hqy-214·assets']);
  const missing=await vm.runInContext("networkFirst({},'./js/game.js?v=999')",ctx);
  assert.equal(missing.status,504);
  await warm();
  assert.equal(stored.size,assets.length);
  assert.equal(attempts.length,assets.length+1);
  assert.deepEqual(removed,['hqy-214·assets','hqy-212·shell']);
  const html=readFileSync('index.html','utf8');
  for(const [,path] of html.matchAll(/(?:src|href)="((?:css|js)\/[^"]+)"/g)){
    assert.ok(assets.includes('./'+path),path);
  }
});

test('行囊和赠礼的长列表保留物品顺序与原索引，末组不足一屏也能选中',()=>{
  const {run,load}=runtime();
  load('content','rules','storage','ui','game');
  run(`state={turn:4,protagonist:{name:'素心'},inventory:[
    {name:'茶点',count:1,kind:'食物'},
    ...Array.from({length:161},(_,i)=>({name:'绣帕'+i,count:1,crafted:true}))
  ]};bagPane='work';`);
  for(const name of ['sheetItems','sheetGift']){
    const html=run('UI.'+name+'()');
    assert.equal((html.match(/class="bag-group"/g)||[]).length,17);
    assert.equal((html.match(/class="npcrow(?: bag-item)?"/g)||[]).length,161);
    if(name==='sheetItems')assert.doesNotMatch(html,/item-stamp|nr-role/);
    assert.match(html,/--rows:1"[^]*绣帕160/);
    assert.ok(html.indexOf('绣帕0')<html.indexOf('绣帕160'));
    assert.ok(html.includes(name==='sheetGift'?'Game.giftItem(161)':"UI.goSheet('物品详情',161)"));
  }
  assert.equal(run('state.inventory.at(-1).count'),1);
  assert.equal(run("UI.itemRows(['一','二'])"),'一二');
});

test('新版正在安装或等待接管时不再唤醒旧版，接管后仅通知一次',async()=>{
  for(const stage of ['installing','waiting','active']){
    const sent=[],events={};
    const worker=version=>({postMessage:msg=>sent.push([version,msg.type])});
    const prev=worker('旧'),current=worker('新');
    const reg={active:stage==='active'?current:prev,[stage]:current};
    const serviceWorker={
      controller:reg.active,
      register:async()=>reg,
      addEventListener:(k,fn)=>{events[k]=fn}
    };
    const {load}=runtime({
      location:{search:'',protocol:'https:'},navigator:{serviceWorker},
      window:{addEventListener:(k,fn)=>{events[k]=fn}}
    });
    load('content','rules','storage','game');
    events.load();
    await new Promise(r=>setImmediate(r));
    assert.deepEqual(sent,stage==='active'?[['新','precache']]:[]);
    serviceWorker.controller=current;
    events.controllerchange();events.controllerchange();
    assert.deepEqual(sent,[['新','precache']]);
  }
});
