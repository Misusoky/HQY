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
  function draw(card,closing=''){
    const paper=document.createElement('canvas'),ctx=paper.getContext('2d');
    if(!ctx)return null;
    const width=1080,ink='#3f3029',cinnabar='#873b31',bronze='#88613d';
    const type=(px,bold=false)=>{ctx.font=(bold?'600 ':'')+px+'px "Zhuque Fangsong","Zhuque Fangsong Complete","Songti SC","Noto Serif SC","STSong","SimSun",serif'};
    const measure=(v,size,w=852)=>{type(size);return lines(ctx,String(v||''),w)};
    const title=measure(card.title,90),name=measure(card.name,54),identity=measure(card.rank+'　·　入宫'+card.tenure,42);
    type(42);
    const honors=[];let honorLine='';
    for(const value of card.achievements||[]){
      for(const chunk of measure(value,42)){
        const next=honorLine?honorLine+'　·　'+chunk:chunk;
        if(honorLine&&ctx.measureText(next).width>852){honors.push(honorLine);honorLine=chunk}else honorLine=next;
      }
    }
    if(honorLine)honors.push(honorLine);
    const bio=measure('　　'+card.biography,44),final=closing?measure('　　'+closing,39):[];
    const height=Math.max(1320,635+title.length*113+name.length*66+identity.length*56+honors.length*58+bio.length*62+final.length*54+(final.length?113:0));
    paper.width=width;paper.height=height;
    const wash=ctx.createLinearGradient(0,0,width,height);
    wash.addColorStop(0,'#f2e4ca');wash.addColorStop(.5,'#fff9eb');wash.addColorStop(1,'#eee0c8');
    ctx.fillStyle=wash;ctx.fillRect(0,0,width,height);
    // 细金双线、朱印与四角回纹，保留熟绢留白。
    ctx.strokeStyle=cinnabar;ctx.lineWidth=4;ctx.strokeRect(24,24,width-48,height-48);
    ctx.strokeStyle='#b89a6e';ctx.lineWidth=2;ctx.strokeRect(38,38,width-76,height-76);
    ctx.strokeStyle='#c4ab85';ctx.lineWidth=1;ctx.strokeRect(51,51,width-102,height-102);
    function corner(x,y,angle){
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      ctx.strokeStyle='#b79c74';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(0,108);ctx.lineTo(0,0);ctx.lineTo(108,0);
      ctx.lineTo(108,15);ctx.lineTo(19,15);ctx.lineTo(19,87);ctx.lineTo(4,87);ctx.stroke();
      ctx.beginPath();ctx.moveTo(32,32);ctx.lineTo(59,32);ctx.lineTo(59,47);ctx.lineTo(47,47);ctx.lineTo(47,59);ctx.lineTo(32,59);ctx.closePath();ctx.stroke();ctx.restore();
    }
    corner(63,63,0);corner(width-63,63,Math.PI/2);
    corner(width-63,height-63,Math.PI);corner(63,height-63,-Math.PI/2);
    function rule(y){
      ctx.strokeStyle='#b89a6e';ctx.lineWidth=2;
      for(const [a,b] of [[118,506],[574,962]]){ctx.beginPath();ctx.moveTo(a,y);ctx.lineTo(b,y);ctx.stroke()}
      ctx.save();ctx.translate(540,y);ctx.rotate(Math.PI/4);ctx.fillStyle=cinnabar;ctx.fillRect(-8,-8,16,16);ctx.restore();
    }
    function write(str,y,size,color=ink,x=width/2,bold=false){
      type(size,bold);ctx.fillStyle=color;ctx.textAlign=x===width/2?'center':'left';ctx.fillText(str,x,y);
    }
    const section=(label,y)=>{write(label,y,34,cinnabar,width/2,true);return y+57};
    write('红 墙 引  ·  人 生 纪',112,33,bronze);
    let y=225;
    for(const line of title){write(line,y,90,cinnabar,width/2,true);y+=113}
    y-=40;rule(y);y+=79;
    for(const line of name){write(line,y,54,ink,width/2,true);y+=66}
    for(const line of identity){write(line,y,42,bronze);y+=56}
    y+=14;rule(y);y+=54;
    y=section('生 平 所 得',y);
    for(const line of honors){write(line,y,42);y+=58}
    y+=4;rule(y);y+=56;
    y=section('一 生 小 传',y);
    for(const line of bio){write(line,y,44,ink,114);y+=62}
    if(final.length){y+=5;rule(y);y+=51;y=section('终 章',y);for(const line of final){write(line,y,39,ink,114);y+=54}}
    const foot=Math.max(y+20,height-105);
    write(card.date+'　记',foot,32,bronze,151);
    ctx.fillStyle=cinnabar;ctx.fillRect(width-258,foot-52,111,69);
    ctx.strokeStyle='#f4dbb7';ctx.lineWidth=1;ctx.strokeRect(width-252,foot-46,99,57);
    write('落 幕',foot-7,34,'#fff3dd',width-242);
    return paper;
  }
  function reset(){
    if(current?.url)URL.revokeObjectURL(current.url);
    current=null;
    const img=byId('lifeCardImage');
    img.onerror=null;img.removeAttribute('src');img.hidden=true;
    byId('lifeCard').hidden=true;
  }
  function paint(s,closing=''){
    reset();
    const card=LifeEndings.sealCard(s);
    if(!card)return;
    const token=current={owner:s,card};
    const box=byId('lifeCard'),status=byId('lifeCardStatus'),img=byId('lifeCardImage');
    const save=byId('lifeSave'),send=byId('lifeShare');
    box.hidden=false;save.disabled=true;send.hidden=true;
    const plain=[card.title,card.name+' · '+card.rank+' · 入宫'+card.tenure,
      card.achievements.join('　·　'),card.biography,closing,card.date].filter(Boolean).join('\n');
    byId('lifeCardText').textContent=plain;byId('lifeCardText').hidden=false;
    const fail=()=>{if(current===token)status.textContent='此处无法制图，可复制上方小传保存。'};
    status.textContent='正在装裱结局卡…';
    try{
      const canvas=draw(card,closing);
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
        status.textContent='也可长按图片保存，回到标题可重看终章。';img.src=token.url;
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
