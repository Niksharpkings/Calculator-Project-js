'use strict';

const $ = (id) => document.getElementById(id);
const number = (id) => {
  const value = Number($(id).value);
  if (!Number.isFinite(value)) throw new Error('Enter a valid finite number.');
  return value;
};
const format = (value, digits = 10) => {
  if (typeof value === 'bigint') return value.toString();
  if (!Number.isFinite(value)) return String(value);
  if (Object.is(value, -0)) value = 0;
  return Number(value.toPrecision(digits)).toString();
};
const show = (id, value) => { $(id).textContent = String(value); };
const report = (id, fn) => {
  try {
    const result = fn();
    if (result !== undefined) show(id, result);
  }
  catch (error) { show(id, `Error: ${error.message}`); }
};

function tokenize(source) {
  const tokens = [];
  const pattern = /\s*(?:(\d+(?:\.\d*)?|\.\d+)(?:([eE][+-]?\d+))?|([A-Za-z]+)|(.))/gy;
  let position = 0;
  while (position < source.length) {
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) throw new Error(`Unexpected input near "${source.slice(position, position + 12)}".`);
    position = pattern.lastIndex;
    if (match[1]) tokens.push({ type: 'number', value: Number(match[1] + (match[2] || '')) });
    else if (match[3]) tokens.push({ type: 'name', value: match[3].toLowerCase() });
    else if ('+-*/%^(),!'.includes(match[4])) tokens.push({ type: match[4], value: match[4] });
    else throw new Error(`Unsupported character "${match[4]}".`);
  }
  return tokens;
}

function evaluateExpression(source, variables = {}, angleMode = 'rad') {
  const tokens = tokenize(source);
  let cursor = 0;
  const peek = () => tokens[cursor];
  const take = (type) => {
    if (!peek() || peek().type !== type) return false;
    cursor += 1;
    return true;
  };
  const expect = (type) => {
    if (!take(type)) throw new Error(`Expected "${type}".`);
  };
  const toRadians = (value) => angleMode === 'deg' ? value * Math.PI / 180 : value;
  const functions = {
    sin: (x) => Math.sin(toRadians(x)),
    cos: (x) => Math.cos(toRadians(x)),
    tan: (x) => Math.tan(toRadians(x)),
    asin: (x) => angleMode === 'deg' ? Math.asin(x) * 180 / Math.PI : Math.asin(x),
    acos: (x) => angleMode === 'deg' ? Math.acos(x) * 180 / Math.PI : Math.acos(x),
    atan: (x) => angleMode === 'deg' ? Math.atan(x) * 180 / Math.PI : Math.atan(x),
    sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, ln: Math.log,
    log: Math.log10, exp: Math.exp, floor: Math.floor, ceil: Math.ceil,
    round: Math.round, sign: Math.sign, min: Math.min, max: Math.max,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
  };
  function primary() {
    const token = peek();
    if (take('number')) return token.value;
    if (take('(')) {
      const result = sum();
      expect(')');
      return result;
    }
    if (token?.type === 'name') {
      cursor += 1;
      if (take('(')) {
        const args = [];
        if (!take(')')) {
          do { args.push(sum()); } while (take(','));
          expect(')');
        }
        const fn = functions[token.value];
        if (!fn) throw new Error(`Unknown function "${token.value}".`);
        if (!args.length || ((token.value !== 'min' && token.value !== 'max') && args.length !== 1)) {
          throw new Error(`Invalid number of arguments for ${token.value}().`);
        }
        return fn(...args);
      }
      if (token.value === 'pi') return Math.PI;
      if (token.value === 'e') return Math.E;
      if (Object.hasOwn(variables, token.value)) return variables[token.value];
      throw new Error(`Unknown value "${token.value}".`);
    }
    throw new Error('Expected a number, constant, or parenthesized expression.');
  }
  function factorial(value) {
    if (!Number.isInteger(value) || value < 0 || value > 170) throw new Error('Factorial requires an integer from 0 to 170.');
    let result = 1;
    for (let i = 2; i <= value; i += 1) result *= i;
    return result;
  }
  function power() {
    let value = primary();
    while (take('!')) value = factorial(value);
    if (take('^')) value = value ** unary();
    return value;
  }
  function unary() {
    if (take('+')) return unary();
    if (take('-')) return -unary();
    return power();
  }
  function product() {
    let value = unary();
    while (peek() && ['*', '/', '%'].includes(peek().type)) {
      const operator = tokens[cursor++].type;
      const right = unary();
      if ((operator === '/' || operator === '%') && right === 0) throw new Error('Division by zero.');
      if (operator === '*') value *= right;
      else if (operator === '/') value /= right;
      else value %= right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (peek() && ['+', '-'].includes(peek().type)) {
      const operator = tokens[cursor++].type;
      const right = product();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }
  const result = sum();
  if (cursor !== tokens.length) throw new Error('Unexpected extra input.');
  if (!Number.isFinite(result)) throw new Error('The expression does not have a finite real result.');
  return result;
}

const angleMode = () => $('angle-mode').value;
const expr = () => $('expression').value.trim();
const evaluateAt = (source, x, variables = {}) => evaluateExpression(source, { x, ...variables }, angleMode());

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item === button));
    document.querySelectorAll('.panel').forEach((panel) => panel.classList.toggle('active', panel.id === `panel-${button.dataset.panel}`));
    $('current-tool').textContent = button.textContent.trim();
    if (button.dataset.panel === 'graph') requestAnimationFrame(plotFunction);
    if (button.dataset.panel === 'signals' && $('signal-result').textContent) requestAnimationFrame(analyzeSignal);
  });
});

