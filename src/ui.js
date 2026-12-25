{
const { W, H, N, DAY, MAT, RES, BLD, LINE, TABS, SK, POD, xy } = Sim, $ = q => document.querySelector(q), OLD = 'deep-breath-3', KEY = 'deep-breath-4', SLOT = 'deep-breath-slot';
const HOW = [
  '按 F 選挖掘，在地圖上拖出一個框。左邊的藻團、右邊的銅礦都先挖一點。',
  '按 3 選手搖發電機，按 4 選藻製氧機，放在地板上。再按 2 選電線，拖過兩台設備。',
  '按 1 選床。體力低的人會自己去睡。',
  '床下方的岩層裡有冰。用梯子往下挖，再蓋融冰機，接上電線和水管。',
  '種植箱要接水管。成熟後會有人自動收成。',
  '馬桶要接水管和污水管。污水管接到淨水器，淨水器再接回原本的水管。',
  '培養槽吃二氧化碳，適合放在低處。電解製氧機要多接一條氫氣管，氫可以拿去發電。',
  '點右上角四條自給率，能看到每一環缺什麼。'
];
const HOW2 = [
  '點「挖掘」，用手指拖出一個框。左邊的藻團、右邊的銅礦都先挖一點。',
  '點「建造」，在發電選手搖發電機，在生命選藻製氧機。放好後點「管線」選電線，從一台拖到另一台。',
  '點「建造」，在基礎裡選床。體力低的人會自己去睡。',
  '床下方的岩層裡有冰。用梯子往下挖，再蓋融冰機，接上電線和水管。',
  '從融冰機拖水管到種植箱。成熟後會有人自動收成。',
  '從馬桶拖污水管到淨水器，再把淨水器的水管接回原本的水管。',
  '培養槽吃二氧化碳，適合放在低處。電解製氧機的氫氣管可以接到氫發電機。',
  '點上方四條自給率，能看到每一環缺什麼。'
];
const HOWHOT = [
  '這裡沒有冰，但是銅和煤很多。先把生命艙右邊的地方挖開。',
  '生命艙右邊發亮的是地熱核心。先挖開它上方，再蓋地熱發電機，它不用燃料。',
  '在生命艙左邊蓋藻製氧機，用電線接到地熱發電機。',
  '兩座小鎮都要蓋對外接口，並接上水管。再點「幹線」，把水設成送往熱岩鎮。',
  '把電線接到對外接口。再點「幹線」，把電設成送往溫帶鎮。',
  '往下挖一層比較涼。種植箱接水管，太熱時在旁邊放冷卻機。',
  '培養槽吃二氧化碳和水，適合放在低處。',
  '點上方四條自給率，能看到每一環缺什麼。'
];
const MODE = 'deep-breath-mode';
let compact = false, ghost = null, batch = [], finger = null, seen = {};
const cv = $('#map'), screen = cv.getContext('2d', { alpha: false }), still = matchMedia('(prefers-reduced-motion:reduce)').matches, smooth = new WeakMap(), mk = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let Ground; const grounds = [];
let cx = screen;
let w, demo = false, cams = [], busy = false, report = null;
let clock2 = 0, s, cam, tool = 'look', pick = null, view = 'none', speed = 1, sheet = null, tab = -1, vw = 1, vh = 1, stroke = null, endSeen = false, clock = 0, mouse = null, hov = -1;

/* ---------- 光與氣體：低解析度算好再平滑放大 ---------- */
let hazeD, darkD;
const haze = mk(W, H), hx = haze.getContext('2d'), dark = mk(W, H), dx = dark.getContext('2d'), L = new Float32Array(N);
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), ramp = (st, v) => { for (let i = 1; i < st.length; i++) if (v <= st[i][0]) return lerp(st[i - 1][1], st[i][1], Math.max(0, (v - st[i - 1][0]) / (st[i][0] - st[i - 1][0]))); return st.at(-1)[1]; };

