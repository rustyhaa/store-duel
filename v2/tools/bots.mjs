// 밸런스 확인: 봇 네 가지를 상권마다 여러 판 돌림. 쓰는 법: node tools/bots.mjs [판수] [상권]
import { Sim, P, AREAS, WEATHER, CAP, LAYOUT, UPGRADES } from '../src/sim.js';
const N = +process.argv[2] || 40;
function weatherOrder(s, smart) {
  let q = s.recommendAll();
  if (smart) {
    const f = s.forecast[s.day], A = AREAS[s.area];
    q = P.map((p, i) => { const last = s.hist.at(-1), wm = f.w && WEATHER[f.w].m[p.id] || 1, e = A.base[p.id] * (1 + (wm - 1) * f.p) + (last && last.miss[i] ? 0.5 : 0);
      const real = s.inv[i].shelf.length + s.inv[i].back.length; return Math.max(0, Math.round((p.life === 1 ? e * 1.05 : e * 1.35) - real)); });
  }
  while (s.orderCost(q) > s.cash) { const k = q.indexOf(Math.max(...q)); q[k]--; s.short = (s.short || 0) + 1; }
  return q;
}
export function play(area, seed, kind) {
  const s = new Sim({ area, seed }); let maxIn = 0, sumIn = 0, n = 0, tight = 0;
  let clock = 0, next = 0;
  while (true) {
    if (kind === 'smart' && s.day >= 1) { if (!s.up.cart && s.cash > 200000) s.buyUpgrade('cart'); if (!s.up.sign && s.cash > 380000 && s.day < 3) s.buyUpgrade('sign'); }
    const q = kind === 'idle' ? s.recommendAll() : weatherOrder(s, kind === 'smart'); while (s.orderCost(q) > s.cash) { const k = q.indexOf(Math.max(...q)); q[k]--; }
    const want = kind === 'idle' ? s.recommendAll() : q; if (s.short) { tight++; s.short = 0; } s.sendOrder(q);
    while (s.phase !== 'done') {
      s.update(0.1); clock += 0.1; const inn = s.customers.filter(c => c.inside && !c.enter).length; if (s.phase === 'open') { maxIn = Math.max(maxIn, inn); sumIn += inn; n++; }
      if (kind === 'idle') continue;
      if (kind === 'slow') { if (clock < next) continue; next = clock + 2.2; }   // 2.2초에 한 번만 판단하는 느린 손
      const m = s.manager, busy = m.cur && m.cur.type === 'shelf';
      const urgent = s.queue.some(c => c.wait > 3.5) || s.queue.length >= 3;
      if (urgent && !busy) s.tapCounter();
      else if (!m.tasks.length && !busy && !(s.queue.length && m.cur && m.cur.type === 'counter' && s.queue[0].wait > 2) && !s.regs.m) {
        const c = P.filter(p => s.inv[p.i].back.length && s.inv[p.i].shelf.length < CAP * 0.6).sort((a, b) => s.inv[a.i].shelf.length - s.inv[b.i].shelf.length || b.price - a.price).slice(0, s.up.cart ? 3 : 1);
        c.forEach(p => s.tapShelf(p.i));
        if (!c.length && kind === 'smart' && !s.queue.length) { const g = P.find(p => !s.inv[p.i].shelf.length && !s.inv[p.i].back.length && s.book(p.i) > 0); if (g) s.tapShelf(g.i); }
      }
      if (kind === 'smart' && s.t > 19 * 60) s.expiring().forEach(i => { if (s.inv[i].shelf.length >= 2) s.discount(i); });
    }
    if (s.bankrupt || s.finished) break; s.toNight();
  }
  const sum = k => s.hist.reduce((a, x) => a + x[k], 0);
  return { me: s.total(), ai: s.total('rival'), cash: s.cash, lost: sum('lost'), lq: sum('lostQueue'), cust: sum('cust'), waste: sum('waste'), hit: sum('hitWon'), cross: sum('crossIn'), maxIn, avgIn: sumIn / n, tight, bust: s.bankrupt, rating: s.rating, found: s.hist.reduce((a, x) => a + x.found.length, 0), minCash: Math.min(...s.hist.map(x => x.cash - 0)), left: s.hist.map(x => Math.round(x.cash / 1000)) };
}
if (process.argv[1].endsWith('bots.mjs')) for (const area of (process.argv[3] ? [process.argv[3]] : Object.keys(AREAS))) for (const kind of ['idle', 'slow', 'basic', 'smart']) {
  const R = []; for (let k = 0; k < N; k++) R.push(play(area, 's' + k, kind));
  const av = f => R.reduce((a, r) => a + f(r), 0) / N;
  console.log(area.padEnd(7), kind.padEnd(6), '나', Math.round(av(r => r.me) / 1000) + 'k', 'AI', Math.round(av(r => r.ai) / 1000) + 'k', '이김', Math.round(av(r => r.me > r.ai) * 100) + '%', '손님/일', (av(r => r.cust) / 5).toFixed(1), '이탈/일', (av(r => r.lost) / 5).toFixed(1), '(줄', (av(r => r.lq) / 5).toFixed(1) + ')', '폐기', Math.round(av(r => r.waste) / 1000) + 'k', '적중', Math.round(av(r => r.hit) / 1000) + 'k', '넘어옴', av(r => r.cross).toFixed(1), '매장안 평균', av(r => r.avgIn).toFixed(1), '최대', av(r => r.maxIn).toFixed(1), '돈부족밤', av(r => r.tight).toFixed(1), '파산', Math.round(av(r => r.bust) * 100) + '%', '평점', av(r => r.rating).toFixed(1), '실사', av(r => r.found).toFixed(1), R[0].left.join('/'));
}
