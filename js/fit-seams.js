/* 1024 × 1536 原稿坐标。仅在试穿时合成，不改存档和衣片。 */
const FitSeams=(()=>{
  const W=1024,H=1536;
  const smooth=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
  // 原稿上的领口中线、颈根半宽。镂空领里的定位色块到 y=310 为止，
  // 按各款内缘裁掉，保留外侧原有的绣线。实心后领还要沿内缘裁到襟口。
  const collars={
    // [中线, 半宽, 在 y=285、290、300、310 处的开口半宽, 襟口高度]
    '014':[511,44,40,33,19,7], '031':[512,39,35,32,23,14],
    '011':[512,36,33,29,20,12], '012':[512,40,35,32,22,13],
    '017':[511,39,36,32,20,9], '019':[512,35,31,27,19,11],
    '022':[512,37,34,30,22,13], '025':[513,38,34,29,15,6],
    '028':[513,42,39,34,21,7], '030':[512,32,28,24,14,5],
    '010':[512,36,33,29,19,10], '021':[513,36,32,28,18,10],
    '024':[513,35,30,23,11,5],
    '005':[512,33,32,29,20,10,327], '007':[513,37,35,31,22,12,323],
    '004':[512,34,32,28,16,6,321], '006':[512,33,31,28,14,5,318],
    '009':[512,32,30,29,22,13,328], '016':[513,33,31,27,14,5,317],
    '018':[512,33,29,27,20,12,328], '026':[513,33,23,16,7,1,312,31],
    '027':[512,33,30,25,11,3,314],
    // 完全镂空，领缘本身就可作遮罩。
    '037':[513,32], '040':[513,38], '035':[515,31], '038':[516,33], '039':[519,34]
  };
  // 自带颈部的衣片只接合皮肤，不重画交领。中线按颈根取，不能按画布中点取。
  const napes={
    '001':[514,284], '003':[514,282], '033':[513,288], '034':[512,290],
    '042':[512,289], '043':[514,284], '045':[514,284], '046':[513,282],
    '047':[514,285], xingxue:[516,284], daishu:[516,288], yutang:[516,284],
    chunjian:[518,290], feideng:[518,290], wuting:[518,290]
  };
  // 按裙腰宽度和外衫下摆留出褶量。所有变换在鞋尖前结束。
  const waist={'015':.92,'032':.91,'008':.98,'013':.98,'020':1,'023':.98,
    '029':.98,'002':.93,'036':.94,'041':.92,'044':.97,brocade:.95,
    'guiyue-skirt':.94,'yanshui-skirt':.95,'shuangting-skirt':.92};
  // 短衫下摆与两臂之间的五款窄裙需要多留一段腰头，否则抬手处会漏出背景。
  const shortHem={'008':.10,'013':.16,'020':.19,'023':.12,'029':.15};
  function skirtWidth(y,skirt='',top=''){
    let scale=waist[skirt]??.92;
    if(top==='guiyue'||top==='034'||top==='037'||top==='xuezhu')scale-=.07;
    if(top==='001'||top==='fuqu'||top==='shuangting')scale=Math.min(1,scale+.06);
    // 从腰线一路释放褶量；不要到膝前才突然向外撑。
    const fall=smooth((y-620)/710);
    const hem=scale+(1-scale)*fall;
    // 这件短衫抬高裙腰，额外收量也分散到大半条裙上。
    return top==='005'?hem*(.74+.26*smooth((y-585)/745)):hem;
  }
  function shoulderWidth(id,y){
    if(id!=='wardrobe-014')return 1;
    return 1-.21*smooth((y-301)/64)+.03*smooth((y-560)/120)-.04*smooth((y-770)/110);
  }
  // 每款第一行是试穿腰线 y=750 的定位。后四行按左外褶、左内褶、
  // 右内褶、右外褶记录原图 x，y 从 700 到 1450，每隔 50 像素一处。
  const folds={
    'brocade':[ // 黛地织金裙
      [386,448,572,637],
      [385,378,372,364,355,345,336,326,316,308,299,293,286,279,273,267],
      [440,435,430,425,420,414,410,407,404,402,400,397,396,394,392,391],
      [586,591,596,601,606,612,616,621,625,629,632,634,636,639,642,644],
      [635,642,648,656,665,675,684,694,704,712,722,730,737,744,751,758]
    ],
    'luan':[ // 杏金暗纹裙
      [391,449,569,634],
      [385,378,372,363,353,340,327,313,299,288,274,264,255,246,237,228],
      [446,442,438,433,427,421,416,410,406,403,400,397,396,394,392,391],
      [568,571,574,578,583,588,595,602,608,615,620,624,628,633,637,641],
      [635,642,648,657,667,680,693,707,721,732,747,756,766,775,785,795]
    ],
    'shuangting-skirt':[ // 青釉细褶裙
      [392,448,580,633],
      [384,377,370,361,349,335,319,302,286,272,262,252,241,230,219,208],
      [444,438,432,427,418,408,402,395,390,386,384,382,380,378,376,374],
      [576,581,586,591,599,607,616,625,632,640,644,649,653,657,661,665],
      [630,636,643,652,665,679,694,711,727,741,752,763,774,786,797,808]
    ],
    'zhideng-skirt':[ // 松烟绣边裙
      [390,449,580,633],
      [385,378,372,363,352,340,326,313,300,289,280,270,261,251,241,231],
      [446,442,437,434,431,428,425,422,419,417,416,415,414,414,414,413],
      [578,583,588,592,595,600,604,609,613,615,617,619,620,621,623,623],
      [635,641,648,656,667,680,694,707,720,732,741,751,761,771,781,791]
    ],
    'jiangxue-skirt':[ // 微紫疏花裙
      [390,445,593,630],
      [380,373,367,358,347,334,320,304,288,275,264,253,242,232,222,212],
      [434,430,426,421,414,408,402,395,389,383,380,376,372,368,364,360],
      [582,587,592,598,605,612,620,627,634,642,646,651,656,661,666,671],
      [627,634,640,648,659,673,688,705,722,737,750,763,775,787,799,811]
    ],
    'fuqu-skirt':[ // 荷瓣浅青裙
      [391,443,578,633],
      [383,376,369,360,348,335,320,305,291,280,270,261,252,243,233,223],
      [440,435,430,425,418,411,403,395,390,384,380,376,372,369,366,362],
      [575,580,585,590,597,604,612,620,626,633,638,643,648,653,658,663],
      [632,639,647,657,668,681,696,710,724,736,746,756,766,776,786,796]
    ],
    'guiyue-skirt':[ // 茶影暗花裙
      [390,461,552,635],
      [387,380,374,366,358,348,338,327,313,302,291,279,268,255,242,229],
      [460,455,450,446,440,435,433,431,429,427,426,424,422,421,420,418],
      [542,553,564,576,582,587,590,592,594,597,598,599,600,601,602,603],
      [634,640,647,654,663,672,683,694,708,720,731,743,755,767,780,793]
    ],
    'xuezhu-skirt':[ // 素碧竹影裙
      [392,463,561,632],
      [387,381,374,365,353,339,322,305,288,274,263,253,242,231,219,207],
      [461,458,455,452,450,448,446,444,442,441,441,441,441,441,440,440],
      [560,563,566,570,572,575,578,582,585,588,590,591,592,594,596,597],
      [634,640,647,656,668,683,699,716,733,747,758,769,780,791,802,813]
    ],
    'yuelan-skirt':[ // 雪绢蓝缘裙
      [389,441,589,632],
      [379,372,366,357,345,331,314,295,277,261,245,231,217,203,190,177],
      [432,427,422,416,408,398,387,378,371,364,360,356,352,348,345,342],
      [581,586,591,598,606,616,629,638,647,652,660,665,671,676,683,686],
      [627,634,640,649,661,676,692,710,729,744,757,771,784,798,812,826]
    ],
    'jiangxiu-skirt':[ // 绛绸密褶裙
      [391,451,573,633],
      [386,379,372,364,352,338,322,305,289,275,264,253,242,231,220,209],
      [450,446,442,437,430,423,414,404,394,385,382,380,378,375,372,370],
      [570,575,580,584,590,597,606,614,622,630,635,640,644,649,654,658],
      [634,641,648,656,668,682,698,715,731,745,756,767,778,789,800,811]
    ],
    'yanshui-skirt':[ // 杏云素褶裙
      [387,441,563,636],
      [385,379,373,367,361,353,343,332,320,308,296,285,274,262,250,238],
      [439,435,431,427,422,417,410,404,396,388,381,374,370,366,362,358],
      [560,563,566,568,570,573,578,582,586,591,596,600,604,609,614,619],
      [634,640,646,652,658,665,675,686,697,709,720,732,743,756,768,780]
    ]
  };
  // 复用当前下装，切换上装无需再次读取像素。换裙后释放上件画布。
  let lastSkirt=null;
  function drape(canvas,img,key){
    const guides=folds[key];
    if(!guides||!canvas.ownerDocument)return null;
    if(lastSkirt?.key===key&&lastSkirt.src===img.src)return lastSkirt.layer;
    const layer=canvas.ownerDocument.createElement('canvas');
    layer.width=W;layer.height=H;
    const g=layer.getContext('2d');
    if(!g)return null;
    g.drawImage(img,0,0);
    const left=130,width=760;
    const pixels=g.getImageData(left,660,width,790);
    const src=pixels.data.slice(),dst=pixels.data;
    const [waist,...tracks]=guides;
    for(let y=660;y<1450;y++){
      const pos=(y-700)/50,i=Math.max(0,Math.floor(pos)),t=pos-i;
      const a=tracks.map(p=>p[i]+(p[i+1]-p[i])*t);
      const u=(y-750)/700;
      const dest=tracks.map((p,j)=>waist[j]+(p[15]-waist[j])*u);
      const row=width*(y-660);
      // 三段独立映射，边缘与裙门共用交界点。保留原有裙长、绣纹及鞋。
      for(let x=Math.floor(dest[0])-12;x<=dest[3]+12;x++){
        const j=x<dest[1]?0:x<dest[2]?1:2;
        let sx=a[j]+(x-dest[j])*(a[j+1]-a[j])/(dest[j+1]-dest[j]);
        // 原画第 1160 行有裁接台阶，只在左右外沿 16 像素内过渡。
        if(y>=1140&&y<1180){
          const fade=(y<1160?1:-1)*(1-Math.abs(y-1160)/20);
          const edge=key==='luan'?2.4:key==='brocade'?1.6:key==='yuelan-skirt'?1.4:0;
          if(x<dest[0]+16)sx+=edge*fade*Math.min(1,(dest[0]+16-x)/16);
          if(x>dest[3]-16&&key!=='yuelan-skirt')sx-=edge*fade*Math.min(1,(x-dest[3]+16)/16);
        }
        const lo=Math.floor(sx),f=sx-lo;
        const from=4*(row+lo-left),to=4*(row+x-left);
        for(let c=0;c<4;c++)dst[to+c]=src[from+c]*(1-f)+src[from+4+c]*f;
      }
      // 轮廓内移时清除原图遗留的外边。
      dst.fill(0,4*row,4*(row+Math.floor(dest[0])-12-left));
      dst.fill(0,4*(row+Math.floor(dest[3])+13-left),4*(row+width));
    }
    g.putImageData(pixels,left,660);
    lastSkirt={key,src:img.src,layer};
    return layer;
  }
  function shape(ctx,img,width,from,to,offset,lift=0){
    for(let y=from;y<to;y++){
      const w=width(y)*W;
      const source=y+lift*(1-smooth((y-585)/745));
      ctx.drawImage(img,0,source,W,1,(W-w)/2+offset(y),y,w,1);
    }
    if(to<H)ctx.drawImage(img,0,to,W,H-to,0,to,W,H-to);
  }
  // 原头像在 y=277 的两缘是 x=485 和 551。先画完整颈根，再让衣领盖住它。
  function neck(ctx,portrait,spread){
    ctx.save();ctx.beginPath();
    ctx.moveTo(485,277);ctx.lineTo(551,277);
    ctx.quadraticCurveTo(551,282,518+spread,287);ctx.lineTo(518+spread,340);
    ctx.lineTo(518-spread,340);ctx.lineTo(518-spread,287);
    ctx.quadraticCurveTo(485,282,485,277);
    ctx.closePath();ctx.clip();
    // 保留下巴下的阴影，越靠近锁骨越浅。横向只在颈侧延伸。
    ctx.drawImage(portrait,488,281,60,8,470,277,96,63);
    for(let y=277;y<340;y++){
      const t=(y-277)%16;
      ctx.globalAlpha=.28*smooth((y-277)/18);
      ctx.drawImage(portrait,490,281+Math.min(t,16-t),56,1,470,y,96,1);
    }
    blendNape(ctx,portrait,284);
    ctx.restore();
  }
  function clipCollar(ctx,p){
    if(p.length===2)return;
    // 开口与外框取奇偶填充。收口的曲率沿原稿采样，不在衣服上另盖肤色三角。
    const [,,a,b,c,d,end,rim=a]=p;
    ctx.beginPath();
    ctx.moveTo(0,270);ctx.lineTo(W,270);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();
    ctx.moveTo(518-rim,273);ctx.lineTo(518+rim,273);ctx.lineTo(518+rim,279);
    ctx.lineTo(518+a,285);
    ctx.quadraticCurveTo(518+(a+b)/2,288,518+b,290);
    ctx.lineTo(518+c,300);ctx.lineTo(518+d,310);
    if(end)ctx.quadraticCurveTo(518+d*.4,310+(end-310)*.45,518,end);
    else ctx.lineTo(518,314);
    ctx.lineTo(518-d,310);ctx.lineTo(518-c,300);ctx.lineTo(518-b,290);
    ctx.quadraticCurveTo(518-(a+b)/2,288,518-a,285);
    ctx.lineTo(518-rim,279);
    ctx.closePath();ctx.clip('evenodd');
  }
  function clipNape(ctx,join){
    ctx.beginPath();ctx.moveTo(485,277);ctx.lineTo(551,277);
    ctx.lineTo(551,join-2);
    ctx.quadraticCurveTo(551,join,555,join+2);
    ctx.lineTo(W,join+2);ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.lineTo(0,join+2);
    ctx.lineTo(481,join+2);ctx.quadraticCurveTo(485,join,485,join-2);
    ctx.closePath();ctx.clip();
  }
  function blendNape(ctx,portrait,join){
    ctx.save();
    for(let y=277;y<join+18;y++){
      const d=Math.max(0,y-join);
      const inset=3*smooth((y-277)/10);
      ctx.globalAlpha=1-smooth((y-283)/(join-265));
      ctx.drawImage(portrait,485+inset,277+Math.min(11,(y-277)*.6),66-inset*2,1,485+d,y,66-d*2,1);
    }
    ctx.restore();
  }
  // 发式小样本身叠有偏移的另一张脸和两副耳坠。发顶以下一律取原头像，
  // 低盘髻仅在耳后留下发髻与簪尾，不能把小样中的下颌、耳坠或颈线带进来。
  function lowBun(ctx,hair){
    for(const side of [1,-1]){
      ctx.save();
      if(side<0){ctx.translate(1036,0);ctx.scale(-1,1)}
      ctx.beginPath();
      ctx.moveTo(459,214);
      ctx.quadraticCurveTo(433,256,485,271);
      ctx.lineTo(485,219);
      ctx.closePath();ctx.clip();
      ctx.drawImage(hair,437,148,30,40,443,212,57,60);
      ctx.restore();
    }
    ctx.save();
    ctx.beginPath();ctx.moveTo(578,239);ctx.lineTo(605,234.5);
    ctx.lineTo(605,242);ctx.lineTo(594,240);ctx.lineTo(578,241);
    ctx.closePath();ctx.clip();
    ctx.drawImage(hair,0,0);ctx.restore();
  }
  function classicHead(portrait,hair,style,makeup){
    const layer=document.createElement('canvas');
    layer.width=224;layer.height=277;
    const ctx=layer.getContext('2d');
    ctx.translate(-400,0);
    if(!hair)ctx.drawImage(portrait,0,0);
    else{
      if(style==='wanji')lowBun(ctx,hair);
      // 鬓角宽度不同，在眉线上方收回原脸宽度，不能在耳边平切。
      ctx.drawImage(hair,400,0,224,152,400,0,224,152);
      for(let y=152;y<190;y++){
        const t=smooth((y-152)/37);
        const left=(style==='wanji'?2:4)*t,right=8*t;
        ctx.drawImage(hair,400,y,64,1,400+left*2.4,y,64-left*2.4,1);
        ctx.drawImage(hair,464,y,106,1,464,y,106,1);
        ctx.drawImage(hair,570,y,54,1,570,y,54-right*1.8,1);
      }
      for(let y=160;y<190;y++){
        ctx.globalAlpha=smooth((y-160)/26);
        const edge=y<176?449:400;
        ctx.drawImage(portrait,edge,y,624-edge,1,edge,y,624-edge,1);
      }
      ctx.globalAlpha=1;
      ctx.drawImage(portrait,400,190,224,87,400,190,224,87);
    }
    // 仅增强原尺寸头部的细线，透明边沿不参与锐化，避免浅色光晕。
    const patch=ctx.getImageData(0,0,layer.width,layer.height),dst=patch.data;
    const src=dst.slice(),stride=layer.width*4;
    for(let i=stride+4;i<dst.length-stride-4;i+=4){
      if(Math.min(src[i+3],src[i-stride+3],src[i+stride+3],src[i-1],src[i+7])<235)continue;
      // 原图脸内透明度为 253，混搭时不能透出发式原稿上的另一层底妆。
      dst[i+3]=255;
      for(let n=i;n<i+3;n++){
        const high=src[n]-(src[n-4]+src[n+4]+src[n-stride]+src[n+stride])/4;
        if(Math.abs(high)>3)dst[n]+=Math.max(-15,Math.min(15,high*.68));
      }
    }
    ctx.putImageData(patch,0,0);
    if(makeup)ctx.drawImage(makeup,0,0);
    return layer;
  }
  function headLayer(portrait,hair,style,makeup,color){
    const locks=FitPortraits.has(style)?FitPortraits.project(style,hair):null;
    const face=FitPortraits.has(color)?FitPortraits.project(color,makeup):null;
    const base=locks&&face?null:classicHead(portrait,locks?null:hair,style,face?null:makeup);
    return locks||face?FitPortraits.compose(portrait,base,locks,face):base;
  }
  // head 为 null 时只保留衣片，试衣窗口另按屏幕分辨率画头部。
  function paint(canvas,{portrait,head,top=null,skirt=null,full=null,id,skirtId=''}){
    if(!portrait||(!full&&(!top||!skirt)))return false;
    const ctx=canvas.getContext('2d');
    if(!ctx)return false;
    ctx.clearRect(0,0,W,H);
    const key=id.replace('wardrobe-',''),p=collars[key];
    const [center,join]=napes[key]||[517,284];
    const dx=518-(p?p[0]:center);
    if(skirt){
      const k=skirtId.replace('wardrobe-','');
      // 绯枝交领衫下摆在 620 附近，腰头需藏入衣摆，不能仅靠手臂遮缝。
      const lift=key==='005'?85:0;
      const shift=['jiangxue-skirt','yuelan-skirt'].includes(k)?7:2;
      const corrected=drape(canvas,skirt,k);
      if(corrected){
        // 样衣已按常规上装定位。长短衣摆仅保留相对收放量，避免重复收腰。
        if(skirtWidth(620,k,key)===skirtWidth(620,k)&&!lift){
          ctx.drawImage(corrected,0,620,W,H-620,0,620,W,H-620);
        }else{
          shape(ctx,corrected,y=>skirtWidth(y,k,key)/skirtWidth(y,k),
            lift?570:620,1330,()=>0,lift);
        }
      }else{
        const extra=(key==='001'||key==='005')?(shortHem[k]||0):0;
        shape(ctx,skirt,y=>skirtWidth(y,k,key)*(1+extra*(1-smooth((y-710+lift)/330))),
          lift?570:620,1330,y=>shift*(1-smooth((y-850)/480)),lift);
      }
    }
    if(p)neck(ctx,portrait,p[1]);
    ctx.save();
    if(p)clipCollar(ctx,p);
    else clipNape(ctx,join);
    shape(ctx,full||top,y=>shoulderWidth(id,y),277,id==='wardrobe-014'?885:450,
      y=>key==='014'?dx:dx*(1-smooth((y-310)/140)));
    // 新荷垂袖两边各缺两行袖缘，只补断开的透明像素。
    if(key==='fuqu'){
      for(const [x,w] of [[282,2],[741,2]])ctx.drawImage(top,x,773,w,1,x,774,w,1);
      for(const [x,w] of [[282,5],[738,5]])ctx.drawImage(top,x,776,w,1,x,775,w,1);
    }
    ctx.restore();
    if(!p)blendNape(ctx,portrait,join);
    if(head){
      ctx.save();
      ctx.globalCompositeOperation='destination-over';
      FitPortraits.draw(ctx,head,0,0,1);
      ctx.restore();
    }else if(head===undefined)ctx.drawImage(portrait,0,0,W,277,0,0,W,277);
    return true;
  }
  return {paint,headLayer,skirtWidth,shoulderWidth};
})();
