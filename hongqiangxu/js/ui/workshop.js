'use strict';
const BagSections={
  衣饰:['fabric','adornment'],作品:['work'],随身:['story','prop'],膳食:['food','ingredient'],
  针线:['embroidery'],香药:['incense','medicine'],花料:['flower']
};
const bagNames={fabric:'衣料',adornment:'首饰与妆品',work:'成品',story:'旧物与信物',prop:'兑换所得',
  food:'食品',ingredient:'食材',embroidery:'绣物',incense:'香料',medicine:'药材',flower:'花料'};
function stockBag(it){return it.bag==='story'&&Dressing.partOf(it)?'adornment':it.bag||'story'}
function itemTip(it){
  return [it.quality,it.src,it.displayed?'已陈设':it.equipped?'已启用':it.pieceId?'信物':''].filter(Boolean).join(' · ');
}
function bagRow(it){
  return entryRow(it.name,itemTip(it),()=>UI.openSheet('物件',it.uid),it.count+' '+(it.unit||'件')+' ›','',{tag:'item'});
}
function bagTabs(tab){
  const seen=Object.keys(BagSections);
  return sections('行囊',seen,tab);
}
panes['行囊']=(tab='随身')=>{
  const s=state;
  const rows=BagSections[tab].map(k=>{
    const items=s.inventory.filter(x=>stockBag(x)===k);
    if(!items.length)return '';
    return cap(bagNames[k],items.length+' 种')+items.map(bagRow).join('');
  }).join('');
  const links=[];
  if(s.at==='home'&&!s.scene){
    if(tab==='衣饰')links.push(openPane('司衣坊','制衣'),action('对镜梳妆',()=>{UI.closeSheet();Fitting.open()}));
    if(tab==='香药'||tab==='针线')links.push(openPane('去做手作','备料',['craft',tab==='香药'?'香':'绣']));
    if(tab==='随身')links.push(openPane('积分兑换','积分兑换'),openPane('采买','采买'));
    if(tab==='膳食')links.push(cmd('去庭院下厨','go',['courtyard']));
  }
  return bagTabs(tab)+group(links)+(rows||empty('这一格还是空的。'));
};
function pawnable(it){
  return it.pawnable&&transferableStock(it)&&!it.pieceId&&pawnPrice(it)>0;
}
function pawnButton(it,count){
  const price=pawnPrice(it)*count;
  return action(count===1?'典卖一件':'全部典卖',()=>confirmBox('典卖'+it.name,'共 '+count+' 件，可得 '+price+' 两。',()=>UI.run('pawn',[it.uid,count],{after:()=>UI.back()}),'典卖'),
    {hint:price+' 两',tag:'pawn'});
}
panes['物件']=uid=>{
  const s=state,it=goods(uid);
  if(!it)return empty('这件东西已不在行囊中。');
  UI.label(it.name);
  const b=stockBag(it),prop=isPointShopProp(it),k=Keepsakes.lookup(s,it),canChange=!s.scene&&!s.mini&&s.at==='home';
  let out=cap(bagNames[b],it.count+' '+(it.unit||'件'))+
    [it.quality,it.src,...(it.traits||[]),...(it.matTags||[])].filter(Boolean).map(v=>tag(v)).join('')+
    [it.note,it.description,it.inscription,prop?SHOP_CATALOG[it.name]?.fx:it.effect,it.crafted?craftEffectDescription(it):''].filter(Boolean)
      .filter((v,i,a)=>a.indexOf(v)===i).map(v=>para(v)).join('');
  if(k)out+=cap('来历')+para(Keepsakes.line(s,it)||'亲手收下的信物。');
  const buttons=[],after=()=>{if(!goods(uid))UI.back()};
  if(canChange){
    if(it.durable)buttons.push(cmd(it.equipped?'收好':'启用','guard',[uid]));
    if(shopModeOf(it.name)==='post')buttons.push(openPane('去写信','书信',['寄信']));
    if(it.name==='邂逅笺'){
      const guest=parkSetting(s);
      if(guest)out+=cap('笺上写着',guest)+cmd('收回邂逅笺','parkPass',[uid,'']);
      const list=parkContacts(s);
      out+=cap('想遇见谁')+para('去御花园点「四处走走」。同一人本旬只见一次。未相见前可以改换人选。','note')+
        (list.map(x=>cmd(x.name,'parkPass',[uid,x.id],s.parkPass?.id===x.id?'已选':x.seen?'下旬再遇':effort(x.cost),{disabled:s.parkPass?.id===x.id})).join('')||empty('眼下没有方便相见的人。'));
    }
    if(it.hiddenFormula)buttons.push(openPane('托眼线送去','密用',[uid]));
    else if(it.usable&&!it.equipped&&!it.displayed&&!it.pieceId&&!it.mat&&it.name!=='同心结'&&it.name!=='迷魂香'){
      const food=b==='food'||it.cook;
      if(food||it.category==='香'||prop)
        buttons.push(cmd(food?'食用':it.category==='香'?'点香':'使用','use',[uid],food&&!it.dark?'恢复 '+foodRestoreOf(it)+' 精力':'',{after,disabled:food&&s.energy>=100}));
    }
    if(canDisplay(it))buttons.push(cmd(it.displayed?'收回行囊':'陈设在屋里','display',[uid]));
    if(b==='fabric'&&!it.displayed)buttons.push(openPane('送去制衣','裁衣',[uid]));
    if(b==='adornment'&&dressingAllowed(it))buttons.push(action('带去梳妆台',()=>{UI.closeSheet();Fitting.open(it)}));
  }
  if(!s.scene&&['home','blackMarket'].includes(s.at)&&pawnable(it)){
    buttons.push(pawnButton(it,1));if(it.count>1)buttons.push(pawnButton(it,it.count));
  }
  if(b==='food'&&s.at==='kitchen'&&!s.scene)buttons.push(cmd('尝一尝','use',[uid],'',{after,disabled:s.energy>=100}));
  if(it.crafted&&it.craftFx==='recovery')out+=para('在太医院可送给已经知道正在养病的人。','note');
  if(it.name==='迷魂香')out+=para('只可当面询问可核实的旧事。','note');
  if(giftAllowed(it))out+=para('可以在会面时送给对方。','note');
  return out+group(buttons);
};
panes['积分兑换']=()=>{
  const s=state;
  return cap('本局积分',s.protagonist.points+' 分')+
    para('物件换得后收在行囊的随身一栏。','note')+
    Object.entries(SHOP_CATALOG).map(([key,data])=>{
      const held=data.mode==='guard'&&s.inventory.some(x=>x.name===key);
      return entryRow(key,data.fx,()=>confirmBox('换取'+key,'要用去本局 '+data.cost+' 积分。',()=>UI.run('redeem',[key]),'换取'),
        held?'已持有':data.cost+' 分','',{disabled:held||s.protagonist.points<data.cost,tag:'redeem'});
    }).join('');
};
function swapKeeping(key,...args){
  const y=$('#sheetBody').scrollTop;
  UI.swap(key,...args);$('#sheetBody').scrollTop=y;
}
function workPick(group,now,fn,format=x=>x){
  return '<div class="work-pick">'+group.map(x=>action(format(x),()=>fn(x),{pressed:x===now,cls:'ink-act'})).join('')+'</div>';
}
function aidNames(){
  const s=state,cs=kitchenMaidCooks(s);
  return {cs,names:Object.fromEntries(cs.map(r=>[r.id,r.name]))};
}
panes['备料']=(kind='craft',category,names=[],energy=20,form,maid='')=>{
  const s=state,kitchen=kind==='cook';
  UI.label(kitchen?'小厨房':'手作');
  const max=kitchen?COOK_MAX_KINDS:CRAFT_MAX_KINDS;
  const enable=type=>craftSkillValue(type)>0,typeName={绣:'针线',香:'合香',药:'制药'};
  category=kitchen?'食':category||Object.keys(typeName).find(enable)||'绣';
  const header=kitchen?'':tabs([...Object.keys(typeName).map(k=>[k,typeName[k]]),...(knownFormulas().length?[['秘','夹页']]:[])],category,k=>UI.swap('备料',kind,k));
  if(category==='秘')return header+formulaCards();
  const source=(kitchen?kitchenMaterialsInBag():craftMaterialsInBag()).filter(x=>x.kind===category);
  form??=FORMS[category][0];
  const onHand=names.filter(n=>source.some(m=>m.name===n));
  const choose=(list=onHand,power=energy,style=form,chef=maid)=>swapKeeping('备料',kind,category,list,power,style,chef);
  const selected=cap(kitchen?'选食材':'选材料',onHand.length+' / '+max);
  const {cs,names:known}=aidNames();
  const options=source.length?group(source.map(m=>{
    const active=onHand.includes(m.name);
    return action(m.name,()=>choose(active?onHand.filter(n=>n!==m.name):[...onHand,m.name]),{tag:'mat',pressed:active,hint:'余 '+m.count+' · '+['','寻常','精巧','珍稀','难得'][m.tier],disabled:!active&&onHand.length>=max});
  })):empty(kitchen?'还没有食材。每月可在住处领取份例。':'手上没有合适的料子，可领份例或采买。');
  const preview=(kitchen?cookValidate:craftValidate)({materials:onHand,energy,inspiration:form,mode:maid?'maid':'self',maidId:maid});
  const fee=preview.data.energyCost??preview.data.energy;
  const issue=!kitchen&&!enable(category)?'须先习得'+craftSkillsFor(category)[0]+'。':preview.errors[0];
  const chefs=kitchen?cap('掌勺')+workPick(['',...cs.map(c=>c.id)],maid,id=>choose(onHand,energy,form,id),id=>known[id]||'亲手做')+
    (!cs.length?para('先在当值簿安排一名宫女负责膳食，便可请她帮忙。','note'):''):'';
  const chosen=onHand.join('、')||'尚未选料';
  return header+selected+options+(source.length?cap('做法')+workPick(FORMS[category],form,v=>choose(onHand,energy,v))+chefs+
    (!maid?cap('投入精力','现余 '+s.energy)+workPick([10,20,30,40,50],energy,v=>choose(onHand,v)):'')+
    (issue?para(issue,'note'):preview.data.discount?para('针线房有人帮忙，省去 '+preview.data.discount+' 点精力。','note'):'')+
    '<div class="work-tray">'+cmd(maid?'交给'+known[maid]:kitchen?'生火':HANDWORK[category],'make',[kind,onHand,energy,form,maid],
      chosen+(fee?' · '+effort(fee):''),{disabled:!!issue||!!maid&&hereToday('askCook'),cls:'ink-act accent',close:true})+'</div>':'')+
    (!kitchen?group(openPane('采买','采买'),openPane('才艺修习','才艺修习')):'');
};


