// 只打包 hongqiangxu/ 下明确支持的静态文件。目录版与单文件版共用同一份命令、字库和图像。
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {copyFileSync,existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {dirname,extname,join,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {game,mime,span} from './serve.mjs';

const workerSource=readFileSync(new URL('worker.txt',import.meta.url),'utf8');
const abs=name=>join(game,name), read=name=>readFileSync(abs(name)), source=name=>read(name).toString('utf8');
const digest=(body,encoding='hex')=>createHash('sha256').update(body).digest(encoding);
const posix=path=>path.split(sep).join('/');
export const files=readdirSync(game,{recursive:true,withFileTypes:true}).filter(e=>{
  assert(e.isDirectory()||e.isFile(),'游戏目录内只允许普通文件及目录');
  return e.isFile()&&e.name!=='sw.js';
}).map(e=>posix(relative(game,join(e.parentPath,e.name)))).sort();
export function worker(){
  const version=createHash('sha256').update(workerSource).update(span.toString());
  for(const name of files){
    assert(mime[extname(name)]&&/^(?:index\.html|manifest\.webmanifest|(?:css|js|assets)\/[A-Za-z0-9_.\/-]+)$/.test(name),'清单外文件 '+name);
    version.update(name).update(digest(read(name)));
  }
  return workerSource.replace('__VERSION__',JSON.stringify('1.'+version.digest('hex').slice(0,16)))
    .replace('__FILES__',JSON.stringify(files,null,2)).replace('__SPAN__',()=>span.toString());
}
function loader(){
  // 惰性解码，避免在开场就把所有立绘和长音轨展开。已解码的原件由浏览器管理。
  const urls=new Map();
  return path=>{
    if(!urls.has(path)){
      const node=document.getElementById('hqx-'+path);
      if(!node)throw Error('未找到本地原件 '+path);
      const raw=atob(node.textContent),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      const blob=new Blob([bytes],{type:node.dataset.mime});
      urls.set(path,URL.createObjectURL(blob));
      node.remove();
    }
    return urls.get(path);
  };
}
export function standalone(){
  const names=new Set(files),inline=new Set(),hashes=[];
  const asData=path=>{
    assert(names.has(path),'找不到资源 '+path);inline.add(path);
    return 'data:'+mime[extname(path)]+';base64,'+read(path).toString('base64');
  };
  function script(text){
    text=text.replace(/\r\n?/g,'\n').replace(/<\/script/ig,'<\\/script');
    hashes.push("'sha256-"+digest(text,'base64')+"'");
    return '<script>'+text+'</script>';
  }
  const embedded=[];
  for(const name of files){
    if(name.endsWith('.txt')){
      const credit=source(name).replaceAll('&','&amp;').replaceAll('<','&lt;');
      embedded.push('<template data-credit="'+name+'"><pre>'+credit+'</pre></template>');
    }else if(/^assets\/(?:rooms|appearance|audio|avatars|scenes)\//.test(name)){
      embedded.push('<script id="hqx-'+name+'" type="application/octet-stream" data-mime="'+mime[extname(name)]+'">'+read(name).toString('base64')+'</script>');
    }
  }
  embedded.push(script('const embeddedFile=('+loader.toString()+')();'));
  let html=source('index.html').replace(/href="(assets\/icons\/[^"]+)"/g,(_,path)=>'href="'+asData(path)+'"')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>{
      inline.add(file);
      const css=source(file).replace(/url\((['"]?)\.\.\/(assets\/[^)"'?]+)(?:\?[^)"']+)?\1\)/g,
        (_,quote,name)=>'url("'+asData(name)+'")');
      assert(!css.includes('../assets/'),'尚有外链 '+file);
      return '<style>'+css+'</style>';
    }).replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>{
      inline.add(file);return script(source(file));
    });
  for(const name of files.filter(x=>/\.(?:js|css)$/.test(x)))assert(inline.has(name),'未引用 '+name);
  const csp="default-src 'none'; base-uri 'none'; script-src "+hashes.join(' ')+"; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src blob: data:; connect-src 'none'; form-action 'none'; object-src 'none'";
  html=html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]+"/,(_,start)=>start+csp+'"');
  assert(html.includes(csp));
  return html.replace('<script>',()=>embedded.join('\n')+'\n<script>');
}
export function build(out){
  out=resolve(out);
  const target=join(out,'hongqiangxu'),one=join(out,'hongqiangxu.html');
  assert(!out.startsWith(resolve(game)+sep)&&out!==resolve(game)&&resolve(game)!==target,'请输出到源码以外的空目录');
  assert(!existsSync(target)&&!existsSync(one),'请指定新的输出目录，避免混入旧资源');
  for(const name of [...files,'sw.js']){
    const path=join(target,name);
    mkdirSync(dirname(path),{recursive:true});copyFileSync(abs(name),path);
  }
  writeFileSync(one,standalone());
  console.log(one,readFileSync(one).length,'bytes');
  return {target,one};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const args=process.argv.slice(2);
  const expected=worker();
  if(args.includes('--worker'))writeFileSync(abs('sw.js'),expected);
  if(!existsSync(abs('sw.js'))||source('sw.js')!==expected)throw Error('清单已过期，运行 node tools/hqx/pack.mjs --worker');
  console.log('红墙序 · '+files.length+' 项本地资源 · '+expected.match(/const VERSION="([^"]+)"/)[1]);
  if(args.includes('--output'))build(args[args.indexOf('--output')+1]);
}
