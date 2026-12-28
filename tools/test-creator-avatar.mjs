import {existsSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

const src=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const ctx=vm.createContext({UI:{isEmperorId:id=>id==='皇帝'},state:null});
const run=s=>vm.runInContext(s,ctx);
run(src('js/content.js'));
run(src('js/rules.js'));
const ids=cat=>Array.from(run('AVATAR_POOLS.'+cat));

test('题名页仅预览初始立绘，和亲旧档的自选头像也不再保留或占用群像',()=>{
  const html=run(`state={protagonist:{name:'阿宁',avatar:AV(7)},openingRoute:{id:'heqin'}};
    avatarHtml('阿宁','status-avatar')`);
  assert.match(html,/data-player-avatar/);
  assert.doesNotMatch(html,/src=|data-creator/);
  assert.match(run("playerAvatarHtml('cr-player-avatar',true)"),/data-creator/);
  assert.equal(run('usedAvatars(state).size'),0);
  assert.doesNotMatch(src('js/rules.js')+src('js/game.js'),/随机换一张|crRollAvatar|selectedPlayerAvatar|default-avatar|ningfei\.jpg/);
  assert.match(src('js/storage.js'),/delete s\.protagonist\.avatar/);
});

test('每张在用头像均有本地图与登记，四档妆饰互斥',()=>{
  const active=run('Object.keys(AVATAR_META).filter(i=>!AVATAR_META[i].retired&&!AVATAR_META[i].pending).map(Number)');
  assert.equal(active.filter(id=>id<=68).length,66);
  for(let i=69;i<=74;i++){
    assert.equal(active.includes(i),existsSync(new URL('../assets/avatars/'+i+'.jpg',import.meta.url)));
    assert.equal(run('Object.values(AVATAR_POOLS).some(pool=>pool.includes('+i+'))'),false);
  }
  for(const id of active){
    assert.ok(existsSync(new URL('../assets/avatars/'+id+'.jpg',import.meta.url)));
    assert.ok(run('AVATAR_META['+id+'].note'));
  }
  assert.deepEqual(ids('consort'),[7,9,13,19,20,23,38,39,41,42,43,58,59,60,61,62,63]);
  assert.deepEqual(ids('consortMid'),[15,21,35,36,64,65,66]);
  assert.deepEqual(ids('consortHi'),[5,6,8,10,11,34]);
  assert.deepEqual(ids('queen'),[4,37]);
  for(const cat of ['consort','consortMid','consortHi','queen','maid','matron']){
    const allowed=ids(cat);
    for(let id=1;id<=74;id++)assert.equal(run(`avatarFitsCat(${id},'${cat}')`),allowed.includes(id));
  }
});

test('当前品级先于旧称谓，九嫔九个封号一致，自定义低位名带妃字也不发华冠',()=>{
  for(const [i,name] of run('RANK_ORDER').entries()){
    const cat=i<10?'consort':i<21?'consortMid':name==='皇后'?'queen':'consortHi';
    for(const expr of [`avatarClassOf('沈贵妃',rankWithGrade('${name}'))`,`avatarClassOf('沈${name}','')`])
      assert.equal(run(expr),cat,name);
  }
  assert.equal(run("avatarClassOf('沈嫔',TOP_PEER)"),'consortHi');
  assert.equal(run("avatarClassOf('沈贵妃','正五品兰妃')"),'consort');
  assert.equal(run("avatarClassOf('沈贵妃','兰妃',{courtTable:{正五品:{names:['兰妃']}}})"),'consort');
  assert.equal(run("avatarClassOf('淑妃','皇后身边的宫女')"),'maid');
  assert.equal(run("avatarClassOf('沈贵妃','正五品贵人')"),'consort');
  assert.equal(run("avatarClassOf('御前公公','')"),'eunuch');
});

test('超额入宫、相斥性情、无适龄空位和传入错误身份都只能复用同档头像',()=>{
  for(const cat of ['consort','consortMid','consortHi','queen','maid','matron']){
    const n=ids(cat).length;
    const dealt=run(`Object.values(dealAvatars(Array.from({length:${n*3}},(_,i)=>({
      who:'人物'+i,cat:'${cat}',traits:['怯懦','风趣','骄矜'],age:88
    })),new Set())).map(avatarIdOf)`);
    assert.equal(dealt.length,n*3);
    assert.equal(new Set(dealt.slice(0,n)).size,n);
    assert.ok(dealt.every(id=>ids(cat).includes(id)));
  }
  assert.ok(ids('consort').includes(run("avatarIdOf(giveAvatar({},'赵妃','答应',[],16,'consortHi'))")));
  assert.equal(run("giveAvatar({},'访客','',[],20)"),'');
});

test('读档同时校正档案和旧映射，宫女、太后、皇子与专用帝像互不借用',()=>{
  run(`state={turn:3,world:{emperor:{name:'陆昀'}},protagonist:{name:'云昭',maids:['晚晴','映雪']},
    npcs:{
      沈贵妃:{name:'沈贵妃',realName:'沈如',rank:'从七品答应',avatarCat:'consortHi',avatar:AV(6)},
      花贵人:{rank:'正五品贵人',avatarCat:'queen',avatar:'https://bogus/7.jpg'},
      晚晴:{servant:{role:'maid'},avatarCat:'matron',avatar:AV(18)},
      皇帝:{rank:'皇帝',realName:'陆昀',profile:{traits:['柔婉']},avatar:AV(44)},
      太后:{rank:'太后',avatar:AV(28)},
      皇后萧氏:{rank:'皇后',avatar:AV(20)},
      陆元:{rank:'皇嗣',age:7,avatar:AV(50)}
    },heirs:[{name:'陆元',age:7,gender:'皇子'},{name:'陆珠',age:10,gender:'皇女'}],
    avatarMap:{沈贵妃:AV(4),云昭:AV(7),映雪:AV(5),陆珠:AV(29),李美人:AV(11),花贵人:AV(37)},
    relationships:{花贵人:{},沈贵妃:{}}}`);
  assert.equal(run("avatarOf('沈贵妃')"),'');
  run('backfillAvatars(state)');
  for(const [name,cat] of Object.entries({沈如:'consort',花贵人:'consort',李美人:'consort',晚晴:'maid',映雪:'maid',太后:'dowager',中宫:'queen'}))
    assert.ok(ids(cat).includes(run(`avatarIdOf(avatarOf('${name}'))`)),name);
  assert.equal(run("avatarOf('陛下')===AV(44)&&avatarOf('陆昀')===AV(44)"),true);
  assert.equal(run("avatarOf('陆元')===AV(52)&&avatarOf('陆珠')===AV(50)"),true);
  assert.equal(run("['云昭','花贵人','沈贵妃'].some(n=>state.avatarMap[n])"),false);
  const before=run('JSON.stringify(state)');
  run('backfillAvatars(state);syncAvatarsToRanks()');
  assert.equal(run('JSON.stringify(state)'),before);
});

test('暗流晋位与降位当场更新妆饰，存档键和本名不变',()=>{
  run(`state={turn:3,protagonist:{},npcs:{赵答应:{name:'赵答应',realName:'赵言',rank:'答应',avatar:AV(7)}}};
      npcLifeIssue=()=>{};`);
  for(const [rank,cat] of [['嫔','consortMid'],['贵妃','consortHi'],['美人','consort']]){
    run(`npcLifeSetRank('赵答应','${rank}','${rank==='美人'?'降':'晋'}')`);
    assert.equal(run('state.npcs.赵答应.avatarCat'),cat);
    assert.ok(ids(cat).includes(run("avatarIdOf(avatarOf('赵言'))")));
  }
});

test('皇嗣按实际年龄与性别取像，王爷固定用宗室图',()=>{
  assert.deepEqual(Array.from(run("[0,1,2,5,6,8,9,12,13,17,18].map(a=>heirPortraitId('prince',a))")),[48,48,51,51,52,52,53,53,53,53,2]);
  assert.deepEqual(Array.from(run("[0,3,6,10].map(a=>heirPortraitId('princess',a))")),[48,51,49,50]);
  assert.equal(run("giveAvatar({},'肃亲王','亲王',[],30)===AV(2)"),true);
});

test('缺少位号的职司按世界名册分图，外臣品级不能误作妃嫔',()=>{
  for(const [role,cat] of Object.entries({eunuchs:'eunuch',guards:'guard',headMaids:'matron',physicians:'physician',maids:'maid'})){
    const group=run(`WORLD_LIB.${role}.map(({name})=>[name,avatarClassOf(name,'')])`);
    for(const [name,actual] of group)assert.equal(actual,cat,name);
  }
  assert.equal(run("avatarClassOf('李大人','正二品尚书')"),'');
  assert.equal(run("avatarCatFor({npcs:{陆昭:{rank:'皇嗣',avatarCat:'prince'}}},'陆昭')"),'prince');
});

test('完整开局名册按身份发图，常规与自定义出身都不携带自选头像',()=>{
  const results=run(`Array.from({length:30},(_,i)=>{
    const proto={...DEFAULT_SAVE.protagonist,name:'唐若时',rank:'正五品贵人',avatar:AV(4)};
    if(i%2)proto.familyBackstory='父亲在城南开了一家书铺。';
    const s=buildOpeningWorld(proto).state;
    const errors=[];
    if('avatar' in s.protagonist)errors.push('主控');
    for(const [id,n] of Object.entries(s.npcs)){
      const cat=avatarCatFor(s,id,n.rank);
      if(!cat||n.avatarCat!==cat||!avatarBelongs(n.avatar,cat,n.age))errors.push(id+' '+n.rank);
    }
    return errors;
  }).flat()`);
  assert.deepEqual(Array.from(results),[]);
});

test('NPC 只拉近框内取景，保留本人的头像、大冠余量和原占位',()=>{
  run(`state={protagonist:{name:'阿宁'},world:{emperor:{name:'陆昀'}},npcs:{
    赵答应:{rank:'答应',avatar:AV(7)},皇帝:{rank:'皇帝',realName:'陆昀',avatar:AV(44)}
  }}`);
  assert.match(run("avatarHtml('赵答应','sm')"),/class="av sm av-portrait"[^>]*><img src="assets\/avatars\/7\.jpg"/);
  assert.match(run("avatarHtml('皇帝','poetry-avatar')"),/class="av poetry-avatar av-portrait av-crest"[^>]*><img src="assets\/avatars\/44\.jpg"/);
  assert.match(run("avatarHtml('阿宁')"),/data-player-avatar/);
  assert.match(run("avatarHtml('访客','duty-avatar')"),/av-fb duty-avatar/);
});
