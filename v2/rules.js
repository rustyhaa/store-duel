// 규칙만 있는 파일(화면 없음). 브라우저와 확인용 시뮬이 같이 쓴다.
var R = {
  WIN: 3000, LOSE: 2000, DAYS: 10, MAX: 24, OPEN: 9, CLOSE: 22,
  rng: function (seed) { // mulberry32
    var a = seed >>> 0;
    return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  // 열흘 손님: 하루 평균 15명 안팎, 8~22명. 플레이어가 몇 개를 시키든 손님은 미리 정해져 있다(결과를 조작하지 않음).
  make: function (seed) {
    var r = R.rng(seed), out = [];
    for (var d = 0; d < R.DAYS; d++) {
      var n = Math.round(15 + (r() + r() + r() + r() - 2) * 6.5); n = Math.max(8, Math.min(22, n));
      var t = []; for (var i = 0; i < n; i++) { // 점심·저녁에 몰림
        var u = r(), c = u < .4 ? 12.3 : u < .8 ? 18.3 : 9 + r() * 12.8; t.push(Math.max(9.1, Math.min(21.8, u < .8 ? c + (r() + r() - 1) * 2.2 : c)));
      }
      out.push(t.sort(function (a, b) { return a - b; }));
    }
    return out;
  },
  profit: function (o, d) { return Math.min(o, d) * R.WIN - Math.max(0, o - d) * R.LOSE; },
  sum: function (orders, days) {
    var s = { cash: 0, left: 0, miss: 0, worst: 0, q: 0, best: -1e9, bestLeft: 0 }, mx = 0;
    days.forEach(function (t, i) { var d = t.length, m = Math.max(0, d - orders[i]); s.cash += R.profit(orders[i], d); s.left += Math.max(0, orders[i] - d); s.miss += m; if (m > mx) { mx = m; s.worst = i; } });
    for (var q = 1; q <= R.MAX; q++) { var p = 0, l = 0; days.forEach(function (t) { p += R.profit(q, t.length); l += Math.max(0, q - t.length); }); if (p > s.best) { s.best = p; s.q = q; s.bestLeft = l; } }
    return s;
  }
};
if (typeof module !== 'undefined') module.exports = R;
