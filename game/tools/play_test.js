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

shot('1_start.png');
GAME.key('Enter');
if (S.scene !== 'play') throw new Error('시작 안 됨');
// 첫날: 알바를 실사에, 빈 매대(장부만 있는 칸)를 눌러 그 줄부터
dragStaff('alba', 'count');
const me = S.world.me;
const ghost = SD.P.findIndex((p, i) => me.inv[i].ledger > 0 && me.shelfAlive(i) === 0);
clickHit(h => h.slot === ghost);
if (me.countPriority !== SD.P[ghost].category) throw new Error('실사 우선 안 바뀜');
GAME.move(GAME.tx(SD.P[ghost].slot.x + 0.5), GAME.ty(SD.P[ghost].slot.y + 0.5));
let shotFound = false;
for (let k = 0; k < 400 && S.scene === 'play'; k++) {
  run(0.25);
  if (!shotFound && S.popups.length) { run(0.3); GAME.move(-10, -10); shot('2_found.png'); shotFound = true; }
  if (S.world.t > 560) break;
}
// 발주서: 내일 예보 보고 우산·컵라면 늘리기
GAME.key('o');
if (S.scene !== 'order') throw new Error('발주서 안 열림');
const arr = S.orderArr;
for (let k = 0; k < 3; k++) clickHit(h => h.fn && h.w === 60 && h.x > 800 && h.y < 300);
shot('3_order.png');
GAME.key('Escape');
// 계산대 도우러 → 다시 진열
dragStaff('alba', 'shelve');
run(30);
shot('4_midday.png');
// 하루 끝까지
for (let k = 0; k < 2000 && S.scene === 'play'; k++) run(1);
if (S.scene !== 'dayEnd') throw new Error('하루가 안 끝남: ' + S.scene);
shot('5_dayend.png');
// 남은 날: 아침 검수 → 폐기 → 진열
for (let d = 1; d < 5; d++) {
  GAME.key('Enter');
  dragStaff('alba', 'check');
  for (let k = 0; k < 3000 && S.scene === 'play'; k++) {
    run(0.5);
    const a = me.staff.find(s => s.kind === 'alba');
    if (a.task === 'check' && a.doneSaid === S.world.day) dragStaff('alba', 'waste');
    else if (a.task === 'waste' && a.doneWaste === S.world.day) dragStaff('alba', 'shelve');
    if (d === 2 && S.world.t > 13 * 60 && S.world.t < 13 * 60 + 10) { GAME.move(GAME.tx(12), GAME.ty(6)); shot('6_day3.png'); }
  }
}
if (S.scene !== 'result') throw new Error('결과 화면 아님: ' + S.scene);
clickHit(h => h.fn && h.w === 210 && h.x < 600);
shot('7_result.png');
console.log('공유 문구:\n' + global.__copied);
const r = S.resultCache.r;
console.log('순이익 나', r.me, 'AI', r.ai, errors.length ? '오류 ' + errors.length : '오류 없음');
