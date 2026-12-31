import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync('js/game.js','utf8');
function fixture(){
  const art={style:{}},place={style:{}}, title={},body={},modal={classList:{add(){this.on=true}}};
  const nodes={'#placeBg':place,'#incTitle':title,'#incBody':body,'#incidentModal':modal};let pan=0,flatten=0;
  const state={decor:{current:'zhuwei'},location:'长信宫侧殿'};
  const c=vm.createContext({state,document:{querySelector:()=>art},$:id=>nodes[id],
    applyDecor:()=>art.style.backgroundImage='selected:'+state.decor.current,
    RoomPan:{sync(id){pan++;assert.equal(id,state.decor.current)},main(){flatten++}},
    UI:{markHtml:x=>x},sceneSpeaker:(p,s)=>s.who||'宫中来人',isPlaceholderWho:()=>false,filterText:x=>x,trimNpcSpeech:x=>x,
    courtTopicForScene:()=>null,esc:x=>x});
  const rules=readFileSync('js/rules.js','utf8');
  vm.runInContext(rules.slice(rules.indexOf('function timelineTextKey('),rules.indexOf('function sceneStock(')),c);
  const bg=src.slice(src.indexOf('  applySceneBg('),src.indexOf('  setChatBg('));
  const incident=src.slice(src.indexOf('  showIncident('),src.indexOf('  incidentGo('));
  vm.runInContext(`const Game={${bg}${incident}
    placeBgOf:w=>w==='长信宫侧殿'?'':'assets/scenes/hall.jpg',
    placeKeyOf:w=>w==='御花园'?'garden':'',placeBgImage:key=>'place:'+key,
    leavePlace(){this._place=null},sceneParts:()=>null,chatLead:()=>''};
  `,c);
  const run=x=>vm.runInContext(x,c);
  return {art,place,title,state,run,stats:()=>[pan,flatten]};
}
test('访客简报不使用模型写的地点，还原所选装潢与横景',()=>{
  const f=fixture();
  assert.match(src,/showIncident\(p,\{atHome:!!opts\?\.hostGuest\}\)/);
  f.run("Game._place='garden';Game.showIncident({scene:{who:'何常在',where:'咸福宫侧殿',line:'前来拜访。'}},{atHome:true})");
  assert.equal(f.run('Game._place'),null);
  assert.equal(f.art.style.backgroundImage,'selected:zhuwei');
  assert.deepEqual(f.stats(),[1,0]);
  assert.equal(f.title.innerHTML,'事件 · 何常在');
});
test('本宫和关闭简报用当前装潢，其他地点照常换景',()=>{
  const f=fixture();f.run("Game.showIncident({scene:{where:'长信宫侧殿',line:'来了。'}})");
  assert.equal(f.title.innerHTML,'事件');
  assert.equal(f.art.style.backgroundImage,'selected:zhuwei');
  f.run("Game.showIncident({scene:{where:'咸福宫侧殿',line:'来了。'}})");
  assert.match(f.art.style.backgroundImage,/scenes\/hall/);
  f.run("Game._place=null;Game.placeBgOf=()=>'';Game.applySceneBg()");
  assert.equal(f.art.style.backgroundImage,'selected:zhuwei');
});
