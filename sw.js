/* 红墙引 · 离线缓存：HTML、脚本与样式走网络优先，字体与图片走缓存优先。
   改动预缓存清单或 assets 里的字体、图片时递增 VERSION。 */
const VERSION = 'hqy-203';
const ASSET_CACHE = VERSION + '·assets'; // 只有一本账：HTML、字体、图片、音频都存这里，VERSION 一加全部换新

/* 页面首次加载完会发 precache：这些是每次启动都要用到的，先存下，之后离线也能开 */
const ASSETS = [
  './index.html',
  './js/fitting.js?v=178',
  './assets/appearance/portrait.webp',
  './assets/appearance/wardrobe-033.webp',
  './assets/appearance/wardrobe-034.webp',
  './assets/appearance/wardrobe-036.webp',
  './assets/appearance/wardrobe-035.webp',
  './assets/appearance/wardrobe-037.webp',
  './assets/appearance/wardrobe-041.webp',
  './assets/appearance/wardrobe-038.webp',
  './assets/appearance/wardrobe-039.webp',
  './assets/appearance/wardrobe-040.webp',
  './assets/appearance/wardrobe-044.webp',
  './assets/appearance/wardrobe-042.webp',
  './assets/appearance/wardrobe-043.webp',
  './assets/appearance/wardrobe-045.webp',
  './assets/appearance/wardrobe-046.webp',
  './assets/appearance/wardrobe-001.webp',
  './assets/appearance/wardrobe-002.webp',
  './assets/appearance/wardrobe-003.webp',
  './assets/appearance/wardrobe-047.webp',
  './assets/appearance/xingxue.webp',
  './assets/appearance/daishu.webp',
  './assets/appearance/yutang.webp',
  './assets/appearance/chunjian.webp',
  './assets/appearance/feideng.webp',
  './assets/appearance/wuting.webp',
  './assets/appearance/haitang.webp',
  './assets/appearance/qiushui.webp',
  './assets/appearance/brocade.webp',
  './assets/appearance/luan.webp',
  './assets/appearance/shuangting.webp',
  './assets/appearance/zhideng.webp',
  './assets/appearance/jiangxue.webp',
  './assets/appearance/fuqu.webp',
  './assets/appearance/guiyue.webp',
  './assets/appearance/xuezhu.webp',
  './assets/appearance/yuelan.webp',
  './assets/appearance/jiangxiu.webp',
  './assets/appearance/yanshui.webp',
  './assets/appearance/shuangting-skirt.webp',
  './assets/appearance/zhideng-skirt.webp',
  './assets/appearance/jiangxue-skirt.webp',
  './assets/appearance/fuqu-skirt.webp?v=178',
  './assets/appearance/guiyue-skirt.webp',
  './assets/appearance/xuezhu-skirt.webp',
  './assets/appearance/yuelan-skirt.webp',
  './assets/appearance/jiangxiu-skirt.webp',
  './assets/appearance/yanshui-skirt.webp',
  './css/game.css?v=201',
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
  './js/content.js?v=167',
  './js/rules.js?v=203',
  './js/wardrobe.js?v=198',
  './js/storage.js?v=203',
  './js/model.js?v=185',
  './js/sfx.js',
  './js/ui.js?v=203',
  './js/dev-numbers.js?v=172',
  './css/dev-numbers.css?v=172',
  './js/room-pan.js?v=163',
  ...['suju','qingling','zixiao','zhuwei','bisha','xuanlu'].map(id=>'./assets/rooms/panorama/'+id+'-perch.webp?v=162'),
  './assets/fonts/room-dressing-brush.ttf?v=162',
  './js/pill-press.js?v=75',
  './js/go-puzzle.js?v=77',
  './js/butterfly.js?v=203',
  './js/butterfly-save-consent.js?v=151',
  './js/butterfly-catalog.js?v=114',
  './docs/butterfly-manual.md?v=203',
  './js/butterfly-chronicle.js?v=184',
  './js/fan-chapter-data.js?v=151',
  './js/fan-story.js?v=151',
  './js/destiny-scenes.js?v=184',
  './js/fan-scroll-ui.js?v=184',
  './js/arts-practice.js?v=155',
  './js/studio-practice.js?v=177',
  './js/game.js?v=203',
  './js/embroidery.js?v=69',
  './js/cook-catch.js?v=63',
  './js/incense-dial.js?v=65',
  './assets/ui/kitchen/ingredients.webp',
  './manifest.webmanifest',
  './assets/fonts/zhuque-fangsong-subset.woff2',
  './assets/fonts/map-brush-labels.ttf?v=3',
  './assets/ui/cover.jpg',
  './assets/ui/bottom-tab-marks.webp?v=78',
  './assets/ui/palace-news-paper.svg',
  './assets/ui/map.jpg',
  './assets/ui/citymap.jpg',
  './assets/ui/citymap-south.webp',
  './assets/audio/ui/click1.wav',
  './assets/appearance/default-avatar.webp?v=22',
  './assets/avatars/ningfei.jpg',
  ...[4,5,6,7,8,9,10,11,13,15,19,20,21,23,34,35,36,37,38,39,41,42,43].map(id=>'./assets/avatars/'+id+'.jpg'),
  ...Array.from({length:10},(_,i)=>'./assets/avatars/'+(48+i)+'.jpg'),
  './assets/rooms/suju.jpg',
  './assets/rooms/panorama/xuanlu-meal-table.webp?v=162',
  ...['suju','qingling','zixiao','zhuwei','bisha'].map(id=>'./assets/rooms/panorama/'+id+'-meal-table.webp?v=162'),
  './assets/scenes/garden.jpg',
  './assets/scenes/hall.jpg',
  './assets/scenes/heqin-first-meeting.webp',
  './assets/scenes/palace-office.jpg',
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
    await Promise.all(keys.filter(k => /^hqy-\d+·(?:assets|shell)$/.test(k) && k !== ASSET_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

let precacheInFlight=null;
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'precache') return;
  // 首载很可能同时收到 ready 和 controllerchange；同一个 worker 只预热一轮。
  if(!precacheInFlight){
    precacheInFlight=(async()=>{
      const c = await caches.open(ASSET_CACHE);
      await Promise.all(ASSETS.map(async u => {
        try { if (!(await c.match(u))) await c.add(new Request(u, artFetchOptions(new URL(u, self.location.href)))); } catch (err) {} // 单件失败不拖累其余
      }));
    })().finally(()=>{precacheInFlight=null});
  }
  e.waitUntil(precacheInFlight);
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
    return new Response('', { status: 504 });
  }
}

function withTimeout(p, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, err => { clearTimeout(t); reject(err); });
  });
}
