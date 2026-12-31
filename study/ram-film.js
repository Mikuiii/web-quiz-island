// Store the recency order after each request so dragging backwards gives the
// same page faults and evictions as playing through from the beginning.
function lruTrace(sequence) {
  const frames = [];
  let miss = 0, replace = 0;
  return [...sequence].map((page, k) => {
    const hit = frames.indexOf(page);
    if (hit < 0) miss++;
    else frames.splice(hit, 1);
    frames.unshift(page);
    const removed = frames.length > 4 ? frames.pop() : null;
    if (removed !== null) replace++;
    return {seq: sequence, k, frames: [...frames], miss, replace, removed};
  });
}

const pageRequests = {
  167: lruTrace('20293428248457'),
  174: lruTrace('18178272183821317137'),
  179: lruTrace('012705350276')
};

function memoryFilm(id, progress, tools) {
  const {txt, rect, line, dot, arrow, clamp, ease, lerp} = tools;
  const ink = 'var(--ink)', muted = 'var(--secondary)', accent = 'var(--teal)';
  const green = '#98e5d8', blue = '#c8dbff', yellow = '#ffda8c', red = '#ffb5a9';
  const dark = '#123d45', wash = 'var(--wash)';
  const ramp = (a,b,u=progress) => ease(clamp((u-a)/(b-a)));
  const fade = (alpha, content) => alpha <= 0 ? '' : alpha >= 1 ? content :
    '<g opacity="' + alpha + '">' + content + '</g>';
  const title = str => txt(180, 21, str, 16, ink, 750);
  const note = str => txt(180, 156, str, 15);
  const box = (x, y, w, h, label, color = green, size = 15) =>
    rect(x, y, w, h, color, 5) + txt(x + w / 2, y + h / 2 + size * .35, label, size, dark, 700);
  const moving = (x, y, u, v, p, color = accent) =>
    line(x, y, u, v, muted, 1) + line(x, y, lerp(x, u, p), lerp(y, v, p), color, 3) +
    dot(lerp(x, u, p), lerp(y, v, p), 5, color);
  let out = '';
  // Keep the board on screen. A changing caption is only a label on the board.
  const label = (...cues) => cues.map(([start,value],i) => fade(
    ramp(start,start+.035) * (i===cues.length-1?1:1-ramp(cues[i+1][0]-.035,cues[i+1][0])),
    note(value))).join('');
  // The slots show recency ranks, not physical frame numbers. A hit moves the
  // existing tile. Only a miss takes a new tile down from the request stream.
  if (pageRequests[id]) {
    const requests = pageRequests[id], count = requests.length;
    const s = Math.min(Math.floor(progress * count), count - 1);
    const t = progress * count - s;
    const phase = (a, b) => ramp(a, b, t);
    const now = requests[s];
    const prev = requests[s-1] || {frames:[],miss:0,replace:0};
    const page=now.seq[now.k], hit=prev.frames.indexOf(page), evict=now.removed!=null;
    const shift=phase(.32,.66), lift=phase(.14,.32), drop=phase(.66,.84);
    const slot=i=>11+i*63, settle=s===count-1?1:1-phase(.87,1);
    out=txt(10,21,'请求',14,muted,600,'start')+rect(45,3,25,26,yellow,5);
    for (let i=Math.max(0,now.k-1);i<now.seq.length;i++) {
      const offset=s?1-phase(0,.14):0;
      const x=57.5+(i-now.k+offset)*26;
      if (x>351 || x<45) continue;
      out+=fade((i<now.k?offset:1)*clamp((353-x)/8),
        txt(x,22,now.seq[i],17,Math.abs(x-57.5)<13?dark:muted,750));
    }
    const msg=hit>=0?'命中 · 前移':evict?'缺页 · 换出 '+now.removed:'缺页 · 有空位';
    out+=fade(phase(.11,.23)*settle,txt(349,54,msg,15,ink,700,'end'));
    for(let i=0;i<4;i++) {
      out+=rect(slot(i),72,54,36,wash,6,muted);
      if(i>=prev.frames.length) out+=fade(i>=now.frames.length?1:1-phase(.12,.29),txt(slot(i)+27,95,'空',14,muted));
    }
    prev.frames.forEach((v,i)=>{
      if(i===hit)return;
      const gone=v===now.removed;
      const x=gone?lerp(slot(i),293,phase(.18,.47)):slot(lerp(i,now.frames.indexOf(v),shift));
      out+=fade(gone?settle:1,box(x,72,54,36,v,gone && t>.15?red:!i && t<.18?green:blue,20));
    });
    if(evict) out+=fade(phase(.4,.51)*settle,arrow(261,90,285,90)+txt(320,126,'淘汰',14));
    if(hit>=0) {
      out+=box(slot(hit*(1-shift)),72-38*(lift-drop),54,36,page,t<.14&&hit?blue:green,20);
    } else if(t>.14) {
      const enter=phase(.14,.32), y=lerp(22,35,enter)+37*drop;
      out+=fade(enter,box(lerp(45,11,enter),y,lerp(25,54,enter),lerp(26,36,enter),page,drop===1?green:yellow,20));
    }
    out+=txt(11,126,'刚用过',14,muted,600,'start')+arrow(66,121,169,121,muted,1.5)+
      txt(255,126,'最久没用',14,muted,600,'end');
    [['缺页','miss',.27],['置换','replace',.47]].forEach(([name,key,at],i)=>{
      const x=14+i*180, plus=now[key]>prev[key] && t>=at;
      out+=txt(x,156,name,15,ink,650,'start')+txt(x+58,157,t>=at?now[key]:prev[key],20,ink,800);
      if(plus)out+=fade(settle,box(x+81,137,42,25,'+1',i?red:yellow));
    });
    return out;
  }
  if (id===234 || id===238) {
    // SCAN needs the end stop, but the problem gives no track number for it.
    const scan=id===238;
    const route=scan?[105,110,170,180,195,null,68,45,35,12]:[55,39,16,100,124,126];
    const lengths=scan?[1.1,1.6,.9,.9,.9,2.1,1,.8,1]:[1.2,1.3,2.3,1.4,.8];
    const pos=clamp((progress-.03)/.91)*lengths.reduce((a,b)=>a+b,0);
    const x=v=>v===null?343:scan?12+v*1.56:21+(v-16)*2.8;
    let head=x(route[0]),dist=0,elapsed=0,done=0;
    out=line(14,81,346,81,muted,2);
    for(let k=0;k<42;k++)out+=line(16+k*8,77,16+k*8,85,muted,1);
    lengths.forEach((d,i)=>{
      const p=ramp(elapsed,elapsed+d*.84,pos);
      elapsed+=d;
      if(p===0)return;
      const a=route[i],b=route[i+1];
      head=lerp(x(a),x(b),p);
      out+=line(x(a),81,head,81,accent,4);
      if(!scan)dist+=Math.abs(a-b)*p;
      if(p===1)done=i+1;
    });
    const labels=scan?[12,35,45,68,105,110,170,180,195]:[16,39,55,100,124,126];
    labels.forEach(v=>{
      const rank=route.indexOf(v),y=(scan?[35,105,180]:[39,124]).includes(v)?128:107;
      const xp=x(v),visited=rank<=done;
      out+=line(xp,86,xp,y-14,muted,1)+dot(xp,81,5,visited?accent:muted);
      if(visited||rank===done+1) out+=box(xp-16,y-16,32,21,v,visited?green:yellow,14);
      else out+=txt(xp,y,v,14);
    });
    out+=box(head-16,32,32,27,'磁头',yellow,14)+line(head,59,head,75,ink,3)+dot(head,80,5,ink);
    if(scan) {
      out+=line(343,65,343,93,muted,3);
      const served=route.slice(1,done+1).filter(v=>v!==null);
      out+=title(done<5?'从 105 向右，走到边界':'到达边界后，向左返回')+
        note(served.length?served.join(' → '):'黄色标出下一个请求');
    } else {
      const terms=lengths.slice(0,done).map((_,j)=>Math.abs(route[j+1]-route[j]));
      out+=title((done===5?'完成寻道':route[done]+' → '+route[done+1])+'　累计移动 '+Math.round(dist));
      const travelled=Math.round(dist)-terms.reduce((a,b)=>a+b,0);
      if(terms.length && travelled>0)terms.push(travelled);
      out+=note(terms.length>1?terms.join(' + ')+' = '+Math.round(dist):
        terms.length?'55 − 39 = 16，接着去 16 号柱面':'先去最近的 39 号柱面');
    }
    return out;
  }
  if (id===99 || id===100) {
    const best=id===99,X=v=>15+6*v;
    const a=15*(ramp(.01,.13)-ramp(.32,.46)), b=30*ramp(.15,.29);
    const c=8*ramp(.55,.68),d=6*ramp(.76,.9);
    const left=a+(best?0:c)+d,right=15+b+(best?c:0);
    const free=progress<.3?[[a+b,55]]:[[left,15],[right,55]];
    const largest=Math.max(...free.map(([lo,hi])=>hi-lo));
    out=title((best?'最佳适应':'首次适应')+'　总容量 55 MB')+rect(15,65,330,39,blue,0);
    for(const [lo,hi] of free) {
      const len=hi-lo,x=X((lo+hi)/2),focus=progress>=.9 && len===largest;
      if(len<=0)continue;
      out+=rect(X(lo),65,len*6,39,focus?yellow:green,0);
      if(len>=5)out+=txt(x,90,Math.round(len),16,dark,700);
      else if(len>=.8)out+=line(x,105,x,113,muted,1)+txt(x,129,Math.round(len),14);
    }
    for(const [lo,len] of [[0,a],[15,b],[best?45:0,c],[best?0:8,d]]) {
      if(len>0)out+=rect(X(lo),65,6*len,39,blue,0,dark);
      if(len>4)out+=txt(X(lo+len/2),90,Math.round(len),16,dark,700);
    }
    const marks=[7.5,30,7.5,best?49:4,best?3:11];
    let mark=marks[0], index=0;
    [.14,.305,.505,.72].forEach((u,i)=>{
      mark+=(marks[i+1]-marks[i])*ramp(u-.02,u+.02);
      if(progress>=u)index=i+1;
    });
    const arrowX=X(mark);
    out+=txt(Math.max(50,Math.min(310,arrowX)),46,['放入 15','放入 30','回收 15','放入 8','放入 6'][index],14)+
      (index===2?arrow(arrowX,65,arrowX,50):arrow(arrowX,49,arrowX,64));
    return out+box(15,136,57,26,'已用',blue,14)+box(80,136,57,26,'空闲',green,14)+
      txt(345,155,'最大空闲 '+Math.round(largest)+' MB',15,ink,700,'end');
  }

  if (id>=101 && id<=103) {
    const choice=[0,2,3][id-101], starts=[60,200,270,390], sizes=[50,30,25,130];
    const first=id===101;
    const cursor=first?0:3*ramp(.23,.6)+(choice-3)*ramp(.66,.78);
    const head=progress<.76?'申请 20K · '+['从头找','找最小余量','找最大余量'][id-101]:'从 '+starts[choice]+'K 开始分配';
    out=title(head);
    starts.forEach((addr,i)=>{
      const len=sizes[i],y=33+i*33,width=len*1.5;
      const fit=first?(i?0:ramp(.32,.63)):ramp(.2+i*.127,.31+i*.127);
      const chosen=i===choice;
      out+=txt(67,y+18,addr+'K',14,ink,650,'end')+rect(78,y,width*ramp(.018*i,.18+i*.018),25,red,2);
      out+=fade(chosen?1:1-ramp(.7,.81),rect(78,y,30*fit,25,green,2));
      if(chosen)out+=rect(78,y,30*ramp(.78,.94),25,blue,2);
      out+=txt(286,y+18,len+'K',14,ink,650,'start');
    });
    const chosenY=29+choice*33;
    return out+arrow(10,46+cursor*33,25,46+cursor*33)+
      fade(ramp(.73,.88),rect(74,chosenY,8+sizes[choice]*1.5,33,'none',4,ink));
  }

  if ([120,126,127,143].includes(id)) {
    const sort=id===143,single=id===127;
    const [a,b]=single?[168,218]:sort?[50,171]:[124,236];
    const f=ramp(.31,.57);
    out=title(sort?'40 + 140 + 200 = 380 KB':single?'左侧空闲，右侧占用':'前后都空闲，回收中间的区域');
    out+=rect(15,57,330,32,single?blue:green,0)+rect(15,57,a-15,32,green,0)
      +rect(a,57,b-a,32,yellow,0)+rect(a,57,(b-a)*f,32,green,0)
      +fade(1-f,line(a,57,a,89,dark,1))+fade(single?1:1-f,line(b,57,b,89,dark,1));
    out+=fade(1-2*f,txt((15+a)/2,78,sort?'40':single?'空闲 30K':'空闲',15,dark)
      +txt((a+b)/2,78,single?'10K':sort?'回收 140':'回收',15,dark));
    out+=fade(single?1:1-2*f,txt((b+345)/2,78,single?'占用':sort?'空闲 200':'空闲',15,dark))+
      fade(2*f-1,txt(single?(15+b)/2:180,78,sort?'合并得 380 KB':single?'空闲 40K':'合并成 1 块空闲区',16,dark));
    if(single||sort)out+=txt(16,41,'20K')+txt(a,41,single?'50K':'60K')+txt(b,41,single?'60K':'200K');
    else out+=txt(69,42,'①')+txt(290,42,'②');
    out+=fade(1-f,moving(a,96,b,96,ramp(.01,.28)));
    if(sort){
      // Keep the merged interval above while the free list fills by size.
      [80,100,380].forEach((n,i)=>{
        const q=ramp(.55+i*.1,.71+i*.1);
        const x=15+i*112;
        const w=104*(n/380);
        out+=rect(x,111,w*q,22,i===0?yellow:green,2)+
          fade(q,txt(x+50,127,n+' KB',14,i===2?dark:ink));
      });
      return out+label([0,'60K + 140K = 200K，左右相邻'],[.46,'回收后剩 4 − 2 + 1 = 3 块'],[.83,'共 3 块，首块始址 500K，大小 80 KB']);
    }
    if(single) {
      const q=ramp(.58,.89);
      out+=txt(93,125,'始址 20K',15)+txt(250,125,'大小 '+Math.round(30+10*q)+'K',15);
      return out+label([0,'30K + 10K = 40K'],[.7,'只改前一项的大小，始址不变']);
    }
    out+=fade(ramp(.58,.79),txt(91,121,'只挨一侧 → 不变'))+
      fade(ramp(.7,.9),txt(269,121,'两侧占用 → 多 1 块'));
    return out+label([0,'绿色表示空闲，现在有两块'],[.5,'两侧都空闲 → 2 块变 1 块，少了 1 块']);
  }
  if(id>=93 && id<=95) {
    const items=id===95?['段表','页表','数据']:[id===93?'页表':'段表','数据'];
    const time=progress*items.length;
    const x=i=>items.length===3?90+i*108:110+i*181;
    let n=0;
    out=txt(10,86,'CPU',15,ink,750,'start');
    items.forEach((item,i)=>{
      const p=ramp(i+.02,i+.67,time),done=p===1;
      if(done)n++;
      const a=i?x(i-1)+35:47,b=x(i)-35;
      out+=rect(x(i)-35,42,70,78,done?green:blue,6);
      for(let j=0;j<3;j++)out+=rect(x(i)-28,49+j*22,56,18,j===1&&done?yellow:wash,2);
      out+=txt(x(i),86,item,15,done?dark:ink)+moving(a,81,b,81,p);
      out+=fade(ramp(.72,1,p),txt(x(i),32,'第 '+(i+1)+' 次',14));
    });
    return out+note(n===items.length?items.map(()=>1).join(' + ')+' = '+n+' 次访存':
      '已访存 '+n+' 次，接着'+(items[n]==='数据'?'读数据':'查'+items[n]));
  }

  if(id===104 || id===105) {
    const dyn=id===105,f=ramp(.27,.57),q=ramp(.59,.9);
    const operand=dyn||f<.75?'1000':q<.5?'基址 + 1000':'6000';
    out=title((dyn?'动态':'静态')+'重定位 · 假设基址为 5000');
    out+=rect(35,36,290,37,blue,4)+txt(103,60,'LOAD  R1，',18,dark,700);
    out+=rect(159,36,166*ramp(0,.22),37,yellow,4)+txt(242,60,operand,17,dark,750);
    out+=fade(1-ramp(.52,.63),box(lerp(39,dyn?39:201,f),87,82,30,'基址',green));
    out+=fade(f*(1-ramp(.52,.63)),arrow(dyn?81:242,87,dyn?81:242,74));
    out+=fade(ramp(.63,.67),moving(46,109,310,109,q)+txt(46,135,'5000')+txt(310,135,'6000')+
      txt(lerp(46,310,q),97,'+'+Math.round(1000*q),14));
    return out+label([0,'1000 表示偏移量'],[.29,dyn?'装入时保留指令，基址单独存放':'装入时把基址加到第二个操作数'],
      [.69,dyn?'指令仍写 1000，运行时访问 6000':'指令写入 5000 + 1000 = 6000']);
  }

  if(id===140 || id===142) {
    const page=id===140,q=ramp(.67,.9);
    out=title(page?'两张页表，共用物理页框':'两张段表，共用一段内存');
    for(let i=0;i<2;i++){
      const x=14+i*216,p=ramp(.24+i*.15,.56+i*.15);
      const y=37-13*(1-ramp(i*.06,.23+i*.06));
      out+=box(x,y,116,34,(page?['R 的页 1','S 的页 4']:['P1 的段 2','P2 的段 5'])[i],blue);
      out+=moving(x+58,y+34,146+i*68,99,p);
    }
    return out+box(112-q*18,99,136+36*q,34,page?'物理页框 6':'共享段 S',green)+
      label([0,'各用自己的编号'],[.34,'查询两条映射'],[.67,page?'页号可不同，页框号相同':'段号不必相同']);
  }

  if([129,137,190].includes(id)) {
    const hex=id===190,addr=hex?'0A6FH':'0',page=hex?2:0,off=hex?'26FH':'0',frame=hex?11:2;
    const p=ramp(.14,.38), q=ramp(.4,.68), join=ramp(.69,.88);
    out=title(hex?'0A6FH ÷ 400H　每页 1 KB':'0 ÷ 4096　每页 4 KB');
    out+=box(47-36*p,30,125,29,'页号 '+page,blue)+box(188+36*p,30,125,29,'偏移 '+off,yellow);
    const tabs=hex?[3,7,11,10]:[2],base=hex?11:16,step=hex?59:0;
    const col=hex?52:112,target=base+col/2+page*step;
    out+=moving(73,60,target,78,q);
    tabs.forEach((v,i)=>{
      out+=box(base+i*step,79,col,27,hex?i+'→'+v:'页 0 → 块 2',
        q>.01&&i===Math.floor(page*q)?green:blue,14);
    });
    out+=moving(286,60,286,111,join);
    out+=fade(join,txt(286,129,'+ '+off,15));
    out+=fade(q,txt(target,129,hex?'11 × 400H':'2 × 4096',15));
    return out+label([0,hex?'1 KB = 1024 B = 400H':'4 × 1024 B = 4096 B'],
      [.23,addr+' ÷ '+(hex?'400H':'4096')+'，商 '+page+' 余 '+off],
      [.49,'查页表，页 '+page+' 对应物理块 '+frame],
      [.78,hex?'2C00H + 26FH = 2E6FH':'2 × 4096 + 0 = 8192']);
  }

  if(id===130 || id===133) {
    const bad=id===130,off=bad?400:154;
    out=title('段号 2　段内偏移 '+off);
    out+=box(11,33,75,31,'段 2',blue)+moving(86,49,136,49,ramp(.02,.3))+
      box(136,33,214,31,bad?'基址 4000　段长 300':'基址 480K　段长 20K',green);
    const split=bad?228:329,start=31,end=bad?294:33.25;
    const width=(split-start)*ramp(.28,.6),x=lerp(start,end,ramp(.57,.88));
    out+=rect(start,92,width,15,green,2)+txt(start,129,bad?'0':'480K')+
      txt(split,129,bad?'300':'500K');
    if(bad)out+=rect(split,92,103*ramp(.48,.64),15,red,2);
    out+=fade(ramp(.54,.65),dot(x,99,6,ink)+txt(x,85,bad?'400':'+154'));
    if(!bad) {
      // Only 2.25 px at the scale of the segment. Magnify the displacement.
      out+=fade(ramp(.65,.78),moving(79,119,238,119,ramp(.67,.93))+txt(159,105,'放大段首',14,dark));
    }
    return out+label([0,'用段号查基址和段长'],[.29,bad?'合法偏移为 0 到 299':'154 小于 20K，可以访问'],
      [.78,bad?'400 ≥ 300，发生越界异常':'物理地址 = 480K + 154']);
  }

  if(id===128) {
    const bits='00100000010100000001',q=ramp(.42,.68);
    out=title('20501225H　保留偏移 225H');
    for(let i=0;i<20;i++){
      const j=Math.floor(i/4),p=ramp(.06+.055*j,.3+.055*j);
      const x=lerp(21+65*j+15*(i%4),18+15.5*i+(i>=10?14:0),q);
      if(i%4===0)out+=txt(43.5+65*j,45,'20501'[j],17);
      out+=fade(p,box(x-7,lerp(48,57,p),14,27,bits[i],i<10||q<.5?blue:green,15));
    }
    out+=fade(q,line(172,52,172,89,ink,2));
    const p=ramp(.67,.9);
    for(const i of [0,1]) {
      const x=i?259:88;
      out+=fade(q,moving(x,84,x,99,p));
      out+=fade(p,box(x-69,100,138,30,i?'页号 101H':'目录号 081H',i?green:blue,15));
    }
    return out+label([0,'取前 20 位 20501H'],[.21,'每个十六进制数字展开为 4 位'],
      [.5,'在第 10 位后分开'],[.79,'目录号 10 位，页号 10 位']);
  }

  if([114,123,188,189].includes(id)) {
    const small=id===114,all=id===188;
    const n=small?15:32,left=small?4:id===123?8:id===189?23:0,step=326/n;
    out=title({114:'16 页，每页 2048 B',123:'32 位地址，段号占 8 位',
      188:'32 位地址，每位可取 0 或 1',189:'每页 512 B，地址共 32 位'}[id]);
    for(let i=0;i<n;i++){
      const x=13+i*step+(i>=left?8:0);
      const k=id===189?n-1-i:i;
      const p=clamp(ramp(.02,.57)*n-k);
      out+=rect(x,52,step-1,30,wash,1,muted)+rect(x,82-30*p,step-1,30*p,i<left?blue:green,1);
    }
    if(left){
      out+=txt(13+left*step/2,44,(id===123?'段号 ':'页号 ')+left+' 位',14)+
        txt(21+(left+n)*step/2,44,'偏移 '+(n-left)+' 位',14);
    }else out+=txt(180,44,'一共 32 位');
    const runs=all?4:id===123?16:8;
    const f=ramp(.52,.91);
    for(let j=0;j<runs;j++) {
      const x=18+j*324/runs, width=324/runs-2;
      out+=rect(x,99,width,30,wash,3,muted)+rect(x,99,width*clamp(f*runs-j),30,blue,3);
      if(small||all)out+=fade(clamp(f*runs-j),txt(x+width/2,119,all?'1 GiB':'2K',14,dark));
    }
    if(id===189||id===123)out+=fade(ramp(.87,.93),txt(180,119,id===189?'每格代表 2^20 项':'每格 1 MB',14,dark));
    const captions={
      114:['16 页需要 4 位页号','2048 字节需要 11 位偏移','4 + 11 = 15 位，8 × 2 KB = 16 KB'],
      123:['32 − 8 = 24 位','偏移能表示 2²⁴ 个位置','2²⁴ B = 16 MB'],
      188:['每位都有两种取值','一共有 2³² 种组合','每个地址 1 B，2³² B = 4 GiB'],
      189:['2^9 = 512 字节','32 − 9 = 23 位','每个页号一项，共 2²³ 项']
    }[id];
    return out+label([0,captions[0]],[.3,captions[1]],[.68,captions[2]]);
  }
  if([157,158,168].includes(id)) {
    const use=id===168?[10,99.7,5]:[20,97,5];
    const fix=ramp(.7,.93),expand=id===157?0:66*fix;
    const swap=(1-Math.cos(Math.PI*4*clamp((progress-.2)/.48)))/2;
    use.forEach((n,i)=>{
      const x=[8,107,251][i],w=[87,133,100][i];
      out+=txt(x+w/2,19,['CPU ','对换盘 ','其他 '][i]+n+'%',14)+
        rect(x,25,w,10,wash,3,muted)+rect(x,25,w*n/100*ramp(.01,.23),10,i===1?yellow:blue,3);
    });
    out+=rect(12,44,103+expand,87,wash,6,muted)+txt(64+expand/2,62,'内存')+
      rect(253,44,95,87,wash,6,muted)+txt(300,62,'对换盘');
    out+=fade(1-fix,arrow(121,80,244,80)+arrow(244,111,121,111));
    out+=box(lerp(36,273,swap),68,55,26,'页 A',green);
    if(id===157)out+=fade(ramp(.65,.7)*(1-ramp(.71,.77)),box(36,99,55,26,'其他',blue));
    out+=box(lerp(lerp(273,36,swap),id===157?36:111,fix),99-31*(expand/66),55,26,'页 B',yellow);
    return out+label([0,'磁盘忙，CPU 却在等'],[.27,'常用页来回换，频繁缺页导致抖动'],
      [.72,id===157?'减少同时运行的进程':id===158?'扩充物理内存，留住常用页':'I、III　增大内存，减少并发进程']);
  }

  if(id===169 || id===186) {
    const win=id===169,seq=win?[6,0,3,2,3,2]:[2,1,2,3,1],unique=[...new Set(seq)];
    const dx=320/seq.length,w=320/unique.length;
    out=title(win?'取 t 前 6 次访问，合并重复页':'首次访问一定缺页');
    seq.forEach((v,i)=>{
      const x=20+dx*(i+.5),first=seq.indexOf(v)===i,to=20+w*(unique.indexOf(v)+.5);
      const j=win?seq.length-1-i:i;
      const f=clamp(ramp(.01,.38)*seq.length-j),q=ramp(.36+i*.055,.6+i*.055);
      out+=box(x-21,35,42,31,v,(first||win)&&f>.5?yellow:blue,18);
      out+=fade(ramp(.35,.42),moving(x,66,to,95,q));
      if(first)out+=fade(q,box(to-24,96,48,30,v,green,18));
    });
    if(win)out+=line(340,28,340,72,ink)+txt(346,88,'t')+
      fade(1-ramp(.33,.44),moving(336,80,22,80,ramp(.01,.38)));
    out+=line(55,132,55+250*ramp(.78,.95),132,accent,3);
    return out+(win?label([0,'从 t 往前数 6 次'],[.38,'同一个页号只留一次'],[.78,'工作集 = {6, 0, 3, 2}']):
      label([0,'黄色标出每一页的首次访问'],[.5,'3 种页号，至少缺页 3 次'],[.8,'n 种页号，至少缺页 n 次']));
  }

  if(id===180) {
    const a=ramp(.02,.28),m=ramp(.3,.61),q=ramp(.65,.94);
    out=title('先按访问位 A，再按修改位 M');
    ['00','01','10','11'].forEach((v,i)=>{
      const x=18+83*i;
      const y=68+((i<2?-16:16)*a*(1-m)+(i%2?15:-15)*m)*(1-q);
      const focus=progress<.32?i<2:progress<.65?i%2===0:q*4>=i;
      out+=box(x,y,72,36,v,focus?green:blue,19);
      if(i<3)out+=fade(q,arrow(x+72,y+18,x+82,y+18));
      out+=fade(m,txt(x+36,y-8,i%2?'需写回':'未修改',14));
    });
    return out+label([0,'A = 0，最近没用过，优先淘汰'],[.32,'同组先选 M = 0，不必写回'],
      [.68,'淘汰顺序　00 → 01 → 10 → 11']);
  }

  if(id===181) {
    const x=n=>20+n*20,limit=x(10),p=ramp(.02,.43);
    out=title('最佳算法缺页 10 次，其他算法至少 10 次');
    out+=rect(20,86,200,13,red,0)+rect(limit,86,119,13,green,0)+line(limit,52,limit,116,ink,2);
    for(let i=0;i<=16;i+=2)out+=txt(x(i),129,i,14);
    const u=lerp(20,limit,p);
    out+=box(u-19,32,38,24,Math.round((u-20)/20),yellow)+arrow(u,56,u,84);
    [15,9,6,8].forEach((n,i)=>{
      const q=ramp(.44+.065*i,.69+.065*i);
      out+=fade(q*(n<10?1-ramp(.87,.96):1),txt(x(n),69,n,14)+dot(x(n),78,5,n<10?muted:accent));
    });
    return out+label([0,'10 次是下界，可以等于或高于它'],[.65,'只有 15 次不低于 10 次']);
  }

  if(id===182) {
    out=title('顺序读完同一段 8 KB 数据');
    for(let j=0;j<=1;j++) {
      const n=j?4:8,y=43+j*54,size=280/n,p=ramp(.03+.46*j,.45+.46*j);
      out+=txt(33,y+21,j?'2 KB':'1 KB');
      for(let i=0;i<n;i++) {
        const x=63+i*size;
        out+=rect(x,y,size-3,31,blue,3)+rect(x,y,(size-3)*clamp(p*n-i),31,green,3)+txt(x+(size-3)/2,y+21,i+1,15,dark);
      }
      out+=dot(63+280*p,y-6,4,accent);
    }
    return out+label([0,'每次装入 1 KB，要 8 次'],[.48,'改为每次装入 2 KB'],[.8,'页大小翻倍，缺页从 8 次减到 4 次']);
  }

  if(id===246) {
    out=title('快表查找 0.5 μs，每次访存 2 μs');
    for(let i=0;i<2;i++){
      const y=34+i*43,p=ramp(.01+.26*i,.26+.26*i),duration=i?4.5:2.5;
      out+=txt(9,y+18,i?'未命中':'命中',14,ink,600,'start');
      const actions=i?['快','页表','数据']:['快','数据'];
      actions.forEach((v,j)=>{
        const a=j?2*j-1.5:0,len=j?2:.5,x=61+49*a,width=49*len;
        out+=rect(x,y,width-1,29,wash,2,muted)+rect(x,y,(width-1)*clamp((p*duration-a)/len),29,[yellow,blue,green][j],2)
          +txt(x+width/2,y+20,v,14,p*duration>a+len*.6?dark:ink);
      });
      out+=txt(347,y+20,(p*duration).toFixed(1)+' μs',15,ink,700,'end');
    }
    const weight=ramp(.51,.82);
    out+=fade(weight,txt(57,130,'80%')+txt(321,130,'20%'));
    for(let i=0;i<10;i++)out+=rect(86+i*20,115,18,17*clamp(weight*10-i),i<8?green:blue,2);
    return out+label([0,'命中　0.5 + 2 = 2.5 μs'],[.26,'未命中　0.5 + 2 + 2 = 4.5 μs'],
      [.55,'每 10 次访问，平均有 8 次命中'],[.79,'2.5 × 80% + 4.5 × 20% = 2.9 μs']);
  }
  return '';
}
