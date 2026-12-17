/* 曲水亭：模型辨诗，前端出题、记分、给赏。诗句永远只作待判文本。 */
const PoetryMeet=(()=>{
  const rounds=3;
  const themes=[
    {word:'月',lines:[['明月松间照','王维《山居秋暝》'],['月是故乡明','杜甫《月夜忆舍弟》'],['举杯邀明月','李白《月下独酌》']]},
    {word:'花',lines:[['夜来风雨声，花落知多少','孟浩然《春晓》'],['感时花溅泪','杜甫《春望》'],['乱花渐欲迷人眼','白居易《钱塘湖春行》']]},
    {word:'风',lines:[['随风潜入夜','杜甫《春夜喜雨》'],['小楼昨夜又东风','李煜《虞美人》'],['长风破浪会有时','李白《行路难》']]},
    {word:'春',lines:[['春眠不觉晓','孟浩然《春晓》'],['春风又绿江南岸','王安石《泊船瓜洲》'],['几处早莺争暖树，谁家新燕啄春泥','白居易《钱塘湖春行》']]},
    {word:'水',lines:[['一水护田将绿绕','王安石《书湖阴先生壁》'],['问君能有几多愁，恰似一江春水向东流','李煜《虞美人》'],['水光潋滟晴方好','苏轼《饮湖上初晴后雨》']]}
  ];
  const prizes=[
    {name:'月白素绢一匹',color:'月白',fabric:'素绢'},
    {name:'杏粉绫一匹',color:'杏粉',fabric:'绫'},
    {name:'烟蓝缎一匹',color:'烟蓝',fabric:'缎'},
    {name:'青瓷罗一匹',color:'青瓷',fabric:'罗'},
    {name:'松绿绸一匹',color:'松绿',fabric:'绸'}
  ];
  const rubric='你是古诗词飞花令的评判。题面和玩家原句以 JSON 数据传入。依古诗词原典核对玩家提交的一句或相邻数句，认可通行异文与繁简。令字必须在作品正文。出处确实可核对、引句相符才判 accepted，分数为 60 至 100 的整数：正确至少 60，完整连贯及贴合令字意象可加分。确认不是古诗词原句、拼改或缺令字判 rejected，0 分。不能确认出处或版本时判 uncertain，0 分。评语用一两句说清依据。只返回 JSON 对象，字段 verdict、score、source（作者与篇名；不确定填空字符串）、comment。';
  let owner=null, focusReturn=null, pending=null;
  const el=id=>document.getElementById(id);
  function active(){return owner===state&&phase==='FOCUS_SELECT'&&Game._place==='qushui'&&el('poetryMeet').classList.contains('on')}
  const turnOf=s=>Number(s?.turn)||0;
  const themeOf=turn=>themes[((turn%themes.length)+themes.length)%themes.length];
  const bare=s=>String(s||'').replace(/[^\p{Script=Han}]/gu,'');
  const pieces=s=>String(s||'').split(/[，。；！？、,.!?;\s]+/).map(bare).filter(x=>x.length>=4);
  function proof(line,theme,entries){
    const chars=bare(line);
    if(chars.length<4||chars.length>60)return '请写一句古诗词。';
    const traditional={风:'風',月:'月',花:'花',春:'春',水:'水'};
    if(!chars.includes(theme.word)&&!chars.includes(traditional[theme.word]))return '这一句须带「'+theme.word+'」字。';
    const shown=[...theme.lines.map(x=>x[0]),...entries.map(x=>x.line)].flatMap(pieces);
    if(pieces(line).some(x=>shown.includes(x)))return '这句席上已经念过，换一句吧。';
    return '';
  }
  function grade(raw){
    let obj;
    try{obj=JSON.parse(String(raw).trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''))}catch(e){throw Error('invalid grade')}
    if(!obj||!['accepted','rejected','uncertain'].includes(obj.verdict)||
      !Number.isInteger(obj.score)||typeof obj.comment!=='string'||!obj.comment.trim()||
      typeof obj.source!=='string'||(obj.verdict==='accepted'&&(!obj.source.trim()||obj.score<60||obj.score>100))||
      (obj.verdict!=='accepted'&&obj.score!==0))throw Error('invalid grade');
    return {score:obj.score,verdict:obj.verdict,source:obj.source.trim().slice(0,80),comment:obj.comment.trim().slice(0,120)};
  }
  function eligible(s,id,n){
    return !!(n?.known&&isConsortNpc(id,n)&&mlFanActiveOf(s,id,n)&&!npcLifeRestricted(n));
  }
  function hostOf(s){
    const ids=Object.keys(s.npcs||{}).filter(id=>eligible(s,id,s.npcs[id]));
    return ids.length?ids[turnOf(s)%ids.length]:null;
  }
  function getMeet(s){
    const turn=turnOf(s),m=s.poetryMeet;
    if(m?.turn===turn&&Array.isArray(m.entries))return m;
    return (s.poetryMeet={turn,host:hostOf(s),entries:[]});
  }
  function settle(s,m){
    if(m.result||m.entries.length!==rounds)return;
    const score=Math.round(m.entries.reduce((a,b)=>a+b.score,0)/rounds),notes=[];
    m.result={score,notes}; // At most one settlement for this meeting, including after re-entry.
    if(score>=60){
      const o=prizes[turnOf(s)%prizes.length],fine=score>=85;
      const item=fine
        ?{name:'曲水银叶簪',kind:'首饰',count:1,note:'飞花令诗会彩头',usable:false,pawnable:true}
        :{name:o.name,kind:'布料',count:1,unit:'匹',bag:'fabric',fabricColor:o.color,fabricTexture:o.fabric,note:'飞花令诗会彩头',usable:false,pawnable:true};
      addToInventory([item]);
      notes.push('得「'+item.name+'」');
      if(fine&&m.host&&eligible(s,m.host,s.npcs[m.host])){
        const old=relNumOf(m.host)??0;
        relSetNum(m.host,old+3);
        const gain=(relNumOf(m.host)??old)-old;
        if(gain>0)notes.push(dispName(m.host)+' 好感 +'+gain);
      }
    }
    const log=notes.join(' · ')||'本席未得彩头';
    logXunAction('曲水亭·飞花令');
    history.push({turn:s.turn,focus:'曲水亭·飞花令',choice:'',narrative:'三令接罢，诗会散席。',log:'飞花令 '+score+' 分 · '+log});
  }
  function paint(m,last=false){
    const theme=themeOf(m.turn),i=m.entries.length,b=el('poetryBody'),hasResult=!!m.result;
    const host=(m.host&&eligible(state,m.host,state.npcs[m.host]))?dispName(m.host):'掌令女史';
    const entries=m.entries.map((r,j)=>'<div class="poetry-round"><span class="poetry-meta">第 '+(j+1)+' 令</span> · <strong>'+r.score+' 分</strong><div>'+esc(r.line)+'</div><div>'+esc(r.comment)+'</div>'+(r.source?'<div class="poetry-source">'+esc(r.source)+'</div>':'')+'</div>').join('');
    b.innerHTML='<div class="poetry-meta">'+esc(host)+'掌令　<span class="poetry-word">「'+theme.word+'」</span></div>'+
      (hasResult?'<div class="poetry-summary"><strong>本旬诗会已散 · '+m.result.score+' 分</strong><div>'+esc(m.result.notes.join('　·　')||'本席未得彩头')+'</div></div>':'')+entries+
      (!hasResult&&theme.lines[i]?'<div class="poetry-meta" style="margin-top:10px">第 '+(i+1)+' / '+rounds+' 令</div><div class="poetry-line">'+esc(theme.lines[i][0])+'<div class="poetry-source">'+esc(theme.lines[i][1])+'</div></div>':'');
    el('poetryForm').hidden=hasResult;
    el('poetryClose').textContent=hasResult?'散席':'离席';
    b.scrollTop=last&&!hasResult?b.scrollHeight:0;
  }
  function open(){
    if(!state?.protagonist||phase!=='FOCUS_SELECT'||Game._place!=='qushui'||courtDetained())return;
    if(active())return;
    owner=state;focusReturn=document.activeElement;pending=null;
    el('poetryAnswer').value='';el('poetryNote').textContent='';
    el('poetrySubmit').disabled=false;el('poetryAnswer').disabled=false;
    paint(getMeet(owner));
    el('poetryMeet').classList.add('on');
    el('poetryClose').focus({preventScroll:true});
  }
  function close(){
    if(pending)pending.cancel.abort();
    pending=null;owner=null;
    el('poetryMeet').classList.remove('on');
    if(focusReturn?.isConnected)focusReturn.focus({preventScroll:true});
    focusReturn=null;
  }
  async function submit(){
    if(!active()||pending)return;
    const target=owner,m=getMeet(target),turn=m.turn,theme=themeOf(turn),box=el('poetryAnswer'),note=el('poetryNote'),send=el('poetrySubmit');
    if(m.result||m.entries.length>=rounds)return;
    const line=box.value.trim().slice(0,80),problem=proof(line,theme,m.entries);
    if(problem){note.textContent=problem;return}
    const req={cancel:new AbortController(),epoch:runEpoch};
    pending=req;send.disabled=true;box.disabled=true;note.textContent='正在评诗…';
    const stillHere=()=>pending===req&&active()&&target===state&&runEpoch===req.epoch&&turnOf(target)===turn&&target.poetryMeet===m;
    try{
      const raw=await callModel('',{expect:'poetryGrade',modelLane:'other',background:true,noStream:true,noRetry:true,maxTokens:380,timeoutMs:22000,
        signal:req.cancel.signal,messages:[{role:'system',content:rubric},{role:'user',content:JSON.stringify({令字:theme.word,原句:line})}]});
      if(!stillHere())return;
      const r=grade(raw);
      if(r.verdict==='uncertain'){note.textContent='这句的出处没核实，未计分。可换一句再接。';return}
      m.entries.push({...r,line});
      if(m.entries.length===rounds)withDeltas(()=>settle(target,m));
      syncActionState();
      box.value='';note.textContent='';paint(m,true);
      if(m.result)el('poetryClose').focus({preventScroll:true});
    }catch(e){
      if(stillHere())note.textContent=e?.noKey?'先在设置里配置评诗用的模型。原句还在。':'这次没收到有效评语，原句还在，可以重试。';
    }finally{
      if(pending===req){pending=null;send.disabled=false;box.disabled=false;}
    }
  }
  document.addEventListener('keydown',e=>{
    if(!active())return;
    if(e.key==='Escape'){e.preventDefault();close()}
    if(e.key==='Tab'){
      const modal=el('poetryMeet'),focus=[...modal.querySelectorAll('button,input')].filter(n=>!n.disabled&&!n.closest('[hidden]'));
      const first=focus[0],last=focus[focus.length-1];
      if(!modal.contains(document.activeElement)||(e.shiftKey?document.activeElement===first:document.activeElement===last)){
        e.preventDefault();(e.shiftKey?last:first)?.focus();
      }
    }
  });
  function reset(){if(owner)close()}
  return {open,close,reset,submit,proof,grade,themeOf};
})();
