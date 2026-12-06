/* EduPlay 3D — real-time 3D engine on three.js (vendored locally, works offline):
   viewer with orbit/zoom/pan + touch, image-based lighting, shadows, picking, HTML labels,
   decoding of the packed anatomy meshes (assets/models/*.js) and image textures (assets/textures/*.js). */
(function () {
'use strict';
const T = window.THREE;
const L3 = window.L3 = {};
L3.ok = (() => { try { const c = document.createElement('canvas'); return !!(T && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } })();

/* ---------- packed meshes ---------- */
function b64(s) { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
L3.decode = function (p) {
  const q = new Uint16Array(b64(p.v)), n = q.length / 3, pos = new Float32Array(q.length), b = p.b;
  const sx = (b[3] - b[0]) / 65535, sy = (b[4] - b[1]) / 65535, sz = (b[5] - b[2]) / 65535;
  for (let i = 0; i < n; i++) { pos[i * 3] = b[0] + q[i * 3] * sx; pos[i * 3 + 1] = b[1] + q[i * 3 + 1] * sy; pos[i * 3 + 2] = b[2] + q[i * 3 + 2] * sz; }
  const fb = b64(p.f), idx = p.i32 ? new Uint32Array(fb) : new Uint16Array(fb);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(new T.BufferAttribute(idx, 1));
  g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
};
L3.model = name => (window.EPM && EPM[name]) ? EPM[name].parts.map(p => ({ p, g: L3.decode(p) })) : [];
L3.credit = name => (window.EPM && EPM[name] && EPM[name].credit) || '';

/* ---------- textures ---------- */
const TL = T && new T.TextureLoader();
L3.tex = function (src, o = {}) { if (!src) return null; const t = TL.load(src, o.onLoad); t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); } return t; };
L3.img = key => window.EPT && EPT[key];
L3.canvasTex = function (w, h, draw, o = {}) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new T.CanvasTexture(c); t.colorSpace = o.linear ? T.NoColorSpace : T.SRGBColorSpace; t.anisotropy = 8; if (o.repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]); } t.userData.canvas = c; t.userData.draw = draw; return t; };
L3.redraw = function (t, draw) { const c = t.userData.canvas, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); (draw || t.userData.draw)(g, c.width, c.height); t.needsUpdate = true; };
L3.noise = function (w, h, base, amt, seed = 1) { // cheap value-noise canvas for wood, metal, rock
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return L3.canvasTex(w, h, (g) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 18; i++) { const a = rnd() * amt; g.fillStyle = rnd() > .5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); } });
};
L3.wood = function () {
  return L3.canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#b98552'); gr.addColorStop(1, '#a6743f'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) { const y = Math.random() * h, a = .04 + Math.random() * .09; g.strokeStyle = `rgba(70,38,10,${a})`; g.lineWidth = .6 + Math.random() * 2.2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / 90 + i) * 4 + Math.sin(x / 23 + i * 3) * 1.2); g.stroke(); }
    for (let i = 0; i < 6; i++) { const x = Math.random() * w, y = Math.random() * h; const r = g.createRadialGradient(x, y, 1, x, y, 26); r.addColorStop(0, 'rgba(60,30,8,.45)'); r.addColorStop(1, 'rgba(60,30,8,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(x, y, 30, 9, 0, 0, 7); g.fill(); }
  }, { repeat: [1, 1] });
};
L3.std = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({ color, roughness: .5, metalness: 0 }, o));
L3.phys = (color, o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color, roughness: .4, metalness: 0 }, o));
L3.glass = (o = {}) => new T.MeshPhysicalMaterial(Object.assign({ color: '#ffffff', roughness: .05, metalness: 0, transmission: 1, thickness: .02, ior: 1.45, transparent: true, opacity: 1 }, o));

