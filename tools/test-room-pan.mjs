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

test('歇下一旬锚到长景右端的床榻，滑到尽头仍留有完整点击范围',()=>{
  const project=run('RoomPan.projectBed');
  const rooms=['suju','qingling','zixiao','xuanlu','zhuwei','bisha'];
  for(const room of rooms)for(const [view,h] of [[390,844],[320,568],[420,390],[500,960]]){
    const w=h*16/9,{x,y}=project(room,w,view,h);
    assert.ok(x>w-view+55&&x<=w-56);
    assert.ok(y>h*.60&&y<h*.68);
  }
});

test('六款共用真实画面坐标，左书桌与梳妆，中央出门与食盒，右琴案花枝与床榻',()=>{
  const project=run('RoomPan.projectProp');
  const w=1504,h=846,view=390;
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    const p=id=>project(room,id,w,view,h);
    const rect=(id,x0,y0,x1,y1)=>{
      const q=p(id);assert.ok(q.x/w>=x0&&q.x/w<=x1&&q.y/h>=y0&&q.y/h<=y1,room+' '+id);
    };
    rect('hsDressing',.06,.40,.22,.63);
    rect('hsIntrigue',.05,.73,.36,.91);
    rect('hsCraft',.05,.73,.36,.91);
    rect('hsAllowance',.03,.57,.22,.75);
    rect('hsOut',.37,.26,.47,.59);
    rect('hsCourtyard',.37,.56,.47,.68);
    rect('hsMeal',.46,.68,.55,.96);
    rect('hsSkills',.53,.61,.73,.76);
    rect('hsScroll',.74,.64,.83,.75);
    rect('hsRest',.84,.45,.98,.83);
    assert.ok(p('hsCraft').x>p('hsIntrigue').x);
    assert.ok(p('hsMeal').y>p('hsSkills').y+75);
    if(room==='xuanlu')assert.ok(!source("sw.js").toString().includes(run("RoomPan.imageFor('xuanlu')")));
  }
  const html=source('index.html').toString();
  assert.ok(!/homePan(Prev|Next)/.test(html));
});

test('朱蝶停在新图花枝，按钮无字牌且不再叠放盆栽',()=>{
  const project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    for(const h of [568,844,960]){
      const w=h*16/9,p=project(room,'hsButterfly',w,390,h);
      assert.ok(p.x/w>.80&&p.x/w<.83&&p.y/h>.53&&p.y/h<.57);
      assert.ok(p.y<project(room,'hsScroll',w,390,h).y);
    }
  }
  const html=source('index.html').toString();
  const spot=html.match(/<button[^>]*id="hsButterfly"[^>]*>[\s\S]*?<\/button>/)?.[0]||'';
  assert.match(spot,/aria-label="迷糊蝶"/);
  assert.match(spot,/onclick="ButterflyGuide.open\(\)"/);
  assert.match(spot,/<svg/);
  assert.doesNotMatch(spot,/<span/);
  assert.doesNotMatch(html,/homeRoomPlant/);
  assert.doesNotMatch(source('css/game.css').toString(),/home-room-plant|data-plant-ground-shadow/);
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

test('六幅画保持16:9，纵横屏按高度等比展开，装潢缩略图显示完整画面',()=>{
  const css=source('css/game.css').toString(),sw=source('sw.js').toString();
  assert.match(css,/flex-basis:max\(100%,calc\(var\(--home-picture-ratio,1\.777778\) \* 100dvh\)\)/);
  assert.match(css,/background:transparent left bottom\/auto 100% no-repeat/);
  assert.match(css,/\.dc-thumb\{[^}]*aspect-ratio:16\/9[^}]*\/contain/);
  assert.match(sw,/meal-table\.webp\?v=517/);
  const project=run('RoomPan.projectProp');
  for(const room of ['suju','qingling','zixiao','xuanlu','zhuwei','bisha']){
    for(const [view,h] of [[320,568],[390,844],[500,960],[420,390]]){
      const w=h*16/9;
      const s=project(room,'hsScroll',w,view,h),d=project(room,'hsDressing',w,view,h);
      assert.ok(s.x/w>.75&&s.x/w<.82&&d.x/w>.11&&d.x/w<.16);
      assert.ok(s.y/h>.68&&s.y/h<.73&&d.y/h>.48&&d.y/h<.52);
      assert.equal(project(room,'unknown',w,view,h),null);
    }
  }
  const html=source('index.html').toString();
  assert.match(html,/id="hsScroll"[^>]*onclick="LifeEndingUI.open\(\)"/);
  assert.match(html,/id="hsDressing"[^>]*onclick="Fitting.open\(\)"[^>]*><i><\/i><span>梳妆/);
});
test('只有内测所有房间都可免费试用，不改已购清单',()=>{
  for(const hostname of ['dev.hongqiangyin-preview.pages.dev','hongqiangyin-preview.pages.dev','misusoky.github.io']){
    ctx.location={hostname};
    const count=run("(()=>{const d=ensureDecor({});return [DECOR_ROOMS.filter(r=>decorAvailable(d,r.id)).length,d.unlocked.length]})()");
    assert.deepEqual(Array.from(count),[hostname.startsWith('dev.')?6:2,2]);
  }
  delete ctx.location;
});
