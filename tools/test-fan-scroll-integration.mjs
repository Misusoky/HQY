import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {fixture} from './life-scroll-fixture.mjs';

test('旧第四章暂扣的核查权能重新议定，档内积分、功绩、原案与赏赐不再发放',()=>{
  const {s,D,env,offer,perform}=fixture();
  const ml=s.mainLine={id:'fan',stage:4,switched:true,openingBuff:'已领',beats:{first:1},rewarded:true,
    destinyBook:{chapters:{1:{lines:[{who:'me',text:'旧事'}],done:true},4:{officeHeard:true,caseId:'案1'}}}};
  s.palaceOffice={name:'份例核查',suspended:true};
  s.plots.push({id:'案1',paid:true,stage:'已兑现'});
  const original=JSON.stringify([s.rankProg,s.plots,ml]);
  const r=offer('office');
  assert.equal(D.skip(s,r),false);
  perform(r);perform(r,1);
  assert.equal(env.officeUnderReview(s),false);
  assert.equal(env.auditAuthority(s),'御前裁定');
  assert.equal(JSON.stringify([s.rankProg,s.plots,ml]),original);
  assert.equal(env.applyOpeningBuff('fan'),'');
  assert.equal(s.protagonist.points,47);
});

test('连续迁移整份旧档不回收已得奖励、不重立原案、不改写两代章节的对白',()=>{
  const {s,env,D,advance,peer}=fixture();const n=peer(5);delete n.residence;
  s.energy=80;
  s.mainLine={id:'fan',stage:5,beats:{open:3},switched:true,finished:false,
    fanScroll:{chapters:{1:{done:true,opening:'旧开场',dialogue:[{player:'何人',speaker:'赵妃',reply:'是我'}]}}},
    destinyBook:{chapters:{4:{done:true,lines:[{who:'me',text:'呈案'}],ending:'收卷',facts:{caseId:'old-case'}}}}};
  s.plots=[{id:'p-destiny',title:'命途 · 翻手为云',stage:'进行中',paid:true,paidXun:3}];
  s.schemes=[{id:'old-case',done:true,who:'赵妃',response:{kind:'duty',identified:true},receipt:{id:'old-case',title:'反制成功',status:'success'}}];
  const orig=JSON.stringify([s.mainLine.fanScroll,s.mainLine.destinyBook,s.mainLine.beats]);
  advance(9);
  env.normalizeState(s);env.normalizeState(s);
  assert.equal(JSON.stringify([s.mainLine.fanScroll,s.mainLine.destinyBook,s.mainLine.beats]),orig);
  assert.equal(s.protagonist.points,47);assert.equal(s.rankProg.merit,2);
  assert.ok(s.plots.find(p=>p.id==='p-destiny').paid);
  assert.equal(env.applyOpeningBuff('fan'),'');
  assert.equal(s.schemes[0].receipt.id,'old-case');
  assert.ok(s.lifeScroll.used.includes(JSON.stringify(['case','old-case'])));
  assert.equal(D.stories(s).some(r=>r.kind==='aftermath'),false);
});

test('仓库 v381 的四份旧章样档可重复迁移，保留章节、待应对、已裁决与缺卷状态',()=>{
  const {env,D}=fixture();
  const zip=fileURLToPath(new URL('./HQY-v381-ch04.zip',import.meta.url));
  for(const status of ['已裁决','待应对','无案','缺卷']){
    const contents=execFileSync('unzip',['-p',zip,'*'+status+'.json'],{encoding:'utf8'});
    const save=env.readSave(JSON.parse(contents));
    const known=s=>JSON.stringify([s.mainLine.destinyBook,s.mainLine.beats,s.protagonist.points,s.rankProg.merit,
      s.schemes.map(x=>[x.id,x.done,x.receipt?.id,x.result])]);
    const before=known(save.state);
    let s=env.state=save.state;
    for(let n=0;n<2;n++){
      s=env.state=env.normalizeState(JSON.parse(JSON.stringify(s)));
      assert.equal(known(s),before,status);
      assert.equal(env.applyOpeningBuff('fan'),'');
      assert.equal(D.stories(s).length,1);
      assert.equal(D.stories(s).some(r=>r.kind==='aftermath'),false);
    }
  }
});

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('同一目录展示宫务新邀、不同志向的落幕选项、已完成和旧章，阅读不改实录与奖励',()=>{
  const {s,env,D,E,peer,offer,advance,perform}=fixture();
  peer();advance(70);env.startMainLine('fan');
  s.mainLine.destinyBook={chapters:{2:{lines:[{who:'me',text:'<旧档原话>'}],done:true}}};
  const r=offer('gate');
  const elements={};
  env.document={getElementById:id=>elements[id]??={classList:{toggle(){},contains(){return false}},focus(){}}};
  env.phase='FOCUS_SELECT';env.Game={};env.saveActionProgress=()=>true;
  const ui=vm.runInContext(read('js/fan-scroll-ui.js')+
    '\nObject.assign(UI,{openNativePopup:d=>d.open=true,syncFestivalBadge(){},markHtml:t=>t,heqinDestinyHtml:()=>""});FanScrollUI',env);
  assert.match(ui.palace(s),/新剧情 · 一门两盏灯/);
  assert.match(ui.palace(s),/此生可落幕 · 深宫自守/);
  ui.open();assert.equal(D.unread(s),false);assert.equal(E.unread(s),false);
  const directory=elements.fanScrollBody.innerHTML;
  for(const title of ['入宫志向 · 翻手为云','眼前故事','人生结局','继续游玩','就此落幕','旧章留存'])assert.ok(directory.includes(title),title);
  perform(r);perform(r);
  const before=JSON.stringify(s);
  ui.back();assert.match(elements.fanScrollBody.innerHTML,/已完成的故事 · 1/);
  ui.replay(0);
  for(const c of r.scenes)assert.ok(elements.fanScrollBody.innerHTML.includes(c.result));
  ui.back();ui.legacy(0);
  assert.match(elements.fanScrollBody.innerHTML,/&lt;旧档原话&gt;/);
  assert.equal(JSON.stringify(s),before);
});

test('首页和离线缓存的绘卷脚本、样式与手册版本一致，无旧章节入口',()=>{
  const html=read('index.html'),sw=read('sw.js');
  const files=[...html.matchAll(/(?:src|href)="((?:js|css)\/[^?"]+)\?v=(\d+)"/g)];
  const names=files.map(x=>x[1]);
  let index=-1;
  for(const key of ['scroll-stories','destiny-scenes','life-endings','life-card','butterfly-chronicle','fan-scroll-ui','game']){
    const path='js/'+key+'.js';
    assert.ok(names.indexOf(path)>index,path);index=names.indexOf(path);
    assert.equal(names.lastIndexOf(path),index,path);
    assert.ok(sw.includes(path+'?v='+files[index][2]),path);
  }
  const css=files.find(x=>x[1]==='css/game.css');
  assert.ok(sw.includes(css[1]+'?v='+css[2]));
  const manual=read('js/butterfly.js').match(/docs\/butterfly-manual\.md\?v=\d+/)[0];
  assert.ok(sw.includes(manual));
  assert.doesNotMatch(html+sw,/fan-story\.js|fan-chapter-data\.js|fanScrollLocked/);
  assert.match(html,/id="hsScroll"[^>]*onclick="FanScrollUI.open\(\)"/);
  for(const id of ['fanScrollDialog','fanScrollBack','lifeCardImage','lifeCardText','lifeShare','lifeSave'])
    assert.equal(html.split('id="'+id+'"').length,2,id);
});
