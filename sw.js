/* 红墙引 · 离线缓存：HTML、脚本与样式走网络优先，字体与图片走缓存优先。
   改动预缓存清单或 assets 里的字体、图片时递增 VERSION。 */
const VERSION = 'hqy-549-web';
const ASSET_CACHE = VERSION + '·assets'; // HTML、字体、图片、音频共用版本。新缓存备齐后再清旧版。

/* 页面首次加载完会发 precache：这些是每次启动都要用到的，先存下，之后离线也能开 */
const ASSETS = [
  './css/trial-survey.css?v=525',
  './index.html',
  './js/update-notice.js?v=549',
  './js/fit-portraits.js?v=386',
  './js/dressing.js?v=514',
  './js/fit-pose.js?v=262',
  './js/fit-seams.js?v=514',
  './js/fitting.js?v=534',
  './assets/appearance/portrait.webp',
  './assets/appearance/portraits/original.webp?v=260',
  './assets/appearance/haitang.webp',
  './assets/appearance/wardrobe-028.webp',
  './assets/appearance/brocade.webp',
  './css/game.css?v=549',
  './css/fit-seams.css?v=378',
  './css/dance-practice.css?v=173',
  './css/garden-apothecary.css?v=177',
  './assets/ui/menu-marks/flower.svg',
  './assets/ui/menu-marks/lantern.svg',
  './assets/ui/menu-marks/fan.svg',
  './assets/ui/menu-marks/book.svg',
  './assets/ui/menu-marks/bag.svg',
  './assets/ui/menu-marks/vessel.svg',
  './assets/ui/menu-marks/knot.svg',
  './assets/ui/haitang-folded-sprig.webp?v=86',
  './js/content.js?v=538',
  './js/rules.js?v=546',
  './js/family-origins.js?v=487',
  './js/outside-palace.js?v=536',
  './js/wardrobe.js?v=533',
  './js/social-visits.js?v=546',
  './js/storage.js?v=544',
  './js/trial.js?v=547',
  './js/model.js?v=543',
  './js/sfx.js?v=544',
  './js/ui.js?v=546',
  './js/outside-talk.js?v=523',
  './js/forbidden-romance.js?v=521',
  './js/romance-risk.js?v=514',
  './js/romance-model.js?v=536',
  './js/romance-talk.js?v=546',
  './js/dev-numbers.js?v=519',
  './css/dev-numbers.css?v=172',
  './js/room-pan.js?v=525',
  ...['suju'].map(id=>'./assets/rooms/panorama/'+id+'-perch.webp?v=162'),
  './assets/fonts/room-dressing-brush.ttf?v=162',
  './js/pill-press.js?v=75',
  './js/go-puzzle.js?v=514',
  './js/butterfly.js?v=535',
  './js/butterfly-save-consent.js?v=546',
  './js/butterfly-catalog.js?v=514',
  './docs/butterfly-manual.md?v=535',
  './js/life-endings.js?v=514',
  './js/life-card.js?v=529',
  './js/butterfly-chronicle.js?v=529',
  './js/achievements.js?v=533',
  './js/life-ending-ui.js?v=514',
  './js/arts-practice.js?v=216',
  './js/studio-practice.js?v=513',
  './css/poetry-meet.css?v=246',
  './js/poetry-meet.js?v=519',
  './js/game.js?v=547',
  './js/panel-guides.js?v=546',
  './css/panel-guides.css?v=368',
  './js/courtyard-planting.js?v=514',
  './css/courtyard-planting.css?v=284',
  './js/embroidery.js?v=514',
  './js/cook-catch.js?v=346',
  './js/incense-dial.js?v=65',
  './assets/ui/kitchen/ingredients.webp',
  './manifest.webmanifest?v=276',
  './assets/fonts/zhuque-fangsong-subset.woff2?v=532',
  './assets/fonts/map-brush-labels.ttf?v=4',
  './assets/ui/cover.jpg',
  './assets/ui/home-courtyard-v344.webp',
  './assets/ui/start-path-background.webp?v=346',
  './assets/ui/menu-marks/tab-mirror.svg?v=346',
  './assets/ui/menu-marks/tab-pouch.svg?v=346',
  './assets/ui/menu-marks/tab-register.svg?v=346',
  './assets/ui/menu-marks/tab-hall.svg?v=346',
  './assets/ui/menu-marks/pendant.svg?v=346',
  './assets/ui/menu-marks/settings.svg?v=346',
  './assets/ui/menu-marks/help.svg?v=346',
  './assets/ui/menu-marks/brush.svg?v=346',
  './assets/ui/menu-marks/hand-fan.svg?v=346',
  './assets/ui/menu-marks/corner.svg?v=346',
  './assets/fonts/silk-brush.woff2?v=346',
  './assets/ui/palace-news-paper.svg',
  './assets/audio/ui/click1.wav',
  './assets/rooms/suju.jpg',
  ...['suju'].map(id=>'./assets/rooms/panorama/'+id+'-meal-table.webp?v=517'),
  './assets/scenes/garden.jpg',
  './assets/scenes/hall.jpg',
  './assets/scenes/heqin-first-meeting.webp',
  './assets/scenes/palace-office.jpg',
  './assets/scenes/courtyard.jpg',
  ...Array.from({length:74},(_,i)=>i+1).filter(id=>id!==28&&id!==40).map(id=>'./assets/avatars/'+id+'.jpg')
];

