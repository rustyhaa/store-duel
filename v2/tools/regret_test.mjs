// 정산의 "이랬다면 +얼마"가 맞는지: 같은 날을 그 조언대로 다시 돌려 실제로 더 남은 돈과 견줌.  node tools/regret_test.mjs home 40
import { Sim, P } from '../src/sim.js';
const area = process.argv[2] || 'home', N = +process.argv[3] || 40;
const fit = (s, q) => { while (s.orderCost(q) > s.cash) { const k = q.indexOf(Math.max(...q)); if (!q[k]) break; q[k]--; } return q; };
function day(s, q, pace, auto) {   // auto: 이 상품만 매대가 비면 바로 채워 줌("올려 뒀다면")
  s.autoOpen = s.trial = true; s.sendOrder(q); let clock = 0, next = 0;
  while (s.phase !== 'done') {
    s.update(.1); clock += .1; if (auto != null) { const v = s.inv[auto]; while (v.back.length && v.shelf.length < P[auto].cap) v.shelf.push(v.back.shift()); }
    if (clock < next) continue; next = clock + pace; const m = s.manager, busy = m.cur && m.cur.type === 'shelf';
    if ((s.queue.some(c => c.wait > 3.5) || s.queue.length >= 3) && !busy) s.tapCounter();
    else if (!m.tasks.length && !busy && !s.regs.m && !(s.queue.length && m.cur && m.cur.type === 'counter')) { const c = P.filter(p => s.inv[p.i].back.length && s.inv[p.i].shelf.length < p.cap * (s.phase === 'prep' ? 1 : .6)).sort((a, b) => s.inv[a.i].shelf.length - s.inv[b.i].shelf.length || b.price - a.price)[0]; if (c) s.tapShelf(c.i); }
  }
}
const NAME = { short: '더 넣었다면', waste: '덜 넣었다면', back: '매대에 올렸다면', left: '덜 넣었다면(마지막 날)', queue: '줄' };
for (const [nm, pace] of [['부지런', .8], ['느린 손', 2.2], ['아주 느린 손', 6]]) {
  const A = {}; let days = 0;
  for (let k = 0; k < N; k++) {
    const s = new Sim({ area, seed: 'g' + k });
    while (true) {
      const q = fit(s, s.recommendAll()), sv = s.save(); day(s, q.slice(), pace); days++; const g = s.regret(), t = g && g.top;
      if (t) {
        const a = A[t.k] = A[t.k] || { n: 0, t: 0, say: 0, real: 0, bad: 0, wrong: 0 }; a.n++; if (t.k === 'waste' && s.st.missBack[t.i] > 0) a.wrong++;
        if (t.k !== 'queue') { const c = Sim.load(sv), q2 = q.slice(); if (t.k !== 'back') q2[t.i] = Math.max(0, q2[t.i] + (t.k === 'short' ? t.n : -t.n));
          if (c.orderCost(q2) <= c.cash) { day(c, q2, pace, t.k === 'back' ? t.i : null); const x = c.st.profit - s.st.profit; a.t++; a.say += t.won; a.real += x; if (x <= 0) a.bad++; } }
      }
      if (s.bankrupt || s.finished) break; s.toNight();
    }
  }
  for (const [k, a] of Object.entries(A)) console.log(area, nm.padEnd(6), `${days}일 중`, NAME[k], a.n + '번', a.t ? `말한 금액 ${(a.say / a.t / 1000).toFixed(1)}k → 실제 ${(a.real / a.t / 1000).toFixed(1)}k (${Math.round(a.real / a.say * 100)}%) · 이득 없음 ${Math.round(a.bad / a.t * 100)}%` : '');
}
