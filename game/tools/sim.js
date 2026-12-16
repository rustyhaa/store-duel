// 밸런스 시뮬: node game/tools/sim.js [판 수]
// 게임 화면 없이 엔진만 돌려서, 플레이 방식별 순이익과 AI(경력 점장) 상대 승률을 잼.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = path.join(__dirname, '..', 'src');
global.SD_DATA = vm.runInThisContext(fs.readFileSync(path.join(src, 'data.js'), 'utf8') + ';SD_DATA');
const SD = require(path.join(src, 'engine.js'));
const { P, C } = SD;

// ---- 플레이 방식 ----
// 가만히: 시작 배치(점장 계산, 알바 진열)와 추천 발주 그대로
const passive = { name: '가만히(추천 발주 그대로)', tick() {} };

function orderByWeather(S, w) {
  // 마감 30분 전에 고침(일찍 고치면 그날 판매를 못 보고 정하게 됨)
  if (w.t < C.CUTOFF - 30 || w.t >= C.CUTOFF) return;
  const arr = S.orderDay(); if (arr == null) return;
  if (S._ordered === arr) return; S._ordered = arr;
  P.forEach((p, i) => S.setOrder(i, arr, S.recommend(i, arr, 'forecast')));
}
function fixVisiblePhantom(S, w) {
  // 매대도 창고도 비었는데 장부엔 남은 품목 → 그 카테고리 실사
  if (S.countPriority) return null;
  for (let i = 0; i < P.length; i++) {
    const v = S.inv[i];
    if (S.shelfAlive(i) === 0 && S.alive(v.back) === 0 && v.ledger > 1 && v.countedDay !== w.day) return P[i].category;
  }
  return null;
}
// 날씨 발주만: 발주서에서 날씨 보고 고침
const weatherOnly = { name: '날씨 보고 발주만', tick(S, w) { orderByWeather(S, w); } };

// 운영형: 아침 검수→폐기→진열, 빈 매대 실사, 저녁 피크 단기 알바, 날씨 발주
const operator = {
  name: '운영(검수·폐기·실사·피크 알바·날씨 발주)',
  tick(S, w) {
    const alba = S.staff.find(s => s.kind === 'alba');
    const mgr = S.staff.find(s => s.kind === 'manager');
    if (w.t < C.OPEN + 1 && S._day !== w.day) {
      S._day = w.day; S._phase = 'check';
      S.assign(alba, S.deliv.length ? 'check' : 'waste');
      S.assign(mgr, 'counter');
    }
    if (alba.task === 'check' && alba.doneSaid === w.day) S.assign(alba, 'waste');
    if (alba.task === 'waste' && alba.doneWaste === w.day) S.assign(alba, 'shelve');
    // 빈 매대 + 장부엔 있음 → 그 카테고리 먼저 실사
    if (alba.task === 'shelve' && !alba.carry.length && w.t > 9 * 60) {
      const cat = fixVisiblePhantom(S, w);
      if (cat) { S.countPriority = cat; S.assign(alba, 'count'); }
    }
    if (alba.task === 'count' && !S.countPriority) S.assign(alba, 'shelve');
    // 저녁 피크 단기 알바 → 계산대
    if (w.t >= 16.5 * 60 && w.t < 19 * 60 && S.queue.length >= 4 && S._hired !== w.day) { S._hired = w.day; const t = S.hireTemp(); if (t) S.assign(t, 'counter'); }
    orderByWeather(S, w);
  }
};

