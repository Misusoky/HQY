'use strict';
effects.set('withdrawChallenge',(s,id)=>settleChallenge(s,id,'withdraw'));
effects.set('pressChallenge',(s,id)=>settleChallenge(s,id,'press'));
// 只有玩家当面责问过，才会听到以下答话。来客可主动另选有前因的章节。
function secondThought(key,title,script,choices,topic){
  tale('challenge.'+key,title,'visit',topic?'consort':key,script,choices,{
    group:'暗流',weight:20,urgent:true,topic,
    when(s,id){
      const x=latestChallenge(s,id);
      if(!x||!inCourt(id,s))return false;
      if(!topic)return true;
      const own='challenge.'+s.npcs[id].part;
      return x.topic===topic&&(!Stories.has(own)||s.events[own]?.actor===id);
    }
  });
}
secondThought('queen','中宫的那一份',
 '上回你说本宫独占了{争物}。你是嫌中宫照例分得多，还是疑心本宫拿了旁人的份？|头一件，本宫可以同你商量。后一件，你得把少领的人指出来。',
 [['承认自己只是不服分法，收回那句话','不服就说不服。下回若还是照原来的分法，你也可以来问本宫。',{like:3,trust:3,act:'withdrawChallenge'}],
  ['坚持要查中宫名下的用度','好。若有人问起是谁要查，本宫照实说。',{like:-2,trust:-2,act:'pressChallenge'}]]);
secondThought('ferry','两边的数目',
 '说起{争物}，{您}是怎么算出{我}独占的？|在渡口收钱，一船人各说各的数，船家得问清谁跟谁是一起付的。咱们哪回一起对过账？',
 [['把自己的算法写给她看，划掉没有根据的那一笔','*你们各自算了一回。你把疑心她独占的那一笔划了去。|隔着一条河喊价，总比不上过了河，坐在一处算得明白。',{energy:-5,like:4,trust:3,skill:'棋',gain:1,act:'withdrawChallenge'}],
  ['只说自己还要去问经手人','要问就从头问起。别得了一句合心意的，便不肯再往下听。',{trust:-3,act:'pressChallenge'}]]);
secondThought('opera','听得见的人',
 '上回{您}说{我}独占{争物}，在门边听，怕是只听得清那一句。|倘若今日要赔不是，劳{您}也用那样大的声音。',
 [['当着门边宫人的面说是自己多疑','*你请门边的人进来，把话说了一遍。|好了，里外都听清了。这回可别又说{我}爱叫人看热闹。',{like:4,trust:2,fear:1,act:'withdrawChallenge'}],
  ['请她关门，私下说自己收回指责','当着别人，倒叫{我}怎么说？罢了，两个人听清也比没人听清好。',{like:1,act:'withdrawChallenge'}],
  ['让她听清，自己并没有改口','听清了。{我}在台上听得见最后一排有人咳嗽，何况离得这样近。',{like:-4,trust:-2,act:'pressChallenge'}]]);
secondThought('herbs','问诊的规矩',
 '替人问病，听见一句头痛，总还得问问哪里痛，痛了几日。|说{我}独占{争物}的那天，{您}怎么连一句都没问？',
 [['请她从头讲，听完再为先前的冒失赔罪','*你听她讲完自己经手的事，收回那句指责。|{我}说的也只是一面。还有想不明白的地方，尽管再问。',{energy:-5,like:4,trust:4,act:'withdrawChallenge'}],
  ['让她明白自己还存着疑心','那就先把{我}说的记下。往后有了别的说法，拿两边的话对一对。',{trust:-2,act:'pressChallenge'}]]);
secondThought('loom','拆掉的针脚',
 '一块布上落错一针，拆了就成。要是整行缝到底，两层料子都扎坏了。|{争物}的事，{您}还打算往下说么？',
 [['答应到此为止，先把话收回来','那{我}也不拿这事问旁人了。往后若还听见这话，{我}来找{您}。',{like:2,trust:4,act:'withdrawChallenge'}],
  ['先问她是不是怕自己往下查','{我}怕的是人人都来问，问过了，回去还是照原样说。',{like:-3,trust:-1,act:'pressChallenge'}]]);
