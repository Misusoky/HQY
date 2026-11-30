/* 主控梳妆：部件共用画布坐标，存档只保存已穿部件的编号。 */
const Appearance=(()=>{
  const dir='assets/appearance/';
  const artVersion='?v=3'; // 换图时和 sw.js 的梳妆图库版本一起更新
  const assetUrl=(id,folder='')=>dir+folder+id+'.webp'+artVersion;
  const width=360,height=960;
  const crop={x:73,y:5,size:214};
  /* 属性标签：每件至多两个且互不矛盾，互斥对记在这里；新增标签先补互斥表。 */
  const TAG_CONFLICTS={简约:['华丽','秾丽'],素净:['华丽','秾丽'],华丽:['简约','素净'],秾丽:['简约','素净','清新'],清新:['秾丽'],婉约:['英气'],英气:['婉约']};
  const tagsOk=tags=>Array.isArray(tags)&&tags.length>=1&&tags.length<=2&&new Set(tags).size===tags.length&&!(TAG_CONFLICTS[tags[0]]||[]).includes(tags[1]);
  const slots=[
    {id:'head',label:'发饰',items:[
      {id:'silver-plum',name:'银梅髻',tags:['简约','清新'],intro:'疏影横斜，暗香盈鬓',lo:'官女子',hi:'妃'},
      {id:'gold-leaf',name:'金叶侧髻',minRank:'常在',tags:['华丽','典雅'],intro:'鬓边金叶，步月生辉',lo:'常在',hi:'皇后'},
      {id:'jade-pin',name:'玉簪双环髻',tags:['典雅','婉约'],intro:'玉簪绾发，双环映月',lo:'采女',hi:'贵妃'},
      {id:'red-silk',name:'绛罗花髻',tags:['华丽','秾丽'],intro:'绛罗覆鬓，花颜相映',lo:'美人',hi:'皇后'},
      {id:'blue-butterfly',name:'青蝶髻',tags:['灵秀','清新'],intro:'青蝶栖鬓，春风欲动',lo:'官女子',hi:'贵嫔'}
    ]},
    {id:'top',label:'上装',items:[
      {id:'pink-jacket',name:'藕粉绣衫',tags:['婉约','清新'],intro:'藕粉匀衫，绣痕浅映',lo:'官女子',hi:'妃'},
      {id:'mauve-jacket',name:'烟紫花衫',tags:['典雅','婉约'],intro:'烟紫裁衫，花影重重',lo:'答应',hi:'贵妃'},
      {id:'sage-jacket',name:'浅艾银杏衫',tags:['素净','简约'],intro:'浅艾染衣，银杏报秋',lo:'官女子',hi:'贵嫔'},
      {id:'red-jacket',name:'绛红榴花衫',minRank:'常在',tags:['华丽','秾丽'],intro:'榴花照眼，绛色燃春',lo:'常在',hi:'皇后'},
      {id:'blue-jacket',name:'墨蓝藤纹衫',tags:['端庄','典雅'],intro:'墨蓝如夜，藤影萦衣',lo:'才人',hi:'皇贵妃'}
    ]},
    {id:'bottom',label:'下装',items:[
      {id:'sage-skirt',name:'浅艾褶裙',tags:['素净','清新'],intro:'浅艾盈盈，褶裥生风',lo:'官女子',hi:'贵嫔'},
      {id:'teal-skirt',name:'黛青褶裙',minRank:'常在',tags:['端庄','简约'],intro:'黛色凝裙，褶间藏秋',lo:'常在',hi:'皇贵妃'},
      {id:'apricot-skirt',name:'浅杏褶裙',tags:['清新','婉约'],intro:'杏色初匀，风过裙轻',lo:'官女子',hi:'妃'},
      {id:'taupe-skirt',name:'灰褐云纹裙',tags:['素净','端庄'],intro:'云纹织褐，静水无波',lo:'官女子',hi:'妃'},
      {id:'wisteria-skirt',name:'藤紫兰纹裙',tags:['典雅','灵秀'],intro:'藤紫垂垂，兰香袭裾',lo:'答应',hi:'贵妃'}
    ]},
    {id:'makeup',label:'妆容',items:[]}
  ];
  const fittingTest=true; // 梳妆试穿期间全套开放；关闭后恢复位份校验
  const allowed=(item,rank)=>fittingTest||!item.minRank||rankScoreOf(rank)>=rankScoreOf(item.minRank);
  const equippedSlots=slots.filter(({items})=>items.length);
  const gradeOf=t=>(typeof RANK_GRADE!=='undefined'&&RANK_GRADE[t])||t;
  const rangeText=item=>item&&item.lo&&item.hi?gradeOf(item.lo)+'—'+gradeOf(item.hi):'';
  const rankBand=(item,rank)=>{ // over＝位份低于推荐下限（逾矩），under＝高于推荐上限（过素）
    if(!item||!item.lo||!item.hi||typeof rankScoreOf!=='function')return '';
    const rs=rankScoreOf(rank);
    if(rs<rankScoreOf(item.lo))return 'over';
    if(rs>rankScoreOf(item.hi))return 'under';
    return '';
  };
  const outfitMeta=(outfit,rank)=>{ // 定妆评语的输入：各部件标签、简介、推荐位份，与前端算好的逾矩/过素名单
    const items=[],over=[],under=[];
    for(const slot of equippedSlots){
      const item=slot.items.find(i=>i.id===(outfit||{})[slot.id]);
      if(!item)continue;
      items.push({slot:slot.label,name:item.name,tags:item.tags||[],intro:item.intro||'',ranks:rangeText(item)});
      const band=rankBand(item,rank);
      if(band==='over')over.push(item.name);
      else if(band==='under')under.push(item.name);
    }
    return {rank:String(rank||''),items,over,under};
  };
  slots.forEach(({items})=>items.forEach(it=>{ // 登记时自检，不合规当场亮出来
    if(!tagsOk(it.tags))console.warn('外观标签不合规：',it.id,it.tags);
    if(it.intro&&[...it.intro].length>20)console.warn('外观简介超 20 字：',it.id);
    if(it.lo&&it.hi&&rankScoreOf(it.lo)>rankScoreOf(it.hi))console.warn('外观推荐位份区间倒置：',it.id);
  }));
  const outfitFor=(p,selection=p.appearance)=>Object.fromEntries(equippedSlots.map(({id,items})=>{
    const saved=selection?.[id];
    const migrated=id==='head'&&saved==='gilt-chrysanthemum'?'gold-leaf':saved;
    const chosen=items.find(item=>item.id===migrated&&allowed(item,p.rank));
    return [id,(chosen||items[0]).id];
  }));
  const sync=p=>{
    p.appearance=outfitFor(p);
    delete p.avatar; // 旧档主控头像来自妃嫔池，迁移后只读自己的穿搭
  };
  const itemsByLayer=['bottom','top','head'];
  const imageLoads=new Map();
  function load(id){
    if(!imageLoads.has(id)){
      const task=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=()=>reject(new Error(`未能载入外观：${id}`));
        img.src=assetUrl(id);
      }).catch(error=>{imageLoads.delete(id);throw error});
      imageLoads.set(id,task);
    }
    return imageLoads.get(id);
  }
  const thumbnail=id=>assetUrl(id,'thumbs/');
  const loadOutfit=outfit=>Promise.all([outfit.bottom,'body',outfit.top,outfit.head].map(load));
  function drawLayers(ctx,layers){
    for(const img of layers)ctx.drawImage(img,0,0,width,height);
  }
  // 在原像素上轻提衣纹与五官边缘，跳过轮廓的透明像素，避免出现白边。
  function sharpenPreview(ctx){
    const frame=ctx.getImageData(0,0,width,height);
    const pixels=frame.data;
    const source=new Uint8ClampedArray(pixels);
    const row=width*4;
    for(let y=1;y<height-1;y++){
      for(let x=1;x<width-1;x++){
        const i=y*row+x*4;
        if(Math.min(source[i+3],source[i-1],source[i+7],source[i-row+3],source[i+row+3])<250)continue;
        for(let c=i;c<i+3;c++){
          const detail=source[c]-(source[c-4]+source[c+4]+source[c-row]+source[c+row])/4;
          pixels[c]=source[c]+Math.max(-12,Math.min(12,detail*.65));
        }
      }
    }
    ctx.putImageData(frame,0,0);
  }
  async function paintPreview(outfit,portrait,stillCurrent){
    const layers=await loadOutfit(outfit);
    if(!stillCurrent())return false;
    const original=canvas(width,height);
    const ctx=original.getContext('2d',{willReadFrequently:true});
    drawLayers(ctx,layers);
    sharpenPreview(ctx);
    portrait.width=width*2;
    portrait.height=height*2;
    const preview=portrait.getContext('2d');
    preview.imageSmoothingQuality='high';
    preview.drawImage(original,0,0,portrait.width,portrait.height);
    return true;
  }
  function canvas(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
  const avatarSize=160;
  const initialAvatar=assetUrl('default-avatar');
  const keyOf=outfit=>itemsByLayer.map(id=>outfit[id]).join('/');
  let lastAvatar=null;
  function refreshAvatars(p){
    const outfit=outfitFor(p),key=keyOf(outfit);
    if(lastAvatar?.key!==key){
      const avatar=canvas(avatarSize,avatarSize);
      const task=loadOutfit(outfit).then(layers=>{
        const portrait=canvas(width,height);
        drawLayers(portrait.getContext('2d'),layers);
        avatar.getContext('2d').drawImage(portrait,crop.x,crop.y,crop.size,crop.size,0,0,avatarSize,avatarSize);
        return avatar.toDataURL('image/png');
      });
      lastAvatar={key,task,src:''};
    }
    const request=lastAvatar;
    request.task.then(src=>{
      request.src=src;
      if(lastAvatar!==request||p!==state?.protagonist)return;
      document.querySelectorAll('[data-player-avatar]').forEach(img=>{if(img.src!==src)img.src=src});
    }).catch(()=>{if(lastAvatar===request)lastAvatar=null});
  }
  function avatarHtml(p,cls){
    refreshAvatars(p);
    return `<img class="av ${cls||''}" data-player-avatar src="${lastAvatar.src||initialAvatar}" alt="" decoding="async">`;
  }
  return {initialAvatar,slots,allowed,outfitFor,sync,paintPreview,thumbnail,refreshAvatars,avatarHtml,rangeText,rankBand,outfitMeta,tagsOk};
})();
