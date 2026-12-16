// 밸런스 시뮬: node game/tools/sim.js [판 수] [표 이름,...]
// 게임 화면 없이 엔진만 4주(28일) 돌려서 플레이 방식·상권·AI 단계별 점수(4주 순이익)와 규칙별 영향을 잼.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = path.join(__dirname, '..', 'src');
global.SD_DATA = vm.runInThisContext(fs.readFileSync(path.join(src, 'data.js'), 'utf8') + ';SD_DATA');
const SD = require(path.join(src, 'engine.js'));
const { P, C } = SD;
const C0 = JSON.parse(JSON.stringify(C));   // 처음 값(규칙 끄고 켤 때 되돌림)

// ---- 플레이 방식 ----
function orderFix(S, w, o) {
  // 마감 30분 전에 발주서를 고침(일찍 고치면 그날 판매를 못 보고 정하게 됨)
  if (w.t < C.CUTOFF - 30 || w.t >= C.CUTOFF) return;
  const arr = S.orderDay(); if (S._ordered === arr) return; S._ordered = arr;
  P.forEach((p, i) => {
    if (!S.orderable(i, arr)) return;
    // 행사 대비: 다음 입고분이 덮는 날들의 행사 반응만큼 더 시킴(발주서 '행사 대비' 버튼과 같음)
    const q = S.recommend(i, arr, o.weather ? 'forecast' : 'base', o.promo ? 1 : 0);
    S.setOrder(i, arr, q);
  });
}
function phantomCat(S, w) {
  if (S.countingCats().length) return null;
  for (let i = 0; i < P.length; i++) {
    const v = S.inv[i];
    if (S.shelfAlive(i) === 0 && S.alive(v.back) === 0 && v.ledger - S.dead(v.shelf) - S.dead(v.back) >= 3 && v.countedDay !== w.day) return P[i].category;
  }
  return null;
}
function makePolicy(name, o) {
  return {
    name, o,
    tick(S, w) {
      const alba = S.staff.find(s => s.kind === 'alba');
      const a = S.alert();
      if (o.check && a && a.type === 'check' && !a.by) S.sendCheck();
      if (o.disc && a && a.type === 'expire' && w.t >= 19 * 60) {
        const share = (S.closeT() - w.t) / C.DAY_MIN * 1.1;
        let expect = 0; a.items.forEach(it => { expect += Math.min(it.n, S.forecast(it.i) * share); });
        S.decideDiscount(a.n > expect * (+process.env.DTH || 1.4));
      }
      if (o.count && w.rule('ledger')) {
        S._seen = S._seen || {}; S._counts = S._counts || {};
        const cat = phantomCat(S, w); if (cat) S._seen[cat] = w.day;
        const n = S._counts[w.day] || 0;
        const free = alba && !alba.errand && (alba.task === 'shelve' || alba.task === 'rest');
        if (n < 2 && free && S.queue.length <= 1 && !S.countingCats().length) {
          const calm = w.t >= 8.5 * 60 && w.t < 10 * 60;
          const pick = calm && Object.keys(S._seen).find(c => S._seen[c] <= w.day);
          if (pick && S.sendCount(pick)) { delete S._seen[pick]; S._counts[w.day] = n + 1; }
        }
      }
      if (o.staff && alba && !alba.errand) {
        const q = S.queue.length;
        if (o.rest && alba.task === 'shelve' && w.t >= 14 * 60 && w.t < 15.5 * 60 && q <= 1 && !alba.carry.length && alba.energy < 80) S.assign(alba, 'rest');
        else if (alba.task === 'rest' && (w.t >= 15.5 * 60 || q >= 3 || alba.energy >= 95)) S.assign(alba, 'shelve');
        else if (alba.task === 'shelve' && q >= 4 && !alba.carry.length) S.assign(alba, 'counter');
        else if (alba.task === 'counter' && q <= 1 && alba.state === 'work' && !S.regs[alba.reg].busy) S.assign(alba, 'shelve');
      }
      if (o.weather || o.promo) orderFix(S, w, o);
      if (o.rack && w.rule('storage') && !S.rack && !S.build && S.aisle() > 0) S.startBuild('rack');
      if (o.night && w.day === 7 && !S.night && !S.build) S.startBuild('night');
      if (o.kiosk && w.day === 7 && !S.kiosk && !S.build) S.startBuild('kiosk');
      if (o.cctv && w.day === 7 && !S.cctv && !S.build) S.startBuild('cctv');
      if (o.look && w.t >= 15 * 60 && S._look !== w.day && S.queue.length <= 1) { S._look = w.day; S.sendLook(); }
      if (o.spy && w.t >= 20 * 60 && S._spy !== w.day && w.weekEnd()) { S._spy = w.day; S.hireResearch(); }
    }
  };
}
const ALL = { check: 1, disc: 1, count: 1, staff: 1, rest: 1, weather: 1, promo: 1, rack: 1 };
const POL = {
  passive: makePolicy('가만히(추천 발주 그대로, 알림 무시)', {}),
  basic: makePolicy('기본(검수·마감 할인·줄 길면 계산 돕기·휴식)', { check: 1, disc: 1, staff: 1, rest: 1 }),
  operator: makePolicy('운영(기본 + 실사 + 날씨 발주 + 행사 대비 + 선반)', ALL),
  noPromo: makePolicy('운영에서 행사 대비만 뺌', Object.assign({}, ALL, { promo: 0 })),
  noWeather: makePolicy('운영에서 날씨 발주만 뺌', Object.assign({}, ALL, { weather: 0 })),
  noCount: makePolicy('운영에서 실사만 뺌', Object.assign({}, ALL, { count: 0 })),
  noCheck: makePolicy('운영에서 검수만 뺌', Object.assign({}, ALL, { check: 0 })),
  noDisc: makePolicy('운영에서 마감 할인만 뺌(늘 폐기)', Object.assign({}, ALL, { disc: 0 })),
  noRest: makePolicy('운영에서 휴식만 뺌', Object.assign({}, ALL, { rest: 0 })),
  noStaff: makePolicy('운영에서 직원 배치(계산 돕기·휴식)만 뺌', Object.assign({}, ALL, { staff: 0, rest: 0 })),
  noRack: makePolicy('운영에서 선반 투자만 뺌', Object.assign({}, ALL, { rack: 0 })),
  night: makePolicy('운영 + 2주차에 심야 영업', Object.assign({}, ALL, { night: 1 })),
  kiosk: makePolicy('운영 + 2주차에 키오스크', Object.assign({}, ALL, { kiosk: 1 })),
  cctv: makePolicy('운영 + 2주차에 CCTV', Object.assign({}, ALL, { cctv: 1 })),
  look: makePolicy('운영 + 매일 길 건너 둘러보기(직원 30분)', Object.assign({}, ALL, { look: 1 })),
  spy: makePolicy('운영 + 주말마다 시장조사원(3만 원)', Object.assign({}, ALL, { spy: 1 }))
};

