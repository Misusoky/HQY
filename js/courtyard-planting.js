/* 种子和成长由本地存档结算，以可玩旬为单位。 */
const CourtyardPlanting=(()=>{
  const crops=Object.freeze({
    // 内务府。旧种子和地块直接按原 id 读档。
    yuchan:{name:'玉簪',item:'玉簪花',kind:'花',turns:2},
    wisteria:{name:'紫藤',item:'紫藤穗',kind:'花',turns:2},
    chrysanthemum:{name:'白菊',item:'白菊',kind:'花',turns:2},
    lotus:{name:'荷花',item:'荷花瓣',kind:'花',turns:2},
    osmanthus:{name:'桂花',item:'干桂花',kind:'花',turns:3},
    plum:{name:'白梅',item:'白梅香屑',kind:'香',turns:3},
    huangqi:{name:'黄芪',item:'黄芪',kind:'药',turns:2},
    baishao:{name:'白芍',item:'白芍',kind:'药',turns:3},
    licorice:{name:'甘草',item:'甘草',kind:'药',turns:2},
    bean:{name:'红豆',item:'红豆',kind:'食',turns:2},
    gourd:{name:'丝瓜',item:'丝瓜',kind:'食',turns:2},
    greens:{name:'青菜',item:'青菜',kind:'食',turns:2},
    // 东市
    hibiscus:{name:'木芙蓉',item:'木芙蓉枝',kind:'花',turns:3,shop:'eastMarket',price:5},
    crabapple:{name:'海棠',item:'海棠枝',kind:'花',turns:3,shop:'eastMarket',price:6},
    peony:{name:'芍药',item:'重瓣芍药',kind:'花',turns:2,shop:'eastMarket',price:5},
    jasmine:{name:'茉莉',item:'干茉莉',kind:'花',turns:3,shop:'eastMarket',price:6},
    danggui:{name:'当归',item:'当归',kind:'药',turns:2,shop:'eastMarket',price:4},
    pomegranate:{name:'石榴',item:'石榴',kind:'食',turns:3,shop:'eastMarket',price:5},
    // 西市
    snowOrchid:{name:'雪兰',item:'雪兰苗',kind:'花',turns:3,shop:'westMarket',price:6},
    redPlum:{name:'红梅',item:'红梅',kind:'花',turns:3,shop:'westMarket',price:6},
    honeysuckle:{name:'忍冬',item:'忍冬',kind:'花',turns:2,shop:'westMarket',price:4},
    snowTea:{name:'雪茶',item:'雪茶香芯',kind:'香',turns:3,shop:'westMarket',price:6},
    chestnut:{name:'荸荠',item:'荸荠',kind:'食',turns:2,shop:'westMarket',price:4},
    taro:{name:'芋头',item:'芋头',kind:'食',turns:2,shop:'westMarket',price:4}
  });
  const varieties=Object.entries(crops);
  const groups={花卉:'花',香药:'香药',果蔬:'食'};
  function useOf(c){
    if(c.kind==='花'&&kitchenMetaOf(c.item))return '赠礼或入菜';
    return {花:'赠礼',香:'合香',药:'制药',食:'下厨'}[c.kind];
  }
  function catalog(){
    return varieties.map(([,c])=>({种子:c.name,来源:c.shop==='eastMarket'?'东市':c.shop==='westMarket'?'西市':'内务府',
      银两:c.price,照料次数:c.turns,收成:c.item,用途:useOf(c)}));
  }
  const beds=['东畦','中畦','西畦'],cost=10,good=id=>Object.hasOwn(crops,id)?crops[id]:null;
  const turn=s=>Number.isSafeInteger(s?.turn)&&s.turn>=0?s.turn:0;
  const valid=i=>Number.isInteger(i)&&i>=0&&i<beds.length;
  const count=(g,id)=>Object.hasOwn(g.seeds,id)&&Number.isSafeInteger(g.seeds[id])?Math.max(0,g.seeds[id]):0;
  let selected=-1,requestOpen=false,purchase=null;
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
    const checked=Number.isSafeInteger(old.checked)&&old.checked<=turn(s)?old.checked:-1;
    const req=old.request,c=good(req?.id);
    const request=c&&!c.shop&&Number.isSafeInteger(req.arrival)&&req.arrival>0&&req.arrival>checked&&
      req.arrival<=turn(s)+1?{id:req.id,arrival:req.arrival}:null;
    return {v:2,plots,seeds:{...old.seeds},request,market:old.market||null,checked,
      lastRequest:Number.isSafeInteger(old.lastRequest)&&old.lastRequest<=turn(s)?old.lastRequest:request?request.arrival-1:-1};
  }
  const fail=message=>({ok:false,message});
  const done=(s,g,message)=>{s.courtyardPlanting=g;return {ok:true,message}};
  function request(s,id){
    const c=good(id),g=garden(s),now=turn(s);
    if(!c||c.shop)return fail('内务府没有这个品种。');
    if(g.request||g.lastRequest===now)return fail('这一旬已传过话了。');
    if(!Number.isSafeInteger(count(g,id)+1))return fail('请先整理种子。');
    g.request={id,arrival:now+1};g.lastRequest=now;
    return done(s,g,'已托人传话，下旬送来'+c.name+'种子。');
  }
  const shopRows=key=>varieties.filter(([,c])=>c.shop&&c.shop===key);
  function marketLeft(g,id,ym){
    const sold=g.market?.ym===ym?Number(g.market.sold?.[id]??0):0;
    return Number.isSafeInteger(sold)&&sold>=0?Math.max(0,2-sold):0;
  }
  function buy(s,key,id,ym){
    const c=good(id),g=garden(s);
    if(!c?.shop||c.shop!==key)return fail('这间铺子没卖这种种子。');
    if(ym!==marketKey(s))return fail('已经换月，请重看货架。');
    if(!marketLeft(g,id,ym))return fail('本月的种子已卖完。');
    const silver=Number(s.protagonist?.silver);
    if(!silverAmountValid(silver)||silver<c.price)return fail('银两不够。');
    if(!Number.isSafeInteger(count(g,id)+1))return fail('请先整理种子。');
    const sold=g.market?.ym===ym?{...g.market.sold}:{};
    sold[id]=(Number(sold[id])||0)+1;g.market={ym,sold};
    g.seeds[id]=count(g,id)+1;
    s.protagonist.silver=roundSilver(silver-c.price);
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
      if(!Number.isFinite(Number(s.energy))||Number(s.energy)<cost)return fail('精力不够。');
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
    if(order&&order.arrival<=now&&Number.isSafeInteger(count(g,order.id)+1)){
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
    // 采收只会叠加原件的数量或在尾部入库。撤回时不能替换行囊引用或改掉别的原物。
    const prev=s.courtyardPlanting,energy=s.energy,silver=s.protagonist.silver,items=s.inventory;
    const counts=Array.isArray(items)?items.map(it=>it?.count):null;
    let result,saved=false;
    try{
      result=fn();
      if(!result.ok){toast(result.message);return}
      saved=persistCurrent();
      if(!saved)return;
    }finally{
      if(!saved){
        if(prev===undefined)delete s.courtyardPlanting;else s.courtyardPlanting=prev;
        s.energy=energy;s.protagonist.silver=silver;
        if(counts){
          items.length=counts.length;
          counts.forEach((n,i)=>{if(items[i]&&items[i].count!==n)items[i].count=n});
        }
      }
    }
    syncActionState();UI.updateStatusbar();redraw();toast(result.message);
  }
  const canPlant=()=>!!state?.protagonist&&phase==='FOCUS_SELECT'&&Game._place==='courtyard';
  function render(){
    UI.renderSheet('种植',null,true);
    // 选西畦时列表可能刚好落在屏外，连同畦名一起移入视野。
    const bed=document.querySelector('.plant-picker')?.closest('.plant-bed');
    if(bed)bed.scrollIntoView({block:bed.offsetHeight>$('#sheetBody').clientHeight?'start':'nearest'});
  }
  function open(){if(!canPlant())return;selected=-1;requestOpen=false;UI.openSheet('种植');}
  function choose(i){if(!canPlant()||!valid(i)||garden(state).plots[i])return;selected=selected===i?-1:i;requestOpen=false;render();}
  function selectRequest(){if(!canPlant())return;requestOpen=!requestOpen;selected=-1;render();}
  function sendRequest(id){if(canPlant())commit(state,()=>request(state,id),()=>{requestOpen=false;render()});}
  function act(action,i,id){if(canPlant())commit(state,()=>change(state,action,i,id),()=>{selected=-1;render()});}
  async function buySeed(key,id){
    const c=good(id);
    if(!c?.shop||c.shop!==key||phase!=='FOCUS_SELECT'||Game._place!==key||!Game.canEnterCityPlace())return;
    if(purchase?.owner===state&&purchase.epoch===runEpoch)return;
    const ym=marketKey(),owner=state,player=state.protagonist,now=turn(state);
    if(!marketLeft(garden(state),id,ym)){toast('本月的种子已卖完。');return}
    const job=purchase={owner,epoch:runEpoch};
    try{
      if(!await Game.confirmCityPurchase(key,c.name+'种子',c.price,ym))return;
      if(purchase!==job||owner!==state||job.epoch!==runEpoch||state.protagonist!==player||now!==turn(state)||
        phase!=='FOCUS_SELECT'||Game._place!==key||!Game.canEnterCityPlace())return;
      commit(state,()=>buy(state,key,id,ym),()=>UI.refreshCityStall(key,-1));
    }finally{if(purchase===job)purchase=null}
  }
  function marketView(key){
    const rows=shopRows(key),g=garden(state),ym=marketKey();
    if(!rows.length)return '';
    return '<section class="sec market-section"><div class="sec-cap">种子铺</div>'+rows.map(([id,c])=>{
      const left=marketLeft(g,id,ym),short=(Number(state.protagonist.silver)||0)<c.price;
      return `<button type="button" class="npcrow market-row plant-market" ${!left||short?'disabled':''} onclick="CourtyardPlanting.buySeed('${key}','${id}')">
        <span class="nr-main"><span class="nr-name">${c.name}种子</span><span class="nr-role">照料 ${c.turns} 次 · ${c.item}可${useOf(c)}</span></span>
        <span class="nr-rel num">${!left?'售罄':c.price+' 两 · 余 '+left+(short?' · 银两不足':'')}</span></button>`;
    }).join('')+'</section>';
  }
  function filterSeeds(button){
    const picker=button.closest('.plant-picker');
    for(const tab of picker.querySelectorAll('[data-group]'))tab.setAttribute('aria-pressed',tab===button);
    for(const card of picker.querySelectorAll('.plant-seed'))card.hidden=!groups[button.dataset.group].includes(card.dataset.kind);
  }
  function picker(g,rows,i){
    const requesting=i===undefined;
    const filters=rows.length>6?Object.keys(groups).filter(k=>rows.some(([,c])=>groups[k].includes(c.kind))):[];
    const tabs=filters.length<2?'':`<div class="plant-filters" role="group" aria-label="种子分类">${filters.map((k,n)=>
      `<button type="button" data-group="${k}" aria-pressed="${n===0}" onclick="CourtyardPlanting.filterSeeds(this)">${k}</button>`).join('')}</div>`;
    const cards=rows.map(([id,c])=>{
      const action=requesting?`sendRequest('${id}')`:`act('sow',${i},'${id}')`;
      const held=count(g,id),hidden=tabs&&!groups[filters[0]].includes(c.kind),use=useOf(c);
      return `<button type="button" class="plant-seed" aria-label="${requesting?'请领':beds[i]+'种下'}${c.name}，现有${held}份，照料${c.turns}次收${c.item}，可${use}" data-kind="${c.kind}" ${hidden?'hidden':''} onclick="CourtyardPlanting.${action}">
        <span><b>${c.name}</b>${held?' ×'+held:''}</span><em>${use}</em>
        <small>照料 ${c.turns} 次 · ${c.item}</small></button>`;
    }).join('');
    return `<div class="plant-picker">${tabs}<div class="plant-seeds">${cards}</div></div>`;
  }
  function view(){
    const g=garden(state),now=turn(state),held=varieties.filter(([id])=>count(g,id));
    const order=g.request&&good(g.request.id);
    const summary=held.map(([id,c])=>c.name+' ×'+count(g,id)).join('、');
    const stock=held.length>2?`<details class="plant-stock"><summary>种子 · ${held.length} 种，共 ${held.reduce((n,[id])=>n+count(g,id),0)} 份</summary>${summary}</details>`:
      `<strong>${summary||'暂无种子'}</strong>`;
    const hint=order?'已托人领'+order.name+'，下旬到。':requestOpen?'点选一份，下旬送到。':'每旬可领一份，东西市另有花种。';
    const supply=`<section class="plant-bed"><div class="plant-row"><div>${requestOpen?'<strong>内务府领种</strong>':stock}<span>${hint}</span></div>
      <button class="btn btn-line" ${order||g.lastRequest===now?'disabled':''} aria-expanded="${requestOpen}" onclick="CourtyardPlanting.selectRequest()">${requestOpen?'收起':'传话领种'}</button></div>
      ${requestOpen?picker(g,varieties.filter(([,c])=>!c.shop)):''}</section>`;
    const plots=beds.map((name,i)=>{
      const p=g.plots[i],c=good(p?.crop),ripe=c&&p.progress>=c.turns,cared=p?.lastCare===now;
      const line=!c?(selected===i?'点选种子种在'+name:''):ripe?`可收${c.item} ×2`:`长势 ${p.progress}/${c.turns} · ${cared?'本旬已照料':p.progress===0?'本旬不照料将枯萎':'本旬待照料'}`;
      const button=!c?`<button class="btn btn-line" ${held.length?'':'disabled'} aria-expanded="${selected===i}" onclick="CourtyardPlanting.choose(${i})">${selected===i?'收起':'选种'}</button>`
        :ripe?`<button class="btn btn-primary" onclick="CourtyardPlanting.act('harvest',${i})">采收</button>`
        :cared?'':`<button class="btn btn-line" ${(Number(state.energy)||0)<cost?'disabled':''} onclick="CourtyardPlanting.act('tend',${i})">照料 · ${cost} 精力</button>`;
      return `<section class="plant-bed${c?(ripe?' plant-ripe':' plant-growing'):''}"><div class="plant-row">
        <div><strong><small>${name}</small>${c?.name||'空畦'}</strong>${line?'<span>'+line+'</span>':''}</div>${button}</div>
        ${!c&&selected===i?picker(g,held,i):''}</section>`;
    }).join('');
    return `<div class="plant-yard">${supply}${plots}<p class="sheet-note">每畦每旬可照料一次，耗 ${cost} 精力。漏一旬退一格，低于零枯萎。长成后随时可收两份。</p></div>`;
  }
  return {garden,request,buy,change,tick,open,choose,selectRequest,sendRequest,act,view,buySeed,marketView,filterSeeds,catalog,hasMarketSeeds:key=>shopRows(key).length>0};
})();
