// 从一次完整验收中选取可操作的节点。只复制正式存档，拒绝手改数值或只存局内快照。
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {sandbox} from '../../tests/hqx/harness.mjs';
import {isolation} from '../../tests/hqx/isolation.mjs';

assert(process.argv.length===4,'用法 node tools/hqx/samples.mjs <完整回归目录> <新建验收存档目录>');
const root=resolve(process.argv[2]),dest=resolve(process.argv[3]);
const read=k=>readFileSync(join(root,k+'.json'),'utf8');
const session=JSON.parse(read('result')),test=isolation();
assert(session.ok&&session.mode==='full'&&session.package.version===test.version,'请先完成当前版本整包回归');
assert(!existsSync(dest)||!readdirSync(dest).length,'请指定新目录');
const {Archive}=sandbox('Archive');
const indexes=[],seen=new Set(),paths=[];
let counter=0;
function group(label,detail){
  const id=String(indexes.length+1).padStart(2,'0')+'-'+label;
  mkdirSync(join(dest,id),{recursive:true});
  indexes.push({id,detail,rows:[]});
}
function put(key,label,steps){
  const source=key.startsWith('@')?'browser/'+key.slice(1):'saves/'+key;
  const raw=read(source),{session:s,moves}=Archive.rebuilt(raw);
  const {summary}=JSON.parse(raw);
  assert.equal(Archive.encode(s,moves),raw,key);
  assert(!seen.has(raw),'重复的进度 '+key);
  seen.add(raw);
  const g=indexes.at(-1);
  const name=String(g.rows.length+1).padStart(2,'0')+'-'+label+'.json';
  const path=g.id+'/'+name;
  assert(!/[<>:"\\|?*\/]/.test(name)&&!paths.some(p=>p.path===path));
  paths.push({path,source:source+'.json',steps});
  writeFileSync(join(dest,path),raw);
  g.rows.push('| ['+name.slice(0,-5)+']('+path+') | '+summary.time+' · '+summary.rank.split('（')[0]+' | '+steps+' |');
  counter++;
}

group('起居与家人','先从住处试一旬生活，再看人离开一个场景后，东西、约定和家人的来信还在不在。');
for(const [file,title,step] of [
  ['裁衣待取','司衣坊已收料','歇到下一旬，去梳妆台点新衣，看过详情再点一次试穿。'],
  ['换装','梳妆后','点梳妆台查衣饰、发式和妆容。试穿后暂不更衣，关闭再进。'],
  ['明日摘菜','庭院的青菜','回住处过旬，再进庭院浇水，采收后核对行囊。'],
  ['庭院收成','刚收过菜','查看菜与剩余种子，检查原来那块地不能再收一次。'],
  ['抄录食谱','藏书阁借书','已经借阅并抄录《庖厨初习》。查藏书与借期，过旬再看抄本。'],
  ['重返宫中','回府以后','点宫务里的家书，去信问候。过两旬查看回信。'],
  ['亲人回信','家信已收','在家书里翻存信，核对写信人的身份。'],
  ['孩子的请求','陪孩子收叶子','进皇嗣面板看孩子的功课与探望记录，点陪伴，请她来帮忙。'],
  ['叶谱待装订','约好装订','回住处过旬，去庭院的皇嗣居所，选孩子，帮忙把叶谱装订好。'],
  ['叶谱完成','装订好了','查孩子的经历和本次所得，重读后不能再领。']
])put('@living/'+file,title,step);
put('garden/parent','携子游园','在御花园游览，读完母子同游的对话，再看孩子的记录。');

group('六宫往来','同一桩事的不同走法可以分别导入。进度只记到当时知道的事情，别人的私心要从实际往来里打听。');
put('visitors/来客-旬首','有人上门','接见或婉拒。处理后刷新，来客不会再敲一次门。');
put('visitors/来客-帝至','帝王来访','看住处的来访提示，接见后与寻常拜访作比较。');
put('garden/park-0-ready','邂逅笺已约人','在御花园游览，看看约的人是否出现。');
put('@satchel/写生遇裴常在','写生时','在画里选一处添笔，读她的反应。下面两份进度可对照后话。');
for(let i=0;i<=1;i++)put('@satchel/再见-'+i,'再见裴常在'+['甲','乙'][i],'听她提起上回在画中添的东西。');
put('greetings/visit-lu-0-later','再去请安','在六宫拜访太后，看她怎样接上上回的话。');
put('dates/invitation-ink-atChoice','杜采女赴约','人在住处，先回应再看结果。刷新后应已赴约。');
put('@satchel/传声鹤-replied','等到回话','查阅书信中的回话，核对物品已经交割。');
put('@satchel/传声鹤-unanswered','等不到回话','在书信里看另一种结果。送到的信也可能无人作答。');
put('contacts/contacts-clue','未核实的线索','进宫谱的关系网，查皇后王氏和郭宝林。去六宫找当事人说项，传闻未必问得实。');
put('contacts/contacts-alliance','待查的盟约','先看皇贵妃与柳宝林在关系网里显示什么，拜访皇贵妃后在说项里查证。');
put('contacts/contacts-alliance-after','盟约得到印证','告辞后回住处，在关系网重看上一个存档里的两人，核对新添的往来记录。');
for(const k of ['拉拢','劝和','离间'])put('bonds/口信-'+k,'托人'+k,'点相见里的替人说项，选郑选侍及相应意图。留意答复和实际履约的时间。');
put('@living/收回还是坚持','当面质问','回应当事人，比较收回原话与坚持己见的结果。');

group('派系与宫务','有些回帖要等，有些差事需先领印。要比较同一场宴席，可以从末尾三份进度分别回住处赴宴。');
put('circles/circle-invite','收到帖子','进宫务答复帖子，接受后在宫谱的派系里看现有成员。');
put('circles/circle-booked','御前已有约','查看宫谱里的派系。试着退出，先取消再确认，查看原先约定的变化。');
put('circles/circle-speak','自立一系','相见时谈各宫往来，提出自立一系。回去过旬，看原先商量的事是否还有着落。');
put('circles/circle-bring','另择门庭','在各宫往来中请她离开原来的派系，回去等两旬再看帖子。');
put('circles/circle-transfer','等到答复','打开宫务答复帖子，核对改换门庭前后的成员。');
put('intercept/chief-change','御前内侍递话','点床榻查看御前消息。选定安排后重读，再看当夜如何结算。');
for(const [k,n,act] of [
  ['rescue','侧席和副手','看正席漏签时谁能帮忙。'],
  ['noSeat','撤了侧席','看同一位副手还能不能安置来客。'],
  ['resign','交印以后','交印后应当不能再派人，赴宴后查功绩。']
])put('banquet/banquet-'+k+'-before',n,'查理事中的掌宴，再回住处，在宫务入席。'+act);

group('暗流与审案','先试前两份。冒领份例案可以查证、旁观，错过当场递证还有事后翻案的机会。后几份用来对照有无援手、是否备好收条。');
put('fixtures/early','冒领份例初闻','领取份例，进内务府看暗流账，选裴氏这桩案子，调阅发放簿、核对库房存根。回去歇到六月下旬，再到六宫向周顺求证。');
put('fixtures/submit','交证或旁观','在内务府的暗流账里送交书证，回住处过两旬。再读本档，直接回去过两旬，对照旧案。');
put('schemes/appeal-clue','错判以后','点住处的布局，选赵选侍，备状告发。到内务府查簿和存根，遇到留条就下旬再来。');
put('schemes/appeal-file','再呈旧案','在暗流账里打开自己的筹备，递交呈词，过两旬查退还记录。');
put('schemes/tribunal','传人问证','内务府看私换当值案，传人问证。到宫门核交班簿，再回内务府依存根裁处。');
put('schemes/seal','压下呈词','仍是当值一案。送交书证再压下呈词，过两旬后查手中宫权。');
for(const [k,n,verb] of [['bargain','私下交涉','私下递话'],['frame','伪造凭据','递交呈词'],['report','具名告发','递交呈词']])
  put('schemes/scheme-'+k,n,'在暗流账中打开筹备，'+verb+'，回住处过两旬查结果。');
put('defence/mediate-paid-before','递帖说和','六宫的暗流账中递帖说和，回去过旬，查旧案里补缴的六两。');
put('defence/mediate-objection-before','有人不答应','同样递帖说和。过一旬看两边答复，案子不会因一方同意而结清。');
put('defence/answer-help-before','请人作证','直接过旬，查看罗常在一案的进展。再过旬核对有无反制。');
put('defence/answer-refuse-before','求援被拒','过旬看吴贵人的案子。未传出的求援细节不应写进公开消息。');
put('defence/answer-refund-before','补缴求和','过旬查看唐妃私换当值一案的答复和补缴。');
for(const [k,n,t] of [['box','藏锋匣随身','有匣中收条'],['stowed','收起藏锋匣','同一只匣子已经收起'],['gold','免罪金牌','核对小金牌'],['paper','替身纸人','核对替身纸人']])
  put('exchange/'+k+'-submitted',n,'此时'+t+'。过旬后查银两、行囊和处分。');

group('夜话与情缘','先听完今夜的话，再决定自己的打算。相识的六份进度各停在第一次会面的开头，身份和地点随轮值决定。');
put('night/invite','应召之前','可以婉辞。核对当夜只有一次结算。');
put('@walk/夜话-hesitate','献艺与赠礼','选再坐一会儿，先献艺再送素缎帕子，最后说想等一等。');
put('@walk/牵手-accept','应允牵手','先应允牵手。一起安寝需另作一次决定。');
put('@walk/牵手-declineOffer','改变心意','在对方答应后，自己选择今夜各自安寝。');
put('@walk/夜话-separate','问他的意思','选再坐一会儿，问他是否愿意牵手，读完答复后看可选的行动。');
put('@walk/夜话-imperial','只说几句话','对方不愿留宿，只有各自歇下。');
for(const [id,title] of Object.entries({yun:'宁郡王',jing:'靖亲王',ke:'恪郡王',su:'肃亲王',luo:'羽林侍卫',shen:'禁军侍卫'}))
  put('@royal/初见-fr-'+id,'初见'+title,'听完来意再回应。以后可依当值去处寻找本人。');

group('才艺与手作','每一份都刚进入实际小游戏。照题面操作或主动结束。刷新续玩时核对题面，完成后核对体力、技艺或成品。');
for(const k of ['书','棋','琴','画','莳花','医术','骑射','舞','歌','香道','女红','合香','绣作','压丸','下厨'])
  put('@boards/待玩-'+k,k,['合香','绣作','压丸','下厨'].includes(k)?'看成品品相、材料和行囊数量。':'打开题面试一轮，结算后核对才艺。');

const routes=JSON.parse(read('saves/routes/routes'));
assert.equal(routes.length,13);
group('落幕前','这些进度都是从开局按规则走到这里的。有的已经能选不止一种结局。想继续过日子可以暂不收卷。');
for(const {id,name} of routes)put('routes/'+id,name,id==='passed'?'已经连续两旬病危，本旬不诊治直接歇下。':'在住处点绘卷，找到「'+name+'」，选定后确认。');
group('终卷','这些文件由断网浏览器在实际落幕后导出。导入后可试保存结局卡、重读和藏卷收集。用单独浏览器配置验收，避免提前点亮自己游玩时的成就。');
for(const {id,name} of routes){
  assert.equal(read('browser/finals/终卷-'+name),read('saves/routes/'+id+'-end'));
  put('@finals/终卷-'+name,name,'查看本局经历，保存结局卡。');
}

if(existsSync(join(root,'saves/yearbook/yearbook.json'))){
  group('完整寿程','同一局，普通速度，从十八岁到七十岁。长档载入时需按原始行动逐步重放，请稍候。');
  put('yearbook/at-fifty','五十岁','可以收卷，也可看过皇嗣、宫谱和旧案，再继续生活。');
  put('yearbook/at-seventy','七十岁','看寿终时的绘卷和纪念卡，重开后核对同一落幕。');
}
const md=['# 《红墙序》验收存档','',
  '共 '+counter+' 份独立进度。对应离线资源版本 `'+test.version+'`。含剧情和结局剧透。','',
  '**请在单独的浏览器配置里验收。** 导入会覆盖《红墙序》的自动档，并把存档中已有的成就与结局计入本机藏卷。自己在玩的进度先导出一份。','',
  '先解压，再从标题画面打开设置，在存档页导入选中的 JSON。不要直接点开 JSON 玩。人物正在说话时，点画面继续。游戏只保存已确认的行动，未确认的面板会收起。为便于复查，验收时可启用阅读里的整句显示。','',
  '文件名按验收顺序排列。不同进度来自不同局，不能用一份档的位份或银两推算另一份。举例所说的过旬包含读完当旬来信、来客和剧情。要复现指定对照，请先重新导入同一档，照说明操作。','',
  ...indexes.flatMap(g=>['## '+g.id+'　'+g.rows.length+' 份','',g.detail,'','| 导入文件 | 宫历与位份 | 可以试什么 |','|---|---|---|',...g.rows,''])
].join('\n');
writeFileSync(join(dest,'README.md'),md);
writeFileSync(join(root,'samples.json'),JSON.stringify({version:test.version,paths},null,2)+'\n');
console.log(counter,'份进度已逐步重放并逐字核对',dest);
