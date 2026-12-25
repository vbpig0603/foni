/* 模擬核心：不碰畫面，可單獨在 Node 測試 */
const Sim = (() => {
  const W = 64, H = 48, N = W * H, DAY = 100;
  const OPEN = 0, DIRT = 1, ALGAE = 2, COAL = 3, COPPER = 4, ICE = 5, ROCK = 6, BED = 7, CORE = 8, TILE = 9;
  // hard: 挖掘秒數, get: 產出, cap: 熱容量, k: 導熱
  const MAT = [
    { n: '空間', cap: 1, k: .15 },
    { n: '鬆土', hard: 1, get: ['dirt', 10], cap: 4, k: .12 },
    { n: '藻塊', hard: 1, get: ['algae', 20], cap: 4, k: .12 },
    { n: '煤層', hard: 1.5, get: ['coal', 15], cap: 4, k: .14 },
    { n: '銅礦', hard: 1.9, get: ['copper', 12], cap: 4, k: .2 },
    { n: '冰層', hard: 1.3, get: ['ice', 12], cap: 5, k: .16 },
    { n: '硬岩', hard: 2.4, get: ['dirt', 8], cap: 5, k: .12 },
    { n: '基岩', cap: 8, k: .05 },
    { n: '地熱核心', cap: 8, k: .1 },
    { n: '隔熱磚', hard: 1, get: ['dirt', 3], cap: 3, k: .006 }
  ];
  const RES = { dirt: '土石', copper: '銅', algae: '藻', coal: '煤', ice: '冰', fert: '肥料', food: '餐' };
  // 四種管線。同種相連就是同一張網，網內共用存量
  const LINE = {
    e: { n: '電線', u: '電', col: '#d9b545' }, w: { n: '水管', u: '水', col: '#6db3c9' },
    d: { n: '污水管', u: '污水', col: '#a47a48' }, h: { n: '氫氣管', u: '氫', col: '#cf8aa2' }
  };
  // io: 要接的管線；f: 配方說明；e: 每秒用電(負)或發電(正)
  const BLD = {
    ladder: { n: '梯子', tab: 0, cost: { dirt: 2 }, time: .7, line: 'v', f: '上下移動用。蓋在土裡會先挖開' },
    tile: { n: '隔熱磚', tab: 0, cost: { dirt: 5 }, time: 1, line: 'h', f: '擋住氣體，也幾乎不傳熱' },
    bed: { n: '床', z: [2,2], tab: 0, cost: { dirt: 15 }, time: 2.5, f: '睡得快，心情變好' },
    toilet: { n: '沖水馬桶', z: [1,2], tab: 0, cost: { dirt: 10, copper: 4 }, time: 3, io: 'wd', f: '水 → 更多污水' },
    e: { n: '電線', tab: 1, cost: { copper: 1 }, time: .25, line: 'p' },
    w: { n: '水管', tab: 1, cost: { dirt: 1 }, time: .25, line: 'p' },
    d: { n: '污水管', tab: 1, cost: { dirt: 1 }, time: .25, line: 'p' },
    h: { n: '氫氣管', tab: 1, cost: { dirt: 1 }, time: .25, line: 'p' },
    tank: { n: '儲槽', z: [2,2], tab: 1, cost: { dirt: 15, copper: 4 }, time: 3, io: 'wdh', any: 1, f: '接上的每條水管、氣管都多存 60' },
    port: { n: '對外接口', z: [2,2], tab: 1, cost: { copper: 10, dirt: 10 }, time: 4, io: 'ewdh', any: 1, f: '接上幹線，和另一座小鎮互送電、水、污水、氫' },
    crank: { n: '手搖發電機', z: [2,2], tab: 2, cost: { copper: 8 }, time: 3, io: 'e', e: 7, f: '人力 → 電，低電量時自動有人搖' },
    gen: { n: '燃煤發電機', z: [3,2], tab: 2, cost: { copper: 20 }, time: 4, io: 'e', e: 9, f: '煤 → 電＋二氧化碳＋熱' },
    hgen: { n: '氫發電機', z: [3,2], tab: 2, cost: { copper: 20 }, time: 4, io: 'eh', e: 6, f: '氫 → 電' },
    geo: { n: '地熱發電機', z: [3,3], tab: 2, cost: { copper: 40 }, time: 6, io: 'e', e: 8, f: '蓋在地熱核心旁，永久供電' },
    bat: { n: '電池', z: [1,2], tab: 2, cost: { copper: 12 }, time: 3, io: 'e', f: '電網多存 60' },
    oxy: { n: '藻製氧機', z: [2,2], tab: 3, cost: { copper: 12 }, time: 4, io: 'e', e: -1.5, f: '藻＋電 → 氧' },
    elec: { n: '電解製氧機', z: [2,3], tab: 3, cost: { copper: 24 }, time: 5, io: 'ewh', e: -3, f: '水＋電 → 氧＋氫' },
    grow: { n: '藻培養槽', z: [2,2], tab: 3, cost: { copper: 12, dirt: 10 }, time: 4, io: 'ew', e: -.8, f: '二氧化碳＋水＋電 → 藻＋氧' },
    farm: { n: '種植箱', z: [2,2], tab: 3, cost: { dirt: 15 }, time: 3, io: 'w', f: '水 → 餐點，有肥料長得更快' },
    melt: { n: '融冰機', z: [2,2], tab: 4, cost: { copper: 8 }, time: 3, io: 'ew', e: -.8, f: '冰＋電 → 水，順便吸熱' },
    pure: { n: '淨水器', z: [3,2], tab: 4, cost: { copper: 14 }, time: 4, io: 'ewd', e: -1, f: '污水＋電＋少量土石 → 水＋肥料' },
    cool: { n: '水冷機', z: [2,2], tab: 4, cost: { copper: 15 }, time: 4, io: 'ewd', e: -1.5, f: '水＋電 → 污水，替周圍七格降溫' }
  };
  const TABS = ['基礎', '管線', '發電', '生命', '水務'];
  const KEEP = DAY;
  const GOALS = [
    { t: '挖開 12 格', need: 12, v: s => s.stat.dug, r: { copper: 15 } },
    { t: '用電線接通手搖機與藻製氧機', need: 1, v: s => s.b.some(b => b.t === 'oxy' && b.ok && net(s).e.list.some(n => n === link(s, b, 'e') && s.b.some(c => c.t === 'crank' && link(s, c, 'e') === n))) ? 1 : 0, r: { algae: 20, copper: 10 } },
    { t: '蓋三張床', need: 3, v: s => s.b.filter(b => b.t === 'bed').length, r: { copper: 15 } },
    { t: '挖冰，用融冰機把水送進水管', need: 1, v: s => s.ran.melt ? 1 : 0, r: { ice: 12, copper: 10 } },
    { t: '接水種出第一批餐點', need: 1, v: s => s.stat.harvest, r: { food: 3, copper: 15 } },
    { t: '馬桶污水接淨水器，讓水循環', need: 1, v: s => s.ran.pure ? 1 : 0, r: { copper: 25 } },
    { t: '用培養槽或電解機做出可再生的氧', need: 1, v: s => s.ran.grow || s.ran.elec ? 1 : 0, r: { copper: 30 } },
    { t: '氧水糧電四環都達 80%，維持一天', need: KEEP, v: s => Math.floor(s.hold), r: {} }
  ];
  /* 熱岩鎮：有地熱和礦，沒有冰。水要靠幹線 */
  const HOTGOALS = [
    { t: '挖開 12 格', need: 12, v: s => s.stat.dug, r: { copper: 25 } },
    { t: '在地熱核心上蓋地熱發電機', need: 1, v: s => s.b.some(b => b.t === 'geo') ? 1 : 0, r: { algae: 30, copper: 10 } },
    { t: '用地熱的電讓藻製氧機運轉', need: 1, v: s => s.ran.oxy ? 1 : 0, r: { copper: 20 } },
    { t: '蓋對外接口，從幹線收到水', need: 10, v: s => Math.floor(s.got.w || 0), r: { copper: 20 } },
    { t: '把多的電送到溫帶鎮', need: 30, v: s => Math.floor(s.sent.e || 0), r: { copper: 20 } },
    { t: '接水種出第一批餐點', need: 1, v: s => s.stat.harvest, r: { food: 3, copper: 15 } },
    { t: '用培養槽或電解機做出可再生的氧', need: 1, v: s => s.ran.grow || s.ran.elec ? 1 : 0, r: { copper: 30 } },
    { t: '氧水糧電四環都達 80%，維持一天', need: KEEP, v: s => Math.floor(s.hold), r: {} }
  ];
  const goals = s => s.kind === 'hot' ? HOTGOALS : GOALS;
  const PX = 31, PY = 23, POD = PY * W + PX;
  const size = t => BLD[t].z || [1, 1];
  const foot = (t, i) => { const [w, h] = size(t), r = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) r.push(i + x - y * W); return r; };
  const PODC = [0, 1, 2].flatMap(y => [0, 1, 2].map(x => POD + x - y * W));
  const xy = i => [i % W, i / W | 0];

  function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  function create(seed = 7, kind = 'mild') {
    const R = rng(seed), g = Array(N).fill(DIRT), T = Array(N), o = Array(N).fill(0), c = Array(N).fill(0);
    const blob = (m, cx, cy, r) => {
      for (let y = cy - r - 1; y <= cy + r + 1; y++) for (let x = cx - r - 1; x <= cx + r + 1; x++)
        if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && Math.hypot(x - cx, (y - cy) * 1.25) < r + R() * .9 - .3) g[y * W + x] = m;
    };
    const at = (x, y) => y * W + x, wav = (x, k) => Math.sin(x * .21 + k) * 1.8 + Math.sin(x * .53 + k * 2) * 1.1;
    const zone = new Uint8Array(N); // 0 溫帶 1 冰原 2 沼地 3 熱岩
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = at(x, y); zone[i] = y > 35 + wav(x, 1) ? 3 : x < 15 + wav(y, 3) ? 1 : x > 49 + wav(y, 5) ? 2 : 0;
      const q = R(); g[i] = zone[i] === 3 ? ROCK : zone[i] === 1 ? (q < .1 ? ICE : ROCK) : zone[i] === 2 ? (q < .1 ? ALGAE : DIRT) : y < 6 + wav(x, 2) ? ROCK : DIRT;
    }
    const some = (m, z, n, r) => { for (let k = 0; k < n * 40 && n; k++) { const x = 3 + R() * (W - 6) | 0, y = 3 + R() * (H - 6) | 0; if (zone[at(x, y)] === z && Math.hypot(x - 32, (y - 20) * 1.5) > 13) { blob(m, x, y, r + (R() * 2 | 0)); n--; k = 0; } } };
    some(ICE, 1, 7, 2); some(COPPER, 1, 3, 1); some(ALGAE, 2, 6, 2); some(COAL, 2, 3, 2); some(COPPER, 0, 5, 1); some(COAL, 0, 4, 1); some(ALGAE, 0, 3, 2); some(ROCK, 0, 6, 1); some(COPPER, 3, 6, 2); some(COAL, 3, 4, 2);
    // 固定的起始資源，保證開局有解
    blob(ALGAE, 19, 21, 3); blob(COPPER, 45, 22, 2); blob(COPPER, 24, 28, 2); blob(ALGAE, 38, 29, 2); blob(COAL, 40, 13, 2); blob(ICE, 16, 29, 3); blob(ICE, 45, 30, 2); blob(ICE, 27, 12, 2); blob(ICE, 30, 28, 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = at(x, y); if (!x || !y || x === W - 1 || y >= H - 1) g[i] = BED; T[i] = g[i] === ICE || zone[i] === 1 ? -4 : zone[i] === 2 ? 27 : 21; if (y > 33) T[i] += (y - 33) * 4; }
    const cave = (cx, cy, a, b, fo, fc) => { for (let y = cy - b; y <= cy + b; y++) for (let x = cx - a; x <= cx + a; x++) if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 < 1 + (R() - .5) * .25) { const i = at(x, y); g[i] = OPEN; o[i] = fo; c[i] = fc; } };
    cave(8, 14, 4, 2, 60, 0); cave(55, 16, 5, 3, 40, 700); cave(54, 32, 4, 2, 0, 900); cave(9, 36, 4, 2, 200, 0); cave(32, 42, 7, 3, 0, 1200); cave(21, 6, 4, 2, 300, 0);
    for (let y = 17; y <= PY; y++) for (let x = 23; x <= 42; x++) if (!(y === 17 && (x < 27 || x > 37)) && !(y === 18 && (x < 24 || x > 40))) { const i = at(x, y); g[i] = OPEN; o[i] = 700; c[i] = 25; T[i] = 22; }
    for (let x = 22; x <= 43; x++) if (g[at(x, PY + 1)] === OPEN) g[at(x, PY + 1)] = DIRT;
    for (let x = 23; x <= 41; x++) g[at(x, 45)] = ROCK;
    for (const [x, y] of [[31, 44], [32, 44], [31, 43], [32, 43]]) { g[at(x, y)] = CORE; T[at(x, y)] = 90; }
    if (kind === 'hot') {
      for (let i = 0; i < N; i++) { if (zone[i] === 1) zone[i] = 3; if (g[i] === ICE) g[i] = R() < .5 ? COPPER : ROCK; if (g[i] !== OPEN && g[i] !== CORE) T[i] = Math.max(T[i], 26); }
      blob(COPPER, 26, 28, 2); blob(COAL, 38, 13, 2);
      for (const [x, y] of [[41, 24], [42, 24], [41, 25], [42, 25]]) { g[at(x, y)] = CORE; T[at(x, y)] = 90; }
    }
    const s = {
      v: 3, kind, seed, t: 0, g, T, o, c, lad: Array(N).fill(0), L: { e: Array(N).fill(0), w: Array(N).fill(0), d: Array(N).fill(0), h: Array(N).fill(0) }, b: [], j: [], hold: 0, cult: 0, ran: {}, fl: { o: [0, 0], w: [0, 0], f: [0, 0], e: [0, 0] }, offer: null, nextOffer: 2, won: false, over: false, goal: 0, id: 1,
      zone: [...zone], r: { dirt: 60, copper: 50, algae: 20, coal: 0, ice: 0, fert: 0, food: 10 }, gv: 0, away: false, kits: 2, got: {}, sent: {}, stat: { dug: 0, harvest: 0, lost: 0 }, ev: [],
      p: [newbie('阿岩', { dig: 2 }, 0, 27), newbie('小苔', { build: 2 }, 1, 35), newbie('南瓜', { run: 1, lung: 1 }, 2, 38)]
    };
    for (let x = 18; x <= 22; x++) for (let y = 21; y <= 23; y++) order(s, 'dig', y * W + x);
    return separate(s);
  }

  // L 的值：0 沒有管線，正數為「1 + 這一格分到的存量」
  const SK = { dig: '挖掘', build: '建造', run: '維運', lung: '肺活量', heat: '耐熱' };
  const COLS = ['#b4553a', '#c2963c', '#5f8c86', '#7d6a94', '#7a8a45', '#a8667a'];
  function newbie(n, sk, k, x = PX) { return { n, k, col: COLS[k % 6], sk: { dig: 0, build: 0, run: 0, lung: 0, heat: 0, ...sk }, lv: 1, xp: 0, pt: 0, role: 'any', i: PY * W + x, x, y: PY, dir: 1, path: null, act: null, wait: 0, breath: 100, food: 90 - k * 8, stam: 95 - k * 12, blad: 20 + k * 15, mood: 80, hp: 100, faint: 0, dead: false, say: '' }; }

  /* 管線網：結構改變時重算，平時只動每張網的 q */
  const nets = new WeakMap();
  function flush(s) { const M = nets.get(s); if (!M) return; for (const k in LINE) for (const n of M[k].list) for (const i of n.c) s.L[k][i] = 1 + n.q / n.c.length; }
  function net(s) {
    let M = nets.get(s); if (M && !s.relink) return M;
    flush(s); s.relink = false; M = {};
    for (const k in LINE) {
      const id = new Int16Array(N).fill(-1), list = [], L = s.L[k];
      for (let i = 0; i < N; i++) if (L[i] && id[i] < 0) {
        const n = { c: [i], q: 0, cap: 0, use: 0, k }; id[i] = list.length;
        for (let h = 0; h < n.c.length; h++) { const a = n.c[h]; n.q += L[a] - 1; for (const d of [1, -1, W, -W]) if (L[a + d] && id[a + d] < 0) { id[a + d] = list.length; n.c.push(a + d); } }
        n.cap = n.c.length * (k === 'e' ? 1 : 2) + (k === 'e' ? 20 : 14); list.push(n);
      }
      M[k] = { id, list };
    }
    nets.set(s, M);
    M.occ = new Int16Array(N).fill(-1); s.b.forEach((b, k) => foot(b.t, b.i).forEach(i => M.occ[i] = k)); PODC.forEach(i => M.occ[i] = 999); M.lk = new Map();
    for (const b of s.b) for (const k of BLD[b.t].io || '') { const n = link(s, b, k); if (!n) continue; if (b.t === 'tank' || b.t === 'bat') n.cap += 60; if (BLD[b.t].e < 0 && k === 'e') n.use++; }
    return M;
  }
  // 設備會接到自己這格的管線，沒有的話接周圍相鄰的
  function link(s, b, k) {
    const Z = nets.get(s) || net(s), key = b.i + k; if (Z.lk.has(key)) return Z.lk.get(key);
    const M = Z[k], F = foot(b.t, b.i); let r = null;
    for (const d of [0, -1, 1, W, -W]) { for (const i of F) { const n = M.id[i + d]; if (n >= 0) { r = M.list[n]; break; } } if (r) break; }
    Z.lk.set(key, r); return r;
  }
  const total = (s, k) => net(s)[k].list.reduce((a, n) => a + n.q, 0);
  function flow(s, k, re, use) { s.fl[k][0] += re; s.fl[k][1] += use; }
  const loop = (s, k) => k === 'f' && s.stat.harvest && s.r.food >= 12 ? 1 : s.fl[k][1] < .02 ? 0 : Math.min(1, s.fl[k][0] / s.fl[k][1]);

  const solid = (s, i) => i < 0 || i >= N || s.g[i] !== OPEN;
  const free = (s, i) => !solid(s, i) && !solid(s, i - W); // 人有兩格高，i 是腳的位置
  const stand = (s, i) => free(s, i) && (solid(s, i + W) || !!s.lad[i] || !!s.lad[i + W]);
  const bAt = (s, i) => { const k = (nets.get(s) || net(s)).occ[i]; return k >= 0 && k < 999 ? s.b[k] : undefined; };
  const say = (s, m, i) => { s.ev.push({ m, i, t: s.t }); if (s.ev.length > 20) s.ev.shift(); };

  function nexts(s, i) {
    const r = [], drop = n => { for (let d = 0; d < 4; d++, n += W) { if (!free(s, n)) return; if (stand(s, n)) { r.push(n); return; } } };
    for (const d of [-1, 1]) {
      drop(i + d);
      if (!solid(s, i - 2 * W) && stand(s, i - W + d)) r.push(i - W + d);
    }
    if (s.lad[i] && free(s, i - W)) r.push(i - W);
    if (!solid(s, i + W)) drop(i + W);
    return r;
  }
  function flood(s, from) {
    const D = new Int16Array(N).fill(-1), P = new Int16Array(N).fill(-1), Q = [from]; D[from] = 0;
    for (let h = 0; h < Q.length; h++) for (const n of nexts(s, Q[h])) if (D[n] < 0) { D[n] = D[Q[h]] + 1; P[n] = Q[h]; Q.push(n); }
    return { D, P, Q };
  }
  const trace = (P, to) => { const r = []; for (let i = to; P[i] >= 0; i = P[i]) r.push(i); return r.reverse(); };
  const REACH = []; for (let y = -1; y <= 3; y++) for (let x = -2; x <= 2; x++) if (!(y === 3 && x * x === 4)) REACH.push([x, y]);
  const FAR = []; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) FAR.push([x, y]);
  const WIDE = []; for (let y = -1; y <= 2; y++) for (let x = -2; x <= 4; x++) WIDE.push([x, y]);
  const afford = (s, t) => Object.entries(BLD[t].cost).every(([k, v]) => s.r[k] >= v);

  /* 玩家指令。回傳 '' 代表成功，否則是原因 */
  function order(s, k, i, t, check) {
    const [x, y] = xy(i), m = s.g[i];
    if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return '基岩動不了';
    if (k === 'cancel') { const n = s.j.length; s.j = s.j.filter(j => !(LINE[j.t] || j.k === 'dig' ? j.i === i : foot(j.t, j.i).includes(i))); s.p.forEach(p => { if (p.act && p.act.job && !s.j.includes(p.act.job)) p.act = p.path = null; }); return n === s.j.length ? '這裡沒有指令' : ''; }
    if (k === 'dig') {
      if (m === OPEN) return '這裡已經是空的'; if (!MAT[m].hard) return '基岩動不了';
      if ((nets.get(s) || net(s)).occ[i - W] >= 0) return '上面有設備，不能挖掉地板';
      if (!s.j.some(j => j.i === i && j.k === 'dig')) s.j.push({ k: 'dig', i, p: 0, w: -1, id: s.id++ });
      return '';
    }
    if (LINE[t]) { if (check) return ''; if (s.L[t][i]) return '這裡已經有' + LINE[t].n; if (!s.j.some(j => j.i === i && j.t === t)) s.j.push({ k: 'build', t, i, p: 0, w: -1, id: s.id++ }); return ''; }
    const F = foot(t, i), occ = (nets.get(s) || net(s)).occ, up = Object.keys(s.j).map(k => s.j[k]).filter(j => j.k === 'build' && !LINE[j.t]), [w] = size(t);
    if (t === 'geo' && !F.some(q => [-2, -1, 1, 2, W, -W].some(d => s.g[q + d] === CORE))) return '要緊鄰地熱核心';
    for (const q of F) {
      if (q < W || q % W < x || s.g[q] === BED || s.g[q] === CORE) return '這裡蓋不下';
      if (occ[q] >= 0) return '和其他設備重疊'; if (s.lad[q]) return '這裡有梯子';
      if (up.some(j => foot(j.t, j.i).includes(q))) return '和其他藍圖重疊';
      if (t === 'tile' && s.g[q] !== OPEN) return '這裡本來就是實心的';
    }
    if (t !== 'ladder' && t !== 'tile') for (let k = 0; k < w; k++) {
      if (!solid(s, i + W + k) && !up.some(j => j.i === i + W + k && j.t === 'tile')) return '下面需要完整的地板';
      if (s.j.some(j => j.i === i + W + k && j.k === 'dig')) return '地板正準備被挖掉';
    }
    if (check) return '';
    for (const q of F) if (s.g[q] !== OPEN) { const e = order(s, 'dig', q); if (e) return e; }
    s.j.push({ k: 'build', t, i, p: 0, w: -1, id: s.id++ });
    return '';
  }
  /* 一次拆一層：設備、梯子，再來是管線 */
  function demolish(s, i, kind) {
    const b = bAt(s, i), t = kind || (b ? b.t : s.lad[i] ? 'ladder' : Object.keys(LINE).find(k => s.L[k][i])); if (!t) return '';
    for (const [k, v] of Object.entries(BLD[t].cost)) s.r[k] += Math.floor(v / 2);
    net(s); flush(s); if (LINE[t]) s.L[t][i] = 0; else if (t === 'ladder') s.lad[i] = 0; else s.b = s.b.filter(q => q !== b);
    nets.delete(s); s.dirty = i; return BLD[t].n;
  }

  function finish(s, j) {
    s.j = s.j.filter(q => q !== j); s.dirty = j.i;
    if (j.k === 'dig') {
      const m = s.g[j.i]; s.g[j.i] = OPEN; s.gv++; s.stat.dug++; s.o[j.i] = s.c[j.i] = 0;
      if (MAT[m].get) s.r[MAT[m].get[0]] += MAT[m].get[1];
      if (m === ICE) s.T[j.i] = 2;
      return;
    }
    for (const [k, v] of Object.entries(BLD[j.t].cost)) s.r[k] -= v;
    if (LINE[j.t]) { net(s); flush(s); s.L[j.t][j.i] = 1; nets.delete(s); }
    else if (j.t === 'ladder') s.lad[j.i] = 1;
    else if (j.t === 'tile') {
      shove(s, j.i);
      s.g[j.i] = TILE; s.gv++; s.o[j.i] = s.c[j.i] = 0;
    } else { net(s); flush(s); s.b.push({ t: j.t, i: j.i, on: true, run: false, g: 0, why: '' }); nets.delete(s); }
  }

  // 受困者的下一步：可穿土的最短路，挖土算 4 步
  function wayHome(s, from) {
    const C = new Float32Array(N).fill(1e9), Q = [[POD]]; C[POD] = 0;
    for (let c = 0; c < Q.length; c++) for (const i of Q[c] || []) {
      if (C[i] < c) continue;
      for (const d of [1, -1, W, -W]) { const n = i + d; if (n < 0 || n >= N || (s.g[n] !== OPEN && !MAT[s.g[n]].hard)) continue; const v = c + (s.g[i] === OPEN ? 1 : bAt(s, i - W) ? 30 : 4); if (v < C[n]) { C[n] = v; (Q[v] = Q[v] || []).push(n); } }
    }
    let best = -1; for (const d of [-W, 1, -1, W]) { const n = from + d, v = n >= 0 && n < N ? C[n] + (s.g[n] === OPEN ? 1 : 4) : 1e9; if (v < 1e9 && (best < 0 || v < C[best] + (s.g[best] === OPEN ? 1 : 4))) best = n; }
    return best;
  }

  function think(s, p, k) {
    const go = (act, to, F) => { p.act = act; p.path = trace(F.P, to); };
    const F = flood(s, p.i), { D, Q } = F, mine = new Set(s.p.filter(q => q !== p && q.act).map(q => q.act.at));
    if (p.breath < 45) {
      const to = Q.find(i => breathable(s, i) > 380); p.say = '喘不過氣';
      if (to !== undefined) return go({ k: 'air' }, to, F);
      const best = Q.reduce((a, b) => breathable(s, b) > breathable(s, a) ? b : a, p.i); if (best !== p.i) return go({ k: 'air' }, best, F);
    }
    if (p.hp < 45 && D[POD] >= 0) { p.say = '回去降溫'; return go({ k: 'heal' }, POD, F); }
    if (p.food < 35 && s.r.food >= 1 && D[POD] >= 0) { p.say = '吃飯'; return go({ k: 'eat', t: 2 }, POD, F); }
    if (p.blad > 75) {
      const w = s.b.find(b => b.t === 'toilet' && b.ok && D[b.i] >= 0 && !mine.has(b.i)); if (w) { p.say = '上廁所'; return go({ k: 'toilet', at: w.i, t: 2 }, w.i, F); }
    }
    const crank = lim => {
      const c = s.b.find(b => { if (b.t !== 'crank' || !b.on || D[b.i] < 0 || mine.has(b.i) || breathable(s, b.i) < 120) return false; const n = link(s, b, 'e'); return n && n.use && n.q < n.cap * lim; });
      if (c) { p.say = '搖發電機'; go({ k: 'crank', at: c.i }, c.i, F); return true; }
    };
    if (p.stam > 6 && p.food > 5 && crank(.12)) return; // 快斷電時先救電，再睡覺
    if (p.stam < 18) {
      const bed = s.b.filter(b => b.t === 'bed' && D[b.i] >= 0 && !mine.has(b.i) && breathable(s, b.i) > 260).sort((a, b) => D[a.i] - D[b.i])[0];
      p.say = '睡覺'; if (bed) return go({ k: 'sleep', at: bed.i, bed: true }, bed.i, F);
      if (breathable(s, p.i) > 260) { p.act = { k: 'sleep' }; p.path = []; return; }
      const to = Q.find(i => breathable(s, i) > 380); if (to !== undefined) return go({ k: 'sleep' }, to, F);
    }
    if (D[POD] < 0 && p.i !== POD) { // 受困：自己搭梯回去，手機上不必手動救援
      const to = wayHome(s, p.i); if (to >= 0) { p.say = '自己搭梯'; p.act = { k: 'escape', t: 1, to }; p.path = []; return; }
    }
    if (crank(.35)) return;
    const ripe = s.b.find(b => b.t === 'farm' && b.g >= 1 && D[b.i] >= 0 && !mine.has(b.i));
    if (ripe) { p.say = '收成'; return go({ k: 'pick', at: ripe.i, t: 1.5 }, ripe.i, F); }
    let best = null, bs = 1e9;
    for (const j of s.j) {
      if (j.w >= 0 && j.w !== k) continue;
      if (j.k === 'build') { if (!LINE[j.t] && foot(j.t, j.i).some(q => s.g[q] !== OPEN)) { j.why = ''; continue; } if (!afford(s, j.t)) { j.why = '缺料'; continue; } if (j.t === 'tile' && s.p.some(q => (q.i === j.i || q.i - W === j.i) && !q.dead)) continue; }
      let to = -1, d = 1e9, bad = '到不了'; const [x, y] = xy(j.i);
      for (const [dx, dy] of LINE[j.t] ? FAR : j.k === 'build' && size(j.t)[0] > 1 ? WIDE : REACH) {
        if (!dx && !dy && (j.k === 'dig' || j.t === 'tile')) continue;
        const n = (y + dy) * W + x + dx; if (x + dx < 0 || x + dx >= W || n < 0 || n >= N || D[n] < 0 || !stand(s, n)) continue;
        if (breathable(s, n) < 220 && p.breath < 85) { bad = '那裡缺氧'; continue; }
        if (s.T[n] > 48 + p.sk.heat * 6 && p.hp < 80) { bad = '那裡太熱'; continue; }
        const q = D[n] + (dy === -1 && !dx && j.k === 'dig' ? 1.5 : 0); if (q < d) { d = q; to = n; }
      }
      if (to < 0) { j.why = bad; continue; }
      j.why = ''; const sc = d - (j.k === 'build' ? 5 : 0) + (j.p ? -3 : 0) + (p.role === 'any' || p.role === j.k ? 0 : 14); if (sc < bs) { bs = sc; best = [j, to]; }
    }
    if (best) { best[0].w = k; p.say = best[0].k === 'dig' ? '挖掘' : '建造'; return go({ k: 'job', job: best[0], t: 0 }, best[1], F); }
    p.say = '閒晃'; p.wait = 1 + Math.random() * 2; const near = Q.filter(i => D[i] < 6 && breathable(s, i) > 400 && s.T[i] < 40);
    if (near.length) go({ k: 'idle' }, near[Math.random() * near.length | 0], F);
  }

  function person(s, p, k, dt) {
    if (p.dead) return;
    const at = nose(s, p.i), o2 = s.o[at], T = s.T[p.i], use = Math.min(o2, 60 * dt); s.o[at] -= use; p.co = (p.co || 0) + use * .6; if (p.co > 100 && emit(s, s.g[p.i - W] === OPEN ? p.i - W : p.i, 'c', p.co)) p.co = 0; // 吐氣存滿一口才放出一格二氧化碳
    flow(s, 'o', 0, use);
    p.breath = Math.max(0, Math.min(100, p.breath + (o2 > 220 ? 16 : -4 / (1 + p.sk.lung * .35)) * dt));
    p.food = Math.max(0, p.food - .5 * dt); flow(s, 'f', 0, .01 * dt);
    p.blad += 1.25 * dt; if (p.blad >= 100) { p.blad = 0; p.mood = Math.max(0, p.mood - 8); say(s, p.n + '憋不住了，需要馬桶', p.i); }
    const hx = p.sk.heat * 6, hot = T > 40 + hx, cold = T < 2, hurt = (T > 52 + hx ? 1.2 + (T - 52 - hx) * .08 : 0) + (p.breath <= 0 ? 4 : 0) + (p.food <= 0 ? .8 : 0);
    p.hp = Math.max(0, Math.min(100, p.hp + (hurt ? -hurt : 1.5) * dt));
    p.mood = Math.max(0, Math.min(100, p.mood + (hot || cold || !o2 || p.breath < 60 || p.food < 15 ? -.9 : .12) * dt));
    if (p.hp <= 0) { p.faint += dt; if (p.faint === dt) { say(s, p.n + '昏倒了，快讓那裡恢復安全', p.i); release(s, k); p.act = p.path = null; } if (s.away) p.faint = Math.min(p.faint, dt * 2); else if (p.faint > (p.lim || 40)) { p.dead = true; s.stat.lost++; say(s, '失去了' + p.n, p.i); if (s.p.every(q => q.dead)) s.over = true; } p.say = '昏迷'; if (!hurt) p.hp = 1; return; }
    if (p.faint) { if (p.hp < 25) { p.say = '恢復中'; return; } p.faint = 0; p.lim = 0; }
    if (!stand(s, p.i) && !(p.act && p.act.k === 'escape')) { release(s, k); p.act = p.path = null; if (!solid(s, p.i + W)) p.i += W; p.fall = true; }
    const [tx, ty] = xy(p.i), dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), v = (p.fall ? 9 : s.lad[p.i] ? 3 : 3.8) * (p.stam < 5 ? .6 : 1) * dt;
    if (d > .02) { if (Math.abs(dx) > .1) p.dir = Math.sign(dx); if (d <= v) { p.x = tx; p.y = ty; } else { p.x += dx / d * v; p.y += dy / d * v; return; } }
    p.fall = false;
    if (p.act && p.act.k !== 'air' && p.breath < 40 && !(p.act.k === 'idle')) { release(s, k); p.act = p.path = null; }
    if (p.path && p.path.length) { const n = p.path[0]; if (nexts(s, p.i).includes(n)) { p.path.shift(); p.i = n; } else { release(s, k); p.act = p.path = null; } return; }
    const a = p.act; p.work = false;
    if (a && a.k !== 'sleep' && a.k !== 'idle' && a.k !== 'air' && a.k !== 'heal') p.stam = Math.max(0, p.stam - .5 * dt);
    if (!a || a.k !== 'sleep') p.stam = Math.max(0, p.stam - .75 * dt);
    if (!a) { p.wait -= dt; if (p.wait <= 0 || p.breath < 45) { p.wait = .4; think(s, p, k); } return; }
    const done = () => { p.act = p.path = null; p.wait = 0; };
    if (a.k === 'job') {
      const j = a.job; if (!s.j.includes(j)) return done();
      p.work = true; learn(s, p, dt); const jx = j.i % W; if (jx !== tx) p.dir = Math.sign(jx - tx);
      const full = j.k === 'dig' ? MAT[s.g[j.i]].hard : BLD[j.t].time; if (!full) { s.j = s.j.filter(q => q !== j); return done(); }
      j.p += dt / full * (1 + .25 * (j.k === 'dig' ? p.sk.dig : p.sk.build)) * (p.mood < 30 ? .6 : 1);
      if (j.p >= 1) { if (j.k === 'build' && (!afford(s, j.t) || (!LINE[j.t] && foot(j.t, j.i).some(q => s.g[q] !== OPEN)) || (j.t === 'tile' && s.p.some(q => (q.i === j.i || q.i - W === j.i) && !q.dead)))) { j.w = -1; j.p = 0; return done(); } finish(s, j); done(); }
    } else if (a.k === 'eat') { a.t -= dt; if (a.t <= 0) { if (s.r.food >= 1) { s.r.food--; p.food = Math.min(100, p.food + 50); p.mood = Math.min(100, p.mood + 6); } done(); } }
    else if (a.k === 'sleep') { p.stam += (a.bed ? 6 : 3) * dt; p.mood = Math.max(0, Math.min(100, p.mood + (a.bed ? .9 : -.6) * dt)); if (p.stam >= 98 || p.breath < 40) done(); }
    else if (a.k === 'crank') { const b = bAt(s, a.at), n = b && link(s, b, 'e'); if (!n || n.q >= n.cap * .95 || p.food < 5 || p.stam < 4) return done(); p.work = true; learn(s, p, dt); const v = Math.min(n.cap - n.q, BLD.crank.e * (1 + .25 * p.sk.run) * dt); n.q += v; flow(s, 'e', v, 0); }
    else if (a.k === 'toilet') { a.t -= dt; if (a.t <= 0) { const b = bAt(s, a.at), w = b && link(s, b, 'w'), d = b && link(s, b, 'd'); if (w && d && w.q >= 3 && d.cap - d.q >= 6) { w.q -= 3; d.q += 6; flow(s, 'w', 0, 3); p.blad = 0; p.mood = Math.min(100, p.mood + 4); s.ran.toilet = 1; } done(); } }
    else if (a.k === 'pick') { a.t -= dt * (1 + .25 * p.sk.run); p.work = true; learn(s, p, dt * 3); if (a.t <= 0) { const b = bAt(s, a.at); if (b && b.g >= 1) { b.g = 0; s.r.food += 3; s.stat.harvest++; } done(); } }
    else if (a.k === 'air') { if (p.breath > 92) done(); else if (breathable(s, p.i) < 220) { a.w = (a.w || 0) + dt; if (a.w > 1.5) done(); } }
    else if (a.k === 'heal') { if (p.hp > 85) done(); }
    else if (a.k === 'escape') { a.t -= dt; p.work = true; if (a.t <= 0) { const n = a.to; for (const q of [n, n - W]) if (s.g[q] !== OPEN && MAT[s.g[q]].hard) { s.g[q] = OPEN; s.gv++; s.o[q] = s.c[q] = 0; s.stat.dug++; } if (n === p.i - W) s.lad[p.i] = 1; if (!stand(s, n)) s.lad[n] = 1; s.dirty = n; p.i = n; done(); } }
    else { p.wait -= dt; if (p.wait <= 0) done(); }
  }
  function learn(s, p, v) { p.xp += v; if (p.xp >= 25 + p.lv * 15) { p.xp = 0; p.lv++; p.pt++; say(s, p.n + '升到 ' + p.lv + ' 級，可以加點', p.i); } }
  function train(p, k) { if (p.pt > 0 && k in p.sk) { p.pt--; p.sk[k]++; } }
  function offers(s) {
    const day = Math.floor(s.t / DAY) + 1; if (s.offer || day <= s.nextOffer || s.p.length >= 6) return;
    const R = rng(s.seed * 31 + day), names = ['阿土', '麻糬', '小滿', '豆花', '石榴', '冬瓜', '芋圓', '青蛙', '栗子'].filter(n => !s.p.some(p => p.n === n)), ks = Object.keys(SK);
    s.offer = [0, 1, 2].map(() => { const n = names.splice(R() * names.length | 0, 1)[0], a = ks[R() * 5 | 0], b = ks[R() * 5 | 0]; return { n, sk: a === b ? { [a]: 3 } : { [a]: 2, [b]: 1 } }; });
    s.nextOffer = day + 2; say(s, '有人想加入', POD);
  }
  function recruit(s, k) { const c = s.offer && s.offer[k]; if (c) { const p = newbie(c.n, c.sk, s.p.length); p.food = 80; p.stam = 90; p.blad = 10; s.p.push(p); s.r.food += 2; } s.offer = null; }
  function release(s, k) { s.j.forEach(j => { if (j.w === k) j.w = -1; }); }

  function machines(s, dt) {
    net(s);
    for (const b of s.b) {
      const d = BLD[b.t], i = b.i, was = b.run, n = {}; b.run = false; b.why = '';
      if (!b.on) { b.why = '已停用'; b.ok = false; continue; }
      const miss = []; for (const k of d.io || '') { n[k] = link(s, b, k); if (!n[k]) miss.push(LINE[k].n); }
      b.ok = !miss.length;
      if (miss.length && !d.any) { b.why = '還沒接' + miss.join('、'); continue; }
      const busy = k => s.p.some(p => p.act && p.act.k === k && p.act.at === i && p.i === i && !(p.path && p.path.length));
      const room = k => n[k].cap - n[k].q;
      if (b.t === 'tank' || b.t === 'bat') { b.run = b.t === 'bat' || miss.length < 3; b.why = b.run ? '' : '還沒接管線'; continue; }
      if (b.t === 'port') { b.run = miss.length < 4 && !!s.linked; b.why = b.run ? '' : miss.length > 3 ? '還沒接管線' : '另一座小鎮還沒有接口'; continue; }
      if (b.t === 'bed') { b.run = busy('sleep'); continue; }
      if (b.t === 'toilet') { b.run = busy('toilet'); if (n.w.q < 3) { b.why = '缺水'; b.ok = false; } else if (room('d') < 6) { b.why = '污水滿了'; b.ok = false; } continue; }
      if (b.t === 'crank') { b.run = busy('crank'); b.why = b.run ? '' : '待命，電量低於 35% 才會搖'; continue; }
      if (d.e > 0) {
        if (b.t === 'geo') { const v = Math.min(room('e'), d.e * dt); n.e.q += v; flow(s, 'e', v, 0); b.run = true; continue; }
        if (room('e') < 1) { b.why = '電已滿，待命'; continue; }
        if (b.t === 'gen') { if (s.r.coal < .1) { b.why = '缺煤'; continue; } if (!was && n.e.q > n.e.cap * .5) { b.why = '電還夠，待命'; continue; } if (!emit(s, i, 'c', 48 * dt)) { b.why = '廢氣排不出去'; continue; } s.r.coal -= .12 * dt; s.T[i] += 3 * dt; }
        if (b.t === 'hgen') { if (n.h.q < .1) { b.why = '缺氫'; continue; } n.h.q -= .3 * dt; s.T[i] += 1.2 * dt; flow(s, 'e', d.e * dt, 0); }
        n.e.q = Math.min(n.e.cap, n.e.q + d.e * dt); b.run = true; s.ran[b.t] = 1; continue;
      }
      if (b.t === 'farm') {
        if (b.g >= 1) { b.why = '可以收成了'; continue; }
        if (s.r.food >= 20) { b.why = '存糧夠了，待命'; continue; }
        if (n.w.q < .1) { b.why = '缺水'; continue; }
        if (s.T[i] < 5) { b.why = '太冷'; continue; } if (s.T[i] > 34) { b.why = '太熱'; continue; }
        let v = 1; if (s.r.fert > .1) { s.r.fert -= .02 * dt; v = 1.5; }
        b.g = Math.min(1, b.g + dt / 75 * v); n.w.q -= .045 * dt; flow(s, 'w', 0, .045 * dt); flow(s, 'f', 3 * dt / 75 * v, 0); b.run = true; continue;
      }
      const why = {
        oxy: () => s.r.algae < .1 ? '缺藻' : s.o[i] + s.c[i] > (was ? 950 : 750) ? '氣壓夠了，待命' : '',
        elec: () => n.w.q < .1 ? '缺水' : room('h') < .1 ? '氫滿了，接氫發電機' : s.o[i] + s.c[i] > (was ? 1050 : 850) ? '氣壓夠了，待命' : '',
        grow: () => n.w.q < .1 ? '缺水' : s.c[richest(s, b, 'c')] < (was ? 40 : 110) ? '附近二氧化碳不多，待命' : '',
        melt: () => s.r.ice < .1 ? '缺冰' : n.w.q > n.w.cap * (was ? .6 : .45) ? '水還夠，待命' : '',
        pure: () => n.d.q < .3 ? '沒有污水，待命' : room('w') < .3 ? '水管滿了' : s.r.dirt < 1 ? '缺土石' : '',
        cool: () => s.T[i] < (was ? 14 : 20) ? '夠涼了，待命' : n.w.q < .1 ? '缺水' : room('d') < .3 ? '污水滿了' : ''
      }[b.t]();
      if (why) { b.why = why; continue; }
      if (n.e.q < (was ? .5 : 3)) { b.why = '沒電'; continue; }
      n.e.q += d.e * dt; flow(s, 'e', 0, -d.e * dt); b.run = true; s.ran[b.t] = 1;
      if (b.t === 'oxy') { const a = .2 * dt, re = Math.min(1, s.cult / a); s.cult = Math.max(0, s.cult - a); s.r.algae -= a; emit(s, i, 'o', 380 * dt); s.T[i] += .25 * dt; flow(s, 'o', 380 * dt * re, 0); }
      if (b.t === 'elec') { n.w.q -= .2 * dt; n.h.q += .28 * dt; emit(s, i - 2 * W, 'o', 400 * dt); s.T[i] += .5 * dt; flow(s, 'w', 0, .2 * dt); flow(s, 'o', 400 * dt, 0); }
      if (b.t === 'grow') { const q = richest(s, b, 'c'), v = Math.min(s.c[q], 260 * dt), f = v / 260; s.c[q] -= v; n.w.q -= .07 * f; s.r.algae += .17 * f; s.cult += .17 * f; emit(s, i - W, 'o', 150 * f); flow(s, 'w', 0, .07 * f); flow(s, 'o', 150 * f, 0); }
      if (b.t === 'melt') { const v = .5 * dt; s.r.ice -= v; n.w.q += v; s.T[i] -= 2 * dt * (s.T[i] > 4); }
      if (b.t === 'pure') { const v = .4 * dt; n.d.q -= v; n.w.q += v; s.r.dirt -= .06 * dt; s.r.fert += .05 * dt; flow(s, 'w', v, 0); }
      if (b.t === 'cool') {
        const v = .15 * dt; n.w.q -= v; n.d.q += v; flow(s, 'w', 0, v); const [x, y] = xy(i);
        for (let yy = y - 7; yy <= y + 7; yy++) for (let xx = x - 7; xx <= x + 7; xx++) { const q = yy * W + xx; if (xx > 0 && xx < W - 1 && yy > 0 && yy < H - 1 && s.g[q] !== CORE && s.g[q] !== BED && Math.hypot(xx - x, yy - y) <= 7 && s.T[q] > 14) s.T[q] -= 5 / MAT[s.g[q]].cap * dt; }
      }
    }
  }

  /* 一格只裝一種氣體：o 和 c 同一格最多一個不是 0，兩個都是 0 就是真空。
     所有放氣、排擠、搬動都要經過這一段，不可以直接把另一種氣體加進格子 */
  const other = k => k === 'o' ? 'c' : 'o', AROUND = [1, -1, -W, W];
  const room = (s, i, k) => s.g[i] === OPEN && !s[other(k)][i];
  /* 從 i 往外找最近的一格，裝的是同一種氣體或真空 */
  function nearest(s, i, k, max) { const Q = [i], seen = new Set(Q); for (let h = 0; h < Q.length && h < max; h++) { const a = Q[h]; if (h && room(s, a, k)) return a; for (const d of AROUND) { const n = a + d; if (s.g[n] === OPEN && !seen.has(n)) { seen.add(n); Q.push(n); } } } return -1; }
  /* 把 i 格的氣體整份擠到別處，讓 i 變成真空。沒地方去就失敗 */
  function shove(s, i, max = 400) { const k = s.o[i] ? 'o' : 'c'; if (!s[k][i]) return true; const n = nearest(s, i, k, max); if (n < 0) return false; s[k][n] += s[k][i]; s[k][i] = 0; return true; }
  /* 在 i 格放出氣體：先找隔壁同種或真空的格子，都沒有就把原本那格的氣體擠開 */
  function emit(s, i, k, v) { let n = room(s, i, k) ? i : -1; if (n < 0) for (const d of AROUND) if (room(s, i + d, k) && s[k][i + d]) { n = i + d; break; } if (n < 0 && shove(s, i)) n = i; if (n < 0) return false; s[k][n] += v; return true; }
  /* 人用頭和腳周圍的空氣呼吸，取氧最多的那一格 */
  const nose = (s, i) => { let b = i; for (const n of [i - W, i - W - 1, i - W + 1, i - 1, i + 1]) if (s.g[n] === OPEN && s.o[n] > s.o[b]) b = n; return b; }, breathable = (s, i) => s.o[nose(s, i)];
  const richest = (s, b, k) => { const F = foot(b.t, b.i), [w] = size(b.t), A = [...F, ...F.filter((_, h) => h % w === 0).map(i => i - 1), ...F.filter((_, h) => h % w === w - 1).map(i => i + 1)]; return A.reduce((a, n) => s.g[n] === OPEN && s[k][n] > s[k][a] ? n : a, b.i); };
  /* 把混在同一格的氣體分開（開新地圖和讀舊存檔用）。每個相通的空間裡，二氧化碳放最下面，總量不變 */
  function separate(s) {
    const seen = new Uint8Array(N); for (let i = 0; i < N; i++) {
      if (s.g[i] !== OPEN) s.o[i] = s.c[i] = 0;
      if (seen[i] || s.g[i] !== OPEN) continue; const Q = [i]; seen[i] = 1; let mixed = false; for (let h = 0; h < Q.length; h++) { mixed = mixed || s.o[Q[h]] > 0 && s.c[Q[h]] > 0; for (const d of AROUND) { const n = Q[h] + d; if (s.g[n] === OPEN && !seen[n]) { seen[n] = 1; Q.push(n); } } }
      if (!mixed) continue; const O = Q.reduce((a, q) => a + s.o[q], 0), C = Q.reduce((a, q) => a + s.c[q], 0), n = Q.length, m = n < 2 ? (C > O ? 1 : 0) : Math.max(1, Math.min(n - 1, Math.round(n * C / (O + C)))); Q.sort((a, b) => b - a); Q.forEach((q, h) => { s.c[q] = h < m ? C / m : 0; s.o[q] = h < m ? 0 : O / (n - m); });
    } return s;
  }

  /* 只走訪挖開的格子；地形有變動才重建清單 */
  const maps = new WeakMap(), dT = new Float32Array(N);
  function shape(s) {
    let m = maps.get(s); if (m && m.v === s.gv && m.g === s.g) return m;
    const { g } = s, open = [], right = [], down = [], kx = new Float32Array(N), ky = new Float32Array(N), cap = new Float32Array(N);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (g[i] !== OPEN) continue; open.push(i); right.push(g[i + 1] === OPEN ? 1 : 0); down.push(g[i + W] === OPEN ? 1 : 0); }
    for (let i = 0; i < N; i++) { const a = MAT[g[i]]; cap[i] = g[i] === BED || g[i] === CORE ? 0 : 1 / a.cap; if (i % W < W - 1) kx[i] = Math.min(a.k, MAT[g[i + 1]].k); if (i + W < N) ky[i] = Math.min(a.k, MAT[g[i + W]].k); }
    maps.set(s, m = { v: s.gv, g, open: Int32Array.from(open), right: Uint8Array.from(right), down: Uint8Array.from(down), kx, ky, cap }); return m;
  }
  /* 相鄰兩格一對一對處理，隨時維持一格一種：
     同種或真空 → 往壓力低的一邊流；二氧化碳在氧上面 → 整格對調下沉；
     不同種且壓力差很多 → 低壓那格併進旁邊的同種格，讓出位置；差不多 → 偶爾對調，慢慢換位 */
  function gas(s) {
    const { o, c } = s, { open, right, down } = shape(s), n = open.length, back = s.gn = (s.gn || 0) + 1 & 1;
    const squeeze = (i, j) => { // i 是低壓，j 是高壓
      const A = o[i] ? o : c, B = A === o ? c : o; for (const d of AROUND) { const q = i + d; if (q !== j && A[q] > 0 && s.g[q] === OPEN) { A[q] += A[i]; A[i] = 0; const v = B[j] / 2; B[j] -= v; B[i] = v; return true; } } return false;
    };
    const pair = (i, j, fall) => {
      const oi = o[i], ci = c[i], oj = o[j], cj = c[j];
      if (oi && cj || ci && oj) {
        const pi = oi + ci, pj = oj + cj; if (pi * 1.5 < pj ? squeeze(i, j) : pj * 1.5 < pi && squeeze(j, i)) return;
        if (fall ? ci && Math.random() < .5 : Math.random() < .08) { o[i] = oj; c[i] = cj; o[j] = oi; c[j] = ci; } return;
      }
      if (oi || oj) { const f = .24 * (oi - oj); o[i] -= f; o[j] += f; } else if (ci || cj) { const f = fall ? .24 * (ci * 1.02 - cj * .98) : .24 * (ci - cj); c[i] -= f; c[j] += f; }
    };
    for (let q = 0; q < n; q++) { const h = back ? n - 1 - q : q, i = open[h]; if (down[h]) pair(i, i + W, true); if (right[h]) pair(i, i + 1, false); }
  }
  function heat(s, r = 1) {
    const { T } = s, { kx, ky, cap } = shape(s); dT.fill(0);
    for (let i = 0; i < N; i++) {
      const t = T[i]; if (kx[i]) { const f = kx[i] * (t - T[i + 1]); dT[i] -= f; dT[i + 1] += f; } if (ky[i]) { const f = ky[i] * (t - T[i + W]); dT[i] -= f; dT[i + W] += f; }
    }
    for (let i = 0; i < N; i++) T[i] += dT[i] * cap[i] * r;
  }

  const fade = (s, dt) => { const k = Math.exp(-dt / 60); for (const f in s.fl) { s.fl[f][0] *= k; s.fl[f][1] *= k; } };
  function step(s, dt = .1) {
    if (s.over) return;
    s.t += dt; s.n = (s.n || 0) + 1; fade(s, dt);
    machines(s, dt); gas(s); if (s.n % 10 === 0) offers(s); if (s.n % 5 === 0) heat(s);
    after(s, dt);
  }
  /* 沒在看的小鎮：同一套規則，每次走 0.3 秒。換鎮時不必轉換資料，總量自然相同 */
  const LEAP = .3;
  function leap(s) {
    if (s.over) return;
    s.t += LEAP; s.n = (s.n || 0) + 3; s.lp = (s.lp || 0) + 1; fade(s, LEAP);
    machines(s, LEAP); gas(s); gas(s); gas(s); if (s.lp % 4 === 0) offers(s); if (s.lp % 2 === 0) heat(s, 1.2);
    after(s, LEAP);
  }
  function after(s, dt) {
    s.p.forEach((p, k) => person(s, p, k, dt));
    s.hold = Object.keys(s.fl).every(f => loop(s, f) >= .8) ? s.hold + dt : 0;
    const L = goals(s), G = L[s.goal]; if (G && G.v(s) >= G.need) { for (const k in G.r) s.r[k] += G.r[k]; s.goal++; say(s, '完成：' + G.t, POD); if (s.goal === L.length) s.won = true; }
  }
  function alerts(s) {
    const a = [], add = (m, i, bad, left) => a.push({ m, i, bad, left });
    for (const p of s.p) { if (p.dead) continue; if (p.faint) add(p.n + '昏迷中', p.i, 1, (p.lim || 40) - p.faint); else if (p.breath < 50) add(p.n + '缺氧', p.i, 1); else if (s.T[p.i] > 48 + p.sk.heat * 6) add(p.n + '過熱', p.i, 1); }
    const b = t => s.b.find(q => q.t === t && q.on);
    const off = s.b.find(q => q.why === '沒電'); if (off) add('設備沒電', off.i, 1);
    const un = s.b.find(q => q.why.startsWith('還沒接')); if (un) add(BLD[un.t].n + un.why, un.i);
    if (b('oxy') && s.r.algae < 5) add('藻快用完', b('oxy').i);
    if (s.r.food < 2) add('餐點快沒了', b('farm') ? b('farm').i : POD);
    const cu = s.j.find(j => j.why === '到不了'); if (cu && !s.j.some(j => j.w >= 0)) add('有指令到不了，試試補梯子', cu.i);
    const lack = s.j.find(j => j.why === '缺料'); if (lack) add('缺材料：' + BLD[lack.t].n, lack.i);
    return a;
  }
  /* 存檔：執行中的工作以指令編號記住，載入後重新分派 */
  function save(s) { net(s); flush(s); const q = JSON.parse(JSON.stringify(s, (k, v) => k === 'act' || k === 'path' ? null : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v)); q.j.forEach(j => j.w = -1); return q; }
  const load = q => q && q.v === 3 && Array.isArray(q.g) && q.g.length === N ? separate(save({ kind: 'mild', gv: 0, away: false, kits: 2, got: {}, sent: {}, ...q })) : null;

  /* 離開：人最多到瀕死。回來：給 90 秒急救，切來切去不會重新計時 */
  const RESCUE = 90;
  const leave = s => { s.away = true; };
  const arrive = s => { s.away = false; for (const p of s.p) if (!p.dead && (p.faint || p.hp < 40)) p.lim = RESCUE; };
  function kit(s) { // 補給箱：氧氣灌進生命艙周圍，每人吃一餐
    if (!s.kits) return false; s.kits--; const F = flood(s, POD), near = new Set(F.Q.filter(i => F.D[i] < 14)); for (const p of s.p) if (!p.dead) { near.add(p.i); near.add(p.i - W); }
    for (const i of near) if (s.g[i] === OPEN) { s.o[i] = Math.max(s.o[i], 900); s.c[i] = 0; }
    for (const p of s.p) if (!p.dead) { p.food = Math.max(p.food, 60); p.breath = Math.max(p.breath, 60); if (p.faint) p.hp = Math.max(p.hp, 26); } return true;
  }
  /* 示範用：把排好的指令立刻完成，不花材料 */
  function instant(s) { for (const j of [...s.j].sort((a, b) => (a.k === 'dig' ? 0 : 1) - (b.k === 'dig' ? 0 : 1))) { if (j.k === 'build') for (const [k, v] of Object.entries(BLD[j.t].cost)) s.r[k] += v; finish(s, j); } }
  return { W, H, N, DAY, OPEN, DIRT, ALGAE, COAL, COPPER, ICE, ROCK, BED, CORE, TILE, MAT, RES, BLD, LINE, TABS, SK, COLS, GOALS, KEEP, net, link, foot, size, free, PODC, total, loop, train, recruit, POD, xy, goals, create, order, demolish, step, leap, LEAP, gas, breathable, separate, leave, arrive, kit, instant, RESCUE, flow, alerts, save, load, solid, stand, bAt, afford, flood };
})();
if (typeof module !== 'undefined') module.exports = Sim;
