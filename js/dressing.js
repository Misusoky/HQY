/* 发型、妆容各保管一件原物。衣装仍按三层独立试穿。 */
const Dressing=(()=>{
  const heads={
    hair:{...FitPortraits.names('hair'),wanji:'低盘髻',shuanghuan:'双鬟髻',yunji:'叠云髻'},
    makeup:{...FitPortraits.names('makeup'),xingxia:'杏霞',haitang:'海棠',dianjiang:'点绛'}
  };
  const labels={hair:'发型',makeup:'妆容'};
  const keywords={
    hair:{
      tinglan:'白玉兰、辛夷、白玉簪、羊脂玉、素白花枝、斜插、侧挽低髻、玉滴耳坠、清雅',
      taoniang:'桃花、桃枝、粉绢花、粉晶、丝带、垂绦、双环、半披长发、娇俏',
      shuying:'点翠、孔雀翎、羽毛、孔雀蓝、蓝绿、银丝步摇、珠穗、偏高髻、清冷',
      zhaodian:'赤金、双凤、凤凰、凤纹、红宝石、金冠、对称垂珠、礼髻、华贵、庄严',
      yuepo:'珍珠、东珠、银桂、银花、珠链、珍珠发箍、月白、对称云鬓、端丽',
      fengshou:'赤缎、红绳、发带、琥珀、金箍、横簪、束辫、高髻、利落、飒爽',
      wanji:'素银、素簪、木簪、乌木、单簪、素面、低盘、家常、简净',
      shuanghuan:'小金花、成对宫花、绒花、花朵、双簪、双鬟、小巧、活泼、轻盈',
      yunji:'碧玉、翡翠、如意簪、如意纹、金梳、青绿、叠云、高盘髻、端庄',
      zhuyu:'竹叶、竹节、青竹、银叶簪、青玉、缠枝银丝、水滴、编辫盘髻、素雅、书卷气',
      hongmei:'红梅、梅枝、腊梅、落雪、石榴石、深红、斜簪、偏髻、慵懒、疏朗',
      diemeng:'蝴蝶、双蝶、银蝶、掐丝、紫晶、琉璃、淡紫、珠串流苏、双环高髻、灵动',
      tianxiang:'牡丹、芍药、重瓣宫花、赤金缠枝、金叶、米珠、红宝石、步摇、云髻、富丽',
      qinghe:'莲花、荷花、芙蕖、莲瓣、白玉冠、贝母、素色横簪、半披长发、清逸',
      jinling:'金铃、铃铛、绿松石、红珊瑚、金线、额链、编发、双低髻、西域、明快',
      xinghe:'星辰、星芒、蓝宝石、青金石、靛蓝、银丝、长流苏、横髻、两把头、雍容',
      guimi:'桂花、金桂、黄绢花、杏黄、系带、绸结、琥珀珠、高绾圆髻、闲适、俏皮'
    },
    makeup:{
      tinglan:'白玉、羊脂玉、玉兰、素面、清润、细平眉、柔棕长睫、薄粉、淡豆沙唇',
      taoniang:'桃花、桃枝、粉晶、粉绢、暖粉、圆杏眼、桃色眼尾、蜜桃水光唇、甜美',
      shuying:'墨玉、点翠、孔雀翎、青黛、细长眉、上挑眼线、泪痣、冷梅唇、清冷',
      zhaodian:'赤金、凤凰、凤纹、红宝石、朱砂花钿、柔金眼影、正红唇、明艳、端庄',
      yuepo:'珍珠、东珠、银桂、月白、素银、冷粉、眼下双珠、细银眼线、粉莓唇、清透',
      fengshou:'琥珀、枫叶、枫红、赤缎、红绳、暖棕眼尾、浅雀斑、陶红唇、明快',
      xingxia:'杏花、蜜蜡、黄玉、浅金、杏橘薄晕、暖杏唇、淡妆、温柔、日常',
      haitang:'海棠、红珊瑚、蔷薇、玫瑰、玫红胭脂、双颊绯红、花瓣唇、娇艳',
      dianjiang:'红玛瑙、石榴、朱砂、绛红、眉间小花钿、深绛唇、古典、沉静',
      zhuyu:'青竹、竹叶、银叶、青玉、碧玉、温润无瑕、茶棕上挑眼线、清淡颊色、水润茶粉唇、素雅',
      hongmei:'红梅、梅花、落雪、石榴石、酒红眼尾、单侧梅花面靥、薄红鼻尖、樱红晕唇、冷艳',
      diemeng:'蝴蝶、银蝶、紫晶、琉璃、藤紫、蝶翼眼线、长翘睫、眼下碎光、藕粉亮唇、轻灵',
      tianxiang:'牡丹、芍药、赤金缠枝、金叶、金箔花钿、眉心金花、浓密长睫、玫色颊、红釉唇、华美',
      qinghe:'莲花、芙蕖、荷叶、白玉、贝母、藕粉、杏眼、细扇长睫、芙蓉颊、浅粉水光唇、清甜',
      jinling:'金铃、绿松石、珊瑚、金线、西域、描金眼尾、鼻梁雀斑、杏橘颊、朱橘唇、明快',
      xinghe:'星辰、星芒、蓝宝石、青金石、银丝、靛蓝眼线、银白珠光、眼尾星钿、桑葚唇、清冽',
      guimi:'桂花、金桂、琥珀、蜜糖、杏黄、弯月眉、成束翘睫、梨涡、蜜杏唇、含笑'
    }
  };
  function headId(part,id){
    return typeof id==='string'&&Object.hasOwn(heads[part],id)?id:'original';
  }
  function choices(part,worn){
    if(!Object.hasOwn(heads,part))return [];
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
    return !item.crafted&&it?.name===item.name&&Number(it.count)>0&&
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
    if(index<0||active(s,part)||!dressingAllowed(item)||!Object.hasOwn(heads,part))return false;
    const maid=activePersonalMaids(s).find(row=>row.id===maidId);
    const before=headId(part,s.dressLayers?.[part]);
    if(!maid||!choices(part,before).some(c=>c.id===id))return false;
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
    const position=index>vacantIndex(s,part)?index-1:index;
    const stack=sameStack(item,inventory[position])?position:inventory.findIndex(it=>sameStack(item,it));
    if(stack<0)inventory.splice(Math.max(0,position||0),0,{...item,count:1});
    else inventory[stack]={...inventory[stack],count:Number(inventory[stack].count)+1};
    return commit(s,layers,inventory,save);
  }
  return {heads,labels,headId,choices,active,wear,cancel};
})();
