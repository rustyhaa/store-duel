// 밸런스 확인. 손은 사람 속도로 맞춤: 한 번에 하나씩, 끝나면 1.5초 생각하고 다음. 계산할 손님이 있으면 계산이 먼저.
// 쓰는 법: node tools/bots.mjs [판수] [상권]     (전에는 0.1초마다 판단하는 봇으로 재서 사람에게는 너무 어려웠음)
import { Sim, P, AREAS, UPGRADES } from '../src/sim.js';
const N = +process.argv[2] || 40;
const GOOD = { home: ['fry', 'cctv'], office: ['coffee2', 'sign'], campus: ['alba', 'fry'] };   // 그 동네에서 값을 하는 투자만 고르는 사람
export const cut = (s, q) => { s.fitRoom(q); while (s.orderCost(q) > s.budget && Math.max(...q) > 0) { let k = 0; q.forEach((n, i) => { if (n * P[i].cost > q[k] * P[k].cost) k = i; }); q[k]--; } return q; };
export function weatherOrder(s) {   // 발주서에 보이는 것만 씀: 예보, 날씨에 찾는 양, 추천, 장부, 어제 모자란 것
  const f = s.forecast[s.day], last = s.day >= s.days - 1, h = s.hist.at(-1), up = s.up.sign ? 1.12 : 1;
  return P.map((p, i) => { const e = (s.demand(p, 'sun') * (1 - f.p) + s.demand(p, f.w) * f.p) * up + (h && h.miss[i] > h.missBack[i] ? .5 : 0), have = s.inv[i].ledger; return Math.max(0, Math.min(p.cold ? p.cap - have : 24, Math.round(e * (p.life === 1 || last ? 1.05 : 1.35) - have))); });
}
export function hand(s, st, dt, gap = 1.5) {
  const m = s.manager, on = m.cur && m.cur.type !== 'counter' && m.cur.type !== 'move'; st.c += dt; if (on || m.tasks.length) { st.n = st.c + gap; return; } if (st.c < st.n) return;
  if (s.phase === 'prep') { const i = s.toFill.sort((a, b) => s.inv[a].shelf.length - s.inv[b].shelf.length).slice(0, s.up.cart ? 3 : 1); if (i.length) i.forEach(k => s.tapShelf(k)); else if (s.wantFry) s.tapFry(); else s.open(); st.n = st.c + gap; return; }
  if (s.phase !== 'open' || !s.up.alba && (s.queue.length || s.regs.m)) return;
  if (s.t > 20.2 * 60) s.expiring().forEach(i => { if (s.inv[i].shelf.length >= 3) s.discount(i); });
  const ask = s.customers.find(c => c.ask && !c.ask.on), need = s.toFill.some(i => s.inv[i].shelf.length <= 1);   // 손님이 부르면 0.5초 안에 알아챈다고 봄
  if (st.help !== false && ask && !need) { s.tapHelp(ask.id); st.n = st.c + gap; return; }
  if (s.wantFry && !need) { s.tapFry(); st.taps = (st.taps || 0) + 1; st.n = st.c + gap; return; }
  const c = s.toFill.filter(i => s.inv[i].shelf.length <= 3).sort((a, b) => s.inv[a].shelf.length - s.inv[b].shelf.length).slice(0, s.up.cart ? 3 : 1), g = P.find(p => !s.inv[p.i].shelf.length && !s.inv[p.i].back.length && s.book(p.i) > 0);
  if (c.length) c.forEach(k => s.tapShelf(k)); else if (g && st.count) s.tapShelf(g.i); else if (st.help !== false && s.mess.length) s.tapClean(s.mess[0].id); else { st.n = st.c + .3; return; } st.taps = (st.taps || 0) + 1; st.n = st.c + gap;
}
// kind: idle 진열 안 하고 문만 엶 / rec 추천대로 / wx 날씨를 보고 발주 / all 날씨 + 돈이 남으면 투자
export function play(area, seed, kind, buy = [], gap = 1.5, help = true, from = 1) {
  const s = new Sim({ area, seed }), sum = k => s.hist.reduce((a, x) => a + x[k], 0); let prep = 0, short = 0;
  while (true) {
    const ideal = kind === 'idle' || kind === 'rec' ? s.recommendAll() : s.fitRoom(weatherOrder(s)); if (s.orderCost(ideal) > s.budget) short++;
    if (s.day >= from) for (const k of kind === 'all' ? GOOD[area] : buy) if (!s.up[k]) s.toggleUp(k);   // from: 며칠째 밤부터 사는지(1 = 둘째 밤)
    s.sendOrder(cut(s, ideal)); if (kind === 'idle') s.open(); const st = { c: 0, n: 2, count: kind !== 'rec', help }; let k = 0;
    while (s.phase !== 'done' && k++ < 6000) { s.update(.05); if (s.phase === 'prep') prep += .05; if (kind !== 'idle') hand(s, st, .05, gap); s.events.length = 0; }
    if (s.phase !== 'done') throw new Error('하루가 안 끝남 ' + area + seed); if (s.bankrupt || s.finished) break; s.toNight();
  }
  return { me: s.total(), ai: s.total('rival'), cash: s.cash, bust: s.bankrupt, days: s.hist.length, lost: sum('lost'), lq: sum('lostQueue'), help: sum('help'), helpWon: sum('helpWon'), clean: sum('clean'), cust: sum('cust'), waste: sum('waste'), back: s.hist.reduce((a, h) => a + h.miss.reduce((x, n, i) => x + Math.min(n, h.missBack[i]), 0), 0), prep, short, up: Object.values(s.up).filter(Boolean).length };
}
if (process.argv[1].endsWith('bots.mjs')) for (const area of (process.argv[3] ? [process.argv[3]] : Object.keys(AREAS))) for (const [kind, nm] of [['idle', '문만 엶'], ['rec', '추천대로'], ['wx', '날씨 보고 발주'], ['all', '날씨+투자']]) {
  const R = []; for (let k = 0; k < N; k++) R.push(play(area, 's' + k, kind)); const av = f => R.reduce((a, r) => a + f(r), 0) / N, d = av(r => r.days);
  console.log(area, nm, '| 이김', Math.round(av(r => r.me > r.ai) * 100) + '%', '파산', Math.round(av(r => +r.bust) * 100) + '%', '나', Math.round(av(r => r.me) / 1000) + 'k', 'AI', Math.round(av(r => r.ai) / 1000) + 'k', '| 하루: 손님', (av(r => r.cust) / d).toFixed(1), '이탈', (av(r => r.lost) / d).toFixed(1), '줄', (av(r => r.lq) / d).toFixed(2), '창고에 두고 놓침', (av(r => r.back) / d).toFixed(2), '도움', (av(r => r.help) / d).toFixed(1), (av(r => r.helpWon) / d / 1000).toFixed(1) + 'k', '청소', (av(r => r.clean) / d).toFixed(1), '새벽', (av(r => r.prep) / d).toFixed(0) + '초', '돈 모자란 날', av(r => r.short).toFixed(1), '산 것', av(r => r.up).toFixed(1));
}
