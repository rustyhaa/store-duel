// 휴대폰 가로 배치(960×440) 한 판 자동 테스트 + 스크린샷. 손가락 흉내(누르기·끌기)로만 조작.
// 브라우저 없이 node-canvas로 같은 그리기 코드를 돌림.
// 쓰는 법: npm i canvas (아무 폴더) 후  NODE_PATH=<그 폴더>/node_modules node game/tools/mob_test.js [출력 폴더] [시드]
const fs = require('fs'), vm = require('vm'), path = require('path');
const { createCanvas, registerFont } = require('canvas');
const root = path.join(__dirname, '..', '..');
const out = process.argv[2] || path.join(__dirname, '..', 'shots');
const seed = process.argv[3] || '2026-12-16';
fs.mkdirSync(out, { recursive: true });
registerFont(path.join(root, 'assets/fonts/Pretendard-Regular.otf'), { family: 'Pretendard' });
registerFont(path.join(root, 'assets/fonts/Pretendard-Bold.otf'), { family: 'Pretendard', weight: 'bold' });

// 브라우저 흉내
const store = {};
global.window = global; global.devicePixelRatio = 1;
global.document = { createElement: () => createCanvas(1, 1) };
global.localStorage = { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); } };
Object.defineProperty(global, 'navigator', { value: { clipboard: { writeText: t => { global.__copied = t; } } }, configurable: true, writable: true });
global.location = { search: '' };
const errors = [];
const exportG = '\n;this.SD_DATA=typeof SD_DATA!=="undefined"?SD_DATA:this.SD_DATA;this.SD=typeof SD!=="undefined"?SD:this.SD;this.SPR=typeof SPR!=="undefined"?SPR:this.SPR;this.GAME=typeof GAME!=="undefined"?GAME:this.GAME;';
if (process.env.BUILT) {   // 만든 index.html 안의 스크립트를 그대로 돌림
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const code = html.split('<script>')[1].split('</script>')[0];
  vm.runInThisContext(code + exportG, { filename: 'index.html' });
  console.log('index.html 스크립트로 테스트');
} else for (const f of ['data.js', 'engine.js', 'sprites.js', 'ui.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'src', f), 'utf8') + '\n;this.SD_DATA=typeof SD_DATA!=="undefined"?SD_DATA:this.SD_DATA;this.SD=typeof SD!=="undefined"?SD:this.SD;this.SPR=typeof SPR!=="undefined"?SPR:this.SPR;this.GAME=typeof GAME!=="undefined"?GAME:this.GAME;', { filename: f });
}

const PX = 2;
const cv = createCanvas(960 * PX, 440 * PX);
GAME.boot(cv, { headless: true, seed, layout: 'mobile', px: PX });
const S = GAME.state;
if (!GAME.mode().mob) throw new Error('휴대폰 배치가 아님');
function frame() { try { GAME.render(); } catch (e) { errors.push(e.stack); throw e; } }
function shot(name) { frame(); fs.writeFileSync(path.join(out, name), cv.toBuffer('image/png')); console.log('shot', name); }
function run(sec) { for (let t = 0; t < sec; t += 1 / 30) { GAME.advance(1 / 30); if (Math.round(t * 30) % 3 === 0) frame(); if (S.scene !== 'play') break; } }
// 손가락: 누르기, 끌기(여러 번 나눠 움직임)
function tap(x, y) { GAME.down(x, y); GAME.up(x, y); frame(); }
function tapHit(pred, what) { frame(); const h = S.hits.find(pred); if (!h) throw new Error('누를 곳 없음: ' + what); if (h.w < 44 / 0.88 - 8 && !h.slot && !h.staff) console.log('  작은 버튼?', what, Math.round(h.w), Math.round(h.h)); tap(h.x + h.w / 2, h.y + h.h / 2); return h; }
function swipe(x0, y0, x1, y1) { GAME.down(x0, y0); for (let k = 1; k <= 8; k++) { GAME.move(x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8); if (k % 3 === 0) frame(); } GAME.up(x1, y1); frame(); }
function staffPt(s) { return GAME.storePt(s.x, s.y - 0.55); }
function dragStaff(kind, task) {
  frame();
  if (S.tab !== 'staff') tapHit(h => h.fn && h.y < 120 && h.x > 570 && h.x < 680, '직원 탭');
  const s = S.world.me.staff.find(o => o.kind === kind);
  const p = staffPt(s), r = GAME.taskRect(task || 'idle');
  swipe(p.x, p.y, r.x + r.w / 2, r.y + r.h / 2);
  if (s.task !== task) throw new Error('끌어 놓기 실패: ' + kind + '→' + task + ' (지금 ' + s.task + ')');
}
function alertBtns() { frame(); return S.hits.filter(h => h.fn && h.y >= 346 && h.y + h.h <= 402 && h.x > 250).sort((a, b) => a.x - b.x); }
function pressAlert(k) { const b = alertBtns()[k]; if (!b) throw new Error('알림 버튼 없음'); if (b.h < 40) console.log('  작은 알림 버튼', Math.round(b.w), Math.round(b.h)); tap(b.x + b.w / 2, b.y + b.h / 2); }
const tabX = { staff: 0, score: 1, order: 2, invest: 3 };
function tab(name) { tapHit(h => h.fn && h.y > 60 && h.y < 80 && h.x > 576 + tabX[name] * 90 && h.x < 576 + (tabX[name] + 1) * 92, name + ' 탭'); if (S.tab !== name) throw new Error('탭 안 바뀜 ' + name); }

shot('m1_start.png');
tapHit(h => h.fn && h.w > 300 && h.y >= 290, '시작');
if (S.scene !== 'play') throw new Error('시작 안 됨');
run(1.5);
// 1) 빈 매대(장부만 있는 칸) 누르기 → 직원이 가서 셈
const me = S.world.me;
let ghost = SD.P.findIndex((p, i) => me.inv[i].ledger > 0 && me.shelfAlive(i) === 0);
if (ghost < 0) ghost = 0;
tapHit(h => h.slot === ghost, '빈 매대');
if (me.countingCats()[0] !== SD.P[ghost].category) throw new Error('실사 안 보냄');
console.log('매대 누르기:', SD.P[ghost].name, '→ 직원이 세러 감 OK');
shot('m2_tap_shelf.png');
// 3) 직원 눌러서 고르고 칸 누르기
run(1);
const mgr = me.staff.find(o => o.kind === 'manager');
const mp = staffPt(mgr); tap(mp.x, mp.y);
if (S.sel !== mgr) throw new Error('직원 누르기 실패');
shot('m3_selected.png');
tapHit(h => h.isTask && h.task === 'counter', '계산 칸');
if (mgr.task !== 'counter') throw new Error('눌러서 배치 실패');
console.log('눌러서 고르기 → 칸 누르기 OK');
// 4) 일시정지
tapHit(h => h.fn && h.y < 60 && h.x > 300 && h.x < 356, '일시정지');
if (S.speed !== 0) throw new Error('일시정지 안 됨');
shot('m4_paused.png');
tapHit(h => h.fn && h.y < 60 && h.x > 358 && h.x < 414, '1x');
// 5) 탭들
let found = false;
for (let k = 0; k < 400 && S.scene === 'play' && S.world.t < 540; k++) { run(0.25); if (!found && S.popups.length) { found = true; run(0.4); shot('m5_found.png'); } }
tab('score'); shot('m6_score.png');
tab('invest'); shot('m7_invest.png');
tab('order'); shot('m8_ordertab.png');
// 6) 발주서
tapHit(h => h.fn && h.w > 300 && h.y > 300 && h.y < 400, '발주서 열기');
if (S.scene !== 'order') throw new Error('발주서 안 열림');
const arr = S.orderArr, ci = S.ocat;
const first = SD.BY_CAT[ci][0].idx, q0 = me.orderQty(first, arr);
for (let k = 0; k < 3; k++) tapHit(h => h.fn && h.x > 750 && h.x < 820 && h.y > 140 && h.y < 200, '+');
if (me.orderQty(first, arr) !== q0 + 3) throw new Error('발주 + 안 됨 ' + q0 + '→' + me.orderQty(first, arr));
console.log('발주서 +3:', SD.P[first].name, q0, '→', me.orderQty(first, arr));
shot('m9_order.png');
tapHit(h => h.fn && h.x > 160 && h.x < 300 && h.y > 130 && h.y < 190 && h.w === 140, '카테고리');
if (S.ocat === ci) throw new Error('카테고리 안 바뀜');
tapHit(h => h.fn && h.x > 700 && h.x < 760 && h.y < 120 && h.w === 100, '줄 +20%');
shot('m10_order_cat.png');
tapHit(h => h.fn && h.x > 770 && h.y < 70, '닫기');
if (S.scene !== 'play') throw new Error('발주서 안 닫힘');
// 7) 오후 휴식 → 진열, 저녁 유통기한 알림 → 마감 할인
for (let k = 0; k < 3000 && S.scene === 'play' && S.world.t < 14 * 60; k++) { run(0.5); if (S.world.t > 690 && S.world.t < 693) shot('m11_midday.png'); }
dragStaff('alba', 'rest');
run(5); shot('m11b_rest.png');
dragStaff('alba', 'shelve');
for (let k = 0; k < 3000 && S.scene === 'play' && !(me.alert() && me.alert().type === 'expire'); k++) run(0.5);
if (!me.alert() || me.alert().type !== 'expire') throw new Error('유통기한 알림 안 뜸');
shot('m11c_expire.png');
pressAlert(0);
if (me.discChoice[S.world.day] !== 'yes') throw new Error('마감 할인 안 됨');
for (let k = 0; k < 3000 && S.scene === 'play'; k++) run(0.5);
if (S.scene !== 'dayEnd') throw new Error('하루가 안 끝남: ' + S.scene);
shot('m12_dayend.png');
for (let d = 1; d < 5; d++) {
  tapHit(h => h.fn && h.w === 320, '다음 날');
  if (S.scene !== 'play') throw new Error('다음 날 안 됨');
  run(0.5);
  const a0 = me.alert();
  if (a0 && a0.type === 'check' && !a0.by) {
    if (d === 1) shot('m12b_check.png');
    pressAlert(0);
    if (!me.helper('check')) throw new Error('검수 안 보냄');
  }
  for (let k = 0; k < 3000 && S.scene === 'play'; k++) {
    run(0.5);
    const a = me.alert();
    if (a && a.type === 'expire') pressAlert(d % 2 ? 0 : 1);
  }
}
if (S.scene !== 'result') throw new Error('결과 화면 아님: ' + S.scene);
tapHit(h => h.fn && h.w === 206 && h.x < 100, '결과 복사');
shot('m13_result.png');
tapHit(h => h.fn && h.w === 120 && h.x > 590, '그래프');
shot('m14_graph.png');
// 8) 세로로 들었을 때
const cv2 = createCanvas(440 * PX, 800 * PX);
GAME.boot(cv2, { headless: true, seed, layout: 'mobile', portrait: true, px: PX });
GAME.render(); fs.writeFileSync(path.join(out, 'm15_portrait.png'), cv2.toBuffer('image/png')); console.log('shot m15_portrait.png');
const t0 = S.world.t; S.scene = 'play'; GAME.advance(1); if (S.world.t !== t0) throw new Error('세로인데 시간이 감');
console.log('공유 문구:\n' + global.__copied);
const r = S.resultCache.r;
console.log('순이익 나', r.me, 'AI', r.ai, errors.length ? '오류 ' + errors.length : '오류 없음');