function play(seed, pol, opts) {
  opts = opts || {};
  const w = new SD.World(seed, { area: opts.area || 'home', aiLevel: opts.ai || 2 });
  const days = opts.days || 28;
  for (let d = 0; d < days; d++) {
    while (!w.dayOver) { pol.tick(w.me, w); w.tick(1); }
    if (w.weekEnd()) { const op = w.me.rewardOptions(w.week()); if (op.length) w.me.takeReward(op[0]); }
    if (d < days - 1) w.nextDay();
  }
  const me = w.me, ai = w.ai;
  const sum = (S, k) => S.stats.reduce((a, s) => a + ((s && s[k]) || 0), 0);
  const ml = Object.values(w.missionLog);
  return {
    me: me.totalProfit(), ai: ai.totalProfit(), meSales: sum(me, 'sales'), aiSales: sum(ai, 'sales'),
    meSO: sum(me, 'stockouts') / sum(me, 'attempts'), aiSO: sum(ai, 'stockouts') / sum(ai, 'attempts'),
    meWaste: sum(me, 'waste'), meLost: sum(me, 'lost'), lostQ: sum(me, 'lostQueue'), lostAisle: sum(me, 'lostAisle'),
    shrink: sum(me, 'shrink'), labor: sum(me, 'labor'), found: sum(me, 'found'), promoSO: sum(me, 'promoSO'), promoUnits: sum(me, 'promoUnits'),
    fansLeft: w.fans.filter(f => f.own === 'p' && f.at !== 'p').length, fansWon: w.fans.filter(f => f.own === 'a' && f.at === 'p').length,
    missions: ml.filter(m => m.p.ok).length, aiMissions: ml.filter(m => m.a.ok).length,
    weeksAhead: [0, 1, 2, 3].filter(k => me.weekSum(k).profit > ai.weekSum(k).profit).length
  };
}
function seeds(N) { const b = new Date('2026-12-16'); return Array.from({ length: N }, (_, k) => new Date(b.getTime() + k * 86400000).toISOString().slice(0, 10)); }
const avg = (rs, k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
function setKnob(kn) {
  Object.keys(C0).forEach(k => { if (k !== 'KNOB') C[k] = JSON.parse(JSON.stringify(C0[k])); });
  Object.keys(C.KNOB).forEach(k => delete C.KNOB[k]);
  if (kn) kn();
}
function summary(rs) {
  return { me: avg(rs, 'me'), ai: avg(rs, 'ai'), sales: avg(rs, 'meSales'), so: avg(rs, 'meSO'), aiSO: avg(rs, 'aiSO'), waste: avg(rs, 'meWaste'), lost: avg(rs, 'meLost'),
    lostQ: avg(rs, 'lostQ'), lostAisle: avg(rs, 'lostAisle'), shrink: avg(rs, 'shrink'), found: avg(rs, 'found'), promoSO: avg(rs, 'promoSO'),
    fansLeft: avg(rs, 'fansLeft'), fansWon: avg(rs, 'fansWon'), missions: avg(rs, 'missions'), aiMissions: avg(rs, 'aiMissions'), weeksAhead: avg(rs, 'weeksAhead'),
    ahead: rs.filter(r => r.me > r.ai).length / rs.length };
}
// 규칙 끄기·극단값(운영 방식, 주거지, 경력 점장)
const RULES = {
  base: ['기준(모든 규칙 켬)', null],
  noSub: ['결품 대체 없음(모두 이탈·포기)', () => { C.OOS_SUB = 0; }],
  allElse: ['결품 때 대체 못 하면 전부 길 건너로', () => { C.OOS_ELSE = 1; }],
  noMiss: ['검수 누락(입고 오류) 없음', () => { C.MISS_P = 0; }],
  miss10: ['입고 오류 10%(극단)', () => { C.MISS_P = 0.10; }],
  noGhost: ['전 점장 장부 오류 없음', () => { C.KNOB.noGhost = 1; }],
  noShrink: ['분실·안 찍힘 없음', () => { C.SHRINK_P = { '낮음': 0, '중간': 0, '높음': 0 }; C.SCAN_SLIP = 0; }],
  noAisle: ['창고 넘쳐도 통로 손님 이탈 없음', () => { C.AISLE_P = 0; }],
  noWeather: ['날씨 영향 없음', () => { C.KNOB.noWeather = 1; }],
  weather3: ['날씨 영향 3배(극단)', () => { C.KNOB.weatherX = 3; }],
  noPromo: ['본사 행사 없음', () => { C.KNOB.noPromo = 1; }],
  flatPromo: ['행사 반응 고정값(상황 반영 안 함)', () => { C.KNOB.flatPromo = 1; }],
  flatMods: ['주별 흔들림 없음', () => { C.KNOB.flatMods = 1; }],
  noFans: ['단골 없음', () => { C.KNOB.noFans = 1; }],
  noFatigue: ['기력 안 닳음', () => { C.E_WORK = 0; C.E_IDLE = 0; }],
  daily: ['모든 품목 매일 발주(주기 없음)', () => { C.KNOB.daily = 1; }],
  slowCash: ['계산 2배 느림(극단)', () => { C.CASH_BASE *= 2; C.CASH_PER_ITEM *= 2; }]
};

module.exports = { play, POL, RULES, setKnob, summary, seeds, SD };
if (require.main !== module) return;
const N = +(process.argv[2] || 40);
const which = (process.argv[3] || 'policy').split(',');
const S = seeds(N), won = SD.won, pct = x => (x * 100).toFixed(1) + '%';
const out = {};
if (which.includes('policy')) {
  out.policy = {};
  for (const k of ['passive', 'basic', 'operator', 'noPromo', 'noWeather', 'noCount', 'noCheck', 'noDisc', 'noStaff', 'noRack', 'night', 'kiosk', 'cctv', 'look', 'spy']) {
    setKnob(); const r = summary(S.map(s => play(s, POL[k])));
    out.policy[k] = r;
    console.log(`[${POL[k].name}] 내 ${won(r.me)} / AI ${won(r.ai)} 앞선 판 ${pct(r.ahead)} 결품 ${pct(r.so)}/${pct(r.aiSO)} 폐기 ${won(r.waste)} 떠난 ${r.lost.toFixed(0)}(줄 ${r.lostQ.toFixed(0)}·통로 ${r.lostAisle.toFixed(0)}) 행사결품 ${r.promoSO.toFixed(0)} 미션 ${r.missions.toFixed(1)}/4(AI ${r.aiMissions.toFixed(1)}) 단골떠남 ${r.fansLeft.toFixed(1)} 데려옴 ${r.fansWon.toFixed(1)}`);
  }
}
if (which.includes('area')) {
  out.area = {};
  for (const area of ['home', 'office', 'campus']) for (const ai of [1, 2, 3]) for (const k of ['passive', 'basic', 'operator']) {
    setKnob(); const r = summary(S.map(s => play(s, POL[k], { area, ai })));
    out.area[area + ai + k] = r;
    console.log(`${area} AI${ai} ${k}: 내 ${won(r.me)} / AI ${won(r.ai)} 앞선 판 ${pct(r.ahead)} 앞선 주 ${r.weeksAhead.toFixed(1)}/4 결품 ${pct(r.so)}/${pct(r.aiSO)} 미션 ${r.missions.toFixed(1)}`);
  }
}
if (which.includes('rules')) {
  out.rules = {};
  for (const k of Object.keys(RULES)) {
    setKnob(RULES[k][1]); const r = summary(S.map(s => play(s, POL.operator)));
    const rp = summary(S.map(s => play(s, POL.passive)));
    out.rules[k] = { op: r, pa: rp };
    console.log(`[${RULES[k][0]}] 운영 ${won(r.me)}(매출 ${won(r.sales)}) 가만히 ${won(rp.me)} AI ${won(r.ai)} 결품 ${pct(r.so)} 폐기 ${won(r.waste)} 떠난 ${r.lost.toFixed(0)}`);
  }
  setKnob();
}
fs.writeFileSync(process.argv[4] || '/tmp/sim_' + which.join('_') + '.json', JSON.stringify(out, null, 1));
