// ===== 화면 (canvas 한 장에 다 그림) =====
// 화면 원칙: 내 가게만 크게. 길 건너 AI 가게는 오른쪽 점수판 숫자로만.
// 색 역할: 초록=내 편, 주황=AI, 빨강=장부 어긋남·결품·폐기, 노랑=돈·강조·맑음. 나머지는 무채색.
var GAME = (function () {
  'use strict';
  var C = SD.C, P = SD.P, CATS = SD.CATS, BY_CAT = SD.BY_CAT, CAT_IDX = SD.CAT_IDX, L = SD.L;
  var W = 1600, H = 900, T = 48, OX = 28, OY = 148, SW = L.W * T, SH = L.H * T;
  var RX = 1196, RW = 388;
  var COL = {
    bg: '#F4F0E8', panel: '#FFFDF8', line: '#DDD6CC', ink: '#342E32', sub: '#7A747C', faint: '#B9B3B5',
    floorA: '#F8F4ED', floorB: '#F0EAE0', back: '#E7E0D5', wall: '#6F666E', shelf: '#E2DBD0', fixture: '#9A939B',
    green: '#3E9E62', greenSoft: '#E2F1E7', orange: '#E8853D', orangeSoft: '#FBEADC',
    red: '#D9474F', redSoft: '#FBE2E3', yellow: '#F2C230', yellowSoft: '#FFF4D2', box: '#D8C7AE'
  };
  var FONT = 'Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  var TASKS = [
    { id: 'counter', name: '계산' }, { id: 'shelve', name: '진열' }, { id: 'rest', name: '휴식' }
  ];
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  var WNAME = { sun: '맑음', cloud: '흐림', rain: '비', heat: '폭염', cold: '한파' };
  var WTIP = {
    sun: '맑아요. 평소대로 손님이 와요.',
    cloud: '흐려요. 손님은 평소와 비슷해요.',
    rain: '비가 와요. 우산·컵라면 찾는 손님이 늘고, 손님 수는 조금 줄어요.',
    heat: '폭염이에요. 음료·아이스크림이 평소보다 많이 나가요.',
    cold: '한파예요. 컵라면이 잘 나가고 아이스크림·음료는 덜 나가요.'
  };
  var HINTS = [   // 첫날만 나오는 안내(문자중계 위 줄)
    { t: 420, text: '아침엔 어제 들어온 물건이 없어요. 알바는 진열 중. 매대가 빈 칸을 찾아보세요.' },
    { t: 470, text: '빈 칸 아래 빨간 "장부 N"은 시스템이 아직 있다고 믿는 수량이에요. 빈 매대를 누르면 직원이 가서 세요.' },
    { t: 530, text: '직원 머리 위 막대는 기력이에요. 일하면 줄고, 휴식 칸에 놓으면 다시 차요.' },
    { t: 570, text: '오전 10시에 발주가 마감돼요. 추천 수량은 날씨를 몰라요. 발주서에서 내일 예보를 보고 고쳐요.' },
    { t: 660, text: '점심 피크가 와요. 줄이 6명이 되면 손님이 그냥 나가요. 계산대는 두 자리예요.' },
    { t: 840, text: '점심이 지나 한가해요. 지친 직원은 잠깐 휴식 칸에 놓아도 돼요.' },
    { t: 960, text: '내일 아침 입고 차가 오면 여기에 알림이 떠요. 검수를 안 보내면 안 온 물건 값도 그대로 내요.' }
  ];

  var cv, ctx, dpr = 1, scale = 1, offX = 0, offY = 0, CW = 0, CH = 0;
  // 휴대폰(가로) 배치: 논리 화면 960×440, 매장은 0.48배로 왼쪽에, 오른쪽은 탭 패널
  var MOB = false, PORTRAIT = false, XF = null, FS = 1;
  var MW = 960, MH = 440, MK = 0.48, MSX = 8, MSY = 60, MRX = 576, MRW = 376;
  var S = {
    scene: 'start', speed: 1, world: null, seed: null, sel: null, drag: null, mouse: { x: -1, y: -1 },
    hits: [], popups: [], ticker: [], tick: null, evIdx: 0, realT: 0, banner: null, hint: null,
    orderArr: null, flash: null, copied: 0, records: {}, resultCache: null, lastPrio: null,
    tab: 'staff', ocat: 0, resTab: 'review', touchAt: -9, lastTap: null
  };

  // ---------- 그리기 도구 ----------
  function font(size, bold) { return (bold ? 'bold ' : '') + size + 'px ' + FONT; }
  function txt(s, x, y, size, bold, color, align, base) {
    ctx.font = font(size, bold); ctx.fillStyle = color || COL.ink;
    ctx.textAlign = align || 'left'; ctx.textBaseline = base || 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function tw(s, size, bold) { ctx.font = font(size, bold); return ctx.measureText(s).width; }
  function rr(x, y, w, h, r, fill, stroke, lw) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function card(x, y, w, h, fill) { rr(x, y, w, h, 12, fill || COL.panel, COL.ink, 2.5); }
  function hit(x, y, w, h, fn, extra) {
    if (XF) { x = x * XF.k + XF.dx; y = y * XF.k + XF.dy; w *= XF.k; h *= XF.k; }
    var o = { x: x, y: y, w: w, h: h, fn: fn }; if (extra) for (var k in extra) o[k] = extra[k]; S.hits.push(o); return o; }
  function mpos(pt) { var m = pt || S.mouse; return XF ? { x: (m.x - XF.dx) / XF.k, y: (m.y - XF.dy) / XF.k } : m; }
  function over(x, y, w, h) { var m = mpos(); return m.x >= x && m.x < x + w && m.y >= y && m.y < y + h; }
  function button(label, x, y, w, h, fn, style) {
    style = style || {};
    var hov = over(x, y, w, h) && !style.disabled;
    var fill = style.fill || COL.panel, fg = style.color || COL.ink, stroke = style.stroke || COL.ink;
    if (style.disabled) { fill = '#EEEAE4'; fg = COL.faint; stroke = COL.faint; }
    rr(x, y + (hov ? 0 : 0), w, h, 10, fill, stroke, 2.5);
    if (!style.flat && !style.disabled) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(x + 6, y + h - 4, w - 12, 2); }
    if (hov) rr(x, y, w, h, 10, 'rgba(255,255,255,0.18)');
    txt(label, x + w / 2, y + h / 2 + 1, style.size || 18, true, fg, 'center', 'middle');
    if (!style.disabled) hit(x, y, w, h, fn, { cursor: true });
  }
  function won(n) { return SD.won(n); }
  function man(n) {   // 만 원 단위 짧게
    var a = Math.abs(n), s = n < 0 ? '−' : '+';
    if (a >= 10000) return s + (Math.round(a / 1000) / 10).toString().replace(/\.0$/, '') + '만';
    return s + won(a);
  }
  function pct(x) { return (isFinite(x) ? Math.round(x * 100) : 0) + '%'; }
  function wday(d) { return DOW[S.world.dow(d)]; }
  function draw(img, x, y) { ctx.drawImage(img, Math.round(x), Math.round(y)); }
  function wrap(s, maxW, size, bold) {
    ctx.font = font(size, bold);
    var out = [], line = '';
    s.split(' ').forEach(function (word) {
      var test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = word; } else line = test;
    });
    if (line) out.push(line);
    return out;
  }

  // ---------- 시작 ----------
  function todaySeed() {
    var q = (typeof location !== 'undefined' && location.search || '').match(/seed=([\w-]+)/);
    if (q) return q[1];
    var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function loadRecords() {
    try { S.records = JSON.parse(localStorage.getItem('storeduel.records') || '{}'); } catch (e) { S.records = {}; }
  }
  function saveRecord(r) {
    var key = S.seed;
    var old = S.records[key];
    S.records[key] = { me: r.me, ai: r.ai, won: r.me > r.ai, best: old ? Math.max(old.best || old.me, r.me) : r.me, plays: (old ? old.plays || 1 : 0) + 1 };
    try { localStorage.setItem('storeduel.records', JSON.stringify(S.records)); } catch (e) { }
  }
  function newGame() {
    S.seed = S.seed || todaySeed();
    var dt = new Date(S.seed + 'T00:00:00');
    S.world = new SD.World(S.seed, { startDow: isNaN(dt.getDay()) ? 1 : dt.getDay() });
    S.sel = null; S.drag = null; S.popups = []; S.ticker = []; S.tick = null; S.evIdx = 0; S.hint = null;
    S.resultCache = null; S.speed = 1; S.lastPrio = null;
  }
  function startPlay() {
    newGame();
    S.scene = 'play';
    dayBanner();
    say('1일째 문을 열었어요. 점장은 계산대, 알바는 진열 중이에요.', 'info');
  }
  function dayBanner() {
    var w = S.world, d = w.day;
    S.banner = { text: (d + 1) + '일째 · ' + wday(d) + '요일', sub: WNAME[w.weather.actual[d]], kind: w.weather.actual[d], until: S.realT + 2.2 };
  }

  // ---------- 문자중계 ----------
  function say(text, type, big) {
    var w = S.world;
    var item = { text: text, type: type || 'info', big: !!big, t: w ? w.t : 0, day: w ? w.day : 0, at: S.realT };
    S.ticker.push(item);
    if (!S.tick || !S.tick.big || S.realT - S.tick.at > 3.5 || big) S.tick = item;
  }
  function pullEvents() {
    var me = S.world.me;
    while (S.evIdx < me.events.length) {
      var e = me.events[S.evIdx++];
      var big = !!e.big;
      var item = { text: e.text, type: e.type, big: big, t: e.t, day: e.day, at: S.realT, ev: e };
      S.ticker.push(item);
      if (!S.tick || big || !S.tick.big || S.realT - S.tick.at > 3.5) S.tick = item;
      if (e.type === 'found') popupAtSku(e.sku, '장부 ' + e.before + ' · 실제 ' + e.real, '실사로 찾았어요. 장부를 고쳤어요', 'red');
      if (e.type === 'caught') popupAt(OX + L.dock.x * T + 90, OY + L.dock.y * T - 70, P[e.sku].name + ' ' + e.ordered + '개 중 ' + e.got + '개', '검수로 잡았어요. 그만큼 돈을 안 내요', 'red');
    }
  }
  function popupAtSku(i, text, sub, kind) {
    var s = P[i].slot;
    popupAt(OX + (s.x + s.w / 2) * T, OY + s.y * T + (s.vertical ? s.h * T / 2 : 0), text, sub, kind);
  }
  function popupAt(x, y, text, sub, kind) {
    S.popups.push({ x: x, y: y, text: text, sub: sub, kind: kind, at: S.realT, until: S.realT + 4.5 });
    if (S.popups.length > (MOB ? 2 : 3)) S.popups.shift();
  }

  // ---------- 시간 ----------
  function advance(sec) {
    S.realT += sec;
    if (S.scene !== 'play' || !S.speed || (MOB && PORTRAIT)) return;
    var w = S.world;
    var gm = sec * C.DAY_MIN / C.REAL_SEC_PER_DAY * S.speed;
    while (gm > 0 && !w.dayOver) { var st = Math.min(0.5, gm); w.tick(st); gm -= st; }
    pullEvents();
    if (w.day === 0) {
      for (var k = HINTS.length - 1; k >= 0; k--) if (w.t >= HINTS[k].t) { S.hint = HINTS[k].text; break; }
    }
    if (w.dayOver) {
      S.scene = w.over ? 'result' : 'dayEnd';
      if (w.over) finishGame();
    }
  }
  function nextDay() {
    S.world.nextDay(); S.scene = 'play'; S.hint = null; S.popups = [];
    dayBanner();
    var w = S.world, n = w.me.deliv.length;
    say((w.day + 1) + '일째. 아침에 ' + n + '줄이 들어왔어요.', 'info');
  }

  // ---------- 점수 ----------
  function sumStat(store, k, upTo) {
    var t = 0; for (var d = 0; d < store.stats.length && (upTo == null || d <= upTo); d++) t += (store.stats[d] && store.stats[d][k]) || 0; return t;
  }
  function soRate(store, d) {
    var s = d == null ? null : store.stats[d];
    var a = s ? s.attempts : sumStat(store, 'attempts'), so = s ? s.stockouts : sumStat(store, 'stockouts');
    return a ? so / a : 0;
  }

  // ---------- 메인 화면 ----------
  function render() {
    S.hits = [];
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offX, dpr * offY);
    ctx.imageSmoothingEnabled = false;
    if (MOB) { renderMob(); return; }
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
    if (S.scene === 'start') { drawStart(); return; }
    drawTop(); drawHint(); drawStore(); drawStaffPanel(); drawScore(); drawOrderCard(); drawInvest(); drawTicker();
    if (S.drag && S.drag.moved) drawDragGhost();
    if (S.scene === 'order') { S.hits = []; dim(); drawOrderSheet(); }
    else if (S.scene === 'dayEnd') { S.hits = []; dim(); drawDayEnd(); }
    else if (S.scene === 'result') { S.hits = []; dim(); drawResult(); }
    else if (S.speed === 0) drawPaused();
  }
  function dim() {
    ctx.fillStyle = 'rgba(52,46,50,0.45)';
    if (MOB) ctx.fillRect(-offX / scale - 2, -offY / scale - 2, CW / scale + 4, CH / scale + 4); else ctx.fillRect(0, 0, W, H);
  }

  function drawTop() {
    var w = S.world, y = 16, h = 56;
    rr(28, y, 236, h, 12, COL.ink);
    txt('STORE DUEL', 146, y + 37, 26, true, '#FFFDF8', 'center');
    // 날짜·시계
    card(276, y, 230, h);
    txt((w.day + 1) + '일째 · ' + wday(w.day), 294, y + 36, 19, true);
    txt(SD.fmtTime(w.t), 490, y + 37, 26, true, COL.ink, 'right');
    // 날씨
    card(518, y, 132, h);
    draw(SPR.weather(w.weather.actual[w.day], 2), 528, y + 12);
    txt(WNAME[w.weather.actual[w.day]], 568, y + 35, 18, true);
    // 일시정지·배속
    var bx = 662;
    [['❚❚', 0], ['1x', 1], ['2x', 2]].forEach(function (b, k) {
      var on = S.speed === b[1];
      button(b[0], bx + k * 64, y, 56, h, function () { setSpeed(b[1]); },
        { fill: on ? COL.green : COL.panel, color: on ? '#FFFDF8' : COL.ink, size: b[1] === 0 ? 16 : 19 });
    });
    // 발주 마감
    var ox = 862, ow = 318;
    card(ox, y, ow, h);
    var arr = w.me.orderDay();
    var left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null;
    txt(arr == null ? '남은 발주 없음' : '다음 발주 마감 · ' + (left != null ? '오늘' : '내일') + ' 오전 10:00', ox + 16, y + 22, 13, false, COL.sub);
    txt(left != null ? '마감까지 ' + fmtDur(left) : '오늘 발주는 마감됐어요', ox + 16, y + 44, 17, true, left != null && left < 60 ? COL.red : COL.ink);
    var frac = left != null ? 1 - left / (C.CUTOFF - C.OPEN) : 1;
    rr(ox + ow - 112, y + 34, 96, 10, 5, '#ECE7E0');
    rr(ox + ow - 112, y + 34, Math.max(10, 96 * frac), 10, 5, left != null && left < 60 ? COL.red : COL.fixture);
    // 현금
    var cash = C.START_CASH + w.me.totalProfit();
    rr(RX, y, RW, h, 12, COL.yellowSoft, COL.ink, 2.5);
    draw(SPR.coin(2), RX + 14, y + 14);
    txt('현금', RX + 54, y + 35, 15, false, COL.sub);
    txt('₩' + won(cash), RX + RW - 18, y + 38, 26, true, COL.ink, 'right');
  }
  function fmtDur(m) { m = Math.max(0, Math.round(m)); var h = Math.floor(m / 60); return (h ? h + '시간 ' : '') + (m % 60) + '분'; }
  function setSpeed(v) { if (S.scene === 'play') S.speed = v; }

  // 알림: 입고 차(검수 보내기) · 유통기한(마감 할인/폐기). 있을 때만 안내 줄 자리에 뜸
  function alertInfo() {
    var me = S.world.me, a = me.alert();
    if (!a || S.scene !== 'play') return null;
    if (a.type === 'check') {
      if (a.by) return { text: subj(a.by) + ' 검수 중이에요 · 남은 ' + a.left + '줄', btns: [] };
      return { text: '입고 차가 왔어요 · 검수 전 ' + a.left + '줄', btns: [['검수 보내기', function () {
        var s2 = me.sendCheck();
        say(s2 ? subj(s2) + ' 검수하러 갔어요.' : '보낼 사람이 없어요.', 'info');
      }, true]] };
    }
    return { text: '오늘 밤 유통기한 끝 · ' + a.n + '개' + (MOB ? '' : ' (원가 ' + won(a.cost) + '원)'), btns: [
      ['마감 할인 30%', function () { me.decideDiscount(true); }, true],
      ['남으면 폐기', function () { me.decideDiscount(false); }, false]] };
  }
  function drawAlert(al, x, y, wd, h, size, bw, bh) {
    rr(x, y, wd, h, 12, COL.yellowSoft, COL.ink, 2.5);
    var bx = x + wd - 8;
    for (var k = al.btns.length - 1; k >= 0; k--) {
      var b = al.btns[k];
      bx -= bw;
      button(b[0], bx, y + (h - bh) / 2, bw, bh, b[1], { fill: b[2] ? COL.ink : COL.panel, color: b[2] ? '#FFFDF8' : COL.ink, size: size - 1, flat: true });
      bx -= 8;
    }
    fitTxt(al.text, x + 16, y + h / 2 + size * 0.36, bx - x - 24, size, true, COL.ink);
  }
  function drawHint() {
    var w = S.world, x = 28, y = 84, wd = SW, h = 46;
    var al = alertInfo();
    if (al) { drawAlert(al, x, y, wd, h, 17, 150, 34); return; }
    card(x, y, wd, h);
    var today = w.weather.actual[w.day];
    draw(SPR.weather(today, 2), x + 12, y + 7);
    var line = S.hint || WTIP[today];
    txt(line, x + 52, y + 29, 16, false, COL.ink);
    var nd = w.day + 1;
    if (nd < C.DAYS) {
      var fw = w.weather.forecast[nd];
      txt('내일 예보 ' + WNAME[fw], x + wd - 52, y + 29, 14, false, COL.sub, 'right');
      draw(SPR.weather(fw, 2), x + wd - 44, y + 7);
    }
  }

  // ---------- 매장 ----------
  function tx(x) { return OX + x * T; }
  function ty(y) { return OY + y * T; }
  function drawStore() {
    var w = S.world, me = w.me;
    // 바깥 벽
    ctx.fillStyle = COL.wall; ctx.fillRect(OX - 6, OY - 14, SW + 12, SH + 20);
    // 바닥 체크
    for (var j = 0; j < L.H; j++) for (var i = 0; i < L.W; i++) {
      ctx.fillStyle = (i + j) % 2 ? COL.floorB : COL.floorA;
      ctx.fillRect(tx(i), ty(j), T, T);
    }
    // 창고(왼쪽 위)
    ctx.fillStyle = COL.back; ctx.fillRect(tx(0), ty(0), 6 * T, 8 * T);
    ctx.fillStyle = COL.wall;
    ctx.fillRect(tx(6) - 3, ty(0), 6, ty(5.15) - ty(0));
    ctx.fillRect(tx(6) - 3, ty(6.45), 6, ty(8) - ty(6.45));
    ctx.fillRect(tx(0), ty(8) - 3, 6 * T + 3, 6);
    chip('창고', tx(0.25), ty(0.25), COL.panel);
    drawBackStock();
    // 휴게 의자(휴식 칸 직원이 앉는 곳)
    rr(tx(2.3), ty(7.25), 2.3 * T, 0.32 * T, 4, COL.fixture, COL.ink, 1.5);
    // 입고 문(왼쪽 벽)
    ctx.fillStyle = COL.panel; ctx.fillRect(OX - 6, ty(5.25), 6, T * 1.1);
    // 출입문(아래)
    ctx.fillStyle = '#CFE3E6'; ctx.fillRect(tx(11), ty(12) - 2, 2 * T, 8);
    ctx.fillStyle = COL.line; ctx.fillRect(tx(11.2), ty(11.25), 1.6 * T, 0.6 * T);
    // 계산대
    rr(tx(1.4), ty(9.05), 4.8 * T, 0.55 * T, 4, COL.fixture, COL.ink, 2);
    L.registers.forEach(function (R, r) {
      rr(tx(R.x) - 14, ty(9.05) - 10, 28, 20, 3, COL.panel, COL.ink, 2);
      var manned = me.staff.some(function (s) { return s.task === 'counter' && s.reg === r && s.state === 'work'; });
      if (!manned) txt('빈 계산대', tx(R.x), ty(9.85) + (FS - 1) * 8, 12 * FS, false, COL.sub, 'center');
    });
    if (me.kiosk) {
      rr(tx(L.kiosk.x) - 16, ty(9.0), 32, 0.62 * T, 4, COL.panel, COL.ink, 2);
      ctx.fillStyle = COL.green; ctx.fillRect(tx(L.kiosk.x) - 9, ty(9.0) + 6, 18, 12);
      txt('키오스크', tx(L.kiosk.x), ty(9.0) - 4, 12 * FS, false, COL.sub, 'center');
    }
    // 줄 서는 자리
    ctx.strokeStyle = COL.faint; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx(L.queue.x) - 10, ty(L.queue.y) + 6); ctx.lineTo(tx(L.queue.x + 5 * L.queue.dx) + 14, ty(L.queue.y) + 6); ctx.stroke();
    ctx.setLineDash([]);
    var ql = me.queue.length;
    chip('줄 ' + ql + '명', tx(L.queue.x + 5.6 * L.queue.dx), ty(L.queue.y) - 14, ql >= 4 ? COL.redSoft : COL.panel, ql >= 4 ? COL.red : COL.ink);
    // 폐기통
    rr(tx(L.bin.x) - 12, ty(L.bin.y) - 12, 24, 24, 4, COL.fixture, COL.ink, 2);
    // 진열대
    Object.keys(L.shelves).forEach(function (cat) { drawShelf(cat); });
    // 입고 팔레트
    drawDock();
    // 사람
    drawPeople();
    // 말풍선·팝업·툴팁
    drawBubbles();
    drawPopups();
    drawSlotTooltip();
    // 하루 시작 배너
    if (!MOB && S.banner && S.realT < S.banner.until) {
      var a = Math.min(1, (S.banner.until - S.realT) / 0.4);
      ctx.globalAlpha = a;
      var bw = 340, bx = OX + SW / 2 - bw / 2, by = OY + SH / 2 - 60;
      card(bx, by, bw, 110);
      draw(SPR.weather(S.banner.kind, 3), bx + 20, by + 31);
      txt(S.banner.text, bx + 90, by + 52, 28, true);
      txt('날씨 ' + S.banner.sub, bx + 90, by + 82, 17, false, COL.sub);
      ctx.globalAlpha = 1;
    }
  }
  function chip(s, x, y, fill, color) {
    var f = FS, wd = tw(s, 13 * f, true) + 16 * f;
    rr(x, y, wd, 22 * f, 7 * f, fill || COL.panel, color || COL.ink, 1.5 * f);
    txt(s, x + 8 * f, y + 16 * f, 13 * f, true, color || COL.ink);
    return wd;
  }
  function drawBackStock() {
    var me = S.world.me, tot = 0;
    me.inv.forEach(function (v) { tot += v.back.length; });
    var crates = Math.min(28, Math.ceil(tot / 12));
    for (var k = 0; k < crates; k++) {
      var cx = tx(0.5) + (k % 7) * 36, cy = ty(1.2) + Math.floor(k / 7) * 30;
      rr(cx, cy, 30, 24, 3, COL.box, COL.ink, 1.5);
      ctx.fillStyle = 'rgba(52,46,50,0.25)'; ctx.fillRect(cx + 12, cy, 6, 24);
    }
    txt('창고 상자 ' + crates + '개', tx(0.3), ty(4.8), 12 * FS, false, COL.sub);
  }
  function drawDock() {
    var me = S.world.me, left = me.deliv.filter(function (l) { return !l.checked; }).length;
    if (!left) return;
    var x = tx(0.25), y = ty(6.35);
    for (var k = 0; k < Math.min(6, Math.ceil(left / 4)); k++) rr(x + (k % 3) * 26, y + Math.floor(k / 3) * 20, 22, 18, 3, COL.box, COL.ink, 1.5);
    chip('검수 전 ' + left + '줄', tx(0.25), ty(7.25) - (FS - 1) * 14, COL.panel);
  }
  function catName(id) { return CATS[CAT_IDX[id]].name; }
  function drawShelf(cat) {
    var sh = L.shelves[cat], me = S.world.me;
    var cc = me.countingCats(), prio = cc.indexOf(cat) >= 0, now = cc[0] === cat;
    var x, y, wd, ht;
    if (sh.kind === 'wall') { x = tx(sh.x0) + 4; y = ty(sh.y0); wd = T - 8; ht = (sh.y1 - sh.y0 + 1) * T; }
    else { x = tx(sh.x0); y = ty(sh.y) + 4; wd = (sh.x1 - sh.x0 + 1) * T; ht = T - 8; }
    var cool = sh.kind === 'cooler' || sh.kind === 'freezer' || sh.kind === 'wall';
    rr(x, y, wd, ht, 5, cool ? '#E9EEF0' : COL.shelf, COL.ink, 2);
    if (cool && sh.kind !== 'wall') { ctx.fillStyle = COL.fixture; ctx.fillRect(x + 2, y + 2, wd - 4, 6); }
    BY_CAT[CAT_IDX[cat]].forEach(function (p) { drawSlot(p); });
    if (prio) rr(x - 4, y - 4, wd + 8, ht + 8, 7, null, COL.ink, 2), ctx.setLineDash([]);
    // 이름표
    var label = (MOB ? catName(cat).split('·')[0] : catName(cat)) + (prio ? (now ? ' · 실사 중' : ' · 실사 대기') : '');
    if (sh.kind === 'wall') chip(label, x - tw(label, 13 * FS, true) - 22, y - 24 * FS, COL.panel);
    else if (sh.down) chip(label, x + 2, y + ht + 4, COL.panel);
    else if (sh.y === 0) chip(label, x + 2, y + ht + 3, COL.panel);
    else chip(label, x + 2, y - 26 * FS, COL.panel);
  }
  function drawSlot(p) {
    var me = S.world.me, v = me.inv[p.idx], d = S.world.day, s = p.slot;
    var x = tx(s.x) + 3, y = ty(s.y) + (s.vertical ? 3 : 10), wd = s.w * T - 6, ht = s.vertical ? s.h * T - 6 : T - 22;
    if (L.shelves[p.category].kind === 'cooler' || L.shelves[p.category].kind === 'freezer') { y = ty(s.y) + 13; ht = T - 22; }
    var alive = 0, dead = 0;
    v.shelf.forEach(function (e) { if (e >= d) alive++; else dead++; });
    // 칸 하나 = 상품 몇 개(최대 10칸). 꽉 참·반쯤·빈 칸, 지난 상품은 빨강
    var cells = Math.min(p.cap, 10), u = p.cap / cells;
    var rows = s.vertical ? Math.ceil(cells / 2) : 2, cols = s.vertical ? 2 : Math.ceil(cells / 2);
    var cw = Math.min((wd - 2) / cols, 14), ch = Math.min((ht - 2) / rows, 12);
    var gx = x + (wd - cw * cols) / 2, gy = y + (ht - ch * rows) / 2;
    var fa = alive / u, fd = dead / u;
    for (var k = 0; k < cells; k++) {
      var cx = gx + (s.vertical ? k % 2 : Math.floor(k / 2)) * cw, cy = gy + (s.vertical ? Math.floor(k / 2) : k % 2) * ch;
      var bw = cw - 2, bh = ch - 2;
      ctx.fillStyle = 'rgba(52,46,50,0.10)'; ctx.fillRect(cx + 1, cy + 1, bw, bh);
      var fill = Math.max(0, Math.min(1, fa - k)), red = Math.max(0, Math.min(1, fa + fd - k)) - fill;
      if (fill > 0) { ctx.fillStyle = COL.panel; ctx.fillRect(cx + 1, cy + 1 + bh * (1 - fill), bw, bh * fill); ctx.fillStyle = 'rgba(52,46,50,0.55)'; ctx.fillRect(cx + 1, cy + bh, bw, 1); }
      if (red > 0) { ctx.fillStyle = COL.red; ctx.fillRect(cx + 1, cy + 1 + bh * (1 - fill - red), bw, bh * red); }
    }
    if (alive === 0) {
      ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.strokeRect(tx(s.x) + 2, ty(s.y) + (s.vertical ? 2 : 6), s.w * T - 4, s.vertical ? s.h * T - 4 : T - 14);
      if (v.ledger > 0) {
        var lab = '장부 ' + v.ledger;
        var lx = tx(s.x + s.w / 2), ly = s.vertical ? ty(s.y + s.h / 2) + 5 : ty(s.y) + T / 2 + 5;
        var lw = tw(lab, 12 * FS, true) + 8 * FS;
        if (s.vertical) lx = tx(s.x) - lw / 2 - 4;
        rr(lx - lw / 2, ly - 13 * FS, lw, 18 * FS, 4, COL.panel, COL.red, 1.5 * FS);
        txt(lab, lx, ly + 1 + (FS - 1) * 4, 12 * FS, true, COL.red, 'center');
      }
    }
    // 마우스: 매대 누르면 그 줄부터 실사
    var hx = tx(s.x), hy = ty(s.y), hw = s.w * T, hh = s.vertical ? s.h * T : T;
    hit(hx, hy, hw, hh, function () { sendCount(p.category); }, { slot: p.idx });
  }
  // 매대를 누르면 직원 한 명이 가서 그 줄을 셈(이미 세는 중이면 다음 차례로)
  function sendCount(cat) {
    var me = S.world.me;
    if (S.scene !== 'play') return;
    if (me.countingCats().indexOf(cat) >= 0) return;
    var busy = me.helper('count'), s = me.sendCount(cat);
    if (!s) { say('보낼 사람이 없어요.', 'info'); return; }
    say(busy ? catName(cat) + ' 줄도 이어서 세요.' : subj(s) + ' ' + catName(cat) + ' 줄을 세러 갔어요.', 'info');
  }
  function staffName(s) { return s.kind === 'manager' ? '점장' : s.kind === 'alba' ? '알바' : '단기 알바'; }
  function subj(s) { return s.kind === 'manager' ? '점장이' : staffName(s) + '가'; }
  function slotUnderMouse(m) {
    for (var k = S.hits.length - 1; k >= 0; k--) { var h = S.hits[k]; if (h.slot != null && m.x >= h.x && m.x < h.x + h.w && m.y >= h.y && m.y < h.y + h.h) return h.slot; }
    return null;
  }
  function drawSlotTooltip() {
    if (S.drag && S.drag.moved) return;
    var pt = MOB ? S.lastTap : S.mouse;
    if (!pt || (MOB && S.realT - S.touchAt > 2.5)) return;
    var i = slotUnderMouse(pt); if (i == null) return;
    var mp = mpos(pt), f = MOB ? 2.6 : 1;
    var p = P[i], me = S.world.me, v = me.inv[i], d = S.world.day;
    var alive = me.alive(v.shelf), dead = v.shelf.length - alive;
    var lines = [['장부(시스템)', v.ledger + '개'], ['매대에 보이는 것', alive + '개'], ['오늘 판매', (me.sales[i][d] || 0) + '개']];
    if (dead) lines.push(['유통기한 지남', dead + '개']);
    var wd = 250 * f, ht = (50 + lines.length * 22 + 26) * f;
    var x = Math.max(OX + 4, Math.min(mp.x + 16, OX + SW - wd - 4)), y = Math.max(OY + 4, Math.min(mp.y + 16, OY + SH - ht - 4));
    if (MOB && mp.y + 16 + ht > OY + SH) y = Math.max(OY + 4, mp.y - ht - 30);
    card(x, y, wd, ht);
    txt(p.name, x + 14 * f, y + 28 * f, 16 * f, true);
    lines.forEach(function (l, k) {
      var red = (k === 1 && alive === 0) || (k === 3);
      txt(l[0], x + 14 * f, y + (54 + k * 22) * f, 14 * f, false, COL.sub);
      txt(l[1], x + wd - 14 * f, y + (54 + k * 22) * f, 14 * f, true, red ? COL.red : COL.ink, 'right');
    });
    txt((MOB ? '눌렀어요. 직원이 가서 이 줄을 세요' : '누르면 직원이 가서 이 줄을 세요'), x + 14 * f, y + ht - 12 * f, 12 * f, false, COL.sub);
  }

  // ---------- 사람 ----------
  function staffKind(s) { return s.kind === 'manager' ? 'mgr' : s.kind === 'alba' ? 'alba' : 'temp'; }
  function drawPeople() {
    var w = S.world, me = w.me, list = [];
    me.customers.forEach(function (c) { list.push({ o: c, kind: 'cust' + (c.id % 4), cust: true }); });
    me.staff.forEach(function (s) { list.push({ o: s, kind: staffKind(s), staff: true }); });
    list.sort(function (a, b) { return a.o.y - b.o.y; });
    list.forEach(function (e) {
      var o = e.o, px = tx(o.x), py = ty(o.y);
      if (e.staff && S.drag && S.drag.moved && S.drag.s === o) ctx.globalAlpha = 0.35;
      var moving = o.path && o.path.length > 0;
      var legs = moving ? (Math.floor(S.realT * 7 + o.id) % 2 ? 1 : 2) : 0;
      var bob = !moving && e.staff && o.state === 'work' && Math.floor(S.realT * 3 + o.id) % 2 === 0;
      ctx.fillStyle = 'rgba(52,46,50,0.18)';
      ctx.beginPath(); ctx.ellipse(px, py + 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
      var img = SPR.char(e.kind, legs, bob ? 1 : 0, 3);
      draw(img, px - 24, py - 56);
      if (e.staff) {
        if (o.carry && o.carry.length) { rr(px + 6, py - 26, 20, 16, 2, COL.box, COL.ink, 1.5); }
        energyBar(o, px - 14, py - 64, 28, MOB ? 6 : 4);
        if (S.sel === o) { ctx.strokeStyle = COL.green; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(px, py + 2, 22, 8, 0, 0, Math.PI * 2); ctx.stroke(); }
        if (MOB) hit(px - 36, py - 72, 72, 84, null, { staff: o }); else hit(px - 22, py - 56, 44, 58, null, { staff: o });
      }
      ctx.globalAlpha = 1;
    });
  }
  // 기력 막대: 평소엔 회색, 지치면 빨강. 숫자는 안 보여 줌
  function energyBar(s, x, y, wd, h) {
    var e = Math.max(0, Math.min(100, s.energy == null ? 100 : s.energy));
    ctx.fillStyle = 'rgba(52,46,50,0.18)'; ctx.fillRect(x, y, wd, h);
    ctx.fillStyle = e < C.E_TIRED ? COL.red : COL.sub; ctx.fillRect(x, y, wd * e / 100, h);
  }
  function drawBubbles() {
    var w = S.world, me = w.me;
    me.customers.concat(me.staff).forEach(function (o) {
      if (!o.bubble) return;
      var b = o.bubble, red = b.bad && !/줄이/.test(b.text);
      var f = MOB ? 2.2 : 1, px = tx(o.x), py = ty(o.y) - 64;
      var wd = tw(b.text, 13 * f, false) + 16 * f;
      var bx = Math.max(OX + 2, Math.min(OX + SW - wd - 2, px - wd / 2));
      rr(bx, py - 22 * f, wd, 24 * f, 8, COL.panel, red ? COL.red : COL.ink, 1.5 * f);
      txt(b.text, bx + 8 * f, py - 5 * f, 13 * f, false, red ? COL.red : COL.ink);
    });
  }
  function drawPopups() {
    S.popups = S.popups.filter(function (p) { return S.realT < p.until; });
    S.popups.forEach(function (p) {
      var a = Math.min(1, (p.until - S.realT) / 0.5), rise = Math.min(1, (S.realT - p.at) / 0.25);
      ctx.globalAlpha = a;
      var f = MOB ? 1.6 : 1;
      var wd = Math.max(tw(p.text, 24 * f, true), tw(p.sub, 14 * f, false)) + 36 * f, ht = 74 * f;
      var x = Math.max(OX + 4, Math.min(OX + SW - wd - 4, p.x - wd / 2)), y = Math.max(OY + 4, p.y - ht - 18 - 10 * rise);
      rr(x, y, wd, ht, 10 * f, COL.panel, COL.red, 3 * f);
      txt(p.text, x + wd / 2, y + 34 * f, 24 * f, true, COL.red, 'center');
      txt(p.sub, x + wd / 2, y + 58 * f, 14 * f, false, COL.sub, 'center');
      ctx.globalAlpha = 1;
    });
  }

  // ---------- 직원 배치 ----------
  var taskRects = {};
  function drawStaffPanel() {
    var me = S.world.me, x = 28, y = 736, wd = SW, h = 116;
    card(x, y, wd, h);
    txt('직원 배치', x + 18, y + 28, 18, true);
    txt('캐릭터를 끌어다 일에 놓아요 (눌러서 고르고 칸을 눌러도 돼요)', x + 112, y + 27, 13, false, COL.sub);
    var temps = me.staff.filter(function (s) { return s.kind === 'temp'; }).length;
    button('단기 알바 부르기 · 4시간 41,280원', x + wd - 290, y + 8, 272, 30, function () {
      var s = me.hireTemp();
      if (s) { S.sel = s; say('단기 알바가 왔어요. 일할 칸을 눌러 주세요.', 'info'); }
    }, { fill: COL.yellowSoft, size: 14, disabled: temps >= C.TEMP_MAX || S.scene !== 'play' });
    var sw = (wd - 36 - 2 * 10) / 3;
    taskRects = {};
    TASKS.forEach(function (tk, k) {
      var sx = x + 18 + k * (sw + 10), sy = y + 46, sh = 58;
      var people = me.staff.filter(function (s) { return s.task === tk.id && s.state !== 'leaving'; });
      var target = (S.sel || (S.drag && S.drag.moved)) && over(sx, sy, sw, sh);
      rr(sx, sy, sw, sh, 9, target ? COL.greenSoft : COL.panel, target ? COL.green : COL.ink, 2);
      txt(tk.name, sx + 12, sy + 22, 15, true);
      fitTxt(taskLine(tk.id, people), sx + 12, sy + 46, sw - 24 - people.length * 32, 12, false, COL.sub);
      people.forEach(function (s, j) {
        var hx = sx + sw - 34 - j * 32, hy = sy + 4;
        if (S.sel === s) rr(hx - 2, hy - 2, 32, 46, 6, COL.greenSoft, COL.green, 2);
        ctx.save(); ctx.beginPath(); ctx.rect(hx, hy, 28, 30); ctx.clip();
        if (s.errand) ctx.globalAlpha = 0.4;
        draw(SPR.char(staffKind(s), 0, 0, 2), hx - 2, hy - 2);
        ctx.globalAlpha = 1;
        ctx.restore();
        energyBar(s, hx + 1, hy + 34, 26, 4);
        hit(hx, hy, 28, 40, null, { staff: s });
      });
      taskRects[tk.id == null ? 'idle' : tk.id] = { x: sx, y: sy, w: sw, h: sh, task: tk.id };
      hit(sx, sy, sw, sh, function () { if (S.sel) assignSel(tk.id); }, { task: tk.id, isTask: true });
    });
  }
  function taskStatus(id, people) {
    var me = S.world.me, d = S.world.day;
    if (id === 'counter') return '줄 ' + me.queue.length + '명' + (me.kiosk ? ' · 키오스크' : '');
    if (id === 'shelve') {
      var empty = 0; P.forEach(function (p) { if (me.shelfAlive(p.idx) === 0) empty++; });
      return '빈 칸 ' + empty + '개';
    }
    if (id === 'rest') return people.length ? '기력 회복 중' : '쉬는 사람 없음';
    return '';
  }
  // 칸 상태 뒤에 잠깐 자리를 비운 사람(검수·실사 심부름)
  function taskLine(id, people) {
    var base = taskStatus(id, people), away = people.filter(function (s) { return s.errand; });
    if (!away.length) return base;
    return base + ' · ' + away.map(function (s) { return staffName(s) + ' ' + (s.errand.type === 'check' ? '검수' : '실사') + ' 중'; }).join(', ');
  }
  function assignSel(task) {
    var s = S.sel || (S.drag && S.drag.s); if (!s) return;
    var me = S.world.me;
    if (s.task === task) { S.sel = null; return; }
    if (!me.assign(s, task)) { say('계산대는 두 자리뿐이에요. 키오스크를 들이면 한 자리가 더 생겨요.', 'info'); return; }
    var who = s.kind === 'manager' ? '점장을' : s.kind === 'alba' ? '알바를' : '단기 알바를';
    var tname = TASKS.filter(function (t) { return t.id === task; })[0].name;
    say(who + ' ' + tname + '에 놓았어요.', 'info');
    S.sel = null;
  }
  function drawDragGhost() {
    var s = S.drag.s;
    draw(SPR.char(staffKind(s), 1, 0, 3), S.mouse.x - 24, S.mouse.y - (MOB ? 86 : 40));
  }

  // ---------- 점수판(AI는 숫자만) ----------
  function drawScore() {
    var w = S.world, me = w.me, ai = w.ai, d = w.day, x = RX, y = 84, wd = RW, h = 346;
    card(x, y, wd, h);
    txt('오늘 성적', x + 20, y + 36, 20, true);
    var c1 = x + wd - 150, c2 = x + wd - 22;
    ctx.save(); ctx.beginPath(); ctx.rect(c1 - 52, y + 10, 32, 34); ctx.clip(); draw(SPR.char('mgr', 0, 0, 2), c1 - 52, y + 8); ctx.restore();
    txt('나', c1 + 2, y + 36, 16, true, COL.green, 'right');
    ctx.save(); ctx.beginPath(); ctx.rect(c2 - 66, y + 4, 34, 40); ctx.clip(); draw(SPR.bot(2, Math.floor(S.realT * 2) % 2, 2), c2 - 66, y + 4); ctx.restore();
    txt('AI', c2, y + 36, 16, true, COL.orange, 'right');
    var a = me.stats[d], b = ai.stats[d];
    var rows = [
      ['매출', won(a.sales), won(b.sales)],
      ['결품', a.stockouts + '건 · ' + pct(soRate(me, d)), b.stockouts + '건 · ' + pct(soRate(ai, d)), true],
      ['폐기', won(a.waste), won(b.waste), true],
      ['떠난 손님', a.lost + '명', b.lost + '명'],
      ['넘어온 손님', a.crossIn + '명', b.crossIn + '명']
    ];
    rows.forEach(function (r, k) {
      var ry = y + 74 + k * 40;
      ctx.fillStyle = COL.line; ctx.fillRect(x + 18, ry - 24, wd - 36, 1);
      txt(r[0], x + 20, ry, 15, false, COL.sub);
      txt(r[1], c1 + 2, ry, 16, true, COL.ink, 'right');
      txt(r[2], c2, ry, 16, true, COL.ink, 'right');
    });
    // 누적 순이익
    var pm = me.totalProfit(), pa = ai.totalProfit(), gap = pm - pa;
    var by = y + 264;
    rr(x + 16, by, wd - 32, 68, 10, gap >= 0 ? COL.greenSoft : COL.orangeSoft);
    txt('순이익 누계  나 ' + man(pm) + ' · AI ' + man(pa), x + 30, by + 24, 13, false, COL.sub);
    txt(Math.abs(gap) < 1 ? '아직 똑같아요' : (gap > 0 ? '내가 ' : 'AI가 ') + won(Math.abs(gap)) + '원 앞서요', x + 30, by + 52, 20, true, gap >= 0 ? COL.green : COL.orange);
  }

  // ---------- 발주 카드 ----------
  function weatherRows(arr, n) {
    var me = S.world.me, fw = S.world.weather.forecast[arr], list = [];
    P.forEach(function (p, i) {
      var m = SD.wMult(p, fw) * SD.WEATHER[fw].traffic, q = me.orderQty(i, arr), r = me.recommend(i, arr, 'base');
      var edited = me.override[arr] && me.override[arr][i] != null;
      list.push({ i: i, m: m, q: q, r: r, edited: edited, score: (edited ? 100 : 0) + Math.abs(m - 1) * p.base });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return list.filter(function (o) { return o.edited || Math.abs(o.m - 1) > 0.15; }).slice(0, n);
  }
  function drawOrderCard() {
    var w = S.world, me = w.me, x = RX, y = 442, wd = RW, h = 198;
    card(x, y, wd, h);
    var arr = me.orderDay();
    if (arr == null) {
      txt('발주', x + 20, y + 36, 20, true);
      txt('남은 발주가 없어요. 5일째 아침이 마지막 입고예요.', x + 20, y + 70, 14, false, COL.sub);
      return;
    }
    var fw = w.weather.forecast[arr];
    txt((arr === w.day + 1 ? '내일' : '모레') + ' 아침 들어올 발주', x + 20, y + 36, 19, true);
    draw(SPR.weather(fw, 2), x + wd - 52, y + 12);
    txt('예보 ' + WNAME[fw], x + wd - 58, y + 35, 14, false, COL.sub, 'right');
    var edited = me.override[arr] ? Object.keys(me.override[arr]).length : 0;
    txt('추천대로 ' + (P.length - edited) + '품목 · 내가 고친 ' + edited + '품목', x + 20, y + 60, 13, false, COL.sub);
    var rows = weatherRows(arr, 2);
    if (!rows.length) txt('예보로 크게 달라질 품목은 없어요.', x + 20, y + 96, 14, false, COL.ink);
    rows.forEach(function (o, k) {
      var ry = y + 74 + k * 40;
      rr(x + 16, ry, wd - 32, 34, 8, COL.panel, COL.line, 1.5);
      txt(P[o.i].name, x + 28, ry + 22, 14, true);
      txt((o.m >= 1 ? '예보 ×' : '예보 ×') + (Math.round(o.m * 10) / 10), x + 200, ry + 22, 12, false, COL.sub);
      txt('추천 ' + o.r, x + wd - 82, ry + 22, 12, false, COL.sub, 'right');
      txt(o.q + '개', x + wd - 28, ry + 22, 16, true, o.edited ? COL.green : COL.ink, 'right');
    });
    button('발주서 열기', x + 16, y + h - 50, wd - 32, 38, openOrder, { fill: COL.green, color: '#FFFDF8' });
  }
  function openOrder() {
    var arr = S.world.me.orderDay();
    if (arr == null) { say('남은 발주가 없어요.', 'info'); return; }
    S.orderArr = arr; S.orderFrom = S.scene; S.scene = 'order';
    var top = weatherRows(arr, 1)[0];
    if (top) S.ocat = CAT_IDX[P[top.i].category];
  }

  // ---------- 투자 ----------
  function drawInvest() {
    var me = S.world.me, x = RX, y = 652, wd = RW, h = 200;
    card(x, y, wd, h);
    txt('투자', x + 20, y + 34, 19, true);
    txt('하루 사용료 · 언제든 들이고 뺄 수 있어요', x + 70, y + 33, 12, false, COL.sub);
    var items = [
      { key: 'kiosk', name: '키오스크', desc: '계산대 한 자리 더 · 분실 조금 늘어남', fee: C.KIOSK_FEE },
      { key: 'cctv', name: 'CCTV', desc: '내일부터 분실이 줄어요', fee: C.CCTV_FEE }
    ];
    items.forEach(function (it, k) {
      var ry = y + 52 + k * 70, on = me[it.key];
      rr(x + 16, ry, wd - 32, 60, 9, on ? COL.greenSoft : COL.panel, on ? COL.green : COL.line, 2);
      txt(it.name, x + 30, ry + 25, 16, true);
      txt(it.desc, x + 30, ry + 47, 12, false, COL.sub);
      draw(SPR.coin(1), x + wd - 200, ry + 15);
      txt(won(it.fee) + '/일', x + wd - 114, ry + 30, 13, true, COL.ink, 'right');
      button(on ? '빼기' : '들이기', x + wd - 104, ry + 13, 76, 34, function () { toggleInvest(it); },
        { size: 14, fill: on ? COL.panel : COL.yellowSoft, disabled: S.scene !== 'play' });
    });
  }
  function toggleInvest(it) {
    var me = S.world.me;
    me[it.key] = !me[it.key];
    if (me[it.key]) {
      if (it.key === 'kiosk') { me.st().fees += it.fee; say('키오스크를 들였어요. 오늘 사용료 30,000원. 손님이 스스로 계산해요(조금 느려요).', 'info'); }
      else say('CCTV를 달았어요. 내일부터 하루 15,000원, 분실이 줄어요.', 'info');
    } else say(it.name + '를 뺐어요.', 'info');
  }

  // ---------- 문자중계 ----------
  function drawTicker() {
    var y = 862;
    ctx.fillStyle = COL.panel; ctx.fillRect(0, y, W, H - y);
    ctx.fillStyle = COL.ink; ctx.fillRect(0, y, W, 2.5);
    var it = S.tick;
    if (!it) return;
    var red = /found|caught|complaint|cross/.test(it.type);
    txt(SD.fmtTime(it.t), 28, y + 26, 16, true, COL.sub);
    txt(it.text, 92, y + 26, 16, it.big, red ? COL.red : COL.ink);
    var n = S.ticker.length;
    txt('중계 ' + n + '줄', W - 28, y + 26, 13, false, COL.faint, 'right');
  }
  function drawPaused() {
    var x = OX + SW / 2 - 130, y = OY + 18;
    rr(x, y, 260, 40, 10, COL.ink);
    txt('일시정지 · Space로 계속', x + 130, y + 26, 16, true, '#FFFDF8', 'center');
  }

  // ---------- 발주서 ----------
  function drawOrderSheet() {
    var w = S.world, me = w.me, arr = S.orderArr;
    if (me.orderDay() !== arr) { arr = S.orderArr = me.orderDay(); if (arr == null) { S.scene = S.orderFrom || 'play'; return; } }
    var x = 48, y = 28, wd = W - 96, h = H - 56;
    card(x, y, wd, h);
    var fw = w.weather.forecast[arr];
    txt('발주서', x + 28, y + 46, 28, true);
    txt((arr + 1) + '일째(' + wday(arr) + ') 아침 입고 · 마감 ' + (arr === w.day + 1 ? '오늘' : '내일') + ' 오전 10시', x + 140, y + 44, 16, false, COL.sub);
    draw(SPR.weather(fw, 2), x + 520, y + 20);
    txt('그날 예보 ' + WNAME[fw], x + 560, y + 44, 16, true);
    txt('추천 수량은 최근 판매와 장부로만 계산해요. 날씨와 장부 오류는 몰라요.', x + 28, y + 74, 14, false, COL.sub);
    button('추천대로 되돌리기', x + wd - 360, y + 20, 170, 40, function () { delete me.override[arr]; }, { size: 15 });
    button('닫기', x + wd - 178, y + 20, 150, 40, closeOrder, { size: 16, fill: COL.green, color: '#FFFDF8' });
    // 줄 만들기
    var lines = [];
    CATS.forEach(function (c, ci) { lines.push({ head: ci }); BY_CAT[ci].forEach(function (p) { lines.push({ i: p.idx }); }); });
    var half = 0, bestMax = 1e9;
    lines.forEach(function (ln, k) { if (ln.head != null && k > 0) { var m = Math.max(k, lines.length - k); if (m < bestMax) { bestMax = m; half = k; } } });
    var top = y + 116, colW = (wd - 84) / 2, lh = Math.min(24, (y + h - 18 - top) / bestMax);
    [0, 1].forEach(function (col) {
      var cx = x + 28 + col * (colW + 28);
      var heads = ['상품', '장부', '매대', '어제', '추천', '발주', '예보 영향'];
      var hxs = [0, 230, 290, 350, 410, 500, colW - 4];
      heads.forEach(function (hd, k) { txt(hd, cx + hxs[k], top - 8, 12, false, COL.sub, k === 0 ? 'left' : (k === 6 ? 'right' : 'center')); });
      var part = col === 0 ? lines.slice(0, half) : lines.slice(half);
      part.forEach(function (ln, k) {
        var ly = top + k * lh;
        if (ln.head != null) {
          var cat = CATS[ln.head];
          ctx.fillStyle = '#F1EDE7'; ctx.fillRect(cx - 6, ly + 1, colW + 10, lh - 2);
          txt(cat.name, cx, ly + 16, 14, true);
          button('−20%', cx + colW - 128, ly + 1, 60, lh - 3, function () { catScale(ln.head, arr, 0.8); }, { size: 12, flat: true });
          button('+20%', cx + colW - 62, ly + 1, 60, lh - 3, function () { catScale(ln.head, arr, 1.2); }, { size: 12, flat: true });
          return;
        }
        var i = ln.i, p = P[i], v = me.inv[i];
        var q = me.orderQty(i, arr), r = me.recommend(i, arr, 'base'), ed = me.override[arr] && me.override[arr][i] != null && q !== r;
        var alive = me.shelfAlive(i);
        var yest = w.day > 0 ? (me.sales[i][w.day - 1] || 0) : '−';
        txt(p.name, cx, ly + 16, 14, ed, ed ? COL.green : COL.ink);
        txt(String(v.ledger), cx + 230, ly + 16, 14, false, COL.ink, 'center');
        txt(String(alive), cx + 290, ly + 16, 14, alive === 0, alive === 0 ? COL.red : COL.ink, 'center');
        txt(String(yest), cx + 350, ly + 16, 14, false, COL.sub, 'center');
        txt(String(r), cx + 410, ly + 16, 14, false, COL.sub, 'center');
        button('−', cx + 452, ly + 1, 24, lh - 3, function () { me.setOrder(i, arr, q - 1); }, { size: 14, flat: true });
        txt(String(q), cx + 500, ly + 16, 15, true, ed ? COL.green : COL.ink, 'center');
        button('+', cx + 524, ly + 1, 24, lh - 3, function () { me.setOrder(i, arr, q + 1); }, { size: 14, flat: true });
        var m = SD.wMult(p, fw) * SD.WEATHER[fw].traffic;
        if (Math.abs(m - 1) > 0.12) txt((m > 1 ? '많이 나감 ×' : '덜 나감 ×') + (Math.round(m * 10) / 10), cx + colW - 4, ly + 16, 12, m > 1, m > 1 ? COL.ink : COL.sub, 'right');
        if (k % 2 === 1) { ctx.fillStyle = 'rgba(52,46,50,0.03)'; ctx.fillRect(cx - 6, ly, colW + 10, lh); }
      });
    });
  }
  function catScale(ci, arr, f) {
    var me = S.world.me;
    BY_CAT[ci].forEach(function (p) {
      var q = me.orderQty(p.idx, arr);
      var n = f > 1 ? Math.max(q + 1, Math.round(q * f)) : Math.min(q - 1, Math.round(q * f));
      me.setOrder(p.idx, arr, Math.max(0, n));
    });
  }
  function closeOrder() {
    var me = S.world.me, arr = S.orderArr, n = me.override[arr] ? Object.keys(me.override[arr]).length : 0;
    S.scene = S.orderFrom === 'dayEnd' ? 'dayEnd' : 'play';
    if (n) say('발주서를 고쳤어요(' + n + '품목). 마감 전까지 다시 고칠 수 있어요.', 'info');
  }

  // ---------- 하루 끝 ----------
  function dayHighlights(d) {
    var me = S.world.me, st = me.stats[d], out = [];
    if (st.found) out.push('실사로 장부 어긋남 ' + st.found + '건을 찾아 고쳤어요(' + st.foundUnits + '개).');
    if (st.caught) out.push('검수로 안 온 물건 ' + st.caught + '줄을 잡았어요. 그만큼 돈을 안 냈어요.');
    if (st.missBilled) out.push('검수 안 한 줄 중 안 온 물건 값 ' + won(st.missBilled) + '원을 그대로 냈어요.');
    if (st.discUnits) out.push('마감 할인으로 ' + st.discUnits + '개를 팔았어요.');
    if (st.wasteUnits) out.push('문 닫고 폐기 ' + st.wasteUnits + '개(원가 ' + won(st.waste) + '원).');
    if (st.crossOut) out.push('못 사고 길 건너로 간 손님 ' + st.crossOut + '명, 건너온 손님 ' + st.crossIn + '명.');
    if (st.lostQueue) out.push('줄이 길어 그냥 나간 손님 ' + st.lostQueue + '명.');
    if (!out.length) out.push('조용한 하루였어요.');
    return out.slice(0, 5);
  }
  function drawDayEnd() {
    var w = S.world, me = w.me, ai = w.ai, d = w.day;
    var wd = 760, h = 620, x = W / 2 - wd / 2, y = H / 2 - h / 2;
    card(x, y, wd, h);
    txt((d + 1) + '일째(' + wday(d) + ') 마감', x + 32, y + 52, 28, true);
    draw(SPR.weather(w.weather.actual[d], 2), x + wd - 70, y + 22);
    var a = me.stats[d], b = ai.stats[d];
    var c1 = x + wd - 240, c2 = x + wd - 40;
    txt('나', c1, y + 100, 16, true, COL.green, 'right');
    txt('길 건너 AI', c2, y + 100, 16, true, COL.orange, 'right');
    var rows = [
      ['오늘 순이익', man(me.profit(d)), man(ai.profit(d))],
      ['매출', won(a.sales), won(b.sales)],
      ['결품', a.stockouts + '건 · ' + pct(soRate(me, d)), b.stockouts + '건 · ' + pct(soRate(ai, d))],
      ['폐기', won(a.waste), won(b.waste)],
      ['떠난 손님', a.lost + '명', b.lost + '명']
    ];
    rows.forEach(function (r, k) {
      var ry = y + 140 + k * 36;
      ctx.fillStyle = COL.line; ctx.fillRect(x + 30, ry - 24, wd - 60, 1);
      txt(r[0], x + 32, ry, 16, false, COL.sub);
      txt(r[1], c1, ry, 18, true, COL.ink, 'right');
      txt(r[2], c2, ry, 18, true, COL.ink, 'right');
    });
    txt('오늘 있었던 일', x + 32, y + 350, 17, true);
    dayHighlights(d).forEach(function (s, k) { txt('· ' + s, x + 32, y + 380 + k * 26, 15, false); });
    var nd = d + 1;
    var fw = w.weather.forecast[nd];
    rr(x + 24, y + h - 120, wd - 48, 44, 9, '#F1EDE7');
    draw(SPR.weather(fw, 2), x + 36, y + h - 114);
    txt('내일(' + wday(nd) + ') 예보 ' + WNAME[fw] + ' · 내일 아침 ' + (me.orders[nd] ? me.orders[nd].reduce(function (s, q) { return s + q; }, 0) : 0) + '개 입고 예정', x + 80, y + h - 92, 15, false);
    button('발주서 보기', x + 24, y + h - 64, 220, 46, openOrder, { size: 17 });
    button((nd + 1) + '일째 시작', x + wd - 284, y + h - 64, 260, 46, nextDay, { fill: COL.green, color: '#FFFDF8', size: 18 });
  }

  // ---------- 결과 ----------
  function worstSku() {
    var me = S.world.me, best = 0, bi = -1;
    P.forEach(function (p, i) {
      var s = 0; me.track.forEach(function (t) { var r = t.inv[i]; if (r[0] > r[2] && r[1] === 0) s += r[0] - r[2] + 1; });
      if (s > best) { best = s; bi = i; }
    });
    if (bi < 0) { var mx = -1; P.forEach(function (p, i) { var so = 0; me.track.forEach(function (t) { if (t.inv[i][1] === 0) so++; }); if (so > mx) { mx = so; bi = i; } }); }
    return bi;
  }
  function finishGame() {
    var w = S.world, me = w.me, ai = w.ai;
    var r = { me: me.totalProfit(), ai: ai.totalProfit() };
    var sku = worstSku(), p = P[sku];
    var hrs = 0, maxL = 0, foundEv = null;
    me.track.forEach(function (t) { var x = t.inv[sku]; if (x[0] > x[2] && x[1] === 0) { hrs += 0.5; maxL = Math.max(maxL, x[0]); } });
    me.events.forEach(function (e) { if (e.type === 'found' && e.sku === sku && !foundEv) foundEv = e; });
    var lines = [];
    lines.push(p.name + ': 장부엔 ' + maxL + '개, 매대는 빈 채로 ' + hrs + '시간. ' + (foundEv ? (foundEv.day + 1) + '일째 ' + SD.fmtTime(foundEv.t) + ' 실사로 찾았어요.' : '끝까지 못 찾았어요. 그동안 추천 발주가 거의 안 나왔어요.'));
    var soMe = soRate(me), soAi = soRate(ai);
    var catSO = {}; me.stats.forEach(function (s) { if (s.catSO) for (var k in s.catSO) catSO[k] = (catSO[k] || 0) + s.catSO[k]; });
    var topCat = Object.keys(catSO).sort(function (a, b) { return catSO[b] - catSO[a]; })[0];
    lines.push('결품률 나 ' + pct(soMe) + ' · AI ' + pct(soAi) + '. 가장 많이 빈 곳은 ' + (topCat ? catName(topCat) : '없음') + '.');
    var leaks = [
      ['폐기', sumStat(me, 'waste'), '유통기한이 지나 버린 상품'],
      ['안 온 물건 값', sumStat(me, 'missBilled'), '검수를 안 한 날 청구서대로 낸 돈'],
      ['분실', sumStat(me, 'shrink'), '어느새 사라진 상품']
    ].sort(function (a, b) { return b[1] - a[1]; });
    lines.push('가장 많이 샌 돈: ' + leaks[0][0] + ' ' + won(leaks[0][1]) + '원(' + leaks[0][2] + ').');
    var field;
    if (hrs >= 6 && !foundEv) field = '현장에서는 장부엔 있는데 매대가 빈 품목을 따로 뽑아 실사부터 합니다. 자동 발주는 장부를 믿기 때문이에요.';
    else if (leaks[0][0] === '안 온 물건 값') field = '현장에서는 입고 때 수량을 확인하고, 안 온 건 그 자리에서 청구에서 뺍니다.';
    else if (leaks[0][0] === '폐기') field = '현장에서는 유통기한이 다가오는 상품을 저녁에 할인해 팔고, 진열할 때 오래된 걸 앞으로 둡니다.';
    else field = '현장에서는 비 예보가 나오면 전날 발주에 우산·컵라면을 미리 늘립니다. 오늘 비가 와도 오늘 발주는 내일 들어오니까요.';
    var grid = w.weather.actual.map(function (k) { return { sun: '☀️', cloud: '☁️', rain: '🌧️', heat: '🔥', cold: '🥶' }[k]; }).join('');
    var res = me.stats.map(function (s, d) { return me.profit(d) >= ai.profit(d) ? '🟩' : '🟧'; }).join('');
    var found = sumStat(me, 'found');
    var share = 'STORE DUEL ' + S.seed + ' · 주거지 · 경력 점장\n' + grid + '\n' + res + '\n결품률 ' + pct(soMe) + ' · 실사로 찾은 어긋남 ' + found + '건\n나 ' + man(r.me) + ' vs AI ' + man(r.ai) + (r.me > r.ai ? ' 승' : ' 패');
    saveRecord(r);
    S.resultCache = { r: r, sku: sku, lines: lines, field: field, share: share };
  }
  function drawResult() {
    var w = S.world, R = S.resultCache; if (!R) { finishGame(); R = S.resultCache; }
    var x = 48, y = 28, wd = W - 96, h = H - 56;
    card(x, y, wd, h);
    var winp = R.r.me > R.r.ai;
    draw(SPR.trophy(4), x + 32, y + 30);
    txt(winp ? '이겼어요!' : '이번엔 AI가 더 남겼어요', x + 112, y + 70, 34, true, winp ? COL.green : COL.orange);
    txt('5일 순이익', x + 112, y + 102, 15, false, COL.sub);
    txt('나 ' + won(R.r.me) + '원', x + 32, y + 168, 26, true, COL.green);
    txt('길 건너 AI ' + won(R.r.ai) + '원', x + 32, y + 206, 20, true, COL.orange);
    // 공유
    var sx = x + 32, sy = y + 250, sw2 = 440;
    rr(sx, sy, sw2, 180, 10, '#F1EDE7');
    var sl = R.share.split('\n');
    txt(sl[0], sx + 16, sy + 30, 14, false, COL.sub);
    w.weather.actual.forEach(function (k, d) {
      draw(SPR.weather(k, 2), sx + 16 + d * 40, sy + 42);
      var mine = w.me.profit(d) >= w.ai.profit(d);
      rr(sx + 18 + d * 40, sy + 80, 28, 28, 5, mine ? COL.green : COL.orange);
    });
    txt('초록 = 내가 더 남긴 날', sx + 230, sy + 100, 12, false, COL.sub);
    txt(sl[3], sx + 16, sy + 136, 16, false);
    txt(sl[4], sx + 16, sy + 160, 17, true);
    button(S.copied > S.realT ? '복사했어요' : '결과 복사', sx, sy + 196, 210, 44, copyShare, { size: 16 });
    button('다시 하기', sx + 230, sy + 196, 210, 44, function () { startPlay(); }, { fill: COL.green, color: '#FFFDF8', size: 16 });
    var rec = S.records[S.seed];
    if (rec) txt('오늘 시드 ' + rec.plays + '판째 · 내 최고 ' + won(rec.best) + '원', sx, sy + 272, 13, false, COL.sub);
    // 그래프
    drawGraph(x + 520, y + 30, wd - 552, 380, R.sku);
    // 복기
    var bx = x + 520, by = y + 432;
    txt('복기', bx, by + 22, 19, true);
    R.lines.forEach(function (l, k) {
      wrap(l, wd - 560, 15, false).forEach(function (s, j) { txt((j ? '   ' : (k + 1) + '. ') + s, bx, by + 56 + k * 54 + j * 22, 15, false); });
    });
    rr(bx - 8, by + 222, wd - 536, 70, 9, COL.yellowSoft);
    wrap(R.field, wd - 572, 15, true).forEach(function (s, j) { txt(s, bx + 8, by + 250 + j * 24, 15, true); });
  }
  function drawGraph(x, y, wd, h, sku) {
    var me = S.world.me, p = P[sku];
    rr(x, y, wd, h, 10, COL.panel, COL.line, 2);
    txt('장부 vs 매대 · ' + p.name, x + 18, y + 30, 17, true);
    var top = MOB ? 84 : 54, gx = x + 50, gy = y + top, gw = wd - 74, gh = h - top - 42;
    var lgx = MOB ? x + 18 : x + wd - 420, ly = MOB ? y + 30 : y, ls = MOB ? 15 : 13;
    rr(lgx, ly + 22, 14, 4, 2, COL.ink); txt('장부', lgx + 20, ly + 29, ls, false);
    rr(lgx + 64, ly + 22, 14, 4, 2, COL.green); txt('매대', lgx + 84, ly + 29, ls, false);
    rr(lgx + 130, ly + 18, 14, 12, 2, 'rgba(217,71,79,0.30)'); txt('장부엔 있는데 매대가 빈 시간', lgx + 150, ly + 29, ls, false, COL.red);
    var tr = me.track, maxV = 4;
    tr.forEach(function (t) { maxV = Math.max(maxV, t.inv[sku][0], t.inv[sku][1]); });
    function X(t) { return gx + (t.day * C.DAY_MIN + (t.t - C.OPEN)) / (C.DAYS * C.DAY_MIN) * gw; }
    function Y(v) { return gy + gh - v / maxV * gh; }
    for (var d = 0; d <= C.DAYS; d++) {
      var lx = gx + d / C.DAYS * gw;
      ctx.fillStyle = COL.line; ctx.fillRect(lx, gy, 1, gh);
      if (d < C.DAYS) txt((d + 1) + '일', lx + gw / C.DAYS / 2, gy + gh + 22, MOB ? 15 : 13, false, COL.sub, 'center');
    }
    txt(String(maxV), gx - 10, gy + 6, 12, false, COL.sub, 'right');
    txt('0', gx - 10, gy + gh + 4, 12, false, COL.sub, 'right');
    // 어긋난 구간
    for (var k = 0; k < tr.length - 1; k++) {
      var a = tr[k], b = tr[k + 1]; if (b.day !== a.day) continue;
      var ia = a.inv[sku];
      if (ia[0] > ia[2]) {
        ctx.fillStyle = ia[1] === 0 ? 'rgba(217,71,79,0.30)' : 'rgba(217,71,79,0.10)';
        ctx.fillRect(X(a), gy, X(b) - X(a) + 0.5, gh);
      }
    }
    function line(idx, color, wdt) {
      ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.beginPath();
      var prev = null;
      tr.forEach(function (t) {
        var px = X(t), py = Y(t.inv[sku][idx]);
        if (!prev || prev.day !== t.day) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        prev = t;
      });
      ctx.stroke();
    }
    line(0, COL.ink, 3); line(1, COL.green, 3);
  }
  function copyShare() {
    var t = S.resultCache.share;
    try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) { }
    S.copied = S.realT + 2;
  }

  // ---------- 시작 화면 ----------
  function drawStart() {
    S.seed = S.seed || todaySeed();
    var wth = SD.World.prototype && makeForecast();
    var x = W / 2 - 520, y = 70, wd = 1040, h = 760;
    card(x, y, wd, h);
    rr(x + 40, y + 40, 260, 64, 12, COL.ink);
    txt('STORE DUEL', x + 62, y + 84, 32, true, '#FFFDF8');
    txt('편의점 점장 5일', x + 320, y + 82, 26, true);
    txt('오늘의 매장 · ' + S.seed + ' · 주거지 상권', x + 40, y + 150, 17, false, COL.sub);
    // 5일 예보
    txt('5일 예보', x + 40, y + 196, 17, true);
    wth.forEach(function (k, d) {
      var cx = x + 40 + d * 118;
      rr(cx, y + 212, 106, 112, 10, COL.panel, COL.line, 2);
      txt((d + 1) + '일 · ' + DOW[(S.startDow + d) % 7], cx + 53, y + 238, 14, false, COL.sub, 'center');
      draw(SPR.weather(k, 3), cx + 29, y + 248);
      txt(WNAME[k], cx + 53, y + 314, 15, true, COL.ink, 'center');
    });
    txt('예보는 가끔 빗나가요.', x + 40, y + 348, 13, false, COL.sub);
    // 하는 법
    txt('하는 법', x + 40, y + 400, 17, true);
    var how = [
      '직원을 끌어다 계산·진열·휴식에 놓아요. 일하면 기력이 줄어요.',
      '오전 10시까지 발주서를 고치면 다음 날 아침에 들어와요. 추천 수량은 날씨를 몰라요.',
      '입고 차·유통기한 알림이 뜨면 검수를 보내거나 마감 할인을 정해요. 빈 매대를 누르면 실사해요.'
    ];
    how.forEach(function (s, k) {
      rr(x + 40, y + 418 + k * 52, 34, 34, 8, COL.greenSoft, COL.green, 2);
      txt(String(k + 1), x + 57, y + 442 + k * 52, 17, true, COL.green, 'center');
      txt(s, x + 90, y + 441 + k * 52, 16, false);
    });
    // 상대
    var ax = x + 660;
    rr(ax, y + 196, 340, 160, 12, COL.orangeSoft, COL.orange, 2);
    draw(SPR.bot(2, Math.floor(S.realT * 2) % 2, 4), ax + 20, y + 216);
    txt('길 건너 AI 점장', ax + 104, y + 236, 18, true, COL.orange);
    txt('경력 점장 · Lv2', ax + 104, y + 262, 15, true);
    txt('같은 날씨, 같은 손님, 같은 돈.', ax + 104, y + 292, 14, false, COL.sub);
    txt('5일 순이익으로 겨뤄요. 화면엔 숫자로만.', ax + 104, y + 316, 14, false, COL.sub);
    // 내 가게
    rr(ax, y + 370, 340, 70, 12, COL.greenSoft, COL.green, 2);
    ctx.save(); ctx.beginPath(); ctx.rect(ax + 16, y + 380, 48, 52); ctx.clip(); draw(SPR.char('mgr', 0, 0, 3), ax + 16, y + 378); ctx.restore();
    txt('내 가게 · 점장 + 알바 1명', ax + 76, y + 404, 16, true, COL.green);
    txt('하루 90초 · 일시정지와 2배속', ax + 76, y + 428, 13, false, COL.sub);
    var rec = S.records[S.seed];
    txt(rec ? '오늘 기록: ' + rec.plays + '판 · 최고 ' + won(rec.best) + '원' : '오늘 첫 판이에요.', x + 40, y + h - 46, 15, false, COL.sub);
    button('시작', x + wd - 300, y + h - 96, 260, 60, startPlay, { fill: COL.green, color: '#FFFDF8', size: 22 });
  }
  function makeForecast() {
    if (!S.fc || S.fc.seed !== S.seed) {
      var dt = new Date(S.seed + 'T00:00:00');
      S.startDow = isNaN(dt.getDay()) ? 1 : dt.getDay();
      var tmp = new SD.World(S.seed, { startDow: S.startDow });
      S.fc = { seed: S.seed, list: tmp.weather.forecast.slice() };
    }
    return S.fc.list;
  }


  // =====================================================================
  // 휴대폰 가로 배치 (960×440). 매장을 가장 크게, 나머지는 오른쪽 탭으로.
  // 글씨는 16 이상(휴대폰에서 14px쯤), 누르는 곳은 50 이상(44px쯤).
  // =====================================================================
  function fitTxt(s, x, y, maxW, size, bold, color, align, minSize) {
    var sz = size, mn = minSize || 14;
    while (sz > mn && tw(s, sz, bold) > maxW) sz--;
    if (tw(s, sz, bold) > maxW) { while (s.length > 1 && tw(s + '…', sz, bold) > maxW) s = s.slice(0, -1); s += '…'; }
    txt(s, x, y, sz, bold, color, align);
  }
  function renderMob() {
    ctx.fillStyle = COL.bg; ctx.fillRect(-offX / scale - 2, -offY / scale - 2, CW / scale + 4, CH / scale + 4);
    if (PORTRAIT) { drawRotate(); return; }
    if (S.scene === 'start') { mStart(); return; }
    mTop(); mStore(); mHint(); mPanel(); mTicker();
    if (S.drag && S.drag.moved) drawDragGhost();
    if (S.scene === 'order') { S.hits = []; dim(); mOrder(); }
    else if (S.scene === 'dayEnd') { S.hits = []; dim(); mDayEnd(); }
    else if (S.scene === 'result') { S.hits = []; dim(); mResult(); }
    else if (S.speed === 0) mPaused();
  }
  function drawRotate() {
    var cx = W / 2;
    rr(cx - 95, 60, 190, 46, 10, COL.ink);
    txt('STORE DUEL', cx, 91, 22, true, '#FFFDF8', 'center');
    // 세로 폰 → 가로 폰
    rr(cx - 120, 220, 84, 140, 14, COL.panel, COL.faint, 3);
    rr(cx - 10, 268, 140, 84, 14, COL.greenSoft, COL.green, 4);
    ctx.fillStyle = COL.green; ctx.fillRect(cx + 110, 302, 6, 16);
    ctx.strokeStyle = COL.ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx - 20, 240, 44, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
    var ax = cx - 20 + 44 * Math.cos(Math.PI * 1.75), ay = 240 + 44 * Math.sin(Math.PI * 1.75);
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.moveTo(ax + 10, ay + 4); ctx.lineTo(ax - 8, ay - 6); ctx.lineTo(ax - 2, ay + 14); ctx.closePath(); ctx.fill();
    txt('가로로 돌려 주세요', cx, 450, 30, true, COL.ink, 'center');
    txt('STORE DUEL은 가로 화면에서 해요.', cx, 492, 18, false, COL.sub, 'center');
    txt('돌리는 동안 게임 시간은 멈춰 있어요.', cx, 522, 18, false, COL.sub, 'center');
  }
  function mTop() {
    var w = S.world, y = 6, h = 48, today = w.weather.actual[w.day];
    card(8, y, 178, h);
    txt((w.day + 1) + '일째 · ' + wday(w.day), 20, y + 31, 16, true);
    txt(SD.fmtTime(w.t), 174, y + 32, 22, true, COL.ink, 'right');
    card(192, y, 104, h);
    draw(SPR.weather(today, 2), 200, y + 8);
    txt(WNAME[today], 240, y + 31, 16, true);
    [['❚❚', 0], ['1x', 1], ['2x', 2]].forEach(function (b, k) {
      var on = S.speed === b[1];
      button(b[0], 302 + k * 58, y, 52, h, function () { setSpeed(b[1]); },
        { fill: on ? COL.green : COL.panel, color: on ? '#FFFDF8' : COL.ink, size: b[1] === 0 ? 16 : 18 });
    });
    var ox = 478, ow = 196;
    card(ox, y, ow, h);
    var arr = w.me.orderDay(), left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null;
    var red = left != null && left < 60;
    fitTxt(arr == null ? '남은 발주 없음' : left != null ? '발주 마감 ' + fmtDur(left) : '오늘 발주는 마감', ox + 12, y + 26, ow - 24, 16, true, red ? COL.red : COL.ink);
    var frac = left != null ? 1 - left / (C.CUTOFF - C.OPEN) : 1;
    rr(ox + 12, y + 34, ow - 24, 7, 3.5, '#ECE7E0');
    rr(ox + 12, y + 34, Math.max(8, (ow - 24) * frac), 7, 3.5, red ? COL.red : COL.fixture);
    var cash = C.START_CASH + w.me.totalProfit();
    rr(680, y, 272, h, 12, COL.yellowSoft, COL.ink, 2.5);
    draw(SPR.coin(2), 692, y + 12);
    txt('현금', 728, y + 30, 16, false, COL.sub);
    txt('₩' + won(cash), 940, y + 33, 22, true, COL.ink, 'right');
  }
  function mStore() {
    var k = MK, dx = MSX - (OX - 6) * k, dy = MSY - (OY - 14) * k;
    ctx.save(); ctx.translate(dx, dy); ctx.scale(k, k);
    ctx.beginPath(); ctx.rect(OX - 6, OY - 14, SW + 12, SH + 20); ctx.clip();
    XF = { k: k, dx: dx, dy: dy }; FS = 1.9;
    try { drawStore(); } finally { ctx.restore(); XF = null; FS = 1; }
    if (S.banner && S.realT < S.banner.until) {
      var a = Math.min(1, (S.banner.until - S.realT) / 0.4);
      ctx.globalAlpha = a;
      var bw = 300, bx = MSX + 280 - bw / 2, by = MSY + 96;
      card(bx, by, bw, 96);
      draw(SPR.weather(S.banner.kind, 3), bx + 18, by + 24);
      txt(S.banner.text, bx + 84, by + 46, 26, true);
      txt('날씨 ' + S.banner.sub, bx + 84, by + 76, 17, false, COL.sub);
      ctx.globalAlpha = 1;
    }
  }
  function mPaused() {
    var x = MSX + 280 - 140, y = MSY + 10;
    rr(x, y, 280, 42, 10, COL.ink);
    txt('일시정지 · 1x를 누르면 계속', x + 140, y + 27, 16, true, '#FFFDF8', 'center');
  }
  function mHint() {
    var w = S.world, x = 8, y = 350, wd = 562, h = 46;
    var al = alertInfo();
    if (al) { drawAlert(al, x, y - 2, wd, h + 4, 16, al.btns.length > 1 ? 136 : 150, 42); return; }
    card(x, y, wd, h);
    var today = w.weather.actual[w.day];
    draw(SPR.weather(today, 2), x + 8, y + 7);
    var line = S.hint || WTIP[today], size = 16, ls = wrap(line, wd - 60, size, false);
    while (ls.length > 2 && size > 14) { size--; ls = wrap(line, wd - 60, size, false); }
    if (ls.length === 1) txt(ls[0], x + 48, y + 29, size, false);
    else { txt(ls[0], x + 48, y + 20, size, false); fitTxt(ls.slice(1).join(' '), x + 48, y + 39, wd - 60, size, false, COL.ink, 'left', size); }
  }
  function mTicker() {
    var y = 402;
    ctx.fillStyle = COL.panel; ctx.fillRect(-offX / scale - 2, y, CW / scale + 4, H - y);
    ctx.fillStyle = COL.ink; ctx.fillRect(-offX / scale - 2, y, CW / scale + 4, 2.5);
    var it = S.tick;
    if (!it) return;
    var red = /found|caught|complaint|cross/.test(it.type);
    txt(SD.fmtTime(it.t), 12, y + 27, 16, true, COL.sub);
    fitTxt(it.text, 72, y + 27, W - 84, 16, it.big, red ? COL.red : COL.ink);
  }
  var MTABS = [['staff', '직원'], ['score', '성적'], ['order', '발주'], ['invest', '투자']];
  function mPanel() {
    var x = MRX, y = 60, wd = MRW, h = 336;
    if (S.sel || (S.drag && S.drag.moved)) S.tab = 'staff';
    card(x, y, wd, h);
    var w = S.world, left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null, tbw = (wd - 16 - 18) / 4;
    MTABS.forEach(function (t, k) {
      var on = S.tab === t[0], bx = x + 8 + k * (tbw + 6);
      button(t[1], bx, y + 8, tbw, 46, function () { S.tab = t[0]; },
        { fill: on ? COL.ink : COL.panel, color: on ? '#FFFDF8' : COL.ink, stroke: on ? COL.ink : COL.line, size: 17, flat: true });
      if (t[0] === 'order' && left != null && left < 60 && w.me.orderDay() != null) { ctx.fillStyle = COL.red; ctx.beginPath(); ctx.arc(bx + tbw - 10, y + 18, 6, 0, Math.PI * 2); ctx.fill(); }
    });
    var cy = y + 62;
    if (S.tab === 'staff') mStaff(x, cy, wd, y + h - cy);
    else if (S.tab === 'score') mScore(x, cy, wd, y + h - cy);
    else if (S.tab === 'order') mOrderCard(x, cy, wd, y + h - cy);
    else mInvest(x, cy, wd, y + h - cy);
  }
  function mStaff(x, y, wd, h) {
    var me = S.world.me, sw = (wd - 24 - 8) / 2, sh = 62;
    taskRects = {};
    TASKS.forEach(function (tk, k) {
      var sx = x + 12 + (k % 2) * (sw + 8), sy = y + Math.floor(k / 2) * (sh + 8);
      var people = me.staff.filter(function (s) { return s.task === tk.id && s.state !== 'leaving'; });
      var target = (S.sel || (S.drag && S.drag.moved)) && over(sx, sy, sw, sh);
      rr(sx, sy, sw, sh, 9, target ? COL.greenSoft : (S.sel ? '#FBF8F2' : COL.panel), target || S.sel ? COL.green : COL.ink, 2);
      txt(tk.name, sx + 12, sy + 26, 18, true);
      fitTxt(taskLine(tk.id, people), sx + 12, sy + 50, sw - 20, 15, false, COL.sub);
      people.forEach(function (s, j) {
        var hx = sx + sw - 34 - j * 30, hy = sy + 4;
        if (S.sel === s) rr(hx - 2, hy - 2, 32, 42, 6, COL.greenSoft, COL.green, 2);
        ctx.save(); ctx.beginPath(); ctx.rect(hx, hy, 28, 30); ctx.clip();
        if (s.errand) ctx.globalAlpha = 0.4;
        draw(SPR.char(staffKind(s), 0, 0, 2), hx - 2, hy - 2);
        ctx.globalAlpha = 1;
        ctx.restore();
        energyBar(s, hx + 1, hy + 32, 26, 4);
        hit(hx - 2, hy - 4, 32, 44, null, { staff: s });
      });
      taskRects[tk.id == null ? 'idle' : tk.id] = { x: sx, y: sy, w: sw, h: sh, task: tk.id };
      hit(sx, sy, sw, sh, function () { if (S.sel) assignSel(tk.id); }, { task: tk.id, isTask: true });
    });
    var temps = me.staff.filter(function (s) { return s.kind === 'temp'; }).length;
    var by = y + 2 * (sh + 8) + 2;
    if (S.sel) {
      rr(x + 12, by, wd - 24, 50, 10, COL.greenSoft);
      txt('일할 칸을 누르세요', x + wd / 2, by + 32, 17, true, COL.green, 'center');
    } else button('단기 알바 부르기 · 41,280원', x + 12, by, wd - 24, 50, function () {
      var s = me.hireTemp();
      if (s) { S.sel = s; say('단기 알바가 왔어요. 일할 칸을 눌러 주세요.', 'info'); }
    }, { fill: COL.yellowSoft, size: 17, disabled: temps >= C.TEMP_MAX || S.scene !== 'play' });
  }
  function mScore(x, y, wd, h) {
    var w = S.world, me = w.me, ai = w.ai, d = w.day;
    var c1 = x + wd - 132, c2 = x + wd - 16;
    txt('오늘 성적', x + 16, y + 20, 18, true);
    txt('나', c1, y + 20, 17, true, COL.green, 'right');
    txt('AI', c2, y + 20, 17, true, COL.orange, 'right');
    var a = me.stats[d], b = ai.stats[d];
    var rows = [
      ['매출', won(a.sales), won(b.sales)],
      ['결품', a.stockouts + '건 ' + pct(soRate(me, d)), b.stockouts + '건 ' + pct(soRate(ai, d))],
      ['폐기', won(a.waste), won(b.waste)],
      ['떠난 손님', a.lost + '명', b.lost + '명'],
      ['넘어온 손님', a.crossIn + '명', b.crossIn + '명']
    ];
    rows.forEach(function (r, k) {
      var ry = y + 52 + k * 32;
      ctx.fillStyle = COL.line; ctx.fillRect(x + 14, ry - 22, wd - 28, 1);
      txt(r[0], x + 16, ry, 16, false, COL.sub);
      txt(r[1], c1, ry, 17, true, COL.ink, 'right');
      txt(r[2], c2, ry, 17, true, COL.ink, 'right');
    });
    var pm = me.totalProfit(), pa = ai.totalProfit(), gap = pm - pa, by = y + h - 70;
    rr(x + 12, by, wd - 24, 62, 10, gap >= 0 ? COL.greenSoft : COL.orangeSoft);
    fitTxt('순이익 누계 · 나 ' + man(pm) + ' · AI ' + man(pa), x + 24, by + 23, wd - 48, 15, false, COL.sub);
    fitTxt(Math.abs(gap) < 1 ? '아직 똑같아요' : (gap > 0 ? '내가 ' : 'AI가 ') + won(Math.abs(gap)) + '원 앞서요', x + 24, by + 50, wd - 48, 19, true, gap >= 0 ? COL.green : COL.orange);
  }
  function mOrderCard(x, y, wd, h) {
    var w = S.world, me = w.me, arr = me.orderDay();
    if (arr == null) {
      txt('발주', x + 16, y + 24, 18, true);
      wrap('남은 발주가 없어요. 5일째 아침이 마지막 입고예요.', wd - 32, 16, false).forEach(function (l, k) { txt(l, x + 16, y + 56 + k * 24, 16, false, COL.sub); });
      return;
    }
    var fw = w.weather.forecast[arr];
    txt((arr === w.day + 1 ? '내일' : '모레') + ' 아침 들어올 발주', x + 16, y + 24, 18, true);
    draw(SPR.weather(fw, 2), x + wd - 46, y);
    txt('예보 ' + WNAME[fw], x + wd - 52, y + 23, 15, false, COL.sub, 'right');
    var edited = me.override[arr] ? Object.keys(me.override[arr]).length : 0;
    txt('추천대로 ' + (P.length - edited) + '품목 · 고친 ' + edited + '품목', x + 16, y + 52, 15, false, COL.sub);
    var rows = weatherRows(arr, 2);
    if (!rows.length) txt('예보로 크게 달라질 품목은 없어요.', x + 16, y + 92, 16, false);
    rows.forEach(function (o, k) {
      var ry = y + 64 + k * 46;
      rr(x + 12, ry, wd - 24, 40, 8, COL.panel, COL.line, 1.5);
      fitTxt(P[o.i].name, x + 24, ry + 26, 150, 16, true);
      txt('예보 ×' + (Math.round(o.m * 10) / 10), x + 186, ry + 26, 15, false, COL.sub);
      txt(o.q + '개', x + wd - 24, ry + 27, 18, true, o.edited ? COL.green : COL.ink, 'right');
    });
    button('발주서 열기', x + 12, y + h - 62, wd - 24, 52, openOrder, { fill: COL.green, color: '#FFFDF8', size: 19 });
  }
  function mInvest(x, y, wd, h) {
    var me = S.world.me;
    var items = [
      { key: 'kiosk', name: '키오스크', desc: '계산대 한 자리 더 · 분실 조금 늘어남', fee: C.KIOSK_FEE },
      { key: 'cctv', name: 'CCTV', desc: '내일부터 분실이 줄어요', fee: C.CCTV_FEE }
    ];
    items.forEach(function (it, k) {
      var ry = y + k * 108, on = me[it.key];
      rr(x + 12, ry, wd - 24, 100, 10, on ? COL.greenSoft : COL.panel, on ? COL.green : COL.line, 2);
      txt(it.name, x + 26, ry + 30, 18, true);
      txt(won(it.fee) + '원/일', x + 26 + tw(it.name, 18, true) + 12, ry + 30, 16, true, COL.sub);
      wrap(it.desc, wd - 160, 15, false).slice(0, 2).forEach(function (l, j) { txt(l, x + 26, ry + 58 + j * 21, 15, false, COL.sub); });
      button(on ? '빼기' : '들이기', x + wd - 120, ry + 26, 96, 52, function () { toggleInvest(it); },
        { size: 17, fill: on ? COL.panel : COL.yellowSoft, disabled: S.scene !== 'play' });
    });
    txt('하루 사용료 · 언제든 들이고 뺄 수 있어요', x + 16, y + h - 12, 15, false, COL.sub);
  }
  // ---- 휴대폰 발주서: 왼쪽 카테고리, 오른쪽 그 줄 상품 ----
  function shortCat(n) { return n.split('·').slice(0, 2).join('·'); }
  function mOrder() {
    var w = S.world, me = w.me, arr = S.orderArr;
    if (me.orderDay() !== arr) { arr = S.orderArr = me.orderDay(); if (arr == null) { S.scene = S.orderFrom || 'play'; return; } }
    card(8, 8, W - 16, H - 16);
    var fw = w.weather.forecast[arr];
    txt('발주서', 24, 44, 24, true);
    fitTxt((arr + 1) + '일째(' + wday(arr) + ') 아침 입고 · 마감 ' + (arr === w.day + 1 ? '오늘' : '내일') + ' 10시', 110, 42, 330, 16, false, COL.sub);
    draw(SPR.weather(fw, 2), 446, 18);
    txt('예보 ' + WNAME[fw], 484, 42, 17, true);
    button('추천대로 되돌리기', 586, 16, 180, 50, function () { delete me.override[arr]; }, { size: 16 });
    button('닫기', 776, 16, 160, 50, closeOrder, { size: 18, fill: COL.green, color: '#FFFDF8' });
    // 카테고리 2열 × 5줄
    var gw = 140, gh = 52, ci0 = S.ocat || 0;
    CATS.forEach(function (c, ci) {
      var gx = 20 + (ci % 2) * (gw + 6), gy = 76 + Math.floor(ci / 2) * (gh + 6), on = ci === ci0;
      var ed = 0; BY_CAT[ci].forEach(function (p) { var q = me.orderQty(p.idx, arr); if (me.override[arr] && me.override[arr][p.idx] != null && q !== me.recommend(p.idx, arr, 'base')) ed++; });
      rr(gx, gy, gw, gh, 9, on ? COL.ink : COL.panel, on ? COL.ink : COL.line, 2);
      fitTxt(shortCat(c.name), gx + 10, gy + 24, gw - 20, 16, true, on ? '#FFFDF8' : COL.ink, 'left', 13);
      txt(BY_CAT[ci].length + '품목' + (ed ? ' · 고침 ' + ed : ''), gx + 10, gy + 44, 14, false, on ? '#E8E2DA' : (ed ? COL.green : COL.sub));
      hit(gx, gy, gw, gh, function () { S.ocat = ci; });
    });
    // 오른쪽: 고른 카테고리
    var rx = 318, rw = W - 16 - rx, list = BY_CAT[ci0];
    txt(CATS[ci0].name, rx, 96, 19, true);
    button('줄 −20%', rx + rw - 212, 70, 100, 48, function () { catScale(ci0, arr, 0.8); }, { size: 16, flat: true });
    button('줄 +20%', rx + rw - 104, 70, 100, 48, function () { catScale(ci0, arr, 1.2); }, { size: 16, flat: true });
    var cols = { name: rx, led: rx + 206, shelf: rx + 256, rec: rx + 306, minus: rx + 338, qty: rx + 420, plus: rx + 446, fc: rx + rw };
    var hy = 140;
    txt('상품', cols.name, hy, 14, false, COL.sub);
    txt('장부', cols.led, hy, 14, false, COL.sub, 'center');
    txt('매대', cols.shelf, hy, 14, false, COL.sub, 'center');
    txt('추천', cols.rec, hy, 14, false, COL.sub, 'center');
    txt('발주', cols.qty, hy, 14, false, COL.sub, 'center');
    txt('예보', cols.fc, hy, 14, false, COL.sub, 'right');
    var top = 148, lh = Math.min(54, Math.floor((H - 18 - top) / list.length));
    list.forEach(function (p, k) {
      var i = p.idx, v = me.inv[i], ly = top + k * lh, mid = ly + lh / 2 + 6;
      var q = me.orderQty(i, arr), r = me.recommend(i, arr, 'base'), ed = me.override[arr] && me.override[arr][i] != null && q !== r;
      var alive = me.shelfAlive(i);
      if (k % 2 === 0) { ctx.fillStyle = 'rgba(52,46,50,0.035)'; ctx.fillRect(rx - 8, ly, rw + 12, lh); }
      fitTxt(p.name, cols.name, mid, 180, 16, ed, ed ? COL.green : COL.ink, 'left', 13);
      txt(String(v.ledger), cols.led, mid, 16, false, COL.ink, 'center');
      txt(String(alive), cols.shelf, mid, 16, alive === 0, alive === 0 ? COL.red : COL.ink, 'center');
      txt(String(r), cols.rec, mid, 16, false, COL.sub, 'center');
      button('−', cols.minus, ly + 2, 56, lh - 4, function () { me.setOrder(i, arr, q - 1); }, { size: 22, flat: true });
      txt(String(q), cols.qty, mid + 1, 19, true, ed ? COL.green : COL.ink, 'center');
      button('+', cols.plus, ly + 2, 56, lh - 4, function () { me.setOrder(i, arr, q + 1); }, { size: 22, flat: true });
      var m = SD.wMult(p, fw) * SD.WEATHER[fw].traffic;
      if (Math.abs(m - 1) > 0.12) txt((m > 1 ? '많이 ×' : '덜 ×') + (Math.round(m * 10) / 10), cols.fc, mid, 15, m > 1, m > 1 ? COL.ink : COL.sub, 'right');
    });
  }
  // ---- 휴대폰 하루 끝 ----
  function mDayEnd() {
    var w = S.world, me = w.me, ai = w.ai, d = w.day;
    card(8, 8, W - 16, H - 16);
    txt((d + 1) + '일째(' + wday(d) + ') 마감', 28, 50, 24, true);
    draw(SPR.weather(w.weather.actual[d], 2), 228, 24);
    var a = me.stats[d], b = ai.stats[d], c1 = 352, c2 = 468;
    txt('나', c1, 86, 16, true, COL.green, 'right');
    txt('길 건너 AI', c2, 86, 16, true, COL.orange, 'right');
    var rows = [
      ['오늘 순이익', man(me.profit(d)), man(ai.profit(d))],
      ['매출', won(a.sales), won(b.sales)],
      ['결품', a.stockouts + '건 ' + pct(soRate(me, d)), b.stockouts + '건 ' + pct(soRate(ai, d))],
      ['폐기', won(a.waste), won(b.waste)],
      ['떠난 손님', a.lost + '명', b.lost + '명']
    ];
    rows.forEach(function (r, k) {
      var ry = y0(k);
      ctx.fillStyle = COL.line; ctx.fillRect(26, ry - 23, 446, 1);
      txt(r[0], 28, ry, 16, false, COL.sub);
      txt(r[1], c1, ry, 17, true, COL.ink, 'right');
      txt(r[2], c2, ry, 17, true, COL.ink, 'right');
    });
    function y0(k) { return 120 + k * 34; }
    var hx = 504, hw = W - 16 - hx - 16, cy = 50;
    txt('오늘 있었던 일', hx, cy, 18, true);
    cy += 30;
    dayHighlights(d).forEach(function (s) {
      wrap(s, hw - 16, 16, false).forEach(function (l, j) { if (cy < 276) txt((j ? '  ' : '· ') + l, hx, cy, 16, false); cy += 22; });
      cy += 4;
    });
    var nd = d + 1, fw = w.weather.forecast[nd];
    rr(22, 290, W - 44, 46, 9, '#F1EDE7');
    draw(SPR.weather(fw, 2), 32, 297);
    fitTxt('내일(' + wday(nd) + ') 예보 ' + WNAME[fw] + ' · 내일 아침 ' + (me.orders[nd] ? me.orders[nd].reduce(function (s, q) { return s + q; }, 0) : 0) + '개 입고 예정', 74, 319, W - 120, 16, false);
    button('발주서 보기', 22, 350, 280, 66, openOrder, { size: 19 });
    button((nd + 1) + '일째 시작', W - 22 - 320, 350, 320, 66, nextDay, { fill: COL.green, color: '#FFFDF8', size: 21 });
  }
  // ---- 휴대폰 결과 ----
  function mResult() {
    var w = S.world, R = S.resultCache; if (!R) { finishGame(); R = S.resultCache; }
    card(8, 8, W - 16, H - 16);
    var winp = R.r.me > R.r.ai;
    draw(SPR.trophy(3), 26, 22);
    fitTxt(winp ? '이겼어요!' : '이번엔 AI가 더 남겼어요', 96, 54, 360, 26, true, winp ? COL.green : COL.orange);
    txt('5일 순이익', 96, 80, 15, false, COL.sub);
    txt('나 ' + won(R.r.me) + '원', 28, 122, 22, true, COL.green);
    txt('길 건너 AI ' + won(R.r.ai) + '원', 28, 152, 18, true, COL.orange);
    var sx = 22, sy = 166, sw2 = 432, sl = R.share.split('\n');
    rr(sx, sy, sw2, 162, 10, '#F1EDE7');
    fitTxt(sl[0], sx + 14, sy + 24, sw2 - 28, 15, false, COL.sub);
    w.weather.actual.forEach(function (k, d) {
      draw(SPR.weather(k, 2), sx + 14 + d * 42, sy + 34);
      rr(sx + 16 + d * 42, sy + 70, 28, 28, 5, w.me.profit(d) >= w.ai.profit(d) ? COL.green : COL.orange);
    });
    txt('초록 = 내가 더 남긴 날', sx + 230, sy + 90, 15, false, COL.sub);
    fitTxt(sl[3], sx + 14, sy + 126, sw2 - 28, 16, false);
    fitTxt(sl[4], sx + 14, sy + 151, sw2 - 28, 17, true);
    button(S.copied > S.realT ? '복사했어요' : '결과 복사', sx, 340, 206, 56, copyShare, { size: 18 });
    button('다시 하기', sx + 226, 340, 206, 56, function () { startPlay(); }, { fill: COL.green, color: '#FFFDF8', size: 18 });
    var rec = S.records[S.seed];
    if (rec) fitTxt('오늘 시드 ' + rec.plays + '판째 · 내 최고 ' + won(rec.best) + '원', sx, 418, 432, 14, false, COL.sub);
    // 오른쪽: 복기 / 그래프
    var rx = 476, rw = W - 16 - rx - 12, tab = S.resTab || 'review';
    [['review', '복기'], ['graph', '그래프']].forEach(function (t, k) {
      var on = tab === t[0];
      button(t[1], rx + k * 128, 18, 120, 48, function () { S.resTab = t[0]; },
        { fill: on ? COL.ink : COL.panel, color: on ? '#FFFDF8' : COL.ink, stroke: on ? COL.ink : COL.line, size: 17, flat: true });
    });
    if (tab === 'graph') { drawGraph(rx, 76, rw, 344, R.sku); return; }
    var size = 16, blocks;
    function layout(sz) {
      var out = [], hgt = 0;
      R.lines.forEach(function (l, k) { var ls = wrap((k + 1) + '. ' + l, rw, sz, false); out.push({ ls: ls, bold: false }); hgt += ls.length * (sz + 6) + 6; });
      var fl = wrap(R.field, rw - 24, sz, true); out.push({ ls: fl, bold: true }); hgt += fl.length * (sz + 6) + 24;
      return { out: out, hgt: hgt };
    }
    blocks = layout(size);
    while (blocks.hgt > 338 && size > 14) { size--; blocks = layout(size); }
    var cy = 98;
    blocks.out.forEach(function (b) {
      if (b.bold) {
        rr(rx - 6, cy - size - 4, rw + 12, b.ls.length * (size + 6) + 18, 9, COL.yellowSoft);
        cy += 4;
        b.ls.forEach(function (l) { if (cy < 426) txt(l, rx + 6, cy, size, true); cy += size + 6; });
      } else {
        b.ls.forEach(function (l, j) { if (cy < 426) txt((j ? '   ' : '') + l, rx, cy, size, false); cy += size + 6; });
        cy += 6;
      }
    });
  }
  // ---- 휴대폰 시작 화면 ----
  function mStart() {
    S.seed = S.seed || todaySeed();
    var wth = makeForecast();
    card(8, 8, W - 16, H - 16);
    rr(26, 22, 196, 46, 10, COL.ink);
    txt('STORE DUEL', 124, 53, 24, true, '#FFFDF8', 'center');
    txt('편의점 점장 5일', 236, 54, 22, true);
    txt('오늘의 매장 · ' + S.seed + ' · 주거지 상권', 28, 96, 16, false, COL.sub);
    txt('5일 예보', 28, 128, 17, true);
    txt('가끔 빗나가요', 110, 128, 15, false, COL.sub);
    wth.forEach(function (k, d) {
      var cx = 26 + d * 106;
      rr(cx, 140, 98, 104, 10, COL.panel, COL.line, 2);
      txt((d + 1) + '일 · ' + DOW[(S.startDow + d) % 7], cx + 49, 162, 15, false, COL.sub, 'center');
      draw(SPR.weather(k, 3), cx + 25, 168);
      txt(WNAME[k], cx + 49, 236, 16, true, COL.ink, 'center');
    });
    txt('하는 법', 28, 276, 17, true);
    ['직원을 끌어다 계산·진열·휴식에 놓아요.',
      '오전 10시까지 발주서를 고치면 다음 날 아침에 들어와요.',
      '알림이 뜨면 검수·마감 할인을 정하고, 빈 매대는 눌러서 실사해요.'].forEach(function (s, k) {
      var ly = 306 + k * 34;
      rr(26, ly - 21, 28, 28, 7, COL.greenSoft, COL.green, 2);
      txt(String(k + 1), 40, ly - 1, 16, true, COL.green, 'center');
      fitTxt(s, 64, ly, 500, 16, false);
    });
    var rec = S.records[S.seed];
    txt(rec ? '오늘 기록: ' + rec.plays + '판 · 최고 ' + won(rec.best) + '원' : '오늘 첫 판이에요.', 28, 414, 15, false, COL.sub);
    var ax = 588, aw = W - 24 - ax;
    rr(ax, 22, aw, 150, 12, COL.orangeSoft, COL.orange, 2);
    draw(SPR.bot(2, Math.floor(S.realT * 2) % 2, 3), ax + 14, 42);
    txt('길 건너 AI 점장', ax + 86, 54, 18, true, COL.orange);
    txt('경력 점장 · Lv2', ax + 86, 80, 16, true);
    txt('같은 날씨, 같은 손님, 같은 돈.', ax + 86, 110, 15, false, COL.sub);
    txt('5일 순이익으로 겨뤄요.', ax + 86, 134, 15, false, COL.sub);
    rr(ax, 184, aw, 84, 12, COL.greenSoft, COL.green, 2);
    ctx.save(); ctx.beginPath(); ctx.rect(ax + 14, 196, 48, 54); ctx.clip(); draw(SPR.char('mgr', 0, 0, 3), ax + 14, 194); ctx.restore();
    txt('내 가게 · 점장 + 알바 1명', ax + 74, 218, 17, true, COL.green);
    txt('하루 90초 · 일시정지와 2배속', ax + 74, 246, 15, false, COL.sub);
    button('시작', ax, 300, aw, 96, startPlay, { fill: COL.green, color: '#FFFDF8', size: 26 });
  }

  // ---------- 입력 ----------
  function toLogical(cx, cy) { return { x: (cx - offX) / scale, y: (cy - offY) / scale }; }
  function hitAt(x, y, pred) {
    for (var k = S.hits.length - 1; k >= 0; k--) { var h = S.hits[k]; if (x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h && (!pred || pred(h))) return h; }
    return null;
  }
  function down(x, y) {
    S.mouse = { x: x, y: y }; S.touchAt = S.realT; S.lastTap = { x: x, y: y };
    var h = hitAt(x, y);
    if (h && h.staff && S.scene === 'play') { S.drag = { s: h.staff, x0: x, y0: y, moved: false }; return; }
  }
  function move(x, y) {
    S.mouse = { x: x, y: y };
    if (S.drag && !S.drag.moved && Math.abs(x - S.drag.x0) + Math.abs(y - S.drag.y0) > (MOB ? 14 : 8)) S.drag.moved = true;
  }
  function up(x, y) {
    S.mouse = { x: x, y: y };
    if (S.drag) {
      var d = S.drag; S.drag = null;
      if (d.moved) {
        var t = hitAt(x, y, function (h) { return h.isTask; });
        if (t) { S.sel = d.s; assignSel(t.task); } else S.sel = null;
      } else S.sel = S.sel === d.s ? null : d.s;
      return;
    }
    var h = hitAt(x, y);
    if (h && h.fn) h.fn();
    else if (!h) S.sel = null;
  }
  function key(k) {
    if (k === ' ' || k === 'Spacebar') { if (S.scene === 'play') S.speed = S.speed ? 0 : (S.lastSpeed || 1); if (S.speed) S.lastSpeed = S.speed; else S.lastSpeed = S.lastSpeed || 1; }
    else if (k === '1') setSpeed(1);
    else if (k === '2') setSpeed(2);
    else if (k === 'o' || k === 'O') { if (S.scene === 'play') openOrder(); }
    else if (k === 'Escape') { if (S.scene === 'order') closeOrder(); else S.sel = null; }
    else if (k === 'Enter') { if (S.scene === 'start') startPlay(); else if (S.scene === 'dayEnd') nextDay(); }
  }

  // ---------- 부팅 ----------
  // 휴대폰이면 휴대폰 배치. 주소 뒤에 ?layout=mobile 또는 ?layout=pc로 고를 수 있어요.
  function wantMobile(cw, ch) {
    var q = (typeof location !== 'undefined' && location.search) || '';
    if (/layout=mobile/.test(q)) return true;
    if (/layout=pc/.test(q)) return false;
    var touch = typeof window !== 'undefined' && (('ontouchstart' in window) || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0));
    return Math.min(cw, ch) < 600 || (touch && Math.max(cw, ch) < 1100);
  }
  function setMode(mob, portrait) {
    MOB = mob; PORTRAIT = mob && portrait;
    W = !MOB ? 1600 : PORTRAIT ? 440 : MW; H = !MOB ? 900 : PORTRAIT ? 800 : MH;
  }
  function resize(cw, ch) {
    dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr);
    if (cv.style) { cv.style.width = cw + 'px'; cv.style.height = ch + 'px'; }
    CW = cw; CH = ch;
    setMode(wantMobile(cw, ch), ch > cw);
    scale = Math.min(cw / W, ch / H);
    offX = (cw - W * scale) / 2; offY = (ch - H * scale) / 2;
  }
  function boot(canvas, opts) {
    opts = opts || {};
    cv = canvas; ctx = cv.getContext('2d');
    loadRecords();
    if (opts.seed) S.seed = opts.seed;
    if (opts.headless) {
      var px = opts.px || 1;
      setMode(opts.layout === 'mobile', !!opts.portrait);
      dpr = 1; cv.width = W * px; cv.height = H * px; scale = px; offX = offY = 0; CW = W * px; CH = H * px; return;
    }
    var fit = function () { resize(window.innerWidth, window.innerHeight); };
    fit(); window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', function () { setTimeout(fit, 150); });
    var pt = function (e) { var r = cv.getBoundingClientRect(); return toLogical(e.clientX - r.left, e.clientY - r.top); };
    cv.addEventListener('mousedown', function (e) { var p = pt(e); down(p.x, p.y); });
    window.addEventListener('mousemove', function (e) { var p = pt(e); move(p.x, p.y); cv.style.cursor = hitAt(p.x, p.y) ? 'pointer' : 'default'; });
    window.addEventListener('mouseup', function (e) { var p = pt(e); up(p.x, p.y); });
    cv.addEventListener('touchstart', function (e) { var t = e.changedTouches[0], p = pt(t); down(p.x, p.y); e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchmove', function (e) { var t = e.changedTouches[0], p = pt(t); move(p.x, p.y); e.preventDefault(); }, { passive: false });
    cv.addEventListener('touchend', function (e) { var t = e.changedTouches[0], p = pt(t); up(p.x, p.y); e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', function (e) { if (e.key === ' ') e.preventDefault(); key(e.key); });
    var last = null;
    var loop = function (ts) {
      if (last == null) last = ts;
      var dt = Math.min(0.1, (ts - last) / 1000); last = ts;
      advance(dt); render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  // 테스트용 손잡이
  return {
    boot: boot, render: render, advance: advance, down: down, move: move, up: up, key: key,
    click: function (x, y) { down(x, y); up(x, y); }, state: S, start: startPlay, nextDay: nextDay,
    taskRect: function (id) { return taskRects[id]; }, W: W, H: H, tx: tx, ty: ty,
    // 화면 좌표(휴대폰 배치에선 줄어든 매장 기준)
    storePt: function (x, y) { var px = OX + x * T, py = OY + y * T; return MOB ? { x: px * MK + MSX - (OX - 6) * MK, y: py * MK + MSY - (OY - 14) * MK } : { x: px, y: py }; },
    mode: function () { return { mob: MOB, portrait: PORTRAIT, W: W, H: H }; }
  };
})();
