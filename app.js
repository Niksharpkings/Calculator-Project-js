(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const fmt = n => (typeof n === 'number' ? String(+n.toPrecision(12)) : String(n));
  const show = (id, fn) => {
    const o = $(id);
    try { o.className = 'out'; o.textContent = fn(); }
    catch (e) { o.className = 'out err'; o.textContent = 'Error: ' + e.message; }
  };
  const num = id => { const v = Calc.evaluate($(id).value); if (!isFinite(v)) throw new Error('Invalid number in ' + id); return v; };

  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#tabs button, .panel').forEach(e => e.classList.remove('active'));
    b.classList.add('active'); $(b.dataset.tab).classList.add('active');
    if (b.dataset.tab === 'algebra') draw();
  });

  // Algebra
  $('evalBtn').onclick = () => show('algOut', () => fmt(Calc.evaluate($('expr').value, num('xval'))));
  $('solveBtn').onclick = () => show('algOut', () => {
    const f = Calc.compile($('expr').value), r = Calc.findRoots(f, view.x0, view.x0 + view.w);
    return r.length ? 'Roots: ' + r.map(fmt).join(', ') : 'No roots found in the visible range';
  });
  $('quadBtn').onclick = () => show('quadOut', () =>
    Calc.solveQuadratic(num('qa'), num('qb'), num('qc')).map((r, i) =>
      'x' + (i + 1) + ' = ' + fmt(r.re) + (r.im ? (r.im > 0 ? ' + ' : ' - ') + fmt(Math.abs(r.im)) + 'i' : '')).join('\n') || 'No solution');

  // Calculus
  $('derBtn').onclick = () => show('calcOut', () => "f'(" + $('cx').value + ') ≈ ' + fmt(Calc.derivative(Calc.compile($('cf').value), num('cx'))));
  $('der2Btn').onclick = () => show('calcOut', () => "f''(" + $('cx').value + ') ≈ ' + fmt(Calc.secondDerivative(Calc.compile($('cf').value), num('cx'))));
  $('intBtn').onclick = () => show('calcOut', () => '∫ f dx from ' + $('ca').value + ' to ' + $('cb').value + ' ≈ ' + fmt(Calc.integrate(Calc.compile($('cf').value), num('ca'), num('cb'))));
  $('limBtn').onclick = () => show('calcOut', () => {
    const r = Calc.limit(Calc.compile($('cf').value), num('ca'));
    return r.exists ? 'lim x→' + $('ca').value + ' f(x) ≈ ' + fmt(r.value) : 'Limit does not exist (left ≈ ' + fmt(r.left) + ', right ≈ ' + fmt(r.right) + ')';
  });

  // Binary
  document.querySelectorAll('#binary [data-op]').forEach(b => b.onclick = () => show('binOut', () => {
    const r = Calc.binaryOp($('ba').value, b.dataset.op, $('bb').value);
    return 'Binary:  ' + Calc.toBase(r, 2) + '\nDecimal: ' + r + '\nOctal:   ' + Calc.toBase(r, 8) + '\nHex:     ' + Calc.toBase(r, 16);
  }));

  // Converter
  $('convBtn').onclick = () => show('convOut', () => {
    const r = Calc.convertAll($('cv').value, +$('cbase').value);
    return 'Binary:      ' + r.binary + '\nOctal:       ' + r.octal + '\nDecimal:     ' + r.decimal + '\nHexadecimal: ' + r.hex;
  });

  // Graph
  const cv = $('graph'), ctx = cv.getContext('2d');
  const COLORS = ['#e6194b', '#3cb44b', '#4363d8'];
  const defView = () => ({ x0: -10, w: 20, y0: -6, h: 12 });
  let view = defView();
  const sx = x => (x - view.x0) / view.w * cv.width;
  const sy = y => cv.height - (y - view.y0) / view.h * cv.height;
  const step = span => { const p = Math.pow(10, Math.floor(Math.log10(span / 8))), r = span / 8 / p; return p * (r < 2 ? 1 : r < 5 ? 2 : 5); };

  function draw() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.font = '11px sans-serif'; ctx.lineWidth = 1;
    const gx = step(view.w), gy = step(view.h);
    ctx.strokeStyle = '#e3e3e3'; ctx.fillStyle = '#666';
    for (let x = Math.ceil(view.x0 / gx) * gx; x <= view.x0 + view.w; x += gx) {
      ctx.beginPath(); ctx.moveTo(sx(x), 0); ctx.lineTo(sx(x), cv.height); ctx.stroke(); ctx.fillText(fmt(x), sx(x) + 2, Math.min(cv.height - 3, Math.max(11, sy(0) + 12)));
    }
    for (let y = Math.ceil(view.y0 / gy) * gy; y <= view.y0 + view.h; y += gy) {
      ctx.beginPath(); ctx.moveTo(0, sy(y)); ctx.lineTo(cv.width, sy(y)); ctx.stroke(); ctx.fillText(fmt(y), Math.max(2, Math.min(cv.width - 30, sx(0) + 3)), sy(y) - 2);
    }
    ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx(0), 0); ctx.lineTo(sx(0), cv.height); ctx.moveTo(0, sy(0)); ctx.lineTo(cv.width, sy(0)); ctx.stroke();
    const msgs = [];
    ['f1', 'f2', 'f3'].forEach((id, k) => {
      const src = $(id).value.trim(); if (!src) return;
      let f; try { f = Calc.compile(src); } catch (e) { msgs.push(id + ': ' + e.message); return; }
      ctx.strokeStyle = COLORS[k]; ctx.lineWidth = 2; ctx.beginPath();
      let pen = false, prev = null;
      for (let px = 0; px <= cv.width; px++) {
        const y = f(view.x0 + px / cv.width * view.w);
        if (!isFinite(y) || Math.abs(sy(y)) > 1e5 || (prev !== null && Math.abs(sy(y) - prev) > cv.height * 2)) { pen = false; prev = isFinite(y) ? sy(y) : null; continue; }
        pen ? ctx.lineTo(px, sy(y)) : ctx.moveTo(px, sy(y)); pen = true; prev = sy(y);
      }
      ctx.stroke();
    });
    $('graphOut').className = 'out err'; $('graphOut').textContent = msgs.join('\n');
  }
  $('plotBtn').onclick = draw;
  $('resetBtn').onclick = () => { view = defView(); draw(); };
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  let drag = null;
  cv.onpointerdown = e => { drag = pos(e); cv.setPointerCapture(e.pointerId); };
  cv.onpointerup = () => { drag = null; };
  cv.onpointermove = e => {
    const [u, v] = pos(e);
    $('coords').textContent = 'x=' + fmt(view.x0 + u * view.w) + ', y=' + fmt(view.y0 + (1 - v) * view.h);
    if (drag) { view.x0 -= (u - drag[0]) * view.w; view.y0 += (v - drag[1]) * view.h; drag = [u, v]; draw(); }
  };
  cv.onwheel = e => {
    e.preventDefault();
    const [u, v] = pos(e), k = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const mx = view.x0 + u * view.w, my = view.y0 + (1 - v) * view.h;
    view.w *= k; view.h *= k; view.x0 = mx - u * view.w; view.y0 = my - (1 - v) * view.h; draw();
  };
  draw();
})();
