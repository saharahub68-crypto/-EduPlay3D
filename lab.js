/* EduPlay 3D — lab toolkit: tabs, guided steps, quiz, data table + chart, and a small 3D canvas renderer (no library, works offline). */
(function () {
'use strict';
const L = EP.L, esc = EP.esc;
const Lab = window.Lab = {};
Lab.$ = id => document.getElementById(id);
Lab.num = (x, d = 2) => { if (!isFinite(x)) return '—'; let s = (Math.round(x * 10 ** d) / 10 ** d).toString(); return EP.lang === 'en' ? s : s.replace('.', ','); };
Lab.shuffle = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);

/* ---------- tabs ---------- */
Lab.tabs = function () {
  const bs = [...document.querySelectorAll('.tabs [data-tab]')];
  const show = k => { bs.forEach(b => b.setAttribute('aria-selected', b.dataset.tab === k)); document.querySelectorAll('.tab').forEach(t => t.hidden = t.id !== 'tab-' + k); dispatchEvent(new CustomEvent('lab:tab', { detail: k })); };
  bs.forEach(b => { b.setAttribute('role', 'tab'); b.onclick = () => show(b.dataset.tab); });
  show(bs[0].dataset.tab); return show;
};

/* ---------- guided steps ---------- */
Lab.steps = function (el, list) {
  const done = new Set();
  el.innerHTML = `<div class="pbar"><div style="width:0"></div></div><ol class="steps">${list.map((s, i) => `<li data-i="${i}">${esc(L(s))}</li>`).join('')}</ol>`;
  const upd = () => { el.querySelectorAll('li').forEach(li => li.classList.toggle('ok', done.has(+li.dataset.i))); el.querySelector('.pbar div').style.width = (done.size / list.length * 100) + '%'; };
  return { done(i) { if (!done.has(i)) { done.add(i); upd(); if (done.size === list.length) dispatchEvent(new Event('lab:alldone')); } }, has: i => done.has(i) };
};

/* ---------- quiz: items {q:[ar,fr,en], o:[[..],[..],[..]] (first is right), ex:[..]} ---------- */
const QT = {
  n: ['السؤال {i} من {n}', 'Question {i} sur {n}', 'Question {i} of {n}'], next: ['السؤال التالي', 'Question suivante', 'Next question'], res: ['النتيجة', 'Voir le score', 'See score'],
  ok: ['إجابة صحيحة.', 'Bonne réponse.', 'Correct.'], no: ['إجابة خاطئة.', 'Mauvaise réponse.', 'Not quite.'], again: ['أعد الاختبار', 'Recommencer', 'Try again'],
  m3: ['ممتاز! فهمت الدرس جيدًا.', 'Excellent ! Tu as bien compris la leçon.', 'Excellent! You understood the lesson.'], m2: ['جيد! راجع ما أخطأت فيه في المختبر.', 'Bien ! Revois tes erreurs dans le labo.', 'Good! Revisit your mistakes in the lab.'], m1: ['جرّب المختبر مرة أخرى ثم أعد الاختبار.', 'Refais l’expérience puis recommence.', 'Try the lab again, then retake the quiz.']
};
Lab.quiz = function (el, Q, onEnd) {
  let qs, i, sc;
  const start = () => { qs = Lab.shuffle(Q); i = 0; sc = 0; show(); };
  function show() {
    if (i >= qs.length) {
      const r = sc / qs.length, m = r >= .8 ? QT.m3 : r >= .5 ? QT.m2 : QT.m1;
      el.innerHTML = `<div class="final"><b>${sc} / ${qs.length}</b><p>${'⭐'.repeat(r >= .8 ? 3 : r >= .5 ? 2 : 1)}</p><p>${esc(L(m))}</p><button class="b" id="qAgain">${esc(L(QT.again))}</button></div>`;
      el.querySelector('#qAgain').onclick = start; if (onEnd) onEnd(sc, qs.length); return;
    }
    const q = qs[i], ord = Lab.shuffle(q.o.map((t, k) => ({ t, ok: k === 0 })));
    el.innerHTML = `<div class="row" style="justify-content:space-between;color:#5E5A7A;font-size:14px"><span>${esc(L(QT.n).replace('{i}', i + 1).replace('{n}', qs.length))}</span><span>⭐ ${sc}</span></div><div class="pbar"><div style="width:${i / qs.length * 100}%"></div></div>
      <div class="qq">${esc(L(q.q))}</div><div class="qa">${ord.map((o, k) => `<button data-k="${k}">${esc(L(o.t))}</button>`).join('')}</div><div id="qx"></div>`;
    el.querySelectorAll('.qa button').forEach(b => b.onclick = () => {
      const ok = ord[+b.dataset.k].ok; if (ok) sc++;
      el.querySelectorAll('.qa button').forEach((x, k) => { x.disabled = true; if (ord[k].ok) x.classList.add('ok'); }); if (!ok) b.classList.add('no');
      el.querySelector('#qx').innerHTML = `<div class="qx"><b style="color:${ok ? '#14895A' : '#D23B32'}">${esc(L(ok ? QT.ok : QT.no))}</b> ${esc(L(q.ex))}</div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="b" id="qn">${esc(L(i + 1 < qs.length ? QT.next : QT.res))}</button></div>`;
      EP.say(L(ok ? QT.ok : QT.no));
      el.querySelector('#qn').onclick = () => { i++; show(); };
    });
  }
  start();
};

/* ---------- chart: o = {pts:[[x,y]], xl, yl, fit:true, line:[[x,y]...] optional curve, xmax, ymax} -> returns slope ---------- */
function nice(v) { const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; }
Lab.chart = function (cv, o) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 400, Hh = cv.clientHeight || 260;
  cv.width = W * dpr; cv.height = Hh * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, Hh); g.direction = 'ltr';
  const pts = o.pts || [], pad = { l: 50, r: 16, t: 26, b: 40 };
  const xmax = o.xmax || nice(Math.max(1e-9, ...pts.map(p => p[0]), ...(o.line || []).map(p => p[0])) * 1.1);
  const ymax = o.ymax || nice(Math.max(1e-9, ...pts.map(p => p[1]), ...(o.line || []).map(p => p[1])) * 1.1);
  const X = x => pad.l + x / xmax * (W - pad.l - pad.r), Y = y => Hh - pad.b - y / ymax * (Hh - pad.t - pad.b);
  g.font = '12px "Readex Pro",system-ui,sans-serif'; g.fillStyle = '#5E5A7A'; g.strokeStyle = '#ECE8FB'; g.lineWidth = 1;
  const sx = nice(xmax / 5), sy = nice(ymax / 5);
  for (let x = 0; x <= xmax + 1e-9; x += sx) { g.beginPath(); g.moveTo(X(x), Y(0)); g.lineTo(X(x), Y(ymax)); g.stroke(); g.textAlign = 'center'; g.fillText(Lab.num(x, 3), X(x), Hh - pad.b + 16); }
  for (let y = 0; y <= ymax + 1e-9; y += sy) { g.beginPath(); g.moveTo(X(0), Y(y)); g.lineTo(X(xmax), Y(y)); g.stroke(); g.textAlign = 'right'; g.fillText(Lab.num(y, 3), pad.l - 6, Y(y) + 4); }
  g.strokeStyle = '#1B1550'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(0), Y(ymax)); g.lineTo(X(0), Y(0)); g.lineTo(X(xmax), Y(0)); g.stroke();
  g.fillStyle = '#1B1550'; g.font = '600 13px "Readex Pro",system-ui,sans-serif'; g.textAlign = 'right'; g.fillText(o.xl || '', W - pad.r, Hh - 6); g.textAlign = 'left'; g.fillText(o.yl || '', 6, 16);
  const lines = (o.lines || []).concat(o.line && o.line.length ? [{ pts: o.line, color: o.lineColor || '#c9bdfd' }] : []);
  lines.forEach((ln, li) => { g.strokeStyle = ln.color; g.lineWidth = 2.5; g.beginPath(); ln.pts.forEach((p, k) => k ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))); g.stroke();
    if (ln.label) { g.fillStyle = ln.color; g.font = '700 12px "Readex Pro",system-ui,sans-serif'; g.textAlign = 'right'; g.fillText(ln.label, W - pad.r - 4, pad.t + 4 + li * 16); } });
  let k = NaN;
  if (o.fit !== false && pts.length) {
    let sxy = 0, sxx = 0; pts.forEach(p => { sxy += p[0] * p[1]; sxx += p[0] * p[0]; }); k = sxx ? sxy / sxx : NaN;
    if (isFinite(k)) { g.strokeStyle = '#FF7A30'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(X(0), Y(0)); const xe = Math.min(xmax, ymax / k); g.lineTo(X(xe), Y(k * xe)); g.stroke(); g.setLineDash([]); }
  }
  pts.forEach(p => { g.fillStyle = p[2] || o.color || '#4B33C9'; g.beginPath(); g.arc(X(p[0]), Y(p[1]), 5, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); });
  return k;
};

