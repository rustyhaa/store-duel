(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, app = $('app'), cv = $('cv'), bot = $('bot');
  var won = function (n) { return (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('ko-KR') + '원'; };
  var plus = function (n) { return (n > 0 ? '+' : '') + won(n); };
  var DAYSEC = 5, KINDS = ['cust0', 'cust1', 'cust2', 'cust3'];
  var BOX = ['KKKKKKKKKKKK', 'KWWWWKoOOOoK', 'KWWWWKOOOOOK', 'KWKWWKKKKKKK', 'KWWWWKYYGGGK', 'KWWWWKYYGGgK', 'KKKKKKKKKKKK'];
  var S;
  function start(seed) {
    S = { days: R.make(seed), orders: [], day: 0, cash: 0, n: 0, shelf: 0, mode: 'order', dark: 0, people: [], fx: [], t0: 0 };
    app.className = ''; $('res').hidden = true; $('top').hidden = $('stage').hidden = bot.hidden = false; order();
  }
  function head() { $('day').innerHTML = (S.day + 1) + '일째 <span class="s">/ ' + R.DAYS + '일</span>'; $('cash').textContent = won(S.cash); }
  function stamp(t) { $('stamp').hidden = !t; $('stamp').innerHTML = t ? '<span>' + t + '</span>' : ''; }

  // 1. 아침: 숫자 하나
  function order() {
    S.mode = 'order'; S.people = []; S.fx = []; S.shelf = S.n; stamp(''); head();
    var i = S.day - 1, y = '오늘 손님이 몇 명일지는 아무도 몰라요';
    if (i >= 0) { var o = S.orders[i], l = o - S.days[i].length; y = l > 0 ? '어제 ' + o + '개 시켜서 <b class="r">' + l + '개 버림</b>' : '어제 ' + o + '개 시켜서 <b class="g">완판</b>'; }
    bot.innerHTML = '<h1>도시락, 몇 개 시킬래?</h1><div class="step"><button id="dn" aria-label="하나 줄이기">−</button><output id="n"></output><button id="up" aria-label="하나 늘리기">+</button></div><p class="s">' + y + '<br>팔면 +3천 원 · 남으면 −2천 원</p><button class="btn" id="go">시키기</button>';
    hold($('dn'), -1); hold($('up'), 1); $('go').onclick = open; setN(S.n);
  }
  function setN(n) { S.n = Math.max(0, Math.min(R.MAX, n)); S.shelf = S.n; $('n').textContent = S.n; $('go').disabled = !S.n; }
  function hold(b, d) { // 누르고 있으면 계속 바뀜
    var t, stop = function () { clearTimeout(t); };
    b.onpointerdown = function () { setN(S.n + d); var f = function () { if (!b.isConnected) return; setN(S.n + d); t = setTimeout(f, 80); }; t = setTimeout(f, 350); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
    b.onclick = function (e) { if (e.detail === 0) setN(S.n + d); }; // 키보드
    b.oncontextmenu = function (e) { e.preventDefault(); };
  }
  // 매대를 눌러도 그만큼 채워짐
  cv.onclick = function (e) {
    if (S.mode !== 'order') return;
    var r = cv.getBoundingClientRect(), k = r.width / cv.width, x = ((e.clientX - r.left) / k - V.x) / V.s, y = ((e.clientY - r.top) / k - V.y) / V.s;
    var c = Math.floor((x - 6) / 14.4), w = Math.floor((y - 3) / 14); if (c < 0 || c > 5 || w < 0 || w > 3) return; setN(w * 6 + c + 1);
  };

  // 2. 낮
  function open() {
    S.orders.push(S.n); S.mode = 'day'; S.t0 = performance.now(); S.sold = 0; S.next = 0; S.end = 0;
    bot.innerHTML = '<p class="money g" id="m" style="font-size:44px">+0원</p><p class="s" id="c"></p>'; count();
  }
  function count() { $('m').textContent = '+' + won(S.sold * R.WIN); $('c').textContent = S.sold + '개 팔림 · ' + S.shelf + '개 남음'; $('cash').textContent = won(S.cash + S.sold * R.WIN); }
  function clock(now) { return R.OPEN + (now - S.t0) / 1000 / DAYSEC * (R.CLOSE - R.OPEN); }
  function tickDay(now) {
    var h = clock(now), T = S.days[S.day];
    $('day').innerHTML = (S.day + 1) + '일째 <span class="s">' + hour(Math.min(h, R.CLOSE)) + '</span>';
    while (S.next < T.length && T[S.next] <= h && S.next < S.orders[S.day]) {
      var i = S.next++, from = i % 2 ? 1 : -1;
      S.people.push({ k: KINDS[(i * 7 + S.day) % 4], x0: from < 0 ? -18 : 100, x1: 12 + (i * 29) % 60, y: 70 + (i * 13) % 20, t: now, dir: from });
    }
    S.people.forEach(function (p) {
      if (!p.got && now - p.t > 350) { p.got = true; S.shelf--; S.sold++; count(); S.fx.push({ t: now, x: p.x1 + 8, y: p.y - 4 }); if (!S.shelf) { S.end = now; S.soldAt = T[S.orders[S.day] - 1]; } }
    });
    if (S.end ? now - S.end > 650 : h >= R.CLOSE && S.people.every(function (p) { return p.got; })) close();
  }
  function hour(h) { h = Math.floor(h); return (h < 12 ? '오전 ' : '오후 ') + (h > 12 ? h - 12 : h) + '시'; }

  // 3. 저녁
  function close() {
    var o = S.orders[S.day], l = S.shelf, p = R.profit(o, S.days[S.day].length), last = S.day === R.DAYS - 1;
    S.mode = 'eve'; S.cash += p; head();
    if (!l) stamp('완판!'); S.trash = l;
    bot.innerHTML = (l ? '<h1>' + l + '개가 남아서 <span class="r">버렸어요</span></h1><p class="s">판 돈 ' + won(S.sold * R.WIN) + ' · 버린 값 <span class="r">−' + won(l * R.LOSE) + '</span></p>'
      : '<h1>' + hour(S.soldAt) + '에 다 팔았어요</h1><p class="s">버린 도시락 0개</p>') + '<p class="money ' + (p < 0 ? 'r' : 'g') + '">' + plus(p) + '</p><button class="btn" id="nx">' + (last ? '열흘 장사 끝' : '다음 날') + '</button>';
    $('nx').onclick = last ? finish : function () { S.day++; order(); };
  }

  // 4. 다시 보기
  function finish() {
    S.sum = R.sum(S.orders, S.days); stamp(''); S.people = []; S.fx = [];
    S.mode = 'end'; S.shelf = 0; $('day').textContent = '열흘 끝';
    var m = S.sum.miss;
    bot.innerHTML = '<h1>열흘 동안 번 돈</h1><p class="money g">' + won(S.cash) + '</p><p class="s">' + (m ? '그런데, 못 본 게 하나 있어요' : '빈손으로 돌아간 손님은 없었어요') + '</p><button class="btn" id="nx">' + (m ? '완판한 그날 다시 보기' : '결과 보기') + '</button>';
    $('nx').onclick = m ? ghosts : result;
  }
  function ghosts() {
    var d = S.sum.worst, n = S.days[d].length - S.orders[d], rows = n > 14 ? 3 : n > 4 ? 2 : 1, per = Math.ceil(n / rows);
    S.mode = 'ghost'; S.t0 = performance.now(); app.className = 'dark'; $('day').textContent = (d + 1) + '일째, 완판한 그날'; $('cash').textContent = '';
    S.people = [];
    for (var i = 0; i < n; i++) { var r = Math.floor(i / per), c = i % per, w = Math.min(per, n - r * per); S.people.push({ k: KINDS[(i * 7 + d) % 4], x1: Math.round(49 - 8 + (c - (w - 1) / 2) * Math.min(22, 84 / per)), y: 66 + Math.round(r * (rows > 1 ? 24 / (rows - 1) : 0)) + (c % 2) * 2, at: 1300 + i * 320, ghost: true }); }
    bot.innerHTML = '<h1>' + hour(S.days[d][S.orders[d] - 1]) + '에 완판한 뒤에도<br><span class="r" id="gn">0명</span>이 더 왔었어요</h1><p class="s" style="margin-top:8px">빈 매대만 보고 그냥 돌아갔어요</p><button class="btn" id="nx" style="visibility:hidden">열흘 모두 보기</button>';
    $('nx').onclick = result; S.gn = n;
  }
  function tickGhost(now) {
    var e = now - S.t0, n = S.people.filter(function (p) { return e > p.at; }).length; $('gn').textContent = n + '명';
    if (n === S.gn && e > 1300 + S.gn * 320 + 500) $('nx').style.visibility = '';
  }

  // 5. 결과
  function verdict(z) {
    var a = z.left * R.LOSE, b = z.miss * R.WIN;
    if (z.cash >= z.best * .96) return '장사 감이 있으시네요';
    return b > a ? '아끼려다 더 놓쳤어요' : '넉넉했는데, 많이 버렸어요';
  }
  function result() {
    var z = S.sum, a = z.left * R.LOSE, b = z.miss * R.WIN, mx = Math.max(a, b, 1), gap = z.best - z.cash; S.mode = 'res';
    app.className = ''; $('top').hidden = $('stage').hidden = bot.hidden = true;
    var tip = gap <= 0 ? '매일 똑같이 시키는<br>어떤 방법보다도 <b class="g">잘 벌었어요</b>' : '매일 <b>' + z.q + '개</b>씩 시켰다면<br>' + (z.bestLeft > z.left ? z.bestLeft + '개를 버리고도 ' : '') + '<b class="g">' + won(gap) + ' 더</b> 벌었어요';
    var big = Math.max.apply(null, S.days.map(function (t, i) { return Math.max(t.length, S.orders[i]); })), u = 84 / big;
    $('res').innerHTML = '<h1>' + verdict(z) + '</h1><p class="s">열흘 동안 번 돈 <b>' + won(z.cash) + '</b></p>'
      + '<div class="bar"><p><span>버린 도시락 ' + z.left + '개</span><b>' + won(a) + '</b></p><i style="width:' + a / mx * 100 + '%"></i></div>'
      + '<div class="bar"><p><span>그냥 돌아간 손님 ' + z.miss + '명</span><b class="r">' + won(b) + '</b></p><i class="x" style="width:' + b / mx * 100 + '%"></i></div>'
      + '<p style="font-size:16px;margin-top:20px"><b>날마다</b> <span class="s">· 회색 판 것, 빨강 놓친 손님, 빈칸 버린 것</span></p><div class="days">'
      + S.days.map(function (t, i) { var o = S.orders[i], d = t.length; return '<div>' + (d > o ? '<span class="m" style="height:' + (d - o) * u + 'px"></span>' : o > d ? '<span class="w" style="height:' + Math.max(4, (o - d) * u) + 'px"></span>' : '') + '<span style="height:' + Math.min(o, d) * u + 'px"></span>' + (i + 1) + '</div>'; }).join('')
      + '</div><div class="box">' + tip + '</div><p id="msg" role="status"></p><button class="btn" id="cp">결과 복사하기</button><button class="btn ghost" id="re">다른 열흘로 다시 하기</button>';
    $('res').hidden = false; $('res').scrollTop = 0;
    $('re').onclick = function () { start(Math.random() * 4294967296); };
    $('cp').onclick = function () {
      var t = '도시락 몇 개 시킬래?\n' + S.days.map(function (t, i) { return t.length > S.orders[i] ? '🟥' : t.length < S.orders[i] ? '⬜' : '🟩'; }).join('') + '\n번 돈 ' + won(z.cash) + '\n버린 도시락 ' + z.left + '개, 놓친 손님 ' + z.miss + '명';
      var no = function () { $('msg').textContent = '복사가 막혀 있어요. 화면을 캡처해 주세요.'; };
      try { navigator.clipboard.writeText(t).then(function () { $('msg').textContent = '복사했어요. 붙여 넣어 보내 보세요.'; }, no); } catch (e) { no(); }
    };
  }

  // ---- 그리기: 도트 한 칸 = 화면 정수 칸 ----
  var V = { x: 0, y: 0, s: 1 }, x = cv.getContext('2d');
  function box(bx, by) { BOX.forEach(function (s, j) { for (var i = 0; i < 12; i++) { x.fillStyle = SPR.PAL[s[i]]; x.fillRect(bx + i, by + j, 1, 1); } }); }
  function mix(a, b, k) { var f = function (h, i) { return parseInt(h.substr(i, 2), 16); }; return 'rgb(' + [1, 3, 5].map(function (i) { return Math.round(f(a, i) + (f(b, i) - f(a, i)) * k); }) + ')'; }
  function draw(now) {
    var dpr = Math.min(3, devicePixelRatio || 1), W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr); if (!W || !H) return;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    V.s = Math.max(1, Math.floor(Math.min(W / 98, H / 110))); V.x = Math.floor((W - 98 * V.s) / 2); V.y = Math.max(0, Math.floor((H - 112 * V.s) / 2));
    S.dark += ((S.mode === 'ghost' ? 1 : 0) - S.dark) * .06;
    var k = S.dark, F = function (a, b, l, t, w, h) { x.fillStyle = mix(a, b, k); x.fillRect(l, t, w, h); };
    x.setTransform(V.s, 0, 0, V.s, V.x, V.y); x.imageSmoothingEnabled = false;
    F('#F1EBE0', '#3A353D', -200, -200, 500, 262);
    var r, c, i; for (r = 0; r < 12; r++) for (c = -10; c < 18; c++) (r + c) % 2 ? F('#EDE6DA', '#322D35', c * 14, 62 + r * 14, 14, 14) : F('#F7F2EA', '#363139', c * 14, 62 + r * 14, 14, 14);
    F('#342E32', '#1E1B20', 3, 3, 92, 59); F('#DDE6E6', '#4A444E', 5, 5, 88, 55); F('#C9C3BC', '#2B272E', 3, 62, 92, 2);
    for (r = 0; r < 4; r++) F('#969198', '#5E5763', 5, 16 + r * 14, 88, 2);
    var bad = S.mode === 'eve' && S.trash;
    for (i = 0; i < S.shelf; i++) { x.globalAlpha = bad ? .35 : 1; box(Math.round(7 + (i % 6) * 14.4), 9 + Math.floor(i / 6) * 14); } x.globalAlpha = 1;
    var L = S.people.map(function (p) {
      if (p.ghost) { var a = (now - S.t0 - p.at) / 500; return a < 0 ? null : { k: p.k, x: p.x1, y: p.y, a: Math.min(1, a) * .85, w: a < 1 ? 1 : 0 }; }
      var t = now - p.t, X = t < 350 ? p.x0 + (p.x1 - p.x0) * t / 350 : t < 500 ? p.x1 : p.x1 - p.dir * (t - 500) * .13; return X < -120 || X > 220 ? null : { k: p.k, x: X, y: p.y, b: p.got, w: 1 };
    }).filter(Boolean);
    if (S.mode !== 'ghost') L.push({ k: 'mgr', x: S.mode === 'day' ? 80 : 41, y: S.mode === 'day' ? 91 : 78, w: 0, a: 1 - k });
    L.sort(function (a, b) { return a.y - b.y; }).forEach(function (p) {
      var f = p.w ? Math.floor(now / 90) % 4 : 0, legs = f === 1 ? 1 : f === 3 ? 2 : 0, X = Math.round(p.x); x.globalAlpha = p.a === undefined ? 1 : p.a;
      if (S.mode !== 'ghost') { x.fillStyle = '#D9D1C5'; x.fillRect(X + 2, p.y + 18, 12, 2); }
      x.drawImage(SPR.char(p.k, legs, 0, 1), X, p.y); if (p.b) box(X + 2, p.y + 12); x.globalAlpha = 1;
    });
    S.fx = S.fx.filter(function (f) { return now - f.t < 700; });
    x.setTransform(1, 0, 0, 1, 0, 0); x.textAlign = 'center'; x.font = '700 ' + 16 * dpr + 'px P,sans-serif'; x.lineWidth = 4 * dpr; x.strokeStyle = '#FFFDF8'; x.lineJoin = 'round'; x.fillStyle = '#2F7D4F';
    S.fx.forEach(function (f) { var q = (now - f.t) / 700, X = V.x + f.x * V.s, Y = V.y + (f.y - q * 10) * V.s; x.globalAlpha = 1 - q * q; x.strokeText('+3,000', X, Y); x.fillText('+3,000', X, Y); }); x.globalAlpha = 1;
  }
  function loop() { var now = performance.now(); if (S.mode === 'day') tickDay(now); else if (S.mode === 'ghost') tickGhost(now); if (S.mode !== 'res') draw(now); requestAnimationFrame(loop); }
  var hid = 0; document.addEventListener('visibilitychange', function () { var n = performance.now(); if (document.hidden) hid = n; else if (hid) { var d = n - hid; hid = 0; S.t0 += d; if (S.end) S.end += d; S.people.forEach(function (p) { if (p.t) p.t += d; }); S.fx = []; } });
  // 첫 판은 날짜로 정해서 같은 날엔 모두 같은 손님
  var d = new Date(), m = /^#s(\d+)$/.exec(location.hash); start(m ? +m[1] : (d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()) * 7919);
  window.GAME = { get state() { return S; } }; loop();
})();
