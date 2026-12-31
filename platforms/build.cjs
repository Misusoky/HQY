/* One source tree, three targets. Browser output is a runtime allowlist, never the repository root. */
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const style="【对白表达·每轮执行】先回应玩家实际说的事，按人物身份、所知和眼下目的直接表达态度、行动或真实答复。可以自然结束，不必抛问题维持对话。禁止把“是……还是……”“我只问你一句”“你倒说说”等当作固定收尾；只有人物确实需要澄清未知事实、且关系和场合合理时才问具体问题。不要用反问代替回答、复述玩家话或逼出二选一；不改变剧情事实、规则或既定输出格式。";
const root=path.resolve(__dirname,'..'),[target,destArg,cache]=process.argv.slice(2);
if(!['internal','web','xhs'].includes(target)||!destArg)throw Error('Usage: node platforms/build.cjs internal|web|xhs <new-output-dir> [approved-XHS-asset-cache]');
const dest=path.resolve(destArg);
if(fs.existsSync(dest)||dest===root||root.startsWith(dest+path.sep)||dest.startsWith(root+path.sep))throw Error('Output must be a new directory outside source.');
const notice=fs.readFileSync(path.join(root,'js/update-notice.js'),'utf8').match(/version:'(\d+)'/);
const cacheVersion=fs.readFileSync(path.join(root,'sw.js'),'utf8').match(/const VERSION = 'hqy-(\d+)'/);
if(!notice||!cacheVersion||notice[1]!==cacheVersion[1])throw Error('Update notice must match the release version');
if(target==='xhs'){
 const run=cp.spawnSync(process.execPath,[path.join(__dirname,'xhs','build.cjs'),root,dest,cache||''],{stdio:'inherit'});process.exit(run.status??1);
}
function copy(from,to,rel=''){for(const e of fs.readdirSync(from,{withFileTypes:true})){
 const n=rel?rel+'/'+e.name:e.name,a=path.join(from,e.name),b=path.join(to,e.name);
 if(e.isDirectory()){fs.mkdirSync(b,{recursive:true});copy(a,b,n)}
 else if(e.isFile()){fs.mkdirSync(path.dirname(b),{recursive:true});fs.copyFileSync(a,b)}
 else throw Error('Non-regular source '+n);
}}
function single(n,base=root){const d=path.join(dest,n);fs.mkdirSync(path.dirname(d),{recursive:true});fs.copyFileSync(path.join(base,n),d)}
function fileEdit(n,fn){const f=path.join(dest,n),s=fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');fs.writeFileSync(f,fn(s))}
function swap(s,old,next){if(s.split(old).length!==2)throw Error('Expected a single platform adapter marker: '+old.slice(0,100));return s.replace(old,()=>next)}
fs.mkdirSync(dest,{recursive:true});
for(const n of ['index.html','manifest.webmanifest','sw.js','docs/butterfly-manual.md'])single(n);
for(const n of ['assets','css','js']){fs.mkdirSync(path.join(dest,n),{recursive:true});copy(path.join(root,n),path.join(dest,n),n)}
if(target==='internal'){single('_routes.json');fs.mkdirSync(path.join(dest,'functions'),{recursive:true});copy(path.join(root,'functions'),path.join(dest,'functions'),'functions')}
else{
 const web=path.join(__dirname,'web');
 // Match the current released miniTool's three soundtrack choices (retain originals in source).
 for(const n of ['bgm.m4a','bgm3.mp3','bgm5.m4a','bgm7.m4a']){
   const file=path.join(dest,'assets','audio',n);if(fs.existsSync(file))fs.unlinkSync(file);
 }
 fileEdit('js/storage.js',s=>{
   const list=s.match(/const BGM_TRACKS=\[[\s\S]*?\];/);
   if(!list)throw Error('Missing BGM track list');
   const keep=list[0].match(/\{[^}]+\}/g).filter(t=>/id:\s*[246]\s*,/.test(t)).map((t,i)=>t.replace(/name:'[^']*'/,"name:'"+['一','二','三'][i]+"'"));
   if(keep.length!==3)throw Error('Unexpected BGM selection');
   return swap(s,list[0],'const BGM_TRACKS=['+keep.join(',')+'];').replace('bgmTrack:1,','bgmTrack:2,').replace('playing=false,track=1,','playing=false,track=2,').replace('id=Number(id)||1;','id=Number(id)||2;').replace('s.bgmTrack||1,false','s.bgmTrack||2,false');
 });
 fileEdit('js/ui.js',s=>swap(s,'(Number(s.bgmTrack)||1)===t.id','(BGM_TRACKS.some(x=>x.id===Number(s.bgmTrack))?Number(s.bgmTrack):BGM_TRACKS[0].id)===t.id'));

 for(const n of ['_routes.json','js/trial.js','css/trial-survey.css'])single(n,web);
 for(const n of ['functions']){fs.mkdirSync(path.join(dest,n),{recursive:true});copy(path.join(web,n),path.join(dest,n),n)}
 fileEdit('index.html',s=>{
  s=swap(s,'onclick="Game.continueGame()"','onclick="Trial.enter(\'continue\')"');
  s=swap(s,'class="btn btn-line" onclick="Game.askNewGame()">开新档','id="btnNewGame" class="btn btn-line" onclick="Trial.enter(\'new\')">开新档');
  s=swap(s,'</head>','<link rel="stylesheet" href="css/trial-survey.css?v=525">\n</head>');
  const marker=s.match(/<script src="js\/content\.js(?:\?[^"]*)?"><\/script>/);if(!marker)throw Error('Script entry not found');
  return swap(s,marker[0],fs.readFileSync(path.join(web,'billing-dialogs.html'),'utf8')+marker[0]);
 });
 // Keep the published ledger settlement protocol while retaining all current dialogue validators.
 fileEdit('js/model.js',s=>{
  const a=s.indexOf('function settleTrialInk(action,raw){'),b=s.indexOf('async function callModel(',a);
  if(a<0||b<0)throw Error('Cannot locate billing boundary');
  s=s.slice(0,a)+`function settleTrialInk(action,raw){
  if(!action||action.posted)return;
  const inkReceipt=action.receipts.get(raw);if(!inkReceipt)return;
  action.posted=true;action.receipts.clear();
  return Trial.settle(action.id,inkReceipt,action.type||'hui');
}
`+s.slice(b);
  s=swap(s,"const trial=typeof Trial!=='undefined'&&Trial.usesInk(settings,lane);","let trial=typeof Trial!=='undefined'&&Trial.usesInk(settings,lane);");
  s=swap(s,"const inkAction=trial&&Trial.scope?(opts?.inkAction||newTrialInkAction()):null;","let inkAction=trial&&Trial.scope?(opts?.inkAction||newTrialInkAction()):null;");
  s=swap(s,"const s=trial?settings:configuredApi(settings,lane);","const selectedRoute=configuredApi(settings,lane);\n  const s=['@ink','@ink-hui','@ink-songyan'].includes(selectedRoute.profileId)?currentApiSettings(settings):selectedRoute;\n  const allowPersonalFallback=!opts?.approvedEndpoint&&trial&&!!s.apiKey&&Trial.prefersInk?.()===true;");
  s=swap(s,"const model=trial?Trial.routeModel(settings,lane):s.model;","let model=trial?Trial.routeModel(settings,lane):s.model;");
  s=swap(s,"const url=trial?Trial.endpoint():approvedEndpoint","let url=trial?Trial.endpoint():approvedEndpoint");
  s=swap(s,"const modes=trial||approvedEndpoint?{stream:true,format:true}:gatewayModes.get(modeKey);","let modes=trial||approvedEndpoint?{stream:true,format:true}:gatewayModes.get(modeKey);");
  s=swap(s,"let data;try{data=JSON.parse(text)}catch{}\n          const e=new Error(data?.message||'笔墨服务返回异常，未扣笔墨。');",`let data;try{data=JSON.parse(text)}catch{}
          if(allowPersonalFallback&&Trial.prefersInk?.()===true&&res.status===429&&data?.code==='ink_unavailable'){
            trial=false;inkAction=null;model=s.model;url=s.baseUrl.replace(/\\/+$/,'')+'/chat/completions';
            const key=JSON.stringify([url,model]);
            if(!gatewayModes.has(key))gatewayModes.set(key,{stream:true,format:true});
            modes=gatewayModes.get(key);Trial.notePersonalFallback?.();continue;
          }
          const e=new Error(data?.message||'笔墨服务返回异常，未扣笔墨。');`);
  s=swap(s,"if(inkAction)inkAction.receipts.set(content,inkReceipt);","if(inkAction){inkAction.type=inkType;inkAction.receipts.set(content,inkReceipt);}");
  const marker="const modeKey=JSON.stringify([url,model]);";
  return swap(s,marker,"if(initial.length){const system=initial.findIndex(m=>m.role==='system');const i=system<0?initial.length-1:system;initial[i]={...initial[i],content:initial[i].content+'\\n'+"+JSON.stringify(style)+"};}\n  "+marker);

 });
 fileEdit('css/game.css',s=>s+'\n'+"#trialInkNotice .ink-notice-card{background:var(--paper,#f5ecdc);box-sizing:border-box;width:100%}\n#trialInkNotice .rm-body{max-height:min(52vh,24rem);overflow:auto;line-height:1.65;overflow-wrap:anywhere}\n#trialInkNotice .rm-ops button{min-height:44px}"+'\n');
 fileEdit('sw.js',s=>swap(s,"const ASSETS = [","const ASSETS = [\n  './css/trial-survey.css?v=525',"));
}
fileEdit('sw.js',s=>{const m=s.match(/const VERSION = 'hqy-[^']+';/);if(!m)throw Error('Missing cache version');return swap(s,m[0],m[0].replace("';","-"+target+"';"))});
if(target==='web')fileEdit('docs/butterfly-manual.md',s=>s.replaceAll('正式和公开试玩没有该功能','网页版没有该功能'));
const files=[];function walk(p){for(const e of fs.readdirSync(p,{withFileTypes:true})){const f=path.join(p,e.name);if(e.isDirectory())walk(f);else files.push(f)}}walk(dest);
const manifest={target,source:cp.execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),files:files.length,bytes:files.reduce((n,f)=>n+fs.statSync(f).size,0)};
fs.writeFileSync(path.join(dest,'release.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));