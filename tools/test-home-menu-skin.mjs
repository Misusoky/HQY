import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('index.html'),css=read('css/game.css');
const tag=id=>html.match(new RegExp('<(?:div|dialog)\\b[^>]*\\bid="'+id+'"[^>]*>'))?.[0]||'';

test('住处单页、分栏与独立菜单共用薄纱，纸笺和游玩层不换材质',()=>{
  for(const id of ['sheet','rulesDialog','restModal','fanScrollDialog','butterflyDialog','butterflyEndConfirm','familyCompose','shiftModal']){
    assert.match(tag(id),/\bmenu-gauze\b/,id);
  }
  for(const id of ['palaceNewsModal','incidentModal','familyNotice','dreamModal','embroideryModal','incenseModal','goPuzzle','pillModal','cookCatch']){
    assert.ok(tag(id),id);
    assert.doesNotMatch(tag(id),/\bmenu-gauze\b/,id);
  }
  assert.match(css,/#sheet\.menu-gauze::before,\.menu-gauze > \.rm-card::before/);
  assert.match(css,/--gauze-face:linear-gradient/);
  assert.match(css,/#sheet\.menu-gauze\{[^}]*var\(--gauze-face\)/);
  assert.doesNotMatch(css,/\.paper-workbench\)\)\{[^}]*--edge-face/);
  assert.match(css,/\.skill-sheet-enter > \*\{animation:skill-sheet-enter/);
});

test('新版菜单样式与离线缓存一致',()=>{
  const version=html.match(/href="(css\/game\.css\?v=\d+)"/)?.[1];
  assert.ok(version);
  assert.ok(read('sw.js').includes("'./"+version+"'"));
});

test('自动聚焦静态标题时不画框，交互控件保留键盘焦点',()=>{
  assert.match(css,/\.menu-gauze > \.rm-card > \.rm-title\[tabindex="-1"\]:focus\{outline:none\}/);
  assert.match(css,/:is\(button,input,textarea,select,summary\):focus-visible\{outline:2px solid var\(--cinnabar\)/);
  for(const id of ['fanScrollTitle','butterflyTitle'])assert.match(tag(id),/tabindex="-1"/,id);
});

test('标题小标按菜单归类；材料选中用深底与绣结，不画朱边',()=>{
  const ui=read('js/ui.js'),sw=read('sw.js');
  assert.match(ui,/title\.dataset\.mark=/);
  for(const name of ['flower','bag','book','lantern','fan','vessel','knot']){
    assert.match(read('assets/ui/menu-marks/'+name+'.svg'),/<svg\b/);
    assert.ok(sw.includes("'./assets/ui/menu-marks/"+name+".svg'"));
    assert.ok(css.includes("menu-marks/"+name+".svg"));
  }
  const selected=css.match(/\.studio-swatch\[aria-pressed=true\]\{([^}]+)\}/)?.[1]||'';
  assert.match(selected,/background:/);
  assert.doesNotMatch(selected,/inset|border/);
  assert.doesNotMatch(ui,/studio-seal[^>]*>选/);
});
