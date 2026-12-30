// 《红墙序》手写引导路由。只读静态定义，不需要浏览器或网络。
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {strict as assert} from 'node:assert';
import {sandbox} from '../tests/hqx/harness.mjs';
const root=new URL('../hongqiangxu/',import.meta.url);
const read=f=>readFileSync(new URL(f,root),'utf8');
const text=readdirSync(new URL('js/ui',root)).filter(f=>f.endsWith('.js')).map(f=>read('js/ui/'+f)).join('\n');
const guide=read('js/panel-guides.js');
const all=runInNewContext(guide+'\n;PanelGuides',{Archive:{guideMarks:()=>[]},document:{addEventListener(){}}});
const {pages,tabs,places,shelf,fittings,commonPlace}=all;
const ids=new Set(Array.from(text.matchAll(/panes\[['"]([^'"]+)['"]\]\s*=/g),m=>m[1]));
const list=k=>Object.keys(k).sort(),uniq=arr=>Array.from(new Set(arr)).sort();
assert.deepEqual(uniq([...list(pages),...list(tabs)]),[...ids].sort());
const {journey}=sandbox('journey');
assert.deepEqual(list(places),list(journey).filter(k=>!(k in shelf)));
assert.deepEqual(list(fittings),uniq([...read('index.html').matchAll(/data-local="tab" data-key="(\w+)"/g)].map(m=>m[1])));
const count={panes:ids.size,places:list(places).length,fittings:list(fittings).length,tabs:0,routes:0,automatic:0,manual:0};
function route(name,row){
  count.routes++;
  if(row?.skip||row?.shared){
    assert((row.skip||row.shared).length>=6,name);
    return;
  }
  assert(Array.isArray(row)&&row.length,name);
  const titles=new Set();
  for(const r of row){
    assert(!titles.has(r.title),name+' 同页重复 '+r.title);titles.add(r.title);
    assert(r.target&&r.title&&r.text,name);
    assert(r.text.length<=84,name+' 的提示过长');
    assert(!/(模型|联网|笔墨额度|自由输入|兑换码|API)/i.test(r.text));
    if(r.target.startsWith('@'))assert(text.includes(r.target.slice(1)),name+' '+r.target);
    if(r.target.includes('[data-do=')){
      const op=r.target.match(/data-do="([^"]+)"/)[1].replace(/^open-/,'');
      assert(text.includes(op)||/^save-\d+$/.test(op)&&text.includes("tag:'save-'+i"),name+' 无入口 '+op);
    }
    count[r.manual?'manual':'automatic']++;
  }
}
for(const [name,row] of Object.entries(pages))route(name,row);
for(const [name,row] of Object.entries(places))route(name,row);
for(const [name,row] of Object.entries(fittings))route(name,row);
for(const [name,subs] of Object.entries(tabs))for(const [tab,row] of Object.entries(subs)){
  route(name+'/'+tab,row);count.tabs++;
  const resolved=all.pathOf(name,tab);
  if(row.skip)assert.equal(resolved.rows,row);
  else if(row.shared)assert.equal(resolved.rows,pages[name]);
}
for(const [,page,expr] of text.matchAll(/sections\('([^']+)',(\[[^\]]+\])/g)){
  for(const [,tab] of expr.matchAll(/'([^']+)'/g)){
    assert(tabs[page]?.[tab]||tabs[page]?.通用,page+' 没登记 '+tab);
  }
}
route('场景共有',commonPlace);
for(const name of ['sheet','place','fit']){
  assert(read('index.html').includes('id="'+name+'Tips"'));
  assert(read('index.html').includes('id="'+name+'Review"'));
}
for(const key of ['trace','inquire','respond','hearing','plan','launch','prepare','sign','spy']){
  assert(text.includes("'"+key+"'"));
}
assert(!/UI\.(run|openSheet)|Archive\.(play|resume)|\.click\(\)|\.dispatchEvent\(/.test(guide),'提示不能代为操作');
console.log('引导登记',count);
