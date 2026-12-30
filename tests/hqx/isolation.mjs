// 校验磁盘清单与正式入口。浏览器内的断网、缓存范围、其他作品数据哨兵另见 offline.mjs。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extname,join} from 'node:path';
import {Script} from 'node:vm';
import {game} from '../../tools/hqx/serve.mjs';
import {worker,files} from '../../tools/hqx/pack.mjs';
import {scripts,sandbox} from './harness.mjs';

export function isolation(){
  const read=p=>readFileSync(join(game,p),'utf8');
  const html=read('index.html'),manifest=JSON.parse(read('manifest.webmanifest'));
  assert.match(html,/<title>红墙序<\/title>/);
  assert.match(html,/default-src 'none'; base-uri 'none'/);
  assert.match(html,/connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'/);
  assert.doesNotMatch(html,/\son[a-z]+\s*=|<iframe|<form|<object|<embed|<base\b/i);
  assert.equal(manifest.name,'红墙序');assert.equal(manifest.short_name,'红墙序');
  assert.equal(manifest.scope,'./');assert.equal(manifest.start_url,'./');
  assert.match(manifest.id,/^\.\/hongqiangxu$/);
  const seen=new Set(files);
  const check=path=>assert(seen.has(path),'文件不在游戏包里 '+path);
  for(const icon of manifest.icons)check(icon.src);
  const page=[...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>m[1]);
  for(const path of page)check(path);
  const js=page.filter(p=>p.endsWith('.js'));
  const logic=scripts.map(f=>'js/'+f+'.js');
  assert.deepEqual(js.slice(0,logic.length),logic,'规则脚本的模拟顺序须与页面一致');
  for(const ext of ['.js','.css']){
    assert.deepEqual(page.filter(k=>k.endsWith(ext)).sort(),files.filter(k=>k.endsWith(ext)));
  }
  new Script(js.map(read).join('\n'),{filename:'hongqiangxu/combined.js'});
  const saved=read('sw.js'),expected=worker();
  assert(saved===expected,'离线清单过期。运行 node tools/hqx/pack.mjs --worker');
  assert.match(saved,/group='hqx\.static\.'/);
  assert.match(saved,/endsWith\('\/hongqiangxu\/'\)/);
  const {Archive,BGM_TRACKS}=sandbox('Archive,BGM_TRACKS');
  assert.equal(Archive.prefix,'hqx.offline.1.');assert.equal(Archive.format,'hongqiangxu/1');
  for(const f of files.filter(f=>/\.(css|html|js|webmanifest)$/.test(f))){
    const code=read(f).replaceAll('http://www.w3.org/2000/svg','').replace(/;base64,[a-zA-Z0-9+/=]+/g,'');
    assert(!/\b(?:https?|wss?|ftp):|(?:src=|href=|url\()[\s"']*\/\//i.test(code),'外链 '+f);
    assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|eval|importScripts)\b/.test(code),'联网或执行入口 '+f);
    assert(!/\b(?:callModel|requestScene|hqy|AI|API)\b|红墙引|兑换码|妙言|读心|笔墨(?:余额|充值|额度)/i.test(code),'原入口 '+f);
    if(f!=='js/engine/archive.js')assert(!/\b(?:localStorage|indexedDB|sessionStorage)\b|document\.cookie/.test(code),'存储入口 '+f);
    if(logic.includes(f))assert(!/\b(?:Math\.random|Date\.now|new Date|crypto\.getRandomValues)\b/.test(code),'回放时重新抽取 '+f);
    if(f.endsWith('.css')){
      for(const [,path] of code.matchAll(/url\(["']?([^"')]+)["']?\)/g)){
        if(path.startsWith('data:')||path.startsWith('#')||path.startsWith('%23'))continue;
        assert(path.startsWith('../assets/'),f+' 的相对路径无效 '+path.slice(0,90));
        check(path.slice(3).split('?')[0]);
      }
    }
  }
  const counts={};
  for(const path of files){const type=extname(path).slice(1);counts[type]=(counts[type]||0)+1}
  assert.equal(BGM_TRACKS.length,counts.m4a+counts.mp3);
  return {files:files.length,logic:logic.length,counts,version:expected.match(/const VERSION="([^"]+)"/)[1]};
}
if(direct(import.meta.url))console.log(isolation());