$('calculate-expression').addEventListener('click', () => report('expression-result', () => format(evaluateExpression(expr(), {}, angleMode()))));
$('expression').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') $('calculate-expression').click();
});
$('clear-expression').addEventListener('click', () => {
  $('expression').value = '';
  show('expression-result', '—');
  $('expression').focus();
});
document.querySelectorAll('[data-insert]').forEach((button) => button.addEventListener('click', () => {
  const input = $('expression');
  const start = input.selectionStart;
  const end = input.selectionEnd;
  input.setRangeText(button.dataset.insert, start, end, 'end');
  input.focus();
}));

$('differentiate').addEventListener('click', () => report('calculus-result', () => {
  const source = expr();
  const x = number('calc-x');
  const h = Math.max(1e-5, Math.abs(x) * 1e-5);
  const derivative = (evaluateAt(source, x + h) - evaluateAt(source, x - h)) / (2 * h);
  return `f'(${format(x)}) ≈ ${format(derivative)} (central difference)`;
}));
$('integrate').addEventListener('click', () => report('calculus-result', () => {
  const source = expr();
  const a = number('calc-a');
  const b = number('calc-b');
  const n = 1000;
  const h = (b - a) / n;
  let total = evaluateAt(source, a) + evaluateAt(source, b);
  for (let i = 1; i < n; i += 1) total += (i % 2 ? 4 : 2) * evaluateAt(source, a + i * h);
  return `∫[${format(a)}, ${format(b)}] f(x) dx ≈ ${format(total * h / 3)} (Simpson, n=${n})`;
}));
$('solve-root').addEventListener('click', () => report('calculus-result', () => {
  const source = expr();
  let left = number('root-min');
  let right = number('root-max');
  if (left >= right) throw new Error('Root search minimum must be less than maximum.');
  const steps = 400;
  let a = left;
  let fa = evaluateAt(source, a);
  let bracket = null;
  for (let i = 1; i <= steps; i += 1) {
    const b = left + (right - left) * i / steps;
    const fb = evaluateAt(source, b);
    if (fa === 0 || fb === 0 || fa * fb < 0) { bracket = [a, b, fa, fb]; break; }
    a = b;
    fa = fb;
  }
  if (!bracket) throw new Error('No sign-changing root found in this interval.');
  let [lo, hi, flo] = bracket;
  for (let i = 0; i < 80; i += 1) {
    const mid = (lo + hi) / 2;
    const fm = evaluateAt(source, mid);
    if (Math.abs(fm) < 1e-12) { lo = mid; hi = mid; break; }
    if (flo * fm <= 0) hi = mid;
    else { lo = mid; flo = fm; }
  }
  return `Root x ≈ ${format((lo + hi) / 2)}`;
}));
$('solve-polynomial').addEventListener('click', () => report('polynomial-result', () => {
  const a = number('algebra-a');
  const b = number('algebra-b');
  const c = number('algebra-c');
  if (a === 0) {
    if (b === 0) return c === 0 ? 'Every real number is a solution.' : 'No solution.';
    return `x = ${format(-c / b)}`;
  }
  const discriminant = b * b - 4 * a * c;
  const denominator = 2 * a;
  if (discriminant >= 0) {
    const root = Math.sqrt(discriminant);
    const q = -.5 * (b + Math.sign(b || 1) * root);
    const x1 = q / a;
    const x2 = q === 0 ? -b / denominator : c / q;
    return `Discriminant = ${format(discriminant)}\nx₁ = ${format(x1)}\nx₂ = ${format(x2)}`;
  }
  const real = -b / denominator;
  const imaginary = Math.sqrt(-discriminant) / Math.abs(denominator);
  return `Discriminant = ${format(discriminant)}\nx₁ = ${format(real)} + ${format(imaginary)}i\nx₂ = ${format(real)} − ${format(imaginary)}i`;
}));
$('solve-linear-system').addEventListener('click', () => report('linear-system-result', () => {
  const a1 = number('linear-a1'), b1 = number('linear-b1'), c1 = number('linear-c1');
  const a2 = number('linear-a2'), b2 = number('linear-b2'), c2 = number('linear-c2');
  const determinant = a1 * b2 - a2 * b1;
  if (Math.abs(determinant) < 1e-12) {
    const consistent = Math.abs(a1 * c2 - a2 * c1) < 1e-12 && Math.abs(b1 * c2 - b2 * c1) < 1e-12;
    return consistent ? 'The equations are dependent; infinitely many solutions.' : 'The equations are inconsistent; no solution.';
  }
  const x = (c1 * b2 - c2 * b1) / determinant;
  const y = (a1 * c2 - a2 * c1) / determinant;
  return `x = ${format(x)}\ny = ${format(y)}`;
}));

