(() => {
  'use strict';

  const has = q => q.p === 5 || (q.p === 1 && q.q.includes('\n'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = ['#ff8698','#ffb066','#ffda54','#8bdd92','#54d6ca','#87b6ff','#b399f7','#ef95cd'];

  function codeView(host, lines, highlight, focus) {
    const rows = lines.flatMap((line, i) => {
      let trimmed = line.trim();
      if (!trimmed || /^(?:\/\/|\/\*|\*|import |package )/.test(trimmed) || /^}+$/.test(trimmed)) return [];
      if (!/['"]/.test(trimmed)) {
        trimmed = trimmed.replace(/\s*\/\/.*$/, '');
        if (/^for\s*\(/.test(trimmed)) trimmed = trimmed.replace(/\s*([=<>])\s*/g, '$1').replace(/ - /g, '-');
      }
      return [{ line:i + 1, text:trimmed, indent:line.search(/\S/) }];
    });
    let offset = -1;
    function show(number, exchange = false) {
      const at = rows.findIndex(row => row.line >= (number || focus || 0));
      const inView = offset >= 0 && at >= offset && at < offset + 7;
      const start = inView ? offset : Math.max(0, Math.min(at < 0 ? rows.length : at - 3, rows.length - 7));
      if (start !== offset) {
        offset = start;
        const visible = rows.slice(start, start + 7);
        const inset = Math.min(...visible.map(row => row.indent));
        host.replaceChildren(...visible.map(row => {
          const node = document.createElement('div');
          node.dataset.line = row.line;
          node.style.setProperty('--indent', Math.min(3, (row.indent - inset) / 4));
          node.innerHTML = highlight(row.text);
          return node;
        }));
      }
      for (const node of host.children) {
        node.className = +node.dataset.line === number ? (exchange ? 'jm-exchange' : 'jm-active') : '';
      }
    }
    show(0);
    return show;
  }

  // A swap takes two writes. Keep the original two bars alive while the
  // temporary variable holds one value and both array slots hold the other.
  function bubbleChart(host, spec) {
    host.innerHTML = `<div class="jm-stats">
      <span>第 <b>0</b> 轮</span><span>比较 <b>0</b></span><span>交换 <b>0</b></span>
    </div><div class="jm-bars"></div>`;
    const counters = host.querySelectorAll('b');
    const rail = host.querySelector('.jm-bars');
    let bars = [], values = [], left = -1, round = 0, compares = 0, swaps = 0, settled = 0;

    function reset() {
      bars = [];
      values = [];
      left = -1;
      round = compares = swaps = settled = 0;
      rail.replaceChildren();
    }

    function build(next) {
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
      values = next;
      rail.replaceChildren(...bars);
    }

    function exchange(ms) {
      const a = bars[left], b = bars[left + 1];
      bars[left] = b;
      bars[left + 1] = a;
      swaps++;
      if (reduced.matches) return;
      const arc = b.offsetHeight + 9;
      const timing = { duration:ms - 65 };
      const jump = a.animate([
        { transform:'translate(-100%, -7px)', easing:'ease-out' },
        { transform:`translate(-100%, -${arc}px)`, offset:.26 },
        { transform:`translate(-50%, -${arc + 11}px)`, offset:.48 },
        { transform:`translate(0, -${arc}px)`, offset:.71, easing:'ease-in' },
        { transform:'translate(0, 0)', offset:.92 },
        { transform:'translate(0, -3px)', offset:.96 },
        { transform:'translate(0, 0)' }
      ],timing);
      jump.onfinish = () => {
        if (a.parentElement === rail) counters[2].textContent = swaps;
      };
      b.animate([
        { transform:'translateX(100%)' },
        { transform:'translateX(100%)', offset:.25 },
        { transform:'translateX(0)', offset:.72 }
      ],timing);
    }

    function draw(frame, action, delay) {
      const next = frame.vars[spec.name];
      if (!bars.length) build(next);
      if (action === 'round') {
        if (round && left >= 0) {
          const end = left + 1;
          const inPlace = next.every((value,i) => {
            if (i === end) return true;
            return spec.ascending === (i < end) ? value <= next[end] : value >= next[end];
          });
          if (inPlace && end === bars.length - settled - 1) settled++;
        }
        round++;
        left = -1;
      } else if (action === 'compare') {
        left = spec.index(frame.vars);
        compares++;
      } else if (action === 'swap') {
        exchange(delay);
        values = next;
      } else if (action === 'end') {
        left = -1;
        if (next.every((v,i) => !i || (spec.ascending ? v >= next[i - 1] : v <= next[i - 1]))) settled = next.length;
      }
      if (action !== 'write' && (values.length !== next.length || values.some((value,i) => value !== next[i]))) {
        // Keep a handwritten, non-swap assignment faithful to the array.
        build(next);
        settled = 0;
      }
      counters[0].textContent = round;
      counters[1].textContent = compares;
      if (action !== 'swap' || reduced.matches) counters[2].textContent = swaps;
      bars.forEach((bar, i) => {
        bar.style.setProperty('--slot', i);
        const active = left >= 0 && (i === left || i === left + 1);
        bar.classList.toggle('jm-selected', active);
        bar.classList.toggle('jm-lift', i === left && action === 'write');
        bar.classList.toggle('jm-dim', left >= 0 && !active);
        bar.classList.toggle('jm-set', i >= bars.length - settled);
      });
    }

    function actionFor(frame) {
      const next = frame.vars[spec.name];
      if (!Array.isArray(next) || !next.length || next.length > 12 || !next.every(Number.isFinite)) return;
      if (frame.kind === 'loop' && frame.line === spec.outer) return 'round';
      if (frame.kind === 'compare' && frame.line === spec.compare) {
        const i = spec.index(frame.vars);
        if (i >= 0 && i + 1 < next.length) return 'compare';
      }
      if (frame.kind !== 'step') return;
      if (left < 0 || !bars.length) return 'start';
      const a = next[left], b = next[left + 1];
      if (a !== b && a === values[left + 1] && b === values[left]) return 'swap';
      return 'write';
    }
    return { reset, actionFor, draw };
  }

  function player(host, question, source, highlight, follow = () => {}) {
    const lines = source.split(/\r?\n/);
    host.innerHTML = `<div class="jm-stage"><div class="jm-picture">
      <div class="jm-sort" hidden></div><div class="jm-data"></div>
    </div><div class="jm-code" dir="ltr"></div></div>`;
    const stage = host.firstElementChild;
    const scene = window.javaScene.mount(stage.querySelector('.jm-data'), question, source);
    const showCode = codeView(stage.querySelector('.jm-code'), lines, highlight, scene.sort?.compare);
    const sorting = stage.querySelector('.jm-sort');
    const chart = scene.sort && bubbleChart(sorting, scene.sort);
    const frames = [];
    let timer, position = 0, previous, finished = false, disposed = false, visible = true;
    let useSort = false, truncated = false, outputs = 0;
    const delays = {start:480, round:650, compare:865, write:285, swap:940, end:600};

    function schedule() {
      if (disposed || !visible || document.hidden || timer || position >= frames.length) return;
      timer = setTimeout(next, 0);
    }
    function next() {
      timer = null;
      if (disposed || !visible || document.hidden) return;
      while (position < frames.length) {
        const frame = frames[position++];
        const action = frame.end && useSort ? 'end' : chart?.actionFor(frame);
        if (!useSort && action) {
          useSort = true;
          scene.render(null);
          sorting.hidden = false;
        }
        if (useSort && !action) continue;
        const delay = action ? delays[action] : frame.kind === 'output' ? 650 : 510;
        const speed = Math.max(1, frames.length / (action ? 65 : 42));
        const milestone = frame.kind === 'output' && outputs < 12;
        const ms = milestone ? 650 : Math.max(action ? 135 : 80, Math.round(delay / speed));
        if (action) chart.draw(frame, action, ms);
        else scene.render(frame, previous);
        showCode(frame.line, action === 'write' || action === 'swap');
        follow(frame.line);
        previous = frame;
        // Sample very long loops, retaining short-lived output and the end.
        if (!action && frames.length > 100 && finished) {
          const stop = Math.min(position + Math.floor(frames.length / 90), frames.length - 1);
          while (position < stop && (outputs > 95 || frames[position].kind !== 'output')) position++;
        }
        timer = setTimeout(next, ms);
        return;
      }
    }
    function feed(frame, stdout) {
      if (disposed || finished || !frame) return;
      if (frame.truncated) { truncated = true; return; }
      if (!Number.isInteger(frame.line) || frame.line < 1 || frame.line > lines.length) return;
      if (!frame.vars || typeof frame.vars !== 'object' || Array.isArray(frame.vars)) return;
      if (!Object.keys(frame.vars).length && !stdout) return;
      if (!scene.ready(frame)) return;
      if (frame.kind === 'output') outputs++;
      frames.push({ ...frame, stdout:String(stdout || '') });
      schedule();
    }
    function finish(result) {
      if (disposed) return;
      if (!result.ok) fallback();
      if (chart && !truncated && result.ok) {
        const final = frames.findLast(frame => Array.isArray(frame.vars[scene.sort.name]));
        if (final && final.vars[scene.sort.name].length <= 12) frames.push({ ...final, end:true });
      }
      if (!frames.length && result.stdout) {
        const line = lines.findIndex(text => /\bSystem\s*\.\s*out\b/.test(text));
        feed({line:line + 1 || lines.length, kind:'output', vars:{}}, result.stdout);
      }
      if (!frames.length && result.line) showCode(result.line);
      finished = true;
      schedule();
    }
    function resume() {
      clearTimeout(timer);
      timer = null;
      if (visible && !document.hidden) schedule();
      else follow(0);
    }
    function replay() {
      if (disposed || !frames.length) return;
      position = 0;
      previous = null;
      useSort = false;
      sorting.hidden = true;
      chart?.reset();
      resume();
    }
    function fallback() {
      if (disposed) return;
      frames.length = 0;
      outputs = 0;
      position = 0;
      previous = null;
      truncated = false;
      useSort = false;
      sorting.hidden = true;
      chart?.reset();
      scene.render(null);
      showCode(0);
      follow(0);
      resume();
    }
    function destroy() {
      if (disposed) return;
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', resume);
      scene.destroy();
      follow(0);
      stage.remove();
    }
    document.addEventListener('visibilitychange', resume);
    return {
      feed, finish, replay, fallback, destroy,
      get truncated() { return truncated; },
      setVisible(value) { visible = value; resume(); }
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
