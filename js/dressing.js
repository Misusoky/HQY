/* 发型、妆容各保管一件原物。衣装仍按三层独立试穿。 */
const Dressing=(()=>{
  const heads={
    hair:{...FitPortraits.names('hair'),wanji:'低盘髻',shuanghuan:'双鬟髻',yunji:'叠云髻'},
    makeup:{...FitPortraits.names('makeup'),xingxia:'杏霞',haitang:'海棠',dianjiang:'点绛'}
  };
  const labels={hair:'发型',makeup:'妆容'};
  const keywords={
    hair:{
      tinglan:'白玉兰、玉簪、素白花枝、侧挽、清雅',
      taoniang:'桃花、粉绢花、垂带、双环半披发、娇俏',
      shuying:'点翠、蓝绿羽翎、银丝步摇、偏髻、清冷',
      zhaodian:'赤金、双凤、红宝石、金冠、华贵礼髻',
      yuepo:'珍珠、银桂、珠链、对称云鬓、月白端丽',
      fengshou:'赤缎、金箍、琥珀、束辫、高髻、飒爽',
      wanji:'素银、木簪、单簪、低盘、素净家常',
      shuanghuan:'小金花、成对宫花、双鬟、轻巧活泼',
      yunji:'碧玉、如意簪、金梳、高盘叠髻、端庄'
    },
    makeup:{
      tinglan:'白玉、玉兰、清润、柔棕长睫、淡豆沙唇',
      taoniang:'桃花、粉晶、暖粉、桃色眼尾、蜜桃水光唇',
      shuying:'墨玉、点翠、青黛、上挑眼线、泪痣、冷梅色',
      zhaodian:'赤金、凤纹、朱砂花钿、柔金眼影、正红唇、明艳',
      yuepo:'珍珠、月白、银、冷粉、眼下珠光、轻盈',
      fengshou:'琥珀、枫叶、赤缎、暖棕、陶红唇、明快',
      xingxia:'杏花、蜜蜡、浅金、杏橘薄晕、温柔日常',
      haitang:'海棠、珊瑚、蔷薇、玫红胭脂、双颊绯红',
      dianjiang:'红玛瑙、石榴、中庭小花钿、深绛唇、古典'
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
