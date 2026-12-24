/* 風格：同一套圖形，換上色規則、材質畫法、光線與介面色。規則和存檔不受影響 */
const Look = (() => {
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), lum = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255, sat = c => { const m = Math.max(...c); return m ? (m - Math.min(...c)) / m : 0; }, gray = (c, k) => { const l = lum(c) * 255; return c.map(v => l + (v - l) * k); };
  const FACES = new Set(['201,154,120', '168,117,83', '217,180,150', '138,91,65', '197,143,106', '220,183,156']), skin1 = c => FACES.has(c.join()); // 膚色統一處理，免得有人發亮有人不亮
  /* map(顏色, 用途, 是否墨線, 是否描邊)：用途 m 設備與人物、g 地層、w 岩壁、o 指令與選取框 */
  const ALL = {
    ink: { n: '墨線手繪', d: '粗墨線、低彩度，現在的樣子' },
    paint: { n: '厚塗寫實', d: '沒有輪廓線，金屬有體積，燈光照亮洞穴',
      vol: true, soft: true, dabs: 2, rimInk: .5, noHatch: true, wall: [[70, 66, 58], [56, 74, 86], [62, 72, 48], [92, 52, 40]], dark: [4, 6, 12, 1.12], lights: .55, grain: .5,
      map: (c, r, ink) => ink ? [12, 12, 15, r === 'm' ? .62 : .5] : r === 'g' ? gray(c, 1.15).map(v => v * .95) : r === 'm' ? gray(c, 1.12).map(v => v * 1.08) : c,
      pipe: { e: '#a58a3e', w: '#5f94a3', d: '#80603a', h: '#96606f' } },
    noir: { n: '剪影光影', d: '地層與設備化成黑影，只有燈、液體和管線發亮',
      soft: true, dabs: 0, noHatch: true, rimInk: 0, back: true, wall: [[150, 158, 132], [112, 164, 182], [132, 164, 98], [206, 104, 62]], dark: [5, 12, 17, 1.12], lights: .5, grain: .6,
      map: (c, r, ink) => ink ? [4, 7, 9] : skin1(c) ? mix([10, 14, 16], c, .62) : r === 'g' ? lum(c) > .56 && sat(c) > .3 ? c.map(v => v * .8) : mix([6, 10, 12], c, c[1] > c[0] * 1.08 && c[1] > c[2] * 1.2 ? .5 : lum(c) > .42 ? .36 : .13) : r === 'm' ? sat(c) > .36 && lum(c) > .4 ? gray(c, 1.35).map(v => v * 1.12) : mix([8, 13, 16], [120, 146, 150], lum(c) ** 2 * .75) : c,
      pipe: { e: '#f0c24e', w: '#6fd0e8', d: '#c88a4a', h: '#ee90b4' }, pipeInk: '#0a1012' },
    blue: { n: '工程藍圖', d: '整座基地是一張剖面圖，管線最清楚',
      sym: true, dabs: 0, grid: ['#9fd0ec1c', '#9fd0ec40'], wall: [[11, 34, 60], [11, 34, 60], [11, 34, 60], [11, 34, 60]], dark: null, lights: 0, grain: .35,
      map: (c, r, ink) => ink ? r === 'o' ? [8, 26, 46] : [184, 217, 234] : skin1(c) ? [70, 118, 152] : r === 'g' ? mix([20, 55, 88], [70, 120, 156], lum(c) * .35) : r === 'm' ? sat(c) > .5 && lum(c) > .5 ? c : mix([12, 38, 66], [92, 146, 182], lum(c) ** 1.2) : c,
      pipe: { e: '#f2c94c', w: '#58c7ee', d: '#d29457', h: '#f08fb5' }, pipeInk: '#0b223c' },
    print: { n: '古籍版畫', d: '泛黃紙張上的地質剖面圖，用線條密度分地層',
      sym: true, light: true, dabs: 0, wall: [[229, 215, 183], [219, 214, 193], [220, 214, 178], [233, 204, 170]], dark: null, lights: 0, grain: 1,
      map: (c, r, ink, st) => ink ? [46, 33, 25] : r === 'g' ? mix([204, 184, 144], c, .3) : r === 'm' ? mix(gray(c, 1.15), [238, 222, 186], .4) : r === 'o' && st && lum(c) > .68 && sat(c) < .35 && c[2] !== 214 ? [64, 38, 26] : c,
      pipe: { e: '#c08a1c', w: '#3f7f9c', d: '#7a4f2a', h: '#b0567a' }, pipeInk: '#2e2119' },
    pixel: { n: '像素', d: '低解析度點陣與有限色盤，像經典沙盒遊戲',
      px: 23, dabs: 1, noHatch: true, dark: [10, 8, 26, .95], lights: .3, grain: 0, wall: [[66, 58, 66], [54, 72, 98], [58, 70, 54], [92, 48, 54]],
      map: (c, r) => r === 'o' ? c : gray(c, 1.5).map(v => v * 1.12), pipe: { e: '#d9a83a', w: '#58a8c8', d: '#94683c', h: '#c0688c' },
      pal: '0d0b14 1a1622 2a2233 3b2f3f 54414a 6e5552 8a6e5e a88d72 c8b08c e6d6b0 fbf3d8 2b1c18 4a2c20 6b3f2a 8c5636 b07444 d09a5c 1d2a1e 2f4428 466331 6a8a3c 98b050 1a2838 27425a 3b6480 5890a8 86bcc8 c0e0e0 5a1e24 8a2c2c b84832 dc7838 f0ae48 f8dc80 5c3450 8a4a6c c07898 4c5058 6c7278 949a98' }
  };
  let id = 'ink', cur = ALL.ink, role = null, cache = new Map();
  const T = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  function parse(v) { T.fillStyle = '#000'; T.fillStyle = v; const q = T.fillStyle; if (q[0] === '#') return [parseInt(q.slice(1, 3), 16), parseInt(q.slice(3, 5), 16), parseInt(q.slice(5, 7), 16), 1]; return q.match(/[\d.]+/g).map(Number); }
  function tint(v, r, st) {
    if (!cur.map || typeof v !== 'string') return v; const k = r + st + v; let o = cache.get(k); if (o) return o;
    const c = parse(v), rgb = c.slice(0, 3), q = cur.map(rgb, r, rgb[0] === 21 && rgb[1] === 17 && rgb[2] === 14, st); o = `rgba(${q.slice(0, 3).map(n => Math.max(0, Math.min(255, Math.round(n))))},${c[3] * (q[3] ?? 1)})`; if (cache.size > 6000) cache.clear(); cache.set(k, o); return o;
  }
  const P = CanvasRenderingContext2D.prototype, F = Object.getOwnPropertyDescriptor(P, 'fillStyle'), S = Object.getOwnPropertyDescriptor(P, 'strokeStyle');
  /* 掛在畫布上，之後畫的顏色都會先經過目前風格 */
  const skin = (c, r) => { for (const [n, D, st] of [['fillStyle', F, 0], ['strokeStyle', S, 1]]) Object.defineProperty(c, n, { configurable: true, get() { return D.get.call(c); }, set(v) { D.set.call(c, tint(v, role || r, st)); } }); return c; };
  const as = (r, f) => (...a) => { const o = role; role = r; try { return f(...a); } finally { role = o; } };

  /* 像素風格：色盤查表加規則網點 */
  let lut; const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v - 7.5) * .6);
  function quant(c, w, h) {
    if (!lut) { const p = ALL.pixel.pal.split(' ').map(v => [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16))); lut = new Uint32Array(32768); for (let i = 0; i < 32768; i++) { const r = (i >> 10) * 8.2, g = (i >> 5 & 31) * 8.2, b = (i & 31) * 8.2; let m = 1e9, k; for (const q of p) { const d = (q[0] - r) ** 2 * .9 + (q[1] - g) ** 2 * 1.4 + (q[2] - b) ** 2 * .7; if (d < m) { m = d; k = q; } } lut[i] = 255 << 24 | k[2] << 16 | k[1] << 8 | k[0]; } }
    const im = c.getImageData(0, 0, w, h), a = im.data, o = new Uint32Array(a.buffer), q = v => v < 0 ? 0 : v > 255 ? 31 : v >> 3;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const n = BAY[(y & 3) << 2 | x & 3], k = i << 2; o[i] = lut[q(a[k] + n) << 10 | q(a[k + 1] + n) << 5 | q(a[k + 2] + n)]; }
    c.putImageData(im, 0, 0);
  }
  return { ALL, skin, as, quant, get id() { return id; }, get cur() { return cur; }, set(v) { id = ALL[v] ? v : 'ink'; cur = ALL[id]; cache.clear(); document.documentElement.dataset.look = id; } };
})();
