// node measure.js [판 수] [시작 번호] ['{"규칙":값}'] : 노는 방법별로 번 돈
const R = require('./rules.js'), { copy, sell, buy, go } = R;
const N = +(process.argv[2] || 40), S0 = +(process.argv[3] || 0), C = Object.assign({}, R.DEF, JSON.parse(process.argv[4] || '{}'));
const sellAll = (S, w) => { for (let i = 0; i < S.lots.length; i++) sell(C, S, w, i, 99); };
const up = S => { if (S.cap < C.bigTruck && S.cash >= C.bigCost + 90 && S.d < C.days - 4) { S.cash -= C.bigCost; S.cap = C.bigTruck; } };
const ALLOC = []; ALLOC.push([]); for (let g = 0; g < 4; g++) { ALLOC.push([[g, 1]]); for (let h = 0; h < 4; h++) if (h !== g) ALLOC.push([[g, .5], [h, 1]]); }
const load = (S, w, a) => a.forEach(([g, f]) => buy(C, S, w, g, Math.round(S.cap * f)));
// 같은 길만 반복: 돌아다니는 길 × 구간마다 싣는 짐(한 가지 또는 반반) × 트럭을 키우나. 날씨는 안 봄. 이 중 평균이 가장 좋은 하나를 상대로 삼음
const MIX = ALLOC.filter((a, i) => i && (a.length === 1 || a[0][0] < a[1][0])), LOOPS = [];
for (const path of [[0, 1], [0, 2], [1, 2], [0, 1, 2], [0, 2, 1]]) { const f = i => i === path.length ? [[]] : f(i + 1).flatMap(r => MIX.map(g => [g, ...r])); f(0).forEach(gs => { LOOPS.push([path, gs, 0]); LOOPS.push([path, gs, 1]); }); }
function loop(w, [path, gs, big]) { let S = R.init(C); S.p = path[0]; while (S.d < C.days) { sellAll(S, w); if (big) up(S); const i = S.d % path.length; if (S.d < C.days - 1) load(S, w, gs[i]); go(C, S, path[(i + 1) % path.length]); } return S.cash - C.cash; }
// 한 수만 보는 사람: 값표 보고 다음 곳에서 남는 돈이 가장 큰 짐을 고름. fore=내일 날씨 반영, sat=내가 판 탓에 떨어진 값 반영
function oneStep(w, fore, sat, rec) {
  let S = R.init(C); const start = [0, 1, 2]; let best0 = -1e9, S1; if (rec !== undefined) { S.p = rec; } 
  while (S.d < C.days) {
    sellAll(S, w); up(S); if (S.d === C.days - 1) { S.d++; break; }
    let b = -1e9, bs; for (const a of ALLOC) for (let q = 0; q < 3; q++) {
      const T = copy(S); load(T, w, a); const c0 = T.cash; go(C, T, q); const real = T.cash; const X = copy(T); let ww = w;
      if (!fore) { ww = w.slice(); ww[T.d] = w[T.d - 1]; ww[T.d - 1] = T.d > 1 ? w[T.d - 2] : 0; }  // 오늘 값이 내일도 그대로라고 봄
      if (!sat) X.sat = Array(12).fill(1);
      sellAll(X, ww); if (X.cash > b) { b = X.cash; bs = T; }
    } S = bs;
  } return S.cash - C.cash;
}
// 여러 수 앞을 보는 풀이(H=앞날 며칠, 날씨는 예보 범위까지만 앎)
function expand(S, w) { const out = [], n = S.lots.length; const ks = [0, .5, 1]; const f = (i, T) => { if (i === n) { out.push(T); return; } for (const k of ks) { const U = copy(T); sell(C, U, w, i, Math.round(U.lots[i][1] * k)); f(i + 1, U); } }; f(0, copy(S)); return out; }
function worth(S, w) { let v = S.cash + (S.cap > C.truck ? C.bigCost * .8 * Math.max(0, 1 - S.d / (C.days - 2)) : 0); if (S.d < C.days) { const X = copy(S); X.cash = 0; sellAll(X, w); v += X.cash; } return v; }
function beam(S, w, H, B) { let cur = [Object.assign(copy(S), { f: null })]; const end = Math.min(C.days, S.d + H);
  while (cur[0].d < end) { const nx = []; for (const s of cur) for (const T0 of expand(s, w)) for (const u of [0, 1]) { const T1 = copy(T0); if (u) { if (T1.cap >= C.bigTruck || T1.cash < C.bigCost + 20) continue; T1.cash -= C.bigCost; T1.cap = C.bigTruck; }
      for (const a of (T1.d === C.days - 1 ? [[]] : ALLOC)) { const T2 = copy(T1); load(T2, w, a); for (let q = 0; q < 3; q++) { if (T2.d === C.days - 1 && q !== T2.p) continue; const T = copy(T2); go(C, T, q); T.f = s.f || T; T.v = worth(T, w); T.key = Math.round(T.v * 4) + ':' + q + T.lots.map(l => l[0] + '' + l[1]).join(); nx.push(T); } } }
    nx.sort((a, b) => b.v - a.v); const seen = new Set(); cur = []; for (const t of nx) { if (seen.has(t.key)) continue; seen.add(t.key); cur.push(t); if (cur.length >= B) break; } }
  return cur[0]; }
