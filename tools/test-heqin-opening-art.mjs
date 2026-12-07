import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

test('和亲首幕和回看结果显示初见插画，切入命途或普通开局时撤掉',()=>{
  const nodes=new Map();
  const querySelector=id=>{
    if(!nodes.has(id)){
      const classes=new Set();
      nodes.set(id,{classList:{
        add:(...names)=>names.forEach(n=>classes.add(n)),
        remove:(...names)=>names.forEach(n=>classes.delete(n)),
        contains:n=>classes.has(n)
      },style:{},scrollTop:42});
    }
    return nodes.get(id);
  };
  const ctx=vm.createContext({document:{querySelector,addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    location:{search:''},localStorage:{getItem(){return null}},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx);
  const run=src=>vm.runInContext(src,ctx);
  const modal=querySelector('#dreamModal'),art=()=>modal.classList.contains('heqin-illustrated');
  run('UI.syncGlobalBar=()=>{}; persistCurrent=()=>{}; state=buildHeqinOpening(); Game._heqinRender()');
  assert.ok(art());
  assert.equal(querySelector('#dreamBody').scrollTop,0);
  assert.equal((querySelector('#dreamOps').innerHTML.match(/_pickHeqin/g)||[]).length,3);
  assert.match(querySelector('#dreamOps').innerHTML,/臣妾想一个人看/);
  assert.match(querySelector('#dreamBody').innerHTML,/当着朕的面看/);
  assert.equal(run("new Set(Object.values(HEQIN_OPENING_CHOICES).map(c=>c.title)).size"),3);
  assert.match(run("heqinOpeningReply({reply:'ask'}).result"),/鸿胪寺/);
  assert.match(run("heqinOpeningReply({reply:'ask',replyVersion:2}).result"),/朕出去等/);
  run("state.openingRoute.reply='ask'; Game._heqinRender()");
  assert.ok(art());
  assert.match(querySelector('#dreamOps').innerHTML,/入梦选命途/);
  run('Game._finishHeqin()');
  assert.equal(art(),false);
  assert.ok(modal.classList.contains('dream-selecting'));
  run("state.tutorialOpening={phase:'story'}; Game._openingStoryPages=[{title:'入宫',text:'开篇'}]; Game._dreamStart()");
  assert.equal(art(),false);
  assert.equal(modal.classList.contains('dream-selecting'),false);
});

test('插画是存在的 WebP 场景资源，离线也能展示，正文限高不影响选命途',()=>{
  const path='assets/scenes/heqin-first-meeting.webp';
  const css=readFileSync('css/game.css','utf8');
  assert.equal(readFileSync(path).toString('ascii',8,12),'WEBP');
  assert.ok(css.includes("url('../"+path+"')"));
  assert.ok(readFileSync('sw.js','utf8').includes("'./"+path+"'"));
  assert.match(css,/#dreamModal\.heqin-illustrated\.opening-story #dreamBody\{[^}]*max-height:none!important;overflow:visible!important/);
  assert.match(css,/#dreamModal\.opening-story:not\(\.dream-selecting\) \.rm-card\{max-height:/);
});
