/* 仅内测：编辑当前存档数值与缺失的才艺、人物关系。未按应用的改动不会存档。 */
const DevNumbers=(()=>{
  const host='dev.hongqiangyin-preview.pages.dev',backupKey='sgd_dev_numeric_backup_v1';
  const own=(o,k)=>o!=null&&typeof o==='object'&&Object.hasOwn(o,k);
  const denied=new Set(['__proto__','constructor','prototype']);
  const supported=()=>location.hostname===host;
  const canEdit=()=>supported()&&!!state?.protagonist&&phase==='FOCUS_SELECT';
  const get=id=>document.getElementById(id);
  const quick={energy:'精力',vitality:'气血',formulaVitality:'气血',formulaVitalityMax:'气血上限',maxVitality:'气血上限',constitutionBase:'气血根基',体质:'气血（体质）',qi:'气血',silver:'银两',points:'积分',turn:'旬数',favor:'好感／恩宠',loyalty:'忠诚',fear:'忌惮',bond:'好感',value:'数值',purity:'成色',qty:'数量',count:'数量',age:'年龄',stage:'阶段',rank:'位份',year:'年份',month:'月份'};
  const stateLabels={protagonist:'主角',attributes:'属性',skills:'才艺',inventory:'行囊',items:'物品',npcs:'宫中人物',relationships:'人物关系',npcLife:'宫中动态',heirs:'子女',time:'日期',library:'藏书',mainLine:'命途',pregnancy:'身孕',servant:'宫人',butterflyTask:'蝶笺'};
  Object.assign(quick,{favorability:'好感',merit:'功绩',appearance:'外貌',talent:'才华',wisdom:'慧心',affection:'亲近',maxEnergy:'精力上限',paid:'已付',serial:'旬号',level:'等级',exposure:'暴露程度',amount:'数额',price:'价格',familiarity:'熟练度',learned:'学识',etiquette:'礼仪',body:'体魄',dependence:'依赖',birthTurn:'出生旬',dueTurn:'到期旬',startTurn:'起始旬',endTurn:'结束旬',monthIndex:'月份序号',meetCount:'见面次数'});
  Object.assign(stateLabels,{rankProg:'晋位',emperor:'皇帝',servants:'宫人',repertoire:'手上作品',skillWorks:'才艺功课',wisdomPractice:'实练进度',allowance:'份例',factions:'派系',imperialFavor:'宠爱',hidden:'隐情',profile:'人物档案'});
  const labels={all:'全部',basic:'主角',people:'人物',skills:'才艺',other:'其他'};
  const skillNames={琴:'琴艺',棋:'棋艺',书:'书法',画:'绘画',歌:'歌艺',舞:'舞艺'};
  const PAGE=24;
  const wisdomPath=['protagonist','attributes','才华'];
  let owner=null, rows=[], drafts=new Map(), query='', category='all', page=0, undo=null;
  const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
  const validKey=k=>typeof k==='string'&&!denied.has(k);
  const chinese=s=>typeof s==='string'&&/[\p{Script=Han}]/u.test(s)?s:'';
  const npcName=(s,id)=>{
    const n=s.npcs?.[id];
    if(!n)return chinese(id)||'未具名人物';
    const current=typeof npcLifeName==='function'?npcLifeName(id,s):'';
    return chinese(n.realName)||chinese(current)||chinese(n.name)||chinese(id)||'未具名人物';
  };
  const personInfo=(s,id)=>{
    const n=s.npcs?.[id],name=npcName(s,id);
    if(!n?.rank)return name;
    const role=typeof UI!=='undefined'&&s===state&&typeof UI.npcCard==='function'
      ?UI.npcCard(id).role:(typeof courtLabel==='function'?courtLabel(n.rank,id,s):n.rank);
    return chinese(role)&&!name.endsWith(role)?name+'（'+role+'）':name;
  };
  const title=(s,k,i,path)=>{
    if(i===1&&['npcs','relationships'].includes(path[0]))return npcName(s,k);
    if(/^\d+$/.test(k)){
      const parent=at(s,path.slice(0,i+1));
      return chinese(parent?.name)||chinese(parent?.title)||('第 '+(Number(k)+1)+' 项');
    }
    return (own(stateLabels,k)?stateLabels[k]:own(quick,k)?quick[k]:chinese(k)&&!/^[A-Za-z0-9_-]/.test(k)?k:'');
  };
  function at(s,path){
    let v=s;
    for(const k of path){if(!own(v,k))return undefined;v=v[k]}
    return v;
  }
  function list(s){
    const seen=new WeakSet(), out=[];
    const walk=(v,path)=>{
      if(['courtTable','epithetPetition','skills'].includes(path[0]))return;
      if(path[0]==='protagonist'&&path[1]==='age')return;
      if(path[0]==='protagonist'&&path[1]==='attributes'&&['才华','慧心'].includes(path[2]))return;
      if(typeof v==='number'&&Number.isFinite(v)){
        if(path[0]==='protagonist'&&path[1]==='skills')return;
        if(path[0]==='relationships'&&path.length<=3&&['value',path[1]].includes(path.at(-1)))return;
        const parts=path.map((k,i)=>title(s,k,i,path));
        if(parts.some(x=>!x))return;
        const group=path[0]==='energy'||path[0]==='protagonist'||path[0]==='rankProg'?'basic':
          ['npcs','relationships','heirs','servants','emperor'].includes(path[0])?'people':'other';
        out.push({path,name:parts.join(' · '),personSuffix:path[0]==='npcs'?parts.slice(2).join(' · '):null,original:v,group});return;
      }
      if(!v||typeof v!=='object'||seen.has(v))return;
      seen.add(v);
      for(const k of Object.keys(v))if(validKey(k))walk(v[k],path.concat(k));
    };
    walk(s,[]);
    // New saves calculate 慧心 as 60 before the first gain, so the saved field may not exist.
    if(s.protagonist)out.push({path:wisdomPath,name:'主角 · 属性 · 慧心',aliases:'才华',group:'basic',kind:'wisdom',
      original:at(s,wisdomPath),display:typeof wisdomOf==='function'?wisdomOf(s):60});
    const sk=object(s.protagonist?.skills)?s.protagonist.skills:{};
    const pool=typeof SKILL_POOL!=='undefined'?SKILL_POOL:[];
    const entries=new Map(pool.map(k=>[k,Object.keys(sk).find(x=>x.includes(k))||k]));
    for(const k of Object.keys(sk))if(validKey(k)&&chinese(k)&&![...entries.values()].includes(k))entries.set(k,k);
    for(const [skill,key] of entries){
      if(!validKey(key))continue;
      const original=at(s,['protagonist','skills',key]);
      if(original!==undefined&&!Number.isFinite(original))continue;
      out.push({path:['protagonist','skills',key],name:own(skillNames,skill)?skillNames[skill]:skill,original,group:'skills',kind:'skill',hint:original===undefined?'未习得':''});
    }
    const ids=new Set([...Object.keys(s.npcs||{}),...Object.keys(s.relationships||{})]);
    for(const id of ids){
      if(!validKey(id))continue;
      const rel=at(s,['relationships',id]),npc=at(s,['npcs',id]);
      const type=rel?.type==='宠爱'||id==='皇帝'||(typeof emperorKey==='function'&&id===emperorKey())?'宠爱':
        rel?.type==='亲子'?'亲子关系':rel?.type==='忠诚'?'忠诚':'对你的好感';
      const path=Number.isFinite(rel)?['relationships',id]:['relationships',id,'value'];
      const original=at(s,path);
      if(original!==undefined&&!Number.isFinite(original))continue;
      if(rel!==undefined&&!object(rel)&&!Number.isFinite(rel))continue;
      const meet=npc?.known===false;
      out.push({path,name:npcName(s,id)+' · '+type,original,group:'people',kind:'relation',id,type:type==='对你的好感'?'好感':type==='亲子关系'?'亲子':type,meet,
        hint:meet?'尚未相识，填写后会在宫谱解锁':original===undefined?'还没有关系记录':''});
    }
    const priority=r=>r.group==='basic'?(r.path[0]==='energy'?0:1):r.group==='people'?(r.kind==='relation'?2:3):r.group==='skills'?4:5;
    return out.sort((a,b)=>priority(a)-priority(b));
  }
  function parse(raw){
    if(typeof raw!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(raw.trim()))return null;
    const n=Number(raw);
    return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?(Object.is(n,-0)?0:n):null;
  }
  function reset(keep=false){
    owner=state; rows=list(state); drafts.clear(); if(!keep){query='';category='all';page=0;}
    if(undo?.save!==state)undo=null;
  }
  function controls(){
    if(!supported())return '';
    return `<div class="sec"><div class="sec-cap">内测工具</div><button class="btn btn-line" onclick="DevNumbers.open()" ${canEdit()?'':'disabled'}>编辑数值</button>${canEdit()?'':'<p class="sheet-note">读档后，结束当前互动再编辑。</p>'}</div>`;
  }
  function open(){if(!canEdit())return;reset();UI.goSheet('编辑数值')}
  function panel(){
    if(!canEdit())return '';
    if(owner!==state)reset();
    return `<button type="button" class="backbtn" onclick="UI.sheetBack()">◀ 返回设置</button>
      <div class="sheet-note">填好后点「保存修改」。只改当前档，改前自动备份。</div>
      <label class="dev-number-search"><input aria-label="查找数值" id="devNumberSearch" type="search" value="${escAttr(query)}" placeholder="搜人名、气血、慧心或才艺" oninput="DevNumbers.search(this.value)"></label>
      <div id="devNumberList">${results()}</div>
      <div class="setbtns"><button type="button" class="btn btn-primary" onclick="DevNumbers.apply()">保存修改<span id="devNumberCount">${drafts.size?' · '+drafts.size+' 项':''}</span></button>
      <button type="button" class="btn btn-line" id="devNumberUndo" ${undo?'':'disabled'} onclick="DevNumbers.revert()">撤销上次修改</button></div>
      <button type="button" class="btn btn-line" onclick="DevNumbers.download()">下载修改前备份</button>
      <p class="sheet-note" id="devNumberStatus" role="status"></p>`;
  }
  function results(){
    const q=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matched=rows.map((r,i)=>{
      const id=['npcs','relationships'].includes(r.path[0])?r.path[1]:null;
      const suffix=id?' · '+(r.personSuffix??r.name.slice(r.name.indexOf(' · ')+3)):'';
      const name=id?personInfo(state,id)+suffix:r.name;
      const alias=id&&typeof npcLifeName==='function'?npcLifeName(id,state):'';
      return {r,i,name,hay:(name+' '+alias+' '+(r.aliases||'')).toLowerCase()};
    }).filter(({r,hay})=>{
      return (category==='all'||r.group===category)&&q.every(w=>hay.includes(w));
    });
    const pages=Math.max(1,Math.ceil(matched.length/PAGE));page=Math.min(pages-1,Math.max(0,page));
    const html=matched.slice(page*PAGE,(page+1)*PAGE).map(({r,i,name})=>
      `<label class="dev-number-row"><span>${esc(name)}${r.hint?'<small>'+esc(r.hint)+'</small>':''}</span><input data-entry="${i}" type="text" inputmode="decimal" autocomplete="off" value="${escAttr(String(drafts.get(i)??r.display??r.original??''))}" ${r.original===undefined&&r.display===undefined?'placeholder="填写数值"':''} oninput="DevNumbers.change(this)"></label>`).join('');
    return `<div class="dev-number-categories" role="group" aria-label="数值分类">${Object.entries(labels).map(([key,name])=>`<button type="button" class="btn ${category===key?'btn-primary':'btn-line'}" aria-pressed="${category===key}" onclick="DevNumbers.filter('${key}')">${name}</button>`).join('')}</div><div class="itemrow"><span>${matched.length} 项</span><span>${page+1} / ${pages} 页</span></div>${html||'<p class="sheet-note">没有找到符合条件的值。</p>'}
      <div class="setbtns"><button type="button" class="btn btn-line" ${page===0?'disabled':''} onclick="DevNumbers.step(-1)">上一页</button><button type="button" class="btn btn-line" ${page+1>=pages?'disabled':''} onclick="DevNumbers.step(1)">下一页</button></div>`;
  }
  function current(){return canEdit()&&owner===state&&get('sheetTitle')?.textContent==='编辑数值'}
  function refresh(){const el=get('devNumberList');if(el)el.innerHTML=results()}
  function search(value){if(!current())return;query=value;page=0;refresh()}
  function filter(key){if(!current()||!own(labels,key))return;category=key;page=0;refresh()}
  function step(delta){if(!current())return;page+=delta<0?-1:1;refresh();get('devNumberSearch')?.scrollIntoView({block:'nearest'})}
  function status(t){const el=get('devNumberStatus');if(el)el.textContent=t}
  function change(input){
    if(!current())return;
    const i=Number(input.dataset.entry),r=rows[i];if(!r)return;
    if((r.original===undefined&&!input.value.trim())||(parse(input.value)===(r.display??r.original)&&!r.meet))drafts.delete(i);else drafts.set(i,input.value);
    const c=get('devNumberCount');if(c)c.textContent=drafts.size?' · '+drafts.size+' 项':'';
  }
  function apply(){
    if(!current()||!drafts.size){status('没有待保存的修改。');return false}
    const edits=[];
    for(const [i,raw] of drafts){
      const row=rows[i],value=parse(raw);
      if(!row)return false;
      if(value===null||(row.kind==='skill'&&value<0)){status('请填有效数值：'+row.name);return false}
      if(row.kind==='wisdom'&&(!Number.isInteger(value)||value<0||value>999)){status('慧心请填 0–999 的整数。');return false}
      if(at(state,row.path)!==row.original||row.meet&&at(state,['npcs',row.id,'known'])!==false){
        status('数值已经变化，请重新打开面板。');return false;
      }
      edits.push({row,value});
    }
    try{localStorage.setItem(backupKey,JSON.stringify({savedAt:Date.now(),state,history}));}
    catch{status('浏览器无法写入备份，本次未修改。');return false}
    const changes=[];
    const write=(parent,key,value,folder,path)=>{
      changes.push({parent,key,path,before:parent[key],existed:own(parent,key),after:value,folder});parent[key]=value;
    };
    const set=(path,value,create=false,type=null)=>{
      if(!path.every(validKey))throw Error();
      let parent=state;
      for(const [i,k] of path.slice(0,-1).entries()){
        if(!own(parent,k)&&create)write(parent,k,i===1&&path[0]==='relationships'&&type?{type}:{},true,path.slice(0,i+1));
        if(!own(parent,k)||!parent[k]||typeof parent[k]!=='object')throw Error();
        parent=parent[k];
      }
      write(parent,path.at(-1),value,false,path);
    };
    const restore=x=>{if(x.existed)x.parent[x.key]=x.before;else delete x.parent[x.key]};
    try{
      for(const {row,value} of edits){
        set(row.path,value,row.original===undefined,row.kind==='relation'?row.type:null);
        if(row.meet)set(['npcs',row.id,'known'],true);
      }
      if(!persistCurrent())throw Error();
    }catch{
      changes.slice().reverse().forEach(restore);
      status('当前档没能保存，改动已撤回。');return false;
    }
    undo={save:state,changes};
    reset(true);UI.updateStatusbar();UI.renderSheet('编辑数值',null,true);
    status('已保存 '+edits.length+' 项。');return true;
  }
  function revert(){
    if(!current()||undo?.save!==state)return false;
    const batch=undo.changes;
    if(batch.some(x=>at(state,x.path.slice(0,-1))!==x.parent||x.parent[x.key]!==x.after||x.folder&&Object.keys(x.after).some(k=>k!=='type'&&!batch.some(y=>y.parent===x.after&&y.key===k)))){
      status('这批数值已被游戏改过，未覆盖；可下载改前备份。');return false;
    }
    batch.slice().reverse().forEach(x=>{if(x.existed)x.parent[x.key]=x.before;else delete x.parent[x.key]});
    if(!persistCurrent()){batch.forEach(x=>x.parent[x.key]=x.after);status('保存失败，未撤销。');return false}
    undo=null;reset(true);UI.updateStatusbar();UI.renderSheet('编辑数值',null,true);status('已撤销上次修改。');return true;
  }
  function download(){
    if(!current())return;
    let record;try{record=localStorage.getItem(backupKey)}catch{}
    if(!record){status('还没有制作过改前备份。');return}
    const url=URL.createObjectURL(new Blob([record],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='红墙引-改数值前备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return {supported,controls,open,panel,search,filter,step,change,apply,revert,download};
})();
