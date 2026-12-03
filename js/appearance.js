/* 主控梳妆：部件共用画布坐标，存档只保存已穿部件的编号。 */
const Appearance=(()=>{
  const dir='assets/appearance/';
  const artVersion='?v=20'; // 换图时和 sw.js 的梳妆图库版本一起更新
  const assetUrl=(id,folder='')=>dir+folder+id+'.webp'+artVersion;
  const width=360,height=960;
  const crop={x:73,y:5,size:214};
  /* 属性标签：每件至多两个且互不矛盾，互斥对记在这里；新增标签先补互斥表。 */
  const TAGS=['简约','素净','典雅','端庄','华丽','秾丽','清新','灵秀','婉约','英气'];
  const TAG_CONFLICTS={简约:['华丽','秾丽'],素净:['华丽','秾丽'],华丽:['简约','素净'],秾丽:['简约','素净','清新'],清新:['秾丽'],婉约:['英气'],英气:['婉约']};
  const tagsOk=tags=>Array.isArray(tags)&&tags.length>=1&&tags.length<=2&&new Set(tags).size===tags.length&&!(TAG_CONFLICTS[tags[0]]||[]).includes(tags[1]);
  /* 衣饰登记在 assets/appearance/wardrobe.js（WARDROBE_ITEMS），此处只按部位归栏。 */
  const SLOT_DEFS=[{id:'head',label:'发饰'},{id:'top',label:'上装'},{id:'bottom',label:'下装'},{id:'makeup',label:'妆容'}];
  const allItems=()=> (typeof WARDROBE_ITEMS!=='undefined'?WARDROBE_ITEMS:[]);
  const slots=SLOT_DEFS.map(({id,label})=>({id,label,items:allItems().filter(it=>it.slot===id)}));
  const byId=id=>allItems().find(it=>it.id===id)||null;
  /* 衣柜所有权：开局自带三件，其余由尚衣局制衣获得；存档只存部件编号。 */
  const STARTERS=['jade-pin','pink-jacket','apricot-skirt'];
  const ensureWardrobe=p=>{
    if(!p)return [];
    if(!Array.isArray(p.wardrobe))p.wardrobe=STARTERS.slice();
    p.wardrobe=[...new Set(p.wardrobe.filter(id=>byId(id)))];
    for(const id of STARTERS)if(!p.wardrobe.includes(id))p.wardrobe.push(id);
    return p.wardrobe;
  };
  const owned=(p,id)=>ensureWardrobe(p).includes(id);
  const tailorCandidates=p=>allItems().filter(item=>(item.slot==='top'||item.slot==='bottom')&&!owned(p,item.id));
  const grant=(p,id)=>{if(p&&byId(id)&&!owned(p,id))p.wardrobe.push(id);return p?p.wardrobe:[]};
  const allowed=(item,p)=>!!item&&owned(p,item.id)&&(!item.minRank||rankScoreOf(p&&p.rank)>=rankScoreOf(item.minRank));
  const hairTier=item=>{
    if(!item||item.slot!=='head'||typeof HAIR_TIERS==='undefined')return null;
    return HAIR_TIERS[item.hairTier]||null;
  };
  const hairTierReady=(item,p)=>{const t=hairTier(item);return !!(t&&p&&rankScoreOf(p.rank)>=rankScoreOf(t.rank))};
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
  const outfitMeta=(outfit,rank)=>{ // 整衣评语的输入：各部件标签、简介、推荐位份，与前端算好的逾矩/过素名单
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
  const outfitDetails=(p,outfit)=>{
    const pieces=['top','bottom'].map(slot=>byId(outfit?.[slot])).filter(Boolean).map(item=>({
      ...item,
      color:p.wardrobeFabrics?.[item.id]?.color||item.color,
      texture:p.wardrobeFabrics?.[item.id]?.texture||''
    }));
    if(!pieces.length)return [];
    const vivid=pieces.filter(it=>it.tags.some(tag=>tag==='华丽'||tag==='秾丽'));
    const gentle=pieces.filter(it=>it.tags.some(tag=>['简约','素净','清新','婉约'].includes(tag)));
    const colorPiece=(vivid.length?vivid:gentle.length?gentle:pieces)[0];
    const colorLabel=vivid.length?'配色明丽':gentle.length?'配色素雅':'配色端雅';
    const detail=[{kind:'color',label:colorLabel,name:colorPiece.name,color:colorPiece.color,bonus:vivid.length===2||gentle.length===2?2:1}];
    const patterns=pieces.filter(it=>/绣|纹|织|双鹊|牡丹|锦/.test(it.name+' '+it.intro+' '+it.texture));
    if(patterns.length){
      const ornate=patterns.find(it=>/织金|补服|双鹊|牡丹|锦/.test(it.name+' '+it.intro+' '+it.texture));
      detail.push({kind:'detail',label:ornate?'纹样考究':'绣纹细致',name:(ornate||patterns[0]).name,bonus:ornate||patterns.length===2?2:1});
    }
    return detail;
  };
  allItems().forEach(it=>{ // 登记时自检，不合规当场亮出来
    if(!SLOT_DEFS.some(s=>s.id===it.slot))console.warn('外观部位未知：',it.id,it.slot);
    if(!tagsOk(it.tags))console.warn('外观标签不合规：',it.id,it.tags);
    if(it.intro&&[...it.intro].length>20)console.warn('外观简介超 20 字：',it.id);
    if(!it.color)console.warn('外观缺颜色：',it.id);
    if(it.lo&&it.hi&&rankScoreOf(it.lo)>rankScoreOf(it.hi))console.warn('外观推荐位份区间倒置：',it.id);
  });
  const outfitFor=(p,selection=p.appearance)=>Object.fromEntries(equippedSlots.map(({id,items})=>{
    const saved=selection?.[id];
    const migrated=id==='head'&&saved==='gilt-chrysanthemum'?'gold-leaf':saved;
    const chosen=items.find(item=>item.id===migrated&&allowed(item,p));
    const fallback=items.find(item=>allowed(item,p))||items[0]; // 回落到衣柜里第一件符合位份的部件
    return [id,(chosen||fallback).id];
  }));
  const sync=p=>{
    ensureWardrobe(p);
    p.appearance=outfitFor(p);
    if(p.wardrobeFabrics){
      for(const id of Object.keys(p.wardrobeFabrics))if(!byId(id))delete p.wardrobeFabrics[id];
    }
    delete p.avatar; // 旧档主控头像来自妃嫔池，迁移后只读自己的穿搭
  };
  const itemsByLayer=['bottom','top','head'];
  const isCompleteOutfit=outfit=>itemsByLayer.every(slot=>outfit[slot]);
  const imageLoads=new Map();
  function load(id){
    if(!imageLoads.has(id)){
      const task=new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=()=>reject(new Error(`未能载入外观：${id}`));
        img.src=id==='ivory-base'?dir+'ivory-base.png'+artVersion:assetUrl(id);
      }).catch(error=>{imageLoads.delete(id);throw error});
      imageLoads.set(id,task);
    }
    return imageLoads.get(id);
  }
  const thumbnail=id=>assetUrl(id,'thumbs/');
  const loadOutfit=outfit=>Promise.all(['ivory-base',...itemsByLayer.map(slot=>outfit[slot])].map(id=>id?load(id):null));
  function drawLayers(ctx,[body,bottom,top,head]){
    ctx.drawImage(body,0,0,width,height);
    if(bottom){
      ctx.drawImage(bottom,0,0,width,height);
      // 裙摆在双手后方。取底图两侧的手与前臂，再由上衣袖口盖住腕部。
      const handY=390,handHeight=160;
      for(const [x,w] of [[0,102],[259,101]]){
        ctx.drawImage(body,x,handY,w,handHeight,x,handY,w,handHeight);
      }
    }
    if(top)ctx.drawImage(top,0,0,width,height);
    if(head)ctx.drawImage(head,0,0,width,height);
  }
  // 在部件原尺寸上增强线条与衣纹。透明轮廓和极轻的色差不作锐化。
  function sharpenPreview(ctx){
    const frame=ctx.getImageData(0,0,width,height);
    const pixels=frame.data;
    const source=new Uint8ClampedArray(pixels);
    const row=width*4;
    for(let y=2;y<height-2;y++){
      for(let x=2;x<width-2;x++){
        const i=y*row+x*4;
        if(Math.min(source[i+3],source[i-5],source[i+11],source[i-2*row+3],source[i+2*row+3],
          source[i-1],source[i+7],source[i-row+3],source[i+row+3])<250)continue;
        for(let c=i;c<i+3;c++){
          const near=(source[c-4]+source[c+4]+source[c-row]+source[c+row])/4;
          const far=(source[c-8]+source[c+8]+source[c-2*row]+source[c+2*row])/4;
          const detail=(source[c]-near)*.8+(source[c]-far)*.45;
          const lift=Math.sign(detail)*Math.min(20,Math.max(0,Math.abs(detail)-.8));
          pixels[c]=source[c]+lift;
        }
      }
    }
    ctx.putImageData(frame,0,0);
  }
  let lastPreview;
  async function paintPreview(outfit,portrait,stillCurrent){
    const layers=await loadOutfit(outfit);
    if(!stillCurrent())return false;
    const key=keyOf(outfit);
    if(lastPreview?.key!==key){
      const original=canvas(width,height);
      const ctx=original.getContext('2d',{willReadFrequently:true});
      drawLayers(ctx,layers);
      sharpenPreview(ctx);
      lastPreview={key,original};
    }
    const {original}=lastPreview;
    // 按画框内实际可见的立绘尺寸和屏幕像素密度输出，避免先放大再被浏览器缩一遍。
    const fit=Math.min(portrait.clientWidth/width,portrait.clientHeight/height);
    const units=Math.max(1,Math.min(360,Math.ceil(fit*120*(window.devicePixelRatio||1))));
    portrait.width=units*3;
    portrait.height=units*8;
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
  return {initialAvatar,slots,allItems,byId,owned,tailorCandidates,grant,TAGS,allowed,hairTier,hairTierReady,outfitFor,isCompleteOutfit,sync,paintPreview,thumbnail,refreshAvatars,avatarHtml,rangeText,outfitMeta,outfitDetails,tagsOk};
})();
