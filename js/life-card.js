/* 相纸只留在本机。先制好 PNG，点分享时仍在系统要求的用户手势内。 */
const LifeCard=(()=>{
  let current=null;
  const byId=id=>document.getElementById(id);
  function lines(ctx,text,width){
    const out=[];
    let line='';
    for(const ch of String(text)){
      if(line&&ctx.measureText(line+ch).width>width&&!/[。，、！？；」』）]/.test(ch)){
        out.push(line);line='';
      }
      line+=ch;
    }
    if(line)out.push(line);
    return out;
  }
  function draw(card){
    const paper=document.createElement('canvas'),ctx=paper.getContext('2d');
    if(!ctx)return null;
    const width=1080,ink='#402924',cinnabar='#953b30',bronze='#a27241';
    const type=(px,bold=false)=>{ctx.font=(bold?'600 ':'')+px+'px "Zhuque Fangsong","Zhuque Fangsong Complete","Songti SC","Noto Serif SC","STSong","SimSun",serif'};
    const measure=(v,size,w=792)=>{type(size);return lines(ctx,v,w)};
    const identity=measure(card.name+'   ·   '+card.rank,42);
    const honors=measure(card.achievements.join('　·　'),34);
    const bio=measure('　　'+card.biography,38,810);
    const height=Math.max(1460,858+identity.length*62+honors.length*55+bio.length*67);
    paper.width=width;paper.height=height;
    const wash=ctx.createLinearGradient(0,0,width,height);
    wash.addColorStop(0,'#efdbb9');wash.addColorStop(.42,'#fff8e8');wash.addColorStop(1,'#eddbbf');
    ctx.fillStyle=wash;ctx.fillRect(0,0,width,height);
    const frame=(n,color,w)=>{
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.strokeRect(n,n,width-2*n,height-2*n);
    };
    frame(30,cinnabar,6);frame(45,bronze,2);frame(59,bronze,1);
    const rule=(x,y,w)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+w,y);ctx.lineWidth=2;ctx.strokeStyle=bronze;ctx.stroke();
    };
    function blossom(x,y,r){
      ctx.save();ctx.translate(x,y);
      for(let i=0;i<5;i++){
        ctx.rotate(Math.PI*2/5);ctx.beginPath();ctx.arc(0,-r*.72,r*.57,0,2*Math.PI);
        ctx.fillStyle='rgba(153,49,38,.63)';ctx.fill();
      }
      ctx.beginPath();ctx.arc(0,0,r*.26,0,Math.PI*2);ctx.fillStyle='#f5c77f';ctx.fill();ctx.restore();
    }
    function spray(){
      ctx.lineCap='round';ctx.strokeStyle='rgba(98,62,39,.68)';
      for(const [fromX,fromY,x,y,tx,ty,weight] of [[59,272,135,151,300,136,7],[118,209,210,210,240,262,3],[166,171,172,120,220,90,3]]){
        ctx.beginPath();ctx.moveTo(fromX,fromY);ctx.quadraticCurveTo(x,y,tx,ty);ctx.lineWidth=weight;ctx.stroke();
      }
      for(const [x,y,r] of [[95,229,24],[146,186,12],[186,128,17],[219,97,12],[239,156,22],[298,137,10],[211,235,18],[244,260,10]])blossom(x,y,r);
    }
    spray();ctx.save();ctx.translate(width,height);ctx.rotate(Math.PI);spray();ctx.restore();
    function write(str,y,size,color=ink,x=width/2,bold=false){
      type(size,bold);ctx.fillStyle=color;ctx.textAlign=x===width/2?'center':'left';ctx.fillText(str,x,y,855);
    }
    write('红　墙　引',169,38,bronze);
    write(card.title,315,103,cinnabar,width/2,true);
    rule(363,372,354);blossom(540,372,13);
    let y=463;
    for(const line of identity){write(line,y,42);y+=62}
    write('入宫'+card.tenure,y,34,bronze);y+=102;
    write('生 平 所 得',y,32,cinnabar);y+=64;
    for(const line of honors){write(line,y,34);y+=55}
    y+=19;rule(134,y,812);y+=88;
    for(const line of bio){write(line,y,38,ink,135);y+=67}
    type(28);ctx.fillStyle=bronze;ctx.textAlign='left';ctx.fillText(card.date+'　记',110,height-134,340);
    ctx.fillStyle=cinnabar;ctx.fillRect(480,height-187,120,80);
    write('落 幕',height-133,36,'#fff0d8');
    return paper;
  }
  function reset(){
    if(current?.url)URL.revokeObjectURL(current.url);
    current=null;
    const img=byId('lifeCardImage');
    img.onerror=null;img.removeAttribute('src');img.hidden=true;
    byId('lifeCard').hidden=true;
  }
  function paint(s){
    reset();
    const card=LifeEndings.sealCard(s);
    if(!card)return;
    const token=current={owner:s,card};
    const box=byId('lifeCard'),status=byId('lifeCardStatus'),img=byId('lifeCardImage');
    const save=byId('lifeSave'),send=byId('lifeShare');
    box.hidden=false;save.disabled=true;send.hidden=true;
    const plain=[card.title,card.name+' · '+card.rank+' · 入宫'+card.tenure,
      card.achievements.join('　·　'),card.biography,card.date].join('\n');
    byId('lifeCardText').textContent=plain;byId('lifeCardText').hidden=false;
    const fail=()=>{if(current===token)status.textContent='此处无法制图，可复制上方小传保存。'};
    status.textContent='正在装裱结局卡…';
    try{
      const canvas=draw(card);
      if(!canvas)return fail();
      canvas.toBlob(blob=>{
        if(!blob||current!==token)return fail();
        try{token.url=URL.createObjectURL(blob)}catch{return fail()}
        token.filename=('红墙引-'+card.name+'-'+card.title+'.png').replace(/[\\/:*?"<>|]/g,'');
        img.onerror=()=>{
          if(current!==token)return;
          img.hidden=true;byId('lifeCardText').hidden=false;
          status.textContent='预览未能显示，仍可保存图片。';
        };
        img.alt=plain;img.hidden=false;byId('lifeCardText').hidden=true;save.disabled=false;
        status.textContent='也可长按图片保存。';img.src=token.url;
        try{
          if(typeof File==='function'&&navigator.share&&navigator.canShare){
            const file=new File([blob],token.filename,{type:'image/png'});
            if(navigator.canShare({files:[file]})){token.file=file;send.hidden=false}
          }
        }catch{send.hidden=true}
      },'image/png');
    }catch{fail()}
  }
  function usable(){return !!current?.url&&current.owner===state&&state?.butterflyEnd?.card===current.card&&phase==='DREAM_END'}
  function save(){
    if(!usable())return;
    const a=document.createElement('a');a.href=current.url;a.download=current.filename;
    document.body.appendChild(a);a.click();a.remove();
  }
  async function share(){
    if(!usable()||!current.file)return;
    const token=current;
    try{await navigator.share({files:[token.file],title:'红墙引 · '+token.card.title})}
    catch(e){if(e.name!=='AbortError'&&token===current)byId('lifeCardStatus').textContent='暂不能调起分享，请先保存图片。'}
  }
  return {paint,reset,save,share};
})();
