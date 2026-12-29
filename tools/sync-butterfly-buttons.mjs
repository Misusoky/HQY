/* 从现行界面更新固定按钮名索引。条件、效果和动态按钮由主手册与运行数据解释。 */
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
const read=rel=>readFileSync(new URL('../'+rel,import.meta.url),'utf8');
const clean=markup=>markup.replace(/\$\{[^{}]*\}/g,'').replace(/<[^>]*>/g,'')
  .replace(/&(?:nbsp|ensp|emsp);/g,' ').replace(/&amp;/g,'&')
  .replace(/\\n/g,' ').replace(/\s+/g,' ').trim();
function fixedLabels(src){
  // 保留给旧流程的原生窗口不提供当前入口，不能把它的按钮写进手册。
  src=src.replace(/<dialog\b[^>]*\bdata-legacy-only\b[^>]*>[\s\S]*?<\/dialog>/g,'');
  const rows=[];
  // 模板里的 > 可能在属性的 JS 表达式中；简单跳过成对引号、模板变量和标签开始。
  const tags=/<button\b(?:[^"'\x60\{>]|"[^"]*"|'[^']*'|\x60[^\x60]*\x60|\$?\{[^{}]*\})*>([\s\S]*?)<\/button>/g;
  for(const m of src.matchAll(tags)){
    // 旧式字符串拼接与模板插值一样是动态文字，不能把表达式抄进玩家手册。
    if(m[1].includes('<button')||/['"]\s*\+|\+\s*['"]/.test(m[1]))continue;
    const label=clean(m[1]).replace(/^[◀›‹↻\s·]+|[◀›‹↻\s·]+$/g,'').trim();
    if(!label||!/[\p{Script=Han}]/u.test(label)||label.length>45||/[{}<>=$\x60]/.test(label))continue;
    rows.push(label);
  }
  // 互动菜单的实际按钮由 interItem 生成，第二个参数为固定字样，条件仍看当场角色。
  for(const m of src.matchAll(/\binterItem\('[a-zA-Z]+','([\u3400-\u9fff]+)'/g))rows.push(m[1]);
  return [...new Set(rows)];
}
export function buttonAppendix(){
  const groups=[
    ['封面、住处、地图、对话与弹窗','index.html'],
    ['页签、道具、档案、案件、差事及设置','js/ui.js'],
    ['对话、场景选择、确认与反馈','js/game.js'],
    ['绘卷','js/life-ending-ui.js'],
    ['开局与题名入册','js/rules.js']
  ];
  return ['<!-- fixed-buttons:start -->','## 固定按钮称呼索引',
    '这是本版界面源码里的固定文字，给同名、简称、异写做对照。条件按钮不是任何情况下都会出现；随机姓名、物品名、行动效果和是否可点击以主手册及本档为准。',
    ...groups.map(([label,path])=>'- '+label+'：'+fixedLabels(read(path)).map(x=>'「'+x+'」').join('、')+'。'),
    '<!-- fixed-buttons:end -->'].join('\n');
}
export function validateButtons(doc){return doc.includes(buttonAppendix())}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const path=fileURLToPath(new URL('../docs/butterfly-manual.md',import.meta.url));
  const text=readFileSync(path,'utf8');
  if(process.argv.includes('--check')){
    if(!validateButtons(text)){console.error('按钮名索引需要同步：node tools/sync-butterfly-buttons.mjs');process.exitCode=1}
  }else{
    const base=text.replace(/\n*<!-- fixed-buttons:start -->[\s\S]*?<!-- fixed-buttons:end -->\s*$/,'').trimEnd();
    writeFileSync(path,base+'\n\n'+buttonAppendix()+'\n');
  }
}
