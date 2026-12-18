/* 红墙引 · 离线缓存：HTML、脚本与样式走网络优先，字体与图片走缓存优先。
   改动预缓存清单或 assets 里的字体、图片时递增 VERSION。 */
const VERSION = 'hqy-262';
const ASSET_CACHE = VERSION + '·assets'; // HTML、字体、图片、音频共用版本。新缓存备齐后再清旧版。

/* 页面首次加载完会发 precache：这些是每次启动都要用到的，先存下，之后离线也能开 */
const ASSETS = [
  './index.html',
  './js/fit-portraits.js?v=260',
  './js/fit-pose.js?v=262',
  './js/fit-seams.js?v=262',
  './js/fitting.js?v=262',
  './assets/appearance/portrait.webp',
  './assets/appearance/portraits/original.webp?v=260',
  ...['wanji','shuanghuan','yunji'].map(id=>'./assets/appearance/hair-'+id+'.webp'),
  ...['xingxia','haitang','dianjiang'].map(id=>'./assets/appearance/makeup-'+id+'.svg'),
  './assets/appearance/haitang.webp',
  './assets/appearance/wardrobe-028.webp',
  './assets/appearance/brocade.webp',
  './css/game.css?v=262',
  './css/fit-seams.css?v=258',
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
  './js/content.js?v=254',
  './js/rules.js?v=254',
  './js/wardrobe.js?v=239',
  './js/storage.js?v=256',
  './js/model.js?v=254',
  './js/sfx.js?v=216',
  './js/ui.js?v=253',
  './js/dev-numbers.js?v=224',
  './css/dev-numbers.css?v=172',
  './js/room-pan.js?v=216',
  ...['suju'].map(id=>'./assets/rooms/panorama/'+id+'-perch.webp?v=162'),
  './assets/fonts/room-dressing-brush.ttf?v=162',
  './js/pill-press.js?v=75',
  './js/go-puzzle.js?v=77',
  './js/butterfly.js?v=262',
  './js/butterfly-save-consent.js?v=151',
  './js/butterfly-catalog.js?v=114',
  './docs/butterfly-manual.md?v=262',
  './js/butterfly-chronicle.js?v=184',
  './js/fan-chapter-data.js?v=151',
  './js/fan-story.js?v=151',
  './js/destiny-scenes.js?v=222',
  './js/fan-scroll-ui.js?v=184',
  './js/arts-practice.js?v=216',
  './js/studio-practice.js?v=177',
  './css/poetry-meet.css?v=246',
  './js/poetry-meet.js?v=247',
  './js/game.js?v=254',
  './js/courtyard-planting.js?v=253',
  './css/courtyard-planting.css?v=250',
  './js/embroidery.js?v=69',
  './js/cook-catch.js?v=63',
  './js/incense-dial.js?v=65',
  './assets/ui/kitchen/ingredients.webp',
  './manifest.webmanifest',
  './assets/fonts/zhuque-fangsong-subset.woff2',
  './assets/fonts/map-brush-labels.ttf?v=4',
  './assets/ui/cover.jpg',
  './assets/ui/bottom-tab-marks.webp?v=78',
  './assets/ui/palace-news-paper.svg',
  './assets/audio/ui/click1.wav',
  './assets/appearance/default-avatar.webp?v=22',
  './assets/rooms/suju.jpg',
  ...['suju'].map(id=>'./assets/rooms/panorama/'+id+'-meal-table.webp?v=162'),
  './assets/scenes/garden.jpg',
  './assets/scenes/hall.jpg',
  './assets/scenes/heqin-first-meeting.webp',
  './assets/scenes/palace-office.jpg',
  './assets/scenes/courtyard.jpg',
  './assets/avatars/ningfei.jpg',
  ...[4,5,6,7,8,9,10,11,13,15,19,20,21,23,34,35,36,37,38,39,41,42,43].map(id=>'./assets/avatars/'+id+'.jpg'),
  ...Array.from({length:10},(_,i)=>'./assets/avatars/'+(48+i)+'.jpg')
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
    if (hit) return hit;
  }
}

// 新版接管和多个标签页可能同时发来预缓存请求。共用一次下载，优先存好页面与脚本。
let warming = null;
async function precache() {
  const cache = await caches.open(ASSET_CACHE);
  const pending = ASSETS.values();
  let complete = true;
  async function worker() {
    for (const path of pending) {
      try {
        if (await cache.match(path)) continue;
        const url = new URL(path, self.location.href);
        await cache.add(new Request(url, artFetchOptions(url)));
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
  if (req.mode === 'navigate') { e.respondWith(navigate(req)); return; }
  if (req.destination === 'script' || req.destination === 'style') {
    e.respondWith(networkFirst(req, req));
    return;
  }
  e.respondWith(asset(req));
});

async function navigate(req) {
  const res = await networkFirst(req, './index.html');
  return res || new Response('离线状态，且页面尚未缓存：请连网打开一次。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function networkFirst(req, cacheKey) {
  const cache = await caches.open(ASSET_CACHE);
  try {
    const res = await withTimeout(fetch(req, { cache: 'no-cache' }), 5000);
    if (res.ok) await cache.put(cacheKey, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const cached = await cache.match(cacheKey) || await previousAsset(cacheKey);
    if (cached || req.mode === 'navigate') return cached;
    return new Response('', { status: 504 });
  }
}

function artFetchOptions(url) {
  if (/\/assets\/(?:avatars\/|appearance\/|ui\/cover\.jpg$)/.test(url.pathname)) return { cache: 'reload' }; // 换版时跳过 HTTP 旧图
}

async function asset(req) {
  const cache = await caches.open(ASSET_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  try {
    const res = await fetch(req, artFetchOptions(new URL(req.url)));
    if (res && res.status === 200 && res.type === 'basic') { // 206 分段响应（音频 Range）不能进 Cache
      cache.put(req, res.clone()).catch(() => {}); // 头像、住处、BGM 用过一次就留底
    }
    return res;
  } catch (err) {
    return await previousAsset(req) || new Response('', { status: 504 });
  }
}

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}