const O2 = [[0, [150, 34, 34, 205]], [220, [190, 105, 52, 180]], [450, [96, 140, 132, 140]], [900, [88, 160, 184, 150]]], TT = [[-10, [66, 94, 170, 190]], [12, [86, 150, 164, 120]], [24, [110, 140, 100, 70]], [38, [205, 150, 64, 150]], [55, [178, 58, 38, 195]], [90, [240, 214, 160, 220]]];
function air() {
  const im = hx.createImageData(W, H);
  for (let i = 0; i < N; i++) { let v; const o = s.o[i], c = s.c[i];
    if (view === 'heat') v = ramp(TT, s.T[i]); else if (s.g[i]) v = [0, 0, 0, 0];
    else if (view === 'gas') v = c > 0 ? [126, 74, 150, 110 + Math.min(1, c / 700) * 110] : o > 0 ? ramp(O2, o) : [16, 14, 20, 210];
    else { const k = Math.min(1, c / 1000); v = [118, 112, 84, k > .15 ? k * 120 : 0]; }
    im.data.set(v, i * 4); }
  hx.putImageData(im, 0, 0); hazeD = im.data;
}
function light() {
  L.fill(0); const put = (i, v) => { if (i >= 0 && i < N) L[i] = Math.max(L[i], v); };
  for (let i = 0; i < N; i++) L[i] = s.g[i] === 8 ? 1 : s.g[i] ? 0 : .42; put(POD + 1 - W, 1.25);
  for (const b of s.b) { const [w, h] = Sim.size(b.t); put(b.i + (w >> 1) - (h >> 1) * W, b.run ? (b.t === 'gen' || b.t === 'geo' ? 1.15 : .95) : .5); }
  const go = (i, n) => { const v = L[n] - (s.g[i] ? .27 : .055); if (v > L[i]) L[i] = v; };
  for (let k = 0; k < 2; k++) { for (let i = W; i < N; i++) { go(i, i - 1); go(i, i - W); } for (let i = N - W - 1; i >= 0; i--) { go(i, i + 1); go(i, i + W); } }
  const D = [22, 15, 28, .78], im = dx.createImageData(W, H); for (let i = 0; i < N; i++) { const a = Math.max(0, 1 - Math.max(L[i], s.g[i] ? .2 : .28)); im.data.set([D[0], D[1], D[2], Math.min(1, a * D[3]) * (s.g[i] ? 168 : 170)], i * 4); } dx.putImageData(im, 0, 0); darkD = im.data;
}
const glow = mk(128, 128); { const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(226,176,96,.34)'); r.addColorStop(1, 'rgba(226,176,96,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }

/* ---------- 每格畫面 ---------- */
const OFF = { e: -.28, w: -.09, d: .1, h: .29 };
let dashes = [];
function lines(on) {
  const PC = { e: '#b08c3c', w: '#5c93ac', d: '#8f6c42', h: '#b27c90' }, PI = INK; if (on) dashes = [];
  for (const k in LINE) {
    const A = s.L[k], o = .5 + OFF[k], P = new Path2D(), J = [];
    for (let i = 0; i < N; i++) if (A[i]) { const [x, y] = xy(i), r = A[i + 1], d = A[i + W], l = A[i - 1], u = A[i - W]; if (r) { P.moveTo(x + o, y + o); P.lineTo(x + 1 + o, y + o); } if (d) { P.moveTo(x + o, y + o); P.lineTo(x + o, y + 1 + o); } if (!(r || d || l || u)) { P.moveTo(x + o, y + o); P.lineTo(x + o + .01, y + o); } if (!((l && r && !u && !d) || (u && d && !l && !r)) || (x + y) % 4 === 0) J.push([x + o, y + o]); }
    const e = k === 'e', w = on ? .15 : e ? .05 : .11; cx.lineCap = cx.lineJoin = 'round'; cx.strokeStyle = PI; cx.lineWidth = w + .08; cx.stroke(P); cx.strokeStyle = on ? LINE[k].col : PC[k]; cx.lineWidth = w; cx.stroke(P);
    if (!e || on) for (const [x, y] of J) { dot(cx, x, y, w * .95, PI); dot(cx, x, y, w * .6, on ? '#f0e8d2' : '#8f8a78'); }
    if (on) dashes.push(P);
  }
}
const place = (t, i, f) => { const [x, y] = xy(i), h = t === 'pod' ? 3 : Sim.size(t)[1]; cx.save(); cx.translate(x, y - h + 1); f(h); cx.restore(); };
const fill = b => { if (b.t !== 'bat' && b.t !== 'tank') return; const n = (b.t === 'bat' ? ['e'] : ['w', 'd', 'h']).map(k => Sim.link(s, b, k)).find(Boolean); return n ? n.q / n.cap : 0; };
const HOTB = { gen: 1, melt: 1, geo: 1 };
const building = (b, t) => place(b.t, b.i, () => ART[b.t](cx, b, t, fill(b)));

/* 不會動的東西先合成兩張圖：back 在人物後面，front 在人物前面。
   每格畫面只從這兩張貼回人物和運轉中設備周圍的小塊，其他像素不動 */
const back = mk(1, 1), front = mk(1, 1), bx2 = back.getContext('2d', { alpha: false }), fx2 = front.getContext('2d'), PAD = 128;
let SC = null, dirty = [], wasFull = true, baked = null, zoomAt = 0, res = 2;
/* 目前場景每個零件的簽名。前後兩次不同的地方才需要重新合成 */
function parts() {
  const cell = new Int32Array(N), M = new Map(), run = new Set(), pipe = view === 'pipe'; for (let i = 0; i < N; i++) cell[i] = s.g[i] | s.lad[i] << 8 | s.L.e[i] << 9 | s.L.w[i] << 10 | s.L.d[i] << 11 | s.L.h[i] << 12;
  for (const b of s.b) { const [x, y] = xy(b.i), [w, h] = Sim.size(b.t), q = fill(b); if (b.run) run.add(b.i); M.set('b' + b.i, [`${b.t}${+!!b.run}${q === undefined ? '' : Math.round(q * 5)}${b.t === 'farm' ? b.g * 5 | 0 : ''}${pipe && BLD[b.t].io ? [...BLD[b.t].io].map(k => +!!Sim.link(s, b, k)) : ''}`, x - 3, y - h - 2, w + 6, h + 6]); }
  for (const j of s.j) if (!(j.p > 0)) { const [x, y] = xy(j.i), [w, h] = j.k === 'dig' || LINE[j.t] ? [1, 1] : Sim.size(j.t); M.set('j' + j.id, [j.k + j.t + j.i + (j.why || ''), x - .2, y - h + .8, w + .4, h + .4]); }
  return { cell, M, run };
}
function changed(a, b) {
  const r = []; for (let i = 0; i < N; i++) if (a.cell[i] !== b.cell[i]) r.push([i % W - 2, (i / W | 0) - 2, 5, 6]);
  for (const [k, v] of b.M) { const o = a.M.get(k); if (!o || o[0] !== v[0]) r.push(v.slice(1)); if (o && o[0] !== v[0]) r.push(o.slice(1)); } for (const [k, v] of a.M) if (!b.M.has(k)) r.push(v.slice(1)); return r;
}
function merge(R) { for (let hit = true; hit;) { hit = false; for (let i = 0; i < R.length; i++) for (let k = R.length - 1; k > i; k--) { const a = R[i], b = R[k]; if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) { R[i] = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; R.splice(k, 1); hit = true; } } } return R; }
/* 世界座標的方框換成整數像素，夾在畫布內 */
const pixels = (r, k, tx, ty, w, h) => { const a = Math.max(0, Math.floor(r[0] * k + tx)), b = Math.max(0, Math.floor(r[1] * k + ty)), c = Math.min(w, Math.ceil((r[0] + r[2]) * k + tx)), d = Math.min(h, Math.ceil((r[1] + r[3]) * k + ty)); return c > a && d > b ? [a, b, c, d] : null; };
function bake(R) {
  const { k, tx, ty } = SC, w = back.width, h = back.height, P = R ? merge(R.map(r => pixels(r, k, tx, ty, w, h)).filter(Boolean)) : [[0, 0, w, h]], on = view === 'pipe', keep = cx, { run } = SC.parts = SC.next || parts(); SC.next = null;
  for (const [a, b, c, d] of P) {
    const x0 = Math.max(0, (a - tx) / k), y0 = Math.max(0, (b - ty) / k), x1 = Math.min(W, (c - tx) / k), y1 = Math.min(H, (d - ty) / k), see = (x, y, w, h) => x + w > x0 && x < x1 && y + h > y0 && y < y1;
    const layer = q => { if (x1 > x0 && y1 > y0) cx.drawImage(q, x0 * Ground.U, y0 * Ground.U, (x1 - x0) * Ground.U, (y1 - y0) * Ground.U, x0, y0, x1 - x0, y1 - y0); };
    const open = c2 => { cx = c2; cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.beginPath(); cx.rect(a, b, c - a, d - b); cx.clip(); if (c2 === bx2) { cx.fillStyle = '#1c1512'; cx.fillRect(a, b, c - a, d - b); } else cx.clearRect(a, b, c - a, d - b); cx.imageSmoothingQuality = 'medium'; cx.setTransform(k, 0, 0, k, tx, ty); };
    open(bx2); layer(Ground.back); if (!on) lines(false);
    for (let i = 0; i < N; i++) if (s.lad[i] && see(i % W - 1, (i / W | 0) - 1, 3, 3)) { cx.save(); cx.translate(i % W, i / W | 0); ART.ladder(cx); cx.restore(); }
    cx.drawImage(glow, POD % W - 5, 14, 13, 13); place('pod', POD, () => ART.pod(cx, null, 0));
    for (const b of s.b) { const [x, y] = xy(b.i); if (!see(x - 3, y - 5, 9, 9)) continue; if (!run.has(b.i) || on) building(b, 0); if (HOTB[b.t] && run.has(b.i)) cx.drawImage(glow, x - 2, y - 4, 6, 6); }
    if (!on) { cx.restore(); open(fx2); }
    if (view !== 'heat') { cx.imageSmoothingEnabled = view !== 'gas'; cx.drawImage(haze, 0, 0, W, H); cx.imageSmoothingEnabled = true; } if (on) cx.globalAlpha = .85; layer(Ground.cv); cx.globalAlpha = view === 'none' ? 1 : .45; cx.drawImage(dark, 0, 0, W, H); cx.globalAlpha = 1; if (view === 'heat') cx.drawImage(haze, 0, 0, W, H);
    if (view === 'none') { cx.globalCompositeOperation = 'lighter'; const lamp = (x, y, r, a) => { cx.globalAlpha = a * .5; cx.drawImage(glow, x - r, y - r, 2 * r, 2 * r); }; lamp(POD % W + 1.5, 21, 7, 1); for (const b of s.b) if (run.has(b.i)) { const [x, y] = xy(b.i), [w, h] = Sim.size(b.t); lamp(x + w / 2, y + 1 - h / 2, 2.6, HOTB[b.t] ? 1.4 : .8); } cx.globalAlpha = 1; cx.globalCompositeOperation = 'source-over'; }
    if (on) { // 管線檢視：場景退成灰色，讓管線最亮
      cx.globalCompositeOperation = 'saturation'; cx.globalAlpha = .85; cx.fillStyle = '#808080'; cx.fillRect(x0, y0, x1 - x0, y1 - y0); cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = .4; cx.fillStyle = '#1b2028'; cx.fillRect(x0, y0, x1 - x0, y1 - y0); cx.globalAlpha = 1;
      lines(true); for (const b of s.b) { const io = BLD[b.t].io; if (!io) continue; place(b.t, b.i, () => { const w = Sim.size(b.t)[0]; [...io].forEach((k, n) => { const ok = Sim.link(s, b, k), x = w / 2 + (n - (io.length - 1) / 2) * .42; box(cx, x - .17, -.17, .34, .34, ok ? LINE[k].col : '#e6decb', .04, .06); if (!ok) { line(cx, .06, '#a8422b', [x - .09, -.09], [x + .09, .09]); line(cx, .06, '#a8422b', [x + .09, -.09], [x - .09, .09]); } }); }); }
    }
    for (const j of s.j) if (!(j.p > 0)) order(j, see); cx.restore();
  }
  cx = keep; return P;
}
function order(j, see) {
  const [x, y] = xy(j.i); if (!see(x, y - 2, 3, 3)) return;
  if (j.k === 'dig') { cx.fillStyle = '#d8cfb01c'; cx.fillRect(x, y, 1, 1); line(cx, .05, '#d8cfb0aa', [x + .3, y + .3], [x + .7, y + .7]); line(cx, .05, '#d8cfb0aa', [x + .7, y + .3], [x + .3, y + .7]); }
  else if (LINE[j.t]) { cx.globalAlpha = .6; dot(cx, x + .5 + OFF[j.t], y + .5 + OFF[j.t], .13, LINE[j.t].col, .04); cx.globalAlpha = 1; } else place(j.t, j.i, h => { cx.globalAlpha = .45; cx.fillStyle = '#9db8bd55'; cx.fillRect(0, 0, Sim.size(j.t)[0], h); ART[j.t](cx, null, 0); cx.globalAlpha = 1; });
  if (j.p > 0) { cx.fillStyle = INK; cx.fillRect(x + .1, y + .8, .8, .13); cx.fillStyle = '#e0d5b4'; cx.fillRect(x + .13, y + .83, .74 * Math.min(1, j.p), .07); }
  if (j.why) { dot(cx, x + .82, y + .18, .17, '#a8422b', .035); line(cx, .055, '#f3ead6', [x + .82, y + .09], [x + .82, y + .19]); dot(cx, x + .82, y + .27, .03, '#f3ead6'); }
}
/* 光與氣體有看得出來的變化才重新合成 */
function fogMoved() {
  const a = hazeD, b = darkD, now = clock2, o = baked; let m = 0;
  if (o) { if (now - o.t < .8) return false; for (let i = 3; i < a.length && m < 9; i += 4) m = Math.max(m, Math.abs(a[i] - o.a[i]), Math.abs(b[i] - o.b[i]), view === 'none' ? 0 : Math.abs(a[i - 3] - o.a[i - 3]), view === 'none' ? 0 : Math.abs(a[i - 1] - o.a[i - 1])); }
  if (o && m < 9) return false; baked = { a, b, t: now }; return true;
}
let check = true;
function compose(dpr) {
  const k = dpr * cam.z, tx = Math.round(dpr * (vw / 2 - cam.x * cam.z)), ty = Math.round(dpr * (vh / 2 - cam.y * cam.z)), pad = Math.round(PAD * dpr), w = cv.width + 2 * pad, h = cv.height + 2 * pad;
  if (SC && SC.view === view && SC.s === s && back.width === w && back.height === h) {
    const q = k / SC.k, ox = tx - SC.tx * q, oy = ty - SC.ty * q, cover = ox <= 0 && oy <= 0 && ox + w * q >= cv.width && oy + h * q >= cv.height, still = q === 1;
    if (cover && (still || performance.now() - zoomAt < 160)) {
      let P = []; if (check) { check = false; if (fogMoved()) { bake(); P = null; } else { const n = parts(), r = changed(SC.parts, n); if (r.length) { SC.next = n; P = bake(r); } } }
      return { k, tx, ty, ox, oy, q, fresh: P && still ? P.map(([a, b, c, d]) => [a + ox, b + oy, c + ox, d + oy]) : null };
    }
  }
  if (back.width !== w || back.height !== h) { back.width = front.width = w; back.height = front.height = h; }
  SC = { k, tx: tx + pad, ty: ty + pad, view, s }; check = false; baked = null; fogMoved(); bake(); return { k, tx, ty, ox: -pad, oy: -pad, q: 1, fresh: null };
}
function draw(dt) {
  const z = cam.z, t = still ? 0 : clock, dpr = cv.width / vw, on = view === 'pipe', { k, tx, ty, ox, oy, q, fresh } = compose(dpr), VW = cv.width, VH = cv.height; cx = screen;
  const x0 = -tx / k, y0 = -ty / k, x1 = x0 + VW / k, y1 = y0 + VH / k, see = (x, y, w, h) => x + w > x0 - 1 && x < x1 + 1 && y + h > y0 - 2 && y < y1 + 2;
  // 這一格會動的東西，以及它們佔的方框
  // 運轉中的名單以合成時為準，設備剛停下的瞬間才不會消失
  const run = on ? [] : s.b.filter(b => SC.parts.run.has(b.i) && see(b.i % W, (b.i / W | 0) - 3, 3, 4)), men = s.p.filter(p => !p.dead), jobs = s.j.filter(j => j.p > 0), R = [], tags = [], used = [], px = 1 / z;
  for (const b of run) { const [x, y] = xy(b.i), [w, h] = Sim.size(b.t); R.push([x - .4, y - h + .6, w + .8, h + .8]); }
  for (const p of men) { const m = smooth.get(p) || smooth.set(p, { x: p.x, y: p.y }).get(p), v = Math.min(1, dt * 11 * Math.max(1, speed)), vy = p.y - m.y; m.x += (p.x - m.x) * v; m.y += vy * v; m.up = s.lad[p.i] && Math.abs(vy) > .05 && Math.abs(p.x - m.x) < .2; R.push([m.x - 1.4, m.y - 1.9, 3.8, 3.4]);
    const bad = p.breath < 50 || p.faint; if (compact ? !bad : z <= 20) continue; const X = (m.x + .5) * z + tx / dpr, Y = (m.y - .95) * z + ty / dpr - 8, tx2 = bad ? p.n + '：' + p.say : p.n; if (used.some(([a, b]) => Math.abs(a - X) < 52 && Math.abs(b - Y) < 15)) continue; used.push([X, Y]); tags.push([tx2, X, Y, bad]); const hw = (tx2.length * 7 + 6) * px; R.push([m.x + .5 - hw, m.y - .95 - 26 * px, 2 * hw, 26 * px]); }
  for (const j of jobs) { const [x, y] = xy(j.i), [w, h] = j.k === 'dig' || LINE[j.t] ? [1, 1] : Sim.size(j.t); R.push([x - .3, y - h + .7, w + .6, h + .6]); }
  const frames = []; { const at = (i, c, l) => { const b = Sim.bAt(s, i), [w, h] = b ? Sim.size(b.t) : [1, 1], [x, y] = xy(b ? b.i : i); frames.push([x, y - h + 1, w, h, c, l]); R.push([x - .1, y - h + .9, w + .2, h + .2]); }; if (!compact && !stroke && hov >= 0 && !(tool === 'build' && pick)) at(hov, '#e6decb99', .05); if (sheet && sheet.k === 'cell') at(sheet.i, '#f3ead5', .08); }
  const live = on || stroke || ghost || tool === 'build' && pick, now = R.map(r => pixels(r, k, tx, ty, VW, VH)).filter(Boolean), moved = SC.ox !== ox || SC.oy !== oy || SC.q !== q || SC.vw !== VW; SC.ox = ox; SC.oy = oy; SC.q = q; SC.vw = VW;
  const full = live || wasFull || moved || !fresh, P = full ? [[0, 0, VW, VH]] : merge([...dirty, ...now, ...fresh.map(([a, b, c, d]) => [Math.max(0, a), Math.max(0, b), Math.min(VW, c), Math.min(VH, d)]).filter(([a, b, c, d]) => c > a && d > b)]); dirty = now; wasFull = !!live;
  const paste = c => { cx.setTransform(1, 0, 0, 1, 0, 0); cx.imageSmoothingEnabled = q !== 1; for (const [a, b, c2, d] of P) if (q === 1) cx.drawImage(c, a - ox, b - oy, c2 - a, d - b, a, b, c2 - a, d - b); else cx.drawImage(c, ox, oy, c.width * q, c.height * q); cx.imageSmoothingEnabled = true; };
  paste(back); cx.imageSmoothingQuality = 'medium'; const world = () => cx.setTransform(k, 0, 0, k, tx, ty); world(); if (on) cx.globalAlpha = .6;
  for (const b of run) building(b, t); for (const p of men) { const m = smooth.get(p); if (!see(m.x - 1, m.y - 2, 3, 4)) continue; cx.save(); cx.translate(m.x + .5, m.y + 1); man(cx, p, t + p.k, m.up); cx.restore(); }
  cx.globalAlpha = 1; if (!on) { paste(front); world(); }
  if (on && !still) { cx.lineCap = 'round'; cx.setLineDash([.1, .6]); cx.lineDashOffset = -t * .9; cx.strokeStyle = '#fffbe9'; cx.lineWidth = .07; for (const p of dashes) cx.stroke(p); cx.setLineDash([]); }
  for (const j of jobs) order(j, see);
  if (compact && tool === 'build' && LINE[pick]) for (const b of s.b) if ((BLD[b.t].io || '').includes(pick)) { const [w, h] = Sim.size(b.t), [x, y] = xy(b.i), ok = Sim.link(s, b, pick), v = ok || still ? 0 : .12 + .1 * Math.sin(clock2 * 5); cx.strokeStyle = ok ? LINE[pick].col : '#fff6dc'; cx.lineWidth = ok ? .06 : .13; cx.strokeRect(x - v, y - h + 1 - v, w + 2 * v, h + 2 * v); }
  if (ghost) { const e = Sim.order(s, 'build', ghost.i, ghost.t, true), [w, h] = Sim.size(ghost.t), [x, y] = xy(ghost.i); cx.globalAlpha = .8; place(ghost.t, ghost.i, () => ART[ghost.t](cx, null, 0)); cx.globalAlpha = 1; cx.fillStyle = e ? '#a8422b66' : '#8fb08a44'; cx.fillRect(x, y - h + 1, w, h); cx.strokeStyle = e ? '#e58468' : '#e4f0d2'; cx.lineWidth = .09; cx.strokeRect(x, y - h + 1, w, h); }
  if (stroke) { cx.fillStyle = tool === 'dig' ? '#e0d5b455' : tool === 'cancel' ? '#a8422b77' : (LINE[pick] ? LINE[pick].col : '#9db8bd') + '88'; for (const i of stroke.cells) { const [x, y] = xy(i); cx.fillRect(x + .03, y + .03, .94, .94); } }
  else if (!compact && hov >= 0 && tool === 'build' && pick) { const e = Sim.order(s, 'build', hov, pick, true), [w, h] = Sim.size(pick), [x, y] = xy(hov); if (!LINE[pick]) { cx.globalAlpha = .6; place(pick, hov, () => ART[pick](cx, null, 0)); cx.globalAlpha = 1; } cx.fillStyle = e ? '#a8422b66' : '#8fb08a55'; cx.fillRect(x, y - h + 1, w, h); cx.strokeStyle = e ? '#d8735a' : '#cfe0c0'; cx.lineWidth = .06; cx.strokeRect(x, y - h + 1, w, h); }
  for (const [x, y, w, h, c, l] of frames) { cx.strokeStyle = c; cx.lineWidth = l; cx.strokeRect(x, y, w, h); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.font = '500 13px "Noto Sans TC",sans-serif'; cx.textAlign = 'center'; cx.lineJoin = 'round'; for (const [tx2, X, Y, bad] of tags) { cx.lineWidth = 4; cx.strokeStyle = bad ? '#7c2a19' : '#15110ecc'; cx.strokeText(tx2, X, Y); cx.fillStyle = '#ece4d0'; cx.fillText(tx2, X, Y); }
  if (stroke && compact && finger) { // 放大鏡：手指擋住的地方顯示在旁邊
    const [fx, fy] = finger, r = 54, X = Math.max(r + 8, Math.min(vw - r - 70, fx)), Y = fy > 180 ? fy - 105 : fy + 105, q = r / 1.5; cx.save(); cx.beginPath(); cx.arc(X, Y, r, 0, TAU); cx.clip(); cx.fillStyle = '#14100e'; cx.fillRect(X - r, Y - r, 2 * r, 2 * r); cx.drawImage(cv, (fx - q) * dpr, (fy - q) * dpr, 2 * q * dpr, 2 * q * dpr, X - r, Y - r, 2 * r, 2 * r); cx.restore(); cx.beginPath(); cx.arc(X, Y, r, 0, TAU); cx.strokeStyle = '#cfc5ab'; cx.lineWidth = 3; cx.stroke(); }
}
/* 跟不上時自動降低解析度，最低到一倍 */
const pace = { n: 0, t: 0, sim: 0, draw: 0, say: '還在量' };
function adapt(ms) { if (ms > 400 || document.hidden) { pace.n = pace.t = pace.sim = pace.draw = 0; return; } pace.t += ms; if (++pace.n < 50) return; const a = pace.t / pace.n; pace.say = `每秒 ${Math.round(1000 / a)} 格，每格計算 ${(pace.sim / pace.n).toFixed(1)} 毫秒、繪圖 ${(pace.draw / pace.n).toFixed(1)} 毫秒，解析度 ${cv.width}×${cv.height}`; pace.n = pace.t = pace.sim = pace.draw = 0; if (a > 27 && res > 1 && (devicePixelRatio || 1) > 1) { res = Math.max(1, Math.min(res, devicePixelRatio) - .35); size(); } }

/* ---------- 介面 ---------- */
const put = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; return true; } };
let held = false; addEventListener('pointerdown', () => held = true, true); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => held = false, 30), true);
const icons = root => root.querySelectorAll('canvas[data-a]').forEach(c => { const u = 104; c.width = c.height = u; const g = c.getContext('2d'), a = c.dataset.a; if (a[0] === '@') { const k = +a.slice(1); g.scale(u, u); g.translate(.5, 1.95); g.scale(.95, .95); man(g, { k, dir: 1, breath: 100, mood: 80, hp: 100 }, 1); } else { const [w, h] = Sim.size(a), m = u / (Math.max(w, h) + .35); g.scale(m, m); g.translate((u / m - w) / 2, (u / m - h) / 2 + .05); ART[a](g, null, 0); } });
const toast = m => { const t = $('#toast'); t.textContent = m; t.style.opacity = 1; clearTimeout(toast.t); toast.t = setTimeout(() => t.style.opacity = 0, 1900); };
const cost = t => Object.entries(BLD[t].cost).map(([k, v]) => RES[k] + ' ' + v).join('、'), pct = v => Math.round(v * 100), num = v => Math.floor(v + 1e-6);
const about = t => BLD[t].f || { e: '連接發電與用電設備', w: '輸送乾淨的水', d: '把污水送去淨水器', h: '把電解出的氫送去發電' }[t];
const LOOP = {
  o: ['氧', '#6fc4da', '再生設備產出的氧，除以大家吸掉的氧', s => Sim.loop(s, 'o') >= .8 ? '運作良好。' : !s.ran.grow && !s.ran.elec ? '挖來的藻總會用完。蓋培養槽，或用水電解。' : '再生設備產量不夠，檢查它們有沒有水和電。'],
  w: ['水', '#5aa6ea', '淨水器回收的水，除以各設備用掉的水', s => Sim.loop(s, 'w') >= .8 ? '運作良好。' : !s.ran.pure ? '用污水管把馬桶接到淨水器。' : '用水比回收多。電解機最耗水，可以先停用一台，或多蓋一座馬桶。'],
  f: ['糧', '#9abb58', '種植產量除以食量，存糧滿 12 份算達標', s => Sim.loop(s, 'f') >= .8 ? '運作良好。' : '大約三個人要兩個種植箱。淨水器產出的肥料能加速。'],
  e: ['電', '#e8b53c', '人力、氫、地熱發的電，除以用電', s => Sim.loop(s, 'e') >= .8 ? '運作良好。' : '燒煤不算再生。用電解機的氫發電，或蓋到地熱核心旁。']
};

