/* 发型、妆容目录，首饰目录及旧档借用记录。 */
const Dressing=(()=>{
  const heads={hair:FitPortraits.names('hair'),makeup:FitPortraits.names('makeup')};
  const exclusive=new Map(Object.values(RANK_GIFTS).map(g=>[g.hair,g]));
  for(const [id,gift] of exclusive)heads.hair[id]=gift.style;
  function available(s,id){
    const gift=exclusive.get(id);
    return !gift||!!s?.inventory?.some(it=>rankGiftOf(it)===gift&&dressingAllowed(it,'hair',s));
  }
  const labels={hair:'发型',makeup:'妆容'};
  const keywords={
    hair:{
      tinglan:'白玉兰、辛夷、白玉簪、羊脂玉、素白花枝、斜插、侧挽低髻、玉滴耳坠、清雅',
      taoniang:'桃花、桃枝、粉绢花、粉晶、丝带、垂绦、双环、半披长发、娇俏',
      shuying:'点翠、孔雀翎、羽毛、孔雀蓝、蓝绿、银丝步摇、珠穗、偏高髻、清冷',
      zhaodian:'赤金、双凤、凤凰、凤纹、红宝石、金冠、对称垂珠、礼髻、华贵、庄严',
      yuepo:'珍珠、东珠、银桂、银花、珠链、珍珠发箍、月白、对称云鬓、端丽',
      fengshou:'赤缎、红绳、发带、琥珀、枫叶、横簪、细辫、高髻、利落、飒爽',
      zhuyu:'竹叶、竹节、青竹、银叶簪、青玉、水滴、细编辫、侧挽偏髻、素雅、书卷气',
      hongmei:'红梅、梅枝、腊梅、落雪、石榴石、深红、斜簪、偏髻、慵懒、疏朗',
      diemeng:'蝴蝶、双蝶、银蝶、掐丝、紫晶、琉璃、淡紫、珠串流苏、双环高髻、灵动',
      tianxiang:'牡丹、芍药、重瓣宫花、赤金缠枝、金叶、米珠、红宝石、步摇、云髻、富丽',
      qinghe:'莲花、荷花、芙蕖、莲瓣、白玉冠、贝母、素色横簪、半披长发、清逸',
      jinling:'金铃、铃铛、绿松石、红珊瑚、金线、垂链、细辫编发、双高髻、西域、明快',
      xinghe:'星辰、星芒、蓝宝石、青金石、靛蓝、银丝、长流苏、横髻、两把头、雍容',
      guimi:'桂花、金桂、黄绢花、杏黄、系带、绸结、琥珀珠、高绾圆髻、闲适、俏皮',
      guiyan:'飞燕、燕尾、银燕、烧蓝、蓝宝石、衔珠、斜簪、单环、高髻、清俊',
      chunxing:'杏花、木簪、乌木、蜜蜡、杏黄、金花蕊、花枝、簇花高髻、暖春、柔婉',
      tengyan:'紫藤、藤萝、藤花、垂花、紫晶、银丝、步摇、长流苏、两侧低髻、娴静',
      chunmian:'海棠、绒花、粉色宫花、成对、金叶、珊瑚珠、双环、对称、娇俏、轻盈',
      biyi:'双鱼、金鱼、游鱼、水纹、碧玉、玉梳、半月梳、青玉环、螺髻、清逸',
      dansha:'红玛瑙、如意簪、如意云头、赤金、垂珠、金链、中分、扇形、礼髻、庄重'
    },
    makeup:{
      tinglan:'白玉、羊脂玉、玉兰、素面、清润、细平眉、柔棕长睫、薄粉、淡豆沙唇',
      taoniang:'桃花、桃枝、粉晶、粉绢、暖粉、圆杏眼、桃色眼尾、蜜桃水光唇、甜美',
      shuying:'墨玉、点翠、孔雀翎、青黛、细长眉、上挑眼线、泪痣、冷梅唇、清冷',
      zhaodian:'赤金、凤凰、凤纹、红宝石、朱砂花钿、柔金眼影、正红唇、明艳、端庄',
      yuepo:'珍珠、东珠、银桂、月白、素银、冷粉、眼下双珠、细银眼线、粉莓唇、清透',
      fengshou:'琥珀、枫叶、枫红、赤缎、红绳、暖棕眼尾、浅雀斑、陶红唇、明快',
      zhuyu:'青竹、竹叶、银叶、青玉、碧玉、温润无瑕、茶棕上挑眼线、清淡颊色、水润茶粉唇、素雅',
      hongmei:'红梅、梅花、落雪、石榴石、酒红眼尾、单侧梅花面靥、薄红鼻尖、樱红晕唇、冷艳',
      diemeng:'蝴蝶、银蝶、紫晶、琉璃、藤紫、蝶翼眼线、长翘睫、眼下碎光、藕粉亮唇、轻灵',
      tianxiang:'牡丹、芍药、赤金缠枝、金叶、金箔花钿、眉心金花、浓密长睫、玫色颊、红釉唇、华美',
      qinghe:'莲花、芙蕖、荷叶、白玉、贝母、藕粉、杏眼、细扇长睫、芙蓉颊、浅粉水光唇、清甜',
      jinling:'金铃、绿松石、珊瑚、金线、西域、描金眼尾、鼻梁雀斑、杏橘颊、朱橘唇、明快',
      xinghe:'星辰、星芒、蓝宝石、青金石、银丝、靛蓝眼线、银白珠光、眼尾星钿、桑葚唇、清冽',
      guimi:'桂花、金桂、琥珀、蜜糖、杏黄、弯月眉、成束翘睫、梨涡、蜜杏唇、含笑',
      guiyan:'飞燕、银燕、烧蓝、蓝宝石、墨色燕尾眼线、纤长眉、单颗泪痣、淡粉颊、莓红唇、清俊',
      chunxing:'杏花、蜜蜡、黄玉、杏橘薄晕、柔弯眉、棕色翘睫、鼻尖浅雀斑、蜜杏润唇、暖春、日常',
      tengyan:'紫藤、藤萝、紫晶、银丝、浅紫眼尾、疏长睫、眼下碎钻、冷粉颊、藕玫唇、轻柔',
      chunmian:'海棠、绒花、珊瑚珠、落英、单瓣面靥、桃粉胭脂、长下睫、粉红花瓣唇、含笑、娇俏',
      biyi:'双鱼、游鱼、水纹、碧玉、玉梳、远山眉、青碧眼尾、扇形长睫、淡粉颊、茶红唇、清逸',
      dansha:'红玛瑙、如意、朱砂、描金、三瓣花钿、金珠、红金眼线、柔眉、朱红晕唇、典雅'
    }
  };
  // 普通首饰只登记物件和流通信息，发型和妆容由贴身侍女各自挑选。
  const ornaments=[
    ['杏花木簪','eastMarket',8,'乌木簪头嵌一朵蜜蜡杏花。'],
    ['松石金铃钗','westMarket',16,'绿松石下悬一对金铃，走动时轻轻作响。'],
    ['曲水银叶簪','eastMarket',12,'银簪刻成竹节，叶尖坠着一滴露珠。'],
    ['琥珀枫叶簪','westMarket',18,'琥珀横簪挑起两片金枫，系着一缕赤缎。'],
    ['桃枝绢花','eastMarket',5,'薄绢揉成初开的桃花，花下垂着粉色丝带。'],
    ['白玉兰簪','eastMarket',25,'白玉雕成一枝半开的玉兰，花瓣薄得透光。'],
    ['海棠绒花','eastMarket',6,'两朵小海棠相对，绒瓣间点着金蕊。'],
    ['紫晶银蝶步摇','westMarket',18,'掐丝银蝶衔着一串淡紫晶珠。'],
    ['银桂珍珠钗','eastMarket',15,'细银打成桂枝，一排米珠嵌在花间。'],
    ['红玛瑙如意簪','westMarket',28,'金如意头上嵌一粒绛红玛瑙。'],
    ['赤金缠枝簪','eastMarket',36,'牡丹花开重瓣，赤金枝叶绕簪而上。'],
    ['红梅石榴石簪','westMarket',16,'一枝斜梅，深红的石榴石作花瓣。'],
    ['金桂绢花','eastMarket',6,'杏黄绸结上缀一簇金桂，花心藏着琥珀珠。'],
    ['点翠孔雀步摇','westMarket',30,'孔雀翎泛着青蓝，羽梢垂下一线银珠。'],
    ['白玉莲花冠','eastMarket',32,'白玉莲瓣层叠，冠心衬着一片贝母。'],
    ['蓝宝石星芒钗','westMarket',38,'银丝攒出星芒，蓝宝石下垂着长流苏。'],
    ['烧蓝银燕簪','eastMarket',16,'银燕斜展双翅，身下坠一颗蓝珠。'],
    ['紫藤垂花步摇','westMarket',25,'银丝绕成藤蔓，紫晶小花垂成三串。'],
    ['双鱼碧玉梳','eastMarket',18,'半月玉梳上，两尾金鱼逐着水纹。'],
    ['赤金双凤钗','westMarket',48,'双凤相向，口衔红宝石与垂珠。'],
    ['桃花胭脂','eastMarket',5,'将花色轻轻晕在两颊。','makeup'],
    ['绛红口脂','westMarket',6,'唇上点绛，色泽鲜润。','makeup'],
    ['螺子黛','westMarket',8,'蘸少许清水描成细眉。','makeup'],
    ['茉莉妆粉','eastMarket',5,'轻扑面上，薄而清透。','makeup']
  ].map(([name,city,price,desc,part='hair'])=>({
    name,city,price,desc,part,tier:price<=6?'寻常':price<=18?'精巧':'珍罕'
  }));
  const byName=new Map(ornaments.map(o=>[o.name,o]));
  function partOf(item){
    if(!item?.name)return null;
    if(rankGiftOf(item))return 'hair';
    const name=String(item.name).trim(),known=byName.get(name);
    if(known)return known.part;
    const kind=String(item.kind||item.category||'').trim();
    if(/玉佩|佩玉|禁步|腰佩|手镯|戒指|指环|扳指|项链|项圈|手链|手串|环佩|耳坠|耳环|耳珰/.test(name))return null;
    if(/(?:胭脂|口脂|唇脂|妆粉|水粉|面脂|眉黛|螺子黛|黛粉|额黄|花钿|面靥)(?:一[盒匣枚支瓶罐])?$/.test(name)||/^(?:妆品|化妆品|妆容用品)$/.test(kind))return 'makeup';
    if(/(?:簪子?|钗|步摇|珠花|绢花|绒花|宫花|头花|簪花|抹额|发梳|篦梳|玉梳|发箍|发带|发冠|凤冠|花冠)(?:一[匣对双副支枚])?$/.test(name)||/^(?:头饰|发饰)$/.test(kind))return 'hair';
    return null;
  }
  function match(item){
    return item&&!item.crafted?rankGiftOf(item)||byName.get(item.name):undefined;
  }
  function stock(name){
    const o=byName.get(name);
    return o&&{name,kind:o.part==='makeup'?'妆品':'首饰',quality:o.tier,description:o.desc,usable:false};
  }
  function headId(part,id){
    return typeof id==='string'&&Object.hasOwn(heads[part],id)?id:'original';
  }
  function choices(part,worn,item){
    // 公开目录按部位查询普通款。梳妆入口一定传第三个参数，缺件、错部位都没有可选项。
    if(!Object.hasOwn(heads,part)||arguments.length>=3&&partOf(item)!==part)return [];
    const gift=rankGiftOf(item);
    if(gift)return part==='hair'&&gift.hair!==worn&&heads.hair[gift.hair]===gift.style
      ?[{id:gift.hair,name:gift.style}]:[];
    return Object.entries(keywords[part]).filter(([id])=>id!==worn)
      .map(([id,keywords])=>({id,name:heads[part][id],keywords}));
  }
  function active(s,part){
    if(!Object.hasOwn(heads,part))return null;
    const layers=s?.dressLayers;
    // 上一版的单件记录已从背包扣过，只认领到原部位。读档和旬首回退都无需再扣。
    const entry=layers?.ornaments?.[part]??layers?.ornament;
    return entry?.part===part&&entry.item?.name?entry:null;
  }
  function changePart(s,part,id,entry){
    const layers={...s.dressLayers,[part]:id},ornaments={};
    for(const key of Object.keys(heads)){
      const held=key===part?entry:active(s,key);
      if(held)ornaments[key]=held;
    }
    delete layers.ornament;
    if(Object.keys(ornaments).length)layers.ornaments=ornaments;
    else delete layers.ornaments;
    return layers;
  }
  // 同名异物按来历、备注、可否典卖等完整信息区分，手作独立存放。
  function sameStack(item,it){
    return !item.crafted&&!item.pieceId&&it?.name===item.name&&Number(it.count)>0&&
      Object.keys(it).length===Object.keys(item).length&&
      Object.keys(item).every(k=>k==='count'||JSON.stringify(it[k])===JSON.stringify(item[k]));
  }
  // 两件饰品都离开行囊时，记下另一件腾出的位置，先后取下都能回到原位。
  function vacantIndex(s,part){
    const other=active(s,part==='hair'?'makeup':'hair');
    return other&&!s.inventory.some(it=>sameStack(other.item,it))?other.index:Infinity;
  }
  // 先生成下一份衣装和库存。写盘失败时还原对象引用，其他面板仍能找到原来的物品。
  function commit(s,layers,inventory,save){
    const old=s.dressLayers,bag=s.inventory;
    s.dressLayers=layers;s.inventory=inventory;
    let ok=false;
    try{ok=save();return ok}
    finally{
      if(!ok){
        s.inventory=bag;
        if(old===undefined)delete s.dressLayers;else s.dressLayers=old;
      }
    }
  }
  function wear(s,part,id,item,maidId,save){
    const index=s.inventory?.indexOf(item)??-1;
    if(index<0||rankGiftOf(item)||active(s,part)||!dressingAllowed(item,part,s)||!Object.hasOwn(heads,part))return false;
    const maid=activePersonalMaids(s).find(row=>row.id===maidId);
    const before=headId(part,s.dressLayers?.[part]);
    if(!maid||!choices(part,before,item).some(c=>c.id===id))return false;
    const inventory=s.inventory.slice();
    if(Number(item.count)===1)inventory.splice(index,1);
    else inventory[index]={...item,count:Number(item.count)-1};
    const position=index>=vacantIndex(s,part)?index+1:index;
    const ornament={part,before,maid:maid.n.name||maid.id,index:position,item:{...item,count:1}};
    return commit(s,changePart(s,part,id,ornament),inventory,save);
  }
  function cancel(s,part,save){
    const entry=active(s,part);
    if(!entry)return false;
    const {before,index,item}=entry;
    const layers=changePart(s,part,headId(part,before),null);
    const inventory=(s.inventory||[]).slice();
    // 旧的暂借记录不能复制行囊中已有的原件，也不能收回已经转交给别人的信物。
    if(item.pieceId&&!Keepsakes.returnable(s,item))
      return commit(s,layers,inventory,save);
    const position=index>vacantIndex(s,part)?index-1:index;
    const stack=sameStack(item,inventory[position])?position:inventory.findIndex(it=>sameStack(item,it));
    if(stack<0)inventory.splice(Math.max(0,position||0),0,{...item,count:1});
    else inventory[stack]={...inventory[stack],count:Number(inventory[stack].count)+1};
    return commit(s,layers,inventory,save);
  }
  // 内测开放直换。按原来的退还顺序放回旧档中借出的饰品，不撤销已穿戴的款式。
  // cancel 会移除已退还的记录，重复读档或回到旬首不再增加件数。
  function releaseHeld(s){
    if(!s?.dressLayers)return;
    const hair=active(s,'hair')?.item.pieceId||s.dressLayers.hairPiece;
    for(const key of Object.keys(heads)){
      // 下架款只还原本部位。「海棠」旧妆和同名上装各在自己的栏位。
      if(!Object.hasOwn(s.dressLayers,key)&&!active(s,key))continue;
      const style=headId(key,s.dressLayers[key]);
      if(Array.isArray(s.inventory)&&active(s,key))cancel(s,key,()=>true);
      s.dressLayers[key]=style;
    }
    if(hair&&Array.isArray(s.inventory))Keepsakes.bindHair(s,hair);
  }
  return {exclusive,available,heads,labels,headId,choices,active,wear,cancel,releaseHeld,ornaments,match,stock,partOf};
})();
