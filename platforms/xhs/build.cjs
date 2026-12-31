/* Build the miniTool from the same source commit as the browser editions.
 * The approved asset cache contains only derived media and its atlas; no copied game modules.
 * Fail closed if artwork or an adaptation contract changes. Never upload from this command. */
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto'),cp=require('child_process');
const parser=require('@babel/parser'),traverse=require('@babel/traverse').default;
const [sourceArg,outArg,cacheArg]=process.argv.slice(2);
if(!sourceArg||!outArg||!cacheArg)throw Error('Usage: node platforms/xhs/build.cjs <source> <new-output-dir> <approved-asset-cache>');
const source=path.resolve(sourceArg),out=path.resolve(outArg),cache=path.resolve(cacheArg);
if(fs.existsSync(out))throw Error('Output directory already exists');
const manifest=require('./approved-assets.json'),adaptation=require('./adaptation.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const all=root=>{let files=[];function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.isFile())files.push(path.relative(root,f).replaceAll('\\','/'));else throw Error('Unexpected file type '+f)}}walk(root);return files.sort()};
const verify=(root,map)=>{for(const [n,h] of Object.entries(map)){const file=path.resolve(root,n);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||hash(fs.readFileSync(file))!==h)throw Error('Asset changed or missing: '+n+'; refresh the approved media cache before building.')}};
const sourceAssets=all(path.join(source,'assets')).map(f=>'assets/'+f);
if(JSON.stringify(sourceAssets)!==JSON.stringify(Object.keys(manifest.sourceAssets).sort()))throw Error('Source asset inventory changed; refresh the media cache.');
verify(source,manifest.sourceAssets);verify(cache,manifest.approvedAssets);
const stage=fs.mkdtempSync(path.join(os.tmpdir(),'hqy-xhs-build-'));
const env={...process.env,NODE_PATH:[path.join(__dirname,'node_modules'),process.env.NODE_PATH].filter(Boolean).join(path.delimiter)};
function run(file,args){const r=cp.spawnSync(process.execPath,[file,...args],{env,encoding:'utf8',maxBuffer:32*1024*1024});if(r.status!==0)throw Error(path.basename(file)+' failed: '+r.stdout+' '+r.stderr);return r.stdout;}
try{
 for(const n of ['scan-handlers.cjs','compile-handlers.cjs'])fs.copyFileSync(path.join(__dirname,n),path.join(stage,n));
 run(path.join(stage,'scan-handlers.cjs'),[source]);run(path.join(stage,'compile-handlers.cjs'),[]);
 const handlerReport=JSON.parse(read(path.join(stage,'handler-compile-report.json')));
 if(handlerReport.failures.length)throw Error('Unsupported handlers: '+JSON.stringify(handlerReport.failures));
 const built=path.join(stage,'output');
 run(path.join(__dirname,'compile.cjs'),[source,built,path.join(stage,'xhs-bind-source.js')]);
 for(const [n,entry] of Object.entries(adaptation)){
   const file=path.join(built,n);let data=read(file),original=hash(data)===entry.before;
   if(original){for(const e of [...entry.edits].reverse()){if(data.slice(e.offset,e.offset+e.old.length)!==e.old)throw Error('Adapter drift: '+n);data=data.slice(0,e.offset)+e.replacement+data.slice(e.offset+e.old.length)}if(hash(data)!==entry.after)throw Error('Adapter parity failed: '+n)}
   else{for(const e of entry.edits){const i=data.indexOf(e.old);if(i<0||data.indexOf(e.old,i+1)>=0)throw Error('Adapter conflict or ambiguity: '+n+'; update the adaptation against the current source.');data=data.slice(0,i)+e.replacement+data.slice(i+e.old.length)}}
   fs.writeFileSync(file,data);
 }
 // Keep the existing track IDs for saved preferences; label the retained tracks consecutively.
 const musicFile=path.join(built,'js/storage.js');let music=read(musicFile);
 const tracks=music.match(/const BGM_TRACKS=\[[^\]]*\];/);
 if(!tracks||!/^const BGM_TRACKS=\[\{id:2,name:'二',src:[^}]+\},\{id:4,name:'四',src:[^}]+\},\{id:6,name:'六',src:[^}]+\}\];$/.test(tracks[0]))throw Error('Unexpected miniTool BGM mapping');
 music=music.replace(tracks[0],tracks[0].replace(/name:'[^']*'/g,(()=>{let i=0;return()=>"name:'"+['一','二','三'][i++]+"'"})()));fs.writeFileSync(musicFile,music);
 // Only actual, trusted click handlers may invoke media APIs; ordinary dispatch never does.
 const bindFile=path.join(built,'xhs-bind.js');let bind=read(bindFile),edits=[];
 traverse(parser.parse(bind,{sourceType:'script'}),{ArrayExpression(p){const n=p.node;if(n.elements.length===2&&n.elements[0]?.type==='NewExpression'&&n.elements[1]?.type==='FunctionExpression'&&/LifeCard\.(?:save|share)\(\)/.test(bind.slice(n.start,n.end))){let a=n.start,b=n.end;while(/\s/.test(bind[b]||''))b++;if(bind[b]===',')b++;else{while(/\s/.test(bind[a-1]||''))a--;if(bind[a-1]===',')a--}edits.push([a,b])}}});
 if(edits.length!==2)throw Error('Unexpected media handler count '+edits.length);
 for(const [a,b] of edits.sort((a,b)=>b[0]-a[0]))bind=bind.slice(0,a)+bind.slice(b);
 fs.writeFileSync(bindFile,bind);
 for(const n of all(path.join(__dirname,'adapter'))){fs.copyFileSync(path.join(__dirname,'adapter',n),path.join(built,n))}
 for(const n of Object.keys(manifest.approvedAssets)){const file=path.join(built,n);fs.mkdirSync(path.dirname(file),{recursive:true});fs.copyFileSync(path.join(cache,n),file)}
 const audit=JSON.parse(run(path.join(__dirname,'audit-xhs.cjs'),[built]));if(audit.bad.length||audit.attrsTotal)throw Error('Static security audit failed '+JSON.stringify(audit));
 const actual=all(built),bytes=actual.reduce((sum,f)=>sum+fs.statSync(path.join(built,f)).size,0);
 if(actual.length>200||bytes>30*1024*1024)throw Error('Platform file-count or extracted-size limit');
 const baselineDiff=[...new Set([...Object.keys(manifest.publishedTree),...actual])].filter(n=>!fs.existsSync(path.join(built,n))||hash(fs.readFileSync(path.join(built,n)))!==manifest.publishedTree[n]);
 const verifyBaseline=process.env.HQY_REQUIRE_PUBLISHED_PARITY==='1';
 if(verifyBaseline&&baselineDiff.length)throw Error('Published parity mismatch '+baselineDiff.join(', '));
 fs.cpSync(built,out,{recursive:true,errorOnExist:true,force:false});
 console.log(JSON.stringify({files:actual.length,uncompressedBytes:bytes,security:audit,baselineDiff,output:out},null,2));
}finally{fs.rmSync(stage,{recursive:true,force:true})}