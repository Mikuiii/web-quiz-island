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
  174: lruTrace('18178272183821317137'),
  179: lruTrace('012705350276')
};

// For an eviction question, walk backwards until four distinct pages are known.
// Keep the original tape fixed so a duplicate can point to its later occurrence.
const evictionTape = '2029342824845';
const visits = [];
const lastUsed = new Map();
for(let i=evictionTape.length-1;i>=0 && lastUsed.size<4;i--){
  const page=evictionTape[i], later=lastUsed.get(page);
  if(later===undefined) lastUsed.set(page,i);
  visits.push({page,i,later,slot:5-lastUsed.size});
}
function rewindLRU(t, {txt,rect,line,dot,arrow,fade,lerp,ease,explain}){
  const at=(a,b)=>ease((t-a)/(b-a));
  const ink='var(--ink)', muted='var(--secondary)', teal='var(--teal)';
  const dark='#123d45', mint='#93e3d4', gold='#ffcd8a', blue='#c8dbff';
  const cell=i=>14+23.5*i, slot=i=>36+72*i;
  const starts=[0,.115,.23,.35,.515];
  const selected=starts.filter(v=>v<=t).length-1;
  const current=visits[selected], before=visits[Math.max(0,selected-1)];
  const drop=at(.72,.812), skip=at(.35,.39);
  const victim=visits.at(-1);
  const next=343;
  let svg=txt(5,15,'访问序列',13,muted,600,'start')+txt(175,15,'← 从右往左回看',13,muted)
    +txt(355,15,'新请求',13,teal,700,'end');
  for(let i=0;i<evictionTape.length;i++){
    const x=cell(i), read=i>=current.i;
    const old=i===victim.i && t>=.62;
    const duplicate=visits.some(v=>v.i===i && v.later!==undefined && read);
    const fill=old||duplicate?gold:i===current.i?mint:read?blue:'var(--rule)';
    svg+=rect(x-10.5,25,21,26,fill,5)+txt(x,43,evictionTape[i],16,read?dark:muted,700);
  }
  svg+=rect(next-12,25,24,26,mint,5)+txt(next,43,7,16,dark,750);
  const pointer=cell(lerp(before.i,current.i,at(starts[selected],starts[selected]+.025)));
  svg+=fade(1-at(.62,.68),line(pointer-3,20,pointer,23,teal)+line(pointer,23,pointer+3,20,teal));
  for(const [j,visit] of visits.entries()){
    const x=cell(visit.i);
    if(visit.later!==undefined){
      const end=cell(visit.later);
      svg+=fade(skip,line(x-7,46,x+7,30,'#a84917',2));
      svg+=fade(skip*(1-at(.505,.555)),
        `<path d="M${x} 52 Q${(x+end)/2} 84 ${end} 52" fill="none" stroke="#cf7627" stroke-width="2" stroke-dasharray="4 2"/>`
        +txt(x-31,67,'跳过',14,muted));
      continue;
    }
    const u=at(starts[j]+.015,starts[j]+.102);
    const target=slot(visit.slot), old=visit===victim&&t>=.62;
    const endpoint=lerp(x,target,u);
    svg+=fade(u*(1-drop),`<path d="M${x} 52 C${x} 70 ${target} 72 ${target} 88" fill="none" stroke="${old?'#d28131':teal}" stroke-opacity="${old?1:.5}" stroke-width="1.6"/>`);
    svg+=fade(u*(1-u)*4,dot(endpoint,52+36*u,4,teal));
  }
  svg+=fade(1-at(.685,.72),txt(36,111,'页框',14,muted));
  for(let i=1;i<=4;i++){
    svg+=rect(slot(i)-30,87,60,42,'var(--wash)',7,'var(--muted)');
    if(!visits.some((v,j)=>v.slot===i && v.later===undefined && t>=starts[j]+.04))
      svg+=txt(slot(i),113,'?',16,muted);
  }
  for(const [j,v] of visits.entries()){
    if(v.later!==undefined)continue;
    const a=at(starts[j]+.03,starts[j]+.105);
    const x=lerp(cell(v.i),slot(v.slot)-72*drop,a);
    const y=lerp(63,108,a)-(v===victim?9*Math.sin(drop*Math.PI):0);
    const old=v===victim&&t>=.62, w=lerp(22,60,a), h=lerp(22,42,a);
    const tile=old&&drop>.9?
      `<rect x="${x-w/2}" y="${y-h/2}" width="60" height="42" rx="7" fill="${gold}" fill-opacity=".18" stroke="#cd8627" stroke-dasharray="4 3"/>`:
      rect(x-w/2,y-h/2,w,h,old?gold:blue,7);
    svg+=fade(a,tile+txt(x,y+5-8*a,v.page,16+4*a,old&&drop>.9?ink:dark,750)
      +fade(ease((a-.78)/.22),txt(x,y+15,'第'+(v.i+1)+'次',13,old&&drop>.9?ink:dark)));
  }
  const u=at(.812,.91), x=lerp(next,slot(4),u), y=lerp(68,108,u), w=22+38*u;
  svg+=fade(u,rect(x-w/2,y-12-9*u,w,24+18*u,mint,7)+txt(x,y+4-7*u,'7',20,dark,750))
    +fade(at(.89,.915),txt(slot(4),123,'第14次',13,dark));
  svg+=fade(drop,txt(36,154,'换出',14,muted,700));
  svg+=txt(slot(1),154,'最久未用',14,muted)+arrow(146,149,285,149,muted,1.5)+txt(slot(4),154,'最近用过',14,muted);
  const steps=['最后访问了 *5*，先记下它。','向左找到 *4*，已找到两个不同页。','再找到 *8*，还差一页。',
    '同是 4，保留更近的 *第 12 次*。','已找齐 *4 个不同页*，停止回看。'];
  explain(t<.62?steps[selected]:t<.72?'*2* 最后出现在第 9 次，离现在最远。':t<.812?'7 不在内存里，先换出 *2*。':'淘汰 *2*，调入 *7*。');
  return svg;
}

