// 화면까지 포함한 한 판 자동 테스트 + 스크린샷.
// 브라우저 없이 node-canvas로 같은 그리기 코드를 돌림.
// 쓰는 법: npm i canvas (아무 폴더) 후  NODE_PATH=<그 폴더>/node_modules node game/tools/play_test.js [출력 폴더] [시드]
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
const cv = createCanvas(1600, 900);
GAME.boot(cv, { headless: true, seed });
const S = GAME.state;
function frame() { try { GAME.render(); } catch (e) { errors.push(e.stack); throw e; } }
function shot(name) { frame(); fs.writeFileSync(path.join(out, name), cv.toBuffer('image/png')); console.log('shot', name); }
function run(sec) { for (let t = 0; t < sec; t += 1 / 30) { GAME.advance(1 / 30); if (Math.round(t * 30) % 3 === 0) frame(); if (S.scene !== 'play') break; } }
function dragStaff(kind, task) {
  frame();
  const s = S.world.me.staff.find(o => o.kind === kind);
  const ox = GAME.tx(s.x), oy = GAME.ty(s.y) - 28;
  const r = GAME.taskRect(task || 'idle');
  GAME.down(ox, oy); GAME.move(ox + 40, oy - 40); frame(); GAME.move(r.x + r.w / 2, r.y + r.h / 2); frame(); GAME.up(r.x + r.w / 2, r.y + r.h / 2);
  if (s.task !== task) throw new Error('끌어 놓기 실패: ' + kind + '→' + task + ' (지금 ' + s.task + ')');
}
function clickHit(pred) { frame(); const h = S.hits.find(pred); if (!h) throw new Error('누를 곳 없음'); GAME.click(h.x + h.w / 2, h.y + h.h / 2); frame(); }

function alertBtns() { frame(); return S.hits.filter(h => h.fn && h.y >= 84 && h.y + h.h <= 132 && h.x > 700).sort((a, b) => a.x - b.x); }
function pressAlert(k) { const b = alertBtns()[k]; if (!b) throw new Error('알림 버튼 없음'); GAME.click(b.x + b.w / 2, b.y + b.h / 2); frame(); }

shot('1_start.png');
GAME.key('Enter');
if (S.scene !== 'play') throw new Error('시작 안 됨');
// 첫날: 빈 매대(장부만 있는 칸)를 누르면 직원이 가서 그 줄을 셈
const me = S.world.me;
const ghost = SD.P.findIndex((p, i) => me.inv[i].ledger > 0 && me.shelfAlive(i) === 0);
clickHit(h => h.slot === ghost);
if (me.countingCats()[0] !== SD.P[ghost].category) throw new Error('실사 안 보냄');
GAME.move(GAME.tx(SD.P[ghost].slot.x + SD.P[ghost].slot.w / 2), GAME.ty(SD.P[ghost].slot.y1) - 30);
let shotFound = false;
for (let k = 0; k < 400 && S.scene === 'play'; k++) {
  run(0.25);
  if (!shotFound && S.popups.length) { run(0.3); GAME.move(-10, -10); shot('2_found.png'); shotFound = true; }
  if (S.world.t > 560) break;
}
if (!shotFound) throw new Error('실사로 못 찾음');
// 발주서: 내일 예보 보고 우산·컵라면 늘리기
GAME.key('o');
if (S.scene !== 'order') throw new Error('발주서 안 열림');
for (let k = 0; k < 3; k++) clickHit(h => h.fn && h.w === 60 && h.x > 800 && h.y < 300);
shot('3_order.png');
GAME.key('Escape');
// 오후 한가할 때 알바 휴식 → 다시 진열
for (let k = 0; k < 2000 && S.scene === 'play' && S.world.t < 14 * 60; k++) run(0.5);
dragStaff('alba', 'rest');
run(6);
GAME.move(-10, -10);
shot('4_rest.png');
dragStaff('alba', 'shelve');
// 저녁 7시: 유통기한 알림 → 마감 할인
for (let k = 0; k < 2000 && S.scene === 'play' && !(me.alert() && me.alert().type === 'expire'); k++) run(0.5);
if (!me.alert() || me.alert().type !== 'expire') throw new Error('유통기한 알림 안 뜸');
shot('5_expire_alert.png');
pressAlert(0);
if (me.discChoice[S.world.day] !== 'yes') throw new Error('마감 할인 안 됨');
// 하루 끝까지
for (let k = 0; k < 2000 && S.scene === 'play'; k++) run(1);
if (S.scene !== 'dayEnd') throw new Error('하루가 안 끝남: ' + S.scene);
shot('6_dayend.png');
// 남은 날: 입고 알림에서 검수 보내기, 저녁엔 할인/폐기 번갈아
for (let d = 1; d < 5; d++) {
  GAME.key('Enter');
  run(0.3);
  const a0 = me.alert();
  if (a0 && a0.type === 'check' && !a0.by) {
    if (d === 1) shot('7_check_alert.png');
    pressAlert(0);
    if (!me.helper('check')) throw new Error('검수 안 보냄');
  }
  for (let k = 0; k < 3000 && S.scene === 'play'; k++) {
    run(0.5);
    const a = me.alert();
    if (a && a.type === 'expire') pressAlert(d % 2 ? 0 : 1);
    if (d === 2 && S.world.t > 13 * 60 && S.world.t < 13 * 60 + 10) { GAME.move(GAME.tx(12), GAME.ty(6)); shot('8_day3.png'); }
  }
}
if (S.scene !== 'result') throw new Error('결과 화면 아님: ' + S.scene);
clickHit(h => h.fn && h.w === 210 && h.x < 600);
shot('9_result.png');
console.log('공유 문구:\n' + global.__copied);
const r = S.resultCache.r;
const sum = k => me.stats.reduce((a, s) => a + (s[k] || 0), 0);
console.log('실사로 찾음', sum('found'), '검수로 잡음', sum('caught'), '마감 할인 판매', sum('discUnits'), '폐기', sum('wasteUnits'));
console.log('순이익 나', r.me, 'AI', r.ai, errors.length ? '오류 ' + errors.length : '오류 없음');
