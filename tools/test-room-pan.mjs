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
    assert.ok(spots[2].x>=900*.38&&spots[2].x<=900*.47);
    assert.ok(spots[2].x>spots[0].x&&spots[2].x<spots[1].x&&spots[3].x>spots[1].x);
    if(room==='xuanlu'){
      assert.ok(spots[1].x>900*.75&&spots[1].y>spots[3].y+75);
      assert.ok(source("sw.js").toString().includes(run("RoomPan.imageFor('xuanlu')")));
    }else assert.ok(spots[2].y>spots[1].y);
  }
  const html=source('index.html').toString();
  assert.ok(!/homePan(Prev|Next)/.test(html));
});

test('蝶影停在各长景的花枝旁，碧纱的落点与草图接近，按钮没有字牌',()=>{
  const project=run('RoomPan.projectProp');
  const {x,y}=project('bisha','hsButterfly',900,390,844,900/844);
  assert.ok(x>=900*.60&&x<=900*.65);
  assert.ok(y>=844*.35&&y<=844*.39);
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    const p=project(room,'hsButterfly',900,390,844,1.11);
    assert.ok(p.x>450&&p.x<700&&p.y>180&&p.y<400);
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
