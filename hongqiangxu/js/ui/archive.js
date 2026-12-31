'use strict';
function setChoice(delta){
  options=saveSettings({...options,...delta});
  styleOptions();
  if('sfx'in delta)Sfx.setEnabled(options.sfx);
  if('music'in delta||'track'in delta){
    if(options.music)BGM.setTrack(options.track,true);else BGM.stop();
  }
  UI.panel(true);
}
function loadArchive(idx){
  const load=()=>{Archive.load(idx);UI.settleStart();toast('已读入'+(idx?'手动档 '+idx:'自动档'))};
  if(idx&&Archive.slot(0))confirmBox('读入手动档 '+idx,'这份进度将成为新的自动档。',load,'读档');
  else load();
}
clicks.continue=()=>loadArchive(0);
function saveSlot(idx){
  const go=()=>{Archive.save(idx);toast('已写入手动档 '+idx);UI.panel(true)};
  if(Archive.slot(idx))confirmBox('覆盖手动档 '+idx,'此处的旧进度将由当前一局替换。',go,'覆盖');
  else go();
}
function download(blob,name){
  const a=document.createElement('a'),src=URL.createObjectURL(blob);
  a.href=src;a.download=name;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(src),30000);
}
function exportArchive(idx){
  const raw=Archive.exportText(idx),head=Archive.parse(raw).summary;
  download(new Blob([raw],{type:'application/json;charset=utf-8'}),'红墙序-'+head.name+'-'+head.time+'-'+head.rev+'.json');
}
$('#loadFile').addEventListener('change',async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file)return;
  const epoch=runEpoch;
  try{
    requireGame(file.size<=Archive.maxSize*4,'文件太大，请选择《红墙序》的存档。');
    const raw=await file.text();
    if(epoch!==runEpoch)return;
    const header=Archive.parse(raw).summary;
    confirmBox('导入《红墙序》存档',header.name+' · '+header.rank+'\n'+header.time+'\n导入会替换自动档，六个手动档照旧保留。',()=>{
      Archive.resume(raw);UI.settleStart();toast('进度已还原。');
    },'导入');
  }catch(e){messageError(e)}
});
panes['设置']=(tab='存档')=>{
  const common=tabs(['存档','音乐','阅读',...(state?['历法','回封面']:[])],tab,k=>k==='回封面'?UI.start():UI.swap('设置',k));
  const toggle=(key,label)=>entryRow(label,'',()=>setChoice({[key]:!options[key]}),options[key]?'开　●':'关　○','',{pressed:options[key]});
  if(tab==='历法')return common+palaceSchedule();
  if(tab==='阅读')return common+cap('对白速度')+group(...[['slow','慢读'],['normal','平常'],['instant','整句显示']].map(([speed,label])=>
    action(label,()=>setChoice({speed}),{pressed:speed===options.speed})))+toggle('large','放大正文')+toggle('reduce','减弱动效')+
    toggle('guides','首次操作提示')+
    entryRow('重新看提示','只清除已读标记，随时可以从问号回看',()=>{
      PanelGuides.clear();if(!options.guides)setChoice({guides:true});toast('下次打开时会重新提示。');
    })+
    entryRow('成就与绘卷','本机各局共藏',()=>UI.openSheet('藏卷'))+
    entryRow('玩法索引','宫历、拜访、查案与离线存档',()=>UI.openSheet('索引'))+
    '<p id="packageState" class="ink-copy note">'+esc(packageStatus)+'</p>';
  if(tab==='音乐')return common+toggle('sfx','界面音效')+toggle('music','背景音乐')+cap('曲目')+
    group(...BGM_TRACKS.map(r=>action('曲目 · '+r.name,()=>setChoice({music:true,track:r.id}),{pressed:options.track===r.id})));
  const slots=[];
  for(let i=0;i<=Archive.slots;i++){
    const s=Archive.slot(i),label=i?'手动档 '+i:'自动档';
    const actions=[];
    if(state&&i)actions.push(action('存档',()=>saveSlot(i),{cls:'slot-act',tag:'save-'+i}));
    if(s&&!s.damaged){
      actions.push(action('读档',()=>loadArchive(i),{cls:'slot-act',tag:'load-'+i}));
      actions.push(action('导出',()=>exportArchive(i),{cls:'slot-act',tag:'export-'+i}));
    }
    const valid=s&&!s.damaged;
    const time=valid?s.time+(s.end?' · 已落幕':''):s?'存档损坏，未读取':'空';
    slots.push('<section class="slot"><div><h3>'+label+'</h3><small>'+esc(time)+'</small></div>'+
      (valid?'<p>'+esc(s.name)+' · '+esc(s.rank)+'</p>':'')+
      (actions.length?'<nav aria-label="'+label+'">'+actions.join('')+'</nav>':'')+'</section>');
  }
  return common+(Archive.temporary?para('本页只能临时保存。关闭前请导出到文件。','note'):'')+
    group(state&&action('导出当前一局',()=>exportArchive(),{tag:'export'}),action('导入存档',()=>$('#loadFile').click(),{tag:'import'}))+
    slots.join('');
};
Object.assign(clicks,{settings:()=>UI.openSheet('设置')});
panes['藏卷']=()=>{
  const c=Archive.catalog();
  return cap('成就',c.honors.length+' / '+Object.keys(BADGES).length)+(c.honors.map(k=>entryRow(...BADGES[k],null,'已得')).join('')||empty('尚未获得成就。'))+
    cap('落幕',c.ends.length+' / '+Object.keys(LifeEndings.routes).length)+(c.ends.map(k=>tag(LifeEndings.routes[k].label)).join('')||empty('尚无落幕。'));
};
panes['索引']=()=>[
 ['宫历','每月上、下两旬。在住处滑到右侧床榻歇下，先度过这一夜。快进按月行进。'],
 ['住处','横移可见梳妆台、份例、书案、宫门、庭院、膳桌与床榻。每旬可传膳三次。顶栏时间下收着大事记和旬报。'],
 ['拜访','从宫门出门到六宫、养心殿等处。拜访后可继续交谈、交割礼物、相邀或求援。需要另约的事记在宫务的行事簿里。'],
 ['来往','轮值的王爷和侍卫会在曲水亭、御花园、马球场及宫门现身。相熟后，可在住处致信相邀。未赴约时先去信说明。'],
 ['宫斗','在六宫查探，在内务府调原簿。按案卷所记到经手处核对存根，再请人作证。传闻不能单独作证，锦囊只提供思路。'],
 ['迁宫与晋位','顶栏位份可查缺额、功绩和晋位窗口。迁宫在内务府办理。中宫的簿册若能托付，数年后她还会再问你一件事。'],
 ['离线进度','每次行动后存到本机。更换浏览器、清理站点或移动文件以前，先在设置中导出存档。只有《红墙序》的文件可以读入。']
].map(([k,t])=>cap(k)+para(t)).join('');
