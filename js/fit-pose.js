/* 先把衣片的肘弯、袖口套到同一姿势，再画共用双手。所有定位都在
   FitSeams 已对好领缘和肩宽的 1024 × 1536 坐标中，左右按画面。 */
const FitPose=(()=>{
  const base='028',source='wardrobe-'+base;
  // 每行依次为两肘 (左 x、右 x、弯折 y)，从左到右两个袖口各自的
  // 下缘与上缘、上缘与下缘 (x,y)，手背上缘 y，原手势的外轮廓。
  const cuts={
    '014':[[361,665,562],[451,684,478,659,553,670,586,695],669],
    '031':[[360,664,558],[455,685,481,661,542,669,578,696],669],
    '005':[[374,650,590],[454,680,480,653,554,668,581,698],663,'long'],
    '007':[[361,667,558],[452,688,481,665,548,677,583,701],673,'long'],
    '011':[[365,663,572],[460,684,487,661,548,672,578,695],672,'slim'],
    '012':[[365,661,565],[458,685,482,660,541,670,577,696],666],
    '017':[[365,658,575],[462,680,486,654,550,672,576,696],664,'slim'],
    '019':[[367,661,571],[461,686,488,657,547,672,577,696],664,'long'],
    '022':[[366,660,570],[459,682,484,655,547,672,577,699],662],
    '025':[[364,663,571],[461,683,489,655,551,667,581,695],662,'long'],
    '028':[[366,660,568],[455,681,482,655,552,670,582,696],664],
    '001':[[355,674,562],[459,699,489,670,560,664,593,688],681,'open'],
    '043':[[360,664,573],[451,685,479,660,551,673,581,699],665],
    '045':[[366,661,575],[457,682,483,656,547,677,577,703],666,'long'],
    '034':[[364,662,562],[457,684,481,660,546,671,578,695],670],
    '037':[[370,657,560],[459,672,484,644,548,661,580,691],652,'slim'],
    '040':[[366,662,567],[460,672,485,647,549,664,581,690],657],
    haitang:[[360,663,561],[456,673,483,648,558,672,588,692],664,'split'],
    qiushui:[[372,653,558],[461,698,486,669,560,672,586,698],684,'round'],
    shuangting:[[370,656,564],[458,677,484,653,558,683,586,701],664,'wide'],
    zhideng:[[364,658,560],[450,685,473,661,557,677,585,699],675,'round'],
    jiangxue:[[366,660,557],[454,686,480,663,550,667,579,687],677,'round'],
    fuqu:[[369,653,564],[458,694,480,666,548,680,577,703],679,'slim'],
    guiyue:[[380,644,548],[463,684,491,660,550,671,582,693],667,'spread'],
    xuezhu:[[371,648,562],[460,678,485,652,551,680,584,698],660,'wide'],
    yuelan:[[368,654,565],[459,681,486,656,548,676,581,700],666,'wide'],
    jiangxiu:[[381,641,563],[459,677,486,654,550,680,584,705],665,'wide'],
    yanshui:[[376,644,559],[456,688,487,670,553,665,582,684],685,'open'],
    '030':[[364,653,569],[461,681,484,654,547,664,575,693],665],
    '004':[[364,659,562],[457,670,484,645,551,660,580,684],652],
    '006':[[363,652,570],[460,670,485,642,544,661,572,684],652,'left'],
    '009':[[365,660,565],[465,682,485,656,547,667,575,695],666],
    '010':[[362,656,567],[457,688,481,660,546,670,576,696],668],
    '016':[[364,656,562],[456,680,482,654,549,673,576,700],662],
    '018':[[358,661,562],[457,680,482,656,548,673,577,700],665],
    '021':[[366,658,563],[458,674,483,650,547,667,577,691],660],
    '024':[[362,658,563],[460,675,484,652,545,665,574,690],660],
    '026':[[366,656,563],[456,670,481,647,549,661,580,687],657],
    '027':[[361,656,560],[458,671,482,647,544,661,576,683],655],
    '047':[[367,660,566],[462,675,485,651,546,669,578,694],661],
    '003':[[365,654,567],[455,681,483,653,548,672,578,700],662],
    '042':[[362,660,566],[456,702,487,676,530,679,566,702],685,'low'],
    '046':[[363,656,560],[458,684,484,657,537,666,565,691],667,'short'],
    '033':[[365,656,568],[451,698,480,679,540,680,572,706],692,'low'],
    '035':[[366,655,557],[456,695,485,663,540,665,570,695],674,'short'],
    '038':[[372,658,560],[454,692,484,667,540,669,571,694],681,'short'],
    '039':[[370,658,556],[461,707,490,678,540,682,573,712],695,'low'],
    xingxue:[[365,658,566],[459,700,489,672,538,676,567,703],685,'low'],
    daishu:[[368,653,563],[448,711,474,689,542,685,571,709],702,'reverse'],
    yutang:[[368,654,562],[455,709,485,679,541,680,570,710],691,'low'],
    chunjian:[[370,654,556],[454,702,483,676,540,680,570,705],689,'low'],
    feideng:[[362,660,555],[453,706,480,674,540,674,572,701],687,'low'],
    wuting:[[362,661,565],[455,708,485,680,542,681,572,708],693,'low']
  };
  // 将原图的拇指、展开的指尖和掌外侧收在共用手形以内。每组依次取
  // 拇指外 x、最左指尖 x、最低 y、右掌外 x。反手和指尖相对需单列。
  const outlines={
    left:[479,477,778,561],crossed:[486,481,778,563],slim:[490,486,778,562],wide:[486,486,778,571],
    long:[485,478,785,565],split:[499,497,783,570],spread:[492,490,780,568],
    open:[486,490,774,566],round:[484,483,774,564],short:[478,486,774,555],
    low:[476,478,781,555],reverse:[469,472,793,574]
  };
  function anchors(key){
    const [[left,right,y],[ax,ay,bx,by,dx,dy,ex,ey],back,shape='crossed']=cuts[key];
    const [thumb,tip,bottom,outer]=outlines[shape];
    const pins=[];
    const pin=(x,y,u,v,len=90)=>pins.push([x,y,u-x,v-y,1/(len*len)]);
    // 肩部固定，分别落肘，再沿小臂带动衣料。袖口向掌内多送几像素，避免露缝。
    pin(366,565,left,y,158);pin(660,565,right,y,158);
    pin(413,616,(left+ax)/2,(y+ay)/2-6,115);
    pin(614,620,(right+ex)/2,(y+ey)/2-10,115);
    pin(458,680,ax-2,ay-2,115);pin(483,658,bx-2,by-2,115);
    pin(551,673,dx+2,dy-2,115);pin(579,695,ex+2,ey-2,115);
    pin(516,666,516,back-5);
    pin(537,679,Math.max(522,dx-13),Math.min(back+5,dy+3));
    // 指尖相对、反搭的手，掌缘从袖下斜向下延伸，需沿手腕向下取衣料。
    const steep=['low','open','short','reverse'].includes(shape);
    if(steep){
      pin(473,692,ax+8,ay+22);
      pin(500,709,Math.min(ax+25,478),Math.max(733,ay+46));
      pin(498,726,thumb,shape==='reverse'?752:761);
      pin(446,724,ax-10,ay+37);
    }else{
      pin(475,692,ax+12,ay+16);
      pin(503,708,thumb+6,Math.max(710,ay+22));
      pin(499,727,thumb,731);
      // 掌根更厚的几件，收进拇指旁露出的原掌缘。
      if(shape==='split'||shape==='round'||key==='fuqu')pin(497,706,482,Math.max(724,ay+27));
    }
    pin(494,749,tip,steep?765:753);
    pin(494,757,tip,steep?770:766);
    pin(502,769,502,bottom);
    pin(517,764,518,bottom-2);
    pin(535,745,shape==='reverse'?548:outer-15,shape==='reverse'?bottom:756);
    pin(555,728,outer,steep?749:734);
    pin(569,712,ex-5,Math.max(ey+21,718));
    // 指尖附近的门襟和下摆保持直顺。
    pin(512,777,512,Math.max(777,bottom));
    pin(577,776,577,776);
    pin(453,781,453,781);
    // 绯枝交领衫的系带与袖侧相距很近，保留系带后的镂空与衣身下缘。
    if(key==='005'){
      pin(423,600,423,600,80);pin(430,535,430,535);
      pin(500,625,500,625,80);pin(544,625,544,625,80);
    }
    return {pins,steep,fall:bottom-767};
  }

  // 在稀疏网格计算有界的局部位移，边缘收至零。仅对原衣片取样，
  // 防止袖口移动时将下面的裙褶、腰线或颈部一并拉动。
  const x0=196,y0=400,width=636,height=480,step=4,stride=width/step+1;
  function offsets(key){
    const {pins,steep,fall}=anchors(key);
    const field=new Float32Array(stride*(height/step+1)*2);
    const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
    for(let y=0,i=0;y<=height;y+=step){
      for(let x=0;x<=width;x+=step){
        let u=0,v=0,w=1/6400;
        for(const [px,py,dx,dy,r] of pins){
          const d=(x+x0-px)**2+(y+y0-py)**2;
          const f=1-d*r;
          if(f<=0)continue;
          const a=f*f*f/(d+18);
          u+=dx*a;v+=dy*a;w+=a;
        }
        u/=w;v/=w;
        const X=x+x0,Y=y+y0,away=Math.abs(X-514);
        if(Y>680&&away<165){
          // 横向滚边整条平移，纵向门襟保持中线。指边以外逐渐恢复原稿。
          const amount=smooth((Y-710)/36);
          const extent=1-smooth((away-44)/112);
          if(!steep){
            v+=(fall*extent-v)*amount;
            const flex=1-smooth((away-18)/37);
            u+=((X-514)*.34*flex-u)*amount;
          }else{
            // 让垂袖和披帛内缘沿着腕口自然下垂。
            const tail=1-smooth((away-20)/44);
            const slope=smooth((Y-685)/34);
            if(X<514)u*=1-slope*(1-tail);
            const lower=smooth((Y-733)/43);
            v+=(fall*extent-v)*lower;
            u*=1-lower*tail;
          }
        }
        // 保持衣身和腰线不动，最短的兰瓣绣襟衫在这里也要盖住裙腰。
        if(Y<656&&away<104){
          const cover=1-(1-smooth((away-62)/42))*(1-smooth((Y-620)/36));
          u*=cover;v*=cover;
        }
        const fade=1-smooth((Y-780)/68);
        field[i++]=u*fade;field[i++]=v*fade;
      }
    }
    return field;
  }
  // 双线性插值时先乘透明度，保留薄纱与背景交界的颜色。
  function fit(g,key){
    const field=offsets(key);
    const pixels=g.getImageData(x0,y0,width,height),dst=pixels.data,src=dst.slice();
    for(let y=0;y<height;y++){
      const row=Math.floor(y/step)*stride,fy=y%step/step;
      for(let x=0;x<width;x+=step){
        const t=2*(row+x/step),b=t+2*stride;
        const u=field[t]*(1-fy)+field[b]*fy,v=field[t+1]*(1-fy)+field[b+1]*fy;
        const du=(field[t+2]*(1-fy)+field[b+2]*fy-u)/step;
        const dv=(field[t+3]*(1-fy)+field[b+3]*fy-v)/step;
        if(!u&&!v&&!du&&!dv)continue;
        for(let j=0;j<step;j++){
          const sx=x+j+u+j*du,sy=y+v+j*dv;
          const l=Math.floor(sx),h=Math.floor(sy),p=4*(h*width+l),q=p+4*width;
          const a=sx-l,b=sy-h,out=4*(y*width+x+j);
          const tl=(1-a)*(1-b)*src[p+3],tr=a*(1-b)*src[p+7];
          const bl=(1-a)*b*src[q+3],br=a*b*src[q+7];
          const alpha=tl+tr+bl+br;
          dst[out+3]=alpha;
          if(alpha)for(let c=0;c<3;c++)
            dst[out+c]=(tl*src[p+c]+tr*src[p+4+c]+bl*src[q+c]+br*src[q+4+c])/alpha;
        }
      }
    }
    g.putImageData(pixels,x0,y0);
  }
  // 釉青如意袄的交叠手势。沿腕线和指缝裁出，透明边缘只保留一次。
  const contour='M455 681 Q473 656 482.5 655.3 L522 666 Q525 666.5 530 671.2 L540.4 678.5 '+
    'L552 669.6 Q567 674 581.6 696 Q579 697.4 576 704 Q571 714 559.7 727.7 '+
    'Q560.4 733.2 554.7 734 Q539 750 527 764 Q517 774 516.5 766.2 '+
    'Q506 779.2 501.9 772 Q497 777 493.5 771 Q492 768 498.2 753.7 '+
    'Q492 764 488.2 760 Q484.6 757 496.1 730 Q490 728.5 497.5 721.8 L501.1 710 '+
    'Q496 706 486 702 Q472 696.7 464 686.2 Z';
  let last,hand;
  function hands(img,paint){
    if(hand)return hand;
    const c=document.createElement('canvas');c.width=144;c.height=136;
    const g=c.getContext('2d',{willReadFrequently:true});
    g.translate(-448,-648);
    paint(g,img,base);
    const px=g.getImageData(0,0,c.width,c.height);
    for(let i=3;i<px.data.length;i+=4)px.data[i]=255;
    g.putImageData(px,0,0);
    g.globalCompositeOperation='destination-in';
    g.fill(new Path2D(contour));
    return hand=c;
  }
  // 只缓存当前一件。换裙和换妆时复用已对位的上半身。
  function draw(ctx,key,img,ref,paint){
    if(!cuts[key])return paint(ctx,img,key);
    const src=img.src||img;
    if(last?.key!==key||last.src!==src){
      const layer=last?.layer||document.createElement('canvas');
      if(!last){layer.width=1024;layer.height=1536}
      const g=layer.getContext('2d',{willReadFrequently:true});
      g.clearRect(0,0,layer.width,layer.height);
      paint(g,img,key);
      fit(g,key);
      g.save();
      g.shadowColor='rgba(68,35,20,.28)';g.shadowBlur=4;g.shadowOffsetY=2;
      g.drawImage(hands(ref,paint),448,648);
      g.restore();
      last={key,src,layer};
    }
    ctx.drawImage(last.layer,0,0);
  }
  return {source,draw};
})();
