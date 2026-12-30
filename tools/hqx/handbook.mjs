// 线下验收手册。只读通过测试的截图和说明，不访问站点，不修改存档。
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {join,resolve} from 'node:path';
import {readFileSync,readdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {marked}=createRequire(import.meta.url)('marked');
assert(process.argv[2],'用法 node tools/hqx/handbook.mjs <完整验收目录>');
const results=resolve(process.argv[2]),repo=fileURLToPath(new URL('../../',import.meta.url));
const load=p=>readFileSync(p,'utf8'),run=JSON.parse(load(join(results,'result.json')));
assert(run.ok&&run.mode==='full');
const rows=JSON.parse(load(join(results,'samples.json'))).paths;
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const enc=s=>s.split('/').map(encodeURIComponent).join('/');
const groups={offline:'入宫与第一段人生',layout:'住处与屏幕尺寸',guides:'提示与重看',living:'衣食、家书和教养',boards:'十五项小游戏',
  invitation:'相邀与赴约',network:'宫谱里的往来',affiliation:'派系和御前引荐',table:'掌宴和席签',walk:'查案、审案与夜话',
  remedy:'说和与答辩',court:'御前消息与手动档',satchel:'积分、园游与书信',royal:'王爷与侍卫',finals:'终卷与结局卡',portable:'单文件重走人生',firefox:'直接从磁盘打开'};
const captions={
  '00-offline':'断网后重开','01-cover':'封面','02-arrival':'入宫初见','03-residence':'住处','04-list':'六宫名册','05-visit':'登门拜访','06-talk':'相见',
  '07-encounter':'轮值相遇','08-scroll':'打开绘卷','09-ending':'山水知音','01-hearsay':'最初的传闻','02-receipt':'查得存根','03-testimony':'经手人回话',
  '03-witness':'记下证词','04-submitted':'递交书证','05-corrected':'核实原件','05-delayed':'留条再来','06-reopen':'重查旧案','07-judge':'当堂传问',
  '08-trial':'核对交班簿','09-bargain':'私下交涉','09-frame':'伪造凭据','09-report':'具名告发','10-evening-accept':'夜话 · 两相情愿',
  '10-evening-declineOffer':'夜话 · 改变心意','10-evening-hesitate':'夜话 · 先等等','10-evening-imperial':'夜话 · 他想各自歇下',
  '10-evening-separate':'夜话 · 问他的意思','meet-fr-yun':'宁郡王','meet-fr-jing':'靖亲王','meet-fr-ke':'恪郡王','meet-fr-su':'肃亲王',
  'meet-fr-luo':'羽林侍卫','meet-fr-shen':'禁军侍卫',bed:'右侧床榻',desk:'左侧书案',received:'领取份例后'
};
const words={room:'住处宽度',play:'起局',complete:'结算',rescue:'副手补位',noSeat:'撤了侧席',resign:'交印',keep:'留任',
  ink:'杜采女',loom:'沈贤妃',2:'帝王',eastMarket:'东市',westMarket:'西市',teahouse:'茶楼',temple:'寺院',alliance:'盟约',clue:'线索',
  refused:'未接受',wait:'等候',contest:'请和',self:'自己调据',office:'求助主事人',refund:'补缴',help:'托人',refuse:'拒绝',objection:'有人不肯',paid:'协商补缴'};
const shots=[];
const gallery=Object.entries(groups).map(([key,name])=>{
  const pictures=readdirSync(join(results,'browser',key)).filter(n=>n.endsWith('.png'));
  assert(pictures.length>0&&!pictures.some(n=>/fail/i.test(n)));
  return '<section data-gallery="'+key+'"><h2>'+name+' <small>'+pictures.length+' 张</small></h2><div class="tiles">'+pictures.map(file=>{
    const id=shots.length,source=enc('浏览器画面/'+key+'/'+file),keyname=file.slice(0,-4);
    const alt=esc(captions[keyname]||keyname.split('-').map(x=>words[x]||x).join(' · '));
    shots.push(source);
    return '<button class="photo" data-id="'+id+'"><img src="'+source+'" alt="'+alt+'" loading="lazy"><span>'+alt+'</span></button>';
  }).join('')+'</div></section>';
}).join('');
const names={checklist:'验收清单',play:'游玩说明',saves:'验收存档',photos:'浏览器画面',stories:'事件目录',tests:'测试报告',audit:'依赖审计'};
const light=process.argv[3]?resolve(process.argv[3]):null;
if(light)delete names.photos;
function resource(rel){
  if(!light)return 'href="'+enc(rel)+'"';
  assert(!rel.includes('..')&&!rel.startsWith('/')&&!rel.includes(':'));
  const file=rel.split('/').at(-1),mime=rel.endsWith('.json')?'application/json':'text/markdown';
  const data=readFileSync(join(repo,rel));
  return 'download="'+esc(file)+'" href="data:'+mime+';base64,'+data.toString('base64')+'"';
}
const pages={checklist:'小砚验收清单',play:'主要系统',saves:'',stories:'事件清单',tests:'测试与长程模拟',audit:'依赖审计'};
function md(key){
  const file=key==='saves'?'验收存档/README.md':'docs/红墙序'+pages[key]+'.md';
  let raw=load(join(repo,file));
  if(light&&key==='saves'){
    raw=raw.replace('先解压，再从标题画面打开设置','点下表的存档名，下载单份 JSON。再从《红墙序》标题画面打开设置');
  }
  if(light&&key==='checklist'){
    raw=raw.replace('解压[验收存档]', '点开[验收存档]').replace('下文引用组号和文件名中的关键词。','可按下面的组号或关键词查找，点文件名保存单份进度。');
  }
  const html=marked.parse(raw,{gfm:true}).replace(/href="([^"]+)"/g,(_,url)=>{
    const path=decodeURIComponent(url);
    if(path.includes('验收存档/README.md'))return 'href="#saves"';
    for(const [k,n] of Object.entries(pages))if(n&&path.includes(n+'.md'))return 'href="#'+k+'"';
    if(key==='saves'&&path.endsWith('.json')){
      assert(rows.some(r=>r.path===path),path);
      return (light?'':'download ')+resource('验收存档/'+path);
    }
    if(path.endsWith('README.md#开发与复验'))return resource('README.md');
    assert(!/^\w+:/.test(path));
    return resource(path.startsWith('../')?path.slice(3):'docs/'+path);
  });
  return html.replaceAll('<table>','<div class="table" tabindex="0"><table>').replaceAll('</table>','</table></div>');
}
const filter=k=>'<div class="bar"><input type="search" aria-label="筛选" placeholder="'+(k==='stories'?'输入事件编号、人物、场合或效果':'输入存档名、宫历、位份或操作')+'"><output></output></div>';
const picks='<div class="bar"><label>查看　<select id="pick"><option value="">全部 '+shots.length+' 张画面</option>'+
  Object.entries(groups).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label></div>';
