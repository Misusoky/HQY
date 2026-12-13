import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const source=path=>readFileSync(new URL('../'+path,import.meta.url));
const ctx=vm.createContext({document:{getElementById:()=>null}});
vm.runInContext(source('js/rules.js').toString(),ctx);
vm.runInContext(source('js/room-pan.js').toString(),ctx);
const run=expression=>vm.runInContext(expression,ctx);
test('每款可选住处都使用自己的单幅长景，未定义项不构造地址',()=>{
  const rooms=run('DECOR_ROOMS.map(r=>[r.file,RoomPan.imageFor(r.id)])');
  assert.equal(rooms.length,6);
  assert.equal(new Set(rooms.map(r=>r[1])).size,6);
  for(const [photo,annex] of rooms){
    assert.ok(source(photo).length>0);
    assert.match(annex,/-meal-table\.webp/);
    assert.equal(source(annex.split('?')[0]).subarray(8,12).toString(),'WEBP');
  }
  assert.equal(run("RoomPan.imageFor('../x')"),null);
});
test('移动保留中间停留位置，键盘平移只在边界截断',()=>{
  const offset=run('RoomPan.panOffset');
  assert.equal(offset(0,160,410),160);
  assert.equal(offset(110,90,410),200);
  assert.equal(offset(100,-150,410),0);
  assert.equal(offset(395,180,410),410);
  assert.equal(offset(0,180,0),0);
});

test('歇下一旬锚到长景右半，滑到尽头仍可点床榻',()=>{
  const project=run('RoomPan.projectBed');
  for(const k of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    for(const [canvas,w,h] of [[844,390,844],[576,320,568],[1000,320,1000]]){
      const {x,y}=project(k,canvas,w,h);
      assert.ok(x>w&&x-(canvas-w)>=56&&x<canvas-55);
      assert.ok(y>h*.55&&y<h*.76);
    }
  }
});

test('布局、琴案、食盒和床榻各有长景内的位置，右侧无箭头按钮',()=>{
  const project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    const spots=['hsIntrigue','hsSkills','hsMeal','hsRest'].map(id=>project(room,id,900,390,844,1.11));
    assert.ok(spots[0].x<390);
    assert.ok(spots[1].x>spots[0].x&&spots[3].x>spots[1].x);
    // 新长景的琴案和食盒同处右手边，食盒在琴案前方，床榻在更右侧。
    assert.ok(spots[2].x>=900*.47&&spots[2].x<=900*.57);
    assert.ok(spots[2].x>spots[0].x&&spots[2].x<spots[3].x);
    assert.ok(spots[2].y>spots[1].y+100);
    if(room==='xuanlu')assert.ok(source("sw.js").toString().includes(run("RoomPan.imageFor('xuanlu')")));
  }
  const html=source('index.html').toString();
  assert.ok(!/homePan(Prev|Next)/.test(html));
});

test('蝶影停在各长景的花枝旁，碧纱的落点在琴案右侧，按钮没有字牌',()=>{
  const project=run('RoomPan.projectProp');
  const {x,y}=project('bisha','hsButterfly',900,390,844,900/844);
  assert.ok(x>=900*.77&&x<=900*.80);
  assert.ok(y>=844*.53&&y<=844*.60);
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    const p=project(room,'hsButterfly',900,390,844,1.11);
    assert.ok(p.x>600&&p.x<750&&p.y>400&&p.y<540);
  }
  const html=source('index.html').toString().match(/<button[^>]*id="hsButterfly"[^>]*>[\s\S]*?<\/button>/)?.[0]||'';
  assert.match(html,/aria-label="迷糊蝶"/);
  assert.match(html,/onclick="ButterflyGuide.open\(\)"/);
  assert.match(html,/<svg/);
  assert.doesNotMatch(html,/<span/);
});

