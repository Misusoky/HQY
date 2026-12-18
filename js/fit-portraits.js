/* 同一张试妆图分两次使用：发髻、耳饰与披发在外，眉眼唇颊在内。
   每款只下载一份原画。投影到衣橱坐标后保留 3 倍采样，近景不经全身缩略图。 */
const FitPortraits=(()=>{
  // 发式名、妆名、原画面部中线、眼线及下巴高度（原稿 1122 × 1402）。
  const styles={
    tinglan:  ['玉兰髻','汀兰',566,630,966],
    taoniang: ['桃枝鬟','桃酿',564,626,960],
    shuying:  ['翠羽髻','疏影',566,629,966],
    zhaodian: ['双凤髻','照殿',566,623,956],
    yuepo:    ['珠桂髻','月魄',566,629,966],
    fengshou: ['束锦辫','枫狩',566,626,963]
  };
  const has=id=>Object.hasOwn(styles,id);
  const names=part=>Object.fromEntries(Object.entries(styles).map(([id,row])=>[id,row[part==='hair'?0:1]]));
  const density=3,left=388,width=260,height=360;
  const paper=new WeakMap();
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  function sheet(){
    const c=document.createElement('canvas');
    c.width=width*density;c.height=height*density;
    return c;
  }
  // 归一后眼睛在 y=195、颏尖在 y=275。只在头部轮廓外消去绢底，
  // 保护面部、金饰与珠光。绸带和半披发可延至肩部，衣领交给衣片遮挡。
  function project(id,image){
    if(paper.has(image))return paper.get(image);
    const [,,cx,eye,chin]=styles[id],sx=.238,sy=80/(chin-eye);
    const c=sheet(),g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingQuality='high';
    g.drawImage(image,(518-left-cx*sx)*density,(195-eye*sy)*density,
      image.naturalWidth*sx*density,image.naturalHeight*sy*density);
    const raw=g.getImageData(0,0,c.width,c.height),p=raw.data;
    // 桃枝鬟原稿从颈侧到披肩的发束依次长约 7 至 36 行，只取绣领以上的部分。
    const tail=id==='taoniang'?p.slice(4*277*density*c.width,4*314*density*c.width):null;
    for(let row=0,i=0;row<c.height;row++){
      const y=row/density;
      for(let col=0;col<c.width;col++,i+=4){
        if(!p[i+3])continue;
        const x=left+col/density,d=Math.abs(x-518);
        if(y>=277&&!(y<280&&d<33)){
          if(tail&&d>=32){
            // 沿发丝方向延伸到新衣肩线下，不把原画两侧的衣袖带过去。
            const spread=smooth((d-40)/38),dy=row-277*density;
            const sy=Math.floor(dy*(.08+.35*spread));
            const sx=col-Math.round(Math.sign(x-518)*dy*.19*spread);
            const j=4*(sy*c.width+sx);
            p[i]=tail[j];p[i+1]=tail[j+1];p[i+2]=tail[j+2];p[i+3]=tail[j+3];
          }else if(!(id==='fengshou'&&x>582&&y<300)){
            if(d<55||y>288){p[i+3]=0;continue}
            p[i+3]*=1-smooth((y-277)/11);
          }
        }
        if(y>112&&d<=(y<230?51:Math.max(31,Math.min(45-(y-230)*.38,39-(y-245)*.65))))continue;
        // 绢底的最暗处在纸角。用色差区分浅色花瓣、珍珠和绢底。
        const r=p[i],b=p[i+2],green=p[i+1];
        const background=smooth((r-199)/30)*smooth((green-177)/29)*smooth((b-157)/25)
          *(1-smooth((Math.abs(r-b-40)-12)/11))*(1-smooth((r-green-25)/9));
        if(id==='tinglan'&&x>594&&y>170&&y<205){
          const petal=Math.min(((x-609)/12)**2+((y-185)/10)**2,((x-620)/7)**2+((y-197)/5)**2);
          p[i+3]*=1-background*smooth((petal-.76)/.35);
          continue;
        }
        p[i+3]*=1-background;
      }
    }
    g.putImageData(raw,0,0);
    paper.set(image,c);
    return c;
  }
  // 眉梢和眼尾以内全取妆面，靠近发际、耳前和下颌柔和收边。
  // 手工描出的半宽控制点对所有妆共用，避免换发时残留前一款的眉尾或花钿。
  let mask;
  function faceMask(){
    if(mask)return mask;
    mask=sheet();
    const g=mask.getContext('2d');
    const path=[[142,18],[152,36],[168,46],[184,50],[214,50],[234,44],[250,37],[266,22]];
    const raw=g.createImageData(mask.width,mask.height);
    for(let row=142*density,j=1;row<266*density;row++){
      const y=row/density;
      if(y>path[j][0])j++;
      const [a,l]=path[j-1],[b,r]=path[j];
      const half=l+(r-l)*(y-a)/(b-a);
      const weight=smooth((y-142)/12)*smooth((266-y)/11);
      for(let col=0;col<mask.width;col++){
        const d=Math.abs(left+col/density-518);
        raw.data[4*(row*mask.width+col)+3]=255*weight*smooth((half-d)/6);
      }
    }
    g.putImageData(raw,0,0);
    return mask;
  }
  function compose(portrait,original,hair,makeup){
    const c=sheet(),g=c.getContext('2d');
    const paintBase=()=>g.drawImage(original,(400-left)*density,0,224*density,277*density);
    if(makeup)g.drawImage(makeup,0,0);
    else paintBase();
    g.globalCompositeOperation='destination-in';
    g.drawImage(faceMask(),0,0);
    g.globalCompositeOperation='destination-over';
    if(hair)g.drawImage(hair,0,0);
    else paintBase();
    // 下颌两侧先过渡，颏尖下再收成同一圈颈根，与所有衣领重叠三行。
    g.globalCompositeOperation='source-over';
    for(let row=272*density;row<280*density;row++){
      const y=row/density;
      g.globalAlpha=hair?smooth((y-272)/5):y>=277?1:0;
      g.drawImage(portrait,485,y,66,1/density,(485-left)*density,row,66*density,1);
    }
    return c;
  }
  function draw(ctx,head,x,y,scale){
    const hd=head.width===width*density;
    // 低分辨率原头像止于颈线，向衣片下多铺三行，缩放取样时不露底。
    if(!hd)ctx.drawImage(head,86,276,64,1,x+486*scale,y+276*scale,64*scale,4*scale);
    ctx.drawImage(head,x+(hd?left:400)*scale,y,(hd?width:224)*scale,(hd?height:277)*scale);
  }
  return {has,names,project,compose,draw};
})();