function drawAxes(context, width, height, xMin, xMax, yMin, yMax) {
  const mapX = (x) => (x - xMin) / (xMax - xMin) * width;
  const mapY = (y) => height - (y - yMin) / (yMax - yMin) * height;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#10141c';
  context.fillRect(0, 0, width, height);
  const step = (max) => {
    const raw = max / 7;
    const magnitude = 10 ** Math.floor(Math.log10(Math.max(raw, 1e-10)));
    const ratio = raw / magnitude;
    return (ratio < 2 ? 1 : ratio < 5 ? 2 : 5) * magnitude;
  };
  context.lineWidth = 1;
  context.strokeStyle = '#242c38';
  context.fillStyle = '#727d8f';
  context.font = '10px monospace';
  const xStep = step(xMax - xMin);
  const yStep = step(yMax - yMin);
  for (let x = Math.ceil(xMin / xStep) * xStep; x <= xMax; x += xStep) {
    const px = mapX(x);
    context.beginPath(); context.moveTo(px, 0); context.lineTo(px, height); context.stroke();
    context.fillText(format(x, 3), px + 3, Math.max(12, Math.min(height - 4, mapY(0) + 13)));
  }
  for (let y = Math.ceil(yMin / yStep) * yStep; y <= yMax; y += yStep) {
    const py = mapY(y);
    context.beginPath(); context.moveTo(0, py); context.lineTo(width, py); context.stroke();
    if (Math.abs(y) > yStep / 100) context.fillText(format(y, 3), Math.max(3, mapX(0) + 4), py - 3);
  }
  context.strokeStyle = '#596273';
  context.beginPath();
  if (xMin <= 0 && xMax >= 0) { context.moveTo(mapX(0), 0); context.lineTo(mapX(0), height); }
  if (yMin <= 0 && yMax >= 0) { context.moveTo(0, mapY(0)); context.lineTo(width, mapY(0)); }
  context.stroke();
  return { mapX, mapY };
}
function plotFunction() {
  report('graph-status', () => {
    const canvas = $('graph-canvas');
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) throw new Error('Open the plotter panel before plotting.');
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const context = canvas.getContext('2d');
    context.scale(ratio, ratio);
    const width = rect.width;
    const height = rect.height;
    const xMin = number('graph-min');
    const xMax = number('graph-max');
    if (xMin >= xMax) throw new Error('X min must be less than X max.');
    const source = $('graph-expression').value.trim();
    const samples = Math.min(1400, Math.ceil(width * 2));
    const values = [];
    for (let i = 0; i <= samples; i += 1) {
      const x = xMin + (xMax - xMin) * i / samples;
      try { values.push(evaluateAt(source, x)); } catch { values.push(NaN); }
    }
    const finite = values.filter(Number.isFinite);
    if (!finite.length) throw new Error('Expression has no real values in this range.');
    finite.sort((a, b) => a - b);
    let yMin = finite[Math.floor(finite.length * .03)];
    let yMax = finite[Math.floor(finite.length * .97)];
    if (Math.abs(yMax - yMin) < 1e-8) { yMin -= 1; yMax += 1; }
    const padding = (yMax - yMin) * .12;
    yMin -= padding; yMax += padding;
    const { mapX, mapY } = drawAxes(context, width, height, xMin, xMax, yMin, yMax);
    context.strokeStyle = '#c1fa72';
    context.lineWidth = 2;
    context.beginPath();
    let started = false;
    let previousY;
    values.forEach((y, i) => {
      if (!Number.isFinite(y) || y < yMin - (yMax - yMin) || y > yMax + (yMax - yMin)) { started = false; return; }
      const px = mapX(xMin + (xMax - xMin) * i / samples);
      const py = mapY(y);
      if (!started || Math.abs(py - previousY) > height * 1.5) context.moveTo(px, py);
      else context.lineTo(px, py);
      started = true;
      previousY = py;
    });
    context.stroke();
    return `Plotted ${source} over [${format(xMin)}, ${format(xMax)}].`;
  });
}
$('plot-function').addEventListener('click', plotFunction);
window.addEventListener('resize', () => {
  if ($('panel-graph').classList.contains('active')) plotFunction();
});

function parseInteger(text, radix) {
  const raw = text.trim();
  const negative = raw.startsWith('-');
  let normalized = raw.replace(/^[+-]/, '');
  const prefix = normalized.match(/^0([xob])/i)?.[1]?.toLowerCase();
  const prefixRadix = { b: 2, o: 8, x: 16 }[prefix];
  if (prefixRadix && prefixRadix !== radix) throw new Error(`The value prefix does not match input base ${radix}.`);
  if (prefixRadix) normalized = normalized.slice(2);
  if (!normalized || !/^[0-9a-f]+$/i.test(normalized)) throw new Error('Enter a valid integer for the selected base.');
  const digits = normalized;
  if ([...digits.toLowerCase()].some((digit) => parseInt(digit, 36) >= radix)) throw new Error(`Digits must be valid in base ${radix}.`);
  const magnitude = [...digits.toLowerCase()].reduce((value, digit) => value * BigInt(radix) + BigInt(parseInt(digit, 36)), 0n);
  return negative ? -magnitude : magnitude;
}
function baseString(value, radix) {
  const digits = value.toString(radix).toUpperCase();
  return radix === 2 ? `0b${digits}` : radix === 8 ? `0o${digits}` : radix === 16 ? `0x${digits}` : digits;
}
$('convert-base').addEventListener('click', () => report('base-results', () => {
  const radix = Number($('input-base').value);
  const value = parseInteger($('base-value').value, radix);
  $('base-results').innerHTML = [2, 8, 10, 16].map((base) =>
    `<div class="base-row"><span>Base ${base}</span><span>${baseString(value, base)}</span></div>`).join('');
  return undefined;
}));
document.querySelectorAll('.bit-op').forEach((button) => button.addEventListener('click', () => report('bit-result', () => {
  const width = Number($('bit-width').value);
  const value = parseInteger($('base-value').value, Number($('input-base').value));
  const mask = (1n << BigInt(width)) - 1n;
  if (value < 0 || value > mask) throw new Error(`Value must fit in an unsigned ${width}-bit word.`);
  const second = BigInt($('bit-operand').value);
  if (second < 0n || second > mask) throw new Error(`Operand must fit in an unsigned ${width}-bit word.`);
  let result;
  switch (button.dataset.op) {
    case 'and': result = value & second; break;
    case 'or': result = value | second; break;
    case 'xor': result = value ^ second; break;
    case 'not': result = (~value) & mask; break;
    case 'add': result = (value + second) & mask; break;
    case 'subtract': result = (value - second) & mask; break;
    default: throw new Error('Unknown bit operation.');
  }
  return `${width}-bit result: ${result}  |  ${baseString(result, 2)}  |  ${baseString(result, 16)}`;
})));
$('encode-value').addEventListener('click', () => report('code-result', () => {
  const value = number('code-value');
  if (!Number.isInteger(value) || value < 0) throw new Error('Enter a non-negative integer.');
  switch ($('code-type').value) {
    case 'gray': return `Gray code: ${(BigInt(value) ^ (BigInt(value) >> 1n)).toString(2)}`;
    case 'bcd': return `BCD: ${String(value).split('').map((digit) => Number(digit).toString(2).padStart(4, '0')).join(' ')}`;
    case 'excess3': return `Excess-3: ${String(value).split('').map((digit) => (Number(digit) + 3).toString(2).padStart(4, '0')).join(' ')}`;
    case 'complement': {
      const width = Number($('bit-width').value);
      if (BigInt(value) >= (1n << BigInt(width))) throw new Error(`Value does not fit in ${width} bits.`);
      const binary = BigInt(value).toString(2).padStart(width, '0');
      return `${width}-bit one's complement: ${[...binary].map((digit) => digit === '0' ? '1' : '0').join('')}\n${width}-bit two's complement: ${((~BigInt(value) + 1n) & ((1n << BigInt(width)) - 1n)).toString(2).padStart(width, '0')}`;
    }
    default: throw new Error('Unknown encoding.');
  }
}));
function inspectText(text) {
  const encoder = new TextEncoder();
  const points = [...text].map((char) => char.codePointAt(0));
  const codePoints = points.map((point) => `U+${point.toString(16).toUpperCase().padStart(4, '0')}`);
  const bytes = (values) => Array.from(values, (value) => value.toString(16).toUpperCase().padStart(2, '0')).join(' ');
  const utf32 = (littleEndian) => bytes(points.flatMap((point) => {
    const word = [point >>> 24, (point >>> 16) & 255, (point >>> 8) & 255, point & 255];
    return littleEndian ? word.reverse() : word;
  }));
  const ascii = points.map((point) => point <= 127 ? String.fromCodePoint(point) : '?').join('');
  return `Code points: ${codePoints.join(' · ') || '(empty)'}\nASCII (non-ASCII → ?): ${ascii || '(empty)'}\nUTF-8 bytes: ${bytes(encoder.encode(text)) || '(empty)'}\nUTF-16 code units: ${Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0')).join(' ') || '(empty)'}\nUTF-32BE bytes: ${utf32(false) || '(empty)'}\nUTF-32LE bytes: ${utf32(true) || '(empty)'}`;
}
$('inspect-text').addEventListener('click', () => show('text-result', inspectText($('text-value').value)));
$('inspect-unicode').addEventListener('click', () => show('unicode-result', inspectText($('unicode-input').value)));

