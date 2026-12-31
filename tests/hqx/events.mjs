import {direct} from './main.mjs';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {example,sandbox} from './harness.mjs';

const extra='Stories,Profiles,Yearbooks,annualConsortIntake,ART_SKILLS,SKILL_POOL,shownOptions,word,linesOf,present,eligible,Romance,CR_FAMILIES,OPENING_TRAITS,effects,FESTIVALS,byPlace';
const labels={
  'city.temple':'寺观','city.eastMarket':'东市','city.westMarket':'西市','city.teahouse':'茶楼',
  door:'住处接帖',private:'轮值场所',privateRest:'轮值场所',visit:'当面拜访',date:'依约会面',child:'皇嗣',parents:'家书',night:'夜话',morning:'次晨',feast:'节宴',caller:'住处来客',opening:'开局',dawn:'旬首',
  stroll:'御花园偶遇',garden:'御花园',polo:'马球场',qushui:'曲水亭',library:'藏书阁',studio:'墨妙斋',courtyard:'庭院',kitchen:'小厨房',home:'住处',
  palaceOffice:'内务府',liugong:'六宫',hospital:'太医院',eastMarket:'东市',westMarket:'西市',temple:'寺庙',teahouse:'茶楼',blackMarket:'黑市',family:'家中'
};
const real={
  'audience.pond':'首名教养中的孩子三至八岁','home.reply':'本身世已收第二封家书',
  'child.moon':'二至四岁','child.shoes':'二至五岁','child.ink':'四至九岁','child.race':'六至十二岁','child.wrong':'八至十五岁','child.tomorrow':'十三岁起',
  'banquet.pepper':'有三至十一岁的在世皇嗣','banquet.moon':'正教养三至十岁的孩子',
  'dawn.recover':'上旬短领且仍可补发','dawn.rank':'上旬晋位且未降位','dawn.expect':'已确诊有孕',
  'night.child':'有在教养的孩子','night.revisit':'有尚未和解的分歧或误会','night.move':'已迁宫','night.autograph':'午后同书花笺',
  'court.departure.1':'在宫满三年且对方仍在后位','court.departure.3':'中宫未孕','caller':'长乐岁安，收到来访帖子'
};
const prop={like:'好感',trust:'信任',silver:'银两',energy:'精力',points:'积分',health:'体质',talent:'才华',fear:'忌惮',heart:'知心',favor:'宠爱',repute:'名声',merit:'功绩',confide:'私谊',look:'外貌'};
const acts={withdrawChallenge:'撤回责问，已立案件照旧',pressChallenge:'保留质疑',oldYardstick:'库吏信任',silkThread:'彩线',moonChild:'孩子依赖',markInquiry:'标记待查',skipInquiry:'暂时搁置',auditSeal:'掌份例核查',abdicate:'交印倒计时'};
const bonds={understanding:'体谅',repair:'和解',dispute:'分歧',same:'照旧'};
const steps={friend:'相熟',confidant:'知己',mutual:'两情相悦',secret:'私约',talk:'交谈',part:'暂别',end:'告别',vow:'约定来日'};
const parts={太后:'太后',秦阿素:'秦阿素',吴巧娘:'吴巧娘',桑宜:'桑宜',静慈师父:'静慈师父',maid:'贴身侍女',consort:'妃嫔',child:'子女',any:'宴上众人',queen:'中宫',ferry:'渡口记账',opera:'教坊旧曲',loom:'织样暗记',rider:'边地骑手',plum:'合香姊妹',herbs:'医家姊妹',ink:'旧京画师',皇帝:'帝'};
function provenance(a,d){
  const r=[d.after&&('承 '+d.after+(d.follow!=null?' 第'+(d.follow+1)+'项':'')+'，隔'+d.delay+'旬'),d.same&&d.after&&'同一人',
    d.from&&'第'+d.from+'旬起',d.until!=null&&'至第'+d.until+'旬',d.months&&d.months.join('、')+'月',
    d.senior,d.minRank&&'位份≥'+d.minRank,d.family!=null&&a.CR_FAMILIES[d.family].k,d.persona!=null&&a.OPENING_TRAITS[d.persona],
    d.bond!=null&&'好感≥'+d.bond,d.trust!=null&&'信任≥'+d.trust,d.below!=null&&'好感＜'+d.below,d.heart!=null&&'知心≥'+d.heart,
    d.temper&&({ambition:'野心',envy:'善妒',honor:'重诺',mercy:'宽和',cold:'薄情',caution:'谨慎'}[d.temper[0]]+'≥'+d.temper[1]),
    d.stageIn?.map(x=>a.Romance.labels[x]).join('或'),(d.date||d.place==='date')&&'须有约',d.venue&&labels[d.venue],d.urgent&&'优先',
    real[d.id]||(d.id.startsWith('challenge.')?'近七个行动旬内曾当面责问对方'+(d.topic?({cloth:'绢料',feast:'宴银',rota:'夜班津贴'}[d.topic])+'，无未读专属答话':'')+'，尚未回应':d.id.startsWith('tip.')?'本案待核，未取证或标记':d.id.startsWith('old.')?'已经相识':'')];
  if(d.id.startsWith('life2.heir.')){const k=Number(d.id.split('.').at(-1));r.push(k<=20?'当前交谈子女3至6岁':k<=40?'当前交谈子女7至11岁':'当前交谈子女12至16岁');if([24,25,28,35,40,43].includes(k))r.push('已请教习')}
  if(d.when)assert(r.at(-1),'缺剧情条件说明 '+d.id);
  return r.filter(Boolean).join('，')||'到场';
}
function outcome(fx){
  const out=[];
  for(const [k,v] of Object.entries(fx)){
    if(k in prop){if(v)out.push(prop[k]+(v>0?'+':'')+v);continue}
    if(['gain','topic','origin'].includes(k))continue;
    const t={act:acts[v],bond:bonds[v],skill:v+'+'+(fx.gain||2),step:steps[v],token:v,goal:v,platonic:'止于知己',
      flag:'记 '+v,discover:'了解身世'}[k];
    assert(t,'意外效果 '+k+'='+v);out.push(t);
  }
  return out.join('、');
}
// 针对每一条注册剧情造出最小相关条件。实际推进、合约与夜话由对应的路线回归另测。
export function fixture(a,d,mask=0){
  const palace={太后王氏:18,太后崔氏:1,太后谢氏:5,太后宋氏:47,太后周氏:22,太后顾氏:4,太后陆氏:6,太后赵氏:8};
  const s=a.beginRun(palace[d.senior]??107,{...example,aim:d.place==='caller'?'an':'tong',family:d.family??0,emperor:d.persona??0});
  const p=s.protagonist;s.turn=Math.min(120,d.until??120);s.time.year+=5;
  s.time.month=d.months?.[0]??5;s.time.xun=d.place==='feast'&&s.time.month===12?'下旬':'上旬';
  s.scene=null;s.energy=80;p.silver=150;s.emperor.intimacy=50;
  if(mask||d.minRank)p.rank='正二品 贵妃';
  const lifeAge=d.id.startsWith('life2.heir.')?Number(d.id.split('.').at(-1)):0;
  const age=lifeAge?(lifeAge<=20?4:lifeAge<=40?9:14):({'child.moon':3,'child.shoes':4,'child.ink':5,'child.race':9,'child.wrong':10,'child.tomorrow':14})[d.id]??5;
  const h={name:'谢知远',id:'test-child',age,mother:p.name,raisedBy:p.name,gender:'皇子',依赖:30};
  if(lifeAge)h.teacher={kind:'letter'};
  s.heirs.unshift(h);
  let id=d.cast;
  if(d.cast==='maid')id=s.maid;
  if(d.cast==='child')id=h.name;
  if(d.cast==='any'||d.cast==='consort'||d.cast in a.Profiles){
    const key={any:'queen',consort:'ferry'}[d.cast]||d.cast;
    id=a.Yearbooks.has(key)?a.annualConsortIntake(s,a.Yearbooks.get(key)):a.consorts().find(k=>s.npcs[k].part===key);
  }
  if(s.npcs[id]){
    if(d.temper){
      id=a.consorts().find(k=>s.npcs[k].motive[d.temper[0]]>=d.temper[1]&&(d.cast==='consort'?s.npcs[k].part!=='queen':s.npcs[k].part===d.cast));
      assert(id);
    }
    s.npcs[id].trust=50;
    s.relationships[id].value=d.below!=null?d.below-2:60;
  }
  if(a.Romance.isId(id)){
    const n=a.Romance.person(s,id);n.stage=d.stageIn?.[0]||'known';n.first={turn:1};n.visits=1;
  }
  if(d.id.startsWith('challenge.')){
    if(d.topic)s.events['challenge.'+s.npcs[id].part]={turn:79,actor:id,choice:0};
    s.disputes.push({key:'r01',a:id,b:'player',topic:d.topic||'cloth',challenge:true,turn:s.turn-1,used:!!mask,truth:false});
  }
  if(d.place==='stroll')s.at='garden';
  if(d.place==='date'){
    s.at=d.venue||'garden';
    s.appointments.push({actor:id,turn:s.turn-1,due:s.turn,place:s.at,status:'kept'});
  }
  if(mask)for(const e of a.Stories.values())for(const x of e.choices)if(x[2]?.flag)s.flags[x[2].flag]=true;
  if(d.after)s.events[d.after]={turn:s.turn-d.delay,choice:d.follow??mask,actor:id};
  s.events['home.0.2']??={turn:1};s.events['audience.favor']??={turn:1,choice:0};
  delete s.events[d.id];
  s.moves=1;s.emperor.memories=[{open:true,type:'分歧',text:'你说「会让。输了只是一场球。」，帝答「朕就知道！谁都不肯跟朕好好打一回。」。'}];
  s.allowance={turn:s.turn-1,shortfall:{name:'绣线',status:'pending'}};
  s.lastPromotion=s.rankProg.rankChangedTurn=s.turn-1;
  if(d.id==='dawn.expect')s.pregnancy={confirmed:true};
  if(d.id.startsWith('tip.'))s.cases.push({view:{id:'a1',status:'待核',topic:d.id.slice(4),proof:[],notes:[{text:'听说有人来问过当值的事。'}]}});
  return {s,id};
}

