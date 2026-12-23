// 장사 게임 규칙(화면 없음). 단위: 천 원.
// 하루 = 한 곳. 팔고 → 담고 → 다음 곳으로. 12일.
const PLACES = ['밭', '바다', '도시'], GOODS = ['배추', '수박', '고등어', '라면'];
const DEF = {
  days: 12, cash: 80, truck: 10, bigTruck: 10, bigCost: 150, fuel: 5, see: 3,
  base: [[6, 11, 12], [10, 16, 18], [15, 8, 16], [12, 13, 8]],   // [상품][곳]
  keep: [.9, .9, .6, 1],                                          // 하루 더 묵으면 값이 이만큼
  sat: .05, buyUp: .03, back: .3,                                 // 한 상자 팔 때마다 −5%, 살 때마다 +3%, 하루에 30% 회복. 트럭 키우기(bigTruck)는 판단을 흐려서 뺌
  // 날씨 효과: 배추는 비 온 다음 날, 나머지는 그날
  fx: { rainNext: 1.7, rainRamen: 1.5, heat: 1.7, wind: 1.8 }, wp: [.4, .2, .2, .2]
};
function rng(a) { a >>>= 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// 0 맑음 1 비 2 폭염 3 바람
function weather(seed, C) { const r = rng(seed * 7919 + 13), w = []; for (let i = 0; i < C.days + 4; i++) { let u = r(), k = 0; while (k < 3 && u >= C.wp[k]) u -= C.wp[k++]; w.push(k); } return w; }
function mult(C, g, p, today, yest) {
  if (g === 0) return yest === 1 ? C.fx.rainNext : 1;
  if (g === 1) return today === 2 ? C.fx.heat : 1;
  if (g === 2) return today === 3 ? C.fx.wind : 1;
  return today === 1 ? C.fx.rainRamen : 1;
}
const price = (C, S, w, g, p, d) => C.base[g][p] * mult(C, g, p, w[d], d ? w[d - 1] : 0) * S.sat[g * 3 + p];
const init = C => ({ d: 0, p: 0, cash: C.cash, cap: C.truck, lots: [], sat: Array(12).fill(1), log: null });
const copy = S => ({ d: S.d, p: S.p, cash: S.cash, cap: S.cap, lots: S.lots.map(l => l.slice()), sat: S.sat.slice(), log: S.log });
function sell(C, S, w, i, n) { const l = S.lots[i], P = price(C, S, w, l[0], S.p, S.d), k = l[0] * 3 + S.p; n = Math.min(n, l[1]); let m = 1, got = 0; for (let j = 0; j < n; j++) { got += P * m * Math.pow(C.keep[l[0]], Math.max(0, l[2] - 1)); m *= 1 - C.sat; } S.sat[k] *= m; S.cash += got; l[1] -= n; return got; }
function buy(C, S, w, g, n) { const k = g * 3 + S.p; let P = price(C, S, w, g, S.p, S.d), m = 1, b = 0, room = S.cap - S.lots.reduce((a, l) => a + l[1], 0); while (b < n && b < room && S.cash - P * m >= C.fuel) { S.cash -= P * m; m *= 1 + C.buyUp; b++; } S.sat[k] *= m; if (b) S.lots.push([g, b, 0]); return b; }
function go(C, S, q) { if (q !== S.p) S.cash -= C.fuel; S.p = q; S.d++; S.lots = S.lots.filter(l => l[1] > 0); S.lots.forEach(l => l[2]++); for (let i = 0; i < 12; i++) S.sat[i] = 1 + (S.sat[i] - 1) * (1 - C.back); }
module.exports = { PLACES, GOODS, DEF, rng, weather, mult, price, init, copy, sell, buy, go };
