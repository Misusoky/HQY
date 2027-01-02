/* 固定衣橱词表。制衣只看颜色和风格，旧质地保留作衣名与存档资料。 */
const Wardrobe=(()=>{
  const colors=Object.freeze(['月白','杏粉','蜜杏','灰褐','黛青','松绿','青瓷','烟蓝','藕紫','绛红','烟粉','茶棕']);
  const fabrics=Object.freeze(['棉布','素绢','绫','绸','缎','锦','纱','罗']);
  const styles=Object.freeze(['朴素','婉约','华丽']);
  const historicalStyles=Object.freeze(['朴素','清雅','婉约','端庄','华丽','礼服']);
  const groups={
    top:{
      'wardrobe-014':['霜扣立领袄','月白','端庄','绫','月白立领，襟前三枚素扣。'],
      'wardrobe-031':['藕丝侧带衫','藕紫','朴素','棉布','浅藕色交领，襟侧系素带。'],
      'wardrobe-005':['绯枝交领衫','绛红','婉约','罗','花绣落在襟前，袖缘轻垂。'],
      'wardrobe-007':['桃露玉扣袄','杏粉','端庄','绫','杏粉短袄，玉扣细细排开。'],
      'wardrobe-011':['雁过杏霞衫','杏粉','礼服','锦','双雁过斜襟，袖缘一抹杏红。'],
      'wardrobe-012':['青石布衫','黛青','朴素','棉布','青墨细布，斜襟只系素带。'],
      'wardrobe-017':['梅点绛襟袄','绛红','清雅','绫','立领轻合，襟边数点疏梅。'],
      'wardrobe-019':['杏梢软罗衫','蜜杏','婉约','罗','浅杏软罗，衣前两枝细花。'],
      'wardrobe-022':['梨雪交领衫','杏粉','婉约','罗','杏粉交领，襟边几朵梨花。'],
      'wardrobe-025':['远岫双带衫','烟蓝','朴素','棉布','烟蓝立领，以两根细带收襟。'],
      'wardrobe-028':['釉青如意袄','青瓷','礼服','锦','青瓷立领，襟沿绣浅如意。'],
      'wardrobe-001':['兰瓣绣襟衫','藕紫','礼服','绫','襟沿绣玉兰，袖口压一枝花。'],
      'wardrobe-043':['栗壳布带衫','茶棕','朴素','棉布','茶棕短衫，襟侧只系一根布带。'],
      'wardrobe-045':['山果薄袖衫','茶棕','婉约','罗','袖口轻叠，几颗山楂落在襟前。'],
      'wardrobe-034':['浅石素扣袄','灰褐','朴素','棉布','素扣收襟，窄袖口利落。'],
      'wardrobe-037':['薄霞系带衫','烟粉','朴素','棉布','烟粉素衫，细带斜系。'],
      'wardrobe-040':['藕粉回纹袄','烟粉','端庄','绫','烟粉立领，袖口织细回纹。'],
      haitang:['绛地棠花袄','绛红','端庄','锦','暗金收袖，海棠沿襟而开。'],
      qiushui:['碧罗双鸾衫','松绿','华丽','罗','绿罗覆袖，双鸾藏于金边。'],
      shuangting:['雨瓷薄袖衫','青瓷','清雅','绢','青瓷色浅，薄袖如拢微霜。'],
      zhideng:['栀影斜襟衫','灰褐','端庄','绸','双襟斜合，栀花落在领边。'],
      jiangxue:['梅枝拢袖衫','藕紫','婉约','绫','藕紫拢袖，一枝梅斜上襟前。'],
      fuqu:['新荷垂袖衫','烟粉','婉约','罗','衣袖轻垂，恰似池上新荷。'],
      guiyue:['桂蕊直襟衣','黛青','端庄','缎','黛色直襟，桂花隐约生光。'],
      xuezhu:['雪枝交领衫','月白','朴素','绢','雪色交领，只绣两三枝竹。'],
      yuelan:['烟岚绣杏比甲','烟蓝','清雅','绫','烟蓝比甲，杏枝疏疏点缀。'],
      jiangxiu:['晚岫纱衫','烟粉','清雅','纱','纱襟低垂，淡粉如山间薄雾。'],
      yanshui:['瓷青叠襟衫','青瓷','婉约','罗','衣摆一开，露出淡杏内衫。'],
    },
    skirt:{
      'wardrobe-015':['沙洲芦花裙','蜜杏','清雅','罗','浅杏裙角，芦苇照水。'],
      'wardrobe-032':['兰根细褶裙','松绿','婉约','素绢','松绿细褶，裙底开几枝兰。'],
      'wardrobe-008':['竹露马面裙','黛青','清雅','素绢','黛青裙门绣几竿疏竹。'],
      'wardrobe-013':['松针细褶裙','松绿','清雅','素绢','松绿细褶，裙脚一簇疏枝。'],
      'wardrobe-020':['溪藻细褶裙','灰褐','清雅','素绢','灰褐细褶下露一枝水草。'],
      'wardrobe-023':['蜜色柿蒂裙','蜜杏','端庄','绫','蜜杏裙门，裙角织浅柿蒂。'],
      'wardrobe-029':['潮痕马面裙','烟蓝','端庄','绫','烟蓝长褶，浪纹只留裙脚。'],
      'wardrobe-002':['夜汀玉兰裙','烟蓝','礼服','缎','烟蓝裙门上，一枝玉兰斜开。'],
      'wardrobe-036':['暮紫折花裙','藕紫','端庄','绫','藕紫裙门，暗绣一枝花。'],
      'wardrobe-041':['牡丹锦门裙','烟粉','华丽','缎','褶间透粉，裙门绣牡丹。'],
      'wardrobe-044':['栗色一兰裙','茶棕','清雅','素绢','茶棕细褶里，一枝兰照裙脚。'],
      brocade:['黛地织金裙','黛青','华丽','锦','暗纹铺地，金色海棠绕过裙边。'],
      luan:['杏金暗纹裙','蜜杏','华丽','锦','杏色褶间，鸾纹隐约可见。'],
      'shuangting-skirt':['青釉细褶裙','青瓷','朴素','绫','青灰细褶，走动时漾开微光。'],
      'zhideng-skirt':['松烟绣边裙','松绿','端庄','绸','绿裙垂地，裙脚绣着几枝栀花。'],
      'jiangxue-skirt':['微紫疏花裙','藕紫','清雅','绢','紫色细褶间，疏梅三两枝。'],
      'fuqu-skirt':['荷瓣浅青裙','青瓷','婉约','绢','裙泛淡青，几瓣荷花压住裙脚。'],
      'guiyue-skirt':['茶影暗花裙','茶棕','端庄','绫','茶褐暗花随裙褶时隐时现。'],
      'xuezhu-skirt':['素碧竹影裙','松绿','朴素','绫','素绿细褶，近看才见竹影。'],
      'yuelan-skirt':['雪绢蓝缘裙','月白','清雅','绫','月白裙身，细一道烟蓝压边。'],
      'jiangxiu-skirt':['绛绸密褶裙','绛红','朴素','绸','绛色收在细褶里，不另饰花。'],
      'yanshui-skirt':['杏云素褶裙','杏粉','朴素','绢','杏粉无纹，细褶层层垂下。'],
    },
    full:{
      'wardrobe-030':['银藤垂袖袍','烟蓝','华丽','绫','烟蓝宽袖，银绣藤花低垂。'],
      'wardrobe-004':['春釉绣兰衣','青瓷','端庄','绫','淡青长衣，襟前一枝玉兰。'],
      'wardrobe-006':['白羽叠纱衣','月白','华丽','纱','月白重纱，绣羽随袖垂下。'],
      'wardrobe-009':['松色团花礼衣','松绿','礼服','缎','松绿团花斜襟，裙缘细金。'],
      'wardrobe-010':['霜梢窄袖衣','月白','婉约','绫','窄收薄袖，袖口暗绣一枝。'],
      'wardrobe-016':['宿茶长比甲','灰褐','婉约','罗','灰褐比甲覆月白窄袖。'],
      'wardrobe-018':['银阙云绣礼衣','月白','礼服','缎','银白斜襟，裙缘暗绣浅云。'],
      'wardrobe-021':['黛雨花枝衣','黛青','婉约','绫','细扣沿襟，花枝落在黛裙上。'],
      'wardrobe-024':['莲开青锦衣','青瓷','华丽','锦','浅青长袖，莲花开在衣摆。'],
      'wardrobe-026':['杏雨桃纱衣','杏粉','华丽','纱','杏粉薄纱层叠，轻拢桃枝。'],
      'wardrobe-027':['杏金鹤云袍','蜜杏','礼服','锦','蜜杏长袍，双鹤穿云过襟。'],
      'wardrobe-047':['栗地绣云袍','茶棕','礼服','缎','茶棕直襟，裙边两朵绣云。'],
      'wardrobe-003':['疏花软绢衣','蜜杏','朴素','素绢','浅杏交襟，几朵小花沿裙而下。'],
      'wardrobe-042':['烟霞栖雀袍','烟粉','礼服','缎','烟粉圆领，枝头栖一双雀。'],
      'wardrobe-046':['藤穗斜襟衣','茶棕','华丽','锦','一穗穗藤花沿着斜襟垂下来。'],
      'wardrobe-033':['绛地山茶衣','绛红','礼服','绫','绛红单交领，白袖衬山茶。'],
      'wardrobe-035':['雾褐兰纹罗衣','灰褐','华丽','罗','薄罗叠垂，两枝玉兰照衣。'],
      'wardrobe-038':['沙金对鹤袍','灰褐','礼服','锦','淡金沿襟，两只鹤相对而立。'],
      'wardrobe-039':['紫鸢叠纱衣','藕紫','华丽','纱','袖似叠瓣，鸢尾自裙边开。'],
      xingxue:['春杏叠纱衣','杏粉','清雅','纱','杏纱覆裙，透出一点藕紫。'],
      daishu:['黛金礼衣','黛青','礼服','锦','黛衣配金褐裙，冠礼亦相宜。'],
      yutang:['雨棠水色衣','烟蓝','婉约','纱','粉衫映着水蓝裙，似雨后海棠。'],
      chunjian:['涧碧叠罗衣','青瓷','清雅','罗','青罗叠在裙上，花枝顺褶垂落。'],
      feideng:['绯霞斜披衣','绛红','华丽','绫','绯衫斜披，浅裙映着一抹红。'],
      wuting:['暮汀叠紫纱衣','藕紫','婉约','纱','薄纱覆着深紫裙，轻得像晚雾。'],
    },
  };
  // Short catalog declarations are expanded once into stable, named rows.
  const catalog=Object.freeze(Object.entries(groups).flatMap(([part,entries])=>Object.entries(entries).map(([id,[name,color,style,fabric,description]])=>
    Object.freeze({id,part,name,color,style,fabric:fabric==='绢'?'素绢':fabric,description}))));
  const availableCatalog=Object.freeze(catalog.filter(item=>styles.includes(item.style)));
  const byId=new Map(catalog.map(item=>[item.id,item]));
  const isNew=id=>styles.includes(byId.get(id)?.style);
  // 限定染色沿用原裙裁片，独立于司衣坊配方。
  const dyes={
    jinXia:{source:'wardrobe-041',tint:'#a52836',award:'seal',name:'锦霞牡丹裙',color:'绛红'},
    biShui:{source:'wardrobe-002',tint:'#4baf93',award:'queen',name:'碧水玉兰裙',color:'青瓷'}
  };
  for(const [id,dye] of Object.entries(dyes)){
    byId.set(id,{...byId.get(dye.source),id,color:dye.color,name:dye.name,description:'你在绘卷中获得的限定裙装。'});
  }
  function unlocked(id){
    return Object.hasOwn(dyes,id)&&typeof Achievements!=='undefined'&&Achievements.earned().some(([key])=>key===dyes[id].award);
  }
  const starter=['haitang','brocade'];
  const sewingFee=20;
  const ordering=s=>Array.isArray(s?.wardrobeOrders)?s.wardrobeOrders:[];
  const noMatch='这样的衣服暂时还制不出来';
  const already='已有同款衣裳，请另选衣料或风格。';
  // 限定染色只认当前浏览器。旧档穿着记录、持有列表和制衣订单均不能授予染色。
  function layers(s){
    const saved=s?.dressLayers||{};
    const valid=(part,id,fallback)=>byId.get(id)?.part===part&&(!Object.hasOwn(dyes,id)||unlocked(id))?id:fallback;
    return {top:valid('top',saved.top,starter[0]),skirt:valid('skirt',saved.skirt,starter[1]),full:valid('full',saved.full,null)};
  }
  function restore(s){
    if(!s)return;
    if(Object.hasOwn(dyes,s.dressLayers?.skirt)&&!unlocked(s.dressLayers.skirt))s.dressLayers.skirt=starter[1];
    if(Array.isArray(s.wardrobeOwned))s.wardrobeOwned=s.wardrobeOwned.filter(id=>!Object.hasOwn(dyes,id));
  }
  function owned(s){
    const worn=s?.dressLayers||{};
    return new Set([...starter,...(Array.isArray(s?.wardrobeOwned)?s.wardrobeOwned:[]),
      ...Object.entries(worn).filter(([part,id])=>byId.get(id)?.part===part).map(([,id])=>id)].filter(id=>byId.has(id)&&!Object.hasOwn(dyes,id)));
  }
  const aliases={
    月白:/月白|银白|雪白|白色|白[绫绢绸缎锦罗纱布]|素白/,
    杏粉:/杏粉|粉杏|淡杏/,
    蜜杏:/蜜杏|杏黄|金杏|浅金/,
    灰褐:/灰褐|烟灰|灰棕/,
    黛青:/黛青|青黛|黛蓝|黛黑|玄青|墨青|玄色/,
    松绿:/松绿|松青|墨绿|碧绿|葱绿|豆青/,
    青瓷:/青瓷|浅青|灰青|淡青|水青/,
    烟蓝:/烟蓝|灰蓝|天青|水蓝|浅蓝|淡蓝|月蓝/,
    藕紫:/藕紫|淡紫|灰紫|烟紫|藕荷/,
    绛红:/绛红|绯红|朱红|暗红|赤红/,
    烟粉:/烟粉|藕粉|粉色|浅粉|淡粉|霞色/,
    茶棕:/茶棕|茶褐|栗色|浅棕|栗褐/,
  };
  const fabricRe={棉布:/棉布|细棉/,素绢:/绢/,绫:/绫/,绸:/绸/,缎:/缎/,锦:/锦/,纱:/纱/,罗:/罗/};
  function tagsOf(item){
    if(!item)return null;
    const name=String(item.name||'');
    const color=colors.includes(item.fabricColor)?item.fabricColor:colors.find(c=>aliases[c].test(name));
    const fabric=fabrics.includes(item.fabricTexture)?item.fabricTexture:
      ['锦','缎','纱','罗','绫','绸','素绢','棉布'].find(t=>fabricRe[t].test(name));
    return color?{color,fabric:fabric||''}:null;
  }
  function match(s,item,style){
    const tag=tagsOf(item);
    const matches=tag&&styles.includes(style)?availableCatalog.filter(row=>row.color===tag.color&&row.style===style):[];
    if(!matches.length)return {code:'no',message:noMatch};
    const known=owned(s),reserved=new Set(ordering(s).map(order=>order?.id));
    const recipe=matches.find(row=>!known.has(row.id)&&!reserved.has(row.id));
    if(recipe)return {code:'ok',recipe};
    if(matches.some(row=>!known.has(row.id)&&reserved.has(row.id)))
      return {code:'pending',message:'这样的衣裳正在做，下旬会送来。'};
    return {code:'owned',message:already};
  }
  function allowance(s){
    const wardrobe=owned(s), options=availableCatalog.filter(c=>!wardrobe.has(c.id));
    if(!options.length)return null;
    const month=Math.max(1,Number(s?.time?.month)||1);
    const offset=(Math.max(1,Number(s?.time?.year)||1)-1)*12+month-1;
    const item=options[offset%options.length];
    return {name:item.color+item.fabric+'一匹',count:1,unit:'匹',kind:'布料',bag:'fabric',
      fabricColor:item.color,fabricTexture:item.fabric,note:'本月份例',src:'内务府',usable:false,pawnable:true};
  }
  function settle(s,item,style,save){
    const i=s?.inventory?.indexOf(item)??-1;
    const count=Number(item?.count)||0;
    if(i<0||count<1)return {code:'stale',message:'这匹衣料已不在囊中'};
    const result=match(s,item,style);
    if(result.code!=='ok')return result;
    const silver=s.protagonist?.silver;
    if(!Number.isFinite(Number(silver))||Number(silver)<sewingFee)
      return {code:'silver',message:'制衣需要二十两银子，手头的银两不够。'};
    const before=s.inventory, old=s.wardrobeOrders;
    s.protagonist.silver=Number(silver)-sewingFee;
    s.inventory=before.slice();
    if(count===1)s.inventory.splice(i,1);
    else s.inventory[i]={...item,count:count-1};
    s.wardrobeOrders=[...ordering(s),{id:result.recipe.id,due:(Number(s.turn)||0)+1}];
    let saved=false;
    try{saved=save()}catch{}
    if(!saved){
      s.inventory=before;
      s.protagonist.silver=silver;
      if(old===undefined)delete s.wardrobeOrders;else s.wardrobeOrders=old;
      return {code:'save',message:'未能存档，衣料和银两都未扣。'};
    }
    return result;
  }
  function deliver(s){
    const orders=ordering(s);
    if(!orders.length)return [];
    const known=owned(s),later=[],delivered=[];
    for(const order of orders){
      const garment=byId.get(order?.id);
      if(!garment||Object.hasOwn(dyes,garment.id)||!Number.isSafeInteger(order.due)||order.due<1||known.has(garment.id))continue;
      if(order.due>(Number(s.turn)||0)){later.push(order);continue;}
      known.add(garment.id);delivered.push(garment);
    }
    if(later.length)s.wardrobeOrders=later;else delete s.wardrobeOrders;
    if(delivered.length)s.wardrobeOwned=[...known];
    if(typeof Achievements!=='undefined'&&delivered.length)Achievements.record(s,'tailor',{
      parts:new Set([...known].filter(id=>!starter.includes(id)).map(id=>byId.get(id)?.part)),
      gala:delivered.some(g=>g.style==='礼服'||g.style==='华丽')
    });
    return delivered;
  }
  // 人物档案的喜好词与衣橱标签分开写，仅在相近的颜色／风格上对应。
  const preferredColors={
    胭脂红:['烟粉','绛红'],月白:['月白'],黛青:['黛青'],浅紫:['藕紫'],竹青:['青瓷','松绿'],
    杏黄:['蜜杏'],赭红:['茶棕','绛红'],烟灰:['灰褐'],藕粉:['杏粉','烟粉'],靛蓝:['烟蓝','黛青'],
    石榴红:['绛红'],松花绿:['松绿','青瓷']
  };
  const preferredStyles={
    素净:['朴素'],疏朗:['清雅','朴素'],华贵:['华丽','礼服'],端正:['端庄','朴素'],古朴:['朴素'],
    灵动:['婉约'],温润:['婉约','清雅'],明快:['清雅','婉约'],典雅:['端庄','礼服','华丽']
  };
  const festivalStyles={yuandan:['华丽'],duanwu:['婉约'],qixi:['婉约'],zhongqiu:['华丽'],chuxi:['华丽']};
  const historicalFestivalStyles={yuandan:['礼服','端庄'],duanwu:['清雅','端庄'],qixi:['清雅'],zhongqiu:['礼服','端庄'],chuxi:['礼服','端庄']};
  function worn(s){
    const {full,top,skirt}=layers(s);
    return (full?[full]:[top,skirt]).map(id=>byId.get(id));
  }
  function visitLook(s,tastes){
    const rows=worn(s);
    const color=preferredColors[tastes?.color]||[],style=preferredStyles[tastes?.style]||[];
    // 两件穿搭、两项喜好都对上，也只取一项，优先说她真看见的颜色。
    const colored=rows.find(row=>color.includes(row.color));
    if(colored)return {part:colored.part,preference:{id:'color',value:tastes.color},line:'你这'+({skirt:'条裙子',top:'件上衣',full:'身衣裳'}[colored.part])+'，'+colored.color+'选得真好。'};
    const styled=rows.find(row=>style.includes(row.style));
    return styled?{part:styled.part,preference:{id:'style',value:tastes.style},line:'你这'+(styled.part==='skirt'?'条裙子':'身衣裳')+'，样式'+tastes.style+'，很合我眼缘。'}:null;
  }
  function feastLook(s,fest){
    const allowed=festivalStyles[fest?.id];
    if(!allowed)return null;
    const main=worn(s)[0];
    return {allowed,fits:allowed.includes(main.style)||historicalFestivalStyles[fest.id].includes(main.style),style:main.style};
  }
  function rememberFeastLook(s,fest,serial){
    // 入席时锁定，不能读档换衣后补领，也不追认上线前参加过的宴。
    if(feastLook(s,fest)?.fits)s.wardrobeFeastAttire={serial,fest:fest.id};
    else delete s.wardrobeFeastAttire;
  }
  function feastLookPending(s,serial){
    return !!s&&s.lastFestSerial===serial&&s.wardrobeFeastAttire?.serial===serial;
  }
  function settleFeastLook(s,serial){
    if(!feastLookPending(s,serial))return 0;
    delete s.wardrobeFeastAttire;
    const at=s.protagonist.attributes??={};
    const before=Number(at['忌惮'])||0;
    const after=Math.min(100,before+1);
    const gain=Math.max(0,after-before);
    if(gain)at['忌惮']=after;
    return gain;
  }
  let source, fabricItem=null, selectedStyle='', notice='';
  function open(){
    if(!state?.protagonist||phase!=='FOCUS_SELECT'){toast('请先结束当前应对');return}
    source=state;fabricItem=null;selectedStyle='';notice='';UI.openSheet('司衣坊');
  }
  function getView(){
    if(source!==state||!state)return '<div class="sheet-note">请从内务府重新打开司衣坊。</div>';
    const rows=state.inventory.map((item,i)=>({item,i})).filter(({item})=>item.bag==='fabric'&&Number(item.count)>0);
    const viable=fabricItem&&rows.some(x=>x.item===fabricItem)&&tagsOf(fabricItem);
    const buttons=rows.map(({item,i})=>{
      const tags=tagsOf(item);
      return `<button class="itemrow" type="button" onclick="Wardrobe.selectFabric(${i})" aria-pressed="${item===fabricItem}" ${tags?'':'disabled'}><span>${esc(item.name)} ×${esc(item.count)}</span><span class="cnt">${tags?esc(tags.color):'颜色未明'}</span></button>`;
    }).join('');
    return `<div class="wardrobe-tailor"><div class="sec"><div class="sec-cap">选衣料</div>${buttons||'<div class="sheet-note">行囊里还没有衣料，可从月份例领取。</div>'}</div>
      <div class="sec"><div class="sec-cap">选风格</div><div class="wardrobe-styles">${styles.map((s,i)=>`<button type="button" class="btn btn-line" onclick="Wardrobe.selectStyle(${i})" aria-pressed="${s===selectedStyle}">${s}</button>`).join('')}</div></div>
      <p class="sheet-note">每件耗衣料 1 匹、银两 20 两，下旬旬首送达。</p>
      ${ordering(state).length?'<p class="sheet-note">正在制衣：'+ordering(state).length+' 件</p>':''}
      <p class="wardrobe-notice" role="status">${esc(notice)}</p><button type="button" class="btn btn-primary" onclick="Wardrobe.sew()" ${viable&&selectedStyle?'':'disabled'}>制衣 · 20 两</button></div>`;
  }
  function repaint(){UI.renderSheet('司衣坊',null,true)}
  function selectFabric(i){
    const item=source===state&&state?.inventory?.[i];
    if(!item||item.bag!=='fabric'||!tagsOf(item)||!(Number(item.count)>0))return;
    fabricItem=item;notice='';repaint();
  }
  function selectStyle(i){
    if(source!==state||!styles[i])return;
    selectedStyle=styles[i];notice='';repaint();
  }
  function sew(){
    if(source!==state||phase!=='FOCUS_SELECT'||!fabricItem||!selectedStyle)return;
    const result=settle(state,fabricItem,selectedStyle,persistCurrent);
    notice=result.message||'已接单（耗衣料 1 匹、20 两），下旬旬首送达。';
    if(result.code==='ok'){fabricItem=null;syncActionState();UI.updateStatusbar();}
    repaint();
  }
  return {layers,restore,dyes,unlocked,colors,fabrics,styles,historicalStyles,catalog,availableCatalog,isNew,byId,owned,tagsOf,match,allowance,settle,deliver,worn,visitLook,feastLook,rememberFeastLook,feastLookPending,settleFeastLook,open,getView,selectFabric,selectStyle,sew};
})();
