// ===== STORE DUEL 엔진 (화면 없음 — 브라우저와 node 밸런스 시뮬에서 같이 씀) =====
// 시간 단위: 게임 분. 하루 = 07:00~24:00 (1020분). 실제 90초.
var SD = (function () {
  'use strict';

  var C = {
    OPEN: 7 * 60, CLOSE: 24 * 60, DAY_MIN: 17 * 60, DAYS: 5,
    REAL_SEC_PER_DAY: 90,
    CUTOFF: 10 * 60,              // 발주 마감 오전 10시
    DEMAND_SCALE: 2.2,            // 상품표 demand(게임 단위) × 이 값 = 하루 판매 개수
    ITEMS_PER_CUSTOMER: 1.3,
    CUST_SPEED: 0.5,              // 칸/분
    STAFF_SPEED: 1.0,
    CASH_BASE: 1.6, CASH_PER_ITEM: 0.45,   // 계산 시간(분)
    KIOSK_SLOW: 1.5,
    SHELVE_MIN: 0.35,             // 1개 진열
    CARRY: 30,                    // 카트 한 번에 싣는 개수
    COUNT_MIN: 2.6,               // 실사 1품목
    CHECK_MIN: 1.4,               // 검수 1줄
    WASTE_MIN: 0.3,               // 폐기 1개
    QUEUE_MAX: 6,                 // 줄이 이만큼이면 안 서고 나감
    WAGE: 10320,                  // 시급(2026 최저임금)
    TEMP_SHIFT: 240,              // 단기 알바 4시간
    TEMP_MAX: 2,
    KIOSK_FEE: 30000, CCTV_FEE: 15000,   // 하루 사용료
    START_CASH: 3000000,
    COMPLAINT: 30000,             // 유통기한 지난 상품을 손님이 집었을 때 보상
    SHRINK_P: { '낮음': 0.03, '중간': 0.08, '높음': 0.18 },
    MISS_P: 0.07,                 // 입고 누락: 발주 한 줄이 통째로 안 옴
    CROSS_P: 0.5                  // 못 사고 나간 손님이 길 건너 가게로 가는 비율
  };

  // ---------- 난수 ----------
  function hash(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seedStr) {
    var a = hash(seedStr);
    var f = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = function (lo, hi) { return lo + Math.floor(f() * (hi - lo + 1)); };
    f.pick = function (arr) { return arr[Math.floor(f() * arr.length)]; };
    f.wpick = function (arr, w) {
      var s = 0, i; for (i = 0; i < w.length; i++) s += w[i];
      var r = f() * s; for (i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; }
      return arr[arr.length - 1];
    };
    f.poisson = function (lam) {
      if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(f)));
      var L = Math.exp(-lam), k = 0, p = 1; do { k++; p *= f(); } while (p > L); return k - 1;
    };
    return f;
  }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

  // ---------- 상품 ----------
  var P = SD_DATA.products, CATS = SD_DATA.categories;
  var CAT_IDX = {}; CATS.forEach(function (c, i) { CAT_IDX[c.id] = i; });
  P.forEach(function (p, i) {
    p.idx = i;
    p.base = p.demand.residential * C.DEMAND_SCALE;     // 하루 기본 판매 개수(주거지)
    p.cap = Math.max(4, Math.min(20, Math.round(Math.max(p.base * 1.25 + 1, p.base * Math.max(p.rain, p.heat) * 0.5))));   // 매대 칸 수(날씨 탈 때 늘려 놓는 자리 포함)
    p.perish = p.shelf_life_days <= 3;
    p.shape = hourShape(p.peak);
  });
  var BY_CAT = CATS.map(function (c) { return P.filter(function (p) { return p.category === c.id; }); });

  function hourShape(peak) {
    var w = [];
    for (var h = 7; h < 24; h++) {
      var v = 0.55;
      if (/아침/.test(peak) && h >= 7 && h < 10) v += 1.2;
      if (/점심/.test(peak) && h >= 11 && h < 14) v += 1.2;
      if (/오후/.test(peak) && h >= 14 && h < 17) v += 1.0;
      if (/저녁/.test(peak) && h >= 17 && h < 21) v += 1.2;
      if (/심야/.test(peak) && h >= 21) v += 1.1;
      if (/종일|비 올 때/.test(peak)) v = 1;
      w.push(v);
    }
    var s = w.reduce(function (a, b) { return a + b; }, 0);
    return w.map(function (x) { return x / s; });
  }

  // ---------- 날씨 ----------
  var WEATHER = {
    sun: { name: '맑음', traffic: 1.0 },
    cloud: { name: '흐림', traffic: 1.0 },
    rain: { name: '비', traffic: 0.9 },
    heat: { name: '폭염', traffic: 0.95 },
    cold: { name: '한파', traffic: 0.85 }
  };
  function wMult(p, w) {
    if (w === 'rain') return p.rain;
    if (w === 'heat') return p.heat;
    if (w === 'cold') {
      if (p.category === 'instant') return 1.35;
      if (p.category === 'icecream') return 0.4;
      if (p.category === 'drink') return 0.75;
      return 1;
    }
    return 1;
  }
  function makeWeather(seed) {
    var r = rng(seed + ':weather');
    var kinds = ['sun', 'cloud', 'rain', 'heat', 'cold'];
    var w = [0.32, 0.22, 0.24, 0.11, 0.11];
    var days = [], rainCount = 0;
    for (var d = 0; d < C.DAYS; d++) {
      var k = r.wpick(kinds, w);
      if (k === 'rain') rainCount++;
      days.push(k);
    }
    // 판마다 비 오는 날이 하나는 있게(우산·컵라면 판단이 생기도록), 첫날은 비 아님
    if (rainCount === 0) days[r.int(1, C.DAYS - 1)] = 'rain';
    if (days[0] === 'rain') { days[0] = 'cloud'; if (days.indexOf('rain') < 0) days[2] = 'rain'; }
    // 예보: 가끔 빗나감(하루 전 85% 맞음, 그 전은 70%)
    var forecast = days.map(function (k, d) {
      var miss = r() < 0.2;
      return miss ? (k === 'rain' ? 'cloud' : (k === 'sun' ? 'cloud' : k)) : k;
    });
    return { actual: days, forecast: forecast };
  }

  // ---------- 매장 배치 (칸 단위, 24×12) ----------
  // 진열대: x 범위, 손님이 서는 y(앞), 그려지는 y
  var L = {
    W: 24, H: 12,
    shelves: {
      drink:    { x0: 7,  x1: 12, y: 0,   front: 1.35, kind: 'cooler' },
      liquor:   { x0: 13, x1: 17, y: 0,   front: 1.35, kind: 'cooler' },
      icecream: { x0: 18, x1: 22, y: 0,   front: 1.35, kind: 'freezer' },
      bento:    { x0: 7,  x1: 12, y: 3,   front: 2.45, kind: 'gondola' },
      rice:     { x0: 14, x1: 19, y: 3,   front: 2.45, kind: 'gondola' },
      instant:  { x0: 7,  x1: 12, y: 4,   front: 5.45, kind: 'gondola', down: true },
      snack:    { x0: 14, x1: 19, y: 4,   front: 5.45, kind: 'gondola', down: true },
      fresh:    { x0: 7,  x1: 12, y: 7,   front: 6.45, kind: 'gondola' },
      daily:    { x0: 14, x1: 19, y: 7,   front: 6.45, kind: 'gondola' },
      chilled:  { x0: 23, x1: 23, y0: 2, y1: 9, frontX: 22.1, kind: 'wall' }
    },
    corridors: [6.4, 13.3, 20.8],
    door: { x: 12.0, y: 11.6 },
    entry: { x: 12.0, y: 9.6 },
    registers: [{ x: 2.4, y: 9.9, sx: 2.4, sy: 8.7 }, { x: 4.6, y: 9.9, sx: 4.6, sy: 8.7 }],
    kiosk: { x: 7.4, y: 9.9 },
    queue: { x: 6.2, y: 10.9, dx: 0.85 },      // 줄은 오른쪽으로 늘어남
    back: { x: 3.4, y: 5.8 },                  // 창고 안 대기 자리
    backDoor: { x: 5.6, y: 5.8 },
    dock: { x: 0.9, y: 5.8 },                  // 입고 검수 자리
    bin: { x: 4.6, y: 7.4 }                    // 폐기통
  };
  // SKU마다 매대 위 자리(칸 좌표)
  P.forEach(function (p) {
    var s = L.shelves[p.category], list = BY_CAT[CAT_IDX[p.category]], i = list.indexOf(p), n = list.length;
    if (s.kind === 'wall') {
      var len = s.y1 - s.y0 + 1;
      p.slot = { x: s.x0, y: s.y0 + len * i / n, w: 1, h: len / n, vertical: true };
      p.stand = { x: s.frontX, y: s.y0 + len * (i + 0.5) / n };
    } else {
      var lenx = s.x1 - s.x0 + 1;
      p.slot = { x: s.x0 + lenx * i / n, y: s.y, w: lenx / n, h: 1 };
      p.stand = { x: s.x0 + lenx * (i + 0.5) / n, y: s.front };
    }
  });

  // 통로를 따라 가는 경로(ㄱ자). 가로 통로 위 점끼리는 바로, 줄이 다르면 세로 통로로.
  function aisleY(y) {
    var rows = [1.35, 2.45, 5.45, 6.45, 9.6, 10.9, 11.6, 5.8];
    var best = rows[0], bd = 99;
    rows.forEach(function (r) { var d = Math.abs(r - y); if (d < bd) { bd = d; best = r; } });
    return best;
  }
  function route(a, b) {
    var pts = [];
    if (Math.abs(a.y - b.y) < 0.3) { pts.push({ x: b.x, y: b.y }); return pts; }
    // 오른쪽 냉장 벽 앞(세로 통로) 처리
    var ax = a.x > 21.5 ? 20.8 : a.x, bx = b.x > 21.5 ? 20.8 : b.x;
    if (a.x > 21.5) pts.push({ x: 20.8, y: a.y });
    var inBackA = a.x < 6 && a.y < 8, inBackB = b.x < 6 && b.y < 8;
    var cx;
    if (inBackA || inBackB) cx = 6.4;
    else {
      var best = 99;
      L.corridors.forEach(function (c) { var d = Math.abs(ax - c) + Math.abs(bx - c); if (d < best) { best = d; cx = c; } });
      // 둘 다 아래 계산대 구역이면 바로
      if (a.y > 9 && b.y > 9) { pts.push({ x: b.x, y: a.y }); pts.push({ x: b.x, y: b.y }); return pts; }
    }
    var ay = inBackA ? 5.8 : a.y;
    if (inBackA && Math.abs(a.y - 5.8) > 0.2) pts.push({ x: a.x, y: 5.8 });
    pts.push({ x: cx, y: ay });
    var by = inBackB ? 5.8 : b.y;
    pts.push({ x: cx, y: by });
    if (b.x > 21.5) { pts.push({ x: 20.8, y: by }); }
    pts.push({ x: inBackB ? b.x : b.x, y: by });
    if (inBackB && Math.abs(b.y - 5.8) > 0.2) pts.push({ x: b.x, y: b.y });
    return pts;
  }

  // ---------- 손님 흐름(같은 날·같은 상권이면 같은 손님) ----------
  function dowOf(startDow, d) { return (startDow + d) % 7; }   // 0=일
  function dowMult(p, dow) {
    var m = 1;
    if (dow === 5) m = 1.08; else if (dow === 6) m = 1.12; else if (dow === 0) m = 1.05;
    if (p.category === 'liquor' && (dow === 5 || dow === 6)) m *= 1.3;
    return m;
  }
  function makeArrivals(seed, day, weather, dow) {
    var r = rng(seed + ':cust:' + day);
    var arr = [];
    var traffic = WEATHER[weather].traffic;
    for (var h = 0; h < 17; h++) {
      var lam = [], tot = 0;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        var l = p.base * wMult(p, weather) * dowMult(p, dow) * p.shape[h];
        lam.push(l); tot += l;
      }
      var nCust = r.poisson(tot / C.ITEMS_PER_CUSTOMER * traffic);
      var purposeW = lam.map(function (l, i) { return P[i].buy === '목적' ? l : l * 0.55; });
      var impulseW = lam.map(function (l, i) { return P[i].buy === '충동' ? l : 0; });
      for (var k = 0; k < nCust; k++) {
        var want = [r.wpick(P, purposeW).idx];
        if (r() < 0.32) {
          var imp = r.wpick(P, impulseW).idx;
          if (imp !== want[0]) want.push(imp);
        }
        arr.push({ t: C.OPEN + h * 60 + r() * 60, want: want, look: r() < 0.5 ? 0 : 1 });
      }
    }
    arr.sort(function (a, b) { return a.t - b.t; });
    return arr;
  }

  // ---------- 가게 ----------
  function Store(world, opts) {
    this.w = world;
    this.isPlayer = !!opts.isPlayer;
    this.ai = opts.ai || null;          // AI 레벨(2) 또는 null
    this.name = opts.name;
    this.r = rng(world.seed + ':store:' + (opts.rngKey || 'x'));
    this.inv = P.map(function () { return { ledger: 0, shelf: [], back: [], countedDay: -1 }; });
    this.customers = [];
    this.queue = [];
    this.staff = [];
    this.kiosk = false; this.cctv = false;
    this.orders = {};          // 들어오는 날 → [qty...]
    this.override = {};        // 들어오는 날 → {idx: qty}  (플레이어가 고친 것)
    this.deliv = [];           // 오늘 들어온 줄(검수용)
    this.sales = P.map(function () { return []; });   // 날짜별 판매 개수
    this.wasteFlag = {};
    this.stats = [];
    this.events = [];
    this.track = [];           // 30분마다 장부·매대 기록
    this.countPriority = null; // 실사 먼저 볼 카테고리
    this.nextId = 1;
    this.regs = [{ busy: null, t: 0 }, { busy: null, t: 0 }, { busy: null, t: 0 }];
    this.shrinkPlan = [];
    this.cash = C.START_CASH;
  }
  var SP = Store.prototype;

  SP.alive = function (lots) { var d = this.w.day, n = 0; for (var i = 0; i < lots.length; i++) if (lots[i] >= d) n++; return n; };
  SP.dead = function (lots) { return lots.length - this.alive(lots); };
  SP.shelfAlive = function (i) { return this.alive(this.inv[i].shelf); };
  SP.actual = function (i) { var v = this.inv[i]; return v.shelf.length + v.back.length; };
  SP.st = function () { return this.stats[this.w.day]; };
  SP.newStats = function () {
    return { sales: 0, cogs: 0, waste: 0, wasteUnits: 0, shrink: 0, missBilled: 0, labor: 0, fees: 0,
      stockouts: 0, attempts: 0, lost: 0, lostQueue: 0, customers: 0, crossIn: 0, crossOut: 0,
      found: 0, foundUnits: 0, caught: 0, units: 0 };
  };
  SP.emit = function (ev) { if (this.isPlayer) { ev.t = this.w.t; ev.day = this.w.day; this.events.push(ev); } };

  SP.init = function () {
    var self = this;
    // 첫날 아침 재고: 하루 반치, 매대 채우고 나머지는 창고
    P.forEach(function (p, i) {
      var v = self.inv[i];
      var n = Math.round(p.base * (p.perish ? 1.15 : 1.6));
      for (var k = 0; k < n; k++) {
        var exp = p.shelf_life_days >= 999 ? 9999 : Math.min(p.shelf_life_days, 30) - 1;
        if (k < p.cap) v.shelf.push(exp); else v.back.push(exp);
      }
      v.ledger = n;
    });
    // 전 점장이 남긴 장부 오류: 장부엔 있는데 실물은 없음(같은 날이면 모두 같음)
    var r = rng(this.w.seed + ':ghost');
    var picks = [P.filter(function (p) { return p.category === 'rice'; }), P.filter(function (p) { return p.category === 'drink'; }),
      P.filter(function (p) { return p.category === 'instant'; })];
    picks.forEach(function (list) {
      var p = r.pick(list), v = self.inv[p.idx];
      v.shelf = []; v.back = [];
      v.ledger = Math.max(5, Math.round(p.base * 0.9));
    });
    this.stats[0] = this.newStats();
    if (this.ai) this.hireDefault(); else this.hireDefault();
  };
  SP.hireDefault = function () {
    this.addStaff('manager', this.ai ? 'counter' : 'counter');
    this.addStaff('alba', this.ai ? 'waste' : 'shelve');
  };
  SP.addStaff = function (kind, task) {
    var s = { id: this.nextId++, kind: kind, task: task || null, x: L.back.x - this.staff.length * 0.6, y: L.back.y,
      path: [], state: 'idle', timer: 0, carry: [], carryCat: null, target: null, hiredAt: this.w.t, until: null,
      reg: -1, anim: 0, bubble: null };
    if (kind === 'temp') s.until = this.w.t + C.TEMP_SHIFT;
    this.staff.push(s);
    return s;
  };
  SP.hireTemp = function () {
    var n = this.staff.filter(function (s) { return s.kind === 'temp'; }).length;
    if (n >= C.TEMP_MAX) return null;
    var s = this.addStaff('temp', null);
    s.x = L.door.x; s.y = L.door.y;
    this.emit({ type: 'hire', text: '단기 알바가 출근했어요. 4시간 일해요(41,280원).' });
    return s;
  };
  SP.assign = function (s, task) {
    if (task === 'counter') {
      var onCounter = this.staff.filter(function (o) { return o !== s && o.task === 'counter'; }).length;
      if (onCounter >= L.registers.length) return false;
    }
    this.dropCarry(s);
    s.task = task; s.state = 'idle'; s.path = []; s.timer = 0; s.target = null; s.reg = -1;
    return true;
  };
  SP.dropCarry = function (s) {
    // 들고 있던 상자는 창고로 되돌림
    for (var k = 0; s.carry && k < s.carry.length; k++) this.inv[s.carry[k].i].back.push(s.carry[k].e);
    s.carry = []; s.carryIdx = null; s.carryCat = null;
  };

  // ---------- 발주 ----------
  SP.forecast = function (i) {
    var p = P[i], d = this.w.day, hist = [], w = this.w;
    // 지난 3일 판매를 날씨 영향 빼고 평균(비 온 날 많이 팔린 걸 평소 수요로 착각하지 않게)
    for (var k = Math.max(0, d - 3); k < d; k++) if (this.sales[i][k] != null) {
      var wk = w.weather.actual[k];
      hist.push(this.sales[i][k] / (wMult(p, wk) * WEATHER[wk].traffic));
    }
    // 첫날: 본사가 준 기본값(요일·날씨 모름)
    if (!hist.length) return p.base;
    var sum = hist.reduce(function (a, b) { return a + b; }, 0);
    // 판매 이력이 적으면 기본값 쪽으로 조금 당김(결품 난 날은 판매가 적게 잡히는 것도 현장 그대로)
    return (sum + p.base * 0.5) / (hist.length + 0.5);
  };
  // 들어오는 날(arr) 기준 추천 수량. method: 'base' 날씨 무시 / 'today' 오늘 날씨 / 'forecast' 그날 예보
  SP.recommend = function (i, arr, method) {
    var p = P[i], v = this.inv[i], w = this.w, d = w.day;
    var F = this.forecast(i);
    var frac = Math.max(0, Math.min(1, (C.CLOSE - Math.max(C.OPEN, w.t)) / C.DAY_MIN));
    var proj = v.ledger - F * frac;
    for (var dd = d + 1; dd < arr; dd++) {
      proj += (this.orders[dd] ? this.orders[dd][i] : 0) || 0;
      proj -= F;
    }
    // 들어오기 전에 유통기한이 끝나는 것(시스템은 받은 상품의 날짜를 앎)
    var exp = 0, all = v.shelf.concat(v.back);
    for (var k = 0; k < all.length; k++) if (all[k] < arr) exp++;
    proj -= Math.min(exp, Math.max(0, v.ledger));
    var m = 1;
    if (method === 'today') { var wt = w.weather.actual[d]; m = wMult(p, wt) * WEATHER[wt].traffic; }
    else if (method === 'forecast') { var wf = w.weather.forecast[arr] || 'cloud'; m = wMult(p, wf) * WEATHER[wf].traffic; }
    var target = F * m * (p.perish ? 1.2 : 2.2);
    if (!p.perish) target = Math.max(target, p.cap + F * 0.5);
    return Math.max(0, Math.round(target - Math.max(0, proj)));
  };
  SP.orderDay = function () {   // 지금 고칠 수 있는 발주서가 들어오는 날
    var d = this.w.day;
    var arr = this.w.t < C.CUTOFF ? d + 1 : d + 2;
    return arr < C.DAYS ? arr : null;
  };
  SP.orderQty = function (i, arr) {
    var o = this.override[arr];
    if (o && o[i] != null) return o[i];
    return this.recommend(i, arr, this.ai === 2 ? 'today' : this.ai === 3 ? 'forecast' : 'base');
  };
  SP.setOrder = function (i, arr, q) {
    if (!this.override[arr]) this.override[arr] = {};
    this.override[arr][i] = Math.max(0, Math.min(99, q));
  };
  SP.lockOrder = function () {
    var arr = this.w.day + 1;
    if (arr >= C.DAYS) return;
    var self = this;
    this.orders[arr] = P.map(function (p, i) { return self.orderQty(i, arr); });
    var n = this.orders[arr].reduce(function (a, b) { return a + b; }, 0);
    this.emit({ type: 'order', text: '오전 10시, 발주 마감. 내일 아침 ' + n + '개가 들어와요.' });
  };
  SP.receive = function () {
    var d = this.w.day, o = this.orders[d];
    this.deliv = [];
    if (!o) return;
    var r = rng(this.w.seed + ':miss:' + d + ':' + (this.isPlayer ? 'p' : 'a'));
    var rr = rng(this.w.seed + ':miss:' + d);   // 같은 날 같은 품목이 빠지게(공정)
    for (var i = 0; i < P.length; i++) {
      var q = o[i]; if (!q) continue;
      var p = P[i], v = this.inv[i];
      var miss = rr() < C.MISS_P;
      r();
      var got = miss ? 0 : q;
      var exp = p.shelf_life_days >= 999 ? 9999 : d + p.shelf_life_days - 1;
      for (var k = 0; k < got; k++) v.back.push(exp);
      v.ledger += q;
      this.deliv.push({ i: i, ordered: q, got: got, checked: false });
    }
  };

  // ---------- 하루 시작·끝 ----------
  SP.startDay = function () {
    var d = this.w.day, self = this;
    this.stats[d] = this.stats[d] || this.newStats();
    // 어제 끝으로 유통기한이 지난 것 = 폐기 손실(장부는 폐기 등록 전까지 그대로)
    P.forEach(function (p, i) {
      var v = self.inv[i], n = 0;
      v.shelf.concat(v.back).forEach(function (e) { if (e === d - 1) n++; });
      if (n) { self.st().waste += n * p.cost; self.st().wasteUnits += n; }
    });
    this.receive();
    // 직원 아침 위치
    this.staff = this.staff.filter(function (s) { return s.kind !== 'temp'; });
    this.staff.forEach(function (s, k) { s.x = L.back.x - k * 0.6; s.y = L.back.y; s.path = []; s.state = 'idle'; s.carry = []; s.reg = -1; });
    this.customers = []; this.queue = [];
    this.regs.forEach(function (R) { R.busy = null; R.t = 0; });
    if (this.kiosk) this.st().fees += C.KIOSK_FEE;
    if (this.cctv) this.st().fees += C.CCTV_FEE;
    // 분실 일정
    var r = rng(this.w.seed + ':shrink:' + d);
    this.shrinkPlan = [];
    var mult = (this.cctv ? 0.4 : 1) * (this.kiosk ? 1.3 : 1);
    P.forEach(function (p, i) {
      var pr = C.SHRINK_P[p.shrink] * mult;
      var roll = r(), t = C.OPEN + r() * C.DAY_MIN, k = r.int(1, 3);
      if (roll < pr) self.shrinkPlan.push({ t: t, i: i, k: k });
    });
    this.shrinkPlan.sort(function (a, b) { return a.t - b.t; });
    if (this.ai) this.aiMorning();
  };
  SP.endDay = function () {
    var d = this.w.day, self = this, st = this.st();
    P.forEach(function (p, i) { self.sales[i][d] = self.sales[i][d] || 0; });
    // 검수 안 된 줄 중 안 온 것도 돈은 나감
    this.deliv.forEach(function (l) { if (!l.checked && l.got < l.ordered) st.missBilled += (l.ordered - l.got) * P[l.i].cost; });
    // 문 닫을 때 남은 손님: 계산 중이던 건 계산, 나머지 장바구니는 매대로
    var self2 = this;
    this.regs.forEach(function (R, r) { if (R.busy) self2.checkout(R.busy, r); });
    this.customers.forEach(function (c) { if (c.state !== 'exit' && c.got) c.got.forEach(function (g) { self2.inv[g.i].shelf.push(g.e); }); c.got = []; });
    this.queue = []; this.customers = [];
    if (this.ai) this.aiNight();
  };
  SP.profit = function (d) {
    var s = this.stats[d]; if (!s) return 0;
    return s.sales - s.cogs - s.waste - s.shrink - s.missBilled - s.labor - s.fees - (s.complaintCost || 0);
  };
  SP.totalProfit = function () { var t = 0; for (var d = 0; d < this.stats.length; d++) t += this.profit(d); return t; };

  // ---------- 매 틱 ----------
  SP.tick = function (dt) {
    var w = this.w, t = w.t, st = this.st();
    // 인건비
    for (var k = 0; k < this.staff.length; k++) {
      var s = this.staff[k];
      if (s.kind !== 'manager') st.labor += C.WAGE / 60 * dt;
    }
    // 단기 알바 퇴근
    for (k = this.staff.length - 1; k >= 0; k--) {
      var s2 = this.staff[k];
      if (s2.kind === 'temp' && s2.until != null && t >= s2.until && s2.state !== 'leaving') {
        this.dropCarry(s2); s2.task = null; s2.state = 'leaving'; s2.path = route(s2, L.door);
        this.emit({ type: 'info', text: '단기 알바가 4시간 일하고 퇴근했어요.' });
      }
    }
    // 분실
    while (this.shrinkPlan.length && this.shrinkPlan[0].t <= t) {
      var e = this.shrinkPlan.shift(), v = this.inv[e.i], gone = 0;
      for (var q = 0; q < e.k; q++) {
        if (this.takeAlive(v.shelf) == null) break; gone++;
      }
      if (gone) st.shrink += gone * P[e.i].cost;
    }
    // 손님 도착
    var arr = w.arrivals[this.isPlayer ? 'p' : 'a'];
    while (arr.length && arr[0].t <= t) this.spawn(arr.shift());
    if (this.ai) this.aiTick();
    this.tickStaff(dt);
    this.tickCustomers(dt);
    this.tickRegisters(dt);
  };
  SP.takeAlive = function (lots) {
    // 오래된 것부터(선입선출), 유통기한 지난 건 안 집음. 집은 상품의 유통기한(없으면 null)
    var d = this.w.day, best = -1;
    for (var i = 0; i < lots.length; i++) if (lots[i] >= d && (best < 0 || lots[i] < lots[best])) best = i;
    if (best < 0) return null;
    return lots.splice(best, 1)[0];
  };

  // ---------- 손님 ----------
  SP.spawn = function (a) {
    var c = { id: this.nextId++, want: a.want.slice(), orig: a.want.slice(), got: [], x: L.door.x + (this.r() - 0.5) * 0.8, y: L.door.y,
      path: [], state: 'in', timer: 0, failed: 0, look: a.look, cross: !!a.cross, bubble: null, anim: this.r() * 4,
      wanted: a.want.length };
    if (a.cross) {
      this.st().crossIn++; c.bubble = { text: '건너편엔 없더라고요', until: this.w.t + 25 };
      if (this.isPlayer && !(this.lastCrossMsg > this.w.t - 40)) {
        this.lastCrossMsg = this.w.t;
        this.emit({ type: 'crossIn', sku: a.want[0], text: '길 건너 AI 가게에서 ' + josa(P[a.want[0]].name, '을', '를') + ' 못 찾은 손님이 넘어왔어요.' });
      }
    }
    this.st().customers++;
    c.path = route(c, P[c.want[0]].stand);
    c.state = 'toShelf';
    this.customers.push(c);
  };
  SP.tickCustomers = function (dt) {
    var w = this.w;
    for (var k = this.customers.length - 1; k >= 0; k--) {
      var c = this.customers[k];
      c.anim += dt * 0.5;
      if (c.state === 'toShelf' || c.state === 'toQueue' || c.state === 'leave' || c.state === 'exit') {
        // 나가는 손님은 빨리 걸음(문 앞에 줄 서 보이지 않게)
        if (move(c, C.CUST_SPEED * dt * (c.state === 'exit' || c.state === 'leave' ? 2.5 : 1))) {
          if (c.state === 'toShelf') { c.state = 'browse'; c.timer = 1.2; }
          else if (c.state === 'toQueue') {
            if (this.queue.length >= C.QUEUE_MAX) { this.leave(c, 'queue'); continue; }
            this.queue.push(c); c.state = 'queue';
          }
          else { this.customers.splice(k, 1); continue; }
        }
      } else if (c.state === 'browse') {
        c.timer -= dt;
        if (c.timer <= 0) this.pick(c);
      } else if (c.state === 'queue') {
        // 줄 자리로 당겨 서기
        var qi = this.queue.indexOf(c);
        var tx = L.queue.x + qi * L.queue.dx, ty = L.queue.y;
        var dx = tx - c.x; if (Math.abs(dx) > 0.02) c.x += Math.sign(dx) * Math.min(Math.abs(dx), C.CUST_SPEED * dt);
        c.y = ty;
      }
      if (c.bubble && w.t > c.bubble.until) c.bubble = null;
    }
  };
  SP.pick = function (c) {
    var i = c.want.shift(), p = P[i], v = this.inv[i], st = this.st();
    st.attempts++;
    st.catAtt = st.catAtt || {}; st.catAtt[p.category] = (st.catAtt[p.category] || 0) + 1;
    // 매대에 유통기한 지난 상품이 섞여 있으면 손님이 그걸 집을 수 있음 → 항의
    var deadN = this.dead(v.shelf);
    if (deadN > 0 && this.r() < 0.04 * deadN / v.shelf.length) {
      st.complaints = (st.complaints || 0) + 1; st.complaintCost = (st.complaintCost || 0) + C.COMPLAINT;
      c.bubble = { text: '유통기한 지났잖아요!', until: this.w.t + 30, bad: true };
      this.emit({ type: 'complaint', sku: i, big: true, text: '손님이 유통기한 지난 ' + josa(p.name, '을', '를') + ' 들고 왔어요. 사과하고 보상 30,000원. 폐기 정리가 밀려 있어요.' });
      c.want = []; c.got.forEach(function (g) { this.inv[g.i].shelf.push(g.e); }, this); c.got = [];
      this.leave(c, 'angry'); return;
    }
    var e = this.takeAlive(v.shelf);
    if (e == null) { st.catSO = st.catSO || {}; st.catSO[p.category] = (st.catSO[p.category] || 0) + 1; }
    if (e != null) {
      c.got.push({ i: i, e: e });
    } else {
      // 결품: 같은 카테고리 대체 또는 포기
      st.stockouts++;
      var subs = BY_CAT[CAT_IDX[p.category]].filter(function (q) { return q !== p; });
      var self = this, done = false;
      if (this.r() < p.sub) {
        var ok = subs.filter(function (q) { return self.shelfAlive(q.idx) > 0; });
        if (ok.length) { var q = ok[Math.floor(this.r() * ok.length)]; c.got.push({ i: q.idx, e: this.takeAlive(this.inv[q.idx].shelf) }); done = true; }
      }
      if (!done) {
        c.failed++;
        if (!c.lastMiss) c.lastMiss = i;
        if (this.isPlayer && this.r() < 0.6) c.bubble = { text: josa(shortName(p), '이', '가') + ' 없네…', until: this.w.t + 22, bad: true };
      }
    }
    if (c.want.length) {
      c.path = route(c, P[c.want[0]].stand); c.state = 'toShelf';
      return;
    }
    if (!c.got.length) { this.leave(c, 'stock'); return; }
    // 줄 끝으로 걸어감. 도착해서 줄을 보고 설지 말지 정함
    c.path = route(c, { x: L.queue.x + Math.min(this.queue.length, C.QUEUE_MAX - 1) * L.queue.dx, y: L.queue.y });
    c.state = 'toQueue';
  };
  SP.leave = function (c, why) {
    var st = this.st(), self = this;
    st.lost++;
    if (why === 'queue') {
      st.lostQueue++;
      // 장바구니는 매대로 되돌림
      c.got.forEach(function (g) { self.inv[g.i].shelf.push(g.e); });
      c.got = [];
      if (this.isPlayer) c.bubble = { text: '줄이 너무 길어요', until: this.w.t + 25, bad: true };
      if (!(this.lastQueueMsg > this.w.t - 30)) { this.lastQueueMsg = this.w.t; this.emit({ type: 'queue', text: '계산 줄이 ' + this.queue.length + '명이라 손님이 그냥 나갔어요. 계산대에 한 명 더 놓아 보세요.' }); }
    }
    if (!c.cross && this.r() < C.CROSS_P) {
      st.crossOut++;
      var other = this.w.other(this), list = this.w.arrivals[other.isPlayer ? 'p' : 'a'];
      var wantIdx = c.lastMiss != null ? c.lastMiss : c.orig[0];
      list.push({ t: this.w.t + 12, want: [wantIdx], look: c.look, cross: true });
      list.sort(function (a, b) { return a.t - b.t; });
      if (this.isPlayer && why === 'stock' && c.lastMiss != null) {
        c.bubble = c.bubble || { text: '건너편 가 볼래요', until: this.w.t + 25, bad: true };
        if (!(this.lastLeaveMsg > this.w.t - 25)) this.lastLeaveMsg = this.w.t, this.emit({ type: 'cross', sku: c.lastMiss, text: '손님이 ' + josa(P[c.lastMiss].name, '을', '를') + ' 못 찾고 길 건너 AI 가게로 갔어요.' });
      }
    }
    c.state = 'leave';
    c.path = route(c, L.door);
    c.path.push({ x: L.door.x, y: 12.6 });
  };
  // 받침 보고 조사 고르기(을/를, 이/가)
  function josa(word, a, b) {
    var w = word.replace(/\(.*\)/g, '').trim(), ch = w.charCodeAt(w.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return word + b;
    return word + ((ch - 0xAC00) % 28 ? a : b);
  }
  function shortName(p) { return p.name.replace(/\(.*\)/, '').split(' ').slice(-1)[0]; }

  // ---------- 계산대 ----------
  SP.tickRegisters = function (dt) {
    var self = this, w = this.w;
    var manned = [false, false, false];
    this.staff.forEach(function (s) { if (s.task === 'counter' && s.state === 'work' && s.reg >= 0) manned[s.reg] = true; });
    if (this.kiosk) manned[2] = true;
    for (var r = 0; r < 3; r++) {
      var R = this.regs[r];
      if (R.busy) {
        if (!manned[r]) { // 직원이 떠나면 손님은 줄 맨 앞으로
          this.queue.unshift(R.busy); R.busy.state = 'queue'; R.busy = null; continue;
        }
        R.t -= dt;
        if (R.t <= 0) this.checkout(R.busy, r);
      } else if (manned[r] && this.queue.length && this.queue[0].state === 'queue' && Math.abs(this.queue[0].x - L.queue.x) < 0.6) {
        var c = this.queue.shift();
        R.busy = c; c.state = 'pay';
        var spot = r < 2 ? L.registers[r] : L.kiosk;
        c.x = spot.x; c.y = spot.y;
        R.t = (C.CASH_BASE + C.CASH_PER_ITEM * c.got.length) * (r === 2 ? C.KIOSK_SLOW : 1);
      }
    }
  };
  SP.checkout = function (c, r) {
    var st = this.st(), self = this;
    c.got.forEach(function (g) {
      var i = g.i, p = P[i];
      st.sales += p.price; st.cogs += p.cost; st.units++;
      self.inv[i].ledger--;
      self.sales[i][self.w.day] = (self.sales[i][self.w.day] || 0) + 1;
    });
    this.regs[r].busy = null;
    c.state = 'exit';
    c.path = route(c, L.door); c.path.push({ x: L.door.x, y: 12.6 });
  };

  // ---------- 직원 ----------
  SP.tickStaff = function (dt) {
    for (var k = this.staff.length - 1; k >= 0; k--) {
      var s = this.staff[k];
      s.anim += dt * 0.5;
      if (s.bubble && this.w.t > s.bubble.until) s.bubble = null;
      if (s.state === 'leaving') { if (move(s, C.STAFF_SPEED * dt)) this.staff.splice(k, 1); continue; }
      if (s.path.length) { s.moving = true; if (!move(s, C.STAFF_SPEED * dt)) continue; }
      s.moving = false;
      switch (s.task) {
        case 'counter': this.doCounter(s, dt); break;
        case 'shelve': this.doShelve(s, dt); break;
        case 'check': this.doCheck(s, dt); break;
        case 'count': this.doCount(s, dt); break;
        case 'waste': this.doWaste(s, dt); break;
        default: this.goIdle(s);
      }
    }
  };
  SP.goIdle = function (s) {
    if (Math.abs(s.x - L.back.x) > 1.5 || Math.abs(s.y - L.back.y) > 0.3) { s.path = route(s, { x: L.back.x - 0.3 * (s.id % 4), y: L.back.y }); s.state = 'walk'; }
    else s.state = 'idle';
  };
  SP.doCounter = function (s) {
    if (s.reg < 0) {
      var used = {}; this.staff.forEach(function (o) { if (o !== s && o.task === 'counter' && o.reg >= 0) used[o.reg] = 1; });
      s.reg = used[0] ? 1 : 0;
      var R = L.registers[s.reg];
      s.path = route(s, { x: R.sx, y: R.sy }); s.state = 'walk';
      if (!s.path.length) s.state = 'work';
      return;
    }
    var R2 = L.registers[s.reg];
    if (Math.abs(s.x - R2.sx) < 0.05 && Math.abs(s.y - R2.sy) < 0.05) s.state = 'work';
    else { s.path = route(s, { x: R2.sx, y: R2.sy }); s.state = 'walk'; }
  };
  SP.shelveNeed = function (i) {
    var v = this.inv[i], p = P[i];
    var room = p.cap - v.shelf.length;
    return Math.min(room, this.alive(v.back));
  };
  SP.doShelve = function (s, dt) {
    var self = this;
    if (s.carry.length) {
      // 카트에 실은 품목을 하나씩 매대에 채움
      var i = s.carry[0].i, p = P[i], v = this.inv[i];
      if (dist(s, p.stand) > 0.1) { s.path = route(s, p.stand); s.state = 'walk'; return; }
      s.state = 'work';
      s.timer += dt;
      while (s.timer >= C.SHELVE_MIN && s.carry.length && s.carry[0].i === i) {
        if (v.shelf.length >= p.cap) { v.back.push(s.carry.shift().e); continue; }
        s.timer -= C.SHELVE_MIN; v.shelf.push(s.carry.shift().e);
      }
      if (!s.carry.length) { s.carryIdx = null; s.carryCat = null; s.timer = 0; }
      return;
    }
    // 다음 진열 카테고리: 매대가 비어 가는 정도 × 잘 팔리는 정도
    var best = null, bs = 0;
    for (var c = 0; c < CATS.length; c++) {
      var sc = 0;
      BY_CAT[c].forEach(function (q) {
        var need = self.shelveNeed(q.idx); if (need <= 0) return;
        var al = self.alive(self.inv[q.idx].shelf), fill = al / q.cap;
        sc += (1 - fill) * (1 - fill) * (q.base + 2) * (al === 0 ? 3 : 1);
      });
      if (this.staff.some(function (o) { return o !== s && o.carryCat === CATS[c].id; })) sc *= 0.15;
      if (sc > bs) { bs = sc; best = c; }
    }
    if (best == null || bs < 1) { s.state = 'idle'; if (dist(s, L.backDoor) > 0.5 && !s.path.length) s.path = route(s, L.backDoor); return; }
    // 창고 문에서 카트에 실음
    if (dist(s, L.backDoor) > 0.3) { s.path = route(s, L.backDoor); s.state = 'walk'; return; }
    var d = this.w.day, room = C.CARRY;
    var list = BY_CAT[best].slice().sort(function (a, b) { return self.alive(self.inv[a.idx].shelf) / a.cap - self.alive(self.inv[b.idx].shelf) / b.cap; });
    list.forEach(function (q) {
      var v3 = self.inv[q.idx], n = Math.min(room, self.shelveNeed(q.idx));
      if (n <= 0) return;
      v3.back.sort(function (a, b) { return a - b; });
      for (var k = 0; k < v3.back.length && n > 0;) {
        if (v3.back[k] >= d) { s.carry.push({ i: q.idx, e: v3.back.splice(k, 1)[0] }); n--; room--; } else k++;
      }
    });
    // 매대 순서대로 돌도록 정렬
    s.carry.sort(function (a, b) { return P[a.i].stand.x + P[a.i].stand.y * 0.01 - P[b.i].stand.x - P[b.i].stand.y * 0.01; });
    s.carryCat = CATS[best].id; s.carryIdx = s.carry.length ? s.carry[0].i : null;
    s.state = 'walk';
  };
  SP.doCheck = function (s, dt) {
    if (dist(s, L.dock) > 0.1) { s.path = route(s, L.dock); s.state = 'walk'; return; }
    var line = null;
    for (var k = 0; k < this.deliv.length; k++) if (!this.deliv[k].checked) { line = this.deliv[k]; break; }
    if (!line) { s.state = 'idle'; if (s.doneSaid !== this.w.day) { s.doneSaid = this.w.day; this.emit({ type: 'info', text: '검수 끝. 오늘 들어온 ' + this.deliv.length + '줄 다 확인했어요.' }); } return; }
    s.state = 'work'; s.timer += dt;
    if (s.timer >= C.CHECK_MIN) {
      s.timer = 0; line.checked = true;
      if (line.got < line.ordered) {
        var diff = line.ordered - line.got;
        this.inv[line.i].ledger -= diff;
        this.st().caught++;
        s.bubble = { text: '안 왔어요!', until: this.w.t + 30, bad: true };
        this.emit({ type: 'caught', sku: line.i, big: true, ordered: line.ordered, got: line.got, text: '검수: ' + P[line.i].name + ' ' + line.ordered + '개 온다더니 ' + line.got + '개. 장부 고치고 청구에서 뺐어요.' });
      }
    }
  };
  SP.countOrder = function () {
    var order = CATS.map(function (c) { return c.id; });
    if (this.countPriority) { order.splice(order.indexOf(this.countPriority), 1); order.unshift(this.countPriority); }
    return order;
  };
  SP.doCount = function (s, dt) {
    var d = this.w.day, self = this;
    if (s.target == null) {
      // 다음 셀 품목: 먼저 고른 카테고리 → 오늘 아직 안 센 것
      var order = this.countOrder(), pick = null;
      for (var a = 0; a < order.length && pick == null; a++) {
        var list = BY_CAT[CAT_IDX[order[a]]];
        for (var b = 0; b < list.length; b++) if (this.inv[list[b].idx].countedDay !== d) { pick = list[b].idx; break; }
      }
      if (pick == null) { s.state = 'idle'; if (s.doneCount !== d) { s.doneCount = d; this.emit({ type: 'info', text: '실사 끝. 오늘 전 품목을 다 셌어요.' }); } return; }
      s.target = pick; s.timer = 0;
      s.path = route(s, P[pick].stand); s.state = 'walk'; return;
    }
    s.state = 'work'; s.timer += dt;
    if (s.timer >= C.COUNT_MIN) {
      var i = s.target, v = this.inv[i], real = v.shelf.length + v.back.length;
      v.countedDay = d;
      if (this.countPriority && P[i].category === this.countPriority) {
        var left = BY_CAT[CAT_IDX[this.countPriority]].some(function (q) { return self.inv[q.idx].countedDay !== d; });
        if (!left) this.countPriority = null;
      }
      if (v.ledger !== real) {
        var diff = v.ledger - real, before = v.ledger;
        v.ledger = real;
        if (diff > 0) {
          this.st().found++; this.st().foundUnits += diff;
          s.bubble = { text: '장부 ' + before + ' · 실제 ' + real, until: this.w.t + 40, bad: true };
          this.emit({ type: 'found', sku: i, big: true, before: before, real: real,
            text: '실사: ' + P[i].name + ' 장부엔 ' + before + '개, 실제는 ' + real + '개. 장부를 고쳤어요. 이제 추천 발주가 맞게 나와요.' });
        }
      }
      s.target = null; s.timer = 0;
    }
  };
  SP.doWaste = function (s, dt) {
    var d = this.w.day;
    if (s.target == null) {
      var best = null, bn = 0;
      for (var i = 0; i < P.length; i++) { var n = this.dead(this.inv[i].shelf); if (n > bn) { bn = n; best = i; } }
      if (best != null) { s.target = best; s.where = 'shelf'; s.path = route(s, P[best].stand); s.state = 'walk'; return; }
      for (i = 0; i < P.length; i++) { if (this.dead(this.inv[i].back) > 0) { best = i; break; } }
      if (best != null) { s.target = best; s.where = 'back'; s.path = route(s, L.bin); s.state = 'walk'; return; }
      s.state = 'idle';
      if (s.doneWaste !== d) { s.doneWaste = d; this.emit({ type: 'info', text: '폐기 정리 끝. 매대에 지난 상품이 없어요.' }); }
      return;
    }
    s.state = 'work'; s.timer += dt;
    var v = this.inv[s.target], lots = s.where === 'shelf' ? v.shelf : v.back;
    while (s.timer >= C.WASTE_MIN) {
      s.timer -= C.WASTE_MIN;
      var k = -1; for (var j = 0; j < lots.length; j++) if (lots[j] < d) { k = j; break; }
      if (k < 0) { s.target = null; s.timer = 0; return; }
      lots.splice(k, 1); v.ledger--;   // 폐기 등록 → 장부에서 빠짐
    }
  };

  // ---------- AI 점장 Lv2(경력 점장) ----------
  SP.aiMorning = function () {
    var alba = this.staff.filter(function (s) { return s.kind === 'alba'; })[0];
    if (alba) this.assign(alba, 'waste');
    var m = this.staff.filter(function (s) { return s.kind === 'manager'; })[0];
    if (m) this.assign(m, 'counter');
  };
  SP.aiTick = function () {
    var alba = this.staff.filter(function (s) { return s.kind === 'alba'; })[0];
    if (!alba) return;
    // 폐기 끝나면 진열, 줄이 길면 계산대, 줄이 줄면 다시 진열
    if (alba.task === 'waste' && alba.doneWaste === this.w.day) this.assign(alba, 'shelve');
    if (alba.task === 'shelve' && this.queue.length >= 4 && !alba.carry.length) this.assign(alba, 'counter');
    else if (alba.task === 'counter' && this.queue.length <= 1 && alba.state === 'work' && !this.regs[alba.reg].busy) this.assign(alba, 'shelve');
  };
  SP.aiNight = function () {
    // 3일에 한 번, 문 닫고 전 품목 실사
    if ((this.w.day + 1) % 3 === 0) {
      var self = this;
      P.forEach(function (p, i) { var v = self.inv[i]; v.ledger = v.shelf.length + v.back.length; });
    }
  };

  function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  function move(o, step) {
    while (step > 0 && o.path.length) {
      var p = o.path[0], dx = p.x - o.x, dy = p.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= step) { o.x = p.x; o.y = p.y; o.path.shift(); step -= d; o.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : -1) : o.dir; }
      else { o.x += dx / d * step; o.y += dy / d * step; step = 0; if (Math.abs(dx) > 0.01) o.dir = dx > 0 ? 1 : -1; }
    }
    return o.path.length === 0;
  }

  // ---------- 세계(두 가게, 같은 동네) ----------
  function World(seed, opts) {
    opts = opts || {};
    this.seed = seed;
    this.day = 0; this.t = C.OPEN;
    this.weather = makeWeather(seed);
    this.startDow = opts.startDow != null ? opts.startDow : 1;
    this.me = new Store(this, { isPlayer: true, name: '내 가게', rngKey: 'p' });
    this.ai = new Store(this, { ai: 2, name: 'AI 가게', rngKey: 'a' });
    this.arrivals = { p: [], a: [] };
    this.dayOver = false; this.over = false;
    this.me.init(); this.ai.init();
    this.beginDay();
  }
  var WP = World.prototype;
  WP.other = function (s) { return s === this.me ? this.ai : this.me; };
  WP.dow = function (d) { return dowOf(this.startDow, d == null ? this.day : d); };
  WP.beginDay = function () {
    var d = this.day;
    var base = makeArrivals(this.seed, d, this.weather.actual[d], this.dow(d));
    this.arrivals.p = base.map(function (a) { return { t: a.t, want: a.want.slice(), look: a.look }; });
    this.arrivals.a = base.map(function (a) { return { t: a.t, want: a.want.slice(), look: a.look }; });
    this.t = C.OPEN; this.dayOver = false; this.locked = false; this.lastTrack = -1;
    this.me.stats[d] = this.me.stats[d] || this.me.newStats();
    this.ai.stats[d] = this.ai.stats[d] || this.ai.newStats();
    this.me.startDay(); this.ai.startDay();
    this.record();
  };
  WP.record = function () {
    var self = this;
    [this.me, this.ai].forEach(function (s) {
      s.track.push({ day: self.day, t: self.t, inv: P.map(function (p, i) { var v = s.inv[i]; return [v.ledger, s.shelfAlive(i), v.shelf.length + v.back.length]; }) });
    });
  };
  WP.tick = function (dt) {
    if (this.dayOver || this.over) return;
    var t0 = this.t;
    this.t = Math.min(C.CLOSE, this.t + dt);
    if (!this.locked && this.t >= C.CUTOFF) { this.locked = true; this.me.lockOrder(); this.ai.lockOrder(); }
    this.me.tick(this.t - t0); this.ai.tick(this.t - t0);
    var slot = Math.floor((this.t - C.OPEN) / 30);
    if (slot !== this.lastTrack) { this.lastTrack = slot; this.record(); }
    if (this.t >= C.CLOSE) {
      this.me.endDay(); this.ai.endDay();
      this.dayOver = true;
      if (this.day >= C.DAYS - 1) this.over = true;
    }
  };
  WP.nextDay = function () {
    if (!this.dayOver || this.over) return;
    this.day++;
    this.beginDay();
  };

  function fmtTime(t) { var h = Math.floor(t / 60), m = Math.floor(t % 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function won(n) { n = Math.round(n); return (n < 0 ? '-' : '') + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  return { C: C, P: P, CATS: CATS, BY_CAT: BY_CAT, CAT_IDX: CAT_IDX, L: L, WEATHER: WEATHER, World: World, Store: Store,
    rng: rng, hash: hash, josa: josa, route: route, wMult: wMult, fmtTime: fmtTime, won: won, shortName: shortName };
})();
if (typeof module !== 'undefined') module.exports = SD;
