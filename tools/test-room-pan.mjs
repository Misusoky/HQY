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
    if(room==='xuanlu')assert.match(source("sw.js").toString(),/-meal-table\.webp\?v=141/);
  }
  const html=source('index.html').toString();
  assert.ok(!/homePan(Prev|Next)/.test(html));
});

test('紫绡布局签往左桌靠，但窄屏仍保留签条边距',()=>{
  const project=run('RoomPan.projectProp');
  for(const [canvas,w,h] of [[940,390,844],[630,320,568]]){
    const spot=project('zixiao','hsIntrigue',canvas,w,h,1.11);
    assert.ok(spot.x>=34&&spot.x<canvas*.073);
    assert.ok(spot.y<project('zixiao','hsCraft',canvas,w,h,1.11).y);
  }
});


test('六幅长景的盆花均贴地，正式版蝶笺独立于绘卷',()=>{
  const plant=run('RoomPan.projectPlant'), project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    for(const [w,h] of [[900,844],[639,568],[1200,800]]){
      const p=plant(room,w,h,1.11);
      assert.ok(p.width>0 && p.x>0 && p.x+p.width<w);
      assert.ok(Math.abs(p.y+p.width*2*.975-p.floor)<1e-6);
    }
    assert.equal(project(room,'hsButterfly',900,390,844,1.11),null);
    assert.equal(project(room,'hsScroll',900,390,844,1.11),null);
  }
  assert.equal(plant('未知',700,780,1.11),null);
  const html=source('index.html').toString();
  assert.match(html,/id="homeRoomPlant"[^>]*begonia-perch\.webp\?v=141/);
  assert.match(html,/id="hsButterfly"[^>]*onclick="ButterflyGuide.open\(\)"/);
  assert.doesNotMatch(html,/id="hsScroll"/);
  assert.match(source('sw.js').toString(),/begonia-perch\.webp\?v=141/);
  assert.equal(source('assets/rooms/panorama/begonia-perch.webp').subarray(8,12).toString(),'WEBP');
});
