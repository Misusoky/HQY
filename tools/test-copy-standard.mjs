import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

test('实际各类主持人提示词均携带同一文案目的、身份与事实边界规则',()=>{
  const {run}=fixture();
  const rule=run('COPY_STYLE_RULE');
  for(const kind of ['routine','appointment','banquet','event','full','settle','courtAction']){
    const prompt=run('buildStaticSystem('+JSON.stringify(kind)+')');
    assert.ok(prompt.includes(rule),kind);
  }
  for(const expr of ['EMPEROR_TALK_STYLE','STYLE_GUIDE','TURN_STYLE','TERSE_MODULE'])
    assert.ok(run(expr).includes(rule),expr);
  // 不把旧机械禁句作为实际生成约束；篇幅与结构上限依旧由原契约管理。
  for(const expr of ['STYLE_GUIDE','TERSE_MODULE']){
    const prompt=run(expr);
    assert.doesNotMatch(prompt,/每段合计至多一个|连续三句不用同一个主语|见到下列词句，直接删掉整句/);
  }
  for(const cap of [70,120,240,60,40,80])assert.match(run('STYLE_GUIDE'),new RegExp(cap+' 字'));
  assert.equal(run('SCENE_TEXT_LIMIT'),80);
  assert.equal(run('SCENE_REPLY_MAX_CHARS'),36);
});
test('后台近况说明保留真实经过、在场范围及私心隔离',()=>{
  const {run}=fixture(),p=run('NPC_JOURNAL_SYSTEM');
  assert.match(p,/事情的来由、动作、结果具体/);
  assert.match(p,/只接亲历或已公开的事实，不能互读私心/);
  assert.match(p,/私心写本人处境和打算/);
  assert.match(p,/实况选当众.*未行/);
});
test('妙言仍依据真实听者、草稿意图；反驳不强行挑起争执',()=>{
  const {run}=fixture();
  assert.match(run('MIAOYAN_PROMPT'),/不替她决定行为或承诺/);
  assert.match(run('MIAOYAN_PROMPT'),/50字以内/);
  assert.match(run('MIAOYAN_TOPICS.反驳'),/没有争议.*不强行找茬/);
  assert.match(run('STRATEGY_TIPS.四两拨千斤'),/请对方解释自己的说法/);
});
test('反制案件明白交代争点，原有指控与证据不因措辞变动',()=>{
  const {json}=fixture(),cases=json('RESPONSE_CASES');
  assert.match(cases.allotment.scene,/核对各宫发放的份银/);
  assert.equal(cases.allotment.claim,'有人指你在发放月例时扣下了宫人的份银。');
  assert.equal(cases.allotment.leads.length,3);
  assert.match(cases.frame.answer,/谁认得这方印.*谁用的印/);
  assert.equal(cases.frame.leads[1][1],'封匣印样');
  assert.equal(cases.seat.venue,'尚仪局');
  assert.equal(cases.duty.venue,'值房');
});
test('变更的是固定暗流的玩家可见文案，选项键与既定结局仍保留；好原文保留',()=>{
  const {json}=fixture();
  const stories=json('FIXED_NPC_LIFE');
  const polo=stories.find(x=>x.id==='polo'),shadow=stories.find(x=>x.id==='shadow-play');
  assert.deepEqual(Object.keys(polo.choices),['play','trial']);
  assert.match(polo.endings.play,/你补上空缺，新人留到下一场比赛/);
  assert.deepEqual(Object.keys(shadow.choices),['cover','teach']);
  assert.match(shadow.choices.teach,/教你唱词，由你演最后一折/);
  assert.match(shadow.endings.teach,/老宫女在灯后替你牵线/);
  assert.equal(stories.find(x=>x.id==='letter-home').middle,'妹妹想留在外祖母身边行医，家里催她回去议亲。她怕妹妹的亲笔信一到家就被长辈扣下。');
});
