function marxFilm(id,p,{txt,rect,line,clamp,ease,fade,trace,focus,explain}){
 const at=(a,b)=>ease((p-a)/(b-a));
 const ink='var(--ink)',dim='var(--secondary)',teal='var(--teal)',navy='#113841';
 const blue='#bed5ff',green='#90e3d0',gold='#ffda8b';
 const block=(x,y,w,h,color,words,size=15)=>rect(x,y,w,h,color,6)+txt(x+w/2,y+h/2+5,words,size,navy,700);
 const bracket=(x1,x2,y)=>line(x1,y-6,x1,y,dim)+line(x1,y,x2,y,dim)+line(x2,y,x2,y-6,dim);
 const reveal=(a,body)=>`<g opacity="${a}" transform="translate(0 ${5*(1-a)})">${body}</g>`;
 let art='';
 if(id===73){
   const transfer=at(.06,.29), wages=at(.31,.54), surplus=at(.55,.77);
   explain(p<.31?'*c* 随原料等转入产品，属于原来就有的价值。':
     p<.55?'工人的劳动先补偿劳动力价值，记作 *v*。':
     p<.8?'超过必要劳动时间的部分又创造了 *m*。':'题目问*新创造*，把右边两部分合在一起。');
   art+=txt(180,19,'商品价值',16);
   art+=rect(10,28,340,43,'var(--rule)',6);
   const pieces=[
     [12,94,blue,'c 旧价值',transfer],
     [108,123,green,'v 劳动力价值',wages],
     [233,115,gold,'m 剩余价值',surplus]
   ];
   for(const [x,w,fill,label,f] of pieces){
     art+=block(x,30,w,39,fill,label,14);
     const mid=x+w/2;
     art+=fade(f,trace(mid,70,mid,98,f,x===12?dim:teal,1.8));
     art+=fade(f,rect(x,101,w*f,9,fill,3));
   }
   art+=reveal(transfer,txt(59,136,'转移价值',14,dim));
   art+=reveal(wages,txt(169,136,'v',19,teal,700));
   art+=reveal(surplus,txt(229,136,'+',17)+txt(290,136,'m',19,teal,700));
   art+=reveal(at(.76,.88),bracket(108,348,117));
   return art+reveal(at(.82,.95),txt(229,159,'工人新创造的价值',15,teal,700));
 }
 if(id===74){
   explain(p<.35?'先看绿色的 *4 小时*，它补偿劳动力价值。':
     p<.64?'橙色也是 4 小时，创造*剩余价值*。':p<.82?
     '用橙色除以绿色，分母取*必要劳动时间*。':'这个比率反映资本家对工人的*剥削程度*。');
   art+=txt(180,22,'例：一天劳动 8 小时',16);
   const u=8*clamp((p-.06)/.57);
   for(let i=0;i<8;i++){
     const x=17+41*i,k=ease(u-i);
     art+=rect(x,40,38,34,'var(--rule)',4)+rect(x,40,38*k,34,i<4?green:gold,4);
     art+=reveal(k,txt(x+19,62,i+1,15,navy));
   }
   art+=trace(17,34,342,34,u/8);
   art+=fade(at(.27,.37),line(179.5,37,179.5,78,dim,1.5));
   art+=fade(at(.64,.76),trace(183,79,341,79,at(.64,.76),'#c87e23',2));
   art+=fade(at(.76,.89),trace(17,79,174,79,at(.76,.89),teal,2));
   art+=txt(98,96,'必要劳动 4 小时',14)+txt(262,96,'剩余劳动 4 小时',14);
   art+=reveal(at(.58,.7),txt(180,124,'剩余价值率 = 剩余劳动时间 ÷ 必要劳动时间',14,dim));
   return art+reveal(at(.71,.86),txt(180,151,'m′ = m / v = 4 ÷ 4 × 100% = 100%',16,teal,750));
 }
 if(id===83){
   const a=at(.18,.41),b=at(.44,.65),c=at(.68,.87);
   explain(p<.18?'用成本为 *100* 的商品举例。':p<.44?'先加通常能获得的*平均利润 20*。':
      p<.68?'再加额外 10，合起来的 *30* 已含平均利润。':
      '按通常定义，成本加垄断利润就够了，对应 *C*。');
   art+=txt(180,21,'例：平均利润只计入一次',16);
   art+=block(17,39,164,39,blue,'成本 100');
   const x=194-11*c;
   art+=reveal(a,block(x,39,77,39,green,'平均 20',14));
   art+=reveal(b,block(285-23*c,39,58,39,gold,'额外 10',14));
   art+=fade(c,focus(x-2,36,142,45));
   art+=reveal(b,bracket(x,x+(149-12*c)*b,89)+txt(x+69,109,'垄断利润 30',14));
   art+=reveal(c,txt(180,136,'100 + 20 + 10 = 100 + 30 = 130',16,teal,700));
   return art+reveal(at(.81,.97),txt(180,157,'题库 D 成立的前提是末项仅指超额部分',13,dim));
 }
 if(id===132){
   art+=txt(180,21,'每个方块代表 20 单位资本',15);
   const more=at(.47,.76);
   explain(p<.25?'蓝色是 *c*，橙色是 *v*，先数各有几格。':p<.47?
     '用 v 的一格作单位，c 有 *3 格*。':p<.78?'保持 v 为 20，再给 c 增加 *20*。':
     'c 相对于 v 的比例从 3 升到 4，*资本有机构成提高*。');
   for(let j=0;j<2;j++){
     art+=txt(12,58+j*47,j?'可变资本 v':'不变资本 c',14,ink,600,'start');
     for(let i=0;i<(j?1:4);i++){
       const f=i===3?more:at(.015+i*.075,.13+i*.075);
       const x=109+i*46,y=36+j*47;
       art+=rect(x,y,42,32,'var(--rule)',5);
       if(i===3){
         const rise=(1-f)*47;
         art+=fade(f,block(x,y+rise,42,32,blue,'20',14));
       }else{
         art+=rect(x,y,42*f,32,j?gold:blue,5);
         art+=reveal(f,txt(x+21,y+21,'20',14,navy));
       }
     }
     art+=reveal(at(.2,.31),txt(322,58+j*47,j?20:60+Math.round(more*20),16,teal,700));
   }
   art+=fade(at(.2,.35),bracket(109,243+46*more,76));
   return art+reveal(at(.27,.4),txt(89,149,'60 : 20 = 3 : 1',16))+reveal(more,txt(180,149,'→',19)+txt(268,149,'80 : 20 = 4 : 1',16,teal,700));
 }
 if(id===296){
   const month=12*clamp((p-.035)/.72);
   const complete=duration=>Math.floor((month+.00001)/duration);
   const ratio=at(.78,.95);
   explain(month<3?'上下两行用*同一把时间尺*，每格是一轮。':month<6?
      '到第 3 个月，上排完成 1 轮，下排只走了一半。':month<12?
      '时间越短，一年内能周转的*次数越多*。':p<.86?
      '12 个月除以每轮月数，上排 4 次，下排 2 次。':
      '还要看*构成*，固定资本分次转移，流动资本一次收回。');
   art+=txt(180,20,'已过 '+Math.floor(month)+' 个月',16);
   for(let i=0;i<=12;i++){
     const x=86+18*i;
     art+=line(x,32,x,i%3===0?39:35,dim,1);
   }
   for(let j=0;j<2;j++){
     const unit=j?6:3,y=42+j*47;
     art+=txt(46,y+19,unit+' 个月',14);
     for(let i=0;i<12/unit;i++){
       const x=86+unit*i*18,w=unit*18-4;
       art+=rect(x,y,w,28,'var(--rule)',4)+rect(x,y,w*clamp(month/unit-i),28,j?blue:green,4);
       art+=reveal(ease((month-(i+1)*unit+1)*1.5),txt(x+w/2,y+19,i+1,14,navy));
     }
     art+=txt(326,y+19,complete(unit)+' 次',14);
   }
   art+=line(86+18*month,32,86+18*month,123,teal,2);
   art+=fade(ratio,focus(303,39,47,81));
   return art+reveal(at(.22,.32),txt(180,150,'周转次数 = 12 ÷ 每轮月数',16,teal,700));
 }
 return '';
}