secondThought('rider','把话说完',
 '上次说{我}独占{争物}，{我}回去越想越气。|要是在球场，谁抢了球，大家都看得见。{您}可亲眼见{我}拿过别人的东西？',
 [['承认没有亲眼见过，给她赔礼','好。那{我}也把话说完。那日{我}气得想把{您}撵出去，今日倒愿意留{您}坐坐。',{like:4,trust:2,act:'withdrawChallenge'}],
  ['坚持等见到原单才肯罢休','那就去找原单。今日咱们谁也别劝谁。',{like:-5,trust:-2,act:'pressChallenge'}]]);
secondThought('ink','纸上两栏',
 '*她在一张纸上写下「见过」和「猜的」，把笔交给你。|{我}独占{争物}这句话，{您}想往哪边写？',
 [['写在「猜的」一栏，落款后留给她','*你署上自己的名字，把纸交给她。|这张纸{我}收着了。字写得好不好，{我}今日不挑。',{like:3,trust:4,skill:'书',gain:1,act:'withdrawChallenge'}],
  ['添一栏「等候查问」，把疑处写在里面','*她把那一栏裁下来还给你。|带去问吧。问明白了，也让{我}听听。',{trust:-2,act:'pressChallenge'}]]);
secondThought('plum','隔帘的人',
 '今日{我}把帘子都卷起来了。{您}瞧瞧，后头一个人也没有。|上回怪{我}独占{争物}，是说给{我}听，还是盼着还有旁人听见？',
 [['告诉她自己当时只想激她，愿意赔礼','想叫{我}说句气话？那倒容易。下回只说{我}调的香呛人就成了。',{like:3,trust:1,act:'withdrawChallenge'}],
  ['告诉她自己盼着有人能出来作证','那{我}还是把帘子放下来吧。有人肯作证，总会自己出来。',{like:-2,trust:-4,act:'pressChallenge'}]]);
secondThought('cloth','绢料的去处',
 '还在为那回的绢料生气么？{您}是担心衣料不够用，还是一定要{我}认下独占的事？',
 [['承认只是担心不够用，不再怪她','往后缺料，咱们各自去问库房。谁也别替对方做主。',{like:2,trust:2,act:'withdrawChallenge'}],
  ['坚持请库房把领用的数目分开记','好。各人领的各人认，别拿旁人的数目来问{我}。',{trust:-2,act:'pressChallenge'}]],'cloth');
secondThought('rota','当值的辛苦',
 '说到夜班津贴，{我}倒想问问，若有人当值当到一半病了，临时找来替班的人该领多少？',
 [['提议按更次分给两人，收回独占的指责','按更次算，谁也不白忙。{您}上回要是这样说就好了。',{like:3,trust:2,act:'withdrawChallenge'}],
  ['说换班也得有据可查，自己仍信不过她','换班要留字据才算数。说{我}独占津贴，怎么一句话就算数了？',{like:-3,trust:-1,act:'pressChallenge'}]],'rota');
secondThought('feast','撤席以后',
 '一席酒罢，收拾桌椅、送还器皿也要花钱。上回{您}说{我}独占宴银，可把这些也算进去了？',
 [['和她重估收尾的用度，不再说她独占','*你和她把撤席的活计逐件列了出来。|还有归还灯笼的车钱。说来也怪，点起灯来人人看得见，熄了灯就没人记得了。',{energy:-5,trust:3,like:3,act:'withdrawChallenge'}],
  ['仍有疑问，请她也留下散席之后的收条','好。连收拾碎瓷片的人，{我}也请他留个名。',{trust:-2,act:'pressChallenge'}]],'feast');
