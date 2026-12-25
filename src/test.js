/* 小鎮、幹線與離線規則的檢查：node src/test.js */
const S = require('./sim.js'), World = require('./world.js'), ok = (n, v, x = '') => { console.log(v ? '通過' : '失敗', n, x); if (!v) process.exitCode = 1; };
const sum = a => a.reduce((x, y) => x + y, 0), water = w => sum(w.towns.map(s => S.total(s, 'w')));
{ // 一格只有一種氣體，土裡沒有氣體；搬動時總量不變
  const mixed = s => s.g.reduce((a, g, i) => a + (g ? s.o[i] > 0 || s.c[i] > 0 : s.o[i] > 0 && s.c[i] > 0), 0), w = World.demo(); let bad = 0; for (let i = 0; i < 4000; i++) { World.step(w); if (i % 20 === 0) for (const s of w.towns) bad += mixed(s); }
  ok('兩座小鎮跑 4 天，沒有任何一格混到兩種氣體', !bad, bad);
  const s = S.create(7), tot = k => s[k].reduce((a, b) => a + b, 0), a = [tot('o'), tot('c')]; s.p.forEach(p => p.dead = true); s.over = false; for (let i = 0; i < 3000; i++) S.gas(s); ok('氣體自己流動時總量守恆', Math.abs(tot('o') / a[0] - 1) + Math.abs(tot('c') / a[1] - 1) < 1e-6 && !mixed(s));
  const low = k => { let v = 0, n = 0; for (let y = 17; y <= 23; y++) for (let x = 23; x <= 42; x++) { const i = y * 64 + x; if (!s.g[i]) { v += s[k][i] * y; n += s[k][i]; } } return v / n; }; ok('二氧化碳沉在氧的下面', low('c') > low('o') + 1, low('c').toFixed(1) + ' / ' + low('o').toFixed(1));
  const old = JSON.parse(JSON.stringify(S.save(S.create(3)))); let O = 0; old.o = old.o.map((v, i) => old.g[i] ? 0 : (O += 500, 500)); old.c = old.c.map((v, i) => old.g[i] ? 0 : 200); const q = S.load(old); ok('舊存檔的混合氣體會分開，氧的總量不變', !mixed(q) && Math.abs(q.o.reduce((a, b) => a + b, 0) / O - 1) < 1e-6);
}
{ // 切換小鎮不改變任何存量
  const w = World.demo(), a = JSON.stringify(World.save(w).towns.map(s => [s.o, s.c, s.T, s.L, s.r])); World.go(w, 1); World.go(w, 0); World.go(w, 1);
  ok('來回切換三次，存量完全相同', a === JSON.stringify(World.save(w).towns.map(s => [s.o, s.c, s.T, s.L, s.r])));
}
{ // 幹線不會憑空多出或少掉
  const w = World.demo(); let bad = 0; for (let i = 0; i < 3000; i++) { World.step(w); const a = water(w); World.trunk(w, S.LEAP); bad = Math.max(bad, Math.abs(water(w) - a)); }
  ok('幹線兩端總量守恆', bad < 1e-6); ok('溫帶鎮有送出水', w.towns[1].got.w > 5, w.towns[1].got.w.toFixed(1)); ok('熱岩鎮有送出電', w.towns[0].got.e > 5, w.towns[0].got.e.toFixed(1));
}
{ // 細步與大步的結果要接近
  const base = World.save(World.demo()), run = m => { const r = []; for (let k = 0; k < 6; k++) { const s = S.load(base.towns[0]); s.linked = false; const v = []; for (let t = 0; t < 800; t += m === 'step' ? .1 : .3) { S[m](s); if (t > 400) v.push(World.stock(s)); } r.push(v); } return k => sum(r.map(v => sum(v.map(q => q[k])) / v.length)) / r.length; }, a = run('step'), b = run('leap');
  for (const [k, n] of [['o', '氧'], ['w', '水'], ['algae', '藻'], ['ice', '冰']]) { const e = b(k) / a(k) - 1; ok('八天後大步與細步的' + n + '相差 5% 以內', Math.abs(e) < .05, (e * 100).toFixed(1) + '%'); }
}
{ // 離線不死人，回來不理會才會死，切換不重置倒數，補給箱能救
  const w = World.create(7); World.away(w, 2400); const s = w.towns[0]; ok('空基地離線 24 小時沒有人死', s.p.every(p => !p.dead)); ok('但有人瀕死', s.p.some(p => p.faint || p.hp < 40), s.p.map(p => p.hp | 0).join('/'));
  const q = World.load(JSON.parse(JSON.stringify(World.save(w)))); for (let i = 0; i < 300; i++) World.step(q); const f = Math.max(...q.towns[0].p.map(p => p.faint)); World.go(q, 1); World.go(q, 0); ok('切換後倒數沒有重來', Math.max(...q.towns[0].p.map(p => p.faint)) >= f && f > 20, f.toFixed(0));
  let t = 0; while (!s.p.some(p => p.dead) && t < 400) { World.step(w); t += .1; } ok('回來什麼都不做，約 90 秒後死人', t > 80 && t < 130, t.toFixed(0) + ' 秒');
  const r = q.towns[0]; ok('可以開補給箱', S.kit(r)); for (let i = 0; i < 300; i++) World.step(q); ok('補給箱救回所有人', r.p.every(p => !p.dead && !p.faint), r.p.map(p => p.hp | 0).join('/'));
}
{ // 示範世界離線 24 小時仍然健康
  const w = World.demo(), t = Date.now(), r = World.away(w, 2400); ok('示範世界離線 24 小時無人瀕死', r.towns.every(q => !q.weak.length), `結算 ${Date.now() - t} 毫秒`); console.log(w.towns.map(s => ['o', 'w', 'f', 'e'].map(k => S.loop(s, k).toFixed(2)).join(' ') + ' ' + JSON.stringify(World.stock(s)) + ' T' + Math.round(s.T[S.POD])).join('\n'));
}
