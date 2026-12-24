/* 世界：多座小鎮與幹線。只有正在看的小鎮用細步計算，其餘用同一套規則走大步 */
const World = (() => {
  const S = typeof Sim !== 'undefined' ? Sim : require('./sim.js');
  const HOUR = 100, CAP = 24 * HOUR; // 離線時真實 1 小時算遊戲 1 天，最多結算 24 小時
  /* cap 每秒上限；keep 送出方保留的比例 */
  const TRUNK = { e: { cap: 6, keep: .5 }, w: { cap: .5, keep: .3 }, d: { cap: .5, keep: 0 }, h: { cap: .5, keep: 0 } };
  const PLACE = [{ n: '溫帶鎮', kind: 'mild', d: '有冰、藻和銅，熱源很深' }, { n: '熱岩鎮', kind: 'hot', d: '地熱就在腳下，銅和煤多，沒有冰' }];
  const make = (towns, cur = 0) => ({ v: 1, cur, n: 0, day: '', dir: { e: 0, w: 0, d: 0, h: 0 }, rate: { e: 0, w: 0, d: 0, h: 0 }, towns });
  const create = seed => make([S.create(seed), null]);
  const here = w => w.towns[w.cur];

  const port = s => s && s.b.find(b => b.t === 'port' && b.on);
  const linked = w => w.towns.every(port);
  /* 幹線：取供給、上限、對方空位三者最小。這裡送出多少，那裡就收到多少 */
  function trunk(w, dt) {
    const ok = linked(w); for (const s of w.towns) if (s) s.linked = ok;
    for (const k in TRUNK) {
      let v = 0; const d = w.dir[k];
      if (ok && d) {
        const [a, b] = d > 0 ? w.towns : [w.towns[1], w.towns[0]], A = S.link(a, port(a), k), B = S.link(b, port(b), k), { cap, keep } = TRUNK[k];
        if (A && B) v = Math.max(0, Math.min(cap * dt, A.q - A.cap * keep, B.cap * .95 - B.q));
        if (v) { A.q -= v; B.q += v; a.sent[k] = (a.sent[k] || 0) + v; b.got[k] = (b.got[k] || 0) + v; if (k === 'e' || k === 'w') { S.flow(a, k, 0, v); S.flow(b, k, v, 0); } }
      }
      w.rate[k] += (v / dt - w.rate[k]) * Math.min(1, dt / 5);
    }
  }
  function step(w) {
    S.step(here(w)); if (++w.n % 3) return;
    w.towns.forEach((s, i) => { if (s && i !== w.cur) S.leap(s); }); trunk(w, S.LEAP);
  }
  function go(w, i, seed) {
    if (i === w.cur) return; S.leave(here(w)); w.cur = i;
    if (!w.towns[i]) w.towns[i] = S.create(seed ?? here0(w).seed + 1, PLACE[i].kind); S.arrive(here(w));
  }
  const here0 = w => w.towns[0];
  const stock = s => ({ o: s.g.reduce((a, g, i) => g ? a : a + s.o[i], 0), w: S.total(s, 'w'), e: S.total(s, 'e'), food: s.r.food, algae: s.r.algae, ice: s.r.ice, copper: s.r.copper });
  /* 離線結算。回傳每座小鎮前後的存量，給交班報告用 */
  function away(w, sec) {
    const T = Math.min(CAP, sec); if (T < 1) return null; const old = w.towns.map(s => s && { ...stock(s), harvest: s.stat.harvest });
    for (const s of w.towns) if (s) S.leave(s);
    for (let t = 0; t < T; t += S.LEAP) { for (const s of w.towns) if (s) S.leap(s); trunk(w, S.LEAP); }
    S.arrive(here(w)); return { sec: T, towns: w.towns.map((s, i) => s && { a: old[i], b: { ...stock(s), harvest: s.stat.harvest }, weak: s.p.filter(p => !p.dead && (p.faint || p.hp < 40)).map(p => p.n) }) };
  }
  /* 每天第一次上線，每座小鎮補一個補給箱，最多留三個 */
  function daily(w, day) { if (w.day === day) return false; const first = !w.day; w.day = day; if (first) return false; for (const s of w.towns) if (s) s.kits = Math.min(3, s.kits + 1); return true; }
  const save = w => ({ ...w, towns: w.towns.map(s => s && S.save(s)) });
  const load = q => { if (!q || q.v !== 1 || !Array.isArray(q.towns)) return null; const t = q.towns.map(s => s && S.load(s)); return t[0] ? { ...make(t, t[q.cur] ? q.cur : 0), n: q.n || 0, day: q.day || '', dir: { ...make([]).dir, ...q.dir } } : null; };

  /* 示範世界：兩座已經蓋好、用幹線互相供應的小鎮 */
  function demo() {
    const w = make([S.create(7), S.create(8, 'hot')]), [A, B] = w.towns, i = (x, y) => y * S.W + x;
    const O = (s, t, x, y) => S.order(s, 'build', i(x, y), t), H = (s, t, a, b, y) => { for (let x = a; x <= b; x++) O(s, t, x, y); }, V = (s, t, x, a, b) => { for (let y = a; y <= b; y++) O(s, t, x, y); }, dig = (s, a, b, c, d) => { for (let y = b; y <= d; y++) for (let x = a; x <= c; x++) if (s.g[i(x, y)]) S.order(s, 'dig', i(x, y)); };
    for (const s of [A, B]) {
      dig(s, 15, 28, 33, 30); S.instant(s); dig(s, 18, 21, 22, 23); V(s, 'ladder', 34, 24, 30); S.instant(s);
      O(s, 'oxy', 27, 23); O(s, 'crank', 25, 23); O(s, 'bed', 35, 23); O(s, 'bed', 37, 23); O(s, 'pure', 18, 23); O(s, 'toilet', 21, 23); O(s, 'farm', 19, 30); O(s, 'farm', 17, 30); O(s, 'farm', 21, 30); O(s, 'grow', 25, 30); O(s, 'grow', 27, 30); O(s, 'oxy', 29, 30); O(s, 'farm', 15, 30); O(s, 'cool', 23, 30); O(s, 'cool', 29, 23);
      H(s, 'e', 18, 41, 21); V(s, 'e', 24, 22, 30); H(s, 'e', 22, 30, 30); H(s, 'w', 23, 24, 21); V(s, 'w', 23, 22, 30); H(s, 'w', 15, 28, 30); H(s, 'w', 17, 22, 22); H(s, 'w', 24, 30, 22); H(s, 'd', 18, 30, 23); V(s, 'd', 22, 24, 30); H(s, 'd', 22, 24, 30);
      for (let k = 0; k < 3; k++) { s.offer = [{ n: s === A ? ['阿土', '小滿', '豆花'][k] : ['石榴', '栗子', '麻糬'][k], sk: { run: 1, build: 1 } }]; S.recruit(s, 0); }
      if (s === B) ['火生', '煤球', '阿熔'].forEach((n, k) => s.p[k].n = n); s.goal = 7; s.nextOffer = 99; s.r.food = 16; s.r.fert = 6; s.r.copper = 90; s.r.dirt = 260; s.r.algae = 150; s.r.coal = 20;
    }
    O(A, 'melt', 23, 23); O(A, 'port', 41, 23); H(A, 'w', 24, 41, 21); A.r.ice = 260; O(A, 'tank', 39, 23);
    O(B, 'port', 23, 23); O(B, 'geo', 40, 23); O(B, 'bat', 39, 23);
    S.instant(A); S.instant(B); w.dir.w = 1; w.dir.e = -1; w.day = ''; for (const s of w.towns) { s.ran.grow = s.ran.pure = s.ran.oxy = 1; s.stat.harvest = 4; }
    for (let t = 0; t < 400; t += S.LEAP) { for (const s of w.towns) S.leap(s); trunk(w, S.LEAP); }
    for (const n of S.net(B).w.list) n.q *= .25;
    for (const s of w.towns) { s.ev = []; s.offer = null; s.nextOffer = s.t + 200; s.goal = S.goals(s).length; s.won = true; s.r.food = 11; s.b.filter(b => b.t === 'farm').forEach((b, k) => b.g = .35 + k * .18); } return w;
  }
  return { HOUR, CAP, TRUNK, PLACE, create, make, here, port, linked, trunk, step, go, stock, away, daily, save, load, demo };
})();
if (typeof module !== 'undefined') module.exports = World;
