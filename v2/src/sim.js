// ===== STORE DUEL v2 규칙 엔진 =====
// 화면·소리 없음. 브라우저와 node 봇(tools/bots.mjs)이 같은 코드를 씀.
// 좌표: x 오른쪽, z 아래(문 쪽). 매장 안은 x -7~7, z -4.5~4.5.

export const PACK = 5;            // 발주·진열 단위: 1묶음 = 5개. 화면 손님 한 명 = 실제 손님 5명 몫
export const DAYS = 5;
export const OPEN = 7 * 60, CLOSE = 22 * 60, PREP = 6 * 60;
export const SEC_PER_HOUR = 4.6;  // 문 연 15시간 = 69초
export const CAP = 12;            // 냉장·냉동 매대 한 칸. 창고가 없어 매대가 끝이고, 넘치면 버림
export const FACE = 6;            // 상온 매대 한 칸. 나머지는 창고에 두고 낮에 채움
export const ROOM = 12;           // 상온 창고 자리(묶음)
export const PROMO = 2.4;         // 1+1 상품은 평소의 이만큼 찾음(두 개씩 집어 가고, 보고 들르는 손님이 조금 있음). 덤 값은 본부가 냄
export const PATIENCE = 8;        // 계산 줄에서 기다려 주는 시간(초)
export const ASK = 4.5, BROWSE = 0.3; // 말을 걸어 주길 기다리는 시간(초)과, 살 걸 다 사고 더 둘러보는 손님 비율
export const FRY_T = 20 * 60;
export const AUTO_GAP = 1.5;      // 오토 점장이 다음 일을 떠올리는 시간(초)
export const LEFT = 0.5;           // 닷새째 문 닫고 남은 물건은 원가의 반값에 넘김. 안 그러면 오래 가는 상품을 끝없이 쌓는 게 늘 이득
export const RENT = 50000, POWER = 30000, ROYALTY = 0.3;   // 근거: docs/rules.md (임대료 월 150만, 전기 월 95만, 본부 몫 30%)
export const DISC_T = 20 * 60, DISC = 0.3, DISC_MIN = 3;   // 할인은 20시부터, 매대에 3묶음 이상 남은 것만 권함(그보다 적으면 정가로 팔리는 게 나음)

export const gain = p => (p.price - p.cost) * PACK * (1 - ROYALTY);   // 1묶음 팔면 남는 돈(본부 몫을 뺀 것)

// life: 1 = 들어온 날 밤에 끝, null = 오래감. cold: 냉장·냉동(창고 없이 바로 매대로). group: 없을 때 대신 집는 묶음
export const P = [
  { id: 'cola',   name: '탄산음료',   price: 2000, cost: 1050, life: null, group: 'drink' },
  { id: 'coffee', name: '캔커피',     price: 1500, cost: 750,  life: null, group: 'drink' },
  { id: 'beer',   name: '맥주',       price: 3000, cost: 1900, life: null, group: 'beer' },
  { id: 'milk',   name: '우유',       price: 1800, cost: 1150, life: 3,    group: 'milk', cold: true },
  { id: 'bento',  name: '도시락',     price: 5500, cost: 3600, life: 1,    group: 'meal', cold: true },
  { id: 'rice',   name: '삼각김밥',   price: 1400, cost: 850,  life: 1,    group: 'meal', cold: true },
  { id: 'sand',   name: '샌드위치',   price: 3200, cost: 2050, life: 1,    group: 'meal', cold: true },
  { id: 'ramen',  name: '컵라면',     price: 1500, cost: 850,  life: null, group: 'ramen' },
  { id: 'snack',  name: '과자',       price: 1800, cost: 1100, life: null, group: 'snack' },
  { id: 'ice',    name: '아이스크림', price: 1500, cost: 800,  life: null, group: 'ice', cold: true },
  { id: 'umb',    name: '우산',       price: 7000, cost: 4200, life: null, group: 'umb' }
];
P.forEach((p, i) => { p.i = i; p.cap = p.cold ? CAP : FACE; });
export const IDX = Object.fromEntries(P.map(p => [p.id, p.i]));

export const AREAS = {
  home:   { name: '주거지', line: '퇴근길 저녁이 바빠요. 맥주와 우유가 꾸준해요.', cash: 280000, fans: 0.09,
    base: { cola: 4, coffee: 3, beer: 5, milk: 4, bento: 4, rice: 5, sand: 3, ramen: 4, snack: 4, ice: 3, umb: 0.5 },
    hours: [5, 6, 4, 3, 4, 6, 4, 3, 3, 4, 6, 9, 9, 7, 4] },
  office: { name: '오피스', line: '점심 한 시간에 하루가 걸려요. 도시락과 커피가 승부예요.', cash: 350000, fans: 0.1,
    base: { cola: 4, coffee: 7, beer: 2, milk: 2, bento: 8, rice: 6, sand: 6, ramen: 3, snack: 3, ice: 2, umb: 0.6 },
    hours: [6, 9, 5, 3, 7, 13, 8, 3, 3, 4, 4, 5, 4, 2, 1] },
  campus: { name: '대학가', line: '늦게까지 북적여요. 길 건너 AI도 여기서 제일 세요.', cash: 330000, fans: 0,
    base: { cola: 5, coffee: 4, beer: 6, milk: 3, bento: 6, rice: 7, sand: 4, ramen: 7, snack: 5, ice: 4, umb: 0.6 },
    hours: [2, 4, 4, 4, 6, 8, 6, 4, 4, 4, 5, 7, 8, 9, 8] }
};
export const WEATHER = {
  sun:   { name: '맑음', traffic: 1.0,  m: {} },
  cloud: { name: '흐림', traffic: 1.0,  m: {} },
  rain:  { name: '비',   traffic: 0.95, m: { umb: 9, ramen: 1.8, ice: 0.35, coffee: 1.2, cola: 0.8 } },
  heat:  { name: '폭염', traffic: 1.0,  m: { ice: 2.6, cola: 2.0, beer: 1.3, ramen: 0.4, coffee: 1.1 } },
  cold:  { name: '한파', traffic: 0.95, m: { ramen: 1.9, coffee: 2.0, ice: 0.25, cola: 0.6 } }
};
// 시간대에 따라 찾는 게 다름(아침 커피·김밥, 점심 도시락, 저녁 맥주)
const HOUR_W = {
  coffee: h => h < 10 ? 2.4 : h < 15 ? 1.2 : 0.4, rice: h => h < 10 ? 2 : h < 14 ? 1.2 : 0.7, sand: h => h < 10 ? 1.8 : h < 14 ? 1.3 : 0.5,
  bento: h => h >= 11 && h < 14 ? 2.4 : h >= 17 && h < 20 ? 1.4 : 0.4, beer: h => h >= 18 ? 2.6 : h >= 15 ? 0.8 : 0.15,
  snack: h => h >= 14 ? 1.3 : 0.6, ice: h => h >= 13 ? 1.3 : 0.4, ramen: h => h >= 11 ? 1.1 : 0.6, milk: h => h < 10 ? 1.6 : 0.9
};
const HOUR_WMAX = {};   // 하루 전체로 보면 base가 맞도록 나눠 주는 값

// 가게에 투자. day: 하루 비용(밤마다 쓸지 정함), 아니면 한 번 사는 값. 둘 다 남긴 돈에서 빠짐. 값은 사람 속도의 봇으로 맞춤(README)
// 즉석 코너(투자로 들이는 기계): 계산할 때 곁들여 사 감. rate = 손님이 찾는 비율(동네마다 다름), m = 날씨. 한 번에 5개 몫. 값은 게임용으로 지음
export const HOT_N = 6;            // 치킨은 한 번에 여섯 묶음 튀김
export const EXTRA = {
  coffee2: { name: '원두커피', price: 1500, cost: 500, rate: { home: 0.3, office: 0.65, campus: 0.45 }, m: { cold: 1.3, rain: 1.1 } },
  fry:     { name: '치킨', price: 2500, cost: 1000, rate: { home: 0.75, office: 0.3, campus: 0.7 }, m: { heat: 0.8, rain: 1.15 } }
};
export const UPGRADES = {
  coffee2: { name: '원두커피 기계', price: 90000, big: true, desc: '' },
  fry:   { name: '치킨 튀김기', price: 100000, big: true, desc: '' },
  alba:  { name: '알바', price: 30000, day: true, desc: '계산을 도맡아요' },
  kiosk: { name: '셀프 계산대', price: 20000, day: true, desc: '손님이 직접 계산해요' },
  cctv:  { name: 'CCTV', price: 3000, day: true, desc: '없어지는 물건이 줄어요' },
  cart:  { name: '진열 카트', price: 10000, desc: '세 가지를 싣고 빨리 다녀요' },
  sign:  { name: '간판 교체', price: 15000, desc: '손님이 16%쯤 늘어요' }
};

