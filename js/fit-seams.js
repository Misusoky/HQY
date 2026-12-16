/* 试衣只调整叠放，不改原画、藏衣、保存格式或主人公的五官与体态。 */
const FitSeams=(()=>{
  const W=1024,H=1536;
  // 领口露底的位置逐件量过。数值是衣领内侧的止点，不是衣领外缘。
  const collars=Object.freeze({
    'wardrobe-014':[488,547,516,317],'wardrobe-031':[482,551,516,314],
    'wardrobe-005':[483,546,514,331],'wardrobe-007':[483,546,513,334],
    'wardrobe-011':[483,548,516,312],'wardrobe-012':[485,548,516,313],
    'wardrobe-017':[485,549,516,322],'wardrobe-019':[483,547,516,314],
    'wardrobe-022':[486,545,516,314],'wardrobe-025':[483,545,513,317],
    'wardrobe-028':[485,546,516,318],'wardrobe-037':[484,548,516,316],
    'wardrobe-040':[483,547,513,323],
    'wardrobe-030':[484,547,513,313],'wardrobe-004':[487,543,514,329],
    'wardrobe-006':[482,548,515,324],'wardrobe-009':[486,545,516,333],
    'wardrobe-010':[484,548,515,311],'wardrobe-016':[485,547,517,323],
    'wardrobe-018':[484,548,517,326],'wardrobe-021':[485,548,515,315],
    'wardrobe-024':[487,546,517,320],'wardrobe-026':[489,545,516,310],
    'wardrobe-035':[485,546,515,318],'wardrobe-039':[484,549,519,326],
    'wardrobe-045':[488,545,516,329],
  });
  const smooth=x=>{x=Math.max(0,Math.min(x,1));return x*x*(3-2*x)};
  function skirtWidth(y){return 0.85+0.15*smooth((y-945)/385)}
  function shoulderWidth(id,y){
    if(id!=='wardrobe-014')return 1;
    return 1-.19*smooth((y-302)/65)*(1-smooth((y-600)/155));
  }
  // 裙腰与胯侧顺着衣摆往下收，缩幅随高度淡出，到裙脚和鞋位已完全恢复。
  // 画布只在实际试穿换衣时合成；不在动画、滚动或悬停期间重画。
  function shape(ctx,img,width,from,to,offset=()=>0){
    if(from>0)ctx.drawImage(img,0,0,W,from,0,0,W,from);
    // 逐行定位使过渡连续，不会有横向切片的边缘。
    for(let y=from;y<to;y++){
      const w=width(y)*W;
      ctx.drawImage(img,0,y,W,1,(W-w)/2+offset(y),y,w,1);
    }
    if(to<H)ctx.drawImage(img,0,to,W,H-to,0,to,W,H-to);
  }
  function collar(ctx,portrait,id){
    const p=collars[id];
    if(!p)return;
    const [left,right,point,end]=p;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(left,285);ctx.lineTo(right,285);
    ctx.quadraticCurveTo(right-4,297,point,end);
    ctx.quadraticCurveTo(left+2,301,left,285);
    ctx.closePath();ctx.clip();
    // 取与原头像相连的同一小段皮肤，仅盖住两襟内的底色。
    ctx.drawImage(portrait,488,272,61,15,left,283,right-left,end-282);
    ctx.restore();
  }
  function paint(canvas,{portrait,top=null,skirt=null,full=null,id}){
    if(!portrait||(!full&&(!top||!skirt)))return false;
    const ctx=canvas.getContext('2d');
    if(!ctx)return false;
    ctx.clearRect(0,0,W,H);
    if(skirt)shape(ctx,skirt,skirtWidth,635,1330);
    if(id==='wardrobe-014')shape(ctx,top,y=>shoulderWidth(id,y),302,755);
    else ctx.drawImage(full||top,0,0,W,H);
    collar(ctx,portrait,id);
    ctx.drawImage(portrait,0,0,W,H);
    return true;
  }
  return {paint,skirtWidth,shoulderWidth};
})();
