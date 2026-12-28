import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './rules-audit-fixture.mjs';

function study(){
  const f=fixture();
  f.run([
    "cleanStart();state.energy=90;state.protagonist.silver=80;state.protagonist.skills={书法:25};",
    "state.library={present:['q1','s1','q5'],revealed:['q1','s1'],owned:[],classicsRevealed:['lunyu']};",
    "const L=()=>libState(state),show=()=>UI.sheetLibrary(),say=[],notes=[];",
    "toast=t=>notes.push(t);syncActionState=flushAcquired=()=>{};UI.updateStatusbar=UI.renderSheet=()=>{};",
    "UI.actResult=(...args)=>say.push(args);Math.random=()=>0;",
    "const balance=()=>[state.energy,state.protagonist.silver,state.inventory.filter(i=>i.src==='墨妙斋').length,studioState().made],",
    "draw=paper=>{Game.studioPaper(paper);Game.studioSubmit()},again=paper=>{Game.studioAgain();draw(paper)};",
    "const save=()=>JSON.parse(JSON.stringify({state,history}));"
  ].join('\n'));
  return f;
}
test('书目与行囊都承接家里寄来的自藏谱册。旧档的自藏、借阅和经史分别去重，未见书目不泄露',()=>{
  const {run,json}=study();
  run("deliverFamilyAid({book:'s3'},{});deliverFamilyAid({book:'s3'},{});");
  assert.deepEqual(json('L().owned'),['s3']);
  assert.equal(run("L().present.includes('s3')"),false);
  assert.equal(run("show().includes(libBook('s3').name)"),true);
  assert.match(run('show()'),/已入藏书/);
  assert.equal(run("show().includes(libBook('q5').name)"),false);
  assert.equal(run("libHeldBook(state,'书').id"),'s3');
  run("state.library={present:['q1','q1','s1'],owned:['s3','s3'],borrowed:'q1',classicsRead:['lunyu','lunyu']};restoreSave(save())");
  assert.deepEqual(json('[L().owned,L().borrowed,L().classicsRevealed]'),[['s3'],'q1',['lunyu']]);
  assert.deepEqual(json('L().revealed.sort()'),['q1','s3']);
  assert.equal(run("libUnseenBooks(L()).some(b=>b.id==='q1')"),false);
});

test('翻见孤本前不得直接研读。借抄限制、每旬研读和快进实际收益与面板一致',()=>{
  const {run,json}=study();
  run("Game.libRead('q5');Game.libCopy('q5');Game.libBorrow('q5')");
  assert.deepEqual(json('balance()'),[90,80,0,0]);
  run("state.time.fastMonth=true;Game.libSearch();Game.libSearch()");
  assert.deepEqual(json("balance()"),[85,80,0,0]);
  assert.doesNotMatch(run('say[0].slice(1).join()'),/可借阅/);
  assert.match(run("show()"),/入门 10—16/);
  run("Game.libRead('q5');Game.libReadClassic('lunyu');Game.libRead('q5')");
  assert.deepEqual(json("[state.energy,state.protagonist.skills.琴艺,L().classicsRead]"),[75,10,[]]);
  run("state.turn++;Game.libRead('q5')");
  assert.equal(run("state.energy"),75);
  run("state.protagonist.skills.琴艺=100");
  assert.match(run("show()"),/过百 \+2/);
  run("Game.libRead('q5');restoreSave(save());Game.libRead('q5')");
  assert.deepEqual(json("[state.energy,state.protagonist.skills.琴艺,L().borrowed]"),[65,102,null]);
});

test('抄本按实价一次入藏，借书改选、旧归还按钮、对话中与无精力都不误动',()=>{
  const {run,json}=study();
  run("phase='EVENT_CHOICE';Game.libBorrow('s1');Game.libCopy('s1');Game.libRead('s1')");
  assert.equal(run('L().borrowed'),null);
  run("phase='FOCUS_SELECT';Game.libBorrow('s1');Game.libBorrow('q1');Game.libReturn('q1')");
  assert.equal(run('L().borrowed'),'s1');
  run("phase='EVENT_CHOICE';Game.libReturn('s1');phase='FOCUS_SELECT';state.energy=9;Game.libCopy('s1')");
  assert.equal(run('L().borrowed'),'s1');
  assert.match(run('show()'),/disabled onclick="Game.libCopy\('s1'\)">抄录 6 两 · 精力 −10/);
  assert.deepEqual(json("balance()"),[9,80,0,0]);
  run("state.energy=10;Game.libCopy('s1');Game.libCopy('s1');Game.libReturn('s1');restoreSave(save())");
  assert.deepEqual(json("[L().owned,L().borrowed,state.energy,state.protagonist.silver]"),[['s1'],null,0,74]);
  assert.equal(run("libHeldBook(state,'书').id"),'s1');
});

test('落笔成功只入一幅。自备纸与份例分开，旧档当旬已记用量保留，换旬恢复两幅',()=>{
  const {run,json}=study();
  run("draw('jia');Game.studioSubmit()");
  assert.deepEqual(json("balance()"),[70,72,1,0]);
  assert.equal(run('state.inventory.includes(studioResult.item)'),true);
  run("again('li');again('li');again('li')");
  assert.deepEqual(json('balance()'),[30,72,3,2]);
  assert.equal(run('studioResult'),null);
  run("state.studio.made='2';restoreSave(save());Game.studioSubmit()");
  assert.deepEqual(json('balance()'),[30,72,3,2]);
  run("state.turn++;draw('li')");
  assert.deepEqual(json('balance()'),[10,72,4,1]);
});

test('落笔资格、选纸、题款、入库和异常精力以实际条件为准，换档清除旧成品及草稿',()=>{
  const {run,json}=study();
  for(const invalid of ["paper:'未知'","form:'未知'","type:'未知'","energy:11","energy:-5","energy:NaN"]){
    run('studioSel={...studioSelection(),'+invalid+'};Game.studioSubmit()');
    assert.deepEqual(json('balance()'),[90,80,0,0]);
  }
  run("studioSel=studioSelection();const put=addToInventory;addToInventory=()=>{};Game.studioSubmit();addToInventory=put");
  assert.deepEqual(json('balance()'),[90,80,0,0]);
  run("const previous=save();Game.studioTitle('上档题款');draw('chengxin');craftResult=cookResult=studioResult.item;kitSel.inspiration=craftSel.inspiration='上档创意';restoreSave(previous)");
  assert.deepEqual(json("[balance(),studioSel.title,craftSel.inspiration,kitSel.inspiration,studioResult,craftResult,cookResult]"),[[90,80,0,0],'','','',null,null,null]);
  assert.doesNotMatch(run("UI.sheetStudio()"),/上档题款/);
});
