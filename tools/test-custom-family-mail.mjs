import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const entries=new Map();
  const get=id=>{
    if(!entries.has(id))entries.set(id,{textContent:'',value:'',open:false,dataset:{},reset(){},classList:{add(){},remove(){}}});
    return entries.get(id);
  };
  const ctx=vm.createContext({console,AbortController,document:{querySelector:get,querySelectorAll:()=>[],addEventListener(){},documentElement:{dataset:{}}},
    window:{addEventListener(){}},navigator:{},location:{search:''},localStorage:{getItem:()=>null},setTimeout(){},clearTimeout(){}});
  for(const f of ['content','rules','storage','model','ui','game']){
    vm.runInContext(readFileSync('js/'+f+'.js','utf8'),ctx,{filename:f+'.js'});
  }
  const route={value:'',options:['official','secret'].map(value=>({value}))};
  const request={value:'letter',options:['letter','sister','silver','gift'].map(value=>({value}))};
  const letter={value:''};
  get('#familyComposeForm').elements=Object.assign([route,request,letter],{route,request,letter});
  const run=code=>vm.runInContext(code,ctx);
  run(`
    phase='FOCUS_SELECT';
    state={turn:3,time:{year:1,month:2,xun:'上旬'},inventory:[],npcs:{},relationships:{},
      protagonist:{name:'顾云卿',familyBackstory:'父亲现任外县知县。生母许兰因已故。兄长顾承安去向不明。'}};
    initFamilyHouse(state);
    const people=state.familyHouse.people;
    const father=people.findIndex(p=>p.role==='父亲'),mother=people.findIndex(p=>p.role==='生母'),brother=people.findIndex(p=>p.role==='兄长');
    people[father].name='顾清和';
    var loyalty=39,haveMaid=true,mole=false;
    activePersonalMaids=()=>haveMaid?[{id:'南枝',sv:{status:'当差'}}]:[];
    servantEffectiveLoyalty=()=>loyalty;servantMoleActive=()=>mole;
    chronicleAdd=()=>{};syncActionState=()=>{};logXunAction=()=>{};toast=()=>{};
    palaceNoticeReceipts=()=>[];
    UI.openNativePopup=modal=>modal.open=true;UI.closeNativePopup=modal=>modal.open=false;
    UI.renderSheet=(view,index)=>{globalThis.detail=UI.sheetFamilyPerson(index)};
    const calls=[];callModel=async(msg,options)=>{calls.push(options);return '{"rejected":false}'};
  `);
  return {get,run,letter,route,request};
}

test('开局明定知处、已故、失联；父亲能起草并在下旬正式寄出，原稿及回信归同一人',async()=>{
  const {run,get,letter,request}=fixture();
  assert.equal(run('people.map(p=>p.contactChannel).join(",")'),'known,dead,unknown');
  assert.match(run('UI.sheetFamilyPerson(father)'),/顾清和[\s\S]*写家书/);
  assert.doesNotMatch(run('UI.sheetFamilyPerson(mother)'),/写家书|托人打听/);
  assert.doesNotMatch(run('UI.sheetFamilyPerson(brother)'),/写家书/);
  run('Game.openFamilyCompose(father)');
  assert.equal(get('#familyComposeTitle').textContent,'致顾清和');
  assert.match(get('#familyComposeStatus').textContent,/下旬/);
  assert.equal(request.options.filter(o=>!o.disabled).length,1);
  letter.value='父亲，近来可好？';
  await run('Game.sendFamilyMail()');
  assert.equal(run('state.familyHouse.mail.length'),0);
  assert.equal(letter.value,'父亲，近来可好？');
  run("state.time.xun='下旬'");
  await run('Game.sendFamilyMail()');
  assert.equal(run('calls.length'),1);
  assert.match(run('detail'),/等回信[\s\S]*父亲，近来可好/);
  run('state.turn++;tickFamilyHouse();tickFamilyHouse()');
  assert.equal(run('familyLetters().length'),0);
  assert.equal(run('familyArrivals().length'),1);
  assert.equal(run('familyArrivals()[0].title'),'顾清和来信');
  assert.match(run('UI.sheetFamilyPerson(father)'),/家中回信/);
  assert.equal(run('state.inventory.length'),0);
});

test('失联兄长须托忠诚至少40的贴身侍女打听，下一旬只解锁私递',async()=>{
  const {run,get,letter,route}=fixture();
  assert.match(run('UI.sheetFamilyPerson(brother)'),/忠诚至少 40/);
  run('Game.seekFamilyContact(brother)');
  assert.equal(run('!!people[brother].contactInquiry'),false);
  run('loyalty=40;Game.seekFamilyContact(brother);Game.seekFamilyContact(brother);tickFamilyHouse()');
  assert.match(run('UI.sheetFamilyPerson(brother)'),/正在打听/);
  assert.match(run("familyMailBlocked('secret','letter',brother)"),/先托人打听/);
  run('state.turn++;tickFamilyHouse()');
  assert.equal(run('people[brother].status'),'下落未明');
  assert.equal(run('people[brother].contactChannel'),'private');
  assert.match(run("familyMailBlocked('official','letter',brother)"),/只能/);
  assert.match(run("familyMailBlocked('secret','silver',brother)"),/不接家族请托/);
  run('Game.openFamilyCompose(brother)');
  assert.equal(route.value,'secret');assert.equal(route.options[0].hidden,true);
  assert.equal(get('#familyCompose').open,true);
  letter.value='兄长，我在宫中一切平安。';
  await run('Game.sendFamilyMail()');
  assert.equal(run('calls.length'),0);
  assert.equal(run('state.familyHouse.mail[0].courier'),'南枝');
  run('state.turn++;tickFamilyHouse();state=JSON.parse(JSON.stringify(state));initFamilyHouse(state)');
  assert.equal(run('familyArrivals().length'),1);
  assert.equal(run('state.familyHouse.people[brother].contactChannel'),'private');
});

test('旧档保留姓名，询问期间失去门路不能解锁，已故亲人始终不能寄',()=>{
  const {run}=fixture();
  run(`delete people[father].contactChannel;initFamilyHouse(state);loyalty=40;
    Game.seekFamilyContact(brother);haveMaid=false;state.turn++;tickFamilyHouse();`);
  assert.equal(run('people[father].name'),'顾清和');
  assert.equal(run('people[father].contactChannel'),'known');
  assert.equal(run('people[brother].contactChannel'),'unknown');
  assert.equal(run('people[brother].contactInquiryFailed'),true);
  assert.match(run("familyMailBlocked('official','letter',mother)"),/已故/);
  assert.equal(run('beginFamilyInquiry(mother)'),false);
  assert.equal(run('familyArrivals().length'),0);
});

test('按章递送只在快进真正生效后放宽旬次，退信扣宠爱仍保留旧关系字段',async()=>{
  const {run,get,letter}=fixture();
  run("state.fastPace=true;Game.openFamilyCompose(father)");
  assert.match(get('#familyComposeStatus').textContent,/下旬/);
  run("state.time.fastMonth=true;state.relationships[emperorKey()]={type:'宠爱',value:9,notes:['旧事']};Game.updateFamilyCompose()");
  assert.equal(get('#familyComposeStatus').textContent,'');
  letter.value='问候父亲';
  await run("UI.updateStatusbar=()=>{};callModel=async()=>JSON.stringify({rejected:true});Game.sendFamilyMail()");
  assert.equal(run("state.relationships[emperorKey()].value"),4);
  assert.equal(run("state.relationships[emperorKey()].notes[0]"),'旧事');
  assert.equal(run('familyArrivals().length'),0);
});
