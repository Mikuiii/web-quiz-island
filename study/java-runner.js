(() => {
  'use strict';

  const progress = {
    init: '正在加载 Java 编译器…',
    compile: '正在编译 Java 程序…',
    generate: '正在生成可执行程序…',
    run: '正在运行 Java 程序…'
  };
  const fileReport = /\n__QuizIslandCopyResult:([01])([01])\n?$/;
  let active = null;

  // The worker always calls javac with Main.java. Mask only the top-level
  // public modifier in the compilation copy, preserving diagnostic positions.
  function prepareSource(source, seedFile, checkFiles) {
    const masked = source.replace(
      /\/\/[^\r\n]*|\/\*[\s\S]*?(?:\*\/|$)|"""[\s\S]*?(?:"""|$)|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'/g,
      literal => ' '.repeat(literal.length)
    );
    const packageName = masked.match(/\bpackage\s+([\p{ID_Continue}$.\s]+);/u)?.[1].replace(/\s/g, '');
    const tokens = /\b(?:class|enum|interface|record)\s+([\p{ID_Start}_$][\p{ID_Continue}$]*)|\bpublic\b|\bvoid\s+main\s*\(|[{};]/gu;
    const types = [];
    let depth = 0;
    let publicAt = -1;
    for (const match of masked.matchAll(tokens)) {
      const token = match[0];
      if (depth === 0) {
        if (token === 'public') publicAt = match.index;
        if (match[1]) types.push({ name: match[1], publicAt });
        if (token === ';' || token === '{') publicAt = -1;
      } else if (depth === 1 && token.startsWith('void') && types.length) {
        types[types.length - 1].hasMain = true;
      }
      if (token === '{') depth++;
      if (token === '}') depth--;
    }

    const declared = types.find(type => type.publicAt >= 0);
    if (declared && declared.name !== 'Main') {
      const pos = declared.publicAt;
      source = source.slice(0, pos) + '      ' + source.slice(pos + 6);
    }
    const entry = declared?.hasMain ? declared : types.find(type => type.hasMain) || declared || types[0];
    let mainClass = entry?.name || 'Main';
    if (seedFile && entry?.hasMain) {
      source += copyTest(mainClass, checkFiles);
      mainClass = '__QuizIslandCopyTest';
    }
    if (packageName) mainClass = packageName + '.' + mainClass;
    return { source, mainClass };
  }

  // Seed a multi-block UTF-8 file in the disposable Java filesystem. Check
  // the actual output bytes, including the final partial block, after main.
  function copyTest(mainClass, checkFiles) {
    const report = checkFiles ? `
        System.err.println("\\n__QuizIslandCopyResult:"
                + (matches("bytes.txt", original) ? "1" : "0")
                + (matches("chars.txt", original) ? "1" : "0"));` : '';
    return `
class __QuizIslandCopyTest {
    static boolean matches(String path, byte[] original) {
        try (java.io.FileInputStream input = new java.io.FileInputStream(path)) {
            return java.util.Arrays.equals(original, input.readAllBytes());
        } catch (java.io.IOException e) {
            return false;
        }
    }
    public static void main(String[] args) throws Throwable {
        String text = "刷题岛 Java 文件读写练习 0123456789\\n".repeat(63) + "最后一行";
        byte[] original = text.getBytes("UTF-8");
        try (java.io.FileOutputStream out = new java.io.FileOutputStream("source.txt")) {
            out.write(original);
        }
        ${mainClass}.main(args);${report}
    }
}
`;
  }

  function advice(error, compiled) {
    if (/No token available|NoSuchElementException/.test(error)) return '标准输入中的数据不足。请按程序的读取顺序补齐数据后重试。';
    if (/Token does not match expected type|InputMismatch|NumberFormatException/.test(error)) return '读取的数据类型不匹配。请检查标准输入中的数字和分隔符。';
    if (/';' expected/.test(error)) return '检查语句末尾是否缺少英文分号 ;。';
    if (/cannot find symbol/.test(error)) return '找不到符号。检查变量、方法或类名的拼写、大小写和导入语句。';
    if (/incompatible types|cannot be applied/.test(error)) return '类型或参数不匹配。核对赋值两边的类型和方法需要的参数。';
    if (/unclosed string|unclosed character/.test(error)) return '检查这一行的英文引号是否成对。字符串用双引号，单个字符用单引号。';
    if (/end of file|expected|illegal start|unclosed comment/.test(error)) return '检查这行及上一行的括号、分号和注释是否完整。';
    if (/illegal character/.test(error)) return '存在无法识别的字符，请检查代码里的全角标点和中文引号。';
    if (/already defined|duplicate class/.test(error)) return '名称重复，请检查同一作用域里的声明。';
    if (/does not exist/.test(error)) return '请检查导入路径。浏览器运行环境仅支持部分 Java 类库。';
    if (/not export main|main method|main class/i.test(error)) return '请检查入口方法 public static void main(String[] args) 的拼写和参数。';
    if (/by zero/.test(error)) return '发生除零错误。检查除法和取余运算的除数。';
    if (/out of bounds|IndexOutOfBounds/.test(error)) return '下标越界。长度为 n 的数组可用下标为 0 到 n−1。';
    if (/null pointer|NullPointer/i.test(error)) return '访问了空对象。请检查使用前是否已初始化对象。';
    if (/FileNotFound|File not found/i.test(error)) return '找不到文件，请核对文件名和读写顺序。';
    if (/stack size|StackOverflow/i.test(error)) return '调用栈溢出，请检查递归的结束条件。';
    return compiled ? '运行时出现异常，请根据下方错误检查代码。' : '编译失败，请根据下方错误检查代码。';
  }

  function resultOf(data, checkFiles, source) {
    const stdout = data.stdout || '';
    const stderr = data.stderr || data.error?.split('\n')[0] || '';
    if (!data.ok) {
      const diagnostic = data.diagnostics?.find(item => item.severity === 'error');
      let line = Number(diagnostic?.lineNumber);
      let message = advice(diagnostic?.message || stderr, data.runMs != null);
      if (checkFiles && line > source.split(/\r\n?|\n/).length) {
        // Errors reported in the appended caller point back to the entry point.
        line = undefined;
        message = '请检查末尾的大括号和入口方法 public static void main(String[] args)。';
      }
      return { ok: false, stdout, stderr, message, ...(line > 0 ? { line } : {}) };
    }
    if (!checkFiles) return { ok: true, stdout, stderr };

    const report = stderr.match(fileReport);
    const files = ['bytes.txt', 'chars.txt'];
    const failed = files.filter((_, index) => report?.[index + 1] !== '1');
    const filesOk = failed.length === 0;
    const message = filesOk
      ? '已验证 bytes.txt 和 chars.txt，两份文件都与 source.txt 的原始内容一致。'
      : failed.join(' 和 ') + ' 缺失或内容有误。请核对文件名，并确保每次只写入实际读到的长度。';
    return { ok: true, stdout, stderr: stderr.replace(fileReport, ''), filesOk, message };
  }

  const loadFailure = 'Java 运行环境加载失败。请检查网络连接，并使用支持 WebAssembly GC 的新版浏览器重试。';
  let warm = null;

  function createCompiler() {
    const url = new URL('./java-runtime/worker-java.js?v=20270101-2', document.baseURI);
    const worker = new Worker(url);
    let timer;
    let cancel;
    const ready = new Promise(resolve => {
      cancel = () => resolve('已停止运行。');
      worker.onerror = event => resolve(event.message || loadFailure);
      worker.onmessageerror = () => resolve('无法读取编译器状态。');
      worker.onmessage = ({ data }) => {
        if (data.type === 'initialized') resolve('');
        if (data.type === 'init-error') resolve(data.error || loadFailure);
      };
      timer = setTimeout(() => resolve('加载 Java 编译器超时，请检查网络后重试。'), 45000);
      const baseUrl = new URL('./java-runtime/teavm/', document.baseURI).href;
      worker.postMessage({ cmd: 'init', baseUrl, persistFiles: false });
    }).finally(() => clearTimeout(timer));
    function dispose() {
      cancel();
      worker.terminate();
    }
    return { worker, ready, dispose };
  }

  // Share the in-flight initialization with a first run. Only unused workers
  // are eligible for reuse: each program gets its own empty filesystem.
  async function prepare(onProgress) {
    if (active) return false;
    if (warm) return !(await warm.ready);
    let compiler;
    try {
      compiler = warm = createCompiler();
      onProgress?.(progress.init);
      const error = await compiler.ready;
      if (warm === compiler) {
        const release = () => {
          if (warm !== compiler) return;
          warm = null;
          compiler.dispose();
        };
        if (error) release();
        else setTimeout(release, 60000);
      }
      return !error;
    } catch {
      if (warm === compiler) warm = null;
      compiler?.dispose();
      return false;
    }
  }

  function stop() {
    active?.({ ok: false, stdout: '', stderr: '', message: '已停止运行。' });
  }

  function run(source, question, onProgress, input = '', options = {}) {
    stop();
    const seedFile = Number(question?.chapter) === 10;
    const checkFiles = seedFile && !options.independent;
    return new Promise(resolve => {
      let compiler;
      let timer;
      function finish(result) {
        if (active !== finish) return;
        active = null;
        clearTimeout(timer);
        compiler?.dispose();
        resolve(result);
      }
      function fail(message, stderr = '') {
        finish({ ok: false, stdout: '', stderr, message });
      }

      async function execute(trace) {
        try {
          const program = prepareSource(trace ? options.instrumented : source, seedFile, checkFiles);
          compiler = warm || createCompiler();
          warm = null;
          const { worker, ready } = compiler;
          onProgress?.(progress.init);
          const error = await ready;
          if (active !== finish) return;
          if (error) return fail(loadFailure, error);

          worker.onerror = event => fail('Java 程序运行失败，请重试。', event.message);
          worker.onmessageerror = () => fail('无法读取运行结果，请重试。');
          worker.onmessage = ({ data }) => {
            if (active !== finish || worker !== compiler.worker) return;
            if (data.type === 'progress' && progress[data.stage]) {
              onProgress?.(progress[data.stage]);
            } else if (data.type === 'frame') {
              options.onFrame?.(data.frame, data.stdout);
            } else if (data.type === 'limit') {
              fail(data.message);
            } else if (data.type === 'result') {
              if (trace && !data.ok && options.instrumented !== source) {
                clearTimeout(timer);
                compiler.dispose();
                try {
                  options.onFallback?.();
                } finally {
                  if (active === finish) execute(false);
                }
                return;
              }
              finish(resultOf(data, checkFiles, source));
            }
          };
          timer = setTimeout(() => fail('运行超时，已停止。请检查循环和递归的结束条件。'), 15000);
          worker.postMessage({ cmd: 'run', ...program, input, trace });
          onProgress?.(progress.compile);
        } catch (error) {
          fail(loadFailure, error.message);
        }
      }

      active = finish;
      if (!source?.trim()) return fail('请先输入 Java 代码。');
      execute(Boolean(options.instrumented));
    });
  }

  window.javaRunner = { prepare, run, stop };
})();
