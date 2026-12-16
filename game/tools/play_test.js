// 화면까지 포함한 4주 한 판 자동 테스트 + 스크린샷. 누르기는 버튼 글자로 찾음.
// 브라우저 없이 node-canvas로 같은 그리기 코드를 돌림.
// 쓰는 법: npm i canvas (아무 폴더) 후  NODE_PATH=<그 폴더>/node_modules node game/tools/play_test.js [출력 폴더] [시드]
//   LAYOUT=mobile 이면 휴대폰 가로(960×440), BUILT=1 이면 만든 index.html로 테스트
const fs = require('fs'), vm = require('vm'), path = require('path');
const { createCanvas, registerFont } = require('canvas');
const root = path.join(__dirname, '..', '..');
const MOBL = process.env.LAYOUT === 'mobile';
const out = process.argv[2] || path.join(__dirname, '..', 'shots', MOBL ? 'mobile' : 'pc');
const seed = process.argv[3] || '2026-12-16';
fs.mkdirSync(out, { recursive: true });
registerFont(path.join(root, 'assets/fonts/Pretendard-Regular.otf'), { family: 'Pretendard' });
registerFont(path.join(root, 'assets/fonts/Pretendard-Bold.otf'), { family: 'Pretendard', weight: 'bold' });

const store = {};
global.window = global; global.devicePixelRatio = 1;
global.document = { createElement: () => createCanvas(1, 1) };
global.localStorage = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
Object.defineProperty(global, 'navigator', { value: { clipboard: { writeText: t => { global.__copied = t; } } }, configurable: true, writable: true });
global.location = { search: '' };
const errors = [];
const exportG = '\n;this.SD_DATA=typeof SD_DATA!=="undefined"?SD_DATA:this.SD_DATA;this.SD=typeof SD!=="undefined"?SD:this.SD;this.SPR=typeof SPR!=="undefined"?SPR:this.SPR;this.GAME=typeof GAME!=="undefined"?GAME:this.GAME;';
if (process.env.BUILT) {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const code = html.split('<script>')[1].split('</script>')[0];
  vm.runInThisContext(code + exportG, { filename: 'index.html' });
  console.log('index.html 스크립트로 테스트');
} else for (const f of ['data.js', 'engine.js', 'sprites.js', 'ui.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8') + exportG, { filename: f });
}
const PX = MOBL ? 2 : 1;
const cv = MOBL ? createCanvas(960 * PX, 440 * PX) : createCanvas(1600, 900);
GAME.boot(cv, { headless: true, seed, layout: MOBL ? 'mobile' : 'pc', px: PX });
const S = GAME.state;
function frame() { try { GAME.render(); } catch (e) { errors.push(e.stack); throw e; } }
function shot(name) { frame(); fs.writeFileSync(path.join(out, name), cv.toBuffer('image/png')); console.log('shot', name); }
// 빨리 감기: 2배속, 화면은 가끔만 그림
function run(sec, every) { every = every || 6; let n = 0; for (let t = 0; t < sec; t += 1 / 20) { GAME.advance(1 / 20); if (++n % every === 0) frame(); if (S.scene !== 'play') break; } }
function runUntil(t) { for (let k = 0; k < 20000 && S.scene === 'play' && S.world.t < t; k++) { GAME.advance(1 / 20); if (k % 6 === 0) frame(); } }
function hits(pred) { frame(); return S.hits.filter(pred); }
function press(label, opt) {
  frame();
  const re = label instanceof RegExp ? label : null;
  const h = S.hits.filter(h => h.fn && h.label != null && (re ? re.test(h.label) : h.label === label))[opt && opt.last ? 'pop' : 'shift']();
  if (!h) { if (opt && opt.soft) return false; throw new Error('버튼 없음: ' + label + ' (장면 ' + S.scene + ')'); }
  GAME.click(h.x + h.w / 2, h.y + h.h / 2); frame(); return true;
}
function dragStaff(kind, task) {
  if (MOBL) S.tab = 'staff';
  frame();
  const s = S.world.me.staff.find(o => o.kind === kind);
  const all = S.hits.filter(h => h.staff === s);
  const h = all[0];
  const ox = h.x + h.w / 2, oy = h.y + h.h / 2;
  const r = GAME.taskRect(task);
  GAME.down(ox, oy); GAME.move(ox + 30, oy - 30); frame(); GAME.move(r.x + r.w / 2, r.y + r.h / 2); frame(); GAME.up(r.x + r.w / 2, r.y + r.h / 2);
  if (s.task !== task) throw new Error('끌어 놓기 실패: ' + kind + '→' + task + ' (지금 ' + s.task + ')');
}
function playDay(opts) {
  opts = opts || {};
  const me = S.world.me;
  for (let k = 0; k < 4000 && S.scene === 'play'; k++) {
    run(0.5);
    const a = me.alert();
    if (a && a.type === 'check' && !a.by) press('검수 보내기', { soft: true });
    if (a && a.type === 'expire') press(opts.waste ? '남으면 폐기' : '마감 할인 30%', { soft: true });
    if (opts.at && S.world.t >= opts.at.t && !opts.at.done) { opts.at.done = true; opts.at.fn(); }
  }
  if (S.scene !== 'dayEnd') throw new Error('하루가 안 끝남: ' + S.scene);
}

