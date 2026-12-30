'use strict';
const Opening=(()=>{
  const names=['宋明珠','沈清和','叶红棠','方宛如','陆含章','姜月白','赵采蘩','杜令仪','林思齐','齐晚晴','许知意','苏小满','程南枝','温盈袖','罗照雪','崔怀瑾','唐疏桐'];
  const pages=['题名','身世','才艺','定志','帝心'],attrs=['体质','才华','外貌'];
  let i=0,p=null;
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const one=xs=>xs[seed()%xs.length];
  const sum=xs=>Object.values(xs).reduce((a,b)=>a+b,0);
  function open(){
    i=0;p={name:one(names),family:0,face:0,aim:'tong',emperor:seed()%EMP_PRESETS.length,attributes:[65,63,62],skills:{琴:20,书:20}};
    $('#screen-start').classList.remove('active');
    $('#screen-creation').classList.add('active');
    render();
  }
  function change(k,value){p[k]=value;render(true)}
  function reroll(){
    if(!i){p.name=one(names.filter(n=>n!==p.name));p.face=seed()%START_FACES.length}
    if(i===1)p.family=(p.family+1+seed()%(CR_FAMILIES.length-1))%CR_FAMILIES.length;
    if(i===2){
      p.attributes=attrs.map(()=>CR_ATTR_BASE);for(let n=0;n<CR_ATTR_POINTS;n++)p.attributes[seed()%attrs.length]++;
      const first=one(ART_SKILLS),amount=CR_SKILL_STEP*(1+seed()%(CR_SKILL_POINTS/CR_SKILL_STEP-1));
      p.skills={[first]:amount,[one(ART_SKILLS.filter(k=>k!==first))]:CR_SKILL_POINTS-amount};
    }
    if(i===3)p.aim=one(MAIN_LINE_IDS.filter(k=>k!==p.aim));
    if(i===4)p.emperor=(p.emperor+1+seed()%(EMP_PRESETS.length-1))%EMP_PRESETS.length;
    render();
  }
  function named(){
    if(!/^[\p{Script=Han}]{2,6}$/u.test(p.name))throw new RuleError('请留下二至六个汉字的姓名。');
    return true;
  }
  function step(n){
    if(n<0){$('#screen-creation').classList.remove('active');$('#screen-start').classList.add('active');return}
    if(n>0)named();
    if(n>=pages.length){
      const enter=()=>{Archive.start(seed(),p);UI.settleStart()};
      if(Archive.slot(0))confirmBox('启新卷','新的一局会替换本机自动存档，手动存档仍会保留。',enter,'入宫');
      else enter();
      return;
    }
    i=n;render();
  }
  function appearance(){
    return '<div class="portrait-paper"><img alt="入宫小像" src="'+portraitPath(p.face)+'"><span>'+faceName(p.face)+'</span></div>'+
      '<div class="ink-name"><label for="givenName">姓名</label><input id="givenName" type="text" autocomplete="off" spellcheck="false" maxlength="12" value="'+htmlAttr(p.name)+'" placeholder="二至六个汉字"><span>十八岁</span></div>'+
      '<div class="ink-faces">'+START_FACES.map((k,x)=>action('<img alt="" src="'+portraitPath(x)+'"><span>'+faceName(x)+'</span>',()=>change('face',x),{cls:'ink-face-choice',pressed:p.face===x,raw:true})).join('')+'</div>';
  }
  const faceName=x=>!x?'初妆':Dressing.heads.makeup[START_FACES[x]];
  const portraitPath=x=>assetURL('assets/appearance/portraits/'+START_FACES[x]+'.webp');
  function tile(title,desc,more,selected,fn,cls=''){
    return action('<b>'+esc(title)+'</b><span>'+esc(desc)+'</span><small>'+esc(more)+'</small><i></i>',fn,
      {raw:true,cls:'ink-tile '+cls,pressed:selected});
  }
  function families(){
    return '<div class="ink-tiles">'+CR_FAMILIES.map((f,x)=>tile(f.k,f.d,courtLabel(f.rank)+' · 银 '+f.silver+' 两',x===p.family,()=>change('family',x))).join('')+'</div>';
  }
  function talents(){
    function control(label,score,minus,plus,less,more){
      return '<div class="ink-counter"><label>'+esc(label)+'</label>'+
        action('−',minus,{cls:'counter-act',aria:label+'减',disabled:!less})+'<b>'+score+'</b>'+
        action('＋',plus,{cls:'counter-act',aria:label+'加',disabled:!more})+'</div>';
    }
    const rest=CR_ATTR_BASE*attrs.length+CR_ATTR_POINTS-sum(p.attributes),left=CR_SKILL_POINTS-sum(p.skills);
    return cap('天资','余 '+rest+' 点')+'<div class="counters">'+attrs.map((k,x)=>
      control(k,p.attributes[x],()=>{p.attributes[x]--;render(true)},()=>{p.attributes[x]++;render(true)},p.attributes[x]>CR_ATTR_BASE,rest)).join('')+'</div>'+
      cap('才艺 · 至多两门','余 '+left+' 点')+'<div class="counters talents">'+ART_SKILLS.map(k=>
        control(CR_SKILLNAME[k],p.skills[k]||0,()=>{p.skills[k]-=CR_SKILL_STEP;if(!p.skills[k])delete p.skills[k];render(true)},
          ()=>{p.skills[k]=(p.skills[k]||0)+CR_SKILL_STEP;render(true)},p.skills[k],left&&(p.skills[k]||Object.keys(p.skills).length<CR_SKILL_MAX))).join('')+'</div>'+
      action('重新分配',()=>{p.attributes=attrs.map(()=>CR_ATTR_BASE);p.skills={};render(true)},{cls:'ink-link'});
  }
  function aims(){
    return '<div class="ink-tiles aims">'+MAIN_LINE_IDS.map(k=>{
      const a=MAIN_LINES[k];
      return tile(a.name,a.wish,a.buff+'。'+a.longBuff,p.aim===k,()=>change('aim',k));
    }).join('')+'</div>';
  }
  function emperor(){
    const f=CR_FAMILIES[p.family],e=EMP_PRESETS[p.emperor];
    return '<div class="ink-emperor"><h3>'+esc(e.name)+'</h3>'+para(e.desc)+'</div>'+
      '<div class="emperor-choices">'+EMP_PRESETS.map((a,x)=>action(a.name,()=>change('emperor',x),
        {hint:OPENING_TRAITS[x],pressed:p.emperor===x})).join('')+'</div>'+
      '<div class="name-scroll"><img alt="" src="'+portraitPath(p.face)+'"><span><b>'+esc(p.name)+'</b>　'+esc(f.k)+' · '+esc(courtLabel(f.rank))+
      '<br>'+MAIN_LINES[p.aim].name+'　'+esc(Object.keys(p.skills).map(x=>CR_SKILLNAME[x]).join('、'))+'</span></div>';
  }
  function render(keep=false){
    const box=$('#creationBody'),top=box.scrollTop;
    $('#creationHead').textContent=['留一张小像','从何处来','入宫前所学','此生所愿','帝王性情'][i];
    draw('#leafs',()=>pages.map((x,n)=>action(x,()=>step(n),{cls:'leaf-no',pressed:n===i})).join(''));
    draw(box,[appearance,families,talents,aims,emperor][i]);
    const el=$('#givenName');if(el)el.addEventListener('input',()=>p.name=el.value.trim());
    $('#creationNext').textContent=i===4?'入宫':'下一步';
    box.scrollTop=keep?top:0;
    if(!keep&&!options.reduce)box.animate?.([{opacity:.25,transform:'translateY(6px)'},{opacity:1}],{duration:280,easing:'ease-out'});
  }
  return {open,prev:()=>step(i-1),next:()=>step(i+1),reroll};
})();
Object.assign(clicks,{new:Opening.open,prev:Opening.prev,next:Opening.next,draw:Opening.reroll});
