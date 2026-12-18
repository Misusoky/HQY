/* 庭院三畦。进度按实际跨过的回合计，两种日历流速共用。 */
const CourtyardPlanting=(()=>{
  const crops=Object.freeze({
    yuchan:{name:'玉簪',item:'玉簪花',kind:'花',cost:2,turns:2,use:'可送人'},
    plum:{name:'白梅',item:'白梅香屑',kind:'香',cost:4,turns:3,use:'收后制成香材，可用来合香'},
    huangqi:{name:'黄芪',item:'黄芪',kind:'药',cost:3,turns:2,use:'可用来制药'},
    baishao:{name:'白芍',item:'白芍',kind:'药',cost:4,turns:3,use:'可用来制药'},
    bean:{name:'红豆',item:'红豆',kind:'食',cost:2,turns:2,use:'可带去小厨房'},
    gourd:{name:'丝瓜',item:'丝瓜',kind:'食',cost:3,turns:2,use:'可带去小厨房'}
  });
  const bedNames=['东畦','中畦','西畦'],tendCost=2;
  let selected=-1;
  const turnOf=s=>Number.isSafeInteger(s?.turn)&&s.turn>=0?s.turn:0;
  const validIndex=i=>Number.isInteger(i)&&i>=0&&i<bedNames.length;
  function plot(s,i){
    const p=s?.courtyardPlanting?.plots?.[i];
    if(!validIndex(i)||!p||!Object.hasOwn(crops,p.crop)||!Number.isSafeInteger(p.sown)||p.sown<0||p.sown>turnOf(s))return null;
    return {...p,remaining:Math.max(0,p.sown+crops[p.crop].turns-turnOf(s))};
  }
  function savePlot(s,i,row){
    const plots=bedNames.map((_,n)=>{
      const p=plot(s,n);
      return p?{crop:p.crop,sown:p.sown,tended:p.tended===true}:null;
    });
    plots[i]=row;
    s.courtyardPlanting={plots};
  }
  const fail=message=>({ok:false,message});
  function change(s,action,i,crop){
    if(!s?.protagonist||!validIndex(i))return fail('这畦地找不到了。');
    const p=plot(s,i);
    if(action==='sow'){
      if(p||!Object.hasOwn(crops,crop))return fail('请选一畦空地和要种的种子。');
      const c=crops[crop],silver=Number(s.protagonist.silver)||0;
      if(silver<c.cost)return fail('银两不够。');
      s.protagonist.silver=silver-c.cost;
      savePlot(s,i,{crop,sown:turnOf(s),tended:false});
      return {ok:true,message:'已种下'+c.name};
    }
    if(!p)return fail('这畦还没种东西。');
    const c=crops[p.crop];
    if(action==='tend'){
      if(!p.remaining||p.tended===true)return fail('这畦无需再照料。');
      if((Number(s.energy)||0)<tendCost)return fail('精力不够。');
      s.energy=Number(s.energy)-tendCost;
      savePlot(s,i,{crop:p.crop,sown:p.sown,tended:true});
      return {ok:true,message:'照料好了，收成会多一份。'};
    }
    if(action!=='harvest'||p.remaining)return fail('还没到采收的时候。');
    const count=p.tended===true?2:1;
    const meta=c.kind==='食'?kitchenMetaOf(c.item):CRAFT_MATERIALS[c.item];
    const item=craftPushItemTo(s,{name:c.item,count,note:'庭院收成',src:'庭院种植',
      mat:true,matKind:c.kind,matTier:meta?.tier||1,matTags:meta?.tags||[],usable:false,pawnable:true});
    if(!item)return fail('行囊未能收下，稍后再来采收。');
    savePlot(s,i,null);
    return {ok:true,message:'收得「'+c.item+'」×'+count+'，已收入行囊。'};
  }
  function due(s){
    return bedNames.flatMap((bed,i)=>{
      const p=plot(s,i);
      return p&&p.sown+crops[p.crop].turns===turnOf(s)?[{i,text:'庭院'+bed+'的'+crops[p.crop].name+'可以采收了。'}]:[];
    });
  }
  function canAct(){return !!state?.protagonist&&phase==='FOCUS_SELECT'&&Game._place==='courtyard';}
  function open(){if(!canAct())return;selected=-1;UI.openSheet('种植');}
  function choose(i){if(!canAct()||!validIndex(i)||plot(state,i))return;selected=selected===i?-1:i;UI.renderSheet('种植',null,true);}
  function act(action,i,crop){
    if(!canAct())return;
    const prev=state.courtyardPlanting,energy=state.energy,silver=state.protagonist.silver;
    const inventory=action==='harvest'?state.inventory.map(it=>({...it})):null;
    const result=change(state,action,i,crop);
    if(!result.ok){toast(result.message);return;}
    if(!persistCurrent()){
      if(prev===undefined)delete state.courtyardPlanting;else state.courtyardPlanting=prev;
      state.energy=energy;state.protagonist.silver=silver;
      if(inventory)state.inventory=inventory;
      return;
    }
    selected=-1;syncActionState();UI.updateStatusbar();UI.renderSheet('种植',null,true);toast(result.message);
  }
  function view(){
    const beds=bedNames.map((bed,i)=>{
      const p=plot(state,i),c=p&&crops[p.crop],empty=!c;
      const line=empty?'还空着':p.remaining?'还需 '+p.remaining+' 旬'+(p.tended?' · 已照料':''):'可采收 · '+(p.tended?2:1)+' 份';
      const button=empty?'<button class="btn btn-line" aria-expanded="'+(selected===i)+'" onclick="CourtyardPlanting.choose('+i+')">'+(selected===i?'收起':'选种')+'</button>'
        :p.remaining?(p.tended?'':'<button class="btn btn-line" onclick="CourtyardPlanting.act(\'tend\','+i+')" '+((Number(state.energy)||0)<tendCost?'disabled':'')+'>照料 · '+tendCost+' 精力</button>')
        :'<button class="btn btn-primary" onclick="CourtyardPlanting.act(\'harvest\','+i+')">采收</button>';
      const seeds=empty&&selected===i?'<div class="plant-seeds">'+Object.entries(crops).map(([key,seed])=>
        '<button type="button" class="itemrow plant-seed" onclick="CourtyardPlanting.act(\'sow\','+i+',\''+key+'\')" '+((Number(state.protagonist.silver)||0)<seed.cost?'disabled':'')+'><span><b>'+seed.name+'</b><small>'+seed.turns+' 旬 · '+seed.item+' · '+seed.use+'</small></span><span class="cnt">种下 · '+seed.cost+' 两</span></button>').join('')+'</div>':'';
      return '<section class="plant-bed'+(p?(p.remaining?' plant-growing':' plant-ripe'):'')+'"><div class="plant-row"><div><small>'+bed+'</small><strong>'+(c?.name||'空畦')+'</strong><span>'+line+'</span></div>'+button+'</div>'+seeds+'</section>';
    }).join('');
    return '<div class="plant-yard"><p class="sheet-note">庭院有三畦地。种下就会长，成熟后随时来收。每茬照料一次，可多收一份。</p><p class="plant-money">现有 '+esc(Number(state.protagonist.silver)||0)+' 两</p>'+beds+'</div>';
  }
  return {plot,change,due,open,choose,act,view};
})();
