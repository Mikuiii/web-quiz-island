function cpuFilm(id, clock, tools) {
  const { txt, rect, line, dot, arrow, clamp, ease, lerp, fade, focus, trace, explain } = tools
  const ink = 'var(--ink)', muted = 'var(--secondary)', wash = 'var(--wash)'
  const dark = '#123d45', teal = '#98e5d8', sky = '#c8dbff', gold = '#ffda8c', red = '#ffaba6'
  const colors = [teal, sky, gold, '#dbcaff']
  const p = clamp(clock / .93)
  const progress = (a, b) => clamp((p - a) / (b - a))
  const at = (a = 0, b = 1) => ease(clamp((p - a) / (b - a)))
  const between = (a, b, z) => [lerp(a[0], b[0], z), lerp(a[1], b[1], z)]
  let svg = ''
  const text = (x, y, str, size = 14, color = ink, weight = 600) => { svg += txt(x, y, str, size, color, weight) }
  const title = str => text(180, 20, str, 16)
  const foot = str => text(180, 159, str, 14)
  const circle = (x, y, r, color = muted) => {
    svg += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="1.5"/>'
  }
  const badge = (x, y, str, color = teal, r = 14) => {
    svg += dot(x, y, r, color)
    text(x, y + 5, str, 14, dark)
  }
  const box = (x, y, w, h, str, color) => {
    svg += rect(x, y, w, h, color, 4)
    text(x + w / 2, y + h / 2 + 5, str, 14, dark)
  }
  const accent = 'var(--teal)'
  const scan = (x, a, b) => {
    svg += fade(.42,line(x,a,x,b,accent,1.5)) + dot(x,a,3.5,accent)
  }

  // One shared clock for all devices. Blocks on the same vertical slice run together.
  if ([29, 216, 217, 312].includes(id)) {
    // Each entry is [track, start, finish, label, job colour].
    const [rows, end, ticks, runs] = ({
      29: [['输入', 'CPU', '输出'], 17, [0, 2, 5, 9, 13, 17], [
        [0, 0, 2, 'J1', 0], [1, 2, 5, 'J1', 0], [2, 5, 9, 'J1', 0],
        [0, 2, 4, 'J2', 1], [1, 5, 8, 'J2', 1], [2, 9, 13, 'J2', 1],
        [0, 4, 6, 'J3', 2], [1, 8, 11, 'J3', 2], [2, 13, 17, 'J3', 2]
      ]],
      216: [['输入', '计算', '传送'], 150, [0, 50, 100, 150], [
        [0, 0, 100, '下一块', 0], [1, 0, 50, '上一块', 1], [2, 100, 150, '下一块', 0]
      ]],
      217: [['上一块', '下一块'], 100, [0, 50, 100], [
        [0, 0, 50, '传送', 1], [0, 50, 100, '计算', 1], [1, 0, 100, '输入', 0]
      ]],
      312: [['CPU', 'I/O'], 260, [0, 60, 140, 180, 200, 220, 260], [
        [0, 0, 60, 'P1', 0], [1, 60, 140, 'P1', 0], [0, 60, 180, 'P2', 1],
        [1, 180, 220, 'P2', 1], [0, 180, 200, 'P1', 0], [0, 220, 260, 'P2', 1]
      ]]
    })[id]
    const now = end * progress(0,.91), x = a => 58 + a / end * 282
    const y = i => rows.length === 2 ? 40 + i * 44 : 30 + i * 34
    const active = []
    rows.forEach((name, i) => {
      text(28, y(i) + 18, name)
      svg += line(58, y(i) + 13, 340, y(i) + 13, muted, 1)
    })
    runs.forEach(([i, a, b, name, index]) => {
      const width = x(b) - x(a) - 1
      const done = clamp((now - a) / (b - a))
      svg += rect(x(a), y(i), width, 26, wash, 3, muted)
      if (done > 0) svg += rect(x(a), y(i), width * done, 26, colors[index], 3)
      if (done >= .99) text((x(a) + x(b)) / 2, y(i) + 18, name, 14, dark)
      if (now >= a && now < b) {
        svg += focus(x(a),y(i),width,26,accent,3)
        if (width>35 && done<.99) {
          const mid=(x(a)+x(b))/2
          const labelWidth=Math.min(width-2, name.length===3?49:32)
          svg+=rect(mid-labelWidth/2,y(i)+3,labelWidth,20,colors[index],3)
          text(mid,y(i)+18,name,14,dark)
        }
      }
      if (now >= a && now < b) active.push(id === 217 ? name : name + rows[i])
    })
    const final = {29:'9＋2×4＝17 ms', 216:'max(100, 50)＋50＝150 μs',
      217:'max(50＋50, 100)＝100 μs', 312:'220＋40＝260 ms'}
    const summary = id === 312 && now >= 200 && now < 220 ? 'CPU 空闲，P2 做 I/O'
      : id === 312 && now >= 5 && now < 60 ? 'P1 计算，P2 等待'
      : id === 312 && now >= 140 && now < 180 ? 'P2 计算，P1 等待'
      : active.join(' + ')
    title(now>=end ? final[id] : Math.floor(now) + ([216, 217].includes(id) ? ' μs' : ' ms') + '　' + summary)
    if(now<end)scan(x(now),27,127)
    const spans={
      29:[[0,9],[9,13],[13,17]],216:[[0,100],[100,150]],
      217:[[0,100]],312:[[0,180],[180,220],[220,260]]
    }[id]
    for(const [from,to] of spans){
      if(now>from)svg+=trace(x(from)+1,124,x(to)-2,124,(now-from)/(to-from),accent,2)
    }
    if(id===29){
      for (const t of [9,13,17]) if(now>=t) svg+=dot(x(t),124,4,accent)
      explain(now<2?'先看绿色的 *J1*，按输入、计算、输出走三行。':
        now<5?'J1 在计算时，输入设备已经能处理 *J2*。':
        now<9?'同一竖线穿过多行，说明设备在*并行工作*。':
        now<13?'J1 在 9 ms 完成，J2 要等它让出*输出设备*。':
        now<17?'输出最慢，每隔 *4 ms* 才能完成一个作业。':'记下三个完成点 *9、13、17 ms*，取最后一个。')
    }else if(id===216){
      explain(now<50?'输入和计算同时开始，*重叠时间只算一次*。':
        now<100?'计算先结束，还要等 *100 μs* 的输入完成。':
        now<150?'同一个缓冲区还要传送，单独加 *50 μs*。':'每块用时取重叠部分的*较长者*，再加传送。')
    }else if(id===217){
      explain(now<50?'两个缓冲区分工，*上一块传送、下一块输入*。':
        now<100?'上排接着计算 50 μs，下排同时继续输入。':'两排同在 *100 μs* 结束，按较长的一排计时。')
    }else{
      explain(now<60?'P1 先用 CPU，P2 等待。':now<140?'P1 做 I/O 时，把 CPU 交给 *P2*。':
        now<180?'P1 已完成 I/O，等 P2 让出 CPU。':now<220?'P1 利用 P2 的 I/O 时间完成最后 *20 ms*。':
        'P2 在 220 ms 回到 CPU，再跑 *40 ms*。')
    }
    ticks.forEach(v => {
      const lower = id === 312 && v === 200
      svg += line(x(v), 127, x(v), lower ? 146 : 132, muted, 1)
      text(x(v), lower ? 161 : 146, v)
    })
    return svg
  }

  // Build one row per job. Earlier jobs contribute to each later turnaround.
  if ([17, 19, 26, 240].includes(id)) {
    const symbolic = id === 26 || id === 240
    const lengths = id === 17 ? [2, 2, 2, 2] : id === 19 ? [2, 5, 3] : id === 26 ? [2, 3, 4] : [2, 4, 3]
    const order = lengths.map((_, i) => i).sort((i, j) => lengths[i] - lengths[j])
    const total = lengths.reduce((a, b) => a + b)
    const width = 246 / total, row = lengths.length === 4 ? 27 : 36
    const time = total * progress(.055, .8)
    const finished = []
    title(id === 240 ? '按用时从短到长，先完成短作业' : '一起到达，等待时间也算进周转时间')
    let sum = 0
    order.forEach((job, index) => {
      const y = 32 + index * row
      const left = 48
      text(left - 23, y + 16, 'J' + (job + 1))
      sum += lengths[job]
      let before = 0
      for (const prev of order.slice(0, index + 1)) {
        const w = lengths[prev] * width - 2
        const reveal = clamp((time - before) / lengths[prev])
        const x = left + before * width
        svg += rect(x, y, w, 22, wash, 3, muted)
        if (reveal > 0) {
          const waiting=prev!==job
          svg+=rect(x,y,w*reveal,22,colors[prev],3)
          if(waiting){
            // Hatching distinguishes time spent waiting from actual CPU time.
            for(let offset=2;offset<w*reveal-5;offset+=8){
              svg+=fade(.18,line(x+offset,y+21,x+offset+5,y+16,dark,1.3))
            }
          }else if(reveal<1)svg+=focus(x,y,w,22,accent,3)
        }
        if (reveal > .92) text(x + w / 2, y + 16, symbolic ? 'T' + (prev + 1) : (prev === job ? '' : '等') + lengths[prev] + 'h', 14, dark)
        before += lengths[prev]
      }
      if (time >= sum) {
        finished.push(sum)
        svg+=line(left+sum*width+1,y+11,299,y+11,muted,1)
        svg+=rect(301,y,49,22,teal,5)
        text(325, y + 16, symbolic ? (id === 26 ? 'T' + (job + 1) + '×' + (3 - index) : '第' + (index + 1) + '个') : sum + ' h',14,dark)
      }
    })
    if(time<total)scan(48 + time * width, 28, 136)
    if (!symbolic && p > .84) {
      const average = id === 17 ? 5 : 17 / 3
      const x = 48 + average * width
      const end=28+108*at(.84,1)
      svg+=fade(.38,line(x,28,x,end,accent,1.3))+dot(x,end,3,accent)
    }
    const current = order.find((_, k) => order.slice(0, k + 1).reduce((a, j) => a + lengths[j], 0) > time)
    if(id===26){
      const j=Math.min(2,finished.length)
      explain(time<total?'看第 '+(j+1)+' 列，*T'+(j+1)+'* 被计入 '+(3-j)+' 个作业的周转时间。':'按列相加，三个系数来自 *3、2、1* 个色块。')
    }else if(id===240){
      explain(time<total?'先排用时短的作业，当前选中 *J'+(current+1)+'*。':'前面的作业越短，后面所有作业的*等待*越少。')
    }else{
      const sum=finished.reduce((s,v)=>s+v,0)
      explain(time===total?'总周转时间 *'+sum+' h*，再除以 '+order.length+' 个作业。':
        finished.length?'右侧已记下 *'+finished.join('、')+' h*，继续累计等待时间。':
        id===19?'用时从短到长排成 *J1、J3、J2*。':'带斜纹的时间在*等待*，实色部分才是运行。')
    }
    const result = {17:'平均 (2＋4＋6＋8)÷4＝5 h', 19:'平均 (2＋5＋10)÷3＝17/3 h',
      26:'平均 (3T1＋2T2＋T3)÷3', 240:'T1＜T3＜T2，顺序 J1 → J3 → J2'}
    foot(current === undefined ? result[id] : '正在运行 J' + (current + 1) + (symbolic ? '，用时 T' + (current + 1) : '，已经过 ' + Math.floor(time) + ' h'))
    return svg
  }

  if (id === 12 || id === 20) {
    const two = id === 20
    const normalized = at(.48, .75)
    title(p >= .48 ? '用运行时长作单位，数总共几份' : two?'举例比较两个作业的响应比':'先等候，再运行')
    explain(p<.48?(two?'黄色表示等待，绿色表示预计运行时间。':'8 点到达、10 点开始，*等待 2 小时*。'):
      p<.78?'用一份运行时间作尺子，量出等待时间有几份。':
      two?'自身运行也占一份，*响应比高*的作业优先。':'等待占 2 份，再加自身的 *1 份*。')
    const jobs = two ? [[6, 3], [4, 4]] : [[2, 1]]
    jobs.forEach(([wait, run], i) => {
      const y = (two ? 43 : 61) + i * 56
      const unit = lerp(two ? 26 * run : 81, 81, normalized)
      const n = wait / run
      if (two) text(25, y + 19, i ? '乙' : '甲')
      const unitName = two ? '分' : 'h'
      const waitLabel='等 '+wait+unitName
      if(normalized>.01 && n>1){
        for(let j=0;j<n;j++)box(48+j*unit,y,unit-2,28,'等 '+run+unitName,gold)
      }else box(48,y,n*unit-2,28,waitLabel,gold)
      box(48 + n * unit, y, unit - 2, 28, '运行 ' + run + unitName, teal)
      const walked = (n + 1) * progress(0, .6)
      scan(48 + unit * walked, y - 3, y + 31)
      for (let j = 0; j <= n; j++) {
        const fraction = clamp(progress(.6, 1) * (n + 1) - j)
        if (fraction > 0) svg += line(48 + j * unit, y - 6, 48 + (j + fraction) * unit - 2, y - 6, ink, 3)
        if(j>0)svg+=fade(normalized,line(47+j*unit,y-4,47+j*unit,y+30,muted,1))
      }
      if (!two) ['8:00', '9:00', '10:00', '11:00'].forEach((v, k) => text(48 + unit * k, y + 52, v))
      if (p > .6) text(324, y + 19, Math.floor(progress(.6, 1) * (n + 1)) + '份')
    })
    foot(two ? p === 1 ? '甲 3 份 ＞ 乙 2 份，先运行甲' : '响应比 ＝ 1＋等待时间÷运行时间'
      : p >= .6 ? '响应比＝1＋2÷1＝3' : '到 10:00 开始运行，已等 2 小时')
    return svg
  }

  if (id === 28) {
    explain(p<.54?'蓝色代表计算，绿色代表 *I/O*，先比绿色长度。':p<.82?
      '长条留在原位，右侧按 I/O 占比重新排序。':'先让 *P3* 启动设备，CPU 就能接着服务其他进程。')
    title('绿色是 I/O 占比，越高越优先')
    ;[10, 50, 85].forEach((v, i) => {
      const y = 30 + i * 37
      const name = 'P' + (i + 1)
      text(23, y + 16, name)
      const w = 2.18 * v * at(0, .54)
      svg += rect(46, y, 218, 23, sky, 3) + rect(46, y, w, 23, teal, 3)
      text(69, y + 17, v + '%', 14, dark)
      svg+=line(46+w,y-3,46+w,y+2,accent,2)+line(46+w,y+21,46+w,y+25,accent,2)
      const z = at(.54, 1)
      badge(311 + (i - 1) * Math.sin(z * Math.PI) * 31, y + 11 - 74 * (i - 1) * z, name, colors[i])
    })
    foot(p > .8 ? '85% ＞ 50% ＞ 10%，P3 ＞ P2 ＞ P1' : 'I/O 占比高，较早让出 CPU')
    return svg
  }

  if (id === 33) {
    explain(p<.32?'先用到达时间筛选，*J4* 还没有资格。':p<.65?
      '先来先服务看第一列，最小值是 *0*。':'短作业优先看第二列，已到达的作业中 *2 最小*。')
    title('只比较 t＝2 时已到达的作业')
    text(92, 46, '到达时刻')
    text(194, 46, '运行时长')
    text(296, 46, '调度依据')
    ;[0, 1, 1, 3].forEach((arrival, i) => {
      const y = 54 + i * 22
      text(25, y + 15, 'J' + (i + 1))
      box(51, y, 82, 19, arrival, i === 3 ? red : sky)
      box(153, y, 82, 19, [3, 3, 2, 1][i], i === 3 ? red : teal)
      if (i === 3) text(295, y + 15, '还没到')
    })
    svg+=fade(at(.08,.32),line(44,133,242,133,'var(--bad)',2))
    const z1 = at(.32, .65), z2 = at(.65, 1)
    if (z1 > 0) svg += rect(49, 52, 86 * z1, 23, 'none', 4, ink)
    if (z2 > 0) svg += rect(151, 96, 86 * z2, 23, 'none', 4, ink)
    if (z1 === 1) text(295, 69, '最早到达')
    if (z2 === 1) text(295, 113, '用时最短')
    foot(z2 === 1 ? '先来先服务选 J1，短作业优先选 J3' : '排除到达时刻为 3 的 J4')
    return svg
  }

  // Processes actually change lanes. For symbolic counts the drawing is an example.
  if ([2, 30, 337, 389].includes(id)) {
    const wait = id === 30 || id === 389, n = id === 337 ? 10 : 5
    const limit = n - (id === 30 ? 0 : 1)
    const z = limit * p
    if(wait){
      explain(p<.38?'用 5 个进程演示，每个圆点代表*一个进程*。':id===30?
        '所有进程都可能在等 I/O，阻塞上限为 *n*。':'按本题假设，至少留 1 个能运行，最多等 *N−1* 个。')
    }else{
      explain(p<.22?'先从就绪队列给 CPU 分配*一个进程*。':id===337?
        '让其余进程都处于就绪状态，就绪数达到*最大*。':'即使不断轮换，同一时刻也只有 *1 个* 在执行。')
    }
    title(wait ? '等待设备的进程进入阻塞队列' : '单个 CPU 同时只运行一个进程')
    text(61, 48, wait ? '可运行' : 'CPU')
    text(236, 48, wait ? '阻塞队列' : '就绪队列')
    svg += rect(11, 56, 100, 75, 'none', 9, muted) + rect(157, 56, 192, 75, 'none', 9, muted)
    svg += wait ? arrow(116, 94, 151, 94, muted) : arrow(151, 94, 116, 94, muted)
    const passing=wait?ease(z%1):id===2?ease(p*5%1):at(0,.22)
    if(p<1)svg+=trace(wait?116:151,94,wait?151:116,94,passing)
    for (let i = 0; i < n; i++) {
      let x, y
      if (wait) {
        const a = [91 - Math.floor(i / 2) * 30, i % 2 ? 110 : 76]
        const b = [328 - 37 * i, 94]
        ;[x, y] = between(a, b, ease(clamp(z - i)))
      } else {
        const running = id === 2 ? Math.min(4, Math.floor(p * 5)) : 0
        const change = id === 2 ? ease(p * 5 - running) : at(0, .22)
        const queue = k => [181 + k % 5 * 36, n > 5 ? (k < 5 ? 76 : 110) : 94]
        const place = k => i === k ? [61, 94] : queue((i - k + n - 1) % n)
        const from = running > 0 ? place(running - 1) : i === 0 ? [132, 94] : place(0)
        ;[x, y] = between(from, place(running), change)
        if (running > 0 && i === running - 1) y += 32 * Math.min(1, change * 8, (1 - change) * 8)
      }
      badge(x, y, i + 1, x < 132 ? teal : wait ? gold : sky, 13)
    }
    if (id === 337 && p > .22) {
      const count = progress(.22, 1) * 9
      const index = Math.min(8, Math.floor(count))
      circle(181 + index % 5 * 36, index < 5 ? 76 : 110, 14 + 2 * Math.sin(Math.PI * (count - index)), ink)
      foot(p === 1 ? '就绪上限＝10−1−0＝9' : '除去正在运行的 1 个，就绪队列数到 ' + (index + 1))
    }
    else if (id === 389) foot(p > .88 ? '最多 N−1 个，可选 1、N−2、N−1' : '例 N＝5，至少留 1 个可运行')
    else if (id === 30) foot('例 n＝5，已有 ' + Math.floor(z) + ' 个等待' + (z === 5 ? '，CPU 空闲' : ''))
    else foot(id === 337 ? '运行 1 个，另外 9 个就绪' : '5 个进程轮流使用 1 个 CPU')
    return svg
  }

  // Each dot is a process. An outlined circle is a permit or a device slot.
  const permit = {
    45: [3, 5], 49: [4, 4], 50: [3, 10], 61: [3, 2], 71: [2, 3],
    72: [1, 2], 73: [1, 4], 74: [1, 1], 82: [15, 30], 83: [3, 2],
    84: [2, 5], 243: [5, 8]
  }[id]
  if (permit) {
    const [m, n] = permit
    const observed = [61, 82, 83, 243].includes(id)
    const checkRange = id === 71
    const release = checkRange && p > .55
    const target = id === 74 ? 0 : release ? n * (1 - progress(.55, 1))
      : id === 72 ? progress(0, .8) : n * progress(.12, checkRange ? .55 : .92)
    const entered = release ? Math.ceil(target - 1e-6) : Math.floor(target + 1e-6)
    const waiting = Math.max(0, entered - m)
    const device = id === 45 || id === 49
    const counting = p < .12 || id === 74
    const balance=m-entered
    const hints={
      45:['M 台打印机对应 *M 个许可*。','N 人都申请后，最低值为 *M−N*。'],
      49:['给每台空闲打印机一个许可。','圈出 4 台设备，所以*初值为 4*。'],
      50:['初值取能同时进入的人数。','10 人中最多同时进入 *3 人*，其余排队。'],
      61:['绿色是空闲许可，蓝色是已用许可。','S 仍为正，因此*还有 1 个可用，0 个等待*。'],
      71:['每次 P 取走 1 个许可，第三人开始等待。','每次 V 加 1，先唤醒等待者，再恢复空闲。'],
      72:['初始只有 *1 个互斥许可*。','S 为 0 时许可刚好用完，仍无人排队。'],
      73:['例子里先让 1 人获得许可，再让 3 人排队。','占用者也执行过 P，所以最少 *n＋1 次*。'],
      74:['互斥许可只有一个，绿色表示*尚可使用*。','S 仍等于初值 1，临界区里有 *0 人*。'],
      82:['先用完 15 个许可，之后每次申请都要排队。','信号量为负，等待人数取*绝对值 15*。'],
      83:['正值表示*还剩多少个许可*。','S 为 1，还有空位，*0 人阻塞*。'],
      84:['最多同时进入两人，先放入 *2 个许可*。','第 3 人起需要等待，初值由*位置数*决定。'],
      243:['用一次可能的申请过程，观察 S 如何跨过 0。','S 变成 −3，表示有 *3 人* 等待。']
    }[id]
    const clue=waiting>0?'S 为负，橙色点是新排队的进程。':balance===0?
      'S 刚到 0，名额用完，*还没有人等待*。':'每申请一次，信号量就 *减 1*。'
    explain(p<.3?hints[0]:p>.83||release?hints[1]:counting?hints[0]:clue)
    title(release?'执行 V，信号量 S ＝ −1 ＋ '+(n-entered)+' ＝ '+balance:
      '信号量 S ＝ ' + m + ' − ' + entered + ' ＝ ' + balance)
    text(81, 45, device ? '打印机' : '可进入的位置')
    text(278, 45, '排队等待 ' + waiting)
    svg += rect(9, 54, 145, 79, 'none', 10, muted) + rect(206, 54, 145, 79, 'none', 10, muted)
    text(180, 47, release?'归还':id===74?'空闲':'申请')
    // The scale is shared by the occupied and waiting sides. Zero is fixed.
    const zero=180, scale=145/Math.max(m,n-m,1)
    svg+=line(31,138,329,138,muted,1)+line(zero,133,zero,143,ink,1.6)
    const cursor=zero-(m-target)*scale
    svg+=trace(zero,138,cursor,138,1,balance<0?'#cb7720':accent,3)
    svg+=fade(at(.12,.27),focus(waiting?205:8,53,147,81,waiting?'#ca7721':accent,10))
    const place = (i, count, x) => {
      const cols = count > 4 ? 5 : Math.max(1, count)
      const rows = Math.ceil(count / cols)
      return [x + (i % cols - (cols - 1) / 2) * 25, 93 + (Math.floor(i / cols) - (rows - 1) / 2) * 24]
    }
    for (let i = 0; i < m; i++) {
      const [x, y] = place(i, m, 81)
      circle(x, y, 10, muted)
      if (i >= entered && target <= i) {
        const grow = id === 74 ? at(0, .6) : ease(progress(0, .12) * m - i)
        svg += dot(x, y, grow * 7, teal)
      }
    }
    for (let i = 0; i < n; i++) {
      const dest = i < m ? place(i, m, 81) : place(i - m, n - m, 278)
      if (release) {
        // The first V hands the freed slot to the waiting process.
        const leave = ease(3 * progress(.55, 1) - i)
        const start = i === 2 ? between(dest, place(0, m, 81), at(.55, .7)) : dest
        if (leave < 1) svg += dot(...between(start, [20, 122], leave), 8 * (1 - leave), i === 2 ? gold : sky)
      } else {
        const z = ease(clamp(target - i))
        if (z > 0){
          if(z<1)svg+=line(180,90,...dest,muted,1)
          svg+=dot(...between([180, 90], dest, z), 8, i < m ? sky : gold)
        }
      }
    }
    if (id === 74) svg += arrow(48 + p * 66, 118, 81, 107, muted)
    if (counting && id !== 74) {
      const [x, y] = place(Math.min(m - 1, Math.floor(progress(0, .12) * m)), m, 81)
      svg += arrow(81, 126, x, y + 14, muted)
    }
    if (id === 45) foot('例 M＝3、N＝5，范围 M−N 到 M')
    else if (id === 73) foot('例 n＝3，至少执行 n＋1＝4 次 P')
    else if (id === 74) foot('许可还在，已进入 1−1＝0 个')
    else if (id === 72) foot(entered?'许可已被取走，S＝0，已有 1 人进入':'起初 S＝1，逐步取走唯一许可')
    else if (id === 71) foot(release ? '归还时依次 −1 → 0 → 1 → 2' : '申请时依次 2 → 1 → 0 → −1')
    else if (observed) foot('可用 ' + Math.max(m - entered, 0) + ' 个，正在使用 ' + Math.min(m, entered) + ' 个，等待 ' + waiting + ' 个')
    else foot(device ? '每台打印机 1 个许可，初值＝4' : n + ' 个进程，最多同时进入 ' + m + ' 个，初值＝' + m)
    return svg
  }

  if (id === 62 || id === 382) {
    const buffer = id === 62, busy = p > .24 && p < .75
    explain(p<.24?(buffer?'下方 8 格是*容量*，中间圆圈才是锁。':'两人都要改队列，入口只有 *1 个许可*。'):
      p<.75?'A 拿着锁，B 在入口等候，*同一时刻只有一人进入*。':
      'A 离开时执行 V，*归还唯一的许可*。')
    title((buffer ? '访问缓冲区' : '修改消息队列') + '　互斥许可 ＝ ' + (busy ? 0 : 1))
    text(63, 49, buffer ? '生产者 ×9' : '进程 A')
    text(297, 49, buffer ? '消费者 ×6' : '进程 B')
    svg += arrow(104, 77, 150, 77, muted) + arrow(256, 77, 210, 77, muted)
    circle(180, 77, 19)
    svg+=fade(at(.18,.26)*(1-at(.73,.81)),focus(158,55,44,44,accent,22)+line(227,64,227,90,'var(--bad)',3))
    const z = at(0, .3) - at(.7, 1)
    badge(63 + 117 * z, 77, 'A', teal)
    badge(297 - 47 * z, 77, 'B', gold)
    if (buffer) {
      for (let i = 0; i < 8; i++) svg += rect(47 + 34 * i, 112, 29, 20, 'none', 3, muted)
      svg+=rect(49,114,25*at(.32,.62),16,teal,3)
    } else {
      for (let i = 0; i < 3; i++) {
        box(66 + 81 * i, 111, 62, 24, '消息' + (i + 1), sky)
        if (i < 2) svg += arrow(131 + 81 * i, 123, 144 + 81 * i, 123, muted)
      }
    }
    foot(buffer ? '8 个槽位，只有 1 把锁，mutex 初值＝1' : '同一条队列，许可 1 → 0 → 1')
    return svg
  }


  // One column per process. Holes show the remaining demand. The top row is the pool.
  const resource = {
    32: [[1, 1, 1], 4], 54: [Array(6).fill(2), 13], 59: [[2, 3, 4], 9],
    60: [[2, 3, 4, 1], 12, [2, 3, 3, 3]], 63: [[3, 3, 3], 9],
    64: [Array(5).fill(2), 11], 65: [Array(4).fill(2), 8], 67: [[2, 1, 0], 4, [2, 2, 1]]
  }[id]
  if (resource) {
    const [held, base, need = held.map(() => 1)] = resource
    const n = held.length, extra = id === 59 || id === 63
    const total = base + (extra ? 1 : 0)
    const busy = held.reduce((a, b) => a + b, 0)
    const spare = total - busy
    const column = i => 14 + 332 * (i + .5) / n
    const pool = k => [180 + (k - (total - 1) / 2) * 21, 42]
    const slot = (i, j) => [column(i) + (j % 2 ? 10 : -10), 68 + Math.floor(j / 2) * 16]
    const allocated = progress(0, id === 65 ? .84 : .47) * busy
    const sequence = id === 65 ? [] : id === 32 ? [0, 1, 2] : [id === 67 ? 2 : 0]
    const stage = progress(extra ? .65 : .5, 1) * sequence.length
    const index = Math.min(sequence.length - 1, Math.floor(stage))
    const first = sequence[index]
    const transfer = ease((stage - index) / .46)
    const release = ease((stage - index - .52) / .48)
    const done = i => sequence.indexOf(i) >= 0 && stage >= sequence.indexOf(i) + 1
    const returned = held.reduce((sum, value, i) => sum + (done(i) ? value : 0), 0)
    const available = total - (extra && p < .62 ? 1 : 0) - Math.floor(allocated) + returned
      - (first !== undefined && transfer === 1 && release < 1 ? need[first] : 0)
    const calculation = {
      32:'每人先拿 1 个，4 个资源中还剩 *1 个*。',
      54:'每人最多拿 2 台仍未完成。先预留 *1 台*。',
      59:'最多分别需要 3、4、5 台，各*少给 1 台*。',
      60:'用最大需求减已分配量，得到 *2、3、3、3*。',
      63:'每人最多需要 4 个，先让每人拿 *3 个*。',
      64:'每人各持 2 台，留 *1 台* 帮一个进程完成。',
      65:'每人拿了 2 台，还缺 1 台才能完成。',
      67:'先减去已分配的 *2＋1*，还剩 1 个。'
    }[id]
    const ending = {
      32:'先完成的人归还资源，*下一个进程*再接着用。',
      54:'预留后 12 台，每人 2 台，最多 *6 人*。',
      59:'先占用 9 台，再补 *1 台* 就能打破等待。',
      60:'P1 归还手中原有的 2 个，可用数净增 *2*。',
      63:'9 个刚好可能卡住，*第 10 个* 才能打破等待。',
      64:'扣除预留的 1 台，剩余 10 台最多分给 *5 人*。',
      65:'8 台全部用完，*4 个进程* 都在等下一台。',
      67:'P3 原先持有 0 个，完成后*可用量没有增加*。'
    }[id]
    explain(p<.45||id===65&&p<.84?calculation:p>.76||id===65?ending:
      extra?'黄色新资源补上空圈，先让一人完成。':'先找*剩余需求不超过可用量*的进程。')
    title('池中可用 ' + available + ' 个　' + (p < .48 || id===65&&p<.84 ? '空圈表示还需要' :
      id === 65 || extra && p < .62 ? '都差一个才完成' :
      id === 67 && p === 1 ? '另外两人各差 2 个' :
      release === 1 ? 'P'+(first+1)+' 完成并归还' : '先满足 P' + (first + 1)))
    for (let k = 0; k < total; k++) circle(...pool(k), 8, muted)
    let k = 0
    for (let i = 0; i < n; i++) {
      if(i===first && !done(i))svg+=fade(at(.45,.55),focus(column(i)-22,57,44,60,accent))
      text(column(i), 139, done(i) ? '完成' : 'P' + (i + 1))
      for (let j = 0; j < held[i] + need[i]; j++) {
        const dest = slot(i, j)
        if (!done(i)) circle(...dest, 7, muted)
        if (j < held[i]) {
          const z = done(i) ? 0 : i === first && release > 0 ? 1 - release : ease(allocated - k)
          svg += dot(...between(pool(k++), dest, z), 6.5, sky)
        } else if ((id===65 && p>.84)||(id===67&&p===1&&i<2)) {
          circle(...dest,8,'var(--bad)')
        }
      }
    }
    for (let j = 0; j < spare; j++) {
      const z = j < need[first] ? transfer - release : 0
      if(z>0 && z<1)svg+=line(...pool(busy+j),...slot(first,held[first]+j),muted,1)
      svg += dot(...between(pool(busy + j), slot(first, held[first] + j), z), extra ? 7 * at(.48, .62) : 7, gold)
    }
    const answer = {
      32:'3×1＋1＝4，排队后都能完成', 54:'(13−1)÷2＝6，最多 6 个进程',
      59:'2＋3＋4＋1＝10，至少 10 台', 60:'先满足 P1，归还后可用 2＋2＝4',
      63:'3×3＋1＝10，至少 10 个', 64:'(11−1)÷2＝5，最多 5 个进程',
      65:'4×2＝8，最少 4 个进程就可能死锁', 67:'P3 归还后仅剩 1 个，找不到安全序列'
    }
    foot(p > .91 ? answer[id] : id === 60 ? 'P1 差 2 个，其余各差 3 个' :
      id === 67 ? 'P1、P2 各差 2 个，P3 只差 1 个' :
      extra && p > .48 ? '再补一个，就有进程能先完成' : '每个进程再拿 1 个就能完成')
    return svg
  }

  if (id === 58) {
    // The two R1 tokens acquired from P1 are lent to P4, then come back.
    const t1 = at(0, .18), r1 = at(.2, .37), t4 = at(.4, .55), r4 = at(.58, .75)
    explain(p<.37?'P1 只差 R3。完成后归还 *2 个 R1*。':p<.75?
      'P4 借走 2 个 R1，完成后还回它持有的资源。':'可用量到 *（2，2，2）*，余下两人都卡在 R2。')
    title(p < .37 ? 'P1 缺 1 个 R3，先借给它' : p < .75 ? '再借给 P4 两个 R1' : 'P2、P3 各缺 3 个 R2')
    const pos = (i, j, y) => [135 + i * 87 + j * 19, y]
    ;['R1','R2','R3'].forEach((label, i) => text(145 + i * 87, 43, label))
    text(54, 68, '可用')
    text(54, 99, r1 === 1 ? 'P1 完成' : 'P1')
    text(54, 130, r4 === 1 ? 'P4 完成' : 'P4')
    for (let j = 0; j < 2; j++) {
      svg += dot(...pos(1, j, 63), 7, sky)
      svg += dot(...pos(0, j, 94 - 31 * r1 + 62 * (t4 - r4)), 7, teal)
      if (r4 !== 1) circle(...pos(0, j, 125), 8)
    }
    svg += dot(...pos(2, 0, 63 + 31 * (t1 - r1)), 7, gold)
    svg += dot(...pos(2, 1, 125 - 62 * r4), 7, gold)
    if (r1 !== 1) circle(...pos(2, 0, 94), 8)
    if (p > .75) {
      circle(...pos(1, 2, 63), 9 * at(.75, 1), 'var(--bad)')
      svg+=fade(at(.75,.9),focus(209,49,66,28,'var(--bad)'))
    }
    foot(p >= .75 ? 'R2 只有 2 个，2＜3，无安全序列' : p >= .37 ? 'P1 归还后，可用 (2, 2, 1)' : '起初可用 (0, 2, 1)')
    return svg
  }

  if (id === 86) {
    const option=Math.min(4,Math.floor(p*5))
    explain(p===1?'只看没越过竖线的两行，选 *C、E*。':
      '检查 *'+'ABCDE'[option]+'*，竖线位置等于 N × (W−1)。')
    const rows = [['A', 2, 0], ['B', 3, 2], ['C', 3, 4], ['D', 5, 3], ['E', 6, 6]]
    title('竖线表示各进程都未完成时的占用上限')
    rows.forEach(([label, m, max], i) => {
      const y = 39 + i * 23
      if(i===option&&p<1)svg+=focus(10,y-10,338,21,accent,5)
      text(26, y + 5, label)
      const ratio = clamp(p * 5 - i)
      for (let j = 0; j < m; j++) svg += dot(71 + j * 29, y, 8 * ease(ratio * m - j), j < max ? sky : teal)
      scan(56 + max * 29, y - 8, y + 9)
      if (ratio === 1) text(300, y + 5, m > max ? '有剩余' : '可能死锁')
    })
    foot(p === 1 ? 'C、E 满足 M ≤ N×(W−1)，可能死锁' : '资源总量超过竖线，就至少多出 1 个')
    return svg
  }

  if (id === 78 || id === 80) {
    const dining = id === 78
    const n = dining ? 5 : 3
    const pos = i => [180 + 101 * Math.sin(i * 2 * Math.PI / n), 87 - 49 * Math.cos(i * 2 * Math.PI / n)]
    const broken = dining && p >= .58
    explain(dining?(p<.42?'沿箭头追踪，每人都拿了一根筷子。':broken?
      '空出一个座位，*4 号* 能先凑齐两根。':'首尾接上了，没人能先吃完。'):
      (p<.54?'P1 等 P2 的 R2，P2 又等 P3 的 R3。':'P3 需要 P1 的 R1，*三人* 就能闭合一圈。'))
    title(dining ? (broken ? '让 5 号暂时离席' : '每个人都在等下一位的筷子') : 'P4 只需 R2，不能参与互相等待')
    for (let i = 0; i < n; i++) {
      const a = pos(i), b = pos(i + 1)
      const length = Math.hypot(a[0] - b[0], a[1] - b[1])
      const gap = (dining ? 20 : 35) / length
      const time = dining ? progress(0, .56) : p
      const z = broken && i >= 3 ? 1 - at(.58, .84) : ease((time - i * .7 / n) / .3)
      if (z > .06) {
        const start = between(a, b, gap), end = between(a, b, 1 - gap)
        svg += arrow(...start, ...between(start, end, z), muted)
        if (z === 1) svg += trace(...start,...end,ease((p*n)%1),'#cc7823',2)
      }
      if (dining) {
        const move = i === 4 && broken ? at(.58, 1) : 0
        badge(a[0] - move * 44, a[1], i + 1, move ? sky : teal, 15)
        const [x, y] = between([a[0] + 19, a[1]], [pos(3)[0] - 18, pos(3)[1]], move)
        svg += line(x - 2, y + 8, x + 2, y - 8, gold, 4)
      } else box(a[0] - 31, a[1] - 12, 62, 24, 'P' + (i + 1) + ' 持R' + (i + 1), colors[i])
    }
    foot(dining ? broken ? '限 4 人，4 号拿到第二根，等待环断开' : '每个人都等下一位，最后又等回第一位'
      : p < .9 ? '箭头指向自己在等的进程' : 'P1 → P2 → P3 → P1，最少 3 个进程')
    return svg
  }


  if (id === 254) {
    explain(p<.45?'按*控制方式*分成彩色和黑白两组。':p<.84?
      '同一组终端沿着连线共用一份驱动。':'数上面的驱动，*3＋2 台终端* 只需 2 份代码。')
    title(p > .45 ? '同一类终端共用一份驱动' : '按控制方式把 5 台终端分组')
    for (let i = 0; i < 5; i++) {
      const color = i < 3 ? teal : sky
      const x = lerp(48 + i * 66, i < 3 ? 39 + i * 54 : 250 + (i - 3) * 61, at(0, .45))
      const destination = i < 3 ? 93 : 280
      if (p >= .45) {
        svg += line(destination, 67, x, 107, muted)
        svg += trace(destination,67,x,105,at(.45+.045*i,.8+.045*i),i<3?accent:'#517fc2',2)
      }
      svg += rect(x - 20, 105, 40, 24, color, 3) + line(x, 129, x, 136, muted) + line(x - 10, 136, x + 10, 136, muted)
      if (i < 3) [red, gold, sky].forEach((c, j) => { svg += dot(x - 10 + j * 10, 117, 4, c) })
      else svg += line(x - 12, 117, x + 12, 117, dark)
    }
    box(37, 36, 112, 31, '彩色驱动 × 1', teal)
    box(224, 36, 112, 31, '黑白驱动 × 1', sky)
    foot(p > .8 ? '2 类终端，2 份驱动程序' : '同一组终端的控制方式相同')
    return svg
  }

  if (id === 279) {
    explain(p<.6?'同一竖线走过一个格子，表示分出 *10 ms*。':
      p<1?'3 人已轮完，5 人组还需要 *2 个时间片*。':'轮转一周多等 20 ms，*响应时间变长*。')
    title('固定每人的时间片为 10 ms')
    ;[3, 5].forEach((n, row) => {
      const y = 43 + 54 * row
      text(34, y + 17, n + ' 人')
      for (let i = 0; i < n; i++) {
        const x = 65 + i * 45
        svg += rect(x, y, 43, 26, wash, 3, muted)
        const z = clamp(p * 5 - i)
        if (z) svg += rect(x, y, 43 * z, 26, colors[i % 4], 3)
        if (z === 1) text(x + 21, y + 18, '10', 14, dark)
      }
      if (p * 5 >= n) {
        text(322, y + 17, n * 10 + ' ms')
        svg+=trace(66,y+31,65+n*45-2,y+31,1)
      }
    })
    scan(65 + 225 * p, 33, 131)
    foot(p === 1 ? '一轮从 30 ms 增至 50 ms，响应变慢' : '同样的时间片，人数越多，一轮越久')
    return svg
  }

  if (id === 386) {
    explain(p<.47?'先分给进程 A 一个时间片，由 *2 个线程* 共享。':
      p<.87?'再分给进程 B 一个时间片，由 *100 个线程* 共享。':'内核轮转的单位是*进程*，所以两边一样长。')
    title('内核只给进程分配时间片')
    for (let i = 0; i < 2; i++) {
      const x = 23 + 158 * i
      const z = clamp(2 * p - i)
      box(x, 39, 156, 31, '进程 ' + (i ? 'B' : 'A'), colors[i])
      text(x + 78, 99, i ? '100 个线程' : '2 个线程')
      if (z > 0) svg += rect(x, 111, 156 * z, 7, colors[i], 2)
      const pieces=i?100:2
      for(let j=1;j<pieces*z;j++)svg+=line(x+156*j/pieces,111,x+156*j/pieces,118,wash,i?.4:2)
      if (z === 1) text(x + 78, 137, '得到 1 片')
    }
    scan(23 + p * 314, 33, 78)
    foot(p < .85 ? '同一进程里的线程共享它的时间片' : '每轮 A 和 B 各得 1 片，比例 1∶1')
    return svg
  }

  if (id === 311 || id === 323 || id === 385) {
    const kernel = id === 385
    const assigned = Math.floor(100 * p)
    explain(kernel?(p<.55?'内核直接调度*线程*，左侧每个点占一片。':'线程越多，进程分到的总时间越多。'):
      id===311?(p<.58?'先统一为毫秒，每行代表 *10 个进程*。':'一轮刚好用满 2 秒，每人最多 *20 ms*。'):
      p<.5?'假设每次只运行*一个线程*，所有线程都就绪。':'只有进程内也依次轮转，才是*每线程一次*。')
    title(kernel ? '每个就绪线程各领一个时间片'
      : id === 311 ? '把 2 秒＝2 000 ms 分给 100 个进程' : '假设 100 个线程依次轮转')
    const x = i => 25 + 14 * (i % 10), y = i => 37 + Math.floor(i / 10) * 11
    for (let i = 0; i < 100; i++) {
      const z = clamp(p * 100 - i)
      if (z > 0) svg += dot(x(i), y(i), 4.5 * z, kernel ? sky : teal)
      else circle(x(i), y(i), 3)
    }
    const cursor = Math.min(p * 100, 99), k = Math.floor(cursor)
    const row=Math.floor(k/10)
    svg+=focus(14,30+row*11,148,13,accent,4)
    circle(lerp(x(k), x(Math.min(k+1,10*row+9)), cursor - k), y(k), 6, ink)
    text(253, 58, kernel ? 'A 有 2 个线程' : id === 311 ? '每人 20 ms' : '每个点是一个线程')
    if (kernel) svg += dot(241, 81, 6, teal) + dot(263, 81, 6, teal)
    else text(253, 90, '已分配 ' + assigned + ' 次')
    text(253, 123, kernel ? 'B 已得 ' + assigned + ' 片' : id === 311 ? '用时 ' + assigned * 20 + ' ms' : '剩余 ' + (100 - assigned) + ' 次')
    foot(kernel ? 'A、B 时间比＝2÷100＝1/50' : id === 311 ? '2 000 ÷ 100 ＝ 20 ms' : '按此假设，每个线程执行 100÷100＝1 次')
    return svg
  }
  return ''
}
