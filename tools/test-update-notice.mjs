import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const notice=readFileSync('js/update-notice.js','utf8');
const key='hqy_update_notices_seen_v1';
function boot(storage=new Map(),xhs=false,version=null){
 const node=tag=>{const values=new Set();return {tag,children:[],attrs:{},style:{},isConnected:true,appendChild(x){this.children.push(x)},append(...xs){this.children.push(...xs)},classList:{add:x=>values.add(x),remove:x=>values.delete(x),contains:x=>values.has(x)},getBoundingClientRect(){},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},focus(){}}};
 const body=node('body'),ctx=vm.createContext({document:{body,activeElement:body,readyState:'complete',createElement:node},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},...xhs?{XhsRuntime:{}}:{}});
 vm.runInContext(version?notice.replace(/version:'\d+'/u,`version:'${version}'`):notice,ctx);
 return {body,run:s=>vm.runInContext(s,ctx),storage};
}
test('公告版本和离线缓存版本一致，入口已加载且预缓存',()=>{
 const sw=readFileSync('sw.js','utf8'),html=readFileSync('index.html','utf8');const v=notice.match(/version:'(\d+)'/)[1];assert.match(sw,new RegExp(`hqy-${v}'`));for(const s of [sw,html])assert.ok(s.includes('js/update-notice.js?v='+v));
});
test('每个版本、每个独立玩家首次展示；关闭、刷新、旧档载入不重弹',()=>{
 const storage=new Map(),a=boot(storage);assert.equal(a.body.children.length,1);assert.ok(a.body.children[0].classList.contains('on'));assert.equal(a.run('UpdateNotice.show()'),false);a.run('UpdateNotice.close()');assert.equal(a.body.children[0].attrs['aria-hidden'],'true');assert.equal(boot(storage).body.children.length,0);const next=String(Number(notice.match(/version:'(\d+)'/)[1])+1);const n=boot(storage,false,next);assert.equal(n.body.children.length,1);assert.equal(boot(storage,false,next).body.children.length,0);assert.equal(boot(storage).body.children.length,0);assert.equal(boot(new Map()).body.children.length,1);assert.equal(JSON.parse(storage.get(key)).length,2);
});
test('公告只写小红书玩家能感受到的更新，编号连续',()=>{const a=boot(new Map()),b=boot(new Map(),true);const paragraphs=x=>x.body.children[0].children[0].children[1].children.map(n=>n.textContent);assert.deepEqual(paragraphs(b),paragraphs(a));assert.equal(paragraphs(a).length,28);assert.ok(paragraphs(a).at(-1).includes("修了一些其他的 UI 和小 bug"));assert.ok(paragraphs(a)[26].includes("捏主角"));assert.ok(paragraphs(a)[25].includes("妃嫔会主动"));assert.ok(paragraphs(a)[24].includes("三旬内"));assert.ok(paragraphs(a)[23].includes("本旬新鲜事"));paragraphs(a).forEach((t,i)=>assert.match(t,new RegExp('^'+(i+1)+'\. ')));assert.match(paragraphs(a)[0],/导入存档不再卡住/);assert.match(paragraphs(a)[1],/接下此事/);assert.match(paragraphs(a)[2],/铺排时换诗句/);assert.match(paragraphs(a)[3],/御花园偶遇/);assert.match(paragraphs(a)[4],/结局都写了达成条件/);assert.match(paragraphs(a)[5],/失败一次/);assert.match(paragraphs(a)[6],/御花园闲逛不再莫名扣体质/);assert.match(paragraphs(a)[7],/请废皇后/);assert.match(paragraphs(a)[8],/界面清爽/);assert.match(paragraphs(a)[9],/本旬新鲜事清爽/);assert.match(paragraphs(a)[10],/行事里不再显示可达成的结局/);assert.match(paragraphs(a)[11],/不再刻意强调成年/);assert.match(paragraphs(a)[12],/曲水亭不再单独放向亲王见礼/);assert.match(paragraphs(a)[13],/点查证，会弹个小窗/);assert.match(paragraphs(a)[14],/焦点框删掉了/);assert.match(paragraphs(a)[15],/结合当前存档回答.*只剩一个勾选/);assert.match(paragraphs(a)[16],/六宫拜访名册/);assert.match(paragraphs(a)[17],/对话更稳/);assert.match(paragraphs(a)[18],/住处换新图/);paragraphs(a).forEach(t=>assert.doesNotMatch(t,/试玩|黑框|标题页/))});
