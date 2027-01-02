(() => {
  'use strict';

  // Only use source to locate relationships. All displayed values come from
  // snapshots or from printed text. No expression from the editor is executed.
  const ident = String.raw`[\p{L}_$][\p{L}\p{N}_$]*`;
  const testName = new RegExp(`^${ident}$`, 'u');
  const owner = new WeakMap();
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function inspect(source) {
    const clean = source.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g,
      text => text.replace(/[^\n]/g, ' '));
    const lines = clean.split(/\r?\n/);
    const files = [];
    const buffers = [];
    const stream = new RegExp(String.raw`(${ident})\s*=\s*new\s+(FileInputStream|FileOutputStream|FileReader|FileWriter)\s*\(\s*"([^"]+)"`, 'gu');
    const allocation = new RegExp(String.raw`(${ident})\s*=\s*new\s+(?:byte|char)\s*\[\s*([\d_]+)\s*\]`, 'gu');
    source.split(/\r?\n/).forEach((text, i) => {
      for (const [, key, type, file] of text.matchAll(stream)) {
        if (lines[i].includes(type)) files.push({ key, type, file, line: i + 1 });
      }
      for (const [, key, size] of lines[i].matchAll(allocation)) {
        buffers.push({ key, capacity: Number(size.replaceAll('_', '')), line: i + 1 });
      }
    });
    const reads = new RegExp(String.raw`(${ident})\s*\[([^\]\n]+)\]`, 'gu');
    const records = new RegExp(String.raw`(${ident})\s*\[[^\]]+\]\s*([<>])=?\s*(${ident})\s*\)\s*\{?\s*\3\s*=\s*\1\s*\[`, 'gu');
    const updates = new RegExp(String.raw`(${ident})\s*(?:([+*])=|=\s*\1\s*([+*]))\s*(${ident})\s*;`, 'gu');
    const cubes = new RegExp(String.raw`(${ident})\s*=\s*(${ident})\s*\*\s*\2\s*\*\s*\2\s*\+\s*(${ident})\s*\*\s*\3\s*\*\s*\3\s*\+\s*(${ident})\s*\*\s*\4\s*\*\s*\4\s*;`, 'u');
    const digits = new RegExp(String.raw`(${ident})\s*=\s*(${ident})\s*\/\s*100\s*;`, 'u');
    const loops = new RegExp(String.raw`for\s*\([^:;]+?\s+(${ident})\s*:\s*(${ident})\s*\)`, 'gu');
    const accumulators = [...clean.matchAll(updates)].map(m => ({
      name: m[1], symbol: m[2] || m[3], operand: m[4],
      line: clean.slice(0, m.index).split('\n').length
    }));
    const cube = clean.match(cubes);
    const hundred = clean.match(digits);
    return {
      lines,
      files, buffers,
      reads: lines.map(line => [...line.matchAll(reads)]),
      records: [...clean.matchAll(records)],
      loops: [...clean.matchAll(loops)],
      accumulators,
      cube: cube && { total: cube[1], parts: cube.slice(2), target: hundred?.[1] === cube[2] ? hundred[2] : '' }
    };
  }

  function subscript(expression, vars) {
    const terms = expression.replace(/\s/g, '').split(/([+-])/);
    let index = 0;
    for (let i = 0; i < terms.length; i += 2) {
      const token = terms[i];
      const part = /^\d+$/.test(token) ? Number(token) : vars[token];
      if (!Number.isSafeInteger(part)) return;
      index += terms[i - 1] === '-' ? -part : part;
    }
    return index;
  }

  // Recognize adjacent comparisons in a nested loop. Read both positions
  // from the live frame, so renaming the array or index also works.
  function sortSpec(lines) {
    const loops = [];
    for (const [i, line] of lines.entries()) {
      if (/\b(?:for|while)\s*\(/.test(line)) loops.push(i + 1);
      const pair = line.match(/\bif\s*\(\s*([\p{L}\p{N}_$]+)\s*\[([^\]]+)\]\s*([<>])=?\s*\1\s*\[([^\]]+)\]/u);
      if (!pair || loops.length < 2) continue;
      const [, name, left, operator, right] = pair;
      const index = (vars) => {
        const a = subscript(left, vars), b = subscript(right, vars);
        return b === a + 1 ? a : -1;
      };
      return { name, index, ascending: operator === '>', outer: loops.at(-2), compare: i + 1 };
    }
  }

  function arrayInfo(name, values, vars, old, at, source) {
    const selected = [];
    let pointer = '';
    let position = -1;
    function select(i, label) {
      if (!(i >= 0 && i < values.length)) return;
      if (!selected.includes(i)) selected.push(i);
      if (position < 0) {
        position = i;
        pointer = label;
      }
    }
    const accesses = source.reads[at] || [];
    for (const [, array, key] of accesses) {
      if (array === name) select(subscript(key, vars), key.trim());
    }
    for (const [, key, array] of source.loops) {
      if (array !== name || !own(vars, key)) continue;
      const i = values.indexOf(vars[key]);
      if (i >= 0 && values.lastIndexOf(vars[key]) === i) select(i, key);
    }
    // Loop headers may be separate trace events. Follow only a live index
    // whose use as a subscript occurs in the nearby body of that loop.
    if (!selected.length && /\b(?:for|while)\s*\(/.test(source.lines[at])) {
      for (let i = at + 1; i <= at + 3 && i < source.reads.length; i++) {
        const read = source.reads[i].find(m => m[1] === name && testName.test(m[2].trim()));
        if (read) {
          const key = read[2].trim();
          if (source.lines[at].includes(key)) select(vars[key], key);
          break;
        }
      }
    }
    const flags = new Map();
    for (const [, array, sign, key] of source.records) {
      if (array !== name || !Number.isFinite(vars[key])) continue;
      const index = values.indexOf(vars[key]);
      if (index < 0) continue;
      const current = flags.get(index) || [];
      if (!current.some(f => f.key === key)) current.push({ key, sign, changed: old[key] !== vars[key] });
      flags.set(index, current);
    }
    const previous = Array.isArray(old[name]) ? old[name] : [];
    const moved = values.findIndex((v, i) => previous[i] !== v);
    const focus = position < 0 ? Math.max(moved, 0) : position;
    return { name, values, previous, position, pointer, selected, flags, focus };
  }

  function element(parent, cls, value = '') {
    const node = document.createElement('div');
    node.className = 'jsc-' + cls;
    node.textContent = value;
    parent.append(node);
    return node;
  }

  function display(value) {
    if (value && typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  function label(node, value) {
    const text = display(value);
    if (node.title === text && node.textContent) return;
    node.title = text;
    node.textContent = text.length > 40 ? text.slice(0, 39) + '…' : text;
  }

  function motion(node, frames, duration = 320) {
    if (!node.animate) return;
    for (const animation of node.getAnimations()) animation.cancel();
    node.animate(frames, { duration, easing: 'cubic-bezier(.22,.78,.27,1)' });
  }

  function pulse(node) {
    motion(node, [
      { transform: 'scale(.82)', opacity: .52 },
      { transform: 'scale(1.09)', opacity: 1 },
      { transform: 'scale(1)' }
    ]);
  }

  // Reuse cells and their in-flight animations across trace events.
  function slots(parent, cells, count, create) {
    while (cells.length > count) cells.pop().node.remove();
    while (cells.length < count) cells.push(create(parent));
  }

  function plot(stage) {
    const caption = element(stage, 'caption');
    const name = element(caption, 'name');
    const info = element(caption, 'detail');
    const rail = element(stage, 'rail');
    const grid = element(rail, 'plot');
    const cursor = element(rail, 'cursor');
    const cells = [];
    let lastStart;
    let lastCount;

    function create(parent) {
      const node = element(parent, 'slot');
      const pin = element(node, 'pin');
      const piece = element(node, 'piece');
      const number = element(piece, 'number');
      const axis = element(piece, 'axis');
      const column = element(axis, 'column');
      const index = element(node, 'index');
      return { node, pin, piece, number, column, index };
    }

    return (data, animate) => {
      const { values, selected, position, flags, previous } = data;
      const count = Math.min(values.length, 9);
      const start = Math.min(Math.max(0, data.focus - Math.floor(count / 2)), values.length - count);
      const sameWindow = lastStart === start && lastCount === count;
      lastStart = start;
      lastCount = count;
      const visible = values.slice(start, start + count);
      const numeric = visible.every(Number.isFinite);
      const high = numeric ? Math.max(...visible, 0) : 0;
      const low = numeric ? Math.min(...visible, 0) : 0;
      // Divide by the largest magnitude first: extrema may be near Double.MAX_VALUE.
      const magnitude = Math.max(high, -low) || 1;
      const extent = high / magnitude - low / magnitude || 1;
      const zero = high === 0 && low === 0 ? 100 : high / magnitude / extent * 100;
      const range = values.length > count ? `[${start}…${start + count - 1}] / ${data.length ?? values.length}` : '';
      const location = position >= 0 ? `${data.pointer} → [${position}]` : '';
      label(name, data.name);
      label(info, [location, range].filter(Boolean).join('  '));
      grid.style.setProperty('--jsc-zero', zero + '%');
      grid.classList.toggle('jsc-words', !numeric);
      grid.classList.toggle('jsc-flags', Boolean(flags.size));
      rail.classList.toggle('jsc-pointing', position >= 0);
      cursor.hidden = position < 0;
      if (position >= 0) cursor.style.left = 100 * (position - start + .5) / count + '%';

      slots(grid, cells, count, create);
      cells.forEach((c, k) => {
        const index = start + k;
        const value = values[index];
        const changed = value !== previous[index];
        const pins = flags.get(index) || [];
        const key = data.keys?.[index] ?? `[${index}]`;
        label(c.pin, pins.map(p => `${p.sign === '>' ? '↑' : '↓'}${p.key}`).join(' '));
        label(c.number, value);
        label(c.index, key);
        c.node.classList.toggle('jsc-on', selected.includes(index));
        c.node.classList.toggle('jsc-record', pins.length > 0);
        c.node.classList.toggle('jsc-changed', changed && previous.length > 0);
        c.node.classList.toggle('jsc-negative', numeric && value < 0);
        if (numeric) {
          const size = Math.abs(value) / magnitude / extent * 100;
          c.column.style.top = (value < 0 ? zero : zero - size) + '%';
          c.column.style.height = size + '%';
        }
        if (animate && pins.some(pin => pin.changed)) {
          motion(c.pin, [{ transform: 'translateY(26px) scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], 420);
        }
        if (!animate || !changed) return;
        if (!sameWindow && index >= previous.length && previous.length) {
          motion(c.piece, [
            { transform: 'translate(70%,-18px) scale(.8)', opacity: 0 },
            { transform: 'translate(0,0) scale(1)', opacity: 1 }
          ], 390);
          return;
        }
        if (previous.length === 0 || !sameWindow) return;
        const from = previous.indexOf(value);
        const isMove = from >= start && from < start + count && previous.lastIndexOf(value) === from
          && values[from] !== value;
        if (isMove && !data.keys) {
          const distance = (from - index) * 100;
          const arc = from < index ? -14 : 14;
          motion(c.piece, [
            { transform: `translateX(${distance}%)` },
            { transform: `translate(${distance / 2}%, ${arc}px)`, offset: .45 },
            { transform: 'translate(0,0)' }
          ], 370);
        } else {
          pulse(c.number);
        }
      });
    };
  }

  function accumulator(stage) {
    const line = element(stage, 'conduit');
    const operand = element(line, 'operand');
    const input = element(operand, 'amount');
    const inputName = element(operand, 'tag');
    const pipe = element(line, 'pipe');
    const operation = element(pipe, 'operator');
    const tank = element(line, 'tank');
    const result = element(tank, 'amount');
    const resultName = element(tank, 'tag');
    const particle = element(pipe, 'particle');
    const formula = element(stage, 'formula');
    return ({ spec, vars, old, at }, animate) => {
      const { name, operand, symbol } = spec;
      const value = vars[operand];
      const total = vars[name];
      const before = old[name];
      const sign = symbol === '*' ? '×' : '+';
      const changed = before !== total && Number.isFinite(before);
      const matches = (symbol === '*' ? before * value : before + value) === total;
      const applied = matches && (at === spec.line || changed);
      label(input, value);
      label(inputName, operand);
      label(result, total);
      label(resultName, name);
      label(operation, sign);
      label(particle, value);
      label(formula, applied ? `${before} ${sign} ${value} = ${total}` : '');
      line.classList.toggle('jsc-feeding', applied);
      if (!animate) return;
      if (value !== old[operand]) pulse(input);
      if (applied) {
        motion(particle, [
          { left: '-20%', opacity: 0, transform: 'translateY(0) scale(.65)' },
          { left: '42%', opacity: 1, transform: 'translateY(-30px) scale(1)' },
          { left: '118%', opacity: 0, transform: 'translateY(0) scale(.65)' }
        ], 490);
        motion(tank, [
          { transform: 'scale(1)' }, { transform: 'scale(.96)', offset: .6 },
          { transform: 'scale(1.09)', offset: .82 }, { transform: 'scale(1)' }
        ], 560);
      }
    };
  }

  function cubeSum(stage) {
    const group = element(stage, 'digits');
    const digits = Array.from({ length: 3 }, () => {
      const node = element(group, 'digit');
      return { node, value: element(node, 'amount'), key: element(node, 'tag') };
    });
    const pair = element(stage, 'pair');
    const total = element(pair, 'sum');
    const relation = element(pair, 'relation');
    const target = element(pair, 'target');
    return ({ spec, vars, old }, animate) => {
      const sum = vars[spec.total];
      const n = vars[spec.target];
      const ready = spec.parts.reduce((v, key) => v + vars[key] ** 3, 0) === sum;
      const matched = n === sum && Number.isFinite(n);
      pair.classList.toggle('jsc-equal', matched && ready);
      digits.forEach((part, i) => {
        const key = spec.parts[i];
        label(part.key, key);
        label(part.value, `${vars[key]}³`);
        if (animate && vars[key] !== old[key]) pulse(part.value);
      });
      label(total, `${spec.total} = ${sum}`);
      relation.hidden = target.hidden = !Number.isFinite(n);
      label(target, `${spec.target} = ${n}`);
      label(relation, ready ? (matched ? '=' : '≠') : '');
      if (animate && old[spec.total] !== sum) pulse(total);
    };
  }

  function products(output) {
    if (!/[×xX*]/.test(output)) return;
    const pattern = /^(-?\d+)\s*[×xX*]\s*(-?\d+)\s*=\s*(-?\d+)$/;
    const rows = [];
    for (const line of output.trim().split(/\r?\n/)) {
      if (!line.trim()) continue;
      const items = line.trim().split(/[\t ]+(?=-?\d+\s*[×xX*])/).map(term => term.match(pattern));
      if (items.some(term => !term)) return;
      rows.push(items);
    }
    return rows.length ? rows : undefined;
  }

  function table(stage) {
    const current = element(stage, 'formula');
    const grid = element(stage, 'matrix');
    const slotsByRow = [];
    return ({ rows }, animate) => {
      const shown = rows.slice(-10);
      const lastRow = shown.at(-1);
      const last = lastRow.at(-1);
      label(current, last[0]);
      const width = Math.min(10, Math.max(...shown.map(row => row.length), shown.length));
      grid.style.setProperty('--jsc-columns', width);
      slots(grid, slotsByRow, shown.length, parent => ({ node: element(parent, 'mrow'), cells: [] }));
      shown.forEach((terms, r) => {
        const series = slotsByRow[r];
        const visible = terms.slice(-width);
        slots(series.node, series.cells, visible.length, parent => ({ node: element(parent, 'product') }));
        visible.forEach((term, i) => {
          const node = series.cells[i].node;
          const added = node.title !== term[0];
          node.title = term[0];
          if (added) node.textContent = term[3];
          node.classList.toggle('jsc-latest', term === last);
          if (added && animate && term === last) pulse(node);
        });
      });
    };
  }

  function tokens(stage) {
    const lane = element(stage, 'lane');
    const pieces = [];
    return ({ entries, old }, animate) => {
      slots(lane, pieces, entries.length, parent => {
        const node = element(parent, 'token');
        return { node, key: element(node, 'tag'), value: element(node, 'text') };
      });
      entries.forEach(([key, value], index) => {
        const part = pieces[index];
        label(part.key, key);
        label(part.value, value);
        const changed = old[key] !== value;
        part.node.classList.toggle('jsc-on', changed);
        if (animate && changed) pulse(part.node);
      });
    };
  }

  function printed(stage) {
    const paper = element(stage, 'paper');
    const glyphs = [];
    return ({ output }, animate) => {
      const text = Array.from(output.trimEnd().split(/\r?\n/).at(-1)).slice(-42);
      slots(paper, glyphs, text.length, parent => ({ node: element(parent, 'glyph') }));
      text.forEach((ch, i) => {
        const node = glyphs[i].node;
        if (node.textContent === ch) return;
        node.textContent = ch;
        if (animate) {
          motion(node, [
            { transform: 'translateY(-15px) scale(.65)', opacity: .1 },
            { transform: 'translateY(0) scale(1)', opacity: 1 }
          ], 210 + i * 14);
        }
      });
    };
  }

  function streamInfo(frame, source, entries) {
    const input = entries.find(([, type]) => type === 'FileInputStream' || type === 'FileReader');
    if (!input) return;
    const bytes = input[1] === 'FileInputStream';
    const output = entries.find(([, type]) => type === (bytes ? 'FileOutputStream' : 'FileWriter'));
    if (!output) return;
    const line = source.lines[frame.line - 1] || '';
    const read = line.match(new RegExp(String.raw`(${ident})\s*=\s*(${ident})\s*\.\s*read\s*\(\s*(${ident})\s*\)`, 'u'));
    const write = line.match(new RegExp(String.raw`(${ident})\s*\.\s*write\s*\(\s*(${ident})\s*,\s*0\s*,\s*(${ident}|\d+)\s*\)`, 'u'));
    const reading = read?.[2] === input[0];
    const writing = write?.[1] === output[0];
    const buffer = reading ? read[3] : writing ? write[2] : entries.find(([, value]) => Array.isArray(value))?.[0];
    const countKey = reading ? read[1] : writing ? write[3] : '';
    const count = /^\d+$/.test(countKey) ? Number(countKey) : frame.vars[countKey];
    const values = frame.vars[buffer];
    let capacity = frame.lengths?.[buffer];
    if (!capacity && Array.isArray(values)) {
      if (!clipped(values)) capacity = values.length;
      else {
        const match = source.buffers.findLast(item => item.line <= frame.line && item.key === buffer);
        capacity = match?.capacity;
      }
    }
    function file([key, type]) {
      const match = source.files.findLast(item => item.key === key && item.type === type && item.line <= frame.line + 1);
      return match?.file || type;
    }
    return { from: file(input), to: file(output), bytes, count, countKey, capacity, reading, writing, buffer, values };
  }

  function transfer(stage) {
    const header = element(stage, 'caption');
    const type = element(header, 'name');
    const action = element(header, 'detail');
    const path = element(stage, 'flow');
    const start = element(path, 'file');
    const incoming = element(path, 'arrow', '→');
    const middle = element(path, 'buffer');
    const tank = element(middle, 'storage');
    const fill = element(tank, 'fill');
    const key = element(middle, 'tag');
    const outgoing = element(path, 'arrow', '→');
    const end = element(path, 'file');
    const packet = element(path, 'packet');
    const sample = element(stage, 'sample');
    return (data, animate) => {
      const { from, to, bytes, count, countKey, capacity, reading, writing, buffer, values } = data;
      const unit = bytes ? '字节' : '字符';
      const valid = Number.isInteger(count) && count > 0;
      const direction = reading ? '读入' : '写出';
      const quantity = count === -1 ? '读取结束' : `${direction} ${count} ${unit}`;
      label(type, bytes ? '字节流' : '字符流');
      label(action, Number.isInteger(count) ? quantity : buffer ? '分配缓冲区' : '打开文件流');
      label(start, from);
      label(end, to);
      label(key, buffer || '缓冲区');
      start.classList.toggle('jsc-active', reading && valid);
      incoming.classList.toggle('jsc-active', reading && valid);
      outgoing.classList.toggle('jsc-active', writing && valid);
      end.classList.toggle('jsc-active', writing && valid);
      fill.style.height = valid && capacity ? Math.min(100, 100 * count / capacity) + '%' : '0%';
      const cap = capacity ? `容量 ${capacity} ${unit}` : '';
      const amount = countKey && Number.isInteger(count) && !/^\d/.test(countKey) ? `${countKey} = ${count}` : '';
      const peek = valid && Array.isArray(values) ? values.slice(0, Math.min(4, count)).map(v =>
        bytes && Number.isInteger(v) ? (v & 255).toString(16).padStart(2, '0').toUpperCase() : JSON.stringify(v)
      ).join(' ') : '';
      const preview = peek ? (bytes ? 'HEX ' : '') + peek + (count > 4 ? ' …' : '') : '';
      sample.textContent = [amount, cap, preview].filter(Boolean).join(' · ');
      sample.hidden = !sample.textContent;
      for (const animation of packet.getAnimations()) animation.cancel();
      if (animate && valid && (reading || writing)) {
        motion(packet, [
          { left: reading ? '13%' : '50%', opacity: 0 },
          { opacity: 1, offset: .28 },
          { opacity: 1, offset: .74 },
          { left: reading ? '50%' : '87%', opacity: 0 }
        ], 470);
        pulse(reading ? tank : end);
      }
    };
  }

  function fields(stage) {
    const path = element(stage, 'caption');
    element(path, 'name', 'this');
    const method = element(path, 'detail');
    const group = element(stage, 'members');
    const parts = [];
    return ({ frame, members, old, line }, animate) => {
      label(method, frame.method ? frame.method + '()' : '');
      slots(group, parts, members.length, parent => {
        const node = element(parent, 'member');
        return { node, key: element(node, 'tag'), arrow: element(node, 'direction'), value: element(node, 'text') };
      });
      members.forEach(([key, value], i) => {
        const part = parts[i];
        const name = key.slice(5);
        const writing = line.includes(key) && line.includes('=');
        const reading = frame.kind === 'return' && line.includes(name);
        const active = writing || reading || old[key] !== value;
        label(part.key, key);
        label(part.value, value);
        part.arrow.textContent = reading ? '→' : writing ? '←' : '·';
        part.node.classList.toggle('jsc-active', active);
        if (animate && active) {
          const from = writing ? 'translateX(18px)' : 'translateX(-18px)';
          motion(part.value, [{ transform: from, opacity: .2 }, { transform: 'none', opacity: 1 }]);
        }
      });
    };
  }

  function clipped(values) {
    return values.length === 33 && values[32] === '…';
  }

  function choose(frame, previous, source) {
    const vars = frame.vars || {};
    const old = previous?.vars || {};
    const at = frame.line - 1;
    const entries = Object.entries(vars).filter(([, value]) => !Array.isArray(value) || value.length);
    const flow = streamInfo(frame, source, entries);
    if (flow) return [transfer, flow];
    const members = entries.filter(([name]) => name.startsWith('this.'));
    if (members.length) return [fields, { frame, members: members.slice(0, 6), old, line: source.lines[at] || '' }];
    const arrays = entries.filter(([, value]) => Array.isArray(value));
    if (arrays.length) {
      const uses = source.reads[at] || [];
      const [name, values] = arrays.find(([key]) => uses.some(read => read[1] === key))
        || arrays.find(([key]) => key !== 'args') || arrays[0];
      const truncated = clipped(values);
      const data = arrayInfo(name, truncated ? values.slice(0, -1) : values, vars, old, at, source);
      data.length = frame.lengths?.[name] ?? (truncated ? '…' : values.length);
      return [plot, data];
    }
    const output = String(frame.stdout ?? '');
    const rows = products(output);
    if (rows) return [table, { rows }];
    const spec = source.accumulators.find(s => Number.isFinite(vars[s.operand]) && Number.isFinite(vars[s.name]));
    if (spec) return [accumulator, { spec, vars, old, at: frame.line }];
    const cube = source.cube;
    if (cube && Number.isFinite(vars[cube.total]) && cube.parts.every(key => Number.isFinite(vars[key]))) {
      return [cubeSum, { spec: cube, vars, old }];
    }
    const lines = output.trim().split(/\r?\n/);
    if (lines.length > 1 && lines.every(line => line.trim() && Number.isFinite(Number(line)))) {
      const values = lines.slice(-9).map(Number);
      const before = String(previous?.stdout ?? '').trim();
      const earlier = before ? before.split(/\r?\n/).slice(-9).map(Number) : [];
      return [plot, {
        name: '输出', values, previous: earlier, keys: values.map(() => ''),
        position: -1, selected: [values.length - 1], flags: new Map(), focus: 0
      }];
    }
    if (entries.length && entries.every(([, value]) => Number.isFinite(value))) {
      const keys = entries.slice(0, 9).map(([key]) => key);
      const changed = keys.flatMap((key, i) => old[key] !== vars[key] ? [i] : []);
      return [plot, {
        name: frame.method || '', keys, values: keys.map(k => vars[k]), previous: keys.map(k => old[k]),
        position: -1, selected: changed, flags: new Map(), focus: 0
      }];
    }
    if (entries.length) return [tokens, { entries: entries.slice(0, 6), old }];
    if (output.trim()) return [printed, { output }];
  }

  function mount(host, question, source = '') {
    owner.get(host)?.destroy();
    const context = inspect(String(source));
    const stage = document.createElement('div');
    stage.className = 'jsc-stage';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    host.replaceChildren(stage);
    host.hidden = true;
    let mode;
    let draw;
    let key;
    let disposed = false;
    const player = {
      sort: sortSpec(context.lines),
      // Keep complete arithmetic states together when a loop redeclares
      // its operands. Intermediate digit declarations have no sum yet.
      ready(frame) {
        const { cube, accumulators } = context;
        if (cube && frame.kind !== 'output') return own(frame.vars, cube.total);
        if (accumulators.length && frame.kind !== 'output') {
          const target = accumulators.find(s => own(frame.vars, s.name));
          if (target) return own(frame.vars, target.operand) && frame.kind !== 'branch';
        }
        return true;
      },
      render(frame, previousFrame, animate = true) {
        if (disposed) return;
        const view = frame && choose(frame, previousFrame, context);
        const moving = animate && !reduced.matches;
        if (!view) {
          host.hidden = true;
          stage.replaceChildren();
          mode = null;
          return;
        }
        if (host.hidden) host.hidden = false;
        const [next, data] = view;
        if (!moving) {
          stage.classList.remove('jsc-motion');
          for (const animation of stage.getAnimations({ subtree: true })) animation.cancel();
        }
        if (next !== mode || data.name !== key) {
          stage.replaceChildren();
          draw = next(stage);
          mode = next;
          key = data.name;
        }
        stage.classList.toggle('jsc-motion', moving);
        draw(data, moving);
      },
      destroy() {
        if (disposed) return;
        disposed = true;
        stage.remove();
        host.hidden = true;
        owner.delete(host);
      }
    };
    owner.set(host, player);
    return player;
  }

  window.javaScene = { mount };
})();
