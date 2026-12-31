import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture(){
  const els=new Map(),element=id=>{
    if(!els.has(id)){
      const flags=new Set();
      els.set(id,{classList:{add:k=>flags.add(k),remove:k=>flags.delete(k),contains:k=>flags.has(k)}});
    }
    return els.get(id);
  };
  const ctx=vm.createContext({console,navigator:{},location:{search:''},localStorage:{getItem:()=>null},
    window:{addEventListener(){}},document:{documentElement:{dataset:{}},addEventListener(){},querySelector:element},
    setTimeout(){},clearTimeout(){}});
  const run=code=>vm.runInContext(code,ctx);
  for(const key of ['content','rules','wardrobe','storage','model','fit-portraits','dressing','ui','game','butterfly-catalog']){
    vm.runInContext(readFileSync('js/'+key+'.js','utf8'),ctx,{filename:key});
  }
  run(`const Fitting={dressingEnabled:true,freeLooks:true};
    state={turn:5,time:{year:1,month:3,xun:'下旬'},protagonist:{name:'李云卿',rank:'从九品官女子',silver:100,attributes:{忌惮:99}},
      rankProg:{merit:0},courtTable:defaultCourtTable(),heirs:[],relationships:{},npcs:{},inventory:[],chronicle:[],pending:[]};
    phase='FOCUS_SELECT';
    let deltas=[];
    UI.markHtml=x=>x; UI.flashDeltas=x=>deltas=x;
    UI.closeSheet=UI.updateStatusbar=syncActionState=toast=()=>{};
    const prize=()=>state.inventory.find(x=>x.rankGift);
    const balance=()=>JSON.stringify([state.inventory,state.protagonist.silver,state.chronicle]);
    const advance=()=>{state.turn+=6;state.time.month+=3};`);
  return run;
}

test('十八品阶各有唯一的御赐发式与首饰，同品异称不另开一套，晋位饰品不入普通货单',()=>{
  const run=fixture();
  assert.equal(run('Object.keys(RANK_GIFTS).length'),18);
  assert.ok(run('Object.values(RANK_GRADE).every(g=>RANK_GIFTS[g]?.grade===g)'));
  for(const field of ['name','hair','style'])assert.equal(run('new Set(Object.values(RANK_GIFTS).map(x=>x.'+field+')).size'),18);
  assert.ok(run(`Object.values(RANK_GIFTS).every(g=>{
    const item=itemFlags(rankOrnament(g,'晋位'));
    return !dressingOrnaments().some(o=>o.name===g.name)&&
      Dressing.match(item)===g&&!Dressing.choices('hair','original',{name:'家传玉佩'}).some(c=>c.id===g.hair)&&
      !Dressing.choices('makeup','original',item).length&&!Dressing.choices('hair',g.hair,item).length&&
      !item.pawnable&&!item.usable&&!giftAllowed(item)&&!item.mat&&itemDisplayCategory(item)==='gift';
  })`));
  assert.ok(run(`!Dressing.match({name:'日月合璧金冠',crafted:true})&&!Dressing.match({name:'日月合璧金冠'})`));
  const guide=run('ButterflyCatalog.catalog()');
  assert.equal(guide.品阶御赐.length,18);
  assert.equal(guide.普通梳妆首饰.length,20);
  assert.doesNotMatch(JSON.stringify(guide.品阶御赐),/发式|髻/);
  assert.doesNotMatch(JSON.stringify(guide.饰品梳妆),/对应首饰/);
});

test('专属首饰只认自身发式，缺原画时不拿普通款替代，普通推荐也不混入专属款',()=>{
  const run=fixture();
  assert.ok(run(`Object.values(RANK_GIFTS).every(g=>{
    const item=itemFlags(rankOrnament(g,'晋位'));
    delete Dressing.heads.hair[g.hair];
    if(dressingAllowed(item)||Dressing.choices('hair','original',item).length)return false;
    Dressing.heads.hair[g.hair]=g.style;
    const selected=Dressing.choices('hair','original',item);
    return dressingAllowed(item)&&selected.length===1&&selected[0].id===g.hair&&
      !Dressing.choices('makeup','original',item).length&&
      !Dressing.choices('hair','original',{name:'曲水银叶簪'}).some(c=>c.id===g.hair);
  })`));
});

