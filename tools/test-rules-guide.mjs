import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fixture} from './rules-audit-fixture.mjs';

function guide(){
  const f=fixture();
  for(const name of ['butterfly-save-consent','butterfly'])f.run(readFileSync('js/'+name+'.js','utf8'));
  f.run(`cleanStart();const preview=(...keys)=>ButterflySaveConsent.snapshot(state,keys);
    const profile=()=>preview('people').宫谱和子女.已相识人物;
    const tasks=()=>preview('tasks').待办和命途.待办;
    const npc=(name,rank,known=true)=>({name,realName:name,rank,known,profile:{}});
    state.protagonist.points=6;`);
  return f;
}

test('附档的关系按宫谱读取旧键和帝宠。仇恨沿用深浅，离宫、未识和已故者不在已相识栏',()=>{
  const {run,json}=guide();
  run(`state.world.emperor={name:'陆韫'};
    state.npcs={孙嫔:npc('孙蓁','正五品嫔'),太医:npc('楚商','太医'),皇帝:npc('陆韫','皇帝'),
      旧人:{...npc('何婉','宫人'),left:true},故人:{...npc('吴音','太医'),dead:true},
      未识:npc('薛念','从五品婕妤',false)};
    state.relationships={孙嫔:{type:'仇恨',value:52},楚商:{type:'好感',value:23},陆韫:{type:'宠爱',value:65}};`);
  assert.deepEqual(json('profile().map(r=>[r.名称,r.好感,r.仇恨,r.宠爱])'),[
    ['孙蓁',null,52,null],['楚商',23,null,null],['陆韫',null,null,65]]);
  run('state.relationships.孙嫔.value=-52');
  assert.equal(run('profile()[0].仇恨'),run('UI.relInfo("孙嫔").num'));
  assert.equal(run('profile()[2].宠爱'),run('UI.relInfo("皇帝").num'));
  assert.equal(run('profile()[2].宠爱'),run('mlFavor(state)'));
  run('state.npcs.同名=npc("楚商","太医")');
  assert.notEqual(run('profile()[1].好感'),23);
});

test('只附待办公开标题和日期，来礼待收、席间、请脉、童礼和普通回话与面板一致',()=>{
  const {run,json}=guide();
  run(`state.turn=5;state.mainLine={id:'an'};state.pending=[
    {t:'雪梨',dialogueGift:{direction:'receive',stage:'arrived',item:'雪梨'},work:{due:4,note:'私下附言'}},
    {t:'围场清册',dialogueTask:{actor:'npc'},work:{due:5,next:'私下交代'}},
    {t:'水席',id:'feast-duty-test',work:{due:6}},
    {t:'旧用语',id:HOSPITAL_PREG_ID},
    {t:'启蒙',id:'heir-rites:test',work:{due:6}},
    {t:'私下暗查',spyLeverage:{id:1}}];
    state.plots=[{id:'p-destiny',stage:'进行中',title:'私下旧稿'}, {id:'p-2',stage:'进行中',title:'私下暗流',schemeId:'b'},
      {id:'p-3',stage:'办结',title:'私下归档'},{id:'p-4',stage:'进行中',title:'查账',detail:'私下详情'}];`);
  const rows=json('tasks()');
  assert.deepEqual(rows.slice(0,4).map(r=>[r.事项,r.状态]),[
    ['雪梨','待收礼'],['围场清册','可听回话'],['水席','席上验收'],['孕中保养','太医请脉']]);
  assert.match(rows[4].状态,/礼仪/);
  assert.equal(rows[4].日期,run('turnDateLabel(6,state)'));
  assert.deepEqual(rows.at(-1),{事项:'查账',状态:'进行中'});
  assert.doesNotMatch(JSON.stringify(rows),/私下|旧用语/);
  const html=run('UI.questLedgerHtml()');
  for(const {事项,状态} of rows.slice(0,5)){
    assert.ok(html.includes(事项),事项);assert.ok(html.includes(状态),状态);
  }
});

test('单项勾选只附该栏公开数据，未诊、亲眷内容、人物经历和私藏字段不入预览',()=>{
  const {run,json}=guide();
  run(`state.pregnancy={confirmed:false,health:'幕后'};state.familyHouse={mail:[{text:'亲眷来信'}]};
    state.inventory=[{name:'朱砂',count:2,quality:'上',giver:'隐匿'}, {name:'旧物',count:0}];
    state.npcs={怀玉:{...npc('怀玉','宫人'),profile:{note:'经历'}}}`);
  assert.deepEqual(json("preview('inventory','ignored')"),{行囊:[{名称:'朱砂',件数:2,品质:'上'}]});
  const all=run("JSON.stringify(preview('status','people','skills','inventory','tasks'))");
  assert.doesNotMatch(all,/幕后|亲眷来信|隐匿|经历|未验|怀孕|身孕|有孕/);
  assert.equal(json("preview('status')").状态与资源.不宜出宫,true);
});

