/* 主控梳妆：部件共用画布坐标，存档只保存已穿部件的编号。 */
const Appearance=(()=>{
  const dir='assets/appearance/';
  const artVersion='?v=3'; // 换图时和 sw.js 的梳妆图库版本一起更新
  const assetUrl=(id,folder='')=>dir+folder+id+'.webp'+artVersion;
  const width=360,height=960;
  const crop={x:73,y:5,size:214};
  const slots=[
    {id:'head',label:'发饰',items:[
      {id:'silver-plum',name:'银梅髻'},
      {id:'gold-leaf',name:'金叶侧髻',minRank:'常在'},
      {id:'jade-pin',name:'玉簪双环髻'},
      {id:'red-silk',name:'绛罗花髻'},
      {id:'blue-butterfly',name:'青蝶髻'}
    ]},
    {id:'top',label:'上装',items:[
      {id:'pink-jacket',name:'藕粉绣衫'},
      {id:'mauve-jacket',name:'烟紫花衫'},
      {id:'sage-jacket',name:'浅艾银杏衫'},
      {id:'red-jacket',name:'绛红榴花衫',minRank:'常在'},
      {id:'blue-jacket',name:'墨蓝藤纹衫'}
    ]},
    {id:'bottom',label:'下装',items:[
      {id:'sage-skirt',name:'浅艾褶裙'},
      {id:'teal-skirt',name:'黛青褶裙',minRank:'常在'},
      {id:'apricot-skirt',name:'浅杏褶裙'},
      {id:'taupe-skirt',name:'灰褐云纹裙'},
      {id:'wisteria-skirt',name:'藤紫兰纹裙'}
    ]},
    {id:'makeup',label:'妆容',items:[]}
  ];
  const fittingTest=true; // 梳妆试穿期间全套开放；关闭后恢复位份校验
  const allowed=(item,rank)=>fittingTest||!item.minRank||rankScoreOf(rank)>=rankScoreOf(item.minRank);
  const equippedSlots=slots.filter(({items})=>items.length);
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
  return {initialAvatar,slots,allowed,outfitFor,sync,paintPreview,thumbnail,refreshAvatars,avatarHtml};
})();
