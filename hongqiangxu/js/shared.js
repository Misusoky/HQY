/* 源自 dev v522，保留 storage.js、game.js、family-origins.js、ui.js、outside-palace.js 的本地规则。统一使用局内随机数。 */
const BGM_TRACKS=[
  {id:1,name:'一',src:'assets/audio/bgm.m4a'},
  {id:2,name:'二',src:'assets/audio/bgm2-aac.m4a'},
  {id:3,name:'三',src:'assets/audio/bgm3.mp3'},
  {id:4,name:'四',src:'assets/audio/bgm4.m4a'},
  {id:5,name:'五',src:'assets/audio/bgm5.m4a'},
  {id:6,name:'六',src:'assets/audio/bgm6.m4a'},
  {id:7,name:'七',src:'assets/audio/bgm7.m4a'}
];
const BGM=(()=>{
  const FADE_MS=800,VOL=0.6;
  let audio=null,timer=null,playing=false,track=1,playId=0;
  function meta(id){return BGM_TRACKS.find(t=>t.id===id)||BGM_TRACKS[0]}
  function ensure(id){ // 始终复用同一个 audio 元素：iOS 切曲时新建元素容易被拦成"无声"
    const m=meta(id||track);
    if(!audio){
      audio=new Audio();
      audio.loop=true;audio.preload='auto';
      try{audio.volume=0}catch(e){}
      try{audio.setAttribute('playsinline','');audio.style.display='none';document.body.appendChild(audio)}catch(e){} // 挂进 DOM：iOS 对游离的 audio 切源更挑剔
    }
    if(audio.dataset.track!==String(m.id)){
      try{audio.pause()}catch(e){}
      audio.src=m.src;
      audio.dataset.track=String(m.id);
      try{audio.load()}catch(e){}
    }
    track=m.id;
    return true;
  }
  function stop(){
    if(!playing)return;
    playing=false;playId++;
    clearInterval(timer);
    if(!audio||document.hidden||audio.paused){audio?.pause();return}
    // 有些手机的音量只读。按步数结束淡出，不依赖读回的音量能否变为零。
    const start=audio.volume,steps=Math.ceil(FADE_MS/100);
    let step=0;
    timer=setInterval(()=>{
      step++;
      try{audio.volume=Math.max(0,start*(1-step/steps))}catch(e){step=steps}
      if(step>=steps||audio.volume>=start||document.hidden){
        clearInterval(timer);audio.pause();
      }
    },100);
  }
  function playNow(){
    ensure(track);playing=true;
    const id=++playId;
    clearInterval(timer);
    if(document.hidden)return;
    try{audio.volume=VOL}catch(e){} // 直接给足音量：不把出声与否押在 play() 的 promise 上
    const p=audio.play();
    if(p&&p.catch)p.catch(err=>{
      if(id!==playId||!playing)return;
      playing=false;
      const nm=(err&&(err.name||err.message))||'未知';
      toast(err&&err.name==='NotAllowedError'?'浏览器拦住了播放：点一下页面再试':'背景音乐播放失败：'+nm);
    });
  }
  function start(){if(playing)return;playNow()}
  function setTrack(id,play){ // play=undefined 只换曲；true 立即播放；false 只记曲目不播
    id=Number(id)||1;
    if(!BGM_TRACKS.some(t=>t.id===id))id=BGM_TRACKS[0].id;
    const wasPlaying=playing;
    clearInterval(timer);
    ensure(id);
    if(play===false||(!wasPlaying&&play!==true)){playing=false;try{audio.pause()}catch(e){}return}
    playNow();
  }
  document.addEventListener('visibilitychange',()=>{ // 切后台暂停，回来自动续
    if(!audio)return;
    if(document.hidden){clearInterval(timer);playId++;audio.pause()}
    else if(playing)playNow();
  });
  return{start,stop,setTrack,
    get playing(){return playing},
    get track(){return track},
    get current(){return meta(track)}};
})();
function currentXunCheckpoint(s=state,start=typeof safePoint==='undefined'?null:safePoint){
  if(!start?.state||!s||s.butterflyEnd||start.state.turn!==s.turn)return;
  if(!sameSaveRun(s,start.state))return;
  return start;
}
function sameSaveRun(a,b){ // 有局号用局号。无局号的旧档沿用主角、帝名与朝代。
  const ap=a&&a.protagonist||{},bp=b&&b.protagonist||{},aw=a&&a.world||{},bw=b&&b.world||{};
  if(!a||!b||ap.name!==bp.name)return false;
  if(a.noticeRunId||b.noticeRunId)return !!a.noticeRunId&&a.noticeRunId===b.noticeRunId;
  const ae=aw.emperor&&aw.emperor.name,be=bw.emperor&&bw.emperor.name;
  return (!ae||!be||ae===be)&&(!aw.dynasty||!bw.dynasty||aw.dynasty===bw.dynasty);
}
const USABLE_RE=/药|丸|散|膏|丹|汤|茶|香|露|酒|糖|羹|粥|饼|酥|糕|点心|蜜饯|果脯|藕粉|月饼|元宵|粽|汤圆|馄饨|饺|包子|馒头|汤面|面条|酪|果|符|珠|笺|玉容|益气|静心|驻颜|子嗣|免罪|藏锋|传声/;
function oldStockMark(it){
  const note=typeof it.note==='string'?it.note.trim():'',name=String(it.name||'');
  if(/^当票(?:$|[：:])/.test(name))return '当票';
  if(/^(?:御赐|皇帝赠|御前所赐)(?:$|[· ：:])/.test(note)||['皇帝赠','御前所赐'].includes(it.src)||
     (!it.src||it.src==='行囊')&&name.startsWith('御赐'))return '御赐';
  if(['黑市禁物','家中夹带入宫的违禁物','兄长私递的违禁物'].includes(note))return '禁物';
  return /^(?:禁物|剧毒|毒物|信物|查案物证|物证|证物|任务物品|剧情道具|密信|线索)(?:$|[· ：:])/.test(note)?
    note.split(/[· ：:]/,1)[0]:'';
}
const SPECIAL_STOCK_TAGS=new Set(['信物','禁物','违禁物','有毒','剧毒','毒物','当票','不可轻动','不可转赠']);
const CASE_STOCK_TAGS=new Set(['剧情道具','任务道具','任务物品','查案物证','物证','证物','密信','线索']);
function stockRestriction(it,ownPlot=''){
  if(!it?.name)return '无物';
  if(it.plotId&&it.plotId!==ownPlot)return '案物';
  if(it.keepsake||it.heqinRelic||it.hiddenFormula||it.name===HEQIN_SECRET_ITEM||it.name==='易容膏')return '专物';
  if(it.rankGift||it.name==='出宫腰牌')return '御赐';
  const tags=[it.kind,it.category,it.src,oldStockMark(it),...(Array.isArray(it.traits)?it.traits:[])];
  // 确认是原料才查材料表，不把同名的菜肴、作品或摆件当成药材。
  if(craftIsMaterialItem(it)){
    if(Array.isArray(it.matTags))tags.push(...it.matTags);
    if(Object.hasOwn(CRAFT_MATERIALS,it.name))tags.push(...(CRAFT_MATERIALS[it.name].tags||[]));
  }
  if(tags.some(t=>CASE_STOCK_TAGS.has(t)))return '案物';
  if(it.royalGift||tags.includes('御赐'))return '御赐';
  return tags.some(t=>SPECIAL_STOCK_TAGS.has(t))?'专物':'';
}
function transferableStock(it){
  return !!it?.name&&!it.displayed&&!it.pawned&&!it.durable&&!it.equipped&&!SHOP_SYSTEM.has(it.name)&&
    Number.isSafeInteger(Number(it.count))&&Number(it.count)>0&&(!it.pieceId||it.count===1)&&
    !stockRestriction(it)&&!Object.values(RANK_GIFTS).some(g=>g.name===it.name);
}
function guessUsable(name,note){ // 只有能实际消耗/生效的东西才可"使用"；信物、文书、衣饰、摆件只能收藏或转赠
  return USABLE_RE.test(String(name||'')+String(note||''));
}
function guessPawnable(name,note){ // 御赐/御前之物、有情感羁绊或违禁之物不可典卖
  return !/御赐|御前|太后|先皇后|自书|自抄|密信|七夕诗|地藏经|药|谱|抄本|避毒|藏锋|旧函|手串|当票|私藏|风险|不当|帕|纸|笺|帖/.test(String(name||'')+String(note||''));
}
function applyShopCatalog(it){ // 商城词条落地：usable=false 写死者（读心笺）走人物谱消耗；长期之物标记 durable（不耗件数、不可典卖、入手即启用）
  if(!it)return it;
  const cat=SHOP_CATALOG[it.name];
  if(!cat)return it;
  if(cat.usable===false||cat.mode==='guard')it.usable=false;
  else if(cat.kind==='consumable'&&shopModeOf(it.name)!=='guard')it.usable=true; // 商城消耗品都能在行囊里点用；自动触发的护身物除外
  if(cat.kind!=='durable')return it;
  it.durable=true;it.usable=false;it.pawnable=false;
  if(typeof it.equipped!=='boolean')it.equipped=true;
  return it;
}
const ITEM_FOOD_RE=/糕|饼|酥|糖|藕|粥|羹|点心|蜜饯|果脯|葡萄干|月饼|元宵|腊八|食盒|攒盒|茶|酒|酪|粽|汤圆|馄饨|饺|包子|馒头|面食|枣泥|莲蓉|豆沙/;
function isRemovedFabric(it){
  if(!it||it.crafted||it.plotId||it.cook)return false;
  if(it.matKind==='衣料'||it.bag==='fabric'||it.kind==='布料'||it.matTags?.includes('整匹'))return true;
  return craftInferMat(it.name,it.note)?.kind==='衣料'||/衣料份例/.test(it.note||'')||
    (it.unit==='匹'&&/布|绢|缎|绫|绸|帛|纱|罗|锦/.test(it.name||''));
}
function materialBagOf(it){ // 小块布与绣线归绣物
  const kind=normalizeMatKind(it&&it.matKind)||'杂';
  if(kind==='绣')return 'embroidery';
  if(kind==='香')return 'incense';
  if(kind==='药')return 'medicine';
  if(kind==='花')return 'flower';
  if(kind==='食')return 'ingredient';
  const meta=craftInferMat(it&&it.name,it&&it.note);
  if(meta)return materialBagOf({name:it.name,matKind:meta.kind,matTags:meta.tags});
  return 'embroidery'; // 认不出细类的杂料归绣物，也有归处
}
function isPointShopProp(it){
  return !!it&&!it.crafted&&!it.mat&&!it.cook&&!it.plotId&&!it.keepsake&&!it.pieceId&&!it.heqinRelic&&!it.hiddenFormula&&!it.rankGift&&
    (it.src==='商城购入'||Object.hasOwn(SHOP_CATALOG,it.name));
}
function isOrnament(it){
  const name=String(it?.name||'').trim();
  return /^(?:首饰|饰品|头饰|发饰|耳饰|佩饰)$/.test(String(it?.kind||it?.category||'').trim())||
    /(?:簪子?|钗|钏|镯子?|环佩|耳坠子?|耳珰|耳环|耳饰|步摇|珠花|绢花|绒花|宫花|头花|簪花|花钿|额钿|抹额|戒指|指环|扳指|璎珞|发梳|篦梳|发箍|发带|发冠|凤冠|花冠|项链|项圈|坠子|手链|手串|玉佩|佩玉|珠串|禁步)(?:一[匣对双副支枚])?$/.test(name);
}
function dressingAllowed(it,part,s=typeof state==='undefined'?null:state){
  if(it?.pieceId&&(!s?.inventory?.includes(it)||!Keepsakes.canMove(s,it)))return false;
  if(!it?.name||!Number.isSafeInteger(Number(it.count))||Number(it.count)<1||it.displayed||it.pawned||it.equipped||it.keepsake||
    it.plotId||it.hiddenFormula||it.heqinRelic||it.durable||it.mat||it.cook||CRAFT_MATERIALS[it.name]||isPointShopProp(it))return false;
  const gift=rankGiftOf(it);
  const target=typeof Dressing!=='undefined'?Dressing.partOf(it):null;
  const restricted=part==='hair'||part==='makeup';
  if(gift)return (!restricted||part==='hair')&&target==='hair'&&Dressing.heads.hair[gift.hair]===gift.style;
  const lock=stockRestriction(it);
  return !!target&&(!restricted||part===target)&&!isRemovedFabric(it)&&(!lock||lock==='御赐');
}
function itemBagOf(it){ // 按词条与来源重算，旧档不依赖原有 bag
  let bag='story';
  if(!it)return bag;
  if(typeof Wardrobe!=='undefined'&&isRemovedFabric(it))bag='fabric';
  else if(isPointShopProp(it))bag='prop';
  else if(it.crafted)bag='work';
  else if(it.mat)bag=materialBagOf(it);
  else if(it.cook||/食物|吃食/.test(String(it.kind||it.category||'')))bag='food';
  else if(!isOrnament(it)&&!/茶具|茶盏|茶壶|茶盘|茶炉|酒器|酒盏|酒壶/.test(String(it.name||''))&&ITEM_FOOD_RE.test(String(it.name||'')))bag='food';
  it.bag=bag;
  return bag;
}
function itemFlags(it){ // 补齐物品词条：可使用 / 可典当；认出别人送的净材料；自动归类
  if(!it)return it;
  if(it.keepsake){
    it.usable=false;it.pawnable=false;it.mat=false;it.bag='story';
    return it;
  }
  if(stockRestriction(it))it.pawnable=false;
  if(it.name==='出宫腰牌'||rankGiftOf(it)||it.plotId||it.heqinRelic){it.usable=false;it.pawnable=false}
  // 旧档的桂花簪、桃枝绢花可能按名字误猜成花料或布片。只修复符合旧推断的成品。
  const ornament=(isOrnament(it)||(typeof Dressing!=='undefined'&&Dressing.partOf(it)==='makeup'))&&!CRAFT_MATERIALS[it.name];
  if(ornament&&!it.description&&typeof Dressing!=='undefined'){
    const piece=Dressing.match(it);
    if(piece)it.description=piece.desc;
  }
  if(ornament&&it.mat&&it.matKind&&it.matKind===craftInferMat(it.name,it.note)?.kind){
    delete it.mat;delete it.matKind;delete it.matTags;delete it.matTier;
  }
  if(typeof Wardrobe!=='undefined'&&isRemovedFabric(it)){
    const tags=Wardrobe.tagsOf(it);
    it.bag='fabric';it.kind='布料';it.matKind='衣料';it.mat=false;it.usable=false;
    delete it.matTags;delete it.matTier;
    if(tags){it.fabricColor=tags.color;if(tags.fabric)it.fabricTexture=tags.fabric;}
    if(typeof it.pawnable!=='boolean')it.pawnable=guessPawnable(it.name,it.note);
    return it;
  }
  if(it.cook){ // 小厨房菜式：入食品栏，可吃可赠可典当；词条由下厨接口生成，不再按名字猜
    if(typeof it.usable!=='boolean')it.usable=true;
    if(typeof it.pawnable!=='boolean')it.pawnable=true;
  }else{
    if(!it.crafted&&!it.mat&&!isPointShopProp(it)&&!(it.src==='市集'&&['食物','玩意儿'].includes(it.kind))){ // 已验证的市货成品不再按名字误判原材料
      const cat=CRAFT_MATERIALS[it.name];
      if(cat){it.mat=true;it.matKind=cat.kind;it.matTier=cat.tier;it.matTags=(cat.tags||[]).slice()}
      else if(!ornament){
        const meta=craftInferMat(it.name,it.note);
        if(meta){it.mat=true;it.matKind=meta.kind;it.matTier=meta.tier;it.matTags=meta.tags}
      }
    }
    if(it.mat){ // 手作材料：只能当料，不能直接使用
      normalizeMaterialItem(it);
      it.usable=false;
      if(stockRestriction(it))it.pawnable=false;
      else if(typeof it.pawnable!=='boolean')it.pawnable=true;
    }else if(it.crafted){ // 手作成品：词条由手作接口生成，不再按名字猜
      if(typeof it.usable!=='boolean')it.usable=true;
      if(typeof it.pawnable!=='boolean')it.pawnable=!it.traits?.includes?.('僭越');
    }else{
      if(typeof it.usable!=='boolean')it.usable=guessUsable(it.name,it.note);
      if(typeof it.pawnable!=='boolean')it.pawnable=guessPawnable(it.name,it.note);
      if(isPointShopProp(it))applyShopCatalog(it);
    }
  }
  it.bag=itemBagOf(it);
  return it;
}
let acquiredThisTurn=[];
function sameStock(a,b){
  if(a.name!==b.name||(a.note||'')!==(b.note||'')||a.plotId!==b.plotId||
    a.pawned||b.pawned||a.pieceId||b.pieceId||a.displayed||b.displayed||a.crafted||b.crafted||
    a.cook||b.cook||a.keepsake||b.keepsake||a.equipped||b.equipped||a.rankGift||b.rankGift||
    a.heqinRelic||b.heqinRelic||stockRestriction(a)!==stockRestriction(b))return false;
  // 早期赠物只在备注内保存来源。仅凭完整同一备注兼容，并且不能有相互冲突的实物字段。
  const legacy=!a.src&&b.src&&typeof a.note==='string'&&a.note.startsWith(b.src+' · ');
  if(!legacy&&a.src!==b.src)return false;
  return ['quality','kind','category','unit','description','traits','mat','matKind','matTier','effect','hiddenFormula','pricePaid',
    'pawnable','usable','durable','equipped','royalGift','fabricColor','fabricTexture','tasteTags','matTags'].every(k=>
      legacy&&a[k]==null||JSON.stringify(a[k])===JSON.stringify(b[k]));
}
function giftAllowed(it){return transferableStock(it)}
function consumeInventoryRef(ref,count=1){ // 按对象引用整笔扣取；不足不动
  if(!state||!Array.isArray(state.inventory)||!ref)return false;
  const idx=state.inventory.indexOf(ref);
  if(idx<0)return false;
  const it=state.inventory[idx];
  if(!Number.isSafeInteger(count)||count<1||!Number.isSafeInteger(Number(it.count))||Number(it.count)<count)return false;
  it.count=Number(it.count)-count;
  if(it.count<=0)state.inventory.splice(idx,1);
  return true;
}
function pawnPrice(it){
  const price=appraiseGoods(it);
  return Number.isSafeInteger(it?.pricePaid)?Math.min(price,it.pricePaid):price;
}
function appraiseGoods(it){ // 手作与小厨房菜式按料钱、工钱估价，其余按质地分档。
  if(it&&(it.crafted||it.cook)){ // 成品：按生成时记下的估价；旧档未记则只算工钱
    const v=Number(it.craftValue);
    if(Number.isFinite(v)&&v>0)return Math.max(1,Math.round(v));
    return Math.max(2,(it.cook?COOK_LABOR:CRAFT_QUALITY_VALUE)[it.quality]||0);
  }
  // 旧档未记来源、类别时，质地可能在旧备注里。新物按实物名估价，赠者姓名和说明不抬价。
  const s=String(it.name||'')+(!it.src&&!it.kind&&!it.category&&!it.mat?String(it.note||''):'');
  if(/赤金|金错|东珠|红宝石|白玉|翡翠|玛瑙/.test(s))return 20;
  if(/云锦|锦缎|织金|缂丝|裘/.test(s))return 12;
  if(/镇纸|错金|刀|墨|砚|笔|香露|香膏|灯|羹|冬衣|簪|珠|扇|镜/.test(s))return 6;
  return 3;
}
const Keepsakes=(()=>{
  function lookup(s,it){
    if(!it?.pieceId||!Array.isArray(s?.keepsakeBook?.records))return;
    const found=s.keepsakeBook.records.filter(r=>r?.id===it.pieceId);
    if(found.length===1&&found[0].item?.name===it.name)return found[0];
  }
  const date=s=>s.time?fmtTime(s.time):'第'+(s.turn||0)+'旬';
  function eligible(it,receipt){
    return !!receipt?.npc&&!it.pieceId&&!it.mat&&!it.cook&&!it.usable&&!it.plotId&&it.kind!=='妆品'&&it.kind!=='食物'&&it.bag!=='fabric'&&Number.isSafeInteger(it.count)&&it.count>0&&
      (it.kind==='首饰'||['衣物','佩饰','首饰'].includes(receipt.category));
  }
  function receive(s,it,receipt){
    if(!eligible(it,receipt)||it.count!==1)return;
    const book=s.keepsakeBook??={records:[]};
    // 旧档可能保留实物而缺少对应的原账。编号不得挪给新件，也不能改变旧件的归属。
    let n=book.records.length+1;
    while(book.records.some(r=>r?.id==='K'+n)||s.inventory?.some(x=>x?.pieceId==='K'+n)||inOtherBag(s,'K'+n,'player'))n++;
    const id='K'+n;
    it.pieceId=id;
    const {npc,reason,proof,witnesses=[]}=receipt;
    const origin={npc,name:npcLifeName(npc,s),turn:s.turn,date:date(s),reason,proof};
    book.records.push({id,item:{...it},origin,known:[...new Set([npc,...witnesses])],owner:'player',events:[]});
  }
  function inOtherBag(s,id,from){
    return Object.entries(s.npcs||{}).some(([who,n])=>who!==from&&Array.isArray(n?.inventory)&&
      n.inventory.some(x=>x?.pieceId===id));
  }
  function returnable(s,it){
    const id=it.pieceId,records=s.keepsakeBook?.records;
    if(s.inventory?.some(x=>x?.pieceId===id)||inOtherBag(s,id,'player'))return false;
    // 没有原账的早期存档只还实物，不补赠者。已有原账须唯一且仍归本人。
    return records==null||Array.isArray(records)&&(!records.some(r=>r?.id===id)||canMove(s,it));
  }
  function canMove(s,it,from='player'){
    if(!it?.pieceId)return true;
    const record=lookup(s,it);
    if(record?.owner!==from||!Array.isArray(record.events))return false;
    const held=(s.inventory||[]).filter(x=>x?.pieceId===it.pieceId);
    if(inOtherBag(s,it.pieceId,from))return false;
    return from==='player'?held.length<=1&&(!held.length||held[0].count===1):!held.length;
  }
  // 重回行囊沿用原件、原赠者和已知范围。没有原账或出现两个持有人时，任何一方都不动。
  function takeBack(s,it,from,kind,proof){
    if(!it?.pieceId||it.count!==1||!canMove(s,it,from))return;
    const record=lookup(s,it),bag=s.npcs?.[from]?.inventory;
    const held=Array.isArray(bag)?bag.filter(x=>x.pieceId===it.pieceId):[];
    if(held.length>1||held.length&&(held[0].name!==it.name||held[0].count!==1))return;
    const original=itemFlags({...record.item,pieceId:record.id,count:1,displayed:false});
    if(!move(s,original,'player',kind,proof,from))return;
    if(held.length)bag.splice(bag.indexOf(held[0]),1);
    s.inventory.push(original);
    return original;
  }
  function move(s,it,to,kind,proof,from='player'){
    const r=lookup(s,it);
    if(!r)return !it?.pieceId;
    if(!to||from===to||!canMove(s,it,from))return false;
    r.events.push({from,to,kind,turn:s.turn,date:date(s),proof});
    if(s.dressLayers?.hairPiece===r.id)delete s.dressLayers.hairPiece;
    r.owner=to;
    if(typeof RomanceRisk!=='undefined'&&kind==='交付')RomanceRisk.keepsake(s,r,to,'custody');
    return true;
  }
  function line(s,it){
    const r=lookup(s,it);
    if(!r)return '';
    const o=r.origin;
    if(o.npc==='player')return o.date+'，你曾亲手赠出这件'+it.name+'。';
    return o.date+'，'+o.name+(it.src==='御赐'?'赐下了这件'+it.name:'将这件'+it.name+'赠给了你')+(o.reason?'（'+o.reason+'）':'')+'。';
  }
  // 内测自由梳妆只存引用，物品仍在行囊。回退点也须实际持有才能绑定。
  function bindHair(s,id){
    delete s.dressLayers.hairPiece;
    if(!id||!s.dressLayers.hair||s.dressLayers.hair==='original'||Dressing.exclusive.has(s.dressLayers.hair))return;
    const it=s.inventory?.find(x=>x.pieceId===id);
    if(it&&lookup(s,it)?.owner==='player'&&dressingAllowed(it,'hair',s))s.dressLayers.hairPiece=id;
  }
  function learn(s,it,who,proof){
    const r=lookup(s,it);
    if(!r||r.owner!=='player'||r.origin.npc!==proof.giver||!who||r.known.includes(who))return false;
    r.known.push(who);
    (r.reports??=[]).push({who,turn:s.turn,proof});
    if(typeof RomanceRisk!=='undefined')RomanceRisk.keepsake(s,r,who,'origin');
    return true;
  }
  function context(s,people){
    if(!s.keepsakeBook||typeof Dressing==='undefined')return;
    const worn=Object.keys(Dressing.heads).map(part=>Dressing.active(s,part)?.item);
    for(const it of s.inventory||[]){
      if(!it.pieceId||!(it.count>0))continue;
      const gift=rankGiftOf(it),layers=s.dressLayers;
      const selected=it.pieceId===layers?.hairPiece&&dressingAllowed(it,'hair',s)&&
        layers.hair!=='original'&&Object.hasOwn(Dressing.heads.hair,layers.hair);
      const exclusive=gift&&gift.hair===layers?.hair&&!Dressing.active(s,'hair');
      if(selected||exclusive||it.durable&&it.equipped===true)worn.push(it);
    }
    const visible=[];
    for(const it of new Set(worn)){
      const r=lookup(s,it);
      if(!r?.origin||!Array.isArray(r.known)||!canMove(s,it))continue;
      const known=[];
      for(const who of new Set(people.filter(Boolean))){
        const id=canonicalSceneWho(who)||who;
        // 私赠信物不把旁听者的旧见闻带入群戏，也不让换人后的同名人物继承来历。
        if(typeof RomanceRisk!=='undefined'&&Romance.isId(r.origin.npc)&&
          (people.some(p=>p&&(canonicalSceneWho(p)||p)!==id)||!RomanceRisk.knowsOrigin(s,r,id)))continue;
        if(r.known.includes(id)||isEmperorInSave(s,id)&&isEmperorInSave(s,r.origin.npc)){
          const {name,date,reason}=r.origin;
          known.push({人物:id,赠者:name,收下时:r.reports?.some(x=>x.who===id)?undefined:date,缘由:id===r.origin.npc?reason:undefined});
        }
      }
      visible.push({物件:it.name,知情:known});
    }
    if(visible.length)return {穿戴:visible,分寸:'只见此刻穿戴。知情名单只有明确列出的人知道来历。名单没有该人物时，他此前从未被证实知道此件来历；若被问起，应坦言不知或仅就外观回应，不能假装眼熟、暗示旧日见过或构造旧人旧事。不得推知行囊、交易、赠者。是否认出、提及及情绪与关系变化由人设、交情和语境决定，可略过，沿用本场结算。'};
  }
  function returns(s,people){
    return s.keepsakeBook?.records.filter(r=>people.includes(r.owner)&&r.events.at(-1)?.kind==='交付')
      .map(r=>({id:r.id,item:r.item.name,holder:r.owner}));
  }
  return {eligible,receive,canMove,returnable,move,takeBack,line,context,returns,lookup,bindHair,learn};
})();
function emperorInScene(){
  return !!(sceneCtx&&(sceneCtx.chamber||UI.isEmperorId(sceneCtx.who)||sceneCtx.cast?.some(who=>UI.isEmperorId(who))));
}
function advanceTime(t,fast=false){
  t={...t};
  const wholeMonth=fast&&t.xun!=='上旬';
  if(t.xun==='上旬')t.xun='下旬';
  else{
    t.xun=fast?'下旬':'上旬'; // 快进的整月落在月末刻度，月末窗口和旧档的期限仍可比较
    t.month=(Number(t.month)||1)+1;
    if(t.month>12){t.month=1;t.year=(Number(t.year)||1)+1}
  }
  if(wholeMonth)t.fastMonth=true;
  else delete t.fastMonth;
  delete t.note;
  return t;
}
function grantPromotionGifts(rank,localGrant){
  const gift=giftByRank.get(rank);
  const silver=monthlySalaryFor(rank);
  const cloth={name:gift.color+gift.fabric+'一匹',count:1,unit:'匹',kind:'布料',bag:'fabric',
    fabricColor:gift.color,fabricTexture:gift.fabric,src:'御赐',note:'晋位 · '+gift.grade,usable:false,pawnable:false};
  if(!Array.isArray(state.inventory))state.inventory=[];
  const held=holdsRankGift(state,gift);
  const items=held?[cloth]:[rankOrnament(gift,'晋位'),cloth];
  addToInventory(items,{announced:!!localGrant,receipt:{npc:emperorKey(),reason:'晋位',proof:gift.grade}});
  state.protagonist.silver=(Number(state.protagonist.silver)||0)+silver;
  const list=items.map(it=>it.name).concat('白银'+silver+'两');
  chronicleAdd('晋位御赐 · '+courtLabel(rank)+'，赐'+list.join('、')+'。');
  if(localGrant)localGrant.gifts={ornament:held?null:gift.name,cloth:cloth.name,silver};
}
function snapshotStats(){
  const p=(state&&state.protagonist)||{};
  const rel={};
  for(const k in (state.relationships||{})){
    const v=state.relationships[k];
    if(v&&typeof v==='object'&&typeof v.value==='number')rel[k]=v.value;
  }
  const inv={};
  for(const it of (state.inventory||[]))if(it&&it.name)inv[it.name]=Number(it.count)||0;
  return {
    attributes:Object.assign({},p.attributes||{}),
    skills:Object.assign({},p.skills||{}),
    silver:Number(p.silver)||0,
    points:Number(p.points)||0,
    rank:String(courtLabel(p.rank)||''),
    energy:Math.round(Number(state.energy)||0),
    relationships:rel,
    inventory:inv
  };
}
function ensureXunBook(){
  if(!state)return null;
  if(!state.xunBook||state.xunBook.turn!==state.turn||!state.xunBook.snap){
    state.xunBook={turn:state.turn,actions:[],snap:snapshotStats()};
  }
  return state.xunBook;
}
function logXunAction(focus,butterflyAction=''){
  const b=ensureXunBook();if(!b)return;
  const f=String(focus||'').trim();if(!f)return;
  const last=b.actions[b.actions.length-1];
  if(last&&last.focus===f)last.count=(Number(last.count)||1)+1;
  else b.actions.push({focus:f,count:1});
  if(butterflyAction&&typeof ButterflyChronicle!=='undefined'&&ButterflyChronicle.complete(state,butterflyAction))persistCurrent();
}
const HEQIN_FAMILY_PRESET=[
  '身份：雁国公主，未曾出嫁。',
  '身世：雁过无归',
  '家中：雁国已亡，父皇母后殉国，兄长生死未明。',
  '性情：你骄傲敏感，会用礼数提醒旁人，你也曾是公主。你念故国，也贪眼前的暖意，偶尔为此羞愧。受人怜悯时容易刺回去，不轻信善意，利害当前能低头，却记得代价。见旁人有家可念，偶尔生妒。',
  '入宫：由使臣送入本朝和亲，不参加普通采选。',
  '处境：故国余人待安置，此朝无可直接倚仗的亲族。婚事与寻兄如何抉择，尚未可知。'
].join('\n');
const FamilyOrigins=(()=>{
  const person=(role,identity,situation,goal,field='home',route='open')=>({role,identity,situation,goal,field,route});
  const presets={
    surrender:{
      title:'献城之女',house:'归义伯府',
      text:'门第：归义伯府\n身世：献城之女\n身份：你是敌国降将之女。父亲开城救下十万人，受封归义伯，故国骂他叛臣，新朝也未尽信他。\n家中：父亲盼你保全旧部。母亲的娘家死于清算，至今不肯同父亲说话。\n性情：你要强多思，听不得旁人骂父亲叛臣，却也会疑心他献城另有私心。在母亲跟前，你最容易心软。\n入宫：朝廷为示招抚，命归义伯送女入宫。\n处境：这道恩典也有留质之意。旧部的生计、遗民的怨言和母亲的旧痛缠在一处。',
      kin:[
        person('父亲','归义伯，原为守将','献城后受封，旧部仍受猜疑','想替旧部保住生计，又怕新朝疑他结党','roads'),
        person('母亲','归义伯夫人','娘家遇难，与夫君不相往来','想给亡亲留下姓名，不愿替旧部说情','home')
      ]
    },
    convict:{
      title:'掖庭罪女',house:'原户部郎中之家',
      text:'门第：原户部郎中之家\n身世：掖庭罪女\n身份：你原是官家女，抄家后没入掖庭。\n家中：父亲因军饷贪墨案下狱，案情未明。幼弟流放，旧日来往的叔伯纷纷改口。\n性情：你隐忍记仇，嘴上认了命，心里未必肯服。越是亲近的人，越怕自己信错。\n入宫：你在御前一次问话后被记名册封。\n处境：罪籍之名未除。问起旧案可能要牵出别家，旧日相识未必肯作证。',
      kin:[
        person('父亲','原户部郎中','因军饷案在押，案情未明','不愿家人再卷进案中','accounts','held'),
        person('弟弟','被流放的幼弟','远在流所，音书难通','先在流所安顿，不愿再受牵连','roads','trace')
      ]
    },
    borrowed:{
      title:'借名入宫',house:'知府之家',
      text:'门第：知府之家\n身世：借名入宫\n身份：名册上你是知府嫡女，实为外室所出的妹妹。\n家中：嫡姐在入宫前失踪，嫡母扣着你的生母，父亲只求瞒住顶替一事。\n性情：你机警善学，旁人待嫡女的礼数，你看一遍就能学个像。偶尔听见姐姐的名字，竟会先回头。\n入宫：嫡姐已经列名，家中逼你顶替应选。\n处境：旧仆、笔迹和儿时旧事都可能露出破绽。嫡姐下落未明，知情人的消息也有真假。',
      kin:[
        person('父亲','知府','嫡女失踪，送你顶替应选','想让府内外说辞一致，免遭问罪','accounts'),
        person('嫡母','知府夫人','掌着内宅，扣着你的生母','要保住嫡女名分，掌握家书去向'),
        person('生母','府外所居的生母','受嫡母看管，不能自行递信','只盼母女平安','home','held'),
        person('嫡姐','名册上的知府嫡女','应选前失踪','','home','lost')
      ]
    },
    minister:{
      title:'权相明珠',house:'首辅府',
      text:'门第：首辅府\n身世：权相明珠\n身份：你是当朝首辅的独女。\n家中：父亲疼你，也惯于替你做主。母族盼你诞育皇嗣，兄长行事张扬，屡受弹劾。\n性情：你骄矜聪慧，习惯了旁人相让。每逢有人示好，你总要掂量几分是看了父亲的面子。\n入宫：父亲奏请送女入宫，皇帝顺势应下。\n处境：有人奉承相府，也有人提防。父亲想探听圣意，你身边也有人向府里递话。',
      kin:[
        person('父亲','当朝首辅','备受朝野瞩目，也常替你安排','想探明朝廷风向，保住相府声势','accounts'),
        person('兄长','首辅之子','交游甚广，屡遭弹劾','想留住旧交，也盼家中替他周旋','trade')
      ]
    },
    star:{
      title:'应星之女',house:'受赐田的农家',
      text:'门第：清贫农家\n身世：应星之女\n身份：钦天监称你命应祥星。\n家中：父母得了赏田，欢喜又惶恐。兄长已借贵人家眷之名收礼。\n性情：你朴直敏感，喜欢吃穿无忧的日子，受不了旁人把你当成泥塑的神像供着。\n入宫：宫中久无喜讯，太后依星象召你入宫。\n处境：逢喜有人争功，逢灾有人问罪。钦天监的说辞、乡里的收成和家中收的礼，都可能招来议论。',
      kin:[
        person('父亲','受赐田的农户','刚得赏田，怕差役来查','盼守好田契，留下明年的种子','accounts'),
        person('母亲','务农妇人','乡里往来骤多，心里没底','想过安生日子，少欠人情'),
        person('兄长','乡中农家子','已借你的名义收了礼','想给家里多置些产业，怕人翻出礼账','trade')
      ]
    },
    orphan:{
      title:'忠烈遗孤',house:'忠勇伯府',
      text:'门第：忠勇伯府\n身世：忠烈遗孤\n身份：你是守将遗女，父亲战殁后追封忠勇伯。\n家中：母亲病弱，叔父代掌门户与抚恤，父亲旧部仍待你如自家孩子。\n性情：你端正倔强，珍惜父亲身后的名声。人人都夸你懂事，听久了，偶尔也会觉得累。\n入宫：朝廷抚恤忠良，太后接你入宫照看，后奉旨册封。\n处境：叔父有意求官。旧部对当年援军迟迟未至各有说法，缘故尚待查证。',
      kin:[
        person('父亲','追封忠勇伯的守将','守城战殁','','home','dead'),
        person('母亲','守将遗孀','身体病弱，抚恤由叔父经手','盼家用有着落，保全亡夫身后清名'),
        person('叔父','代掌门户的叔父','代管伯府抚恤','想借门第谋差，也想把账留在自己手里','accounts')
      ]
    },
    pact:{
      title:'会盟之女',house:'南境土司之家',
      text:'门第：南境土司之家\n身世：会盟之女\n身份：你是南境土司之女。\n家中：母亲主持部中事务，舅父主张自立，弟弟是继承人，尚难服众。\n性情：你坦率精明，护短，爱自在，不肯平白低头。初见异乡的风物，常会忍不住多问几句。\n入宫：朝廷与部族重订盟约，以联姻为信。\n处境：朝廷有借道用兵之意，部族盼减贡开市。两地礼俗不同，家书也可能被当作军情审看。',
      kin:[
        person('母亲','主事的土司家眷','南境部中事务由她主持','盼减贡开市，在盟约下保全部众','trade'),
        person('舅父','南境部族长辈','反对仰赖朝廷','主张部中自决，不愿朝廷借道','roads','trace'),
        person('弟弟','土司继承人','年少难服众','想靠自己办成一桩族中公事','roads')
      ]
    },
    witness:{
      title:'封口恩宠',house:'浣衣局旧人之家',
      text:'门第：寻常小户\n身世：封口恩宠\n身份：你原是浣衣局宫女。\n家中：寡母和妹妹靠你的月钱过活。同屋的宫女知道你那晚迟归。\n性情：你胆小却清醒，遇事看得分明，面上惯会装糊涂。\n入宫：你深夜撞见贵人焚毁文书，次日忽得懿旨册封。\n处境：你已不能像寻常宫女那样到岁出宫。新身份也让你更惹眼，焚书人和失主的利害并不相同。旁人知道多少，尚无定论。',
      kin:[
        person('母亲','守寡的母亲','家用靠你捎回的月钱','想让小女儿学一门手艺，少向你伸手'),
        person('妹妹','小户幼女','与母亲相依为命','想靠接些针线活分担家计','craft')
      ]
    }
  };
  const fields=['home','accounts','trade','craft','study','roads'];
  const states={open:'在世',trace:'未通音信',held:'受限',lost:'下落未明',dead:'已故'};
  const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const draft=id=>Object.hasOwn(presets,id)?presets[id].text:'';
  // 整篇相等只用于确认预设没有改过。改一个字也不把原来的门路套给新人物。
  function original(story){
    if(typeof HEQIN_FAMILY_PRESET!=='undefined'&&story===HEQIN_FAMILY_PRESET)return {
      title:'和亲公主',house:'雁国遗族',yan:true,kin:[
        person('父亲','雁国国君','国破时殉国','','home','dead'),
        person('母亲','雁国王后','国破时殉国','','home','dead'),
        person('兄长','雁国王子','生死未明','','roads','lost')
      ]
    };
    return Object.values(presets).find(p=>p.text===story);
  }
  function roster(story,raw,player){
    const preset=original(story);
    const names=new Set([player]),roles=new Set();
    const rows=(Array.isArray(raw)?raw:[]).filter(r=>r&&typeof r.quote==='string'&&r.quote.trim()&&
      r.quote.length<=90&&story.includes(r.quote)).slice(0,24);
    const knownRoles=new Set([...ORIGIN_KIN.map(([role])=>role),'嫡母','嫡姐','嫡兄','庶妹','长嫂','嫂嫂','姑父','姨父']);
    function assignName(row){
      const name=text(row?.name,6);
      if(!/^\p{Script=Han}{2,5}$/u.test(name)||names.has(name)||knownRoles.has(name))return '';
      names.add(name);
      return name;
    }
    const build=(data,row)=>({
      role:data.role,name:assignName(row),status:states[data.route],route:data.route,
      identity:data.identity,situation:data.situation,goal:data.goal,field:data.field,
      evidence:preset?'':row.quote
    });
    if(preset)return preset.kin.map(p=>build(p,rows.find(row=>row.role===p.role)));
    // 旧档没有初封回包，保留原有家谱迁移。新稿只采用有原文凭据的结构化人物。
    if(!Array.isArray(raw))return null;
    const kin=[];
    for(const row of rows){
      if(!knownRoles.has(row.role)||roles.has(row.role)||!Object.hasOwn(states,row.route))continue;
      roles.add(row.role);
      const data=person(row.role,text(row.identity,30)||row.role,text(row.situation,50)||row.quote,
        ['dead','lost'].includes(row.route)?'':text(row.goal,42),fields.includes(row.field)?row.field:'home',row.route);
      kin.push(build(data,row));
      if(kin.length===12)break;
    }
    return kin;
  }
  const instructions=' 同一轮按全文给每位亲眷补 route（open 在世且有寻常通书地址，trace 尚须打听门路，held 在押或被看管不能通书，lost 失踪或生死不明，dead 已故）、identity（身份）、situation（已有处境）、goal（本人的现实牵挂，不能借此预设玩家心意或制造剧情），field 仅取 home 家常、accounts 簿册、trade 营生、craft 手艺、study 学问、roads 乡里往来。identity、situation、goal 各二十字内，只按原稿中本人能知道的事实写，不能凭门第授予权力或确认疑案。已故和失踪者不代拟心愿。不要将原稿里明确无人知晓的事写进亲眷资料。生母、嫡母、嫡姐各照本称，旧仆和同屋宫女不列作亲眷。';
  return {draft,original,roster,instructions};
})();