self.addEventListener('install', e => { e.waitUntil(self.skipWaiting()); });

self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });

// 更新过程中掉线时可借用旧缓存里同一地址的文件。版本号不同的脚本、样式不会混用。
async function olderCaches() {
  const version = key => parseInt(key.slice(4), 10);
  return (await caches.keys())
    .filter(key => /^hqy-\d+·(?:assets|shell)$/.test(key) && version(key) < version(VERSION))
    .sort((a, b) => version(b) - version(a));
}
async function previousAsset(key) {
  for (const cacheName of await olderCaches()) {
    const hit = await caches.match(key, { cacheName });
    if (hit && !isDocument(hit)) return hit;
  }
}

// 更新时首页、工作线程和脚本可能分别到达。旧线程可以展示新页面，但只替换与自己同版的离线入口。
const ENTRY = './index.html';
const BOOT_FILES = new Set(ASSETS.filter(path => /^\.\/(?:js|css)\//.test(path)));
function isDocument(response) {
  return /(?:text\/html|application\/xhtml)/i.test(response?.headers?.get('Content-Type') || '');
}
async function bootFiles(response) {
  const html = await response.clone().text();
  return Array.from(html.matchAll(/(?:src|href)=["'](?:\.\/)?((?:js|css)\/[^"']+)["']/g), m => './' + m[1]);
}
async function suitable(path, response) {
  if (!response) return false;
  if (path !== ENTRY) return !isDocument(response);
  const mime = response.headers?.get('Content-Type');
  if (!mime) return true;
  if (!isDocument(response)) return false;
  const files = new Set(await bootFiles(response));
  return files.size === BOOT_FILES.size && [...files].every(p => BOOT_FILES.has(p));
}
async function offlineEntry(cache) {
  const locations = [ASSET_CACHE, ...await olderCaches()];
  const available = new Set();
  let checked = 0;
  for (const name of locations) {
    const page = name === ASSET_CACHE ? await cache.match(ENTRY) : await caches.match(ENTRY, {cacheName:name});
    if (!page) continue;
    if (!isDocument(page)) return page; // 最早的离线入口没有单独的脚本清单。
    const files = await bootFiles(page);
    if (!files.length) continue;
    // 只比对完整 URL。相同版本的公共脚本可以沿用，缺图不会挡住读档。
    for (;;) {
      if (files.every(path => available.has(new URL(path, self.location.href).href))) return page;
      if (checked >= locations.length) break;
      const key = locations[checked++];
      const dir = key === ASSET_CACHE ? cache : await caches.open(key);
      for (const req of await dir.keys()) available.add(req.url);
    }
  }
}

// 新版接管和多个标签页可能同时发来预缓存请求。共用一次下载，优先存好页面与脚本。
async function openCache() {
  try { return await caches.open(ASSET_CACHE); }
  catch (err) { console.warn('离线存储暂不可用', err); }
}
let warming = null;
async function precache() {
  const cache = await openCache();
  if (!cache) return;
  const pending = ASSETS.values();
  let complete = true;
  async function worker() {
    for (const path of pending) {
      try {
        const hit = await cache.match(path);
        if (!hit) {
          const url = new URL(path, self.location.href);
          await cache.add(new Request(url, artFetchOptions(url)));
        }
        if (!await suitable(path, hit || await cache.match(path))) {
          complete = false;
          await cache.delete(path);
        }
      } catch (err) { complete = false; } // 单件失败不拖累其余，下次启动可继续补齐
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  if (complete) await Promise.all((await olderCaches()).map(key => caches.delete(key)));
}
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'precache') return;
  if (!warming) warming = precache().finally(() => { warming = null; });
  e.waitUntil(warming);
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 模型接口等跨域请求一律放行，不掺和
  const root = new URL('./', self.location.href);
  if (!url.pathname.startsWith(root.pathname)) return;
  const path = url.pathname.slice(root.pathname.length);
  if (path.startsWith('api/')) return; // 包括子目录部署。余额和接口回执都不能进离线缓存。
  if (req.mode === 'navigate') {
    if (!path || path === 'index.html') e.respondWith(navigate(req));
    return;
  }
  if (!/^(?:assets\/|js\/|css\/|docs\/butterfly-manual\.md$|manifest\.webmanifest$)/.test(path)) return;
  if (req.destination === 'script' || req.destination === 'style') {
    e.respondWith(networkFirst(req, req));
    return;
  }
  e.respondWith(asset(req));
});

async function navigate(req) {
  const res = await networkFirst(req, ENTRY);
  return res || new Response('离线状态，且页面尚未缓存：请连网打开一次。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function networkFirst(req, cacheKey) {
  const cache = await openCache();
  const page = cacheKey === ENTRY;
  let res;
  try {
    res = await withTimeout(fetch(req, { cache: 'no-cache' }), 5000);
  } catch {
    // 连接中断、超时及网关不可用共用下面的离线回退。
  }
  if (res && res.status < 500 && res.status !== 408 && (page || !isDocument(res))) {
    if (cache && res.ok && (!page || await suitable(ENTRY, res))) {
      try { await cache.put(cacheKey, res.clone()); }
      catch (err) { console.warn('无法更新离线文件', req.url, err); }
    }
    return res;
  }
  if (!cache) return res || new Response('暂时无法连接。', { status: 503 });
  if (page) {
    const saved = await offlineEntry(cache);
    // 站点可能把 index.html 重定向到目录。导航在断网时无法再次跟随预缓存记录中的跳转。
    if (saved?.redirected) return new Response(saved.body, { status: saved.status, headers: saved.headers });
    return saved;
  }
  const cached = await cache.match(cacheKey) || await previousAsset(cacheKey);
  return cached && !isDocument(cached) ? cached : new Response('', { status: 504 });
}

function artFetchOptions(url) {
  if (/\/assets\/(?:avatars\/|appearance\/|ui\/cover\.jpg$)/.test(url.pathname)) return { cache: 'reload' }; // 换版时跳过 HTTP 旧图
}

async function asset(req) {
  const cache = await openCache();
  const hit = await cache?.match(req);
  if (hit && !isDocument(hit)) return hit;
  let res;
  try { res = await fetch(req, artFetchOptions(new URL(req.url))); }
  catch { /* 断网可读同一地址的旧版手册和图片。 */ }
  if (res && res.status < 500 && res.status !== 408 && !isDocument(res)) {
    if (cache && res.status === 200 && res.type === 'basic') { // 206 分段响应（音频 Range）不能进 Cache
      cache.put(req, res.clone()).catch(err => console.warn('无法留存离线资源', req.url, err));
    }
    return res;
  }
  return (cache && await previousAsset(req)) || new Response('', { status: 504 });
}

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}