const X = '<button class="x" data-x="close" aria-label="關閉">×</button>', C = { b: '#6fc4da', s: '#a892cc', f: '#9abb58', m: '#e8b53c', h: '#e0604a' };
const nameOf = i => { const b = Sim.bAt(s, i), ls = Object.keys(LINE).filter(q => s.L[q][i]); return Sim.PODC.includes(i) ? '生命艙' : b ? BLD[b.t].n : s.lad[i] ? '梯子' : ls.length && !s.g[i] ? ls.map(q => LINE[q].n).join('＋') : MAT[s.g[i]].n; };
const gasOf = i => s.c[i] > 0 ? `二氧化碳 ${Math.ceil(s.c[i])} g` : s.o[i] > 0 ? `氧 ${Math.ceil(s.o[i])} g` : '真空'; // 一格只有一種氣體
const state = b => b.run ? '運作中' : b.why || '閒置', fine = b => b.run || !b.why || /待命|可以/.test(b.why);
const PLACE = World.PLACE, goalNow = () => Sim.goals(s)[s.goal], how = small => (s.kind === 'hot' ? HOWHOT : small ? HOW2 : HOW)[s.goal], needKit = () => s.kits > 0 && s.p.some(p => !p.dead && (p.faint || p.breath < 40 || p.food < 8));
const kitBtn = () => `<button class="${needKit() ? 'new' : 'btn alt'}" data-x="kit">開補給箱，剩 ${s.kits} 個</button>`;
/* 所有小鎮的狀況：紅點代表有人危險或停電 */
const trouble = q => q.over ? '基地已停擺' : (Sim.alerts(q).find(a => a.bad) || {}).m || '';
const towns = () => PLACE.map((q, i) => { const T = w.towns[i], bad = T && trouble(T), b = `<button data-town="${i}" class="${i === w.cur ? 'on' : ''}" aria-pressed="${i === w.cur}" title="${bad || q.d}">${T ? '' : '＋'}${q.n}${bad ? '<i></i>' : ''}</button>`; return i ? `<button data-x="trunk" class="tk ${World.linked(w) && Object.values(w.dir).some(Boolean) ? 'go' : ''} ${sheet && sheet.k === 'trunk' ? 'on' : ''}">幹線</button>` + b : b; }).join('');
function flowNote(k) {
  const d = w.dir[k]; if (!d) return ''; const [i, j] = d > 0 ? [0, 1] : [1, 0], a = w.towns[i], b = w.towns[j], A = Sim.link(a, World.port(a), k), B = Sim.link(b, World.port(b), k), r = w.rate[k];
  if (!A || !B) return PLACE[A ? j : i].n + '的接口還沒接' + LINE[k].n; if (r > .01) return `每秒 ${r.toFixed(2)}`; return A.q <= A.cap * World.TRUNK[k].keep + 1 ? PLACE[i].n + '存量不多，先留著自用' : B.q >= B.cap * .94 ? PLACE[j].n + '已經滿了' : '正在開通';
}
function trunkHTML() {
  const head = `<div class="hd"><h2>兩座小鎮</h2>${X}</div>`, [a, b] = w.towns;
  if (!b) return head + `<p>熱岩鎮的地熱就在腳下，銅和煤也多，但是一點冰都沒有。你在那裡發電，再從溫帶鎮送水過去，兩邊才能都活下來。</p><p>你看著哪一座，哪一座就逐格計算。另一座會繼續運轉，離開時不會有人死，但可能撐到瀕死。</p><div class="row"><button class="btn" data-town="1">派三個人去熱岩鎮</button></div>`;
  const card = (T, i) => `<div class="tw"><b>${PLACE[i].n}${i === w.cur ? '（正在看）' : ''}</b><span>${T.p.filter(p => !p.dead).length} 人，餐點 ${num(T.r.food)}</span>${Object.entries(LOOP).map(([k, [n, c]]) => `<span class="mini"><i>${n}</i><span class="bar"><i style="width:${pct(Sim.loop(T, k))}%;background:${c}"></i></span></span>`).join('')}${trouble(T) ? `<em>${trouble(T)}</em>` : ''}</div>`;
  const no = w.towns.map((T, i) => World.port(T) ? '' : PLACE[i].n).filter(Boolean);
  const row = k => { const q = T => { const c = Sim.net(T)[k].list.reduce((v, n) => v + n.cap, 0); return c ? `${pct(Sim.total(T, k) / c)}%` : '沒接管線'; }; return `<div class="fl" style="--c:${LINE[k].col}"><b>${LINE[k].n.replace('管', '').replace('電線', '電')}</b><small>${q(a)}</small><span class="seg">${[[-1, '←'], [0, '停'], [1, '→']].map(([d, l]) => `<button data-flow="${k}" data-d="${d}" class="${w.dir[k] === d ? 'on' : ''}" aria-label="${LINE[k].n}${d ? '送往' + PLACE[d > 0 ? 1 : 0].n : '停止'}">${l}</button>`).join('')}</span><small>${q(b)}</small><p>${no.length ? '' : flowNote(k)}</p></div>`; };
  return head + `<div class="tws">${card(a, 0)}${card(b, 1)}</div>${no.length ? `<p>${no.join('和')}還沒有對外接口，蓋好並接上管線，幹線才會通。</p>${World.port(s) ? '' : '<div class="row"><button class="btn" data-pick="port">在這裡蓋對外接口</button></div>'}` : ''}<h3>幹線往哪邊送</h3>${Object.keys(World.TRUNK).map(row).join('')}`;
}
const span = g => { const m = Math.round(g * .6), h = m / 60 | 0; return (h ? h + ' 小時' : '') + (m % 60 || !h ? (h ? ' ' : '') + m % 60 + ' 分' : ''); };
function reportHTML() {
  const L = [['o', '氧', 1e-3, ' kg'], ['w', '水', 1, ''], ['e', '電', 1, ''], ['food', '餐點', 1, ''], ['algae', '藻', 1, ''], ['ice', '冰', 1, '']], f = (v, k) => (v * k).toFixed(k < 1 ? 1 : 0);
  return `<div class="hd"><h2>交班報告</h2>${X}</div><p>你離開了 ${report.real}，基地過了 ${(report.sec / DAY).toFixed(1)} 天${report.cap ? '（最多算 24 小時）' : ''}。</p>${report.towns.map((q, i) => q ? `<h3>${PLACE[i].n}</h3>${q.weak.length ? `<p class="wk">${q.weak.join('、')}快撐不住了。${i === w.cur ? '現在就要處理，不然 90 秒內會死。' : '你切過去之後有 90 秒可以救。'}</p>${i === w.cur && s.kits ? `<div class="row">${kitBtn()}</div>` : ''}` : ''}<div class="rp">${L.filter(([k]) => q.a[k] >= 1 || q.b[k] >= 1).map(([k, n, m, u]) => { const x = q.a[k], y = q.b[k], up = (y - x) * m; return `<span>${n}</span><span>${f(x, m)} → <b>${f(y, m)}${u}</b></span><i class="${up < -.5 ? 'dn' : up > .5 ? 'up' : ''}">${up < -.5 ? '減少' : up > .5 ? '增加' : '持平'}</i>`; }).join('')}</div>` : '').join('')}${report.gift ? '<p>今天的補給送到了，每座小鎮多一個補給箱。</p>' : ''}<div class="row"><button class="btn" data-x="close">知道了</button></div>`;
}
const slots = () => demo ? '<button class="btn alt" data-x="mine">回到我的存檔</button>' : '<button class="btn alt" data-x="demo">看兩座蓋好的小鎮</button>';
function sheetHTML() {
  const k = sheet.k;
  if (k === 'trunk') return trunkHTML(); if (k === 'report') return report ? reportHTML() : '';
  if (k === 'hello') return `<div class="hd"><h2>地底一口氣</h2>${X}</div><p>三個人掉進地底，只剩生命艙裡的一點氧。接好電、水、氧氣和食物，讓他們活下去。</p><div class="row"><button class="btn" data-x="close">從頭開始</button><button class="btn alt" data-x="demo">先看兩座蓋好的小鎮</button></div>`;
  if (k === 'loop') return `<div class="hd"><h2>四個循環</h2>${X}</div><p>最近一分鐘的自給率。四條都到 80% 並維持一天，基地就能自給自足。</p>${Object.entries(LOOP).map(([f, [n, c, d, tip]]) => `<div style="display:flex;justify-content:space-between;margin-top:12px"><b>${n}</b><b>${pct(Sim.loop(s, f))}%</b></div><span class="bar"><i style="width:${pct(Sim.loop(s, f))}%;background:${c}"></i></span><p>${d}。${tip(s)}</p>`).join('')}`;
  if (k === 'goal') { const g = goalNow(); return `<div class="hd"><h2>${g ? g.t : '基地已經自給自足'}</h2>${X}</div><p>${g ? how(1) : '可以繼續擴建，或到另一座小鎮幫忙。'}</p>`; }
  if (k === 'crew') return `<div class="hd"><h2>人員</h2>${X}</div>${s.p.map((p, i) => `<button class="who" data-man="${i}" style="opacity:${p.dead ? .4 : 1}"><canvas data-a="@${p.k}"></canvas><span><b>${p.n}</b> <small>${p.dead ? '已離開' : p.say}</small>${p.pt && !p.dead ? '<em>可加點</em>' : ''}<span class="bar"><i style="width:${Math.ceil(Math.min(p.breath, p.hp) / 5) * 5}%;background:${C.b}"></i></span></span></button>`).join('')}<div class="row">${kitBtn()}</div>`;
  if (k === 'menu' && compact) return `<div class="hd"><h2>精簡模式</h2>${X}</div><p>單指移動畫面，兩指縮放。點設備看狀態。</p><p>流暢度：${pace.say}</p><div class="kv">${Object.entries(RES).map(([q, n]) => `<span>${n} ${num(s.r[q])}</span>`).join('')}</div><div class="row">${slots()}<button class="btn" data-x="mode">切換到全模式</button>${sheet.sure ? '<button class="btn red" data-x="new">確定，兩座小鎮都重來</button>' : '<button class="btn alt" data-x="sure">重新開始</button>'}</div>`;
  if (k === 'menu') return `<div class="hd"><h2>操作</h2>${X}</div><div class="st" style="grid-template-columns:auto 1fr">${[['左鍵', '選取、拖出範圍或管線'], ['右鍵', '拖曳移動，點一下取消工具'], ['滾輪', '縮放'], ['WASD', '移動畫面'], ['F／C', '挖掘／取消'], ['1–5', '建造分類'], ['Z X V B', '切換檢視'], ['空白鍵', '暫停'], ['H', '回到生命艙'], ['觸控', '單指依工具操作，兩指縮放']].map(([a, b]) => `<b style="text-align:left">${a}</b><span>${b}</span>`).join('')}</div><p>流暢度：${pace.say}</p><div class="row">${kitBtn()}${slots()}<button class="btn" data-x="mode">切換到精簡模式</button>${sheet.sure ? '<button class="btn red" data-x="new">確定，兩座小鎮都重來</button><button class="btn alt" data-x="keep">繼續玩</button>' : '<button class="btn alt" data-x="sure">重新開始</button>'}</div>`;
  if (k === 'offer' && s.offer) return `<div class="hd"><h2>有三個人想加入</h2>${X}</div><p>多一個人就多一份消耗。</p>${s.offer.map((o, i) => `<div style="display:flex;align-items:center;gap:10px;margin-top:6px"><b style="width:44px">${o.n}</b><span style="flex:1">${Object.entries(o.sk).map(([a, b]) => SK[a] + ' ' + b).join('、')}</span><button class="btn" data-hire="${i}">收留</button></div>`).join('')}<div class="row"><button class="btn alt" data-hire="-1">這次都不收</button></div>`;
  if (k === 'man') { const p = s.p[sheet.i]; if (!p) return ''; return `<div class="hd"><h2>${p.n}　${p.lv} 級</h2>${X}</div>${p.dead ? '<p>已經離開了。</p>' : `<p>${p.say || '待命'}，所在位置 ${Math.round(s.T[p.i])}°C</p><div class="st">${[['呼吸', p.breath, C.b], ['體力', p.stam, C.s], ['飽足', p.food, C.f], ['心情', p.mood, C.m], ['健康', p.hp, C.h]].map(([n, v, c]) => `<span>${n}</span><span class="bar"><i style="width:${num(v)}%;background:${c}"></i></span><b>${num(v)}</b>`).join('')}</div><b>優先做</b><div class="row" style="margin-top:4px">${[['any', '都可以'], ['dig', '挖掘'], ['build', '建造']].map(([a, n]) => `<button class="btn ${p.role === a ? '' : 'alt'}" data-role="${a}">${n}</button>`).join('')}</div><div style="margin-top:12px"><b>${p.pt ? `技能，有 ${p.pt} 點可以加` : '技能，做事就會升級'}</b></div><div class="row" style="margin-top:4px">${Object.entries(SK).map(([a, n]) => p.pt ? `<button class="btn" data-sk="${a}">${n} ${p.sk[a]} ＋</button>` : `<span class="tag">${n} ${p.sk[a]}</span>`).join('')}</div>`}`; }
  if (k === 'cell') { const i = sheet.i, b = Sim.bAt(s, i), ls = Object.keys(LINE).filter(q => s.L[q][i]), j = s.j.filter(q => q.i === i || q.k === 'build' && !LINE[q.t] && Sim.foot(q.t, q.i).includes(i)), io = b && BLD[b.t].io || '';
    return `<div class="hd"><h2>${nameOf(i)}</h2>${X}</div><p>${Sim.PODC.includes(i) ? '大家在這裡吃飯和療傷，新夥伴也從這裡來。' : b ? about(b.t) : ''}</p><div class="kv">${b ? `<span class="${fine(b) ? '' : 'bad'}">${state(b)}</span>` : ''}${b && b.t === 'farm' ? `<span>生長 ${pct(b.g)}%</span>` : ''}${[...io].map(q => { const n = Sim.link(s, b, q); return `<span class="${n || BLD[b.t].any ? '' : 'bad'}">${LINE[q].n} ${n ? num(n.q) + '/' + n.cap : '未接'}</span>`; }).join('')}${!b ? ls.map(q => { const M = Sim.net(s)[q], n = M.list[M.id[i]]; return `<span>${LINE[q].n} ${num(n.q)}/${n.cap}</span>`; }).join('') : ''}<span>${Math.round(s.T[i])}°C</span>${s.g[i] ? '' : `<span class="${s.o[i] < 220 ? 'bad' : ''}">${gasOf(i)}</span>`}${j.slice(0, 3).map(q => `<span class="${q.why ? 'bad' : ''}">${q.k === 'dig' ? '待挖掘' : '待建造' + BLD[q.t].n}${q.why ? '：' + q.why : ''}</span>`).join('')}</div><div class="row">${compact ? [...io].filter(q => !Sim.link(s, b, q)).map(q => `<button class="btn" style="background:${LINE[q].col}" data-pick="${q}">接${LINE[q].n}</button>`).join('') : ''}${b ? `<button class="btn ${compact ? 'alt' : ''}" data-x="onoff">${b.on ? '停用' : '啟用'}</button><button class="btn alt" data-rm="${b.t}">拆除，退一半材料</button>` : s.lad[i] ? '<button class="btn alt" data-rm="ladder">拆梯子</button>' : ''}${ls.map(q => `<button class="btn alt" data-rm="${q}">拆這格${LINE[q].n}</button>`).join('')}${j.length ? '<button class="btn alt" data-x="cancel">取消指令</button>' : ''}</div>`; }
  return '';
}
function hoverCard() {
  const el = $('#hover'); if (compact || !mouse || hov < 0 || stroke && !LINE[pick]) { el.hidden = true; return; } let h = '';
  if (tool === 'build' && pick) { const e = Sim.order(s, 'build', hov, pick, true); h = `<b>${BLD[pick].n}</b><div>${cost(pick)}</div>${e ? `<div class="bad">${e}</div>` : ''}`; }
  else { const b = Sim.bAt(s, hov), p = s.p.find(p => !p.dead && (p.i === hov || p.i - W === hov)), j = s.j.find(q => q.i === hov && q.why); h = `<b>${p ? p.n + '，' + (p.say || '待命') : nameOf(hov)}</b>${b ? `<div class="${fine(b) ? '' : 'bad'}">${state(b)}</div>` : ''}<div>${Math.round(s.T[hov])}°C${s.g[hov] ? '' : `　${gasOf(hov)}`}</div>${j ? `<div class="bad">${j.why}</div>` : ''}`; }
  el.hidden = false; put(el, h); el.style.left = Math.min(vw - el.offsetWidth - 8, mouse[0] + 18) + 'px'; el.style.top = Math.min(vh - el.offsetHeight - 8, mouse[1] + 18) + 'px';
}
function ui(force) {
  if (force) check = true;
  document.body.classList.toggle('compact', compact); if (compact) return uiSmall(force);
  const day = Math.floor(s.t / DAY) + 1; put($('#day'), `第 ${day} 天`); if (!held || force) put($('#town'), towns()); $('#clock i').style.width = s.t % DAY / DAY * 100 + '%';
  put($('#spd'), [[0, 'Ⅱ', '暫停'], [1, '1×', '一倍速'], [2, '2×', '兩倍速'], [4, '4×', '四倍速']].map(([v, l, a]) => `<button data-spd="${v}" aria-label="${a}" class="${speed === v ? 'on' : ''}">${l}</button>`).join('') + '<button data-x="menu" aria-label="操作說明">？</button>');
  put($('#res'), Object.entries(RES).map(([k, n]) => `<span class="${(k === 'food' && s.r.food < 2) || (k === 'algae' && s.r.algae < 5) ? 'low' : ''}">${n}<b>${num(s.r[k])}</b></span>`).join(''));
  put($('#loop'), Object.entries(LOOP).map(([k, [n, c]]) => { const v = pct(Sim.loop(s, k)); return `<span><span>${n}<b>${v}%</b></span><span class="bar"><i style="width:${v}%;background:${c}"></i></span></span>`; }).join(''));
  const g = goalNow(); put($('#goal'), g ? `<small><span>目前目標</span><span>${Math.min(g.need, g.v(s))}/${g.need}</span></small><h2>${g.t}</h2><p>${how()}</p>` : '<h2>基地已經自給自足</h2><p>可以繼續擴建，或到另一座小鎮幫忙。</p>');
  if (sheet && sheet.k === 'offer' && !s.offer) sheet = null;
  if (!held || force) {
    put($('#al'), (needKit() ? kitBtn() : '') + (s.offer ? '<button class="new" data-x="offer">有人想加入</button>' : '') + Sim.alerts(s).slice(0, 4).map(a => `<button data-go="${a.i}" class="${a.bad ? 'bad' : ''}">${a.m}${left(a)}</button>`).join(''));
    if (put($('#crew'), s.p.map((p, i) => `<button class="pan ${sheet && sheet.k === 'man' && sheet.i === i ? 'on' : ''}" data-man="${i}" style="opacity:${p.dead ? .4 : 1}" aria-label="${p.n}"><canvas data-a="@${p.k}"></canvas><span class="t">${p.pt && !p.dead ? '<em>可加點</em>' : ''}<b>${p.n}</b><small>${p.dead ? '' : p.say}</small></span><span class="bars">${[[p.breath, C.b], [p.hp, C.h]].map(([v, c]) => `<span class="bar"><i style="width:${Math.ceil(v / 5) * 5}%;background:${c}"></i></span>`).join('')}</span></button>`).join(''))) icons($('#crew'));
    const sh = $('#sheet'); sh.hidden = !sheet; if (sheet && put(sh, sheetHTML())) icons(sh);
  }
  put($('#view'), [['none', '一般'], ['gas', '氣體'], ['heat', '溫度'], ['pipe', '管線']].map(([v, n]) => `<button data-view="${v}" class="${view === v ? 'on' : ''}">${n}</button>`).join(''));
  put($('#tool'), `<button data-tool="dig" class="${tool === 'dig' ? 'on' : ''}">挖掘<kbd>F</kbd></button><button data-tool="cancel" class="${tool === 'cancel' ? 'on' : ''}">取消<kbd>C</kbd></button>` + TABS.map((n, i) => `<button data-tab="${i}" class="${tab === i || tool === 'build' && pick && tab < 0 && BLD[pick].tab === i ? 'on' : ''}">${n}<kbd>${i + 1}</kbd></button>`).join(''));
  const m = $('#menu'); m.hidden = tab < 0; if (tab >= 0 && put(m, Object.keys(BLD).filter(t => BLD[t].tab === tab).map(t => `<button data-pick="${t}" title="${about(t)}" class="${Sim.afford(s, t) ? '' : 'no'} ${pick === t ? 'on' : ''}"><canvas data-a="${t}"></canvas><b>${BLD[t].n}</b><small>${cost(t)}</small></button>`).join(''))) icons(m);
  let h = ''; if (tool === 'dig') h = '拖出要挖的範圍。按右鍵結束。'; if (tool === 'cancel') h = '拖過挖掘記號或藍圖來取消。拆設備請直接點它。';
  if (tool === 'build' && pick && tab < 0) { const io = LINE[pick] || BLD[pick].any ? '' : BLD[pick].io || ''; h = `<b>${BLD[pick].n}</b>${about(pick)}${io ? '。要接：' + [...io].map(k => `<button data-pick="${k}">${LINE[k].n}</button>`).join('') : ''}`; } put($('#hint'), h);
  ending(day);
}
function ending(day) {
  if ((s.over || s.won) && !endSeen) { endSeen = true; const other = w.towns.findIndex((q, i) => q && i !== w.cur && !q.over); $('#end').hidden = false; $('#end').innerHTML = `<div class="pan"><h1>${s.over ? '最後一口氣' : '四環閉合'}</h1><p>${s.over ? `${PLACE[w.cur].n}撐到第 ${day} 天。通常是氧或電先斷，下次早點接好製氧機。` : `第 ${day} 天，${PLACE[w.cur].n}能自給自足了。還有 ${s.p.filter(p => !p.dead).length} 個人在這裡生活。`}</p><div class="row">${s.over ? '<button class="btn" data-x="again">重建這座小鎮</button>' + (other >= 0 ? `<button class="btn alt" data-town="${other}">回${PLACE[other].n}</button>` : '') : '<button class="btn" data-x="on">繼續經營</button>'}</div></div>`; }
}
/* 精簡模式：同一套模擬，只留最急的事和四個動作 */
const AL = () => Sim.alerts(s), left = a => a.left === undefined ? '' : `，剩 ${Math.max(0, Math.ceil(a.left))} 秒`;
function uiSmall(force) {
  const day = Math.floor(s.t / DAY) + 1; put($('#day'), `第 ${day} 天`); if (!held || force) put($('#town'), towns());
  put($('#spd'), `<button data-spd="${speed ? 0 : 1}" class="${speed ? '' : 'on'}" aria-label="${speed ? '暫停' : '開始'}">${speed ? 'Ⅱ' : '▶'}</button><button data-spd="${speed === 1 ? 2 : speed === 2 ? 4 : 1}" aria-label="速度">${speed || 1}×</button>`);
  put($('#loop'), Object.entries(LOOP).map(([k, [n, c]]) => { const v = pct(Sim.loop(s, k)); return `<span><span>${n}<b>${v}</b></span><span class="bar"><i style="width:${v}%;background:${c}"></i></span></span>`; }).join(''));
  const g = goalNow(); put($('#goal'), g ? `<b>${g.t}</b><small>${Math.min(g.need, g.v(s))}/${g.need}</small>` : '<b>基地已經自給自足</b>');
  if (sheet && sheet.k === 'offer' && !s.offer) sheet = null;
  if (!held || force) {
    const a = AL(), top = a.find(q => q.bad) || a[0]; put($('#al'), (needKit() ? kitBtn() : '') + (s.offer ? '<button class="new" data-x="offer">有人想加入</button>' : '') + (top ? `<button data-go="${top.i}" class="${top.bad ? 'bad' : ''}">${top.m}${left(top)}</button>` : ''));
    const sh = $('#sheet'); sh.hidden = !sheet; if (sheet && put(sh, sheetHTML())) icons(sh);
  }
  const pts = s.p.some(p => p.pt && !p.dead); put($('#crew'), `<button class="pan ${pts ? 'pt' : ''}" data-x="crew">人員</button><button class="pan" data-view="${{ none: 'gas', gas: 'heat', heat: 'none', pipe: 'none' }[view]}">${{ none: '一般', gas: '氣體', heat: '溫度', pipe: '管線' }[view]}</button><button class="pan" data-x="menu">選單</button>`);
  const pipe = tool === 'build' && LINE[pick]; put($('#tool'), [['dig', '挖掘', tool === 'dig'], ['build', '建造', tab >= 0 || tool === 'build' && pick && !pipe], ['pipe', '管線', pipe], ['undo', '復原', false]].map(([k, n, on]) => `<button data-c="${k}" class="${on ? 'on' : ''}" ${k === 'undo' && !batch.length ? 'style="opacity:.4"' : ''}>${n}</button>`).join(''));
  const m = $('#menu'); m.hidden = tab < 0; if (tab >= 0 && put(m, `<div class="cats">${TABS.map((n, i) => i === 1 ? '' : `<button data-tab="${i}" class="${tab === i ? 'on' : ''}">${n}</button>`).join('')}</div><div class="cards">${Object.keys(BLD).filter(t => (t === 'tank' ? 4 : t === 'port' ? 0 : BLD[t].tab) === tab && !LINE[t]).map(t => `<button data-pick="${t}" class="${Sim.afford(s, t) ? '' : 'no'}"><canvas data-a="${t}"></canvas><b>${BLD[t].n}</b><small>${cost(t)}</small></button>`).join('')}</div>`)) icons(m);
  let h = ''; if (ghost) { const e = Sim.order(s, 'build', ghost.i, ghost.t, true); h = `<span><b>${BLD[ghost.t].n}</b>${e || about(ghost.t)}</span><button class="btn alt" data-x="drop">放棄</button><button class="btn" data-x="ok" ${e ? 'style="opacity:.4"' : ''}>蓋在這裡</button>`; }
  else if (pipe) h = Object.keys(LINE).map(k => `<button class="btn kind ${k === pick ? 'on' : ''}" style="--c:${LINE[k].col}" data-pick="${k}">${LINE[k].n}</button>`).join('') + '<button class="btn alt" data-x="done">完成</button>';
  else if (tool === 'dig') h = '<span>拖出要挖的範圍，兩指移動畫面</span><button class="btn alt" data-x="done">完成</button>'; else if (tool === 'build' && pick) h = `<span><b>${BLD[pick].n}</b>用手指拖出一條線</span><button class="btn alt" data-x="done">完成</button>`;
  put($('#hint'), h); $('#hint').style.display = h && tab < 0 ? '' : 'none'; ending(day);
}
const danger = () => { // 危險持續幾秒才自動暫停，剛蓋好還沒供電的設備不算
  const now = new Set(); for (const a of AL()) if (a.bad) { now.add(a.m); const q = seen[a.m] = seen[a.m] || { from: s.t }; if (compact && speed && !q.told && !s.p.some(p => p.lim && p.faint && !p.dead) && s.t - q.from > (a.m === '設備沒電' ? 15 : 1)) { q.told = true; speed = 0; toast(a.m + '，已自動暫停'); ui(true); } }
  for (const m in seen) if (!now.has(m) && s.t - (seen[m].gone = seen[m].gone || s.t) > 20) delete seen[m]; else if (now.has(m)) seen[m].gone = 0;
};
/* 離手指最近、可以接這種管線的東西：設備、既有管線或藍圖 */
function near(x, y, k, r = 1.7) {
  let best = -1, bd = r; const t = (i, bonus = 0) => { const [a, b] = xy(i), d = Math.hypot(a + .5 - x, b + .5 - y) - bonus; if (d < bd) { bd = d; best = i; } };
  for (const b of s.b) if ((BLD[b.t].io || '').includes(k)) Sim.foot(b.t, b.i).forEach(i => t(i, .3)); for (const j of s.j) if (j.t === k) t(j.i); else if (j.k === 'build' && !LINE[j.t] && (BLD[j.t].io || '').includes(k)) Sim.foot(j.t, j.i).forEach(i => t(i, .3));
  for (let i = 0; i < N; i++) if (s.L[k][i]) t(i); return best;
}
/* 自動走線：空地便宜、穿土較貴、少轉彎，能沿用舊管就沿用 */
function route(a, b, k) {
  const D = [1, -1, W, -W], cost = new Int32Array(N * 4).fill(1e9), from = new Int32Array(N * 4).fill(-1), Q = [[]]; for (let d = 0; d < 4; d++) { cost[a * 4 + d] = 0; Q[0].push(a * 4 + d); }
  for (let c = 0; c < Q.length; c++) for (const q of Q[c] || []) {
    if (cost[q] < c) continue; const i = q >> 2, d = q & 3; if (i === b) { const r = []; for (let u = q; u >= 0; u = from[u]) r.push(u >> 2); return r.reverse(); }
    for (let e = 0; e < 4; e++) { const n = i + D[e]; if (n < 0 || n >= N || s.g[n] === 7 || s.g[n] === 8) continue; const v = c + (s.L[k][n] ? 1 : s.g[n] ? 8 : 2) + (e === d ? 0 : 1), u = n * 4 + e; if (v < cost[u]) { cost[u] = v; from[u] = q; (Q[v] = Q[v] || []).push(u); } }
  }
  return [a];
}
function snapGhost(x, y, r) { const [w, h] = Sim.size(ghost.t); let best = -1, bd = r; for (let i = 0; i < N; i++) { const [a, b] = xy(i), d = Math.hypot(a + w / 2 - x, b + 1 - h / 2 - y); if (d < bd && !Sim.order(s, 'build', i, ghost.t, true)) { bd = d; best = i; } } if (best < 0) { const a = Math.round(x - w / 2), b = Math.round(y + h / 2 - 1); if (a >= 0 && b >= 0 && a < W && b < H) best = b * W + a; } if (best >= 0) ghost.i = best; }
const batching = f => { const id = s.id; f(); const n = s.j.filter(j => j.id >= id).map(j => j.id); if (n.length) { batch.push(n); if (batch.length > 20) batch.shift(); } return n.length; };
function undo() { while (batch.length) { const q = new Set(batch.pop()), L = s.j.filter(j => q.has(j.id)); if (L.length) { s.j = s.j.filter(j => !q.has(j.id)); s.p.forEach(p => { if (p.act && p.act.job && q.has(p.act.job.id)) p.act = p.path = null; }); return toast('已收回 ' + L.length + ' 個指令'); } } toast('沒有可以收回的指令'); }
function setMode(v) { compact = v; try { localStorage.setItem(MODE, v ? 'small' : 'full'); } catch { } for (const q of ['#day', '#spd', '#loop', '#goal', '#al', '#crew', '#tool', '#menu', '#hint', '#sheet', '#town']) $(q)._h = null; $('#hint').style.display = ''; ghost = null; sheet = null; setTool('look'); ui(true); }
function setTool(t) { ghost = null; tool = t; tab = -1; if (t !== 'build') { pick = null; if (view === 'pipe') view = 'none'; } if (t !== 'look') sheet = null; }
function setTab(i) { tab = tab === i ? -1 : i; if (tab >= 0) { tool = 'build'; pick = null; } else if (!pick) tool = 'look'; }
function setView(v) { view = v; air(); light(); }
document.body.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, x = d.x;
  if (compact) {
    if (d.c === 'dig') setTool(tool === 'dig' ? 'look' : 'dig'); if (d.c === 'build') { const o = tab >= 0; setTool('look'); if (!o) { tab = 0; sheet = null; } } if (d.c === 'undo') undo();
    if (d.c === 'pipe') { if (tool === 'build' && LINE[pick]) setTool('look'); else { ghost = null; tool = 'build'; pick = 'e'; tab = -1; sheet = null; setView('pipe'); } }
    if (d.tab) { tab = +d.tab; ui(true); return; } if (x === 'done' || x === 'drop') setTool('look'); if (x === 'crew') { sheet = sheet && sheet.k === 'crew' ? null : { k: 'crew' }; } if (b.id === 'goal') sheet = sheet && sheet.k === 'goal' ? null : { k: 'goal' };
    if (x === 'ok') { const e = Sim.order(s, 'build', ghost.i, ghost.t, true); if (e) { toast(e); return; } const t = ghost.t, io = BLD[t].any ? '' : BLD[t].io || ''; batching(() => Sim.order(s, 'build', ghost.i, t)); toast(Sim.afford(s, t) ? BLD[t].n + '已排入' : '已排入，材料夠了就會蓋'); setTool('look'); if (io) { tool = 'build'; pick = io[0]; setView('pipe'); } ui(true); return; }
  }
  if (d.town) { $('#end').hidden = true; visit(+d.town); return; } if (d.flow) w.dir[d.flow] = +d.d;
  if (x === 'trunk') { if (tool !== 'look') setTool('look'); tab = -1; sheet = sheet && sheet.k === 'trunk' ? null : { k: 'trunk' }; } if (x === 'kit') { if (Sim.kit(s)) toast('補給箱打開了，每個人都喘過氣來'); else toast('補給箱用完了，明天會再送來'); }
  if (x === 'demo' || x === 'mine') { store(); demo = x === 'demo'; try { localStorage.setItem(SLOT, demo ? 'demo' : ''); } catch { } open(); return; }
  if (x === 'again') { $('#end').hidden = true; w.towns[w.cur] = Sim.create(Date.now() % 99991, PLACE[w.cur].kind); enter(); store(); return; }
  if (x === 'mode') { setMode(!compact); return; }
  if (d.spd) speed = +d.spd; if (b.id === 'loop') sheet = sheet && sheet.k === 'loop' ? null : { k: 'loop' }; if (d.view) setView(d.view);
  if (d.tool) setTool(tool === d.tool ? 'look' : d.tool); if (d.tab) setTab(+d.tab);
  if (d.pick) { pick = d.pick; tool = 'build'; tab = -1; sheet = null; setView(LINE[pick] || BLD[pick].io ? 'pipe' : view === 'pipe' ? 'none' : view); }
  if (d.pick && compact && !LINE[pick] && !BLD[pick].line) { ghost = { t: pick, i: POD }; snapGhost(cam.x, cam.y, 14); }
  if (d.man) { sheet = { k: 'man', i: +d.man }; if (tool !== 'look') setTool('look'); focus(s.p[+d.man].i); } if (d.go) focus(+d.go);
  if (d.hire) { Sim.recruit(s, +d.hire); sheet = null; } if (d.role) s.p[sheet.i].role = d.role; if (d.sk) Sim.train(s.p[sheet.i], d.sk); if (d.rm) { const q = Sim.bAt(s, sheet.i); Sim.demolish(s, q ? q.i : sheet.i, d.rm); }
  if (x === 'close') sheet = null; if (x === 'offer') sheet = { k: 'offer' }; if (x === 'menu') sheet = sheet && sheet.k === 'menu' ? null : { k: 'menu' };
  if (x === 'onoff') { const q = Sim.bAt(s, sheet.i); q.on = !q.on; } if (x === 'cancel') Sim.order(s, 'cancel', sheet.i);
  if (x === 'sure') sheet.sure = 1; if (x === 'keep') sheet.sure = 0; if (x === 'on') $('#end').hidden = true;
  if (x === 'new') { $('#end').hidden = true; start(demo ? World.demo() : World.create(Date.now() % 99991)); store(); }
  held = false; b.blur(); ui(true);
});
function focus(i) { const [x, y] = xy(i); cam.x = x + .5; cam.y = y; clamp(); }
function clamp() { cam.z = Math.max(Math.max(vw / W, vh / H) * .8, Math.min(80, cam.z)); const a = vw / cam.z / 2, b = vh / cam.z / 2; cam.x = a * 2 > W ? W / 2 : Math.max(a - 4, Math.min(W - a + 4, cam.x)); cam.y = b * 2 > H ? H / 2 : Math.max(b - 2, Math.min(H - b + 2, cam.y)); }