/* ---------- viewer ---------- */
L3.viewer = function (el, o = {}) {
  const V = { el, o, frames: [], pickables: [], labels: new Map() };
  if (!L3.ok) { const m = document.createElement('div'); m.className = 'nogl'; m.style.display = 'grid'; m.textContent = EP.L(['هذا الجهاز لا يدعم العرض ثلاثي الأبعاد (WebGL). جرّب متصفح Chrome أو Edge حديثًا.', 'Cet appareil ne gère pas la 3D (WebGL). Essaie un navigateur Chrome ou Edge récent.', 'This device cannot show 3D (WebGL). Try a recent Chrome or Edge browser.']); el.appendChild(m); V.fail = true; return V; }
  const r = V.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!o.preserve });
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = o.exposure || 1;
  if (o.shadows) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
  r.localClippingEnabled = true;
  const cv = r.domElement; cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none'; el.prepend(cv);
  const scene = V.scene = new T.Scene(); if (o.bg) scene.background = new T.Color(o.bg);
  if (o.env !== false) { const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new T.RoomEnvironment(r), .04).texture; pm.dispose(); }
  const cam = V.camera = new T.PerspectiveCamera(o.fov || 40, 1, o.near || .05, o.far || 4000);
  const C = V.ctl = { target: new T.Vector3(...(o.target || [0, 0, 0])), yaw: o.yaw ?? .6, pitch: o.pitch ?? .25, dist: o.dist || 5, minDist: o.minDist || .5, maxDist: o.maxDist || 100, minPitch: o.minPitch ?? -1.3, maxPitch: o.maxPitch ?? 1.45, vy: 0, vp: 0, auto: o.auto || 0, user: false, goal: null, pan: o.pan !== false, rotate: o.rotate !== false };
  const lab = document.createElement('div'); lab.className = 'l3-labels'; el.appendChild(lab); V.labelLayer = lab;
  V.place = () => { const cp = Math.cos(C.pitch); cam.position.set(C.target.x + C.dist * cp * Math.sin(C.yaw), C.target.y + C.dist * Math.sin(C.pitch), C.target.z + C.dist * cp * Math.cos(C.yaw)); cam.lookAt(C.target); };
  V.fly = (g) => { C.goal = { target: g.target ? new T.Vector3(...(g.target.isVector3 ? g.target.toArray() : g.target)) : C.target.clone(), dist: g.dist ?? C.dist, yaw: g.yaw ?? C.yaw, pitch: g.pitch ?? C.pitch }; let d = C.goal.yaw - C.yaw; while (d > Math.PI) { C.goal.yaw -= 2 * Math.PI; d -= 2 * Math.PI; } while (d < -Math.PI) { C.goal.yaw += 2 * Math.PI; d += 2 * Math.PI; } if (EP.calm) { C.target.copy(C.goal.target); C.dist = C.goal.dist; C.yaw = C.goal.yaw; C.pitch = C.goal.pitch; C.goal = null; } };
  V.fit = (obj, k = 1.25, extra = {}) => { const b = new T.Box3().setFromObject(obj), s = b.getBoundingSphere(new T.Sphere()); const d = s.radius / Math.sin(cam.fov * Math.PI / 360) * k; C.maxDist = Math.max(C.maxDist, d * 2.5); C.minDist = Math.min(C.minDist, d * .15); V.fly(Object.assign({ target: s.center, dist: d }, extra)); return s; };
  V.zoom = k => { C.goal = null; C.dist = Math.max(C.minDist, Math.min(C.maxDist, C.dist * k)); };
  // pointer handling
  const ptr = new Map(); let moved = 0, pinch = 0, last = null, btn = 0;
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  V.ray = (ev) => { const b = cv.getBoundingClientRect(); ndc.set((ev.clientX - b.left) / b.width * 2 - 1, -(ev.clientY - b.top) / b.height * 2 + 1); ray.setFromCamera(ndc, cam); return ray; };
  V.hit = (ev, list) => { V.ray(ev); const hs = ray.intersectObjects(list || V.pickables, true); for (const h of hs) { let ob = h.object; if (!ob.visible) continue; while (ob && !ob.userData.pick && ob.parent) ob = ob.parent; if (ob && ob.userData.pick && isVisible(ob) && !clipped(h)) return Object.assign(h, { pick: ob }); } return null; };
  const isVisible = ob => { for (let x = ob; x; x = x.parent) if (!x.visible) return false; return true; };
  const clipped = h => { const pl = h.object.material && h.object.material.clippingPlanes; if (!pl || !pl.length) return false; return pl.some(p => p.distanceToPoint(h.point) < 0); };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; btn = e.button; last = [e.clientX, e.clientY]; pinch = 0; C.vy = C.vp = 0; });
  cv.addEventListener('pointermove', e => {
    if (!ptr.has(e.pointerId)) { if (V.onHover) { const h = V.hit(e); cv.style.cursor = h ? 'pointer' : 'grab'; V.onHover(h, e); } return; }
    const p = ptr.get(e.pointerId), dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) V.zoom(pinch / d); pinch = d; if (C.pan) panBy(dx / 2, dy / 2); return; }
    if (moved < 4) return; C.user = true; C.goal = null; if (V.onUser) V.onUser();
    if ((btn === 2 || e.shiftKey) && C.pan) { panBy(dx, dy); return; }
    if (!C.rotate) return;
    C.vy = -dx * .006; C.vp = dy * .005; C.yaw += C.vy; C.pitch = Math.max(C.minPitch, Math.min(C.maxPitch, C.pitch + C.vp));
  });
  const panBy = (dx, dy) => { const s = C.dist * Math.tan(cam.fov * Math.PI / 360) * 2 / (cv.clientHeight || 400); const right = new T.Vector3().setFromMatrixColumn(cam.matrix, 0), up = new T.Vector3().setFromMatrixColumn(cam.matrix, 1); C.target.addScaledVector(right, -dx * s).addScaledVector(up, dy * s); };
  const up = e => { const had = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (e.type === 'pointerup' && had && moved < 6 && V.onPick) { const h = V.hit(e); V.onPick(h, e); } if (EP.calm) C.vy = C.vp = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); V.zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: false });
  // labels
  V.label = (key, text, pos, opts = {}) => { let L = V.labels.get(key); if (!L) { const d = document.createElement('div'); d.className = 'l3-lab ' + (opts.cls || ''); lab.appendChild(d); L = { d, pos }; V.labels.set(key, L); if (opts.onClick) { d.style.pointerEvents = 'auto'; d.style.cursor = 'pointer'; d.onclick = opts.onClick; } } L.d.className = 'l3-lab ' + (opts.cls || ''); L.pos = pos; if (text != null && L.text !== text) { L.d.textContent = text; L.text = text; } L.d.hidden = !!opts.hidden; return L.d; };
  V.unlabel = key => { const L = V.labels.get(key); if (L) { L.d.remove(); V.labels.delete(key); } };
  const v3 = new T.Vector3();
  const placeLabels = () => { const W = cv.clientWidth, H = cv.clientHeight; for (const [, L] of V.labels) { if (L.d.hidden) continue; const p = typeof L.pos === 'function' ? L.pos() : L.pos; if (!p) { L.d.style.display = 'none'; continue; } v3.copy(p).project(cam); if (v3.z > 1 || v3.z < -1) { L.d.style.display = 'none'; continue; } L.d.style.display = ''; L.d.style.left = ((v3.x * .5 + .5) * W) + 'px'; L.d.style.top = ((-v3.y * .5 + .5) * H) + 'px'; } };
  // size and loop
  const size = () => { const w = el.clientWidth || 600, h = el.clientHeight || 400; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  new ResizeObserver(size).observe(el); size();
  V.onFrame = f => V.frames.push(f);
  let t0 = performance.now(), running = true;
  const loop = now => {
    requestAnimationFrame(loop); if (!running) return;
    const dt = Math.min(.05, (now - t0) / 1000); t0 = now;
    if (C.goal) { const k = 1 - Math.exp(-6 * dt); C.target.lerp(C.goal.target, k); C.dist += (C.goal.dist - C.dist) * k; C.yaw += (C.goal.yaw - C.yaw) * k; C.pitch += (C.goal.pitch - C.pitch) * k; if (Math.abs(C.goal.dist - C.dist) < C.dist * 1e-3 && C.target.distanceTo(C.goal.target) < C.dist * 1e-3 && Math.abs(C.goal.yaw - C.yaw) < 1e-3) C.goal = null; }
    else if (!ptr.size && !EP.calm) { C.yaw += C.vy; C.pitch = Math.max(C.minPitch, Math.min(C.maxPitch, C.pitch + C.vp)); C.vy *= .9; C.vp *= .9; }
    if (C.auto && !C.user && !EP.calm && !C.goal) C.yaw += C.auto * dt;
    C.dist = Math.max(C.minDist, Math.min(C.maxDist, C.dist));
    V.place(); for (const f of V.frames) f(dt, now / 1000);
    r.render(scene, cam); placeLabels();
  };
  V.place(); requestAnimationFrame(loop);
  V.pause = v => { running = !v; };
  document.addEventListener('visibilitychange', () => { running = !document.hidden; t0 = performance.now(); });
  return V;
};

