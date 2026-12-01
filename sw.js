/* 红墙引 · 离线缓存：HTML、脚本与样式走网络优先，字体与图片走缓存优先。
   改动预缓存清单或 assets 里的字体、图片时递增 VERSION。 */
const VERSION = 'hqy-33';
const ASSET_CACHE = VERSION + '·assets'; // 只有一本账：HTML、字体、图片、音频都存这里，VERSION 一加全部换新
const APPEARANCE_VERSION = '?v=17'; // 和 js/appearance.js 的梳妆图库版本一致

/* 页面首次加载完会发 precache：这些是每次启动都要用到的，先存下，之后离线也能开 */
const ASSETS = [
  './index.html',
  './css/game.css',
  './js/content.js',
  './js/rules.js',
  './assets/appearance/wardrobe.js',
  './js/appearance.js',
  './js/storage.js',
  './js/model.js',
  './js/sfx.js',
  './js/ui.js',
  './js/game.js',
  './manifest.webmanifest',
  './assets/fonts/zhuque-fangsong-subset.woff2',
  './assets/ui/cover.jpg',
  './assets/ui/map.jpg',
  './assets/ui/citymap.jpg',
  './assets/audio/ui/click1.wav',
  './assets/appearance/default-avatar.webp' + APPEARANCE_VERSION,
  './assets/appearance/body.webp' + APPEARANCE_VERSION,
  './assets/appearance/face-detail.webp' + APPEARANCE_VERSION,
  ...[
    'silver-plum',
    'gold-leaf',
    'jade-pin',
    'red-silk',
    'blue-butterfly',
    'pink-jacket',
    'mauve-jacket',
    'sage-jacket',
    'red-jacket',
    'blue-jacket',
    'sage-skirt',
    'teal-skirt',
    'apricot-skirt',
    'taupe-skirt',
    'wisteria-skirt',
    'moon-pearl',
    'madder-knot',
    'yellow-blossom',
    'bean-jade',
    'sandal-plum',
    'ivory-cross',
    'apricot-peony',
    'vermilion-twill',
    'sapphire-cloud',
    'grass-reed',
    'pink-peach',
    'ink-geometric',
    'jade-egret',
    'apricot-silk',
    'peach-chrysanthemum',
    'gold-peony',
    'silver-cloud',
    'indigo-thunder',
    'red-crabapple',
    'ash-reed',
    'purple-magnolia',
    'blue-maple',
    'scarlet-hibiscus',
    'lotus-orchid',
    'moon-wave',
  ].flatMap(id => [`./assets/appearance/${id}.webp`, `./assets/appearance/thumbs/${id}.webp`].map(url => url + APPEARANCE_VERSION)),
  './assets/rooms/suju.jpg',
  './assets/scenes/garden.jpg',
  './assets/scenes/hall.jpg',
  './assets/scenes/courtyard.jpg',
  './assets/icons/icon-32.png',
  './assets/icons/icon-180.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png'
];

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => !k.startsWith(VERSION)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'precache') return;
  e.waitUntil((async () => {
    const c = await caches.open(ASSET_CACHE);
    await Promise.all(ASSETS.map(async u => {
      try { if (!(await c.match(u))) await c.add(new Request(u, artFetchOptions(new URL(u, self.location.href)))); } catch (err) {} // 单件失败不拖累其余
    }));
  })());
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
    const cached = await cache.match(cacheKey);
    if (cached || req.mode === 'navigate') return cached;
    return new Response('', { status: 504 });
  }
}

function artFetchOptions(url) {
  if (/\/assets\/(avatars|appearance)\//.test(url.pathname)) return { cache: 'reload' }; // 换版时跳过 HTTP 旧图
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
    return new Response('', { status: 504 });
  }
}

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}