// ---------- 매장 배치 ----------
// 작은 동네 편의점 구도. 문 바로 옆 구석에 벽과 앞창에 붙인 ㄱ자 계산대, 그 뒤 구석에 창고,
// 안쪽 벽 음료 냉장고, 옆벽 신선식품, 가운데 진열대 두 줄, 앞창에 우산·아이스크림.
// face: 매대가 보는 쪽. s = 앞창(+z), w = 매장 안쪽(-x), n = 뒤쪽(-z)
export const LAYOUT = {
  x0: -0.6, x1: 7, z0: -3.1, z1: 4.5,
  door: { x: 2.35, z: 4.5 },
  bays: {
    coffee: { x: 1.6, z: -2.65, w: 1.4, d: 0.9, kind: 'cooler', face: 's' },
    cola:   { x: 3.0, z: -2.65, w: 1.4, d: 0.9, kind: 'cooler', face: 's' },
    beer:   { x: 4.4, z: -2.65, w: 1.4, d: 0.9, kind: 'cooler', face: 's' },
    milk:   { x: 6.5, z: -2.35, w: 1.35, d: 0.95, kind: 'open', face: 'w' },
    sand:   { x: 6.5, z: -1.0, w: 1.35, d: 0.95, kind: 'open', face: 'w' },
    rice:   { x: 6.5, z: 0.35, w: 1.35, d: 0.95, kind: 'open', face: 'w' },
    bento:  { x: 6.5, z: 1.7, w: 1.35, d: 0.95, kind: 'open', face: 'w' },
    snack:  { x: 3.65, z: -0.55, w: 2.1, d: 0.7, kind: 'gondola', face: 's' },
    ramen:  { x: 3.65, z: 1.45, w: 2.1, d: 0.7, kind: 'gondola', low: true, face: 's' },
    ice:    { x: 5.6, z: 3.85, w: 1.8, d: 0.9, kind: 'chest', face: 'n' },
    umb:    { x: 3.85, z: 4.05, w: 0.7, d: 0.6, kind: 'stand', face: 'n' }
  },
  back: { x0: -0.6, x1: 0.8, z1: -1.3, doorX: [-0.1, 0.8], doorZ: [-2.05, -1.3], spot: { x: 0.25, z: -1.95 } },   // 상온 물건만 두는 작은 창고
  // ㄱ자 계산대: 상판은 손님 쪽(x1)과 안쪽(z0) 두 면뿐이고, 나머지 두 면은 왼쪽 벽과 앞창이 막아 줌. 쪽문(gate)은 벽 쪽 끝
  counter: { x0: -0.6, x1: 1.1, z0: 2.65, z1: 4.46, t: 0.42, gate: [-0.56, -0.06], staff: { x: 0.2, z: 3.6 }, pay: { x: 1.5, z: 3.6 } },
  kiosk: { x: 0.95, z: 1.5, w: 0.4, stand: { x: 1.4, z: 1.5 } },   // 셀프 계산대 자리(투자)
  micro: { x: -0.28, z: 0.95, w: 0.6, d: 1.1, spot: { x: 0.4, z: 1.0 } },   // 커피·전자레인지대(장식)
  queue: { x: 1.9, z: 1.85, dz: -0.8 }            // 줄은 계산대에서 안쪽으로 섬. 문을 막지 않음
};
const FACING = { s: [0, 1, 0], w: [-1, 0, -Math.PI / 2], n: [0, -1, Math.PI] };
for (const p of P) {
  const b = LAYOUT.bays[p.id], [fx, fz, th] = FACING[b.face]; b.fx = fx; b.fz = fz; b.th = th; b.look = th + Math.PI;   // look: 매대를 마주 보는 방향
  const side = b.face === 'w' ? [0, 1] : [1, 0], at = (o, k) => ({ x: b.x + fx * (b.d / 2 + o) + side[0] * k, z: b.z + fz * (b.d / 2 + o) + side[1] * k });
  b.stand = at(0.45, 0); b.work = at(0.42, 0.3); b.side = side;
}

// ---------- 난수 ----------
export function rng(s) {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function wpick(r, w) { let s = 0; for (const x of w) s += x; let v = r() * s; for (let i = 0; i < w.length; i++) { v -= w[i]; if (v <= 0) return i; } return w.length - 1; }

// ---------- 길 찾기 (0.5칸 격자 A* → 직선으로 펴기) ----------
const CELL = 0.5, GX = 28, GZ = 18;
let grid = null;
function buildGrid() {
  const g = new Uint8Array(GX * GZ), L = LAYOUT, R = [];
  for (const k in L.bays) { const b = L.bays[k]; const w = b.face === 'w' ? b.d : b.w, d = b.face === 'w' ? b.w : b.d; R.push([b.x - w / 2, b.z - d / 2, b.x + w / 2, b.z + d / 2]); }
  const C = L.counter; R.push([C.x1 - C.t, C.z0, C.x1, C.z1], [C.gate[1], C.z0, C.x1, C.z0 + C.t]);
  const B = L.back, M = L.micro, K = L.kiosk; R.push([K.x - K.w / 2, K.z - K.w / 2, K.x + K.w / 2, K.z + K.w / 2]);
  R.push([B.x1 - 0.05, L.z0, B.x1 + 0.05, B.doorZ[0]], [B.x1 - 0.05, B.doorZ[1], B.x1 + 0.05, B.z1], [B.x0, B.z1 - 0.05, B.doorX[0], B.z1 + 0.05]);   // 창고 칸막이. 문은 둘: 계산대 쪽, 냉장고 통로 쪽
  R.push([B.x0, L.z0, B.x1, L.z0 + 0.65], [M.x - M.w / 2, M.z - M.d / 2, M.x + M.w / 2, M.z + M.d / 2]);
  for (let j = 0; j < GZ; j++) for (let i = 0; i < GX; i++) {
    const x = -7 + (i + 0.5) * CELL, z = -4.5 + (j + 0.5) * CELL;
    if (x < L.x0 || z < L.z0 || R.some(r => x > r[0] - 0.12 && x < r[2] + 0.12 && z > r[1] - 0.12 && z < r[3] + 0.12)) g[j * GX + i] = 1;
  }
  return g;
}
const gridOf = () => grid || (grid = buildGrid());
const ci = x => Math.max(0, Math.min(GX - 1, Math.floor((x + 7) / CELL))), cj = z => Math.max(0, Math.min(GZ - 1, Math.floor((z + 4.5) / CELL)));
function freeNear(c, g) {
  if (!g[c]) return c;
  const x0 = c % GX, z0 = (c / GX) | 0;
  for (let r = 1; r < 6; r++) { let best = -1, bd = 1e9; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const x = x0 + dx, z = z0 + dz; if (x < 0 || z < 0 || x >= GX || z >= GZ || g[z * GX + x]) continue;
    const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = z * GX + x; } } if (best >= 0) return best; }
  return c;
}
function los(g, a, b) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12);
  for (let k = 1; k < n; k++) { const x = a.x + (b.x - a.x) * k / n, z = a.z + (b.z - a.z) * k / n; if (g[cj(z) * GX + ci(x)]) return false; }
  return true;
}
export function route(a, b) {
  const g = gridOf();
  if (los(g, a, b)) return [{ x: b.x, z: b.z }];
  const s = freeNear(cj(a.z) * GX + ci(a.x), g), e = freeNear(cj(b.z) * GX + ci(b.x), g);
  const dist = new Float32Array(GX * GZ).fill(1e9), from = new Int32Array(GX * GZ).fill(-1), open = [s]; dist[s] = 0;
  const ex = e % GX, ez = (e / GX) | 0, h = c => Math.hypot((c % GX) - ex, ((c / GX) | 0) - ez);
  while (open.length) {
    let bi = 0; for (let k = 1; k < open.length; k++) if (dist[open[k]] + h(open[k]) < dist[open[bi]] + h(open[bi])) bi = k;
    const c = open.splice(bi, 1)[0]; if (c === e) break;
    const cx = c % GX, cz = (c / GX) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= GX || z >= GZ) continue;
      const n = z * GX + x; if (g[n] || (dx && dz && (g[cz * GX + x] || g[z * GX + cx]))) continue;
      const d = dist[c] + (dx && dz ? 1.414 : 1); if (d < dist[n] - 1e-4) { dist[n] = d; from[n] = c; open.push(n); }
    }
  }
  const pts = []; for (let c = e; c >= 0 && c !== s; c = from[c]) pts.unshift({ x: -7 + ((c % GX) + 0.5) * CELL, z: -4.5 + (((c / GX) | 0) + 0.5) * CELL });
  if (pts.length) pts[pts.length - 1] = { x: b.x, z: b.z }; else pts.push({ x: b.x, z: b.z });
  const out = []; let at = a, k = 0;
  while (k < pts.length) { let j = pts.length - 1; while (j > k && !los(g, at, pts[j])) j--; out.push(pts[j]); at = pts[j]; k = j + 1; }
  return out;
}
function step(o, sp, dt) {
  let left = sp * dt;
  while (o.path.length && left > 0) {
    const t = o.path[0], dx = t.x - o.x, dz = t.z - o.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { o.dir = Math.atan2(dx, dz); }
    if (d <= left) { o.x = t.x; o.z = t.z; left -= d; o.path.shift(); }
    else { o.x += dx / d * left; o.z += dz / d * left; left = 0; }
  }
  o.moving = o.path.length > 0;
  return !o.moving;
}
const near = (a, b, r = 0.12) => Math.hypot(a.x - b.x, a.z - b.z) < r;

// ---------- 하루 손님 ----------
function hourWeight(id, h) { const f = HOUR_W[id]; return f ? f(h) : 1; }
for (const id in HOUR_W) HOUR_WMAX[id] = 1;

