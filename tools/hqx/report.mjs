// 从本轮机器记录生成可审阅的摘要。模式、版本、样本量、导入覆盖和断网断言不符时不得出报告。
import {readFileSync,writeFileSync,mkdirSync,readdirSync,copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {isolation} from '../../tests/hqx/isolation.mjs';
import {sandbox} from '../../tests/hqx/harness.mjs';
assert(process.argv[2],'用法 node tools/hqx/report.mjs <回归结果目录>');
const root=resolve(process.argv[2]),repo=fileURLToPath(new URL('../../',import.meta.url)),req=createRequire(import.meta.url);
const text=n=>readFileSync(join(root,n),'utf8');
const json=n=>JSON.parse(text(n+'.json'));
const run=json('result'),t=run.tests;
assert(run.ok&&run.mode==='full'&&t.every(r=>r.ok&&r.code===0));
assert.deepEqual(run.package,isolation());
const subset=kind=>t.filter(r=>r.part===kind);
const sims=['balance','economy','rank','life'];
const [base,econ,rank,life]=sims.map(k=>json('sim/'+k));
const {totals:b,stats:z,distribution:d}=base;
const samples=json('samples'),ff=json('browser/firefox/file-review');
const year=json('saves/yearbook/yearbook'),ends=json('saves/routes/routes');
const src=join(repo,'验收存档');
assert.equal(samples.version,run.package.version);
for(const e of samples.paths)assert.equal(text(e.source),readFileSync(join(src,e.path),'utf8'));
const reports={},records=['result.json','samples.json',...sims.map(k=>'sim/'+k+'.json'),'saves/yearbook/yearbook.json','saves/routes/routes.json'];
for(const folder of readdirSync(join(root,'browser'))){
  const path='browser/'+folder,files=readdirSync(join(root,path));
  const hit=files.filter(n=>n.endsWith('-review.json')||n==='result.json');
  assert.equal(hit.length,1,folder);
  const key=path+'/'+hit[0],r=JSON.parse(text(key));
  records.push(key);
  assert(!files.some(f=>/failure/i.test(f)));
  if(folder==='firefox')continue;
  if(['offline','portable'].includes(folder)){
    assert.equal(r.route,'山水知音');assert(text('logs/'+folder+'.log').includes('逐曲起播通过 7'));continue;
  }
  assert(r.offline&&!r.errors.length&&!r.outside.length&&r.hostAfterClose===0,folder);
  reports[folder]=r;
}
for(const e of ff)assert(!e.errors.length&&!e.external.length&&e.protocol==='file:');
assert.equal(ff.length,2);assert.equal(ff[1].physicalResources,1);
assert(ff.every(row=>row.lifespan?.rev===year.actions&&row.lifespan.turn===year.turn&&row.lifespan.ending==='age'));
assert.equal(reports.finals.data.length,13);
assert(reports.finals.data.every(c=>c.width===1080&&c.height===1460));
assert.equal(reports.boards.data.length,15);
assert.equal(reports.royal.data.length,6);
const hand=reports.handover.data;
assert.deepEqual(hand.map(x=>x.path).sort(),samples.paths.map(x=>x.path).sort());
const captured=samples.paths.filter(r=>r.source.startsWith('browser/')).length;
const typeNames={read:'对白或选择',end:'终卷',board:'小游戏',home:'住处',place:'其他场景'};
const handModes=Object.keys(typeNames).map(k=>typeNames[k]+' '+hand.filter(r=>r.mode===k).length).join('、');
const mt=hand.map(r=>r.ms).sort((a,b)=>a-b);
const ms=n=>(n/1000).toFixed(2);
const pct=(n,m)=>(100*n/m).toFixed(1)+'%';
const spread=v=>v.join(' 至 ');
const times=v=>v.min+' / '+v.median+' / '+v.max;
const table=(head,body)=>[head,head.map(()=>'---'),...body].map(r=>'| '+r.join(' | ')+' |').join('\n');
const check=(group,labels)=>subset(group).map(t=>[labels?.[t.id]||t.id,t.id,ms(t.ms)]);
const summary=JSON.parse(text('logs/events.log').trim().replace(/(\w+):/g,'"$1":'));
const lib=sandbox('Stories,Profiles,Yearbooks,BADGES,SHOP_CATALOG');
assert.equal(lib.Stories.size,summary.events);
assert.equal(summary.exercised,2*summary.choices);
assert(base.n===120&&base.rows.length===120&&base.turns===180&&b.turn===21600);
assert.equal(base.rows.filter(r=>r.openNpc>0).length,120);
assert.equal(new Set(base.rows.map(r=>[r.family,r.emperor,r.fast].join('/'))).size,120);
assert.equal(life.rows.length,12);
assert(life.rows.every(r=>r.years===52&&r.entered===52&&r.ending==='age'));
assert.equal(rank.rows.length,48);assert(rank.rows.every(r=>r.final.includes('皇后')));
assert.equal(econ.rows.length,24);
const labels={
  offline:'目录版 · 断网新局走到山水知音',portable:'单文件 · 隔离载入、同样走完一局',guides:'首次提示与重看',layout:'长景定位和窄屏',
  royal:'六名宗亲和宿卫的专用立绘',walk:'查证、旧案、审案、布局和六种夜话选择',boards:'十五种题面实际操作',court:'御前消息、赏银和六个手动档',
  remedy:'递帖协商和受指控者答辩',satchel:'积分物品、御花园、写信、收条',network:'关系网、查证、翻页',affiliation:'入系、辞差、引荐、退帖',
  table:'掌宴、核签、留任和交差',invitation:'三处赴约、重逢与承接',living:'制衣、庭院、厨房、藏书、京城、家书和教养',finals:'全部落幕和结局卡'
};
const ip=run.package.counts,dimensions=[...text('logs/layout.log').matchAll(/^(\d+) (\d+) 裁边/gm)];
assert.equal(dimensions.length,reports.layout.data.length);
const opts=dimensions.map(([,w,h])=>w+'×'+h).join('、');
const report=`# 《红墙序》测试与长程模拟

**整包回归通过 ${t.length} / ${t.length}。** 另用 Firefox 从磁盘打开两种解压后的游戏包，并在 Chromium 断网环境导入全部 ${hand.length} 份验收进度。小砚的手机实机与独立站点验收另列。

| 本轮记录 | 读数 |
|---|---|
| 开始时间 | ${run.time.replace('T',' ').slice(0,19)} UTC |
| 离线版本 | ${run.package.version} |
| 分组 | ${subset('rules').length} 项规则与内容、${subset('simulation').length} 项模拟、${subset('build').length} 项打包、${subset('browser').length} 组浏览器流程 |
| 运行时间 | 整包约 ${(run.ms/60000).toFixed(1)} 分钟，另行验收存档用时 ${ms(reports.handover.ms)} 秒 |
| 环境 | Node.js ${run.node}，Playwright ${req('playwright/package.json').version}，Chromium ${reports.layout.version}，${ff[0].version} |
| 离线资源 | 目录版缓存 ${run.package.files} 项，另有独立 sw.js。${ip.jpg+ip.webp+ip.png+ip.svg} 个图像文件，${ip.m4a+ip.mp3} 条音乐，音效与字库随包携带 |
| 内容 | ${summary.events} 个事件、${summary.choices} 个回应、${summary.chains} 组跨旬章节。${Object.keys(lib.Profiles).length} 份妃嫔档案，含 ${lib.Yearbooks.size} 份年度入宫档案。${Object.keys(lib.BADGES).length} 项成就，${Object.keys(lib.SHOP_CATALOG).length} 件可兑换物 |

## 一、剧情、交割与重放

每个登记回应各用两组符合条件的人物和经历检验，合计 ${summary.exercised} 次。校验编号、前置、间隔、角色、条件说明、称谓替换、真实选择和效果。对于有前件的剧情，另试缺少前件、未隔旬、答复不符或人物不符的情况。该项使用专门构造的条件来检查内容和结算。下文的落幕路径、长程样本和交接文件从开局逐步走出。

- 检查余额不足、退礼、拒绝、撤约、失约、过时回调、重复答复、人物退出、在场性和越权操作。结算后再次发送旧动作不得重领。查证前宫谱和案卷中不得出现私约、未公开的主使或未核实的真相。
- 存档校验覆盖损坏文件、外来格式、过时页面、重复发放、未完对白、题面、活动案件和结局。恢复后核对随机位置、事件、物品、子女、暗流和人物关系。本机设置、缓存与其他作品的数据使用哨兵值检查。
- 六种夜话走法覆盖婉辞召见、先等一等、双方应允、自己改主意、问过后对方婉拒、对方只愿夜谈。仅双方确认后同寝。每份进度只跨一旬，只留一笔当夜结果。规则另对十种帝王性情和未成年限制逐一检验。
- 冒领份例案中，递交书证使裴选侍洗清嫌疑、赵选侍罚 8 两。相同进度未交证时裴选侍罚 6 两。再查原件翻案退回原罚。私换当值案中，照存根裁处保留审案权，压下呈词后被收权。
- 对照同一场宴席，正席漏签时保留侧席且副手在场，能挽回一席。撤下侧席后同一副手无法补救。交印后不能继续派人。收条在身与收在行囊、金牌或纸人抵罚，分别核算。

## 二、六宫在无人干预时如何运行

种子 ${base.start} 至 ${base.start+base.n-1}，六种出身、十种帝王性情和两种历法各配一次。每局 ${base.turns} 个行动回合，共 ${b.turn.toLocaleString('en-US')} 回合。策略为按时领份例，体质低于 32 且有足够银两和调养收益时就医，对话选第一项付得起的回应，遇召按可行条件应召。没有专门追人、升位、查案或为案子送证。普通速度一个行动回合推进一旬，快进按月推进。

${table(['观察项','本轮结果','如何理解'],[
 ['妃嫔自主行动',b.active+' / '+b.people+' 人次（'+pct(b.active,b.people)+'）','按在册行动标记统计，含温和举动'],
 ['当旬无人采取新行动',b.still+' 回合（'+pct(b.still,b.turn)+'）','既有案件仍可推进'],
 ['没有进行中案件',b.quiet+' 回合（'+pct(b.quiet,b.turn)+'）','仍能有往来、争执或未实施的动机'],
 ['妃嫔针对其他妃嫔',b.openNpc+' 桩（'+pct(b.openNpc,b.openNpc+b.openPlayer)+'）','120 局均出现，每局中位数 '+d.openNpc[2]+' 桩'],
 ['妃嫔针对玩家',b.openPlayer+' 桩','每局中位数 '+d.openPlayer[2]+' 桩，范围 '+d.openPlayer[0]+' 至 '+d.openPlayer.at(-1)],
 ['初起时没有玩家案卷',b.hidden+' 桩（'+pct(b.hidden,b.hidden+b.exposed)+'）','其余 '+b.exposed+' 桩可见部分线索，仍须查证'],
 ['首桩案子','中位第 '+d.first[2]+' 回合','第 10 至 90 百分位为 '+d.first[1]+' 至 '+d.first[3]+' 回合'],
 ['关系事件','结盟 '+b.ally+'，背盟 '+b.breach,'还情 '+b.returnFavor+'，相助 '+b.help],
 ['经手人','应允 '+z['clerk.agree']+'，拒绝 '+z['clerk.refuse'],'提醒当事人 '+z['clerk.warn']+' 次'],
 ['自行答辩','调据 '+z['answer.调据']+'，托人 '+z['answer.托人'],'请和 '+z['answer.请和']+'，等候 '+z['answer.等候']+'，受托推辞 '+z['answer.推辞']],
 ['案件去向','得手 '+z['case.得手']+'，反制 '+z['case.反制']+'，议和 '+z['case.议和'],'失败 '+z['case.失败']+'，驳回 '+z['case.驳回']+'，撤告 '+z['case.撤告']]
])}

抽样结束时仍有在办事务，立案、请托、证据送达、处置各按发生时点计数。每桩新案都反查先前实际争执和当事人。每次跨年查在册人物、住处、品级人数和离宫者。这些数据描述上述固定策略，不能推算真人选择某条路线的比例。

## 三、月例、手作与关系

共 ${econ.rows.length} 局，每局 ${econ.months} 个月。每组同一历法下的六种出身。按月练习和制衣，计入饭钱、送礼、赏银与调养开支。分别与一位妃嫔交好、与另一位交恶。经营组用合适材料绣荷包并典当，核对实际到账。月例和典当列均为六局合计，余额和好感列是局间最小至最大值。

${table(['历法与做法','月例','典当','交礼 / 拒收','结盟局数','期末银两','好友好感','对手好感'],econ.summary.map(w=>[
  (w.fast?'快进':'普通')+(w.trade?' · 经营':' · 不典当'),w.wages,w.earned,w.deliveries+' / '+w.declined,w.joined,spread(w.cash),spread(w.friends),spread(w.rivals)
]))}

最低可用银两为 ${Math.min(...econ.rows.map(r=>r.min))}，有 ${econ.rows.reduce((n,r)=>n+r.skipped,0)} 次因留足开支暂缓制衣。各组都走出了盟友和敌对关系。持续经营组余银较多，低支出长局也会积银，后续可观察高位生活的开支和实际购买偏好。本版未据此普遍减薪。

## 四、位份、寿程与落幕

- 以升位为目标，从种子 811 至 858 分别开局，${rank.rows.length} 局均走到册立皇后。普通 ${rank.normal.n} 局用时 ${times(rank.normal)} 个行动回合，快进 ${rank.fast.n} 局用时 ${times(rank.fast)} 个回合，分别列最小值、中位数、最大值。该策略主动经营晋位前置，不能代表初玩所需时间。
- 另用种子 57、96、109、224、46、89，各按两种历法从十八岁到七十岁。${life.rows.length} 局均跨年 52 次，普通 ${life.normal.median} 个回合，快进 ${life.fast.median} 个回合，每局有 52 人先后入宫。入宫始于三月，岁数按跨年计算。普通速度在七十岁正月收卷，卡面按实记入宫 51 年 10 个月。
- 留档的普通速度长局用了 ${year.actions} 次操作，最终 JSON 为 ${year.bytes} 字节。完整重放对照主角、皇嗣、花名册、案件、库存、位份、随机位置、关系网和结局卡。另保存同局五十岁首次可自选寿程归宿的进度。

以下每一行均从开局走完，浏览器再导入落幕前的正式存档，确认收卷或继续过旬至病故，并下载 1080×1460 结局图与存档，校验与规则重放一致。各列所指的回合是存档中的 turn，历时按宫历折算。

${table(['落幕','种子','速度','回合','入宫历时','位份','操作数'],ends.map(r=>[r.name,r.seed,r.fast?'快进':'普通',r.turn,r.tenure,r.rank,r.steps]))}

## 五、断网浏览器和交付文件

${table(['验收内容','脚本','耗时（秒）'],check('browser',labels))}

- Chromium 在隔离的触屏上下文打开正式入口。目录版离线清单就绪后关闭回环服务器并断网刷新。逐项核对缓存、图片解码和音频范围请求。单文件仅挂载一个 HTML，加载后断开回环服务，禁止联网。两版均下载、读回进度并逐曲起播七条音乐，未观察到外部网络请求或控制台错误。
- 布局覆盖 ${opts}。核对场景热点、标题栏、返回和触控，另有保留动效的走查。权重、反复读档和 跨年寿程主要由规则层测试，浏览器实走上表路径。
- Firefox 使用 390×844 视口直接打开磁盘文件。目录与单文件均通过设置导入、换装、御花园选择、刷新后恢复。再分别用 Firefox 的 JavaScript 引擎重放同一份七十岁长档。两种入口均还原 ${year.actions} 次操作、全册 60 名妃嫔和「岁晚长安」结局卡。两者外部网络请求与脚本错误均为零。单文件只读取了自身。浏览器性能条目与已挂载资源合并计数，无法据此推算操作系统磁盘读次数。
- 通过设置逐个导入 ${hand.length} 份交接存档。其中 ${captured} 份来自断网浏览器，${hand.length-captured} 份由正式规则命令从新局走到指定时点。还原的界面分别为${handModes}。每次先刷新，校验进度摘要、重新导出的内容和实际自动档。确认导入到进度还原的中位时间约 ${ms(mt[Math.floor(mt.length/2)])} 秒，最长约 ${ms(mt.at(-1))} 秒。设备、存档长度与并发负载都会影响时间。
- 本轮校正了两项测试假设。夜话按本版本真实意愿分开验证六种分支，人物关系网按姓名和翻页查找双方。最新整包回归使用相同离线版本重跑全部受影响路径。

**边界。** 桌面浏览器模拟不同视口与触控。未在真机验证 iOS 文件预览、Android 下载目录权限、系统杀进程后的存储回收、扬声器听感或第三方托管平台。浏览器不能运行本地网页脚本时，需要换用支持的完整浏览器。实机、后续独立站点和线上发布均交由小砚安排。

## 六、原始记录

[回归项目和耗时](红墙序验收数据/result.json) · [暗流](红墙序验收数据/sim/balance.json) · [收支](红墙序验收数据/sim/economy.json) · [寿程](红墙序验收数据/sim/life.json) · [位份](红墙序验收数据/sim/rank.json) · [落幕](红墙序验收数据/saves/routes/routes.json) · [存档逐份导入](红墙序验收数据/browser/handover/handover-review.json) · [磁盘复验](红墙序验收数据/browser/firefox/file-review.json)

每个浏览器组的读数保存在同目录的 browser 子目录。原始控制台日志与截图在验收包中。复跑方法见[仓库说明](../README.md#开发与复验)。
`;
for(const name of records){
  const target=join(repo,'docs/红墙序验收数据',name);
  const input=text(name);
  assert(!input.includes('/workspace/'),'原始记录出现本机路径 '+name);
  mkdirSync(dirname(target),{recursive:true});copyFileSync(join(root,name),target);
}
writeFileSync(join(repo,'docs/红墙序测试与长程模拟.md'),report);
console.log(t.length,'项回归',records.length,'项数据',samples.paths.length,'份存档');
