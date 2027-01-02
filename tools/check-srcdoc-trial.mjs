// 试玩框（srcDoc）里 location.href 是 about:srcdoc：trial.js 不能因此抛错，
// 否则 Trial 留在未初始化状态，标题页弹 Script error 黑框、点继续报 Cannot access 'Trial'。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const code = fs.readFileSync(new URL('../js/trial.js', import.meta.url), 'utf8');
for (const href of ['about:srcdoc', 'https://dev.hongqiangyin-preview.pages.dev/']) {
  const ctx = {
    console, URL, Set, Promise, AbortController,
    location: { href, hostname: new URL(href.startsWith('http') ? href : 'https://x.invalid/').hostname === 'x.invalid' ? '' : 'dev.hongqiangyin-preview.pages.dev' },
    document: { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [] },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    navigator: {},
    fetch: () => Promise.reject(new Error('offline')),
    configuredApi: () => ({}),
    loadSettings: () => ({}),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  assert.equal(vm.runInContext('typeof Trial', ctx), 'object', href + ' Trial 应初始化');
  assert.equal(vm.runInContext('Trial.usesInk({}, "story")', ctx), false, href + ' 非笔墨不启用');
}
console.log('check-srcdoc-trial ok');
