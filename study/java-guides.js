(() => {
  'use strict';

  const answers = new Map(window.quizData.bank
    .filter(item => item.p === 5)
    .map(item => [item.chapter + '-' + item.n, item.a.split('\n')]));
  const guides = {};

  // 保留字符串的边界，避免注释里的代码或输出里的关键字触发步骤检查。
  function codeOf(source, keepStrings = false) {
    return source.replace(/"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, token => {
      if (token.startsWith('/')) return ' ';
      return keepStrings ? token : '""';
    });
  }

  function normalize(source) {
    return codeOf(source).replace(/\s+/g, ' ').replace(/ *([(){}.,;[\]<>:!=+\-*\/%&|?]) */g, '$1');
  }

  const pass = message => ({ ok: true, message });
  const retry = message => ({ ok: false, message });
  const review = message => ({ ok: null, message });
  const main = code => /\bclass [^{]+\{/.test(code) && /\b(?:public static|static public) void main\((?:final )?(?:java\.lang\.)?String(?:\[\]|\.\.\.| [^)]*\[\])/.test(code);
  const prints = code => /\b(?:print(?:ln|f)?|format)\(|::print(?:ln)?\b/.test(code);
  const loop = code => /\b(?:for|while)\(/.test(code);

  // 每个 end 是题库参考答案的末行号（含该行）。示例、注释与整题共用同一份代码。
  function step(end, title, task, hint, test) {
    return { end, title, task, hint, test };
  }

  function guide(id, title, plan, evaluate) {
    const lines = answers.get(id);
    if (!lines) return;
    let start = 0;
    const steps = plan.map(({ end, title, task, hint, test }) => {
      const snippet = lines.slice(start, end).join('\n');
      start = end;
      return { title, task, hint, snippet, check: source => Boolean(test(normalize(source))) };
    });

    guides[id] = {
      title, steps,
      verify(source, stdout) {
        const output = String(stdout ?? '').trim();
        if (id !== '10-1' && !output) return retry('控制台还没有输出。检查 main 是否调用了计算方法，并用 println 打印结果。');
        const code = normalize(source);
        const result = evaluate(output, code, codeOf(source, true));
        if (result.ok !== true) return result;
        // 跟写步骤只描述示例。另有明确实现要求的题目再检查相应条件。
        if (id === '2-3' && loopCount(code) < 2) return review('输出正确。题目还要求使用嵌套循环。');
        if (['3-1','4-1','7-1','7-2','10-1'].includes(id)) {
          const missing = plan.find(item => !item.test(code));
          if (missing) return review('运行结果符合示例。请自行核对「' + missing.title + '」。' + missing.hint);
        }
        return result;
      }
    };
  }

  guide('1-1', '打印 Hello World', [
    step(1, '声明一个类', '写出 public class HelloWorld，再用左花括号打开类体。',
      'class 后面写类名。用记事本保存时，文件名要与公开类同名，写成 HelloWorld.java。',
      code => /\bclass [^{]+\{/.test(code)),
    step(3, '写程序入口', '在类里面写 main 方法的声明，打开方法体。',
      'main 要小写。返回类型是 void，参数是 String 数组，参数名可以自定。', main),
    step(7, '输出并收尾', '打印 Hello World，两个单词之间留一个空格。依次结束方法和类。',
      '字符串要用英文双引号。println 后是圆括号和分号，末尾再写两个右花括号。',
      code => prints(code) && /}}$/.test(code))
  ], output => {
    if (output === 'Hello World') return pass('输出正确。保存为 HelloWorld.java 后，可依次执行 javac HelloWorld.java 和 java HelloWorld。');
    if (/^hello\s*world$/i.test(output)) return retry('请核对大小写和空格。H、W 大写，中间只留一个空格。');
    return retry('目标是单独一行 Hello World。检查引号内的文字，去掉多余的标点或输出。');
  });

  guide('2-1', '累加 1 到 99 的奇数', [
    step(3, '从 0 开始计数', '写好类和 main。在循环外声明一个整数，初值为 0，用它保存总和。',
      '0 加上第一个奇数仍是这个奇数。如果在循环里清零，就会丢掉前面的和。',
      code => main(code) && /\b(?:int|long|var) [^;]+?=0[Ll]?[,;]/.test(code)),
    step(5, '走遍 1 到 99', '让循环变量从 1 开始，每次加 1，把 99 也算进去。',
      '用 <= 99 或 < 100 作结束条件。这里要逐个判断奇偶，循环步长用 1。',
      code => loop(code) && /(?:\b99\b|\b100\b)/.test(code)),
    step(10, '只把奇数加进去', '在循环内判断除以 2 的余数。满足奇数条件时，把当前数加到总和里。',
      '用 % 求余。1 % 2 是 1，2 % 2 是 0。用 += 累加，直接用 = 会覆盖旧的和。',
      code => /(?:%2|&1)/.test(code) && /(?:\bif\(|\?)/.test(code) && /(?:\+=|=[^;]*\+(?!\+))/.test(code)),
    step(13, '循环后输出', '等循环结束后，只打印一次总和，再结束 main 和类。',
      '手算前三次循环，总和应依次为 1、1、4。把打印语句移到循环的右花括号后面。', prints)
  ], (output, code) => {
    const numbers = output.match(/-?\d+(?:\.\d+)?/g) || [];
    const total = Number(numbers.at(-1));
    if (total === 4950) return retry('4950 包含了所有偶数。请把累加语句放进奇数判断里。');
    if (total === 2450) return retry('2450 是偶数之和。检查 % 2 的结果，奇数的余数是 1。');
    if (total === 2401) return retry('还差最后的 99。请把循环条件改为 <= 99 或 < 100。');
    if (total === 99) return retry('只留下了最后一个奇数。检查是否在循环内清零，或者把 += 写成了 =。');
    if (total !== 2500) return retry('应得到 2500。检查初值是否为 0，再确认从 1 到 99 的 50 个奇数各加了一次。');
    if (!loop(code) || !/(?:\bif\(|\?|\bswitch\()/.test(code)) return review('输出正确。题目还要求用循环遍历每个数，并在循环中判断奇偶。');
    if (numbers.length > 1) return review('末尾结果是 2500。检查是否输出了每轮的中间值，最后打印一次总和即可。');
    return pass('总和正确。把第一个和最后一个奇数配对，共 25 对，每对的和都是 100。');
  });

  guide('2-2', '用 do…while 求 5 的阶乘', [
    step(4, '准备因子和乘积', '写好类和 main。让因子从 5 开始，乘积从 1 开始。',
      '每个数乘 1 仍是它自己。把乘积初始化成 0，后面每一步都会得到 0。',
      code => main(code) && /=5[Ll]?[,;]/.test(code) && /=1[Ll]?[,;]/.test(code)),
    step(6, '先乘当前因子', '用 do 打开循环，在循环体里把当前因子乘进结果。',
      '第一次执行后乘积应为 5。用 *= 写回乘积，也可以把乘法表达式赋给原变量。',
      code => /\bdo\b[^}]*\*/.test(code)),
    step(9, '让循环停下来', '每乘一次，把因子减 1。用 while 判断是否还要继续。',
      '第一次要先乘 5 再递减。到 0 时停止，while 条件的右括号后记得加分号。',
      code => /(?:--|-=1|=[^;]*-1|\+\+|\+=1|=[^;]*\+1)/.test(code) && /\bwhile\([^;]+\);/.test(code)),
    step(12, '打印最终乘积', '把打印语句放到 do…while 后，输出结果并结束程序。',
      '乘积的变化是 5、20、60、120、120。最后一次乘 1 不会改变结果。', prints)
  ], (output, code) => {
    const product = Number(output.match(/-?\d+(?:\.\d+)?/g)?.at(-1));
    if (product === 0) return retry('乘积中出现了 0。检查初值是否为 1，以及循环是否多乘了一次 0。');
    if (product === 24) return retry('24 是 4 的阶乘。检查是否先递减再相乘，跳过了因子 5。');
    if (product !== 120) return retry('应得到 120。按顺序核对 5 × 4 × 3 × 2 × 1，每轮只改变一次因子。');
    if (!/\bdo\b/.test(code) || !/\bwhile\(/.test(code)) return review('输出正确，5 的阶乘是 120。题目还要求使用 do…while 循环。');
    return pass('5 的阶乘为 120，循环已得到正确的乘积。');
  });

  const loopCount = code => (code.match(/\b(?:for|while)\(/g) || []).length;

  guide('2-3', '打印九九乘法表', [
    step(2, '准备程序入口', '写出类和 main 方法。先想好每行有几个算式，再安排两层循环。',
      '第一行只有 1×1，第二行有 1×2 和 2×2。第几行就要打印几个算式。', main),
    step(4, '外层控制行数', '写一个从 1 到 9 的循环。用行号作为每个算式的第二个因数。',
      '从 1 开始就要包含 9。循环条件可以写 i <= 9 或 i < 10。',
      code => loop(code) && /\b(?:9|10)\b/.test(code)),
    step(5, '内层控制列数', '在外层循环中再写一层循环。每行从第 1 列开始，到当前行号为止。',
      '内层上限随行号变化。写成 j <= i，第 3 行就只会输出 3 个算式。',
      code => loopCount(code) >= 2),
    step(11, '在同一行打印算式', '从第 2 列开始先打印制表符或空格，再用 print 输出“列号×行号=乘积”。结束内层循环。',
      '引号里的 × 只是符号，乘积要用 * 计算。用 "\\t" 输出制表符，算式后暂时不要换行。',
      code => prints(code) && code.includes('*')),
    step(16, '每行只换一次行', '内层循环结束后调用一次 println()，再结束外层循环、main 和类。',
      '换行要放在两层循环的右花括号之间。此时一行已经打印完，下一行还没开始。',
      code => prints(code) && /}}$/.test(code))
  ], output => {
    const rows = output.split(/\r?\n/);
    if (rows.length === 1) return retry('所有算式挤在同一行。请在内层循环结束后调用 println() 换行。');
    if (rows.length > 9) return retry('输出了 ' + rows.length + ' 行。每个算式用 print 输出，一整行结束后再换行。');
    for (let i = 1; i <= rows.length; i++) {
      const cells = rows[i - 1].trim().replace(/\s*([×xX*=])\s*/g, '$1').split(/\s+/);
      if (cells.length !== i) return retry('第 ' + i + ' 行应有 ' + i + ' 个算式。内层循环从 1 到行号，算式之间留空格或制表符。');
      for (let j = 1; j <= i; j++) {
        const expected = j + '×' + i + '=' + (i * j);
        const cell = cells[j - 1].match(/^(\d+)[×xX*](\d+)=(\d+)$/);
        const where = '第 ' + i + ' 行第 ' + j + ' 列应为 ' + expected + '。';
        if (!cell || Number(cell[1]) !== j || Number(cell[2]) !== i) return retry(where + '先打印列号，再打印行号。');
        if (Number(cell[3]) !== i * j) return retry(where + '等号后用 * 计算乘积，别把两个数字拼在一起。');
      }
    }
    if (rows.length < 9) return retry('只打印了 ' + rows.length + ' 行。外层循环要包含第 9 行，最后一个算式应为 9×9=81。');
    return pass('9 行共 45 个算式，行列、乘积和换行都正确。');
  });

  const integers = text => (text.match(/[-+]?\d+(?:\.\d+)?/g) || []).map(Number);

  guide('2-4', '找出三位水仙花数', [
    step(4, '遍历全部三位数', '写好类和 main，用循环从 100 到 999 逐个检查。',
      '最小的三位数是 100，最大的三位数是 999。可以用 n < 1000 作结束条件。',
      code => main(code) && loop(code) && /\b100\b/.test(code) && /\b(?:999|1000)\b/.test(code)),
    step(7, '拆出各位数字', '分别用整数除法和求余运算得到百位、十位和个位。保留原数，稍后还要比较。',
      '以 153 为例，153 / 100 得 1，153 / 10 % 10 得 5，153 % 10 得 3。',
      code => code.includes('/100') && code.includes('%10') && /(?:\/10\b|%100\b)/.test(code)),
    step(9, '把三个立方相加', '每个数字都自己乘自己再乘自己，把三个结果相加。',
      '1³ + 5³ + 3³ 等于 1 + 125 + 27。Java 中 ^ 是按位异或，求立方可以写 a * a * a。',
      code => (code.match(/\*/g) || []).length >= 6 || /Math\.pow\([^,]+,3(?:\.0+)?\)/.test(code)),
    step(15, '只输出符合条件的数', '将立方和与原数比较。相等时打印原数，结束判断和循环。',
      '判断相等要用 ==。把输出放进 if，确保每轮只判断当前这个数。',
      code => /\bif\(/.test(code) && /(?:==|!=)/.test(code) && prints(code))
  ], (output, code) => {
    const values = integers(output);
    const expected = [153, 370, 371, 407];
    if (code.includes('^') && values.join(',') !== expected.join(',')) return retry('Java 中 ^ 表示按位异或。请用 a * a * a 计算一位数字的立方。');
    const extra = values.find(n => !expected.includes(n));
    if (extra !== undefined) {
      if (extra < 100 || extra > 999) return retry(extra + ' 超出了三位数的范围。请从 100 开始，到 999 结束。');
      return retry(extra + ' 的各位立方和与原数不同。检查十位是否先除以 10 再对 10 求余，并只在相等时打印。');
    }
    if (new Set(values).size !== values.length) return retry('有数字被重复输出。每个三位数只检查一次，立方和与原数相等时打印一次。');
    const missing = expected.find(n => !values.includes(n));
    if (missing !== undefined) return retry('漏掉了 ' + missing + '。用 ' + String(missing).split('').join('³ + ') + '³ 验算，检查拆位和立方求和。');
    if (values.some((n, index) => n !== expected[index])) return retry('四个数都找到了。题目要求从小到大，请从 100 开始递增枚举。');
    return pass('153、370、371、407 都是三位水仙花数，顺序也正确。');
  });

  // 只从整数字面量推算输入。运行时生成的数组交给学习者核对。
  function arrayValues(code) {
    const body = code.match(/\b(?:int|long)(?:\[\][^;=]+| [^;=]+\[\])=(?:new (?:int|long)\[\])?\{([^{}]+)\}/)?.[1];
    if (!body) return null;
    const items = body.replace(/,$/, '').split(',');
    if (items.some(item => !/^[+-]?(?:0|[1-9]\d*)$/.test(item))) return null;
    return items.map(Number);
  }

  const declaresArray = code => /\b(?:int|long)(?:\[\]| [^;=]+\[\])/.test(code);
  const librarySort = code => /\b(?:Arrays|Collections)\.(?:sort|parallelSort)\(/.test(code);

  guide('2-5', '冒泡排序', [
    step(5, '准备待排序数组', '写好类和 main，把 5、1、4、2、8 依次放入一个 int 数组。',
      '数组下标从 0 开始。若想最后用 Arrays.toString 输出，先在文件顶部导入 java.util.Arrays。',
      code => main(code) && declaresArray(code)),
    step(7, '安排比较轮次', '写外层循环控制轮数。长度为 5 的数组，最多需要 4 轮。',
      '每轮都能让一个最大元素到达未排序区间的右端。剩一个元素时，它已经在正确的位置。', loop),
    step(10, '比较相邻元素', '每轮从左边开始，用内层循环比较下标 j 和 j + 1 的元素。左边更大时才进入交换。',
      '右边已有 i 个元素就位，内层条件可写 j < 数组.length - 1 - i，保证 j + 1 在范围内。',
      code => loopCount(code) >= 2 && /\bif\(/.test(code) && /\[[^\]]*(?:\+1|-1)\]/.test(code)),
    step(17, '交换并保留原值', '用临时变量记住左边的数，把右边的数移到左边，再把保存的数写回右边。结束判断和两层循环。',
      '第一次比较 5 和 1，应交换成 1 和 5。如果两边都变成 1，说明原来的 5 被覆盖了。',
      code => (code.match(/\]=(?!=)/g) || []).length >= 2 || /\bswap\(/.test(code)),
    step(20, '查看完整结果', '循环结束后输出整个数组。可以调用 Arrays.toString，也可以逐个打印。',
      '直接 println 一个 int 数组通常会看到 [I@ 开头的标识。用 Arrays.toString 将内容转成可读文字。', prints)
  ], (output, code) => {
    if (/\[I@/i.test(output)) return retry('打印出的是数组标识。请改用 Arrays.toString(数组名)，或者逐个打印元素。');
    const input = arrayValues(code);
    if (!input) return review('请核对输出是否从小到大，并检查每轮是否只交换相邻元素。');
    const values = integers(output);
    if (values.length !== input.length) return retry('原数组有 ' + input.length + ' 项，输出了 ' + values.length + ' 个数。请在各轮全部完成后打印一次完整数组。');
    const expected = [...input].sort((a, b) => a - b);
    if ([...values].sort((a, b) => a - b).some((n, i) => n !== expected[i])) return retry('排序后有元素丢失或改变了。交换前先用临时变量保存左值，再依次写入两个位置。');
    const wrong = values.findIndex((n, i) => n !== expected[i]);
    if (wrong !== -1) return retry('第 ' + (wrong + 1) + ' 项应为 ' + expected[wrong] + '。升序时左值大于右值才交换，并检查内层循环有没有提前结束。');
    if (input.join(',') !== '5,1,4,2,8') return review('自选数组的升序结果正确。请用题目给定的 {5, 1, 4, 2, 8} 再运行一次。');
    if (librarySort(code) || !/\[[^\]]*(?:\+1|-1)\]/.test(code) || !/\]=(?!=)/.test(code)) {
      return review('输出正确。请核对是否按题意比较并交换了相邻元素。');
    }
    return pass('排序结果为 [1, 2, 4, 5, 8]，所有元素都保留了。');
  });

  guide('2-6', '数组最值：一次遍历找出最大值和最小值', [
    step(3, '建立整数数组', '写好类和 main，用 int 数组依次保存 12、-3、27、0、8、19。',
      '负数直接写成 -3。这个数组共有 6 个元素，下标从 0 到 5。',
      code => main(code) && declaresArray(code)),
    step(6, '设定两个初值', '声明两个整数，分别记录当前最大值和最小值。先让它们都等于数组的第一个元素。',
      '首元素一定在数组里。若把最大值初始设成 0，遇到全是负数的数组就会算错。',
      code => (code.match(/=[^;=,]+\[0\]/g) || []).length >= 2 || /Integer\.MIN_VALUE/.test(code) && /Integer\.MAX_VALUE/.test(code)),
    step(8, '依次读取剩余元素', '首元素已参与比较。从下标 1 开始，一直访问到 length - 1。',
      '循环条件用 i < 数组.length。遍历到 i == length 时就越过了数组末尾。', loop),
    step(11, '保留较大的数', '在循环中判断当前数是否大于已记录的最大值。如果更大，就更新最大值。',
      '读到 27 时，当前最大值应从 12 变成 27。也可以用 Math.max 返回两数中较大的一个。',
      code => /\bif\([^)]*[<>]/.test(code) || code.includes('Math.max(')),
    step(15, '同时保留较小的数', '在同一轮中再检查最小值。当前数更小时更新它，然后结束循环。',
      '读到 -3 时，最小值从 12 降到 -3。检查比较方向和赋值目标，别把最大值覆盖了。',
      code => (code.match(/\bif\([^)]*[<>]|Math\.(?:max|min)\(/g) || []).length >= 2),
    step(19, '分别输出两个结果', '循环结束后打印最大值和最小值，给两个数字加上对应的标签。',
      '把两次输出放在循环外。对照标签检查变量，避免两行都打印同一个值。', prints)
  ], (output, code) => {
    const input = arrayValues(code);
    if (!input) return review('请检查两个结果是否都取自数组，并确认一次遍历就更新了两个值。');
    const values = integers(output);
    if (values.length !== 2) return retry('需要输出两个数。请在循环结束后分别打印最大值和最小值。');
    const max = Math.max(...input);
    const min = Math.min(...input);
    const printedMax = output.match(/(?:最大值?|max)\s*[:：=为是]?\s*([+-]?\d+)/i);
    const printedMin = output.match(/(?:最小值?|min)\s*[:：=为是]?\s*([+-]?\d+)/i);
    if (!values.includes(max) || (printedMax && Number(printedMax[1]) !== max)) return retry('最大值应为 ' + max + '。将它初始化为首元素，遇到更大的数才更新，最后核对输出标签。');
    if (!values.includes(min) || (printedMin && Number(printedMin[1]) !== min)) return retry('最小值应为 ' + min + '。遇到更小的数才更新最小值，并检查是否漏掉负号。');
    if (input.join(',') !== '12,-3,27,0,8,19') return review('自选数组的两个最值正确。请用题目给定的 {12, -3, 27, 0, 8, 19} 再运行一次。');
    if (librarySort(code) || loopCount(code) !== 1) return review('输出正确。请确认只遍历一次数组，同时更新最大值和最小值。');
    return pass('最大值是 27，最小值是 -3。两个结果都来自同一次遍历。');
  });

  function privateFields(code) {
    const fields = code.match(/\bprivate (?:final )?(?:String|int|double|long|float) [^;()]+;/g) || [];
    return fields.reduce((count, field) => count + field.split(',').length, 0);
  }

  guide('3-1', '封装个人简历', [
    step(5, '把资料设为私有', '新建 Resume 类。用 String 保存姓名、性别，用 int 保存年龄，字段都加 private。',
      '字段写在类里、方法外。这样每份简历都有自己的一组数据。',
      code => /\bclass Resume\{/.test(code) && privateFields(code) >= 3 && /private (?:final )?int /.test(code)),
    step(14, '提供两种构造方法', '先写无参构造方法，再写接收两个字符串和一个整数的构造方法，把参数存到字段中。',
      '构造方法与类同名，没有返回类型。形参与字段重名时，用 this.name 表示当前对象的字段。',
      code => /\bResume\(\)\{/.test(code) && /\bResume\((?:final )?String [^,]+,(?:final )?String [^,]+,(?:final )?int [^)]+\)\{/.test(code)),
    step(18, '提供三个读取方法', '分别实现 getName、getSex 和 getAge，让每个方法返回对应的字段。',
      'getter 不带参数。前两个返回 String，年龄返回 int，每个方法都需要 return。',
      code => ['getName', 'getSex', 'getAge'].every(name => code.includes(name + '(){return '))),
    step(25, '让对象介绍自己', '定义 void introduce()，从对象读取资料，依次输出姓名、性别和年龄。',
      '使用 printf 时，%s 对应字符串，%d 对应整数。也可以用 + 拼接文字。',
      code => /\bvoid introduce\(\)\{/.test(code) && prints(code)),
    step(32, '创建并测试简历', '再建测试类和 main。创建李四的简历，传入“李四”、“男”和 20，调用 introduce()。',
      '两个类并列写。给新建的对象起一个变量名，通过它调用方法，例如 person.introduce()。',
      code => main(code) && /\bnew Resume\(/.test(code) && /\.introduce\(\)/.test(code))
  ], output => {
    const text = output.replace(/\s/g, '').replaceAll('：', ':').replaceAll('，', ',');
    if (!text.includes('李四')) return retry('姓名应是李四。检查第一个构造参数和 this.name 的赋值。');
    if (!text.includes('男')) return retry('性别应是男。检查第二个参数存入的字段和 getSex 的返回值。');
    if (!text.includes('20')) return retry('年龄应是 20。检查构造方法是否把年龄赋给了对象字段。');
    if (text !== '我是:李四,性别:男,年龄:20') return retry('资料齐全，请按题目顺序排成一行「我是：李四,性别：男,年龄：20」。');
    return pass('简历中的姓名、性别和年龄与题目示例一致。');
  });

  // 将检查限定到各自的类，避免上一个子类的计薪方法让下一步提前通过。
  function employee(code, name, parent, count) {
    const marker = 'class ' + name + (parent ? ' extends ' + parent : '') + '{';
    const index = code.indexOf(marker);
    if (index === -1) return '';
    const body = code.slice(index + marker.length).split(/\bclass /, 1)[0];
    if (privateFields(body) < count || !body.includes(name + '(')) return '';
    return /\bgetSalary\((?:final )?int /.test(body) ? body : '';
  }

  guide('4-1', '用继承计算工资', [
    step(10, '抽出共同资料', '在 Employee 中定义私有的姓名和生日月份。写构造方法和姓名读取方法。',
      '把共同信息放在父类中。子类可以调用 getName() 取得姓名，无需重新声明姓名。',
      code => /\bclass Employee\{/.test(code) && privateFields(code) >= 2 && /\bEmployee\(/.test(code) && /\bgetName\(\)/.test(code)),
    step(16, '计算生日奖励', '让 getSalary 接收结算月份。与生日月份相同就返回 100，否则返回 0。',
      '这里只算大家共有的奖励。判断两个整数是否相等用 ==，也可以用 if 写两个返回分支。',
      code => /\b100\b/.test(employee(code, 'Employee', '', 2))),
    step(30, '固定工资加奖金', '声明 SalariedEmployee 继承 Employee，保存月薪，在重写的方法里加上父类算出的奖励。',
      '构造时用 super 传入姓名和生日月份。计算工资时，super.getSalary(month) 调用父类的方法。',
      code => /\+/.test(employee(code, 'SalariedEmployee', 'Employee', 1))),
    step(49, '把工时分成两段', 'HourlyEmployee 保存时薪与工时。前 160 小时按原价算，超出部分按 1.5 倍算，再加奖励。',
      '工作 170 小时时，只有 10 小时算加班。用 Math.min 限制正常工时，用 Math.max 避免加班时数为负。',
      code => {
        const body = employee(code, 'HourlyEmployee', 'Employee', 2);
        return /\b160\b/.test(body) && /\*/.test(body);
      }),
    step(65, '按销售额提成', 'SalesEmployee 继承 Employee，保存销售额和提成率，工资等于两者的乘积加生日奖励。',
      '10% 的提成率写成 0.1。销售额 30000 元时，提成为 3000 元。',
      code => /\*/.test(employee(code, 'SalesEmployee', 'Employee', 2))),
    step(81, '在提成上加底薪', '让 BasePlusSalesEmployee 继承 SalesEmployee。保存自己的底薪，再复用父类的工资方法。',
      'SalesEmployee 已经计算过提成和生日奖励，这里只需再加一次底薪。',
      code => /\+/.test(employee(code, 'BasePlusSalesEmployee', 'SalesEmployee', 1))),
    step(91, '用父类数组装员工', '写测试类和 main，结算 5 月工资。创建 Employee 数组，各放一名月薪、计时、销售和带底薪的员工。',
      '示例依次用月薪 6000、时薪 30 工作 170 小时、销售 30000 提成 10%、销售 20000 提成 10% 加底薪 3500。第一和第三人 5 月生日。',
      code => main(code) && /\bEmployee(?:\[\]| [^=;]+\[\])/.test(code) && (code.match(/\bnew \w+Employee\(/g) || []).length >= 2),
    step(98, '逐个调用计薪方法', '遍历数组，对每位员工调用 getSalary，输出姓名和本月工资。',
      '同一条方法调用会依据对象的实际类型执行不同的算法。printf 中的 %.2f 可保留两位小数。',
      code => prints(code) && /\.getSalary\(/.test(code) && (loop(code) || code.includes('forEach(')))
  ], (output, code, source) => {
    const samples = [
      ['小林', 6100, '月薪 6000 加生日奖励 100'],
      ['小吴', 5250, '160 × 30 加 10 × 30 × 1.5'],
      ['小何', 3100, '30000 × 0.1 加生日奖励 100'],
      ['小齐', 5500, '3500 加 20000 × 0.1']
    ];
    const pay = output.replace(/(\d),(?=\d{3}\b)/g, '$1');
    const values = (pay.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    if (!values.length) return retry('还没有看到工资数值。请在遍历时输出每个对象的 getSalary 返回值。');
    if (/\b(?:public|protected) (?:final )?(?:String|int|double|float|long) [^;()]+;/.test(code)) return retry('员工属性需要全部设为 private。可以用公开方法提供读取权限。');
    const testCode = code.split(/\bmain\(/).at(-1);
    const monthArg = testCode.match(/\.getSalary\(([^)]+)\)/)?.[1];
    const isMay = monthArg === '5' || [...testCode.matchAll(/([^=;,\s]+)=5;/g)].some(match => match[1] === monthArg);
    const hasSamples = [
      /SalariedEmployee\("小林",5,6000(?:\.0+)?\)/,
      /HourlyEmployee\("小吴",2,30(?:\.0+)?,170(?:\.0+)?\)/,
      /SalesEmployee\("小何",5,30000(?:\.0+)?,0?\.10*\)/,
      /BasePlusSalesEmployee\("小齐",3,20000(?:\.0+)?,0?\.10*,3500(?:\.0+)?\)/
    ].every(pattern => pattern.test(source.replace(/\s/g, '')));
    if (!isMay || !hasSamples) {
      return review('请按自选数据复算工资。生日当月只加一次 100 元，超过 160 小时的部分按 1.5 倍计。');
    }
    for (const [name, amount, reason] of samples) {
      const line = pay.split(/\r?\n/).find(row => row.includes(name));
      const amounts = line ? (line.match(/-?\d+(?:\.\d+)?/g) || []).map(Number) : values;
      if (!amounts.includes(amount)) return retry('按示例结算 5 月，' + name + '应得 ' + amount + ' 元。计算方式是' + reason + '。');
    }
    return pass('四份示例工资均正确，计时员工只有超出的 10 小时采用加班费率。');
  });

  guide('6-1', '生成十个随机整数', [
    step(4, '准备随机数程序', '引入 java.util.Random，写出类和 main 方法。',
      'import 写在类声明之前。也可以用 Math.random() 生成随机小数再换算。', main),
    step(6, '创建随机数生成器', '在循环外创建一个 Random 对象，让后续十次抽取复用它。',
      '用 new Random() 创建对象，类型名 Random 的首字母大写。',
      code => /\b(?:new (?:java\.util\.)?Random\(|Math\.random\(|ThreadLocalRandom\.current\()/.test(code)),
    step(7, '控制抽取次数', '写一个循环，让循环体恰好执行 10 次。',
      '从 0 开始计数就用 < 10，从 1 开始就用 <= 10。这里允许数字重复。',
      code => loop(code) || /\.ints\(/.test(code)),
    step(12, '限定范围并打印', '每轮调用一次 nextInt(100)，打印生成的整数，最后关闭所有花括号。',
      'nextInt 的上界不包含在结果里。参数给 100，就能取到 0 至 99，无需再加 1。',
      code => prints(code) && /(?:nextInt|ints|random)\(/.test(code) && /\b100\b/.test(code))
  ], (output, code) => {
    const values = output.split(/[\s,，、;；[\]]+/).filter(Boolean);
    const invalid = values.find(value => !/^[+-]?\d+$/.test(value));
    if (invalid) return retry('请只输出整数，数字间用空格、逗号或换行分开。Math.random() 需先乘 100 再转 int。');
    const outside = values.find(value => Number(value) < 0 || Number(value) >= 100);
    if (outside) return retry(outside + ' 超出范围。应包含 0、排除 100，请检查随机数的上下界。');
    if (values.length !== 10) return retry('本次输出了 ' + values.length + ' 个整数，需要 10 个。检查循环的初值、结束条件和打印位置。');
    if (/nextInt\(99\)|nextInt\(1,100\)|nextInt\(100\)\+1\b/.test(code)) return review('本次数值在范围内。请核对随机数的边界，nextInt(100) 能覆盖 0 到 99。');
    if (!/\b(?:Random|ThreadLocalRandom|SplittableRandom|SecureRandom|random|nextInt|ints)\b/.test(code)) return review('本次数值在范围内。请确认每次都随机生成这 10 个数。');
    return pass('本次共输出 10 个整数，全部在 0 到 99 之间。重复值也符合题意。');
  });

  guide('6-2', '计算一百天后的日期', [
    step(9, '准备日期工具', '引入 java.util 的日期类和 java.text 的格式类，再写出类和 main。',
      'Calendar 负责算日期，DateFormat 负责决定日期显示的样子。两个包都可以用通配符导入。', main),
    step(12, '取得今天的日历', '先把时区设为 Asia/Shanghai，再用 Calendar.getInstance() 获取当前日历。',
      '先设时区再获取实例，确保“今天”按北京时间计算。Calendar 提供静态工厂方法来创建日历。',
      code => /\bCalendar\.getInstance\(|\bnew GregorianCalendar\(/.test(code)),
    step(15, '将日期向后推', '调用 add 增加 100 天，再调用 getTime() 取得 Date 对象。',
      '天数用 DAY_OF_MONTH 或 DATE 表示。add 自动处理跨月和跨年，getTime 放在它之后。',
      code => /\.add\((?:Calendar\.)?(?:DATE|DAY_OF_MONTH|DAY_OF_YEAR),100\)/.test(code) && code.includes('.getTime()')),
    step(19, '设置年月日格式', '取得 FULL 格式的 DateFormat，再将输出模式设为 yyyy年M月d日。',
      '示例将格式器转为 SimpleDateFormat 后调用 applyPattern。大写 M 是月份，小写 m 是分钟。',
      code => /getDateInstance\((?:DateFormat\.)?FULL\b/.test(code)),
    step(22, '打印格式化结果', '把未来的 Date 传给 format，打印返回的字符串，完成程序。',
      '直接打印 Date 对象会带上时间等信息。检查输出是否以“日”结尾。',
      code => prints(code) && code.includes('.format('))
  ], output => {
    // 北京时间固定为 UTC+8，按日历日期计算，避免浏览器本地时区偏移。
    const future = new Date(Date.now() + 8 * 3600000);
    future.setUTCDate(future.getUTCDate() + 100);
    const expected = future.getUTCFullYear() + '年' + (future.getUTCMonth() + 1) + '月' + future.getUTCDate() + '日';
    if (output === expected) return pass('按北京时间往后推 100 天，日期和中文格式均正确。');
    if (!/^\d{4}年\d{1,2}月\d{1,2}日$/.test(output)) return retry('目标格式是 ' + expected + '。请用 yyyy年M月d日，去掉时间和星期。');
    return retry('按北京时间应为 ' + expected + '。检查是否先 add 100 天再 getTime，以及月份是否用了大写 M。');
  });

  guide('7-1', '按顺序遍历列表', [
    step(6, '建一个空列表', '导入 ArrayList，在 main 中创建一个保存 String 的列表。',
      '左侧用 ArrayList<String> 或 List<String>，右侧用 new ArrayList<>() 创建对象。',
      code => main(code) && /\bnew (?:java\.util\.)?ArrayList(?:<[^;]*?>)?\(/.test(code)),
    step(9, '依次添加元素', '调用 add，依次加入 Java、操作系统、计算机网络。也可以选自己的内容。',
      '一次 add 追加一个元素。字符串用双引号，每次调用的末尾都加分号。',
      code => /\.(?:add|addAll)\(/.test(code)),
    step(15, '取出并打印元素', '用增强 for 循环依次取出每个元素，在循环中打印当前元素。',
      '冒号左边写单个元素的类型和变量名，右边写列表变量名。也可以通过索引 get(i) 遍历。',
      code => (loop(code) || code.includes('forEach(')) && prints(code))
  ], (output, code, source) => {
    const expected = [...source.matchAll(/\.add\s*\(\s*"([^"\\]*)"\s*\)/g)].map(match => match[1]);
    if (!expected.length || expected.length !== (code.match(/\.add\(/g) || []).length) return review('请核对输出元素是否完整、顺序是否与加入时一致。相同元素也会保留。');
    const values = output.replace(/^\[|\]$/g, '').split(/(?:\r?\n|[,，]\s*)/).map(value => value.trim());
    if (values.length === 1 && expected.length > 1 && !expected.some(x => /\s/.test(x))) values.splice(0, 1, ...output.split(/\s+/));
    if (expected.some(value => /[,，]/.test(value))) return review('元素本身含有逗号。请逐项检查打印顺序与 add 顺序是否一致。');
    const wrong = expected.findIndex((value, index) => values[index] !== value.trim());
    if (wrong !== -1) return retry('第 ' + (wrong + 1) + ' 项应为「' + expected[wrong] + '」。请检查遍历起点、顺序和打印的变量。');
    if (values.length !== expected.length) return retry('添加了 ' + expected.length + ' 项，输出了 ' + values.length + ' 项。检查是否重复打印了列表。');
    return pass('输出的 ' + values.length + ' 个元素与 add 的顺序一致。');
  });

  guide('7-2', '让 HashSet 识别重复学生', [
    step(12, '定义学生对象', '创建 Student 类，保存 name 和 age，并用有参构造方法初始化。',
      '字符串存姓名，整数存年龄。字段可以设为 final，避免放入集合后身份信息改变。',
      code => /\bclass Student\{/.test(code) && /\bStudent\([^)]*,[^)]*\)\{/.test(code) && /\bString name\b/.test(code) && /\bint age\b/.test(code)),
    step(17, '让学生信息可读', '重写 toString()，返回同时含有年龄和姓名的字符串。',
      '方法返回 String。打印整个集合时，Java 会调用每个学生的 toString()。',
      code => /\bString toString\(\)\{[^}]*\breturn\b/.test(code)),
    step(23, '按题意计算哈希值', '重写 hashCode()，把姓名的哈希值与年龄相加，返回整数。',
      '可以写 name.hashCode() + age。若姓名可能为空，Objects.hashCode(name) 能处理 null。',
      code => /\bint hashCode\(\)\{[^}]*\+/.test(code) && /\.hashCode\(/.test(code)),
    step(33, '判断是否同一个学生', '重写 equals(Object)，先判断类型，再同时比较姓名内容和年龄。',
      '判断字符串内容用 equals，判断 int 用 ==。两个条件都满足才算相同，方法参数的类型要写 Object。',
      code => /\bboolean equals\((?:final )?Object /.test(code) && /\.equals\(/.test(code) && /(?:==|!=)/.test(code)),
    step(41, '尝试加入重复对象', '在测试类里创建 HashSet<Student>，加入小林 20 岁、小吴 21 岁，再加入另一位小林 20 岁。',
      '第三次也要 new 一个对象。保存 add 的返回值，就能看到集合是否接受了它。',
      code => main(code) && /\bnew (?:java\.util\.)?HashSet\b/.test(code) && (code.match(/\.add\(/g) || []).length >= 2),
    step(45, '观察去重结果', '打印第三次 add 的返回值与集合，核对每名学生出现的次数。',
      '第三次应返回 false。集合应只剩两名学生，顺序可能变化。', prints)
  ], (output, code, source) => {
    if (!/\.equals\(/.test(code)) return review('请核对姓名比较。用 equals 比较字符串内容，不能单靠 == 判断两个姓名相同。');
    const students = [...source.matchAll(/\bnew\s+Student\s*\(\s*"([^"\\]+)"\s*,\s*(\d+)\s*\)/g)];
    if (students.length < 2 || students.length !== (code.match(/\.add\(/g) || []).length) return review('请确认一次新建的同名同龄对象被拒绝，且集合打印了每位学生的姓名和年龄。');
    const unique = new Map(students.map(([, name, age]) => [[name, age].join('\n'), { name, age }]));
    if (unique.size === students.length) return review('请再添加一个同名同龄的新对象，观察 add 的返回值和集合大小。');
    const last = students.at(-1);
    const repeated = students.slice(0, -1).some(([, name, age]) => name === last[1] && age === last[2]);
    if (repeated && /^true\s*(?:\n|$)/.test(output)) return retry('最后一次 add 应返回 false。请核对 equals 比较的两个属性和 hashCode 计算方式。');
    const ages = output.match(/\d+/g) || [];
    for (const { name, age } of unique.values()) {
      const count = [...unique.values()].filter(row => row.name === name).length;
      if (output.split(name).length - 1 > count) return retry('「' + name + '」重复出现。检查 equals(Object) 是否同时比较姓名与年龄，以及 hashCode 的结果是否一致。');
      if (!output.includes(name) || !ages.includes(age)) return retry('应保留「' + name + '，' + age + ' 岁」。检查 toString 是否输出两个属性，并打印整个集合。');
    }
    return pass('同名同龄的学生只出现一次。集合中共有 ' + unique.size + ' 名学生，顺序可以不同。');
  });

  guide('10-1', '用两种流复制文本', [
    step(4, '处理读写异常', '导入 java.io 包。写 main，并用 throws IOException 声明可能的读写异常。',
      '文件操作可能抛出受检异常。也可以在方法中用 try 和 catch 处理异常。',
      code => main(code) && /(?:\bthrows |\bcatch\()/.test(code)),
    step(7, '打开字节流', '用 FileInputStream 读取 source.txt，用 FileOutputStream 创建 bytes.txt，把两条流放进 try 的圆括号。',
      '先输入后输出，两条资源声明用分号分开，离开 try 时会自动关闭。目标文件名要与源文件不同。',
      code => code.includes('new FileInputStream(') && code.includes('new FileOutputStream(')),
    step(10, '准备字节缓冲区', '分配一个长度为 1024 的 byte 数组，用 int 变量记录每次实际读到的字节数。',
      '数组的容量是 1024 字节。最后一次读到的内容可能只占数组的一部分。',
      code => /new byte\[(?:1024|1_024)\]/.test(code)),
    step(14, '循环读写字节', '每轮调用 read，把返回值存为 n。只要还没到 -1，就从下标 0 写入 n 个字节。',
      'write(buf) 会写出整个数组。应写 write(buf, 0, n)，避免把上一轮的旧数据写到文件末尾。',
      code => loop(code) && code.includes('.read(') && /\.write\([^,;]+,0,[^)]+\)/.test(code)),
    step(18, '换成字符流', '重新打开 source.txt。用 FileReader 读取文本，用 FileWriter 把内容写到 chars.txt。',
      '第一轮已读到文件结尾，第二轮需要重新打开源文件。让两个目标文件分别保留各自的结果。',
      code => code.includes('new FileReader(') && code.includes('new FileWriter(')),
    step(26, '按字符完成复制', '改用 char 数组，循环读取并写入实际读到的字符，最后关闭所有资源和花括号。',
      '第二轮 n 的单位是字符。自动关闭或显式关闭输出流后，缓冲的内容才会完整写入文件。',
      code => (code.match(/\.read\(/g) || []).length >= 2 && (code.match(/\.write\(/g) || []).length >= 2 && /}}$/.test(code))
  ], (output, code) => {
    const size = code.match(/new byte\[([\d_]+)\]/);
    if (size && Number(size[1].replaceAll('_', '')) !== 1024) return retry('字节缓冲区长度应为 1024，请改成 new byte[1024]。');
    if (/\bbyte\[\]/.test(code) && /\.write\([^,;()]+\)/.test(code) && !/\.read\(\)/.test(code)) return review('请检查最后一块。只写实际读取的长度，例如 write(buf, 0, n)，再核对两个输出文件。');
    return pass('已找到字节流和字符流两次复制。请以 bytes.txt 和 chars.txt 的内容校验结果为准。');
  });

  window.javaGuides = guides;
})();
