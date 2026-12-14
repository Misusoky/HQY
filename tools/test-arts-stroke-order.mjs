import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
const ctx=vm.createContext({});
vm.runInContext(readFileSync('js/arts-practice.js','utf8'),ctx);
const arts=vm.runInContext('ArtsPractice',ctx);
test('书法 18 题在一轮内不重复，十二个新字的笔形编码符合 GF 0023—2020',()=>{
  const book=Array.from({length:18},()=>arts.pick('书',()=>0));
  assert.equal(new Set(book.map(([x])=>x)).size,18);
  assert.notEqual(arts.pick('书',()=>0)[0],book.at(-1)[0]);
  const code=stroke=>stroke==='竖钩'?2:/折|钩|卧/.test(stroke)?5:/横|提/.test(stroke)?1:/竖/.test(stroke)?2:/撇/.test(stroke)?3:4;
  const expected={方:'4153',万:'153',及:'354',必:'45434',母:'55414',成:'135534',里:'2511211',我:'3121534',戒:'1132534',垂:'31212211',春:'111342511',重:'312511211'};
  for(const [ch,points] of book) if(expected[ch])assert.equal(points.map(([nm])=>code(nm)).join(''),expected[ch],ch);
  for(const glyph of book)for(let step=0;step<glyph[1].length;step++){
    const options=arts.choicesFor(glyph,step,()=>0.3);
    assert.ok(options.includes(step));
    assert.equal(new Set(options).size,options.length);
    assert.ok(options.every(i=>i>=step&&i<glyph[1].length));
  }
});
