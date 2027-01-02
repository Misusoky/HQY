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
    '001':[514,300], '003':[514,300], '033':[513,288], '034':[512,290],
    '042':[512,289], '043':[514,284], '045':[514,284], '046':[513,282],
    '047':[514,285], xingxue:[516,284], daishu:[516,288], yutang:[516,284],
    chunjian:[518,290], feideng:[518,290], wuting:[518,290]
  };
  // 上装连着双手，不能按衣摆长度或袖子最宽处缩放。逐件标定横向比例与
  // 两手交叠处的原稿行，按全身装的肩宽、手位校正，保留衣长与袖型的区别。
  const blouses={
    '014':[.754,732], '031':[.79,841], '005':[.948,698], '007':[.922,765],
    '011':[.98,693], '012':[.934,729], '017':[.935,694], '019':[.99,690],
    '022':[.966,698], '025':[.95,696], '028':[.903,730], '001':[.798,812],
    '043':[1,700], '045':[.968,699], '034':[1.048,705], '037':[.96,693],
    '040':[.99,694], haitang:[1,722], qiushui:[.998,713], shuangting:[1.028,700],
    zhideng:[.97,707], jiangxue:[1,732], fuqu:[.978,730], guiyue:[1.067,743],
    xuezhu:[1.027,700], yuelan:[1,698], jiangxiu:[1,698], yanshui:[1.012,767]
  };
  // 腰头统一藏在最短的衣摆内。到下摆前恢复各裙自己的褶量，鞋不参与变换。
  const belt=600;
  function spread(y,end,width){
    const d=y-belt;
    return 182+.4*d+(width-182-.4*(end-belt))*smooth(d/(end-belt));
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
  // 直褶裙在原稿中有多种裁幅。从不透明衣料取样，避免把画布留白当作裙宽。
  function outlines(src,width,height){
    const spans=[];
    for(let y=0;y<=height;y+=50){
      let l=0,r=width-1;
      const offset=4*y*width+3;
      while(l<r&&src[offset+4*l]<128)l++;
      while(r>l&&src[offset+4*r]<128)r--;
      spans.push(r-l+1);
    }
    return spans;
  }
  function sample(p,pos){
    const i=Math.max(0,Math.floor(pos));
    return p[i]+(p[i+1]-p[i])*(pos-i);
  }
  // 同一条裙在所有上装下都用同一层。只保留当前一条，换裙后释放旧画布。
  let lastSkirt=null;
  function drape(canvas,img,key){
    if(!canvas.ownerDocument)return img;
    if(lastSkirt?.key===key&&lastSkirt.src===img.src)return lastSkirt.layer;
    const layer=canvas.ownerDocument.createElement('canvas');
    layer.width=W;layer.height=H;
    const g=layer.getContext('2d',{willReadFrequently:true});
    if(!g)return img;
    const guides=folds[key],end=guides?1450:1300;
    const [waist,...tracks]=guides||[];
    // 避开各原稿参差的腰头。保留有裁接痕的第 1160 行坐标和下部完整绣边。
    const stop=guides?1100:1300;
    g.drawImage(img,0,680,W,stop-680,0,belt,W,stop-belt);
    g.drawImage(img,0,stop,W,H-stop,0,stop,W,H-stop);
    const left=130,width=760;
    const pixels=g.getImageData(left,belt,width,end-belt+1);
    const src=pixels.data.slice(),dst=pixels.data;
    const spans=guides?null:outlines(src,width,end-belt);
    for(let y=belt;y<end;y++){
      let a,dest;
      if(guides){
        // 外褶与裙门共享交界点。把原先的四条引导线放到同一条腰线上。
        const sy=y+80*Math.max(0,(stop-y)/(stop-belt));
        a=tracks.map(p=>sample(p,(sy-700)/50));
        const u=(y-750)/700;
        dest=tracks.map((p,j)=>waist[j]+(p[15]-waist[j])*u);
        const w=spread(y,end,tracks[3][15]-tracks[0][15]);
        const mid=(dest[0]+dest[3])/2;
        const center=512+(mid-512)*smooth((y-belt)/(end-belt));
        dest=dest.map(x=>center+(x-mid)*w/(dest[3]-dest[0]));
      }else{
        const half=sample(spans,(y-belt)/50)/2;
        const r=spread(y,end,spans.at(-1))/2;
        a=[512-half,512+half];
        dest=[512-r,512+r];
      }
      const row=width*(y-belt),right=dest.at(-1);
      for(let x=Math.floor(dest[0])-12;x<=right+12;x++){
        const j=!guides||x<dest[1]?0:x<dest[2]?1:2;
        let sx=a[j]+(x-dest[j])*(a[j+1]-a[j])/(dest[j+1]-dest[j]);
        // 原画第 1160 行有裁接台阶，只在左右外沿 16 像素内过渡。
        if(y>=1140&&y<1180){
          const fade=(y<1160?1:-1)*(1-Math.abs(y-1160)/20);
          const edge=key==='luan'?2.4:key==='brocade'?1.6:key==='yuelan-skirt'?1.4:0;
          if(x<dest[0]+16)sx+=edge*fade*Math.min(1,(dest[0]+16-x)/16);
          if(x>right-16&&key!=='yuelan-skirt')sx-=edge*fade*Math.min(1,(x-right+16)/16);
        }
        const lo=Math.floor(sx),f=sx-lo;
        const from=4*(row+lo-left),to=4*(row+x-left);
        for(let c=0;c<4;c++)dst[to+c]=src[from+c]*(1-f)+src[from+4+c]*f;
      }
      dst.fill(0,4*row,4*(row+Math.floor(dest[0])-12-left));
      dst.fill(0,4*(row+Math.floor(right)+13-left),4*(row+width));
    }
    g.putImageData(pixels,left,belt);
    lastSkirt={key,src:img.src,layer};
    return layer;
  }
  function garment(ctx,img,key,dx){
    const [sx,hand]=blouses[key]||[1,700];
    const pivot=320,sy=(700-pivot)/(hand-pivot);
    // 领缘按原图逐像素对位，在肩头之前平滑过渡到衣身比例。
    const edge=450,offset=blouses[key]?Math.round(dx/2):0;
    for(let y=277;y<edge;y++){
      const width=W*(1+(sx-1)*smooth((y-310)/42));
      const source=y<pivot?y:pivot+(y-pivot)/sy;
      const shift=dx+(offset-dx)*smooth((y-310)/(edge-310));
      ctx.drawImage(img,0,source,W,y<pivot?1:1/sy,(W-width)/2+shift,y,width,1);
    }
    const from=pivot+(edge-pivot)/sy;
    const left=(1-sx)*W/2+offset;
    ctx.drawImage(img,0,from,W,H-from,left,edge,W*sx,(H-from)*sy);
    // 新荷垂袖两边各缺两行袖缘。定位到缩放后的整像素再补，避免插值时
    // 又采进缺口。这里完全在裙外，清掉残余像素以保留薄纱本身的透明度。
    if(key==='fuqu'){
      const y=Math.round(pivot+(774-pivot)*sy);
      for(const x of [282,737]){
        const at=Math.round(left+x*sx);
        ctx.clearRect(at,y,6,2);
        ctx.drawImage(img,x,773,6,1,at,y,6,1);
        ctx.drawImage(img,x,776,6,1,at,y+1,6,1);
      }
    }
  }
  // 原头像在 y=277 的两缘是 x=485 和 551。先画完整颈根，再让衣领盖住它。
  function neck(ctx,spread){
    ctx.save();ctx.beginPath();
    ctx.moveTo(485,277);ctx.lineTo(551,277);
    ctx.quadraticCurveTo(551,282,518+spread,287);ctx.lineTo(518+spread,340);
    ctx.lineTo(518-spread,340);ctx.lineTo(518-spread,287);
    ctx.quadraticCurveTo(485,282,485,277);
    ctx.closePath();ctx.clip();
    FitPortraits.drawNeck(ctx);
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
  // 原稿对中后首行连续皮肤的左、右边界和行号。宽领的绲边在皮肤外，
  // 例如 046 的白缘从 x=484 起，不能把它当作颈宽或裁掉。
  const roots={
    '001':[485,551,281], '003':[485,551,281], '045':[482,554,281],
    '033':[486,551,281], '034':[486,551,282], '042':[484,552,282],
    '043':[484,552,282], '046':[486,551,281], '047':[484,552,282],
    chunjian:[484,552,281], feideng:[484,552,281], wuting:[484,552,281],
    daishu:[484,553,281], xingxue:[483,553,281], yutang:[484,553,281],
    fuqu:[485,552,281], guiyue:[485,552,281], haitang:[485,552,281],
    jiangxiu:[485,551,281], jiangxue:[485,552,281], qiushui:[485,552,281],
    shuangting:[485,551,281], xuezhu:[485,551,281], yanshui:[485,551,281],
    yuelan:[485,551,281], zhideng:[485,552,281]
  };
  function bridge(ctx,key){
    const [l,r,y]=roots[key]||[485,551,281];
    ctx.save();ctx.beginPath();
    ctx.moveTo(485,277);ctx.lineTo(551,277);
    ctx.quadraticCurveTo(551,278,r,y);
    // 衣片颈根有数行半透明过渡。与头像一样在中间重叠六行，外轮廓仍取衣片原来的透明度。
    ctx.lineTo(549,y);ctx.lineTo(549,y+6);
    ctx.lineTo(487,y+6);ctx.lineTo(487,y);
    ctx.lineTo(l,y);ctx.quadraticCurveTo(485,278,485,277);
    ctx.closePath();ctx.clip();
    FitPortraits.drawNeck(ctx);
    ctx.restore();
  }
  // 每个控制点为原画的行、左右外轮廓、两侧向内的位移。
  // 领角和肩线分开校准，只在接缝局部取样，前襟和下颌保持原位。
  const contours={
    '001':[[277,485,551,0,0],[283,485,551,0,0],[288,485,551,0,0]],
    '045':[
      [277,485,551,0,0],[281,484.9,551.1,1.5,1.5],[284,484.2,551.8,2.3,2.3],
      [288,482,554,3.2,3.2],[293,478.4,557.6,1.6,1.6],[299,470,566,0,0]
    ],
    chunjian:[
      [277,485,551,0,0],[282,484.9,551.1,-1,-1],[287,484.4,551.6,-1.6,-1.7],
      [290,483,553,-1,-1],[292,475,557,0,0]
    ],
    feideng:[
      [277,485,551,0,0],[283,484.8,551.2,-.6,-1.1],[288,484.3,551.7,-1,-1.4],
      [290,483,553,-.4,-.6],[292,476,558,0,0]
    ],
    wuting:[
      [277,485,551,0,0],[282,484.9,551.1,-1.1,-1.2],[287,484.5,551.5,-1.8,-1.8],
      [290,483,553,-1,-1],[292,477,558,0,0]
    ],
    xingxue:[[277,485,551,0,0],[280,484,554,0,0],[283,479,557,0,0],[287,471,562,0,0]],
    shuangting:[[277,485,551,0,0],[281,484.8,552,0,0],[285,481,554,0,0],[288,477,557,0,0]],
    yuelan:[[277,485,551,0,0],[281,484.9,552,0,0],[285,481,554,0,0],[288,477,557,0,0]],
    '003':[[277,485,551,0,0],[283,485,551,0,0],[288,485,551,0,0]]
  };
  // 左后领原画以水平断面起笔。沿领口抬起这几列，向两侧及下方渐退。
  // 参数为领角横坐标、提升量、左右影响半径。仅移动已有布料。
  const lift={xingxue:[482,4.2,10,5],chunjian:[483,3.2,8,4],
    feideng:[483,2.7,7,4],wuting:[483,2.4,6,4]};
  // 排除旧颈侧留在新领口里面的短竖线，取同一行紧邻的原有皮肤。
  const traces={xingxue:[487,281,288],shuangting:[486,280,290],
    yuelan:[486,280,283],yutang:[487,281,286]};
  function fitEdge(ctx,key){
    const points=contours[key];
    const corner=lift[key],trace=traces[key];
    if(!(points||corner||trace)||!ctx.getImageData)return;
    const x0=448,y0=277,w=140,h=34;
    const patch=ctx.getImageData(x0,y0,w,h),dst=patch.data;
    if(trace){
      const [x,start,end]=trace;
      for(let y=start;y<end;y++){
        const center=4*((y-y0)*w+x-x0);
        for(let dx=-1;dx<=1;dx++){
          const j=center+dx*4;
          for(let c=0;c<3;c++)dst[j+c]=dst[center+8+c];
        }
      }
    }
    function raiseCorner(){
      const [x,dy,l,r]=corner;
      for(let row=0;row<24;row++)for(let dx=-l;dx<=r;dx++){
        const shift=dy*smooth(row/4)*(1-smooth((row-12)/12))*(1-smooth(dx/(dx<0?-l:r)));
        const to=4*(row*w+x+dx-x0),a=to+4*w*Math.floor(shift),b=a+4*w;
        const f=shift%1,wa=dst[a+3]*(1-f),wb=dst[b+3]*f;
        if(wa+wb)for(let c=0;c<3;c++)dst[to+c]=(dst[a+c]*wa+dst[b+c]*wb)/(wa+wb);
        dst[to+3]=wa+wb;
      }
    }
    if(key==='xingxue')raiseCorner();
    if(!points){ctx.putImageData(patch,x0,y0);return}
    const src=dst.slice();
    let i=0;
    for(let row=0;row<points[points.length-1][0]-y0;row++){
      const y=y0+row+.5;
      while(y>points[i+1][0])i++;
      const a=points[i],b=points[i+1],prev=points[i-1]||a,next=points[i+2]||b;
      const span=b[0]-a[0],t=(y-a[0])/span;
      const value=n=>a[n]+(b[n]-a[n])*smooth(t)+t*(1-t)*span*(
        (1-t)*(b[n]-prev[n])/(b[0]-prev[0])-t*(next[n]-a[n])/(next[0]-a[0]));
      for(const side of [1,-1]){
        const edge=value(side===1?1:2),shift=value(side===1?3:4);
        for(let col=0;col<70;col++){
          const x=side===1?col:w-1-col,inside=side*(x+x0+.5-edge);
          const to=4*(row*w+x);
          if(inside<-.7){dst[to+3]=0;continue}
          if(inside>17)break;
          const sx=x-side*shift*(1-smooth((inside-3)/14));
          const lo=Math.floor(sx),f=sx-lo,from=4*(row*w+lo);
          const left=src[from+3]*(1-f),right=src[from+7]*f,alpha=left+right;
          if(alpha)for(let c=0;c<3;c++)dst[to+c]=(src[from+c]*left+src[from+c+4]*right)/alpha;
          dst[to+3]=alpha*smooth((inside+.7)/1.4);
        }
      }
    }
    if(corner&&key!=='xingxue')raiseCorner();
    ctx.putImageData(patch,x0,y0);
  }
  // 未开放发妆的版本继续使用原头像。
  function classicHead(portrait){
    const layer=document.createElement('canvas');
    layer.width=224;layer.height=277;
    const ctx=layer.getContext('2d');
    ctx.drawImage(portrait,-400,0);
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
    FitPortraits.shadeNape(ctx);
    return layer;
  }
  function headLayer(portrait,hair,style,makeup,color){
    if(!makeup)return classicHead(portrait);
    return FitPortraits.compose(FitPortraits.project(style,hair),FitPortraits.project(color,makeup));
  }
  function dress(ctx,img,key){
    const p=collars[key],center=napes[key]?.[0]??517;
    if(p && p[1]>35){
      const layer=document.createElement('canvas');layer.width=W;layer.height=H;
      const g=layer.getContext('2d');
      g.save();clipCollar(g,p);garment(g,img,key,518-p[0]);g.restore();
      const factor=35/p[1];
      for(let y=270;y<321;y++){
        const q=factor+(1-factor)*smooth((y-281)/40);
        const width=W*q;const left=518-518*q;
        ctx.drawImage(layer,0,y,W,1,left,y,width,1);
      }
      ctx.drawImage(layer,0,321,W,H-321,0,321,W,H-321);
      return;
    }
    ctx.save();
    if(p)clipCollar(ctx,p);
    garment(ctx,img,key,518-(p?p[0]:center));
    ctx.restore();
  }
  // 衣片自带的露肤仅调和从颈根连续相接的皮肤区域，领缘及织物保留原像素。
  const naturalSkin=new Set(['yuelan','yanshui','xuezhu','xingxue','daishu','qiushui','shuangting','guiyue','chunjian','feideng','wuting','yutang','haitang','zhideng','jiangxue','fuqu','jiangxiu','043','033','046']);
  let skinGuide=null;
  function blendSkin(ctx,key){
    if(!naturalSkin.has(key)||!ctx.getImageData)return;
    if(!skinGuide){
      const c=document.createElement('canvas');c.width=W;c.height=340;
      const g=c.getContext('2d');FitPortraits.drawNeck(g);
      skinGuide=g.getImageData(470,277,96,63).data;
    }
    const data=ctx.getImageData(470,277,96,63),pix=data.data;
    const isSkin=i=>pix[i+3]>160&&pix[i]>160&&pix[i+1]>110&&pix[i+2]>85&&pix[i]-pix[i+1]>=26&&pix[i]-pix[i+1]<=58&&pix[i+1]-pix[i+2]>=8&&pix[i+1]-pix[i+2]<=32;
    let lastLeft=14,lastRight=82,miss=0;
    for(let y=4;y<63;y++){
      const at=x=>4*(y*96+x);
      let center=-1;
      for(let d=0;d<7&&center<0;d++)for(const x of [48-d,48+d])if(isSkin(at(x))){center=x;break;}
      if(center<0){if(++miss>=2)break;continue;}
      miss=0;let l=center,r=center;
      while(l>Math.max(7,lastLeft-2)&&isSkin(at(l-1)))l--;
      while(r<Math.min(89,lastRight+2)&&isSkin(at(r+1)))r++;
      lastLeft=l;lastRight=r;
      if(r-l<2)continue;
      for(let x=l;x<=r;x++){
        const i=at(x);
        const f=.92*smooth((x-l+1)/3)*smooth((r-x+1)/3)*smooth((y-4)/5);
        for(let c=0;c<3;c++)pix[i+c]=Math.round(pix[i+c]*(1-f)+skinGuide[i+c]*f);
      }
    }
    ctx.putImageData(data,470,277);
  }
  // head 为 null 时只保留衣片，试衣窗口另按屏幕分辨率画头部。
  function paint(canvas,{portrait,head,top=null,skirt=null,full=null,hands=null,id,skirtId='',collarOnly=false}){
    if(!portrait||(!full&&(!top||(!skirt&&!collarOnly))))return false;
    const ctx=canvas.getContext('2d');
    if(!ctx)return false;
    ctx.clearRect(0,0,W,H);
    const key=id.replace('wardrobe-',''),p=collars[key];
    if(skirt){
      const layer=drape(canvas,skirt,skirtId.replace('wardrobe-',''));
      // 绯枝左带下到 607 行仍是镂空，兰瓣的衣摆从 616 行开始露裙。
      const start=610;
      ctx.drawImage(layer,0,start,W,H-start,0,start,W,H-start);
    }
    if(p)neck(ctx,Math.min(35,p[1]));
    else bridge(ctx,key);
    if(collarOnly){
      // 与 FitPose 同样先在透明衣片上裁领，再叠在颈部上，保留领边半透明像素的取整次序。
      const layer=document.createElement('canvas');
      layer.width=canvas.width;layer.height=canvas.height;
      dress(layer.getContext('2d',{willReadFrequently:true}),full||top,key);
      ctx.drawImage(layer,0,0);
    }else if(hands)FitPose.draw(ctx,key,full||top,hands,dress);
    else dress(ctx,full||top,key);
    if(!p){
      // 只在已有像素内部调和肤色，保留原图抗锯齿和领角的透明轮廓。
      ctx.save();
      ctx.globalCompositeOperation='source-atop';
      FitPortraits.drawNeck(ctx,napes[key]?.[1]??284,roots[key]?.[0]===482);
      ctx.restore();
    }
    fitEdge(ctx,key);
    blendSkin(ctx,key);
    // 两层单独放大时，硬透明边在高质量插值下会多出一条亮线。
    // 仅在头像覆盖的颈内让衣片渐入，避开两侧领缘。
    if(head!==undefined){
      ctx.save();
      ctx.globalCompositeOperation='destination-out';
      for(let i=0;i<3;i++){
        ctx.globalAlpha=1-smooth((i+.5)/3);
        ctx.fillRect(487,277+i,62,1);
      }
      ctx.restore();
    }
    if(head){
      ctx.save();
      ctx.globalCompositeOperation='destination-over';
      FitPortraits.draw(ctx,head,0,0,1);
      ctx.restore();
    }else if(head===undefined)ctx.drawImage(portrait,0,0,W,277,0,0,W,277);
    return true;
  }
  return {paint,headLayer};
})();

