(function (root) {
  'use strict';

  const CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };
  const fact = n => {
    if (n < 0 || n !== Math.floor(n) || n > 170) return NaN;
    let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
  };
  const FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos,
    atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sqrt: Math.sqrt, cbrt: Math.cbrt, ln: Math.log, log: Math.log10, log2: Math.log2,
    exp: Math.exp, abs: Math.abs, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sign: Math.sign, fact
  };

  function tokenize(src) {
    const toks = [], re = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_]\w*)|(.))/gy;
    let m;
    src = String(src);
    while (re.lastIndex < src.length && (m = re.exec(src))) {
      if (m[1] !== undefined) toks.push({ t: 'num', v: parseFloat(m[1]) });
      else if (m[2]) toks.push({ t: 'id', v: m[2].toLowerCase() });
      else if (m[3] && m[3].trim()) toks.push({ t: 'op', v: m[3] });
    }
    return toks;
  }

  // Recursive descent: returns a function (vars) => number
  function compile(src) {
    const toks = tokenize(src);
    let i = 0;
    const peek = () => toks[i];
    const isOp = v => peek() && peek().t === 'op' && peek().v === v;
    const expect = v => { if (!isOp(v)) throw new Error("Expected '" + v + "'"); i++; };

    function expr() {
      let l = term();
      while (isOp('+') || isOp('-')) {
        const o = toks[i++].v, a = l, b = term();
        l = o === '+' ? v => a(v) + b(v) : v => a(v) - b(v);
      }
      return l;
    }
    function term() {
      let l = unary();
      for (;;) {
        let o;
        if (isOp('*') || isOp('/') || isOp('%')) o = toks[i++].v;
        else if (peek() && (peek().t === 'num' || peek().t === 'id' || isOp('('))) o = '*'; // implicit
        else break;
        const a = l, b = unary();
        l = o === '*' ? v => a(v) * b(v) : o === '/' ? v => a(v) / b(v) : v => a(v) % b(v);
      }
      return l;
    }
    function unary() {
      if (isOp('-')) { i++; const a = unary(); return v => -a(v); }
      if (isOp('+')) { i++; return unary(); }
      return power();
    }
    function power() {
      const base = postfix();
      if (isOp('^')) { i++; const a = base, b = unary(); return v => Math.pow(a(v), b(v)); }
      return base;
    }
    function postfix() {
      let a = primary();
      while (isOp('!')) { i++; const p = a; a = v => fact(p(v)); }
      return a;
    }
    function primary() {
      const t = toks[i++];
      if (!t) throw new Error('Unexpected end of expression');
      if (t.t === 'num') return () => t.v;
      if (t.t === 'op' && t.v === '(') { const a = expr(); expect(')'); return a; }
      if (t.t === 'op' && t.v === '|') { const a = expr(); expect('|'); return v => Math.abs(a(v)); }
      if (t.t === 'id') {
        if (FUNCS[t.v]) {
          if (!isOp('(')) throw new Error("Function '" + t.v + "' needs parentheses");
          i++; const a = expr(); expect(')'); const f = FUNCS[t.v]; return v => f(a(v));
        }
        if (t.v in CONSTS) return () => CONSTS[t.v];
        if (t.v === 'x') return v => v.x;
        throw new Error("Unknown name '" + t.v + "'");
      }
      throw new Error("Unexpected '" + t.v + "'");
    }

    const f = expr();
    if (i < toks.length) throw new Error("Unexpected '" + toks[i].v + "'");
    return x => f({ x });
  }

  const evaluate = (src, x) => compile(src)(x === undefined ? 0 : x);

  // ---- Calculus (numeric) ----
  const derivative = (f, x, h = 1e-5) => (f(x + h) - f(x - h)) / (2 * h);
  const secondDerivative = (f, x, h = 1e-4) => (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
  function integrate(f, a, b, n = 2000) {
    if (a === b) return 0;
    const s = a > b ? -1 : 1; if (s < 0) [a, b] = [b, a];
    const h = (b - a) / n; let sum = f(a) + f(b);
    for (let k = 1; k < n; k++) sum += f(a + k * h) * (k % 2 ? 4 : 2);
    return s * sum * h / 3;
  }
  function limit(f, a) {
    const hs = [1e-4, 1e-5, 1e-6];
    const l = f(a - hs[2]), r = f(a + hs[2]);
    if (!isFinite(l) || !isFinite(r) || Math.abs(l - r) > 1e-3 * Math.max(1, Math.abs(l))) return { left: l, right: r, exists: false };
    return { left: l, right: r, exists: true, value: (l + r) / 2 };
  }

  // ---- Algebra ----
  function solveQuadratic(a, b, c) {
    if (a === 0) return b === 0 ? [] : [{ re: -c / b, im: 0 }];
    const d = b * b - 4 * a * c;
    if (d >= 0) { const s = Math.sqrt(d); return [{ re: (-b + s) / (2 * a), im: 0 }, { re: (-b - s) / (2 * a), im: 0 }]; }
    const s = Math.sqrt(-d) / (2 * a);
    return [{ re: -b / (2 * a), im: s }, { re: -b / (2 * a), im: -s }];
  }
  function findRoots(f, lo, hi, steps = 2000) {
    const roots = [], h = (hi - lo) / steps;
    let px = lo, py = f(lo);
    for (let k = 1; k <= steps; k++) {
      const x = lo + k * h, y = f(x);
      if (isFinite(py) && isFinite(y) && py * y <= 0 && !(py === 0 && y === 0)) {
        let a = px, b = x, fa = py;
        for (let j = 0; j < 80; j++) {
          const m = (a + b) / 2, fm = f(m);
          if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
        }
        const r = (a + b) / 2;
        if (Math.abs(f(r)) < 1e-6 && !roots.some(q => Math.abs(q - r) < 1e-6)) roots.push(r);
      }
      px = x; py = y;
    }
    return roots;
  }

  // ---- Bases / binary (BigInt) ----
  const DIGITS = '0123456789abcdef';
  function parseBase(str, base) {
    str = String(str).trim().toLowerCase().replace(/^0[xob]/, '');
    let neg = false;
    if (str[0] === '-') { neg = true; str = str.slice(1); }
    if (!str) throw new Error('Empty value');
    let r = 0n; const B = BigInt(base);
    for (const ch of str) {
      const d = DIGITS.indexOf(ch);
      if (d < 0 || d >= base) throw new Error("Invalid digit '" + ch + "' for base " + base);
      r = r * B + BigInt(d);
    }
    return neg ? -r : r;
  }
  const toBase = (n, base) => n.toString(base).toUpperCase();
  function convertAll(str, base) {
    const n = parseBase(str, base);
    return { binary: toBase(n, 2), octal: toBase(n, 8), decimal: toBase(n, 10), hex: toBase(n, 16) };
  }
  function binaryOp(a, op, b) {
    const x = parseBase(a, 2), y = b === undefined || b === '' ? 0n : parseBase(b, 2);
    let r;
    switch (op) {
      case '+': r = x + y; break;
      case '-': r = x - y; break;
      case '*': r = x * y; break;
      case '/': if (y === 0n) throw new Error('Division by zero'); r = x / y; break;
      case '%': if (y === 0n) throw new Error('Division by zero'); r = x % y; break;
      case '&': r = x & y; break;
      case '|': r = x | y; break;
      case '^': r = x ^ y; break;
      case '<<': if (y < 0n) throw new Error('Negative shift'); r = x << y; break;
      case '>>': if (y < 0n) throw new Error('Negative shift'); r = x >> y; break;
      case '~': r = ~x; break;
      default: throw new Error('Unknown operation');
    }
    return r;
  }

  const api = { compile, evaluate, derivative, secondDerivative, integrate, limit,
    solveQuadratic, findRoots, parseBase, toBase, convertAll, binaryOp };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Calc = api;
})(typeof window !== 'undefined' ? window : globalThis);
