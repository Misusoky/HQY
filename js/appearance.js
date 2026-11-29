/* 主控外观：部件共用画布坐标，按位份校验。存档只保存四个部件的编号。 */
const Appearance=(()=>{
  const dir='assets/appearance/';
  const width=640,height=960;
  const crop={x:213,y:2,size:214};
  const slots=[
    {id:'head',label:'头饰',items:[
      {id:'silver-plum',name:'银梅髻'},
      {id:'gilt-chrysanthemum',name:'鎏金菊髻',minRank:'常在'}
    ]},
    {id:'ears',label:'耳饰',items:[
      {id:'white-pearl',name:'白珠坠'},
      {id:'green-jade',name:'碧玉坠'}
    ]},
    {id:'top',label:'上装',items:[
      {id:'pink-jacket',name:'藕粉绣衫'},
      {id:'red-jacket',name:'绛红绣衫',minRank:'常在'}
    ]},
    {id:'bottom',label:'下装',items:[
      {id:'sage-skirt',name:'浅艾褶裙'},
      {id:'teal-skirt',name:'黛青褶裙',minRank:'常在'}
    ]}
  ];
  const allowed=(item,rank)=>!item.minRank||rankScoreOf(rank)>=rankScoreOf(item.minRank);
  const outfitFor=(p,selection=p.appearance)=>Object.fromEntries(slots.map(({id,items})=>{
    const chosen=items.find(item=>item.id===selection?.[id]&&allowed(item,p.rank));
    return [id,(chosen||items[0]).id];
  }));
  const sync=p=>{
    p.appearance=outfitFor(p);
    delete p.avatar; // 旧档主控头像来自妃嫔池，迁移后只读自己的穿搭
  };
  const itemsByLayer=['bottom','top','head','ears'];
  const imageLoads=new Map();
  function load(id){
    if(!imageLoads.has(id)){
      const task=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=()=>reject(new Error(`未能载入外观：${id}`));
        img.src=dir+id+'.webp';
      }).catch(error=>{imageLoads.delete(id);throw error});
      imageLoads.set(id,task);
    }
    return imageLoads.get(id);
  }
  const preload=()=>Promise.all(slots.flatMap(({items})=>items.map(({id})=>load(id))));
  function paint(outfit,portrait,avatar,stillCurrent=()=>true){
    return Promise.all(['body',...itemsByLayer.map(id=>outfit[id])].map(load)).then(layers=>{
      if(!stillCurrent())return false;
      const ctx=portrait.getContext('2d');
      ctx.clearRect(0,0,width,height);
      for(const img of layers)ctx.drawImage(img,0,0,width,height);
      const square=avatar.getContext('2d');
      square.clearRect(0,0,avatar.width,avatar.height);
      square.drawImage(portrait,crop.x,crop.y,crop.size,crop.size,0,0,avatar.width,avatar.height);
      return true;
    });
  }
  function canvas(w,h){const el=document.createElement('canvas');el.width=w;el.height=h;return el}
  const avatarSize=160;
  const initialAvatar=dir+'default-avatar.webp';
  const keyOf=outfit=>itemsByLayer.map(id=>outfit[id]).join('/');
  let lastAvatar=null;
  function refreshAvatars(p){
    const outfit=outfitFor(p),key=keyOf(outfit);
    if(lastAvatar?.key!==key){
      const avatar=canvas(avatarSize,avatarSize);
      const task=paint(outfit,canvas(width,height),avatar).then(()=>avatar.toDataURL('image/png'));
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
  return {width,height,avatarSize,initialAvatar,slots,allowed,outfitFor,sync,paint,preload,refreshAvatars,avatarHtml};
})();