export class Sim {
  constructor({ area = 'home', seed = 'x', days = DAYS } = {}) {
    this.area = area; this.seed = seed; this.days = days;
    this.day = 0; this.phase = 'night'; this.t = PREP; this.cash = AREAS[area].cash;
    this.up = Object.fromEntries(Object.keys(UPGRADES).map(k => [k, false])); this.own = {};   // up: 내일 쓰는 것, own: 이미 값을 치른 것(카트·간판)
    this.rating = 3.5; this.events = []; this.hist = []; this.nextId = 1;
    this.inv = P.map(() => ({ shelf: [], back: [], ledger: 0, disc: false }));
    this.rivalInv = P.map(() => ({ lots: [], ledger: 0 }));
    this.rivalCash = AREAS[area].cash; this.rivalHist = [];
    this.weather = []; this.forecast = [];
    const r = rng(seed + ':w'), pool = ['sun', 'cloud', 'rain', 'heat', 'cold'], season = r() < 0.5 ? 'heat' : 'cold';
    for (let d = 0; d < days + 1; d++) {
      // 예보: 가장 그럴듯한 날씨와 확률. 실제는 그 확률대로 나옴(현실 예보처럼 적힌 숫자를 믿을 수 있게)
      let w; do { w = d === 0 ? 'sun' : pool[wpick(r, [2, 2, 3, season === 'heat' ? 3 : 0, season === 'cold' ? 3 : 0])]; } while (d > 1 && w === this.forecast[d - 1].w && w !== 'sun');
      const pr = d === 0 ? 1 : [0.7, 0.8, 0.9][Math.floor(r() * 3)];
      this.forecast.push({ w, p: pr });
      this.weather.push(r() < pr ? w : (w === 'rain' ? 'cloud' : w === 'sun' ? 'cloud' : 'sun'));
    }
    // 둘째 날엔 꼭 날씨 품목이 갈리게: 첫 판단의 맛을 일찍 보여 줌
    if (['sun', 'cloud'].includes(this.forecast[1].w)) { this.forecast[1] = { w: 'rain', p: 0.9 }; this.weather[1] = 'rain'; }
    // 1+1 행사: 둘째 날부터 하루 한 상품. 전날 밤 발주서에 알려 줌. 오래 가고 창고를 쓰는 상품만(행사가 빗나가도 버리지 않게)
    { const r = rng(seed + ':p'), c = ['cola', 'coffee', 'beer', 'ramen', 'snack'].map(id => IDX[id]); this.promo = [null]; for (let d = 1; d < days; d++) { let i; do i = c[Math.floor(r() * c.length)]; while (i === this.promo[d - 1]); this.promo.push(i); } }
    // 시작 재고: 오래가는 상품이 절반쯤
    const A = AREAS[area];
    P.forEach((p, i) => { if (p.life == null) { const n = p.id === 'umb' ? 2 : Math.round(A.base[p.id] * 1.1); for (let k = 0; k < n; k++) { (k < p.cap ? this.inv[i].shelf : this.inv[i].back).push(99); this.rivalInv[i].lots.push(99); } this.inv[i].ledger = n; this.rivalInv[i].ledger = n; } });
    this.orders = null; this.sent = null;
    this.newDayStats();
    this.manager = { x: -4.0, z: 0.8, path: [], dir: 0, moving: false, state: 'idle', carry: [], tasks: [], cur: null, timer: 0, idle: 0 };
    this.customers = []; this.queue = []; this.regs = {}; this.mess = []; this.messAt = []; this.hot = 0;
  }
  emit(type, o) { this.events.push(Object.assign({ type, t: this.t }, o)); }
  drain() { const e = this.events; this.events = []; return e; }
  newDayStats() {
    this.st = { sales: 0, cogs: 0, waste: 0, wasteN: 0, buy: 0, cust: 0, lost: 0, lostQueue: 0, lostEmpty: 0, crossIn: 0, happy: 0, served: 0,
      sold: P.map(() => 0), want: P.map(() => 0), miss: P.map(() => 0), missBack: P.map(() => 0), wasteP: P.map(() => 0), hit: P.map(() => 0), hitWon: 0, subWon: P.map(() => 0), leftP: P.map(() => 0), overP: P.map(() => 0), left: 0, spare: 0, lostSum: 0, help: 0, helpWon: 0, extra: { coffee2: 0, fry: 0 }, extraSale: 0, hotMiss: 0, clean: 0, found: [], discN: 0, invest: 0, combo: 0, bestCombo: 0 };
  }

  // ---------- 밤: 발주 ----------
  // 지난 하루를 '평소 판매'로 고쳐 읽음: 물건이 없어 못 판 몫은 더하고, 날씨와 1+1 덕에 튄 몫은 나눠서 뺌. AI도 같은 계산을 씀
  plain(d, k, i, ev) { const w = WEATHER[this.weather[k]]; return (d.sold[i] + d.miss[i]) / ((w.m[P[i].id] || 1) * w.traffic * (ev === i ? PROMO : 1)); }
  usualFrom(hist, p) {   // 최근 사흘(가까운 날을 더 봄)과 동네 평균을 섞음. 하루 우연에 덜 흔들리게
    const n = hist.length, h = hist.slice(-3); let s = AREAS[this.area].base[p.id], w = 1;
    h.forEach((d, k) => { s += (k + 1) * this.plain(d, n - h.length + k, p.i, d.ev); w += k + 1; }); return s / w;
  }
  // 내일 날씨와 내일 1+1은 넣지 않음 — 플레이어가 고칠 자리
  expect(p) { return this.usualFrom(this.hist, p); }
  recommend(p) {
    const e = this.expect(p), have = this.inv[p.i].ledger;
    const target = p.life === 1 ? e : p.life ? e * 1.4 : p.id === 'umb' ? Math.max(1, e) : e * 1.6;
    return Math.max(0, Math.min(p.cold ? p.cap - have : 24, Math.round(target - have)));
  }
  recommendAll() { return this.fitRoom(P.map(p => this.recommend(p))); }
  // 상온 창고: 매대에 다 못 올리는 묶음이 차지하는 자리. 자리보다 많이는 못 시킴
  get room() { return ROOM; }
  stored(q) { return P.reduce((a, p, i) => a + (p.cold ? 0 : Math.max(0, this.inv[i].ledger + q[i] - p.cap)), 0); }
  over(q, i) { const p = P[i]; return p.cold ? Math.max(0, Math.min(q[i], this.inv[i].ledger + q[i] - p.cap)) : 0; }   // 냉장·냉동에서 자리가 없어 버릴 묶음
  fitRoom(q) { while (this.stored(q) > this.room) { let k = -1, m = 0; P.forEach((p, i) => { const o = p.cold || !q[i] ? 0 : this.inv[i].ledger + q[i] - p.cap; if (o > m) { m = o; k = i; } }); if (k < 0) break; q[k]--; } return q; }
  orderCost(q) { return q.reduce((s, n, i) => s + n * P[i].cost * PACK, 0); }
  // 오늘 밤 치를 투자값: 내일 쓸 하루 비용 + 새로 사는 것
  get investCost() { return Object.keys(UPGRADES).reduce((a, k) => a + (this.up[k] && !this.own[k] ? UPGRADES[k].price : 0), 0); }
  get budget() { return this.cash - this.investCost; }
  toggleUp(k) { if (this.phase !== 'night' || this.own[k] || !this.up[k] && this.budget < UPGRADES[k].price) return false; this.up[k] = !this.up[k]; return true; }
  sendOrder(q) {
    const cost = this.orderCost(q); if (this.phase !== 'night' || cost > this.budget || !this.trial && this.stored(q) > Math.max(this.room, this.stored(q.map(() => 0)))) return false;
    this.snap = this.save(); this.prepT = 0;
    this.rec = this.recommendAll(); this.sent = q.slice(); const inv = this.investCost; this.cash -= cost + inv; for (const k in UPGRADES) if (this.up[k] && !UPGRADES[k].day) this.own[k] = true;
    this.newDayStats(); this.st.buy = cost; this.st.spare = this.cash; this.st.invest = inv; this.st.ev = this.promo[this.day];
    // 어제 남은 재고 + 추천대로였다면 있었을 양 → 이걸 넘어 팔린 건 내 판단 덕
    this.baseAvail = P.map((p, i) => this.inv[i].shelf.length + this.inv[i].back.length + Math.min(q[i], this.rec[i]));
    this.orderedMore = P.map((p, i) => q[i] > this.rec[i]);
    q.forEach((n, i) => { const e = P[i].life ? this.day + P[i].life - 1 : 99; const p = P[i], v = this.inv[i]; let put = n;
      // 냉장·냉동은 창고가 없음: 새벽에 바로 매대로 가고, 넘치면 버림
      if (p.cold) { put = Math.max(0, Math.min(n, p.cap - v.shelf.length)); const o = n - put; if (o) { this.st.overP[i] = o; this.st.wasteP[i] += o; this.st.wasteN += o; this.st.waste += o * p.cost * PACK; this.emit('over', { i, n: o }); } }
      for (let k = 0; k < put; k++) (p.cold ? v.shelf : v.back).push(e); v.ledger += put; });
    this.rivalOrder();
    this.phase = 'prep'; this.t = PREP;
    this.makeArrivals();
    const m = this.manager; Object.assign(m, { x: 0.25, z: -0.75, path: [], tasks: [], cur: null, carry: [], state: 'idle', timer: 0, idle: 0 });
    this.customers = []; this.queue = []; this.regs = {};
    this.emit('delivery', { n: q.reduce((a, b) => a + b, 0) });
    return true;
  }
  usual(p, w) { const W = WEATHER[w]; return AREAS[this.area].base[p.id] * (W.m[p.id] || 1) * W.traffic; }
  demand(p, w) { return this.usual(p, w) * (this.promo[this.day] === p.i ? PROMO : 1); }   // 그 날씨에 이 동네에서 하루에 찾는 묶음(평균)
  // 즉석 코너 기계가 하루에 남기는 돈(어림): 그동안 계산한 손님 수로
  extraDay(k) { const E = EXTRA[k], h = this.hist, n = h.length ? h.reduce((a, x) => a + x.served, 0) / h.length : 18; return n * E.rate[this.area] * gain(E) * (k === 'fry' ? 0.65 : 1); }   // 치킨은 튀기는 동안 다른 일을 못 하고 가끔 떨어지는 몫을 뺌(봇으로 잰 비율)
  makeArrivals() {
    this.hot = 0;
    const A = AREAS[this.area], W = WEATHER[this.weather[this.day]], r = rng(this.seed + ':d' + this.day);
    this.arr = [];
    const lam = P.map(p => this.usual(p, this.weather[this.day]));
    const tot = lam.reduce((a, b) => a + b, 0), n = Math.round(tot / 2.45);
    // 손님 수는 시간대 비율대로, 고르는 물건은 하루 수요를 주머니에 담아 시간에 맞게 꺼냄(하루 합계가 예상에서 크게 안 벗어남)
    const bag = lam.map(l => { const v = l * (0.88 + r() * 0.24); return Math.floor(v) + (r() < v % 1 ? 1 : 0); });
    const times = []; for (let k = 0; k < n; k++) { const h = wpick(r, A.hours); times.push(OPEN + (h + r()) * 60 * 0.97); }
    times.sort((a, b) => a - b);
    // 너무 겹치지 않게 간격을 둠: 매장 안 2~4명이 보기 좋음
    for (let k = 1; k < n; k++) times[k] = Math.max(times[k], times[k - 1] + 14);
    let left = bag.reduce((a, b) => a + b, 0);
    times.forEach((t, k) => {
      if (left <= 0) return;
      let take = Math.max(1, Math.round(left / (n - k) + (r() - 0.5) * 1.6)); const want = {}; const h = t / 60;
      while (take > 0 && left > 0) {
        const kinds = Object.keys(want).length, w = bag.map((b, i) => b <= 0 ? 0 : b * hourWeight(P[i].id, h) * (kinds >= 3 && !want[i] ? 0 : 1));
        if (!w.some(x => x > 0)) break; const i = wpick(r, w); want[i] = (want[i] || 0) + 1; bag[i]--; left--; take--;
      }
      if (Object.keys(want).length) this.arr.push({ t: Math.min(t, CLOSE - 25), want: Object.entries(want).map(([i, q]) => ({ i: +i, q })), look: Math.floor(r() * 1000) });
    });
    this.rivalArr = this.arr.map(a => ({ t: a.t + 5, want: a.want.map(w => ({ ...w })) }));
    // AI 가게만 가는 단골. 대학가가 가장 어렵게
    if (A.fans) { const r = rng(this.seed + ':f' + this.day), more = this.rivalArr.filter(() => r() < A.fans).map(a => ({ t: a.t + 9, want: a.want.map(w => ({ ...w })) })); this.rivalArr = this.rivalArr.concat(more).sort((x, y) => x.t - y.t); }
    // 1+1은 우리 가게만: 찾던 손님은 두 배로 집고, 행사를 보고 들르는 손님이 조금 더 있음
    const ev = this.promo[this.day];
    if (ev != null) { const r = rng(this.seed + ':e' + this.day); let more = lam[ev] * (PROMO - 2); this.arr.forEach(a => a.want.forEach(w => { if (w.i === ev) { const q = Math.min(3, w.q * 2); more += w.q * 2 - q; w.q = q; } }));   // 한 사람은 3묶음까지. 넘는 몫은 다른 손님으로
      for (let k = Math.round(more / 2 + (r() - .5) * .5); k > 0; k--) this.arr.push({ t: OPEN + 120 + r() * 11 * 60, want: [{ i: ev, q: 2 }], look: Math.floor(r() * 1000) }); }
    // 평판과 간판: 손님이 늘거나 줄어듦
    const f = (this.rating - 3.5) * 0.09 + (this.up.sign ? 0.16 : 0), extra = Math.round(n * f);
    if (extra > 0) for (let k = 0; k < extra; k++) { const src = this.arr[Math.floor(r() * this.arr.length)]; this.arr.push({ t: Math.min(CLOSE - 30, OPEN + 60 + r() * 13 * 60), want: src.want.slice(0, 2).map(w => ({ i: w.i, q: 1 })), look: Math.floor(r() * 1000) }); }
    else for (let k = 0; k < -extra; k++) this.arr.splice(Math.floor(r() * this.arr.length), 1);
    this.arr.sort((a, b) => a.t - b.t);
    // 바닥에 생기는 얼룩. 비 오는 날은 문 앞에 물기가 더 생김
    { const r = rng(this.seed + ':m' + this.day), wet = this.weather[this.day] === 'rain', at = [[0.45, 0.95], [2.2, 0.45], [5.2, 0.7], [3.6, 0.4], [5.0, 2.7]], n = wet ? 4 : 2 + (r() < .5 ? 1 : 0); this.mess = []; this.messAt = [];
      for (let k = 0; k < n; k++) { const w = wet && k < 3, q = w ? [[2.3, 3.6], [2.9, 3.0], [1.9, 2.9]][k] : at.splice(Math.floor(r() * at.length), 1)[0]; this.messAt.push({ id: k, x: q[0], z: q[1], wet: w, t: OPEN + 60 + (k + r() * .8) * (CLOSE - OPEN - 180) / n }); } }
    // 분실: 셋째 날부터 장부에는 남고 실물만 조용히 사라짐(유령 재고).
    this.shrink = [];
    if (this.day >= 1) {
      const c = ['ramen', 'beer', 'coffee', 'snack', 'cola'].map(id => IDX[id]);
      const i = c[Math.floor(r() * c.length)]; const n = 3 + Math.floor(r() * 2); this.shrink.push({ i, n: this.up.cctv ? 1 : n, rn: n, t: 14 * 60 + r() * 240, rival: true });
    }
  }