// 운영형 2: 단기 알바 대신 줄이 길면 알바가 계산대를 도움
const operator2 = {
  name: '운영2(검수·폐기·실사·줄 길면 계산 돕기·날씨 발주)',
  tick(S, w) {
    const alba = S.staff.find(s => s.kind === 'alba');
    const mgr = S.staff.find(s => s.kind === 'manager');
    if (w.t < C.OPEN + 1 && S._day !== w.day) { S._day = w.day; S.assign(alba, S.deliv.length ? 'check' : 'waste'); S.assign(mgr, 'counter'); }
    if (alba.task === 'check' && alba.doneSaid === w.day) S.assign(alba, 'waste');
    if (alba.task === 'waste' && alba.doneWaste === w.day) S.assign(alba, 'shelve');
    if (alba.task === 'shelve' && !alba.carry.length && w.t > 9 * 60) {
      const cat = fixVisiblePhantom(S, w);
      if (cat) { S.countPriority = cat; S.assign(alba, 'count'); }
    }
    if (alba.task === 'count' && !S.countPriority) S.assign(alba, 'shelve');
    if (alba.task === 'shelve' && S.queue.length >= 4 && !alba.carry.length) S.assign(alba, 'counter');
    else if (alba.task === 'counter' && S.queue.length <= 1) S.assign(alba, 'shelve');
    if (this.weather) orderByWeather(S, w);
  },
  weather: true
};
const operator3 = Object.assign({}, operator2, { name: '운영3(운영2에서 날씨 발주 뺌)', weather: false });

function play(seed, policy, trace) {
  const w = new SD.World(seed);
  for (let d = 0; d < C.DAYS; d++) {
    while (!w.dayOver) { policy.tick(w.me, w); if (trace) trace(w); w.tick(0.5); }
    if (!w.over) w.nextDay();
  }
  const me = w.me, ai = w.ai;
  const sum = (S, k) => S.stats.reduce((a, s) => a + (s[k] || 0), 0);
  return {
    me: me.totalProfit(), ai: ai.totalProfit(),
    meSO: sum(me, 'stockouts') / sum(me, 'attempts'), aiSO: sum(ai, 'stockouts') / sum(ai, 'attempts'),
    meWaste: sum(me, 'waste'), aiWaste: sum(ai, 'waste'), meLost: sum(me, 'lost'), aiLost: sum(ai, 'lost'),
    meSales: sum(me, 'sales'), meMiss: sum(me, 'missBilled'), meShrink: sum(me, 'shrink'), meLabor: sum(me, 'labor'),
    found: sum(me, 'found'), caught: sum(me, 'caught'), lostQ: sum(me, 'lostQueue'), compl: sum(me, 'complaints') || 0, aiCompl: sum(ai, 'complaints') || 0
  };
}

module.exports = { play, passive, weatherOnly, operator, operator2, operator3, SD };
if (require.main !== module) return;
const N = +(process.argv[2] || 60);
const seeds = []; const base = new Date('2026-12-16');
for (let k = 0; k < N; k++) { const d = new Date(base.getTime() + k * 86400000); seeds.push(d.toISOString().slice(0, 10)); }
const pct = x => (x * 100).toFixed(0) + '%';
const avg = (rs, k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
for (const pol of [passive, weatherOnly, operator, operator2, operator3]) {
  const rs = seeds.map(s => play(s, pol));
  const wins = rs.filter(r => r.me > r.ai).length;
  console.log(`\n[${pol.name}] ${N}판`);
  console.log(`  AI 이긴 판: ${wins}/${N} (${pct(wins / N)})`);
  console.log(`  내 순이익 평균 ${SD.won(avg(rs, 'me'))}원 / AI ${SD.won(avg(rs, 'ai'))}원  (차이 ${SD.won(avg(rs, 'me') - avg(rs, 'ai'))})`);
  console.log(`  결품률 나 ${pct(avg(rs, 'meSO'))} / AI ${pct(avg(rs, 'aiSO'))} · 폐기 나 ${SD.won(avg(rs, 'meWaste'))} / AI ${SD.won(avg(rs, 'aiWaste'))} · 떠난 손님 나 ${avg(rs, 'meLost').toFixed(0)} / AI ${avg(rs, 'aiLost').toFixed(0)}`);
  console.log(`  매출 ${SD.won(avg(rs, 'meSales'))} · 안 온 물건 값 ${SD.won(avg(rs, 'meMiss'))} · 분실 ${SD.won(avg(rs, 'meShrink'))} · 인건비 ${SD.won(avg(rs, 'meLabor'))} · 실사로 찾은 품목 ${avg(rs, 'found').toFixed(1)} · 검수로 잡은 줄 ${avg(rs, 'caught').toFixed(1)} · 줄 길어 떠난 손님 ${avg(rs, 'lostQ').toFixed(0)} · 항의 ${avg(rs, 'compl').toFixed(1)} (AI ${avg(rs, 'aiCompl').toFixed(1)})`);
}