panes['制衣']=()=>{
  const fabrics=state.inventory.filter(it=>it.bag==='fabric'),orders=state.wardrobeOrders||[];
  return cap('司衣坊','每件工钱二十两')+
    para('整匹衣料可以送去裁衣，交过工钱，下旬送到梳妆台。','note')+
    (orders.length?cap('在做')+orders.map(x=>tag(Wardrobe.byId.get(x.id).name)).join(''):'')+
    cap('现有衣料',fabrics.length+' 种')+
    (fabrics.length?fabrics.map(it=>entryRow(it.name,Wardrobe.styles.filter(k=>Wardrobe.match(state,it,k).code==='ok').join('、')||'暂无新款',
      ()=>UI.openSheet('裁衣',it.uid),'余 '+it.count,'',{tag:'fabric'})).join(''):empty('先领取份例，备下一匹料子。'));
};
panes['裁衣']=uid=>{
  const s=state,it=goods(uid);
  if(!it)return empty('这匹料子已经送走了。');
  UI.label(it.name);
  return cap('择款交料','二十两工钱')+
    Wardrobe.styles.map(k=>{
      const m=Wardrobe.match(s,it,k),ok=m.code==='ok';
      if(!ok)return entryRow(k,m.message,null,'');
      const v=m.recipe;
      return entryRow(k+' · '+v.name,v.description,()=>confirmBox('送交司衣坊',it.name+'，另付二十两，下旬可取'+v.name+'。',()=>{
        UI.run('tailor',[uid,k],{after:()=>UI.back()});
      },'交付'),'制衣','',{tag:'tailor',disabled:s.protagonist.silver<20});
    }).join('');
};
function stockRow(name,price,left,info){
  return entryRow(name,info,()=>UI.run('purchase',[name,1]),left?price+' 两　余 '+left:'售罄','',
    {disabled:!left||price>state.protagonist.silver,tag:'purchase'});
}
function marketHeader(where){
  return cap(where,state.protagonist.silver+' 两')+para('点一次买一件。每月初重新进货。','note');
}
function cityStock(tab){
  const at=state.at,rows=cityMarketStalls(at),seeds=Object.entries(CourtyardPlanting.crops).filter(([,c])=>c.shop===at);
  const head=marketHeader(moveLabel(at)),pages=[...rows.map(x=>x.label),...(seeds.length?['种子']:[])];
  tab??=pages[0];
  const menu=sections('采买',pages,tab);
  if(tab==='种子'){
    const g=CourtyardPlanting.garden(state);
    return head+menu+seeds.map(([id,c])=>{
      const left=CourtyardPlanting.marketLeft(g,id,marketKey());
      return entryRow(c.name,'照料 '+c.turns+' 次可收 '+c.item,()=>UI.run('plant',['buy',0,id]),left?c.price+' 两　余 '+left:'售罄','',
        {disabled:!left||c.price>state.protagonist.silver,tag:'seed'});
    }).join('');
  }
  return head+menu+rows.find(x=>x.label===tab).goods.map(row=>{
    const [name,price,,kind]=row;
    const desc=kind==='ornament'?Dressing.stock(name)?.description:kind==='mat'?({绣:'绣料',香:'香料',药:'药材',花:'花料'})[CRAFT_MATERIALS[name]?.kind]:kind==='curio'?'市井玩意':kind==='fine'?'精巧小食':'时令小食';
    return stockRow(name,price,cityMarketStock(state,at,row),desc);
  }).join('');
}
panes['采买']=tab=>{
  const s=state;
  if(s.at==='blackMarket')return blackMarketStock();
  if(['eastMarket','westMarket'].includes(s.at))return cityStock(tab);
  const filters={绣料:x=>x.matKind==='绣',香料:x=>x.matKind==='香',药材:x=>x.matKind==='药',杂货:x=>!x.mat&&x.origin!=='ornament',妆饰:x=>x.origin==='ornament'};
  tab??='绣料';
  return marketHeader('本月采买')+sections('采买',Object.keys(filters),tab)+
    (bazaar().filter(filters[tab]).map(m=>stockRow(m.name,m.price,m.left,[m.tier,m.desc||m.matTags?.join('、')].filter(Boolean).join(' · '))).join('')||empty('本月暂无货品。'));
};
function seedPlan(c){
  return '照料 '+c.turns+' 次可收 '+c.item+'两份';
}
panes['种植']=(tab='花圃')=>{
  const s=state,rule=CourtyardPlanting,g=rule.garden(s),courtyard=s.at==='courtyard';
  const menu=sections('种植',['花圃','取种','种子匣'],tab);
  const go=courtyard?'':para('这里是御花园，种子和花圃都在自家住处的庭院里。','note');
  if(tab==='取种')return menu+go+cap('托内务府捎带','每旬可要一种')+
    (g.request?para('下旬送来'+rule.crops[g.request.id].name+'种子。'):'')+
    group(Object.entries(rule.crops).filter(([,c])=>!c.shop).map(([id,c])=>cmd(c.name,'plant',['request',0,id],seedPlan(c),
      {disabled:!courtyard||g.lastRequest===s.turn||!!g.request})));
  if(tab==='种子匣')return menu+go+Object.entries(rule.crops).map(([k,c])=>entryRow(c.name,seedPlan(c)+'\n'+(c.shop?'取自'+moveLabel(c.shop):'可向内务府索取'),null,'余 '+(g.seeds[k]||0))).join('');
  return menu+go+para('从播种这旬起，记得每旬照料。搁下一旬长势倒退一格，再无人过问，幼苗会枯萎。','note')+
    rule.beds.map((bed,i)=>{
      const plot=g.plots[i],c=rule.crops[plot?.crop];
      if(!c)return cap(bed,'空畦')+(courtyard?
        (Object.values(g.seeds).some(Boolean)?openPane('挑种播下','播种',[i]):action('去取种',()=>UI.swap('种植','取种'),{tag:'seed-list'})):'');
      const ripe=plot.progress>=c.turns;
      return cap(bed+' · '+c.name,plot.progress+' / '+c.turns)+
        '<div class="seed-meter">'+Array.from({length:c.turns},(_,j)=>'<i class="'+(j<plot.progress?'alive':'')+'"></i>').join('')+'</div>'+
        (courtyard?(ripe?cmd('采收'+c.item,'plant',['harvest',i]):cmd('松土浇水','plant',['tend',i],plot.lastCare===s.turn?'本旬已照料':effort(rule.cost),{disabled:plot.lastCare===s.turn||s.energy<rule.cost})):'');
    }).join('');
};
panes['播种']=i=>{
  const g=CourtyardPlanting.garden(state);
  UI.label(CourtyardPlanting.beds[i]+' · 播种');
  return stack(Object.entries(g.seeds).filter(([,n])=>n>0).map(([id,n])=>{
    const c=CourtyardPlanting.crops[id];
    return cmd(c.name+' · 余 '+n,'plant',['sow',i,id],seedPlan(c),{after:()=>UI.back()});
  }));
};
panes['内侍与宫女']=()=>{
  const s=state,rows=servantRows(s),quota=servantQuota(s.protagonist.rank),full=rows.length>=quota;
  return cap('本宫当值',rows.length+' / '+quota)+
    rows.map(({id,sv})=>entryRow(actorName(id)+(s.maid===id?' · 近侍':''),sv.job+' · 擅长'+sv.skill+'　好感 '+affinity(id),
      ()=>UI.openSheet('差事',id),'›',faceMark(id),{tag:'servant'})).join('')+
    para(full?'本宫随侍已足。':'内务府可按位份拨人。','note');
};
function recruitStaff(){
  const s=state,full=servantRows(s).length>=servantQuota(s.protagonist.rank);
  return s.at==='palaceOffice'&&!full?cap('请拨人手','每旬一人')+
    group(Object.entries({maid:'宫女',eunuch:'内侍',matron:'嬷嬷'}).map(([k,label])=>cmd(label,'staff',[k],'',{disabled:hereToday('staff')}))):'';
}
panes['差事']=id=>{
  const s=state,n=s.npcs[id],sv=n.servant;
  UI.label(actorName(id));
  const leader=id!==s.maid&&servantHasJob(sv,'贴身')&&sv.role==='maid';
  return speechHead(id,personBond(id))+para(sv.story||sv.origin||'')+
    group(s.at==='home'&&meetingPlace(id)&&openPane('唤来交代','拜访',[id],effort(meetingCost(id))),
      openPane('看往来','人物',[id,'往来']))+
    cap('差事',sv.job)+
    (['home','courtyard'].includes(s.at)?group(...Object.keys(SERVANT_JOBS).map(job=>{
      const blocked=dutyRoom(id,job),current=sv.job===job;
      return cmd(job,'duty',[id,job],current?'在任':blocked||'',{disabled:!!blocked,pressed:current});
    }),leader&&cmd('留在近前传话','duty',[id,'lead'])):para('回住处再分派差事。','note'));
};