/* ---------- 滑鼠與鍵盤 ---------- */
const P = new Map(), keys = new Set(); let pan = null, moved = false;
const toMap = e => [(e.clientX - vw / 2) / cam.z + cam.x, (e.clientY - vh / 2) / cam.z + cam.y], cellAt = e => { const [x, y] = toMap(e).map(Math.floor); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; }, drag = () => tool === 'dig' || tool === 'cancel' || tool === 'build' && pick;
function grow(i) {
  if (i < 0 || !stroke) return; const [ax, ay] = xy(stroke.from), [bx, by] = xy(i), c = new Set(), l = tool === 'build' && BLD[pick].line;
  if (tool === 'dig' || tool === 'cancel') for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) c.add(y * W + x);
  else if (l === 'v') for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++) c.add(y * W + ax);
  else if (l === 'h') for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++) c.add(ay * W + x);
  else if (l === 'p') { const a = [...stroke.cells], k = a.indexOf(i); if (k >= 0) { stroke.cells = new Set(a.slice(0, k + 1)); return; } a.forEach(q => c.add(q)); let [x, y] = xy(a.at(-1)); while (x !== bx || y !== by) { if (Math.abs(bx - x) >= Math.abs(by - y)) x += Math.sign(bx - x); else y += Math.sign(by - y); c.add(y * W + x); } }
  else { stroke.from = i; c.add(i); }
  stroke.cells = c;
}
function commit() {
  if (compact) {
    const S = stroke, cells = [...S.cells]; stroke = null; let err = ''; if (S.auto && cells.length < 2) return ui(true);
    const n = batching(() => cells.forEach(i => { if (S.auto && s.L[pick][i]) return; const e = tool === 'build' ? Sim.order(s, 'build', i, pick) : Sim.order(s, tool, i); err = err || e; }));
    if (S.auto) { const q = Object.values(BLD[pick].cost)[0] * n, r = Object.keys(BLD[pick].cost)[0], b = Sim.bAt(s, S.to); toast(n ? `${b && (BLD[b.t].io || '').includes(pick) ? '接到' + BLD[b.t].n + '，' : ''}${n} 格，用${RES[r]} ${q}` : '這裡本來就接好了'); } else toast(n ? `已排入 ${n} 格` : err); return ui(true);
  }
  const cells = [...stroke.cells]; let ok = 0, err = ''; stroke = null;
  for (const i of cells) { const e = tool === 'build' ? Sim.order(s, 'build', i, pick) : Sim.order(s, tool, i); if (e) err = err || e; else ok++; }
  if (!ok && err) toast(err); else if (tool === 'build' && ok && !Sim.afford(s, pick)) toast('已排入，材料夠了就會蓋'); ui(true);
}
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  try { cv.setPointerCapture(e.pointerId); } catch { } P.set(e.pointerId, e); moved = false; if (!compact && tab >= 0 && !pick) { tab = -1; tool = 'look'; ui(true); }
  if (P.size === 2) { stroke = null; const [a, b] = [...P.values()]; pan = { two: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), z: cam.z }; return; }
  if (compact && e.button === 0) {
    const [x, y] = toMap(e); finger = [e.clientX, e.clientY]; $('#toast').style.opacity = 0;
    if (ghost) { const [w, h] = Sim.size(ghost.t), [a, b] = xy(ghost.i); pan = x > a - 1 && x < a + w + 1 && y > b - h && y < b + 2 ? { hold: [a + w / 2 - x, b + 1 - h / 2 - y] } : { x: e.clientX, y: e.clientY, b: 0 }; return; }
    if (tool === 'build' && LINE[pick]) { const i = near(x, y, pick); if (i >= 0) stroke = { from: i, cells: new Set([i]), auto: 1 }; else pan = { x: e.clientX, y: e.clientY, b: 0 }; return; }
  }
  if (e.button === 0 && drag()) { const i = cellAt(e); if (i >= 0) stroke = { from: i, cells: new Set([i]) }; } else pan = { x: e.clientX, y: e.clientY, b: e.button };
});
cv.addEventListener('pointermove', e => {
  mouse = [e.clientX, e.clientY]; hov = cellAt(e); if (!P.has(e.pointerId)) return; const p0 = P.get(e.pointerId); P.set(e.pointerId, e);
  if (pan && pan.two) { const [a, b] = [...P.values()]; if (b) { zoomAt = performance.now(); cam.z = pan.z * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pan.two; clamp(); } return; }
  finger = [e.clientX, e.clientY];
  if (stroke && stroke.auto) { const [x, y] = toMap(e), n = near(x, y, pick, 1.2), i = n >= 0 ? n : hov; if (i >= 0 && i !== stroke.to) { stroke.to = i; stroke.end = n >= 0; stroke.cells = new Set(route(stroke.from, i, pick)); } return; }
  if (pan && pan.hold) { const [x, y] = toMap(e); snapGhost(x + pan.hold[0], y + pan.hold[1], 1.6); ui(true); return; }
  if (stroke) return grow(hov); if (!pan) return; if (Math.hypot(e.clientX - pan.x, e.clientY - pan.y) > 5) moved = true; if (moved) { cam.x -= (e.clientX - p0.clientX) / cam.z; cam.y -= (e.clientY - p0.clientY) / cam.z; clamp(); }
});
cv.addEventListener('pointerup', e => { if (!P.delete(e.pointerId)) return; if (stroke) return commit(); if (pan && pan.hold) { pan = null; return; } if (ghost && pan && !moved && !pan.two) { const [x, y] = toMap(e); snapGhost(x, y, 2.5); pan = null; ui(true); return; } if (pan && !moved && !pan.two) { if (pan.b === 2) { if (tool !== 'look') setTool('look'); else sheet = null; ui(true); } else if (pan.b === 0) tap(e); } if (!P.size) pan = null; });
cv.addEventListener('pointercancel', e => { P.delete(e.pointerId); stroke = null; pan = null; }); cv.addEventListener('pointerleave', () => { if (!P.size) { mouse = null; hov = -1; } });
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, y] = toMap(e); zoomAt = performance.now(); cam.z *= Math.exp(-e.deltaY * .0014); clamp(); cam.x = x - (e.clientX - vw / 2) / cam.z; cam.y = y - (e.clientY - vh / 2) / cam.z; clamp(); }, { passive: false });
function tap(e) { const i = cellAt(e); if (i < 0) return; const [x, y] = toMap(e), k = s.p.findIndex(p => !p.dead && Math.abs(p.x + .5 - x) < .5 && y > p.y - .9 && y < p.y + 1); if (compact && tab >= 0) { tab = -1; tool = 'look'; ui(true); return; } const was = sheet; sheet = compact && was && was.k === 'man' && Sim.bAt(s, i) ? { k: 'cell', i } : k >= 0 ? { k: 'man', i: k } : compact && (was || !(Sim.bAt(s, i) || Sim.PODC.includes(i) || s.lad[i] || s.j.some(j => j.i === i))) ? null : { k: 'cell', i }; ui(true); }
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (/^[wasd]$|^arrow/.test(k)) { keys.add(k); e.preventDefault(); return; }
  if (k === ' ') { e.preventDefault(); speed = speed ? 0 : 1; } else if (k === 'f') setTool(tool === 'dig' ? 'look' : 'dig'); else if (k === 'c') setTool(tool === 'cancel' ? 'look' : 'cancel'); else if (k >= '1' && k <= '5') setTab(+k - 1); else if (k === 'escape') { if (tool !== 'look') setTool('look'); else sheet = null; } else if (k === 'h') focus(POD); else if ({ z: 1, x: 1, v: 1, b: 1 }[k]) setView({ z: 'none', x: 'gas', v: 'heat', b: 'pipe' }[k]); else return; ui(true);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

