(() => {
  'use strict';

  const has = q => q.p === 5 || (q.p === 1 && q.q.includes('\n'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = ['#ff8698','#ffb066','#ffda54','#8bdd92','#54d6ca','#87b6ff','#b399f7','#ef95cd'];

  function codeView(host, source, highlight) {
    // Keep the original line numbers, including blank lines and closing braces.
    const rows = highlight(source).split(/\r?\n/).map((line, index) => {
      const node = document.createElement('div');
      node.dataset.line = index + 1;
      const indent = line.match(/^[ \t]*/)[0];
      node.innerHTML = `<span class="jm-indent">${indent}</span><span>${line.slice(indent.length)}</span>`;
      return node;
    });
    host.replaceChildren(...rows);
    let active;
    return (number, exchange = false) => {
      const next = rows[number - 1];
      const style = exchange ? 'jm-exchange' : 'jm-active';
      if (next && next === active && next.className === style) return;
      if (active && active !== next) active.className = '';
      active = next;
      if (!active) {
        host.scrollTop = 0;
        return;
      }
      active.className = style;
      const top = active.offsetTop;
      const height = host.clientHeight;
      if (top < host.scrollTop || top + active.offsetHeight > host.scrollTop + height) {
        host.scrollTop = Math.max(0, top - height * .35);
      }
    };
  }

  // Record bar identities as the trace arrives. The first array write can
  // temporarily duplicate a value, so keep both bars until the swap completes.
  function sortStep(spec, frame, previous, end = false) {
    const next = frame.vars[spec.name];
    if (!Array.isArray(next) || !next.length || next.length > 12 || !next.every(Number.isFinite)) return;
    const step = previous ? { ...previous } : { left:-1, round:0, compares:0, swaps:0, settled:0 };
    const { left, initial, order } = step;
    if (end) {
      step.action = 'end';
      step.left = -1;
    } else if (frame.kind === 'loop' && frame.line === spec.outer) {
      step.action = 'round';
      const last = left + 1;
      if (step.round && left >= 0 && last === next.length - step.settled - 1) {
        const inPlace = next.every((value, i) => {
          if (i === last) return true;
          return spec.ascending === (i < last) ? value <= next[last] : value >= next[last];
        });
        if (inPlace) step.settled++;
      }
      step.round++;
      step.left = -1;
    } else if (frame.kind === 'compare' && frame.line === spec.compare) {
      const index = spec.index(frame.vars);
      if (index < 0 || index + 1 >= next.length) return;
      step.action = 'compare';
      step.left = index;
      step.compares++;
    } else if (frame.kind === 'step') {
      step.action = left < 0 ? 'start' : 'write';
      if (left >= 0 && next[left] !== next[left + 1] &&
          next[left] === initial[order[left + 1]] && next[left + 1] === initial[order[left]]) {
        step.action = 'swap';
        step.order = order.slice();
        step.order[left] = order[left + 1];
        step.order[left + 1] = order[left];
        step.swaps++;
      }
    } else return;

    if (!initial || initial.length !== next.length ||
        (step.action !== 'write' && next.some((v, i) => v !== initial[step.order[i]]))) {
      // A handwritten assignment may change the array without a swap.
      step.initial = next;
      step.order = next.map((_, i) => i);
      step.settled = 0;
      if (step.left + 1 >= next.length) step.left = -1;
    }
    if (end && next.every((v,i) => !i || (spec.ascending ? v >= next[i - 1] : v <= next[i - 1]))) {
      step.settled = next.length;
    }
    return step;
  }

  function bubbleChart(host) {
    host.innerHTML = `<div class="jm-stats">
      <span>第 <b>0</b> 轮</span><span>比较 <b>0</b></span><span>交换 <b>0</b></span>
    </div><div class="jm-bars"></div>`;
    const counters = host.querySelectorAll('b');
    const rail = host.querySelector('.jm-bars');
    let bars, initial, jumps = [], flight = 0;

    function build(next) {
      initial = next;
      const order = [...next].sort((a,b) => a - b);
      const min = Math.min(order[0], 0), range = (order.at(-1) - min) || 1;
      rail.style.setProperty('--count', next.length);
      bars = next.map(value => {
        const bar = document.createElement('div');
        bar.className = 'jm-stick';
        bar.style.setProperty('--color', palette[order.indexOf(value) % palette.length]);
        bar.style.height = `calc(28px + ${(value - min) / range * 38}%)`;
        const digit = document.createElement('span');
        digit.textContent = value;
        bar.append(digit);
        return bar;
      });
      rail.replaceChildren(...bars);
    }

    function exchange(a, b, duration) {
      const arc = b.offsetHeight + 9;
      flight = duration - 65;
      jumps = [
        a.animate([
          { transform:'translate(-100%, -7px)', easing:'ease-out' },
          { transform:`translate(-100%, -${arc}px)`, offset:.26 },
          { transform:`translate(-50%, -${arc + 11}px)`, offset:.48 },
          { transform:`translate(0, -${arc}px)`, offset:.71, easing:'ease-in' },
          { transform:'translate(0, 0)', offset:.92 },
          { transform:'translate(0, -3px)', offset:.96 },
          { transform:'translate(0, 0)' }
        ], flight),
        b.animate([
          { transform:'translateX(100%)' },
          { transform:'translateX(100%)', offset:.25 },
          { transform:'translateX(0)', offset:.72 }
        ], flight)
      ];
      for (const jump of jumps) jump.pause();
    }

    function draw(state, duration) {
      for (const jump of jumps) jump.cancel();
      jumps = [];
      if (state.initial !== initial) build(state.initial);
      const { order, left, action } = state;
      counters[0].textContent = state.round;
      counters[1].textContent = state.compares;
      counters[2].textContent = state.swaps;
      order.forEach((id, i) => {
        const bar = bars[id];
        bar.style.setProperty('--slot', i);
        const active = left >= 0 && (i === left || i === left + 1);
        bar.classList.toggle('jm-selected', active);
        bar.classList.toggle('jm-lift', i === left && action === 'write');
        bar.classList.toggle('jm-dim', left >= 0 && !active);
        bar.classList.toggle('jm-set', i >= bars.length - state.settled);
      });
      if (action === 'swap' && !reduced.matches) {
        exchange(bars[order[left + 1]], bars[order[left]], duration);
      }
    }

    function seek(offset, swaps) {
      if (!jumps.length) return;
      for (const jump of jumps) jump.currentTime = offset;
      const count = String(offset < flight ? swaps - 1 : swaps);
      if (counters[2].textContent !== count) counters[2].textContent = count;
    }
    return { draw, seek };
  }

  // Assign each recorded step a stable interval. A long run can skip frames
  // during playback, but all of its steps remain available when seeking.
  function timeline(frames) {
    const delays = {start:480, round:650, compare:865, write:285, swap:940, end:600};
    const outputs = frames.filter(frame => frame.kind === 'output').length;
    let time = 0;
    for (const frame of frames) {
      const action = frame.sort?.action;
      const delay = action ? delays[action] : frame.kind === 'output' ? 650 : 510;
      const speed = Math.max(1, frames.length / (action ? 65 : 42));
      frame.start = time;
      frame.duration = !action && frame.kind === 'output' && outputs < 12
        ? 650 : Math.max(action ? 135 : 1, Math.round(delay / speed));
      time += frame.duration;
    }
    return Math.ceil(time / 1000) * 1000;
  }

  function stepAt(frames, time) {
    let low = 0, high = frames.length;
    while (low + 1 < high) {
      const mid = Math.floor((low + high) / 2);
      if (frames[mid].start <= time) low = mid;
      else high = mid;
    }
    return low;
  }

  function clock(ms) {
    return Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  }

  function player(host, question, source, highlight, follow = () => {}) {
    const lineCount = source.split(/\r?\n/).length;
    host.innerHTML = `<div class="jm-stage"><div class="jm-picture">
      <div class="jm-sort" hidden></div><div class="jm-data"></div>
    </div><div class="jm-controls" hidden>
      <button class="jm-toggle" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>
      <input class="jm-seek" type="range" min="0" step="1" value="0" aria-label="动画进度">
      <span class="jm-time"></span>
    </div><div class="jm-code" dir="ltr"></div></div>`;
    const stage = host.firstElementChild;
    const picture = stage.querySelector('.jm-picture');
    const scene = window.javaScene.mount(stage.querySelector('.jm-data'), question, source);
    const showCode = codeView(stage.querySelector('.jm-code'), source, highlight);
    const sorting = stage.querySelector('.jm-sort');
    const chart = scene.sort && bubbleChart(sorting);
    const controls = stage.querySelector('.jm-controls');
    const toggle = controls.querySelector('.jm-toggle');
    const seek = controls.querySelector('.jm-seek');
    const time = controls.querySelector('.jm-time');
    const frames = [];
    let current = -1, elapsed = 0, duration = 0, lastTick, request;
    let finished = false, disposed = false, visible = true, truncated = false;
    let playing = !reduced.matches, held = false, frozen = [], lastSortFrame;

    function draw(index, moving) {
      const frame = frames[index];
      const previous = frames[index - 1];
      const action = frame.sort?.action;
      stage.classList.toggle('jm-still', !moving);
      if (action) {
        if (sorting.hidden) scene.render(null);
        sorting.hidden = false;
        chart.draw(frame.sort, frame.duration);
      } else {
        sorting.hidden = true;
        scene.render(frame, previous, moving);
      }
      showCode(frame.line, action === 'write' || action === 'swap');
      if (frames[current]?.line !== frame.line) follow(frame.line);
      current = index;
    }

    function paint(ms, moving = false) {
      elapsed = Math.max(0, Math.min(duration, ms));
      const index = stepAt(frames, elapsed);
      const frame = frames[index];
      if (index !== current || (!moving && !stage.classList.contains('jm-still'))) draw(index, moving);
      if (frame.sort?.action === 'swap') chart.seek(elapsed - frame.start, frame.sort.swaps);
      if (!held) seek.value = Math.round(elapsed);
      seek.style.setProperty('--played', elapsed / duration * 100 + '%');
      const label = clock(elapsed) + ' / ' + clock(duration);
      if (time.textContent !== label) {
        time.textContent = label;
        seek.setAttribute('aria-valuetext', label);
      }
    }

    function tick(now) {
      paint(elapsed + Math.max(0, Math.min(150, now - lastTick)), true);
      lastTick = now;
      if (elapsed >= duration) {
        playing = false;
        schedule();
      } else request = requestAnimationFrame(tick);
    }

    function schedule() {
      cancelAnimationFrame(request);
      if (disposed || !duration) return;
      const done = elapsed >= duration;
      const label = done ? '重新播放' : playing ? '暂停' : '播放';
      if (toggle.title !== label) {
        toggle.title = label;
        toggle.setAttribute('aria-label', label);
        toggle.querySelector('path').setAttribute('d', done
          ? 'M4 3v7h7L8 7a6 6 0 1 1-2 6H3a9 9 0 1 0 3-8Z'
          : playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l15-9z');
      }
      if (!playing || held || !visible || document.hidden) {
        for (const animation of picture.getAnimations({ subtree:true })) {
          if (animation.playState !== 'running') continue;
          animation.pause();
          frozen.push(animation);
        }
        return;
      }
      for (const animation of frozen) {
        if (animation.playState === 'paused') animation.play();
      }
      frozen = [];
      lastTick = performance.now();
      request = requestAnimationFrame(tick);
    }

    function feed(frame, stdout) {
      if (disposed || finished || !frame) return;
      if (frame.truncated) { truncated = true; return; }
      if (!Number.isInteger(frame.line) || frame.line < 1 || frame.line > lineCount) return;
      if (!frame.vars || typeof frame.vars !== 'object' || Array.isArray(frame.vars)) return;
      if (!Object.keys(frame.vars).length && !stdout) return;
      if (!scene.ready(frame)) return;
      const next = { ...frame, stdout:String(stdout || '') };
      if (chart) {
        const previous = frames.at(-1)?.sort;
        if (Array.isArray(frame.vars[scene.sort.name])) lastSortFrame = next;
        next.sort = sortStep(scene.sort, frame, previous);
        if (previous && !next.sort) return;
      }
      frames.push(next);
      if (frames.length === 1 && visible && !document.hidden) draw(0, playing);
    }

    function finish(result) {
      if (disposed || finished) return;
      if (!result.ok) fallback();
      if (lastSortFrame && !truncated && frames.at(-1)?.sort) {
        const sort = sortStep(scene.sort, lastSortFrame, frames.at(-1).sort, true);
        if (sort) frames.push({ ...lastSortFrame, sort });
      }
      if (!frames.length && result.stdout) {
        const line = source.split(/\r?\n/).findIndex(text => /\bSystem\s*\.\s*out\b/.test(text));
        feed({line:line + 1 || lineCount, kind:'output', vars:{}}, result.stdout);
      }
      finished = true;
      if (!frames.length) {
        if (result.line) showCode(result.line);
        return;
      }
      duration = timeline(frames);
      seek.max = duration;
      controls.hidden = false;
      if (visible && !document.hidden) paint(0, playing);
      schedule();
    }

    function replay() {
      if (disposed || !duration) return;
      playing = true;
      if (current === 0) {
        scene.render(null);
        current = -1;
      }
      paint(0, true);
      schedule();
    }

    function togglePlayback() {
      if (elapsed >= duration) return replay();
      playing = !playing;
      schedule();
    }

    function release() {
      if (!held) return;
      held = false;
      if (elapsed >= duration) playing = false;
      schedule();
    }

    function manual(ms) {
      playing = false;
      paint(ms);
      schedule();
    }

    function keydown(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const key = event.key;
      if (key === ' ' && event.target === seek) {
        if (!event.repeat) togglePlayback();
      } else if (key === 'Home') manual(0);
      else if (key === 'End') manual(duration);
      else if (key === 'ArrowRight' || key === 'ArrowUp') manual(frames[current + 1]?.start ?? duration);
      else if (key === 'ArrowLeft' || key === 'ArrowDown') manual(frames[current - 1]?.start ?? 0);
      else return;
      event.preventDefault();
      event.stopPropagation();
    }

    function visibility() {
      if (!visible || document.hidden) follow(0);
      else {
        if (current >= 0) follow(frames[current].line);
        if (duration) paint(elapsed, playing);
      }
      schedule();
    }

    function fallback() {
      if (disposed) return;
      cancelAnimationFrame(request);
      frames.length = 0;
      current = -1;
      elapsed = duration = 0;
      finished = truncated = held = false;
      frozen = [];
      lastSortFrame = null;
      controls.hidden = sorting.hidden = true;
      scene.render(null);
      showCode(0);
      follow(0);
    }

    function destroy() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(request);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('blur', release);
      scene.destroy();
      follow(0);
      stage.remove();
    }

    toggle.addEventListener('click', togglePlayback);
    controls.addEventListener('keydown', keydown);
    seek.addEventListener('pointerdown', () => {
      held = true;
      schedule();
    });
    seek.addEventListener('input', () => {
      if (held) paint(+seek.value);
      else manual(+seek.value);
    });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    return {
      feed, finish, replay, fallback, destroy,
      get truncated() { return truncated; },
      setVisible(value) { visible = value; visibility(); }
    };
  }

  function traceOptions(source, animation) {
    let instrumented;
    try {
      instrumented = window.javaTrace.instrument(source);
    } catch {
      // Let javac diagnose the original program if parsing failed.
      instrumented = null;
    }
    return { instrumented, onFrame:animation.feed, onFallback:animation.fallback };
  }

  function readingSource(q) {
    if(q.p===5)return q.a;
    const body=q.q.split('\n').slice(1);
    if(body.at(-1)!=='}')body.pop();
    const code=body.join('\n');
    if(q.chapter===6&&q.n===4){
      return `public class Main {\n    public static void main(String[] args) {\n${code}\nSystem.out.println(str1 == str2);\nSystem.out.println(str1.equals(str2));\n    }\n}`;
    }
    if(q.chapter===4&&q.n===5){
      const tests=q.o.map(expr=>`System.out.println(${expr});`);
      body.splice(-2,0,...tests);
      return body.join('\n');
    }
    if(q.chapter===10){
      return code.replace('in.______','in.read()').replace('FileInputStream in =',
        'try (FileOutputStream out = new FileOutputStream("itcast.txt")) { out.write(new byte[]{65,66,67}); }\n        FileInputStream in =');
    }
    return code;
  }

  function mount(host, question, highlight, loadRuntime) {
    const source = readingSource(question);
    let animation, disposed = false, running = false, started = false, visible = false;
    async function run() {
      started = true;
      try {
        await loadRuntime();
        if (disposed) return;
        animation = player(host, question, source, highlight);
        animation.setVisible(visible);
        running = true;
        const result = await window.javaRunner.run(source, question, null, '', traceOptions(source, animation));
        if (disposed) return;
        animation.finish(result);
        if (!result.ok) {
          const message = document.createElement('small');
          message.textContent = result.message;
          host.append(message);
        }
      } catch {
        if (!disposed) host.textContent = '加载失败，请刷新后重试。';
      } finally {
        running = false;
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (disposed) return;
      visible = entry.isIntersecting;
      if (visible && !started) run();
      animation?.setVisible(visible);
    });
    observer.observe(host);
    return { destroy() {
      disposed = true;
      observer.disconnect();
      if (running) window.javaRunner.stop();
      animation?.destroy();
      host.remove();
    }};
  }
  window.javaMotion = {has, mount, player, traceOptions};
})();
