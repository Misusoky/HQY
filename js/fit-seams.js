/* 1024 × 1536 原稿坐标。仅在试穿时合成，不改存档和衣片。 */
const FitSeams=(()=>{
  const W=1024,H=1536;
  const smooth=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
  // 原稿领缘：左右内沿、起弧高度、襟口交点、曲线控制点深度。
  const collars={
    '014':[468,555,282,511,326,304], '031':[473,550,282,511,327,291],
    '005':[479,546,283,512,328,294], '007':[475,549,281,513,323,291],
    '011':[477,546,282,512,322,289], '012':[471,551,281,511,322,286],
    '017':[472,550,281,511,323,302], '019':[476,548,282,512,324,286],
    '022':[475,549,282,511,325,288], '025':[474,550,282,513,323,299],
    '028':[470,554,282,512,322,302], '037':[482,544,281,513,323,289],
    '040':[474,551,281,512,326,301], '030':[480,542,281,512,316,287],
    '004':[478,547,282,512,318,294], '006':[480,544,284,512,319,294],
    '009':[481,543,285,512,329,295], '010':[478,546,282,512,318,293],
    '016':[481,543,282,513,318,295], '018':[482,542,282,512,327,291],
    '021':[475,549,282,513,332,300], '024':[478,545,282,512,324,299],
    '026':[480,542,280,513,312,284], '027':[479,544,280,512,315,293],
    '035':[485,542,280,515,315,284], '038':[484,548,281,516,319,299],
    '039':[486,553,281,519,324,288],
  };
  // 按裙腰宽度和外衫下摆留出褶量。所有变换在鞋尖前结束。
  const waist={'015':.92,'032':.91,'008':.98,'013':.98,'020':1,'023':.98,
    '029':.98,'002':.93,'036':.94,'041':.92,'044':.97,brocade:.95,
    'guiyue-skirt':.94,'yanshui-skirt':.95,'shuangting-skirt':.92};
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
  // 由头像下颌往下延续原有明暗。两侧只扩展边缘，不把下颌阴影横向拉宽。
  function skin(ctx,portrait){
    ctx.drawImage(portrait,486,277,64,12,486,277,64,48);
    ctx.save();
    for(let y=280;y<325;y++){
      ctx.globalAlpha=.65*smooth((y-280)/22);
      const t=(y-280)%16;
      ctx.drawImage(portrait,489,281+Math.min(t,16-t),58,1,486,y,64,1);
    }
    ctx.restore();
    ctx.drawImage(portrait,488,277,4,12,462,277,24,48);
    ctx.drawImage(portrait,544,277,4,12,550,277,22,48);
    ctx.drawImage(portrait,486,288,64,1,486,325,64,20);
  }
  function neck(ctx,portrait,p,dx,key){
    let [l,r,start,x,end,bend]=p;
    l+=dx;r+=dx;x+=dx;
    ctx.save();ctx.beginPath();
    ctx.moveTo(485,277);ctx.lineTo(550,277);
    const stand=['014','017','025','028','040','038','024','021','004','006','016','027'].includes(key);
    if(stand){
      ctx.lineTo(551,290);
      ctx.quadraticCurveTo(x+2,bend+6,x,end);
      ctx.quadraticCurveTo(x-2,bend+6,484,290);
    }else{
      ctx.lineTo(Math.min(551,r),start+4);
      ctx.quadraticCurveTo(Math.min(552,r),bend+2,x,end);
      ctx.quadraticCurveTo(Math.max(483,l),bend+2,Math.max(484,l),start+4);
    }
    ctx.closePath();ctx.clip();
    skin(ctx,portrait);
    ctx.restore();
  }
  function paint(canvas,{portrait,top=null,skirt=null,full=null,id,skirtId=''}){
    if(!portrait||(!full&&(!top||!skirt)))return false;
    const ctx=canvas.getContext('2d');
    if(!ctx)return false;
    ctx.clearRect(0,0,W,H);
    const key=id.replace('wardrobe-',''),p=collars[key];
    const dx=p?518-Math.round((p[0]+p[1])/2):key==='034'?6:3;
    if(skirt){
      const k=skirtId.replace('wardrobe-','');
      // 绛花交领衫下摆在 620 附近，腰头需藏入衣摆，不能仅靠手臂遮缝。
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
      }else shape(ctx,skirt,y=>skirtWidth(y,k,key),lift?570:620,1330,
        y=>shift*(1-smooth((y-850)/480)),lift);
    }
    // 让原颈部延至衣襟背后，保留镂空处的衣边。
    if(p){
      ctx.save();ctx.beginPath();
      ctx.moveTo(485,277);ctx.lineTo(550,277);
      const spread={'014':43,'031':38,'007':36,'011':34,'012':39,'017':38,
        '019':35,'022':36,'025':37,'028':41,'040':38,'021':35,'024':33,'039':33}[key]||32;
      ctx.quadraticCurveTo(550,282,518+spread,287);ctx.lineTo(518+spread,343);
      ctx.lineTo(518-spread,343);ctx.lineTo(518-spread,287);ctx.quadraticCurveTo(485,282,485,277);
      ctx.clip();skin(ctx,portrait);ctx.restore();
    }
    ctx.save();
    if(!p){
      ctx.beginPath();ctx.moveTo(485,277);ctx.lineTo(550,277);
      ctx.quadraticCurveTo(550,282,558,286);ctx.lineTo(W,286);ctx.lineTo(W,H);
      ctx.lineTo(0,H);ctx.lineTo(0,286);ctx.lineTo(477,286);
      ctx.quadraticCurveTo(485,282,485,277);ctx.clip();
    }
    shape(ctx,full||top,y=>shoulderWidth(id,y),270,id==='wardrobe-014'?885:450,
      y=>key==='014'?dx:dx*(1-smooth((y-310)/140)));
    ctx.restore();
    if(p)neck(ctx,portrait,p,dx,key);
    else{
      ctx.save();
      for(let y=277;y<306;y++){
        const d=Math.round(Math.max(0,y-285)*.8);
        ctx.globalAlpha=1-smooth((y-284)/22);
        ctx.drawImage(portrait,486,277+(y-277)*.4,64,1,485+d,y,65-2*d,1);
      }
      ctx.restore();
    }
    ctx.drawImage(portrait,0,0,W,277,0,0,W,277);
    return true;
  }
  return {paint,skirtWidth,shoulderWidth};
})();
