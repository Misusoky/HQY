import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function fixture() {
  const state = { turn: 5, time: {}, npcs: { queen: { name: '皇后韩氏' } }, npcLife: { news: [] } };
  const context = vm.createContext({
    state, loadSettings: () => ({ apiKey: '' }), fmtTime: () => '三月下旬', xunSerial: () => state.turn,
    chronicleAdd() {}, isConsortNpc: () => true, mlFanActiveOf: () => true,
    filterText: s => s, timelineTextKey: s => s, dueNpcSpyIds: () => [],
  });
  vm.runInContext(readFileSync('js/content.js', 'utf8'), context);
  const rules=readFileSync('js/rules.js','utf8');
  vm.runInContext(rules.slice(rules.indexOf('const NPC_LIFE_TOPICS='), rules.indexOf('function npcLifeCredit(')), context);
  return { state, context, run: source => vm.runInContext(source, context) };
}

test('宫女出宫的原结局补全前情，旧待显示的消息也修复', () => {
  const { state, run } = fixture();
  const earlier = '说起皇后韩氏宫里的事，宫女按原定日子独自出宫，妹妹留在宫中当值。';
  const legacy = { kind: '暗流/release', who: 'queen', release: 5, id: 'legacy', text: earlier };
  state.npcLife.news.push(legacy, { ...legacy, id: 'future', release: 6 }, { ...legacy, kind: '其他', id: 'unrelated' });
  const news = run('npcLifeReadyNews()');
  assert.equal(news.length, 2);
  assert.match(news[0].text, /皇后韩氏宫里.*妹妹不在名册.*求多留一旬.*姐姐照期出了宫.*妹妹仍留宫/);
  assert.equal(legacy.text, earlier);
  assert.equal(news[1].text, earlier);
  assert.match(run("npcLifeBulletin('queen',npcLifeFixed('release'),'together')"),/一同出宫/);
  assert.equal(run("npcLifeBulletin('queen',npcLifeFixed('release'),'stay')"),'');
});

test('四条新增暗流可完整推进，错过与两种插手有不同结局，私事不公开', () => {
  for (const id of ['copybook','empty-seat','rain-door','mended-case']) {
    const stories = [];
    for (let i=0;i<3;i++){
      const { run, state, context }=fixture();
      context.storyId=id;
      const s=run('npcLifeFixed(storyId)');
      context.choice=[undefined,...Object.keys(s.choices)][i];
      assert.equal(run("npcLifeAdvanceFixed('queen',npcLifeFixed(storyId))"),true);
      state.turn++;
      assert.equal(run("npcLifeAdvanceFixed('queen',npcLifeFixed(storyId))"),true);
      assert.ok(state.npcs.queen.lifeArc.meeting);
      state.turn+=2;
      assert.equal(run("npcLifeAdvanceFixed('queen',npcLifeFixed(storyId),choice)"),true);
      const expected=s.endings[context.choice||'default'];
      assert.equal(state.npcs.queen.arc,expected);
      assert.equal(state.npcs.queen.lifeArc.next,'');
      assert.equal(state.npcLife.news.length, Number(!!s.bulletins?.[context.choice||'default']));
      stories.push(expected);
    }
    assert.equal(new Set(stories).size,3);
  }
});