  // ---------- 길 건너 AI: 같은 손님, 장부만 믿고 추천대로 발주 ----------
  rivalOrder() {
    const d = this.rivalHist;
    this.rst = { sales: 0, cogs: 0, waste: 0, lost: 0, crossIn: 0, sold: P.map(() => 0), miss: P.map(() => 0), front: P.map(() => 0), job: null, invest: 0, extraSale: 0 };
    // 셋째 밤에는 AI도 이 동네에서 잘 팔리는 기계를 같은 값에 들임
    if (this.day === 2 && !this.rivalMach) { const k = Object.keys(EXTRA).sort((a, b) => EXTRA[b].rate[this.area] * gain(EXTRA[b]) - EXTRA[a].rate[this.area] * gain(EXTRA[a]))[0], v = UPGRADES[k].price; if (this.rivalCash > v + 200000) { this.rivalMach = k; this.rivalCash -= v; this.rst.invest = v; } }
    const q = P.map((p, i) => {
      const e = this.usualFrom(d, p);
      const tgt = p.life === 1 ? e : p.life ? e * 1.4 : p.id === 'umb' ? Math.max(1, e) : e * 1.6, have = this.rivalInv[i].ledger; return Math.max(0, Math.min(p.cold ? p.cap - have : 24, Math.round(tgt - have)));
    });
    // 나와 같은 조건: 가진 돈과 창고 자리 안에서만
    const st = () => P.reduce((a, p, i) => a + (p.cold ? 0 : Math.max(0, this.rivalInv[i].ledger + q[i] - p.cap)), 0);
    while (st() > ROOM) { let k = -1, m = 0; P.forEach((p, i) => { const o = p.cold || !q[i] ? 0 : this.rivalInv[i].ledger + q[i] - p.cap; if (o > m) { m = o; k = i; } }); if (k < 0) break; q[k]--; }
    while (this.orderCost(q) > this.rivalCash && Math.max(...q) > 0) { let k = 0; q.forEach((n, i) => { if (n * P[i].cost > q[k] * P[k].cost) k = i; }); q[k]--; }
    q.forEach((n, i) => { const p = P[i], v = this.rivalInv[i]; for (let k = 0; k < n; k++) v.lots.push(p.life ? this.day + p.life - 1 : 99); v.ledger += n; this.rst.front[i] = Math.min(p.cap, v.lots.length); });
    this.rst.buy = this.orderCost(q); this.rivalCash -= this.rst.buy;
  }
  rivalSell(i) { const v = this.rivalInv[i], p = P[i], f = this.rst.front; if (!v.lots.length || !p.cold && f[i] <= 0) return false; f[i]--; v.lots.sort((a, b) => a - b); v.lots.shift(); v.ledger--; this.rst.sales += p.price * PACK; this.rst.cogs += p.cost * PACK; this.rst.sold[i]++; return true; }
  // AI도 매대가 비어 가면 창고에서 가져다 채움. 한 번에 한 가지, 사람과 비슷하게 50분(실제 4초)쯤
  rivalFill() {
    const R = this.rst; if (R.job && this.t >= R.job.t) { const i = R.job.i; R.front[i] = Math.min(P[i].cap, this.rivalInv[i].lots.length); R.job = null; }
    if (!R.job) { const p = P.filter(p => !p.cold && R.front[p.i] <= 2 && this.rivalInv[p.i].lots.length > Math.max(0, R.front[p.i])).sort((a, b) => R.front[a.i] - R.front[b.i])[0]; if (p) R.job = { i: p.i, t: this.t + 50 }; }
  }
  rivalTick() {
    this.rivalFill();
    while (this.rivalArr.length && this.rivalArr[0].t <= this.t) {
      const a = this.rivalArr.shift(), miss = [];
      a.want.forEach(w => { for (let k = 0; k < w.q; k++) if (!this.rivalSell(w.i)) { this.rst.miss[w.i]++; miss.push(w.i); } });
      if (this.rivalMach && miss.length < a.want.reduce((x, w) => x + w.q, 0)) { const k = this.rivalMach, E = EXTRA[k]; if (rng(this.seed + 'rm' + this.day + a.t)() < E.rate[this.area] * (E.m[this.weather[this.day]] || 1) * (k === 'fry' ? 0.65 : 1)) { this.rst.sales += E.price * PACK; this.rst.cogs += E.cost * PACK; this.rst.extraSale += E.price * PACK; this.rivalCash -= E.cost * PACK; } }
      // AI 가게에서 못 산 손님 일부가 길을 건너옴 → 내 예측이 맞은 날 눈에 보이는 보상
      if (miss.length && this.t < CLOSE - 60) {
        const r = rng(this.seed + this.day + a.t); this.rst.lost++;
        if (r() < 0.6) { const m = {}; miss.forEach(i => { m[i] = 1; }); this.arr.push({ t: this.t + 12, want: Object.keys(m).slice(0, 2).map(i => ({ i: +i, q: 1 })), cross: true, look: Math.floor(r() * 1000) }); this.arr.sort((x, y) => x.t - y.t); }
      }
      this.emit('rival', { miss: miss.length ? miss[0] : null, look: Math.floor(a.t * 7) % 1000 });
    }
  }

