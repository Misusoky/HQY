// 纯规则测试使用 Node 内建库。完整验收另需 Playwright 与 Chromium。
// 每次使用新目录，保留逐项日志、原始数据、可重放存档和完整截图，失败不覆盖旧结果。
import {spawn} from 'node:child_process';
import {availableParallelism,tmpdir} from 'node:os';
import {mkdirSync,mkdtempSync,existsSync,writeFileSync,readFileSync,createWriteStream,readdirSync} from 'node:fs';
import {resolve,join,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {isolation} from '../../tests/hqx/isolation.mjs';
import {game} from './serve.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const args=process.argv.slice(2),only=args.includes('--rules'),where=args.filter(x=>x!=='--rules');
assert(where.length<2&&!where.some(x=>x.startsWith('-')),'用法 node tools/hqx/regression.mjs [--rules] [新目录]');
const output=where.length?resolve(where[0]):mkdtempSync(join(tmpdir(),'hongqiangxu-'));
assert(relative(game,output).startsWith('..'),'测试目录不可在游戏包内');
assert(!existsSync(output)||!readdirSync(output).length,'请指定新的空目录');
const home=(...path)=>join(output,...path);
const folder=(...path)=>{const p=home(...path);mkdirSync(p,{recursive:true});return p};
const read=name=>readFileSync(home(name),'utf8');
const begin=Date.now(),status={time:new Date(begin).toISOString(),node:process.version,mode:only?'rules':'full',ok:false,package:isolation(),tests:[]};
const flush=()=>writeFileSync(home('result.json'),JSON.stringify({...status,ms:Date.now()-begin},null,2)+'\n');
folder('logs');folder('sim');folder('saves');
console.log('红墙序',status.package.version,output);
flush();

const legacyNumeric=new Set(['commerce','banquet','garden']);
const legacyFixed=new Set(['kin','bonds','challenges','circles','defence','exchange','schemes','economy-legacy']);
const test=(id,params=[],file=id,part='rules')=>({id,params,file:file.includes('/')?file:'tests/hqx/'+file+'.mjs',part});
const sample=id=>test(id,[folder('saves',id)]);
const sim=(id,params=[],file=id)=>test(id,[...params,home('sim',id+'.json')],file,'simulation');
const ui=(id,params=[],file=id)=>test(id,params,file,'browser');
async function run({id,file,params,part}){
  const from=Date.now(),log=home('logs',id+'.log'),dest=part==='browser'?folder('browser',id):home('logs');
  const sub=spawn(process.execPath,[file,...params],{cwd:root,env:{...process.env,HQX_LABEL:'',HQX_RESULTS:dest,HQX_LEGACY_FIXTURE:legacyFixed.has(id)?'1':'',HQX_LEGACY_NUMERIC:legacyNumeric.has(id)?'1':''},stdio:['ignore','pipe','pipe']});
  const stream=createWriteStream(log);
  sub.stdout.pipe(stream,{end:false});sub.stderr.pipe(stream,{end:false});
  const [code,signal]=await once(sub,'close');
  stream.end();await once(stream,'finish');
  const raw=readFileSync(log,'utf8'),ms=Date.now()-from;
  const ok=code===0&&!!raw.trim();
  const record={id,part,ms,file,code,signal,ok,ruleset:legacyFixed.has(id)?'旧剧情及数值规则固定种子':legacyNumeric.has(id)?'当前剧情池、旧数值规则固定种子':'当前剧情与数值规则'};
  status.tests.push(record);flush();
  console.log(ok?'✓':'×',part,id,ms+'ms');
  if(!ok)console.error(log,raw.slice(-1700));
}
async function batch(list,workers){
  const q=[...list];
  await Promise.all(Array.from({length:workers},async()=>{while(q.length)await run(q.shift())}));
  const problems=status.tests.filter(t=>!t.ok).map(t=>t.id);
  if(problems.length)throw Error('请查看 logs 目录中的记录  '+problems.join('、'));
}

const checks=[
  test('guides-index',[],'tools/test-intrigue-tutorial.mjs'),test('isolation'),test('numeric'),test('numeric-boundary'),
  ...'archive batch2-chains cases commerce events expansion-chains family intake kin poetry review romance scene-lock story-expansion social study testimony titles'.split(' ').map(id=>test(id)),
  ...'banquet bonds challenges circles contacts dates defence exchange fitting fixtures garden greetings intercept night schemes visitors routes'.split(' ').map(sample)
];
const simulations=[sim('balance',['120','180','2050']),sim('life',['life'],'progression'),sim('rank',['rank'],'progression'),sim('economy'),sim('economy-legacy',[],'economy')];
const phones=[ui('offline'),ui('portable',[home('build')],'offline'),
  ui('guides',[],'tools/check-panel-guides.mjs'),ui('layout'),ui('royal'),ui('walk'),ui('boards'),
  ui('court'),ui('remedy'),ui('satchel'),ui('network'),ui('affiliation',[home('saves','circles')]),ui('table'),ui('invitation'),ui('living'),
  ui('finals',[home('saves','routes')]),ui('scene-lock-browser'),ui('story-expansion-browser'),ui('batch2-browser'),ui('numeric-browser'),ui('refined-ux')];
const count=Math.min(3,availableParallelism());
await batch(checks,count);
await batch(simulations,count);
assert.equal(JSON.parse(read('sim/balance.json')).rows.length,120);
assert.equal(JSON.parse(read('saves/routes/routes.json')).length,13);
if(!only){
  await batch([test('pack',['--output',home('build')],'tools/hqx/pack.mjs','build')],1);
  await batch(phones,1);
}
assert.deepEqual(isolation(),status.package,'测试期间游戏包有变化，需要重新验证');
status.ok=true;flush();
console.log('本次通过',status.tests.length,'项，记录见',home('result.json'));