test('所有可晋品阶实际册命，御赐与诏书、大事记、行囊、赏银、司衣坊相符',()=>{
  const run=fixture();
  const grades=run('Object.keys(RANK_GIFTS)');
  for(let i=1;i<grades.length;i++){
    const grade=grades[i];
    run(`state.turn+=6;state.time.year++;
      state.protagonist.rank=rankWithGrade(RANK_ORDER.find(r=>RANK_GRADE[r]==='${grades[i-1]}'));
      state.protagonist.silver=100;state.inventory=[];state.chronicle=[];state.npcs={};state.rankProg={merit:0};
      state.protagonist.attributes.忌惮=99;delete state.courtRankChoice;
      Game.seekPromotion();if(Game._topPick)Game.chooseTopTitle(Game._topPick.names.length-1);`);
    assert.equal(run('prize()?.rankGift'),grade);
    assert.equal(run('state.inventory.length'),2);
    assert.ok(run(`(()=>{
      const p=state.protagonist,g=RANK_GIFTS['${grade}'],cloth=state.inventory.find(it=>it.bag==='fabric');
      const silver=monthlySalaryFor(p.rank),message=$('#promoteBody').innerHTML,record=state.chronicle.find(x=>x.text.startsWith('晋位御赐')).text;
      return rankGiftOf(prize())===g&&state.inventory.every(it=>it.count===1&&it.src==='御赐'&&!giftAllowed(it)&&!it.pawnable)&&
        p.silver===100+silver&&deltas.includes('银两 +'+silver)&&allowanceDue()&&
        cloth.fabricColor===g.color&&cloth.fabricTexture===g.fabric&&
        Wardrobe.styles.some(style=>Wardrobe.match(state,cloth,style).code==='ok')&&
        acquiredThisTurn.length===0&&message.includes('御赐')&&!message.includes(g.style)&&
        [g.name,cloth.name,'白银'+silver+'两'].every(x=>message.includes(x)&&record.includes(x))&&
        !record.includes(g.style)&&UI.sheetItemDetail(state.inventory.indexOf(prize())).includes(g.desc)&&
        UI.sheetItemDetail(state.inventory.indexOf(prize())).includes(g.style)&&Dressing.available(state,g.hair);
    })()`),grade);
    const snapshot=run('balance()');
    run('Game.closePromotion();Game.closePromotion();Game.seekPromotion()');
    assert.equal(run('balance()'),snapshot,grade);
    assert.ok(run(`(()=>{
      const s=JSON.parse(JSON.stringify(state)),cloth=s.inventory.find(it=>it.bag==='fabric');
      const style=Wardrobe.styles.find(st=>Wardrobe.match(s,cloth,st).code==='ok');
      const order=Wardrobe.settle(s,cloth,style,()=>true);
      if(order.code!=='ok'||s.inventory.length!==1||!rankGiftOf(s.inventory[0]))return false;
      s.turn++;
      return Wardrobe.deliver(s)[0]?.id===order.recipe.id&&s.protagonist.silver===state.protagonist.silver-20;
    })()`),grade);
  }
});

test('选名、取消、满额和驳回不发；换位号后仍按本档实际品级，正一品同阶不授中宫',()=>{
  const run=fixture();
  run(`const table=state.courtTable;[table.正九品.names,table.从一品.names]=[table.从一品.names,table.正九品.names];
    table.正九品.names.push('秋仪');validateCourtTable(table);
    state.time.month=2;Game.seekPromotion();applyPatch({'protagonist.rank':'皇贵妃'});
    state.time.month=3;table.正九品.cap=1;state.npcs.甲={rank:'正九品采女'};Game.seekPromotion();
    state.npcs={};Game.seekPromotion();Game.closePromotion();Game.chooseTopTitle(0);`);
  assert.equal(run('balance()'),'[[],100,[]]');
  run('Game.seekPromotion();Game.chooseTopTitle(0);Game.chooseTopTitle(1)');
  assert.equal(run('courtLabel(state.protagonist.rank)'),'正九品皇贵妃');
  assert.equal(run('prize().name'),'雨滴青瓷簪');
  assert.equal(run('state.protagonist.silver'),114);
  run(`advance();state.inventory=[];state.protagonist.rank='从一品皇贵妃';
    state.rankProg.merit=3; table.正一品={names:['皇后','元妃'],cap:2};state.npcs.后={rank:'正一品皇后'};
    Game.seekPromotion();Game.chooseTopTitle(0)`);
  assert.equal(run('state.protagonist.rank'),run('TOP_PEER'));
  assert.equal(run('prize().name'),'日月合璧金冠');
  assert.equal(run('state.protagonist.silver'),219);
});

