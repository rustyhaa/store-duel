// 밸런스 시뮬: node game/tools/sim.js [판 수]
// 게임 화면 없이 엔진만 돌려서, 플레이 방식별 순이익과 AI(경력 점장) 상대 승률을 잼.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = path.join(__dirname, '..', 'src');
global.SD_DATA = vm.runInThisContext(fs.readFileSync(path.join(src, 'data.js'), 'utf8') + ';SD_DATA');
const SD = require(path.join(src, 'engine.js'));
const { P, C } = SD;

// ---- 플레이 방식 ----
// 가만히: 시작 배치(점장 계산, 알바 진열)와 추천 발주 그대로, 알림은 그냥 둠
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
  if (S.countingCats().length) return null;
  for (let i = 0; i < P.length; i++) {
    const v = S.inv[i];
    if (S.shelfAlive(i) === 0 && S.alive(v.back) === 0 && v.ledger - S.dead(v.shelf) - S.dead(v.back) >= 3 && v.countedDay !== w.day) return P[i].category;
  }
  return null;
}
// 날씨 발주만: 발주서에서 날씨 보고 고침
const weatherOnly = { name: '날씨 보고 발주만', tick(S, w) { orderByWeather(S, w); } };

// 운영형: 입고 알림 오면 검수, 빈 매대 실사(하루 한 번), 오후 한가할 때 알바 휴식, 마감 할인 판단, 줄 길면 계산 돕기, 날씨 발주
function makeOperator(name, off) {
  off = off || {};
  return {
    name,
    tick(S, w) {
      const alba = S.staff.find(s => s.kind === 'alba');
      const a = S.alert();
      if (!off.check && a && a.type === 'check' && !a.by) S.sendCheck();
      if (!off.disc && a && a.type === 'expire') {
        // 남은 시간에 팔릴 양보다 확실히 많이 남았으면 할인
        const share = (C.CLOSE - w.t) / C.DAY_MIN * 1.1;
        let expect = 0; a.items.forEach(it => { expect += Math.min(it.n, S.forecast(it.i) * share); });
        S.decideDiscount(a.n > expect * 1.4);
      }
      // 사람처럼: 장부엔 있는데 빈 매대를 봐 두었다가 한가할 때 실사(하루 두 번까지, 줄이 짧을 때만)
      if (!off.count) {
        S._seen = S._seen || {}; S._counts = S._counts || {};
        const cat = fixVisiblePhantom(S, w); if (cat) S._seen[cat] = w.day;
        const n = S._counts[w.day] || 0;
                const free = alba && !alba.errand && (alba.task === 'shelve' || alba.task === 'rest');
        if (n < 2 && free && S.queue.length <= 1 && !S.countingCats().length) {
          // 발주 마감(10시) 전: 고친 장부가 그날 발주에 바로 들어가 다음 날 아침에 채워짐
          const calm = w.t >= 8.5 * 60 && w.t < 10 * 60;
          const pick = calm && Object.keys(S._seen).find(c => S._seen[c] <= w.day);
          if (pick && S.sendCount(pick)) { delete S._seen[pick]; S._counts[w.day] = n + 1; }
        }
      }
      if (alba && !alba.errand) {
        const q = S.queue.length;
        if (!off.rest && alba.task === 'shelve' && w.t >= 14 * 60 && w.t < 15.5 * 60 && q <= 1 && !alba.carry.length && alba.energy < 80) S.assign(alba, 'rest');
        else if (alba.task === 'rest' && (w.t >= 15.5 * 60 || q >= 3 || alba.energy >= 95)) S.assign(alba, 'shelve');
        // 줄이 길면 계산대를 돕고, 줄면 다시 진열
        else if (alba.task === 'shelve' && q >= 4 && !alba.carry.length) S.assign(alba, 'counter');
        else if (alba.task === 'counter' && q <= 1 && alba.state === 'work' && !S.regs[alba.reg].busy) S.assign(alba, 'shelve');
      }
      if (off.temp === false && w.t >= 16.5 * 60 && w.t < 19 * 60 && S.queue.length >= 4 && S._hired !== w.day) { S._hired = w.day; const t = S.hireTemp(); if (t) S.assign(t, 'counter'); }
      if (!off.weather) orderByWeather(S, w);
    }
  };
}
const operator = makeOperator('운영(검수 보내기·빈 매대 실사·오후 휴식·마감 할인 판단·줄 길면 계산 돕기·날씨 발주)');
const noCheck = makeOperator('운영에서 검수만 뺌', { check: true });
const noRest = makeOperator('운영에서 휴식만 뺌', { rest: true });
const noDisc = makeOperator('운영에서 마감 할인만 뺌(늘 폐기)', { disc: true });
const noCount = makeOperator('운영에서 실사만 뺌', { count: true });
const noWeather = makeOperator('운영에서 날씨 발주만 뺌', { weather: true });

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
    found: sum(me, 'found'), caught: sum(me, 'caught'), lostQ: sum(me, 'lostQueue'), disc: sum(me, 'discUnits'), aiDisc: sum(ai, 'discUnits')
  };
}

module.exports = { play, passive, weatherOnly, operator, noCheck, noRest, noDisc, noCount, noWeather, SD };
if (require.main !== module) return;
const N = +(process.argv[2] || 60);
const seeds = []; const base = new Date('2026-12-16');
for (let k = 0; k < N; k++) { const d = new Date(base.getTime() + k * 86400000); seeds.push(d.toISOString().slice(0, 10)); }
const pct = x => (x * 100).toFixed(0) + '%';
const avg = (rs, k) => rs.reduce((a, r) => a + r[k], 0) / rs.length;
const only = process.argv[3] ? process.argv[3].split(',') : null;
const POLS = { passive, weatherOnly, operator, noCheck, noRest, noDisc, noCount, noWeather };
for (const pol of Object.keys(POLS).filter(k => !only || only.includes(k)).map(k => POLS[k])) {
  const rs = seeds.map(s => play(s, pol));
  const wins = rs.filter(r => r.me > r.ai).length;
  console.log(`\n[${pol.name}] ${N}판`);
  console.log(`  AI 이긴 판: ${wins}/${N} (${pct(wins / N)})`);
  console.log(`  내 순이익 평균 ${SD.won(avg(rs, 'me'))}원 / AI ${SD.won(avg(rs, 'ai'))}원  (차이 ${SD.won(avg(rs, 'me') - avg(rs, 'ai'))})`);
  console.log(`  결품률 나 ${pct(avg(rs, 'meSO'))} / AI ${pct(avg(rs, 'aiSO'))} · 폐기 나 ${SD.won(avg(rs, 'meWaste'))} / AI ${SD.won(avg(rs, 'aiWaste'))} · 떠난 손님 나 ${avg(rs, 'meLost').toFixed(0)} / AI ${avg(rs, 'aiLost').toFixed(0)}`);
  console.log(`  매출 ${SD.won(avg(rs, 'meSales'))} · 안 온 물건 값 ${SD.won(avg(rs, 'meMiss'))} · 분실 ${SD.won(avg(rs, 'meShrink'))} · 인건비 ${SD.won(avg(rs, 'meLabor'))} · 실사로 찾은 품목 ${avg(rs, 'found').toFixed(1)} · 검수로 잡은 줄 ${avg(rs, 'caught').toFixed(1)} · 줄 길어 떠난 손님 ${avg(rs, 'lostQ').toFixed(0)} · 마감 할인 판매 ${avg(rs, 'disc').toFixed(0)}개 (AI ${avg(rs, 'aiDisc').toFixed(0)})`);
}
