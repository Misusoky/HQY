/* 发髻、耳饰与披发在外，眉眼唇颊在内。投影到衣橱坐标后保留 3 倍采样。 */
const FitPortraits=(()=>{
  // 发式名、妆名、面部中线、瞳心与颏尖高度、横向比例。坐标以各张原稿的像素为准。
  const styles={
    original: ['原发式','原妆',574,693,1013,.247],
    tinglan:  ['玉兰髻','汀兰',566,630,966],
    taoniang: ['桃枝鬟','桃酿',564,625,962],
    shuying:  ['翠羽髻','疏影',566,623,966],
    zhaodian: ['双凤髻','照殿',566,617,956],
    yuepo:    ['珠桂髻','月魄',566,625,965],
    fengshou: ['束锦辫','枫狩',566,621,962],
    zhuyu:    ['竹叶辫髻','竹雨',566,630,967],
    hongmei:  ['红梅偏髻','绛雪',566,629,967],
    diemeng:  ['银蝶飞仙髻','蝶梦',566,630,967],
    tianxiang:['牡丹云髻','天香',565,623,966],
    qinghe:   ['玉莲半披发','清荷',566,629,967],
    jinling:  ['金铃双髻','流火',566,629,967],
    xinghe:   ['星簪横髻','星河',565,628,966],
    guimi:    ['桂花绾髻','桂蜜',565,628,963],
    guiyan:   ['斜燕髻','归燕',541,679,1009,.245],
    chunxing: ['杏花簇髻','春杏',565,628,967],
    tengyan:  ['紫藤垂髻','藤烟',567,629,967],
    chunmian: ['海棠环髻','春眠',566,629,966],
    biyi:     ['双鱼螺髻','碧漪',542,704,1029,.245],
    dansha:   ['如意扇髻','丹砂',538,657,1000,.236]
  };
  // 三款新编发沿用原画的瞳心和颏尖坐标。只替换发层，妆面继续取旧图。
  const hairSource=id=>['zhuyu','jinling','fengshou'].includes(id)?id+'-braid':id;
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
    const [,,cx,eye,chin,sx=.238]=styles[id],sy=80/(chin-eye);
    const c=sheet(),g=c.getContext('2d',{willReadFrequently:true});
    g.imageSmoothingQuality='high';
    g.drawImage(image,(518-left-cx*sx)*density,(195-eye*sy)*density,
      image.naturalWidth*sx*density,image.naturalHeight*sy*density);
    const raw=g.getImageData(0,0,c.width,c.height),p=raw.data;
    // 桃枝鬟和玉莲半披发从颈侧到披肩可用的发束逐渐变长，只取绣领以上的部分。
    const drift=id==='qinghe' ? .06 : id==='taoniang' ? .19 : 0;
    // 金铃双髻的绢底更暖，沿用偏白的阈值会在发顶留下方形底纹。
    const paperBlue=id==='jinling'?47:42,paperGreen=id==='jinling'?33:27;
    const tail=drift?p.slice(4*277*density*c.width,4*314*density*c.width):null;
    for(let row=0,i=0;row<c.height;row++){
      const y=row/density;
      for(let col=0;col<c.width;col++,i+=4){
        if(!p[i+3])continue;
        const x=left+col/density,d=Math.abs(x-518);
        if(y>=277&&!(y<280&&d<31)){
          if(tail&&d>=32){
            // 沿发丝方向延伸到新衣肩线下，不把原画两侧的衣袖带过去。
            const spread=smooth((d-40)/38),dy=row-277*density;
            const sy=Math.floor(dy*(.08+.35*spread));
            const sx=col-Math.round(Math.sign(x-518)*dy*drift*spread);
            const j=4*(sy*c.width+sx);
            p[i]=tail[j];p[i+1]=tail[j+1];p[i+2]=tail[j+2];p[i+3]=tail[j+3];
          }else if(!(id==='fengshou'&&x>582&&y<300)){
            if(d<55||y>288){p[i+3]=0;continue}
            p[i+3]*=1-smooth((y-277)/11);
          }
        }
        // 只校正主控脸部的暖色皮肤，沿下颌收窄。避开发丝、深色五官和高饱和妆饰。
        if(y>135&&y<278&&d<54){
          const edge=Math.min(54,54-.58*Math.max(0,y-228));
          const warm=smooth((p[i]-151)/64)*smooth((p[i+2]-90)/62)
            *smooth((p[i+1]-p[i+2]-3)/15)*(1-smooth((p[i]-p[i+1]-49)/28));
          const amount=warm*smooth((edge-d)/5)*smooth((y-135)/11);
          p[i]-=2*amount;
          p[i+1]+=3*amount;
          p[i+2]+=11*amount;
        }
        if(y>112&&d<=(y<230?51:Math.max(31,Math.min(45-(y-230)*.38,39-(y-245)*.65))))continue;
        // 白玉横簪、莲瓣和耳坠的反光接近绢色。只保护饰物内部，双环和流苏之间仍留空。
        if(id==='qinghe'&&(
          (d<23&&y>75&&y<112)||(d<28.5&&y>80&&y<95-(d-23)*1.5)||
          (d<42.6&&Math.abs(y-91.3)<1.6)||
          (d<62&&y>218&&y<264)))continue;
        if(id==='guimi'&&(d-50)**2+(y-251)**2<11)continue;
        if(id==='zhuyu'&&Math.abs(d-50.3)<1.8&&y>243&&y<268)continue;
        // 金鱼、赤金如意和杏花簪在发髻内。银燕腹部的亮面则有一小段探出鬓边。
        if(id==='biyi'&&d<46&&y>75+.009*d*d&&y<112)continue;
        if(id==='dansha'&&d<79&&y>78+.0054*d*d&&y<131)continue;
        if(id==='chunxing'&&d<47&&y>84+.007*d*d&&y<132)continue;
        if(id==='guiyan'&&x>437&&x<476&&y>93&&y<123)continue;
        // 绢底的最暗处在纸角。用色差区分浅色花瓣、珍珠和绢底。
        const r=p[i],b=p[i+2],green=p[i+1];
        const background=smooth((r-199)/30)*smooth((green-177)/28)*smooth((b-154)/25)
          *(1-smooth((Math.abs(r-b-paperBlue)-14)/11))*(1-smooth((r-green-paperGreen)/9));
        if(id==='tengyan'&&x<468&&y>106&&y<194){
          // 银丝与藤花反光偏冷，空隙里的绢底仍为暖色。
          p[i+3]*=1-background*smooth((r-b-24)/12);
          continue;
        }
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
    const path=[[142,14],[156,19],[163,23],[174,40],[178,48],[189,50],[214,50],[234,44],[250,37],[266,22]];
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
  // 下颌和衣领共用同一片颈部，避免各自缩放不同色温的皮肤。
  // 取色按原画的颏下、颈侧和锁骨三处校准。距下颌越远，投影越浅。
  const necks=new Map();
  function skin(join=0,wide=false){
    const key=wide?-join:join;
    if(necks.has(key))return necks.get(key);
    const c=document.createElement('canvas');
    c.width=96*density;c.height=82*density;
    const g=c.getContext('2d'),raw=g.createImageData(c.width,c.height),p=raw.data;
    for(let row=0,i=0;row<c.height;row++){
      const y=258+(row+.5)/density;
      for(let col=0;col<c.width;col++,i+=4){
        const x=(col+.5)/density-48,d=Math.abs(x);
        const jaw=275.2-.015*d*d;
        const distance=Math.max(0,y-jaw);
        const shade=Math.exp(-distance/17-x*x/490);
        const side=smooth((d-25)/10)*(1-smooth((y-278)/21));
        const light=smooth((y-276)/33);
        p[i]=228+6*light-33*shade-26*side;
        p[i+1]=194+10*light-47*shade-29*side;
        p[i+2]=181+10*light-54*shade-25*side;
        let opacity=smooth(distance/Math.min(8,277-jaw));
        // 自带颈部的衣片从领缘向内渐隐，留出原本的绣边。
        if(join){
          const edge=smooth((d-23)/10);
          opacity*=1-smooth((y-join+2)/(21-14*smooth(d/33)));
          // 靠近衣领越早让出原画，白里襟、金边和颈侧勾线都留在原层。
          // 宽颈原图到 285 行才碰到领角，先接上两侧皮肤，再退到原领内。
          opacity*=1-edge*smooth(wide?(y-281)/4:(y-278)/(join>=288?9:4));
        }
        p[i+3]=255*opacity;
      }
    }
    g.putImageData(raw,0,0);
    necks.set(key,c);
    return c;
  }
  function drawNeck(ctx,join,wide){
    ctx.drawImage(skin(join,wide),0,19*density,96*density,63*density,470,277,96,63);
  }
  // 旧头像在第 277 行截断。只在下颌线以下的颈侧渐入同一份颈部纹理。
  function shadeNape(ctx){
    ctx.save();
    ctx.globalCompositeOperation='source-atop';
    ctx.beginPath();ctx.moveTo(85,262);
    ctx.quadraticCurveTo(118,293,151,262);ctx.lineTo(151,277);ctx.lineTo(85,277);
    ctx.closePath();ctx.clip();
    ctx.drawImage(skin(),0,0,96*density,19*density,70,258,96,19);
    ctx.restore();
  }
  // 专属发片的源框为原立绘 (180,-100,780,660)，与原发共用瞳心、下颌和颈线。
  function crowned(layer,original){
    if(paper.has(layer))return paper.get(layer);
    const c=sheet(),g=c.getContext('2d');
    const [,,cx,eye,chin,sx]=styles.original,sy=80/(chin-eye);
    g.drawImage(project('original',original),0,0);
    g.save();
    g.setTransform(sx*density,0,0,sy*density,(518-left-cx*sx)*density,(195-eye*sy)*density);
    // 切掉原髻与左侧垂玉，发片下缘渐隐在原发际以内。
    g.clearRect(0,-150,1122,545);
    g.save();g.beginPath();
    g.moveTo(0,390);g.lineTo(349,390);
    g.bezierCurveTo(258,452,259,533,248,609);
    g.lineTo(236,638);g.lineTo(0,638);g.closePath();g.clip();
    g.clearRect(0,390,350,250);g.restore();
    g.drawImage(layer,180,-100);
    g.restore();
    paper.set(layer,c);
    return c;
  }
  // 原画不是独立妆片。额边直接沿用所选发式，眉梢处另分出跨过眉毛的细发。
  // 在同一行两旁找亮度参照，只取两侧都更亮、上下延续的窄暗线，排除横向眉线。
  const wisps=new WeakMap();
  const stripX=77*density,stripY=146*density,stripW=106*density,stripH=69*density;
  function strands(layer){
    if(wisps.has(layer))return wisps.get(layer);
    const pixels=layer.getContext('2d').getImageData(stripX,stripY,stripW,stripH).data;
    const dark=new Uint8ClampedArray(stripW*stripH),lines=new Uint8ClampedArray(dark.length);
    for(let j=0;j<dark.length;j++){
      const d=Math.abs(j%stripW/density-53),y=Math.floor(j/stripW)/density+146;
      if(d<18||d>49||(y>=189&&d<40))continue;
      const i=j*4+1;
      const l=Math.max(pixels[i-8],pixels[i-12],pixels[i-16],pixels[i-24],pixels[i-32]);
      const r=Math.max(pixels[i+8],pixels[i+12],pixels[i+16],pixels[i+24],pixels[i+32]);
      // 发际外侧底色较深，眉弓以上从额心向两侧延展，抹去成束的短发根。
      const inner=i+(j%stripW<stripW/2?40:-40);
      const base=Math.min(l,r);
      const fill=Math.max(base,pixels[inner],pixels[inner+(inner>i?12:-12)]);
      dark[j]=base+(fill-base)*smooth((177-y)/3)-pixels[i];
    }
    const nearby=j=>Math.max(dark[j-1],dark[j],dark[j+1]);
    for(let j=2*stripW;j<dark.length-2*stripW;j++){
      const vertical=Math.min(dark[j],nearby(j-2*stripW),nearby(j+2*stripW));
      lines[j]=j<30*density*stripW?dark[j]:.75*dark[j]+.25*vertical;
    }
    wisps.set(layer,lines);
    return lines;
  }
  function matchHairline(g,hair,makeup){
    const old=strands(makeup),current=strands(hair);
    const region=g.getImageData(stripX,stripY,stripW,stripH);
    for(let j=0;j<old.length;j++){
      const d=Math.abs(j%stripW/density-53);
      const y=146+Math.floor(j/stripW)/density;
      // 眼尾、面饰和眉心不能随换发变化。
      const edge=y>=189?smooth((d-43)/3):Math.max(smooth((d-29)/3),smooth((174-y)/4));
      const change=old[j]-current[j]*edge;
      if(change)for(let k=0;k<3;k++)region.data[j*4+k]+=change;
    }
    g.putImageData(region,stripX,stripY);
  }
  function compose(hair,makeup){
    const c=sheet(),g=c.getContext('2d');
    g.drawImage(makeup,0,0);
    matchHairline(g,hair,makeup);
    g.globalCompositeOperation='destination-in';
    g.drawImage(faceMask(),0,0);
    g.globalCompositeOperation='destination-over';
    g.drawImage(hair,0,0);
    // 与衣领重叠六行，画布缩放取样时也始终取到相同的肤色。
    g.globalCompositeOperation='source-over';
    g.drawImage(skin(),15*density,0,66*density,19*density,
      (485-left)*density,258*density,66*density,19*density);
    // 颈侧交给衣片，只有中央继续向下重叠。保留外侧的垂发和耳坠。
    g.drawImage(skin(),17*density,19*density,62*density,6*density,
      (487-left)*density,277*density,62*density,6*density);
    return c;
  }
  function draw(ctx,head,x,y,scale){
    const hd=head.width===width*density;
    // 低分辨率原头像止于颈线，向衣片下多铺三行，缩放取样时不露底。
    if(!hd)ctx.drawImage(head,86,276,64,1,x+486*scale,y+276*scale,64*scale,4*scale);
    ctx.drawImage(head,x+(hd?left:400)*scale,y,(hd?width:224)*scale,(hd?height:277)*scale);
  }
  return {names,hairSource,project,crowned,compose,drawNeck,shadeNape,draw};
})();