  // ---------- 플레이어 조작 ----------
  // 매대 누르기 하나로 상황에 맞는 일을 함: 창고에 있으면 가져다 채우고, 창고도 비었으면 세어 봄(실사)
  // 손님이 들고 있고 아직 계산 안 된 개수. 이만큼은 장부와 실물이 달라도 정상
  held(i) { let n = 0; for (const c of this.customers) { if (c.state === 'gone') continue; const R = Object.values(this.regs).find(r => r && r.c === c); for (let k = R ? R.k : 0; k < c.got.length; k++) if (c.got[k].i === i) n++; } return n; }
  book(i) { return this.inv[i].ledger - this.held(i); }   // 매장에 있어야 할 개수
  shelfAction(i) {
    const v = this.inv[i];
    if (this.manager.carry.some(c => c.i === i) && v.shelf.length < P[i].cap) return 'fill';
    if (v.back.length && v.shelf.length < P[i].cap) return 'fetch';
    if (v.back.length) return 'full';
    return 'count';
  }
  tapShelf(i) {
    if (this.phase !== 'prep' && this.phase !== 'open') return null;
    const m = this.manager, act = this.shelfAction(i), at = m.tasks.findIndex(t => t.i === i);
    if (at >= 0) { m.tasks.splice(at, 1); return 'cancel'; }
    if (m.cur && m.cur.i === i) return 'busy';
    if (act === 'full') return 'full';
    if (m.tasks.length >= 6) return 'max';
    if (m.cur && (m.cur.type === 'counter' || m.cur.type === 'move')) this.stopCur();
    m.tasks.push({ type: 'shelf', i }); return act;
  }
  // 손님 돕기: 찾는 물건이 창고에 있으면 가져오고, 없으면 다가가서 다른 것을 권함
  tapHelp(id) {
    const c = this.customers.find(c => c.id === id), m = this.manager; if (!c || !c.ask || c.ask.on) return null;
    c.ask.on = true; const i = c.ask.i;
    if (c.ask.kind === 'miss' && this.inv[i].back.length) { if (!(m.cur && m.cur.i === i) && !m.tasks.some(t => t.i === i)) { if (m.cur && m.cur.type !== 'shelf') this.stopCur(); m.tasks.unshift({ type: 'shelf', i }); } return 'fetch'; }
    if (m.cur && m.cur.type !== 'shelf') this.stopCur(true); m.tasks.unshift({ type: 'help', id }); return 'help';
  }
  tapFry() { const m = this.manager; if (!this.up.fry || this.hot > 2 || this.phase !== 'prep' && this.phase !== 'open' || this.frying) return null; if (m.cur && (m.cur.type === 'counter' || m.cur.type === 'move')) this.stopCur(); m.tasks.push({ type: 'fry' }); return 'fry'; }
  get frying() { const m = this.manager; return !!(m.cur && m.cur.type === 'fry' || m.tasks.some(t => t.type === 'fry')); }
  get wantFry() { return this.up.fry && this.hot <= 1 && !this.frying && this.t < FRY_T; }   // 더 늦게 튀기면 남겨 버리기 쉬움
  tapClean(id) { const m = this.manager; if (!this.mess.some(q => q.id === id) || m.cur && m.cur.mess === id || m.tasks.some(t => t.mess === id)) return null; if (m.cur && (m.cur.type === 'counter' || m.cur.type === 'move')) this.stopCur(); m.tasks.push({ type: 'clean', mess: id }); return 'clean'; }
  // 권할 상품: 오늘까지 팔 것 → 같은 종류 → 1+1 → 가장 많이 남는 것. 매대에 넉넉한 것만
  suggest(c) {
    const ev = this.promo[this.day], g = c.ask && c.ask.kind === 'miss' ? P[c.ask.i].group : null;
    return P.filter(p => this.inv[p.i].shelf.length >= 2 && p.id !== 'umb' && !c.got.some(x => x.i === p.i) && !c.want.some(x => x.i === p.i) && !(c.ask && c.ask.i === p.i)).map(p => ({ i: p.i, s: gain(p) + (p.group === g ? 9000 : 0) + (p.i === ev ? 3000 : 0) + (this.inv[p.i].shelf.some(e => e <= this.day) ? 5000 : 0) })).sort((a, b) => b.s - a.s)[0];
  }
  // 새벽에는 시간이 멈춰 있고, 문은 점장이 직접 엶
  get toFill() { return P.filter(p => this.inv[p.i].back.length && this.inv[p.i].shelf.length < p.cap).map(p => p.i); }
  open() { if (this.phase !== 'prep') return false; this.t = OPEN; this.phase = 'open'; this.emit('open'); return true; }
  // 오토: 점장이 스스로 채우고, 문 열고, 손님을 돕고, 치킨을 튀기고, 바닥을 치우고, 재고를 세고, 할인도 붙임. 직접 누르는 것보다 느림
  autoStep(dt) {
    if (this.t > DISC_T + 12) for (const i of this.expiring()) if (this.inv[i].shelf.length >= DISC_MIN) this.discount(i);
    const m = this.manager;
    if (this.phase === 'open' && this.wantFry && !this.hot && !m.tasks.length && !this.regs.m && this.queue.length < 3 && (!m.cur || m.cur.type === 'counter')) { this.autoF = (this.autoF || 0) + dt; if (this.autoF > .8) { this.autoF = 0; this.tapFry(); } return; }   // 치킨이 떨어지면 손님 두 명까지는 잠깐 세워 두고 튀김
    if (m.tasks.length || m.cur && (m.cur.type !== 'counter' || this.queue.length || this.regs.m) || !this.up.alba && this.phase === 'open' && (this.queue.length || this.regs.m)) { this.autoT = 0; return; }
    this.autoT = (this.autoT || 0) + dt; if (this.autoT < AUTO_GAP) return; this.autoT = 0;
    const held = m.carry.find(g => this.inv[g.i].shelf.length < P[g.i].cap); if (held) { this.tapShelf(held.i); return; }   // 나르다 멈춘 물건부터
    const w = this.weather[this.day], left = i => this.inv[i].shelf.length / Math.max(.3, this.demand(P[i], w));   // 오늘 찾는 양에 비해 매대가 가장 빈 것부터
    const by = n => this.toFill.filter(i => this.inv[i].shelf.length <= n).sort((a, b) => left(a) - left(b)).slice(0, this.up.cart ? 3 : 1), go = l => { l.forEach(i => this.tapShelf(i)); return l.length; };
    if (this.phase === 'prep') { if (!go(by(99)) && !(this.wantFry && this.tapFry())) this.open(); return; }
    if (this.phase !== 'open' || go(by(1))) return;
    const u = this.customers.find(c => c.ask && !c.ask.on); if (u) this.tapHelp(u.id); else if (this.wantFry) this.tapFry(); else if (!go(by(3))) { const g = P.find(p => !this.inv[p.i].shelf.length && !this.inv[p.i].back.length && this.book(p.i) > 0); if (g) this.tapShelf(g.i); else if (this.mess.length) this.tapClean(this.mess[0].id); }
  }
  tapCounter() { const m = this.manager; if (this.up.alba) return 'alba'; if (m.cur && m.cur.type === 'counter') return 'busy'; this.stopCur(true); m.cur = { type: 'counter' }; m.path = route(m, LAYOUT.counter.staff); return 'counter'; }
  tapFloor(x, z) {
    const m = this.manager; this.stopCur(); m.tasks = []; this.customers.forEach(c => { if (c.ask) c.ask.on = false; });
    const g = gridOf(); x = Math.max(LAYOUT.x0 + .3, Math.min(LAYOUT.x1 - .3, x)); z = Math.max(LAYOUT.z0 + .3, Math.min(LAYOUT.z1 - .3, z));
    const c = freeNear(cj(z) * GX + ci(x), g); const q = g[cj(z) * GX + ci(x)] ? { x: -7 + ((c % GX) + 0.5) * CELL, z: -4.5 + (((c / GX) | 0) + 0.5) * CELL } : { x, z };
    m.cur = { type: 'move' }; m.path = route(m, q); return q;
  }
  stopCur(keep) {
    const m = this.manager; if (!m.cur) return;
    if (m.cur.type === 'shelf' && keep) m.tasks.unshift({ type: 'shelf', i: m.cur.i }); else if (m.cur.type === 'help' || m.cur.type === 'clean' || m.cur.type === 'fry') m.tasks.unshift({ type: m.cur.type, id: m.cur.id, mess: m.cur.mess });
    m.cur = null; m.path = []; m.timer = 0; m.state = 'idle';
  }
  // 20시부터 오늘 끝나는 상품은 품목마다 할인 여부를 고름
  expiring() { if (this.t < DISC_T || this.phase !== 'open') return []; return P.filter(p => p.life && this.inv[p.i].shelf.concat(this.inv[p.i].back).some(e => e <= this.day)).map(p => p.i); }
  discount(i) { const v = this.inv[i]; if (v.disc || !this.expiring().includes(i)) return false; v.disc = true; this.emit('disc', { i }); return true; }

