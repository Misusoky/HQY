var XhsRuntime=function(){var sdk=null,version=null,cache=Object.create(null),manifest=Object.create(null),pending=Object.create(null),queue=Promise.resolve(),errors=Object.create(null),seq=0,folder='hqy-xhs-v1:';var store={};function fail(e){var msg='本机存档未确认保存，请保留当前画面并重试备份。';if(typeof toast==='function')toast(msg,6500);else console.warn(msg,e&&e.message);}function base(k){return folder+encodeURIComponent(k);}function remember(k,value){cache[k]=value;if(!Object.prototype.hasOwnProperty.call(store,k))Object.defineProperty(store,k,{enumerable:true,configurable:true,get:function(){return cache[k];}});}function definition(){var x=window.xhs;return x&&x.miniTool;}function readVersion(o){var v=o&&o.miniToolEnv&&o.miniToolEnv.buildVersion;return /^[1-9]\d{6,}$/.test(String(v))?Math.floor(Number(v)/1000):null;}async function read(k){var r=await sdk.getStorage({key:k});if(!r||r.errMsg!=='getStorage:ok')throw Error('存档读取未确认');return r.data==null||r.data===''?null:JSON.parse(r.data);}async function put(k,v){var data=JSON.stringify(v);if(new Blob([data]).size>1000000)throw Error('存档分片超过上限');var r=await sdk.setStorage({key:k,data:data});if(!r||r.errMsg!=='setStorage:ok')throw Error('存档写入未确认');}async function remove(k){var r=await sdk.removeStorage({key:k});if(!r||r.errMsg!=='removeStorage:ok')throw Error('存档删除未确认');}async function write(k,v){var old=manifest[k],key=base(k);if(v===null){if(old)await remove(key);delete manifest[k];if(old&&old.parts)for(var i=0;i<old.parts;i++)await remove(key+':'+old.rev+':'+i);return;}var m;if(new Blob([JSON.stringify({v:v})]).size<900000)m={v:v};else{var chunks=[],offset=0;while(offset<v.length){var end=Math.min(offset+100000,v.length);if(end<v.length&&/[\uD800-\uDBFF]/.test(v.charAt(end-1)))end--;chunks.push(v.slice(offset,end));offset=end;}m={rev:Date.now().toString(36)+'-'+ ++seq,parts:chunks.length};for(var j=0;j<chunks.length;j++)await put(key+':'+m.rev+':'+j,chunks[j]);}await put(key,m);var check=await read(key);if(JSON.stringify(check)!==JSON.stringify(m))throw Error('存档回读不一致');manifest[k]=m;if(old&&old.parts)for(var p=0;p<old.parts;p++){try{await remove(key+':'+old.rev+':'+p);}catch(e){console.warn('旧分片待清理');}}}function enqueue(k,v){pending[k]=v;queue=queue.then(async function(){if(!Object.prototype.hasOwnProperty.call(pending,k))return;var value=pending[k];delete pending[k];try{await write(k,value);delete errors[k];}catch(e){errors[k]=e;fail(e);}});return queue;}Object.defineProperties(store,{getItem:{value:function(k){return Object.prototype.hasOwnProperty.call(cache,k)?cache[k]:null;}},setItem:{value:function(k,v){k=String(k);v=String(v);remember(k,v);enqueue(k,v);}},removeItem:{value:function(k){k=String(k);delete cache[k];delete store[k];enqueue(k,null);}},flush:{value:async function(){await queue;return Object.keys(errors).length===0;}},retry:{value:async function(){for(var k of Object.keys(errors))enqueue(k,store.getItem(k));return store.flush();}}});async function init(){sdk=definition();if(!sdk)throw Error('请在支持小工具的最新版小红书中打开。');version=readVersion(window.xhs.launchOptions);if(version===null&&typeof sdk.getLaunchOptions==='function')version=readVersion(await sdk.getLaunchOptions());if(version===null||version<9460)throw Error('请升级小红书后再打开，以免无法保存进度。');if(!['getStorageInfo','getStorage','setStorage','removeStorage'].every(function(k){return typeof sdk[k]==='function';}))throw Error('存档能力未开放。');var info=await sdk.getStorageInfo();if(!info||info.errMsg!=='getStorageInfo:ok'||!Array.isArray(info.keys))throw Error('无法读取存档目录。');for(var key of info.keys){if(typeof key!=='string'||!key.startsWith(folder)||key.slice(folder.length).indexOf(':')>=0)continue;var k=decodeURIComponent(key.slice(folder.length)),m=await read(key);if(m==null)continue;var val;if(typeof m.v==='string')val=m.v;else if(Number.isInteger(m.parts)&&m.parts>0&&m.parts<=100&&typeof m.rev==='string'){var parts=[];for(var i=0;i<m.parts;i++){var chunk=await read(key+':'+m.rev+':'+i);if(typeof chunk!=='string')throw Error('存档分片缺失');parts.push(chunk);}val=parts.join('');}else throw Error('存档格式异常');remember(k,val);manifest[k]=m;}}function model(){var ai=window.xhs&&window.xhs.AI;if(!ai||typeof ai.createModel!=='function')throw Error('小红书 AI 对话能力不可用，请检查小工具权限。');return ai.createModel('DeepSeek-V4.1-Flash-1017');}function abort(signal){if(signal&&signal.aborted){var e=Error('已取消');e.name='AbortError';throw e;}}function safeError(e){var code=String(e&&(e.code||e.errCode)||'');if(code==='AI_QUOTA_EXCEEDED')return Error('今日小红书 AI 对话额度已用完，请明日再试。');if(code==='AI_CONTENT_BLOCKED')return Error('本次内容未通过平台审核，未完成结算。');if(code==='AI_ABORTED')return Object.assign(Error('已取消'),{name:'AbortError'});return e;}async function generate(messages,max,temperature,signal){abort(signal);var response;try{response=await model().generateText({messages:messages,max_output_tokens:Math.min(2048,Math.max(1,max||2048)),temperature:Math.max(0,Math.min(1.5,temperature||0.75))});}catch(e){throw safeError(e);}abort(signal);if(response&&response.error)throw safeError(response.error);return response;}function size(msg){return msg.reduce(function(n,m){return n+String(m.content).length;},0);}
// Keep the final instruction, current facts and quoted evidence intact. No model calls in fit.
var DIALOGUE_STYLE='【对白】先回应眼前的事，说完可停。有具体疑问才问，不用“斗胆问一句”、反问或无来由的二选一接话。保留必要的请求、人物分寸和输出格式。';
function shortTurn(content){
  // Only match the exact compiled static prefix. Unknown contracts, private scenes and custom
  // prompts are never guessed at. The suffix contains the complete dynamic save and its guards.
  if(typeof buildStaticSystem!=='function')return content;
  for(var kind of ['routine','appointment','banquet','event','settle']){
    var prefix=buildStaticSystem(kind);
    if(!prefix||!content.startsWith(prefix))continue;
    var rules=[TURN_CORE,'旁白称主控为你、称帝，台词称陛下。按名册键、现称和尊卑说话。只记当事人亲历之事。把柄须有可核原话，传闻、待办、承诺不能冒充已办。只更新本轮有依据的原单，勿替缺席者承诺或加好感。'];
    if(kind==='routine')rules.push(ROUTINE_LOCK);
    else if(kind==='settle')rules.push(SCENE_SETTLE_RULES);
    else{
      rules.push(SCENE_KNOWLEDGE_RULE,SCENE_MODULE.split('\n').filter(function(line){return line.startsWith('{"hasEvent"')||line.startsWith('eventSource ');}).join('\n'),
        '开场只演到玩家可接话处。narrative 最多60字，不重复 parts。本人说话用 say、动作用 act，逐段写 who 和 to。转述他人原话用 quote 标明原主，客观旁白用 narr。传闻标 rumor:true，不能作交割或判案凭据。');
      if(kind==='event')rules.push(TURN_EVENT,SCHEME_MODULE);
      if(kind!=='appointment')rules.push(FESTIVAL_MODULE);
    }
    return rules.join('\n')+content.slice(prefix.length);
  }
  // Match only the four ordinary scene prefixes. Do not abbreviate hearings,
  // investigations, private letters, special interactions or dialogue audits.
  if(typeof sceneRules==='function'){
    for(var social of [false,true])for(var maid of [false,true]){
      var opening=sceneRules(social,maid);
      if(!content.startsWith(opening+'\n'+SCENE_TALK_RESULT_RULE))continue;
      var output=opening.split('\n').find(function(s){return s.startsWith('【输出】');});
      if(!output)break;
      return [output,SCENE_KNOWLEDGE_RULE,SCENE_PUBLIC_CAST_RULE,SCENE_CONTINUITY_RULE,
        maid?SERVANT_SCENE_RULE:DUTY_AUTHORIZATION_RULE,
        '旁白称你、帝，台词称陛下。遵守 address、castAddress 的身份、自称和称呼；按本人性情、交情、职责和已经听见的事实回应。帝设优先。括号内是动作，未发送的打算不能作承诺。拒绝、撤回或告辞须尊重。原约与交割按实录，不代办、不泄密、不替玩家作答。',
        'scene.parts 合计最多'+SCENE_TEXT_LIMIT+'字。逐段写 who、to、type、text。本人说话 say，动作 act，客观旁白 narr，转述 quote 标原主，传闻标 rumor:true。无实际进展不续问。'
      ].join('\n')+content.slice(opening.length);
    }
  }
  return content;
}
// For a simple visit only, avoid sending the entire independent transfer audit twice.
// reviewDialogue still receives every original item, task, proposal and transcript line.
function visitClose(messages,ctx,original,rows,plan){
  if(size(messages)<=12000||!ctx||!rows||plan||!(ctx.visitId||ctx.ordinaryVisit||ctx.maid)||
     ctx.scheme||ctx.intrigue||ctx.investigation||ctx.banquet||ctx.pendingWork||ctx.chamber||
     ctx.plotId||ctx.lifeMeeting||ctx.envoy||ctx.pendingGift||ctx.courtMove||ctx.itemSelections?.length)return messages;
  var record=rows.map(function(row,i){return {...row,line:'L'+(i+1)};});
  return buildSettleMessages(original+'\n整场实况（按时序）：'+JSON.stringify(record)+
    '\n物品、待办、迁令和银钱由独立核收逐行查验。本轮只写实际收场与有依据的变化，不代为交割、销单、支付或授予权限。');
}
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
// Only the basic review with no selected goods, active transfers or proposals.
// Preserve the complete transcript, all inventory rows and the dedicated checks.
// Do not apply this profile to custody, returns, special items or an unknown contract.
function shortReview(system,last){
  if(typeof ITEM_TRANSFER_RULES==='undefined'||!system.content.startsWith('只做事实复核，不写剧情。')||
     !system.content.includes(ITEM_TRANSFER_RULES)||!system.content.includes(SILVER_CUSTODY_RULES))return;
  var data;
  try{data=JSON.parse(last.content);}catch(_){return;}
  var allowed=['dialogueFacts','dialogueGifts','taskUpdates','residenceMove','payments','itemTransfers','playerItemTransfers'];
  if(!data||!Array.isArray(data.fields)||data.fields.some(function(k){return !allowed.includes(k);})||
     !Array.isArray(data.items)||!data.items.length||data.items.some(function(x){return x.pieceId;})||
     ['offers','selections','itemOrders','proposals','deliveries','transferred','receipts','awaiting','stopped']
       .some(function(k){return data[k]&&data[k].length;}))return;
  var start=system.content.indexOf('proposals 是待核线索'),end=system.content.indexOf('与 tasks 中同一目标才用原 id');
  if(start<0||end<start)return;
  // Keep ordinary array order implicit where every item has the same columns.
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
  last.content=JSON.stringify(data);
  if(Array.isArray(data.tasks)&&data.tasks.every(function(t){return !t.gift;}))
    system.content=system.content.replace(/原单若有 gift，[^。]+不另报交割、增加许礼或关闭他单。/,'');
  // No P numbers to bind. DUTY_EVENT_RULES already carries the full accept/add contract.
  system.content=(system.content.slice(0,start)+'新委托须有实际承领。拒绝后另托须另引新授权及随后确认行。期限按日历从现在算，不足一旬填1，无期限省略。'+system.content.slice(end))
    .replace(ITEM_TRANSFER_RULES,
      'items 按列名逐行读取。只核实录明示的真实原件和最终去向。itemTransfers 每项 {sender,recipient,item,count,status,line,answerLine,gift}，一方 player，另一方取 giftActors.npcs。提议 offered、递出待答 handed 均无 answerLine。已实交且对方随后确认才 accepted；拒收 refused，撤回 withdrawn 引本人改口行。出示、借看、条件未成、回忆不交割。'+
      '玩家送出填 playerItemTransfers，复制原 id 和全名，按原序 part，line 引玩家交出行，answerLine 引随后本人收拒行；代送另填 target。明确损毁或遗失用 destroyed/lost，须本人动作及随后旁白确认。来礼 line 引赠主本人，旁白交付另给同轮本人 actorLine；answerLine 引 playerReplyLines 中主人随后答话。普通纪念物才填 keepsake:true，不凭空造物。来礼可附明示的 category、reason、witnessLines。未来礼约只报 dialogueGifts。');
}
async function fit(messages,signal){
  abort(signal);
  var list=messages.map(function(m){return {role:m.role,content:String(m.content||'')};});
  var limit=12000,last=list[list.length-1];
  if(!last)throw Error('本轮没有收到请求内容。');
  if(list.length===2&&list[0].role==='system'&&last.role==='user'&&size(list)>12000)shortReview(list[0],last);
  last.content+='\n【平台输出限制】在2048 token内输出完整 JSON，保留必需字段和原文引用。';
  var system=list.find(function(m){return m.role==='system';})||last;
  if(!system.content.startsWith('只做事实复核，不写剧情。')&&
      !(typeof buildStaticSystem==='function'&&system.content.startsWith(buildStaticSystem('settle'))))
    system.content+='\n'+DIALOGUE_STYLE;
  // buildMessages adds only a recap and complete user/assistant pairs before the current turn.
  // A previous user turn in any other protocol might itself be evidence. Leave it untouched.
  while(list.length>40||size(list)>limit){
    if(list.length>2&&list[0].role==='system'&&list[1].role==='user'&&list[1].content.startsWith('既往旬摘要（供承接，不必复述）：')){
      list.splice(1,1);
    }else if(list.length>3&&list[0].role==='system'&&list[1].role==='user'&&/^第\d+旬：玩家生活重心「/.test(list[1].content)&&list[2].role==='assistant'){
      list.splice(1,2);
    }else break;
  }
  if(size(list)>limit&&system.role==='system'){
    var short=shortTurn(system.content);
    if(short!==system.content){
      system.content=short;
      if(size(list)>limit)system.content=packSnapshot(short);
      if(size(list)>limit&&typeof personaActTable==='function'){
        var examples=personaActTable();
        if(examples)system.content=system.content.replace('\n\n'+examples,'');
      }
    }
  }
  if(list.length>40||size(list)>limit)
    throw Error('本轮资料超出小红书 AI 的容量，无法完整保留规则和当前进度，尚未发送。请缩短本次输入；若仍超限，请先备份存档。');
  return list;
}
async function request(body,signal){var messages=await fit(body.messages,signal);var r=await generate(messages,body.max_tokens,body.temperature,signal);return{ok:true,status:200,headers:{get:function(){return'application/json';}},text:function(){return Promise.resolve(JSON.stringify(r));}};}function textBox(title,value,submit){var overlay=document.createElement('div');overlay.className='restmodal on';overlay.setAttribute('data-xhs-textbox','1');var card=document.createElement('div');card.className='rm-card';var heading=document.createElement('div');heading.className='rm-title';heading.textContent=title;var body=document.createElement('textarea');body.className='craftinsp';body.style.cssText='width:100%;min-height:180px;max-height:45vh;user-select:text';body.value=value||'';body.readOnly=!submit;var actions=document.createElement('div');actions.className='rm-ops';var close=document.createElement('button');close.className='btn btn-line';close.textContent='关闭';close.addEventListener('click',function(){overlay.remove();});actions.appendChild(close);if(submit){var confirm=document.createElement('button');confirm.className='btn btn-primary';confirm.textContent='确认导入';confirm.addEventListener('click',function(){if(submit(body.value))overlay.remove();});actions.appendChild(confirm);}else{body.addEventListener('focus',function(){body.select();});var tip=document.createElement('p');tip.className='sheet-note';tip.textContent='长按文本复制，保存到自己的笔记。';card.appendChild(tip);}card.appendChild(heading);card.appendChild(body);card.appendChild(actions);overlay.appendChild(card);document.body.appendChild(overlay);}return{store:store,init:init,request:request,fit:fit,visitClose:visitClose,ready:function(){return!!(window.xhs&&window.xhs.AI&&typeof window.xhs.AI.createModel==='function');},textBox:textBox,modelId:'DeepSeek-V4.1-Flash-1017'};}();var HQYStorage=XhsRuntime.store;