$('analyze-data').addEventListener('click', () => {
  try {
  const values = $('dataset').value.split(/[\s,;]+/).filter(Boolean).map(Number);
  if (!values.length || values.some((value) => !Number.isFinite(value))) throw new Error('Enter one or more valid numbers.');
  values.sort((a, b) => a - b);
  const n = values.length;
  const mean = values.reduce((sum, value) => sum + value, 0) / n;
  const medianOf = (array) => array.length % 2 ? array[(array.length - 1) / 2] : (array[array.length / 2 - 1] + array[array.length / 2]) / 2;
  const freq = new Map();
  values.forEach((value) => freq.set(value, (freq.get(value) || 0) + 1));
  const maxFrequency = Math.max(...freq.values());
  const modes = [...freq].filter(([, count]) => count === maxFrequency).map(([value]) => value);
  const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n;
  const lower = values.slice(0, Math.floor(n / 2));
  const upper = values.slice(Math.ceil(n / 2));
  const metrics = [
    ['Count', n], ['Mean', format(mean)], ['Median', format(medianOf(values))],
    ['Mode', maxFrequency === 1 ? 'none' : modes.map((value) => format(value)).join(', ')],
    ['Min / max', `${format(values[0])} / ${format(values[n - 1])}`],
    ['Range', format(values[n - 1] - values[0])],
    ['Q1 / Q3', `${format(medianOf(lower.length ? lower : values))} / ${format(medianOf(upper.length ? upper : values))}`],
    ['Variance (pop.)', format(variance)], ['Std. dev. (pop.)', format(Math.sqrt(variance))],
  ];
  $('stats-output').innerHTML = metrics.map(([label, value]) => `<div class="stat-tile"><span>${label}</span><strong>${value}</strong></div>`).join('');
  } catch (error) {
    $('stats-output').innerHTML = `<div class="inline-result">Error: ${error.message}</div>`;
  }
});
$('analyze-vectors').addEventListener('click', () => report('vector-result', () => {
  const parseVector = (id) => $(id).value.split(/[,\s;]+/).filter(Boolean).map(Number);
  const a = parseVector('vector-a');
  const b = parseVector('vector-b');
  if (!a.length || a.length !== b.length || a.length > 1000 || [...a, ...b].some((value) => !Number.isFinite(value))) {
    throw new Error('Enter two equal-length finite numeric vectors (1-1000 values each).');
  }
  const dot = a.reduce((sum, value, i) => sum + value * b[i], 0);
  const normA = Math.hypot(...a);
  const normB = Math.hypot(...b);
  const distance = Math.hypot(...a.map((value, i) => value - b[i]));
  const max = Math.max(...a);
  const exponents = a.map((value) => Math.exp(value - max));
  const sum = exponents.reduce((total, value) => total + value, 0);
  const softmax = exponents.map((value) => format(value / sum, 5));
  return `Dot product = ${format(dot)}\nEuclidean distance = ${format(distance)}\nCosine similarity = ${normA && normB ? format(dot / normA / normB) : 'undefined for a zero vector'}\nSoftmax(A) = [${softmax.join(', ')}]`;
}));
function factorialBigInt(n) {
  if (!Number.isInteger(n) || n < 0 || n > 10000) throw new Error('n must be an integer from 0 to 10,000.');
  let result = 1n;
  for (let i = 2n; i <= BigInt(n); i += 1n) result *= i;
  return result;
}
function combination(n, r) {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n || n > 10000) throw new Error('Require integers 0 ≤ r ≤ n ≤ 10,000.');
  r = Math.min(r, n - r);
  let result = 1n;
  for (let i = 1; i <= r; i += 1) result = result * BigInt(n - r + i) / BigInt(i);
  return result;
}
$('calculate-probability').addEventListener('click', () => report('probability-result', () => {
  const n = number('prob-n');
  const k = number('prob-r');
  const p = number('prob-p');
  const ways = combination(n, k);
  if (p < 0 || p > 1) throw new Error('p must be between 0 and 1.');
  let probability;
  if (p === 0) probability = k === 0 ? 1 : 0;
  else if (p === 1) probability = k === n ? 1 : 0;
  else {
    let logWays = 0;
    for (let i = 1; i <= Math.min(k, n - k); i += 1) logWays += Math.log(n - Math.min(k, n - k) + i) - Math.log(i);
    probability = Math.exp(logWays + k * Math.log(p) + (n - k) * Math.log1p(-p));
  }
  return `C(${n}, ${k}) = ${ways}\nP(X = ${k}) = ${format(probability, 8)}`;
}));

