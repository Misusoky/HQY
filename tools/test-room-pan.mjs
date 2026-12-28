import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
const source=path=>readFileSync(new URL('../'+path,import.meta.url));
const ctx=vm.createContext({document:{getElementById:()=>null}});
vm.runInContext(source('js/content.js').toString(),ctx);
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
    if(room==='xuanlu')assert.ok(!source("sw.js").toString().includes(run("RoomPan.imageFor('xuanlu')"))); // 换房时按需下载
  }
  const html=source('index.html').toString();
  assert.ok(!/homePan(Prev|Next)/.test(html));
});

test('蝶影在屏风上方，按钮没有字牌',()=>{
  const project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    const p=project(room,'hsButterfly',900,390,844,1.11);
    assert.ok(p.x>580&&p.x<750&&p.y>120&&p.y<230);
    assert.ok(p.y+75<project(room,'hsDressing',900,390,844,1.11).y);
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

test('紫绡的盆栽和绘卷贴合，多种屏幕尺寸下不漂移',()=>{
  const plant=run('RoomPan.projectPlant');
  const project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[844,390,844],[640,320,568],[1260,700,800]]){
    const p=plant('zixiao',canvas,h,1.11);
    const spot=project('zixiao','hsScroll',canvas,w,h,1.11);
    assert.equal(spot.x,p.x+p.width*.44);
    assert.ok(p.y<spot.y&&spot.y<p.floor&&p.x<spot.x&&spot.x<p.x+p.width);
  }
  assert.equal(plant('未知',700,780,1.11),null);
  assert.match(source('sw.js').toString(),/-perch\.webp\?v=162/);
});
test('紫绡布局签往左桌靠，但窄屏仍保留签条边距',()=>{
  const project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[940,390,844],[630,320,568]]){
    const spot=project('zixiao','hsIntrigue',canvas,w,h,1.11);
    assert.ok(spot.x>=34&&spot.x<canvas*.073);
    assert.ok(spot.y<project('zixiao','hsCraft',canvas,w,h,1.11).y);
  }
});

test('六间房盆栽配色文件各异，绘卷落盆栽，梳妆仍在屏风',()=>{
  const plant=run('RoomPan.projectPlant'),project=run('RoomPan.projectProp');
  const art=run('RoomPan.plantArtFor');
  const rooms=['suju','qingling','zixiao','xuanlu','zhuwei','bisha'];
  assert.equal(new Set(rooms.map(art)).size,6);
  for(const room of rooms){
    const path=art(room).split('?')[0]; assert.ok(source(path).length>1000,room);
    for(const [w,v,h] of [[900,390,844],[639,320,568],[1200,700,800]]){
      const p=plant(room,w,h,1.11),s=project(room,'hsScroll',w,v,h,1.11),d=project(room,'hsDressing',w,v,h,1.11);
      assert.ok(p.width>0&&p.x>0&&p.x+p.width<w);
      assert.equal(s.x,p.x+p.width*.44);
      assert.ok(p.y<s.y&&s.y<p.floor);
      assert.ok(d.y<s.y-55&&d.x<s.x);
      assert.ok((d.y-h)/(w/1.11)+1>.43&&(d.y-h)/(w/1.11)+1<.46);
    }
  }
  const html=source('index.html').toString();
  assert.match(html,/id="hsScroll"[^>]*onclick="LifeEndingUI.open\(\)"/);
  assert.match(html,/id="hsDressing"[^>]*onclick="Fitting.open\(\)"[^>]*><i><\/i><span>梳妆/);
});
test('紫绡花盆退到墙角，不压琴案，绘卷同盆栽锚定',()=>{
  const plant=run('RoomPan.projectPlant'),project=run('RoomPan.projectProp');
  const w=1322,h=1190,p=plant('zixiao',w,h,w/h);
  assert.ok(p.x+p.width*.44>w*.67);
  assert.ok(p.floor>h*.71&&p.floor<h*.74);
  assert.ok(Math.abs(p.y+p.width*2*.975-p.floor)<1e-6);
  const scroll=project('zixiao','hsScroll',w,390,h,w/h);
  assert.equal(scroll.x,p.x+p.width*.44);
});

test('只有内测所有房间都可免费试用，不改已购清单',()=>{
  for(const hostname of ['dev.hongqiangyin-preview.pages.dev','hongqiangyin-preview.pages.dev','misusoky.github.io']){
    ctx.location={hostname};
    const count=run("(()=>{const d=ensureDecor({});return [DECOR_ROOMS.filter(r=>decorAvailable(d,r.id)).length,d.unlocked.length]})()");
    assert.deepEqual(Array.from(count),[hostname.startsWith('dev.')?6:2,2]);
  }
  delete ctx.location;
});