/* ---------- small 3D renderer on a 2D canvas ---------- */
const RGB = {};
function rgb(h) { if (RGB[h]) return RGB[h]; const s = h.replace('#', ''); const v = s.length === 3 ? s.split('').map(c => parseInt(c + c, 16)) : [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); return RGB[h] = v; }
const col = (h, k, a = 1) => { const [r, g, b] = rgb(h); const f = x => Math.max(0, Math.min(255, Math.round(x * k))); return a < 1 ? `rgba(${f(r)},${f(g)},${f(b)},${a})` : `rgb(${f(r)},${f(g)},${f(b)})`; };
Lab.col = col;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
Lab.v = { sub, dot, crs, nrm, add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k] };

class Scene3D {
  constructor(cv, o = {}) {
    this.cv = cv; this.g = cv.getContext('2d');
    Object.assign(this, { yaw: -.6, pitch: .45, dist: 10, target: [0, 0, 0], minPitch: -.15, maxPitch: 1.45, minDist: 3, maxDist: 40, F: 1.15, auto: 0, light: nrm([.45, .9, .55]) }, o);
    this.items = []; this.drag = null; this.moved = 0; this.ptrs = new Map(); this.user = false;
    const ro = new ResizeObserver(() => this.resize()); ro.observe(cv.parentElement || cv); this.resize();
    cv.addEventListener('pointerdown', e => { if (e.target !== cv) return; this.ptrs.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); this.drag = [e.clientX, e.clientY]; this.moved = 0; });
    cv.addEventListener('pointermove', e => {
      if (!this.ptrs.has(e.pointerId)) { if (this.onHover) this.onHover(this.pick(e)); return; }
      const prev = this.ptrs.get(e.pointerId); this.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.ptrs.size === 2) { const [a, b] = [...this.ptrs.values()]; const d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (this.pd) this.zoom(this.pd / d1); this.pd = d1; this.moved += 10; return; }
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; this.moved += Math.abs(dx) + Math.abs(dy);
      if (this.moved > 4) { this.user = true; this.yaw -= dx * .009; this.pitch = Math.max(this.minPitch, Math.min(this.maxPitch, this.pitch + dy * .007)); if (this.onMove) this.onMove(); }
    });
    const up = e => { const was = this.ptrs.has(e.pointerId); this.ptrs.delete(e.pointerId); this.pd = null; if (was && this.moved < 6 && this.onPick && e.type === 'pointerup') this.onPick(this.pick(e), e); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  }
  zoom(k) { this.dist = Math.max(this.minDist, Math.min(this.maxDist, this.dist * k)); }
  resize() { const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); this.W = r.width || 600; this.H = r.height || 400; this.cv.width = this.W * d; this.cv.height = this.H * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.scale = Math.min(this.W, this.H) * this.F * (this.W < 520 ? .8 : 1); }
  cam() {
    const t = this.target, cp = Math.cos(this.pitch);
    this.eye = [t[0] + this.dist * cp * Math.sin(this.yaw), t[1] + this.dist * Math.sin(this.pitch), t[2] + this.dist * cp * Math.cos(this.yaw)];
    this.f = nrm(sub(t, this.eye)); this.r = nrm(crs(this.f, [0, 1, 0])); this.u = crs(this.r, this.f);
  }
  P(p) { const d = sub(p, this.eye), z = dot(d, this.f), s = this.scale / Math.max(.05, z); return [this.W / 2 + dot(d, this.r) * s, this.H / 2 - dot(d, this.u) * s, z, s]; }
  clear() { this.items = []; }
  face(pts, c, o = {}) { this.items.push({ k: 'f', p: pts, c, ...o }); }
  quad(a, b, c2, d, c, o) { this.face([a, b, c2, d], c, o); }
  box(c, s, color, o = {}) {
    const v = (i, j, k) => [c[0] + (i - .5) * s[0], c[1] + (j - .5) * s[1], c[2] + (k - .5) * s[2]];
    const F = [[v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), v(1, 0, 1)], [v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)], [v(0, 1, 0), v(0, 1, 1), v(1, 1, 1), v(1, 1, 0)], [v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)], [v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)], [v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), v(1, 0, 0)]];
    const tops = o.top; F.forEach((f, i) => this.face(f, i === 2 && tops ? tops : color, { cull: true, ...o }));
  }
  cyl(a, b, r, color, o = {}) {
    const n = o.seg || 18, d = nrm(sub(b, a)); let u = nrm(crs(d, Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0])); const w = crs(d, u);
    const ring = (c, rr) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, cs = Math.cos(t) * rr, sn = Math.sin(t) * rr; return [c[0] + u[0] * cs + w[0] * sn, c[1] + u[1] * cs + w[1] * sn, c[2] + u[2] * cs + w[2] * sn]; });
    const A = ring(a, r), B = ring(b, o.r2 ?? r);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.face([A[i], A[j], B[j], B[i]], color, { cull: true, ...o, stroke: null }); }
    if (o.caps !== false) { this.face(B.slice(), o.cap || color, { cull: true, ...o }); this.face(A.slice().reverse(), o.cap || color, { cull: true, ...o }); }
  }
  sphere(c, r, color, o = {}) { this.items.push({ k: 's', c, r, col: color, ...o }); }
  line(pts, color, w = 2, o = {}) { if (o.split) for (let i = 0; i < pts.length - 1; i++) this.items.push({ k: 'l', p: [pts[i], pts[i + 1]], col: color, w, ...o }); else this.items.push({ k: 'l', p: pts, col: color, w, ...o }); }
  text(p, t, o = {}) { this.items.push({ k: 't', p, t, layer: 99, ...o }); }
  render() {
    this.cam(); const g = this.g, L0 = this.light, out = [];
    for (const it of this.items) {
      if (it.k === 'f') {
        const pr = it.p.map(p => this.P(p)); if (pr.some(q => q[2] < .05)) continue;
        const n = nrm(crs(sub(it.p[1], it.p[0]), sub(it.p[2], it.p[0])));
        if (it.cull && dot(n, sub(this.eye, it.p[0])) <= 0) continue;
        const z = it.zf ?? pr.reduce((s, q) => s + q[2], 0) / pr.length;
        const sh = it.flat ? 1 : (it.amb ?? .5) + (1 - (it.amb ?? .5)) * Math.max(0, it.cull ? dot(n, L0) : Math.abs(dot(n, L0)));
        out.push({ it, pr, z, sh });
      } else if (it.k === 's') { const q = this.P(it.c); if (q[2] < .05) continue; out.push({ it, pr: [q], z: q[2] - (it.zb || 0) }); }
      else if (it.k === 'l') { const pr = it.p.map(p => this.P(p)); if (pr.some(q => q[2] < .05)) continue; out.push({ it, pr, z: it.zf ?? pr.reduce((s, q) => s + q[2], 0) / pr.length }); }
      else if (it.k === 't') { const q = this.P(it.p); if (q[2] < .05) continue; out.push({ it, pr: [q], z: -1 }); }
    }
    out.sort((a, b) => ((a.it.layer || 0) - (b.it.layer || 0)) || (b.z - a.z));
    g.clearRect(0, 0, this.W, this.H);
    this.drawn = out;
    for (const o of out) {
      const it = o.it, pr = o.pr;
      g.globalAlpha = it.alpha ?? 1;
      if (it.k === 'f') {
        g.beginPath(); pr.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath();
        g.fillStyle = col(it.c, o.sh); g.fill();
        if (it.stroke) { g.strokeStyle = it.stroke; g.lineWidth = it.sw || 1; g.stroke(); } else { g.strokeStyle = col(it.c, o.sh); g.lineWidth = .6; g.stroke(); }
      } else if (it.k === 'l') {
        g.strokeStyle = it.col; g.lineWidth = it.abs ? it.w : Math.max(.5, it.w * pr[0][3] / 60); g.lineCap = 'round'; g.lineJoin = 'round'; if (it.dash) g.setLineDash(it.dash);
        g.beginPath(); pr.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.setLineDash([]);
      } else if (it.k === 's') {
        const [x, y, , s] = pr[0], R = it.r * s; if (R < .3) continue;
        if (it.glow) { const gr = g.createRadialGradient(x, y, R * .2, x, y, R * 2.4); gr.addColorStop(0, col(it.col, 1.1, .55)); gr.addColorStop(1, col(it.col, 1, 0)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R * 2.4, 0, 7); g.fill(); }
        if (it.emissive) { const gr = g.createRadialGradient(x - R * .2, y - R * .2, R * .1, x, y, R); gr.addColorStop(0, '#fffbe6'); gr.addColorStop(.6, it.col); gr.addColorStop(1, col(it.col, .8)); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); continue; }
        // light direction in camera space
        const lp = it.lightFrom ? nrm(sub(it.lightFrom, it.c)) : L0;
        const lx = dot(lp, this.r), ly = dot(lp, this.u), lz = dot(lp, this.f);
        g.save(); g.translate(x, y);
        g.fillStyle = col(it.col, it.dark ?? .16); g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
        g.rotate(Math.atan2(-ly, lx)); g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, Math.PI / 2);
        const a = Math.max(.001, R * Math.abs(lz)); if (lz < 0) g.ellipse(0, 0, a, R, 0, Math.PI / 2, 3 * Math.PI / 2); else g.ellipse(0, 0, a, R, 0, Math.PI / 2, -Math.PI / 2, true);
        g.closePath(); const gr = g.createRadialGradient(R * .45, 0, R * .05, 0, 0, R * 1.05); gr.addColorStop(0, col(it.col, 1.25)); gr.addColorStop(1, col(it.col, .72)); g.fillStyle = gr; g.fill();
        g.restore();
        if (it.ring) { g.strokeStyle = it.ring; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R + 4, 0, 7); g.stroke(); }
      } else if (it.k === 't') {
        const [x, y] = pr[0]; g.font = it.font || '600 13px "Readex Pro",system-ui,sans-serif'; g.textAlign = it.align || 'center'; g.direction = /[\u0600-\u06FF]/.test(it.t) ? 'rtl' : 'ltr';
        if (it.bg) { const w = g.measureText(it.t).width + 14; const bx = it.align === 'left' ? x - 7 : it.align === 'right' ? x - w + 7 : x - w / 2; g.fillStyle = it.bg; g.beginPath(); g.roundRect ? g.roundRect(bx, y - 15 + (it.dy || 0), w, 21, 8) : g.rect(bx, y - 15 + (it.dy || 0), w, 21); g.fill(); }
        g.fillStyle = it.col || '#fff'; g.fillText(it.t, x, y + (it.dy || 0));
      }
    }
    g.globalAlpha = 1;
  }
  pick(e) {
    const r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    for (let i = (this.drawn || []).length - 1; i >= 0; i--) {
      const o = this.drawn[i], it = o.it; if (it.id == null) continue;
      if (it.k === 's') { const q = o.pr[0]; if (Math.hypot(x - q[0], y - q[1]) <= Math.max(10, it.r * q[3] + 3)) return it.id; }
      else if (it.k === 'f') { let c = false; const p = o.pr; for (let a = 0, b = p.length - 1; a < p.length; b = a++) if ((p[a][1] > y) !== (p[b][1] > y) && x < (p[b][0] - p[a][0]) * (y - p[a][1]) / (p[b][1] - p[a][1]) + p[a][0]) c = !c; if (c) return it.id; }
      else if (it.k === 'l') { for (let k = 0; k < o.pr.length - 1; k++) { const a = o.pr[k], b = o.pr[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < 9) return it.id; } }
    }
    return null;
  }
  loop(draw) {
    let last = performance.now();
    const step = now => { requestAnimationFrame(step); const dt = Math.min(.05, (now - last) / 1000); last = now; if (this.auto && !this.user && !EP.calm) this.yaw += dt * this.auto; this.clear(); draw(dt, now / 1000); this.render(); };
    requestAnimationFrame(step);
  }
}
Lab.Scene3D = Scene3D;

/* ---------- small helpers for pages ---------- */
Lab.seg = function (el, opts, cur, on) { // opts: [[value,label]]
  el.innerHTML = opts.map(([v, t]) => `<button data-v="${v}" aria-pressed="${v == cur}">${esc(L(t))}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('[data-v]'); if (!b) return; el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); on(b.dataset.v); };
};
Lab.print = () => window.print();
})();