function parseMatrix(id) {
  const rows = $(id).value.trim().split(/\n+/).map((row) => row.trim().split(/[,\s]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some((row) => !row.length || row.some((value) => !Number.isFinite(value)))) throw new Error('Enter a non-empty numeric matrix.');
  if (rows.some((row) => row.length !== rows[0].length)) throw new Error('All matrix rows must have the same number of columns.');
  return rows;
}
const matrixShape = (matrix) => [matrix.length, matrix[0].length];
function determinant(matrix) {
  const n = matrix.length;
  if (n !== matrix[0].length) throw new Error('Determinant requires a square matrix.');
  const a = matrix.map((row) => row.slice());
  let det = 1;
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    if (Math.abs(a[pivot][col]) < 1e-12) return 0;
    if (pivot !== col) { [a[pivot], a[col]] = [a[col], a[pivot]]; det *= -1; }
    const value = a[col][col];
    det *= value;
    for (let row = col + 1; row < n; row += 1) {
      const scale = a[row][col] / value;
      for (let j = col + 1; j < n; j += 1) a[row][j] -= scale * a[col][j];
    }
  }
  return det;
}
function inverse(matrix) {
  const n = matrix.length;
  if (n !== matrix[0].length) throw new Error('Inverse requires a square matrix.');
  const a = matrix.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => i === j ? 1 : 0)]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    if (Math.abs(a[pivot][col]) < 1e-12) throw new Error('Matrix is singular and has no inverse.');
    [a[pivot], a[col]] = [a[col], a[pivot]];
    const divisor = a[col][col];
    a[col] = a[col].map((value) => value / divisor);
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row][col];
      a[row] = a[row].map((value, j) => value - factor * a[col][j]);
    }
  }
  return a.map((row) => row.slice(n));
}
const matrixText = (matrix) => matrix.map((row) => `[ ${row.map((value) => format(value, 7)).join(', ')} ]`).join('\n');
document.querySelectorAll('.matrix-op').forEach((button) => button.addEventListener('click', () => report('matrix-result', () => {
  const a = parseMatrix('matrix-a');
  const [rowsA, colsA] = matrixShape(a);
  let result;
  switch (button.dataset.op) {
    case 'transpose': result = a[0].map((_, col) => a.map((row) => row[col])); break;
    case 'determinant': return `det(A) = ${format(determinant(a))}`;
    case 'inverse': result = inverse(a); break;
    case 'add': {
      const b = parseMatrix('matrix-b');
      if (rowsA !== b.length || colsA !== b[0].length) throw new Error('A and B must have the same dimensions.');
      result = a.map((row, i) => row.map((value, j) => value + b[i][j]));
      break;
    }
    case 'multiply': {
      const b = parseMatrix('matrix-b');
      if (colsA !== b.length) throw new Error('Columns in A must match rows in B.');
      result = a.map((row) => b[0].map((_, j) => row.reduce((sum, value, k) => sum + value * b[k][j], 0)));
      break;
    }
    default: throw new Error('Unknown matrix operation.');
  }
  return matrixText(result);
})));
$('calculate-complex').addEventListener('click', () => report('complex-result', () => {
  const a = [number('complex-a-real'), number('complex-a-imag')];
  const b = [number('complex-b-real'), number('complex-b-imag')];
  let [re, im] = [0, 0];
  switch ($('complex-op').value) {
    case 'add': re = a[0] + b[0]; im = a[1] + b[1]; break;
    case 'subtract': re = a[0] - b[0]; im = a[1] - b[1]; break;
    case 'multiply': re = a[0] * b[0] - a[1] * b[1]; im = a[0] * b[1] + a[1] * b[0]; break;
    case 'divide': {
      const divisor = b[0] ** 2 + b[1] ** 2;
      if (divisor === 0) throw new Error('Cannot divide by zero.');
      re = (a[0] * b[0] + a[1] * b[1]) / divisor;
      im = (a[1] * b[0] - a[0] * b[1]) / divisor;
      break;
    }
  }
  return `${format(re)} ${im < 0 ? '−' : '+'} ${format(Math.abs(im))}i\n|z| = ${format(Math.hypot(re, im))}, arg(z) = ${format(Math.atan2(im, re))} rad`;
}));

