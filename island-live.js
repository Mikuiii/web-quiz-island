(() => {
  'use strict';
  const endpoints = [
    'https://mikuiii.w7s.io/web-quiz-island/v1',
    'https://mikuiii.w7s.cloud/web-quiz-island/v1'
  ];
  const heartbeat = 24000;
  let preferred = 0;
  const $ = id => document.getElementById(id);
  const chart = $('tidalChart');
  const fmt = n => n.toLocaleString('zh-CN');
  const courses = ['web','network','os','marx','java'];
  let snapshot, period = 'today', selected = 23, offline = false;
  let tide;

  function courseSum(data, field) {
    return courses.reduce((sum,key) => sum + data.courses[key][field], 0);
  }

  function drawCourses() {
    document.querySelectorAll('[data-period]').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.period === period));
    });
    if (!snapshot) return;
    const sum = courseSum(snapshot,period);
    for (const key of courses) {
      const n = snapshot.courses[key][period], ratio = sum ? n * 100 / sum : 0;
      const el = $('volume-' + key);
      if (!el) continue;
      let share = Number(ratio.toFixed(1)) + '%';
      if (n && ratio < .1) share = '<0.1%';
      if (n < sum && ratio > 99.9) share = '>99.9%';
      el.querySelector('em').style.width = n ? 'max(2px,' + ratio + '%)' : '0';
      el.querySelector('span').textContent = fmt(n) + ' 题';
      const percent = el.querySelector('b');
      if (percent) percent.textContent = sum ? share : '';
      const label = (period === 'today' ? '今日' : '累计') + '全岛刷题 ' + fmt(n) + ' 题' +
        (sum ? '，占 ' + share : '');
      el.setAttribute('aria-label', label);
      el.title = label;
    }
  }

  // Monotone cubic interpolation keeps crests at real hourly samples.
  function waterline(points, step) {
    const slope = points.map((p,i,a) => {
      if (!i || i === a.length-1) return 0;
      const l = p.y - a[i-1].y, r = a[i+1].y - p.y;
      return l*r <= 0 ? 0 : 2*l*r/(l+r);
    });
    return points.reduce((path,p,i,a) => {
      if (!i) return `M${p.x} ${p.y}`;
      const prev = a[i-1];
      return path + `C${prev.x+step/3} ${prev.y+slope[i-1]/3} ${p.x-step/3} ${p.y-slope[i]/3} ${p.x} ${p.y}`;
    },'');
  }

  const ship = `<g id="boat" stroke="#24545b" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.65">
    <path d="M0-11V-38l11 3-11 4" fill="#ff866d"/>
    <path d="M-1-30-15-12h14Z" fill="#fffdf2"/>
    <path d="M3-27Q13-22 15-13L3-12Z" fill="#ffca55"/>
    <path d="M-21-12-4-8 21-13 12-2Q0 2-13-2Z" fill="#fffefa"/>
    <path d="M-21-12-4-8-13-2Z" fill="#8cddda"/>
    <path d="M-4-8 12-2" fill="none"/>
    <path d="M-24 1q6-3 12 0t12 0t12 0t12 0" fill="none" stroke="#009d99" stroke-width="2.5"/>
  </g>`;

  function moveBoat() {
    if (!tide) return;
    const {points, times, height, width, peak, ticks} = tide;
    const {x,y} = points[selected];
    const now = selected === 23;
    const clock = times[selected];
    const day = clock > times[23] ? '昨天' : '今天';
    const label = now ? '本小时' : day + ' ' + clock + ':00';
    const amount = fmt(snapshot?.hours[selected] || 0) + ' 题';
    chart.setAttribute('aria-valuenow',selected);
    chart.setAttribute('aria-valuetext',snapshot ? label + ' ' + amount : '暂无数据');
    if (snapshot) $('hourLabel').innerHTML = `${label} <b>${amount}</b>`;
    $('tideMarker').style.transform = `translate(${x}px,${y}px)`;
    $('tideGuide').setAttribute('d',`M0 0V${height-y}`);
    $('tideGlow').setAttribute('height',height-y);
    if (peak !== -1) $('peakPin').style.opacity = selected === peak ? '0' : '1';
    const gap = width < 420 ? 47 : 57;
    const visible = ticks.filter(i => Math.abs(points[i].x - x) >= gap);
    visible.push(selected);
    $('axisHours').innerHTML = visible.map(i =>
      `<span class="${i===selected?'picked':''}" style="left:${points[i].x/width*100}%">${i===23?'现在':times[i]+':00'}</span>`
    ).join('');
  }

  function drawTide() {
    const plot = $('seaPlot'), width = plot.clientWidth, height = plot.clientHeight;
    if (!width || !height) return;
    const compact = width < 540;
    const values = snapshot?.hours || Array(24).fill(0);
    const max = Math.max(...values);
    // A cached copy of the former home page can load this script after an update.
    const peakLabel = $('tidePeak');
    const peak = max && peakLabel ? values.lastIndexOf(max) : -1;
    const start = Math.max(compact ? 34 : 45, fmt(max).length * 9 + 10);
    const step = (width - start - (compact ? 19 : 26)) / 23;
    const headroom = compact ? 62 : 71;
    const base = height - 13, amplitude = base - (peakLabel ? headroom : 42);
    const level = n => base - amplitude * n / Math.max(1,max);
    const points = values.map((n,i) => ({x:start + i * step, y:level(n)}));
    const current = Math.floor((snapshot?.now ?? Date.now()) / 3600000) + 8;
    const times = points.map((_,i) => String((current-23+i)%24).padStart(2,'0'));
    const ticks = width < 290 ? [0,8,16,23] : compact ? [0,6,12,18,23] : [0,4,8,12,16,20,23];
    tide = {points, times, height, width, peak, ticks, start, step};
    if (peakLabel && snapshot) {
      peakLabel.hidden = false;
      peakLabel.classList.toggle('emptyTide',!max);
      const day = peak > -1 && times[peak] > times[23] ? '昨天 ' : '';
      peakLabel.textContent = max ? `高峰 ${day}${times[peak]}:00 · ${fmt(max)} 题` : '近 24 小时暂无刷题记录';
      const anchor = max ? points[peak].x : width / 2;
      const labelWidth = peakLabel.offsetWidth;
      peakLabel.style.left = Math.max(0,Math.min(width-labelWidth,anchor-labelWidth/2)) + 'px';
      chart.setAttribute('aria-description',peakLabel.textContent);
    }
    const line = waterline(points,step);
    // The plotted line stops at the first and last data points. Carry the
    // water out to both edges of the screen without inventing more observations.
    const edge = Math.ceil((document.body.clientWidth-width)/2)+20;
    const left = points[0], right = points[23], far = width+edge;
    const span = edge + left.x, wing = Math.min(150, span * .4);
    const coast = p => p.y + (base - 15 - p.y) * Math.min(1, span / 230);
    const area = line + `C${right.x+wing} ${right.y} ${far-wing} ${coast(right)} ${far} ${coast(right)}
      V${height+28}H${-edge}V${coast(left)}C${-edge+wing} ${coast(left)-wing*.11} ${left.x-wing} ${left.y} ${left.x} ${left.y}Z`;
    const unit = 10 ** Math.max(0,Math.floor(Math.log10(Math.max(max/2,1))));
    const interval = Math.max(1,Math.floor(max/2/unit)*unit);
    const levels = [0,interval,2*interval].filter(n => snapshot && n <= max);
    const guides = levels.map(n => `<g transform="translate(0 ${level(n)})">
      <path d="M${start} 0H${right.x}" stroke="#186d74" stroke-dasharray="3 5" opacity=".23"/>
      <text x="${start-11}" y="4" text-anchor="end">${fmt(n)}</text></g>`).join('');
    const foam = Array.from({length:Math.ceil((width+edge*2)/47)},(_,i) => {
      const start = i*47+11*Math.sin(i*6.9)-edge;
      const top = height - 14 - ((i*i*3+i*43)%53);
      const scale = .6 + (i*13%7)*.17;
      return `<path transform="translate(${start} ${top}) scale(${scale} 1)" d="M0 0q9 0 13-1.5T27-1Q35 0 42 0 29 1 22 0T12 0Q4 1 0 0Z"/>`;
    }).join('');
    plot.setAttribute('viewBox', `0 0 ${width} ${height}`);
    // The ship follows a selected hour. Keep its mast and sails mounted while
    // moving the indicator so dragging does not restart the rocking animation.
    let scenery = $('tideWater');
    if (!scenery) {
      plot.innerHTML = `<g id="tideWater"></g><g id="tideMarker">
        <rect id="tideGlow" x="-10" width="20" rx="10" fill="white" opacity=".32"/>
        <path id="tideGuide" stroke="#087e77" stroke-dasharray="3 4" stroke-width="1.5"/>
        <g id="tideScale">${ship}</g>
      </g>`;
      scenery = $('tideWater');
    }
    $('tideScale').setAttribute('transform',`scale(${compact ? .82 : 1.02})`);
    scenery.innerHTML = `
      <defs>
        <linearGradient id="tideFill" gradientUnits="userSpaceOnUse" x1="0" y1="${base-amplitude}" x2="0" y2="${height+28}">
          <stop stop-color="#05a89f"/><stop offset=".6" stop-color="#55d4c8"/><stop offset="1" stop-color="#f2f9f8"/>
        </linearGradient>
        <clipPath id="pool"><path d="${area}"/></clipPath>
      </defs>
      <g>
        <g fill="white" opacity=".34" transform="translate(28 -25)">${foam}</g>
        <path d="${area}" fill="url(#tideFill)"/>
        <g class="tideLevels">${guides}</g>
        <g clip-path="url(#pool)">
          <path d="${area}" transform="translate(0 6)" fill="none" stroke="#fff" stroke-width="2" opacity=".42"/>
          <g fill="white" opacity=".68">${foam}</g>
        </g>
        <path d="${line}" fill="none" stroke="#fff" stroke-width="6" opacity=".86" stroke-linecap="round"/>
        <path d="${line}" fill="none" stroke="#008b82" stroke-width="3" stroke-linecap="round"/>
        ${points.map((p,i) => ticks.includes(i) || values[i] ?
          `<circle cx="${p.x}" cy="${p.y}" r="3.6" fill="white" stroke="#008b82" stroke-width="2"/>` : '').join('')}
        ${peak !== -1 ? `<g id="peakPin" transform="translate(${points[peak].x} ${points[peak].y})">
          <path d="M0 -5V${32-points[peak].y}" stroke="#9c6420" stroke-dasharray="3 3" stroke-width="1.6"/>
          <circle r="6.2" fill="#ffb243" stroke="white" stroke-width="2.4"/>
        </g>` : ''}
      </g>`;
    moveBoat();
  }

  function setupChart() {
    for (const button of document.querySelectorAll('[data-period]')) {
      button.onclick = () => { period = button.dataset.period; drawCourses(); };
    }
    function select(index) {
      const next = Math.min(23,Math.max(0,index));
      if (selected !== next) { selected = next; moveBoat(); }
    }
    function point(event) {
      if (!tide) return;
      const r = chart.getBoundingClientRect();
      const x = (event.clientX - r.left) * tide.width / r.width;
      select(Math.round((x - tide.start) / tide.step));
    }
    chart.addEventListener('pointerdown', e => {chart.setPointerCapture(e.pointerId);point(e)});
    chart.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' || chart.hasPointerCapture(e.pointerId)) point(e);
    });
    chart.addEventListener('pointerleave', e => {if (e.pointerType === 'mouse') select(23)});
    chart.addEventListener('keydown', e => {
      const keys = {ArrowLeft:selected-1,ArrowRight:selected+1,ArrowDown:selected-1,ArrowUp:selected+1,Home:0,End:23,Escape:23};
      if (Object.hasOwn(keys,e.key)) {e.preventDefault();select(keys[e.key])}
    });
    chart.addEventListener('blur',() => select(23));
    new ResizeObserver(drawTide).observe(chart);
    drawTide();
  }

  function render(data) {
    const total = courseSum(data,'total');
    const gain = snapshot ? total - courseSum(snapshot,'total') : 0;
    const changed = !snapshot || Math.floor(snapshot.now/3600000) !== Math.floor(data.now/3600000) ||
      data.hours.some((n,i) => n !== snapshot.hours[i]);
    snapshot = data;
    $('ashore').textContent = fmt(data.online) + ' 人在岛上';
    $('ashore').classList.remove('waiting');
    $('islandLearned').textContent = fmt(data.learned);
    $('islandTotal').textContent = fmt(total);
    $('islandToday').textContent = fmt(courseSum(data,'today'));
    const counter = $('islandTotal').parentElement;
    if (gain > 0 && counter.offsetWidth + 60 < document.body.clientWidth * .54) {
      counter.dataset.gain = '+' + fmt(gain);
      setTimeout(() => delete counter.dataset.gain, 2300);
    }
    drawCourses();
    if (changed || offline) drawTide();
  }

  function unavailable() {
    offline = true;
    if (!chart) return;
    $('ashore').textContent = snapshot ? '更新暂停' : '统计离线';
    $('ashore').classList.add('waiting');
    if (!snapshot) $('hourLabel').textContent = '暂时无法同步';
  }

  if (chart) setupChart();
  if (location.origin !== 'https://mikuiii.github.io' || !window.crypto?.randomUUID) {
    unavailable();
    return;
  }

  // Each retry uses the original event ID, even when sent from another tab.
  // Keep this queue separate from the course keys and never read users' answers.
  const prefix = 'island-count:';
  const queue = new Map();
  let visitor = crypto.randomUUID(), lastPing = 0, timer, busy = false, failures = 0;
  try {
    const key = 'island-visitor';
    if (!localStorage.getItem(key)) localStorage.setItem(key,visitor);
    visitor = localStorage.getItem(key) || visitor;
    for (const name of Object.keys(localStorage)) {
      if (!name.startsWith(prefix)) continue;
      try {
        const e = JSON.parse(localStorage.getItem(name));
        if (name === prefix + e.id && Date.now()-Number(e.id.slice(0,13)) < 48*3600000 &&
            courses.includes(e.course) && Number.isInteger(e.count) && e.count > 0) queue.set(e.id,e);
        else localStorage.removeItem(name);
      } catch {}
    }
  } catch {}
  function collect() {
    for (const {at,course,count} of window.islandCounts.splice(0)) {
      const event = {id:at + '-' + crypto.randomUUID(), course, count};
      queue.set(event.id,event);
      try {
        if (queue.size <= 200) localStorage.setItem(prefix+event.id,JSON.stringify(event));
      } catch {}
    }
    refresh();
  }

  function validSnapshot(data) {
    return data?.courses && courses.every(k => Number.isSafeInteger(data.courses[k]?.total) &&
      Number.isSafeInteger(data.courses[k]?.today)) && Number.isSafeInteger(data.now) &&
      Array.isArray(data.hours) && data.hours.length === 24 && data.hours.every(Number.isSafeInteger) &&
      Number.isSafeInteger(data.online) && Number.isSafeInteger(data.learned);
  }

  // Both domains reach the same database. Reuse the body (including receipt
  // IDs) even when the first write succeeded but its response was lost.
  async function sync(body) {
    for (let attempt = 0; attempt < endpoints.length; attempt++) {
      const index = (preferred + attempt) % endpoints.length;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      try {
        const options = {
          credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
          signal: controller.signal
        };
        if (body) Object.assign(options, {method: 'POST', body, keepalive: true});
        const response = await fetch(endpoints[index], options);
        if (!response.ok) throw new Error('stats offline');
        const data = await response.json();
        // A mirror can still serve the four-course aggregate during rollout.
        if (data?.courses && !data.courses.java) data.courses.java = {total:0, today:0};
        if (!validSnapshot(data)) throw new Error('invalid stats');
        preferred = index;
        return data;
      } catch (error) {
        if (!navigator.onLine || attempt === endpoints.length - 1) throw error;
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  async function refresh() {
    if (busy) return;
    clearTimeout(timer);
    if (document.hidden || !navigator.onLine) {
      if (!navigator.onLine) unavailable();
      return;
    }
    busy = true;
    const events = Array.from(queue.values()).slice(0,12);
    const post = !!events.length || Date.now() - lastPing >= heartbeat;
    try {
      const data = await sync(post ? JSON.stringify({visitor,events}) : null);
      if (post) lastPing = Date.now();
      for (const e of events) {
        queue.delete(e.id);
        try {localStorage.removeItem(prefix+e.id)} catch {}
      }
      if (chart) render(data);
      offline = false;
      failures = 0;
    } catch {
      failures++;
      unavailable();
    } finally {
      busy = false;
      if (!document.hidden && navigator.onLine) {
        const wait = failures ? Math.min(30000, 1500 * 2**failures) :
          queue.size ? 100 : chart ? 3000 : Math.max(100, heartbeat - (Date.now() - lastPing));
        timer = setTimeout(refresh, wait);
      }
    }
  }
  window.addEventListener('quiz-answered', collect);
  window.addEventListener('offline',unavailable);
  window.addEventListener('online',refresh);
  window.addEventListener('pageshow',e => {if(e.persisted) refresh()});
  document.addEventListener('visibilitychange',refresh);
  collect();
})();
