(() => {
  'use strict';

  const loops = new Set(['ForStatement', 'EnhancedForStatement', 'WhileStatement', 'DoStatement']);
  function children(node) {
    const result = [];
    for (let child = node?.firstChild; child; child = child.nextSibling) {
      if (!child.name.endsWith('Comment')) result.push(child);
    }
    return result;
  }

  // All insertions are single-line statements. Source line numbers stay valid in javac diagnostics.
  function instrument(source) {
    const parser = window.JavaCM?.javaLanguage?.parser;
    if (!parser || !source) return null;
    const tree = parser.parse(source);
    const methods = [];
    let invalid = false;
    tree.iterate({
      enter(node) {
        if (node.type.isError) invalid = true;
        if (node.name === 'MethodDeclaration' || node.name === 'ConstructorDeclaration' || node.name === 'StaticInitializer') {
          methods.push(node.node);
        }
      }
    });
    if (invalid || !methods.length) return null;

    let helper = 'IslandJavaTrace';
    while (source.includes(helper)) helper += '_';
    const text = node => node ? source.slice(node.from, node.to) : '';
    const variable = node => text(node?.getChild('Definition') || node?.getChild('VariableDeclarator')?.getChild('Definition'));
    const isStatic = node => Boolean(node.getChild('Modifiers')?.getChild('static'));
    const starts = [0];
    for (const match of source.matchAll(/\r\n?|\n/g)) starts.push(match.index + match[0].length);

    function lineAt(offset) {
      let lo = 0;
      let hi = starts.length;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (starts[mid] <= offset) lo = mid;
        else hi = mid;
      }
      return lo + 1;
    }

    const edits = new Map();
    function insert(at, statement) {
      edits.set(at, (edits.get(at) || '') + statement);
    }

    // An uninitialised local or a blank final field cannot be read until its assignment executes.
    function declare(node, scope) {
      for (const item of node.getChildren('VariableDeclarator')) {
        const key = variable(item);
        if (key) scope.set(key, Boolean(item.getChild('AssignOp')));
      }
    }

    function assigned(expression, scope) {
      const target = text(expression?.firstChild).replace(/\s+/g, '');
      if (scope.has(target)) scope.set(target, true);
      else if (target) {
        const field = [...scope.keys()].find(key => key.endsWith('.' + target));
        if (field) scope.set(field, true);
      }
    }

    function traceMethod(method) {
      const body = method.getChild('Block') || method.getChild('ConstructorBody');
      const initializer = method.name === 'StaticInitializer';
      const definition = method.getChild(initializer ? 'static' : 'Definition');
      if (!body || !definition) return;
      const name = text(definition);
      const scope = new Map();
      const constructor = method.name === 'ConstructorDeclaration';
      const className = variable(method.parent.parent);
      for (const field of method.parent.getChildren('FieldDeclaration')) {
        const shared = isStatic(field);
        if (shared && !className) continue;
        if (!shared && (initializer || isStatic(method))) continue;
        if (initializer && field.from > method.from) continue;
        const prefix = shared ? className + '.' : 'this.';
        const blankFinal = (initializer || constructor) && field.getChild('Modifiers')?.getChild('final');
        for (const item of field.getChildren('VariableDeclarator')) {
          const key = variable(item);
          if (key) scope.set(prefix + key, !blankFinal || Boolean(item.getChild('AssignOp')));
        }
      }
      for (const parameter of children(method.getChild('FormalParameters'))) {
        const key = variable(parameter);
        if (key && (name !== 'main' || text(body).includes(key))) scope.set(key, true);
      }

      function frame(node, kind, vars) {
        const keys = [...vars].filter(([, ready]) => ready).map(([key]) => key).slice(-24);
        const args = keys.map(key => ',"' + key + '",' + key).join('');
        return helper + '.frame(' + lineAt(node.from) + ',"' + kind + '","' + name + '"' + args + ');';
      }

      function block(node, vars) {
        for (const statement of children(node)) walk(statement, vars);
      }

      // A single-statement body needs braces around both the student's statement and the trace.
      function enter(body, owner, kind, vars) {
        if (!body) return;
        const mark = frame(owner, kind, vars);
        if (body.name === 'Block') {
          insert(body.from + 1, mark);
          block(body, vars);
        } else {
          insert(body.from, '{' + mark);
          walk(body, vars);
          insert(body.to, '}');
        }
      }

      function walk(statement, vars) {
        const type = statement.name;
        if (type === 'Block') {
          block(statement, new Map(vars));
        } else if (type === 'LocalVariableDeclaration') {
          declare(statement, vars);
          insert(statement.to, frame(statement, 'step', vars));
        } else if (type === 'ExpressionStatement') {
          assigned(statement.getChild('AssignmentExpression'), vars);
          const output = /\bSystem\s*\.\s*out\s*\.\s*(?:print(?:f|ln)?|format|write|append)\s*\(/.test(text(statement));
          insert(statement.to, frame(statement, output ? 'output' : 'step', vars));
        } else if (loops.has(type)) {
          const inner = new Map(vars);
          const spec = statement.getChild('ForSpec');
          const init = spec?.getChild('LocalVariableDeclaration');
          if (init) declare(init, inner);
          if (type === 'EnhancedForStatement' && variable(spec)) inner.set(variable(spec), true);
          // Common stream idiom: while ((n = in.read(buffer)) != -1).
          if (type === 'WhileStatement') {
            const condition = statement.getChild('ParenthesizedExpression');
            const first = condition?.getChild('BinaryExpression')?.firstChild;
            assigned(first?.getChild('AssignmentExpression'), inner);
          }
          const parts = children(statement);
          enter(type === 'DoStatement' ? parts[1] : parts.at(-1), statement, 'loop', inner);
        } else if (type === 'IfStatement') {
          const parts = children(statement);
          if (/\]\s*[<>]=?\s*[\p{L}\p{N}_$]+\s*\[/u.test(text(parts[1]))) {
            insert(statement.from,frame(statement,'compare',vars));
          }
          enter(parts[2], statement, 'branch', new Map(vars));
          if (parts[3]?.name === 'else') enter(parts[4], parts[3], 'branch', new Map(vars));
        } else if (type === 'TryStatement' || type === 'TryWithResourcesStatement') {
          const resources = new Map(vars);
          for (const resource of statement.getChild('ResourceSpecification')?.getChildren('Resource') || []) {
            if (variable(resource)) resources.set(variable(resource), true);
          }
          enter(statement.getChild('Block'), statement, 'step', resources);
          for (const clause of statement.getChildren('CatchClause')) {
            const caught = new Map(vars);
            const key = variable(clause.getChild('CatchFormalParameter'));
            if (key) caught.set(key, true);
            enter(clause.getChild('Block'), clause, 'branch', caught);
          }
          const last = statement.getChild('FinallyClause');
          if (last) enter(last.getChild('Block'), last, 'step', new Map(vars));
        } else if (type === 'ReturnStatement' || type === 'ThrowStatement' || type === 'BreakStatement' || type === 'ContinueStatement') {
          insert(statement.from, frame(statement, type === 'ReturnStatement' ? 'return' : 'step', vars));
        }
      }

      // Java requires an explicit this(...) or super(...) call to be first in a constructor.
      const first = body.getChild('ExplicitConstructorInvocation');
      insert(first?.to ?? body.from + 1, frame(definition, 'call', scope));
      block(body, scope);
    }

    methods.forEach(traceMethod);
    if (!edits.size) return null;
    const chunks = [];
    let previous = 0;
    for (const [at, statement] of [...edits].sort(([a], [b]) => a - b)) {
      chunks.push(source.slice(previous, at), statement);
      previous = at;
    }
    chunks.push(source.slice(previous), '\n', runtime.replace('IslandJavaTrace', helper));
    return chunks.join('');
  }

  // Avoid reflection and user-defined toString/iterator methods. Only read built-in array types
  // and exact JDK collection classes, with bounded depth even when a collection contains itself.
  const arrays = ['int', 'long', 'short', 'byte', 'char', 'boolean', 'float', 'double', 'Object'];
  const arrayLengths = arrays.map(type =>
    'if (v instanceof ' + type + '[]) return ((' + type + '[])v).length;'
  ).join('\n    ');
  const arrayReaders = arrays.map(type => String.raw`
    if (v instanceof ${type}[]) {
      ${type}[] list = (${type}[]) v;
      out.append('[');
      int limit = Math.min(list.length, 32);
      for (int i = 0; i < limit; i++) {
        if (i > 0) out.append(',');
        value(out, list[i], depth + 1);
      }
      if (limit < list.length) out.append(",\"…\"");
      out.append(']');
      return;
    }`).join('');

  const runtime = String.raw`final class IslandJavaTrace {
  private static int count;
  private static final int LIMIT = 7000;

  static void frame(int line, String kind, String method, Object... values) {
    if (count > LIMIT) return;
    boolean truncated = ++count > LIMIT;
    StringBuilder out = new StringBuilder(160);
    StringBuilder lengths = null;
    out.append((char)30).append("QI:{\"line\":").append(line).append(",\"kind\":\"").append(kind);
    out.append("\",\"method\":\"").append(method).append("\",\"vars\":{");
    for (int i = 0; i < values.length && out.length() < 6000; i += 2) {
      if (i > 0) out.append(',');
      out.append('"').append((String) values[i]).append("\":");
      value(out, values[i + 1], 0);
      int length = arrayLength(values[i + 1]);
      if (length > 32) {
        if (lengths == null) lengths = new StringBuilder(",\"lengths\":{");
        else lengths.append(',');
        lengths.append('"').append((String) values[i]).append("\":").append(length);
      }
    }
    out.append('}');
    if (lengths != null) out.append(lengths.toString()).append('}');
    if (truncated) out.append(",\"truncated\":true");
    System.err.println(out.append('}').toString());
  }

  private static int arrayLength(Object v) {
    ${arrayLengths}
    return -1;
  }

  private static void quote(StringBuilder out, String s) {
    out.append('"');
    for (int i = 0; i < s.length() && i < 160; i++) {
      char c = s.charAt(i);
      if (c == '"' || c == '\\') out.append('\\').append(c);
      else if (c < 32 || c == 8232 || c == 8233 || (c >= 55296 && c <= 57343)) {
        String hex = Integer.toHexString(c);
        out.append('\\').append('u');
        for (int j = hex.length(); j < 4; j++) out.append('0');
        out.append(hex);
      } else out.append(c);
    }
    if (s.length() > 160) out.append("…");
    out.append('"');
  }

  private static void value(StringBuilder out, Object v, int depth) {
    if (v == null) {
      out.append("null");
    } else if (v instanceof String || v instanceof Character) {
      quote(out, v.toString());
    } else if (v instanceof Integer || v instanceof Boolean || v instanceof Short || v instanceof Byte) {
      out.append(v.toString());
    } else if (v instanceof Long) {
      long n = (Long)v;
      if (n > 9007199254740991L || n < -9007199254740991L) quote(out, v.toString());
      else out.append(n);
    } else if (v instanceof Float || v instanceof Double) {
      double n = ((Number)v).doubleValue();
      if (Double.isInfinite(n) || Double.isNaN(n)) quote(out, v.toString());
      else out.append(v.toString());
    } else if (depth >= 2 || out.length() > 5500) {
      out.append("\"…\"");
    } else {
      ${arrayReaders}
      Class<?> type = v.getClass();
      if (type == java.util.ArrayList.class || type == java.util.LinkedList.class ||
          type == java.util.HashSet.class || type == java.util.LinkedHashSet.class) {
        out.append('[');
        int i = 0;
        for (Object item : (java.util.Collection<?>)v) {
          if (i > 0) out.append(',');
          if (++i > 32) {
            out.append("\"…\"");
            break;
          }
          value(out, item, depth + 1);
        }
        out.append(']');
      } else {
        quote(out, type.getSimpleName());
      }
    }
  }
}`;

  window.javaTrace = { instrument };
})();