const units = {
  length: { m: 1, km: 1000, cm: .01, mm: .001, mi: 1609.344, yd: .9144, ft: .3048, in: .0254 },
  mass: { kg: 1, g: .001, mg: 1e-6, lb: .45359237, oz: .028349523125 },
  time: { s: 1, min: 60, h: 3600, day: 86400 },
  volume: { L: 1, mL: .001, m3: 1000, galUS: 3.785411784, cupUS: .2365882365 },
  temperature: { C: 1, F: 1, K: 1 },
};
function fillUnits() {
  const entries = Object.keys(units[$('unit-category').value]);
  ['unit-from', 'unit-to'].forEach((id) => {
    const current = $(id).value;
    $(id).innerHTML = entries.map((unit) => `<option value="${unit}">${unit}</option>`).join('');
    if (entries.includes(current)) $(id).value = current;
  });
  if ($('unit-category').value === 'length') $('unit-to').value = 'ft';
  if ($('unit-category').value === 'mass') $('unit-to').value = 'lb';
  if ($('unit-category').value === 'temperature') $('unit-to').value = 'F';
  if ($('unit-category').value === 'volume') $('unit-to').value = 'galUS';
  if ($('unit-category').value === 'time') $('unit-to').value = 'min';
}
$('unit-category').addEventListener('change', fillUnits);
fillUnits();
$('convert-unit').addEventListener('click', () => report('unit-result', () => {
  const value = number('unit-value');
  const from = $('unit-from').value;
  const to = $('unit-to').value;
  const category = $('unit-category').value;
  let result;
  if (category === 'temperature') {
    const celsius = from === 'C' ? value : from === 'F' ? (value - 32) * 5 / 9 : value - 273.15;
    result = to === 'C' ? celsius : to === 'F' ? celsius * 9 / 5 + 32 : celsius + 273.15;
  } else result = value * units[category][from] / units[category][to];
  return `${format(value)} ${from} = ${format(result)} ${to}`;
}));
$('calculate-shape').addEventListener('click', () => report('shape-result', () => {
  const type = $('shape-type').value;
  const a = number('shape-a');
  const b = number('shape-b');
  const c = number('shape-c');
  if (a < 0 || b < 0 || c < 0) throw new Error('Dimensions cannot be negative.');
  if (type === 'circle') return `Area = ${format(Math.PI * a ** 2)}\nCircumference = ${format(2 * Math.PI * a)}`;
  if (type === 'rectangle') return `Area = ${format(a * b)}\nPerimeter = ${format(2 * (a + b))}`;
  if (type === 'triangle') {
    if (a + b <= c || a + c <= b || b + c <= a) throw new Error('The three side lengths do not form a triangle.');
    const s = (a + b + c) / 2;
    return `Area = ${format(Math.sqrt(s * (s - a) * (s - b) * (s - c)))} (Heron)\nPerimeter = ${format(a + b + c)}`;
  }
  if (type === 'sphere') return `Surface area = ${format(4 * Math.PI * a ** 2)}\nVolume = ${format(4 / 3 * Math.PI * a ** 3)}`;
  return `Lateral + base area = ${format(2 * Math.PI * a * (a + c))}\nVolume = ${format(Math.PI * a ** 2 * c)}`;
}));

$('calculate-growth').addEventListener('click', () => report('growth-result', () => {
  const principal = number('growth-principal');
  const rate = number('growth-rate') / 100;
  const years = number('growth-years');
  const frequency = Number($('growth-frequency').value);
  if (principal < 0 || years < 0 || 1 + rate / frequency <= 0) throw new Error('Use a non-negative principal and duration, and a valid rate.');
  const total = principal * (1 + rate / frequency) ** (frequency * years);
  return `Future value: ${total.toLocaleString(undefined, { style: 'currency', currency: 'USD' })}\nInterest earned: ${(total - principal).toLocaleString(undefined, { style: 'currency', currency: 'USD' })}`;
}));
$('calculate-loan').addEventListener('click', () => report('loan-result', () => {
  const principal = number('loan-principal');
  const annualRate = number('loan-rate') / 100;
  const years = number('loan-years');
  const frequency = Number($('loan-frequency').value);
  if (principal < 0 || annualRate < 0 || years <= 0) throw new Error('Principal and rate must be non-negative; term must be positive.');
  const periods = years * frequency;
  const rate = annualRate / frequency;
  const payment = rate === 0 ? principal / periods : principal * rate / (1 - (1 + rate) ** -periods);
  return `Payment: ${payment.toLocaleString(undefined, { style: 'currency', currency: 'USD' })} per period\nTotal paid: ${(payment * periods).toLocaleString(undefined, { style: 'currency', currency: 'USD' })}`;
}));

const parseSet = (id) => new Set($(id).value.split(/[,\s]+/).filter(Boolean).map(Number).map((value) => {
  if (!Number.isFinite(value)) throw new Error('Sets must contain numbers only.');
  return value;
}));
document.querySelectorAll('.set-op').forEach((button) => button.addEventListener('click', () => report('set-result', () => {
  const a = parseSet('set-a');
  const b = parseSet('set-b');
  let result;
  if (button.dataset.op === 'union') result = new Set([...a, ...b]);
  else if (button.dataset.op === 'intersection') result = new Set([...a].filter((item) => b.has(item)));
  else result = new Set([...a].filter((item) => !b.has(item)));
  return `{ ${[...result].sort((x, y) => x - y).join(', ')} }`;
})));
function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
}
function isPrime(value) {
  if (value < 2n) return false;
  if (value % 2n === 0n) return value === 2n;
  if (value > 1000000000000n) throw new Error('Primality testing is limited to integers up to 10^12.');
  for (let divisor = 3n; divisor * divisor <= value; divisor += 2n) if (value % divisor === 0n) return false;
  return true;
}
$('number-theory').addEventListener('click', () => report('number-result', () => {
  const a = BigInt($('gcd-a').value.trim());
  const b = BigInt($('gcd-b').value.trim());
  const divisor = gcd(a, b);
  const lcm = divisor === 0n ? 0n : (a / divisor) * b;
  return `gcd(${a}, ${b}) = ${divisor}\nlcm(${a}, ${b}) = ${lcm}\n${a} is ${isPrime(a) ? 'prime' : 'not prime'}; ${b} is ${isPrime(b) ? 'prime' : 'not prime'}`;
}));
function modularPower(base, exponent, modulus) {
  if (modulus <= 0n || exponent < 0n) throw new Error('Modulus must be positive and exponent non-negative.');
  let result = 1n % modulus;
  base = ((base % modulus) + modulus) % modulus;
  while (exponent > 0n) {
    if (exponent & 1n) result = result * base % modulus;
    exponent >>= 1n;
    base = base * base % modulus;
  }
  return result;
}
$('modular-power').addEventListener('click', () => report('mod-result', () =>
  `${$('mod-base').value}^${$('mod-exponent').value} mod ${$('mod-modulus').value} = ${modularPower(BigInt($('mod-base').value), BigInt($('mod-exponent').value), BigInt($('mod-modulus').value))}`));
