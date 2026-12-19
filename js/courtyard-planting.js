/* 种子和成长由本地存档结算，以可玩旬为单位。 */
const CourtyardPlanting=(()=>{
  const crops=Object.freeze({
    yuchan:{name:'玉簪',item:'玉簪花',kind:'花',turns:2,use:'赠礼'},
    plum:{name:'白梅',item:'白梅香屑',kind:'香',turns:3,use:'合香'},
    huangqi:{name:'黄芪',item:'黄芪',kind:'药',turns:2,use:'制药'},
    baishao:{name:'白芍',item:'白芍',kind:'药',turns:3,use:'制药'},
    bean:{name:'红豆',item:'红豆',kind:'食',turns:2,use:'下厨'},
    gourd:{name:'丝瓜',item:'丝瓜',kind:'食',turns:2,use:'下厨'},
    hibiscus:{name:'木芙蓉',item:'木芙蓉枝',kind:'花',turns:3,use:'赠礼',shop:'eastMarket',price:5},
    chestnut:{name:'荸荠',item:'荸荠',kind:'食',turns:2,use:'下厨',shop:'westMarket',price:4}
  });
  const beds=['东畦','中畦','西畦'],cost=10,good=id=>Object.hasOwn(crops,id)?crops[id]:null;
  const turn=s=>Number.isSafeInteger(s?.turn)&&s.turn>=0?s.turn:0;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<beds.length;
  const count=(g,id)=>Object.hasOwn(g.seeds,id)&&Number.isSafeInteger(g.seeds[id])?Math.max(0,g.seeds[id]):0;
  let selected=-1,requestOpen=false;
  function garden(s,now=turn(s)){
    const old=s.courtyardPlanting||{};
    const plots=beds.map((_,i)=>{
      const p=old.plots?.[i],c=good(p?.crop);
      if(!c)return null;
      if(old.v===2&&Number.isInteger(p.progress)&&p.progress>=0){
        return {crop:p.crop,progress:Math.min(c.turns,p.progress),lastCare:Number.isSafeInteger(p.lastCare)?Math.min(now,p.lastCare):-1};
      }
      if(!Number.isSafeInteger(p.sown)||p.sown<0||p.sown>now)return null;
      // 留下旧版已长成的作物，更新后下一旬才开始按新规衰退。
      return {crop:p.crop,progress:Math.min(c.turns,now-p.sown),lastCare:now};
    });
    return {v:2,plots,seeds:{...old.seeds},request:old.request||null,
      lastRequest:Number.isSafeInteger(old.lastRequest)?old.lastRequest:-1,market:old.market||null,
      checked:Number.isSafeInteger(old.checked)?old.checked:-1};
  }
  const fail=message=>({ok:false,message});
  const done=(s,g,message)=>{s.courtyardPlanting=g;return {ok:true,message}};
  function request(s,id){
    const c=good(id),g=garden(s),now=turn(s);
    if(!c||c.shop)return fail('内务府没有这个品种。');
    if(g.request||g.lastRequest===now)return fail('这一旬已传过话了。');
    g.request={id,arrival:now+1};g.lastRequest=now;
    return done(s,g,'已托人传话，下旬送来'+c.name+'种子。');
  }
  const shopRows=key=>Object.entries(crops).filter(([,c])=>c.shop===key);
  function marketLeft(g,id,ym){return Math.max(0,2-(g.market?.ym===ym?Number(g.market.sold?.[id])||0:0));}
  function buy(s,key,id,ym){
    const c=good(id),g=garden(s);
    if(!c||c.shop!==key)return fail('这间铺子没卖这种种子。');
    if(!marketLeft(g,id,ym))return fail('本月的种子已卖完。');
    const silver=Number(s.protagonist?.silver)||0;
    if(silver<c.price)return fail('银两不够。');
    const sold=g.market?.ym===ym?{...g.market.sold}:{};
    sold[id]=(Number(sold[id])||0)+1;g.market={ym,sold};
    g.seeds[id]=count(g,id)+1;
    s.protagonist.silver=silver-c.price;
    return done(s,g,'已买下'+c.name+'种子，支银 '+c.price+' 两。');
  }
  function change(s,action,i,id){
    if(!s?.protagonist||!valid(i))return fail('这畦地找不到了。');
    const g=garden(s),p=g.plots[i],now=turn(s);
    if(action==='sow'){
      const c=good(id);
      if(p||!c||!count(g,id))return fail('请选空畦和已有的种子。');
      g.seeds[id]=count(g,id)-1;
      g.plots[i]={crop:id,progress:0,lastCare:-1};
      return done(s,g,'已种下'+c.name+'，这旬记得照料。');
    }
    if(!p)return fail('这畦还没种东西。');
    const c=good(p.crop),ripe=p.progress>=c.turns;
    if(action==='tend'){
      if(ripe||p.lastCare===now)return fail('这畦本旬无需再照料。');
      if((Number(s.energy)||0)<cost)return fail('精力不够。');
      s.energy=Number(s.energy)-cost;
      p.progress++;p.lastCare=now;
      return done(s,g,p.progress===c.turns?c.name+'已经长成，可以采收了。':c.name+'的长势进了一格。');
    }
    if(action!=='harvest'||!ripe)return fail('还没到采收的时候。');
    const meta=c.kind==='食'?kitchenMetaOf(c.item):CRAFT_MATERIALS[c.item];
    if(!craftPushItemTo(s,{name:c.item,count:2,note:'庭院收成',src:'庭院种植',
      mat:true,matKind:c.kind,matTier:meta?.tier||1,matTags:meta?.tags||[],usable:false,pawnable:true}))
      return fail('行囊未能收下，稍后再来采收。');
    g.plots[i]=null;
    return done(s,g,'收得「'+c.item+'」×2，已收入行囊。');
  }
  function tick(s,previousTurn){
    if(!s.courtyardPlanting)return [];
    const now=turn(s),g=garden(s,previousTurn),news=[];
    if(now<=previousTurn||g.checked>=now)return news;
    g.checked=now;
    const order=g.request;
    if(order&&order.arrival<=now&&good(order.id)&&!good(order.id).shop){
      g.seeds[order.id]=count(g,order.id)+1;g.request=null;
      news.push({id:'seed',text:'内务府送来'+good(order.id).name+'种子一份，可到庭院播种。'});
    }
    g.plots.forEach((p,i)=>{
      if(!p||p.progress>=good(p.crop).turns||p.lastCare===previousTurn)return;
      if(--p.progress<0){
        g.plots[i]=null;
        news.push({id:'wilt-'+i,text:'庭院'+beds[i]+'的'+good(p.crop).name+'上旬无人照料，已经枯萎。'});
      }
    });
    s.courtyardPlanting=g;
    return news;
  }
  function commit(s,fn,redraw){
    const prev=s.courtyardPlanting,energy=s.energy,silver=s.protagonist.silver,
      inventory=s.inventory.map(it=>({...it}));
    const result=fn();
    if(!result.ok){toast(result.message);return;}
    if(!persistCurrent()){
      if(prev===undefined)delete s.courtyardPlanting;else s.courtyardPlanting=prev;
      s.energy=energy;s.protagonist.silver=silver;s.inventory=inventory;
      return;
    }
    syncActionState();UI.updateStatusbar();redraw();toast(result.message);
  }
  const canPlant=()=>!!state?.protagonist&&phase==='FOCUS_SELECT'&&Game._place==='courtyard';
  const render=()=>UI.renderSheet('种植',null,true);
  function open(){if(!canPlant())return;selected=-1;requestOpen=false;UI.openSheet('种植');}
  function choose(i){if(!canPlant()||!valid(i)||garden(state).plots[i])return;selected=selected===i?-1:i;requestOpen=false;render();}
  function selectRequest(){if(!canPlant())return;requestOpen=!requestOpen;selected=-1;render();}
  function sendRequest(id){if(canPlant())commit(state,()=>request(state,id),()=>{requestOpen=false;render()});}
  function act(action,i,id){if(canPlant())commit(state,()=>change(state,action,i,id),()=>{selected=-1;render()});}
  function buySeed(key,id){
    if(phase!=='FOCUS_SELECT'||Game._place!==key||!Game.canEnterCityPlace())return;
    commit(state,()=>buy(state,key,id,marketKey()),()=>UI.refreshCityStall(key,-1));
  }
  function marketView(key){
    const rows=shopRows(key),g=garden(state),ym=marketKey();
    if(!rows.length)return '';
    return '<section class="sec market-section"><div class="sec-cap">种子铺</div>'+rows.map(([id,c])=>{
      const left=marketLeft(g,id,ym),short=(Number(state.protagonist.silver)||0)<c.price;
      return `<button type="button" class="npcrow market-row" ${!left||short?'disabled':''} onclick="CourtyardPlanting.buySeed('${key}','${id}')"><span class="nr-main"><span class="nr-name">${c.name}种子</span><span class="nr-role">宫外品种 · 收成可${c.use}</span></span><span class="nr-rel num">${!left?'售罄':c.price+' 两 · 余 '+left}</span></button>`;
    }).join('')+'</section>';
  }
  function view(){
    const g=garden(state),now=turn(state);
    const seedSummary=Object.entries(crops).filter(([id])=>count(g,id)).map(([id,c])=>c.name+' ×'+count(g,id)).join('、');
    const order=g.request&&good(g.request.id);
    const supply=`<section class="plant-bed"><div class="plant-row"><div><strong>种子</strong><span>${seedSummary||'暂无种子'}</span><span>${order?'已托人领'+order.name+'，下旬到。':'内务府另领，不随份例发。宫外集市另有品种。'}</span></div><button class="btn btn-line" ${order||g.lastRequest===now?'disabled':''} aria-expanded="${requestOpen}" onclick="CourtyardPlanting.selectRequest()">传话领种</button></div>${
      requestOpen?'<div class="plant-seeds">'+Object.entries(crops).filter(([,c])=>!c.shop).map(([id,c])=>
        `<button type="button" class="itemrow plant-seed" onclick="CourtyardPlanting.sendRequest('${id}')"><span><b>${c.name}</b><small>需照料 ${c.turns} 次 · ${c.item}可${c.use}</small></span><span class="cnt">请领一份</span></button>`).join('')+'</div>':''
    }</section>`;
    const plots=beds.map((name,i)=>{
      const p=g.plots[i],c=good(p?.crop),ripe=c&&p.progress>=c.turns,cared=p?.lastCare===now;
      const line=!c?'请选择已有种子':ripe?'已长成 · 可收 2 份':`长势 ${p.progress}/${c.turns} · ${cared?'本旬已照料':p.progress===0?'再不照料就会枯萎':'本旬待照料'}`;
      const button=!c?`<button class="btn btn-line" ${seedSummary?'':'disabled'} aria-expanded="${selected===i}" onclick="CourtyardPlanting.choose(${i})">${selected===i?'收起':'选种'}</button>`
        :ripe?`<button class="btn btn-primary" onclick="CourtyardPlanting.act('harvest',${i})">采收</button>`
        :cared?'':`<button class="btn btn-line" ${(Number(state.energy)||0)<cost?'disabled':''} onclick="CourtyardPlanting.act('tend',${i})">照料 · 10 精力</button>`;
      const seeds=!c&&selected===i?'<div class="plant-seeds">'+Object.entries(crops).filter(([id])=>count(g,id)).map(([id,seed])=>
        `<button type="button" class="itemrow plant-seed" onclick="CourtyardPlanting.act('sow',${i},'${id}')"><span><b>${seed.name}</b><small>现有 ${count(g,id)} 份 · 需照料 ${seed.turns} 次</small></span><span class="cnt">种下</span></button>`).join('')+'</div>':'';
      return `<section class="plant-bed${c?(ripe?' plant-ripe':' plant-growing'):''}"><div class="plant-row"><div><small>${name}</small><strong>${c?.name||'空畦'}</strong><span>${line}</span></div>${button}</div>${seeds}</section>`;
    }).join('');
    return '<div class="plant-yard"><p class="sheet-note">每畦每旬可照料一次，耗 10 精力，长势加一格。过旬未照料减一格，低于零就枯萎。长成以后可随时收。</p>'+supply+plots+'</div>';
  }
  return {garden,request,buy,change,tick,open,choose,selectRequest,sendRequest,act,view,buySeed,marketView,hasMarketSeeds:key=>shopRows(key).length>0};
})();