const html=`<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file: data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<link rel="icon" href="data:,"><title>红墙序 · 小砚验收手册</title>
<style>
*{box-sizing:border-box}[hidden]{display:none!important}html{overflow-wrap:anywhere;background:#f4ecdf;color:#412d24;font:16px/1.82 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;scrollbar-gutter:stable}body{margin:0}button,input,select{font:inherit;color:inherit}button{cursor:pointer}a{color:#8b352d;text-underline-offset:4px}a:hover{color:#c74736}h1,h2,h3,.brand{font-family:"Songti SC","Noto Serif CJK SC","SimSun",serif;line-height:1.45}a,button{-webkit-tap-highlight-color:#d8aa8666}button:focus-visible,a:focus-visible{outline:3px solid #995129;outline-offset:2px}
header{background:#4d2727;color:#fff2d7;border-top:5px solid #b5885b;border-bottom:1px solid #bf9661}
.mast,nav div,main{max-width:1160px;margin:auto;padding:0 clamp(14px,4vw,48px)}.mast{display:flex;align-items:center;gap:24px;padding-block:30px}.brand{font-size:clamp(34px,6vw,52px);letter-spacing:.12em;white-space:nowrap}.edition{border-left:1px solid #bb8b6e;padding-left:1.6em}.edition b{font-size:17px;letter-spacing:.12em}.edition span{display:block;color:#e7c9af;font-size:13px}
nav{position:sticky;top:0;z-index:2;background:#fcf6ec;box-shadow:0 2px 7px #35191412;border-bottom:1px solid #dfcfb8}nav div{display:flex;overflow:auto;gap:clamp(14px,3vw,38px)}nav a{flex:none;display:block;padding:14px 0 10px;border-bottom:4px solid transparent;color:#6c4c3d;font-size:15px;text-decoration:none}nav a[aria-current=page]{color:#822d29;border-color:currentColor;font-weight:700}
main{padding-top:28px;padding-bottom:68px}h1{margin:0 0 24px;font-size:clamp(23px,3.6vw,32px);color:#6a2620}h2{font-size:21px;color:#823d2c;display:flex;align-items:center;gap:16px;margin:34px 0 15px}h2:after{content:'';flex:1;border-top:1px solid #cebca2}small{font:13px system-ui;color:#876347}p,li{max-width:53em}p{margin:10px 0}li{margin:8px 0}ol,ul{padding-inline-start:1.4em}code{font-size:.9em;overflow-wrap:anywhere;color:#75422d}strong{color:#612722}
.table{overflow:auto;margin:18px 0;border:1px solid #dccbb5;border-radius:8px;background:#fffaf1}table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.65;text-align:left}th,td{vertical-align:top;text-align:left;padding:12px 15px;overflow-wrap:anywhere}th{background:#e9dbc5;color:#614330;font-weight:600;white-space:nowrap}tr+tr td{border-top:1px solid #e9ddc9}tr:nth-child(even) td{background:#fcf5ea}tr:hover td{background:#f6ead7}td:first-child{min-width:8em;color:#6b3d2f}
#saves table{min-width:630px}#saves td:first-child{width:26%}#saves td:nth-child(2){width:29%}#stories table{min-width:1060px}#stories td:nth-child(7){width:9em}#stories td:last-child{width:30%}#stories td:nth-child(6){width:15%}#stories .table{max-height:62dvh}#stories th{position:sticky;top:0}blockquote,.bar{padding:12px 16px;margin:18px 0;background:#eaddc8;border-left:3px solid #ae7958}.bar{display:flex;align-items:center;gap:14px;flex-wrap:wrap}.bar input{flex:1;min-width:6em}input,select{background:#fffbf2;border:1px solid #c5a589;border-radius:5px;padding:7px 12px;min-height:44px}output{white-space:nowrap;font-size:14px}
.tiles{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(175px,100%),1fr))}.photo{display:flex;align-items:center;flex-direction:column;padding:8px;background:#fff9f0;border:1px solid #d6c0a4;border-radius:8px;box-shadow:0 4px 12px #6e3e2210;min-width:0}.photo:hover{border-color:#7d3a26}.photo img{background:#e4d5bf;object-fit:contain;width:100%;height:clamp(200px,28vw,348px);border-radius:4px}.photo span{font-size:14px;line-height:1.45;margin:9px auto 4px}dialog{background:#251818;color:#fff3dc;border:1px solid #c59464;max-height:100dvh;max-width:100%;padding:10px;border-radius:8px}dialog::backdrop{background:#1f1110de}dialog img{display:block;max-width:93vw;max-height:calc(100dvh - 122px);margin:auto}dialog p{font-size:13px;text-align:center;margin:5px auto}dialog div{display:flex;gap:8px;justify-content:center}dialog button{border:1px solid #a57356;border-radius:5px;background:#512d28;padding:7px 16px;min-height:44px;font-size:14px}
@media(max-width:640px){.mast{padding-block:20px;gap:13px}.edition{padding-left:14px}.edition span{font-size:11px}.edition b{font-size:14px}.tiles{grid-template-columns:1fr 1fr;gap:8px}.photo{padding:4px}.photo img{height:65vw}th,td{padding:10px}html{font-size:15px}.bar{padding:9px}.bar input{font-size:16px}.bar output{font-size:12px}}
#checklist ul:has(input){padding:0;list-style:none}
#checklist label{display:grid;grid-template-columns:24px 1fr;gap:10px;align-items:start;padding:8px 0;cursor:pointer}
#checklist li:has(label){border-bottom:1px solid #d8c9b3}
#checklist label:has(:checked){color:#57704b}
#checklist input[type=checkbox]{min-height:0;width:21px;height:21px;padding:0;margin:4px 0;accent-color:#754133}
#checklist .counter{font-size:14px;font-weight:500;display:block;line-height:1.5;letter-spacing:0;color:#745949;margin-top:8px}
article.filtered>p,article.filtered>h1{display:none}
article.filtered .bar{margin-bottom:7px}
article.filtered h2{margin-top:14px}
@media(max-width:680px){
#saves .table,#stories .table{overflow-x:hidden}
#saves table,#stories table,#saves tbody,#stories tbody{display:block;min-width:0}
#saves thead,#stories thead{display:none}
#saves tr:not([hidden]),#stories tr:not([hidden]){display:block;padding:12px 13px;border-bottom:1px solid #dac9b1}
#saves tr:last-child,#stories tr:last-child{border:0}
#saves tr td:nth-child(n),#stories tr td:nth-child(n){display:block;padding:3px 0;border:0;min-width:0;width:100%;background:none}
#saves tr td:first-child a{display:inline-flex;align-items:center;min-height:44px;gap:8px;border:1px solid #ccab8d;padding:7px 14px;border-radius:6px;background:#f6e6ce;color:#71261c;text-decoration:none;font-size:16px;font-weight:600}
#saves tr td:first-child a:before{content:'↓';font-size:17px}
#saves tr td:nth-child(2),#stories tr td:first-child{font-size:13px;color:#845e46}
#stories tr td:nth-child(2){display:block;font-size:18px;color:#6a2620;font-weight:700}
#stories tr td:nth-child(3),#stories tr td:nth-child(4),#stories tr td:nth-child(5){display:inline-block;width:auto;border-radius:3px;padding:2px 6px;margin:3px 5px 4px 0;background:#efe1cb;font-size:13px}
#stories tr td:nth-child(6):before{content:'另需满足　';color:#815640}
#stories tr td:nth-child(7):before{content:'权重 / 冷却　';color:#815640}
#stories tr td:last-child{padding-top:7px;border-top:1px dashed #d5bfa4;margin-top:5px}
}
@media print{nav,dialog,.bar{display:none}.table,#stories .table{overflow:visible;max-height:none}#stories table,#saves table{min-width:0}body,html{background:white}tr{break-inside:avoid}}
</style></head><body>
<header><div class="mast"><span class="brand">红墙序</span><div class="edition"><b>小砚验收手册</b><span>离线初版　${run.package.version}</span></div></div></header>
<noscript><p>当前应用只提供文件预览。请用支持脚本的完整浏览器打开本手册。</p></noscript>
<nav aria-label="手册目录"><div>${Object.entries(names).map(([k,v])=>'<a href="#'+k+'">'+v+'</a>').join('')}</div></nav>
<main>${Object.keys(names).map(k=>'<article id="'+k+'" hidden>'+(k==='photos'?'<h1>浏览器画面</h1><p>来自本轮自动化验收，包含剧情和结局。轻点看原图，方向键可以翻页。屏幕尺寸由桌面浏览器模拟。</p>'+picks+gallery:
  (k==='stories'||k==='saves'?filter(k):'')+md(k))+'</article>').join('')}</main>
<dialog><img alt=""><p></p><div><button id="prev">上一张</button><button id="next">下一张</button><button id="close">关闭</button></div></dialog>
<script>
const $=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
function change(){
 const current=all('nav a').find(a=>a.hash===location.hash)||$('nav a');
 for(const a of all('nav a'))if(a===current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 for(const p of all('article'))p.hidden=p.id!==current.hash.slice(1);
 current.scrollIntoView({block:'nearest',inline:'nearest'});scrollTo(0,0);document.title='红墙序 · '+current.textContent;
}
onhashchange=change;change();
const checks=all('#checklist li>input[type=checkbox]'),count=document.createElement('span');
count.className='counter';count.setAttribute('aria-live','polite');$('#checklist h1').append(count);
const countUp=()=>{count.textContent='实机检查　'+checks.filter(b=>b.checked).length+' / '+checks.length+'　勾选仅在本页保留'};
for(const control of checks){
 const li=control.parentNode,label=document.createElement('label'),box=document.createElement('span');
 control.disabled=false;control.remove();box.append(...li.childNodes);label.append(control,box);li.append(label);control.onchange=countUp;
}
countUp();
for(const pane of [$('#stories'),$('#saves')]){
 const input=pane.querySelector('input'),n=pane.querySelector('output');
 const lines=[...pane.querySelectorAll('tbody tr')].map(t=>[t,t.textContent.toLowerCase()]);
 const update=()=>{
   const query=input.value.trim().toLowerCase().split(/\\s+/);
   pane.classList.toggle("filtered",!!input.value.trim());
   let total=0;
   for(const [item,s] of lines){item.hidden=!query.every(k=>s.includes(k));if(!item.hidden)total++}
   n.textContent=total+' / '+lines.length+' 条';
   for(const box of pane.querySelectorAll('.table')){
     box.scrollTop=0;
     if(pane.id==='saves'){
       const none=!box.querySelector('tr:not([hidden]) td');
       box.hidden=none;
       for(let p=box.previousElementSibling;p&&['P','H2'].includes(p.tagName);p=p.previousElementSibling){p.hidden=none;if(p.tagName==='H2')break}
     }
   }
 };
 input.oninput=update;update();
}
const dialog=$('dialog'),pic=$('dialog img');
let index=0,openerButton;
if($('#pick'))$('#pick').onchange=e=>{for(const section of all('[data-gallery]'))section.hidden=e.target.value&&section.dataset.gallery!==e.target.value};
function show(step){
 const list=all('[data-gallery]:not([hidden]) .photo');
 index=(index+list.length+step)%list.length;
 const img=list[index].querySelector('img');pic.src=img.src;pic.alt=img.alt;
 $('dialog p').textContent=img.alt+'　'+(index+1)+' / '+list.length;
 if(!dialog.open)dialog.showModal();
}
for(const button of all('.photo'))button.onclick=()=>{openerButton=button;index=all('[data-gallery]:not([hidden]) .photo').indexOf(button);show(0)};
$('#prev').onclick=()=>show(-1);$('#next').onclick=()=>show(1);$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>openerButton?.focus({preventScroll:true});
dialog.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();show(e.key==='ArrowLeft'?-1:1)}};
</script></body></html>`;
if(light){
  assert.equal((html.match(/download="[^"]+\.json" href="data:application\/json;base64/g)||[]).length>=rows.length,true);
  assert(!html.includes('浏览器画面/'));
  writeFileSync(light,html);
  console.log(rows.length,'份内嵌存档',light);
}else{
  assert.equal((html.match(/download href=/g)||[]).length,rows.length);
  writeFileSync(join(results,'验收手册.html'),html);
  console.log(rows.length,'份可下载的存档',shots.length,'张截图和结局图',join(results,'验收手册.html'));
}