/* ---------- 存檔與主迴圈 ---------- */
const snap = () => { cams[w.cur] = { ...cam }; return { world: World.save(w), cams, speed, at: Date.now() }; }, slot = () => demo ? KEY + '-demo' : KEY, today = () => new Date().toLocaleDateString('sv');
function store() { if (busy || !w) return; try { localStorage.setItem(slot(), JSON.stringify(snap())); } catch { } }
/* 換到目前小鎮的畫面 */
function enter() { s = World.here(w); ghost = null; batch = []; seen = {}; endSeen = !!s.won; sheet = null; tab = -1; tool = 'look'; pick = null; view = 'none'; stroke = null; acc = 0; cam = cams[w.cur] || { x: 32.5, y: 22, z: Math.max(24, Math.min(46, vw / 36)) }; Ground = grounds[w.cur] = grounds[w.cur] || makeGround(); Ground.update(s); clamp(); air(); light(); ui(true); }
function start(v, c) { w = v; cams = c || []; enter(); }
function visit(i) { if (i === w.cur) return; cams[w.cur] = { ...cam }; const first = !w.towns[i]; World.go(w, i); enter(); store(); toast(first ? '三個人抵達熱岩鎮' : PLACE[i].n); }
/* 離開的時間：真實 1 小時算遊戲 1 天，兩座小鎮都照同一套規則補算 */
function settle(ms) {
  const sec = ms / 36e3, live = w.towns.some(q => q && q.b.length && !q.over), gift = World.daily(w, today()); report = null; if (!(sec >= 1) || !live) { if (gift) toast('今天的補給送到了'); return; }
  const run = () => { const q = World.away(w, sec); busy = false; seen = {}; if (sec >= 15) { report = { ...q, real: span(sec), cap: sec > World.CAP, gift }; sheet = { k: 'report' }; } Ground.update(s); air(); light(); ui(true); store(); };
  if (sec < 60) return run(); busy = true; toast('正在算你離開時發生的事'); setTimeout(run, 60);
}
function open(d) {
  let q = d && (d.world || d.game) ? d : null; if (!q) try { q = JSON.parse(localStorage.getItem(slot())) || !demo && JSON.parse(localStorage.getItem(OLD)); } catch { }
  let v = q && World.load(q.world); if (!v && q && q.game) { const g = Sim.load(q.game); v = g && World.make([g, null]); if (v && q.cam) q.cams = [q.cam]; }
  start(v || (demo ? World.demo() : World.create(7)), v && q.cams); speed = v ? q.speed ?? 1 : 1; if (!v && !demo) sheet = { k: 'hello' }; settle(v && q.at ? Date.now() - q.at : 0); ui(true);
}
function size() { vw = innerWidth; vh = innerHeight; const d = Math.min(res, devicePixelRatio || 1), a = Math.round(vw * d), b = Math.round(vh * d); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } SC = null; wasFull = true; if (s) clamp(); }
addEventListener('resize', size); let gone = 0; addEventListener('visibilitychange', () => { if (document.hidden) { store(); gone = Date.now(); } else if (gone) { const ms = Date.now() - gone; gone = 0; settle(ms); } });
let last = 0, acc = 0, uiT = 0, svT = 0;
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000 || 0); adapt(now - last); last = now; clock2 += dt; const plan = compact && (stroke || ghost); if (speed) clock += dt;
  if (keys.size) { const v = 16 * dt * 34 / cam.z, on = (...a) => a.some(k => keys.has(k)); cam.x += v * (on('d', 'arrowright') - on('a', 'arrowleft')); cam.y += v * (on('s', 'arrowdown') - on('w', 'arrowup')); clamp(); }
  const t0 = performance.now(); if (speed && !busy && !s.over && !plan) { acc = Math.min(1.2, acc + dt * speed); while (acc >= .1) { World.step(w); acc -= .1; } }
  pace.sim += performance.now() - t0; uiT += dt; svT += dt; if (uiT > .2) { uiT = 0; Ground.update(s); air(); light(); check = true; ui(); danger(); } if (svT > 6) { svT = 0; store(); }
  hoverCard(); const t1 = performance.now(); draw(dt); pace.draw += performance.now() - t1; requestAnimationFrame(frame);
}
function boot(d) {
  size(); let m = ''; try { m = localStorage.getItem(MODE); demo = localStorage.getItem(SLOT) === 'demo'; } catch { } if (new URLSearchParams(location.search).has('demo')) demo = true;
  compact = m ? m === 'small' : Math.min(vw, vh) < 560 && matchMedia('(pointer:coarse)').matches || vw < 560; open(d); requestAnimationFrame(frame);
}
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(snap); if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
window.__game = { draw, redraw() { SC = null; }, settle, get w() { return w; }, set w(v) { start(v); }, get s() { return s; }, set s(v) { start(World.make([v, null])); }, get cam() { return cam; }, get mode() { return [compact, tool, pick, speed, ghost]; }, cell: i => { const [x, y] = xy(i); return [(x + .5 - cam.x) * cam.z + vw / 2, (y + .5 - cam.y) * cam.z + vh / 2]; } };
}