  // ---------- 진행 ----------
  update(sec) {
    if (this.phase !== 'prep' && this.phase !== 'open' && this.phase !== 'closing') return;
    let left = sec; while (left > 0) { const dt = Math.min(0.05, left); this.tick(dt); left -= dt; if (this.phase === 'done') break; }
  }
  tick(dt) {
    if (this.phase === 'prep') { this.prepT = (this.prepT || 0) + dt; if (this.autoOpen && (!this.toFill.length && !this.manager.carry.length || this.prepT > 90)) this.open(); }   // autoOpen: 시험용 자동 점장
    else if (this.phase === 'open') {
      this.t += 60 / SEC_PER_HOUR * dt;
      if (this.t >= CLOSE) { this.t = CLOSE; this.phase = 'closing'; this.emit('close'); }
      this.rivalTick();
      while (this.messAt.length && this.messAt[0].t <= this.t) { const q = this.messAt.shift(); this.mess.push(q); this.emit('mess', { id: q.id, wet: q.wet }); }
      while (this.arr.length && this.arr[0].t <= this.t && this.customers.filter(c => c.inside && c.state !== 'ask').length < 6 && this.customers.filter(c => c.inside).length < 7) this.spawn(this.arr.shift());
      this.shrink = this.shrink.filter(s => {
        if (s.t > this.t) return true;
        const v = this.inv[s.i], n = Math.min(s.n, v.shelf.length); v.shelf.splice(0, n); v.ghost = (v.ghost || 0) + n;
        if (s.rival) { const rv = this.rivalInv[s.i]; rv.lots.splice(0, Math.min(s.rn, rv.lots.length)); }
        if (n) this.emit('shrink', { i: s.i, n });
        return false;
      });
    } else if (this.phase === 'closing') {
      if (!this.customers.some(c => c.inside)) { this.endDay(); return; }
    }
    if (this.autoOn) this.autoStep(dt); this.tickManager(dt); this.tickCustomers(dt); this.tickPay(dt);
  }
  tickManager(dt) {
    const m = this.manager, C = LAYOUT.counter;
    if (!m.cur) {
      if (m.tasks.length) { const t = m.tasks.shift(); m.cur = t.type === 'shelf' ? { type: 'shelf', i: t.i, stage: 'plan' } : { ...t }; if (t.type !== 'shelf' && !this.goTo(m.cur)) { m.cur = null; return; } m.idle = 0; m.timer = 0; }
      else {
        m.idle += dt; m.state = 'idle';
        // 손이 비었는데 계산할 손님이 있으면 알아서 계산대로. 무엇을 채울지는 플레이어 몫
        if (m.idle > 0.7 && !this.up.alba && (this.queue.length && !(this.up.kiosk && !this.regs.k && !this.regs.m) || this.regs.m)) {   // 계산하다 만 손님도 챙김. 안 그러면 문 닫고도 하루가 안 끝남
          m.cur = { type: 'counter' }; m.path = route(m, C.staff); }
        return;
      }
    }
    const arrived = step(m, this.up.cart && m.cur.type === 'shelf' ? 6 : 3.7, dt), c = m.cur;
    if (c.type === 'move') { if (arrived) { m.cur = null; m.idle = 0; } return; }
    if (c.type === 'counter') {
      if (!arrived) return; m.state = 'counter'; m.dir = Math.PI / 2;
      return;
    }
    if (c.type === 'help') {
      const u = this.customers.find(u => u.id === c.id); if (!u || !u.ask) { m.cur = null; m.idle = 0; return; }
      if (!arrived) return; m.state = 'help'; m.dir = Math.atan2(u.x - m.x, u.z - m.z); u.dir = m.dir + Math.PI; m.timer += dt; if (m.timer < .8) return;
      const o = this.suggest(u); m.cur = null; m.timer = 0; m.idle = 0; u.ask = null;
      if (o) { u.want.unshift({ i: o.i, q: 1, rec: true }); u.miss = 0; this.rate(.02); this.emit('helped', { id: u.id, i: o.i }); } this.nextStop(u); return;
    }
    if (c.type === 'fry') { if (!arrived) return; m.state = 'fill'; m.dir = -Math.PI / 2; m.timer += dt; if (m.timer < 0.9) return; m.cur = null; m.timer = 0; m.idle = 0; this.hot += HOT_N; this.emit('fried', {}); return; }
    if (c.type === 'clean') {
      if (!arrived) return; m.state = 'clean'; m.timer += dt; c.prog = Math.min(1, m.timer / 1.1); if (m.timer < 1.1) return;
      const q = this.mess.find(q => q.id === c.mess); this.mess = this.mess.filter(x => x !== q); m.cur = null; m.timer = 0; m.idle = 0; this.st.clean++; this.rate(.04); if (q) this.emit('cleaned', { x: q.x, z: q.z }); return;
    }
    const p = P[c.i], v = this.inv[c.i], bay = LAYOUT.bays[p.id];
    if (c.stage === 'plan') {
      const a = this.shelfAction(c.i);
      if (a === 'full') { m.cur = null; return; }
      c.stage = a === 'fill' ? 'toShelf' : a === 'fetch' ? 'toBack' : 'toCount';
      m.path = route(m, c.stage === 'toBack' ? LAYOUT.back.spot : bay.work); return;
    }
    if (!arrived) return;
    if (c.stage === 'toBack') {
      m.state = 'load'; m.dir = Math.PI; m.timer += dt; if (m.timer < 0.45) return; m.timer = 0;
      // 들고 있던 다른 물건은 창고에 내려놓고 새로 실음
      m.carry.forEach(g => this.inv[g.i].back.push(g.e)); m.carry = [];
      const load = i => { const w = this.inv[i]; w.back.sort((a, b) => a - b); let n = Math.min(P[i].cap - w.shelf.length, w.back.length); while (n-- > 0) m.carry.push({ i, e: w.back.shift() }); };
      load(c.i);
      if (this.up.cart) for (const t of m.tasks) { if (new Set(m.carry.map(g => g.i)).size >= 3) break; if (t.type === 'shelf' && this.inv[t.i].back.length) load(t.i); }
      this.emit('load', { i: c.i }); c.stage = 'toShelf'; m.path = route(m, bay.work); return;
    }
    if (c.stage === 'toShelf') {
      m.state = 'fill'; m.dir = bay.look; m.timer += dt;
      while (m.timer > 0.13) {
        m.timer -= 0.13; const k = m.carry.findIndex(g => g.i === c.i);
        if (k < 0 || v.shelf.length >= p.cap) { m.cur = null; m.timer = 0; m.idle = 0; this.emit('filled', { i: c.i }); return; }
        v.shelf.push(m.carry.splice(k, 1)[0].e); this.emit('place', { i: c.i, n: v.shelf.length });
      }
      return;
    }
    if (c.stage === 'toCount') {
      m.state = 'count'; m.dir = bay.look; m.timer += dt; c.prog = Math.min(1, m.timer / 1.8); if (m.timer < 1.8) return;
      const real = v.shelf.length + v.back.length + m.carry.filter(g => g.i === c.i).length, before = this.book(c.i);
      m.timer = 0; m.cur = null; m.idle = 0;
      if (before !== real) { v.ledger += real - before; v.ghost = 0; this.st.found.push({ i: c.i, before, real }); this.emit('found', { i: c.i, before, real }); }
      else this.emit('countOk', { i: c.i, real });
    }
  }
  // 손님이나 얼룩 곁으로. 막히지 않은 쪽에 섬
  goTo(t) {
    if (t.type === 'fry') { this.manager.path = route(this.manager, LAYOUT.micro.spot); return true; }
    const m = this.manager, q = t.type === 'help' ? this.customers.find(c => c.id === t.id && c.ask) : this.mess.find(q => q.id === t.mess); if (!q) return false;
    const g = gridOf(), free = [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ x: q.x + Math.sin(k * .785) * .62, z: q.z + Math.cos(k * .785) * .62 })).filter(p => p.x > LAYOUT.x0 && p.x < LAYOUT.x1 && p.z > LAYOUT.z0 && p.z < LAYOUT.z1 - .2 && !g[cj(p.z) * GX + ci(p.x)]).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0];
    m.path = route(m, free || q); return true;
  }
  spawn(a) {
    const r = rng(this.seed + 'c' + this.nextId), L = LAYOUT;
    const c = { id: this.nextId++, look: a.look, cross: !!a.cross, want: a.want.map(w => ({ ...w })), got: [], miss: 0, wait: 0, inside: true, state: 'shop', timer: 0, dir: Math.PI, moving: true, mood: 1,
      x: a.cross ? 12 : (r() < 0.5 ? -11 : 9.5), z: 6.1, path: [] };
    // 문에서 가까운 매대부터 돎
    let at = L.door; const o = [], far = w => { const b = L.bays[P[w.i].id].stand; return Math.hypot(b.x - at.x, b.z - at.z); }; while (c.want.length) { c.want.sort((p, q) => far(p) - far(q)); const w = c.want.shift(); o.push(w); at = L.bays[P[w.i].id].stand; }
    c.want = o; c.total = o.length;
    c.path = [{ x: L.door.x, z: 6.1 }, { x: L.door.x, z: 4.0 }]; c.enter = true;
    this.st.cust++; if (c.cross) { this.st.crossIn++; this.emit('crossIn', { id: c.id, i: o[0].i }); }
    this.customers.push(c);
  }
  tickCustomers(dt) {
    const L = LAYOUT;
    for (let k = this.customers.length - 1; k >= 0; k--) {
      const c = this.customers[k], at = step(c, c.enter ? 5.2 : c.state === 'gone' ? 3.6 : 2.7, dt);
      if (c.state === 'gone') { if (c.z > 4.6) c.inside = false; if (at) this.customers.splice(k, 1); continue; }
      if (c.enter) { if (!at) continue; c.enter = false; if (this.mess.length) this.rate(-.008 * this.mess.length); this.emit('enter', { id: c.id, cross: c.cross }); this.nextStop(c); continue; }
      if (c.state === 'ask') {   // 도움을 기다림. 그 사이 매대가 채워지면 그냥 집어 감
        const a = c.ask; a.t += dt; const v = a.kind === 'miss' && this.inv[a.i];
        if (v && v.shelf.length) { const s = this.st, n = Math.min(a.q, v.shelf.length); s.miss[a.i] -= a.q; s.missBack[a.i] = Math.max(0, s.missBack[a.i] - a.q); s.want[a.i] -= a.q; c.miss -= a.q; c.ask = null; c.want.unshift({ i: a.i, q: a.q }); if (a.on) { s.help++; s.helpWon += n * gain(P[a.i]); this.emit('fetched', { id: c.id, i: a.i }); } this.nextStop(c); }
        else if (a.t > (a.on ? 14 : ASK)) { c.ask = null; this.nextStop(c); }
        continue;
      }
      if (c.state === 'shop' && at) {
        c.dir = L.bays[P[c.want[0].i].id].look; c.timer += dt; if (c.timer < 0.55) continue; c.timer = 0; this.pick(c);
      } else if (c.state === 'queue') {
        const qi = this.queue.indexOf(c), q = { x: L.queue.x, z: L.queue.z + qi * L.queue.dz };
        if (!near(c, q, 0.06) && at) c.path = [q]; if (at) c.dir = 0;
        c.wait += dt; c.mood = Math.max(0, 1 - c.wait / PATIENCE);
        if (c.wait > PATIENCE) { this.queue.splice(qi, 1); this.walkOut(c, 'queue'); }
      }
    }
  }
  nextStop(c) {
    if (c.want.length) { const b = LAYOUT.bays[P[c.want[0].i].id], k = (c.id % 3) * 0.12 - 0.25, o = (c.id % 2) * 0.12; c.path = route(c, { x: b.stand.x + b.side[0] * k + b.fx * o, z: b.stand.z + b.side[1] * k + b.fz * o }); c.state = 'shop'; c.timer = 0; return; }
    if (!c.got.length) { this.walkOut(c, 'empty'); return; }
    if (!c.asked && this.t < CLOSE - 60 && rng(this.seed + 'b' + c.id)() < BROWSE && this.suggest(c)) { c.asked = true; c.ask = { kind: 'browse', i: -1, t: 0 }; c.state = 'ask'; this.emit('ask', { id: c.id }); return; }
    this.queue.push(c); c.state = 'queue'; c.wait = 0; c.path = route(c, { x: LAYOUT.queue.x, z: LAYOUT.queue.z + (this.queue.length - 1) * LAYOUT.queue.dz });
  }
  pick(c) {
    const w = c.want.shift(), p = P[w.i], v = this.inv[w.i]; let got = 0;
    if (w.rec) { if (v.shelf.length) { v.shelf.sort((a, b) => a - b); const e = v.shelf.shift(); c.got.push({ i: w.i, e, disc: v.disc && e <= this.day }); this.st.help++; this.st.helpWon += gain(p); this.emit('take', { id: c.id, i: w.i, n: 1, rec: true }); } this.nextStop(c); return; }
    this.st.want[w.i] += w.q;
    for (let q = 0; q < w.q; q++) if (v.shelf.length) { v.shelf.sort((a, b) => a - b); const e = v.shelf.shift(); c.got.push({ i: w.i, e, disc: v.disc && e <= this.day }); got++; }
    if (got) this.emit('take', { id: c.id, i: w.i, n: got });
    const miss = w.q - got;
    if (miss) {
      this.st.miss[w.i] += miss; if (v.back.length) this.st.missBack[w.i] += miss; c.miss += miss;
      // 같은 종류로 대신 집는 손님(근거: docs/rules.md 결품 행동 연구, 약 45%)
      const subs = P.filter(q => q.group === p.group && q !== p && this.inv[q.i].shelf.length), r = rng(this.seed + 's' + c.id + w.i);
      const sub = subs.length && r() < 0.45 ? subs[0] : null;
      const ask = !got && !sub && !c.asked && this.t < CLOSE - 60; if (ask) { c.asked = true; c.ask = { kind: 'miss', i: w.i, q: w.q, t: 0 }; }
      const wait = ask && (v.back.length || this.suggest(c)); if (!wait) c.ask = null;
      if (!got) this.emit('miss', { id: c.id, i: w.i, back: v.back.length, ledger: v.ledger, sub: sub ? sub.i : null, ask: !!wait });
      if (wait) { c.state = 'ask'; return; }
      if (sub && !got) { c.want.unshift({ i: sub.i, q: 1 }); this.st.subWon[w.i] += (sub.price - sub.cost) * PACK; }
    }
    // 할인 스티커를 본 손님은 하나 더 집기도 함
    if (this.t >= DISC_T) { const d = P.find(q => this.inv[q.i].disc && this.inv[q.i].shelf.some(e => e <= this.day) && q.i !== w.i && !c.got.some(g => g.i === q.i) && !c.want.some(x => x.i === q.i)); if (d && !c.deal && rng(this.seed + 'k' + c.id)() < 0.7) { c.deal = true; c.want.push({ i: d.i, q: 1 }); } }
    this.nextStop(c);
  }
  // 못 사거나 기다리다 지친 손님은 길 건너로 감(실제로 AI 가게 매출이 됨)
  walkOut(c, why) {
    c.got.forEach(g => { this.inv[g.i].shelf.push(g.e); });
    const want = c.got.map(g => g.i); c.got = [];
    this.st.lost++; if (why === 'queue') { this.st.lostQueue++; want.forEach(i => { this.st.lostSum += (P[i].price - P[i].cost) * PACK; }); } else this.st.lostEmpty++;
    this.st.combo = 0; c.mood = 0; c.lostWhy = why; c.state = 'gone';
    c.path = [...route(c, { x: LAYOUT.door.x, z: 4.0 }), { x: LAYOUT.door.x, z: 6.3 }, { x: 12.8, z: 6.3 }, { x: 12.8, z: 4.3 }];
    if (!c.cross) { this.rst.crossIn++; want.forEach(i => this.rivalSell(i)); }
    this.rate(-0.05); this.emit('lost', { id: c.id, why });
  }
  rate(d) { this.rating = Math.max(1, Math.min(5, this.rating + d)); }
  tickPay(dt) {
    const m = this.manager, on = this.up.alba || m.cur && m.cur.type === 'counter' && m.state === 'counter', L = LAYOUT;
    const call = (k, at) => { if (this.regs[k] || !this.queue.length || !near(this.queue[0], L.queue, 0.5)) return; const c = this.queue.shift(); c.state = 'pay'; c.path = [{ ...at }]; this.regs[k] = { c, k: 0, t: 0 }; };
    if (on) call('m', L.counter.pay); if (this.up.kiosk) call('k', L.kiosk.stand);
    for (const [k, per, go] of [['m', 0.32, on], ['k', 0.6, true]]) {
      const R = this.regs[k]; if (!R || R.c.path.length) continue; R.c.dir = -Math.PI / 2; if (!go) continue;   // 점장이 자리를 뜨면 손님은 기다림
      R.t += dt; while (R.t > per && R.k < R.c.got.length) { R.t -= per; this.sell(R.c, R.c.got[R.k++]); }
      if (R.k >= R.c.got.length && R.t > per + 0.08) { this.regs[k] = null; this.paid(R.c); }
    }
    if (m.cur && m.cur.type === 'counter' && !this.queue.length && !this.regs.m && m.tasks.length) this.stopCur();
  }
  sell(c, g) {
    const p = P[g.i], s = this.st, price = Math.round(p.price * (g.disc ? 1 - DISC : 1)) * PACK;
    s.sales += price; s.cogs += p.cost * PACK; s.sold[g.i]++; this.cash += price; this.inv[g.i].ledger--; if (g.disc) s.discN++;
    c.sum = (c.sum || 0) + price;
    const hit = !g.disc && this.orderedMore[g.i] && s.sold[g.i] > this.baseAvail[g.i];
    if (hit) { s.hit[g.i]++; s.hitWon += (p.price - p.cost) * PACK * (1 - ROYALTY); }
    this.emit('scan', { id: c.id, i: g.i, price, hit, won: Math.round((p.price - p.cost) * PACK * (1 - ROYALTY)) });
  }
  paid(c) {
    const s = this.st;
    for (const k in EXTRA) if (this.up[k]) {
      const E = EXTRA[k]; if (rng(this.seed + k + this.day + ':' + c.id)() >= E.rate[this.area] * (E.m[this.weather[this.day]] || 1)) continue;
      if (k === 'fry' && !this.hot) { s.hotMiss++; this.emit('hotMiss', { id: c.id }); continue; }
      if (k === 'fry') this.hot--; const v = E.price * PACK; s.extra[k]++; s.extraSale += v; s.sales += v; s.cogs += E.cost * PACK; this.cash += v - E.cost * PACK; c.sum = (c.sum || 0) + v;
    }
    s.served++; const ok = !c.miss && c.wait < 7;
    if (ok) { s.happy++; s.combo++; s.bestCombo = Math.max(s.bestCombo, s.combo); this.rate(0.035); } else if (c.miss) { s.combo = 0; this.rate(-0.015); }
    c.happy = ok; c.state = 'gone'; const left = c.id % 2;
    c.path = [...route(c, { x: LAYOUT.door.x, z: 4.0 }), { x: LAYOUT.door.x, z: 6.0 }, { x: left ? -12 : 10, z: 6.1 }];
    this.emit('paid', { id: c.id, sum: c.sum, happy: ok, combo: s.combo });
  }

  // ---------- 하루 끝 ----------
  endDay() {
    const s = this.st, d = this.day;
    this.manager.carry.forEach(g => this.inv[g.i].back.push(g.e)); this.manager.carry = [];
    P.forEach((p, i) => {
      const v = this.inv[i]; let n = 0;
      for (const lots of [v.shelf, v.back]) for (let k = lots.length - 1; k >= 0; k--) if (lots[k] <= d) { lots.splice(k, 1); n++; }
      if (n) { v.ledger -= n; s.waste += n * p.cost * PACK; s.wasteN += n; s.wasteP[i] += n; } v.disc = false;
    });
    P.forEach((p, i) => { s.missBack[i] = Math.min(s.missBack[i], this.inv[i].shelf.length + this.inv[i].back.length); });   // 문 닫을 때까지 다 팔렸다면 못 꺼낸 게 아니라 모자랐던 것
    if (this.hot) { const w = this.hot * EXTRA.fry.cost * PACK; s.hotLeft = this.hot; s.waste += w; s.wasteN += this.hot; this.cash -= w; this.hot = 0; }
    s.royalty = Math.round((s.sales - s.cogs) * ROYALTY); s.fixed = RENT + POWER;
    this.cash -= s.royalty + s.fixed;
    if (d >= this.days - 1) { P.forEach((p, i) => { s.leftP[i] = this.inv[i].shelf.length + this.inv[i].back.length; const w = s.leftP[i] * p.cost * PACK; s.left += w * (1 - LEFT); this.cash += w * LEFT; }); s.left = Math.round(s.left); }
    s.profit = s.sales - s.cogs - s.waste - s.left - s.royalty - s.fixed - s.invest;
    s.day = d; s.weather = this.weather[d]; s.cash = this.cash; s.rating = this.rating; s.order = this.sent; s.rec = this.rec;
    // 길 건너 정산(인건비·임대료 같은 조건)
    const R = this.rst; let left = null;
    P.forEach((p, i) => { const v = this.rivalInv[i], b = v.lots.length; v.lots = v.lots.filter(e => e > d); const n = b - v.lots.length; R.waste += n * p.cost * PACK; v.ledger -= n; const gh = v.ledger - v.lots.length; if (gh >= 2 && R.miss[i] && (!left || R.miss[i] > R.miss[left.i])) left = { i, ledger: v.ledger, miss: R.miss[i] }; });
    R.left = d >= this.days - 1 ? Math.round(P.reduce((a, p, i) => a + this.rivalInv[i].lots.length * p.cost * PACK * (1 - LEFT), 0)) : 0;
    R.profit = R.sales - R.cogs - R.waste - R.left - Math.round((R.sales - R.cogs) * ROYALTY) - s.fixed - R.invest; R.ghost = left;
    this.rivalCash += R.sales - Math.round((R.sales - R.cogs) * ROYALTY) - s.fixed;
    this.hist.push(s); this.rivalHist.push(R);
    this.phase = 'done'; this.emit('dayEnd');
  }
  total(who) { return (who === 'rival' ? this.rivalHist : this.hist).reduce((a, s) => a + s.profit, 0); }
  get bankrupt() { return this.cash < 0; }
  get finished() { return this.phase === 'done' && this.day >= this.days - 1; }
  toNight() { if (this.phase !== 'done') return; this.day++; this.phase = 'night'; this.t = CLOSE; this.customers = []; this.queue = []; this.regs = {}; }

  // AI보다 덜 남긴 날, 가장 크게 아쉬웠던 한 가지와 그랬다면 더 남았을 돈(본부 몫과, 대신 산 물건의 이익은 뺌).
  // 손님이 찾을 때 창고에 있던 물건은 버렸더라도 발주가 아니라 진열 탓으로 셈.
  // "더 넣었다면"은 공식만으로는 두 배쯤 부풀려짐(더 팔면 계산·진열에 손이 가서 다른 상품이 덜 팔림) → 그날을 다시 돌려 본 값과 섞음. 맞는지는 tools/regret_test.mjs
  regret(s = this.st) {
    const R = this.rivalHist[this.rivalHist.length - 1], gap = R.profit - s.profit; if (gap <= 0) return null;
    const c = [], keep = 1 - ROYALTY, W = WEATHER[s.weather];
    P.forEach((p, i) => {
      const miss = s.miss[i], m = (p.price - p.cost) * PACK * keep - (miss ? s.subWon[i] * keep / miss : 0), back = Math.min(miss, s.missBack[i]), short = miss - back, saved = Math.min(back, s.wasteP[i]), waste = s.wasteP[i] - saved, left = Math.min(s.leftP[i], s.order[i]);
      if (short) c.push({ k: 'short', i, n: short, won: short * m, ev: s.ev === i, w: (W.m[p.id] || 1) > 1.3, poor: s.spare < short * p.cost * PACK });
      if (back) c.push({ k: 'back', i, n: back, saved, won: back * m + saved * p.cost * PACK });
      if (waste) c.push({ k: 'waste', i, n: waste, won: waste * p.cost * PACK });
      if (left) c.push({ k: 'left', i, n: left, won: left * p.cost * PACK * (1 - LEFT) });
    });
    if (s.lostSum) c.push({ k: 'queue', n: s.lostQueue, won: s.lostSum * keep });
    const by = () => c.sort((a, b) => b.won - a.won); by();
    for (const o of c.filter(o => o.k === 'short').slice(0, 3)) { const q = s.order.slice(); q[o.i] += o.n; o.won = this.temper(o.won, this.replay(q) - this.asIs()); }
    c.splice(0, c.length, ...c.filter(o => o.won >= 1000)); by(); return { gap, top: c[0] || null };
  }
  // 오늘 아침으로 돌아가 다른 발주로 하루를 다시 돌림. 손은 보통 빠르기의 자동 점장.. 견주는 것이 이익이라 현금은 넉넉한 것으로 침
  temper(f, r) { return (f * .75 + r) / 2; }   // 다시 돌린 값에도 손님 한 명 차이의 우연이 섞임. 둘의 평균이 가장 덜 어긋남(190번: 공식 10.9k, 다시 6.9k, 평균 6.0k)
  asIs() { if (!this.same || this.same.day !== this.st.day) this.same = { day: this.st.day, v: this.replay(this.st.order) }; return this.same.v; }
  replay(q) {
    const c = Sim.load(this.snap); c.cash += 1e6; c.trial = c.autoOpen = true; c.sendOrder(q); let clock = 0, next = 0;
    while (c.phase !== 'done') { c.update(.1); clock += .1; if (clock >= next) { next = clock + 1.5; c.auto(); } c.events.length = 0; }
    return c.st.profit;
  }
  auto() {
    const m = this.manager, busy = m.cur && (m.cur.type === 'shelf' || m.cur.type === 'fry'); if (busy || m.tasks.length || this.regs.m) return;
    if (this.queue.some(c => c.wait > 3.5) || this.queue.length >= 3) return void this.tapCounter(); if (this.queue.length && m.cur) return;
    if (this.wantFry && !this.hot) { this.tapFry(); return; }
    P.filter(p => this.inv[p.i].back.length && this.inv[p.i].shelf.length < p.cap * (this.phase === 'prep' ? 1 : .6)).sort((a, b) => this.inv[a.i].shelf.length - this.inv[b.i].shelf.length || b.price - a.price).slice(0, this.up.cart ? 3 : 1).forEach(p => this.tapShelf(p.i));
  }
  // 내 발주 판단이 어떤 결과가 됐나: 추천과 다르게 낸 품목마다 한 줄
  judge(s = this.st) {
    if (s.jd) return s.jd; const out = [];
    P.forEach((p, i) => {
      const q = s.order[i], r = s.rec[i], df = q - r; if (!df) return;
      const m = (p.price - p.cost) * PACK * (1 - ROYALTY), short = s.miss[i] - Math.min(s.miss[i], s.missBack[i]);
      if (df > 0) {
        // 더 시킨 것 중 더 팔린 만큼은 이익, 버리거나 반값에 넘긴 만큼은 손해. 둘을 합쳐서 말함
        const h = s.hit[i], w = Math.min(df - h, s.wasteP[i]), l = Math.min(df - h - w, s.leftP[i]), net = h * m - w * p.cost * PACK - l * p.cost * PACK * (1 - LEFT);
        if (h && net > 0) out.push({ i, q, r, good: true, won: net, t: `${h}묶음이 더 팔렸어요` });
        else if (w > 0) out.push({ i, q, r, good: false, won: net, t: (h ? `${h}묶음 더 팔았지만 ` : '') + (s.missBack[i] ? `${w}묶음을 창고에 두고 버렸어요` : `${w}묶음을 버렸어요`) });
        else if (l > 0) out.push({ i, q, r, good: false, won: net, t: (h ? `${h}묶음 더 팔았지만 ` : '') + `${l}묶음은 반값에 넘겼어요` });
        else out.push({ i, q, r, good: null, won: 0, t: p.life === 1 ? '딱 맞게 끝났어요' : '남은 건 내일 팔아요' });
      } else if (short) out.push({ i, q, r, good: false, won: -Math.min(-df, short) * m, t: `${short}묶음이 모자랐어요` });
      else if (s.day >= this.days - 1 && p.life !== 1) out.push({ i, q, r, good: true, won: -df * p.cost * PACK * (1 - LEFT), t: '반값에 넘길 뻔한 걸 막았어요' });
      else out.push({ i, q, r, good: true, won: p.life === 1 ? -df * p.cost * PACK : 0, t: p.life === 1 ? '버릴 뻔한 걸 막았어요' : '모자라지 않았어요' });
    });
    const by = () => out.sort((a, b) => Math.abs(b.won) - Math.abs(a.won)); by(); if (s !== this.st || !this.snap) return out;
    // 손해는 공식이 정확함. 이익은 보여 줄 위 셋만 추천대로였을 때를 다시 돌려 보고 맞춤
    for (const o of out.slice(0, 3)) if (o.won > 0 && s.hit[o.i]) { const q = s.order.slice(); q[o.i] = o.r; o.won = this.temper(o.won, this.asIs() - this.replay(q)); if (o.won <= 0) { o.good = false; o.t += '. 대신 다른 게 덜 팔렸어요'; } }
    by(); return s.jd = out;
  }

  save() {
    const o = {}; for (const k of ['area', 'seed', 'days', 'day', 'cash', 'up', 'rating', 'inv', 'rivalInv', 'hist', 'rivalHist', 'rivalCash', 'rivalMach', 'weather', 'forecast', 'nextId', 'phase', 'own']) o[k] = this[k];
    return JSON.stringify({ v: 1, o });
  }
  static load(s) {
    const j = JSON.parse(s); if (j.v !== 1) return null; const m = new Sim(j.o), old = !('alba' in j.o.up); Object.assign(m, j.o);
    // 이전 판의 저장: 없던 칸을 채우고, 새 매대·창고 규칙에 맞춰 물건을 옮김
    if (old && m.up.kiosk) { m.cash += 130000; m.up.kiosk = false; }
    if (!j.o.own) { const paid = { alba: 80000, kiosk: 90000, cctv: 40000, rack: 30000 }; m.own = {}; for (const k in paid) if (m.up[k]) { m.cash += paid[k]; m.up[k] = false; } for (const k of ['cart', 'sign']) if (m.up[k]) m.own[k] = true; }   // 한 번에 사던 것이 하루 비용으로 바뀜: 냈던 값을 돌려줌
    m.up = Object.fromEntries(Object.keys(UPGRADES).map(k => [k, !!m.up[k]]));
    P.forEach((p, i) => { const v = m.inv[i]; if (p.cold) v.shelf.push(...v.back.splice(0)); else while (v.shelf.length > p.cap) v.back.push(v.shelf.pop()); });
    m.hist.forEach(h => { for (const k of ['subWon', 'leftP', 'overP']) if (!h[k]) h[k] = P.map(() => 0); h.left = h.left || 0; h.invest = h.invest || 0; h.help = h.help || 0; h.helpWon = h.helpWon || 0; h.clean = h.clean || 0; h.extra = h.extra || { coffee2: 0, fry: 0 }; h.extraSale = h.extraSale || 0; h.hotMiss = h.hotMiss || 0; });
    m.st = m.hist.length ? m.hist[m.hist.length - 1] : m.st; return m;
  }
}