function memoryFilm(id, progress, tools) {
  const {txt, rect, line, dot, arrow, clamp, ease, lerp, explain, trace, focus} = tools;
  if (id===167) return rewindLRU(progress,tools);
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
    line(x, y, u, v, muted, 1) + fade(Math.min(1,p*6),trace(x,y,u,v,p,color));
  let out = '';
  // Keep the board on screen. A changing caption is only a label on the board.
  const label = (...cues) => cues.map(([start,value],i) => fade(
    ramp(start,start+.035) * (i===cues.length-1?1:1-ramp(cues[i+1][0]-.035,cues[i+1][0])),
    note(value))).join('');
  // Each access leaves its own marker. The left edge is the eviction end.
  if (pageRequests[id]) {
    const requests=pageRequests[id], count=requests.length;
    const step=Math.min(count-1,Math.floor(progress*count));
    const phase=progress*count-step;
    const part=(a,b)=>ramp(a,b,phase);
    const now=requests[step], prev=requests[step-1]||{frames:[],miss:0,replace:0};
    const page=now.seq[step], hit=prev.frames.includes(page), evict=now.removed!=null;
    const tape=i=>11+(i+.5)*338/count, slot=i=>36+i*72, tile=Math.min(24,338/count-1);
    const raised=part(.13,.31), shift=part(.31,.64), land=part(.65,.83);
    // The highlighted number and the caption must change on the very same frame.
    const cursor=tape(step), size=tile*(.76+.24*part(0,.12));
    out=rect(cursor-size/2,2,size,24,yellow,4);
    requests.forEach((v,i)=>{
      out+=txt(tape(i),20,v.seq[i],16,i===step?dark:i<step?ink:muted,700);
      if(i>step || (i===step&&phase<.24))return;
      const miss=v.miss!==(requests[i-1]?.miss||0);
      if(miss)out+=dot(tape(i),30,3.2,'#ce8220');
      else out+=line(tape(i)-2,30,tape(i)+2,30,accent,2);
      if(v.removed!=null && (i<step || phase>=.42))out+=rect(tape(i)-4,34,8,3,red,1);
    });
    for(let i=1;i<=4;i++){
      out+=rect(slot(i)-29,75,58,33,wash,6,muted);
      if(i<=4-prev.frames.length)out+=fade(i<=4-now.frames.length?1:1-raised,txt(slot(i),97,'空',14,muted));
    }
    const pos=(frames,v)=>slot(4-frames.indexOf(v));
    prev.frames.forEach(v=>{
      if(v===page)return;
      const gone=v===now.removed, old=pos(prev.frames,v);
      const x=gone?lerp(old,slot(0),part(.16,.42)):lerp(old,pos(now.frames,v),shift);
      const y=75-(gone?Math.sin(part(.16,.42)*Math.PI)*6:0);
      const keep=step===count-1?1:1-part(.86,1);
      out+=fade(gone?keep:1,box(x-29,y,58,33,v,gone&&phase>=.1?red:blue,19));
      if(gone)out+=fade(part(.38,.52)*keep,txt(slot(0),126,'换出',14,muted));
    });
    const sourceX=hit?pos(prev.frames,page):tape(step);
    const x=lerp(sourceX,slot(4),shift), y=hit?75-37*(raised-land):38+37*land;
    const width=hit?58:Math.min(58,2*Math.min(x-2,358-x),tile+(58-tile)*raised);
    if(!hit)out+=fade(raised*(1-shift),line(sourceX,35,sourceX,43,accent,2));
    out+=fade(hit?1:raised,box(x-width/2,y,width,33,page,hit||land===1?green:yellow,19));
    out+=txt(slot(1),126,'最久未用',14,muted)+arrow(147,121,284,121,muted,1.4)+txt(slot(4),126,'最近用过',14,muted);
    const fault=phase>=.24?now.miss:prev.miss, swaps=phase>=.42?now.replace:prev.replace;
    out+=txt(42,155,(step+1)+' / '+count,14,muted);
    out+=dot(102,150,4,'#ce8220')+txt(146,155,'缺页 '+fault,16,id===174?accent:ink,700);
    out+=rect(230,148,10,5,red,1)+txt(276,155,'置换 '+swaps,16,id===179?accent:ink,700);
    const hold=step===count-1?1:1-part(.88,1);
    if(!hit)out+=fade(part(.24,.31)*hold,box(179,139,32,22,'+1',yellow,14));
    if(evict)out+=fade(part(.42,.49)*hold,box(310,139,32,22,'+1',red,14));
    const reason=hit?'页 '+page+' 已在内存，*命中*，只更新顺序。':evict?
      '页框已满，换出 *'+now.removed+'*，缺页和置换各加 1。':'页 '+page+' 未命中，有空位，*只记缺页*。';
    explain(step===count-1&&phase>.82?'共 *'+fault+' 次缺页*，其中 '+(fault-swaps)+' 次用了空位，*'+swaps+' 次置换*。':reason);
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
    // Keep both sweeps visible. The return stroke sits above the outward stroke.
    if(scan){
      out+=line(x(105),72,done<5?head:343,72,accent,2);
      if(done>=5)out+=trace(343,66,head,66,1,'#cf8226');
    }else{
      out+=trace(x(55),70,done<2?head:x(16),70,1,accent);
      if(done>=2)out+=trace(x(16),65,head,65,1,'#cf8226');
    }
    out+=box(head-16,32,32,25,'磁头',yellow,14)+line(head,57,head,75,ink,2)+dot(head,80,5,ink);
    if(scan) {
      out+=line(343,65,343,93,muted,3);
      const served=route.slice(1,done+1).filter(v=>v!==null);
      explain(done<4?'沿当前方向，依次服务 *大号磁道*。':done<5?'继续到磁盘边界，*边界不计作请求*。':
        done<9?'折返后，按 *从大到小* 处理剩余请求。':'最后到达 *12 道*，共服务了 8 个请求。');
      out+=title(done<5?'从 105 向右，走到边界':'到达边界后，向左返回')+
        note(served.length?served.join(' → '):'黄色标出下一个请求');
    } else {
      const terms=lengths.slice(0,done).map((_,j)=>Math.abs(route[j+1]-route[j]));
      const from=route[done], to=route[done+1];
      explain(done===5?'每段距离取绝对值，相加共 *149 道*。':
        '从 '+from+' 看，最近的是 *'+to+'*，相距 '+Math.abs(to-from)+' 道。');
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
    const reason=best?
      ['8 MB 选更紧凑的 *10 MB*，余 2 MB。','2 MB 放不下，6 MB 从 *15 MB* 里分。','比较 9 和 2，最大空闲区是 *9 MB*。']:
      ['从低址开始，*15 MB* 先满足 8 MB。','余下 7 MB 仍够用，再划走 *6 MB*。','低址余 1 MB，尾部仍有 *10 MB*。'];
    explain(progress<.3?'蓝色是已用空间，先后占用 *15、30 MB*。':progress<.505?'释放前 15 MB，空闲区被 30 MB 隔开。':
      reason[progress<.72?0:progress<.91?1:2]);
    if(progress>.46){
      const lo=progress>.91?(best?left:right):index===3&&best?45:!best&&index===4?8:0;
      const hi=lo>=45?55:15;
      out+=trace(X(lo),60,X(hi),60,ramp(.46,.54),accent,2);
    }
    out+=txt(Math.max(50,Math.min(310,arrowX)),46,['放入 15','放入 30','回收 15','放入 8','放入 6'][index],14)+
      (index===2?arrow(arrowX,65,arrowX,50):arrow(arrowX,49,arrowX,64));
    return out+box(15,136,57,26,'已用',blue,14)+box(80,136,57,26,'空闲',green,14)+
      txt(345,155,'最大空闲 '+Math.round(largest)+' MB',15,ink,700,'end');
  }

  if (id>=101 && id<=103) {
    const choice=[0,2,3][id-101], starts=[60,200,270,390], sizes=[50,30,25,130];
    const first=id===101;
    const cursor=first?0:Math.min(3,Math.max(0,(progress-.2)/.127))+(choice-3)*ramp(.66,.78);
    const head=progress<.76?'申请 20K · '+['从头找','找最小余量','找最大余量'][id-101]:'从 '+starts[choice]+'K 开始分配';
    const checking=Math.min(3,Math.max(0,Math.floor((progress-.2)/.127)));
    const inspect=first||progress>.71?choice:checking;
    const reason=['遇到第一个足够大的区就停。','比较剩余量，*5K* 是最小值。','比较剩余量，*110K* 是最大值。'][id-101];
    explain(progress<.2?'左侧是始址，右侧是空闲区大小。':progress<.71?
      sizes[inspect]+'K 划走 20K，还剩 *'+(sizes[inspect]-20)+'K*。':progress<.88?reason:
      '取选中行的*左端始址 '+starts[choice]+'K*。');
    out=title(head);
    starts.forEach((addr,i)=>{
      const len=sizes[i],y=33+i*33,width=len*1.5;
      const fit=first?(i?0:ramp(.32,.63)):ramp(.2+i*.127,.31+i*.127);
      const chosen=i===choice;
      out+=txt(67,y+18,addr+'K',14,ink,650,'end')+rect(78,y,width*ramp(.018*i,.18+i*.018),25,red,2);
      out+=fade(chosen?1:1-ramp(.7,.81),rect(78,y,30*fit,25,green,2));
      if(chosen)out+=rect(78,y,30*ramp(.78,.94),25,blue,2);
      if(fit===1&&progress>.24){
        out+=line(108,y+28,78+width,y+28,chosen&&progress>.71?accent:muted,1.7);
        out+=txt(315,y+18,'余 '+(len-20)+'K',14,chosen&&progress>.71?accent:ink,650);
      }else out+=txt(315,y+18,len+'K',14,ink,650);
    });
    const chosenY=29+choice*33;
    return out+arrow(10,46+cursor*33,25,46+cursor*33)+
      fade(ramp(.73,.88),rect(74,chosenY,8+sizes[choice]*1.5,33,'none',4,ink));
  }

  if ([120,126,127,143].includes(id)) {
    const sort=id===143,single=id===127;
    const [a,b]=single?[168,218]:sort?[50,171]:[124,236];
    const f=ramp(.31,.57);
    explain(progress<.31?'先看黄色回收区的*左右邻居*。':progress<.57?
      (single?'只接左侧，向右扩展它的长度。':'两侧都空闲，擦去*两条内部分界*。'):
      sort?'再按容量重排，*80 KB* 排在最前。':single?'从 *20K* 开始，长度增加 10K。':
      id===126?'两条旧表项合为一条，空闲表*少一项*。':'只数空闲块，原来 2 块，现在 *1 块*。');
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
    out+=fade(f,trace(a,94,15,94,f)+trace(b,94,single?b:345,94,f));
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
    const step=Math.min(items.length-1,Math.floor(time));
    const lookup=id===95?['段号定位段表项，得到*页表起址*。','页号定位页表项，得到*物理块号*。','块号和偏移合成地址，才读到*数据*。']:
      id===94?['用段号查*基址和段长*，这次也访问了内存。','偏移合法，基址加偏移才是*数据地址*。']:
      ['先用页号查*物理块号*，页表也在内存中。','保留页内偏移，按物理地址读*数据*。'];
    explain(time>items.length-.24?'查表 '+(items.length-1)+' 次、读数据 1 次，共 *'+items.length+' 次*。':lookup[step]);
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
      if(p>0)out+=fade(p,focus(x(i)-36,41,72,80,accent));
      out+=fade(ramp(.72,1,p),txt(x(i),32,'第 '+(i+1)+' 次',14));
    });
    return out+note(n===items.length?items.map(()=>1).join(' + ')+' = '+n+' 次访存':
      '已访存 '+n+' 次，接着'+(items[n]==='数据'?'读数据':'查'+items[n]));
  }

  if(id===104 || id===105) {
    const dyn=id===105,f=ramp(.27,.57),q=ramp(.59,.9);
    const operand=dyn||f<.75?'1000':q<.5?'基址 + 1000':'6000';
    explain(progress<.28?'指令中给出的是*逻辑地址*。':progress<.63?
      (dyn?'装入时，*5000* 留在重定位寄存器。':'装入程序直接修改*指令的地址字段*。'):
      (dyn?'运行时硬件加上基址，指令仍为 *1000*。':'装入后指令中已是物理地址 *6000*。'));
    out=title((dyn?'动态':'静态')+'重定位 · 假设基址为 5000');
    out+=rect(35,36,290,37,blue,4)+txt(103,60,'LOAD  R1，',18,dark,700);
    out+=rect(159,36,166*ramp(0,.22),37,yellow,4)+txt(242,60,operand,17,dark,750);
    out+=fade(ramp(.3,.56),focus(158,35,168,39,dyn?accent:'#c08027'));
    out+=fade(1-ramp(.52,.63),box(lerp(39,dyn?39:201,f),87,82,30,'基址',green));
    out+=fade(f*(1-ramp(.52,.63)),arrow(dyn?81:242,87,dyn?81:242,74));
    out+=fade(ramp(.63,.67),moving(46,109,310,109,q)+txt(46,135,'5000')+txt(310,135,'6000')+
      txt(lerp(46,310,q),97,'+'+Math.round(1000*q),14));
    return out+label([0,'1000 表示偏移量'],[.29,dyn?'装入时保留指令，基址单独存放':'装入时把基址加到第二个操作数'],
      [.69,dyn?'指令仍写 1000，运行时访问 6000':'指令写入 5000 + 1000 = 6000']);
  }

  if(id===140 || id===142) {
    const page=id===140,q=ramp(.67,.9);
    const unit=page?'页':'段';
    explain(progress<.26?'两个进程各有一张*'+unit+'表*。':progress<.67?
      '沿两条映射向下看，左、右的'+unit+'号不同。':'两条线指向*同一'+(page?'物理页框':'物理段')+'*，所以能共享。');
    out=title(page?'两张页表，共用物理页框':'两张段表，共用一段内存');
    for(let i=0;i<2;i++){
      const x=14+i*216,p=ramp(.24+i*.15,.56+i*.15);
      const y=37-13*(1-ramp(i*.06,.23+i*.06));
      out+=box(x,y,116,34,(page?['R 的页 1','S 的页 4']:['P1 的段 2','P2 的段 5'])[i],blue);
      out+=moving(x+58,y+34,146+i*68,99,p);
    }
    return out+box(112-q*18,99,136+36*q,34,page?'物理页框 6':'共享段 S',green)+fade(q,focus(91,96,178,40))+
      label([0,'各用自己的编号'],[.34,'查询两条映射'],[.67,page?'页号可不同，页框号相同':'段号不必相同']);
  }

  if([129,137,190].includes(id)) {
    const hex=id===190,addr=hex?'0A6FH':'0',page=hex?2:0,off=hex?'26FH':'0',frame=hex?11:2;
    const p=ramp(.14,.38), q=ramp(.4,.68), join=ramp(.69,.88);
    explain(progress<.38?'逻辑地址除以页大小，*商是页号，余数是偏移*。':progress<.69?
      '只拿蓝色的页号查表，选中*块 '+frame+'*。':progress<.85?
      '块号乘页大小，找到*物理块起始地址*。':'把原来的偏移 *'+off+'* 加回去。');
    out=title(hex?'0A6FH ÷ 400H　每页 1 KB':'0 ÷ 4096　每页 4 KB');
    out+=box(47-36*p,30,125,29,'页号 '+page,blue)+box(188+36*p,30,125,29,'偏移 '+off,yellow);
    const tabs=hex?[3,7,11,10]:[2],base=hex?11:16,step=hex?59:0;
    const col=hex?52:112,target=base+col/2+page*step;
    out+=moving(73,60,target,78,q);
    tabs.forEach((v,i)=>{
      out+=box(base+i*step,79,col,27,hex?i+'→'+v:'页 0 → 块 2',
      q>.72&&i===page?green:blue,14);
    });
    out+=fade(q,focus(target-col/2-2,77,col+4,31))+fade(join,trace(286,135,target,135,join,'#c0842d',2));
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
    explain(progress<.3?'用段号 *2* 选中段表里的对应行。':progress<.58?
      '先验界，偏移必须*小于段长*。':bad?'400 落入红区，*越界*，停止地址转换。':'偏移落在绿区，可以*加上段基址*。');
    out=title('段号 2　段内偏移 '+off);
    out+=box(11,33,75,31,'段 2',blue)+moving(86,49,136,49,ramp(.02,.3))+
      box(136,33,214,31,bad?'基址 4000　段长 300':'基址 480K　段长 20K',green);
    const split=bad?228:329,start=31,end=bad?294:33.25;
    const width=(split-start)*ramp(.28,.6),x=lerp(start,end,ramp(.57,.88));
    out+=rect(start,92,width,15,green,2)+txt(start,129,bad?'0':'480K')+
      txt(split,129,bad?'300':'500K');
    if(bad)out+=rect(split,92,103*ramp(.48,.64),15,red,2);
    out+=fade(ramp(.35,.6),line(split,87,split,112,ink,2));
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
    explain(progress<.25?'页内偏移占 *12 位*，先保留末尾 3 个十六进制数。':progress<.51?
      '其余 5 个十六进制数字正好是 *20 位*。':progress<.74?
      '从中间拆开，分别得到目录号和页号。':'每组左侧补 2 个零，再按 *4 位一组* 转回十六进制。');
    out=title('20501225H　保留偏移 225H');
    for(let i=0;i<20;i++){
      const j=Math.floor(i/4),p=ramp(.06+.055*j,.3+.055*j);
      const x=lerp(21+65*j+15*(i%4),18+15.5*i+(i>=10?14:0),q);
      if(i%4===0)out+=txt(43.5+65*j,45,'20501'[j],17);
      out+=fade(p,box(x-7,lerp(48,57,p),14,27,bits[i],i<10||q<.5?blue:green,15));
    }
    out+=fade(q,line(172,52,172,89,ink,2));
    out+=fade(q,trace(17,91,162,91,q,accent,2)+trace(331,91,186,91,q,accent,2));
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
    const why={
      114:['先把 *16* 写成 2 的幂，得到页号位数。','页内偏移由*单页大小*决定。','物理内存按 *8 个块* 计算，别用逻辑页数。'],
      123:['先扣掉 *8 位段号*。','段内每个偏移对应一个字节。','把字节数除以 *2²⁰*，得到 16 MB。'],
      188:['从 1 位到 2 位，地址种数由 2 变成 4。','每多一个二进制位，可寻址范围*翻倍*。','按字节编址，*2³⁰ 字节* 是 1 GiB。'],
      189:['从右向左数 *9 位*，足够表示页内偏移。','剩下的位决定有多少个*不同页号*。','每个页号需要一个表项，共 *8 × 2²⁰ 项*。']
    }[id];
    explain(why[progress<.31?0:progress<.68?1:2]);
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
    const start=13+(id===123?left*step+8:0), end=id===189?13+left*step:347;
    out+=fade(ramp(.43,.59),trace(start,90,end,90,ramp(.43,.66)));
    for(let j=0;j<runs;j++) {
      const x=18+j*324/runs, width=324/runs-2;
      out+=rect(x,99,width,30,wash,3,muted)+rect(x,99,width*clamp(f*runs-j),30,blue,3);
      if(small||all)out+=fade(clamp(f*runs-j),txt(x+width/2,119,all?'1 GiB':'2K',14,dark));
    }
    if(id===189||id===123)out+=fade(ramp(.87,.93),txt(180,119,id===189?'每格代表 2²⁰ 项':'每格 1 MB',14,dark));
    const captions={
      114:['16 页需要 4 位页号','2048 字节需要 11 位偏移','4 + 11 = 15 位，8 × 2 KB = 16 KB'],
      123:['32 − 8 = 24 位','偏移能表示 2²⁴ 个位置','2²⁴ B = 16 MB'],
      188:['每位都有两种取值','一共有 2³² 种组合','每个地址 1 B，2³² B = 4 GiB'],
      189:['2⁹ = 512 字节','32 − 9 = 23 位','每个页号一项，共 2²³ 项']
    }[id];
    return out+label([0,captions[0]],[.3,captions[1]],[.68,captions[2]]);
  }
  if([157,158,168].includes(id)) {
    const use=id===168?[10,99.7,5]:[20,97,5];
    const fix=ramp(.7,.93),expand=id===157?0:66*fix;
    const swap=(1-Math.cos(Math.PI*4*clamp((progress-.2)/.48)))/2;
    explain(progress<.22?'对换盘使用率达到 *'+use[1]+'%*，远高于 CPU。':progress<.69?
      '常用页刚换出就又要用，时间花在*来回换页*上。':id===157?
      '减少并发进程，给剩余进程*腾出页框*。':'让工作集留在内存，减少*缺页等待*。');
    use.forEach((n,i)=>{
      const x=[8,107,251][i],w=[87,133,100][i];
      out+=txt(x+w/2,19,['CPU ','对换盘 ','其他 '][i]+n+'%',14)+
        rect(x,25,w,10,wash,3,muted)+rect(x,25,w*n/100*ramp(.01,.23),10,i===1?yellow:blue,3);
    });
    out+=rect(12,44,103+expand,87,wash,6,muted)+txt(64+expand/2,62,'内存')+
      rect(253,44,95,87,wash,6,muted)+txt(300,62,'对换盘');
    out+=fade(1-fix,arrow(121,80,244,80)+arrow(244,111,121,111));
    out+=fade(ramp(.14,.24)*(1-fix),focus(104,23,139,14,'#c1862d',4));
    out+=box(lerp(36,273,swap),68,55,26,'页 A',green);
    if(id===157)out+=fade(ramp(.65,.7)*(1-ramp(.71,.77)),box(36,99,55,26,'其他',blue));
    out+=box(lerp(lerp(273,36,swap),id===157?36:111,fix),99-31*(expand/66),55,26,'页 B',yellow);
    return out+label([0,'磁盘忙，CPU 却在等'],[.27,'常用页来回换，频繁缺页导致抖动'],
      [.72,id===157?'减少同时运行的进程':id===158?'扩充物理内存，留住常用页':'I、III　增大内存，减少并发进程']);
  }

  if(id===169 || id===186) {
    const win=id===169,seq=win?[6,0,3,2,3,2]:[2,1,2,3,1],unique=[...new Set(seq)];
    const dx=320/seq.length,w=320/unique.length;
    explain(progress<.36?(win?'沿着时间轴向左，只看*窗口内*的访问。':'举例，初始内存为空，第一次访问一定*缺页*。'):
      progress<.77?'相同页号的线汇合到*同一个位置*。':win?
      '6 次访问中有 2 次重复，工作集大小为 *4*。':'每个不同页至少调入一次，重复访问可能命中。');
    out=title(win?'取 t 前 6 次访问，合并重复页':'首次访问一定缺页');
    seq.forEach((v,i)=>{
      const x=20+dx*(i+.5),first=seq.indexOf(v)===i,to=20+w*(unique.indexOf(v)+.5);
      const j=win?seq.length-1-i:i;
      const f=clamp(ramp(.01,.38)*seq.length-j),q=ramp(.36+i*.055,.6+i*.055);
      out+=box(x-21,35,42,31,v,(first||win)&&f>.5?yellow:blue,18);
      out+=fade(ramp(.35,.42),moving(x,66,to,95,q,first?accent:'#c68429'));
      if(!first)out+=fade(q,line(x-14,60,x+14,41,'#ac581d',2));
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
    explain(progress<.3?'第 1 位是访问位，*0* 表示近期未访问。':progress<.65?
      '第 2 位是修改位，*0* 表示免写回。':'先比左位，再比右位，*00* 最先换出。');
    out=title('先按访问位 A，再按修改位 M');
    ['00','01','10','11'].forEach((v,i)=>{
      const x=18+83*i;
      const y=68+((i<2?-16:16)*a*(1-m)+(i%2?15:-15)*m)*(1-q);
      const focus=progress<.32?i<2:progress<.65?i%2===0:q*4>=i;
      out+=box(x,y,72,36,v,focus?green:blue,19);
      if(progress<.65){
        const pos=x+30+12*ramp(.28,.36);
        out+=line(pos-5,y+30,pos+5,y+30,dark,2.6);
      }
      if(i<3)out+=fade(q,arrow(x+72,y+18,x+82,y+18));
      out+=fade(m,txt(x+36,y-8,i%2?'需写回':'未修改',14));
    });
    return out+label([0,'A = 0，最近没用过，优先淘汰'],[.32,'同组先选 M = 0，不必写回'],
      [.68,'淘汰顺序　00 → 01 → 10 → 11']);
  }

  if(id===181) {
    const x=n=>20+n*20,limit=x(10),p=ramp(.02,.43);
    explain(progress<.44?'用同一访问串的最佳算法确定*最少缺页次数*。':
      progress<.85?'竖线左侧的 9、6、8 都小于 10，逐一排除。':'四个选项中，只剩 *15 次* 符合下界。');
    out=title('最佳算法缺页 10 次，其他算法至少 10 次');
    out+=rect(20,86,200,13,red,0)+rect(limit,86,119,13,green,0)+line(limit,52,limit,116,ink,2);
    for(let i=0;i<=16;i+=2)out+=txt(x(i),129,i,14);
    const u=lerp(20,limit,p);
    out+=box(u-19,32,38,24,Math.round((u-20)/20),yellow)+arrow(u,56,u,84);
    [15,9,6,8].forEach((n,i)=>{
      const q=ramp(.44+.065*i,.69+.065*i);
      out+=fade(q,txt(x(n),69,n,14)+dot(x(n),78,5,n<10?muted:accent));
      if(n<10)out+=fade(ramp(.72+.04*i,.79+.04*i),line(x(n)-7,70,x(n)+7,56,'var(--bad)',2));
      else out+=fade(ramp(.89,.98),focus(x(n)-14,52,28,32));
    });
    return out+label([0,'10 次是下界，可以等于或高于它'],[.65,'只有 15 次不低于 10 次']);
  }

  if(id===182) {
    out=title('顺序读完同一段 8 KB 数据');
    explain(progress<.44?'上排每跨一个分界，就要*再调一页*。':progress<.87?
      '下排一页覆盖上排*两个格子*，数据总量相同。':'顺序访问相同数据，页越大，跨页次数越少。');
    for(let j=0;j<=1;j++) {
      const n=j?4:8,y=43+j*54,size=280/n,p=ramp(.03+.46*j,.45+.46*j);
      out+=txt(33,y+21,j?'2 KB':'1 KB');
      for(let i=0;i<n;i++) {
        const x=63+i*size;
        out+=rect(x,y,size-3,31,blue,3)+rect(x,y,(size-3)*clamp(p*n-i),31,green,3)+txt(x+(size-3)/2,y+21,i+1,15,dark);
      }
      out+=dot(63+280*p,y-6,4,accent);
    }
    for(let i=1;i<4;i++)out+=fade(ramp(.42,.55),line(62+i*70,75,62+i*70,96,muted,1.3));
    return out+label([0,'每次装入 1 KB，要 8 次'],[.48,'改为每次装入 2 KB'],[.8,'页大小翻倍，缺页从 8 次减到 4 次']);
  }

  if(id===246) {
    out=title('快表查找 0.5 μs，每次访存 2 μs');
    explain(progress<.26?'命中后可直接取数据，只需*一次访存*。':progress<.53?
      '未命中还要读页表，比命中*多花 2 μs*。':progress<.81?
      '把十次访问分成 *8 次命中、2 次未命中*。':'先按次数加权，*29 μs ÷ 10* 就是平均时间。');
    for(let i=0;i<2;i++){
      const y=34+i*43,p=ramp(.01+.26*i,.26+.26*i),duration=i?4.5:2.5;
      out+=txt(9,y+18,i?'未命中':'命中',14,ink,600,'start');
      const actions=i?['快','页表','数据']:['快','数据'];
      actions.forEach((v,j)=>{
        const a=j?2*j-1.5:0,len=j?2:.5,x=61+49*a,width=49*len;
        const color=v==='快'?yellow:v==='数据'?green:blue;
        out+=rect(x,y,width-1,29,wash,2,muted)+rect(x,y,(width-1)*clamp((p*duration-a)/len),29,color,2)
          +txt(x+width/2,y+20,v,14,p*duration>a+len*.5?dark:ink);
      });
      out+=txt(347,y+20,(p*duration).toFixed(1)+' μs',15,ink,700,'end');
    }
    const weight=ramp(.51,.82);
    out+=fade(ramp(.43,.53),focus(84,75,101,33));
    out+=fade(weight,txt(57,130,'80%')+txt(321,130,'20%'));
    for(let i=0;i<10;i++)out+=rect(86+i*20,115,18,17*clamp(weight*10-i),i<8?green:blue,2);
    return out+label([0,'命中　0.5 + 2 = 2.5 μs'],[.26,'未命中　0.5 + 2 + 2 = 4.5 μs'],
      [.55,'每 10 次访问，平均有 8 次命中'],[.79,'2.5 × 80% + 4.5 × 20% = 2.9 μs']);
  }
  return '';
}
