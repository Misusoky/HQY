// 在仓库根目录运行 node --test tools/test-audit.mjs。无需模型密钥。
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function load(file, globals = {}) {
  const context = vm.createContext(globals);
  vm.runInContext(readFileSync(file, 'utf8'), context, { filename: file });
  return context;
}

test('升级先确认离线资源齐备，再只删除游戏旧缓存，预缓存资源存在', async () => {
  const events = {};
  const deleted = [];
  const checked = new Set();
  const context = load('sw.js', {
    self: {
      addEventListener(name, handler) { events[name] = handler; },
      clients: { claim() {} },
    },
    caches: {
      keys: () => ['hqy-1·shell', 'hqy-2·assets', current, 'other-app'],
      open: name => {
        assert.equal(name, current);
        return { match(url) { checked.add(url); return true; } };
      },
      delete: key => deleted.push(key),
    },
  });
  const current = vm.runInContext('ASSET_CACHE', context);
  let activated;
  events.activate({ waitUntil(promise) { activated = promise; } });
  await activated;
  assert.deepEqual(deleted, []);
  let warmed;
  events.message({ data: { type: 'precache' }, waitUntil(promise) { warmed = promise; } });
  await warmed;
  assert.deepEqual(deleted.sort(), ['hqy-1·shell', 'hqy-2·assets']);
  for (const url of vm.runInContext('ASSETS', context)) {
    assert.ok(checked.has(url), url);
    assert.ok(existsSync(url.split('?')[0]), url);
  }
});

test('历史可缺省，损坏历史不能作为可用存档，裸旧档只走导入', () => {
  const store = load('js/storage.js', {
    localStorage: { getItem: () => null },
    document: { addEventListener() {}, documentElement: { dataset: {} } },
  });
  const state = { protagonist: { name: '素心' } };
  assert.equal(store.readSave({ state }).history.length, 0);
  assert.equal(store.readSave(state, true).state, state);
  for (const data of [state, { state, history: {} }, { state, history: [null] }]) {
    assert.throws(() => store.readSave(data));
  }
});

test('专用任务重试保留原请求，收尾只带结算协议', () => {
  const context = load('js/content.js', { sceneCtx: null });
  vm.runInContext(readFileSync('js/rules.js', 'utf8'), context);
  vm.runInContext(readFileSync('js/model.js', 'utf8'), context);
  const messages = [{ role: 'user', content: '生成本月货单' }];
  const retry = context.appendBudgetNote(messages, 'market');
  assert.equal(messages[0].content, '生成本月货单');
  assert.ok(retry[0].content.startsWith(messages[0].content));
  assert.doesNotMatch(retry[0].content, /statePatch/);
  const settle = context.buildSettleSystem();
  const parts = vm.runInContext('SCENE_PARTS_RULES', context);
  assert.ok(!settle.includes(parts));
  assert.doesNotMatch(settle,/scene\.disclosures|scene\.entered|【近况入册】/);
  assert.ok(settle.includes(vm.runInContext('SCENE_SETTLE_RULES', context)));
  assert.match(settle,/不开新事件、不续演对白、不提供选项/);
  assert.doesNotMatch(settle,/先演绎本旬养成|有剧情时给两项|旬首请求到达时/);
});

function palaceFixture() {
  const store=new Map();
  const overlays=[{open:true,classList:{contains:()=>false}}];
  const loaded=load('js/content.js',{
    localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
    document:{addEventListener(){},querySelectorAll:()=>overlays,documentElement:{dataset:{}}},
    console, queueMicrotask(){}, shown:[],
    UI:{showQuestNotice(q){loaded.shown.push(...(Array.isArray(q)?q:[q]))}}
  });
  for(const p of ['js/rules.js','js/storage.js'])vm.runInContext(readFileSync(p,'utf8'),loaded);
  const run=s=>vm.runInContext(s,loaded);
  run("let state={turn:12,time:{year:1,month:7,xun:'上旬'},protagonist:{name:'闻人令仪'},plots:[{id:'old',title:'旧任务',stage:'进行中'}],pending:[{t:'旧事'}],noticeRunId:'fixture'};const Game={};let phase='FOCUS_SELECT';initPalaceNotices(state);state.plotMeta.plotNoticeV1=true;");
  return {run,overlays,shown:loaded.shown};
}

test('宫务无红点；旧任务不补弹，新任务合并一窗各弹一次且不压在其他弹窗上',()=>{
  const {run,overlays,shown}=palaceFixture();
  assert.doesNotMatch(readFileSync('index.html','utf8'),/class="tab-dot"/);
  const ledger=readFileSync('js/ui.js','utf8').split('  questLedgerHtml()')[1].split('  questCaseArchiveHtml()')[0];
  assert.doesNotMatch(ledger,/state\.palaceOffice/);
  assert.match(ledger,/Game\.goOfficeAudit/);
  run("state.pending.push({t:'新待办',createdTurn:12});state.plots.push({id:'new',title:'新支线',stage:'进行中'},{id:'rumor',title:'只是传闻',rumor:true,stage:'进行中'});checkPlotNotices();");
  assert.equal(shown.length,0);
  overlays[0].open=false;
  run('flushQuestQueue()');
  assert.deepEqual(shown.map(q=>q.title),['新支线','新待办']); // 多条合并一窗
  run("markQuestNotice({kind:'new',id:'new'});markQuestNotice({kind:'todo',id:'todo:新待办:12'});checkPlotNotices()");
  assert.deepEqual(shown.map(q=>q.title),['新支线','新待办']);
  run("void 0;state.plotMeta.seenMain=['old'];state.plotMeta.palaceNoticeSeen=['todo:旧事:legacy'];checkPlotNotices()");
  assert.equal(shown.length,2); // 模拟读回未记录已读的进度快照，浏览器已读记录仍生效。
});

test('待办等到日期才提醒；家族回信弹窗确认后不把信标读也不再弹',()=>{
  const {run,overlays,shown}=palaceFixture();
  overlays[0].open=false;
  run("state.pending[0].work={due:13};checkPlotNotices()");
  assert.equal(shown.length,0);
  run("state.turn=13;checkPlotNotices()");
  assert.equal(shown[0].kind,'reply');
  assert.equal(shown[0].title,'旧事');
  run("markQuestNotice({kind:'reply',id:'todo-reply:旧事:legacy:13'});checkPlotNotices()");
  assert.equal(shown.length,1);
  run("state.familyHouse={people:[{name:'母亲'}],mail:[{contact:0,sent:12,arrived:true,reply:'安好。'}]};palaceNoticeAcknowledge(state,familyArrivals()[0].receipt)");
  assert.equal(run('familyArrivals().length'),0);
  assert.equal(run('state.familyHouse.mail[0].read'),undefined);
});