function rows(a){
  const out=[],chains=new Map(),scripts=new Set();
  let choices=0,exercised=0;
  for(const d of a.Stories.values()){
    try{
      assert(labels[d.place]&&a.byPlace.get(d.place).includes(d));
      assert(/^[\w.-]+$/.test(d.id)&&d.title&&d.choices.length>=2);
      assert(d.cool>=0&&d.weight>0&&d.delay>=1);
      const cast=parts[d.cast]||a.Yearbooks.get(d.cast)?.house||a.Romance.cast[d.cast]?.rank;
      assert(cast);
      const ancestors=new Set();
      for(let x=d;x.after;){
        assert(!ancestors.has(x.id),'前置循环');ancestors.add(x.id);
        x=a.Stories.get(x.after);assert(x,'缺前置');
      }
      if(d.chain){
        const list=chains.get(d.chain)||[];assert(!list.includes(d.stage));list.push(d.stage);chains.set(d.chain,list);
        if(d.stage>1)assert(d.after&&a.Stories.get(d.after).stage===d.stage-1);
      }
      assert(d.choices.some(([, ,f,t])=>!t&&!(f.silver<0||f.energy<0||f.points<0)),'没有免付费选项');
      let notes=[];
      for(const mask of [0,1]){
        for(const [i,[label,reply,fx]] of d.choices.entries()){
          const {s,id}=fixture(a,d,mask);
          if(d.after){
            const before=s.events[d.after];delete s.events[d.after];assert(!a.eligible(d,s,id));
            s.events[d.after]={...before,turn:s.turn};assert(!a.eligible(d,s,id));
            if(d.same){s.events[d.after]={...before,actor:'其他人'};assert(!a.eligible(d,s,id))}
            if(d.follow!=null){s.events[d.after]={...before,choice:1-d.follow};assert(!a.eligible(d,s,id))}
            s.events[d.after]=before;
          }
          if(d.id.startsWith('challenge.')){
            const x=s.disputes.at(-1);
            for(const patch of [{a:'无关'},{b:'无关'},{challenge:false},{answer:'press'},{turn:s.turn},{turn:s.turn-8},...(d.topic?[{topic:d.topic==='rota'?'cloth':'rota'}]:[])]){
              s.disputes[s.disputes.length-1]={...x,...patch};
              assert(!a.eligible(d,s,id));
            }
            s.disputes[s.disputes.length-1]=x;
          }
          if(d.senior){
            const old=s.world.dowager;s.world.dowager=null;
            assert(!a.eligible(d,s,id));s.world.dowager={...old,title:'太后他氏'};
            assert(!a.eligible(d,s,id));s.world.dowager=old;
          }
          if(d.persona!=null){
            s.emperorType=(d.persona+1)%10;assert(!a.eligible(d,s,id));s.emperorType=d.persona;
          }
          if(d.place==='stroll'){
            s.at='liugong';assert(!a.eligible(d,s,id));s.at='garden';
            if(d.echoes)assert(!/[{}]|undefined|[|]/.test(a.word(d.echoes[i],id)));
          }
          if(d.place==='date'){
            const date=s.appointments[0],place=s.at;
            for(const status of ['booked','missed','broken']){
              date.status=status;assert(!a.eligible(d,s,id),status);
            }
            date.status='kept';date.due++;assert(!a.eligible(d,s,id));date.due--;
            date.actor='别的人';assert(!a.eligible(d,s,id));date.actor=id;
            s.at=place==='garden'?'home':'garden';assert(!a.eligible(d,s,id));
            if(d.venue){
              date.place=s.at;assert(!a.eligible(d,s,id));date.place=place;
            }
            s.at=place;
            if(d.echoes){
              assert.equal(d.echoes.length,d.choices.length);
              assert(!/[{}]|undefined|[|]/.test(a.word(d.echoes[i],id)));
            }
          }
          if(d.temper){
            const [key,threshold]=d.temper,t=s.npcs[id].motive,kept=t[key];
            t[key]=threshold-1;assert(!a.eligible(d,s,id));t[key]=kept;
          }
          if(d.family!=null){
            s.familyId=(d.family+1)%6;assert(!a.eligible(d,s,id));s.familyId=d.family;
          }
          if(d.minRank){const kept=s.protagonist.rank;s.protagonist.rank='从九品 官女子';assert(!a.eligible(d,s,id));s.protagonist.rank=kept}
          assert(a.eligible(d,s,id),'正例未触发 '+id);
          assert(!fx.act||a.effects.has(fx.act));
          assert(!fx.skill||a.SKILL_POOL.includes(fx.skill));
          const mode=a.Romance.isId(id)?'romance':'event';
          a.present(d,mode,id,{appointment:!!d.date});
          const moving=s.scene.lines.map(l=>l.text).join(' ');
          if(!mask&&!i){
            const signature=moving.replaceAll(id,'人物').replaceAll(s.protagonist.name,'姓名');
            assert(!scripts.has(signature),'开场全文重复');scripts.add(signature);
          }
          while(s.scene.step==='reading')a.dispatch('page',[]);
          const shown=a.shownOptions();
          assert.equal(shown.length,d.choices.length);
          assert.equal(new Set(shown.map(e=>e.text)).size,shown.length);
          assert.equal(shown[i].text,a.word(label,id));
          assert(!Object.hasOwn(shown[i],'fx'));
          if(!mask){
            notes.push((i+1)+'. '+label+' → '+outcome(fx));choices++;
          }
          const wallet=s.protagonist.silver;
          a.dispatch('choose',[i]);
          assert.equal(s.scene.step,'reply');
          assert(s.scene.lines.length);
          assert.equal(s.events[d.id].choice,i);
          assert(!a.eligible(d,s,id),'未冷却');
          assert.equal(s.protagonist.silver,wallet+(fx.silver||0));
          if(d.id.startsWith('challenge.')){
            const x=s.disputes.at(-1),truce=fx.act==='withdrawChallenge';
            assert.equal(x.answer,truce?'withdraw':'press');
            assert.equal(x.used,truce||!!mask);
          }
          if(fx.flag)assert(s.flags[fx.flag]);
          if(fx.token)assert(s.inventory.some(o=>o.name===fx.token));
          const text=[moving,...shown.map(x=>x.text),...s.scene.lines.map(l=>l.text)].join('');
          assert(!/undefined|null|NaN|[{}]|\\bChatGPT\\b/.test(text),text);
          assert.throws(()=>a.dispatch('choose',[i]));
          exercised++;
        }
      }
      out.push('| '+[d.id,d.chain?d.chain+' · '+d.stage+' '+d.title:d.title,d.group,labels[d.place],cast,provenance(a,d),d.weight+' / '+(d.cool||'一次'),notes.join('<br>')].join(' | ')+' |');
    }catch(e){throw new Error(d.id+' '+e.message,{cause:e})}
  }
  assert(chains.size>=12&&a.Stories.size>=150);
  for(const [chain,stages] of chains){
    assert(stages.length>=2,chain);
    assert.deepEqual(stages.sort(),stages.map((x,i)=>i+1));
  }
  const summary={events:scripts.size,choices,chains:chains.size,exercised};
  const doc=['# 《红墙序》手写事件清单','',
    '共 '+scripts.size+' 个事件，'+choices+' 个回应，'+chains.size+' 组至少间隔一旬的章节。仅计入独立注册且有选择和回应的故事。循环闲谈、信件回音、游戏评价、程序结算和暗流的实例另计。',
    '','下表含剧透。权重是同场候选的相对值，拜访已当面责问的人会优先选取符合条件的回话，初见优先，有前置的续篇乘四。冷却按行动旬计。结果是基础变化，实际数值还会受体质上限、长赐、快进或履约条件影响。每项的具体对白在 `hongqiangxu/js/story/`。','',
    '| 编号 | 剧情 | 类别 | 场合 | 主体 | 另需满足 | 权重 / 冷却 | 意图与基础结果 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',...out,''].join('\n');
  return {doc,summary};
}
export function eventTest(write=false){
  const a=sandbox(extra),{doc,summary}=rows(a);
  const path=new URL('../../docs/红墙序事件清单.md',import.meta.url);
  if(write)writeFileSync(path,doc);
  else assert(readFileSync(path,'utf8')===doc,'请重新生成清单');
  return summary;
}
if(direct(import.meta.url))console.log(eventTest(process.argv.includes('--write')));
