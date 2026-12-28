// 运行：node tools/check-dialogue-offline.mjs [--extended] [--compare 基线目录] [--json]；仅离线 Node 单测。
import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs,promisify} from 'node:util';

const {values:options}=parseArgs({options:{
  extended:{type:'boolean'},compare:{type:'string'},json:{type:'boolean'}
}});
const current=fileURLToPath(new URL('../',import.meta.url));
const guard=fileURLToPath(new URL('dialogue-no-network.cjs',import.meta.url));
const base=options.compare&&resolve(options.compare);
if(base&&!existsSync(resolve(base,'tools/test-dialogue-facts.mjs')))throw Error('--compare 需要提供已解包的 dev 根目录');
const groups={
  core:[
  'dialogue-facts', 'duty-acceptance', 'scene-item-review', 'faction-talk',
  'ally-visit', 'pending-closure', 'palace-authority', 'heir-family',
  'social-visits', 'residence', 'gift-followup', 'model-efficiency',
  'court-currents', 'servant-duties'
  ],
  ...(options.extended?{
    related:[
  'action-autosave', 'acquired-toast', 'bag-props', 'chamber-intel',
  'court-crisis', 'court-investigation', 'court-journals', 'court-plans',
  'court-stakes', 'court-table', 'craft-effects', 'dressing',
  'emperor-romance', 'faction-fear', 'family-sister', 'hearing',
  'heir-growth', 'heir-rites', 'heqin-charter-repeat', 'incense-dial',
  'ink-settlement', 'item-picker-tabs', 'late-court', 'life-scrolls',
  'model-json', 'model-replies', 'npc-exit', 'npc-life',
  'npc-tastes', 'optional-festival', 'ordered-custom-promotion', 'personal-maids',
  'player-intrigue', 'promotion-gifts', 'rank-epithet', 'royal-fear',
  'scene-walkthrough', 'scheme-settlement', 'spy-notices', 'studio-inventory',
  'time-pace', 'visit-and-address', 'visitor-event', 'wardrobe-social'
    ],
    help:[
  'intrigue-tutorial', 'butterfly-catalog', 'butterfly', 'precache-singleflight'
    ]
  }:{}),
  audit:['dialogue-audit','chamber-romance']
};
const execAsync=promisify(execFile);
const nodes=['tests','pass','fail','cancelled','skipped','todo'];

async function run(cwd,name){
  const file='tools/test-'+name+'.mjs';
  const args=['--require',guard,'--test','--test-reporter=tap'];
  // dev 的布局断线用例等待一个未提供的模拟回包。让 Node 明确记录 cancelled。
  if(name==='player-intrigue')args.push('--test-timeout=5000');
  let out;
  try{
    out=await execAsync(process.execPath,[...args,file],{cwd,timeout:90000,maxBuffer:16*1024*1024});
  }catch(error){
    if(error.code!==1||error.signal||error.killed)throw error;
    out=error;
  }
  const stats=Object.fromEntries([...out.stdout.matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)]
    .map(([,k,v])=>[k,Number(v)]));
  const errors=out.stdout.split(/^not ok \d+ - /m).slice(1).map(part=>({
    name:part.split('\n',1)[0],
    line:Number(part.match(/location: .+mjs:(\d+):/)?.[1]||0),
    reason:(part.match(/error: (?:\|[-+]?\n\s+)?(.+)/)?.[1]||'').slice(0,180)
  }));
  if(!stats.tests||nodes.some(k=>!Number.isInteger(stats[k]))||errors.length!==stats.fail+stats.cancelled||
      stats.tests!==stats.pass+stats.fail+stats.cancelled+stats.skipped+stats.todo||
      !!out.code!==!!errors.length||/对白离线回归不允许请求网络/.test(out.stdout+out.stderr))
    throw Error('测试未完整运行或意外联网 '+file+'\n'+(out.stderr+out.stdout.slice(-1200)));
  return {name,stats,errors};
}
const sum=rows=>Object.fromEntries(nodes.map(k=>[k,rows.reduce((n,x)=>n+x.stats[k],0)]));
async function suite(cwd,isBase=false){
  const results={},totals={},failed=[];
  for(const [group,names] of Object.entries(groups)){
    if(isBase&&group==='audit')continue;
    const rows=[];
    // 限制并发，避免大 VM 夹具相互挤占资源。
    for(let i=0;i<names.length;i+=3)
      rows.push(...await Promise.all(names.slice(i,i+3).map(name=>run(cwd,name))));
    results[group]=rows;
    totals[group]=sum(rows);
    for(const row of rows)for(const e of row.errors)failed.push(row.name+' / '+e.name);
  }
  return {totals,all:sum(Object.values(results).flat()),failed,results};
}
const before=base?await suite(base,true):null;
const after=await suite(current);
const diff=before?{
  added:after.failed.filter(x=>!before.failed.includes(x)),
  removed:before.failed.filter(x=>!after.failed.includes(x)),
  smaller:Object.keys(before.results).flatMap(k=>before.results[k].filter((r,i)=>
    after.results[k][i].stats.tests<r.stats.tests).map(r=>r.name))
}:null;
if(options.json)console.log(JSON.stringify({node:process.version,before,after,diff},null,2));
else{
  for(const [key,value] of [['基线',before],['本分支',after]]){
    if(!value)continue;
    console.log(key);
    console.table({...value.totals,total:value.all});
  }
  if(after.failed.length)console.log(after.failed.join('\n'));
  if(diff)console.log('新增失败或取消',diff.added,'不再失败或取消',diff.removed.length,'用例数减少的文件',diff.smaller);
}
// 即使与基线一致，也如实报告未通过的回归。
if(after.failed.length||after.all.skipped||after.all.todo||diff?.smaller.length)process.exitCode=1;
