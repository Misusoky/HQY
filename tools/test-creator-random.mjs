import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './rules-audit-fixture.mjs';

test('属性随机用完10点，孕率体质根基同步，姓名家世才艺不变，可手动再分配',()=>{
  const {run,json}=fixture(849);
  run(`crRollAll();cr.skills={琴:40};cr.name='江洄';
    const stable=()=>JSON.stringify([cr.name,cr.family,cr.origin,cr.skills,cr.attrs.忌惮]);
    const before=stable(),looks=new Set();
    const checkAttrs=()=>crAllocSpent()===CR_ATTR_POINTS&&['体质','才华','外貌'].every(k=>Number.isInteger(cr.attrs[k])&&cr.attrs[k]>=CR_ATTR_BASE&&cr.attrs[k]<=CR_ATTR_BASE+CR_ATTR_POINTS)&&cr.constitutionBase===cr.attrs.体质&&cr.attrs.孕率===Math.round(cr.attrs.体质/2);`);
  assert.equal(run(`(()=>{
    for(let i=0;i<400;i++){
      const prior=JSON.stringify(cr.attrs);
      Game.rollCreator('attrs');
      if(!checkAttrs()||stable()!==before||prior===JSON.stringify(cr.attrs))return false;
      looks.add(JSON.stringify(cr.attrs));
    }
    return looks.size>40;
  })()`),true);
  run(`const k=['体质','才华','外貌'].find(k=>cr.attrs[k]>CR_ATTR_BASE);Game.crAttrStep(k,-1);`);
  assert.equal(run('crAllocSpent()'),9);
  run('Game.crAttrStep(k,1)');
  assert.equal(run('checkAttrs()'),true);
  assert.equal(run('stable()===before'),true);
});

test('才艺随机用完40点，只选十艺中的一至两门，5点为一档，不变动属性或档案',()=>{
  const {run}=fixture(932);
  run(`crRollAll();Game.rollCreator('attrs');cr.name='江洄';
    const stable=()=>JSON.stringify([cr.name,cr.family,cr.origin,cr.attrs,cr.constitutionBase]);
    const before=stable(),counts=new Set(),arts=new Set();
    const checkSkills=()=>crSkillSpent()===CR_SKILL_POINTS&&crSkillCount()>=1&&crSkillCount()<=CR_SKILL_MAX&&Object.entries(cr.skills).every(([k,v])=>ART_SKILLS.includes(k)&&v>0&&v%CR_SKILL_STEP===0);`);
  assert.equal(run(`(()=>{
    for(let i=0;i<400;i++){
      const prior=JSON.stringify(cr.skills);
      Game.rollCreator('skills');
      if(!checkSkills()||stable()!==before||prior===JSON.stringify(cr.skills))return false;
      counts.add(crSkillCount());Object.keys(cr.skills).forEach(k=>arts.add(k));
    }
    return counts.size===2&&arts.size===ART_SKILLS.length;
  })()`),true);
  run(`const k=Object.keys(cr.skills)[0];Game.crSkillStep(k,-1)`);
  assert.equal(run('crSkillSpent()'),35);
  run('Game.crSkillStep(k,1)');
  assert.equal(run('checkSkills()'),true);
  assert.equal(run('stable()===before'),true);
});

test('随机后实际建档沿用属性才艺，忌惮由家世的实际初封决定，原全部重掷行为保留',()=>{
  const {run,json}=fixture(1074);
  run(`crRollAll();Game.rollCreator('attrs');Game.rollCreator('skills');
    $('#screen-court').classList.add('active');Game.readCourt=()=>null;Game.startWorldGen=()=>{};
    Game.confirmCreate();const card=Game._createdProtagonist;
    const actual=buildOpeningWorld(card).state.protagonist;`);
  assert.deepEqual(json('card.attributes'),json('cr.attrs'));
  assert.deepEqual(json('card.skills'),json('cr.skills'));
  assert.equal(run('actual.constitutionBase===cr.constitutionBase&&actual.attributes.体质===cr.attrs.体质&&actual.attributes.忌惮===openingFearByRank(actual.rank)'),true);
  const skills=run('Object.entries(cr.skills).every(([k,v])=>actual.skills[CR_SKILLNAME[k]]===v||actual.skills[k]===v)');
  assert.equal(skills,true);
  run('crRollAll()');
  assert.equal(run('crAllocSpent()'),0);
  assert.equal(run('crSkillSpent()'),0);
});