/* ---------- small helpers ---------- */
L3.light = function (V, o = {}) { // soft key light with shadows + fill
  const s = V.scene; const hemi = new T.HemisphereLight(o.sky || '#ffffff', o.ground || '#59617a', o.hemi ?? .6); s.add(hemi);
  const d = new T.DirectionalLight(o.color || '#ffffff', o.key ?? 2.2); d.position.set(...(o.pos || [3, 6, 4])); s.add(d); s.add(d.target);
  if (V.renderer && V.renderer.shadowMap.enabled) { d.castShadow = true; d.shadow.mapSize.set(2048, 2048); const c = d.shadow.camera, e = o.extent || 6; c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = .1; c.far = o.far || 40; d.shadow.bias = -.0005; d.shadow.normalBias = .02; d.shadow.radius = 4; }
  return { hemi, key: d };
};
L3.floor = function (V, size = 20, y = 0, opacity = .28) { const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.ShadowMaterial({ opacity })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; V.scene.add(m); return m; };
L3.shadow = (obj, cast = true, recv = true) => { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = recv; } }); return obj; };
L3.tube = (pts, r, mat, seg = 64, rs = 12) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : new T.Vector3(...p))), seg, r, rs, false), mat);
L3.text = function (text, o = {}) { // flat text plane (for screens, labels on objects)
  const w = o.w || 512, h = o.h || 128;
  const t = L3.canvasTex(w, h, (g) => { if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); } g.fillStyle = o.color || '#000'; g.font = o.font || `700 ${h * .62}px "Readex Pro",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr'; g.fillText(text, w / 2, h / 2 + (o.dy || 0)); });
  const m = new T.Mesh(new T.PlaneGeometry(o.sw || 1, (o.sw || 1) * h / w), new T.MeshBasicMaterial({ map: t, transparent: !o.bg, toneMapped: false })); m.userData.tex = t; return m;
};
L3.setText = function (mesh, text, o = {}) { const t = mesh.userData.tex; L3.redraw(t, (g, w, h) => { if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, w, h); } g.fillStyle = o.color || '#000'; g.font = o.font || `700 ${h * .62}px "Readex Pro",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.fillText(text, w / 2, h / 2 + (o.dy || 0)); }); };
L3.glowSprite = function (color = '#ffcc55', size = 1) { const t = L3.canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, color); r.addColorStop(.25, color + 'aa'); r.addColorStop(1, color + '00'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); s.scale.setScalar(size); return s; };
})();