function blackMarketStock(){
  const s=state,held=s.inventory.filter(pawnable);
  return cap('旧货铺','余银 '+s.protagonist.silver+' 两')+
    stack(BLACK_MARKET_GOODS.map(b=>cmd(b.name,'shadow',[b.id],b.price+' 两',{disabled:s.protagonist.silver<b.price})))+
    para('残方只在藏书阁夹页里。香道过六十或医术过八十，才看得明白。','note')+
    (s.plans.some(p=>p.status==='draft'&&p.route==='frame')?openPane('与摊主另谈凭据','暗流账',['筹谋']):'')+
    cap('可典卖')+(held.map(bagRow).join('')||empty('身上没有能出手的东西。'));
}
function formulaCards(){
  return knownFormulas().map(f=>cap(f.title,'需要 '+f.material)+f.products.map(p=>
    entryRow(p.name,p.effect,()=>UI.run('recipe',[p.id]),effort(HIDDEN_FORMULA_ENERGY),'',
      {tag:'recipe',disabled:!craftInventoryCount(f.material)||state.energy<HIDDEN_FORMULA_ENERGY})).join('')).join('');
}
panes['密用']=uid=>{
  const names=courtList().filter(spyAvailable),it=goods(uid);
  return para('须交给对方宫里的人。事后眼线更易被察觉。')+
    (names.length?stack(names.map(id=>action(actorName(id),()=>confirmBox('交出'+it.name,
      '交给'+actorName(id)+'宫里的眼线。'+it.effect,()=>UI.run('secret',[uid,id],{close:true}),'交付'),{hint:effort(HIDDEN_FORMULA_USE_COST)}))):
      empty('先到对方宫中安插眼线。'));
};
panes['问话']=()=>{
  const q=state.scene,used=q.mist||[],uid=state.inventory.find(x=>x.name==='迷魂香')?.uid||'';
  return cap(q.mist?'接着问':'用一份迷魂香',q.mist?'尚可问 '+(3-used.length)+' 次':effort(focusEnergyCost('使用道具')))+
    para('只问她亲身经历的事。若被当面识破，恐怕要伤和气。','note')+
    stack(Object.entries({visit:'问她最近同谁来往',writing:'问近来是否有人查账',taste:'问她自己的喜好'}).filter(([k])=>!used.includes(k)).map(([k,label])=>
      cmd(label,'interact',['mist',uid,k])));
};
