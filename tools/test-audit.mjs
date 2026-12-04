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

test('升级只删除游戏旧缓存，预缓存资源存在', async () => {
  const events = {};
  const deleted = [];
  const context = load('sw.js', {
    self: {
      addEventListener(name, handler) { events[name] = handler; },
      clients: { claim() {} },
    },
    caches: {
      keys: () => ['hqy-1·shell', 'hqy-2·assets', current, 'other-app'],
      delete: key => deleted.push(key),
    },
  });
  const current = vm.runInContext('ASSET_CACHE', context);
  let activated;
  events.activate({ waitUntil(promise) { activated = promise; } });
  await activated;
  assert.deepEqual(deleted, ['hqy-1·shell', 'hqy-2·assets']);
  for (const url of vm.runInContext('ASSETS', context)) {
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

test('专用任务重试保留原请求，收尾只带一份分段协议', () => {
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
  assert.equal(settle.split(parts).length, 2);
  assert.ok(settle.includes(vm.runInContext('SCENE_SETTLE_RULES', context)));
});
