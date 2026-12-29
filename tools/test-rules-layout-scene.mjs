import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

function hearing(){
  const f=fixture();
  f.run(`cleanStart();
    const accuser='卫妃',helper='柳贵人';
    state.npcs={[accuser]:{name:accuser,realName:'卫葭',rank:'妃',known:true},[helper]:{name:helper,rank:'贵人',known:true}};
    const mark={status:'success',target:'主控',purpose:'fear',facts:{
      原案记录:{递状人:null,援助:['柳贵人 · 代递申辩']},你:{姓名:'江洄',现称:'江常在'},对手:'未明',指控:'私换当值',所求:'保全体面',
      证据:[{题名:'交班牌',核得:'卯正交班'},{题名:'轮值旧册',核得:'可告假'}],
      援助:[{称呼:helper,所为:'代递申辩'}],落点:'值房收回问帖，传差仍照旧例。'}};
    const good={status:mark.status,target:mark.target,purpose:mark.purpose,
      scene:[{speaker:'旁白',text:'值房接了指你私换当值的状子。柳贵人先前已替你递上申辩，纸角压出一道浅痕。',refs:['案','援1']},
        {speaker:'经手人',text:'照这交班牌记的时辰，卯正交班，她晚了一刻，倒是为何？',refs:['证1']},
        {speaker:'旁白',text:'轮值旧册下还贴着告假的小条。经手人对过落款，才把两张纸挪到一处。',refs:['证2']}],
      ending:mark.facts.落点};
    const parse=obj=>parseLayoutStory(JSON.stringify(obj),mark,state);`);
  return f;
}

test('案卷只传明面资料，现场发言、各份凭据和援助按原案编号核对，一次请求完成',async()=>{
  const {run,json}=hearing();
  const story=await run(`let sent=[];callModel=async q=>{sent.push(JSON.parse(q));return JSON.stringify(good)};
    requestLayoutStory(state,mark,{controller:new AbortController()})`);
  assert.equal(run('sent.length'),1);
  assert.deepEqual(json('sent[0].现场发言名单'),['旁白','经手人']);
  assert.deepEqual(json('sent[0].卷内编号.map(r=>r.id)'),['案','证1','证2','援1']);
  assert.doesNotMatch(run('JSON.stringify(sent)'),/卫葭|卫妃|江洄/);
  assert.match(story,/柳贵人先前已替你递上申辩.*经手人：「照这交班牌.*轮值旧册.*收回问帖/s);
});

test('拒绝台词冒名、漏证、错证、外案、现场翻供、追加处罚和改判，原回执不变',()=>{
  const {run,json}=hearing(),good=json('good'),original=json('mark');
  for(const edit of [
    p=>p.scene[1].speaker='柳贵人',p=>p.scene[1].speaker='你',p=>p.scene[1].speaker='卫妃',
    p=>p.scene[1].refs=['证2'],p=>p.scene[1].refs.push('证3'),p=>p.scene[0].refs.pop(),
    p=>p.scene[0].text+='「我已替你说了。」',p=>p.scene[0].text+='柳贵人才是幕后之人。',
    p=>p.scene[0].text+='遂罚禁足三日。',p=>p.scene[0].text+='卫妃取出密信。',
    p=>p.scene[1].patch={},p=>p.scene.push('结案。'),p=>p.purpose='favor',p=>p.ending='追缴了月银。',
  ]){
    const p=structuredClone(good);edit(p);
    assert.throws(()=>run('parse('+JSON.stringify(p)+')'),e=>e.invalidJson,String(edit));
  }
  assert.deepEqual(json('mark'),original);
});

test('主动布局可由当下对手回应，不能冒用上一案的援助和经手人',()=>{
  const {run}=hearing();
  run(`delete mark.facts.原案记录;delete mark.facts.指控;mark.target=good.target=accuser;
    mark.facts.对手={称呼:accuser};mark.facts.把柄='当值告假的疑处';mark.facts.援助=[];
    good.scene[0]={speaker:'旁白',text:'卫妃把当日告假的底子抽出一半，看见纸角的浅痕，却又推了回去。你要的是这事有个交代。',refs:['案','求']};`);
  assert.throws(()=>run('parse(good)'),/现场发言名单/);
  assert.match(run('good.scene[1].speaker=accuser;parse(good)'),/卫妃：「照这/);
  assert.throws(()=>run("good.scene[0].refs.push('援1');parse(good)"),/卷内编号/);
});

test('自定义布局只执行确认过的效果，不从反问和引文推断损失，也不接收额外处分',()=>{
  const {run,json}=fixture();
  run(`cleanStart();toast=()=>{};UI.flashDeltas=()=>{};layoutRoll=()=>({won:true,roll:0});
    const target='柳贵人';state.npcs[target]={name:target,rank:'贵人',known:true,fear:40,favor:40,silver:60};
    const use=(id,effect)=>{
      const item={id,createdTurn:state.turn,spyLeverage:{npc:target,level:1,fact:'她私带一件御膳房的器皿。'}};
      state.spyLeverages=[item];
      const spec={id:'custom',text:'她说要追缴份银，我只想请她收回这句话',effect,damage:1000,target:'皇帝'};
      const preview=leverageGoalSpec(item,spec);
      const result=resolveLeverageLayout(state,item,spec);
      return [preview?.purpose,result?.purpose,state.npcs[target].silver,state.npcs[target].fear];
    };`);
  assert.deepEqual(json("use('甲','story')"),['story','story',60,40]);
  assert.deepEqual(json("use('乙','fear')"),['fear','fear',60,38]);
  assert.deepEqual(json("use('丙','exile')"),[null,null,60,38]);
  assert.deepEqual(json("use('丁','silver')"),['silver','silver',56,38]);
  assert.equal(run("state.layoutResults.length"),3);
});

test('补回册命的旧案保留署名，公开稿和现场只按新位份核查人物，重新接卷不换人',async()=>{
  const {run,json}=hearing();
  await run(`state.npcs[helper].rank='正四品贵嫔';
    const aid=layoutPerson(state,helper);
    mark.facts.援助[0]={...aid,所为:'代递申辩'};
    mark.facts.原案记录=layoutRecordFacts(null,[{称呼:npcLifeName(helper),所为:'代递申辩',points:LAYOUT_RULES.aid[0]}]);
    const stale=JSON.stringify(good);
    good.scene[0].text=good.scene[0].text.replace(helper,'柳贵嫔');
    const requests=[];callModel=async q=>{requests.push(JSON.parse(q));return JSON.stringify(good)};
    requestLayoutStory(state,mark,{controller:new AbortController()})`);
  assert.deepEqual(json('[aid.称呼,aid.现称,requests.length,requests[0].已定事实.援助[0].称呼]'),['柳贵人','柳贵嫔',1,'柳贵嫔']);
  assert.doesNotMatch(run('JSON.stringify(requests)'),/柳贵人/);
  assert.throws(()=>run('parseLayoutStory(stale,mark,state)'));
  assert.match(run('parse(good)'),/柳贵嫔/);
});
