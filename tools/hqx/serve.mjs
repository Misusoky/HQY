// 静态包本身无需 Node。这个可选的回环服务供手机尺寸测试、离线缓存验收用。
import {createServer} from 'node:http';
import {stat,realpath} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {extname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
export const game=fileURLToPath(new URL('../../hongqiangxu/',import.meta.url));
export const mount='/hongqiangxu/';
export const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml',
  '.jpg':'image/jpeg','.woff2':'font/woff2','.ttf':'font/ttf','.mp3':'audio/mpeg','.m4a':'audio/mp4','.wav':'audio/wav','.txt':'text/plain; charset=utf-8'};
export function span(header,size){
  const parts=/^bytes=(\d*)-(\d*)$/.exec(header);
  if(!parts||!parts[1]&&!parts[2])return;
  const start=parts[1]?Number(parts[1]):Math.max(0,size-Number(parts[2]));
  const end=parts[1]&&parts[2]?Math.min(size-1,Number(parts[2])):size-1;
  if(!Number.isSafeInteger(start)||start<0||start>end||start>=size)return;
  return {start,end};
}
export async function serve(port=0,path=game,events=null){
  const root=await realpath(path);
  const server=createServer(async (req,res)=>{
    const fail=code=>{res.statusCode=code;res.end()};
    try{
      if(!['GET','HEAD'].includes(req.method))return fail(405);
      const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
      if(!name.startsWith(mount)||name.includes('\\')||name.includes('\0'))return fail(404);
      const fn=await realpath(join(root,name.slice(mount.length)||'index.html')),type=mime[extname(fn)];
      if(!fn.startsWith(root+sep)||!type)return fail(404);
      const f=await stat(fn);
      if(!f.isFile())return fail(404);
      events?.push({name,range:req.headers.range});
      res.setHeader('Content-Type',type);
      res.setHeader('Cache-Control','no-cache');
      res.setHeader('Accept-Ranges','bytes');
      let range;
      if(req.headers.range){
        range=span(req.headers.range,f.size);
        if(!range){res.setHeader('Content-Range','bytes */'+f.size);return fail(416)}
        res.statusCode=206;
        res.setHeader('Content-Range','bytes '+range.start+'-'+range.end+'/'+f.size);
      }
      res.setHeader('Content-Length',range?range.end-range.start+1:f.size);
      if(req.method==='HEAD')return res.end();
      const stream=createReadStream(fn,range);
      stream.on('error',()=>res.destroy());
      res.once('close',()=>stream.destroy());
      stream.pipe(res);
    }catch{fail(404)}
  });
  await new Promise((yes,no)=>server.once('error',no).listen(port,'127.0.0.1',yes));
  const base='http://127.0.0.1:'+server.address().port+mount;
  return {base,server,close:()=>new Promise(ok=>{server.close(ok);server.closeAllConnections()})};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
  const port=Number(process.env.HQX_PORT||process.argv[2]||8624);
  const {base}=await serve(port,process.argv[3]||game);
  console.log('《红墙序》本机测试地址  '+base);
}
