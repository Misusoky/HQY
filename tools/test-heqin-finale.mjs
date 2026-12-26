import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function game(){
  const nodes=new Map(), saves=new Map();
  const querySelector=id=>{
    if(!nodes.has(id)){
      const classes=new Set();
      nodes.set(id,{classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)},
        open:false,showModal(){this.open=true},close(){this.open=false},style:{}});
    }
    return nodes.get(id);
  };
  const ctx=vm.createContext({document:{querySelector,addEventListener(){},documentElement:{dataset:{}}},window:{addEventListener(){}},
    location:{search:''},confirm:()=>true,localStorage:{getItem:k=>saves.get(k)??null,setItem:(k,v)=>saves.set(k,v)},navigator:{},setTimeout(){},clearTimeout(){}});
  for(const file of ['content','rules','storage','model','ui','game'])vm.runInContext(readFileSync('js/'+file+'.js','utf8'),ctx);
  return src=>vm.runInContext(src,ctx);
}

test('亡国公主仅余兄长，旧档迁移可重复读，不继承公开寄信或其他亲眷',()=>{
  const run=game();
  run(`state=normalizeState(buildHeqinOpening()); phase='FOCUS_SELECT';`);
  assert.equal(run("state.familyHouse.people.map(p=>p.role).join()"),'兄长');
  assert.match(run("UI.sheetFamily()"),/父母均殁/);
  assert.match(run("familyMailBlocked('official','letter')"),/只能/);
  assert.match(run("familyMailBlocked('secret','sister')"),/不能/);
  assert.match(run("heqinRouteBrief(state)"),/不得让别人知道/);
  assert.equal(run("familyLetters().length"),0);
  assert.equal(run("addPending('重新拟雁国家书章程，再呈给皇帝')"),false);
  run(`delete state.openingRoute.secretVersion;state.familyHouse={people:[{role:'母亲'},{role:'兄长',name:'闻人承安',affection:72}],
     mail:[{contact:1,via:'secret',arrived:true},{contact:0,via:'official',arrived:true}]};
     state=normalizeState(state);state=normalizeState(state)`);
  assert.equal(run("state.familyHouse.people[0].affection"),72);
  assert.equal(run("state.familyHouse.mail.length"),1);
  assert.equal(run("state.familyHouse.mail[0].legacy"),true);
});

test('按旬收到真实密信才涨兄长好感，成功请托只给一件，线败露即不能再寄',()=>{
  const run=game();
  run(`state=normalizeState(buildHeqinOpening()); phase='FOCUS_SELECT';
    var chosen=servantRows(state).find(x=>x.sv.role==='maid');
    var fakeMate=chosen.id; chosen.sv.job='贴身';
    state.relationships[fakeMate]={type:'好感',value:60};
    var h=state.familyHouse;
    var ticket=(request='letter')=>({heqin:true,courier:fakeMate,contact:0,via:'secret',request,sent:state.turn,due:state.turn+1});
  `);
  assert.equal(run("heqinCourier()===fakeMate"),true);
  assert.match(run("familyMailBlocked('secret','gift')"),/超过 55/);
  run("for(let i=0;i<4;i++){h.mail.push(ticket());state.turn++;tickFamilyHouse();tickFamilyHouse()}");
  assert.equal(run("h.people[0].affection"),62);
  assert.equal(run("heqinFinaleStatus().contact"),true);
  assert.equal(run("familyMailBlocked('secret','gift')"),'');
  run("h.mail.push(ticket('gift'));state.turn++;tickFamilyHouse();tickFamilyHouse()");
  assert.equal(run("heqinFinaleStatus().item.count"),1);
  run("h.mail.push(ticket()); state.relationships[fakeMate].value=1;state.turn++;tickFamilyHouse()");
  assert.equal(run("heqinFinaleStatus().exposed"),true);
  assert.equal(run("heqinFinaleStatus().contact"),false);
  assert.match(run("familyMailBlocked('secret','letter')"),/败露/);
});

test('秘终合计旧路线与不同新绘卷、100/55 边界、通信、库存和当前夜召，且只结算一次',()=>{
  const run=game();
  run(`state=normalizeState(buildHeqinOpening());phase='FOCUS_SELECT';
    state.turn=25;startMainLine('tong',true);state.mainLine.finished=true;
    var h=state.familyHouse;h.people[0].affection=55;h.lastSecretReply=18;
    var emp=emperorRelKeyIn(state);state.relationships[emp].value=100;
    var item={name:HEQIN_SECRET_ITEM,heqinRelic:true,count:2};state.inventory.push(item)`);
  assert.equal(run("heqinFinaleStatus().unlocked"),false);
  run("state.heqinCompletedLines=['an'];state.lifeScroll={stories:[{kind:'gate',status:'playing',scenes:[{}]}]}");
  assert.equal(run("heqinFinaleStatus().progress"),2);
  run("state.lifeScroll.stories[0].status='done';state.lifeScroll.stories[0].scenes.push({})");
  assert.equal(run("heqinFinaleStatus().completed.sort().join()"),'an,tong');
  assert.equal(run("heqinFinaleStatus().progress"),3);
  assert.match(run("UI.heqinDestinyHtml()"),/帝宠 &gt;100/);
  assert.equal(run("heqinFinaleStatus().contact"),false);
  run("h.lastSecretReply=19;h.people[0].affection=56;");
  assert.equal(run("heqinFinaleStatus().ready"),false);
  run("state.relationships[emp].value=101;h.people[0].affection=55;");
  assert.equal(run("heqinFinaleStatus().ready"),false);
  run("h.people[0].affection=56;");
  assert.equal(run("heqinFinaleStatus().ready"),true);
  run("$('#dawnModal').classList.add('on');Game._chamberReport={kind:'me',turn:24}");
  assert.equal(run("Game.resolveHeqinFinale()"),false);
  run("Game._chamberReport.turn=25");
  assert.equal(run("Game.resolveHeqinFinale()"),true);
  assert.equal(run("item.count"),1);
  assert.equal(run("Game.resolveHeqinFinale()"),false);
  assert.equal(run("loadCurrent().state.heqinFinale.id"),'regicide');
  assert.equal(run("heqinFavorCap({})"),100);
});