$('evaluate-logic').addEventListener('click', () => {
  const p = $('logic-p').value === 'true';
  const q = $('logic-q').value === 'true';
  show('logic-result', `p ∧ q = ${p && q}\np ∨ q = ${p || q}\np ⊕ q = ${p !== q}\np → q = ${!p || q}\n¬p = ${!p}`);
});
$('truth-table').addEventListener('click', () => {
  const rows = [[true, true], [true, false], [false, true], [false, false]];
  const table = ['p q | p∧q p∨q p⊕q p→q', ...rows.map(([p, q]) =>
    `${p ? 'T' : 'F'} ${q ? 'T' : 'F'} |   ${p && q ? 'T' : 'F'}    ${p || q ? 'T' : 'F'}    ${p !== q ? 'T' : 'F'}    ${!p || q ? 'T' : 'F'}`)];
  show('truth-table-result', table.join('\n'));
});
$('analyze-game').addEventListener('click', () => report('game-result', () => {
  const r = number('payoff-r');
  const t = number('payoff-t');
  const s = number('payoff-s');
  const p = number('payoff-p');
  const bestResponse = (other) => other === 'C' ? (t > r ? 'D' : r > t ? 'C' : 'C or D') : (p > s ? 'D' : s > p ? 'C' : 'C or D');
  const equilibria = [];
  for (const [row, col] of [['C', 'C'], ['C', 'D'], ['D', 'C'], ['D', 'D']]) {
    const rowBest = bestResponse(col);
    const colBest = bestResponse(row);
    if (rowBest.includes(row) && colBest.includes(col)) equilibria.push(`(${row}, ${col})`);
  }
  return `Pure Nash equilibria: ${equilibria.join(', ') || 'none'}\n(C = cooperate, D = defect)`;
}));

$('solve-ode').addEventListener('click', () => report('ode-result', () => {
  const source = $('ode-function').value;
  let x = number('ode-x0');
  let y = number('ode-y0');
  const end = number('ode-end');
  if (x === end) return `y(${format(end)}) = ${format(y)}`;
  const steps = 1000;
  const h = (end - x) / steps;
  const f = (xx, yy) => evaluateExpression(source, { x: xx, y: yy }, 'rad');
  for (let i = 0; i < steps; i += 1) {
    const k1 = f(x, y);
    const k2 = f(x + h / 2, y + h * k1 / 2);
    const k3 = f(x + h / 2, y + h * k2 / 2);
    const k4 = f(x + h, y + h * k3);
    y += h * (k1 + 2 * k2 + 2 * k3 + k4) / 6;
    x += h;
    if (!Number.isFinite(y)) throw new Error('Solution diverged; try a shorter interval.');
  }
  return `y(${format(end)}) ≈ ${format(y)} (RK4, 1000 steps)`;
}));
$('optimize-function').addEventListener('click', () => report('optimization-result', () => {
  const source = $('opt-function').value;
  let left = number('opt-min');
  let right = number('opt-max');
  if (left >= right) throw new Error('Interval minimum must be less than maximum.');
  const ratio = (Math.sqrt(5) - 1) / 2;
  let c = right - ratio * (right - left);
  let d = left + ratio * (right - left);
  let fc = evaluateAt(source, c);
  let fd = evaluateAt(source, d);
  for (let i = 0; i < 120; i += 1) {
    if (fc < fd) { right = d; d = c; fd = fc; c = right - ratio * (right - left); fc = evaluateAt(source, c); }
    else { left = c; c = d; fc = fd; d = left + ratio * (right - left); fd = evaluateAt(source, d); }
  }
  const x = (left + right) / 2;
  return `Minimum near x = ${format(x)}\nf(x) ≈ ${format(evaluateAt(source, x))}`;
}));

function analyzeSignal() {
  report('signal-result', () => {
    const frequency = number('signal-frequency');
    const sampleRate = number('sample-rate');
    const count = number('sample-count');
    if (frequency < 0 || sampleRate <= 0 || !Number.isInteger(count) || count < 8 || count > 256) throw new Error('Frequency must be non-negative; sample rate positive; sample count 8-256.');
    const signalType = $('signal-type').value;
    const values = Array.from({ length: count }, (_, i) => {
      const phase = 2 * Math.PI * frequency * i / sampleRate;
      if (signalType === 'square') return Math.sin(phase) >= 0 ? 1 : -1;
      if (signalType === 'saw') return 2 * ((frequency * i / sampleRate) % 1) - 1;
      return Math.sin(phase);
    });
    const canvas = $('signal-canvas');
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    const context = canvas.getContext('2d');
    context.scale(ratio, ratio);
    const width = rect.width;
    const height = rect.height;
    drawAxes(context, width, height, 0, count - 1, -1.3, 1.3);
    context.strokeStyle = '#9ab8ff';
    context.lineWidth = 2;
    context.beginPath();
    values.forEach((value, i) => {
      const x = i / (count - 1) * width;
      const y = height - (value + 1.3) / 2.6 * height;
      if (i === 0) context.moveTo(x, y); else context.lineTo(x, y);
    });
    context.stroke();
    const bins = Math.floor(count / 2);
    let peak = 0;
    let peakMagnitude = 0;
    for (let k = 1; k <= bins; k += 1) {
      let re = 0, im = 0;
      for (let n = 0; n < count; n += 1) {
        const phase = 2 * Math.PI * k * n / count;
        re += values[n] * Math.cos(phase);
        im -= values[n] * Math.sin(phase);
      }
      const magnitude = 2 * Math.hypot(re, im) / count;
      if (magnitude > peakMagnitude) { peakMagnitude = magnitude; peak = k; }
    }
    return `Samples: ${count}; duration: ${format(count / sampleRate)} s\nLargest DFT bin: ${peak} (${format(peak * sampleRate / count)} Hz), magnitude ${format(peakMagnitude)}\nResolution: ${format(sampleRate / count)} Hz`;
  });
}
$('analyze-signal').addEventListener('click', analyzeSignal);
$('signal-canvas').addEventListener('click', () => {});
$('calculate-system').addEventListener('click', () => report('system-result', () => {
  const gain = number('system-gain');
  const tau = number('system-tau');
  const time = number('system-time');
  const step = number('system-step');
  if (tau <= 0 || time < 0) throw new Error('Time constant must be positive and time non-negative.');
  const response = gain * step * (1 - Math.exp(-time / tau));
  return `y(${format(time)} s) = ${format(response)}\nSteady-state value = ${format(gain * step)}\nAt 1τ, response reaches ${(100 * (1 - Math.exp(-1))).toFixed(1)}% of steady state.`;
}));

