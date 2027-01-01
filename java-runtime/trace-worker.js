// Quiz Island extensions for @live-codes/java-wasm 0.1.0. This script runs
// inside its dedicated worker, leaving the page and global fetch untouched.
const quizJava = (() => {
  'use strict';

  // All four files belong to this exact compiler build. A size check keeps
  // incomplete downloads or a static host's HTML fallback out of the cache.
  const version = 'quiz-island-java-wasm-0.1.0-1';
  const resources = {
    'compiler.wasm': 5459727,
    'compile-classlib-teavm.bin': 221666,
    'runtime-classlib-teavm.bin': 2367751,
    'compiler.wasm-deobfuscator.wasm': 40499
  };
  const assets = new Map();

  async function loadAssets(baseUrl) {
    let cache;
    try {
      cache = await self.caches.open(version + ':' + new URL(baseUrl).pathname);
    } catch {
      // Cache Storage can be disabled or unavailable outside secure contexts.
    }
    await Promise.all(Object.entries(resources).map(async ([name, size]) => {
      const url = baseUrl + name;
      let response = await cache?.match(url).catch(() => null);
      if (!response) {
        const download = await fetch(url);
        if (!download.ok) throw new Error(name + ' HTTP ' + download.status);
        const bytes = await download.arrayBuffer();
        if (bytes.byteLength !== size) throw new Error(name + ' 下载不完整，请重试。');
        const type = name.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
        response = new Response(bytes, { headers: { 'Content-Type': type } });
        await cache?.put(url, response.clone()).catch(() => {});
      }
      assets.set(url, response);
    }));
  }

  function resource(url) {
    const response = assets.get(url);
    assets.delete(url);
    return response || fetch(url);
  }

  function createOutput(trace) {
    const prefix = '\u001eQI:';
    let stdout = '';
    let stderr = '';
    let pending = '';
    let frames = 0;
    let sentChars = 0;

    function limit(message) {
      self.postMessage({ type: 'limit', message });
      throw new Error(message);
    }

    function checkSize() {
      if (stdout.length + stderr.length > 131072) {
        limit('输出过多，已停止。请减少打印次数或检查循环条件。');
      }
    }

    function writeOut(code) {
      stdout += String.fromCharCode(code);
      checkSize();
    }

    function writeErr(code) {
      const char = String.fromCharCode(code);
      if (!trace || (!pending && char !== prefix[0])) {
        stderr += char;
        checkSize();
        return;
      }

      pending += char;
      if (pending.length <= prefix.length && !prefix.startsWith(pending)) {
        stderr += pending;
        pending = '';
        checkSize();
        return;
      }
      if (pending.length > 32768) limit('单步数据过大，已停止。请缩短变量内容。');
      if (char !== '\n') return;

      // Long exercises can finish normally after the rendering budget ends.
      if (frames >= 8000 || sentChars >= 24000000) {
        pending = '';
        return;
      }
      let frame;
      try {
        frame = JSON.parse(pending.slice(prefix.length));
      } catch {
        stderr += pending;
        pending = '';
        checkSize();
        return;
      }
      const tail = stdout.slice(-2000);
      sentChars += pending.length + tail.length;
      frames++;
      pending = '';
      self.postMessage({ type: 'frame', frame, stdout: tail });
    }

    return { writeOut, writeErr, read: () => ({ stdout, stderr: stderr + pending }) };
  }

  return { loadAssets, resource, createOutput };
})();
