import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
function fixture(){
  const ctx=vm.createContext({console,navigator:{},setTimeout(){},clearTimeout(){},
    window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){}},
    localStorage:{getItem:()=>null,setItem(){}},location:{search:''}});
  for(const name of ['content','rules','wardrobe','storage','ui','game'])
    vm.runInContext(fs.readFileSync('js/'+name+'.js','utf8'),ctx,{filename:name});
  const run=s=>vm.runInContext(s,ctx);
  run(`state=normalizeState(buildOpeningWorld({name:'董秋水',rank:'答应',attributes:{外貌:72,才华:72,体质:72,忌惮:90},constitutionBase:72,skills:{棋:62}}).state);
    state.time={year:1,month:7,xun:'上旬'};state.turn=12;
    state.plots=[{id:'urgent',title:'核对席签',line:'支线',stage:'进行中',latest:12,earliest:10,touch:12},{id:'rumor',title:'亭边听闻',rumor:true,line:'引线',stage:'进行中',touch:12},
      {id:'finished',title:'取到案卷',line:'支线',stage:'已兑现',touch:12},{id:'secret',title:'尚未察觉的暗流',line:'敌对',stage:'进行中',schemeId:'hidden',touch:12}];
    state.pending=[{id:'do',t:'请安',work:{next:'找女史'}},{id:'wait',t:'托女史回话',work:{due:13}},{id:'now',t:'已回消息',work:{due:12}}];
    state.schemes=[]; state.xunBook={turn:12,actions:[{focus:'拜访',count:2}]};phase='FOCUS_SELECT';
    UI.renderSheet=UI.updateStatusbar=schedulePalaceNotices=()=>{};`);
  return run;
}
test('宫务首先列本旬可办，区分到期、等待、未着手和已办结，暗中条目不外露',()=>{
 const run=fixture(),h=run('UI.sheetGongwu()');
 const part=(from,to)=>h.slice(h.indexOf(from),h.indexOf(to));
 assert.match(part('本旬可办','听回话</h3>'),/核对席签.*本月份例.*已回消息/s);
 assert.match(part('听回话</h3>','其他安排'),/托女史回话/);
 assert.doesNotMatch(part('本旬可办','听回话</h3>'),/托女史回话/);
 assert.match(h,/还没着手.*亭边听闻/s);
 assert.match(h,/本旬记录.*取到案卷.*已办结.*拜访/s);
 assert.doesNotMatch(h,/尚未察觉的暗流/);
 assert.equal(run('state.pending.length'),3);
});
test('自拟从本旬屏进出，同旬保存草稿，不影响常规入口',()=>{
 const run=fixture();
 run("UI._focusDraft={owner:state,turn:state.turn,text:'请女史核对座签'};Game.setGongPane('自拟')");
 const view=run('UI.sheetGongwu()');
 assert.match(view,/返回宫务.*自己安排.*请女史核对座签/s);
 run("Game.setGongPane('行事')");
 const home=run('UI.sheetGongwu()');
 assert.match(home,/本旬可办.*其他安排.*承宠打算.*递帖相邀.*查看宫权.*更换装潢/s);
 assert.doesNotMatch(home,/id="focusText"/);
 run("state.turn++;Game.setGongPane('自拟')");
 assert.doesNotMatch(run('UI.sheetGongwu()'),/请女史核对座签/);
});
test('已接排席差事时先安排主事，不能误点空白赴宴',()=>{
 const run=fixture();
 run("feastJob=()=>({host:FEAST_ME,lead:'',seats:'依原席单'});UI.feastControls=()=>'<div>先选主事</div>';Game.openFestival()");
 assert.match(run('UI.sheetGongwu()'),/先选主事.*attendFestival\(12\)" disabled>选定主事后赴宴/s);
 run("feastJob=()=>({host:FEAST_ME,lead:FEAST_CLERK,seats:'依原席单'})");
 assert.match(run('UI.sheetGongwu()'),/attendFestival\(12\)" >赴宴/);
});
