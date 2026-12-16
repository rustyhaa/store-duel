// ===== STORE DUEL 엔진 (화면 없음 — 브라우저와 node 밸런스 시뮬에서 같이 씀) =====
// 시간 단위: 게임 분. 하루 = 07:00~24:00 (1020분). 실제 90초.
var SD = (function () {
  'use strict';

  var C = {
    OPEN: 7 * 60, CLOSE: 24 * 60, DAY_MIN: 17 * 60, DAYS: 28, WEEK: 7,   // 한 판 4주, 주마다 결산
    SHUT: 22 * 60,                // 기본은 밤 10시에 문 닫음(심야 영업을 들이면 자정까지)
    REAL_SEC_PER_DAY: 120,        // 문 연 15시간 = 실제 2분(문 닫은 밤은 건너뜀)
    STOPS: 3,                     // 화면 손님 한 명이 들르는 매대 수(최대)
    BROWSE: 0.8,                  // 매대 앞에서 고르는 시간(분)
    CROWD: 10,                    // 화면 손님 한 명 = 실제 손님 10명 몫(시티즈처럼 사람 수를 줄여 보여 줌)
    MERGE_WAIT: 60,               // 따로 오는 손님을 묶으려고 기다리는 시간(분)
    SPRITES_H: 3,                 // 붐비는 시간에도 한 시간에 화면 손님은 이만큼까지(그만큼 한 명이 여러 명 몫)
    CUTOFF: 10 * 60,              // 발주 마감 오전 10시
    DEMAND_SCALE: 2.2,            // 상품표 demand(게임 단위) × 이 값 = 하루 판매 개수
    ITEMS_PER_CUSTOMER: 1.3,      // 손님 한 명이 고르는 품목 수(개수는 아래 QTY)
    CUST_SPEED: 0.8,              // 칸/분
    STAFF_SPEED: 2.0,
    CASH_BASE: 0.6, CASH_PER_ITEM: 0.25,   // 계산 시간(분): 한 명 평균 1분 남짓   // 계산 시간(분)
    KIOSK_SLOW: 1.5,
    SHELVE_MIN: 0.25,             // 1개 진열
    CARRY: 30,                    // 카트 한 번에 싣는 개수
    COUNT_MIN: 0.25,               // 실사 1품목(바코드 찍고 세기)
    CHECK_MIN: 0.4,               // 검수 1줄(상자 수 확인)
    BALK_P: 0.5,                  // 4분 넘게 기다리게 된 손님 중 그냥 나가는 비율
    WAIT_OK: 4, WAIT_SPAN: 8,     // 계산 기다림이 4분 넘으면 손님이 돌아서기 시작, 12분이면 거의 다
    QUEUE_MAX: 6,                 // 줄 그림에 서는 자리 수
    WAGE: 10320,                  // 시급(2026 최저임금)
    JUHYU: 1.2,                   // 주휴수당: 주 15시간 넘게 일하는 알바는 주 40시간 기준 8시간치를 더 받음(시급 × 1.2). 하루 단기 알바는 없음
    ROYALTY: 0.30,                // 가맹 본부 몫: 매출총이익(매출 − 상품 원가)의 30%(점주 7 : 본부 3)
    RENT_DAY: 50000,              // 임대료: 월 150만 원 ÷ 30일(주거지 골목 점포)
    POWER_DAY: 31700,             // 전기료: 월 95만 원(40㎡ 점포 2월 사례) ÷ 30일
    SUPPORT_DAY: 50000,           // 가맹 본부 지원금: 월 150만 원 ÷ 30일(공개 보도의 지원 150~200만 원 중 낮은 쪽)
    NIGHT_POWER: 1.15,            // 심야 영업이면 전기료 15% 더
    TEMP_SHIFT: 240,              // 단기 알바 4시간
    TEMP_MAX: 2,
    KIOSK_FEE: 10000, CCTV_FEE: 5000,   // 하루 사용료(월 약 30만·15만 원)
    START_CASH: 3000000,
    SHRINK_P: { '낮음': 0.03, '중간': 0.08, '높음': 0.18 },
    MISS_P: 0.02,                 // 입고 오류: 드물게 한 줄이 덜 옴(검수 안 하면 실사 전까지 장부에 그대로)
    ROOM: 14, RACK_ADD: 5, RACK_FEE: 5000, BOX: 12,   // 상온 창고 상자 자리, 선반 한 단 투자
    AISLE_P: 0.015, AISLE_MAX: 0.12,         // 통로 상자 하나당 손님이 돌아갈 확률
    AMB_DAYS: 1.5,                // 상온 추천 발주 = 예상 판매 × 이 값(매대는 꽉 채움)
    CROSS_P: 0.5,
    OOS_SUB: 0.45,                // 결품 때 다른 상품으로 대체(FMI/GMA 2002: 다른 브랜드 26% + 같은 브랜드 19%)
    OOS_ELSE: 0.31 / 0.55,        // 대체 못 하면 남은 몫 중 다른 가게로 가는 비율(31% / (31+15+9))
    // 기력: 일하면 줄고 휴식 칸에서 참. 밤새 조금 회복.
    E_WORK: 0.08, E_IDLE: 0.025, E_REST: 1.0, E_NIGHT: 65,
    PERISH_TGT: 1.0,              // 신선식품 추천 발주 = 예상 판매 × 이 값
    E_SLOW: 50, E_FLOOR: 0.5,                   // 이 밑이면 일이 느려짐
    E_TIRED: 35,                  // 이 밑이면 진열 때 선입선출을 빼먹고, 검수에서 누락을 놓침
    E_SPENT: 25,                  // 이 밑이면 계산 때 가끔 안 찍음(분실·장부 어긋남)
    CHECK_SLIP: 0.65, SCAN_SLIP: 0.05,
    CHECK_UNTIL: 12 * 60,         // 검수 알림은 정오까지
    DISC_T: 19 * 60,              // AI가 마감 할인을 정하는 시각(플레이어는 언제든)
    DISC: 0.3,                    // 마감 할인율
    DEAL_PULL: 1.0,              // 할인 상품 1개당 할인 보고 오는 손님 기대 수
    DEAL_BASKET: 0.5,
    PROMO_BASKET: 0.6,           // 행사 상품을 사러 온 손님이 다른 상품 하나를 같이 살 확률(평소 0.32)            // 할인 보러 온 손님이 다른 상품 하나를 같이 살 확률
    LOOK_MIN: 30,                // 길 건너 둘러보기: 직원 한 명이 30분 자리를 비움(대략만 보임)
    SPY_FEE: 30000,              // 시장조사원: 현금을 내면 AI 가게 숫자를 정확히 알려 줌(하루 한 번)
    BUILD: { kiosk: 300, cctv: 180, rack: 120, night: 600 },   // 투자 공사·준비 시간(게임 분, 문 연 시간에만 흐름)
    NIGHT_PAY: 1.5,               // 밤 10시 넘어 일하면 시급 1.5배
    MISSION_BONUS: 50000,         // 본사 주간 미션 장려금
    GRANT: 100000,                // 주간 보상: 본사 지원금
    // 행사 종류: k = 반응 크기, price = 받는 값 비율, cost = 원가 비율(행사 비용 대부분을 제조사가 냄 → 점포 마진율은 평소와 비슷)
    PROMO_TYPES: { '1+1': { k: 1.5, price: 0.5, cost: 0.4 }, '2+1': { k: 1.0, price: 0.67, cost: 0.56 }, '할인': { k: 0.6, price: 0.8, cost: 0.72 } }
  };

  // 밸런스 시뮬에서 규칙 하나씩 끄고 켜 보는 스위치(게임에선 늘 비어 있음)
  var K = C.KNOB = {};
  function cyc(p) { return K.daily ? 1 : p.cycle; }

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
  // 냉동 만두는 냉동 평대로(상온 즉석 칸에 있으면 안 됨)
  P.forEach(function (p) { if (p.id === 'I04') p.category = 'icecream'; });
  CATS.forEach(function (c) { if (c.id === 'icecream') c.name = '아이스크림·냉동'; });
  var CAT_IDX = {}; CATS.forEach(function (c, i) { CAT_IDX[c.id] = i; });
  // 보관 구역: 상온은 매대 + 작은 창고, 냉장·냉동은 매대가 끝(창고 없음)
  var ZONE = { bento: 'cold', rice: 'cold', chilled: 'cold', fresh: 'cold', icecream: 'frozen' };
  var DEPTH = { drink: 5, liquor: 4, chilled: 3, bento: 2, rice: 3, fresh: 2, instant: 3, snack: 3, daily: 3, icecream: 4 };
  var CASE = { drink: 20, liquor: 20, instant: 12, snack: 15, daily: 10 };
  var CASE_ID = { D02: 6, L02: 6, H03: 4, H01: 10, I05: 12 };
  var CYCLE = { bento: 1, rice: 1, chilled: 1, fresh: 1, drink: 2, liquor: 2, instant: 2, snack: 2, icecream: 2, daily: 3 };
  var PHASE = { drink: 0, liquor: 0, instant: 1, snack: 1, icecream: 1, daily: 0 };
  P.forEach(function (p, i) {
    p.idx = i;
    p.base = p.demand.residential * C.DEMAND_SCALE;     // 하루 기본 판매 개수(주거지)
    p.zone = ZONE[p.category] || 'amb';
    p.depth = DEPTH[p.category] || 3;
    // 진열 가능량 = 앞줄 칸(facing) × 깊이. 날씨 탈 때 늘려 놓을 자리까지 잡음
    var capT = Math.max(4, Math.min(30, Math.round(Math.max(p.base * 1.25 + 1, p.base * Math.max(p.rain, p.heat) * 0.5))));
    // 냉동 평대는 이틀에 한 번 받으니 이틀 반치가 들어갈 만큼(창고가 없음)
    if (ZONE[p.category] === 'frozen') capT = Math.max(8, Math.round(p.base * 2.6));
    p.face = Math.max(2, Math.ceil(capT / p.depth));
    p.cap = p.face * p.depth;
    p.caseSize = CASE_ID[p.id] || CASE[p.category] || 12;
    p.perish = p.shelf_life_days <= 3;
    p.shape = hourShape(p.peak);
    // 발주 주기: 빨리 상하는 건 매일, 음료·라면·과자·술·아이스크림은 이틀, 생활용품은 사흘
  });
  P.forEach(function (p) { p.cycle = CYCLE[p.category] || 1; p.phase = PHASE[p.category] || 0; });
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
    rain: { name: '비', traffic: 0.95 },
    heat: { name: '폭염', traffic: 0.97 },
    cold: { name: '한파', traffic: 0.92 }
  };
  // 날씨는 수요를 적당히 흔드는 정도로(판을 가르지 않게): 원래 영향의 절반만
  // 1·2주차는 약하게, 3주차부터 조금 세게(그래도 판을 가르지 않을 만큼)
  var W_SOFT = 0.35;
  function wSoft(d) { return d == null ? W_SOFT : d < 14 ? 0.25 : 0.45; }
  function wMult(p, w, d) {
    var k = K.noWeather ? 0 : wSoft(d) * (K.weatherX || 1);
    function soft(m) { return 1 + (m - 1) * k; }
    if (w === 'rain') return soft(p.rain);
    if (w === 'heat') return soft(p.heat);
    if (w === 'cold') {
      if (p.category === 'instant') return soft(1.35);
      if (p.category === 'icecream') return soft(0.4);
      if (p.category === 'drink') return soft(0.75);
      return 1;
    }
    return 1;
  }
  // 날씨는 주 단위로 만들어 붙임(판이 끝없이 이어져도 같은 씨앗이면 같은 날씨)
  function makeWeather(seed) {
    var o = { actual: [], forecast: [] };
    o.ensure = function (upTo) { while (o.actual.length <= upTo) weatherWeek(seed, o, o.actual.length / 7); };
    o.ensure(20);
    return o;
  }
  function weatherWeek(seed, o, wk) {
    var r = rng(seed + ':weather:' + wk);
    var kinds = ['sun', 'cloud', 'rain', 'heat', 'cold'];
    var w = [0.32, 0.22, 0.24, 0.11, 0.11];
    var days = [], d;
    for (d = 0; d < 7; d++) days.push(r.wpick(kinds, w));
    // 주마다 비 오는 날이 하나는 있게(우산·컵라면 판단이 생기도록), 첫날은 비 아님
    if (wk === 0 && days[0] === 'rain') days[0] = 'cloud';
    if (days.indexOf('rain') < 0) days[r.int(wk === 0 ? 1 : 0, 6)] = 'rain';
    days.forEach(function (k) {
      o.actual.push(k);
      // 예보: 가끔 빗나감(20%)
      o.forecast.push(r() < 0.2 ? (k === 'rain' ? 'cloud' : (k === 'sun' ? 'cloud' : k)) : k);
    });
  }

  // ---------- 상권 ----------
  // 같은 상품표를 상권마다 다르게 굴림: 카테고리 배율, 시간대, 요일. 하루 전체 손님 수는 상권끼리 비슷하게 맞춤
  var AREAS = {
    home: { name: '주거지', desc: '저녁·주말에 붐벼요. 유제품·생활용품·맥주가 잘 나가요.',
      cat: { chilled: 1.2, fresh: 1.15, liquor: 1.15, daily: 1.25, bento: 0.9, rice: 0.9 },
      hour: function (h) { return h >= 17 && h < 22 ? 1.25 : h < 10 ? 0.9 : 1; }, dow: { 0: 1.1, 5: 1.05, 6: 1.12 } },
    office: { name: '오피스', desc: '출근·점심에 몰리고 주말엔 한산해요. 도시락·김밥·커피가 잘 나가요.',
      cat: { bento: 1.35, rice: 1.35, drink: 1.15, chilled: 1.1, liquor: 0.7, daily: 0.75, snack: 0.95 },
      hour: function (h) { return h < 10 ? 1.5 : h >= 11 && h < 14 ? 1.7 : h >= 17 && h < 20 ? 1.15 : h >= 21 ? 0.4 : 0.85; }, dow: { 0: 0.45, 5: 1.05, 6: 0.5 } },
    campus: { name: '대학가', desc: '밤에 붐비고 금요일이 대목이에요. 라면·과자·술이 잘 나가요.',
      cat: { instant: 1.35, snack: 1.25, liquor: 1.3, drink: 1.1, icecream: 1.15, bento: 0.9, chilled: 0.85, daily: 0.85, fresh: 0.8 },
      hour: function (h) { return h < 10 ? 0.6 : h >= 20 ? 1.5 : 1; }, dow: { 0: 0.85, 5: 1.15, 6: 0.95 } }
  };
  (function () {   // 상권끼리 한 주 전체 수요를 맞추는 배율
    function weekTotal(a) {
      var tot = 0;
      for (var dow = 0; dow < 7; dow++) P.forEach(function (p) {
        for (var h = 0; h < 17; h++) tot += p.base * (a.cat[p.category] || 1) * (a.dow[dow] || 1) * p.shape[h] * a.hour(h + 7);
      });
      return tot;
    }
    var ref = weekTotal(AREAS.home);
    for (var k in AREAS) AREAS[k].scale = ref / weekTotal(AREAS[k]);
  })();
  function areaMult(p, area, dow, h) {
    var a = AREAS[area] || AREAS.home;
    return a.scale * (a.cat[p.category] || 1) * (dow == null ? 1 : (a.dow[dow] || 1)) * (h == null ? 1 : a.hour(h));
  }
  // 상권 기본 하루 판매(문 연 시간 07~22시, 요일 평균) = 본사가 첫날 주는 기본값
  function areaBase(p, area) {
    var a = AREAS[area] || AREAS.home, hs = 0, dw = 0;
    for (var h = 0; h < 15; h++) hs += p.shape[h] * a.hour(h + 7);
    for (var dow = 0; dow < 7; dow++) dw += (a.dow[dow] || 1) / 7;
    return p.base * a.scale * (a.cat[p.category] || 1) * hs * dw;
  }

  // ---------- 단골 ----------
  var FANS = {
    home: [{ label: '아침 우유 단골', id: 'C01', h: 8.2 }, { label: '저녁 도시락 단골', id: 'B05', h: 18.6 },
      { label: '퇴근길 맥주 단골', id: 'L01', h: 20.3 }, { label: '주말 아이스크림 단골', id: 'F01', h: 15, on: [0, 6] }],
    office: [{ label: '출근길 컵커피 단골', id: 'C04', h: 8.3, on: [1, 2, 3, 4, 5] }, { label: '점심 도시락 단골', id: 'B01', h: 12.2, on: [1, 2, 3, 4, 5] },
      { label: '오후 에너지드링크 단골', id: 'D05', h: 15.5, on: [1, 2, 3, 4, 5] }, { label: '야근 컵라면 단골', id: 'I01', h: 20.5, on: [1, 2, 3, 4] }],
    campus: [{ label: '아침 삼각김밥 단골', id: 'R01', h: 9.4 }, { label: '오후 젤리 단골', id: 'S04', h: 15.2 },
      { label: '저녁 떡볶이 단골', id: 'I03', h: 19 }, { label: '밤 맥주 단골', id: 'L02', h: 21.3 }]
  };

  // ---------- 본사 행사 ----------
  // 행사 반응 = 상품 기본 반응 × 그 주 상황. 같은 상품을 연달아 하면 약해지고, 같은 칸에 겹치면 나눠 먹고,
  // 상권·할인 깊이·길 건너 행사·매대에 깔린 양·주마다 작은 흔들림이 곱해짐(같은 날짜 씨앗이면 누구나 같은 값)
  var ELAS = { snack: 1.0, drink: 1.0, icecream: 0.9, liquor: 0.8, instant: 0.7, chilled: 0.6, rice: 0.5, bento: 0.4, fresh: 0.4, daily: 0.3 };
  var AREA_PROMO = { home: { daily: 1.25, liquor: 1.15, icecream: 1.1 }, office: { drink: 1.3, instant: 0.9, liquor: 0.75 }, campus: { snack: 1.3, instant: 1.3, liquor: 1.2, daily: 0.8 } };
  function pickPromos(seed, wk) {
    var r = rng(seed + ':promo:' + wk), out = [], used = {}, tries = 0;
    var pool = P.filter(function (p) { return !p.perish && p.zone !== 'cold'; });
    var n = 3 + (r() < 0.5 ? 1 : 0) + (r() < 0.2 ? 1 : 0), types = ['1+1', '2+1', '할인'];
    while (out.length < n && tries++ < 200) {
      var p = r.pick(pool);
      if (used[p.idx]) continue;
      used[p.idx] = true;
      out.push({ i: p.idx, type: r.pick(types), noise: 0.85 + r() * 0.3 });
    }
    return out;
  }

  // ---------- 매장 배치 (칸 단위, 24×12, y=0이 안쪽 벽) ----------
  // 실제 편의점 배치를 참고: 안쪽 벽 = 음료·주류 냉장고와 도시락·유제품 오픈 쇼케이스(손님을 안까지 끌어들임),
  // 가운데 = 곤돌라(과자는 주류 맞은편, 컵라면은 도시락 가까이), 입구 옆 = 계산대, 입구 쪽 = 냉동 평대·빵.
  // 상온 창고는 왼쪽 위 작은 방(직원만).
  var L = {
    W: 24, H: 12,
    room: { x0: 0, y0: 0, x1: 4.4, y1: 6.0 },
    rack: { x0: 0.2, x1: 4.2, y0: 0, y1: 1.6 },
    pallet: { x0: 0.4, x1: 1.9, y0: 3.2, y1: 4.0 },
    bench: { x0: 2.3, x1: 4.1, y0: 5.35, y1: 5.8 },
    shelves: {
      drink:    { x0: 4.8,  x1: 10.6, y0: 0,   y1: 1.6, kind: 'cooler', tiers: 4 },
      liquor:   { x0: 10.8, x1: 14.8, y0: 0,   y1: 1.6, kind: 'cooler', tiers: 4 },
      chilled:  { x0: 15.0, x1: 18.2, y0: 0,   y1: 1.6, kind: 'open', tiers: 3 },
      bento:    { x0: 18.4, x1: 21.0, y0: 0,   y1: 1.6, kind: 'open', tiers: 3 },
      rice:     { x0: 21.0, x1: 23.8, y0: 0,   y1: 1.6, kind: 'open', tiers: 3 },
      daily:    { x0: 5.4,  x1: 10.2, y0: 3.1, y1: 3.9, kind: 'gondola', tiers: 3 },
      snack:    { x0: 11.2, x1: 16.4, y0: 3.1, y1: 3.9, kind: 'gondola', tiers: 3 },
      instant:  { x0: 17.4, x1: 22.6, y0: 3.1, y1: 3.9, kind: 'gondola', tiers: 3 },
      fresh:    { x0: 6.6,  x1: 10.4, y0: 6.3, y1: 7.3, kind: 'open', tiers: 2, low: true },
      icecream: { x0: 14.6, x1: 21.4, y0: 6.3, y1: 7.3, kind: 'chest' }
    },
    counter: { x0: 0.6, x1: 6.0, y0: 8.7, y1: 9.4 },
    registers: [{ x: 2.0, y: 9.95, sx: 2.0, sy: 8.25 }, { x: 4.4, y: 9.95, sx: 4.4, sy: 8.25 }],
    kiosk: { x: 6.9, y: 9.95 },
    queue: { x: 7.3, y: 10.6, dx: 0.8 },      // 줄은 오른쪽(문 쪽)으로 늘어남
    door: { x: 12.6, y: 11.7 }, exitY: 12.6,
    back: { x: 3.0, y: 2.9 },                  // 창고 안 대기 자리
    backDoor: { x: 3.7, y: 4.8 },              // 카트에 싣는 자리(창고 문 안쪽)
    dock: { x: 1.2, y: 4.6 },                  // 입고 검수 자리(팔레트 앞)
    rest: { x: 2.7, y: 5.05 },
    aisleBox: { x: 5.2, y: 4.9 }               // 창고가 넘치면 상자를 쌓는 통로(창고 문 앞)
  };
  // SKU마다 매대 위 자리: 앞줄 칸 수에 비례한 세로 띠. 손님은 띠 앞 바닥에 섬
  CATS.forEach(function (c, ci) {
    var s = L.shelves[c.id], list = BY_CAT[ci], tot = 0, x = s.x0;
    list.forEach(function (p) { tot += p.face; });
    list.forEach(function (p) {
      var w = (s.x1 - s.x0) * p.face / tot;
      p.slot = { x: x, w: w, y0: s.y0, y1: s.y1 };
      p.stand = { x: x + w / 2, y: s.y1 + 0.45 };
      x += w;
    });
  });

  // ---------- 길 찾기: 0.5칸 격자, 막힌 칸 피해서 가고 직선으로 펴기 ----------
  var NR = 0.5, NX = L.W / NR, NY = L.H / NR;
  function inR(x, y, r, pad) { pad = pad || 0; return x >= r.x0 - pad && x < r.x1 + pad && y >= r.y0 - pad && y < r.y1 + pad; }
  function blockedAt(x, y, cust) {
    if (x < 0 || y < 0 || x >= L.W || y >= L.H) return true;
    for (var k in L.shelves) if (inR(x, y, L.shelves[k])) return true;
    if (inR(x, y, L.counter) || inR(x, y, L.rack) || inR(x, y, L.pallet) || inR(x, y, L.bench)) return true;
    // 창고 벽(오른쪽 벽에 문)
    if (x >= 4.2 && x < 4.8 && y < 6.3 && !(y >= 4.2 && y < 5.4)) return true;
    if (y >= 5.8 && y < 6.3 && x < 4.8) return true;
    if (cust) {
      if (x < 4.8 && y < 6.3) return true;            // 창고는 직원만
      if (x < 6.2 && y >= 6.3 && y < 8.7) return true; // 계산대 안쪽
    }
    return false;
  }
  var GRID = { s: new Uint8Array(NX * NY), c: new Uint8Array(NX * NY) };
  for (var gy = 0; gy < NY; gy++) for (var gx = 0; gx < NX; gx++) {
    GRID.s[gy * NX + gx] = blockedAt((gx + 0.5) * NR, (gy + 0.5) * NR, false) ? 1 : 0;
    GRID.c[gy * NX + gx] = blockedAt((gx + 0.5) * NR, (gy + 0.5) * NR, true) ? 1 : 0;
  }
  function cellOf(x, y) { return Math.max(0, Math.min(NY - 1, Math.floor(y / NR))) * NX + Math.max(0, Math.min(NX - 1, Math.floor(x / NR))); }
  function nearFree(c, g) {
    if (!g[c]) return c;
    var cx = c % NX, cy = (c / NX) | 0;
    for (var r = 1; r < 6; r++) for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
      var x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= NX || y >= NY) continue;
      if (!g[y * NX + x]) return y * NX + x;
    }
    return c;
  }
  function clear(g, x0, y0, x1, y1) {
    var d = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), n = Math.ceil(d / 0.2);
    for (var k = 1; k < n; k++) {
      var x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n;
      if (g[cellOf(x, y)]) return false;
      // 모서리 스치는 것도 피함
      if (g[cellOf(x + 0.12, y + 0.12)] || g[cellOf(x - 0.12, y - 0.12)] || g[cellOf(x + 0.12, y - 0.12)] || g[cellOf(x - 0.12, y + 0.12)]) return false;
    }
    return true;
  }
  var PATHS = {};
  var BFS_PREV = new Int32Array(NX * NY), BFS_Q = new Int32Array(NX * NY);
  function cellPath(a, b, g) {
    if (a === b) return [a];
    BFS_PREV.fill(-1); BFS_PREV[a] = a;
    var h = 0, t = 0; BFS_Q[t++] = a;
    while (h < t) {
      var c = BFS_Q[h++]; if (c === b) break;
      var cx = c % NX, nb = [cx > 0 ? c - 1 : -1, cx < NX - 1 ? c + 1 : -1, c - NX, c + NX];
      for (var k = 0; k < 4; k++) { var n = nb[k]; if (n < 0 || n >= NX * NY || g[n] || BFS_PREV[n] >= 0) continue; BFS_PREV[n] = c; BFS_Q[t++] = n; }
    }
    if (BFS_PREV[b] < 0) return [a, b];
    var out = [b]; while (out[0] !== a) out.unshift(BFS_PREV[out[0]]);
    return out;
  }
  function route(a, b, cust) {
    if (cust == null) cust = !a.kind;
    var g = cust ? GRID.c : GRID.s;
    var ca = nearFree(cellOf(a.x, a.y), g), cb = nearFree(cellOf(b.x, b.y), g), key = (cust ? 'c' : 's') + ca + ':' + cb;
    var pts = PATHS[key];
    if (!pts) {
      var cells = cellPath(ca, cb, g);
      pts = cells.map(function (c) { return { x: (c % NX + 0.5) * NR, y: (((c / NX) | 0) + 0.5) * NR }; });
      // 직선으로 펴기(보이는 데까지 건너뜀)
      var out = [pts[0]], i = 0;
      while (i < pts.length - 1) {
        var j = pts.length - 1;
        while (j > i + 1 && !clear(g, pts[i].x, pts[i].y, pts[j].x, pts[j].y)) j--;
        out.push(pts[j]); i = j;
      }
      PATHS[key] = pts = out;
    }
    var res = [];
    // 첫 점(내 칸 가운데)은 바로 다음 점이 보이면 건너뜀
    for (var k = 0; k < pts.length; k++) {
      if (k === 0 && pts.length > 1 && clear(g, a.x, a.y, pts[1].x, pts[1].y)) continue;
      if (k === pts.length - 1) break;
      res.push({ x: pts[k].x, y: pts[k].y });
    }
    res.push({ x: b.x, y: b.y });
    return res;
  }
  function exitPath(c) { var pth = route(c, L.door, true); pth.push({ x: L.door.x, y: L.exitY }); return pth; }

  // ---------- 손님 흐름(같은 날·같은 상권이면 같은 손님) ----------
  function dowOf(startDow, d) { return (startDow + d) % 7; }   // 0=일
  function dowMult(p, dow) {   // 요일 전체 흐름은 상권이 정함. 술은 어디서나 금·토에 더 나감
    return p.category === 'liquor' && (dow === 5 || dow === 6) ? 1.3 : 1;
  }
  // 밤 10시~자정: 술·라면·과자는 더 나가고 도시락·생활용품은 덜 나감
  var NIGHT_CAT = { liquor: 1.7, instant: 1.4, snack: 1.2, icecream: 1.0, drink: 0.9 };
  // 한 번에 몇 개 사는지(카테고리 평균). 음료·술은 여러 개, 도시락·생활용품은 보통 하나
  var QTY = { drink: 2.4, liquor: 2.4, snack: 2.2, instant: 2.2, icecream: 2.2, chilled: 2.0, rice: 1.8, fresh: 1.6, bento: 1.3, daily: 1.3 };
  function qtyOf(p) { return QTY[p.category] || 1.8; }
  var QTY_AVG = 2.0;
  function makeArrivals(seed, day, weather, dow, area, pm, promo) {
    var r = rng(seed + ':cust:' + day);
    var arr = [];
    var traffic = WEATHER[weather].traffic;
    for (var h = 0; h < 17; h++) {
      var lam = [], tot = 0;
      for (var i = 0; i < P.length; i++) {
        var p = P[i];
        var l = p.base * wMult(p, weather, day) * dowMult(p, dow) * p.shape[h] * areaMult(p, area, dow, h + 7) * (pm ? pm[i] : 1) * (h + 7 >= 22 ? (NIGHT_CAT[p.category] || 0.6) : 1);
        lam.push(l); tot += l;
      }
      // 손님 한 명 = 품목 1~2개 × 품목마다 몇 개(QTY). 화면 손님 하나는 손님 CROWD명을 묶은 것
      // 같은 날 팔리는 개수는 그대로 두려고, 여러 개 사는 품목은 그만큼 덜 고르게 함(가중치 ÷ 평균 개수)
      var nPeople = r.poisson(tot / C.ITEMS_PER_CUSTOMER / QTY_AVG * traffic);
      var purposeW = lam.map(function (l, i) { return (P[i].buy === '목적' ? l : l * 0.55) / qtyOf(P[i]); });
      var impulseW = lam.map(function (l, i) { return P[i].buy === '충동' ? l / qtyOf(P[i]) : 0; });
      var people = [];
      for (var k = 0; k < nPeople; k++) {
        var part = [];
        var one = [r.wpick(P, purposeW).idx];
        // 행사 보러 온 손님은 다른 것도 하나 더 집는 일이 많음(행사가 손님을 끄는 몫)
        if (r() < (promo && promo[one[0]] ? C.PROMO_BASKET : 0.32)) {
          var imp = r.wpick(P, impulseW).idx;
          if (imp !== one[0]) one.push(imp);
        }
        one.forEach(function (i) { var q = qtyOf(P[i]), n = Math.floor(q) + (r() < q - Math.floor(q) ? 1 : 0); for (var u = 0; u < Math.max(1, n); u++) part.push(i); });
        people.push(part);
      }
      // 같은 쪽 매대로 가는 사람끼리 묶음(화면 손님이 가게를 덜 헤매게)
      people.sort(function (a, b) { var sa = P[a[0]].stand, sb = P[b[0]].stand; return (sa.x - sb.x) || (sa.y - sb.y); });
      // 붐비는 시간엔 화면 손님 한 명이 더 많은 사람 몫을 맡음(한 시간에 화면 손님 SPRITES_H명 이하)
      var gs = Math.max(C.CROWD, Math.ceil(people.length / C.SPRITES_H));
      for (var g = 0; g < people.length; g += gs) {
        var parts = people.slice(g, g + gs);
        arr.push({ t: C.OPEN + h * 60 + r() * 60, want: [].concat.apply([], parts), parts: parts, look: r() < 0.5 ? 0 : 1 });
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
    this.inv = P.map(function () { return { ledger: 0, shelf: [], back: [], countedDay: -1, why: {}, fifo: 0 }; });
    this.customers = [];
    this.queue = [];
    this.staff = [];
    this.kiosk = false; this.cctv = false; this.rack = false;
    this.orders = {};          // 들어오는 날 → [qty...]
    this.override = {};        // 들어오는 날 → {idx: qty}  (플레이어가 고친 것)
    this.deliv = [];           // 오늘 들어온 줄(검수용)
    this.sales = P.map(function () { return []; });   // 날짜별 판매 개수
    this.wasteFlag = {};
    this.stats = [];
    this.events = [];
    this.track = [];           // 30분마다 장부·매대 기록
    this.countQueue = [];      // 매대를 눌러 실사 보낸 카테고리(차례대로)
    this.disc = {};            // 오늘 마감 할인 중인 품목
    this.discChoice = {};      // 날짜 → 'yes'(마감 할인) / 'no'(남으면 폐기)
    this.nextId = 1;
    this.regs = [{ busy: null, t: 0 }, { busy: null, t: 0 }, { busy: null, t: 0 }];
    this.shrinkPlan = [];
    this.cash = C.START_CASH;
    this.build = null;         // 공사·준비 중인 투자 { key, left, total }
    this.night = false;        // 심야 영업(자정까지)
    this.perks = {};           // 주간 결산 보상으로 받은 것
    this.spyDay = -1;
  }
  var SP = Store.prototype;

  SP.alive = function (lots) { var d = this.w.day, n = 0; for (var i = 0; i < lots.length; i++) if (lots[i] >= d) n++; return n; };
  SP.dead = function (lots) { return lots.length - this.alive(lots); };
  SP.shelfAlive = function (i) { return this.alive(this.inv[i].shelf); };
  SP.actual = function (i) { var v = this.inv[i]; return v.shelf.length + v.back.length; };
  SP.st = function () { return this.stats[this.w.day]; };
  // 상온 창고: 매대를 꽉 채우고도 남는 것만 창고에 감(섞은 상자 하나 = BOX개). 넘치면 통로에 쌓임
  SP.room = function () { return C.ROOM + (this.rack ? C.RACK_ADD : 0) + (this.perks.room ? 3 : 0); };
  SP.closeT = function () { return this.night ? C.CLOSE : C.SHUT; };
  SP.isOpen = function () { return this.w.t < this.closeT(); };
  SP.storedOf = function (i) { var p = P[i], v = this.inv[i]; return p.zone === 'amb' ? Math.max(0, v.shelf.length + v.back.length - p.cap) : 0; };
  SP.boxesOf = function (i) { return this.storedOf(i) / C.BOX; };
  SP.crates = function () { var n = 0; for (var i = 0; i < P.length; i++) n += this.storedOf(i); return Math.ceil(n / C.BOX - 1e-9); };
  SP.aisle = function () { return Math.max(0, this.crates() - this.room()); };
  // 냉장·냉동 입고 상자(검수대에 놓인 채 아직 매대에 못 넣은 것)
  SP.dockUnits = function () { var n = 0; for (var i = 0; i < P.length; i++) if (P[i].zone !== 'amb') n += this.inv[i].back.length; return n; };
  SP.addWhy = function (i, k, n) { var w = this.inv[i].why; w[k] = (w[k] || 0) + n; };
  SP.newStats = function () {
    return { sales: 0, cogs: 0, waste: 0, wasteUnits: 0, shrink: 0, missBilled: 0, labor: 0, fees: 0,
      stockouts: 0, attempts: 0, lost: 0, lostQueue: 0, lostAisle: 0, customers: 0, crossIn: 0, crossOut: 0,
      found: 0, foundUnits: 0, caught: 0, units: 0, soWhy: { ledger: 0, shelve: 0, order: 0 },
      overWaste: 0, lateWaste: 0, fifoWaste: 0, expWaste: 0, checkSlip: 0, scanSlip: 0, aisleLoss: 0, aisleMax: 0 };
  };
  SP.emit = function (ev) { if (this.isPlayer) { ev.t = this.w.t; ev.day = this.w.day; this.events.push(ev); } };

  SP.init = function () {
    var self = this;
    // 첫날 아침 재고: 하루 반치, 매대 채우고 나머지는 창고
    P.forEach(function (p, i) {
      var v = self.inv[i];
      var n = Math.round(self.w.base[i] * (p.perish ? 1.0 : 1.4 + 0.5 * (p.cycle - 1)));
      if (p.zone !== 'amb') n = Math.min(n, p.cap);
      for (var k = 0; k < n; k++) {
        var exp = p.shelf_life_days >= 999 ? 9999 : Math.min(p.shelf_life_days, 30) - 1;
        if (k < p.cap) v.shelf.push(exp); else v.back.push(exp);
      }
      v.ledger = n;
      v.shelf.sort(function (a, b) { return b - a; });
    });
    this.stats[0] = this.newStats();
    this.hireDefault();
  };
  // 2주차 아침: 지난주 동안 어딘가 장부가 틀어진 품목이 드러남(장부엔 있는데 실물은 없음, 두 가게 같은 품목)
  SP.injectGhost = function () {
    if (K.noGhost) return;
    var self = this, r = rng(this.w.seed + ':ghost'), st = this.st(), n = 0;
    var picks = ['drink', 'instant', 'liquor', 'snack'].map(function (cat) {
      return P.filter(function (p) { return p.category === cat && p.base >= 6; });
    });
    picks.forEach(function (list) {
      // 잘 나가고 딴 걸로 잘 안 바꾸는 것 중 하나(찾으러 온 손님이 많아서 비면 티가 남)
      list.sort(function (a, b) { return b.base * (1 - b.sub) - a.base * (1 - a.sub); });
      var p = r.pick(list.slice(0, 2)), v = self.inv[p.idx];
      var gone = v.shelf.length + v.back.length;
      st.shrink += gone * p.cost; n += gone;
      v.shelf = []; v.back = [];
      v.ledger = Math.max(v.ledger, Math.round(self.w.base[p.idx] * 2.4) + 2);
      v.why.init = v.ledger;
    });
    this.emit({ type: 'week', big: true, text: '2주차부터 장부가 틀어질 수 있어요. 장부엔 있는데 매대가 비었으면 매대를 눌러 실사해 보세요.' });
  };
  SP.hireDefault = function () {
    this.addStaff('manager', 'counter');
    this.addStaff('alba', 'shelve');
  };
  SP.addStaff = function (kind, task) {
    var s = { id: this.nextId++, kind: kind, task: task || null, x: L.back.x - this.staff.length * 0.6, y: L.back.y,
      path: [], state: 'idle', timer: 0, carry: [], carryCat: null, target: null, hiredAt: this.w.t, until: null,
      reg: -1, anim: 0, bubble: null, energy: 100, errand: null };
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
    if (task !== 'counter' && task !== 'shelve' && task !== 'rest') task = null;
    if (task === 'counter') {
      var onCounter = this.staff.filter(function (o) { return o !== s && o.task === 'counter'; }).length;
      if (onCounter >= L.registers.length) return false;
    }
    this.dropCarry(s);
    if (s.away) { s.away = false; s.x = L.door.x; s.y = L.exitY - 0.3; }
    s.errand = null;
    s.task = task; s.state = 'idle'; s.path = []; s.timer = 0; s.target = null; s.reg = -1;
    return true;
  };
  // ---------- 잠깐 다녀오는 일(검수·실사) ----------
  // 진열 중인 사람 → 쉬는 사람 → 배치 안 된 사람 → 계산대 순으로, 그 안에선 기력 많은 사람
  SP.pickHelper = function () {
    var order = ['shelve', 'rest', null, 'counter'], best = null, bk = 9;
    this.staff.forEach(function (s) {
      if (s.state === 'leaving' || s.errand) return;
      var k = order.indexOf(s.task); if (k < 0) k = 2;
      if (k < bk || (k === bk && s.energy > best.energy)) { bk = k; best = s; }
    });
    return best;
  };
  SP.helper = function (type) { return this.staff.filter(function (s) { return s.errand && s.errand.type === type; })[0] || null; };
  SP.startErrand = function (s, errand) {
    this.dropCarry(s);
    s.errand = errand; s.state = 'idle'; s.path = []; s.timer = 0; s.target = null;
    if (s.task === 'counter') s.reg = -1;
  };
  SP.endErrand = function (s) { if (s.away) { s.away = false; s.x = L.door.x; s.y = L.exitY - 0.3; } s.errand = null; s.state = 'idle'; s.path = []; s.timer = 0; s.target = null; };
  SP.sendCheck = function () {
    if (this.helper('check') || !this.deliv.some(function (l) { return !l.checked; })) return null;
    var s = this.pickHelper(); if (!s) return null;
    this.startErrand(s, { type: 'check' });
    return s;
  };
  // 길 건너 둘러보기: 직원 한 명이 문밖으로 나가 30분 뒤 돌아와 대략을 알려 줌
  SP.sendLook = function () {
    if (this.helper('look')) return null;
    var s = this.pickHelper(); if (!s) return null;
    this.startErrand(s, { type: 'look', phase: 'out' });
    return s;
  };
  SP.doLook = function (s) {
    var er = s.errand, w = this.w;
    if (er.phase === 'out') {
      if (!er.go) { er.go = true; s.path = route(s, L.door); s.path.push({ x: L.door.x, y: L.exitY }); s.state = 'walk'; return; }
      er.phase = 'away'; er.until = w.t + C.LOOK_MIN; s.away = true; s.state = 'away'; return;
    }
    if (er.phase === 'away') {
      if (w.t < er.until && w.t < C.CLOSE - 1) return;
      var rep = w.other(this).lookReport(this);
      s.away = false; s.x = L.door.x; s.y = L.exitY - 0.3;
      this.emit({ type: 'look', big: true, report: rep, who: s.kind,
        text: '길 건너 다녀왔어요: ' + lookText(rep) });
      this.endErrand(s);
    }
  };
  SP.hireResearch = function () {
    var d = this.w.day;
    if (this.spyDay === d) return null;
    this.spyDay = d;
    this.st().intel = (this.st().intel || 0) + C.SPY_FEE;
    var rep = this.w.other(this).exactReport();
    this.emit({ type: 'spy', big: true, report: rep, text: '시장조사원 보고: 길 건너 오늘 매출 ' + won(rep.sales) + '원, 결품률 ' + Math.round(rep.so * 100) + '%, 이번 주 순이익 ' + won(rep.week.profit) + '원.' });
    return rep;
  };
  SP.sendCount = function (cat) {
    var h = this.helper('count');
    if (h) {
      if (h.errand.cat !== cat && this.countQueue.indexOf(cat) < 0) this.countQueue.push(cat);
      return h;
    }
    var s = this.pickHelper(); if (!s) return null;
    this.startErrand(s, { type: 'count', cat: cat, done: {} });
    return s;
  };
  // 손님 장바구니·직원 카트에 들린 것(실사 때 같이 셈)
  SP.inHand = function (i) {
    var n = 0;
    this.customers.forEach(function (c) { c.got.forEach(function (g) { if (g.i === i) n++; }); });
    this.staff.forEach(function (s) { (s.carry || []).forEach(function (g) { if (g.i === i) n++; }); });
    return n;
  };
  SP.countingCats = function () {
    var h = this.helper('count');
    return (h ? [h.errand.cat] : []).concat(this.countQueue);
  };
  // 화면 위 알림(검수·마감 할인). 한 번에 하나
  SP.alert = function () {
    var w = this.w, t = w.t, d = w.day;
    var left = this.deliv.filter(function (l) { return !l.checked; }).length;
    var h = this.helper('check');
    if (left && (t < C.CHECK_UNTIL || h)) return { type: 'check', left: left, total: this.deliv.length, by: h };
    // 오늘 밤 유통기한이 끝나는 게 있으면 언제든 마감 할인/폐기를 정할 수 있음
    if (!this.discChoice[d]) {
      var ex = this.expiring();
      if (ex.n) return { type: 'expire', n: ex.n, cost: ex.cost, items: ex.items };
    }
    return null;
  };
  // 오늘 밤 유통기한이 끝나는 것
  SP.expiring = function () {
    var d = this.w.day, out = [], n = 0, cost = 0;
    for (var i = 0; i < P.length; i++) {
      var v = this.inv[i], k = 0;
      for (var a = 0; a < v.shelf.length; a++) if (v.shelf[a] === d) k++;
      for (a = 0; a < v.back.length; a++) if (v.back[a] === d) k++;
      if (k) { out.push({ i: i, n: k }); n += k; cost += k * P[i].cost; }
    }
    return { items: out, n: n, cost: cost };
  };
  // 마감 할인 고르기: yes = 30% 할인(할인 보고 오는 손님이 생김), no = 정가로 두고 남으면 폐기
  SP.decideDiscount = function (yes, auto) {
    var d = this.w.day;
    if (this.discChoice[d]) return;
    var ex = this.expiring();
    this.discChoice[d] = yes ? 'yes' : 'no';
    if (!yes) {
      this.emit({ type: 'info', text: '정가로 둬요. 문 닫을 때 남은 건 폐기해요.' });
      return;
    }
    var self = this, r = rng(this.w.seed + ':deal:' + d + ':' + (this.isPlayer ? 'p' : 'a'));
    var list = this.w.arrivals[this.isPlayer ? 'p' : 'a'], t0 = this.w.t, span = Math.max(30, this.closeT() - 30 - t0);
    ex.items.forEach(function (it) {
      self.disc[it.i] = true;
      var k = r.poisson(it.n * C.DEAL_PULL);
      // 할인 보러 온 손님도 절반쯤은 다른 것 하나를 정가로 같이 삼(마감 할인이 손님을 끄는 까닭)
      for (var q = 0; q < k; q++) {
        var want = [it.i];
        if (r() < C.DEAL_BASKET) { var o = Math.floor(r() * P.length); if (o !== it.i) want.push(o); }
        list.push({ t: t0 + r() * span, want: want, look: 0, deal: true });
      }
    });
    list.sort(function (a, b) { return a.t - b.t; });
    this.emit({ type: 'disc', text: '마감 할인 시작. 오늘 밤 끝나는 ' + ex.n + '개를 30% 싸게 팔아요.' });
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
    // 하루 종일 하나도 안 팔린 날은 '없어서 못 판 날'로 보고 뺌(잘 팔리는 품목만)
    var B = w.base[i] * (this.night ? w.nightAdd[i] : 1);
    for (var k = Math.max(0, d - 3); k < d; k++) if (this.sales[i][k] != null && !(this.sales[i][k] === 0 && B >= 4)) {
      var wk = w.weather.actual[k];
      // 시스템은 날씨와 본사 행사를 알고 그만큼 빼고 봄(행사 때 많이 팔린 걸 평소 수요로 착각하지 않게)
      // 그날 매대가 비어 못 판 손님 수도 POS 조회로 대략 앎(빈 매대 앞에서 돌아선 몫의 절반만 셈)
      var miss = this.stats[k] && this.stats[k].soSku ? (this.stats[k].soSku[i] || 0) * 0.5 : 0;
      hist.push((this.sales[i][k] + miss) / (wMult(p, wk, k) * WEATHER[wk].traffic * w.promoDay(k)[i] * w.dowF(i, k)));
    }
    // 첫날: 본사가 준 상권 기본값(요일·날씨 모름)
    if (!hist.length) return B;
    var sum = hist.reduce(function (a, b) { return a + b; }, 0);
    // 판매 이력이 적으면 기본값 쪽으로 조금 당김(결품 난 날은 판매가 적게 잡히는 것도 현장 그대로)
    return (sum + B * 0.5) / (hist.length + 0.5);
  };
  // 들어오는 날(arr) 기준 추천 수량. method: 'base' 날씨 무시 / 'today' 오늘 날씨 / 'forecast' 그날 예보
  SP.recommend = function (i, arr, method, promoF) {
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
    if (method === 'today') { var wt = w.weather.actual[d]; m = wMult(p, wt, d) * WEATHER[wt].traffic; }
    else if (method === 'forecast') { w.weather.ensure(arr); var wf = w.weather.forecast[arr] || 'cloud'; m = wMult(p, wf, arr) * WEATHER[wf].traffic; }
    // 본사 행사: 추천은 기본적으로 행사를 모름(플레이어가 대비). AI는 단계만큼 반영
    var pf = promoF != null ? promoF : this.ai ? [0, 0, 0.3, 1][this.ai] : 0;
    if (pf) { var pm = 0; for (var cd = arr; cd < arr + cyc(p); cd++) pm += w.promoDay(cd)[i]; m *= 1 + (pm / cyc(p) - 1) * pf; }
    var target, cov = cyc(p), df = 0;
    for (var cd2 = arr; cd2 < arr + cov; cd2++) df += w.dowF(i, cd2);
    m *= df / cov;   // 요일(주말·금요일 술)은 시스템이 앎
    // 시스템은 매대 자리를 앎: 냉장·냉동은 자리만큼만, 상온은 매대 꽉 + 다음 입고까지 + 하루
    if (p.zone === 'amb') target = Math.max(F * m * (cov + 0.7), Math.min(p.cap, F * m * (cov + 1.2)));
    else if (p.perish) target = Math.min(p.cap, F * m * C.PERISH_TGT);
    else target = Math.min(p.cap, F * m * (p.zone === 'frozen' ? cov + 1 : 1.4));
    var q = Math.max(0, Math.round(target - Math.max(0, proj)));
    if (p.zone !== 'amb') {
      // 냉장·냉동은 자리가 끝: 덜 팔려도 넘치지 않게(장부 기준, 판매는 넉넉히 덜 잡음)
      var low = v.ledger - F * frac * 0.6;
      for (var d2 = d + 1; d2 < arr; d2++) low += ((this.orders[d2] ? this.orders[d2][i] : 0) || 0) - F * 0.6;
      low -= Math.min(exp, Math.max(0, v.ledger));
      q = Math.min(q, Math.max(0, Math.floor(p.cap - Math.max(0, low))));
    }
    return q;
  };
  // 들어오는 날 아침 예상 재고(장부 기준, 시스템이 아는 만큼). slow=판매를 덜 잡음(넘칠 걱정용)
  SP.projAt = function (i, arr, slow) {
    var v = this.inv[i], d = this.w.day, F = this.forecast(i) * (slow ? 0.6 : 1);
    var frac = Math.max(0, Math.min(1, (C.CLOSE - Math.max(C.OPEN, this.w.t)) / C.DAY_MIN));
    var proj = v.ledger - F * frac, exp = 0, all = v.shelf.concat(v.back);
    for (var dd = d + 1; dd < arr; dd++) proj += ((this.orders[dd] ? this.orders[dd][i] : 0) || 0) - F;
    for (var k = 0; k < all.length; k++) if (all[k] < arr) exp++;
    return Math.max(0, proj - Math.min(exp, Math.max(0, v.ledger)));
  };
  // 발주서 옆 자리 전망: 상온 창고 상자, 냉장·냉동 남는 자리와 넘칠 개수
  SP.outlook = function (arr) {
    var o = { amb: 0, room: this.room(), cold: { left: 0, over: 0 }, frozen: { left: 0, over: 0 } };
    for (var i = 0; i < P.length; i++) {
      var p = P[i], q = this.orderQty(i, arr);
      if (p.zone === 'amb') o.amb += Math.max(0, this.projAt(i, arr) + q - p.cap);
      else {
        var z = o[p.zone], st = this.projAt(i, arr, true) + q;
        z.over += Math.max(0, Math.round(st - p.cap)); z.left += Math.max(0, Math.round(p.cap - st));
      }
    }
    o.amb = Math.ceil(o.amb / C.BOX - 1e-9);
    return o;
  };
  SP.overAt = function (i, arr, q) { var p = P[i]; return p.zone === 'amb' ? 0 : Math.max(0, Math.round(this.projAt(i, arr, true) + q - p.cap)); };
  SP.orderDay = function () {   // 지금 고칠 수 있는 발주서가 들어오는 날
    var d = this.w.day;
    var arr = this.w.t < C.CUTOFF ? d + 1 : d + 2;
    return arr;
  };
  // 이 품목을 arr 아침 입고로 시킬 수 있는 날인지(발주 주기)
  SP.orderable = function (i, arr) { var p = P[i], od = arr - 1, c = cyc(p); return ((od - p.phase) % c + c) % c === 0; };
  SP.nextOrderArr = function (i, arr) { for (var a = arr; a < arr + 4; a++) if (this.orderable(i, a)) return a; return arr; };
  SP.orderQty = function (i, arr) {
    if (!this.orderable(i, arr)) return 0;
    var o = this.override[arr];
    if (o && o[i] != null) return o[i];
    return this.recommend(i, arr, this.ai === 3 || this.perks.forecast ? 'forecast' : 'base');
  };
  SP.setOrder = function (i, arr, q) {
    if (!this.orderable(i, arr)) return;
    if (!this.override[arr]) this.override[arr] = {};
    this.override[arr][i] = Math.max(0, Math.min(99, q));
  };
  SP.lockOrder = function () {
    var arr = this.w.day + 1;
    var self = this;
    this.orders[arr] = P.map(function (p, i) { return self.orderQty(i, arr); });
    var n = this.orders[arr].reduce(function (a, b) { return a + b; }, 0);
    this.emit({ type: 'order', text: '오전 10시, 발주 마감. 내일 아침 ' + n + '개가 들어와요.' });
  };
  SP.receive = function () {
    var d = this.w.day, o = this.orders[d];
    this.deliv = [];
    if (!o) return;
    var rr = rng(this.w.seed + ':miss:' + d);   // 같은 날 같은 품목이 덜 오게(공정)
    var st = this.st(), over = { cold: [], frozen: [] };
    for (var i = 0; i < P.length; i++) {
      var q = o[i], roll = rr(), part = rr(); if (!q) continue;
      var p = P[i], v = this.inv[i];
      // 입고 오류는 드묾: 한 줄에서 일부가 덜 옴
      var short = this.w.rule('ledger') && roll < C.MISS_P ? Math.max(1, Math.min(q, Math.round(q * (0.3 + part * 0.5)))) : 0;
      var got = q - short, thrown = 0;
      var exp = p.shelf_life_days >= 999 ? 9999 : d + p.shelf_life_days - 1;
      if (p.zone !== 'amb') {
        // 냉장·냉동은 매대가 끝: 자리가 없으면 못 넣고 버림
        var room = Math.max(0, p.cap - v.shelf.length - v.back.length);
        thrown = Math.max(0, got - room);
        if (thrown) { st.overWaste += thrown; st.wasteUnits += thrown; st.waste += thrown * p.cost; over[p.zone].push({ i: i, n: thrown }); }
      }
      for (var k = 0; k < got - thrown; k++) v.back.push(exp);
      v.ledger += q - thrown;
      this.deliv.push({ i: i, ordered: q, got: got, checked: !this.w.rule('ledger') });
    }
    var self = this;
    ['cold', 'frozen'].forEach(function (z) {
      var list = over[z]; if (!list.length) return;
      list.sort(function (a, b) { return b.n - a.n; });
      var n = list.reduce(function (a, b) { return a + b.n; }, 0);
      self.emit({ type: 'over', sku: list[0].i, big: true, n: n,
        text: (z === 'cold' ? '냉장 매대' : '냉동고') + '에 자리가 없어 ' + josa(P[list[0].i].name, '을', '를') + ' 포함해 ' + n + '개를 버렸어요. 냉장·냉동은 창고가 없어요.' });
    });
  };

  // ---------- 하루 시작·끝 ----------
  SP.startDay = function () {
    var d = this.w.day, self = this;
    this.talkCd = {}; this.lastTalk = -99;
    this.stats[d] = this.stats[d] || this.newStats();
    // 문을 열든 닫든 날마다 나가는 돈: 임대료·전기료(냉장·냉동은 밤새 돎)
    this.stats[d].rent = C.RENT_DAY;
    this.stats[d].power = Math.round(C.POWER_DAY * (this.closeT() > C.SHUT ? C.NIGHT_POWER : 1));
    this.stats[d].support = C.SUPPORT_DAY;
    this.receive();
    this.disc = {}; this.countQueue = [];
    // 직원 아침 위치. 기력은 밤새 조금 참(어제 무리했으면 덜 찬 채로 출근)
    this.staff = this.staff.filter(function (s) { return s.kind !== 'temp'; });
    this.staff.forEach(function (s, k) {
      s.x = L.back.x - k * 0.6; s.y = L.back.y; s.path = []; s.state = 'idle'; s.carry = []; s.reg = -1; s.errand = null; s.away = false;
      if (d > 0) s.energy = Math.min(100, s.energy + C.E_NIGHT + (self.perks.rest ? 15 : 0));
    });
    this.customers = []; this.queue = []; this.pend = null; this.recent = [];
    this.regs.forEach(function (R) { R.busy = null; R.t = 0; });
    if (this.kiosk) this.st().fees += C.KIOSK_FEE;
    if (this.cctv) this.st().fees += C.CCTV_FEE;
    if (this.rack) this.st().fees += C.RACK_FEE;
    // 분실 일정
    var r = rng(this.w.seed + ':shrink:' + d);
    this.shrinkPlan = [];
    if (d === C.WEEK) this.injectGhost();
    if (!this.w.rule('ledger')) { if (this.ai) this.aiMorning(); return; }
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
    // 문 닫을 때 남은 손님: 계산 중이던 건 계산, 나머지 장바구니는 매대로
    this.regs.forEach(function (R, r) { if (R.busy) self.checkout(R.busy, r); });
    this.customers.forEach(function (c) { if (c.state !== 'exit' && c.got) c.got.forEach(function (g) { self.inv[g.i].shelf.push(g.e); }); c.got = []; });
    this.queue = []; this.customers = [];
    // 검수 안 된(또는 검수에서 놓친) 줄 중 안 온 것도 돈은 나감
    // 검수 안 된(또는 검수에서 놓친) 줄 중 덜 온 것: 돈도 나가고 장부엔 그대로 남음(실사 전까지)
    this.deliv.forEach(function (l) {
      if ((!l.checked || l.slipped) && l.got < l.ordered) { st.missBilled += (l.ordered - l.got) * P[l.i].cost; self.addWhy(l.i, 'miss', l.ordered - l.got); }
    });
    var before = st.wasteUnits;
    P.forEach(function (p, i) {
      var v = self.inv[i], n = 0, late = 0;
      // 냉장·냉동 상자를 매대에 못 넣고 하루를 넘기면 버림
      if (p.zone !== 'amb' && v.back.length) { late = v.back.length; v.back = []; st.lateWaste += late; }
      // 오늘 밤 유통기한 끝 → 폐기 등록(장부에서도 빠짐)
      [v.shelf, v.back].forEach(function (lots) { for (var k = lots.length - 1; k >= 0; k--) if (lots[k] <= d) { lots.splice(k, 1); n++; } });
      if (n && v.fifo) st.fifoWaste += Math.min(n, v.fifo);
      st.expWaste += n;
      v.fifo = 0;
      n += late;
      if (n) { st.waste += n * p.cost; st.wasteUnits += n; v.ledger = Math.max(0, v.ledger - n); st.wasteSku = st.wasteSku || {}; st.wasteSku[i] = (st.wasteSku[i] || 0) + n; }
    });
    // 통로에 밤새 쌓인 상자: 치이고 섞이며 몇 개가 없어짐(장부는 그대로)
    var ai = this.w.rule('storage') ? this.aisle() : 0, rl = rng(this.w.seed + ':aisle:' + d + (this.isPlayer ? 'p' : 'a'));
    for (var b = 0; b < ai; b++) {
      if (rl() > 0.5) continue;
      var cand = P.filter(function (p) { return p.zone === 'amb' && self.inv[p.idx].back.length; });
      if (!cand.length) break;
      var q = cand[Math.floor(rl() * cand.length)], v2 = self.inv[q.idx], k2 = Math.min(v2.back.length, 1 + Math.floor(rl() * 2));
      v2.back.splice(0, k2); st.aisleLoss += k2; st.shrink += k2 * q.cost; self.addWhy(q.idx, 'aisle', k2);
    }
    var wn = st.wasteUnits - before + st.overWaste;
    if (st.wasteUnits - before) this.emit({ type: 'info', text: '문 닫고 폐기 ' + (st.wasteUnits - before) + '개를 정리했어요.' + (st.lateWaste ? ' 냉장 상자 ' + st.lateWaste + '개는 매대에 못 넣어서 버렸어요.' : '') });
    if (this.ai) this.aiNight();
  };
  // 가맹 본부 몫: 그날 매출총이익(매출 − 판 상품 원가)의 30%. 폐기·분실은 점주가 떠안음
  function royalty(s) { return Math.max(0, Math.round((s.sales - s.cogs) * C.ROYALTY)); }
  SP.royalty = function (d) { var s = this.stats[d]; return s ? royalty(s) : 0; };
  SP.profit = function (d) {
    var s = this.stats[d]; if (!s) return 0;
    return s.sales - s.cogs - s.waste - s.shrink - s.missBilled - s.labor - s.fees - (s.intel || 0) - (s.complaintCost || 0) + (s.bonus || 0)
      - royalty(s) - (s.rent || 0) - (s.power || 0) + (s.support || 0);
  };
  SP.totalProfit = function () { var t = 0; for (var d = 0; d < this.stats.length; d++) t += this.profit(d); return t; };
  // 주(0부터) 합계: 순이익·매출·결품률·폐기·떠난 손님
  SP.weekSum = function (wk, upTo) {
    var o = { profit: 0, sales: 0, waste: 0, lost: 0, stockouts: 0, attempts: 0, customers: 0, days: 0, labor: 0, royalty: 0, rent: 0, power: 0, cogs: 0, fees: 0, support: 0 };
    var end = Math.min(wk * 7 + 7, this.stats.length) - 1;
    if (upTo != null) end = Math.min(end, upTo);
    for (var d = wk * 7; d <= end; d++) {
      var s = this.stats[d]; if (!s) continue;
      o.profit += this.profit(d); o.sales += s.sales; o.waste += s.waste; o.lost += s.lost;
      o.stockouts += s.stockouts; o.attempts += s.attempts; o.customers += s.customers; o.days++;
      o.labor += s.labor; o.royalty += royalty(s); o.rent += s.rent || 0; o.power += s.power || 0; o.cogs += s.cogs; o.fees += (s.fees || 0) + (s.intel || 0); o.support += s.support || 0;
    }
    o.so = o.attempts ? o.stockouts / o.attempts : 0;
    o.cost = o.labor + o.royalty + o.rent + o.power + o.fees;   // 운영 지출(원가·폐기 빼고)
    return o;
  };
  // ---------- 투자: 공사·준비 시간이 지나야 들어옴 ----------
  SP.startBuild = function (key) {
    if (this[key] || this.build) return false;
    this.build = { key: key, left: C.BUILD[key], total: C.BUILD[key] };
    return true;
  };
  SP.cancelBuild = function () { this.build = null; };
  SP.removeInvest = function (key) { this[key] = false; };
  SP.tickBuild = function (dt) {
    var b = this.build; if (!b) return;
    b.left -= dt;
    if (b.left > 0) return;
    this.build = null; this[b.key] = true;
    var fee = { kiosk: C.KIOSK_FEE, cctv: C.CCTV_FEE, rack: C.RACK_FEE }[b.key];
    if (fee) this.st().fees += fee;
    this.emit({ type: 'built', big: true, key: b.key, text: INV_DONE[b.key] });
  };
  // ---------- 주간 결산 보상 ----------
  SP.rewardOptions = function (wk) {
    this.ropt = this.ropt || {};
    if (this.ropt[wk]) return this.ropt[wk].slice();   // 고른 뒤에도 같은 세 장을 보여 줌
    var self = this, w = this.w, r = rng(w.seed + ':reward:' + wk + ':' + (this.isPlayer ? 'p' : 'a'));
    var pool = Object.keys(REWARDS).filter(function (k) {
      if (k === 'grant') return true;
      if (k === 'fan') return w.fans.some(function (f) { return f.own === (self.isPlayer ? 'p' : 'a') && f.at !== f.own; });
      return !self.perks[k];
    });
    var out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    this.ropt[wk] = out.slice();
    return out;
  };
  SP.takeReward = function (key) {
    var self = this, w = this.w, me = this.isPlayer ? 'p' : 'a';
    if (key === 'grant') { this.stats[w.day].bonus = (this.stats[w.day].bonus || 0) + C.GRANT; }
    else if (key === 'fan') {
      var f = w.fans.filter(function (x) { return x.own === me && x.at !== me; })[0];
      if (f) { f.at = me; f.hearts = 3; f.streak = 0; }
    } else this.perks[key] = true;
    this.emit({ type: 'reward', big: true, text: '주간 보상: ' + REWARDS[key].name + '. ' + REWARDS[key].desc });
  };
  // 길 건너에서 본 이 가게(대략). from = 보러 간 가게
  SP.lookReport = function (from) {
    var st = this.st(), mine = from.st();
    var ratio = st.customers / Math.max(1, mine.customers);
    var crowd = ratio > 1.12 ? 'more' : ratio < 0.88 ? 'less' : 'same';
    var band = Math.floor(st.sales / 100000);   // 10만 원 단위
    var worst = null, worstF = 0, self = this;
    CATS.forEach(function (c) {
      var list = BY_CAT[CAT_IDX[c.id]], empty = 0;
      list.forEach(function (p) { if (self.shelfAlive(p.idx) === 0) empty++; });
      var f = empty / list.length;
      if (f > worstF) { worstF = f; worst = c.id; }
    });
    return { day: this.w.day, t: this.w.t, crowd: crowd, band: band, empty: worstF >= 0.25 ? worst : null };
  };
  // 시장조사원: 정확한 숫자(오늘 지금까지 + 이번 주)
  SP.exactReport = function () {
    var st = this.st(), wk = Math.floor(this.w.day / 7);
    return { day: this.w.day, t: this.w.t, sales: st.sales, profit: this.profit(this.w.day), so: st.attempts ? st.stockouts / st.attempts : 0,
      stockouts: st.stockouts, waste: st.waste, lost: st.lost, week: this.weekSum(wk) };
  };

  // ---------- 매 틱 ----------
  SP.tick = function (dt) {
    var w = this.w, t = w.t, st = this.st(), open = t < this.closeT();
    // 인건비(문 연 동안만, 밤 10시 넘으면 1.5배)
    if (open || this.customers.length) for (var k = 0; k < this.staff.length; k++) {
      var s = this.staff[k];
      if (s.kind !== 'manager') st.labor += C.WAGE / 60 * dt * (t > C.SHUT ? C.NIGHT_PAY : 1) * (s.kind === 'temp' ? 1 : C.JUHYU);
    }
    if (open && !this.wasOpen) this.wasOpen = true;
    if (!open && this.wasOpen) { this.wasOpen = false; this.emit({ type: 'close', text: SD_fmt(this.closeT()) + ' 문을 닫았어요. 남은 손님만 계산하고 마감해요.' }); }
    if (open && this.isPlayer && !this.night && t >= this.closeT() - 12 && !this.saidClose) { this.saidClose = w.day; var cc = this.customers[this.customers.length - 1]; if (cc) this.say(cc, '벌써 닫아요? 밤에 맥주 사러 오는데', 'close'); }
    if (this.saidClose != null && this.saidClose !== w.day) this.saidClose = null;
    this.tickBuild(dt);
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
      if (gone) { st.shrink += gone * P[e.i].cost; this.addWhy(e.i, 'shrink', gone); }
    }
    // 마감 할인: 플레이어는 언제든 정함(안 정하면 남은 건 밤에 폐기). AI는 저녁 7시에 정함
    var dd = w.day;
    if (this.ai && !this.discChoice[dd] && t >= C.DISC_T) {
      if (!this.expiring().n) this.discChoice[dd] = 'none';
      else this.aiDiscount();
    }
    var ai0 = this.aisle(); if (ai0 > st.aisleMax) st.aisleMax = ai0;
    // 손님 도착
    var arr = w.arrivals[this.isPlayer ? 'p' : 'a'];
    // 길 건너에서 넘어온 손님·마감 할인 보러 온 손님은 한 명씩 오니, 화면에선 몇 명씩 묶어 한 사람으로 보여 줌(최대 MERGE_WAIT분 기다림)
    var pend = this.pend || (this.pend = { cross: [], deal: [] }), self = this;
    ['cross', 'deal'].forEach(function (k) {
      var q = pend[k];
      if (q.length && (!open || q.length >= C.CROWD || t - q[0].t >= C.MERGE_WAIT || t >= self.closeT() - 20)) {
        pend[k] = [];
        if (!open) return;
        var parts = q.map(function (x) { return x.want.slice(); });
        self.spawn({ t: t, want: [].concat.apply([], parts), parts: parts, look: q[0].look, cross: k === 'cross', deal: k === 'deal' });
      }
    });
    while (arr.length && arr[0].t <= t) {
      var a = arr.shift();
      if (open && (a.cross || a.deal) && !a.fan) { pend[a.cross ? 'cross' : 'deal'].push(a); continue; }
      if (open) { this.spawn(a); continue; }
      // 문 닫은 뒤 온 손님: 길 건너가 열려 있으면 그리로 감(심야 손님)
      var other = w.other(this);
      if (!a.cross && !a.deal && !a.moved && t < other.closeT()) {
        st.nightOut = (st.nightOut || 0) + 1;
        var ol = w.arrivals[other.isPlayer ? 'p' : 'a'];
        ol.push({ t: t + 3, want: a.want, parts: a.parts, look: a.look, fan: a.fan, moved: true });
        ol.sort(function (x, y) { return x.t - y.t; });
      }
    }
    if (this.ai) this.aiTick();
    this.tickStaff(dt);
    this.tickCustomers(dt);
    this.tickRegisters(dt);
  };
  SP.takeAlive = function (lots) {
    // 손님은 매대 맨 앞(배열 끝)부터 집음. 유통기한 지난 건 안 집음. 집은 상품의 유통기한(없으면 null)
    var d = this.w.day;
    for (var i = lots.length - 1; i >= 0; i--) if (lots[i] >= d) return lots.splice(i, 1)[0];
    return null;
  };
  // 매대에 놓기: 기력 있는 직원은 오래된 걸 앞으로(선입선출), 지친 직원은 새 걸 그냥 앞에
  SP.place = function (i, e, s) {
    var lots = this.inv[i].shelf;
    if (s && s.energy < C.E_TIRED) {
      if (lots.length && lots[lots.length - 1] < e) this.inv[i].fifo++;   // 오래된 게 새 것 뒤로 밀림
      lots.push(e); return;
    }
    var k = 0; while (k < lots.length && lots[k] >= e) k++;
    lots.splice(k, 0, e);
  };

  // ---------- 손님 ----------
  // 화면 손님 하나가 여러 사람 몫을 담으니, 문에서 가까운 매대부터 차례로 돌게 순서를 정함(같은 상품은 한 번에)
  function walkOrder(want) {
    var left = want.slice(), out = [], at = { x: L.door.x, y: L.door.y };
    while (left.length) {
      var bi = 0, bd = 1e9;
      for (var k = 0; k < left.length; k++) { var s = P[left[k]].stand, d = Math.abs(s.x - at.x) + Math.abs(s.y - at.y); if (d < bd) { bd = d; bi = k; } }
      var i = left[bi]; at = P[i].stand;
      for (var k2 = left.length - 1; k2 >= 0; k2--) if (left[k2] === i) { out.push(i); left.splice(k2, 1); }
    }
    // 화면 손님은 많이 담긴 매대 STOPS곳만 들름. 나머지는 마지막 매대에서 같이 집은 셈(일행이 집어 온 것)
    var cnt = {}, order = [];
    out.forEach(function (i) { var k = skey(i); if (!(k in cnt)) { cnt[k] = 0; order.push(k); } cnt[k]++; });
    if (order.length <= C.STOPS) return out;
    var keep = order.slice().sort(function (a, b) { return cnt[b] - cnt[a] || order.indexOf(a) - order.indexOf(b); }).slice(0, C.STOPS);
    return out.filter(function (i) { return keep.indexOf(skey(i)) >= 0; }).concat(out.filter(function (i) { return keep.indexOf(skey(i)) < 0; }));
  }
  function skey(i) { var s = P[i].stand; return s.x + ',' + s.y; }
  // 줄에 선 사람 수(화면 손님마다 몇 명 몫인지 더함)
  // 줄 끝에 서면 몇 분 기다릴지: 계산 중인 손님 남은 시간 + 줄 선 사람 몫 ÷ 사람이 있는 계산대 수
  SP.waitMin = function () {
    var work = 0, open = 0, per = C.CASH_BASE + C.CASH_PER_ITEM * 2.6, self = this;
    for (var r = 0; r < 3; r++) {
      var manned = r === 2 ? !!this.kiosk : this.staff.some(function (s) { return s.task === 'counter' && s.reg === r && !s.errand; });
      if (manned) open++;
      if (this.regs[r].busy) work += Math.max(0, this.regs[r].t);
    }
    if (!open) open = 0.5;   // 계산대가 비면 누가 올 때까지 더 기다림
    for (var k = 0; k < this.queue.length; k++) { var q = this.queue[k]; work += C.CASH_BASE * ((q.n || 1) - (q.goneN || 0)) + C.CASH_PER_ITEM * q.got.length; }
    return work / open;
  };
  // 지난 한 시간 손님 수와 계산대 수로 본 줄(대기행렬 M/M/c): 평균 줄 사람 수, 4분 넘게 기다릴 확률, 평균 기다림
  SP.mmc = function (drop) {
    var t = this.w.t, lam = 0, rec = this.recent || [];
    while (rec.length && rec[0].t < t - 60) rec.shift();
    for (var k = 0; k < rec.length; k++) lam += rec[k].n;
    lam /= 60;
    var cs = [], self = this;
    for (var r = 0; r < 2; r++) { var who = this.staff.filter(function (s) { return s !== drop && s.task === 'counter' && s.reg === r && !s.errand; })[0]; if (who) cs.push(eff(who)); }
    var per = (C.CASH_BASE + C.CASH_PER_ITEM * 2.6) * (this.perks.counter ? 0.85 : 1);
    var mu = 0; cs.forEach(function (e) { mu += e / per; });
    if (this.kiosk) mu += 1 / (per * C.KIOSK_SLOW);
    if (!lam) return { lq: 0, pLong: 0, wq: 0 };
    if (!mu || lam >= mu * 0.98) return { lq: 9, pLong: 1, wq: 15 };
    var c = Math.max(1, cs.length + (this.kiosk ? 1 : 0)), m1 = mu / c, a = lam / m1, rho = a / c;
    var sum = 0, f = 1; for (var k2 = 0; k2 < c; k2++) { if (k2) f *= k2; sum += Math.pow(a, k2) / f; }
    var top = Math.pow(a, c) / (f * c) / (1 - rho), pw = top / (sum + top);
    return { lq: pw * rho / (1 - rho), pLong: pw * Math.exp(-(mu - lam) * C.WAIT_OK), wq: pw / (mu - lam) };
  };
  // 지금 줄에 선 사람 수: 화면에 선 사람 + 묶음 속 사람들이 실제로 만들 줄
  SP.lineNow = function () { return this.qPeople() + Math.round(this.mmc().lq); };
  // 이 직원이 계산대를 떠나도 괜찮은지(남은 계산대로 줄이 1명 안쪽이면)
  SP.canLeaveCounter = function (s) { return this.qPeople() === 0 && this.mmc(s).lq < 0.6 && !(s.reg >= 0 && this.regs[s.reg].busy); };
  SP.qPeople = function () { var n = 0; for (var k = 0; k < this.queue.length; k++) n += this.queue[k].n || 1; return n; };
  SP.spawn = function (a) {
    var parts = a.parts || [a.want];
    var c = { id: this.nextId++, want: walkOrder(a.want), dealLeft: a.deal ? parts.map(function (x) { return x[0]; }) : null, orig: a.want.slice(), got: [], x: L.door.x + (this.r() - 0.5) * 0.8, y: L.door.y,
      path: [], state: 'in', timer: 0, failed: 0, look: a.look, cross: !!a.cross, bubble: null, anim: this.r() * 4,
      wanted: a.want.length, deal: !!a.deal, fan: a.fan || null,
      n: parts.length, parts: parts.map(function (x) { return x.slice(); }), goneN: 0 };
    if (a.moved) { this.st().nightIn = (this.st().nightIn || 0) + 1; }
    if (a.cross) {
      this.st().crossIn++; c.bubble = { text: '건너편엔 없더라고요', until: this.w.t + 25 };
      if (this.isPlayer && !(this.lastCrossMsg > this.w.t - 40)) {
        this.lastCrossMsg = this.w.t;
        this.emit({ type: 'crossIn', sku: a.want[0], text: '길 건너 AI 가게에서 ' + josa(P[a.want[0]].name, '을', '를') + ' 못 찾은 손님이 넘어왔어요.' });
      }
    }
    this.st().customers += c.n;
    (this.recent || (this.recent = [])).push({ t: this.w.t, n: c.n });
    this.customers.push(c);
    // 통로에 상자가 쌓여 있으면 그냥 돌아가는 손님이 생김
    var ai = this.w.rule('storage') ? this.aisle() : 0;
    if (ai && !a.deal && !a.fan && this.r() < Math.min(C.AISLE_MAX, ai * C.AISLE_P)) {
      if (this.isPlayer) c.bubble = { text: '통로가 막혔네…', until: this.w.t + 25, bad: true };
      this.st().lostAisle += c.n;
      if (this.isPlayer && !(this.lastAisleMsg > this.w.t - 60)) { this.lastAisleMsg = this.w.t; this.emit({ type: 'aisle', text: '창고가 넘쳐 통로에 상자 ' + ai + '개가 쌓였어요. 손님이 길이 막혀 돌아갔어요.' }); }
      this.leave(c, 'aisle'); return;
    }
    c.path = route(c, P[c.want[0]].stand);
    c.state = 'toShelf';
    var aip = this.w.aiPromo(this.w.day);
    if (this.isPlayer && aip && P[c.want[0]].category === aip && this.r() < 0.08) this.say(c, '길 건너는 ' + CATS[CAT_IDX[aip]].name + ' 행사던데', 'aip');
  };
  SP.tickCustomers = function (dt) {
    var w = this.w;
    for (var k = this.customers.length - 1; k >= 0; k--) {
      var c = this.customers[k];
      c.anim += dt * 0.5;
      if (c.state === 'toShelf' || c.state === 'toQueue' || c.state === 'leave' || c.state === 'exit') {
        // 나가는 손님은 빨리 걸음(문 앞에 줄 서 보이지 않게)
        if (move(c, C.CUST_SPEED * dt * (c.state === 'exit' || c.state === 'leave' ? 2.5 : 1))) {
          if (c.state === 'toShelf') { c.state = 'browse'; c.timer = C.BROWSE; }
          else if (c.state === 'toQueue') {
            // 줄이 길면 그 묶음 중 일부(넘치는 사람 수만큼)는 안 서고 나감
            // 기다릴 시간이 WAIT_OK분을 넘으면 넘는 만큼 일부는 안 서고 나감(사람마다 따로)
            // 묶음 속 사람들은 실제론 한 시간 안에 따로따로 오니, 그 시간대 붐빔(계산대 수 대비 손님)으로 기다릴 확률도 봄
            var wm = this.waitMin(), left = c.n - c.goneN, mq = this.mmc();
            var f = Math.min(0.9, Math.max((wm - C.WAIT_OK) / C.WAIT_SPAN, mq.pLong * C.BALK_P, 0)), kb = Math.floor(left * f + this.r());
            if (kb > 0) wm = Math.max(wm, mq.wq + C.WAIT_OK);
            if (kb > 0 && this.balk(c, kb, wm)) { this.leave(c, 'queue'); continue; }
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
        var dx = tx - c.x; if (Math.abs(dx) > 0.02) c.x += Math.sign(dx) * Math.min(Math.abs(dx), C.CUST_SPEED * 3 * dt);   // 줄은 한 걸음씩 금방 당겨 섬
        c.y = ty;
      }
      if (c.bubble && w.t > c.bubble.until) c.bubble = null;
    }
  };
  SP.pick = function (c) {
    var i = c.want.shift(), p = P[i], v = this.inv[i], st = this.st();
    var dk = c.dealLeft ? c.dealLeft.indexOf(i) : -1;
    if (dk >= 0) {   // 할인 보고 온 사람: 할인 스티커 붙은 것(오늘 밤 끝나는 것)만 사고, 없으면 그 사람은 조용히 감
      c.dealLeft.splice(dk, 1);
      var lots = v.shelf, de = null, dd = this.w.day;
      for (var li = lots.length - 1; li >= 0; li--) if (lots[li] === dd) { de = lots.splice(li, 1)[0]; break; }
      if (de == null || !this.disc[i]) {
        if (de != null) lots.push(de);
        for (var pk = 0; pk < c.parts.length; pk++) if (c.parts[pk] && c.parts[pk][0] === i) {
          var part = c.parts[pk]; c.parts[pk] = null; c.goneN++;
          for (var u = 1; u < part.length; u++) { var at = c.want.indexOf(part[u]); if (at >= 0) c.want.splice(at, 1); }
          break;
        }
      } else c.got.push({ i: i, e: de, disc: true });
      return this.next(c, i);
    }
    var promo = this.w.promoType(i), alive0 = this.shelfAlive(i);
    // 행사 상품이 매대에 조금만 깔려 있으면 행사를 못 보고 지나치는 손님이 생김(행사로 늘어난 몫의 절반)
    if (promo && alive0 > 0 && alive0 < P[i].cap * 0.3 && !c.fan && isFirst(c, i) && this.r() < (1 - 1 / this.w.promoDay(this.w.day)[i]) * 0.5) {
      st.promoMissed = (st.promoMissed || 0) + 1; st.promoMissSku = i;
      if (c.want.length) { c.path = route(c, P[c.want[0]].stand); c.state = 'toShelf'; return; }
      if (!c.got.length) { c.state = 'exit'; c.path = exitPath(c); return; }
      c.path = route(c, { x: L.queue.x + Math.min(this.queue.length, C.QUEUE_MAX - 1) * L.queue.dx, y: L.queue.y }); c.state = 'toQueue'; return;
    }
    st.attempts++;
    st.catAtt = st.catAtt || {}; st.catAtt[p.category] = (st.catAtt[p.category] || 0) + 1;
    var e = this.takeAlive(v.shelf);
    if (c.fan) this.fanVisit(c, e != null);
    if (e == null) {
      st.catSO = st.catSO || {}; st.catSO[p.category] = (st.catSO[p.category] || 0) + 1;
      // 결품 원인: 창고(검수대)엔 있는데 안 채움 / 장부엔 있는데 실물 없음 / 아예 모자람
      // 장부 탓은 '장부 > 실제로 있는 것(매대·창고·손님 바구니, 기한 지난 것 포함)'일 때만. 1주차엔 장부가 안 틀림
      var held = 0; for (var hc = 0; hc < this.customers.length; hc++) { var cg = this.customers[hc].got; if (cg) for (var hg = 0; hg < cg.length; hg++) if (cg[hg].i === i) held++; }
      var why = this.alive(v.back) > 0 ? 'shelve' : (this.w.rule('ledger') && v.ledger > v.shelf.length + v.back.length + held) ? 'ledger' : 'order';
      st.soWhy[why]++;
      st.soSku = st.soSku || {}; st.soSku[i] = (st.soSku[i] || 0) + 1;
    }
    if (e != null) {
      c.got.push({ i: i, e: e, disc: !!this.disc[i] && e <= this.w.day });
      this.talkBuy(c, i, e);
    } else {
      // 결품: 같은 카테고리 대체 또는 포기
      st.stockouts++;
      var subs = BY_CAT[CAT_IDX[p.category]].filter(function (q) { return q !== p; });
      var self = this, done = false;
      // 결품 때 손님 행동(FMI/GMA 2002 세계 결품 연구): 다른 상품으로 대체 45%(다른 브랜드 26 + 같은 브랜드 다른 용량 19),
      // 다른 가게에서 삼 31%, 나중에 삼 15%, 안 삼 9%. 대체할 게 없는 품목(우산·휴지 등)은 대체 몫이 다른 가게·포기로 감
      var roll = this.r(), canSub = p.sub > 0 && !c.fan && !promo;   // 단골은 그 상품만, 행사 보고 온 손님은 행사 상품만 찾음
      if (canSub && roll < C.OOS_SUB) {
        var ok = subs.filter(function (q) { return self.shelfAlive(q.idx) > 0; });
        if (ok.length) { var q = ok[Math.floor(this.r() * ok.length)], qe = this.takeAlive(this.inv[q.idx].shelf); c.got.push({ i: q.idx, e: qe, disc: !!this.disc[q.idx] && qe <= this.w.day }); done = true; }
      }
      if (!done) {
        c.failed++;
        if (!c.lastMiss) c.lastMiss = i;
        var rest = canSub ? (roll - C.OOS_SUB) / (1 - C.OOS_SUB) : roll;
        // 다른 가게로: 사러 온 그 물건(첫 번째)이면 다른 것도 안 사고 길 건너로 감
        // 행사 상품이 없으면 더 실망해서 길 건너로 더 많이 감. 다른 가게로 가는 비율도 주마다 조금씩 다름
        var goP = Math.min(0.95, C.OOS_ELSE * this.w.mods(this.w.week()).oos * (promo ? 1.4 : 1));
        if (rest >= 0 && rest < goP && !c.cross) {
          c.goElse = i;
          // 이걸 사러 온 사람(그 사람의 첫 물건)은 나머지도 안 사고 길 건너로 감
          var pi = -1; for (var pk = 0; pk < c.parts.length; pk++) if (c.parts[pk] && c.parts[pk][0] === i) { pi = pk; break; }
          if (pi >= 0) this.goAcross(c, pi);
        }
        if (this.isPlayer && !c.fan && this.r() < 0.6) this.say(c, (promo ? '행사 ' : '') + josa(shortName(p), '이', '가') + ' 없네…', 'so' + i, true);
        if (promo) st.promoSO = (st.promoSO || 0) + 1;
      }
    }
    this.next(c, i);
  };
  // 다음 물건으로, 다 골랐으면 줄로
  SP.next = function (c, i) {
    if (c.want.length) {
      var a = P[c.want[0]].stand, b = P[i].stand;
      c.stops = c.stops || 1;
      if ((a.x === b.x && a.y === b.y) || c.stops >= C.STOPS) { c.state = 'browse'; c.timer = 0.3; return; }   // 같은 매대에서 하나 더(또는 일행이 집어 옴)
      c.stops++;
      c.path = route(c, a); c.state = 'toShelf';
      return;
    }
    if (!c.got.length) { if (c.deal) { c.state = 'exit'; c.path = exitPath(c); return; } this.leave(c, 'stock'); return; }
    // 줄 끝으로 걸어감. 도착해서 줄을 보고 설지 말지 정함
    c.path = route(c, { x: L.queue.x + Math.min(this.queue.length, C.QUEUE_MAX - 1) * L.queue.dx, y: L.queue.y });
    c.state = 'toQueue';
  };
  function isFirst(c, i) { for (var k = 0; k < c.parts.length; k++) if (c.parts[k] && c.parts[k][0] === i) return true; return false; }
  // 화면 손님 속 한 사람이 찾던 물건이 없어 길 건너로 감: 그 사람 몫은 장바구니에서 빼고 건너편 손님으로 보냄
  SP.goAcross = function (c, pi) {
    var part = c.parts[pi], st = this.st();
    c.parts[pi] = null; c.goneN++;
    var rest = part.slice();
    for (var k = 0; k < rest.length; k++) { var at = c.want.indexOf(rest[k]); if (at >= 0) c.want.splice(at, 1); }
    st.lost++; st.crossOut++;
    var other = this.w.other(this), list = this.w.arrivals[other.isPlayer ? 'p' : 'a'];
    var mine = part.filter(function (x) { return x === part[0]; });
    list.push({ t: this.w.t + 12, want: mine, look: c.look, cross: true });
    list.sort(function (a, b) { return a.t - b.t; });
    if (this.isPlayer) {
      c.bubble = c.bubble || { text: '건너편 가 볼래요', until: this.w.t + 25, bad: true };
      if (!(this.lastLeaveMsg > this.w.t - 25)) this.lastLeaveMsg = this.w.t, this.emit({ type: 'cross', sku: part[0], text: '손님이 ' + josa(P[part[0]].name, '을', '를') + ' 못 찾고 길 건너 AI 가게로 갔어요.' });
    }
  };
  // ---------- 손님 혼잣말: 은은한 변수를 손님 말로 흘림(같은 말은 90분에 한 번, 문자중계엔 15분에 한 줄) ----------
  SP.say = function (c, text, key, bad) {
    if (!this.isPlayer) return;
    var w = this.w;
    if (this.talkCd[key] > w.t - 90) {   // 같은 말은 매장에 한 명만(말풍선이 겹쳐 쌓이지 않게)
      var dup = this.customers.some(function (x) { return x.bubble && x.bubble.until > w.t && x.bubble.text === text; });
      if (c && !c.bubble && !dup) c.bubble = { text: text, until: w.t + 22, bad: bad };
      return;
    }
    this.talkCd[key] = w.t;
    if (c) c.bubble = { text: text, until: w.t + 25, bad: bad };
    if (!(this.lastTalk > w.t - 40)) { this.lastTalk = w.t; this.emit({ type: 'talk', bad: !!bad, text: '손님: “' + text + '”' }); }
  };
  SP.talkBuy = function (c, i, e) {
    if (!this.isPlayer || c.fan) return;
    var w = this.w, p = P[i], pt = w.promoType(i), r = this.r();
    if (pt && r < 0.25) {
      // 같은 칸 다른 상품이 덜 팔리는 까닭
      var other = BY_CAT[CAT_IDX[p.category]].filter(function (q) { return q !== p && !w.promoType(q.idx); });
      if (other.length && r < 0.12) this.say(c, pt + '이면 ' + shortName(p) + '지. ' + josa(shortName(other[Math.floor(r * 100) % other.length]), '은', '는') + ' 다음에', 'can' + p.category);
      else this.say(c, shortName(p) + ' ' + pt + ' 하네!', 'promo' + i);
      return;
    }
    if (this.disc[i] && e <= w.day && r < 0.3) { this.say(c, '할인 스티커 붙었네, 이거 살래', 'disc'); return; }
    var prev = w.promosOf(w.week() - 1);
    if (!pt && w.day % C.WEEK < 3 && prev.some(function (x) { return x.i === i; }) && r < 0.3) { this.say(c, '어, ' + shortName(p) + ' 이제 행사 안 하네', 'post' + i); return; }
    var wt = w.weather.actual[w.day];
    if (r < 0.04) {
      if (wt === 'rain' && (p.rain > 1.3)) this.say(c, '비 오니까 ' + shortName(p) + ' 하나', 'wrain');
      else if (wt === 'heat' && p.heat > 1.3) this.say(c, '너무 덥다, ' + shortName(p), 'wheat');
      else if (wt === 'cold' && p.category === 'instant') this.say(c, '추우니까 따끈한 ' + shortName(p), 'wcold');
    }
  };
  // 단골: 찾던 상품이 없으면 실망(세 번이면 길 건너로), 있으면 조금씩 회복
  SP.fanVisit = function (c, ok) {
    var f = this.w.fanById(c.fan), st = this.st(), w = this.w;
    if (!f) return;
    if (ok) {
      f.streak = (f.streak || 0) + 1;
      if (f.hearts < 3 && f.streak >= 4) { f.hearts++; f.streak = 0; if (this.isPlayer) c.bubble = { text: '역시 여기!', until: w.t + 25 }; }
      return;
    }
    f.streak = 0; f.hearts--;
    st.fanMiss = (st.fanMiss || 0) + 1;
    if (f.hearts > 0) {
      if (this.isPlayer) {
        c.bubble = { text: '또 없네… ' + '♥'.repeat(f.hearts), until: w.t + 30, bad: true };
        this.emit({ type: 'fan', big: true, sku: f.i, text: f.label + ' 손님이 ' + josa(P[f.i].name, '을', '를') + ' 못 사고 실망했어요(남은 믿음 ' + f.hearts + '/3).' });
      }
      return;
    }
    // 세 번 실망: 길 건너 가게 단골이 됨
    var other = w.other(this);
    f.at = other.isPlayer ? 'p' : 'a'; f.hearts = 3; f.streak = 0;
    if (this.isPlayer) {
      c.bubble = { text: '이제 건너편 갈래요', until: w.t + 30, bad: true };
      this.emit({ type: 'fanLost', big: true, sku: f.i, text: f.label + ' 손님이 세 번 실망하고 길 건너 단골이 됐어요.' });
    } else w.me.emit({ type: 'fanWon', big: true, sku: f.i, text: '길 건너 ' + f.label + ' 손님이 거기서 세 번 허탕 치고 우리 단골이 됐어요.' });
  };
  SP.leave = function (c, why) {
    var st = this.st(), self = this;
    if (c.deal) {
      c.got.forEach(function (g) { self.inv[g.i].shelf.push(g.e); }); c.got = [];
      c.state = 'leave'; c.path = exitPath(c); return;
    }
    var left = Math.max(0, c.n - c.goneN);   // 아직 가게에 남아 있던 사람 수
    st.lost += left;
    if (why === 'queue') {
      st.lostQueue += left;
      // 장바구니는 매대로 되돌림
      c.got.forEach(function (g) { self.inv[g.i].shelf.push(g.e); });
      c.got = [];
      if (this.isPlayer) c.bubble = { text: '줄이 너무 길어요', until: this.w.t + 25, bad: true };
      if (!(this.lastQueueMsg > this.w.t - 30)) { this.lastQueueMsg = this.w.t; this.emit({ type: 'queue', text: '계산 기다림이 ' + Math.round(this.waitMin()) + '분쯤이라 손님이 그냥 나갔어요. 계산대에 한 명 더 놓아 보세요.' }); }
    }
    // 줄·통로 때문에 나간 사람은 반쯤 길 건너로 감(사람마다 따로). 물건이 없어 간 사람은 goAcross에서 이미 보냄
    if (!c.cross && why !== 'stock') {
      var other = this.w.other(this), list = this.w.arrivals[other.isPlayer ? 'p' : 'a'];
      for (var pk = 0; pk < c.parts.length; pk++) {
        if (!c.parts[pk] || this.r() >= C.CROSS_P) continue;
        st.crossOut++;
        list.push({ t: this.w.t + 12, want: c.parts[pk].slice(), look: c.look, cross: true });
      }
      list.sort(function (a, b) { return a.t - b.t; });
    }
    c.state = 'leave';
    c.path = exitPath(c);
  };
  // 줄 앞에서 몇 사람만 돌아섬: 그 사람이 담은 건 매대로 되돌림. 다 돌아서면 true
  SP.balk = function (c, k, wm) {
    var st = this.st(), self = this;
    for (var pk = c.parts.length - 1; pk >= 0 && k > 0; pk--) {
      var part = c.parts[pk]; if (!part) continue;
      if (c.n - c.goneN <= 1) return true;
      c.parts[pk] = null; c.goneN++; k--;
      st.lost++; st.lostQueue++;
      part.forEach(function (i) { for (var g = 0; g < c.got.length; g++) if (c.got[g].i === i) { self.inv[i].shelf.push(c.got[g].e); c.got.splice(g, 1); return; } });
      if (!c.cross && this.r() < C.CROSS_P) {
        st.crossOut++;
        var other = this.w.other(this), list = this.w.arrivals[other.isPlayer ? 'p' : 'a'];
        list.push({ t: this.w.t + 12, want: part.slice(), look: c.look, cross: true });
        list.sort(function (a, b) { return a.t - b.t; });
      }
      if (this.isPlayer && !(this.lastQueueMsg > this.w.t - 30)) { this.lastQueueMsg = this.w.t; this.emit({ type: 'queue', text: '계산 기다림이 ' + Math.round(wm || this.waitMin()) + '분쯤이라 손님이 그냥 나갔어요. 계산대에 한 명 더 놓아 보세요.' }); }
    }
    if (!c.got.length) return true;
    return false;
  };
  // 받침 보고 조사 고르기(을/를, 이/가)
  function josa(word, a, b) {
    var w = word.replace(/\(.*\)/g, '').trim(), ch = w.charCodeAt(w.length - 1);
    if (ch < 0xAC00 || ch > 0xD7A3) return word + b;
    return word + ((ch - 0xAC00) % 28 ? a : b);
  }
  // 손님 말·말풍선용 짧은 이름: 용량·단위 말고 상품을 알아볼 수 있는 말
  var SHORT = { I03: '떡볶이', C01: '우유', C05: '계란', D01: '생수', D02: '큰 생수', D03: '콜라', L01: '맥주', L02: '수입 맥주', L05: '하이볼', S05: '쿠키', S06: '견과', F04: '빙수', H03: '휴지', H04: '칫솔', H05: '건전지' };
  function shortName(p) { return SHORT[p.id] || p.name.replace(/\(.*\)/, '').split(' ').slice(-1)[0]; }

  // ---------- 계산대 ----------
  SP.tickRegisters = function (dt) {
    var self = this, w = this.w;
    var manned = [false, false, false];
    this.cashier = [null, null, null];
    this.staff.forEach(function (s) { if (s.task === 'counter' && !s.errand && s.state === 'work' && s.reg >= 0) { manned[s.reg] = true; self.cashier[s.reg] = s; } });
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
        R.t = (C.CASH_BASE * (c.n - c.goneN || 1) + C.CASH_PER_ITEM * c.got.length) * (r === 2 ? C.KIOSK_SLOW : 1) / (r < 2 ? eff(this.cashier[r]) : 1) * (this.perks.counter ? 0.85 : 1);
      }
    }
  };
  SP.checkout = function (c, r) {
    var st = this.st(), self = this, cashier = this.cashier ? this.cashier[r] : null;
    c.got.forEach(function (g) {
      var i = g.i, p = P[i];
      // 기력이 바닥난 직원은 가끔 안 찍음: 물건은 나갔는데 돈도 장부도 그대로
      if (cashier && cashier.energy < C.E_SPENT && self.w.rule('ledger') && self.r() < C.SCAN_SLIP) { st.shrink += p.cost; st.scanSlip++; self.addWhy(i, 'scan', 1); if (self.isPlayer && !cashier.bubble) cashier.bubble = { text: '어, 삑 했나…', until: self.w.t + 20 }; return; }
      var price = g.disc ? Math.round(p.price * (1 - C.DISC) / 10) * 10 : p.price, cost = p.cost;
      var pt = self.w.promoType(i);
      if (pt && !g.disc) {   // 행사 값: 파는 값은 내려가고 제조사 지원으로 원가도 조금 내려감
        price = Math.round(p.price * C.PROMO_TYPES[pt].price / 10) * 10; cost = Math.round(p.cost * C.PROMO_TYPES[pt].cost);
        st.promoUnits = (st.promoUnits || 0) + 1;
      }
      st.sales += price; st.cogs += cost; st.units++;
      if (g.disc) { st.discUnits = (st.discUnits || 0) + 1; st.discSales = (st.discSales || 0) + price; }
      self.inv[i].ledger--;
      self.sales[i][self.w.day] = (self.sales[i][self.w.day] || 0) + 1;
    });
    this.regs[r].busy = null;
    c.state = 'exit';
    c.path = exitPath(c);
  };

  // ---------- 직원 ----------
  SP.tickStaff = function (dt) {
    for (var k = this.staff.length - 1; k >= 0; k--) {
      var s = this.staff[k];
      s.anim += dt * 0.5;
      if (s.bubble && this.w.t > s.bubble.until) s.bubble = null;
      // 기력: 쉬면 차고, 손이 바쁘면 많이, 자리만 지키면 조금 줄어듦
      var busy = s.path.length > 0 || (s.state === 'work' && !(s.task === 'counter' && !s.errand && !(s.reg >= 0 && this.regs[s.reg].busy)));
      if (s.state === 'rest') s.energy = Math.min(100, s.energy + C.E_REST * (this.perks.rest ? 1.5 : 1) * dt);
      else s.energy = Math.max(0, s.energy - (busy ? C.E_WORK : C.E_IDLE) * dt);
      if (s.state === 'leaving') { if (move(s, C.STAFF_SPEED * dt)) this.staff.splice(k, 1); continue; }
      var sp = C.STAFF_SPEED * (0.75 + 0.25 * eff(s)) * (s.errand ? 1.5 : 1) * dt;   // 검수·실사는 잠깐 다녀오는 일이라 서두름
      if (s.path.length) { s.moving = true; if (!move(s, sp)) continue; }
      s.moving = false;
      if (s.errand) {
        if (s.errand.type === 'check') this.doCheck(s, dt * eff(s));
        else if (s.errand.type === 'look') this.doLook(s);
        else this.doCount(s, dt * eff(s));
        continue;
      }
      switch (s.task) {
        case 'counter': this.doCounter(s, dt); break;
        case 'shelve': this.doShelve(s, dt * eff(s)); break;
        case 'rest': this.doRest(s, dt); break;
        default: this.goIdle(s);
      }
    }
  };
  SP.doRest = function (s) {
    var spot = { x: L.rest.x + 0.55 * (s.id % 3), y: L.rest.y };
    if (dist(s, spot) > 0.1) { s.path = route(s, spot); s.state = 'walk'; return; }
    s.state = 'rest';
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
      var smin = C.SHELVE_MIN * (this.perks.shelve ? 0.8 : 1);
      while (s.timer >= smin && s.carry.length && s.carry[0].i === i) {
        if (v.shelf.length >= p.cap) { v.back.push(s.carry.shift().e); continue; }
        s.timer -= smin; this.place(i, s.carry.shift().e, s);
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
        if (q.zone !== 'amb') sc += need * 3;   // 냉장·냉동 상자는 먼저(밖에 두면 상함)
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
    if (!line) {
      this.emit({ type: 'info', text: '검수 끝. 오늘 들어온 ' + this.deliv.length + '줄을 다 확인했어요.' });
      this.endErrand(s); return;
    }
    s.state = 'work'; s.timer += dt;
    if (s.timer >= C.CHECK_MIN) {
      s.timer = 0; line.checked = true;
      if (line.got < line.ordered) {
        // 지친 직원은 빈 상자를 놓침: 확인한 줄로 넘어가지만 장부·청구는 그대로
        if (s.energy < C.E_TIRED && this.r() < C.CHECK_SLIP) { line.slipped = true; this.st().checkSlip++; s.bubble = { text: '꾸벅…', until: this.w.t + 25 }; return; }
        var diff = line.ordered - line.got;
        this.inv[line.i].ledger -= diff;
        this.st().caught++;
        s.bubble = { text: '안 왔어요!', until: this.w.t + 30, bad: true };
        this.emit({ type: 'caught', sku: line.i, big: true, ordered: line.ordered, got: line.got, text: '검수: ' + P[line.i].name + ' ' + line.ordered + '개 온다더니 ' + line.got + '개. 장부를 고치고 청구에서 뺐어요.' });
      }
    }
  };
  // 실사: 누른 매대 줄(카테고리)을 한 품목씩 세고, 다음 줄이 남았으면 이어서
  SP.doCount = function (s, dt) {
    var d = this.w.day, er = s.errand;
    if (s.target == null) {
      var list = BY_CAT[CAT_IDX[er.cat]], pick = null;
      for (var b = 0; b < list.length; b++) if (!er.done[list[b].idx]) { pick = list[b].idx; break; }
      if (pick == null) {
        if (this.countQueue.length) { er.cat = this.countQueue.shift(); er.done = {}; er.at = false; return; }
        this.endErrand(s); return;
      }
      s.target = pick; s.timer = 0;
      // 카테고리 앞에 한 번 가서 PDA로 차례로 셈(품목마다 따로 걷지 않음)
      if (!er.at) { s.path = route(s, catSpot(er.cat)); s.state = 'walk'; er.at = true; return; }
    }
    if (s.path.length) { s.state = 'walk'; return; }
    s.state = 'work'; s.timer += dt;
    if (s.timer >= C.COUNT_MIN) {
      var i = s.target, v = this.inv[i], real = v.shelf.length + v.back.length + this.inHand(i);
      v.countedDay = d; er.done[i] = true;
      if (v.ledger !== real) {
        var diff = v.ledger - real, before = v.ledger, arr = this.orderDay();
        var rb = arr != null ? this.recommend(i, arr, 'base') : 0;
        v.ledger = real;
        var add = arr != null ? this.recommend(i, arr, 'base') - rb : 0;
        // 발주서를 손으로 고쳐 뒀어도 찾은 만큼 더해 줌
        var ov = arr != null && this.override[arr];
        if (ov && ov[i] != null && add > 0) ov[i] = Math.min(99, ov[i] + add);
        if (diff > 0) {
          this.st().found++; this.st().foundUnits += diff;
          var why = causeOf(v.why);
          s.bubble = { text: '장부 ' + before + ' · 실제 ' + real, until: this.w.t + 40, bad: true };
          this.emit({ type: 'found', sku: i, big: true, before: before, real: real, why: why, add: add, arr: arr,
            text: '실사: ' + P[i].name + ' 장부 ' + before + ' → 실제 ' + real + '. ' + WHY_TEXT[why] + (add > 0 ? ' 발주 +' + add + '개(' + (arr === d + 1 ? '내일 아침' : '모레 아침') + ' 들어와요).' : '') });
        } else {
          this.emit({ type: 'foundPlus', sku: i, before: before, real: real, text: '실사: ' + P[i].name + ' 장부보다 ' + (-diff) + '개 더 있었어요. 장부를 맞췄어요.' });
        }
      }
      v.why = {};
      s.target = null; s.timer = 0;
    }
  };

  // ---------- AI 점장 Lv2(경력 점장) ----------
  SP.aiMorning = function () {
    var alba = this.staff.filter(function (s) { return s.kind === 'alba'; })[0];
    var m = this.staff.filter(function (s) { return s.kind === 'manager'; })[0];
    if (m) this.assign(m, 'counter');
    if (alba) this.assign(alba, 'shelve');
    if (this.ai >= 2 && this.deliv.some(function (l) { return !l.checked; })) this.sendCheck();   // 경력부터: 입고 오면 알바가 먼저 검수
  };
  SP.aiTick = function () {
    var alba = this.staff.filter(function (s) { return s.kind === 'alba'; })[0];
    if (!alba || alba.errand) return;
    var t = this.w.t, q = this.lineNow();
    // 오후 한가할 때 알바를 잠깐 쉬게 함(경력 점장은 가끔 잊음)
    var restDay = this.ai === 3 || (this.ai === 2 && this.w.day % 2 === 0);
    if (alba.task === 'shelve' && restDay && t >= 14 * 60 && t < 15.5 * 60 && q <= 1 && !alba.carry.length && alba.energy < 80) { this.assign(alba, 'rest'); return; }
    if (alba.task === 'rest' && (t >= 15.5 * 60 || q >= 3 || alba.energy >= 95)) { this.assign(alba, 'shelve'); return; }
    // 줄이 길면 계산대, 줄이 줄면 다시 진열
    if (alba.task === 'shelve' && q >= 2 && !alba.carry.length) this.assign(alba, 'counter');
    else if (alba.task === 'counter' && alba.state === 'work' && this.canLeaveCounter(alba)) this.assign(alba, 'shelve');
  };
  // 남은 시간에 팔릴 양보다 끝나는 게 확실히 많으면 할인
  SP.aiDiscount = function () {
    var ex = this.expiring(), self = this, share = (C.CLOSE - this.w.t) / C.DAY_MIN * 1.1, expect = 0;
    ex.items.forEach(function (it) { expect += Math.min(it.n, self.forecast(it.i) * share); });
    this.decideDiscount(ex.n > expect * (this.ai === 1 ? 2.5 : 1.4));
  };
  SP.aiNight = function () {
    // 문 닫고 전 품목 실사(알바 1시간 연장 근무): 신입 7일, 경력 5일, 본사 자동발주는 이틀마다
    var every = [0, 7, 5, 2][this.ai];
    if (this.w.rule('ledger') && (this.w.day + 1) % every === 0) {
      var self = this;
      P.forEach(function (p, i) { var v = self.inv[i]; v.ledger = v.shelf.length + v.back.length; v.why = {}; });
      this.st().labor += C.WAGE;
    }
  };
  // 장부가 어긋난 가장 큰 까닭
  var WHY_TEXT = {
    miss: '입고 때 덜 온 게 장부에 그대로 있었어요.',
    scan: '지친 계산 직원이 안 찍고 내보낸 게 있었어요.',
    shrink: '어느새 없어진 게 있었어요(분실).',
    aisle: '통로에 쌓인 상자에서 없어진 게 있었어요.',
    init: '전 점장 때부터 장부가 틀려 있었어요.',
    none: '어디서 틀어졌는지는 몰라요.'
  };
  function causeOf(why) {
    var best = 'none', bn = 0;
    for (var k in why) if (why[k] > bn) { bn = why[k]; best = k; }
    return best;
  }

  // 카테고리 매대 앞 가운데(실사 때 서는 곳)
  function catSpot(cat) {
    var list = BY_CAT[CAT_IDX[cat]], x = 0, y = 0;
    list.forEach(function (p) { x += p.stand.x; y += p.stand.y; });
    return { x: x / list.length, y: y / list.length };
  }
  function eff(s) { return !s || s.energy >= C.E_SLOW ? 1 : C.E_FLOOR + (1 - C.E_FLOOR) * s.energy / C.E_SLOW; }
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
    var self = this;
    this.seed = seed;
    this.area = AREAS[opts.area] ? opts.area : 'home';
    this.aiLevel = opts.aiLevel || 2;
    this.day = 0; this.t = C.OPEN;
    this.weather = makeWeather(seed);
    this.startDow = opts.startDow != null ? opts.startDow : 1;
    this.base = P.map(function (p) { return areaBase(p, self.area); });
    // 심야 영업을 하면 늘어나는 몫(밤 10시~자정)
    this.nightAdd = P.map(function (p, i) {
      var a = AREAS[self.area], hs = 0, hn = 0;
      for (var h = 0; h < 17; h++) { var v = p.shape[h] * a.hour(h + 7); if (h < 15) hs += v; else hn += v * (NIGHT_CAT[p.category] || 0.6); }
      return hs ? (hs + hn) / hs : 1;
    });
    this.fans = [];
    ['p', 'a'].forEach(function (own) {
      FANS[self.area].forEach(function (f, k) {
        var pr = P.filter(function (x) { return x.id === f.id; })[0];
        self.fans.push({ id: own + k, label: f.label, i: pr.idx, h: f.h, on: f.on || null, own: own, at: own, hearts: 3, streak: 0 });
      });
    });
    this.missionLog = {};
    this.cache = {};
    this.me = new Store(this, { isPlayer: true, name: '내 가게', rngKey: 'p' });
    this.ai = new Store(this, { ai: this.aiLevel, name: 'AI 가게', rngKey: 'a' });
    if (this.aiLevel === 3) this.ai.night = true;
    this.arrivals = { p: [], a: [] };
    this.dayOver = false; this.over = false;
    this.me.init(); this.ai.init();
    this.beginDay();
  }
  var WP = World.prototype;
  WP.other = function (s) { return s === this.me ? this.ai : this.me; };
  WP.dow = function (d) { return dowOf(this.startDow, d == null ? this.day : d); };
  // 요일 흐름(상권 요일 × 술 금·토). 본사 시스템도 아는 달력 정보
  WP.dowF = function (i, d) {
    var a = AREAS[this.area], dw = 0;
    for (var k = 0; k < 7; k++) dw += (a.dow[k] || 1) / 7;
    var dow = this.dow(d), p = P[i];
    var liq = p.category === 'liquor' ? (dowMult(p, dow) / (1 + 0.3 * 2 / 7)) : 1;
    return (a.dow[dow] || 1) / dw * liq;
  };
  WP.fanById = function (id) { for (var k = 0; k < this.fans.length; k++) if (this.fans[k].id === id) return this.fans[k]; return null; };
  WP.fansAt = function (who) { return this.fans.filter(function (f) { return f.at === who; }); };
  // 주차별로 풀리는 규칙: 1주 계산·진열·발주 → 2주 장부·실사 → 3주 창고·날씨 → 4주 길 건너 행사
  WP.rule = function (k, d) {
    var wk = this.week(d);
    if (k === 'promo' || k === 'ledger') return wk >= 1;
    if (k === 'storage') return wk >= 2;
    if (k === 'aipromo') return wk >= 3;
    return true;
  };
  // 주마다 조금씩 다른 조건(손님 수·카테고리 인기·결품 때 다른 가게로 가는 비율)
  WP.mods = function (wk) {
    var key = 'mods' + wk; if (this.cache[key]) return this.cache[key];
    var r = rng(this.seed + ':mods:' + wk), cat = {};
    CATS.forEach(function (c) { cat[c.id] = 0.93 + r() * 0.14; });
    var o = { traffic: wk === 0 ? 1 : 0.95 + r() * 0.1, cat: cat, oos: wk === 0 ? 1 : 0.85 + r() * 0.3 };
    if (K.flatMods) { o.traffic = 1; o.oos = 1; CATS.forEach(function (c) { cat[c.id] = 1; }); }
    return (this.cache[key] = o);
  };
  // 그 주 본사 행사(지난주 말에 공지). 반응 = 기본 × 상황, 이유도 같이
  WP.promosOf = function (wk) {
    if (wk < 1 || K.noPromo) return [];
    var key = 'promo' + wk; if (this.cache[key]) return this.cache[key];
    var self = this, picks = pickPromos(this.seed, wk), prev1 = wk >= 2 ? pickPromos(this.seed, wk - 1) : [], prev2 = wk >= 3 ? pickPromos(this.seed, wk - 2) : [];
    function had(list, i) { return list.some(function (x) { return x.i === i; }); }
    var out = picks.map(function (x) {
      var p = P[x.i], why = [], f = 1;
      var area = (AREA_PROMO[self.area] || {})[p.category] || 1;
      if (area > 1.05) why.push(AREAS[self.area].name + '라 ' + CATS[CAT_IDX[p.category]].name + ' 행사에 반응이 커요');
      if (area < 0.95) why.push(AREAS[self.area].name + '라 ' + CATS[CAT_IDX[p.category]].name + ' 행사 반응이 약해요');
      var same = picks.filter(function (y) { return P[y.i].category === p.category; }).length;
      var overlap = 1 / (1 + 0.4 * (same - 1));
      if (same > 1) why.push('같은 칸에 행사가 ' + same + '개라 나눠 먹어요');
      var rep = had(prev1, x.i) ? 0.6 : had(prev2, x.i) ? 0.8 : 1;
      if (rep < 1) why.push(rep < 0.7 ? '지난주에도 한 행사라 반응이 약해요' : '2주 전에 한 행사라 반응이 조금 약해요');
      var k = C.PROMO_TYPES[x.type].k;
      f = ELAS[p.category] * (p.buy === '충동' ? 1.1 : 1) * area * k * overlap * rep * x.noise;
      if (K.flatPromo) { f = 0.6; why = []; }   // 비교용: 늘 같은 반응
      return { i: x.i, type: x.type, lift: 1 + f, why: why };
    });
    return (this.cache[key] = out);
  };
  WP.promoType = function (i, d) {
    var ps = this.promosOf(this.week(d));
    for (var k = 0; k < ps.length; k++) if (ps[k].i === i) return ps[k].type;
    return null;
  };
  // 길 건너 행사(4주차부터): 날마다 씨앗으로 정함
  WP.aiPromo = function (d) {
    if (!this.rule('aipromo', d)) return null;
    var key = 'aip' + d; if (key in this.cache) return this.cache[key];
    var r = rng(this.seed + ':aipromo:' + d);
    var cat = r() < 0.45 ? r.pick(['snack', 'drink', 'instant', 'liquor', 'icecream']) : null;
    return (this.cache[key] = cat);
  };
  // 그날 품목별 수요 배율(행사·잠식·행사 뒤 주춤·주별 흔들림). 날씨·요일·상권은 손님 흐름에서 따로 곱함
  WP.promoDay = function (d) {
    var key = 'pd' + d; if (this.cache[key]) return this.cache[key];
    var self = this, wk = this.week(d), ps = this.promosOf(wk), prev = this.promosOf(wk - 1), mods = this.mods(wk);
    var dow = this.dow(d); this.weather.ensure(d); var wt = this.weather.actual[d];
    var aip = this.aiPromo(d);
    var m = P.map(function (p) { return mods.cat[p.category]; });
    var inCat = {};
    ps.forEach(function (x) {
      var p = P[x.i], extra = x.lift - 1;
      if (K.flatPromo) { m[x.i] *= x.lift; return; }
      // 그날 상황: 주말엔 과자·술 행사가 더 먹히고, 더운 날 음료·아이스크림, 비 오면 조금 약해짐
      if ((dow === 5 || dow === 6) && (p.category === 'snack' || p.category === 'liquor')) extra *= 1.15;
      if (wt === 'heat' && (p.category === 'drink' || p.category === 'icecream')) extra *= 1.2;
      if (wt === 'rain') extra *= 0.85;
      if (aip === p.category) extra *= 0.75;   // 길 건너도 같은 칸 행사
      m[x.i] *= 1 + extra;
      inCat[p.category] = (inCat[p.category] || 0) + extra;
    });
    P.forEach(function (p, i) {
      if (inCat[p.category] && !ps.some(function (x) { return x.i === i; })) m[i] *= Math.max(0.92, 1 - 0.05 * inCat[p.category]);   // 같은 칸 다른 상품은 조금 덜 팔림(최대 8%)
      if (d % C.WEEK < 3 && prev.some(function (x) { return x.i === i; }) && !ps.some(function (x) { return x.i === i; })) m[i] *= 0.88;   // 행사 끝나면 잠깐 주춤
    });
    return (this.cache[key] = m);
  };
  // 이번 주 본사 미션(매주). 지표와 목표
  var MISSIONS = {
    fan: { text: '단골 손님 실망 2번 이하', stat: 'fanMiss', le: 2 },
    found: { text: '장부 틀린 품목 3개 이상 찾기', stat: 'found', ge: 3 },
    aisle: { text: '통로에 상자 쌓인 날 3일 이하', stat: 'aisleDays', le: 3 },
    promoSO: { text: '행사 상품 결품 120번 이하', stat: 'promoSO', le: 120 },
    so: { text: '결품률 20% 아래로', stat: 'so', le: 0.20, pct: true },
    waste: { text: '폐기 11만 원 이하', stat: 'waste', le: 110000, won: true },
    lost: { text: '그냥 나간 손님 600명 이하', stat: 'lost', le: 600 }
  };
  WP.mission = function (wk) {
    var fixed = ['fan', 'found', 'aisle', 'promoSO'];
    var key = wk < 4 ? fixed[wk] : rng(this.seed + ':mission:' + wk).pick(['so', 'waste', 'lost', 'fan', 'promoSO']);
    var m = MISSIONS[key];
    return { key: key, text: m.text, stat: m.stat, le: m.le, ge: m.ge, pct: m.pct, won: m.won };
  };
  WP.missionValue = function (s, wk, upTo) {
    var m = this.mission(wk), v = 0, att = 0, so = 0;
    var end = Math.min(wk * 7 + 6, s.stats.length - 1); if (upTo != null) end = Math.min(end, upTo);
    for (var d = wk * 7; d <= end; d++) {
      var st = s.stats[d]; if (!st) continue;
      if (m.stat === 'so') { att += st.attempts; so += st.stockouts; }
      else if (m.stat === 'aisleDays') v += st.aisleMax > 0 ? 1 : 0;
      else v += st[m.stat] || 0;
    }
    if (m.stat === 'so') v = att ? so / att : 0;
    var ok = m.ge != null ? v >= m.ge : v <= m.le;
    return { v: v, ok: ok, m: m };
  };
  WP.beginDay = function () {
    var self = this, d = this.day;
    this.weather.ensure(d + 14);
    var pm = this.promoDay(d), mods = this.mods(this.week(d));
    var promo = {}; this.promosOf(this.week(d)).forEach(function (x) { promo[x.i] = true; });
    var base = makeArrivals(this.seed, d, this.weather.actual[d], this.dow(d), this.area, pm.map(function (x) { return x * mods.traffic; }), promo);
    function cp(a) { return { t: a.t, want: a.want.slice(), parts: a.parts.map(function (x) { return x.slice(); }), look: a.look }; }
    this.arrivals.p = base.map(cp);
    this.arrivals.a = base.map(cp);
    // 길 건너 행사 날: 그 칸 손님 일부가 길 건너로 감
    var aip = this.aiPromo(d);
    if (aip) {
      var r = rng(this.seed + ':aipsplit:' + d);
      // 사람마다 따로: 그 칸 물건 사러 온 사람의 30%가 길 건너로
      this.arrivals.p = this.arrivals.p.filter(function (a) {
        a.parts = a.parts.filter(function (pt) { return !(P[pt[0]].category === aip && r() < 0.3); });
        a.want = [].concat.apply([], a.parts);
        return a.parts.length > 0;
      });
    }
    // 단골(요일·시간이 정해져 있음, 몇 분씩 흔들림)
    var rf = rng(this.seed + ':fan:' + d), dow = this.dow(d);
    if (!K.noFans) this.fans.forEach(function (f) {
      var jit = (rf() - 0.5) * 40;
      if (f.on && f.on.indexOf(dow) < 0) return;
      self.arrivals[f.at].push({ t: f.h * 60 + jit, want: [f.i], look: 0, fan: f.id });
    });
    ['p', 'a'].forEach(function (k) { self.arrivals[k].sort(function (x, y) { return x.t - y.t; }); });
    this.t = C.OPEN; this.dayOver = false; this.locked = false; this.lastTrack = -1;
    // 날마다 난수를 새로 심음: 이어 하기로 불러와도 같은 판이 그대로 나옴
    this.me.r = rng(this.seed + ':store:p:' + d); this.ai.r = rng(this.seed + ':store:a:' + d);
    this.me.track = []; this.ai.track = [];
    this.me.stats[d] = this.me.stats[d] || this.me.newStats();
    this.ai.stats[d] = this.ai.stats[d] || this.ai.newStats();
    this.me.startDay(); this.ai.startDay();
    this.dayNotes(d);
    this.record();
  };
  // 아침 알림: 주 시작(새 규칙·이번 주 행사·미션), 길 건너 행사
  WP.dayNotes = function (d) {
    var me = this.me, wk = this.week(d);
    if (d % C.WEEK === 0) {
      var m = this.mission(wk);
      me.emit({ type: 'week', big: true, text: (wk + 1) + '주차 시작. 본사 미션: ' + m.text + '(장려금 ' + won(C.MISSION_BONUS) + '원).' });
      if (wk === 2) me.emit({ type: 'week', big: true, text: '3주차부터 창고가 넘치면 통로에 상자가 쌓여요. 날씨 영향도 조금 커져요.' });
      if (wk === 3) me.emit({ type: 'week', big: true, text: '4주차부터 길 건너 가게도 가끔 행사를 해요. 같은 칸 손님 일부가 그리로 가요.' });
      var ps = this.promosOf(wk);
      if (ps.length) me.emit({ type: 'promo', text: '이번 주 본사 행사: ' + ps.map(function (x) { return P[x.i].name + ' ' + x.type; }).join(', ') + '.' });
    }
    var aip = this.aiPromo(d);
    if (aip) me.emit({ type: 'aipromo', big: true, text: '길 건너 가게가 오늘 ' + CATS[CAT_IDX[aip]].name + ' 행사를 해요. 그 칸 손님 일부가 그리로 가요.' });
  };
  WP.record = function () {
    var self = this;
    [this.me, this.ai].forEach(function (s) {
      s.track.push({ day: self.day, t: self.t, inv: P.map(function (p, i) { var v = s.inv[i]; return [v.ledger, s.shelfAlive(i), v.shelf.length + v.back.length]; }) });
    });
  };
  WP.closeT = function () { return Math.max(this.me.closeT(), this.ai.closeT()); };
  WP.tick = function (dt) {
    if (this.dayOver || this.over) return;
    var t0 = this.t;
    this.t = Math.min(C.CLOSE, this.t + dt);
    if (!this.locked && this.t >= C.CUTOFF) { this.locked = true; this.me.lockOrder(); this.ai.lockOrder(); }
    this.me.tick(this.t - t0); this.ai.tick(this.t - t0);
    var slot = Math.floor((this.t - C.OPEN) / 30);
    if (slot !== this.lastTrack) { this.lastTrack = slot; this.record(); }
    var done = this.t >= C.CLOSE || (this.t >= this.closeT() + 1 && !this.me.customers.length && !this.ai.customers.length);
    if (done) {
      this.me.endDay(); this.ai.endDay();
      this.dayOver = true;
      if (this.weekEnd()) this.endWeek();
    }
  };
  // 주 끝: 본사 미션 평가(장려금), AI는 주간 보상을 바로 고름
  WP.endWeek = function () {
    var self = this, wk = this.week();
    if (this.missionLog[wk]) return;
    var log = {};
    [['p', this.me], ['a', this.ai]].forEach(function (pr) {
      var r = self.missionValue(pr[1], wk);
      log[pr[0]] = { v: r.v, ok: r.ok };
      if (r.ok) pr[1].st().bonus = (pr[1].st().bonus || 0) + C.MISSION_BONUS;
    });
    log.text = this.mission(wk).text;
    this.missionLog[wk] = log;
    var opt = this.ai.rewardOptions(wk);
    if (opt.length) this.ai.takeReward(opt[0]);
  };
  WP.nextDay = function () {
    if (!this.dayOver || this.over) return;
    this.day++;
    this.beginDay();
  };
  WP.weekEnd = function () { return (this.day + 1) % C.WEEK === 0; };
  WP.week = function (d) { return Math.floor((d == null ? this.day : d) / C.WEEK); };
  // 이어 하기: 하루가 끝난 뒤(dayOver)의 상태만 저장. 다음 날은 저장된 상태에서 다시 시작
  var SKIP = { w: 1, r: 1, customers: 1, queue: 1, cashier: 1, events: 1, track: 1, shrinkPlan: 1 };
  function pack(st) { var o = {}; for (var k in st) if (st.hasOwnProperty(k) && !SKIP[k]) o[k] = st[k]; return o; }
  WP.save = function () {
    return JSON.stringify({ v: 3, seed: this.seed, startDow: this.startDow, area: this.area, aiLevel: this.aiLevel, day: this.day,
      fans: this.fans, missionLog: this.missionLog, rewardTaken: this.rewardTaken || {}, me: pack(this.me), ai: pack(this.ai) });
  };
  World.load = function (str) {
    var o = typeof str === 'string' ? JSON.parse(str) : str;
    if (!o || o.v !== 3) return null;
    var w = new World(o.seed, { startDow: o.startDow, area: o.area, aiLevel: o.aiLevel });
    w.day = o.day; w.t = C.CLOSE; w.dayOver = true; w.locked = true; w.over = false;
    w.fans = o.fans; w.missionLog = o.missionLog || {}; w.rewardTaken = o.rewardTaken || {};
    [['me', w.me], ['ai', w.ai]].forEach(function (pr) {
      var src = o[pr[0]], st = pr[1];
      for (var k in src) st[k] = src[k];
      st.customers = []; st.queue = []; st.pend = null; st.recent = []; st.events = []; st.track = []; st.shrinkPlan = [];
    });
    return w;
  };

  var INV_DONE = {
    kiosk: '키오스크 설치가 끝났어요. 계산대가 한 자리 늘었어요.',
    cctv: 'CCTV 설치가 끝났어요. 분실이 줄어요.',
    rack: '창고 선반을 달았어요. 상자 자리가 늘었어요.',
    night: '심야 영업 준비가 끝났어요. 오늘부터 자정까지 열어요.'
  };
  var REWARDS = {
    counter: { name: '계산 손이 빨라져요', desc: '계산 시간이 15% 줄어요.' },
    shelve: { name: '진열 손이 빨라져요', desc: '진열이 20% 빨라져요.' },
    room: { name: '창고 정리', desc: '상온 창고에 상자 3개 자리가 더 생겨요.' },
    rest: { name: '휴게 공간 손보기', desc: '쉴 때 기력이 1.5배로 차고, 밤새 더 회복해요.' },
    forecast: { name: '본사 예보 연동', desc: '추천 발주가 그날 날씨 예보를 반영해요.' },
    fan: { name: '단골 되찾기', desc: '길 건너로 간 우리 단골 한 명이 돌아와요.' },
    grant: { name: '본사 지원금', desc: '10만 원을 받아요.' }
  };
  var CROWD = { more: '손님이 우리보다 많아 보여요', same: '손님은 우리와 비슷해 보여요', less: '손님이 우리보다 적어 보여요' };
  function lookText(r) {
    var band = r.band < 1 ? '매출은 아직 10만 원이 안 돼 보여요' : '매출은 대략 ' + r.band * 10 + '만 원대예요';
    var emp = r.empty ? CATS[CAT_IDX[r.empty]].name + ' 칸이 비어 보여요' : '매대는 꽉 차 보여요';
    return CROWD[r.crowd] + '. ' + band + '. ' + emp + '.';
  }
  function SD_fmt(t) { return fmtTime(t); }
  function fmtTime(t) { var h = Math.floor(t / 60), m = Math.floor(t % 60); return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }
  function won(n) { n = Math.round(n); return (n < 0 ? '-' : '') + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  return { AREAS: AREAS, REWARDS: REWARDS, MISSIONS: MISSIONS, C: C, P: P, CATS: CATS, BY_CAT: BY_CAT, CAT_IDX: CAT_IDX, L: L, WEATHER: WEATHER, World: World, Store: Store,
    rng: rng, hash: hash, josa: josa, route: route, WHY_TEXT: WHY_TEXT, causeOf: causeOf, wMult: wMult, fmtTime: fmtTime, won: won, shortName: shortName };
})();
if (typeof module !== 'undefined') module.exports = SD;
