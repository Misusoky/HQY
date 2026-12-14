/* 仅内测：编辑当前存档已有的数值。未按应用的改动不会存档。 */
const DevNumbers=(()=>{
  const host='dev.hongqiangyin-preview.pages.dev',backupKey='sgd_dev_numeric_backup_v1';
  const own=(o,k)=>o!=null&&typeof o==='object'&&Object.hasOwn(o,k);
  const denied=new Set(['__proto__','constructor','prototype']);
  const supported=()=>location.hostname===host;
  const canEdit=()=>supported()&&!!state?.protagonist&&phase==='FOCUS_SELECT';
  const get=id=>document.getElementById(id);
  const quick={energy:'精力',vitality:'气血',maxVitality:'气血上限',constitutionBase:'气血根基',体质:'气血（体质）',qi:'气血',silver:'银两',points:'积分',turn:'旬数',favor:'好感／恩宠',loyalty:'忠诚',fear:'忌惮',bond:'好感',value:'数值',purity:'成色',qty:'数量',count:'数量',age:'年龄',stage:'阶段',rank:'位份',year:'年份',month:'月份'};
  const stateLabels={protagonist:'主控',attributes:'属性',skills:'才艺',inventory:'行囊',items:'物品',npcs:'宫中人物',relationships:'人物关系',npcLife:'宫中动态',heirs:'子女',time:'日期',library:'藏书',mainLine:'命途',pregnancy:'身孕',servant:'宫人',butterflyTask:'蝶笺'};
  const PAGE=40;
  let owner=null, rows=[], drafts=new Map(), query='', page=0, undo=null;
  function list(s){
    const seen=new WeakSet(), out=[];
    const walk=(v,path)=>{
      if(path[0]==='courtTable'||path[0]==='epithetPetition')return;
      if(typeof v==='number'&&Number.isFinite(v)){
        const name=path.map((k,i)=>{
          if(i===1&&(path[0]==='npcs'||path[0]==='relationships')){const n=s.npcs?.[k];return n?.name||n?.realName||k}
          if(i===1&&path[0]==='heirs')return s.heirs?.[k]?.name||('第 '+(Number(k)+1)+' 位');
          return (Object.hasOwn(stateLabels,k)?stateLabels[k]:Object.hasOwn(quick,k)?quick[k]:k);
        }).join(' › ');
        out.push({path,name,original:v}); return;
      }
      if(!v||typeof v!=='object'||seen.has(v))return;
      seen.add(v);
      for(const k of Object.keys(v))if(!denied.has(k))walk(v[k],path.concat(k));
    };
    walk(s,[]);
    const priority=p=>p.length===1&&p[0]==='energy'?0:p[0]==='protagonist'?1:p[0]==='relationships'?2:p[0]==='npcs'?3:p[0]==='heirs'?4:5;
    return out.sort((a,b)=>priority(a.path)-priority(b.path));
  }
  function target(s,path){
    if(!path.length||path.some(k=>denied.has(k)))return null;
    let parent=s;
    for(const k of path.slice(0,-1)){if(!own(parent,k))return null;parent=parent[k]}
    const key=path.at(-1);
    return own(parent,key)&&typeof parent[key]==='number'&&Number.isFinite(parent[key])?{parent,key}:null;
  }
  function parse(raw){
    if(typeof raw!=='string'||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(raw.trim()))return null;
    const n=Number(raw);
    return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER?(Object.is(n,-0)?0:n):null;
  }
  function reset(){
    owner=state; rows=list(state); drafts.clear(); query=''; page=0;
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
      <div class="sheet-note">只修改当前档已有的数字，不改游戏规则。点「应用」才写入存档；时间、次数等内部值改错可能影响剧情。</div>
      <label class="dev-number-search">查找数值<input id="devNumberSearch" type="search" value="${escAttr(query)}" placeholder="例如：银两、气血、人物名" oninput="DevNumbers.search(this.value)"></label>
      <div id="devNumberList">${results()}</div>
      <div class="setbtns"><button type="button" class="btn btn-primary" onclick="DevNumbers.apply()">应用修改<span id="devNumberCount">${drafts.size?' · '+drafts.size+' 项':''}</span></button>
      <button type="button" class="btn btn-line" id="devNumberUndo" ${undo?'':'disabled'} onclick="DevNumbers.revert()">撤销上次修改</button></div>
      <button type="button" class="btn btn-line" onclick="DevNumbers.download()">下载修改前备份</button>
      <p class="sheet-note" id="devNumberStatus" role="status"></p>`;
  }
  function results(){
    const q=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matched=rows.map((r,i)=>({r,i})).filter(({r})=>{
      const hay=(r.name+' '+r.path.join(' ')).toLowerCase();return q.every(w=>hay.includes(w));
    });
    const pages=Math.max(1,Math.ceil(matched.length/PAGE));page=Math.min(pages-1,Math.max(0,page));
    const html=matched.slice(page*PAGE,(page+1)*PAGE).map(({r,i})=>
      `<label class="dev-number-row"><span>${esc(r.name)}<small>${esc(r.path.join(' › '))}</small></span><input data-entry="${i}" type="text" inputmode="decimal" autocomplete="off" value="${escAttr(String(drafts.get(i)??r.original))}" oninput="DevNumbers.change(this)"></label>`).join('');
    return `<div class="itemrow"><span>${matched.length} 项</span><span>${page+1} / ${pages} 页</span></div>${html||'<p class="sheet-note">没有找到符合条件的值。</p>'}
      <div class="setbtns"><button type="button" class="btn btn-line" ${page===0?'disabled':''} onclick="DevNumbers.step(-1)">上一页</button><button type="button" class="btn btn-line" ${page+1>=pages?'disabled':''} onclick="DevNumbers.step(1)">下一页</button></div>`;
  }
  function current(){return canEdit()&&owner===state&&get('sheetTitle')?.textContent==='编辑数值'}
  function refresh(){const el=get('devNumberList');if(el)el.innerHTML=results()}
  function search(value){if(!current())return;query=value;page=0;refresh()}
  function step(delta){if(!current())return;page+=delta<0?-1:1;refresh();get('devNumberSearch')?.scrollIntoView({block:'nearest'})}
  function status(t){const el=get('devNumberStatus');if(el)el.textContent=t}
  function change(input){
    if(!current())return;
    const i=Number(input.dataset.entry),r=rows[i];if(!r)return;
    if(parse(input.value)===r.original)drafts.delete(i);else drafts.set(i,input.value);
    const c=get('devNumberCount');if(c)c.textContent=drafts.size?' · '+drafts.size+' 项':'';
  }
  function apply(){
    if(!current()||!drafts.size){status('没有待应用的修改。');return false}
    const batch=[];
    for(const [i,raw] of drafts){
      const row=rows[i],value=parse(raw),t=row&&target(state,row.path);
      if(value===null){status('请填有效数字：'+row.name);return false}
      if(!t||t.parent[t.key]!==row.original){status('数值已经变化，请返回后重新打开编辑器。');return false}
      batch.push({...t,path:row.path,before:row.original,after:value});
    }
    try{localStorage.setItem(backupKey,JSON.stringify({savedAt:Date.now(),state,history}));}
    catch{status('浏览器无法写入备份，本次未修改。');return false}
    batch.forEach(x=>x.parent[x.key]=x.after);
    if(!persistCurrent()){
      batch.forEach(x=>x.parent[x.key]=x.before);status('当前档没能保存，改动已撤回。');return false;
    }
    undo={save:state,values:batch.map(({path,before,after})=>({path,before,after}))};
    const oldQuery=query,oldPage=page;reset();query=oldQuery;page=oldPage;
    UI.updateStatusbar();UI.renderSheet('编辑数值',null,true);
    status('已修改 '+batch.length+' 项。');return true;
  }
  function revert(){
    if(!current()||undo?.save!==state)return false;
    const batch=undo.values.map(x=>({...x,t:target(state,x.path)}));
    if(batch.some(x=>!x.t||x.t.parent[x.t.key]!==x.after)){status('这批数值已被游戏改过，未覆盖；可下载改前备份。');return false}
    batch.forEach(x=>x.t.parent[x.t.key]=x.before);
    if(!persistCurrent()){batch.forEach(x=>x.t.parent[x.t.key]=x.after);status('保存失败，未撤销。');return false}
    undo=null;reset();UI.updateStatusbar();UI.renderSheet('编辑数值',null,true);status('已撤销上次修改。');return true;
  }
  function download(){
    if(!current())return;
    let record;try{record=localStorage.getItem(backupKey)}catch{}
    if(!record){status('还没有制作过改前备份。');return}
    const url=URL.createObjectURL(new Blob([record],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='红墙引-改数值前备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  return {supported,controls,open,panel,search,step,change,apply,revert,download};
})();