test('旧档未解锁时只绕飞一次：储存回执，换档独立，新档与已解锁不再迎接',()=>{
  const contents=source('js/storage.js').toString();
  const data=new Map();
  const storageCtx=vm.createContext({localStorage:{
    getItem:key=>data.get(key)||null,
    setItem:(key,value)=>data.set(key,value)
  }});
  vm.runInContext(contents.slice(contents.indexOf('function palaceNoticeStorageKey('),contents.indexOf('function palaceNoticeReceipts(')),storageCtx);
  const eligible=vm.runInContext('butterflyGreetingEligible',storageCtx);
  const remember=vm.runInContext('rememberButterflyGreeting',storageCtx);
  const old={protagonist:{name:'谢氏'},noticeRunId:'test-old'};
  const backup=structuredClone(old);
  assert.equal(eligible(old),true);
  assert.equal(eligible({...old,butterflyKnown:true}),false);
  assert.equal(eligible({...old,tutorialOpening:{phase:'story'}}),false);
  assert.equal(eligible({...old,noticeRunId:'test-new',butterflyGreetingHandled:true}),false);
  remember(old);
  assert.equal(old.butterflyGreetingHandled,true);
  assert.equal(eligible(backup),false);
  assert.equal(eligible({...backup,noticeRunId:'another-old'}),true);
});

test('紫绡的盆栽和蝶影共用叶尖坐标，多种屏幕尺寸下不漂移',()=>{
  const plant=run('RoomPan.projectPlant');
  const project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[844,390,844],[640,320,568],[1260,700,800]]){
    const p=plant('zixiao',canvas,h,1.11);
    const spot=project('zixiao','hsButterfly',canvas,w,h,1.11);
    assert.equal(spot.x,p.perchX);
    assert.equal(spot.y,p.perchY);
    assert.ok(p.y<spot.y&&p.x<spot.x&&spot.x<p.x+p.width);
  }
  assert.equal(plant('未知',700,780,1.11),null);
  assert.match(source('sw.js').toString(),/begonia-perch\.webp\?v=98/);
});

test('紫绡布局签往左桌靠，但窄屏仍保留签条边距',()=>{
  const project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[940,390,844],[630,320,568]]){
    const spot=project('zixiao','hsIntrigue',canvas,w,h,1.11);
    assert.ok(spot.x>=34&&spot.x<canvas*.073);
    assert.ok(spot.y<project('zixiao','hsCraft',canvas,w,h,1.11).y);
  }
});

test('青绫房补花，并把绘卷签放在蝶下、琴案右上方',()=>{
  const plant=run('RoomPan.projectPlant'),project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[900,390,844],[639,320,568],[1200,700,800]]){
    const p=plant('qingling',canvas,h,1.11);
    const butterfly=project('qingling','hsButterfly',canvas,w,h,1.11);
    const scroll=project('qingling','hsScroll',canvas,w,h,1.11);
    const skills=project('qingling','hsSkills',canvas,w,h,1.11);
    assert.deepEqual([butterfly.x,butterfly.y],[p.perchX,p.perchY]);
    assert.ok(Math.abs(scroll.y-butterfly.y)<100&&scroll.y<skills.y&&scroll.x>skills.x);
    assert.ok(Math.abs(scroll.x-butterfly.x)<canvas*.105);
  }
  assert.match(source('index.html').toString(),/id="hsScroll"[^>]*onclick="FanScrollUI.open\(\)"/);
});

test('六张房图都有花盆；每只蝴蝶都落在本房花枝上',()=>{
  const plant=run('RoomPan.projectPlant'),project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    for(const [w,v,h] of [[900,390,844],[639,320,568],[1200,700,800]]){
      const p=plant(room,w,h,1.11),b=project(room,'hsButterfly',w,v,h,1.11);
      assert.ok(p.width>0&&p.x>0&&p.x+p.width<w);
      assert.deepEqual([b.x,b.y],[p.perchX,p.perchY]);
    }
  }
});

test('紫绡花盆移出琴案，盆底贴地，绘卷与蝶影错开',()=>{
  const plant=run('RoomPan.projectPlant'),project=run('RoomPan.projectProp');
  const w=1322,h=1190,p=plant('zixiao',w,h,w/h);
  assert.ok(p.x+p.width*.44>w*.69);
  assert.ok(p.floor>h*.72&&p.floor<h*.74);
  assert.equal(p.y+p.width*2*.975,p.floor);
  const scroll=project('zixiao','hsScroll',w,390,h,w/h);
  assert.ok(p.perchX-scroll.x>45);
});
