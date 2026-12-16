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
    if(top==='005')scale*=.74+.26*smooth((y-585)/120);
    // 霜庭原褶在膝上已经放开，延后恢复宽度以免与原弧度叠加外鼓。
    const start=skirt==='shuangting-skirt'?984:885;
    return scale+(1-scale)*smooth((y-start)/(1330-start));
  }
  function shoulderWidth(id,y){
    if(id!=='wardrobe-014')return 1;
    return 1-.21*smooth((y-301)/64)+.03*smooth((y-560)/120)-.04*smooth((y-770)/110);
  }
  function shape(ctx,img,width,from,to,offset,lift=0){
    for(let y=from;y<to;y++){
      const w=width(y)*W;
      const source=y+lift*(1-smooth((y-585)/350));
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
      shape(ctx,skirt,y=>skirtWidth(y,k,key),lift?570:620,1330,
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