function asking(useSave=true){
  const f=guide();
  f.ctx.document.querySelector=()=>null;
  f.run(`const settings={apiKey:'问答密钥',baseUrl:'https://fixture.invalid/v1',model:'离线模型'};
    const ButterflyCatalog={catalog:()=>({例:1})};
    const rawAnswer=JSON.stringify({status:'answer',answer:'只看实际回执。'});
    loadSettings=()=>settings;
    fetch=async()=>({ok:true,text:async()=>'# 《红墙引》玩家手册\\n完整正文'});
    UI.updateStatusbar=()=>{};
    state.butterflyKnown=true;
    ButterflyGuide.open();
    const el=id=>document.getElementById('butterfly'+id);
    el('Question').value='这件事可以现在去办吗？';
    el('UseSave').checked=${useSave};
    let fields=['status'];
    el('SaveChoices').querySelectorAll=()=>fields.map(value=>({value}));
    const ask=()=>{const p=ButterflyGuide.ask();return el('UseSave').checked?ButterflyGuide.confirmSend():p};
    const calls=[];let respond;
    callModel=async(q,opts)=>{calls.push(opts);return new Promise(resolve=>respond=resolve)};`);
  return f;
}
async function pending(f){
  const task=f.run('ask()');
  await new Promise(r=>setImmediate(r));
  assert.equal(f.run('calls.length'),1);
  return {task};
}
test('等待回执中更换所选栏目、问句、档内数值、旬次、人物或目标接口，过期回答不展示也不收费',async()=>{
  for(const [withSave,source] of [
    [true,'fields=["inventory"]'],[true,'state.protagonist.silver--'],[true,'settings.apiKey="变更"'],
    [true,'el("UseSave").checked=false'],[false,'el("Question").value="改口"'],[false,'settings.model="新版"'],
    [false,'state.turn++'],[false,'state.protagonist={...state.protagonist}'],[false,'state.time.month++']
  ]){
    const f=asking(withSave),{task}=await pending(f);
    f.run(source+';respond(rawAnswer)');await task;
    assert.equal(f.run('state.protagonist.points'),6,source);
    assert.equal(f.run('el("Answer").hidden'),true,source);
    assert.equal(f.run('calls.length'),1,source);
  }
});
test('读手册期间更换接口或过旬，不向新地址提交先前问题',async()=>{
  for(const source of ['settings.baseUrl="https://other.invalid"','state.turn++']){
    const f=asking(false);
    f.run(`let manual;
      fetch=()=>new Promise(resolve=>manual=()=>resolve({ok:true,text:()=>Promise.resolve('# 《红墙引》玩家手册')}));
      callModel=async()=>{calls.push({});return rawAnswer};`);
    const query=f.run('ask()');
    f.run(source+';manual()');await query;
    assert.equal(f.run('calls.length'),0,source);
    assert.equal(f.run('state.protagonist.points'),6,source);
  }
});
test('回包后写档出错先退还积分，再重试只结一次。发送的资料与确认内容完全相同',async()=>{
  const f=asking();
  const {task}=await pending(f);
  const body=f.run('calls[0].messages[1].content');
  assert.equal(body,f.run('JSON.stringify({提问:el("Question").value,游戏信息:preview("status")},null,2)'));
  assert.doesNotMatch(body,/问答密钥|离线模型|经历/);
  const errors=[];
  f.ctx.console={...console,error:(...args)=>errors.push(args.join(' '))};
  f.run('const storeNow=persistCurrent;persistCurrent=()=>{throw Error("写档异常")};respond(rawAnswer)');
  await task;
  assert.match(errors.join(' '),/写档异常/);
  assert.equal(f.run('state.protagonist.points'),6);
  assert.match(f.run('el("Status").textContent'),/存档/);
  f.run('persistCurrent=storeNow;callModel=async()=>{calls.push({});return rawAnswer}');
  await f.run('ask()');
  assert.equal(f.run('calls.length'),2);
  assert.equal(f.run('state.protagonist.points'),4);
  assert.equal(f.run('JSON.parse(localStorage.getItem(SV.cur)).state.protagonist.points'),4);
  assert.equal(f.run('el("Answer").textContent'),'只看实际回执。');
});
