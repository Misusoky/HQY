/* 发妆和首饰目录。普通款可自行梳妆，专属款按实物核对。 */
const Dressing=(()=>{
  const heads={hair:FitPortraits.names('hair'),makeup:FitPortraits.names('makeup')};
  const exclusive=new Map(Object.values(RANK_GIFTS).map(g=>[g.hair,g]));
  for(const [id,gift] of exclusive)heads.hair[id]=gift.style;
  function available(s,id){
    const gift=exclusive.get(id);
    return !gift||!!s?.inventory?.some(it=>rankGiftOf(it)===gift&&dressingAllowed(it,'hair',s));
  }
  const labels={hair:'发型',makeup:'妆容'};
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
  // 市集每种首饰都有对应的原稿。其他实物按人物和物件编号固定推荐，不消耗游戏随机数。
  const pairs=['chunxing','jinling','zhuyu','fengshou','taoniang','tinglan','chunmian','diemeng','yuepo','dansha',
    'tianxiang','hongmei','guimi','shuying','qinghe','xinghe','guiyan','tengyan','biyi','zhaodian',
    'taoniang','zhaodian','shuying','tinglan'];
  function recommend(part,item,maidId){
    if(!Object.hasOwn(heads,part)||partOf(item)!==part||typeof maidId!=='string')return '';
    const fixed=rankGiftOf(item);
    if(fixed)return fixed.hair;
    const i=ornaments.indexOf(byName.get(item.name));
    if(i>=0)return pairs[i];
    const ids=Object.keys(heads[part]).filter(k=>k!=='original'&&!exclusive.has(k));
    return ids[marketHash([maidId,item.name,item.pieceId||item.uid].join('|'))%ids.length];
  }
  return {exclusive,available,heads,labels,headId,recommend,ornaments,match,stock,partOf};
})();
