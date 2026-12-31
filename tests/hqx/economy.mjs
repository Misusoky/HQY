// 每局都把初始银、月例、交易、剧情收支与期末现金对账。固定有一名往来对象和一名有争执的妃嫔。
// 每月做同样的事以便比较两种历法。手作组另把当月份例中的一份绣料制为荷包典出。
import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {driver} from './driver.mjs';
import {growthExtras,checkRoster} from './lifespan.mjs';
const extra=growthExtras+',affinity,meetingPlace,courtDetained,mealMenu,mealLeft,practicePlan,craftMaterialsInBag,craftValidate,pawnPrice,giftAllowed,bazaar,Wardrobe,skillNumber';
export function household(seed,family,fast,trade,months=36){
  const row={seed,family,fast,trade,months:0,initial:0,wages:0,earnings:0,other:0,
    clothes:0,food:0,gifts:0,tips:0,health:0,tailor:0,skipped:0,accept:0,reject:0,
    visits:0,disputes:0,joined:false,against:0,treated:0,craft:0,practice:0,min:Infinity};
  const g=driver(seed,{family,aim:'an',emperor:seed%10,skills:{女红:25,琴:15}},extra);
  const {d,api:t,go,play,s,income,next}=g,p=s.protagonist;
  play();if(fast)d('pace',true);
  const friend=t.consorts()[1],rival=t.consorts().at(-1),menu=()=>play(null,()=>true);
  const delta=(key,sign,fn)=>{
    const before=p.silver;fn();const change=(p.silver-before)*sign;
    if(key!=='other')assert(change>=0,key);
    row[key]+=change;
    row.min=Math.min(row.min,p.silver);
    return change;
  };
  const canVisit=id=>t.meetingPlace(id)&&!t.courtDetained(s)&&s.energy>=32;
  const visit=id=>{
    go(t.meetingPlace(id));delta('other',1,()=>{d('visit',id);menu()});
    assert(s.scene.step==='menu');row.visits++;
  };
  function tailor(){
    if(p.silver<28){row.skipped++;return}
    for(const it of s.inventory.filter(x=>x.bag==='fabric')){
      const style=t.Wardrobe.styles.find(name=>t.Wardrobe.match(s,it,name).code==='ok');
      if(!style)continue;
      assert.equal(delta('clothes',-1,()=>d('tailor',it.uid,style)),20);row.tailor++;
      return;
    }
  }
  row.initial=p.silver;
  while(!s.butterflyEnd&&row.months<months){
    assert(s.turn<=months*4);
    if(t.allowanceDue()){
      assert.equal(delta('wages',1,income),s.allowance.silver);
      const i=++row.months;
      if(!t.courtDetained(s)&&t.hospitalCare().gain>=5&&p.silver>=4){
        go('hospital');d('health','examine');play();
        assert.equal(delta('health',-1,()=>d('health','treat')),4);row.treated++;go('home');
      }
      const plan=t.practicePlan(s,'女红','solo');
      if(!plan.error&&s.energy>=plan.cost){
        d('train','女红');d('settleMini',s.mini.id,i%3?1:0);row.practice++;
      }
      if(trade){
        const material=t.craftMaterialsInBag().find(x=>x.kind==='绣');
        if(material&&t.craftValidate({materials:[material.name],energy:20,mode:'self',inspiration:'荷包'}).ok){
          d('make','craft',[material.name],20,'荷包');d('settleMini',s.mini.id,i%4?1:0);
          const it=s.inventory.at(-1),value=t.pawnPrice(it);
          assert(it.crafted&&it.pawnable&&it.category==='绣');
          assert.equal(delta('earnings',1,()=>d('pawn',it.uid,1)),value);row.craft++;
        }
      }
      if(s.energy<100&&t.mealLeft()&&p.silver>=10){
        const cost=t.mealMenu().dishes[0].cost;
        assert.equal(delta('food',-1,()=>d('meal',0)),cost);
      }
      if(i%2===1&&p.silver>=13&&t.affinity(s.maid)<96&&canVisit(s.maid)){
        visit(s.maid);
        if(t.affinity(s.maid)<100)assert.equal(delta('tips',-1,()=>d('interact','silver',5)),5);
        play();
      }
      if(canVisit(friend)){
        const gift=t.bazaar().filter(x=>x.left>0&&['玩意儿','食物'].includes(x.kind)).sort((a,b)=>a.price-b.price)[0];
        let item;
        if(gift&&p.silver>=8+gift.price){
          assert.equal(delta('gifts',-1,()=>d('purchase',gift.name,1)),gift.price);
          item=s.inventory.find(it=>it.name===gift.name&&it.src==='市集'&&t.giftAllowed(it));
          assert(item);
        }
        visit(friend);
        if(item){
          const count=item.count;
          d('interact','offer',item.uid);menu();
          if(item.count===count){row.reject++;assert.equal(s.npcs[friend].declinedGiftTurn,s.turn)}
          else{assert.equal(item.count,count-1);row.accept++}
        }
        if(!s.npcs[friend].allied&&s.energy>=5&&t.affinity(friend)>=35&&s.npcs[friend].trust>=8){
          d('interact','stance','join');menu();
          if(s.npcs[friend].allied)row.joined=true;
        }
        play();go('home');
      }
      if(i%2===0&&canVisit(rival)){
        visit(rival);
        if(s.energy>=5){
          d('interact','stance','offend','cloth');row.disputes++;
        }
        play();go('home');
      }
      if(i%3===0)tailor();
      if(i%12===0)checkRoster(s,t);
    }
    delta('other',1,next);
    row.against+=s.cases.filter(c=>c.started===s.turn&&c.target==='player'&&c.by===rival).length;
  }
  const total=row.initial+row.wages+row.earnings+row.other-row.clothes-row.food-row.gifts-row.tips-row.health;
  assert.equal(p.silver,total);
  assert.equal(row.months,months);assert(row.min>=0&&row.practice>0&&row.tailor>0&&row.accept>0);
  if(trade)assert(row.craft>0&&row.earnings>=row.craft);
  const end={...row,turn:s.turn,ending:s.butterflyEnd?.id||'',final:p.silver,rank:p.rank,hp:p.attributes.体质,
    friend:t.affinity(friend),rival:t.affinity(rival),skill:t.skillNumber('女红')};
  // The old exact relationship and attack trajectory is retained as a separate legacy fixture.
  if(months>=36){
    if(process.env.HQX_LEGACY_FIXTURE)assert(end.joined&&end.friend>=60&&end.rival<-35&&end.against>0);
    else assert(end.disputes>0&&end.visits>0);
  }
  assert(end.friend>end.rival);
  return end;
}
export function budgets(months=36){
  const rows=[];
  for(const fast of [false,true])for(const trade of [false,true]){
    for(let i=0;i<6;i++)rows.push(household(3380+i,i,fast,trade,months));
  }
  const summary=[];
  for(const fast of [false,true])for(const trade of [false,true]){
    const list=rows.filter(r=>r.fast===fast&&r.trade===trade);
    const sum=key=>list.reduce((a,b)=>a+Number(b[key]),0),range=key=>[Math.min(...list.map(r=>r[key])),Math.max(...list.map(r=>r[key]))];
    summary.push({fast,trade,wages:sum('wages'),earned:sum('earnings'),deliveries:sum('accept'),declined:sum('reject'),
      joined:sum('joined'),attacks:sum('against'),made:sum('tailor'),skipped:sum('skipped'),min:range('min'),cash:range('final'),friends:range('friend'),rivals:range('rival')});
  }
  if(!process.env.HQX_LEGACY_FIXTURE&&months>=36){
    assert(rows.some(r=>r.joined));assert(rows.some(r=>r.against>0));
  }
  return {months,rows,summary};
}
if(direct(import.meta.url)){
  const r=budgets();
  if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify(r,null,2)+'\n');
  console.log(r.summary);
}