shot('01_start.png');
press('오피스');
press('경력');
if (S.area !== 'office') throw new Error('상권 고르기 안 됨');
press('주거지');
press('새로 시작');
if (S.scene !== 'play') throw new Error('시작 안 됨');
const W = () => S.world, me = () => S.world.me;
GAME.key('2');
// 1주 1일: 발주서 열어 보고, 알바 휴식 → 다시 진열
runUntil(8 * 60 + 30);
shot('02_day1_morning.png');
GAME.key('o');
if (S.scene !== 'order') throw new Error('발주서 안 열림');
const arr0 = me().orderDay();
const orderable0 = SD.P.filter((p, i) => me().orderable(i, arr0)).length;
const plusN = hits(h => h.label === '+').length;
if (plusN !== (MOBL ? SD.BY_CAT[S.ocat].filter(p => me().orderable(p.idx, arr0)).length : orderable0)) throw new Error('발주서에 시킬 수 없는 품목이 보임: ' + plusN + ' / ' + orderable0);
press('+'); press('+');
shot('03_order_day1.png');
GAME.key('Escape');
runUntil(14 * 60);
dragStaff('alba', 'rest');
run(1);
shot('04_rest.png');
dragStaff('alba', 'shelve');
playDay();
shot('05_dayend_1.png');
// 1주차 끝까지
for (let d = 1; d < 7; d++) { GAME.key('Enter'); playDay(); }
if (!W().weekEnd()) throw new Error('주 끝 아님');
GAME.key('Enter');
if (S.scene !== 'week') throw new Error('주간 결산 아님: ' + S.scene);
shot('06_week1.png');
GAME.key('Enter');
if (S.scene !== 'week') throw new Error('보상 안 고르고 넘어감');
if (MOBL) { frame(); const r = S.hits.filter(h => h.fn && h.y > 50 && h.y < 250 && h.x > 480)[0]; GAME.click(r.x + 5, r.y + 5); }
else press('고르기');
if (!Object.keys(W().rewardTaken || {}).length) throw new Error('보상 안 골라짐');
shot('07_week1_reward.png');
GAME.key('Enter');
if (S.scene !== 'play' || W().day !== 7) throw new Error('2주차 시작 안 됨');
// 2주차: 상태 줄·행사만 발주서·행사 대비·둘러보기·조사원·심야 영업 공사
runUntil(9 * 60);
shot('08_week2_morning.png');
if (MOBL) S.tab = 'week';
press(/^둘러보기/);
if (!me().helper('look')) throw new Error('둘러보기 안 보냄');
press(/^조사원/);
if (!S.intel || S.intel.type !== 'spy') throw new Error('조사원 보고 없음');
if (MOBL) S.tab = 'invest';
const builds = hits(h => h.label === '짓기');
GAME.click(builds[builds.length - 1].x + 5, builds[builds.length - 1].y + 5);
if (!me().build || me().build.key !== 'night') throw new Error('심야 영업 공사 안 시작');
run(1);
if (MOBL) S.tab = 'order';
shot('09_week2_panels.png');
GAME.key('o');
press(MOBL ? '행사만' : '행사만');
if (!S.promoOnly) throw new Error('행사만 토글 안 됨');
press('행사 대비');
shot('10_order_promo.png');
GAME.key('Escape');
let lookShot = false;
playDay({ at: { t: 14 * 60, fn: () => { if (MOBL) S.tab = 'week'; shot('11_week2_afternoon.png'); lookShot = true; } } });
shot('12_dayend_w2d1.png');
// 2주차 나머지: 하루는 빈 매대 실사
let counted = false;
for (let d = 8; d < 14; d++) {
  GAME.key('Enter');
  playDay({ waste: d % 2 === 0, at: { t: 15 * 60, fn: () => {
    if (counted) return;
    const g = SD.P.findIndex((p, i) => me().inv[i].ledger > 0 && me().shelfAlive(i) === 0);
    if (g < 0) return;
    frame(); const h = S.hits.find(h => h.slot === g); if (!h) return;
    GAME.click(h.x + h.w / 2, h.y + h.h / 2); counted = me().countingCats().length > 0;
  } } });
}
GAME.key('Enter'); if (S.scene !== 'week') throw new Error('2주 결산 아님');
if (!MOBL) press('고르기');
if (MOBL) { const r = hits(h => h.fn && h.y > 50 && h.y < 250 && h.x > 480)[0]; if (r) GAME.click(r.x + 5, r.y + 5); }
shot('13_week2.png');
// 이어 하기: 저장 → 새로 불러오기
const savedDay = W().day;
GAME.key('Enter');
playDay();
const save = store['storeduel.save.v3'];
if (!save) throw new Error('저장 안 됨');
S.scene = 'start'; S.saved = save;
shot('14_start_continue.png');
press(/^이어 하기/);
if (W().day !== savedDay + 2 || S.scene !== 'play') throw new Error('이어 하기 날짜 틀림: ' + W().day);
playDay();
// 3·4주차
while (!(W().weekEnd() && W().week() === 3)) { GAME.key('Enter'); if (S.scene === 'week') { if (MOBL) { const r = hits(h => h.fn && h.y > 50 && h.y < 250 && h.x > 480)[0]; GAME.click(r.x + 5, r.y + 5); } else press('고르기'); GAME.key('Enter'); } playDay(); if (W().day === 23) shot('15_week4_dayend.png'); }
GAME.key('Enter');
shot('16_week4.png');
press('여기서 마치기');
if (S.scene !== 'result') throw new Error('결과 화면 아님: ' + S.scene);
press('결과 복사');
shot('17_result.png');
console.log('공유 문구:\n' + global.__copied);
const r = S.resultCache.r, m = me();
const sum = k => m.stats.reduce((a, s) => a + (s[k] || 0), 0);
console.log('주', r.weeks, '실사로 찾음', sum('found'), '검수로 잡음', sum('caught'), '마감 할인 판매', sum('discUnits'), '폐기', sum('wasteUnits'), '심야', m.night, '단골 실망', sum('fanMiss'));
console.log('미션', JSON.stringify(Object.values(W().missionLog).map(x => x.p.ok)));
console.log('순이익 우리', r.me, '길 건너', r.ai, errors.length ? '오류 ' + errors.length : '오류 없음');
