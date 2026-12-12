import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map();
  const get=id=>{
    if(!els.has(id)){
      const set=new Set();
      els.set(id,{innerHTML:'',textContent:'',querySelector:()=>null,querySelectorAll:()=>[],scrollTop:0,
        classList:{add:cls=>set.add(cls),remove:cls=>set.delete(cls),contains:cls=>set.has(cls),toggle(){}}});
    }
    return els.get(id);
  };
  const c=vm.createContext({document:{addEventListener(){},documentElement:{dataset:{}},querySelector:get,querySelectorAll:()=>[]},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){},console});
  for(const name of ['content','rules','storage','model','ui','game']){
    const file='js/'+name+'.js';vm.runInContext(readFileSync(file,'utf8'),c,{filename:file});
  }
  const run=code=>vm.runInContext(code,c);
  run(`
    phase='FOCUS_SELECT';
    state={turn:8,energy:75,protagonist:{silver:109},familyHouse:{resolved:false,people:[{role:'舅母',name:'周静淑',identity:'舅母',affection:32}],mail:[
      {contact:0,arrived:true,text:'先前寄出的信',reply:'旧来信原文'},
      {contact:0,arrived:true,text:'询问家中近日可好',reply:'信已收到。家中安好。\\n你在宫中也常保重。<字样>'},
      {contact:0,arrived:false,text:'另一封还在路上'}
    ]}};
    UI.markHtml=t=>t;UI.syncGlobalBar=()=>{};syncActionState=()=>{};
    Game._shownPalaceNews={owner:state,turn:8,rows:[],letters:[{index:1,record:state.familyHouse.mail[1],title:'周静淑来信',text:'回信摘要'},{key:'剧情家书',title:'剧情家书'}]};
    $('#palaceNewsModal').classList.add('on');
    UI.showPalaceNews=(rows,letters)=>{$('#palaceNewsTitle').textContent='本旬新鲜事';$('#palaceNewsBody').innerHTML=letters.map(x=>x.title).join('、');};
    Game._dismissPalaceNews=()=>true;
  `);
  return {run,get};
}
test('本旬新鲜事的查看只打开点击的回信、正文在来信人前，不露亲眷档案',()=>{
  const {run,get}=fixture();
  run('Game.openPalaceNewsLetter(0)');
  assert.equal(get('#palaceNewsTitle').textContent,'家中来信');
  assert.equal(get('#palaceNewsModal').classList.contains('on'),true);
  assert.equal(get('#sheet').classList.contains('on'),false);
  const html=get('#palaceNewsBody').innerHTML;
  assert.match(html,/信已收到。家中安好。/);
  assert.match(html,/你在宫中也常保重。&lt;字样&gt;/);
  assert.ok(html.indexOf('信已收到')<html.indexOf('来信人'));
  assert.match(html,/舅母 · 周静淑/);
  assert.doesNotMatch(html,/询问家中|旧来信原文|身份|好感|写家书|托寻/);
  assert.deepEqual(JSON.parse(run('JSON.stringify(state.familyHouse.mail.map(x=>!!x.read))')),[false,true,false]);
  run('Game.backPalaceNewsLetter()');
  assert.equal(get('#palaceNewsTitle').textContent,'本旬新鲜事');
  assert.match(get('#palaceNewsBody').innerHTML,/周静淑来信、剧情家书/);
});
test('宫谱的亲眷档案、剧情家书选择和在途信件的拦截都保留',()=>{
  const {run,get}=fixture();
  run('Game.readFamilyMail(2)');
  assert.equal(get('#sheetTitle').textContent,'');
  assert.equal(run('!!state.familyHouse.mail[2].read'),false);
  const detail=run('UI.sheetFamilyPerson(0)');
  assert.match(detail,/好感/);
  assert.match(detail,/写家书/);
  run("UI.openSheet=(name,tab,key)=>{globalThis.plotOpened=[name,key,gongpuPane].join('|')};Game.openPalaceNewsLetter(1);");
  assert.equal(run('plotOpened'),'宫谱|剧情家书|家族');
});
