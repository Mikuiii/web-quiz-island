(() => {
  'use strict';

  // Each frame is a snapshot. Seeking backwards never needs to replay side effects.
  function frame(line, title, detail, diagram, output = '', delay = 2350) {
    return { line, title, detail, diagram, output, delay };
  }

  function escape(value) {
    return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  }

  function cell(label, value, state = '') {
    return `<div class="jm-cell ${state}"><span>${escape(label)}</span><b>${escape(value)}</b></div>`;
  }

  function row(...items) {
    return `<div class="jm-row">${items.join('')}</div>`;
  }

  function route(items, position) {
    return `<div class="jm-route">${items.map(([label, value], i) =>
      cell(label, value, i === position ? 'jm-now' : i < position ? 'jm-done' : '')
    ).join('')}</div>`;
  }

  function link(from, to, active, arrow = '→') {
    return `<div class="jm-link ${active ? 'jm-now' : ''}"><span>${escape(from)}</span>
      <b>${arrow}</b><span>${escape(to)}</span></div>`;
  }

  function meter(label, amount, max, value, active = true) {
    return `<div class="jm-meter ${active ? 'jm-hot' : ''}">
      <span>${label}</span><div class="jm-track"><div style="width:${100 * amount / max}%"></div></div>
      <b>${value}</b></div>`;
  }

  function helloWorld() {
    const scene = step => route([['保存', '.java'], ['编译', '.class'], ['启动', 'main'], ['输出', 'println']], step);
    return [
      frame(1, '保存源文件', '公开类名是 HelloWorld，文件名要写成 HelloWorld.java。', scene(0)),
      frame(1, 'javac HelloWorld.java', '编译器把源代码转换成字节码，生成 HelloWorld.class。', scene(1)),
      frame(3, 'java HelloWorld', 'JVM 加载 HelloWorld 类，进入 main。这里没有传入参数，args.length 为 0。', scene(2)),
      frame(5, '打印字符串', 'println 输出双引号内的文字，并在行末换行。', scene(3), 'Hello World')
    ];
  }

  function oddSum() {
    const frames = [];
    let sum = 0;
    function scene(n) {
      const start = Math.max(1, Math.min(93, n - 3));
      const numbers = Array.from({ length: 7 }, (_, i) => {
        const k = start + i;
        const state = k === n ? 'jm-now' : k < n && k % 2 ? 'jm-done' : '';
        const label = k > n ? '·' : k % 2 ? '+' : '跳';
        return cell(label, k, state);
      });
      return row(...numbers) + meter('奇数个数', Math.ceil(n/2), 50, `${Math.ceil(n/2)} / 50`)
        + row(cell('n', n || '—'), cell('n % 2', n ? n % 2 : '—'), cell('sum', sum, n % 2 ? 'jm-now' : ''));
    }
    frames.push(frame(3, '初始化累加器', 'sum 从 0 开始。下方数字带中，+ 表示累加，跳表示跳过。', scene(0)));
    for (let n = 1; n <= 99; n++) {
      const before = sum;
      if (n % 2) {
        sum += n;
        frames.push(frame(8, `${n} 是奇数，加入总和`, `${n} % 2 = 1，进入 if。sum = ${before} + ${n} = ${sum}。`, scene(n)));
      } else {
        frames.push(frame(7, `${n} 是偶数，跳过`, `${n} % 2 = 0，条件为假。sum 保持 ${sum}，继续下一轮。`, scene(n)));
      }
    }
    frames.push(frame(5, '循环结束', '99 已参与计算。n 自增到 100，100 ≤ 99 为假，退出循环。', scene(100)));
    frames.push(frame(11, '输出奇数和', '共累加了 50 个奇数，循环变量 n 已离开作用域。', meter('奇数个数', 50, 50, '50 / 50') + cell('sum', sum, 'jm-now'), String(sum)));
    return frames;
  }

  function factorial() {
    let result = 1;
    function scene(n, count) {
      const factors = [5, 4, 3, 2, 1].map((factor, i) =>
        cell('×', factor, i === count - 1 ? 'jm-now' : i < count ? 'jm-done' : ''));
      return row(...factors) + row(cell('n', n), cell('result', result, 'jm-done'));
    }
    const frames = [frame(4, '设置初值', 'n 从 5 开始。累乘器 result 初值取 1，第一次乘法就能得到 5。', scene(5, 0))];
    for (let n = 5; n > 0; n--) {
      const before = result;
      result *= n;
      frames.push(frame(6, `乘入因子 ${n}`, `result = ${before} × ${n} = ${result}。do 会先执行，再判断条件。`, scene(n, 6 - n)));
      frames.push(frame(8, '递减因子', `n 从 ${n} 减到 ${n-1}。`, scene(n - 1, 6 - n)));
      frames.push(frame(9, '检查循环条件', n > 1 ? `${n-1} > 0 成立，继续累乘。` : '0 > 0 为假，退出循环。', scene(n - 1, 6 - n)));
    }
    frames.push(frame(10, '输出 5 的阶乘', '5 × 4 × 3 × 2 × 1 = 120。', scene(0, 5), String(result)));
    return frames;
  }

  function arrayBars(values, selected, fixed, labels) {
    const lowest = Math.min(...values, 0);
    const highest = Math.max(...values);
    const range = highest - lowest;
    const zero = 100 * highest / range;
    const bars = values.map((v, i) => {
      const state = selected.includes(i) ? 'jm-selected' : fixed.includes(i) ? 'jm-fixed' : '';
      const top = zero - 100 * Math.max(0, v) / range;
      const height = 100 * Math.abs(v) / range;
      return `<div class="${state}">[${i}]<b>${v}</b>
        <div class="jm-axis"><div style="top:${top}%;height:${height}%"></div></div>
        ${labels[i] || '·'}</div>`;
    });
    return `<div class="jm-array" style="--jm-zero:${zero}%">${bars.join('')}</div>`;
  }

  function productGrid(i, j) {
    let grid = '<b>×</b>';
    for (let col = 1; col <= 9; col++) {
      grid += `<b class="${col === j ? 'jm-factor' : ''}">${col}</b>`;
    }
    for (let r = 1; r <= 9; r++) {
      grid += `<b class="${r === i ? 'jm-factor' : ''}">${r}</b>`;
      for (let col = 1; col <= 9; col++) {
        if (col > r) grid += '<div></div>';
        else if (r === i && col === j) grid += `<span class="jm-current">${r * col}</span>`;
        else if (r < i || r === i && col < j) grid += `<span class="jm-product">${r * col}</span>`;
        else grid += '<span></span>';
      }
    }
    return `<div class="jm-table">${grid}</div>`;
  }

  function timesTable() {
    const frames = [frame(4, '外层循环决定行数', 'i 从 1 走到 9。左侧是行号 i，上方是列号 j，交点显示乘积。', productGrid(0, 0))];
    const lines = [];
    for (let i = 1; i <= 9; i++) {
      const terms = [];
      for (let j = 1; j <= i; j++) {
        const term = `${j}×${i}=${i * j}`;
        terms.push(term);
        const output = lines.concat(terms.join('\t')).join('\n');
        const note = j === 1 ? '每行从 j = 1 重新开始。' : '先打印制表符，再打印算式。';
        frames.push(frame(10, `第 ${i} 行 · 第 ${j} 列`, `${note}当前 j ≤ i，写入 ${term}。`, productGrid(i, j), output, i <= 2 ? 1800 : 560));
      }
      lines.push(terms.join('\t'));
      const next = i === 9 ? '共 45 个算式，九九乘法表完成。' : 'println 换行，接着进入下一行。';
      frames.push(frame(13, `第 ${i} 行已写完`, `内层循环的 j 已超过 ${i}，本行输出了 ${i} 个算式。${next}`, productGrid(i + 1, 0), lines.join('\n'), 1500));
    }
    return frames;
  }

  function narcissistic() {
    const frames = [];
    const matches = [];
    const digit = (name, n) => cell(`${name} = ${n}`, `${n}³ = ${n ** 3}`);
    const samples = row(cell('百位 a', 'n / 100'), cell('十位 b', 'n / 10 % 10'), cell('个位 c', 'n % 10'));
    frames.push(frame(4, '遍历所有三位数', '从 100 到 999，依次拆出百位、十位和个位。播放时会在满足条件的数上停留，拖动进度可检查任意一个数。', samples));
    frames.push(frame(9, '计算各位数字的立方和', '以 100 为例，a = 1，b = 0，c = 0。每个数字连乘三次，再把三个结果相加。', samples));
    for (let n = 100; n <= 999; n++) {
      const a = Math.floor(n / 100);
      const b = Math.floor(n / 10) % 10;
      const c = n % 10;
      const sum = a ** 3 + b ** 3 + c ** 3;
      const isMatch = sum === n;
      if (isMatch) matches.push(n);
      const scene = `<div class="jm-sum">${digit('a', a)} + ${digit('b', b)} + ${digit('c', c)}</div>
        <div class="jm-test ${isMatch ? 'jm-match' : ''}">sum = ${sum} ${isMatch ? '=' : '≠'} ${n}</div>`;
      const title = isMatch ? `找到第 ${matches.length} 个水仙花数` : `检验 n = ${n}`;
      const note = isMatch ? '立方和与原数相等，println 输出这个数。' : '立方和与原数不同，跳过输出。';
      const delay = isMatch ? 3100 : n === 100 ? 2000 : 38;
      frames.push(frame(isMatch ? 11 : 10, title, note, scene, matches.join('\n'), delay));
    }
    const result = row(...matches.map((n, i) => cell(`第 ${i + 1} 个`, n, 'jm-done')));
    frames.push(frame(4, '检查完 900 个三位数', 'n 增至 1000，循环条件为假。共有 4 个数等于各位数字的立方和。', result, matches.join('\n')));
    return frames;
  }

  function bubbleSort() {
    const values = [5, 1, 4, 2, 8];
    const fixed = [];
    function scene(j = -1, temp) {
      const labels = values.map((_, i) => fixed.includes(i) ? '就位' : '');
      const selected = [];
      if (j >= 0) {
        labels[j] = 'j';
        labels[j + 1] = 'j + 1';
        selected.push(j, j + 1);
      }
      return arrayBars(values, selected, fixed, labels) + row(cell('外层 i', fixed.length), cell('内层 j', j < 0 ? '—' : j), cell('temp', temp ?? '—'));
    }
    const frames = [frame(5, '从左到右比较相邻元素', '绿色标出正在比较的两个数，蓝色标出已经排好位置的数。目标是按从小到大的顺序排列。', scene())];
    for (let i = 0; i < values.length - 1; i++) {
      const last = values.length - 1 - i;
      for (let j = 0; j < last; j++) {
        const left = values[j];
        const right = values[j + 1];
        const test = left > right ? `${left} > ${right}，需要交换。` : `${left} ≤ ${right}，保持顺序。`;
        frames.push(frame(10, `第 ${i + 1} 轮 · 对比下标 ${j} 和 ${j + 1}`, test, scene(j), '', 1500));
        if (left > right) {
          const temp = left;
          frames.push(frame(12, '暂存较大值', `把左边的 ${left} 放入 temp，接下来可以覆盖左侧位置。`, scene(j, temp), '', 1250));
          values[j] = right;
          frames.push(frame(13, '把较小值移到左侧', `values[${j}] 变成 ${right}。此时两格的值相同，${temp} 保存在 temp 里。`, scene(j, temp), '', 1250));
          values[j + 1] = temp;
          frames.push(frame(14, '把暂存值填回右侧', `values[${j + 1}] 变成 ${temp}，较大的数向右移动了一格。`, scene(j, temp), '', 1250));
        }
      }
      fixed.push(last);
      frames.push(frame(7, `第 ${i + 1} 轮结束`, `未排序部分的最大值 ${values[last]} 已在下标 ${last} 就位。${last === 1 ? '只剩首元素，整个数组已有序。' : '下一轮少比较一对。'}`, scene(), '', 1800));
    }
    frames.push(frame(18, '打印升序数组', '4 轮一共做了 10 次相邻比较，其中 4 次需要交换。', arrayBars(values, [], [0, 1, 2, 3, 4], values.map(() => '就位')), `[${values.join(', ')}]`));
    return frames;
  }

  function arrayExtrema() {
    const values = [12, -3, 27, 0, 8, 19];
    let max = values[0];
    let min = values[0];
    function scene(i) {
      const marked = [values.indexOf(max), values.indexOf(min)];
      const labels = values.map((_, k) => i === k ? '当前' : '');
      const selected = i < values.length ? [i] : [];
      return arrayBars(values, selected, marked, labels)
        + row(cell('i', selected.length ? i : '—'), cell('max', max, 'jm-done'), cell('min', min, 'jm-done'));
    }
    const frames = [frame(6, '用首元素初始化', 'max 和 min 都从 values[0] 取值，即 12。这样即使数组全为负数，也能正确找到最大值。', scene(0))];
    for (let i = 1; i < values.length; i++) {
      const value = values[i];
      const larger = value > max;
      const maxNote = larger ? `${value} > ${max}，更新 max。` : `${value} ≤ ${max}，max 保持原值。`;
      if (larger) max = value;
      frames.push(frame(larger ? 10 : 9, `values[${i}] 与最大值比较`, maxNote, scene(i), '', 1650));
      const smaller = value < min;
      const minNote = smaller ? `${value} < ${min}，更新 min。` : `${value} ≥ ${min}，min 保持原值。`;
      if (smaller) min = value;
      frames.push(frame(smaller ? 13 : 12, `values[${i}] 与最小值比较`, minNote, scene(i), '', 1650));
    }
    frames.push(frame(16, '输出最大值', '下标 2 对应的 27 是扫描过程中遇到的最大值。', scene(values.length), `最大值：${max}`));
    frames.push(frame(17, '输出最小值', '下标 1 对应的 −3 是最小值。一次遍历就能得到两个结果。', scene(values.length), `最大值：${max}\n最小值：${min}`));
    return frames;
  }

  function resume() {
    const fields = ['name', 'sex', 'age'];
    const values = ['李四', '男', 20];
    const frames = [];
    function scene(filled, current, reading = false) {
      return fields.map((field, i) => {
        const value = i < filled ? values[i] : i === 2 ? '0' : 'null';
        const entry = `this.${field} = ${value}`;
        const getter = `get${field[0].toUpperCase() + field.slice(1)}()`;
        return reading ? link(entry, getter, i === current) : link(`${field} = ${values[i]}`, entry, i === current);
      }).join('');
    }
    frames.push(frame(29, '创建 Resume 对象', '构造方法接收三个参数。对象里的两个引用字段默认为 null，int 字段默认为 0。', scene(0)));
    fields.forEach((field, i) => {
      frames.push(frame(11 + i, `写入 ${field}`, `右侧 ${field} 是形参，把它的值 ${values[i]} 赋给当前对象的私有字段。`, scene(i + 1, i)));
    });
    frames.push(frame(30, '调用自我介绍方法', 'person 指向构造好的对象，introduce() 通过三个 getter 读取字段。', scene(3, -1, true)));
    fields.forEach((field, i) => {
      frames.push(frame(16 + i, `读取 ${field}`, `返回 ${values[i]}，对应 printf 的第 ${i + 1} 个占位符 ${i === 2 ? '%d' : '%s'}。`, scene(3, i, true)));
    });
    frames.push(frame(22, '格式化输出', '两个 %s 填入字符串，%d 填入年龄，%n 换行。', scene(3, -1, true), '我是：李四,性别：男,年龄：20'));
    return frames;
  }

  function payroll() {
    const staff = [
      { name: '小林', birth: 5, kind: '固定月薪', line: 28, pay: 6000, formula: '月薪 6000' },
      { name: '小吴', birth: 2, kind: '计时工资', line: 47, pay: 5250, formula: '(160 + 10 × 1.5) × 30' },
      { name: '小何', birth: 5, kind: '销售提成', line: 63, pay: 3000, formula: '30000 × 0.1' },
      { name: '小齐', birth: 3, kind: '底薪加提成', line: 79, pay: 5500, formula: '3500 + 20000 × 0.1' }
    ];
    const output = [];
    const amounts = [0, 0, 0, 0];
    function chart(current) {
      return staff.map(({ name }, i) => meter(name, amounts[i], 6100, amounts[i] || '—', i === current)).join('');
    }
    const frames = [frame(85, '结算 5 月工资', 'staff 存放四种员工对象。对同一个 getSalary(month) 调用，每个子类有自己的计算方法。', chart(-1))];
    staff.forEach(({ name, birth, kind, line, pay, formula }, i) => {
      const bonus = birth === 5 ? 100 : 0;
      const prev = output.join('\n');
      frames.push(frame(95, `${name} · ${kind}`, `worker 指向 staff[${i}]，调用该员工的计薪方法，month = 5。`, chart(i), prev));
      if (i === 1) frames.push(frame(46, '拆分正常工时和加班工时', 'hours = 170，regular = 160，extra = 10。只有额外的 10 小时按 1.5 倍计算。', chart(i), prev));
      frames.push(frame(14, '父类计算生日奖励', `month = 5，birthMonth = ${birth}。${name}本月的生日奖励是 ${bonus} 元。`, chart(i), prev));
      if (i === 3) frames.push(frame(63, '先由销售类计算提成', 'SalesEmployee 返回 20000 × 0.1 + 0 = 2000 元，已包含生日奖励。', chart(i), prev));
      amounts[i] = pay + bonus;
      frames.push(frame(line, `${name} · 工资合计`, `${formula} + ${bonus} = ${amounts[i]} 元。`, chart(i), prev));
      output.push(`${name}：${amounts[i].toFixed(2)}`);
      frames.push(frame(94, '按两位小数打印', 'printf 将姓名填入 %s，工资填入 %.2f，然后换行。', chart(i), output.join('\n')));
    });
    return frames;
  }

  function numbers() {
    const sample = [26, 72, 0, 35, 99, 64, 26, 47, 85, 13];
    function bars(count) {
      return `<div class="jm-bars">${sample.map((value, i) => `<div class="${count === i + 1 ? 'jm-hot' : ''}">
        <b>${i < count ? value : '·'}</b><div><div style="height:${i < count ? value : 0}%"></div></div>
        <span>${i}</span></div>`).join('')}</div>`;
    }
    const frames = [frame(6, '创建随机数生成器', '这里演示一组样例值，每次运行可能不同。图下方是循环变量 i。', bars(0))];
    const notes = {
      2: '允许取到下界 0。',
      4: '上界 100 取不到，最大是 99。',
      6: '和第 1 次重复，随机数可以重复。'
    };
    sample.forEach((value, i) => {
      const why = notes[i] || '范围是 0 ≤ 值 < 100。';
      frames.push(frame(9, `i = ${i} · 第 ${i + 1} 次取样`, `nextInt(100) 示例返回 ${value}。${why}`, bars(i + 1), sample.slice(0, i + 1).join('\n')));
    });
    frames.push(frame(7, '结束循环', 'i 增至 10，i < 10 为假。样例共输出 10 行。', bars(10), sample.join('\n')));
    return frames;
  }

  function calendar() {
    // Read the Shanghai calendar day once, then use UTC day arithmetic to keep
    // the device's own time zone and DST out of the example.
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric', day: 'numeric'
    }).formatToParts(new Date());
    const today = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
    const dateAt = days => new Date(Date.UTC(today.year, today.month - 1, today.day + days));
    const start = dateAt(0);
    const dateText = d => `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日`;
    const result = dateText(dateAt(100));
    function scene(offset) {
      const tile = d => cell(`${d.getUTCFullYear()} 年 ${d.getUTCMonth()+1} 月`, `${d.getUTCDate()} 日`, 'jm-date');
      return row(tile(start), `<b class="jm-days">+${offset} 天 →</b>`, tile(dateAt(offset))) + meter('天数', offset, 100, `${offset} / 100`);
    }
    const frames = [
      frame(11, '设置默认时区', '将默认时区设为 Asia/Shanghai，后续日期计算以北京时间为准。', scene(0)),
      frame(12, '取得当前日历', `北京时间的今天是 ${dateText(start)}，作为第 0 天。`, scene(0))
    ];
    let offset = 0;
    while (offset < 100) {
      const d = dateAt(offset);
      const monthEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      const remaining = monthEnd.getUTCDate() - d.getUTCDate();
      const delta = Math.min(100 - offset, remaining + 1);
      offset += delta;
      frames.push(frame(14, '按月拆解一次 add 调用', `再向后走 ${delta} 天，累计 ${offset} 天，还剩 ${100 - offset} 天。`, scene(offset)));
    }
    frames.push(frame(15, '取出 Date 对象', `cal.getTime() 返回的时间对应 ${result}。`, scene(100)));
    frames.push(frame(18, '取得完整日期格式器', '调用 getDateInstance，用 DateFormat.FULL 和 Locale.US 创建格式器。', scene(100)));
    frames.push(frame(19, '指定年月日格式', '用 yyyy 表示四位年份，M 和 d 分别表示月份和日期，个位数前面不补零。', scene(100)));
    frames.push(frame(20, '格式化并输出', 'format 将 future 代表的时间按北京时间转换成指定格式的日期字符串。', scene(100), result));
    return frames;
  }

  function slots(values, size, current, name, value) {
    return row(...values.map((item, i) => cell(`[${i}]`, i < size ? item : '—', i === current ? 'jm-now' : i < size ? 'jm-done' : '')))
      + link(name, value, current >= 0);
  }

  function listDemo() {
    const values = ['Java', '操作系统', '计算机网络'];
    const scene = (size, i = -1) => slots(values, size, i, 'courses.size()', size);
    const frames = [frame(6, '创建空列表', '下方预留三个显示位置，初始时集合中没有元素。', scene(0))];
    values.forEach((value, i) => {
      frames.push(frame(7 + i, '追加到末尾', `把“${value}”放入索引 ${i}，列表长度变为 ${i + 1}。`, scene(i + 1, i)));
    });
    values.forEach((value, i) => {
      const diagram = slots(values, 3, i, `courses.get(${i})`, `course = ${value}`);
      frames.push(frame(11, '读取下一个元素', `增强 for 按插入顺序取值，第 ${i + 1} 次把“${value}”赋给 course。`, diagram, values.slice(0, i).join('\n')));
      frames.push(frame(12, '打印当前元素', `println 输出“${value}”并换行。`, diagram, values.slice(0, i + 1).join('\n')));
    });
    return frames;
  }

  function studentSet() {
    const entries = [['小林', 20], ['小吴', 21]];
    const hashes = entries.map(([name, age]) => 31 * name.charCodeAt(0) + name.charCodeAt(1) + age);
    function scene(size, match = -1, adding = '') {
      return cell(`hs.size() = ${size}`, adding || 'HashSet<Student>') + entries.map(([name, age], i) =>
        link(i < size || i === match ? `hash = ${hashes[i]}` : '—', i < size ? `${name} · ${age} 岁` : '待加入', match === i)
      ).join('');
    }
    const frames = [frame(37, '创建空集合', '用 name 和 age 一起判断重复。图中按哈希值展示查找过程。', scene(0))];
    entries.forEach(([name, age], i) => {
      frames.push(frame(22, `为${name}计算哈希值`, `name.hashCode() + ${age} = ${hashes[i]}，集合里还没有匹配项。`, scene(i, i, `${name} · ${age} 岁`)));
      frames.push(frame(38 + i, '添加成功', `add 返回 true，集合现在有 ${i + 1} 名学生。`, scene(i + 1, i)));
    });
    frames.push(frame(41, '再次加入小林', '创建了另一个对象，字段依旧是“小林”和 20。', scene(2, -1, '小林 · 20 岁')));
    frames.push(frame(22, '定位到相同的哈希值', `哈希值也是 ${hashes[0]}，还要调用 equals 确认。`, scene(2, 0, '小林 · 20 岁')));
    frames.push(frame(31, '逐字段比较', '年龄相同，姓名内容也相同，equals 返回 true。', scene(2, 0, '小林 · 20 岁')));
    frames.push(frame(42, '拒绝重复项', '第三次 add 返回 false，集合大小仍为 2。', scene(2, 0, 'added = false'), 'false'));
    frames.push(frame(43, '打印集合', '每位学生调用 toString() 生成文本。这里只展示一种可能的遍历顺序。', scene(2), 'false\n[Student{age=20, name=小林}, Student{age=21, name=小吴}]'));
    return frames;
  }

  function copyText() {
    const frames = [];
    for (const bytes of [true, false]) {
      const total = bytes ? 1027 : 1025;
      const unit = bytes ? '字节' : '字符';
      const filename = bytes ? 'bytes.txt' : 'chars.txt';
      const line = bytes ? 11 : 21;
      let copied = 0;
      function scene(n, active) {
        return route([['source.txt', total], ['读取量 n', n], [filename, copied]], active)
          + meter('已写' + unit, copied, total, `${copied} / ${total}`);
      }
      frames.push(frame(line - 3, `${unit}流 · 分配缓冲区`,
        bytes ? '示例文件用 UTF-8 保存 1024 个 A 和 1 个“岛”，共 1027 字节。buf 一次最多读 1024 字节。'
          : '重新打开源文件，示例默认字符集为 UTF-8。三个字节的“岛”解码为一个字符，共 1025 个字符。', scene('—', 0)));
      for (const n of [1024, total - 1024]) {
        frames.push(frame(line, `读取 ${n} 个${unit}`, `read 返回 n = ${n}，缓冲区中本次有效范围是 [0, ${n})。`, scene(n, 1)));
        copied += n;
        frames.push(frame(line + 1, `写入 ${filename}`, `从下标 0 写入 ${n} 个${unit}。${n < 1024 ? '尾块不足一整块，只写本次有效部分。' : '第一块刚好装满缓冲区。'}`, scene(n, 2)));
      }
      frames.push(frame(line, '读到末尾', `n = −1，退出循环，try 结束时自动关闭流。${filename} 共写入 ${total} 个${unit}。`, scene(-1, 1)));
    }
    return frames;
  }

  function comparison() {
    const operators = ['==', '<', '!=', '>='];
    const values = [false, true, true, false];
    const frames = [frame(4, '准备两个整数', 'a 为 3，b 为 6。接下来的四个表达式分别返回布尔值。', row(cell('a', 3), cell('b', 6)))];
    operators.forEach((op, i) => {
      const diagram = row(cell('a', 3), cell(op, values[i], 'jm-now'), cell('b', 6))
        + row(...operators.map((item, j) => cell(item, j <= i ? values[j] : '?', j === i ? 'jm-now' : '')));
      frames.push(frame(5 + i, `3 ${op} 6 的结果是 ${values[i]}`, 'print 紧接上一个结果继续写，不额外添加空格或换行。', diagram, values.slice(0, i + 1).join('')));
    });
    return frames;
  }

  function staticBlock() {
    const scene = i => route([['初始化类', 'static'], ['入口', 'main'], ['新实例', 'new Test']], i)
      + link('Test.name', i < 0 ? 'null' : 'World', i === 0);
    return [
      frame(2, '准备静态字段', '调用 main 前，类变量 name 先拥有默认值 null。', scene(-1)),
      frame(4, '执行静态代码块', '为 Test.name 赋值 "World"。这个代码块在类初始化时执行一次。', scene(0)),
      frame(5, '输出字段值', 'print 读取当前的 name，先打印 World。', scene(0), 'World'),
      frame(8, '进入 main', '直接追加 Hello，中间没有换行。', scene(1), 'WorldHello'),
      frame(9, '创建实例', 'test 指向新对象。Test 类已初始化，静态代码块只运行过一次。', scene(2), 'WorldHello')
    ];
  }

  function nullCall() {
    const scene = (active, cleared = false) => link('p2', cleared ? 'null' : 'Person ①', active === 2, cleared ? '×' : '→')
      + link('p1', active === 0 ? '待创建' : 'Person ②', active === 1);
    return [
      frame(8, '创建第一个对象', '先为 p2 分配一个 Person 实例。', scene(0)),
      frame(9, '创建第二个对象', 'p1 指向另一个实例，两个引用彼此独立。', scene(1)),
      frame(10, '通过 p2 调用 say()', '第一个对象执行实例方法，输出一行 hello。', scene(2), 'hello'),
      frame(11, '通过 p1 调用 say()', '第二个对象也输出一行 hello。', scene(1), 'hello\nhello'),
      frame(12, '把 p2 设为 null', 'p2 和第一个对象之间的引用断开，p1 依然指向第二个对象。', scene(2, true), 'hello\nhello'),
      frame(13, '抛出 NullPointerException', 'p2 当前为 null，找不到调用方法所需的对象。程序在第三次打印前终止。', scene(2, true), 'hello\nhello')
    ];
  }

  function superCall() {
    const scene = i => route([['入口', 'main'], ['子类', 'B.test()'], ['父类', 'A.test()']], i);
    return [
      frame(3, '创建子类实例', '变量 b 指向一个 B 对象，B 继承 A。', scene(0)),
      frame(4, '调用重写方法', 'b.test() 进入子类 B 的实现。', scene(1)),
      frame(12, '转到父类', 'super.test() 显式调用父类 A 的方法，B.test() 等待返回。', scene(2)),
      frame(7, '父类先输出', 'A.test() 输出 A 后返回到 B.test()。', scene(2), 'A'),
      frame(13, '继续执行子类方法', '在 A 后追加 B，两个 print 的结果连在一起。', scene(1), 'AB')
    ];
  }

  function dogs() {
    const objects = link('dog1', 'Dog ① · xiaohuang', false) + link('dog2', 'Dog ② · xiaohuang', true);
    const literals = link('s3', '"xiaohuang"', false) + link('s4', '"xiaohuang"', true);
    return [
      frame(9, '创建第一只 Dog', 'dog1 指向新实例，构造方法把名字写入对象字段。', link('dog1', 'Dog ① · xiaohuang', true)),
      frame(10, '同名的另一个对象', '两次 new 产生两个实例。dog1 == dog2 为假，默认 equals 也按引用比较。', objects),
      frame(11, '生成 s1', 'Dog 使用 Object 的默认 toString()，文本由类名、@ 和哈希码的十六进制形式组成。', objects + link('s1', 'Dog@…', true)),
      frame(12, '生成 s2', '不同对象的哈希码可能相同，无法保证 s1 和 s2 的文本相等。', objects + link('s2', 'Dog@…', true)),
      frame(13, '给 s3 赋字符串字面量', '这里存放的是名字本身。', link('s3', '"xiaohuang"', true)),
      frame(14, '比较两个字符串的内容', 's3 与 s4 内容相同，String 的 equals 方法逐个比较字符，结果为 true。', literals + cell('s3.equals(s4)', 'true', 'jm-done'))
    ];
  }

  function divide() {
    const scene = i => route([['传入', '1, 2'], ['int 除法', '1 / 2'], ['返回', 'x = 0']], i);
    return [
      frame(3, '调用 div', '先计算右侧方法调用的结果，再赋给 x。', scene(0)),
      frame(11, '两个 int 做除法', 'a = 1，b = 2。整数除法向 0 截断，1 / 2 得到 0。', scene(1)),
      frame(4, '执行空的 try 块', 'div 已返回，x 为 0。try 中没有抛出异常，跳过 catch。', scene(2)),
      frame(8, '打印 x', 'x 的类型是 int，控制台显示整数 0。', scene(2), '0')
    ];
  }

  function strings() {
    const scene = count => ['String ①', 'String ②', 'StringBuffer'].slice(0, count)
      .map((type, i) => link(`str${i + 1}`, `${type} · java`, i === count - 1)).join('');
    return [
      frame(1, '创建第一个 String', 'str1 指向新建的字符串对象，内容为 java。', scene(1)),
      frame(2, '再次创建 String', '两次 new 返回不同引用。str1 == str2 为 false。', scene(2)),
      frame(3, '创建可变字符串缓冲区', 'str3 的类型为 StringBuffer。它与 String 无直接继承关系，str1 == str3 无法通过编译。', scene(3)),
      frame(2, '对照选项 · 比较内容', 'str1 和 str2 的四个字符一一相同，str1.equals(str2) 返回 true。', scene(2) + row(...Array.from('java', letter => cell(letter, letter, 'jm-done'))))
    ];
  }

  function passing() {
    const scene = (a, b, current) => link('main · s1 / s2', 'a / b', !a)
      + (a ? row(cell('show · s1', a, current === 1 ? 'jm-now' : ''), cell('show · s2', b, current === 2 ? 'jm-now' : '')) : '');
    return [
      frame(4, '初始化 main 中的局部变量', 's1 指向 "a"，s2 指向 "b"。', scene()),
      frame(5, '传入两个引用的副本', 'show 的形参与 main 中的局部变量同名，各自占用独立的变量位置。', scene('a', 'b')),
      frame(9, '修改 show 的 s1', '把 "a" 与 "q" 拼成 "aq"，把新引用赋给 show 的 s1。', scene('aq', 'b', 1)),
      frame(10, '修改 show 的 s2', '拼接 "b" 和当前的 "aq"，得到 "baq"。变化发生在 show 内部。', scene('aq', 'baq', 2)),
      frame(6, '返回 main', 'show 的局部变量随调用结束而消失。main 拼接自己的 s1 和 s2。', scene(), 'ab')
    ];
  }

  function foreach() {
    const values = ['Tom', 'Jerry', 'Donald'];
    const scene = (i, str) => slots(values, 3, i, '局部变量 str', str);
    const frames = [frame(3, '创建字符串数组', 'strs 有三个元素，下标从 0 开始。', scene(-1, '—'))];
    values.forEach((item, i) => {
      frames.push(frame(5, `取出 strs[${i}]`, `将“${item}”的引用复制给本轮的局部变量 str。`, scene(i, item)));
      frames.push(frame(6, '为 str 重新赋值', `str 指向“Tuffy”，数组中的 strs[${i}] 仍然指向“${item}”。`, scene(i, 'Tuffy')));
    });
    frames.push(frame(8, '从数组读取三个元素', '循环期间只修改了 str，打印数组时读到最初的三个名字。', scene(-1, '离开作用域'), values.join(',')));
    return frames;
  }

  function fileRead() {
    const scene = (i, b) => route([['A', 65], ['B', 66], ['文件末尾', '−1']], i) + cell('b', b);
    return [
      frame(5, '打开 itcast.txt', '以仅包含两个 ASCII 字节 A、B 的文件为例。b 初始值为 0。', scene(-1, 0)),
      frame(7, '填入 read()', '无参 read() 一次读取一个字节，返回 0 到 255 的整数。第一个字节 A 对应 65。', scene(0, 65)),
      frame(11, '打印第一个字节', '65 不等于 −1，输出整数并继续循环。', scene(0, 65), '65'),
      frame(7, '再读一个字节', '文件读取位置向后移动，B 对应的整数为 66。', scene(1, 66), '65'),
      frame(11, '打印第二个字节', '66 也不等于 −1，继续执行。', scene(1, 66), '65\n66'),
      frame(7, '读取到文件末尾', 'read() 返回 −1，表示已经没有更多字节。', scene(2, '−1'), '65\n66'),
      frame(9, '触发 break', 'b == −1 为真，跳出循环，结束标志没有被打印。', scene(2, '−1'), '65\n66'),
      frame(13, '关闭文件流', 'in.close() 释放文件资源，本次示例共读取两个字节。', scene(2, '−1'), '65\n66')
    ];
  }

  // Keys are question type, chapter and within-chapter number. Check a source
  // fragment as well because those numbers are also used by other courses.
  const lessons = new Map([
    ['5/1/1', ['从源码到输出', 'class HelloWorld', helloWorld]],
    ['5/2/1', ['奇数累加', 'class OddSum', oddSum]],
    ['5/2/2', ['阶乘循环', 'class Factorial', factorial]],
    ['5/2/3', ['九九乘法表', 'class TimesTable', timesTable]],
    ['5/2/4', ['水仙花数', 'class Narcissistic', narcissistic]],
    ['5/2/5', ['冒泡排序', 'class BubbleSort', bubbleSort]],
    ['5/2/6', ['数组最值', 'class ArrayExtrema', arrayExtrema]],
    ['5/3/1', ['对象的字段与方法', 'class ResumeTest', resume]],
    ['5/4/1', ['多态计薪', 'class Payroll', payroll]],
    ['5/6/1', ['随机取样', 'class Numbers', numbers]],
    ['5/6/2', ['推算 100 天后', 'class HundredDays', calendar]],
    ['5/7/1', ['列表追加与遍历', 'class ListDemo', listDemo]],
    ['5/7/2', ['集合去重', 'class StudentSet', studentSet]],
    ['5/10/1', ['两种文件复制', 'class CopyText', copyText]],
    ['1/2/4', ['关系运算', 'print(a==b)', comparison]],
    ['1/3/2', ['类初始化顺序', 'static String name', staticBlock]],
    ['1/3/4', ['对象与空引用', 'p2.say()', nullCall]],
    ['1/4/1', ['父子类调用顺序', 'super.test()', superCall]],
    ['1/4/5', ['对象和字符串比较', 'class Dog', dogs]],
    ['1/5/5', ['整数除法', 'div(1,2)', divide]],
    ['1/6/4', ['引用与内容', 'StringBuffer str3', strings]],
    ['1/6/5', ['方法传参', 'show(s1,s2)', passing]],
    ['1/7/5', ['增强 for 循环', 'String[] strs', foreach]],
    ['1/10/2', ['逐字节读取', 'itcast.txt', fileRead]]
  ]);

  function lesson(x) {
    if (!x) return;
    const entry = lessons.get(`${x.p}/${x.chapter}/${x.n}`);
    const source = x.p === 5 ? x.a : x.q;
    if (entry && typeof source === 'string' && source.includes(entry[1])) return entry;
  }

  const players = new WeakMap();

  function mount(host, x, javaTokens) {
    players.get(host)?.destroy();
    const entry = lesson(x);
    if (!entry) return { destroy() {} };

    const [name, , build] = entry;
    const frames = build();
    const last = frames.length - 1;
    const lines = x.p === 5 ? x.a.split('\n') : x.q.split('\n').slice(1);
    const highlight = typeof javaTokens === 'function' ? javaTokens : escape;
    const panel = document.createElement('div');
    panel.className = 'jm-player';
    panel.setAttribute('role', 'group');
    panel.setAttribute('aria-label', `${name}参考动画`);
    panel.innerHTML = `
      <div class="jm-head"><b>${name}</b><span>参考演示</span></div>
      <div class="jm-controls">
        <button type="button" class="jm-play">播放</button>
        <button type="button" class="jm-prev">上一步</button>
        <button type="button" class="jm-next">下一步</button>
        <button type="button" class="jm-replay">重播</button>
      </div>
      <div class="jm-progress">
        <input type="range" aria-label="执行步骤" min="0" max="${last}" step="1" value="0">
        <span></span>
      </div>
      <div class="jm-source"><span></span><code></code></div>
      <div class="jm-stage"></div>
      <div class="jm-story" aria-live="polite" aria-atomic="true"><b></b><div></div></div>
      <div class="jm-console" hidden><span>控制台</span><div></div></div>`;
    host.replaceChildren(panel);

    const find = selector => panel.querySelector(selector);
    const playButton = find('.jm-play');
    const prevButton = find('.jm-prev');
    const nextButton = find('.jm-next');
    const slider = find('input');
    const stage = find('.jm-stage');
    const output = find('.jm-console div');
    let index = 0;
    let timer = null;

    function show(i) {
      index = Math.max(0, Math.min(last, i));
      const step = frames[index];
      slider.value = index;
      slider.setAttribute('aria-valuetext', `第 ${index + 1} 步，共 ${frames.length} 步`);
      find('.jm-progress span').textContent = `${index + 1} / ${frames.length}`;
      prevButton.disabled = index === 0;
      nextButton.disabled = index === last;
      find('.jm-source > span').textContent = step.line;
      find('.jm-source code').innerHTML = highlight(lines[step.line - 1].trim());
      stage.innerHTML = step.diagram;
      find('.jm-story b').textContent = step.title;
      find('.jm-story div').textContent = step.detail;
      find('.jm-console').hidden = !step.output;
      output.textContent = step.output;
      output.scrollTop = output.scrollHeight;
    }

    function pause() {
      clearTimeout(timer);
      timer = null;
      playButton.textContent = index === last ? '结束' : '播放';
      playButton.disabled = index === last;
      panel.classList.remove('jm-running');
      find('.jm-story').setAttribute('aria-live', 'polite');
    }

    function seek(i) {
      show(i);
      pause();
    }

    function play() {
      if (index === last) show(0);
      playButton.textContent = '暂停';
      panel.classList.add('jm-running');
      find('.jm-story').setAttribute('aria-live', 'off');
      function advance() {
        if (!panel.isConnected || document.hidden) return pause();
        show(index + 1);
        if (index === last) return pause();
        timer = setTimeout(advance, delay());
      }
      // Speed up the repeated loop body only once both paths have been seen.
      function delay() {
        return build === oddSum && index > 5 && index < 97 ? 340 : frames[index].delay;
      }
      timer = setTimeout(advance, delay());
    }

    playButton.addEventListener('click', () => timer === null ? play() : pause());
    prevButton.addEventListener('click', () => seek(index - 1));
    nextButton.addEventListener('click', () => seek(index + 1));
    find('.jm-replay').addEventListener('click', () => {
      seek(0);
      play();
    });
    slider.addEventListener('pointerdown', pause);
    slider.addEventListener('input', () => seek(slider.valueAsNumber));
    slider.addEventListener('keydown', event => event.stopPropagation());
    show(0);
    const player = {
      destroy() {
        pause();
        panel.remove();
        if (players.get(host) === player) players.delete(host);
      }
    };
    players.set(host, player);
    return player;
  }

  window.javaMotion = { has: x => Boolean(lesson(x)), mount };
})();