test('旧档跳级与破格只发落点。重载、降位、剧情仿造或索回不发，复位只补银料',()=>{
  const run=fixture();
  run(`delete state.courtTable;state.time.month=2;
    Object.assign(state.rankProg,{break:1,breakTurn:state.turn,merit:1});
    applyPatch({protagonist:{rank:'皇后'},'inventory.add':[{name:'日月合璧金冠'},rankOrnament(RANK_GIFTS.从一品,'晋位')]});`);
  assert.equal(run('state.protagonist.rank'),'从七品答应');
  assert.equal(run('prize().name'),'芦叶素银簪');
  assert.equal(run('state.protagonist.silver'),120);
  assert.equal(run('state.inventory.length'),2);
  run(`state=normalizeState(JSON.parse(JSON.stringify(state)));
    const echo=state.inventory.find(it=>it.bag==='fabric');
    applyPatch({'inventory.add':[{name:'芦叶素银簪',count:-1},{name:'芦叶素银簪',count:2},echo,{name:echo.name,count:-1}]});
    advance();applyPatch({'protagonist.rank':'更衣'});
    state=normalizeState(JSON.parse(JSON.stringify(state)));`);
  assert.equal(run('state.protagonist.silver'),120);
  assert.equal(run('state.inventory.filter(x=>x.rankGift).length'),1);
  assert.equal(run('state.inventory.find(it=>it.bag==="fabric").count'),1);
  run(`advance();state.time.month=9;state.protagonist.attributes.忌惮=99;state.rankProg.merit=1;Game.seekPromotion()`);
  assert.equal(run('state.protagonist.silver'),140);
  assert.equal(run('prize().count'),1);
  assert.equal(run('state.inventory.find(it=>it.bag==="fabric").count'),2);
  assert.doesNotMatch(run("$('#promoteBody').innerHTML"),/芦叶素银簪/);
});

test('和亲旧档从宁妃晋贤妃，按从二品领赏，保留封号与原发妆',()=>{
  const run=fixture();
  run(`delete state.courtTable;
    state.openingRoute={id:'heqin'};
    Object.assign(state.protagonist,{name:'闻人令仪',rank:'正三品宁妃'});
    state.dressLayers={hair:'guiyan',makeup:'tinglan'};
    normalizeProtagonistRank(state);
    Game.seekPromotion();`);
  assert.equal(run('state.protagonist.rank'),'从二品贤妃');
  assert.equal(run('state.protagonist.rankEpithet'),'宁');
  assert.equal(run('prize().name'),'青玉山水冠');
  assert.match(run("$('#promoteBody').innerHTML"),/宁贤妃/);
  assert.equal(run('state.dressLayers.hair+"|"+state.dressLayers.makeup'),'guiyan|tinglan');
});

test('最低品初封仅赐簪，不改起始银两，旧档读写不追发',()=>{
  const run=fixture();
  run(`state=normalizeState(buildOpeningWorld({name:'苏荷',rank:'官女子（从九品）',family:'平民',attributes:{体质:60},silver:40,skills:{}}).state);`);
  assert.equal(run('prize().name'),'灯心草纹木簪');
  assert.equal(run('prize().pawnable||prize().usable'),false);
  assert.equal(run('state.protagonist.silver'),40);
  assert.equal(run('state.inventory.filter(x=>x.src==="御赐").length'),1);
  run('state.inventory=state.inventory.filter(x=>!x.rankGift);state=normalizeState(JSON.parse(JSON.stringify(state)))');
  assert.equal(run('prize()'),undefined);
});

test('御赐原画随实物解锁，同名普通物不合堆，读档不扣物，公开端同样可试梳固定发式',()=>{
  const run=fixture();
  for(const g of run('Object.values(RANK_GIFTS)')){
    assert.ok(existsSync('assets/appearance/portraits/'+g.hair+'.webp'),g.style);
    assert.ok(run(`(()=>{
      const g=RANK_GIFTS['${g.grade}'],item=rankOrnament(g,'晋位');
      if(Dressing.heads.hair[g.hair]!==g.style||Dressing.heads.makeup[g.hair])return false;
      state.inventory=[{name:g.name,note:item.note,count:1}];
      if(Dressing.available(state,g.hair))return false;
      addToInventory([item,item]);
      if(state.inventory.length!==2||!Dressing.available(state,g.hair))return false;
      state.dressLayers={hair:g.hair,makeup:'tinglan'};
      state=normalizeState(JSON.parse(JSON.stringify(state)));
      const i=state.inventory.findIndex(it=>rankGiftOf(it)===g);
      if(i<0||state.inventory[i].count!==1||state.dressLayers.hair!==g.hair||
        state.dressLayers.makeup!=='tinglan'||!UI.sheetItemDetail(i).includes('dressFromBag'))return false;
      Fitting.dressingEnabled=false;
      const publicView=UI.sheetItemDetail(i);
      Fitting.dressingEnabled=true;
      return publicView.includes('dressFromBag')&&publicView.includes(g.style)&&fittingItemAllowed(state.inventory[i],state);
    })()`),g.style);
  }
});
