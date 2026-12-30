import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const root=new URL('../../hongqiangxu/js/',import.meta.url);
const sub=dir=>readdirSync(new URL(dir+'/',root)).filter(f=>f.endsWith('.js')).sort().map(f=>dir+'/'+f.slice(0,-3));
const scripts=['engine/core','content','rules','shared','fit-portraits','wardrobe','dressing','courtyard-planting',
  'forbidden-romance','life-endings',...sub('engine').filter(f=>f!=='engine/core'),...sub('story')];
const source=scripts.map(f=>readFileSync(new URL(f+'.js',root),'utf8')).join('\n');
export const example={name:'宋明珠',family:0,face:0,aim:'tong',emperor:0,attributes:[65,63,62],skills:{琴:20,书:20}};
export function sandbox(extra='',globals={}){
  const doc={addEventListener(){}};
  const context={globalThis:{...globals},structuredClone,console,example,document:doc,toast(){},...globals};
  if(!process.env.HQX_VM){
    const expose=';return ({get s(){return state},get phase(){return phase},beginRun,invariant,perform,dispatch,commands,consorts,seeStats,example,dice,actorName,'+extra+'})';
    return Function(...Object.keys(context),source+expose)(...Object.values(context));
  }
  return runInNewContext(source+'\n;({get s(){return state},get phase(){return phase},beginRun,invariant,perform,dispatch,commands,consorts,seeStats,example,dice,actorName,'+extra+'})',
    {structuredClone,console,example,document:doc,toast(){},...globals},{filename:'hqx.local.js'});
}
export {scripts,source};
