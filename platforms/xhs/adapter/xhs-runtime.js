var XhsRuntime=function(){var sdk=null,version=null,cache=Object.create(null),manifest=Object.create(null),pending=Object.create(null),queue=Promise.resolve(),errors=Object.create(null),seq=0,folder='hqy-xhs-v1:';var store={};function fail(e){var msg='本机存档未确认保存，请保留当前画面并重试备份。';if(typeof toast==='function')toast(msg,6500);else console.warn(msg,e&&e.message);}function base(k){return folder+encodeURIComponent(k);}function remember(k,value){cache[k]=value;if(!Object.prototype.hasOwnProperty.call(store,k))Object.defineProperty(store,k,{enumerable:true,configurable:true,get:function(){return cache[k];}});}function definition(){var x=window.xhs;return x&&x.miniTool;}function readVersion(o){var v=o&&o.miniToolEnv&&o.miniToolEnv.buildVersion;return /^[1-9]\d{6,}$/.test(String(v))?Math.floor(Number(v)/1000):null;}async function read(k){var r=await sdk.getStorage({key:k});if(!r||r.errMsg!=='getStorage:ok')throw Error('存档读取未确认');return r.data==null||r.data===''?null:JSON.parse(r.data);}async function put(k,v){var data=JSON.stringify(v);if(new Blob([data]).size>1000000)throw Error('存档分片超过上限');var r=await sdk.setStorage({key:k,data:data});if(!r||r.errMsg!=='setStorage:ok')throw Error('存档写入未确认');}async function remove(k){var r=await sdk.removeStorage({key:k});if(!r||r.errMsg!=='removeStorage:ok')throw Error('存档删除未确认');}async function write(k,v){var old=manifest[k],key=base(k);if(v===null){if(old)await remove(key);delete manifest[k];if(old&&old.parts)for(var i=0;i<old.parts;i++)await remove(key+':'+old.rev+':'+i);return;}var m;if(new Blob([JSON.stringify({v:v})]).size<900000)m={v:v};else{var chunks=[],offset=0;while(offset<v.length){var end=Math.min(offset+100000,v.length);if(end<v.length&&/[\uD800-\uDBFF]/.test(v.charAt(end-1)))end--;chunks.push(v.slice(offset,end));offset=end;}m={rev:Date.now().toString(36)+'-'+ ++seq,parts:chunks.length};for(var j=0;j<chunks.length;j++)await put(key+':'+m.rev+':'+j,chunks[j]);}await put(key,m);var check=await read(key);if(JSON.stringify(check)!==JSON.stringify(m))throw Error('存档回读不一致');manifest[k]=m;if(old&&old.parts)for(var p=0;p<old.parts;p++){try{await remove(key+':'+old.rev+':'+p);}catch(e){console.warn('旧分片待清理');}}}function enqueue(k,v){pending[k]=v;queue=queue.then(async function(){if(!Object.prototype.hasOwnProperty.call(pending,k))return;var value=pending[k];delete pending[k];try{await write(k,value);delete errors[k];}catch(e){errors[k]=e;fail(e);}});return queue;}Object.defineProperties(store,{getItem:{value:function(k){return Object.prototype.hasOwnProperty.call(cache,k)?cache[k]:null;}},setItem:{value:function(k,v){k=String(k);v=String(v);remember(k,v);enqueue(k,v);}},removeItem:{value:function(k){k=String(k);delete cache[k];delete store[k];enqueue(k,null);}},flush:{value:async function(){await queue;return Object.keys(errors).length===0;}},retry:{value:async function(){for(var k of Object.keys(errors))enqueue(k,store.getItem(k));return store.flush();}}});async function init(){sdk=definition();if(!sdk)throw Error('请在支持小工具的最新版小红书中打开。');version=readVersion(window.xhs.launchOptions);if(version===null&&typeof sdk.getLaunchOptions==='function')version=readVersion(await sdk.getLaunchOptions());if(version===null||version<9460)throw Error('请升级小红书后再打开，以免无法保存进度。');if(!['getStorageInfo','getStorage','setStorage','removeStorage'].every(function(k){return typeof sdk[k]==='function';}))throw Error('存档能力未开放。');var info=await sdk.getStorageInfo();if(!info||info.errMsg!=='getStorageInfo:ok'||!Array.isArray(info.keys))throw Error('无法读取存档目录。');for(var key of info.keys){if(typeof key!=='string'||!key.startsWith(folder)||key.slice(folder.length).indexOf(':')>=0)continue;var k=decodeURIComponent(key.slice(folder.length)),m=await read(key);if(m==null)continue;var val;if(typeof m.v==='string')val=m.v;else if(Number.isInteger(m.parts)&&m.parts>0&&m.parts<=100&&typeof m.rev==='string'){var parts=[];for(var i=0;i<m.parts;i++){var chunk=await read(key+':'+m.rev+':'+i);if(typeof chunk!=='string')throw Error('存档分片缺失');parts.push(chunk);}val=parts.join('');}else throw Error('存档格式异常');remember(k,val);manifest[k]=m;}}function model(){var ai=window.xhs&&window.xhs.AI;if(!ai||typeof ai.createModel!=='function')throw Error('小红书 AI 对话能力不可用，请检查小工具权限。');return ai.createModel('DeepSeek-V4.1-Flash-1017');}function abort(signal){if(signal&&signal.aborted){var e=Error('已取消');e.name='AbortError';throw e;}}function safeError(e){var code=String(e&&(e.code||e.errCode)||'');if(code==='AI_QUOTA_EXCEEDED')return Object.assign(Error('今日小红书 AI 对话额度已用完。想继续玩，点「去设置」看备用办法：导出存档到网页版，填自己的接口接着玩；明天额度恢复后，也能把存档导回来。'),{quota:true});if(code==='AI_CONTENT_BLOCKED')return Object.assign(Error('本次内容未通过平台审核，未完成结算。'),{contentBlocked:true});if(code==='AI_ABORTED')return Object.assign(Error('已取消'),{name:'AbortError'});return e;}async function generate(messages,max,temperature,signal){abort(signal);var response;try{response=await model().generateText({messages:messages,max_output_tokens:Math.min(2048,Math.max(1,max||2048)),temperature:Math.max(0,Math.min(1.5,temperature||0.75))});}catch(e){throw safeError(e);}abort(signal);if(response&&response.error)throw safeError(response.error);return response;}function size(msg){return msg.reduce(function(n,m){return n+String(m.content).length;},0);}
// Collapse repeated field names only in uniform, explicitly named collections of the game
// snapshot. Each row retains its key, field order, types and values. Do not touch prompts,
// the transcript, unknown JSON or the required response schema.
function packSnapshot(content){
  var match=/\n## (?:十三、)?当前存档（动态进度的唯一依据[^）]*）\n\n(\{[^\n]+\})/.exec(content);
  if(!match)return content;
  var data;
  try{data=JSON.parse(match[1]);}catch(_){return content;}
  if(!data.time||!data.protagonist||JSON.stringify(data)!==match[1])return content;
  packColumns(data,['npcs','relationships','inventory','heirs','servants']);
  var at=match.index+match[0].length-match[1].length;
  return content.slice(0,at)+JSON.stringify(data)+content.slice(at+match[1].length);
}
function packColumns(data,fields){
  for(var field of fields){
    var src=data[field];
    if(!src||typeof src!=='object')continue;
    var groups=new Map();
    for(var key of Object.keys(src)){
      var row=src[key];
      if(!row||typeof row!=='object'||Array.isArray(row)){groups.clear();break;}
      var columns=Object.keys(row),signature=JSON.stringify(columns);
      if(!groups.has(signature))groups.set(signature,{列:['原键',...columns],行:[]});
      groups.get(signature).行.push([key,...columns.map(function(k){return row[k];})]);
    }
    var table={原类型:Array.isArray(src)?'数组':'对象',按列读取:Array.from(groups.values())};
    if(groups.size&&JSON.stringify(table).length<JSON.stringify(src).length)data[field]=table;
  }
}
// 保留行号、原始顺序和每件物品的字段，只合并重复表头。
function packReview(system,last){
  if(!system.content.startsWith('只做事实复核，不写剧情。'))return;
  var data;
  try{data=JSON.parse(last.content);}catch(_){return;}
  if(!data||!Array.isArray(data.fields)||!Array.isArray(data.rows)||!Array.isArray(data.items)||
     !data.items.length||!data.items.every(function(x){return x&&typeof x==='object'&&!Array.isArray(x);})||
     JSON.stringify(data)!==last.content)return;
  var keys=Object.keys(data.items[0]);
  if(data.items.every(function(x){return JSON.stringify(Object.keys(x))===JSON.stringify(keys);})){
    data.items={列:keys,行:data.items.map(function(x){return keys.map(function(k){return x[k];});})};
  }else packColumns(data,['items']);
  if(typeof data.residence==='string'){
    data.residence=data.residence.replace(/各宫实际住户和已定迁居：(\[.*?\])。每宫/,function(full,json){
      var rows;
      try{rows=JSON.parse(json);}catch(_){return full;}
      if(!Array.isArray(rows)||!rows.every(function(r){return r&&Object.keys(r).join()==='宫室,住户,已定迁居'&&
          Array.isArray(r.已定迁居)&&!r.已定迁居.length&&Array.isArray(r.住户)&&r.住户.every(function(h){
            return h&&Object.keys(h).join()==='身份,人,殿';
          });}))return full;
      return '各宫均无已定迁居。按[宫室,住户列表]列出，住户为[身份,人,殿]：'+JSON.stringify(rows.map(function(r){
        return [r.宫室,r.住户.map(function(h){return [h.身份,h.人,h.殿];})];
      }))+'。每宫';
    });
  }
  var packed=JSON.stringify(data);
  if(packed.length<last.content.length)last.content=packed;
}
async function fit(messages,signal){
  abort(signal);
  var list=messages.map(function(m){return {role:m.role,content:String(m.content||'')};});
  var limit=12000,last=list[list.length-1];
  if(!last)throw Error('本轮没有收到请求内容。');
  var hint='\n【平台输出限制】在2048 token内输出完整 JSON，保留必需字段和原文引用。';
  var system=list[0];
  if(list.length===2&&system.role==='system'&&last.role==='user'&&size(list)+hint.length>limit)
    packReview(system,last);
  last.content+=hint;
  if(size(list)>limit&&system.role==='system')system.content=packSnapshot(system.content);
  if(list.length>40||size(list)>limit)
    throw Object.assign(Error('存档里的剧情和待办账目太厚，这一轮资料自动精简后还是超过小红书 AI 的上限，没能发出去。请先备份存档，再把这个情况反馈给作者。'),{capacity:true});
  return list;
}
async function request(body,signal){var messages=await fit(body.messages,signal);var r=await generate(messages,body.max_tokens,body.temperature,signal);return{ok:true,status:200,headers:{get:function(){return'application/json';}},text:function(){return Promise.resolve(JSON.stringify(r));}};}function textBox(title,value,submit){
  var overlay=document.createElement('div');overlay.className='restmodal on';overlay.setAttribute('data-xhs-textbox','1');
  var card=document.createElement('div');card.className='rm-card';
  var heading=document.createElement('div');heading.className='rm-title';heading.textContent=title;
  var body=document.createElement('textarea');body.className='craftinsp';
  body.style.cssText='width:100%;min-height:120px;max-height:45vh;user-select:text';
  var status=document.createElement('p');status.className='sheet-note';
  var actions=document.createElement('div');actions.className='rm-ops';
  var close=document.createElement('button');close.className='btn btn-line';close.textContent='关闭';
  close.addEventListener('click',function(){overlay.remove();});actions.appendChild(close);
  var held=''; /* 大存档只记在变量里，不塞进文本框渲染，粘贴才不卡 */
  if(submit){
    body.placeholder='长按这里，粘贴存档';
    function hold(text){
      held=String(text||'');
      body.value='';
      status.textContent=held?'已粘贴 '+held.length+' 字，点「确认导入」':'';
    }
    body.addEventListener('paste',function(e){
      var text=e.clipboardData&&e.clipboardData.getData('text');
      if(text){e.preventDefault();hold(text);}
    });
    body.addEventListener('input',function(){if(body.value.length>2000)hold(body.value);});
    var confirm=document.createElement('button');confirm.className='btn btn-primary';confirm.textContent='确认导入';
    confirm.addEventListener('click',function(){
      var raw=held||body.value;
      if(!raw){status.textContent='先粘贴存档';return;}
      confirm.disabled=true;status.textContent='正在导入…';
      /* 让界面先喘口气再解析大存档 */
      setTimeout(function(){
        var ok=false;
        try{ok=submit(raw);}catch(e){ok=false;}
        if(ok)overlay.remove();else{confirm.disabled=false;status.textContent='没导进去，检查存档后重试';}
      },30);
    });
    actions.appendChild(confirm);
  }else{
    held=String(value||'');
    body.readOnly=true;
    body.value=held.length>2000?'':held;
    body.placeholder=held.length>2000?'存档共 '+held.length+' 字，点「复制存档」':'';
    status.textContent=held?'共 '+held.length+' 字':'';
    var copy=document.createElement('button');copy.className='btn btn-primary';copy.textContent='复制存档';
    copy.addEventListener('click',function(){
      function reveal(){body.value=held;body.focus();body.select();status.textContent='长按文本复制，保存到自己的笔记。';}
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(held).then(function(){status.textContent='已复制，保存到自己的笔记。';},reveal);
      }else reveal();
    });
    actions.appendChild(copy);
  }
  card.appendChild(heading);card.appendChild(body);card.appendChild(status);card.appendChild(actions);
  overlay.appendChild(card);document.body.appendChild(overlay);
}
return{store:store,init:init,request:request,fit:fit,ready:function(){return!!(window.xhs&&window.xhs.AI&&typeof window.xhs.AI.createModel==='function');},textBox:textBox,modelId:'DeepSeek-V4.1-Flash-1017'};}();var HQYStorage=XhsRuntime.store;