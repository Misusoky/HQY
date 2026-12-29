import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function news(){
  const env=fixture();
  env.run(`cleanStart();state.turn=12;state.npcLife={turn:12,news:[],counsels:[]};
    const id=Object.keys(state.npcs).find(k=>npcLifeEligible(k)&&rankTitleOf(state.npcs[k].rank)!=='皇后');
    state.npcs[id].known=false;
    const emit=(who,kind,text='这旬收到 '+kind)=>npcLifeIssue(who,kind,text);
    const queue=()=>state.npcLife.news,ready=()=>npcLifeReadyNews();
    const reload=()=>state=normalizeState(JSON.parse(JSON.stringify(state)));
    const read=rows=>npcLifeReadNews(rows||ready());`);
  return env;
}

test('本人、家人、经办处和孩子的通知可读档。未读私事不进公报，不假造收件人',()=>{
  const {run,json,node}=news();
  run(`const mine=['约定/庭院/芍药','约定/迁宫/12','约定/失约/33','约定/查证/54','身子近况','身边异动','护身/25','暗流/重案内应'];
    for(const k of mine)emit('本宫',k);
    state.heirs=[{name:'灵泽',mother:state.protagonist.name,gender:'皇女',age:5}];
    emit('灵泽','约定/子女/play');emit('兄长','家族/密信');emit('司衣坊','制衣/27');
    const original=queue().map(n=>n.id);
    emit('陌生人','家族/密信');emit('陌生人','制衣/27');emit('陌生人','约定/子女/play');
    reload();reload();UI.showPalaceNews(ready());`);
  assert.deepEqual(json('ready().map(x=>x.id)'),json('original'));
  assert.equal(run('original.length'),11);
  const html=node('#palaceNewsBody').innerHTML;
  for(const label of json('ready().map(n=>n.text)'))assert.equal(html.split(label).length,2,label);
  assert.doesNotMatch(run('npcMoveBrief()'),/约定|制衣|密信|身子近况|身边异动|护身/);
  run("read();reload()");
  assert.equal(run("queue().length"),0);
  assert.equal(run("['本宫','司衣坊','兄长'].some(k=>Object.hasOwn(state.npcs,k))"),false);
});
test('读档清理失效劝说单保留御前消息，未到期的提点不会提前确认',()=>{
  const {run,json}=news();
  run(`emit(id,'递话/御前消息/翻牌');emit(id,'递话/御前消息/提点').release++;
    emit(id,'递话/7').counsel=7;reload();`);
  assert.deepEqual(json("queue().map(n=>n.kind)"),['递话/御前消息/翻牌','递话/御前消息/提点']);
  assert.equal(run("ready().length"),1);
  run('read(queue());read(queue());reload()');
  assert.deepEqual(json("queue().map(n=>n.kind)"),['递话/御前消息/提点']);
  assert.equal(run("state.npcs[id].known"),false);
  run('state.turn++;read();read();reload()');
  assert.equal(run("ready().length"),0);
});

test('展示至确认间的订正、伪造和未到期行都不能写入档案，重复点按只收原稿',()=>{
  const {run}=news();
  run(`const original=emit(id,'宫中近况','新写了一轴春联。'),shown=npcLifeNewsPreview();
    original.text='已改写成一副长联。';
    const later={...original,text:'另有一件事。',release:13};
    queue().push(later);
    read(shown);read([{...original,text:'借来的另一个说法。'},later]);`);
  assert.equal(run('shown[0].text'),'新写了一轴春联。');
  assert.equal(run('state.npcs[id].known'),false);
  assert.equal(run('queue().length'),2);
  run("const revised=ready();read([...revised,...revised]);read(revised)");
  assert.equal(run("state.npcs[id].known"),true);
  assert.equal(run("queue().length"),1);
  assert.equal(run("queue()[0].release"),13);
  const activity=run("JSON.stringify(state.npcs[id].activityByXun)");
  assert.equal(activity.split('已改写成一副长联。').length,2);
  assert.doesNotMatch(activity,/另有一件事|借来的|新写了/);
});
test('迁移过的旧密报用实际显示的字样确认，重新打开旧弹窗不能清除新一局的队列',()=>{
  const {run}=news();
  run(`emit(id,'眼线/把柄','可到「宫务 · 待办」布局。');
    const rows=ready();UI.showPalaceNews(rows);
    Game._shownPalaceNews={owner:state,turn:state.turn,rows,letters:[]};
    reload();`);
  assert.match(run('rows[0].text'),/布局 · 把柄/);
  assert.equal(run('Game._dismissPalaceNews()'),false);
  assert.equal(run('queue().length'),1);
  run('read()');
  assert.equal(run('queue().length'),0);
});

test('内应和发作提示只在玩家的暗流栏目出现，旧稿无类别仍可显示',()=>{
  const {run,node}=news();
  run(`emit('本宫','暗流/重案内应','放在枕后的原信少了一张。');
    emit('本宫','暗流/重案发作','你昨夜喝下的药有异。');
    queue().push({id:'old',who:id,text:'宫人迎回了春燕。',release:12});reload();UI.showPalaceNews(ready());`);
  assert.match(node('#palaceNewsBody').innerHTML,/暗流[\s\S]*枕后[\s\S]*药有异[\s\S]*宫中二三事[\s\S]*春燕/);
  assert.match(run('npcMoveBrief()'),/春燕/);
  assert.doesNotMatch(run('npcMoveBrief()+JSON.stringify(state.chronicle)'),/枕后|药有异/);
  run('read();reload()');
  assert.equal(run('queue().length'),0);
});
