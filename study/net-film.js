function networkFilm(id, clock, tools) {
  const {txt,rect,line,dot,arrow,clamp,ease,lerp,trace,focus,fade,explain} = tools;
  const fg='var(--ink)', muted='var(--secondary)', rail='var(--muted)', ink='#123d45';
  const mint='#98e5d8', blue='#c8dbff', gold='#ffda8c', red='#ffafa3', gray='#dce6eb', active='#159688';
  const p=clamp(clock/.93), part=(a,b)=>clamp((p-a)/(b-a));
  const each=(n,f)=>{for(let i=0;i<n;i++)f(i)};
  const bin=(v,n=8)=>v.toString(2).padStart(n,'0');
  let out='';
  const label=(x,y,v,size=15,c=fg,w=600)=>{out+=txt(x,y,v,size,c,w)};
  const title=v=>label(180,22,v,17);
  const foot=v=>label(180,155,v,17);
  const box=(x,y,w,h,c,r=5)=>{out+=rect(x,y,w,h,c,r)};
  const tag=(x,y,w,v,c=mint,size=15,h=28)=>{
    box(x-w/2,y-h/2,w,h,c);
    label(x,y+size*.35,v,size,ink,700);
  };
  const seg=(x,y,X,Y,c=rail,w=2)=>{out+=line(x,y,X,Y,c,w)};
  const point=(x,y,r=5,c=active)=>{out+=dot(x,y,r,c)};
  const fly=(x,y,X,Y,f,c=gold,r=6)=>{
    seg(x,y,X,Y);
    const move=ease(f);
    out+=trace(x,y,X,Y,move,active,3);
    point(lerp(x,X,move),lerp(y,Y,move),r,c);
  };
  const mark=(x,y,w,h,t=1,color='var(--teal)')=>{
    out+=fade(t,focus(x,y,w,h,color,4));
  };
  if(id===219){
    // The split advances one bit per doubling. Retain the powers of two as a trail.
    const borrowed=7*part(.05,.57);
    const completed=Math.min(7,Math.floor(borrowed+.22));
    const prefix=16+completed, hosts=32-prefix;
    const x=i=>12+10.5*i;
    label(12+83,19,'原网络 16 位',15);
    label(262,19,'借 '+completed+' 位 → '+2**completed+' 个子网',14);
    each(32,i=>{
      const left=x(i), height=25;
      box(left,27,9,height,i<16?mint:blue,2);
      if(i>=16&&i<23){
        const amount=ease(borrowed-(i-16));
        if(amount)box(left,27+height*(1-amount),9,height*amount,gold,2);
      }
    });
    const edge=x(16+Math.floor(borrowed)+ease(borrowed%1))-.7;
    seg(edge,24,edge,56,active,2);
    point(edge,56,3.2);
    if(borrowed)seg(x(16),23,edge,23,'#cc8423',2);
    label(87,74,'新前缀 /'+prefix,15);
    label(259,74,'主机位 32 − '+prefix+' = '+hosts,15);
    each(8,i=>{
      const X=26+44*i;
      if(i>0)seg(X-27,96,X-16,96,completed>=i?active:rail,1.4);
      tag(X,96,34,2**i,i<completed?mint:i===completed?gold:gray,14,22);
    });
    const grow=ease(part(.58,.75)), removeA=ease(part(.77,.86)), removeB=ease(part(.86,.95));
    if(grow){
      box(12,115,336*grow,20,mint,4);
      if(removeA)box(12,115,16*removeA,20,red,3);
      if(removeB)box(348-16*removeB,115,16*removeB,20,red,3);
      if(grow>.57)label(180,130,'2⁹ = 512 个地址',14,ink);
    }
    if(grow===1)foot(removeB===1?'512 − 2 = 510 个可用地址':removeA>.5?'512 − 1 = 511':'每个子网共有 512 个地址');
    else if(!grow)label(180,139,'1 个子网开始，每借 1 位翻倍',15,muted);
    explain(p<.18?'目标是 *128 个子网*，先从主机位借。':p<.57?
      '橙色是借走的位，对照下面的*翻倍序列*。':p<.76?
      '到 128 停下。还剩 *9 位* 可以编主机地址。':p<.86?
      '先去掉首地址，它表示*网络本身*。':'再去掉末尾的*广播地址*，剩下的才能分配。');
  }else if(id===8){
    // All lengths are to scale. The payload stays fixed while the enclosing
    // headers dock at its left edge and the Ethernet trailer docks at its right.
    const unit=1.31, left=73, right=left+200*unit;
    const fields=[
      ['UDP 8 B',8,left-8*unit,202,gold,.06,.21],
      ['IP 20 B',20,left-28*unit,116,blue,.245,.395],
      ['帧头 14 B',14,left-42*unit,39,'#ceb9fa',.43,.58],
      ['帧尾 4 B',4,right,316,red,.605,.735]
    ];
    box(left,52,200*unit,39,mint,4);
    label((left+right)/2,78,'应用数据 200 B',17,ink,750);
    let sum=200,x0=left,x1=right;
    tag(39,122,57,'200',mint,16,24);
    for(const [j,[name,n,x,anchor,color,begin,end]] of fields.entries()){
      const v=ease(part(begin,end)),w=n*unit;
      const center=x+w/2, X=x>=right?x:x+w*(1-v);
      if(v>0){
        const cx=X+w*v/2;
        const from=anchor===39?center:anchor;
        const colour=anchor===39?'#9770d3':anchor===116?'#688ec8':anchor===202?'#d59630':'#d16f60';
        out+=`<g opacity="${Math.min(1,v*3)}">`;
        box(anchor-37,6,74,25,color,6);
        label(anchor,23,name,14,ink,650);
        out+=trace(from,31,cx,48,v,colour,1.5);
        box(X,52,w*v,39,color,1.7);
        out+='</g>';
        x0=Math.min(x0,X);x1=Math.max(x1,X+w*v);
      }
      if(v>.86){
        const cellX=102+49*j;
        label(cellX-25,127,'+',15,muted);
        const y=122-38*(1-v);
        tag(cellX,y,34,n,color,15,24);
        sum+=n;
      }
    }
    seg(x0,96,x0,101,rail,1.35);seg(x0,101,x1,101,rail,1.35);seg(x1,101,x1,96,rail,1.35);
    label(277,127,'=',16,muted);
    label(319,127,sum+' B',16,fg,750);
    const show=ease(part(.75,.9));
    if(show>0){
      mark(left,52,200*unit,39,show);
      out+=fade(show,txt(180,157,'传输效率 = 200 ÷ 246 ≈ 81.3%',17,'var(--teal)',750));
    }else label(180,156,'有效数据始终是 200 B',14,muted);
    explain(p<.06?'先认准绿色的 *200 B*，它是分子。':p<.24?'UDP 在左边加 *8 B*，总长变为 208 B。':
      p<.43?'固定长度的 IPv4 首部再加 *20 B*。':p<.605?'以太网帧头有 *14 B*，仍从左侧加。':
      p<.75?'右边再加 *4 B 帧尾*，忽略前导码。':'分子只取绿色部分，分母用*整个帧长*。');
  }else if(id===208||id===222){
    const pair=id===222,fill=part(0,.38),send=part(.38,.72),deduct=part(.72,1);
    explain(p<.38?'两位可以写成 *00、01、10、11*。':p<.72?
      (pair?'接口 A、B 各要*一个可用地址*。':'从 .3 发出的广播到达 *.1 和 .2*。'):
      pair?'首尾必须预留，所以传统子网需要 *4 个地址*。':'首尾两个地址都不能分给主机，剩 *2 台*。');
    title(pair?'两个接口，各要一个地址':'192.168.4.0/30   留 2 位主机号');
    const pos=i=>54+i*84;
    if(pair)fly(pos(1),47,pos(2),47,send);
    else each(2,i=>fly(pos(3),44,pos(1+i),62,send));
    each(4,i=>{
      const x=pos(i), end=i===0||i===3, f=clamp(4*fill-i);
      const drop=end?ease(clamp(2*deduct-(i?1:0))):0;
      box(x-34,63+8*drop,68,46,gray);
      if(f)box(x-34,63+8*drop,68*f,46,end?(drop?red:gold):mint);
      label(x,82+8*drop,bin(i,2),16,ink);
      label(x,101+8*drop,pair?['网络','接口 A','接口 B','广播'][i]:'.'+i,15,ink);
      if(!pair)label(x,133,end?(i?'广播':'网络'):'主机',14);
    });
    seg(20,54,20+320*fill,54,active,3);
    mark(102,60,156,52,ease(deduct));
    foot(pair?(fill<1?'2 个接口 ＋ 2 个保留地址':send<1?'4 个地址，需要 2 位':'32 − 2 = 30，前缀 /30'):
      fill<1?'2² = 4 个地址':send<1?'末尾 .3 向两台主机广播':deduct<.5?'去掉 .0 网络地址':'4 − 2 = 2 台主机');
  }else if(id===240){
    const a=part(0,.33), b=part(.33,.76), c=part(.76,1);
    const k=Math.floor(6*a), j=Math.min(63,Math.floor(64*b));
    explain(a<1?'每多一个主机位，可以表示的地址数*翻倍*。':
      b<1?'从 *.64* 开始数，第一行最后一个是 .79。':
      c<.55?'第一个 .64 表示网络，无法分给主机。':'最后一个 *.127* 为广播，两个端点都要减掉。');
    title('/26 留 6 位，2⁶ = 64 个地址');
    each(64,i=>{
      const x=21+i%16*20,y=37+Math.floor(i/16)*21;
      const d=i===0?ease(clamp(c*2)):i===63?ease(clamp(2*c-1)):0;
      box(x,y+d*(i?9:-7),17,17,d?red:i===j&&a===1?gold:i<2**k?mint:gray,3);
    });
    if(a<1)out+=trace(21,124,339,124,a);
    else if(b<1)point(29+j%16*20,45+Math.floor(j/16)*21,5,ink);
    foot(a<1?k+' 位 → '+2**k+' 个地址':b<1?'第 '+(j+1)+' 个地址是 .'+(64+j):c<.6?'.64 起，第 64 个 .127 是广播':'.64 和 .127 保留，64 − 2 = 62 台');
  }else if(id===185||id===294||id===230){
    const values=id===185?[192,254,15,240]:id===294?[5,3,252]:[240];
    const stop=id===185? .87:id===294? .58:.36;
    const a=part(0,stop)*values.length;
    const rowIndex=Math.min(values.length-1,Math.floor(a));
    const column=Math.min(7,Math.floor(8*(a-rowIndex)));
    if(p<stop){
      mark(15+34*column,5,30,19,.85,'#bd7925');
      mark(14+34*column,28+rowIndex*26,32,24);
      out+=line(30+34*column,22,30+34*column,27,active,2);
    }
    if(id===185){
      const totals=values.map(v=>[...bin(v)].flatMap((bit,i)=>bit==='1'?[128>>i]:[]).join('＋'));
      explain(a===4?'按行拼回四个十进制数，每行就是*一段*。':
        '第 '+(rowIndex+1)+' 行只加亮起的位权，*'+totals[rowIndex]+'*。');
    }else if(id===294){
      explain(a<1?'IHL 的单位是 *4 字节*，5 代表 20 B。':a<3?
        '总长占两个字节，高字节 3 要先*乘 256*。':p<.83?'总长度包括首部和数据，先把两行合并。':'只求数据，扣掉红色的 *20 B 首部*。');
    }else explain(p<.36?'240 写成二进制，开头有 *4 个 1*。':p<.72?
      '前两段各 8 个 1，加上这 4 个就是 */20*。':'剩下 12 位给主机，首尾各留一个地址。');
    each(8,i=>label(30+34*i,20,128>>i,14,muted));
    values.forEach((v,i)=>{
      const row=clamp(a-i), y=40+i*26;
      let sum=0;
      each(8,j=>{
        const x=30+34*j, bit=bin(v)[j], on=bit==='1', read=row*8>=j+1;
        tag(x,y,30,bit,read?(on?mint:gray):blue,15,22);
        if(read&&on)sum+=128>>j;
      });
      seg(14,y+12,14+row*272,y+12,active,2);
      label(319,y+6,row?sum:'…',17);
    });
    if(id===185)foot(values.filter((v,i)=>a>=i+1).join('.')||'按位权相加');
    else if(id===294){
      const b=part(stop,.83), c=part(.83,1);
      box(15,108,330,23,gray);
      if(b)box(15,108,330*b,23,mint);
      if(c)box(15,108,7*ease(c),23,red);
      label(180,125,'首部 5 × 4 = 20 B',14,ink);
      foot(b<1?'总长 3 × 256 ＋ 252 = 1020 B':'1020 − 20 = 1000 B  ✓');
    }else{
      const b=part(stop,.72), c=part(.72,1);
      label(180,79,'255.255.240.0   →   8 + 8 + 4 = 20',16);
      each(32,i=>box(21+10*i,90,8,22,i<20*b?mint:i>=20&&b===1?blue:gray,2));
      if(c){
        label(180,132,'12 位，网络和广播各占 1 个地址',14);
        each(2,i=>point(i?304:56,118+15*ease(clamp(c*2-i)),5,red));
      }
      foot(c===0?'32 − 20 = 12 位主机号':c<.6?'2¹² = 4096 个地址':'4096 − 2 = 4094 个可用地址');
    }
  }else if([44,55,86,127,132,218,291].includes(id)){
    const n=id===44?32:id===291?10:24, a=part(0,.52),b=part(.52,.8),c=part(.8,1);
    const vals=id===44?['第 1 段','第 2 段','第 3 段','第 4 段']:id===291?[10,0,0,0]:[255,255,255,0];
    title(id===44?'IPv4 共 32 位，每 8 位一段':id===291?'10.0.0.0/10   固定前 10 位':id===132?'原前缀 /24，再借 1 位':id===86?'C 类地址默认网络位为 24 位':'每格一位，每 8 位一个字节');
    const place=i=>14+10*i+4*Math.floor(i/8);
    const reasons={
      44:['从左到右，*每 8 个格子* 组成一段。','一段有 256 种取值，从 *0* 开始编号。'],
      55:['遇到一个 255，就多出 *8 个连续的 1*。','最后一段全为 0，前缀到第三段为止。'],
      86:['C 类地址默认取*前 3 段*作网络号。','网络位填 1、主机位填 0，得到默认掩码。'],
      127:['斜线后的 24 是*固定的位数*。','前三段固定为 *192.168.1*，最后一段给主机。'],
      132:['前三段占 24 位，先找到*第 25 位*。','128 的最高位为 1，相当于借 1 位，分成 *2 块*。'],
      218:['CIDR 只数掩码左起*连续的 1*。','每个 255 贡献 8 位，0 不增加前缀长度。'],
      291:['第二段最左边的 *00* 也在前缀里。','第二段剩 6 位，全填 1 得到 *63*。']
    }[id];
    explain(reasons[Number(a===1)]);
    each(4,j=>{
      const x=54+84*j;
      const num=id===291&&j?2**Math.floor((j===1?6:8)*b)-1:id===132&&j===3&&b>.5?128:vals[j];
      label(x,49,num,16);
      const width=Math.min(8,Math.max(0,n-j*8));
      const count=Math.floor(clamp((a*n-j*8)/8)*8+.0001);
      const tail=id===127?'主机 8 位':id===132?'借 1 位':'全为 0';
      label(x,123,id===291?(j===0?'固定':j===1?'00＋6 位':'8 位可变'):j===3&&b>.5&&id!==44?tail:Math.min(count,width)+' 位',14);
    });
    each(32,i=>{
      const x=place(i);
      box(x,60,8,37,i<n?gray:blue,2);
      if(i<n&&n*a>i)box(x,60,8,37*clamp(n*a-i),mint,2);
      if(i===24&&id===132&&b)box(x,60,8,37*b,gold,2);
      if(i>=n&&id===291&&b)box(x,60,8,37*b,gold,2);
      if(id===44&&i>=24&&b>0)box(x,60,8,37*clamp(8*b-i+24),gold,2);
      if([55,86,218,127].includes(id)&&i>=24&&a===1)box(x,60,8,37*clamp(8*b-i+24),gold,2);
      if(i<n*a&&id!==44&&id!==291)label(x+4,83,1,12,ink);
      if(i>=24&&a===1&&![44,291].includes(id))label(x+4,83,i===24&&id===132&&b>.5?1:0,12,ink);
    });
    const f=a*n+(id===132?b:id===44?0:(32-n)*b);
    out+=trace(14,104,14+f*10+4*Math.min(3,Math.floor(f/8)),104,1);
    if(a===1&&n<32)seg(place(n)-2,56,place(n)-2,100,fg,2);
    const ans={44:'8 位   00000000 ～ 11111111 → 0～255',55:'8 + 8 + 8 = 24   →   /24',86:'默认掩码 255.255.255.0',127:'24 位网络号，8 位主机号',132:'借 1 位 → /25，2 个子网',218:'8 + 8 + 8 = 24   →   /24',291:'末地址 10.63.255.255'};
    foot(a<1?'数到第 '+Math.floor(n*a)+' 位':id===291&&b<1?'固定前缀，剩余位填 1':id===132&&c<.4?'128 = 10000000₂':ans[id]);
  }else if(id===106||id===118){
    const n=id===106?7:16, k=Math.floor(n*part(0,.6)), f=part(.6,.9);
    const value=2**k-1;
    const bits=bin(value,id===106?8:16);
    explain(id===106?(p<.6?'第一位固定，右侧 *7 位* 能自由变化。':'0 和 127 有特殊用途，可用首字节为 *1～126*。'):
      (p<.6?'每新增 1 个二进制位，端口号数量*乘 2*。':'包含 0，最大编号比总数少 *1*。'));
    title(id===106?'A 类地址首位固定为 0':'端口号为 16 位无符号数');
    each(bits.length,i=>{
      const w=320/bits.length;
      tag(20+w*(i+.5),61,w-2,bits[i],n===7&&!i?gold:bits[i]==='1'?mint:gray,16,36);
    });
    seg(20,95,340,95);
    out+=trace(340,95,id===106?60:20,95,part(0,.6),active,3);
    label(180,124,k+' 位可变 → '+(value+1)+' 种取值',16);
    foot(f<1?'从 0 编到 '+value:id===106?'去掉 0 和 127，剩 1～126':'0～65 535，最大编号 65 535');
  }else if(id===221){
    const a=part(0,.74),b=part(.74,1),k=Math.floor(4*a);
    explain(p<.18?'从一个 */20* 开始，先切成两个 /21。':p<.74?
      '每次只切最小的那块，前缀*再加 1*。':'四刀分出 5 块，最小块留 *8 位* 给主机。');
    title('连续平分最小块，每切一次多一块');
    each(5,i=>{
      const y=43+21*i,w=260/2**i,f=clamp(4*a-i+1);
      label(44,y+5,'/'+(20+i),14);
      if(!i||f){
        if(i)out+=line(330-w,y-13,330-w,y-9,active,1.4);
        box(330-w*(2-f),y-8,w*(2-f),16,mint,2);
        if(i)box(330-2*w,y-8,w*f,16,gold,2);
        if(i&&f===1)seg(330-w,y-8,330-w,y+8,ink,1.5);
      }
    });
    if(b)seg(330-16.25,136,330-16.25+16.25*b,136,active,3);
    foot(b<.25?k+' 次切分，共 '+(k+1)+' 块，最小 /'+(20+k):'/24 剩 8 位，256 − 2 = 254 个');
  }else if(id===26||id===130){
    const three=id===26,n=three?4:2,net=three?'192.168.0':'192.168.2';
    const a=part(0,.34), b=part(.34,.62), c=part(.62,1);
    explain(p<.34?'看末段的起点，前 *3 个字节* 完全相同。':p<.62?
      (three?'汇总到 /24，也会覆盖额外的 *.192～.255*。':'两个 /25 首尾相接，合起来正好是 */24*。'):
      '下一跳要写与 R1 *直接相连的 R2 接口*。');
    title(net+(three?' 的三个 /26':' 的两个 /25'));
    each(n,i=>{
      const w=320/n,x=20+i*w,f=clamp(n*a-i);
      box(x,33,w-2,31,gray,3);
      if(f)box(x,33,(w-2)*f,31,three&&i===3?gray:i%2?blue:mint,3);
      label(x+w/2,54,three&&i===3?'额外 .192':'.'+(i*256/n),14,ink);
    });
    out+=trace(20,71,340,71,b,active,3);
    if(b)seg(20,65,20,71,active);
    if(b===1)seg(340,65,340,71,active);
    if(b)label(180,94,net+'.0/24    255.255.255.0',15);
    fly(52,118,308,118,c);
    tag(42,118,48,'R1',blue);tag(318,118,48,'R2');
    foot(c?'下一跳 '+(three?'10.0.0.2':'192.168.1.2'):'共同前缀为 24 位，255.255.255.0');
  }else if(id===170){
    title('目的地址 206.0.71.130');
    const a=part(0,.34),b=part(.34,.67),c=part(.67,1);
    explain(p<.34?'先保留能覆盖第三段 *71* 的 /22。':p<.67?
      '末段 130 落在 *128～255*，排除 S2。':'匹配的路由中 /25 最长，*S1 优先*。');
    ['S0  /22','S2  /25','S1  /25','S3  /0'].forEach((v,i)=>{
      const y=44+26*i,f=[a,b,b,c][i];
      label(60,y+5,v);
      box(105,y-11,228,22,gray,4);
      if(f)box(105,y-11,228*f,22,i===1?red:i===2?mint:blue,4);
      label(219,y+5,['第三段 68～71','末段 0～127','末段 128～255','默认路由'][i],14,ink);
      if(i===2)mark(15,y-12,321,24,ease(c));
    });
    foot(c?'最长匹配 /25，选 S1':b?'130 属于后半段':'71 落在 68～71');
  }else if([46,147,193].includes(id)){
    const pair=id===46, third=id===193;
    // Anchor both hosts. A packet leaves its label behind, so the reply's
    // two numbers can be traced to different fields of the original request.
    const left=23,right=337;
    label(left,18,pair?'A':'甲',16); label(right,18,pair?'B':'乙',16);
    seg(left,26,left,140,rail,1.4); seg(right,26,right,140,rail,1.4);
    function send(track,reverse,f,text,color){
      const origin=reverse?right:left, dest=reverse?left:right;
      const pos=lerp(origin,dest,ease(f));
      seg(origin,track+14,dest,track+14,rail,1);
      if(f<=0)return;
      const u=ease(f*2.8);
      const center=180+(reverse?1:-1)*31*(1-u);
      tag(center,track-2,245,text,color,15,25);
      out+=trace(origin,track+14,dest,track+14,ease(f),active,2);
      if(f>.9)out+=arrow(lerp(origin,dest,.93),track+14,dest,track+14,active,2);
      else point(pos,track+14,5,'#d08425');
    }
    if(pair){
      const a=part(.025,.26), b=part(.26,.59), c=part(.675,.93);
      send(29,false,a,'seq 200     ack 201     2 字节',blue);
      each(3,i=>{
        const x=102+i*78, f=ease(2*b-i);
        const selected=i===2 && b===1;
        tag(x,73,67,200+i,selected?gold:f===1?mint:gray,17,28);
        if(i<2 && f)out+=trace(x-30,91,x+30,91,f);
        if(selected)mark(x-35,57,70,32,ease(part(.59,.68)),'#c38129');
      });
      send(119,true,c,'seq 201       ack 202',mint);
      if(c>.35)out+=arrow(258,90,230,104,'#cf8c22',2);
      foot(b===0?'A 等 B 从 201 发':b<1?'收下的字节为 200、201':'200 ＋ 2 = 202');
      explain(p<.26?'先读 A 的 *ack 201*，B 从 201 开始发。':p<.59?
        'A 发出 *两个字节*，分别占用 200、201。':p<.78?'橙色的 *202* 是 B 下一次想收到的序号。':
        '回包的 *seq* 看自己的发送进度，*ack* 看对方。');
    }else if(third){
      const a=part(.025,.28), b=part(.31,.59), c=part(.66,.94);
      send(29,false,a,'SYN   seq 2021',blue);
      send(72,true,b,'SYN + ACK   seq 2022   ack 2022',gold);
      send(115,false,c,'ACK   seq 2022    ack 2023',mint);
      foot(b===0?'甲发出 SYN，占 1 个序号':c===0?'甲下一次发送 2021 + 1 = 2022':'确认乙 2022 + 1 = 2023');
      explain(p<.3?'甲先用掉 *2021*，下一序号已经是 2022。':
        p<.65?'乙也发了 SYN，它占的是*乙自己的 2022*。':'甲第二次发报时，确认的是*乙的下一个序号*。');
    }else{
      const a=part(.025,.33), b=part(.41,.78), c=part(.78,1);
      send(36,false,a,'SYN     seq 16666',blue);
      send(82,true,b,'SYN + ACK     ack 16667',mint);
      if(c>0){
        tag(180,120,222,'乙可自选 seq 16667',gold,15,24);
        out+=trace(71,135,289,135,c,'#c88425',2);
      }
      foot(b?'确认号 16666 + 1 = 16667':'甲的 SYN 占用一个序号');
      explain(p<.37?'甲用 *SYN* 请求建立连接。':p<.78?
        '乙同时发 SYN 和 ACK，确认号在甲的基础上*加 1*。':'乙的初始 seq 独立选择，可以恰好与 ack 相同。');
    }
  }else if(id===59||id===129){
    const ospf=id===59, ttl=ospf?32:64;
    const A=[23,83],B=[337,83],L=[76,83],R=[284,83];
    const top=[A,L,[144,44],[216,44],R,B], low=[A,L,[180,118],R,B];
    const path=ospf?top:low;
    const a=part(0,.37), b=part(.37,1);
    const hops=Math.min(path.length-2,Math.floor((path.length-1)*b));
    explain(a<1?(ospf?'先比*代价之和*，上路 2＋2＋2 更小。':'先数*路由器台数*，下路少一跳。'):
      b<1?'每经过一台路由器，*TTL 减 1*。':'起点和终点不扣 TTL，共经过 *'+hops+' 台* 路由器。');
    title(ospf?'OSPF   上路 6 ＜ 下路 7':'RIP   上路 4 跳 ＞ 下路 3 跳');
    for(const pts of [top,low]){
      pts.slice(1).forEach(([x,y],i)=>{
        const [X,Y]=pts[i], f=clamp(a*(pts.length-1)-i);
        seg(X,Y,x,y,rail,2);
        if(f)seg(X,Y,lerp(X,x,f),lerp(Y,y,f),pts===path?active:rail,4);
      });
    }
    if(ospf)[[102,50,2],[180,37,2],[258,50,2],[124,122,3],[236,122,4]].forEach(([x,y,v])=>label(x,y,v,14));
    for(const node of [...top,low[2]]){
      const [x,y]=node, i=path.indexOf(node);
      const v=node===A?'A':node===B?'B':i>0&&i<=hops?i:'R';
      tag(x,y,31,v,node===A||node===B?gold:i>0&&i<=hops?mint:blue,15,24);
    }
    const h=b*(path.length-1),i=Math.min(path.length-2,Math.floor(h));
    const [x,y]=path[i],[X,Y]=path[i+1];
    const px=lerp(x,X,ease(h-i)),py=lerp(y,Y,ease(h-i));
    if(a===1){
      for(let j=0;j<=i;j++){
        const [sx,sy]=path[j],[ex,ey]=path[j+1];
        seg(sx,sy+14,lerp(sx,ex,ease(h-j)),lerp(sy,ey,ease(h-j))+14,'#dc8428',1.6);
      }
    }
    out+='<circle cx="'+px+'" cy="'+py+'" r="10" fill="none" stroke="#db7724" stroke-width="3"/>';
    foot((ospf?'走上路':'走下路')+'   TTL '+ttl+' − '+hops+' = '+(ttl-hops));
  }else if(id===61){
    title('5 台路由器，分成 6 段链路');
    const a=6*part(0,.32), b=6*part(.32,1);
    explain(p<.32?'5 个中间节点把首尾分成 *6 段*。':p<.94?
      '每段都需要下一跳的 MAC，缓存未命中时*各查一次*。':'次数取决于链路段数，这里最多 *6 次*。');
    each(6,i=>{
      const x=30+50*i,f=clamp(b-i);
      seg(x,83,x+50,83,rail,3);
      if(i<a){
        label(x+25,54,'段 '+(i+1),14);
        seg(x,83,x+50*clamp(a-i),83,active,3);
      }
      if(f){
        label(x+25,118,'ARP',14);
        const pos=x+50*(1-Math.abs(2*f-1));
        out+=trace(x,66,x+50,66,2*f,active,2);
        if(f>.5)out+=trace(x+50,99,x,99,2*f-1,'#c57725',2);
        if(f<1)point(pos,83,5,'#d67522');
      }
    });
    each(7,i=>tag(30+i*50,83,30,i===0?'A':i===6?'B':'R',i<=b?mint:blue,16,30));
    foot('每段查一次，已解析 '+Math.floor(b)+' 次');
  }else if(id===36||id===200){
    const mobile=id===200;
    const a=part(0,.42),b=part(.42,.6),c=part(.6,1);
    title(mobile?'永久地址在原包内保留':'每跳更换源 MAC，源 IP 保留');
    const x=mobile?90+90*ease(a)+90*ease(c):72+108*ease(a)+108*ease(c);
    explain(mobile?(p<.42?'先发往 A 的*永久地址*。':p<.6?'归属代理加上外层首部，原包保留在里面。':
      '沿隧道按*外层转交地址*走，内层地址仍属于 A。'):
      p<.42?'橙色是端到端的源 IP，蓝色是本跳的源 MAC。':p<.6?
      '路由器转发时，在出口*重新封装*。':'对照颜色，源 MAC 换为 *MAC3*，源 IP 仍是 IP1。');
    seg(34,120,326,120);
    each(3,i=>tag(34+i*146,120,66,(mobile?['B','归属代理','外地代理']:['A','R','B'])[i],i===1?gold:blue,14));
    if(mobile){
      if(b){
        box(x-87,62-29*b,174,33+29*b,mint);
        if(b>.8)label(x,52,'外层   175.1.1.1',15,ink);
      }
      tag(x,76,155,'218.75.230.16',gold,16);
    }else{
      box(x-61,33,122,61,blue);
      if(b)box(x-61,33,122*b,61,mint);
      label(x,54,b>.5?'源 MAC3':'源 MAC1',16,ink);
      tag(x,75,100,'源 IP1',gold);
    }
    out+=trace(34,100,326,100,(ease(a)+ease(c))/2);
    if(b>0&&c<1)mark(145,104,70,32,Math.sin(Math.PI*(b+c)*.5));
    foot(mobile?(b===1?'外层发往转交地址 175.1.1.1':'原目的地址 218.75.230.16'):
      b>.5?'转发时的源地址是 IP1、MAC3':'A 发往 R，源 IP1、MAC1');
  }else if(id===33||id===175){
    const dns=id===33;
    const rows=dns?['根','com','xyz.com','abc.xyz.com']:['根','com','abc.com','TCP','网页'];
    const a=part(0,.28),b=part(.28,1)*(dns?4:3);
    explain(dns?(p<.28?'命中缓存时*直接回复*，向外发出 0 次。':p<.96?
      '只数本地服务器*发出*的查询，每向外问一次加 1。':'从根到权威服务器共 4 次，最少和最多为 *0、4*。'):
      p<.28?'缓存命中时，只需建连与取网页这 *2 个 RTT*。':
      p<.92?'缓存没命中时，还得在建连前完成 DNS 查询。':'最多再问 3 次，合计 *5 次往返*。');
    title(dns?'本地 DNS 201.1.1.1':'一次往返为 10 ms');
    rows.forEach((v,i)=>{
      const y=42+i*21, f=dns||i<3?clamp(b-i):clamp(2*a-i+3);
      label(67,y+5,v,14);
      seg(138,y,320,y,rail,2);
      if(f)out+=trace(138,y-3,320,y-3,2*f,active,2);
      if(f>.5)out+=trace(320,y+3,138,y+3,2*f-1,'#c87d28',2);
      point(138,y,4);point(320,y,4);
      if(f>0&&f<1)point(138+182*(1-Math.abs(2*f-1)),y,4,'#e3912b');
      if(f===1)label(336,y+5,'✓',15);
    });
    if(dns){
      label(68,131,'缓存命中',14);
      seg(138,126,320,126,rail,2);
      point(138+182*(1-Math.abs(2*a-1)),126,5,'#e3912b');
      tag(235,126,100,'直接回复 H4',mint,14,18);
    }
    foot(dns?'最少 0 次，向外查询 '+Math.ceil(b)+' 次':a<1?'TCP 和网页各用 1 次往返':b===3?'最短 20 ms，最长 20 + 30 = 50 ms':'20 ms + DNS '+10*Math.floor(b)+' ms');
  }else if(id===254||id===318){
    const collision=id===254;
    const a=part(0,collision? .42:.48), b=collision?part(.42,.83):0;
    const duration=collision?50:5;
    explain(collision?(p<.42?'先跟随信号到另一端，单程耗时 *50 μs*。':p<.83?
      '最晚的冲突还要传回来，发送方必须*仍在发送*。':'每格 100 bit，往返期间共能发送 *1 000 bit*。'):
      p<.48?'示例中，首个比特跑完全程需 *5 μs*。':
      '单独看发送端，每微秒送入 *10 bit*，与链路长度无关。');
    const elapsed=collision?Math.floor(50*(a+b)):Math.floor(100*part(.48,1));
    const x=48+264*(a-b);
    title((collision?'10 000':'1 000')+' 米 ÷ 200 米/μs = '+duration+' μs');
    seg(45,56,315,56,rail,5);
    seg(48,56,48+264*a,56,active,5);
    if(b)seg(312,56,x,56,'#dc7929',5);
    tag(30,56,38,'A',blue,17,35);tag(330,56,38,'B',blue,17,35);
    point(x,56,8,b?red:gold);
    if(collision&&b)out+=arrow(312,37,x,37,'#d67c28',2);
    label(180,87,collision?(b?'← 冲突返回，往返 '+elapsed+' μs':'信号前进 → '+elapsed+' μs'):'传播 '+Math.floor(5*a)+' μs，发送 '+elapsed+' μs',15);
    each(10,i=>{
      const x=21+32*i,f=clamp(elapsed/10-i);
      box(x,99,29,29,gray,4);
      if(f)box(x,99,29*f,29,mint,3);
      if(f===1)label(x+14.5,119,100,14,ink);
    });
    foot(collision?'10 bit/μs × '+elapsed+' μs = '+elapsed*10+' bit':'1000 bit ÷ 10 bit/μs = 100 μs');
  }else if(id===72){
    const data='11011100',scan=8*part(0,.34),read=8*part(.34,1);
    const bit=Math.min(7,Math.floor(read));
    explain(p<.34?'先看虚线，每两条虚线之间是*一个码元*。':p<.96?
      '第 '+(bit+1)+' 格中间是'+(data[bit]==='1'?'下降沿，记 *1*。':'上升沿，记 *0*。'):
      '忽略格子边界的跳变，连起来是 *11011100*。');
    if(p>=.34)mark(21+bit*40,34,38,82,1,'#c77b23');
    title('只看格子正中间，下降 1、上升 0');
    each(9,i=>{
      const x=20+40*i;
      out+='<g stroke-dasharray="3 4">'+line(x,34,x,119,rail,1)+'</g>';
    });
    each(8,i=>{
      const x=20+i*40, down=data[i]==='1', y=down?48:101,Y=149-y;
      const seen=read>=i+.5;
      const a=clamp(scan-i),c=seen?active:rail;
      if(a>0){
        if(i&&data[i]===data[i-1])seg(x,Y,x,y,c,3);
        seg(x,y,x+40*Math.min(.5,a),y,c,3);
      }
      if(a>=.5){
        seg(x+20,y,x+20,Y,c,3);
        seg(x+20,Y,x+40*a,Y,c,3);
        if(seen){
          out+=arrow(x+20,y,x+20,Y,c,2);
          tag(x+20,139,29,data[i],down?mint:gold,17);
        }
      }
    });
    seg(20+40*scan,32,20+40*scan,119,rail,2);
    seg(20+40*read,32,20+40*read,119,'#dc7929',2);
  }else if(id===190){
    const a=part(0,.2),b=part(.2,.76),c=part(.76,1);
    const vals=['10011001','10111111','11011001','11011000','10101101'];
    explain(p<.2?'按题给位串，原来有 3 个 1，再补 *1*。':
      p<.76?'逐行数 1，奇数个 1 表示*发现错误*。':
      'C 的第 2、8 位翻转，一增一减，仍有 *4 个 1*。');
    vals.forEach((bits,i)=>{
      const y=20+i*25;
      label(31,y+5,['原串','A','B','C','D'][i],14);
      const f=i?b:a;
      each(8,j=>{
        const flip=c&&(i===0||i===3)&&(j===1||j===7);
        tag(65+28*j,y,25,bits[j],flip?gold:j<f*8?bits[j]==='1'?mint:gray:blue,15,22);
      });
      const count=bits.slice(0,Math.ceil(f*8)).split('1').length-1;
      tag(307,y,68,count+' 个',f===1?(count%2?red:mint):gray,15,22);
      seg(53,y+12,53+220*f,y+12,active,1);
    });
    if(c){
      each(2,i=>{
        const x=i?261:93;
        mark(x-13,8,26,99,ease(c),'#c77b23');
        point(x-12,20+75*ease(c),3,'#d67522');
      });
      mark(272,83,70,24,ease(c));
    }
    foot(a<1?'3 个 1，补 1 成偶数':c?'C 翻转两位，仍有 4 个 1，会漏检':'逐列数 1，奇数个能检出');
  }else if(id===182||id===289){
    const n=id===182?32:8, left=n===8?5:16;
    const a=part(0,.38),b=part(.38,1);
    title(n===8?'3 位编号，共 8 个序号':'5 位编号，共 32 个序号');
    explain(p<.38?'用 *2 的幂* 算出序号空间，编号从 0 开始。':
      b<.54?'绿色留给发送窗口，橙色留给接收窗口。':
      n===8?'发送占用 0～4，接收最多用 *5、6、7*。':'两个窗口一样大，每边最多占 *16 个序号*。');
    each(n,i=>{
      const x=40+40*(i%8),y=n===8?76:46+25*Math.floor(i/8);
      const j=n===8?i:Math.floor(i/8)*4+i%4+(i%8>=4?16:0);
      tag(x,y,36,j,j<n*b?(j<left?mint:gold):j<n*a?blue:gray,n===8?17:15,n===8?38:22);
    });
    const y=n===8?108:136;
    seg(20,y,20+320*a,y,rail,2);
    const split=n===8?220:180;
    if(b>0)out+=trace(20,y,split,y,n*b/left,active,3);
    if(n*b>left)out+=trace(split,y,340,y,(n*b-left)/(n-left),'#c77b23',3);
    if(b)seg(n===8?220:180,n===8?50:33,n===8?220:180,y,fg,2);
    foot(b===0?'编号从 0 到 '+(n-1):n===8?'发送占 5，接收最多 8 − 5 = 3 帧':'收发各半，32 ÷ 2 = 16 帧');
  }else if(id===93){
    const a=part(0,.4),b=part(.4,1);
    title('示例：超时时拥塞窗口为 16');
    explain(p<.4?'先看超时前的 *cwnd*，每格代表一份。':p<.82?
      '把 16 格分成相等的两组，门限线移到中间。':'新门限是 *8*，计算依据是拥塞窗口 16。');
    each(16,i=>{
      const y=i>=8?67-24*ease(b):67;
      box(21+20*i,y,17,36,i<16*a?b&&i>=8?gold:mint:gray,3);
    });
    const x=20+20*(12-4*ease(b));
    seg(x,40,x,113,active,3);
    if(b)out+=trace(260,35,180,35,ease(b));
    label(x,130,b===1?'新门限 8':b?'门限移到中点':'旧门限 12',14);
    foot(b?'cwnd 16 ÷ 2 = 8':'cwnd = '+Math.ceil(16*a));
  }else if(id===206){
    const a=part(0,.63),b=part(.63,1);
    title('示例：发送 100 个包');
    explain(a<1?'每行 20 个点，红色标出*没有收到的包*。':
      b<.84?'把丢失的两个包移出原位置，留下缺口。':'分母取发送总量 *100*，分子取丢失数 *2*。');
    const sent=Math.floor(100*a);
    each(100,i=>{
      const lost=i===32||i===77;
      const x=28+16*(i%20), y=45+17*Math.floor(i/20);
      if(lost&&b){
        mark(x-6,y-6,12,12,1,'var(--bad)');
        point(lerp(x,i===32?166:194,ease(b)),lerp(y,129,ease(b)),6,red);
      }
      else point(x,y,5,i<sent?(lost?red:active):blue);
    });
    foot(b?'丢失 2 个，2 ÷ 100 = 2%':'已收到 '+(sent-Number(sent>=33)-Number(sent>=78))+' 个');
  }else if(id===203||id===229){
    if(id===229){
      title('集线器从端口 1 收到广播');
      explain(p<.24?'从橙色端口送入*一个广播帧*。':p<.83?
        '集线器把信号复制到其他端口。':'16 个端口都在同一个*广播范围*。');
      each(16,i=>{
        const x=32+i%8*42, y=i<8?42:122;
        const f=part(.24,.83);
        fly(180,82,x,y,!i?1-part(0,.24):f);
        point(x,y,9,i===0?gold:f===1?mint:blue);
        label(x,y+4,i+1,11,ink);
      });
      tag(180,82,106,'集线器',mint);
      foot(p<.83?'信号复制到其余 15 个端口':'16 个端口，共 1 个广播域');
    }else{
      const a=part(0,.45),b=part(.45,1);
      title('路由器隔开两侧广播');
      explain(a<1?'先找路由器，广播到这里会*停下*。':
        b<.5?'左边第一个集线器的端口共享*一个冲突域*。':
        '第二个集线器再算 1 个，全双工交换链路不另计。');
      box(14,39,184*a,88,mint);
      box(346-112*a,39,112*a,88,blue);
      seg(52,82,310,82);
      each(2,i=>{
        const x=54+i*106;
        each(2,j=>fly(x,82,x+(j?21:-21),j?123:41,clamp(2*b-i),red));
        tag(x,82,62,'集线器',b?gold:gray,14);
      });
      tag(107,82,42,'交换',blue,14);
      tag(221,82,57,'路由器',red,14);
      tag(307,82,64,'交换机',blue,14);
      if(b)mark(20,34,68,96,ease(b*2),'#c37a25');
      if(b>.5)mark(126,34,68,96,ease(b*2-1),'#c37a25');
      foot(b?'2 个广播域，2 个共享冲突域':'左右各 1 个广播域');
    }
  }else if(id===137||id===172||id===325){
    if(id===172){
      title('示例：信噪比 = 信号功率 ÷ 噪声功率');
      const a=part(0,.55),b=part(.55,1);
      explain(p<.55?'上下分别表示信号和噪声，分母取*噪声功率*。':
        b<.88?'每两个方块算一组，上排相当于下排的 *3 倍*。':
        '香农公式考虑了*带宽限制和高斯白噪声*。');
      each(2,i=>{
        const y=60+i*44;
        label(63,y+5,i?'噪声 N = 2':'信号 S = 6',15);
        each(i?2:6,j=>{
          const f=clamp(6*a-j);
          box(122+35*j,y-15,31,30,gray);
          if(f)box(122+35*j,y-15,31*f,30,i||j<6*b?gold:mint);
        });
      });
      each(3,i=>{if(3*b>i)seg(122+70*i,80,122+70*i+66*clamp(3*b-i),80,active,3)});
      if(b)mark(120,42,67+140*b,36,ease(b*3),'#cd8224');
      foot(b?'S/N = 3，log₂(1 + 3) = 2，容量 2W':'N 表示噪声功率');
    }else{
      const n=id===325?2:3,a=p*n;
      title('容量由 1 + 信噪比的翻倍次数决定');
      explain(p<.34?'固定带宽 W，先算 *1＋信噪比*。':p<.8?
        '圆点数量每翻一倍，log₂ 的值就*加 1*。':id===325?
        '由图可见，信噪比会影响*信道容量*。':'固定带宽时，信噪比越大，*极限速率越高*。');
      each(n+1,i=>{
        const x=180+(i-n/2)*82,count=2**i;
        if(i)fly(x-55,74,x-27,74,clamp(a-i+1));
        each(count,j=>{
          const X=x+((j%Math.min(2,count))-.5*Number(count>1))*20;
          const y=74+(Math.floor(j/2)-Math.floor((count-1)/2)/2)*17;
          const bloom=i?ease(a-i+1):1;
          point(X,y,4+3*bloom,i<=a?active:gray);
          if(bloom>0&&bloom<1)point(X,y,4*bloom,active);
        });
        label(x,126,count,16);
      });
      const k=Math.floor(a);
      foot(k?'1 + '+(2**k-1)+' = '+2**k+'，翻倍 '+k+' 次 → '+k+'W':'从 1 开始翻倍');
    }
  }else if([6,260,268].includes(id)){
    const bits=id===260?4:id===268?2:1, n=2**bits;
    const a=part(0,.52),b=part(.52,1);
    if(id===6)explain(p<.52?'一段等长的信号画作一格，每格是一个*码元*。':'理想低通上限为 *2W 波特*，这里取 3 kHz。');
    else explain(a<1?(id===260?'相位定方向，振幅定距离，得到 *16 个点*。':'四个方向表示四种状态，正好能编 *2 位*。'):
      id===260?'每个码元携带 4 bit，*码元速率乘 4*。':'从比特率反推码元速率，每个码元 2 bit，*除以 2*。');
    title(id===6?'最高码元速率为带宽的 2 倍':id===268?'4 相位，每个码元携带 2 bit':'4 相位 × 4 振幅 = 16 种码元');
    if(id!==6){
      const k=Math.min(n-1,Math.floor(a*n));
      seg(17,82,139,82);seg(78,32,78,131);
      each(n,i=>{
        const angle=(Math.floor(i/(n/4))+.5)*Math.PI/2;
        const r=n===4?52:14*(1+i%4), x=78+r*Math.cos(angle),y=82-r*Math.sin(angle);
        if(i===k){
          const f=clamp((n*a-k)*1.5);
          out+=trace(78,82,x,y,ease(f),active,3);
        }
        point(x,y,6,i===k?'#dc7929':i<k?active:gray);
      });
      tag(245,53,154,bin(k,bits)+'   '+bits+' bit',mint,17);
      label(245,92,id===260?'2 × 3000 波特':'2400 bit/s',16);
      each(4,i=>{
        const x=163+42*i;
        box(x,103,38,25,gray,4);
        if(4*b>i)box(x,103,38*clamp(4*b-i),25,blue,4);
        label(x+19,121,bits+' b',14,ink);
      });
      foot(id===268?'2400 ÷ 2 = 1200 波特':b?'6000 × 4 = 24 000 bit/s':'16 = 2⁴，每个码元携带 4 bit');
    }else{
      const vals=[1,3,0,2,1,2];
      each(6,i=>{
        const x=24+52*i, f=clamp(6*a-i),y=83-12*vals[i];
        if(f){
          if(i)seg(x,83-12*vals[i-1],x,y,active,3);
          seg(x,y,x+52*f,y,active,3);
          if(f>.5)tag(x+26,113,48,'码元',i<6*b?mint:blue,15);
        }
      });
      seg(24+312*a,37,24+312*a,96,'#dc7929',2);
      if(b)out+=trace(24,132,336,132,b);
      foot(b?'W = 3000 Hz → 2W = 6000 波特':'1 波特 = 每秒 1 个码元');
    }
  }
  return out;
}