function look(w, H, B, trace) { let b = -1e9; for (const p of H >= C.days ? [0, 1, 2] : [0]) { let S = R.init(C); S.p = p; if (H >= C.days) { const e = beam(S, w, C.days, B); b = Math.max(b, e.cash - C.cash); } else { while (S.d < C.days) { const ww = w.map((x, i) => i <= S.d + C.see ? x : 0); S = beam(S, ww, H, B).f; delete S.f; S.lots.forEach(l => { if (trace && l[2] === 1) trace[l[0]] += l[1]; }); if (trace) trace.r[S.p]++; } b = S.cash - C.cash; } } return b; }
const W = Array.from({ length: N }, (_, i) => R.weather(S0 + i, C)), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
const L = LOOPS.map(l => W.map(w => loop(w, l))); let bi = 0; L.forEach((a, i) => { if (avg(a) > avg(L[bi])) bi = i; });
const tr = [0, 0, 0, 0]; tr.r = [0, 0, 0];
const out = { '무작정 반복(가장 좋은 길 하나)': L[bi], '값표만 보고 감': W.map(w => oneStep(w, 0, 0)), '값표+내가 떨군 값': W.map(w => oneStep(w, 0, 1)), '예보만 읽음': W.map(w => oneStep(w, 1, 0)), '예보+내가 떨군 값(한 수)': W.map(w => oneStep(w, 1, 1)), '세 수 앞까지': W.map(w => look(w, 3, 25, tr)), };
if (process.argv[5]) out['최선(끝까지 다 앎)'] = W.map(w => look(w, 99, 60));
const b = avg(out['무작정 반복(가장 좋은 길 하나)']); console.log('규칙', process.argv[4] || '기본', '| 반복 길:', LOOPS[bi][0].map((p, i) => R.PLACES[p] + '(' + LOOPS[bi][1][i].map(x => R.GOODS[x[0]]).join('+') + ')').join('→'), LOOPS[bi][2] ? '트럭 키움' : '');
for (const k in out) { const a = out[k]; console.log(k.padEnd(18), avg(a).toFixed(0).padStart(5), '천원', (avg(a) / b).toFixed(2) + '배', '| 반복보다 나은 판', Math.round(a.filter((v, i) => v > L[bi][i]).length / N * 100) + '%'); }
const t = tr.reduce((a, c) => a + c, 0); console.log('세 수 앞 사람이 산 것', R.GOODS.map((g, i) => g + ' ' + Math.round(tr[i] / t * 100) + '%').join(' '), '| 간 곳', R.PLACES.map((p, i) => p + ' ' + Math.round(tr.r[i] / tr.r.reduce((a, c) => a + c) * 100) + '%').join(' '));
