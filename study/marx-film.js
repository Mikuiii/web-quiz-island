function marxFilm(id,p,{txt,rect,line,dot,clamp,ease}){
 const at=(a,b)=>ease((p-a)/(b-a));
 const ink='var(--ink)',dim='var(--secondary)',teal='var(--teal)',navy='#113841';
 const blue='#bed5ff',green='#90e3d0',gold='#ffda8b';
 const block=(x,y,w,h,color,words,size=15)=>rect(x,y,w,h,color,6)+txt(x+w/2,y+h/2+5,words,size,navy,700);
 const bracket=(x1,x2,y)=>line(x1,y-6,x1,y,dim)+line(x1,y,x2,y,dim)+line(x2,y,x2,y-6,dim);
 const reveal=(a,body)=>`<g opacity="${a}" transform="translate(0 ${5*(1-a)})">${body}</g>`;
 let art='';
 if(id===73){
   const cross=at(.11,.28),drop=at(.29,.48),join=at(.53,.78);
   art+=txt(180,21,'商品价值 = 旧价值 + 新价值',15);
   const y=43+drop*46;
   art+=block(12,y,96,39,blue,'c 旧价值');
   art+=line(17,y+20,17+86*cross,y+20,'#bd4737',3);
   const left=128-join*6,right=249-join*10;
   art+=block(left,43,94,39,green,'v 劳动力价值',14)+block(right,43,96,39,gold,'m 剩余价值',14);
   art+=txt((left+94+right)/2,69,'+',19)+reveal(1-drop,txt(118,69,'+',18));
   art+=reveal(drop,txt(60,150,'从原料等转入',13,dim));
   art+=reveal(join,bracket(left,left+(right+96-left)*join,99));
   return art+reveal(at(.71,.88),txt(228,134,'新创造的价值 = v + m',16,teal,750));
 }
 if(id===74){
   art+=txt(180,22,'例：一天劳动 8 小时',16);
   const u=8*clamp((p-.06)/.57);
   for(let i=0;i<8;i++){
     const x=17+41*i,k=ease(u-i);
     art+=rect(x,40,38,34,'var(--rule)',4)+rect(x,40,38*k,34,i<4?green:gold,4);
     art+=reveal(k,txt(x+19,62,i+1,15,navy));
   }
   art+=line(17,34,17+40.6*u,34,teal)+dot(17+40.6*u,34,4,teal);
   art+=txt(98,96,'必要劳动 4 小时',14)+txt(262,96,'剩余劳动 4 小时',14);
   art+=reveal(at(.58,.7),txt(180,124,'剩余价值率 = 剩余劳动时间 ÷ 必要劳动时间',14,dim));
   return art+reveal(at(.71,.86),txt(180,151,'4 ÷ 4 × 100% = 100%',18,teal,750));
 }
 if(id===83){
   const a=at(.18,.41),b=at(.44,.65),c=at(.68,.87);
   art+=txt(180,21,'平均利润只计入一次',16);
   art+=block(17,39,176,39,blue,'成本 100');
   art+=reveal(a,block(198,39,78,39,green,'平均 20',14));
   art+=reveal(b,block(281,39,62,39,gold,'额外 10',14));
   art+=reveal(b,bracket(198,198+145*b,89)+txt(270,109,'垄断利润 30',14));
   art+=reveal(c,txt(180,136,'100 + 20 + 10 = 100 + 30 = 130',16,teal,700));
   return art+reveal(at(.81,.97),txt(180,157,'题库 D 成立的前提是末项仅指超额部分',13,dim));
 }
 if(id===132){
   art+=txt(180,21,'每个方块代表 20 单位资本',15);
   const more=at(.47,.76);
   for(let j=0;j<2;j++){
     art+=txt(12,58+j*47,j?'可变资本 v':'不变资本 c',14,ink,600,'start');
     for(let i=0;i<(j?1:4);i++){
       const f=i===3?more:at(.015+i*.075,.13+i*.075);
       art+=rect(109+i*46,36+j*47,42,32,'var(--rule)',5)+rect(109+i*46,36+j*47,42*f,32,j?gold:blue,5);
       art+=reveal(f,txt(130+i*46,57+j*47,'20',14,navy));
     }
     art+=reveal(at(.2,.31),txt(322,58+j*47,j?20:60+Math.round(more*20),16,teal,700));
   }
   return art+reveal(at(.27,.4),txt(89,149,'60 : 20 = 3 : 1',16))+reveal(more,txt(180,149,'→',19)+txt(268,149,'80 : 20 = 4 : 1',16,teal,700));
 }
 if(id===296){
   art+=txt(180,21,'同样是 12 个月，能周转几次？',16);
   const month=12*clamp((p-.07)/.67);
   for(let j=0;j<2;j++){
     const unit=j?6:3,y=42+j*47;
     art+=txt(46,y+19,unit+' 个月',14);
     for(let i=0;i<12/unit;i++){
       const x=86+unit*i*18,w=unit*18-4;
       art+=rect(x,y,w,28,'var(--rule)',4)+rect(x,y,w*clamp(month/unit-i),28,j?blue:green,4);
       art+=reveal(ease((month-(i+1)*unit+1)*1.5),txt(x+w/2,y+19,i+1,14,navy));
     }
     art+=txt(326,y+19,Math.floor(month/unit)+' 次',14);
   }
   art+=line(86+18*month,35,86+18*month,126,teal,2);
   return art+reveal(at(.71,.9),txt(180,151,'每次用时越短，一年周转的次数越多',15,teal,700));
 }
 return '';
}