$('hash-text').addEventListener('click', async () => {
  try {
    if (!globalThis.crypto?.subtle) throw new Error('Web Crypto is unavailable. Open this page over HTTPS or localhost.');
    const bytes = new TextEncoder().encode($('hash-input').value);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    show('hash-result', [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join(''));
  } catch (error) {
    show('hash-result', `Error: ${error.message}`);
  }
});
const cryptoIterations = 210000;
const cryptoMaxBytes = 1024 * 1024;
const cryptoEncoder = new TextEncoder();
const bytesToHex = (bytes) => [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
const hexToBytes = (hex) => {
  if (!/^(?:[0-9a-f]{2})+$/i.test(hex)) throw new Error('Invalid encrypted package.');
  return Uint8Array.from(hex.match(/.{2}/g), (byte) => parseInt(byte, 16));
};
const base64UrlEncode = (bytes) => {
  let binary = '';
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};
const base64UrlDecode = (encoded) => {
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error('Invalid encrypted package.');
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - encoded.length % 4) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};
async function deriveEncryptionKey(password, salt, usage) {
  const material = await crypto.subtle.importKey('raw', cryptoEncoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: cryptoIterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  );
}
async function runPasswordCrypto(mode) {
  try {
    if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) throw new Error('Web Crypto is unavailable. Open this page over HTTPS or localhost.');
    const password = $('crypto-password').value;
    if (Array.from(password).length < 12) throw new Error('Use a passphrase of at least 12 characters.');
    const input = $('crypto-input').value;
    if (input.length > cryptoMaxBytes * 2) throw new Error('Input is too large (maximum 1 MB).');
    if (mode === 'encrypt') {
      const plaintext = cryptoEncoder.encode(input);
      if (plaintext.length > cryptoMaxBytes) throw new Error('Plaintext is too large (maximum 1 MB).');
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveEncryptionKey(password, salt, 'encrypt');
      const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext));
      const payload = {
        version: 1,
        algorithm: 'AES-256-GCM',
        kdf: 'PBKDF2-SHA-256',
        iterations: cryptoIterations,
        salt: bytesToHex(salt),
        iv: bytesToHex(iv),
        ciphertext: base64UrlEncode(ciphertext),
      };
      show('crypto-result', base64UrlEncode(cryptoEncoder.encode(JSON.stringify(payload))));
    } else {
      if (input.length > 2 * cryptoMaxBytes) throw new Error('Encrypted package is too large.');
      const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(input.trim())));
      if (payload.version !== 1 || payload.algorithm !== 'AES-256-GCM' ||
          payload.kdf !== 'PBKDF2-SHA-256' || payload.iterations !== cryptoIterations ||
          typeof payload.salt !== 'string' || payload.salt.length !== 32 ||
          typeof payload.iv !== 'string' || payload.iv.length !== 24 ||
          typeof payload.ciphertext !== 'string' || payload.ciphertext.length > 2 * cryptoMaxBytes + 64) {
        throw new Error('Unsupported or invalid encrypted package.');
      }
      const salt = hexToBytes(payload.salt);
      const iv = hexToBytes(payload.iv);
      const ciphertext = base64UrlDecode(payload.ciphertext);
      if (ciphertext.length < 16 || ciphertext.length > cryptoMaxBytes + 16) throw new Error('Invalid encrypted package size.');
      const key = await deriveEncryptionKey(password, salt, 'decrypt');
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
      show('crypto-result', new TextDecoder('utf-8', { fatal: true }).decode(plaintext));
    }
  } catch (error) {
    const message = mode === 'decrypt' && !(error instanceof TypeError) && !(error instanceof SyntaxError) &&
      !error.message.includes('Unsupported') && !error.message.includes('Invalid') &&
      !error.message.includes('Use a passphrase') && !error.message.includes('Web Crypto') &&
      !error.message.includes('too large')
      ? 'Decryption failed: wrong passphrase or package was corrupted.'
      : `Error: ${error.message}`;
    show('crypto-result', message);
  }
}
$('encrypt-text').addEventListener('click', () => runPasswordCrypto('encrypt'));
$('decrypt-text').addEventListener('click', () => runPasswordCrypto('decrypt'));

$('convert-base').click();
$('analyze-data').click();
$('calculate-probability').click();
$('calculate-shape').click();
$('convert-unit').click();
$('calculate-growth').click();
$('calculate-loan').click();
$('calculate-complex').click();
