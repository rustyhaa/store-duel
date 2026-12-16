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
    wallFace: '#D9D1C5', shelfTop: '#EFE9DF', shelfDark: '#C9C0B3', cold: '#E6ECEE', coldDark: '#C7D2D5', boxDark: '#BFAA8C',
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
  var HINTS = [   // 첫날만 나오는 안내(안내 줄). 1주차 규칙만 이야기함
    { t: 420, text: '아침엔 알바가 진열 중이에요. 직원을 끌어다 계산·진열·휴식 칸에 놓을 수 있어요. 화면 손님 한 명은 실제 손님 여러 명을 묶어 보여 줘요.' },
    { t: 480, text: '직원 머리 위 막대는 기력이에요. 일하면 줄고, 휴식 칸에 놓으면 다시 차요. 지치면 실수가 나요.' },
    { t: 540, text: '오전 10시에 발주가 마감돼요. 추천은 최근 판매만 봐요. 날씨는 위 줄 "내일" 예보를 보고 고쳐요.' },
    { t: 610, text: '발주는 품목마다 주기가 달라요. 도시락·김밥·유제품·빵은 매일, 음료·라면·과자는 이틀마다, 생활용품은 사흘마다.' },
    { t: 690, text: '점심 피크예요. 계산 줄이 길어지면 기다리기 싫은 손님부터 그냥 나가요. 계산대는 두 자리예요.' },
    { t: 800, text: '손님 혼잣말에 힌트가 있어요. 찾는 게 없으면 투덜대고, 단골은 같은 걸 자주 찾아요.' },
    { t: 960, text: '냉장·냉동은 창고가 없어 매대가 끝이에요. 매대보다 많이 시키면 넘친 만큼 버려요.' },
    { t: 1080, text: '마감 할인은 남을 게 많을 때 이득이에요. 다 팔릴 걸 깎으면 그만큼 덜 벌어요. 알림의 "남을 듯"을 보세요.' },
    { t: 1140, text: '밤 10시에 문을 닫고 밤은 건너뛰어요. 자정까지 열려면 투자에서 "심야 영업"을 지어요.' },
    { t: 1230, text: '순이익은 판매 이익에서 인건비·가맹 본부 몫·임대료·전기료를 빼고 본부 운영 지원을 더한 돈이에요. 손님이 적은 날도 이 돈은 나가요.' }
  ];

  var cv, ctx, dpr = 1, scale = 1, offX = 0, offY = 0, CW = 0, CH = 0;
  // 휴대폰(가로) 배치: 논리 화면 960×440, 매장은 0.48배로 왼쪽에, 오른쪽은 탭 패널
  var MOB = false, PORTRAIT = false, XF = null, FS = 1;
  var MW = 960, MH = 440, MK = 0.48, MSX = 8, MSY = 60, MRX = 576, MRW = 376;
  var S = {
    scene: 'start', speed: 1, world: null, seed: null, sel: null, drag: null, mouse: { x: -1, y: -1 },
    hits: [], popups: [], ticker: [], tick: null, evIdx: 0, realT: 0, banner: null, hint: null,
    orderArr: null, flash: null, copied: 0, records: {}, resultCache: null, lastPrio: null,
    tab: 'staff', ocat: 0, resTab: 'review', touchAt: -9, lastTap: null,
    area: 'home', aiLevel: 2, intel: null, promoOnly: false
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
    if (!style.disabled) hit(x, y, w, h, fn, { cursor: true, label: label });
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
  var SAVE_KEY = 'storeduel.save.v3';
  var AREA_KEYS = ['home', 'office', 'campus'];
  var AI_NAMES = { 1: '신입 점장', 2: '경력 점장', 3: '본사 자동발주 AI' };
  var AI_DESC = {
    1: '추천 수량 그대로 시켜요. 실사는 일주일에 한 번.',
    2: '요일·행사를 조금 보고 시켜요. 실사는 닷새에 한 번.',
    3: '날씨·행사를 다 보고 시켜요. 이틀마다 실사, 자정까지 열어요.'
  };
  function todaySeed() {
    var q = (typeof location !== 'undefined' && location.search || '').match(/seed=([\w-]+)/);
    if (q) return q[1];
    var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }
  function recKey() { return S.seed + '|' + S.area + '|' + S.aiLevel; }
  function loadRecords() {
    try { S.records = JSON.parse(localStorage.getItem('storeduel.records.v3') || '{}'); } catch (e) { S.records = {}; }
    try { S.saved = localStorage.getItem(SAVE_KEY); } catch (e) { S.saved = null; }
  }
  function saveRecord(r) {
    var key = recKey(), old = S.records[key];
    S.records[key] = { me: r.me, ai: r.ai, weeks: r.weeks, best: old ? Math.max(old.best, r.me) : r.me, plays: (old ? old.plays : 0) + 1 };
    try { localStorage.setItem('storeduel.records.v3', JSON.stringify(S.records)); } catch (e) { }
  }
  function saveGame() {
    try { S.saved = S.world.save(); localStorage.setItem(SAVE_KEY, S.saved); } catch (e) { }
  }
  function clearSave() { S.saved = null; try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
  function savedInfo() {
    if (!S.saved) return null;
    try { var o = JSON.parse(S.saved); return o && o.v === 3 ? o : null; } catch (e) { return null; }
  }
  function resetUi() {
    S.sel = null; S.drag = null; S.popups = []; S.ticker = []; S.tick = null; S.evIdx = 0; S.hint = null;
    S.resultCache = null; S.speed = 1; S.lastPrio = null; S.intel = null; S.promoOnly = false; S.nightNote = false;
  }
  function newGame() {
    S.seed = S.seed || todaySeed();
    var dt = new Date(S.seed + 'T00:00:00');
    S.world = new SD.World(S.seed, { startDow: isNaN(dt.getDay()) ? 1 : dt.getDay(), area: S.area, aiLevel: S.aiLevel });
    resetUi();
  }
  function startPlay() {
    newGame();
    S.scene = 'play';
    dayBanner();
    say('1일째 문을 열었어요. 점장은 계산대, 알바는 진열 중이에요.', 'info');
  }
  // 이어 하기: 저장은 하루가 끝난 뒤의 상태. 주 끝이면 결산부터
  function continueGame() {
    var w = SD.World.load(S.saved);
    if (!w) { clearSave(); return; }
    S.world = w; S.seed = w.seed; S.area = w.area; S.aiLevel = w.aiLevel;
    resetUi();
    if (w.weekEnd() && !(w.rewardTaken || {})[w.week()]) S.scene = 'week';
    else nextDay();
  }
  function dayBanner() {
    var w = S.world, d = w.day;
    S.banner = { text: (w.week(d) + 1) + '주차 · ' + (d + 1) + '일째', sub: wday(d) + '요일 · ' + WNAME[w.weather.actual[d]], kind: w.weather.actual[d], until: S.realT + 2.2 };
  }
  function dayLabel(d) { return (S.world.week(d) + 1) + '주 ' + (d % 7 + 1) + '일 · ' + wday(d); }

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
      var item = { text: e.text, type: e.type, big: big, t: e.t, day: e.day, at: S.realT, ev: e, bad: e.bad };
      S.ticker.push(item);
      if (!S.tick || big || !S.tick.big || S.realT - S.tick.at > 3.5) S.tick = item;
      if (e.type === 'look' || e.type === 'spy') S.intel = { type: e.type, text: e.text.replace(/^[^:]*: /, ''), day: e.day, t: e.t };
      if (e.type === 'found') popupAtSku(e.sku, '장부 ' + e.before + ' · 실제 ' + e.real, (SD.WHY_TEXT[e.why] || '실사로 장부를 고쳤어요.') + (e.add > 0 ? ' 발주 +' + e.add + '개' : ''), 'red');
      if (e.type === 'foundPlus') popupAtSku(e.sku, '장부보다 ' + (e.real - e.before) + '개 더 있어요', '실사로 장부를 맞췄어요. 덜 시켜도 돼요', 'green');
      if (e.type === 'caught') popupAt(OX + L.dock.x * T + 90, OY + L.dock.y * T - 70, P[e.sku].name + ' ' + e.ordered + '개 중 ' + e.got + '개', '검수로 잡았어요. 그만큼 돈을 안 내요', 'red');
      if (e.type === 'over') popupAtSku(e.sku, '자리가 없어 ' + e.n + '개 버림', '냉장·냉동은 창고가 없어요. 매대 자리만큼만 시켜요', 'red');
      if (e.type === 'aisle') popupAt(tx(L.aisleBox.x), ty(L.aisleBox.y) - 20, '통로에 상자가 쌓였어요', '창고가 꽉 찼어요. 손님이 길이 막혀 돌아가요', 'red');
      if (e.type === 'fanLost') popupAtSku(e.sku, '단골이 길 건너로 갔어요', '세 번 연속 찾던 게 없었어요', 'red');
      if (e.type === 'fanWon') popupAtSku(e.sku, '길 건너 단골이 왔어요', '거기서 세 번 허탕 쳤대요', 'green');
      if (e.type === 'built') popupAt(OX + SW / 2, OY + 120, '공사 끝', e.text, 'green');
    }
  }
  function popupAtSku(i, text, sub, kind) {
    var s = P[i].slot;
    popupAt(OX + (s.x + s.w / 2) * T, OY + s.y1 * T - 30, text, sub, kind);
  }
  function popupAt(x, y, text, sub, kind) {
    S.popups.push({ x: x, y: y, text: text, sub: sub, kind: kind, at: S.realT, until: S.realT + 4.5 });
    if (S.popups.length > (MOB ? 2 : 3)) S.popups.shift();
  }

  // ---------- 시간 ----------
  // 문 연 15시간(07~22시) = 실제 2분. 내 가게가 문을 닫으면 밤은 빨리 감음
  var WEEK_HINT = {
    1: '2주차부터 장부가 가끔 틀려요. 장부엔 있는데 빈 매대를 누르면 직원이 가서 세요. 본사 행사도 시작이에요.',
    2: '3주차부터 상온 창고가 넘치면 통로에 상자가 쌓여 손님이 돌아가요. 위 줄 "창고 여유"를 보세요.',
    3: '4주차부터 길 건너도 행사를 해요. 그날 그 칸 손님 일부가 그리로 가요.'
  };
  function advance(sec) {
    S.realT += sec;
    if (S.scene !== 'play' || !S.speed || (MOB && PORTRAIT)) return;
    var w = S.world, me = w.me;
    var night = w.t >= me.closeT();
    if (night && !S.nightNote) { S.nightNote = true; say('문을 닫았어요. 밤은 건너뛰어요.', 'info'); }
    var gm = sec * (C.SHUT - C.OPEN) / C.REAL_SEC_PER_DAY * (night ? 12 : S.speed);
    while (gm > 0 && !w.dayOver) { var st = Math.min(0.5, gm); w.tick(st); gm -= st; }
    pullEvents();
    S.hint = null;
    if (w.day === 0) {
      for (var k = HINTS.length - 1; k >= 0; k--) if (w.t >= HINTS[k].t) { S.hint = HINTS[k].text; break; }
    } else if (w.day % 7 === 0 && WEEK_HINT[w.week()] && w.t < 12 * 60) S.hint = WEEK_HINT[w.week()];
    if (w.dayOver) { S.scene = 'dayEnd'; S.nightNote = false; saveGame(); }
  }
  function nextDay() {
    S.world.nextDay(); S.scene = 'play'; S.hint = null; S.popups = []; S.nightNote = false;
    dayBanner();
    var w = S.world, n = w.me.deliv.length;
    say((w.day + 1) + '일째. 아침에 ' + n + '줄이 들어왔어요.', 'info');
  }
  // 하루 끝 다음: 주 끝이면 주간 결산, 아니면 다음 날
  function afterDay() {
    var w = S.world;
    if (w.weekEnd()) { S.scene = 'week'; return; }
    nextDay();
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
    drawTop(); drawHint(); drawStore(); drawStaffPanel(); drawWeekCard(); drawOrderCard(); drawInvest(); drawTicker();
    if (S.drag && S.drag.moved) drawDragGhost();
    if (S.scene === 'order') { S.hits = []; dim(); drawOrderSheet(); }
    else if (S.scene === 'dayEnd') { S.hits = []; dim(); drawDayEnd(); }
    else if (S.scene === 'week') { S.hits = []; dim(); drawWeek(); }
    else if (S.scene === 'result') { S.hits = []; dim(); drawResult(); }
    else if (S.speed === 0) drawPaused();
  }
  function dim() {
    ctx.fillStyle = 'rgba(52,46,50,0.45)';
    if (MOB) ctx.fillRect(-offX / scale - 2, -offY / scale - 2, CW / scale + 4, CH / scale + 4); else ctx.fillRect(0, 0, W, H);
  }

  // ---------- 늘 떠 있는 상태 줄: 날짜·날씨·이번 주 행사·본사 미션·창고 여유 ----------
  function missionShort(r) {
    var m = r.m, v = r.v;
    var goal = m.ge != null ? m.ge : m.le;
    var vs = m.pct ? pct(v) + ' / ' + pct(goal) : m.won ? man(v).slice(1) + ' / ' + man(goal).slice(1) : v + ' / ' + goal;
    var name = { fanMiss: '단골 실망', found: '장부 찾기', aisleDays: '통로 상자 날', promoSO: '행사 결품', so: '결품률', waste: '폐기', lost: '나간 손님' }[m.stat];
    return { name: name, vs: vs, color: m.ge != null ? (r.ok ? COL.green : COL.ink) : (r.ok ? COL.ink : COL.red), done: m.ge != null && r.ok, fail: m.le != null && !r.ok };
  }
  function statusParts() {
    var w = S.world, me = w.me, d = w.day, wk = w.week();
    var ps = w.promosOf(wk), ms = missionShort(w.missionValue(me, wk, d));
    var free = me.room() - me.crates();
    return {
      weather: w.weather.actual[d], tomorrow: w.weather.forecast[d + 1],
      promo: wk < 1 ? '다음 주부터' : ps.length + '개',
      mission: ms,
      storage: !w.rule('storage') ? '3주차부터' : free >= 0 ? free + '상자' : '통로 ' + (-free),
      storageBad: w.rule('storage') && free < 0, storageLow: w.rule('storage') && free >= 0 && free <= 2
    };
  }
  function tag(x, y, s, fill) {   // 작은 가격표 모양(행사 표시)
    s = s || 1;
    ctx.beginPath(); ctx.moveTo(x, y + 5 * s); ctx.lineTo(x + 5 * s, y); ctx.lineTo(x + 18 * s, y); ctx.lineTo(x + 18 * s, y + 14 * s); ctx.lineTo(x + 5 * s, y + 14 * s); ctx.closePath();
    ctx.fillStyle = fill || COL.yellow; ctx.fill(); ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = COL.ink; ctx.beginPath(); ctx.arc(x + 6 * s, y + 7 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill();
  }
  function drawTop() {
    var w = S.world, y = 16, h = 56, sp = statusParts();
    rr(28, y, 120, h, 12, COL.ink);
    txt('STORE', 88, y + 25, 17, true, '#FFFDF8', 'center');
    txt('DUEL', 88, y + 45, 17, true, '#FFFDF8', 'center');
    // 날짜·시계
    card(158, y, 190, h);
    txt((w.week() + 1) + '주차 · ' + (w.day + 1) + '일째', 172, y + 23, 13, false, COL.sub);
    txt(wday(w.day) + '요일', 172, y + 46, 18, true);
    txt(SD.fmtTime(w.t), 334, y + 46, 24, true, w.t >= w.me.closeT() ? COL.sub : COL.ink, 'right');
    // 날씨
    card(358, y, 130, h);
    draw(SPR.weather(sp.weather, 2), 366, y + 12);
    txt(WNAME[sp.weather], 404, y + 30, 17, true);
    fitTxt('내일 ' + WNAME[sp.tomorrow], 404, y + 48, 78, 12, false, COL.sub, 'left', 10);
    // 이번 주 행사
    card(498, y, 140, h);
    tag(510, y + 12, 1.1);
    txt('이번 주 행사', 536, y + 24, 12, false, COL.sub);
    txt(sp.promo, 536, y + 46, 17, true);
    hit(498, y, 140, h, function () { S.promoOnly = true; openOrder(); }, { cursor: true });
    // 본사 미션
    card(648, y, 230, h, sp.mission.done ? COL.greenSoft : COL.panel);
    txt('본사 미션 · ' + sp.mission.name, 662, y + 24, 12, false, COL.sub);
    txt(sp.mission.vs + (sp.mission.done ? ' 달성' : sp.mission.fail ? ' 넘음' : ''), 662, y + 46, 17, true, sp.mission.color);
    // 창고 여유
    card(888, y, 130, h, sp.storageBad ? COL.redSoft : COL.panel);
    txt('창고 여유', 902, y + 24, 12, false, COL.sub);
    txt(sp.storage, 902, y + 46, 17, true, sp.storageBad ? COL.red : sp.storageLow ? COL.ink : COL.ink);
    // 일시정지·배속
    var bx = 1028;
    [['❚❚', 0], ['1x', 1], ['2x', 2]].forEach(function (b, k) {
      var on = S.speed === b[1];
      button(b[0], bx + k * 52, y, 48, h, function () { setSpeed(b[1]); },
        { fill: on ? COL.green : COL.panel, color: on ? '#FFFDF8' : COL.ink, size: b[1] === 0 ? 15 : 18 });
    });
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
    // 문 닫을 때까지 정가로 팔릴 만큼을 빼고 남을 듯한 수(판단 힌트). 많이 남을 때 할인이 이득, 다 팔릴 땐 정가가 이득
    var share = Math.max(0, me.closeT() - S.world.t) / C.DAY_MIN * 1.1, sell = 0;
    a.items.forEach(function (it) { sell += Math.min(it.n, me.forecast(it.i) * share); });
    var left = Math.max(0, Math.round(a.n - sell));
    return { text: '오늘 밤 유통기한 끝 ' + a.n + '개 · 정가로 두면 ' + (left ? '약 ' + left + '개 남을 듯' : '거의 다 팔릴 듯'), btns: [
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
  // 안내 줄: 알림 > 처음 안내 > 방금 들린 손님 혼잣말 > 날씨 한 줄
  function recentTalk() {
    for (var k = S.ticker.length - 1; k >= 0 && k >= S.ticker.length - 8; k--) {
      var it = S.ticker[k];
      if (it.type === 'talk' && S.realT - it.at < 8) return it;
    }
    return null;
  }
  function hintLine() {
    var w = S.world, today = w.weather.actual[w.day];
    if (S.hint) return { text: S.hint, icon: today };
    var tk = recentTalk();
    if (tk) return { text: tk.text, talk: true, bad: tk.bad };
    if (w.t >= w.me.closeT()) return { text: '문을 닫았어요. 밤은 건너뛰어요.', icon: today };
    return { text: WTIP[today], icon: today };
  }
  function drawHint() {
    var w = S.world, x = 28, y = 84, wd = SW, h = 46;
    var al = alertInfo();
    if (al) { drawAlert(al, x, y, wd, h, 17, 150, 34); return; }
    var hl = hintLine();
    card(x, y, wd, h);
    if (hl.talk) {
      rr(x + 12, y + 11, 30, 24, 8, COL.panel, hl.bad ? COL.red : COL.ink, 1.5);
      txt('…', x + 27, y + 27, 15, true, hl.bad ? COL.red : COL.ink, 'center');
    } else draw(SPR.weather(hl.icon, 2), x + 12, y + 7);
    fitTxt(hl.text, x + 52, y + 29, wd - 70, 16, hl.talk, hl.talk && hl.bad ? COL.red : COL.ink);
  }


  // ---------- 매장(3/4 시점) ----------
  // 가구마다 바닥 자리(x0~x1, y0~y1)가 있음. 앞면은 앞 모서리 y1에서 위로 세우고, 윗면은 그 위에.
  // 가구·사람·상자를 앞 모서리 순(뒤→앞)으로 그려서 뒤에 있는 게 자연스럽게 가려지게 함.
  function tx(x) { return OX + x * T; }
  function ty(y) { return OY + y * T; }
  // 상품 포장 색은 바탕색 안에서만(포인트 색은 상품에 안 씀)
  var PK = { W: '#FFFDF8', L: '#E4DED4', M: '#C9C1B5', D: '#969198', N: '#58525C', B: '#D8C7AE', b: '#B59C7C', I: '#CFDCDF' };
  var PCAP = { bottle: 10, can: 11, cup: 14, bag: 15, box: 16, carton: 11, bento: 24, tri: 15, roll: 14, bar: 12, cone: 12 };
  var PKG = {};
  ('B01 bento W b,B02 bento W B,B03 bento W M,B04 bento W N,B05 bento W D,R01 tri W,R02 tri L,R03 tri B,R04 roll N W,' +
   'R05 tri B,R06 tri W,I01 cup W N,I02 cup W D,I03 cup L N,I05 box W M,I04 box W,C01 carton W D,C02 carton B W,' +
   'C03 cup W L,C04 cup B N,C05 box B b,D01 bottle I W,D02 bottle I W,D03 bottle N W,D04 bottle W D,D05 can D W,' +
   'D06 can B N,D07 bottle I D,L01 can L B,L02 box B N,L03 bottle I D,L04 bottle W L,L05 can W M,S01 bag L D,' +
   'S02 bag B W,S03 box N B,S04 bag W M,S05 box B W,S06 bag b W,F01 bar W,F02 cone B,F03 box L,F04 cone I,' +
   'H01 roll I D,H02 box W I,H03 roll W L,H04 box W D,H05 box N W,H06 box D W,X01 cup W B,X02 cup I W,X03 bag B W')
    .split(',').forEach(function (s) { var a = s.split(' '); PKG[a[0]] = { k: a[1], c1: a[2], c2: a[3] || 'D' }; });
  // 가구 모양: 단 높이 th, 위 띠 band, 아래 받침 base, 윗면 비율 top(깊이 대비)
  var FX = {
    cooler:  { th: 19, band: 9, base: 6, top: 0 },
    open:    { th: 22, band: 12, base: 8, top: 0 },
    gondola: { th: 20, band: 4, base: 8, top: 0.35 },
    low:     { th: 20, band: 6, base: 8, top: 0.35 },
    rack:    { th: 26, band: 4, base: 6, top: 0 }
  };
  function bx(x, y, w, h, fill, lw) {
    lw = lw || 1.5; ctx.fillStyle = COL.ink; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fillRect(x + lw, y + lw, w - 2 * lw, h - 2 * lw);
  }
  // 상품 한 개(앞에서 본 모양). (x, y) = 왼쪽 아래, w·h = 자리 크기
  function pkg(kind, x, y, w, h, c1, c2) {
    var cap = PCAP[kind] || w;
    if (w > cap) { x += (w - cap) / 2; w = cap; }
    c1 = PK[c1 || 'W']; c2 = PK[c2 || 'D'];
    var K = COL.ink, ch;
    if (kind === 'bottle') {
      var bw = Math.max(4, w - 3), bxx = x + (w - bw) / 2;
      bx(bxx, y - h + 5, bw, h - 5, c1, 1); bx(bxx + bw / 2 - 2, y - h + 1, 4, 5, c2, 1);
      ctx.fillStyle = c2; ctx.fillRect(bxx + 1, y - h * 0.55, bw - 2, 3);
    } else if (kind === 'can') {
      ch = Math.min(h, 14); bx(x + 1, y - ch, w - 2, ch, c1, 1); ctx.fillStyle = c2; ctx.fillRect(x + 2, y - ch + 3, w - 4, 2);
    } else if (kind === 'cup') {
      ch = Math.min(h, 16); ctx.beginPath(); ctx.moveTo(x + 1, y - ch); ctx.lineTo(x + w - 1, y - ch); ctx.lineTo(x + w - 2.5, y); ctx.lineTo(x + 2.5, y); ctx.closePath();
      ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = K; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = c2; ctx.fillRect(x + 1, y - ch, w - 2, 3);
    } else if (kind === 'bag') {
      ch = Math.min(h, 17); rr(x + 0.5, y - ch, w - 1, ch, 3, c1, K, 1); ctx.fillStyle = c2; ctx.fillRect(x + 2, y - ch * 0.6, w - 4, 3);
    } else if (kind === 'box') {
      ch = Math.min(h, 16); bx(x + 0.5, y - ch, w - 1, ch, c1, 1); ctx.fillStyle = c2; ctx.fillRect(x + 2, y - ch + 3, w - 4, 3);
    } else if (kind === 'carton') {
      ch = Math.min(h, 17); bx(x + 1, y - ch + 3, w - 2, ch - 3, c1, 1);
      ctx.beginPath(); ctx.moveTo(x + 1, y - ch + 3); ctx.lineTo(x + w / 2, y - ch); ctx.lineTo(x + w - 1, y - ch + 3); ctx.closePath();
      ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = K; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = c2; ctx.fillRect(x + 2, y - 6, w - 4, 2);
    } else if (kind === 'bento') {
      ch = Math.min(h, 11); bx(x + 0.5, y - ch, w - 1, ch, c1, 1); ctx.fillStyle = c2; ctx.fillRect(x + 2, y - ch + 2, w - 4, ch - 4);
      ctx.fillStyle = PK.W; ctx.fillRect(x + 3, y - ch + 3, (w - 6) / 2, ch - 6);
    } else if (kind === 'tri') {
      ch = Math.min(h, 14); ctx.beginPath(); ctx.moveTo(x + w / 2, y - ch); ctx.lineTo(x + w - 0.5, y); ctx.lineTo(x + 0.5, y); ctx.closePath();
      ctx.fillStyle = c1; ctx.fill(); ctx.strokeStyle = K; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = PK.N; ctx.fillRect(x + w / 2 - 2.5, y - 4, 5, 4);
    } else {
      ch = Math.min(h, 16); bx(x + 0.5, y - ch, w - 1, ch, c1, 1); ctx.fillStyle = c2; ctx.fillRect(x + 0.5, y - ch / 2 - 1, w - 1, 2);
    }
  }
  function crate(x, y, w, h, fill) { bx(x, y, w, h, fill || COL.box, 1.5); ctx.fillStyle = 'rgba(52,46,50,0.22)'; ctx.fillRect(x + w / 2 - 3, y, 6, h); }

  // 진열 가구 한 칸(카테고리)의 화면 자리
  function fixGeom(cat) {
    var sh = L.shelves[cat], kind = sh.kind === 'open' && sh.low ? 'low' : sh.kind;
    var x = tx(sh.x0), w = (sh.x1 - sh.x0) * T, front = ty(sh.y1), depth = (sh.y1 - sh.y0) * T;
    if (kind === 'chest') {
      var faceH = 30, lidH = Math.round(depth * 0.75);
      return { kind: kind, x: x, w: w, front: front, face: front - faceH, top: front - faceH - lidH, lidH: lidH };
    }
    var f = FX[kind], tiers = sh.tiers || 3, fh = f.band + tiers * f.th + f.base, topH = Math.round(depth * f.top);
    return { kind: kind, f: f, tiers: tiers, x: x, w: w, front: front, face: front - fh, top: front - fh - topH, topH: topH };
  }
  function drawFixture(cat, ov) {
    var g = fixGeom(cat), me = S.world.me, cc = me.countingCats(), prio = cc.indexOf(cat) >= 0, now = cc[0] === cat;
    var cold = g.kind !== 'gondola';
    if (g.kind === 'chest') drawChest(cat, g, ov);
    else {
      var f = g.f;
      if (g.topH) rr(g.x, g.top, g.w, g.topH + 4, 3, COL.shelfTop, COL.ink, 2);
      bx(g.x, g.face, g.w, g.front - g.face, cold ? COL.cold : COL.shelf, 2);
      if (g.kind === 'cooler' || g.kind === 'open') { ctx.fillStyle = COL.fixture; ctx.fillRect(g.x + 2, g.face + 2, g.w - 4, 7); }
      if (g.kind === 'open') { ctx.fillStyle = COL.panel; ctx.fillRect(g.x + 6, g.face + 9, g.w - 12, 2); }
      for (var t = 0; t < g.tiers; t++) {
        var yb = g.face + f.band + (t + 1) * f.th;
        ctx.fillStyle = cold ? COL.coldDark : COL.shelfDark; ctx.fillRect(g.x + 2, yb - 2, g.w - 4, 3);
      }
      ctx.fillStyle = g.kind === 'open' || g.kind === 'low' ? COL.coldDark : COL.fixture;
      ctx.fillRect(g.x + 2, g.front - f.base + 1, g.w - 4, f.base - 3);
      BY_CAT[CAT_IDX[cat]].forEach(function (p) { drawSku(p, g, ov); });
      if (g.kind === 'cooler') {   // 유리문
        var doors = Math.max(2, Math.round((g.w / T) / 1.0)), dw = (g.w - 8) / doors, gy = g.face + 9, gh = g.front - g.face - 13;
        for (var d = 0; d < doors; d++) {
          var dx = g.x + 4 + d * dw;
          ctx.fillStyle = 'rgba(220,232,234,0.28)'; ctx.fillRect(dx + 1, gy, dw - 2, gh);
          ctx.strokeStyle = COL.ink; ctx.lineWidth = 1.5; ctx.strokeRect(dx + 1, gy, dw - 2, gh);
          ctx.fillStyle = 'rgba(255,253,248,0.5)'; ctx.fillRect(dx + 4, gy + 4, 2, gh - 14);
          ctx.fillStyle = COL.ink; ctx.fillRect(dx + (d % 2 ? 4 : dw - 6), gy + gh / 2 - 7, 2.5, 14);
        }
      }
    }
    if (prio) { ctx.setLineDash([6, 5]); rr(g.x - 4, g.top - 4, g.w + 8, g.front - g.top + 8, 7, null, COL.ink, 2); ctx.setLineDash([]); }
    var nm = MOB ? catName(cat).split('·')[0] : catName(cat);
    ov.push(function () { chip(nm + (prio ? (now ? ' · 실사 중' : ' · 실사 대기') : ''), g.x + 2, g.front + 3, COL.panel); });
  }
  // 앞으로 당겨 진열하니 자리의 60% 이상 있으면 앞에서 꽉 차 보임. 그보다 적으면 그만큼 빈 칸
  function shown(pos, alive, cap) { return alive > 0 ? Math.min(pos, Math.max(1, Math.round(pos * Math.min(1, alive / (cap * 0.6))))) : 0; }
  // SKU 한 줄 = 여러 단에 걸친 세로 띠. 보이는 포장 수 = 매대 수량에 비례(아래 단부터 채움)
  function drawSku(p, g, ov) {
    var me = S.world.me, v = me.inv[p.idx], s = p.slot, f = g.f, look = PKG[p.id] || { k: 'box', c1: 'W', c2: 'D' };
    var x0 = tx(s.x) + 2, cw = s.w * T - 4;
    var alive = me.alive(v.shelf), dead = v.shelf.length - alive;
    var n = Math.max(1, Math.floor(cw / ((PCAP[look.k] || 12) + 2))), pos = n * g.tiers, uw = cw / n;
    var vis = shown(pos, alive, p.cap);
    var dv = dead > 0 ? Math.min(pos - vis, Math.max(1, Math.round(pos * dead / (p.cap * 0.6)))) : 0;
    var k = 0;
    for (var t = g.tiers - 1; t >= 0; t--) {
      var yb = g.face + f.band + (t + 1) * f.th - 2, h = f.th - 4;
      for (var c = 0; c < n; c++, k++) {
        var cx = x0 + c * uw;
        if (k < vis + dv) {
          pkg(look.k, cx + 0.5, yb, uw - 1, h, look.c1, look.c2);
          if (k >= vis) { ctx.fillStyle = 'rgba(217,71,79,0.75)'; ctx.fillRect(cx + 1, yb - h + 2, uw - 2, h - 2); }
        } else { ctx.fillStyle = 'rgba(52,46,50,0.08)'; ctx.fillRect(cx + 1, yb - h + 3, uw - 2, h - 3); }
      }
    }
    var top = g.face + f.band - 2, bot = g.front - f.base;
    if (alive === 0) {
      ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.strokeRect(x0 - 1, top, cw + 2, bot - top);
      if (v.ledger > 0) ov.push(function () { ledgerTag(x0 + cw / 2, (top + bot) / 2, v.ledger); });
    }
    hit(tx(s.x), g.top, s.w * T, g.front - g.top + T * 0.4, function () { sendCount(p.category); }, { slot: p.idx });
  }
  // 냉동 평대: 유리 뚜껑으로 위에서 내려다봄
  function drawChest(cat, g, ov) {
    var me = S.world.me;
    bx(g.x, g.face, g.w, g.front - g.face, COL.cold, 2);
    ctx.fillStyle = COL.coldDark; ctx.fillRect(g.x + 8, g.face + 10, g.w - 16, 3);
    bx(g.x, g.top, g.w, g.lidH + 2, COL.coldDark, 2);
    BY_CAT[CAT_IDX[cat]].forEach(function (p, j) {
      var v = me.inv[p.idx], s = p.slot, look = PKG[p.id] || { k: 'box', c1: 'W' };
      var x0 = tx(s.x) + 4, cw = s.w * T - 8, y0 = g.top + 5, chh = g.lidH - 8;
      ctx.fillStyle = COL.cold; ctx.fillRect(x0, y0, cw, chh);
      var rows = 3, cols = Math.max(1, Math.floor(cw / 12)), pos = rows * cols, pw = cw / cols, ph = chh / rows;
      var alive = me.alive(v.shelf), dead = v.shelf.length - alive;
      var vis = shown(pos, alive, p.cap);
      var dv = dead > 0 ? Math.min(pos - vis, Math.max(1, Math.round(pos * dead / (p.cap * 0.6)))) : 0;
      for (var k = 0; k < pos; k++) {
        var r = rows - 1 - Math.floor(k / cols), c = k % cols, px = x0 + c * pw + 1, py = y0 + r * ph + 1;
        if (k < vis + dv) {
          rr(px, py, pw - 2, ph - 2, look.k === 'cone' ? 4 : 2, k >= vis ? COL.red : PK[look.c1], COL.ink, 1);
          if (look.k === 'bar' && k < vis) { ctx.fillStyle = PK.B; ctx.fillRect(px + pw - 6, py + ph / 2 - 2, 4, 3); }
        } else { ctx.fillStyle = 'rgba(52,46,50,0.10)'; ctx.fillRect(px, py, pw - 2, ph - 2); }
      }
      if (j > 0) { ctx.fillStyle = COL.ink; ctx.fillRect(tx(s.x) - 1, g.top + 3, 2, g.lidH - 4); }
      if (alive === 0) {
        ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.strokeRect(x0 - 1, y0 - 1, cw + 2, chh + 2);
        if (v.ledger > 0) ov.push(function () { ledgerTag(x0 + cw / 2, g.face + 15, v.ledger); });
      }
      hit(tx(s.x), g.top, s.w * T, g.front - g.top + T * 0.4, function () { sendCount(p.category); }, { slot: p.idx });
    });
    ctx.fillStyle = 'rgba(255,253,248,0.3)';
    ctx.beginPath(); ctx.moveTo(g.x + 30, g.top + 3); ctx.lineTo(g.x + 54, g.top + 3); ctx.lineTo(g.x + 28, g.top + g.lidH - 2); ctx.lineTo(g.x + 10, g.top + g.lidH - 2); ctx.closePath(); ctx.fill();
  }
  function ledgerTag(cx, cy, n) {
    if (!S.world.rule('ledger')) return;   // 1주차엔 장부가 안 틀려서 안 보여 줌
    var lab = '장부 ' + n, lw = tw(lab, 12 * FS, true) + 10 * FS;
    rr(cx - lw / 2, cy - 9 * FS, lw, 18 * FS, 4 * FS, COL.panel, COL.red, 1.5 * FS);
    txt(lab, cx, cy + 4 * FS, 12 * FS, true, COL.red, 'center');
  }

  // 상온 창고: 앵글 선반(3단) 위 상자. 자리(상자 수)가 정해져 있어 넘치면 통로에 쌓임
  function drawRack(ov) {
    var me = S.world.me, r = L.rack, f = FX.rack, x = tx(r.x0), w = (r.x1 - r.x0) * T, front = ty(r.y1);
    var fh = f.band + 3 * f.th + f.base, face = front - fh;
    bx(x, face, w, fh, COL.shelf, 2);
    var room = me.room(), crates = me.crates(), per = Math.ceil(room / 3), cw = (w - 12) / per, k = 0;
    for (var t = 2; t >= 0; t--) {
      var yb = face + f.band + (t + 1) * f.th;
      ctx.fillStyle = COL.shelfDark; ctx.fillRect(x + 2, yb - 2, w - 4, 3);
      for (var c = 0; c < per; c++, k++) {
        var cx = x + 6 + c * cw;
        if (k >= room) continue;
        if (k < crates) crate(cx + 1, yb - 2 - (f.th - 6), cw - 3, f.th - 6);
        else { ctx.fillStyle = 'rgba(52,46,50,0.08)'; ctx.fillRect(cx + 1, yb - 2 - (f.th - 6), cw - 3, f.th - 6); }
      }
    }
    ctx.fillStyle = COL.fixture; ctx.fillRect(x + 2, front - f.base + 1, w - 4, f.base - 3);
    var full = crates >= room && S.world.rule('storage');
    ov.push(function () { chip('상온 창고 ' + Math.min(crates, room) + '/' + room + '상자', x + 2, front + 3, full ? COL.redSoft : COL.panel, full ? COL.red : COL.ink); });
  }
  function drawPallet(ov) {
    var me = S.world.me, pl = L.pallet, x = tx(pl.x0), w = (pl.x1 - pl.x0) * T, front = ty(pl.y1), topH = Math.round((pl.y1 - pl.y0) * T * 0.5);
    bx(x, front - 8, w, 8, COL.boxDark, 1.5);
    rr(x, front - 8 - topH, w, topH + 2, 2, COL.box, COL.ink, 1.5);
    var left = me.deliv.filter(function (l) { return !l.checked; }).length;
    if (!left) return;
    var n = Math.min(6, Math.ceil(left / 4)), cw = (w - 8) / 3;
    for (var k = 0; k < n; k++) {
      var c = k % 3, lv = Math.floor(k / 3);
      crate(x + 4 + c * cw, front - 8 - topH / 2 - 18 - lv * 18, cw - 2, 18);
    }
    ov.push(function () { chip('검수 전 ' + left + '줄', x, front + 3, COL.panel); });
  }
  function drawBench() {
    var b = L.bench, x = tx(b.x0), w = (b.x1 - b.x0) * T, front = ty(b.y1);
    bx(x, front - 10, w, 10, COL.fixture, 1.5);
    rr(x, front - 10 - 11, w, 13, 3, COL.shelf, COL.ink, 1.5);
  }
  function drawAisleBoxes(ov) {
    var n = S.world.me.aisle(); if (!n) return;
    var x = tx(L.aisleBox.x) - 30, yb = ty(L.aisleBox.y + 0.3), m = Math.min(6, n);
    for (var k = 0; k < m; k++) crate(x + (k % 2) * 30, yb - 20 - Math.floor(k / 2) * 18, 28, 20);
    ov.push(function () { chip('통로에 쌓인 상자 ' + n, x - 4, yb + 4, COL.redSoft, COL.red); });
  }
  function drawCounter(ov) {
    var me = S.world.me, c = L.counter, x = tx(c.x0), w = (c.x1 - c.x0) * T, front = ty(c.y1), topH = Math.round((c.y1 - c.y0) * T * 0.55);
    bx(x, front - 28, w, 28, COL.fixture, 2);
    rr(x, front - 28 - topH, w, topH + 3, 3, COL.shelfTop, COL.ink, 2);
    L.registers.forEach(function (R, r) {
      var rx = tx(R.x);
      bx(rx - 13, front - 28 - topH - 12, 26, 16, COL.panel, 1.5);
      ctx.fillStyle = COL.fixture; ctx.fillRect(rx - 9, front - 28 - topH - 9, 18, 8);
      var manned = me.staff.some(function (s) { return s.task === 'counter' && s.reg === r && s.state === 'work'; });
      if (!manned) ov.push(function () { txt('빈 계산대', rx, front + 16 + (FS - 1) * 8, 12 * FS, false, COL.sub, 'center'); });
    });
  }
  function drawKiosk() {
    var x = tx(L.kiosk.x), front = ty(L.kiosk.y - 0.35);
    bx(x - 14, front - 44, 28, 44, COL.panel, 2);
    ctx.fillStyle = COL.green; ctx.fillRect(x - 9, front - 38, 18, 13);
  }
  function drawStore() {
    var w = S.world, me = w.me, ov = [];
    // 바깥 벽·바닥
    ctx.fillStyle = COL.wall; ctx.fillRect(OX - 6, OY - 14, SW + 12, SH + 20);
    for (var j = 0; j < L.H; j++) for (var i = 0; i < L.W; i++) {
      ctx.fillStyle = (i + j) % 2 ? COL.floorB : COL.floorA;
      ctx.fillRect(tx(i), ty(j), T, T);
    }
    // 뒷벽 면
    ctx.fillStyle = COL.wallFace; ctx.fillRect(OX, OY - 14, SW, 0.6 * T + 14);
    // 창고 바닥과 벽(오른쪽 벽에 문)
    var rm = L.room;
    ctx.fillStyle = COL.back; ctx.fillRect(tx(0), ty(0), (rm.x1) * T, ty(5.8) - ty(0));
    ctx.fillStyle = COL.wallFace; ctx.fillRect(tx(0), OY - 14, rm.x1 * T, 14);
    ctx.fillStyle = COL.wall;
    ctx.fillRect(tx(4.4), OY - 14, 0.4 * T, ty(4.2) - OY + 14);
    ctx.fillRect(tx(4.4), ty(5.4) - 10, 0.4 * T, ty(6.3) - ty(5.4) + 10);
    ctx.fillRect(tx(0), ty(5.8) - 10, 4.8 * T, ty(6.3) - ty(5.8) + 10);
    // 출입문(아래 벽 유리)과 발판
    ctx.fillStyle = '#CFE3E6'; ctx.fillRect(tx(11.8), ty(12) - 2, 1.6 * T, 8);
    ctx.fillStyle = COL.line; ctx.fillRect(tx(11.9), ty(11.2), 1.4 * T, 0.6 * T);
    // 줄 서는 자리
    ctx.strokeStyle = COL.faint; ctx.setLineDash([4, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(tx(L.queue.x) - 10, ty(L.queue.y) + 6); ctx.lineTo(tx(L.queue.x + 5 * L.queue.dx) + 14, ty(L.queue.y) + 6); ctx.stroke();
    ctx.setLineDash([]);
    // 뒤→앞 순서로 그릴 것들
    var items = [];
    Object.keys(L.shelves).forEach(function (cat) { items.push({ y: L.shelves[cat].y1, fn: function () { drawFixture(cat, ov); } }); });
    items.push({ y: L.rack.y1, fn: function () { drawRack(ov); } });
    items.push({ y: L.pallet.y1, fn: function () { drawPallet(ov); } });
    items.push({ y: L.bench.y1, fn: drawBench });
    items.push({ y: L.aisleBox.y + 0.3, fn: function () { drawAisleBoxes(ov); } });
    items.push({ y: L.counter.y1, fn: function () { drawCounter(ov); } });
    if (me.kiosk) items.push({ y: L.kiosk.y - 0.35, fn: drawKiosk });
    me.customers.forEach(function (c) { items.push({ y: c.y, fn: function () { drawPerson(c, 'cust' + (c.id % 4), false); } }); });
    me.staff.forEach(function (s) { items.push({ y: s.y, fn: function () { drawPerson(s, staffKind(s), true); } }); });
    items.sort(function (a, b) { return a.y - b.y; });
    items.forEach(function (it) { it.fn(); });
    // 위에 얹는 이름표·숫자
    ov.forEach(function (fn) { fn(); });
    var ql = me.lineNow();
    chip('줄 ' + ql + '명', tx(L.queue.x + 5.6 * L.queue.dx), ty(L.queue.y) - 14, ql >= 4 ? COL.redSoft : COL.panel, ql >= 4 ? COL.red : COL.ink);
    if (me.kiosk) txt('키오스크', tx(L.kiosk.x), ty(L.kiosk.y - 0.35) - 50, 12 * FS, false, COL.sub, 'center');
    // 말풍선·팝업·툴팁
    drawBubbles();
    drawPopups();
    drawSlotTooltip();
    // 하루 시작 배너
    if (!MOB && S.banner && S.realT < S.banner.until) {
      var a = Math.min(1, (S.banner.until - S.realT) / 0.4);
      ctx.globalAlpha = a;
      var bw = 340, bxx = OX + SW / 2 - bw / 2, by = OY + SH / 2 - 60;
      card(bxx, by, bw, 110);
      draw(SPR.weather(S.banner.kind, 3), bxx + 20, by + 31);
      txt(S.banner.text, bxx + 90, by + 52, 28, true);
      txt('날씨 ' + S.banner.sub, bxx + 90, by + 82, 17, false, COL.sub);
      ctx.globalAlpha = 1;
    }
  }
  function chip(s, x, y, fill, color) {
    var f = FS, wd = tw(s, 13 * f, true) + 16 * f;
    rr(x, y, wd, 22 * f, 7 * f, fill || COL.panel, color || COL.ink, 1.5 * f);
    txt(s, x + 8 * f, y + 16 * f, 13 * f, true, color || COL.ink);
    return wd;
  }
  function catName(id) { return CATS[CAT_IDX[id]].name; }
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
    var mp = mpos(pt), f = MOB ? 2.1 : 1;
    var p = P[i], me = S.world.me, v = me.inv[i], d = S.world.day;
    var alive = me.alive(v.shelf), dead = v.shelf.length - alive, amb = p.zone === 'amb';
    var lines = [['매대', alive + ' / ' + p.cap + '개'], ['장부(시스템)', v.ledger + '개']];
    if (amb) lines.push(['창고', v.back.length + '개']);
    lines.push(['오늘 판매', (me.sales[i][d] || 0) + '개']);
    if (dead) lines.push(['유통기한 지남', dead + '개']);
    var note = amb ? '매대가 차면 남는 건 창고로 가요' : '창고가 없어요. 자리가 넘치면 버려요';
    var wd = 270 * f, ht = (72 + lines.length * 22 + 44) * f;
    var x = Math.max(OX + 4, Math.min(mp.x + 16, OX + SW - wd - 4)), y = Math.max(OY - 10, Math.min(mp.y + 16, OY + SH - ht - 4));
    if (MOB && mp.y + 16 + ht > OY + SH) y = Math.max(OY - 10, mp.y - ht - 30);
    card(x, y, wd, ht);
    txt(p.name, x + 14 * f, y + 28 * f, 16 * f, true);
    txt('앞줄 ' + p.face + '칸 × 깊이 ' + p.depth + ' = ' + p.cap + '개 자리', x + 14 * f, y + 48 * f, 12 * f, false, COL.sub);
    lines.forEach(function (l, k) {
      var red = (l[0] === '매대' && alive === 0) || l[0] === '유통기한 지남';
      txt(l[0], x + 14 * f, y + (76 + k * 22) * f, 14 * f, false, COL.sub);
      txt(l[1], x + wd - 14 * f, y + (76 + k * 22) * f, 14 * f, true, red ? COL.red : COL.ink, 'right');
    });
    txt(note, x + 14 * f, y + ht - 32 * f, 12 * f, false, COL.sub);
    txt((MOB ? '눌렀어요. 직원이 가서 이 줄을 세요' : '누르면 직원이 가서 이 줄을 세요'), x + 14 * f, y + ht - 12 * f, 12 * f, false, COL.sub);
  }

  // ---------- 사람 ----------
  function staffKind(s) { return s.kind === 'manager' ? 'mgr' : s.kind === 'alba' ? 'alba' : 'temp'; }
  function drawPerson(o, kind, staff) {
    var px = tx(o.x), py = ty(o.y);
    if (staff && S.drag && S.drag.moved && S.drag.s === o) ctx.globalAlpha = 0.35;
    var moving = o.path && o.path.length > 0;
    var legs = moving ? (Math.floor(S.realT * 7 + o.id) % 2 ? 1 : 2) : 0;
    var bob = !moving && staff && o.state === 'work' && Math.floor(S.realT * 3 + o.id) % 2 === 0;
    ctx.fillStyle = 'rgba(52,46,50,0.18)';
    ctx.beginPath(); ctx.ellipse(px, py + 2, 16, 5, 0, 0, Math.PI * 2); ctx.fill();
    draw(SPR.char(kind, legs, bob ? 1 : 0, 3), px - 24, py - 56);
    if (staff) {
      if (o.carry && o.carry.length) crate(px + 6, py - 28, 20, 16);
      energyBar(o, px - 14, py - 64, 28, MOB ? 6 : 4);
      if (S.sel === o) { ctx.strokeStyle = COL.green; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(px, py + 2, 22, 8, 0, 0, Math.PI * 2); ctx.stroke(); }
      if (MOB) hit(px - 36, py - 72, 72, 84, null, { staff: o }); else hit(px - 22, py - 56, 44, 58, null, { staff: o });
    }
    ctx.globalAlpha = 1;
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
      var pc = p.kind === 'green' ? COL.green : COL.red;
      rr(x, y, wd, ht, 10 * f, COL.panel, pc, 3 * f);
      txt(p.text, x + wd / 2, y + 34 * f, 24 * f, true, pc, 'center');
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
    if (id === 'counter') return '줄 ' + me.lineNow() + '명' + (me.kiosk ? ' · 키오스크' : '');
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
    return base + ' · ' + away.map(function (s) { return staffName(s) + ' ' + ({ check: '검수', look: '길 건너', count: '실사' }[s.errand.type] || '심부름') + ' 중'; }).join(', ');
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

  // ---------- 이번 주 카드: 내 숫자만. 길 건너는 둘러보기·조사원으로 ----------
  function weekRows(store, wk, upTo) {
    var s = store.weekSum(wk, upTo);
    return [['순이익', man(s.profit)], ['매출', won(s.sales)], ['운영 지출', '−' + won(s.cost)], ['결품률', pct(s.so)], ['폐기', won(s.waste)], ['떠난 손님', s.lost + '명']];
  }
  function myFans() {
    var w = S.world;
    return w.fans.filter(function (f) { return f.own === 'p' || f.at === 'p'; }).map(function (f) {
      return { name: SD.shortName(P[f.i]), here: f.at === 'p', hearts: f.hearts, won: f.own === 'a' };
    });
  }
  function hearts(n) { var s = ''; for (var k = 0; k < 3; k++) s += k < n ? '♥' : '♡'; return s; }
  function intelLine() {
    var it = S.intel, w = S.world;
    if (!it) return '길 건너 숫자는 안 보여요. 둘러보면 대략, 조사원을 쓰면 정확히 알아요.';
    var when = it.day === w.day ? '오늘 ' + SD.fmtTime(it.t) : (w.day - it.day) + '일 전';
    return (it.type === 'spy' ? '조사원(' : '둘러보기(') + when + '): ' + it.text;
  }
  function doLook() {
    var me = S.world.me;
    if (me.helper('look')) { say('벌써 한 명이 길 건너에 가 있어요.', 'info'); return; }
    var s = me.sendLook();
    say(s ? subj(s) + ' 길 건너를 둘러보러 갔어요(30분).' : '보낼 사람이 없어요.', 'info');
  }
  function doSpy() {
    var me = S.world.me;
    if (!me.hireResearch()) say('시장조사원은 하루 한 번만 불러요.', 'info'); else pullEvents();
  }
  function drawWeekCard() {
    var w = S.world, me = w.me, wk = w.week(), x = RX, y = 84, wd = RW, h = 300;
    card(x, y, wd, h);
    txt('이번 주 · ' + (wk + 1) + '주차', x + 20, y + 34, 19, true);
    txt((w.day % 7 + 1) + '/7일', x + wd - 20, y + 34, 14, false, COL.sub, 'right');
    weekRows(me, wk, w.day).forEach(function (r, k) {
      var ry = y + 64 + k * 24;
      txt(r[0], x + 20, ry, 14, false, COL.sub);
      txt(r[1], x + wd - 20, ry, 16, true, k === 0 ? (me.weekSum(wk, w.day).profit >= 0 ? COL.ink : COL.red) : COL.ink, 'right');
    });
    // 단골
    var fy = y + 206, cx = x + 20;
    txt('단골', cx, fy, 13, false, COL.sub); cx += 36;
    myFans().forEach(function (f) {
      var s = f.here ? f.name + ' ' + hearts(f.hearts) : f.name + ' 떠남';
      var wd2 = tw(s, 12, true) + 12;
      if (cx + wd2 > x + wd - 14) return;
      rr(cx, fy - 15, wd2, 21, 6, f.here ? (f.won ? COL.greenSoft : COL.panel) : COL.redSoft, f.here ? COL.line : COL.red, 1.2);
      txt(s, cx + 6, fy, 12, true, f.here ? (f.hearts < 2 ? COL.red : COL.ink) : COL.red);
      cx += wd2 + 6;
    });
    // 길 건너
    var by = y + 222;
    rr(x + 14, by, wd - 28, 70, 9, COL.orangeSoft);
    var ls = wrap(intelLine(), wd - 206, 12, false), lsz = 12;
    if (ls.length > 3) { lsz = 11; ls = wrap(intelLine(), wd - 206, 11, false); }
    ls.slice(0, 4).forEach(function (l, k) { txt(l, x + 24, by + (ls.length > 3 ? 16 : 19) + k * (ls.length > 3 ? 15 : 17), lsz, false, COL.ink); });
    var busy = !!me.helper('look');
    button(busy ? '둘러보는 중' : '둘러보기', x + wd - 176, by + 8, 74, 54, doLook, { size: 13, disabled: busy || S.scene !== 'play' });
    button('조사원', x + wd - 96, by + 8, 74, 54, doSpy, { size: 13, fill: COL.yellowSoft, disabled: me.spyDay === w.day || S.scene !== 'play' });
    txt('3만 원', x + wd - 59, by + 52, 10, false, COL.sub, 'center');
  }

  // ---------- 발주 카드 ----------
  function arrLabel(arr) { return arr === S.world.day + 1 ? '내일' : '모레'; }
  function orderCounts(arr) {
    var w = S.world, me = w.me, n = 0, pr = 0, ed = 0;
    P.forEach(function (p, i) {
      if (!me.orderable(i, arr)) return;
      n++;
      if (w.promoType(i, arr)) pr++;
      if (me.override[arr] && me.override[arr][i] != null) ed++;
    });
    return { n: n, promo: pr, edited: ed };
  }
  function cycleNote(arr) {
    var me = S.world.me, names = [];
    CATS.forEach(function (c, ci) { if (BY_CAT[ci].some(function (p) { return me.orderable(p.idx, arr); })) names.push(c.name.split('·')[0]); });
    return names.join('·');
  }
  function drawOrderCard() {
    var w = S.world, me = w.me, x = RX, y = 396, wd = RW, h = 176;
    card(x, y, wd, h);
    var arr = me.orderDay(), fw = w.weather.forecast[arr];
    txt(arrLabel(arr) + '(' + wday(arr) + ') 아침 들어올 발주', x + 20, y + 32, 18, true);
    draw(SPR.weather(fw, 2), x + wd - 48, y + 8);
    txt('예보 ' + WNAME[fw], x + wd - 54, y + 31, 13, false, COL.sub, 'right');
    var left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null, red = left != null && left < 60;
    txt(left != null ? '마감까지 ' + fmtDur(left) : '오늘 발주는 마감 · 다음은 내일 10시', x + 20, y + 56, 14, true, red ? COL.red : COL.ink);
    var frac = left != null ? 1 - left / (C.CUTOFF - C.OPEN) : 1;
    rr(x + wd - 118, y + 47, 98, 9, 4.5, '#ECE7E0');
    rr(x + wd - 118, y + 47, Math.max(9, 98 * frac), 9, 4.5, red ? COL.red : COL.fixture);
    var oc = orderCounts(arr);
    fitTxt('이번엔 ' + cycleNote(arr) + ' ' + oc.n + '품목' + (oc.promo ? ' · 행사 ' + oc.promo : '') + (oc.edited ? ' · 고침 ' + oc.edited : ''), x + 20, y + 80, wd - 40, 13, false, COL.sub, 'left', 11);
    outlookLine(me.outlook(arr), x + 20, y + 104, 13, true);
    button('발주서 열기', x + 16, y + h - 54, wd - 32, 40, function () { S.promoOnly = false; openOrder(); }, { fill: COL.green, color: '#FFFDF8' });
  }
  // 자리 전망 한 줄: 상온 창고 n/14상자 · 냉장 남는 자리 n · 냉동 n. 넘치면 빨강
  function outlookParts(o, short) {
    return [
      S.world.rule('storage', S.world.day + 1)
        ? { t: (short ? '창고 ' : '상온 창고 ') + o.amb + '/' + o.room + '상자', bad: o.amb > o.room }
        : { t: short ? '창고 제한 3주차부터' : '상온 창고 제한은 3주차부터', bad: false },
      { t: o.cold.over ? '냉장 ' + o.cold.over + '개 넘침' : (short ? '냉장 자리 ' : '냉장 남는 자리 ') + o.cold.left, bad: o.cold.over > 0 },
      { t: o.frozen.over ? '냉동 ' + o.frozen.over + '개 넘침' : (short ? '냉동 자리 ' : '냉동 남는 자리 ') + o.frozen.left, bad: o.frozen.over > 0 }
    ];
  }
  function outlookLine(o, x, y, size, short) {
    var cx = x;
    if (!short) { txt('들어온 날 아침', cx, y, size, false, COL.sub); cx += tw('들어온 날 아침', size, false) + 8; }
    outlookParts(o, short).forEach(function (pt, k) {
      if (k) { txt('·', cx, y, size, false, COL.sub); cx += tw('·', size, false) + 6; }
      txt(pt.t, cx, y, size, true, pt.bad ? COL.red : COL.ink); cx += tw(pt.t, size, true) + 6;
    });
  }
  function openOrder() {
    if (S.scene !== 'play' && S.scene !== 'dayEnd') return;
    var arr = S.world.me.orderDay();
    S.orderArr = arr; S.orderFrom = S.scene; S.scene = 'order';
    var me = S.world.me;
    if (!BY_CAT[S.ocat || 0].some(function (p) { return me.orderable(p.idx, arr); })) {
      for (var ci = 0; ci < CATS.length; ci++) if (BY_CAT[ci].some(function (p) { return me.orderable(p.idx, arr); })) { S.ocat = ci; break; }
    }
  }

  // ---------- 투자: 공사·준비 시간이 끝나야 들어옴 ----------
  var INVEST = [
    { key: 'kiosk', name: '키오스크', desc: '계산대 한 자리 더 · 분실 조금 늘어요', fee: C.KIOSK_FEE },
    { key: 'rack', name: '창고 선반 한 단', desc: '상온 창고 +' + C.RACK_ADD + '상자', fee: C.RACK_FEE },
    { key: 'cctv', name: 'CCTV', desc: '분실이 크게 줄어요', fee: C.CCTV_FEE },
    { key: 'night', name: '심야 영업', desc: '자정까지 열어요 · 밤 시급 1.5배', fee: 0 }
  ];
  function invState(it) {
    var me = S.world.me, b = me.build;
    if (me[it.key]) return { on: true };
    if (b && b.key === it.key) return { building: true, frac: 1 - b.left / b.total, left: b.left };
    if (b) return { blocked: true };
    return {};
  }
  function invAct(it) {
    var me = S.world.me, st = invState(it);
    if (st.on) { me.removeInvest(it.key); say(it.name + '을(를) 뺐어요.'.replace('을(를)', SD.josa(it.name, '을', '를').slice(it.name.length)), 'info'); return; }
    if (st.building) { me.cancelBuild(); say(it.name + ' 공사를 멈췄어요. 돈은 안 나가요.', 'info'); return; }
    if (me.startBuild(it.key)) say(it.name + ' 공사를 시작했어요. ' + fmtDur(C.BUILD[it.key]) + ' 걸려요(문 연 시간 기준).', 'info');
  }
  function drawInvest() {
    var x = RX, y = 584, wd = RW, h = 268;
    card(x, y, wd, h);
    txt('투자', x + 20, y + 32, 18, true);
    txt('공사가 끝나야 들어와요 · 한 번에 하나', x + 66, y + 31, 12, false, COL.sub);
    INVEST.forEach(function (it, k) {
      var ry = y + 46 + k * 54, st = invState(it);
      rr(x + 14, ry, wd - 28, 48, 9, st.on ? COL.greenSoft : COL.panel, st.on ? COL.green : COL.line, 2);
      txt(it.name, x + 26, ry + 21, 15, true);
      txt(it.fee ? won(it.fee) + '원/일' : '사용료 없음', x + 26 + tw(it.name, 15, true) + 10, ry + 21, 12, false, COL.sub);
      if (st.building) {
        rr(x + 26, ry + 31, 150, 8, 4, '#ECE7E0');
        rr(x + 26, ry + 31, Math.max(8, 150 * st.frac), 8, 4, COL.green);
        txt('남은 ' + fmtDur(st.left), x + 184, ry + 39, 11, false, COL.sub);
      } else txt(it.desc + (st.on ? '' : ' · ' + fmtDur(C.BUILD[it.key])), x + 26, ry + 39, 12, false, COL.sub);
      var lab = st.on ? '빼기' : st.building ? '멈추기' : st.blocked ? '대기' : '짓기';
      button(lab, x + wd - 92, ry + 7, 66, 34, function () { invAct(it); },
        { size: 14, fill: st.on || st.building ? COL.panel : COL.yellowSoft, disabled: st.blocked || S.scene !== 'play' });
    });
  }

  // ---------- 문자중계 ----------
  function tickRed(it) { return /found|caught|complaint|cross|fanLost|aisle|over/.test(it.type) || (it.type === 'talk' && it.bad); }
  function drawTicker() {
    var y = 862;
    ctx.fillStyle = COL.panel; ctx.fillRect(0, y, W, H - y);
    ctx.fillStyle = COL.ink; ctx.fillRect(0, y, W, 2.5);
    var it = S.tick;
    if (!it) return;
    txt(SD.fmtTime(it.t), 28, y + 26, 16, true, COL.sub);
    fitTxt(it.text, 92, y + 26, W - 220, 16, it.big, tickRed(it) ? COL.red : COL.ink);
    txt('중계 ' + S.ticker.length + '줄', W - 28, y + 26, 13, false, COL.faint, 'right');
  }
  function drawPaused() {
    var x = OX + SW / 2 - 130, y = OY + 18;
    rr(x, y, 260, 40, 10, COL.ink);
    txt('일시정지 · Space로 계속', x + 130, y + 26, 16, true, '#FFFDF8', 'center');
  }

  // ---------- 발주서: 오늘 시킬 수 있는 품목만, 행사만 토글 ----------
  function promoOf(i, arr) {
    var w = S.world, ps = w.promosOf(w.week(arr));
    for (var k = 0; k < ps.length; k++) if (ps[k].i === i) return ps[k];
    return null;
  }
  function promoLift(pr) { return '×' + (Math.round(pr.lift * 10) / 10).toFixed(1); }
  function orderLines(arr) {
    var me = S.world.me, lines = [];
    CATS.forEach(function (c, ci) {
      var list = BY_CAT[ci].filter(function (p) { return me.orderable(p.idx, arr) && (!S.promoOnly || promoOf(p.idx, arr)); });
      if (!list.length) return;
      lines.push({ head: ci });
      list.forEach(function (p) { lines.push({ i: p.idx }); });
    });
    return lines;
  }
  function prepPromo(arr) {
    var me = S.world.me, n = 0;
    P.forEach(function (p, i) {
      if (!me.orderable(i, arr) || !promoOf(i, arr)) return;
      me.setOrder(i, arr, Math.max(me.orderQty(i, arr), me.recommend(i, arr, 'base', 1))); n++;
    });
    say(n ? '행사 상품 ' + n + '개를 행사 반응만큼 늘렸어요.' : '이번 발주엔 행사 상품이 없어요.', 'info');
  }
  function noteFor(i, arr, q, wide) {
    var me = S.world.me, p = P[i], fw = S.world.weather.forecast[arr], pr = promoOf(i, arr);
    var ovr = me.overAt(i, arr, q);
    if (ovr) return { t: '자리 넘쳐 ' + ovr + '개 버림', c: COL.red, b: true };
    if (pr) return { t: pr.type + ' ' + promoLift(pr) + (wide && pr.why.length ? ' · ' + pr.why.join(' · ') : ''), c: COL.ink, b: true, promo: pr };
    var m = SD.wMult(p, fw, arr) * SD.WEATHER[fw].traffic;
    if (Math.abs(m - 1) > 0.08) return { t: (m > 1 ? '예보로 더 나감 ×' : '예보로 덜 나감 ×') + (Math.round(m * 100) / 100), c: m > 1 ? COL.ink : COL.sub, b: false };
    return null;
  }
  function drawOrderSheet() {
    var w = S.world, me = w.me, arr = S.orderArr;
    if (me.orderDay() !== arr) { arr = S.orderArr = me.orderDay(); }
    var x = 48, y = 28, wd = W - 96, h = H - 56;
    card(x, y, wd, h);
    var fw = w.weather.forecast[arr];
    txt('발주서', x + 28, y + 46, 28, true);
    txt((arr + 1) + '일째(' + wday(arr) + ') 아침 입고 · 마감 ' + (arr === w.day + 1 ? '오늘' : '내일') + ' 오전 10시', x + 140, y + 44, 16, false, COL.sub);
    draw(SPR.weather(fw, 2), x + 520, y + 20);
    txt('그날 예보 ' + WNAME[fw], x + 560, y + 44, 16, true);
    fitTxt('이번엔 ' + cycleNote(arr) + '를 시켜요. 매일: 도시락·김밥·유제품·빵 / 이틀마다: 음료·주류·라면·과자·아이스크림 / 사흘마다: 생활용품', x + 28, y + 74, wd - 56, 14, false, COL.sub, 'left', 12);
    outlookLine(me.outlook(arr), x + 28, y + 102, 15);
    txt('추천은 최근 판매·장부·요일로만 계산해요. 날씨·행사는 몰라요.', x + wd - 28, y + 102, 13, false, COL.sub, 'right');
    // 위 버튼: 전체 / 행사만, 행사 대비, 되돌리기, 닫기
    var bx = x + wd - 620;
    [['전체', false], ['행사만', true]].forEach(function (b, k) {
      var on = S.promoOnly === b[1];
      button(b[0], bx + k * 86, y + 20, 80, 40, function () { S.promoOnly = b[1]; },
        { fill: on ? COL.ink : COL.panel, color: on ? '#FFFDF8' : COL.ink, size: 15, flat: true });
    });
    button('행사 대비', bx + 182, y + 20, 110, 40, function () { prepPromo(arr); }, { size: 15, fill: COL.yellowSoft });
    button('추천대로', bx + 300, y + 20, 120, 40, function () { delete me.override[arr]; }, { size: 15 });
    button('닫기', bx + 430, y + 20, 160, 40, closeOrder, { size: 16, fill: COL.green, color: '#FFFDF8' });
    var lines = orderLines(arr), top = y + 140;
    if (!lines.length) {
      txt(S.promoOnly ? (w.week(arr) < 1 ? '본사 행사는 2주차부터 시작해요.' : '이번 발주에 들어가는 행사 상품이 없어요.') : '이번엔 시킬 품목이 없어요.', x + 28, top + 20, 17, false, COL.sub);
      return;
    }
    // 행사만: 한 줄로 넓게(이유까지)
    var cols = S.promoOnly ? 1 : 2, half = lines.length;
    if (cols === 2) {
      var bestMax = 1e9;
      lines.forEach(function (ln, k) { if (ln.head != null && k > 0) { var m = Math.max(k, lines.length - k); if (m < bestMax) { bestMax = m; half = k; } } });
      if (bestMax === 1e9) { cols = 1; half = lines.length; }
    }
    var rows = cols === 2 ? Math.max(half, lines.length - half) : lines.length;
    var colW = cols === 2 ? (wd - 84) / 2 : wd - 56, lh = Math.min(28, (y + h - 18 - top) / rows);
    for (var col = 0; col < cols; col++) {
      var cx = x + 28 + col * (colW + 28);
      var heads = ['상품', '자리', '장부', '매대', '어제', '추천', '발주', '메모'];
      var hxs = [0, 190, 240, 295, 350, 410, 500, colW - 4];
      heads.forEach(function (hd, k) { txt(hd, cx + hxs[k], top - 8, 12, false, COL.sub, k === 0 ? 'left' : (k === 7 ? 'right' : 'center')); });
      var part = col === 0 ? lines.slice(0, half) : lines.slice(half);
      part.forEach(function (ln, k) { orderRow(ln, cx, top + k * lh, colW, lh, arr, k, cols === 1); });
    }
  }
  function orderRow(ln, cx, ly, colW, lh, arr, k, wide) {
    var w = S.world, me = w.me;
    if (ln.head != null) {
      var cat = CATS[ln.head];
      ctx.fillStyle = '#F1EDE7'; ctx.fillRect(cx - 6, ly + 1, colW + 10, lh - 2);
      txt(cat.name, cx, ly + lh / 2 + 5, 14, true);
      txt({ 1: '매일', 2: '이틀마다', 3: '사흘마다' }[BY_CAT[ln.head][0].cycle] || '', cx + tw(cat.name, 14, true) + 10, ly + lh / 2 + 5, 12, false, COL.sub);
      button('−20%', cx + colW - 128, ly + 1, 60, lh - 3, function () { catScale(ln.head, arr, 0.8); }, { size: 12, flat: true });
      button('+20%', cx + colW - 62, ly + 1, 60, lh - 3, function () { catScale(ln.head, arr, 1.2); }, { size: 12, flat: true });
      return;
    }
    var i = ln.i, p = P[i], v = me.inv[i], mid = ly + lh / 2 + 5;
    var q = me.orderQty(i, arr), r = me.recommend(i, arr, 'base'), ed = me.override[arr] && me.override[arr][i] != null && q !== r;
    var alive = me.shelfAlive(i);
    var yest = w.day > 0 ? (me.sales[i][w.day - 1] || 0) : '−';
    var pr = promoOf(i, arr), nx = cx;
    if (pr) { tag(cx, mid - 12, 0.9); nx += 22; }
    fitTxt(p.name, nx, mid, 186 - (nx - cx), 14, ed, ed ? COL.green : COL.ink, 'left', 11);
    txt(String(p.cap), cx + 190, mid, 13, false, COL.sub, 'center');
    txt(String(v.ledger), cx + 240, mid, 14, false, COL.ink, 'center');
    txt(String(alive), cx + 295, mid, 14, alive === 0, alive === 0 ? COL.red : COL.ink, 'center');
    txt(String(yest), cx + 350, mid, 14, false, COL.sub, 'center');
    txt(String(r), cx + 410, mid, 14, false, COL.sub, 'center');
    button('−', cx + 452, ly + 1, 24, lh - 3, function () { me.setOrder(i, arr, q - 1); }, { size: 14, flat: true });
    var ovr = me.overAt(i, arr, q);
    txt(String(q), cx + 500, mid, 15, true, ovr ? COL.red : ed ? COL.green : COL.ink, 'center');
    button('+', cx + 524, ly + 1, 24, lh - 3, function () { me.setOrder(i, arr, q + 1); }, { size: 14, flat: true });
    var nt = noteFor(i, arr, q, wide);
    if (nt) fitTxt(nt.t, cx + 560, mid, colW - 564, 12, nt.b, nt.c, 'left', 11);
    if (k % 2 === 1) { ctx.fillStyle = 'rgba(52,46,50,0.03)'; ctx.fillRect(cx - 6, ly, colW + 10, lh); }
  }
  function catScale(ci, arr, f) {
    var me = S.world.me;
    BY_CAT[ci].forEach(function (p) {
      if (!me.orderable(p.idx, arr)) return;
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
  // 하루 끝 원인 정리: 결과마다 왜 그랬는지 한 줄씩(숨은 규칙도 여기서 드러남)
  function dayCauses(d) {
    var me = S.world.me, a = me.stats[d], out = [], why = a.soWhy || {};
    function join(list) { return list.filter(function (x) { return x[1] > 0; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(' · '); }
    if (a.stockouts) out.push({ k: '결품 ' + a.stockouts + '번', t: join([['장부 어긋남', why.ledger || 0], ['창고엔 있는데 진열 못함', why.shelve || 0], ['발주 모자람', why.order || 0], ['행사 상품', a.promoSO || 0]]) });
    var other = Math.max(0, a.expWaste - a.fifoWaste);
    if (a.wasteUnits) out.push({ k: '폐기 ' + a.wasteUnits + '개', t: join([['유통기한', other], ['안쪽 것부터 팔려 기한 넘김', a.fifoWaste], ['냉장·냉동 자리 넘침', a.overWaste], ['냉장 상자 못 넣음', a.lateWaste]]) });
    var noGoods = Math.max(0, a.lost - a.lostQueue - a.lostAisle);
    if (a.lost) out.push({ k: '떠난 손님 ' + a.lost + '명', t: join([['물건 없음', noGoods], ['줄이 김', a.lostQueue], ['통로 막힘', a.lostAisle]]) });
    if (a.fanMiss) out.push({ k: '단골 실망 ' + a.fanMiss + '번', t: '단골이 찾던 상품이 없었어요. 세 번 연속이면 길 건너로 가요.' });
    var slip = join([['지친 검수가 놓친 줄', a.checkSlip], ['지친 계산이 안 찍은 것', a.scanSlip]]);
    if (slip) out.push({ k: '피곤해서', t: slip });
    var good = join([['실사로 고친 장부', a.found], ['검수로 잡은 줄', a.caught], ['마감 할인 판매', a.discUnits || 0]]);
    if (good) out.push({ k: '잘한 것', t: good, good: true });
    return out;
  }
  // 다음 날 해 볼 것: 가장 큰 원인 하나에 맞춘 한 줄
  function nextTip(d) {
    var me = S.world.me, a = me.stats[d], why = a.soWhy || {}, c = [];
    c.push([(why.ledger || 0) * 1.2, '빈 칸 위 빨간 "장부 N"을 눌러 실사해요. 한가한 오후가 좋아요.']);
    c.push([why.shelve || 0, '아침 진열이 밀려요. 아침엔 진열에 사람을 더 두거나 단기 알바를 불러요.']);
    c.push([(why.order || 0) * 0.8, '발주서에서 예보 영향이 큰 줄을 늘려요.']);
    c.push([(a.promoSO || 0) * 1.0, '발주서 "행사만"을 눌러 행사 상품을 미리 늘려요. 행사 상품이 없으면 손님이 더 실망해요.']);
    c.push([(a.fanMiss || 0) * 25, '단골이 찾는 상품은 넉넉히 둬요. 이번 주 카드에 단골 믿음(♥)이 나와요.']);
    c.push([(a.overWaste + a.lateWaste) * 0.8, '발주서의 빨간 "버림" 숫자가 0이 되게 냉장·냉동을 줄여요.']);
    c.push([a.lostQueue * 1.5, '점심·저녁엔 계산대 두 자리를 다 채워요.']);
    c.push([a.lostAisle * 2, '창고가 넘쳐요. 상온 발주를 줄이거나 창고 선반을 지어요.']);
    c.push([(a.checkSlip + a.scanSlip) * 3, '지친 직원은 잠깐 휴식 칸에 놓아요. 피곤하면 실수가 나요.']);
    c.push([(a.expWaste) * 0.3, '유통기한 알림에 "남을 듯"이 많으면 마감 할인을 해 보세요. 버릴 걸 팔고, 할인 보러 온 손님이 다른 것도 사요.']);
    c.sort(function (x, y) { return y[0] - x[0]; });
    return c[0][0] > 0 ? c[0][1] : '좋았어요. 내일도 이렇게 해 봐요.';
  }
  function dayCost(me, d) {   // 인건비 + 가맹 본부 몫 + 임대료 + 전기료 + 투자 사용료
    var a = me.stats[d];
    return a.labor + me.royalty(d) + (a.rent || 0) + (a.power || 0) + (a.fees || 0) + (a.intel || 0);
  }
  function dayRows(d) {
    var me = S.world.me, a = me.stats[d];
    return [
      ['오늘 순이익', man(me.profit(d)), me.profit(d) < 0],
      ['매출', won(a.sales) + '원'],
      ['결품', a.stockouts + '번 · ' + pct(soRate(me, d)), soRate(me, d) > 0.25],
      ['폐기', won(a.waste) + '원'],
      ['떠난 손님', a.lost + '명'],
      ['운영 지출', '−' + won(dayCost(me, d)) + '원']
    ];
  }
  function missionNow() {
    var w = S.world, r = w.missionValue(w.me, w.week(), w.day), ms = missionShort(r);
    return '본사 미션 "' + r.m.text + '" · 지금 ' + ms.vs + (ms.done ? ' 달성' : ms.fail ? ' 넘음' : '');
  }
  function drawDayEnd() {
    var w = S.world, me = w.me, d = w.day;
    var wd = 800, h = 720, x = W / 2 - wd / 2, y = H / 2 - h / 2;
    card(x, y, wd, h);
    txt(dayLabel(d) + ' 마감', x + 32, y + 52, 28, true);
    draw(SPR.weather(w.weather.actual[d], 2), x + wd - 70, y + 22);
    dayRows(d).forEach(function (r, k) {
      var col = k % 2, row = Math.floor(k / 2), rx = x + 32 + col * 376, ry = y + 104 + row * 40;
      ctx.fillStyle = COL.line; ctx.fillRect(rx, ry + 12, 352, 1);
      txt(r[0], rx, ry, 16, false, COL.sub);
      txt(r[1], rx + 352, ry, 19, true, r[2] ? COL.red : COL.ink, 'right');
    });
    txt('왜 이렇게 됐나', x + 32, y + 250, 17, true);
    dayCauses(d).slice(0, 6).forEach(function (c, k) {
      var ry = y + 282 + k * 28;
      txt(c.k, x + 32, ry, 15, true, c.good ? COL.green : COL.ink);
      fitTxt(c.t, x + 172, ry, wd - 204, 15, false, COL.ink, 'left', 12);
    });
    rr(x + 24, y + h - 220, wd - 48, 50, 9, COL.yellowSoft, COL.yellow, 1.5);
    txt('내일 해 볼 것', x + 40, y + h - 189, 15, true);
    fitTxt(nextTip(d), x + 150, y + h - 189, wd - 196, 15, false, COL.ink, 'left', 12);
    var nd = d + 1, fw = w.weather.forecast[nd];
    rr(x + 24, y + h - 158, wd - 48, 76, 9, '#F1EDE7');
    draw(SPR.weather(fw, 2), x + 36, y + h - 150);
    fitTxt('내일(' + wday(nd) + ') 예보 ' + WNAME[fw] + ' · 아침 ' + (me.orders[nd] ? me.orders[nd].reduce(function (s, q) { return s + q; }, 0) : 0) + '개 입고 예정', x + 80, y + h - 128, wd - 120, 15, false);
    fitTxt(missionNow(), x + 80, y + h - 100, wd - 120, 14, false, COL.sub);
    var wkEnd = w.weekEnd();
    button('발주서 보기', x + 24, y + h - 64, 220, 46, openOrder, { size: 17 });
    button(wkEnd ? (w.week() + 1) + '주차 결산 보기' : (nd + 1) + '일째 시작', x + wd - 284, y + h - 64, 260, 46, afterDay, { fill: COL.green, color: '#FFFDF8', size: 18 });
  }

  // ---------- 주간 결산: 여기서만 길 건너와 견줌(부드럽게) ----------
  function softGap(gap) {
    var a = Math.abs(gap);
    if (a < 20000) return '두 가게가 거의 비슷하게 남겼어요';
    if (gap > 0) return a > 300000 ? '우리 가게가 ' + man(a).slice(1) + ' 넉넉히 더 남겼어요' : '우리 가게가 ' + man(a).slice(1) + ' 조금 더 남겼어요';
    return a > 300000 ? '이번 주는 길 건너가 ' + man(a).slice(1) + ' 더 남겼어요' : '이번 주는 길 건너가 ' + man(a).slice(1) + ' 조금 더 남겼어요';
  }
  function weekCompare(wk) {
    var w = S.world, a = w.me.weekSum(wk), b = w.ai.weekSum(wk);
    return {
      a: a, b: b, head: softGap(a.profit - b.profit),
      rows: [['순이익', man(a.profit), man(b.profit)], ['매출', won(a.sales), won(b.sales)],
        ['본부 운영 지원', '+' + won(a.support), '+' + won(b.support)],
        ['인건비', neg(a.labor), neg(b.labor)], ['가맹 본부 몫', neg(a.royalty), neg(b.royalty)],
        ['임대료', neg(a.rent), neg(b.rent)], ['전기료', neg(a.power), neg(b.power)],
        ['폐기', neg(a.waste), neg(b.waste)], ['결품률', pct(a.so), pct(b.so)], ['떠난 손님', a.lost + '명', b.lost + '명']],
      cost: 6   // 3번째~8번째 줄(지원금·인건비·본부 몫·임대료·전기료·폐기)은 돈이 들고 나는 줄
    };
  }
  function neg(n) { return n ? '−' + won(n) : '0'; }
  function weekWhy(wk) {   // 길 건너와 가장 크게 갈린 곳
    var w = S.world, A = 0, B = 0, parts = {};
    function add(store, sign) {
      for (var d = wk * 7; d < wk * 7 + 7; d++) {
        var s = store.stats[d]; if (!s) continue;
        parts['판매 이익'] = (parts['판매 이익'] || 0) + sign * (s.sales - s.cogs - store.royalty(d));   // 본부 몫을 뗀 점주 몫
        parts['폐기'] = (parts['폐기'] || 0) - sign * s.waste;
        parts['장부 손실'] = (parts['장부 손실'] || 0) - sign * (s.shrink + s.missBilled);
        parts['인건비·사용료'] = (parts['인건비·사용료'] || 0) - sign * (s.labor + s.fees + (s.intel || 0));
      }
    }
    add(w.me, 1); add(w.ai, -1);
    var list = Object.keys(parts).map(function (k) { return [k, parts[k]]; }).sort(function (x, y) { return x[1] - y[1]; });
    var lo = list[0], hi = list[list.length - 1], out = [];
    if (hi[1] > 10000) out.push(hi[0] + '에서 ' + man(hi[1]).slice(1) + ' 더 남김');
    if (lo[1] < -10000) out.push(lo[0] + '에서 ' + man(-lo[1]).slice(1) + ' 덜 남김');
    return out.join(' · ');
  }
  function takeReward(key) {
    var w = S.world, wk = w.week();
    w.rewardTaken = w.rewardTaken || {};
    if (w.rewardTaken[wk]) return;
    w.me.takeReward(key); w.rewardTaken[wk] = key;
    pullEvents(); saveGame();
  }
  function rewardRemaining(k) { return SD.REWARDS[k]; }
  function nextWeekInfo(wk) {
    var w = S.world, n = wk + 1, m = w.mission(n), ps = w.promosOf(n);
    return { mission: m.text, promos: ps.map(function (x) { return { name: P[x.i].name, type: x.type, lift: promoLift(x), why: x.why[0] || '보통 반응' }; }), rule: WEEK_HINT[n] ? WEEK_HINT[n].split('. ')[0] + '.' : null };
  }
  function finishFromWeek() { S.scene = 'result'; finishGame(); clearSave(); }
  function drawWeek() {
    var w = S.world, wk = w.week(), me = w.me;
    var wd = 1180, h = 820, x = W / 2 - wd / 2, y = H / 2 - h / 2;
    card(x, y, wd, h);
    txt((wk + 1) + '주차 결산', x + 32, y + 52, 30, true);
    txt((wk * 7 + 1) + '~' + (wk * 7 + 7) + '일째 · ' + SD.AREAS[w.area].name + ' · 길 건너 ' + AI_NAMES[w.aiLevel], x + 210, y + 50, 15, false, COL.sub);
    // 왼쪽: 이번 주 숫자(나 vs 길 건너)
    var cmp = weekCompare(wk), lx = x + 32, lw = 520;
    rr(lx - 8, y + 78, lw + 16, 56, 10, cmp.a.profit >= cmp.b.profit ? COL.greenSoft : COL.orangeSoft);
    fitTxt(cmp.head, lx + 6, y + 114, lw - 12, 21, true, cmp.a.profit >= cmp.b.profit ? COL.green : COL.orange);
    txt('우리', lx + 360, y + 166, 15, true, COL.green, 'right');
    txt('길 건너', lx + lw, y + 166, 15, true, COL.orange, 'right');
    cmp.rows.forEach(function (r, k) {
      var ry = y + 194 + k * 29;
      ctx.fillStyle = COL.line; ctx.fillRect(lx, ry - 20, lw, 1);
      var c = k >= 2 && k < 2 + cmp.cost;   // 나가는 돈은 이름을 한 칸 들여 묶어 보여 줌
      txt(r[0], lx + (c ? 14 : 0), ry, 15, false, COL.sub);
      txt(r[1], lx + 360, ry, 17, !c, COL.ink, 'right');
      txt(r[2], lx + lw, ry, 17, !c, COL.ink, 'right');
    });
    var why = weekWhy(wk);
    if (why) fitTxt('크게 갈린 곳: ' + why, lx, y + 488, lw, 14, false, COL.sub);
    // 미션 결과
    var ml = w.missionLog[wk] || {}, mine = ml.p || {}, mm = w.mission(wk);
    rr(lx - 8, y + 504, lw + 16, 74, 10, mine.ok ? COL.greenSoft : '#F1EDE7');
    txt('본사 미션 · ' + mm.text, lx + 6, y + 532, 15, true);
    var mv = missionShort({ m: mm, v: mine.v || 0, ok: mine.ok });
    txt(mine.ok ? '달성했어요 · 장려금 ' + won(C.MISSION_BONUS) + '원' : '이번 주는 못 했어요 · 결과 ' + mv.vs, lx + 6, y + 562, 16, true, mine.ok ? COL.green : COL.ink);
    if (ml.a) txt('길 건너는 ' + (ml.a.ok ? '달성' : '못 함'), lx + lw, y + 562, 13, false, COL.sub, 'right');
    // 단골
    var fy = y + 610, cx = lx;
    txt('단골', cx, fy, 15, true); cx += 46;
    myFans().forEach(function (f) {
      var s = f.here ? f.name + ' ' + hearts(f.hearts) : f.name + ' 길 건너로';
      var wd2 = tw(s, 13, true) + 14;
      if (cx + wd2 > lx + lw) return;
      rr(cx, fy - 17, wd2, 24, 7, f.here ? COL.panel : COL.redSoft, f.here ? COL.line : COL.red, 1.2);
      txt(s, cx + 7, fy, 13, true, f.here ? COL.ink : COL.red);
      cx += wd2 + 6;
    });
    // 오른쪽 위: 보상 고르기
    var rx = x + 600, rw = wd - 632, taken = (w.rewardTaken || {})[wk];
    txt('이번 주 보상 · 하나 골라요', rx, y + 100, 18, true);
    me.rewardOptions(wk).forEach(function (k, j) {
      var ry = y + 116 + j * 78, R = SD.REWARDS[k], on = taken === k;
      rr(rx, ry, rw, 68, 10, on ? COL.greenSoft : COL.panel, on ? COL.green : COL.line, 2);
      txt(R.name, rx + 16, ry + 28, 17, true, on ? COL.green : COL.ink);
      txt(R.desc, rx + 16, ry + 52, 14, false, COL.sub);
      if (!taken) button('고르기', rx + rw - 106, ry + 15, 90, 38, function () { takeReward(k); }, { size: 15, fill: COL.yellowSoft });
      else if (on) txt('골랐어요', rx + rw - 16, ry + 40, 15, true, COL.green, 'right');
    });
    // 오른쪽 아래: 다음 주 미리 보기
    var nw = nextWeekInfo(wk), ny = y + 372;
    rr(rx - 8, ny, rw + 16, 300, 10, '#F1EDE7');
    txt((wk + 2) + '주차 미리 보기', rx + 6, ny + 30, 17, true);
    fitTxt('본사 미션: ' + nw.mission, rx + 6, ny + 58, rw - 12, 15, false);
    if (nw.rule) fitTxt('새 규칙: ' + nw.rule, rx + 6, ny + 84, rw - 12, 14, false, COL.sub, 'left', 12);
    txt('본사 행사(지금 공지)', rx + 6, ny + 116, 15, true);
    if (!nw.promos.length) txt('다음 주 행사는 없어요.', rx + 6, ny + 142, 14, false, COL.sub);
    nw.promos.forEach(function (pr, k) {
      var py = ny + 144 + k * 30;
      tag(rx + 6, py - 13, 0.9);
      fitTxt(pr.name, rx + 30, py, 170, 14, true);
      txt(pr.type, rx + 210, py, 14, true);
      txt(pr.lift, rx + 262, py, 14, true, COL.ink);
      fitTxt(pr.why, rx + 310, py, rw - 316, 13, false, COL.sub, 'left', 11);
    });
    button('여기서 마치기', x + 32, y + h - 72, 220, 50, finishFromWeek, { size: 17 });
    button((wk + 2) + '주차 시작', x + wd - 312, y + h - 72, 280, 50, function () { nextDay(); },
      { fill: COL.green, color: '#FFFDF8', size: 19, disabled: !taken });
    if (!taken) txt('보상을 고르면 다음 주로 가요', x + wd - 330, y + h - 40, 14, false, COL.sub, 'right');
  }

  // ---------- 마치기: 몇 주를 했든 그때까지 결과 ----------
  function finishGame() {
    var w = S.world, me = w.me, ai = w.ai, weeks = w.week() + 1;
    var r = { me: me.totalProfit(), ai: ai.totalProfit(), weeks: weeks };
    var lines = [];
    var soMe = soRate(me), soAi = soRate(ai);
    var catSO = {}; me.stats.forEach(function (s) { if (s.catSO) for (var k in s.catSO) catSO[k] = (catSO[k] || 0) + s.catSO[k]; });
    var topCat = Object.keys(catSO).sort(function (a, b) { return catSO[b] - catSO[a]; })[0];
    lines.push('결품률 우리 ' + pct(soMe) + ' · 길 건너 ' + pct(soAi) + '. 가장 많이 빈 곳은 ' + (topCat ? catName(topCat) : '없음') + '이에요.');
    var leaks = [
      ['폐기', sumStat(me, 'waste'), '유통기한이 지나 버린 상품'],
      ['안 온 물건 값', sumStat(me, 'missBilled'), '검수를 안 한 날 청구서대로 낸 돈'],
      ['분실', sumStat(me, 'shrink'), '어느새 사라진 상품']
    ].sort(function (a, b) { return b[1] - a[1]; });
    lines.push('가장 많이 샌 돈: ' + leaks[0][0] + ' ' + won(leaks[0][1]) + '원(' + leaks[0][2] + ').');
    var mOk = 0; for (var k = 0; k < weeks; k++) if (w.missionLog[k] && w.missionLog[k].p.ok) mOk++;
    lines.push('본사 미션 ' + weeks + '번 중 ' + mOk + '번 달성 · 실사로 찾은 장부 어긋남 ' + sumStat(me, 'found') + '건 · 단골 실망 ' + sumStat(me, 'fanMiss') + '번.');
    var field;
    if (sumStat(me, 'promoSO') > 150) field = '현장에서는 본사 행사 공지를 보면 그 주 첫 발주부터 행사 상품을 늘립니다. 행사 상품이 비면 손님이 더 실망해요.';
    else if (leaks[0][0] === '안 온 물건 값') field = '현장에서는 입고 때 수량을 확인하고, 안 온 건 그 자리에서 청구에서 뺍니다.';
    else if (leaks[0][0] === '폐기') field = '현장에서는 유통기한이 다가오는 상품을 저녁에 할인해 팔고, 진열할 때 오래된 걸 앞으로 둡니다.';
    else if (leaks[0][0] === '분실') field = '현장에서는 장부엔 있는데 매대가 빈 품목을 따로 뽑아 실사부터 합니다. 자동 발주는 장부를 믿기 때문이에요.';
    else field = '현장에서는 비 예보가 나오면 전날 발주에 우산·컵라면을 미리 늘립니다. 오늘 비가 와도 오늘 발주는 내일 들어오니까요.';
    var wkLine = '';
    for (k = 0; k < weeks; k++) wkLine += me.weekSum(k).profit >= ai.weekSum(k).profit ? '🟩' : '🟧';
    var share = 'STORE DUEL ' + S.seed + ' · ' + SD.AREAS[w.area].name + ' · ' + AI_NAMES[w.aiLevel] + '\n' + weeks + '주 · ' + wkLine + '\n결품률 ' + pct(soMe) + ' · 미션 ' + mOk + '/' + weeks + '\n우리 ' + man(r.me) + ' · 길 건너 ' + man(r.ai);
    saveRecord(r);
    S.resultCache = { r: r, lines: lines, field: field, share: share };
  }
  function drawResult() {
    var w = S.world, R = S.resultCache; if (!R) { finishGame(); R = S.resultCache; }
    var x = 48, y = 28, wd = W - 96, h = H - 56;
    card(x, y, wd, h);
    draw(SPR.trophy(4), x + 32, y + 30);
    txt(R.r.weeks + '주 운영을 마쳤어요', x + 112, y + 66, 32, true);
    txt(softGap(R.r.me - R.r.ai).replace('이번 주는 ', ''), x + 112, y + 100, 17, false, COL.sub);
    txt('우리 순이익 ' + won(R.r.me) + '원', x + 32, y + 168, 26, true, COL.green);
    txt('길 건너 ' + won(R.r.ai) + '원', x + 32, y + 204, 20, true, COL.orange);
    // 주별 표
    var tx0 = x + 32, ty0 = y + 250;
    txt('주', tx0, ty0, 14, false, COL.sub); txt('우리', tx0 + 200, ty0, 14, false, COL.green, 'right'); txt('길 건너', tx0 + 320, ty0, 14, false, COL.orange, 'right'); txt('미션', tx0 + 420, ty0, 14, false, COL.sub, 'right');
    for (var k = 0; k < R.r.weeks && k < 10; k++) {
      var ry = ty0 + 30 + k * 28, ml = w.missionLog[k];
      txt((k + 1) + '주차', tx0, ry, 15, false);
      txt(man(w.me.weekSum(k).profit), tx0 + 200, ry, 15, true, COL.ink, 'right');
      txt(man(w.ai.weekSum(k).profit), tx0 + 320, ry, 15, true, COL.ink, 'right');
      txt(ml ? (ml.p.ok ? '달성' : '−') : '', tx0 + 420, ry, 15, true, ml && ml.p.ok ? COL.green : COL.sub, 'right');
    }
    var sy = y + h - 130;
    button(S.copied > S.realT ? '복사했어요' : '결과 복사', x + 32, sy, 210, 48, copyShare, { size: 16 });
    button('처음으로', x + 262, sy, 210, 48, function () { S.scene = 'start'; }, { fill: COL.green, color: '#FFFDF8', size: 16 });
    var rec = S.records[recKey()];
    if (rec) txt('같은 조건 ' + rec.plays + '판째 · 최고 ' + won(rec.best) + '원', x + 32, sy + 76, 13, false, COL.sub);
    // 복기
    var bx = x + 560, by = y + 40, bw = wd - 600;
    txt('복기', bx, by + 22, 20, true);
    var cy = by + 62;
    R.lines.forEach(function (l, k) {
      wrap((k + 1) + '. ' + l, bw, 16, false).forEach(function (s, j) { txt((j ? '    ' : '') + s, bx, cy, 16, false); cy += 26; });
      cy += 10;
    });
    var fl = wrap(R.field, bw - 32, 16, true);
    rr(bx - 8, cy, bw + 16, fl.length * 26 + 30, 9, COL.yellowSoft);
    fl.forEach(function (s, j) { txt(s, bx + 8, cy + 30 + j * 26, 16, true); });
  }
  function copyShare() {
    var t = S.resultCache.share;
    try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) { }
    S.copied = S.realT + 2;
  }

  // ---------- 시작 화면: 상권·길 건너 AI 고르기, 이어 하기 ----------
  function pickRow(x, y, wd, h, items, cur, onPick, size) {
    var bw = (wd - (items.length - 1) * 10) / items.length;
    items.forEach(function (it, k) {
      var on = it[0] === cur;
      button(it[1], x + k * (bw + 10), y, bw, h, function () { onPick(it[0]); },
        { fill: on ? COL.ink : COL.panel, color: on ? '#FFFDF8' : COL.ink, stroke: on ? COL.ink : COL.line, size: size || 17, flat: true });
    });
  }
  function drawStart() {
    S.seed = S.seed || todaySeed();
    var wth = makeForecast();
    var x = W / 2 - 560, y = 50, wd = 1120, h = 800;
    card(x, y, wd, h);
    rr(x + 40, y + 36, 250, 60, 12, COL.ink);
    txt('STORE DUEL', x + 165, y + 77, 30, true, '#FFFDF8', 'center');
    txt('편의점 점장', x + 312, y + 76, 26, true);
    txt('오늘의 매장 · ' + S.seed, x + 40, y + 132, 16, false, COL.sub);
    // 상권
    txt('어디에 열까요', x + 40, y + 180, 18, true);
    pickRow(x + 40, y + 196, 500, 50, AREA_KEYS.map(function (k) { return [k, SD.AREAS[k].name]; }), S.area, function (k) { S.area = k; });
    fitTxt(SD.AREAS[S.area].desc, x + 40, y + 274, 500, 15, false, COL.sub);
    // 길 건너 AI
    txt('길 건너 점장', x + 40, y + 326, 18, true);
    pickRow(x + 40, y + 342, 500, 50, [[1, '신입'], [2, '경력'], [3, '본사 AI']], S.aiLevel, function (k) { S.aiLevel = k; });
    txt(AI_NAMES[S.aiLevel] + ' · ' + AI_DESC[S.aiLevel], x + 40, y + 420, 15, false, COL.sub);
    // 첫 주 예보
    txt('첫 주 예보', x + 40, y + 474, 17, true);
    txt('가끔 빗나가요', x + 140, y + 474, 14, false, COL.sub);
    wth.slice(0, 7).forEach(function (k, d) {
      var cx = x + 40 + d * 72;
      rr(cx, y + 490, 64, 92, 10, COL.panel, COL.line, 2);
      txt(DOW[(S.startDow + d) % 7], cx + 32, y + 512, 14, false, COL.sub, 'center');
      draw(SPR.weather(k, 2), cx + 16, y + 520);
      txt(WNAME[k], cx + 32, y + 572, 13, true, COL.ink, 'center');
    });
    // 오른쪽: 하는 법·한 판 흐름
    var ax = x + 600, aw = wd - 640;
    txt('하는 법', ax, y + 180, 18, true);
    var how = [
      '직원을 끌어다 계산·진열·휴식에 놓아요. 일하면 기력이 줄어요.',
      '오전 10시까지 발주서를 고치면 다음 날 아침에 들어와요. 추천은 날씨·행사를 몰라요.',
      '입고·유통기한 알림이 뜨면 검수나 마감 할인을 정해요. 빈 매대를 누르면 실사해요.',
      '손님 혼잣말과 위 줄 상태값에 힌트가 있어요.'
    ];
    how.forEach(function (s, k) {
      var ly = y + 200 + k * 58;
      rr(ax, ly, 30, 30, 8, COL.greenSoft, COL.green, 2);
      txt(String(k + 1), ax + 15, ly + 21, 16, true, COL.green, 'center');
      wrap(s, aw - 44, 15, false).slice(0, 2).forEach(function (l, j) { txt(l, ax + 44, ly + 19 + j * 21, 15, false); });
    });
    rr(ax, y + 444, aw, 138, 12, '#F1EDE7');
    txt('한 주 = 7일 · 하루 2분', ax + 18, y + 474, 16, true);
    ['1주 계산·진열·발주 → 2주 장부·실사·본사 행사', '→ 3주 창고 넘침·날씨 조금 더 → 4주 길 건너 행사', '주마다 결산·미션·보상. 4주 뒤에도 원하면 계속해요.'].forEach(function (s, k) {
      txt(s, ax + 18, y + 504 + k * 26, 14, false, k === 2 ? COL.sub : COL.ink);
    });
    // 아래: 시작·이어 하기
    var sv = savedInfo();
    var rec = S.records[recKey()];
    txt(rec ? '같은 조건 기록: ' + rec.plays + '판 · 최고 ' + won(rec.best) + '원' : '이 조건으로는 첫 판이에요.', x + 40, y + h - 46, 15, false, COL.sub);
    if (sv) {
      button('이어 하기 · ' + SD.AREAS[sv.area].name + ' ' + (sv.day + 2) + '일째부터', x + wd - 600, y + h - 100, 290, 62, continueGame, { size: 17 });
    }
    button('새로 시작', x + wd - 290, y + h - 100, 250, 62, startPlay, { fill: COL.green, color: '#FFFDF8', size: 22 });
  }
  function makeForecast() {
    if (!S.fc || S.fc.seed !== S.seed) {
      var dt = new Date(S.seed + 'T00:00:00');
      S.startDow = isNaN(dt.getDay()) ? 1 : dt.getDay();
      var tmp = new SD.World(S.seed, { startDow: S.startDow });
      S.fc = { seed: S.seed, list: tmp.weather.forecast.slice(0, 7) };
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
    else if (S.scene === 'week') { S.hits = []; dim(); mWeek(); }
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
    var w = S.world, y = 6, h = 48, sp = statusParts();
    card(8, y, 142, h);
    txt((w.week() + 1) + '주 ' + (w.day % 7 + 1) + '일 · ' + wday(w.day), 18, y + 20, 14, false, COL.sub);
    txt(SD.fmtTime(w.t), 18, y + 42, 20, true, w.t >= w.me.closeT() ? COL.sub : COL.ink);
    card(156, y, 92, h);
    draw(SPR.weather(sp.weather, 2), 162, y + 8);
    txt(WNAME[sp.weather], 198, y + 22, 15, true);
    fitTxt('내일 ' + WNAME[sp.tomorrow], 198, y + 41, 46, 14, false, COL.sub, 'left', 10);
    card(254, y, 96, h);
    tag(262, y + 9, 0.9);
    txt('행사', 282, y + 21, 14, false, COL.sub);
    txt(sp.promo, 262, y + 42, 15, true);
    hit(254, y, 96, h, function () { S.promoOnly = true; openOrder(); });
    card(356, y, 190, h, sp.mission.done ? COL.greenSoft : COL.panel);
    fitTxt('미션 · ' + sp.mission.name, 366, y + 20, 172, 14, false, COL.sub);
    fitTxt(sp.mission.vs + (sp.mission.done ? ' 달성' : sp.mission.fail ? ' 넘음' : ''), 366, y + 42, 172, 16, true, sp.mission.color);
    card(552, y, 104, h, sp.storageBad ? COL.redSoft : COL.panel);
    txt('창고 여유', 562, y + 20, 14, false, COL.sub);
    txt(sp.storage, 562, y + 42, 16, true, sp.storageBad ? COL.red : COL.ink);
    [['❚❚', 0], ['1x', 1], ['2x', 2]].forEach(function (b, k) {
      var on = S.speed === b[1];
      button(b[0], 662 + k * 54, y, 50, h, function () { setSpeed(b[1]); },
        { fill: on ? COL.green : COL.panel, color: on ? '#FFFDF8' : COL.ink, size: b[1] === 0 ? 15 : 17 });
    });
    var cash = C.START_CASH + w.me.totalProfit();
    rr(826, y, 126, h, 12, COL.yellowSoft, COL.ink, 2.5);
    txt('현금', 836, y + 20, 14, false, COL.sub);
    fitTxt('₩' + won(cash), 942, y + 42, 112, 18, true, COL.ink, 'right', 14);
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
      txt(S.banner.text, bx + 84, by + 46, 24, true);
      txt(S.banner.sub, bx + 84, by + 76, 16, false, COL.sub);
      ctx.globalAlpha = 1;
    }
  }
  function mPaused() {
    var x = MSX + 280 - 140, y = MSY + 10;
    rr(x, y, 280, 42, 10, COL.ink);
    txt('일시정지 · 1x를 누르면 계속', x + 140, y + 27, 16, true, '#FFFDF8', 'center');
  }
  function mHint() {
    var x = 8, y = 350, wd = 562, h = 46;
    var al = alertInfo();
    if (al) { drawAlert(al, x, y - 2, wd, h + 4, 16, al.btns.length > 1 ? 136 : 150, 42); return; }
    var hl = hintLine();
    card(x, y, wd, h);
    if (hl.talk) {
      rr(x + 10, y + 11, 30, 24, 8, COL.panel, hl.bad ? COL.red : COL.ink, 1.5);
      txt('…', x + 25, y + 27, 15, true, hl.bad ? COL.red : COL.ink, 'center');
    } else draw(SPR.weather(hl.icon, 2), x + 8, y + 7);
    var line = hl.text, size = 16, ls = wrap(line, wd - 60, size, hl.talk);
    while (ls.length > 2 && size > 14) { size--; ls = wrap(line, wd - 60, size, hl.talk); }
    var col = hl.talk && hl.bad ? COL.red : COL.ink;
    if (ls.length === 1) txt(ls[0], x + 48, y + 29, size, hl.talk, col);
    else { txt(ls[0], x + 48, y + 20, size, hl.talk, col); fitTxt(ls.slice(1).join(' '), x + 48, y + 39, wd - 60, size, hl.talk, col, 'left', size); }
  }
  function mTicker() {
    var y = 402;
    ctx.fillStyle = COL.panel; ctx.fillRect(-offX / scale - 2, y, CW / scale + 4, H - y);
    ctx.fillStyle = COL.ink; ctx.fillRect(-offX / scale - 2, y, CW / scale + 4, 2.5);
    var it = S.tick;
    if (!it) return;
    txt(SD.fmtTime(it.t), 12, y + 27, 16, true, COL.sub);
    fitTxt(it.text, 72, y + 27, W - 84, 16, it.big, tickRed(it) ? COL.red : COL.ink);
  }
  var MTABS = [['staff', '직원'], ['week', '이번 주'], ['order', '발주'], ['invest', '투자']];
  function mPanel() {
    var x = MRX, y = 60, wd = MRW, h = 336;
    if (S.sel || (S.drag && S.drag.moved)) S.tab = 'staff';
    card(x, y, wd, h);
    var w = S.world, left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null, tbw = (wd - 16 - 18) / 4;
    MTABS.forEach(function (t, k) {
      var on = S.tab === t[0], bx = x + 8 + k * (tbw + 6);
      button(t[1], bx, y + 8, tbw, 46, function () { S.tab = t[0]; },
        { fill: on ? COL.ink : COL.panel, color: on ? '#FFFDF8' : COL.ink, stroke: on ? COL.ink : COL.line, size: 17, flat: true });
      if (t[0] === 'order' && left != null && left < 60) { ctx.fillStyle = COL.red; ctx.beginPath(); ctx.arc(bx + tbw - 10, y + 18, 6, 0, Math.PI * 2); ctx.fill(); }
      if (t[0] === 'invest' && w.me.build) { ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(bx + tbw - 10, y + 18, 6, 0, Math.PI * 2); ctx.fill(); }
    });
    var cy = y + 62;
    if (S.tab === 'staff') mStaff(x, cy, wd, y + h - cy);
    else if (S.tab === 'week') mWeekTab(x, cy, wd, y + h - cy);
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
    } else button('단기 알바 부르기 · ' + won(C.TEMP_FEE || 41280) + '원', x + 12, by, wd - 24, 50, function () {
      var s = me.hireTemp();
      if (s) { S.sel = s; say('단기 알바가 왔어요. 일할 칸을 눌러 주세요.', 'info'); }
    }, { fill: COL.yellowSoft, size: 17, disabled: temps >= C.TEMP_MAX || S.scene !== 'play' });
  }
  function mWeekTab(x, y, wd, h) {
    var w = S.world, me = w.me, wk = w.week();
    txt('이번 주 · ' + (wk + 1) + '주차', x + 16, y + 20, 17, true);
    txt((w.day % 7 + 1) + '/7일', x + wd - 16, y + 20, 15, false, COL.sub, 'right');
    var rows = weekRows(me, wk, w.day);
    rows.forEach(function (r, k) {
      var col = k % 2, row = Math.floor(k / 2), rx = x + 16 + col * ((wd - 32) / 2 + 6), ry = y + 48 + row * 25, cw = (wd - 32) / 2 - 6;
      txt(r[0], rx, ry, 14, false, COL.sub);
      txt(r[1], rx + cw, ry, 16, true, COL.ink, 'right');
    });
    var fy = y + 130, cx = x + 16;
    txt('단골', cx, fy, 14, false, COL.sub); cx += 36;
    myFans().forEach(function (f) {
      var s = f.here ? f.name + ' ' + hearts(f.hearts) : f.name + ' 떠남';
      var wd2 = tw(s, 14, true) + 12;
      if (cx + wd2 > x + wd - 12) return;
      rr(cx, fy - 17, wd2, 24, 6, f.here ? COL.panel : COL.redSoft, f.here ? COL.line : COL.red, 1.2);
      txt(s, cx + 6, fy, 14, true, f.here ? (f.hearts < 2 ? COL.red : COL.ink) : COL.red);
      cx += wd2 + 5;
    });
    var by = y + 146;
    rr(x + 10, by, wd - 20, h - 150, 9, COL.orangeSoft);
    var ls = wrap(intelLine(), wd - 44, 14, false);
    ls.slice(0, 2).forEach(function (l, k) { txt(l, x + 20, by + 22 + k * 20, 14, false); });
    var busy = !!me.helper('look'), bw = (wd - 44) / 2;
    button(busy ? '둘러보는 중' : '둘러보기 · 30분', x + 18, by + 54, bw, 50, doLook, { size: 15, disabled: busy || S.scene !== 'play' });
    button('조사원 · 3만 원', x + 26 + bw, by + 54, bw, 50, doSpy, { size: 15, fill: COL.yellowSoft, disabled: me.spyDay === w.day || S.scene !== 'play' });
  }
  function mOrderCard(x, y, wd, h) {
    var w = S.world, me = w.me, arr = me.orderDay(), fw = w.weather.forecast[arr];
    txt(arrLabel(arr) + '(' + wday(arr) + ') 아침 들어올 발주', x + 16, y + 22, 17, true);
    draw(SPR.weather(fw, 2), x + wd - 46, y - 2);
    var left = w.t < C.CUTOFF ? C.CUTOFF - w.t : null, red = left != null && left < 60;
    txt(left != null ? '마감까지 ' + fmtDur(left) : '오늘 발주는 마감', x + 16, y + 48, 15, true, red ? COL.red : COL.ink);
    txt('예보 ' + WNAME[fw], x + wd - 16, y + 48, 15, false, COL.sub, 'right');
    var oc = orderCounts(arr);
    fitTxt(cycleNote(arr) + ' ' + oc.n + '품목' + (oc.promo ? ' · 행사 ' + oc.promo : '') + (oc.edited ? ' · 고침 ' + oc.edited : ''), x + 16, y + 74, wd - 32, 15, false, COL.sub);
    outlookParts(me.outlook(arr), true).forEach(function (pt, k) { txt(pt.t, x + 16, y + 100 + k * 21, 15, true, pt.bad ? COL.red : COL.ink); });
    var py = y + 166;
    if (oc.promo) {
      button('행사만 보기', x + 12, py, (wd - 32) / 2, 46, function () { S.promoOnly = true; openOrder(); }, { size: 16, fill: COL.yellowSoft });
      button('행사 대비', x + 20 + (wd - 32) / 2, py, (wd - 32) / 2, 46, function () { prepPromo(arr); }, { size: 16 });
    } else txt(w.week(arr) < 1 ? '본사 행사는 2주차부터예요.' : '이번 발주엔 행사 상품이 없어요.', x + 16, py + 28, 15, false, COL.sub);
    button('발주서 열기', x + 12, y + h - 58, wd - 24, 50, function () { S.promoOnly = false; openOrder(); }, { fill: COL.green, color: '#FFFDF8', size: 19 });
  }
  function mInvest(x, y, wd, h) {
    INVEST.forEach(function (it, k) {
      var ry = y + k * 64, st = invState(it);
      rr(x + 10, ry, wd - 20, 58, 10, st.on ? COL.greenSoft : COL.panel, st.on ? COL.green : COL.line, 2);
      txt(it.name, x + 22, ry + 24, 16, true);
      txt(it.fee ? won(it.fee) + '원/일' : '', x + 22 + tw(it.name, 16, true) + 8, ry + 24, 14, false, COL.sub);
      if (st.building) {
        rr(x + 22, ry + 36, 180, 9, 4.5, '#ECE7E0');
        rr(x + 22, ry + 36, Math.max(9, 180 * st.frac), 9, 4.5, COL.green);
        txt(fmtDur(st.left), x + 210, ry + 46, 14, false, COL.sub);
      } else fitTxt(st.on ? it.desc : it.desc + ' · ' + fmtDur(C.BUILD[it.key]), x + 22, ry + 47, wd - 140, 14, false, COL.sub);
      var lab = st.on ? '빼기' : st.building ? '멈추기' : st.blocked ? '대기' : '짓기';
      button(lab, x + wd - 100, ry + 5, 82, 48, function () { invAct(it); },
        { size: 16, fill: st.on || st.building ? COL.panel : COL.yellowSoft, disabled: st.blocked || S.scene !== 'play' });
    });
  }
  // ---- 휴대폰 발주서: 왼쪽 카테고리(오늘 시킬 것만), 오른쪽 그 줄 상품 ----
  function shortCat(n) { return n.split('·').slice(0, 2).join('·'); }
  function mOrder() {
    var w = S.world, me = w.me, arr = S.orderArr;
    if (me.orderDay() !== arr) arr = S.orderArr = me.orderDay();
    card(8, 8, W - 16, H - 16);
    var fw = w.weather.forecast[arr];
    txt('발주서', 24, 44, 24, true);
    fitTxt(arrLabel(arr) + '(' + wday(arr) + ') 아침 입고', 110, 34, 180, 15, false, COL.sub);
    draw(SPR.weather(fw, 2), 110, 38);
    txt('예보 ' + WNAME[fw], 146, 60, 15, true);
    button(S.promoOnly ? '전체 보기' : '행사만', 432, 16, 112, 50, function () { S.promoOnly = !S.promoOnly; }, { size: 16, fill: S.promoOnly ? COL.ink : COL.yellowSoft, color: S.promoOnly ? '#FFFDF8' : COL.ink, flat: true });
    button('행사 대비', 552, 16, 112, 50, function () { prepPromo(arr); }, { size: 16 });
    button('추천대로', 672, 16, 112, 50, function () { delete me.override[arr]; }, { size: 16 });
    button('닫기', 792, 16, 144, 50, closeOrder, { size: 18, fill: COL.green, color: '#FFFDF8' });
    var cats = [];
    CATS.forEach(function (c, ci) { if (BY_CAT[ci].some(function (p) { return me.orderable(p.idx, arr); })) cats.push(ci); });
    if (cats.indexOf(S.ocat) < 0) S.ocat = cats[0];
    var gw = 140, gh = 50, ci0 = S.ocat;
    cats.forEach(function (ci, n) {
      var gx = 20 + (n % 2) * (gw + 6), gy = 80 + Math.floor(n / 2) * (gh + 6), on = !S.promoOnly && ci === ci0;
      var ed = 0, pr = 0;
      BY_CAT[ci].forEach(function (p) {
        if (me.override[arr] && me.override[arr][p.idx] != null) ed++;
        if (promoOf(p.idx, arr)) pr++;
      });
      rr(gx, gy, gw, gh, 9, on ? COL.ink : COL.panel, on ? COL.ink : COL.line, 2);
      fitTxt(shortCat(CATS[ci].name), gx + 10, gy + 23, gw - 20, 16, true, on ? '#FFFDF8' : COL.ink, 'left', 13);
      txt(BY_CAT[ci].length + '품목' + (pr ? ' · 행사 ' + pr : '') + (ed ? ' · 고침' : ''), gx + 10, gy + 42, 14, false, on ? '#E8E2DA' : (ed ? COL.green : COL.sub));
      hit(gx, gy, gw, gh, function () { S.ocat = ci; S.promoOnly = false; });
    });
    var oy = 80 + Math.ceil(cats.length / 2) * (gh + 6) + 18;
    outlookParts(me.outlook(arr), true).forEach(function (pt, k) { if (oy + k * 20 < 428) txt(pt.t, 24, oy + k * 20, 15, true, pt.bad ? COL.red : COL.sub); });
    // 오른쪽
    var rx = 318, rw = W - 16 - rx, list;
    if (S.promoOnly) {
      list = P.filter(function (p, i) { return me.orderable(i, arr) && promoOf(i, arr); }).map(function (p) { return p; });
      txt('행사 상품만', rx, 96, 19, true);
      if (!list.length) { fitTxt(w.week(arr) < 1 ? '본사 행사는 2주차부터 시작해요.' : '이번 발주에 들어가는 행사 상품이 없어요.', rx, 150, rw, 16, false, COL.sub); return; }
    } else {
      list = BY_CAT[ci0].filter(function (p) { return me.orderable(p.idx, arr); });
      txt(CATS[ci0].name, rx, 96, 19, true);
      button('−20%', rx + rw - 172, 72, 80, 46, function () { catScale(ci0, arr, 0.8); }, { size: 16, flat: true });
      button('+20%', rx + rw - 84, 72, 80, 46, function () { catScale(ci0, arr, 1.2); }, { size: 16, flat: true });
    }
    var cols = { name: rx, led: rx + 206, shelf: rx + 256, rec: rx + 306, minus: rx + 338, qty: rx + 420, plus: rx + 446, fc: rx + rw };
    var hy = 140;
    txt('상품', cols.name, hy, 14, false, COL.sub);
    txt('장부', cols.led, hy, 14, false, COL.sub, 'center');
    txt('매대', cols.shelf, hy, 14, false, COL.sub, 'center');
    txt('추천', cols.rec, hy, 14, false, COL.sub, 'center');
    txt('발주', cols.qty, hy, 14, false, COL.sub, 'center');
    txt('메모', cols.fc, hy, 14, false, COL.sub, 'right');
    var top = 148, lh = Math.min(54, Math.floor((H - 18 - top) / list.length));
    list.forEach(function (p, k) {
      var i = p.idx, v = me.inv[i], ly = top + k * lh, mid = ly + lh / 2 + 6;
      var q = me.orderQty(i, arr), r = me.recommend(i, arr, 'base'), ed = me.override[arr] && me.override[arr][i] != null && q !== r;
      var alive = me.shelfAlive(i), pr = promoOf(i, arr);
      if (k % 2 === 0) { ctx.fillStyle = 'rgba(52,46,50,0.035)'; ctx.fillRect(rx - 8, ly, rw + 12, lh); }
      var nx = cols.name;
      if (pr) { tag(nx, mid - 13, 0.9); nx += 22; }
      fitTxt(SD.shortName(p), nx, mid, 196 - (nx - cols.name), 16, ed, ed ? COL.green : COL.ink, 'left', 13);
      txt(String(v.ledger), cols.led, mid, 16, false, COL.ink, 'center');
      txt(String(alive), cols.shelf, mid, 16, alive === 0, alive === 0 ? COL.red : COL.ink, 'center');
      txt(String(r), cols.rec, mid, 16, false, COL.sub, 'center');
      button('−', cols.minus, ly + 2, 56, lh - 4, function () { me.setOrder(i, arr, q - 1); }, { size: 22, flat: true });
      var ovr = me.overAt(i, arr, q);
      txt(String(q), cols.qty, mid + 1, 19, true, ovr ? COL.red : ed ? COL.green : COL.ink, 'center');
      button('+', cols.plus, ly + 2, 56, lh - 4, function () { me.setOrder(i, arr, q + 1); }, { size: 22, flat: true });
      var nt = noteFor(i, arr, q, false);
      if (nt) fitTxt(nt.t.replace('예보로 더 나감', '많이').replace('예보로 덜 나감', '덜'), cols.fc, mid, rw - 512, 14, nt.b, nt.c, 'right', 12);
    });
  }
  // ---- 휴대폰 하루 끝 ----
  function mDayEnd() {
    var w = S.world, me = w.me, d = w.day;
    card(8, 8, W - 16, H - 16);
    txt(dayLabel(d) + ' 마감', 28, 48, 22, true);
    draw(SPR.weather(w.weather.actual[d], 2), 420, 22);
    dayRows(d).forEach(function (r, k) {
      var ry = 88 + k * 28;
      ctx.fillStyle = COL.line; ctx.fillRect(26, ry - 22, 446, 1);
      txt(r[0], 28, ry, 16, false, COL.sub);
      txt(r[1], 470, ry, 18, true, r[2] ? COL.red : COL.ink, 'right');
    });
    var nd = d + 1, fw = w.weather.forecast[nd];
    rr(22, 256, 456, 84, 9, '#F1EDE7');
    draw(SPR.weather(fw, 2), 32, 264);
    fitTxt('내일(' + wday(nd) + ') 예보 ' + WNAME[fw], 74, 286, 390, 16, true);
    fitTxt(missionNow(), 34, 326, 432, 14, false, COL.sub);
    var hx = 504, hw = W - 16 - hx - 16, cy = 48;
    txt('왜 이렇게 됐나', hx, cy, 18, true);
    cy += 28;
    dayCauses(d).forEach(function (c) {
      if (cy > 214) return;
      txt(c.k, hx, cy, 15, true, c.good ? COL.green : COL.ink); cy += 20;
      wrap(c.t, hw - 8, 14, false).slice(0, 2).forEach(function (l) { if (cy < 236) txt(l, hx, cy, 14, false, COL.sub); cy += 19; });
      cy += 4;
    });
    rr(hx - 8, 256, hw + 8, 84, 8, COL.yellowSoft, COL.yellow, 1.5);
    txt('내일 해 볼 것', hx, 280, 15, true);
    wrap(nextTip(d), hw - 8, 14, false).slice(0, 2).forEach(function (l, j) { txt(l, hx, 302 + j * 20, 14, false, COL.ink); });
    var wkEnd = w.weekEnd();
    button('발주서 보기', 22, 352, 280, 64, openOrder, { size: 19 });
    button(wkEnd ? (w.week() + 1) + '주차 결산 보기' : (nd + 1) + '일째 시작', W - 22 - 340, 352, 340, 64, afterDay, { fill: COL.green, color: '#FFFDF8', size: 20 });
  }
  // ---- 휴대폰 주간 결산 ----
  function mWeek() {
    var w = S.world, wk = w.week(), me = w.me;
    card(8, 8, W - 16, H - 16);
    txt((wk + 1) + '주차 결산', 24, 44, 22, true);
    var cmp = weekCompare(wk), good = cmp.a.profit >= cmp.b.profit;
    rr(20, 58, 452, 40, 9, good ? COL.greenSoft : COL.orangeSoft);
    fitTxt(cmp.head, 32, 84, 428, 17, true, good ? COL.green : COL.orange);
    txt('우리', 360, 116, 15, true, COL.green, 'right');
    txt('길 건너', 466, 116, 15, true, COL.orange, 'right');
    cmp.rows.forEach(function (r, k) {
      var ry = 136 + k * 18, c = k >= 2 && k < 2 + cmp.cost;
      txt(r[0], 26 + (c ? 12 : 0), ry, 14, false, COL.sub);
      txt(r[1], 360, ry, 15, !c, COL.ink, 'right');
      txt(r[2], 466, ry, 15, !c, COL.ink, 'right');
    });
    var ml = w.missionLog[wk] || {}, mine = ml.p || {}, mm = w.mission(wk);
    var mv = missionShort({ m: mm, v: mine.v || 0, ok: mine.ok });
    rr(20, 304, 452, 38, 9, mine.ok ? COL.greenSoft : '#F1EDE7');
    fitTxt('미션 ' + mm.text + ' · ' + (mine.ok ? '달성, 장려금 ' + won(C.MISSION_BONUS) + '원' : '못 했어요(' + mv.vs + ')'), 32, 329, 428, 15, true, mine.ok ? COL.green : COL.ink);
    // 오른쪽: 보상 3개
    var rx = 490, rw = W - 24 - rx, taken = (w.rewardTaken || {})[wk];
    txt(taken ? '보상을 골랐어요' : '보상 하나 골라요', rx, 44, 18, true);
    me.rewardOptions(wk).forEach(function (k, j) {
      var ry = 58 + j * 62, R = SD.REWARDS[k], on = taken === k;
      rr(rx, ry, rw, 56, 9, on ? COL.greenSoft : COL.panel, on ? COL.green : COL.line, 2);
      fitTxt(R.name, rx + 12, ry + 23, rw - 24, 16, true, on ? COL.green : COL.ink);
      fitTxt(R.desc, rx + 12, ry + 45, rw - 24, 14, false, COL.sub);
      if (!taken) hit(rx, ry, rw, 56, function () { takeReward(k); });
    });
    var nw = nextWeekInfo(wk);
    rr(rx, 248, rw, 92, 9, '#F1EDE7');
    fitTxt((wk + 2) + '주차 미션: ' + nw.mission, rx + 12, 270, rw - 24, 14, false);
    var pl = nw.promos.length ? '행사: ' + nw.promos.map(function (p) { return SD.shortName(P.filter(function (x) { return x.name === p.name; })[0]) + ' ' + p.lift; }).join(' · ') : '다음 주 행사는 없어요.';
    wrap(pl, rw - 24, 14, false).slice(0, 2).forEach(function (l, k) { txt(l, rx + 12, 292 + k * 19, 14, false, COL.ink); });
    if (nw.rule) fitTxt(nw.rule, rx + 12, 332, rw - 24, 13, false, COL.sub, 'left', 12);
    button('여기서 마치기', 22, 352, 260, 64, finishFromWeek, { size: 18 });
    button(taken ? (wk + 2) + '주차 시작' : '보상을 먼저 골라요', W - 22 - 340, 352, 340, 64, function () { nextDay(); },
      { fill: COL.green, color: '#FFFDF8', size: 20, disabled: !taken });
  }
  // ---- 휴대폰 결과 ----
  function mResult() {
    var w = S.world, R = S.resultCache; if (!R) { finishGame(); R = S.resultCache; }
    card(8, 8, W - 16, H - 16);
    draw(SPR.trophy(3), 26, 22);
    fitTxt(R.r.weeks + '주 운영을 마쳤어요', 96, 50, 360, 24, true);
    fitTxt(softGap(R.r.me - R.r.ai).replace('이번 주는 ', ''), 96, 78, 360, 15, false, COL.sub);
    txt('우리 ' + won(R.r.me) + '원', 28, 124, 20, true, COL.green);
    txt('길 건너 ' + won(R.r.ai) + '원', 28, 152, 17, true, COL.orange);
    txt('주', 28, 186, 14, false, COL.sub); txt('우리', 230, 186, 14, false, COL.green, 'right'); txt('길 건너', 350, 186, 14, false, COL.orange, 'right'); txt('미션', 440, 186, 14, false, COL.sub, 'right');
    for (var k = 0; k < R.r.weeks && k < 5; k++) {
      var ry = 210 + k * 24, ml = w.missionLog[k];
      txt((k + 1) + '주차', 28, ry, 15, false);
      txt(man(w.me.weekSum(k).profit), 230, ry, 15, true, COL.ink, 'right');
      txt(man(w.ai.weekSum(k).profit), 350, ry, 15, true, COL.ink, 'right');
      txt(ml ? (ml.p.ok ? '달성' : '−') : '', 440, ry, 15, true, ml && ml.p.ok ? COL.green : COL.sub, 'right');
    }
    button(S.copied > S.realT ? '복사했어요' : '결과 복사', 22, 352, 206, 64, copyShare, { size: 18 });
    button('처음으로', 248, 352, 206, 64, function () { S.scene = 'start'; }, { fill: COL.green, color: '#FFFDF8', size: 18 });
    var rx = 476, rw = W - 16 - rx - 12, size = 16;
    txt('복기', rx, 46, 19, true);
    function layout(sz) {
      var out = [], hgt = 0;
      R.lines.forEach(function (l, k) { var ls = wrap((k + 1) + '. ' + l, rw, sz, false); out.push({ ls: ls, bold: false }); hgt += ls.length * (sz + 6) + 6; });
      var fl = wrap(R.field, rw - 24, sz, true); out.push({ ls: fl, bold: true }); hgt += fl.length * (sz + 6) + 24;
      return { out: out, hgt: hgt };
    }
    var blocks = layout(size);
    while (blocks.hgt > 350 && size > 14) { size--; blocks = layout(size); }
    var cy = 78;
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
    card(8, 8, W - 16, H - 16);
    rr(26, 22, 196, 46, 10, COL.ink);
    txt('STORE DUEL', 124, 53, 24, true, '#FFFDF8', 'center');
    txt('편의점 점장', 236, 54, 22, true);
    txt('오늘의 매장 · ' + S.seed, 28, 94, 15, false, COL.sub);
    txt('어디에 열까요', 28, 128, 17, true);
    pickRow(26, 140, 440, 52, AREA_KEYS.map(function (k) { return [k, SD.AREAS[k].name]; }), S.area, function (k) { S.area = k; }, 17);
    fitTxt(SD.AREAS[S.area].desc, 28, 214, 440, 14, false, COL.sub);
    txt('길 건너 점장', 28, 250, 17, true);
    pickRow(26, 262, 440, 52, [[1, '신입'], [2, '경력'], [3, '본사 AI']], S.aiLevel, function (k) { S.aiLevel = k; }, 17);
    fitTxt(AI_DESC[S.aiLevel], 28, 336, 440, 14, false, COL.sub);
    var rec = S.records[recKey()];
    fitTxt(rec ? '같은 조건 ' + rec.plays + '판 · 최고 ' + won(rec.best) + '원' : '이 조건으로는 첫 판이에요.', 28, 414, 440, 14, false, COL.sub);
    var ax = 492, aw = W - 24 - ax;
    rr(ax, 22, aw, 196, 12, '#F1EDE7');
    txt('하는 법', ax + 16, 50, 17, true);
    ['직원을 끌어다 계산·진열·휴식에 놓아요.', '10시까지 발주서를 고치면 다음 날 아침에 들어와요.', '알림이 뜨면 검수·마감 할인, 빈 매대는 눌러 실사.', '한 주 7일 · 하루 2분 · 주마다 결산과 보상.'].forEach(function (s, k) {
      var ly = 82 + k * 34;
      rr(ax + 14, ly - 20, 26, 26, 7, COL.greenSoft, COL.green, 2);
      txt(String(k + 1), ax + 27, ly - 1, 15, true, COL.green, 'center');
      fitTxt(s, ax + 50, ly, aw - 62, 15, false, COL.ink, 'left', 13);
    });
    var sv = savedInfo();
    if (sv) button('이어 하기 · ' + SD.AREAS[sv.area].name + ' ' + (sv.day + 2) + '일째', ax, 236, aw, 60, continueGame, { size: 17 });
    button('새로 시작', ax, sv ? 312 : 252, aw, sv ? 84 : 120, startPlay, { fill: COL.green, color: '#FFFDF8', size: 24 });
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
    else if (k === 'Enter') {
      if (S.scene === 'start') startPlay();
      else if (S.scene === 'dayEnd') afterDay();
      else if (S.scene === 'week' && (S.world.rewardTaken || {})[S.world.week()]) nextDay();
    }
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
    click: function (x, y) { down(x, y); up(x, y); }, state: S, start: startPlay, nextDay: nextDay, afterDay: afterDay, takeReward: takeReward, cont: continueGame, finish: finishFromWeek,
    taskRect: function (id) { return taskRects[id]; }, W: W, H: H, tx: tx, ty: ty,
    // 화면 좌표(휴대폰 배치에선 줄어든 매장 기준)
    storePt: function (x, y) { var px = OX + x * T, py = OY + y * T; return MOB ? { x: px * MK + MSX - (OX - 6) * MK, y: py * MK + MSY - (OY - 14) * MK } : { x: px, y: py }; },
    mode: function () { return { mob: MOB, portrait: PORTRAIT, W: W, H: H }; }
  };
})();
